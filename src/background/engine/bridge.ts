/*
 * The worker's end of the autofill engine (engine/README.md): the reference extension's site fillers, bundled as
 * engine.js, which the worker injects into a tab's frames when the person presses Autofill, and which answer on a port
 * of their own (`tia-engine`, wire.ts).
 *
 * - Which frames: the reference's own rule (engine/src/entries/content.ts frameFills). The top frame is injected first;
 *   it says which of the tab's other frame addresses are an ATS form the reference fills inside an iframe (`support`),
 *   and those frames are injected too. A frame whose driver says it fills (`probe`) is the engine's.
 * - A port is accepted only from a document the worker injected (in memory, and in storage.session for a worker the
 *   browser stopped and started again), so no other script of a page can reach the handlers.
 * - A frame's `req` is one of the reference's background messages: `answer` (handlers.ts) answers it, `res` carries
 *   the answer back under the same id. A frame's run events go to `onRun`.
 * - One frame alone (claimFrame): the step of a content script's run that the engine fills (service.ts fillStep). The
 *   frame is injected and asked `probe`; it is the engine's when its driver says it fills, by the same rule.
 * - 2026-12-06 (the owner: "Apply is not working on comeet"): before the tab's frames are read, the top frame is asked
 *   to open the application (`enter`): where the reference's filler of the page fills only an application already open
 *   and the site draws it on its own control's press (Comeet's "Apply for this job" draws the application's iframe:
 *   the driver's ENTRIES), the driver presses that control and waits for the application. The frames are then read
 *   until the frame it drew is there (ENGINE_ENTER_FRAMES_MS), so it is claimed with the others.
 * - 2026-12-10 (the audit's S3-02): a fill a frame's filler begins itself while its driver runs none (`self-start`: its
 *   next page after the person's Next) is answered `adopt`, with the run the service adopts it as (service.ts
 *   selfStart), whose Cancel and Skip then reach it, or with none; `wake` has a frame's driver make its filler at once,
 *   as the reference made it at the page's load.
 * - 2026-12-10 (the audit's S2-01 = S5-02): the page after a Submit the extension armed, loaded as a new document of the
 *   same origin (engine-confirm.ts), is injected and asked `confirm` (confirm): the driver reads it for the site's success
 *   rules against the armed address and answers a rule's id alone.
 */
import type { PortLike, SitesScripting, StorageArea } from '../../platform/types';
import { engineHrRefused, isCaptchaVendorUrl, isLinkedInHost } from '../../shared/hosts';
import { log } from '../../shared/log';
import type { Timers } from '../timers';
import {
  ENGINE_FILE, EngineMessageSchema, type EngineCommand, type EngineConfirm, type EngineDone, type EngineEnter,
  type EngineProbe, type EngineRunStart, type EngineSnapshot,
} from './wire';

/** Where an engine message came from: one document of one frame of a tab. */
export interface EngineFrom {
  tabId: number;
  frameId: number;
  documentId: string | undefined;
  url: string;
  /** 2026-12-10 (the audit's S4-05): the tab's window and its top address as Chrome gave them with the frame's port
   *  (`sender.tab`), which the reference's handlers read off their sender (handlers.ts). Absent where Chrome said none. */
  windowId?: number;
  tabUrl?: string;
}

/** A frame the engine holds, with what its driver said of it last. */
export interface EngineFrame extends EngineFrom {
  probe: EngineProbe;
}

/** A run event of a frame (engine/src/entries/content.ts start): its progress, its end, or its port gone mid-run. */
export type EngineRunEvent =
  | { event: 'started' }
  | { event: 'progress'; snapshot: EngineSnapshot }
  | { event: 'done'; done: EngineDone }
  | { event: 'gone' };

export interface EngineBridgeDeps {
  scripting: Pick<SitesScripting, 'inject' | 'topDocument' | 'frames'>;
  session: StorageArea;
  timers: Timers;
  /** Answers one reference background message from a frame (handlers.ts); a throw is the frame's rejection. */
  answer(name: string, body: unknown, from: EngineFrom): Promise<unknown>;
  /** A frame's run moved (started, progress, done) or its port went while it ran. */
  onRun(from: EngineFrom, runId: string, event: EngineRunEvent): void;
  /** 2026-12-10 (the audit's S3-02): a frame's filler began a fill of its own while its driver ran none; the run it is
   *  adopted as (service.ts selfStart), or null: refused, and (2026-12-10, the audit's review, B-1) the driver runs
   *  nothing of the fill. Absent: every one refused. */
  onSelfStart?(from: EngineFrom, probe: EngineProbe): Promise<EngineRunStart | null>;
}

