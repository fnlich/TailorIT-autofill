import { describe, expect, it } from 'vitest';
import type { FrameReport } from '../../shared/report';
import {
  accountStepOf, awaitsDraftConfirmation, blockOf, combinedNotices, entryKindOf, framesAtPolicyCard, isReady, needsPerson,
  offersSave, overallStatus, percent, policyFromStoredCopy, progressOf, rowIconOf, sectionsOf, sheetListsOf, shownReports,
  fieldListsOf, stepText, stripToneOf, tallyOf, type ReportRow,
} from './model';

function row(key: string, section: string): ReportRow {
  return { key, label: key, kind: 'text', category: 'unknown', section, required: false, status: 'skipped', provenance: null,
    matcherStage: 'not-applicable', confidence: 0, reason: 'no-profile-value', wrote: false, verification: 'not-applicable',
    needsUserAction: false };
}

function report(frameId: number, overrides: Partial<FrameReport> = {}): FrameReport {
  return { v: 1, runId: `run-${frameId}`, frameId, platform: 'lever', adapter: 'lever', mode: 'fill', status: 'review',
    pauseReason: null, fields: [], notices: [], counters: { passes: 1, hiddenControlsIgnored: 0, deferredFields: 0 },
    updatedAt: 0, ...overrides };
}

describe('the report model', () => {
  it("lists every frame's notices once each, the plan's three sentences first", () => {
    const reports = [
      report(0, { notices: [{ code: 'validation' }, { code: 'tripwire', count: 2 }] }),
      report(3, { notices: [{ code: 'policy-unreadable' }, { code: 'tripwire' }] }),
    ];
    expect(combinedNotices(reports)).toEqual(['tripwire', 'policy-unreadable', 'validation']);
    expect(combinedNotices([])).toEqual([]);
  });

  it('groups a frame\'s rows by section, in the order the sections first appear', () => {
    const rows = [row('a', 'Contact'), row('b', 'Education'), row('c', 'Contact'), row('d', '')];
    expect(sectionsOf(rows).map(({ section, rows: list }) => [section, list.map((each) => each.key)]))
      .toEqual([['Contact', ['a', 'c']], ['Education', ['b']], ['', ['d']]]);
  });

  it('finds the status that most needs the person, and the policy decision a run waits for', () => {
    expect(overallStatus([])).toBeNull();
    expect(overallStatus([report(0, { status: 'review' }), report(2, { status: 'fill-step' })])).toBe('fill-step');
    expect(overallStatus([report(0, { status: 'handoff', pauseReason: 'captcha' }), report(2, { status: 'policy-notice' })]))
      .toBe('policy-notice');
    // Each frame that waits at the policy card, by frame id: a CAPTCHA pause beside one is not one of them.
    expect(framesAtPolicyCard([report(3, { status: 'policy-notice' }), report(0, { status: 'handoff', pauseReason: 'captcha' }),
      report(2, { status: 'policy-notice' })]).map((each) => each.frameId)).toEqual([2, 3]);
    expect(framesAtPolicyCard([report(0)])).toEqual([]);
  });

  it('shows a confidence as a whole percent, inside 0 to 100', () => {
    expect([percent(0), percent(0.854), percent(1), percent(1.2), percent(-1)]).toEqual(['0%', '85%', '100%', '100%', '0%']);
  });
});

