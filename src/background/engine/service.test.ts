import { describe, expect, it } from 'vitest';
import { goldenProfile } from '../../core/plan/plan.testkit';
import { memoryPortPair } from '../../platform/memory';
import type { PortLike, StorageArea } from '../../platform/types';
import type { FrameReport } from '../../shared/report';
import { createRateLimit } from '../locks';
import { beginRun, RUN_BEGIN_LIMIT, type RunBeginDeps } from '../run-begin';
import { manualTimers } from '../timers';
import { ANSWER_POLL_MS } from './answerer';
import {
  contentRunsFrame, createEngineService, ENGINE_LINGER_MS, engineApplicationKey, engineMayGoOn, engineNoAi,
  enginePayWithheld, topForwardsToChild, type EngineServiceDeps,
} from './service';
import { ENGINE_PORT } from './wire';

const TAB = 9;
const URL_GREENHOUSE = 'https://job-boards.greenhouse.io/acme/jobs/4012';
const URL_TOP = URL_GREENHOUSE;
/** 2026-12-10 (iCIMS FX4): careers-sentinel's gate, as its wrapper's frame draws it. */
const URL_ICIMS_GATE = 'https://careers-sentinel.icims.com/jobs/5157/release-coordinator/login?in_iframe=1';

function memoryArea(): StorageArea {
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

const flush = async () => {
  for (let round = 0; round < 40; round += 1) await Promise.resolve();
};

/** 2026-12-10 (the audit's review, B-1): the engine driver's own handling of a fill its filler begins itself, the
 *  page's side of a self-start (a page script the tools' typecheck does not read). */
const SELF_FILL = '../../../engine/src/driver/self-fill.ts';
interface SelfFills {
  createSelfFills(deps: {
    post(message: Record<string, unknown>): boolean;
    busy(): boolean;
    probe(): unknown;
    adopt(filler: unknown, start: Record<string, unknown>,
      fill: (signal: AbortSignal, shouldContinue: () => boolean) => Promise<unknown>): Promise<unknown>;
    decline(runId: string): void;
    drop(filler: unknown): void;
  }): {
    hear(filler: { fillForm: (...args: unknown[]) => unknown }): void;
    answered(message: Record<string, unknown>): void;
  };
}

const EMPTY = { fields: [], filled: [], missing: [], current: null, sections: [] };

/** A frame of the scripted tab: its document, address and the site its driver names (null: none fills it).
 *  2026-12-10 (the audit's review, B-6): `continues`, whether its filler goes on by itself on a new page (default
 *  yes). */
interface TabFrame {
  frameId: number;
  documentId: string;
  url: string;
  site: string | null;
  continues?: boolean;
}

/** The job lookup run/begin keeps for the press's run (its memo's). */
const JOB_LOOKUP = { job: { id: 42, companyName: 'Acme', title: 'Engineer', postingText: 'Build.' } };

/** What setUp's run/begin answers and keeps (2026-12-10, the audit's review): by the begin's count from 1. */
interface SetUpOptions {
  resume?: { id: string; fileKind: 'pdf'; fileName: string } | null; url?: string;
  registrationEmail?: () => Promise<string>; payWithheld?: true; noAi?: true; frames?: TabFrame[];
  clock?: { now: number }; mayGoOn?: () => boolean;
  /** (B-4) the n-th begin's policy read (in place of payWithheld and noAi), and the lookup its run keeps (default: the
   *  press's job); `generation`, the token's. */
  beginOf?: (count: number) => { payWithheld?: true; noAi?: true };
  lookupOf?: (count: number) => unknown;
  generation?: () => number;
  /** (B-2, B-3) held until it settles: the n-th begin, still going on (undefined: none held). */
  holdBegin?: (count: number) => Promise<void> | undefined;
  /** 2026-12-10 (the audit's B-9): run/begin itself (run-begin.ts beginRun) first, counting each begin on its budget
   *  per tab, `limit` (RUN_BEGIN_LIMIT's); its refusal is the begin's answer, and such a begin is not counted. */
  limit?: ReturnType<typeof createRateLimit>;
  /** 2026-12-15: the run's resume facts (resume-roles.ts) and the person's "Apply without resume". `resume` is read at
   *  each choice, so a test may change it mid-run (a Change). */
  resumeFacts?: EngineServiceDeps['resumeFacts'];
  withoutResume?: EngineServiceDeps['withoutResume'];
  /** 2026-12-16 (review): the worker's planner in place of the one that writes First Name and awaits nothing. */
  planner?: EngineServiceDeps['planner'];
}

/** 2026-12-10 (the audit's B-9): what run/begin needs here, for its budget alone: a connected token, the profile, no
 *  lookup (TailorIT answers 503), and run records of its own. */
function runBeginWith(limit: ReturnType<typeof createRateLimit>): RunBeginDeps {
  let made = 0;
  return {
    storageAccess: () => 'restricted',
    connected: async () => true,
    limit,
    profiles: { refresh: async () => ({ ok: true }) } as never,
    server: { lookup: async () => ({ ok: false, status: 503 }) } as never,
    runs: { create: async () => ({ runId: `run-begun-${made += 1}` }), memo: () => ({}),
      noteAttached: async () => undefined } as never,
    runStates: {} as never,
    policy: { postingPage: async () => 'unseen' } as never,
    settings: { content: async () => ({}) } as never,
    core: { policyHits: () => [] },
  };
}

/** A one-frame Greenhouse tab running a scripted engine, and the service around it. 2026-12-10: `url`, the frame's
 *  address (an iCIMS gate's, say); `registrationEmail`, the worker's Sign-up Information email dep. 2026-12-10 (the
 *  audit's S3-01, S3-02): `frames`, the tab's frames (its top first; the tab's `frames` may be changed: a next page);
 *  `clock`, the worker's clock; `mayGoOn`, the person's After page turn Auto (and no dry run). 2026-12-10 (the audit's
 *  review): `records`, the run record run/begin keeps for each frame (it replaces the frame's others, as runs.ts
 *  create); `memoOf`, each run's memo (the press's: `memo`); `applications`, what mayGoOn was asked for. */
function setUp(options: SetUpOptions = {}) {
  const URL_TOP = options.url ?? URL_GREENHOUSE;
  const frames: TabFrame[] = options.frames ?? [{ frameId: 0, documentId: 'doc-1', url: URL_TOP, site: 'greenhouse' }];
  let page: PortLike | null = null;
  /** Each document's end of its port, by frame and document. */
  const pages = new Map<string, PortLike>();
  // The run's memo (runs.ts RunMemo), one for the run the panel's press begins; the others' by run (2026-12-10).
  const memo: { lookup: unknown; payWithheld?: true } = { lookup: JOB_LOOKUP };
  const memos = new Map<string, { lookup: unknown; payWithheld?: true }>([['run-engine-1', memo]]);
  const memoOf = (runId: string): { lookup: unknown; payWithheld?: true } => {
    const held = memos.get(runId);
    if (held !== undefined) return held;
    const count = Number(/(\d+)$/.exec(runId)?.[1] ?? 0);
    const made = { lookup: options.lookupOf === undefined ? JOB_LOOKUP : options.lookupOf(count) };
    memos.set(runId, made);
    return made;
  };
  const records = new Map<string, string>();
  const attached: Array<{ runId: string; jobId?: number | null; resumeId?: string | null }> = [];
  const applications: string[] = [];
  const commands: Array<Record<string, unknown>> = [];
  /** Each command with the frame and document it went to. */
  const told: Array<{ frameId: number; documentId: string; command: Record<string, unknown> }> = [];
  const injected: Array<{ frameId: number; documentId: string | undefined }> = [];
  const replies = new Map<number, Record<string, unknown>>();
  const reports: Array<{ type: string; report: FrameReport }> = [];
  const begun: string[] = [];
  /** What the run's plans asked of the planner (2026-12-10: whether they say noAi). */
  const planned: Array<Record<string, unknown>> = [];
  const probeOf = (frame: TabFrame) => ({ site: frame.site, top: frame.frameId === 0, fills: frame.site !== null,
    url: frame.url, running: false, continues: frame.continues ?? true });
  const probe = probeOf(frames[0]!);
  const timers = manualTimers();

  const deps: EngineServiceDeps = {
    scripting: {
      inject: async (_tabId, target) => {
        injected.push({ frameId: target.frameId, documentId: target.documentId });
        const frame = frames.find((each) => each.frameId === target.frameId
          && (target.documentId === undefined || each.documentId === target.documentId));
        if (frame === undefined) throw new Error('no such document');
        queueMicrotask(() => {
          const [pageEnd, workerEnd] = memoryPortPair(ENGINE_PORT, { id: 'ext', tabId: TAB, frameId: frame.frameId,
            documentId: frame.documentId, url: frame.url });
          page = pageEnd;
          pages.set(`${frame.frameId}:${frame.documentId}`, pageEnd);
          pageEnd.onMessage((raw) => {
            const message = raw as Record<string, unknown>;
            if (message.kind === 'res') replies.set(message.id as number, message);
            if (message.kind !== 'cmd') return;
            commands.push(message);
            told.push({ frameId: frame.frameId, documentId: frame.documentId, command: message });
            if (message.cmd === 'probe') {
              pageEnd.post({ kind: 'event', event: 'probe', ref: message.ref, data: probeOf(frame) });
            }
            // The top frame's `enter` (bridge.ts): nothing to open on this page.
            if (message.cmd === 'enter') {
              pageEnd.post({ kind: 'event', event: 'enter', ref: message.ref, data: { pressed: false, open: false } });
            }
            if (message.cmd === 'support') {
              pageEnd.post({ kind: 'event', event: 'support', ref: message.ref, data: (message.urls as string[])
                .map((url) => frames.some((each) => each.frameId !== 0 && each.url === url && each.site !== null)) });
            }
            if (message.cmd === 'start') {
              pageEnd.post({ kind: 'event', event: 'started', runId: message.runId,
                data: { ...probeOf(frame), running: true } });
            }
          });
          service.accept(workerEnd);
          pageEnd.post({ kind: 'event', event: 'ready', data: probeOf(frame) });
        });
      },
      topDocument: async () => ({ documentId: frames[0]!.documentId, url: frames[0]!.url }),
      frames: async () => frames.map(({ frameId, documentId, url }) => ({ frameId, documentId, url })),
    },
    session: memoryArea(),
    timers,
    now: () => options.clock?.now ?? 1_000,
    newId: () => 'id-1',
    begin: async (from, applicationKey, beginOptions) => {
      // 2026-12-10 (the audit's B-9): run/begin's own refusals first, its budget per tab among them.
      if (options.limit !== undefined) {
        const answer = await beginRun(runBeginWith(options.limit), { v: 1, type: 'run/begin', applicationKey,
          trigger: 'panel', dryRun: false }, from, beginOptions);
        if (!answer.ok) return answer;
      }
      begun.push(applicationKey);
      const count = begun.length;
      const runId = `run-engine-${count}`;
      await options.holdBegin?.(count);
      records.set(`${from.tabId}:${from.frameId}`, runId);
      const read = options.beginOf?.(count) ?? { ...(options.payWithheld ? { payWithheld: true as const } : {}),
        ...(options.noAi ? { noAi: true as const } : {}) };
      return { ok: true, data: { runId, ...read } };
    },
    runs: { memo: memoOf as never,
      // 2026-12-10 (the audit's review, B-4's follow-up): the job ids set on the runs' records.
      noteAttached: async (runId, ids) => void attached.push({ runId, ...ids }) },
    profiles: { get: async () => ({ ok: true, value: { profile: goldenProfile(), resumeId: 'resume-alex-rivera',
      sensitiveState: 'loaded', revision: 1, savedAnswers: [] } }) as never },
    planner: options.planner ?? {
      request: async (message) => (planned.push(message as unknown as Record<string, unknown>), { ok: true, data: { writes: (message.specs as unknown as Array<{ key: string;
        label: string }>).filter((spec) => spec.label === 'First Name').map((spec) => ({ key: spec.key,
        value: { kind: 'text' as const, text: 'Alex' } })), awaiting: [] } }),
      poll: async () => ({ ok: true, data: { writes: [], awaiting: [] } }),
    },
    server: {
      resumeFile: async () => ({ ok: true, value: { bytes: new Uint8Array([37, 80, 68, 70]), kind: 'pdf', sha256: null } }),
      coverLetterFile: async () => ({ ok: true, value: { bytes: new Uint8Array(), kind: 'pdf', sha256: null } }),
      coverLetterText: async () => ({ ok: true, value: { text: 'Dear Acme' } }),
    } as never,
    letters: {} as never,
    countryName: (alpha2) => (alpha2 === 'US' ? 'United States' : ''),
    chooseResume: async () => (options.resume === undefined
      ? { id: 'resume-alex-rivera', fileKind: 'pdf', fileName: 'Alex Rivera Resume.pdf' } : options.resume),
    putReport: async (message) => {
      reports.push({ type: message.type, report: message.report });
    },
    search: { fetch: (async () => new Response('[]')) as unknown as typeof fetch, timers },
    ...(options.registrationEmail === undefined ? {} : { registrationEmail: options.registrationEmail }),
    ...(options.mayGoOn === undefined ? {} : { mayGoOn: async (_from, applicationKey) => {
      applications.push(applicationKey);
      return options.mayGoOn!();
    } }),
    ...(options.generation === undefined ? {} : { generation: options.generation }),
    ...(options.resumeFacts === undefined ? {} : { resumeFacts: options.resumeFacts }),
    ...(options.withoutResume === undefined ? {} : { withoutResume: options.withoutResume }),
  };
  const service = createEngineService(deps);
  return { service, commands, told, injected, frames, replies, reports, begun, page: () => page!, timers, memo, planned,
    probe, pageOf: (frameId: number, documentId: string) => pages.get(`${frameId}:${documentId}`)!, records, memoOf,
    applications, attached };
}

describe('the engine service', () => {
  it('starts the reference filler on a frame it owns, with the profile and the resume the run attaches', async () => {
    const env = setUp();
    expect(await env.service.fill(TAB)).toEqual({ owned: [0], started: 1 });
    expect(env.begun).toEqual([engineApplicationKey(URL_TOP)]);
    const start = env.commands.find((command) => command.cmd === 'start')!;
    expect(start).toMatchObject({ runId: 'run-engine-1', jobId: '42', disableUploadResume: false,
      resumeInfo: { id: 'resume-alex-rivera', resumeId: 'resume-alex-rivera', resumeName: 'Alex Rivera Resume.pdf' } });
    expect((start.autofillInfo as { personalInfo: { firstName: string } }).personalInfo.firstName).toBe('Alex');
    expect(env.service.owns(TAB, 0)).toBe(true);
    expect(env.reports[0]).toMatchObject({ type: 'report/live', report: { runId: 'run-engine-1', status: 'fill-step' } });
  });

  // 2026-12-10 (FIX-1, the privacy review's finding 6): a run whose begin read no posting AI policy that lets the AI
  // answer has its pay withheld from TailorIT's AI (planner.ts reads RunMemo.payWithheld).
  it('withholds an engine-own run’s pay where its posting’s AI policy is unknown or forbids AI under Profile only', () => {
    const cases: Array<[Parameters<typeof enginePayWithheld>[0], 'profile-only' | 'use-ai', boolean]> = [
      [{ postingPage: 'unseen', storedCopy: 'unavailable' }, 'use-ai', true],
      [{ postingPage: 'clear', storedCopy: 'unavailable' }, 'profile-only', false],
      [{ postingPage: 'unseen', storedCopy: 'clear' }, 'profile-only', false],
      [{ postingPage: 'hit', storedCopy: 'clear' }, 'profile-only', true],
      [{ postingPage: 'unseen', storedCopy: 'hit' }, 'profile-only', true],
      [{ postingPage: 'hit', storedCopy: 'hit' }, 'use-ai', false],
    ];
    for (const [policy, whenForbidden, withheld] of cases) {
      expect(enginePayWithheld(policy, whenForbidden), JSON.stringify([policy, whenForbidden])).toBe(withheld);
    }
  });

  it('marks its run’s pay withheld where run/begin says so, and not otherwise', async () => {
    const withheld = setUp({ payWithheld: true });
    expect(await withheld.service.fill(TAB)).toEqual({ owned: [0], started: 1 });
    expect(withheld.memo.payWithheld).toBe(true);
    const allowed = setUp();
    expect(await allowed.service.fill(TAB)).toEqual({ owned: [0], started: 1 });
    expect(allowed.memo.payWithheld).toBeUndefined();
  });

  // 2026-12-10 (the lead, closing the privacy review's note on finding 6): on a posting that forbids AI, filled from the
  // profile only, an engine-own run's plans ask TailorIT's AI nothing (as a content run's do there).
  it('fills from the profile only where its posting forbids AI under Profile only (engineNoAi)', () => {
    const cases: Array<[Parameters<typeof engineNoAi>[0], 'profile-only' | 'use-ai', boolean]> = [
      [{ postingPage: 'unseen', storedCopy: 'unavailable' }, 'profile-only', false],
      [{ postingPage: 'clear', storedCopy: 'clear' }, 'profile-only', false],
      [{ postingPage: 'hit', storedCopy: 'unavailable' }, 'profile-only', true],
      [{ postingPage: 'unseen', storedCopy: 'hit' }, 'profile-only', true],
      [{ postingPage: 'hit', storedCopy: 'hit' }, 'use-ai', false],
    ];
    for (const [policy, whenForbidden, noAi] of cases) {
      expect(engineNoAi(policy, whenForbidden), JSON.stringify([policy, whenForbidden])).toBe(noAi);
    }
  });

  it('plans its answers with noAi where run/begin says so, and not otherwise', async () => {
    for (const noAi of [true, false]) {
      const env = setUp(noAi ? { noAi: true } : {});
      await env.service.fill(TAB);
      await flush();
      env.page().post({ kind: 'req', id: 1, name: 'getGptResults', body: { params: { elements: [
        { type: 'text', label: 'First Name' }] } } });
      await flush();
      expect(env.planned.length, String(noAi)).toBeGreaterThan(0);
      for (const message of env.planned) expect(message.noAi === true, String(noAi)).toBe(noAi);
    }
  });

  it('starts it with an empty resume and its uploads off when the run has none to attach', async () => {
    const env = setUp({ resume: null });
    expect(await env.service.fill(TAB)).toEqual({ owned: [0], started: 1 });
    expect(env.commands.find((command) => command.cmd === 'start')).toMatchObject({ disableUploadResume: true,
      resumeInfo: { id: '', resumeId: '', resumeName: '' } });
  });

  it("answers the filler's getGptResults and resume requests from TailorIT", async () => {
    const env = setUp();
    await env.service.fill(TAB);
    await flush();
    env.page().post({ kind: 'req', id: 1, name: 'getGptResults', body: { params: { elements: [
      { type: 'text', label: 'First Name' }, { type: 'text', label: 'Phone Country Code' }] } } });
    env.page().post({ kind: 'req', id: 2, name: 'getResumeBlob', body: {} });
    env.page().post({ kind: 'req', id: 3, name: 'getSiteToken', body: { url: URL_TOP } });
    env.page().post({ kind: 'req', id: 4, name: 'trackEvent', body: {} });
    await flush();
    expect(env.replies.get(1)).toMatchObject({ data: { data: { fill_data_list: [
      { name: 'Phone Country Code', value: '+1 United States' }, { name: 'First Name', value: 'Alex' }] } } });
    expect(env.replies.get(2)).toMatchObject({ data: { base64URL: 'data:application/pdf;base64,JVBERg==',
      extension: 'pdf' } });
    expect(env.replies.get(3)).toMatchObject({ data: 'tailorit' });
    expect(env.replies.get(4)).toMatchObject({ data: { success: true } });
  });

  it('throttles live reports while the filler works, and rests with a review report when it is done', async () => {
    const env = setUp();
    await env.service.fill(TAB);
    await flush();
    const snapshot = { ...EMPTY, fields: [{ label: 'First Name', required: true }], filled: ['First Name'] };
    env.page().post({ kind: 'event', event: 'progress', runId: 'run-engine-1', data: snapshot });
    env.page().post({ kind: 'event', event: 'progress', runId: 'run-engine-1', data: snapshot });
    await flush();
    // The start's report, the first progress at once, the second held until LIVE_REPORT_MS has passed.
    expect(env.reports.filter((entry) => entry.type === 'report/live')).toHaveLength(2);
    env.timers.advance(750);
    expect(env.reports.filter((entry) => entry.type === 'report/live')).toHaveLength(3);
    env.page().post({ kind: 'event', event: 'done', runId: 'run-engine-1', data: { outcome: 'done', snapshot } });
    await flush();
    const last = env.reports.at(-1)!;
    expect(last).toMatchObject({ type: 'report/put', report: { status: 'review' } });
    expect(last.report.fields.map((row) => [row.label, row.status])).toEqual([['First Name', 'filled']]);
    expect(env.service.owns(TAB, 0)).toBe(false);
  });

  it('stops: the frame is told, and its report rests as stopped when its port goes', async () => {
    const env = setUp();
    await env.service.fill(TAB);
    await flush();
    expect(env.service.cancel(TAB)).toBe(1);
    await flush();
    expect(env.commands.at(-1)).toMatchObject({ cmd: 'cancel', runId: 'run-engine-1' });
    env.page().disconnect();
    await flush();
    expect(env.reports.at(-1)).toMatchObject({ type: 'report/put', report: { status: 'stopped' } });
  });

  it("leaves a frame whose content script runs the fill to that run: owned, never started by the panel's press", async () => {
    const env = setUp();
    expect(await env.service.fill(TAB, new Set([0]))).toEqual({ owned: [0], started: 0 });
    expect(env.commands.some((command) => command.cmd === 'start')).toBe(false);
    expect(env.begun).toEqual([]);
    expect(env.service.owns(TAB, 0)).toBe(false);
  });

  it("attaches a content run's frame: the driver injected and asked whether a reference filler owns it", async () => {
    const env = setUp();
    expect(await env.service.attach({ tabId: TAB, frameId: 0, documentId: 'doc-1', url: URL_TOP })).toBe(true);
    expect(env.commands.some((command) => command.cmd === 'probe')).toBe(true);
    expect(env.commands.some((command) => command.cmd === 'start')).toBe(false);
    expect(env.service.owns(TAB, 0)).toBe(false);
    expect(await env.service.attach({ tabId: TAB, frameId: 0, documentId: 'doc-1',
      url: 'https://challenges.cloudflare.com/turnstile/v0/x' })).toBe(false);
  });

  it("carries a content run's step's progress on engine/poll while it fills, and on its end", async () => {
    const env = setUp();
    const from = { tabId: TAB, frameId: 0, documentId: 'doc-1', url: URL_TOP };
    expect(await env.service.fillStep(from, 'run-content-1', { noAi: false })).toBe('started');
    await flush();
    expect(env.service.pollStep(from, 'run-content-1', false)).toEqual({ state: 'filling' });
    const snapshot = { ...EMPTY, fields: [{ label: 'First Name', required: true }, { label: 'Pronouns', required: false }],
      filled: ['First Name'], current: 'Pronouns' };
    env.page().post({ kind: 'event', event: 'progress', runId: 'run-content-1', data: snapshot });
    await flush();
    expect(env.service.pollStep(from, 'run-content-1', false)).toEqual({ state: 'filling', progress: snapshot });
    const done = { ...snapshot, missing: ['Pronouns'], current: null };
    env.page().post({ kind: 'event', event: 'done', runId: 'run-content-1', data: { outcome: 'done', snapshot: done } });
    await flush();
    expect(env.service.pollStep(from, 'run-content-1', false)).toMatchObject({ progress: done });
  });

  // 2026-12-10 (wave 2, workday FX1): the filler's own end is no stop; the person's Cancel still is.
  it("says a content run's step 'moved' when its filler ended its own fill, and 'stopped' when a stop was asked of it",
    async () => {
      const env = setUp();
      const from = { tabId: TAB, frameId: 0, documentId: 'doc-1', url: URL_TOP };
      expect(await env.service.fillStep(from, 'run-content-1', { noAi: false })).toBe('started');
      await flush();
      // Workday's step check ended the fill (driver/fill-end.ts: a CancelledError nobody asked for).
      env.page().post({ kind: 'event', event: 'done', runId: 'run-content-1', data: { outcome: 'moved', snapshot: EMPTY } });
      await flush();
      expect(env.service.pollStep(from, 'run-content-1', false)).toEqual({ state: 'moved' });
      expect(env.service.stepping(TAB, 0)).toBe(false);
      // The person's Cancel (panel.ts: the engine told first): the next step's fill ends 'stopped', as before.
      expect(await env.service.fillStep(from, 'run-content-1', { noAi: false })).toBe('started');
      await flush();
      expect(env.service.cancel(TAB)).toBe(1);
      await flush();
      expect(env.commands.at(-1)).toMatchObject({ cmd: 'cancel', runId: 'run-content-1' });
      env.page().post({ kind: 'event', event: 'done', runId: 'run-content-1', data: { outcome: 'cancelled',
        snapshot: EMPTY } });
      await flush();
      expect(env.service.pollStep(from, 'run-content-1', false)).toEqual({ state: 'stopped' });
    });

  // 2026-12-10 (wave 2, workday FX8): a run's next step never polls the fill of the step before.
  it("answers 'busy' to a step's fill while the frame's filler still ends the same run's fill of another step, and "
    + 'tells that one to stop', async () => {
    const env = setUp();
    const from = { tabId: TAB, frameId: 0, documentId: 'doc-1', url: URL_TOP };
    const STEP_1 = 'aaaaaaaaaaaaaaaa';
    const STEP_2 = 'bbbbbbbbbbbbbbbb';
    expect(await env.service.fillStep(from, 'run-content-1', { noAi: false, step: STEP_1 })).toBe('started');
    await flush();
    // The same step asked twice (the message sent again): it fills already.
    expect(await env.service.fillStep(from, 'run-content-1', { noAi: false, step: STEP_1 })).toBe('started');
    // The run gave step 1 up (its cap) and asks for step 2 while the driver still ends step 1's fill.
    const starts = env.commands.filter((command) => command.cmd === 'start').length;
    expect(await env.service.fillStep(from, 'run-content-1', { noAi: false, step: STEP_2 })).toBe('busy');
    await flush();
    expect(env.commands.at(-1)).toMatchObject({ cmd: 'cancel', runId: 'run-content-1' });
    expect(env.commands.filter((command) => command.cmd === 'start')).toHaveLength(starts);
    // Another run's ask is never this one's: unsupported, as before.
    expect(await env.service.fillStep(from, 'run-content-2', { noAi: false, step: STEP_2 })).toBe('unsupported');
    // Step 1's fill ends: step 2's is started afresh, and its poll is its own, never step 1's end.
    env.page().post({ kind: 'event', event: 'done', runId: 'run-content-1', data: { outcome: 'cancelled', snapshot: EMPTY } });
    await flush();
    expect(await env.service.fillStep(from, 'run-content-1', { noAi: false, step: STEP_2 })).toBe('started');
    await flush();
    expect(env.commands.filter((command) => command.cmd === 'start')).toHaveLength(starts + 1);
    expect(env.service.pollStep(from, 'run-content-1', false)).toEqual({ state: 'filling' });
  });

  // 2026-12-10 (password FX1, iCIMS FX4; L3): the job site's email reaches the fillers; the password never does.
  it('starts the filler with the job site’s email as its registration email: the Sign-up Information one, else the '
    + 'profile’s; never a password', async () => {
    const saved = setUp({ registrationEmail: async () => 'jobs.signup@example.com' });
    await saved.service.fill(TAB);
    const start = saved.commands.find((command) => command.cmd === 'start')!;
    expect((start.autofillInfo as { regenerationEmail: string }).regenerationEmail).toBe('jobs.signup@example.com');
    expect(JSON.stringify(start)).not.toMatch(/password/i);
    const none = setUp({ registrationEmail: async () => '' });
    await none.service.fill(TAB);
    expect((none.commands.find((command) => command.cmd === 'start')!.autofillInfo as { regenerationEmail: string })
      .regenerationEmail).toBe(goldenProfile().contact.email);
    // Without the dep (an older wiring), none: the fillers type no email.
    const older = setUp();
    await older.service.fill(TAB);
    expect((older.commands.find((command) => command.cmd === 'start')!.autofillInfo as { regenerationEmail: string })
      .regenerationEmail).toBe('');
  });

  it('never runs its own filler on an iCIMS application frame (its gate, a step): the content run fills it', async () => {
    expect(contentRunsFrame(URL_ICIMS_GATE)).toBe(true);
    expect(contentRunsFrame('https://careers-sentinel.icims.com/jobs/5157/release-coordinator/job')).toBe(false);
    expect(contentRunsFrame(URL_GREENHOUSE)).toBe(false);
    const env = setUp({ url: URL_ICIMS_GATE });
    expect(await env.service.fill(TAB)).toEqual({ owned: [0], started: 0 });
    expect(env.commands.some((command) => command.cmd === 'start')).toBe(false);
    expect(env.begun).toEqual([]);
  });

  it('keys an application by the address the adapters parse, else by a hash of its origin and path', () => {
    expect(engineApplicationKey('https://acme.example.com/careers/apply?x=1'))
      .toBe(engineApplicationKey('https://acme.example.com/careers/apply?x=2'));
    expect(engineApplicationKey('https://acme.example.com/careers/apply')).toMatch(/^site:[0-9a-f]{16}$/);
    expect(engineApplicationKey('not a url')).toMatch(/^site:/);
  });
});

/** 2026-12-10 (the audit's S3-02): a filler's own fill of its next page (ADP's, Walton's, Apple's), taken on as the
 *  person's run within a while after their run ended under After page turn Auto, and never otherwise. */
describe("the engine service: a filler's own fill of its next page", () => {
  const PROBE = { site: 'greenhouse', top: true, fills: true, url: URL_TOP, running: false };
  const ASK = { params: { elements: [{ type: 'text', label: 'First Name' }] } };

  /** A tab whose panel run filled its page and ended (`outcome`), under After page turn `auto`. */
  async function ended(options: { auto?: boolean; outcome?: 'done' | 'moved' | 'failed' | 'cancelled';
    with?: SetUpOptions } = {}) {
    const clock = { now: 1_000 };
    const env = setUp({ ...options.with, clock, mayGoOn: () => options.auto ?? true });
    await env.service.fill(TAB);
    await flush();
    env.page().post({ kind: 'event', event: 'done', runId: 'run-engine-1',
      data: { outcome: options.outcome ?? 'moved', snapshot: EMPTY } });
    await flush();
    return { ...env, clock };
  }

  /** The `adopt` the frame's `self-start` (ref `ref`) was answered with. */
  const adoptOf = (env: { commands: Array<Record<string, unknown>> }, ref: number) =>
    env.commands.find((command) => command.cmd === 'adopt' && command.ref === ref);

  it('adopts it as a run the press begins: its answers given, its reports the panel’s, its Cancel heard', async () => {
    const env = await ended();
    // Between runs, as before: no run, no answers.
    env.page().post({ kind: 'req', id: 1, name: 'getGptResults', body: ASK });
    await flush();
    expect(env.replies.get(1)).toMatchObject({ data: { data: { HTTP_STATUS: 403 } } });
    env.page().post({ kind: 'event', event: 'self-start', ref: 7, data: PROBE });
    await flush();
    expect(adoptOf(env, 7)).toMatchObject({ runId: 'run-engine-2', applicationKey: engineApplicationKey(URL_TOP),
      resumeInfo: { resumeId: 'resume-alex-rivera' }, disableUploadResume: false });
    expect(env.begun).toHaveLength(2);
    expect(env.service.owns(TAB, 0)).toBe(true);
    const reported = env.reports.length;
    env.page().post({ kind: 'event', event: 'started', runId: 'run-engine-2', data: { ...PROBE, running: true } });
    await flush();
    expect(env.reports.slice(reported)).toMatchObject([{ type: 'report/live', report: { status: 'fill-step' } }]);
    env.page().post({ kind: 'req', id: 2, name: 'getGptResults', body: ASK });
    await flush();
    expect(env.replies.get(2)).toMatchObject({ data: { data: { fill_data_list: [{ name: 'First Name', value: 'Alex' }] } } });
    expect(env.service.cancel(TAB)).toBe(1);
    await flush();
    expect(env.commands.at(-1)).toMatchObject({ cmd: 'cancel', runId: 'run-engine-2' });
  });

  it('refuses it after ENGINE_LINGER_MS, under After page turn Manual, after a cancelled run and after a Stop', async () => {
    const late = await ended();
    late.clock.now += ENGINE_LINGER_MS + 1;
    const manual = await ended({ auto: false });
    const cancelled = await ended({ outcome: 'cancelled' });
    const stopped = await ended();
    stopped.service.cancel(TAB);
    for (const env of [late, manual, cancelled, stopped]) {
      env.page().post({ kind: 'event', event: 'self-start', ref: 7, data: PROBE });
      await flush();
      expect(adoptOf(env, 7)).toEqual({ kind: 'cmd', cmd: 'adopt', ref: 7, runId: null });
      expect(env.begun).toHaveLength(1);
      env.page().post({ kind: 'req', id: 1, name: 'getGptResults', body: ASK });
      await flush();
      expect(env.replies.get(1)).toMatchObject({ data: { data: { HTTP_STATUS: 403 } } });
    }
  });

  // 2026-12-10 (the audit's review, B-1): the page's side, the engine driver's own: a fill refused runs nothing of its
  // own (JobCredits typed the person's Social Security number first), and what its filler armed goes with it.
  it('has the page run nothing of a fill refused under Manual, after a Stop, past the while', async () => {
    const { createSelfFills } = await import(/* @vite-ignore */ SELF_FILL) as SelfFills;
    const late = await ended();
    late.clock.now += ENGINE_LINGER_MS + 1;
    const manual = await ended({ auto: false });
    const stopped = await ended();
    stopped.service.cancel(TAB);
    const going = await ended();
    const pages = [late, manual, stopped, going].map((env) => {
      const page = env.page();
      const own: string[] = [];
      const dropped: unknown[] = [];
      const fills = createSelfFills({
        post: (message) => (page.post(message), true),
        busy: () => false,
        probe: () => PROBE,
        adopt: async (_filler, _start, fill) => await fill(new AbortController().signal, () => true),
        decline: () => undefined,
        drop: (made) => void dropped.push(made),
      });
      page.onMessage((raw) => {
        const message = raw as Record<string, unknown>;
        if (message.kind === 'cmd' && message.cmd === 'adopt') fills.answered(message);
      });
      // The filler's own fill: what it types (JobCredits' Social Security number first).
      const filler = { fillForm: async (..._args: unknown[]) => (own.push('typed'), 'filled') };
      fills.hear(filler);
      return { filler, own, dropped, filled: filler.fillForm(false) };
    });
    await flush();
    for (const { filler, own, dropped, filled } of pages.slice(0, 3)) {
      expect(await filled).toBeUndefined();
      expect(own).toEqual([]);
      expect(dropped).toEqual([filler]);
    }
    // Within the while, under Auto, no Stop: adopted, and run as the person's run.
    expect(await pages[3]!.filled).toBe('filled');
    expect([pages[3]!.own, pages[3]!.dropped]).toEqual([['typed'], []]);
  });

  // 2026-12-10 (the audit's review, B-4): the next page's own read (another address: no job chosen for it, no posting
  // policy read under it) never loosens what the run it continues was begun with.
  it("carries the run's AI policy, pay withheld, job and application to the fill it adopts after it", async () => {
    const key = engineApplicationKey(URL_TOP);
    const next = 'https://job-boards.greenhouse.io/acme/jobs/7777';
    expect(engineApplicationKey(next)).not.toBe(key);
    const env = await ended({ with: { beginOf: (count) => (count === 1 ? { noAi: true, payWithheld: true } : {}),
      lookupOf: () => null } });
    env.page().post({ kind: 'event', event: 'self-start', ref: 7, data: { ...PROBE, url: next } });
    await flush();
    expect(adoptOf(env, 7)).toMatchObject({ runId: 'run-engine-2', applicationKey: key, jobId: '42' });
    // Begun, and asked whether it may go on, as the application the run it continues was.
    expect(env.begun).toEqual([key, key]);
    expect(env.applications.at(-1)).toBe(key);
    expect(env.memoOf('run-engine-2')).toEqual({ lookup: JOB_LOOKUP, payWithheld: true });
    // 2026-12-10 (the audit's review, B-4's follow-up): its record's job id too (a Submit after a worker restart).
    expect(env.attached).toEqual([{ runId: 'run-engine-2', jobId: 42 }]);
    // Its questions: TailorIT's AI is asked nothing on this page either.
    env.page().post({ kind: 'req', id: 2, name: 'getGptResults', body: ASK });
    await flush();
    const asked = env.planned.filter((message) => message.runId === 'run-engine-2');
    expect(asked.length).toBeGreaterThan(0);
    for (const message of asked) expect(message.noAi).toBe(true);
  });

  it("keeps the next page's own read where it is stricter, a job the person chose since, and no lookup of another "
    + 'token', async () => {
    // Stricter: the next page's own read forbids what the first allowed.
    const stricter = await ended({ with: { beginOf: (count) => (count === 1 ? {}
      : { noAi: true, payWithheld: true }) } });
    stricter.page().post({ kind: 'event', event: 'self-start', ref: 7, data: PROBE });
    await flush();
    expect(stricter.memoOf('run-engine-2').payWithheld).toBe(true);
    stricter.page().post({ kind: 'req', id: 2, name: 'getGptResults', body: ASK });
    await flush();
    expect(stricter.planned.filter((message) => message.runId === 'run-engine-2').every((message) => message.noAi))
      .toBe(true);
    // The person chose another job for the application since: theirs.
    const chosen = { job: { id: 77, companyName: 'Acme', title: 'Analyst', postingText: 'Count.',
      matchedBy: 'chosen' } };
    const choice = await ended({ with: { lookupOf: (count) => (count === 1 ? JOB_LOOKUP : chosen) } });
    choice.page().post({ kind: 'event', event: 'self-start', ref: 7, data: PROBE });
    await flush();
    expect(adoptOf(choice, 7)).toMatchObject({ jobId: '77' });
    expect(choice.attached).toEqual([]);
    // Another token since the run's lookup: none of it carried.
    let generation = 1;
    const token = await ended({ with: { lookupOf: (count) => (count === 1 ? JOB_LOOKUP : null),
      generation: () => generation } });
    generation = 2;
    token.page().post({ kind: 'event', event: 'self-start', ref: 7, data: PROBE });
    await flush();
    expect(adoptOf(token, 7)).toMatchObject({ runId: 'run-engine-2' });
    expect(adoptOf(token, 7)).not.toHaveProperty('jobId');
    expect(token.memoOf('run-engine-2').lookup).toBeNull();
    expect(token.attached).toEqual([]);
  });

  // 2026-12-10 (the audit's review, B-2): a press and a self-start on one frame: the press wins, and neither one's run
  // record or entry is the other's.
  it('declines a self-start a press overtakes while it is begun, the press beginning after it', async () => {
    let release = () => undefined as void;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const env = await ended({ with: { holdBegin: (count) => (count === 2 ? held : undefined) } });
    env.page().post({ kind: 'event', event: 'self-start', ref: 7, data: PROBE });
    await flush();
    expect(env.begun).toHaveLength(2);
    // The person presses Autofill while the self-start's run/begin goes on.
    const pressing = env.service.fill(TAB);
    await flush();
    // The press's begin waits for it: one run/begin of the frame at a time.
    expect(env.begun).toHaveLength(2);
    release();
    expect(await pressing).toEqual({ owned: [0], started: 1 });
    await flush();
    expect(adoptOf(env, 7)).toEqual({ kind: 'cmd', cmd: 'adopt', ref: 7, runId: null });
    expect(env.records.get(`${TAB}:0`)).toBe('run-engine-3');
    expect(env.commands.filter((command) => command.cmd === 'start').map((command) => command.runId))
      .toEqual(['run-engine-1', 'run-engine-3']);
    expect(env.service.owns(TAB, 0)).toBe(true);
    // The press's run is the frame's: its end is heard.
    env.page().post({ kind: 'event', event: 'done', runId: 'run-engine-3',
      data: { outcome: 'done', snapshot: EMPTY } });
    await flush();
    expect(env.service.owns(TAB, 0)).toBe(false);
  });

  it('refuses a self-start while a press is begun on the tab', async () => {
    let release = () => undefined as void;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const env = await ended({ with: { holdBegin: (count) => (count === 2 ? held : undefined) } });
    const pressing = env.service.fill(TAB);
    await flush();
    expect(env.begun).toHaveLength(2);
    env.page().post({ kind: 'event', event: 'self-start', ref: 7, data: PROBE });
    await flush();
    expect(adoptOf(env, 7)).toEqual({ kind: 'cmd', cmd: 'adopt', ref: 7, runId: null });
    release();
    expect(await pressing).toEqual({ owned: [0], started: 1 });
    expect(env.begun).toHaveLength(2);
    expect(env.records.get(`${TAB}:0`)).toBe('run-engine-2');
    expect(env.service.owns(TAB, 0)).toBe(true);
  });

  // 2026-12-10 (the audit's review, B-3): TailorIT's own content run in the frame.
  it("adopts nothing in a frame TailorIT's own content run holds, and its begin waits for one being adopted",
    async () => {
      const from = { tabId: TAB, frameId: 0, documentId: 'doc-1' };
      // Its engine/attach (its steps filled by the engine), or its run/begin: the linger goes.
      const attached = await ended();
      expect(await attached.service.attach({ ...from, url: URL_TOP })).toBe(true);
      const begun = await ended();
      await begun.service.contentRuns(from);
      for (const env of [attached, begun]) {
        env.page().post({ kind: 'event', event: 'self-start', ref: 7, data: PROBE });
        await flush();
        expect(adoptOf(env, 7)).toEqual({ kind: 'cmd', cmd: 'adopt', ref: 7, runId: null });
        expect(env.begun).toHaveLength(1);
        env.frames[0] = { frameId: 0, documentId: 'doc-2', url: `${URL_TOP}/step-2`, site: 'greenhouse' };
        await env.service.pageLoaded(TAB);
        await flush();
        expect(env.injected.some((each) => each.documentId === 'doc-2')).toBe(false);
      }
      // A self-start being begun when the content run begins: declined, and the content run's begin goes after it.
      let release = () => undefined as void;
      const held = new Promise<void>((resolve) => {
        release = resolve;
      });
      const racing = await ended({ with: { holdBegin: (count) => (count === 2 ? held : undefined) } });
      racing.page().post({ kind: 'event', event: 'self-start', ref: 7, data: PROBE });
      await flush();
      let entered = false;
      const content = racing.service.contentRuns(from).then(() => {
        entered = true;
      });
      await flush();
      expect(entered).toBe(false);
      release();
      await content;
      await flush();
      expect(adoptOf(racing, 7)).toEqual({ kind: 'cmd', cmd: 'adopt', ref: 7, runId: null });
      expect(racing.service.owns(TAB, 0)).toBe(false);
    });

  // 2026-12-10 (the audit's B-3, the other order): the fill was adopted, and its filler fills, when TailorIT's own
  // content run begins in the same document.
  it("stops a fill adopted in the document TailorIT's own content run begins in, so the panel's Cancel reaches both",
    async () => {
      const env = await ended();
      env.page().post({ kind: 'event', event: 'self-start', ref: 7, data: PROBE });
      await flush();
      expect(adoptOf(env, 7)).toMatchObject({ runId: 'run-engine-2' });
      env.page().post({ kind: 'event', event: 'started', runId: 'run-engine-2', data: { ...PROBE, running: true } });
      await flush();
      expect(env.service.owns(TAB, 0)).toBe(true);
      // The content run's run/begin in the frame's document: the adopted fill is told to stop, and the frame is no
      // longer the engine's, so the panel's Cancel sends the content run its run/cancel (panel.ts).
      await env.service.contentRuns({ tabId: TAB, frameId: 0, documentId: 'doc-1' });
      await flush();
      expect(env.commands.at(-1)).toMatchObject({ cmd: 'cancel', runId: 'run-engine-2' });
      expect(env.service.owns(TAB, 0)).toBe(false);
      // Nothing more of the adopted run is answered.
      env.page().post({ kind: 'req', id: 5, name: 'getGptResults', body: ASK });
      await flush();
      expect(env.replies.get(5)).toMatchObject({ data: { data: { HTTP_STATUS: 403 } } });
      // The panel's Cancel: the filler is told again, while its driver still ends the fill.
      const told = env.commands.length;
      env.service.cancel(TAB);
      await flush();
      expect(env.commands.slice(told)).toMatchObject([{ cmd: 'cancel', runId: 'run-engine-2' }]);
      // Its end, when its driver says it: no report of it over the content run's.
      const reported = env.reports.length;
      env.page().post({ kind: 'event', event: 'done', runId: 'run-engine-2',
        data: { outcome: 'cancelled', snapshot: EMPTY } });
      await flush();
      expect(env.reports).toHaveLength(reported);
    });

  // 2026-12-10 (the audit's B-9): run/begin's budget per tab (RUN_BEGIN_LIMIT, six a minute): the fills a filler
  // began itself spend their own, never the person's presses'.
  it("begins the fills it adopts on a run/begin budget of their own, so the person's press is never rate_limited by "
    + 'them', async () => {
      const env = await ended({ with: { limit: createRateLimit(RUN_BEGIN_LIMIT.count, RUN_BEGIN_LIMIT.windowMs,
        () => 1_000) } });
      // Seven of the filler's own fills within the minute: six adopted, the seventh refused on their budget.
      const pages = RUN_BEGIN_LIMIT.count + 1;
      for (let ref = 1; ref <= pages; ref += 1) {
        env.page().post({ kind: 'event', event: 'self-start', ref, data: PROBE });
        await flush();
        const runId = adoptOf(env, ref)?.runId;
        if (typeof runId !== 'string') continue;
        env.page().post({ kind: 'event', event: 'done', runId, data: { outcome: 'moved', snapshot: EMPTY } });
        await flush();
      }
      expect(Array.from({ length: pages }, (_, index) => adoptOf(env, index + 1)?.runId))
        .toEqual([...Array.from({ length: RUN_BEGIN_LIMIT.count }, (_, index) => `run-engine-${index + 2}`), null]);
      // The person's press in the same minute: begun, and its run started.
      expect(await env.service.fill(TAB)).toEqual({ owned: [0], started: 1 });
      expect(env.commands.filter((command) => command.cmd === 'start').at(-1)).toMatchObject({ runId: 'run-engine-8' });
    });

  // 2026-12-10 (the audit's review, B-7): a Stop heard before the run's own end, its driver done already.
  it('leaves no while after a run the person stopped before its end was heard', async () => {
    const env = setUp({ mayGoOn: () => true });
    await env.service.fill(TAB);
    await flush();
    env.service.cancel(TAB);
    env.page().post({ kind: 'event', event: 'done', runId: 'run-engine-1',
      data: { outcome: 'done', snapshot: EMPTY } });
    await flush();
    env.page().post({ kind: 'event', event: 'self-start', ref: 7, data: PROBE });
    await flush();
    expect(adoptOf(env, 7)).toEqual({ kind: 'cmd', cmd: 'adopt', ref: 7, runId: null });
    expect(env.begun).toHaveLength(1);
  });

  // 2026-12-10 (the audit's review, B-6, B-12): the next document only for a filler that goes on by itself on a new
  // page, and never in a private tab.
  it('gives no next page the driver for a filler that does not go on by itself, nor in a private tab', async () => {
    const plain = setUp({ mayGoOn: () => true,
      frames: [{ frameId: 0, documentId: 'doc-1', url: URL_TOP, site: 'greenhouse', continues: false }] });
    await plain.service.fill(TAB);
    await flush();
    plain.page().post({ kind: 'event', event: 'done', runId: 'run-engine-1',
      data: { outcome: 'moved', snapshot: EMPTY } });
    await flush();
    plain.frames[0] = { frameId: 0, documentId: 'doc-2', url: `${URL_TOP}/step-2`, site: 'greenhouse' };
    const hidden = await ended();
    hidden.frames[0] = { frameId: 0, documentId: 'doc-2', url: `${URL_TOP}/step-2`, site: 'greenhouse' };
    await plain.service.pageLoaded(TAB);
    await hidden.service.pageLoaded(TAB, true);
    await flush();
    for (const env of [plain, hidden]) expect(env.injected.some((each) => each.documentId === 'doc-2')).toBe(false);
    // A next document whose filler does not go on by itself: probed, never woken.
    const other = await ended();
    other.frames[0] = { frameId: 0, documentId: 'doc-2', url: `${URL_TOP}/step-2`, site: 'greenhouse',
      continues: false };
    await other.service.pageLoaded(TAB);
    await flush();
    expect(other.injected.some((each) => each.documentId === 'doc-2')).toBe(true);
    expect(other.told.some((each) => each.command.cmd === 'wake')).toBe(false);
  });

  it('goes on by itself only under After page turn Auto, after no dry run, and no Submit within SUBMIT_ARM_MS', () => {
    expect(engineMayGoOn({ afterPageTurn: 'auto', dryRun: false, submitArmed: false })).toBe(true);
    expect(engineMayGoOn({ afterPageTurn: 'manual', dryRun: false, submitArmed: false })).toBe(false);
    expect(engineMayGoOn({ afterPageTurn: 'auto', dryRun: true, submitArmed: false })).toBe(false);
    expect(engineMayGoOn({ afterPageTurn: 'auto', dryRun: false, submitArmed: true })).toBe(false);
  });

  it('refuses it in a frame the person started no run in, and while a run fills the frame', async () => {
    const env = setUp({ mayGoOn: () => true });
    // A content run's frame, attached: its driver there, no engine run.
    expect(await env.service.attach({ tabId: TAB, frameId: 0, documentId: 'doc-1', url: URL_TOP })).toBe(true);
    env.page().post({ kind: 'event', event: 'self-start', ref: 7, data: PROBE });
    await flush();
    expect(adoptOf(env, 7)).toMatchObject({ runId: null });
    const busy = await ended();
    await busy.service.fill(TAB);
    await flush();
    busy.page().post({ kind: 'event', event: 'self-start', ref: 8, data: PROBE });
    await flush();
    expect(adoptOf(busy, 8)).toMatchObject({ runId: null });
    expect(busy.begun).toHaveLength(2);
  });

  it("gives the same site's next page in the tab the driver within the while, and adopts its filler's fill", async () => {
    const env = await ended();
    const next = 'https://job-boards.greenhouse.io/acme/jobs/4012/step-2';
    env.frames[0] = { frameId: 0, documentId: 'doc-2', url: next, site: 'greenhouse' };
    await env.service.pageLoaded(TAB);
    await flush();
    expect(env.injected.at(-1)).toEqual({ frameId: 0, documentId: 'doc-2' });
    expect(env.told.filter((each) => each.documentId === 'doc-2').map((each) => each.command.cmd))
      .toEqual(['probe', 'wake']);
    env.pageOf(0, 'doc-2').post({ kind: 'event', event: 'self-start', ref: 3, data: { ...PROBE, url: next } });
    await flush();
    expect(adoptOf(env, 3)).toMatchObject({ runId: 'run-engine-2' });
    // Loaded again (the same document): nothing more.
    await env.service.pageLoaded(TAB);
    await flush();
    expect(env.told.filter((each) => each.command.cmd === 'wake')).toHaveLength(1);
  });

  it('leaves a next page alone on another origin, of another site, with no while held, or under Manual', async () => {
    const other = await ended();
    other.frames[0] = { frameId: 0, documentId: 'doc-2', url: 'https://jobs.example.com/apply', site: 'greenhouse' };
    const site = await ended();
    site.frames[0] = { frameId: 0, documentId: 'doc-2', url: `${URL_TOP}/step-2`, site: 'lever' };
    const none = setUp({ mayGoOn: () => true });
    none.frames[0] = { frameId: 0, documentId: 'doc-2', url: `${URL_TOP}/step-2`, site: 'greenhouse' };
    let auto = true;
    const manual = setUp({ mayGoOn: () => auto });
    await manual.service.fill(TAB);
    await flush();
    manual.page().post({ kind: 'event', event: 'done', runId: 'run-engine-1', data: { outcome: 'moved', snapshot: EMPTY } });
    await flush();
    auto = false;
    manual.frames[0] = { frameId: 0, documentId: 'doc-2', url: `${URL_TOP}/step-2`, site: 'greenhouse' };
    for (const env of [other, none, manual]) {
      await env.service.pageLoaded(TAB);
      await flush();
      expect(env.injected.some((each) => each.documentId === 'doc-2')).toBe(false);
    }
    // Another site's page is probed (its driver says whose it is), never woken.
    await site.service.pageLoaded(TAB);
    await flush();
    expect(site.told.some((each) => each.command.cmd === 'wake')).toBe(false);
  });
});

/** 2026-12-10 (the audit's S3-01): a top frame whose filler only hands the fill to a claimed subframe. */
describe("the engine service: a top frame that hands its fill to a subframe", () => {
  const GOHIRE_POSTING = 'https://jobs.gohire.io/acme-ltd-abc/engineer-123/';
  const GOHIRE_WIDGET = 'https://app.gohire.io/widget/abc/engineer-123';
  const JOBSCORE_TOP = 'https://careers.jobscore.com/careers/acme/jobs/engineer-abc';
  const JOBSCORE_OFCCP = 'https://careers.jobscore.com/ofccp/form?job_id=abc&internal_board=true';

  it("does not start GoHire's posting frame when its widget frame is claimed: the widget's alone fills", async () => {
    const env = setUp({ url: GOHIRE_POSTING, frames: [
      { frameId: 0, documentId: 'doc-1', url: GOHIRE_POSTING, site: 'gohire' },
      { frameId: 4, documentId: 'doc-w', url: GOHIRE_WIDGET, site: 'gohire' }] });
    expect(await env.service.fill(TAB)).toEqual({ owned: [0, 4], started: 1 });
    expect(env.told.filter((each) => each.command.cmd === 'start').map((each) => each.frameId)).toEqual([4]);
    expect(env.begun).toHaveLength(1);
  });

  it("does not start JobScore's page when its OFCCP frame is claimed", async () => {
    const env = setUp({ url: JOBSCORE_TOP, frames: [
      { frameId: 0, documentId: 'doc-1', url: JOBSCORE_TOP, site: 'jobscore' },
      { frameId: 6, documentId: 'doc-o', url: JOBSCORE_OFCCP, site: 'jobscore' }] });
    expect(await env.service.fill(TAB)).toEqual({ owned: [0, 6], started: 1 });
    expect(env.told.filter((each) => each.command.cmd === 'start').map((each) => each.frameId)).toEqual([6]);
  });

  it("still starts the top frame where no subframe of the kind is claimed", async () => {
    const env = setUp({ url: GOHIRE_POSTING, frames: [
      { frameId: 0, documentId: 'doc-1', url: GOHIRE_POSTING, site: 'gohire' }] });
    expect(await env.service.fill(TAB)).toEqual({ owned: [0], started: 1 });
  });

  it('knows the subframes each filler hands its fill to (topForwardsToChild)', () => {
    const top = (site: string) => ({ frameId: 0, probe: { site } });
    expect(topForwardsToChild(top('gohire'), [{ frameId: 0, url: GOHIRE_POSTING }, { frameId: 4, url: GOHIRE_WIDGET }]))
      .toBe(true);
    expect(topForwardsToChild(top('jobscore'), [{ frameId: 6, url: JOBSCORE_OFCCP }])).toBe(true);
    expect(topForwardsToChild(top('jobscore'), [{ frameId: 6, url: 'https://careers.jobscore.com/ofccp/form?job_id=abc' }]))
      .toBe(false);
    expect(topForwardsToChild(top('gohire'), [{ frameId: 4, url: 'https://app.gohire.io/apply/abc' }])).toBe(false);
    expect(topForwardsToChild(top('greenhouse'), [{ frameId: 4, url: GOHIRE_WIDGET }])).toBe(false);
    expect(topForwardsToChild({ frameId: 4, probe: { site: 'gohire' } }, [{ frameId: 4, url: GOHIRE_WIDGET }]))
      .toBe(false);
  });
});

// 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
// profiles. They will be fetched from resume."): a fill's skills and role descriptions are its run's resume's alone, as
// the resume is at each ask; "Apply without resume" leaves its uploads off.
describe("the engine's fill and the run's resume (2026-12-15)", () => {
  type Info = { skills: string[]; workExperience: Array<{ summary: string }> };
  const golden = goldenProfile();
  const own = golden.experience[0]!;
  const factsOf = (skill: string, description: string) => ({ skills: [skill], roles: [{ company: own.company,
    title: own.title, startDate: null, description }] });
  const FACTS: Record<string, ReturnType<typeof factsOf>> = {
    'resume-alex-rivera': factsOf('Go', 'From the first resume.'), 'resume-other': factsOf('Rust', 'From the other.') };
  const OTHER = { id: 'resume-other', fileKind: 'pdf' as const, fileName: 'Other.pdf' };
  const startOf = (env: ReturnType<typeof setUp>) => env.commands.find((command) => command.cmd === 'start')!;

  it("starts the filler with the skills and role descriptions of the run's resume, never the profile's", async () => {
    const asked: string[][] = [];
    const env = setUp({ resumeFacts: async (runId, resumeId) => (asked.push([runId, resumeId]), FACTS[resumeId] ?? null) });
    await env.service.fill(TAB);
    const info = startOf(env).autofillInfo as Info;
    expect(asked[0]).toEqual(['run-engine-1', 'resume-alex-rivera']);
    expect(info.skills).toEqual(['Go']);
    expect(info.workExperience.map((role) => role.summary))
      .toEqual(golden.experience.map((_, at) => (at === 0 ? 'From the first resume.' : '')));
    // With no facts read: no skills and no descriptions, never the profile's own.
    const none = setUp();
    await none.service.fill(TAB);
    const bare = startOf(none).autofillInfo as Info;
    expect(golden.skills.length).toBeGreaterThan(0);
    expect(bare.skills).toEqual([]);
    expect(bare.workExperience.map((role) => role.summary)).toEqual(golden.experience.map(() => ''));
  });

  it('attaches no file where the person applies without resume, its skills and descriptions still the chosen resume\'s',
    async () => {
      const without: Array<[number, string | null]> = [];
      const env = setUp({ resumeFacts: async (_runId, resumeId) => FACTS[resumeId] ?? null,
        withoutResume: (tabId, applicationKey) => (without.push([tabId, applicationKey]), true) });
      await env.service.fill(TAB);
      await flush();
      const start = startOf(env);
      expect(without).toEqual([[TAB, engineApplicationKey(URL_GREENHOUSE)]]);
      expect(start).toMatchObject({ disableUploadResume: true, resumeInfo: { id: '', resumeId: '', resumeName: '' } });
      expect((start.autofillInfo as Info).skills).toEqual(['Go']);
      env.page().post({ kind: 'req', id: 1, name: 'getResumeBlob', body: { resumeId: 'resume-alex-rivera' } });
      await flush();
      expect(env.replies.get(1)).toMatchObject({ data: { base64URL: '', extension: '' } });
    });

  it("answers each ask from the run's resume as it is then: a Change mid-run is followed", async () => {
    const options: SetUpOptions = { resumeFacts: async (_runId, resumeId) => FACTS[resumeId] ?? null };
    const env = setUp(options);
    await env.service.fill(TAB);
    await flush();
    expect((startOf(env).autofillInfo as Info).skills).toEqual(['Go']);
    options.resume = OTHER;
    env.page().post({ kind: 'req', id: 1, name: 'getGptResults', body: { params: { elements: [
      { type: 'text', label: 'First Name' }] } } });
    env.page().post({ kind: 'req', id: 2, name: 'getAutofillInfo', body: {} });
    await flush();
    expect(env.replies.get(1)).toMatchObject({ data: { data: { profile_data: { skills: ['Rust'] } } } });
    const info = (env.replies.get(2) as { data: Info }).data;
    expect(info.skills).toEqual(['Rust']);
    expect(info.workExperience[0]!.summary).toBe('From the other.');
    // The file the run attaches stays the one it started with.
    expect(startOf(env)).toMatchObject({ resumeInfo: { id: 'resume-alex-rivera' } });
  });

  // 2026-12-16 (review): a Change while an answer waits for TailorIT's AI (Workday's, ADP's getGptResults). The run's
  // profile was built as the request began, so profile_data (the skills, each Employment Description) and the entry
  // parts the planner left stayed the old resume's, beside answers asked with the new one. Undo proof: drop `current =
  // await deps.profileNow()` in answerer.ts answerRules (or the profileNow service.ts gives it) and this fails: the
  // skills ['Go'], and each row the old resume's description.
  it('gives profile_data and the entry parts the planner left the resume chosen while the answer waited', async () => {
    const role = (at: number, description: string) => ({ company: golden.experience[at]!.company,
      title: golden.experience[at]!.title, startDate: null, description });
    const facts: Record<string, { skills: string[]; roles: Array<ReturnType<typeof role>> }> = {
      'resume-alex-rivera': { skills: ['Go'], roles: [role(0, 'First: Quillfeather.'), role(1, 'First: Marrowgate.')] },
      // The new resume lacks the second role.
      'resume-other': { skills: ['Rust'], roles: [role(0, 'Other: Quillfeather.')] } };
    const read: string[] = [];
    const specsOf = (message: { specs: unknown }) => message.specs as unknown as Array<{ key: string; label: string }>;
    const options: SetUpOptions = {
      resumeFacts: async (_runId, resumeId) => (read.push(resumeId), facts[resumeId] ?? null),
      // "Why Acme?" waits for TailorIT's AI, which answers it at the first poll; the planner leaves the descriptions.
      planner: {
        request: async (message) => ({ ok: true, data: { writes: [], awaiting: specsOf(message)
          .filter((spec) => spec.label === 'Why Acme?').map((spec) => spec.key) } }),
        poll: async (message) => ({ ok: true, data: { awaiting: [], writes: (message.keys as unknown as string[])
          .map((key) => ({ key, value: { kind: 'text' as const, text: 'The ledger work.' } })) } }),
      } };
    const env = setUp(options);
    await env.service.fill(TAB);
    await flush();
    env.page().post({ kind: 'req', id: 1, name: 'getGptResults', body: { params: { elements: [
      { type: 'textarea', label: 'Why Acme?' }, { type: 'employment', label: 'Work Experience',
        options: [{ type: 'text', label: 'Role Description', inputType: 'textarea' }] }] } } });
    await flush();
    expect(env.replies.get(1)).toBeUndefined();
    expect(read).not.toContain('resume-other');
    // The person's Change while the answer waits.
    options.resume = OTHER;
    env.timers.advance(ANSWER_POLL_MS);
    await flush();
    const answer = (env.replies.get(1) as { data: { data: { fill_data_list: unknown[];
      profile_data: Record<string, unknown> } } }).data.data;
    expect(answer.fill_data_list).toEqual([{ name: 'Why Acme?', value: 'The ledger work.' }]);
    expect(answer.profile_data.skills).toEqual(['Rust']);
    const rows = answer.profile_data.Employment as Array<Record<string, unknown>>;
    expect(rows[0]).toMatchObject({ Description: 'Other: Quillfeather.', 'Role Description': 'Other: Quillfeather.' });
    // A role the new resume lacks gets no description: neither the old resume's nor the profile's.
    expect([rows[1]!.Description, rows[1]!['Role Description']]).toEqual([undefined, undefined]);
    for (const text of ['First: ', ...golden.experience.map((entry) => entry.description ?? '').filter(Boolean)]) {
      expect(JSON.stringify(answer), text).not.toContain(text);
    }
    expect(read).toContain('resume-other');
  });
});
