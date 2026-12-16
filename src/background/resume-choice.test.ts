import { describe, expect, it, vi } from 'vitest';
import type { AutofillLookupResponse } from '../contract/tailorit';
import type { StorageArea } from '../platform/types';
import type { RunAi } from './ai-tasks';
import type { ProfileCache } from './profile-cache';
import { createResumeChooser, dropAnswers } from './resume-choice';
import { createRunRegistry, type RunMemo, type RunRegistry } from './runs';
import type { ServerClient } from './server-client';

const URL_OF_FORM = 'https://jobs.lever.co/acme/4f0c1d2e-0b7a-4c55-9d3e-6a1b2c3d4e5f/apply';

/** A resume as a lookup suggests it. */
const suggestion = (id: string) => ({ id, label: id, kind: 'uploaded', fileKind: 'pdf', fileName: `${id}.pdf`,
  reason: 'chosen' });

/** A run's AI memory, as far as a drop reads it. */
function fakeAi(used: boolean): RunAi & { stop: ReturnType<typeof vi.fn> } {
  return { used: () => used, stop: vi.fn() } as unknown as RunAi & { stop: ReturnType<typeof vi.fn> };
}

/** A chooser over one run (run-1, tab 7) whose lookup suggests `suggested()` and whose tab's choice is `chosen()`. */
function chooserOf(options: { chosen: () => string | null; suggested: () => string | null }) {
  const memo: RunMemo = { tabId: 7, choiceApp: null };
  const runs = { memo: () => memo, noteAttached: vi.fn(async () => undefined) } as unknown as RunRegistry;
  const lookup = vi.fn(async () => {
    const id = options.suggested();
    return { ok: true as const, value: { job: null, match: null,
      suggestedResume: id === null ? null : suggestion(id) } as unknown as AutofillLookupResponse };
  });
  const server = { lookup } as unknown as ServerClient;
  const profiles = { get: async () => ({ ok: true, value: { resumeId: null } }) } as unknown as ProfileCache;
  const choose = createResumeChooser({ runs, server, profiles, chosen: () => options.chosen() });
  return { memo, choose, lookup };
}

describe("a run's resume changing mid-run (2026-12-15: skills and descriptions come from the run's resume)", () => {
  it("drops what TailorIT's AI answered from the old resume, keeping that the run asked it", async () => {
    let chosen: string | null = null;
    const { memo, choose } = chooserOf({ chosen: () => chosen, suggested: () => chosen ?? 'r-1' });
    expect((await choose('run-1', URL_OF_FORM))?.id).toBe('r-1');
    const ai = fakeAi(true);
    memo.ai = ai;
    // The person chooses another resume in the side panel while the run goes on.
    chosen = 'r-2';
    expect((await choose('run-1', URL_OF_FORM))?.id).toBe('r-2');
    expect(ai.stop).toHaveBeenCalledTimes(1);
    expect(memo.ai).toBeUndefined();
    expect(memo.aiUsed).toBe(true);
  });

  it('keeps them when the choice changes but the resume the run attaches stays the same', async () => {
    let chosen: string | null = null;
    const { memo, choose } = chooserOf({ chosen: () => chosen, suggested: () => 'r-1' });
    await choose('run-1', URL_OF_FORM);
    const ai = fakeAi(true);
    memo.ai = ai;
    // The person picks the very resume TailorIT suggested: nothing the AI answered came from another one.
    chosen = 'r-1';
    expect((await choose('run-1', URL_OF_FORM))?.id).toBe('r-1');
    expect(ai.stop).not.toHaveBeenCalled();
    expect(memo.ai).toBe(ai);
    expect(memo.aiUsed).toBeUndefined();
  });

  it("keeps them at the run's first choice, and at every choice that changes nothing", async () => {
    const { memo, choose, lookup } = chooserOf({ chosen: () => null, suggested: () => 'r-1' });
    const ai = fakeAi(false);
    memo.ai = ai;
    memo.lookup = undefined;
    await choose('run-1', URL_OF_FORM);
    await choose('run-1', URL_OF_FORM);
    expect(lookup).toHaveBeenCalledTimes(1);
    expect(ai.stop).not.toHaveBeenCalled();
    expect(memo.ai).toBe(ai);
  });
});

/** 2026-12-15 (review): a chooser like chooserOf's whose TailorIT may be down (the lookup and the resume list both
 *  fail) or slow (each lookup waits until `release`), over run-1's memo or a registry of its own (`runs`).
 *  2026-12-16 (review): `profileResume`, the profile's resume to attach (none when left out). */
