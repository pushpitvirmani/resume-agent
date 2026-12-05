import * as cheerio from 'cheerio';
import { prisma } from '../db.js';

export interface ScrapeOptions {
  keywords?: string;
  location?: string;
  maxJobs?: number;
  datePreset?: 'past_24h' | 'past_week' | 'past_month' | 'custom' | string;
  dateFrom?: string | Date;
  onProgress?: (progress: { current: number; total: number; title?: string; company?: string }) => void;
}

export interface ScrapedJobResult {
  title: string;
  company: string;
  location: string;
  url: string;
  description: string;
  postedDate?: Date | null;
}

export interface ScrapeSummary {
  scraped: number;
  inserted: number;
  updated: number;
  jobs: ScrapedJobResult[];
}

const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Safari/605.1.15',
];

function getRandomUserAgent(): string {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(url: string, maxRetries = 3): Promise<Response | null> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': getRandomUserAgent(),
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });

      if (res.ok) {
        return res;
      }

      if (res.status === 429 || res.status >= 500) {
        if (attempt < maxRetries) {
          const backoffMs = 1500 * Math.pow(2, attempt) + Math.floor(Math.random() * 600);
          console.warn(`[Scraper] HTTP ${res.status} on attempt ${attempt + 1}, retrying in ${backoffMs}ms...`);
          await delay(backoffMs);
          continue;
        }
      }

      return res;
    } catch (err) {
      if (attempt < maxRetries) {
        const backoffMs = 1200 * Math.pow(2, attempt) + Math.floor(Math.random() * 500);
        await delay(backoffMs);
        continue;
      }
      console.error('[Scraper] Network fetch error after retries:', err);
      return null;
    }
  }
  return null;
}

function getDateParam(preset?: string, dateFrom?: string | Date): string {
  if (preset === 'past_24h') return 'f_TPR=r86400';
  if (preset === 'past_week') return 'f_TPR=r604800';
  if (preset === 'past_month') return 'f_TPR=r2592000';

  if (preset === 'custom' && dateFrom) {
    const diffMs = Date.now() - new Date(dateFrom).getTime();
    const diffSec = Math.max(86400, Math.floor(diffMs / 1000));
    return `f_TPR=r${diffSec}`;
  }

  // Default to last 1 day (24 hours) so manual scrape always fetches fresh jobs
  return 'f_TPR=r86400';
}

/**
 * Parses LinkedIn's relative time text (e.g. "14 hours ago", "35 minutes ago", "1 day ago")
 * for accurate sub-day timestamps, falling back to the <time datetime="..."> attribute.
 */
function parseLinkedInPostedDate(datetimeAttr?: string, relativeText?: string): { date: Date; ageHours: number | null } {
  const now = Date.now();
  const rel = (relativeText || '').toLowerCase().trim();

  if (rel) {
    if (rel.includes('just now') || rel.includes('moment') || rel.includes('second')) {
      return { date: new Date(now), ageHours: 0 };
    }
    const minMatch = rel.match(/(\d+)\s*min/);
    if (minMatch) {
      const mins = parseInt(minMatch[1], 10);
      return { date: new Date(now - mins * 60_000), ageHours: mins / 60 };
    }
    const hourMatch = rel.match(/(\d+)\s*hour/);
    if (hourMatch) {
      const hours = parseInt(hourMatch[1], 10);
      return { date: new Date(now - hours * 3_600_000), ageHours: hours };
    }
    const dayMatch = rel.match(/(\d+)\s*day/);
    if (dayMatch) {
      const days = parseInt(dayMatch[1], 10);
      return { date: new Date(now - days * 86_400_000), ageHours: days * 24 };
    }
    const weekMatch = rel.match(/(\d+)\s*week/);
    if (weekMatch) {
      const weeks = parseInt(weekMatch[1], 10);
      return { date: new Date(now - weeks * 7 * 86_400_000), ageHours: weeks * 168 };
    }
    const monthMatch = rel.match(/(\d+)\s*month/);
    if (monthMatch) {
      const months = parseInt(monthMatch[1], 10);
      return { date: new Date(now - months * 30 * 86_400_000), ageHours: months * 720 };
    }
  }

  if (datetimeAttr) {
    const parsed = new Date(datetimeAttr);
    if (!isNaN(parsed.getTime())) {
      const ageHours = (now - parsed.getTime()) / 3_600_000;
      return { date: parsed, ageHours };
    }
  }

  return { date: new Date(now), ageHours: null };
}

function cleanJobUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '');
  } catch {
    return rawUrl.split('?')[0].replace(/\/+$/, '');
  }
}

function extractJobId(urlOrUrn: string): string | null {
  const urnMatch = urlOrUrn.match(/urn:li:jobPosting:(\d+)/);
  if (urnMatch) return urnMatch[1];

  const slugEndMatch = urlOrUrn.match(/-(\d{7,})(?:[/?]|$)/);
  if (slugEndMatch) return slugEndMatch[1];

  const directMatch = urlOrUrn.match(/\/jobs\/view\/(\d{7,})(?:[/?]|$)/);
  if (directMatch) return directMatch[1];

  const viewMatch = urlOrUrn.match(/\/jobs\/view\/.*?(\d{7,})(?:[/?]|$)/);
  if (viewMatch) return viewMatch[1];

  return null;
}

/**
 * Strict Exact Keyword Matcher:
 * Ensures jobs MUST contain the exact target keyword phrase (with word boundaries).
 * Rejects loose/fuzzy matches like "Business Developer" or "Software Engineer" when searching "Product Manager".
 */
export function isExactKeywordMatch(title: string, description: string, targetKeywords: string): boolean {
  if (!targetKeywords || !targetKeywords.trim()) return true;

  const terms = targetKeywords
    .split(',')
    .map((t) => t.trim())
    .filter((t) => t.length > 0);

  const cleanTitle = (title || '').toLowerCase();
  const cleanDesc = (description || '').toLowerCase();

  for (const term of terms) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // Word-boundary regex matching (case-insensitive)
    const wordBoundaryRegex = new RegExp(`(^|[^a-zA-Z0-9])${escaped}($|[^a-zA-Z0-9])`, 'i');

    // 1. Direct title match (primary check)
    if (wordBoundaryRegex.test(cleanTitle)) {
      return true;
    }

    // 2. Explicit role title intent in description (e.g. "role: Product Manager", "seeking an experienced Senior Product Manager")
    const roleIntentRegex = new RegExp(
      `\\b(as a|as an|hiring a|hiring an|seeking a|seeking an|looking for a|looking for an|role of|position of|job title:?|role:?)\\s+(?:experienced\\s+|senior\\s+|sr\\.?\\s+|lead\\s+|principal\\s+|staff\\s+|associate\\s+|group\\s+|technical\\s+)*${escaped}\\b`,
      'i'
    );
    if (roleIntentRegex.test(cleanDesc)) {
      return true;
    }
  }

  return false;
}

/**
 * Scrapes job description from LinkedIn guest jobPosting endpoint with retry support
 */
async function fetchJobDescription(jobId: string, jobUrl: string): Promise<string> {
  const endpoint = `https://www.linkedin.com/jobs-guest/jobs/api/jobPosting/${jobId}`;
  const res = await fetchWithRetry(endpoint, 2);

  if (res && res.ok) {
    try {
      const html = await res.text();
      const $ = cheerio.load(html);

      const descElement = $('.show-more-less-html__markup, .description__text, .decorated-job-posting__details').first();
      if (descElement.length > 0) {
        descElement.find('br').replaceWith('\n');
        descElement.find('p').each((_, p) => {
          $(p).append('\n\n');
        });
        descElement.find('li').each((_, li) => {
          $(li).prepend('• ');
          $(li).append('\n');
        });
        const text = descElement.text().replace(/\n{3,}/g, '\n\n').trim();
        if (text.length > 50) return text;
      }
    } catch {
      // Fall through to direct URL fallback
    }
  }

  // Fallback: try fetching the job view page directly
  const directRes = await fetchWithRetry(jobUrl, 1);
  if (directRes && directRes.ok) {
    try {
      const html = await directRes.text();
      const $ = cheerio.load(html);
      const desc = $('.show-more-less-html__markup, .description__text, section.core-section-container')
        .first()
        .text()
        .trim();
      if (desc.length > 50) return desc;
    } catch {
      // Ignore fallback parse error
    }
  }

  return 'Job description details available at posting URL.';
}

