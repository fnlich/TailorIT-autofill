import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  AUTOFILL_FILE_MIME_TYPES, AutofillProfileSaveSchema, AutofillProfileSchema, AutofillSensitiveSaveSchema,
  AutofillSensitiveSchema, EMPTY_AUTOFILL_PROFILE, EMPTY_AUTOFILL_SENSITIVE, type AutofillProfile,
  type AutofillSensitive,
} from '../../contract/tailorit';
import * as contractProfile from '../../contract/tailorit/profile';
import { AGREEMENT_KINDS, CONTACT_METHODS, EMPLOYMENT_TYPES, NAME_PREFIXES, WEEKDAYS, WORK_SHIFTS } from '../types/profile';
import { goldenWire, NOW, vocab } from '../plan/plan.testkit';
import { attachResume, canonicalizeProfile, placeText, RESUME_MIME_TYPES } from './canonicalize';
import { CANONICALIZE_ISSUE_CODES } from './entities';

const EXAMPLES = new URL('../../contract/tailorit/v1/fixtures/', import.meta.url);
const examples = (schema: string) => readdirSync(new URL(`${schema}/valid/`, EXAMPLES)).map((name) => ({ name,
  value: JSON.parse(readFileSync(new URL(`${schema}/valid/${name}`, EXAMPLES), 'utf8')) as unknown }));
const example = <T>(schema: string, name: string) => examples(schema).find((item) => item.name === name)!.value as T;

const canonical = (profile: AutofillProfile, sensitive: AutofillSensitive | null = null) =>
  canonicalizeProfile(profile, sensitive, vocab, NOW);

describe('the golden profile (fixtures/profiles)', () => {
  const wire = goldenWire();

  it('parses with TailorIT’s schemas, the stricter save schemas included', () => {
    expect(AutofillProfileSchema.safeParse(wire.profile).success).toBe(true);
    expect(AutofillProfileSaveSchema.safeParse(wire.profile).success).toBe(true);
    expect(AutofillSensitiveSchema.safeParse(wire.sensitive).success).toBe(true);
    expect(AutofillSensitiveSaveSchema.safeParse(wire.sensitive).success).toBe(true);
    expect(AutofillProfileSchema.parse(wire.profile)).toEqual(wire.profile);
  });

  it('canonicalizes into the expected entities: UT Austin by name, its CIP code, a bachelor’s BS', () => {
    const { profile, issues, sensitiveState } = canonical(wire.profile, wire.sensitive);
    expect(issues).toEqual([]);
    expect(sensitiveState).toBe('loaded');
    const [school] = profile.education;
    expect(school!.institution).toMatchObject({ canonicalName: 'The University of Texas at Austin',
      ids: { ipeds: '228778' }, source: 'vocab', city: 'Austin', region: 'TX', country: 'US',
      userText: 'The University of Texas at Austin' });
    expect(school!.degree).toMatchObject({ level: 'bachelor', type: 'BS',
      field: { name: 'Computer Science', cip: '11.0701' } });
    expect(school).toMatchObject({ startDate: { y: 2015, m: 8 }, endDate: { y: 2019, m: 5 }, inProgress: false,
      gpa: { value: 3.8, scale: 4 } });
  });

  it('holds the fixed values the trap fixtures rely on', () => {
    const { profile } = canonical(wire.profile, wire.sensitive);
    expect(profile.identity).toEqual({ fullName: 'Alex Rivera', firstName: 'Alex', lastName: 'Rivera',
      nameSplitDerived: false });
    expect(profile.contact).toEqual({ email: 'alex.rivera.f7q2@example.com', phone: { text: '+1 512 555 0147',
      digits: '15125550147', countryCallingCode: '1', country: 'US' } });
    expect(profile.address).toEqual({ line1: '4417 Quillfeather Lane', city: 'Austin',
      region: { code: 'TX', name: 'Texas' }, postalCode: '78701', country: 'US' });
    expect(profile.links).toEqual({ linkedin: 'https://www.linkedin.com/in/alex-rivera-f7q2',
      github: 'https://github.com/alexrivera-f7q2', portfolio: 'https://alexrivera-f7q2.example.com', other: [] });
    expect(profile.experience.map((entry) => [entry.company, entry.title, entry.current, entry.endDate])).toEqual([
      ['Quillfeather Labs', 'Senior Software Engineer', true, undefined],
      ['Marrowgate Systems', 'Software Engineer', false, { y: 2021, m: 5 }]]);
    expect(profile.experience[0]!.location).toEqual({ text: 'Austin, TX', city: 'Austin',
      region: { code: 'TX', name: 'Texas' }, country: 'US' });
    expect(profile.skills).toEqual(['TypeScript', 'PostgreSQL', 'Kubernetes']);
    expect(profile.languages).toEqual([{ code: 'en', name: 'English', proficiency: 'native' },
      { code: 'es', name: 'Spanish', proficiency: 'professional-working' }]);
    expect(profile.referralSource).toEqual({ id: 'linkedin' });
    expect(profile.workAuthorization).toEqual([{ country: 'US', authorized: { kind: 'value', value: true },
      sponsorshipNow: { kind: 'value', value: false }, sponsorshipFuture: { kind: 'value', value: false } }]);
    expect(profile.screening).toEqual({ over18: { kind: 'value', value: true } });
    expect(profile.eeo).toEqual({ gender: { kind: 'decline' }, hispanicLatino: { kind: 'decline' },
      race: { kind: 'decline' }, veteran: { kind: 'value', value: { veteran: false, protected: false } },
      disability: { kind: 'decline' } });
    expect(profile.resume).toBeUndefined();
  });
});

