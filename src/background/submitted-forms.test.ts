/*
 * v1.3 B: the worker's translations of a submitted form (submitted-forms.ts) and of TailorIT's known answers, and the
 * run-start batch's claim of a prefetched answer (ai-tasks.ts signatureOf, claimedVerdict). Undo proofs: each `it`
 * names the rule whose removal fails it.
 */
import { describe, expect, it } from 'vitest';
import {
  AUTOFILL_BASIC_CATEGORIES, AutofillSubmissionRequestSchema, type AutofillFormsKnownResponse,
} from '../contract/tailorit';
import { optionsOf, specOf, vocab } from '../core/plan/plan.testkit';
import type { AnswerItem, AnswerVerdict } from '../core/plan/answers';
import { SERVER_CATEGORY_MAP } from '../core/resolver/classify';
import { optionSetHash } from '../core/text/keys';
import type { FieldKey, FieldSpec } from '../core/types/field';
import type { FieldCategory } from '../core/types/intent';
import type { CapturedField } from '../messaging/schemas';
import { claimable, claimedVerdict, signatureOf } from './ai-tasks';
import { knownSpecsOf } from './known-forms';
import {
  answerWithCoarseCategory, categoryOfSpec, formCategoryOf, provenanceOf, submissionBodyOf, submittedAnswersOf,
  withCoarseCategories, type BodyContext,
} from './submitted-forms';
import { fieldSpec } from './worker.testkit';

const field = (index: number, extra: Partial<FieldSpec>, answer?: CapturedField['answer'], step = 0): CapturedField =>
  ({ spec: fieldSpec(index, extra) as unknown as CapturedField['spec'], step, ...(answer === undefined ? {} : { answer }) });
const SOURCES = optionsOf(['LinkedIn', 'Referral', 'Other']);
const FORM = { posting: { title: 'Engineer', company: 'Northwind', description: 'We build things.' }, fields: [
  field(1, { label: 'First name' }, { kind: 'text', text: 'Alex' }),
  field(2, { label: 'How did you hear about us?', kind: 'select', options: SOURCES,
    optionSetHash: optionSetHash(['LinkedIn', 'Referral', 'Other']) }, { kind: 'options', labels: ['Referral'] }),
  field(3, { label: 'Resume', kind: 'file' }, { kind: 'file', fileName: 'Alex Rivera Resume.pdf' }),
  field(4, { label: 'Gender', kind: 'radio', options: optionsOf(['Female', 'Male']),
    optionSetHash: optionSetHash(['Female', 'Male']) }, { kind: 'options', labels: ['Female'] }, 1),
  field(5, { label: 'Anything else?', kind: 'textarea' }),
] };
const ctx = (extra: Partial<BodyContext> = {}): BodyContext => ({ jobId: 1042, url: null, resumeId: null,
  keepAnswers: true, categoryOf: (spec) => (spec.label === 'Gender' ? 'eeo.gender' : null), rowOf: () => undefined,
  ...extra });

