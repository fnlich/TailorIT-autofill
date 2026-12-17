/**
 * 2026-12-17 (docs/SPEC-AMENDMENTS.md §66, the owner, with eighteen screenshots of application questions: "Location
 * means not address1. It should be answered with city, and state(e.g. New York, NY) ... They should be answered without
 * AI. AI will be used for only matching"): each screenshot's question is read by a rule and answered from the profile,
 * or left for the person where the profile holds no answer, in either AI setting: never a classification, an answer or
 * a draft asked of TailorIT's AI. The golden profile's made-up address stands in for the person's own.
 */
import { describe, expect, it } from 'vitest';
import type { FieldKind } from '../enums';
import { classifyByRules } from '../resolver/classifyRules';
import { agreementKindsIn } from '../resolver/labelRules';
import { normalizeLabel } from '../text/normalize';
import type { FieldSpec } from '../types/field';
import type { Profile } from '../types/profile';
import { DEFAULT_SETTINGS } from '../types/settings';
import { fieldOf, goldenProfile, planOf, settingsWith, specOf, type SpecExtra } from './plan.testkit';

const YES_NO = ['Yes', 'No'];
const SELECT_YES_NO = ['Select One', 'Yes', 'No'];
const PROFILE_ONLY = settingsWith({ modes: { ...DEFAULT_SETTINGS.modes, ai: 'profile' } });
const POSTING = { company: 'Acme', title: 'Software Engineer' };
const STREET = '4417 Quillfeather Lane';

const field = (label: string, kind: FieldKind, options?: readonly string[], extra: SpecExtra = {}) =>
  specOf(label, kind, { ...(options ? { optionLabels: options } : {}), required: true, ...extra });

/** The golden profile with `edit` made to a copy. */
function profileWith(edit: (profile: Profile) => void): Profile {
  const profile = structuredClone(goldenProfile());
  edit(profile);
  return profile;
}

/** Plans `spec` under both AI settings: its plan, and that TailorIT's AI was asked nothing. */
function planned(spec: FieldSpec, profile: Profile = goldenProfile()) {
  return [DEFAULT_SETTINGS, PROFILE_ONLY].map((settings) => {
    const out = planOf([spec], { profile, settings, posting: POSTING });
    const asked = { classify: out.ask?.classify ?? [], answers: out.ask?.answers ?? [], drafts: out.ask?.drafts ?? [],
      tiebreaks: out.ask?.tiebreaks ?? [] };
    expect(asked, `${spec.label} (${settings.modes.ai})`).toEqual({ classify: [], answers: [], drafts: [], tiebreaks: [] });
    return fieldOf(out, spec);
  });
}

/** What the plan writes, the same under both settings: an option's label, a text, or the kind of a write that has
 *  neither ('check'); undefined for none. */
function written(spec: FieldSpec, profile?: Profile): string | string[] | undefined {
  const shown = planned(spec, profile).map((plan) => {
    const value = plan.write?.value as { kind: string; cleanLabel?: string; text?: string; cleanLabels?: string[] }
      | undefined;
    return value === undefined ? undefined : value.cleanLabel ?? value.cleanLabels ?? value.text ?? value.kind;
  });
  expect(shown[0], spec.label).toEqual(shown[1]);
  return shown[0];
}

/** The category the plan read `spec` as, the same under both settings. */
function readAs(spec: FieldSpec, profile?: Profile): string {
  const [all, own] = planned(spec, profile);
  expect(all!.row.category, spec.label).toBe(own!.row.category);
  return all!.row.category;
}

/** The field is the person's: nothing written, flagged for them, and TailorIT's AI asked nothing. */
function leftToThem(spec: FieldSpec, profile?: Profile): void {
  for (const plan of planned(spec, profile)) {
    expect(plan.write, spec.label).toBeUndefined();
    expect(plan.row.status, spec.label).toBe('flagged');
  }
}

