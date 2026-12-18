/**
 * 2026-12-17 (the owner, asked whether TailorIT's one "I understand and agree to" row of boxes should have an 'Other'
 * box: "Add an Other box"; asked what a box left unselected means: "Leave it unanswered"): any other check
 * (docs/SPEC-AMENDMENTS.md §73). A box or a question that asks the person's consent to a check none of the other kinds
 * names is answered from their Other box: chosen, it is agreed to; not chosen, it is read as it was before Other
 * existed (a box as the Consents setting reads it, a question the person's). A box naming Other beside other kinds is
 * agreed to only where the person chose every one of them. TailorIT's AI is never asked.
 *
 * 2026-12-17 (review of section 73, traced through planOf): never a sex offender registration, never Form I-9's or
 * E-Verify's employment verification, never a check the applicant would do; a police, DBS or criminal record check is a
 * background check; a pre-employment screening or "other checks" is Other only where no other kind is named; the
 * employer's verification of employment and education, and its review of social media, are Other.
 *
 * 2026-12-17 (review of section 73, round 2): no box answers a duty of the job (whatever its verb), the applicant
 * verifying others or their own, the current employer, a question asked in the negative, a cost, proof or a licence
 * held, or a check held or passed; a check the person undergoes is answered from their box whatever the verb.
 */
import { describe, expect, it } from 'vitest';
import { agreementKindsOf, classifyByRules } from '../resolver/classifyRules';
import { agreementKindsIn } from '../resolver/labelRules';
import { normalizeLabel } from '../text/normalize';
import type { FieldSpec } from '../types/field';
import { AGREEMENT_KINDS, type AgreementKind, type Profile } from '../types/profile';
import { DEFAULT_SETTINGS } from '../types/settings';
import { fieldOf, goldenProfile, planOf, settingsWith, specOf } from './plan.testkit';

const YES_NO = ['Yes', 'No'];
const PROFILE_ONLY = settingsWith({ modes: { ...DEFAULT_SETTINGS.modes, ai: 'profile' } });
const kindsIn = (text: string) => agreementKindsIn(normalizeLabel(text));
const box = (label: string, required = false) => specOf(label, 'checkbox', { required });
const radio = (label: string, required = true) => specOf(label, 'radio', { optionLabels: YES_NO, required });

/** The golden profile with these answers (none: no answer to any). */
function agreed(answers: Partial<Record<AgreementKind, boolean>> = {}): Profile {
  const golden = goldenProfile();
  return { ...golden, preferences: { ...golden.preferences, agreements: answers } };
}

/** Every check and agreement chosen. */
const EVERY = Object.fromEntries(AGREEMENT_KINDS.map((agreement) => [agreement, true])) as Record<AgreementKind, boolean>;
/** The profile with the conviction answer "never convicted". */
const neverConvicted = (profile: Profile): Profile =>
  ({ ...profile, screening: { ...profile.screening, criminalRecord: { kind: 'value', value: false } } });

/** Plans `spec` under both AI settings: its plan. TailorIT's AI is asked no answer and no tiebreak for it, and is asked
 *  to classify it only where `classified`: a field no rule reads, as before the checks and agreements, which then waits
 *  on that classification (awaiting) and is answered from no box meanwhile.
 *  2026-12-17 (review of section 73, round 2, T1: the helper said "TailorIT's AI was asked nothing" but read only the
 *  answers asked, so a field waiting on its classification passed as one no box answers). */
function planned(spec: FieldSpec, profile: Profile, classified = false) {
  return [DEFAULT_SETTINGS, PROFILE_ONLY].map((settings) => {
    const out = planOf([spec], { profile, settings });
    const where = `${spec.label} (${settings.modes.ai})`;
    expect(out.ask?.answers ?? [], where).toEqual([]);
    expect(out.ask?.tiebreaks ?? [], where).toEqual([]);
    expect((out.ask?.classify ?? []).map((item) => item.key), where).toEqual(classified ? [spec.key] : []);
    expect(out.awaiting, where).toEqual(classified ? [spec.key] : []);
    return fieldOf(out, spec);
  });
}

