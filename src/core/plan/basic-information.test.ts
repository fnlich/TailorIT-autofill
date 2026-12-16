/*
 * 2026-12-11 (the owner: "You should build so that user can input all basic information data. (e.g. even though, `Do
 * you have any relatives employed by the Company or its affiliates?` -> auto-No/leave for you, `Are you referred by
 * employee` -> Auto-No/leave for you, Reference, Company website on every role, location, ....) And also EEO-relevant
 * question is a little different (like `Please select the veteran status which most accurately describes how you
 * identify yourself.*`) so autofill is not applying for this"; then "My final goal is to write all answer without human
 * as possible ... (If user set it (guess all/leave all that can't sure for you))"):
 * - each job's employer details (website, phone, supervisor, may we contact, why the person left) answer that job's
 *   fields; its email, fax, zip and pay are left, never the person's own nor an AI's figure;
 * - the person's references answer a references section, numbered or in order, and a box that asks for the list;
 * - an employee referral is No, or left for the person, as the profile says; a relatives question is No when no
 *   relative works anywhere;
 * - the EEO questions worded "which most accurately describes how you identify yourself" take the profile's answers;
 * - only where the person lets TailorIT's AI guess ("guess all"): may we contact, why the person left, and an employee
 *   referral the profile holds no answer for; a supervisor's or a reference's details never;
 * - `normalize`: a self-identification question no rule reads is sent to TailorIT for its category only (never its
 *   answer), and the profile answers it under that category, flagged for a look.
 */
import { describe, expect, it } from 'vitest';
import { classifyItemOf, judgeClassification, onlySelfIdentification, screenForClassify, settledByCategory,
  type ClassifyVerdict } from '../resolver/classify';
import { declineBoxTopics } from '../resolver/labelRules';
import { classifyField } from '../resolver/resolve';
import type { FieldKey, FieldSpec } from '../types/field';
import type { Profile } from '../types/profile';
import { DEFAULT_SETTINGS } from '../types/settings';
import type { AnswerVerdict } from './answers';
import { fieldOf, goldenProfile, inOrder, planOf, settingsWith, specOf, vocab } from './plan.testkit';
import type { PlanAi } from './types';

/** "Leave all that can't sure for you": the profile's answers only, never an AI's guess. */
const LEAVE_ALL = settingsWith({ modes: { ...DEFAULT_SETTINGS.modes, ai: 'profile' } });
const YES_NO = ['Yes', 'No'];
const JOB = (block: number) => ({ section: { id: 'experience', block } });

const writeOf = (out: ReturnType<typeof planOf>, spec: FieldSpec) => fieldOf(out, spec).write?.value;
const askedOf = (out: ReturnType<typeof planOf>) => [...(out.ask?.classify ?? []), ...(out.ask?.drafts ?? []),
  ...(out.ask?.answers ?? [])].map((item) => item.key);
const answersAsked = (out: ReturnType<typeof planOf>) => (out.ask?.answers ?? []).map((item) => [item.key, item.scope]);

/** The golden profile with employer details on its second job (the block-1 entry) and a current first job. */
function detailed(): Profile {
  const golden = goldenProfile();
  const [first, second, ...rest] = golden.experience;
  return {
    ...golden,
    experience: [
      { ...first!, website: 'https://quillfeather.example', phone: '+1 512 555 0100', mayContact: false },
      { ...second!, website: 'https://marrowgate.example', phone: '+1 512 555 0200',
        supervisor: { name: 'Dana Whitlock', title: 'Engineering Director', phone: '+1 512 555 0201',
          email: 'dana@marrowgate.example' }, mayContact: true, reasonForLeaving: 'Moved to a larger team' },
      ...rest,
    ],
  };
}

/** The golden profile with two references. */
function withReferences(): Profile {
  return { ...goldenProfile(), references: [
    { name: 'Morgan Reyes', relationship: 'Former manager', company: 'Marrowgate Systems', title: 'Engineering Manager',
      phone: '+1 512 555 0199', email: 'morgan@example.com', yearsKnown: 4 },
    { name: 'Sam Okafor', relationship: 'Colleague', phone: '+1 512 555 0198', email: 'sam@example.com' },
  ] };
}