describe('where the person lives', () => {
  it('writes a Location box the city and the state, never the street, whatever its autocomplete says', () => {
    for (const autocomplete of [[], ['address-line1'], ['street-address']]) {
      const location = field('Location', 'text', undefined, { autocomplete });
      expect(readAs(location), autocomplete.join()).toBe('location.current');
      expect(written(location), autocomplete.join()).toBe('Austin, TX');
    }
    // A box its words call the street still takes the street.
    expect(written(field('Street Address', 'text', undefined, { autocomplete: ['address-line1'] }))).toBe(STREET);
  });

  it('writes a mailing address whole, and leaves its continuation to the address rules it had', () => {
    expect(written(field('What is your mailing address?', 'text')))
      .toBe(`${STREET}, Austin, TX 78701, United States`);
    expect(classifyByRules(field('Mailing Address (continued)', 'text'))).toBeNull();
  });

  it('writes the state and the country asked together, and keeps "Country or Region" the country', () => {
    for (const label of ['Which country, and which state or province if applicable, do you live in?',
      'Country and State of Residence']) {
      expect(written(field(label, 'text')), label).toBe('Texas, United States');
    }
    leftToThem(field('Which country, and which state or province if applicable, do you live in?', 'text'),
      profileWith((profile) => { delete profile.address!.country; }));
    const country = field('Country or Region', 'combobox', ['Canada', 'Mexico', 'United States']);
    expect(readAs(country)).toBe('address.country');
    expect(written(country)).toBe('United States');
  });

  it('answers whether the primary residence is in a named country, never an area within one', () => {
    const home = field('Is your primary residence in the United States?', 'radio', YES_NO);
    expect(readAs(home)).toBe('location.inCountry');
    expect(written(home)).toBe('Yes');
    expect(written(home, profileWith((profile) => {
      profile.address = { city: 'Toronto', region: { code: 'ON', name: 'Ontario' }, country: 'CA' };
    }))).toBe('No');
    expect(classifyByRules(field('Is your primary residence in the Chicago metropolitan area?', 'radio', YES_NO))
      ?.category).not.toBe('location.inCountry');
  });

  // 2026-12-17 (the owner: "why is it not answered? I've already checked all AI on settings"): read before as the
  // relocation preference alone, left while that is unset.
  it('answers living in one of the listed states, or a move to one, from the address and then the relocation', () => {
    const states = 'Do you currently reside or are open to relocating in one of the following states: Arizona, '
      + 'California, Colorado, Florida, Georgia, Illinois, Kansas, Massachusetts, Michigan, Minnesota, Nevada, New '
      + 'Jersey, New York, North Carolina, Rhode Island, Ohio, Oregon, Pennsylvania, Tennessee, Texas, Utah, '
      + 'Washington, or Wisconsin?';
    const listed = field(states, 'select', ['Select...', 'Yes', 'No']);
    expect(readAs(listed)).toBe('location.inListedRegion');
    // The made-up address is in Texas, which the question lists.
    expect(written(listed)).toBe('Yes');
    const elsewhere = (relocation?: boolean) => profileWith((profile) => {
      profile.address = { ...profile.address!, city: 'Richmond', region: { code: 'VA', name: 'Virginia' } };
      if (relocation === undefined) delete profile.preferences.relocation;
      else profile.preferences.relocation = { kind: 'value', value: relocation };
    });
    expect(written(listed, elsewhere(true))).toBe('Yes');
    expect(written(listed, elsewhere(false))).toBe('No');
    for (const label of ['Do you live in or are you willing to move to one of the following states: Ohio, Texas, or '
      + 'Utah?', 'Are you located in, or willing to relocate to, one of the following states: Ohio, Texas, or Utah?']) {
      expect(written(field(label, 'radio', YES_NO)), label).toBe('Yes');
    }
    // A move alone stays the relocation preference's, and travel its own.
    expect(classifyByRules(field('Are you willing to relocate?', 'radio', YES_NO))?.category)
      .toBe('preferences.relocation');
    expect(classifyByRules(field('Are you willing to travel to the following states: Ohio, Texas, or Utah?', 'radio',
      YES_NO))?.category).not.toBe('location.inListedRegion');
  });

  it('chooses the state of residence asked for working from home', () => {
    expect(written(field('Where do you plan to reside while working from home? This should be your state of primary '
      + 'residence.', 'combobox', ['AL', 'AK', 'AZ', 'CA', 'TX', 'WA']))).toBe('TX');
  });

  // The owner's next screenshot ("This also should be answered"), read before as the work arrangement.
  it('chooses the state the person will be located in while employed: the one they live in', () => {
    const located = 'Please list the state that you plan to be physically located in while employed with our company? '
      + 'For employment at Acme, it is required to be located within the United States; even for remote based roles.';
    expect(readAs(field(located, 'select', ['Select...', 'Alabama', 'California', 'Texas']))).toBe('address.region');
    expect(written(field(located, 'select', ['Select...', 'Alabama', 'California', 'Texas']))).toBe('Texas');
    expect(written(field(located, 'select', ['Select...', 'AL', 'CA', 'TX']))).toBe('TX');
    expect(written(field('Which state will you be physically located in while working for us?', 'text'))).toBe('TX');
  });
});

