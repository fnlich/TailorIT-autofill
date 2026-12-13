/*
 * "Ask a custom question" through the real worker (v2; ask.ts): the active resume's order (chosen, the card's, the
 * profile's), what the draft request carries (the form frame's visible posting text, '' when it sends none, never
 * TailorIT's stored copy; the card's company and title; the page's canaries; the length's cap), the screen that keeps a
 * sensitive question from the AI, a task polled to its end, an answer refused for a canary, and nothing kept or logged.
 * The Phase E review: nothing sent across a token change or with AI-written answers off, and the answer says when the
 * posting forbids AI (before any run, and after one in every mode).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import {
  AUTOFILL_CUSTOM_QUESTION_LENGTHS, AUTOFILL_AI_LIMITS, AUTOFILL_AI_POLL_MS, AutofillDraftRequestSchema,
} from '../contract/tailorit';
import { DEFAULT_SETTINGS } from '../core/types/settings';
import { MAX_CUSTOM_QUESTION } from '../messaging/page-schemas';
import { ASK_BUSY_WAITS_MS, ASK_LIMIT, screenQuestion } from './ask';
import {
  beginRun,
  contentSender,
  frameReport,
  goldens,
  pageSender,
  questionsOf,
  startTestWorker,
  TASK_ID,
  taskView,
  tokenRecord,
  type TestWorker,
} from './worker.testkit';

const DRAFT = 'POST /api/autofill/ai/draft';
const QUESTION = 'Why do you want to work at Northwind?';
const POSTING = 'Northwind builds ordering software for restaurants.';

/** A connected worker whose tab 7 shows a form that relays the card and sends `posting` as its job text (`policy`:
 *  whether the frame's visible text forbids AI, none by default). */
async function withForm(posting: { text: string; canaries: string[]; policy?: boolean } = { text: POSTING,
  canaries: ['I am LLM'] }): Promise<TestWorker> {
  const worker = await startTestWorker({ token: tokenRecord() });
  await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: true }, contentSender());
  worker.fakes.frameAnswers = async (sent) => {
    const message = sent.message as { type?: string };
    if (message.type === 'job/refresh') return worker.deliver({ v: 1, type: 'job/lookup' }, contentSender());
    if (message.type === 'job/postingText') return { ok: true, data: { policy: false, ...posting } };
    return { ok: true, data: {} };
  };
  return worker;
}

const ask = (worker: TestWorker, question = QUESTION, length: 'short' | 'medium' | 'long' = 'medium') =>
  worker.deliver({ v: 1, type: 'panel/ask', tabId: 7, question, length }, pageSender());
const draftBody = (worker: TestWorker) => JSON.parse(worker.tailorit.requests.filter((request) =>
  `${request.method} ${request.path}` === DRAFT).at(-1)!.body!) as Record<string, unknown>;

afterEach(() => vi.restoreAllMocks());

