// 2026-12-06: the one wrapper of a runtime port, and the extension's addresses read once (platform/port.ts), for the
// two messages on Chrome's Errors page: "Unchecked runtime.lastError" and "Extension context invalidated".
import { afterEach, describe, expect, it, vi } from 'vitest';
import { browser } from 'wxt/browser';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { extensionUrls, wrapPort } from './port';

type Listener = (...args: unknown[]) => void;

/** A raw port as the browser gives it: its events, and a post and a close that throw when told to. */
function rawPort(throws: { post?: boolean; disconnect?: boolean } = {}) {
  const messages = new Set<Listener>();
  const closes = new Set<Listener>();
  const event = (set: Set<Listener>) => ({ addListener: (cb: Listener) => set.add(cb), removeListener: (cb: Listener) => set.delete(cb) });
  const posted: unknown[] = [];
  const port = {
    name: 'panel',
    onMessage: event(messages),
    onDisconnect: event(closes),
    postMessage(message: unknown) {
      if (throws.post) throw new Error('Attempting to use a disconnected port object');
      posted.push(message);
    },
    disconnect() {
      if (throws.disconnect) throw new Error('Extension context invalidated.');
    },
  };
  return { port: port as unknown as Parameters<typeof wrapPort>[0], posted, messages, closes };
}

/** runtime.lastError as a getter that counts its reads, or throws (the extension's context is gone). */
function watchLastError(throws = false): { reads: () => number } {
  let reads = 0;
  Object.defineProperty(browser.runtime, 'lastError', { configurable: true, get() {
    reads += 1;
    if (throws) throw new Error('Extension context invalidated.');
    return { message: 'The page keeping the extension port is moved into back/forward cache, so the message channel is closed.' };
  } });
  return { reads: () => reads };
}

afterEach(() => {
  Reflect.deleteProperty(browser.runtime, 'lastError');
  vi.restoreAllMocks();
  fakeBrowser.reset();
});

describe('a runtime port, wrapped', () => {
  it('reads the browser\'s reason for a close before its listener runs, so Chrome reports nothing unchecked', () => {
    const lastError = watchLastError();
    const raw = rawPort();
    const heard: number[] = [];
    const stop = wrapPort(raw.port).onDisconnect(() => heard.push(lastError.reads()));
    for (const close of raw.closes) close();
    // Read by the port itself, then by the listener's wrapper, before the listener runs.
    expect(heard).toEqual([2]);
    stop();
    // The port's own read stays.
    expect(raw.closes.size).toBe(1);
  });

  it('reads the reason for a close no one listens to: before any caller listened, and after each stopped', () => {
    const lastError = watchLastError();
    const unheard = rawPort();
    wrapPort(unheard.port);
    for (const close of unheard.closes) close();
    expect(lastError.reads()).toBe(1);
    const left = rawPort();
    const stop = wrapPort(left.port).onDisconnect(() => undefined);
    stop();
    for (const close of left.closes) close();
    expect(lastError.reads()).toBe(2);
  });

  it('still tells its listener of the close when even the reason cannot be read', () => {
    watchLastError(true);
    const raw = rawPort();
    const closed = vi.fn();
    wrapPort(raw.port).onDisconnect(closed);
    for (const close of raw.closes) close();
    expect(closed).toHaveBeenCalledOnce();
  });

  it('throws on a message to a port that closed (its caller learns the port is gone), never on closing one', () => {
    const open = rawPort();
    wrapPort(open.port).post({ a: 1 });
    expect(open.posted).toEqual([{ a: 1 }]);
    const gone = wrapPort(rawPort({ post: true, disconnect: true }).port);
    expect(() => gone.post({ a: 2 })).toThrow(/disconnected/);
    expect(() => gone.disconnect()).not.toThrow();
  });

  it('hands its messages on, and names its sender when it has one', () => {
    const raw = rawPort();
    const sender = { tabId: 3, frameId: 0, url: 'https://jobs.example.com/' } as never;
    const wrapped = wrapPort(raw.port, sender);
    const heard: unknown[] = [];
    wrapped.onMessage((message) => heard.push(message));
    for (const listener of raw.messages) listener({ type: 'x' });
    expect(heard).toEqual([{ type: 'x' }]);
    expect(wrapped.sender).toBe(sender);
    expect('sender' in wrapPort(raw.port)).toBe(false);
  });
});

describe("the extension's own addresses", () => {
  it('works each one out from the root it read once, so a page left behind after a reload draws its links', () => {
    const getURL = vi.spyOn(browser.runtime, 'getURL').mockReturnValue('chrome-extension://abc/' as never);
    const urls = extensionUrls();
    getURL.mockImplementation(() => {
      throw new Error('Extension context invalidated.');
    });
    expect(urls('/options.html#profile')).toBe('chrome-extension://abc/options.html#profile');
    expect(urls('report.html')).toBe('chrome-extension://abc/report.html');
    expect(getURL).toHaveBeenCalledOnce();
  });

  it('gives "#" for every path when the extension was already gone as the page drew', () => {
    vi.spyOn(browser.runtime, 'getURL').mockImplementation(() => {
      throw new Error('Extension context invalidated.');
    });
    expect(extensionUrls()('/options.html')).toBe('#');
  });
});
