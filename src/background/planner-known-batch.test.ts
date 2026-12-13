/*
 * 2026-12-12 (review): the run-start AI batch through the planner (planner.ts prestart, ai-tasks.ts RunAi). A field
 * that took the batch and whose answer does not fit it is asked by its next plan, which reads the run's profile-only
 * mark and the settings as they are then: never from the batch's end. The batch asks no expected salary, the sensitive
 * part loaded or not: its step asks it, with the person's target and in its field's pay frame. The core is scripted
 * (answeringCore); RunAi's half is ai-known-batch.test.ts. 2026-12-12 (review, round 3): AI-written answers turned off
 * in Settings shut the run's gate at once, though no frame polls. Undo proofs: each `it` names the rule whose removal
 * fails it.
 */
import { describe, expect, it, vi } from 'vitest';
import { applicationOf } from '../adapters';
import { AUTOFILL_AI_POLL_MS, type AutofillFormsKnownResponse } from '../contract/tailorit';
import type { AnswerItem } from '../core/plan/answers';
import { vocab } from '../core/plan/plan.testkit';
import type { PlanOutput } from '../core/plan/types';
import type { FieldKey, FieldSpec } from '../core/types/field';
import { DEFAULT_SETTINGS } from '../core/types/settings';
import type { UntrustedText } from '../core/types/text';
import type { CoreFunctions } from './core';
import { KNOWN_FORM_TTL_MS } from './known-forms';
import {
  beginRun, contentSender, fieldSpec, goldens, itemsOf, LEVER_URL, pageSender, skippedRow, startTestWorker, taskView,
  TASK_ID, tokenRecord, type TestWorker,
} from './worker.testkit';

const KEY = applicationOf(new URL(LEVER_URL))!.applicationKey;
const KNOWN = 'POST /api/autofill/forms/known';
const ANSWER = 'POST /api/autofill/ai/answer';
const TASK = 'GET /api/ai/tasks/:id';
const YEARS = 'How many years have you written Go?';
const SALARY = 'What is your desired salary?';

/** One of the job's known questions: a text box, as TailorIT keeps it (with no layout). */
const question = (id: number, label: string): AutofillFormsKnownResponse['questions'][number] => ({ id,
  questionKey: label.toLowerCase().replace(/[^a-z ]/g, ''), label, kind: 'text', options: [], optionSetHash: null,
  section: 'main', required: true, step: 1, position: id, source: 'submission', firstSeenAt: '2026-11-01T00:00:00.000Z',
  lastSeenAt: '2026-11-02T00:00:00.000Z' });

/**
 * planFrame scripted for answers: a text box whose label asks a question ("…?") and that has no answer yet is asked,
 * a number box in its layout, and an expected salary under the `all` scope with its pay context (the person's target
 * only once the sensitive part is loaded, which a plan of it needs first: with it not loaded, the target is none, as
 * the core's planPayByAi gives it; 2026-12-12 (review): its period an hour where the field's help asks an hourly rate,
 * as the core's payAskOf reads it, else a year). It asks whatever the request says (noAi too): the worker's screens
 * are tested.
 */
