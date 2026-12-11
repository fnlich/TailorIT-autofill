/*
 * The auto-apply agent (v3 Phase 5; agent.ts), over hand fakes: TailorIT's queue as its server keeps it (GET
 * /agent/next hands a browser its own running row again, else takes the oldest queued one for it; POST
 * /agent/:id/result takes a submission always, any other result only for a running row its connection took, or once
 * that connection is gone, and the same result again unchanged; 404 for a row it does not know, 409 otherwise), the
 * windows, the alarm, storage and a hand-driven clock and timers.
 * - agentVerdict: every stop reason a report can give maps to the contract's state and reason; a Submit pressed, a run
 *   still working and a dry run wait; only the page's refusal of a Submit pressed is retried, once.
 * - claim and resume: one job at a time, opened in its own window at its canonical application address, only while a
 *   window of the person's is open; a worker that restarted finds its job in storage and never opens it twice; a record
 *   of another browser session (a tab id that may name the person's tab now) is left for the person, nothing closed.
 * - the task's own application: another posting's page, an address that names none (a closed posting), another
 *   posting's sign and run/begin for another application are never the task's; the task's job and resume are named.
 * - one Submit per job: no form document is started after it; its confirmation is awaited, then the job is the
 *   person's; the runs started per job are capped; a refused retry fails at once.
 * - backoff and results: an empty queue or a failure waits a minute, then five; a submitted result is kept for every
 *   refusal but 404 and 400, any other for TailorIT's failure or none; the alarm and the status keep a result untold.
 * - stop: Stop, the switch off, the agent blocked, the tab closed by the person, the connection changed (the switch
 *   off, its confirmation asked again); a job past its time; a page that never loads or never shows a form. Only the
 *   agent's tab is closed, never a window.
 * - the audit of 2026-11-06: a page that never loaded is page_error, never closed (M5); no job is taken offline; the
 *   agent pauses itself when Chrome opens no window, after AGENT_MAX_PAGE_ERRORS page errors in a row (M5), and when the
 *   person closes its window, their Stop (m14); and the guards the audit's mutations showed untested.
 */
import { describe, expect, it, vi } from 'vitest';
import { applicationOf } from '../adapters';
import {
  agentApplicationUrl, AUTOFILL_AGENT_ATS, type AutofillAgentResultBody, type AutofillAgentTask,
} from '../contract/tailorit';
import type { AgentAlarms, AgentWindows, AtsPage, StorageArea } from '../platform/types';
import { COPY } from '../shared/copy';
import type { FrameReport } from '../shared/report';
import {
  AGENT_ALARM, AGENT_BACKOFF_MS, AGENT_CONFIRM_MS, AGENT_FORM_WAIT_MS, AGENT_JOB_MAX_MS, AGENT_JOB_TIMEOUT_MS,
  AGENT_LOAD_SETTLE_MS, AGENT_MAX_PAGE_ERRORS, AGENT_MAX_STARTS, AGENT_RUN_KEY, AGENT_SETTLE_MS,
  AGENT_SIGN_IN_WAIT_MS, AGENT_SWITCH_KEY, agentAddressOf, agentVerdict, createAgent, queueAddressOf,
  AGENT_KEPT_KEY, AGENT_LIMIT_JITTER_MS, AGENT_LIMIT_KEY, AGENT_POLL_KEY, // v2.0 P9
  type AgentDeps,
  type AgentTask,
} from './agent';
import type { ServerResult } from './server-client';
import { CLOSED_RUN_WAIT_MS } from './closed-reports'; // v3.0 X1-EXT
import { manualTimers } from './timers';

/** A storage area over a Map, as chrome.storage keeps JSON. */
function memoryArea(): StorageArea & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>();
  return {
    data,
    async get(key) {
      return data.has(key) ? structuredClone(data.get(key)) : undefined;
    },
    async getMany(prefix) {
      return Object.fromEntries([...data].filter(([key]) => key.startsWith(prefix)));
    },
    async set(entries) {
      for (const [key, value] of Object.entries(entries)) data.set(key, structuredClone(value));
    },
    async remove(keys) {
      for (const key of keys) data.delete(key);
    },
    async restrictToTrustedContexts() {},
  };
}

const ID = (n: number) => `0000000${n}-aaaa-4bbb-8ccc-00000000000${n}`;
const task = (n: number, url = `https://job-boards.greenhouse.io/northwind/jobs/55${n}`): AutofillAgentTask =>
  ({ id: ID(n), jobId: 100 + n, url, company: 'Northwind', title: `Engineer ${n}`, resumeId: null });

/** A report of the agent's tab: at review by default. */
function report(overrides: Partial<FrameReport> = {}): FrameReport {
  return { v: 1, runId: 'run-1', frameId: 0, platform: 'greenhouse', adapter: 'greenhouse', mode: 'fill', status: 'review',
    pauseReason: null, fields: [], notices: [], counters: { passes: 1, hiddenControlsIgnored: 0, deferredFields: 0 },
    updatedAt: 1, ...overrides };
}
const notices = (...codes: Array<FrameReport['notices'][number]['code']>) => codes.map((code) => ({ code }));

/** One row of TailorIT's queue. */
interface Row {
  task: AutofillAgentTask;
  state: 'queued' | 'running' | AutofillAgentResultBody['state'];
  reason: AutofillAgentResultBody['reason'];
  /** The connection that took it. */
  claimedBy: string | null;
}

/** TailorIT's queue for the account, as its server keeps it (apps/api agent/queue.ts claimQueued, ownRun,
 *  resultEffect). */
interface Queue {
  rows: Row[];
  /** The connection this browser asks with, and the account's connections that still work. */
  token: string;
  live: Set<string>;
  next: { calls: number; fail: boolean };
  /** Every POST …/result, as sent. */
  results: Array<{ id: string; body: AutofillAgentResultBody }>;
  /** Answers every POST …/result with this instead, while set (TailorIT down, say). */
  failing: ServerResult<null> | null;
}

function queueOf(tasks: AutofillAgentTask[] = []): Queue {
  return { rows: tasks.map((each) => ({ task: each, state: 'queued', reason: null, claimedBy: null })), token: 'tok-1',
    live: new Set(['tok-1']), next: { calls: 0, fail: false }, results: [], failing: null };
}

function serverOf(q: Queue): AgentDeps['server'] {
  return {
    async agentNext() {
      q.next.calls += 1;
      if (q.next.fail) return { ok: false, failure: 'unreachable' };
      const own = q.rows.find((row) => row.state === 'running' && row.claimedBy === q.token);
      if (own !== undefined) return { ok: true, value: { item: own.task } };
      const queued = q.rows.find((row) => row.state === 'queued');
      if (queued === undefined) return { ok: true, value: { item: null } };
      queued.state = 'running';
      queued.claimedBy = q.token;
      return { ok: true, value: { item: queued.task } };
    },
    async agentResult(id, body) {
      q.results.push({ id, body });
      if (q.failing !== null) return q.failing;
      const row = q.rows.find((each) => each.task.id === id);
      if (row === undefined) return { ok: false, failure: 'not-found', status: 404 };
      const conflict = { ok: false, failure: 'conflict', status: 409 } as const;
      if (body.state === 'submitted') {
        if (row.state !== 'submitted') Object.assign(row, { state: 'submitted', reason: null });
        return { ok: true, value: null };
      }
      if (row.state === 'running') {
        if (row.claimedBy !== null && row.claimedBy !== q.token && q.live.has(row.claimedBy)) return conflict;
        Object.assign(row, { state: body.state, reason: body.reason });
        return { ok: true, value: null };
      }
      if (row.state === body.state && row.reason === body.reason) return { ok: true, value: null };
      return conflict;
    },
  };
}

interface Harness {
  agent: ReturnType<typeof createAgent>;
  local: ReturnType<typeof memoryArea>;
  session: ReturnType<typeof memoryArea>;
  timers: ReturnType<typeof manualTimers>;
  clock: { now: number };
  queue: Queue;
  /** What POST …/result was sent (the queue's). */
  results: Queue['results'];
  /** 2026-12-10 (wave 2 F4): `keeps`, each keep the agent told (the tab, kept or let go); `frozen`, the tabs the
   *  browser froze. */
  windows: { opened: string[]; closedTabs: number[]; tabs: Set<number>; othersOpen: boolean;
    keeps: Array<[number, boolean]>; frozen: Set<number> };
  alarms: { started: string[]; stopped: string[]; log: Array<'start' | 'stop'> };
  sent: Array<{ tabId: number; message: { type: string } & Record<string, unknown> }>;
  released: number[];
  assigned: Array<{ tabId: number; applicationKey: string; task: AgentTask }>;
  reports: Map<number, FrameReport[]>;
  scopes: { value: string[] | null };
  disclosed: { value: boolean };
  changes: { count: number };
  /** The frame's answer to agent/enter (a throw: the press took the document away first), and to run/start. */
  entry: { answer: Record<string, unknown> | 'gone' };
  /** What the tab's address shows now (deps.atsPageOf, when the harness was given one), and how often it was read. */
  ats: { page: AtsPage | null; reads: number };
  /** What the browser says of the network (deps.online), and whether Chrome opens a window (windows.open). */
  online: { value: boolean };
  opens: { value: boolean };
  start: { answer: unknown };
  deps: AgentDeps;
}

let nonces = 0;

function harness(options: { local?: ReturnType<typeof memoryArea>; session?: ReturnType<typeof memoryArea>;
  queue?: Queue; tasks?: AutofillAgentTask[]; firstWindow?: number; atsPage?: AtsPage | null } = {}): Harness {
  const queue = options.queue ?? queueOf(options.tasks);
  const h = {
    local: options.local ?? memoryArea(),
    session: options.session ?? memoryArea(),
    timers: manualTimers(),
    clock: { now: Date.UTC(2026, 10, 2, 12) },
    queue,
    results: queue.results,
    windows: { opened: [] as string[], closedTabs: [] as number[], tabs: new Set<number>(), othersOpen: true,
      keeps: [] as Array<[number, boolean]>, frozen: new Set<number>() },
    alarms: { started: [] as string[], stopped: [] as string[], log: [] as Array<'start' | 'stop'> },
    sent: [] as Harness['sent'],
    released: [] as number[],
    assigned: [] as Harness['assigned'],
    reports: new Map<number, FrameReport[]>(),
    scopes: { value: ['agent:run', 'tracker:write'] as string[] | null },
    disclosed: { value: true },
    changes: { count: 0 },
    entry: { answer: { outcome: 'pressed' } as Record<string, unknown> | 'gone' },
    ats: { page: options.atsPage ?? null, reads: 0 },
    online: { value: true },
    opens: { value: true },
    start: { answer: { ok: true, data: {} } as unknown },
  } as Omit<Harness, 'agent' | 'deps'>;
  let nextWindow = options.firstWindow ?? 10;
  const windows: AgentWindows = {
    async open() {
      if (!h.opens.value) return null;
      nextWindow += 1;
      h.windows.tabs.add(nextWindow + 100);
      return { windowId: nextWindow, tabId: nextWindow + 100 };
    },
    async navigate(tabId, url) {
      h.windows.opened.push(url);
      return h.windows.tabs.has(tabId);
    },
    async closeTab(tabId) {
      h.windows.closedTabs.push(tabId);
      h.windows.tabs.delete(tabId);
    },
    tabExists: async (tabId) => h.windows.tabs.has(tabId),
    othersOpen: async () => h.windows.othersOpen,
    // 2026-12-10 (wave 2 F4; D2)
    async keep(tabId, kept) {
      h.windows.keeps.push([tabId, kept]);
    },
    frozen: async (tabId) => h.windows.frozen.has(tabId),
  };
  const alarms: AgentAlarms = {
    async start(name) {
      h.alarms.started.push(name);
      h.alarms.log.push('start');
    },
    async stop(name) {
      h.alarms.stopped.push(name);
      h.alarms.log.push('stop');
    },
    onAlarm: () => undefined,
  };
  const deps: AgentDeps = {
    server: serverOf(queue),
    local: h.local,
    session: h.session,
    windows,
    alarms,
    timers: h.timers,
    now: () => h.clock.now,
    nonce: () => `session-nonce-${(nonces += 1)}`,
    scopes: async () => h.scopes.value,
    disclosed: async () => h.disclosed.value,
    online: () => h.online.value,
    reports: async (tabId) => h.reports.get(tabId) ?? [],
    topFrame: async () => ({ frameId: 0, documentId: 'doc-1' }),
    async send(tabId, message) {
      h.sent.push({ tabId, message: message as Harness['sent'][number]['message'] });
      const type = (message as { type: string }).type;
      if (type === 'agent/enter' && h.entry.answer === 'gone') throw new Error('the document went away');
      return type === 'agent/enter' ? { ok: true, data: h.entry.answer } : h.start.answer;
    },
    async release(tabId) {
      h.released.push(tabId);
    },
    assign(tabId, applicationKey, assigned) {
      h.assigned.push({ tabId, applicationKey, task: assigned });
    },
    changed: () => {
      h.changes.count += 1;
    },
    dayOf: (ms) => new Date(ms).toISOString().slice(0, 10),
    ...(options.atsPage === undefined ? {} : { atsPageOf: async () => {
      h.ats.reads += 1;
      return h.ats.page;
    } }),
  };
  return { ...h, agent: createAgent(deps), deps };
}

/** Turns the agent on (the person confirmed) and lets its first tick run. */
async function on(h: Harness): Promise<void> {
  const answer = await h.agent.set(true, true);
  expect(answer.ok && answer.data.on).toBe(true);
  await h.agent.tick();
}

type RunView = { tabId: number | null; windowId: number | null; id: string; applicationKey: string; session: string | null;
  result: unknown; pressedAt: number | null; heldAt: number | null; starts: number };
const runRecord = async (h: Harness) => (await h.local.get(AGENT_RUN_KEY)) as RunView | undefined;

/** The running job's tab and application key. */
async function running(h: Harness): Promise<{ tabId: number; key: string }> {
  const run = (await runRecord(h))!;
  return { tabId: run.tabId!, key: run.applicationKey };
}

/** A page of the job's platform's host that names no posting (its board, a sign-in that names no job). */
const BOARD: AtsPage = { page: 'other', platform: 'greenhouse' };

/** The tab's load reporting `shown`, then its settle (AGENT_LOAD_SETTLE_MS) run to its end. */
async function settledLoad(h: Harness, tabId: number, shown: AtsPage): Promise<void> {
  const before = h.timers.pending;
  const loading = h.agent.loaded(tabId, () => shown);
  await vi.waitFor(() => expect(h.timers.pending).toBeGreaterThan(before));
  h.timers.advance(AGENT_LOAD_SETTLE_MS);
  await loading;
}

/** A frame's hello for the task's own application. */
const form = (key: string, documentId: string) => ({ frameId: 0, documentId, hasForm: true, applicationKey: key });

const pressedSubmit = { buttons: { final: 'final' as const, next: false, submit: true, pressed: 'submit' as const } };