describe('submissionBodyOf: POST /submissions\' body', () => {
  it('sends every question, with its key, options, section, step and category, and each answer by its ref', () => {
    const body = submissionBodyOf(FORM, ctx())!;
    expect(AutofillSubmissionRequestSchema.safeParse(body).success).toBe(true);
    expect(body.jobId).toBe(1042);
    expect(body.questions.map((question) => question.questionKey)).toEqual(['first name', 'how did you hear about us',
      'resume', 'gender', 'anything else']);
    expect(body.questions[1]).toMatchObject({ options: ['LinkedIn', 'Referral', 'Other'], section: 'main', step: 0 });
    expect(body.questions[3]).toMatchObject({ step: 1, category: 'sensitive_eeo' });
    expect(body.answers).toEqual([
      { ref: FORM.fields[0]!.spec.key, answer: { kind: 'text', text: 'Alex' }, provenance: null },
      { ref: FORM.fields[1]!.spec.key, answer: { kind: 'options', labels: ['Referral'] }, provenance: null },
      // A file's name alone, never its content.
      { ref: FORM.fields[2]!.spec.key, answer: { kind: 'file', fileName: 'Alex Rivera Resume.pdf' }, provenance: null },
      // Sensitive answers go to the person's own TailorIT.
      { ref: FORM.fields[3]!.spec.key, answer: { kind: 'options', labels: ['Female'] }, provenance: null },
    ]);
    // A job TailorIT has: no posting.
    expect(body.posting).toBeUndefined();
  });

  // Undo proof: send `answers` whatever keepAnswers says and this fails.
  it('sends the questions only while "Keep my submitted answers in TailorIT" is off', () => {
    const body = submissionBodyOf(FORM, ctx({ keepAnswers: false }))!;
    expect(body.questions).toHaveLength(5);
    expect(body).not.toHaveProperty('answers');
  });

  it('sends the page\'s posting only for a job TailorIT has no id of, by its address', () => {
    const body = submissionBodyOf(FORM, ctx({ jobId: null, url: 'https://example.com/jobs/1' }))!;
    expect(body).toMatchObject({ url: 'https://example.com/jobs/1', posting: FORM.posting });
    expect(body).not.toHaveProperty('jobId');
    expect(submissionBodyOf(FORM, ctx({ jobId: null, url: null }))).toBeNull();
  });

  it('leaves out a question whose label normalizes to nothing, with its answer, and an answer that fits no kind', () => {
    const odd = { posting: null, fields: [field(1, { label: '???' }, { kind: 'text', text: 'x' }),
      field(2, { label: 'Notes' }, { kind: 'checked', checked: true })] };
    const body = submissionBodyOf(odd, ctx())!;
    expect(body.questions.map((question) => question.label)).toEqual(['Notes']);
    expect(body.answers).toEqual([]);
  });

  it('names where each answer came from: the run\'s write, or the person', () => {
    expect(provenanceOf(undefined)).toBeNull();
    const row = { provenance: 'profile' as const, wrote: true, reason: 'ok' as const, detail: undefined };
    expect(provenanceOf(row)).toBe('profile');
    expect(provenanceOf({ ...row, reason: 'changed-by-you' })).toBe('person');
    expect(provenanceOf({ ...row, wrote: false, provenance: null })).toBe('person');
    expect(provenanceOf({ ...row, provenance: 'submitted-before' })).toBe('submitted-before');
  });

  // jr7 FIX-background (the review's A-7). Undo proof: drop submissionBodyOf's NEVER_SENT skip and this fails (the
  // question goes with its answer, filed sensitive_eeo). A synthetic number that is never issued.
  it('never sends a national id the person typed, question or answer, and never files it as self-identification', () => {
    const ssn = field(6, { label: 'Social Security Number' }, { kind: 'text', text: '000-12-3456' });
    const withId = { ...FORM, fields: [...FORM.fields, ssn] };
    // The extension's own classification of that label (labelRules nationalIdHit), as the worker asks it.
    expect(categoryOfSpec(specOf('Social Security Number', 'text'), vocab)).toBe('identity.nationalId');
    const categoryOf: BodyContext['categoryOf'] = (spec) => (spec.label === 'Social Security Number'
      ? categoryOfSpec(specOf(spec.label, 'text'), vocab) : spec.label === 'Gender' ? 'eeo.gender' : null);
    for (const keepAnswers of [true, false]) {
      const body = submissionBodyOf(withId, ctx({ keepAnswers, categoryOf }))!;
      expect(body.questions.map((question) => question.ref)).not.toContain(ssn.spec.key);
      expect(body.questions).toHaveLength(5);
      expect(JSON.stringify(body)).not.toContain('000-12-3456');
      expect(JSON.stringify(body)).not.toContain('Social Security');
      if (keepAnswers) expect(body.answers?.map((answer) => answer.ref)).not.toContain(ssn.spec.key);
    }
    expect(formCategoryOf('identity.nationalId')).toBeNull();
  });

  it('names categories as TailorIT does: sensitive ones by their class', () => {
    expect(formCategoryOf('eeo.gender')).toBe('sensitive_eeo');
    expect(formCategoryOf('workAuth.sponsorship')).toBe('sensitive_legal');
    expect(formCategoryOf('salary.expected')).toBe('sensitive_compensation');
    expect(formCategoryOf('consent.privacy')).toBe('consent');
    expect(formCategoryOf('attentionCheck')).toBe('attention_check');
    expect(formCategoryOf('freeText.whyCompany')).toBe('free_text_question');
    expect(formCategoryOf('referral.source')).toBe('referral_source');
  });

  // 2026-12-13 (the owner: "Country, City, County, I have a preferred or chosen name, `I would like to receive text
  // message to this number about my job application`, ... should be in profile info"): a question the profile answers
  // is named by TailorIT's basic-information category, so TailorIT keeps it for every account (its Prepare leaves it to
  // the profile). Undo proof: the consent class as 'consent' alone, and the opt-ins are named as any consent.
  it('names the basic-information questions by their own categories, the three opt-ins among them', () => {
    expect(['consent.sms', 'consent.whatsapp', 'consent.otherJobs', 'consent.privacy', 'consent.marketing',
      'consent.other'].map((category) => formCategoryOf(category as FieldCategory)))
      .toEqual(['text_messages', 'whatsapp_messages', 'other_jobs', 'consent', 'consent', 'consent']);
    expect(['address.county', 'address.line3', 'identity.hasPreferredName', 'identity.prefix',
      'identity.preferredLastName', 'identity.formerName', 'identity.pronunciation', 'contact.altPhone',
      'contact.altEmail', 'preferences.contactMethod', 'preferences.employmentType', 'availability.days',
      'availability.shifts', 'availability.hoursPerWeek', 'preferences.onCall', 'preferences.overtime',
      'preferences.officeDays', 'preferences.driversLicense', 'preferences.transportation']
      .map((category) => formCategoryOf(category as FieldCategory)))
      .toEqual(['county', 'address_line3', 'has_preferred_name', 'name_prefix', 'preferred_last_name', 'other_names',
        'name_pronunciation', 'alt_phone', 'alt_email', 'contact_method', 'employment_type', 'available_days',
        'work_shifts', 'hours_per_week', 'on_call', 'overtime', 'office_days', 'drivers_license', 'transportation']);
    // Every basic-information category is one some question of ours is named by.
    const named = new Set(Object.values(SERVER_CATEGORY_MAP).flatMap((target) => (typeof target === 'string'
      && target !== 'needs-user' ? [formCategoryOf(target)] : [])));
    expect(AUTOFILL_BASIC_CATEGORIES.filter((category) => !named.has(category))).toEqual([]);
  });
});

