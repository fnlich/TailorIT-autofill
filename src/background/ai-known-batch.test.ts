/*
 * v1.3 B: the run-start AI batch in RunAi (ai-tasks.ts prefetch): its items asked at once under their own keys; a later
 * plan's item of the same question takes the answer while the batch is still in flight (its option's index the
 * field's own), is told when it lands, and is asked anew when the batch failed or (2026-12-12) once the answer is in and
 * does not fit its cap or its layout; a known label cut at KNOWN_LABEL_MAX is matched by its words before the cut.
 * 2026-12-12 (review): a box in MM/DD/YYYY or DD/MM/YYYY is asked itself; one the answer does not fit is asked by its
 * next plan, under that plan's settings (the planner's half: planner-known-batch.test.ts). 2026-12-12 (review, round
 * 3): one that took a batch its gate stopped waits no more, with no answer, as the batch's own items. Undo proofs: each
 * `it` names the rule whose removal fails it.
 */
import { describe, expect, it } from 'vitest';
import type { AutofillAnswer } from '../contract/tailorit';
import type { AnswerItem } from '../core/plan/answers';
import { vocab } from '../core/plan/plan.testkit';
import { sha256Hex } from '../core/text/sha256';
import type { FieldKey } from '../core/types/field';
import { DEFAULT_SETTINGS } from '../core/types/settings';
import type { UntrustedText } from '../core/types/text';
import { claimable, claimedVerdict, createAiTasks, createRunAi, type AiTaskIds } from './ai-tasks';
import { KNOWN_LABEL_MAX } from './known-forms';
import type { ServerClient, ServerResult } from './server-client';
import { manualTimers } from './timers';
import { taskView } from './worker.testkit';

const u = (text: string) => text as UntrustedText;
const HASH = '0e7f3a9c5b1d2468';
const CONTEXT = { jobText: 'We build tools.', company: 'Northwind', jobTitle: 'Engineer', resumeId: null };
const LLM = { ...DEFAULT_SETTINGS.llm, answers: true };
const choice = (key: string, first = 0): AnswerItem => ({ key: key as FieldKey, scope: 'standard', shape: 'choice',
  kind: 'radio', question: u('Do you enjoy camping?'), hint: u(''), section: u(''), optionSetHash: HASH,
  options: ['Yes', 'No'].map((label, index) => ({ index: index + first, label: u(label), labelHash: sha256Hex(label) })),
  maxLength: null, format: null });
const text = (key: string, maxLength: number | null): AnswerItem => ({ ...choice(key), shape: 'text', kind: 'text',
  question: u('What is your favourite trail?'), optionSetHash: null, options: [], maxLength });

function memoryIds(): AiTaskIds {
  const held = new Map<string, string>();
  return { get: async (hash) => held.get(hash) ?? null, note: async (hash, id) => void held.set(hash, id),
    forget: async (hash) => void held.delete(hash) };
}

/** An answer server whose tasks finish when the test says, each with an answer for every item it was asked (the
 *  first option, or `said`), or as a failure. */
function server(said = 'The ridge trail') {
  const asked: Array<{ items: Array<{ key: string; options: Array<{ index: number }>; format?: string }> }> = [];
  const pending: Array<(outcome: 'ok' | 'fail') => void> = [];
  const api: Pick<ServerClient, 'aiPick' | 'aiClassify' | 'aiDraft' | 'aiAnswer' | 'aiTask'> = {
    aiPick: async () => ({ ok: false, failure: 'not-found' }),
    aiClassify: async () => ({ ok: false, failure: 'not-found' }),
    aiDraft: async () => ({ ok: false, failure: 'not-found' }),
    aiAnswer: (body) => {
      const sent = body as unknown as (typeof asked)[number];
      asked.push(sent);
      return new Promise<ServerResult<never>>((resolve) => pending.push((outcome) => {
        if (outcome === 'fail') return resolve({ ok: false, failure: 'server-error', status: 500 });
        const answers: AutofillAnswer[] = sent.items.map((item) => ({ key: item.key, optionSetHash: item.options.length > 0
          ? HASH : null, index: item.options[0]?.index ?? null, text: item.options.length > 0 ? null : said,
        basis: 'resume', reason: 'answered' }));
        resolve({ ok: true, value: { done: true, task: taskView('autofill_answer', 'succeeded', { answers }) } } as never);
      }));
    },
    aiTask: async () => ({ ok: false, failure: 'not-found' }),
  };
  return { api, asked, pending };
}