describe('agentVerdict: what a report of the agent’s run means', () => {
  const verdict = (overrides: Partial<FrameReport>, retried = false) => agentVerdict(report(overrides), { retried });
  const finish = (state: string, reason: string | null) => ({ kind: 'finish', state, reason });

  it('waits while the run works, for a Submit pressed, for the confirmation, and ignores a dry run', () => {
    for (const status of ['detect', 'scan-step', 'fill-step', 'validate', 'advance'] as const) {
      expect(verdict({ status })).toEqual({ kind: 'wait' });
    }
    expect(verdict({ status: 'wait-transition' })).toEqual({ kind: 'wait' });
    expect(verdict(pressedSubmit)).toEqual({ kind: 'wait' });
    expect(verdict({ status: 'done' })).toEqual({ kind: 'wait' });
    expect(verdict({ mode: 'dry-run', status: 'handoff', pauseReason: 'captcha' })).toEqual({ kind: 'wait' });
  });

  it('maps each stop to the contract’s state and reason', () => {
    expect(verdict({ status: 'handoff', pauseReason: 'captcha' })).toEqual(finish('needs-you', 'captcha'));
    expect(verdict({ status: 'handoff', pauseReason: 'bot-check' })).toEqual(finish('needs-you', 'captcha'));
    expect(verdict({ status: 'handoff', pauseReason: 'email-code' })).toEqual(finish('needs-you', 'email_code'));
    expect(verdict({ status: 'handoff', pauseReason: 'page-busy' })).toEqual(finish('failed', 'page_error'));
    expect(verdict({ status: 'handoff', pauseReason: 'entry-choice' })).toEqual(finish('needs-you', 'other'));
    expect(verdict({ status: 'auth-needed', notices: notices('auth') })).toEqual(finish('needs-you', 'sign_in'));
    expect(verdict({ status: 'auth-needed', notices: notices('sign-in-unavailable') })).toEqual(finish('needs-you', 'sign_in'));
    expect(verdict({ status: 'auth-needed', notices: notices('sign-in-failed') })).toEqual(finish('needs-you', 'sign_in_failed'));
    expect(verdict({ status: 'auth-needed', notices: notices('sign-in-auto') })).toEqual({ kind: 'sign-in' });
    expect(verdict({ status: 'policy-notice' })).toEqual(finish('skipped', 'posting_forbids_ai'));
    expect(verdict({ status: 'stopped', notices: notices('form-hidden') })).toEqual(finish('failed', 'page_error'));
    expect(verdict({ status: 'stopped' })).toEqual(finish('needs-you', 'cancelled'));
    expect(verdict({ notices: notices('policy-profile-only', 'submit-held-no-ai') })).toEqual(finish('skipped', 'posting_forbids_ai'));
    expect(verdict({ notices: notices('submit-held-required') })).toEqual(finish('needs-you', 'required_field_empty'));
    expect(verdict({ notices: notices('submit-held-guess') })).toEqual(finish('needs-you', 'ai_guess_legal'));
    expect(verdict({ notices: notices('submit-held-attention') })).toEqual(finish('needs-you', 'other'));
    expect(verdict({ notices: notices('submit-held-entries') })).toEqual(finish('needs-you', 'other'));
    expect(verdict({ notices: notices('submit-held-captcha') })).toEqual(finish('needs-you', 'captcha'));
    // The audit of 2026-11-06 (S-2, S-3): a bot check asked as a question is a CAPTCHA, required or not.
    expect(verdict({ notices: notices('bot-check', 'submit-held-required') })).toEqual(finish('needs-you', 'captcha'));
    expect(verdict({ status: 'wait-transition', resting: true, notices: notices('bot-check') }))
      .toEqual(finish('needs-you', 'captcha'));
    expect(verdict({ status: 'wait-transition', resting: true, notices: notices('captcha-next') }))
      .toEqual(finish('needs-you', 'captcha'));
    expect(verdict({ notices: notices('submit-unconfirmed') })).toEqual(finish('needs-you', 'other'));
    // 2026-12-10 (the audit's S2-02 (b)): a site whose confirmation the extension cannot read, alike.
    expect(verdict({ notices: notices('submit-unread') })).toEqual(finish('needs-you', 'other'));
    expect(verdict({ notices: notices('final-unknown') })).toEqual(finish('needs-you', 'unsupported_site'));
    expect(verdict({ notices: notices('step-retry-limit') })).toEqual(finish('failed', 'validation_error'));
    expect(verdict({ notices: notices('max-steps') })).toEqual(finish('failed', 'validation_error'));
    expect(verdict({ notices: notices('next-hidden') })).toEqual(finish('failed', 'page_error'));
  });

  it('retries only the page’s refusal of a Submit pressed, once; errors before any press and a held Submit are not retried', () => {
    expect(verdict({ notices: notices('submit-errors') })).toEqual({ kind: 'retry' });
    expect(verdict({ notices: notices('submit-errors') }, true)).toEqual(finish('failed', 'validation_error'));
    // Errors the run's own fix pass met before any Submit: the page refuses its answers, no Submit to retry.
    expect(verdict({ notices: notices('validation') })).toEqual(finish('failed', 'validation_error'));
    // A Submit held for another check was never pressed: the person's.
    expect(verdict({ notices: notices('submit-held-check') })).toEqual(finish('needs-you', 'other'));
    expect(verdict({ notices: notices('submit-held-check') }, true)).toEqual(finish('needs-you', 'other'));
    expect(verdict({})).toEqual({ kind: 'settle' });
  });

  it('waits while a resting run still reads its step again by itself, then decides its rest as any (2026-12-10, wave 2, '
    + 'workday FX6)', () => {
    // Workday's transient rests: the page still busy, Next not drawn yet, a value it commits late.
    expect(verdict({ status: 'wait-transition', resting: true, rechecking: true })).toEqual({ kind: 'wait' });
    expect(verdict({ status: 'wait-transition', resting: true, rechecking: true, notices: notices('final-unknown') }))
      .toEqual({ kind: 'wait' });
    // Its re-reads over (the report no longer says so): the rest is the person's, as before.
    expect(verdict({ status: 'wait-transition', resting: true })).toEqual({ kind: 'settle' });
    expect(verdict({ status: 'wait-transition', resting: true, notices: notices('final-unknown') }))
      .toEqual(finish('needs-you', 'unsupported_site'));
    // Only a rest re-reads: review is decided at once.
    expect(verdict({ status: 'review', notices: notices('final-unknown') })).toEqual(finish('needs-you', 'unsupported_site'));
  });
});

