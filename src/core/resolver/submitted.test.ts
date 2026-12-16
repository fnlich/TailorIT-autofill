/*
 * v1.3 B: the person's own answers from applications they submitted before (submitted.ts, resolve.ts, the Guard).
 * v1.5 X: and the answers TailorIT prepared for the job ahead of time (findDraftAnswer, provenance prebuilt).
 * Undo proofs: each `it` names the rule whose removal fails it.
 */
import { describe, expect, it } from 'vitest';
import { checkCategoryPolicy, checkProvenance, checkProvenanceShape } from '../guard/provenance';
import { fieldOf, goldenProfile, inputOf, planOf, specOf } from '../plan/plan.testkit';
import { planFrame } from '../plan/frame';
import { normalizeLabel } from '../text/normalize';
import type { FieldSpec } from '../types/field';
import type { SubmittedAnswer } from '../types/submitted';
import { type DraftContext, findDraftAnswer, findSubmittedAnswer, restsOnResume, submittedFitsKind } from './submitted';

const hiking = specOf('Do you enjoy hiking on weekends?', 'radio', { optionLabels: ['Yes', 'No'] });
const answerOf = (spec: FieldSpec, extra: Partial<SubmittedAnswer> = {}): SubmittedAnswer => ({ id: 'r1.s0',
  labelKey: normalizeLabel(spec.label), optionSetHash: spec.optionSetHash, kind: spec.kind,
  answer: { kind: 'options', labels: ['No'] }, sameJob: false, submittedAt: 10, ...extra });
const open = { category: 'unknown', policy: 'unknown', screened: false, sensitiveReady: true } as const;

