import { describe, expect, it } from 'vitest';
import { applicationOf } from '../adapters';
import type { PlanInput } from '../core/plan/types';
import type { FieldSpec } from '../core/types/field';
import type { PlannedWrite } from '../core/types/fill';
import type { ProfilePath } from '../core/types/intent';
import { DEFAULT_SETTINGS, type Settings } from '../core/types/settings';
import type { CoreFunctions } from './core';
import { AutofillAnswerRequestSchema, type AutofillLookupResponse } from '../contract/tailorit';
import { planFrame } from '../core/plan/frame';
import { goldenProfile, specOf, vocab } from '../core/plan/plan.testkit';
import type { Profile } from '../core/types/profile';
import type { RunRecord } from '../shared/stored';
import { unfilledByRun } from '../shared/report';
import type { AiBatch, AiTasks } from './ai-tasks';
import type { LetterDeps } from './cover-letters';
import {
  createPlanner, fillWhenOf, keepWithinPostedOf, postingOf, salaryFromProfileOf, type PlannerDeps,
} from './planner';
import type { ProfileCache, ProfileResult } from './profile-cache';
import type { RunMemo, RunRegistry } from './runs';
import type { SettingsStore } from './settings';
import { PROFILE_IDLE_MS } from './profile-cache';
import { FACTS_RETRY_MS } from './resume-roles';
import {
  askingCore,
  beginRun,
  contentSender,
  fakeProfile,
  fieldSpec,
  goldens,
  LEVER_KEY,
  LEVER_URL,
  pageSender,
  planOutput,
  restartTestWorker,
  skippedRow,
  START_MS,
  startTestWorker,
  tokenRecord,
  type TestWorker,
} from './worker.testkit';

const SENSITIVE = 'GET /api/autofill/profile/sensitive';
const PROFILE = 'GET /api/autofill/profile';

function writeFor(input: PlanInput): PlannedWrite {
  return {
    key: input.specs[0]!.key,
    value: { kind: 'text', text: input.profile.identity.firstName },
    origin: { provenance: 'profile', path: 'identity.firstName' as ProfilePath },
    match: { stage: 'not-applicable', optionIndex: null, rule: null, confidence: 1, flags: [], suggestions: [], reason: 'ok' },
  };
}

/** A planner that writes the first name into the first field. */
const writingPlanner = (input: PlanInput) => planOutput({ writes: [writeFor(input)], results: input.specs.map(skippedRow) });

/** A planner that needs the sensitive part until it has it (or knows it cannot have it). */
const sensitivePlanner = (input: PlanInput) =>
  input.sensitiveState === 'not-loaded' ? planOutput({ needsSensitive: true }) : planOutput({ results: input.specs.map(skippedRow) });

/** plan/request over `extra.specs` (two text fields by default), planning every one of them unless `extra` names
 *  planKeys. */
const planRequest = (worker: TestWorker, runId: string, extra: Record<string, unknown> = {}, sender = contentSender()) => {
  const specs = (extra.specs as FieldSpec[] | undefined) ?? [fieldSpec(1), fieldSpec(2)];
  return worker.deliver({ v: 1, type: 'plan/request', runId, pass: 0, specs, planKeys: specs.map((spec) => spec.key),
    canaries: ['I am LLM'], notices: [], ...extra }, sender);
};

