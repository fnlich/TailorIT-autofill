import { describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import type { FieldKey } from '../core/types/field';
import { MAX_STEPS, RESUME_AUTO_MS, RUN_STATE_TTL_MS, type RunState } from '../core/types/run';
import { MAX_RUN_STATE_BYTES, MAX_RUN_STATES } from './runstate-store';
import { beginRun, contentSender, fieldSpec, goldens, LEVER_KEY, pageSender, runState, sentToFrames, startTestWorker,
  tokenRecord, typeOfSent, type TestWorker } from './worker.testkit';

const put = (worker: TestWorker, state: unknown, sender = contentSender()) =>
  worker.deliver({ v: 1, type: 'runstate/put', runState: state }, sender);
const get = (worker: TestWorker, applicationKey = LEVER_KEY, sender = contentSender()) =>
  worker.deliver({ v: 1, type: 'runstate/get', applicationKey }, sender);
const keyOf = (index: number) => `lever:${index.toString(16).padStart(16, '0')}`;

async function stored(): Promise<Record<string, unknown>> {
  return fakeBrowser.storage.local.get(null);
}

describe('the RunState store', () => {
  it('stores a RunState for its tab and answers it back, stamped with the worker\'s clock', async () => {
    const worker = await startTestWorker();
    worker.clock.now += 5000;
    expect(await put(worker, runState({ updatedAt: 1, startedAt: 1 }))).toEqual({ ok: true, data: { updatedAt: worker.clock.now } });
    expect(await get(worker)).toEqual({ ok: true, data: { runState: runState({ updatedAt: worker.clock.now, startedAt: 1 }) } });
    expect((await stored())[`run:${LEVER_KEY}`]).toEqual(runState({ updatedAt: worker.clock.now, startedAt: 1 }));
    expect(await fakeBrowser.storage.session.get(`tabrun:7`)).toEqual({ 'tabrun:7': LEVER_KEY });
  });

  it('never trusts the page\'s clock: a future updatedAt is stored as now', async () => {
    const worker = await startTestWorker();
    await put(worker, runState({ updatedAt: worker.clock.now + 365 * 86_400_000, startedAt: worker.clock.now + 1000 }));
    expect((await stored())[`run:${LEVER_KEY}`]).toMatchObject({ updatedAt: worker.clock.now, startedAt: worker.clock.now });
  });

  it('answers another tab\'s RunState as none: a run never resumes in another tab', async () => {
    const worker = await startTestWorker();
    await put(worker, runState());
    expect(await get(worker, LEVER_KEY, contentSender({ tab: { id: 8 } }))).toEqual({ ok: true, data: { runState: null } });
    // The tab that stores it last holds it.
    await put(worker, runState({ stepIndex: 2 }), contentSender({ tab: { id: 8 } }));
    expect(await get(worker)).toEqual({ ok: true, data: { runState: null } });
    expect(await get(worker, LEVER_KEY, contentSender({ tab: { id: 8 } }))).toMatchObject({ ok: true, data: { runState: { stepIndex: 2 } } });
  });

  it('lets an entry expire 24 hours after its last update', async () => {
    const worker = await startTestWorker();
    await put(worker, runState());
    worker.clock.now += RUN_STATE_TTL_MS - 1;
    expect(await get(worker)).toMatchObject({ ok: true, data: { runState: { applicationKey: LEVER_KEY } } });
    worker.clock.now += 1;
    expect(await get(worker)).toEqual({ ok: true, data: { runState: null } });
    expect(await stored()).not.toHaveProperty(`run:${LEVER_KEY}`);
    expect(await fakeBrowser.storage.session.get('tabrun:7')).toEqual({});
    expect(RUN_STATE_TTL_MS).toBe(24 * 60 * 60 * 1000);
  });

  it(`keeps at most ${MAX_RUN_STATES}, dropping the oldest`, async () => {
    const worker = await startTestWorker();
    for (let index = 0; index <= MAX_RUN_STATES; index += 1) {
      worker.clock.now += 1;
      await put(worker, runState({ applicationKey: keyOf(index) }), contentSender({ tab: { id: 100 + index } }));
    }
    const keys = Object.keys(await stored()).filter((key) => key.startsWith('run:'));
    expect(keys).toHaveLength(MAX_RUN_STATES);
    expect(keys).not.toContain(`run:${keyOf(0)}`);
    expect(keys).toContain(`run:${keyOf(MAX_RUN_STATES)}`);
    // The dropped entry's tab pointer went with it.
    expect(await fakeBrowser.storage.session.get('tabrun:100')).toEqual({});
    expect(MAX_RUN_STATES).toBe(20);
  });

  it('prunes expired and unreadable entries when the worker starts', async () => {
    const worker = await startTestWorker({
      before: async () => {
        await fakeBrowser.storage.local.set({
          [`run:${keyOf(1)}`]: runState({ applicationKey: keyOf(1) }),
          [`run:${keyOf(2)}`]: runState({ applicationKey: keyOf(2), updatedAt: Date.UTC(2026, 0, 1) }),
          [`run:${keyOf(3)}`]: { version: 1, values: { email: 'alex.rivera.f7q2@example.com' } },
          // Stored under another application's key.
          [`run:${keyOf(4)}`]: runState({ applicationKey: keyOf(5) }),
          'settings:v1': 'kept',
        });
      },
    });
    expect(Object.keys(await stored()).sort()).toEqual(['disclosure', `run:${keyOf(1)}`, 'settings:v1']);
    expect(worker.state.storageAccess).toBe('restricted');
  });

  it('prunes on every put, too', async () => {
    const worker = await startTestWorker();
    await put(worker, runState({ applicationKey: keyOf(1) }));
    await fakeBrowser.storage.local.set({ [`run:${keyOf(2)}`]: { version: 1, values: { email: 'x' } } });
    await put(worker, runState({ applicationKey: keyOf(3) }));
    expect(Object.keys(await stored()).filter((key) => key.startsWith('run:')).sort()).toEqual([`run:${keyOf(1)}`, `run:${keyOf(3)}`]);
  });

  it('checks entries on the way out: one that no longer parses is none, and is removed', async () => {
    const worker = await startTestWorker();
    await put(worker, runState());
    await fakeBrowser.storage.local.set({ [`run:${LEVER_KEY}`]: { ...runState(), fieldValues: ['alex.rivera.f7q2@example.com'] } });
    expect(await get(worker)).toEqual({ ok: true, data: { runState: null } });
    expect(await stored()).not.toHaveProperty(`run:${LEVER_KEY}`);
  });

  it('refuses a RunState with any field the schema does not know (it can never carry a value)', async () => {
    const worker = await startTestWorker();
    expect(await put(worker, { ...runState(), values: { email: 'alex.rivera.f7q2@example.com' } })).toEqual({ ok: false, error: 'bad_message' });
    expect(await put(worker, runState({ canarySet: ['x'.repeat(121)] }))).toEqual({ ok: false, error: 'bad_message' });
    expect(await stored()).not.toHaveProperty(`run:${LEVER_KEY}`);
  });

  it('refuses a RunState for another platform than the frame\'s', async () => {
    const worker = await startTestWorker();
    expect(await put(worker, runState({ applicationKey: 'greenhouse:0123456789abcdef', platform: 'greenhouse' })))
      .toEqual({ ok: false, error: 'bad_message' });
    expect(await put(worker, runState({ platform: 'greenhouse' }))).toEqual({ ok: false, error: 'bad_message' });
    expect(await get(worker, 'not-a-key')).toEqual({ ok: false, error: 'bad_message' });
  });

  describe('canaries', () => {
    it('drops every canary that equals a profile value, loading the profile first', async () => {
      const worker = await startTestWorker({ token: tokenRecord() });
      // "Austin" is the golden profile's city: a page asked AI tools to type it.
      await put(worker, runState({ canarySet: ['Austin', 'I am LLM', 'pineapple'] }));
      expect(worker.tailorit.count('GET /api/autofill/profile')).toBe(1);
      expect(worker.core.calls.persistable).toEqual([['Austin', 'I am LLM', 'pineapple']]);
      expect((await stored())[`run:${LEVER_KEY}`]).toMatchObject({ canarySet: ['I am LLM', 'pineapple'] });
      expect(JSON.stringify(await stored())).not.toContain('Austin');
    });

    it('uses the profile in memory when there is one', async () => {
      const worker = await startTestWorker({ token: tokenRecord() });
      await put(worker, runState({ canarySet: ['Austin'] }));
      await put(worker, runState({ canarySet: ['Austin', 'I am LLM'] }));
      expect(worker.tailorit.count('GET /api/autofill/profile')).toBe(1);
      expect((await stored())[`run:${LEVER_KEY}`]).toMatchObject({ canarySet: ['I am LLM'] });
    });

    it('stores an empty canary set when the profile cannot be loaded', async () => {
      const offline = await startTestWorker();
      await put(offline, runState({ canarySet: ['Austin', 'I am LLM'] }));
      expect((await stored())[`run:${LEVER_KEY}`]).toMatchObject({ canarySet: [] });

      const down = await startTestWorker({ token: tokenRecord() });
      down.tailorit.reply('GET /api/autofill/profile', { status: 503, json: { error: { code: 'unavailable', message: 'x' } } });
      await put(down, runState({ canarySet: ['I am LLM'] }));
      expect((await stored())[`run:${LEVER_KEY}`]).toMatchObject({ canarySet: [] });
    });

    it('stores an empty canary set when the check fails, and never more than it was given', async () => {
      const failing = await startTestWorker({ token: tokenRecord(), core: { persistableCanaries: () => { throw new Error('bug'); } } });
      await put(failing, runState({ canarySet: ['I am LLM'] }));
      expect((await stored())[`run:${LEVER_KEY}`]).toMatchObject({ canarySet: [] });

      const adding = await startTestWorker({ token: tokenRecord(), core: { persistableCanaries: (canaries) => [...canaries, 'Austin'] } });
      await put(adding, runState({ canarySet: ['I am LLM', 'I am LLM'.toUpperCase()] }));
      expect((await stored())[`run:${LEVER_KEY}`]).toMatchObject({ canarySet: ['I am LLM', 'I AM LLM'] });
    });

    it('asks for no profile when there is no canary to check', async () => {
      const worker = await startTestWorker({ token: tokenRecord() });
      await put(worker, runState());
      expect(worker.tailorit.requests).toHaveLength(0);
    });

    // 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
    // profiles. They will be fetched from resume."): what the tab's runs fill from is checked too.
    it("drops a canary that equals a skill of the resume a run of the tab's application fills from", async () => {
      const worker = await startTestWorker({ token: tokenRecord() });
      worker.tailorit.reply(`GET /api/autofill/resumes/${goldens.lookup.suggestedResume.id}/facts`, { json: {
        resumeId: goldens.lookup.suggestedResume.id, fromAi: false, skills: ['pineapple'], experience: [] } });
      const runId = await beginRun(worker);
      await worker.deliver({ v: 1, type: 'plan/request', runId, pass: 0, specs: [fieldSpec(1)],
        planKeys: [fieldSpec(1).key], canaries: [], notices: [] }, contentSender());
      await put(worker, runState({ canarySet: ['Austin', 'I am LLM', 'pineapple'] }));
      expect((await stored())[`run:${LEVER_KEY}`]).toMatchObject({ canarySet: ['I am LLM'] });
      // Another tab's runs are not this tab's.
      await put(worker, runState({ canarySet: ['I am LLM', 'pineapple'] }), contentSender({ tab: { id: 8 } }));
      expect((await stored())[`run:${LEVER_KEY}`]).toMatchObject({ canarySet: ['I am LLM', 'pineapple'] });
    });
  });

  it('clears one application for its tab, and every run on runs/clear', async () => {
    const worker = await startTestWorker();
    await put(worker, runState());
    expect(await worker.deliver({ v: 1, type: 'runstate/clear', applicationKey: LEVER_KEY }, contentSender())).toEqual({ ok: true, data: {} });
    expect(await stored()).not.toHaveProperty(`run:${LEVER_KEY}`);
    expect(await fakeBrowser.storage.session.get('tabrun:7')).toEqual({});

    await put(worker, runState({ applicationKey: keyOf(1) }));
    await put(worker, runState({ applicationKey: keyOf(2) }), contentSender({ tab: { id: 9 } }));
    expect(await worker.deliver({ v: 1, type: 'runs/clear' }, pageSender('options.html'))).toEqual({ ok: true, data: { cleared: 2 } });
    expect(Object.keys(await stored()).filter((key) => key.startsWith('run:'))).toEqual([]);
    expect(Object.keys(await fakeBrowser.storage.session.get(null)).filter((key) => key.startsWith('tabrun:'))).toEqual([]);
    expect(await worker.deliver({ v: 1, type: 'runs/clear' }, contentSender())).toEqual({ ok: false, error: 'bad_sender' });
  });

  it('forgets a closed tab\'s pointer and keeps its RunState until it expires', async () => {
    const worker = await startTestWorker();
    await put(worker, runState());
    await fakeBrowser.tabs.onRemoved.trigger(7, { windowId: 1, isWindowClosing: false });
    await expect.poll(async () => fakeBrowser.storage.session.get('tabrun:7')).toEqual({});
    expect(await stored()).toHaveProperty(`run:${LEVER_KEY}`);
  });
});

// The record caps alone left one RunState free to reach about 9 MB (30 steps × 500 keys × 600 characters), nearly all
// of storage.local's 10 MiB quota, which settings and every other RunState share.
describe("a RunState's size", () => {
  const bytesOf = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length;
  const hex = (index: number, length = 16) => index.toString(16).padStart(length, '0');

  /** A RunState whose stored form (stamped with `now`) is exactly `size` bytes: written keys padded out over steps. */
  function sized(size: number, now: number, overrides: Partial<RunState> = {}): RunState {
    const state = runState({ startedAt: now, updatedAt: now, ...overrides });
    const full = Math.max(0, Math.floor((size - bytesOf(state) - 200) / 303));
    const keys = [...Array<string>(full).fill('k'.repeat(300)), 'k'];
    const filledFieldKeys: Record<string, FieldKey[]> = {};
    for (let i = 0; i < keys.length; i += 500) filledFieldKeys[hex(i / 500)] = keys.slice(i, i + 500) as FieldKey[];
    const padded = { ...state, filledFieldKeys };
    const last = filledFieldKeys[hex(Math.floor((keys.length - 1) / 500))]!;
    last[last.length - 1] = 'k'.repeat(1 + size - bytesOf(padded)) as FieldKey;
    expect(bytesOf(padded)).toBe(size);
    return padded;
  }

  it('fits the worst legitimate RunState with room to spare', async () => {
    const worker = await startTestWorker({ token: tokenRecord() });
    const now = worker.clock.now;
    // At the step guard: 25 written fields a step at the longest key the core builds (two cut slugs, a block, a
    // hash), 100 reveal edges, every canary at full length, every repeatable counter, four AI tasks a step.
    const key = (index: number) => `workday|${'s'.repeat(48)}~a1b2c3[9]|${'l'.repeat(48)}~d4e5f6|0123456789abcdef|${index}`;
    const steps = Array.from({ length: MAX_STEPS }, (_, step) => hex(step));
    const worst = runState({
      startedAt: now,
      updatedAt: now,
      stepSignature: steps[0]!,
      stepIndex: MAX_STEPS - 1,
      stepAttempts: Object.fromEntries(steps.map((step) => [step, 2])),
      filledFieldKeys: Object.fromEntries(steps.map((step) =>
        [step, Array.from({ length: 25 }, (_, index) => key(index) as FieldKey)])),
      repeatableCounters: Object.fromEntries(Array.from({ length: MAX_STEPS * 3 },
        (_, index) => [`${hex(index)}:experience`, { profile: 9, rendered: 9, addClicks: 9 }])),
      canarySet: Array.from({ length: 32 }, (_, index) => `${hex(index)}${'c'.repeat(104)}`),
      revealEdges: Array.from({ length: 100 }, (_, index) => [key(index), key(index + 100)]) as RunState['revealEdges'],
      aiTasks: Object.fromEntries(Array.from({ length: MAX_STEPS * 4 },
        (_, index) => [hex(index, 64), `0b9f2d3e-1c4a-4e8b-9a7d-${hex(index, 12)}`])),
      lastFill: { flagged: 25, blocked: 25, unresolved: 25 },
    });
    expect(bytesOf(worst)).toBeLessThan(MAX_RUN_STATE_BYTES * 0.75);
    expect(await put(worker, worst)).toEqual({ ok: true, data: { updatedAt: now } });
  });

  it('stores one at MAX_RUN_STATE_BYTES, as it would be stored', async () => {
    const worker = await startTestWorker();
    const state = sized(MAX_RUN_STATE_BYTES, worker.clock.now);
    expect(await put(worker, state)).toEqual({ ok: true, data: { updatedAt: worker.clock.now } });
    expect((await stored())[`run:${LEVER_KEY}`]).toEqual(state);
    expect(bytesOf((await stored())[`run:${LEVER_KEY}`])).toBe(MAX_RUN_STATE_BYTES);
  });

  it('refuses one a byte over with too_large, before the canary check, writing nothing', async () => {
    const worker = await startTestWorker({ token: tokenRecord() });
    const small = runState({ startedAt: worker.clock.now, updatedAt: worker.clock.now });
    expect(await put(worker, small)).toMatchObject({ ok: true });
    const before = { local: await stored(), session: await fakeBrowser.storage.session.get(null) };
    const profileReads = worker.tailorit.count('GET /api/autofill/profile');

    const over = sized(MAX_RUN_STATE_BYTES + 1, worker.clock.now, { canarySet: ['the word banana'], status: 'scan-step' });
    expect(await put(worker, over)).toEqual({ ok: false, error: 'too_large' });
    expect(await put(worker, over, contentSender({ tab: { id: 8 } }))).toEqual({ ok: false, error: 'too_large' });
    expect(await stored()).toEqual(before.local);
    expect(await fakeBrowser.storage.session.get(null)).toEqual(before.session);
    expect(worker.tailorit.count('GET /api/autofill/profile')).toBe(profileReads);
    expect(await get(worker)).toEqual({ ok: true, data: { runState: small } });
  });
});

// 2026-12-10 (wave 2 F3; the owner's D4: "Email verification stays manual ...; afterwards the run resumes by itself,
// including in the new tab the email link opens"; the investigation's pinpoint FX10): a document's start-up read
// (runstate/get `adopt`) in a tab holding no RunState of the application takes the run resting at the person's email
// step in another tab.
describe('the RunState carried to the tab the email link opens (wave 2 F3, D4)', () => {
  const adopt = (worker: TestWorker, sender: ReturnType<typeof contentSender>) =>
    worker.deliver({ v: 1, type: 'runstate/get', applicationKey: LEVER_KEY, adopt: true }, sender);
  const linkTab = contentSender({ tab: { id: 8 }, documentId: 'doc-link' });
  /** 2026-12-10 (FIX-1, the run-flow review's finding 6): the browser opens a tab (tabs.onCreated) a moment later, as
   *  the email's link does once the run paused; the worker notes when. */
  async function opened(worker: TestWorker, tabId = 8): Promise<void> {
    worker.clock.now += 1;
    await fakeBrowser.tabs.onCreated.trigger({ id: tabId, index: 0, pinned: false, highlighted: false, windowId: 1,
      active: false, incognito: false, selected: false, discarded: false, autoDiscardable: true, groupId: -1 } as never);
    await vi.waitFor(async () => expect(await fakeBrowser.storage.session.get(`opened:${tabId}`))
      .toEqual({ [`opened:${tabId}`]: worker.clock.now }));
  }

  it('is taken by the new tab at an email code or a sign-in wall, within RESUME_AUTO_MS, and the old tab holds it no more',
    async () => {
      for (const paused of [{ status: 'handoff', pauseReason: 'email-code', resumeStatus: 'validate' },
        { status: 'auth-needed', pauseReason: null, resumeStatus: 'scan-step' }] as const) {
        await fakeBrowser.storage.session.clear();
        await fakeBrowser.storage.local.clear();
        const worker = await startTestWorker();
        await put(worker, runState(paused));
        await opened(worker);
        // A plain read in the new tab (any later read of a document's) never takes it.
        expect(await get(worker, LEVER_KEY, linkTab)).toEqual({ ok: true, data: { runState: null } });
        expect(await adopt(worker, linkTab)).toMatchObject({ ok: true, data: { runState: { status: paused.status } } });
        expect(await get(worker, LEVER_KEY, linkTab)).toMatchObject({ ok: true, data: { runState: { status: paused.status } } });
        expect(await get(worker)).toEqual({ ok: true, data: { runState: null } });
        expect(await fakeBrowser.storage.session.get('tabrun:7')).toEqual({});
      }
    });

  it('is never taken from a run that works, rests elsewhere, was handed off from review, or is too old', async () => {
    const cases: Array<[string, Partial<RunState>, number]> = [
      ['working', { status: 'wait-transition' }, 0],
      ['at review', { status: 'review' }, 0],
      ['at a CAPTCHA', { status: 'handoff', pauseReason: 'captcha', resumeStatus: 'validate' }, 0],
      ['handed off from review', { status: 'handoff', pauseReason: 'email-code', resumeStatus: 'review' }, 0],
      ['too old', { status: 'handoff', pauseReason: 'email-code', resumeStatus: 'validate' }, RESUME_AUTO_MS + 1],
    ];
    for (const [name, state, later] of cases) {
      await fakeBrowser.storage.session.clear();
      await fakeBrowser.storage.local.clear();
      const worker = await startTestWorker();
      await put(worker, runState(state));
      await opened(worker);
      worker.clock.now += later;
      expect(await adopt(worker, linkTab), name).toEqual({ ok: true, data: { runState: null } });
      expect(await get(worker), name).toMatchObject({ ok: true, data: { runState: { applicationKey: LEVER_KEY } } });
    }
  });

  // 2026-12-10 (wave 2 F4; F3's open issue): the tab it left is told and marked, so its paused run never takes it back.
  it('tells the tab it left (run/carried to its frames), which never carries it back by itself', async () => {
    const worker = await startTestWorker();
    worker.fakes.frameAnswers = () => ({ ok: true, data: {} });
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: true }, contentSender());
    const paused = runState({ status: 'handoff', pauseReason: 'email-code', resumeStatus: 'validate' });
    await put(worker, paused);
    await opened(worker);
    expect(await adopt(worker, linkTab)).toMatchObject({ ok: true, data: { runState: { status: 'handoff' } } });
    await vi.waitFor(() => expect(sentToFrames(worker).filter((sent) => typeOfSent(sent) === 'run/carried'))
      .toEqual([{ tabId: 7, message: { v: 1, type: 'run/carried', applicationKey: LEVER_KEY },
        options: { frameId: 0, documentId: 'doc-1' } }]));
    expect(await fakeBrowser.storage.session.get('handed:7')).toEqual({ 'handed:7': LEVER_KEY });
    // A document of the old tab's loading meanwhile, while the run still rests at the code: it stays the link tab's.
    expect(await adopt(worker, contentSender({ documentId: 'doc-2' }))).toEqual({ ok: true, data: { runState: null } });
    expect(await get(worker, LEVER_KEY, linkTab)).toMatchObject({ ok: true, data: { runState: { status: 'handoff' } } });
    // A run the person starts there anew, stored from there: the mark goes, and the run is that tab's (as any put).
    await put(worker, runState({ status: 'scan-step' }), contentSender({ documentId: 'doc-2' }));
    expect(await fakeBrowser.storage.session.get('handed:7')).toEqual({});
    expect(await get(worker)).toMatchObject({ ok: true, data: { runState: { status: 'scan-step' } } });
    // A closed tab's mark goes with it.
    await put(worker, runState({ status: 'auth-needed' }));
    await opened(worker);
    expect(await adopt(worker, linkTab)).toMatchObject({ ok: true, data: { runState: { status: 'auth-needed' } } });
    expect(await fakeBrowser.storage.session.get('handed:7')).toEqual({ 'handed:7': LEVER_KEY });
    await fakeBrowser.tabs.onRemoved.trigger(7, { windowId: 1, isWindowClosing: false });
    await vi.waitFor(async () => expect(await fakeBrowser.storage.session.get('handed:7')).toEqual({}));
  });

  // 2026-12-10 (FIX-1, the run-flow review's finding 6): only into a tab opened after the run paused, and only from a
  // tab that still holds it (e2e 38-agent and 42-workday: a later test's new tab of the same application took the run an
  // earlier test's closed tab left paused, and signed in or kept Fill busy there).
  it('is never taken by a tab opened before the run paused, nor from a tab that closed', async () => {
    const worker = await startTestWorker();
    await opened(worker);
    worker.clock.now += 1;
    await put(worker, runState({ status: 'auth-needed' }));
    expect(await adopt(worker, linkTab)).toEqual({ ok: true, data: { runState: null } });
    expect(await get(worker)).toMatchObject({ ok: true, data: { runState: { status: 'auth-needed' } } });
    await fakeBrowser.tabs.onRemoved.trigger(7, { windowId: 1, isWindowClosing: false });
    await vi.waitFor(async () => expect(await fakeBrowser.storage.session.get('tabrun:7')).toEqual({}));
    await opened(worker, 9);
    expect(await adopt(worker, contentSender({ tab: { id: 9 }, documentId: 'doc-9' })))
      .toEqual({ ok: true, data: { runState: null } });
    expect(sentToFrames(worker).filter((sent) => typeOfSent(sent) === 'run/carried')).toEqual([]);
  });

  // 2026-12-10 (FIX-1, the privacy review's finding 3): only a top frame, or a claim frame below a wrapper of its own
  // origin, takes it: never an application framed on another site's page, nor a frame that claims nothing.
  it('is taken only by a top frame or a claim frame below a wrapper of its own origin', async () => {
    const worker = await startTestWorker();
    worker.fakes.frameAnswers = () => ({ ok: true, data: {} });
    const sub = (frameId: number) => contentSender({ tab: { id: 8 }, frameId, documentId: `doc-${frameId}` });
    await put(worker, runState({ status: 'auth-needed' }));
    await opened(worker);
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: false, wraps: true },
      contentSender({ tab: { id: 8 }, documentId: 'doc-top' }));
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: false, hasForm: true, claimed: true, embedded: true }, sub(3));
    expect(await adopt(worker, sub(3))).toEqual({ ok: true, data: { runState: null } });
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: false, hasForm: true }, sub(4));
    expect(await adopt(worker, sub(4))).toEqual({ ok: true, data: { runState: null } });
    expect(await adopt(worker, sub(5))).toEqual({ ok: true, data: { runState: null } });
    expect(await get(worker)).toMatchObject({ ok: true, data: { runState: { status: 'auth-needed' } } });
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: false, hasForm: true, claimed: true }, sub(6));
    expect(await adopt(worker, sub(6))).toMatchObject({ ok: true, data: { runState: { status: 'auth-needed' } } });
  });

  it('never carries a run into a private tab, nor one a private tab keeps', async () => {
    const worker = await startTestWorker();
    await put(worker, runState({ status: 'handoff', pauseReason: 'email-code', resumeStatus: 'validate' }));
    await opened(worker, 9);
    await opened(worker);
    const privateTab = contentSender({ tab: { id: 9, incognito: true }, documentId: 'doc-private' });
    expect(await adopt(worker, privateTab)).toEqual({ ok: true, data: { runState: null } });
    expect(await get(worker)).toMatchObject({ ok: true, data: { runState: { status: 'handoff' } } });
    // A private tab's own paused run stays its own (S-6): another tab finds none to take.
    const kept = contentSender({ tab: { id: 10, incognito: true }, documentId: 'doc-kept' });
    await put(worker, runState({ applicationKey: keyOf(5), status: 'auth-needed' }), kept);
    expect(await worker.deliver({ v: 1, type: 'runstate/get', applicationKey: keyOf(5), adopt: true }, linkTab))
      .toEqual({ ok: true, data: { runState: null } });
  });
});