describe('findSubmittedAnswer', () => {
  it('takes another job’s answer only by the same normalized label and option set', () => {
    expect(findSubmittedAnswer(hiking, [answerOf(hiking)], open)?.answer.id).toBe('r1.s0');
    const changed = specOf('Do you enjoy hiking on weekends?', 'radio', { optionLabels: ['Yes', 'No', 'Sometimes'] });
    expect(findSubmittedAnswer(changed, [answerOf(hiking)], open)).toBeNull();
    expect(findSubmittedAnswer(hiking, [answerOf(hiking, { labelKey: 'do you enjoy running' })], open)).toBeNull();
  });

  it('ranks this job’s answer first, then the newest', () => {
    const found = findSubmittedAnswer(hiking, [answerOf(hiking, { id: 'other', submittedAt: 99 }),
      answerOf(hiking, { id: 'own', sameJob: true, answer: { kind: 'options', labels: ['Yes'] } })], open);
    expect(found?.answer.id).toBe('own');
    expect(findSubmittedAnswer(hiking, [answerOf(hiking, { id: 'a' }), answerOf(hiking, { id: 'b', submittedAt: 20 })],
      open)?.answer.id).toBe('b');
  });

  // Undo proof: drop stillOffered and `gone` is false.
  it('flags this job’s option answer that the form no longer offers (gone), and takes one it still offers', () => {
    const changed = specOf('Do you enjoy hiking on weekends?', 'radio', { optionLabels: ['Yes', 'Sometimes'] });
    const own = answerOf(hiking, { sameJob: true });
    expect(findSubmittedAnswer(changed, [own], open)).toEqual({ answer: own, gone: true });
    const kept = specOf('Do you enjoy hiking on weekends?', 'radio', { optionLabels: ['No', 'Maybe'] });
    expect(findSubmittedAnswer(kept, [own], open)).toEqual({ answer: own, gone: false });
    // A list not read yet: planned as a choice, so the loop reads it.
    expect(findSubmittedAnswer({ ...hiking, options: 'lazy', optionSetHash: 'lazy' as FieldSpec['optionSetHash'] }, [own],
      open)).toEqual({ answer: own, gone: false });
  });

  // Undo proof: let OTHER_JOB_CLASSES take 'eeo', 'legal', 'sensitive' or 'free-text', or drop `screened`.
  it('never takes another job’s answer for a sensitive question, a screened one or free text', () => {
    for (const policy of ['eeo', 'legal', 'sensitive', 'free-text'] as const) {
      expect(findSubmittedAnswer(hiking, [answerOf(hiking)], { ...open, policy }), policy).toBeNull();
    }
    expect(findSubmittedAnswer(hiking, [answerOf(hiking)], { ...open, screened: true })).toBeNull();
    expect(findSubmittedAnswer(hiking, [answerOf(hiking)], { ...open, policy: 'profile' })).not.toBeNull();
  });

  // Undo proof: drop the sensitiveReady check and the not-loaded line fails.
  it('takes this job’s answer to a sensitive question only while the sensitive part is loaded', () => {
    const own = answerOf(hiking, { sameJob: true });
    for (const policy of ['eeo', 'legal', 'sensitive'] as const) {
      expect(findSubmittedAnswer(hiking, [own], { ...open, policy })?.answer.id, policy).toBe('r1.s0');
      expect(findSubmittedAnswer(hiking, [own], { ...open, policy, sensitiveReady: false }), policy).toBeNull();
    }
  });

  it('never fills a consent, an attention check or an upload, whoever’s', () => {
    const own = answerOf(hiking, { sameJob: true });
    for (const policy of ['consent', 'attention', 'file'] as const) {
      expect(findSubmittedAnswer(hiking, [own, answerOf(hiking)], { ...open, policy }), policy).toBeNull();
    }
  });

  it('tells this job’s same-labelled questions apart by section, then by place', () => {
    const school = specOf('Notes', 'text', { section: { id: 'education', block: 1 }, ordinal: 0 });
    const text = (value: string, extra: Partial<SubmittedAnswer>) => answerOf(school, { sameJob: true,
      answer: { kind: 'text', text: value }, ...extra });
    const answers = [text('first', { id: 'a', questionId: 1, section: 'education[0]', order: 3 }),
      text('second', { id: 'b', questionId: 2, section: 'education[1]', order: 7 })];
    expect(findSubmittedAnswer(school, answers, open)?.answer.id).toBe('b');
    const twice = [text('one', { id: 'a', questionId: 1, section: 'main', order: 3 }),
      text('two', { id: 'b', questionId: 2, section: 'main', order: 9 })];
    expect(findSubmittedAnswer(specOf('Notes', 'text', { ordinal: 1 }), twice, open)?.answer.id).toBe('b');
    expect(findSubmittedAnswer(specOf('Notes', 'text', { ordinal: 0 }), twice, open)?.answer.id).toBe('a');
  });

  it('fits only a shape the kind can take', () => {
    expect(submittedFitsKind({ kind: 'options', labels: ['A', 'B'] }, 'radio')).toBe(false);
    expect(submittedFitsKind({ kind: 'options', labels: ['A'] }, 'typeahead-remote')).toBe(true);
    expect(submittedFitsKind({ kind: 'text', text: 'x' }, 'date')).toBe(false);
    expect(submittedFitsKind({ kind: 'checked', checked: true }, 'checkbox')).toBe(true);
  });
});