describe('canonicalizeProfile over the contract’s examples (§2.7)', () => {
  it('canonicalizes every valid example, with issues that carry a path and a known code and never a value', () => {
    for (const { name, value } of examples('AutofillProfile')) {
      for (const sensitive of examples('AutofillSensitive')) {
        const result = canonical(value as AutofillProfile, sensitive.value as AutofillSensitive);
        for (const issue of result.issues) {
          expect(Object.keys(issue).sort(), name).toEqual(['code', 'path']);
          expect(CANONICALIZE_ISSUE_CODES, name).toContain(issue.code);
          expect(issue.path, name).toMatch(/^[A-Za-z0-9.[\]]+$/);
        }
      }
    }
  });

  it('reads the golden example’s entities', () => {
    const { profile } = canonical(example<AutofillProfile>('AutofillProfile', 'golden.json'));
    expect(profile.identity).toEqual({ fullName: 'Elena Marisol Ruiz', firstName: 'Elena', middleName: 'Marisol',
      lastName: 'Ruiz', preferredName: 'Lena', nameSplitDerived: false });
    const [ut, tamu] = profile.education;
    expect(ut!.institution.ids).toEqual({ ipeds: '228778', ror: '00hj54h04' });
    expect(ut!.degree).toMatchObject({ level: 'master', type: 'MS', field: { cip: '11.0701' } });
    expect(tamu!.institution).toMatchObject({ source: 'vocab', country: 'US' });
    expect(tamu!.degree).toMatchObject({ level: 'bachelor', type: 'BS' });
    expect(tamu!.minor).toMatchObject({ name: 'Mathematics' });
    expect(tamu!.startDate).toEqual({ y: 2015 });
    expect(profile.address).toMatchObject({ line2: 'Apt 4B', region: { code: 'TX' } });
    expect(profile.links.other).toEqual([{ label: 'Kaggle', url: 'https://www.kaggle.com/elenaruizexample' }]);
    expect(profile.languages.map((language) => [language.code, language.proficiency])).toEqual([['en', 'native'],
      ['es', 'full-professional'], ['pt', undefined]]);
    expect(profile.preferences).toEqual({ startDate: { kind: 'date', date: { y: 2026, m: 12, d: 1 } },
      relocation: { kind: 'value', value: false }, workArrangements: ['remote', 'hybrid'], travelPercent: 10 });
    expect(profile.experience[0]).toMatchObject({ current: true, description: expect.stringContaining('ingestion') });
  });

  it('gives the empty profile no values, and no sensitive answers without the sensitive part', () => {
    const { profile, sensitiveState, issues } = canonical(EMPTY_AUTOFILL_PROFILE);
    expect(sensitiveState).toBe('not-loaded');
    expect(issues).toEqual([]);
    expect(profile).toEqual({
      identity: { fullName: '', firstName: '', lastName: '', nameSplitDerived: false }, contact: { email: '' },
      links: { other: [] }, workAuthorization: [], eeo: {}, screening: {}, education: [], experience: [],
      languages: [], skills: [], preferences: {} });
  });

  it('maps every sensitive answer tri-state: not provided absent, declined a decline, a value a value', () => {
    const wire = example<AutofillProfile>('AutofillProfile', 'golden.json');
    const empty = canonical(wire, EMPTY_AUTOFILL_SENSITIVE).profile;
    expect(empty.eeo).toEqual({});
    expect(empty.screening).toEqual({});
    expect(empty.identity.pronouns).toBeUndefined();
    const declined = canonical(wire, example<AutofillSensitive>('AutofillSensitive', 'all-declined.json')).profile;
    expect(declined.eeo).toEqual({ gender: { kind: 'decline' }, hispanicLatino: { kind: 'decline' },
      race: { kind: 'decline' }, veteran: { kind: 'decline' }, disability: { kind: 'decline' } });
    expect(declined.workAuthorization).toEqual([{ country: 'GB', authorized: { kind: 'decline' },
      sponsorshipNow: { kind: 'decline' }, sponsorshipFuture: { kind: 'decline' }, status: { kind: 'decline' } }]);
    expect(declined.identity.pronouns).toEqual({ kind: 'decline' });
    expect(declined.preferences.expectedSalary).toEqual({ kind: 'decline' });
    const golden = canonical(wire, example<AutofillSensitive>('AutofillSensitive', 'golden.json')).profile;
    expect(golden.eeo).toEqual({ gender: { kind: 'value', value: { identity: 'female' } },
      hispanicLatino: { kind: 'value', value: true }, race: { kind: 'value', value: ['white'] },
      veteran: { kind: 'value', value: { veteran: false, protected: false } }, disability: { kind: 'decline' } });
    expect(golden.workAuthorization[1]).toEqual({ country: 'CA', authorized: { kind: 'value', value: false },
      sponsorshipNow: { kind: 'value', value: true }, sponsorshipFuture: { kind: 'value', value: true } });
    expect(golden.preferences.expectedSalary).toEqual({ kind: 'value', value: { min: 150000, max: 180000,
      currency: 'USD', period: 'year' } });
    const own = canonical(wire, example<AutofillSensitive>('AutofillSensitive', 'self-described.json')).profile;
    expect(own.eeo.gender).toEqual({ kind: 'value', value: { identity: 'self-describe', selfDescribed: 'Genderqueer' } });
    expect(own.eeo.race).toEqual({ kind: 'value', value: ['asian', 'white'] });
    expect(own.eeo.veteran).toEqual({ kind: 'value', value: { veteran: true, protected: true } });
  });

  it('leaves an EEO answer holding an unknown value absent as a whole, never a subset', () => {
    const sensitive = structuredClone(EMPTY_AUTOFILL_SENSITIVE) as AutofillSensitive;
    sensitive.eeo.races = { state: 'value', value: ['white', 'martian' as 'white'] };
    sensitive.eeo.gender = { state: 'value', value: { identity: 'robot' as 'male', selfDescribed: '' } };
    const { profile, issues } = canonical(EMPTY_AUTOFILL_PROFILE, sensitive);
    expect(profile.eeo).toEqual({});
    expect(issues).toEqual([{ path: 'eeo.gender', code: 'eeo-value-unknown' },
      { path: 'eeo.race', code: 'eeo-value-unknown' }]);
  });

  it('reads an end date after today as still in progress, and a notice of no weeks as immediately', () => {
    const wire = structuredClone(goldenWire().profile);
    wire.education[0]!.endDate = '2027-05';
    wire.preferences.noticePeriodWeeks = 0;
    const { profile } = canonical(wire);
    expect(profile.education[0]!.inProgress).toBe(true);
    expect(profile.preferences.startDate).toEqual({ kind: 'immediately' });
    wire.preferences.noticePeriodWeeks = 2;
    expect(canonical(wire).profile.preferences.startDate).toEqual({ kind: 'notice', weeks: 2 });
  });

  it('keeps a referral source and a language the vocabulary does not know as written, with an issue', () => {
    const wire = structuredClone(goldenWire().profile);
    wire.preferences.referralSource = 'My aunt Rosalind';
    wire.languages = [{ language: 'Elvish', proficiency: null }];
    const { profile, issues } = canonical(wire);
    expect(profile.referralSource).toEqual({ id: 'other', otherText: 'My aunt Rosalind' });
    expect(profile.languages).toEqual([{ name: 'Elvish' }]);
    expect([...issues].sort((a, b) => a.path.localeCompare(b.path))).toEqual([
      { path: 'languages[0]', code: 'language-not-in-vocab' }, { path: 'referralSource', code: 'referral-not-in-vocab' }]);
  });
});

