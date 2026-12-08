/*
 * The engine's line to the worker in a page (engine/shims/runtime.js). 2026-12-07 (the owner's error page: "Uncaught
 * Error: Extension context invalidated."): once the extension is reloaded, updated or removed, a message to it is
 * dropped (post answers false) and a request rejects, never a throw from the driver's progress timer.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface Runtime {
  alive(): boolean;
  post(message: unknown): boolean;
  request(name: string, body: unknown): Promise<unknown>;
}

const sent: unknown[] = [];
let connects = 0;
let gone = false;

function fakeChrome() {
  const event = { addListener() {} };
  const runtime = {
    get id() {
      return gone ? undefined : 'extension';
    },
    connect: () => {
      connects += 1;
      return { onMessage: event, onDisconnect: event, postMessage: (message: unknown) => {
        if (gone) throw new Error('Extension context invalidated.');
        sent.push(message);
      } };
    },
  };
  return { runtime };
}

/** The shim, loaded afresh (its port is module state); a page script the tools' typecheck does not read. */
const RUNTIME = '../engine/shims/runtime.js';

async function load(): Promise<Runtime> {
  vi.resetModules();
  return await import(/* @vite-ignore */ RUNTIME) as Runtime;
}

beforeEach(() => {
  sent.length = 0;
  connects = 0;
  gone = false;
  (globalThis as Record<string, unknown>).chrome = fakeChrome();
});

afterEach(() => {
  delete (globalThis as Record<string, unknown>).chrome;
});

describe("the engine's line to the worker once the extension is gone", () => {
  it('drops a message on the open port, and opens none after it', async () => {
    const runtime = await load();
    expect(runtime.post({ kind: 'event', event: 'progress' })).toBe(true);
    expect(sent).toHaveLength(1);
    gone = true;
    expect(runtime.alive()).toBe(false);
    expect(() => runtime.post({ kind: 'event', event: 'progress' })).not.toThrow();
    expect(runtime.post({ kind: 'event', event: 'progress' })).toBe(false);
    expect(connects).toBe(1);
    await expect(runtime.request('getGptResults', {})).rejects.toThrow('Extension context invalidated.');
  });

  it('opens no port and rejects a request where the extension went before the first message', async () => {
    gone = true;
    const runtime = await load();
    expect(runtime.post({ kind: 'event', event: 'ready' })).toBe(false);
    await expect(runtime.request('getUserProfile', null)).rejects.toThrow('Extension context invalidated.');
    expect(connects).toBe(0);
  });
});
