/**
 * 2026-12-16 (docs/SPEC-AMENDMENTS.md §63, the owner's screenshots of the evening: "And also you should answer them
 * without AI. If new sample question is needed on profile info, add. AI will be used for only matching"): a status at a
 * company from the work history and each role's employment type; the type of employment desired; a background that may
 * affect a clearance or Public Trust; a citizen asked "please indicate whether you are"; the city and state the person
 * resides in; the right to work in the country the role is listed in; belonging to the LGBTQIA+ community; an exclusion
 * from a federal health care program, and a reinstatement after one. Each from the profile, else the person's: never
 * TailorIT's AI's, in either AI setting, and no legal question is opened to the AI any more.
 */
import { describe, expect, it } from 'vitest';
import type { AutofillEmploymentType } from '../../contract/tailorit';
import type { FieldKind } from '../enums';
import { canonicalizeProfile } from '../profile/canonicalize';
import { AI_OPENED_CATEGORIES, policyClassOf } from '../resolver/categories';
import { classifyByRules } from '../resolver/classifyRules';
import type { FieldSpec } from '../types/field';
import { FIELD_CATEGORIES } from '../types/intent';
import type { Profile } from '../types/profile';
import { DEFAULT_SETTINGS } from '../types/settings';
import { fieldOf, goldenProfile, goldenWire, NOW, planOf, settingsWith, specOf, vocab } from './plan.testkit';

const YES_NO = ['Yes', 'No'];
const PROFILE_ONLY = settingsWith({ modes: { ...DEFAULT_SETTINGS.modes, ai: 'profile' } });
const POSTING = { company: 'Akamai Technologies', location: 'Cambridge, MA, United States' };

const field = (label: string, kind: FieldKind, options?: string[], extra: Partial<FieldSpec> = {}) =>
  specOf(label, kind, { ...(options ? { optionLabels: options } : {}), required: true, ...extra });
const radio = (label: string, options = YES_NO) => field(label, 'radio', options);
const said = <T>(value: T) => ({ kind: 'value' as const, value });

/** The golden profile with `edit` made to a copy. */
function profileWith(edit: (profile: Profile) => void): Profile {
  const profile = structuredClone(goldenProfile());
  edit(profile);
  return profile;
}

/** Plans `spec` under both AI settings: its plan, and that TailorIT's AI was asked nothing (no answer, no draft). */
function planned(spec: FieldSpec, profile: Profile = goldenProfile()) {
  return [DEFAULT_SETTINGS, PROFILE_ONLY].map((settings) => {
    const out = planOf([spec], { profile, settings, posting: POSTING });
    expect(out.ask?.answers ?? [], `${spec.label} (${settings.modes.ai})`).toEqual([]);
    expect(out.ask?.drafts ?? [], `${spec.label} (${settings.modes.ai})`).toEqual([]);
    return fieldOf(out, spec);
  });
}

/** The option the plan writes, the same under both settings. */
function written(spec: FieldSpec, profile?: Profile): string | undefined {
  const labels = planned(spec, profile).map((plan) => {
    const value = plan.write?.value;
    return value?.kind === 'option' ? value.cleanLabel : undefined;
  });
  expect(labels[0], spec.label).toBe(labels[1]);
  return labels[0];
}

/** The field is the person's: nothing written, flagged for them, and TailorIT's AI asked nothing. */
function leftToThem(spec: FieldSpec, profile?: Profile): void {
  for (const plan of planned(spec, profile)) {
    expect(plan.write, spec.label).toBeUndefined();
    expect(plan.row, spec.label).toMatchObject({ status: 'flagged', needsUserAction: true });
  }
}

describe('no legal question is opened to TailorIT’s AI', () => {
  it('opens only the expected pay, its currency and an attention check', () => {
    expect([...AI_OPENED_CATEGORIES].sort()).toEqual(['attentionCheck', 'salary.currency', 'salary.expected']);
    for (const category of FIELD_CATEGORIES) {
      if (policyClassOf(category) === 'legal') expect(AI_OPENED_CATEGORIES.has(category), category).toBe(false);
    }
  });
});