function fragileChooser(options: { chosen: () => string | null; suggested?: () => string;
  runs?: Pick<RunRegistry, 'memo' | 'noteAttached'>; profileResume?: string }) {
  const state = { down: false, slow: false };
  const held: Array<() => void> = [];
  const runs = options.runs ?? (() => {
    const own: RunMemo = { tabId: 7, choiceApp: null };
    return { memo: () => own, noteAttached: vi.fn(async () => undefined) };
  })();
  const memo = runs.memo('run-1');
  memo.tabId = 7;
  memo.choiceApp = null;
  const lookup = vi.fn(async (body: { resumeId?: string }) => {
    if (state.slow) await new Promise<void>((resolve) => held.push(resolve));
    if (state.down) return { ok: false as const, failure: 'unreachable' as const };
    const id = body.resumeId ?? options.suggested?.() ?? 'r-1';
    return { ok: true as const, value: { job: null, match: null, suggestedResume: suggestion(id) } as unknown as
      AutofillLookupResponse };
  });
  const items = ['r-1', 'r-2'].map((id) => ({ id, fileKind: 'pdf', fileName: `${id}.pdf` }));
  const resumes = vi.fn(async () => (state.down ? { ok: false as const, failure: 'unreachable' as const }
    : { ok: true as const, value: { items } }));
  const server = { lookup, resumes } as unknown as ServerClient;
  const profiles = { get: async () => ({ ok: true, value: { resumeId: options.profileResume ?? null } }) } as unknown as
    ProfileCache;
  const choose = createResumeChooser({ runs: runs as RunRegistry, server, profiles, chosen: () => options.chosen() });
  return { memo, choose, lookup, resumes, state, release: () => {
    for (const resolve of held.splice(0)) resolve();
  } };
}

