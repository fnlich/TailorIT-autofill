/*
 * The browser as each part of the extension may use it. platform/chrome.ts is the only file over `browser.*`; tests
 * use fake.ts (Node, over WXT's fake browser plus hand fakes) and memory.ts (in-memory doubles). A content script gets
 * ContentPlatform, which has no storage, tabs, network or secrets at all.
 */
import type { Platform } from '../core/enums';
import type { SiteRegistration } from '../shared/hosts';

/** What a page on an applicant-tracking host shows by its address alone (WorkerPlatform tabs.atsPageOf): 'posting'
 *  where the content script says hello (a posting, its application or the page after submitting: adapters/address.ts),
 *  'other' for any other page there (a board, a sign-in that names no job, an employer's own pages); and (round 3 of
 *  the v3 Phase 6/7b review, X8) the platform whose host it is. */
export interface AtsPage {
  page: 'posting' | 'other';
  platform: Platform;
}

/** What Chrome says about who sent a message. The worker decides trust from this, never from a payload. */
export interface Sender {
  id?: string;
  url?: string;
  origin?: string;
  tabId?: number;
  /** The sender tab's address now (`sender.tab.url`), when the host permissions let Chrome say. Unlike `url` (the
   *  document's address when its script started), it follows a single-page application's history.pushState. */
  tabUrl?: string;
  /** 2026-12-10 (the audit's S4-05): the sender tab's window (`sender.tab.windowId`), which the engine's reference
   *  handlers read as Chrome gave it to them (engine/README.md). */
  windowId?: number;
  frameId?: number;
  documentId?: string;
  documentLifecycle?: string;
  /** The sender's tab is a private (incognito) one (`sender.tab.incognito`). */
  incognito?: boolean;
}

/** An async message handler; the wrapper answers with sendResponse and keeps the channel open. */
export type Handler = (message: unknown, sender: Sender) => Promise<unknown>;

/** The long-lived connections the extension opens: the resume transfer (content) and the review panel (pages). */
export const PORT_NAMES = ['resume', 'panel'] as const;
/** One of PORT_NAMES. */
export type PortName = (typeof PORT_NAMES)[number];

/** One end of a long-lived connection. */
export interface PortLike {
  readonly name: string;
  readonly sender?: Sender;
  post(message: unknown): void;
  onMessage(cb: (message: unknown) => void): () => void;
  onDisconnect(cb: () => void): () => void;
  disconnect(): void;
}

/** One storage area (local or session), read by key or by key prefix. */
export interface StorageArea {
  get(key: string): Promise<unknown>;
  getMany(prefix: string): Promise<Record<string, unknown>>;
  set(entries: Record<string, unknown>): Promise<void>;
  remove(keys: string[]): Promise<void>;
  /** Restricts the area to trusted contexts (the worker and extension pages). */
  restrictToTrustedContexts(): Promise<void>;
}

/**
 * The extension origin's IndexedDB (database `tailorit`, store `secrets`, key `auth`): where the bearer token lives;
 * jr6: and (key `signup-key`) the job-site password's non-extractable key. A content script runs under the page's
 * origin, so it can never open this database. Its readers (background/auth.ts, background/signup-vault.ts) check what
 * comes out.
 */
export interface SecretStore {
  get(): Promise<unknown>;
  set(value: unknown): Promise<void>;
  clear(): Promise<void>;
}

/** The browser and operating system a token is for, which name the connection in TailorIT ("Chrome on Windows"). */
export interface ClientInfo {
  browser: 'chrome' | 'edge' | 'other';
  os: 'windows' | 'mac' | 'linux' | 'chromeos' | 'other';
}

/** One HTTP request, as the worker's server client makes it. */
export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

/**
 * Why a message to a frame got no answer. 'gone': nothing receives in that frame and document (the document was
 * replaced or closed, or no listener runs in it). 'unanswered': it arrived, and its listener gave no answer.
 */
export type FrameSendFailure = 'gone' | 'unanswered';

