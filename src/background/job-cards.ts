/*
 * The side panel's job card (v2; docs/ARCHITECTURE.md "The job card"). The worker has no page address: only the form
 * frame's content script has it, as Chrome's `sender.url` on the messages it sends. So a card is read through that frame,
 * and nothing of it ever goes back there:
 * - panel/job {tabId}: the tab's form frame is its lowest registered frame with a form. Its document's card is answered
 *   from this file's memory when one is held that is fresh (JOB_CARD_TTL_MS), was read with the current token and with
 *   the resume the person chose for the tab; otherwise the worker sends that frame job/refresh {action: 'lookup'}.
 * - The frame relays it as job/lookup, with no payload. The worker takes it only while a refresh of that action waits
 *   for that very document, at most JOB_RELAY_LIMIT a minute per frame; it then looks the sender's own address up
 *   (POST /lookup, includePostingText false, the chosen resume), keeps the card and answers {}. The frame answers the
 *   job/refresh {} in turn, and the worker reads what it kept. A frame that does not relay, or one that is gone, gives
 *   'unavailable': a loading card always ends. The sender's address is the top frame's tab address now (senders.ts:
 *   Chrome's sender.url stays the document's first address after a single-page application's pushState); a subframe a
 *   single-page application has moved since its script started, whose address now Chrome does not give, is not looked
 *   up at all ('unavailable', never the previous posting's card).
 * - The lookup as a page loads (v3 Phase 3: loadCard, from frame/hello) goes the same way, for a document whose address
 *   a platform's parser reads as an application or a posting (recognisedPosting), never
 *   in an incognito tab, at most LOOKUP_ON_LOAD_LIMIT a minute across every tab (a restored session's tabs never ask at
 *   once) and never out of the panel's own JOB_RELAY_LIMIT; it sends the posting's canonical address, without the
 *   page's query string where the posting needs none (lookupAddressOf).
 * - panel/addJob {tabId} ("Add this job to TailorIT", "Save to tracker") goes the same way with action 'add' and job/add:
 *   POST /api/autofill/jobs with the sender's address, only for an address TailorIT can add from (addablePosting); its
 *   lookup becomes the card, and its outcome is answered.
 * - Refreshes of one document and action are merged: a second panel/job waits for the one in flight.
 * - run/begin's own lookup becomes the document's card too (remember), without its posting text: the card then shows
 *   what the fill attaches, with no request of its own.
 * - A card goes with its document (forgetDocument, also when a single-page application moved the frame to another
 *   address in it: index.ts), its tab, the token (one read across a change is never kept), the tab's resume choice (it
 *   is read again with the new one), and JOB_CARD_TTL_MS after it was read. A lookup that failed is kept as
 *   'unavailable' for JOB_CARD_FAILED_TTL_MS only, so the read a fill's start sets off does not ask a TailorIT that just
 *   failed again (run/begin asks it anyway, and its answer replaces the failure).
 * - What was asked before a forget or a token change never lands after it: each refresh and run/begin's lookup takes
 *   the token's generation and its document's epoch (bumped when the document or the tab is forgotten) when it starts.
 *   A relay that arrives once the token changed sends nothing (a lookup, or an Add answered 'not-connected'), and a
 *   lookup answered after either moved is not kept.
 * - panel/resumes lists the account's resumes for the card's Change; panel/setResume keeps the tab's choice, which the
 *   card's lookup, run/begin and Add pass as `resumeId`.
 * - v3 Phase 3b:
 *   - "Autofill for another job" (panel/jobSearch, panel/chooseJob): GET /jobs/search with the words the person typed,
 *     its jobs answered to the panel by their place in the search (`j0`...`j9`), never TailorIT's ids, which stay here
 *     for the tab's last search only, while the card frame's document that searched stays. The job chosen is kept per
 *     tab for the card frame's application (its application key, the review's M2: a Lever posting and its /apply page,
 *     or Ashby's Overview and Application tabs, are one application and keep it), never past it: `chosenJob(tabId,
 *     applicationKey)`. The card's lookup, run/begin's and the resume's ask it with `jobId`, so the card, the match,
 *     the resume and the AI's job facts (the lookup's company and title) are that job's; a card read for another
 *     choice is not used. It goes when the tab shows another application (applicationShown), with the tab and the
 *     token; null chooses the page's own match again.
 *   - "Apply without resume" (panel/withoutResume): kept per tab for the card frame's application, as the job chosen
 *     is; the planner attaches no resume while it holds, and the card says so (`withoutResume`).
 *   - A posting page with no form (frame/hello's `posting`, the top frame) is the card frame where the tab shows no
 *     form: its lookup on load, its card and its Add go through it as a form frame's do. A confirmation page (the
 *     platform's page after submitting) is too, but only for the card POST /applied answered (remember): nothing is
 *     looked up through it.
 * - The audit of 2026-11-06 (M1, m9): what the person chose for the tab (the resume chosen with Change, "Apply without
 *   resume", the job chosen and the last search's job ids) is kept per tab and per application, in memory and in
 *   storage.session (`jobchoice:<tabId>`, shared/stored.ts JobChoiceRecordSchema: ids and keys only), so Chrome stopping
 *   the idle worker loses none of it: the worker reads them back at start (`ready`, which the content messages and the
 *   panel's reads wait for). A resume chosen with Change belongs to the application it was chosen for, as the job
 *   chosen and "Apply without resume" do: another application shown in the tab lets it go (applicationShown).
 * - v3.0 X1-EXT (autofill API 9; closed-check.ts, closed-reports.ts): a lookup through the frame (as the page loads,
 *   or the panel's own read) that answers the page's own job as open (not one chosen for the page, nor a run's) hands
 *   that document to the closed check (openJob), with the posting's address as lookupAddressOf names it, never from a
 *   private tab; the card then says what the check found and whether the posting was reported (closedSeen, reported,
 *   reportable), and the lookup's `held` and `reported`. Report as closed takes the card frame's own open job and
 *   address (reportTarget). The address stays in this file's memory with the card.
 * - v3.0 FIX-EXT (REQ-1): the lookup's job and each job a search found carry their source's credit, when TailorIT sends
 *   one ("Source: Himalayas", the name and the source's https link: job-credit.ts), for the card and the search's list.
 * - v3.9.1 (TailorIT's v391 AUTO, its SP PLAN X-f): Add is offered (and sent) also for a page whose address TailorIT's
 *   posting patterns name (canAdd: a posting TailorIT reads from its platform, such as SmartRecruiters', Dayforce's or
 *   ApplyToJob's, which its Add job reads), besides the addable ATSs; knownPosting tells the automatic adds
 *   (auto-add.ts) that a frame of the tab looked a posting up and TailorIT has its job. v3.9.1 FIX-EXT (D1): Add sends
 *   a page the patterns name by the pattern's address (server-client.ts addJob, posting-address.ts addAddressOf: the
 *   posting as its link writes it, cut to what names it, so a Bullhorn portal's #/jobs/<id> and UKG Ready's ShowJob
 *   reach TailorIT), any other page by tailoritAddressOf, as before.
 * - 2026-12-10, the audit of the owner's "some ats platform like gem, adp, ukg is same. You should check if `Add This
 *   Job In One Click` is shown, and then if it is clicked, job is added":
 *   - D7, D4: canAdd and Add's address read the page's TailorIT address too (posting-address.ts addPostingOf).
 *   - G-NO-ADD-UNREADABLE: the card that says TailorIT does not have the job offers Add whether or not TailorIT can add
 *     it by its link (the panel's JobCard). Where it cannot (canAdd false), Add is the from-page add (page-jobs.ts
 *     createDocumentAdd: POST /api/autofill/jobs/from-page), read in the card frame's own document (the one the card is
 *     looked up by) on the person's click, and its answer's lookup becomes the card. Never from a private tab (the
 *     frame's `incognito`), LinkedIn or an employee HR system's page: 'unsupported' there, as before.
 *   - D6, G-ENGINE-ONLY-NO-CARD: a posting the autofill engine fills with no frame of ours in the tab (reports.ts
 *     PageState.frameless) has a card too, read on the panel's ask alone (never as the page loads) in the tab's top
 *     document as Chrome names it now (frameless.topDocument): only while the tab's page state says so, at an https
 *     address the engine supports and may enter (never an employee HR system's page, nor LinkedIn's) that names one
 *     posting (framelessPosting: one the contract reads, one TailorIT's patterns name, or an HR system's candidate
 *     posting route; the tab's address is tested inside the worker first, frameless.shown, so nothing runs in a page
 *     that names none), and never in a private tab (privateTabProbe, run in that document). It is looked up by
 *     lookupAddressOf within the panel's JOB_RELAY_LIMIT for the top frame and kept under the top document's id, for
 *     its address (a single-page application's next address is read afresh), one per tab, with the resume and the job
 *     chosen for the application the engine keys the page by (frameless.appOf: the Queue's, on a company page it
 *     opened); its Add goes by its link where canAdd, else from what the top document shows, as above. No closed check
 *     looks there.
 * The cards themselves are memory only, and no log line names the job, the address, the resume or the person.
 */