describe('any other check, by its own words', () => {
  it('names a check none of the other kinds names', () => {
    for (const text of [
      'I consent to a social media screening.',
      'I authorize the company to conduct a social media background check.',
      'Do you consent to an education verification?',
      'I authorize verification of my degrees and credentials.',
      'I consent to employment history verification with my prior employers.',
      'I consent to a professional license verification.',
      'I authorize a sex offender registry search.',
      'Are you willing to undergo a psychological evaluation?',
      'I agree to a tuberculosis (TB) test before my start date.',
      'I consent to a hearing and vision test.',
      'I agree to a health screening on my first day.',
      'I authorize a Social Security number trace.',
      'I consent to an OIG exclusion check.',
      'I consent to pre-employment screening.',
      'I consent to any other checks the role requires.',
    ]) {
      expect(kindsIn(text), text).toContain('other');
    }
    // Beside the kinds a box names: each of them.
    expect(kindsIn('I authorize a background check, including employment verification and education verification.'))
      .toEqual(['backgroundCheck', 'other']);
    // 2026-12-17 (review of section 73, other-5): "other screenings" beside a kind is no Other check of its own; the
    // kind it names decides, as before Other existed.
    expect(kindsIn('I consent to a drug test and other screenings required for this position.')).toEqual(['drugTest']);
  });

  it('never names a kind of its own, a criminal record or eligibility check, or anything that is no check', () => {
    for (const text of [
      'I consent to a background check.',
      'I consent to a pre-employment drug screening.',
      'I agree to a pre-employment physical.',
      'I consent to a criminal record check.',
      'I acknowledge that the company participates in E-Verify, an employment eligibility verification program.',
      'Upon hire you must complete Form I-9 to verify your identity and employment eligibility.',
      'I consent to right to work checks.',
      'I agree to the terms and conditions.',
      'I have read and accept the privacy policy.',
      'I certify that the information in this application is true and complete.',
      'I agree to resolve any dispute through binding arbitration.',
      'Check this box to receive job alerts by email.',
      'Please check your email for a verification code.',
    ]) {
      expect(kindsIn(text), text).not.toContain('other');
    }
  });
});

describe('answered from the Other box alone, never by AI', () => {
  const screening = 'I consent to a social media screening.';
  const question = 'Are you willing to undergo an education verification?';

  it('reads a box and a question about any other check as an agreement of that kind', () => {
    for (const spec of [box(screening), radio(question)]) {
      expect(classifyByRules(spec), spec.label).toMatchObject({ category: 'consent.agreement', rule: 'label.agreement' });
      expect(agreementKindsOf(spec), spec.label).toEqual(['other']);
    }
  });

  it('ticks the box and answers Yes where the person chose Other', () => {
    const origin = { provenance: 'rule', ruleId: 'consent.profile-choice', path: 'preferences.agreements.other' };
    for (const field of planned(box(screening), agreed({ other: true }))) {
      expect(field).toMatchObject({ write: { value: { kind: 'check' }, origin }, row: { status: 'verified' } });
    }
    for (const field of planned(radio(question), agreed({ other: true }))) {
      expect(field).toMatchObject({ write: { value: { cleanLabel: 'Yes' }, origin } });
    }
  });

  it('reads the box as before Other existed, and leaves the question theirs, where the person did not choose it', () => {
    // An optional consent of no kind the Consents setting approves stays unticked; a required one is ticked as required.
    for (const field of planned(box(screening), agreed())) expect(field.write).toBeUndefined();
    for (const field of planned(box(screening, true), agreed())) {
      expect(field.write).toMatchObject({ value: { kind: 'check' }, origin: { ruleId: 'consent.required' } });
    }
    for (const field of planned(radio(question), agreed())) {
      expect(field.write).toBeUndefined();
      expect(field.row?.reason).toBe('consent-requires-user');
    }
  });

  it('agrees to a box naming Other beside other kinds only where the person chose every one', () => {
    // 2026-12-17 (review of section 73, other-2): an employment history verification; "employment verification" alone
    // is Form I-9's, never Other.
    const both = box('I authorize a background check, including employment history verification.', true);
    for (const field of planned(both, agreed({ backgroundCheck: true, other: true }))) {
      expect(field.write).toMatchObject({ value: { kind: 'check' }, origin: { ruleId: 'consent.profile-choice' } });
    }
    for (const field of planned(both, agreed({ backgroundCheck: true }))) {
      expect(field.write?.origin).not.toMatchObject({ ruleId: 'consent.profile-choice' });
    }
  });
});

