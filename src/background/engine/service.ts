/*
 * The autofill engine in the worker (engine/README.md): the panel's Autofill on a tab whose frames a reference site
 * filler owns runs those fillers, and the extension's own content script only where none does (panel.ts).
 *
 * A press: the bridge injects the engine and finds the frames that fill (bridge.ts claim). For each, a run is begun as
 * the content script's run/begin begins one (`begin`: the profile read again, the posting looked up, the run minted
 * for that frame and document), and the frame's driver is started with the resume the run attaches and the person's
 * autofill information. While it fills, its snapshots become the frame's live report (report.ts), and its end the
 * report it rests with; its answers come from the planner under that run (answerer.ts), its files from TailorIT
 * (handlers.ts). Cancel and Skip reach the driver.
 *
 * A step (engine/README.md "Steps of a run"): a content script's run whose run/begin answered `engine` asks for each of
 * its steps to be filled here (engine/fill): its frame alone is claimed (bridge.ts claimFrame), its driver started under
 * that run's own id (the run's lookup, resume and profile, as above; no run is begun), and its snapshots are that run's
 * live report while it fills. Its end is kept for the run's engine/poll (STEP_END_KEEP_MS), with the labels of the
 * answers that were the AI's guesses; the run then judges the step as the page shows it, and reports at rest itself.
 * Each engine/poll carries the filler's progress as it last told it (its Required and Optional fields, its education and
 * employment rows), which the run's report shows as the reference's panel listed it (content/engine-step.ts).
 *
 * 2026-12-10 (the audit's S3-02): a filler that fills its next page by itself after the person's Next (ADP's tax-credit
 * screening, a native questionnaire's saved continuation, Apple's step after its Continue), as the reference's did, has
 * that fill taken on as the person's run for ENGINE_LINGER_MS after an engine-own run in the frame ended, under After
 * page turn Auto, and never past their Stop (selfStart: a run begun for it as the press begins one); and the same
 * site's next document in the tab's top frame gets the driver within that while, its filler made at once (pageLoaded),
 * so the continuation the filler saved restores itself. 2026-12-10 (the audit's S3-01): a top frame whose filler only
 * hands the fill to a claimed subframe is not started (topForwardsToChild).
 *
 * 2026-12-10 (the audit's review of S3-02):
 * - (B-1) a fill the worker refuses is never run by the driver (engine/src/driver/self-fill.ts);
 * - (B-4) an adopted run is begun under the application key of the run it continues, and carries that run's AI policy
 *   (noAi), its pay withheld and the job its lookup named (Carried): nothing read from the next page's address loosens
 *   them;
 * - (B-2) the person's press wins: no fill a filler begins itself is adopted while a press is begun on the tab or a run
 *   holds the frame, a press's begin waits for a self-start's begin in flight on the frame, and that self-start, seeing
 *   the press, is declined;
 * - (B-3) TailorIT's own content run in a frame (its run/begin, engine/attach, its steps: contentRuns) ends the frame's
 *   linger, and nothing is adopted in its document; a fill adopted there already stops, so the panel's Cancel reaches
 *   the content run;
 * - (B-7) the stop count a linger checks is the one taken when its run began;
 * - (B-6) the next document is given the driver only for a filler that goes on by itself on a new page (the probe's
 *   `continues`: the native questionnaires'), and (B-12) never in a private tab;
 * - (B-9) an adopted fill's run is begun on a run/begin budget of its own (begin's `adopted`), never the person's;
 * - (B-12) a tab Chrome replaced with another (index.ts tabs.onReplaced) is forgotten as a closed one is (forgetTab):
 *   nothing of it moves to the tab shown in its place.
 *
 * 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
 * profiles. They will be fetched from resume."): a fill's skills and role descriptions are those of the resume its run
 * chose, read again at each answer and each read of the autofill information (a Change mid-run followed), never the
 * profile's; and "Apply without resume" leaves the fill's uploads off, as a content run's plans leave them.
 * 2026-12-16 (review): an answer reads it again once its planner answered too (followResume), so a Change during the
 * wait for TailorIT's AI reaches its profile_data and the entry parts the planner left.
 */
import { applicationOf } from '../../adapters';
import type { Platform } from '../../core/enums';
import { advancedFillPlatform, type AiForbiddenMode, type PlatformFillChoices } from '../../core/types/settings';
import { runProfileOf, type ResumeFacts } from '../../core/profile/resume-summaries';
import type { Profile } from '../../core/types/profile';
import { sha256Hex } from '../../core/text/sha256';
import type { Answer } from '../../messaging/envelope';
import type { PortLike, SitesScripting, StorageArea } from '../../platform/types';
import { platformOfUrl } from '../../shared/hosts';
import { log } from '../../shared/log';
import type { FrameReport } from '../../shared/report';
import type { LetterDeps } from '../cover-letters';
import type { ProfileCache } from '../profile-cache';
import type { ResumeChoice, ResumeChooser } from '../resume-choice';
import type { ResumeFactsReader } from '../resume-roles';
import type { FrameRef, RunMemo, RunRegistry } from '../runs';
import type { ServerClient } from '../server-client';
import type { Timers } from '../timers';
import { answerRules, type AnswererDeps, type AnswerRun } from './answerer';
import { createEngineBridge, type EngineFrom, type EngineRunEvent } from './bridge';
import { createEngineHandlers, type EngineHandlerDeps, type EngineRunInfo } from './handlers';
import { engineReport } from './report';
import { createClientSearch, type SearchDeps } from './search';
import { autofillInfoOf, jobSiteEmail, type CountryName } from './structured';
import type { EngineDone, EngineProbe, EngineRunStart, EngineSnapshot } from './wire';

/** A live report goes at most this often per frame (the reports' own limit is four a second). */
export const LIVE_REPORT_MS = 750;
/** 2026-12-10 (the audit's S3-02): how long after an engine-own run ended (its fill done, nobody stopping it) its
 *  filler's own fill of the next page is taken on as the person's run, under After page turn Auto. ADP's tax-credit
 *  screening watches ten minutes for its next page (sites/adp-taxcredits/continuation.ts). */
export const ENGINE_LINGER_MS = 10 * 60_000;
/** The documents a frame's linger holds at most: its run's, and the pages it was taken on to since. */
const MAX_LINGER_DOCUMENTS = 8;
/** The ends of an engine-own run after which its filler's next page may be taken on (never a stop, or a fill that did
 *  not run). */
const LINGERING_OUTCOMES: ReadonlySet<string> = new Set(['done', 'moved', 'failed']);
/** How long a step's end waits for its run's engine/poll. */
export const STEP_END_KEEP_MS = 5 * 60_000;
/** At most this many steps' ends are kept at once. */
const MAX_STEP_ENDS = 50;

/** How a content run's engine step stands (engine/poll's answer). 2026-12-10 (wave 2, workday FX1): 'moved', the filler
 *  ended its own fill, nobody asking (its check of the page: Workday's once the bar shows another step), never 'stopped'. */