import { applicationOf } from '../adapters';
import { matchesSiteUrl } from '../adapters/site';
import { hrPostingRouteOf } from '../adapters/hr-posting'; // 2026-12-11 (the review of 2026-12-11, A-3)
import { companyPageAddressOf, tailoritAddressOf } from '../adapters/tailorit-address';
import {
  addablePosting, AUTOFILL_LOOKUP_URL_MAX, cutAtWord, parseAtsUrl, type AutofillLookupResponse,
} from '../contract/tailorit';
import { answerSchema, ok, refuse, type Answer } from '../messaging/envelope';
import {
  DoneAnswerSchema, JOB_RELAY_ACTIONS, type AddJobOutcome, type JobCard, type JobRelayAction, type PageMessage,
  type PanelJobAnswer, type PanelJobSearchAnswer, type ResumeListAnswer,
} from '../messaging/schemas';
import { RESUME_MADE_BY, type ResumeMadeBy } from '../messaging/page-schemas'; // v1.5 X
import type { StorageArea, WorkerPlatform } from '../platform/types';
import { engineHrRefused, isLinkedInHost } from '../shared/hosts'; // 2026-12-10 (the audit's D6, G-NO-ADD-UNREADABLE)
import { log } from '../shared/log';
import { JOB_CHOICE_PREFIX, JobChoiceRecordSchema, type JobChoiceRecord } from '../shared/stored';
import { cardFrameOf, frameEntry, framesOfTab, frameTarget, navOf, type FrameEntry } from './frames';
import type { ClosedTarget } from './closed-check'; // v3.0 X1-EXT
import { engineMayEnter } from './engine/bridge'; // 2026-12-10 (the audit's D6)
import { creditIn, type JobCredit } from './job-credit'; // v3.0 FIX-EXT (REQ-1)
import { createKeyedQueue, type createRateLimit } from './locks';
import type { PageJobSent } from './page-jobs'; // 2026-12-10 (the audit's G-NO-ADD-UNREADABLE)
import { addPostingOf } from './posting-address'; // 2026-12-10 (the audit's D7, D4)
import type { ContentChannel } from './router';
import type { ServerClient, ServerResult } from './server-client';
import { postingPatternOf } from '../contract/tailorit-extension'; // v3.9.1 (TailorIT's v391 AUTO, X-f)

/** job/lookup and job/add per frame (the plan's 6 a minute): each is one request to TailorIT. */
export const JOB_RELAY_LIMIT = { count: 6, windowMs: 60_000 } as const;
/** How long a card is answered from memory before it is read again. */
export const JOB_CARD_TTL_MS = 10 * 60_000;
/** How long a lookup that failed is answered as 'unavailable' before the next read asks again. */
export const JOB_CARD_FAILED_TTL_MS = 60_000;
/** Lookups as pages load (v3 Phase 3), across every tab: a session restored with many job tabs asks a few at a time,
 *  and the rest when their panel opens. 2026-12-06 (the owner: "job summary is not shown on some link"): a sidebar
 *  that opened by itself, which it does only on the page the person is looking at, has a budget of its own of the same
 *  size (`'on-show'`), so pages that loaded in the background never leave the page in front without its card; and once
 *  even that is spent, its answer says when to ask again (panel/job `retryMs`), so the card shows within the minute. */
export const LOOKUP_ON_LOAD_LIMIT = { count: 4, windowMs: 60_000 } as const;

/** Whether an address names an application or a posting a platform's parser reads (parseAtsUrl, or the application
 *  parsers of adapters/index.ts): a lookup as the page loads asks only for one. The reserved fixture board, read by
 *  the generic rule, is not. A platform TailorIT's parseAtsUrl does not read (one ahead of its contract: none since its
 *  API 6, which reads every ATS of PLATFORMS) is looked up by its canonical address, which TailorIT finds no job for:
 *  the card says the posting is not in TailorIT. Add is offered only where addablePosting reads the address (none of
 *  the ATSs API 6 added: none has a posting API TailorIT may read). */
export function recognisedPosting(url: string): boolean {
  let ref: ReturnType<typeof applicationOf>;
  try {
    ref = applicationOf(new URL(url));
  } catch {
    return false;
  }
  // A company's own page (v3 Phase 8; the review's P3) is looked up when the person opens its side panel or starts
  // Autofill, never as it loads, whatever its address carries (a ?gh_jid= TailorIT's parser reads included).
  if (ref?.platform === 'site') return false;
  if (parseAtsUrl(url) !== null) return true;
  return ref !== null && !new URL(url).pathname.includes('/tailorit-fixture/');
}

/** v3.9.1 (TailorIT's v391 AUTO, X-f): whether Add may send a page's address: TailorIT adds it from its ATS
 *  (addablePosting), or reads it from its platform (its posting patterns). Add then sends what that names
 *  (FIX-EXT D1, server-client.ts addJob): the pattern's address on a pattern match, else tailoritAddressOf's.
 *  2026-12-10 (the audit's D7, D4): the patterns are read off the page's TailorIT address and its contract's first
 *  canonical address too (posting-address.ts addPostingOf), so a Taleo sign-in that carries the job's apply link, an
 *  iCIMS /profile, an Oracle /jobs/preview/<id>, UKG Pro's account page that carries the opportunity and
 *  SmartRecruiters' one-click page are added by their link (cut to what names the posting, never the page's own
 *  address), and Avature's and isolved Hire's application steps once TailorIT's patterns name them. */
export function canAdd(url: string): boolean {
  return addablePosting(parseAtsUrl(tailoritAddressOf(url))) !== null || addPostingOf(url) !== null;
}

