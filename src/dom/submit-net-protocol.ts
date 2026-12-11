/*
 * v5 p2-detect (PLAN decision 14, adopted for "applied" detection; the engine audit's J11 and gap 3): the network signs
 * that an application was sent, shared by the page-world submit watcher (page/submit-watch.ts, world MAIN, from
 * entrypoints/submit-watch.content.ts) and the isolated world's reading of them (content/submitted.ts
 * watchNetworkSigns), so neither drifts from the other. Like Jobright 1.25.2's main-world submission watchers
 * (myworkday-submission-network.js, oraclecloud-submission-network-main.js, successfactors-submission-network-main.js,
 * clearcompany-submission-network-main.js), read for their behaviour, written here in our own code and words (the
 * owner, 2026-11-08: "Jobright is sample, and it works perfectly. you can use it"): a platform whose page after
 * submitting no snapshot shows is told sent by the answer to its own request that sends the application.
 * - Workday: the application's finalize, POST /wday/cxs/<tenant>/jobapplication/<id>/finalize on the page's own origin
 *   (no query, or Jobright's observed type=completeAgencySubmission), answered 200, not redirected, its answer a JSON
 *   object naming the application (a non-empty `id`) and holding no `error` or `errors` (Jobright's
 *   isSuccessfulWorkdayFinalize, read as its behaviour).
 * - ClearCompany: the last page's answers, POST /api/v1/careers/apply/form/<form>/<job>/responses/<candidate>
 *   ?isInternalEdit=false&advanceToEnd=false[&pageNumber=<n>], answered 200, then the completed workflow's message,
 *   GET /api/v1/careers/apply/form/<form>/message/completedMessage/<language>[?reqId=&candidateId=&_=], answered 200
 *   (every id a uuid), both on the page's own origin and not redirected: the page asks for that message only once the
 *   application's workflow ended. Status only.
 * - Oracle Recruiting Cloud: the application's two POSTs to /hcmRestApi/resources/<version|latest>/
 *   recruitingCEJobApplications on the page's own origin, told apart by the request's own `action` (CREATE, then
 *   CONFIRM) for the posting the page shows (its `requisitionNumber` the address's job id), each answered 2xx: the
 *   CREATE's answer naming a `submissionId`, the CONFIRM's saying `confirmedFlag` and `activeFlag` true for the same
 *   posting (Jobright's parseOraclecloudSubmissionRequest, isOraclecloudCreatedApplication and
 *   isOraclecloudConfirmedApplication, read as their behaviour).
 * - SuccessFactors: no request of its own the page's fetch or XMLHttpRequest shows a result in (its DWR call answers
 *   200 whatever happened): the page's own rcmHybridJobApplicationControllerASProxy.applyJob, called for this posting
 *   as a new application (its request's `jobReqId` the page's, `appId` -1, not `viewApplicationMode`), whose callback is
 *   given a result with `success` true and a `jobApplicationActionResponse` (Jobright's
 *   installSuccessFactorsSubmissionCapture, parseSuccessFactorsApplyRequest and parseSuccessFactorsApplyResponse, read
 *   as their behaviour).
 * - 2026-12-10 (the audit's S2-02 (a)): BrassRing's Talent Gateway (sjobs.brassring.com, krb-sjobs.brassring.com: no
 *   platform of the extension's, which reads its pages as a company's; the autofill engine fills them), whose only
 *   success rule the reference read from the network (its brassring-submission-network.js, engine/src/core/
 *   brassring-submission-network.ts: parseBrassringSubmissionRequest, parseBrassringSubmissionResponse and
 *   validateBrassringSubmissionMetadata, ported here with their own checks): the application's final POST
 *   /GQWeb/SaveAndNextPage on the page's own origin, its partnerid and siteid the page's (the page an application page
 *   of /TGnewUI/Search/home/HomeWithPreLoad naming one numeric partnerid, siteid and jobid), whose body's
 *   serializedRequest says Submit for this job (not a draft, a preview or a step back, not knocked out), answered 2xx,
 *   not redirected, with a page whose one hidden input#pagemetadata says the confirmation page type (4) for the same
 *   partner, site and job, nothing failed, nothing previewed, no duplicate, no error. The reference's own gates beside
 *   it are left out: its trusted click on the Submit within a second (the extension's arm of the Submit stands for it:
 *   the isolated world takes the sign only after a Submit this document armed), and its reading of the answer's
 *   content type and its stream (no header is read here; its text is read whole, at most BRASSRING_BODY_MAX characters,
 *   as the reference's 5,000,000 bytes). No live capture of BrassRing's requests exists: the shapes are the reference's.
 *   2026-12-10 (the audit's review, C-8): every step of its questionnaire sends that request, so its body is read at
 *   most BRASSRING_REQUEST_MAX characters, and the page it is answered with is read only where that body said Submit.
 * What a watcher reads: a request's method and address, its answer's status and whether it was redirected; and, on
 * these platforms alone, the one yes-or-no fact named above from the request's or the answer's own body (at most
 * NET_BODY_MAX characters of text, parsed as JSON, read field by field here and dropped; BrassRing's request at most
 * BRASSRING_REQUEST_MAX; its answer, a page, at most BRASSRING_BODY_MAX, its one input's value read as JSON by the
 * page-world watcher's own parse, then dropped). An answer is read only where its request's own fact lets a sign follow
 * (signFollows, C-8).
 * Never a header; nothing is kept; the only thing that leaves the page's world is which sign it saw (NetSign), on a
 * SUBMIT_NET_EVENT dispatched on the document, its detail a JSON string (a string crosses Chrome's worlds, an object
 * does not). The page fully
 * controls its own world: it can forge that event as it can draw a success message, so the isolated world takes a
 * sign only after a Submit this document armed (content/runtime.ts arm), in the platform's order (NET_SEQUENCES), and
 * only while the page shows no error (content/press.ts refusalNow); the worker only from the frame and document that
 * armed it (background/submissions.ts).
 * Pure: no page global, so both worlds load it.
 */