describe('plan/request', () => {
  it('plans the frame\'s fields with the canonical profile, and answers its writes and rows', async () => {
    const worker = await startTestWorker({ token: tokenRecord(), core: { planFrame: writingPlanner } });
    const runId = await beginRun(worker);
    const answer = await planRequest(worker, runId);
    expect(answer).toEqual({
      ok: true,
      data: {
        writes: [writeFor(worker.core.calls.planFrame[0]!)],
        results: [skippedRow(fieldSpec(1)), skippedRow(fieldSpec(2))],
        awaiting: [],
        persistableCanaries: [],
      },
    });
    const input = worker.core.calls.planFrame[0]!;
    expect(input.specs).toEqual([fieldSpec(1), fieldSpec(2)]);
    expect(input.canaries).toEqual(['I am LLM']);
    expect(input.profile.identity.firstName).toBe(goldens.profile.profile.name.first);
    expect(input.sensitiveState).toBe('not-loaded');
    expect(input.savedAnswers).toEqual([]);
    expect(input.settings).toEqual(DEFAULT_SETTINGS);
    expect(input.dryRun).toBe(false);
    expect(input.now).toEqual({ y: 2026, m: 10, d: 30 });
    // The profile was fetched once, at run/begin.
    expect(worker.tailorit.count(PROFILE)).toBe(1);
  });

  it('hands the core the whole scan and the keys to plan, and refuses a key that is not among the specs (LC-2)',
    async () => {
      const worker = await startTestWorker({ token: tokenRecord() });
      const runId = await beginRun(worker);
      expect(await planRequest(worker, runId, { planKeys: [fieldSpec(2).key] })).toMatchObject({ ok: true });
      const input = worker.core.calls.planFrame[0]!;
      expect(input.specs).toEqual([fieldSpec(1), fieldSpec(2)]);
      expect(input.planKeys).toEqual([fieldSpec(2).key]);
      expect(await planRequest(worker, runId, { planKeys: [fieldSpec(9).key] }))
        .toEqual({ ok: false, error: 'bad_message' });
      expect(worker.core.calls.planFrame).toHaveLength(1);
    });

  it('plans with the settings as saved', async () => {
    const worker = await startTestWorker({ token: tokenRecord() });
    const settings = { ...DEFAULT_SETTINGS, modes: { ...DEFAULT_SETTINGS.modes, next: 'auto', consents: 'required' },
      preapprovedConsent: ['privacy'] };
    await worker.deliver({ v: 1, type: 'settings/save', settings }, pageSender('options.html'));
    await planRequest(worker, await beginRun(worker));
    expect(worker.core.calls.planFrame[0]!.settings).toEqual(settings);
  });

  it('never sends a write in a dry run, whatever the core planned', async () => {
    const worker = await startTestWorker({ token: tokenRecord(), core: { planFrame: writingPlanner } });
    const runId = await beginRun(worker, { dryRun: true });
    const answer = (await planRequest(worker, runId)) as { ok: true; data: { writes: unknown[]; results: unknown[] } };
    expect(worker.core.calls.planFrame[0]!.dryRun).toBe(true);
    expect(answer.data.writes).toEqual([]);
    expect(answer.data.results).toHaveLength(2);
  });

  describe('the sensitive part', () => {
    it('is fetched once per run, when a plan needs it, and the plan runs again with it', async () => {
      const worker = await startTestWorker({ token: tokenRecord(), core: { planFrame: sensitivePlanner } });
      const runId = await beginRun(worker);
      expect(worker.tailorit.count(SENSITIVE)).toBe(0);
      expect(await planRequest(worker, runId)).toMatchObject({ ok: true, data: { results: [{}, {}] } });
      expect(worker.tailorit.count(SENSITIVE)).toBe(1);
      expect(worker.core.calls.planFrame.map((input) => input.sensitiveState)).toEqual(['not-loaded', 'loaded']);
      expect(worker.core.calls.canonicalize.at(-1)).toEqual({ sensitive: true });
      await planRequest(worker, runId);
      expect(worker.tailorit.count(SENSITIVE)).toBe(1);
      expect(worker.core.calls.planFrame.at(-1)!.sensitiveState).toBe('loaded');
    });

    it('is not fetched when no field needs it', async () => {
      const worker = await startTestWorker({ token: tokenRecord() });
      await planRequest(worker, await beginRun(worker));
      expect(worker.tailorit.count(SENSITIVE)).toBe(0);
    });

    it('is not-shared after a 403, and is not asked for again', async () => {
      const worker = await startTestWorker({ token: tokenRecord(), core: { planFrame: sensitivePlanner } });
      worker.tailorit.reply(SENSITIVE, { status: 403, json: { error: { code: 'forbidden', message: 'x' } } });
      const runId = await beginRun(worker);
      expect(await planRequest(worker, runId)).toMatchObject({ ok: true });
      expect(worker.core.calls.planFrame.map((input) => input.sensitiveState)).toEqual(['not-loaded', 'not-shared']);
      await planRequest(worker, runId);
      await planRequest(worker, await beginRun(worker));
      expect(worker.tailorit.count(SENSITIVE)).toBe(1);
      expect(worker.core.calls.planFrame.at(-1)!.sensitiveState).toBe('not-shared');
    });

    it('is unavailable after any other failure: not retried in that run, tried again in the next', async () => {
      const worker = await startTestWorker({ token: tokenRecord(), core: { planFrame: sensitivePlanner } });
      worker.tailorit.reply(SENSITIVE, { status: 503, json: { error: { code: 'unavailable', message: 'x' } } });
      const runId = await beginRun(worker);
      await planRequest(worker, runId);
      expect(worker.core.calls.planFrame.map((input) => input.sensitiveState)).toEqual(['not-loaded', 'unavailable']);
      await planRequest(worker, runId);
      expect(worker.tailorit.count(SENSITIVE)).toBe(1);
      expect(worker.core.calls.planFrame.at(-1)!.sensitiveState).toBe('unavailable');
      worker.tailorit.reply(SENSITIVE, { json: goldens.sensitive });
      await planRequest(worker, await beginRun(worker));
      expect(worker.tailorit.count(SENSITIVE)).toBe(2);
      expect(worker.core.calls.planFrame.at(-1)!.sensitiveState).toBe('loaded');
    });

    it('is unavailable after a timeout', async () => {
      const worker = await startTestWorker({ token: tokenRecord(), core: { planFrame: sensitivePlanner } });
      worker.tailorit.reply(SENSITIVE, { fail: 'hang' });
      const runId = await beginRun(worker);
      const pending = planRequest(worker, runId);
      await expect.poll(() => worker.tailorit.count(SENSITIVE)).toBe(1);
      worker.timeouts.at(-1)!.controller.abort(new DOMException('The operation timed out.', 'TimeoutError'));
      expect(await pending).toMatchObject({ ok: true });
      expect(worker.core.calls.planFrame.at(-1)!.sensitiveState).toBe('unavailable');
    });

    it('is kept for the next run of the same profile revision', async () => {
      const worker = await startTestWorker({ token: tokenRecord(), core: { planFrame: sensitivePlanner } });
      await planRequest(worker, await beginRun(worker));
      await planRequest(worker, await beginRun(worker));
      expect(worker.tailorit.count(SENSITIVE)).toBe(1);
      // A new revision of the profile makes it stale.
      worker.tailorit.reply(PROFILE, { json: { ...goldens.profile, revision: goldens.profile.revision + 1 } });
      await planRequest(worker, await beginRun(worker));
      expect(worker.tailorit.count(SENSITIVE)).toBe(2);
    });
  });

  it('refuses a run it does not know, or one another frame began', async () => {
    const worker = await startTestWorker({ token: tokenRecord() });
    const runId = await beginRun(worker);
    expect(await planRequest(worker, 'A'.repeat(22))).toEqual({ ok: false, error: 'expired' });
    expect(await planRequest(worker, runId, {}, contentSender({ frameId: 2 }))).toEqual({ ok: false, error: 'expired' });
    expect(await planRequest(worker, runId, {}, contentSender({ documentId: 'doc-2' }))).toEqual({ ok: false, error: 'expired' });
    expect(await planRequest(worker, runId, {}, contentSender({ tab: { id: 8 } }))).toEqual({ ok: false, error: 'expired' });
    expect(worker.core.calls.planFrame).toHaveLength(0);
  });

  it('answers not_connected once the token is gone', async () => {
    const worker = await startTestWorker({ token: tokenRecord() });
    const runId = await beginRun(worker);
    await worker.deliver({ v: 1, type: 'auth/disconnect' }, pageSender('options.html'));
    expect(await planRequest(worker, runId)).toEqual({ ok: false, error: 'not_connected' });
  });

  it('fetches the profile again after 5 idle minutes, and keeps it while it is used', async () => {
    const worker = await startTestWorker({ token: tokenRecord() });
    const runId = await beginRun(worker);
    worker.timers.advance(PROFILE_IDLE_MS - 1);
    await planRequest(worker, runId);
    worker.timers.advance(PROFILE_IDLE_MS - 1);
    await planRequest(worker, runId);
    expect(worker.tailorit.count(PROFILE)).toBe(1);
    worker.timers.advance(PROFILE_IDLE_MS);
    await planRequest(worker, runId);
    expect(worker.tailorit.count(PROFILE)).toBe(2);
    expect(PROFILE_IDLE_MS).toBe(5 * 60 * 1000);
  });

  it('plans for a run begun before the worker was stopped', async () => {
    const worker = await startTestWorker({ token: tokenRecord() });
    const runId = await beginRun(worker);
    const restarted = await restartTestWorker(worker);
    expect(await planRequest(restarted, runId)).toMatchObject({ ok: true });
    expect(restarted.tailorit.count(PROFILE)).toBe(2);
  });

  it('answers internal when the core fails or plans something the frame could not take', async () => {
    const throwing = await startTestWorker({ token: tokenRecord(), core: { planFrame: () => { throw new Error('bug'); } } });
    expect(await planRequest(throwing, await beginRun(throwing))).toEqual({ ok: false, error: 'internal' });

    const malformed = await startTestWorker({
      token: tokenRecord(),
      core: { planFrame: (input) => planOutput({ writes: [{ ...writeFor(input), origin: undefined } as unknown as PlannedWrite] }) },
    });
    expect(await planRequest(malformed, await beginRun(malformed))).toEqual({ ok: false, error: 'internal' });

    const stuck = await startTestWorker({ token: tokenRecord(), core: { planFrame: () => planOutput({ needsSensitive: true }) } });
    expect(await planRequest(stuck, await beginRun(stuck))).toEqual({ ok: false, error: 'internal' });
  });

  it('refuses fields the schema caps out', async () => {
    const worker = await startTestWorker({ token: tokenRecord() });
    const runId = await beginRun(worker);
    expect(await planRequest(worker, runId, { specs: Array.from({ length: 501 }, (_, index) => fieldSpec(index)) }))
      .toEqual({ ok: false, error: 'bad_message' });
    expect(await planRequest(worker, runId, { canaries: Array(33).fill('canary') })).toEqual({ ok: false, error: 'bad_message' });
  });
});

