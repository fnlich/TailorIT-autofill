/**
 * 2026-12-16 (the owner: "And also profile info will include: I understand(or contend - you should choose suitable
 * expression for all): - AI analyze my resume - AI transcript for the interview - .... - Drug test - FingerPrint ....
 * All things ... If these types of question is encountered, it will be answered without AI(like previous one). AI will
 * be used for only matching"): checks and agreements (docs/SPEC-AMENDMENTS.md §62). A box or a question that asks the
 * person to consent to, agree to or acknowledge checks and agreements alone is answered from the profile's answer to
 * each: Yes ticks the box or answers Yes; No answers No, leaves an optional box unticked and a required one theirs; with
 * no answer, a box keeps the reading it had before them, and a question is theirs. TailorIT's AI is never asked.
 */
import { describe, expect, it } from 'vitest';
import { agreementKindsOf, classifyByRules } from '../resolver/classifyRules';
import type { FieldSpec } from '../types/field';
import { AGREEMENT_KINDS, type AgreementKind, type Profile } from '../types/profile';
import { DEFAULT_SETTINGS } from '../types/settings';
import { fieldOf, goldenProfile, planOf, settingsWith, specOf } from './plan.testkit';

/** Each check or agreement as a box to tick and as a question to answer. */
const WORDINGS: Readonly<Record<AgreementKind, { box: string; question: string }>> = {
  aiScreening: { box: 'I understand that the company may use AI tools to review my application.',
    question: 'Do you consent to the use of AI in the review of your application?' },
  aiInterview: { box: 'I consent to the use of AI note-taking and transcription during my interviews.',
    question: 'Do you consent to AI note-taking during your interviews?' },
  interviewRecording: { box: 'I consent to having my interviews recorded.',
    question: 'Do you consent to having your interview recorded?' },
  backgroundCheck: { box: 'I authorize the company to conduct a background check.',
    question: 'Are you willing to undergo a background check?' },
  // 2026-12-17 (the owner's screenshot of an identity verification by an ID image and a live selfie).
  identityVerification: { box: 'I consent to identity verification with a live selfie.',
    question: 'Are you willing to verify your identity with a live selfie?' },
  drugTest: { box: 'I consent to a pre-employment drug test.',
    question: 'Are you willing to submit to a pre-employment drug test?' },
  fingerprinting: { box: 'I consent to being fingerprinted.', question: 'Are you willing to be fingerprinted?' },
  creditCheck: { box: 'I authorize the company to obtain a credit report.', question: 'Do you consent to a credit check?' },
  drivingRecord: { box: 'I authorize the company to review my motor vehicle record.',
    question: 'Are you willing to submit to a motor vehicle record (MVR) check?' },
  medicalExam: { box: 'I agree to undergo a pre-employment physical exam.',
    question: 'Are you willing to undergo a pre-employment physical exam?' },
  vaccination: { box: 'I agree to comply with the company’s vaccination policy.',
    question: 'Are you willing to comply with our COVID-19 vaccination policy?' },
  referenceCheck: { box: 'I authorize the company to contact my references.',
    question: 'Do you consent to us contacting your references?' },
  assessment: { box: 'I agree to complete a skills assessment.', question: 'Are you willing to take a skills assessment?' },
  confidentiality: { box: 'I agree to sign a non-disclosure agreement.',
    question: 'Would you be willing to sign a non-disclosure agreement?' },
  polygraph: { box: 'I consent to a polygraph examination.', question: 'Are you willing to undergo a polygraph examination?' },
  eVerify: { box: 'I acknowledge that the company participates in E-Verify.',
    question: 'Do you acknowledge that we participate in E-Verify?' },
  // 2026-12-17 (the owner: "Add an Other box"; §73): any other check.
  other: { box: 'I consent to a social media screening.', question: 'Are you willing to undergo an education verification?' },
};

/** The questions above worded as consent, which were a consent of no kind the Consents setting approves before them
 *  ("Do you consent to a credit check?"); the others were no consent ("Are you willing to …?"), or an AI's use read as
 *  an "I did not use AI" attestation. */
const CONSENT_WORDED: readonly AgreementKind[] = ['interviewRecording', 'creditCheck', 'referenceCheck', 'eVerify'];
const YES_NO = ['Yes', 'No'];
const PROFILE_ONLY = settingsWith({ modes: { ...DEFAULT_SETTINGS.modes, ai: 'profile' } });
const box = (label: string, required = false, extra: Partial<FieldSpec> = {}) =>
  specOf(label, 'checkbox', { required, ...extra });
const radio = (label: string, required = false) => specOf(label, 'radio', { optionLabels: YES_NO, required });

/** The golden profile with these answers (none: no answer to any). */
function agreed(answers: Partial<Record<AgreementKind, boolean>> = {}): Profile {
  const golden = goldenProfile();
  return { ...golden, preferences: { ...golden.preferences, agreements: answers } };
}

