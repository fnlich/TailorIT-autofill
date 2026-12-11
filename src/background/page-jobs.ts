/*
 * 2026-12-06, the owner's spec for the side panel's Autofill page ("If link is not supported platform: top: `Autofill
 * Not Supported`, and then bottom: `Add this job` button"): on a page Autofill does not work on, "Add this job" adds the
 * job the page shows to TailorIT's jobs and the person's tracker as Saved, as Jobright's does, with TailorIT's
 * POST /api/autofill/jobs/from-page (its contract: the page's https address and what the person sees on it, kept by
 * TailorIT as untrusted text, never fetched or followed).
 * - The page is read on the person's click only (panel/addFromPage), in the tab's top document as Chrome names it now
 *   (scripting.topDocument), by jobPageProbe below, run there in the isolated world (scripting.executeScript `func`):
 *   the page's JobPosting data (schema.org JSON-LD, which job boards and career sites publish for search engines), else
 *   its og:title or first heading and og:site_name, and its main text. The posting's HTML is read as text in an inert
 *   document (DOMParser), never in the page's own.
 * - Nothing is sent where the page names no title, company or text ('unreadable'), nor for an address that is not
 *   https (TailorIT's rule: 'unsupported').
 * - At most PAGE_JOB_LIMIT a minute per tab; what TailorIT answered says 'added' (new to it) or 'saved' (it had the
 *   job), or why not (job-cards.ts addOutcomeOf).
 * - 2026-12-10 (the audit's G-NO-ADD-UNREADABLE, D6): the job card's own Add, on a card that says TailorIT does not
 *   have the job and cannot add it by its link (job-cards.ts canAdd), is this add too (createDocumentAdd), read in the
 *   card's own document (the card frame's, or a frameless page's top document) and sent with that document's address
 *   as every lookup names it (2026-12-11, the review's A-4: before, the address as it is), so TailorIT keeps the
 *   address the card looks the job up by; job-cards.ts keeps its answer's lookup as the card. Never from a private
 *   tab (job-cards.ts asks first). Its own PAGE_JOB_LIMIT per tab.
 * No log line names the page, the job or its text: flags and statuses.
 */
import {
  AUTOFILL_FROM_PAGE_LIMITS, AUTOFILL_LOOKUP_URL_MAX, cutAtWord, type AutofillFromPageRequest,
  type AutofillLookupResponse, // 2026-12-10 (the audit's G-NO-ADD-UNREADABLE)
} from '../contract/tailorit';
import { tailoritAddressOf } from '../adapters/tailorit-address'; // 2026-12-11 (the review of 2026-12-11, A-4)
import { ok, type Answer } from '../messaging/envelope';
import { ADD_JOB_OUTCOMES } from '../messaging/page-schemas';
import type { AddJobOutcome, PageMessage } from '../messaging/schemas';
import type { SitesScripting } from '../platform/types';
import { log } from '../shared/log';
import { addOutcomeOf } from './job-cards';
import type { createRateLimit } from './locks';
import type { ServerClient } from './server-client';

/** Adds per tab and minute: the person's clicks, each one request to TailorIT. */
export const PAGE_JOB_LIMIT = { count: 4, windowMs: 60_000 } as const;

/** What the page shows of its job, as jobPageProbe reads it (each '' when the page names none). */
export interface PageJob {
  title: string;
  company: string;
  location: string;
  description: string;
}

/**
 * The function the worker runs in the tab's top document (module header). Self-contained: Chrome sends its source alone,
 * so it names only its arguments and the page's globals. `limits` are TailorIT's caps (AUTOFILL_FROM_PAGE_LIMITS), each
 * text cut to its own; `doc` is the page's document (a test passes a fixture's).
 */