/** What the service worker may use. */
export interface WorkerPlatform {
  runtime: {
    id: string;
    version: string;
    getURL(path: string): string;
    /** Registers the worker's one message listener. Call synchronously in main(), before any await. */
    onMessage(handler: Handler): void;
    onMessageExternal(handler: Handler): void;
    onConnect(cb: (port: PortLike) => void): void;
    /** runtime.onInstalled, with its reason ('install', 'update', 'chrome_update', 'shared_module_update'): 2026-12-07
     *  (§32), the practice page opens on 'install' alone. */
    onInstalled(cb: (reason: string) => void): void;
    /** The browser and operating system, for the redeem request. Never rejects: what it cannot tell is 'other'. */
    clientInfo(): Promise<ClientInfo>;
  };
  tabs: {
    /** Sends to one frame of a tab (to one document of it, with `documentId`) and resolves with its answer; rejects
     *  with a FrameSendFailure. */
    sendToFrame(tabId: number, message: unknown, target: { frameId: number; documentId?: string }): Promise<unknown>;
    /** Opens a tab in front; resolves with its id. */
    create(url: string): Promise<number | null>;
    onRemoved(cb: (tabId: number) => void): void;
    /** 2026-12-10 (the audit's B-12): calls `cb` with the two ids when Chrome replaces a tab with another
     *  (tabs.onReplaced: a prerendered page shown in its place), the ids alone; nothing of either page is read. No
     *  permission is needed. Absent on a platform without it. */
    onReplaced?(cb: (addedTabId: number, removedTabId: number) => void): void;
    /** 2026-12-10 (FIX-1, the run-flow review's finding 6): calls `cb` with a tab's id when the browser opens it
     *  (tabs.onCreated), its id alone: the worker notes when, so a paused run is carried only into a tab opened after it
     *  paused (background/runstate-store.ts adopt). */
    onCreated?(cb: (tabId: number) => void): void;
    /** Calls `cb` with a tab's id whenever it finishes loading a page (tabs.onUpdated, status 'complete'), and what
     *  the page the load reports shows (atsPageOf's reading of the change's or the tab's address), read only when `cb`
     *  asks: the auto-apply agent answers its own tab's page from it, and reads no other tab's (round 2 of the v3 Phase
     *  6/7b review, K3; round 3, X8). 2026-12-10 (wave 2 F4): and whether the tab is a private one. */
    onLoaded?(cb: (tabId: number, shown: () => AtsPage | null, incognito?: boolean) => void): void;
    /** v3.9.1 (TailorIT's v391 AUTO, background/auto-add.ts): calls `cb` with a tab's id, its address and whether it is
     *  a private one, whenever its address changes (tabs.onUpdated's `url`: a load, a single-page move, a fragment) and
     *  when it finishes loading (its address then). Chrome gives the address only on the hosts the extension may read
     *  (every https and http page here, with no `tabs` permission). The caller tests it against TailorIT's posting
     *  patterns and keeps none. */
    onAddress?(cb: (tabId: number, url: string, incognito: boolean) => void): void;
    /** Whether a tab shows a page on one of the applicant-tracking hosts (v3 Phase 3 review: the side panel says
     *  "Reload the page" when it does and no frame of ours said hello). Chrome gives a tab's address only on the hosts
     *  the extension may read, so false for any other; never the address itself. */
    onAtsHost?(tabId: number): Promise<boolean>;
    /** The v3 Phase 6/7b review's round 2 (K1): what a tab on an applicant-tracking host shows, by its address alone
     *  (AtsPage), null off those hosts. Never the address itself. */
    atsPageOf?(tabId: number): Promise<AtsPage | null>;
    /** v3 Phase 3b ("Ask TailorIT to support this site"): the host name of the tab's page, in lower case, when Chrome
     *  gives the tab's address (an applicant-tracking host, or a tab the person invoked the extension on with the
     *  toolbar icon: activeTab, kept across same-origin moves, taken back on another origin or when the tab closes)
     *  and it is http or https; null otherwise. The host alone. */
    hostOf?(tabId: number): Promise<string | null>;
    /** v3 Phase 8 (the review's P1/B8): every tab's id, and nothing else of them, so the worker can tell each top frame
     *  `site/stop` once the company career sites stop acting. */
    ids?(): Promise<number[]>;
    /** v3 Phase 8 (the review's B10): whether a tab shows a company's own https page (shared/hosts.ts
     *  isCompanySiteUrl: no ATS match, not LinkedIn's, not an employee HR system's), read from its address while
     *  Chrome gives it (with the career sites' permission). A flag only, never the address. */
    companySite?(tabId: number): Promise<boolean>;
    /** The autofill engine: whether a tab's address passes `test` (the reference's own support rule, read off its
     *  address: engine/src/entries/background.ts engineSupportsAddress), read while Chrome gives it. A flag only, never the
     *  address. */
    addressPasses?(tabId: number, test: (url: string) => boolean): Promise<boolean>;
    /** The review of 2026-12-11: whether a tab is a private (incognito) one, as Chrome gives the worker the tab; true
     *  when Chrome gives no tab or no answer. */
    incognito?(tabId: number): Promise<boolean>;
  };
  /** v3 Phase 8: the sentinel's registrations and the content script's injection (the `scripting` permission). */
  scripting: SitesScripting;
  /** v3 Phase 8: the optional host permission (every https page, for the company career sites). */
  permissions: HostPermissions;
  storage: { local: StorageArea; session: StorageArea };
  /** open() must be called before any await in the handler of the message that carries the click, or the browser no
   *  longer counts the click as the person's gesture. */
  sidePanel: { open(tabId: number): Promise<void>; openOnActionClick(on: boolean): Promise<void> };
  /** v5 p1-shell: the toolbar icon's click (action.onClicked), which Chrome fires only while it does not open the side
   *  panel itself (openOnActionClick false: "Where the panel shows: On the page"): the tab it was clicked on, and that
   *  tab's address while the click's activeTab grant lets Chrome say, and whether it is a private one. Registered
   *  synchronously at start-up. */
  action: { onClicked(cb: (tab: { id: number; url?: string; incognito?: true }) => void): void };
  /** v3 Phase 5: the auto-apply agent's windows (chrome.windows, no permission needed). */
  windows: AgentWindows;
  /** v3 Phase 5: the auto-apply agent's wake-ups (chrome.alarms, the `alarms` permission: no install warning). */
  alarms: AgentAlarms;
  /** v1.5 QX: the sequential auto-apply's tabs (chrome.tabs and chrome.windows, no permission needed). */
  queueTabs: QueueTabs;
  /** The token's home (extension-origin IndexedDB). */
  secrets: SecretStore;
  /** jr6: the job-site password's key (extension-origin IndexedDB, key `signup-key`): a CryptoKey made with extractable
   *  false, which background/signup-vault.ts alone reads (platform/indexed-db.ts). */
  signupKey: SecretStore;
  fetch: FetchLike;
  /** 2026-12-06: the bytes of a file of the extension's own package (`path` from its root, as `templates/x.webp`), or
   *  null where it has none. */
  packaged(path: string): Promise<Uint8Array | null>;
  /** A signal that aborts after `ms` (AbortSignal.timeout). */
  timeout(ms: number): AbortSignal;
  /** The lower-case hex SHA-256 of `bytes` (crypto.subtle). */
  sha256(bytes: Uint8Array): Promise<string>;
  now(): number;
  randomBytes(count: number): Uint8Array;
}

