/*
 * 2026-12-10 (the audit's B-12): a tab Chrome replaced with another (tabs.onReplaced: a prerendered page shown in its
 * place, under a new tab id). The engine's state of the tab it replaced goes, as when that tab closes, and none of it
 * moves to the tab shown in its place; 2026-12-11, and so does everything else the worker keeps for it.
 */
import { describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { startTestWorker, tokenRecord } from '../worker.testkit';

/** The frames the engine's driver was injected into, as the worker keeps them (bridge.ts INJECTED_PREFIX). */
const injectedKeys = async () => Object.keys(await fakeBrowser.storage.session.get(null))
  .filter((key) => key.startsWith('engine-injected:')).sort();

describe('the autofill engine and a tab Chrome replaced (the audit, B-12)', () => {
  it('forgets the tab replaced as a closed one, and gives the tab shown in its place nothing of it', async () => {
    const worker = await startTestWorker({ token: tokenRecord() });
    await fakeBrowser.storage.session.set({ 'engine-injected:7:0': 'doc-1', 'engine-injected:7:3': 'doc-2',
      'engine-injected:8:0': 'doc-3' });
    worker.fakes.onTabReplaced.trigger(9, 7);
    await vi.waitFor(async () => expect(await injectedKeys()).toEqual(['engine-injected:8:0']));
  });

  // 2026-12-11 (the review of B-12): Chrome sends no onRemoved for the id it retired, so everything else the worker keeps
  // for that tab goes too, as for a closed tab. Undo proof: forget only the engine's state at onReplaced again.
  it('forgets the replaced tab’s frames as a closed tab’s, and no other tab’s', async () => {
    const worker = await startTestWorker({ token: tokenRecord() });
    await fakeBrowser.storage.session.set({ 'frames:7:0': { frameId: 0 }, 'frames:7:3': { frameId: 3 },
      'frames:8:0': { frameId: 0 } });
    worker.fakes.onTabReplaced.trigger(9, 7);
    const frameKeys = async () => Object.keys(await fakeBrowser.storage.session.get(null))
      .filter((key) => key.startsWith('frames:')).sort();
    await vi.waitFor(async () => expect(await frameKeys()).toEqual(['frames:8:0']));
  });
});
