/*
 * The `chrome` the engine's page code sees (engine/src/platform/chrome-content.ts). 2026-12-08, the owner, from Chrome's Errors
 * page: "Uncaught Error: Extension context invalidated.", engine.js, on Rippling's and Greenhouse's applications. A page
 * outlives the extension that filled it (reloaded, updated, removed), and what the reference left in it (its Submit
 * tracking, its field progress, its storage watchers) calls Chrome's APIs, which throw now. Its asks of the worker:
 * test/engine-runtime.test.ts. Vitest fails a run on an unhandled rejection, so each test here also says nothing was left
 * to reject.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

type Listener = (...args: unknown[]) => void;

/** A page script the tools' typecheck does not read. */
const GUARD = '../engine/src/platform/chrome-content.ts';

const GONE = 'Extension context invalidated.';
const holder = globalThis as unknown as { chrome?: unknown };

/** Whether `promise` settled within a moment: 'pending' when it did not. */
async function within(promise: Promise<unknown>, ms = 50): Promise<string> {
  return Promise.race([
    promise.then((value) => `resolved ${String(value)}`, (error: unknown) => `rejected ${(error as Error).message}`),
    new Promise<string>((done) => setTimeout(() => done('pending'), ms)),
  ]);
}

/** A Chrome extension namespace that throws as Chrome's does once `gone()` is called. */
function fakeChrome() {
  let there = true;
  const throwsWhenGone = <T>(answer: () => T) => () => {
    if (!there) throw new Error(GONE);
    return answer();
  };
  const added: Listener[] = [];
  let late: ((error: Error) => void) | null = null;
  const runtime = {
    get id() {
      return there ? 'extension-id' : undefined;
    },
    get lastError(): unknown {
      if (!there) throw new Error(GONE);
      return undefined;
    },
    getManifest(this: unknown) {
      if (!there) throw new Error(GONE);
      return { version: '1.2.3', self: this === runtime };
    },
    sendMessage: () => new Promise((_resolve, reject) => {
      late = reject;
    }),
    onMessage: {
      addListener: (listener: Listener) => {
        if (!there) throw new Error(GONE);
        added.push(listener);
      },
      removeListener: throwsWhenGone(() => undefined),
    },
    fail: () => {
      throw new Error('the API refused');
    },
  };
  return {
    chrome: { runtime, storage: { local: { get: throwsWhenGone(async () => ({})) } } },
    runtime,
    added,
    gone() {
      there = false;
    },
    rejectLate() {
      late?.(new Error(GONE));
    },
  };
}

interface Guarded {
  runtime?: {
    id?: string;
    lastError?: unknown;
    getManifest(): { version: string; self: boolean } | undefined;
    sendMessage(): Promise<unknown> | undefined;
    onMessage: { addListener(listener: Listener): void; removeListener(listener: Listener): void };
    fail(): void;
  };
  storage?: { local: { get(): Promise<unknown> | undefined } };
}

describe("the engine's `chrome` in a page", () => {
  let fake: ReturnType<typeof fakeChrome>;
  let chrome: Guarded;

  beforeEach(async () => {
    fake = fakeChrome();
    holder.chrome = fake.chrome;
    ({ chrome } = await import(/* @vite-ignore */ GUARD) as { chrome: Guarded });
  });
  afterEach(() => {
    delete holder.chrome;
  });

  it("is Chrome's own while the extension is there: its answers, its `this` and its errors", async () => {
    expect(chrome.runtime!.id).toBe('extension-id');
    expect(chrome.runtime!.getManifest()).toEqual({ version: '1.2.3', self: true });
    expect(() => chrome.runtime!.fail()).toThrow('the API refused');
    const listener: Listener = () => undefined;
    chrome.runtime!.onMessage.addListener(listener);
    expect(fake.added).toEqual([listener]);
    expect(chrome.runtime!.onMessage).toBe(chrome.runtime!.onMessage);
    expect('runtime' in chrome).toBe(true);
    expect(typeof chrome.runtime!.getManifest).toBe('function');
    const asked = chrome.runtime!.sendMessage()!;
    fake.rejectLate();
    await expect(asked).rejects.toThrow(GONE);
  });

  it('calls nothing and throws nothing once the extension is gone', async () => {
    const watcher = chrome.runtime!.onMessage;
    fake.gone();
    expect(chrome.runtime!.id).toBeUndefined();
    expect(chrome.runtime!.lastError).toBeUndefined();
    expect(chrome.runtime!.getManifest()).toBeUndefined();
    expect(() => watcher.removeListener(() => undefined)).not.toThrow();
    expect(() => chrome.runtime!.onMessage.addListener(() => undefined)).not.toThrow();
    expect(chrome.storage!.local.get()).toBeUndefined();
    expect(fake.added).toEqual([]);
  });

  it('never settles what an API answered while there, when it fails because the extension went', async () => {
    const asked = chrome.runtime!.sendMessage()!;
    fake.gone();
    fake.rejectLate();
    expect(await within(asked)).toBe('pending');
  });

  it('reads nothing where the frame has no `chrome`', () => {
    delete holder.chrome;
    expect(chrome.runtime).toBeUndefined();
    expect('runtime' in chrome).toBe(false);
  });
});