describe("a job's employer details", () => {
  it("answers a job entry's website, phone, supervisor, may-we-contact and reason for leaving from that job", () => {
    const at = JOB(1);
    const website = specOf('Company Website', 'text', { ...at, ordinal: 0 });
    const phone = specOf('Company Phone Number', 'text', { ...at, ordinal: 1 });
    const supervisor = specOf('Supervisor Name', 'text', { ...at, ordinal: 2 });
    const title = specOf('Supervisor Title', 'text', { ...at, ordinal: 3 });
    const supervisorPhone = specOf('Supervisor Phone', 'text', { ...at, ordinal: 4 });
    const supervisorEmail = specOf('Supervisor Email', 'text', { ...at, ordinal: 5 });
    const contact = specOf('May We Contact for Reference?', 'radio', { ...at, optionLabels: YES_NO, ordinal: 6 });
    const reason = specOf('Reason for Leaving', 'text', { ...at, ordinal: 7 });
    const email = specOf('Company Email', 'text', { ...at, ordinal: 8 });
    const specs = inOrder([website, phone, supervisor, title, supervisorPhone, supervisorEmail, contact, reason, email]);
    const out = planOf(specs, { profile: detailed() });
    expect(writeOf(out, website)).toMatchObject({ kind: 'text', text: 'https://marrowgate.example' });
    expect(writeOf(out, phone)).toMatchObject({ kind: 'text', text: '+1 512 555 0200' });
    expect(writeOf(out, supervisor)).toMatchObject({ kind: 'text', text: 'Dana Whitlock' });
    expect(writeOf(out, title)).toMatchObject({ kind: 'text', text: 'Engineering Director' });
    expect(writeOf(out, supervisorPhone)).toMatchObject({ kind: 'text', text: '+1 512 555 0201' });
    expect(writeOf(out, supervisorEmail)).toMatchObject({ kind: 'text', text: 'dana@marrowgate.example' });
    expect(writeOf(out, contact)).toMatchObject({ kind: 'option', cleanLabel: 'Yes' });
    expect(writeOf(out, reason)).toMatchObject({ kind: 'text', text: 'Moved to a larger team' });
    // Its email is no part of the profile: left, never the person's own, never asked.
    expect(writeOf(out, email)).toBeUndefined();
    expect(askedOf(out)).not.toContain(email.key);
  });

  it("splits a supervisor's name where the form asks for its parts", () => {
    const first = specOf('Supervisor First Name', 'text', { ...JOB(1), ordinal: 0 });
    const last = specOf('Supervisor Last Name', 'text', { ...JOB(1), ordinal: 1 });
    const out = planOf(inOrder([first, last]), { profile: detailed() });
    expect(writeOf(out, first)).toMatchObject({ kind: 'text', text: 'Dana' });
    expect(writeOf(out, last)).toMatchObject({ kind: 'text', text: 'Whitlock' });
  });

  it('answers may-we-contact outside an entry for the current job, or a previous one where the question says so', () => {
    const current = specOf('May we contact your current employer?', 'radio', { optionLabels: YES_NO });
    const previous = specOf('May we contact your previous employers?', 'radio', { optionLabels: YES_NO });
    expect(writeOf(planOf([current], { profile: detailed() }), current)).toMatchObject({ kind: 'option', cleanLabel: 'No' });
    expect(writeOf(planOf([previous], { profile: detailed() }), previous)).toMatchObject({ kind: 'option', cleanLabel: 'Yes' });
  });

  it("leaves a job's address, zip and pay: never its place, the person's own zip nor the pay they expect", () => {
    const zip = specOf('Company Zip', 'text', { ...JOB(0), ordinal: 0 });
    const starting = specOf('Starting Salary', 'text', { ...JOB(0), ordinal: 1 });
    const ending = specOf('Ending Salary', 'text', { ...JOB(0), ordinal: 2 });
    const rate = specOf('Hourly Rate', 'text', { ...JOB(0), ordinal: 3 });
    const address = specOf('Company Address', 'text', { ...JOB(0), ordinal: 4 });
    const street = specOf('Employer Street Address', 'text', { ...JOB(0), ordinal: 5 });
    const location = specOf('Company Location', 'text', { ...JOB(0), ordinal: 6 });
    const specs = inOrder([zip, starting, ending, rate, address, street, location]);
    const left = [zip, starting, ending, rate, address, street];
    for (const spec of [zip, starting, ending, rate]) {
      expect(classifyField(spec, vocab), spec.label).toMatchObject({ by: 'rules', rules: { category: 'experience.detail' } });
    }
    // 2026-12-15: the employer's address or street address is the role's own (ExperienceEntry.address), which the
    // golden profile's roles do not hold (jr6-r1.test.ts writes it where a role holds one).
    for (const spec of [address, street]) {
      expect(classifyField(spec, vocab), spec.label).toMatchObject({ by: 'rules', rules: { category: 'experience.address' } });
    }
    const out = planOf(specs);
    for (const spec of left) expect(writeOf(out, spec), spec.label).toBeUndefined();
    expect(askedOf(out)).toEqual([]);
    // What the profile does not hold is left (the owner: "if address 2 or other profile details is not mentioned in the
    // profile, you don't need to write this"); a field asking where the job was takes its place ("Austin, TX").
    const city = goldenProfile().experience[0]!.location!.city!;
    expect(writeOf(out, location)).toMatchObject({ kind: 'text', text: expect.stringContaining(city) });
  });

  // 2026-12-16 (the owner: "profile info like each role on work experience, employment details on each role, reason
  // for leaving, ... inputs should be filled from profile info(not AI). If these value is empty, you should leave them
  // for the user(don't make it)"): TailorIT's AI guessed may-we-contact and why the person left from 2026-12-11.
  it("never asks TailorIT's AI may-we-contact, why the person left or a supervisor's details the job lacks", () => {
    const at = JOB(0);
    const contact = specOf('May We Contact for Reference?', 'radio', { ...at, optionLabels: YES_NO, ordinal: 0 });
    const reason = specOf('Reason for Leaving', 'text', { ...at, ordinal: 1, required: true });
    const supervisor = specOf('Supervisor Name', 'text', { ...at, ordinal: 2 });
    const supervisorPhone = specOf('Supervisor Phone', 'text', { ...at, ordinal: 3 });
    const specs = inOrder([contact, reason, supervisor, supervisorPhone]);
    for (const settings of [DEFAULT_SETTINGS, LEAVE_ALL]) {
      const out = planOf(specs, { settings });
      expect(askedOf(out)).toEqual([]);
      expect(fieldOf(out, contact).row).toMatchObject({ category: 'experience.mayContact', status: 'skipped',
        reason: 'no-profile-value', wrote: false });
      // Required, it is left for the person; optional, skipped.
      expect(fieldOf(out, reason).row).toMatchObject({ category: 'experience.reasonForLeaving', status: 'flagged',
        reason: 'no-profile-value', wrote: false });
    }
  });

  it("leaves may-we-contact and why the person left for them outside a job's entry too, as TailorIT names them", () => {
    const at = { section: { id: 'employment-history' } };
    const contact = specOf('May We Contact for Reference?', 'radio', { ...at, optionLabels: YES_NO, ordinal: 0 });
    const reason = specOf('Why did you leave your last job?', 'text', { ...at, ordinal: 1, required: true });
    const specs = inOrder([contact, reason]);
    // Classified (TailorIT's AI matches the question to the profile's category), never answered: "May We Contact for
    // Reference?" names a reference again, so no answer rides with its classification either.
    const first = planOf(specs);
    expect(answersAsked(first)).toEqual([]);
    expect(first.ask?.drafts ?? []).toEqual([]);
    const named: PlanAi = { verdicts: new Map(), classifications: new Map([
      [contact.key as string, { key: contact.key as FieldKey, category: 'may_contact_employer' as never, why: 'ok' }],
      [reason.key as string, { key: reason.key as FieldKey, category: 'reason_for_leaving' as never, why: 'ok' }]]) };
    for (const settings of [DEFAULT_SETTINGS, LEAVE_ALL]) {
      const out = planOf(specs, { settings, ai: named });
      expect(askedOf(out)).toEqual([]);
      expect(writeOf(out, contact)).toBeUndefined();
      expect(writeOf(out, reason)).toBeUndefined();
      expect(fieldOf(out, reason).row).toMatchObject({ status: 'flagged', wrote: false });
    }
    // Where the job holds them, they are its.
    const held = planOf(specs, { profile: detailed(), ai: named });
    expect(askedOf(held)).toEqual([]);
  });
});

