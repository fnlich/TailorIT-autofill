import { describe, expect, it } from 'vitest';
import { goldenProfile } from '../../core/plan/plan.testkit';
import { amountText, formatAnswer, phoneCodeOption, presetAnswer } from './format';
import {
  autofillInfoOf, baseProfileData, educationRecord, employmentRecord, internationalPhoneOf, jobSiteEmail, locationText,
  matchKey, nationalPhoneOf, phoneCountryCodeOf, putKey,
} from './structured';

const NAMES: Record<string, string> = { US: 'United States', CA: 'Canada', GB: 'United Kingdom' };
const countryName = (alpha2: string) => NAMES[alpha2] ?? '';

describe("the profile in the reference's shapes", () => {
  const profile = goldenProfile();

  it('writes the phone the three ways the reference asks for it', () => {
    expect(phoneCountryCodeOf(profile, countryName)).toBe('+1 United States');
    expect(nationalPhoneOf(profile)).toBe('5125550147');
    expect(internationalPhoneOf(profile)).toBe('+15125550147');
    expect(locationText(profile, countryName)).toBe('Austin, Texas, United States');
  });

  it("builds the in-page app's autofill information", () => {
    const info = autofillInfoOf(profile, countryName);
    expect(info.personalInfo).toMatchObject({ firstName: 'Alex', lastName: 'Rivera', fullName: 'Alex Rivera',
      email: 'alex.rivera.f7q2@example.com', phone_number: '+1 512 555 0147', country: 'United States',
      linkedin: 'https://www.linkedin.com/in/alex-rivera-f7q2', github_url: 'https://github.com/alexrivera-f7q2' });
    expect(info.phoneCountryCode).toBe('+1 United States');
    expect(info.location).toEqual({ country: 'United States', state: 'Texas', city: 'Austin', county: '',
      postCode: '78701' });
    expect(info.education).toEqual([{ organization: 'The University of Texas at Austin',
      accreditation: { education: 'BS', inferred_degree: 'Computer Science' }, degree: 'BS', major: 'Computer Science',
      gpa: '3.8', dates: { start_date: '2015-08', completion_date: '2019-05', is_current: false } }]);
    expect(info.workExperience[0]).toMatchObject({ organization: 'Quillfeather Labs', job_title: 'Senior Software Engineer',
      dates: { start_date: '2021-06', completion_date: '', is_current: true } });
    expect(info.employmentInfo).toMatchObject({ gender: 'Decline to self-identify', veteran: 'No',
      workAuthorization: 'Yes', sponsorshipStatus: 'No' });
    expect(info.languages).toEqual(['English', 'Spanish']);
    // 2026-12-09: no job site's email given, none: the fillers then type none (engine/README.md).
    expect(info.regenerationEmail).toBe('');
  });

  // 2026-12-09 (password FX1, iCIMS FX4: the engine wrote an empty email into iCIMS's gate).
  it("gives the fillers the job site's email: the Sign-up Information email, else the profile's", () => {
    expect(jobSiteEmail(' signup@example.com ', profile)).toBe('signup@example.com');
    for (const none of [null, undefined, '', '  ']) expect(jobSiteEmail(none, profile)).toBe('alex.rivera.f7q2@example.com');
    const info = autofillInfoOf(profile, countryName, jobSiteEmail('signup@example.com', profile));
    expect(info.regenerationEmail).toBe('signup@example.com');
    expect(JSON.stringify(info)).not.toMatch(/password/i);
  });

  it("builds the records the fillers' findValueInRecord reads", () => {
    expect(educationRecord(profile.education[0]!)).toMatchObject({ School: 'The University of Texas at Austin',
      Degree: 'BS', Discipline: 'Computer Science', 'Field of Study': 'Computer Science', 'Start Date': '2015-08',
      'End Date': '2019-05', 'Start Month': 'August', 'Start Year': '2015', 'End Month': 'May', 'End Year': '2019',
      GPA: '3.8', currentlyStudying: false });
    const current = employmentRecord(profile.experience[0]!);
    expect(current).toMatchObject({ Company: 'Quillfeather Labs', 'Job Title': 'Senior Software Engineer',
      Location: 'Austin, TX', 'Start Date': '2021-06', currentlyWorking: true });
    expect(current).not.toHaveProperty('End Date');
    const data = baseProfileData(profile, countryName);
    expect(data).toMatchObject({ country: 'United States', state: 'Texas', city: 'Austin', zipcode: '78701',
      phoneCountryCode: '+1 United States', skills: ['TypeScript', 'PostgreSQL', 'Kubernetes'] });
    expect(data.Education).toHaveLength(1);
    expect(data.Employment).toHaveLength(2);
    // The reference backend's location: its parts and its postal code (Zoho Recruit's city search names it).
    expect(data.location).toEqual({ city: 'Austin', state: 'Texas', country: 'United States', postCode: '78701',
      postalCode: '78701', zipCode: '78701', text: 'Austin, Texas, United States' });
    expect(data.greenhouseLocation).toBe('Austin, Texas, United States');
  });

  // 2026-12-08 (the owner: "start and end date of each role on work experience is not working now"): the period under
  // the reference backend's own names, which UltiPro's month and year boxes read (ultipro/answer.js
  // getValueForEduExpField: entry.Start, entry.End, entry.isCurrent) and Workday's From and To are copied from.
  it("gives each entry its period as the reference's backend named it", () => {
    expect(educationRecord(profile.education[0]!)).toMatchObject({ Start: '2015-08', End: '2019-05', isCurrent: false });
    const current = employmentRecord(profile.experience[0]!);
    expect(current).toMatchObject({ Start: '2021-06', isCurrent: true });
    expect(current).not.toHaveProperty('End');
    const past = employmentRecord(profile.experience[1]!);
    expect(past.isCurrent).toBe(false);
    expect(past.Start).toMatch(/^\d{4}(-\d{2})?$/);
    expect(past.End).toMatch(/^\d{4}(-\d{2})?$/);
    // Matched whole, as the reference's isMatched reads a label: Start is never read as Start Date.
    expect(matchKey('Start')).not.toBe(matchKey('Start Date'));
  });

  it('never leaves two keys the reference would read as the same label', () => {
    expect(matchKey('  Start Date*: ')).toBe('start date');
    const record: Record<string, unknown> = { 'Start Date': '2015-08', School: 'UT' };
    putKey(record, 'start date', '08/2015');
    putKey(record, 'Degree', '');
    expect(record).toEqual({ School: 'UT', 'start date': '08/2015' });
  });
});