/** storage.session in memory, for a registry of its own. */
function memorySession(): StorageArea {
  const data = new Map<string, unknown>();
  return {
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

const settle = async () => {
  for (let at = 0; at < 20; at += 1) await Promise.resolve();
};

// 2026-12-15 (review): the drop is measured against the run's last settled choice (RunMemo.lastChoice). Undo proof:
// measure it against the resume held as the choice began (`before`, as it was) and the run keeps what its AI answered
// from r-1 once a re-choice that failed first, or one after a token change, settles on r-2.
describe("a run's resume settling on another after a failed choice or a token change (review)", () => {
  it("drops what TailorIT's AI answered once a re-choice that failed first settles on the new resume", async () => {
    let chosen: string | null = null;
    const { memo, choose, state, resumes } = fragileChooser({ chosen: () => chosen });
    expect((await choose('run-1', URL_OF_FORM))?.id).toBe('r-1');
    const ai = fakeAi(true);
    memo.ai = ai;
    // The person's Change while TailorIT cannot be reached: the lookup and the resume list both fail, none settles.
    chosen = 'r-2';
    state.down = true;
    expect(await choose('run-1', URL_OF_FORM)).toBeNull();
    expect(memo.resume).toBeUndefined();
    expect(resumes).toHaveBeenCalledTimes(1);
    state.down = false;
    expect((await choose('run-1', URL_OF_FORM))?.id).toBe('r-2');
    expect(ai.stop).toHaveBeenCalledTimes(1);
    expect(memo.ai).toBeUndefined();
    expect(memo.aiUsed).toBe(true);
  });

  it('drops them when the run settles on another resume after a token change, and keeps them on the same', async () => {
    for (const next of ['r-2', 'r-1']) {
      const platform = { now: () => 0, randomBytes: (length: number) => new Uint8Array(length) };
      const runs = createRunRegistry(platform, memorySession());
      let suggested = 'r-1';
      const { memo, choose } = fragileChooser({ chosen: () => null, suggested: () => suggested, runs });
      expect((await choose('run-1', URL_OF_FORM))?.id).toBe('r-1');
      const ai = fakeAi(true);
      memo.ai = ai;
      // The token changed (another connection, maybe another account): the run looks its job up again.
      await runs.dropTokenData();
      expect(memo.resume).toBeUndefined();
      suggested = next;
      expect((await choose('run-1', URL_OF_FORM))?.id).toBe(next);
      expect(ai.stop, next).toHaveBeenCalledTimes(next === 'r-1' ? 0 : 1);
      expect(memo.ai, next).toBe(next === 'r-1' ? ai : undefined);
    }
  });
});

// 2026-12-16 (review): a choice that cannot settle while the tab names another resume drops what TailorIT's AI
// answered at once, once for each the tab names; the plans meanwhile ask with that one (planner.ts askedResumeOf), so
// what they asked stays once the run settles on it; and what the AI answered before any choice settled was asked with
// the tab's resume, else none (followAnswers).
describe("a run's resume that cannot be chosen for now (review)", () => {
  // Undo proof: drop followAnswers' branch for a choice that cannot settle and r-1's answers stay through the outage,
  // which every plan meanwhile reads; leave RunMemo.lastChoice null there (not the tab's r-2) and each ask in the outage
  // drops again what the plans meanwhile asked for r-2, and so does the choice that settles on it.
  it('drops what the AI answered from the old resume at once after a Change TailorIT cannot follow', async () => {
    let chosen: string | null = null;
    const { memo, choose, state } = fragileChooser({ chosen: () => chosen });
    expect((await choose('run-1', URL_OF_FORM))?.id).toBe('r-1');
    const old = fakeAi(true);
    memo.ai = old;
    // The person picks r-2 while TailorIT's lookup and resume list are out of reach: no choice settles.
    chosen = 'r-2';
    state.down = true;
    expect(await choose('run-1', URL_OF_FORM)).toBeNull();
    expect(old.stop).toHaveBeenCalledTimes(1);
    expect([memo.ai, memo.aiUsed, memo.lastChoice]).toEqual([undefined, true, 'r-2']);
    // The plans meanwhile ask again, with r-2: the asks that still cannot settle keep what they asked.
    const meanwhile = fakeAi(true);
    memo.ai = meanwhile;
    expect(await choose('run-1', URL_OF_FORM)).toBeNull();
    expect(meanwhile.stop).not.toHaveBeenCalled();
    // TailorIT is back: the run settles on r-2, and what was asked for it meanwhile stays.
    state.down = false;
    expect((await choose('run-1', URL_OF_FORM))?.id).toBe('r-2');
    expect(meanwhile.stop).not.toHaveBeenCalled();
    expect(memo.ai).toBe(meanwhile);
  });

  // Undo proof: leave RunMemo.lastChoice as it was when a choice that cannot settle drops (r-1, not the tab's r-2)
  // and what the plans in the outage asked for r-2 is kept once the person goes back to r-1.
  it('drops what was asked for the tab’s resume in the outage when the person goes back to the old one', async () => {
    let chosen: string | null = null;
    const { memo, choose, state } = fragileChooser({ chosen: () => chosen });
    expect((await choose('run-1', URL_OF_FORM))?.id).toBe('r-1');
    chosen = 'r-2';
    state.down = true;
    expect(await choose('run-1', URL_OF_FORM)).toBeNull();
    const meanwhile = fakeAi(true);
    memo.ai = meanwhile;
    // The person goes back to r-1 before TailorIT is back: what was asked for r-2 goes at once.
    chosen = 'r-1';
    expect(await choose('run-1', URL_OF_FORM)).toBeNull();
    expect(meanwhile.stop).toHaveBeenCalledTimes(1);
    expect(memo.ai).toBeUndefined();
    // What the plans then ask for r-1 stays once the run settles on it.
    const back = fakeAi(true);
    memo.ai = back;
    state.down = false;
    expect((await choose('run-1', URL_OF_FORM))?.id).toBe('r-1');
    expect(back.stop).not.toHaveBeenCalled();
    expect(memo.ai).toBe(back);
  });

  // Undo proof: drop the outage's lastChoice for the tab's r-2 (null, as before) and what was asked for r-2 meanwhile
  // is kept once the run settles on none (r-2 no longer listed).
  it('drops what was asked for the tab’s resume in the outage when it is gone once TailorIT is back', async () => {
    const { memo, choose, state } = fragileChooser({ chosen: () => 'r-3' });
    state.down = true;
    expect(await choose('run-1', URL_OF_FORM)).toBeNull();
    const meanwhile = fakeAi(true);
    memo.ai = meanwhile;
    state.down = false;
    expect(await choose('run-1', URL_OF_FORM)).toBeNull();
    expect(memo.resume).toBeNull();
    expect(meanwhile.stop).toHaveBeenCalledTimes(1);
    expect(memo.ai).toBeUndefined();
  });

  // Undo proof: call followAnswers only once a choice returns (not in chooseNow's finally) and r-1's answers stay
  // when the lookup the Change asks again throws.
  it('drops them at once too when the lookup a Change asks again throws', async () => {
    let chosen: string | null = null;
    const { memo, choose, lookup } = fragileChooser({ chosen: () => chosen });
    expect((await choose('run-1', URL_OF_FORM))?.id).toBe('r-1');
    const old = fakeAi(true);
    memo.ai = old;
    chosen = 'r-2';
    lookup.mockRejectedValueOnce(new Error('offline'));
    await expect(choose('run-1', URL_OF_FORM)).rejects.toThrow('offline');
    expect(old.stop).toHaveBeenCalledTimes(1);
    expect(memo.ai).toBeUndefined();
  });

  // Undo proof: count an AI that asked before the run's first choice settled as asked with nothing (followAnswers'
  // `last` without memo.ai?.used()) and what it asked with none is kept once the run settles on the profile's r-1;
  // leave the outage's RunMemo.lastChoice null (not the tab's r-2) and what was asked for r-2 goes once the run
  // settles on it.
  it('drops what the AI answered before the first choice settled, unless it settles on the one asked for',
    async () => {
      for (const [tab, profileResume, settled, asked, dropped] of [['r-2', undefined, 'r-2', true, false],
        [null, 'r-1', 'r-1', true, true], [null, 'r-1', 'r-1', false, false],
        [null, 'r-9', null, true, false]] as const) {
        const label = `${tab ?? 'none'} ${profileResume ?? 'none'} ${String(asked)}`;
        const { memo, choose, state } = fragileChooser({ chosen: () => tab,
          ...(profileResume === undefined ? {} : { profileResume }) });
        // The run's first choice fails (TailorIT out of reach); its plans ask TailorIT's AI meanwhile, with the tab's
        // resume (planner.ts askedResumeOf), else none.
        state.down = true;
        expect(await choose('run-1', URL_OF_FORM), label).toBeNull();
        const early = fakeAi(asked);
        memo.ai = early;
        state.down = false;
        expect((await choose('run-1', URL_OF_FORM))?.id ?? null, label).toBe(settled);
        expect(early.stop, label).toHaveBeenCalledTimes(dropped ? 1 : 0);
        expect(memo.ai, label).toBe(dropped ? undefined : early);
      }
    });
});

// 2026-12-15 (review): one choice at a time per run (RunMemo.choosing), and the old choice's suggestion dropped with
// the resume before the lookup is asked again.
describe('asks of a run that overlap (review)', () => {
  // Undo proof: drop both RunMemo.choosing's wait and followTab's clearing of the old suggestion, and the second ask
  // settles on r-1 while the first asks the lookup again for r-2: every later ask keeps r-1 and nothing is dropped.
  it('lets two asks right after a Change both settle on the new resume, and drops what the AI answered once',
    async () => {
      let chosen: string | null = null;
      const { memo, choose, state, release, lookup } = fragileChooser({ chosen: () => chosen });
      expect((await choose('run-1', URL_OF_FORM))?.id).toBe('r-1');
      const ai = fakeAi(true);
      memo.ai = ai;
      chosen = 'r-2';
      // A plan's ask and the engine's overlap; the first asks the lookup again for r-2, which is slow to answer.
      state.slow = true;
      const first = choose('run-1', URL_OF_FORM);
      const second = choose('run-1', URL_OF_FORM);
      await settle();
      state.slow = false;
      release();
      expect([(await first)?.id, (await second)?.id]).toEqual(['r-2', 'r-2']);
      expect((await choose('run-1', URL_OF_FORM))?.id).toBe('r-2');
      expect(ai.stop).toHaveBeenCalledTimes(1);
      expect(memo.ai).toBeUndefined();
      expect(lookup).toHaveBeenCalledTimes(2);
    });

  // Undo proof: drop RunMemo.choosing's wait and the two asks each look the job up.
  it("looks the job up once for two asks that overlap at the run's first choice", async () => {
    const { choose, state, release, lookup } = fragileChooser({ chosen: () => null });
    state.slow = true;
    const first = choose('run-1', URL_OF_FORM);
    const second = choose('run-1', URL_OF_FORM);
    await settle();
    release();
    expect([(await first)?.id, (await second)?.id]).toEqual(['r-1', 'r-1']);
    expect(lookup).toHaveBeenCalledTimes(1);
  });

  // Undo proof: drop followTab's clearing of the old suggestion before it asks the lookup again, and the ask after a
  // lookup that threw settles on r-1's suggestion.
  it('never settles on the old suggestion after a lookup that threw, and chooses on after it', async () => {
    let chosen: string | null = null;
    const { choose, lookup } = fragileChooser({ chosen: () => chosen });
    expect((await choose('run-1', URL_OF_FORM))?.id).toBe('r-1');
    chosen = 'r-2';
    lookup.mockRejectedValueOnce(new Error('offline'));
    await expect(choose('run-1', URL_OF_FORM)).rejects.toThrow('offline');
    expect((await choose('run-1', URL_OF_FORM))?.id).toBe('r-2');
  });
});

describe('dropAnswers', () => {
  it('stops the run\'s AI, and marks the run as having asked it only when it had', () => {
    const asked = fakeAi(true);
    const memo: RunMemo = { ai: asked };
    dropAnswers(memo);
    expect(asked.stop).toHaveBeenCalledTimes(1);
    expect(memo).toEqual({ aiUsed: true, ai: undefined });
    const quiet: RunMemo = { ai: fakeAi(false) };
    dropAnswers(quiet);
    expect(quiet.aiUsed).toBeUndefined();
    const none: RunMemo = {};
    dropAnswers(none);
    expect(none).toEqual({ ai: undefined });
  });
});
