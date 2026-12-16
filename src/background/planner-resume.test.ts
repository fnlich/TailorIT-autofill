/*
 * 2026-12-15 (review; the owner: "For autofill, It won't use Skills and description on each role on work experience
 * on profiles. They will be fetched from resume."): the run's resume in the planner's AI asks and its reads of other
 * jobs' answers. A Change a poll follows is asked again with the new resume (withResume: the draft context names it
 * too), never read again by the old resume's batch name; a resume edited under the same id names a rerun's batches
 * anew (the digest of its facts: factsOf, ai-tasks.ts factsDigestOf); and readOpen names TailorIT no question whose
 * answer rests on the run's resume (core/resolver/submitted.ts restsOnResume). Over the real chooser and task client,
 * with a TailorIT that keeps each task by its id. Undo proofs: each `it` names the rule whose removal fails it.
 * 2026-12-16 (review): and no plan writes what the old resume gave while a Change cannot be followed (TailorIT's lookup
 * and resume list out of reach), nor what was asked before the run's first choice settled once it settles on another
 * (resume-choice.ts followAnswers).
 */
import { describe, expect, it } from 'vitest';
import type {
  AutofillAnswerRequest, AutofillFormFieldKey, AutofillLookupResponse, AutofillTaskView,
} from '../contract/tailorit';
import type { AnswerItem } from '../core/plan/answers';
import { goldenProfile, specOf, vocab } from '../core/plan/plan.testkit';
import type { PlanInput, PlanOutput } from '../core/plan/types';
import type { ResumeFacts } from '../core/profile/resume-summaries';
import type { FieldKey, FieldSpec } from '../core/types/field';
import type { FieldCategory } from '../core/types/intent';
import { DEFAULT_SETTINGS } from '../core/types/settings';
import type { UntrustedText } from '../core/types/text';
import type { RunRecord } from '../shared/stored';
import { createAiTasks, type AiTaskIds, type AskContext } from './ai-tasks';
import type { KnownForm, KnownForms, RunKnown } from './known-forms';
import { createPlanner, withResume, type PlannerDeps } from './planner';
import type { ProfileCache, ProfileResult } from './profile-cache';
import { createResumeChooser } from './resume-choice';
import type { RunMemo, RunRegistry } from './runs';
import type { ServerClient } from './server-client';
import type { SettingsStore } from './settings';
import { manualTimers } from './timers';
import { LEVER_KEY, LEVER_URL, planOutput, skippedRow, START_MS, taskView } from './worker.testkit';

const FROM = { tabId: 7, frameId: 0, documentId: 'doc-1', url: LEVER_URL };
const MATCH = { stage: 'not-applicable' as const, optionIndex: null, rule: null, confidence: 1, flags: [],
  suggestions: [], reason: 'ok' as const };

/** A resume as a lookup suggests it. */
const suggestion = (id: string) => ({ id, label: id, kind: 'uploaded', fileKind: 'pdf', fileName: `${id}.pdf`,
  reason: 'chosen' });

/** RunState.aiTasks for the run's application and tab, kept across its runs. */
function memoryIds(): AiTaskIds {
  const held = new Map<string, string>();
  return { get: async (hash) => held.get(hash) ?? null, note: async (hash, id) => void held.set(hash, id),
    forget: async (hash) => void held.delete(hash), any: async () => held.size > 0 };
}

/** TailorIT's answer route, which keeps each task by its id, so a finished one is read again by it: every text
 *  answered with the resume it was asked with. `asked` holds the bodies sent, `read` the task ids read again. */