// ── s2 profile (snapshot round 2, 2026-11-07): TailorIT's new profile values (decision 16) ──────────────────────────
describe('the values snapshot round 2 added (TailorIT’s example snapshot-round-two.json)', () => {
  const wire = AutofillProfileSchema.parse(example('AutofillProfile', 'snapshot-round-two.json'));
  const answers = AutofillSensitiveSchema.parse(example('AutofillSensitive', 'snapshot-round-two.json'));

  it('maps the phone’s type and extension, X and Telegram, the places, the certifications and the referral’s kind', () => {
    const extended = { ...wire, contact: { ...wire.contact, phone: { ...wire.contact.phone, extension: '42' } } };
    const { profile, issues } = canonical(extended, answers);
    expect(issues).toEqual([]);
    expect(profile.contact.phone).toMatchObject({ extension: '42', type: 'mobile' });
    expect(profile.links).toMatchObject({ x: 'https://x.com/elena_ruiz_example', telegram: 'https://t.me/elena_ruiz_example' });
    expect(profile.preferences.relocationPlaces).toEqual(['Denver, CO', 'Seattle, WA']);
    expect(profile.certifications).toEqual([
      { name: 'Certified Kubernetes Administrator', issuer: 'The Linux Foundation', year: 2024 },
      { name: 'AWS Certified Solutions Architect - Associate' }]);
    expect(profile.referralSource).toEqual({ id: 'linkedin', category: 'social-media' });
  });

  it('maps the new sensitive answers tri-state, each a value here', () => {
    const { profile } = canonical(wire, answers);
    expect(profile.eeo).toMatchObject({
      race: { kind: 'value', value: ['asian', 'white'] },
      raceSubgroups: ['east-asian'],
      veteran: { kind: 'value', value: { veteran: true, protected: false, activeDuty: true } },
      sexualOrientation: { kind: 'value', value: { values: ['bisexual-pansexual', 'self-describe'],
        selfDescribed: 'Fluid' } },
      transgender: { kind: 'decline' },
    });
    expect(profile.eeo.raceSelfDescribed).toBeUndefined();
    expect(profile.screening).toEqual({
      over18: { kind: 'value', value: true },
      criminalRecord: { kind: 'value', value: false },
      restrictiveAgreement: { kind: 'value', value: false },
      governmentService: { kind: 'value', value: { military: true, militaryEndYear: 2019, government: false } },
      relativesAt: { kind: 'value', value: [] },
      essentialFunctions: { kind: 'value', value: true },
      clearance: { kind: 'value', value: { level: 'secret', active: true } },
      citizenships: { kind: 'value', value: ['US', 'MX'] },
    });
  });

  it('gives the name’s suffix its own place, beside the full name that already held it', () => {
    const named = { ...wire, name: { ...wire.name, suffix: ' Jr. ' } };
    expect(canonical(named).profile.identity).toMatchObject({ fullName: 'Elena Marisol Ruiz Jr.', suffix: 'Jr.' });
    expect(canonical(wire).profile.identity.suffix).toBeUndefined();
  });

  it('reads a copy older than them (no such keys) as not given, and the defaults as nothing', () => {
    const older = canonical(goldenWire().profile, goldenWire().sensitive).profile;
    const parsed = canonical(AutofillProfileSchema.parse(goldenWire().profile),
      AutofillSensitiveSchema.parse(goldenWire().sensitive)).profile;
    for (const profile of [older, parsed]) {
      expect(profile.contact.phone).not.toHaveProperty('type');
      expect(profile.contact.phone).not.toHaveProperty('extension');
      expect(profile.links).not.toHaveProperty('x');
      expect(profile.preferences).not.toHaveProperty('relocationPlaces');
      expect(profile).not.toHaveProperty('certifications');
      expect(profile.referralSource).toEqual({ id: 'linkedin' });
      expect(Object.keys(profile.screening)).toEqual(['over18']);
      expect(profile.eeo).not.toHaveProperty('sexualOrientation');
    }
    // Parsed, a veteran answer says it is not on active duty; an older copy says nothing of it.
    expect(older.eeo.veteran).toEqual({ kind: 'value', value: { veteran: false, protected: false } });
    expect(parsed.eeo.veteran).toEqual({ kind: 'value', value: { veteran: false, protected: false, activeDuty: false } });
  });

  it('keeps subgroups only beside Asian, a referral’s kind without its words, a service year only with the service', () => {
    const sensitive = structuredClone(answers);
    sensitive.eeo.races = { state: 'value', value: ['white'] };
    sensitive.legal.governmentService = { state: 'value', value: { military: false, militaryEndYear: 2010,
      government: true, governmentEndYear: null } };
    const kindOnly = { ...wire, preferences: { ...wire.preferences, referralSource: '' } };
    const { profile } = canonical(kindOnly, sensitive);
    expect(profile.eeo.raceSubgroups).toBeUndefined();
    expect(profile.screening.governmentService).toEqual({ kind: 'value', value: { military: false, government: true } });
    expect(profile.referralSource).toEqual({ id: 'other', category: 'social-media' });
  });

  it('leaves an answer outside its closed list absent as a whole, with an issue and never the value', () => {
    const sensitive = structuredClone(answers);
    sensitive.legal.clearance = { state: 'value', value: { level: 'cosmic' as 'secret', active: null, polygraph: null } };
    sensitive.legal.citizenships = { state: 'value', value: ['US', 'QQ'] };
    sensitive.eeo.sexualOrientation = { state: 'value', value: { values: ['gay', 'other' as 'gay'], selfDescribed: '' } };
    const { profile, issues } = canonical(wire, sensitive);
    expect(profile.screening.clearance).toBeUndefined();
    expect(profile.screening.citizenships).toBeUndefined();
    expect(profile.eeo.sexualOrientation).toBeUndefined();
    expect(issues).toEqual(expect.arrayContaining([{ path: 'screening.clearance', code: 'value-unknown' },
      { path: 'screening.citizenships', code: 'value-unknown' },
      { path: 'eeo.sexualOrientation', code: 'eeo-value-unknown' }]));
    expect(JSON.stringify(issues)).not.toMatch(/cosmic|QQ/);
  });
});