export interface EngineStepRead {
  state: 'filling' | 'done' | 'stopped' | 'failed' | 'gone' | 'moved';
  /** The labels of the fields whose answer was the AI's guess (page text; never a value). */
  guesses?: string[];
  /** One of them is a legal question. */
  legalGuess?: true;
  /** The filler's progress as it last told it (mid-fill, and at the step's end). */
  progress?: EngineSnapshot;
}

export interface EngineServiceDeps {
  scripting: Pick<SitesScripting, 'inject' | 'topDocument' | 'frames'>;
  session: StorageArea;
  timers: Timers;
  now(): number;
  newId(): string;
  /** Begins a run for a frame, as run/begin does (run-begin.ts beginRun); its run id. 2026-12-10 (FIX-1, the privacy
   *  review's finding 6): `payWithheld`, where what run/begin read of the posting's AI policy (its posting page, TailorIT's
   *  stored copy) knows nothing, or says it forbids AI while the person fills such postings from the profile only.
   *  2026-12-10 (the lead, closing the review's note): `noAi`, where that read says the posting forbids AI while the
   *  person fills such postings from the profile only (engineNoAi): the run's plans ask TailorIT's AI nothing.
   *  2026-12-10 (the audit's B-9): `adopted`, a run begun for a fill its filler began itself (selfStart), which run/begin
   *  counts on the tab's budget for those alone, so a filler's own pages never spend the person's presses'. */
  begin(from: FrameRef & { url: string }, applicationKey: string, options?: { adopted?: true }):
    Promise<Answer<{ runId: string; payWithheld?: true; noAi?: true }>>;
  /** The runs' memos. 2026-12-10 (the audit's review, B-4's follow-up): `noteAttached`, the run record's job id, set to
   *  the job a fill adopted after a run carries from it (selfStart), as its memo's lookup is. Absent: not set. */
  runs: Pick<RunRegistry, 'memo'> & Partial<Pick<RunRegistry, 'noteAttached'>>;
  profiles: Pick<ProfileCache, 'get'>;
  planner: AnswererDeps['planner'];
  server: Pick<ServerClient, 'resumeFile' | 'coverLetterFile' | 'coverLetterText'>;
  letters: LetterDeps;
  countryName: CountryName;
  /** The resume a run attaches (resume-choice.ts, the one the content script's runs use: the tab's choice, else
   *  TailorIT's suggestion for the posting, else the profile's); null: none. */
  chooseResume: ResumeChooser;
  /** 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
   *  profiles. They will be fetched from resume."): the facts of the resume a run chose (resume-roles.ts), whose skills
   *  and role descriptions alone the run fills, read again at each answer so a Change mid-run is followed. Absent: none
   *  (no skills, every description left empty), never the profile's own. */
  resumeFacts?: ResumeFactsReader;
  /** 2026-12-15: whether the person chose "Apply without resume" for the tab's application (job-cards.ts without), as a
   *  content run's plans read it (planner.ts): the fill attaches no file, its skills and descriptions still the chosen
   *  resume's. Absent: never. */
  withoutResume?(tabId: number, applicationKey: string | null): boolean;
  /** Stores a frame's report as a content script's report/put or report/live (reports.ts put). */
  putReport(message: { v: 1; type: 'report/put' | 'report/live'; runId: string; report: FrameReport },
    from: FrameRef): Promise<unknown>;
  reference?: EngineHandlerDeps['reference'];
  search: SearchDeps;
  /** What the asking frame can search itself (handlers.ts EngineHandlerDeps pageSearch). */
  pageSearch?: EngineHandlerDeps['pageSearch'];
  /** 2026-12-10 (password FX1, iCIMS FX4; wave 1's handlers.ts registrationEmail): the Sign-up Information email, in
   *  the clear ('' with none saved), never the password (L3: the engine's fillers never receive it). The fillers' start
   *  and their getAutofillInfo/getUserProfile carry the job site's email (structured.ts jobSiteEmail: this one, else the
   *  profile's) as the reference's registration email; absent, '' and they type none. */
  registrationEmail?(): Promise<string>;
  /** 2026-12-10 (the audit's S3-02): whether the tab's run may go on by itself in the frame: the person's After page
   *  turn is Auto there (the settings as they act there), and the tab's newest run is no dry run. Absent: never, and
   *  no filler's own next page is taken on as the person's run. 2026-12-10 (the audit's review, B-4, B-12):
   *  `applicationKey`, the application the run goes on with (the run it continues); and no Submit armed lately in the
   *  tab (engineMayGoOn). */
  mayGoOn?(from: FrameRef & { url: string }, applicationKey: string): Promise<boolean>;
  /** 2026-12-10 (the audit's review, B-4): the token keeper's generation (auth.ts): a run's lookup carried to the fill
   *  adopted after it only while the token it was read with holds. Absent: one token throughout. */
  generation?(): number;
  /** 2026-12-16 (docs/SPEC-AMENDMENTS.md §64): the person's Advanced settings for a platform (Settings.advanced.fill,
   *  by advancedFillPlatform), as they are now: what a filler is told and given of the skills and each job's
   *  description. Absent: none, everything as before. */
  fillChoices?(platform: Platform): Promise<PlatformFillChoices | null>;
}

export interface EngineService {
  accept(port: PortLike): void;
  /** The panel's Autofill (panel.ts): the tab's frames a reference filler owns, and of them the ones the engine's own
   *  runs fill now: every owned frame but those in `except` (the frames whose content script runs the fill itself, its
   *  steps filled by the engine: engine/attach). Null when no frame is owned (the extension's own content script fills
   *  instead). */
  fill(tabId: number, except?: ReadonlySet<number>): Promise<{ owned: number[]; started: number } | null>;
  /** engine/attach: injects the driver into a content run's frame and answers whether a reference filler owns it (the
   *  run then reads the reference's navigation and has its steps filled here). */
  attach(from: FrameRef & { documentId: string; url: string }): Promise<boolean>;
  /** Stops the tab's engine runs: how many frames were told. */
  cancel(tabId: number): number;
  /** Skips the field one frame's engine run is on. */
  skip(tabId: number, frameId: number): boolean;
  /** Whether an engine run the panel's Autofill started goes on in the frame (a content run's step is no such run: the
   *  content run is told Stop itself). */
  owns(tabId: number, frameId: number): boolean;
  /** Whether a content run's engine step fills the frame now. */
  stepping(tabId: number, frameId: number): boolean;
  /** engine/fill: fills the step of the content run `runId` in its frame's document with the reference's filler;
   *  'unsupported' where none owns the frame (or another engine run holds it). 2026-12-10 (wave 2, workday FX8): `step`,
   *  the step's signature: the same run's fill of another step still held for the frame (its driver still ending it) is
   *  told to stop and answered 'busy', so the run never polls an older step's fill as this one's. */
  fillStep(from: FrameRef & { documentId: string; url: string }, runId: string,
    options: { noAi: boolean; applicationKey?: string; step?: string }): Promise<'started' | 'unsupported' | 'busy'>;
  /** engine/poll: how that step stands; `stop` ends it first. */
  pollStep(from: FrameRef & { documentId: string }, runId: string, stop: boolean): EngineStepRead;
  /** 2026-12-10 (the audit's S3-02): the tab finished loading a page (tabs.onUpdated 'complete'). Within an engine-own
   *  run's linger in its top frame, the same site's next page there gets the driver, and its filler is made at once
   *  (`wake`), so the continuation it saved on the page before (a questionnaire's next page) restores itself.
   *  2026-12-10 (the audit's review, B-6, B-12): only for a filler that goes on by itself on a new page, and never in a
   *  private tab (`incognito`). */
  pageLoaded(tabId: number, incognito?: boolean): Promise<void>;
  /** 2026-12-10 (the audit's review, B-3): TailorIT's own content run begins in the frame (run/begin): the frame's
   *  linger goes, no fill its filler begins itself is adopted in its document, and a self-start's begin there still
   *  going on ends first (run/begin's record of the frame replaces the other's). 2026-12-10 (the audit's B-3, the other
   *  order): a fill adopted in that document already stops, and the frame is no longer the engine's (owns). */
  contentRuns(from: FrameRef): Promise<void>;
  /** 2026-12-10 (the audit's S2-01): the page after a Submit, a new document, read for the site's success rules
   *  (bridge.ts confirm): the matching rule's id, or null. */
  confirm(frame: FrameRef & { documentId: string; url: string }, site: string, armedHref: string): Promise<string | null>;
  /** The tab closed, or (2026-12-10, the audit's B-12) Chrome replaced it with another (tabs.onReplaced): its runs,
   *  lingers, stops and frames go, and nothing of them moves to the tab shown in its place. */
  forgetTab(tabId: number): Promise<void>;
}