/** The event a watcher tells a sign with, on the document. */
export const SUBMIT_NET_EVENT = 'tailorit:submit-net';

/** The platforms with a network sign (their hosts: shared/hosts.ts SUBMIT_WATCH_MATCHES). */
export const NET_PLATFORMS = ['workday', 'clearcompany', 'oracle', 'successfactors'] as const;
export type NetPlatform = (typeof NET_PLATFORMS)[number];
/** 2026-12-10 (the audit's S2-02 (a)): the sites with a network sign that are no platform of the extension's (their
 *  hosts: BRASSRING_WATCH_MATCHES), and what a watcher installs for: a platform's or such a site's. */
export const NET_SITES = ['brassring'] as const;
export type NetSite = (typeof NET_SITES)[number];
export type NetWatched = NetPlatform | NetSite;

/** What a watcher can tell (module header). */
export const NET_SIGNS = ['workday-finalize', 'clearcompany-responses', 'clearcompany-completed', 'oracle-created',
  'oracle-confirmed', 'successfactors-applied', 'brassring-submitted'] as const;
export type NetSign = (typeof NET_SIGNS)[number];

/** A request a watcher waits on the answer of (netRequestOf). */
export type NetRequest = 'workday-finalize' | 'clearcompany-responses' | 'clearcompany-completed' | 'oracle-application'
  | 'brassring-submit';

/** The one fact a request's own body says (requestFactOf): Oracle's action, or that BrassRing's is this job's Submit. */
export type NetRequestFact = 'CREATE' | 'CONFIRM' | 'SUBMIT' | null;

/** Each platform's signs, in the order sending an application makes them: all of them, so, is "sent". */
export const NET_SEQUENCES: Readonly<Record<NetWatched, readonly NetSign[]>> = {
  workday: ['workday-finalize'],
  clearcompany: ['clearcompany-responses', 'clearcompany-completed'],
  oracle: ['oracle-created', 'oracle-confirmed'],
  successfactors: ['successfactors-applied'],
  brassring: ['brassring-submitted'],
};