describe("the person's references", () => {
  it('answers numbered references by their number', () => {
    const name = specOf('Reference 1 Name', 'text');
    const phone = specOf('Reference 2 Phone', 'text');
    const email = specOf('Second reference email', 'text');
    const relationship = specOf('Reference 1 Relationship', 'text');
    const out = planOf(inOrder([name, phone, email, relationship]), { profile: withReferences() });
    expect(writeOf(out, name)).toMatchObject({ kind: 'text', text: 'Morgan Reyes' });
    expect(writeOf(out, phone)).toMatchObject({ kind: 'text', text: '+1 512 555 0198' });
    expect(writeOf(out, email)).toMatchObject({ kind: 'text', text: 'sam@example.com' });
    expect(writeOf(out, relationship)).toMatchObject({ kind: 'text', text: 'Former manager' });
  });

  it("answers a references section's unnumbered fields in order, a reference per set", () => {
    const section = { section: { id: 'references' } };
    const specs = inOrder([specOf('Reference Name', 'text', { ...section, ordinal: 0 }),
      specOf('Reference Phone', 'text', { ...section, ordinal: 0 }),
      specOf('Reference Name', 'text', { ...section, ordinal: 1 }),
      specOf('Reference Phone', 'text', { ...section, ordinal: 1 })]);
    const out = planOf(specs, { profile: withReferences() });
    expect(specs.map((spec) => (writeOf(out, spec) as { text?: string } | undefined)?.text)).toEqual([
      'Morgan Reyes', '+1 512 555 0199', 'Sam Okafor', '+1 512 555 0198']);
  });

  it('writes the list where a box asks for the references', () => {
    const list = specOf('Please list your professional references', 'textarea');
    const write = writeOf(planOf([list], { profile: withReferences() }), list) as { kind: string; text: string };
    expect(write.kind).toBe('text');
    expect(write.text.split('\n')).toEqual([
      expect.stringMatching(/^1\. Morgan Reyes\b.*Former manager.*\+1 512 555 0199.*morgan@example\.com/),
      expect.stringMatching(/^2\. Sam Okafor\b.*Colleague.*\+1 512 555 0198.*sam@example\.com/),
    ]);
  });

  it("never asks an AI for a reference's details the profile does not hold", () => {
    const specs = inOrder([specOf('Reference 1 Name', 'text'), specOf('Reference 1 Phone', 'text'),
      specOf('Reference 1 Email', 'text'), specOf('Reference 1 Relationship', 'text')]);
    const out = planOf(specs);
    expect(out.writes).toEqual([]);
    expect(askedOf(out)).toEqual([]);
  });
});