describe('the resolver step before any AI (planFrame)', () => {
  // Undo proof: remove the v1.3 B block of resolveField and the question waits for the AI instead.
  it('fills an unknown question from another job’s answer: provenance submitted-before, no AI asked', () => {
    const answer = answerOf(hiking);
    const output = planOf([hiking], { submittedAnswers: [answer] });
    const { write, row } = fieldOf(output, hiking);
    expect(write?.origin).toEqual({ provenance: 'submitted-before', submittedId: 'r1.s0', sameJob: false });
    expect(write?.value).toMatchObject({ kind: 'option', index: 1 });
    expect(row).toMatchObject({ status: 'verified', provenance: 'submitted-before', reason: 'submitted-before' });
    expect(output.awaiting).toEqual([]);
    expect(output.ask).toBeUndefined();
    // Without it, the same question waits for TailorIT's AI.
    expect(planOf([hiking]).awaiting).toEqual([hiking.key]);
  });

  // Undo proof: let the step run before the profile (or for a result.ok value) and the profile's email loses.
  it('lets the profile win over an earlier answer for a profile question (module header)', () => {
    const email = specOf('Email', 'text', { autocomplete: ['email'] });
    const earlier = answerOf(email, { sameJob: true, answer: { kind: 'text', text: 'old@example.com' } });
    const { write } = fieldOf(planOf([email], { submittedAnswers: [earlier] }), email);
    expect(write?.origin.provenance).toBe('profile');
    expect(write?.value).toEqual({ kind: 'text', text: goldenProfile().contact.email });
  });

  // Undo proof: drop `gone`'s flagged return and the field is written or asked of the AI.
  it('flags, never writes and never asks the AI for, this job’s answer whose option is gone', () => {
    const changed = specOf('Do you enjoy hiking on weekends?', 'radio', { optionLabels: ['Yes', 'Sometimes'] });
    const output = planOf([changed], { submittedAnswers: [answerOf(hiking, { sameJob: true })] });
    const { write, row } = fieldOf(output, changed);
    expect(write).toBeUndefined();
    expect(row).toMatchObject({ status: 'flagged', reason: 'submitted-option-gone' });
    expect(output.awaiting).toEqual([]);
  });

  // Undo proof: let another job's answer through for an EEO question and the decline default is replaced.
  it('fills an EEO question from this job’s answer (sensitive part loaded), never from another job’s', () => {
    const gender = specOf('Gender', 'select', { optionLabels: ['Male', 'Female', 'Decline To Self Identify'] });
    const own = answerOf(gender, { sameJob: true, answer: { kind: 'options', labels: ['Female'] } });
    const profile = { ...goldenProfile(), eeo: { ...goldenProfile().eeo, gender: undefined } } as ReturnType<typeof goldenProfile>;
    const mine = fieldOf(planFrame(inputOf([gender], { profile, submittedAnswers: [own] })), gender);
    expect(mine.write?.origin).toEqual({ provenance: 'submitted-before', submittedId: 'r1.s0', sameJob: true });
    const theirs = fieldOf(planFrame(inputOf([gender], { profile, submittedAnswers: [{ ...own, sameJob: false }] })), gender);
    expect(theirs.write?.origin.provenance).not.toBe('submitted-before');
    // Not loaded: this job's answer waits too.
    const notLoaded = fieldOf(planFrame(inputOf([gender], { profile, sensitiveState: 'not-shared',
      submittedAnswers: [own] })), gender);
    expect(notLoaded.write?.origin.provenance).not.toBe('submitted-before');
  });

  it('the Guard checks the earlier answer is the run’s, for this question, and whose it says it is', () => {
    const answer = answerOf(hiking);
    const write = fieldOf(planOf([hiking], { submittedAnswers: [answer] }), hiking).write!;
    const ctx = { profile: goldenProfile(), savedAnswers: [], submittedAnswers: [answer] };
    expect(checkProvenance(write, hiking, 'unknown', ctx)).toEqual({ ok: true });
    expect(checkProvenance(write, hiking, 'unknown', { ...ctx, submittedAnswers: [] }).ok).toBe(false);
    expect(checkProvenance({ ...write, origin: { ...write.origin, sameJob: true } as typeof write.origin }, hiking,
      'unknown', ctx).ok).toBe(false);
    const other = specOf('Do you like camping?', 'radio', { optionLabels: ['Yes', 'No'] });
    expect(checkProvenance(write, other, 'unknown', ctx).ok).toBe(false);
  });
});