describe('repeatable sections: the block→entry map (Phase 5)', () => {
  /** Two experience blocks' Company fields. */
  const block = (index: number) => fieldSpec(10 + index, { section: { id: 'experience', block: index },
    key: `lever|experience[${index}]|company|none|0` as FieldSpec['key'],
    baseKey: `lever|experience[${index}]|company|0` as FieldSpec['baseKey'], label: 'Company' });
  const answered = { kind: 'experience' as const, profile: 2, entries: [1, 0], current: [false, true] };
  /** A planner that answers the sections it was asked, the second block filled from the first entry. */
  const sectionPlanner = (input: PlanInput) => planOutput({ results: input.specs.map(skippedRow),
    ...(input.repeatables === undefined ? {} : { repeatables: input.repeatables.map(() => answered) }) });

  it('hands the core the sections the frame names, and answers each block\'s entry, counts and flags only', async () => {
    const worker = await startTestWorker({ token: tokenRecord(), core: { planFrame: sectionPlanner } });
    const runId = await beginRun(worker);
    const specs = [block(0), block(1)];
    const answer = await planRequest(worker, runId, { specs, planKeys: [],
      repeatables: [{ kind: 'experience', entries: null }, { kind: 'education', entries: null }] });
    expect(answer).toMatchObject({ ok: true, data: { writes: [], repeatables: [answered, answered] } });
    expect(worker.core.calls.planFrame[0]!.repeatables).toEqual([{ kind: 'experience', entries: null },
      { kind: 'education', entries: null }]);
    // A frame that names none gets none: each block is filled from the entry its place names, as before Phase 5.
    expect(await planRequest(worker, runId, { specs })).not.toHaveProperty('data.repeatables');
    expect(worker.core.calls.planFrame[1]!.repeatables).toBeUndefined();
  });

  it('plans with the frame\'s own assignment when it sends one (a request with only some of its fields)', async () => {
    const worker = await startTestWorker({ token: tokenRecord(), core: { planFrame: sectionPlanner } });
    const runId = await beginRun(worker);
    await planRequest(worker, runId, { specs: [block(1)], repeatables: [{ kind: 'experience', entries: [1, 0] }] });
    expect(worker.core.calls.planFrame[0]!.repeatables).toEqual([{ kind: 'experience', entries: [1, 0] }]);
  });

  it('refuses a section named twice, an unknown kind, and an assignment past its cap', async () => {
    const worker = await startTestWorker({ token: tokenRecord(), core: { planFrame: sectionPlanner } });
    const runId = await beginRun(worker);
    for (const repeatables of [[{ kind: 'experience', entries: null }, { kind: 'experience', entries: [0] }],
      [{ kind: 'skills', entries: null }], [{ kind: 'experience', entries: Array(101).fill(0) }],
      [{ kind: 'experience', entries: [-1] }], [{ kind: 'experience' }]]) {
      expect(await planRequest(worker, runId, { repeatables }), JSON.stringify(repeatables).slice(0, 60))
        .toEqual({ ok: false, error: 'bad_message' });
    }
    expect(worker.core.calls.planFrame).toEqual([]);
  });

  it('plans a field the LLM answered with the entries its block was given when it was asked', async () => {
    const worker = await startTestWorker({ token: tokenRecord(), core: {
      planFrame: (input) => {
        const output = askingCore().planFrame(input);
        return { ...output, ...(input.repeatables === undefined ? {} : { repeatables: [answered] }) };
      },
    } });
    const runId = await beginRun(worker);
    const asked = fieldSpec(1, { section: { id: 'experience', block: 1 }, options: [
      { index: 0, label: 'LinkedIn', disabled: false, selected: false },
      { index: 1, label: 'Referral', disabled: false, selected: false }], optionSetHash: 'a'.repeat(16) as FieldSpec['optionSetHash'] });
    const first = await planRequest(worker, runId, { specs: [block(0), asked], planKeys: [asked.key],
      repeatables: [{ kind: 'experience', entries: null }] }) as { ok: true; data: { awaiting: string[] } };
    expect(first.data.awaiting).toEqual([asked.key]);
    await expect.poll(async () => {
      await worker.deliver({ v: 1, type: 'plan/poll', runId, keys: [asked.key] }, contentSender());
      return worker.core.calls.planFrame.length;
    }).toBeGreaterThan(1);
    // Planned again with the entries the first plan gave each block, never with null (assigned afresh).
    expect(worker.core.calls.planFrame.at(-1)!.repeatables).toEqual([{ kind: 'experience', entries: [1, 0] }]);
  });
});

