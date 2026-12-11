/*
 * 2026-12-10 (the audit's S2-01 = S5-02): the page after a Submit armed where the autofill engine owned the frame, loaded
 * as a new document of the tab, read by the engine's success rules (engine-confirm.ts): which of the tab's documents are
 * read, once each, and only while one of its Submits waits so; never a private tab, nor while the engine is off; and
 * a rule that matched taken as that frame's confirmation page.
 */
import { describe, expect, it, vi } from 'vitest';
import { createRunState } from '../core/steps/machine';
import type { RunState } from '../core/types/run';
import { ok, refuse } from '../messaging/envelope';
import { MAX_ENGINE_SUBFRAMES } from './engine/bridge';
import {
  createEngineConfirm, ENGINE_REREAD_MS, engineTaken, MAX_DOCUMENT_READS, type ConfirmFrame, type EngineConfirmDeps,
} from './engine-confirm';
import type { ContentChannel } from './router';
import type { EngineArm } from './submissions';

const REVIEW = 'https://careers.jacobs.com/en_US/careers/ApplicationReview?jobId=1234';
const SUCCESS = 'https://careers.jacobs.com/en_US/careers/Success?jobId=1234';
const ARM: EngineArm = { applicationKey: 'site:0123456789abcdef', frameId: 0, documentId: 'doc-1', site: 'jacobs',
  armedHref: REVIEW, at: 1_000_000, baseline: [] };

/** 2026-12-10 (the audit's review, FIX-C's lint): the promise jobs pending now and those they queue, run (as
 *  engine/bridge.test.ts flushes), with no setTimeout of its own (eslint no-restricted-globals: the extension's timers
 *  alone). */
const flush = async () => {
  for (let round = 0; round < 40; round += 1) await Promise.resolve();
};

function harness(options: { arm?: EngineArm | null | (() => EngineArm | null); frames?: ConfirmFrame[];
  rule?: string | null; allowed?: boolean; mayEnter?: (url: string) => boolean; refused?: boolean;
  rules?: Array<string | null | Error>; timers?: boolean } = {}) {
  const listed: number[] = [];
  /** C-5: the readings again scheduled (ENGINE_REREAD_MS), run by the test. */
  const later: Array<{ ms: number; run: () => void }> = [];
  const asked: Array<{ frame: ConfirmFrame & { tabId: number }; site: string; armedHref: string }> = [];
  const taken: Array<{ applicationKey: string; from: ContentChannel; ruleId: string }> = [];
  /** C-2: the arms whose run was told. */
  const told: Array<{ tabId: number; arm: EngineArm }> = [];
  const deps: EngineConfirmDeps = {
    waiting: async () => (options.arm === undefined ? ARM : typeof options.arm === 'function' ? options.arm()
      : options.arm),
    frames: async (tabId) => {
      listed.push(tabId);
      return options.frames ?? [{ frameId: 0, documentId: 'doc-2', url: SUCCESS }];
    },
    mayEnter: options.mayEnter ?? (() => true),
    confirm: async (frame, site, armedHref) => {
      asked.push({ frame, site, armedHref });
      // C-5: answers in turn where given (an Error: the read failed).
      const next = options.rules?.shift();
      if (next instanceof Error) throw next;
      if (next !== undefined) return next;
      return options.rule === undefined ? 'jacobs-application-complete' : options.rule;
    },
    confirmed: async (applicationKey, from, ruleId) => {
      taken.push({ applicationKey, from, ruleId });
      return options.refused === true ? refuse('expired') : ok({});
    },
    taken: async (tabId, arm) => {
      told.push({ tabId, arm });
    },
    ...(options.allowed === undefined ? {} : { allowed: async () => options.allowed! }),
    ...(options.timers === true ? { after: (ms: number, run: () => void) => {
      const entry = { ms, run };
      later.push(entry);
      return () => void later.splice(later.indexOf(entry), 1);
    } } : {}),
  };
  return { confirm: createEngineConfirm(deps), listed, asked, taken, told, later };
}