// ── v1.5 X (PLAN decision 4): the answers TailorIT prepared for the job (its job application draft) ──
describe('the answers TailorIT prepared for the job (v1.5 X)', () => {
  const draftOf = (spec: FieldSpec, extra: Partial<SubmittedAnswer> = {}): SubmittedAnswer => answerOf(spec,
    { id: 'r1.d0', sameJob: true, draft: true, answer: { kind: 'options', labels: ['Yes'] }, ...extra });
  const why = specOf('Why do you want to work here?', 'textarea');
  const whyDraft = draftOf(why, { id: 'r1.d1', answer: { kind: 'text', text: 'I build ordering platforms.' } });

  // Undo proof: remove the draft step of resolveField and the question waits for the AI.
  it('fills a gap with provenance prebuilt and the note prebuilt-answer, and asks no AI about it', () => {
    const output = planOf([hiking, why], { submittedAnswers: [draftOf(hiking), whyDraft] });
    const hike = fieldOf(output, hiking);
    expect(hike.write?.origin).toEqual({ provenance: 'prebuilt', draftId: 'r1.d0' });
    expect(hike.write?.value).toMatchObject({ kind: 'option', index: 0 });
    expect(hike.row).toMatchObject({ status: 'verified', provenance: 'prebuilt', reason: 'prebuilt-answer' });
    const text = fieldOf(output, why);
    expect(text.write?.value).toEqual({ kind: 'text', text: 'I build ordering platforms.' });
    expect(text.row).toMatchObject({ provenance: 'prebuilt', reason: 'prebuilt-answer' });
    expect(output.awaiting).toEqual([]);
    expect(output.ask).toBeUndefined();
  });

  // Undo proof: run the draft step before the profile, or before this job's own answer, and these fail.
  it('comes after a saved answer, the profile, and this job’s own earlier answer; before another job’s and any AI', () => {
    const email = specOf('Email', 'text', { autocomplete: ['email'] });
    expect(fieldOf(planOf([email], { submittedAnswers: [draftOf(email, { answer: { kind: 'text', text: 'x@y.z' } })] }),
      email).write?.origin.provenance).toBe('profile');
    const own = answerOf(hiking, { id: 'own', sameJob: true, answer: { kind: 'options', labels: ['No'] } });
    const other = answerOf(hiking, { id: 'other', sameJob: false, submittedAt: 99 });
    expect(fieldOf(planOf([hiking], { submittedAnswers: [draftOf(hiking), own, other] }), hiking).write?.origin)
      .toEqual({ provenance: 'submitted-before', submittedId: 'own', sameJob: true });
    expect(fieldOf(planOf([hiking], { submittedAnswers: [other, draftOf(hiking)] }), hiking).write?.origin)
      .toEqual({ provenance: 'prebuilt', draftId: 'r1.d0' });
    // This job's own answer whose option is gone stays the person's (flagged), as before: no draft in its place.
    const changed = specOf('Do you enjoy hiking on weekends?', 'radio', { optionLabels: ['Yes', 'Sometimes'] });
    const gone = fieldOf(planOf([changed], { submittedAnswers: [own, draftOf(changed)] }), changed);
    expect(gone.row).toMatchObject({ status: 'flagged', reason: 'submitted-option-gone' });
  });

  // Undo proof: let DRAFT_CLASSES take 'eeo', 'legal', 'sensitive' or 'consent', or drop `screened`.
  it('never fills a sensitive, consent or attention-check question, a screened one, or an upload', () => {
    const draft = draftOf(hiking);
    for (const policy of ['eeo', 'legal', 'sensitive', 'consent', 'attention', 'file'] as const) {
      expect(findDraftAnswer(hiking, [draft], { category: 'unknown', policy, screened: false }), policy).toBeNull();
    }
    expect(findDraftAnswer(hiking, [draft], { category: 'unknown', policy: 'unknown', screened: true })).toBeNull();
    expect(findDraftAnswer(hiking, [draft], { category: 'unknown', policy: 'unknown', screened: false })?.id).toBe('r1.d0');
    // A profile question only in the categories an AI may answer (ANSWERABLE_PROFILE_CATEGORIES).
    expect(findDraftAnswer(hiking, [draft], { category: 'contact.email', policy: 'profile', screened: false })).toBeNull();
    const upload = specOf('Resume', 'file');
    expect(findDraftAnswer(upload, [draftOf(upload, { answer: { kind: 'text', text: 'resume.pdf' } })],
      { category: 'unknown', policy: 'unknown', screened: false })).toBeNull();
    // In a plan: an EEO question the profile leaves open keeps its decline default, the draft unused; a consent stays
    // the policy's; an attention check the person's.
    const gender = specOf('Gender', 'select', { optionLabels: ['Male', 'Female', 'Decline To Self Identify'] });
    const profile = { ...goldenProfile(), eeo: { ...goldenProfile().eeo, gender: undefined } } as ReturnType<typeof goldenProfile>;
    const eeo = fieldOf(planFrame(inputOf([gender], { profile, submittedAnswers: [draftOf(gender,
      { answer: { kind: 'options', labels: ['Female'] } })] })), gender);
    expect(eeo.write?.origin.provenance).not.toBe('prebuilt');
    const consent = specOf('I agree to the privacy policy', 'checkbox');
    expect(fieldOf(planOf([consent], { submittedAnswers: [draftOf(consent, { answer: { kind: 'checked', checked: true } })] }),
      consent).write?.origin.provenance).not.toBe('prebuilt');
    const attention = specOf('To show you read this, select Blue', 'radio', { optionLabels: ['Red', 'Blue'] });
    const check = fieldOf(planOf([attention], { submittedAnswers: [draftOf(attention, { answer: { kind: 'options',
      labels: ['Blue'] } })] }), attention);
    expect(check.write).toBeUndefined();
    expect(check.row?.reason).toBe('attention-check');
  });

  // Undo proof: take a draft whose option is gone and it is written.
  it('leaves a draft whose option the form no longer offers to the AI, unflagged', () => {
    const changed = specOf('Do you enjoy hiking on weekends?', 'radio', { optionLabels: ['Maybe', 'Sometimes'] });
    const output = planOf([changed], { submittedAnswers: [draftOf(hiking)] });
    expect(fieldOf(output, changed).write).toBeUndefined();
    expect(output.awaiting).toEqual([changed.key]);
  });

  it('the Guard checks a prepared answer is the run’s, for this question, and lets it fill no sensitive class', () => {
    const draft = draftOf(hiking);
    const write = fieldOf(planOf([hiking], { submittedAnswers: [draft] }), hiking).write!;
    const ctx = { profile: goldenProfile(), savedAnswers: [], submittedAnswers: [draft] };
    expect(checkProvenance(write, hiking, 'unknown', ctx)).toEqual({ ok: true });
    expect(checkProvenance(write, hiking, 'unknown', { ...ctx, submittedAnswers: [] }).ok).toBe(false);
    // Not a draft (a person's earlier answer of the same id) is no prepared answer.
    const { draft: _mark, ...earlier } = draft;
    expect(checkProvenance(write, hiking, 'unknown', { ...ctx, submittedAnswers: [earlier] }).ok).toBe(false);
    const other = specOf('Do you like camping?', 'radio', { optionLabels: ['Yes', 'No'] });
    expect(checkProvenance(write, other, 'unknown', ctx).ok).toBe(false);
    // Undo proof: add 'prebuilt' to a sensitive class's provenances and these pass.
    for (const category of ['eeo.gender', 'workAuth.sponsorship', 'screening.criminalHistory', 'salary.expected',
      'consent.privacy', 'attentionCheck', 'file.resume'] as const) {
      expect(checkCategoryPolicy(write.origin, category).ok, category).toBe(false);
    }
    expect(checkCategoryPolicy(write.origin, 'unknown').ok).toBe(true);
    // A draft never names a file or a date.
    expect(checkProvenanceShape({ ...write, value: { kind: 'file', ref: 'resume' } }).ok).toBe(false);
  });
});
// ── end v1.5 X ──