interface RunEntry {
  info: EngineRunInfo;
  from: FrameRef & { url: string };
  platform: Platform;
  snapshot: EngineSnapshot;
  lastLive: number;
  pendingLive: (() => void) | null;
  /** A content run's step (fillStep): its end goes to that run's engine/poll, and that run reports at rest. */
  step: boolean;
  /** 2026-12-10 (wave 2, workday FX8): the content run's step this fill is for (its signature), where the run named it. */
  stepKey: string | null;
  /** 2026-12-10 (the audit's S3-02): the site its driver named (its linger's), and whether the fill is one its filler
   *  began itself, adopted (selfStart): reported once its driver says it started (`started`). */
  site: string | null;
  self: boolean;
  started: boolean;
  /** 2026-12-10 (the audit's review, B-4): the application key the run was begun under. */
  applicationKey: string;
  /** 2026-12-10 (the audit's review, B-7): the tab's stop count when the run began. */
  stops: number;
  /** 2026-12-10 (the audit's review, B-6): whether its filler goes on by itself on a new page (the probe's
   *  `continues`). */
  continues: boolean;
}

/** 2026-12-10 (the audit's review, B-4): what an engine-own run was begun with, carried to each fill adopted after it,
 *  never read again from the next page's address: its application key (under which run/begin reads the job chosen for
 *  it and the posting's AI policy), whether its plans ask TailorIT's AI nothing (noAi) and withhold pay, and its lookup
 *  (the job it named, the posting TailorIT keeps), within the token it was read with (`generation`). */
interface Carried {
  applicationKey: string;
  noAi: boolean;
  payWithheld: boolean;
  lookup: RunMemo['lookup'];
  generation: number | null;
}

/** 2026-12-10 (the audit's S3-02): an engine-own run's end in a frame, while its filler's own fill of the next page
 *  (same site, same origin, a document the worker knows) may be taken on as the person's run. */
interface Linger {
  site: string | null;
  origin: string;
  until: number;
  documents: string[];
  /** 2026-12-10 (the audit's review, B-4, B-6): what the run carries on with, and whether its filler goes on by itself
   *  on a new page. */
  carried: Carried;
  continues: boolean;
}

const originOf = (url: string): string => {
  try {
    return new URL(url).origin;
  } catch {
    return '';
  }
};

/** 2026-12-10 (the audit's S3-01): a GoHire posting's application, drawn in an app.gohire.io/widget/ frame. */
function isGoHireWidget(url: string): boolean {
  try {
    const address = new URL(url);
    return address.hostname === 'app.gohire.io' && address.pathname.startsWith('/widget/');
  } catch {
    return false;
  }
}

/** 2026-12-10 (the audit's S3-01): whether a claimed top frame's filler only hands the fill to a claimed subframe that
 *  fills it itself, its own run then waiting out timers with nothing to fill (the reference's handshake, which the
 *  worker's own start of every claimed frame replaced): GoHire's posting with its app.gohire.io/widget/ frame
 *  (sites/gohire/index.ts fillFormInWidgetIframe), JobScore's page with its OFCCP frame, by the filler's own test of the
 *  frame's address (sites/jobscore/index.ts hasOFCCPIframe). */
export function topForwardsToChild(top: { frameId: number; probe: Pick<EngineProbe, 'site'> },
  claimed: ReadonlyArray<{ frameId: number; url: string }>): boolean {
  if (top.frameId !== 0) return false;
  const children = claimed.filter((frame) => frame.frameId !== 0);
  if (top.probe.site === 'gohire') return children.some((frame) => isGoHireWidget(frame.url));
  if (top.probe.site === 'jobscore') {
    return children.some((frame) => frame.url.includes('ofccp/form?job_id=') && frame.url.includes('&internal_board='));
  }
  return false;
}

/** A step's end, kept for its run's engine/poll. */
interface StepEnd {
  read: EngineStepRead;
  tabId: number;
  frameId: number;
  at: number;
}

const EMPTY: EngineSnapshot = { fields: [], filled: [], missing: [], current: null, sections: [] };

/** Whether a snapshot says anything (a filler that has listed, filled or missed a field, or reported a section). */
function hasProgress(snapshot: EngineSnapshot): boolean {
  return snapshot.fields.length > 0 || snapshot.filled.length > 0 || snapshot.missing.length > 0
    || snapshot.sections.length > 0;
}

/** 2026-12-10 (iCIMS FX4): whether a frame's address is an iCIMS application page (its gate, a step: url.ts, page
 *  'application'), which the extension's content script runs itself (its steps filled by the engine: engine/attach,
 *  engine/fill): never one of the engine's own runs, whose iCIMS filler would rest it at review with no Next pressed. */
export function contentRunsFrame(url: string): boolean {
  try {
    const ref = applicationOf(new URL(url));
    return ref !== null && ref.platform === 'icims' && ref.page === 'application';
  } catch {
    return false;
  }
}

/** 2026-12-10 (FIX-1, the privacy review's finding 6): whether an engine-own run's plans send no pay context to
 *  TailorIT's AI: what run/begin read of its posting's AI policy (its posting page, TailorIT's stored copy) knows
 *  nothing, or says it forbids AI while the person fills such postings from the profile only (llm.whenForbidden). The
 *  engine's own run reads no posting text itself, so no content run's policy decision stands behind it. */