/**
 * The windows the auto-apply agent opens (v3 Phase 5): one unfocused, normal window per job, closed when the job is
 * over. No address is ever read back from a tab: the agent knows its tab by id alone.
 */
export interface AgentWindows {
  /** Opens a new normal window that does not take the focus, on an empty page; answers the window and its one tab, or
   *  null when the browser would not open it. The job's address follows with navigate(), once the tab exists. */
  open(): Promise<{ windowId: number; tabId: number } | null>;
  /** Sends the agent's tab to `url`; false when the tab is gone. */
  navigate(tabId: number, url: string): Promise<boolean>;
  /** Closes the agent's own tab (and with it its window, when nothing else is in it); a tab already gone is no
   *  error. Never a window: the person may have moved tabs of their own into it. */
  closeTab(tabId: number): Promise<void>;
  /** Whether a tab is still there. */
  tabExists(tabId: number): Promise<boolean>;
  /** Whether a normal browser window other than `except` is open: the agent works only while the person's browser is.
   *  jr7 AUTO-7 (jr7-O1 part 4): `except` may name several windows (the jobs' windows left open for the person). */
  othersOpen(except: number | readonly number[] | null): Promise<boolean>;
  /** jr7 AUTO-7 (jr7-O1 part 4, FIX7PLAN D-9 Q-O2): flags a window the agent left open for the person (Chrome's
   *  windows.update drawAttention: its taskbar entry flashes; no permission), never focusing it. A window gone is no
   *  error. Absent: nothing is flagged. */
  drawAttention?(windowId: number): Promise<void>;
  /** v2.0 fix wave (BEH-9): whether a window is still open (chrome.windows.get; no permission). The agent drops the
   *  windows it left open for the person once they are gone, so the list holds only open ones and needs no cap.
   *  Absent: none is dropped. */
  windowExists?(windowId: number): Promise<boolean>;
  /** 2026-12-09 (D2): the job's tab kept from the browser's discarding while it fills, or let go (TabKeeping.keep). */
  keep?: TabKeeping['keep'];
  /** 2026-12-09 (D2): whether the browser froze the job's tab (TabKeeping.frozen). */
  frozen?: TabKeeping['frozen'];
}