// ── 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
// profiles. They will be fetched from resume.") ──
describe('the person’s skills and a role’s description: the run’s resume’s alone (2026-12-15)', () => {
  const RESUME_ONLY = ['skills.list', 'skills.experienceWith', 'experience.description'] as const;

  // Undo proof: drop `!fromResume(ctx)` from otherJobAllowed and another job's answer is taken.
  it('takes no other job’s answer to a skills question or a role’s description; this job’s own still', () => {
    for (const category of RESUME_ONLY) {
      const ctx = { ...open, category, policy: 'profile' } as const;
      expect(findSubmittedAnswer(hiking, [answerOf(hiking)], ctx), category).toBeNull();
      expect(findSubmittedAnswer(hiking, [answerOf(hiking, { sameJob: true })], ctx)?.answer.id, category)
        .toBe('r1.s0');
    }
    // The person's certifications are their profile's, no resume's: another job's answer still fills them.
    expect(findSubmittedAnswer(hiking, [answerOf(hiking)], { ...open, category: 'skills.certifications',
      policy: 'profile' })?.answer.id).toBe('r1.s0');
  });

  // Undo proof: drop the fromResume line of findDraftAnswer and the prepared answer is taken. 2026-12-16 (review; the
  // lead's D1b): read the years with something by their category again (fromResume's fallback: the first round's
  // RESUME_CLAIM_CATEGORIES) and a title's years, which rest on no resume, lose theirs.
  it('takes no answer TailorIT prepared for them; the years with something by the caller’s reading of their words',
    () => {
      const draft = answerOf(hiking, { id: 'r1.d0', sameJob: true, draft: true });
      const draftOf = (category: DraftContext['category'], policy: DraftContext['policy'], fromResume?: true) =>
        findDraftAnswer(hiking, [draft], { category, policy, screened: false, ...(fromResume ? { fromResume } : {}) });
      for (const category of RESUME_ONLY) expect(draftOf(category, 'profile'), category).toBeNull();
      // The years with something, and the total years, take it unless the caller reads the question as resting on
      // the run's resume (restsOnResume: "... 3+ years of experience with Kafka?", never "... as a Pastry Chef?").
      expect(draftOf('experience.yearsIn', 'profile')?.id).toBe('r1.d0');
      expect(draftOf('experience.yearsIn', 'profile', true)).toBeNull();
      expect(draftOf('experience.totalYears', 'profile')?.id).toBe('r1.d0');
      // A question the caller reads as resting on the resume takes none either, whatever its category.
      expect(draftOf('screening.other', 'unknown', true)).toBeNull();
      expect(draftOf('screening.other', 'unknown')?.id).toBe('r1.d0');
    });

  // Undo proof: drop a line of restsOnResume and its case reads false. 2026-12-16 (review; the lead's D1b): read the
  // years with something by their category again and the title's years read true; drop 'unknown' from SKILL_WORDED
  // and "Rate your proficiency in SQL" reads false.
  it('restsOnResume: the skills, a role’s description, a skill question by its words, an unread box in a job’s entry',
    () => {
      const box = (label: string, kind: FieldSpec['kind'] = 'text', description = '') =>
        ({ label, description, kind, section: { id: 'questions' } });
      for (const category of RESUME_ONLY) expect(restsOnResume(box('Anything'), category), category).toBe(true);
      // The years with something, a screening question, one the rules do not read: by the question's own words.
      const kafka = box('Do you have 3+ years of experience with Kafka?', 'radio');
      expect(restsOnResume(kafka, 'experience.yearsIn')).toBe(true);
      expect(restsOnResume(box('Do you have 2+ years of experience as a Pastry Chef?', 'radio'), 'experience.yearsIn'))
        .toBe(false);
      expect(restsOnResume(box('How many years of experience do you have with React?'), 'screening.other')).toBe(true);
      expect(restsOnResume(box('How many years have you lived at your current address?'), 'screening.other'))
        .toBe(false);
      expect(restsOnResume(box('Rate your proficiency in SQL'), 'unknown')).toBe(true);
      expect(restsOnResume(box('Python', 'text', 'Your years of experience with it.'), 'unknown')).toBe(true);
      expect(restsOnResume(box('Which of our offices would you visit first?'), 'unknown')).toBe(false);
      // Any other category is its own: the certifications, the total years, free text.
      expect(restsOnResume(box('Skills and certifications'), 'skills.certifications')).toBe(false);
      expect(restsOnResume(box('How many years of experience do you have with React?'), 'experience.totalYears'))
        .toBe(false);
      expect(restsOnResume(box('Describe your experience with Kafka', 'textarea'), 'freeText.other')).toBe(false);
      // A box of text the rules do not read in a job's entry, and nothing else there.
      const job = { ...box('Accomplishments', 'textarea'), section: { id: 'experience', block: 1 } };
      expect(restsOnResume(job, 'unknown')).toBe(true);
      expect(restsOnResume({ ...job, kind: 'select' }, 'unknown')).toBe(false);
      expect(restsOnResume({ ...job, section: { id: 'education', block: 1 } }, 'unknown')).toBe(false);
      expect(restsOnResume({ ...job, section: { id: 'questions' } }, 'unknown')).toBe(false);
      // Another job's answer to such a box is refused through the flag; this job's own stays.
      const ctx = { ...open, fromResume: true } as const;
      expect(findSubmittedAnswer(hiking, [answerOf(hiking)], ctx)).toBeNull();
      expect(findSubmittedAnswer(hiking, [answerOf(hiking, { sameJob: true })], ctx)?.answer.id).toBe('r1.s0');
    });

  // Undo proof: drop skills.list from categories.ts RESUME_ONLY_CATEGORIES and COBOL or Fortran is written.
  it('in a plan: a Skills box the run’s resume leaves empty waits for the AI, never another job’s or a prepared answer',
    () => {
      const skills = specOf('Skills', 'text');
      const other = answerOf(skills, { answer: { kind: 'text', text: 'COBOL' } });
      const draft = answerOf(skills, { id: 'r1.d0', sameJob: true, draft: true,
        answer: { kind: 'text', text: 'Fortran' } });
      const output = planOf([skills], { profile: { ...goldenProfile(), skills: [] }, submittedAnswers: [other, draft] });
      expect(fieldOf(output, skills).write).toBeUndefined();
      expect(output.awaiting).toEqual([skills.key]);
    });

  it('in a plan: a role’s description the run’s resume leaves empty stays for the person', () => {
    const description = specOf('Description', 'textarea', { section: { id: 'experience', block: 0 } });
    const other = answerOf(description, { answer: { kind: 'text', text: 'Ran the night shift.' } });
    const golden = goldenProfile();
    const profile = { ...golden, experience: golden.experience.map((entry) => ({ ...entry, description: '' })) };
    const output = planOf([description], { profile, submittedAnswers: [other] });
    const { write, row } = fieldOf(output, description);
    expect(row.category).toBe('experience.description');
    expect(write).toBeUndefined();
    expect(output.awaiting).toEqual([]);
    // This job's own earlier answer, to this very box, is still the person's.
    const own = fieldOf(planOf([description], { profile, submittedAnswers: [{ ...other, sameJob: true }] }),
      description);
    expect(own.write?.origin).toEqual({ provenance: 'submitted-before', submittedId: 'r1.s0', sameJob: true });
  });

  // 2026-12-15 (review): the years with something rest on a resume's claims, whatever the rules read them as: neither
  // another job's answer (given with another resume) nor a prepared one (it names none) fills them. 2026-12-16 (review;
  // the lead's D1b): those that ask about a skill by their words (restsOnResume); a title's years, an address's or all
  // of one's work keep theirs (the next test). Undo proof: drop `fromResume` from resolve.ts's submitted step and
  // another job's "5" and the prepared "6" are written for React.
  it('in a plan: a years-with-a-skill question takes no other job’s or prepared answer; this job’s own still', () => {
    const react = specOf('How many years of experience do you have with React?', 'text');
    const kafka = specOf('Do you have 3+ years of experience with Kafka?', 'radio', { optionLabels: ['Yes', 'No'] });
    const profile = { ...goldenProfile(), skills: ['Go', 'Rust'] };
    const given = (spec: FieldSpec, answer: SubmittedAnswer['answer'], extra: Partial<SubmittedAnswer> = {}) =>
      answerOf(spec, { id: `${spec.key}.s0`, answer, ...extra });
    const others = [given(react, { kind: 'text', text: '5' }), given(kafka, { kind: 'options', labels: ['Yes'] })];
    const drafts = [given(react, { kind: 'text', text: '6' }, { id: 'react.d0', sameJob: true, draft: true }),
      given(kafka, { kind: 'options', labels: ['Yes'] }, { id: 'kafka.d0', sameJob: true, draft: true })];
    for (const submittedAnswers of [others, drafts]) {
      const output = planOf([react, kafka], { profile, submittedAnswers });
      expect(fieldOf(output, react).row.category).toBe('screening.other');
      expect(fieldOf(output, kafka).row.category).toBe('experience.yearsIn');
      expect(fieldOf(output, react).write, submittedAnswers[0]!.id).toBeUndefined();
      expect(fieldOf(output, kafka).write, submittedAnswers[0]!.id).toBeUndefined();
    }
    // This job's own earlier answer is still the person's.
    const own = planOf([react], { profile, submittedAnswers: [{ ...others[0]!, sameJob: true }] });
    expect(fieldOf(own, react).write?.value).toEqual({ kind: 'text', text: '5' });
    // A screening question about no skill still takes another job's answer.
    const office = specOf('Which of our offices would you visit first?', 'text');
    const lisbon = planOf([office], { profile, submittedAnswers: [given(office, { kind: 'text', text: 'Lisbon' })] });
    expect(fieldOf(lisbon, office).write?.origin).toEqual({ provenance: 'submitted-before',
      submittedId: `${office.key}.s0`, sameJob: false });
  });

  // 2026-12-16 (review; the lead's D1b): a "how many years" question about no skill (an address, the country, college,
  // driving, an employer, all of one's work) rests on no resume: another job's answer and a prepared one still fill
  // it. Undo proof: read restsOnResume as the first round did (every screening question that asks "how many years":
  // the label.skill-years rule's) and none of them is written.
  it('in a plan: a how-many-years question about no skill keeps another job’s and a prepared answer (2026-12-16)',
    () => {
      const four = { kind: 'text', text: '4' } as const;
      for (const label of ['How many years have you lived at your current address?',
        'How many years have you lived in the United States?', 'How many years of college have you completed?',
        'How many years have you been driving?', 'How many years have you been with your current employer?',
        'How many years of experience do you have in total?', 'How many years of work experience do you have overall?',
        'How many years of full-time work experience do you have?']) {
        const spec = specOf(label, 'text');
        const other = fieldOf(planOf([spec], { submittedAnswers: [answerOf(spec, { answer: four })] }), spec);
        expect(other.row.category, label).toBe('screening.other');
        expect(other.write?.origin, label).toEqual({ provenance: 'submitted-before', submittedId: 'r1.s0',
          sameJob: false });
        const draft = answerOf(spec, { id: 'r1.d0', sameJob: true, draft: true, answer: four });
        expect(fieldOf(planOf([spec], { submittedAnswers: [draft] }), spec).write?.origin, label)
          .toEqual({ provenance: 'prebuilt', draftId: 'r1.d0' });
      }
    });

  // 2026-12-16 (review; the lead's D1b): a question the rules do not read that asks about a skill in its own words (a
  // level or a rating in one, an account of one's experience with it) rests on the run's resume as a skills question
  // does: neither another job's answer nor a prepared one fills it; this job's own still does. Undo proof: drop
  // 'unknown' from restsOnResume's SKILL_WORDED and another job's "4" and the prepared one are written.
  it('in a plan: a skill question the rules do not read takes no other job’s or prepared answer; this job’s own still',
    () => {
      const four = { kind: 'text', text: '4' } as const;
      for (const label of ['Rate your proficiency in SQL', 'What is your level of experience with Kafka?',
        'Describe your experience with Kafka']) {
        const spec = specOf(label, 'text');
        const draft = answerOf(spec, { id: 'r1.d0', sameJob: true, draft: true, answer: four });
        for (const given of [answerOf(spec, { answer: four }), draft]) {
          const { write, row } = fieldOf(planOf([spec], { submittedAnswers: [given] }), spec);
          expect(row.category, `${label} ${given.id}`).toBe('unknown');
          expect(write, `${label} ${given.id}`).toBeUndefined();
        }
        const own = answerOf(spec, { sameJob: true, answer: four });
        expect(fieldOf(planOf([spec], { submittedAnswers: [own] }), spec).write?.origin, label)
          .toEqual({ provenance: 'submitted-before', submittedId: 'r1.s0', sameJob: true });
      }
    });

  // 2026-12-15 (review): a box of text the rules do not read in a job's entry ("Accomplishments") is most often the
  // role's own, which TailorIT's classification may name for the run's resume to fill: neither another job's answer,
  // the same text in every role, nor a prepared one fills it. Undo proof: drop `fromResume` from resolve.ts's
  // submitted step and another job's text is written into all three roles.
  it('in a plan: a box of text the rules do not read in a job’s entry takes no other job’s or prepared answer', () => {
    const boxes = [0, 1, 2].map((block) => specOf('Accomplishments', 'textarea',
      { section: { id: 'experience', block } }));
    const other = answerOf(boxes[0]!, { answer: { kind: 'text', text: 'Shipped the other job’s launch.' } });
    const draft = answerOf(boxes[0]!, { id: 'r1.d0', sameJob: true, draft: true,
      answer: { kind: 'text', text: 'A prepared answer.' } });
    for (const submittedAnswers of [[other], [draft]]) {
      const output = planOf(boxes, { submittedAnswers });
      for (const box of boxes) {
        const { write, row } = fieldOf(output, box);
        expect(row.category, `${submittedAnswers[0]!.id} ${box.section.block}`).toBe('unknown');
        expect(write, `${submittedAnswers[0]!.id} ${box.section.block}`).toBeUndefined();
      }
    }
    // Such a box outside a job's entry is no role's: another job's answer still fills it (a one-line box: outside an
    // entry a paragraph box the rules do not read is free text, which no other job's answer fills).
    const loose = specOf('Accomplishments', 'text');
    const kept = planOf([loose], { submittedAnswers: [answerOf(loose, { answer: { kind: 'text', text: 'Mine.' } })] });
    expect(fieldOf(kept, loose).write?.origin).toEqual({ provenance: 'submitted-before', submittedId: 'r1.s0',
      sameJob: false });
  });
});
// ── end 2026-12-15 ──