/** 2026-12-10 (S2-02 (a)): where the submit watcher's script is matched for BrassRing's Talent Gateway (module header):
 *  its two candidate hosts, every path (the watcher installs only under its /TGnewUI/ app: brassringWatchAt). No ATS
 *  host of the extension's (shared/hosts.ts ATS_MATCHES): its pages are a company's to the extension. */
export const BRASSRING_WATCH_MATCHES = ['https://sjobs.brassring.com/*', 'https://krb-sjobs.brassring.com/*'] as const;
/** BrassRing's answer, a page, read at most this many characters (the reference's 5,000,000 bytes); and its one
 *  input's value, the page's metadata, parsed as JSON within it (2026-12-10, the audit's review, C-9: the reference's
 *  parse had no bound of its own, and NET_BODY_MAX could have refused a long one). */
export const BRASSRING_BODY_MAX = 5_000_000;
/** 2026-12-10 (the audit's review, C-8): BrassRing's request body, and the serializedRequest in it, read at most this
 *  many characters. Every step of its questionnaire sends this request, and each one's body is parsed to learn whether
 *  it is the Submit, so it is bounded (the reference read only the one request after its Submit's click, whole). No live
 *  capture says how long the last step's body is: a bound as small as NET_BODY_MAX could miss the Submit without a
 *  word, so this one is about 15 times it, a fifth of the answer's. */
export const BRASSRING_REQUEST_MAX = 1_000_000;

/** A detail, at most this many characters. */
export const NET_DETAIL_MAX = 64;
/** A body a watcher reads its one fact from, at most this many characters (Jobright reads at most 64 KiB). */
export const NET_BODY_MAX = 65_536;

/** Whether a platform has a network sign. */
export function isNetPlatform(platform: string): platform is NetPlatform {
  return (NET_PLATFORMS as readonly string[]).includes(platform);
}

/** 2026-12-10 (S2-02 (a)): whether a watcher installs for `name`: a platform's or a site's network sign. */
export function isNetWatched(name: string): name is NetWatched {
  return isNetPlatform(name) || (NET_SITES as readonly string[]).includes(name);
}

const UUID = '[A-Fa-f0-9]{8}(?:-[A-Fa-f0-9]{4}){3}-[A-Fa-f0-9]{12}';
/** Workday's finalize (module header). */
const WORKDAY_FINALIZE = /^\/wday\/cxs\/[A-Za-z0-9_-]{1,100}\/jobapplication\/[A-Za-z0-9_-]{1,100}\/finalize$/;
/** ClearCompany's answers to a page, and its completed workflow's message (module header). */
const CLEARCOMPANY_RESPONSES = new RegExp(`^/api/v1/careers/apply/form/${UUID}/${UUID}/responses/${UUID}$`);
const CLEARCOMPANY_COMPLETED = new RegExp(
  `^/api/v1/careers/apply/form/${UUID}/message/completedMessage/[a-z]{2}(?:-[A-Za-z]{2})?$`);
/** Oracle's job applications resource (module header). */
const ORACLE_APPLICATIONS = /^\/hcmRestApi\/resources\/(?:\d+(?:\.\d+)*|latest)\/recruitingCEJobApplications\/?$/;
/** The posting an Oracle Candidate Experience page shows: .../sites/<site>/job/<id> or .../jobs/preview/<id>. */
const ORACLE_POSTING = /\/sites\/[A-Za-z0-9_-]+\/(?:job|jobs\/preview)\/([A-Za-z0-9_-]+)(?:\/|$)/;
/** An id as Oracle and SuccessFactors write one: a positive safe integer, or letters, digits, '_' and '-'. */
const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;
/** BrassRing's candidate hosts, its application page and its final request (module header), as the reference read them
 *  (engine/src/core/brassring-submission-network.ts). */
