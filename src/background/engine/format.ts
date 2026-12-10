/*
 * The formats the reference's rules ask of an answer (their `description`, written for the reference's backend:
 * core/phone-country-code/answer.js and the sites' rules), applied to TailorIT's answers so each filler receives what it
 * was written for. Two steps:
 * - presetAnswer: the fields the reference answered from its own conventions, before any planning: the phone's country
 *   code ("+1 United States", or the option of a calling-code list that names it), the national and the international
 *   number, the phone selector's country;
 * - formatAnswer: a planned answer put in the form a description names (YYYY-MM, MM/DD/YYYY, a year, a month, a GPA or
 *   an amount as a number alone).
 * Pure.
 */
import { parsePayAmount } from '../../core/resolver/pay';
import type { Profile } from '../../core/types/profile';
import type { EngineRule } from './answerer';
import { bestOption, similarity } from './match';
import {
  internationalPhoneOf, matchKey, nationalPhoneOf, phoneCountryCodeOf, type CountryName,
} from './structured';

/** The labels the reference reads the phone's country code under (core/phone-country-code/answer.js). */
const PHONE_CODE_LABELS = new Set(['phone country code', 'country phone code', 'phone code']);

const text = (value: unknown) => (typeof value === 'string' ? value : '');

function optionsOf(rule: EngineRule): string[] {
  return Array.isArray(rule.options) ? rule.options.filter((option): option is string => typeof option === 'string'
    && option.trim() !== '') : [];
}

/** The option of a calling-code list that is the phone's: one naming its code (never a longer code that starts with
 *  it), the one most like its country among those; else the option most like the country. */
export function phoneCodeOption(options: readonly string[], code: string, country: string): string | null {
  if (code === '') return country === '' ? null : bestOption(country, options);
  const pattern = new RegExp(`(^|[^\\d])\\+?\\s?${code}(?!\\d)`);
  const coded = options.filter((option) => pattern.test(option));
  if (coded.length === 1) return coded[0]!;
  if (coded.length > 1) {
    const ranked = [...coded].sort((a, b) => similarity(country, b) - similarity(country, a));
    return ranked[0]!;
  }
  return country === '' ? null : bestOption(country, options);
}

function tenDigits(national: string): string {
  const digits = national.replace(/\D/g, '');
  return digits.length === 10 ? `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}` : digits;
}

/** A field the reference answered from its own conventions, answered so from the profile; undefined for any other. */
export function presetAnswer(rule: EngineRule, profile: Profile, countryName: CountryName): unknown {
  const label = matchKey(text(rule.label));
  const description = text(rule.description).trim();
  const phone = profile.contact.phone;
  const code = phone?.countryCallingCode?.replace(/^\+/, '') ?? '';
  const phoneCountry = phone?.country ?? profile.address?.country ?? '';
  const countryText = phoneCountry === '' ? '' : countryName(phoneCountry);
  const options = optionsOf(rule);
  if (/^Select the country calling code/i.test(description)
    || (options.length > 0 && (PHONE_CODE_LABELS.has(label) || /^Return the phone country calling code/i.test(description)))) {
    return phoneCodeOption(options, code, countryText) ?? undefined;
  }
  if (PHONE_CODE_LABELS.has(label) || /^Return the phone country calling code/i.test(description)) {
    return phoneCountryCodeOf(profile, countryName) || undefined;
  }
  if (/^Return the country name shown in the phone country selector/i.test(description)) {
    return countryText || undefined;
  }
  if (/^Return the 10 national phone digits/i.test(description)) {
    return tenDigits(nationalPhoneOf(profile)) || undefined;
  }
  if (/^Return only the (national )?phone number/i.test(description)) {
    return nationalPhoneOf(profile) || undefined;
  }
  if (/^Return the full international phone number/i.test(description)) {
    return internationalPhoneOf(profile) || undefined;
  }
  return undefined;
}

const ISO_DATE = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/;

function firstNumber(value: string): string | null {
  const match = /-?\d[\d,]*(?:\.\d+)?/.exec(value);
  return match === null ? null : match[0].replace(/,/g, '');
}

/**
 * A description that asks for a number alone (the reference's numeric and salary boxes: careers-page's "Return a numeric
 * value only", ADP MyJobs' "Return one non-negative number for the salary amount", Avature's "a single non-negative
 * number", JobScore's "as a number (digits only)", iCIMS's number fields' "Return an integer using digits only",
 * RippleHire's "as a non-negative whole number of days").
 */
export const NUMBER_LAYOUT = /\b(?:digits only|using digits|numeric (?:amount|value)s?|one (?:salary|numeric) amount|non-negative (?:salary )?(?:number|amount)|single non-negative number|whole number|as a number|specific number|numeric currency amount|an integer)\b/i;

/** Two amounts joined as a range ("120,000-140,000", "$120k to $150k"), at the joint. */
const RANGE_JOINT = /\s*(?:-|–|—|\bto\b)\s*(?=\S{0,4}\s?\d)/;

/**
 * 2026-12-09 (salary FX5; the owner's decision on pay, D1): the amount a number box takes from a planned answer, as
 * plain digits: the one amount it states with its scale read (core/resolver/pay.ts parsePayAmount: "120k" is 120000,
 * "$1.2M" 1200000, "$120,000 per year" 120000), the first of a range ("120,000-140,000" is 120000); else its first number
 * as written (a negative one too).
 */
export function amountText(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed.startsWith('-')) {
    const amount = parsePayAmount(trimmed) ?? parsePayAmount(trimmed.split(RANGE_JOINT)[0] ?? '');
    if (amount !== null) return String(amount);
  }
  return firstNumber(trimmed);
}

/** A planned answer in the form its rule's description asks (unchanged when it asks none this module knows). */
export function formatAnswer(rule: EngineRule, value: unknown, _profile: Profile, _countryName: CountryName): unknown {
  if (typeof value !== 'string') return value;
  const description = text(rule.description);
  if (description === '') return value;
  const date = ISO_DATE.exec(value.trim());
  if (date !== null) {
    const [, year, month, day] = date;
    if (/YYYY-MM format/i.test(description) && month !== undefined) return `${year}-${month}`;
    if (/MM\/DD\/YYYY/i.test(description) && month !== undefined) return `${month}/${day ?? '01'}/${year}`;
    if (/\bMM\/YYYY\b/i.test(description) && month !== undefined) return `${month}/${year}`;
    if (/only the year/i.test(description)) return year;
    if (/only the month/i.test(description) && month !== undefined) return month;
  }
  if (/\bGPA\b/i.test(description) && /number/i.test(description)) {
    return firstNumber(value.split('/')[0] ?? value) ?? value;
  }
  if (NUMBER_LAYOUT.test(description)) return amountText(value) ?? value;
  return value;
}