function answeringCore(): Pick<CoreFunctions, 'planFrame' | 'vocab'> {
  return {
    // The bundled vocabulary: the worker screens an `all` item with it (answerBatches).
    vocab: () => vocab,
    planFrame(input) {
      const wanted = new Set<string>(input.planKeys ?? input.specs.map((spec) => spec.key));
      const planned = input.specs.filter((spec) => wanted.has(spec.key));
      const output: PlanOutput = { writes: [], results: planned.map(skippedRow), awaiting: [], needsSensitive: false,
        persistableCanaries: [] };
      const asking = planned.filter((spec) => spec.kind === 'text' && spec.label.endsWith('?'));
      if (asking.some((spec) => spec.label === SALARY) && input.sensitiveState === 'not-loaded') {
        return { ...output, needsSensitive: true };
      }
      const answers: AnswerItem[] = [];
      for (const spec of asking) {
        if (input.ai?.answers?.has(spec.key) === true) continue;
        const item: AnswerItem = { key: spec.key, scope: 'standard', shape: 'text', kind: 'text',
          question: spec.label as UntrustedText, hint: '' as UntrustedText, section: '' as UntrustedText,
          optionSetHash: null, options: [], maxLength: null, format: spec.constraints.format === 'integer' ? 'integer' : null };
        answers.push(spec.label !== SALARY ? item : { ...item, scope: 'all', pay: { keepWithinPosted: false,
          target: input.sensitiveState === 'loaded' ? { min: 140_000, max: 140_000, period: 'year', currency: 'USD' } : null,
          posted: { min: 150_000, max: 185_000, period: 'year', currency: 'USD' },
          fieldPeriod: /\bhourly\b/i.test(spec.description) ? 'hour' : 'year' } });
        output.awaiting.push(spec.key);
      }
      return answers.length === 0 ? output : { ...output, ask: { tiebreaks: [], classify: [], answers } };
    },
  };
}

async function worker(questions: AutofillFormsKnownResponse['questions']): Promise<TestWorker> {
  const started = await startTestWorker({ token: tokenRecord(), core: answeringCore() });
  started.tailorit.reply(KNOWN, { json: { jobId: goldens.lookup.job.id, questions, answers: [] } });
  return started;
}

type Answer = { ok: boolean; data?: { awaiting: string[] } };

const plan = (test: TestWorker, runId: string, specs: FieldSpec[], extra: Record<string, unknown> = {}) =>
  test.deliver({ v: 1, type: 'plan/request', runId, pass: 0, specs, planKeys: specs.map((spec) => spec.key),
    canaries: [], notices: [], postingText: 'We build tools.', ...extra }, contentSender()) as Promise<Answer>;

const poll = (test: TestWorker, runId: string, keys: string[]) =>
  test.deliver({ v: 1, type: 'plan/poll', runId, keys }, contentSender()) as Promise<Answer>;

/** The items of every answer request so far, in order. */
const asked = (test: TestWorker) => test.tailorit.requests
  .filter((request) => `${request.method} ${request.path}` === ANSWER).map(itemsOf);

/** Moves the worker's clock and timers on, letting its fetches answer between steps. */
async function advance(test: TestWorker, ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 250) {
    test.clock.now += 250;
    test.timers.advance(250);
    for (let tick = 0; tick < 20; tick += 1) await Promise.resolve();
  }
}