const BRASSRING_HOST = /^(?:sjobs|krb-sjobs)\.brassring\.com$/;
const BRASSRING_APP = /^\/TGnewUI\//i;
const BRASSRING_PAGE = /^\/TGnewUI\/Search\/home\/HomeWithPreLoad$/i;
const BRASSRING_SUBMIT = '/GQWeb/SaveAndNextPage';

/** A query's parameters, each name at most once and among `allowed`; null otherwise. */
function paramsOf(url: URL, allowed: readonly string[]): Map<string, string> | null {
  const params = new Map<string, string>();
  for (const [name, value] of url.searchParams) {
    if (!allowed.includes(name) || params.has(name)) return null;
    params.set(name, value);
  }
  return params;
}

/** The request a watcher waits on the answer of, read before it is sent from its method and address alone: on the
 *  page's own origin (`pageHref`'s), with no user name, password or fragment, in the platform's shape (module header).
 *  Null for every other request (and always on SuccessFactors, whose sign is its proxy's callback). */
export function netRequestOf(platform: NetWatched, pageHref: string, method: string, requestHref: string): NetRequest | null {
  let page: URL;
  let url: URL;
  try {
    page = new URL(pageHref);
    url = new URL(requestHref, page);
  } catch {
    return null;
  }
  if (url.origin !== page.origin || url.protocol !== 'https:' || url.username !== '' || url.password !== ''
    || url.hash !== '') return null;
  const verb = method.toUpperCase();
  if (platform === 'workday') {
    if (verb !== 'POST' || !WORKDAY_FINALIZE.test(url.pathname)) return null;
    const params = paramsOf(url, ['type']);
    return params !== null && (params.size === 0 || params.get('type') === 'completeAgencySubmission')
      ? 'workday-finalize' : null;
  }
  if (platform === 'oracle') {
    return verb === 'POST' && url.search === '' && ORACLE_APPLICATIONS.test(url.pathname) ? 'oracle-application' : null;
  }
  if (platform === 'brassring') {
    // 2026-12-10 (S2-02 (a)): the application's final request, for the partner and site of the job the page is for.
    const job = brassringJobOf(page.href);
    return job !== null && verb === 'POST' && url.pathname === BRASSRING_SUBMIT
      && brassringIdOf(url, 'partnerid') === job.partnerId && brassringIdOf(url, 'siteid') === job.siteId
      ? 'brassring-submit' : null;
  }
  if (platform !== 'clearcompany') return null;
  if (verb === 'POST' && CLEARCOMPANY_RESPONSES.test(url.pathname)) {
    const params = paramsOf(url, ['isInternalEdit', 'advanceToEnd', 'pageNumber']);
    if (params === null || params.get('isInternalEdit') !== 'false' || params.get('advanceToEnd') !== 'false') return null;
    const pageNumber = params.get('pageNumber');
    return pageNumber === undefined || /^\d{1,4}$/.test(pageNumber) ? 'clearcompany-responses' : null;
  }
  if (verb === 'GET' && CLEARCOMPANY_COMPLETED.test(url.pathname)) {
    const params = paramsOf(url, ['reqId', 'candidateId', '_']);
    if (params === null) return null;
    const stamp = params.get('_');
    return stamp === undefined || /^\d{1,20}$/.test(stamp) ? 'clearcompany-completed' : null;
  }
  return null;
}

/** Whether a request's sign needs its request's own body read first (Oracle's action, BrassRing's Submit). */
export function readsRequestBody(request: NetRequest): boolean {
  return request === 'oracle-application' || request === 'brassring-submit';
}

/** Whether a request's sign needs its answer's body read (Workday's application id, Oracle's flags, BrassRing's page's
 *  metadata). */
export function readsAnswerBody(request: NetRequest): boolean {
  return request === 'workday-finalize' || request === 'oracle-application' || request === 'brassring-submit';
}

/** 2026-12-10 (the audit's review, C-8): whether a sign can follow a request, given the one fact its own body said
 *  (requestFactOf): always where that body is not read; for Oracle's and BrassRing's, only where it said CREATE,
 *  CONFIRM or Submit, as netSignOf makes none otherwise. The watcher reads no answer where none can: not the page
 *  BrassRing answers each step of its questionnaire with. */