describe('work authorization', () => {
  const STATUSES = 'This role requires US Citizenship or a Permanent Resident (Green Card) status. Do you currently '
    + 'hold either of these statuses?';
  const OPTIONS = ['YES, I am a US Citizen or hold a current Green Card',
    'NO, I do not currently hold one of these statuses'];
  const withStatus = (status: 'citizen' | 'permanent-resident' | 'work-visa') => profileWith((profile) => {
    profile.workAuthorization[0]!.status = { kind: 'value', value: status };
  });

  it('answers "either of these statuses" from the sentence that names them', () => {
    expect(written(field(STATUSES, 'radio', OPTIONS), withStatus('citizen'))).toBe(OPTIONS[0]);
    expect(written(field(STATUSES, 'radio', OPTIONS), withStatus('permanent-resident'))).toBe(OPTIONS[0]);
    expect(written(field(STATUSES, 'radio', OPTIONS), withStatus('work-visa'))).toBe(OPTIONS[1]);
    leftToThem(field(STATUSES, 'radio', OPTIONS));
  });

  // The owner's next screenshot ("This also should be answered").
  it('answers a status joined to the right held without sponsorship from both', () => {
    const joined = 'As a government contractor, our positions require either US citizenship OR legal residence within '
      + 'the US (Green card Holder). Are you either a US Citizen OR a Legal resident/Green card Holder, and able to work '
      + 'in the US without sponsorship?';
    const options = ['-- Make a Selection --', 'Yes', 'No'];
    expect(readAs(field(joined, 'select', options), withStatus('citizen'))).toBe('workAuth.authorized');
    expect(written(field(joined, 'select', options), withStatus('citizen'))).toBe('Yes');
    expect(written(field(joined, 'select', options), withStatus('permanent-resident'))).toBe('Yes');
    expect(written(field(joined, 'select', options), withStatus('work-visa'))).toBe('No');
    leftToThem(field(joined, 'select', options));
    // One status named: a permanent resident is no citizen. A resident of a place is no status.
    expect(written(field('Are you a US Citizen and able to work in the US without sponsorship?', 'radio', YES_NO),
      withStatus('permanent-resident'))).toBe('No');
    leftToThem(field('Are you a resident of Texas and authorized to work in the US?', 'radio', YES_NO),
      withStatus('citizen'));
  });

  it('answers whether proof of eligibility can be provided, and the minors-only list from the age', () => {
    expect(written(field('If hired, can you provide proof of eligibility?', 'select', ['Select', 'Yes', 'No'])))
      .toBe('Yes');
    const minors = field('If you are under 18 years of age, can you provide required proof of your eligibility to work?',
      'select', ['Select One', 'N/A, I am 18 years of age or older',
        'I am under 18 years of age and can provide required proof of eligibility to work',
        'I am under 18 years of age and cannot provide required proof of eligibility to work']);
    expect(readAs(minors)).toBe('screening.over18');
    expect(written(minors)).toBe('N/A, I am 18 years of age or older');
    leftToThem(minors, profileWith((profile) => {
      profile.screening.over18 = { kind: 'value', value: false };
      delete profile.screening.birthDate;
    }));
  });

  // 2026-12-17 (the owner: "Why is not it answered?", with a screenshot of the list, left blank).
  it('chooses a status from a list its sponsorship option makes a basis set, for the country its options name', () => {
    const status = (options: readonly string[], kind: FieldKind = 'combobox') =>
      field('What is your current Work Authorization Status?', kind, options);
    const LIST = ['US Citizen', 'Green Card', 'Sponsorship Needed'];
    expect(readAs(status(LIST))).toBe('workAuth.status');
    expect(written(status(LIST), withStatus('citizen'))).toBe('US Citizen');
    expect(written(status(['Select', ...LIST], 'select'), withStatus('citizen'))).toBe('US Citizen');
    expect(written(status(LIST), withStatus('permanent-resident'))).toBe('Green Card');
    expect(written(status(LIST), profileWith((profile) => {
      profile.workAuthorization[0]!.status = { kind: 'value', value: 'work-visa' };
      profile.workAuthorization[0]!.sponsorshipNow = { kind: 'value', value: true };
    }))).toBe('Sponsorship Needed');
    // A citizenship stands for a status none is set for; a right held with no status is neither status.
    expect(written(status(LIST), profileWith((profile) => {
      profile.screening.citizenships = { kind: 'value', value: ['US'] };
    }))).toBe('US Citizen');
    leftToThem(status(LIST));
    // Options that name no country: a status is still never written for the posting's country.
    leftToThem(status(['Citizen', 'Green Card', 'Sponsorship Needed']), withStatus('citizen'));
  });
});

