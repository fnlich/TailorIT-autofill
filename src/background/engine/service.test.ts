import { describe, expect, it } from 'vitest';
import { goldenProfile } from '../../core/plan/plan.testkit';
import { memoryPortPair } from '../../platform/memory';
import type { PortLike, StorageArea } from '../../platform/types';
import type { FrameReport } from '../../shared/report';
import { manualTimers } from '../timers';
import {
  contentRunsFrame, createEngineService, engineApplicationKey, engineNoAi, enginePayWithheld, type EngineServiceDeps,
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

const EMPTY = { fields: [], filled: [], missing: [], current: null, sections: [] };

/** A one-frame Greenhouse tab running a scripted engine, and the service around it. 2026-12-10: `url`, the frame's
 *  address (an iCIMS gate's, say); `registrationEmail`, the worker's Sign-up Information email dep. */
function setUp(options: { resume?: { id: string; fileKind: 'pdf'; fileName: string } | null; url?: string;
  registrationEmail?: () => Promise<string>; payWithheld?: true; noAi?: true } = {}) {
  const URL_TOP = options.url ?? URL_GREENHOUSE;
  let page: PortLike | null = null;
  // The run's memo (runs.ts RunMemo), one for the run the panel's press begins.
  const memo: { lookup: unknown; payWithheld?: true } = { lookup: { job: { id: 42, companyName: 'Acme',
    title: 'Engineer', postingText: 'Build.' } } };
  const commands: Array<Record<string, unknown>> = [];
  const replies = new Map<number, Record<string, unknown>>();
  const reports: Array<{ type: string; report: FrameReport }> = [];
  const begun: string[] = [];
  /** What the run's plans asked of the planner (2026-12-10: whether they say noAi). */
  const planned: Array<Record<string, unknown>> = [];
  const probe = { site: 'greenhouse', top: true, fills: true, url: URL_TOP, running: false };
  const timers = manualTimers();

  const deps: EngineServiceDeps = {
    scripting: {
      inject: async (_tabId, target) => {
        queueMicrotask(() => {
          const [pageEnd, workerEnd] = memoryPortPair(ENGINE_PORT, { id: 'ext', tabId: TAB, frameId: target.frameId,
            documentId: target.documentId, url: URL_TOP });
          page = pageEnd;
          pageEnd.onMessage((raw) => {
            const message = raw as Record<string, unknown>;
            if (message.kind === 'res') replies.set(message.id as number, message);
            if (message.kind !== 'cmd') return;
            commands.push(message);
            if (message.cmd === 'probe') pageEnd.post({ kind: 'event', event: 'probe', ref: message.ref, data: probe });
            // The top frame's `enter` (bridge.ts): nothing to open on this page.
            if (message.cmd === 'enter') {
              pageEnd.post({ kind: 'event', event: 'enter', ref: message.ref, data: { pressed: false, open: false } });
            }
            if (message.cmd === 'start') {
              pageEnd.post({ kind: 'event', event: 'started', runId: message.runId, data: { ...probe, running: true } });
            }
          });
          service.accept(workerEnd);
          pageEnd.post({ kind: 'event', event: 'ready', data: probe });
        });
      },
      topDocument: async () => ({ documentId: 'doc-1', url: URL_TOP }),
      frames: async () => [{ frameId: 0, documentId: 'doc-1', url: URL_TOP }],
    },
    session: memoryArea(),
    timers,
    now: () => 1_000,
    newId: () => 'id-1',
    begin: async (_from, applicationKey) => {
      begun.push(applicationKey);
      return { ok: true, data: { runId: 'run-engine-1', ...(options.payWithheld ? { payWithheld: true as const } : {}),
        ...(options.noAi ? { noAi: true as const } : {}) } };
    },
    runs: { memo: (() => memo) as never },
    profiles: { get: async () => ({ ok: true, value: { profile: goldenProfile(), resumeId: 'resume-alex-rivera',
      sensitiveState: 'loaded', revision: 1, savedAnswers: [] } }) as never },
    planner: {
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
  };
  const service = createEngineService(deps);
  return { service, commands, replies, reports, begun, page: () => page!, timers, memo, planned };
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