function tailorit() {
  const tasks = new Map<string, AutofillTaskView>();
  const asked: AutofillAnswerRequest[] = [];
  const read: string[] = [];
  const server = {
    aiPick: async () => ({ ok: false, failure: 'not-found' }),
    aiClassify: async () => ({ ok: false, failure: 'not-found' }),
    aiDraft: async () => ({ ok: false, failure: 'not-found' }),
    aiAnswer: async (body: AutofillAnswerRequest) => {
      asked.push(body);
      const task = taskView('autofill_answer', 'succeeded', { answers: body.items.map((item) => ({ key: item.key,
        optionSetHash: null, index: null, text: `As resume ${body.resumeId ?? 'none'} says`, basis: 'resume',
        reason: 'answered' })) }, `task-${asked.length}`) as unknown as AutofillTaskView;
      tasks.set(task.id, task);
      return { ok: true, value: { done: true, task } };
    },
    aiTask: async (taskId: string) => {
      read.push(taskId);
      const task = tasks.get(taskId);
      return task === undefined ? { ok: false, failure: 'not-found' } : { ok: true, value: task };
    },
  } as unknown as Pick<ServerClient, 'aiPick' | 'aiClassify' | 'aiDraft' | 'aiAnswer' | 'aiTask'>;
  return { server, asked, read };
}

/** planFrame scripted for one text question: asked of TailorIT's AI until the run has its answer, then written. */
function answeringCore(spec: FieldSpec): (input: PlanInput) => PlanOutput {
  const item: AnswerItem = { key: spec.key, scope: 'standard', shape: 'text', kind: spec.kind,
    question: spec.label as UntrustedText, hint: '' as UntrustedText, section: '' as UntrustedText, optionSetHash: null,
    options: [], maxLength: null, format: null };
  return (input) => {
    const verdict = input.ai?.answers?.get(spec.key);
    if (verdict?.kind !== 'text') {
      return planOutput({ results: [skippedRow(spec)], awaiting: [spec.key],
        ask: { tiebreaks: [], classify: [], answers: [item] } });
    }
    return planOutput({ writes: [{ key: spec.key, value: { kind: 'text', text: verdict.text },
      origin: { provenance: 'llm-answer', taskId: verdict.taskId, basis: verdict.basis }, match: MATCH }],
    results: [{ ...skippedRow(spec), status: 'verified', provenance: 'llm-answer', reason: 'llm-answer-written' }] });
  };
}

/** A planner over one run (run-1, tab 7) whose lookup at run/begin suggested r-1 and suggests the resume it is asked
 *  for, with the real chooser and task client: `chosen` is the tab's resume in the side panel, `facts` each resume's
 *  facts as TailorIT reads them. 2026-12-16 (review): `down` while TailorIT's lookup and resume list are out of reach
 *  (its AI is not), and `unasked` when run/begin's lookup failed (the run's first choice asks it). */