describe('the page after a Submit, a new document, read by the engine’s rules (S2-01)', () => {
  it('reads the top frame’s next document of the armed origin, and takes the rule that matched as its confirmation', async () => {
    const { confirm, asked, taken } = harness();
    await confirm.loaded(7, false);
    expect(asked).toEqual([{ frame: { tabId: 7, frameId: 0, documentId: 'doc-2', url: SUCCESS }, site: 'jacobs',
      armedHref: REVIEW }]);
    expect(taken).toEqual([{ applicationKey: ARM.applicationKey, ruleId: 'jacobs-application-complete',
      from: { kind: 'content', tabId: 7, frameId: 0, documentId: 'doc-2', url: SUCCESS } }]);
  });

  it('reads each document twice at most, however often the tab loads (C-5: once more where it found nothing)',
    async () => {
      const { confirm, asked, taken } = harness({ rule: null });
      await confirm.loaded(7, false);
      await confirm.loaded(7, false);
      await confirm.loaded(7, false);
      expect(asked).toHaveLength(2);
      expect(taken).toEqual([]);
      // Gone with its tab: a new tab of the same id is read again.
      confirm.forgetTab(7);
      await confirm.loaded(7, false);
      expect(asked).toHaveLength(3);
    });

  it('never reads again a document whose rule matched', async () => {
    const { confirm, asked, taken } = harness();
    await confirm.loaded(7, false);
    await confirm.loaded(7, false);
    expect(asked).toHaveLength(1);
    expect(taken).toHaveLength(1);
  });

  it('reads a same-origin frame under the top one (JobScore’s OFCCP frame), never the arming document itself, '
    + 'another origin, or a frame the engine may not enter', async () => {
    const frames: ConfirmFrame[] = [
      { frameId: 0, documentId: 'doc-1', url: REVIEW },
      { frameId: 4, documentId: 'doc-4', url: SUCCESS },
      { frameId: 5, documentId: 'doc-5', url: 'https://ads.example.net/frame' },
      { frameId: 6, documentId: 'doc-6', url: 'https://careers.jacobs.com/captcha' },
    ];
    const { confirm, asked } = harness({ frames, mayEnter: (url) => !url.endsWith('/captcha') });
    await confirm.loaded(7, false);
    expect(asked.map(({ frame }) => frame.frameId)).toEqual([4]);
  });

  it('reads nothing while no Submit of the tab waits so, in a private tab, or while the engine is off', async () => {
    const none = harness({ arm: null });
    await none.confirm.loaded(7, false);
    expect(none.listed).toEqual([]);
    const incognito = harness();
    await incognito.confirm.loaded(7, true);
    expect(incognito.listed).toEqual([]);
    const off = harness({ allowed: false });
    await off.confirm.loaded(7, false);
    expect(off.listed).toEqual([]);
    expect([...none.asked, ...incognito.asked, ...off.asked]).toEqual([]);
  });
});

// ── 2026-12-10 (the audit's review, C-2): a confirmation taken from another document reaches the run ──
describe('the run hears a confirmation the engine read in another document (C-2)', () => {
  it('tells the run once the worker took the confirmation, never when it refused it', async () => {
    const { confirm, told } = harness();
    await confirm.loaded(7, false);
    expect(told).toEqual([{ tabId: 7, arm: ARM }]);
    const refused = harness({ refused: true });
    await refused.confirm.loaded(7, false);
    expect(refused.told).toEqual([]);
  });

  /** engineTaken's world: the arming document's answer, and the tab's stored RunState of the application. */
  function world(options: { reached?: boolean; state?: RunState | null } = {}) {
    const sent: Array<{ tabId: number; target: { frameId: number; documentId: string }; applicationKey: string }> = [];
    const stored: Array<{ runState: RunState; tabId: number }> = [];
    const done: string[] = [];
    const state = options.state === undefined ? { ...createRunState({ applicationKey: ARM.applicationKey,
      platform: 'site', now: 1_000 }), status: 'review' as const } : options.state;
    const deps = {
      tell: async (tabId: number, target: { frameId: number; documentId: string }, applicationKey: string) => {
        sent.push({ tabId, target, applicationKey });
        if (options.reached === undefined) throw new Error('Could not establish connection');
        return options.reached;
      },
      runStates: {
        get: async () => state,
        put: async (runState: RunState, tabId: number) => {
          stored.push({ runState, tabId });
          return ok({ updatedAt: 2_000 });
        },
      },
      done: async (applicationKey: string) => done.push(applicationKey),
      now: () => 2_000,
    };
    return { deps, sent, stored, done };
  }

  it('tells the arming document; where it took it, its run marks itself', async () => {
    const { deps, sent, stored } = world({ reached: true });
    await engineTaken(7, ARM, deps);
    expect(sent).toEqual([{ tabId: 7, target: { frameId: 0, documentId: 'doc-1' },
      applicationKey: ARM.applicationKey }]);
    expect(stored).toEqual([]);
  });

  it('marks the stored RunState submitted where the arming document is gone, so its form offers nothing again',
    async () => {
      const { deps, stored, done } = world();
      await engineTaken(7, ARM, deps);
      expect(stored).toHaveLength(1);
      expect(stored[0]!.tabId).toBe(7);
      expect(stored[0]!.runState).toMatchObject({ applicationKey: ARM.applicationKey, status: 'done',
        resumeStatus: null, pauseReason: null });
      expect(done).toEqual([ARM.applicationKey]);
      // A document that refused it (not ours any more), and an arm Chrome named no document of: the same.
      const refusing = world({ reached: false });
      await engineTaken(7, ARM, refusing.deps);
      expect(refusing.stored).toHaveLength(1);
      const unnamed = world({ reached: true });
      await engineTaken(7, { ...ARM, documentId: null }, unnamed.deps);
      expect(unnamed.sent).toEqual([]);
      expect(unnamed.stored).toHaveLength(1);
    });

  it('stores nothing where the tab holds no RunState of it, or it is finished already', async () => {
    const none = world({ state: null });
    await engineTaken(7, ARM, none.deps);
    expect(none.stored).toEqual([]);
    const finished = world({ state: { ...createRunState({ applicationKey: ARM.applicationKey, platform: 'site',
      now: 1_000 }), status: 'done' } });
    await engineTaken(7, ARM, finished.deps);
    expect(finished.stored).toEqual([]);
    expect([...none.done, ...finished.done]).toEqual([]);
  });
});
// ── end C-2 ──