describe('the agent', () => {
  it('turns on only with the confirmation, agent:run and the disclosure; its status is value-free', async () => {
    const h = harness();
    expect((await h.agent.set(true, false)).ok).toBe(true);
    expect((await h.agent.status()).on).toBe(false);
    h.scopes.value = ['tracker:write'];
    expect((await h.agent.set(true, true) as { data: { on: boolean; blocked: string } }).data).toMatchObject({ on: false,
      blocked: 'no-scope' });
    h.scopes.value = ['agent:run'];
    h.disclosed.value = false;
    expect((await h.agent.status()).blocked).toBe('disclosure');
    h.disclosed.value = true;
    h.scopes.value = null;
    expect((await h.agent.status()).blocked).toBe('not-connected');
    h.scopes.value = ['agent:run'];
    const answer = await h.agent.set(true, true);
    expect(answer.ok && answer.data).toEqual({ on: true, confirmed: true, phase: 'waiting', blocked: null, paused: null,
      allowed: true, pending: false, job: null, doneToday: 0, last: null });
    expect(h.alarms.started).toEqual([AGENT_ALARM]);
    // Confirmed once: on again without asking.
    await h.agent.set(false, false);
    expect((await h.agent.set(true, false) as { data: { on: boolean } }).data.on).toBe(true);
  });

  it('claims one job, opens its address in its own window, starts its run there, and reports it submitted on its sign', async () => {
    const h = harness({ tasks: [task(1), task(2)] });
    await on(h);
    expect(h.windows.opened).toEqual([task(1).url]);
    const { tabId, key } = await running(h);
    expect(await h.agent.status()).toMatchObject({ phase: 'running', job: { company: 'Northwind', title: 'Engineer 1' } });
    // Another tick does not take a second job while one runs.
    await h.agent.tick();
    expect(h.windows.opened).toHaveLength(1);
    // The window's form says hello: the agent's run is started there, once per document.
    await h.agent.hello(tabId, form(key, 'doc-1'));
    await h.agent.hello(tabId, form(key, 'doc-1'));
    await h.agent.hello(tabId + 1, form(key, 'doc-9'));
    expect(h.sent).toEqual([{ tabId, message: { v: 1, type: 'run/start', dryRun: false, agent: true } }]);
    // An AI guess counted, then the platform's sign: submitted, the tab released and closed, the next job taken soon.
    h.reports.set(tabId, [report({ fields: [{ key: 'k', label: 'Visa', kind: 'radio', category: 'unknown', section: '',
      required: true, status: 'filled', provenance: 'llm-pick', matcherStage: 'llm', confidence: 0.5, reason: 'ai-guess',
      wrote: true, verification: 'verified', needsUserAction: false }], ...pressedSubmit })]);
    await h.agent.reported(tabId);
    expect(await h.agent.submitted(tabId + 1, key)).toBe('not-ours');
    expect(await h.agent.submitted(tabId, key)).toBe('recorded');
    expect(h.results).toEqual([{ id: ID(1), body: { state: 'submitted', reason: null, aiGuesses: 1, submitPressed: true } }]);
    expect(h.released).toEqual([tabId]);
    expect(h.windows.closedTabs).toEqual([tabId]);
    expect(await runRecord(h)).toBeUndefined();
    expect(await h.agent.status()).toMatchObject({ doneToday: 1, last: { state: 'submitted', reason: null } });
    h.timers.advance(1_000);
    await h.agent.tick();
    expect(h.windows.opened).toEqual([task(1).url, task(2).url]);
  });

  // 2026-12-10 (wave 2 F4; the owner's D2: "... including background tabs and unfocused windows"; background FX6).
  it('keeps the job’s tab from discarding while the job works there, and lets it go when the job ends', async () => {
    const h = harness({ tasks: [task(1), task(2)] });
    await on(h);
    const first = await running(h);
    expect(h.windows.keeps).toEqual([[first.tabId, true]]);
    await h.agent.hello(first.tabId, form(first.key, 'doc-1'));
    h.reports.set(first.tabId, [report({ ...pressedSubmit })]);
    await h.agent.reported(first.tabId);
    expect(await h.agent.submitted(first.tabId, first.key)).toBe('recorded');
    // Let go before its tab closes.
    expect(h.windows.keeps).toEqual([[first.tabId, true], [first.tabId, false]]);
    expect(h.windows.closedTabs).toEqual([first.tabId]);
    // The next job is handed to the person after its Submit (a documents dialog): let go, its tab kept open for them.
    h.timers.advance(1_000);
    await h.agent.tick();
    const second = await running(h);
    expect(h.windows.keeps.at(-1)).toEqual([second.tabId, true]);
    await h.agent.hello(second.tabId, form(second.key, 'doc-1'));
    await h.agent.pressed(second.tabId, second.key, 'doc-1');
    await h.agent.hello(second.tabId, { frameId: 0, documentId: 'doc-1', hasForm: false, applicationKey: second.key,
      platform: 'greenhouse' }, { handOver: 'documents' });
    expect(h.results.at(-1)).toMatchObject({ id: ID(2), body: { state: 'needs-you' } });
    expect(h.windows.keeps.at(-1)).toEqual([second.tabId, false]);
    expect(h.windows.closedTabs).not.toContain(second.tabId);
  });

  it('logs a stall once while the browser has the job’s tab frozen', async () => {
    const logs = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const h = harness({ tasks: [task(1)] });
    await on(h);
    const { tabId } = await running(h);
    const stalls = () => logs.mock.calls.filter(([line]) => String(line).endsWith('agent.frozen')).length;
    h.windows.frozen.add(tabId);
    await h.agent.tick();
    await h.agent.tick();
    expect(stalls()).toBe(1);
    h.windows.frozen.delete(tabId);
    await h.agent.tick();
    h.windows.frozen.add(tabId);
    await h.agent.tick();
    expect(stalls()).toBe(2);
    logs.mockRestore();
  });

  it('opens the canonical application address, and claims nothing it cannot fill (failed, unsupported_site)', async () => {
    const lever = 'https://jobs.lever.co/northwind/0b9f2d3e-1c4a-4e8b-9a7d-5f6e3c2b1a00';
    const board = 'https://job-boards.greenhouse.io/northwind?gh_jid=5540001';
    const h = harness({ tasks: [task(1, lever), task(2, board), task(3, 'https://example.com/jobs/1'),
      // A company's own page naming a Greenhouse posting (its form a frame of that page), and an EU board.
      task(4, 'https://www.northwind.example/careers?gh_jid=5540002'),
      task(5, 'https://job-boards.eu.greenhouse.io/northwind/jobs/5540003')] });
    await on(h);
    // Lever's posting: its application form's address, as TailorIT's agentApplicationUrl reads it.
    expect(h.windows.opened).toEqual([`${lever}/apply`]);
    expect(agentApplicationUrl(lever)).toBe(`${lever}/apply`);
    await h.agent.stop();
    // A board's page naming the posting: the posting's own job page, where its form is.
    await on(h);
    expect(h.windows.opened.at(-1)).toBe('https://job-boards.greenhouse.io/northwind/jobs/5540001');
    await h.agent.stop();
    await on(h);
    for (let n = 0; n < 3; n += 1) {
      h.timers.advance(1_000);
      await h.agent.tick();
    }
    expect(h.windows.opened).toHaveLength(2);
    expect(h.results.slice(2)).toEqual([3, 4, 5].map((n) => ({ id: ID(n), body: { state: 'failed',
      reason: 'unsupported_site', aiGuesses: 0, submitPressed: false } })));
  });

  // v3.9.2 (TailorIT's plan E5-d X1): a board on its company's own site, whose job page redirects there: TailorIT hands
  // the agent the board's embed form, opened as given. Undo proof: drop agent.ts's givenForm and the job page opens.
  it('opens a task’s Greenhouse embed form as given (v3.9.2)', async () => {
    const embed = 'https://job-boards.greenhouse.io/embed/job_app?for=northwindlabs&token=5540001';
    const h = harness({ tasks: [task(1, `${embed}&validityToken=made-up`)] });
    await on(h);
    expect(h.windows.opened).toEqual([embed]);
  });

  it('names the task’s job and resume for its tab, and answers run/begin only for the task’s application', async () => {
    const h = harness({ tasks: [{ ...task(1), resumeId: 'resume-7' }] });
    await on(h);
    const { tabId, key } = await running(h);
    await h.agent.hello(tabId, form(key, 'doc-1'));
    expect(h.assigned).toEqual([{ tabId, applicationKey: key, task: { jobId: 101, resumeId: 'resume-7' } }]);
    expect(await h.agent.task(tabId, key, 'doc-1')).toEqual({ jobId: 101, resumeId: 'resume-7', submitHeld: false });
    // Another application, none, or another tab: no task (run/begin {agent} is refused).
    expect(await h.agent.task(tabId, 'greenhouse:00000000000000ff')).toBeNull();
    expect(await h.agent.task(tabId, undefined)).toBeNull();
    expect(await h.agent.task(tabId + 1, key)).toBeNull();
  });

  it('presses a posting page’s entry once per document, at most twice a job, and never on a confirmation page', async () => {
    const h = harness({ tasks: [task(1, 'https://jobs.lever.co/northwind/0b9f2d3e-1c4a-4e8b-9a7d-5f6e3c2b1a00')] });
    await on(h);
    const { tabId, key } = await running(h);
    const page = (documentId: string, extra: Record<string, unknown>) => ({ frameId: 0, documentId, hasForm: false,
      applicationKey: key, ...extra });
    await h.agent.hello(tabId, page('doc-1', { posting: true }));
    await h.agent.hello(tabId, page('doc-1', { posting: true }));
    await h.agent.hello(tabId, page('doc-c', { confirmation: true }));
    expect(h.sent.map((sent) => sent.message.type)).toEqual(['agent/enter']);
    // Not offered (a form drawn late, a page still loading): nothing finishes; the form's wait covers it.
    h.entry.answer = { outcome: 'not-offered' };
    await h.agent.hello(tabId, page('doc-2', { posting: true }));
    expect(h.results).toEqual([]);
    await h.agent.hello(tabId, page('doc-3', { posting: true }));
    expect(h.results).toEqual([{ id: ID(1), body: { state: 'failed', reason: 'page_error', aiGuesses: 0, submitPressed: false } }]);
  });

  it('maps an entry’s block to its reason: a sign-in, one that failed, an email code, a CAPTCHA, another', async () => {
    const cases: Array<[Record<string, unknown>, string]> = [
      [{ outcome: 'blocked', block: 'sign-in' }, 'sign_in'],
      [{ outcome: 'blocked', block: 'sign-in-failed' }, 'sign_in_failed'],
      [{ outcome: 'blocked', block: 'email-code' }, 'email_code'],
      [{ outcome: 'blocked', block: 'captcha' }, 'captcha'],
      [{ outcome: 'blocked', block: 'other' }, 'other'],
    ];
    for (const [answer, reason] of cases) {
      const h = harness({ tasks: [task(1)] });
      h.entry.answer = answer;
      await on(h);
      const { tabId, key } = await running(h);
      await h.agent.hello(tabId, { frameId: 0, documentId: 'doc-1', hasForm: false, posting: true, applicationKey: key });
      expect(h.results, reason).toEqual([{ id: ID(1), body: { state: 'needs-you', reason, aiGuesses: 0, submitPressed: false } }]);
      expect(h.windows.closedTabs).toEqual([tabId]);
    }
  });

  it('never fills another posting’s page, nor a page that names no posting (a closed one)', async () => {
    const h = harness({ tasks: [task(1), task(2)] });
    await on(h);
    const first = await running(h);
    expect(first.key).toMatch(/^greenhouse:[0-9a-f]{16}$/);
    await h.agent.hello(first.tabId, form(first.key, 'doc-1'));
    expect(h.sent).toHaveLength(1);
    await h.agent.hello(first.tabId, form('greenhouse:00000000000000ff', 'doc-2'));
    expect(h.sent).toHaveLength(1);
    expect(h.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'other', aiGuesses: 0, submitPressed: false } }]);
    h.timers.advance(1_000);
    await h.agent.tick();
    const second = await running(h);
    // The platform's board, or its "not found": an address on its host that names no posting.
    await h.agent.hello(second.tabId, { frameId: 0, documentId: 'doc-3', hasForm: false });
    expect(h.sent).toHaveLength(1);
    expect(h.results.at(-1)).toEqual({ id: ID(2), body: { state: 'failed', reason: 'posting_closed', aiGuesses: 0, submitPressed: false } });
  });

  it('a page of the job\u2019s platform that names no posting after the entry is the person\u2019s sign-in (v3 Phase 6/7b, C1)', async () => {
    const h = harness({ tasks: [task(1)] });
    await on(h);
    const { tabId, key } = await running(h);
    await h.agent.hello(tabId, { frameId: 0, documentId: 'doc-1', hasForm: false, posting: true, applicationKey: key,
      platform: 'greenhouse' });
    expect(h.sent.map((each) => each.message.type)).toEqual(['agent/enter']);
    // A single-page application's route to its sign-in (Workday's /login), on the job's own platform.
    await h.agent.hello(tabId, { frameId: 0, documentId: 'doc-1', hasForm: false, platform: 'greenhouse' });
    expect(h.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'sign_in', aiGuesses: 0, submitPressed: false } }]);
  });

  it('a page that names no posting before any entry is a closed posting; on another platform after it, the person’s',
    async () => {
      // Round 3 of the v3 Phase 6/7b review (X8): after the entry, another platform's page is no closed posting of this
      // job's, nor its sign-in: a page the job did not lead to.
      for (const [platform, state, reason] of [['greenhouse', 'failed', 'posting_closed'], ['lever', 'needs-you', 'other']] as const) {
        const h = harness({ tasks: [task(1)] });
        await on(h);
        const { tabId, key } = await running(h);
        if (platform === 'lever') {
          await h.agent.hello(tabId, { frameId: 0, documentId: 'doc-1', hasForm: false, posting: true, applicationKey: key,
            platform: 'greenhouse' });
        }
        await h.agent.hello(tabId, { frameId: 0, documentId: 'doc-2', hasForm: false, platform });
        expect(h.results, platform).toEqual([{ id: ID(1), body: { state, reason, aiGuesses: 0, submitPressed: false } }]);
      }
    });

  it('a tab whose address names no posting and whose page never said hello is closed; one still at the posting never loaded (M5)',
    async () => {
      // S3: a page of the platform's host that shows no posting says no hello, so its address alone says it is closed.
      // The audit of 2026-11-06 (M5): a tab still at the task's own address with no hello is a page that never loaded
      // (offline, the site down), never a closed posting; nor is one whose address is not known.
      const POSTING: AtsPage = { page: 'posting', platform: 'greenhouse' };
      for (const [page, reason] of [[BOARD, 'posting_closed'], [POSTING, 'page_error'], [null, 'page_error']] as const) {
        const h = harness({ tasks: [task(1)], atsPage: page });
        await on(h);
        await running(h);
        h.clock.now += AGENT_FORM_WAIT_MS;
        await h.agent.tick();
        expect(h.results, JSON.stringify(page)).toEqual([{ id: ID(1), body: { state: 'failed', reason, aiGuesses: 0, submitPressed: false } }]);
      }
    });

  it('counts the job begun only once an entry answered pressed, or a form showed (round 2, K4)', async () => {
    const h = harness({ tasks: [task(1)] });
    h.entry.answer = { outcome: 'not-offered' };
    await on(h);
    const { tabId, key } = await running(h);
    await h.agent.hello(tabId, { frameId: 0, documentId: 'doc-1', hasForm: false, posting: true, applicationKey: key,
      platform: 'greenhouse' });
    // A closed Workable posting that routes to its board in place: never the person's sign-in.
    await h.agent.hello(tabId, { frameId: 0, documentId: 'doc-1', hasForm: false, platform: 'greenhouse' });
    expect(h.results).toEqual([{ id: ID(1), body: { state: 'failed', reason: 'posting_closed', aiGuesses: 0, submitPressed: false } }]);
  });

  it('answers at the tab\u2019s load a page of an ATS host that names no posting and says no hello (round 2, K3, E8)', async () => {
    // Nothing begun: a closed posting once the load settles, not after the form's wait.
    const closed = harness({ tasks: [task(1)], atsPage: BOARD });
    await on(closed);
    const first = await running(closed);
    await settledLoad(closed, first.tabId, BOARD);
    expect(closed.results).toEqual([{ id: ID(1), body: { state: 'failed', reason: 'posting_closed', aiGuesses: 0, submitPressed: false } }]);
    // The entry pressed, then a full load of the platform's sign-in that names no job (Workday's /login): the person's.
    const begun = harness({ tasks: [task(1)], atsPage: BOARD });
    await on(begun);
    const second = await running(begun);
    await begun.agent.hello(second.tabId, { frameId: 0, documentId: 'doc-1', hasForm: false, posting: true,
      applicationKey: second.key, platform: 'greenhouse' });
    await settledLoad(begun, second.tabId, BOARD);
    expect(begun.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'sign_in', aiGuesses: 0, submitPressed: false } }]);
    // A posting page loading is the hellos' to answer.
    const posting = harness({ tasks: [task(1)], atsPage: { page: 'posting', platform: 'greenhouse' } });
    await on(posting);
    const third = await running(posting);
    await posting.agent.loaded(third.tabId, () => ({ page: 'posting', platform: 'greenhouse' }));
    expect(posting.results).toEqual([]);
  });

  describe('round 3 of the v3 Phase 6/7b review (X8)', () => {
    it('reads no other tab\u2019s load, not even its address', async () => {
      const h = harness({ tasks: [task(1)], atsPage: BOARD });
      await on(h);
      const { tabId } = await running(h);
      let asked = 0;
      const before = h.timers.pending;
      await h.agent.loaded(tabId + 1, () => {
        asked += 1;
        return BOARD;
      });
      expect([asked, h.ats.reads, h.timers.pending]).toEqual([0, 0, before]);
      expect(h.results).toEqual([]);
    });

    it('looks at the address again once the load settles: a board whose script goes on to the posting is no closed one',
      async () => {
        const h = harness({ tasks: [task(1)], atsPage: { page: 'posting', platform: 'greenhouse' } });
        await on(h);
        const { tabId } = await running(h);
        // The load reports the board; by the settle the page's script has gone on to the posting.
        await settledLoad(h, tabId, BOARD);
        expect(h.ats.reads).toBe(1);
        expect(h.results).toEqual([]);
      });

    it('answers a page of another platform, or one not known, after the entry as the person\u2019s, never a sign-in',
      async () => {
        // A load on another platform's host: a redirect the job did not lead to.
        const elsewhere = harness({ tasks: [task(1)], atsPage: { page: 'other', platform: 'lever' } });
        await on(elsewhere);
        const first = await running(elsewhere);
        await elsewhere.agent.hello(first.tabId, { frameId: 0, documentId: 'doc-1', hasForm: false, posting: true,
          applicationKey: first.key, platform: 'greenhouse' });
        await settledLoad(elsewhere, first.tabId, { page: 'other', platform: 'lever' });
        expect(elsewhere.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'other', aiGuesses: 0, submitPressed: false } }]);
        // A hello that names no posting from a frame whose platform is not known.
        const unknown = harness({ tasks: [task(1)] });
        await on(unknown);
        const second = await running(unknown);
        await unknown.agent.hello(second.tabId, { frameId: 0, documentId: 'doc-1', hasForm: false, posting: true,
          applicationKey: second.key, platform: 'greenhouse' });
        await unknown.agent.hello(second.tabId, { frameId: 0, documentId: 'doc-1', hasForm: false });
        expect(unknown.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'other', aiGuesses: 0, submitPressed: false } }]);
      });

    it('counts the job begun from the frame\u2019s note of its press when the press takes the document away first', async () => {
      const h = harness({ tasks: [task(1)], atsPage: BOARD });
      h.entry.answer = 'gone';
      await on(h);
      const { tabId, key } = await running(h);
      // The worker asks doc-1 to enter; the frame's note of its press comes, and the answer never does.
      const hello = h.agent.hello(tabId, { frameId: 0, documentId: 'doc-1', hasForm: false, posting: true, applicationKey: key,
        platform: 'greenhouse' });
      const noted = h.agent.entered(tabId, 'doc-1');
      // A note from a document the agent never asked to enter, or another tab, counts for nothing.
      await h.agent.entered(tabId, 'doc-9');
      await h.agent.entered(tabId + 1, 'doc-1');
      await Promise.all([hello, noted]);
      expect(((await h.local.get(AGENT_RUN_KEY)) as { pressedEntryAt?: number | null }).pressedEntryAt).toBe(h.clock.now);
      // The page the press led to, the platform's own sign-in that names no job: the person's sign-in.
      await settledLoad(h, tabId, BOARD);
      expect(h.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'sign_in', aiGuesses: 0, submitPressed: false } }]);
    });

    it('takes no note before the agent asked the document to enter', async () => {
      const h = harness({ tasks: [task(1)], atsPage: BOARD });
      await on(h);
      const { tabId } = await running(h);
      await h.agent.entered(tabId, 'doc-1');
      expect(((await h.local.get(AGENT_RUN_KEY)) as { pressedEntryAt?: number | null }).pressedEntryAt ?? null).toBeNull();
      await settledLoad(h, tabId, BOARD);
      expect(h.results).toEqual([{ id: ID(1), body: { state: 'failed', reason: 'posting_closed', aiGuesses: 0, submitPressed: false } }]);
    });
  });

  it('answers the person’s sign-in at the form’s wait when the entry was pressed and the tab sits on a page of the host that names no posting (E8)', async () => {
    const h = harness({ tasks: [task(1)], atsPage: { page: 'posting', platform: 'greenhouse' } });
    await on(h);
    const { tabId, key } = await running(h);
    await h.agent.hello(tabId, { frameId: 0, documentId: 'doc-1', hasForm: false, posting: true, applicationKey: key });
    h.ats.page = BOARD;
    h.clock.now += AGENT_FORM_WAIT_MS;
    await h.agent.tick();
    expect(h.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'sign_in', aiGuesses: 0, submitPressed: false } }]);
    // M5: still at the posting after the press, with no form: the person's to look at, never a closed posting.
    const still = harness({ tasks: [task(1)], atsPage: { page: 'posting', platform: 'greenhouse' } });
    await on(still);
    const second = await running(still);
    await still.agent.hello(second.tabId, { frameId: 0, documentId: 'doc-1', hasForm: false, posting: true,
      applicationKey: second.key });
    still.clock.now += AGENT_FORM_WAIT_MS;
    await still.agent.tick();
    expect(still.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'other', aiGuesses: 0, submitPressed: false } }]);
  });

  it('a page that said hello but never showed a form is a closed posting; one that never loaded, a page error', async () => {
    const h = harness({ tasks: [task(1), task(2)] });
    await on(h);
    const { tabId, key } = await running(h);
    h.entry.answer = { outcome: 'not-offered' };
    await h.agent.hello(tabId, { frameId: 0, documentId: 'doc-1', hasForm: false, applicationKey: key });
    h.clock.now += AGENT_FORM_WAIT_MS;
    await h.agent.tick();
    expect(h.results).toEqual([{ id: ID(1), body: { state: 'failed', reason: 'posting_closed', aiGuesses: 0, submitPressed: false } }]);
    h.timers.advance(1_000);
    await h.agent.tick();
    h.clock.now += AGENT_FORM_WAIT_MS;
    await h.agent.tick();
    expect(h.results.at(-1)).toEqual({ id: ID(2), body: { state: 'failed', reason: 'page_error', aiGuesses: 0, submitPressed: false } });
  });

  it('takes another posting’s sign as not the task’s: the job is the person’s, and the sign recorded the normal way', async () => {
    const h = harness({ tasks: [task(1)] });
    await on(h);
    const { tabId, key } = await running(h);
    await h.agent.hello(tabId, form(key, 'doc-1'));
    expect(await h.agent.submitted(tabId, 'greenhouse:00000000000000ff')).toBe('not-ours');
    expect(h.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'other', aiGuesses: 0, submitPressed: false } }]);
    expect(h.windows.closedTabs).toEqual([tabId]);
  });

  it('starts no form document after the job’s Submit: it awaits the confirmation, then leaves the job for the person', async () => {
    const h = harness({ tasks: [task(1), task(2)] });
    await on(h);
    const first = await running(h);
    await h.agent.hello(first.tabId, form(first.key, 'doc-1'));
    // Submit mode Auto armed the job's Submit (submit/armed in its tab).
    await h.agent.pressed(first.tabId, 'greenhouse:00000000000000ff', 'doc-1');
    expect((await runRecord(h))!.pressedAt).toBeNull();
    expect(await h.agent.task(first.tabId, first.key, 'doc-2')).toMatchObject({ submitHeld: false });
    await h.agent.pressed(first.tabId, first.key, 'doc-1');
    // Submit stays Auto in the document it was pressed in (its one retry), Manual in any other (a run the page's load
    // resumes there by itself presses nothing).
    expect(await h.agent.task(first.tabId, first.key, 'doc-1')).toMatchObject({ submitHeld: false });
    expect(await h.agent.task(first.tabId, first.key, 'doc-2')).toMatchObject({ submitHeld: true });
    expect(await h.agent.task(first.tabId, first.key, undefined)).toMatchObject({ submitHeld: true });
    // The form shows again in a new document (the page reloaded): never filled again.
    await h.agent.hello(first.tabId, form(first.key, 'doc-2'));
    expect(h.sent.filter((sent) => sent.message.type === 'run/start')).toHaveLength(1);
    expect((await runRecord(h))!.heldAt).not.toBeNull();
    h.clock.now += AGENT_CONFIRM_MS - 1;
    await h.agent.tick();
    expect(h.results).toEqual([]);
    h.clock.now += 1;
    await h.agent.tick();
    expect(h.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'other', aiGuesses: 0, submitPressed: true } }]);
    // A report saying the Submit was pressed counts too, and after the one retry the job failed.
    h.timers.advance(1_000);
    await h.agent.tick();
    const second = await running(h);
    await h.agent.hello(second.tabId, form(second.key, 'doc-1'));
    h.reports.set(second.tabId, [report({ notices: notices('submit-errors') })]);
    await h.agent.reported(second.tabId);
    h.reports.set(second.tabId, [report({ runId: 'run-2', updatedAt: 2, ...pressedSubmit })]);
    await h.agent.reported(second.tabId);
    expect((await runRecord(h))!.pressedAt).not.toBeNull();
    await h.agent.hello(second.tabId, form(second.key, 'doc-2'));
    expect(h.sent.filter((sent) => sent.tabId === second.tabId && sent.message.type === 'run/start')).toHaveLength(2);
    h.clock.now += AGENT_CONFIRM_MS;
    await h.agent.tick();
    expect(h.results.at(-1)).toEqual({ id: ID(2), body: { state: 'failed', reason: 'validation_error', aiGuesses: 0, submitPressed: true } });
  });

  it('starts at most AGENT_MAX_STARTS runs a job: a form that keeps loading again is the person’s', async () => {
    const h = harness({ tasks: [task(1)] });
    await on(h);
    const { tabId, key } = await running(h);
    for (let n = 1; n <= AGENT_MAX_STARTS; n += 1) await h.agent.hello(tabId, form(key, `doc-${n}`));
    expect(h.sent.filter((sent) => sent.message.type === 'run/start')).toHaveLength(AGENT_MAX_STARTS);
    expect(h.results).toEqual([]);
    await h.agent.hello(tabId, form(key, 'doc-last'));
    expect(h.sent.filter((sent) => sent.message.type === 'run/start')).toHaveLength(AGENT_MAX_STARTS);
    expect(h.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'other', aiGuesses: 0, submitPressed: false } }]);
  });

  it('leaves a job for the person on a CAPTCHA, a sign-in, an empty required field; skips a no-AI posting', async () => {
    const cases: Array<[Partial<FrameReport>, string, string]> = [
      [{ status: 'handoff', pauseReason: 'captcha' }, 'needs-you', 'captcha'],
      [{ status: 'auth-needed', notices: notices('auth') }, 'needs-you', 'sign_in'],
      [{ notices: notices('submit-held-required') }, 'needs-you', 'required_field_empty'],
      [{ notices: notices('submit-held-no-ai') }, 'skipped', 'posting_forbids_ai'],
    ];
    for (const [shape, state, reason] of cases) {
      const h = harness({ tasks: [task(1)] });
      await on(h);
      const { tabId } = await running(h);
      h.reports.set(tabId, [report(shape)]);
      await h.agent.reported(tabId);
      expect(h.results).toEqual([{ id: ID(1), body: { state, reason, aiGuesses: 0, submitPressed: false } }]);
      expect(h.windows.closedTabs).toEqual([tabId]);
    }
  });

  it('retries a refused Submit once (its run’s reports no longer count), then fails it; a refused retry fails at once', async () => {
    const h = harness({ tasks: [task(1), task(2)] });
    await on(h);
    const { tabId } = await running(h);
    h.reports.set(tabId, [report({ runId: 'run-1', notices: notices('submit-errors') })]);
    await h.agent.reported(tabId);
    expect(h.sent).toEqual([{ tabId, message: { v: 1, type: 'run/start', dryRun: false, agent: true, retry: true } }]);
    // The retried run's last report again: nothing yet.
    await h.agent.reported(tabId);
    expect(h.results).toEqual([]);
    h.reports.set(tabId, [report({ runId: 'run-2', notices: notices('submit-errors'), updatedAt: 2 })]);
    await h.agent.reported(tabId);
    expect(h.results).toEqual([{ id: ID(1), body: { state: 'failed', reason: 'validation_error', aiGuesses: 0, submitPressed: false } }]);
    // The frame refuses the retry (its run started elsewhere, the page gone): failed now, not at the timeout.
    h.timers.advance(1_000);
    await h.agent.tick();
    const second = await running(h);
    h.start.answer = { ok: false, error: 'expired' };
    h.reports.set(second.tabId, [report({ runId: 'run-3', notices: notices('submit-errors') })]);
    await h.agent.reported(second.tabId);
    expect(h.results.at(-1)).toEqual({ id: ID(2), body: { state: 'failed', reason: 'validation_error', aiGuesses: 0, submitPressed: false } });
  });

  it('settles a rest nothing decides after AGENT_SETTLE_MS, and a sign-in after AGENT_SIGN_IN_WAIT_MS', async () => {
    const h = harness({ tasks: [task(1), task(2)] });
    await on(h);
    const { tabId } = await running(h);
    h.reports.set(tabId, [report()]);
    await h.agent.reported(tabId);
    h.clock.now += AGENT_SETTLE_MS - 1;
    await h.agent.reported(tabId);
    expect(h.results).toEqual([]);
    h.clock.now += 1;
    await h.agent.reported(tabId);
    expect(h.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'other', aiGuesses: 0, submitPressed: false } }]);
    h.timers.advance(1_000);
    await h.agent.tick();
    const second = await running(h);
    await h.agent.hello(second.tabId, form(second.key, 'doc-1'));
    h.reports.set(second.tabId, [report({ status: 'auth-needed', notices: notices('sign-in-auto') })]);
    await h.agent.reported(second.tabId);
    h.clock.now += AGENT_SIGN_IN_WAIT_MS;
    await h.agent.tick();
    expect(h.results.at(-1)).toEqual({ id: ID(2), body: { state: 'needs-you', reason: 'sign_in', aiGuesses: 0, submitPressed: false } });
  });

  it('keeps a job whose run rests re-reading its step past AGENT_SETTLE_MS, and settles it once those re-reads end '
    + '(2026-12-10, wave 2, workday FX6)', async () => {
    const h = harness({ tasks: [task(1)] });
    await on(h);
    const { tabId, key } = await running(h);
    await h.agent.hello(tabId, form(key, 'doc-1'));
    // Workday's page still busy after the run's Next: the run rests and reads the step again at its quiet moments.
    h.reports.set(tabId, [report({ status: 'wait-transition', resting: true, rechecking: true, updatedAt: 2 })]);
    await h.agent.reported(tabId);
    h.clock.now += AGENT_SETTLE_MS * 4;
    await h.agent.reported(tabId);
    await h.agent.tick();
    expect(h.results).toEqual([]);
    // It pressed Next, and fills the next step: still the agent's job.
    h.reports.set(tabId, [report({ status: 'fill-step', updatedAt: 3 })]);
    await h.agent.reported(tabId);
    expect(h.results).toEqual([]);
    // At rest again, its re-reads over: the person's after AGENT_SETTLE_MS, as any rest nothing decides.
    h.reports.set(tabId, [report({ status: 'wait-transition', resting: true, updatedAt: 4 })]);
    await h.agent.reported(tabId);
    h.clock.now += AGENT_SETTLE_MS;
    await h.agent.reported(tabId);
    expect(h.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'other', aiGuesses: 0, submitPressed: false } }]);
  });

  it('finds its job again after a worker restart, and never opens it twice', async () => {
    const local = memoryArea();
    const session = memoryArea();
    const queue = queueOf([task(1)]);
    const first = harness({ local, session, queue });
    await on(first);
    const { tabId } = await running(first);
    // A new worker over the same storage and TailorIT: it watches the same tab and asks TailorIT for nothing new.
    const calls = queue.next.calls;
    const again = harness({ local, session, queue });
    again.windows.tabs.add(tabId);
    await again.agent.start();
    expect(again.windows.opened).toEqual([]);
    expect(queue.next.calls).toBe(calls);
    expect(await again.agent.ownsTab(tabId)).toBe(true);
    // Its tab gone meanwhile (closed by the person): the job is the person's, never opened again, nothing closed.
    const later = harness({ local, session, queue });
    await later.agent.start();
    expect(later.windows.opened).toEqual([]);
    expect(later.windows.closedTabs).toEqual([]);
    expect(later.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'cancelled', aiGuesses: 0, submitPressed: false } }]);
  });

  it('leaves a job of another browser session for the person: a tab with its old id is never the agent’s, nor closed', async () => {
    const local = memoryArea();
    const queue = queueOf([task(1), task(2)]);
    const first = harness({ local, queue });
    await on(first);
    const { tabId } = await running(first);
    expect((await runRecord(first))!.session).toMatch(/^session-nonce-\d+$/);
    // The browser restarted: storage.session is empty, and Chrome gave the same tab id to one of the person's tabs.
    const fresh = harness({ local, session: memoryArea(), queue, firstWindow: 50 });
    fresh.windows.tabs.add(tabId);
    expect(await fresh.agent.ownsTab(tabId)).toBe(false);
    expect(await fresh.agent.task(tabId, (await runRecord(first))!.applicationKey)).toBeNull();
    await fresh.agent.hello(tabId, form((await runRecord(first))!.applicationKey, 'doc-1'));
    expect(fresh.sent).toEqual([]);
    expect(fresh.assigned).toEqual([]);
    await fresh.agent.start();
    expect(fresh.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'cancelled', aiGuesses: 0, submitPressed: false } }]);
    // Nothing closed, nothing released: that tab is the person's.
    expect(fresh.windows.closedTabs).toEqual([]);
    expect(fresh.released).toEqual([]);
    expect(fresh.windows.tabs.has(tabId)).toBe(true);
    // The next job opens in this session's own window.
    fresh.timers.advance(1_000);
    await fresh.agent.tick();
    expect(await runRecord(fresh)).toMatchObject({ id: ID(2), tabId: 151 });
    expect(await fresh.agent.ownsTab(151)).toBe(true);
  });

  // jr7 INT-7 round 3 (the review's B-2 rule on adopt, the background fixer's open item). Undo proof: adopt's
  // `run.pressedAt !== null ? 'timed_out' : 'cancelled'` back to 'cancelled' and this fails.
  it('a job of another browser session whose Submit was pressed is timed_out (it may have been sent), never cancelled', async () => {
    const local = memoryArea();
    const queue = queueOf([task(1), task(2)]);
    const first = harness({ local, queue });
    await on(first);
    const { tabId, key } = await running(first);
    await first.agent.hello(tabId, form(key, 'doc-1'));
    await first.agent.pressed(tabId, key, 'doc-1');
    expect((await runRecord(first))!.pressedAt).not.toBeNull();
    // The browser restarted: storage.session is empty; the run is adopted as another session's.
    const fresh = harness({ local, session: memoryArea(), queue, firstWindow: 50 });
    await fresh.agent.start();
    expect(fresh.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'timed_out', aiGuesses: 0, submitPressed: true } }]);
    expect(fresh.windows.closedTabs).toEqual([]);
  });

  it('opens a job claimed but never opened from the row TailorIT gives back, and drops one TailorIT no longer runs', async () => {
    const now = Date.UTC(2026, 10, 2, 12);
    const keyOf = (url: string) => applicationOf(new URL(agentApplicationUrl(url)!))!.applicationKey;
    // The worker stopped between its claim and opening the window: the record holds no tab.
    const unopened = (n: number, applicationKey: string) => ({ id: ID(n), applicationKey, jobId: 100 + n, resumeId: null,
      company: 'Northwind', title: `Engineer ${n}`, session: null, windowId: null, tabId: null, claimedAt: now,
      openedAt: null, heardAt: null, formAt: null, progressAt: now, lastReportAt: null, starts: 0, started: [], entered: [],
      pressedAt: null, pressedDoc: null, heldAt: null, retried: false, staleRunId: null, guesses: {}, waiting: null,
      result: null });
    const claimed = (n: number) => {
      const queue = queueOf([task(n)]);
      Object.assign(queue.rows[0]!, { state: 'running', claimedBy: queue.token });
      return queue;
    };
    const withRecord = async (record: object) => {
      const local = memoryArea();
      await local.set({ [AGENT_SWITCH_KEY]: { on: true, confirmed: true }, [AGENT_RUN_KEY]: record });
      return local;
    };
    // TailorIT gives its row back: opened, once.
    const h = harness({ local: await withRecord(unopened(1, keyOf(task(1).url))), queue: claimed(1) });
    await h.agent.start();
    expect(h.windows.opened).toEqual([task(1).url]);
    // A record whose key is not the row's address's: never opened (failed, unsupported_site).
    const wrong = harness({ local: await withRecord(unopened(2, 'greenhouse:0000000000000000')), queue: claimed(2) });
    await wrong.agent.start();
    expect(wrong.windows.opened).toEqual([]);
    expect(wrong.results).toEqual([{ id: ID(2), body: { state: 'failed', reason: 'unsupported_site', aiGuesses: 0, submitPressed: false } }]);
    // A row TailorIT no longer runs for this browser: the record goes, nothing opened, nothing told.
    const gone = harness({ local: await withRecord(unopened(3, keyOf(task(3).url))), queue: queueOf() });
    await gone.agent.start();
    expect(gone.windows.opened).toEqual([]);
    expect(gone.results).toEqual([]);
    expect(await gone.local.get(AGENT_RUN_KEY)).toBeUndefined();
  });

  it('backs off an empty queue and a failure: a minute, then five', async () => {
    const h = harness();
    await on(h);
    expect(h.queue.next.calls).toBe(1);
    h.clock.now += AGENT_BACKOFF_MS[0] - 1;
    await h.agent.tick();
    expect(h.queue.next.calls).toBe(1);
    h.clock.now += 1;
    await h.agent.tick();
    expect(h.queue.next.calls).toBe(2);
    h.clock.now += AGENT_BACKOFF_MS[0];
    await h.agent.tick();
    expect(h.queue.next.calls).toBe(2);
    h.clock.now += AGENT_BACKOFF_MS[1] - AGENT_BACKOFF_MS[0];
    h.queue.next.fail = true;
    await h.agent.tick();
    expect(h.queue.next.calls).toBe(3);
    h.clock.now += AGENT_BACKOFF_MS[0];
    await h.agent.tick();
    expect(h.queue.next.calls).toBe(3);
  });

  it('takes no job while no window of the person’s is open, and says so', async () => {
    const h = harness({ tasks: [task(1)] });
    h.windows.othersOpen = false;
    await on(h);
    expect(h.queue.next.calls).toBe(0);
    expect(await h.agent.status()).toMatchObject({ phase: 'blocked', blocked: 'no-window' });
    h.windows.othersOpen = true;
    await h.agent.tick();
    expect(h.windows.opened).toEqual([task(1).url]);
  });

  it('keeps a submitted result for every refusal but 404 and 400, and sends it again', async () => {
    const kept: Array<ServerResult<null>> = [
      { ok: false, failure: 'unreachable' },
      { ok: false, failure: 'unauthorized', status: 401 },
      { ok: false, failure: 'forbidden', status: 403 },
      { ok: false, failure: 'conflict', status: 409 },
      { ok: false, failure: 'server-error', status: 500 },
    ];
    for (const failing of kept) {
      const h = harness({ tasks: [task(1)] });
      await on(h);
      const { tabId, key } = await running(h);
      h.queue.failing = failing;
      expect(await h.agent.submitted(tabId, key), JSON.stringify(failing)).toBe('not-recorded');
      expect(await runRecord(h)).toMatchObject({ result: { state: 'submitted' } });
      expect(await h.agent.status()).toMatchObject({ pending: true, phase: 'waiting' });
      h.queue.failing = null;
      await h.agent.tick();
      expect(h.results.map((sent) => sent.body.state)).toEqual(['submitted', 'submitted']);
      expect(h.queue.rows[0]!.state).toBe('submitted');
      expect(await runRecord(h)).toBeUndefined();
      expect(await h.agent.status()).toMatchObject({ pending: false, doneToday: 1 });
    }
    const dropped: Array<ServerResult<null>> = [{ ok: false, failure: 'not-found', status: 404 },
      { ok: false, failure: 'bad-request', status: 400 }];
    for (const failing of dropped) {
      const h = harness({ tasks: [task(1)] });
      await on(h);
      const { tabId, key } = await running(h);
      h.queue.failing = failing;
      expect(await h.agent.submitted(tabId, key)).toBe('not-recorded');
      expect(await runRecord(h)).toBeUndefined();
    }
  });

  it('keeps any other result for TailorIT’s failure, and drops one TailorIT refused for good', async () => {
    const h = harness({ tasks: [task(1), task(2)] });
    await on(h);
    const first = await running(h);
    h.queue.failing = { ok: false, failure: 'unreachable' };
    h.reports.set(first.tabId, [report({ status: 'handoff', pauseReason: 'captcha' })]);
    await h.agent.reported(first.tabId);
    expect(await runRecord(h)).toMatchObject({ result: { state: 'needs-you', reason: 'captcha' } });
    h.queue.failing = null;
    await h.agent.tick();
    expect(h.queue.rows[0]).toMatchObject({ state: 'needs-you', reason: 'captcha' });
    h.timers.advance(1_000);
    await h.agent.tick();
    const second = await running(h);
    // TailorIT ended the row meanwhile (the person took it out of the queue): its 409 drops the result.
    Object.assign(h.queue.rows[1]!, { state: 'skipped', reason: 'other' });
    h.reports.set(second.tabId, [report({ status: 'handoff', pauseReason: 'captcha' })]);
    await h.agent.reported(second.tabId);
    expect(await runRecord(h)).toBeUndefined();
    expect(await h.agent.status()).toMatchObject({ pending: false });
  });

  it('stops: Stop and the switch off leave the job for the person; a result untold keeps the alarm', async () => {
    const h = harness({ tasks: [task(1), task(2)] });
    await on(h);
    const first = await running(h);
    const stopped = await h.agent.stop();
    expect(stopped.ok && stopped.data).toMatchObject({ on: false, phase: 'off', pending: false });
    expect(h.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'cancelled', aiGuesses: 0, submitPressed: false } }]);
    expect(h.windows.closedTabs).toEqual([first.tabId]);
    expect(h.alarms.log.at(-1)).toBe('stop');
    // Off: a tick takes nothing.
    await h.agent.tick();
    expect(h.queue.next.calls).toBe(1);
    await on(h);
    const second = await running(h);
    // TailorIT down when the person stops: the result waits, and the alarm stays to tell it.
    h.queue.failing = { ok: false, failure: 'unreachable' };
    const off = await h.agent.set(false, false);
    expect(off.ok && off.data).toMatchObject({ on: false, phase: 'off', pending: true });
    expect(h.alarms.log.at(-1)).toBe('start');
    h.queue.failing = null;
    await h.agent.tick();
    expect(h.queue.rows[1]).toMatchObject({ state: 'needs-you', reason: 'cancelled' });
    expect(await h.agent.status()).toMatchObject({ pending: false });
    expect(h.alarms.log.at(-1)).toBe('stop');
    expect(h.windows.closedTabs).toEqual([first.tabId, second.tabId]);
  });

  it('the person closing its tab leaves the job for them, and nothing is closed', async () => {
    const h = harness({ tasks: [task(1)] });
    await on(h);
    const { tabId } = await running(h);
    h.windows.tabs.delete(tabId);
    await h.agent.tabRemoved(tabId);
    expect(h.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'cancelled', aiGuesses: 0, submitPressed: false } }]);
    expect(h.windows.closedTabs).toEqual([]);
    expect(h.released).toEqual([]);
  });

  it('finishes and closes the running job when it is blocked: a disclosure to acknowledge, no agent:run', async () => {
    for (const block of ['disclosure', 'no-scope'] as const) {
      const h = harness({ tasks: [task(1)] });
      await on(h);
      const { tabId, key } = await running(h);
      if (block === 'disclosure') h.disclosed.value = false;
      else h.scopes.value = ['tracker:write'];
      // Blocked: the tab is no longer the agent's, its frames get no task, no run is started.
      expect(await h.agent.ownsTab(tabId)).toBe(false);
      expect(await h.agent.task(tabId, key)).toBeNull();
      await h.agent.hello(tabId, form(key, 'doc-1'));
      expect(h.sent).toEqual([]);
      await h.agent.tick();
      expect(h.windows.closedTabs, block).toEqual([tabId]);
      expect(h.released, block).toEqual([tabId]);
      if (block === 'disclosure') {
        expect(h.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'cancelled', aiGuesses: 0, submitPressed: false } }]);
      } else {
        // Without agent:run the result waits to be told.
        expect(h.results).toEqual([]);
        expect(await h.agent.status()).toMatchObject({ pending: true });
      }
    }
  });

  it('a changed connection turns Run auto-apply off, its confirmation asked again, and closes the job to tell later', async () => {
    const h = harness({ tasks: [task(1)] });
    await on(h);
    const { tabId } = await running(h);
    h.scopes.value = null;
    await h.agent.tokenChanged();
    expect(h.windows.closedTabs).toEqual([tabId]);
    expect(await h.agent.status()).toMatchObject({ on: false, confirmed: false, phase: 'off', pending: true });
    expect(h.alarms.log.at(-1)).toBe('start');
    // Connected again (a new connection; the old one gone): told then, and on only with the confirmation again.
    h.queue.live.delete('tok-1');
    h.queue.token = 'tok-2';
    h.queue.live.add('tok-2');
    h.scopes.value = ['agent:run'];
    await h.agent.tick();
    expect(h.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'cancelled', aiGuesses: 0, submitPressed: false } }]);
    expect(h.queue.rows[0]).toMatchObject({ state: 'needs-you', reason: 'cancelled' });
    expect((await h.agent.set(true, false) as { data: { on: boolean } }).data.on).toBe(false);
    expect((await h.agent.set(true, true) as { data: { on: boolean } }).data.on).toBe(true);
  });

  it('a job past its time, or with no progress, is finished; a run at work in a hidden window is progress', async () => {
    const h = harness({ tasks: [task(1), task(2)] });
    await on(h);
    const first = await running(h);
    await h.agent.hello(first.tabId, form(first.key, 'doc-1'));
    // Done, its confirmation never come, nothing new for AGENT_JOB_TIMEOUT_MS: timed out.
    h.reports.set(first.tabId, [report({ status: 'done', updatedAt: 5 })]);
    await h.agent.reported(first.tabId);
    h.clock.now += AGENT_JOB_TIMEOUT_MS;
    await h.agent.tick();
    expect(h.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'timed_out', aiGuesses: 0, submitPressed: false } }]);
    h.timers.advance(1_000);
    await h.agent.tick();
    const second = await running(h);
    await h.agent.hello(second.tabId, form(second.key, 'doc-1'));
    // Filling, its AI answers awaited (the report unchanged): progress, past AGENT_JOB_TIMEOUT_MS between two looks.
    h.reports.set(second.tabId, [report({ status: 'fill-step', updatedAt: 7 })]);
    await h.agent.reported(second.tabId);
    h.clock.now += AGENT_JOB_TIMEOUT_MS + 60_000;
    await h.agent.tick();
    expect(h.results).toHaveLength(1);
    // Never past AGENT_JOB_MAX_MS in all.
    h.clock.now += AGENT_JOB_MAX_MS;
    await h.agent.tick();
    expect(h.results.at(-1)).toEqual({ id: ID(2), body: { state: 'needs-you', reason: 'timed_out', aiGuesses: 0, submitPressed: false } });
  });
});

