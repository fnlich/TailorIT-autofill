import { describe, expect, it } from 'vitest';
import { memoryPortPair } from '../../platform/memory';
import type { PortLike, StorageArea } from '../../platform/types';
import { manualTimers } from '../timers';
import {
  createEngineBridge, ENGINE_ENTER_FRAMES_MS, ENGINE_ENTER_MS, ENGINE_ENTER_POLL_MS, ENGINE_READY_MS, engineMayEnter,
  type EngineBridgeDeps, type EngineRunEvent,
} from './bridge';
import { ENGINE_FILE, ENGINE_PORT } from './wire';

const TAB = 7;
const TOP_URL = 'https://acme.example.com/careers/apply';
const EMBED_URL = 'https://job-boards.greenhouse.io/embed/job_app?for=acme&token=1';
const AD_URL = 'https://ads.example.net/frame';

function memoryArea(): StorageArea & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>();
  return {
    data,
    get: async (key) => data.get(key),
    getMany: async (prefix) => Object.fromEntries([...data].filter(([key]) => key.startsWith(prefix))),
    set: async (entries) => {
      for (const [key, value] of Object.entries(entries)) data.set(key, value);
    },
    remove: async (keys) => {
      for (const key of keys) data.delete(key);
    },
    restrictToTrustedContexts: async () => undefined,
  };
}

const flush = async () => {
  for (let round = 0; round < 20; round += 1) await Promise.resolve();
};

interface FakeFrame {
  frameId: number;
  documentId: string;
  url: string;
  fills: boolean;
  /** Its page end, once injected. */
  page?: PortLike;
  commands: Array<Record<string, unknown>>;
  replies: unknown[];
}

/** A tab whose frames run a scripted engine: injected, each opens its port, says `ready`, and answers the worker.
 *  `enter`: the top frame's answer to `enter` (none pressed by default), given the tab's frames to draw one into;
 *  `quietEnter`: the top frame never answers it. */
function fakeTab(options: { subframes?: boolean; silent?: boolean; top?: string; extra?: string[];
  enter?: (frames: FakeFrame[]) => { pressed: boolean; open: boolean }; quietEnter?: boolean } = {}) {
  const top = options.top ?? TOP_URL;
  const frames: FakeFrame[] = [
    { frameId: 0, documentId: 'doc-top', url: top, fills: false, commands: [], replies: [] },
    ...(options.subframes === false ? [] : [
      { frameId: 3, documentId: 'doc-embed', url: EMBED_URL, fills: true, commands: [], replies: [] },
      { frameId: 4, documentId: 'doc-ad', url: AD_URL, fills: false, commands: [], replies: [] },
    ]),
    ...(options.extra ?? []).map((url, index) => ({ frameId: 10 + index, documentId: `doc-extra-${index}`, url,
      fills: true, commands: [], replies: [] })),
  ];
  const injected: Array<{ frameId: number; documentId?: string; file: string }> = [];
  const runs: Array<{ runId: string; event: EngineRunEvent }> = [];
  const asked: Array<{ name: string; body: unknown; frameId: number }> = [];
  const session = memoryArea();
  const timers = manualTimers();

  const probeOf = (frame: FakeFrame) => ({ site: frame.fills ? 'greenhouse' : null, top: frame.frameId === 0,
    fills: frame.fills, url: frame.url, running: false });

  function open(frame: FakeFrame): void {
    const [page, worker] = memoryPortPair(ENGINE_PORT, { id: 'ext', tabId: TAB, frameId: frame.frameId,
      documentId: frame.documentId, url: frame.url });
    frame.page = page;
    page.onMessage((raw) => {
      const message = raw as Record<string, unknown>;
      if (message.kind === 'res') {
        frame.replies.push(message);
        return;
      }
      if (message.kind !== 'cmd') return;
      frame.commands.push(message);
      if (message.cmd === 'probe') page.post({ kind: 'event', event: 'probe', ref: message.ref, data: probeOf(frame) });
      if (message.cmd === 'support') {
        page.post({ kind: 'event', event: 'support', ref: message.ref,
          data: (message.urls as string[]).map((url) => url.includes('greenhouse.io')) });
      }
      if (message.cmd === 'enter' && options.quietEnter !== true) {
        page.post({ kind: 'event', event: 'enter', ref: message.ref,
          data: options.enter?.(frames) ?? { pressed: false, open: false } });
      }
      if (message.cmd === 'start') {
        const runId = message.runId as string;
        page.post({ kind: 'event', event: 'started', runId, data: { ...probeOf(frame), running: true } });
      }
    });
    bridge.accept(worker);
    if (options.silent !== true) page.post({ kind: 'event', event: 'ready', data: probeOf(frame) });
  }

  const deps: EngineBridgeDeps = {
    scripting: {
      inject: async (tabId, target, file) => {
        injected.push({ ...target, file });
        const frame = frames.find((each) => each.frameId === target.frameId);
        if (tabId !== TAB || frame === undefined) throw new Error('no frame');
        queueMicrotask(() => open(frame));
      },
      topDocument: async () => ({ documentId: 'doc-top', url: top }),
      frames: async () => frames.map(({ frameId, documentId, url }) => ({ frameId, documentId, url })),
    },
    session,
    timers,
    answer: async (name, body, from) => {
      asked.push({ name, body, frameId: from.frameId });
      if (name === 'boom') throw new Error('no such handler');
      return { echoed: body };
    },
    onRun: (_from, runId, event) => runs.push({ runId, event }),
  };
  const bridge = createEngineBridge(deps);
  return { bridge, frames, injected, runs, asked, session, timers };
}