/**
 * 2026-12-09 (D2; the owner: "every element filled and the application completed end to end with no human, in every
 * case, including background tabs and unfocused windows"; and their decision of the day: nothing that needs a new
 * permission, no tab brought to the front): what keeps a tab the worker opened for a job (the Queue's, the agent's)
 * filling while nobody looks at it. A queued tab sits hidden in the person's window and the agent's window is
 * unfocused; Memory Saver (or low memory) may discard such a tab, its page and its run gone with it, and Energy Saver
 * may freeze it, when its page runs nothing at all. No extension API thaws a frozen tab without the debugger, so a
 * frozen one is only read, for the job to say why it stalled.
 */
export interface TabKeeping {
  /** Keeps the tab from being discarded while `kept` (chrome.tabs.update autoDiscardable false, no permission), or lets
   *  the browser discard it again; a tab gone is no error. A job keeps its tab while it fills, and lets it go when the
   *  job ends or the tab is the person's. */
  keep(tabId: number, kept: boolean): Promise<void>;
  /** Whether the browser froze the tab now (chrome.tabs Tab.frozen, Chrome 132 and later): false where it does not say,
   *  or the tab is gone. */
  frozen(tabId: number): Promise<boolean>;
}

// v1.5 QX
/**
 * The tabs the sequential auto-apply opens (PLAN decision 7): one per queued job, in the person's own window, in the
 * background (never taking the focus from what they do), on an empty page first and then the job's address, so the
 * tab is known before anything of it loads. No address is ever read back from a tab: the queue knows its tabs by id.
 */
export interface QueueTabs {
  /** Opens a tab that is not active, on an empty page, in the last focused normal window; its id, or null when the
   *  browser would not open one. */
  open(): Promise<number | null>;
  /** Sends the tab to `url`; false when the tab is gone. */
  navigate(tabId: number, url: string): Promise<boolean>;
  /** Brings the tab to the front (its window focused, the tab active); false when it is gone. */
  focus(tabId: number): Promise<boolean>;
  /** Whether the tab is gone, its window's active tab, or in the background. */
  state(tabId: number): Promise<'gone' | 'active' | 'background'>;
  /** Closes the tab; a tab already gone is no error. */
  close(tabId: number): Promise<void>;
  /** 2026-12-09 (D2): the job's tab kept from the browser's discarding while it fills, or let go (TabKeeping.keep). */
  keep?: TabKeeping['keep'];
  /** 2026-12-09 (D2): whether the browser froze the job's tab (TabKeeping.frozen). */
  frozen?: TabKeeping['frozen'];
}
// end v1.5 QX