// ── 2026-12-10 (the audit's review, C-5, C-7) ──
describe('a late thank-you or a failed read is read again, bounded; a press reads few subframes (C-5, C-7)', () => {
  it('reads a document once more ENGINE_REREAD_MS after a read that found nothing: a thank-you drawn late', async () => {
    const { confirm, asked, taken, later } = harness({ rules: [null, 'jacobs-application-complete'], timers: true });
    await confirm.loaded(7, false);
    expect(taken).toEqual([]);
    expect(later.map((entry) => entry.ms)).toEqual([ENGINE_REREAD_MS]);
    later.shift()!.run();
    await vi.waitFor(() => expect(taken).toHaveLength(1));
    expect(asked).toHaveLength(2);
    // Read twice: nothing more is scheduled for it.
    expect(later).toEqual([]);
  });

  it('reads a document once more after a read that failed, never a third time', async () => {
    const { confirm, asked, taken, later } = harness({ rules: [new Error('no ready'), null, 'x'], timers: true });
    await confirm.loaded(7, false);
    later.shift()!.run();
    await vi.waitFor(() => expect(asked).toHaveLength(2));
    await confirm.loaded(7, false);
    expect(asked).toHaveLength(MAX_DOCUMENT_READS);
    expect(taken).toEqual([]);
    expect(later).toEqual([]);
  });

  it('reads again only while the press still waits, and forgets what was scheduled with the tab', async () => {
    let arm: EngineArm | null = ARM;
    const { confirm, asked, later } = harness({ arm: () => arm, rule: null, timers: true });
    await confirm.loaded(7, false);
    expect(later).toHaveLength(1);
    // Its window passed, or a newer press took its place: the reading again reads nothing.
    arm = null;
    later.shift()!.run();
    await flush();
    expect(asked).toHaveLength(1);
    // Gone with its tab: what was scheduled goes too.
    const other = harness({ rule: null, timers: true });
    await other.confirm.loaded(7, false);
    expect(other.later).toHaveLength(1);
    other.confirm.forgetTab(7);
    expect(other.later).toEqual([]);
  });

  it('reads at most MAX_ENGINE_SUBFRAMES subframes of a press, however many of its origin the tab shows', async () => {
    const frames: ConfirmFrame[] = [{ frameId: 0, documentId: 'doc-2', url: SUCCESS },
      ...Array.from({ length: 12 }, (_, index) => ({ frameId: 20 + index, documentId: `doc-sub-${index}`,
        url: SUCCESS }))];
    const { confirm, asked } = harness({ frames, rule: null });
    await confirm.loaded(7, false);
    expect(asked.filter(({ frame }) => frame.frameId === 0)).toHaveLength(1);
    expect(asked.filter(({ frame }) => frame.frameId !== 0)).toHaveLength(MAX_ENGINE_SUBFRAMES);
    // Read again (C-5), the same ones: no subframe past the cap is ever read.
    await confirm.loaded(7, false);
    expect(new Set(asked.map(({ frame }) => frame.documentId)).size).toBe(1 + MAX_ENGINE_SUBFRAMES);
  });
});
// ── end C-5, C-7 ──
