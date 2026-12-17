/*
 * The values (docs/design/core.md §8.5): what the profile holds for each category, in every shape it can be written
 * (candidate.ts), with its origin and how sure it is. Explicit values are 1; a deterministic layout or composition
 * (a phone laid out for the field, "City, ST", the highest completed degree) 0.97; a derived figure (years from the
 * entries, a start date from a notice period) 0.85.
 * - Education and work fields use the entry of their block in a repeatable section, else the most recent entry (the
 *   profile lists them most recent first); the current-employer fields use the current entry, else the most recent.
 *   A block's entry is the one the plan assigned it (ValueContext.blockEntries, steps/blocks.ts: a block the site
 *   prefilled with an entry is filled from that entry), else the block's place; a block the plan assigned no entry
 *   gets none (Phase 5).
 * - "I currently work here" is ticked only for a current entry; such an entry's end date is not filled.
 * - Several values (skills, languages, races, work arrangements) are a set for a list that takes several, joined for a
 *   text box, and for a list that takes one answer only when there is exactly one.
 * - 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
 *   profiles. They will be fetched from resume."): a role's description is the run's resume's (the profile the planner
 *   hands the core carries it), and takes the box it goes into: its lines in a text area, one line in any other box,
 *   and shorter forms by whole lines for a box too short for it (descriptionForms, resolve.ts shapeFor).
 * - EEO, legal and consent values are policy.ts's; the classes with no profile value (free text, unknown) get one only
 *   from a saved answer (saved.ts).
 */
import { VALUE_DERIVED, VALUE_EXPLICIT, VALUE_TRANSFORM } from '../confidence';
import type { FieldKind } from '../enums';
import {
  intendedCountry, intendedDegree, intendedEntity, intendedField, intendedInstitution, intendedRegion, intendedText,
  intendedUnknown,
} from '../matcher/intended';
import type { PlaceParts } from '../matcher/place';
import { cutInjected } from '../guard/injected';
import { DEGREE_LEVEL_RANK } from '../profile/degreeParse';
import { placeText } from '../profile/canonicalize';
import { normalize, normalizeLabel } from '../text/normalize';
import type { FieldSpec, Option } from '../types/field';
import { COVER_LETTER_TEXT_PATH, type FieldCategory, type NoValuePlaceholder, type ProfilePath, type RuleId,
  type ValueOrigin } from '../types/intent';
import type {
  EducationEntry, ExperienceEntry, PhoneDeviceType, Profile, Reference, YearMonth, Ymd,
} from '../types/profile';
import {
  EMPLOYMENT_TYPES, WEEKDAYS, WORK_SHIFTS, type AutofillEmploymentType, type AutofillWeekday, type ContactMethod,
  type NamePrefix, type WorkShift,
} from '../types/profile';
import type { RepeatableKind } from '../types/run';
import { keyFor } from '../vocab/lookup';
import type { Vocab } from '../vocab/types';
import { none, value, type Choice, type ValueResult } from './candidate';
import { phoneText } from './format';
import {
  EMPLOYED_NOW, entryOf, EXPERIENCE_WITH, hoursAsked, IN_TIME_ZONE, KIN_NAMED, namePartAsked, NOT_COMPLETED,
  officeDaysAsked, OTHER_NAMES_ASKED, REFERRED_BY_EMPLOYEE, referenceField, schedulesJoined, workDoneAsked, workNotWanted,
  COUNTRY_AND_REGION, DEGREE_HELD, EXPERIENCE_DOING, LANGUAGE_NAME, LEARN_MORE, START_ASKED_TOO, X_LINK,
  YEARS_IN, YEARS_OF,
} from './labelRules';
import { nameIdText } from './nameId';
import {
  currencyOfCountry, currencyOption, expectedPay, isPayPeriod, payAmountOf, payAskOf, payBasisOf, payBoxAsk, payFrameOf,
  payText, PERIOD_WORDS, postedRangeIn, roundPay, type PayContext, type PlacedPay,
} from './pay';
import { US_TIME_ZONES, ZONE_SPELLINGS, zonesOfState, type UsTimeZone } from './usTimeZones';

/** The profile entry each block of a repeatable section is filled from, by block index (null: no entry), for the
 *  sections the plan assigned (steps/blocks.ts). */
export type BlockEntries = Readonly<Partial<Record<RepeatableKind, readonly (number | null)[]>>>;

/** What the value table reads besides the profile. */
export interface ValueContext {
  spec: FieldSpec;
  profile: Profile;
  vocab: Vocab;
  now: Ymd;
  /** The form has its own control for the phone's country code in this field's section. */
  separatePhoneCountry: boolean;
  /** The entry each assigned block is filled from; a section absent here uses each block's place. */
  blockEntries?: BlockEntries;
  /** jr7 RULES-7 (ICIMS7-05): the field's block (or section) shows an "I currently work here" box, which then decides a
   *  current job's end date (steps' planCurrentJob). Absent: none shown. */
  currentBox?: boolean;
  /** 2026-12-09 (D1, D6): what a pay answer reads besides the profile (pay.ts): the job's posted pay, the person's
   *  "Keep within the job's posted salary range", the period the section's pay basis takes, the posting's country.
   *  Absent: none known. */
  pay?: PayContext;
  /** 2026-12-11: a reference field's place among the frame's fields of its kind that name no reference's number
   *  (plan/frame.ts referencePlaces): the reference it is about. Absent: the first. */
  referenceAt?: number;
}

const path = (text: string) => text as ProfilePath;
const fromProfile = (at: string, transform?: RuleId): ValueOrigin => (transform === undefined
  ? { provenance: 'profile', path: path(at) } : { provenance: 'profile', path: path(at), transform });
const byRule = (ruleId: RuleId, at: string): ValueOrigin => ({ provenance: 'rule', ruleId, path: path(at) });

/** A text value: typed into a box, or matched as text against a list. */
function textValue(text: string | undefined, at: string, confidence = VALUE_EXPLICIT, transform?: RuleId): ValueResult {
  const trimmed = text?.trim() ?? '';
  if (trimmed === '') return none('no-profile-value', false);
  return value({ origin: fromProfile(at, transform), confidence, text: trimmed,
    choice: { intended: intendedText(trimmed), domain: 'generic' } });
}

/** A place: typed into a box, or chosen from a list of places by its parts (Choice.place: a location search's "Austin,
 *  Texas, United States" for the person's "Austin, TX"). */
function placeValue(place: (PlaceParts & { text?: string }) | undefined, at: string, confidence = VALUE_EXPLICIT,
  transform?: RuleId): ValueResult {
  const found = textValue(place?.text, at, confidence, transform);
  if (place?.city === undefined || !found.ok || found.candidate.choice === undefined) return found;
  const parts: PlaceParts = { city: place.city, ...(place.region ? { region: place.region } : {}),
    ...(place.country ? { country: place.country } : {}) };
  return value({ ...found.candidate, choice: { ...found.candidate.choice, place: parts } });
}

/**
 * Whether a list's options are countries: at least two of them name a country, and they are at least half of the
 * options a person sees. 2026-12-08 (the owner's "can you make all select box work?"; Ashby's Cohere form,
 * fixtures/ashby/cohere-closed: "Where are you currently located?" over Canada, United States and Other): such a list
 * asks the person's country, which the place match never finds, as it reads a city first (matcher/place.ts).
 */
function namesCountries(spec: FieldSpec, vocab: Vocab): boolean {
  if (spec.options === 'lazy') return false;
  const labels = spec.options.filter((option) => !option.disabled).map((option) => cutInjected(option.label).clean.trim())
    .filter((label) => label !== '');
  const countries = labels.filter((label) => vocab.lookup('country', keyFor(label, 'country'))
    .some((hit) => vocab.entity(hit.id)?.kind === 'country'));
  return countries.length >= 2 && countries.length * 2 >= labels.length;
}

/** The kinds that take several answers. */
const SEVERAL: readonly FieldKind[] = ['checkbox-group', 'multiselect'];

/**
 * What `manyValues` joins a text box's several values with (jr6 RULES R0). A box that takes its answers one at a time
 * (a declared `tags` widget: Workday's Skills, UltiPro's review Skills) splits the planned text on it again and adds
 * each value (ENGINE's tags filler).
 */
export const MANY_SEPARATOR = ', ';

/** Several values as a set, joined for a text box, and one answer for a list only when there is exactly one. */
function manyValues(choices: readonly Choice[], texts: readonly string[], at: string, spec: FieldSpec,
  separator = MANY_SEPARATOR): ValueResult {
  if (choices.length === 0) return none('no-profile-value', false);
  const single = choices.length === 1 ? choices[0] : undefined;
  if (!SEVERAL.includes(spec.kind) && spec.kind !== 'text' && spec.kind !== 'textarea' && single === undefined) {
    return none('ambiguous-options');
  }
  return value({ origin: fromProfile(at), confidence: VALUE_EXPLICIT, set: [...choices], text: texts.join(separator),
    ...(single ? { choice: single } : {}) });
}

/** The entry a block of `kind` is filled from: the plan's assignment when the section has one (null: none, also for
 *  a block past it), else the block's place; null when the profile has no such entry. */
function blockEntry(spec: FieldSpec, block: number, kind: RepeatableKind, count: number,
  blockEntries: BlockEntries | undefined): number | null {
  const assigned = spec.section.id === kind ? blockEntries?.[kind] : undefined;
  if (assigned === undefined) return block < count ? block : null;
  const entry = assigned[block];
  return entry === undefined || entry === null || entry >= count ? null : entry;
}

/** The index of the entry a field is about: its block's in a repeatable section, else the first `preferred` one,
 *  else the most recent (index 0); null when there is no such entry. */
function entryIndex<T>(spec: FieldSpec, entries: readonly T[], kind: RepeatableKind,
  blockEntries: BlockEntries | undefined, preferred?: (entry: T) => boolean): number | null {
  const block = spec.section.block;
  if (block !== undefined) return blockEntry(spec, block, kind, entries.length, blockEntries);
  if (entries.length === 0) return null;
  if (preferred) {
    const at = entries.findIndex(preferred);
    if (at >= 0) return at;
  }
  return 0;
}

/** The months between two year-months (the start's month to the end's), a missing month read as January. */
const monthsOf = (date: YearMonth) => date.y * 12 + ((date.m ?? 1) - 1);

/** Years of experience from the entries, overlaps counted once; null when no entry has a usable span. */
export function yearsOfExperience(entries: readonly ExperienceEntry[], now: Ymd): number | null {
  const spans = entries.flatMap((entry) => {
    if (entry.startDate === undefined) return [];
    const end = entry.current ? { y: now.y, m: now.m } : entry.endDate;
    if (end === undefined) return [];
    const from = monthsOf(entry.startDate);
    const to = monthsOf(end);
    return to > from ? [[from, to] as const] : [];
  }).sort((a, b) => a[0] - b[0]);
  if (spans.length === 0) return null;
  let total = 0;
  let [start, end] = spans[0]!;
  for (const [from, to] of spans.slice(1)) {
    if (from <= end) end = Math.max(end, to);
    else {
      total += end - start;
      [start, end] = [from, to];
    }
  }
  total += end - start;
  return total / 12;
}

/** Days since 1970-01-01 of a calendar date, and back (Howard Hinnant's civil algorithms): date arithmetic without
 *  Date, which reads the clock. */
function daysFromCivil({ y, m, d }: Ymd): number {
  const year = m <= 2 ? y - 1 : y;
  const era = Math.floor(year / 400);
  const yoe = year - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}
function civilFromDays(days: number): Ymd {
  const z = days + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp + (mp < 10 ? 3 : -9);
  return { y: yoe + era * 400 + (m <= 2 ? 1 : 0), m, d };
}

/** `now` plus some weeks. */
export function addWeeks(now: Ymd, weeks: number): Ymd {
  return civilFromDays(daysFromCivil(now) + weeks * 7);
}

/** The highest completed education entry (education.highest-completed), the most recent of equals; null for none. */
function highestCompleted(entries: readonly EducationEntry[]): number | null {
  let best: number | null = null;
  entries.forEach((entry, index) => {
    if (entry.inProgress) return;
    if (best === null || DEGREE_LEVEL_RANK[entry.degree.level] > DEGREE_LEVEL_RANK[entries[best]!.degree.level]) {
      best = index;
    }
  });
  return best;
}

/** An education entry's degree in its shapes. */
function degreeValue(entry: EducationEntry, at: string, vocab: Vocab, transform?: RuleId): ValueResult {
  const intended = intendedDegree(entry.degree, vocab);
  if (intended.kind !== 'degree' || (entry.degree.level === 'other' && entry.degree.type === undefined)) {
    return none('no-profile-value', false);
  }
  const choice: Choice = { intended, domain: 'degree', ...(entry.degree.field ? { degreeField: entry.degree.field } : {}) };
  return value({ origin: fromProfile(at, transform), confidence: transform === undefined ? VALUE_EXPLICIT : VALUE_TRANSFORM,
    text: intended.display, choice });
}

/** The work arrangements as a form names them. */
const ARRANGEMENT_TEXT: Readonly<Record<string, string>> = { remote: 'Remote', hybrid: 'Hybrid', onsite: 'On-site' };

/** The profile's language entry a proficiency question is about: the one its label names, else its block's, else the
 *  only one. */
function languageAsked(spec: FieldSpec, languages: Profile['languages'], blockEntries: BlockEntries | undefined):
  number | null {
  const words = ` ${normalize(`${spec.label} ${spec.description}`, 'answer').key} `;
  const named = languages.flatMap((language, index) => {
    const key = normalize(language.name, 'answer').key;
    return key !== '' && words.includes(` ${key} `) ? [index] : [];
  });
  if (named.length === 1) return named[0]!;
  if (named.length > 1) return null;
  // 2026-12-16 (docs/SPEC-AMENDMENTS.md §65, Ashby's Cohere "What's your level of German language?"): a language the
  // words name that the person does not list is none of theirs, never the only one they list; a name inside one of
  // theirs ("Chinese" in "Mandarin Chinese") is that one.
  const asked = [...words.matchAll(LANGUAGE_NAMES)].map((found) => found[0]);
  if (asked.length > 0) {
    const within = languages.flatMap((language, index) => {
      const key = ` ${normalize(language.name, 'answer').key} `;
      return asked.some((name) => key.includes(` ${name} `)) ? [index] : [];
    });
    return within.length === 1 ? within[0]! : null;
  }
  const block = spec.section.block;
  if (block !== undefined) return blockEntry(spec, block, 'language', languages.length, blockEntries);
  return languages.length === 1 ? 0 : null;
}
/** Every language's own name the words hold (labelRules LANGUAGE_NAME). */
const LANGUAGE_NAMES = new RegExp(LANGUAGE_NAME.source, 'g');

/** A language as a choice: its vocabulary entity when its code is known, else its name. */
function languageChoice(language: Profile['languages'][number], vocab: Vocab): Choice {
  const entity = language.code === undefined ? undefined : vocab.languages.byCode(language.code);
  const intended = entity ? intendedEntity(vocab, 'language', entity, language.name)
    : intendedUnknown('language', language.name, [], vocab);
  return { intended, domain: 'language' };
}

/** The value of a category the profile answers directly (§8.5): identity, contact, address, links, education, work,
 *  languages, skills, availability, preferences, referral, pay and pronouns, and the resume. */