export function enginePayWithheld(policy: { postingPage: 'hit' | 'clear' | 'unseen';
  storedCopy: 'hit' | 'clear' | 'unavailable' }, whenForbidden: AiForbiddenMode): boolean {
  const known = policy.postingPage !== 'unseen' || policy.storedCopy !== 'unavailable';
  const forbids = policy.postingPage === 'hit' || policy.storedCopy === 'hit';
  return !known || (forbids && whenForbidden !== 'use-ai');
}

/** 2026-12-10 (the lead, closing the privacy review's note on finding 6): whether an engine-own run fills from the
 *  profile only, asking TailorIT's AI nothing, as a content run does on such a posting (src/core/plan/frame.ts aiOff):
 *  what run/begin read of its posting says it forbids AI, and the person fills such postings from the profile only
 *  (llm.whenForbidden). A policy that was not read leaves the AI's answers as they were (only pay is withheld then:
 *  enginePayWithheld). */
export function engineNoAi(policy: { postingPage: 'hit' | 'clear' | 'unseen';
  storedCopy: 'hit' | 'clear' | 'unavailable' }, whenForbidden: AiForbiddenMode): boolean {
  return (policy.postingPage === 'hit' || policy.storedCopy === 'hit') && whenForbidden !== 'use-ai';
}

/** 2026-12-10 (the audit's S3-02; the audit's review, B-12): whether an engine-own run may go on by itself in a frame
 *  (its filler's own fill of the next page taken on as the person's run, the next document given the driver): After
 *  page turn is Auto there, the tab's newest run is no dry run, and no Submit was pressed in the tab within
 *  SUBMIT_ARM_MS, as a page turn's fill goes on only then (docs/SPEC-AMENDMENTS.md D11). */
export function engineMayGoOn(state: { afterPageTurn: string; dryRun: boolean; submitArmed: boolean }): boolean {
  return state.afterPageTurn === 'auto' && !state.dryRun && !state.submitArmed;
}

/** The application key of a frame's address: the adapters' own where they parse it, else the address's platform (or
 *  `site`) and a hash of its origin and path. */
export function engineApplicationKey(url: string): string {
  try {
    const address = new URL(url);
    const parsed = applicationOf(address)?.applicationKey;
    if (parsed !== undefined) return parsed;
    return `${platformOfUrl(url) ?? 'site'}:${sha256Hex(`${address.origin}${address.pathname}`).slice(0, 16)}`;
  } catch {
    return `site:${sha256Hex(url).slice(0, 16)}`;
  }
}

/** How a step's driver ended, as engine/poll says it. */
function stepStateOf(event: { event: 'done'; done: EngineDone } | { event: 'gone' }): EngineStepRead['state'] {
  if (event.event === 'gone') return 'gone';
  switch (event.done.outcome) {
    case 'done':
      return 'done';
    case 'cancelled':
      return 'stopped';
    // 2026-12-10 (wave 2, workday FX1): the filler's own check ended it; the run follows the step, never stops.
    case 'moved':
      return 'moved';
    default:
      return 'failed';
  }
}