describe('the resume a plan attaches', () => {
  const LOOKUP = 'POST /api/autofill/lookup';
  const RESUMES = 'GET /api/autofill/resumes';
  const fileSpec = () => fieldSpec(3, { kind: 'file', label: 'Resume' });
  const suggested = goldens.lookup.suggestedResume;

  it('is the lookup\'s suggestion, for a pass with a file field', async () => {
    const worker = await startTestWorker({ token: tokenRecord() });
    const runId = await beginRun(worker);
    expect(await planRequest(worker, runId, { specs: [fieldSpec(1), fileSpec()] })).toMatchObject({ ok: true });
    expect(worker.core.calls.planFrame[0]!.profile.resume)
      .toEqual({ id: suggested.id, fileName: suggested.fileName, mime: 'application/pdf', sizeBytes: 0 });
  });

  it('is none for a pass that only carries a file field as context, not planning it (LC-2)', async () => {
    const worker = await startTestWorker({ token: tokenRecord() });
    const runId = await beginRun(worker);
    const lookups = worker.tailorit.count(LOOKUP);
    expect(await planRequest(worker, runId, { specs: [fieldSpec(1), fileSpec()], planKeys: [fieldSpec(1).key] }))
      .toMatchObject({ ok: true });
    expect(worker.core.calls.planFrame[0]!.profile.resume).toBeUndefined();
    expect(worker.tailorit.count(LOOKUP)).toBe(lookups);
  });

  it('is none for a pass without one, and TailorIT is asked nothing more', async () => {
    const worker = await startTestWorker({ token: tokenRecord() });
    const runId = await beginRun(worker);
    const lookups = worker.tailorit.count(LOOKUP);
    expect(await planRequest(worker, runId)).toMatchObject({ ok: true });
    expect(worker.core.calls.planFrame[0]!.profile.resume).toBeUndefined();
    expect(worker.tailorit.count(LOOKUP)).toBe(lookups);
    expect(worker.tailorit.count(RESUMES)).toBe(0);
  });

  it('is chosen once per run, and again from the frame\'s own address after the worker was stopped', async () => {
    const worker = await startTestWorker({ token: tokenRecord() });
    const runId = await beginRun(worker);
    await planRequest(worker, runId, { specs: [fileSpec()] });
    await planRequest(worker, runId, { specs: [fileSpec()] });
    const lookups = worker.tailorit.count(LOOKUP);
    expect(lookups).toBe(1);

    const restarted = await restartTestWorker(worker);
    expect(await planRequest(restarted, runId, { specs: [fileSpec()] })).toMatchObject({ ok: true });
    expect(restarted.tailorit.count(LOOKUP)).toBe(lookups + 1);
    expect(restarted.core.calls.planFrame.at(-1)!.profile.resume?.id).toBe(suggested.id);
  });

  it('falls back to the profile\'s own choice when the lookup failed', async () => {
    // Not the lookup's suggestion, so the test tells the two apart.
    const own = goldens.resumes.items[1]!;
    const worker = await startTestWorker({ token: tokenRecord() });
    worker.tailorit.reply(PROFILE,
      { json: { ...goldens.profile, profile: { ...goldens.profile.profile, documents: { resumeId: own.id } } } });
    worker.tailorit.reply(LOOKUP, { status: 503 });
    const runId = await beginRun(worker);
    expect(await planRequest(worker, runId, { specs: [fileSpec()] })).toMatchObject({ ok: true });
    expect(worker.core.calls.planFrame[0]!.profile.resume).toEqual({ id: own.id, fileName: own.fileName,
      mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', sizeBytes: 0 });
    expect(worker.tailorit.count(RESUMES)).toBe(1);
  });

  it('is none when the lookup failed and the profile names no resume', async () => {
    const worker = await startTestWorker({ token: tokenRecord() });
    worker.tailorit.reply(LOOKUP, { status: 503 });
    const runId = await beginRun(worker);
    expect(await planRequest(worker, runId, { specs: [fileSpec()] })).toMatchObject({ ok: true });
    expect(worker.core.calls.planFrame[0]!.profile.resume).toBeUndefined();
    expect(worker.tailorit.count(RESUMES)).toBe(0);
  });

  // 2026-12-15 (the owner: "They will be fetched from resume."): the resume names the run's skills and descriptions too.
  it("asks the lookup again at the run's first choice when it failed at run/begin, and once only", async () => {
    const worker = await startTestWorker({ token: tokenRecord() });
    worker.tailorit.reply(LOOKUP, { status: 503 }, { once: true });
    const runId = await beginRun(worker);
    const lookups = worker.tailorit.count(LOOKUP);
    expect(await planRequest(worker, runId, { specs: [fileSpec()] })).toMatchObject({ ok: true });
    expect(worker.core.calls.planFrame[0]!.profile.resume?.id).toBe(suggested.id);
    expect(worker.tailorit.count(LOOKUP)).toBe(lookups + 1);

    const failing = await startTestWorker({ token: tokenRecord() });
    failing.tailorit.reply(LOOKUP, { status: 503 });
    const failed = await beginRun(failing);
    const asked = failing.tailorit.count(LOOKUP);
    await planRequest(failing, failed, { specs: [fileSpec()] });
    await planRequest(failing, failed, { specs: [fileSpec()] });
    expect(failing.tailorit.count(LOOKUP)).toBe(asked + 1);
  });

  // 2026-12-07 (the owner: "job summary for auto-fill should be matched with resume").
  /** The kit's canonical profile, with the wire profile's roles (the kit's own has none). */
  const withRoles: CoreFunctions['canonicalizeProfile'] = (profile, sensitive) => ({
    profile: { ...fakeProfile(profile), experience: profile.experience.map((entry) => ({ company: entry.company,
      title: entry.title, current: entry.current, ...(entry.description === '' ? {} : { description: entry.description }) })) },
    issues: [], sensitiveState: sensitive ? 'loaded' : 'not-loaded' });

  // 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
  // profiles. They will be fetched from resume."): the run's skills and descriptions are the resume's alone.
  const FACTS = `GET /api/autofill/resumes/${suggested.id}/facts`;

  it("gives each role the summary of the resume the run attaches and its skills, read once per run, the profile's roles kept", async () => {
    const own = goldens.profile.profile.experience;
    const worker = await startTestWorker({ token: tokenRecord(), core: { canonicalizeProfile: withRoles } });
    worker.tailorit.reply(FACTS, { json: { resumeId: suggested.id, fromAi: false, skills: ['Go', ' Kubernetes ', 'go'],
      experience: [{ ...own[0]!, title: own[0]!.title.toUpperCase(), description: 'Tailored for this job.' }] } });
    const runId = await beginRun(worker);
    expect(await planRequest(worker, runId)).toMatchObject({ ok: true });
    await planRequest(worker, runId);
    const profile = worker.core.calls.planFrame.at(-1)!.profile;
    // The second role is not on the resume: no description, never the profile's own.
    expect(profile.experience.map((entry) => [entry.title, entry.description]))
      .toEqual([[own[0]!.title, 'Tailored for this job.'], [own[1]!.title, undefined]]);
    expect(profile.skills).toEqual(['Go', 'Kubernetes']);
    expect(worker.tailorit.count(FACTS)).toBe(1);
  });

  it("leaves every description empty and the skills none when TailorIT has none to give, never the profile's own", async () => {
    const worker = await startTestWorker({ token: tokenRecord(), core: { canonicalizeProfile: withRoles } });
    // The kit's TailorIT answers 404 for the facts: its word that the resume has none.
    const runId = await beginRun(worker);
    expect(await planRequest(worker, runId)).toMatchObject({ ok: true });
    await planRequest(worker, runId);
    const profile = worker.core.calls.planFrame.at(-1)!.profile;
    expect(goldens.profile.profile.skills.length).toBeGreaterThan(0);
    expect(profile.experience.map((entry) => entry.description)).toEqual([undefined, undefined]);
    expect(profile.skills).toEqual([]);
    expect(worker.tailorit.count(FACTS)).toBe(1);
  });

  it('plans with none after a read that failed for now, and reads the facts again a while later', async () => {
    const worker = await startTestWorker({ token: tokenRecord(), core: { canonicalizeProfile: withRoles } });
    worker.tailorit.reply(FACTS, { status: 503 }, { once: true });
    const runId = await beginRun(worker);
    await planRequest(worker, runId);
    expect(worker.core.calls.planFrame.at(-1)!.profile.skills).toEqual([]);
    expect(worker.core.calls.planFrame.at(-1)!.profile.experience.map((entry) => entry.description))
      .toEqual([undefined, undefined]);
    worker.tailorit.reply(FACTS, { json: { resumeId: suggested.id, fromAi: false, skills: ['Go'], experience: [] } });
    await planRequest(worker, runId);
    expect(worker.tailorit.count(FACTS)).toBe(1);
    worker.clock.now += FACTS_RETRY_MS;
    await planRequest(worker, runId);
    expect(worker.tailorit.count(FACTS)).toBe(2);
    expect(worker.core.calls.planFrame.at(-1)!.profile.skills).toEqual(['Go']);
  });

  it("follows a Change of the tab's resume mid-run, and fills the chosen resume's facts where the person applies without it", async () => {
    const other = goldens.resumes.items[1]!;
    const OTHER_FACTS = `GET /api/autofill/resumes/${other.id}/facts`;
    const worker = await startTestWorker({ token: tokenRecord(), core: { canonicalizeProfile: withRoles } });
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: true }, contentSender());
    // The frame's own application, as its content script names it (the side panel's choices are kept for it).
    const applicationKey = applicationOf(new URL(LEVER_URL))!.applicationKey;
    // TailorIT suggests the resume the lookup is asked for.
    worker.tailorit.reply(LOOKUP, (request) => ((JSON.parse(request.body ?? '{}') as { resumeId?: string }).resumeId
      === other.id ? { json: { ...goldens.lookup, suggestedResume: { ...suggested, id: other.id, fileKind: other.fileKind,
        fileName: other.fileName, reason: 'chosen' } } } : { json: goldens.lookup }));
    worker.tailorit.reply(FACTS, { json: { resumeId: suggested.id, fromAi: false, skills: ['Go'], experience: [] } });
    worker.tailorit.reply(OTHER_FACTS, { json: { resumeId: other.id, fromAi: false, skills: ['Rust'], experience: [] } });
    const runId = await beginRun(worker, { applicationKey });
    await planRequest(worker, runId);
    expect(worker.core.calls.planFrame.at(-1)!.profile.skills).toEqual(['Go']);
    // The person's Change in the side panel while the run goes on: its next plan follows it.
    await worker.deliver({ v: 1, type: 'panel/setResume', tabId: 7, resumeId: other.id }, pageSender());
    await planRequest(worker, runId);
    expect(worker.core.calls.planFrame.at(-1)!.profile.skills).toEqual(['Rust']);
    expect(worker.tailorit.count(OTHER_FACTS)).toBe(1);
    // "Apply without resume": no file attached, the skills still the chosen resume's.
    await worker.deliver({ v: 1, type: 'panel/withoutResume', tabId: 7, without: true }, pageSender());
    await planRequest(worker, runId, { specs: [fileSpec()] });
    const input = worker.core.calls.planFrame.at(-1)!;
    expect(input.withoutResume).toBe(true);
    expect(input.profile.resume).toBeUndefined();
    expect(input.profile.skills).toEqual(['Rust']);
  });
});