export function jobPageProbe(limits: { title: number; company: number; location: number; description: number },
  // eslint-disable-next-line no-restricted-globals -- read in the page this function is run in, never in the worker
  doc: Document = document): PageJob {
  const clean = (text: unknown, max: number): string => (typeof text === 'string'
    ? text.replace(/\s+/g, ' ').trim().slice(0, max) : '');
  const textOfHtml = (html: string): string => {
    try {
      return new DOMParser().parseFromString(html, 'text/html').body?.textContent ?? '';
    } catch {
      return '';
    }
  };
  const nameOf = (value: unknown): string => {
    if (typeof value === 'string') return value;
    if (Array.isArray(value)) return nameOf(value[0]);
    if (value !== null && typeof value === 'object') return nameOf((value as Record<string, unknown>).name);
    return '';
  };
  const postings: Array<Record<string, unknown>> = [];
  const visit = (node: unknown, depth: number): void => {
    if (depth > 6 || node === null || typeof node !== 'object' || postings.length > 0) return;
    if (Array.isArray(node)) {
      for (const each of node.slice(0, 50)) visit(each, depth + 1);
      return;
    }
    const record = node as Record<string, unknown>;
    const type = record['@type'];
    if ((Array.isArray(type) ? type : [type]).some((each) => typeof each === 'string'
      && /(?:^|[/#:])JobPosting$/.test(each))) {
      postings.push(record);
      return;
    }
    if (record['@graph'] !== undefined) visit(record['@graph'], depth + 1);
  };
  for (const script of Array.from(doc.querySelectorAll('script[type="application/ld+json"]')).slice(0, 20)) {
    try {
      visit(JSON.parse(script.textContent ?? ''), 0);
    } catch {
      // Not JSON: the next one.
    }
  }
  const posting = postings[0] ?? null;
  const meta = (name: string): string => doc.querySelector(`meta[property="${name}"], meta[name="${name}"]`)
    ?.getAttribute('content') ?? '';
  const placeOf = (value: unknown): string => {
    const each = Array.isArray(value) ? value : [value];
    const places = each.slice(0, 5).map((place) => {
      if (place === null || typeof place !== 'object') return typeof place === 'string' ? place : '';
      const address = (place as Record<string, unknown>).address;
      if (typeof address === 'string') return address;
      if (address === null || typeof address !== 'object') return nameOf(place);
      const parts = address as Record<string, unknown>;
      return [parts.addressLocality, parts.addressRegion, nameOf(parts.addressCountry)]
        .filter((part): part is string => typeof part === 'string' && part.trim() !== '').join(', ');
    }).filter((place) => place.trim() !== '');
    return places.join('; ');
  };
  const heading = doc.querySelector('h1')?.textContent ?? '';
  const main = doc.querySelector('main, [role="main"], article') ?? doc.body;
  const remote = posting !== null && /telecommute/i.test(String(posting.jobLocationType ?? '')) ? 'Remote' : '';
  return {
    title: clean(posting === null ? '' : posting.title, limits.title)
      || clean(meta('og:title'), limits.title) || clean(heading, limits.title) || clean(doc.title, limits.title),
    company: clean(posting === null ? '' : nameOf(posting.hiringOrganization), limits.company)
      || clean(meta('og:site_name'), limits.company),
    location: clean(posting === null ? '' : placeOf(posting.jobLocation) || remote, limits.location),
    description: clean(posting !== null && typeof posting.description === 'string' ? textOfHtml(posting.description) : '',
      limits.description) || clean((main as HTMLElement | null)?.innerText ?? '', limits.description),
  };
}

/** chrome.scripting as the add needs it (platform/chrome.ts createClosedScripting): runs `func` with `args` in one
 *  document of a tab and answers what it returned there. */
export interface PageJobScripting {
  run(tabId: number, target: { frameId: number; documentId?: string }, func: typeof jobPageProbe,
    args: [Parameters<typeof jobPageProbe>[0]]): Promise<unknown>;
}

/** What the add needs. */
export interface PageJobsDeps {
  server: Pick<ServerClient, 'addFromPage'>;
  scripting: PageJobScripting;
  topDocument: SitesScripting['topDocument'];
  connected(): Promise<boolean>;
  limit: ReturnType<typeof createRateLimit>;
}

/** What a probe's answer is, checked: four strings, or null. */
function pageJobOf(raw: unknown): PageJob | null {
  if (raw === null || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  const text = (key: keyof PageJob) => (typeof record[key] === 'string' ? (record[key] as string).trim() : '');
  return { title: text('title'), company: text('company'), location: text('location'), description: text('description') };
}

/** The request for what the page shows, or null when it names no title, company or text (module header). */
export function fromPageRequestOf(url: string, page: PageJob): AutofillFromPageRequest | null {
  const limits = AUTOFILL_FROM_PAGE_LIMITS;
  const title = cutAtWord(page.title, limits.title);
  const company = cutAtWord(page.company, limits.company);
  const description = cutAtWord(page.description, limits.description);
  if (title === '' || company === '' || description === '') return null;
  const location = cutAtWord(page.location, limits.location);
  return { url, title, company, description, ...(location === '' ? {} : { location }) };
}

type AddFromPage = Extract<PageMessage, { type: 'panel/addFromPage' }>;

/** What an add from a page gave: its outcome, and the lookup TailorIT answered with the job (null: none). */
export interface PageJobSent {
  outcome: AddJobOutcome;
  lookup: AutofillLookupResponse | null;
}

/** Reads the job one document of the tab shows (jobPageProbe, run there) and sends it with `url`, that document's
 *  address (module header): 'unsupported' for an address that is not https or too long, 'unreadable' for a page that
 *  names no title, company or text, else what TailorIT answered. */
async function sendPageJob(deps: Pick<PageJobsDeps, 'server' | 'scripting'>, tabId: number,
  target: { frameId: number; documentId?: string }, url: string): Promise<PageJobSent> {
  let address: URL;
  try {
    address = new URL(url);
  } catch {
    return { outcome: 'unreadable', lookup: null };
  }
  if (address.protocol !== 'https:' || url.length > AUTOFILL_LOOKUP_URL_MAX) {
    return { outcome: 'unsupported', lookup: null };
  }
  if (deps.server.addFromPage === undefined) return { outcome: 'unavailable', lookup: null };
  const limits = AUTOFILL_FROM_PAGE_LIMITS;
  const raw = await deps.scripting.run(tabId, target, jobPageProbe,
    [{ title: limits.title, company: limits.company, location: limits.location, description: limits.description }])
    .catch(() => null);
  const page = pageJobOf(raw);
  const request = page === null ? null : fromPageRequestOf(url, page);
  if (request === null) return { outcome: 'unreadable', lookup: null };
  const sent = await deps.server.addFromPage(request);
  if (!sent.ok) return { outcome: addOutcomeOf(sent), lookup: null };
  return { outcome: sent.value.created ? 'added' : 'saved', lookup: sent.value.lookup ?? null };
}

/** panel/addFromPage's handler (module header). */
export function createPageJobs(deps: PageJobsDeps) {
  return async function addFromPage({ tabId }: AddFromPage): Promise<Answer<{ outcome: AddJobOutcome }>> {
    const answer = (outcome: AddJobOutcome) => {
      log('job.from-page', { outcome: ADD_JOB_OUTCOMES.indexOf(outcome) });
      return ok({ outcome });
    };
    if (deps.limit.take(`${tabId}/`) !== null) return answer('rate-limited');
    if (!(await deps.connected())) return answer('not-connected');
    if (deps.server.addFromPage === undefined) return answer('unavailable');
    const top = await deps.topDocument(tabId).catch(() => null);
    if (top === null) return answer('unreadable');
    return answer((await sendPageJob(deps, tabId, { frameId: 0, documentId: top.documentId }, top.url)).outcome);
  };
}

/** 2026-12-10 (the audit's G-NO-ADD-UNREADABLE, D6): what the job card's add from a page needs (module header). */
export type DocumentAddDeps = Pick<PageJobsDeps, 'server' | 'scripting' | 'limit'>;

/** 2026-12-10 (the audit's G-NO-ADD-UNREADABLE, D6): the job card's add from what one document of the tab shows, with
 *  that document's address (module header). The card decides where (never a private tab) and keeps the lookup.
 *  2026-12-11 (the review of 2026-12-11, A-4): the address as every lookup names the document to TailorIT
 *  (tailorit-address.ts tailoritAddressOf, server-client.ts lookup), so TailorIT keeps the address the card's lookup
 *  names, and never a query token or session of the page (UKG Ready's ActiveSessionId, SuccessFactors' _s.crb, a
 *  company page's query); Add this job above sends the page's address as it is, as its contract says. */
export function createDocumentAdd(deps: DocumentAddDeps) {
  return async function addFromDocument(tabId: number, target: { frameId: number; documentId?: string },
    url: string): Promise<PageJobSent> {
    const sent = deps.limit.take(`${tabId}/`) !== null ? { outcome: 'rate-limited' as const, lookup: null }
      : await sendPageJob(deps, tabId, target, tailoritAddressOf(url));
    log('job.from-page', { outcome: ADD_JOB_OUTCOMES.indexOf(sent.outcome) });
    return sent;
  };
}