describe('a field that took the run-start batch, its answer no fit for it (2026-12-12 review)', () => {
  /** A number box of the known question: it takes the run-start batch, whose answer ("5 years") is no number. */
  const BOX = fieldSpec(1, { label: YEARS, key: 'lever|main|years|none|0' as FieldKey,
    constraints: { format: 'integer' } });

  /** A run whose first plan asked the run-start batch (still running) and whose box took it; `finish` ends the batch
   *  with its answer and waits until the frame is told. */
  async function claimed(test: TestWorker) {
    let finished = false;
    test.tailorit.reply(TASK, () => ({ json: finished ? taskView('autofill_answer', 'succeeded', { answers: [{
      key: 'known|81', optionSetHash: null, index: null, text: '5 years', basis: 'resume', reason: 'answered' }] })
      : taskView('autofill_answer', 'running') }));
    // The run-start batch's task runs until the test ends it; any later ask is answered at once.
    test.tailorit.reply(ANSWER, (request) => (asked(test).length === 1 ? { status: 202, json: { taskId: TASK_ID } }
      : { json: taskView('autofill_answer', 'succeeded', { answers: itemsOf(request).map((item) => ({ key: item.key,
        optionSetHash: null, index: null, text: '12', basis: 'resume', reason: 'answered' })) }) }));
    const told = vi.spyOn(test.platform.tabs, 'sendToFrame');
    const runId = await beginRun(test, { applicationKey: KEY });
    const first = await plan(test, runId, [BOX]);
    // The batch asks the known question with no layout; the box waits for it rather than ask its own.
    expect(first.data?.awaiting).toEqual([BOX.key]);
    await vi.waitFor(() => expect(asked(test)).toEqual([[expect.objectContaining({ key: 'known|81' })]]));
    expect(asked(test)[0]![0]).not.toHaveProperty('format');
    const finish = async () => {
      finished = true;
      await advance(test, 2 * AUTOFILL_AI_POLL_MS);
      await vi.waitFor(() => expect(told.mock.calls.some(([, message]) =>
        (message as { type?: string }).type === 'plan/ready')).toBe(true));
      await advance(test, 1_000);
    };
    return { runId, finish };
  }

  // Undo proof: ask the box from the batch's end again (askLive) and it is asked, with the person's facts and resume,
  // after the run turned profile-only (the review's F2).
  it('asks nothing more once the run turned profile-only meanwhile', async () => {
    const test = await worker([question(81, YEARS)]);
    const { runId, finish } = await claimed(test);
    // A later pass found the posting forbids AI: its request says so, which marks the run (planner.ts profileOnly).
    await plan(test, runId, [fieldSpec(5)], { noAi: true });
    await finish();
    expect(asked(test)).toHaveLength(1);
    // The box's next plan is profile-only: it asks nothing either, and waits for nothing.
    expect((await poll(test, runId, [BOX.key])).data?.awaiting).toEqual([]);
    expect(test.core.calls.planFrame.at(-1)!.noAi).toBe(true);
    await advance(test, 1_000);
    expect(asked(test)).toHaveLength(1);
  });

  // Undo proof: drop the at-once ask of a field whose run-start answer does not fit it (ask()'s `claimed === null`)
  // and the box, waiting no more, is never asked.
  it('asks it by its next plan, in its own layout, while AI-written answers are on', async () => {
    const test = await worker([question(81, YEARS)]);
    const { runId, finish } = await claimed(test);
    await finish();
    // Not asked from the batch's end: it waits no more, and the frame's poll plans it again.
    expect(asked(test)).toHaveLength(1);
    expect((await poll(test, runId, [BOX.key])).data?.awaiting).toEqual([BOX.key]);
    await vi.waitFor(() => expect(asked(test)).toHaveLength(2));
    expect(asked(test)[1]).toEqual([expect.objectContaining({ key: BOX.key, format: 'integer' })]);
  });
});