describe('submittedAnswersOf: TailorIT\'s earlier answers as the resolver reads them', () => {
  const known: AutofillFormsKnownResponse = {
    jobId: 1042,
    questions: [
      { id: 7, questionKey: 'how did you hear about us', label: 'How did you hear about us?', kind: 'select',
        options: ['LinkedIn', 'Referral'], optionSetHash: optionSetHash(['LinkedIn', 'Referral']), section: 'main',
        required: false, step: 1, position: 4, source: 'submission', firstSeenAt: '2026-11-01T00:00:00.000Z',
        lastSeenAt: '2026-11-01T00:00:00.000Z' },
      { id: 8, questionKey: 'approximately', label: 'Do you need a visa?', kind: 'radio', options: ['Yes', 'No'],
        optionSetHash: null, section: '', required: true, step: 0, position: 2, source: 'ats-api',
        firstSeenAt: '2026-11-01T00:00:00.000Z', lastSeenAt: '2026-11-01T00:00:00.000Z' },
    ],
    answers: [
      { match: 'sameJob', questionId: 7, questionKey: 'how did you hear about us',
        optionSetHash: optionSetHash(['LinkedIn', 'Referral']), questionLabel: 'How did you hear about us?',
        fieldKind: 'select', answer: { kind: 'options', labels: ['Referral'] }, submittedAt: '2026-11-02T00:00:00.000Z' },
      { match: 'sameJob', questionId: 8, questionKey: 'approximately', optionSetHash: '', questionLabel: 'Do you need a visa?',
        fieldKind: 'radio', answer: { kind: 'options', labels: ['No'] }, submittedAt: '2026-11-02T00:00:00.000Z' },
      { match: 'otherJob', questionId: null, questionKey: 'resume', optionSetHash: '', questionLabel: 'Resume',
        fieldKind: 'file', answer: { kind: 'file', fileName: 'r.pdf' }, submittedAt: '2026-11-02T00:00:00.000Z' },
      { match: 'otherJob', questionId: null, questionKey: 'portfolio', optionSetHash: '', questionLabel: 'Portfolio',
        fieldKind: 'text', answer: { kind: 'text', text: 'https://x.example' }, submittedAt: 'never' },
    ],
  };

  it('keeps the key and option set, recomputes a Greenhouse-read question\'s, and never an upload\'s answer', () => {
    const answers = submittedAnswersOf(known);
    expect(answers).toEqual([
      { id: 's0', labelKey: 'how did you hear about us', optionSetHash: optionSetHash(['LinkedIn', 'Referral']),
        kind: 'select', answer: { kind: 'options', labels: ['Referral'] }, sameJob: true, submittedAt: Date.parse('2026-11-02'),
        questionId: 7, section: 'main', order: 10_004 },
      { id: 's1', labelKey: 'do you need a visa', optionSetHash: optionSetHash(['Yes', 'No']), kind: 'radio',
        answer: { kind: 'options', labels: ['No'] }, sameJob: true, submittedAt: Date.parse('2026-11-02'), questionId: 8,
        section: '', order: 2 },
      { id: 's3', labelKey: 'portfolio', optionSetHash: 'none', kind: 'text',
        answer: { kind: 'text', text: 'https://x.example' }, sameJob: false, submittedAt: 0 },
    ]);
  });

  it('plans the known questions as specs of their own (`known|<id>`), never a field\'s key, and no upload', () => {
    const specs = knownSpecsOf([...known.questions, { ...known.questions[0]!, id: 9, kind: 'file', options: [],
      optionSetHash: '' }], 'greenhouse');
    expect(specs.map((spec) => spec.key)).toEqual(['known|8', 'known|7']);
    expect(specs[1]).toMatchObject({ label: 'How did you hear about us?', section: { id: 'main' }, labelVisible: true,
      current: { kind: 'empty' }, optionSetHash: known.questions[0]!.optionSetHash });
    expect(specs[0]!.optionSetHash).toBe(optionSetHash(['Yes', 'No']));
  });
});