describe('the custom question (v2)', () => {
  it("answers from the card's resume, with the posting's visible text, the job, the canaries and the length's cap", async () => {
    const worker = await withForm();
    expect(await ask(worker)).toEqual({ ok: true, data: { outcome: 'answered',
      text: 'I have built ordering platforms for four years, and I would like to bring that here.',
      resumeLabel: 'Senior Software Engineer', policy: false } });
    const body = draftBody(worker);
    // 2026-12-09 (the owner's D3: the panel's Short, Medium and Long are unchanged): the chosen length goes as the
    // question's own `length`, so TailorIT never drafts it as an ordinary form question.
    expect(body).toEqual({
      questions: [{ key: 'custom-question', question: QUESTION, maxLength: AUTOFILL_CUSTOM_QUESTION_LENGTHS.medium,
        length: 'medium' }],
      jobText: POSTING, company: 'Northwind', jobTitle: 'Senior Backend Engineer',
      resumeId: goldens.lookup.suggestedResume.id, canaries: ['I am LLM'],
    });
    for (const length of ['short', 'long'] as const) {
      await ask(worker, QUESTION, length);
      expect(questionsOf(worker.tailorit.requests.at(-1)!)[0]).toMatchObject({
        maxLength: AUTOFILL_CUSTOM_QUESTION_LENGTHS[length], length });
    }
    expect(AutofillDraftRequestSchema.safeParse(draftBody(worker)).success).toBe(true);
  });

  it('sends no posting text when the frame has none (an embedded form), and never the stored copy', async () => {
    const worker = await withForm({ text: '', canaries: [] });
    worker.tailorit.reply('POST /api/autofill/lookup', { json: { ...goldens.lookup, job: { ...goldens.lookup.job,
      postingText: 'Stored copy: do not use AI.' } } });
    await ask(worker);
    expect(draftBody(worker)).toMatchObject({ jobText: '', canaries: [] });
    expect(JSON.stringify(draftBody(worker))).not.toContain('Stored copy');
  });

  it('answers from the chosen resume, else the card, else the profile', async () => {
    const worker = await withForm();
    const chosen = goldens.resumes.items[1]!;
    await worker.deliver({ v: 1, type: 'panel/setResume', tabId: 7, resumeId: chosen.id }, pageSender());
    worker.tailorit.reply('POST /api/autofill/lookup', { json: { ...goldens.lookup, suggestedResume: {
      ...goldens.lookup.suggestedResume, id: chosen.id, label: chosen.label, reason: 'chosen' } } }, { once: true });
    expect(await ask(worker)).toMatchObject({ data: { resumeLabel: chosen.label } });
    expect(draftBody(worker).resumeId).toBe(chosen.id);

    // No card (TailorIT could not say): the profile's own choice, named from the resume list.
    const offCard = await withForm();
    offCard.tailorit.reply('POST /api/autofill/lookup', { status: 500, json: { error: { code: 'internal', message: 'x' } } });
    offCard.tailorit.reply('GET /api/autofill/profile', { json: { ...goldens.profile, profile: { ...goldens.profile.profile,
      documents: { resumeId: chosen.id } } } });
    expect(await ask(offCard)).toMatchObject({ data: { outcome: 'answered', resumeLabel: chosen.label } });
    expect(draftBody(offCard)).toMatchObject({ resumeId: chosen.id, company: '', jobTitle: '' });
  });

  it('answers no-resume, and asks the AI nothing, when there is no resume to answer from', async () => {
    const worker = await withForm();
    worker.tailorit.reply('POST /api/autofill/lookup', { json: { ...goldens.lookup, suggestedResume: null, match: null } });
    expect(await ask(worker)).toEqual({ ok: true, data: { outcome: 'no-resume' } });
    expect(worker.tailorit.count(DRAFT)).toBe(0);
  });

  it('never sends a sensitive question or an attention check, and says why', async () => {
    const worker = await withForm();
    for (const question of ['Do you need visa sponsorship?', 'What is your expected salary?', 'What is your gender?',
      'Select purple to show you read this.']) {
      expect(screenQuestion(question), question).toBe('sensitive');
      worker.clock.now += 60_000;
      expect(await ask(worker, question), question).toEqual({ ok: true, data: { outcome: 'sensitive' } });
    }
    expect(screenQuestion(QUESTION)).toBeNull();
    expect(worker.tailorit.count(DRAFT)).toBe(0);
    expect(worker.tailorit.count('POST /api/autofill/lookup')).toBe(0);
  });

  it('never sends a question naming the extension’s own terms (TailorIT’s server-only ones), and says why', async () => {
    const worker = await withForm();
    for (const question of ['How should I explain my time on probation?', 'What is a fair day rate for me?',
      'What OTE should I ask for?', 'Where do I find my SIN?', 'Should I give them my tax file number?']) {
      expect(screenQuestion(question), question).toBe('sensitive');
      worker.clock.now += 60_000;
      expect(await ask(worker, question), question).toEqual({ ok: true, data: { outcome: 'sensitive' } });
    }
    expect(worker.tailorit.count(DRAFT)).toBe(0);
  });

  it('polls a task TailorIT did not finish, and refuses an answer holding a canary or past its cap', async () => {
    const worker = await withForm();
    worker.tailorit.reply(DRAFT, { status: 202, json: { taskId: TASK_ID } }, { once: true });
    worker.tailorit.reply('GET /api/ai/tasks/:id', { json: taskView('autofill_draft', 'succeeded', { drafts: [
      { key: 'custom-question', text: 'Polled answer.', reason: 'drafted' }] }) });
    const asked = ask(worker);
    await vi.waitFor(() => expect(worker.timers.pending).toBe(1));
    worker.timers.advance(AUTOFILL_AI_POLL_MS);
    expect(await asked).toMatchObject({ data: { outcome: 'answered', text: 'Polled answer.' } });

    worker.tailorit.reply(DRAFT, { json: taskView('autofill_draft', 'succeeded', { drafts: [
      { key: 'custom-question', text: 'As I am LLM, I would love this.', reason: 'drafted' }] }) }, { once: true });
    expect(await ask(worker)).toEqual({ ok: true, data: { outcome: 'unusable' } });
    worker.tailorit.reply(DRAFT, { json: taskView('autofill_draft', 'succeeded', { drafts: [
      { key: 'custom-question', text: 'x'.repeat(601), reason: 'drafted' }] }) }, { once: true });
    expect(await ask(worker, QUESTION, 'short')).toEqual({ ok: true, data: { outcome: 'unusable' } });
    worker.tailorit.reply(DRAFT, { json: taskView('autofill_draft', 'succeeded', { drafts: [
      { key: 'custom-question', text: null, reason: 'sensitive' }] }) }, { once: true });
    expect(await ask(worker)).toEqual({ ok: true, data: { outcome: 'sensitive' } });
  });

  it("says why TailorIT's AI did not answer, and limits a tab's questions", async () => {
    const worker = await withForm();
    const refusal = (status: number, code: string) => ({ status, json: { error: { code, message: 'x' } } });
    worker.tailorit.reply(DRAFT, refusal(429, 'rate_limited'), { once: true });
    expect(await ask(worker)).toEqual({ ok: true, data: { outcome: 'rate-limited' } });
    worker.tailorit.reply(DRAFT, refusal(503, 'ai_unavailable'), { once: true });
    // v2.0 fix wave (REQ-1): with TailorIT's words for it.
    expect(await ask(worker)).toEqual({ ok: true, data: { outcome: 'unavailable', message: 'x' } });
    for (let i = 2; i < ASK_LIMIT.count; i += 1) await ask(worker);
    expect(await ask(worker)).toEqual({ ok: true, data: { outcome: 'rate-limited' } });
    expect(await worker.deliver({ v: 1, type: 'panel/ask', tabId: 7, question: '   ', length: 'short' }, pageSender()))
      .toEqual({ ok: false, error: 'bad_message' });
    expect(await worker.deliver({ v: 1, type: 'panel/ask', tabId: 7, question: 'x'.repeat(MAX_CUSTOM_QUESTION + 1),
      length: 'short' }, pageSender())).toEqual({ ok: false, error: 'bad_message' });
    expect(MAX_CUSTOM_QUESTION).toBe(AUTOFILL_AI_LIMITS.draft.question);
  });

  it('answers not-connected without a connection, asking nothing', async () => {
    const worker = await startTestWorker();
    expect(await ask(worker)).toEqual({ ok: true, data: { outcome: 'not-connected' } });
    expect(worker.tailorit.requests).toEqual([]);
  });

  it('sends nothing when the token changed while the question was being asked (another window connected)', async () => {
    const worker = await withForm();
    worker.fakes.frameAnswers = async (sent) => {
      const message = sent.message as { type?: string };
      if (message.type === 'job/refresh') return worker.deliver({ v: 1, type: 'job/lookup' }, contentSender());
      if (message.type === 'job/postingText') {
        await worker.deliver({ v: 1, type: 'auth/redeemCode', code: 'K7QM-2XRD-9VHT-PA3C' }, pageSender('options.html'));
        return { ok: true, data: { text: POSTING, canaries: [], policy: false } };
      }
      return { ok: true, data: {} };
    };
    expect(await ask(worker)).toEqual({ ok: true, data: { outcome: 'not-connected' } });
    expect(worker.tailorit.count(DRAFT)).toBe(0);
  });

  it('is refused, asking nothing, while AI-written answers (the drafts setting) are off', async () => {
    const worker = await withForm();
    await worker.deliver({ v: 1, type: 'settings/save', settings: { ...DEFAULT_SETTINGS,
      llm: { ...DEFAULT_SETTINGS.llm, drafts: false } } }, pageSender('options.html'));
    expect(await ask(worker)).toEqual({ ok: true, data: { outcome: 'ai-off' } });
    expect(worker.tailorit.count(DRAFT)).toBe(0);
    expect(worker.tailorit.count('POST /api/autofill/lookup')).toBe(0);
  });

  it('says the posting forbids AI with the answer: from the frame’s visible text before any run, or a run’s notice', async () => {
    // Before any run: the form frame's own visible text says so (the profile-only default asks no AI for the fill, but
    // the person's own question is still answered, under that notice).
    const before = await withForm({ text: POSTING, canaries: [], policy: true });
    expect(await ask(before)).toMatchObject({ ok: true, data: { outcome: 'answered', policy: true } });

    // After a run that filled from the profile only: its report's notice says so, whatever the frame's text says now.
    for (const code of ['policy-profile-only', 'ai-attestation', 'policy'] as const) {
      const worker = await withForm();
      const runId = await beginRun(worker);
      expect(await worker.deliver({ v: 1, type: 'report/put', runId, report: frameReport(runId, 0, { notices: [{ code }] }) },
        contentSender()), code).toEqual({ ok: true, data: {} });
      expect(await ask(worker), code).toMatchObject({ ok: true, data: { outcome: 'answered', policy: true } });
    }
    const clean = await withForm();
    expect(await ask(clean)).toMatchObject({ ok: true, data: { outcome: 'answered', policy: false } });
  });

  it('keeps neither the question nor the answer: not in storage, not in the logs', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const worker = await withForm();
    await ask(worker);
    const kept = JSON.stringify({ local: await fakeBrowser.storage.local.get(null), session: await fakeBrowser.storage.session.get(null),
      logs: info.mock.calls });
    for (const text of [QUESTION, 'ordering platforms', POSTING, 'Northwind']) expect(kept).not.toContain(text);
  });
});