describe('the audit of 2026-11-06: outages, the person closing the window, and the guards', () => {
  it('takes no job while the browser is offline, says so, and takes it once it is back (M5)', async () => {
    const h = harness({ tasks: [task(1)] });
    h.online.value = false;
    await on(h);
    expect(h.queue.next.calls).toBe(0);
    expect(h.windows.opened).toEqual([]);
    expect(await h.agent.status()).toMatchObject({ on: true, phase: 'blocked', blocked: 'offline' });
    h.online.value = true;
    await h.agent.tick();
    expect(h.windows.opened).toEqual([task(1).url]);
    expect(await h.agent.status()).toMatchObject({ phase: 'running', blocked: null });
  });

  it('pauses when Chrome opens no window: the job is left for the person, and no next job is taken (M5)', async () => {
    const h = harness({ tasks: [task(1), task(2)] });
    h.opens.value = false;
    await on(h);
    expect(h.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'cancelled', aiGuesses: 0, submitPressed: false } }]);
    const paused = await h.agent.status();
    expect(paused).toMatchObject({ on: false, confirmed: true, phase: 'off', paused: 'no-window' });
    expect(COPY.agent.line(paused)).toContain('paused because Chrome didn');
    h.timers.advance(AGENT_BACKOFF_MS[1]);
    await h.agent.tick();
    expect(h.queue.next.calls).toBe(1);
    expect(h.queue.rows[1]!.state).toBe('queued');
    // The person turns it on again (confirmed once: no question): the pause is gone, and the next job is taken.
    h.opens.value = true;
    const again = await h.agent.set(true, false);
    expect(again.ok && again.data).toMatchObject({ on: true, paused: null });
    await h.agent.tick();
    expect(h.windows.opened).toEqual([task(2).url]);
  });

  it(`pauses after ${AGENT_MAX_PAGE_ERRORS} jobs in a row whose pages never loaded, never draining the queue (M5)`, async () => {
    const h = harness({ tasks: [task(1), task(2), task(3), task(4), task(5), task(6), task(7)] });
    await on(h);
    const neverLoads = async () => {
      h.clock.now += AGENT_FORM_WAIT_MS;
      await h.agent.tick();
      h.timers.advance(1_000);
      await h.agent.tick();
    };
    // Two pages that never loaded, then a job the page decided: the count starts again.
    await neverLoads();
    await neverLoads();
    const third = await running(h);
    h.reports.set(third.tabId, [report({ status: 'handoff', pauseReason: 'captcha' })]);
    await h.agent.reported(third.tabId);
    h.timers.advance(1_000);
    await h.agent.tick();
    for (let n = 0; n < AGENT_MAX_PAGE_ERRORS; n += 1) await neverLoads();
    expect(h.results.map((each) => each.body.reason)).toEqual(['page_error', 'page_error', 'captcha', 'page_error',
      'page_error', 'page_error']);
    expect(await h.agent.status()).toMatchObject({ on: false, phase: 'off', paused: 'page-errors' });
    // The queue's last job is still queued: nothing more was opened.
    expect(h.windows.opened).toHaveLength(6);
    h.timers.advance(AGENT_BACKOFF_MS[1]);
    await h.agent.tick();
    expect(h.windows.opened).toHaveLength(6);
    expect(h.queue.rows.map((row) => row.state)).toEqual(['failed', 'failed', 'needs-you', 'failed', 'failed', 'failed',
      'queued']);
  });

  it('the person closing its window is their Stop: the agent pauses and opens no next job (m14)', async () => {
    const h = harness({ tasks: [task(1), task(2)] });
    await on(h);
    const { tabId } = await running(h);
    h.windows.tabs.delete(tabId);
    await h.agent.tabRemoved(tabId);
    expect(h.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'cancelled', aiGuesses: 0, submitPressed: false } }]);
    const paused = await h.agent.status();
    expect(paused).toMatchObject({ on: false, confirmed: true, phase: 'off', paused: 'window-closed' });
    expect(COPY.agent.line(paused)).toContain('paused because you closed its window; turn Run auto-apply on to go on');
    expect(h.alarms.log.at(-1)).toBe('stop');
    h.timers.advance(1_000);
    await h.agent.tick();
    expect(h.windows.opened).toEqual([task(1).url]);
    expect(h.queue.rows[1]!.state).toBe('queued');
    // A worker that slept through the close finds the tab gone at its tick: the same Stop.
    const other = harness({ tasks: [task(1), task(2)] });
    await on(other);
    const gone = await running(other);
    other.windows.tabs.delete(gone.tabId);
    await other.agent.tick();
    expect(await other.agent.status()).toMatchObject({ on: false, paused: 'window-closed' });
    other.timers.advance(1_000);
    await other.agent.tick();
    expect(other.windows.opened).toEqual([task(1).url]);
    // The person's own Stop is no pause: its reason goes.
    await on(other);
    await other.agent.stop();
    expect(await other.agent.status()).toMatchObject({ on: false, paused: null });
  });

  // jr7 FIX-background (the review's B-2; AUTO7-01's rule, as the Queue's tabRemoved). Undo proof: tabRemoved's, or the
  // tick's, `run.pressedAt !== null ? 'timed_out' : 'cancelled'` back to 'cancelled' and this fails.
  it('the person closing its tab after the job’s Submit: timed_out (it may have been sent), by tabRemoved or the tick',
    async () => {
      for (const seen of ['tabRemoved', 'tick'] as const) {
        const h = harness({ tasks: [task(1)] });
        await on(h);
        const { tabId, key } = await running(h);
        await h.agent.hello(tabId, form(key, 'doc-1'));
        await h.agent.pressed(tabId, key, 'doc-1');
        h.windows.tabs.delete(tabId);
        if (seen === 'tabRemoved') await h.agent.tabRemoved(tabId);
        else await h.agent.tick();
        expect(h.results, seen).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'timed_out', aiGuesses: 0, submitPressed: true } }]);
        expect(await h.agent.status(), seen).toMatchObject({ on: false, paused: 'window-closed' });
        expect(h.windows.closedTabs, seen).toEqual([]);
      }
      // Control: closed before any Submit, by either path, is the person's Stop (cancelled).
      for (const seen of ['tabRemoved', 'tick'] as const) {
        const h = harness({ tasks: [task(1)] });
        await on(h);
        const { tabId, key } = await running(h);
        await h.agent.hello(tabId, form(key, 'doc-1'));
        h.windows.tabs.delete(tabId);
        if (seen === 'tabRemoved') await h.agent.tabRemoved(tabId);
        else await h.agent.tick();
        expect(h.results, seen).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'cancelled', aiGuesses: 0, submitPressed: false } }]);
      }
    });

  it('another tab closing leaves the job running (the tab check)', async () => {
    const h = harness({ tasks: [task(1)] });
    await on(h);
    const { tabId } = await running(h);
    await h.agent.tabRemoved(tabId + 1);
    expect(h.results).toEqual([]);
    expect(await runRecord(h)).toMatchObject({ result: null, tabId });
    expect(await h.agent.status()).toMatchObject({ on: true, phase: 'running' });
  });

  it('a sign after the job was finished is not the agent’s: no second result (the result guard)', async () => {
    const h = harness({ tasks: [task(1)] });
    await on(h);
    const { tabId, key } = await running(h);
    h.queue.failing = { ok: false, failure: 'unreachable' };
    h.reports.set(tabId, [report({ status: 'handoff', pauseReason: 'captcha' })]);
    await h.agent.reported(tabId);
    expect(await runRecord(h)).toMatchObject({ result: { state: 'needs-you', reason: 'captcha' } });
    // The person solved it and submitted in the same tab before it closed: recorded the normal way, never the agent's.
    expect(await h.agent.submitted(tabId, key)).toBe('not-ours');
    expect(await runRecord(h)).toMatchObject({ result: { state: 'needs-you', reason: 'captcha' } });
    expect(h.results.map((each) => each.body.state)).toEqual(['needs-you']);
  });

  it('closes no tab of another browser session when the connection changes (the session check in release)', async () => {
    const local = memoryArea();
    const queue = queueOf([task(1)]);
    const first = harness({ local, queue });
    await on(first);
    const { tabId } = await running(first);
    // The browser restarted (storage.session empty) and Chrome gave the old id to a tab of the person's.
    const fresh = harness({ local, session: memoryArea(), queue });
    fresh.windows.tabs.add(tabId);
    await fresh.agent.tokenChanged();
    expect(fresh.windows.closedTabs).toEqual([]);
    expect(fresh.released).toEqual([]);
    expect(fresh.windows.tabs.has(tabId)).toBe(true);
  });

  it('starts no run in a subframe of its tab: only the top frame’s form is the job’s (the frameId check)', async () => {
    const h = harness({ tasks: [task(1)] });
    await on(h);
    const { tabId, key } = await running(h);
    await h.agent.hello(tabId, { frameId: 3, documentId: 'doc-sub', hasForm: true, applicationKey: key });
    await h.agent.hello(tabId, { frameId: 3, documentId: 'doc-sub', hasForm: false,
      applicationKey: 'greenhouse:00000000000000ff' });
    expect(h.sent).toEqual([]);
    expect(await runRecord(h)).toMatchObject({ result: null, starts: 0 });
  });

  // The behaviour review of 2026-11-06 (minor 13).
  it('after the job’s Submit, a page of the posting with no form is never entered: the confirmation is awaited', async () => {
    const h = harness({ tasks: [task(1)] });
    await on(h);
    const { tabId, key } = await running(h);
    await h.agent.hello(tabId, form(key, 'doc-1'));
    await h.agent.pressed(tabId, key, 'doc-1');
    // The posting's own page again (not the page after submitting), no form on it, in a new document.
    await h.agent.hello(tabId, { frameId: 0, documentId: 'doc-2', hasForm: false, applicationKey: key });
    expect(h.sent.filter((sent) => sent.message.type === 'agent/enter')).toEqual([]);
    expect(await runRecord(h)).toMatchObject({ result: null });
    expect((await runRecord(h))!.heldAt).not.toBeNull();
    h.clock.now += AGENT_CONFIRM_MS;
    await h.agent.tick();
    // Sent, its confirmation not seen: the person's to look at, never a page error. jr7 AUTO-7 (AUTO7-08 a): a page
    // after the job's Submit whose sign never came is timed_out (TailorIT: "It may have been sent: check the site").
    expect(h.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'timed_out', aiGuesses: 0, submitPressed: true } }]);
  });

  it('after the job’s Submit, a page that names no posting awaits the confirmation (pressedAt in noPosting)', async () => {
    const h = harness({ tasks: [task(1)], atsPage: BOARD });
    await on(h);
    const { tabId, key } = await running(h);
    await h.agent.hello(tabId, form(key, 'doc-1'));
    await h.agent.pressed(tabId, key, 'doc-1');
    // The platform's page after submitting, on its host, naming no posting: by its hello and by its load.
    await h.agent.hello(tabId, { frameId: 0, documentId: 'doc-2', hasForm: false, platform: 'greenhouse' });
    await settledLoad(h, tabId, BOARD);
    expect(h.results).toEqual([]);
    expect(await runRecord(h)).toMatchObject({ result: null });
    expect(await h.agent.submitted(tabId, key)).toBe('recorded');
    expect(h.results).toEqual([{ id: ID(1), body: { state: 'submitted', reason: null, aiGuesses: 0, submitPressed: true } }]);
  });
});

