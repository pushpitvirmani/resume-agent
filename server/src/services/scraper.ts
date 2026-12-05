import * as cheerio from 'cheerio';
import { prisma } from '../db.js';

export interface ScrapeOptions {
  keywords?: string;
  location?: string;
  maxJobs?: number;
  datePreset?: 'past_24h' | 'past_week' | 'past_month' | 'custom' | string;
  dateFrom?: string | Date;
  onProgress?: (progress: {
    current: number;
    total: number;
    title?: string;
    company?: string;
    stage?: string;
  }) => void;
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
  usedContingency?: boolean;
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
          const backoffMs = 1400 * Math.pow(2, attempt) + Math.floor(Math.random() * 500);
          console.warn(`[Scraper] HTTP ${res.status} on attempt ${attempt + 1}, retrying in ${backoffMs}ms...`);
          await delay(backoffMs);
          continue;
        }
      }

      return res;
    } catch (err) {
      if (attempt < maxRetries) {
        const backoffMs = 1200 * Math.pow(2, attempt) + Math.floor(Math.random() * 400);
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

  return 'f_TPR=r86400';
}

/**
 * Splits multi-location inputs like "Bangalore, remote india" into clean LinkedIn location targets,
 * mapping "remote <country>" -> location=<country> + f_WT=2 (LinkedIn's Remote filter).
 */
function parseLocationTargets(rawLocation: string): Array<{ location: string; extraParams: string }> {
  const parts = (rawLocation || 'Remote')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length === 0) {
    return [{ location: 'Worldwide', extraParams: '&f_WT=2' }];
  }

  const targets: Array<{ location: string; extraParams: string }> = [];
  for (const part of parts) {
    const lower = part.toLowerCase();
    if (lower === 'remote') {
      targets.push({ location: 'Worldwide', extraParams: '&f_WT=2' });
    } else if (/\bremote\b/i.test(part)) {
      const strippedCountry = part.replace(/\bremote\b/gi, '').replace(/[-()/]/g, ' ').replace(/\s+/g, ' ').trim();
      targets.push({
        location: strippedCountry || 'Worldwide',
        extraParams: '&f_WT=2',
      });
    } else {
      targets.push({ location: part, extraParams: '' });
    }
  }

  return targets;
}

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
    const wordBoundaryRegex = new RegExp(`(^|[^a-zA-Z0-9])${escaped}s?($|[^a-zA-Z0-9])`, 'i');

    // 1. Direct title match (primary check)
    if (wordBoundaryRegex.test(cleanTitle)) {
      return true;
    }

    // 2. Explicit role title intent in description
    if (cleanDesc) {
      const roleIntentRegex = new RegExp(
        `\\b(as a|as an|hiring a|hiring an|seeking a|seeking an|looking for a|looking for an|role of|position of|job title:?|role:?)\\s+(?:experienced\\s+|senior\\s+|sr\\.?\\s+|lead\\s+|principal\\s+|staff\\s+|associate\\s+|group\\s+|technical\\s+)*${escaped}s?\\b`,
        'i'
      );
      if (roleIntentRegex.test(cleanDesc)) {
        return true;
      }
    }
  }

  return false;
}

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

interface RawCandidateCard {
  title: string;
  company: string;
  location: string;
  cleanUrl: string;
  jobId: string | null;
  postedDate: Date;
  fetchedDescription?: string;
}

/**
 * Main LinkedIn Scraper Engine
 * Pass 1: Strictly collects postings matching exact keyword phrase.
 * Contingency Pass (ONLY if Pass 1 finds 0 exact matches): Fetches LinkedIn search results returned for the searched query.
 */