describe('an employee referral and relatives at the company', () => {
  const referral = (label: string) => specOf(label, 'radio', { optionLabels: YES_NO });
  const preferring = (referredByEmployee: 'no' | 'leave'): Profile => {
    const golden = goldenProfile();
    return { ...golden, preferences: { ...golden.preferences, referredByEmployee } };
  };

  it.each(['Are you referred by employee', 'Were you referred by a current employee?', 'Employee Referral',
    'Were you referred by an employee of the company?', 'Did any of our employees refer you?'])(
    'answers "%s" No where the profile says no', (label) => {
      const spec = referral(label);
      expect(writeOf(planOf([spec], { profile: preferring('no') }), spec)).toMatchObject({ kind: 'option', cleanLabel: 'No' });
    });

  it('leaves it for the person where the profile says so, never asking an AI, whatever they let it guess', () => {
    const spec = referral('Were you referred by a current employee?');
    for (const settings of [DEFAULT_SETTINGS, LEAVE_ALL]) {
      const out = planOf([spec], { profile: preferring('leave'), settings });
      expect(writeOf(out, spec)).toBeUndefined();
      expect(fieldOf(out, spec).row).toMatchObject({ reason: 'left-for-you' });
      expect(askedOf(out)).toEqual([]);
    }
  });

  it('answers a relatives question No when no relative works anywhere, whatever company it names', () => {
    const golden = goldenProfile();
    const profile: Profile = { ...golden, screening: { ...golden.screening, relativesAt: { kind: 'value', value: [] } } };
    for (const label of ['Do you have any relatives employed by the Company or its affiliates?',
      'Are you related to anyone currently employed by the company?',
      'Do you have relatives who work at Contoso or any Contoso affiliate?']) {
      const spec = specOf(label, 'radio', { optionLabels: YES_NO });
      expect(writeOf(planOf([spec], { profile }), spec), label).toMatchObject({ kind: 'option', cleanLabel: 'No' });
    }
  });
});