// ── snapshot build 2026-11-06 (core-x, item 3) ──
describe('the frame that claims a company wrapper’s application (core-x, item 3)', () => {
  /** The frames the agent acts in, as frames.ts agentFramesOf would answer them; and where each message went. */
  function claiming(h: Harness, frames: () => Array<{ frameId: number; documentId: string; hasForm: boolean;
    applicationKey: string }>): Array<{ frameId: number; type: string }> {
    const to: Array<{ frameId: number; type: string }> = [];
    const send = h.deps.send;
    h.deps.agentFrames = async () => frames().map((frame) => ({ ...frame, tabId: 0, origin: 'https://x', platform: null,
      isTop: frame.frameId === 0, registeredAt: 0 }));
    h.deps.send = async (tabId, message, target) => {
      to.push({ frameId: target.frameId, type: (message as { type: string }).type });
      return send(tabId, message, target);
    };
    return to;
  }

  it('acts in the claim frame, never in the wrapper, whichever hello comes first', async () => {
    const h = harness({ tasks: [task(1)] });
    await on(h);
    const { tabId, key } = await running(h);
    const claim = { frameId: 3, documentId: 'doc-frame', hasForm: false, applicationKey: key };
    let registered: Array<typeof claim> = [];
    const to = claiming(h, () => registered);
    // The claim frame's hello before the wrapper's: not one of the agent's frames yet (no wrapper registered).
    await h.agent.hello(tabId, claim);
    expect(to).toEqual([]);
    // The wrapper's hello: never an entry there; the claim frame, registered now, is entered.
    registered = [claim];
    await h.agent.hello(tabId, { frameId: 0, documentId: 'doc-wrapper', hasForm: false, applicationKey: key, wraps: true });
    expect(to).toEqual([{ frameId: 3, type: 'agent/enter' }]);
    // Its form's document gets the agent's run, in that frame.
    const form = { ...claim, documentId: 'doc-form', hasForm: true };
    registered = [form];
    await h.agent.hello(tabId, form);
    expect(to).toEqual([{ frameId: 3, type: 'agent/enter' }, { frameId: 3, type: 'run/start' }]);
    // A wrapper's hello again starts nothing more (each document once).
    await h.agent.hello(tabId, { frameId: 0, documentId: 'doc-wrapper', hasForm: false, applicationKey: key, wraps: true });
    expect(to).toHaveLength(2);
  });

  it('never acts in a subframe that is not one of its frames, nor in one at another application', async () => {
    const h = harness({ tasks: [task(1)] });
    await on(h);
    const { tabId, key } = await running(h);
    const to = claiming(h, () => [{ frameId: 3, documentId: 'doc-frame', hasForm: true, applicationKey: key }]);
    await h.agent.hello(tabId, { frameId: 4, documentId: 'doc-other', hasForm: true, applicationKey: key });
    await h.agent.hello(tabId, { frameId: 3, documentId: 'doc-old', hasForm: true, applicationKey: key });
    await h.agent.hello(tabId, { frameId: 3, documentId: 'doc-frame', hasForm: true,
      applicationKey: 'greenhouse:00000000000000ff' });
    expect(to).toEqual([]);
    expect(await runRecord(h)).toMatchObject({ result: null });
  });

  it('reads the claim frame’s report where the top frame has none, and retries the Submit there', async () => {
    const h = harness({ tasks: [task(1)] });
    await on(h);
    const { tabId, key } = await running(h);
    const to = claiming(h, () => [{ frameId: 3, documentId: 'doc-frame', hasForm: true, applicationKey: key }]);
    await h.agent.hello(tabId, { frameId: 3, documentId: 'doc-frame', hasForm: true, applicationKey: key });
    h.reports.set(tabId, [report({ frameId: 3, runId: 'run-3', notices: notices('submit-errors') })]);
    await h.agent.reported(tabId);
    expect(to.at(-1)).toEqual({ frameId: 3, type: 'run/start' });
    expect(to.filter((sent) => sent.type === 'run/start')).toHaveLength(2);
  });
  // The security fix of 2026-11-06 (S12): with no report from the top frame or a frame the agent acts in, the latest
  // subframe's report is read, but its retry goes to the top frame, never to that subframe.
  it('retries in the top frame, never in a subframe outside its frames, when only such a subframe reported', async () => {
    const h = harness({ tasks: [task(1)] });
    await on(h);
    const { tabId, key } = await running(h);
    const to = claiming(h, () => [{ frameId: 3, documentId: 'doc-frame', hasForm: true, applicationKey: key }]);
    h.reports.set(tabId, [report({ frameId: 4, runId: 'run-4', notices: notices('submit-errors') })]);
    await h.agent.reported(tabId);
    const starts = to.filter((sent) => sent.type === 'run/start');
    expect(starts).toEqual([{ frameId: 0, type: 'run/start' }]);
    expect(to.some((sent) => sent.frameId === 4)).toBe(false);
  });
});