export function profileValue(category: FieldCategory, ctx: ValueContext): ValueResult {
  const { spec, profile, vocab, now } = ctx;
  const { identity, contact, links } = profile;
  const address = profile.address;
  // jr6 RULES (ICIMS-09, O7): a job's or a school's own block never takes the home address. jr7 RULES-7 R3: nor the
  // person's own phone or email (OWN_CONTACT_CATEGORIES).
  if ((HOME_PLACE_CATEGORIES.has(category) || OWN_CONTACT_CATEGORIES.has(category)) && entryOf(spec.section) !== null) {
    return none('no-profile-value', false);
  }
  // 2026-12-13: the basic information (basicValue).
  const basic = basicValue(category, ctx);
  if (basic !== undefined) return basic;
  const jr6 = jr6Value(category, ctx);
  if (jr6 !== undefined) return jr6;
  switch (category) {
    case 'identity.fullName':
      return textValue(identity.fullName, 'identity.fullName');
    case 'identity.firstName':
      return textValue(identity.firstName, 'identity.firstName');
    case 'identity.middleName':
      return textValue(identity.middleName, 'identity.middleName');
    case 'identity.lastName':
      return textValue(identity.lastName, 'identity.lastName');
    case 'identity.preferredName': {
      // TailorIT's profile reads an empty preferred name as "the same as the first name".
      const preferred = identity.preferredName ? textValue(identity.preferredName, 'identity.preferredName')
        : textValue(identity.firstName, 'identity.firstName');
      // 2026-12-16 (§65, "Preferred Full Name"): with the preferred last name, else the last name.
      if (!PREFERRED_FULL.test(normalize(spec.label, 'label').key) || !preferred.ok) return preferred;
      const last = identity.preferredLastName?.trim() || identity.lastName?.trim() || '';
      const at = identity.preferredName ? 'identity.preferredName' : 'identity.firstName';
      return last === '' ? preferred : value({ ...preferred.candidate, text: `${preferred.candidate.text ?? ''} ${last}`,
        confidence: VALUE_TRANSFORM, origin: byRule('identity.preferred-full-name', at) });
    }
    case 'identity.pronouns': {
      const pronouns = identity.pronouns;
      if (pronouns === undefined) return none('no-profile-value');
      if (pronouns.kind === 'decline') {
        return value({ origin: fromProfile('identity.pronouns'), confidence: VALUE_EXPLICIT,
          choice: { intended: { kind: 'decline', domain: 'generic' }, domain: 'generic' } });
      }
      return textValue(pronouns.value, 'identity.pronouns');
    }
    case 'contact.email':
      // jr7 RULES-7 R4 (UKGREADY-7 P2: UKG Ready's "Secondary Email", snapshot7 secure7.saashr): a second email is no
      // repeat of the first; the profile holds one.
      // 2026-12-13: the profile's second email (contact.altEmail) where it holds one.
      if (secondContact(spec, SECOND_EMAIL_LABEL, SECOND_EMAIL_ID)) return textValue(contact.altEmail, 'contact.altEmail');
      return textValue(contact.email, 'contact.email');
    case 'contact.phone': {
      const phone = contact.phone;
      if (phone === undefined) return none('no-profile-value', false);
      // jr7 RULES-7 R4 (UKGREADY-7 P2: UKG Ready's Home, Work and Cell phones): a work phone only where the profile's
      // one phone is marked a work phone; a home, cell or mobile phone keeps the person's own number.
      if (phone.type !== 'work' && secondContact(spec, WORK_PHONE_LABEL, WORK_PHONE_ID)) {
        return none('no-profile-value', false);
      }
      // 2026-12-13 (the review: a phone box whose name or id says secondary or alternate took the main number though the
      // profile holds a second one): the profile's second phone (contact.altPhone) where it holds one, as the email's.
      if (contact.altPhone !== undefined && secondContact(spec, SECOND_PHONE_LABEL, SECOND_PHONE_ID)) {
        return altPhoneValue(contact.altPhone, spec, ctx);
      }
      const text = phoneText(phone, spec.constraints, ctx.separatePhoneCountry);
      return text === phone.text ? textValue(text, 'contact.phone')
        : textValue(text, 'contact.phone', VALUE_TRANSFORM, 'phone.format');
    }
    case 'contact.phoneCountry': {
      const phone = contact.phone;
      if (phone?.country === undefined && phone?.countryCallingCode === undefined) return none('no-profile-value', false);
      // jr7 FIX-content D-8 (R4's work phone, UKG Ready's "Work Phone country code", fixtures/ukgready/jr7-saashr-contact):
      // the code of a work phone left above is left with it; a home, cell or mobile phone's code keeps the person's.
      if (phone.type !== 'work' && secondContact(spec, WORK_PHONE_LABEL, WORK_PHONE_ID)) {
        return none('no-profile-value', false);
      }
      const choice = phone.country !== undefined
        ? { intended: intendedCountry(phone.country, phone.country, vocab), domain: 'country' as const } : undefined;
      return value({ origin: fromProfile('contact.phone'), confidence: VALUE_EXPLICIT,
        ...(phone.countryCallingCode !== undefined ? { text: `+${phone.countryCallingCode}` } : {}),
        ...(choice ? { choice } : {}) });
    }
    // s2 core-wd: Workday's My Information (the wd study §5).
    case 'contact.phoneType':
      return phoneTypeValue(contact.phone, vocab);
    case 'contact.phoneExtension':
      return textValue(contact.phone?.extension, 'contact.phone.extension');
    case 'identity.suffix':
      return suffixValue(identity.suffix, vocab);
    case 'identity.hasPreferredName':
      return hasPreferredNameValue(spec, identity);
    // end s2 core-wd
    // jr6 RULES R3 (O2): a search's results that start with the street or the postal code, and name the city or the
    // state after it (Choice.street).
    case 'address.line1':
      return withStreet(textValue(address?.line1, 'address.line1'), address);
    case 'address.line2':
      return textValue(address?.line2, 'address.line2');
    // jr6 fix (REVC-3, RULES-SR2-CITY-RESULTS-UNASSIGNED): SmartRecruiters' City search (xplor-one-click,
    // jr6-wiser-one-click) words its results "City, State, Country": the city carries its place parts, so a list of
    // places is read by them (plan/frame.ts orPlace, matcher/place.ts matchPlace) where no option is the city alone.
    // The typed text stays the city (a search types it alone: resolve.ts searchPlace).
    case 'address.city':
      return placeValue(address?.city === undefined ? undefined : { city: address.city,
        ...(address.region ? { region: address.region } : {}), ...(address.country ? { country: address.country } : {}),
        text: address.city }, 'address.city');
    case 'address.postalCode':
      return withStreet(textValue(address?.postalCode, 'address.postalCode'), address);
    case 'address.region': {
      const region = address?.region;
      if (region === undefined) return none('no-profile-value', false);
      return value({ origin: fromProfile('address.region'), confidence: VALUE_EXPLICIT, text: region.code ?? region.name,
        choice: { intended: intendedRegion(region, address?.country, region.code ?? region.name, vocab),
          domain: 'region' } });
    }
    case 'address.country': {
      const country = address?.country;
      if (country === undefined) return none('no-profile-value', false);
      const name = vocab.countries.byAlpha2(country)?.name ?? country;
      return value({ origin: fromProfile('address.country'), confidence: VALUE_EXPLICIT, text: name,
        choice: { intended: intendedCountry(country, country, vocab), domain: 'country' } });
    }
    case 'location.current': {
      // A list of countries (namesCountries): the profile's country, chosen as the place's.
      if (address?.country !== undefined && namesCountries(spec, vocab)) {
        const name = vocab.countries.byAlpha2(address.country)?.name ?? address.country;
        return value({ origin: fromProfile('address.country', 'location.compose'), confidence: VALUE_TRANSFORM,
          text: name, choice: { intended: intendedCountry(address.country, address.country, vocab), domain: 'country' } });
      }
      // 2026-12-17 (the owner's screenshot: "Which country, and which state or province if applicable, do you live
      // in?"; labelRules COUNTRY_AND_REGION): typed, the state and the country, no city ("Texas, United States").
      if ((spec.kind === 'text' || spec.kind === 'textarea')
        && COUNTRY_AND_REGION.test(normalize(spec.label, 'label').key)) {
        if (address?.country === undefined) return none('no-profile-value', false);
        const country = vocab.countries.byAlpha2(address.country)?.name ?? address.country;
        return textValue([address.region?.name, country].filter((part) => part !== undefined && part.trim() !== '')
          .join(', '), 'address', VALUE_TRANSFORM, 'location.compose');
      }
      if (address?.city === undefined) return none('no-profile-value', false);
      return placeValue({ ...address, text: placeText(address, vocab) }, 'address', VALUE_TRANSFORM, 'location.compose');
    }
    case 'links.linkedin':
      return textValue(links.linkedin, 'links.linkedin');
    case 'links.github':
      return textValue(links.github, 'links.github');
    case 'links.portfolio':
      return textValue(links.portfolio, 'links.portfolio');
    case 'links.website':
      // s2 core-gh (decision 11): no website, the portfolio (never GitHub or LinkedIn).
      if ((links.website?.trim() ?? '') === '' && (links.portfolio?.trim() ?? '') !== '') {
        return textValue(links.portfolio, 'links.portfolio', VALUE_TRANSFORM, 'links.website-from-portfolio');
      }
      // 2026-12-16 (§65, "Where can we learn more about you?": labelRules LEARN_MORE): neither, the LinkedIn profile.
      if ((links.website?.trim() ?? '') === '' && LEARN_MORE.test(normalize(spec.label, 'label').key)) {
        return textValue(links.linkedin, 'links.linkedin', VALUE_TRANSFORM, 'links.website-from-linkedin');
      }
      return textValue(links.website, 'links.website');
    // s2 core-gh (decision 9): X and Telegram, the link or its handle as the box asks.
    case 'links.twitter':
    case 'links.telegram':
      return handleLinkValue(category, spec, links);
    // s2 core-gh: texts composed from the profile's parts.
    case 'address.full':
    case 'skills.certifications':
    case 'preferences.relocationPlaces':
    case 'education.summary':
      return composedValue(category, ctx);
    case 'links.other': {
      if (links.other.length === 1) return textValue(links.other[0]!.url, 'links.other[0].url');
      if (links.other.length > 1 && spec.kind === 'textarea') {
        return textValue(links.other.map((link) => link.url).join('\n'), 'links.other');
      }
      return none(links.other.length === 0 ? 'no-profile-value' : 'ambiguous-options', links.other.length > 1);
    }
    case 'education.school':
    case 'education.degree':
    case 'education.field':
    case 'education.minor':
    case 'education.startDate':
    case 'education.endDate':
    case 'education.gpa':
    case 'education.current':
      return educationValue(category, ctx);
    case 'education.highestLevel': {
      const index = highestCompleted(profile.education);
      if (index === null) return none('no-profile-value', false);
      return degreeValue(profile.education[index]!, `education[${index}].degree`, vocab, 'education.highest-completed');
    }
    case 'experience.company':
    case 'experience.title':
    case 'experience.location':
    case 'experience.startDate':
    case 'experience.endDate':
    case 'experience.current':
    case 'experience.description':
    case 'experience.currentCompany':
    case 'experience.currentTitle':
    case 'experience.website': // 2026-12-11 (the owner's "basic information"): a job entry's employer details.
    case 'experience.phone':
    case 'experience.supervisorName':
    case 'experience.supervisorTitle':
    case 'experience.supervisorPhone':
    case 'experience.supervisorEmail':
    case 'experience.mayContact':
    case 'experience.reasonForLeaving':
      return experienceValue(category, ctx);
    // 2026-12-11: the references.
    case 'reference.name':
    case 'reference.relationship':
    case 'reference.company':
    case 'reference.title':
    case 'reference.phone':
    case 'reference.email':
    case 'reference.yearsKnown':
    case 'reference.list':
      return referenceValue(category, ctx);
    case 'experience.totalYears': {
      const years = yearsOfExperience(profile.experience, now);
      if (years === null) return none('no-profile-value', false);
      return value({ origin: byRule('years.from-experience', 'experience'), confidence: VALUE_DERIVED,
        text: String(Math.floor(years)),
        choice: { intended: { kind: 'number', value: years, unit: 'years' }, domain: 'number' } });
    }
    case 'languages.language': {
      const languages = profile.languages;
      const block = spec.section.block;
      if (block !== undefined) {
        const entry = blockEntry(spec, block, 'language', languages.length, ctx.blockEntries);
        const language = entry === null ? undefined : languages[entry];
        return language === undefined ? none('no-profile-value', false)
          : value({ origin: fromProfile(`languages[${entry}]`), confidence: VALUE_EXPLICIT, text: language.name,
            choice: languageChoice(language, vocab) });
      }
      return manyValues(languages.map((language) => languageChoice(language, vocab)),
        languages.map((language) => language.name), 'languages', spec);
    }
    case 'languages.proficiency': {
      // 2026-12-14 (the owner's JazzHR report): "Are you fluent in English?", asked yes or no.
      if (offersYesNo(spec)) return fluentValue(spec, profile.languages);
      const index = languageAsked(spec, profile.languages, ctx.blockEntries);
      const proficiency = index === null ? undefined : profile.languages[index]!.proficiency;
      if (index === null || proficiency === undefined) return none('no-profile-value', false);
      const entity = vocab.entity(`prof:${proficiency}`);
      if (!entity) return none('no-profile-value', false);
      return value({ origin: fromProfile(`languages[${index}].proficiency`), confidence: VALUE_EXPLICIT,
        text: entity.name, choice: { intended: intendedEntity(vocab, 'proficiency', entity), domain: 'proficiency' } });
    }
    case 'skills.list':
      return manyValues(profile.skills.map((skill) => ({ intended: intendedText(skill), domain: 'generic' as const })),
        profile.skills, 'skills', spec);
    case 'salary.expected':
      return salaryValue(ctx);
    case 'availability.startDate': {
      const start = profile.preferences.startDate;
      if (start === undefined) return none('no-profile-value', false);
      if (start.kind === 'date') {
        return value({ origin: fromProfile('preferences.startDate'), confidence: VALUE_EXPLICIT, date: start.date });
      }
      const date = start.kind === 'immediately' ? now : addWeeks(now, start.weeks);
      return value({ origin: byRule('availability.from-notice', 'preferences.startDate'), confidence: VALUE_DERIVED,
        date });
    }
    case 'availability.noticePeriod': {
      const start = profile.preferences.startDate;
      if (start === undefined) return none('no-profile-value', false);
      // 2026-12-16 (§65, "What is your notice period or earliest availability?"): a start date answers the start asked
      // with the notice period.
      if (start.kind === 'date') {
        return START_ASKED_TOO.test(normalize(spec.label, 'label').key)
          ? value({ origin: fromProfile('preferences.startDate'), confidence: VALUE_EXPLICIT, date: start.date })
          : none('no-profile-value', false);
      }
      const weeks = start.kind === 'immediately' ? 0 : start.weeks;
      return value({ origin: fromProfile('preferences.startDate'), confidence: VALUE_EXPLICIT,
        text: weeks === 1 ? '1 week' : `${weeks} weeks`,
        choice: { intended: { kind: 'number', value: weeks, unit: 'weeks' }, domain: 'number' } });
    }
    case 'preferences.relocation': {
      const relocation = profile.preferences.relocation;
      if (relocation === undefined || relocation.kind === 'decline') return none('no-profile-value', false);
      // 2026-12-16 (§65): typed in a box of text, its "No", or its "Yes" with the places the person would move to.
      if (spec.kind === 'text' || spec.kind === 'textarea') {
        const places = (profile.preferences.relocationPlaces ?? []).map((place) => place.trim())
          .filter((place) => place !== '');
        return value({ origin: fromProfile('preferences.relocation'), confidence: VALUE_EXPLICIT,
          text: !relocation.value ? 'No' : places.length === 0 ? 'Yes' : `Yes (${places.join('; ')})` });
      }
      return value({ origin: fromProfile('preferences.relocation'), confidence: VALUE_EXPLICIT,
        choice: { intended: { kind: 'boolean', value: relocation.value }, domain: 'polarity' }, check: relocation.value });
    }
    case 'preferences.travel': {
      // How much the person will travel (TailorIT's travelPercent): a text box takes the share, a yes/no question or a
      // lone box whether it is any at all.
      const percent = profile.preferences.travelPercent;
      if (percent === undefined) return none('no-profile-value', false);
      const willing = percent > 0;
      return value({ origin: fromProfile('preferences.travelPercent'), confidence: VALUE_EXPLICIT, text: `${percent}%`,
        choice: { intended: { kind: 'boolean', value: willing }, domain: 'polarity' }, check: willing });
    }
    case 'preferences.workArrangement': {
      const texts = (profile.preferences.workArrangements ?? []).map((arrangement) => ARRANGEMENT_TEXT[arrangement]!);
      if (spec.kind === 'checkbox') return none('format-unsupported');
      return manyValues(texts.map((text) => ({ intended: intendedText(text), domain: 'generic' as const })), texts,
        'preferences.workArrangements', spec);
    }
    case 'referral.source': {
      const source = profile.referralSource;
      if (source === undefined) return none('no-profile-value', false);
      // s2 core-wd: the kind of source it is (the profile's category, else the vocabulary's first parent), chosen where
      // a list names no source of its own ("Job board" for Indeed) and typed as a search's reduced style.
      const kind = referralKind(source.category, source.id, vocab);
      if (source.id === 'other') {
        const text = source.otherText ?? '';
        return text === '' ? none('no-profile-value', false) : value({ origin: fromProfile('referralSource'),
          confidence: VALUE_EXPLICIT, text, choice: { intended: intendedUnknown('referral', text, [], vocab),
            domain: 'referral', ...(kind ? { fallback: kind } : {}) } });
      }
      const entity = vocab.entity(`ref:${source.id}`);
      if (!entity) return none('no-profile-value', false);
      return value({ origin: fromProfile('referralSource'), confidence: VALUE_EXPLICIT, text: entity.name,
        choice: { intended: intendedEntity(vocab, 'referral', entity), domain: 'referral',
          ...(kind ? { fallback: kind } : {}) } });
    }
    case 'file.resume':
      return profile.resume === undefined ? none('resume-unavailable')
        : value({ origin: fromProfile('resume'), confidence: VALUE_EXPLICIT, file: 'resume' });
    case 'file.coverLetter':
      // The run's cover letter (Phase G), once the worker has it ready (planFrame asks for it otherwise).
      return profile.coverLetter === undefined ? none('no-profile-value')
        : value({ origin: fromProfile('coverLetter'), confidence: VALUE_EXPLICIT, file: 'cover-letter' });
    case 'file.other':
      return none('no-profile-value');
    case 'freeText.coverLetter': {
      // v3 Phase 3b: the run's cover letter as text, once the worker holds its words (planFrame waits for them).
      const text = profile.coverLetter?.text;
      return text === undefined ? none('no-profile-value', false)
        : value({ origin: fromProfile(COVER_LETTER_TEXT_PATH), confidence: VALUE_EXPLICIT, text });
    }
    default:
      return none('no-profile-value', false);
  }
}

/**
 * The expected pay (preferences.expectedSalary). 2026-12-09 (D1: "Without the AI …, the extension computes it: the
 * profile minimum, clamped the same way"; "Pay may be converted between hourly, weekly, monthly and yearly …; currency
 * is never converted"): written in the period the question names, else the one its section's pay basis takes (D6: "the
 * amount is written in that basis"), else the profile's own; the profile's minimum, clamped into the job's posted range
 * while the person keeps within it (pay.ts expectedPay); in the question's scale and the part its box takes (a range
 * question "lo-hi", a maximum box the range's high end: pay.ts payText). The profile's own figure as it stands keeps
 * its plain origin; a figure converted or clamped is derived (salary.fit, VALUE_DERIVED: written, flagged); one only
 * laid out (a scale, a range) is a transform (VALUE_TRANSFORM). A question in another currency, or in a day's pay, is
 * no answer of ours: it stays open (no-profile-value), which the `all` scope's AI answers (D1: the AI decides the
 * figure). Wave 2: where the plan placed a figure for the field (PayContext.placed: the AI's band outside D1's
 * bounds), that figure (placedPayValue); with no expected salary in the profile, the posted minimum where the plan
 * asks for it (PayContext.postedMinimum, the lead's L1: postedMinimumValue). TailorIT's AI deciding the figure, when
 * the person allows it, is the plan's (plan/frame.ts): this value is then its fallback.
 */
function salaryValue(ctx: ValueContext): ValueResult {
  const { spec, profile } = ctx;
  const salary = profile.preferences.expectedSalary;
  // 2026-12-09 (D1, wave 2): a figure the plan decided for the field (the AI's band moved into D1's bounds).
  const placed = ctx.pay?.placed;
  if (placed !== undefined) return placedPayValue(spec, placed, salary?.kind === 'value');
  if (salary === undefined) return ctx.pay?.postedMinimum === true ? postedMinimumValue(ctx) : none('no-profile-value');
  if (salary.kind === 'decline') {
    return value({ origin: fromProfile('preferences.expectedSalary'), confidence: VALUE_EXPLICIT,
      choice: { intended: { kind: 'decline', domain: 'generic' }, domain: 'generic' } });
  }
  const target = salary.value;
  const asked = payAskOf(spec);
  if (asked.currencies.size > 0 && !asked.currencies.has(target.currency)) return none('no-profile-value');
  const period = asked.period ?? ctx.pay?.basis ?? target.period;
  const pay = expectedPay(target, period, ctx.pay ?? {});
  if (!isPayPeriod(period) || pay === null) return none('no-profile-value');
  // 2026-12-10 (audit, R2-04, R2-06): a number box one plain figure; an hour's or a week's pay never in thousands.
  const ask = payBoxAsk(asked, period, spec.constraints.format);
  const amount = payAmountOf(pay, ask);
  const text = payText(pay, ask, spec.constraints.format === 'integer');
  const own = !pay.converted && !pay.clamped && ask.scale === 1 && ask.part !== 'range'
    && (amount === target.min || amount === target.max);
  const derived = pay.converted || pay.clamped;
  return value({ origin: fromProfile('preferences.expectedSalary', own ? undefined : 'salary.fit'),
    confidence: own ? VALUE_EXPLICIT : derived ? VALUE_DERIVED : VALUE_TRANSFORM, text,
    choice: { intended: { kind: 'number', value: amount, unit: `currency-${period}`, currency: target.currency },
      domain: 'number' } });
}

/** 2026-12-09 (D1, wave 2): a pay figure as a box and a band list take it: one figure in the question's scale (pay.ts
 *  payText), and the number a band list's range matcher reads, in its period and currency. Derived (VALUE_DERIVED:
 *  written, flagged): the profile's expected salary, fitted (salary.fit), where the profile holds one, else the rule's. */
function payFigureValue(spec: FieldSpec, figure: PlacedPay, profiled: boolean): ValueResult {
  // 2026-12-10 (audit, R2-04, R2-06): a number box one plain figure; an hour's or a week's pay never in thousands.
  const ask = payBoxAsk(payAskOf(spec), figure.period, spec.constraints.format);
  const text = payText({ figure: figure.amount, lo: figure.amount, hi: figure.amount }, { ...ask, part: 'single' },
    spec.constraints.format === 'integer');
  return value({ origin: profiled ? fromProfile('preferences.expectedSalary', 'salary.fit')
    : { provenance: 'rule', ruleId: 'salary.fit' }, confidence: VALUE_DERIVED, text,
  choice: { intended: { kind: 'number', value: figure.amount, unit: `currency-${figure.period}`,
    ...(figure.currency === null ? {} : { currency: figure.currency }) }, domain: 'number' } });
}

/** 2026-12-09 (D1: "The extension then clamps the AI's figure"): the figure the plan placed for the field
 *  (PayContext.placed: the AI's band lay wholly outside D1's bounds, so the bound it passed), written so. */
function placedPayValue(spec: FieldSpec, placed: PlacedPay, profiled: boolean): ValueResult {
  return payFigureValue(spec, placed, profiled);
}

/**
 * 2026-12-09 (the lead's L1: "No expected salary in the profile, the AI not allowed or not answering, 'Keep within the
 * job's posted salary range' on, and a posted range in the field's currency known: write the posted minimum (in the
 * field's period), flagged low confidence. Without the setting, nothing changes."): the posted range's minimum, in the
 * period and currency the field asks (pay.ts payFrameOf: the posting's currency, else the posting country's, else the
 * address country's), rounded as written (roundPay), by the rule salary.fit. Nothing without the setting, a posted
 * minimum, or a posted range in the field's currency and a period it converts into.
 */
function postedMinimumValue(ctx: ValueContext): ValueResult {
  const { spec, profile } = ctx;
  const pay = ctx.pay;
  if (pay?.keepWithinPosted !== true || pay.posted === undefined) return none('no-profile-value');
  const frame = payFrameOf(spec, undefined, pay, profile.address?.country);
  if (!isPayPeriod(frame.period)) return none('no-profile-value');
  const range = postedRangeIn(pay.posted, frame.period, frame.currency ?? '');
  if (range === null || range.lo === null || !(range.lo > 0)) return none('no-profile-value');
  return payFigureValue(spec, { amount: roundPay(range.lo, frame.period), period: frame.period,
    currency: frame.currency }, false);
}

// ── s2 core-gh ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** Where X and Telegram links live, and what a handle there may be (X's 1 to 15, Telegram's 5 to 32 letters, digits or
 *  underscores). */