export function signFollows(request: NetRequest, action: NetRequestFact): boolean {
  return !readsRequestBody(request) || action !== null;
}

/** A body's text as JSON (module header: at most NET_BODY_MAX characters, or `max`), else undefined. */
export function bodyJson(text: unknown, max = NET_BODY_MAX): unknown {
  if (typeof text !== 'string' || text.length > max) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

/** An object's field, Oracle writing some in either case (action or Action). */
function field(value: unknown, name: string): unknown {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
  const record = value as Record<string, unknown>;
  const upper = name[0]!.toUpperCase() + name.slice(1);
  return Object.hasOwn(record, name) ? record[name] : record[upper];
}

/** An id as a string, where it is one (module header: a positive safe integer, or a safe token). */
function idOf(value: unknown): string | null {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) return String(value);
  return typeof value === 'string' && SAFE_ID.test(value) ? value : null;
}

/** The posting id an Oracle Candidate Experience page's address shows, or null. */
export function oraclePostingOf(pageHref: string): string | null {
  try {
    return ORACLE_POSTING.exec(new URL(pageHref).pathname)?.[1] ?? null;
  } catch {
    return null;
  }
}

/** The one fact an Oracle request's own body says (module header): CREATE or CONFIRM, for the posting the page shows
 *  and a candidate named; null for anything else. */
export function oracleActionOf(pageHref: string, requestBody: unknown): 'CREATE' | 'CONFIRM' | null {
  const body = bodyJson(requestBody);
  const action = field(body, 'action');
  const posting = oraclePostingOf(pageHref);
  if ((action !== 'CREATE' && action !== 'CONFIRM') || posting === null) return null;
  return idOf(field(body, 'requisitionNumber')) === posting && idOf(field(body, 'candidateNumber')) !== null
    ? action : null;
}

/** The one fact a request's own body says (module header): Oracle's action (oracleActionOf), BrassRing's Submit
 *  (brassringSubmitOf); null for any other request, and for a body that says neither. */
export function requestFactOf(request: NetRequest, pageHref: string, requestBody: unknown): NetRequestFact {
  if (request === 'oracle-application') return oracleActionOf(pageHref, requestBody);
  if (request === 'brassring-submit') return brassringSubmitOf(pageHref, requestBody) ? 'SUBMIT' : null;
  return null;
}

/** The sign an answered request makes (module header), from its status, whether it was redirected and, where the
 *  platform's sign needs it, the one fact its answer's body says (`answer`: the body's text, or an XMLHttpRequest's
 *  parsed JSON, else undefined; BrassRing's: its page's metadata, the value the watcher read) and its request's own
 *  fact (requestFactOf); null when it makes none. */
export function netSignOf(request: NetRequest, answered: { status: number; redirected: boolean; answer?: unknown;
  action?: NetRequestFact; pageHref?: string }): NetSign | null {
  if (answered.redirected) return null;
  if (request === 'clearcompany-responses' || request === 'clearcompany-completed') {
    return answered.status === 200 ? request : null;
  }
  // The answer's text, or what an XMLHttpRequest of responseType json parsed already (BrassRing's: its page's metadata,
  // within the page's own bound: 2026-12-10, the audit's review, C-9).
  const body = typeof answered.answer === 'string'
    ? bodyJson(answered.answer, request === 'brassring-submit' ? BRASSRING_BODY_MAX : NET_BODY_MAX) : answered.answer;
  if (request === 'workday-finalize') {
    const id = field(body, 'id');
    return answered.status === 200 && typeof id === 'string' && id.trim() !== '' && field(body, 'error') === undefined
      && field(body, 'errors') === undefined ? 'workday-finalize' : null;
  }
  if (answered.status < 200 || answered.status > 299) return null;
  if (request === 'brassring-submit') {
    const job = answered.pageHref === undefined ? null : brassringJobOf(answered.pageHref);
    return answered.action === 'SUBMIT' && brassringReceived(body, job) ? 'brassring-submitted' : null;
  }
  if (answered.action === 'CREATE') return idOf(field(body, 'submissionId')) !== null ? 'oracle-created' : null;
  if (answered.action !== 'CONFIRM') return null;
  const posting = answered.pageHref === undefined ? null : oraclePostingOf(answered.pageHref);
  return field(body, 'confirmedFlag') === true && field(body, 'activeFlag') === true && posting !== null
    && idOf(field(body, 'requisitionNumber')) === posting ? 'oracle-confirmed' : null;
}