describe('the engine bridge', () => {
  it("injects the top frame, then the subframes the reference fills, and claims the frames whose driver fills", async () => {
    const tab = fakeTab();
    const claimed = await tab.bridge.claim(TAB);
    expect(tab.injected.map((entry) => [entry.frameId, entry.documentId, entry.file])).toEqual([
      [0, 'doc-top', ENGINE_FILE], [3, 'doc-embed', ENGINE_FILE]]);
    expect(claimed.map((frame) => [frame.frameId, frame.url, frame.probe.site])).toEqual([[3, EMBED_URL, 'greenhouse']]);
    expect(tab.frames[0]!.commands.find((command) => command.cmd === 'support')).toMatchObject({
      urls: [EMBED_URL, AD_URL] });
    expect(tab.session.data.get(`engine-injected:${TAB}:3`)).toBe('doc-embed');
  });

  it("never enters a CAPTCHA or anti-bot vendor's frame, LinkedIn's, or a host the reference kept out of", async () => {
    // Each address names the ATS page, so the reference's frame rule (a text match on the whole address) would claim it.
    const vendors = [
      'https://newassets.hcaptcha.com/captcha/v1/abc/static/hcaptcha.html#frame=challenge&host=boards.greenhouse.io',
      'https://www.google.com/recaptcha/api2/anchor?co=aHR0cHM6Ly9ib2FyZHMuZ3JlZW5ob3VzZS5pbw&origin=boards.greenhouse.io',
      'https://challenges.cloudflare.com/cdn-cgi/challenge-platform/h/b/turnstile?parent=boards.greenhouse.io',
      'https://www.linkedin.com/talentwidgets/apply-with-linkedin?referrer=boards.greenhouse.io',
      'https://www.googletagmanager.com/ns.html?id=GTM-1&page=boards.greenhouse.io',
      'https://lnkd.demdex.net/dest5.html?d_nsid=0#https%3A%2F%2Fboards.greenhouse.io',
    ];
    const tab = fakeTab({ extra: vendors });
    const claimed = await tab.bridge.claim(TAB);
    expect(tab.injected.map((entry) => entry.frameId)).toEqual([0, 3]);
    expect(tab.frames[0]!.commands.find((command) => command.cmd === 'support')).toMatchObject({
      urls: [EMBED_URL, AD_URL] });
    expect(claimed.map((frame) => frame.frameId)).toEqual([3]);
    for (const url of vendors) expect(engineMayEnter(url), url).toBe(false);
    expect(engineMayEnter('https://www.google.com/search?q=greenhouse')).toBe(true);
    expect(engineMayEnter('https://jobs.lever.co/acme/1/apply?ref=hcaptcha.com')).toBe(true);

    const vendorTop = fakeTab({ top: vendors[0] });
    expect(await vendorTop.bridge.claim(TAB)).toEqual([]);
    expect(vendorTop.injected).toEqual([]);
  });

  // 2026-12-06 (the owner: "Apply is not working on comeet"): the top frame opens the application first.
  it('asks the top frame alone to open the application, and claims the frame its press drew', async () => {
    const APPLY_URL = 'https://job-boards.greenhouse.io/embed/job_app?for=acme&token=2';
    const tab = fakeTab({ enter: (frames) => {
      // The press draws the application's frame (the Comeet posting's iframe) a moment later.
      queueMicrotask(() => frames.push({ frameId: 9, documentId: 'doc-apply', url: APPLY_URL, fills: true, commands: [],
        replies: [] }));
      return { pressed: true, open: true };
    } });
    const claimed = await tab.bridge.claim(TAB);
    expect(tab.frames[0]!.commands.filter((command) => command.cmd === 'enter')).toHaveLength(1);
    for (const frame of tab.frames.slice(1)) expect(frame.commands.some((command) => command.cmd === 'enter')).toBe(false);
    expect(claimed.map((frame) => frame.frameId).sort()).toEqual([3, 9]);
    expect(tab.injected.map((entry) => entry.frameId)).toEqual([0, 3, 9]);
  });

  it('reads the frames once when nothing was pressed (no entry, or the application shows already)', async () => {
    for (const enter of [{ pressed: false, open: false }, { pressed: false, open: true }]) {
      const tab = fakeTab({ enter: () => enter });
      expect((await tab.bridge.claim(TAB)).map((frame) => frame.frameId)).toEqual([3]);
      expect(tab.frames[0]!.commands.map((command) => command.cmd)).toEqual(['support', 'enter', 'probe']);
    }
  });

  it('after a press that drew no new frame, reads the frames until ENGINE_ENTER_FRAMES_MS, then claims what is there',
    async () => {
      const tab = fakeTab({ enter: () => ({ pressed: true, open: false }) });
      let done = false;
      const claiming = tab.bridge.claim(TAB).then((claimed) => {
        done = true;
        return claimed;
      });
      for (let waited = 0; waited <= ENGINE_ENTER_FRAMES_MS + ENGINE_ENTER_POLL_MS && !done; waited += ENGINE_ENTER_POLL_MS) {
        await flush();
        tab.timers.advance(ENGINE_ENTER_POLL_MS);
      }
      await flush();
      expect(done).toBe(true);
      expect((await claiming).map((frame) => frame.frameId)).toEqual([3]);
      const supports = tab.frames[0]!.commands.filter((command) => command.cmd === 'support').length;
      expect(supports).toBeGreaterThan(2);
      expect(supports).toBeLessThanOrEqual(ENGINE_ENTER_FRAMES_MS / ENGINE_ENTER_POLL_MS + 3);
    });

  it('a top frame that never answers `enter` delays the claim by ENGINE_ENTER_MS, no more', async () => {
    const tab = fakeTab({ quietEnter: true });
    let done = false;
    const claiming = tab.bridge.claim(TAB).then((claimed) => {
      done = true;
      return claimed;
    });
    await flush();
    tab.timers.advance(ENGINE_ENTER_MS - 1);
    await flush();
    expect(done).toBe(false);
    tab.timers.advance(1);
    await flush();
    expect((await claiming).map((frame) => frame.frameId)).toEqual([3]);
  });

  // 2026-12-07 (RippleHire's Apply, drawn about 9 s after its page loads): the driver waits for the control, so the
  // panel's Cancel meanwhile reaches the top frame, which then never presses it; once it answered, Cancel leaves it.
  it('tells the top frame of a Cancel while it waits to enter, and only then', async () => {
    const tab = fakeTab({ quietEnter: true });
    const claiming = tab.bridge.claim(TAB);
    await flush();
    expect(tab.frames[0]!.commands.map((command) => command.cmd)).toEqual(['support', 'enter']);
    expect(tab.bridge.cancel(TAB)).toBe(1);
    await flush();
    expect(tab.frames[0]!.commands.at(-1)).toEqual({ kind: 'cmd', cmd: 'cancel' });
    tab.timers.advance(ENGINE_ENTER_MS);
    await flush();
    await claiming;
    const commands = tab.frames[0]!.commands.length;
    expect(tab.bridge.cancel(TAB)).toBe(0);
    await flush();
    expect(tab.frames[0]!.commands).toHaveLength(commands);
  });

  it('claims nothing when no frame fills, and never injects twice into a document that answers', async () => {
    const tab = fakeTab({ subframes: false });
    expect(await tab.bridge.claim(TAB)).toEqual([]);
    expect(await tab.bridge.claim(TAB)).toEqual([]);
    expect(tab.injected).toHaveLength(1);
  });

  it("answers a frame's requests under their id, a throw as the frame's error", async () => {
    const tab = fakeTab();
    await tab.bridge.claim(TAB);
    const embed = tab.frames[1]!;
    embed.page!.post({ kind: 'req', id: 1, name: 'getAutofillInfo', body: { a: 1 } });
    embed.page!.post({ kind: 'req', id: 2, name: 'boom' });
    embed.page!.post({ kind: 'req', id: 'x', name: 'bad' });
    await flush();
    expect(tab.asked).toEqual([{ name: 'getAutofillInfo', body: { a: 1 }, frameId: 3 }, { name: 'boom', body: undefined,
      frameId: 3 }]);
    expect(embed.replies).toEqual([{ kind: 'res', id: 1, data: { echoed: { a: 1 } } },
      { kind: 'res', id: 2, error: 'no such handler' }]);
  });

  it('starts, cancels and skips a run, and reports its port going mid-run', async () => {
    const tab = fakeTab();
    await tab.bridge.claim(TAB);
    expect(tab.bridge.start({ tabId: TAB, frameId: 3 }, { runId: 'run-1', autofillInfo: {} })).toBe(true);
    await flush();
    expect(tab.runs).toEqual([{ runId: 'run-1', event: { event: 'started' } }]);
    expect(tab.bridge.running(TAB)).toEqual([{ frameId: 3, runId: 'run-1' }]);
    expect(tab.bridge.skip(TAB, 3)).toBe(true);
    expect(tab.bridge.skip(TAB, 0)).toBe(false);
    expect(tab.bridge.cancel(TAB)).toBe(1);
    await flush();
    expect(tab.frames[1]!.commands.map((command) => command.cmd)).toEqual(['probe', 'start', 'skip', 'cancel']);
    tab.frames[1]!.page!.disconnect();
    await flush();
    expect(tab.runs.at(-1)).toEqual({ runId: 'run-1', event: { event: 'gone' } });
    expect(tab.bridge.start({ tabId: TAB, frameId: 3 }, { runId: 'run-2' })).toBe(false);
  });

  it('closes a port from a document the worker never injected', async () => {
    const tab = fakeTab();
    const [page, worker] = memoryPortPair(ENGINE_PORT, { id: 'ext', tabId: TAB, frameId: 0, documentId: 'doc-top',
      url: TOP_URL });
    let closed = false;
    page.onDisconnect(() => {
      closed = true;
    });
    tab.bridge.accept(worker);
    page.post({ kind: 'req', id: 1, name: 'getAutofillInfo' });
    await flush();
    expect(closed).toBe(true);
    expect(tab.asked).toEqual([]);
  });

  it('closes a port that is not a web page', async () => {
    const tab = fakeTab();
    const [page, worker] = memoryPortPair(ENGINE_PORT, { id: 'ext', tabId: TAB, frameId: 0, url: 'chrome://newtab/' });
    let closed = false;
    page.onDisconnect(() => {
      closed = true;
    });
    tab.bridge.accept(worker);
    await flush();
    expect(closed).toBe(true);
  });

  it('gives up on a frame whose driver never says ready', async () => {
    const tab = fakeTab({ subframes: false, silent: true });
    const claiming = tab.bridge.claim(TAB);
    await flush();
    tab.timers.advance(ENGINE_READY_MS);
    expect(await claiming).toEqual([]);
  });

  it('forgets a closed tab: its ports and its injection records', async () => {
    const tab = fakeTab();
    await tab.bridge.claim(TAB);
    await tab.bridge.forgetTab(TAB);
    expect([...tab.session.data.keys()].filter((key) => key.startsWith('engine-injected:'))).toEqual([]);
    expect(tab.bridge.running(TAB)).toEqual([]);
    expect(tab.bridge.skip(TAB, 3)).toBe(false);
  });
});