describe('the profile’s new answers, as the extension reads TailorIT’s copy', () => {
  it('reads each role’s employment type and the two screening answers', () => {
    const wire = goldenWire();
    const types: AutofillEmploymentType[] = ['full-time', 'contract'];
    const profileWire = { ...wire.profile, experience: wire.profile.experience.map((entry, at) => ({ ...entry,
      employmentType: types[at] ?? null })) };
    const sensitive = { ...wire.sensitive, legal: { ...wire.sensitive.legal,
      clearanceConcern: { state: 'value' as const, value: false },
      healthcareExclusion: { state: 'declined' as const } } };
    const { profile, issues } = canonicalizeProfile(profileWire, sensitive, vocab, NOW);
    expect(issues).toEqual([]);
    expect(profile.experience.map((entry) => entry.employmentType)).toEqual(['full-time', 'contract']);
    expect(profile.screening.clearanceConcern).toEqual(said(false));
    expect(profile.screening.healthcareExclusion).toEqual({ kind: 'decline' });
    // An older copy, with none of them.
    expect(goldenProfile().experience.every((entry) => entry.employmentType === undefined)).toBe(true);
    expect(goldenProfile().screening.clearanceConcern).toBeUndefined();
  });
});

describe('"Are you currently or have you ever been an employee, temporary worker, or contingent worker at Akamai '
  + 'Technologies?"', () => {
  const STATUSES = ['I am currently a contingent or temporary worker at Akamai Technologies',
    'I am currently an employee at Akamai Technologies', 'I have never worked for Akamai Technologies',
    'I have previously worked as a contingent or temporary worker at Akamai Technologies',
    'I have previously worked as an employee at Akamai Technologies'];
  const spec = field('Are you currently or have you ever been an employee, temporary worker, or contingent worker at '
    + 'Akamai Technologies?', 'select', STATUSES);
  const at = (company: string, current: boolean, employmentType?: AutofillEmploymentType) => profileWith((profile) => {
    profile.experience[1] = { ...profile.experience[1]!, company, current,
      ...(employmentType === undefined ? {} : { employmentType }) };
  });

  it('is the worked-before question', () => {
    expect(classifyByRules(spec)).toMatchObject({ category: 'screening.previouslyEmployed' });
  });

  it('chooses never where no role is at the company', () => {
    expect(written(spec)).toBe('I have never worked for Akamai Technologies');
  });

  it('chooses the status of the person’s role there: now or before, an employee or a contingent worker', () => {
    expect(written(spec, at('Akamai Technologies, Inc.', true, 'full-time')))
      .toBe('I am currently an employee at Akamai Technologies');
    expect(written(spec, at('Akamai Technologies', true, 'temporary')))
      .toBe('I am currently a contingent or temporary worker at Akamai Technologies');
    expect(written(spec, at('Akamai Technologies', false, 'contract')))
      .toBe('I have previously worked as a contingent or temporary worker at Akamai Technologies');
    expect(written(spec, at('Akamai Technologies', false, 'internship')))
      .toBe('I have previously worked as an employee at Akamai Technologies');
    for (const plan of planned(spec, at('Akamai Technologies', false, 'part-time'))) {
      expect(plan.write?.origin).toEqual({ provenance: 'rule', ruleId: 'screening.employment-status' });
    }
  });

  it('leaves it to the person where the role’s type is not given and the options tell the kinds apart', () => {
    leftToThem(spec, at('Akamai Technologies', false));
  });

  it('matches a role as the worked-before answer does: the company’s name, its suffix aside', () => {
    expect(written(spec, at('Akamai', false, 'contract'))).toBe('I have never worked for Akamai Technologies');
    expect(written(radio('Have you ever been an employee or contingent worker at Akamai Technologies?'),
      at('Akamai', false, 'contract'))).toBe('No');
  });

  it('chooses by the time alone where the options name no kind', () => {
    const plain = field('Are you a current or former employee of Akamai Technologies?', 'select',
      ['I am a current employee', 'I am a former employee', 'I have never worked at Akamai Technologies']);
    expect(written(plain, at('Akamai Technologies', false))).toBe('I am a former employee');
    expect(written(plain)).toBe('I have never worked at Akamai Technologies');
  });

  it('reads the posting’s company where the question points at it', () => {
    const here = field('Have you ever been an employee or contractor here?', 'select', ['Yes, currently',
      'Yes, previously', 'No, never']);
    expect(written(here)).toBe('No, never');
    expect(written(here, at('Akamai Technologies', true, 'full-time'))).toBe('Yes, currently');
  });

  it('keeps a Yes or No to the worked-before answer', () => {
    const yesNo = radio('Have you ever been an employee or contingent worker at Akamai Technologies?');
    expect(written(yesNo)).toBe('No');
    expect(written(yesNo, at('Akamai Technologies', false, 'contract'))).toBe('Yes');
  });
});

