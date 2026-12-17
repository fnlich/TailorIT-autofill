/*
 * The numeric-range rule (docs/design/core.md §4.3) for salary and years of experience: the value must fall inside
 * exactly one option's range ("$100k–$120k", "3-5 years", "10+", "Less than 2 years"). A value on a boundary two
 * options share is ambiguous, so nothing is chosen. An option written in another currency, or in another unit of
 * time ("1-2 months" for a value in weeks), is never chosen.
 * 2026-12-09 (the owner's D1: "Pay may be converted between hourly, weekly, monthly and yearly (2,080 hours, 52 weeks,
 * 12 months a year); currency is never converted"), for pay alone: a band in another of those periods is read with the
 * pay converted into it ("$25 - $30 per hour" for a yearly 57,000); a pay on the boundary two bands share takes the
 * upper one (its own low end: "$100k - $120k" | "$120k - $140k" for 120,000); and where no band holds it, the nearest
 * band is chosen, at MATCH_RANGE_NEAREST (written, flagged), so a required band list is never left for want of an exact
 * band. Years and weeks keep the rule as it was.
 */
import { MATCH_RANGE } from '../confidence';
import { convertPay, isPayPeriod } from '../resolver/pay';
import { fold } from '../text/fold';
import type { IntendedValue } from '../types/intent';
import { substantive } from './prepare';
import { stageHit, type StageHit } from './rank';
import type { PreparedOptions } from './types';

/** 2026-12-09 (D1): a pay band chosen as the nearest where none holds the pay: below the fill line, so the write is
 *  flagged (0.92 × 0.8 is 0.736, in the flag band). */
export const MATCH_RANGE_NEAREST = 0.8;

/** A parsed range: [lo, hi], each end open or closed. */
export interface NumericRange {
  lo: number;
  hi: number;
  loOpen: boolean;
  hiOpen: boolean;
  /** ISO 4217 when the label shows a currency symbol. */
  currency: string | null;
  /** The unit of time the label names, if any. */
  unit: 'year' | 'month' | 'week' | 'day' | 'hour' | null;
}

const NUMBER = /([$€£])?\s?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s?(k|m)?(?![a-z0-9])/g;
const CURRENCY: Readonly<Record<string, string>> = { '$': 'USD', '€': 'EUR', '£': 'GBP' };
const BETWEEN = /^\s*(?:-|–|—|to|and|through)\s*$/;
const AT_LEAST_AFTER = /^\s*(?:\+|or more|or above|and above|and up|plus|or higher|or greater)/;
const AT_MOST_AFTER = /^\s*(?:or less|or fewer|or below|or under)/;
/** 2026-12-16 (§62): an age bracket's open end, its years named or not ("40 years or older", "65 and over", "17 and
 *  under"); only these, so a bracket of years of experience reads as it did. */
const AGE_AT_LEAST_AFTER = /^\s*(?:years?\s+)?(?:of\s+age\s+)?(?:or|and)\s+(?:older|over|above)\b/;
const AGE_AT_MOST_AFTER = /^\s*(?:years?\s+)?(?:of\s+age\s+)?(?:or|and)\s+(?:younger|under|below)\b/;
const MORE_THAN_BEFORE = /(?:more than|over|greater than|above)\s*$/;
const AT_LEAST_BEFORE = /(?:at least|minimum(?: of)?|min\.?)\s*$/;
const LESS_THAN_BEFORE = /(?:less than|under|below|fewer than)\s*$/;
const AT_MOST_BEFORE = /(?:up to|at most|maximum(?: of)?|max\.?|no more than)\s*$/;
const UNITS: ReadonlyArray<[NumericRange['unit'], RegExp]> = [
  ['year', /\b(?:years?|yrs?|annual(?:ly)?|per annum|yearly)\b/], ['month', /\b(?:months?|mos?|monthly)\b/],
  ['week', /\b(?:weeks?|wks?|weekly)\b/], ['day', /\b(?:days?|daily)\b/], ['hour', /\b(?:hours?|hrs?|hourly)\b/],
];

function amount(digits: string, multiplier: string | undefined): number {
  const base = Number(digits.replace(/,/g, ''));
  return multiplier === 'k' ? base * 1000 : multiplier === 'm' ? base * 1_000_000 : base;
}