function plannerOf(options: { core: (input: PlanInput) => PlanOutput; facts: (resumeId: string) => ResumeFacts | null;
  ids?: AiTaskIds; tailorit?: ReturnType<typeof tailorit>; chosen?: () => string | null; known?: RunKnown;
  knownForms?: Pick<KnownForms, 'fields'>; down?: () => boolean; unasked?: true }) {
  const memo: RunMemo = { tabId: 7, choiceApp: null, ...(options.unasked === true ? {} : { lookup: { job: null,
    match: null, suggestedResume: suggestion('r-1') } as unknown as AutofillLookupResponse }),
  ...(options.known === undefined ? {} : { known: options.known }) };
  const run = { runId: 'run-1', tabId: 7, frameId: 0, documentId: 'doc-1', applicationKey: LEVER_KEY, dryRun: false,
    sensitive: 'loaded', startedAt: START_MS } as unknown as RunRecord;
  const runs = { find: async () => run, memo: () => memo, setSensitive: async () => undefined,
    noteLetterWritten: async () => undefined, noteAttached: async () => undefined } as unknown as RunRegistry;
  const profiles = { get: async (): Promise<ProfileResult> => ({ ok: true, value: { profile: goldenProfile(),
    sensitiveState: 'loaded', revision: 4, resumeId: null, savedAnswers: [] } }),
  loadSensitive: async () => 'loaded' as const } as unknown as ProfileCache;
  // RunState.aiTasks for the run's application and tab: one map, which a RunAi made again after a drop reads too.
  const ids = options.ids ?? memoryIds();
  const unreachable = { ok: false, failure: 'unreachable' };
  const items = ['r-1', 'r-2'].map((id) => ({ id, fileKind: 'pdf', fileName: `${id}.pdf` }));
  const server = { lookup: async (body: { resumeId?: string }) => (options.down?.() === true ? unreachable
    : { ok: true, value: { job: null, match: null, suggestedResume: suggestion(body.resumeId ?? 'r-1') } }),
  resumes: async () => (options.down?.() === true ? unreachable : { ok: true, value: { items } }),
  } as unknown as ServerClient;
  const planner = createPlanner({
    runs, profiles,
    settings: { get: async () => DEFAULT_SETTINGS } as unknown as SettingsStore,
    core: { planFrame: options.core, vocab: () => vocab, attachResume: (profile) => profile },
    chooseResume: createResumeChooser({ runs, server, profiles, chosen: () => options.chosen?.() ?? null }),
    resumeFacts: async (_runId, resumeId) => options.facts(resumeId),
    ai: createAiTasks({ server: (options.tailorit ?? tailorit()).server, timers: manualTimers(), now: () => START_MS }),
    aiTaskIds: { aiTasks: () => ids } as unknown as PlannerDeps['aiTaskIds'],
    now: () => START_MS,
    ...(options.knownForms === undefined ? {} : { knownForms: options.knownForms }),
  });
  return {
    memo,
    request: (specs: FieldSpec[]) => planner.request({ v: 1, type: 'plan/request', runId: 'run-1', pass: 1, specs,
      planKeys: specs.map((spec) => spec.key), canaries: [], notices: [] } as unknown as Parameters<
      typeof planner.request>[0], FROM),
    poll: (keys: FieldKey[]) => planner.poll({ v: 1, type: 'plan/poll', runId: 'run-1', keys } as unknown as
      Parameters<typeof planner.poll>[0], FROM),
  };
}

describe('withResume', () => {
  const DRAFT = { jobText: 'We build tools.', company: 'Acme', jobTitle: 'Engineer', resumeId: 'r-1' };
  const ASKED: AskContext = { specs: [], canaries: [], resumeId: 'r-1', factsDigest: 'd-1', draft: DRAFT };

  // Undo proof: put withResume back as it was (the context's resumeId alone) and the draft context, which a draft or
  // an answer request names TailorIT, still names r-1 after the plan read r-2 or none.
  it('names the plan’s resume and facts, its draft context’s resume too, and drops one the plan read none for',
    () => {
      // Not known (no facts to read), or the same resume and facts: the context as it was.
      expect(withResume(ASKED, {})).toBe(ASKED);
      expect(withResume(ASKED, { resumeId: 'r-1', factsDigest: 'd-1' })).toBe(ASKED);
      // Another resume (a Change the plan followed): the draft context names it too.
      expect(withResume(ASKED, { resumeId: 'r-2', factsDigest: 'd-2' })).toEqual({ ...ASKED, resumeId: 'r-2',
        factsDigest: 'd-2', draft: { ...DRAFT, resumeId: 'r-2' } });
      // The same resume edited under its id: another digest, the draft context as it was.
      expect(withResume(ASKED, { resumeId: 'r-1', factsDigest: 'd-3' })).toEqual({ ...ASKED, factsDigest: 'd-3' });
      // None now (or a choice that failed): no draft context, which the next ask makes again as the chooser says.
      expect(withResume(ASKED, { resumeId: null, factsDigest: null })).toEqual({ specs: [], canaries: [],
        resumeId: null, factsDigest: null });
      // A context with no draft context yet gets none.
      expect(withResume({ specs: [], canaries: [] }, { resumeId: 'r-2', factsDigest: null })).toEqual({ specs: [],
        canaries: [], resumeId: 'r-2', factsDigest: null });
    });
});