describe('the basic information of 2026-12-13 (TailorIT’s example basic-information-every-choice.json)', () => {
  const wire = AutofillProfileSchema.parse(example('AutofillProfile', 'basic-information-every-choice.json'));

  it('maps the name’s new parts, the third line and the county, the second phone and email', () => {
    const { profile, issues } = canonical(wire);
    expect(issues).toEqual([]);
    expect(profile.identity).toMatchObject({ prefix: 'ms', preferredLastName: 'Ruiz-Ortega',
      otherNames: ['Elena Ortega'], pronunciation: 'eh-LEH-nah roo-EES' });
    expect(profile.address).toMatchObject({ line3: 'Building C', county: 'Travis County' });
    // The second phone is read as the main phone is: its calling code, its country from the code.
    expect(profile.contact.altPhone).toEqual({ text: '+1 737 555 0110', digits: '17375550110',
      countryCallingCode: '1', country: 'US' });
    expect(profile.contact.altEmail).toBe('elena.r@example.org');
  });

  it('maps every choice: yes as true, no as false, the lists in their own order, the numbers', () => {
    const { profile } = canonical(wire);
    expect(profile.preferences).toMatchObject({ textMessages: true, whatsappMessages: false, otherJobs: true,
      onCall: false, overtime: true, driversLicense: true, transportation: true, contactMethod: 'email',
      employmentTypes: ['full-time', 'contract-to-hire'], availableDays: ['mon', 'tue', 'wed', 'thu', 'fri'],
      shifts: ['day', 'evening'], hoursPerWeek: 40, officeDays: 3 });
    const reordered = structuredClone(wire);
    reordered.preferences.employmentTypes = ['internship', 'full-time', 'full-time'];
    reordered.preferences.availableDays = ['sun', 'sat'];
    expect(canonical(reordered).profile.preferences).toMatchObject({ employmentTypes: ['full-time', 'internship'],
      availableDays: ['sat', 'sun'] });
  });

  it('keeps no office days (0) as an answer, and none of the defaults', () => {
    const none = structuredClone(wire);
    none.preferences.officeDays = 0;
    expect(canonical(none).profile.preferences.officeDays).toBe(0);
    const { profile } = canonical(AutofillProfileSchema.parse(goldenWire().profile));
    for (const key of ['prefix', 'preferredLastName', 'otherNames', 'pronunciation']) {
      expect(profile.identity).not.toHaveProperty(key);
    }
    expect(profile.address).not.toHaveProperty('line3');
    expect(profile.address).not.toHaveProperty('county');
    expect(profile.contact).toEqual({ email: 'alex.rivera.f7q2@example.com', phone: expect.any(Object) });
    expect(Object.keys(profile.preferences)).toEqual([]);
  });

  it('reads a copy older than them (no such keys) as not given', () => {
    const older = structuredClone(goldenWire().profile) as unknown as Record<string, Record<string, unknown>>;
    for (const key of ['prefix', 'preferredLast', 'otherNames', 'pronunciation']) delete older.name![key];
    const contact = older.contact as { address: Record<string, unknown> } & Record<string, unknown>;
    delete contact.address.line3;
    delete contact.address.county;
    delete contact.altPhone;
    delete contact.altEmail;
    for (const key of ['textMessages', 'whatsappMessages', 'contactMethod', 'otherJobs', 'employmentTypes',
      'availableDays', 'shifts', 'hoursPerWeek', 'onCall', 'overtime', 'officeDays', 'driversLicense',
      'transportation']) delete older.preferences![key];
    const { profile, issues } = canonical(older as unknown as AutofillProfile);
    expect(issues).toEqual([]);
    expect(profile).toEqual(canonical(goldenWire().profile).profile);
  });

  it('leaves a value outside its list out, with an issue and never the value', () => {
    const odd = structuredClone(wire);
    odd.name.prefix = 'sir' as 'mr';
    odd.preferences.contactMethod = 'pigeon' as 'email';
    odd.preferences.textMessages = 'maybe' as 'yes';
    odd.preferences.shifts = ['day', 'graveyard' as 'night'];
    odd.preferences.hoursPerWeek = 90;
    odd.contact.altPhone = '+44 20 7946 0958';
    const { profile, issues } = canonical(odd);
    expect(profile.identity.prefix).toBeUndefined();
    expect(profile.preferences.contactMethod).toBeUndefined();
    expect(profile.preferences.textMessages).toBeUndefined();
    expect(profile.preferences.shifts).toEqual(['day']);
    expect(profile.preferences.hoursPerWeek).toBeUndefined();
    // A number with a code several countries share, beside an address in none of them: no country, as for the main
    // phone, with the issue at the second phone's own path.
    expect(profile.contact.altPhone).toEqual({ text: '+44 20 7946 0958', digits: '442079460958',
      countryCallingCode: '44' });
    expect(issues).toEqual(expect.arrayContaining([{ path: 'identity.prefix', code: 'value-unknown' },
      { path: 'preferences.contactMethod', code: 'value-unknown' },
      { path: 'preferences.textMessages', code: 'value-unknown' },
      { path: 'preferences.shifts', code: 'value-unknown' },
      { path: 'preferences.hoursPerWeek', code: 'value-unknown' },
      { path: 'contact.altPhone.country', code: 'phone-country-mismatch' }]));
    expect(JSON.stringify(issues)).not.toMatch(/sir|pigeon|maybe|graveyard|90/);
  });

  it('keeps the core’s lists equal to the contract’s (the core may import only its types)', () => {
    expect(NAME_PREFIXES).toEqual(contractProfile.NAME_PREFIXES);
    expect(CONTACT_METHODS).toEqual(contractProfile.CONTACT_METHODS);
    expect(EMPLOYMENT_TYPES).toEqual(contractProfile.EMPLOYMENT_TYPES);
    expect(WEEKDAYS).toEqual(contractProfile.WEEKDAYS);
    expect(WORK_SHIFTS).toEqual(contractProfile.WORK_SHIFTS);
    expect(AGREEMENT_KINDS).toEqual(contractProfile.AGREEMENT_KINDS);
  });

  // 2026-12-16 (§62): the checks and agreements the person answered, and none they left.
  it('maps the checks and agreements answered, and leaves out those not', () => {
    const wire = goldenWire();
    expect(canonical(wire.profile).profile.preferences.agreements).toBeUndefined();
    const answered = { ...wire.profile, preferences: { ...wire.profile.preferences,
      agreements: { ...wire.profile.preferences.agreements, drugTest: 'yes' as const, polygraph: 'no' as const } } };
    expect(canonical(answered).profile.preferences.agreements).toEqual({ drugTest: true, polygraph: false });
  });
});