const HANDLE_LINKS: Readonly<Record<'links.twitter' | 'links.telegram', { host: RegExp; handle: RegExp;
  own: 'x' | 'telegram' }>> = {
  'links.twitter': { host: /^(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x|twitter)\.com\/(?:#!\/)?@?([A-Za-z0-9_]+)\/?(?:[?#].*)?$/i,
    handle: /^[A-Za-z0-9_]{1,15}$/, own: 'x' },
  'links.telegram': { host: /^(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me)\/@?([A-Za-z0-9_]+)\/?(?:[?#].*)?$/i,
    handle: /^[A-Za-z0-9_]{5,32}$/, own: 'telegram' },
};
/** A box that takes a handle rather than a link: its label or help text names a username or a handle, or shows "@",
 *  and no URL, link or profile address. */
const ASKS_HANDLE = /\b(?:user\s?names?|handles?)\b|@/i;
const ASKS_LINK = /\b(?:urls?|links?|web\s?address|profile\s+(?:url|link|address))\b|https?:/i;

/** The handle a stored link names (its path's first part), or the stored text itself when it is a bare handle
 *  ("@name", "name"); null when it is neither. */
function handleOf(link: string, form: (typeof HANDLE_LINKS)[keyof typeof HANDLE_LINKS]): string | null {
  const text = link.trim();
  const bare = text.replace(/^@/, '');
  if (form.handle.test(bare)) return bare;
  const found = form.host.exec(text)?.[1];
  return found !== undefined && form.handle.test(found) ? found : null;
}

/** The profile's X or Telegram link: its own (links.x, links.telegram), else the one link of links.other on that
 *  host; 'several' when links.other holds more than one there. */
function handleLinkOf(category: 'links.twitter' | 'links.telegram', links: Profile['links']):
  { text: string; at: string } | 'several' | null {
  const form = HANDLE_LINKS[category];
  const own = links[form.own]?.trim() ?? '';
  if (own !== '') return { text: own, at: `links.${form.own}` };
  const others = links.other.map((link, index) => ({ link, index }))
    .filter(({ link }) => form.host.test(link.url.trim()));
  if (others.length > 1) return 'several';
  return others.length === 1 ? { text: others[0]!.link.url.trim(), at: `links.other[${others[0]!.index}].url` } : null;
}

/**
 * s2 core-gh (decision 9): an X or Telegram field (screenshot 7 of 2026-11-07: "X username …", "Telegram username …")
 * from the profile's link (handleLinkOf). A box that asks for a username or a handle gets the bare handle
 * (link.handle), "@handle" only when its label or help text shows "@"; any other gets the link as stored. The s2 review
 * (C6): a box that names both ("Telegram/X username (If you don't have a profile, please type N/A)") takes Telegram,
 * then X, and only with neither the N/A its words ask for (resolve.ts).
 */
function handleLinkValue(category: 'links.twitter' | 'links.telegram', spec: FieldSpec, links: Profile['links']):
  ValueResult {
  const label = normalize(spec.label, 'label').key;
  const both = category === 'links.telegram' ? X_LINK.test(label) || /\btwitter\b/.test(label)
    : /\btelegram\b/.test(label);
  const order: Array<'links.twitter' | 'links.telegram'> = both ? ['links.telegram', 'links.twitter'] : [category];
  const tried = order.map((network) => ({ network, found: handleLinkOf(network, links) }));
  const chosen = tried.find(({ found }) => found !== null && found !== 'several');
  if (chosen === undefined) {
    const several = tried.some(({ found }) => found === 'several');
    return none(several ? 'ambiguous-options' : 'no-profile-value', several);
  }
  const found = chosen.found as { text: string; at: string };
  const asked = `${spec.label} ${spec.description}`;
  if (!ASKS_HANDLE.test(asked) || ASKS_LINK.test(asked)) return textValue(found.text, found.at);
  const handle = handleOf(found.text, HANDLE_LINKS[chosen.network]);
  if (handle === null) return none('format-unsupported');
  return textValue(asked.includes('@') ? `@${handle}` : handle, found.at, VALUE_TRANSFORM, 'link.handle');
}

/** What a certification question asks about after the word (s2 core-gh review, C4): "certifications in AWS" → ["aws"];
 *  [] for the generic question ("Do you hold any industry related certifications?"). */
const CERTIFICATION_TOPIC = /\bcertifications?\s+(?:in|for|related\s+to|relevant\s+to|with|on|from|such\s+as|like|including|covering)\s+(.+)$/;
/** Words a topic is read without. */
const TOPIC_FILLER = new Set(['the', 'a', 'an', 'any', 'of', 'and', 'or', 'your', 'our', 'this', 'that', 'such', 'as',
  'like', 'eg', 'e', 'g', 'etc', 'field', 'fields', 'area', 'areas', 'in', 'for', 'to', 'you', 'do', 'have', 'hold']);

function certificationTopic(question: string): string[] {
  const found = CERTIFICATION_TOPIC.exec(normalize(question, 'label').key)?.[1] ?? '';
  return found.split(' ').filter((word) => word.length > 1 && !TOPIC_FILLER.has(word));
}

/** An address's parts in one line: the street lines, the city, the region with the postcode, the country's name. */
function addressText(address: NonNullable<Profile['address']>, vocab: Vocab): string {
  const region = [address.region?.code ?? address.region?.name, address.postalCode].filter((part) => part).join(' ');
  const country = address.country === undefined ? undefined : vocab.countries.byAlpha2(address.country)?.name
    ?? address.country;
  return [address.line1, address.line2, address.city, region, country].map((part) => part?.trim() ?? '')
    .filter((part) => part !== '').join(', ');
}

/**
 * s2 core-gh: a text composed from the profile's parts (compose.text): a whole address in one box (its street and
 * city at least); the person's certifications, joined (a yes or no whether there is any); where they would relocate
 * to, joined for a box, chosen for a list; the education written out, one "School; Degree" line an entry. Nothing is
 * written when a part it needs is missing: an empty list is no answer.
 */
function composedValue(category: FieldCategory, ctx: ValueContext): ValueResult {
  const { spec, profile, vocab } = ctx;
  switch (category) {
    case 'address.full': {
      const address = profile.address;
      if (address?.line1 === undefined || address.city === undefined) return none('no-profile-value', false);
      return textValue(addressText(address, vocab), 'address', VALUE_TRANSFORM, 'compose.text');
    }
    case 'skills.certifications': {
      // s2 core-gh review (C4): the generic question takes them all; one about certifications in a field ("in cloud
      // computing", "related to project management") only those whose names hold its words. 2026-12-17 (the owner's
      // screenshot: "Do you currently hold, or have you ever held, a professional license or certification?", "They
      // should be answered without AI. AI will be used for only matching"): none stored is left for the person
      // (categories.ts PROFILE_INFO_CATEGORIES); certifications whose names hold none of the field's words are a match
      // TailorIT's AI may still make (no-match, plan/answers.ts MATCH_GAPS).
      const names = (profile.certifications ?? []).map((certification) => certification.name.trim())
        .filter((name) => name !== '');
      const topic = certificationTopic(`${spec.label} ${spec.description}`);
      const named = topic.length === 0 ? names : names.filter((name) => {
        const words = new Set(normalize(name, 'label').tokens);
        return topic.every((word) => words.has(word));
      });
      if (names.length === 0) return none('no-profile-value', false);
      if (named.length === 0) return none('no-match');
      return value({ origin: byRule('compose.text', 'certifications'), confidence: VALUE_TRANSFORM, text: named.join('; '),
        choice: { intended: { kind: 'boolean', value: true }, domain: 'polarity' }, check: true });
    }
    case 'preferences.relocationPlaces': {
      const places = (profile.preferences.relocationPlaces ?? []).map((place) => place.trim())
        .filter((place) => place !== '');
      if (places.length === 0) return none('no-profile-value', false);
      const choices = places.map((place): Choice => ({ intended: intendedText(place), domain: 'generic' }));
      return value({ origin: byRule('compose.text', 'preferences.relocationPlaces'), confidence: VALUE_TRANSFORM,
        text: places.join(', '), set: choices, ...(choices.length === 1 ? { choice: choices[0]! } : {}) });
    }
    case 'education.summary': {
      const lines = profile.education.map((entry) => {
        const school = entry.institution.userText.trim() || entry.institution.canonicalName;
        const degree = degreeValue(entry, 'education', vocab);
        return [school, degree.ok ? degree.candidate.text ?? '' : ''].filter((part) => part.trim() !== '').join('; ');
      }).filter((line) => line !== '');
      if (lines.length === 0) return none('no-profile-value', false);
      return value({ origin: byRule('compose.text', 'education'), confidence: VALUE_TRANSFORM,
        text: lines.join(spec.kind === 'textarea' ? '\n' : ' | ') });
    }
    default:
      return none('no-profile-value', false);
  }
}

/** s2 core-gh (decision 8): what a box is given when its own words tell an applicant without the answer to type a
 *  placeholder (types/intent.ts NO_VALUE_PLACEHOLDERS). The page's token only selects one: its characters are never
 *  copied. */
export { NO_VALUE_PLACEHOLDERS, type NoValuePlaceholder } from '../types/intent';

const QUOTE = String.raw`["'‘’“”]?`;
const DONT_HAVE = String.raw`(?:do\s*not|don'?t|dont)\s+have`;
const TYPE_VERB = String.raw`(?:type|write|enter|put|input|use|insert|mark|answer)`;
const TOKEN = String.raw`${QUOTE}(n\/a|na|none)${QUOTE}(?![\w/])`;
/** The instructions (screenshot 7 of 2026-11-07: "(If you don't have a profile, please type N/A)"), on the label or the
 *  help text folded to lower case with plain quotes: "if you don't have one, type N/A", "(N/A if none)", "type N/A if
 *  not applicable", "if none, write None". */
const PLACEHOLDER_INSTRUCTIONS: readonly RegExp[] = [
  new RegExp(String.raw`\bif\s+you\s+${DONT_HAVE}\s+(?:an?\s+|one\b|any\b)?[^.;)]{0,30}?[,)]?\s*(?:then\s+)?(?:please\s+)?${TYPE_VERB}\s+${TOKEN}`),
  new RegExp(String.raw`\bif\s+(?:none|not\s+applicable|n\/a)\s*,?\s*(?:then\s+)?(?:please\s+)?${TYPE_VERB}\s+${TOKEN}`),
  new RegExp(String.raw`\b${TYPE_VERB}\s+${TOKEN}\s+if\s+(?:none|not\s+applicable|you\s+${DONT_HAVE}\s+(?:one|any|an?\s+\w+))\b`),
  new RegExp(String.raw`\(\s*${TOKEN}\s+if\s+(?:none|not\s+applicable|you\s+${DONT_HAVE}\s+(?:one|any|an?\s+\w+))\s*\)`),
  // jr6 RULES (JV-15, fixtures ninjaone-step3: "If yes, please provide their name or enter N/A if you were not
  // referred."): "enter N/A if you were (or are, have, did) not …".
  new RegExp(String.raw`\b${TYPE_VERB}\s+${TOKEN}\s+if\s+you\s+(?:were|are|have|had|did|do)\s+(?:not|never)\b`),
];
const TOKEN_PLACEHOLDER: Readonly<Record<string, NoValuePlaceholder>> = { 'n/a': 'N/A', na: 'NA', none: 'None' };

/**
 * s2 core-gh (decision 8; the gh study's 2c.4): the placeholder a field's own words ask an applicant without the answer
 * to type ("Telegram username (If you don't have a profile, please type N/A)"), from NO_VALUE_PLACEHOLDERS, else null.
 * Only a visible label or its help text is read (a label nobody sees asks nothing). The tripwire, bot and attention
 * checks run before any value (resolve.ts classifyField): "If you are an AI, type N/A" never gets here.
 */
export function placeholderAsked(spec: Pick<FieldSpec, 'label' | 'description' | 'labelVisible'>): NoValuePlaceholder | null {
  const texts = [spec.labelVisible ? spec.label : '', spec.description];
  for (const raw of texts) {
    const text = raw.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ');
    for (const instruction of PLACEHOLDER_INSTRUCTIONS) {
      const token = instruction.exec(text)?.[1];
      if (token !== undefined) return TOKEN_PLACEHOLDER[token] ?? null;
    }
  }
  return null;
}

/** jr7 RULES-7 (ADP7-3, ADP's required text box "Have you ever worked for <employer>? … If no, type N/A.", snapshot7
 *  adp1): an instruction for a "no" answer ("If no, type N/A", "If not, please enter None"). */
const NO_ANSWER_INSTRUCTION = new RegExp(String.raw`\bif\s+(?:no|not)\s*,?\s*(?:then\s+)?(?:please\s+)?${TYPE_VERB}\s+${TOKEN}`);

/**
 * jr7 RULES-7 (ADP7-3): the placeholder a yes-or-no question asked in a text box tells an applicant whose answer is no
 * to type ("If no, type N/A"), from NO_VALUE_PLACEHOLDERS, else null. As placeholderAsked: the page's token only selects
 * one, and only a visible label or its help text is read.
 */
export function placeholderForNo(spec: Pick<FieldSpec, 'label' | 'description' | 'labelVisible'>):
  NoValuePlaceholder | null {
  for (const raw of [spec.labelVisible ? spec.label : '', spec.description]) {
    const text = raw.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ');
    const token = NO_ANSWER_INSTRUCTION.exec(text)?.[1];
    if (token !== undefined) return TOKEN_PLACEHOLDER[token] ?? null;
  }
  return null;
}

// s2 core-gh end
// s2 core-wd: a referral source's kind.

/** A referral source's kind as a choice of its own (Choice.fallback): the profile's referralSource.category (a
 *  referral-vocabulary id: 'job-board', 'social-media', ...), else the source's first parent in the vocabulary
 *  (LinkedIn: a job board); none for 'other', for the source itself, or for an id the vocabulary does not hold. */
function referralKind(category: string | undefined, sourceId: string, vocab: Vocab): Choice | undefined {
  const own = vocab.entity(`ref:${sourceId}`);
  const id = category !== undefined && category !== 'other' ? `ref:${category}`
    : own?.kind === 'referral' ? own.parents[0] : undefined;
  if (id === undefined || id === `ref:${sourceId}`) return undefined;
  const entity = vocab.entity(id);
  return entity?.kind === 'referral' ? { intended: intendedEntity(vocab, 'referral', entity), domain: 'referral' }
    : undefined;
}

/** A phone device type's words as lists write them (Workday's required "Phone Device Type", formField-phoneType in
 *  fixtures/workday/s2-exelixis-state-open; its options were never seen open, so the usual spellings), the first the
 *  one a text box takes. */
const PHONE_TYPE_WORDS: Readonly<Record<PhoneDeviceType, readonly [string, ...string[]]>> = {
  mobile: ['Mobile', 'Cell', 'Cellular', 'Mobile Phone', 'Cell Phone', 'Cellphone', 'Mobile/Cell', 'Personal Mobile'],
  home: ['Home', 'Landline', 'Land Line', 'Home Phone', 'Residence'],
  work: ['Work', 'Business', 'Office', 'Work Phone', 'Business Phone', 'Office Phone'],
};

/** The phone's device type (contact.phone.type); a phone without one is a mobile, decided (VALUE_DERIVED: filled and
 *  marked), since the question is required where it is asked and nearly every applicant gives a mobile. None without a
 *  phone. */
function phoneTypeValue(phone: Profile['contact']['phone'], vocab: Vocab): ValueResult {
  if (phone === undefined) return none('no-profile-value', false);
  const [first, ...rest] = PHONE_TYPE_WORDS[phone.type ?? 'mobile'];
  return value({ origin: fromProfile(phone.type === undefined ? 'contact.phone' : 'contact.phone.type'),
    confidence: phone.type === undefined ? VALUE_DERIVED : VALUE_EXPLICIT, text: first,
    choice: { intended: intendedUnknown('generic', first, rest, vocab), domain: 'generic' } });
}

/** A name's suffix (identity.suffix: "Jr.", "III"), typed as the person wrote it, or chosen from a list by it and its
 *  other spellings ("Jr" and "Junior" for "Jr."). */
function suffixValue(suffix: string | undefined, vocab: Vocab): ValueResult {
  const text = suffix?.trim() ?? '';
  if (text === '') return none('no-profile-value', false);
  const bare = text.replace(/\.$/, '');
  const spelled = SUFFIX_WORDS[bare.toLowerCase()] ?? [];
  return value({ origin: fromProfile('identity.suffix'), confidence: VALUE_EXPLICIT, text,
    choice: { intended: intendedUnknown('generic', text, [bare, `${bare}.`, ...spelled], vocab), domain: 'generic' } });
}

/** The spelled-out forms of the common suffixes. */
const SUFFIX_WORDS: Readonly<Record<string, readonly string[]>> = {
  jr: ['Junior'], sr: ['Senior'], ii: ['2nd', 'The Second'], iii: ['3rd', 'The Third'], iv: ['4th', 'The Fourth'],
};

/** "I have a preferred name" (Workday's formField-preferredCheck): ticked, or answered yes, only when the person's
 *  preferred name is set and is not their first name; otherwise nothing is written on a box (it stays as it is), and
 *  2026-12-13 (the owner: "I have a preferred or chosen name ... should be in profile info") a Yes/No question ("Do you
 *  have a chosen name?") answers No. */
function hasPreferredNameValue(spec: FieldSpec, identity: Profile['identity']): ValueResult {
  const preferred = identity.preferredName?.trim() ?? '';
  const first = identity.firstName.trim();
  if (preferred === '' || preferred.toLowerCase() === first.toLowerCase()) {
    if (spec.kind === 'checkbox' || first === '') return none('no-profile-value', false);
    return yesNoValue(spec, false, fromProfile(preferred === '' ? 'identity.firstName' : 'identity.preferredName'));
  }
  return value({ origin: fromProfile('identity.preferredName'), confidence: VALUE_EXPLICIT, check: true,
    choice: { intended: { kind: 'boolean', value: true }, domain: 'polarity' } });
}

// end s2 core-wd

/** A company's name as two names are compared: folded, without its punctuation and its legal form ("Inc.", "LLC",
 *  "Ltd", "GmbH", "Corp", "AB"). */
export function companyKey(name: string): string {
  return normalize(name, 'label').tokens
    .filter((token) => !/^(?:inc|incorporated|llc|llp|lp|ltd|limited|plc|gmbh|corp|corporation|co|company|sa|ag|bv|nv|ab|oy|aps|kg|pty|pte|sarl|sas|srl|spa)$/.test(token))
    .join(' ');
}

/** Words that point at the posting's own company: "this company", "our organization", "here", "a former employee".
 *  "us" counts only in lower case, as the page wrote it ("the US" is a country). */
const NAMES_THIS_COMPANY = /\b(?:this|our|the\s+same)\s+(?:company|organi[sz]ation|firm|business|employer|group)\b|\bhere\b|\b(?:former|ex|previous|past)\s+employees?\b|\bboomerang\b|\balumn(?:us|a|i|ae)\b/;
const US = /\bus\b/;

/** jr6 RULES (WD-16, JV-12): the words a company's initials leave out ("Bank of America": "BOA" or "BA"). */
const INITIALS_SKIP = new Set(['of', 'and', 'the', 'for', 'at', 'de']);

/** jr6 RULES (WD-16: "RTS" for Resolve Tech Solutions, fixtures resolvetech-source-open; JV-12: "VHL" for Vista Higher
 *  Learning, fixtures jr6-vhl-step1; WD-17: "AEP" for American Electric Power): a company's initials, three letters or
 *  more, of a name of two words or more, every word's or the main words'. */
function initialsOf(company: string): string[] {
  const words = company.split(' ').filter((token) => token !== '');
  if (words.length < 2) return [];
  const every = words.map((word) => word[0]!).join('');
  const main = words.filter((word) => !INITIALS_SKIP.has(word)).map((word) => word[0]!).join('');
  return [...new Set([every, main])].filter((initials) => initials.length >= 3 && /^[a-z]+$/.test(initials));
}

/** Whether a question names the posting's company (its companyKey's words, in order) or points at it ("here", "this
 *  company", "us", "former employee"). jr6 RULES (WD-16, JV-12): or writes its initials in capitals ("Have you
 *  previously been employed by RTS?"). */
export function namesPostingCompany(question: string, company: string): boolean {
  if (NAMES_THIS_COMPANY.test(question.toLowerCase()) || US.test(question)) return true;
  const name = company.split(' ').filter((token) => token !== '');
  const tokens = normalize(question, 'label').tokens;
  if (name.length > 0 && tokens.some((_, at) => name.every((token, offset) => tokens[at + offset] === token))) {
    return true;
  }
  return initialsOf(company).some((initials) => new RegExp(String.raw`(?<![\p{L}\p{N}])${initials.toUpperCase()}`
    + String.raw`(?![\p{L}\p{N}])`, 'u').test(question));
}

/**
 * 2026-12-16 (docs/SPEC-AMENDMENTS.md §65, Milliman's "Are you related to any current Milliman employee or married to
 * any current Milliman employee?"): whether a question names `name` (an employer the person listed) itself: its words
 * (companyKey) in the question's, the first of them capitalised as the page wrote it ("Milliman", never "our target
 * companies" for a Target), or its initials. Never by "this company" or "here", which point at the posting's, nor where
 * the question sets it aside ("other than Milliman").
 */
export function namesListedCompany(text: string, name: string): boolean {
  const words = companyKey(name).split(' ').filter((token) => token !== '');
  if (words.length === 0) return false;
  // A company the question sets aside ("other than Milliman") is none it asks about.
  const question = text.replace(SET_ASIDE, ' ');
  const tokens = normalize(question, 'label').tokens;
  const inQuestion = tokens.some((_, at) => words.every((token, offset) => tokens[at + offset] === token));
  if (inQuestion) {
    const first = new RegExp(String.raw`(?<![\p{L}\p{N}])${words[0]!.replace(/[^\p{L}\p{N}]/gu, '')}(?![\p{L}\p{N}])`,
      'giu');
    if ([...question.matchAll(first)].some((found) => /^\p{Lu}/u.test(found[0]))) return true;
  }
  return initialsOf(companyKey(name)).some((initials) => new RegExp(
    String.raw`(?<![\p{L}\p{N}])${initials.toUpperCase()}(?![\p{L}\p{N}])`, 'u').test(question));
}

/** jr6 RULES (WD-17, Workday's Genworth "Have you or your spouse previously worked for KPMG?"): a question that asks of
 *  someone else besides the person (a spouse, a partner, a relative): theirs (owner Q14), never answered by rule. */
const ALSO_ANOTHER = /\b(?:or|and)\s+(?:your|their|his|her)\s+(?:spouse|partner|husband|wife|family|relatives?|domestic\s+partner|immediate\s+family(?:\s+members?)?)\b|\bspouse\b/i;
/** jr6 RULES (WD-17): the employer a question names by its own capitals after the verb ("worked for KPMG", "a
 *  contractor at Acme Corp"), never an article or a pronoun ("a government agency", "any of our competitors").
 *  2026-12-16 (§65): with what the person was there between ("employed as a Full-Time Employee or Intern at GitHub"). */
const NAMED_EMPLOYER = /\b(?:[Ww]orked|[Ee]mployed|[Cc]ontractor|[Cc]ontracted|[Aa]ppointed|[Ii]nterned)(?:\s+[Aa]s\s+[^?.;]{1,80}?)?\s+(?:[Bb]y|[Ff]or|[Aa]t|[Ww]ith)\s+(?:[Tt]he\s+)?(\p{Lu}[\p{L}\p{N}&.'\u2019-]*(?:\s+(?:\p{Lu}[\p{L}\p{N}&.'\u2019-]*|&|of|and))*)([^?.;]*)/u;
const NOT_A_NAME = /^(?:A|An|The|Any|Our|This|That|These|Those|Your|One|Another|Other|Some|Each|Either|Neither|Us|Me)$/;
/** jr6 RULES R3: a company a question sets aside ("outside of Twitch", "other than GitHub", "excluding …"), to the end
 *  of its clause. */
const SET_ASIDE = /\b(?:outside\s+of|other\s+than|excluding|except(?:\s+for)?|besides|not\s+including)\s+[^?.;,()]*/gi;
/** jr6 RULES (WD-17): companies a name does not settle: its subsidiaries, affiliates, parent or partners. */
const RELATED_COMPANIES = /\b(?:subsidiar(?:y|ies)|affiliat\w*|parent\s+compan\w*|sister\s+compan\w*|partners?|divisions?|brands?)\b/i;

/** 2026-12-09 (D12, Infor's Pinpoint questions "(ex. Koch, Georgia-Pacific, INVISTA, Flint Hills Resources, Molex,
 *  Guardian Industries, SRG Global, etc.)"): an example list in a question's own parentheses, its names as written. */
const EXAMPLE_LIST = /\(\s*(?:ex|e\.?\s?g|eg|i\.?\s?e|ie|for\s+example|such\s+as|including|incl)\b\.?\s*[:,]?\s*([^()]*)\)/gi;
/** D12: the company whose group a question asks about ("an Infor affiliated company", "a Koch affiliate", "a Microsoft
 *  subsidiary"), by its own capitals. */
const GROUP_OF = /\b(?:an?|any|the)\s+(\p{Lu}[\p{L}\p{N}&.'\u2019-]*(?:\s+\p{Lu}[\p{L}\p{N}&.'\u2019-]*)*)\s+(?:affiliat\w*|subsidiar(?:y|ies)|sister\s+compan\w*|group\s+compan\w*)\b/gu;
/** D12: the words an example list's names are separated by, and its "etc.". */
const LIST_SEPARATOR = /\s*(?:[,;/]|\bor\b|\band\b|&)\s*/;
/** 2026-12-16: the words the employers a question lists after the verb are separated by ("Google, Meta or Amazon"). */
const EMPLOYER_SEPARATOR = /\s*(?:,|\bor\b|\/)\s*/;
/** 2026-12-16: an employer at the start of a list's part, by its own capitals ("Meta", "and the Walt Disney Company"). */
const EMPLOYER_AT_START = /^(?:(?:and|&)\s+)?(?:[Tt]he\s+)?(\p{Lu}[\p{L}\p{N}&.'’-]*(?:\s+(?:\p{Lu}[\p{L}\p{N}&.'’-]*|&|of|and))*)/u;
/** 2026-12-16: the posting's company's own group, asked of in its words ("HJF or any of our subsidiaries or
 *  affiliates", "our affiliated companies"). */
const OUR_GROUP = /\bour\s+(?:\w+\s+){0,2}?(?:subsidiar(?:y|ies)|affiliat\w*|sister\s+compan\w*|parent\s+compan\w*|divisions?|brands?)\b/i;