describe('a Change of resume a poll follows (review)', () => {
  // Undo proof: put withResume back as it was (the context's resumeId alone) and the poll asks with the draft
  // context's r-1 again: the same batch name, so r-1's task is read again and its answer written while the run's
  // resume is r-2.
  it('asks the question again with the new resume, never reading the old resume’s task again', async () => {
    const spec = specOf('Describe your experience with Kubernetes', 'textarea');
    const server = tailorit();
    let chosen: string | null = null;
    // Both resumes' facts read alike: the batch's name differs by the resume it names alone.
    const run = plannerOf({ core: answeringCore(spec), facts: () => ({ roles: [], skills: [] }), tailorit: server,
      chosen: () => chosen });
    expect(await run.request([spec])).toMatchObject({ ok: true, data: { awaiting: [spec.key] } });
    await run.memo.ai?.idle();
    expect(server.asked.map((body) => body.resumeId)).toEqual(['r-1']);
    // The person picks r-2 in the side panel once r-1's answer is in, before the frame polls.
    chosen = 'r-2';
    expect(await run.poll([spec.key])).toMatchObject({ ok: true, data: { writes: [], awaiting: [spec.key] } });
    await run.memo.ai?.idle();
    expect(server.asked.map((body) => body.resumeId)).toEqual(['r-1', 'r-2']);
    expect(server.read).toEqual([]);
    expect(await run.poll([spec.key])).toMatchObject({ ok: true, data: { awaiting: [], writes: [{ key: spec.key,
      value: { kind: 'text', text: 'As resume r-2 says' } }] } });
  });
});

describe('a resume TailorIT cannot choose for now (review)', () => {
  // Undo proof: drop resume-choice.ts followAnswers' branch for a choice that cannot settle and the poll in the outage
  // writes r-1's answer while the person chose r-2; name none in the outage's asks (planner.ts askedResumeOf, the
  // chooser's null) and TailorIT is asked with none, which it reads as the profile's resume.
  it('writes nothing the old resume gave while a Change cannot be followed, and asks with the new one', async () => {
    const spec = specOf('Describe your experience with Kubernetes', 'textarea');
    const server = tailorit();
    let chosen: string | null = null;
    let down = false;
    const run = plannerOf({ core: answeringCore(spec), facts: (id) => ({ roles: [], skills: [id] }), tailorit: server,
      chosen: () => chosen, down: () => down });
    expect(await run.request([spec])).toMatchObject({ ok: true, data: { awaiting: [spec.key] } });
    await run.memo.ai?.idle();
    // The person picks r-2 while TailorIT's lookup and resume list are out of reach: r-1's answer is in already.
    chosen = 'r-2';
    down = true;
    expect(await run.poll([spec.key])).toMatchObject({ ok: true, data: { writes: [], awaiting: [spec.key] } });
    await run.memo.ai?.idle();
    // TailorIT's AI is asked with r-2 meanwhile, whose answer is written.
    expect(server.asked.map((body) => body.resumeId)).toEqual(['r-1', 'r-2']);
    expect(await run.poll([spec.key])).toMatchObject({ ok: true, data: { awaiting: [], writes: [{ key: spec.key,
      value: { kind: 'text', text: 'As resume r-2 says' } }] } });
  });

  // Undo proof: name none in the asks before the run's first choice settled (planner.ts askedResumeOf, the chooser's
  // null) and TailorIT is first asked with none, which it reads as the profile's resume, and that answer goes once the
  // run settles on r-2; leave the outage's RunMemo.lastChoice null (not the tab's r-2) and the answer asked for r-2
  // goes too, asked again.
  it('asks with the tab’s resume before the run’s first choice settles, and keeps the answer once it does',
    async () => {
      const spec = specOf('Describe your experience with Kubernetes', 'textarea');
      const server = tailorit();
      let down = true;
      const run = plannerOf({ core: answeringCore(spec), facts: (id) => ({ roles: [], skills: [id] }),
        tailorit: server, chosen: () => 'r-2', down: () => down, unasked: true });
      // run/begin's lookup failed and so does the first choice: the plan asks TailorIT's AI with the tab's r-2.
      expect(await run.request([spec])).toMatchObject({ ok: true, data: { awaiting: [spec.key] } });
      await run.memo.ai?.idle();
      // TailorIT is back: the run settles on r-2, whose answer is written as it was asked.
      down = false;
      expect(await run.poll([spec.key])).toMatchObject({ ok: true, data: { awaiting: [], writes: [{ key: spec.key,
        value: { kind: 'text', text: 'As resume r-2 says' } }] } });
      expect(server.asked.map((body) => body.resumeId)).toEqual(['r-2']);
    });
});

