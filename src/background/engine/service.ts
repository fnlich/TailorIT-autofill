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
 */
import { applicationOf } from '../../adapters';
import type { Platform } from '../../core/enums';
import type { AiForbiddenMode } from '../../core/types/settings';
import { withResumeSummaries } from '../../core/profile/resume-summaries';
import { sha256Hex } from '../../core/text/sha256';
import type { Answer } from '../../messaging/envelope';
import type { PortLike, SitesScripting, StorageArea } from '../../platform/types';
import { platformOfUrl } from '../../shared/hosts';
import { log } from '../../shared/log';
import type { FrameReport } from '../../shared/report';
import type { LetterDeps } from '../cover-letters';
import type { ProfileCache } from '../profile-cache';
import type { ResumeChooser } from '../resume-choice';
import type { ResumeRoles } from '../resume-roles';
import type { FrameRef, RunRegistry } from '../runs';
import type { ServerClient } from '../server-client';
import type { Timers } from '../timers';
import { answerRules, type AnswererDeps, type AnswerRun } from './answerer';
import { createEngineBridge, type EngineFrom, type EngineRunEvent } from './bridge';
import { createEngineHandlers, type EngineHandlerDeps, type EngineRunInfo } from './handlers';
import { engineReport } from './report';
import { createClientSearch, type SearchDeps } from './search';
import { autofillInfoOf, jobSiteEmail, type CountryName } from './structured';
import type { EngineDone, EngineSnapshot } from './wire';