/** A sign-in, sign-up or account step's path or fragment, which names no posting of its own. */
const SIGN_IN_STEP = /(?:^|[/#=&?!._-])(?:log-?in|sign-?in|sign-?up|register|auth(?:code)?)(?=$|[/#=&?!._-])/i;

/** 2026-12-10 (the audit's D6, G-ENGINE-ONLY-NO-CARD): whether the address of a page the engine fills with no frame of
 *  ours names one posting, so its card may be read there: an https address the contract reads (parseAtsUrl: a
 *  company page's own posting, adapters/site/own-posting.ts ownPostingAddress, among them), one TailorIT's posting
 *  patterns name (postingPatternOf), or one of the employee HR systems' posting routes (adapters/hr-posting.ts);
 *  never a sign-in or account step (SIGN_IN_STEP, and SuccessFactors' login_ns and loginFlowRequired), and no list or
 *  tax-credit page, which none of these names. */
export function framelessPosting(url: string): boolean {
  let address: URL;
  try {
    address = new URL(url);
  } catch {
    return false;
  }
  if (address.protocol !== 'https:' || address.username !== '' || address.password !== '' || address.port !== ''
    || SIGN_IN_STEP.test(`${address.pathname}${address.hash}`) || address.searchParams.has('login_ns')
    || address.searchParams.has('loginFlowRequired')) return false;
  return parseAtsUrl(url) !== null || postingPatternOf(url) !== null || hrPostingRouteOf(address) !== null;
}

/** 2026-12-10 (the audit's D6): the function the worker runs in a frameless page's top document to learn whether its
 *  tab is a private (incognito) one, as Chrome tells the scripts it runs there (extension.inIncognitoContext; the
 *  worker has no other way to ask it by the tab's id). Self-contained: Chrome sends its source alone. Anything but
 *  false is taken as private. */
export function privateTabProbe(): unknown {
  return (globalThis as { chrome?: { extension?: { inIncognitoContext?: unknown } } }).chrome?.extension
    ?.inIncognitoContext;
}

/** 2026-12-10 (the audit's G-NO-ADD-UNREADABLE): whether a card's page may be added from what it shows: https, never
 *  LinkedIn's or an employee HR system's (no frame of ours is there; said again here). */
function pageAddable(url: string): boolean {
  try {
    const address = new URL(url);
    return address.protocol === 'https:' && !isLinkedInHost(address.hostname) && !engineHrRefused(address.href);
  } catch {
    return false;
  }
}

/** The address a lookup as a page loads sends: the posting's canonical one (no query string where the posting needs
 *  none: a Lever posting, a Greenhouse board's; a company page's ?gh_jid= stays), else the application's canonical
 *  address, else the page's own. */
export function lookupAddressOf(url: string): string {
  // A company's own page: its origin and path, and a gh_jid or ashby_jid (the review's P3).
  try {
    // 2026-12-06 SYNC (TailorIT's API 10): a posting TailorIT reads on a platform the extension has no match for, by
    // the contract's canonical address (tailorit-address.ts companyPageAddressOf).
    if (matchesSiteUrl(new URL(url))) return companyPageAddressOf(url);
  } catch {
    return url;
  }
  const parsed = parseAtsUrl(url);
  if (parsed !== null && parsed.canonical.length > 0) return parsed.canonical[0]!;
  try {
    return applicationOf(new URL(url))?.applicationUrl ?? url;
  } catch {
    return url;
  }
}

type Of<T extends PageMessage['type']> = Extract<PageMessage, { type: T }>;

/** What the card module needs. */
export interface JobCardsDeps {
  session: StorageArea;
  tabs: Pick<WorkerPlatform['tabs'], 'sendToFrame'>;
  server: Pick<ServerClient, 'lookup' | 'addJob' | 'resumes'> & Partial<Pick<ServerClient, 'searchJobs'>>;
  connected(): Promise<boolean>;
  /** The token keeper's generation (auth.ts). */
  generation(): number;
  now(): number;
  /** JOB_RELAY_LIMIT, keyed `${tabId}/${frameId}`. */
  limit: ReturnType<typeof createRateLimit>;
  /** LOOKUP_ON_LOAD_LIMIT, one key for every tab: the lookups as pages load have their own budget. */
  onLoadLimit?: ReturnType<typeof createRateLimit>;
  /** v1.3 B: a lookup as the page loaded says TailorIT keeps the job's questions: they are read ahead (known-forms.ts).
   *  Absent: nothing is read ahead. */
  prefetchForm?(jobId: number): void;
  // ── v3.0 X1-EXT (autofill API 9) ──
  /** A lookup through the frame answered the page's own job as open for a document: the closed check looks there
   *  (closed-check.ts openJob). Absent: none. */
  openJob?(target: ClosedTarget): void;
  /** What the card says of a closed posting for the page's own open job: what the check found, whether it was reported
   *  in this connection, and whether Report as closed may be offered (closed-check.ts, closed-reports.ts). Absent:
   *  nothing. */
  closedCard?(at: { tabId: number; frameId: number; documentId: string | null; jobId: number; privateTab: boolean }):
    Promise<Pick<AnsweredCard, 'closedSeen' | 'reported' | 'reportable'>>;
  // ── end v3.0 X1-EXT ──
  // ── 2026-12-10 (the audit's D6, G-ENGINE-ONLY-NO-CARD, G-NO-ADD-UNREADABLE) ──
  /** A posting the autofill engine fills with no frame of ours in the tab (reports.ts PageState.frameless): what its
   *  card and Add read of the tab's top document (module header). Absent: no engine, and no such card. */
  frameless?: {
    /** Whether the tab's page state says so now (reports.ts). */
    page(tabId: number): Promise<boolean>;
    /** Whether the tab's address, as Chrome gives it to the worker, passes `test` (platform tabs.addressPasses):
     *  nothing runs in a page whose address names no posting the card may read. */
    shown(tabId: number, test: (url: string) => boolean): Promise<boolean>;
    /** The engine's support rule (index.ts engineSite.supports: never an employee HR system's page). */
    supports(url: string): boolean;
    /** The tab's top document and its address now (platform scripting.topDocument). */
    topDocument(tabId: number): Promise<{ documentId: string; url: string } | null>;
    /** Whether the tab is a private one, as that document's scripts are told (privateTabProbe): true when unknown. */
    privateTab(tabId: number, documentId: string): Promise<boolean>;
    /** The review of 2026-12-11 (A, minor): whether the tab is a private one, as Chrome gives the worker its tab
     *  (platform tabs.incognito), asked before anything runs in its page: true when unknown. Absent: privateTab alone. */
    tabPrivate?(tabId: number): Promise<boolean>;
    /** The application the engine keys the page by (engine/service.ts engineApplicationKey), so the job and resume
     *  the Queue gave a company page it opened (queue-runner.ts startCompanyPage) read into its card. Absent: the
     *  address's own application, else the document. */
    appOf?(url: string): string;
  };
  /** The add from what one document of the tab shows (page-jobs.ts createDocumentAdd), for Add on a card whose page
   *  TailorIT cannot add by its link (canAdd). Absent: that Add answers 'unsupported', as before. */
  fromPage?(tabId: number, target: { frameId: number; documentId?: string }, url: string): Promise<PageJobSent>;
  // ── end 2026-12-10 ──
}

/** 2026-12-10 (the audit's D6): a frameless page's top document as its card reads it: its id and address, its card's
 *  key, and its application (the chosen resume's). */
interface FramelessAt {
  documentId: string;
  url: string;
  key: string;
  app: string;
}

type AnsweredCard = Extract<JobCard, { state: 'answered' }>;

/** What the card a document's lookup gives the active resume and a custom question. */
export interface TabJob {
  /** The tab's form frame, or null when it shows no form of ours. */
  frame: FrameEntry | null;
  /** The resume a fill of the tab attaches: the chosen one, else the card's suggestion (null: neither is known). */
  resume: { id: string; label: string | null } | null;
  company: string;
  jobTitle: string;
  /** TailorIT's own id of the job (null: TailorIT does not have it), for its cover letter (Phase G). Worker memory
   *  only: it never reaches a frame or a page. */
  jobId: number | null;
}

/** The job cards, their relay and the tab's resume choice. */
export interface JobCards {
  /** Settles once the choices kept in storage.session are back in memory (M1); never rejects. */
  readonly ready: Promise<void>;
  card(message: Of<'panel/job'>): Promise<Answer<PanelJobAnswer>>;
  /** The lookup as a recognised posting's page loads (v3 Phase 3; see the header): `from` is the frame's hello. */
  loadCard(tabId: number, from: Pick<ContentChannel, 'frameId' | 'url' | 'incognito'>): Promise<void>;
  add(message: Of<'panel/addJob'>): Promise<Answer<{ outcome: AddJobOutcome }>>;
  resumes(message: Of<'panel/resumes'>): Promise<Answer<ResumeListAnswer>>;
  setResume(message: Of<'panel/setResume'>): Promise<Answer<Record<string, never>>>;
  /** v3 Phase 3b: "Autofill for another job"'s search, answered by reference (module header). */
  search(message: Of<'panel/jobSearch'>): Promise<Answer<PanelJobSearchAnswer>>;
  /** v3 Phase 3b: the job chosen from the tab's last search, for the card frame's application (null: the page's own). */
  chooseJob(message: Of<'panel/chooseJob'>): Promise<Answer<Record<string, never>>>;
  /** v3 Phase 3b: the job the person chose for the tab's application `applicationKey` (TailorIT's id; memory only):
   *  null when none, or one chosen for another application. */
  chosenJob(tabId: number, applicationKey: string | null): number | null;
  /** v3 Phase 5: the auto-apply agent's task names its job (for the task's application) and, when set, its resume, as
   *  a person's "Autofill for another job" and Change would: the lookup, the card and the attach use them. */
  assign(tabId: number, applicationKey: string, jobId: number, resumeId: string | null): void;
  /** v3 Phase 3b: "Apply without resume" for the tab's card frame's application. */
  setWithout(message: Of<'panel/withoutResume'>): Promise<Answer<Record<string, never>>>;
  /** Whether the person chose to apply without a resume for the tab's application `applicationKey`. */
  without(tabId: number, applicationKey: string | null): boolean;
  /** The review (M2): the tab's card frame shows `applicationKey` now (its hello): a job chosen, or a without-resume
   *  choice, made for another application goes. */
  applicationShown(tabId: number, applicationKey: string | null): void;
  /** v3.9 FIX-EXT (ext-M1): a frame of the application `applicationKey` names TailorIT another posting in the same
   *  document (FrameEntry.tailoritUrl changed: a company page's embedded board shows another posting while the page's
   *  own address keeps its application): the job chosen, "Apply without resume" and the resume chosen for that
   *  application go, as another application shown lets them go. */
  otherPosting(tabId: number, applicationKey: string | null): void;
  /** The content script's job/lookup or job/add, from the frame a refresh asked. */
  relay(action: JobRelayAction, from: ContentChannel): Promise<Answer<Record<string, never>>>;
  /** The epoch of a frame's document now: run/begin takes it before its lookup, and remember keeps the lookup only while
   *  it has not moved (the document or its tab was not forgotten meanwhile). */
  epoch(from: Pick<ContentChannel, 'tabId' | 'frameId' | 'documentId'>): string;
  /** Whether Chrome's address for the frame may be a posting the page has left (a subframe a single-page application
   *  moved): run/begin then looks nothing up, as the card does not. */
  addressStale(from: AddressedFrame): Promise<boolean>;
  /** run/begin's lookup, read with `generation`, the document's `epoch` and the run's chosen resume, as the frame
   *  document's card. */
  remember(from: Pick<ContentChannel, 'tabId' | 'frameId' | 'documentId' | 'url'>, lookup: AutofillLookupResponse | null,
    read: CardRead): void;
  /** The resume the person chose for a tab (null: none), for the application `applicationKey` when one is given
   *  (m9: a choice made for another application is none). */
  chosen(tabId: number, applicationKey?: string | null): string | null;
  /** What the tab's card says of its job and resume, reading the card first when none is held. */
  tabJob(tabId: number): Promise<TabJob>;
  forgetDocument(tabId: number, frameId: number, documentId: string | null): void;
  forgetTab(tabId: number): void;
  /** The token changed: every card and choice goes. */
  dropTokenData(): void;
  /** v3.0 X1-EXT: the job Report as closed is about: the tab's card frame's own open job (read through the frame when no
   *  card is held), with the posting's address as its lookup was asked and whether the tab is private; null when the
   *  card shows none. */
  reportTarget(tabId: number): Promise<{ jobId: number; url: string; privateTab: boolean } | null>;
  /** v3.9.1 (TailorIT's v391 AUTO): whether a frame of the tab looked `address` (a posting's address as TailorIT is
   *  told it) up, with the current token, and TailorIT answered with its job: the automatic adds send nothing then. */
  knownPosting(tabId: number, address: string): boolean;
}

/** A frame as its address's freshness needs it: where its document is, and where Chrome's address came from. */
export type AddressedFrame = Pick<ContentChannel, 'tabId' | 'frameId' | 'documentId' | 'addressFrom'>;

/** What a lookup was asked with: the token's generation, the document's epoch and the tab's resume choice. */
export interface CardRead {
  generation: number;
  epoch: string;
  chosen: string | null;
  /** v3 Phase 3b: the job the person chose for the document (null: the page's own match). */
  job?: number | null;
  /** v3.9 X2: the application the choices above were read for, the card frame's own as its hello keyed it, where the
   *  frame names TailorIT its page by another address (FrameEntry.tailoritUrl: a company page's embedded board posting,
   *  a Jibe page's iCIMS posting); absent: the one the address asked with reads as. */
  app?: string;
}

interface CardEntry {
  /** Null: TailorIT could not say. */
  lookup: AutofillLookupResponse | null;
  addable: boolean;
  at: number;
  generation: number;
  chosen: string | null;
  job: number | null;
  /** v3.0 X1-EXT: the posting's address as the lookup names it (lookupAddressOf), for a closed report; memory only. */
  asked: string;
  /** v3.0 X1-EXT: the tab is a private (incognito) one: nothing is reported from it. */
  privateTab: boolean;
}

/** A refresh in flight: what it was asked with, whether the frame relayed it, and an add's outcome. */
interface Relay extends CardRead {
  job: number | null;
  taken: boolean;
  /** Asked as the page loaded (loadCard): its own budget, and the posting's canonical address. */
  onLoad: boolean;
  outcome: AddJobOutcome | null;
  /** `limited`: the frame said its relay was over JOB_RELAY_LIMIT. */
  done: Promise<{ relayed: boolean; limited: boolean; outcome: AddJobOutcome | null }>;
}

const docKeyOf = (tabId: number, frameId: number, documentId: string | null | undefined) =>
  `${tabId}:${frameId}:${documentId ?? ''}`;

/** A lookup as the card module keeps it: never the stored posting text (that is run/begin's, for the policy check). */
function withoutPostingText(lookup: AutofillLookupResponse): AutofillLookupResponse {
  if (lookup.job === null || lookup.job.postingText === undefined) return lookup;
  const { postingText: _dropped, ...job } = lookup.job;
  return { ...lookup, job };
}

/** An instant as ms since the epoch, or null when it does not read. */
function msOf(instant: string | null | undefined): number | null {
  if (instant === null || instant === undefined) return null;
  const ms = Date.parse(instant);
  return Number.isFinite(ms) && ms >= 0 ? ms : null;
}

/** v3.0 FIX-EXT (REQ-1): a job's source credit for a card, when the answer carried one (job-credit.ts): `{credit}`,
 *  else nothing. */
function creditCard(job: object): { credit?: JobCredit } {
  const credit = creditIn(job);
  return credit === undefined ? {} : { credit };
}

/**
 * What the side panel shows of a lookup: the job's title, company, location, whether it closed, when it was posted,
 * its pay and arrangement, its source's credit; the tracker entry's status; the resume's title, file kind and reason; and its match, kept
 * only when it scores that resume and its counts agree. Never an id, an address, the posting text or a file name.
 */
export function jobCardOf(lookup: AutofillLookupResponse, addable: boolean): JobCard {
  const { job, application, suggestedResume } = lookup;
  const match = lookup.match ?? null;
  let shown: Extract<JobCard, { state: 'answered' }>['match'] = null;
  if (match !== null && suggestedResume !== null && match.resumeId === suggestedResume.id) {
    if (match.state === 'ok') {
      if (match.matchedCount <= match.total) {
        shown = { state: 'ok', matchedCount: match.matchedCount, total: match.total, percentage: match.percentage };
      }
    } else shown = { state: match.state === 'no_keywords' ? 'no-keywords' : 'unreadable' };
  }
  return {
    state: 'answered',
    job: job === null ? null : {
      title: cutAtWord(job.title, 300),
      company: cutAtWord(job.companyName, 200),
      location: cutAtWord(job.location, 300),
      closed: !job.active,
      postedAt: msOf(job.postedAt),
      salary: job.salary === null || job.salary === undefined ? null : cutAtWord(job.salary, 120),
      workArrangement: job.workArrangement ?? null,
      // v4: the card names the industry under the company (absent from a TailorIT older than it).
      ...(job.industry === undefined ? {} : { industry: job.industry === null || job.industry.trim() === '' ? null
        : cutAtWord(job.industry, 120) }),
      // v3.0 FIX-EXT (REQ-1): the source's credit, when its terms ask for one ("Source: Himalayas").
      ...creditCard(job),
    },
    tracked: application === null ? null : { status: application.status, archived: application.archived },
    resume: suggestedResume === null ? null
      : { label: cutAtWord(suggestedResume.label, 200), fileKind: suggestedResume.fileKind, reason: suggestedResume.reason },
    match: shown,
    addable,
    ...(job?.matchedBy === 'chosen' ? { chosen: true as const } : {}),
    // v3.0 X1-EXT (API 9): held for review, and reported closed by this account (absent from a TailorIT older than 9).
    ...(job?.held === true ? { held: true as const } : {}),
    ...(job !== null && job.active && job.reported === true ? { reported: 'person' as const } : {}),
  };
}

/** v3.0 X1-EXT: the page's own job when TailorIT shows it as open (never one the person chose for the page, nor the
 *  one a run named): its id, else null. */
function ownOpenJob(entry: Pick<CardEntry, 'lookup' | 'job'>): number | null {
  const job = entry.lookup?.job ?? null;
  return job === null || !job.active || job.matchedBy === 'chosen' || entry.job !== null ? null : job.id;
}

/** What a refused POST /jobs (and POST /jobs/from-page: page-jobs.ts) means to the person. */
export function addOutcomeOf(failure: Extract<ServerResult<unknown>, { ok: false }>): AddJobOutcome {
  if (failure.failure === 'not-connected' || failure.failure === 'unauthorized') return 'not-connected';
  if (failure.failure === 'forbidden') return 'not-allowed';
  if (failure.failure === 'rate-limited') return 'rate-limited';
  if (failure.failure === 'not-found') return 'closed';
  if (failure.failure === 'bad-request' && failure.code === 'unsupported') return 'unsupported';
  return 'unavailable';
}

// v1.5 X (PLAN decision 6)
const MADE_BY: ReadonlySet<string> = new Set<string>(RESUME_MADE_BY);
/** An ISO 8601 instant with its offset, as the contract's InstantSchema writes it. */
const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})$/;
/** How TailorIT made a resume and when (GET /api/autofill/resumes' `madeBy` and `createdAt`), for the picker's folders:
 *  each only when it reads (a TailorIT before v1.5 sends neither, and the picker reads the kind then). */