describe('a resume edited under the same id (review)', () => {
  // Undo proof: drop the facts' digest from batchIdentity (or from factsOf) and the rerun after the person added
  // Kafka to the resume reads again the task answered from its old skills.
  it('asks a rerun anew once the resume’s facts changed, and reads the task again while they did not', async () => {
    const spec = specOf('How many years of experience do you have with Kafka?', 'text');
    const server = tailorit();
    // RunState.aiTasks, kept across the tab's runs of the application.
    const ids = memoryIds();
    let skills = ['Go'];
    const rerun = async () => {
      const run = plannerOf({ core: answeringCore(spec), facts: () => ({ roles: [], skills }), ids, tailorit: server });
      await run.request([spec]);
      await run.memo.ai?.idle();
      return run.poll([spec.key]);
    };
    expect(await rerun()).toMatchObject({ ok: true, data: { writes: [{ key: spec.key }] } });
    expect(server.asked).toHaveLength(1);
    // A rerun with the resume as it was: its task is read again by the batch's name, nothing asked.
    expect(await rerun()).toMatchObject({ ok: true, data: { writes: [{ key: spec.key }] } });
    expect([server.asked.length, server.read]).toEqual([1, ['task-1']]);
    // The person adds Kafka to that resume (its id the same) and runs again: asked anew.
    skills = ['Go', 'Kafka'];
    expect(await rerun()).toMatchObject({ ok: true, data: { writes: [{ key: spec.key }] } });
    expect(server.asked.map((body) => body.resumeId)).toEqual(['r-1', 'r-1']);
    expect(server.read).toEqual(['task-1']);
    // The digest names the batch only: no request carries it.
    for (const body of server.asked) expect(JSON.stringify(body)).not.toContain('factsDigest');
  });
});

describe('the questions a plan names TailorIT for other jobs’ answers (review)', () => {
  // Undo proof: put readOpen's screen back to its three categories alone (skills.list, skills.experienceWith,
  // experience.description) and the years a question names, the years with a skill the rules read as screening.other
  // and the box of text in a job's entry are named too.
  it('never names one whose answer rests on the run’s resume, and names the rest', async () => {
    const yearsIn = specOf('Do you have 3+ years of experience with Kafka?', 'radio', { optionLabels: ['Yes', 'No'] });
    const skillYears = specOf('How many years of experience do you have with React?', 'text');
    const inEntry = specOf('Accomplishments', 'textarea', { section: { id: 'experience', block: 0 } });
    const open = specOf('Notable projects', 'text');
    // The rows as the resolver gives them: the rule that read skillYears is read again from its label (ruleOf).
    const categories = new Map<string, FieldCategory>([[yearsIn.key, 'experience.yearsIn'],
      [skillYears.key, 'screening.other'], [inEntry.key, 'unknown'], [open.key, 'unknown']]);
    const named: AutofillFormFieldKey[] = [];
    const known: RunKnown = { first: Promise.resolve<KnownForm>({ jobId: 1, questions: [], answers: [] }),
      answers: [], asked: new Set(), reads: 0, prestarted: true, target: { jobId: 1 } };
    const run = plannerOf({ facts: () => null, known,
      core: (input) => planOutput({ results: input.specs.map((spec) => ({ ...skippedRow(spec),
        category: categories.get(spec.key) ?? 'unknown' })) }),
      knownForms: { fields: async (_target, fields) => {
        named.push(...fields);
        return [];
      } } });
    expect(await run.request([yearsIn, skillYears, inEntry, open])).toMatchObject({ ok: true });
    expect(named).toEqual([{ questionKey: 'notable projects', optionSetHash: '' }]);
  });
});