export interface EngineBridge {
  /** A `tia-engine` port: kept when it comes from a document the worker injected, else closed. */
  accept(port: PortLike): void;
  /** Injects the engine into the tab's frames that may fill and answers the frames that do (empty: none). */
  claim(tabId: number): Promise<EngineFrame[]>;
  /** Injects the engine into one frame's document (unless it answers there already) and answers it when its driver
   *  says it fills; null otherwise. */
  claimFrame(frame: EngineFrom & { documentId: string }): Promise<EngineFrame | null>;
  /** Starts a frame's run; false when its port is gone. */
  start(frame: Pick<EngineFrom, 'tabId' | 'frameId'>, command: Omit<Extract<EngineCommand, { cmd: 'start' }>, 'kind' | 'cmd'>):
    boolean;
  /** 2026-12-10 (the audit's S3-02): tells a frame's driver to make its filler now (`wake`); false when its port is
   *  gone. */
  wake(frame: Pick<EngineFrom, 'tabId' | 'frameId'>): boolean;
  /** Stops every engine run of the tab; how many frames were told. 2026-12-10 (the audit's review, B-1): the tab's
   *  other frames drop what their filler armed to fill its next page by itself (uncounted). */
  cancel(tabId: number): number;
  /** Skips the field the frame's run is on; false when it runs nothing. */
  skip(tabId: number, frameId: number): boolean;
  /** Stops one frame's run `runId`; false when that frame runs another run, or none. */
  stop(tabId: number, frameId: number, runId: string): boolean;
  /** The runs of the tab going on now, by frame. */
  running(tabId: number): Array<{ frameId: number; runId: string }>;
  /** 2026-12-10 (the audit's S2-01): injects the engine into one frame's document (unless it answers there already) and
   *  asks it to read the page as the one after the Submit armed on `site` (the reference's submission rules' name) at
   *  `armedHref`: the id of the success rule that matched, else null (none matched, the site's errors showed, the frame
   *  may not be entered, or its driver did not answer in ENGINE_CONFIRM_MS). */
  confirm(frame: EngineFrom & { documentId: string }, site: string, armedHref: string): Promise<string | null>;
  /** The tab closed: its frames and records go. */
  forgetTab(tabId: number): Promise<void>;
}

/** How long a frame's driver may take to say `ready` after its injection (the bundle is large to parse). */
export const ENGINE_READY_MS = 10_000;
/** How long a driver may take to answer `probe` or `support`. */
export const ENGINE_ASK_MS = 4_000;
/** How long the top frame's driver may take to open the application (`enter`: its own waits in
 *  engine/src/entries/content.ts, ENTER_FIND_MS for the control to be drawn, ENTER_WAIT_MS for the application and
 *  ENTER_LOAD_MS for its load, and the answer's way back). */
export const ENGINE_ENTER_MS = 28_000;
/** After a press that opened the application, how long the tab's frames are read again for the frame it drew, and how
 *  often. */
export const ENGINE_ENTER_FRAMES_MS = 5_000;
export const ENGINE_ENTER_POLL_MS = 250;
/** 2026-12-10 (the audit's S2-01): how long a driver may take to answer `confirm` (engine/src/constants/driver.ts
 *  CONFIRM_WATCH_MS, its own watch of the page, and the answer's way back). */
export const ENGINE_CONFIRM_MS = 15_000;
/** At most this many of a tab's frames are injected besides its top frame. */
export const MAX_ENGINE_SUBFRAMES = 8;

const INJECTED_PREFIX = 'engine-injected:';

interface Connection {
  port: PortLike;
  from: EngineFrom;
  probe: EngineProbe | null;
  runId: string | null;
}

const keyOf = (tabId: number, frameId: number) => `${tabId}:${frameId}`;
const isWeb = (url: string) => /^https?:\/\//i.test(url);

/** The hosts the reference's content script was kept out of (its contents/index.js `exclude_matches`), beside the
 *  CAPTCHA and anti-bot vendors'. */
const REFERENCE_EXCLUDED = /(?:^|\.)(?:cloudflare\.com|protechts\.net|ns1p\.net|googletagmanager\.com|fls\.doubleclick\.net|demdex\.net|crcldu\.com)$/i;