describe('screening answers the profile holds', () => {
  const NON_COMPETE = 'Have you signed any non-competition or non-solicitation agreement with any other employer that '
    + 'might restrict you from working for this company (you may be required to furnish a copy of the agreement)? If '
    + 'yes, please explain.';
  const notBound = profileWith((profile) => {
    profile.screening.restrictiveAgreement = { kind: 'value', value: false };
  });

  it('types the non-compete answer into a box of prose, flagged as it asks for an explanation', () => {
    const [all, own] = planned(field(NON_COMPETE, 'textarea'), notBound);
    for (const plan of [all, own]) {
      expect(plan!.row.category).toBe('screening.restrictiveAgreement');
      expect((plan!.write?.value as { text?: string } | undefined)?.text).toBe('No');
      expect(plan!.row.status).toBe('flagged');
    }
    leftToThem(field(NON_COMPETE, 'textarea'));
    expect(written(field('Are you currently restricted from working with any employer due to a non-compete or '
      + 'non-solicitation agreement', 'select', ['-- Make a Selection --', 'Yes', 'No']), notBound)).toBe('No');
  });

  it('answers an exclusion by the Office of the Inspector General from the health care exclusion', () => {
    const oig = field('Have you ever been sanctioned or excluded by the Office of the Inspector General for fraud, abuse '
      + 'or any other reason?', 'select', SELECT_YES_NO);
    expect(readAs(oig)).toBe('screening.healthcareExclusion');
    expect(written(oig, profileWith((profile) => {
      profile.screening.healthcareExclusion = { kind: 'value', value: false };
    }))).toBe('No');
    leftToThem(oig);
  });

  it('answers a license or certification from the certifications, and leaves it when none is stored', () => {
    const held = field('Do you currently hold, or have you ever held, a professional license or certification?',
      'select', SELECT_YES_NO);
    expect(readAs(held)).toBe('skills.certifications');
    expect(written(held, profileWith((profile) => {
      profile.certifications = [{ name: 'AWS Certified Solutions Architect' }];
    }))).toBe('Yes');
    leftToThem(held, profileWith((profile) => { profile.certifications = []; }));
    leftToThem(field('Do you hold any industry related certifications?', 'select', SELECT_YES_NO),
      profileWith((profile) => { profile.certifications = []; }));
    // A driver's license is no professional license.
    expect(classifyByRules(field("Do you have a driver's license or certification?", 'select', SELECT_YES_NO))?.category)
      .not.toBe('skills.certifications');
  });

  it('answers a diploma asked with its equivalent, and writes how the person heard of the job', () => {
    expect(written(field('Do you have a High School Diploma or GED equivalent?', 'select',
      ['-- Make a Selection --', 'Yes', 'No']))).toBe('Yes');
    const heard = field('Please let us know how you found out about this job opportunity (e.g., company website, job '
      + 'board, referral, social media, etc.', 'text');
    expect(readAs(heard)).toBe('referral.source');
    expect(written(heard)).toBe('LinkedIn');
    // A website asked for alone is still the person's.
    expect(readAs(field('Website', 'text'))).toBe('links.website');
  });
});

describe('self-identification', () => {
  it('chooses "not a protected veteran" from a numbered list and a plain one', () => {
    expect(written(field('Veteran Status', 'select', ['Select One', '1 - Disabled Veteran',
      '2 - Recently Separated Veteran', '3 - Active Duty Wartime or Campaign Badge Veteran',
      '4 - Armed Forces Service Medal Veteran', '5 - I choose not to self-identify',
      '6 - Not a Protected Veteran (I do not believe these categories apply to me)'])))
      .toBe('6 - Not a Protected Veteran (I do not believe these categories apply to me)');
    expect(written(field('Veteran Status', 'select', ['Select One', 'Disabled Veteran', 'Recently Separated Veteran',
      'I choose not to self-identify', 'Not a Protected Veteran (I do not believe these categories apply to me)'])))
      .toBe('Not a Protected Veteran (I do not believe these categories apply to me)');
  });

  it('answers "Do you identify as being of Hispanic or Latino Origin?" from the profile', () => {
    const hispanic = field('Do you identify as being of Hispanic or Latino Origin?', 'select', SELECT_YES_NO);
    expect(readAs(hispanic)).toBe('eeo.hispanicLatino');
    expect(written(hispanic, profileWith((profile) => {
      profile.eeo.hispanicLatino = { kind: 'value', value: false };
    }))).toBe('No');
    // Declined, with no option to decline: the person's.
    leftToThem(hispanic);
  });
});