/** v3 Phase 8: the dynamic content scripts (chrome.scripting): the sentinel's registrations, and the one injection of
 *  the content script into a frame the sentinel recognised. */
export interface SitesScripting {
  /** The registrations Chrome holds now among `ids`, in the shape registrationsFor gives. */
  registered(ids: readonly string[]): Promise<SiteRegistration[]>;
  register(scripts: readonly SiteRegistration[]): Promise<void>;
  unregister(ids: readonly string[]): Promise<void>;
  /** Runs the extension's file `file` in one document of a tab (its frame, when Chrome gave no document id); rejects
   *  when Chrome refused (no host permission, the document gone). v5 p2-detect: `world` 'MAIN' runs it in the page's
   *  own world (the page-world submit watcher on Oracle's Candidate Experience on a company's own domain; v5 p2-fill,
   *  the page patches as a run begins: background/page-patches.ts). */
  inject(tabId: number, target: { frameId: number; documentId?: string }, file: string, world?: 'MAIN'): Promise<void>;
  /** v5 p1-shell: a tab's top frame now: its document id (Chrome's answer to a function run there names it), so an
   *  injection can be recorded before its script runs, and its address as the frame itself reads it (location.href, in
   *  the extension's isolated world: never the page's word); null where Chrome refused or named no document. */
  topDocument(tabId: number): Promise<{ documentId: string; url: string } | null>;
  /** The autofill engine (background/engine): every frame of a tab Chrome lets the extension into now, each with its
   *  document id and its address as the frame itself reads it (location.href, in the isolated world); [] where Chrome
   *  refused the tab. Absent on a platform without it (the engine then reaches the top frame alone). */
  frames?(tabId: number): Promise<Array<{ frameId: number; documentId: string; url: string }>>;
  /** 2026-12-10 (the audit's S6-03): the addresses the iframes of a tab's top document name (each one's `src`, as the
   *  reference's own top frame read them to offer Autofill: its checkSupportStatus), read by one function of the
   *  extension's own run in the top frame alone, in the isolated world: nothing runs in the iframes themselves. At most
   *  FRAME_SOURCES_MAX of at most FRAME_SOURCE_MAX_LENGTH characters each (platform/chrome.ts); [] where Chrome refused
   *  the tab. Absent on a platform without it. */
  frameSources?(tabId: number): Promise<string[]>;
  /** 2026-12-10 (wave 2 F4; D2): a self-contained function of the worker's run in every frame of a tab Chrome lets the
   *  extension into, in the isolated world, with its JSON arguments; each frame's result with its frame id; [] where
   *  Chrome refused the tab (background/frame-shown.ts). Absent on a platform without it. */
  everyFrame?(tabId: number, func: (...args: never[]) => unknown, args: unknown[]):
    Promise<Array<{ frameId: number; result: unknown }>>;
}

/** v3 Phase 8: the optional host permissions, as Chrome holds them. Asking for one is an extension page's, on the
 *  person's click (PagePlatform.requestHosts); the worker reads, gives back and hears of changes. */
export interface HostPermissions {
  contains(origins: readonly string[]): Promise<boolean>;
  /** Gives the permission back; false when Chrome kept it (a required host). */
  remove(origins: readonly string[]): Promise<boolean>;
  /** Calls `cb` whenever the person grants or takes back a permission (permissions.onAdded, onRemoved: in Options or
   *  in Chrome's own extension settings). Registered synchronously at start-up. */
  onChanged(cb: () => void): void;
}

