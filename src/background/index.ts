/*
 * The service worker: the one place that holds the token, the profile and the vocabularies, plans each frame's writes
 * and talks to TailorIT. Every listener is registered synchronously before any await, so the event that woke the
 * worker is delivered. Content messages wait for the storage access level (storage.local closed to content scripts)
 * before they are handled, except panel/open, which must reach sidePanel.open before anything is awaited.
 *
 * The core comes in as one injected set (core.ts): this file passes the real functions, the tests pass fakes.
 */
import { persistableCanaries } from '../core/guard/canary';
import { policyHits } from '../core/guard/policy';
import { planFrame } from '../core/plan/frame';
import { attachResume, canonicalizeProfile } from '../core/profile/canonicalize';
import type { RunState } from '../core/types/run';
import { advancedFillPlatform } from '../core/types/settings';
import { ok, refuse } from '../messaging/envelope';
import { type ContentMessage } from '../messaging/schemas';
import { ExternalMessageSchema } from '../messaging/page-schemas';
import { createWorkerPlatform } from '../platform/chrome';
import type { PortLike, WorkerPlatform } from '../platform/types';
import { engineHrRefused } from '../shared/hosts'; // 2026-12-10 (S6-02)
import { log } from '../shared/log';
import { AGENT_ALARM, companyQueueAddressOf, createAgent, identityHostOf, type Agent } from './agent';
import { createQueueRunner, QUEUE_ALARM, type QueueRunner } from './queue-runner'; // v1.5 QX
import { closeTabOnSubmit, setCloseTabOnSubmit } from './close-tab'; // v2.0 P9
// v3.0 X1-EXT (autofill API 9): the closed check, its reports and their setting.
import { CLOSED_PROBE_LIMIT, createClosedChecks, type ClosedChecks, type ClosedFinding } from './closed-check';
import { CLOSED_ALARM, createClosedReports, isoOf, type ClosedReports, type ClosedRunHooks } from './closed-reports';
import { reportClosedAutomatically, setReportClosedAutomatically } from './report-closed-setting';
import { AUTO_ADD_ALARM, AUTO_ADD_LIMIT, createAutoAdd, type AutoAdd } from './auto-add'; // v3.9.1 (TailorIT's v391 AUTO)
import { boardPostingAddress } from '../adapters/site/board-posting'; // v3.9.2 (X-add)
import { addNewJobsAutomatically, setAddNewJobsAutomatically } from './auto-add-setting'; // v3.9.1
import { createAuth, createTokenKeeper } from './auth';
import { toBase64Url } from './bytes';
import { createAiTasks } from './ai-tasks';
import { createAiNotices } from './ai-notice'; // v2.0 fix wave (REQ-1)
import { ASK_LIMIT, createAsk } from './ask';
import { checkLetter, createPanelLetters, LETTER_LIMIT } from './cover-letters';
import { createAnswerHandlers } from './row-actions';
import type { CoreFunctions } from './core';
import {
  agentFramesOf, cardFrameOf, chainOf, checkedTailoritAddress, claimFrameOf, createFrameSweep, forgetFrames, forgetTab as forgetTabFrames,
  frameEntry, framesOfTab, frameTarget, navOf, ownPostingOfPage, registerFrame, setWall, wallFrameOf, type FrameChain,
  type FrameEntry,
} from './frames';
import { createChains } from './chain';
import { chainPageOf } from '../adapters/chain'; // jr7 CHAIN-7 (PC7-03)
import { createJobCards, JOB_RELAY_LIMIT, lookupAddressOf, LOOKUP_ON_LOAD_LIMIT, privateTabProbe, type JobCards,
} from './job-cards';
import { createLauncherStore, LAUNCHER_LIMIT } from './launcher';
import { createLearnedListStore, LEARNED_LISTS_LIMIT } from './learned-lists';
import { storedListsOf } from './stored-lists';
import { createKeyedQueue, createRateLimit } from './locks';
import { createAcceptBook, createMatchCache } from './match-cache';
import { createPanelHandlers, openSidePanel } from './panel';
import { createPlanner } from './planner';
import { createPolicyBook, POLICY_HIT_LIMIT } from './policy';
import { createProfileCache, type ProfileCache } from './profile-cache';
import { createProfileEditor, PROFILE_EDIT_LIMIT } from './profile-editor';
import { createTemplatePictures } from './template-pictures'; // 2026-12-06
import { createSiteRequests, SITE_REQUEST_LIMIT } from './site-requests';
import { createDocumentAdd, createPageJobs, PAGE_JOB_LIMIT } from './page-jobs'; // 2026-12-06; 2026-12-10
import {
  confirmationAfterOf, CONFIRMATION_PAGE_MS, createSubmissions, SUBMIT_ARM_MS, SUBMIT_ARM_PREFIX, SUBMIT_MESSAGE_LIMIT,
  type Submissions,
} from './submissions';
// v1.3 B
import { categoryOfSpec } from './submitted-forms';
import { createKnownForms, type KnownForms } from './known-forms';
import { createReports, PANEL_SHOWN_LIMIT, REPORT_PUT_LIMIT, type Reports } from './reports';
import { createTailoring, editorUrlOf, OPEN_DOCUMENT_LIMIT, TAILOR_LIMIT, type Tailoring } from './tailor'; // v1.4 F
import { createDocumentDialogs } from './document-dialog'; // v1.5 X
import { fillsFromProfileOnly, latestReport, saysNoAi } from '../shared/report';
import { SIGNUP_SECTION } from '../shared/sidebar';
import { TUTORIAL_PAGE } from '../shared/tutorial'; // 2026-12-07 (§32)
import { createResumeChooser } from './resume-choice';
import { createResumeFacts, runProfilesOf } from './resume-roles';
import { createResumeTransfer } from './resume-transfer';
import { createRouter, type ContentChannel } from './router';
import { beginRun, keyFitsFrame, RUN_BEGIN_LIMIT } from './run-begin';
import { createRunRegistry, type RunRegistry } from './runs';
import { createRunStateStore } from './runstate-store';
import { channelOf, isConnectPage, offAtsChannelOf, offAtsSenderOf, SIDEBAR_PORTS, sidebarChannel } from './senders';
import { createServerClient } from './server-client';
import {
  contentHoldsOf, contentSettingsOf, createSettingsStore, holdReasonsOf, mergeSettings, pushSettings,
} from './settings';
import { createSidebar, createSidebarVet, iconReachesPage, scopedPort, SIDEBAR_LOAD_LIMIT } from './sidebar';
import { createPagePatches, PAGE_PATCHES_LIMIT } from './page-patches';
import { createSignIn } from './sign-in';
import { createSignUps, ENTRY_PRESSED_LIMIT } from './sign-up';
import { createSignup, holdsSignInAuto } from './signup';
import { createSignupVault } from './signup-vault';
import { createSites, RECOGNISED_LIMIT } from './sites';
import { systemTimers, type Timers } from './timers';
import { bundledVocab } from './vocab';
import { createWake } from './wake';
import { createFrameShown, FRAME_SHOWN_LIMIT } from './frame-shown';
import {
  createEngineService, engineApplicationKey, engineMayGoOn, engineNoAi, enginePayWithheld, type EngineService,
} from './engine/service';
import { pageSearchOf, type FrameScripting } from './engine/page-search';
import type { EngineHandlerDeps } from './engine/handlers';
import { ENGINE_PORT } from './engine/wire';
import { engineMayEnter } from './engine/bridge'; // 2026-12-10 (the audit's S2-01)
import { createEngineConfirm, engineTaken } from './engine-confirm'; // 2026-12-10 (the audit's S2-01; its review, C-2)
import { createCaptureWorkerPlatform, createClosedScripting } from '../platform/chrome';
import type { CaptureWorkerPlatform } from '../platform/types';
import { registerCaptureHotkeys } from './capture';

export interface WorkerState {
  /** Whether Chrome agreed to keep storage.local away from content scripts. 'refused' blocks filling, and the options
   *  page says so (auth/status). */
  storageAccess: 'pending' | 'restricted' | 'refused';
  /** Settles once the start-up work (the access level, then pruning expired RunStates) is done. */
  ready: Promise<void>;
}

/** What the worker is built from; each part defaults to the real one. */
export interface WorkerOptions {
  platform?: WorkerPlatform;
  core?: CoreFunctions;
  timers?: Timers;
  /** TailorIT's origin; the build's __TAILORIT_ORIGIN__ by default. */
  origin?: string;
  /** Development builds only: the snapshot hotkeys' commands and background tab (capture.ts). */
  capture?: CaptureWorkerPlatform;
  /** v3 Phase 3: whether a form's hello looks its job up as the page loads (true by default; the worker's tests of
   *  other messages turn it off, so they see only the messages those set off). */
  lookupOnLoad?: boolean;
  /** v3.0 X1-EXT: whether a lookup that answers an open job sets the closed check's looks off (true by default; the
   *  worker's tests of other messages turn it off, so they see only the timers and injections those set off). */
  closedCheck?: boolean;
  /** v3.9.1 (TailorIT's v391 AUTO): whether a tab's address that TailorIT's posting patterns name is sent to TailorIT
   *  by itself (auto-add.ts; true by default; the worker's tests of other messages turn it off, so they see only the
   *  requests those set off). */
  autoAdd?: boolean;
  /** The autofill engine's own browser-only handlers (engine/dist/background.js handleReferenceMessage), which the
   *  background entrypoint hands in; absent (the worker's tests), the engine's other handlers answer alone. */
  engineReference?: EngineHandlerDeps['reference'];
  /** Whether the panel's Autofill tries the autofill engine first: by default, when the entrypoint handed in its
   *  handlers (`engineReference`); the worker's tests of the content script's runs leave it off. */
  engine?: boolean;
  /** The reference's own support rule, read off an address (engine/dist/background.js engineSupportsAddress), which
   *  the background entrypoint hands in: a tab no frame of ours is on yet is one Autofill works on where it passes. */
  engineSupports?: (url: string) => boolean;
  /** 2026-12-10 (the audit's S6-03): the reference's frame rule, read off an address an iframe names
   *  (engine/dist/background.js engineSupportsFrameAddress), which the background entrypoint hands in: a company's page
   *  no frame of ours is on that frames such a form is one Autofill works on (reports.ts pageRead). */
  engineSupportsFrame?: (url: string) => boolean;
}

/** A country's English name from its ISO 3166-1 alpha-2 code: the vocabulary's, else the browser's own (Intl). */
function countryNameOf(core: CoreFunctions, alpha2: string): string {
  const code = alpha2.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return '';
  const named = core.vocab().countries.byAlpha2(code)?.name;
  if (named !== undefined && named !== '') return named;
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' }).of(code) ?? '';
  } catch {
    return '';
  }
}

/** The real core. */
const CORE: CoreFunctions = { planFrame, canonicalizeProfile, attachResume, persistableCanaries, policyHits, vocab: bundledVocab };

/** The e2e build only: how long the agent's new window rests on its empty page (agent.ts windowSettleMs). */
const AGENT_E2E_SETTLE_MS = 750;
/** The e2e build only: the storage.session key whose `true` lets a press run the autofill engine (e2e/specs/96-engine). */
const E2E_ENGINE_KEY = 'e2e:engine';
/** v5 p1-shell: the toolbar icon's sidebar/open, asked again while a content script it injected starts (about 1.2 s). */
const ICON_OPEN_TRIES = 8;
const ICON_OPEN_GAP_MS = 150;

/** The audit of 2026-11-06 (m6): how long after a Submit pressed in a document an address no parser reads (its
 *  confirmation drawn in place) still counts as that document's application: the confirmation page's own window. Past
 *  it, such an address (the board the page moved on to) is no application's, so "Application submitted" goes. */
export const KEEP_KEY_AFTER_PRESS_MS = CONFIRMATION_PAGE_MS;

/** A sender's origin, as its address names it ('' where it names none: no grant is for it). */
function originOf(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    return '';
  }
}

/** v3.0 X1-EXT: a look's finding as a report's signal and marker. */
const signalOf = (finding: ClosedFinding) => (finding.signal === 'marker'
  ? { signal: 'marker' as const, marker: finding.marker } : { signal: 'valid_through_past' as const });

/** 2026-12-10 (wave 2 F4; D2): how long after a job tab's load a hello of ours is waited for before the worker injects
 *  the content script there itself (injectIntoJobTab): the manifest's script runs at document_idle and says hello at
 *  once. */
export const JOB_TAB_HELLO_WAIT_MS = 1_500;

/** Content messages that skip the access-level wait. 2026-12-10 (wave 2 F4; D2): time/wake too, a hidden document's
 *  wait timed by the worker (wake.ts), which reads nothing and must never be held behind the start-up. */
const UNGATED: ReadonlySet<string> = new Set(['ping', 'panel/open', 'time/wake']);

/** v3 Phase 8: a port whose sender is checked asynchronously (a frame the worker injected, after a restart): what it
 *  receives meanwhile is held, and handed in order to the first listener that takes it. */
function heldPort(port: PortLike): PortLike {
  const held: unknown[] = [];
  let listeners: Array<(message: unknown) => void> | null = null;
  port.onMessage((message) => {
    if (listeners === null) held.push(message);
    else for (const cb of [...listeners]) cb(message);
  });
  return {
    name: port.name,
    ...(port.sender === undefined ? {} : { sender: port.sender }),
    post: (message) => port.post(message),
    onMessage(cb) {
      const first = listeners === null;
      listeners ??= [];
      listeners.push(cb);
      if (first) for (const message of held.splice(0)) cb(message);
      return () => void listeners?.splice(listeners.indexOf(cb), 1);
    },
    onDisconnect: (cb) => port.onDisconnect(cb),
    disconnect: () => port.disconnect(),
  };
}