// 2026-12-15 (the owner: "When each roles on work experience ask for address, city, state, They should be fetched from
// profile info"; on COCC's "Have you previously applied for employment by COCC?": "If needed, you can add some field to
// profile info"): a role's street address, and how "Have you applied to us before?" is answered.
describe('a role’s address and the answer to applying before (2026-12-15)', () => {
  it('maps each role’s address, tidied, and leaves a blank one out', () => {
    const wire = structuredClone(goldenWire().profile);
    wire.experience[0]!.address = '  6830 Coal Creek Pkwy SE\n Suite 200 ';
    wire.experience[1]!.address = '   ';
    const { profile, issues } = canonical(wire);
    expect(issues).toEqual([]);
    expect(profile.experience[0]!.address).toBe('6830 Coal Creek Pkwy SE Suite 200');
    expect(profile.experience[1]).not.toHaveProperty('address');
  });

  it('maps "Answer No" and "Leave it for me", and nothing for not set or a value outside the two', () => {
    const answered = (previouslyApplied: unknown) => {
      const wire = structuredClone(goldenWire().profile);
      wire.preferences.previouslyApplied = previouslyApplied as 'no';
      return canonical(wire).profile.preferences;
    };
    expect(answered('no').previouslyApplied).toBe('no');
    expect(answered('leave').previouslyApplied).toBe('leave');
    expect(answered(null)).not.toHaveProperty('previouslyApplied');
    expect(answered('yes')).not.toHaveProperty('previouslyApplied');
  });

  it('reads a copy older than them (no such keys) as not given, and the defaults as nothing', () => {
    const older = structuredClone(goldenWire().profile) as unknown as {
      experience: Array<Record<string, unknown>>; preferences: Record<string, unknown> };
    for (const entry of older.experience) delete entry.address;
    delete older.preferences.previouslyApplied;
    const { profile, issues } = canonical(older as unknown as AutofillProfile);
    expect(issues).toEqual([]);
    const golden = canonical(goldenWire().profile).profile;
    expect(profile).toEqual(golden);
    expect(golden.experience.some((entry) => 'address' in entry)).toBe(false);
    expect(golden.preferences).not.toHaveProperty('previouslyApplied');
  });
});