export function madeOf(item: object): { madeBy?: ResumeMadeBy; createdAt?: string } {
  const read = item as { madeBy?: unknown; createdAt?: unknown };
  const madeBy = typeof read.madeBy === 'string' && MADE_BY.has(read.madeBy) ? read.madeBy as ResumeMadeBy : undefined;
  const createdAt = typeof read.createdAt === 'string' && read.createdAt.length <= 40
    && ISO_INSTANT.test(read.createdAt) && Number.isFinite(Date.parse(read.createdAt)) ? read.createdAt : undefined;
  return { ...(madeBy === undefined ? {} : { madeBy }), ...(createdAt === undefined ? {} : { createdAt }) };
}
// end v1.5 X

/** The card module over the frame registry (storage.session) and the server client. */
export function createJobCards(deps: JobCardsDeps): JobCards {
  const cards = new Map<string, CardEntry>();
  const relays = new Map<string, Relay>();
  /** The resume chosen with Change, for the application it was chosen for (m9; null: chosen while the tab showed no
   *  card frame, so for the next application it shows). */
  const choices = new Map<number, { app: string | null; id: string }>();
  /** v3 Phase 3b: the tab's last search's job ids, by place, the job chosen for an application, and the application
   *  that applies without a resume. Each is kept in storage.session too (M1: persist). */
  const searches = new Map<number, { docKey: string; ids: number[] }>();
  const chosenJobs = new Map<number, { app: string; jobId: number }>();
  const withouts = new Map<number, string>();
  /** M1: one write at a time per tab; the tabs whose choices changed before the stored ones were read back (theirs in
   *  memory are newer), and whether the token changed meanwhile (the stored ones are the old connection's). */
  const writes = createKeyedQueue();
  const changedEarly = new Set<number>();
  let restored = false;
  let droppedEarly = false;
  const choiceKey = (tabId: number) => `${JOB_CHOICE_PREFIX}${tabId}`;

  /** The tab's choices as storage.session keeps them; null when there are none. */
  function recordOf(tabId: number): JobChoiceRecord | null {
    const record: JobChoiceRecord = {};
    const resume = choices.get(tabId);
    if (resume !== undefined) record.resume = { app: resume.app, id: resume.id };
    const without = withouts.get(tabId);
    if (without !== undefined) record.without = without;
    const job = chosenJobs.get(tabId);
    if (job !== undefined) record.job = { app: job.app, jobId: job.jobId };
    const search = searches.get(tabId);
    if (search !== undefined) record.search = { docKey: search.docKey, ids: [...search.ids] };
    return Object.keys(record).length === 0 ? null : record;
  }

  /** Stores the tab's choices as memory holds them when the write runs (M1). A record that does not check (an address
   *  no parser reads, its document id too long) is not stored: memory keeps it until the worker stops. */
  function persist(tabId: number): Promise<void> {
    if (!restored) changedEarly.add(tabId);
    return writes.run(choiceKey(tabId), async () => {
      const record = recordOf(tabId);
      const checked = record === null ? null : JobChoiceRecordSchema.safeParse(record);
      try {
        if (checked === null || !checked.success) await deps.session.remove([choiceKey(tabId)]);
        else await deps.session.set({ [choiceKey(tabId)]: checked.data });
      } catch {
        log('job.choices-unstored');
      }
    });
  }

  /** M1: the choices a worker stopped while idle kept, back in memory; a tab changed since the start keeps its own. */
  const ready = (async () => {
    try {
      const stored = await deps.session.getMany(JOB_CHOICE_PREFIX);
      if (droppedEarly) {
        const keys = Object.keys(stored).filter((key) => !changedEarly.has(Number(key.slice(JOB_CHOICE_PREFIX.length))));
        if (keys.length > 0) await deps.session.remove(keys);
        return;
      }
      for (const [key, value] of Object.entries(stored)) {
        const tabId = Number(key.slice(JOB_CHOICE_PREFIX.length));
        if (!Number.isInteger(tabId) || tabId < 0 || changedEarly.has(tabId)) continue;
        const parsed = JobChoiceRecordSchema.safeParse(value);
        if (!parsed.success) {
          await deps.session.remove([key]);
          continue;
        }
        const { resume, without, job, search } = parsed.data;
        if (resume !== undefined) choices.set(tabId, { app: resume.app, id: resume.id });
        if (without !== undefined) withouts.set(tabId, without);
        if (job !== undefined) chosenJobs.set(tabId, { app: job.app, jobId: job.jobId });
        if (search !== undefined) searches.set(tabId, { docKey: search.docKey, ids: [...search.ids] });
      }
    } catch {
      log('job.choices-unstored');
    } finally {
      restored = true;
      changedEarly.clear();
    }
  })();
  /** The epochs: a tab's moves when the tab is forgotten, a document's when the document is (one clock for both, so a
   *  value is never given twice). */
  let clock = 0;
  const tabEpochs = new Map<number, number>();
  const docEpochs = new Map<string, number>();

  /** The resume chosen for the tab (m9: for the application `app` when one is given; another's is none). */
  const chosenFor = (tabId: number, app?: string | null) => {
    const held = choices.get(tabId);
    if (held === undefined) return null;
    return app === undefined || app === null || held.app === null || held.app === app ? held.id : null;
  };
  /** The job chosen for the tab's application `app` (null: none, or one chosen for another application). */
  const jobFor = (tabId: number, app: string | null): number | null => {
    const held = chosenJobs.get(tabId);
    return held === undefined || app === null || held.app !== app ? null : held.jobId;
  };
  /** A frame's application: its key as the worker read its address at its hello, else (an address no parser reads)
   *  its document. */
  const appOfFrame = (tabId: number, frame: FrameEntry) =>
    frame.applicationKey ?? `doc:${docKeyOf(tabId, frame.frameId, frame.documentId)}`;
  const appOfFrom = (from: Pick<ContentChannel, 'tabId' | 'frameId' | 'documentId' | 'url'>) => {
    try {
      const ref = applicationOf(new URL(from.url));
      if (ref !== null) return ref.applicationKey;
    } catch {
      // Not an address: its document stands for it.
    }
    return `doc:${docKeyOf(from.tabId, from.frameId, from.documentId)}`;
  };
  const epochOf = (tabId: number, docKey: string) => `${tabEpochs.get(tabId) ?? 0}/${docEpochs.get(docKey) ?? 0}`;

  /** The entry when it is fresh, was read with the current token and with the tab's current choices; else null. */
  function usable(tabId: number, frame: FrameEntry): CardEntry | null {
    return usableAt(tabId, docKeyOf(tabId, frame.frameId, frame.documentId), appOfFrame(tabId, frame));
  }

  /** The entry kept under `key` when it is fresh, was read with the current token and with the tab's current choices
   *  for the application `app`; else null (2026-12-10: usable's own rule, for a frameless page's card too). */
  function usableAt(tabId: number, key: string, app: string): CardEntry | null {
    const entry = cards.get(key);
    if (entry === undefined) return null;
    const ttl = entry.lookup === null ? JOB_CARD_FAILED_TTL_MS : JOB_CARD_TTL_MS;
    if (deps.now() - entry.at >= ttl || entry.generation !== deps.generation()
      || entry.chosen !== chosenFor(tabId, app) || entry.job !== jobFor(tabId, app)) {
      cards.delete(key);
      return null;
    }
    return entry;
  }

  /** The tab's card frame: its form frame, else (v3 Phase 3b) its top frame on a recognised posting page. */
  async function formFrame(tabId: number): Promise<FrameEntry | null> {
    return cardFrameOf(await framesOfTab(deps.session, tabId));
  }

  /** Keeps a lookup as a document's card, unless the token, the tab's choice or the document's epoch (it, or its tab,
   *  was forgotten) changed since it was asked. */
  function keep(from: Pick<ContentChannel, 'tabId' | 'frameId' | 'documentId' | 'url'>
    & Partial<Pick<ContentChannel, 'incognito'>>, lookup: AutofillLookupResponse | null, read: CardRead): void {
    const key = docKeyOf(from.tabId, from.frameId, from.documentId);
    const job = read.job ?? null;
    const app = read.app ?? appOfFrom(from); // v3.9 X2
    if (read.generation !== deps.generation() || read.chosen !== chosenFor(from.tabId, app)
      || read.epoch !== epochOf(from.tabId, key) || job !== jobFor(from.tabId, app)) return;
    cards.set(key, {
      lookup: lookup === null ? null : withoutPostingText(lookup),
      // core-x, item 6: TailorIT is asked with the address server-client.ts names the page by (tailoritAddressOf).
      addable: canAdd(from.url), // v3.9.1 (X-f): or a posting TailorIT reads from its platform
      at: deps.now(),
      generation: read.generation,
      chosen: read.chosen,
      job,
      asked: lookupAddressOf(from.url), // v3.0 X1-EXT
      privateTab: from.incognito === true,
    });
  }

  /** Asks the frame to relay `action` and waits for its answer; one at a time per document and action. */
  function refresh(tabId: number, frame: FrameEntry, action: JobRelayAction, onLoad = false): Relay['done'] {
    const docKey = docKeyOf(tabId, frame.frameId, frame.documentId);
    const key = `${docKey}|${action}`;
    const held = relays.get(key);
    if (held !== undefined) return held.done;
    const app = appOfFrame(tabId, frame);
    const relay: Relay = { generation: deps.generation(), epoch: epochOf(tabId, docKey), chosen: chosenFor(tabId, app),
      job: jobFor(tabId, app), taken: false, onLoad, outcome: null,
      // v3.9 X2: a frame that names its page by another address keeps its card under its own application.
      ...(frame.tailoritUrl === undefined ? {} : { app }),
      done: Promise.resolve({ relayed: false, limited: false, outcome: null }) };
    relay.done = (async () => {
      let relayed = false;
      let limited = false;
      try {
        const answer = await deps.tabs.sendToFrame(tabId, { v: 1, type: 'job/refresh', action }, frameTarget(frame));
        const parsed = answerSchema(DoneAnswerSchema).safeParse(answer);
        relayed = parsed.success && parsed.data.ok;
        limited = parsed.success && !parsed.data.ok && parsed.data.error === 'rate_limited';
      } catch {
        log('frame.unreachable');
      } finally {
        // A forget may have dropped this relay and a newer one taken its place: only this one goes.
        if (relays.get(key) === relay) relays.delete(key);
      }
      return { relayed, limited, outcome: relay.outcome };
    })();
    relays.set(key, relay);
    return relay.done;
  }

  /** Whether a relay may still send: the token and its document are the ones it was asked with. An address sent for
   *  another connection, or for a page that has since changed, would be another one's request. */
  function stillCurrent(from: ContentChannel, relay: Relay): boolean {
    return relay.generation === deps.generation()
      && relay.epoch === epochOf(from.tabId, docKeyOf(from.tabId, from.frameId, from.documentId));
  }

  /** Whether the frame's address as Chrome gave it may name a posting the page has left: a subframe (Chrome gives no
   *  tab address for one) whose document a single-page application has moved since its script started. Its card is
   *  then 'unavailable', never the previous posting's. */
  async function addressStale(from: AddressedFrame): Promise<boolean> {
    if (from.addressFrom === 'tab') return false;
    const entry = await frameEntry(deps.session, from.tabId, from.frameId);
    return entry !== null && entry.documentId === (from.documentId ?? null) && navOf(entry) > 0;
  }

  async function lookUp(from: ContentChannel, relay: Relay): Promise<void> {
    if (from.url.length > AUTOFILL_LOOKUP_URL_MAX || (await addressStale(from)) || !stillCurrent(from, relay)) return;
    const job = relay.job ?? null;
    const answer = await deps.server.lookup({ url: relay.onLoad ? lookupAddressOf(from.url) : from.url, includePostingText: false,
      ...(relay.chosen === null ? {} : { resumeId: relay.chosen }), ...(job === null ? {} : { jobId: job }) });
    log('job.looked-up', { status: answer.ok ? 200 : answer.status ?? 0, job: answer.ok && answer.value.job !== null });
    keep(from, answer.ok ? answer.value : null, relay);
    // v3.0 X1-EXT: the page's own job, open in TailorIT, its card kept: the closed check looks in this document.
    const own = answer.ok ? ownOpenJob({ lookup: answer.value, job }) : null;
    if (own !== null && from.incognito !== true && stillCurrent(from, relay)) {
      let platform: string | null = null;
      try {
        platform = applicationOf(new URL(from.url))?.platform ?? null;
      } catch {
        platform = null;
      }
      deps.openJob?.({ tabId: from.tabId, frameId: from.frameId, documentId: from.documentId ?? null, jobId: own,
        url: lookupAddressOf(from.url), platform, incognito: false });
    }
    // v1.3 B: the job's known questions and the person's earlier answers, read ahead for the fill (loadCard).
    if (relay.onLoad && answer.ok && answer.value.formKnown === true && answer.value.job !== null
      && stillCurrent(from, relay)) deps.prefetchForm?.(answer.value.job.id);
  }

  async function addFrom(from: ContentChannel, relay: Relay): Promise<void> {
    // Only an address TailorIT can add from is sent: any other gets the same answer TailorIT would give, unasked.
    // 2026-12-10 (the audit's G-NO-ADD-UNREADABLE): any other is added from what the frame's own document shows
    // (fromPage), where it may be (pageAddable), never from a private tab, as nothing new is read there.
    const byLink = canAdd(from.url); // v3.9.1 (X-f)
    if (from.url.length > AUTOFILL_LOOKUP_URL_MAX
      || (!byLink && (deps.fromPage === undefined || from.incognito === true || !pageAddable(from.url)))) {
      relay.outcome = 'unsupported';
      return;
    }
    const stale = await addressStale(from);
    if (relay.generation !== deps.generation()) {
      relay.outcome = 'not-connected';
      return;
    }
    // The page moved on since the person chose Add (a single-page application's next posting), or Chrome's address for
    // the frame may be the previous posting's: not this job.
    if (stale || !stillCurrent(from, relay)) {
      relay.outcome = 'unavailable';
      return;
    }
    if (!byLink && deps.fromPage !== undefined) {
      const sent = await deps.fromPage(from.tabId,
        { frameId: from.frameId, ...(from.documentId == null ? {} : { documentId: from.documentId }) }, from.url);
      relay.outcome = sent.outcome;
      landedFromPage(from, sent.lookup, relay);
      return;
    }
    const answer = await deps.server.addJob({ url: from.url, ...(relay.chosen === null ? {} : { resumeId: relay.chosen }) });
    log('job.added', { status: answer.ok ? 200 : answer.status ?? 0, created: answer.ok && answer.value.created });
    if (!answer.ok) {
      relay.outcome = addOutcomeOf(answer);
      return;
    }
    relay.outcome = answer.value.created ? 'added' : 'saved';
    keep(from, answer.value.lookup, relay);
  }

  /** 2026-12-10 (the audit's G-NO-ADD-UNREADABLE): the lookup an add from a page answered becomes the document's card
   *  (keep), as an Add's does. TailorIT reads it with no resume or job chosen for the tab (the from-page request names
   *  neither): with one chosen, the card is read again at the panel's next ask instead. */
  function landedFromPage(from: Pick<ContentChannel, 'tabId' | 'frameId' | 'documentId' | 'url'>
    & Partial<Pick<ContentChannel, 'incognito'>>, lookup: AutofillLookupResponse | null, read: CardRead): void {
    if (lookup === null) return;
    if (read.chosen === null && (read.job ?? null) === null) keep(from, lookup, read);
    else cards.delete(docKeyOf(from.tabId, from.frameId, from.documentId));
  }

  // ── 2026-12-10 (the audit's D6, G-ENGINE-ONLY-NO-CARD): a posting the engine fills with no frame of ours ──
  /** The lookups of frameless cards in flight, by card key and the address asked (lookupAddressOf): a second read of
   *  that address waits for the first; one at another address of the same document (a single-page application's
   *  move) asks for its own (the review of 2026-12-11, A-5: before, it waited for the earlier address's and found no
   *  card for its own). */
  const framelessReads = new Map<string, Promise<void>>();
  /** The address each frameless card key was last read for: an earlier address's answer landing after it is not
   *  kept (the review of 2026-12-11, A-5). */
  const framelessAsked = new Map<string, string>();
  /** Each tab's frameless card's key: one per tab, the earlier page's card going when another's is read. */
  const framelessKeys = new Map<number, string>();

  /** The tab's top document, where the tab's page state says the engine fills a posting there with no frame of ours
   *  (module header): only at an address the engine supports and may enter (never an employee HR system's page, nor
   *  LinkedIn's), that names one posting (framelessPosting), and never in a private tab; else null. Read on the
   *  panel's ask alone (card, add), never as a page loads. */
  async function framelessAt(tabId: number): Promise<FramelessAt | null> {
    const frameless = deps.frameless;
    if (frameless === undefined || !(await frameless.page(tabId).catch(() => false))) return null;
    // The review of 2026-12-11 (A, minor): a private tab is refused before any script of ours runs in its page.
    if (frameless.tabPrivate !== undefined && (await frameless.tabPrivate(tabId).catch(() => true))) return null;
    const named = (url: string) => url.length <= AUTOFILL_LOOKUP_URL_MAX && framelessPosting(url)
      && frameless.supports(url) && engineMayEnter(url);
    // The tab's address as Chrome gives it first, inside the worker; then the top document's own, as it reads it.
    if (!(await frameless.shown(tabId, named).catch(() => false))) return null;
    const top = await frameless.topDocument(tabId).catch(() => null);
    if (top === null || !named(top.url)) return null;
    if (await frameless.privateTab(tabId, top.documentId).catch(() => true)) return null;
    return { documentId: top.documentId, url: top.url, key: docKeyOf(tabId, 0, top.documentId),
      app: frameless.appOf?.(top.url) ?? appOfFrom({ tabId, frameId: 0, documentId: top.documentId, url: top.url }) };
  }

  /** The top document as keep() reads a sender: frame 0 of a tab that is not private (framelessAt). */
  const framelessFrom = (tabId: number, at: FramelessAt) =>
    ({ tabId, frameId: 0, documentId: at.documentId, url: at.url });

  /** What a frameless page's card or Add is read with now (the resume and the job chosen for its application, as a
   *  frame's relay is); its key becomes the tab's frameless card's. */
  function framelessRead(tabId: number, at: FramelessAt): CardRead {
    const before = framelessKeys.get(tabId);
    if (before !== undefined && before !== at.key) cards.delete(before);
    framelessKeys.set(tabId, at.key);
    return { generation: deps.generation(), epoch: epochOf(tabId, at.key), chosen: chosenFor(tabId, at.app),
      job: jobFor(tabId, at.app), app: at.app };
  }

  /** The frameless card kept for `at` when it is usable and was read for the address the page shows now (a
   *  single-page application moves its address within one document); else null. */
  function framelessHeld(tabId: number, at: FramelessAt): CardEntry | null {
    const entry = usableAt(tabId, at.key, at.app);
    if (entry === null || entry.asked === lookupAddressOf(at.url)) return entry;
    cards.delete(at.key);
    return null;
  }

  /** A frameless page's card (module header), looked up by the page's own address (lookupAddressOf) within the panel's
   *  JOB_RELAY_LIMIT for the top frame, and LOOKUP_ON_LOAD_LIMIT's 'on-show' for a panel that opened by itself; null
   *  where the tab shows no frameless posting. */
  async function framelessCard(tabId: number, onLoad: boolean, again = false):
    Promise<{ entry: CardEntry | null } | { retrySeconds: number } | null> {
    const at = await framelessAt(tabId);
    if (at === null) return null;
    const held = framelessHeld(tabId, at);
    if (held !== null) return { entry: held };
    const asked = lookupAddressOf(at.url);
    const flightKey = `${at.key}|${asked}`;
    let flight = framelessReads.get(flightKey);
    if (flight === undefined) {
      if (onLoad && deps.onLoadLimit !== undefined) {
        const retrySeconds = deps.onLoadLimit.take('on-show');
        if (retrySeconds !== null) {
          log('job.lookup-on-load-deferred');
          return { retrySeconds };
        }
      }
      if (deps.limit.take(`${tabId}/0`) !== null) return { entry: null };
      const started = framelessLookUp(tabId, at, framelessRead(tabId, at));
      framelessReads.set(flightKey, started);
      void started.catch(() => undefined).finally(() => {
        if (framelessReads.get(flightKey) === started) framelessReads.delete(flightKey);
      });
      flight = started;
    }
    // The address the document's card is read for now, whether this read started its lookup or waits for one.
    framelessAsked.set(at.key, asked);
    await flight;
    // The review of 2026-12-11 (A-5): a read at another address of the document began meanwhile (a single-page
    // application's move): the card is the page's as it is now, read once more, and the newer card stays.
    if (framelessAsked.get(at.key) !== asked) return again ? { entry: null } : framelessCard(tabId, false, true);
    return { entry: framelessHeld(tabId, at) };
  }

  /** A frameless page's lookup, kept as its card (keep: not once the token, the tab's choice or its epoch moved; nor
   *  once the card is read for another address of the document, framelessAsked). */
  async function framelessLookUp(tabId: number, at: FramelessAt, read: CardRead): Promise<void> {
    const job = read.job ?? null;
    const asked = lookupAddressOf(at.url);
    const answer = await deps.server.lookup({ url: asked, includePostingText: false,
      ...(read.chosen === null ? {} : { resumeId: read.chosen }), ...(job === null ? {} : { jobId: job }) });
    log('job.looked-up', { status: answer.ok ? 200 : answer.status ?? 0, job: answer.ok && answer.value.job !== null });
    if (framelessAsked.get(at.key) === asked) keep(framelessFrom(tabId, at), answer.ok ? answer.value : null, read);
  }

  /** Add on a frameless page (module header): by its link where TailorIT can add from it (canAdd; server-client.ts
   *  sends addAddressOf's address), else from what its top document shows (fromPage); the answer's lookup becomes its
   *  card. Within the panel's JOB_RELAY_LIMIT for the top frame. Null where the tab shows no frameless posting. */
  async function framelessAdd(tabId: number): Promise<AddJobOutcome | null> {
    const at = await framelessAt(tabId);
    if (at === null) return null;
    if (deps.limit.take(`${tabId}/0`) !== null) return 'rate-limited';
    const read = framelessRead(tabId, at);
    const from = framelessFrom(tabId, at);
    // The review of 2026-12-11 (A-5): its answer becomes the card unless the card is read for another address meanwhile.
    const asked = lookupAddressOf(at.url);
    framelessAsked.set(at.key, asked);
    const current = () => framelessAsked.get(at.key) === asked;
    if (canAdd(at.url)) {
      const answer = await deps.server.addJob({ url: at.url,
        ...(read.chosen === null ? {} : { resumeId: read.chosen }) });
      log('job.added', { status: answer.ok ? 200 : answer.status ?? 0, created: answer.ok && answer.value.created });
      if (!answer.ok) return addOutcomeOf(answer);
      if (current()) keep(from, answer.value.lookup, read);
      return answer.value.created ? 'added' : 'saved';
    }
    if (deps.fromPage === undefined || !pageAddable(at.url)) return 'unsupported';
    const sent = await deps.fromPage(tabId, { frameId: 0, documentId: at.documentId }, at.url);
    if (current()) landedFromPage(from, sent.lookup, read);
    return sent.outcome;
  }
  // ── end 2026-12-10 ──

  /** The tab's form frame and its card, read through the frame when none is held: null without a form frame;
   *  `entry` null when TailorIT could not say. `onLoad` (v5 p1-shell, the review's S1: a sidebar that opened by itself):
   *  a lookup it would set off takes LOOKUP_ON_LOAD_LIMIT's budget as loadCard's does, and none is made (null) once it
   *  is spent; one already on its way is waited for without. */
  async function cardOfTab(tabId: number): Promise<{ frame: FrameEntry; entry: CardEntry | null } | null>;
  async function cardOfTab(tabId: number, onLoad: boolean):
    Promise<{ frame: FrameEntry; entry: CardEntry | null } | { retrySeconds: number } | null>;
  async function cardOfTab(tabId: number, onLoad = false):
    Promise<{ frame: FrameEntry; entry: CardEntry | null } | { retrySeconds: number } | null> {
    const frame = await formFrame(tabId);
    if (frame === null) return null;
    let entry = usable(tabId, frame);
    // A confirmation page shows the card POST /applied answered, and is never looked up through.
    if (entry === null && frame.confirmation === true) return null;
    if (entry === null && onLoad && !relays.has(`${docKeyOf(tabId, frame.frameId, frame.documentId)}|lookup`)
      && deps.onLoadLimit !== undefined) {
      // 2026-12-06: the shown sidebar's own budget (LOOKUP_ON_LOAD_LIMIT), and when to ask again once it is spent.
      const retrySeconds = deps.onLoadLimit.take('on-show');
      if (retrySeconds !== null) {
        log('job.lookup-on-load-deferred');
        return { retrySeconds };
      }
    }
    if (entry === null) {
      await refresh(tabId, frame, 'lookup');
      entry = usable(tabId, frame);
    }
    return { frame, entry };
  }

  return {
    ready,
    async card({ tabId, onLoad }) {
      await ready;
      if (!(await deps.connected())) return ok({ tabId, card: null });
      const read = await cardOfTab(tabId, onLoad === true);
      if (read === null) {
        // 2026-12-10 (the audit's D6, G-ENGINE-ONLY-NO-CARD): no card frame: a posting the engine fills with no frame
        // of ours has its card read in the tab's top document (framelessCard), with no closed check there.
        const frameless = await framelessCard(tabId, onLoad === true);
        if (frameless === null) return ok({ tabId, card: null });
        if ('retrySeconds' in frameless) {
          return ok({ tabId, card: null, retryMs: Math.min(60, frameless.retrySeconds) * 1000 });
        }
        const { entry } = frameless;
        return ok({ tabId, card: entry === null || entry.lookup === null ? { state: 'unavailable' }
          : jobCardOf(entry.lookup, entry.addable) });
      }
      if ('retrySeconds' in read) return ok({ tabId, card: null, retryMs: Math.min(60, read.retrySeconds) * 1000 });
      const lookup = read.entry?.lookup ?? null;
      if (lookup === null) return ok({ tabId, card: { state: 'unavailable' } });
      const card = jobCardOf(lookup, read.entry!.addable);
      const without = withouts.get(tabId) === appOfFrame(tabId, read.frame);
      let shown: JobCard = card.state === 'answered' && without ? { ...card, withoutResume: true } : card;
      // v3.0 X1-EXT: what the closed check found, and what was reported, for the page's own open job.
      const own = ownOpenJob(read.entry!);
      if (shown.state === 'answered' && own !== null && deps.closedCard !== undefined) {
        const closed = await deps.closedCard({ tabId, frameId: read.frame.frameId, documentId: read.frame.documentId,
          jobId: own, privateTab: read.entry!.privateTab });
        // The lookup's own word that this account reported it comes first; a job reported offers no button.
        const reported = shown.reported ?? closed.reported;
        shown = { ...shown, ...(closed.closedSeen === true ? { closedSeen: true as const } : {}),
          ...(reported === undefined ? {} : { reported }),
          ...(closed.reportable === true && reported === undefined ? { reportable: true as const } : {}) };
      }
      return ok({ tabId, card: shown });
    },
    async loadCard(tabId, from) {
      await ready;
      if (from.incognito === true || !recognisedPosting(from.url) || from.url.length > AUTOFILL_LOOKUP_URL_MAX) return;
      if (!(await deps.connected())) return;
      const frame = await formFrame(tabId);
      // v3.9 X2: a company's own page is never looked up as it loads (the Phase 8 review, P3), whatever posting it names
      // (its embedded board's included: the board's own frame is, once it shows its form).
      if (frame === null || frame.frameId !== from.frameId || frame.confirmation === true || frame.platform === 'site') {
        return;
      }
      // A card held for the document already, or one on its way, is enough.
      const key = docKeyOf(tabId, frame.frameId, frame.documentId);
      if (usable(tabId, frame) !== null || relays.has(`${key}|lookup`)) return;
      const retry = deps.onLoadLimit === undefined ? null : deps.onLoadLimit.take('on-load');
      if (retry !== null) {
        log('job.lookup-on-load-deferred');
        return;
      }
      log('job.lookup-on-load');
      await refresh(tabId, frame, 'lookup', true);
    },
    async add({ tabId }) {
      await ready;
      if (!(await deps.connected())) return ok({ outcome: 'not-connected' });
      const frame = await formFrame(tabId);
      // 2026-12-10 (the audit's D6): a posting the engine fills with no frame of ours is added through the tab's top
      // document (framelessAdd).
      if (frame === null) return ok({ outcome: (await framelessAdd(tabId)) ?? 'unavailable' });
      const { outcome, limited } = await refresh(tabId, frame, 'add');
      return ok({ outcome: outcome ?? (limited ? 'rate-limited' : 'unavailable') });
    },
    async resumes({ tabId }) {
      await ready;
      const list = await deps.server.resumes();
      if (!list.ok) return refuse(list.failure === 'not-connected' ? 'not_connected' : 'unavailable');
      const frame = await formFrame(tabId);
      const held = frame === null ? null : usable(tabId, frame);
      const current = chosenFor(tabId, frame === null ? null : appOfFrame(tabId, frame))
        ?? held?.lookup?.suggestedResume?.id ?? null;
      return ok({
        items: list.value.items.filter((item) => item.id.length > 0 && item.id.length <= 64).slice(0, 200).map((item) => ({
          id: item.id, label: cutAtWord(item.label, 200), fileKind: item.fileKind, kind: item.kind, current: item.id === current,
          ...madeOf(item), // v1.5 X
          // 2026-12-06: the account's default, marked "(default)" in the Resume card's search.
          ...(item.isDefault || item.id === list.value.defaultResumeId ? { isDefault: true as const } : {}),
        })),
      });
    },
    async setResume({ tabId, resumeId }) {
      await ready;
      if (resumeId === null) choices.delete(tabId);
      else {
        // m9: the choice is for the card frame's application, as the job chosen and "Apply without resume" are (with
        // none yet, for the next one the tab shows).
        const frame = await formFrame(tabId);
        choices.set(tabId, { app: frame === null ? null : appOfFrame(tabId, frame), id: resumeId });
      }
      // Choosing a resume is choosing to attach one (v3 Phase 3b).
      withouts.delete(tabId);
      await persist(tabId);
      // The tab's cards were read for the old choice: usable() passes them over from now on.
      return ok({});
    },
    async search({ tabId, query }) {
      await ready;
      if (!(await deps.connected()) || deps.server.searchJobs === undefined) return ok({ outcome: 'not-connected' });
      const answer = await deps.server.searchJobs(query);
      log('job.searched', { status: answer.ok ? 200 : answer.status ?? 0, found: answer.ok ? answer.value.items.length : 0 });
      if (!answer.ok) {
        const outcome = answer.failure === 'forbidden' ? 'not-allowed'
          : answer.failure === 'not-connected' || answer.failure === 'unauthorized' ? 'not-connected'
            : answer.failure === 'rate-limited' ? 'rate-limited' : 'unavailable';
        return ok({ outcome });
      }
      const items = answer.value.items.slice(0, 10);
      // The search belongs to the card frame's document now: it goes with that page (the review, 15).
      const frame = await formFrame(tabId);
      if (frame === null) return ok({ outcome: 'unavailable' });
      searches.set(tabId, { docKey: docKeyOf(tabId, frame.frameId, frame.documentId), ids: items.map((item) => item.jobId) });
      await persist(tabId);
      return ok({ outcome: 'found', items: items.map((item, at) => ({ ref: `j${at}`, title: cutAtWord(item.title, 300),
        company: cutAtWord(item.company, 200), location: cutAtWord(item.location, 300), ...creditCard(item) })) });
    },
    async chooseJob({ tabId, ref }) {
      await ready;
      if (ref === null) {
        chosenJobs.delete(tabId);
        await persist(tabId);
        return ok({});
      }
      const frame = await formFrame(tabId);
      const search = searches.get(tabId);
      // Only a job of the search made on this very page (its card frame's document).
      if (frame === null || search === undefined || search.docKey !== docKeyOf(tabId, frame.frameId, frame.documentId)) {
        return refuse('expired');
      }
      const jobId = search.ids[Number(ref.slice(1))];
      if (jobId === undefined) return refuse('expired');
      chosenJobs.set(tabId, { app: appOfFrame(tabId, frame), jobId });
      await persist(tabId);
      log('job.chosen');
      // The document's card was read for the page's own match: usable() passes it over from now on.
      return ok({});
    },
    chosenJob(tabId, applicationKey) {
      return jobFor(tabId, applicationKey);
    },
    assign(tabId, applicationKey, jobId, resumeId) {
      chosenJobs.set(tabId, { app: applicationKey, jobId });
      if (resumeId !== null) {
        choices.set(tabId, { app: applicationKey, id: resumeId });
        withouts.delete(tabId);
      }
      void persist(tabId);
    },
    async setWithout({ tabId, without }) {
      await ready;
      if (!without) {
        withouts.delete(tabId);
        await persist(tabId);
        return ok({});
      }
      const frame = await formFrame(tabId);
      if (frame === null) return refuse('expired');
      withouts.set(tabId, appOfFrame(tabId, frame));
      await persist(tabId);
      return ok({});
    },
    without: (tabId, applicationKey) => applicationKey !== null && withouts.get(tabId) === applicationKey,
    applicationShown(tabId, applicationKey) {
      if (applicationKey === null) return;
      let changed = false;
      const held = chosenJobs.get(tabId);
      if (held !== undefined && held.app !== applicationKey) changed = chosenJobs.delete(tabId);
      const without = withouts.get(tabId);
      if (without !== undefined && without !== applicationKey) changed = withouts.delete(tabId) || changed;
      // m9: the resume chosen with Change goes with its application too (one chosen before any is the first one's).
      const resume = choices.get(tabId);
      if (resume !== undefined && resume.app === null) {
        choices.set(tabId, { app: applicationKey, id: resume.id });
        changed = true;
      } else if (resume !== undefined && resume.app !== applicationKey) changed = choices.delete(tabId) || changed;
      if (changed) void persist(tabId);
    },
    otherPosting(tabId, applicationKey) { // v3.9 FIX-EXT (ext-M1)
      if (applicationKey === null) return;
      let changed = false;
      if (chosenJobs.get(tabId)?.app === applicationKey) changed = chosenJobs.delete(tabId);
      if (withouts.get(tabId) === applicationKey) changed = withouts.delete(tabId) || changed;
      if (choices.get(tabId)?.app === applicationKey) changed = choices.delete(tabId) || changed;
      if (changed) void persist(tabId);
    },
    async relay(action, from) {
      const relay = relays.get(`${docKeyOf(from.tabId, from.frameId, from.documentId)}|${action}`);
      // A lookup asked as the page loaded never spends the panel's own budget (it was counted when it was asked).
      if (relay === undefined || !relay.onLoad) {
        const retry = deps.limit.take(`${from.tabId}/${from.frameId}`);
        if (retry !== null) return { ok: false, error: 'rate_limited', retryAfterSeconds: retry };
      }
      if (relay === undefined || relay.taken) {
        log('job.relay-refused');
        return refuse('expired');
      }
      relay.taken = true;
      if (action === 'lookup') await lookUp(from, relay);
      else await addFrom(from, relay);
      return ok({});
    },
    epoch: (from) => epochOf(from.tabId, docKeyOf(from.tabId, from.frameId, from.documentId)),
    addressStale,
    remember(from, lookup, read) {
      if (lookup !== null) keep(from, lookup, read);
    },
    chosen: (tabId, applicationKey) => chosenFor(tabId, applicationKey),
    async tabJob(tabId) {
      await ready;
      const read = await cardOfTab(tabId);
      const lookup = read?.entry?.lookup ?? null;
      const chosen = chosenFor(tabId, read === null ? null : appOfFrame(tabId, read.frame));
      const suggested = lookup?.suggestedResume ?? null;
      let resume: TabJob['resume'] = null;
      if (suggested !== null && (chosen === null || suggested.id === chosen)) resume = { id: suggested.id, label: suggested.label };
      else if (chosen !== null) resume = { id: chosen, label: null };
      return { frame: read?.frame ?? null, resume, company: lookup?.job?.companyName ?? '', jobTitle: lookup?.job?.title ?? '',
        jobId: lookup?.job?.id ?? null };
    },
    forgetDocument(tabId, frameId, documentId) {
      const key = docKeyOf(tabId, frameId, documentId);
      cards.delete(key);
      // The search made on this page goes with it; the job chosen stays with its application (applicationShown).
      if (searches.get(tabId)?.docKey === key) {
        searches.delete(tabId);
        void persist(tabId);
      }
      // What is in flight for it lands nowhere, and the next read starts afresh rather than waiting for it.
      clock += 1;
      docEpochs.set(key, clock);
      for (const action of JOB_RELAY_ACTIONS) relays.delete(`${key}|${action}`);
    },
    forgetTab(tabId) {
      const prefix = `${tabId}:`;
      for (const key of [...cards.keys()]) if (key.startsWith(prefix)) cards.delete(key);
      for (const key of [...relays.keys()]) if (key.startsWith(prefix)) relays.delete(key);
      // The tab's epoch moves, so its documents' own are no longer needed.
      clock += 1;
      tabEpochs.set(tabId, clock);
      for (const key of [...docEpochs.keys()]) if (key.startsWith(prefix)) docEpochs.delete(key);
      // 2026-12-10 (the audit's D6): its frameless card's reads land nowhere (the epoch moved); the next starts afresh.
      for (const key of [...framelessReads.keys()]) if (key.startsWith(prefix)) framelessReads.delete(key);
      for (const key of [...framelessAsked.keys()]) if (key.startsWith(prefix)) framelessAsked.delete(key);
      framelessKeys.delete(tabId);
      choices.delete(tabId);
      searches.delete(tabId);
      chosenJobs.delete(tabId);
      withouts.delete(tabId);
      void persist(tabId);
      deps.limit.forget(`${tabId}/`);
    },
    async reportTarget(tabId) {
      await ready;
      if (!(await deps.connected())) return null;
      const read = await cardOfTab(tabId);
      const entry = read?.entry ?? null;
      const jobId = entry === null ? null : ownOpenJob(entry);
      return entry === null || jobId === null ? null : { jobId, url: entry.asked, privateTab: entry.privateTab };
    },
    knownPosting(tabId, address) {
      const named = tailoritAddressOf(address);
      for (const [key, entry] of cards) {
        if (!key.startsWith(`${tabId}:`) || entry.generation !== deps.generation() || entry.lookup?.job == null) continue;
        if (tailoritAddressOf(entry.asked) === named) return true;
      }
      return false;
    },
    dropTokenData() {
      cards.clear();
      framelessKeys.clear(); // 2026-12-10 (the audit's D6)
      framelessAsked.clear(); // the review of 2026-12-11, A-5
      const tabs = new Set([...choices.keys(), ...searches.keys(), ...chosenJobs.keys(), ...withouts.keys()]);
      choices.clear();
      searches.clear();
      chosenJobs.clear();
      withouts.clear();
      // M1: the stored ones go too (once read back, memory holds every stored one; until then, each is removed as it
      // is read).
      if (!restored) droppedEarly = true;
      for (const tabId of tabs) void persist(tabId);
    },
  };
}
