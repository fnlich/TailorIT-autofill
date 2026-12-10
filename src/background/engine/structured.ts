/*
 * The person's TailorIT profile (the canonical Profile the worker holds) in the shapes the reference's site fillers read
 * (engine/README.md): the autofill information its in-page app fetched (getAutofillInfo: personalInfo, location,
 * phoneCountryCode, education, workExperience, employmentInfo; the field names of the reference's store/autofill-diff.js),
 * and the base of the `profile_data` its backend answered with each fill (Education and Employment records, skills,
 * country, state, location, zipcode, phoneCountryCode: contents/methods/answer.js initUserData and the sites' readers).
 * Pure: the worker reads the profile, these functions only reshape it.
 */
import type { EducationEntry, ExperienceEntry, Profile, YearMonth } from '../../core/types/profile';

/** A country's English name from its ISO 3166-1 alpha-2 code ('' when unknown). */
export type CountryName = (alpha2: string) => string;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October',
  'November', 'December'];

const pad = (value: number) => String(value).padStart(2, '0');

/** A year and month as the reference's records hold dates: `YYYY-MM` (its parseDateParts), `YYYY` without a month. */
export function dateText(date: YearMonth | undefined): string {
  if (date === undefined) return '';
  return date.m === undefined ? String(date.y) : `${date.y}-${pad(date.m)}`;
}

/** `+<code> <English country name>`, the reference's phone country code answer (core/phone-country-code/answer.js
 *  PHONE_COUNTRY_CODE_DESCRIPTION: "+1 United States"); '' when the profile names no calling code. */
export function phoneCountryCodeOf(profile: Profile, countryName: CountryName): string {
  const phone = profile.contact.phone;
  if (phone === undefined) return '';
  const code = phone.countryCallingCode?.replace(/^\+/, '') ?? '';
  const country = phone.country ?? profile.address?.country ?? '';
  const name = country === '' ? '' : countryName(country);
  if (code === '') return '';
  return name === '' ? `+${code}` : `+${code} ${name}`;
}

/** The national number (no calling code, no plus sign): the reference's LOCAL_PHONE_DESCRIPTION. */
export function nationalPhoneOf(profile: Profile): string {
  const phone = profile.contact.phone;
  if (phone === undefined) return '';
  const code = phone.countryCallingCode?.replace(/^\+/, '') ?? '';
  const digits = phone.digits.replace(/\D/g, '');
  return code !== '' && digits.startsWith(code) && digits.length > code.length + 5 ? digits.slice(code.length) : digits;
}

/** The full international number in E.164 (`+<code><national>`): the reference's INTERNATIONAL_PHONE_DESCRIPTION. */
export function internationalPhoneOf(profile: Profile): string {
  const phone = profile.contact.phone;
  if (phone === undefined) return '';
  const code = phone.countryCallingCode?.replace(/^\+/, '') ?? '';
  const national = nationalPhoneOf(profile);
  if (national === '') return '';
  return code === '' ? (phone.text.trim().startsWith('+') ? `+${phone.digits.replace(/\D/g, '')}` : national)
    : `+${code}${national}`;
}

function regionName(profile: Profile): string {
  return profile.address?.region?.name ?? '';
}

/** "City, Region, Country", the parts the profile names. */
export function locationText(profile: Profile, countryName: CountryName): string {
  const address = profile.address;
  if (address === undefined) return '';
  const country = address.country === undefined ? '' : countryName(address.country);
  return [address.city ?? '', regionName(profile), country].filter((part) => part !== '').join(', ');
}

function degreeText(entry: EducationEntry): string {
  return entry.degree.userText.trim() || entry.degree.type || entry.degree.level || '';
}

function majorText(entry: EducationEntry): string {
  return entry.degree.field?.userText.trim() || entry.degree.field?.name || '';
}

function schoolText(entry: EducationEntry): string {
  return entry.institution.userText.trim() || entry.institution.canonicalName;
}

function gpaText(entry: EducationEntry): string {
  if (entry.gpa === undefined) return '';
  return String(entry.gpa.value);
}

/** One education entry as the reference's autofill information holds it (store/autofill-diff.js EDU_FIELD_MAP). */
function educationInfo(entry: EducationEntry) {
  return {
    organization: schoolText(entry),
    accreditation: { education: degreeText(entry), inferred_degree: majorText(entry) },
    degree: degreeText(entry),
    major: majorText(entry),
    gpa: gpaText(entry),
    dates: { start_date: dateText(entry.startDate), completion_date: dateText(entry.endDate), is_current: entry.inProgress },
  };
}

/** One job as the reference's autofill information holds it (store/autofill-diff.js WORK_FIELD_MAP). */
function experienceInfo(entry: ExperienceEntry) {
  return {
    organization: entry.company,
    job_title: entry.title,
    location: entry.location?.text ?? '',
    dates: { start_date: dateText(entry.startDate), completion_date: entry.current ? '' : dateText(entry.endDate),
      is_current: entry.current },
    summary: entry.description ?? '',
    job_descriptions: (entry.description ?? '').split(/\n+/).map((line) => line.trim()).filter((line) => line !== ''),
  };
}