export function startWorker(options: WorkerOptions = {}): WorkerState {
  const platform = options.platform ?? createWorkerPlatform();
  const core = options.core ?? CORE;
  const timers = options.timers ?? systemTimers;
  const origin = options.origin ?? __TAILORIT_ORIGIN__;
  const lookupOnLoad = options.lookupOnLoad !== false;
  const { local, session } = platform.storage;
  const now = () => platform.now();
  const state: WorkerState = { storageAccess: 'pending', ready: Promise.resolve() };

  // ── The parts (no awaits here: listeners come next, synchronously) ──────────────────────────────────────────────
  // What was read with a token goes with it: a new or dropped token empties the profile cache, every run's lookup and
  // resume, and the side panel's job cards and resume choices (v2).
  let profiles: ProfileCache | null = null;
  let runRegistry: RunRegistry | null = null;
  let jobCards: JobCards | null = null;
  let panelReports: Reports | null = null;
  let letterRows: ReturnType<typeof createPanelLetters> | null = null;
  let tailorings: Tailoring | null = null; // v1.4 F
  let submissions: Submissions | null = null;
  let agentRef: Agent | null = null;
  let queueRef: QueueRunner | null = null; // v1.5 QX
  // v1.3 B
  let knownFormsRef: KnownForms | null = null;
  // v3.0 X1-EXT: the closed check and its reports (what they hold goes with the token).
  let closedChecksRef: ClosedChecks | null = null;
  let closedReportsRef: ClosedReports | null = null;
  let autoAddRef: AutoAdd | null = null; // v3.9.1 (TailorIT's v391 AUTO)
  // v2.0 fix wave (REQ-1): TailorIT's words for its AI's refusal a tab's run met, for the panels (memory only).
  const aiNotices = createAiNotices({ changed: (tabId) => void panelReports?.refresh(tabId).catch(() => undefined) });
  const keeper = createTokenKeeper(platform, () => {
    profiles?.drop();
    aiNotices.dropTokenData(); // v2.0 fix wave (REQ-1)
    void runRegistry?.dropTokenData().catch(() => undefined);
    jobCards?.dropTokenData();
    letterRows?.dropTokenData();
    tailorings?.dropTokenData(); // v1.4 F
    submissions?.dropTokenData();
    knownFormsRef?.dropTokenData();
    closedChecksRef?.dropTokenData(); // v3.0 X1-EXT
    void closedReportsRef?.dropTokenData().catch(() => undefined);
    autoAddRef?.dropTokenData(); // v3.9.1
    // v3 Phase 5: the agent's job closes; its result waits for a connection to tell it.
    void agentRef?.tokenChanged().catch(() => undefined);
    // v1.5 QX: the sequential auto-apply stops; its results wait for a connection to tell them.
    void queueRef?.tokenChanged().catch(() => undefined);
    // Every side panel reads the connection again and drops the card it holds, whichever window the change came from.
    panelReports?.tellPanels('connection');
  });
  const server = createServerClient({
    origin,
    platform,
    token: () => keeper.token(),
    onUnauthorized: (token) => keeper.forgetIfCurrent(token, 'revoked'),
    onVersion: (matches) => keeper.noteVersion(matches),
  });
  const profileCache = createProfileCache({ server, timers, core, now });
  profiles = profileCache;
  /** jr6: the job-site sign-up information, kept in this browser alone, the password encrypted (signup-vault.ts). */
  const signupVault = createSignupVault({ local, keys: platform.signupKey, subtle: globalThis.crypto.subtle,
    randomBytes: (count) => platform.randomBytes(count), now });
  const auth = createAuth({ platform, origin, server, keeper, storageAccess: () => state.storageAccess,
    signUp: () => signupVault.has() });
  const settings = createSettingsStore(local);
  const runs = createRunRegistry(platform, session);
  runRegistry = runs;
  const runStates = createRunStateStore({ local, session, now, profile: () => profileCache.get(), core,
    // 2026-12-15: a stored canary is checked against what the tab's runs fill too (their resumes' skills and
    // descriptions).
    runProfiles: (profile, tabId, applicationKey) => runProfilesOf(runs, profile, tabId, applicationKey) });
  const policy = createPolicyBook(session);
  // Keyed `${tabId}/` (run/begin) and `${tabId}/${frameId}` (report/put, policy/hit), so a closed tab's counts go with
  // one prefix.
  const beginLimit = createRateLimit(RUN_BEGIN_LIMIT.count, RUN_BEGIN_LIMIT.windowMs, now);
  const reportLimit = createRateLimit(REPORT_PUT_LIMIT.count, REPORT_PUT_LIMIT.windowMs, now);
  const policyLimit = createRateLimit(POLICY_HIT_LIMIT.count, POLICY_HIT_LIMIT.windowMs, now);
  const shownLimit = createRateLimit(PANEL_SHOWN_LIMIT.count, PANEL_SHOWN_LIMIT.windowMs, now);
  // The job card's relay (v2), keyed `${tabId}/${frameId}`, and the custom question, keyed `${tabId}/`.
  const relayLimit = createRateLimit(JOB_RELAY_LIMIT.count, JOB_RELAY_LIMIT.windowMs, now);
  const askLimit = createRateLimit(ASK_LIMIT.count, ASK_LIMIT.windowMs, now);
  // The job card's cover-letter row (Phase G), keyed `${tabId}/`.
  const letterLimit = createRateLimit(LETTER_LIMIT.count, LETTER_LIMIT.windowMs, now);
  // A panel that reads or starts to follow a tab checks its frames first (checkTab, below).
  const reports = createReports({ session, tabs: platform.tabs, runs, settings, limit: reportLimit, shownLimit,
    check: (tabId) => checkTab(tabId), sideShown: (tabId, open) => void tellTopFrame(tabId, { v: 1, type: 'panel/side', open }),
    submitted: async (tabId) => submissions?.stateOf(tabId),
    // v3 Phase 8 (the review's B10): the career sites act, so a company page no frame of ours is on waits for a reload.
    sitesActive: () => sites.active(),
    // jr6 apply F3a: the tab's entry grant, armed and waiting, or ended on another origin (sign-up.ts).
    entryOf: (tabId) => ({ waiting: signUps.waiting(tabId), elsewhere: signUps.elsewhere(tabId) }),
    // v2.0 fix wave (REQ-1): the words of TailorIT's AI's refusal the tab's shown run met.
    aiNoticeOf: (tabId, runIds) => aiNotices.of(tabId, runIds),
    // The autofill engine: a page the reference supported by its address (reports.ts pageRead). 2026-12-10 (S6-02):
    // never an employee HR system's page (shared/hosts.ts engineHrRefused), where the engine is never injected either.
    ...(options.engineSupports !== undefined && (options.engine ?? options.engineReference !== undefined)
      ? { engineSite: { supports: (url: string) => options.engineSupports!(url) && !engineHrRefused(url),
        allowed: async () => !__E2E__ || (await session.get(E2E_ENGINE_KEY).catch(() => undefined)) === true,
        // 2026-12-10 (the audit's S6-03): a company page's iframes, read in its top frame alone (reports.ts).
        ...(options.engineSupportsFrame === undefined || platform.scripting.frameSources === undefined ? {}
          : { framesSupport: options.engineSupportsFrame,
            frameSources: (tabId: number) => platform.scripting.frameSources!(tabId) }) } }
      : {}) });
  // The launcher's place and hiding per site (v3 Phase 3): storage.local, a hash of the host only.
  const launchers = createLauncherStore(local);
  const launcherLimit = createRateLimit(LAUNCHER_LIMIT.count, LAUNCHER_LIMIT.windowMs, now);
  // s2 lists: the option lists a host's dropdowns showed a run (learned-lists.ts): storage.local, hashed keys only.
  const learnedLists = createLearnedListStore(local);
  const listsLimit = createRateLimit(LEARNED_LISTS_LIMIT.count, LEARNED_LISTS_LIMIT.windowMs, now);
  /** "Hide until next visit" for a tab's page (v3 Phase 3 review), in storage.session: the top frame's document it was
   *  chosen in, so the side panel can offer it back; a later page of the tab never reads as hidden. */
  const visitKey = (tabId: number) => `launcher-visit:${tabId}`;
  panelReports = reports;
  // The side panel's job card and custom question (v2): read through the tab's form frame, kept in memory only.
  // v1.3 B: the jobs' known questions and the person's earlier answers (known-forms.ts), memory only.
  const knownForms = createKnownForms({ server, now, generation: () => keeper.generation });
  knownFormsRef = knownForms;
  // v3.0 X1-EXT (autofill API 9): closed-link reports (closed-reports.ts) and the closed check (closed-check.ts), which
  // looks only in a document a lookup answered an open job for, the setting and the disclosure deciding what is sent.
  const scopesNow = async () => (await keeper.current())?.scopes ?? null;
  const closedReports = createClosedReports({ server, session, automatic: () => reportClosedAutomatically(local), timers,
    alarms: platform.alarms, now, nonce: () => toBase64Url(platform.randomBytes(16)), connected: () => auth.connected(),
    disclosed: () => auth.disclosed(), scopes: scopesNow, changed: () => reports.tellPanels('job') });
  closedReportsRef = closedReports;
  const closedChecks = createClosedChecks({ scripting: createClosedScripting(), timers, now,
    limit: createRateLimit(CLOSED_PROBE_LIMIT.count, CLOSED_PROBE_LIMIT.windowMs, now),
    connected: () => auth.connected(), disclosed: () => auth.disclosed(),
    current: async (target) => (await frameEntry(session, target.tabId, target.frameId))?.documentId === target.documentId,
    hasForm: async (tabId) => (await framesOfTab(session, tabId)).some((frame) => frame.hasForm),
    // A look in a posting the person opened found a closed sign: the card says so, and with the setting on it goes.
    found: async (target, finding) => {
      if (await reportClosedAutomatically(local)) {
        await closedReports.automatic(target.jobId, { url: target.url, ...signalOf(finding), via: 'page',
          seenAt: isoOf(now()) });
      }
      reports.tellPanels('job');
    } });
  closedChecksRef = closedChecks;
  /** The auto-apply runs' side: a posting gone is reported (the setting deciding), looked at first in the tab only
   *  where it still shows the posting's own address (no_posting); a tab sent elsewhere is not the posting's page. */
  const closedRuns: ClosedRunHooks = {
    opened: (key, jobId, url) => closedReports.runOpened(key, jobId, lookupAddressOf(url)),
    async ended(key, closed) {
      const run = await closedReports.runOf(key, true);
      if (closed === null || run === null || !(await reportClosedAutomatically(local))) return;
      const finding = closed.signal === 'no_posting' ? await closedChecks.probeTab(closed.tabId, closed.platform) : null;
      await closedReports.automatic(run.jobId, { url: run.url, ...(finding === null ? { signal: closed.signal }
        : signalOf(finding)), via: closed.via, seenAt: isoOf(now()) });
    },
  };
  // 2026-12-10 (the audit's G-NO-ADD-UNREADABLE): the job card's add from a page, at most PAGE_JOB_LIMIT a minute per
  // tab; the review of 2026-12-11 (A-6): its count goes with the tab (forgetClosedTab).
  const documentAddLimit = createRateLimit(PAGE_JOB_LIMIT.count, PAGE_JOB_LIMIT.windowMs, now);
  const jobs = createJobCards({ session, tabs: platform.tabs, server, connected: () => auth.connected(),
    onLoadLimit: createRateLimit(LOOKUP_ON_LOAD_LIMIT.count, LOOKUP_ON_LOAD_LIMIT.windowMs, now),
    generation: () => keeper.generation, now, limit: relayLimit, prefetchForm: (jobId) => knownForms.prefetch(jobId),
    // v3.0 X1-EXT
    ...(options.closedCheck === false ? {} : { openJob: (target: Parameters<ClosedChecks['openJob']>[0]) =>
      closedChecks.openJob(target) }),
    closedCard: async (at) => {
      const seen = closedChecks.seen(at.tabId, at.frameId, at.documentId, at.jobId);
      const reported = closedReports.reportedOf(at.jobId);
      const reportable = !at.privateTab && reported === null && (await auth.disclosed());
      return { ...(seen === null ? {} : { closedSeen: true as const }), ...(reported === null ? {} : { reported }),
        ...(reportable ? { reportable: true as const } : {}) };
    },
    // 2026-12-10 (the audit's D6, G-ENGINE-ONLY-NO-CARD): a posting the engine fills with no frame of ours (the page
    // state's `frameless`, reports.ts): its card and Add read the tab's top document, on the panel's ask alone, at an
    // address the engine supports (never an employee HR system's page), never in a private tab (job-cards.ts).
    ...(options.engineSupports !== undefined && (options.engine ?? options.engineReference !== undefined)
      ? { frameless: { page: async (tabId: number) => (await reports.page(tabId)).frameless === true,
        shown: async (tabId: number, test: (url: string) => boolean) =>
          (await platform.tabs.addressPasses?.(tabId, test)) === true,
        supports: (url: string) => options.engineSupports!(url) && !engineHrRefused(url),
        topDocument: (tabId: number) => platform.scripting.topDocument(tabId),
        privateTab: async (tabId: number, documentId: string) => (await createClosedScripting<[]>()
          .run(tabId, { frameId: 0, documentId }, privateTabProbe, []).catch(() => undefined)) !== false,
        // The review of 2026-12-11: Chrome's own flag for the tab first, before anything runs in its page.
        ...(platform.tabs.incognito === undefined ? {}
          : { tabPrivate: (tabId: number) => platform.tabs.incognito!(tabId) }),
        appOf: (url: string) => engineApplicationKey(url) } }
      : {}),
    // 2026-12-10 (the audit's G-NO-ADD-UNREADABLE): Add on a card whose page TailorIT cannot add by its link, from what
    // the card's own document shows (page-jobs.ts), at most PAGE_JOB_LIMIT a minute per tab.
    fromPage: createDocumentAdd({ server, scripting: createClosedScripting(), limit: documentAddLimit }) });
  jobCards = jobs;
  // v3.9.1 (TailorIT's v391 AUTO; auto-add.ts): a job posting the person opens that TailorIT reads from its platform
  // is sent to TailorIT by itself, the setting, the connection's scope and the disclosure deciding.
  const autoAdd = createAutoAdd({ server, session, automatic: () => addNewJobsAutomatically(local),
    connected: () => auth.connected(), disclosed: () => auth.disclosed(), scopes: scopesNow,
    limit: createRateLimit(AUTO_ADD_LIMIT.count, AUTO_ADD_LIMIT.windowMs, now),
    knownPosting: (tabId, address) => jobs.knownPosting(tabId, address), sha256: (bytes) => platform.sha256(bytes), now,
    timers, alarms: platform.alarms }); // v3.9.1 FIX-EXT (D7): its alarm drops the fingerprints a day old
  autoAddRef = autoAdd;
  // One chooser for the planner and the resume port: it follows the token and the tab's resume choice (v2: a Change
  // mid-run applies to every file not uploaded yet).
  const chooseResume = createResumeChooser({ runs, server, profiles: profileCache, generation: () => keeper.generation,
    // 2026-12-15: the resume chosen for the run's application (the audit's m9), as run/begin reads it.
    chosen: (tabId, applicationKey) => jobs.chosen(tabId, applicationKey),
    chosenJob: (tabId, applicationKey) => jobs.chosenJob(tabId, applicationKey) });
  // 2026-12-07: the roles of the resume a run attaches, whose summaries the run fills (the planner's and the engine's).
  // 2026-12-15: and its skills; the run's only source of both (resume-roles.ts).
  const resumeFacts = createResumeFacts({ runs, server, now, generation: () => keeper.generation });
  // The LLM steps' tasks on TailorIT (Phase 4), shared by every run; each run keeps its own questions (ai-tasks.ts).
  const aiTasks = createAiTasks({ server, timers, now });
  // The accepted-match cache (Phase 6): storage.session, in memory, sealed under the session's secret; a match goes in
  // once the field was unchanged at the run's done (match-cache.ts).
  const matchCache = createMatchCache(session, (count) => platform.randomBytes(count));
  const accepts = createAcceptBook(matchCache);
  // Cover letters (Phase G): a run asks TailorIT for its letter once (cover-letters.ts), and the resume port sends it.
  const letters = { server, timers, now };
  const planner = createPlanner({ runs, profiles: profileCache, settings, core, chooseResume, resumeFacts, ai: aiTasks,
    aiTaskIds: runStates, cache: matchCache, accepts, letters, now, knownForms, timers,
    withoutResume: (tabId, applicationKey) => jobs.without(tabId, applicationKey),
    // v5 p2-stream: a run's frame is told when its AI answers come in (plan/ready).
    tabs: platform.tabs,
    // v2.0 fix wave (REQ-1): a run's refusal by TailorIT's AI, noted once for its tab's panels.
    aiNotices,
    // 2026-12-10 (the owner's D1b: "pay goes to the AI only once v20 is accepted"): whether a salary question may carry
    // its pay context to TailorIT's AI (the notice's version 20, read at each plan).
    payToAiAllowed: () => auth.payToAiAllowed() });
  const resume = createResumeTransfer({ runs, server, profiles: profileCache, timers, sha256: (bytes) => platform.sha256(bytes),
    choose: chooseResume, letters });
  /** v4: the tabs' Sign up & Autofill grants, and the forms to start after a wall (sign-up.ts). The v4 review (M1): one
   *  that held Sign-in Auto and ends by time is told to the tab's frames (pushTab), which stop reading it. */
  const signUps = createSignUps({ now, timers, ended: (tabId) => void pushTab(tabId).catch(() => undefined),
    // jr6 apply F3a: the tab's page state follows its entry grant (waiting, elsewhere).
    changed: (tabId) => void reports.pageChanged(tabId).catch(() => undefined) });
  /** jr6 apply F3a: entry/pressed's limit, per tab (APPLYPLAN F3a item 3). */
  const entryLimit = createRateLimit(ENTRY_PRESSED_LIMIT.count, ENTRY_PRESSED_LIMIT.windowMs, now);
  /** jr8 ICIMS (R2): per tab, the subframe document whose hello said it claims the application and holds a form while
   *  no claim frame could be named (the top's registered document wrapped nothing yet), until the top's next document
   *  says hello. Memory only: ids, never an address. */
  const claimsWaiting = new Map<number, { frameId: number; documentId: string | null }>();
  // The autofill engine (background/engine): set below, once the run's begin is wired; the panel reaches it then.
  let engineService: EngineService | null = null;
  const engineOn = options.engine ?? options.engineReference !== undefined;
  // The e2e build alone: the engine fills where a spec turned it on (storage.session `e2e:engine`), so the specs of the
  // extension's own adapters, which still fill every frame no reference filler claims, keep reaching them on the
  // platforms the engine owns. Every other build runs the engine on every press.
  const engineAllowed = async () => !__E2E__ || (await session.get(E2E_ENGINE_KEY).catch(() => undefined)) === true;
  const panel = createPanelHandlers({ platform, reports, connected: () => auth.connected(), check: (tabId) => checkTab(tabId),
    ...(engineOn ? { engine: {
      fill: async (tabId: number, except?: ReadonlySet<number>) => (engineService !== null && await engineAllowed()
        ? engineService.fill(tabId, except) : null),
      cancel: (tabId: number) => engineService?.cancel(tabId) ?? 0,
      skip: (tabId: number, frameId: number) => engineService?.skip(tabId, frameId) ?? false,
      owns: (tabId: number, frameId: number) => engineService?.owns(tabId, frameId) ?? false,
      stepping: (tabId: number, frameId: number) => engineService?.stepping(tabId, frameId) ?? false,
    } } : {}),
    // v4: Sign up & Autofill grants the tab Sign-in Auto for one run, for its application frame's site (the v4 review,
    // M1); its frames hear the settings as they act then.
    signUp: async (tabId, grant, place) => {
      const before = signUps.live(tabId);
      signUps.grant(tabId, grant, place);
      if (before || signUps.live(tabId)) await pushTab(tabId);
    },
    // jr6 apply F3a: a plain Autofill during the hand-off keeps the armed grant (apply-c-new-1); Cancel ends it.
    keepEntry: (tabId, frame) => signUps.keep(tabId, frame),
    endEntry: async (tabId) => {
      if (signUps.endEntry(tabId)) await pushTab(tabId);
    } });
  // Save my answer and Confirm draft (Phase 6, wave 2): the answer goes from the frame straight to TailorIT.
  const answers = createAnswerHandlers({ platform, reports, runs, server, settings, vocab: () => core.vocab(),
    connected: () => auth.connected() });
  const ask = createAsk({ jobs, server, profiles: profileCache, tabs: platform.tabs, timers, now,
    connected: () => auth.connected(), generation: () => keeper.generation, settings, limit: askLimit,
    policyHeld: async (tabId) => (await reports.ofTab(tabId)).some(saysNoAi) });
  const panelLetters = createPanelLetters({ ...letters, jobs, profiles: profileCache, tabs: platform.tabs, settings,
    connected: () => auth.connected(), generation: () => keeper.generation, limit: letterLimit,
    policyHeld: async (tabId) => (await reports.ofTab(tabId)).some(saysNoAi),
    profileOnlyHeld: async (tabId) => (await reports.ofTab(tabId)).some(fillsFromProfileOnly),
    dryRunHeld: async (tabId) => latestReport(await reports.ofTab(tabId))?.mode === 'dry-run' });
  letterRows = panelLetters;
  // v1.4 F (PLAN decisions 16-17): the job card's tailoring, and Preview and Edit of what the tab attaches.
  const tailoring = createTailoring({ server, jobs, tabs: platform.tabs, settings, timers,
    connected: () => auth.connected(), generation: () => keeper.generation,
    cardFrame: async (tabId) => cardFrameOf(await framesOfTab(session, tabId)),
    limit: createRateLimit(TAILOR_LIMIT.count, TAILOR_LIMIT.windowMs, now),
    changed: () => reports.tellPanels('tailor'),
    policyHeld: async (tabId) => (await reports.ofTab(tabId)).some(saysNoAi),
    profileOnlyHeld: async (tabId) => (await reports.ofTab(tabId)).some(fillsFromProfileOnly) });
  tailorings = tailoring;
  const openLimit = createRateLimit(OPEN_DOCUMENT_LIMIT.count, OPEN_DOCUMENT_LIMIT.windowMs, now);
  // v1.5 X (PLAN decisions 2 and 3): the documents' dialogs over the tab's page, and their grants.
  const dialogs = createDocumentDialogs({ tabs: platform.tabs, timers, now,
    randomBytes: (count) => platform.randomBytes(count),
    // The web-accessible preview page's address of this session (its dynamic one: what a page may load).
    previewPage: () => platform.runtime.getURL('/preview.html') });
  /** v1.5 X: the full-window preview page of a tab, at the extension's own address (never the dynamic one). */
  const openPreviewTab = (tabId: number, kind: 'resume' | 'coverLetter', download = false) =>
    platform.tabs.create(`${platform.runtime.getURL('/')}preview.html?tabId=${tabId}&kind=${kind}${download
      ? '&download=1' : ''}`);
  /** v1.5 X: the dialog's title names the resume's file (the person's own: the list's `fileName`), never an id. */
  const documentNames = async (tabId: number, kinds: readonly ('resume' | 'coverLetter')[]) => {
    const resume = kinds.includes('resume') ? await attachedResumeOf(tabId) : null;
    return resume === null || resume.fileName.trim() === '' ? {} : { resume: resume.fileName.slice(0, 255) };
  };
  /** panel/openDocument: Preview (v1.5 X) shows the tab's documents in the dialog over its page (the top frame's, with
   *  a grant), else opens the full-window preview page (an extension page: a page with no frame of ours, a restricted
   *  page, a refusal); Edit opens TailorIT's editor for what the tab attaches (the tailored document, else the
   *  attached resume or the person's letter), its id read here alone: v1.5 X, an uploaded resume's editable copy
   *  (`/resumes/<id>/edit`, TailorIT's route that makes or reuses it) after the confirm, over the page (`confirm:
   *  'page'`) or the panel's own (`confirm: 'panel'`, then `confirmed`), unless the person said "Don't show this again". */
  async function openDocument({ tabId, kind, how, kinds, confirmed, skipConfirm }: { tabId: number;
    kind: 'resume' | 'coverLetter'; how: 'preview' | 'edit' | 'download'; kinds?: ('resume' | 'coverLetter')[] | undefined;
    confirmed?: true | undefined; skipConfirm?: boolean | undefined }) {
    const retry = openLimit.take(`${tabId}/`);
    if (retry !== null) return { ok: false as const, error: 'rate_limited' as const, retryAfterSeconds: retry };
    // 2026-12-06: the sidebar's Download: the full-window preview page saves the file (a page may hold no bytes).
    if (how === 'download') {
      await openPreviewTab(tabId, kind, true);
      log('tailor.opened', { preview: true, letter: kind === 'coverLetter', saved: true });
      return ok({ opened: true });
    }
    if (how === 'preview') {
      const tabs = kinds ?? [kind];
      if (await dialogs.preview(tabId, kind, tabs, await documentNames(tabId, tabs))) {
        log('tailor.opened', { preview: true, letter: kind === 'coverLetter', page: true });
        return ok({ opened: true, onPage: true as const });
      }
      await openPreviewTab(tabId, kind);
      log('tailor.opened', { preview: true, letter: kind === 'coverLetter' });
      return ok({ opened: true });
    }
    if (!(await auth.connected())) return refuse('not_connected');
    let url: string | null = null;
    if (kind === 'coverLetter') {
      const id = (await tailoring.documentOf(tabId, 'coverLetter')) ?? (await previewLetterOf(tabId, () => true));
      url = id === null ? null : editorUrlOf(origin, 'coverLetter', id);
    } else {
      const attached = await attachedResumeOf(tabId);
      url = attached === null ? null : editorUrlOf(origin, 'resume', attached.id, attached.kind === 'built');
      // v1.5 X: an upload's editable copy, after the confirm (the person's "Don't show this again" kept first).
      if (attached !== null && attached.kind !== 'built' && url !== null) {
        if (confirmed === true && skipConfirm === true) await skipUploadConfirm();
        if (confirmed !== true && !(await settings.get()).ui.skipUploadEditConfirm) {
          if (await dialogs.confirmEdit(tabId, attached.id)) return ok({ opened: false, confirm: 'page' as const });
          return ok({ opened: false, confirm: 'panel' as const });
        }
        log('document.edit', { confirmed: confirmed === true });
      }
    }
    if (url === null) return ok({ opened: false });
    await platform.tabs.create(url);
    log('tailor.opened', { preview: false, letter: kind === 'coverLetter' });
    return ok({ opened: true });
  }
  /** v1.5 X: "Don't show this again": settings version 10's ui.skipUploadEditConfirm, on the settings as stored now. */
  async function skipUploadConfirm() {
    const current = await settings.get();
    if (!current.ui.skipUploadEditConfirm) await settings.save({ ...current, ui: { skipUploadEditConfirm: true } });
  }
  // 2026-12-06: the template pictures (the files TailorIT's own code drew, shipped in the package).
  const templatePictures = createTemplatePictures({ packaged: (path) => platform.packaged(path) });
  // v3 Phase 3b: the side panel's "Your autofill information" and "Ask TailorIT to support this site".
  const profileEditor = createProfileEditor({ server, profiles: profileCache, connected: () => auth.connected(),
    scopes: async () => (await keeper.current())?.scopes ?? [],
    // v5 p1-panel (S6): the account's address, for the profile check worked out here.
    accountEmail: async () => (await auth.status()).account?.email ?? null,
    limit: createRateLimit(PROFILE_EDIT_LIMIT.count, PROFILE_EDIT_LIMIT.windowMs, now) });
  // 2026-12-06: "Add this job" on a page Autofill does not work on: what the page shows, read on the person's click;
  // the review of 2026-12-11 (A-6): its count per tab goes with the tab (forgetClosedTab).
  const pageJobLimit = createRateLimit(PAGE_JOB_LIMIT.count, PAGE_JOB_LIMIT.windowMs, now);
  const pageJobs = createPageJobs({ server, scripting: createClosedScripting(),
    topDocument: (tabId) => platform.scripting.topDocument(tabId), connected: () => auth.connected(),
    limit: pageJobLimit });
  const siteRequests = createSiteRequests({ server, tabs: platform.tabs, connected: () => auth.connected(),
    limit: createRateLimit(SITE_REQUEST_LIMIT.count, SITE_REQUEST_LIMIT.windowMs, now) });
  // v3 Phase 4: a Submit pressed, its confirmation, and the tracker told.
  const submitted = createSubmissions({ server, session, runs, jobs, generation: () => keeper.generation, now,
    limit: createRateLimit(SUBMIT_MESSAGE_LIMIT.count, SUBMIT_MESSAGE_LIMIT.windowMs, now),
    recordOwn: async () => (await settings.get()).modes.recordOwn === 'on',
    frameKey: async (tabId, frameId) => (await frameEntry(session, tabId, frameId))?.applicationKey ?? null,
    disclosed: () => auth.disclosed(),
    changed: (tabId) => void reports.pageChanged(tabId).catch(() => undefined),
    // v3 Phase 5: the agent's own tab's sign finishes its job (its result records Applied). v1.5 QX: else a queued tab's
    // sign for its job's own application finishes that job, the same way.
    agentSubmitted: async (tabId, applicationKey) => {
      const byAgent = await agent.submitted(tabId, applicationKey);
      return byAgent !== 'not-ours' ? byAgent : queueRunner.submitted(tabId, applicationKey);
    },
    // v5 p1-panel (PLAN decision 5): the page's "Application Submitted!" window, in the tab's top frame.
    applied: (tabId) => void tellTopFrame(tabId, { v: 1, type: 'applied/popup' }),
    // v1.3 B: a submitted form's answers kept unless the person turned it off; its questions classified as the
    // resolver does; where each answer came from, by the frame's report.
    keepAnswers: async () => (await settings.get()).modes.keepAnswers === 'on',
    categoryOf: (spec) => categoryOfSpec(spec, core.vocab()),
    rowsOf: async (tabId, frameId) => (await reports.ofTab(tabId)).find((report) => report.frameId === frameId)?.fields
      ?? [],
    // jr7 AUTO-7 A1 (ICIMS7-02): a chained subframe's arm, and the tab's claim frame where its confirmation shows.
    frameOf: (tabId, frameId) => frameEntry(session, tabId, frameId),
    claimFrame: async (tabId) => claimFrameOf(await framesOfTab(session, tabId)),
    // jr7 AUTO-7 (AUTO7-06): the platform's own reading of its page after submitting, on the armed page's origin alone.
    confirmationAfter: (platform, armed, here) => confirmationAfterOf(platform, armed, here),
    // 2026-12-10 (the audit's review, C-1): the documents the tab shows as an engine arm is pressed (its baseline).
    documentsOf: async (tabId) => (platform.scripting.frames === undefined ? []
      : (await platform.scripting.frames(tabId)).map(({ frameId, documentId }) => ({ frameId, documentId }))) });
  submissions = submitted;
  /** The resume a fill of the tab would attach, for the side panel's preview (v3 Phase 3b): the person's choice, else
   *  the card's; read from the account's list, for its file kind and name. None while the tab applies without one. */
  async function previewResumeOf(tabId: number) {
    const item = await attachedResumeOf(tabId);
    return item === null ? null : { id: item.id, fileKind: item.fileKind, fileName: item.fileName };
  }
  /** The account's list item of the resume a fill of the tab would attach (v1.4 F: its kind too, for Edit). */
  async function attachedResumeOf(tabId: number) {
    const frame = cardFrameOf(await framesOfTab(session, tabId));
    if (jobs.without(tabId, frame?.applicationKey ?? null)) return null;
    const id = jobs.chosen(tabId, frame?.applicationKey ?? null) ?? (await jobs.tabJob(tabId)).resume?.id ?? null;
    if (id === null) return null;
    const list = await server.resumes();
    return (list.ok ? list.value.items.find((entry) => entry.id === id) : undefined) ?? null;
  }
  /** v4 ui: the cover letter a fill of the tab attached or would attach, for the side panel's preview: the ready letter
   *  of the tab's newest run that holds one (not a dry run's: it reads none), else the person's own letter for the
   *  tab's job, checked for with generate false (nothing is written). Its id stays in this worker. */
  async function previewLetterOf(tabId: number, active: () => boolean): Promise<string | null> {
    // v1.4 F: the letter the tab's tailoring wrote for the application it shows comes first.
    const tailored = await tailorings?.documentOf(tabId, 'coverLetter') ?? null;
    if (tailored !== null) return tailored;
    const held = [...(await reports.ofTab(tabId))].filter((report) => report.mode === 'fill')
      .sort((a, b) => b.updatedAt - a.updatedAt);
    for (const report of held) {
      if ((await runs.documentOf(report.runId)) === undefined) continue;
      const ready = runs.memo(report.runId).letter?.readyId() ?? null;
      if (ready !== null) return ready;
    }
    if (!active()) return null;
    const tab = await jobs.tabJob(tabId);
    if (tab.frame === null || !active()) return null;
    let resumeId = tab.resume?.id ?? null;
    if (resumeId === null) {
      const profile = await profileCache.get();
      resumeId = profile.ok ? profile.value.resumeId : null;
    }
    return checkLetter(letters, { jobId: tab.jobId, company: tab.company, jobTitle: tab.jobTitle, resumeId }, active);
  }
  /** What holds a mode at Manual now: Submit until the disclosure was acknowledged (the v3 Phase 4 review); Sign-in
   *  unless it may act (v3 Phase 5: jr6, a job-site password is saved in this browser, signup-vault.ts, the connection's
   *  credentials:read before jr6, and the disclosure was acknowledged); jr6: where it may, a saved password is typed on
   *  Manual too. 2026-12-09 (the owner's D8): by settings.ts holdReasonsOf, the rule auth/status gives the extension's
   *  pages (AuthStatus.holds), so what they show held is what frames are told; the notice read is version 19 (auth.ts
   *  disclosed, D1b). */
  const holds = async () => {
    const reasons = holdReasonsOf({ disclosed: await auth.disclosed(), password: await signupVault.has() });
    // 2026-12-10 (D8): and why Sign-in is held, for a frame whose person chose Auto (ContentSettings.signInHeld).
    return { ...contentHoldsOf(reasons), signInHeldBy: reasons.signIn };
  };
  /** The content settings as they act now for a frame of `tabId` on `origin` showing `applicationKey` in document
   *  `documentId`: in the auto-apply agent's window, for its task's application and while it may run, the agent's (v3
   *  Phase 5: Next and Submit on Auto; Submit on Manual in a document but the one the job's Submit was pressed in, once
   *  it was); v4: Sign-in Auto under the tab's Sign up & Autofill grant, for a frame of the grant's origin alone (the v4
   *  review, M1). */
  const contentSettingsFor = async (tabId: number, applicationKey: string | null | undefined,
    documentId: string | null | undefined, origin: string) => {
    const task = await agent.task(tabId, applicationKey, documentId);
    // jr7 AUTO-7 (AUTO7-01, FIX7PLAN D-4): a queued tab on a platform whose success sign no capture shows read keeps
    // Submit the person's, whatever Submit is set to (QUEUE_SUBMIT_PLATFORMS).
    const queueHeld = task === null && (await queueRunner.submitHeld(tabId, applicationKey ?? null));
    return contentSettingsOf(await settings.get(), { ...(await holds()), agent: task !== null,
      agentSubmitHeld: task?.submitHeld === true, signUp: signUps.live(tabId, origin),
      ...(queueHeld ? { queueSubmitHeld: true } : {}) });
  };
  /** v4: the settings as they act now, told to one tab's frames with a form, a wall or (the v4 review) a choice of how
   *  to apply (a Sign up & Autofill grant made or ended there). A frame that cannot be reached reads them at its next
   *  run/begin. */
  const pushTab = async (tabId: number) => {
    const frames = (await framesOfTab(session, tabId))
      .filter((frame) => frame.hasForm || frame.wall !== undefined || frame.choice === true);
    await Promise.all(frames.map(async (frame) => {
      try {
        await platform.tabs.sendToFrame(tabId, { v: 1, type: 'settings/changed',
          settings: await contentSettingsFor(tabId, frame.applicationKey, frame.documentId, frame.origin) },
          frameTarget(frame));
      } catch {
        log('frame.unreachable');
      }
    }));
  };
  /** v3 Phase 5: the auto-apply agent. Its alarm's listener is registered below, with the others. */
  const agent = createAgent({ server, local, session, windows: platform.windows, alarms: platform.alarms, timers, now,
    scopes: async () => (await keeper.current())?.scopes ?? null,
    disclosed: () => auth.disclosed(),
    reports: (tabId) => reports.ofTab(tabId),
    topFrame: (tabId) => topFrameOf(tabId),
    // core-x, item 3: the frames the agent acts in for the tab's application (frames.ts agentFramesOf).
    agentFrames: async (tabId) => agentFramesOf(await framesOfTab(session, tabId)),
    ...(platform.tabs.atsPageOf === undefined ? {} : { atsPageOf: (tabId: number) => platform.tabs.atsPageOf!(tabId) }),
    // The audit of 2026-11-06 (M5): no job is taken while the browser says it is offline.
    online: () => (globalThis as { navigator?: { onLine?: boolean } }).navigator?.onLine !== false,
    send: (tabId, message, target) => platform.tabs.sendToFrame(tabId, message, target),
    nonce: () => toBase64Url(platform.randomBytes(16)),
    // The tab it lets go of: every frame of ours there stops its run and hears the person's own settings (and the
    // engine's steps there stop).
    release: async (tabId) => {
      engineService?.cancel(tabId);
      const frames = await framesOfTab(session, tabId);
      await Promise.all(frames.map(async (frame) => {
        try {
          await platform.tabs.sendToFrame(tabId, { v: 1, type: 'run/cancel' }, frameTarget(frame));
          await platform.tabs.sendToFrame(tabId, { v: 1, type: 'settings/changed',
            settings: await contentSettingsFor(tabId, frame.applicationKey, frame.documentId, frame.origin) },
            frameTarget(frame));
        } catch {
          log('frame.unreachable');
        }
      }));
    },
    assign: (tabId, applicationKey, task) => jobs.assign(tabId, applicationKey, task.jobId, task.resumeId),
    changed: () => reports.tellPanels('agent'),
    // The e2e build: its test browser routes the agent's new window before the job's address opens in it.
    windowSettleMs: __E2E__ ? AGENT_E2E_SETTLE_MS : 0,
    // jr7 AUTO-7 (AUTO7-05 b): the tab's host, and the job's platform's identity hosts (its adapter's list).
    ...(platform.tabs.hostOf === undefined ? {} : { hostOf: (tabId: number) => platform.tabs.hostOf!(tabId) }),
    identityHost: (on, host) => identityHostOf(on, host),
    // v2.0 P9 (A20): "Close the application tab when it's submitted".
    closeTab: () => closeTabOnSubmit(local),
    // 2026-12-10 (the audit's S1-07): a posting whose declared entry did not show is closed only by a sign in its tab.
    closedSign: async (tabId, on) => (await closedChecks.probeTab(tabId, on)) !== null,
    closedRuns }); // v3.0 X1-EXT
  agentRef = agent;
  /** 2026-12-10 (TailorIT's API 11): a page the autofill engine fills by its address: the reference's support rule,
   *  never an employee HR system's page, and one the engine may enter (bridge.ts engineMayEnter). */
  const engineFillsPage = (url: string) => options.engineSupports !== undefined && options.engineSupports(url)
    && !engineHrRefused(url) && engineMayEnter(url);
  // v1.5 QX: the sequential auto-apply (queue-runner.ts). Its alarm's listener is registered below, with the others.
  const queueRunner = createQueueRunner({ server, session, tabs: platform.queueTabs, alarms: platform.alarms, timers,
    // v2.0 fix wave (BEH-4): the run's open jobs outlive the browser session in storage.local, under its nonce.
    local, nonce: () => toBase64Url(platform.randomBytes(16)),
    now, settings: () => settings.get(),
    scopes: async () => (await keeper.current())?.scopes ?? null,
    disclosed: () => auth.disclosed(),
    online: () => (globalThis as { navigator?: { onLine?: boolean } }).navigator?.onLine !== false,
    // The background agent never runs beside it: Start turns Run auto-apply off (its running job left for the person).
    agentOn: async () => (await agent.status()).on,
    stopAgent: async () => void (await agent.set(false, false)),
    reports: (tabId) => reports.ofTab(tabId),
    ...(platform.tabs.atsPageOf === undefined ? {} : { atsPageOf: (tabId: number) => platform.tabs.atsPageOf!(tabId) }),
    send: (tabId, message, target) => platform.tabs.sendToFrame(tabId, message, target),
    // The panel's Autofill, as the person's click sends it (its entry pressed, then the next form started).
    fill: async (tabId) => void (await panel.fill({ v: 1, type: 'panel/fill', tabId, dryRun: false })),
    assign: (tabId, applicationKey, task) => jobs.assign(tabId, applicationKey, task.jobId, task.resumeId),
    changed: () => reports.tellPanels('queue'),
    // The e2e build: its test browser routes the queued tab before the job's address opens in it.
    tabSettleMs: __E2E__ ? AGENT_E2E_SETTLE_MS : 0,
    // jr7 AUTO-7 (AUTO7-05 c): the tab's host, and the job's platform's identity hosts (its adapter's list).
    ...(platform.tabs.hostOf === undefined ? {} : { hostOf: (tabId: number) => platform.tabs.hostOf!(tabId) }),
    identityHost: (on, host) => identityHostOf(on, host),
    // v2.0 P9 (A20): "Close the application tab when it's submitted".
    closeTab: () => closeTabOnSubmit(local),
    // 2026-12-10 (TailorIT's API 11, the audit's S1-01): a company's own page the autofill engine fills: opened at the
    // contract's address, its fill started by the queue (agent.ts companyQueueAddressOf, queue-runner.ts companyStart).
    ...(options.engineSupports !== undefined && (options.engine ?? options.engineReference !== undefined)
      ? { companyPage: {
        addressOf: (url: string) => companyQueueAddressOf(url, engineFillsPage),
        keyOf: async (tabId: number) => {
          const top = await platform.scripting.topDocument(tabId).catch(() => null);
          return top !== null && engineFillsPage(top.url) ? engineApplicationKey(top.url) : null;
        } } }
      : {}),
    closedRuns }); // v3.0 X1-EXT
  queueRef = queueRunner;
  /** The e2e build only: a test event in storage.session (e2e:events), never an address; one write at a time, so two
   *  frames' events at once both land. */
  const e2eWrites = createKeyedQueue();
  const noteE2e = (event: Record<string, unknown>) => (!__E2E__ ? Promise.resolve() : e2eWrites.run('e2e:events', async () => {
    const events = ((await session.get('e2e:events')) as unknown[] | undefined) ?? [];
    await session.set({ 'e2e:events': [...events, event] });
  }));
  /** v3 Phase 8: the company career sites: the sentinel's registration and the injection. */
  const sites = createSites({ local, session, scripting: platform.scripting, permissions: platform.permissions,
    limit: createRateLimit(RECOGNISED_LIMIT.count, RECOGNISED_LIMIT.windowMs, now), now, tailorit: origin,
    // The Phase 8 review (P1/B8): every tab's top frame told site/stop, by its id alone.
    stopPages: async () => {
      const ids = (await platform.tabs.ids?.()) ?? [];
      await Promise.all(ids.map((tabId) => platform.tabs.sendToFrame(tabId, { v: 1, type: 'site/stop' }, { frameId: 0 })
        .catch(() => undefined)));
    },
    ...(__E2E__ ? { note: (event) => noteE2e(event) } : {}) });
  /** v5 p1-shell: the sidebar on the page (sidebar.ts): its bundle, its ports, the toolbar icon and the header's notes. */
  const onPage = async () => (await settings.get()).panel === 'page';
  const sidebar = createSidebar({ scripting: platform.scripting, local, onPage,
    limit: createRateLimit(SIDEBAR_LOAD_LIMIT.count, SIDEBAR_LOAD_LIMIT.windowMs, now) });
  /** v5 p2-fill (PLAN decision 14): the page patches, run in a frame's page world as a run begins there. */
  const pagePatches = createPagePatches({ scripting: platform.scripting, session,
    limit: createRateLimit(PAGE_PATCHES_LIMIT.count, PAGE_PATCHES_LIMIT.windowMs, now) });
  /** 2026-12-10 (wave 2 F4; D2): a hidden document's waits, timed by the worker's own timers (wake.ts). */
  const wake = createWake(timers);
  /** 2026-12-10 (wave 2 F4; D2, background FX2): a hidden frame's frame check, judged in the pages around it. */
  const frameShown = createFrameShown({ session,
    ...(platform.scripting.everyFrame === undefined ? {} : {
      everyFrame: (tabId, func, args) => platform.scripting.everyFrame!(tabId, func, args) }),
    limit: createRateLimit(FRAME_SHOWN_LIMIT.count, FRAME_SHOWN_LIMIT.windowMs, now) });
  /** v5 p1-shell: Chrome opens the side panel on the toolbar icon's click only while the panel's place is the side
   *  panel; on the page, the click comes to the action's listener below. */
  const placeIcon = async () => {
    await platform.sidePanel.openOnActionClick(!(await onPage())).catch(() => undefined);
  };
  /** jr6: Settings › Sign-up Information's messages, and Sign-in mode's guard (signup.ts). */
  const signup = createSignup({ vault: signupVault, settings, server, local,
    scopes: async () => (await keeper.current())?.scopes ?? [],
    // The box's first email while none is saved (coordinator decision 3): the TailorIT profile's, read for it when the
    // worker holds none (the jr6 review, R9: one GET /profile as the person opens the card, the cache's after); else the
    // account's as read already, which TailorIT answers an empty profile email as (the page adds the account's own).
    suggestedEmail: async () => {
      if (!(await auth.connected())) return null;
      const profile = await profileCache.get().catch(() => null);
      const own = profile?.ok === true ? profile.value.profile.contact.email : '';
      return own !== '' ? own : auth.knownAccountEmail();
    },
    changed: async ({ settings: modes }) => {
      // Every frame hears whether a password may be typed (ContentSettings.typeSignIn), and Sign-in as it acts.
      await pushNow();
      reports.tellPanels('signup');
      if (modes) reports.tellPanels('settings');
    } });
  /** v3 Phase 5: Sign-in mode Auto's credential, for a paused run's top frame. jr6: from this browser's Sign-up
   *  Information (signup-vault.ts), never TailorIT's. */
  const signIn = createSignIn({ vault: signupVault, session, now,
    // v4: Auto, or the tab's Sign up & Autofill grant (sign-up.ts), every other rule held; the v4 review (M1): the
    // grant's for a frame of the origin it was given for alone. jr6: Manual types a saved password, pressing nothing;
    // the jr6 review (sec-3): never in the auto-apply agent's tab, where nobody is there to press it (its settings say
    // so too: contentSettingsOf), and its Auto ('agent') is never typed for a person after a press (sign-in.ts).
    signInAct: async (tabId, origin) => {
      if (!(await auth.disclosed())) return null;
      const unattended = await agent.ownsTab(tabId);
      if ((await settings.get()).modes.signIn === 'auto' || signUps.live(tabId, origin)) return unattended ? 'agent' : 'auto';
      return unattended ? null : 'type';
    },
    // core-x, item 3: a subframe that claims the tab's application signs in as a top frame does (frames.ts).
    claimFrame: async (tabId) => claimFrameOf(await framesOfTab(session, tabId)),
    // 2026-12-10 (FIX-1, the privacy review's finding 1): an embedded claim frame only while the pages around it show
    // it (frame-shown.ts, the frame elements read in every frame of the tab).
    frameSeen: (tabId, frameId) => frameShown.inTab(tabId, frameId),
    // jr6: no password to use (none saved, or one that can no longer be read, which was removed): Sign-in Auto, which
    // needs one, goes back to Manual (the jr6 review, sec-9: `none` too), and the card says so (R12).
    missing: async (why) => {
      const reverted = await signup.passwordMissing(why);
      if (why === 'gone' || reverted) {
        await pushNow();
        reports.tellPanels('signup');
      }
      if (reverted) reports.tellPanels('settings');
    },
    // jr6 SHELL-A (BUILD D-d): an email gate's email where none is saved in Sign-up Information: the TailorIT profile's
    // contact email, as the run's plan reads it (the profile cache's), never a password. jr6 ifix SEC-3 (the jr6
    // integration review; the coordinator: keep the fetch): read as any Autofill reads the profile, from the worker's
    // memory, else fetched from TailorIT (GET /profile and its saved answers) when it holds none, as after five idle
    // minutes (profile-cache.ts PROFILE_IDLE_MS); not connected, nothing is fetched (signup-worker.test.ts pins it).
    profileEmail: async () => {
      const profile = await profileCache.get().catch(() => null);
      const own = profile?.ok === true ? profile.value.profile.contact.email : '';
      return own === '' ? null : own;
    } });
  /** core-x, items 7 and 14: the tabs' chains (chain.ts). */
  const chains = createChains({ session, now, tabs: platform.tabs, timers }); // jr6 SHELL-B: the step facts' handing
  /** Every frame with a form hears the settings as they act now for it (settings/changed): the agent's tab's documents
   *  the agent's, each as contentSettingsFor builds them for its application and document (the audit's m1: Submit stays
   *  on Manual in every document but the one the job's Submit was pressed in). */
  const pushNow = async () => pushSettings({ session, tabs: platform.tabs },
    (frame) => contentSettingsFor(frame.tabId, frame.applicationKey, frame.documentId, frame.origin));
  const beginDeps = {
    jobs,
    knownForms,
    generation: () => keeper.generation,
    storageAccess: () => state.storageAccess,
    connected: () => auth.connected(),
    limit: beginLimit,
    profiles: profileCache,
    server,
    runs,
    runStates,
    policy,
    settings,
    core,
  };
  // The autofill engine: the reference's site fillers (engine/README.md), begun as run/begin begins a content script's
  // run, answered by the planner under that run, its files and searches from TailorIT and the site.
  const frameScripting: FrameScripting = createClosedScripting<unknown[]>();
  engineService = createEngineService({
    scripting: platform.scripting,
    session,
    timers,
    now,
    newId: () => toBase64Url(platform.randomBytes(16)),
    // 2026-12-10 (the audit's B-9): a fill its filler began itself, adopted, on the tab's budget for those alone.
    begin: async (from, applicationKey, options) => {
      const begun = await beginRun({ ...beginDeps, settings: { ...settings,
        content: () => contentSettingsFor(from.tabId, applicationKey, from.documentId, originOf(from.url)) } },
        { v: 1, type: 'run/begin', applicationKey, trigger: 'panel', dryRun: false }, from,
        { adopted: options?.adopted === true });
      if (!begun.ok) return begun;
      // 2026-12-10 (FIX-1, the privacy review's finding 6): the pay context only where the posting's AI policy is read
      // and lets the AI answer (engine/service.ts enginePayWithheld).
      const withheld = enginePayWithheld(begun.data.policy, begun.data.settings.llm.whenForbidden);
      // 2026-12-10 (the lead): a posting that forbids AI, filled from the profile only: no AI at all (engineNoAi).
      const noAi = engineNoAi(begun.data.policy, begun.data.settings.llm.whenForbidden);
      return { ok: true, data: { runId: begun.data.runId, ...(withheld ? { payWithheld: true as const } : {}),
        ...(noAi ? { noAi: true as const } : {}) } };
    },
    runs,
    profiles: profileCache,
    planner,
    server,
    letters,
    countryName: (alpha2) => countryNameOf(core, alpha2),
    chooseResume,
    resumeFacts,
    // 2026-12-15: "Apply without resume" for the tab's application: the engine's fill attaches no file either.
    withoutResume: (tabId, applicationKey) => jobs.without(tabId, applicationKey),
    putReport: (message, from) => reports.put(message, from),
    ...(options.engineReference === undefined ? {} : { reference: options.engineReference }),
    search: { fetch: (input, init) => fetch(input, init), timers },
    // 2026-12-07: Rippling's Google Places and a site's same-origin search, made in the frame that asked.
    pageSearch: (from) => pageSearchOf(frameScripting, from),
    // 2026-12-10 (password FX1, iCIMS FX4; L3): the Sign-up Information email, kept in the clear (signup-vault.ts), read
    // with nothing decrypted: the fillers' registration email (structured.ts jobSiteEmail: else the profile's). The
    // password never goes to the engine: TailorIT's own sign-in (sign-in.ts) is the only thing that types it.
    registrationEmail: async () => {
      const held = await signupVault.status();
      return held.set && held.email !== null ? held.email : '';
    },
    // 2026-12-10 (the audit's S3-02): a filler's own fill of its next page goes on as the person's run only under After
    // page turn Auto, as the settings act in the frame's tab (the agent's: Auto), and never after a dry run's press there.
    // 2026-12-10 (the audit's review, B-4, B-12): the settings of the application the run goes on with (the run it
    // continues), and never within SUBMIT_ARM_MS of a Submit pressed in the tab (D11).
    mayGoOn: async (from, applicationKey) => engineMayGoOn({
      dryRun: latestReport(await reports.ofTab(from.tabId))?.mode === 'dry-run',
      submitArmed: await submitArmedInTab(from.tabId),
      afterPageTurn: (await contentSettingsFor(from.tabId, applicationKey, from.documentId, originOf(from.url)))
        .modes.afterPageTurn }),
    // 2026-12-10 (the audit's review, B-4): a run's lookup carried to the fill adopted after it, within one token.
    generation: () => keeper.generation,
    // 2026-12-16 (docs/SPEC-AMENDMENTS.md §64): the person's Advanced settings for the page's platform, as they are now.
    fillChoices: async (platformOfPage) => {
      const at = advancedFillPlatform(platformOfPage);
      return at === null ? null : { ...(await settings.get()).advanced.fill[at] };
    },
  });
  // 2026-12-10 (the audit's S2-01 = S5-02): a Submit armed where the engine owned the frame, whose page after submitting
  // loads as a new document of the tab: read by the engine's success rules (engine-confirm.ts), taken as its
  // confirmation page (submissions.ts engineConfirmed).
  const engineConfirm = createEngineConfirm({
    waiting: (tabId) => submitted.engineWaiting(tabId),
    frames: async (tabId) => {
      const listed = platform.scripting.frames === undefined ? null : await platform.scripting.frames(tabId);
      if (listed !== null) return listed;
      const top = await platform.scripting.topDocument(tabId);
      return top === null ? [] : [{ frameId: 0, ...top }];
    },
    mayEnter: engineMayEnter,
    // 2026-12-10 (the audit's review, C-1): when the document began (its time origin), read in the isolated world.
    startedAt: async (tabId, frame) => {
      const at = await frameScripting.run(tabId, { frameId: frame.frameId, documentId: frame.documentId },
        () => performance.timeOrigin, []);
      return typeof at === 'number' ? at : null;
    },
    confirm: async (frame, site, armedHref) => engineService === null ? null
      : engineService.confirm(frame, site, armedHref),
    confirmed: (applicationKey, from, ruleId) => submitted.engineConfirmed(applicationKey, from, ruleId),
    // 2026-12-10 (the audit's review, C-2): the run hears it: the arming document (submit/taken), else its RunState.
    taken: (tabId, arm) => engineTaken(tabId, arm, { runStates, now,
      done: (applicationKey) => accepts.done(applicationKey, now()),
      tell: async (toTab, target, applicationKey) => {
        try {
          const answer = await platform.tabs.sendToFrame(toTab, { v: 1, type: 'submit/taken', applicationKey }, target);
          return (answer as { ok?: unknown } | null | undefined)?.ok === true;
        } catch {
          log('frame.unreachable');
          return false;
        }
      } }),
    allowed: async () => engineOn && engineService !== null && await engineAllowed(),
    // 2026-12-10 (the audit's review, C-5): a document whose read found nothing is read once more, a moment later.
    after: (ms, run) => timers.after(ms, run),
  });
  const ownId = platform.runtime.id;
  const ownPagesPrefix = platform.runtime.getURL('/');
  /** Settles once Chrome answered the access-level call (set below, before anything can be delivered). */
  let accessReady: Promise<void> = Promise.resolve();
  /** What a content message waits for: the access level, and (the audit's M1) the side panel's choices read back from
   *  storage.session, so a run begun after Chrome stopped the idle worker attaches what the person chose. */
  const contentReady = () => Promise.all([accessReady, jobs.ready]).then(() => undefined);

  /** A frame's document that is gone (the frame loaded another, or the check found it gone): what that document
   *  reported and began goes. Only that document's: a page the frame shows again from the back/forward cache, which
   *  says no hello, keeps its run and report. */
  async function forgetDocument(tabId: number, frameId: number, documentId: string | null): Promise<void> {
    jobs.forgetDocument(tabId, frameId, documentId);
    closedChecks.forgetDocument(tabId, frameId, documentId); // v3.0 X1-EXT
    await Promise.all([reports.forgetDocument(tabId, frameId, documentId), runs.forgetDocument(tabId, frameId, documentId),
      submitted.forgetDocument(tabId, frameId, documentId)]);
  }

  /** One lock per tab for the frame registry: a frame registering and a sweep forgetting one never interleave. */
  const frameLocks = createKeyedQueue();
  const lockTab = <T>(tabId: number, task: () => Promise<T>) => frameLocks.run(`${tabId}`, task);
  const sweepTab = createFrameSweep({
    session,
    tabs: platform.tabs,
    timers,
    lock: lockTab,
    async forget(tabId, frameId, documentId) {
      await forgetFrames(session, tabId, [frameId]);
      await forgetDocument(tabId, frameId, documentId);
      // The page state may have changed with it (v2: the side panel's strip and card).
      await reports.pageChanged(tabId);
    },
  });

  /**
   * The check a panel's read or watch sets off: all of the tab's frames, because a page that holds none of ours says
   * no hello (a company page that embedded a form, left for a page without one). It runs in the background, one at a
   * time per tab; a report it removes reaches the panel port as a change.
   */
  const checking = new Set<number>();
  function checkTab(tabId: number): void {
    if (checking.has(tabId)) return;
    checking.add(tabId);
    void sweepTab(tabId).catch(() => undefined).finally(() => checking.delete(tabId));
  }

  /** Whether a Submit of `applicationKey` was pressed in the tab's document `documentId` within KEEP_KEY_AFTER_PRESS_MS
   *  (its arm, submissions.ts: kept in storage.session, so a worker restart keeps it). */
  async function pressedLately(tabId: number, applicationKey: string, documentId: string | null): Promise<boolean> {
    const arm = (await session.get(`${SUBMIT_ARM_PREFIX}${tabId}|${applicationKey}`)) as
      { at?: unknown; documentId?: unknown } | undefined;
    return typeof arm?.at === 'number' && now() - arm.at <= KEEP_KEY_AFTER_PRESS_MS
      && (arm.documentId ?? null) === documentId;
  }

  /** 2026-12-10 (the owner's D11: "not after a Submit"): whether a Submit of `applicationKey` was pressed in the tab, in
   *  any of its documents, within SUBMIT_ARM_MS (its arm, submissions.ts): a run resting at review goes on by itself at
   *  the next document showing another step only where none was (runstate/get's `submitted`). */
  async function submitArmedLately(tabId: number, applicationKey: string): Promise<boolean> {
    const arm = (await session.get(`${SUBMIT_ARM_PREFIX}${tabId}|${applicationKey}`)) as { at?: unknown } | undefined;
    return typeof arm?.at === 'number' && now() - arm.at >= 0 && now() - arm.at <= SUBMIT_ARM_MS;
  }

  /** 2026-12-10 (the audit's review, B-12): whether a Submit was pressed in the tab, for any application, within
   *  SUBMIT_ARM_MS (its arms, submissions.ts): the engine's own runs then go on by themselves no more
   *  (engineMayGoOn). */
  async function submitArmedInTab(tabId: number): Promise<boolean> {
    const arms = await session.getMany(`${SUBMIT_ARM_PREFIX}${tabId}|`);
    return Object.values(arms).some((arm) => {
      const at = (arm as { at?: unknown } | undefined)?.at;
      return typeof at === 'number' && now() - at >= 0 && now() - at <= SUBMIT_ARM_MS;
    });
  }

  /** Whether a frame may speak for this application (its key's platform is the frame host's). */
  const fits = (applicationKey: string, from: ContentChannel) => keyFitsFrame(applicationKey, from.url);

  // ── snapshot build 2026-11-06 (core-x, items 3, 6, 7 and 14) ──
  /** The chain a hello's page takes (background/chain.ts): the same document's chain, kept; a top chain page's by its
   *  referrer's hash, a subframe's by its company's one claimed portal frame in the tab (the security fix of
   *  2026-11-06, S4: the registry alone, no token); none for a private tab or any other page. */
  async function chainOfHello(message: Extract<ContentMessage, { type: 'frame/hello' }>, from: ContentChannel,
    held: FrameEntry | null): Promise<FrameChain | undefined> {
    if (held !== null && held.documentId === (from.documentId ?? null)) {
      const kept = chainOf(held);
      if (kept !== undefined) return kept;
    }
    // ── jr7 CHAIN-7 (PC7-03): a top pair page (Paycom's application) takes its tab's latest posting press, whatever its
    // hello names (chain.ts inheritPair; Chrome's address for the frame, never the page's word) ──
    if (from.frameId === 0 && from.incognito !== true && URL.canParse(from.url)
      && chainPageOf(new URL(from.url))?.pair === true) {
      return (await chains.inheritPair(from.tabId, { url: from.url, documentId: from.documentId ?? null })) ?? undefined;
    }
    // ── end jr7 CHAIN-7 ──
    if (message.chain === undefined || from.incognito === true) return undefined;
    const frame = { url: from.url, documentId: from.documentId ?? null, frameId: from.frameId };
    const inherited = 'from' in message.chain
      ? (from.frameId === 0 ? await chains.inheritTop(from.tabId, frame, message.chain.from) : null)
      : await chains.inheritFrame(from.tabId, frame, () => framesOfTab(session, from.tabId));
    return inherited ?? undefined;
  }

  /** The frame as TailorIT is asked about it (core-x, items 6 and 7): a frame whose document took its application from
   *  the tab's chain is named by that application's canonical address, never its own (a session token, the person's
   *  iCIMS id); any other by its own, which server-client.ts names by tailoritAddressOf. */
  function tailoritFrom<T extends { url: string }>(from: T,
    entry: Pick<FrameEntry, 'chained' | 'chainUrl' | 'tailoritUrl'> | null): T {
    if (entry?.chained === true && entry.chainUrl !== undefined) return { ...from, url: entry.chainUrl };
    // jr7 AUTO-7 (ICIMS7-11, D-6): a Jibe page's iCIMS posting, as the worker's own check took it.
    return entry?.tailoritUrl !== undefined ? { ...from, url: entry.tailoritUrl } : from;
  }

  /** tailoritFrom, with the frame's entry read from the registry (the same document's only). */
  async function tailoritFromNow<T extends ContentChannel>(from: T): Promise<T> {
    const entry = await frameEntry(session, from.tabId, from.frameId);
    return tailoritFrom(from, entry !== null && entry.documentId === (from.documentId ?? null) ? entry : null);
  }

  // ── jr7 CHAIN-7 (PC7-03; background/chain.ts notePair) ──
  /** The tab's top frame, in its registered document, pressed (its Apply, the agent's entry, its sign-in step) or
   *  changed its dialog: kept as its tab's latest posting press where a pair page of its family may take it (Paycom's
   *  posting). Nothing for any other frame, document or a private tab. */
  function notePairNow(from: ContentChannel): void {
    if (from.frameId !== 0 || from.incognito === true) return;
    void (async () => {
      const entry = await frameEntry(session, from.tabId, 0);
      if (entry === null || entry.documentId !== (from.documentId ?? null)) return;
      await chains.notePair(from.tabId, entry, from.url);
    })().catch(() => undefined);
  }
  // ── end jr7 CHAIN-7 ──

  /** The tab's top frame, when it is one of ours: the one that draws the launcher at the page's edge (v3 Phase 3). */
  /** The tab's top frame of ours: frame 0, whatever a frame's hello said of itself. */
  async function topFrameOf(tabId: number) {
    return (await framesOfTab(session, tabId)).find((frame) => frame.frameId === 0) ?? null;
  }

  /** Sends one message to the tab's top frame of ours, if there is one; a frame that cannot be reached is skipped. */
  async function tellTopFrame(tabId: number, message: unknown): Promise<void> {
    const top = await topFrameOf(tabId);
    if (top === null) return;
    try {
      await platform.tabs.sendToFrame(tabId, message, frameTarget(top));
    } catch {
      log('frame.unreachable');
    }
  }

  /**
   * jr6 apply F3a: what a frame/wall of a tab's application frame (wallFrameOf, in its registered document) does to the
   * tab's grant (sign-up.ts), and to its card:
   * - its refusal, newly said, ends an entry grant that reached its document (item 2);
   * - a wall or a choice with no form, after a press of the grant, in a document the grant has not reached: one
   *   run/start there (takeStep, AF-3), with Sign up & Autofill's signIn where the grant holds it (item 3);
   * - the line P review (P-B1): a word without `entering`, after a press, from a document the grant reached: the frame's
   *   entry is over there (a wall or a choice its press drew in place, which it took or left to the person), so the
   *   tab no longer says it waits for that press (settled; a press whose document went still waits, ENTRY_WAITING_MS);
   * - a top frame with no form whose document first says its adapter offers the site's own Apply (ADP's job details,
   *   apply-b-new-2) is the tab's card frame (frames.ts cardFrameOf): the job chosen follows its application, and its
   *   card is looked up once, as on load (lookupOnLoad, the connection, the disclosure).
   */
  async function entryWords(message: Extract<ContentMessage, { type: 'frame/wall' }>, from: ContentChannel,
    before: FrameEntry | null, entry: FrameEntry): Promise<void> {
    const frames = await framesOfTab(session, from.tabId);
    const application = wallFrameOf(frames);
    if (application !== null && application.frameId === entry.frameId && application.documentId === entry.documentId) {
      if (entry.entryRefused === true && before?.entryRefused !== true && signUps.refused(from.tabId, entry)) {
        void pushTab(from.tabId).catch(() => undefined);
      }
      if (message.wall !== null || message.choice === true) {
        const step = signUps.takeStep(from.tabId, entry, message.wall !== null ? 'wall' : 'choice');
        if (step !== null) {
          void Promise.resolve().then(() => platform.tabs.sendToFrame(from.tabId, { v: 1, type: 'run/start',
            dryRun: false, ...(step.signIn ? { signIn: true as const } : {}) }, frameTarget(entry)))
            .catch(() => log('frame.unreachable'));
        }
      }
      // The line P review (P-B1): the frame says no longer that it is entering (its entry ended in this document).
      if (message.entering !== true) signUps.settled(from.tabId, entry);
    }
    // 2026-12-16: an application's own page (FrameEntry.application) had its card loaded at its hello already.
    if (entry.frameId === 0 && entry.entrySaid === true && before?.entrySaid !== true && entry.posting !== true
      && entry.confirmation !== true && entry.application !== true && cardFrameOf(frames)?.frameId === entry.frameId) {
      jobs.applicationShown(from.tabId, entry.applicationKey ?? null);
      if (lookupOnLoad && (await auth.connected()) && (await auth.disclosed())) {
        void jobs.loadCard(from.tabId, tailoritFrom(from, entry)).catch(() => undefined);
      }
    }
  }

  /** 2026-12-10 (FIX-1, the privacy review's findings 2 and 3): whether a document's start-up read may take a run
   *  carried from another tab (D4's adopt): never in the auto-apply agent's tab (Run auto-apply's job is never the
   *  person's, and its window's settings never reach a run of theirs: PRIVACY.md), and only in the tab's top frame or
   *  in a claim frame below a wrapper of its own origin (iCIMS's iframe#icims_content_iframe), as the registry holds
   *  this document: never an application framed on another site's page (`embedded`), nor a chained IForm leaf. */
  async function adoptsHere(from: ContentChannel): Promise<boolean> {
    if (await agent.ownsTab(from.tabId).catch(() => true)) return false;
    if (from.frameId === 0) return true;
    const entry = await frameEntry(session, from.tabId, from.frameId);
    if (entry === null || entry.documentId !== (from.documentId ?? null) || entry.claimed !== true
      || entry.embedded === true || entry.chained === true) return false;
    const top = await frameEntry(session, from.tabId, 0);
    return top !== null && top.origin === entry.origin;
  }

  /** 2026-12-10 (wave 2 F4; the owner's D4, F3's open issue): the application's run was carried away from `tabId` to
   *  the tab the email's link opened (runstate-store.ts adopt): every frame of ours there hears it (run/carried), and
   *  the one whose run it is ends that run quietly (FIX-1: whatever that run is doing). */
  async function tellCarried(tabId: number, applicationKey: string): Promise<void> {
    const frames = await framesOfTab(session, tabId);
    let reached = 0;
    await Promise.all(frames.map(async (frame) => {
      try {
        await platform.tabs.sendToFrame(tabId, { v: 1, type: 'run/carried', applicationKey }, frameTarget(frame));
        reached += 1;
      } catch {
        log('frame.unreachable');
      }
    }));
    log('runstate.carried-told', { frames: reached });
  }

  /** The launcher's prefs changed for the tab's top frame's site: every frame of the tab hears them. `shown`: the
   *  person asked for it back, which undoes "Hide until next visit" too. */
  async function tellLauncherPrefs(tabId: number, shown = false): Promise<void> {
    const frames = await framesOfTab(session, tabId);
    await Promise.all(frames.map(async (frame) => {
      try {
        await platform.tabs.sendToFrame(tabId, { v: 1, type: 'launcher/prefs', launcher: await launchers.prefsFor(frame.origin),
          ...(shown ? { shown: true as const } : {}) }, frameTarget(frame));
      } catch {
        log('frame.unreachable');
      }
    }));
  }

  // ── Listeners, registered synchronously ─────────────────────────────────────────────────────────────────────────
  platform.runtime.onMessage(
    createRouter({
      ownId,
      ownPagesPrefix,
      contentGate: { ready: () => contentReady(), except: UNGATED },
      // v3 Phase 8: the frames off the ATS hosts the worker injected, and the sentinel's page/recognised.
      injected: sites.injected,
      // The Phase 8 review (B6): a company page's "open review" after a restart opens the side panel inside its click.
      openSidePanel: (tabId) => void openSidePanel(platform, tabId),
      // v5 p1-shell: the sidebar's page messages, from the tab's top frame, while the panel shows on the page.
      // v5 p1-shell (the review's S1 and S7): what the sidebar may not ask, and its lookups once it opened by itself.
      sidebar: { open: onPage, vet: createSidebarVet({ settings: () => settings.get(), disclosed: () => auth.disclosed(),
        lookupOnLoad }) },
      content: {
        ping: async () => ok({ pong: true as const }),
        'frame/hello': async (message, from) => {
          // The audit's S-6: a private (incognito) tab's runs are kept for it alone, in storage.session, before any of
          // its runs can begin.
          if (from.incognito === true) await runStates.markPrivate(from.tabId);
          // jr7 AUTO-7 (ICIMS7-11, D-6): the address a Jibe page names for TailorIT, checked here against its own.
          // 2026-12-11: a form-less top frame that names none, a company page's own posting, read here (frames.ts
          // ownPostingOfPage), as its site adapter named it before; its answer says so (`named`).
          const ownRead = message.tailoritAddress === undefined && !message.hasForm;
          const tailoritUrl = from.frameId !== 0 ? null : ownRead ? ownPostingOfPage(from.url)
            : message.tailoritAddress === undefined ? null : checkedTailoritAddress(from.url, message.tailoritAddress);
          const named = ownRead && tailoritUrl !== null;
          if (message.tailoritAddress !== undefined && tailoritUrl === null) log('tailorit.address-refused');
          const { previous, entry } = await lockTab(from.tabId, async () => {
            const held = await frameEntry(session, from.tabId, from.frameId);
            // The same document at an address no parser reads keeps the application it last showed only shortly after
            // a Submit pressed in it (its confirmation drawn in place: still that application's); otherwise (a board
            // the page moved on to) it is no application's (the audit's m6).
            const keep = held !== null && held.documentId === (from.documentId ?? null) && held.applicationKey !== undefined
              && (await pressedLately(from.tabId, held.applicationKey, held.documentId)) ? held.applicationKey : undefined;
            // core-x, items 7 and 14 (background/chain.ts): a page whose address names no job takes the application of
            // the claimed page it was reached from, by the tab's chain; the same document's later hellos keep it.
            const chain = await chainOfHello(message, from, held);
            // v4: the same document keeps the wall its frame/wall last said.
            const same = held !== null && held.documentId === (from.documentId ?? null);
            return { previous: held, entry: await registerFrame(session, { ...from, isTop: message.isTop,
              hasForm: message.hasForm, nav: message.nav, ...(message.letter === true ? { letter: true } : {}),
              ...(keep === undefined ? {} : { keepKey: keep }),
              ...(message.wraps === true ? { wraps: true } : {}), ...(message.claimed === true ? { claimed: true } : {}),
              ...(message.embedded === true ? { embedded: true } : {}), // 2026-12-10 (password FX4)
              ...(chain === undefined ? {} : { chain }),
              ...(same && held.wall !== undefined ? { wall: held.wall } : {}),
              ...(same && held.choice === true ? { choice: true } : {}),
              ...(same && held.waits !== undefined ? { waits: held.waits } : {}),
              // v5 p2-fill: and its posting's own Apply; jr6 apply F3a: its press under way (until its form shows),
              // and (at the same address) the entry it said, for its card.
              ...(same && held.entry === true ? { entry: true } : {}),
              ...(same && held.entering === true && !message.hasForm ? { entering: true } : {}),
              ...(same && held.entrySaid === true && navOf(held) === (message.nav ?? 0) ? { entrySaid: true } : {}),
              ...(tailoritUrl === null ? {} : { tailoritUrl }) }, // jr7 AUTO-7 (ICIMS7-11)
            now()) };
          });
          // core-x, items 7 and 14: a top document with an application is the tab's chain from now on; a portal frame
          // whose pages frame chain pages keeps its application's canonical address for them (the security fix of
          // 2026-11-06, S4: no token, nothing handed to a page).
          if (from.frameId === 0 && entry.applicationKey !== undefined && from.incognito !== true) {
            await chains.noteTop(from.tabId, { url: from.url, documentId: entry.documentId,
              applicationKey: entry.applicationKey, ...(entry.chainUrl === undefined ? {} : { applicationUrl: entry.chainUrl }) });
          }
          if (entry.applicationKey !== undefined && entry.chained !== true && from.incognito !== true) {
            await chains.notePortal(from.tabId, { frameId: entry.frameId, documentId: entry.documentId,
              applicationKey: entry.applicationKey, url: from.url,
              ...(message.childOrigins === undefined ? {} : { childOrigins: message.childOrigins }) }); // jr7 CHAIN-7 (ICIMS7-01)
          }
          // jr6 SHELL-B (ICIMS-17): a leaf frame's document the chain keyed now hears its portal's step facts (chain.ts).
          if (entry.chained === true && (previous?.chained !== true || previous.documentId !== entry.documentId)) {
            void chains.leafChained(from.tabId, entry, () => framesOfTab(session, from.tabId)); // jr6 SHELL-B
          }
          const newDocument = previous === null || previous.documentId !== entry.documentId;
          // The document it left goes; anything this document began before its hello stays.
          if (previous !== null && newDocument) await forgetDocument(from.tabId, from.frameId, previous.documentId);
          // v3.9 FIX-EXT (ext-M1): the same document names TailorIT another posting (a company page's embedded board
          // shows another posting, by its frame or the page's own ?gh_jid=, while the page's own address keeps its
          // application): its card, its closed check and the choices made for it are the other posting's, so they go
          // and the card is read again, as at a move to another application.
          const otherPosting = previous !== null && !newDocument && previous.tailoritUrl !== entry.tailoritUrl;
          if (otherPosting) {
            jobs.forgetDocument(from.tabId, from.frameId, entry.documentId);
            closedChecks.forgetDocument(from.tabId, from.frameId, entry.documentId);
            jobs.otherPosting(from.tabId, entry.applicationKey ?? null);
          }
          // A single-page application moved the frame to another address in the same document (v2): its job card is
          // another posting's now, so it goes and is read again; the document's run and report stay (the content
          // script ends a run whose application changed).
          if (previous !== null && !newDocument && navOf(previous) !== navOf(entry)) {
            // The same application at another address (its confirmation drawn in place, Ashby's tabs) keeps its card,
            // when Chrome's address for the frame follows its moves (the tab's own); a subframe's may be its first.
            if (!otherPosting && (previous.applicationKey !== entry.applicationKey || from.addressFrom !== 'tab')) {
              jobs.forgetDocument(from.tabId, from.frameId, entry.documentId);
              closedChecks.forgetDocument(from.tabId, from.frameId, entry.documentId); // v3.0 X1-EXT
            }
            // What the document saw submitted goes too, unless the address is the same application's (its confirmation
            // page, drawn in place: the review, 20).
            await submitted.moved(from.tabId, from.frameId, entry.documentId,
              from.addressFrom === 'tab' ? entry.applicationKey ?? null : null);
          }
          // The job chosen and "Apply without resume" follow the application the tab's card frame shows (the review,
          // M2): another application lets them go; its posting page, application page or confirmation keep them
          // (2026-12-16: its sign-in step too, FrameEntry.application).
          if (entry.hasForm || entry.posting === true || entry.confirmation === true || entry.application === true) {
            const card = cardFrameOf(await framesOfTab(session, from.tabId));
            if (card !== null && card.frameId === entry.frameId) jobs.applicationShown(from.tabId, entry.applicationKey ?? null);
          }
          // A document the registry has not seen may mean others went (a top frame's new page takes its subframes).
          // The sweep asks them in the background, so the hello is answered at once.
          if (newDocument) void sweepTab(from.tabId, from.frameId).catch(() => undefined);
          // The side panel's strip and card follow what the tab holds now (v2).
          void reports.pageChanged(from.tabId).catch(() => undefined);
          log('frame.registered', { frameId: entry.frameId, top: entry.isTop });
          // v3.9.2 (TailorIT's plan E5-d X-add; the owner: "greenhouse, or ashby embedded job should be applied by
          // auto-fill extension as well. but server will recognize this job real embedded greenhouse or embedded ashby
          // link (not career page link)"): a company page's top frame naming the posting of the Greenhouse or Ashby board
          // it embeds (its tailoritUrl as checkedTailoritAddress took it: the board's own posting address, never the
          // page's) has that posting sent for TailorIT to add, under every rule of the automatic adds (auto-add.ts: the
          // setting, the connection's jobs:add, the disclosure, never a private window, once a day for each posting, four a
          // minute), once for each posting a document names. v392 FIX-EXT2 (DX2): the disclosure is 19, whose clause says
          // so: a browser that acknowledged 18 alone sends nothing here (nor by its tabs' addresses) until I understand.
          if (options.autoAdd !== false && from.frameId === 0 && entry.tailoritUrl !== undefined
            && (newDocument || previous?.tailoritUrl !== entry.tailoritUrl)
            && boardPostingAddress(entry.tailoritUrl) !== null) {
            void autoAdd.tabAddress(from.tabId, entry.tailoritUrl, from.incognito === true).catch(() => undefined);
          }
          // v3 Phase 5: the agent's window: a form's document gets the agent's run, a posting's its entry. jr7 AUTO-7
          // (ICIMS7-04): with the step its adapter reads as the person's by design. 2026-12-10 (L2): never a platform's
          // own sign-in (an identity page): its wall signs in under Sign-in Auto, and the job's tab goes back to its
          // portal after it (its wait, AGENT_FORM_WAIT_MS, then the identity host's own rule, AUTO7-05, as before).
          const handOver = message.handOver;
          if (message.identity !== true) void agent.hello(from.tabId, entry, { handOver }).catch(() => undefined);
          // jr7 AUTO-7 (ICIMS7-04 (3)): a Submit armed before that step waits SUBMIT_ARM_MS for its confirmation.
          if (handOver !== undefined && entry.applicationKey !== undefined) {
            void submitted.handedOver(from, entry.applicationKey).catch(() => undefined);
          }
          // v1.5 QX: a queued tab's page is open; its first form fills with Automatically (the top frame, or the frame
          // that claims its application, as the Sign up & Autofill start reads them).
          void (async () => {
            if (!(await queueRunner.ownsTab(from.tabId))) return;
            await queueRunner.hello(from.tabId, entry, entry.frameId === 0
              || claimFrameOf(await framesOfTab(session, from.tabId))?.frameId === entry.frameId,
            handOver === undefined ? {} : { handOver }); // jr7 AUTO-7 (ICIMS7-04)
          })().catch(() => undefined);
          // The v4 review (M1): the tab's top frame shows a document on another origin than the one a grant was given
          // for: the grant ends, and the tab's frames hear their settings again.
          if (from.frameId === 0 && newDocument && signUps.moved(from.tabId, entry.origin)) {
            void pushTab(from.tabId).catch(() => undefined);
          }
          // v4: the first form after a wall or a choice that Autofill (or Sign up & Autofill) met with no form starts its
          // run (sign-up.ts), once its hello is answered: in the top frame, or the claim frame or one of its chain
          // frames, of the grant's origin and application alone (the v4 review, M1).
          if (entry.hasForm && (newDocument || previous?.hasForm !== true)
            && (entry.frameId === 0 || agentFramesOf(await framesOfTab(session, from.tabId))
              .some((frame) => frame.frameId === entry.frameId))) {
            const take = signUps.takeFill(from.tabId, entry);
            if (take !== null) {
              void Promise.resolve().then(() => platform.tabs.sendToFrame(from.tabId, { v: 1, type: 'run/start',
                dryRun: false, ...(take.signIn ? { signIn: true as const } : {}) }, frameTarget(entry)))
                .catch(() => log('frame.unreachable'));
            }
          } else if (entry.hasForm && entry.frameId !== 0 && entry.claimed === true // jr8 ICIMS (R2)
            && (newDocument || previous?.hasForm !== true)) {
            claimsWaiting.set(from.tabId, { frameId: entry.frameId, documentId: entry.documentId }); // jr8 ICIMS (R2)
          }
          // jr8 ICIMS (R2): a company wrapper's document that says hello after its claim frame did (iCIMS's /login reloads
          // itself with its layout parameters after Apply, so the gate's frame may speak while the top's registered
          // document wraps nothing, and no claim frame could be named): that frame's form is offered the grant now, once,
          // as the agent's hello does. Only the frame document that waited so, and only until the top's next document.
          if (from.frameId === 0 && newDocument) {
            const waiting = claimsWaiting.get(from.tabId);
            claimsWaiting.delete(from.tabId);
            const claim = waiting === undefined || entry.wraps !== true ? null
              : claimFrameOf(await framesOfTab(session, from.tabId));
            if (claim !== null && claim.frameId === waiting?.frameId && claim.documentId === waiting.documentId
              && claim.hasForm) {
              const take = signUps.takeFill(from.tabId, claim);
              if (take !== null) {
                void Promise.resolve().then(() => platform.tabs.sendToFrame(from.tabId, { v: 1, type: 'run/start',
                  dryRun: false, ...(take.signIn ? { signIn: true as const } : {}) }, frameTarget(claim)))
                  .catch(() => log('frame.unreachable'));
              }
            }
          } // ── end jr8 ICIMS ──
          const connected = await auth.connected();
          // v3 Phase 3: a recognised job page (an application form of ours) is looked up as it loads, so the side
          // panel's card and match show at once; the card's own path, with its merge, rate limit and token checks.
          // v3 Phase 3b: and so is a recognised posting page with no form (frames.ts postingAddress, the worker's own
          // reading of the frame's address); 2026-12-16: and an application's own page with no form, a sign-in step's
          // (frames.ts applicationAddress), so its card shows as it loads, after a reload too.
          // The review: not until the person acknowledged the disclosure as it reads now.
          if (lookupOnLoad && (entry.hasForm || entry.posting === true || entry.application === true) && connected
            && (await auth.disclosed())) {
            void jobs.loadCard(from.tabId, tailoritFrom(from, entry)).catch(() => undefined);
          }
          // A top frame that loads beside an open side panel keeps its launcher hidden (v3 Phase 3 review): the panel's
          // panel/side came to the document before, and none comes now.
          return ok({ frameId: from.frameId, connected,
            settings: await contentSettingsFor(from.tabId, entry.applicationKey, from.documentId, entry.origin),
            launcher: await launchers.prefsFor(from.url),
            ...(from.frameId === 0 && reports.sideShows(from.tabId) ? { side: true as const } : {}),
            ...(named ? { named: true as const } : {}), // 2026-12-11
            ...(entry.chained === true && entry.applicationKey !== undefined
              ? { chained: { applicationKey: entry.applicationKey } } : {}) });
        },
        'run/begin': async (message, from) => {
          // v3 Phase 5: the agent's run only in the agent's own window, for its task's application, while it may run;
          // and every run there with the agent's settings, and the task's job and resume.
          const task = await agent.task(from.tabId, message.applicationKey);
          if (message.trigger === 'agent' && task === null) {
            log('agent.refused', { tab: false });
            return refuse('bad_message');
          }
          if (task !== null) jobs.assign(from.tabId, message.applicationKey, task.jobId, task.resumeId);
          // 2026-12-10 (the audit's review, B-3): TailorIT's own run holds the frame: no fill the engine's filler there
          // begins itself is adopted, and one being adopted ends first (run/begin's record of the frame is this one's).
          await engineService?.contentRuns({ tabId: from.tabId, frameId: from.frameId, documentId: from.documentId });
          const begun = await beginRun({ ...beginDeps, settings: { ...settings,
            content: () => contentSettingsFor(from.tabId, message.applicationKey, from.documentId, originOf(from.url)) } },
            message,
            // core-x, items 6 and 7: a chain page is looked up by its application's canonical address.
            await tailoritFromNow(from));
          // The autofill engine (engine/README.md "Steps of a run"): every run's steps, the auto-apply agent's and the
          // queue's included, are filled by the reference's site filler where one owns the frame; never a dry run's.
          if (!begun.ok || message.dryRun || engineService === null || !engineOn || !(await engineAllowed())) return begun;
          return ok({ ...begun.data, engine: true as const });
        },
        // The autofill engine's steps: only for the sender's own run, in its own document.
        'engine/fill': async (message, from) => {
          if (engineService === null || from.documentId === undefined || !(await engineAllowed())) {
            return ok({ state: 'unsupported' as const });
          }
          const record = await runs.find(message.runId, from);
          if (record === null) return refuse('expired');
          return ok({ state: await engineService.fillStep({ tabId: from.tabId, frameId: from.frameId,
            documentId: from.documentId, url: from.url }, message.runId, { noAi: message.noAi === true,
            applicationKey: record.applicationKey,
            // 2026-12-10 (wave 2, workday FX8): the run's step, so an older step's fill is never read as this one's.
            ...(message.step === undefined ? {} : { step: message.step }) }) });
        },
        'engine/attach': async (message, from) => {
          if (engineService === null || from.documentId === undefined || !(await engineAllowed())) {
            return ok({ attached: false });
          }
          if ((await runs.find(message.runId, from)) === null) return refuse('expired');
          return ok({ attached: await engineService.attach({ tabId: from.tabId, frameId: from.frameId,
            documentId: from.documentId, url: from.url }) });
        },
        'engine/poll': async (message, from) => {
          if (engineService === null || from.documentId === undefined) return ok({ state: 'gone' as const });
          return ok(engineService.pollStep({ tabId: from.tabId, frameId: from.frameId, documentId: from.documentId },
            message.runId, message.stop === true));
        },
        'plan/request': (message, from) => planner.request(message, from),
        'plan/poll': (message, from) => planner.poll(message, from),
        // Edit with AI (the owner's amendments): one field's rewrite, then plan/poll.
        'draft/rewrite': (message, from) => planner.rewrite(message, from),
        'runstate/get': async (message, from) => {
          if (!fits(message.applicationKey, from)) return refuse('bad_message');
          // 2026-12-10 (D11): with whether a Submit of it was pressed in the tab lately (a flag, for its resume).
          const submittedHere = await submitArmedLately(from.tabId, message.applicationKey);
          let runState = await runStates.get(message.applicationKey, from.tabId);
          // 2026-12-10 (wave 2 F3; the owner's D4: "afterwards the run resumes by itself, including in the new tab the
          // email link opens"; pinpoint FX10): a document's start-up read (`adopt`) with none in this tab takes the run
          // resting at the person's email step in another (runstate-store.ts adopt: same application, within
          // RESUME_AUTO_MS, never a private tab's), and the queue's job follows it here. 2026-12-10 (FIX-1, the privacy
          // review's findings 2 and 3; PRIVACY.md: "never Run auto-apply's job, whose window's settings never reach a
          // tab of the person's"): never into or out of the agent's tab, and only into a top frame or a claim frame
          // below a wrapper of its own origin (adoptsHere); the run-flow review's finding 6: only into a tab opened
          // after the run paused, from the one tab that still holds it (runstate-store.ts adopt).
          if (runState === null && message.adopt === true && from.incognito !== true && await adoptsHere(from)) {
            const carried = await runStates.adopt(message.applicationKey, from.tabId,
              { holderRefused: (tabId) => agent.ownsTab(tabId) });
            if (carried !== null) {
              runState = carried.state;
              // Before the answer: the resumed run's run/begin then names the queued job's resume here.
              await queueRunner.follow(carried.from, from.tabId, message.applicationKey).catch(() => false);
              // 2026-12-10 (wave 2 F4; F3's open issue): the tab it left is told, so its run of it ends there quietly
              // (content/runtime.ts run/carried; FIX-1: whatever it is doing), never carrying on to take the run back.
              void tellCarried(carried.from, message.applicationKey).catch(() => undefined);
            }
          }
          return ok({ runState, ...(submittedHere ? { submitted: true as const } : {}) });
        },
        'runstate/put': async (message, from) => {
          // The schema's strings are the core's branded keys (messaging/schemas.check.ts proves the shapes equal).
          const runState = message.runState as unknown as RunState;
          if (!fits(runState.applicationKey, from) || !runState.applicationKey.startsWith(`${runState.platform}:`)) {
            log('runstate.refused');
            return refuse('bad_message');
          }
          const stored = await runStates.put(runState, from.tabId, { incognito: from.incognito === true });
          // The application reached done (its confirmation page): the matches its fields still held are accepted; a
          // private tab's never are (the audit's S-6: nothing of it outlives the private session).
          if (stored.ok && runState.status === 'done') {
            if (from.incognito === true) accepts.forget(runState.applicationKey);
            else await accepts.done(runState.applicationKey, now()).catch(() => 0);
          }
          return stored;
        },
        'runstate/clear': async (message, from) => {
          if (!fits(message.applicationKey, from)) return refuse('bad_message');
          await runStates.clear(message.applicationKey, from.tabId);
          accepts.forget(message.applicationKey);
          return ok({});
        },
        // v3 Phase 3: a run's progress while it fills, for the panels only (no counters, no match cache).
        'report/live': async (message, from) => {
          const answer = await reports.put(message, from);
          if (answer.ok) void agent.reported(from.tabId).catch(() => undefined);
          if (answer.ok) void queueRunner.reported(from.tabId).catch(() => undefined); // v1.5 QX
          return answer;
        },
        'report/put': async (message, from) => {
          const answer = await reports.put(message, from);
          if (answer.ok) void agent.reported(from.tabId).catch(() => undefined);
          if (answer.ok) void queueRunner.reported(from.tabId).catch(() => undefined); // v1.5 QX
          // v4: a Sign up & Autofill grant lasts one run: it ends once the tab's run rests at review, done or stopped.
          if (answer.ok && message.report.mode === 'fill' && ['review', 'done', 'stopped'].includes(message.report.status)
            && signUps.end(from.tabId)) void pushTab(from.tabId).catch(() => undefined);
          // Which of the application's written fields still hold our value, for the accepted-match cache.
          const run = answer.ok && from.incognito !== true ? await runs.find(message.runId, from) : null;
          if (run !== null) accepts.reported(run.applicationKey, message.report);
          return answer;
        },
        'policy/hit': async (message, from) => {
          // Counted before anything else, so a page that pushes addresses is held whatever it sends.
          const retry = policyLimit.take(`${from.tabId}/${from.frameId}`);
          if (retry !== null) return { ok: false, error: 'rate_limited', retryAfterSeconds: retry };
          if (!fits(message.applicationKey, from)) return refuse('bad_message');
          return (await policy.record(message.applicationKey, message.patternId)) ? ok({}) : refuse('bad_message');
        },
        // No await before sidePanel.open: the launcher's click must still count as the person's gesture.
        'panel/open': (_message, from) => openSidePanel(platform, from.tabId),
        // The in-page panel opened or closed in this frame (Phase 6): report/update goes to it alone while it is open.
        'panel/shown': (message, from) => reports.panelShown(from, message.open),
        // The in-page panel's Save my answer (Phase 6, wave 2), for the sending frame's own field.
        'answer/save': (message, from) => answers.saveOwn(message.fieldKey, from),
        // The job card's relay (v2): the frame a job/refresh asked, with its own address as Chrome reports it.
        // core-x, items 6 and 7: a chain page is looked up, and added, by its application's canonical address.
        'job/lookup': async (_message, from) => jobs.relay('lookup', await tailoritFromNow(from)),
        'job/add': async (_message, from) => jobs.relay('add', await tailoritFromNow(from)),
        // The launcher (v3 Phase 3): its place and hiding for the sending frame's site, from the person's trusted drag
        // and click.
        // Only the top frame draws the tab (an embedded form's launcher has neither), and a person's drags and hides
        // come at a person's pace (LAUNCHER_LIMIT, per tab).
        'launcher/place': async (message, from) => {
          if (from.frameId !== 0) return refuse('bad_sender');
          const retry = launcherLimit.take(`${from.tabId}/`);
          if (retry !== null) return { ok: false, error: 'rate_limited', retryAfterSeconds: retry };
          // The audit's S-6: a private tab's drag is its page's alone (the tab keeps it while the page shows); nothing
          // of a private session is written to storage.local.
          if (from.incognito === true) {
            log('launcher.private');
            return ok({});
          }
          await launchers.place(from.url, message.top);
          return ok({});
        },
        // v3 Phase 4: a Submit pressed in the frame, and the platform's confirmation after it (submissions.ts).
        'submit/armed': async (message, from) => {
          // jr7 AUTO-7 A1 (AUTOV-01): with the frame's own address, before tailoritFrom swaps in its chain's.
          const answer = await submitted.armed(message, await tailoritFromNow(from), { url: from.url });
          // v3 Phase 5: the agent's job's one Submit (agent.ts pressed).
          if (answer.ok) await agent.pressed(from.tabId, message.applicationKey, from.documentId).catch(() => undefined);
          // jr7 AUTO-7 (AUTO7-01, D-4): a queued tab's Submit armed (Ready for you where it is the person's).
          if (answer.ok) await queueRunner.pressed(from.tabId, message.applicationKey).catch(() => undefined);
          return answer;
        },
        'submit/detected': async (message, from) => submitted.detected(message, await tailoritFromNow(from),
          { url: from.url }), // jr7 AUTO-7 A1 (AUTOV-01)
        // jr7 AUTO-7 (AUTO7-06, UP7-01, WD7-05): a page no parser reads, after a Submit this frame armed: by its own
        // address as Chrome gives it.
        'submit/after': (_message, from) => submitted.after(from),
        // v1.3 B: the armed Submit's form, held for it in memory only (submissions.ts).
        'submit/form': async (message, from) => submitted.form(message, await tailoritFromNow(from)),
        // v3 Phase 5: Sign-in mode Auto's credential, to the asking top frame alone (sign-in.ts).
        'signin/credential': (message, from) => {
          notePairNow(from); // jr7 CHAIN-7 (PC7-03): a posting's sign-in step (Paycom's "Continue To Application")
          return signIn.credential(message, from);
        },
        // Round 3 of the v3 Phase 6/7b review (X8): the agent's entry pressed in the top frame, told before the entry
        // waits on what the press brings (agent.ts entered).
        // v3 Phase 8: the sentinel's one message (sites.ts).
        'page/recognised': (message, from) => sites.recognised(message, from),
        // v5 p2-detect, the P2 review (security 1): the submit watcher, on an employer's own Oracle page whose app showed.
        'site/watch': (_message, from) => sites.watch(from),
        // s2 lists: the sending frame's host's learned lists, and one learned (learned-lists.ts), by Chrome's address;
        // with them the stored lists its adapter names (stored-lists.ts: the content script carries none of them).
        'lists/known': async (message, from) => {
          const retry = listsLimit.take(`${from.tabId}/`);
          if (retry !== null) return { ok: false, error: 'rate_limited', retryAfterSeconds: retry };
          const stored = message.stored === undefined || message.stored.length === 0 ? {}
            : { stored: storedListsOf(message.stored) };
          return ok({ lists: await learnedLists.known(from.url), ...stored });
        },
        'lists/learn': async (message, from) => {
          const retry = listsLimit.take(`${from.tabId}/`);
          if (retry !== null) return { ok: false, error: 'rate_limited', retryAfterSeconds: retry };
          // The audit's S-6: nothing of a private session is written to storage.local.
          if (from.incognito === true) {
            log('lists.private');
            return ok({});
          }
          await learnedLists.learn(from.url, message.key, message.labels);
          return ok({});
        },
        // v5 p1-shell: the sidebar's bundle, for the tab's top frame (sidebar.ts), and its link to the settings page.
        'sidebar/load': (_message, from) => sidebar.load(from),
        // v5 p2-fill: the page patches in the asking frame's page world (page-patches.ts).
        'page/patches': (_message, from) => pagePatches.load(from),
        // 2026-12-10 (wave 2 F4; D2): a content deadline started in a hidden document, answered `ms` later by the worker's
        // own timers (wake.ts; dom/time.ts setWakeSource, set by content/runtime.ts). Ungated; no rate limit is needed
        // (dom/time.ts keeps about one wake asked for per due time).
        'time/wake': (message) => wake.answer(message),
        // 2026-12-10 (wave 2 F4; D2): whether a frame of ours, its document hidden, is shown in the pages around it
        // (frame-shown.ts; content/runtime.ts frameShown asks it only while hidden).
        'frame/shown': (_message, from) => frameShown.answer(from),
        'sidebar/options': async (message, from) => {
          // jr6: the no-sign-in toast's Open in the frame that claims the tab's application (an iCIMS portal's) too, for
          // Sign-up Information alone.
          const claim = from.frameId !== 0 && message.section === SIGNUP_SECTION
            ? claimFrameOf(await framesOfTab(session, from.tabId)) : null;
          const claimed = claim !== null && claim.frameId === from.frameId
            && claim.documentId === (from.documentId ?? null) && from.reach !== 'sentinel';
          if (!sidebarChannel(from) && !claimed) return refuse('bad_sender');
          const retry = launcherLimit.take(`${from.tabId}/`);
          if (retry !== null) return { ok: false, error: 'rate_limited', retryAfterSeconds: retry };
          await platform.tabs.create(platform.runtime.getURL(`/options.html${message.section === undefined ? ''
            : `#${message.section}`}`));
          return ok({});
        },
        // 2026-12-07 (§32): the sidebar's link to the practice page (its set-up view's "See How It Works", its Settings
        // view's row): the worker opens its own page, from the tab's top frame alone, under the launcher's limit. No
        // address comes from the sender.
        'sidebar/tutorial': async (_message, from) => {
          if (!sidebarChannel(from)) return refuse('bad_sender');
          const retry = launcherLimit.take(`${from.tabId}/`);
          if (retry !== null) return { ok: false, error: 'rate_limited', retryAfterSeconds: retry };
          await platform.tabs.create(platform.runtime.getURL(TUTORIAL_PAGE));
          return ok({});
        },
        // ── v1.5 X (PLAN decisions 2 and 3): the documents' dialogs over the page, the tab's top frame alone ──
        // The preview dialog's "Open In A New Tab": the full-window page of the sender's own tab, while a preview grant of
        // that tab names the document (its dialog was shown), under panel/openDocument's limit.
        'preview/openTab': async (message, from) => {
          if (!sidebarChannel(from) || !dialogs.previewing(from.tabId, message.kind)) {
            log('document.refused', { tab: true });
            return refuse('bad_sender');
          }
          const retry = openLimit.take(`${from.tabId}/`);
          if (retry !== null) return { ok: false, error: 'rate_limited', retryAfterSeconds: retry };
          await openPreviewTab(from.tabId, message.kind);
          log('tailor.opened', { preview: true, letter: message.kind === 'coverLetter', fromPage: true });
          return ok({});
        },
        // The upload edit confirm's Continue: its grant names the resume (once); the person's "Don't show this again"
        // is kept, then TailorIT's /resumes/<id>/edit opens. Its id never reached the page.
        'edit/confirmed': async (message, from) => {
          if (!sidebarChannel(from)) return refuse('bad_sender');
          const resumeId = dialogs.takeEdit(from.tabId, message.grant);
          if (resumeId === null) return refuse('expired');
          if (!(await auth.connected())) return refuse('not_connected');
          const url = editorUrlOf(origin, 'resume', resumeId, false);
          if (url === null) return refuse('expired');
          if (message.skip) await skipUploadConfirm();
          await platform.tabs.create(url);
          log('document.edit', { confirmed: true, page: true, skip: message.skip });
          return ok({});
        },
        // ── end v1.5 X ──
        // v4: the account wall a tab's top or claim frame shows now (content/runtime.ts tellWall), for PageState.wall.
        'frame/wall': async (message, from) => {
          const { before, entry } = await lockTab(from.tabId, async () => {
            const held = await frameEntry(session, from.tabId, from.frameId);
            return { before: held, entry: await setWall(session, from.tabId, from.frameId, from.documentId ?? null,
              { wall: message.wall, choice: message.choice === true,
                ...(message.waits === undefined ? {} : { waits: message.waits }),
                // v5 p2-fill: a posting's own Apply, which the panel's Autofill presses; v5 p2-fill review (L5): its
                // press refused.
                ...(message.entry === true ? { entry: true } : {}),
                ...(message.entryRefused === true ? { entryRefused: true } : {}),
                // jr6 apply F3a (item 4): its press under way, and why it was refused.
                ...(message.entering === true ? { entering: true } : {}),
                ...(message.refusal === undefined ? {} : { refusal: message.refusal }) }) };
          });
          if (entry === null) return refuse('expired');
          log('frame.wall', { shown: message.wall !== null, choice: message.choice === true });
          notePairNow(from); // jr7 CHAIN-7 (PC7-03): a posting's dialog shown, changed or gone (its Continue pressed)
          void reports.pageChanged(from.tabId).catch(() => undefined);
          // v1.5 QX: a queued tab whose application frame (its top frame or claim frame, wallFrameOf) shows the
          // posting's own Apply, an entry choice or an account wall, and no form: with Automatically, its Autofill.
          if (message.wall !== null || message.choice === true || message.entry === true) {
            void (async () => {
              if (!(await queueRunner.ownsTab(from.tabId))) return;
              const frames = await framesOfTab(session, from.tabId);
              if (frames.some((frame) => frame.hasForm) || wallFrameOf(frames)?.frameId !== from.frameId) return;
              await queueRunner.wall(from.tabId, { applicationKey: entry.applicationKey, wall: message.wall !== null });
            })().catch(() => undefined);
          }
          // jr6 apply F3a: what the tab's grant and card make of it (entryWords). `entering` and `refusal` never start
          // the queue's Autofill above (AF-5 corrected: once per job, from a wall, a choice or an entry alone).
          await entryWords(message, from, before, entry);
          return ok({});
        },
        // jr6 apply F3a (item 3): the tab's application frame pressed the site's own Apply for the panel's Autofill
        // (content/press.ts, at the press): its pending entry grant is armed (sign-up.ts pressed). Counted first, 6 a
        // minute per tab; only from the tab's application frame (its claim frame, else its top frame: wallFrameOf), in
        // the document registered for it, on that frame's origin; sign-up.ts takes it only from a document the grant
        // sent run/start to, on the grant's origin. Logged as flags.
        'entry/pressed': async (message, from) => {
          const retry = entryLimit.take(`${from.tabId}/`);
          if (retry !== null) {
            log('grant.armed', { armed: false, limited: true });
            return { ok: false, error: 'rate_limited', retryAfterSeconds: retry };
          }
          const application = wallFrameOf(await framesOfTab(session, from.tabId));
          if (application === null || application.frameId !== from.frameId || from.documentId === undefined
            || application.documentId !== from.documentId || application.origin !== originOf(from.url)) {
            log('grant.armed', { armed: false, frame: false });
            return refuse('bad_sender');
          }
          notePairNow(from); // jr7 CHAIN-7 (PC7-03): the person's Autofill pressed a posting's Apply
          const armed = signUps.pressed(from.tabId, application, message.nextKey);
          log('grant.armed', { armed, nextKey: message.nextKey !== undefined });
          return armed ? ok({}) : refuse('expired');
        },
        'agent/entered': async (_message, from) => {
          // core-x, item 3: the tab's top frame, or the frame that claims its application (agent.ts checks it is the
          // agent's own).
          if (from.frameId !== 0 && claimFrameOf(await framesOfTab(session, from.tabId))?.frameId !== from.frameId) {
            return refuse('bad_sender');
          }
          await agent.entered(from.tabId, from.documentId).catch(() => undefined);
          notePairNow(from); // jr7 CHAIN-7 (PC7-03): the agent's entry on a posting
          return ok({});
        },
        'launcher/hide': async (message, from) => {
          if (from.frameId !== 0) return refuse('bad_sender');
          const retry = launcherLimit.take(`${from.tabId}/`);
          if (retry !== null) return { ok: false, error: 'rate_limited', retryAfterSeconds: retry };
          // The audit's S-6: in a private tab every hiding is the page's alone ("until next visit", in storage.session
          // and gone with the tab): nothing of a private session is written to storage.local.
          if (message.scope === 'next-visit' || from.incognito === true) {
            await session.set({ [visitKey(from.tabId)]: from.documentId ?? '' });
            if (from.incognito === true) log('launcher.private');
            else log('launcher.hidden', { everywhere: false, visit: true });
            return ok({});
          }
          await launchers.hide(from.url, message.scope);
          return ok({});
        },
        // jr6 SHELL-B (ICIMS-17): the tab's claim frame says its step bar's facts for the IForm leaf it frames: kept for
        // its document and handed to the leaf frames chained from it (chain.ts factsSaid); any other frame: expired.
        'chain/facts': async (message, from) => (from.incognito !== true && await chains.factsSaid(from.tabId, // jr6 SHELL-B
          { frameId: from.frameId, documentId: from.documentId ?? null }, message.facts, // jr6 SHELL-B
          () => framesOfTab(session, from.tabId)) ? ok({}) : refuse('expired')), // jr6 SHELL-B
        // jr7 CHAIN-7 (ICIMS7-V1): an IForm leaf pressed its form's Submit: its portal's facts so far count as said
        // before the press (chain.ts leafPressed); any other frame: expired.
        'chain/pressed': async (_message, from) => (from.incognito !== true && await chains.leafPressed(from.tabId, // jr7 CHAIN-7
          { frameId: from.frameId, documentId: from.documentId ?? null }, // jr7 CHAIN-7
          () => framesOfTab(session, from.tabId)) ? ok({}) : refuse('expired')), // jr7 CHAIN-7
        ...(__E2E__
          ? {
              'e2e/probe': async (message: { storageLocal?: 'refused' | 'allowed'; settled?: true }, from: ContentChannel) => {
                await noteE2e(message.settled === true ? { type: 'content-settled', tabId: from.tabId, frameId: from.frameId }
                  : { type: 'storage-local-probe', result: message.storageLocal });
                return ok({});
              },
            }
          : {}),
      },
      page: {
        ping: async () => ok({ pong: true as const }),
        'panel/fill': (message) => panel.fill(message),
        'panel/continue': (message) => panel.continue(message),
        'panel/cancel': (message) => panel.cancel(message),
        'panel/policyDecision': (message) => panel.policyDecision(message),
        'panel/focus': (message) => panel.focus(message),
        'panel/describe': (message) => panel.describe(message),
        'panel/reports': (message) => panel.reports(message),
        // The job card, Add/Save to tracker, the resume picker and the custom question (v2).
        'panel/job': (message) => jobs.card(message),
        'panel/addJob': (message) => jobs.add(message),
        'panel/addFromPage': (message) => pageJobs(message),
        'panel/resumes': (message) => jobs.resumes(message),
        'panel/setResume': (message) => jobs.setResume(message),
        'panel/ask': (message) => ask(message),
        // The job card's cover letter (Phase G): whether there is one, or Write it now.
        'panel/letter': (message) => panelLetters.letter(message),
        'panel/confirmDraft': (message) => answers.confirmDraft(message),
        'panel/saveAnswer': (message) => answers.saveAnswer(message),
        // v3 Phase 3: Skip on the field a frame's run writes now; the launcher hidden, and shown again.
        'panel/skip': (message) => panel.skip(message),
        'panel/launcher': async (message) => {
          const top = await topFrameOf(message.tabId);
          const stored = await launchers.hiddenFor(top?.origin ?? null);
          if (stored !== 'none') return ok({ hidden: stored });
          // Hidden until next visit, on the page the tab shows now.
          const visit = await session.get(visitKey(message.tabId));
          const onThisPage = top !== null && typeof visit === 'string' && visit === (top.documentId ?? '');
          return ok({ hidden: onThisPage ? 'visit' : 'none' });
        },
        'panel/showLauncher': async (message) => {
          const top = await topFrameOf(message.tabId);
          await launchers.show(top?.origin ?? null);
          await session.remove([visitKey(message.tabId)]);
          await tellLauncherPrefs(message.tabId, true);
          return ok({});
        },
        // v3 Phase 3b: "Autofill for another job", "Ask TailorIT to support this site", "Your autofill information",
        // "Apply without resume"; v3 Phase 4: the panel's Next and Submit.
        'panel/jobSearch': (message) => jobs.search(message),
        'panel/chooseJob': (message) => jobs.chooseJob(message),
        'panel/siteRequest': (message) => siteRequests(message),
        'panel/profile': (message) => profileEditor.read(message),
        'panel/profileCheck': () => profileEditor.check(), // v5 p1-panel
        'panel/saveProfile': (message) => profileEditor.save(message),
        'panel/withoutResume': (message) => jobs.setWithout(message),
        'panel/press': (message) => panel.press(message),
        // The review: Try again, when the tracker could not be told of a submitted application.
        'panel/retryApplied': (message) => submitted.retry(message.tabId, async (tabId, frameId) => {
          // After a worker restart the frame's address is not known (it is never stored): the card then reads afresh.
          const frame = await frameEntry(session, tabId, frameId);
          return frame === null ? null : { tabId, frameId, documentId: frame.documentId ?? undefined, url: '' };
        }),
        'settings/get': async () => ok({ settings: await settings.get() }),
        'settings/save': async (message) => {
          // jr6 (signup.ts, Sign-in mode's guard): Sign-in on Auto needs a job-site password saved in this browser.
          const wanted = message.base === undefined ? message.settings
            : mergeSettings(await settings.get(), message.base, message.settings);
          if (holdsSignInAuto(wanted) && !(await signupVault.has())) {
            log('signup.refused', { auto: true });
            return refuse('unavailable');
          }
          // The audit's M4: what the page changed from the settings it read, applied to the stored ones.
          let saved = await settings.save(message.settings, message.base);
          // The jr6 review (sec-9): a delete that landed between the check above and the save leaves Auto with no
          // password: set back to Manual at once, and answered as stored then.
          if (holdsSignInAuto(saved) && (await signup.keepModeHonest('save'))) {
            saved = await settings.get();
            reports.tellPanels('signup');
          }
          // Every frame with a form hears of it, so a run in progress reads auto-advance afresh (Phase 5 review, C-S2).
          await pushNow();
          // And every side panel (v2): the custom question follows the AI drafts switch.
          reports.tellPanels('settings');
          // v5 p1-shell: the toolbar icon follows where the panel shows.
          await placeIcon();
          return ok({ settings: saved });
        },
        'auth/status': async () => ok(await auth.status()),
        // jr6: Settings › Sign-up Information (signup.ts): the extension's own pages alone, never the sidebar's.
        'signup/status': () => signup.status(),
        'signup/save': (message) => signup.save(message),
        'signup/delete': () => signup.remove(),
        'signup/import': () => signup.importFromTailorIT(),
        'auth/startPairing': () => auth.startPairing(),
        'auth/redeemCode': (message) => auth.redeemCode(message.code),
        'auth/disconnect': () => auth.disconnect(),
        'auth/acknowledgeDisclosure': async () => {
          const answer = await auth.acknowledgeDisclosure();
          // A run in progress reads Submit and Sign-in modes as they act now.
          await pushNow();
          reports.tellPanels('connection');
          reports.tellPanels('agent');
          return answer;
        },
        'runs/clear': async () => ok({ cleared: await runStates.clearAll() }),
        // v3 Phase 5: the auto-apply agent's switch, status and Stop (the options page and the side panel).
        'agent/status': async () => ok(await agent.status()),
        // v1.5 QX: Run auto-apply turned on stops the sequential auto-apply first (the two never run together).
        'agent/set': async (message) => {
          if (message.on && (await queueRunner.active())) await queueRunner.stop('agent');
          return agent.set(message.on, message.confirmed === true);
        },
        'agent/stop': () => agent.stop(),
        // v1.5 QX: the Queue tab (the sidebar's and Chrome's side panel's).
        'queue/status': async () => ok(await queueRunner.status()),
        'queue/list': (message) => queueRunner.list(message.offset),
        'queue/start': () => queueRunner.start(),
        'queue/stop': () => queueRunner.stop('person'),
        'queue/pause': () => queueRunner.pause(),
        'queue/resume': () => queueRunner.resume(),
        'queue/focus': (message) => queueRunner.focus(message.id),
        // v2.0 P9 (A20): Options › Auto-apply › "Close the application tab when it's submitted", read or set.
        'autoApply/closeTab': async (message) => ok({ on: message.on === undefined ? await closeTabOnSubmit(local)
          : await setCloseTabOnSubmit(local, message.on) }),
        // v3.0 X1-EXT: the card's Report as closed (the person's own report: whatever the setting says), and Options ›
        // "Report closed jobs to TailorIT automatically".
        'panel/reportClosed': async ({ tabId }) => {
          const target = await jobs.reportTarget(tabId);
          if (target === null) return ok({ outcome: (await auth.connected()) ? 'unavailable' as const : 'not-connected' as const });
          if (target.privateTab) return ok({ outcome: 'private' as const });
          return ok(await closedReports.person(target.jobId, target.url));
        },
        'reports/closedAuto': async (message) => ok({ on: message.on === undefined ? await reportClosedAutomatically(local)
          : await setReportClosedAutomatically(local, message.on) }),
        // v3.9.1 (TailorIT's v391 AUTO): Options › Job postings › "Add new jobs I open to TailorIT automatically".
        'reports/newAuto': async (message) => ok({ on: message.on === undefined ? await addNewJobsAutomatically(local)
          : await setAddNewJobsAutomatically(local, message.on) }),
        // v3 Phase 8: Options › "Where Autofill works".
        'sites/get': async () => ok(await sites.state()),
        'sites/set': async (message) => ok(await sites.set(message.on)),
        // v5 p1-shell: the header's notes (Workday's "stay on this page" strip).
        'panel/notes': () => sidebar.notes(),
        'panel/closeNote': (message) => sidebar.closeNote(message.note),
        // v1.4 F: the job card's tailoring, Preview and Edit, and the templates (Options, Settings, the profile editor).
        'panel/tailor': (message) => tailoring.tailor(message),
        'panel/openDocument': (message) => openDocument(message),
        'panel/documents': (message) => profileEditor.documents(message),
        'panel/resumeFacts': (message) => profileEditor.facts(message), // 2026-12-06
        // 2026-12-06: a template's picture, from the extension's own package (template-pictures.ts).
        'panel/templatePicture': (message) => templatePictures.picture(message),
      },
    }),
  );

  // TailorIT's connect page, for pairing only: its exact origin, that page, and the pending state.
  platform.runtime.onMessageExternal(async (message, sender) => {
    if (!isConnectPage(sender, origin)) {
      log('router.bad-sender');
      return refuse('bad_sender');
    }
    const parsed = ExternalMessageSchema.safeParse(message);
    if (!parsed.success) {
      log('router.bad-message');
      return refuse('bad_message');
    }
    try {
      return await auth.completePairing(parsed.data);
    } catch {
      log('router.handler-failed');
      return refuse('internal');
    }
  });

  platform.runtime.onConnect((port) => {
    // The autofill engine's frames: only a document the worker injected it into is heard (engine/bridge.ts).
    if (port.name === ENGINE_PORT) {
      if (port.sender?.id === ownId && engineService !== null) engineService.accept(port);
      else port.disconnect();
      return;
    }
    const channel = port.sender ? channelOf(port.sender, ownId, ownPagesPrefix) : null;
    if (port.name === 'resume' && channel?.kind === 'content') {
      // Listening starts at once (a message posted before the access level settles is not lost); the request is
      // served once it has.
      resume.accept(port, channel, () => contentReady());
      return;
    }
    // v3 Phase 8: a company's own page the worker injected. Its messages
    // are held while the injection is read from storage (a worker that restarted since).
    const off = port.name === 'resume' && channel === null && port.sender ? offAtsSenderOf(port.sender, ownId, ownPagesPrefix) : null;
    if (off !== null) {
      const held = heldPort(port);
      const known = sites.injected.now(off.tabId, off.frameId, off.documentId);
      void (known !== undefined ? Promise.resolve(known) : sites.injected.read(off.tabId, off.frameId, off.documentId))
        .then((kind) => {
          const site = offAtsChannelOf(off, kind, null);
          if (site?.reach === 'site') resume.accept(held, site, () => contentReady());
          else {
            log('port.refused');
            port.disconnect();
          }
        }, () => port.disconnect());
      return;
    }
    if (port.name === 'panel' && channel?.kind === 'page') {
      reports.watch(port);
      return;
    }
    // v5 p1-shell: the sidebar's port (`panel`; the review's S6: never `preview`), from the tab's top frame (an ATS
    // host's, or a page the worker injected), held to its tab, while the panel shows on the page; what it posts before
    // that is known is held.
    const sidebarFrom = SIDEBAR_PORTS.has(port.name) && port.sender !== undefined ? (channel?.kind === 'content' ? channel
      : channel === null ? offAtsSenderOf(port.sender, ownId, ownPagesPrefix) : null) : null;
    if (sidebarFrom !== null && sidebarChannel(sidebarFrom)) {
      const held = heldPort(port);
      const injectedFrame = channel === null;
      void (async () => {
        const reached = !injectedFrame || (sites.injected.now(sidebarFrom.tabId, 0, sidebarFrom.documentId)
          ?? await sites.injected.read(sidebarFrom.tabId, 0, sidebarFrom.documentId)) !== null;
        if (!reached || !(await onPage())) {
          log('sidebar.refused', { port: true });
          port.disconnect();
          return;
        }
        reports.watch(scopedPort(held, sidebarFrom.tabId));
      })().catch(() => port.disconnect());
      return;
    }
    // v3 Phase 3b: the side panel's resume preview, an extension page's port only.
    if (port.name === 'preview' && channel?.kind === 'page') {
      resume.acceptPreview(port, previewResumeOf, () => contentReady(), previewLetterOf);
      return;
    }
    // v1.5 X (PLAN decision 2): the preview page embedded in the page's dialog (a framed extension page): its own tab's
    // documents alone, and only those a live grant of that tab names (document-dialog.ts).
    if (port.name === 'preview' && channel?.kind === 'framed') {
      const framed = channel;
      resume.acceptPreview(port, previewResumeOf, () => contentReady(), previewLetterOf,
        (request) => request.tabId === framed.tabId && dialogs.admits(framed.tabId, request.grant, request.kind));
      return;
    }
    log('port.refused');
    port.disconnect();
  });

  platform.runtime.onInstalled((reason) => {
    void restrict();
    // v5 p1-shell: Chrome opens the side panel on the icon's click only while the panel's place is the side panel.
    void placeIcon();
    // v3 Phase 8: the sentinel's registrations, as the person's choice and Chrome's permissions stand.
    void sites.reconcile().catch(() => undefined);
    // 2026-12-07 (docs/SPEC-AMENDMENTS.md §32): the practice page, in a tab of its own, on the first install alone: never
    // on an update, and never in the e2e build, whose specs count and wait for the pages they open.
    if (reason === 'install' && !__E2E__) {
      void platform.tabs.create(platform.runtime.getURL(TUTORIAL_PAGE)).catch(() => undefined);
    }
  });

  // v3 Phase 8: the person granted or took back a host permission (in Options, or in Chrome's own settings).
  platform.permissions.onChanged(() => {
    void sites.reconcile().catch(() => undefined);
  });

  // v5 p1-shell (PLAN decision 2): the toolbar icon, while the panel shows on the page (Chrome opens the side panel by
  // itself otherwise). A page a frame of ours may draw on hears sidebar/open, and its launcher comes back where the
  // person hid it; a company's own https page whose top frame runs no script of ours yet gets the content script first
  // (sites.ts injectTop), and hears it once the script listens; any other page (a browser page, LinkedIn, an HR system,
  // an http page off the ATS hosts) gets the side panel, asked for inside the click, before anything is awaited.
  const askSidebarOpen = async (tabId: number): Promise<boolean> => {
    try {
      const answer = await platform.tabs.sendToFrame(tabId, { v: 1, type: 'sidebar/open', reveal: true }, { frameId: 0 });
      // The content script's answer alone (the sentinel, alone in a frame, answers nothing).
      return (answer as { ok?: unknown } | undefined)?.ok === true;
    } catch {
      return false;
    }
  };
  platform.action.onClicked((tab) => {
    if (!iconReachesPage(tab.url)) {
      log('action.clicked', { page: false });
      void openSidePanel(platform, tab.id);
      return;
    }
    log('action.clicked', { page: true });
    void (async () => {
      const top = await topFrameOf(tab.id);
      const site = top?.origin ?? tab.url ?? null;
      if (site !== null) await launchers.show(site);
      await session.remove([visitKey(tab.id)]);
      await tellLauncherPrefs(tab.id, true);
      if (await askSidebarOpen(tab.id)) return;
      if (await sites.injectTop(tab.id, tab.url, tab.incognito === true)) {
        // The injected script listens once its start-up has run: asked again a few times meanwhile.
        for (let attempt = 0; attempt < ICON_OPEN_TRIES; attempt += 1) {
          if (await askSidebarOpen(tab.id)) return;
          await new Promise<void>((resolve) => timers.after(ICON_OPEN_GAP_MS, resolve));
        }
      }
      // No frame of ours draws this page (it loaded before the extension, or the site is not reached): the side panel,
      // where Chrome still takes it after the click.
      log('action.clicked', { page: true, unreached: true });
      await openSidePanel(platform, tab.id);
    })().catch(() => undefined);
  });


  // v3 Phase 5: the agent's alarm wakes the worker while Run auto-apply is on.
  platform.alarms.onAlarm((name) => {
    if (name === AGENT_ALARM) void agent.tick().catch(() => undefined);
    // v1.5 QX: the sequential auto-apply's, while it runs, a tab waits for its page or a result waits to be told.
    if (name === QUEUE_ALARM) void queueRunner.tick().catch(() => undefined);
    // v3.0 X1-EXT: the closed-link reports', while one waits to go.
    if (name === CLOSED_ALARM) void closedReports.flush().catch(() => undefined);
    // v3.9.1 FIX-EXT (D7): the automatic adds' fingerprints a day old go, even when no posting is opened.
    if (name === AUTO_ADD_ALARM) void autoAdd.prune().catch(() => undefined);
  });

  // Round 2 of the v3 Phase 6/7b review (K3): the agent's tab at a page that says no hello is answered at its load
  // (round 3, X8: the agent's tab alone, its address read only then).
  platform.tabs.onLoaded?.((tabId, shown, incognito) => {
    void agent.loaded(tabId, shown).catch(() => undefined);
    if (incognito !== true) void injectIntoJobTab(tabId).catch(() => undefined); // 2026-12-10 (wave 2 F4)
    // 2026-12-10 (the audit's S3-02): within an engine-own run's linger, the same site's next page in that tab; (the
    // audit's review, B-12) never a private tab's.
    void engineService?.pageLoaded(tabId, incognito === true).catch(() => undefined);
    // 2026-12-10 (the audit's S2-01): the page after a Submit the engine's rules read, a new document of the tab.
    void engineConfirm.loaded(tabId, incognito).catch(() => undefined);
  });

  /**
   * 2026-12-10 (wave 2 F4; the owner's D2: "... including background tabs and unfocused windows"; background FX3): a
   * queued or the agent's job tab that finished loading a page where, JOB_TAB_HELLO_WAIT_MS later, no frame of ours has
   * said hello from a document still in the tab (a company's own page, which the sentinel never reads in a hidden tab,
   * so its form or embedded board is never found there) gets the content script injected by the worker
   * (sites.ts injectOpened: a company page while the career sites act, once per document, recorded first; an ATS page
   * whose own script did not run; never a private tab). The injected runtime's late-form watch then finds a form drawn
   * later while the tab stays hidden. No other tab is read.
   */
  async function injectIntoJobTab(tabId: number): Promise<void> {
    const owned = async () => (await queueRunner.ownsTab(tabId)) || (await agent.ownsTab(tabId));
    if (!(await owned())) return;
    await new Promise<void>((resolve) => timers.after(JOB_TAB_HELLO_WAIT_MS, resolve));
    if (!(await owned())) return;
    const frames = platform.scripting.frames === undefined ? null : await platform.scripting.frames(tabId);
    const top = frames === null ? await platform.scripting.topDocument(tabId) : null;
    const documents = new Set((frames ?? (top === null ? [] : [top])).map((frame) => frame.documentId));
    if (documents.size === 0) return;
    const said = (await framesOfTab(session, tabId)).some((frame) => frame.documentId !== null
      && documents.has(frame.documentId));
    if (!said) await sites.injectOpened(tabId, false);
  }

  // v3.9.1 (TailorIT's v391 AUTO): every tab's address as it changes, tested at once against TailorIT's posting
  // patterns (auto-add.ts); one that names no posting is let go there.
  if (options.autoAdd !== false) {
    platform.tabs.onAddress?.((tabId, url, incognito) => {
      void autoAdd.tabAddress(tabId, url, incognito).catch(() => undefined);
    });
  }

  // 2026-12-10 (FIX-1, the run-flow review's finding 6): when each tab opened, so a run resting at the person's email
  // step is carried only into a tab opened after it paused (runstate-store.ts adopt). The tab's id and the worker's
  // clock alone: nothing of its page is read.
  platform.tabs.onCreated?.((tabId) => {
    void runStates.tabOpened(tabId).catch(() => undefined);
  });

  // 2026-12-10 (the audit's B-12): a tab Chrome replaced with another (tabs.onReplaced: a prerendered page shown in its
  // place, under a new tab id): the engine's state of the tab it replaced goes, as when that tab closes (its reads of a
  // Submit's next page too), and none of it moves to the new one, so no fill a filler begins in the page shown there is
  // taken on by itself. 2026-12-11 (the review of B-12): and everything else the worker keeps for that tab goes too, as
  // for a closed tab (Chrome sends no onRemoved for the id it retired): its frames, reports, runs and limits, and the
  // agent's and the Queue's run there ends as at a closed tab instead of waiting on an id that is gone.
  platform.tabs.onReplaced?.((_addedTabId, removedTabId) => forgetClosedTab(removedTabId));

  platform.tabs.onRemoved((tabId) => forgetClosedTab(tabId));

  /** Everything the worker keeps for a tab that closed (or that Chrome replaced with another, B-12). */
  function forgetClosedTab(tabId: number): void {
    void engineService?.forgetTab(tabId).catch(() => undefined);
    engineConfirm.forgetTab(tabId); // 2026-12-10 (the audit's S2-01)
    void agent.tabRemoved(tabId).catch(() => undefined);
    void queueRunner.tabRemoved(tabId).catch(() => undefined); // v1.5 QX
    signUps.end(tabId);
    dialogs.dropTab(tabId); // v1.5 X
    void signIn.forgetTab(tabId).catch(() => undefined);
    void chains.forgetTab(tabId).catch(() => undefined);
    beginLimit.forget(`${tabId}/`);
    launcherLimit.forget(`${tabId}/`);
    void session.remove([visitKey(tabId)]).catch(() => undefined);
    reportLimit.forget(`${tabId}/`);
    policyLimit.forget(`${tabId}/`);
    shownLimit.forget(`${tabId}/`);
    entryLimit.forget(`${tabId}/`); // jr6 apply F3a
    askLimit.forget(`${tabId}/`);
    letterLimit.forget(`${tabId}/`);
    pageJobLimit.forget(`${tabId}/`); // the review of 2026-12-11 (A-6)
    documentAddLimit.forget(`${tabId}/`);
    jobs.forgetTab(tabId);
    closedChecks.forgetTab(tabId); // v3.0 X1-EXT
    sites.forgetTab(tabId);
    panelLetters.forgetTab(tabId);
    tailoring.forgetTab(tabId); // v1.4 F
    aiNotices.forgetTab(tabId); // v2.0 fix wave (REQ-1)
    openLimit.forget(`${tabId}/`);
    submitted.forgetTab(tabId);
    void Promise.all([
      forgetTabFrames(session, tabId),
      reports.forgetTab(tabId),
      runs.forgetTab(tabId),
      runStates.forgetTab(tabId),
    ]).catch(() => undefined);
  }

  // Development builds only: the snapshot hotkeys (capture.ts). The test is a compile-time constant, so a production
  // bundle drops this branch, and capture.ts with it; scripts/check-build.mjs fails a build that still holds them.
  if (import.meta.env.MODE === 'development') registerCaptureHotkeys(options.capture ?? createCaptureWorkerPlatform(), timers);

  // ── Start-up ────────────────────────────────────────────────────────────────────────────────────────────────────
  async function restrict(): Promise<void> {
    try {
      await local.restrictToTrustedContexts();
      state.storageAccess = 'restricted';
    } catch {
      state.storageAccess = 'refused';
      log('worker.access-level-refused');
    }
  }
  accessReady = restrict();
  state.ready = accessReady.then(() => runStates.prune().catch(() => undefined))
    // jr6: Sign-in Auto needs a password saved in this browser; settings that held it before (when the password was
    // TailorIT's), or with one that went, go back to Manual, which the card then says (the jr6 review, R12).
    .then(() => signup.keepModeHonest('startup').then((reverted) => {
      if (reverted) {
        reports.tellPanels('settings');
        reports.tellPanels('signup');
      }
    }).catch(() => undefined));
  // v3 Phase 5: the agent picks up where it was (its job, a result still to tell, the queue).
  void state.ready.then(() => agent.start()).catch(() => undefined);
  // v1.5 QX: the sequential auto-apply picks up where it was (its timer, its tabs, a result still to tell).
  void state.ready.then(() => queueRunner.boot()).catch(() => undefined);
  // v3 Phase 8: the injected frames back in memory, and the sentinel's registrations reconciled.
  void sites.start().catch(() => undefined);
  // v5 p1-shell: the toolbar icon as the settings say (an update keeps them, and onInstalled may not come).
  void placeIcon();
  log('worker.started');
  return state;
}