describe('checks, agreements and acknowledgements', () => {
  const DIDIT = 'Have you read the Candidate Identity Verification and Interview Notice, and do you consent to identity '
    + 'verification through Didit before your screening interview, including the collection of your ID image, a live '
    + 'selfie, and the facial data created from them? Screening interviews take place by video on Microsoft Teams with '
    + 'an AI notetaker.';
  const agreeing = (agreements: Profile['preferences']['agreements']) => profileWith((profile) => {
    profile.preferences.agreements = agreements;
  });

  it('answers the identity verification and its interview notice from the two agreements it names', () => {
    const didit = field(DIDIT, 'radio', YES_NO);
    expect(readAs(didit)).toBe('consent.agreement');
    expect(agreementKindsIn(normalizeLabel(DIDIT))).toEqual(['aiInterview', 'identityVerification']);
    expect(written(didit, agreeing({ identityVerification: true, aiInterview: true }))).toBe('Yes');
    expect(written(didit, agreeing({ identityVerification: false, aiInterview: true }))).toBe('No');
    // One of them not said: the person's.
    leftToThem(didit, agreeing({ identityVerification: true }));
    leftToThem(didit);
  });

  it('never reads Form I-9 as an identity verification, nor a notice read and signed as a consent', () => {
    expect(agreementKindsIn(normalizeLabel('Upon hire you must complete Form I-9 to verify your identity and employment '
      + 'eligibility. Do you acknowledge?'))).toEqual([]);
    expect(classifyByRules(field('Have you read and signed the NDA?', 'radio', YES_NO))?.category)
      .not.toBe('consent.agreement');
  });

  it('answers a background check from its agreement, and ticks the IRCA acknowledgement', () => {
    const background = field('Are you willing to undergo a background check, in accordance with local law/regulations?',
      'radio', YES_NO);
    expect(written(background, agreeing({ backgroundCheck: true }))).toBe('Yes');
    leftToThem(background);
    expect(written(field('Yes Pursuant to the Immigration Reform and Control Act of 1986, all applicants who are offered '
      + 'employment must produce documents establishing their identity and authorization for employment in the United '
      + 'States. Please acknowledge by selecting "Yes" in the box below.', 'checkbox'))).toBe('check');
  });
});

// 2026-12-17 (the owner: "Why is not it answered? Fix it", with a screenshot of the question, left blank).
describe('experience doing something', () => {
  const MENTORING = field('Do you have experience mentoring other and helping with onboarding?', 'radio', YES_NO);
  const described = (description: string) => profileWith((profile) => {
    profile.experience[0]!.description = description;
  });

  it('answers Yes where the resume names each thing done in a form of its verb, without TailorIT\'s AI', () => {
    expect(classifyByRules(MENTORING)?.category).toBe('skills.experienceWith');
    expect(written(MENTORING, described('Mentored two junior engineers and ran onboarding for new hires.')))
      .toBe('Yes');
    expect(written(MENTORING, profileWith((profile) => {
      profile.skills = ['Mentorship', 'Onboarding'];
    }))).toBe('Yes');
    expect(written(field('Do you have experience managing budgets?', 'radio', YES_NO),
      described('Managed a 2M budget for the platform.'))).toBe('Yes');
    // The golden resume's "Leads the Quillfeather ledger platform team.".
    expect(written(field('Do you have experience leading a team?', 'radio', YES_NO))).toBe('Yes');
  });

  it('leaves what the resume does not name to TailorIT\'s AI to answer, never to read', () => {
    // Mentoring named, onboarding not: a skill the resume does not name is the AI's to answer (the owner's choice,
    // §65).
    for (const settings of [DEFAULT_SETTINGS, PROFILE_ONLY]) {
      const out = planOf([MENTORING], { profile: described('Mentored two junior engineers.'), settings,
        posting: POSTING });
      expect(out.ask?.classify ?? []).toEqual([]);
      expect(out.ask?.answers ?? []).toHaveLength(1);
      expect(fieldOf(out, MENTORING).write).toBeUndefined();
    }
    // A light verb, and a customer's work, are read as before (EXPERIENCE_WITH_NOT).
    for (const label of ['Do you have experience working remotely?', 'Do you have experience helping customers?']) {
      expect(classifyByRules(field(label, 'radio', YES_NO))?.category).not.toBe('skills.experienceWith');
    }
  });
});