describe('the run-start batch and an expected salary (2026-12-12 review)', () => {
  // Undo proof: drop prestart's filter of the items that carry pay (planner.ts) and the batch asks the expected salary
  // with no target, which its step asks again with the person's (or never, for a person who declined to name one): a
  // paid ask wasted.
  it('asks no expected salary ahead: its step asks it once, with the person’s target', async () => {
    const test = await worker([question(81, YEARS), question(91, SALARY)]);
    const runId = await beginRun(test, { applicationKey: KEY });
    await plan(test, runId, [fieldSpec(9)]);
    await vi.waitFor(() => expect(asked(test).length).toBeGreaterThan(0));
    await advance(test, 1_000);
    // The run-start batch: no pay context at all, and the known questions but the salary.
    expect(asked(test).flat().filter((item) => 'pay' in item)).toEqual([]);
    expect(asked(test)).toEqual([[expect.objectContaining({ key: 'known|81' })]]);
    // The salary's own step loads the sensitive part and asks it with the person's target.
    const salary = fieldSpec(2, { label: SALARY, key: 'lever|main|salary|none|0' as FieldKey });
    expect((await plan(test, runId, [salary])).data?.awaiting).toEqual([salary.key]);
    await vi.waitFor(() => expect(asked(test)).toHaveLength(2));
    expect(asked(test).flat().filter((item) => 'pay' in item)).toEqual([expect.objectContaining({ key: salary.key,
      pay: expect.objectContaining({ target: { min: 140_000, max: 140_000, period: 'year', currency: 'USD' } }) })]);
  });

  // Undo proof: drop prestart's filter of the items that carry pay (planner.ts) and, with the sensitive part loaded
  // already, the batch asks the expected salary in the known question's pay frame (it has no help text: a year), which
  // a field that asks an hourly rate never takes (claimable compares the frame): Sonnet asked for it twice.
  it('asks no expected salary ahead with the sensitive part loaded either: its step asks it, in its own frame',
    async () => {
      const test = await worker([]);
      // An earlier run of the job loaded the sensitive part, which the worker keeps with the profile.
      const first = await beginRun(test, { applicationKey: KEY });
      const earlier = fieldSpec(3, { label: SALARY, key: 'lever|main|salary-earlier|none|0' as FieldKey });
      await plan(test, first, [earlier]);
      await vi.waitFor(() => expect(asked(test)).toHaveLength(1));
      // The job's known questions now, read anew by the next run once the first read is no longer kept.
      test.tailorit.reply(KNOWN, { json: { jobId: goldens.lookup.job.id, questions: [question(81, YEARS),
        question(91, SALARY)], answers: [] } });
      test.clock.now += KNOWN_FORM_TTL_MS + 1;
      const runId = await beginRun(test, { applicationKey: KEY });
      await plan(test, runId, [fieldSpec(9)]);
      await vi.waitFor(() => expect(asked(test).length).toBeGreaterThan(1));
      await advance(test, 1_000);
      // The run-start batch was planned with the sensitive part loaded, and asks the known questions but the salary.
      const prestart = test.core.calls.planFrame.find((input) => input.planKeys?.includes('known|91' as FieldKey));
      expect(prestart?.sensitiveState).toBe('loaded');
      expect(asked(test).slice(1)).toEqual([[expect.objectContaining({ key: 'known|81' })]]);
      // The salary's own step asks it once, in its own pay frame: its help asks an hourly rate.
      const salary = fieldSpec(2, { label: SALARY, key: 'lever|main|salary|none|0' as FieldKey,
        description: 'Please enter an hourly rate.' });
      expect((await plan(test, runId, [salary])).data?.awaiting).toEqual([salary.key]);
      await vi.waitFor(() => expect(asked(test)).toHaveLength(3));
      expect(asked(test)[2]).toEqual([expect.objectContaining({ key: salary.key,
        pay: expect.objectContaining({ fieldPeriod: 'hour' }) })]);
      await advance(test, 1_000);
      expect(asked(test)).toHaveLength(3);
    });
});

describe('the run-start batch once AI-written answers are turned off in Settings (2026-12-12 review, round 3)', () => {
  // Undo proof: drop the planner's subscription to the settings' saves (planner.ts deps.settings.onSaved) and the
  // run-start task that then fails ai_failed is asked once more, though AI-written answers were turned off: no frame
  // polled, so the run's gate read the settings of its first plan (the round-2 checker's P2).
  it('asks it no more though no frame polls: the step’s own fields awaited nothing', async () => {
    const test = await worker([question(81, YEARS)]);
    let failed = false;
    test.tailorit.reply(ANSWER, { status: 202, json: { taskId: TASK_ID } });
    test.tailorit.reply(TASK, () => ({ json: taskView('autofill_answer', failed ? 'failed' : 'running') }));
    const runId = await beginRun(test, { applicationKey: KEY });
    // The step's field fills from the profile: nothing awaits the AI, so its frame never polls.
    expect((await plan(test, runId, [fieldSpec(9)])).data?.awaiting).toEqual([]);
    await vi.waitFor(() => expect(asked(test)).toEqual([[expect.objectContaining({ key: 'known|81' })]]));
    await advance(test, AUTOFILL_AI_POLL_MS);
    // The options page turns AI-written answers off; the task then fails ai_failed (one more ask, else).
    expect(await test.deliver({ v: 1, type: 'settings/save', settings: { ...DEFAULT_SETTINGS,
      llm: { ...DEFAULT_SETTINGS.llm, answers: false } } }, pageSender('options.html'))).toMatchObject({ ok: true });
    failed = true;
    await advance(test, 6 * AUTOFILL_AI_POLL_MS);
    for (let turn = 0; turn < 5; turn += 1) await new Promise((resolve) => setImmediate(resolve));
    expect(asked(test)).toHaveLength(1);
  });
});