/** Plans `spec` under both AI settings: its plan, and that TailorIT's AI was asked nothing. */
function planned(spec: FieldSpec, profile: Profile) {
  return [DEFAULT_SETTINGS, PROFILE_ONLY].map((settings) => {
    const out = planOf([spec], { profile, settings });
    expect(out.ask?.answers ?? [], `${spec.label} (${settings.modes.ai})`).toEqual([]);
    return fieldOf(out, spec);
  });
}

describe('the box or question, by its own rule', () => {
  it('reads each check and agreement, as a box and as a question, as its own', () => {
    for (const agreement of AGREEMENT_KINDS) {
      const { box: boxed, question } = WORDINGS[agreement];
      for (const spec of [box(boxed), radio(question), specOf(question, 'select', { optionLabels: YES_NO }),
        specOf(question, 'combobox', { optionLabels: YES_NO })]) {
        expect(classifyByRules(spec), `${spec.label} (${spec.kind})`)
          .toMatchObject({ category: 'consent.agreement', rule: 'label.agreement' });
        expect(agreementKindsOf(spec), spec.label).toEqual([agreement]);
      }
    }
  });

  it('reads a box that names several, and each of them', () => {
    const spec = box('I consent to a pre-employment drug test, a background check and fingerprinting.');
    expect(classifyByRules(spec)).toMatchObject({ category: 'consent.agreement' });
    expect(agreementKindsOf(spec)).toEqual(['backgroundCheck', 'drugTest', 'fingerprinting']);
  });

  it('never reads a question of fact, a refusal, an "I did not use AI" statement, another question joined, or a check '
    + 'the person would do', () => {
    for (const spec of [radio('Have you ever failed a drug test?'), radio('Are you vaccinated against COVID-19?'),
      radio('Have you ever been fingerprinted for a job?'), radio('Do you have a valid driver’s license?'),
      radio('Can you pass a pre-employment drug screen?'), box('I have passed a background check in the last year.'),
      radio('Did you take a drug test in the last 12 months?'),
      radio('Have you ever been asked to submit to a polygraph examination?'),
      box('I certify that I did not use AI tools to complete the skills assessment.'),
      // Its AI words inside the employer's AI review: never ticked from that answer ("I did not use AI" stays true).
      box('I acknowledge that I did not use AI to write or review my application.'),
      box('I do not consent to a background check.'), radio('Are you unwilling to take a drug test?'),
      box('I certify that I did not use AI tools to write my application.'),
      radio('Are you willing to undergo a background check and relocate to Austin, TX?'),
      // 2026-12-17 (review of section 73, other-4): a check the person would do, a duty of the job. 2026-12-17 (review
      // of section 73, round 2, T2): asked as a willingness, which the rule read before ("Would you be responsible for
      // running …?" asks none, and passed without it).
      radio('Are you willing to conduct reference checks on candidates?'),
      radio('Are you willing to run credit checks on loan applicants?'),
      box('I am willing to administer drug tests to employees.')]) {
      expect(classifyByRules(spec)?.category, spec.label).not.toBe('consent.agreement');
    }
  });

  it('reads a box that also agrees to more as before them, and so one whose help text binds more', () => {
    expect(classifyByRules(box('I agree to the privacy policy and consent to a background check and drug screening.'))
      ?.category).not.toBe('consent.agreement');
    const bound = box('I consent to a pre-employment drug test.', false,
      { description: 'By checking this box you also agree to receive marketing text messages.' });
    expect(classifyByRules(bound)?.category).not.toBe('consent.agreement');
  });
});

