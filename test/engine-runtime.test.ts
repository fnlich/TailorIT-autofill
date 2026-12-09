/*
 * The engine's line to the worker in a page (engine/src/platform/runtime.ts). 2026-12-07 (the owner's error page: "Uncaught
 * Error: Extension context invalidated."): once the extension is reloaded, updated or removed, a message to it is
 * dropped (post answers false), never a throw from the driver's progress timer. 2026-12-08 (the owner's error page again,
 * on Rippling and Greenhouse: "Uncaught (in promise) Error: Extension context invalidated."): a request then never
 * settles, where it rejected, since the reference awaits most of its asks without a catch. Vitest fails a run on an
 * unhandled rejection, so each test here also says nothing was left to reject.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface Runtime {
  alive(): boolean;
  post(message: unknown): boolean;
  request(name: string, body?: unknown): Promise<unknown>;
  listen(listener: (message: unknown) => void): () => void;
}

type Sent = { kind: string; id?: number; name?: string; body?: unknown; event?: string };

const sent: Sent[] = [];
let connects = 0;
let gone = false;
let onMessage: Array<(message: unknown) => void> = [];
let onDisconnect: Array<() => void> = [];

function fakeChrome() {
  const runtime = {
    get id() {
      return gone ? undefined : 'extension';
    },
    get lastError(): unknown {
      if (gone) throw new Error('Extension context invalidated.');
      return undefined;
    },
    connect: () => {
      if (gone) throw new Error('Extension context invalidated.');
      connects += 1;
      let open = true;
      onDisconnect.push(() => {
        open = false;
      });
      return {
        onMessage: { addListener: (listener: (message: unknown) => void) => onMessage.push(listener) },
        onDisconnect: { addListener: (listener: () => void) => onDisconnect.push(listener) },
        postMessage: (message: Sent) => {
          if (gone) throw new Error('Extension context invalidated.');
          if (!open) throw new Error('Attempting to use a disconnected port object');
          sent.push(message);
        },
      };
    },
  };
  return { runtime };
}

/** The worker answers request `id`. */
function answer(id: number, data: unknown): void {
  for (const listener of onMessage) listener({ kind: 'res', id, data });
}

/** The port closes: the worker stopped, or the extension went (`gone` set first). */
function drop(): void {
  const listeners = onDisconnect;
  onDisconnect = [];
  onMessage = [];
  for (const listener of listeners) listener();
}

/** Whether `promise` settled within a moment: 'pending' when it did not. */
async function within(promise: Promise<unknown>, ms = 50): Promise<string> {
  return Promise.race([
    promise.then((value) => `resolved ${JSON.stringify(value)}`, (error: unknown) => `rejected ${(error as Error).message}`),
    new Promise<string>((done) => setTimeout(() => done('pending'), ms)),
  ]);
}

/** The shim, loaded afresh (its port is module state); a page script the tools' typecheck does not read. */
const RUNTIME = '../engine/src/platform/runtime.ts';

async function load(): Promise<Runtime> {
  vi.resetModules();
  return await import(/* @vite-ignore */ RUNTIME) as Runtime;
}

beforeEach(() => {
  sent.length = 0;
  connects = 0;
  gone = false;
  onMessage = [];
  onDisconnect = [];
  (globalThis as Record<string, unknown>).chrome = fakeChrome();
});

afterEach(() => {
  delete (globalThis as Record<string, unknown>).chrome;
});

describe("the engine's line to the worker while the extension is there", () => {
  it("resolves the worker's answer", async () => {
    const runtime = await load();
    const asked = runtime.request('getAutofillConfig');
    expect(sent).toEqual([{ kind: 'req', id: 1, name: 'getAutofillConfig', body: null }]);
    answer(1, { stream: false });
    await expect(asked).resolves.toEqual({ stream: false });
  });

  it('fails an ask when the worker stops', async () => {
    const runtime = await load();
    const asked = runtime.request('resolveAutofillOperation', { source: 'rippling' });
    drop();
    await expect(asked).rejects.toThrow('The extension worker went away.');
  });
});

describe("the engine's line to the worker once the extension is gone", () => {
  it('drops a message on the open port, opens none after it, and leaves a request unanswered', async () => {
    const runtime = await load();
    expect(runtime.post({ kind: 'event', event: 'progress' })).toBe(true);
    expect(sent).toHaveLength(1);
    gone = true;
    expect(runtime.alive()).toBe(false);
    expect(() => runtime.post({ kind: 'event', event: 'progress' })).not.toThrow();
    expect(runtime.post({ kind: 'event', event: 'progress' })).toBe(false);
    expect(connects).toBe(1);
    expect(await within(runtime.request('getGptResults', {}))).toBe('pending');
  });

  it('opens no port, and never answers nor fails a request, where the extension went before the first message', async () => {
    gone = true;
    const runtime = await load();
    expect(runtime.post({ kind: 'event', event: 'ready' })).toBe(false);
    expect(await within(runtime.request('getUserProfile', null))).toBe('pending');
    expect(connects).toBe(0);
  });

  it('leaves an ask unanswered when its port closes because the extension went', async () => {
    const runtime = await load();
    const asked = runtime.request('resolveAutofillOperation', { source: 'greenhouse' });
    gone = true;
    drop();
    expect(await within(asked)).toBe('pending');
    expect(await within(runtime.request('saveSubmitStatus', { status: 'submit' }))).toBe('pending');
  });

  it('opens no port, and throws nothing, for a listener', async () => {
    gone = true;
    const runtime = await load();
    expect(() => runtime.listen(() => undefined)).not.toThrow();
    expect(connects).toBe(0);
  });
});