/** A live report goes at most this often per frame (the reports' own limit is four a second). */
export const LIVE_REPORT_MS = 750;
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
   *  person fills such postings from the profile only (engineNoAi): the run's plans ask TailorIT's AI nothing. */
  begin(from: FrameRef & { url: string }, applicationKey: string):
    Promise<Answer<{ runId: string; payWithheld?: true; noAi?: true }>>;
  runs: Pick<RunRegistry, 'memo'>;
  profiles: Pick<ProfileCache, 'get'>;
  planner: AnswererDeps['planner'];
  server: Pick<ServerClient, 'resumeFile' | 'coverLetterFile' | 'coverLetterText'>;
  letters: LetterDeps;
  countryName: CountryName;
  /** The resume a run attaches (resume-choice.ts, the one the content script's runs use: the tab's choice, else
   *  TailorIT's suggestion for the posting, else the profile's); null: none. */
  chooseResume: ResumeChooser;
  /** 2026-12-07: the roles of the resume a run attaches, whose summaries the run fills (resume-roles.ts). Absent: the
   *  profile's own summaries. */
  resumeRoles?: ResumeRoles;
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
  const keyOf = (tabId: number, frameId: number) => `${tabId}:${frameId}`;
  const clientSearch = createClientSearch(deps.now, deps.newId);

  function entryOf(from: EngineFrom): RunEntry | null {
    const entry = entries.get(keyOf(from.tabId, from.frameId));
    return entry !== undefined && entry.from.documentId === from.documentId ? entry : null;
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
    if (event.event === 'started') return;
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
    put(entry, stopped ? 'stopped' : 'review');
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
    answerRules: (run: AnswerRun, rules) => answerRules({ planner: deps.planner, countryName: deps.countryName,
      timers: deps.timers, now: deps.now }, run, rules),
  });

  async function startFrame(frame: EngineFrom & { site: string | null }): Promise<boolean> {
    const from: FrameRef & { url: string } = { tabId: frame.tabId, frameId: frame.frameId, documentId: frame.documentId,
      url: frame.url };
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
    return startRun(frame, begun.data.runId, { step: false, noAi: begun.data.noAi === true, applicationKey });
  }

  /** Starts a frame's driver under `runId` (a run the panel's press began, or a content run's step: `stepKey`, the
   *  step's signature where the run named it). */
  async function startRun(frame: EngineFrom, runId: string,
    mode: { step: boolean; noAi: boolean; applicationKey: string; stepKey?: string }): Promise<boolean> {
    const from: FrameRef & { url: string } = { tabId: frame.tabId, frameId: frame.frameId, documentId: frame.documentId,
      url: frame.url };
    const loaded = await deps.profiles.get();
    if (!loaded.ok) {
      log('engine.run-refused');
      return false;
    }
    const memo = deps.runs.memo(runId);
    const job = memo.lookup?.job ?? null;
    const resume = await deps.chooseResume(runId, frame.url).catch(() => null);
    const resumeId = resume?.id ?? null;
    // 2026-12-07: each role's summary from the resume the run attaches for its job.
    const roles = resumeId === null || deps.resumeRoles === undefined ? []
      : await deps.resumeRoles(runId, resumeId).catch(() => []);
    const platform: Platform = platformOfUrl(frame.url) ?? 'site';
    const entry: RunEntry = {
      info: {
        answer: { runId, from, platform, profile: withResumeSummaries(loaded.value.profile, roles), passes: 0,
          ...(mode.noAi ? { noAi: true } : {}), ...(mode.step ? { guessed: new Map<string, boolean>() } : {}) },
        jobId: job?.id ?? null,
        resumeId,
        roles,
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
    };
    // 2026-12-10 (password FX1, iCIMS FX4): the job site's email, the reference's registration email (its iCIMS gate's,
    // its account steps'): the Sign-up Information email, else the profile's; never a password.
    const signup = deps.registrationEmail === undefined ? null : await deps.registrationEmail().catch(() => '');
    entries.set(keyOf(frame.tabId, frame.frameId), entry);
    const autofillInfo = autofillInfoOf(entry.info.answer.profile, deps.countryName,
      signup === null ? '' : jobSiteEmail(signup, entry.info.answer.profile));
    const started = bridge.start(frame, {
      runId,
      // The reference's fillers read the resume's fields unguarded (its runs always had one): with none to attach, an
      // empty one, and its uploads off.
      resumeInfo: { id: resumeId ?? '', resumeId: resumeId ?? '', useOriginalResume: true,
        resumeName: resume?.fileName ?? '' },
      disableUploadResume: resumeId === null,
      coverLetter: null,
      ...(job === null ? {} : { jobId: String(job.id) }),
      autofillInfo,
      // 2026-12-08: the application the run fills, so the frame keeps one filler for it as the reference kept one for
      // the page (engine/src/driver/keeper.ts createKeeper).
      applicationKey: mode.applicationKey,
    });
    if (!started) {
      entries.delete(keyOf(frame.tabId, frame.frameId));
      return false;
    }
    log('engine.run-started', { top: frame.frameId === 0 });
    put(entry, 'fill-step');
    return true;
  }

  /** The step entry of `runId` in the frame, if it fills now. */
  function stepEntry(from: FrameRef, runId: string): RunEntry | null {
    const entry = entries.get(keyOf(from.tabId, from.frameId));
    return entry !== undefined && entry.step && entry.info.answer.runId === runId ? entry : null;
  }

  return {
    accept: (port) => bridge.accept(port),
    async fill(tabId, except) {
      const frames = await bridge.claim(tabId);
      if (frames.length === 0) return null;
      // 2026-12-10 (iCIMS FX4): never an iCIMS application frame (contentRunsFrame), told or not by the panel.
      const starting = frames.filter((frame) => !frame.probe.running && !entries.has(keyOf(tabId, frame.frameId))
        && except?.has(frame.frameId) !== true && !contentRunsFrame(frame.url));
      const results = await Promise.all(starting.map((frame) => startFrame({ ...frame, site: frame.probe.site })));
      return { owned: frames.map((frame) => frame.frameId), started: results.filter(Boolean).length };
    },
    async attach(from) {
      const frame = await bridge.claimFrame({ tabId: from.tabId, frameId: from.frameId, documentId: from.documentId,
        url: from.url });
      log('engine.attached', { attached: frame !== null });
      return frame !== null;
    },
    cancel: (tabId) => bridge.cancel(tabId),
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
      const frame = await bridge.claimFrame({ tabId: from.tabId, frameId: from.frameId, documentId: from.documentId,
        url: from.url });
      if (frame === null || frame.probe.running || entries.has(keyOf(from.tabId, from.frameId))) {
        log('engine.step-unsupported');
        return 'unsupported';
      }
      const started = await startRun(frame, runId, { step: true, noAi: options.noAi,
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
    async forgetTab(tabId) {
      for (const key of [...entries.keys()]) if (key.startsWith(`${tabId}:`)) entries.delete(key);
      for (const [runId, end] of stepEnds) if (end.tabId === tabId) stepEnds.delete(runId);
      await bridge.forgetTab(tabId);
    },
  };
}