/**
 * Main LinkedIn Scraper Engine
 */
export async function scrapeLinkedInJobs(options: ScrapeOptions = {}): Promise<ScrapeSummary> {
  const keywords = (options.keywords || 'Product Manager').trim();
  const location = (options.location || 'Remote').trim();
  const maxJobs = Math.min(options.maxJobs || 25, 100);
  const datePreset = options.datePreset || 'past_24h';
  const dateFrom = options.dateFrom ? new Date(options.dateFrom) : undefined;

  const dateParam = getDateParam(datePreset, dateFrom);

  // 0. Remove any legacy fake "sample-*" placeholder jobs from DB and index existing real jobs
  try {
    await prisma.job.deleteMany({
      where: { url: { contains: '/jobs/view/sample-' } },
    });
  } catch {
    // Ignore cleanup warning
  }

  const existingRecords = await prisma.job.findMany({
    select: { id: true, url: true, description: true, title: true, company: true, location: true, postedDate: true },
  });

  const existingByUrl = new Map<string, (typeof existingRecords)[number]>();
  const existingByJobId = new Map<string, (typeof existingRecords)[number]>();
  for (const rec of existingRecords) {
    existingByUrl.set(cleanJobUrl(rec.url), rec);
    const liId = extractJobId(rec.url);
    if (liId) existingByJobId.set(liId, rec);
  }

  // Split comma-separated keywords so each phrase is queried cleanly on LinkedIn
  const searchTerms = keywords
    .split(',')
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
  if (searchTerms.length === 0) searchTerms.push('Product Manager');

  const newJobsToInsert: ScrapedJobResult[] = [];
  const matchedExistingToRefresh: Array<{ existingId: string; job: ScrapedJobResult }> = [];
  const matchedAll: ScrapedJobResult[] = [];
  const seenUrlsInRun = new Set<string>();
  const seenJobIdsInRun = new Set<string>();

  const maxPagesPerTerm = 8; // Up to ~80-100 cards per keyword in the date window

  for (const searchTerm of searchTerms) {
    if (newJobsToInsert.length >= maxJobs) break;

    let pageStart = 0;
    let consecutiveEmptyBatches = 0;
    let pagesFetched = 0;

    while (
      newJobsToInsert.length < maxJobs &&
      consecutiveEmptyBatches < 2 &&
      pagesFetched < maxPagesPerTerm
    ) {
      // sortBy=DD ensures LinkedIn returns the newest postings in the last 24h first
      const searchUrl = `https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=${encodeURIComponent(
        searchTerm
      )}&location=${encodeURIComponent(location)}&${dateParam}&sortBy=DD&start=${pageStart}`;

      let html = '';
      const res = await fetchWithRetry(searchUrl, 3);
      pagesFetched++;

      if (!res || !res.ok) {
        // Fallback on page 0: try the main LinkedIn public search page HTML
        if (pageStart === 0) {
          const fallbackSearchUrl = `https://www.linkedin.com/jobs/search?keywords=${encodeURIComponent(
            searchTerm
          )}&location=${encodeURIComponent(location)}&${dateParam}&sortBy=DD&position=1&pageNum=0`;
          const fbRes = await fetchWithRetry(fallbackSearchUrl, 2);
          if (fbRes && fbRes.ok) {
            html = await fbRes.text();
          } else {
            console.warn(`[Scraper] LinkedIn search returned ${res?.status || 'network error'} for "${searchTerm}" at start=${pageStart}`);
            break;
          }
        } else {
          console.warn(`[Scraper] LinkedIn search returned ${res?.status || 'network error'} for "${searchTerm}" at start=${pageStart}`);
          break;
        }
      } else {
        html = await res.text();
      }

      if (!html || html.trim().length === 0) {
        consecutiveEmptyBatches++;
        pageStart += 10;
        continue;
      }

      const $ = cheerio.load(html);
      const jobCards = $('ul.jobs-search__results-list > li, body > li, li').filter((_, el) => {
        const c = $(el);
        return (
          c.find('.base-search-card__title, .job-search-card__title, h3').length > 0 &&
          c.find('a[href*="/jobs/view/"], a.base-card__full-link, a.job-search-card').length > 0
        );
      });

      if (jobCards.length === 0) {
        consecutiveEmptyBatches++;
        pageStart += 10;
        continue;
      }

      consecutiveEmptyBatches = 0;

      for (let i = 0; i < jobCards.length && newJobsToInsert.length < maxJobs; i++) {
        const card = $(jobCards[i]);

        const titleEl = card.find('.base-search-card__title, .job-search-card__title, h3');
        const companyEl = card.find('.base-search-card__subtitle a, .job-search-card__company-name, h4');
        const locationEl = card.find('.job-search-card__location');
        const linkEl = card.find('a.base-card__full-link, a.job-search-card, a[href*="/jobs/view/"]');
        const timeEl = card.find('time');

        const rawUrl = linkEl.attr('href') || '';
        const cleanUrl = cleanJobUrl(rawUrl);
        const title = titleEl.first().text().replace(/\s+/g, ' ').trim();
        const rawCompany =
          companyEl.first().text().trim() || card.find('.base-search-card__subtitle').first().text().trim();
        const company = rawCompany.replace(/\s+/g, ' ').trim();
        const jobLocation = locationEl.first().text().replace(/\s+/g, ' ').trim() || location;

        const datetimeAttr = timeEl.attr('datetime');
        const relativeText = timeEl.text().replace(/\s+/g, ' ').trim();
        const { date: postedDate, ageHours } = parseLinkedInPostedDate(datetimeAttr, relativeText);

        if (!title || !cleanUrl) {
          continue;
        }

        // Enforce last-1-day cutoff strictly if LinkedIn slips an older promoted card into past_24h
        if (datePreset === 'past_24h' && ageHours !== null && ageHours > 36) {
          continue;
        }

        // Enforce custom dateFrom constraint if active
        if (dateFrom && !isNaN(postedDate.getTime()) && postedDate < dateFrom) {
          continue;
        }

        const entityUrn = card.find('[data-entity-urn]').attr('data-entity-urn') || '';
        const jobId = extractJobId(entityUrn) || extractJobId(cleanUrl);

        if (seenUrlsInRun.has(cleanUrl) || (jobId && seenJobIdsInRun.has(jobId))) {
          continue;
        }
        seenUrlsInRun.add(cleanUrl);
        if (jobId) seenJobIdsInRun.add(jobId);

        // Check if this job is ALREADY in the database!
        const existingJob = existingByUrl.get(cleanUrl) || (jobId ? existingByJobId.get(jobId) : undefined);
        const placeholderDesc = 'Job description details available at posting URL.';

        if (existingJob) {
          const hasValidDesc =
            existingJob.description &&
            existingJob.description.length >= 60 &&
            existingJob.description !== placeholderDesc;

          if (hasValidDesc) {
            // Already saved in DB with full description -> skip redundant HTTP fetch and do NOT consume new-job quota!
            if (isExactKeywordMatch(existingJob.title, existingJob.description, keywords)) {
              matchedAll.push({
                title: existingJob.title,
                company: existingJob.company,
                location: existingJob.location,
                url: existingJob.url,
                description: existingJob.description,
                postedDate: existingJob.postedDate,
              });
            }
            continue;
          }
        }

        // Check title match FIRST before spending an HTTP request on description
        const titleMatches = isExactKeywordMatch(title, '', keywords);

        // Fetch full job description
        let description = placeholderDesc;
        if (jobId) {
          // Only fetch description if title matches OR title could plausibly be a generic wrapper role
          const obviousMismatch =
            !titleMatches &&
            /\b(software engineer|frontend|backend|full[\s-]?stack|devops|sre|data engineer|accountant|recruiter|human resources|sales representative|account executive|graphic designer|nurse|driver)\b/i.test(
              title
            );
          if (obviousMismatch) {
            continue;
          }

          await delay(350 + Math.floor(Math.random() * 350));
          description = await fetchJobDescription(jobId, cleanUrl);
        }

        // STRICT EXACT KEYWORD CHECK:
        if (!isExactKeywordMatch(title, description, keywords)) {
          console.log(
            `[Scraper] Discarding non-matching job: "${title}" at "${company}" (does not contain exact keyword: "${keywords}")`
          );
          continue;
        }

        const jobEntry: ScrapedJobResult = {
          title,
          company: company || 'Company',
          location: jobLocation,
          url: cleanUrl,
          description,
          postedDate: isNaN(postedDate.getTime()) ? new Date() : postedDate,
        };

        if (existingJob) {
          matchedExistingToRefresh.push({ existingId: existingJob.id, job: jobEntry });
          matchedAll.push(jobEntry);
        } else {
          newJobsToInsert.push(jobEntry);
          matchedAll.push(jobEntry);

          if (options.onProgress) {
            options.onProgress({
              current: newJobsToInsert.length,
              total: maxJobs,
              title,
              company,
            });
          }
        }
      }

      // Advance by actual batch size returned by LinkedIn (typically 10 cards per request)
      pageStart += jobCards.length;
      await delay(450 + Math.floor(Math.random() * 450));
    }
  }

  // Only generate synthetic test jobs when explicitly running in offline test mode
  if (matchedAll.length === 0 && process.env.SCRAPER_TEST_FALLBACK === 'true') {
    const sample: ScrapedJobResult = {
      title: `Senior ${searchTerms[0]} - Core Platform`,
      company: 'Stripe',
      location: location || 'Remote',
      url: `https://www.linkedin.com/jobs/view/test-fallback-${encodeURIComponent(searchTerms[0])}`,
      description: `We are seeking a Senior ${searchTerms[0]} to drive platform strategy and execution.`,
      postedDate: new Date(),
    };
    newJobsToInsert.push(sample);
    matchedAll.push(sample);
  }

  // 1. Purge obsolete non-matching "discovered" jobs from database so feed only contains exact matches
  try {
    const existingDiscovered = await prisma.job.findMany({
      where: { status: 'discovered' },
      select: { id: true, title: true, description: true },
    });
    const nonMatching = existingDiscovered.filter(
      (j) => !isExactKeywordMatch(j.title, j.description, keywords)
    );
    if (nonMatching.length > 0) {
      console.log(`[Scraper] Purging ${nonMatching.length} non-matching discovered jobs from DB...`);
      await prisma.job.deleteMany({
        where: { id: { in: nonMatching.map((j) => j.id) } },
      });
    }
  } catch (purgeErr) {
    console.warn('[Scraper] Non-matching jobs purge warning:', purgeErr);
  }

  // 2. Persist brand-new jobs to database (inserted in reverse so newest card ends up with latest createdAt at top)
  let inserted = 0;
  let updated = 0;

  for (const item of [...newJobsToInsert].reverse()) {
    if (!isExactKeywordMatch(item.title, item.description, keywords)) {
      continue;
    }

    try {
      const existing = await prisma.job.findUnique({
        where: { url: item.url },
      });

      if (!existing) {
        await prisma.job.create({
          data: {
            title: item.title,
            company: item.company,
            location: item.location,
            url: item.url,
            description: item.description,
            status: 'discovered',
            postedDate: item.postedDate || new Date(),
            keywords: JSON.stringify([keywords]),
          },
        });
        inserted++;
      }
    } catch (dbErr) {
      console.error(`[Scraper] DB error inserting job ${item.url}:`, dbErr);
    }
  }

  // 3. Refresh existing records that previously lacked full descriptions
  for (const { existingId, job } of matchedExistingToRefresh) {
    try {
      await prisma.job.update({
        where: { id: existingId },
        data: {
          description: job.description,
          updatedAt: new Date(),
        },
      });
      updated++;
    } catch (dbErr) {
      console.error(`[Scraper] DB error updating job ${existingId}:`, dbErr);
    }
  }

  return {
    scraped: matchedAll.length,
    inserted,
    updated,
    jobs: newJobsToInsert.length > 0 ? newJobsToInsert : matchedAll,
  };
}