describe('the report model (Phase 6)', () => {
  const flagged = (overrides: Partial<ReportRow> = {}): ReportRow => ({ ...row('k', 'Contact'), status: 'flagged',
    category: 'screening.other', needsUserAction: true, detail: { userEdited: true }, ...overrides });

  it('reads a step as the adapter’s progress line where the report has one, else by its number', () => {
    expect(stepText({ index: 1, progress: 'Step 2 of 4: Experience' })).toBe('Step 2 of 4: Experience');
    expect(stepText({ index: 1 })).toBe('Step 2');
    expect(stepText({ index: 0, of: 6 })).toBe('Step 1 of 6');
  });

  it('offers Save my answer only on a flagged field the person changed, of a kind a saved answer may answer', () => {
    expect(offersSave(flagged())).toBe(true);
    expect(offersSave(flagged({ category: 'freeText.whyCompany', kind: 'textarea' }))).toBe(true);
    expect(offersSave(flagged({ detail: {} }))).toBe(false);
    expect(offersSave(flagged({ status: 'verified' }))).toBe(false);
    expect(offersSave(flagged({ status: 'blocked' }))).toBe(false);
    for (const category of ['eeo.gender', 'workAuth.sponsorship', 'consent.privacy', 'attentionCheck', 'file.resume'] as const) {
      expect(offersSave(flagged({ category })), category).toBe(false);
    }
    expect(offersSave(flagged({ kind: 'file' }))).toBe(false);
  });

  // 2026-12-15 (review; the owner: "They will be fetched from resume."): the person's skills and a role's description
  // are the run's resume's alone, so no saved answer is ever read for them and none is offered. Undo proof: check the
  // class alone in offersSave (CLASS_POLICIES, as before) and the first loop offers it.
  it('offers no Save my answer on the person’s skills or a role’s description, the run’s resume’s alone', () => {
    for (const category of ['skills.list', 'skills.experienceWith', 'experience.description'] as const) {
      expect(offersSave(flagged({ category, kind: 'textarea' })), category).toBe(false);
    }
    // The years with something and the certifications, a profile's own answers, still offer it.
    expect(offersSave(flagged({ category: 'experience.yearsIn' }))).toBe(true);
    expect(offersSave(flagged({ category: 'skills.certifications' }))).toBe(true);
  });

  it('knows an AI draft that waits for the person, and a policy notice from the saved copy alone', () => {
    expect(awaitsDraftConfirmation({ ...row('d', ''), provenance: 'llm-draft', needsUserAction: true })).toBe(true);
    expect(awaitsDraftConfirmation({ ...row('d', ''), provenance: 'llm-draft', needsUserAction: false })).toBe(false);
    expect(awaitsDraftConfirmation({ ...row('d', ''), provenance: 'profile', needsUserAction: true })).toBe(false);
    expect(policyFromStoredCopy(report(0, { notices: [{ code: 'policy' }, { code: 'policy-stored-copy' }] }))).toBe(true);
    expect(policyFromStoredCopy(report(0, { notices: [{ code: 'policy' }] }))).toBe(false);
    // The stored-copy line is said under the policy notice, never as one of its own.
    expect(combinedNotices([report(0, { notices: [{ code: 'policy' }, { code: 'policy-stored-copy' }] })])).toEqual(['policy']);
  });
});