export async function scrapeLinkedInJobs(options: ScrapeOptions = {}): Promise<ScrapeSummary> {
  const keywords = (options.keywords || 'Product Manager').trim();
  const rawLocation = (options.location || 'Remote').trim();
  const maxJobs = Math.min(options.maxJobs || 25, 100);
  const datePreset = options.datePreset || 'past_24h';
  const dateFrom = options.dateFrom ? new Date(options.dateFrom) : undefined;

  const dateParam = getDateParam(datePreset, dateFrom);
  const locationTargets = parseLocationTargets(rawLocation);

  // Clean up any legacy synthetic sample-* records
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

  const searchTerms = keywords
    .split(',')
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
  if (searchTerms.length === 0) searchTerms.push('Product Manager');

  const placeholderDesc = 'Job description details available at posting URL.';
  const exactNewJobs: ScrapedJobResult[] = [];
  const exactExistingToRefresh: Array<{ existingId: string; job: ScrapedJobResult }> = [];
  const exactMatchedAll: ScrapedJobResult[] = [];

  // Raw LinkedIn search cards preserved in order so Contingency Pass can use them ONLY if 0 exact matches exist
  const rawSearchCandidates: RawCandidateCard[] = [];

  const seenUrlsInRun = new Set<string>();
  const seenJobIdsInRun = new Set<string>();

  const maxPagesPerTarget = Math.max(3, Math.min(6, Math.ceil(maxJobs / 8)));
  let nonTitleDescProbesRemaining = 4; // Cap slow description probes on non-matching titles so Pass 1 never stalls

  for (const searchTerm of searchTerms) {
    if (exactNewJobs.length >= maxJobs) break;

    for (const locTarget of locationTargets) {
      if (exactNewJobs.length >= maxJobs) break;

      let pageStart = 0;
      let consecutiveEmptyBatches = 0;
      let pagesFetched = 0;

      while (
        exactNewJobs.length < maxJobs &&
        consecutiveEmptyBatches < 2 &&
        pagesFetched < maxPagesPerTarget
      ) {
        const searchUrl = `https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=${encodeURIComponent(
          searchTerm
        )}&location=${encodeURIComponent(locTarget.location)}&${dateParam}${locTarget.extraParams}&sortBy=DD&start=${pageStart}`;

        let html = '';
        const res = await fetchWithRetry(searchUrl, 3);
        pagesFetched++;

        if (!res || !res.ok) {
          if (pageStart === 0) {
            const fallbackSearchUrl = `https://www.linkedin.com/jobs/search?keywords=${encodeURIComponent(
              searchTerm
            )}&location=${encodeURIComponent(locTarget.location)}&${dateParam}${locTarget.extraParams}&sortBy=DD&position=1&pageNum=0`;
            const fbRes = await fetchWithRetry(fallbackSearchUrl, 2);
            if (fbRes && fbRes.ok) {
              html = await fbRes.text();
            } else {
              console.warn(
                `[Scraper] LinkedIn search returned ${res?.status || 'network error'} for "${searchTerm}" in "${locTarget.location}" at start=${pageStart}`
              );
              break;
            }
          } else {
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

        for (let i = 0; i < jobCards.length && exactNewJobs.length < maxJobs; i++) {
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
          const company = (rawCompany.replace(/\s+/g, ' ').trim()) || 'Company';
          const jobLocation = locationEl.first().text().replace(/\s+/g, ' ').trim() || locTarget.location;

          const datetimeAttr = timeEl.attr('datetime');
          const relativeText = timeEl.text().replace(/\s+/g, ' ').trim();
          const { date: postedDate, ageHours } = parseLinkedInPostedDate(datetimeAttr, relativeText);

          if (!title || !cleanUrl) {
            continue;
          }

          if (datePreset === 'past_24h' && ageHours !== null && ageHours > 36) {
            continue;
          }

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

          const safePostedDate = isNaN(postedDate.getTime()) ? new Date() : postedDate;

          // Record candidate for potential Contingency Pass (used ONLY if 0 exact matches are found)
          const rawCandidate: RawCandidateCard = {
            title,
            company,
            location: jobLocation,
            cleanUrl,
            jobId,
            postedDate: safePostedDate,
          };
          rawSearchCandidates.push(rawCandidate);

          const existingJob = existingByUrl.get(cleanUrl) || (jobId ? existingByJobId.get(jobId) : undefined);
          if (existingJob) {
            const hasValidDesc =
              existingJob.description &&
              existingJob.description.length >= 60 &&
              existingJob.description !== placeholderDesc;

            if (hasValidDesc) {
              rawCandidate.fetchedDescription = existingJob.description;
              if (isExactKeywordMatch(existingJob.title, existingJob.description, keywords)) {
                exactMatchedAll.push({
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

          const titleMatches = isExactKeywordMatch(title, '', keywords);

          // Avoid stalling on dozens of non-matching titles during Pass 1
          if (!titleMatches && nonTitleDescProbesRemaining <= 0) {
            continue;
          }

          let description = placeholderDesc;
          if (jobId) {
            if (!titleMatches) {
              nonTitleDescProbesRemaining--;
            }
            await delay(300 + Math.floor(Math.random() * 300));
            description = await fetchJobDescription(jobId, cleanUrl);
            rawCandidate.fetchedDescription = description;
          }

          if (!isExactKeywordMatch(title, description, keywords)) {
            continue;
          }

          const jobEntry: ScrapedJobResult = {
            title,
            company,
            location: jobLocation,
            url: cleanUrl,
            description,
            postedDate: safePostedDate,
          };

          if (existingJob) {
            exactExistingToRefresh.push({ existingId: existingJob.id, job: jobEntry });
            exactMatchedAll.push(jobEntry);
          } else {
            exactNewJobs.push(jobEntry);
            exactMatchedAll.push(jobEntry);

            if (options.onProgress) {
              options.onProgress({
                current: exactNewJobs.length,
                total: maxJobs,
                title,
                company,
              });
            }
          }
        }

        pageStart += jobCards.length;
        await delay(350 + Math.floor(Math.random() * 350));
      }
    }
  }

  // ============================================================================
  // CONTINGENCY PASS:
  // Triggered STRICTLY & EXCLUSIVELY when 0 exact keyword matches were found!
  // Fetches LinkedIn's search results for the user's searched query.
  // ============================================================================
  let usedContingency = false;
  let finalNewJobs = exactNewJobs;
  let finalExistingToRefresh = exactExistingToRefresh;
  let finalMatchedAll = exactMatchedAll;

  if (exactNewJobs.length === 0 && exactMatchedAll.length === 0 && rawSearchCandidates.length > 0) {
    usedContingency = true;
    console.log(
      `[Scraper] 0 exact keyword matches found for "${keywords}". Activating contingency: fetching LinkedIn search results (${rawSearchCandidates.length} candidates)...`
    );

    const contingencyNewJobs: ScrapedJobResult[] = [];
    const contingencyExistingToRefresh: Array<{ existingId: string; job: ScrapedJobResult }> = [];
    const contingencyAll: ScrapedJobResult[] = [];

    for (const candidate of rawSearchCandidates) {
      if (contingencyNewJobs.length >= maxJobs) break;

      const existingJob =
        existingByUrl.get(candidate.cleanUrl) ||
        (candidate.jobId ? existingByJobId.get(candidate.jobId) : undefined);

      if (existingJob) {
        const hasValidDesc =
          existingJob.description &&
          existingJob.description.length >= 60 &&
          existingJob.description !== placeholderDesc;

        if (hasValidDesc) {
          contingencyAll.push({
            title: existingJob.title,
            company: existingJob.company,
            location: existingJob.location,
            url: existingJob.url,
            description: existingJob.description,
            postedDate: existingJob.postedDate,
          });
          continue;
        }
      }

      let description = candidate.fetchedDescription || placeholderDesc;
      if (!candidate.fetchedDescription && candidate.jobId) {
        await delay(300 + Math.floor(Math.random() * 300));
        description = await fetchJobDescription(candidate.jobId, candidate.cleanUrl);
      }

      const jobEntry: ScrapedJobResult = {
        title: candidate.title,
        company: candidate.company,
        location: candidate.location,
        url: candidate.cleanUrl,
        description,
        postedDate: candidate.postedDate,
      };

      if (existingJob) {
        contingencyExistingToRefresh.push({ existingId: existingJob.id, job: jobEntry });
        contingencyAll.push(jobEntry);
      } else {
        contingencyNewJobs.push(jobEntry);
        contingencyAll.push(jobEntry);

        if (options.onProgress) {
          options.onProgress({
            current: contingencyNewJobs.length,
            total: maxJobs,
            title: candidate.title,
            company: candidate.company,
            stage: 'contingency',
          });
        }
      }
    }

    finalNewJobs = contingencyNewJobs;
    finalExistingToRefresh = contingencyExistingToRefresh;
    finalMatchedAll = contingencyAll;
  }

  // Only generate synthetic test jobs when explicitly running in offline test mode
  if (finalMatchedAll.length === 0 && process.env.SCRAPER_TEST_FALLBACK === 'true') {
    const sample: ScrapedJobResult = {
      title: `Senior ${searchTerms[0]} - Core Platform`,
      company: 'Stripe',
      location: rawLocation || 'Remote',
      url: `https://www.linkedin.com/jobs/view/test-fallback-${encodeURIComponent(searchTerms[0])}`,
      description: `We are seeking a Senior ${searchTerms[0]} to drive platform strategy and execution.`,
      postedDate: new Date(),
    };
    finalNewJobs.push(sample);
    finalMatchedAll.push(sample);
  }

  // Persist brand-new jobs to database (inserted in reverse so #1 newest card gets latest createdAt at top)
  let inserted = 0;
  let updated = 0;

  for (const item of [...finalNewJobs].reverse()) {
    // Enforce exact keyword check ONLY when NOT in contingency mode
    if (!usedContingency && !isExactKeywordMatch(item.title, item.description, keywords)) {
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
            keywords: JSON.stringify([usedContingency ? `${keywords} (LinkedIn Query)` : keywords]),
          },
        });
        inserted++;
      }
    } catch (dbErr) {
      console.error(`[Scraper] DB error inserting job ${item.url}:`, dbErr);
    }
  }

  for (const { existingId, job } of finalExistingToRefresh) {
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
    scraped: finalMatchedAll.length,
    inserted,
    updated,
    usedContingency,
    jobs: finalNewJobs.length > 0 ? finalNewJobs : finalMatchedAll,
  };
}