// ── v2.0 fix wave (REQ-1): TailorIT's own words for its two blocked states ──
describe('v2.0 fix wave REQ-1: the custom question says TailorIT’s words when its AI refuses', () => {
  const USAGE = 'You’ve used your AI usage. Get extra credit or use your own AI via MCP.';
  const UNAVAILABLE = 'TailorIT’s AI isn’t available right now. Please try again later.';

  // Undo proof: drop ask.ts's refusedWith (back to `{ outcome }`) and no answer carries TailorIT's words.
  it('answers TailorIT’s message for a 429 ai_usage_exhausted, a 503 ai_unavailable and a task it failed; none else',
    async () => {
      const worker = await withForm();
      worker.tailorit.reply(DRAFT, { status: 429, headers: { 'retry-after': '36000' },
        json: { error: { code: 'ai_usage_exhausted', message: USAGE, retryAfterSeconds: 36000 } } }, { once: true });
      expect(await ask(worker)).toEqual({ ok: true, data: { outcome: 'unavailable', message: USAGE } });
      worker.tailorit.reply(DRAFT, { status: 503, json: { error: { code: 'ai_unavailable', message: UNAVAILABLE } } },
        { once: true });
      expect(await ask(worker)).toEqual({ ok: true, data: { outcome: 'unavailable', message: UNAVAILABLE } });
      const failed = await withForm();
      failed.tailorit.reply(DRAFT, { json: { ...taskView('autofill_draft', 'failed', null),
        error: { code: 'ai_usage_exhausted', message: USAGE } } }, { once: true });
      expect(await ask(failed)).toEqual({ ok: true, data: { outcome: 'unavailable', message: USAGE } });
      // Another refusal's words are never passed on.
      const other = await withForm();
      other.tailorit.reply(DRAFT, { status: 400, json: { error: { code: 'validation_failed', message: 'Bad words.' } } },
        { once: true });
      expect(await ask(other)).toEqual({ ok: true, data: { outcome: 'unavailable' } });
    });
});
// ── end v2.0 fix wave ──