// ── snapshot build 2026-11-06 (contract6): TailorIT's API 6 adds iCIMS and Pinpoint to AUTOFILL_AGENT_ATS ──
describe('the agent on iCIMS and Pinpoint (TailorIT’s API 6)', () => {
  // The owner's snapshots' addresses (fixtures/icims eastwestbank-*, githubinc-*, nyu-submitted; fixtures/pinpoint
  // prophetx-*): every page of one application, as TailorIT may queue it and as the walk shows it.
  const ICIMS = 'https://careers-eastwestbank.icims.com/jobs/13634/job';
  const ICIMS_PAGES = ['https://careers-eastwestbank.icims.com/jobs/13634/credit-reviewer-ii/job',
    'https://careers-eastwestbank.icims.com/jobs/13634/credit-reviewer-ii/job?in_iframe=1&mobile=false',
    'https://careers-eastwestbank.icims.com/jobs/13634/credit-reviewer-ii/login?in_iframe=1',
    'https://careers-eastwestbank.icims.com/jobs/13634/credit-reviewer-ii/candidate?from=login&eem=x&code=y&in_iframe=1',
    'https://careers-eastwestbank.icims.com/jobs/13634/credit-reviewer-ii/questions?global=1&in_iframe=1',
    'https://careers-eastwestbank.icims.com/jobs/13634/credit-reviewer-ii/eeo?in_iframe=1',
    'https://careers-eastwestbank.icims.com/jobs/13634/credit-reviewer-ii/job?mode=submit_apply&in_iframe=1'];
  const PIN = 'https://prophetexchange.pinpointhq.com/en/postings/c0dae85d-514e-490a-be0e-133196663338';
  const PIN_FORM = `${PIN}/applications/new`;
  const PIN_PAGES = [PIN, PIN_FORM, `${PIN}/applications/thanks?token=REDACTED`];

  it('accepts their tasks from any page of the application, opening the address TailorIT’s agentApplicationUrl gives',
    async () => {
      // jr7 INT-7 round 2: API 7 (7b) adds Jobvite, Workday and SmartRecruiters (INT-7's readiness verdict).
      expect(AUTOFILL_AGENT_ATS).toEqual(['greenhouse', 'lever', 'ashby', 'workable', 'icims', 'pinpoint', 'jobvite',
        'workday', 'smartrecruiters']);
      for (const [pages, opened, platform] of [[ICIMS_PAGES, ICIMS, 'icims'], [PIN_PAGES, PIN_FORM, 'pinpoint']] as const) {
        const key = applicationOf(new URL(opened))!.applicationKey;
        expect(key.startsWith(`${platform}:`)).toBe(true);
        for (const url of pages) {
          expect(agentApplicationUrl(url), url).toBe(opened);
          // Each page the walk shows is the task's own application.
          expect(applicationOf(new URL(url))?.applicationKey, url).toBe(key);
          const h = harness({ tasks: [task(1, url)] });
          await on(h);
          expect(h.windows.opened, url).toEqual([opened]);
          expect((await running(h)).key, url).toBe(key);
          expect(h.results, url).toEqual([]);
        }
      }
    });

  it('iCIMS: presses the posting’s entry, starts the run in a step’s form, and takes .iCIMS_SuccessMessage’s sign',
    async () => {
      const h = harness({ tasks: [task(1, ICIMS_PAGES[0])] });
      await on(h);
      const { tabId, key } = await running(h);
      // The posting ("Apply for this job online", the adapter's entry): agent/enter, once for its document.
      await h.agent.hello(tabId, { frameId: 0, documentId: 'doc-posting', hasForm: false, applicationKey: key, posting: true });
      expect(h.sent.map((sent) => sent.message.type)).toEqual(['agent/enter']);
      // A step after the gate: the run is started there.
      await h.agent.hello(tabId, form(key, 'doc-candidate'));
      expect(h.sent.map((sent) => sent.message.type)).toEqual(['agent/enter', 'run/start']);
      // Its Submit pressed, then the page after submitting (/job?mode=submit_apply) is a confirmation: nothing pressed.
      h.reports.set(tabId, [report({ platform: 'icims', adapter: 'icims', ...pressedSubmit })]);
      await h.agent.reported(tabId);
      await h.agent.hello(tabId, { frameId: 0, documentId: 'doc-done', hasForm: false, applicationKey: key, confirmation: true });
      expect(h.sent.map((sent) => sent.message.type)).toEqual(['agent/enter', 'run/start']);
      expect(await h.agent.submitted(tabId, key)).toBe('recorded');
      expect(h.results).toEqual([{ id: ID(1), body: { state: 'submitted', reason: null, aiGuesses: 0, submitPressed: true } }]);
      expect(h.windows.closedTabs).toEqual([tabId]);
    });

  it('Pinpoint: starts the run in the form it opened, and takes section#application-thanks’s sign', async () => {
    const h = harness({ tasks: [task(1, PIN)] });
    await on(h);
    const { tabId, key } = await running(h);
    await h.agent.hello(tabId, form(key, 'doc-form'));
    expect(h.sent).toEqual([{ tabId, message: { v: 1, type: 'run/start', dryRun: false, agent: true } }]);
    h.reports.set(tabId, [report({ platform: 'pinpoint', adapter: 'pinpoint', ...pressedSubmit })]);
    await h.agent.reported(tabId);
    await h.agent.hello(tabId, { frameId: 0, documentId: 'doc-thanks', hasForm: false, applicationKey: key, confirmation: true });
    expect(await h.agent.submitted(tabId, key)).toBe('recorded');
    expect(h.results).toEqual([{ id: ID(1), body: { state: 'submitted', reason: null, aiGuesses: 0, submitPressed: true } }]);
  });

  // jr7 INT-7 round 2 (API 7): Jobvite joined the agent, so a queue-only platform's posting (Dayforce) stands in its
  // place; SmartRecruiters' one-click address stays refused (the agent opens its posting), Breezy HR is no agent site.
  it('still claims nothing on the ATSs API 7 leaves out of the agent, nor a SmartRecruiters one-click address (failed, unsupported_site)', async () => {
    const others = ['https://jobs.dayforcehcm.com/en-US/savealot/CANDIDATEPORTAL/jobs/9234',
      'https://jobs.smartrecruiters.com/oneclick-ui/company/Xplor/publication/189a97ff-58b4-4671-bd81-6ed11d3bcfd1',
      'https://concurrent-technologies-corporation.breezy.hr/p/4362758f2795-senior-software-engineer-specialist/apply'];
    for (const url of others) expect(agentApplicationUrl(url), url).toBeNull();
    const h = harness({ tasks: others.map((url, n) => task(n + 1, url)) });
    await on(h);
    for (let n = 0; n < others.length; n += 1) {
      h.timers.advance(1_000);
      await h.agent.tick();
    }
    expect(h.windows.opened).toEqual([]);
    expect(h.results).toEqual(others.map((_, n) => ({ id: ID(n + 1), body: { state: 'failed', reason: 'unsupported_site',
      aiGuesses: 0, submitPressed: false } })));
  });

  // jr7 INT-7 round 2 (API 7, TAILORIT-7 7b): the three joiners' agent addresses as TailorIT gives them, and the four
  // new kinds' queue addresses, each one the extension's own runs open and recognise: an address on a host its
  // manifest's script runs on, keyed by the application the run fills (the Queue runner matches a frame by that key;
  // UKG Ready's session and Paycom's /applications take their posting's key by CHAIN-7's chain, chain-jr7.test.ts).
  it('opens the joiners at TailorIT’s agent addresses, and the four new kinds at its queue addresses, each under its application’s key',
    async () => {
      const KEY = '0123456789abcdef'.repeat(2);
      const agentCases = [
        ['https://jobs.jobvite.com/ninjaone/job/o5b1AfwB', 'https://jobs.jobvite.com/ninjaone/job/o5b1AfwB/apply'],
        ['https://acme.wd5.myworkdayjobs.com/en-US/External/job/Austin-TX/Engineer_JR-1',
          'https://acme.wd5.myworkdayjobs.com/External/job/Austin-TX/Engineer_JR-1'],
        ['https://jobs.smartrecruiters.com/Xplor/744000159905715-engineer', 'https://jobs.smartrecruiters.com/Xplor/744000159905715'],
      ] as const;
      for (const [posting, opened] of agentCases) {
        expect(agentAddressOf(posting), posting).toEqual({ address: opened,
          applicationKey: applicationOf(new URL(opened))!.applicationKey });
        const h = harness({ tasks: [task(1, posting)] });
        await on(h);
        expect(h.windows.opened, posting).toEqual([opened]);
        expect((await running(h)).key, posting).toBe(applicationOf(new URL(opened))!.applicationKey);
      }
      const queueCases = [
        // UKG Ready: its posting, keeping ein_id (UKGR-V3), the same job's key as the ShowJob alone.
        ['https://secure7.saashr.com/ta/1234567.careers?ShowJob=987654321&ein_id=42',
          'https://secure7.saashr.com/ta/1234567.careers?ShowJob=987654321&ein_id=42',
          'https://secure7.saashr.com/ta/1234567.careers?ShowJob=987654321'],
        [`https://www.paycomonline.net/v4/ats/web.php/portal/${KEY}/jobs/123456`,
          `https://www.paycomonline.net/v4/ats/web.php/portal/${KEY}/jobs/123456`,
          `https://www.paycomonline.net/v4/ats/web.php/portal/${KEY}/jobs/123456`],
        ['https://www2.jobdiva.com/portal/?a=abcdefghij0123456789#/jobs/12345',
          'https://www2.jobdiva.com/portal/?a=abcdefghij0123456789#/jobs/12345',
          'https://www2.jobdiva.com/portal/?a=abcdefghij0123456789#/jobs/12345'],
        ['https://acme.eightfold.ai/careers?pid=123456789', 'https://acme.eightfold.ai/careers/apply?pid=123456789',
          'https://acme.eightfold.ai/careers?pid=123456789'],
      ] as const;
      for (const [url, opened, same] of queueCases) {
        expect(agentAddressOf(url), url).toBeNull();
        expect(queueAddressOf(url), url).toEqual({ address: opened,
          applicationKey: applicationOf(new URL(same))!.applicationKey });
      }
    });
});
// ── end contract6 ──