describe("the reference's answer formats", () => {
  const profile = goldenProfile();

  it("answers the phone's country code from the profile, an option of the list when there is one", () => {
    const options = ['+44 United Kingdom', '+1 Canada', '+1 United States', '+1242 Bahamas'];
    expect(presetAnswer({ label: 'Phone Country Code', options }, profile, countryName)).toBe('+1 United States');
    expect(presetAnswer({ label: 'Phone Country Code' }, profile, countryName)).toBe('+1 United States');
    expect(presetAnswer({ label: 'Country', description: 'Select the country calling code for the phone',
      options: ['Canada (+1)', 'United States (+1)', 'Mexico (+52)'] }, profile, countryName)).toBe('United States (+1)');
    expect(phoneCodeOption(['Bahamas +1242', 'Barbados +1246'], '1', 'United States')).toBeNull();
  });

  it('answers the national, ten-digit and international numbers', () => {
    expect(presetAnswer({ label: 'Phone', description: 'Return the 10 national phone digits' }, profile, countryName))
      .toBe('(512) 555-0147');
    expect(presetAnswer({ label: 'Phone', description: 'Return only the national phone number' }, profile, countryName))
      .toBe('5125550147');
    expect(presetAnswer({ label: 'Phone', description: 'Return the full international phone number' }, profile,
      countryName)).toBe('+15125550147');
    expect(presetAnswer({ label: 'Country', description: 'Return the country name shown in the phone country selector' },
      profile, countryName)).toBe('United States');
    expect(presetAnswer({ label: 'Why do you want to work here?' }, profile, countryName)).toBeUndefined();
  });

  it('puts a planned answer in the form its description names', () => {
    expect(formatAnswer({ description: 'Return the date as MM/YYYY' }, '2019-05-01', profile, countryName)).toBe('05/2019');
    expect(formatAnswer({ description: 'Return the date in YYYY-MM format' }, '2019-05-01', profile, countryName))
      .toBe('2019-05');
    expect(formatAnswer({ description: 'Return the date as MM/DD/YYYY' }, '2019-05', profile, countryName))
      .toBe('05/01/2019');
    expect(formatAnswer({ description: 'Return only the year' }, '2019-05', profile, countryName)).toBe('2019');
    expect(formatAnswer({ description: 'Return only the month' }, '2019-05', profile, countryName)).toBe('05');
    expect(formatAnswer({ description: 'Return the GPA as a number' }, '3.8/4.0', profile, countryName)).toBe('3.8');
    expect(formatAnswer({ description: 'Return digits only' }, '$120,000 per year', profile, countryName)).toBe('120000');
    expect(formatAnswer({}, 'As written', profile, countryName)).toBe('As written');
    expect(formatAnswer({ description: 'Return only the year' }, ['a'], profile, countryName)).toEqual(['a']);
  });

  // 2026-12-09 (salary FX5: the AI's "120k" was written 120).
  it("reads an amount's thousands and millions, and a range's first amount", () => {
    const salary = { description: 'Return one non-negative number for the salary amount, without currency, grouping '
      + 'separators, a range, or a time period.' };
    expect(formatAnswer(salary, '120k', profile, countryName)).toBe('120000');
    expect(formatAnswer(salary, '$1.2M', profile, countryName)).toBe('1200000');
    expect(formatAnswer(salary, '120,000-140,000', profile, countryName)).toBe('120000');
    expect(formatAnswer(salary, '$120k to $150k a year', profile, countryName)).toBe('120000');
    expect(formatAnswer(salary, 'USD 95,000', profile, countryName)).toBe('95000');
    expect(formatAnswer(salary, 'Negotiable', profile, countryName)).toBe('Negotiable');
    // Another number box's: its number as written, a negative one too, and a duration's.
    expect(amountText('-5')).toBe('-5');
    expect(formatAnswer({ description: 'Return the notice period as a non-negative whole number of days' }, '30 days',
      profile, countryName)).toBe('30');
    expect(formatAnswer({ description: 'Return an integer using digits only' }, '2 months', profile, countryName))
      .toBe('2');
  });
});