describe('the run-start batch\'s claim (ai-tasks.ts)', () => {
  const option = (index: number, labelHash: string) => ({ index, label: `o${index}` as AnswerItem['options'][number]['label'],
    labelHash });
  const item = (key: string, extra: Partial<AnswerItem> = {}): AnswerItem => ({ key: key as FieldKey, scope: 'standard',
    shape: 'choice', kind: 'select', question: 'Do you enjoy hiking?' as AnswerItem['question'],
    hint: '' as AnswerItem['hint'], section: '' as AnswerItem['section'], optionSetHash: 'h', maxLength: null,
    format: null, options: [option(0, 'a'), option(1, 'b')], ...extra });

  it('one question whatever its key, hint or section; another for another label, options or scope', () => {
    expect(signatureOf(item('known|1'))).toBe(signatureOf(item('greenhouse|main|x|h|0', {
      hint: 'Pick one' as AnswerItem['hint'], options: [option(1, 'a'), option(2, 'b')] })));
    expect(signatureOf(item('a'))).not.toBe(signatureOf(item('a', { question: 'Do you enjoy running?' as AnswerItem['question'] })));
    expect(signatureOf(item('a'))).not.toBe(signatureOf(item('a', { options: [option(0, 'a'), option(1, 'c')] })));
    expect(signatureOf(item('a'))).not.toBe(signatureOf(item('a', { scope: 'all' })));
  });

  // 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
  // profiles. They will be fetched from resume."): undo proof: drop the resume from signatureOf or claimable and an
  // answer asked with one resume stands for a field planned with another.
  it('one question for one resume alone: an answer asked with one resume never stands for another’s', () => {
    expect(signatureOf(item('a'), 'resume-tailored')).not.toBe(signatureOf(item('a'), 'resume-default'));
    expect(signatureOf(item('a'), 'resume-tailored')).not.toBe(signatureOf(item('a')));
    expect(signatureOf(item('known|1'), 'resume-tailored')).toBe(signatureOf(item('f'), 'resume-tailored'));
    expect(claimable(item('known|1'), item('f'), 'resume-tailored', 'resume-tailored')).toBe(true);
    expect(claimable(item('known|1'), item('f'), 'resume-tailored', 'resume-default')).toBe(false);
    expect(claimable(item('known|1'), item('f'), null, 'resume-default')).toBe(false);
  });

  // 2026-12-12: undo proof: compare the layout or the cap in claimable and a number box never takes a known answer.
  it('lets a field of the same question take it whatever its layout and cap; never another kind or option set', () => {
    const text = item('known|2', { shape: 'text', kind: 'text', options: [], optionSetHash: null });
    expect(claimable(text, { ...text, key: 'f' as FieldKey, maxLength: 5, format: 'integer' })).toBe(true);
    expect(claimable(text, { ...text, key: 'f' as FieldKey, kind: 'textarea' })).toBe(false);
    expect(claimable(item('known|1'), item('f', { options: [option(0, 'a'), option(1, 'c')] }))).toBe(false);
    expect(claimable(item('known|1'), item('f', { question: 'Do you enjoy hiking trails?' as AnswerItem['question'] })))
      .toBe(false);
  });

  // Undo proof: keep the prefetched index and the placeholder-shifted field picks the wrong option.
  it('names the field\'s own option with the label hash the answer chose, and refuses a text past its cap or layout', () => {
    const pre = item('known|1');
    const field = item('greenhouse|main|x|h|0', { options: [option(1, 'a'), option(2, 'b')] });
    const verdict: AnswerVerdict = { key: 'known|1' as FieldKey, kind: 'choice', optionSetHash: 'h', index: 1,
      labelHash: 'b', basis: 'guess', taskId: 't' };
    expect(claimedVerdict(verdict, pre, field)).toEqual({ ...verdict, key: field.key, index: 2 });
    const text = item('known|2', { shape: 'text', kind: 'text', options: [], optionSetHash: null });
    const short = { ...text, key: 'f' as FieldKey, maxLength: 5 };
    const long: AnswerVerdict = { key: text.key, kind: 'text', text: 'too long', basis: 'resume', taskId: 't' };
    expect(claimedVerdict(long, text, short)).toBeNull();
    expect(claimedVerdict({ ...long, text: 'ok' }, text, short)).toEqual({ ...long, text: 'ok', key: 'f' });
    // 2026-12-12: a number box takes one number, as TailorIT writes it; a date box one date of its layout.
    const number = { ...short, maxLength: null, format: 'integer' as const };
    expect(claimedVerdict({ ...long, text: '1,200' }, text, number)).toEqual({ ...long, text: '1200', key: 'f' });
    expect(claimedVerdict({ ...long, text: 'About 5 years' }, text, number)).toBeNull();
    expect(claimedVerdict({ ...long, text: '1/5/2027' }, text, { ...number, format: 'MM/DD/YYYY' }))
      .toEqual({ ...long, text: '01/05/2027', key: 'f' });
  });
});