describe('plan/poll', () => {
  it('answers expired for a run it knows when none of the keys waits there (a worker that restarted forgot them)', async () => {
    const worker = await startTestWorker({ token: tokenRecord() });
    const runId = await beginRun(worker);
    expect(await worker.deliver({ v: 1, type: 'plan/poll', runId, keys: [fieldSpec(1).key] }, contentSender()))
      .toEqual({ ok: false, error: 'expired' });
  });

  it('answers expired for a run it does not know, so the frame plans again', async () => {
    const worker = await startTestWorker({ token: tokenRecord() });
    expect(await worker.deliver({ v: 1, type: 'plan/poll', runId: 'B'.repeat(22), keys: [] }, contentSender()))
      .toEqual({ ok: false, error: 'expired' });
  });
});

// 2026-12-16 (docs/SPEC-AMENDMENTS.md §64): the person's Advanced settings, by the run's platform.
describe('the Advanced settings a plan reads (2026-12-16)', () => {
  const chosen: Settings = { ...DEFAULT_SETTINGS, advanced: { workdayApply: 'manual', fill: {
    workday: { skills: 'empty', descriptions: 'never' }, ultipro: { skills: 'always', descriptions: 'empty-required' },
    oracle: { skills: 'always', descriptions: 'always' } } } };

  it('hands the plan the choices for Workday, UltiPro and Oracle Cloud alone, and none where both are Always', () => {
    expect(fillWhenOf(chosen, 'workday')).toEqual({ fillWhen: { skills: 'empty', descriptions: 'never' } });
    expect(fillWhenOf(chosen, 'ultipro')).toEqual({ fillWhen: { skills: 'always', descriptions: 'empty-required' } });
    expect(fillWhenOf(chosen, 'oracle')).toEqual({});
    for (const platform of ['greenhouse', 'icims', 'site'] as const) expect(fillWhenOf(chosen, platform)).toEqual({});
    expect(fillWhenOf(DEFAULT_SETTINGS, 'workday')).toEqual({});
    expect(fillWhenOf({ ...DEFAULT_SETTINGS, advanced: undefined } as unknown as Settings, 'workday')).toEqual({});
  });
});