describe('the EEO questions worded "which most accurately describes how you identify yourself"', () => {
  it.each([
    ['Please select the veteran status which most accurately describes how you identify yourself.*',
      ['I identify as one or more of the classifications of protected veteran', 'I am not a protected veteran',
        "I don't wish to answer"], 'I am not a protected veteran'],
    ['Please select the veteran status which most accurately describes how you identify yourself.',
      ['I am not a protected veteran', 'I identify as one or more of the classifications of protected veteran',
        'I do not wish to self-identify'], 'I am not a protected veteran'],
  ])('reads "%s" as the veteran question and answers it from the profile', (label, options, expected) => {
    for (const kind of ['select', 'radio'] as const) {
      const spec = specOf(label, kind, { optionLabels: options });
      expect(classifyField(spec, vocab)).toMatchObject({ by: 'rules', rules: { category: 'eeo.veteran' } });
      expect(writeOf(planOf([spec]), spec), kind).toMatchObject({ kind: 'option', cleanLabel: expected });
    }
  });

  it.each([
    ['Please select the gender which most accurately describes how you identify yourself.', 'eeo.gender'],
    ['Please select the race which most accurately describes how you identify yourself.', 'eeo.race'],
    ['Please select the disability status which most accurately describes you.', 'eeo.disability'],
  ])('reads "%s" as its EEO question', (label, category) => {
    const spec = specOf(label, 'select', { optionLabels: ['Yes', 'No', "I don't wish to answer"] });
    expect(classifyField(spec, vocab)).toMatchObject({ by: 'rules', rules: { category } });
  });

  it('reads an ethnicity list holding the Hispanic or Latino answers as that question; a box declining "race and '
    + 'ethnicity" belongs to it as well as to the race list (ADP)', () => {
    for (const label of ['Ethnicity', 'Please select the ethnicity which most accurately describes how you identify yourself.']) {
      const spec = specOf(label, 'select', { optionLabels: ['Hispanic or Latino', 'Not Hispanic or Latino',
        'I decline to identify'] });
      expect(classifyField(spec, vocab), label).toMatchObject({ by: 'rules', rules: { category: 'eeo.hispanicLatino' } });
    }
    expect(declineBoxTopics('i decline to identify my race and ethnicity')).toEqual(['eeo.race', 'eeo.hispanicLatino']);
    expect(declineBoxTopics('ethnic origin i decline to say')).toEqual(['eeo.hispanicLatino', 'eeo.race']);
  });
});