/** The range an option label states, or null when it states none (or more than two numbers). */
export function parseRange(label: string): NumericRange | null {
  const text = fold(label);
  const found = [...text.matchAll(NUMBER)];
  if (found.length === 0 || found.length > 2) return null;
  const symbol = found.find((match) => match[1] !== undefined)?.[1];
  const currency = symbol === undefined ? null : CURRENCY[symbol] ?? null;
  const unit = UNITS.find(([, re]) => re.test(text))?.[0] ?? null;
  const first = found[0]!;
  const firstEnd = first.index + first[0].length;
  if (found.length === 2) {
    const second = found[1]!;
    if (!BETWEEN.test(text.slice(firstEnd, second.index))) return null;
    const multiplier = first[3] ?? second[3];
    const a = amount(first[2]!, multiplier);
    const b = amount(second[2]!, second[3]);
    return { lo: Math.min(a, b), hi: Math.max(a, b), loOpen: false, hiOpen: false, currency, unit };
  }
  const value = amount(first[2]!, first[3]);
  const before = text.slice(0, first.index);
  const after = text.slice(firstEnd);
  if (AT_LEAST_AFTER.test(after) || AT_LEAST_BEFORE.test(before) || AGE_AT_LEAST_AFTER.test(after)) {
    return { lo: value, hi: Infinity, loOpen: false, hiOpen: true, currency, unit };
  }
  if (MORE_THAN_BEFORE.test(before)) return { lo: value, hi: Infinity, loOpen: true, hiOpen: true, currency, unit };
  if (LESS_THAN_BEFORE.test(before)) return { lo: -Infinity, hi: value, loOpen: true, hiOpen: true, currency, unit };
  if (AT_MOST_BEFORE.test(before) || AT_MOST_AFTER.test(after) || AGE_AT_MOST_AFTER.test(after)) {
    return { lo: -Infinity, hi: value, loOpen: true, hiOpen: false, currency, unit };
  }
  return { lo: value, hi: value, loOpen: false, hiOpen: false, currency, unit };
}

/** Whether `value` lies in `range`. */
export function inRange(value: number, range: NumericRange): boolean {
  const aboveLo = range.loOpen ? value > range.lo : value >= range.lo;
  const belowHi = range.hiOpen ? value < range.hi : value <= range.hi;
  return aboveLo && belowHi;
}

/** The unit of time an intended number is in. */
function unitOf(unit: Extract<IntendedValue, { kind: 'number' }>['unit']): NumericRange['unit'] {
  switch (unit) {
    case 'currency-year':
    case 'years':
      return 'year';
    case 'currency-month':
      return 'month';
    case 'currency-week':
    case 'weeks':
      return 'week';
    case 'currency-hour':
      return 'hour';
  }
}

/** The value in a band's own unit: as it is in its own unit or in none; a pay converted into another period (D1);
 *  null for any other unit. */
function valueIn(intended: Extract<IntendedValue, { kind: 'number' }>, wanted: NumericRange['unit'], pay: boolean,
  range: NumericRange): number | null {
  if (range.unit === null || range.unit === wanted) return intended.value;
  if (!pay || wanted === null || !isPayPeriod(wanted) || !isPayPeriod(range.unit)) return null;
  return convertPay(intended.value, wanted, range.unit);
}

/** How far a value lies outside a range (0 inside it). */
const distanceOf = (value: number, range: NumericRange) => (value < range.lo ? range.lo - value
  : value > range.hi ? value - range.hi : 0);

/** The numeric-range rule's hit: the one option whose range holds the value. 2026-12-09 (D1), for pay: a band in
 *  another period read with the pay converted, the upper of two bands whose shared boundary it sits on, else the one
 *  nearest band (module header). */
export function rangeHits(intended: Extract<IntendedValue, { kind: 'number' }>, options: PreparedOptions): StageHit[] {
  const wantedUnit = unitOf(intended.unit);
  const pay = intended.unit.startsWith('currency-');
  const bands = options.list.flatMap((option) => {
    if (!substantive(option)) return [];
    const range = parseRange(option.clean);
    if (!range) return [];
    const currencyKnown = range.currency !== null && intended.currency !== undefined;
    if (currencyKnown && range.currency !== intended.currency) return [];
    const value = valueIn(intended, wantedUnit, pay, range);
    return value === null ? [] : [{ option, range, value }];
  });
  const holding = bands.filter((band) => inRange(band.value, band.range));
  const hit = (band: (typeof bands)[number], confidence: number) => [stageHit(band.option, 'alias', 'numeric-range',
    confidence, `key:${band.option.fullKey}`)];
  if (holding.length === 1) return hit(holding[0]!, MATCH_RANGE);
  if (!pay) return [];
  // Two bands that share the boundary the pay sits on: the upper one, whose own low end it is.
  if (holding.length === 2) {
    const upper = holding.filter((band) => band.range.lo === band.value && !band.range.loOpen);
    const lower = holding.filter((band) => band.range.hi === band.value && !band.range.hiOpen);
    return upper.length === 1 && lower.length === 1 && upper[0] !== lower[0] ? hit(upper[0]!, MATCH_RANGE) : [];
  }
  if (holding.length > 0 || bands.length < 2) return [];
  // No band holds it: the nearest, in the pay's own period, when exactly one is.
  const distance = (band: (typeof bands)[number]) => {
    const scale = band.value === 0 ? 1 : intended.value / band.value;
    return distanceOf(band.value, band.range) * scale;
  };
  const nearest = Math.min(...bands.map(distance));
  const closest = bands.filter((band) => distance(band) === nearest);
  return closest.length === 1 ? hit(closest[0]!, MATCH_RANGE_NEAREST) : [];
}