const yesNo = (value: { kind: 'value'; value: boolean } | { kind: 'decline' } | undefined) =>
  value === undefined ? '' : value.kind === 'decline' ? 'Decline to self-identify' : value.value ? 'Yes' : 'No';

/**
 * The email a job site's account and email gate take (iCIMS's "Enter Your Information", its Create a login): the Sign-up
 * Information email, else the profile's contact email, as the worker's own sign-in types it (background/sign-in.ts: an
 * email gate's credential). '' when neither holds one.
 */
export function jobSiteEmail(signupEmail: string | null | undefined, profile: Profile): string {
  return signupEmail?.trim() || profile.contact.email.trim();
}

/**
 * The reference's autofill information (getAutofillInfo's `data`), from the profile. 2026-12-09 (password FX1, iCIMS
 * FX4): with `regenerationEmail`, the job site's email (jobSiteEmail), where the reference's backend put the person's
 * registration email (its api/autofill-signup-information.ts resolveSignupRegistrationEmail): its iCIMS, ADP,
 * Brassring, Dayforce, JobDiva, Paycom and SuccessFactors fillers type it into a site's email gate, sign-in or account.
 * '' where the caller gives none: those fillers then type no email, and iCIMS's never empties one (engine/README.md
 * "Changes since v4.0").
 */
export function autofillInfoOf(profile: Profile, countryName: CountryName, registrationEmail = '') {
  const { identity, contact, address, links, eeo } = profile;
  const country = address?.country === undefined ? '' : countryName(address.country);
  const gender = eeo.gender === undefined ? '' : eeo.gender.kind === 'decline' ? 'Decline to self-identify'
    : eeo.gender.value.selfDescribed ?? eeo.gender.value.identity;
  const race = eeo.race === undefined ? '' : eeo.race.kind === 'decline' ? 'Decline to self-identify'
    : eeo.race.value.join(', ');
  const veteran = eeo.veteran === undefined ? '' : eeo.veteran.kind === 'decline' ? 'Decline to self-identify'
    : eeo.veteran.value.veteran ? 'Yes' : 'No';
  const authorization = profile.workAuthorization[0];
  return {
    personalInfo: {
      firstName: identity.firstName,
      middleName: identity.middleName ?? '',
      lastName: identity.lastName,
      preferredFirstName: identity.preferredName ?? '',
      preferredMiddleName: '',
      preferredLastName: '',
      fullName: identity.fullName,
      email: contact.email,
      phone_number: contact.phone?.text ?? '',
      location: locationText(profile, countryName),
      country,
      linkedin: links.linkedin ?? '',
      linkedin_link: links.linkedin ?? '',
      github_url: links.github ?? '',
      github_link: links.github ?? '',
      personal_site: links.website ?? links.portfolio ?? '',
      personal_site_link: links.website ?? links.portfolio ?? '',
    },
    regenerationEmail: registrationEmail.trim(),
    phoneType: contact.phone?.type === undefined ? '' : contact.phone.type === 'mobile' ? 'Mobile'
      : contact.phone.type === 'home' ? 'Home' : 'Work',
    phoneCountryCode: phoneCountryCodeOf(profile, countryName),
    location: { country, state: regionName(profile), city: address?.city ?? '', county: '',
      postCode: address?.postalCode ?? '' },
    state: regionName(profile),
    city: address?.city ?? '',
    addressLine: [address?.line1, address?.line2].filter((part) => part !== undefined && part !== '').join(', '),
    education: profile.education.map(educationInfo),
    workExperience: profile.experience.map(experienceInfo),
    skills: [...profile.skills],
    skillList: profile.skills.length > 0 ? [{ category: 'DEFAULT', skills: [...profile.skills] }] : [],
    languages: profile.languages.map((language) => language.name),
    pronouns: profile.identity.pronouns?.kind === 'value' ? profile.identity.pronouns.value : '',
    employmentInfo: {
      gender,
      race,
      hispanic: yesNo(eeo.hispanicLatino),
      veteran,
      veteranType: '',
      veteranCategories: [],
      disability: yesNo(eeo.disability),
      workAuthorization: authorization === undefined ? '' : yesNo(authorization.authorized),
      sponsorshipStatus: authorization === undefined ? '' : yesNo(authorization.sponsorshipNow ?? authorization.sponsorshipFuture),
      workAuthorizations: [],
      lgbt: '',
      sexual: [],
    },
  };
}

/** The normalized form isMatched compares (contents/methods/answer.js): letters, marks, digits and spaces, lower case. */
export function matchKey(text: string): string {
  return text.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}\s]/gu, '').replace(/\s+/g, ' ').toLowerCase().trim();
}

/** Sets `key` in a record, dropping any other key the reference's isMatched would read as the same (it refuses a label
 *  two keys match). */
export function putKey(record: Record<string, unknown>, key: string, value: unknown): void {
  if (value === undefined || value === null || value === '') return;
  const normalized = matchKey(key);
  for (const existing of Object.keys(record)) {
    if (existing !== key && matchKey(existing) === normalized) delete record[existing];
  }
  record[key] = value;
}

