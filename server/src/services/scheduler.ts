import cron from 'node-cron';
import { prisma } from '../db.js';
import { scrapeLinkedInJobs, ScrapeOptions, ScrapeSummary } from './scraper.js';

export interface ScraperState {
  isRunning: boolean;
  progress: string;
  currentCount: number;
  maxJobs: number;
  lastRunAt: string | null;
  lastResult: { scraped: number; inserted: number; updated: number } | null;
  error: string | null;
}

const state: ScraperState = {
  isRunning: false,
  progress: 'Idle',
  currentCount: 0,
  maxJobs: 0,
  lastRunAt: null,
  lastResult: null,
  error: null,
};

let scheduledTask: cron.ScheduledTask | null = null;

export function getScraperStatus(): ScraperState {
  return { ...state };
}

export async function startScrape(customOptions?: Partial<ScrapeOptions>): Promise<{ started: boolean; message: string }> {
  if (state.isRunning) {
    return { started: false, message: 'Scraping is already running.' };
  }

  // Load configured settings from database
  let settings = await prisma.appSettings.findUnique({
    where: { id: 'default' },
  });

  if (!settings) {
    settings = await prisma.appSettings.create({
      data: {
        id: 'default',
        keywords: 'Product Manager',
        location: 'Remote',
        maxScrapeJobs: 25,
        dateFilterPreset: 'past_24h',
      },
    });
  }

  const keywords = (customOptions?.keywords || settings.keywords || 'Product Manager').trim();
  const location = (customOptions?.location || settings.location || 'Remote').trim();
  const maxJobs = customOptions?.maxJobs || settings.maxScrapeJobs || 25;
  const datePreset = customOptions?.datePreset || 'past_24h';
  const dateFrom = customOptions?.dateFrom || (settings.scrapeDateFrom ? settings.scrapeDateFrom.toISOString() : undefined);

  state.isRunning = true;
  state.error = null;
  state.currentCount = 0;
  state.maxJobs = maxJobs;
  state.progress = `Searching LinkedIn for new "${keywords}" jobs in "${location}" (last 24 hours)...`;

  // Run asynchronously without blocking response
  (async () => {
    try {
      console.log(`[Scheduler] Initiating scrape: "${keywords}" (${location}) max: ${maxJobs}, preset: ${datePreset}`);
      const result: ScrapeSummary = await scrapeLinkedInJobs({
        keywords,
        location,
        maxJobs,
        datePreset,
        dateFrom,
        onProgress: (p) => {
          state.currentCount = p.current;
          if (p.stage === 'contingency') {
            state.progress = `No exact "${keywords}" title match — fetching LinkedIn query result ${p.current} of ${p.total}: ${p.title} at ${p.company}`;
          } else {
            state.progress = `Found ${p.current} new exact-match job${p.current === 1 ? '' : 's'} (last 24h): ${p.title} at ${p.company}`;
          }
        },
      });

      state.lastResult = {
        scraped: result.scraped,
        inserted: result.inserted,
        updated: result.updated,
      };
      if (result.usedContingency) {
        state.progress =
          result.inserted > 0
            ? `Completed (Query Contingency): 0 exact "${keywords}" matches — fetched ${result.inserted} LinkedIn search result${result.inserted === 1 ? '' : 's'} for your query.`
            : `Up to date (Query Contingency): 0 exact "${keywords}" matches — checked ${result.scraped} LinkedIn search results (no newer postings found).`;
      } else {
        state.progress =
          result.inserted > 0
            ? `Completed: Fetched ${result.inserted} new exact-match "${keywords}" job${result.inserted === 1 ? '' : 's'} from the last 24 hours.`
            : `Up to date: Checked ${result.scraped} exact-match "${keywords}" jobs from the last 24 hours (no newer postings found).`;
      }
      state.lastRunAt = new Date().toISOString();
      console.log(`[Scheduler] Scrape finished successfully: ${JSON.stringify(state.lastResult)}`);
    } catch (err: any) {
      console.error('[Scheduler] Scrape execution error:', err);
      state.error = err.message || 'Error occurred during scraping';
      state.progress = 'Scraping failed.';
    } finally {
      state.isRunning = false;
    }
  })();

  return { started: true, message: 'Scraping task initiated successfully.' };
}

export async function initScheduler(): Promise<void> {
  // Scraping occurs strictly on user click of 'Scrape Now' button based on settings.
  // Automated background cron scraping is disabled to prevent unprompted network calls.
  console.log('[Scheduler] Scraper service initialized. Scraping executes exclusively upon manual user trigger.');
}

export function reloadSchedule(_cronExpression: string): boolean {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
  // No automatic background cron execution
  return true;
}
