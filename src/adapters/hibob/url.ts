/*
 * HiBob's careers addresses (DESIGN-NEW-ATS §1 "HiBob"; the owner's snapshot hibob-0), read without the DOM:
 * - https://<tenant>.careers.hibob.com/jobs/<uuid>/apply is a posting's "Application" tab, its form (hibob-0);
 * - the job list's address and the page after submitting are not in the snapshot (its navbar links are router links
 *   with no href), so neither is read;
 * - 2026-12-10 (the audit's G-POST-OVERVIEW): https://<tenant>.careers.hibob.com/jobs/<uuid>, the "Overview" tab, is
 *   the posting (no form): the address TailorIT's HiBob board stores as the job's link (its hibobJobUrl) and its
 *   posting pattern reads, so the address people open. Read as page 'posting' of the same application, so the
 *   overview and its Application tab share one key, and a form-less hello there is a posting's (background/frames.ts
 *   postingAddress: TailorIT reads its /apply).
 * The canonical application URL is the form's address: https, the tenant's host, /jobs/<uuid>/apply, no query and no
 * fragment (null on the overview: it holds no form). TailorIT's parseAtsUrl reads the form's since its API 6, the
 * overview's in none yet (src/adapters/url.test.ts).
 */
import type { ApplicationUrl } from '../application-key';

/** A posting's id: a lower-case uuid, as the address writes it. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** A HiBob tenant's careers host, as src/shared/hosts.ts HOST_PLATFORMS lists it. */
const HOST_PATTERN = /^[a-z0-9-]+\.careers\.hibob\.com$/;

/** Whether an address is on a HiBob tenant's careers candidate host, over https on the default port and without
 *  credentials, as src/shared/hosts.ts platformOfUrl reads it. */
export function matchesUrl(url: URL): boolean {
  return url.protocol === 'https:' && url.port === '' && url.username === '' && url.password === ''
    && HOST_PATTERN.test(url.hostname);
}

/** The posting an address shows and which page of it (its overview or its Application tab), or null. */
export function parseHiBobUrl(url: URL): ApplicationUrl | null {
  if (!matchesUrl(url)) return null;
  const path = url.pathname.endsWith('/') ? url.pathname.slice(0, -1) : url.pathname;
  const [jobs, id, apply, ...rest] = path.split('/').slice(1);
  // 2026-12-10 (G-POST-OVERVIEW): /jobs/<uuid> alone is the overview.
  if (jobs !== 'jobs' || id === undefined || !UUID.test(id) || (apply !== undefined && apply !== 'apply')
    || rest.length > 0) return null;
  const tenant = url.hostname.slice(0, -'.careers.hibob.com'.length);
  return { platform: 'hibob', board: tenant, jobId: id, page: apply === undefined ? 'posting' : 'application',
    applicationUrl: `https://${url.hostname}/jobs/${id}/apply` };
}

/** The canonical application URL on the Application tab; null on the overview and on any other page. */
export function canonicalApplicationUrl(url: URL): string | null {
  const parsed = parseHiBobUrl(url);
  return parsed?.page === 'application' ? parsed.applicationUrl : null;
}
