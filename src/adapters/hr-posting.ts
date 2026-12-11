/*
 * 2026-12-10 (the audit's D6, G-ENGINE-ONLY-NO-CARD), moved here from background/job-cards.ts on 2026-12-11 (the review
 * of 2026-12-11, A-3): the candidate routes of the employee HR systems' domains that name one posting
 * (shared/hosts.ts lets the engine in on their whole candidate routes, lists and sign-ins included), each by its host,
 * its path and the one query parameter that names the posting, as the repository's addresses show them
 * (reports.test.ts, engine/bridge.test.ts; ADP Recruiting's requisition `r` as the engine reads it,
 * engine/src/background/tab-job-id-context.ts). Taleo Business Edition's viewRequisition is one of TailorIT's posting
 * patterns (`taleobe`), and ADP's tax-credit questionnaire (tcs.adp.com) names none.
 * - The job card is read on such a page with no frame of the extension (background/job-cards.ts framelessPosting).
 * - The page is named to TailorIT (tailorit-address.ts tailoritAddressOf: the card's lookup, its Add) by its origin,
 *   its path and the parameters that name its posting alone (`keep`, each once and of its form, in that order;
 *   hrPostingAddressOf): never its session (SuccessFactors' `_s.crb`), the source it was reached from, or any other
 *   parameter or fragment.
 */

/** One HR system's posting route (module header). */
export interface HrPostingRoute {
  readonly host: RegExp;
  readonly path: RegExp;
  /** The query parameter that names the posting: exactly one, of `value`'s form. */
  readonly id: string;
  readonly value: RegExp;
  /** The parameters the posting is named to TailorIT by, `id` among them, each kept where the page carries it once
   *  and of its form. */
  readonly keep: readonly { readonly name: string; readonly value: RegExp }[];
}

const DIGITS = /^\d{1,20}$/;
const WORD = /^[A-Za-z0-9_-]{1,64}$/;

/** The routes (module header). */
export const HR_POSTING_ROUTES: readonly HrPostingRoute[] = [
  // ADP MyJobs: a requisition's details, /<company>/cx/job-details?reqId=<n> (its /cx list and sign-in are not).
  { host: /^myjobs\.adp\.com$/, path: /^\/[A-Za-z0-9_-]{1,64}\/cx\/job-details\/?$/, id: 'reqId', value: DIGITS,
    keep: [{ name: 'reqId', value: DIGITS }] },
  // ADP Recruiting's public career center naming a requisition, RTI.home?c=<client>&d=<site>&r=<n> (its list names
  // none): the client and the career site name where the requisition is.
  { host: /^recruiting\.adp\.com$/, path: /^\/srccar\/public\/RTI\.home$/, id: 'r', value: DIGITS,
    keep: [{ name: 'c', value: DIGITS }, { name: 'd', value: WORD }, { name: 'r', value: DIGITS }] },
  // UKG Pro's job board on an employer's <n>.ultipro.com or .ca host: an opportunity's details.
  { host: /^[a-z0-9-]{1,63}\.ultipro\.(?:com|ca)$/,
    path: /^\/[A-Za-z0-9_-]{1,64}\/JobBoard\/[A-Za-z0-9-]{1,64}\/OpportunityDetail\/?$/, id: 'opportunityId',
    value: /^[A-Za-z0-9-]{1,64}$/, keep: [{ name: 'opportunityId', value: /^[A-Za-z0-9-]{1,64}$/ }] },
  // Eightfold's careers on app.eightfold.ai (?domain=<the company's>): a posting, by its pid.
  { host: /^app\.eightfold\.ai$/, path: /^\/careers\/?$/, id: 'pid', value: DIGITS,
    keep: [{ name: 'domain', value: /^[a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?$/i }, { name: 'pid', value: DIGITS }] },
  // BambooHR's job board: a posting.
  { host: /^[a-z0-9-]{1,63}\.bamboohr\.com$/, path: /^\/jobs\/view\.php$/, id: 'id', value: DIGITS,
    keep: [{ name: 'id', value: DIGITS }] },
  // SuccessFactors' career sites on sapsf.com and .eu: a requisition (its sign-in and account steps: job-cards.ts),
  // with the company it is the requisition of and the career page's view of it (career_ns=job_listing).
  { host: /^career\d{0,3}\.sapsf\.(?:com|eu)$/, path: /^\/career\/?$/, id: 'career_job_req_id', value: DIGITS,
    keep: [{ name: 'career_ns', value: /^[a-z_]{1,40}$/ }, { name: 'company', value: WORD },
      { name: 'career_job_req_id', value: DIGITS }] },
];

/** An address's host as the routes read it: in lower case, without a trailing dot. */
const hostOf = (url: URL): string => url.hostname.toLowerCase().replace(/\.+$/, '');

/** The route an https address names one posting by (module header), or null. */
export function hrPostingRouteOf(url: URL): HrPostingRoute | null {
  if (url.protocol !== 'https:') return null;
  const host = hostOf(url);
  return HR_POSTING_ROUTES.find((route) => {
    const values = url.searchParams.getAll(route.id);
    return route.host.test(host) && route.path.test(url.pathname) && values.length === 1
      && route.value.test(values[0]!);
  }) ?? null;
}

/** The address an HR system's posting page is named to TailorIT by (module header), or null off its routes. */
export function hrPostingAddressOf(url: URL): string | null {
  const route = hrPostingRouteOf(url);
  if (route === null || url.username !== '' || url.password !== '' || url.port !== '') return null;
  const kept: string[] = [];
  for (const { name, value } of route.keep) {
    const values = url.searchParams.getAll(name);
    const one = values.length === 1 ? values[0]! : null;
    if (one !== null && value.test(one)) kept.push(`${encodeURIComponent(name)}=${encodeURIComponent(one)}`);
  }
  return `https://${hostOf(url)}${url.pathname}?${kept.join('&')}`;
}