/** An education entry as the reference's backend answered it in `profile_data.Education`: the names its sites read
 *  (School, Degree, Discipline, rawSchool, ...), before the answerer adds the form's own child labels. */
export function educationRecord(entry: EducationEntry): Record<string, unknown> {
  const record: Record<string, unknown> = {};
  const start = entry.startDate;
  const end = entry.endDate;
  putKey(record, 'School', schoolText(entry));
  putKey(record, 'Degree', degreeText(entry));
  putKey(record, 'Discipline', majorText(entry));
  putKey(record, 'Field of Study', majorText(entry));
  putKey(record, 'Start Date', dateText(start));
  putKey(record, 'End Date', dateText(end));
  putKey(record, 'Start Month', start?.m === undefined ? '' : MONTHS[start.m - 1]);
  putKey(record, 'Start Year', start === undefined ? '' : String(start.y));
  putKey(record, 'End Month', end?.m === undefined ? '' : MONTHS[end.m - 1]);
  putKey(record, 'End Year', end === undefined ? '' : String(end.y));
  putKey(record, 'GPA', gpaText(entry));
  putKey(record, 'rawSchool', schoolText(entry));
  putKey(record, 'rawDegree', degreeText(entry));
  putKey(record, 'rawMajor', majorText(entry));
  record.currentlyStudying = entry.inProgress;
  putPeriod(record, start, end, entry.inProgress);
  return record;
}

/**
 * 2026-12-08 (the owner: "start and end date of each role on work experience is not working now"): an entry's period
 * under the names the reference's backend answered it with, which most of its site fillers read before any of their
 * own (UltiPro's month and year boxes, getValueForEduExpField: entry.Start, entry.End, entry.isCurrent; Workday's From
 * and To, copied from Start and End: myworkday/answer.js; iCIMS's Start Date and End Date, the same). The reference's
 * labels are matched whole (contents/methods/answer.js isMatched), so Start never reads as Start Date.
 */
function putPeriod(record: Record<string, unknown>, start: YearMonth | undefined, end: YearMonth | undefined,
  current: boolean): void {
  putKey(record, 'Start', dateText(start));
  putKey(record, 'End', dateText(end));
  record.isCurrent = current;
}

/** A job as the reference's backend answered it in `profile_data.Employment`. */
export function employmentRecord(entry: ExperienceEntry): Record<string, unknown> {
  const record: Record<string, unknown> = {};
  const start = entry.startDate;
  const end = entry.current ? undefined : entry.endDate;
  putKey(record, 'Company', entry.company);
  putKey(record, 'Job Title', entry.title);
  putKey(record, 'Location', entry.location?.text ?? '');
  putKey(record, 'Start Date', dateText(start));
  putKey(record, 'End Date', dateText(end));
  putKey(record, 'Start Month', start?.m === undefined ? '' : MONTHS[start.m - 1]);
  putKey(record, 'Start Year', start === undefined ? '' : String(start.y));
  putKey(record, 'End Month', end?.m === undefined ? '' : MONTHS[end.m - 1]);
  putKey(record, 'End Year', end === undefined ? '' : String(end.y));
  putKey(record, 'Description', entry.description ?? '');
  putKey(record, 'rawCompany', entry.company);
  putKey(record, 'rawTitle', entry.title);
  record.currentlyWorking = entry.current;
  putPeriod(record, start, end, entry.current);
  return record;
}

/** The `profile_data` every fill's answer carries, before the form's own education and employment labels. */
export function baseProfileData(profile: Profile, countryName: CountryName): Record<string, unknown> {
  const country = profile.address?.country === undefined ? '' : countryName(profile.address.country);
  const location = locationText(profile, countryName);
  const phoneCountryCode = phoneCountryCodeOf(profile, countryName);
  const postalCode = profile.address?.postalCode ?? '';
  return {
    country,
    state: regionName(profile),
    city: profile.address?.city ?? '',
    // The reference's backend's own shape (contents/sites/profile-location-original-answer.js, zohorecruit/
    // location-operation.js, smartrecruiters/answer.js and paylocity/answer.js read location.city, .state, .country and
    // .postCode): a place's parts, the postal code with them (Zoho Recruit's city search names one place per code).
    location: Object.fromEntries(Object.entries({ city: profile.address?.city ?? '', state: regionName(profile), country,
      postCode: postalCode, postalCode, zipCode: postalCode, text: location }).filter(([, value]) => value !== '')),
    greenhouseLocation: location,
    zipcode: postalCode,
    phoneCountryCode,
    phone_country_code: phoneCountryCode,
    skills: [...profile.skills],
    languages: profile.languages.map((language) => language.name),
    personalInfo: {
      firstName: profile.identity.firstName,
      lastName: profile.identity.lastName,
      email: profile.contact.email,
      location,
      country,
    },
    Education: profile.education.map(educationRecord),
    Employment: profile.experience.map(employmentRecord),
  };
}