describe('normalize: a self-identification question no rule reads', () => {
  const GENDER = ['Man', 'Woman', 'Non-binary', 'Prefer not to say'];
  const unread = () => specOf('Tell us how you identify', 'select', { optionLabels: GENDER });
  const verdict = (spec: FieldSpec, category: string | null): ClassifyVerdict => (category === null
    ? { key: spec.key as FieldKey, category: null, why: 'unknown-field' }
    : { key: spec.key as FieldKey, category: category as never, why: 'ok' });
  const aiOf = (spec: FieldSpec, category: string | null, answer?: AnswerVerdict): PlanAi => ({
    verdicts: new Map(), classifications: new Map([[spec.key as string, verdict(spec, category)]]),
    ...(answer === undefined ? {} : { answers: new Map([[spec.key as string, answer]]) }) });

  it('screens it for its category only: it names nothing but self-identification', () => {
    const spec = unread();
    expect(classifyField(spec, vocab).by).toBe('none');
    expect(screenForClassify(spec, vocab)).not.toBeNull();
    expect(screenForClassify(spec, vocab, true)).toBeNull();
    expect(onlySelfIdentification([spec.label, ...GENDER])).toBe(true);
    // A question that names anything else sensitive (a criminal record, beside gender) is never sent, normalize or not.
    const criminal = specOf('Tell us how you identify, and whether you have a criminal conviction', 'select',
      { optionLabels: GENDER });
    expect(screenForClassify(criminal, vocab, true)).not.toBeNull();
  });

  it('never sends a question whose words or options could bear out no self-identification question', () => {
    // A perk list whose one option names military service: no EEO question, so TailorIT could name none the judge
    // takes; its words stay here, screened as before normalize (the e2e's "Which perk matters most?").
    const perk = specOf('Which perk matters most?', 'select', { optionLabels: ['Remote days', 'Military leave', 'Gym'] });
    expect(classifyField(perk, vocab).by).toBe('none');
    expect(screenForClassify(perk, vocab)).not.toBeNull();
    expect(screenForClassify(perk, vocab, true)).not.toBeNull();
    const out = planOf([perk]);
    expect(askedOf(out)).toEqual([]);
    expect(fieldOf(out, perk).row).toMatchObject({ status: 'flagged', reason: 'llm-disabled-for-category' });
  });

  it('asks TailorIT for its category, never its answer', () => {
    const spec = unread();
    const out = planOf([spec]);
    expect((out.ask?.classify ?? []).map((item) => item.key)).toEqual([spec.key]);
    expect(out.ask?.answers ?? []).toEqual([]);
    expect(classifyItemOf(spec)).not.toBeNull();
  });

  it('answers it from the profile under the category TailorIT names, flagged for a look', () => {
    const spec = unread();
    const out = planOf([spec], { ai: aiOf(spec, 'eeo_gender') });
    const { row } = fieldOf(out, spec);
    expect(row.category).toBe('eeo.gender');
    expect(row.status).toBe('flagged');
    expect(row.confidence).toBeLessThanOrEqual(0.7);
    expect(out.ask?.answers ?? []).toEqual([]);
  });

  it("refuses a closed category the question's words or options do not bear out, and leaves it for the person", () => {
    const spec = unread();
    // Gender options read as a veteran question: refused, nothing written.
    const out = planOf([spec], { ai: aiOf(spec, 'eeo_veteran') });
    expect(writeOf(out, spec)).toBeUndefined();
    expect(fieldOf(out, spec).row.status).not.toBe('verified');
    expect(judgeClassification(spec, verdict(spec, 'eeo_veteran'), vocab).kind).toBe('needs-user');
    expect(judgeClassification(spec, verdict(spec, 'eeo_gender'), vocab)).toEqual({ kind: 'category', category: 'eeo.gender' });
    // Never ticked as a box.
    const box = specOf('Tell us how you identify', 'checkbox');
    expect(judgeClassification(box, verdict(box, 'eeo_gender'), vocab).kind).toBe('needs-user');
    // No category at all: the field stays the person's, as before normalize.
    const none = planOf([spec], { ai: aiOf(spec, null) });
    expect(writeOf(none, spec)).toBeUndefined();
  });

  it("asks again, without its category, a question TailorIT left unanswered only because the profile's category answers it", () => {
    // 2026-12-16: the years in all (experience.totalYears), which TailorIT's AI still answers where the work history
    // gives none; an employee's referral, which it answered here before, is the profile's alone now (below).
    const spec = specOf('How long have you been working professionally?', 'text');
    expect(classifyField(spec, vocab).by).toBe('none');
    const settled = { key: spec.key as FieldKey, kind: 'none', why: 'llm-no-answer', oneRound: 'standard' } as AnswerVerdict;
    expect(settledByCategory(verdict(spec, 'years_experience'))).toBe(true);
    expect(settledByCategory(verdict(spec, null))).toBe(false);
    const out = planOf([spec], { profile: { ...goldenProfile(), experience: [] },
      ai: aiOf(spec, 'years_experience', settled) });
    expect(fieldOf(out, spec).row).toMatchObject({ category: 'experience.totalYears', reason: 'no-profile-value' });
    expect((out.ask?.answers ?? []).map((item) => item.key)).toEqual([spec.key]);
  });

  // 2026-12-16 (the owner: "profile info ... inputs should be filled from profile info(not AI)"): an employee's
  // referral the profile answers nothing to (no source, no choice) stays the person's, never asked of the AI again.
  it("leaves an employee's referral TailorIT named for the person where the profile holds no answer", () => {
    const spec = specOf('Did one of our people suggest you apply?', 'radio', { optionLabels: YES_NO });
    const settled = { key: spec.key as FieldKey, kind: 'none', why: 'llm-no-answer', oneRound: 'all' } as AnswerVerdict;
    const { referralSource: _source, ...golden } = goldenProfile();
    const out = planOf([spec], { profile: golden, ai: aiOf(spec, 'employee_referred', settled) });
    expect(fieldOf(out, spec)).toMatchObject({ write: undefined, row: { category: 'referral.employeeReferred',
      reason: 'no-profile-value', wrote: false } });
    expect(out.ask?.answers ?? []).toEqual([]);
    // Where the profile answers it under that category, it is answered, never asked again.
    const answered = planOf([spec], { ai: aiOf(spec, 'employee_referred', settled) });
    expect(writeOf(answered, spec)).toMatchObject({ kind: 'option', cleanLabel: 'No' });
    expect(answered.ask?.answers ?? []).toEqual([]);
  });
});