/** The job a SuccessFactors application page is for, from its address (career_job_req_id, jobReqId), or null. */
export function successFactorsJobOf(pageHref: string): string | null {
  try {
    const query = new URL(pageHref).searchParams;
    const id = query.get('career_job_req_id') ?? query.get('jobReqId');
    return id !== null && /^[1-9]\d{0,15}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

/** Whether a SuccessFactors applyJob call is this posting's new application (module header): its request's jobReqId
 *  `job`, appId -1, not viewApplicationMode. */
export function successFactorsApplyOf(job: string | null, request: unknown): boolean {
  const jobReqId = field(request, 'jobReqId');
  const appId = field(request, 'appId');
  return job !== null && (jobReqId === job || jobReqId === Number(job)) && (appId === -1 || appId === '-1')
    && field(request, 'viewApplicationMode') === false;
}

/** Whether a SuccessFactors applyJob callback's result says the application was taken (module header). */
export function successFactorsApplied(result: unknown): boolean {
  const response = field(result, 'jobApplicationActionResponse');
  return field(result, 'success') === true && typeof response === 'object' && response !== null && !Array.isArray(response);
}

// ── 2026-12-10 (the audit's S2-02 (a)): BrassRing's Talent Gateway (module header) ──
/** BrassRing's job: its partner, site and job ids, as an application page's address names them. */
export interface BrassringJob {
  partnerId: string;
  siteId: string;
  reqId: string;
}

/** A query's one value of `name` (any case of it), where it is digits alone; else null. */
function brassringIdOf(url: URL, name: string): string | null {
  const values = [...url.searchParams].filter(([key]) => key.toLowerCase() === name).map(([, value]) => value);
  return values.length === 1 && /^\d+$/.test(values[0]!) ? values[0]! : null;
}

/** Whether `href` is on BrassRing's candidate hosts as the reference read them: https, no port, no user name or
 *  password. */
function brassringUrlOf(href: string): URL | null {
  try {
    const url = new URL(href);
    return url.protocol === 'https:' && url.port === '' && url.username === '' && url.password === ''
      && BRASSRING_HOST.test(url.hostname) ? url : null;
  } catch {
    return null;
  }
}

/** The job an application page's address names (the reference's brassringSubmissionJob): one numeric partnerid, siteid
 *  and jobid (any case of their names), on /TGnewUI/Search/home/HomeWithPreLoad (any case) of a candidate host over
 *  https, no port, no user name or password; else null. */
export function brassringJobOf(pageHref: string): BrassringJob | null {
  const url = brassringUrlOf(pageHref);
  if (url === null || !BRASSRING_PAGE.test(url.pathname)) return null;
  const partnerId = brassringIdOf(url, 'partnerid');
  const siteId = brassringIdOf(url, 'siteid');
  const reqId = brassringIdOf(url, 'jobid');
  return partnerId !== null && siteId !== null && reqId !== null ? { partnerId, siteId, reqId } : null;
}

/** Where the watcher installs for BrassRing: its candidate hosts' /TGnewUI/ app (the job the page is for is read at
 *  each request: brassringJobOf). */
export function brassringWatchAt(pageHref: string): boolean {
  const url = brassringUrlOf(pageHref);
  return url !== null && BRASSRING_APP.test(url.pathname);
}

/** A flag BrassRing writes false (the reference's isFalseFlag). */
const falseFlag = (value: unknown) => value === false || value === 'false' || value === 'False';

/** Whether BrassRing's final request's own body says Submit for the job the page is for (the reference's
 *  parseBrassringSubmissionRequest): its JSON's serializedRequest, itself JSON, with Submit true, from the page before
 *  the confirmation (PreviousPageType 3), not a draft, a preview or a step back, not knocked out, for the page's
 *  partner (ClientID), site and job (ReqId, the very string). */
export function brassringSubmitOf(pageHref: string, requestBody: unknown): boolean {
  const job = brassringJobOf(pageHref);
  if (job === null || typeof requestBody !== 'string') return false;
  const payload = bodyJson(requestBody, BRASSRING_REQUEST_MAX);
  const serialized = typeof payload === 'object' && payload !== null && !Array.isArray(payload)
    ? (payload as Record<string, unknown>).serializedRequest : undefined;
  const sent = typeof serialized === 'string' ? bodyJson(serialized, BRASSRING_REQUEST_MAX) : undefined;
  if (typeof sent !== 'object' || sent === null || Array.isArray(sent)) return false;
  const at = (name: string) => (sent as Record<string, unknown>)[name];
  return at('Submit') === true && String(at('PreviousPageType')) === '3' && falseFlag(at('DraftMode'))
    && falseFlag(at('WBMode')) && falseFlag(at('GoingBack')) && String(at('Knockedout')) === '0'
    && String(at('ClientID')) === job.partnerId && String(at('SiteId')) === job.siteId && at('ReqId') === job.reqId;
}

/** The flags BrassRing's confirmation page's metadata says false, and the errors it leaves empty (the reference's
 *  validateBrassringSubmissionMetadata). */
const BRASSRING_FALSE_FLAGS = ['wbpreview', 'wbpagepreview', 'viewSubmittedApplication',
  'SubmissionFailedDueToDuplicateCheck', 'PartiallySubmittedDueToDuplicateCheck', 'isErrorPage', 'IsGeneralJobSubmission'];
const BRASSRING_EMPTY_ERRORS = ['AllJobsExpired', 'ExpiredJobsAndJobTitles', 'wotcError'];

/** Whether the metadata of the page BrassRing answered the Submit with (its one hidden input#pagemetadata's value, as
 *  JSON) is the confirmation of `job` (the reference's validateBrassringSubmissionMetadata): page type 4, the same
 *  partner, site and job (the very strings), not knocked out, every flag false, every error empty. */
export function brassringReceived(metadata: unknown, job: BrassringJob | null): boolean {
  if (job === null || typeof metadata !== 'object' || metadata === null || Array.isArray(metadata)) return false;
  const at = (name: string) => (metadata as Record<string, unknown>)[name];
  return String(at('pagetype')) === '4' && at('partnerid') === job.partnerId && at('siteid') === job.siteId
    && at('reqid') === job.reqId && String(at('knockedout')) === '0' && BRASSRING_FALSE_FLAGS.every((name) => falseFlag(at(name)))
    && BRASSRING_EMPTY_ERRORS.every((name) => at(name) === '' || at(name) === null);
}
// ── end S2-02 (a) ──

/** The event's detail for a sign. */
export function encodeNetSign(sign: NetSign): string {
  return JSON.stringify({ v: 1, sign });
}

/** A detail as the isolated world reads it: a JSON string of at most NET_DETAIL_MAX characters, exactly {v: 1, sign}
 *  with a sign of NET_SIGNS; anything else is none. */
export function parseNetSign(detail: unknown): NetSign | null {
  if (typeof detail !== 'string' || detail.length > NET_DETAIL_MAX) return null;
  let value: unknown;
  try {
    value = JSON.parse(detail);
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const keys = Object.keys(value).sort();
  const { v, sign } = value as { v?: unknown; sign?: unknown };
  return keys.length === 2 && keys[0] === 'sign' && keys[1] === 'v' && v === 1 && typeof sign === 'string'
    && (NET_SIGNS as readonly string[]).includes(sign) ? sign as NetSign : null;
}