/** Whether the engine may be injected into a frame at `url`: a web page that is no CAPTCHA or anti-bot vendor's frame
 *  (no script of the extension runs there: shared/hosts.ts CAPTCHA_VENDOR_MATCHES), not LinkedIn's (where the extension
 *  runs nothing), and none the reference kept its own script out of. The reference's frame rule matches a frame's whole
 *  address as text, so a vendor's widget whose address names the ATS page would match it. 2026-12-10 (S6-02): nor an
 *  employee HR system's page (shared/hosts.ts engineHrRefused), its candidate routes aside. */
export function engineMayEnter(url: string): boolean {
  if (!isWeb(url)) return false;
  try {
    const address = new URL(url);
    return !isCaptchaVendorUrl(address) && !isLinkedInHost(address.hostname) && !REFERENCE_EXCLUDED.test(address.hostname)
      && !engineHrRefused(address.href);
  } catch {
    return false;
  }
}

export function createEngineBridge(deps: EngineBridgeDeps): EngineBridge {
  const connections = new Map<string, Connection>();
  /** The top frames asked to `enter` that have not answered yet: a cancel of their tab tells them too, so a control
   *  drawn after the panel's Cancel is never pressed. */
  const entering = new Set<Connection>();
  /** Documents the worker injected, by frame key: the document id it injected into. */
  const injected = new Map<string, string>();
  /** 2026-12-10 (the audit's review, C-7): the injections under way, by `<frame key>|<document id>` (ensure). */
  const ensuring = new Map<string, Promise<Connection | null>>();
  /** Whoever waits for a frame's `ready`, by frame key. */
  const readyWaiters = new Map<string, Array<(connection: Connection | null) => void>>();
  /** Whoever waits for an answer to `probe` or `support`, by ref. */
  const askWaiters = new Map<number, (data: unknown) => void>();
  let nextRef = 1;

  async function wasInjected(from: EngineFrom): Promise<boolean> {
    const key = keyOf(from.tabId, from.frameId);
    const known = injected.get(key) ?? await deps.session.get(`${INJECTED_PREFIX}${key}`).catch(() => undefined);
    return typeof known === 'string' && (from.documentId === undefined || known === from.documentId);
  }

  async function markInjected(tabId: number, frameId: number, documentId: string): Promise<void> {
    const key = keyOf(tabId, frameId);
    injected.set(key, documentId);
    await deps.session.set({ [`${INJECTED_PREFIX}${key}`]: documentId }).catch(() => undefined);
  }

  function post(connection: Connection, message: unknown): boolean {
    try {
      connection.port.post(message);
      return true;
    } catch {
      return false;
    }
  }

  function settleReady(key: string, connection: Connection | null): void {
    const waiters = readyWaiters.get(key) ?? [];
    readyWaiters.delete(key);
    for (const waiter of waiters) waiter(connection);
  }

  function waitReady(key: string, ms: number): Promise<Connection | null> {
    return new Promise((resolve) => {
      let done = false;
      const finish = (connection: Connection | null) => {
        if (done) return;
        done = true;
        cancelTimer();
        resolve(connection);
      };
      const cancelTimer = deps.timers.after(ms, () => {
        const list = readyWaiters.get(key);
        if (list !== undefined) readyWaiters.set(key, list.filter((waiter) => waiter !== finish));
        finish(null);
      });
      readyWaiters.set(key, [...(readyWaiters.get(key) ?? []), finish]);
    });
  }

  function ask<T>(connection: Connection, command: (ref: number) => EngineCommand, ms = ENGINE_ASK_MS): Promise<T | null> {
    const ref = nextRef++;
    return new Promise((resolve) => {
      const cancelTimer = deps.timers.after(ms, () => {
        askWaiters.delete(ref);
        resolve(null);
      });
      askWaiters.set(ref, (data) => {
        cancelTimer();
        askWaiters.delete(ref);
        resolve(data as T);
      });
      if (!post(connection, command(ref))) {
        cancelTimer();
        askWaiters.delete(ref);
        resolve(null);
      }
    });
  }

  async function onRequest(connection: Connection, id: number, name: string, body: unknown): Promise<void> {
    try {
      const data = await deps.answer(name, body, connection.from);
      post(connection, { kind: 'res', id, data: data === undefined ? null : data });
    } catch (error) {
      log('engine.answer-failed');
      post(connection, { kind: 'res', id, error: error instanceof Error ? error.message.slice(0, 200) : 'failed' });
    }
  }

  /** 2026-12-10 (the audit's S3-02): answers a frame's `self-start` with `adopt`: the run the service adopts its fill
   *  as, which the frame's Cancel and Skip then reach, or none. An adoption its frame can no longer hear ends at once. */
  async function selfStart(connection: Connection, ref: number, probe: EngineProbe): Promise<void> {
    let adopted: EngineRunStart | null = null;
    try {
      adopted = connection.runId === null ? await deps.onSelfStart?.(connection.from, probe) ?? null : null;
    } catch {
      adopted = null;
    }
    if (adopted === null || connection.runId !== null) {
      if (adopted !== null) deps.onRun(connection.from, adopted.runId, { event: 'gone' });
      post(connection, { kind: 'cmd', cmd: 'adopt', ref, runId: null });
      return;
    }
    connection.runId = adopted.runId;
    if (!post(connection, { kind: 'cmd', cmd: 'adopt', ref, ...adopted })) {
      connection.runId = null;
      deps.onRun(connection.from, adopted.runId, { event: 'gone' });
    }
  }

  function listen(port: PortLike, from: EngineFrom): void {
    const key = keyOf(from.tabId, from.frameId);
    const earlier = connections.get(key);
    if (earlier !== undefined && earlier.port !== port) {
      try {
        earlier.port.disconnect();
      } catch {
        // already gone
      }
    }
    const connection: Connection = { port, from, probe: null, runId: earlier?.runId ?? null };
    connections.set(key, connection);
    port.onMessage((raw) => {
      const parsed = EngineMessageSchema.safeParse(raw);
      if (!parsed.success) {
        log('engine.bad-message');
        return;
      }
      const message = parsed.data;
      if (message.kind === 'req') {
        void onRequest(connection, message.id, message.name, message.body);
        return;
      }
      switch (message.event) {
        case 'ready':
          connection.probe = message.data;
          connection.from = { ...connection.from, url: message.data.url || connection.from.url };
          settleReady(key, connection);
          return;
        case 'probe':
          connection.probe = message.data;
          askWaiters.get(message.ref)?.(message.data);
          return;
        case 'support':
        case 'enter':
        case 'confirm':
          askWaiters.get(message.ref)?.(message.data);
          return;
        case 'started':
          connection.runId = message.runId;
          deps.onRun(connection.from, message.runId, { event: 'started' });
          return;
        case 'progress':
          deps.onRun(connection.from, message.runId, { event: 'progress', snapshot: message.data });
          return;
        case 'done':
          if (connection.runId === message.runId) connection.runId = null;
          deps.onRun(connection.from, message.runId, { event: 'done', done: message.data });
          return;
        case 'self-start':
          connection.probe = message.data;
          void selfStart(connection, message.ref, message.data);
          return;
      }
    });
    port.onDisconnect(() => {
      if (connections.get(key)?.port !== port) return;
      connections.delete(key);
      if (connection.runId !== null) deps.onRun(connection.from, connection.runId, { event: 'gone' });
    });
    // Said at once, so the frame's runtime counts the port as taken (engine/src/platform/runtime.ts refusals).
    post(connection, { kind: 'hello' });
  }

  /** Injects the engine into one document unless it already answers there; resolves its connection or null.
   *  2026-12-10 (the audit's review, C-7): once at a time per document: a call while its injection is under way waits
   *  for that one (ensuring), never injecting the engine there again. */
  function ensure(tabId: number, frameId: number, documentId: string): Promise<Connection | null> {
    const key = keyOf(tabId, frameId);
    const held = connections.get(key);
    if (held !== undefined && held.from.documentId === documentId) return Promise.resolve(held);
    const pending = ensuring.get(`${key}|${documentId}`);
    if (pending !== undefined) return pending;
    const run = injectInto(tabId, frameId, documentId).finally(() => {
      if (ensuring.get(`${key}|${documentId}`) === run) ensuring.delete(`${key}|${documentId}`);
    });
    ensuring.set(`${key}|${documentId}`, run);
    return run;
  }

  async function injectInto(tabId: number, frameId: number, documentId: string): Promise<Connection | null> {
    const key = keyOf(tabId, frameId);
    await markInjected(tabId, frameId, documentId);
    const ready = waitReady(key, ENGINE_READY_MS);
    try {
      await deps.scripting.inject(tabId, { frameId, documentId }, ENGINE_FILE);
    } catch {
      log('engine.inject-refused', { top: frameId === 0 });
      settleReady(key, null);
      return null;
    }
    return ready;
  }

  function ofTab(tabId: number): Connection[] {
    return [...connections.values()].filter((connection) => connection.from.tabId === tabId);
  }

  function pause(ms: number): Promise<void> {
    return new Promise((resolve) => {
      deps.timers.after(ms, resolve);
    });
  }

  /** The tab's subframes the engine may enter whose address the top frame's driver says it fills inside an iframe. */
  async function supportedSubframes(tabId: number, top: Connection) {
    const frames = (await deps.scripting.frames?.(tabId)) ?? [];
    const subframes = frames.filter((frame) => frame.frameId !== 0 && engineMayEnter(frame.url)).slice(0, 200);
    if (subframes.length === 0) return [];
    const answer = await ask<boolean[]>(top, (ref) => ({ kind: 'cmd', cmd: 'support', ref,
      urls: subframes.map((frame) => frame.url.slice(0, 4096)) }));
    return subframes.filter((_, index) => answer?.[index] === true).slice(0, MAX_ENGINE_SUBFRAMES);
  }

  /** The bridge's header (2026-12-06): the top frame opens the application where its site draws it on a press; the
   *  supported subframes then, read again after such a press until one it did not list before is there. */
  async function enterAndRead(tabId: number, top: Connection) {
    const before = await supportedSubframes(tabId, top);
    entering.add(top);
    let entered: EngineEnter | null;
    try {
      entered = await ask<EngineEnter>(top, (ref) => ({ kind: 'cmd', cmd: 'enter', ref }), ENGINE_ENTER_MS);
    } finally {
      entering.delete(top);
    }
    if (entered === null || !entered.pressed) return before;
    log('engine.entered', { open: entered.open });
    const known = new Set(before.map((frame) => `${frame.frameId}:${frame.documentId}`));
    let supported = before;
    for (let waited = 0; waited <= ENGINE_ENTER_FRAMES_MS; waited += ENGINE_ENTER_POLL_MS) {
      supported = await supportedSubframes(tabId, top);
      if (supported.some((frame) => !known.has(`${frame.frameId}:${frame.documentId}`))) break;
      await pause(ENGINE_ENTER_POLL_MS);
    }
    return supported;
  }

  return {
    accept(port) {
      const sender = port.sender;
      if (sender === undefined || sender.tabId === undefined || typeof sender.frameId !== 'number'
        || typeof sender.url !== 'string' || !isWeb(sender.url)) {
        port.disconnect();
        return;
      }
      // 2026-12-10 (the audit's review, D-7): the tab's window and top address are read here once, at the port's
      // connect, never again for each message, so a top page that changes its address in place leaves the old one.
      // None of the reference's handlers can act wrongly on it: the window's one reader opens a tab no run reaches
      // (JobScore's import; Dayforce's policy tabs are refused), and the top address's readers refuse on a stale one or
      // compare it with itself (handlers.test.ts "is read for its window and top address only by the handlers checked
      // for a stale one").
      const from: EngineFrom = { tabId: sender.tabId, frameId: sender.frameId, documentId: sender.documentId,
        url: sender.url, ...(typeof sender.windowId === 'number' ? { windowId: sender.windowId } : {}),
        ...(typeof sender.tabUrl === 'string' && isWeb(sender.tabUrl) ? { tabUrl: sender.tabUrl } : {}) };
      // Messages posted before the injection record is read are not lost: the port is heard at once, and closed if
      // the document turns out to be one the worker never injected.
      const early: unknown[] = [];
      const offEarly = port.onMessage((message) => {
        early.push(message);
      });
      void wasInjected(from).then((known) => {
        offEarly();
        if (!known) {
          log('engine.port-refused');
          port.disconnect();
          return;
        }
        const replay: Array<(message: unknown) => void> = [];
        const replaying: PortLike = {
          name: port.name,
          sender: port.sender,
          post: (message) => port.post(message),
          onMessage: (cb) => {
            replay.push(cb);
            return port.onMessage(cb);
          },
          onDisconnect: (cb) => port.onDisconnect(cb),
          disconnect: () => port.disconnect(),
        };
        listen(replaying, from);
        for (const message of early) for (const cb of replay) cb(message);
      }, () => port.disconnect());
    },

    async claim(tabId) {
      const top = await deps.scripting.topDocument(tabId);
      if (top === null || !engineMayEnter(top.url)) return [];
      const topConnection = await ensure(tabId, 0, top.documentId);
      if (topConnection === null) return [];
      const supported = await enterAndRead(tabId, topConnection);
      await Promise.all(supported.map((frame) => ensure(tabId, frame.frameId, frame.documentId)));
      const claimed: EngineFrame[] = [];
      for (const connection of ofTab(tabId)) {
        if (connection.from.frameId !== 0 && !supported.some((frame) => frame.frameId === connection.from.frameId)) continue;
        const probe = await ask<EngineProbe>(connection, (ref) => ({ kind: 'cmd', cmd: 'probe', ref }));
        if (probe !== null && probe.fills) claimed.push({ ...connection.from, url: probe.url || connection.from.url, probe });
      }
      log('engine.claimed', { frames: claimed.length });
      return claimed;
    },

    async claimFrame(frame) {
      if (!engineMayEnter(frame.url)) return null;
      const connection = await ensure(frame.tabId, frame.frameId, frame.documentId);
      if (connection === null) return null;
      const probe = await ask<EngineProbe>(connection, (ref) => ({ kind: 'cmd', cmd: 'probe', ref }));
      return probe !== null && probe.fills ? { ...connection.from, url: probe.url || connection.from.url, probe } : null;
    },

    start(frame, command) {
      const connection = connections.get(keyOf(frame.tabId, frame.frameId));
      if (connection === undefined) return false;
      connection.runId = command.runId;
      return post(connection, { kind: 'cmd', cmd: 'start', ...command });
    },

    wake(frame) {
      const connection = connections.get(keyOf(frame.tabId, frame.frameId));
      return connection !== undefined && post(connection, { kind: 'cmd', cmd: 'wake' });
    },

    cancel(tabId) {
      let told = 0;
      for (const connection of ofTab(tabId)) {
        if (connection.runId !== null) {
          if (post(connection, { kind: 'cmd', cmd: 'cancel', runId: connection.runId })) told += 1;
        } else if (entering.has(connection)) {
          if (post(connection, { kind: 'cmd', cmd: 'cancel' })) told += 1;
        } else {
          // 2026-12-10 (the audit's review, B-1): a frame with no run now drops what its filler armed to fill its next
          // page by itself (the driver's cancel with no fill going on): nothing a run there began goes on after the
          // stop. Not counted: no run was told.
          post(connection, { kind: 'cmd', cmd: 'cancel' });
        }
      }
      return told;
    },

    skip(tabId, frameId) {
      const connection = connections.get(keyOf(tabId, frameId));
      if (connection === undefined || connection.runId === null) return false;
      return post(connection, { kind: 'cmd', cmd: 'skip', runId: connection.runId });
    },

    stop(tabId, frameId, runId) {
      const connection = connections.get(keyOf(tabId, frameId));
      if (connection === undefined || connection.runId !== runId) return false;
      return post(connection, { kind: 'cmd', cmd: 'cancel', runId });
    },

    running(tabId) {
      return ofTab(tabId).flatMap((connection) => connection.runId === null ? []
        : [{ frameId: connection.from.frameId, runId: connection.runId }]);
    },

    async confirm(frame, site, armedHref) {
      if (!engineMayEnter(frame.url)) return null;
      const connection = await ensure(frame.tabId, frame.frameId, frame.documentId);
      if (connection === null) return null;
      const answer = await ask<EngineConfirm>(connection, (ref) => ({ kind: 'cmd', cmd: 'confirm', ref,
        site: site.slice(0, 80), armedHref: armedHref.slice(0, 4096) }), ENGINE_CONFIRM_MS);
      return answer?.ruleId ?? null;
    },

    async forgetTab(tabId) {
      for (const connection of ofTab(tabId)) {
        connections.delete(keyOf(tabId, connection.from.frameId));
        try {
          connection.port.disconnect();
        } catch {
          // already gone
        }
      }
      const keys = [...injected.keys()].filter((key) => key.startsWith(`${tabId}:`));
      for (const key of keys) injected.delete(key);
      const stored = Object.keys(await deps.session.getMany(`${INJECTED_PREFIX}${tabId}:`).catch(() => ({})));
      if (stored.length > 0) await deps.session.remove(stored).catch(() => undefined);
    },
  };
}