// 2026-12-09 (the owner's D1 and D6): the posted pay the lookup writes, and "Keep within the job's posted salary
// range".
describe('the posted pay and the salary choice (D1, D6)', () => {
  const LOOKUP = 'POST /api/autofill/lookup';

  it('reads "Keep within the job’s posted salary range" from the settings, off by default', () => {
    expect(keepWithinPostedOf(DEFAULT_SETTINGS)).toBe(false);
    expect(keepWithinPostedOf({ ...DEFAULT_SETTINGS, salary: { ...DEFAULT_SETTINGS.salary, withinPostedRange: true } }))
      .toBe(true);
    expect(keepWithinPostedOf({ ...DEFAULT_SETTINGS, salary: undefined } as unknown as Settings)).toBe(false);
  });

  // 2026-12-16 (docs/SPEC-AMENDMENTS.md §65, settings version 15; the owner, of an expected salary: "user can set").
  it('reads who decides an expected salary from the settings, TailorIT’s AI by default', () => {
    expect(salaryFromProfileOf(DEFAULT_SETTINGS)).toBe(false);
    expect(salaryFromProfileOf({ ...DEFAULT_SETTINGS, salary: { ...DEFAULT_SETTINGS.salary, decidedBy: 'profile' } }))
      .toBe(true);
    expect(salaryFromProfileOf({ ...DEFAULT_SETTINGS, salary: { ...DEFAULT_SETTINGS.salary, decidedBy: 'ai' } }))
      .toBe(false);
    for (const salary of [undefined, { withinPostedRange: true }]) {
      expect(salaryFromProfileOf({ ...DEFAULT_SETTINGS, salary } as unknown as Settings)).toBe(false);
    }
  });

  it('hands the plan the lookup’s pay as numbers, none for a job that posts none, and the setting only when on',
    async () => {
      const worker = await startTestWorker({ token: tokenRecord(), core: { planFrame: writingPlanner } });
      await planRequest(worker, await beginRun(worker));
      const golden = worker.core.calls.planFrame.at(-1)!;
      expect(golden.posting?.pay).toEqual({ min: 150_000, max: 185_000, currency: 'USD', period: 'year' });
      expect(golden.keepWithinPosted).toBeUndefined();
      const none = await startTestWorker({ token: tokenRecord(), core: { planFrame: writingPlanner } });
      none.tailorit.reply(LOOKUP, { json: { ...goldens.lookup, job: { ...goldens.lookup.job, salary: null } } });
      await planRequest(none, await beginRun(none));
      const input = none.core.calls.planFrame.at(-1)!;
      expect(input.posting).toEqual({ company: goldens.lookup.job.companyName, location: goldens.lookup.job.location });
    });
});