describe('"Type of employment desired?"', () => {
  const spec = field('Type of employment desired?', 'checkbox-group', ['Full-time', 'Part-time']);
  it('is the employment types the profile names, else the person’s', () => {
    expect(classifyByRules(spec)).toMatchObject({ category: 'preferences.employmentType' });
    leftToThem(spec);
    const wants = profileWith((profile) => { profile.preferences.employmentTypes = ['full-time']; });
    for (const plan of planned(spec, wants)) {
      expect(plan.write?.value).toMatchObject({ kind: 'options', cleanLabels: ['Full-time'] });
    }
  });
});

describe('"Is there anything in your background that you believe may affect your ability to successfully obtain and '
  + 'maintain a U.S. Government Public Trust determination?"', () => {
  const spec = field('Is there anything in your background that you believe may affect your ability to successfully '
    + 'obtain and maintain a U.S. Government Public Trust determination?', 'select', YES_NO);
  it('is the clearance concern, never the clearance held', () => {
    expect(classifyByRules(spec)).toMatchObject({ category: 'screening.clearanceConcern' });
    expect(classifyByRules(radio('Is there any reason you could not obtain a security clearance?')))
      .toMatchObject({ category: 'screening.clearanceConcern' });
    expect(classifyByRules(radio('Do you hold an active security clearance?')))
      .toMatchObject({ category: 'workAuth.clearance' });
  });
  it('is the profile’s answer, else the person’s', () => {
    leftToThem(spec);
    expect(written(spec, profileWith((profile) => { profile.screening.clearanceConcern = said(false); }))).toBe('No');
    expect(written(spec, profileWith((profile) => { profile.screening.clearanceConcern = said(true); }))).toBe('Yes');
  });
});

describe('"To confirm eligibility for this position, please indicate whether you are a United States citizen."', () => {
  const spec = radio('To confirm eligibility for this position, please indicate whether you are a United States '
    + 'citizen.');
  it('is the citizenships’ answer, else the person’s', () => {
    leftToThem(spec);
    expect(written(spec, profileWith((profile) => { profile.screening.citizenships = said(['US']); }))).toBe('Yes');
    // 2026-12-17 (§75; TailorIT's CHANGELOG: "a citizen question you leave empty reads Not answered and is left for
    // you on the form"): the golden profile's US entry says nothing of citizenship, so with the citizenships set
    // without the US the question is the person's, where it was No; with no US entry it is still No.
    leftToThem(spec, profileWith((profile) => { profile.screening.citizenships = said(['MX']); }));
    expect(written(spec, profileWith((profile) => {
      profile.screening.citizenships = said(['MX']);
      profile.workAuthorization = [];
    }))).toBe('No');
    // The entry's own No answers it.
    expect(written(spec, profileWith((profile) => { profile.workAuthorization[0]!.citizen = said(false); }))).toBe('No');
  });
});

describe('"What city & state do you currently and permanently reside in?"', () => {
  it('is the current location, typed from the profile', () => {
    for (const label of ['What city & state do you currently and permanently reside in?',
      'Which city do you currently live in?', 'Where do you currently reside?']) {
      const spec = field(label, 'typeahead-remote');
      expect(classifyByRules(spec), label).toMatchObject({ category: 'location.current' });
      for (const plan of planned(spec)) {
        expect(plan.write?.value, label).toMatchObject({ kind: 'query', queries: ['Austin, TX', 'Austin, Texas',
          'Austin'] });
      }
    }
  });
});

describe('"Are you currently authorized to work in the country in which this role is listed?"', () => {
  it('reads the posting’s country as the one it names: the profile’s answer, unflagged', () => {
    const spec = radio('Are you currently authorized to work in the country in which this role is listed?');
    for (const plan of planned(spec)) {
      expect(plan.write?.value).toMatchObject({ kind: 'option', cleanLabel: 'Yes' });
      expect(plan.row).toMatchObject({ status: 'verified', reason: 'ok' });
    }
  });
});

