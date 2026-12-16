/*
 * 2026-12-15 (review; the owner: "For autofill, It won't use Skills and description on each role on work experience on
 * profiles. They will be fetched from resume."): Save my answer (row-actions.ts) is never offered on the person's
 * skills or a role's description, which the run's resume alone answers (core/resolver/categories.ts
 * takesSavedAnswers): a report that says the person edited one is not believed, the frame is never read and nothing is
 * PUT. The rest of Save my answer is phase6-worker.test.ts's.
 * Undo proofs: each `it` names the rule whose removal fails it.
 */
import { describe, expect, it } from 'vitest';
import type { FrameReport } from '../shared/report';
import { offersSave } from './row-actions';
import {
  beginRun, contentSender, fieldSpec, frameReport, pageSender, sentToFrames, skippedRow, startTestWorker, tokenRecord,
  typeOfSent, type TestWorker,
} from './worker.testkit';

const PUT = 'PUT /api/autofill/answers';
const PANEL = pageSender();
type Row = FrameReport['fields'][number];

/** A row the run left flagged and the person then edited, of `category`. */
const edited = (category: Row['category'], extra: Partial<Row> = {}): Row => ({ ...skippedRow(fieldSpec(1)),
  kind: 'textarea', category, status: 'flagged', reason: 'no-profile-value', needsUserAction: true,
  detail: { userEdited: true }, ...extra });

/** A frame whose report holds `row`, after a plan, so the run knows its company. */
async function reported(worker: TestWorker, row: Row): Promise<void> {
  await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: true }, contentSender());
  const runId = await beginRun(worker);
  await worker.deliver({ v: 1, type: 'plan/request', runId, pass: 0, specs: [fieldSpec(1)],
    planKeys: [fieldSpec(1).key], canaries: [], notices: [] }, contentSender());
  const report = frameReport(runId, 0, { fields: [row] });
  expect(await worker.deliver({ v: 1, type: 'report/put', runId, report }, contentSender()))
    .toEqual({ ok: true, data: {} });
}

describe('Save my answer on what the run’s resume alone answers (2026-12-15)', () => {
  // Undo proof: check the class alone in offersSave (CLASS_POLICIES, as before) and the first loop offers it.
  it('is never offered on the person’s skills or a role’s description; a question the profile answers still', () => {
    for (const category of ['skills.list', 'skills.experienceWith', 'experience.description'] as const) {
      expect(offersSave(edited(category)), category).toBe(false);
    }
    for (const category of ['unknown', 'experience.yearsIn', 'skills.certifications'] as const) {
      expect(offersSave(edited(category)), category).toBe(true);
    }
  });

  // Undo proof: the same; the skills row is then read from the frame and PUT.
  it('reads nothing from the frame and PUTs nothing for a skills row the person edited', async () => {
    const answered = () => ({ ok: true, data: { optionSetHash: 'none',
      answer: { kind: 'text', text: 'Python, Django' } } });
    const worker = await startTestWorker({ token: tokenRecord() });
    const skills = edited('skills.list', { label: 'Skills' });
    await reported(worker, skills);
    worker.fakes.frameAnswers = answered;
    expect(await worker.deliver({ v: 1, type: 'panel/saveAnswer', tabId: 7, frameId: 0, fieldKey: skills.key }, PANEL))
      .toEqual({ ok: false, error: 'expired' });
    expect(sentToFrames(worker).filter((sent) => typeOfSent(sent) === 'answer/read')).toEqual([]);
    expect(worker.tailorit.count(PUT)).toBe(0);
    // The same row of a question the profile answers is read and PUT.
    const other = await startTestWorker({ token: tokenRecord() });
    const office = edited('unknown', { label: 'Which of our offices would you visit first?' });
    await reported(other, office);
    other.fakes.frameAnswers = answered;
    expect(await other.deliver({ v: 1, type: 'panel/saveAnswer', tabId: 7, frameId: 0, fieldKey: office.key }, PANEL))
      .toEqual({ ok: true, data: { outcome: 'saved' } });
    expect(other.tailorit.count(PUT)).toBe(1);
  });
});