/** The auto-apply agent's alarm (v3 Phase 5): a periodic wake-up that outlives a stopped worker. */
export interface AgentAlarms {
  /** Starts (or restarts) the alarm `name`, every `periodMinutes` (Chrome's floor is 0.5). */
  start(name: string, periodMinutes: number): Promise<void>;
  stop(name: string): Promise<void>;
  /** Calls `cb` with an alarm's name each time one fires. Registered synchronously at start-up. */
  onAlarm(cb: (name: string) => void): void;
}

/** Why a message to the worker could not be delivered. */
export type SendFailure = 'context-invalidated' | 'no-receiver';

/** What a content script may use: messages and the resume port, nothing else. */
export interface ContentPlatform {
  runtime: {
    id: string | undefined;
    /** Sends to the worker. Rejects with a SendFailure when the extension was reloaded or the worker cannot answer. */
    send(message: unknown): Promise<unknown>;
    connect(name: 'resume'): PortLike;
    /** Messages from the worker to this frame. */
    onMessage(handler: Handler): void;
    /** False once the extension has been reloaded or removed under this page. */
    isValid(): boolean;
  };
  now(): number;
}

/** What an extension page (the side panel, the report page, the options page) may use. */
export interface PagePlatform {
  runtime: {
    id: string | undefined;
    /** Sends to the worker. Rejects with a SendFailure when it cannot answer. */
    send(message: unknown): Promise<unknown>;
    /** The review panel's live connection: post `panel/watch {tabId}`, receive `panel/update` on every change; and
     *  (v3 Phase 3b) the resume preview's transfer, `preview`. */
    connect(name: 'panel' | 'preview'): PortLike;
    getURL(path: string): string;
    isValid(): boolean;
  };
  /** The active tab of the page's own window, or null. */
  activeTabId(): Promise<number | null>;
  /** Calls `cb` with the tab's id whenever a tab becomes active; the returned function stops listening. */
  onActiveTabChanged(cb: (tabId: number) => void): () => void;
  /** Calls `cb` with a tab's id whenever it finishes loading a page (tabs.onUpdated, status 'complete': no permission
   *  needed, and no address read); the returned function stops listening. The side panel reads its tab again then
   *  (v2), since a page without our script says no hello. */
  onTabLoaded(cb: (tabId: number) => void): () => void;
  /** v3 Phase 8: asks Chrome for optional host permissions. Call it synchronously inside the person's click, before
   *  anything is awaited, or Chrome refuses it as no user gesture. Resolves whether they are held. */
  requestHosts(origins: readonly string[]): Promise<boolean>;
  /** The Phase 8 review (P8): gives optional host permissions back (a choice that could not be saved after Chrome
   *  granted them). Resolves whether they were removed. */
  removeHosts(origins: readonly string[]): Promise<boolean>;
}

/** The tab a keyboard command was pressed in: where the capture page opens beside it. */
export interface CaptureTarget {
  tabId: number;
  windowId: number;
  /** Its position in its window's tab strip. */
  index: number;
}

/**
 * What the development build's snapshot hotkeys use in the worker (background/capture.ts). Production builds declare
 * no `commands`, and index.ts creates this only behind a compile-time switch, so their bundles hold none of it.
 */
export interface CaptureWorkerPlatform {
  /** Calls `cb` with each keyboard command and the tab active when it was pressed (null when the browser gave none). */
  onCommand(cb: (command: string, target: CaptureTarget | null) => void): void;
  /** Opens `url` in a new tab right after `target`, without moving the focus away from it. */
  openBeside(url: string, target: CaptureTarget): Promise<void>;
  getURL(path: string): string;
}

/** What the development build's capture page uses (src/entrypoints/capture): pageCapture, a development-only permission. */
export interface CapturePagePlatform {
  /** The tab's live page, every frame included, as MHTML (pageCapture.saveAsMHTML). Rejects when it cannot be saved. */
  saveAsMHTML(tabId: number): Promise<Blob>;
}