const settle = async () => {
  for (let at = 0; at < 40; at += 1) await Promise.resolve();
};

function runOf(api: ReturnType<typeof server>['api']) {
  const ready: string[][] = [];
  const run = createRunAi(createAiTasks({ server: api, timers: manualTimers(), now: () => 0 }), memoryIds(), vocab,
    (keys) => ready.push([...keys]));
  return { run, ready };
}

describe('the run-start AI batch (v1.3 B)', () => {
  // Undo proof: drop the claim in ask() and the field's item is asked as a second task.
  it('lets a field take the prefetched answer while its batch flies: no second request, its own option, told when it lands', async () => {
    const fake = server();
    const { run, ready } = runOf(fake.api);
    expect(run.prefetch!([choice('known|72')], { specs: [], canaries: [], draft: CONTEXT }, LLM)).toBe(1);
    await settle();
    expect(fake.asked.map((body) => body.items.map((item) => item.key))).toEqual([['known|72']]);
    // The field shows the same question, its options one place on (a placeholder first).
    const field = choice('greenhouse|main|camping|h|0', 1);
    run.ask({ tiebreaks: [], classify: [], answers: [field] }, [field.key], { specs: [], canaries: [], draft: CONTEXT },
      LLM, 1);
    await settle();
    expect(fake.asked).toHaveLength(1);
    expect(run.state(field.key)).toBe('waiting');
    fake.pending[0]!('ok');
    await settle();
    expect(run.state(field.key)).toBe('done');
    expect(run.answers.answers!.get(field.key)).toMatchObject({ key: field.key, kind: 'choice', index: 1,
      labelHash: sha256Hex('Yes') });
    expect(ready.flat()).toContain(field.key);
    // Once in, another field of the same question takes it at once.
    const again = choice('greenhouse|main|camping|h|1', 5);
    run.ask({ tiebreaks: [], classify: [], answers: [again] }, [again.key], { specs: [], canaries: [], draft: CONTEXT },
      LLM, 1);
    expect(run.state(again.key)).toBe('done');
    expect(run.answers.answers!.get(again.key)).toMatchObject({ index: 5 });
    expect(fake.asked).toHaveLength(1);
  });

  // Undo proof: drop usablePrefetched and the field takes the failure.
  it('asks a field anew when the batch failed', async () => {
    const fake = server();
    const { run } = runOf(fake.api);
    run.prefetch!([choice('known|72')], { specs: [], canaries: [], draft: CONTEXT }, LLM);
    await settle();
    fake.pending[0]!('fail');
    await run.idle();
    const field = choice('greenhouse|main|camping|h|0', 1);
    run.ask({ tiebreaks: [], classify: [], answers: [field] }, [field.key], { specs: [], canaries: [], draft: CONTEXT },
      LLM, 1);
    await settle();
    expect(fake.asked.map((body) => body.items.map((item) => item.key))).toEqual([['known|72'], [field.key]]);
  });

  // 2026-12-12: undo proof: put capFits back (or match by layout) and the narrower boxes are asked a second time while
  // the batch flies; drop release and the ones the answer does not fit wait for nothing. 2026-12-12 (review): ask them
  // from the batch's end again (askLive) and they are asked before their next plan.
  it('lets a text box wait for the batch whatever its cap and layout, and asks it anew by its next plan once the answer does not fit',
    async () => {
      const fake = server();
      const { run, ready } = runOf(fake.api);
      const context = { specs: [], canaries: [], draft: CONTEXT };
      run.prefetch!([text('known|80', null)], context, LLM);
      await settle();
      const roomy = text('greenhouse|main|trail|none|0', 40);
      const tiny = text('greenhouse|main|trail|none|1', 5);
      const number: AnswerItem = { ...text('greenhouse|main|trail|none|2', null), format: 'integer' };
      const keys = [roomy.key, tiny.key, number.key];
      run.ask({ tiebreaks: [], classify: [], answers: [roomy, tiny, number] }, keys, context, LLM, 1);
      await settle();
      expect(fake.asked).toHaveLength(1);
      expect(keys.map((key) => run.state(key))).toEqual(['waiting', 'waiting', 'waiting']);
      fake.pending[0]!('ok');
      await settle();
      expect(run.state(roomy.key)).toBe('done');
      expect(run.answers.answers!.get(roomy.key)).toMatchObject({ kind: 'text', text: 'The ridge trail' });
      // Past the tiny box's cap, and no number: those two wait no more, with no answer, and the frame is told; nothing
      // is asked before their next plan.
      expect([run.state(tiny.key), run.state(number.key)]).toEqual(['done', 'done']);
      expect([tiny.key, number.key].map((key) => run.answers.answers!.get(key))).toEqual([undefined, undefined]);
      expect(ready.flat()).toEqual(expect.arrayContaining([tiny.key, number.key]));
      expect(fake.asked).toHaveLength(1);
      // Their next plan (the planner's, as the frame polls) asks them themselves, once, and they wait for that.
      run.settle([tiny.key, number.key]);
      run.ask({ tiebreaks: [], classify: [], answers: [tiny, number] }, [tiny.key, number.key], context, LLM, 1);
      await settle();
      expect(fake.asked.map((body) => body.items.map((item) => item.key))).toEqual([['known|80'], [tiny.key, number.key]]);
      expect([run.state(tiny.key), run.state(number.key)]).toEqual(['waiting', 'waiting']);
      fake.pending[1]!('ok');
      await settle();
      expect([run.state(tiny.key), run.state(number.key)]).toEqual(['done', 'done']);
      // Once in, a text that fits a box is taken by it at once, whatever the box's cap.
      const wide = text('greenhouse|main|trail|none|3', 40);
      run.ask({ tiebreaks: [], classify: [], answers: [wide] }, [wide.key], context, LLM, 1);
      expect(run.answers.answers!.get(wide.key)).toMatchObject({ kind: 'text', text: 'The ridge trail' });
      expect(fake.asked).toHaveLength(2);
    });

  // 2026-12-15 (review): undo proof: drop the count of UTF-16 code units from claimedVerdict and the box of 118 takes
  // the answer of 118 code points whose emoji makes it 119 units, which its plan then refuses (plan/answers.ts
  // answerRefusal: maxlength-exceeded) rather than ask it in its own cap.
  it('never lets a box take a run-start answer longer in UTF-16 code units than its maxlength, an emoji counting two',
    async () => {
      const said = `${'a'.repeat(117)}😀`;
      expect([[...said].length, said.length]).toEqual([118, 119]);
      const fake = server(said);
      const { run, ready } = runOf(fake.api);
      const context = { specs: [], canaries: [], draft: CONTEXT };
      const known = text('known|80', null);
      run.prefetch!([known], context, LLM);
      await settle();
      const exact = text('greenhouse|main|trail|none|0', 118);
      const roomy = text('greenhouse|main|trail|none|1', 119);
      run.ask({ tiebreaks: [], classify: [], answers: [exact, roomy] }, [exact.key, roomy.key], context, LLM, 1);
      await settle();
      expect(fake.asked).toHaveLength(1);
      fake.pending[0]!('ok');
      await settle();
      expect(run.answers.answers!.get(roomy.key)).toMatchObject({ kind: 'text', text: said });
      // The box of 118 waits no more, with no answer, and the frame is told: its next plan asks it in its own cap.
      expect(run.state(exact.key)).toBe('done');
      expect(run.answers.answers!.get(exact.key)).toBeUndefined();
      expect(ready.flat()).toContain(exact.key);
      const verdict = { key: known.key, kind: 'text' as const, text: said, basis: 'resume' as const, taskId: 'task-1' };
      expect(claimedVerdict(verdict, known, exact)).toBeNull();
      expect(claimedVerdict(verdict, known, roomy)).toEqual({ ...verdict, key: roomy.key });
      // A box with no maxlength of its own takes TailorIT's cap, in code points (ANSWER_TEXT_MAX).
      expect(claimedVerdict(verdict, known, text('greenhouse|main|trail|none|2', null))).not.toBeNull();
    });

  // 2026-12-12 (review): undo proof: ask from the batch's end again (askLive) and the box is asked though AI-written
  // answers went off (or the run turned profile-only) after it took the batch.
  it('asks a box the answer does not fit nothing when its next plan asks with AI-written answers off', async () => {
    const fake = server();
    const { run } = runOf(fake.api);
    const context = { specs: [], canaries: [], draft: CONTEXT };
    run.prefetch!([text('known|80', null)], context, LLM);
    await settle();
    const number: AnswerItem = { ...text('greenhouse|main|trail|none|2', null), format: 'integer' };
    run.ask({ tiebreaks: [], classify: [], answers: [number] }, [number.key], context, LLM, 1);
    await settle();
    fake.pending[0]!('ok');
    await settle();
    expect(run.state(number.key)).toBe('done');
    // A profile-only run's plans ask with every step off (planner.ts withAnswers), as do the settings turned off.
    run.settle([number.key]);
    run.ask({ tiebreaks: [], classify: [], answers: [number] }, [number.key], context, { ...LLM, answers: false }, 1);
    await run.idle();
    expect(fake.asked).toHaveLength(1);
    expect(run.answers.answers!.get(number.key)).toEqual({ key: number.key, kind: 'none',
      why: 'llm-disabled-for-category' });
  });

  // 2026-12-12 (review): undo proof: let release end the wait whatever batch it is for and the box, asked since in a
  // batch of its own, waits for nothing once the run-start answer is in (its next plan then asks it again).
  it('keeps a box asked since in a batch of its own waiting for that batch when the run-start answer does not fit it',
    async () => {
      const fake = server();
      const { run } = runOf(fake.api);
      const context = { specs: [], canaries: [], draft: CONTEXT };
      run.prefetch!([text('known|80', null)], context, LLM);
      await settle();
      const number: AnswerItem = { ...text('greenhouse|main|trail|none|2', null), format: 'integer' };
      run.ask({ tiebreaks: [], classify: [], answers: [number] }, [number.key], context, LLM, 1);
      await settle();
      expect(run.state(number.key)).toBe('waiting');
      // A later scan reads its question anew: no run-start question's now, so it is asked itself.
      const reread: AnswerItem = { ...number, question: u('How many trails have you hiked?') };
      run.ask({ tiebreaks: [], classify: [], answers: [reread] }, [number.key], context, LLM, 1);
      await settle();
      expect(fake.asked.map((body) => body.items.map((item) => item.key))).toEqual([['known|80'], [number.key]]);
      fake.pending[0]!('ok');
      await settle();
      // "The ridge trail" is no number: the box waits on, for its own batch.
      expect(run.state(number.key)).toBe('waiting');
      fake.pending[1]!('ok');
      await settle();
      expect(run.state(number.key)).toBe('done');
      expect(fake.asked).toHaveLength(2);
    });

  // 2026-12-12 (review): undo proof: drop AMBIGUOUS_DATES from claimable and the DD/MM/YYYY box waits for the
  // run-start answer "03/04/2027", asked in no layout (4 March, as the US writes it), and takes it as 3 April.
  it('asks a box in MM/DD/YYYY or DD/MM/YYYY itself, in its layout, never taking an answer asked in none', async () => {
    const fake = server('03/04/2027');
    const { run } = runOf(fake.api);
    const context = { specs: [], canaries: [], draft: CONTEXT };
    const known: AnswerItem = { ...text('known|84', null), question: u('Earliest start date') };
    const at = (key: string, format: AnswerItem['format']): AnswerItem => ({ ...known, key: key as FieldKey, format });
    const dayFirst = at('workable|main|start|none|0', 'DD/MM/YYYY');
    const monthFirst = at('workable|main|start|none|1', 'MM/DD/YYYY');
    const month = at('workable|main|start|none|2', 'MM/YYYY');
    // A month, an ISO date and a number read one way: those still take it (claimedVerdict checks the answer).
    for (const format of ['MM/YYYY', 'date', 'integer'] as const) {
      expect(claimable(known, at('f', format)), format).toBe(true);
    }
    expect(claimable({ ...known, format: 'DD/MM/YYYY' }, dayFirst)).toBe(true);
    run.prefetch!([known], context, LLM);
    await settle();
    const keys = [dayFirst.key, monthFirst.key, month.key];
    run.ask({ tiebreaks: [], classify: [], answers: [dayFirst, monthFirst, month] }, keys, context, LLM, 1);
    await settle();
    // The two day-and-month boxes are asked at once, each in its own layout; the month box waits for the batch.
    expect(fake.asked.map((body) => body.items.map((item) => [item.key, item.format ?? null]))).toEqual([
      [['known|84', null]], [[dayFirst.key, 'DD/MM/YYYY'], [monthFirst.key, 'MM/DD/YYYY']]]);
    expect(keys.map((key) => run.state(key))).toEqual(['waiting', 'waiting', 'waiting']);
    fake.pending[0]!('ok');
    await settle();
    // The run-start answer stands for neither: each waits for its own.
    expect([dayFirst.key, monthFirst.key].map((key) => [run.state(key), run.answers.answers!.get(key)]))
      .toEqual([['waiting', undefined], ['waiting', undefined]]);
  });

  // 2026-12-12: undo proof: compare the whole label (sameQuestion's cut) and the field is asked again.
  it('lets a field take the answer of a known question whose label was cut, by its words before the cut', async () => {
    const fake = server();
    const { run } = runOf(fake.api);
    const context = { specs: [], canaries: [], draft: CONTEXT };
    const long = `Tell us about a trail you have hiked, ${'what you saw along the way and what made it memorable, '
      .repeat(8)}and why.`;
    expect([...long].length).toBeGreaterThan(KNOWN_LABEL_MAX);
    const cut = u([...long].slice(0, KNOWN_LABEL_MAX).join('').trimEnd());
    run.prefetch!([{ ...text('known|82', null), question: cut }], context, LLM);
    await settle();
    const field = { ...text('greenhouse|main|story|none|0', 400), question: u(long) };
    // A known question that is only the start of the field's (no cut) is another question.
    const short = { ...text('greenhouse|main|story|none|1', 400), question: u(long.slice(0, 40)) };
    run.ask({ tiebreaks: [], classify: [], answers: [field] }, [field.key], context, LLM, 1);
    await settle();
    expect(fake.asked).toHaveLength(1);
    fake.pending[0]!('ok');
    await settle();
    expect(run.answers.answers!.get(field.key)).toMatchObject({ kind: 'text', text: 'The ridge trail' });
    const other = runOf(fake.api);
    other.run.prefetch!([{ ...text('known|83', null), question: short.question }], context, LLM);
    await settle();
    other.run.ask({ tiebreaks: [], classify: [], answers: [field] }, [field.key], context, LLM, 1);
    await settle();
    expect(fake.asked.slice(1).map((body) => body.items.map((item) => item.key))).toEqual([['known|83'], [field.key]]);
  });

  // 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
  // profiles. They will be fetched from resume."): undo proof: drop the resume from prefetchedFor (signatureOf,
  // claimable) and the field planned with the person's other resume takes the answer asked with the first.
  it('lets a field take the run-start answer only when its plan read the same resume', async () => {
    const fake = server();
    const { run } = runOf(fake.api);
    const tailored = { ...CONTEXT, resumeId: 'resume-tailored' };
    run.prefetch!([choice('known|72')], { specs: [], canaries: [], draft: tailored }, LLM);
    await settle();
    // The person changed the run's resume: the field is asked itself, by the draft context's resume...
    const field = choice('greenhouse|main|camping|h|0', 1);
    run.ask({ tiebreaks: [], classify: [], answers: [field] }, [field.key], { specs: [], canaries: [],
      draft: { ...CONTEXT, resumeId: 'resume-default' } }, LLM, 1);
    await settle();
    expect(fake.asked.map((body) => body.items.map((item) => item.key))).toEqual([['known|72'], [field.key]]);
    fake.pending[1]!('ok');
    await settle();
    // ...or by the context's own, which comes first (two tasks in flight per run: the field's is done).
    const named = choice('greenhouse|main|camping|h|1', 1);
    run.ask({ tiebreaks: [], classify: [], answers: [named] }, [named.key], { specs: [], canaries: [], draft: tailored,
      resumeId: 'resume-default' }, LLM, 1);
    await settle();
    expect(fake.asked.map((body) => body.items.map((item) => item.key))).toEqual([['known|72'], [field.key],
      [named.key]]);
    // The same resume: it takes the run-start answer, no request.
    const same = choice('greenhouse|main|camping|h|2', 1);
    run.ask({ tiebreaks: [], classify: [], answers: [same] }, [same.key], { specs: [], canaries: [], draft: tailored },
      LLM, 1);
    await settle();
    expect(fake.asked).toHaveLength(3);
    expect(run.state(same.key)).toBe('waiting');
  });

  it('asks nothing with AI-written answers off, or without the job context', () => {
    const fake = server();
    const { run } = runOf(fake.api);
    expect(run.prefetch!([choice('known|72')], { specs: [], canaries: [], draft: CONTEXT },
      { ...LLM, answers: false })).toBe(0);
    expect(run.prefetch!([choice('known|72')], { specs: [], canaries: [] }, LLM)).toBe(0);
    expect(fake.asked).toEqual([]);
  });

  // 2026-12-12 (review, round 3): undo proof: give the fields that took a batch its gate stopped what came in again
  // (settleClaims' `off`) and the field is answered llm-invalid-output, a failure no later plan asks again.
  it('lets a field that took a run-start batch its gate then stopped wait no more, with no answer; its next plan asks it',
    async () => {
      const fake = server();
      let answersOn = true;
      const ready: string[][] = [];
      const run = createRunAi(createAiTasks({ server: fake.api, timers: manualTimers(), now: () => 0 }), memoryIds(),
        vocab, (keys) => ready.push([...keys]), undefined, (kind) => kind !== 'answer' || answersOn);
      const context = { specs: [], canaries: [], draft: CONTEXT };
      run.prefetch!([choice('known|72')], context, LLM);
      await settle();
      const field = choice('greenhouse|main|camping|h|0', 1);
      run.ask({ tiebreaks: [], classify: [], answers: [field] }, [field.key], context, LLM, 1);
      expect(run.state(field.key)).toBe('waiting');
      // AI-written answers are turned off while the batch flies; it then fails.
      answersOn = false;
      fake.pending[0]!('fail');
      await run.idle();
      expect(run.state(field.key)).toBe('done');
      expect([field.key, 'known|72' as FieldKey].map((key) => run.answers.answers!.get(key))).toEqual([undefined,
        undefined]);
      expect(ready.flat()).toContain(field.key);
      // Its next plan, the step on again, asks it itself: no batch of the run's start is left to take.
      answersOn = true;
      run.settle([field.key]);
      run.ask({ tiebreaks: [], classify: [], answers: [field] }, [field.key], context, LLM, 1);
      await settle();
      expect(fake.asked.map((body) => body.items.map((item) => item.key))).toEqual([['known|72'], [field.key]]);
      expect(run.state(field.key)).toBe('waiting');
    });

  // 2026-12-12 (review): undo proof: drop prefetch's read of the run's gate (ai-tasks.ts `mayAsk('answer')`) and the
  // batch is queued (only its submit stopped), and the run counts as one that asked TailorIT's AI.
  it('asks nothing once the run’s gate is shut for answers (the run marked profile-only, or answers off since)',
    async () => {
      const fake = server();
      const gated: string[] = [];
      const run = createRunAi(createAiTasks({ server: fake.api, timers: manualTimers(), now: () => 0 }), memoryIds(),
        vocab, undefined, undefined, (kind) => {
          gated.push(kind);
          return kind !== 'answer';
        });
      expect(run.prefetch!([choice('known|72')], { specs: [], canaries: [], draft: CONTEXT }, LLM)).toBe(0);
      await settle();
      expect(gated).toEqual(['answer']);
      expect(fake.asked).toEqual([]);
      expect(run.used()).toBe(false);
    });
});