describe('answered from the profile alone, never by AI', () => {
  it('ticks the box and answers Yes where the person agrees', () => {
    for (const agreement of AGREEMENT_KINDS) {
      const { box: boxed, question } = WORDINGS[agreement];
      const origin = { provenance: 'rule', ruleId: 'consent.profile-choice', path: `preferences.agreements.${agreement}` };
      for (const required of [true, false]) {
        for (const field of planned(box(boxed, required), agreed({ [agreement]: true }))) {
          expect(field, boxed).toMatchObject({ write: { value: { kind: 'check' }, origin }, row: { status: 'verified' } });
        }
        for (const field of planned(radio(question, required), agreed({ [agreement]: true }))) {
          expect(field, question).toMatchObject({ write: { value: { cleanLabel: 'Yes' }, origin },
            row: { status: 'verified' } });
        }
        // A Yes/No dropdown too.
        const list = specOf(question, 'select', { optionLabels: ['Select…', ...YES_NO], required });
        for (const field of planned(list, agreed({ [agreement]: true }))) {
          expect(field, `${question} (select)`).toMatchObject({ write: { value: { cleanLabel: 'Yes' }, origin } });
        }
      }
    }
  });

  it('answers No, leaves an optional box unticked and a required one theirs, where the person does not', () => {
    for (const agreement of AGREEMENT_KINDS) {
      const { box: boxed, question } = WORDINGS[agreement];
      const profile = agreed({ [agreement]: false });
      for (const field of planned(radio(question, true), profile)) {
        expect(field, question).toMatchObject({ write: { value: { cleanLabel: 'No' },
          origin: { ruleId: 'consent.profile-choice', path: `preferences.agreements.${agreement}` } } });
      }
      for (const field of planned(box(boxed), profile)) {
        expect(field.write, boxed).toBeUndefined();
        expect(field.row?.status, boxed).toBe('skipped');
      }
      for (const field of planned(box(boxed, true), profile)) {
        expect(field.write, boxed).toBeUndefined();
        expect(field.row, boxed).toMatchObject({ status: 'flagged', reason: 'consent-requires-user' });
      }
    }
  });

  it('leaves a question theirs where the person gave no answer', () => {
    for (const agreement of AGREEMENT_KINDS.filter((kind) => !CONSENT_WORDED.includes(kind))) {
      for (const required of [true, false]) {
        for (const field of planned(radio(WORDINGS[agreement].question, required), agreed())) {
          expect(field.write, WORDINGS[agreement].question).toBeUndefined();
          expect(field.row?.reason, WORDINGS[agreement].question).toBe('consent-requires-user');
        }
      }
    }
  });

  // 2026-12-17 (§74; the owner, asked what a box of TailorIT's "I understand and agree to" row left unselected means:
  // "Leave it unanswered"): a question worded as consent ("Do you consent to …?") is theirs too, whatever the Consents
  // setting and where the form requires it. It kept the reading it had before the checks and agreements (a consent of
  // no kind the Consents setting approves: Yes by consent.required where required, else left), pinned here until then.
  it('leaves a question worded as consent theirs too where the person gave no answer, even where required', () => {
    const requiredOnly = settingsWith({ modes: { ...DEFAULT_SETTINGS.modes, consents: 'required' } });
    for (const agreement of CONSENT_WORDED) {
      const { question } = WORDINGS[agreement];
      for (const required of [true, false]) {
        for (const field of [...planned(radio(question, required), agreed()),
          fieldOf(planOf([radio(question, required)], { profile: agreed(), settings: requiredOnly }),
            radio(question, required))]) {
          expect(field.write, question).toBeUndefined();
          expect(field.row, question).toMatchObject({ status: 'flagged', reason: 'consent-requires-user',
            needsUserAction: true });
        }
      }
    }
  });

  it('keeps the reading a box had before them where the person gave no answer', () => {
    // A required consent of no kind the Consents setting approves is ticked as required, an optional one left.
    for (const field of planned(box(WORDINGS.drugTest.box, true), agreed())) {
      expect(field.write).toMatchObject({ value: { kind: 'check' }, origin: { ruleId: 'consent.required' } });
    }
    for (const field of planned(box(WORDINGS.drugTest.box), agreed())) expect(field.write).toBeUndefined();
    // A background check the Consents setting approves.
    for (const field of planned(box(WORDINGS.backgroundCheck.box), agreed())) {
      expect(field.write).toMatchObject({ value: { kind: 'check' }, origin: { ruleId: 'consent.preapproved' } });
    }
    // Read before as an "I did not use AI" attestation: the person's.
    for (const field of planned(box(WORDINGS.aiScreening.box, true), agreed())) {
      expect(field.write).toBeUndefined();
      expect(field.row?.reason).toBe('consent-requires-user');
    }
  });

  it('ticks a box of several only where the person agrees to every one', () => {
    const spec = box('I consent to a pre-employment drug test, a background check and fingerprinting.', true);
    const all = { drugTest: true, backgroundCheck: true, fingerprinting: true };
    for (const field of planned(spec, agreed(all))) {
      expect(field.write).toMatchObject({ value: { kind: 'check' }, origin: { ruleId: 'consent.profile-choice' } });
    }
    for (const field of planned(spec, agreed({ ...all, fingerprinting: false }))) {
      expect(field.write).toBeUndefined();
      expect(field.row?.reason).toBe('consent-requires-user');
    }
  });

  it('never ticks a box that also agrees to more where the person refuses a check it names', () => {
    const mixed = 'I agree to the privacy policy and consent to a background check and drug screening.';
    for (const field of planned(box(mixed, true), agreed({ drugTest: false }))) {
      expect(field.write).toBeUndefined();
      expect(field.row?.reason).toBe('consent-requires-user');
    }
    for (const field of planned(box(mixed, true), agreed({ drugTest: true }))) {
      expect(field.write).toMatchObject({ value: { kind: 'check' }, origin: { ruleId: 'consent.required' } });
    }
  });
});