// 2026-12-09 (wave 2: the owner's D1, D1b and D6): the posting as the plan reads it, the gate, and the pay context the
// answer request carries, through the real planFrame and the run's AI (a task client that records each batch).
describe('the posting’s pay, years and country, and the pay gate (D1, D1b)', () => {
  type LookupJob = NonNullable<AutofillLookupResponse['job']>;
  const job = goldens.lookup.job as unknown as LookupJob;
  const SALARY = specOf('What is your desired salary?', 'text', { required: true });
  const FROM = { tabId: 7, frameId: 0, documentId: 'doc-1', url: LEVER_URL };
  const POSTED = { min: 200_000, max: 250_000, period: 'year' as const, currency: 'USD' };
  const paid = (): Profile => {
    const golden = goldenProfile();
    return { ...golden, preferences: { ...golden.preferences, expectedSalary: { kind: 'value',
      value: { min: 120_000, max: 150_000, currency: 'USD', period: 'year' } } } };
  };

  /** A planner over the real planFrame for one run whose lookup found `found`; what it plans and asks is recorded. */
  async function payRun(options: { payToAiAllowed?: () => Promise<boolean>; found?: Partial<LookupJob>;
    profile?: Profile; settings?: Settings; payWithheld?: true }) {
    const inputs: PlanInput[] = [];
    const sent: AiBatch[] = [];
    const memo = { lookup: { ...goldens.lookup, job: { ...job, ...options.found } },
      ...(options.payWithheld === undefined ? {} : { payWithheld: true }) } as unknown as RunMemo;
    const run = { runId: 'run-pay', tabId: 7, frameId: 0, documentId: 'doc-1', applicationKey: LEVER_KEY,
      dryRun: false, sensitive: 'loaded' } as unknown as RunRecord;
    const planner = createPlanner({
      runs: { find: async () => run, memo: () => memo, setSensitive: async () => undefined,
        noteLetterWritten: async () => undefined } as unknown as RunRegistry,
      profiles: { get: async (): Promise<ProfileResult> => ({ ok: true, value: { profile: options.profile ?? paid(),
        sensitiveState: 'loaded', revision: 4, resumeId: null, savedAnswers: [] } }),
      loadSensitive: async () => 'loaded' as const } as unknown as ProfileCache,
      settings: { get: async () => options.settings ?? DEFAULT_SETTINGS } as unknown as SettingsStore,
      core: { planFrame: (input) => {
        inputs.push(input);
        return planFrame(input);
      }, vocab: () => vocab, attachResume: (profile) => profile },
      chooseResume: async () => null,
      ai: { run: async (batch: AiBatch) => {
        sent.push(batch);
        return { ok: false, why: 'llm-unavailable' };
      } } as unknown as AiTasks,
      aiTaskIds: { aiTasks: () => ({ get: async () => null, set: async () => undefined, any: async () => false }) } as
        unknown as PlannerDeps['aiTaskIds'],
      now: () => START_MS,
      ...(options.payToAiAllowed === undefined ? {} : { payToAiAllowed: options.payToAiAllowed }),
    });
    const answer = await planner.request({ v: 1, type: 'plan/request', runId: 'run-pay', pass: 1,
      specs: [SALARY], planKeys: [SALARY.key], canaries: [], notices: [] } as unknown as Parameters<
      typeof planner.request>[0], FROM);
    await (memo as { ai?: { idle(): Promise<void> } }).ai?.idle();
    const items = sent.flatMap((batch) => (batch.kind === 'answer' ? batch.body.items : []));
    return { answer, inputs, sent, items };
  }

  it('reads the lookup’s structured pay first, its display text only without one, its years and its country', () => {
    expect(postingOf({ ...job, salary: '$120k - $150k/yr', pay: POSTED, requiredYears: 5, countryCode: 'US' }))
      .toEqual({ company: job.companyName, location: job.location, pay: POSTED, minYears: 5, countryCode: 'US' });
    // 2026-12-10 (the audit's review, E-05): a pay TailorIT gives as none (a size of no certain period, a currency it
    // has no rate for) stays none; only an older lookup, which sends no pay at all, is read from its display text.
    expect(postingOf({ ...job, salary: 'ISK 25 - ISK 30', pay: null, requiredYears: null, countryCode: null }))
      .toEqual({ company: job.companyName, location: job.location });
    expect(postingOf({ ...job, salary: '$120k - $150k/yr' }))
      .toEqual({ company: job.companyName, location: job.location,
        pay: { min: 120_000, max: 150_000, currency: 'USD', period: 'year' } });
    expect(postingOf({ ...job, salary: null, pay: { min: null, max: null, period: null, currency: null } }))
      .toEqual({ company: job.companyName, location: job.location });
  });

  it('sends no pay context without the notice (no dep, false, or a failed read): the profile’s figure is written', async () => {
    for (const payToAiAllowed of [undefined, async () => false, async () => { throw new Error('storage'); }]) {
      const { answer, inputs, items } = await payRun({ found: { pay: POSTED, requiredYears: 5, countryCode: 'US' },
        ...(payToAiAllowed === undefined ? {} : { payToAiAllowed }) });
      expect(inputs[0]!.payToAi).toBeUndefined();
      expect(items).toEqual([]);
      expect(answer).toMatchObject({ ok: true, data: { writes: [{ key: SALARY.key,
        value: { kind: 'text', text: '120000' } }], awaiting: [] } });
    }
  });

  it('asks the AI with the pay context once the notice is accepted: profile, lookup and settings', async () => {
    const settings = { ...DEFAULT_SETTINGS, salary: { ...DEFAULT_SETTINGS.salary, withinPostedRange: true } };
    const { answer, inputs, sent, items } = await payRun({ payToAiAllowed: async () => true, settings,
      found: { pay: POSTED, requiredYears: 5, countryCode: 'US' } });
    expect(inputs[0]).toMatchObject({ payToAi: true, keepWithinPosted: true,
      posting: { pay: POSTED, minYears: 5, countryCode: 'US' } });
    expect(answer).toMatchObject({ ok: true, data: { writes: [], awaiting: [SALARY.key] } });
    expect(items).toHaveLength(1);
    expect(items[0]!.pay).toMatchObject({ target: { min: 120_000, max: 150_000, period: 'year', currency: 'USD' },
      posted: POSTED, requiredYears: 5, keepWithinPosted: true, fieldPeriod: 'year', fieldCurrency: 'USD' });
    expect(typeof items[0]!.pay?.experienceYears).toBe('number');
    const batch = sent.find((each) => each.kind === 'answer')!;
    expect(batch.kind === 'answer' ? batch.body.scope : null).toBe('all');
    expect(AutofillAnswerRequestSchema.safeParse(batch.body).success).toBe(true);
    // The batch's stored name holds the profile's revision, never the person's pay.
    expect(batch.kind === 'answer' ? batch.revision : null).toBe(4);
  });

  // 2026-12-10 (FIX-1, the privacy review's finding 6): an engine-own run with no read of its posting's AI policy that
  // lets the AI answer (RunMemo.payWithheld, engine/service.ts startFrame): no pay context, the profile's figure.
  it('sends no pay context in a run whose pay is withheld (an engine-own run), even with the notice accepted', async () => {
    const { answer, inputs, items } = await payRun({ payToAiAllowed: async () => true, payWithheld: true,
      found: { pay: POSTED, requiredYears: 5, countryCode: 'US' } });
    expect(inputs[0]!.payToAi).toBeUndefined();
    expect(items).toEqual([]);
    expect(answer).toMatchObject({ ok: true, data: { writes: [{ key: SALARY.key,
      value: { kind: 'text', text: '120000' } }], awaiting: [] } });
  });

  it('takes the posting country’s currency where the profile and the pay name none (D6)', async () => {
    const { items } = await payRun({ payToAiAllowed: async () => true, profile: goldenProfile(),
      found: { pay: { ...POSTED, currency: null }, countryCode: 'GB' } });
    expect(items[0]!.pay).toMatchObject({ target: null, fieldCurrency: 'GBP' });
  });

  it('sends no pay context under Profile only or with AI answers off, even with the notice accepted', async () => {
    for (const settings of [{ ...DEFAULT_SETTINGS, modes: { ...DEFAULT_SETTINGS.modes, ai: 'profile' as const } },
      { ...DEFAULT_SETTINGS, llm: { ...DEFAULT_SETTINGS.llm, answers: false } }]) {
      const { items, answer } = await payRun({ payToAiAllowed: async () => true, settings, found: { pay: POSTED } });
      expect(items).toEqual([]);
      expect(answer).toMatchObject({ ok: true, data: { writes: [{ key: SALARY.key }] } });
    }
  });

  // 2026-12-16 (docs/SPEC-AMENDMENTS.md §65, settings version 15's salary.decidedBy; the owner, of an expected salary:
  // "user can set"). Undo proof: drop the early return in frame.ts (`pay && input.salaryFromProfile`) and the profile
  // without a figure asks TailorIT's AI by the question's words.
  it('never asks TailorIT’s AI an expected salary the person has the profile decide, notice accepted or not',
    async () => {
      const decided = (withinPostedRange: boolean): Settings => ({ ...DEFAULT_SETTINGS,
        salary: { withinPostedRange, decidedBy: 'profile' } });
      // The profile's figure, its lower end, as it is or kept within the posted range.
      for (const [withinPostedRange, text] of [[false, '120000'], [true, '200000']] as const) {
        const { answer, inputs, sent, items } = await payRun({ payToAiAllowed: async () => true,
          settings: decided(withinPostedRange), found: { pay: POSTED, requiredYears: 5, countryCode: 'US' } });
        expect(inputs[0]!.payToAi).toBeUndefined();
        expect(inputs[0]!.salaryFromProfile).toBe(true);
        expect(items).toEqual([]);
        expect(sent).toEqual([]);
        expect(answer).toMatchObject({ ok: true, data: { writes: [{ key: SALARY.key, value: { kind: 'text', text } }],
          awaiting: [] } });
      }
      // None in the profile: the posted minimum where the person keeps within the posted range, else left for them.
      const posted = await payRun({ payToAiAllowed: async () => true, profile: goldenProfile(), settings: decided(true),
        found: { pay: POSTED } });
      expect(posted.sent).toEqual([]);
      expect(posted.answer).toMatchObject({ ok: true, data: { writes: [{ key: SALARY.key,
        value: { kind: 'text', text: '200000' } }], awaiting: [] } });
      for (const found of [{ pay: POSTED }, { pay: null }]) {
        const left = await payRun({ payToAiAllowed: async () => true, profile: goldenProfile(), settings: decided(false),
          found });
        expect(left.sent).toEqual([]);
        expect(left.answer).toMatchObject({ ok: true, data: { writes: [], awaiting: [] } });
      }
      // TailorIT's AI deciding (the default), the same profile without a figure is asked, as before.
      const asked = await payRun({ payToAiAllowed: async () => true, profile: goldenProfile(), found: { pay: POSTED } });
      expect(asked.items).toHaveLength(1);
    });
});