/** 2026-12-17 (review of section 73): each defect the review traced through planOf, with the reading it had before. */
describe('the review of section 73', () => {
  /** Every check and agreement but Other. */
  const ALL_BUT_OTHER = Object.fromEntries(AGREEMENT_KINDS.filter((agreement) => agreement !== 'other')
    .map((agreement) => [agreement, true])) as Partial<Record<AgreementKind, boolean>>;
  const BACKGROUND = { ruleId: 'consent.profile-choice', path: 'preferences.agreements.backgroundCheck' };
  const OTHER = { ruleId: 'consent.profile-choice', path: 'preferences.agreements.other' };

  it('reads a sex offender registry search as Other, never the registration itself (other-1)', () => {
    for (const spec of [radio('Are you required to comply with sex offender registration requirements in any state?'),
      radio('Must you comply with any sex offender registration laws?'),
      radio('Are you required to complete sex offender registration?'),
      box('I understand that I must not appear on any sex offender registry.')]) {
      expect(agreementKindsOf(spec), spec.label).toEqual([]);
      // The criminal-history question it was, which no conviction answer covers: the person's.
      expect(classifyByRules(spec), spec.label)
        .toMatchObject({ category: 'screening.criminalHistory', rule: 'label.criminal' });
      for (const field of planned(spec, neverConvicted(agreed(EVERY)))) {
        expect(field.write, spec.label).toBeUndefined();
        expect(field.row?.reason, spec.label).toBe('criminal-not-covered');
      }
    }
    const search = box('I authorize a sex offender registry search.');
    expect(agreementKindsOf(search)).toEqual(['other']);
    for (const field of planned(search, agreed({ other: true }))) {
      expect(field.write).toMatchObject({ value: { kind: 'check' }, origin: OTHER });
    }
  });

  it('never reads Form I-9 or E-Verify as Other, in the label, its parentheticals or its help text (other-2)', () => {
    for (const spec of [radio('Will you be able to complete employment verification (Form I-9) within 3 days of hire?'),
      radio('If hired, will you be able to complete Form I-9 employment verification within three days?'),
      radio('Can you complete the I-9 employment verification process on your first day?')]) {
      expect(agreementKindsOf(spec), spec.label).toEqual([]);
      // As before Other: no rule reads it, and no box answers it (it waits on its classification).
      expect(classifyByRules(spec), spec.label).toBeNull();
      for (const field of planned(spec, agreed(EVERY), true)) expect(field.write, spec.label).toBeUndefined();
    }
    // An Other check beside Form I-9 in the label's parenthetical or its help text is never Other.
    const history = 'Do you consent to an employment history verification?';
    expect(agreementKindsOf(radio(history))).toEqual(['other']);
    for (const spec of [radio('Do you consent to an employment history verification (Form I-9)?'),
      specOf(history, 'radio', { optionLabels: YES_NO, required: true,
        description: 'Form I-9 and E-Verify are completed on your first day.' })]) {
      expect(agreementKindsOf(spec), spec.label).not.toContain('other');
      expect(classifyByRules(spec)?.category, spec.label).not.toBe('consent.agreement');
      for (const field of planned(spec, agreed(EVERY))) {
        expect(field.write?.origin?.ruleId, spec.label).not.toBe('consent.profile-choice');
      }
    }
    for (const text of ['Request an employment verification',
      'Do you consent to verification of your employment eligibility?',
      'Do you consent to verification of work authorization?', 'Regions will verify your employment eligibility.']) {
      expect(kindsIn(text), text).toEqual([]);
    }
    // A bare "employment verification" (Form I-9's) is no Other check; the employment history's verification is.
    const bare = box('I consent to employment verification.');
    expect(agreementKindsOf(bare)).toEqual([]);
    expect(classifyByRules(bare)?.category).not.toBe('consent.agreement');
    for (const text of ['I consent to an employment history verification.',
      'I consent to a prior employment verification.', 'I consent to a previous employment verification.',
      'I consent to a past employment verification.', 'I authorize verification of my employment history.']) {
      expect(kindsIn(text), text).toEqual(['other']);
      expect(classifyByRules(box(text)), text)
        .toMatchObject({ category: 'consent.agreement', rule: 'label.agreement' });
    }
  });

  it('reads a police check, a DBS check and a criminal record check as a background check (other-3, crim-1)', () => {
    const police = ['Are you willing to undergo pre-employment checks, including a police check?',
      'Are you willing to undergo pre-employment checks, including a DBS check?',
      'Are you willing to undergo a police check and other pre-employment checks?'];
    const criminal = ['Are you willing to undergo a criminal record check?',
      'Are you willing to undergo a criminal history check?', 'Are you willing to undergo a criminal records check?'];
    for (const question of [...police, ...criminal]) {
      const spec = radio(question);
      expect(agreementKindsOf(spec), question).toEqual(['backgroundCheck']);
      for (const field of planned(spec, neverConvicted(agreed(EVERY)))) {
        expect(field.write, question).toMatchObject({ value: { cleanLabel: 'Yes' }, origin: BACKGROUND });
      }
      // The person's no to a background check is a No, never a Yes from their Other box.
      for (const field of planned(spec, neverConvicted(agreed({ backgroundCheck: false, other: true })))) {
        expect(field.write, question).toMatchObject({ value: { cleanLabel: 'No' }, origin: BACKGROUND });
      }
      // With no answer to it, the person's: never a No from "never convicted".
      for (const field of planned(spec, neverConvicted(agreed()))) {
        expect(field.write, question).toBeUndefined();
        expect(field.row?.reason, question).toBe('consent-requires-user');
      }
    }
    const consent = box('I consent to a criminal record check.');
    for (const field of planned(consent, neverConvicted(agreed(EVERY)))) {
      expect(field.write).toMatchObject({ value: { kind: 'check' }, origin: BACKGROUND });
    }
    for (const field of planned(consent, neverConvicted(agreed({ backgroundCheck: false })))) {
      expect(field.write).toBeUndefined();
    }
    // Read without the checks-and-agreements rule, or in a box of text, still no conviction question (WILLING_CHECK).
    for (const question of [...criminal, 'Will you submit to a criminal history check?']) {
      for (const spec of [radio(question), specOf(question, 'text')]) {
        expect(classifyByRules(spec, { noAgreements: true })?.rule, `${question} (${spec.kind})`)
          .not.toBe('label.criminal');
      }
    }
  });

  it('keeps a question of the criminal record itself on the conviction answer (crim-1)', () => {
    for (const question of ['Have you ever been convicted of a crime?', 'Do you have a criminal record?']) {
      const spec = radio(question);
      expect(classifyByRules(spec), question)
        .toMatchObject({ category: 'screening.criminalHistory', rule: 'label.criminal' });
      for (const field of planned(spec, neverConvicted(agreed(EVERY)))) {
        expect(field.write, question).toMatchObject({ value: { cleanLabel: 'No' },
          origin: { provenance: 'profile', path: 'screening.criminalRecord' } });
      }
    }
  });

  it('never reads a check the applicant would do as an agreement, of any kind (other-4)', () => {
    for (const question of ['Are you willing to perform server health checks and patching on weekends?',
      'Are you willing to perform daily vehicle health checks?',
      'Are you willing to perform vision and hearing screenings for students?',
      'Are you willing to administer TB tests to residents?',
      'Are you willing to conduct psychological evaluations of inmates?',
      'Are you willing to perform primary source license verifications?',
      'Are you willing to perform eye exams on weekends?',
      // Before Other too (§62): a reference check the person would run.
      'Are you willing to conduct reference checks on candidates?']) {
      const spec = radio(question);
      // As before the checks and agreements: no rule reads it, and no box answers it (it waits on its classification).
      expect(classifyByRules(spec), question).toBeNull();
      expect(classifyByRules(spec, { noAgreements: true }), question).toBeNull();
      for (const field of planned(spec, agreed(EVERY), true)) expect(field.write, question).toBeUndefined();
    }
    // The employer doing it is a consent.
    for (const [label, kinds] of [['I authorize XYZ Corp to conduct a background check.', ['backgroundCheck']],
      ['I authorize the company to conduct a social media background check.', ['backgroundCheck', 'other']]] as const) {
      expect(classifyByRules(box(label)), label)
        .toMatchObject({ category: 'consent.agreement', rule: 'label.agreement' });
      expect(agreementKindsOf(box(label)), label).toEqual(kinds);
    }
    for (const question of ['Do you agree to allow us to run a credit check?',
      'Will you allow us to conduct a background check?',
      'Would you be willing to undergo a drug test administered by a third party?']) {
      expect(classifyByRules(radio(question))?.category, question).toBe('consent.agreement');
    }
    // A server's, a system's or a vehicle's health is no person's health screening.
    for (const thing of ['server', 'system', 'vehicle', 'equipment', 'site', 'network', 'database', 'application']) {
      expect(kindsIn(`I agree to ${thing} health checks.`), thing).toEqual([]);
    }
    expect(kindsIn('I agree to an on-site health screening.')).toEqual(['other']);
  });

  it('counts a pre-employment screening or "other checks" as Other only where no other kind is named (other-5)', () => {
    const screening = radio('Are you willing to undergo a pre-employment screening, including a background check and '
      + 'drug test?');
    expect(agreementKindsOf(screening)).toEqual(['backgroundCheck', 'drugTest']);
    for (const field of planned(screening, agreed(ALL_BUT_OTHER))) {
      expect(field.write).toMatchObject({ value: { cleanLabel: 'Yes' }, origin: BACKGROUND });
    }
    expect(kindsIn('Are you willing to undergo pre-employment checks?')).toEqual(['other']);
    expect(kindsIn('I consent to any other checks the role requires.')).toEqual(['other']);
    // "Other screenings" beside a kind: read as before Other existed (a consent of no kind the setting approves).
    const beside = box('I consent to a drug test and other screenings required for this position.');
    expect(classifyByRules(beside)).toMatchObject({ category: 'consent.other', rule: 'label.consent-generic' });
    for (const field of planned(beside, agreed(EVERY))) expect(field.write).toBeUndefined();
    // E-Verify's "employment verification" is E-Verify's alone.
    const eVerify = { ruleId: 'consent.profile-choice', path: 'preferences.agreements.eVerify' };
    for (const spec of [box('I acknowledge that the company participates in E-Verify, an Internet-based employment '
      + 'verification program.'), radio('Do you acknowledge that we use E-Verify for employment verification?')]) {
      expect(agreementKindsOf(spec), spec.label).toEqual(['eVerify']);
      for (const field of planned(spec, agreed(ALL_BUT_OTHER))) {
        expect(field.write, spec.label).toMatchObject({ origin: eVerify });
      }
    }
  });

  it('reads the employer verifying the employment and education, or reviewing social media, as Other (other-7)', () => {
    for (const spec of [box('I authorize the company to verify my employment and education history.'),
      box('I authorize verification of employment and education.'),
      radio('Do you consent to a verification of employment?'),
      box('I authorize the company to verify the information in my application, including my employment history and '
        + 'education.'),
      box('I understand that the company may review my public social media profiles.')]) {
      expect(classifyByRules(spec), spec.label)
        .toMatchObject({ category: 'consent.agreement', rule: 'label.agreement' });
      expect(agreementKindsOf(spec), spec.label).toEqual(['other']);
      for (const field of planned(spec, agreed({ other: true }))) {
        expect(field.write, spec.label).toMatchObject({ origin: OTHER });
      }
      // Other not chosen: read as before it (a consent of no kind the Consents setting approves): an optional box stays
      // unticked, and a required question is answered as a required consent is (consent.required). 2026-12-17 (review
      // of section 73, round 2, T2: pinned, where it said only "never the person's choice"). 2026-12-17 (§74; the
      // owner, asked what a box left unselected means: "Leave it unanswered"): the box as before; the required question
      // is the person's now, where consent.required answered it Yes.
      for (const field of planned(spec, agreed(ALL_BUT_OTHER))) {
        if (spec.kind === 'checkbox') {
          expect(field.write, spec.label).toBeUndefined();
          expect(field.row?.reason, spec.label).toBe('consent-optional-unticked');
        } else {
          expect(field.write, spec.label).toBeUndefined();
          expect(field.row, spec.label).toMatchObject({ reason: 'consent-requires-user', needsUserAction: true });
        }
      }
    }
  });
});