// ── jr7 AUTO-7 (SP\jr7\FIX7PLAN.md §6.4): the agent's entry, waits, holds, kept tabs and hand-overs ──
describe('jr7 AUTO-7: the agent', () => {
  /** A posting's hello (no form), at the task's key, in document `documentId`. */
  const posting = (key: string, documentId: string) =>
    ({ frameId: 0, documentId, hasForm: false, applicationKey: key, platform: 'greenhouse' as const });

  it('AUTO7-15: starts at most twelve form documents a job (iCIMS shows five and six)', async () => {
    expect(AGENT_MAX_STARTS).toBe(12);
    const h = harness({ tasks: [task(1)] });
    await on(h);
    const { tabId, key } = await running(h);
    for (let n = 1; n <= 12; n += 1) await h.agent.hello(tabId, form(key, `doc-${n}`));
    expect(h.sent.filter((sent) => sent.message.type === 'run/start')).toHaveLength(12);
    expect(h.results).toEqual([]);
    await h.agent.hello(tabId, form(key, 'doc-13'));
    expect(h.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'other', aiGuesses: 0, submitPressed: false } }]);
  });

  it('AUTO7-03: an entry no adapter declares is unsupported_site; declared and not found, a closed posting', async () => {
    for (const declared of [false, true]) {
      const h = harness({ tasks: [task(1)] });
      h.entry.answer = { outcome: 'not-offered', declared };
      await on(h);
      const { tabId, key } = await running(h);
      await h.agent.hello(tabId, posting(key, 'doc-1'));
      expect(h.sent.filter((sent) => sent.message.type === 'agent/enter'), String(declared)).toHaveLength(1);
      h.clock.now += AGENT_FORM_WAIT_MS;
      await h.agent.tick();
      expect(h.results, String(declared)).toEqual([{ id: ID(1), body: declared
        ? { state: 'failed', reason: 'posting_closed', aiGuesses: 0, submitPressed: false }
        : { state: 'needs-you', reason: 'unsupported_site', aiGuesses: 0, submitPressed: false } }]);
    }
  });

  // 2026-12-10 (the audit's S1-07): Workday's "Continue Application" before its entry state was read, or a site's
  // redrawn Apply, is no closed posting: only a closed sign in the tab makes a declared and missing entry one.
  it('S1-07: a declared entry not found is a closed posting only where the tab shows a closed sign', async () => {
    for (const sign of [false, true]) {
      const h = harness({ tasks: [task(1)] });
      const heard: Array<{ kind: 'opened' | 'ended'; key: string; detail: unknown }> = [];
      h.deps.closedRuns = {
        async opened(key) {
          heard.push({ kind: 'opened', key, detail: null });
        },
        async ended(key, closed) {
          heard.push({ kind: 'ended', key, detail: closed });
        },
      };
      const looked: Array<[number, string | null]> = [];
      h.deps.closedSign = async (tabId, platform) => {
        looked.push([tabId, platform]);
        return sign;
      };
      h.entry.answer = { outcome: 'not-offered', declared: true };
      await on(h);
      const { tabId, key } = await running(h);
      await h.agent.hello(tabId, posting(key, 'doc-1'));
      h.clock.now += AGENT_FORM_WAIT_MS;
      await h.agent.tick();
      expect(looked, String(sign)).toEqual([[tabId, 'greenhouse']]);
      expect(h.results, String(sign)).toEqual([{ id: ID(1), body: sign
        ? { state: 'failed', reason: 'posting_closed', aiGuesses: 0, submitPressed: false }
        : { state: 'needs-you', reason: 'other', aiGuesses: 0, submitPressed: false } }]);
      // Only a closed posting is told to the closed-link reports with its tab; the other end lets its address go.
      expect(heard.filter((each) => each.kind === 'ended'), String(sign)).toEqual([{ kind: 'ended', key: `agent:${ID(1)}`,
        detail: sign ? { tabId, signal: 'no_posting', via: 'agent', platform: 'greenhouse' } : null }]);
    }
    // A look that fails is no closed sign; an entry no adapter declares is never looked for one.
    const failed = harness({ tasks: [task(1)] });
    failed.deps.closedSign = async () => {
      throw new Error('the tab cannot be read');
    };
    failed.entry.answer = { outcome: 'not-offered', declared: true };
    await on(failed);
    const first = await running(failed);
    await failed.agent.hello(first.tabId, posting(first.key, 'doc-1'));
    failed.clock.now += AGENT_FORM_WAIT_MS;
    await failed.agent.tick();
    expect(failed.results.at(-1)?.body).toMatchObject({ state: 'needs-you', reason: 'other' });
    const undeclared = harness({ tasks: [task(1)] });
    let looks = 0;
    undeclared.deps.closedSign = async () => {
      looks += 1;
      return true;
    };
    undeclared.entry.answer = { outcome: 'not-offered', declared: false };
    await on(undeclared);
    const second = await running(undeclared);
    await undeclared.agent.hello(second.tabId, posting(second.key, 'doc-1'));
    undeclared.clock.now += AGENT_FORM_WAIT_MS;
    await undeclared.agent.tick();
    expect(undeclared.results.at(-1)?.body).toMatchObject({ state: 'needs-you', reason: 'unsupported_site' });
    expect(looks).toBe(0);
  });

  it('AUTO7-10: the form’s wait counts from the entry’s press and the latest hello, not the window’s opening', async () => {
    const h = harness({ tasks: [task(1)] });
    h.entry.answer = 'gone';
    await on(h);
    const { tabId, key } = await running(h);
    h.clock.now += 50_000;
    // The entry pressed 50 s in (its document went away with the press; agent/entered says it was pressed).
    await h.agent.hello(tabId, posting(key, 'doc-1'));
    await h.agent.entered(tabId, 'doc-1');
    h.clock.now += 20_000;
    await h.agent.tick();
    expect(h.results).toEqual([]);
    // A later hello (a wall drawn, signing in) pushes it on again.
    await h.agent.hello(tabId, posting(key, 'doc-2'));
    h.clock.now += AGENT_FORM_WAIT_MS - 1;
    await h.agent.tick();
    expect(h.results).toEqual([]);
    h.clock.now += 1;
    await h.agent.tick();
    expect(h.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'other', aiGuesses: 0, submitPressed: false } }]);
  });

  it('AUTOV-03: a Stop while the entry signs in at the posting is heard at once (needs-you cancelled)', async () => {
    const h = harness({ tasks: [task(1)] });
    await on(h);
    const { tabId, key } = await running(h);
    let answer!: (value: unknown) => void;
    const sendBefore = h.deps.send;
    h.deps.send = async (tab, message, target) => {
      if ((message as { type: string }).type !== 'agent/enter') return sendBefore(tab, message, target);
      h.sent.push({ tabId: tab, message: message as Harness['sent'][number]['message'] });
      return new Promise((resolve) => {
        answer = resolve;
      });
    };
    const entering = h.agent.hello(tabId, posting(key, 'doc-1'));
    await vi.waitFor(() => expect(h.sent.filter((sent) => sent.message.type === 'agent/enter')).toHaveLength(1));
    // The sign-in has not answered: a tick and the person's Stop are heard meanwhile.
    h.clock.now += 1_000;
    await h.agent.tick();
    await h.agent.stop();
    expect(h.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'cancelled', aiGuesses: 0, submitPressed: false } }]);
    // Its late answer changes nothing.
    answer({ ok: true, data: { outcome: 'pressed' } });
    await entering;
    expect(h.results).toHaveLength(1);
  });

  it('AUTO7-05 (b): a begun job whose tab sits on its platform’s identity host is the person’s sign-in', async () => {
    for (const identity of [true, false]) {
      const h = harness({ tasks: [task(1)] });
      h.entry.answer = 'gone';
      h.deps.hostOf = async () => 'signin.idp.example';
      h.deps.identityHost = (platform, host) => identity && platform === 'greenhouse' && host === 'signin.idp.example';
      await on(h);
      const { tabId, key } = await running(h);
      await h.agent.hello(tabId, posting(key, 'doc-1'));
      await h.agent.entered(tabId, 'doc-1');
      h.clock.now += AGENT_FORM_WAIT_MS;
      await h.agent.tick();
      expect(h.results, String(identity)).toEqual([{ id: ID(1), body: { state: 'needs-you',
        reason: identity ? 'sign_in' : 'other', aiGuesses: 0, submitPressed: false } }]);
      expect((await h.agent.status()).on, String(identity)).toBe(true);
    }
  });

  it('AUTO7-08 (a): after the Submit, a page of the job’s platform with no key waits for its sign, then timed_out',
    async () => {
      const h = harness({ tasks: [task(1)] });
      await on(h);
      const { tabId, key } = await running(h);
      await h.agent.hello(tabId, form(key, 'doc-1'));
      await h.agent.pressed(tabId, key, 'doc-1');
      await h.agent.hello(tabId, { frameId: 0, documentId: 'doc-2', hasForm: false, platform: 'greenhouse' });
      expect((await runRecord(h))!.heldAt).not.toBeNull();
      h.clock.now += AGENT_CONFIRM_MS - 1;
      await h.agent.tick();
      expect(h.results).toEqual([]);
      h.clock.now += 1;
      await h.agent.tick();
      expect(h.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'timed_out', aiGuesses: 0, submitPressed: true } }]);
      // Its sign within the hold records it.
      const signed = harness({ tasks: [task(1)] });
      await on(signed);
      const ran = await running(signed);
      await signed.agent.hello(ran.tabId, form(ran.key, 'doc-1'));
      await signed.agent.pressed(ran.tabId, ran.key, 'doc-1');
      await signed.agent.hello(ran.tabId, { frameId: 0, documentId: 'doc-2', hasForm: false, platform: 'greenhouse' });
      expect(await signed.agent.submitted(ran.tabId, ran.key)).toBe('recorded');
    });

  it('AUTO7-08 (b), J7-AG-1: after the Submit, a confirmation of another key on the job’s platform is held, never closed',
    async () => {
      const h = harness({ tasks: [task(1)] });
      await on(h);
      const { tabId, key } = await running(h);
      await h.agent.hello(tabId, form(key, 'doc-1'));
      await h.agent.pressed(tabId, key, 'doc-1');
      // The page after submitting, its own key (a chained application's publication): no result, the tab open.
      await h.agent.hello(tabId, { frameId: 0, documentId: 'doc-2', hasForm: false, confirmation: true,
        applicationKey: 'greenhouse:00000000000000aa', platform: 'greenhouse' });
      expect(h.results).toEqual([]);
      expect(h.windows.closedTabs).toEqual([]);
      // The arm's sign (submissions.ts took it under the task's key) records it.
      expect(await h.agent.submitted(tabId, key)).toBe('recorded');
      expect(h.results).toEqual([{ id: ID(1), body: { state: 'submitted', reason: null, aiGuesses: 0, submitPressed: true } }]);
      // Controls: before the Submit, or no confirmation, or another platform's page: another posting, at once.
      for (const shown of ['before', 'no-confirmation', 'other-platform'] as const) {
        const c = harness({ tasks: [task(1)] });
        await on(c);
        const ran = await running(c);
        await c.agent.hello(ran.tabId, form(ran.key, 'doc-1'));
        if (shown !== 'before') await c.agent.pressed(ran.tabId, ran.key, 'doc-1');
        await c.agent.hello(ran.tabId, { frameId: 0, documentId: 'doc-2', hasForm: false,
          ...(shown === 'no-confirmation' ? {} : { confirmation: true as const }),
          applicationKey: 'lever:00000000000000aa', platform: shown === 'other-platform' ? 'lever' : 'greenhouse' });
        expect(c.results, shown).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'other', aiGuesses: 0, submitPressed: shown !== 'before' } }]);
      }
    });

  it('jr7-O1 part 4: a code or a check after the job’s own Submit keeps its tab, flags its window, and never counts it',
    async () => {
      for (const pause of ['email-code', 'captcha'] as const) {
        const h = harness({ tasks: [task(1), task(2)] });
        const flagged: number[] = [];
        const asked: unknown[] = [];
        h.deps.windows.drawAttention = async (windowId) => void flagged.push(windowId);
        h.deps.windows.othersOpen = async (except) => {
          asked.push(except);
          return true;
        };
        await on(h);
        const { tabId, key } = await running(h);
        const windowId = (await runRecord(h))!.windowId!;
        await h.agent.hello(tabId, form(key, 'doc-1'));
        await h.agent.pressed(tabId, key, 'doc-1');
        h.reports.set(tabId, [report({ status: 'handoff', pauseReason: pause, updatedAt: 5 })]);
        await h.agent.reported(tabId);
        expect(h.results, pause).toEqual([{ id: ID(1), body: { state: 'needs-you',
          reason: pause === 'email-code' ? 'email_code' : 'captcha', aiGuesses: 0, submitPressed: true } }]);
        expect(h.windows.closedTabs, pause).toEqual([]);
        expect(h.released, pause).toEqual([tabId]);
        expect(flagged, pause).toEqual([windowId]);
        // The next job's look for a window of the person's leaves that one out.
        h.timers.advance(5_000);
        await h.agent.tick();
        expect(asked.at(-1), pause).toEqual([windowId]);
      }
      // Before any Submit, a code is the person's as before: the tab closed.
      const h = harness({ tasks: [task(1)] });
      await on(h);
      const { tabId, key } = await running(h);
      await h.agent.hello(tabId, form(key, 'doc-1'));
      h.reports.set(tabId, [report({ status: 'handoff', pauseReason: 'email-code', updatedAt: 5 })]);
      await h.agent.reported(tabId);
      expect(h.windows.closedTabs).toEqual([tabId]);
    });

  it('ICIMS7-04 (2): an assessment after the job’s Submit ends needs-you with its words, the tab kept for the person',
    async () => {
      const h = harness({ tasks: [task(1)] });
      await on(h);
      const { tabId, key } = await running(h);
      await h.agent.hello(tabId, form(key, 'doc-1'));
      await h.agent.pressed(tabId, key, 'doc-1');
      await h.agent.hello(tabId, posting(key, 'doc-2'), { handOver: 'assessment' });
      expect(h.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'other', aiGuesses: 0, submitPressed: true } }]);
      expect(h.windows.closedTabs).toEqual([]);
      expect((await h.agent.status()).last).toEqual({ state: 'needs-you', reason: 'other', note: 'assessment' });
      // Before the Submit, a hand-over is no step of the agent's to judge: its entry as any posting's.
      const before = harness({ tasks: [task(1)] });
      await on(before);
      const ran = await running(before);
      await before.agent.hello(ran.tabId, posting(ran.key, 'doc-1'), { handOver: 'assessment' });
      expect(before.results).toEqual([]);
      expect(before.sent.filter((sent) => sent.message.type === 'agent/enter')).toHaveLength(1);
    });

  // jr7 AUTO-7 r2 (DFPC-7's edit 7; UP7-07): UltiPro's documents dialog after the Submit, the shared HAND_OVER_KINDS'
  // 'documents', is handed over as 'assessment' is: needs-you with its words, the tab kept, nothing pressed.
  it('UP7-07: a documents hand-over after the job\'s Submit reaches needs-you, its words and its tab kept', async () => {
    const h = harness({ tasks: [task(1)] });
    await on(h);
    const { tabId, key } = await running(h);
    await h.agent.hello(tabId, form(key, 'doc-1'));
    await h.agent.pressed(tabId, key, 'doc-1');
    const sentBefore = h.sent.length;
    await h.agent.hello(tabId, posting(key, 'doc-1'), { handOver: 'documents' });
    expect(h.results).toEqual([{ id: ID(1), body: { state: 'needs-you', reason: 'other', aiGuesses: 0, submitPressed: true } }]);
    expect(h.windows.closedTabs).toEqual([]);
    expect(h.sent.slice(sentBefore).filter((sent) => sent.message.type !== 'run/cancel')).toEqual([]);
    expect((await h.agent.status()).last).toEqual({ state: 'needs-you', reason: 'other', note: 'documents' });
    // jr7 review C-5 (the ui-docs fixer's): inside "Needs you (…)" the note starts in lower case.
    expect(COPY.agent.line({ phase: 'waiting', job: null, doneToday: 1, last: (await h.agent.status()).last }))
      .toContain(`Needs you (${COPY.queue.notes.documents.replace(/^T/, 't')})`);
  });
});
// ── end jr7 AUTO-7 ──