export function createEngineService(deps: EngineServiceDeps): EngineService {
  const entries = new Map<string, RunEntry>();
  const stepEnds = new Map<string, StepEnd>();
  /** 2026-12-10 (the audit's S3-02): by frame, the engine-own run's end its filler's next page may go on from. */
  const lingers = new Map<string, Linger>();
  /** By tab, how often the person stopped the engine there (cancel): what was asked before a stop never goes on. */
  const stops = new Map<number, number>();
  const stopsOf = (tabId: number) => stops.get(tabId) ?? 0;
  /** 2026-12-10 (the audit's review, B-2): by tab, the presses being begun now (the panel's Autofill, the queue's) and
   *  how many began: no fill a filler begins itself is adopted beside one. */
  const pressing = new Map<number, number>();
  const presses = new Map<number, number>();
  const pressesOf = (tabId: number) => presses.get(tabId) ?? 0;
  /** 2026-12-10 (the audit's review, B-2, B-3): by frame, a self-start's begin while it goes on, which a press's begin
   *  and a content run's wait for there (run/begin's record of a frame replaces every other of it). */
  const selfBegins = new Map<string, Promise<void>>();
  /** 2026-12-10 (the audit's review, B-3): by frame, the document TailorIT's own content run holds. */
  const contentHeld = new Map<string, string | undefined>();
  const keyOf = (tabId: number, frameId: number) => `${tabId}:${frameId}`;
  const clientSearch = createClientSearch(deps.now, deps.newId);

  function entryOf(from: EngineFrom): RunEntry | null {
    const entry = entries.get(keyOf(from.tabId, from.frameId));
    return entry !== undefined && entry.from.documentId === from.documentId ? entry : null;
  }

  /** 2026-12-15: by a fill's answers, the profile its run read as it began, whose skills and role descriptions are
   *  never filled: those are its resume's as it is at each answer (resumeNow). 2026-12-16 (review): with the resume
   *  and the facts the run's profile was last built from (followResume). */
  const ownProfiles = new WeakMap<AnswerRun, { own: Profile; resumeId: string | null; facts: ResumeFacts | null }>();

  /** 2026-12-15: the resume the run chose now (resume-choice.ts: a Change of the tab's followed) and its facts (none
   *  where it chose none, or they cannot be read). */
  async function resumeNow(runId: string, url: string):
    Promise<{ resume: ResumeChoice | null; facts: ResumeFacts | null }> {
    const resume = await deps.chooseResume(runId, url).catch(() => null);
    const facts = resume === null || deps.resumeFacts === undefined ? null
      : await deps.resumeFacts(runId, resume.id).catch(() => null);
    return { resume, facts };
  }

  /** 2026-12-16 (docs/SPEC-AMENDMENTS.md §64): the person's Advanced settings for a platform (when the skills box and
   *  each job's description are filled), null for a platform with none, or where the worker gave none. */
  async function choicesOf(platform: Platform): Promise<PlatformFillChoices | null> {
    if (deps.fillChoices === undefined || advancedFillPlatform(platform) === null) return null;
    return deps.fillChoices(platform).catch(() => null);
  }

  /** 2026-12-16 (review): the run's profile with the skills and role descriptions of its resume as it is now
   *  (resumeNow), built again where that resume, or what was read of it, is not the one it was last built from (a
   *  Change mid-run; facts read since a read that failed). Asked as each getGptResults begins, and again once its
   *  planner answered (answerer.ts AnswererDeps.profileNow), so a Change during the wait for TailorIT's AI reaches
   *  profile_data and the entry parts the planner left too: before, they kept the resume the request began with. */
  async function followResume(run: AnswerRun): Promise<Profile> {
    const built = ownProfiles.get(run);
    if (built === undefined) return run.profile;
    const { resume, facts } = await resumeNow(run.runId, run.from.url);
    const resumeId = resume?.id ?? null;
    if (resumeId !== built.resumeId || facts !== built.facts) {
      run.profile = runProfileOf(built.own, facts);
      built.resumeId = resumeId;
      built.facts = facts;
    }
    return run.profile;
  }

  /** 2026-12-15: the frame's own run, else its tab's (its top frame's first, else the lowest frame's); null: none. */
  function runOfTab(from: EngineFrom): RunEntry | null {
    const own = entryOf(from);
    if (own !== null) return own;
    let found: RunEntry | null = null;
    for (const entry of entries.values()) {
      if (entry.from.tabId === from.tabId && (found === null || entry.from.frameId < found.from.frameId)) found = entry;
    }
    return found;
  }

  function put(entry: RunEntry, status: 'fill-step' | 'review' | 'stopped'): void {
    let report: FrameReport;
    try {
      report = engineReport({ runId: entry.info.answer.runId, frameId: entry.from.frameId, platform: entry.platform,
        snapshot: entry.snapshot, status, now: deps.now(), passes: Math.max(1, entry.info.answer.passes) });
    } catch {
      return;
    }
    void deps.putReport({ v: 1, type: status === 'fill-step' ? 'report/live' : 'report/put', runId: entry.info.answer.runId,
      report }, entry.from).catch(() => undefined);
  }

  function liveSoon(entry: RunEntry): void {
    const wait = entry.lastLive + LIVE_REPORT_MS - deps.now();
    if (wait <= 0) {
      entry.lastLive = deps.now();
      put(entry, 'fill-step');
      return;
    }
    if (entry.pendingLive !== null) return;
    entry.pendingLive = deps.timers.after(wait, () => {
      entry.pendingLive = null;
      if (entries.get(keyOf(entry.from.tabId, entry.from.frameId)) !== entry) return;
      entry.lastLive = deps.now();
      put(entry, 'fill-step');
    });
  }

  function onRun(from: EngineFrom, runId: string, event: EngineRunEvent): void {
    const entry = entryOf(from);
    if (entry === null || entry.info.answer.runId !== runId) return;
    if (event.event === 'started') {
      // 2026-12-10 (the audit's S3-02): an adopted fill is the panel's once its driver runs it.
      if (entry.self && !entry.started) {
        entry.started = true;
        put(entry, 'fill-step');
      }
      return;
    }
    if (event.event === 'progress') {
      entry.snapshot = event.snapshot;
      liveSoon(entry);
      return;
    }
    entry.pendingLive?.();
    entry.pendingLive = null;
    entries.delete(keyOf(from.tabId, from.frameId));
    if (event.event === 'done') entry.snapshot = event.done.snapshot.fields.length > 0
      || event.done.snapshot.filled.length > 0 ? event.done.snapshot : entry.snapshot;
    const stopped = event.event === 'gone' || event.done.outcome === 'cancelled';
    log('engine.run-ended', { stopped, failed: event.event === 'done' && event.done.outcome === 'failed',
      moved: event.event === 'done' && event.done.outcome === 'moved' });
    if (entry.step) {
      endStep(entry, stepStateOf(event));
      return;
    }
    // 2026-12-10 (the audit's S3-02): the filler's own fill of its next page may go on as the person's run a while.
    if (event.event === 'done' && LINGERING_OUTCOMES.has(event.done.outcome)) void linger(entry).catch(() => undefined);
    if (entry.self && !entry.started) return;
    put(entry, stopped ? 'stopped' : 'review');
  }

  /** 2026-12-10 (the audit's S3-02): after an engine-own run's end in a frame, while it may go on (mayGoOn) and with no
   *  stop of the person's meanwhile, its filler's own fill of the next page (in this document, or the same site's next
   *  one in the tab's top frame: pageLoaded) is taken on as the person's run until ENGINE_LINGER_MS has passed. */
  async function linger(entry: RunEntry): Promise<void> {
    const { tabId, frameId, documentId } = entry.from;
    const key = keyOf(tabId, frameId);
    // 2026-12-10 (the audit's review, B-7): a stop of the person's since the run began, its end heard after it; (B-3) a
    // frame TailorIT's own content run took.
    if (documentId === undefined || stopsOf(tabId) !== entry.stops || contentHeld.get(key) === documentId) return;
    // 2026-12-10 (the audit's review, B-4): what the run carries on with, read as it ends (its memo goes with its
    // record).
    const memo = deps.runs.memo(entry.info.answer.runId);
    const carried: Carried = { applicationKey: entry.applicationKey, noAi: entry.info.answer.noAi === true,
      payWithheld: memo.payWithheld === true, lookup: memo.lookup, generation: deps.generation?.() ?? null };
    if (deps.mayGoOn === undefined
      || !(await deps.mayGoOn(entry.from, entry.applicationKey).catch(() => false))) return;
    if (stopsOf(tabId) !== entry.stops || contentHeld.get(key) === documentId) return;
    const origin = originOf(entry.from.url);
    const held = lingers.get(key);
    const earlier = held !== undefined && held.origin === origin && held.site === entry.site
      ? held.documents.filter((id) => id !== documentId) : [];
    lingers.set(key, { site: entry.site, origin, until: deps.now() + ENGINE_LINGER_MS,
      documents: [...earlier, documentId].slice(-MAX_LINGER_DOCUMENTS), carried, continues: entry.continues });
  }

  /** The frame's linger while it holds (an expired one goes). */
  function lingerOf(tabId: number, frameId: number): Linger | null {
    const key = keyOf(tabId, frameId);
    const held = lingers.get(key);
    if (held === undefined) return null;
    if (deps.now() > held.until) {
      lingers.delete(key);
      return null;
    }
    // 2026-12-10 (the audit's review, B-4): a lookup read with another token is not kept (runs.ts dropTokenData).
    if (held.carried.generation !== (deps.generation?.() ?? null)) held.carried.lookup = undefined;
    return held;
  }

  /** 2026-12-10 (the audit's S3-02): the person's Stop or Cancel on the tab (or the agent letting it go): nothing the
   *  engine's runs there began goes on by itself. */
  function stopLingering(tabId: number): void {
    stops.set(tabId, stopsOf(tabId) + 1);
    for (const key of [...lingers.keys()]) if (key.startsWith(`${tabId}:`)) lingers.delete(key);
  }

  /** 2026-12-10 (the audit's S3-02): a fill a frame's filler began itself while its driver ran none (bridge.ts
   *  `self-start`). Taken on as the person's run only within the frame's linger, in a document it holds, on its site,
   *  while the tab may go on (mayGoOn), never on a frame a content run fills (an iCIMS application's), never past a stop:
   *  a run is begun for it as the panel's press begins one, and its answers, files and reports are that run's. Null
   *  otherwise: 2026-12-10 (the audit's review, B-1), the fill does not run at all (the driver drops it). */
  async function selfStart(from: EngineFrom, probe: EngineProbe): Promise<EngineRunStart | null> {
    const { tabId, frameId, documentId } = from;
    const key = keyOf(tabId, frameId);
    const held = lingerOf(tabId, frameId);
    const url = probe.url || from.url;
    const refuse = () => {
      log('engine.self-start-refused');
      return null;
    };
    // 2026-12-10 (the audit's review, B-2, B-3): never beside a press being begun on the tab, a run of the frame,
    // another self-start's begin there, or TailorIT's own content run in the document.
    if (held === null || documentId === undefined || !held.documents.includes(documentId)
      || probe.site !== held.site || !probe.fills || originOf(url) !== held.origin || entries.has(key)
      || contentRunsFrame(url) || (pressing.get(tabId) ?? 0) > 0 || selfBegins.has(key)
      || contentHeld.get(key) === documentId) return refuse();
    const stopped = stopsOf(tabId);
    const pressed = pressesOf(tabId);
    // A stop, a press, a run or a content run in the frame since, or the linger gone: the person's (or TailorIT's own
    // run's) wins, and the fill is declined.
    const overtaken = () => stopsOf(tabId) !== stopped || pressesOf(tabId) !== pressed || entries.has(key)
      || lingers.get(key) !== held || contentHeld.get(key) === documentId;
    const ref: FrameRef & { url: string } = { tabId, frameId, documentId, url };
    // 2026-12-10 (the audit's review, B-4): the application the run it continues was begun for, and what it carries.
    const { carried } = held;
    let ended: () => void = () => undefined;
    selfBegins.set(key, new Promise<void>((resolve) => {
      ended = resolve;
    }));
    try {
      if (deps.mayGoOn === undefined || !(await deps.mayGoOn(ref, carried.applicationKey).catch(() => false))
        || overtaken()) return refuse();
      // 2026-12-10 (the audit's B-9): on the tab's budget for adopted fills, not the person's presses'.
      const begun = await deps.begin(ref, carried.applicationKey, { adopted: true });
      if (!begun.ok || overtaken()) return refuse();
      const memo = deps.runs.memo(begun.data.runId);
      if (begun.data.payWithheld === true || carried.payWithheld) memo.payWithheld = true;
      // The job the run it continues named (chosen in the panel, or its lookup's), unless the person chose one for the
      // application since; within the token it was read with.
      if (carried.lookup?.job != null && memo.lookup?.job?.matchedBy !== 'chosen'
        && carried.generation === (deps.generation?.() ?? null)) {
        memo.lookup = carried.lookup;
        // 2026-12-10 (the audit's review, B-4's follow-up): and the run record's job id, which a Submit heard after the
        // worker was stopped is attributed by (runs.ts noteAttached, M6), as the memo's lookup is while it runs.
        await deps.runs.noteAttached?.(begun.data.runId, { jobId: carried.lookup.job.id }).catch(() => undefined);
      }
      const opened = await openEntry({ ...from, url }, begun.data.runId, { step: false, self: true,
        noAi: begun.data.noAi === true || carried.noAi, applicationKey: carried.applicationKey, site: probe.site,
        stops: stopped, continues: probe.continues === true, commit: () => !overtaken() });
      if (opened === null) return refuse();
      log('engine.self-started', { top: frameId === 0 });
      return opened.start;
    } finally {
      selfBegins.delete(key);
      ended();
    }
  }

  /** 2026-12-10 (the audit's review, B-3): TailorIT's own content run holds the frame's document (its run/begin, its
   *  engine/attach, its steps): the frame's linger goes, and no fill its filler begins itself is adopted there.
   *  2026-12-10 (the audit's B-3, the other order): a fill its filler began itself that was adopted already in that
   *  document stops there (its driver told to cancel it), and the frame is no longer the engine's: the panel's Cancel
   *  then reaches the content run in it (panel.ts cancel sends run/cancel to every frame the engine does not own), and
   *  nothing more of the adopted run is answered or reported (run/begin's record of the frame replaces its record). */
  function holdForContent(from: FrameRef): void {
    const key = keyOf(from.tabId, from.frameId);
    contentHeld.set(key, from.documentId);
    lingers.delete(key);
    const adopted = entries.get(key);
    if (adopted === undefined || adopted.step || !adopted.self || from.documentId === undefined
      || adopted.from.documentId !== from.documentId) return;
    entries.delete(key);
    adopted.pendingLive?.();
    adopted.pendingLive = null;
    bridge.stop(from.tabId, from.frameId, adopted.info.answer.runId);
    log('engine.run-ended', { stopped: true, failed: false, moved: false });
  }

  /** Keeps a step's end for its run's engine/poll (the oldest go first, and every one after STEP_END_KEEP_MS). */
  function endStep(entry: RunEntry, state: EngineStepRead['state']): void {
    const now = deps.now();
    for (const [runId, end] of stepEnds) if (now - end.at > STEP_END_KEEP_MS) stepEnds.delete(runId);
    while (stepEnds.size >= MAX_STEP_ENDS) {
      const oldest = stepEnds.keys().next().value;
      if (oldest === undefined) break;
      stepEnds.delete(oldest);
    }
    const guessed = entry.info.answer.guessed ?? new Map<string, boolean>();
    const read: EngineStepRead = { state,
      ...(guessed.size > 0 ? { guesses: [...guessed.keys()] } : {}),
      ...([...guessed.values()].some(Boolean) ? { legalGuess: true as const } : {}),
      ...(hasProgress(entry.snapshot) ? { progress: entry.snapshot } : {}) };
    stepEnds.set(entry.info.answer.runId, { read, tabId: entry.from.tabId, frameId: entry.from.frameId, at: now });
  }

  const bridge = createEngineBridge({
    scripting: deps.scripting,
    session: deps.session,
    timers: deps.timers,
    answer: (name, body, from) => answer(name, body, from),
    onRun,
    onSelfStart: (from, probe) => selfStart(from, probe),
  });

  const answer = createEngineHandlers({
    ...(deps.reference === undefined ? {} : { reference: deps.reference }),
    profiles: deps.profiles,
    server: deps.server,
    letters: deps.letters,
    countryName: deps.countryName,
    search: deps.search,
    ...(deps.pageSearch === undefined ? {} : { pageSearch: deps.pageSearch }),
    clientSearch,
    ...(deps.registrationEmail === undefined ? {} : { registrationEmail: deps.registrationEmail }),
    runOf: (from) => entryOf(from)?.info ?? null,
    // 2026-12-15: a frame with no run of its own fills its tab's run's resume facts; with none on the tab, none.
    factsOf: async (from) => {
      const entry = runOfTab(from);
      return entry === null ? null : (await resumeNow(entry.info.answer.runId, entry.from.url)).facts;
    },
    // 2026-12-16 (docs/SPEC-AMENDMENTS.md §64): the person's Advanced settings for the frame's platform.
    fillChoicesOf: (from) => choicesOf(platformOfUrl(from.url) ?? 'site'),
    answerRules: async (run: AnswerRun, rules) => {
      // 2026-12-15: the skills and role descriptions of the run's resume as it is now (a Change mid-run followed).
      // 2026-12-16 (review): and as it is once the planner answered (profileNow): a Change during the wait.
      await followResume(run);
      // 2026-12-16 (§64): and the person's Advanced settings for its platform, as they are now.
      const fillChoices = await choicesOf(run.platform);
      return answerRules({ planner: deps.planner, countryName: deps.countryName, timers: deps.timers, now: deps.now,
        profileNow: () => followResume(run), fillChoices }, run, rules);
    },
  });

  async function startFrame(frame: EngineFrom & { site: string | null; continues?: boolean }): Promise<boolean> {
    const from: FrameRef & { url: string } = { tabId: frame.tabId, frameId: frame.frameId, documentId: frame.documentId,
      url: frame.url };
    // 2026-12-10 (the audit's review, B-2): a self-start's begin still going on in the frame ends first: it sees this
    // press and is declined, and its run/begin's record of the frame never replaces this one's. A run it began before
    // the press is left to fill the frame.
    const key = keyOf(frame.tabId, frame.frameId);
    await selfBegins.get(key);
    if (entries.has(key)) return false;
    // 2026-12-10 (the audit's review, B-7): the stops its linger checks, as the run begins.
    const stops = stopsOf(frame.tabId);
    const applicationKey = engineApplicationKey(frame.url);
    const begun = await deps.begin(from, applicationKey);
    if (!begun.ok) {
      log('engine.run-refused');
      return false;
    }
    // 2026-12-10 (FIX-1, the privacy review's finding 6): an engine-own run reads no posting text of its own (no content
    // run's policy decision stands behind it): unless run/begin's read of the posting says the AI may answer, no pay
    // context goes to TailorIT's AI in its plans.
    if (begun.data.payWithheld === true) deps.runs.memo(begun.data.runId).payWithheld = true;
    // 2026-12-10 (the lead): and on a posting that forbids AI while the person fills such postings from the profile only,
    // nothing at all is asked of the AI (engineNoAi), as a content run's plans do there.
    return startRun(frame, begun.data.runId, { step: false, noAi: begun.data.noAi === true, applicationKey,
      site: frame.site, stops, continues: frame.continues === true });
  }

  /** Starts a frame's driver under `runId` (a run the panel's press began, or a content run's step: `stepKey`, the
   *  step's signature where the run named it). */
  async function startRun(frame: EngineFrom, runId: string,
    mode: { step: boolean; noAi: boolean; applicationKey: string; stepKey?: string; site?: string | null; stops: number;
      continues?: boolean }): Promise<boolean> {
    const opened = await openEntry(frame, runId, mode);
    if (opened === null) return false;
    const started = bridge.start(frame, opened.start);
    if (!started) {
      entries.delete(keyOf(frame.tabId, frame.frameId));
      return false;
    }
    log('engine.run-started', { top: frame.frameId === 0 });
    put(opened.entry, 'fill-step');
    return true;
  }

  /** The frame's entry under `runId` (held from now on: its answers, files and reports are that run's), and what its
   *  driver's run starts with; null where the profile cannot be read. 2026-12-10 (the audit's S3-02): `self`, a fill
   *  its filler began itself, adopted. 2026-12-10 (the audit's review, B-2): `commit`, asked last, right before the
   *  entry is held: false, and none is (a press overtook the adoption). */
  async function openEntry(frame: EngineFrom, runId: string, mode: { step: boolean; noAi: boolean; applicationKey: string;
    stepKey?: string; site?: string | null; self?: boolean; stops: number; continues?: boolean;
    commit?: () => boolean }): Promise<{ entry: RunEntry; start: EngineRunStart } | null> {
    const from: FrameRef & { url: string } = { tabId: frame.tabId, frameId: frame.frameId, documentId: frame.documentId,
      url: frame.url };
    const loaded = await deps.profiles.get();
    if (!loaded.ok) {
      log('engine.run-refused');
      return null;
    }
    const memo = deps.runs.memo(runId);
    const job = memo.lookup?.job ?? null;
    // 2026-12-07: each role's summary from the resume the run chose for its job. 2026-12-15: and its skills, never the
    // profile's (runProfileOf).
    const { resume, facts } = await resumeNow(runId, frame.url);
    const resumeId = resume?.id ?? null;
    // 2026-12-15: "Apply without resume" for the tab's application, as a content run's plans read it (planner.ts): no
    // file attached and the uploads off; the skills and descriptions are still the chosen resume's, and so is the
    // letter.
    const without = deps.withoutResume?.(frame.tabId, mode.applicationKey) === true;
    const attached = without ? null : resume;
    const platform: Platform = platformOfUrl(frame.url) ?? 'site';
    const entry: RunEntry = {
      info: {
        answer: { runId, from, platform, profile: runProfileOf(loaded.value.profile, facts), passes: 0,
          ...(mode.noAi ? { noAi: true } : {}), ...(mode.step ? { guessed: new Map<string, boolean>() } : {}) },
        jobId: job?.id ?? null,
        resumeId,
        ...(without ? { withoutResume: true as const } : {}),
        company: job?.companyName ?? '',
        jobTitle: job?.title ?? '',
        jobText: job?.postingText ?? '',
      },
      from,
      platform,
      snapshot: EMPTY,
      lastLive: 0,
      pendingLive: null,
      step: mode.step,
      stepKey: mode.stepKey ?? null,
      site: mode.site ?? null,
      self: mode.self === true,
      started: false,
      applicationKey: mode.applicationKey,
      stops: mode.stops,
      continues: mode.continues === true,
    };
    // 2026-12-10 (password FX1, iCIMS FX4): the job site's email, the reference's registration email (its iCIMS gate's,
    // its account steps'): the Sign-up Information email, else the profile's; never a password.
    const signup = deps.registrationEmail === undefined ? null : await deps.registrationEmail().catch(() => '');
    if (mode.commit !== undefined && !mode.commit()) return null;
    entries.set(keyOf(frame.tabId, frame.frameId), entry);
    ownProfiles.set(entry.info.answer, { own: loaded.value.profile, resumeId, facts });
    const autofillInfo = autofillInfoOf(entry.info.answer.profile, deps.countryName,
      signup === null ? '' : jobSiteEmail(signup, entry.info.answer.profile));
    return { entry, start: {
      runId,
      // The reference's fillers read the resume's fields unguarded (its runs always had one): with none to attach, an
      // empty one, and its uploads off.
      resumeInfo: { id: attached?.id ?? '', resumeId: attached?.id ?? '', useOriginalResume: true,
        resumeName: attached?.fileName ?? '' },
      disableUploadResume: attached === null,
      coverLetter: null,
      ...(job === null ? {} : { jobId: String(job.id) }),
      autofillInfo,
      // 2026-12-08: the application the run fills, so the frame keeps one filler for it as the reference kept one for
      // the page (engine/src/driver/keeper.ts createKeeper).
      applicationKey: mode.applicationKey,
    } };
  }

  /** The step entry of `runId` in the frame, if it fills now. */
  function stepEntry(from: FrameRef, runId: string): RunEntry | null {
    const entry = entries.get(keyOf(from.tabId, from.frameId));
    return entry !== undefined && entry.step && entry.info.answer.runId === runId ? entry : null;
  }

  return {
    accept: (port) => bridge.accept(port),
    async fill(tabId, except) {
      // 2026-12-10 (the audit's review, B-2): the person's press wins: while it is begun no fill a filler begins itself
      // is adopted on the tab, and one being adopted sees it and is declined.
      presses.set(tabId, pressesOf(tabId) + 1);
      pressing.set(tabId, (pressing.get(tabId) ?? 0) + 1);
      try {
        const frames = await bridge.claim(tabId);
        if (frames.length === 0) return null;
        // 2026-12-10 (iCIMS FX4): never an iCIMS application frame (contentRunsFrame), told or not by the panel.
        // 2026-12-10 (the audit's S3-01): nor a top frame whose filler only hands the fill to a claimed subframe
        // (topForwardsToChild): the subframe fills itself (here, or its content run), and the top's run would wait out
        // its handshake's timers.
        const starting = frames.filter((frame) => !frame.probe.running && !entries.has(keyOf(tabId, frame.frameId))
          && except?.has(frame.frameId) !== true && !contentRunsFrame(frame.url) && !topForwardsToChild(frame, frames));
        const results = await Promise.all(starting.map((frame) => startFrame({ ...frame, site: frame.probe.site,
          continues: frame.probe.continues === true })));
        return { owned: frames.map((frame) => frame.frameId), started: results.filter(Boolean).length };
      } finally {
        const left = (pressing.get(tabId) ?? 1) - 1;
        if (left > 0) pressing.set(tabId, left);
        else pressing.delete(tabId);
      }
    },
    async contentRuns(from) {
      holdForContent(from);
      await selfBegins.get(keyOf(from.tabId, from.frameId));
    },
    async attach(from) {
      // 2026-12-10 (the audit's review, B-3): a content run's frame.
      holdForContent(from);
      const frame = await bridge.claimFrame({ tabId: from.tabId, frameId: from.frameId, documentId: from.documentId,
        url: from.url });
      log('engine.attached', { attached: frame !== null });
      return frame !== null;
    },
    cancel: (tabId) => {
      // 2026-12-10 (the audit's S3-02): and nothing goes on by itself after the person's stop.
      stopLingering(tabId);
      return bridge.cancel(tabId);
    },
    skip: (tabId, frameId) => bridge.skip(tabId, frameId),
    owns: (tabId, frameId) => entries.get(keyOf(tabId, frameId))?.step === false,
    stepping: (tabId, frameId) => entries.get(keyOf(tabId, frameId))?.step === true,
    async fillStep(from, runId, options) {
      const held = entries.get(keyOf(from.tabId, from.frameId));
      if (held !== undefined) {
        if (!held.step || held.info.answer.runId !== runId || held.from.documentId !== from.documentId) return 'unsupported';
        // The same step asked again (the run's message sent twice): it fills already.
        if (options.step === undefined || held.stepKey === null || held.stepKey === options.step) return 'started';
        // 2026-12-10 (wave 2, workday FX8): an earlier step's fill of this run, still held (its driver still ending it,
        // after the run gave it up at its cap): told to stop, and the run asks again once it ended; never polled as
        // this step's (it was judged unfilled and remembered so).
        bridge.stop(from.tabId, from.frameId, runId);
        log('engine.step-unsupported', { busy: true });
        return 'busy';
      }
      stepEnds.delete(runId);
      // 2026-12-10 (the audit's review, B-3): a content run's frame.
      holdForContent(from);
      const frame = await bridge.claimFrame({ tabId: from.tabId, frameId: from.frameId, documentId: from.documentId,
        url: from.url });
      if (frame === null || frame.probe.running || entries.has(keyOf(from.tabId, from.frameId))) {
        log('engine.step-unsupported');
        return 'unsupported';
      }
      const started = await startRun(frame, runId, { step: true, noAi: options.noAi, stops: stopsOf(from.tabId),
        applicationKey: options.applicationKey ?? engineApplicationKey(frame.url),
        ...(options.step === undefined ? {} : { stepKey: options.step }) });
      log('engine.step-started', { started });
      return started ? 'started' : 'unsupported';
    },
    pollStep(from, runId, stop) {
      const entry = stepEntry(from, runId);
      if (entry !== null) {
        if (entry.from.documentId !== from.documentId) return { state: 'gone' };
        // A driver that can no longer be told (its port went) has ended: its end is said now.
        if (stop && !bridge.stop(from.tabId, from.frameId, runId)) {
          entries.delete(keyOf(from.tabId, from.frameId));
          entry.pendingLive?.();
          entry.pendingLive = null;
          return { state: 'stopped', ...(hasProgress(entry.snapshot) ? { progress: entry.snapshot } : {}) };
        }
        return { state: 'filling', ...(hasProgress(entry.snapshot) ? { progress: entry.snapshot } : {}) };
      }
      const end = stepEnds.get(runId);
      if (end === undefined || end.tabId !== from.tabId || end.frameId !== from.frameId) return { state: 'gone' };
      stepEnds.delete(runId);
      return end.read;
    },
    async pageLoaded(tabId, incognito) {
      // 2026-12-10 (the audit's review, B-12): never in a private tab, as the other automation at a page's load.
      if (incognito === true) return;
      const held = lingerOf(tabId, 0);
      // 2026-12-10 (the audit's review, B-6): only where the run's filler goes on by itself on a new page (the probe's
      // `continues`: a native questionnaire's saved continuation), so no other site's filler is made on the pages the
      // person browses after it; (B-2) never while a press is begun there.
      if (held === null || !held.continues || (pressing.get(tabId) ?? 0) > 0) return;
      const top = await deps.scripting.topDocument(tabId).catch(() => null);
      // The same site's next page in the tab's top frame: a document the linger does not hold yet, on its origin, that
      // no content run fills and no engine run holds.
      if (top === null || held.documents.includes(top.documentId) || originOf(top.url) !== held.origin
        || contentRunsFrame(top.url) || entries.has(keyOf(tabId, 0))) return;
      const stopped = stopsOf(tabId);
      const from = { tabId, frameId: 0, documentId: top.documentId, url: top.url };
      if (deps.mayGoOn === undefined
        || !(await deps.mayGoOn(from, held.carried.applicationKey).catch(() => false))) return;
      if (stopsOf(tabId) !== stopped || lingerOf(tabId, 0) !== held || held.documents.includes(top.documentId)) return;
      held.documents = [...held.documents, top.documentId].slice(-MAX_LINGER_DOCUMENTS);
      const frame = await bridge.claimFrame(from);
      if (frame === null || frame.probe.site !== held.site || frame.probe.running || frame.probe.continues !== true
        || stopsOf(tabId) !== stopped || (pressing.get(tabId) ?? 0) > 0) {
        held.documents = held.documents.filter((id) => id !== top.documentId);
        return;
      }
      log('engine.page-continued');
      bridge.wake({ tabId, frameId: 0 });
    },
    confirm: (frame, site, armedHref) => bridge.confirm(frame, site, armedHref),
    async forgetTab(tabId) {
      for (const key of [...entries.keys()]) if (key.startsWith(`${tabId}:`)) entries.delete(key);
      for (const [runId, end] of stepEnds) if (end.tabId === tabId) stepEnds.delete(runId);
      for (const key of [...lingers.keys()]) if (key.startsWith(`${tabId}:`)) lingers.delete(key);
      for (const key of [...contentHeld.keys()]) if (key.startsWith(`${tabId}:`)) contentHeld.delete(key);
      stops.delete(tabId);
      presses.delete(tabId);
      await bridge.forgetTab(tabId);
    },
  };
}