/** 2026-12-17 (review of section 73, round 2): each defect the second review traced through planOf, with the reading it
 *  has now. A question no box answers is read as before the checks and agreements, or left to the person. */
describe('the review of section 73, round 2', () => {
  /** No to a background check, yes to Other. */
  const BACKGROUND_NO = { backgroundCheck: false, other: true };
  const choice = (agreement: AgreementKind) =>
    ({ ruleId: 'consent.profile-choice', path: `preferences.agreements.${agreement}` });
  /** Plans `spec` under both AI settings: no write, and TailorIT's AI asked no answer and no tiebreak for it;
   *  whether it is asked to classify it, as a field no rule reads was before the checks and agreements, is not
   *  checked. */
  function unanswered(spec: FieldSpec, profile: Profile): void {
    for (const settings of [DEFAULT_SETTINGS, PROFILE_ONLY]) {
      const out = planOf([spec], { profile, settings });
      const where = `${spec.label} (${settings.modes.ai})`;
      expect(out.ask?.answers ?? [], where).toEqual([]);
      expect(out.ask?.tiebreaks ?? [], where).toEqual([]);
      expect(out.writes.find((write) => write.key === spec.key), where).toBeUndefined();
    }
  }

  it('never reads a duty of the job, whatever its verb, as a check the person agreed to undergo (V1)', () => {
    for (const question of ['Are you willing to do health checks on residents?',
      'Are you willing to give hearing tests to patients?', 'Are you willing to read TB skin tests?',
      'Are you willing to complete vision screenings for students?',
      'Are you willing to assist the school nurse with vision and hearing screenings?',
      'Are you willing to undergo training to perform health screenings?',
      'Are you willing to work in a health screening clinic?',
      'Are you willing to learn our license verification system?',
      'Are you willing to obtain your license verification letter from the state board?',
      // Before Other too (§62): read Yes from the Reference check box.
      'Are you willing to complete reference checks for new hires?']) {
      const spec = radio(question);
      expect(classifyByRules(spec), question).toBeNull();
      for (const profile of [agreed(EVERY), agreed(BACKGROUND_NO)]) {
        for (const field of planned(spec, profile, true)) expect(field.write, question).toBeUndefined();
      }
    }
    // A background check the person would handle or review: before Other, Yes from the Background check box.
    for (const question of ['Are you willing to handle background checks for new hires?',
      'Are you willing to review background check reports for new hires?']) {
      expect(classifyByRules(radio(question)), question).toBeNull();
      for (const field of planned(radio(question), agreed(EVERY))) expect(field.write, question).toBeUndefined();
    }
  });

  it('never reads the applicant verifying or reviewing others, or their own, as the employer\'s check (V2)', () => {
    for (const question of ['Are you willing to verify the applicant\'s employment history and references?',
      'Are you willing to verify the candidate\'s licenses and certifications?',
      'Are you willing to review the applicant\'s social media profiles as part of the screening process?',
      'Are you willing to review your social media accounts and remove any content that conflicts with our code of '
        + 'conduct?',
      'Are you willing to verify your academic standing with the registrar?']) {
      const spec = radio(question);
      expect(agreementKindsOf(spec), question).toEqual([]);
      expect(classifyByRules(spec), question).toBeNull();
      for (const field of planned(spec, agreed(EVERY), true)) expect(field.write, question).toBeUndefined();
    }
  });

  it('leaves the current employer to the person, never to the Other box (V3)', () => {
    for (const question of ['May we verify your employment with your current employer?',
      'May we verify your employment history, including your current employer?']) {
      expect(classifyByRules(radio(question)), question).toBeNull();
      for (const field of planned(radio(question), agreed(EVERY), true)) expect(field.write, question).toBeUndefined();
    }
    const both = box('I authorize ABC to verify my employment history with my current and former employers.');
    expect(classifyByRules(both)).toMatchObject({ category: 'consent.other', rule: 'label.consent-generic' });
    for (const field of planned(both, agreed(EVERY))) {
      expect(field.write).toBeUndefined();
      expect(field.row?.reason).toBe('consent-optional-unticked');
    }
    expect(classifyByRules(radio('May we contact your current employer to verify your employment?'))?.category)
      .toBe('experience.mayContact');
  });

  it('never answers a question asked in the negative from the boxes, whose Yes is an objection (V4)', () => {
    for (const question of ['Would you have any concerns about undergoing a police check?',
      'Is there any reason you could not undergo a police check?', 'Are you opposed to undergoing a DBS check?',
      'Would you have any concerns about undergoing a psychological evaluation?',
      'Are you hesitant to undergo a social media screening?',
      'Would you have any concerns about undergoing a criminal record check?',
      // Before Other too (§62): read Yes from the Background check box, which says the person objects.
      'Is there any reason you could not undergo a background check?',
      'Would you have any concerns about undergoing a background check?']) {
      const spec = radio(question);
      expect(classifyByRules(spec)?.category, question).not.toBe('consent.agreement');
      for (const profile of [neverConvicted(agreed(EVERY)), neverConvicted(agreed(BACKGROUND_NO))]) {
        unanswered(spec, profile);
      }
    }
  });

  it('never agrees for the person to pay, to give a result or proof, or to hold a licence (V5)', () => {
    for (const spec of [radio('Are you willing to undergo an enhanced DBS check at your own expense?'),
      radio('Are you willing to obtain a TB test at your own expense?'),
      radio('Are you willing to provide a copy of your negative TB test results?'),
      box('I agree to provide proof of a negative TB test prior to my start date.'),
      // Vera Whole Health's Workday question: left to the person, as before Other existed.
      radio('Some of our positions require verification of education and licensure. Are you willing to submit '
        + 'documentation to support current licensure and education history?'),
      // Before Other too (§62): read Yes from the Drug test box.
      radio('Are you willing to undergo a drug test at your own expense?')]) {
      expect(classifyByRules(spec)?.category, spec.label).not.toBe('consent.agreement');
      unanswered(spec, agreed(EVERY));
    }
    // A negative result the employer requires binds the person to nothing more.
    const contingent = radio('Employment is contingent upon a negative drug test. Are you willing to take a drug '
      + 'test?');
    for (const field of planned(contingent, agreed(EVERY))) {
      expect(field.write).toMatchObject({ value: { cleanLabel: 'Yes' }, origin: choice('drugTest') });
    }
  });

  it('answers a consent to a criminal history record check from the Background check, never a conviction (V6)', () => {
    for (const question of ['Are you willing to undergo a criminal history record check?',
      'Will you consent to a criminal history record check?',
      'Do you consent to a Pennsylvania State Police criminal history record check?',
      'Do you consent to a criminal record and judicial matters check?',
      'Do you consent to a criminal conviction check?',
      'Do you agree to a check of your criminal record?', 'Do you consent to us checking your criminal record?',
      'Are you willing to have your criminal record checked?']) {
      const spec = radio(question);
      expect(agreementKindsOf(spec), question).toEqual(['backgroundCheck']);
      for (const field of planned(spec, neverConvicted(agreed(EVERY)))) {
        expect(field.write, question)
          .toMatchObject({ value: { cleanLabel: 'Yes' }, origin: choice('backgroundCheck') });
      }
      for (const field of planned(spec, neverConvicted(agreed(BACKGROUND_NO)))) {
        expect(field.write, question).toMatchObject({ value: { cleanLabel: 'No' }, origin: choice('backgroundCheck') });
      }
    }
    const obtain = box('I authorize the company to obtain my criminal history record.', true);
    for (const field of planned(obtain, neverConvicted(agreed(EVERY)))) {
      expect(field.write).toMatchObject({ value: { kind: 'check' }, origin: choice('backgroundCheck') });
    }
    // A promise to disclose convictions beside it: the person's, never a No from "never convicted".
    const disclose = radio('Do you agree to a criminal background check and to disclose any criminal convictions?');
    for (const field of planned(disclose, neverConvicted(agreed(EVERY)))) {
      expect(field.write).toBeUndefined();
      expect(field.row?.needsUserAction).toBe(true);
    }
  });

  it('leaves a criminal record check held or passed to the person, never to the conviction answer (V7)', () => {
    for (const question of ['Do you have a current criminal record check?',
      'Do you have a clear criminal record check?',
      'Do you have a criminal record check dated within the last 12 months?', 'Can you pass a criminal record check?',
      'Would you be able to pass a criminal record check?']) {
      for (const field of planned(radio(question), neverConvicted(agreed(EVERY)))) {
        expect(field.write, question).toBeUndefined();
        expect(field.row?.needsUserAction, question).toBe(true);
      }
    }
  });

  it('answers from the box a check the person undergoes, whatever the verb, as before Other (V8)', () => {
    for (const [question, agreement] of [['Are you willing to perform a drug screen if hired?', 'drugTest'],
      ['Are you willing to perform a physical abilities test?', 'medicalExam'],
      ['Are you willing to process your fingerprints through Live Scan?', 'fingerprinting'],
      ['Are you willing to coordinate your drug screen appointment within 48 hours of an offer?', 'drugTest'],
      ['Are you willing to process a background check through our vendor, Sterling?', 'backgroundCheck'],
      ['Will you run the background check authorization through Sterling?', 'backgroundCheck'],
      ['Are you willing to conduct yourself professionally and submit to a background check?', 'backgroundCheck'],
      ['Are you willing to perform drug testing as required by DOT regulations?', 'drugTest']] as const) {
      const spec = radio(question);
      expect(classifyByRules(spec), question).toMatchObject({ category: 'consent.agreement', rule: 'label.agreement' });
      for (const field of planned(spec, agreed(EVERY))) {
        expect(field.write, question).toMatchObject({ value: { cleanLabel: 'Yes' }, origin: choice(agreement) });
      }
    }
    // Done to others, still a duty of the job.
    const others = 'Are you willing to perform drug testing on employees as required by DOT regulations?';
    expect(classifyByRules(radio(others))).toBeNull();
  });

  it('answers the employer conducting a check from the person\'s No, as their consent to it (V9)', () => {
    for (const [question, agreement] of [['Do you agree to ABC Corp conducting a drug test?', 'drugTest'],
      ['Will you agree to ABC conducting a criminal record check?', 'backgroundCheck']] as const) {
      const spec = radio(question);
      expect(classifyByRules(spec), question).toMatchObject({ category: 'consent.agreement', rule: 'label.agreement' });
      for (const field of planned(spec, agreed({ [agreement]: false }))) {
        expect(field.write, question).toMatchObject({ value: { cleanLabel: 'No' }, origin: choice(agreement) });
        expect(field.row?.status, question).toBe('verified');
      }
    }
  });
});