describe('"Do you belong to the LGBTQIA+ community?"', () => {
  const OPTIONS = ['Yes', 'No', "I don't wish to answer"];
  const spec = radio('Do you belong to the LGBTQIA+ community?', OPTIONS);

  it('is the person’s own belonging, never experience with the community', () => {
    expect(classifyByRules(spec)).toMatchObject({ category: 'eeo.lgbtq' });
    expect(classifyByRules(radio('Do you have experience supporting LGBTQ+ youth?'))?.category)
      .not.toBe('eeo.lgbtq');
  });

  it('answers from the orientation, transgender and gender answers', () => {
    const gay = profileWith((profile) => { profile.eeo.sexualOrientation = said({ values: ['gay'] }); });
    expect(written(spec, gay)).toBe('Yes');
    const trans = profileWith((profile) => {
      profile.eeo.sexualOrientation = said({ values: ['heterosexual'] });
      profile.eeo.transgender = said(true);
    });
    expect(written(spec, trans)).toBe('Yes');
    const straight = profileWith((profile) => {
      profile.eeo.sexualOrientation = said({ values: ['heterosexual'] });
      profile.eeo.transgender = said(false);
    });
    expect(written(spec, straight)).toBe('No');
    const declined = profileWith((profile) => { profile.eeo.sexualOrientation = { kind: 'decline' }; });
    expect(written(spec, declined)).toBe("I don't wish to answer");
    // No answer: the decline default, as for any self-identification question.
    expect(written(spec)).toBe("I don't wish to answer");
  });

  it('leaves it to the person where the answers do not settle it', () => {
    const own = profileWith((profile) => {
      profile.eeo.sexualOrientation = said({ values: ['self-describe'], selfDescribed: 'In my own words' });
    });
    leftToThem(spec, own);
  });

  it('reads a list of orientations as the orientation', () => {
    const list = field('LGBTQ+ identity', 'select', ['Gay', 'Lesbian', 'Straight']);
    const gay = profileWith((profile) => { profile.eeo.sexualOrientation = said({ values: ['gay'] }); });
    expect(written(list, gay)).toBe('Gay');
  });
});

describe('an exclusion from a federal health care program, and a reinstatement after one', () => {
  const excluded = field('Are you excluded, debarred or suspended from, or otherwise ineligible to participate in any '
    + 'Federal health care program?', 'select', YES_NO);
  const reinstated = field('Have you been reinstated after any period of exclusion, debarment, suspension or '
    + 'ineligibility?', 'select', ['Yes', 'No', 'N/A']);
  const never = profileWith((profile) => { profile.screening.healthcareExclusion = said(false); });

  it('reads each, never a federal contract’s debarment', () => {
    expect(classifyByRules(excluded)).toMatchObject({ category: 'screening.healthcareExclusion' });
    expect(classifyByRules(radio('Have you ever been excluded from Medicare or Medicaid?')))
      .toMatchObject({ category: 'screening.healthcareExclusion' });
    expect(classifyByRules(reinstated)).toMatchObject({ category: 'screening.exclusionReinstated' });
    expect(classifyByRules(radio('Are you debarred from federal contracts or any federal health care program?'))
      ?.category).not.toBe('screening.healthcareExclusion');
  });

  it('answers the exclusion from the profile, else leaves it to the person', () => {
    leftToThem(excluded);
    expect(written(excluded, never)).toBe('No');
  });

  it('answers the reinstatement N/A, else No, for a person never excluded; else the person’s', () => {
    expect(written(reinstated, never)).toBe('N/A');
    expect(written(field(reinstated.label, 'select', YES_NO), never)).toBe('No');
    leftToThem(reinstated);
    leftToThem(reinstated, profileWith((profile) => { profile.screening.healthcareExclusion = said(true); }));
  });
});

describe('a wording the rules miss is still never TailorIT’s AI’s', () => {
  it('neither answers nor drafts a box about one', () => {
    for (const label of ['Please explain any Medicare sanction or exclusion in your history',
      'If you were reinstated, tell us when', 'Describe anything in your past that could affect a Public Trust',
      'Please describe your time as a contractor at Akamai Technologies, if you were ever one']) {
      planned(field(label, 'textarea'));
    }
  });
});