// 2026-12-12 (deploy order): an older TailorIT of the same API refuses the finer categories (400 validation_failed).
describe('the finer categories as an older TailorIT names them', () => {
  // Undo proof: map nothing and the resend names supervisor_name again (refused again, the questions lost to /applied).
  it('maps each finer category to its coarse one (or none), and says when a body holds none', () => {
    const body = submissionBodyOf(FORM, ctx())!;
    expect(withCoarseCategories(body)).toBeNull();
    const fine = { ...body, questions: body.questions.map((question, at) => ({ ...question,
      category: at === 0 ? 'supervisor_name' as const : at === 1 ? 'eeo_gender' as const : question.category })) };
    const coarse = withCoarseCategories(fine)!;
    expect(coarse.questions.map((question) => question.category).slice(0, 2)).toEqual([null, 'sensitive_eeo']);
    expect(coarse.questions.slice(2)).toEqual(body.questions.slice(2));
    expect(AutofillSubmissionRequestSchema.safeParse(coarse).success).toBe(true);
    expect(answerWithCoarseCategory({ questionKey: 'q', category: 'relatives_employed' as const }))
      .toEqual({ questionKey: 'q', category: 'sensitive_legal' });
    expect(answerWithCoarseCategory({ questionKey: 'q', category: 'referral_source' as const })).toBeNull();
    expect(answerWithCoarseCategory({ questionKey: 'q', category: null })).toBeNull();
  });

  // 2026-12-13 (`basicInfo`): a TailorIT of 2026-12-11 or 12 knows the finer categories but not the basic-information
  // ones. Undo proof: coarseOf without `normalize` and the first resend maps eeo_gender away too.
  it('maps the basic-information categories alone with `normalize`, every finer one without', () => {
    const body = submissionBodyOf(FORM, ctx())!;
    const named = ['county', 'eeo_gender', 'text_messages', 'supervisor_name'] as const;
    const fine = { ...body, questions: body.questions.map((question, at) => ({ ...question,
      category: named[at] ?? question.category })) };
    const basicOnly = withCoarseCategories(fine, true)!;
    expect(basicOnly.questions.map((question) => question.category).slice(0, 4))
      .toEqual([null, 'eeo_gender', 'consent', 'supervisor_name']);
    expect(AutofillSubmissionRequestSchema.safeParse(basicOnly).success).toBe(true);
    expect(withCoarseCategories(basicOnly, true)).toBeNull();
    expect(withCoarseCategories(basicOnly)!.questions.map((question) => question.category).slice(0, 4))
      .toEqual([null, 'sensitive_eeo', 'consent', null]);
    expect(withCoarseCategories(fine)!.questions.map((question) => question.category).slice(0, 4))
      .toEqual([null, 'sensitive_eeo', 'consent', null]);
    // A saved answer's basic-information category, as any TailorIT before them names it.
    expect(answerWithCoarseCategory({ questionKey: 'q', category: 'county' as const }))
      .toEqual({ questionKey: 'q', category: null });
    expect(answerWithCoarseCategory({ questionKey: 'q', category: 'other_jobs' as const }))
      .toEqual({ questionKey: 'q', category: 'consent' });
  });
});