describe('the report model (the completion)', () => {
  let made = 0;
  const at = (status: ReportRow['status'], overrides: Partial<ReportRow> = {}): ReportRow => {
    made += 1;
    return { ...row(`${status}-${made}`, 'Contact'), status, ...overrides };
  };

  it('needs the person only for a hard-rule stop (v4, D1: a bot check asked as a question), whatever its status', () => {
    expect(needsPerson(at('flagged'))).toBe(false);
    expect(needsPerson(at('flagged', { reason: 'bot-check' }))).toBe(true);
    expect(needsPerson(at('blocked', { needsUserAction: false }))).toBe(false);
    expect(needsPerson(at('filled', { provenance: 'llm-draft', needsUserAction: true }))).toBe(false);
    expect(needsPerson(at('verified'))).toBe(false);
    expect(needsPerson(at('skipped'))).toBe(false);
    expect([rowIconOf(at('flagged')), rowIconOf(at('blocked')), rowIconOf(at('verified')), rowIconOf(at('filled')),
      rowIconOf(at('skipped')), rowIconOf(at('skipped', { reason: 'already-correct' }))])
      // v4 (D1): a field not filled shows no alert, and a refused one is left out (no x-circle): the empty icon.
      .toEqual(['minus-circle', 'minus-circle', 'check-circle', 'check', 'minus-circle', 'check']);
  });

  it('counts ready, needing and required rows across frames; a field that held its answer is ready', () => {
    const reports = [
      report(0, { fields: [at('verified', { required: true }), at('filled'), at('flagged', { required: true, needsUserAction: true }),
        at('skipped', { reason: 'already-correct', required: true }), at('skipped')] }),
      report(4, { mode: 'fill', status: 'fill-step', fields: [at('blocked'), at('skipped', { reason: 'end-date-not-applicable' })] }),
    ];
    expect(isReady(at('skipped', { reason: 'already-correct' }))).toBe(true);
    // v4 (D1): what is written is ready, and only a hard-rule stop needs the person.
    expect(isReady(at('verified', { needsUserAction: true }))).toBe(true);
    expect(tallyOf(reports)).toEqual({
      byStatus: { verified: 1, filled: 1, skipped: 3, flagged: 1, blocked: 1 },
      ready: 4,
      needsYou: 0,
      required: { ready: 2, of: 2 },
      dryRun: false,
      working: true,
    });
    expect(tallyOf([report(0, { mode: 'dry-run', fields: [at('verified')] })])).toMatchObject({ dryRun: true, working: false });
  });

  it('has no tally without a row', () => {
    expect(tallyOf([])).toBeNull();
    expect(tallyOf([report(0), report(2)])).toBeNull();
  });

  it('tones the strip by run status and what needs the person', () => {
    expect(['detect', 'fill-step', 'wait-transition'].map((status) => stripToneOf(status as never, 0)))
      .toEqual(['working', 'working', 'working']);
    expect([stripToneOf('policy-notice', 0), stripToneOf('auth-needed', 0), stripToneOf('handoff', 0)])
      .toEqual(['attention', 'attention', 'attention']);
    expect([stripToneOf('review', 2), stripToneOf('review', 0), stripToneOf('done', 0), stripToneOf('stopped', 3)])
      .toEqual(['attention', 'done', 'done', 'neutral']);
  });
});

describe('the report model (v4 ui, D8)', () => {
  it('leaves blocked rows out of what the person is shown and counted, and passes a report with none as it is', () => {
    const blocked = { ...row('trap', 'Contact'), status: 'blocked' as const, required: true };
    const kept = { ...row('name', 'Contact'), status: 'verified' as const, wrote: true, required: true };
    const clean = report(2, { fields: [kept] });
    const shown = shownReports([report(0, { fields: [kept, blocked] }), clean]);
    expect(shown.map((each) => each.fields.map((field) => field.key))).toEqual([['name'], ['name']]);
    expect(shown[1]).toBe(clean);
    expect(fieldListsOf([report(0, { fields: [kept, blocked] })]).required.map((entry) => entry.row.key)).toEqual(['name']);
  });

  it('leaves out every row the run leaves out of the counts (shared/report.ts leftOut), so the lists and the progress agree (the v4 review, L-M7)', () => {
    const kept = { ...row('name', 'Contact'), status: 'verified' as const, wrote: true, required: true };
    // Each kind by its reason alone, whatever status the run gave it, and a guard's refusal by its status.
    const left = [
      { ...row('honeypot', 'Contact'), status: 'flagged' as const, reason: 'honeypot' as const, required: true },
      { ...row('camouflaged', 'Contact'), status: 'flagged' as const, reason: 'not-user-visible' as const, required: true },
      { ...row('unseen-label', 'Contact'), status: 'flagged' as const, reason: 'no-visible-label' as const, required: true },
      { ...row('ai-label', 'Contact'), status: 'flagged' as const, reason: 'tripwire-in-label' as const },
      { ...row('canary', 'Contact'), status: 'blocked' as const, reason: 'canary-in-value' as const },
    ];
    for (const each of left) {
      const reports = [report(0, { fields: [kept, each] })];
      expect(shownReports(reports)[0]!.fields.map((field) => field.key), each.key).toEqual(['name']);
      const lists = fieldListsOf(reports);
      expect([...lists.required, ...lists.optional].map((entry) => entry.row.key), each.key).toEqual(['name']);
      expect(progressOf(reports), each.key).toMatchObject({ filled: 1, of: lists.required.length });
    }
  });
});