// ── v2.0 P9 (autofill API 8; docs/design/v2.0/09-extension-api8.md) ──
describe('v2.0 P9: the agent on autofill API 8', () => {
  /** The harness's clock is 2026-11-02 12:00 UTC; TailorIT's day resets the next morning. */
  const RESETS = Date.UTC(2026, 10, 3, 7);
  const MESSAGE = 'You have used today’s 7 auto-applies on the Free plan. They start again tomorrow.';
  const REACHED = { reached: true, used: 7, limit: 7, resetsAt: new Date(RESETS).toISOString(), message: MESSAGE };

  /** TailorIT's claim answering the daily limit reached while `held.on`, the queue's own answer otherwise. */
  function limited(h: Harness, held: { on: boolean }): void {
    const claim = h.deps.server.agentNext.bind(h.deps.server);
    h.deps.server.agentNext = async () => {
      if (!held.on) return claim();
      h.queue.next.calls += 1;
      return { ok: true, value: { item: null, dailyLimit: REACHED } };
    };
  }

  // Undo proof: drop claim()'s noteLimit and the status says waiting with no limit, the poll a minute later.
  it('waits for the daily limit’s reset with Run auto-apply on, says TailorIT’s words, then takes the job', async () => {
    const h = harness({ tasks: [task(1)] });
    h.deps.random = () => 0.5;
    const held = { on: true };
    limited(h, held);
    await on(h);
    expect(h.windows.opened).toEqual([]);
    expect(await h.agent.status()).toMatchObject({ on: true, phase: 'blocked', blocked: 'daily-limit',
      limit: { message: MESSAGE, resetsAt: RESETS } });
    expect(COPY.agent.line(await h.agent.status())).toContain('paused');
    // The next claim at the reset, up to a minute after it (here half of it), never every minute meanwhile.
    expect(await h.session.get(AGENT_POLL_KEY)).toEqual({ nextAt: RESETS + AGENT_LIMIT_JITTER_MS / 2, misses: 0 });
    const asked = h.queue.next.calls;
    for (const at of [h.clock.now + 60_000, RESETS - 1_000, RESETS + AGENT_LIMIT_JITTER_MS / 2 - 1]) {
      h.clock.now = at;
      await h.agent.tick();
    }
    expect(h.queue.next.calls).toBe(asked);
    expect((await h.agent.status()).on).toBe(true);
    // Past it, TailorIT gives the job: it opens, and the limit is gone.
    held.on = false;
    h.clock.now = RESETS + AGENT_LIMIT_JITTER_MS / 2;
    await h.agent.tick();
    expect(h.windows.opened).toEqual([task(1).url]);
    const after = await h.agent.status();
    expect(after).toMatchObject({ phase: 'running', blocked: null });
    expect(after).not.toHaveProperty('limit');
    expect(await h.session.get(AGENT_LIMIT_KEY)).toBeUndefined();
  });

  it('says the limit only while on and before its reset; a claim saying it is not reached ends it', async () => {
    const h = harness();
    const held = { on: true };
    limited(h, held);
    await on(h);
    expect((await h.agent.status()).blocked).toBe('daily-limit');
    // Turned off: off, and no limit said.
    await h.agent.set(false, false);
    const off = await h.agent.status();
    expect(off).toMatchObject({ phase: 'off', blocked: null });
    expect(off).not.toHaveProperty('limit');
    // On again: asked at once, still reached.
    await on(h);
    expect((await h.agent.status()).blocked).toBe('daily-limit');
    // Past the reset with no claim yet (no window of the person's): no longer said.
    h.windows.othersOpen = false;
    h.clock.now = RESETS + AGENT_LIMIT_JITTER_MS;
    await h.agent.tick();
    expect((await h.agent.status()).blocked).toBe('no-window');
    // TailorIT says it is not reached (an empty queue): the kept limit goes.
    h.windows.othersOpen = true;
    h.deps.server.agentNext = async () => ({ ok: true, value: { item: null,
      dailyLimit: { ...REACHED, reached: false, used: 3 } } });
    await h.agent.tick();
    expect(await h.session.get(AGENT_LIMIT_KEY)).toBeUndefined();
    expect((await h.agent.status()).phase).toBe('waiting');
  });

  it('keeps the limit from a refused re-claim of a job never opened: the record goes, the next claim at the reset',
    async () => {
      const h = harness({ tasks: [task(1)] });
      h.deps.random = () => 0;
      const held = { on: false };
      limited(h, held);
      await on(h);
      // The worker stopped between its claim and the window: the record holds no tab.
      const record = (await runRecord(h))!;
      await h.local.set({ [AGENT_RUN_KEY]: { ...record, tabId: null, windowId: null, session: null, openedAt: null } });
      held.on = true;
      await h.agent.tick();
      expect(await h.local.get(AGENT_RUN_KEY)).toBeUndefined();
      expect(await h.session.get(AGENT_POLL_KEY)).toEqual({ nextAt: RESETS, misses: 0 });
      expect(await h.agent.status()).toMatchObject({ blocked: 'daily-limit', limit: { message: MESSAGE } });
    });

  // Undo proof: drop finishRun's close-tab branch and the tab is closed with the switch off.
  it('closes a submitted job’s tab only while "Close the application tab when it’s submitted" is on', async () => {
    for (const closeTab of [true, false]) {
      const h = harness({ tasks: [task(1)] });
      h.deps.closeTab = async () => closeTab;
      const flagged: number[] = [];
      h.deps.windows.drawAttention = async (windowId) => void flagged.push(windowId);
      await on(h);
      const { tabId, key } = await running(h);
      const windowId = (await runRecord(h))!.windowId!;
      await h.agent.hello(tabId, form(key, 'doc-1'));
      await h.agent.pressed(tabId, key, 'doc-1');
      expect(await h.agent.submitted(tabId, key), String(closeTab)).toBe('recorded');
      expect(h.results, String(closeTab)).toEqual([{ id: ID(1), body: { state: 'submitted', reason: null, aiGuesses: 0,
        submitPressed: true } }]);
      // Let go of either way (its run cancelled, the person's settings told).
      expect(h.released, String(closeTab)).toEqual([tabId]);
      expect(h.windows.closedTabs, String(closeTab)).toEqual(closeTab ? [tabId] : []);
      // Left open: never flagged, and never counted as a window of the person's.
      expect(flagged, String(closeTab)).toEqual([]);
      expect(await h.session.get(AGENT_KEPT_KEY), String(closeTab)).toEqual(closeTab ? undefined : [windowId]);
    }
  });

  it('with the switch off, still closes a job’s tab that was not submitted; on, keeps one handed to the person', async () => {
    // Not submitted (a captcha before any Submit): closed as before.
    const h = harness({ tasks: [task(1)] });
    h.deps.closeTab = async () => false;
    await on(h);
    const { tabId, key } = await running(h);
    await h.agent.hello(tabId, form(key, 'doc-1'));
    h.reports.set(tabId, [report({ status: 'handoff', pauseReason: 'captcha', updatedAt: 5 })]);
    await h.agent.reported(tabId);
    expect(h.windows.closedTabs).toEqual([tabId]);
    // A code after the job's Submit, with the switch on: kept for the person, as before.
    const k = harness({ tasks: [task(1)] });
    k.deps.closeTab = async () => true;
    await on(k);
    const ran = await running(k);
    await k.agent.hello(ran.tabId, form(ran.key, 'doc-1'));
    await k.agent.pressed(ran.tabId, ran.key, 'doc-1');
    k.reports.set(ran.tabId, [report({ status: 'handoff', pauseReason: 'email-code', updatedAt: 5 })]);
    await k.agent.reported(ran.tabId);
    expect(k.results.at(-1)?.body).toMatchObject({ state: 'needs-you', reason: 'email_code', submitPressed: true });
    expect(k.windows.closedTabs).toEqual([]);
  });

  // v2.0 fix wave (BEH-9). Undo proof: put back the cap of 20 (AGENT_KEPT_MAX 20, no windowExists) and the first
  // window, still open, falls out of the list the claim leaves out, so it counts as a window of the person's.
  it('with the switch off, never counts a job’s window left open as the person’s, past 20, and drops those closed',
    async () => {
      const count = 22;
      // ID() names nine jobs at most: these ids hold two digits.
      const many = (n: number) => ({ ...task(n), id: `0000${String(n).padStart(4, '0')}-aaaa-4bbb-8ccc-${String(n).padStart(12, '0')}` });
      const h = harness({ tasks: Array.from({ length: count }, (_, n) => many(n + 1)) });
      h.deps.closeTab = async () => false;
      const open = new Set<number>();
      h.deps.windows.windowExists = async (windowId) => open.has(windowId);
      const asked: Array<readonly number[]> = [];
      h.deps.windows.othersOpen = async (except) => {
        asked.push(Array.isArray(except) ? [...(except as readonly number[])] : []);
        return true;
      };
      await on(h);
      const windows: number[] = [];
      for (let n = 1; n <= count; n += 1) {
        const { tabId, key } = await running(h);
        const windowId = (await runRecord(h))!.windowId!;
        windows.push(windowId);
        open.add(windowId);
        await h.agent.hello(tabId, form(key, 'doc-1'));
        await h.agent.pressed(tabId, key, 'doc-1');
        expect(await h.agent.submitted(tabId, key), String(n)).toBe('recorded');
        await h.agent.tick();
      }
      expect(h.results).toHaveLength(count);
      expect(h.windows.closedTabs).toEqual([]);
      // Every window still open is in the list (the first, of 22, too), and the look for the person's leaves all out.
      expect(await h.session.get(AGENT_KEPT_KEY)).toEqual(windows);
      expect(asked.at(-1)).toEqual(windows);
      // The person closes the first two: the next write drops them, and keeps the others.
      open.delete(windows[0]!);
      open.delete(windows[1]!);
      const more = harness({ local: h.local, session: h.session, tasks: [many(30)], firstWindow: 500 });
      more.deps.closeTab = async () => false;
      more.deps.windows.windowExists = async (windowId) => open.has(windowId) || windowId > 500;
      await on(more);
      const last = await running(more);
      const lastWindow = (await runRecord(more))!.windowId!;
      await more.agent.hello(last.tabId, form(last.key, 'doc-1'));
      await more.agent.pressed(last.tabId, last.key, 'doc-1');
      expect(await more.agent.submitted(last.tabId, last.key)).toBe('recorded');
      expect(await more.session.get(AGENT_KEPT_KEY)).toEqual([...windows.slice(2), lastWindow]);
    });

  // Undo proof: drop reportResult's submitPressed and every result here lacks it.
  it('tells TailorIT on every result whether the job’s Submit was pressed', async () => {
    const before = harness({ tasks: [task(1)] });
    await on(before);
    const first = await running(before);
    await before.agent.hello(first.tabId, form(first.key, 'doc-1'));
    before.reports.set(first.tabId, [report({ status: 'handoff', pauseReason: 'captcha', updatedAt: 5 })]);
    await before.agent.reported(first.tabId);
    expect(before.results.map((each) => each.body)).toEqual([{ state: 'needs-you', reason: 'captcha', aiGuesses: 0,
      submitPressed: false }]);
    const after = harness({ tasks: [task(1)] });
    await on(after);
    const second = await running(after);
    await after.agent.hello(second.tabId, form(second.key, 'doc-1'));
    await after.agent.pressed(second.tabId, second.key, 'doc-1');
    await after.agent.tabRemoved(second.tabId);
    expect(after.results.map((each) => each.body)).toEqual([{ state: 'needs-you', reason: 'timed_out', aiGuesses: 0,
      submitPressed: true }]);
  });
});
// ── end v2.0 P9 ──

// ── v3.0 X1-EXT (autofill API 9; closed-reports.ts ClosedRunHooks) ──
describe('v3.0 X1-EXT: a job whose posting is gone is told for its closed-link report, before its tab closes', () => {
  /** The hooks, recording what they hear, in order with the tab's closing. */
  function hooked(h: Harness, options: { never?: boolean } = {}) {
    const heard: Array<{ kind: 'opened' | 'ended'; key: string; detail: unknown }> = [];
    const order: string[] = [];
    const closeTab = h.deps.windows.closeTab.bind(h.deps.windows);
    h.deps.windows.closeTab = async (tabId) => {
      order.push('closed');
      await closeTab(tabId);
    };
    h.deps.closedRuns = {
      async opened(key, jobId, url) {
        heard.push({ kind: 'opened', key, detail: { jobId, url } });
      },
      async ended(key, closed) {
        heard.push({ kind: 'ended', key, detail: closed });
        order.push('ended');
        if (options.never) await new Promise(() => undefined);
      },
    };
    return { heard, order };
  }

  it('names the job and its posting address as it opens, and a tab sent to a page that names no posting as redirected', async () => {
    const h = harness({ tasks: [task(1)] });
    const { heard, order } = hooked(h);
    await on(h);
    const { tabId } = await running(h);
    expect(heard).toEqual([{ kind: 'opened', key: `agent:${ID(1)}`,
      detail: { jobId: 101, url: 'https://job-boards.greenhouse.io/northwind/jobs/551' } }]);
    // The platform's board, or its "not found": an address on its host that names no posting, before the job began.
    await h.agent.hello(tabId, { frameId: 0, documentId: 'doc-1', hasForm: false, platform: 'greenhouse' });
    expect(h.results).toEqual([{ id: ID(1), body: { state: 'failed', reason: 'posting_closed', aiGuesses: 0, submitPressed: false } }]);
    expect(heard[1]).toEqual({ kind: 'ended', key: `agent:${ID(1)}`,
      detail: { tabId, signal: 'redirected', via: 'agent', platform: 'greenhouse' } });
    // Told while its tab was still there: closed after; the wait's timer goes with it.
    expect(order).toEqual(['ended', 'closed']);
    h.timers.advance(CLOSED_RUN_WAIT_MS);
    expect(order).toEqual(['ended', 'closed']);
  });

  it('tells a posting page that said hello and showed no form in time as no_posting; any other end lets the address go', async () => {
    const h = harness({ tasks: [task(1), task(2)] });
    const { heard } = hooked(h);
    await on(h);
    const { tabId, key } = await running(h);
    h.entry.answer = { outcome: 'not-offered' };
    await h.agent.hello(tabId, { frameId: 0, documentId: 'doc-1', hasForm: false, applicationKey: key });
    h.clock.now += AGENT_FORM_WAIT_MS;
    await h.agent.tick();
    expect(h.results.at(-1)?.body.reason).toBe('posting_closed');
    expect(heard.filter((each) => each.kind === 'ended').at(-1)).toEqual({ kind: 'ended', key: `agent:${ID(1)}`,
      detail: { tabId, signal: 'no_posting', via: 'agent', platform: 'greenhouse' } });
    // The next job never loads: page_error, no closed posting, its address let go of (null).
    h.timers.advance(1_000);
    await h.agent.tick();
    h.clock.now += AGENT_FORM_WAIT_MS;
    await h.agent.tick();
    expect(h.results.at(-1)?.body.reason).toBe('page_error');
    expect(heard.filter((each) => each.kind === 'ended').at(-1)).toEqual({ kind: 'ended', key: `agent:${ID(2)}`, detail: null });
  });

  it('closes the tab after CLOSED_RUN_WAIT_MS when the report is not taken by then', async () => {
    const h = harness({ tasks: [task(1)] });
    const { order } = hooked(h, { never: true });
    await on(h);
    const { tabId } = await running(h);
    const hello = h.agent.hello(tabId, { frameId: 0, documentId: 'doc-1', hasForm: false, platform: 'greenhouse' });
    await vi.waitFor(() => expect(order).toEqual(['ended']));
    h.timers.advance(CLOSED_RUN_WAIT_MS);
    await hello;
    expect(order).toEqual(['ended', 'closed']);
    expect(h.results.at(-1)?.body.reason).toBe('posting_closed');
  });
});
// ── end v3.0 X1-EXT ──