/** An employer's name as a question writes it, without a possessive's "'s" and a trailing "of", "and" or "&". */
function employerName(written: string): string {
  return written.replace(/['’]s$/, '').replace(/\s+(?:of|and|&)$/, '').trim();
}

/**
 * 2026-12-16 (the owner, of Regions' Workday question "Have you previously worked for Regions or any of its
 * affiliates?": "this should be answered without AI. AI will be used for only matching for 1st applier"): the
 * employers a question names, as namedEmployer reads them but without its refusals: one, or several it lists after the
 * verb ("worked for Google, Meta or Amazon"), with its group ("Regions or any of its affiliates") or not, and the
 * company of a group it names by its own capitals ("any Amazon subsidiary"). Never an article or a pronoun ("a
 * government agency", "any of our competitors"). `group`: it asks of a company's subsidiaries, affiliates or the like.
 */
function employersAsked(question: string): NamedCompanies {
  const names: string[] = [];
  const found = NAMED_EMPLOYER.exec(question);
  const first = found === null ? '' : employerName(found[1]!);
  if (found !== null && !NOT_A_NAME.test(first.split(/\s+/)[0]!)) {
    names.push(first);
    // The others it lists right after the first, each by its own capitals, up to the first part that names none.
    const parts = found[2]!.split(EMPLOYER_SEPARATOR);
    if (parts.length > 1 && parts[0]!.trim() === '') {
      for (const part of parts.slice(1)) {
        if (part.trim() === '') continue;
        const next = EMPLOYER_AT_START.exec(part.trim());
        if (next === null || NOT_A_NAME.test(next[1]!.split(/\s+/)[0]!)) break;
        names.push(employerName(next[1]!));
      }
    }
  }
  names.push(...[...question.matchAll(GROUP_OF)].map((match) => match[1]!));
  const unique = names.filter((name, at) => companyKey(name) !== ''
    && names.findIndex((other) => companyKey(other) === companyKey(name)) === at);
  return { names: unique, group: RELATED_COMPANIES.test(question) };
}

/** What a question names besides the posting's company (companiesNamed). */
export interface NamedCompanies {
  /** The companies, as written: the employer it names, the company whose affiliates it asks about, and its example
   *  list's. */
  names: string[];
  /** The question asks about a company's group by an example list: a name it does not list may still belong to it. */
  group: boolean;
}

/**
 * 2026-12-09 (D12: '"previously worked for X or an X affiliate (ex. A, B, C)" is answered from the work history,
 * counting the listed affiliates'): the companies a question asks about by its own words: a company with its
 * affiliates or subsidiaries and the example list of them its parentheses give (the employer it names, the company of
 * the group, every listed name), else the one employer it names (namedEmployer). A company the question sets aside
 * ("other than GitHub") is none of them. Empty when it names none of either.
 */
export function companiesNamed(question: string): NamedCompanies {
  const asked = question.replace(SET_ASIDE, ' ');
  const lists = [...asked.matchAll(EXAMPLE_LIST)];
  if (lists.length > 0 && RELATED_COMPANIES.test(asked)) {
    const outside = asked.replace(EXAMPLE_LIST, ' ');
    const employer = NAMED_EMPLOYER.exec(outside)?.[1]?.replace(/['\u2019]s$/, '').replace(/\s+(?:of|and|&)$/, '')
      .trim();
    const groups = [...outside.matchAll(GROUP_OF)].map((found) => found[1]!);
    const listed = lists.flatMap((found) => found[1]!.split(LIST_SEPARATOR))
      .map((name) => name.replace(/\betc\b\.?/gi, '').replace(/^[\s.,:;-]+|[\s.,:;-]+$/g, '').trim())
      .filter((name) => /\p{Lu}/u.test(name));
    const names = [...(employer !== undefined && !NOT_A_NAME.test(employer.split(/\s+/)[0]!) ? [employer] : []),
      ...groups, ...listed];
    const unique = names.filter((name, at) => companyKey(name) !== ''
      && names.findIndex((other) => companyKey(other) === companyKey(name)) === at);
    if (unique.length > 0) return { names: unique, group: true };
  }
  const one = namedEmployer(asked);
  return { names: one === null ? [] : [one], group: false };
}

/** Whether an employer's name (a profile entry's, a relative's company) is a named company or one of its group
 *  ("Koch Industries" for "Koch"), by companyKey. */
export function sameCompany(name: string, named: string): boolean {
  const own = companyKey(name);
  const key = companyKey(named);
  return own !== '' && key !== '' && (own === key || own.startsWith(`${key} `));
}

/** jr6 RULES (WD-17): the one employer a question names, or null (none, a determiner, several: "Google, Meta or
 *  Amazon", or a name with its subsidiaries or affiliates, which the profile's entries do not settle). */
function namedEmployer(question: string): string | null {
  const found = NAMED_EMPLOYER.exec(question);
  if (found === null || RELATED_COMPANIES.test(question)) return null;
  const name = found[1]!.replace(/['\u2019]s$/, '').replace(/\s+(?:of|and|&)$/, '').trim();
  const first = name.split(/\s+/)[0]!;
  if (NOT_A_NAME.test(first)) return null;
  if (/(?:,|\bor\b|\band\b|\/)\s*(?:the\s+)?\p{Lu}/u.test(found[2]!)) return null;
  return name;
}

/** The employment types of a contingent worker's role; the others (full-time, part-time, an internship) an employee's
 *  (2026-12-16, §63: policy.ts employmentStatusValue; §65: previouslyEmployedValue). */
export const CONTINGENT_TYPES: ReadonlySet<string> = new Set(['contract', 'contract-to-hire', 'temporary', 'seasonal']);
/** 2026-12-16 (§65, Microsoft's "Are you currently or have you previously worked as a contractor / external staff /
 *  vendor (through an agency) on assignment at Microsoft?"): work asked of as a contingent worker's. */
const ASKED_CONTINGENT = /\b(?:contractors?|consultants?|contingent|temporary\s+(?:workers?|staff|employees?)|temps?|external\s+staff|vendors?|through\s+an?\s+(?:staffing\s+)?agency|on\s+assignment|freelance\w*|seasonal)\b/;
/** 2026-12-16 (§65, GitHub's "Have you previously been employed as a Full-Time Employee or Intern at GitHub?"): work
 *  asked of as an employee's. */
const ASKED_EMPLOYEE = /\b(?:full\s+time|part\s+time|regular|permanent)\s+(?:employees?|staff|basis|positions?)\b|\bas\s+an?\s+(?:\w+\s+){0,2}?(?:employee|intern)\b|\binterns?\b/;

/**
 * "Have you worked here before?" (rule screening.previously-employed): yes when an employer of the profile's is the
 * company the posting names (the lookup's company, compared by companyKey), else no. Only for a question that names
 * that company or points at it (namesPostingCompany), or names another employer (WD-17, D12; 2026-12-16 a group in
 * words alone and several). "Have you ever worked for a government agency?" or "at a competitor of ours?" asks
 * something else, which the Phase E review (M3) left to the AI; since 2026-12-16 it is the person's (categories.ts
 * WORK_HISTORY_CATEGORIES). Without the posting's company and an employer named it has no value. A deterministic rule
 * over the profile's own entries (VALUE_TRANSFORM); it names no path, since a profile with no employer answers no.
 */
export function previouslyEmployedValue(profile: Profile, postingCompany: string | undefined,
  question: string): ValueResult {
  // jr6 RULES (WD-17): a question that also asks of a spouse or a relative is theirs too (owner Q14). 2026-12-12: as is
  // one that asks of kin at all (labelRules KIN_NAMED: "Do you have any relatives or close friends employed here?",
  // named so by TailorIT's AI), whose employment the person's own is no answer to.
  if (ALSO_ANOTHER.test(question) || KIN_NAMED.test(normalize(question, 'label').key)) return none('unknown-field', false);
  const at = rolesAtAskedCompany(profile, postingCompany, question);
  if (at === null) return none('unknown-field', false);
  const words = normalize(question, 'label').key;
  // 2026-12-16 (§65): work there asked only as a contingent worker's, or only as an employee's (ASKED_CONTINGENT,
  // ASKED_EMPLOYEE), from each role's employment type (CONTINGENT_TYPES, as policy.ts employmentStatusValue reads it).
  // A role there of no type given is an employee's; asked as a contingent worker's, where no role there says so and one
  // has no type, the person's.
  const contingent = ASKED_CONTINGENT.test(words);
  const employee = ASKED_EMPLOYEE.test(words);
  const ofContingent = (entry: ExperienceEntry) => entry.employmentType !== undefined
    && CONTINGENT_TYPES.has(entry.employmentType);
  let roles = at.roles;
  if (contingent && !employee) {
    roles = at.roles.filter(ofContingent);
    if (roles.length === 0 && at.roles.some((entry) => entry.employmentType === undefined)) {
      return none('low-confidence', true, true);
    }
  } else if (employee && !contingent) roles = at.roles.filter((entry) => !ofContingent(entry));
  // s2 core-gh (s2-horacemann-certify-open question_20182378004): employed there now asks of the current entries only.
  const now = EMPLOYED_NOW.test(words);
  const worked = roles.some((entry) => !now || entry.current);
  const flagged = at.group ? !worked : at.another;
  return value({ origin: { provenance: 'rule', ruleId: 'screening.previously-employed' }, confidence: VALUE_TRANSFORM,
    choice: { intended: { kind: 'boolean', value: worked }, domain: 'polarity' }, check: worked,
    ...(flagged ? { flag: 'filled-low-confidence' as const } : {}) });
}

/**
 * The person's roles at the company a question asks about (previouslyEmployedValue; 2026-12-16, docs/SPEC-AMENDMENTS.md
 * §63, and the status at it: policy.ts employmentStatusValue), or null where it names no employer and points at none.
 * `group`: a company asked with its affiliates and their examples; `another`: a named employer that is not the
 * posting's.
 */
export function rolesAtAskedCompany(profile: Profile, postingCompany: string | undefined, question: string):
  { roles: ExperienceEntry[]; group: boolean; another: boolean } | null {
  const company = postingCompany === undefined ? '' : companyKey(postingCompany);
  // jr6 RULES R3 (JV-13's neighbours: Twitch's "Are you a current employee with Amazon or any Amazon subsidiary (outside
  // of Twitch)?", fixtures/greenhouse/twitch-job; GitHub's "… at Microsoft or a Microsoft subsidiary other than
  // GitHub?", fixtures/icims/githubinc-candidate-questions.frame-1): a company the question sets aside is not the one it
  // asks about.
  const asked = question.replace(SET_ASIDE, ' ');
  // 2026-12-09 (D12, Infor's Pinpoint "Have you previously worked for Infor or an Infor affiliated company (ex. Koch,
  // Georgia-Pacific, …)?"): a company with its affiliates and their example list is answered from the work history,
  // with or without the posting's company: Yes for an entry of any company it names or lists (or of its group: "Koch
  // Industries" for "Koch"), else No, flagged for a look (a group may hold a company its examples leave out).
  const named = companiesNamed(question);
  if (named.group) {
    const posting = company !== '' && namesPostingCompany(asked, company);
    return { group: true, another: false, roles: profile.experience.filter((entry) =>
      (posting && companyKey(entry.company) === company) || named.names.some((name) => sameCompany(entry.company, name))) };
  }
  // jr6 RULES (WD-17: "Have you previously worked for KPMG?" on Genworth's form): another employer the question names is
  // answered from the profile's entries too, Yes only for an entry of that employer, flagged for review. 2026-12-16
  // (the owner, of Regions' Workday question "Have you previously worked for Regions or any of its affiliates?": "this
  // should be answered without AI. AI will be used for only matching for 1st applier"): every employer the question
  // names (employersAsked): one with its group in words alone, whose entries count with its group's ("Regions Bank" for
  // "Regions", as D12's do), and several ("Google, Meta or Amazon"). A named employer whose name begins the posting's,
  // or the posting's its ("Regions" for "Regions Financial Corporation"), or that names it (its initials: "RTS"), is
  // the posting's, unflagged. One that names no employer and points at none ("a government agency", "a competitor of
  // ours") has no value, and is left for the person (categories.ts WORK_HISTORY_CATEGORIES: never TailorIT's AI's).
  const employers = employersAsked(asked);
  const postings = (name: string) => company !== ''
    && (sameCompany(postingCompany!, name) || sameCompany(name, postingCompany!) || namesPostingCompany(name, company));
  const posting = company !== '' && (namesPostingCompany(asked, company) || OUR_GROUP.test(asked)
    || employers.names.some(postings));
  if (!posting && employers.names.length === 0) return null;
  const of = (entry: string, name: string) => (employers.group ? sameCompany(entry, name)
    : companyKey(entry) === companyKey(name));
  return { group: false, another: employers.names.some((name) => !postings(name)),
    roles: profile.experience.filter((entry) => (posting && companyKey(entry.company) === company)
      || employers.names.some((name) => of(entry.company, name))) };
}

/** The value of an education field: its entry's school, degree, field, minor, dates or GPA. */
function educationValue(category: FieldCategory, ctx: ValueContext): ValueResult {
  const { spec, profile, vocab } = ctx;
  const index = entryIndex(spec, profile.education, 'education', ctx.blockEntries);
  if (index === null) return none('no-profile-value', false);
  const entry = profile.education[index]!;
  const at = `education[${index}]`;
  switch (category) {
    case 'education.school': {
      const { institution } = entry;
      return value({ origin: fromProfile(`${at}.institution`), confidence: VALUE_EXPLICIT,
        text: institution.userText.trim() || institution.canonicalName,
        choice: { intended: intendedInstitution(institution, vocab), domain: 'institution' } });
    }
    case 'education.degree':
      // 2026-12-16 (§65): or the kind of school, where the list names kinds of school (schoolKindValue).
      return schoolKindValue(spec, entry, at) ?? degreeValue(entry, `${at}.degree`, vocab);
    case 'education.field':
    case 'education.minor': {
      const field = category === 'education.field' ? entry.degree.field : entry.minor;
      if (field === undefined) return none('no-profile-value', false);
      return value({ origin: fromProfile(category === 'education.field' ? `${at}.degree.field` : `${at}.minor`),
        confidence: VALUE_EXPLICIT, text: field.userText.trim() || field.name,
        choice: { intended: intendedField(field, vocab), domain: 'field' } });
    }
    case 'education.startDate':
    case 'education.endDate': {
      const date = category === 'education.startDate' ? entry.startDate : entry.endDate;
      if (date === undefined) return none('no-profile-value', false);
      return value({ origin: fromProfile(`${at}.${category === 'education.startDate' ? 'startDate' : 'endDate'}`),
        confidence: VALUE_EXPLICIT, date });
    }
    case 'education.gpa':
      return entry.gpa === undefined ? none('no-profile-value', false) : textValue(String(entry.gpa.value), `${at}.gpa`);
    case 'education.current': {
      // "Still Student?" (Ashby's Education block), as "I currently work here" is a job's: ticked for an entry the
      // person still studies at. jr7 RULES-7 R2 (DF7-11, Dayforce's "Not Completed"): there, only one with no end date
      // or a future one.
      const ended = NOT_COMPLETED.test(normalizeLabel(ctx.spec.label)) && entry.endDate !== undefined
        && entry.endDate.y * 12 + (entry.endDate.m ?? 12) < ctx.now.y * 12 + ctx.now.m;
      // 2026-12-16 (§65): or its Yes or No (Paycom's "Currently Enrolled").
      const enrolled = entry.inProgress && !ended;
      return value({ origin: byRule('education.current-checkbox', `${at}.inProgress`), confidence: VALUE_EXPLICIT,
        check: enrolled, choice: { intended: { kind: 'boolean', value: enrolled }, domain: 'polarity' } });
    }
    default:
      return none('no-profile-value', false);
  }
}

/** The value of a work field: its entry's employer, title, place, dates, "I currently work here" or description. */
function experienceValue(category: FieldCategory, ctx: ValueContext): ValueResult {
  const { spec, profile } = ctx;
  const current = category === 'experience.currentCompany' || category === 'experience.currentTitle';
  const index = entryIndex(spec, profile.experience, 'experience', ctx.blockEntries,
    current ? (entry) => entry.current : EMPLOYER_DETAILS.has(category) ? employerDetailEntry(spec) : undefined);
  if (index === null) return none('no-profile-value', false);
  const entry = profile.experience[index]!;
  const at = `experience[${index}]`;
  switch (category) {
    // 2026-12-11 (the owner's "basic information"): the entry's employer details, as the person wrote them.
    case 'experience.website':
      return textValue(entry.website, `${at}.website`);
    case 'experience.phone':
      return textValue(entry.phone, `${at}.phone`);
    case 'experience.supervisorName':
      return personNameValue(spec, entry.supervisor?.name, `${at}.supervisor.name`);
    case 'experience.supervisorTitle':
      return textValue(entry.supervisor?.title, `${at}.supervisor.title`);
    case 'experience.supervisorPhone':
      return textValue(entry.supervisor?.phone, `${at}.supervisor.phone`);
    case 'experience.supervisorEmail':
      return textValue(entry.supervisor?.email, `${at}.supervisor.email`);
    case 'experience.mayContact':
      return entry.mayContact === undefined ? none('no-profile-value', false)
        : yesNoValue(spec, entry.mayContact, fromProfile(`${at}.mayContact`));
    case 'experience.reasonForLeaving':
      return textValue(entry.reasonForLeaving, `${at}.reasonForLeaving`);
    case 'experience.company':
    case 'experience.currentCompany':
      return textValue(entry.company, `${at}.company`);
    case 'experience.title':
    case 'experience.currentTitle':
      return textValue(entry.title, `${at}.title`);
    case 'experience.location':
      return placeValue(entry.location, `${at}.location`);
    case 'experience.description':
      return textValue(entry.description, `${at}.description`);
    case 'experience.startDate':
      return entry.startDate === undefined ? none('no-profile-value', false)
        : value({ origin: fromProfile(`${at}.startDate`), confidence: VALUE_EXPLICIT, date: entry.startDate });
    case 'experience.endDate':
      if (entry.current) return currentEndDate(ctx, at);
      return entry.endDate === undefined ? none('no-profile-value', false)
        : value({ origin: fromProfile(`${at}.endDate`), confidence: VALUE_EXPLICIT, date: entry.endDate });
    // 2026-12-16 (§65): or its Yes or No (Paycom's "Current Employer").
    case 'experience.current':
      return value({ origin: byRule('experience.current-checkbox', `${at}.current`), confidence: VALUE_EXPLICIT,
        check: entry.current, choice: { intended: { kind: 'boolean', value: entry.current }, domain: 'polarity' } });
    default:
      return none('no-profile-value', false);
  }
}

/** 2026-12-11: the employer-detail categories, read from one job entry (experienceValue). */
const EMPLOYER_DETAILS: ReadonlySet<FieldCategory> = new Set<FieldCategory>(['experience.website', 'experience.phone',
  'experience.supervisorName', 'experience.supervisorTitle', 'experience.supervisorPhone', 'experience.supervisorEmail',
  'experience.mayContact', 'experience.reasonForLeaving']);
/** 2026-12-11: a question about a previous employer ("May we contact your previous employers?"). */
const PREVIOUS_EMPLOYER = /\b(?:previous|prior|former|past|last)\s+(?:employers?|supervisors?|managers?|jobs?|positions?|companies)\b/;
/** 2026-12-16: the current job or the latest one, asked as one ("your current or most recent employer", "current/most
 *  recent", normalized "current most recent"). */
const CURRENT_OR_RECENT = /\b(?:current|present)\s+(?:(?:and\s+)?or\s+)?(?:most\s+recent|latest|last|previous|prior|former|past)\s+(?:employers?|supervisors?|managers?|jobs?|positions?|company|companies)\b/;

/** 2026-12-11: the entry an employer detail outside a job's block is about: a previous job's where the question names
 *  one ("May we contact your previous employer?"), else the current job's (else the most recent: entryIndex). */
function employerDetailEntry(spec: FieldSpec): (entry: ExperienceEntry) => boolean {
  const text = normalizeLabel(`${spec.label} ${spec.description}`);
  // 2026-12-16 (the owner: "May MeridianLink contact your CURRENT or MOST RECENT employer?" is the last position's
  // answer): the current job named first, or as one of two ("current or last employer"), is the current job, else the
  // most recent.
  const previous = !CURRENT_OR_RECENT.test(text) && PREVIOUS_EMPLOYER.test(text);
  return previous ? (entry) => !entry.current : (entry) => entry.current;
}

// ── 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
// profiles. They will be fetched from resume."): a role's description, as the run's resume gives it ─────────────────

/** A role description's path in the profile the run fills from. */
const ROLE_DESCRIPTION_PATH = /^experience\[\d+\]\.description$/;
/** A bullet's marker at the start of a description's line: "- ", as TailorIT writes a resume's bullets, or "• ", "* ",
 *  "– ". */
const BULLET_MARKER = /^[-•*–]\s+/;
/** A line that ends a sentence or a clause already: what follows it on one line comes after a space, not after '; '. */
const ENDS_CLAUSE = /[.!?;:]$/;

/** 2026-12-15: whether a value is a role's description from the profile the run fills from (the run's resume's): its
 *  lines follow the box it goes into, and it has shorter forms (descriptionForms). */
export function isRoleDescription(origin: ValueOrigin | null | undefined): boolean {
  return origin?.provenance === 'profile' && ROLE_DESCRIPTION_PATH.test(origin.path);
}

/** 2026-12-15: a description's lines on one line, each bullet's marker dropped: joined with '; ', or with a space after
 *  a line that ends a sentence or a clause ("Built the shop. Cut costs 20%; Led a team of four"). */
function oneLine(lines: readonly string[]): string {
  let text = '';
  for (const line of lines) {
    const bare = line.trim().replace(BULLET_MARKER, '').trim();
    if (bare === '') continue;
    text = text === '' ? bare : `${text}${ENDS_CLAUSE.test(text) ? ' ' : '; '}${bare}`;
  }
  return text;
}

/**
 * 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
 * profiles. They will be fetched from resume."): a role's description as a box of `kind` takes it: the whole first,
 * then its shorter forms, longest first (plan/frame.ts writes the first that fits a box's maxLength). A text area keeps
 * its lines; any other box takes one line (oneLine), since a one-line box drops line breaks and would read back
 * otherwise. A shorter form keeps the paragraph (the lines before the first bullet) and the leading bullets, dropping
 * whole trailing lines, as a place takes its shorter form: never a line cut. A description of one line, or one with no
 * bullet after its paragraph, has none; an empty one has no form at all.
 */
export function descriptionForms(description: string, kind: FieldKind): string[] {
  const lines = description.replace(/\r\n?/g, '\n').trim().split('\n');
  if (lines.every((line) => line.trim() === '')) return [];
  const firstBullet = lines.findIndex((line) => BULLET_MARKER.test(line.trim()));
  // The last line the shortest form keeps: the paragraph's last (or, with none before it, the first bullet); with no
  // bullet at all, the paragraph is the whole description.
  let least = firstBullet === -1 ? lines.length - 1 : firstBullet;
  for (let at = firstBullet - 1; at >= 0; at -= 1) {
    if (lines[at]!.trim() !== '') {
      least = at;
      break;
    }
  }
  const forms: string[] = [];
  for (let last = lines.length - 1; last >= least; last -= 1) {
    if (lines[last]!.trim() === '') continue;
    const kept = lines.slice(0, last + 1);
    forms.push(kind === 'textarea' ? kept.join('\n').trimEnd() : oneLine(kept));
  }
  return forms;
}

/** 2026-12-11: a yes or no the profile holds: chosen by its polarity, ticked for yes, typed as "Yes" or "No" into a
 *  text box. */
function yesNoValue(spec: FieldSpec, answer: boolean, origin: ValueOrigin): ValueResult {
  if (spec.kind === 'text' || spec.kind === 'textarea') {
    return value({ origin, confidence: VALUE_EXPLICIT, text: answer ? 'Yes' : 'No' });
  }
  return value({ origin, confidence: VALUE_EXPLICIT, choice: { intended: { kind: 'boolean', value: answer },
    domain: 'polarity' }, check: answer });
}

/** 2026-12-11: another person's name (a supervisor's, a reference's) as the label asks for it: the whole, or its first
 *  or last word for a "First Name" or "Last Name" box (name.split). */
function personNameValue(spec: FieldSpec, name: string | undefined, at: string): ValueResult {
  const whole = name?.trim() ?? '';
  const words = whole.split(/\s+/).filter((word) => word !== '');
  const part = namePartAsked(normalizeLabel(spec.label));
  if (part === 'full' || words.length < 2) return textValue(whole, at);
  const text = part === 'first' ? words[0]! : words[words.length - 1]!;
  return textValue(text, at, VALUE_TRANSFORM, 'name.split');
}

// ── 2026-12-11 (the owner's "basic information"): the references ────────────────────────────────────────────────

/** The reference a field is about: the one its label or section numbers (labelRules referenceField), else its block's,
 *  else its place among its kind (ValueContext.referenceAt), else the first. */
function referenceIndex(spec: FieldSpec, ctx: ValueContext): number {
  return referenceField(normalizeLabel(spec.label), spec.section.id)?.index ?? spec.section.block ?? ctx.referenceAt ?? 0;
}

/** One reference written out on a line: its name, title, company, relationship, phone and email, as given. */
function referenceLine(reference: Reference): string {
  const role = [reference.title, reference.company].filter((part) => part !== undefined).join(', ');
  return [reference.name, role, reference.relationship, reference.phone, reference.email]
    .filter((part): part is string => part !== undefined && part !== '').join(' | ');
}

/** 2026-12-11: a reference's field: its name (or the part the label asks), relationship, company, title, phone, email
 *  or years known from the profile's reference the field is about; the references written out (reference.list), one
 *  per line, or the one its label numbers. Nothing when the profile holds no such reference or part: never an AI's. */
function referenceValue(category: FieldCategory, ctx: ValueContext): ValueResult {
  const references = ctx.profile.references ?? [];
  if (references.length === 0) return none('no-profile-value', false);
  if (category === 'reference.list') {
    const numbered = referenceField(normalizeLabel(ctx.spec.label), ctx.spec.section.id)?.index ?? null;
    if (numbered !== null) {
      const one = references[numbered];
      return one === undefined ? none('no-profile-value', false)
        : value({ origin: byRule('compose.text', `references[${numbered}]`), confidence: VALUE_TRANSFORM,
          text: referenceLine(one) });
    }
    const lines = references.map((reference, at) => `${at + 1}. ${referenceLine(reference)}`);
    const text = ctx.spec.kind === 'textarea' ? lines.join('\n') : lines.join('; ');
    return value({ origin: byRule('compose.text', 'references'), confidence: VALUE_TRANSFORM, text });
  }
  const index = referenceIndex(ctx.spec, ctx);
  const reference = references[index];
  if (reference === undefined) return none('no-profile-value', false);
  const at = `references[${index}]`;
  switch (category) {
    case 'reference.name':
      return personNameValue(ctx.spec, reference.name, `${at}.name`);
    case 'reference.relationship':
      return textValue(reference.relationship, `${at}.relationship`);
    case 'reference.company':
      return textValue(reference.company, `${at}.company`);
    case 'reference.title':
      return textValue(reference.title, `${at}.title`);
    case 'reference.phone':
      return textValue(reference.phone, `${at}.phone`);
    case 'reference.email':
      return textValue(reference.email, `${at}.email`);
    case 'reference.yearsKnown': {
      const years = reference.yearsKnown;
      if (years === undefined) return none('no-profile-value', false);
      return value({ origin: fromProfile(`${at}.yearsKnown`), confidence: VALUE_EXPLICIT, text: String(years),
        choice: { intended: { kind: 'number', value: years, unit: 'years' }, domain: 'number' } });
    }
    default:
      return none('no-profile-value', false);
  }
}

// jr7 RULES-7 (ICIMS7-05, iCIMS's arc-onesolutions "End Date (If presently employed put today's date)" month, day and
// year, required in every employment block, snapshot7 iCIMS1; Jobright's filterIcimsOptionalEndDateRecord drops an end
// date only for an optional field, and names "leave blank if current employer": cited).
/** A current job's end date the field's own words ask for as today ("If presently employed put today's date"). */
const TODAY_IF_CURRENT = /\bif\s+(?:you\s+are\s+)?(?:presently|currently|still)\s+(?:employed|working)\b(?:\s+\w+){0,6}?\s+(?:today\s?s|current|present)\s+date\b|\b(?:today\s?s|current|present)\s+date\s+if\s+(?:you\s+are\s+)?(?:presently|currently|still)\s+(?:employed|working)\b/;
/** One the field's words ask to leave blank ("Leave blank if current employer"). */
const BLANK_IF_CURRENT = /\bleave\s+(?:(?:it|this|this\s+field)\s+)?(?:blank|empty)\s+if\s+(?:this\s+is\s+)?(?:(?:your|the|a)\s+)?(?:current|present)\b|\bleave\s+(?:(?:it|this|this\s+field)\s+)?(?:blank|empty)\s+if\s+(?:you\s+are\s+)?(?:presently|currently|still)\s+(?:employed|working)\b/;

/**
 * jr7 RULES-7 (ICIMS7-05): a current job's end date. Today (day precision) where the field's own words say so; left
 * empty where they say to leave it blank, or where the block shows an "I currently work here" box (steps' planCurrentJob
 * ticks it); today, flagged for a look, where the field is required and says neither; else left empty as before.
 * Today is the current entry's own end, laid out as a date (its origin: the entry's `current`, date.format).
 */
function currentEndDate(ctx: ValueContext, at: string): ValueResult {
  const words = `${ctx.spec.label} ${ctx.spec.description}`.toLowerCase().replace(/[^a-z0-9]+/g, ' ');
  if (BLANK_IF_CURRENT.test(words)) return none('end-date-not-applicable', false);
  const origin = fromProfile(`${at}.current`, 'date.format');
  if (TODAY_IF_CURRENT.test(words)) return value({ origin, confidence: VALUE_EXPLICIT, date: ctx.now });
  if (ctx.spec.required && ctx.currentBox !== true) {
    return value({ origin, confidence: VALUE_DERIVED, date: ctx.now, flag: 'filled-low-confidence' });
  }
  return none('end-date-not-applicable', false);
}

// ── jr6 RULES (FIXPLAN §6.3 R1): the values of the eight platform audits' categories ─────────────────────────────

/** jr7 RULES-7 R4: a second email ("Secondary Email", "Alternate email address", "Email 2"), by its label or its name
 *  or id, which the profile's one email never fills. */
const SECOND_EMAIL_LABEL = /\b(?:secondary|alternate|alternative|alt|additional|second|2nd|backup|another|other)\s+(?:e\s?mail|email)\b|\be\s?mail\s+(?:address\s+)?(?:2|two)\b/;
const SECOND_EMAIL_ID = /secondary_?e_?mail|alternat\w*_?e_?mail|alt_?e_?mail|e_?mail_?2(?:[_ ]|$)|other_?e_?mail|additional_?e_?mail|backup_?e_?mail/;
/** 2026-12-13 (the review): a second phone ("Secondary Phone", "Phone 2"), by its label, or by its name or id in words
 *  ("SecondaryPhone", "alternatePhone", "other_phone", never "mother_phone"): never a bare "phone2", which may be the
 *  middle part of a split number. */
const SECOND_PHONE_LABEL = /\b(?:secondary|alternate|alternative|alt|additional|second|2nd|backup|another|other)\s+(?:(?:tele)?phone|mobile|cell)\b|\b(?:(?:tele)?phone|mobile|cell)\s+(?:(?:number|no)\s+)?(?:2|two)$/;
const SECOND_PHONE_ID = /(?:secondary|alternat\w*|additional|backup|second)_?(?:tele)?(?:phone|mobile|cell)|(?:^|[_ ])(?:alt|other)_?(?:tele)?(?:phone|mobile|cell)/;
/** jr7 RULES-7 R4: a work phone ("Work Phone", "Business phone number", "Office telephone"), by its label or its name or
 *  id. */
const WORK_PHONE_LABEL = /\b(?:work|business|office)\s+(?:tele)?phone\b|\bphone\s+(?:number\s+)?\(?(?:work|business|office)\)?$/;
const WORK_PHONE_ID = /(?:^|[_ ])(?:work|business|office)_?(?:tele)?phone(?:[_ ]|$)/;

/** jr7 RULES-7 R4: whether a contact field's own label (normalized) or its name and id name it so. */
function secondContact(spec: FieldSpec, label: RegExp, id: RegExp): boolean {
  return label.test(normalizeLabel(spec.label)) || id.test(nameIdText(spec.nameAttr, spec.idAttr));
}

/** ICIMS-09, O7: the home address's categories, which a job's or a school's own block never takes (labelRules
 *  entryOf): ClearCompany's and iCIMS's employer blocks hold an Address and a City of the employer's. */
const HOME_PLACE_CATEGORIES: ReadonlySet<FieldCategory> = new Set<FieldCategory>(['address.line1', 'address.line2',
  'address.city', 'address.region', 'address.postalCode', 'address.country', 'address.full', 'address.county',
  'address.lookup', 'location.current',
  // 2026-12-13: the home address's third line.
  'address.line3']);
/** jr7 RULES-7 R3 (safety; DFPC-7 P2, Dayforce's "Employer Phone Number" in each Employment block, snapshot7
 *  dayforce1): the person's own phone, its country code and email, which a job's or a school's own block never takes:
 *  there they are the employer's or the school's, the person's (or an AI's where the posting allows) to give. */
const OWN_CONTACT_CATEGORIES: ReadonlySet<FieldCategory> = new Set<FieldCategory>(['contact.phone',
  'contact.phoneCountry', 'contact.email',
  // 2026-12-13: the person's second phone and email.
  'contact.altPhone', 'contact.altEmail']);

/** A region as a place part: typed by its code (else its name), chosen in its country's list. */
function regionValue(region: { code?: string; name: string } | undefined, country: string | undefined, at: string,
  vocab: Vocab): ValueResult {
  if (region === undefined) return none('no-profile-value', false);
  const text = region.code ?? region.name;
  return value({ origin: fromProfile(at), confidence: VALUE_EXPLICIT, text,
    choice: { intended: intendedRegion(region, country, text, vocab), domain: 'region' } });
}

/** A country as a place part: typed by its name, chosen as a country. */
function countryValue(country: string | undefined, at: string, vocab: Vocab): ValueResult {
  if (country === undefined) return none('no-profile-value', false);
  return value({ origin: fromProfile(at), confidence: VALUE_EXPLICIT, text: vocab.countries.byAlpha2(country)?.name
    ?? country, choice: { intended: intendedCountry(country, country, vocab), domain: 'country' } });
}

/**
 * ICIMS-09, O7: a job's or a school's City, State/Region or Country, from that entry's own place (a job's location, a
 * school's institution), never the home address. A block the plan assigned no entry, or past the profile's entries,
 * gets nothing.
 */
function entryPlaceValue(category: FieldCategory, ctx: ValueContext): ValueResult {
  const { spec, profile, vocab } = ctx;
  const part = category.slice(category.indexOf('.') + 1);
  if (category.startsWith('experience.')) {
    const index = entryIndex(spec, profile.experience, 'experience', ctx.blockEntries);
    // 2026-12-15: the role's street address (absent: the person's, never the home address nor an AI's).
    if (index !== null && part === 'address') {
      return textValue(profile.experience[index]!.address, `experience[${index}].address`);
    }
    const place = index === null ? undefined : profile.experience[index]!.location;
    if (index === null || place === undefined) return none('no-profile-value', false);
    const at = `experience[${index}].location`;
    if (part === 'city') return textValue(place.city, `${at}.city`);
    if (part === 'region') return regionValue(place.region, place.country, `${at}.region`, vocab);
    return countryValue(place.country, `${at}.country`, vocab);
  }
  const index = entryIndex(spec, profile.education, 'education', ctx.blockEntries);
  if (index === null) return none('no-profile-value', false);
  const { institution } = profile.education[index]!;
  const at = `education[${index}].institution`;
  if (part === 'city') return textValue(institution.city, `${at}.city`);
  if (part === 'region') {
    const region = institution.region?.trim() ?? '';
    return region === '' ? none('no-profile-value', false) : regionValue({ ...(/^[A-Z]{2}$/.test(region)
      ? { code: region } : {}), name: region }, institution.country, `${at}.region`, vocab);
  }
  return countryValue(institution.country, `${at}.country`, vocab);
}

/** workday-new-1: a form's own language (Workday's disability form "Language", "Language of this form"): English, the
 *  language the rule read the label in, where the list offers it (form.language); never the person's languages. */
function formLanguageValue(spec: FieldSpec, vocab: Vocab): ValueResult {
  if (spec.options !== 'lazy' && !spec.options.some((option) => /^english\b/.test(normalizeLabel(option.label)))) {
    return none('no-match', false);
  }
  const english = vocab.languages.byCode('en');
  return value({ origin: { provenance: 'rule', ruleId: 'form.language' }, confidence: VALUE_TRANSFORM, text: 'English',
    choice: { intended: english ? intendedEntity(vocab, 'language', english, 'English')
      : intendedText('English'), domain: english ? 'language' : 'generic' } });
}

/** jr7 RULES-7 R2 (WD7V-02, Workday's aristocrat "What is your preferred language for written communications?",
 *  snapshot7 workday1): the person's native language (their only one, where they list one), chosen where the list offers
 *  it, as formLanguageValue chooses English; none otherwise (the AI classifies nothing here: a profile category). */
function preferredLanguageValue(profile: Profile, vocab: Vocab): ValueResult {
  const native = profile.languages.filter((language) => language.proficiency === 'native');
  const chosen = native.length === 1 ? native[0] : profile.languages.length === 1 ? profile.languages[0] : undefined;
  if (chosen === undefined) return none('no-profile-value', false);
  const at = `languages[${profile.languages.indexOf(chosen)}]`;
  const entity = chosen.code === undefined ? undefined : vocab.languages.byCode(chosen.code);
  return value({ origin: fromProfile(at), confidence: VALUE_EXPLICIT, text: chosen.name,
    choice: { intended: entity ? intendedEntity(vocab, 'language', entity, chosen.name) : intendedText(chosen.name),
      domain: entity ? 'language' : 'generic' } });
}

/** ICIMS-08: the other spellings of an address search's "Enter manually" option (Jobright's ./operations picks the
 *  result `#result-selectable_<id>_-2` "enter manually", cited as a fact). */
const ENTER_MANUALLY = ['Enter address manually', 'Enter it manually', 'Enter manually instead', 'Manual entry',
  'Enter manual address', 'Manually enter address'];

/** ICIMS-08: iCIMS's address search (its dropdown, name …PersonProfileFields.AddressStreet1): its "Enter manually" is
 *  chosen when the profile holds a street, which the box it reveals then takes as the street (address.line1); a street
 *  is never typed into the search itself. */
function addressLookupValue(profile: Profile, vocab: Vocab): ValueResult {
  if ((profile.address?.line1?.trim() ?? '') === '') return none('no-profile-value', false);
  return value({ origin: byRule('address.enter-manually', 'address.line1'), confidence: VALUE_TRANSFORM,
    choice: { intended: intendedUnknown('generic', 'Enter manually', ENTER_MANUALLY, vocab), domain: 'generic' } });
}

/** The words a county's name is written with or without ("Travis County", "Orleans Parish", "Nome Census Area"). */
const COUNTY_SUFFIX = /\s+(?:county|parish|borough|census\s+area|municipality|city\s+and\s+borough)$/i;

/**
 * JV-3, WD-26, ADP-14, O3: a county as a list chooses it, matched with or without its County, Parish, Borough or
 * Census Area ("Travis" and "Travis County" alike). 2026-12-13 (the owner's decision: County, "Type it once"): the
 * profile's own county (address.county); with none the question is skipped, and never sent to an AI (address.county is
 * a personal detail, categories.ts PERSONAL_DETAIL_CATEGORIES).
 */
export function countyChoice(county: string, vocab: Vocab): Choice {
  const base = county.trim().replace(COUNTY_SUFFIX, '');
  const spellings = [base, `${base} County`, `${base} Parish`, `${base} Borough`, `${base} Census Area`];
  const intended = intendedUnknown('generic', county.trim(), spellings, vocab);
  // 2026-12-13 (the owner's spec: "Travis" = "Travis County"; the review: such an option was chosen at the alias stage,
  // flagged for the person): each spelling is the county as the person typed it, matched as exactly.
  return { intended: intended.kind !== 'entity' ? intended : { ...intended,
    surfaces: intended.surfaces.map((surface) => (surface.tier === 'curated' ? { ...surface, tier: 'primary' } : surface)) },
  domain: 'generic' };
}

/** JV-15, ADP-19, U-11: the referral sources that may name a person at the company (an employee's referral, a friend,
 *  a recruiter), and the person's own text, which no rule reads. */
const PERSON_SOURCES: ReadonlySet<string> = new Set(['employee-referral', 'friend', 'recruiter', 'other']);

/** JV-15, ADP-19, U-11: whether a current employee referred the person ("Were you referred to this role by a current
 *  NinjaOne employee?", "Did any of our employees inform you about this position?"): No when the profile's referral
 *  source is none that could name someone at the company (a job board, a site, an advertisement, …); otherwise, or
 *  with no source, nothing. */
function employeeReferredValue(profile: Profile): ValueResult {
  // 2026-12-11 (the owner: "Are you referred by employee -> Auto-No/leave for you"): the person's own choice decides.
  const chosen = profile.preferences.referredByEmployee;
  if (chosen === 'leave') return none('left-for-you', true, true);
  if (chosen === 'no') {
    return value({ origin: fromProfile('preferences.referredByEmployee'), confidence: VALUE_EXPLICIT,
      choice: { intended: { kind: 'boolean', value: false }, domain: 'polarity' }, check: false });
  }
  const source = profile.referralSource;
  // A source that names a person (an employee's referral, a friend) is the profile's default for every application,
  // never proof that an employee of this company referred them: no answer, the person's (2026-12-16: never the AI's
  // guess any more, categories.ts PROFILE_INFO_CATEGORIES).
  if (source === undefined || PERSON_SOURCES.has(source.id)
    || (source.category !== undefined && PERSON_SOURCES.has(source.category))) return none('no-profile-value', false);
  return value({ origin: byRule('referral.not-employee', 'referralSource'), confidence: VALUE_TRANSFORM,
    choice: { intended: { kind: 'boolean', value: false }, domain: 'polarity' }, check: false });
}

/** JV-5: an option that states a qualification ("3. Experience with relational databases (such as PostgreSQL and
 *  MySQL)", "1. Associate or bachelor's degree …"): a sentence of three words or more about experience, a degree,
 *  years, knowledge or a skill. */
const QUALIFICATION = /\b(?:experience[ds]?|degrees?|years?|knowledge|familiar\w*|proficien\w*|certif\w*|background|skills?|understanding|ability|working)\b/;
/** The words each degree level is named by in a qualification. */
const DEGREE_WORDS: Readonly<Partial<Record<EducationEntry['degree']['level'], RegExp>>> = {
  highSchool: /\bhigh\s+school\b|\bged\b/,
  associate: /\bassociates?\s+(?:degree|of)\b|\bassociates?\b(?=.*\bdegree\b)/,
  bachelor: /\bbachelors?\b|\bbaccalaureate\b|\bundergraduate\s+degree\b/,
  master: /\bmasters?\b|\bgraduate\s+degree\b/,
  doctorate: /\bdoctorates?\b|\bdoctoral\b|\bph\s?d\b/,
  professional: /\b(?:mba|jd|md|professional\s+degree)\b/,
};

/** A whole word or phrase of the person's own in a text, whatever its case and its marks ("PostgreSQL", "C++"). */
function namesWhole(text: string, word: string): boolean {
  const escaped = word.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return escaped !== '' && new RegExp(String.raw`(?<![\p{L}\p{N}])${escaped}(?![\p{L}\p{N}+#])`, 'iu').test(text);
}

// jr6 fix (revD-02): what else a qualification states, each of which must hold before it is ticked.

/** A count of years ("10+ years of experience …", "at least 3 years", "3-5 years"), as normalizeLabel writes it (the
 *  least captured). */
const YEARS_STATED = /\b(\d{1,2})(?:\s+(?:to\s+)?\d{1,2})?\s+(?:or\s+more\s+|plus\s+)?years?\b/g;
/** A certification, a licence or a clearance an option names ("Active Certified Kubernetes Administrator (CKA)
 *  certification"). */
const CREDENTIAL = /\bcertif(?:ied|icates?|ications?)\b|\blicen[cs](?:e|ed|es|ure)\b|\bclearances?\b/;
/** An example clause ("(such as PostgreSQL and MySQL)", "e.g. Chef or Puppet", "including Go"): its items illustrate
 *  what stands before it, any one of which the person may hold. */
const EXAMPLES = /\(\s*(?:such\s+as|e\.?\s?g\.?|eg|including|includes|like|for\s+example|ex\.?)\b[^)]*\)|\b(?:such\s+as|e\.\s?g\.|including|for\s+example)\s+[^;.()]*/gi;
/** Where a list of tools stops and the claim around it goes on: the words that introduce what is held. */
const LIST_BREAK = /[;:.()]|\s(?:with|in|using|of|on|for|at|to|from|across|via|by|through)\s/;
/** The words an item of a list is written around, which name nothing held. */
const ITEM_FILLER = /\b(?:experience[ds]?|knowledge|familiarity|proficiency|expertise|skills?|background|understanding|working|hands|strong|solid|deep|good|excellent|basic|advanced|demonstrated|proven|professional|practical|technical|the|a|an|any|other|related|similar|tools?|technologies|technology|frameworks?|platforms?|languages?)\b/g;
/** A degree's field as an option names it ("degree in Computer Science or a related field", "BS in Accounting,
 *  Finance"), on the option's lower-cased text with its commas: the fields up to the clause's end. */
const DEGREE_FIELD = /\b(?:degree|diploma|bachelor(?:'|’)?s?|master(?:'|’)?s?|associate(?:'|’)?s?|doctorate|ph\.?\s?d\.?|b\.?\s?sc?\.?|b\.?\s?a\.?|m\.?\s?sc?\.?|m\.?\s?a\.?|mba)\s+(?:\([^)]*\)\s+)?(?:of\s+(?:science|arts)\s+)?in\s+([^;.()]+)/;
/** A field the option names that no profile value settles ("a related field", "a technical discipline", "STEM"). */
const GENERIC_FIELD = /\b(?:related|similar|relevant|equivalent|comparable|technical|quantitative|stem|other|any|applicable|appropriate)\b/;

/** The fields of study an option asks a degree in ("computer science" of "… degree in Computer Science or a related
 *  field"), as normalized words; [] when it names none, or only fields no profile value settles. */
function degreeFieldsAsked(label: string): string[] {
  const asked = DEGREE_FIELD.exec(label.toLowerCase())?.[1] ?? '';
  const parts: string[] = [];
  for (const part of asked.split(/\s*,\s*|\s+(?:or|and|&)\s+|\s*\/\s*/)) {
    // The fields end where the claim goes on ("… and 3 years of experience").
    if (/\d|\byears?\b|\bexperience\b/.test(part)) break;
    const key = normalizeLabel(part.replace(/^(?:a|an|the)\s+/, ''));
    if (key !== '' && !GENERIC_FIELD.test(key) && !/^(?:field|discipline|area|subject|major)s?$/.test(key)) parts.push(key);
  }
  return parts;
}

/** Whether one of the person's completed education entries is of a level the option names and in a field it names
 *  ("Bachelor's degree in Accounting, Finance or a related field" is no Computer Science graduate's); true when the
 *  option names neither. */
function degreeHolds(label: string, entries: readonly EducationEntry[]): boolean {
  const words = normalizeLabel(label);
  const levels = Object.entries(DEGREE_WORDS).filter(([, re]) => re.test(words)).map(([level]) => level);
  const parts = degreeFieldsAsked(label);
  if (levels.length === 0 && parts.length === 0) return true;
  const held = levels.length === 0 ? entries : entries.filter((entry) => levels.includes(entry.degree.level));
  if (held.length === 0) return false;
  if (parts.length === 0) return true;
  return held.some((entry) => {
    const field = entry.degree.field;
    const names = field === undefined ? [] : [field.name, field.userText, ...field.aliases].map((name) => normalizeLabel(name))
      .filter((name) => name !== '');
    return names.some((name) => parts.some((part) => namesWhole(name, part) || namesWhole(part, name)));
  });
}

/** Whether a count of years an option states holds: the person's experience reaches it in what it names, the skills
 *  it names (entries whose title or description names one) or the work it names after the count (entries whose titles
 *  name it, as the years-in rule reads them: titleNames); a count with nothing named after it needs the whole of the
 *  person's experience to reach it. */
function yearsHold(label: string, profile: Profile, skills: readonly string[], now: Ymd): boolean {
  const words = normalizeLabel(label);
  const counts = [...words.matchAll(YEARS_STATED)];
  if (counts.length === 0) return true;
  const total = yearsOfExperience(profile.experience, now);
  if (total === null) return false;
  return counts.every((count) => {
    const asked = Number(count[1]);
    if (total < asked) return false;
    const naming = profile.experience.filter((entry) => skills.some((skill) => namesWhole(entry.title, skill)
      || namesWhole(entry.description ?? '', skill)));
    if (skills.length > 0 && (yearsOfExperience(naming, now) ?? 0) >= asked) return true;
    const after = words.slice((count.index ?? 0) + count[0].length).split(/\s+(?:and|or|plus|with)\s+/)[0] ?? '';
    const subject = after.replace(ITEM_FILLER, ' ').split(' ')
      .filter((word) => word !== '' && !ROLE_FILLER.has(word) && !/^(?:of|in|as|on|at|for|running|building|developing|managing|using|leading|production|work|years?)$/.test(word));
    if (subject.length === 0) return skills.length === 0;
    return (yearsOfExperience(profile.experience.filter((entry) => titleNames(entry.title, subject)), now) ?? 0)
      >= asked;
  });
}

/** Whether a certification, licence or clearance an option names is one the person lists (never a clearance: the
 *  sensitive part is never read for a checklist). */
function credentialHolds(label: string, profile: Profile): boolean {
  const lower = label.toLowerCase();
  if (!CREDENTIAL.test(lower)) return true;
  if (/\bclearances?\b/.test(lower)) return false;
  return (profile.certifications ?? []).some((certification) => namesWhole(label, certification.name));
}

/** Whether every tool an option joins with "and" to one of the person's skills is held too ("Experience with
 *  Kubernetes and Terraform" is no Kubernetes user's alone); a list joined with "or" asks only one, and an example
 *  clause ("such as PostgreSQL and MySQL") illustrates, so its items are left out first. */
function listHolds(label: string, profile: Profile): boolean {
  const own = normalizeLabel([...profile.skills, ...profile.experience.flatMap((entry) => [entry.title,
    entry.description ?? ''])].join(' | '));
  const core = label.toLowerCase().replace(EXAMPLES, ' ');
  for (const segment of core.split(new RegExp(LIST_BREAK.source, 'g'))) {
    if (!profile.skills.some((skill) => namesWhole(segment, skill))) continue;
    if (/\bor\b|\band\s*\/\s*or\b/.test(segment) || !/\band\b|&/.test(segment)) continue;
    for (const item of segment.split(/\s*,\s*|\s+(?:and|&)\s+|\s*&\s*/)) {
      const words = normalizeLabel(item).replace(ITEM_FILLER, ' ').replace(/\s+/g, ' ').trim();
      if (words === '' || Object.values(DEGREE_WORDS).some((re) => re.test(words))) continue;
      if (!profile.skills.some((skill) => namesWhole(item, skill)) && !namesWhole(own, words)) return false;
    }
  }
  return true;
}

/**
 * JV-5 (VHL's "Please select the education, skills and/or experience that you currently possess", fixtures
 * jr6-vhl-step3-filled): a checkbox group (or a list that takes several) whose options are qualification sentences
 * ticks, flagged, only the options naming one of the person's skills, or a degree they hold, as a whole word; the rest
 * stays for the person (owner question 12: a multi-choice AI answer). Undefined for any other field (the skills are
 * then chosen as before); none when no option names one. jr6 fix (revD-02): a ticked box says "I currently possess
 * this", so an option is ticked only when nothing else it states is unmet: a count of years (yearsHold), a degree's
 * level and field (degreeHolds), a certification, licence or clearance (credentialHolds), and every tool joined with
 * "and" (listHolds).
 */
function qualificationsValue(spec: FieldSpec, profile: Profile, now: Ymd): ValueResult | undefined {
  if (!SEVERAL.includes(spec.kind) || spec.options === 'lazy') return undefined;
  const options = spec.options.filter((option) => !option.disabled && option.label.trim() !== '');
  const sentences = options.filter((option) => {
    const words = normalizeLabel(option.label);
    return words.split(' ').length >= 3 && QUALIFICATION.test(words);
  });
  if (options.length < 2 || sentences.length * 3 < options.length * 2) return undefined;
  const completed = profile.education.filter((entry) => !entry.inProgress);
  const levels = completed.map((entry) => DEGREE_WORDS[entry.degree.level]).filter((re): re is RegExp => re !== undefined);
  let skilled = false;
  const named = sentences.filter((option) => {
    const skills = profile.skills.filter((skill) => namesWhole(option.label, skill));
    const byLevel = levels.some((re) => re.test(normalizeLabel(option.label)));
    if (skills.length === 0 && !byLevel) return false;
    const holds = degreeHolds(option.label, completed) && yearsHold(option.label, profile, skills, now)
      && credentialHolds(option.label, profile) && listHolds(option.label, profile);
    skilled ||= holds && skills.length > 0;
    return holds;
  });
  if (named.length === 0) return none('no-profile-value', false);
  const set = named.map((option): Choice => ({ intended: intendedText(option.label.trim()), domain: 'generic' }));
  return value({ origin: byRule('skills.qualifications', skilled ? 'skills' : 'education'), confidence: VALUE_DERIVED,
    set, flag: 'filled-low-confidence', ...(set.length === 1 ? { choice: set[0]! } : {}) });
}

// ── 2026-12-13: the basic information (the owner: "Country, City, County, I have a preferred or chosen name, ... should
// be in profile info. so they should be filled from profile(not AI, or the other). Current Profile info is not
// enough"; "Profile should include all possible choice") ──────────────────────────────────────────────────────────────

/** How each prefix is written: the first typed, every one matched to a list's options. */
const PREFIX_WORDS: Readonly<Record<NamePrefix, readonly string[]>> = {
  mr: ['Mr.', 'Mr', 'Mister'], ms: ['Ms.', 'Ms'], mrs: ['Mrs.', 'Mrs'], miss: ['Miss'], mx: ['Mx.', 'Mx'],
  dr: ['Dr.', 'Dr', 'Doctor'], prof: ['Prof.', 'Prof', 'Professor'],
};
/** How each contact method is written (Email; Phone, Phone call, Call; Text, Text message, SMS; WhatsApp). */
const CONTACT_METHOD_WORDS: Readonly<Record<ContactMethod, readonly string[]>> = {
  email: ['Email', 'E-mail', 'Email address'], phone: ['Phone', 'Phone call', 'Call', 'Telephone'],
  text: ['Text', 'Text message', 'SMS', 'Text message (SMS)'], whatsapp: ['WhatsApp'],
};
/** Each kind of work: the options that name it (normalized), and how it is written. */
const EMPLOYMENT_TYPE_WORDS: Readonly<Record<AutofillEmploymentType, { re: RegExp; words: readonly string[] }>> = {
  'full-time': { re: /\bfull\s?time\b/, words: ['Full-time', 'Full time', 'Fulltime'] },
  'part-time': { re: /\bpart\s?time\b/, words: ['Part-time', 'Part time', 'Parttime'] },
  contract: { re: /\bcontract(?:or|s)?\b(?!\s+to\s+(?:hire|perm))/, words: ['Contract', 'Contractor'] },
  'contract-to-hire': { re: /\b(?:contract|temp(?:orary)?)\s+to\s+(?:hire|perm(?:anent)?)\b/,
    words: ['Contract-to-hire', 'Contract to hire', 'Temp to hire', 'Temp to perm'] },
  temporary: { re: /\btemp(?:orary)?\b(?!\s+to\s+(?:hire|perm))/, words: ['Temporary', 'Temp'] },
  seasonal: { re: /\bseasonal\b/, words: ['Seasonal'] },
  internship: { re: /\bintern(?:ship)?s?\b/, words: ['Internship', 'Intern'] },
};
/** Each day: the option that is that day alone (normalized), and how it is written. */
const DAY_WORDS: Readonly<Record<AutofillWeekday, { re: RegExp; words: readonly string[] }>> = {
  mon: { re: /^(?:mon|monday|mondays)$/, words: ['Monday', 'Mon'] },
  tue: { re: /^(?:tue|tues|tuesday|tuesdays)$/, words: ['Tuesday', 'Tue'] },
  wed: { re: /^(?:wed|wednesday|wednesdays)$/, words: ['Wednesday', 'Wed'] },
  thu: { re: /^(?:thu|thur|thurs|thursday|thursdays)$/, words: ['Thursday', 'Thu'] },
  fri: { re: /^(?:fri|friday|fridays)$/, words: ['Friday', 'Fri'] },
  sat: { re: /^(?:sat|saturday|saturdays)$/, words: ['Saturday', 'Sat'] },
  sun: { re: /^(?:sun|sunday|sundays)$/, words: ['Sunday', 'Sun'] },
};
/** A weekend, asked of as yes or no ("Are you able to work weekends?"). */
const WEEKEND = /\bweekends?\b/;
/** Each shift: the options and questions that name it ("nights" is the night shift), and how it is written. */
const SHIFT_WORDS: Readonly<Record<WorkShift, { re: RegExp; words: readonly string[] }>> = {
  day: { re: /\b(?:day|days|daytime|first|1st|mornings?)\b/, words: ['Day', 'Day shift', 'Days'] },
  evening: { re: /\b(?:evenings?|second|2nd|swing|afternoons?)\b/, words: ['Evening', 'Evening shift', 'Evenings'] },
  night: { re: /\b(?:nights?|overnights?|graveyard|third|3rd)\b/, words: ['Night', 'Night shift', 'Nights', 'Overnight'] },
  rotating: { re: /\b(?:rotating|rotation|rotational)\b/, words: ['Rotating', 'Rotating shifts'] },
};

/** 2026-12-14 (the final review): what a shift's option may not name besides its shift ("Weekend days", "Weekday
 *  nights": a day), and a kind of work's besides its kind ("Full-time nights", "Part-time remote"). */
const SHIFT_OPTION_OTHERS = /\b(?:weekends?|weekdays?|holidays?|(?:mon|tues|wednes|thurs|fri|satur|sun)days?|mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)\b/;
const TYPE_OPTION_OTHERS = /\b(?:days?|daytime|nights?|evenings?|overnights?|mornings?|afternoons?|weekends?|weekdays?|shifts?|remote|hybrid|on\s?site|onsite|in\s+office|in\s+person)\b/;

/** A choice the profile names in its own words: the first typed, every one matched to a list's options. */
function wordsValue(words: readonly string[], at: string, vocab: Vocab): ValueResult {
  return value({ origin: fromProfile(at), confidence: VALUE_EXPLICIT, text: words[0]!,
    choice: { intended: intendedUnknown('generic', words[0]!, words.slice(1), vocab), domain: 'generic' } });
}

/**
 * What the person picked (`picked`, in the order of priority) among the kinds of `all` (kinds of work, days, shifts):
 * where the options name them (`names`), a group ticks each one offered and a single choice takes the first the person
 * picked that is offered (the person's own answer where none is); a question that names some, asked as yes or
 * no ("Are you looking for full-time work?"), answers whether the person picked every one it names, or (2026-12-13,
 * the review: "Are you interested in full-time or part-time work?" was No for a person who wants full-time work) any
 * one of those it names as alternatives ("or"); a text box types them all. A yes or no that names another topic besides
 * (`joined`: "evenings and weekends") is not the profile's to answer.
 */
function pickedValue<T extends string>(spec: FieldSpec, picked: readonly T[], all: readonly T[],
  names: Readonly<Record<T, { re: RegExp; words: readonly string[] }>>, at: string, vocab: Vocab,
  joined = false, others?: RegExp): ValueResult {
  if (picked.length === 0) return none('no-profile-value', false);
  const named = (text: string) => all.filter((item) => names[item].re.test(normalizeLabel(text)));
  const options: readonly Option[] = spec.options === 'lazy' ? [] : spec.options.filter((option) => !option.disabled);
  const choiceOf = (text: string, aliases: readonly string[] = []): Choice => ({
    intended: intendedUnknown('generic', text, aliases, vocab), domain: 'generic' });
  // 2026-12-14 (the final review: "Full-time contract" and "Full-time temporary" were ticked for a person who wants
  // full-time work alone, "Weekend days" among the shifts for one who works days, and every box of such a group ticked
  // whole): an option is the person's only where every kind it names is one they picked, and it names no other topic
  // (`others`: a day in a shift's option, a shift or a day in a kind of work's).
  const own = (option: Option) => {
    const kinds = named(option.label);
    return kinds.length > 0 && kinds.every((item) => picked.includes(item))
      && others?.test(normalizeLabel(option.label)) !== true;
  };
  if (options.some((option) => named(option.label).length > 0)) {
    const offered = options.filter(own);
    if (offered.length === 0) return none('no-match', true, true);
    if (SEVERAL.includes(spec.kind)) {
      return value({ origin: fromProfile(at), confidence: VALUE_EXPLICIT,
        set: offered.map((option) => choiceOf(option.label)) });
    }
    const first = picked.find((item) => offered.some((option) => named(option.label).includes(item)))!;
    const option = offered.find((candidate) => named(candidate.label).includes(first))!;
    return value({ origin: fromProfile(at), confidence: VALUE_EXPLICIT, choice: choiceOf(option.label) });
  }
  const asked = named(spec.label);
  if (asked.length > 0 && !SEVERAL.includes(spec.kind)) {
    if (joined) return none('no-profile-value', false);
    const either = asked.length > 1 && /\bor\b/.test(normalizeLabel(spec.label));
    const holds = either ? asked.some((item) => picked.includes(item)) : asked.every((item) => picked.includes(item));
    return yesNoValue(spec, holds, fromProfile(at, 'preferences.includes'));
  }
  return manyValues(picked.map((item) => choiceOf(names[item].words[0]!, names[item].words.slice(1))),
    picked.map((item) => names[item].words[0]!), at, spec);
}

/** The days the person works: a weekend asked of as yes or no is Yes with both Saturday and Sunday, No with neither, and
 *  the person's own answer with one; anything else as pickedValue. */
function daysValue(spec: FieldSpec, days: readonly AutofillWeekday[], vocab: Vocab): ValueResult {
  const at = 'preferences.availableDays';
  // 2026-12-13 (the review: "weekends and holidays"): a yes or no that names a shift or the holidays besides is not the
  // profile's to answer (pickedValue `joined`).
  const joined = schedulesJoined(normalizeLabel(spec.label), 'days');
  if (days.length > 0 && WEEKEND.test(normalizeLabel(spec.label)) && !SEVERAL.includes(spec.kind)) {
    if (joined) return none('no-profile-value', false);
    const saturday = days.includes('sat');
    if (saturday !== days.includes('sun')) return none('low-confidence', true, true);
    return yesNoValue(spec, saturday, fromProfile(at, 'preferences.includes'));
  }
  return pickedValue(spec, WEEKDAYS.filter((day) => days.includes(day)), WEEKDAYS, DAY_WORDS, at, vocab, joined);
}

/** The numbers an option holds ("20", "20-29", "30 to 39", "40+", "Less than 10", "Up to 20"), inclusive, or null. */
function numberBounds(label: string): { low: number; high: number } | null {
  const text = label.toLowerCase();
  const range = /(\d+)\s*(?:-|–|to)\s*(\d+)/.exec(text);
  if (range !== null) return { low: Number(range[1]), high: Number(range[2]) };
  const atLeast = /(\d+)\s*(?:\+|or\s+more|and\s+(?:up|above|over))/.exec(text);
  if (atLeast !== null) return { low: Number(atLeast[1]), high: Number.MAX_SAFE_INTEGER };
  const under = /(?:less\s+than|under|fewer\s+than)\s+(\d+)/.exec(text);
  if (under !== null) return { low: 0, high: Number(under[1]) - 1 };
  const upTo = /(?:up\s+to|no\s+more\s+than|at\s+most)\s+(\d+)/.exec(text);
  if (upTo !== null) return { low: 0, high: Number(upTo[1]) };
  const exact = /^\s*(\d+)\s*(?:hours?|days?)?\s*$/.exec(text);
  return exact === null ? null : { low: Number(exact[1]), high: Number(exact[1]) };
}

/** A list's option whose number or range holds `count`, else null: the tightest that does (2026-12-13, the review: 40
 *  hours chose "10+" of "10+", "20+", "30+", "40+"): the exact number, then the narrowest range, the highest "N or
 *  more", the lowest "under N"; the list's first of equals. */
function numberOption(options: readonly Option[], count: number): string | null {
  let best: { label: string; width: number } | null = null;
  for (const option of options) {
    const bounds = numberBounds(option.label);
    if (bounds === null || count < bounds.low || count > bounds.high) continue;
    const width = bounds.high - bounds.low;
    if (best === null || width < best.width) best = { label: option.label, width };
  }
  return best?.label ?? null;
}

/** A number the profile holds (hours a week, office days a week): asked as yes or no of N (`asked`), Yes when N is at
 *  most the person's; else the number, typed or chosen by the option that holds it. */
function numberValue(spec: FieldSpec, count: number | undefined, asked: number | null, at: string,
  vocab: Vocab): ValueResult {
  if (count === undefined) return none('no-profile-value', false);
  if (asked !== null) return yesNoValue(spec, asked <= count, fromProfile(at, 'preferences.compare'));
  const text = String(count);
  if (spec.kind === 'text' || spec.kind === 'textarea' || spec.options === 'lazy') {
    return value({ origin: fromProfile(at), confidence: VALUE_EXPLICIT, text,
      choice: { intended: intendedUnknown('generic', text, [], vocab), domain: 'generic' } });
  }
  const option = numberOption(spec.options.filter((candidate) => !candidate.disabled), count);
  if (option === null) return none('no-match', true, true);
  return value({ origin: fromProfile(at), confidence: VALUE_EXPLICIT, text,
    choice: { intended: intendedUnknown('generic', option, [], vocab), domain: 'generic' } });
}

/** A yes or no the profile holds (on-call work, overtime, a driver's license, transportation), or nothing. */
function heldYesNo(spec: FieldSpec, answer: boolean | undefined, at: string): ValueResult {
  return answer === undefined ? none('no-profile-value', false) : yesNoValue(spec, answer, fromProfile(at));
}

/**
 * 2026-12-15 (the owner's COCC report: "Are you employed now? If so, date available (MM/DD/YYYY)" was left unanswered):
 * whether the person works anywhere now (rule screening.employed-now), from their own work history: Yes where an entry
 * is a current role, No where it lists roles and none is current. A profile with no roles has no value: the person's,
 * never the AI's (a profile category no AI answer fills).
 */
function currentlyEmployedValue(spec: FieldSpec, profile: Profile): ValueResult {
  if (profile.experience.length === 0) return none('no-profile-value', false);
  return yesNoValue(spec, profile.experience.some((entry) => entry.current),
    { provenance: 'rule', ruleId: 'screening.employed-now' });
}

/**
 * 2026-12-15 (the owner's COCC report: "Have you previously applied for employment by COCC?"; "If needed, you can add
 * some field to profile info"): applied to the employer before, by the profile's choice (preferences.previouslyApplied):
 * `no` answers No; `leave` leaves it to the person, as no choice does (never the AI, which cannot know).
 */
function previouslyAppliedValue(spec: FieldSpec, profile: Profile): ValueResult {
  const chosen = profile.preferences.previouslyApplied;
  if (chosen === 'leave') return none('left-for-you', true, true);
  return chosen === 'no' ? yesNoValue(spec, false, fromProfile('preferences.previouslyApplied'))
    : none('no-profile-value', false);
}

/** "Were you referred …?" asked in the referrer's own box ("Were you referred by a current employee of RouteOne? If
 *  yes, enter their name."). 2026-12-14 (cross-check): or an employee's referral asked there in any of its wordings
 *  (labelRules REFERRED_BY_EMPLOYEE: "Did any of our employees inform you about this position?", "Employee Referral"). */
const REFERRAL_ASKED = new RegExp(String.raw`\b(?:are|were|was|have|has)\s+you\s+(?:been\s+)?referred\b|\bdid\s+(?:\w+\s+){0,4}?refer\s+you\b|\bis\s+this\s+(?:an?\s+)?(?:employee\s+)?referral\b|${REFERRED_BY_EMPLOYEE.source}`);
/** 2026-12-14 (the final review: "Employee Referral (Name)", "Employee Referral (if applicable, enter name)" and
 *  "Referred by employee (name)" were given "No"): the bare words of an employee's referral (normalized: a parenthetical
 *  is left out), and words beside them that ask for the referrer's name, in the label as written or its help text. Such
 *  a box asks only for the name. */
const BARE_REFERRAL = /^(?:(?:is\s+this\s+an?\s+)?employee\s+referral|referred\s+by\s+(?:an?\s+)?(?:current\s+)?employee|employee\s+referred)$/;
const NAME_ASIDE = /\([^)]*\bnames?\b[^)]*\)|\b(?:enter|provide|type|list|give|include|add)\s+(?:[\w'’]+\s+){0,3}?names?\b|\bnames?\s+of\s+(?:the\s+|your\s+|an?\s+)?(?:employee|referrer|person|referring)\b/i;

/**
 * 2026-12-13 (the owner: "`Were you referred by a current employee? If yes, enter their name.` ... should be in profile
 * info"; the owner's decision: the referral box gets "No, or N/A"): a referrer's box, by the decision the employee
 * referral question gets (employeeReferredValue). Left for the person: theirs. A No: the question asked in the box gets
 * "No" (or the placeholder its own words ask for); a box that asks only for the name gets "N/A" where the form requires
 * it, and otherwise only the placeholder its own words ask for. No decision (a source that names a person, or none):
 * nothing, flagged where the form requires it; never the AI's, nor a placeholder (resolve.ts).
 */
function referrerNameValue(spec: FieldSpec, profile: Profile): ValueResult {
  const decision = employeeReferredValue(profile);
  if (!decision.ok) {
    return decision.none.needsUser === true ? decision : none('no-profile-value', spec.required, spec.required);
  }
  const origin = byRule('referral.no-referrer', profile.preferences.referredByEmployee === 'no'
    ? 'preferences.referredByEmployee' : 'referralSource');
  const label = normalizeLabel(spec.label);
  if (REFERRAL_ASKED.test(label)
    && !(BARE_REFERRAL.test(label) && NAME_ASIDE.test(`${spec.label} ${spec.description}`))) {
    return value({ origin, confidence: VALUE_TRANSFORM, text: placeholderForNo(spec) ?? placeholderAsked(spec) ?? 'No' });
  }
  if (spec.required) return value({ origin, confidence: VALUE_TRANSFORM, text: 'N/A' });
  const asked = placeholderAsked(spec);
  return asked === null ? none('no-profile-value', false) : value({ origin, confidence: VALUE_TRANSFORM, text: asked });
}

/** 2026-12-13 (the review): the categories of the work the person wants, which a job's or a school's own entry, and a
 *  question about work done ("Did you work overtime?"), never take from the profile (labelRules WORK_DONE): where TailorIT's
 *  AI names one there, the profile has no answer, as before. */
const WANTED_WORK_CATEGORIES: ReadonlySet<FieldCategory> = new Set<FieldCategory>(['preferences.employmentType',
  'availability.days', 'availability.shifts', 'availability.hoursPerWeek', 'preferences.onCall', 'preferences.overtime',
  'preferences.officeDays']);
/** 2026-12-13 (the review: "Former Last Name", "Maiden Name", "Previous First Name" and "Name at birth" were given every
 *  other name the person has used, joined): a label that asks one part of a name, or one name alone. */
const NAME_PART_ASKED = /\b(?:first|given|middle|last|family)\s+names?\b|\bsurnames?\b|\bmaiden\b/;
const ONE_NAME_ASKED = /\bname\s+at\s+birth\b|\bbirth\s+name\b/;

/** An alternate phone, formatted as the field asks. */
function altPhoneValue(phone: NonNullable<Profile['contact']['altPhone']>, spec: FieldSpec, ctx: ValueContext): ValueResult {
  const text = phoneText(phone, spec.constraints, ctx.separatePhoneCountry);
  return text === phone.text ? textValue(text, 'contact.altPhone')
    : textValue(text, 'contact.altPhone', VALUE_TRANSFORM, 'phone.format');
}

/** The value of a basic-information category, or undefined for a category another table answers. */
function basicValue(category: FieldCategory, ctx: ValueContext): ValueResult | undefined {
  const { spec, profile, vocab } = ctx;
  const { identity, contact, preferences } = profile;
  if (WANTED_WORK_CATEGORIES.has(category)
    && (entryOf(spec.section) !== null || workDoneAsked(normalizeLabel(spec.label)))) {
    return none('no-profile-value', false);
  }
  // 2026-12-14 (the final review): work asked of in the negative ("Which shifts are you unable to work?"), however it
  // was read (TailorIT's AI names it), is the person's: the profile holds the work they want, never what they do not.
  if (WANTED_WORK_CATEGORIES.has(category) && workNotWanted(normalizeLabel(spec.label))) {
    return none('low-confidence', true, true);
  }
  switch (category) {
    case 'identity.prefix':
      return identity.prefix === undefined ? none('no-profile-value', false)
        : wordsValue(PREFIX_WORDS[identity.prefix], 'identity.prefix', vocab);
    case 'identity.preferredLastName':
      return (identity.preferredLastName?.trim() ?? '') !== ''
        ? textValue(identity.preferredLastName, 'identity.preferredLastName')
        : textValue(identity.lastName, 'identity.lastName');
    // Other names used: all of them, joined; none written where there are none (the N/A only where the label asks for
    // it: resolve.ts placeholderAsked). One part of a name, or one name alone, is the person's to give: the profile
    // holds whole names, any number of them.
    // 2026-12-14 (cross-check: "Have you ever used any other names?" as a Yes/No went to TailorIT's AI): whether there
    // are any, asked as a choice or a box (or typed: OTHER_NAMES_ASKED), is Yes where the profile lists some (typed:
    // the names), and the person's where it lists none ([] is not a No), never the AI's.
    case 'identity.formerName': {
      const names = identity.otherNames ?? [];
      const label = normalizeLabel(spec.label);
      const typed = spec.kind === 'text' || spec.kind === 'textarea';
      const asked = !typed || OTHER_NAMES_ASKED.test(label);
      if (names.length === 0) return none('no-profile-value', asked, asked);
      if (NAME_PART_ASKED.test(label) || ONE_NAME_ASKED.test(label)) return none('low-confidence', true, true);
      return typed ? textValue(names.join(', '), 'identity.otherNames')
        : yesNoValue(spec, true, fromProfile('identity.otherNames'));
    }
    case 'identity.pronunciation':
      return textValue(identity.pronunciation, 'identity.pronunciation');
    case 'address.line3':
      return textValue(profile.address?.line3, 'address.line3');
    case 'address.county': {
      const county = profile.address?.county?.trim() ?? '';
      if (county === '') return none('no-profile-value', false);
      return value({ origin: fromProfile('address.county'), confidence: VALUE_EXPLICIT, text: county,
        choice: countyChoice(county, vocab) });
    }
    case 'contact.altPhone':
      return contact.altPhone === undefined ? none('no-profile-value', false) : altPhoneValue(contact.altPhone, spec, ctx);
    case 'contact.altEmail':
      return textValue(contact.altEmail, 'contact.altEmail');
    case 'preferences.contactMethod':
      return preferences.contactMethod === undefined ? none('no-profile-value', false)
        : wordsValue(CONTACT_METHOD_WORDS[preferences.contactMethod], 'preferences.contactMethod', vocab);
    case 'preferences.employmentType':
      return pickedValue(spec, EMPLOYMENT_TYPES.filter((type) => preferences.employmentTypes?.includes(type)),
        EMPLOYMENT_TYPES, EMPLOYMENT_TYPE_WORDS, 'preferences.employmentTypes', vocab, false, TYPE_OPTION_OTHERS);
    case 'availability.days':
      return daysValue(spec, preferences.availableDays ?? [], vocab);
    case 'availability.shifts':
      return pickedValue(spec, WORK_SHIFTS.filter((shift) => preferences.shifts?.includes(shift)), WORK_SHIFTS,
        SHIFT_WORDS, 'preferences.shifts', vocab, schedulesJoined(normalizeLabel(spec.label), 'shifts'),
        SHIFT_OPTION_OTHERS);
    case 'availability.hoursPerWeek':
      return numberValue(spec, preferences.hoursPerWeek, hoursAsked(normalizeLabel(spec.label)),
        'preferences.hoursPerWeek', vocab);
    case 'preferences.officeDays':
      return numberValue(spec, preferences.officeDays, officeDaysAsked(normalizeLabel(spec.label)),
        'preferences.officeDays', vocab);
    case 'preferences.onCall':
      return heldYesNo(spec, preferences.onCall, 'preferences.onCall');
    case 'preferences.overtime':
      return heldYesNo(spec, preferences.overtime, 'preferences.overtime');
    case 'preferences.driversLicense':
      return heldYesNo(spec, preferences.driversLicense, 'preferences.driversLicense');
    case 'preferences.transportation':
      return heldYesNo(spec, preferences.transportation, 'preferences.transportation');
    case 'screening.currentlyEmployed':
      return currentlyEmployedValue(spec, profile);
    case 'screening.previouslyApplied':
      return previouslyAppliedValue(spec, profile);
    case 'referral.referrerName':
      return referrerNameValue(spec, profile);
    default:
      return undefined;
  }
}

/** The value of a jr6 category, or undefined for a category the table above answers. */
function jr6Value(category: FieldCategory, ctx: ValueContext): ValueResult | undefined {
  switch (category) {
    // workday-new-1: an employer's own number for the person, which the profile never holds: skipped, never sent to
    // an AI (identity.employeeId is no category an AI answers).
    case 'identity.employeeId':
      return none('no-profile-value', false);
    case 'languages.formLanguage':
      return formLanguageValue(ctx.spec, ctx.vocab);
    case 'languages.preferred':
      return preferredLanguageValue(ctx.profile, ctx.vocab);
    case 'experience.address':
    case 'experience.city':
    case 'experience.region':
    case 'experience.country':
    case 'education.city':
    case 'education.region':
    case 'education.country':
      return entryPlaceValue(category, ctx);
    case 'address.lookup':
      return addressLookupValue(ctx.profile, ctx.vocab);
    case 'referral.employeeReferred':
      return employeeReferredValue(ctx.profile);
    case 'skills.list':
      return qualificationsValue(ctx.spec, ctx.profile, ctx.now);
    // jr6 RULES R3 (ICIMS-13, ICIMS-19, ICIMS-26, JV-16).
    case 'address.type':
      return addressTypeValue(ctx.spec, ctx.profile, ctx.vocab);
    case 'referral.detail':
      return profileValue('referral.source', ctx);
    case 'preferences.timeZone':
      return timeZoneValue(ctx.profile, ctx.vocab);
    case 'location.inTimeZone':
      return inTimeZoneValue(ctx.spec, ctx.profile);
    case 'experience.yearsIn':
      return yearsInValue(ctx.spec, ctx.profile, ctx.now);
    case 'skills.experienceWith':
      return experienceWithValue(ctx.spec, ctx.profile);
    // jr6 RULES R3 (ADP-7): the pay's currency, by its ISO code in the list's own words.
    case 'salary.currency':
      return currencyValue(ctx.spec, ctx.profile, ctx.pay);
    // jr6 RULES R4 (JV-19): a mailing address only where it differs: the profile holds none, so it is left as the page
    // has it, never asked of an AI. 2026-12-13: a prefix, other names and an address's third line are the profile's
    // (basicValue).
    case 'address.mailing':
      return none('no-profile-value', false);
    // jr6 RULES R4 (ICIMS-25, ADP-16, ADP-18, ADP-20, SR-13, O13).
    case 'education.graduated':
      return graduatedValue(ctx);
    case 'salary.period':
      return payPeriodValue(ctx.spec, ctx.profile, ctx.vocab, ctx.pay);
    case 'application.resumeMethod':
      return resumeMethodValue(ctx.spec, ctx.profile);
    case 'education.highSchool':
      return highSchoolValue(ctx.profile);
    case 'links.facebook':
      return facebookValue(ctx.profile.links);
    case 'links.numbered':
      return numberedLinkValue(ctx.spec, ctx.profile.links);
    default:
      return undefined;
  }
}

// ── jr6 RULES R3 (FIXPLAN §6.3 items 35 to 48) ─────────────────────────────────────────────────────────────────────

/** A list's prompt rather than a choice ("— Make a Selection —", "Select…", "Please choose"). */
const PROMPT = /^[\s\-–—]*(?:select|make\s+a\s+selection|choose|please\s+(?:select|choose)|none\s+selected)\b/i;

/**
 * ICIMS-13 (iCIMS's address "Type": Work, Home, Other; required on Sentinel's and GitHub's profiles): a home address's
 * type, "Home", derived (address.type-home: the profile's address is the person's home), where the profile holds one.
 * A type the page already shows is kept (Jobright's getIcimsPreservedAddressTypeRules keeps a real preselected choice:
 * cited): prefill-kept.
 */
function addressTypeValue(spec: FieldSpec, profile: Profile, vocab: Vocab): ValueResult {
  if (profile.address === undefined) return none('no-profile-value', false);
  const shown = spec.current.kind === 'selected' ? spec.current.labels.filter((label) => label.trim() !== ''
    && !PROMPT.test(label)) : [];
  const chosen = spec.options !== 'lazy' && spec.options.some((option) => option.selected && option.label.trim() !== ''
    && !PROMPT.test(option.label)) && spec.kind !== 'select';
  if (shown.length > 0 || chosen) return none('prefill-kept', false);
  return value({ origin: byRule('address.type-home', 'address'), confidence: VALUE_DERIVED, text: 'Home',
    choice: { intended: intendedUnknown('generic', 'Home', ['Home Address', 'Residence', 'Residential', 'Primary Home'],
      vocab), domain: 'generic' } });
}

/** The person's US time zones (their state's), or null where the profile holds no US state. */
function personZones(profile: Profile): readonly UsTimeZone[] | null {
  const address = profile.address;
  const code = address?.region?.code;
  if (code === undefined || (address?.country !== undefined && address.country !== 'US')) return null;
  return zonesOfState(code);
}

/**
 * ICIMS-26 (ARS's required "Time Zone"): the person's time zone from their state (usTimeZones.ts, public facts):
 * location.time-zone, typed by its name or chosen by its spellings ("Central Time (US & Canada)", "CST", "US/Central");
 * flagged for a state that spans two zones. None without a US state. jr6 fix (RULES-R48-TZ): a state in one zone gives
 * it as a deterministic lookup (VALUE_TRANSFORM, as inTimeZoneValue's), so a search chooses its result; a state in two
 * stays a flagged derivation, which a search never chooses (blank beats wrong).
 */
function timeZoneValue(profile: Profile, vocab: Vocab): ValueResult {
  const zones = personZones(profile);
  if (zones === null || zones.length === 0) return none('no-profile-value', false);
  const [first, ...rest] = ZONE_SPELLINGS[zones[0]!];
  return value({ origin: byRule('location.time-zone', 'address.region'),
    confidence: zones.length > 1 ? VALUE_DERIVED : VALUE_TRANSFORM, text: first,
    choice: { intended: intendedUnknown('generic', first, rest, vocab), domain: 'generic' },
    ...(zones.length > 1 ? { flag: 'filled-low-confidence' as const } : {}) });
}

/**
 * JV-16 (VHL's "Question 9: Do you currently reside in a state located within the Eastern US Time Zone?"): yes when the
 * person's state keeps that zone (flagged for a state that spans two), no when it keeps none of it
 * (location.time-zone); nothing without a US state, or where the zone asked is only the state's smaller part.
 */
function inTimeZoneValue(spec: FieldSpec, profile: Profile): ValueResult {
  const asked = IN_TIME_ZONE.exec(questionKey(spec.label))?.[1] as UsTimeZone | undefined;
  if (asked === undefined) return workZoneValue(spec, profile);
  const zones = personZones(profile);
  if (asked === undefined || !US_TIME_ZONES.includes(asked) || zones === null || zones.length === 0) {
    return none('no-profile-value', false);
  }
  if (zones.includes(asked) && zones[0] !== asked) return none('no-profile-value', false);
  const yes = zones[0] === asked;
  return value({ origin: byRule('location.time-zone', 'address.region'), confidence: VALUE_TRANSFORM,
    choice: { intended: { kind: 'boolean', value: yes }, domain: 'polarity' }, check: yes,
    ...(zones.length > 1 ? { flag: 'filled-low-confidence' as const } : {}) });
}

/** A zone as a question names it, by its name or its letters ("CST", "PT"). */
const ZONE_NAMED = /\b(eastern|central|mountain|pacific|alaska|hawaii|e[sd]?t|c[sd]?t|m[sd]?t|p[sd]?t)\b/;
const ZONE_LETTERS: Readonly<Record<string, UsTimeZone>> = { e: 'eastern', c: 'central', m: 'mountain', p: 'pacific' };
const NAMES_US = /\b(?:us|u\s+s|usa|united\s+states|american)\b/;

/**
 * 2026-12-14 (the owner's JazzHR report: "Are you ready to work in the US time zone (CST)?", labelRules
 * WORK_IN_TIME_ZONE): whether the person can work in a zone the question names, in its words or its brackets: yes when
 * their state keeps it (flagged for a state that spans two), or, a zone named by no name, when they live in a US state
 * and the question names the US. Nothing otherwise: living elsewhere says nothing of the hours one can keep (TailorIT's
 * AI answers it: ANSWERABLE_PROFILE_CATEGORIES).
 */
function workZoneValue(spec: FieldSpec, profile: Profile): ValueResult {
  const zones = personZones(profile);
  if (zones === null || zones.length === 0) return none('no-profile-value', false);
  const key = normalize(spec.label.replace(/[()[\]{}]/g, ' '), 'label').key;
  const named = ZONE_NAMED.exec(key)?.[1];
  const asked = named === undefined ? undefined
    : (US_TIME_ZONES as readonly string[]).includes(named) ? named as UsTimeZone : ZONE_LETTERS[named[0]!];
  if (asked === undefined ? !NAMES_US.test(key) : zones[0] !== asked) return none('no-profile-value', false);
  return value({ origin: byRule('location.time-zone', 'address.region'), confidence: VALUE_TRANSFORM,
    choice: { intended: { kind: 'boolean', value: true }, domain: 'polarity' }, check: true,
    ...(asked !== undefined && zones.length > 1 ? { flag: 'filled-low-confidence' as const } : {}) });
}

/** Whether a list asks yes or no: an option that starts "yes" and one that starts "no", never "-- No answer --"
 *  (workStatus.ts asksYesOrNo, which this module cannot import). */
function offersYesNo(spec: FieldSpec): boolean {
  if (spec.options === 'lazy') return false;
  const words = spec.options.map((option) => normalize(option.label, 'answer').key);
  return words.some((text) => /^yes\b/.test(text)) && words.some((text) => /^no\b(?!\s+answer\b)/.test(text));
}

/** The proficiencies a person is fluent at (yes), and those they are not (no); professional working proficiency is
 *  fluent, flagged. */
const FLUENT: ReadonlySet<string> = new Set(['native', 'full-professional', 'professional-working']);

/**
 * 2026-12-14 (the owner's JazzHR report: "Are you fluent in English (spoken and written)?", labelRules FLUENT_IN): yes
 * when the profile lists the language the question names at a full professional or native level, yes flagged at
 * professional working proficiency, no flagged below it; nothing when the question names no language the profile lists
 * (TailorIT's AI answers it, which reads the profile's languages).
 */
function fluentValue(spec: FieldSpec, languages: Profile['languages']): ValueResult {
  const words = ` ${normalize(spec.label, 'answer').key} `;
  const named = languages.flatMap((language, index) => {
    const key = normalize(language.name, 'answer').key;
    return key !== '' && words.includes(` ${key} `) ? [index] : [];
  });
  const proficiency = named.length === 1 ? languages[named[0]!]!.proficiency : undefined;
  if (proficiency === undefined) return none('no-profile-value', false);
  const fluent = FLUENT.has(proficiency);
  return value({ origin: fromProfile(`languages[${named[0]!}].proficiency`), confidence: VALUE_TRANSFORM,
    choice: { intended: { kind: 'boolean', value: fluent }, domain: 'polarity' }, check: fluent,
    ...(proficiency === 'native' || proficiency === 'full-professional' ? {}
      : { flag: 'filled-low-confidence' as const }) });
}

/** A question's label as the rules read it: normalized, a leading "Question N" set aside (classifyRules). */
function questionKey(label: string): string {
  return normalize(label, 'label').key.replace(/^question\s+\d+\s+/, '');
}

/** 2026-12-16 (§65): a preferred name asked whole ("Preferred Full Name"). */
const PREFERRED_FULL = /\bpreferred\s+full\s+name\b|\bfull\s+preferred\s+name\b/;

/** 2026-12-16 (§65): what years of experience are of where no field is named ("professional", "work", "paid", "full
 *  time", "industry", or nothing): all of the person's (yearsInValue). */
const ALL_EXPERIENCE = /^(?:(?:total|overall|professional|work|working|paid|industry|full\s+time|employment)(?:\s+|$))*$/;

/** Words a role's or a field's name is written around ("in a DevOps role", "as an engineer", "in the field of"). */
const ROLE_FILLER = new Set(['a', 'an', 'the', 'role', 'roles', 'position', 'positions', 'capacity', 'field', 'fields',
  'of', 'or', 'and', 'similar', 'related', 'environment', 'industry', 'setting', 'professional', 'experience']);

/** Whether a job title names every word of what a question asks experience in ("Engineering" in "Senior Software
 *  Engineer", "management" in "Engineering Manager"): the same word, one starting the other (four letters at least), or
 *  the same first six letters. */
function titleNames(title: string, words: readonly string[]): boolean {
  const own = normalizeLabel(title).split(' ').filter((word) => word !== '');
  const alike = (word: string, titleWord: string) => word === titleWord
    || (Math.min(word.length, titleWord.length) >= 4 && (titleWord.startsWith(word) || word.startsWith(titleWord)))
    || (word.length >= 6 && titleWord.length >= 6 && word.slice(0, 6) === titleWord.slice(0, 6));
  return words.every((word) => own.some((titleWord) => alike(word, titleWord)));
}

/**
 * JV-16 (VHL's "Question 2: Do you have 10+ years of work experience in Engineering?"): N years of experience in or as
 * something, from the experience entries' durations (overlaps once: yearsOfExperience), flagged
 * (experience.years-in): yes when the entries whose titles name it reach N; no when all the person's experience falls
 * short of N; otherwise nothing (TailorIT's AI answers it: ANSWERABLE_PROFILE_CATEGORIES).
 */
function yearsInValue(spec: FieldSpec, profile: Profile, now: Ymd): ValueResult {
  const key = questionKey(spec.label);
  // 2026-12-16 (§65): or what it is of named before "experience" (labelRules YEARS_OF), or nothing named.
  const found = YEARS_IN.exec(key) ?? YEARS_OF.exec(key);
  if (found === null) return none('no-profile-value', false);
  const asked = Number(found[1]);
  const what = found[2] ?? '';
  const words = what.split(' ').filter((word) => word !== '' && !ROLE_FILLER.has(word));
  const total = yearsOfExperience(profile.experience, now);
  if (total === null) return none('no-profile-value', false);
  // 2026-12-16 (§65): experience of no field ("5 years of professional experience", "of experience") is all of it.
  const all = !YEARS_IN.test(key) && ALL_EXPERIENCE.test(what);
  const named = all ? total : words.length === 0 ? null
    : yearsOfExperience(profile.experience.filter((entry) => titleNames(entry.title, words)), now);
  const answer = named !== null && named >= asked ? true : total < asked ? false : null;
  if (answer === null) return none('no-profile-value', false);
  return value({ origin: byRule('experience.years-in', 'experience'), confidence: VALUE_DERIVED,
    choice: { intended: { kind: 'boolean', value: answer }, domain: 'polarity' }, check: answer,
    flag: 'filled-low-confidence' });
}

/** Whether `text` (normalized) names `phrase` as whole words. */
function phraseIn(text: string, phrase: string): boolean {
  return new RegExp(String.raw`(?<![\p{L}\p{N}])${phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\s+/g, '\\s+')}(?![\p{L}\p{N}])`, 'u').test(text);
}

/** 2026-12-17 (the owner's "Do you have experience mentoring other and helping with onboarding?"): a helper before what
 *  is done ("helping with onboarding"); the people it is done for, which name nothing done of their own ("mentoring
 *  others", "training new hires"); the small words of what it is done to ("the", "of"). */
const DOING_HELPER = /^(?:helping|assisting)\s+(?:with|in|on)\s+/;
const DOING_PEOPLE = /^(?:(?:new|junior|other|fellow|less\s+experienced)\s+)*(?:others?|people|colleagues|peers|teammates|team\s+members|members|staff|employees|hires|engineers|developers|individuals|associates)$/;
const DOING_FILLER: ReadonlySet<string> = new Set(['a', 'an', 'the', 'of', 'to', 'for', 'with', 'in', 'on', 'at', 'by',
  'our', 'your', 'their', 'new']);

/**
 * 2026-12-17: whether `text` (normalized) names a thing done, a part of EXPERIENCE_DOING's: its verb in a regular form
 * ("mentoring": mentor, mentored, mentors, mentorship; "managing": manage, managed, manager, management; an irregular
 * one, "led", is none), and each word of what it is done to, singular or plural, the people it is done for aside
 * ("others"). A part that opens on no verb's -ing form is read whole, as EXPERIENCE_WITH's are.
 */
function doneIn(text: string, part: string): boolean {
  const words = part.replace(DOING_HELPER, '').split(/\s+/).filter((word) => word !== '');
  const verb = words[0] ?? '';
  if (!/^[a-z]{2,}ing$/.test(verb)) return phraseIn(text, words.join(' '));
  let stem = verb.slice(0, -3);
  if (/([bdgklmnprt])\1$/.test(stem)) stem = stem.slice(0, -1);
  const forms = new RegExp(String.raw`(?<![\p{L}\p{N}])${stem}${stem.at(-1)!}?(?:e|ed|es|s|d|ing|ings|er|ers|or|ors|`
    + String.raw`ion|ions|ment|ments|ement|ements|ship|ships|ership|orship)?(?![\p{L}\p{N}])`, 'u');
  if (!forms.test(text)) return false;
  const object = words.slice(1);
  if (DOING_PEOPLE.test(object.join(' '))) return true;
  return object.filter((word) => !DOING_FILLER.has(word)).every((word) =>
    phraseIn(text, word) || phraseIn(text, word.endsWith('s') && word.length > 3 ? word.slice(0, -1) : `${word}s`));
}

/**
 * JV-16 (VHL's "Question 4: Do you have experience with …?"): experience with a tool or a field, yes when the person's
 * skills, or an experience entry's title or description, name it as a whole word (each of "A and B"; any of "A, B or
 * C") (skills.experience-with); otherwise nothing, never a no (TailorIT's AI answers it). 2026-12-17 (the owner's
 * "Do you have experience mentoring other and helping with onboarding?"): experience doing something
 * (EXPERIENCE_DOING), yes when they name each thing done in a form of its verb (doneIn).
 */
function experienceWithValue(spec: FieldSpec, profile: Profile): ValueResult {
  const key = questionKey(spec.label);
  const withFound = EXPERIENCE_WITH.exec(key);
  const found = withFound ?? EXPERIENCE_DOING.exec(key);
  if (found === null) return none('no-profile-value', false);
  const asked = found[1]!.replace(/^(?:a|an|the)\s+/, '').trim();
  const all = /\s+and\s+/.test(asked);
  const parts = asked.split(/\s+(?:and|or)\s+|\s*,\s*/).map((part) => part.replace(/^(?:a|an|the)\s+/, '').trim())
    .filter((part) => part !== '');
  const own = normalizeLabel([...profile.skills, ...profile.experience.flatMap((entry) => [entry.title,
    entry.description ?? ''])].join(' | '));
  const named = (part: string) => (withFound !== null ? phraseIn(own, part) : doneIn(own, part));
  const yes = parts.length > 0 && (all ? parts.every(named) : parts.some(named));
  if (!yes) return none('no-profile-value', false);
  const skills = normalizeLabel(profile.skills.join(' | '));
  const bySkill = withFound !== null
    ? parts.some((part) => profile.skills.some((skill) => normalizeLabel(skill) === part))
    : parts.some((part) => doneIn(skills, part));
  return value({ origin: byRule('skills.experience-with', bySkill ? 'skills' : 'experience'),
    confidence: VALUE_TRANSFORM, choice: { intended: { kind: 'boolean', value: true }, domain: 'polarity' },
    check: true });
}

/** jr6 RULES R3 (O2): an address line's or a postal code's value with the places a search's result names after it
 *  (Choice.street: the city, the state's code and name). */
function withStreet(result: ValueResult, address: Profile['address']): ValueResult {
  if (!result.ok || result.candidate.choice === undefined || result.candidate.text === undefined) return result;
  const places = [address?.city, address?.region?.code, address?.region?.name]
    .filter((place): place is string => place !== undefined && place.trim() !== '');
  if (places.length === 0) return result;
  return value({ ...result.candidate, choice: { ...result.candidate.choice,
    street: { text: result.candidate.text, places } } });
}

/**
 * jr6 RULES R3 (ADP-7: ADP's required "Select currency type", 158 options written "United States Dollar ( USD )",
 * fixtures/adp/questions): the pay's currency, typed as its ISO code, or chosen as the one option that is it in the
 * list's own words (pay.ts currencyOption: the code in capitals, "( USD )", "USD $", else its name, "US Dollar", else
 * its sign alone, "$"), else matched by the code. 2026-12-09 (D6, reversing owner question 407's default: "Currency:
 * the profile's expected-salary currency, else the posting's currency, else the posting country's, else the profile
 * address country's (US gives USD)"): the profile's (preferences.expectedSalary); else the job's posted pay's
 * (salary.currency-from-posting); else the currency of the posting's country, else of the address's
 * (salary.currency-from-country, the address's path named): each derived (VALUE_DERIVED: written, flagged). A declined
 * expected salary names no currency, so the order goes on past it. None where nothing names one.
 */
function currencyValue(spec: FieldSpec, profile: Profile, pay: PayContext | undefined): ValueResult {
  const salary = profile.preferences.expectedSalary;
  const own = salary?.kind === 'value' ? salary.value.currency.trim() : '';
  if (own !== '') {
    if (!/^[A-Z]{3}$/.test(own) || spec.options === 'lazy') return textValue(own, 'preferences.expectedSalary');
    return currencyAnswer(spec, own, fromProfile('preferences.expectedSalary'), VALUE_EXPLICIT);
  }
  const posted = pay?.posted?.currency ?? null;
  if (posted !== null) {
    return currencyAnswer(spec, posted, { provenance: 'rule', ruleId: 'salary.currency-from-posting' }, VALUE_DERIVED);
  }
  const ofPosting = currencyOfCountry(pay?.postingCountry);
  if (ofPosting !== null) {
    return currencyAnswer(spec, ofPosting, { provenance: 'rule', ruleId: 'salary.currency-from-country' },
      VALUE_DERIVED);
  }
  const ofHome = currencyOfCountry(profile.address?.country);
  if (ofHome !== null) {
    return currencyAnswer(spec, ofHome, byRule('salary.currency-from-country', 'address.country'), VALUE_DERIVED);
  }
  return none('no-profile-value');
}

/** A currency's code as a field takes it (currencyValue): typed as the code, chosen as its option in the list's own
 *  words (pay.ts currencyOption), else matched by the code. */
function currencyAnswer(spec: FieldSpec, code: string, origin: ValueOrigin, confidence: number): ValueResult {
  const text = spec.options === 'lazy' ? code : currencyOption(spec.options, code) ?? code;
  return value({ origin, confidence, text: code, choice: { intended: intendedText(text), domain: 'generic' } });
}

// ── jr6 RULES R4 (FIXPLAN §6.3 items 62 to 79) ─────────────────────────────────────────────────────────────────────

/** Whether a year-month is before a day's month. */
const beforeMonth = (date: YearMonth, now: Ymd) => date.y < now.y || (date.y === now.y && (date.m ?? 12) < now.m);

// ── 2026-12-16 (docs/SPEC-AMENDMENTS.md §65): a school's kind and a study's status, in an education entry's own list ──

/** A list's options as written, its prompt aside, with their normalized words. */
function listedOptions(spec: FieldSpec): Array<{ text: string; words: string }> | null {
  if (spec.options === 'lazy') return null;
  return spec.options.map((option) => option.label.trim()).filter((text) => text !== '' && !PROMPT.test(text))
    .map((text) => ({ text, words: normalizeLabel(text) }));
}

/** The kinds of school a list names (Paycom's "Institution Type": High School, University, Graduate School, Other; UKG
 *  Ready's "Type": High School, Technical/Trade School, College/University, Continuing Education, Other), the most
 *  specific first, with the degree levels each takes. */
const SCHOOL_KINDS: ReadonlyArray<{ re: RegExp; levels: ReadonlySet<string> }> = [
  { re: /\bhigh\s+school\b|\bsecondary\s+school\b/, levels: new Set(['highSchool']) },
  { re: /\bgraduate\s+school\b|\bpost\s*graduate\b/, levels: new Set(['master', 'professional', 'doctorate']) },
  { re: /\buniversity\b|\bcollege\b/, levels: new Set(['associate', 'bachelor', 'master', 'professional', 'doctorate']) },
];
/** An option that names a degree: the list is the degree's, not the school's kind. */
const DEGREE_OPTION = /\b(?:bachelors?|masters?|associates?|doctora\w*|phd|mba|diploma|degree|bs|ba|ms|ma|bsc|msc)\b/;

/** The kind of school an entry's degree was earned at, as the list names it (SCHOOL_KINDS): null where the list names
 *  two kinds of school at least and no degree, else not one. */
function schoolKindValue(spec: FieldSpec, entry: EducationEntry, at: string): ValueResult | null {
  const options = listedOptions(spec);
  if (options === null || options.some((option) => DEGREE_OPTION.test(option.words))
    || options.filter((option) => SCHOOL_KINDS.some((kind) => kind.re.test(option.words))).length < 2) return null;
  for (const kind of SCHOOL_KINDS) {
    if (!kind.levels.has(entry.degree.level)) continue;
    const found = options.filter((option) => kind.re.test(option.words));
    if (found.length > 1) return none('ambiguous-options', true);
    if (found.length === 1) {
      return value({ origin: byRule('education.school-kind', `${at}.degree`), confidence: VALUE_TRANSFORM,
        choice: { intended: intendedText(found[0]!.text), domain: 'generic' } });
    }
  }
  return none('no-profile-value', false);
}

/** A study's status an option names (UKG Ready's "Status": Graduated, In Process, Did Not Complete). */
const STATUS_DONE = /\b(?:graduated|completed?|earned|awarded|conferred|finished)\b/;
const STATUS_ONGOING = /\bin\s+(?:process|progress)\b|\b(?:currently|current|enrolled|attending|pursuing|ongoing)\b/;
const STATUS_NOT = /\b(?:not|didnt|incomplete|withdr\w*|discontinued)\b/;

/** The status of an entry's study as the list names it: in progress for an entry studied at now, done for one that
 *  ended (as graduatedValue reads a graduation); null where the list names no status done and none in progress. */
function studyStatusValue(spec: FieldSpec, entry: EducationEntry, at: string, now: Ymd): ValueResult | null {
  const options = listedOptions(spec);
  if (options === null) return null;
  const read = options.map((option) => {
    const not = STATUS_NOT.test(option.words);
    return { option, done: !not && STATUS_DONE.test(option.words), ongoing: !not && STATUS_ONGOING.test(option.words) };
  });
  if (!read.some((item) => item.done) || !read.some((item) => item.ongoing)) return null;
  const ended = entry.endDate !== undefined && beforeMonth(entry.endDate, now);
  const found = entry.inProgress ? read.filter((item) => item.ongoing) : ended ? read.filter((item) => item.done) : [];
  if (found.length !== 1) return none('no-profile-value', false);
  return value({ origin: byRule('education.study-status', `${at}.inProgress`), confidence: VALUE_TRANSFORM,
    choice: { intended: intendedText(found[0]!.option.text), domain: 'generic' } });
}

/**
 * ICIMS-25 (NYU's iCIMS "Did You Graduate?" in an education block, fixtures jr6-nyu-profile-parsed): yes when the
 * block's entry (else the most recent) holds a degree, is no longer in progress and ended before this month; no while it
 * is in progress (education.graduated). Nothing otherwise: TailorIT's AI answers it (ANSWERABLE_PROFILE_CATEGORIES).
 */
function graduatedValue(ctx: ValueContext): ValueResult {
  const { spec, profile, now } = ctx;
  // 2026-12-16 (§65): a degree of a level asked about (labelRules DEGREE_HELD).
  const held = degreeHeldValue(spec, profile);
  if (held !== null) return held;
  const index = entryIndex(spec, profile.education, 'education', ctx.blockEntries);
  if (index === null) return none('no-profile-value', false);
  const entry = profile.education[index]!;
  // 2026-12-16 (§65): or the study's status, where the list names statuses (studyStatusValue).
  const status = studyStatusValue(spec, entry, `education[${index}]`, now);
  if (status !== null) return status;
  const degree = entry.degree.level !== 'other' || entry.degree.type !== undefined;
  const answer = entry.inProgress ? false
    : degree && entry.endDate !== undefined && beforeMonth(entry.endDate, now) ? true : null;
  if (answer === null) return none('no-profile-value', false);
  return value({ origin: byRule('education.graduated', `education[${index}]`), confidence: VALUE_TRANSFORM,
    choice: { intended: { kind: 'boolean', value: answer }, domain: 'polarity' }, check: answer });
}

/** 2026-12-16 (§65): the level a degree question asks about, by its word (labelRules DEGREE_HELD), as
 *  DEGREE_LEVEL_RANK ranks the profile's ("graduate", "advanced" and an MBA a master's). */
const ASKED_LEVEL: Readonly<Record<string, number>> = { associate: 2, associates: 2, bachelor: 3, bachelors: 3,
  undergraduate: 3, master: 4, masters: 4, graduate: 4, advanced: 4, mba: 4, doctoral: 6, doctorate: 6, phd: 6,
  'ph d': 6 };
/** What makes a degree question a judgment the education never settles: a field "related" to the ones named, or
 *  experience in place of the degree ("or equivalent experience"). */
const RELATED_FIELD = /\b(?:related|similar|relevant|comparable|equivalent|applicable)\s+(?:\w+\s+)?(?:fields?|disciplines?|areas?|majors?|subjects?|degrees?|programs?)\b|\bor\s+(?:similar|related)\b/;
const IN_PLACE_OF_DEGREE = /\bequivalent\b|\bin\s+lieu\b|\bor\s+(?:\w+\s+){0,3}?experience\b/;
/** Words a field of study is named around ("in a field such as …"). */
const FIELD_FILLER = new Set(['a', 'an', 'the', 'of', 'in', 'field', 'fields', 'such', 'as', 'like', 'eg', 'e', 'g',
  'etc', 'area', 'areas', 'discipline', 'disciplines', 'major', 'majors', 'program', 'programs', 'degree', 'degrees',
  'subject', 'subjects', 'any', 'one', 'other', 'study', 'studies', 'similar', 'related', 'relevant']);

/**
 * 2026-12-16 (docs/SPEC-AMENDMENTS.md §65, the owner: "My goal is that almost question on job application should be
 * answered without AI"): whether the person holds a degree of the level a question asks about ("Do you have a
 * bachelor's degree?", "… a Master's degree or higher?"), from the completed education entries (a higher degree holds
 * the lower), and, where it names fields ("… in Environmental Science, Engineering, Ecology, or Biology?"), one in a
 * field it names (every word of a named field in the entry's: "Engineering" in "Computer Engineering"). No where none
 * is held, or none in a field named (flagged); nothing where the profile holds no education, and where a "related"
 * field or experience in place of the degree decides it (TailorIT's AI answers it: ANSWERABLE_PROFILE_CATEGORIES).
 * Null for any other question (graduatedValue reads it as before).
 */
function degreeHeldValue(spec: FieldSpec, profile: Profile): ValueResult | null {
  const found = DEGREE_HELD.exec(questionKey(spec.label));
  if (found === null) return null;
  const rank = ASKED_LEVEL[found[1]!];
  if (rank === undefined || profile.education.length === 0) return none('no-profile-value', false);
  const rest = found[2]!;
  const judged = RELATED_FIELD.test(rest) || IN_PLACE_OF_DEGREE.test(rest);
  // The fields named, from the label as written: normalizing it drops the commas between them.
  const listed = /\b(?:in|of)\s+(.+)$/.test(rest)
    ? /\bdegrees?\b[^?]*?\b(?:in|of)\s+([^?]+)/i.exec(spec.label)?.[1] ?? '' : '';
  const named = listed.split(/\s*(?:[,;/]|\bor\b|\band\b)\s*/i)
    .map((part) => normalizeLabel(part).split(' ').filter((word) => word !== '' && !FIELD_FILLER.has(word)))
    .filter((words) => words.length > 0);
  const held = profile.education.filter((entry) => !entry.inProgress && entry.degree.level !== 'other'
    && DEGREE_LEVEL_RANK[entry.degree.level] >= rank);
  const inField = (entry: EducationEntry) => {
    const field = entry.degree.field;
    if (field === undefined) return false;
    const own = new Set(normalizeLabel([field.userText, field.name, ...field.aliases].join(' ')).split(' '));
    return named.some((words) => words.every((word) => own.has(word)));
  };
  const answer = held.length > 0 && (named.length === 0 || held.some(inField));
  if (!answer && judged) return none('no-profile-value', false);
  return value({ origin: byRule('education.degree-held', 'education'), confidence: VALUE_TRANSFORM,
    choice: { intended: { kind: 'boolean', value: answer }, domain: 'polarity' }, check: answer,
    ...(answer ? {} : { flag: 'filled-low-confidence' as const }) });
}

/**
 * ADP-20 (ADP's "Are you a high school graduate or passed the GED?", fixtures jr6-questions2-blank): yes when an
 * education entry holds a degree past high school, or a completed high-school one (education.high-school). Nothing
 * otherwise: TailorIT's AI answers it.
 */
function highSchoolValue(profile: Profile): ValueResult {
  const past = profile.education.some((entry) => entry.degree.level !== 'other'
    && (DEGREE_LEVEL_RANK[entry.degree.level] > DEGREE_LEVEL_RANK.highSchool || !entry.inProgress));
  if (!past) return none('no-profile-value', false);
  return value({ origin: byRule('education.high-school', 'education'), confidence: VALUE_TRANSFORM,
    choice: { intended: { kind: 'boolean', value: true }, domain: 'polarity' }, check: true });
}

/**
 * ADP-16 (ADP's desired-salary Annually | Hourly radios, "<block title> pay basis" by the label contract): the expected
 * pay's period (preferences.expectedSalary). jr7 RULES-7 (ICIMS7-V3, iCIMS's arc-onesolutions Time Frame "Hr., Da.,
 * Wk., Mo., Yr.", snapshot7 iCIMS1): the generic list matches the spelling exactly (no alias stage), so the one option
 * the list writes the period with ("Yr.") is the spelling looked for. 2026-12-09 (D6: "Pay basis (Annually/Hourly): the
 * profile's period, else the posting's, else Annually; the amount is written in that basis"): pay.ts payBasisOf
 * chooses it (with the profile's pay, a list that offers none of those takes a period the amount converts into); the
 * profile's own period keeps its plain origin, any other is salary.period-default (VALUE_DERIVED: written, flagged).
 * The section's amount is written in the same period (plan/frame.ts gives it the basis). A read list that offers no
 * period of the order is left (no-match).
 */
function payPeriodValue(spec: FieldSpec, profile: Profile, vocab: Vocab, pay: PayContext | undefined): ValueResult {
  const salary = profile.preferences.expectedSalary;
  const own = salary?.kind === 'value' ? salary.value.period : undefined;
  const basis = payBasisOf(spec, own, pay?.posted?.period);
  if (basis === null) return none('no-match');
  const spelled = basis.label;
  return value({ origin: basis.own ? fromProfile('preferences.expectedSalary')
    : { provenance: 'rule', ruleId: 'salary.period-default' },
  confidence: basis.own ? VALUE_EXPLICIT : VALUE_DERIVED, text: spelled,
  choice: { intended: intendedUnknown('generic', spelled, PERIOD_WORDS[basis.period], vocab), domain: 'generic' } });
}

/** ADP-18: an option that uploads a file ("Upload File"), and one that types the résumé's parts in instead ("Enter
 *  Professional Details"), which is never chosen. */
const UPLOAD_OPTION = /\b(?:upload|attach|my\s+computer|from\s+(?:my\s+)?(?:device|computer))\b/i;
const TYPED_OPTION = /\b(?:enter|type|fill|manual\w*|professional\s+details|paste)\b/i;

/**
 * ADP-18 (ADP's "How would you like to provide the candidate's resume?", Upload File | Enter Professional Details,
 * fixtures jr6-resume-choice): the one option that uploads a file, for a run that has a résumé to upload, where no
 * option is chosen yet (resume.upload-method); one chosen already is kept (prefill-kept). Never the typed alternative.
 */
function resumeMethodValue(spec: FieldSpec, profile: Profile): ValueResult {
  if (profile.resume === undefined) return none('no-profile-value', false);
  if (spec.options === 'lazy') return none('waiting-for-options');
  const options = spec.options.filter((option) => !option.disabled && cutInjected(option.label).clean.trim() !== '');
  if (options.some((option) => option.selected && !PROMPT.test(option.label))
    || (spec.current.kind === 'selected' && spec.current.labels.some((label) => label.trim() !== ''))) {
    return none('prefill-kept', false);
  }
  const uploads = options.filter((option) => UPLOAD_OPTION.test(option.label) && !TYPED_OPTION.test(option.label));
  if (uploads.length !== 1) return none('no-match');
  return value({ origin: byRule('resume.upload-method', 'resume'), confidence: VALUE_TRANSFORM,
    choice: { intended: intendedText(cutInjected(uploads[0]!.label).clean.trim()), domain: 'generic' } });
}

/** SR-13: a Facebook address (facebook.com, fb.com, m.facebook.com). */
const FACEBOOK_LINK = /^(?:https?:\/\/)?(?:www\.|m\.|web\.)?(?:facebook|fb)\.com\//i;

/** SR-13 (SmartRecruiters' "Facebook", fixtures/smartrecruiters/xplor-one-click): the profile's one Facebook address
 *  among its other links, else nothing (never asked of an AI; Jobright keeps only a facebook.com address there). */
function facebookValue(links: Profile['links']): ValueResult {
  const found = links.other.map((link, index) => ({ link, index }))
    .filter(({ link }) => FACEBOOK_LINK.test(link.url.trim()));
  if (found.length !== 1) return none(found.length === 0 ? 'no-profile-value' : 'ambiguous-options', found.length > 1);
  return textValue(found[0]!.link.url, `links.other[${found[0]!.index}].url`);
}

/** O13: Oracle's numbered link boxes, name="siteLink-N" (the label contract of FIXPLAN §3.2), their number captured. */
const SITE_LINK = /(?:^|[_ ])site_?link_?(\d{1,2})(?=[_ ]|$)/;

/**
 * O13 (Oracle's "Link 1" … in Supporting Documents and URLs, fixtures/oracle/hjf-apply-section; Jobright's
 * applyOracleProfileLinkAnswers fills LinkedIn, GitHub and the website into Link 1..n: cited): the box's number picks
 * the profile's links in that order (the website, else the portfolio), then its other links; none past them.
 */
function numberedLinkValue(spec: FieldSpec, links: Profile['links']): ValueResult {
  const number = Number(SITE_LINK.exec(nameIdText(spec.nameAttr, spec.idAttr))?.[1] ?? Number.NaN);
  const website = (links.website?.trim() ?? '') !== '' ? { url: links.website ?? '', at: 'links.website' }
    : { url: links.portfolio ?? '', at: 'links.portfolio' };
  const ordered = [{ url: links.linkedin ?? '', at: 'links.linkedin' }, { url: links.github ?? '', at: 'links.github' },
    website, ...links.other.map((link, index) => ({ url: link.url, at: `links.other[${index}].url` }))]
    .filter((link) => link.url.trim() !== '');
  const chosen = Number.isInteger(number) && number >= 1 ? ordered[number - 1] : undefined;
  return chosen === undefined ? none('no-profile-value', false) : textValue(chosen.url, chosen.at);
}

// jr6 RULES end