// v5 p1-panel (PLAN decision 4): the progress sheet's groups.
describe('the progress sheet’s groups (v5)', () => {
  const filled = (key: string, section: string, category: ReportRow['category'], required = false): ReportRow =>
    ({ ...row(key, section), category, status: 'verified', wrote: true, required, provenance: 'profile', reason: 'ok' });

  it('reads a block from a section key, and an entry kind from a block’s education or work experience row', () => {
    expect([blockOf('education[0]'), blockOf('experience[12]'), blockOf('Education'), blockOf('education[x]')])
      .toEqual([0, 12, null, null]);
    expect(entryKindOf({ category: 'education.school', section: 'education[1]' })).toBe('education');
    expect(entryKindOf({ category: 'experience.title', section: 'work[0]' })).toBe('experience');
    // Outside a block, or another family: not an entry.
    expect(entryKindOf({ category: 'education.highestLevel', section: 'Education' })).toBeNull();
    expect(entryKindOf({ category: 'contact.email', section: 'contact[0]' })).toBeNull();
  });

  it('groups each frame’s blocks into numbered entries, counts the profile’s entries not added, keeps the rest listed', () => {
    const reports = [report(0, {
      fields: [filled('name', 'Contact', 'unknown', true), filled('school-1', 'education[1]', 'education.school'),
        { ...row('school-0', 'education[0]'), category: 'education.school', status: 'flagged', required: true },
        filled('title-0', 'experience[0]', 'experience.title')],
      repeatables: [{ kind: 'education', added: 2, of: 4 }, { kind: 'language', added: 0, of: 1 }],
    }), report(2, { fields: [filled('school-0', 'education[0]', 'education.school')] })];
    const lists = sheetListsOf(reports);
    expect(lists.groups.map((group) => [group.frameId, group.kind, group.progress, group.count, group.notAdded,
      group.entries.map((entry) => [entry.block, entry.place, entry.progress, entry.rows.map((each) => each.row.key)])]))
      .toEqual([
        [0, 'education', 'missing', { added: 2, of: 4 }, [3, 4], [[0, 1, 'missing', ['school-0']], [1, 2, 'filled', ['school-1']]]],
        [0, 'experience', 'filled', null, [], [[0, 1, 'filled', ['title-0']]]],
        [2, 'education', 'filled', null, [], [[0, 1, 'filled', ['school-0']]]],
      ]);
    // The counts of sections no group lists stay as lines; the rows in no entry stay in the lists.
    expect(lists.counts).toEqual([{ kind: 'language', added: 0, of: 1, frameId: 0 }]);
    expect(lists.required.map((entry) => entry.row.key)).toEqual(['name']);
    expect(lists.optional).toEqual([]);
    // The progress still counts every row: the grouping moves rows, never drops them.
    expect(progressOf(reports)).toMatchObject({ filled: 1, of: 2, requiredOnly: true });
  });

  it('says the account step of a run at its sign-in: working while Sign-in Auto signs in, else waiting', () => {
    const at = (notices: FrameReport['notices']) => [report(0, { status: 'auth-needed', notices })];
    expect(accountStepOf(at([{ code: 'sign-in-auto' }]), 'sign-in')).toEqual({ kind: 'sign-in', progress: 'working' });
    expect(accountStepOf(at([{ code: 'sign-in-auto' }]), 'create-account')).toEqual({ kind: 'create-account',
      progress: 'working' });
    expect(accountStepOf(at([{ code: 'sign-in-failed' }]), 'sign-in')).toEqual({ kind: 'sign-in', progress: 'missing' });
    expect(accountStepOf(at([]))).toEqual({ kind: 'sign-in', progress: 'missing' });
    expect(accountStepOf([report(0, { status: 'review' })], 'sign-in')).toBeNull();
  });
});