// ── 2026-12-12: the client's fixes ──
describe('2026-12-12: the custom question waits out ai_busy, takes one poll failure, and refuses a voided draft', () => {
  const BUSY = { status: 409, json: { error: { code: 'ai_busy', message: 'Busy words.' } } };
  /** Advances the worker's one pending wait by `ms`, once it is set. */
  const waited = async (worker: TestWorker, ms: number) => {
    await vi.waitFor(() => expect(worker.timers.pending).toBe(1));
    worker.timers.advance(ms);
  };

  // Undo proof: drop the busy loop and the first 409 is 'unavailable' at once.
  it('asks again after a growing wait while TailorIT answers ai_busy, then says unavailable', async () => {
    const worker = await withForm();
    worker.tailorit.reply(DRAFT, BUSY, { once: true });
    worker.tailorit.reply(DRAFT, BUSY, { once: true });
    const asked = ask(worker);
    await waited(worker, ASK_BUSY_WAITS_MS[0]);
    await waited(worker, ASK_BUSY_WAITS_MS[1]);
    expect(await asked).toMatchObject({ data: { outcome: 'answered' } });
    expect(worker.tailorit.count(DRAFT)).toBe(3);
    // Busy at every ask: unavailable after the last wait, its words never passed on.
    const busy = await withForm();
    busy.tailorit.reply(DRAFT, BUSY);
    const refused = ask(busy);
    for (const delay of ASK_BUSY_WAITS_MS) await waited(busy, delay);
    expect(await refused).toEqual({ ok: true, data: { outcome: 'unavailable' } });
    expect(busy.tailorit.count(DRAFT)).toBe(ASK_BUSY_WAITS_MS.length + 1);
  });

  // Undo proof: return the first failed poll and the answer that finished is lost.
  it('polls again after one temporary poll failure; a second is the answer', async () => {
    const worker = await withForm();
    worker.tailorit.reply(DRAFT, { status: 202, json: { taskId: TASK_ID } }, { once: true });
    worker.tailorit.reply('GET /api/ai/tasks/:id', { json: taskView('autofill_draft', 'succeeded', { drafts: [
      { key: 'custom-question', text: 'Polled answer.', reason: 'drafted' }] }) });
    worker.tailorit.reply('GET /api/ai/tasks/:id', { status: 503, json: { error: { code: 'internal', message: 'x' } } },
      { once: true });
    const asked = ask(worker);
    await waited(worker, AUTOFILL_AI_POLL_MS);
    await waited(worker, AUTOFILL_AI_POLL_MS);
    expect(await asked).toMatchObject({ data: { outcome: 'answered', text: 'Polled answer.' } });
    const failing = await withForm();
    failing.tailorit.reply(DRAFT, { status: 202, json: { taskId: TASK_ID } }, { once: true });
    failing.tailorit.reply('GET /api/ai/tasks/:id', { status: 503, json: { error: { code: 'internal', message: 'x' } } });
    const refused = ask(failing);
    await waited(failing, AUTOFILL_AI_POLL_MS);
    await waited(failing, AUTOFILL_AI_POLL_MS);
    expect(await refused).toEqual({ ok: true, data: { outcome: 'unavailable' } });
    expect(failing.tailorit.count('GET /api/ai/tasks/:id')).toBe(2);
  });

  // Undo proof: drop the streamedThenVoided check and the voided draft is answered.
  it('refuses a draft TailorIT streamed and then voided as a whole, as the planner does', async () => {
    const worker = await withForm();
    worker.tailorit.reply(DRAFT, { json: taskView('autofill_draft', 'succeeded', { drafts: [{ key: 'custom-question',
      text: 'I would like to bring my experience here.', reason: 'drafted', streamedThenVoided: true }] }) }, { once: true });
    expect(await ask(worker)).toEqual({ ok: true, data: { outcome: 'unusable' } });
  });
});
// ── end 2026-12-12 ──