// 2026-12-11 (the owner: "If Coverletter settings is just Only when the application requires it and coverletter on
// application is optional, should not make the coverletter and don't have to upload it"): the person's cover-letter
// setting, read from the profile (documents.coverLetters), through the real planFrame and the run's letter over a
// TailorIT that records each ask.
describe('the cover-letter setting: a letter only where the application requires one', () => {
  const FROM = { tabId: 7, frameId: 0, documentId: 'doc-1', url: LEVER_URL };
  const UPLOAD = specOf('Cover Letter', 'file', { visibility: 'hidden-file-with-visible-control' });
  const BOX = specOf('Cover Letter', 'textarea');

  /** One plan/request of `spec` under the setting `mode` (undefined: the profile names none, TailorIT's default). */
  async function letterRun(spec: FieldSpec, mode: 'required' | 'always' | undefined, dryRun = false) {
    const inputs: PlanInput[] = [];
    const asked: Array<{ generate: boolean }> = [];
    const memo = { lookup: goldens.lookup } as unknown as RunMemo;
    const run = { runId: 'run-letter', tabId: 7, frameId: 0, documentId: 'doc-1', applicationKey: LEVER_KEY, dryRun,
      sensitive: 'loaded' } as unknown as RunRecord;
    const letters = {
      // The person's own letter for the job, ready.
      server: { coverLetter: async (request: { generate: boolean }) => {
        asked.push(request);
        return { ok: true, value: { letterId: 'cl-1', state: 'ready', aiWritten: false } };
      }, coverLetterState: async () => ({ ok: true, value: { state: 'ready' } }) },
      timers: { after: () => () => undefined },
      now: () => START_MS,
    } as unknown as LetterDeps;
    const planner = createPlanner({
      runs: { find: async () => run, memo: () => memo, setSensitive: async () => undefined,
        noteLetterWritten: async () => undefined } as unknown as RunRegistry,
      profiles: { get: async (): Promise<ProfileResult> => ({ ok: true, value: { profile: goldenProfile(),
        sensitiveState: 'loaded', revision: 4, resumeId: null, savedAnswers: [],
        ...(mode === undefined ? {} : { coverLetters: mode }) } }),
      loadSensitive: async () => 'loaded' as const } as unknown as ProfileCache,
      settings: { get: async () => DEFAULT_SETTINGS } as unknown as SettingsStore,
      core: { planFrame: (input) => {
        inputs.push(input);
        return planFrame(input);
      }, vocab: () => vocab, attachResume: (profile) => profile },
      chooseResume: async () => ({ id: 'resume-1', fileKind: 'pdf', fileName: 'Alex Rivera.pdf' }),
      ai: { run: async () => ({ ok: false, why: 'llm-unavailable' }) } as unknown as AiTasks,
      aiTaskIds: { aiTasks: () => ({ get: async () => null, set: async () => undefined, any: async () => false }) } as
        unknown as PlannerDeps['aiTaskIds'],
      letters,
      now: () => START_MS,
    });
    const answer = await planner.request({ v: 1, type: 'plan/request', runId: 'run-letter', pass: 1, specs: [spec],
      planKeys: [spec.key], canaries: [], notices: [] } as unknown as Parameters<typeof planner.request>[0], FROM);
    await (memo as { letter?: { idle(): Promise<void> } }).letter?.idle();
    const rows = answer.ok ? (answer.data as { results: Array<Parameters<typeof unfilledByRun>[0] & { key: string }> })
      .results : [];
    return { answer, inputs, asked, memo, row: rows.find((each) => each.key === spec.key) };
  }

  it('asks TailorIT nothing for an optional upload or text box, and the report never counts it as missing', async () => {
    for (const mode of ['required', undefined] as const) {
      for (const spec of [UPLOAD, BOX]) {
        for (const dryRun of [false, true]) {
          const { answer, inputs, asked, memo, row } = await letterRun(spec, mode, dryRun);
          const what = `${mode ?? 'none named'} ${spec.kind}${dryRun ? ' dry run' : ''}`;
          expect(inputs[0]!.lettersOnlyWhenRequired, what).toBe(true);
          expect(answer, what).toMatchObject({ ok: true, data: { writes: [], awaiting: [] } });
          expect(row, what).toMatchObject({ status: 'skipped', reason: 'cover-letter-optional', wrote: false,
            needsUserAction: false });
          expect(unfilledByRun(row!), what).toBe(false);
          // The run's letter was never asked for.
          expect(asked, what).toEqual([]);
          expect((memo as { letter?: unknown }).letter, what).toBeUndefined();
        }
      }
    }
  });

  it('asks for the letter of an upload or text box the form requires, as before', async () => {
    for (const spec of [{ ...UPLOAD, required: true }, { ...BOX, required: true }]) {
      const { answer, asked, row } = await letterRun(spec, 'required');
      expect(answer, spec.kind).toMatchObject({ ok: true, data: { awaiting: [spec.key] } });
      expect(row, spec.kind).toMatchObject({ status: 'flagged', reason: 'cover-letter-waiting' });
      expect(asked, spec.kind).toEqual([expect.objectContaining({ jobId: goldens.lookup.job.id, resumeId: 'resume-1',
        generate: false })]);
    }
  });

  it('asks for it for an optional one under "Always", as before', async () => {
    for (const spec of [UPLOAD, BOX]) {
      const { answer, inputs, asked } = await letterRun(spec, 'always');
      expect(inputs[0]!.lettersOnlyWhenRequired, spec.kind).toBeUndefined();
      expect(answer, spec.kind).toMatchObject({ ok: true, data: { awaiting: [spec.key] } });
      expect(asked, spec.kind).toHaveLength(1);
    }
  });
});