// 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
// profiles. They will be fetched from resume."): a role's editor id, by which the run's resume's role is matched.
describe('a role’s editor id (2026-12-15)', () => {
  it('carries the random id the editor made, and no other kind', () => {
    const wire = structuredClone(goldenWire().profile);
    wire.experience[0]!.id = 'e-1a2b3c4d';
    wire.experience[1]!.id = 'experience-1';
    const { profile, issues } = canonical(wire);
    expect(issues).toEqual([]);
    expect(profile.experience[0]!.id).toBe('e-1a2b3c4d');
    expect(profile.experience[1]).not.toHaveProperty('id');
    for (const id of ['e-1A2B3C4D', 'e-1a2b3c4', '0f8fad5bd9cb469fa16570867728950e', 'exp-quillfeather']) {
      wire.experience[0]!.id = id;
      expect(canonical(wire).profile.experience[0], id).not.toHaveProperty('id');
    }
  });
});

describe('the phone’s calling code and country', () => {
  /** The golden wire with this phone number, phone country and address country. */
  const withPhone = (number: string, country: string | null, addressCountry: string | null) => {
    const wire = structuredClone(goldenWire().profile);
    wire.contact.phone = { ...wire.contact.phone, number, country };
    wire.contact.address = { ...wire.contact.address, country: addressCountry };
    return canonical(wire);
  };

  // CORE-18 (Phase 2 review): a strict E.164 number ("+15125550147") got no calling code, so the code was written
  // twice beside a code select and the field's pattern went unused.
  it('reads the calling code of a number written with or without spaces', () => {
    for (const number of ['+15125550147', '+1 512 555 0147', '+1-512-555-0147', '+1 (512) 555-0147']) {
      expect(withPhone(number, 'US', 'US').profile.contact.phone, number).toMatchObject({ countryCallingCode: '1',
        digits: '15125550147', country: 'US' });
    }
    expect(withPhone('+442079460958', null, 'GB').profile.contact.phone).toMatchObject({ countryCallingCode: '44',
      country: 'GB' });
    expect(withPhone('+353 1 234 5678', null, null).profile.contact.phone).toMatchObject({ countryCallingCode: '353',
      country: 'IE' });
    expect(withPhone('512-555-0147', null, 'US').profile.contact.phone?.countryCallingCode).toBeUndefined();
    expect(withPhone('+999 123 456', null, null).profile.contact.phone?.countryCallingCode).toBeUndefined();
  });

  // CORE-7 (Phase 2 review): the phone's country fell back to the address's despite a calling code, so "+1 512 ..."
  // with an address in Britain chose the United Kingdom (+44).
  it('takes the phone’s country from its calling code, the address only without one, and none on a mismatch', () => {
    const british = withPhone('+1 512 555 0147', null, 'GB');
    expect(british.profile.contact.phone?.country).toBeUndefined();
    expect(british.profile.contact.phone?.countryCallingCode).toBe('1');
    expect(british.issues).toContainEqual({ path: 'contact.phone.country', code: 'phone-country-mismatch' });
    expect(withPhone('+1 512 555 0147', 'GB', 'US').profile.contact.phone?.country).toBeUndefined();
    // A code several countries share takes the one the address or the phone names.
    expect(withPhone('+1 416 555 0147', null, 'CA').profile.contact.phone?.country).toBe('CA');
    expect(withPhone('+1 512 555 0147', 'CA', 'US').profile.contact.phone?.country).toBe('CA');
    // A code of one country is that country's; a shared one with nothing to choose by is none.
    expect(withPhone('+33 1 23 45 67 89', null, null).profile.contact.phone?.country).toBe('FR');
    expect(withPhone('+1 512 555 0147', null, null).profile.contact.phone?.country).toBeUndefined();
    // With no calling code the phone's own country, else the address's.
    expect(withPhone('020 7946 0958', null, 'GB').profile.contact.phone?.country).toBe('GB');
    expect(withPhone('020 7946 0958', 'IE', 'GB').profile.contact.phone?.country).toBe('IE');
    expect(withPhone('+1 512 555 0147', 'US', 'US').issues).toEqual([]);
  });
});

describe('placeText', () => {
  it('writes "City, ST" in North America and "City, Region, Country" elsewhere', () => {
    expect(placeText({ city: 'Austin', region: { code: 'TX', name: 'Texas' }, country: 'US' }, vocab)).toBe('Austin, TX');
    expect(placeText({ city: 'Lyon', region: { name: 'Rhône' }, country: 'FR' }, vocab)).toBe('Lyon, Rhône, France');
    expect(placeText({}, vocab)).toBe('');
  });
});

describe('attachResume', () => {
  const { profile } = canonical(goldenWire().profile);

  it('gives the profile the lookup’s suggested resume, and takes it away for none', () => {
    const withResume = attachResume(profile, { id: 'r1', fileName: 'Alex.pdf', fileKind: 'pdf' }, 1234);
    expect(withResume.resume).toEqual({ id: 'r1', fileName: 'Alex.pdf', mime: 'application/pdf', sizeBytes: 1234 });
    expect(attachResume(withResume, null).resume).toBeUndefined();
  });

  it('knows the contract’s MIME type of every file kind', () => {
    expect(RESUME_MIME_TYPES).toEqual(AUTOFILL_FILE_MIME_TYPES);
  });
});