// 2026-12-11 (the owner: an Address Line 2 written "San Diego, CA"; "In regards to profile detail, you don't need to
// ask to AI"): a part of an address no rule reads is the profile's detail: its words may be classified, but TailorIT's
// AI never answers it, under "guess all", in one round, or once classified as nothing; a question of its own still is.
describe('an address part no rule reads, never answered by the AI', () => {
  const unknownClass = (spec: FieldSpec): PlanAi => ({ verdicts: new Map(),
    classifications: new Map([[spec.key as string, { key: spec.key as FieldKey, category: null, why: 'unknown-field' }]]) });

  it('is classified, never answered', () => {
    for (const label of ['Address Cont.', 'Addr 2', 'Mailing Address (continued)']) {
      const spec = specOf(label, 'text');
      expect(classifyField(spec, vocab).by, label).toBe('none');
      for (const extra of [{}, { oneRound: true as const }]) {
        const out = planOf([spec], extra);
        expect(out.ask?.answers ?? [], label).toEqual([]);
        expect((out.ask?.classify ?? []).map((item) => item.key), label).toEqual([spec.key]);
      }
      const classified = planOf([spec], { ai: unknownClass(spec) });
      expect(classified.ask?.answers ?? [], label).toEqual([]);
      expect(writeOf(classified, spec), label).toBeUndefined();
    }
    const own = specOf('Favourite colour', 'text');
    expect((planOf([own], { oneRound: true }).ask?.answers ?? []).map((item) => item.key)).toEqual([own.key]);
  });
});
