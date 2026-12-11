/*
 * Pay (2026-12-09, the owner's decisions D1 and D6): the arithmetic a salary answer is made with, pure and in one
 * place.
 * - Periods (D1: "Pay may be converted between hourly, weekly, monthly and yearly (2,080 hours, 52 weeks, 12 months a
 *   year); currency is never converted"): convertPay moves an amount between those four; a day's pay never converts,
 *   nor does pay every two weeks, and neither does an amount in another currency than the one asked.
 * - Amounts: parsePayAmount reads one amount ("120k", "$120,000", "1.2M", "62.50"); parsePostedPay reads a posted range
 *   as TailorIT's Jobs page writes it ("$120k - $150k/yr", "Up to $150k/yr", "$120k+/yr", "$60/hr", "CA$90k/yr") or as a
 *   posting words it ("USD 120,000 - 150,000 per year").
 * - The expectation (D1): "Without the AI …, the extension computes it: the profile minimum, clamped the same way":
 *   into the job's posted range when the person keeps within it ("Keep within the job's posted salary range", off by
 *   default) and a posted range in the answer's currency is known ("target 120–150K vs posted 200–250K gives 200K"),
 *   else into the profile's own target range. expectedPay gives it with the range's two ends clamped the same way;
 *   boundPay is that clamp for any figure (the AI's, which D1 also clamps).
 * - Writing it in the field's shape (payAskOf, payText): a box in the question's own scale ("in thousands" 120, "e.g.
 *   120k" 120k, lakhs, crores, millions), a range question as "lo-hi", a minimum box its low end and a maximum box its
 *   high end (a profile with no maximum gives its minimum there), an integer box a whole number; a band list takes the
 *   number (matcher/range.ts converts it into each band's period); a pay basis control its period (payBasisOf: D6's
 *   "the profile's period, else the posting's, else Annually", the amount then written in that basis).
 * - Currency (D6): "the profile's expected-salary currency, else the posting's currency, else the posting country's,
 *   else the profile address country's (US gives USD)" (currencyOfCountry), matched in a list's own words
 *   (currencyOption: "United States Dollar ( USD )", "USD $", "US Dollar", "$").
 * - Wave 2 (D1: "TailorIT's AI decides the expected-salary figure"): the period and currency a field asks its figure in
 *   (payFrameOf: the AI's pay context names them), D1's bounds for a band the AI chose (payBoundsOf), a figure decided
 *   for the field (PayContext.placed), and the lead's L1, the posted minimum where the profile names no pay and no AI
 *   answers (PayContext.postedMinimum).
 * - 2026-12-10 (audit, R2-01 to R2-09, R4-01): a question is read by what it asks, not by what it quotes of the posting
 *   (payAskOf: its part, period and scale; currenciesNamed: a currency written out beats a sign's guesses); a number
 *   box takes one plain figure (payBoxAsk); a target with no maximum is open above (payBoundsOf); a day's posted pay is
 *   never used (postedRangeIn); a posted pay with no period takes the one its size gives, as TailorIT reads it
 *   (postedPeriodOf, periodBySize).
 * Nothing here reads the clock, the page or the profile beyond what it is given.
 */
import type { FieldFormat } from '../enums';
import { cutInjected } from '../guard/injected';
import { normalize } from '../text/normalize';
import type { FieldSpec, Option } from '../types/field';
import type { Salary } from '../types/profile';

/** The periods pay converts between (D1). */
export const PAY_PERIODS = ['year', 'month', 'week', 'hour'] as const;
export type PayPeriod = (typeof PAY_PERIODS)[number];
/** A period a posting, a question or a pay basis control may name: a day's pay too, and another period ('other': every
 *  two weeks, twice a month), neither of which converts (D1 names no day nor fortnight). */
export type AnyPayPeriod = PayPeriod | 'day' | 'other';

/** How many of each period make a year (D1: 2,080 hours, 52 weeks, 12 months). */
export const PERIODS_PER_YEAR: Readonly<Record<PayPeriod, number>> = { year: 1, month: 12, week: 52, hour: 2080 };

/** 2026-12-09 (D1, wave 2): the most years of experience a pay context names, the person's or the job's (the
 *  contract's AUTOFILL_EXPERIENCE_YEARS_MAX: pay.test.ts checks they agree). */
export const PAY_YEARS_MAX = 60;

export const isPayPeriod = (period: string | null | undefined): period is PayPeriod =>
  period !== null && period !== undefined && (PAY_PERIODS as readonly string[]).includes(period);

/** An amount paid per `from` as the same pay per `to`; null when either is a day (D1 names no day). */
export function convertPay(amount: number, from: AnyPayPeriod, to: AnyPayPeriod): number | null {
  if (from === to) return amount;
  if (!isPayPeriod(from) || !isPayPeriod(to)) return null;
  return amount * PERIODS_PER_YEAR[from] / PERIODS_PER_YEAR[to];
}

/** A converted amount as it is written: whole units, an hourly rate to the cent. */
export function roundPay(amount: number, period: AnyPayPeriod): number {
  return period === 'hour' || period === 'day' ? Math.round(amount * 100) / 100 : Math.round(amount);
}

/** A figure clamped into [lo, hi]; an open end (null) bounds nothing. */
export function clampPay(figure: number, range: { lo: number | null; hi: number | null }): number {
  let bound = figure;
  if (range.lo !== null && bound < range.lo) bound = range.lo;
  if (range.hi !== null && bound > range.hi) bound = range.hi;
  return bound;
}

// ── Amounts ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** The marks written before an amount, longest first (TailorIT's Jobs page: packages/shared jobs/salary.ts
 *  CURRENCY_SYMBOL, and the usual ones), each with its currency. */
const PAY_MARKS: ReadonlyArray<readonly [string, string]> = [['US$', 'USD'], ['USD$', 'USD'], ['CA$', 'CAD'],
  ['CAD$', 'CAD'], ['C$', 'CAD'], ['AU$', 'AUD'], ['AUD$', 'AUD'], ['A$', 'AUD'], ['NZ$', 'NZD'], ['SG$', 'SGD'],
  ['S$', 'SGD'], ['HK$', 'HKD'], ['MX$', 'MXN'], ['R$', 'BRL'], ['CN¥', 'CNY'], ['JP¥', 'JPY'], ['$', 'USD'],
  ['£', 'GBP'], ['€', 'EUR'], ['¥', 'JPY'], ['₹', 'INR'], ['₩', 'KRW'], ['₪', 'ILS'], ['₱', 'PHP'], ['₺', 'TRY'],
  ['₽', 'RUB'], ['₦', 'NGN']];
/** The ISO codes an amount may be written with, in capitals ("USD 120,000", "120,000 EUR"; TailorIT writes an unknown
 *  currency's code before its amount). */
export const CURRENCY_CODES: ReadonlySet<string> = new Set(['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'NZD', 'CHF', 'JPY',
  'CNY', 'HKD', 'SGD', 'INR', 'SEK', 'NOK', 'DKK', 'ISK', 'PLN', 'CZK', 'HUF', 'RON', 'BGN', 'ILS', 'AED', 'SAR', 'QAR',
  'KWD', 'BHD', 'OMR', 'BRL', 'MXN', 'ARS', 'CLP', 'COP', 'PEN', 'UYU', 'ZAR', 'NGN', 'KES', 'EGP', 'KRW', 'TWD', 'THB',
  'MYR', 'IDR', 'PHP', 'VND', 'TRY', 'RUB', 'UAH', 'PKR', 'BDT', 'LKR', 'NPR', 'MAD', 'GHS', 'RSD', 'GEL', 'KZT']);

const MARK_SOURCE = PAY_MARKS.map(([mark]) => mark.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
/** One amount: an optional code and mark, digits with comma thousands or none, a decimal part, a "k" or an "M", and a
 *  code after it. */
const AMOUNT = new RegExp(String.raw`(?:\b([A-Z]{3})\s?)?(${MARK_SOURCE})?\s?(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(?:\s?([kKmM])(?![\p{L}]))?(?:\s?([A-Z]{3})\b)?`, 'gu');

interface AmountToken {
  value: number;
  currency: string | null;
  index: number;
  end: number;
}

/** The amounts a text writes, each with the currency its mark or code names. */
function amountsOf(text: string): AmountToken[] {
  return [...text.matchAll(AMOUNT)].map((found) => {
    const [whole, before, mark, digits, scale, after] = found;
    const base = Number(digits!.replace(/,/g, ''));
    const multiplier = scale === undefined ? 1 : /k/i.test(scale) ? 1000 : 1_000_000;
    const code = [before, after].find((each) => each !== undefined && CURRENCY_CODES.has(each));
    const marked = mark === undefined ? undefined : PAY_MARKS.find(([own]) => own === mark)?.[1];
    return { value: base * multiplier, currency: code ?? marked ?? null, index: found.index,
      end: found.index + whole.length };
  }).filter((token) => Number.isFinite(token.value) && token.value > 0);
}

/** One amount a text states ("120k", "$120,000", "1.2M", "62.50", "USD 95,000"); null for none, a range or two. */
export function parsePayAmount(text: string): number | null {
  const found = amountsOf(text.trim());
  return found.length === 1 ? found[0]!.value : null;
}

/** A job's posted pay (TailorIT's lookup): either end may be missing ("$120k+", "Up to $150k"); an unknown period is
 *  yearly, as TailorIT reads one (packages/shared jobs/salary.ts annualize). 2026-12-10 (audit, R4-01): an unknown
 *  period is the one its size gives (postedPeriodOf), as TailorIT now reads the lookup's job.pay. */
export interface PostedPay {
  min: number | null;
  max: number | null;
  currency: string | null;
  period: AnyPayPeriod | null;
}

/** A period D1 converts no pay for besides a day's: every two weeks, twice a month. */
const OTHER_PERIOD = /\bbi-?weekly\b|\bevery\s+(?:two|2)\s+weeks\b|\bfortnight(?:ly)?\b|\bsemi-?monthly\b|\btwice\s+(?:a|per)\s+month\b/i;
/** The period a pay text names after its amount ("/yr", "per hour", "monthly"), or null. */
const POSTED_PERIODS: ReadonlyArray<readonly [AnyPayPeriod, RegExp]> = [
  ['other', OTHER_PERIOD],
  ['hour', /\/\s?(?:hr|hour)\b|\bper\s+hour\b|\ban\s+hour\b|\bhourly\b/i],
  ['day', /\/\s?day\b|\bper\s+day\b|\bdaily\b/i],
  ['week', /\/\s?(?:wk|week)\b|\bper\s+week\b|\bweekly\b/i],
  ['month', /\/\s?(?:mo|month)\b|\bper\s+month\b|\bmonthly\b/i],
  ['year', /\/\s?(?:yr|year)\b|\bper\s+(?:year|annum)\b|\b(?:annual(?:ly)?|yearly|a\s+year)\b/i],
];
const UP_TO = /\b(?:up\s+to|to|at\s+most|maximum(?:\s+of)?|max\.?|no\s+more\s+than)\s*$/i;
const AT_LEAST = /^\s*(?:\+|or\s+more|and\s+(?:above|up)|or\s+above|plus)/i;
const FROM = /\b(?:from|at\s+least|minimum(?:\s+of)?|min\.?|starting\s+(?:at|from))\s*$/i;
const BETWEEN = /^\s*(?:-|–|—|to|and)\s*$/i;

/**
 * A posted pay as TailorIT's Jobs page writes it ("$120k - $150k/yr", "£325k - £390k/yr", "$60/hr", "$120k+/yr", "Up to
 * $150k/yr", "CA$90k/yr", "XYZ 120k/yr") or as a posting words it ("USD 120,000 - 150,000 per year"); null when it
 * states no amount, or more than two.
 */
export function parsePostedPay(text: string | null | undefined): PostedPay | null {
  const source = (text ?? '').replace(/\s+/g, ' ').trim();
  if (source === '') return null;
  const found = amountsOf(source);
  if (found.length === 0 || found.length > 2) return null;
  const currency = found.find((token) => token.currency !== null)?.currency ?? null;
  const period = POSTED_PERIODS.find(([, re]) => re.test(source))?.[0] ?? null;
  const first = found[0]!;
  if (found.length === 2) {
    const second = found[1]!;
    if (!BETWEEN.test(source.slice(first.end, second.index))) return null;
    return { min: Math.min(first.value, second.value), max: Math.max(first.value, second.value), currency, period };
  }
  const before = source.slice(0, first.index);
  if (UP_TO.test(before)) return { min: null, max: first.value, currency, period };
  if (AT_LEAST.test(source.slice(first.end)) || FROM.test(before)) {
    return { min: first.value, max: null, currency, period };
  }
  return { min: first.value, max: first.value, currency, period };
}

/** 2026-12-10 (audit, R4-01): US dollars per unit of each currency, and the currencies whose pay is low in dollar
 *  terms, as TailorIT holds them (packages/shared jobs/salary.ts FX_USD_PER_UNIT, LOWER_PAY_CURRENCIES): only to tell
 *  a period by a pay's size, never to convert an amount (a currency never converts, D1). */
const USD_PER_UNIT: Readonly<Record<string, number>> = { USD: 1, EUR: 1.08, GBP: 1.27, CAD: 0.73, AUD: 0.66, NZD: 0.6,
  CHF: 1.12, JPY: 0.0067, CNY: 0.14, HKD: 0.128, SGD: 0.74, TWD: 0.031, KRW: 0.00074, INR: 0.012, PKR: 0.0036,
  BDT: 0.0085, PHP: 0.018, IDR: 0.000063, MYR: 0.22, THB: 0.028, VND: 0.00004, SEK: 0.095, NOK: 0.093, DKK: 0.145,
  PLN: 0.25, CZK: 0.043, HUF: 0.0028, RON: 0.22, UAH: 0.024, TRY: 0.03, ILS: 0.27, AED: 0.27, SAR: 0.27, EGP: 0.02,
  ZAR: 0.055, NGN: 0.00065, KES: 0.0077, BRL: 0.18, MXN: 0.055, ARS: 0.0011, CLP: 0.0011, COP: 0.00025 };
const LOWER_PAY_CURRENCIES: ReadonlySet<string> = new Set(['INR', 'PKR', 'BDT', 'PHP', 'IDR', 'VND', 'EGP', 'NGN',
  'KES', 'UAH', 'ARS', 'CLP', 'COP', 'BRL', 'MXN', 'TRY']);

/**
 * 2026-12-10 (audit, R4-01): the period a pay's size gives, exactly as TailorIT tells it (packages/shared
 * jobs/salary.ts periodBySize): in US dollars, under $300 an hour, under $1,000 a day, under $20k a month, else a
 * year; for the lower-pay currencies under $15 an hour, under $5k a month, else a year. No currency, or one the table
 * does not hold, is read as US dollars.
 */
export function periodBySize(value: number, currency: string | null): PayPeriod | 'day' {
  const code = (currency ?? 'USD').toUpperCase();
  const usd = value * (Object.hasOwn(USD_PER_UNIT, code) ? USD_PER_UNIT[code]! : 1);
  if (LOWER_PAY_CURRENCIES.has(code)) return usd < 15 ? 'hour' : usd < 5000 ? 'month' : 'year';
  if (usd < 300) return 'hour';
  if (usd < 1000) return 'day';
  if (usd < 20000) return 'month';
  return 'year';
}

/**
 * 2026-12-10 (the audit's review, E-01, as TailorIT's packages/shared jobs/salary.ts plainPeriodBySize): the period a
 * pay's size makes certain, an hour's or a year's (periodBySize); null for a size between, a day's or a month's by
 * periodBySize, which fits two readings (INR 3-4 lakh is a junior's year and a senior's month), and for a currency the
 * table holds no rate for (E-05: TailorIT gives no pay for one; an unknown currency is never sized as US dollars).
 */
export function plainPeriodBySize(value: number, currency: string | null): 'hour' | 'year' | null {
  if (currency !== null && !Object.hasOwn(USD_PER_UNIT, currency.toUpperCase())) return null;
  const period = periodBySize(value, currency);
  return period === 'hour' || period === 'year' ? period : null;
}

/** 2026-12-10 (audit, R4-01: TailorIT's lookup may hand a posted pay with no period, which was read as a year, so an
 *  hourly $25-$30 became $25-$30 a year): a posted pay's period, else the one its size makes certain
 *  (plainPeriodBySize, on its maximum, else its minimum, as TailorIT reads it: the audit's review, E-01); null with
 *  no amount, or a size that makes none certain. */
export function postedPeriodOf(posted: Pick<PostedPay, 'min' | 'max' | 'currency' | 'period'>): AnyPayPeriod | null {
  if (posted.period !== null) return posted.period;
  const amount = posted.max ?? posted.min;
  return amount === null ? null : plainPeriodBySize(amount, posted.currency);
}

// ── The expectation (D1) ─────────────────────────────────────────────────────────────────────────────────────────

/** What a pay answer reads besides the profile (plan/frame.ts gives it each field): the job's posted pay, the person's
 *  "Keep within the job's posted salary range", and the period its section's pay basis control takes. */
export interface PayContext {
  /** The job's posted pay, when the run's lookup knows it. */
  posted?: PostedPay;
  /** "Keep within the job's posted salary range" (the extension's Settings; off by default). */
  keepWithinPosted?: boolean;
  /** The period the field's section's pay basis control takes (payBasisOf), when the section has one. */
  basis?: AnyPayPeriod;
  /** The posting's country (ISO alpha-2), for its currency (D6): the lookup's, else the one its location names. */
  postingCountry?: string;
  /** 2026-12-09 (D1, wave 2): a figure already decided for the field, in its period and currency: TailorIT's AI's band
   *  that lay wholly outside D1's bounds, moved to the bound it passed (plan/frame.ts). The expected pay is that figure,
   *  and a band list takes the band holding it (matcher/range.ts). */
  placed?: PlacedPay;
  /** 2026-12-09 (the lead's L1: "No expected salary in the profile, the AI not allowed or not answering, 'Keep within
   *  the job's posted salary range' on, and a posted range in the field's currency known: write the posted minimum (in
   *  the field's period), flagged low confidence"): the planner asks it only once no AI answer will come. */
  postedMinimum?: true;
}

/** 2026-12-09 (D1, wave 2): a figure decided for a pay field, in a period it converts in, and its currency (null where
 *  nothing names one). */
export interface PlacedPay {
  amount: number;
  period: PayPeriod;
  currency: string | null;
}

/** A range in one period: each end, or null where it is open. */
export interface PayRange {
  lo: number | null;
  hi: number | null;
}

/** The posted range in `period`, for an answer in `currency`: null when none is posted, its currency is another (never
 *  converted), or its period does not convert. A posted range with no currency named is taken as the answer's.
 *  2026-12-10 (audit): one with no period is in the one its size gives (postedPeriodOf, R4-01); a day's is never used,
 *  not even for a day's answer (R2-07: "a day's pay ... never convert[s]", so it is not sent to TailorIT's AI either:
 *  plan/frame.ts postedRangeOf), so the person's "Keep within the job's posted salary range" never holds a figure to a
 *  range TailorIT was not told of. */
export function postedRangeIn(posted: PostedPay | undefined, period: AnyPayPeriod, currency: string): PayRange | null {
  if (posted === undefined || (posted.min === null && posted.max === null)) return null;
  if (posted.currency !== null && posted.currency !== currency) return null;
  // 2026-12-10 (the audit's review, E-01): a posted pay of no period its size makes certain is no range, never a
  // year's by default.
  const from = postedPeriodOf(posted);
  if (from === null || from === 'day') return null;
  const lo = posted.min === null ? null : convertPay(posted.min, from, period);
  const hi = posted.max === null ? null : convertPay(posted.max, from, period);
  if ((posted.min !== null && lo === null) || (posted.max !== null && hi === null)) return null;
  return { lo, hi };
}

/** The bounds D1 clamps a figure into: the posted range (in the answer's period and currency) while the person keeps
 *  within it and one is known, else the profile's target range (in that period, in its own currency only); null when
 *  neither is known. 2026-12-09 (wave 2): exported, for the check of the AI's band (plan/frame.ts). 2026-12-10 (audit,
 *  R2-05): a target with no maximum ("Empty: no maximum", TailorIT's profile) is open above, as TailorIT's AI is told
 *  ("at least N": plan/frame.ts payContextOf), so the AI's figure above its minimum stands. */
export function payBoundsOf(period: AnyPayPeriod, currency: string, fit: PayFit): PayRange | null {
  const posted = fit.keepWithinPosted === true ? postedRangeIn(fit.posted, period, currency) : null;
  if (posted !== null) return posted;
  const target = fit.target;
  if (target === undefined || target.currency !== currency) return null;
  const lo = convertPay(target.min, target.period, period);
  const open = target.max === undefined || target.max < target.min;
  const hi = open ? null : convertPay(target.max!, target.period, period);
  return lo === null || (!open && hi === null) ? null : { lo, hi };
}

/** What D1's clamp reads: the profile's target range, the posted pay and the person's setting. */
export interface PayFit {
  target?: Salary;
  posted?: PostedPay;
  keepWithinPosted?: boolean;
}

/** D1's clamp for any figure in `period` and `currency` (the AI's, in wave 2): into the posted range when the person
 *  keeps within it and one in that currency is known, otherwise into the profile's target range when there is one;
 *  unchanged with neither. Not rounded: roundPay lays it out. */
export function boundPay(figure: number, period: AnyPayPeriod, currency: string, fit: PayFit): number {
  const bounds = payBoundsOf(period, currency, fit);
  return bounds === null ? figure : clampPay(figure, bounds);
}

/** The expected pay in one period (expectedPay): the figure D1 writes (the profile's minimum, clamped), and the range's
 *  two ends clamped the same way; whether a conversion or the posted range changed any of them. */
export interface ExpectedPay {
  figure: number;
  lo: number;
  hi: number;
  /** The amounts are the profile's in another period. */
  converted: boolean;
  /** The posted range moved one of them. */
  clamped: boolean;
}

/**
 * D1's deterministic expectation in `period`: the profile's minimum (and its range's two ends, the maximum being the
 * minimum where the profile names none), converted into `period` (rounded as written: roundPay), then clamped into the
 * posted range while the person keeps within it and one in the profile's currency is known (else they already lie in
 * the profile's own range). Null when the period does not convert (a day's, every two weeks).
 */
export function expectedPay(target: Salary, period: AnyPayPeriod,
  context: Pick<PayContext, 'posted' | 'keepWithinPosted'>): ExpectedPay | null {
  const min = convertPay(target.min, target.period, period);
  const max = convertPay(target.max ?? target.min, target.period, period);
  if (min === null || max === null) return null;
  const posted = context.keepWithinPosted === true ? postedRangeIn(context.posted, period, target.currency) : null;
  const ends = [min, Math.max(min, max)].map((amount) => {
    const clamped = posted === null ? amount : clampPay(amount, posted);
    return { amount: clamped === amount ? roundPay(amount, period) : clamped, moved: clamped !== amount };
  });
  const [lo, hi] = [ends[0]!, ends[1]!];
  return { figure: lo.amount, lo: lo.amount, hi: hi.amount, converted: period !== target.period,
    clamped: lo.moved || hi.moved };
}

// ── What a pay question asks ─────────────────────────────────────────────────────────────────────────────────────

/** The words each period is named with in a pay question (a week or a day only by their own words). Every two weeks or
 *  twice a month first, which "weekly" and "monthly" would otherwise read ("bi-weekly"). 2026-12-10 (audit, R2-09):
 *  "hr" only as a unit ("/hr", "per hr", "$50 hr"), never HR the department ("HR Manager", "Our HR team"). */
const PERIOD_NAMES: ReadonlyArray<readonly [AnyPayPeriod, RegExp]> = [
  ['other', new RegExp(OTHER_PERIOD.source, 'gi')],
  ['hour', /\b(?:hour|hourly|per\s+hour|an\s+hour)\b|\/\s?hrs?\b|\bper\s+hrs?\b|\d\s?hrs?\b/gi],
  ['day', /\b(?:daily|per\s+day|day\s+rate)\b/gi],
  ['week', /\b(?:weekly|per\s+week|wk)\b/gi],
  ['month', /\b(?:month|monthly|per\s+month|a\s+month)\b/gi],
  // "LPA": lakhs per annum.
  ['year', /\b(?:annual|annually|annum|yearly|year|per\s+year|a\s+year|lpa)\b/gi],
];
/** 2026-12-10 (audit, R2-03): a period the question rules out ("an annual amount, not hourly"). */
const PERIOD_RULED_OUT = /\b(?:not|never|rather\s+than|instead\s+of)\s+(?:an?\s+|the\s+|in\s+)?(?:hourly|hour|annual(?:ly)?|yearly|year|monthly|month|weekly|week|daily|day)\b/gi;
/** 2026-12-10 (audit, R2-03): a salary offered beside another period, a choice the person makes ("Desired Salary or
 *  Hourly Rate", "salary/hourly rate"): the salary is a year's there. */
const SALARY_OR_RATE = /\b(?:salary|salaried)\b(?:\s+\w+)?\s*(?:\bor\b|\/|\band\/or\b)\s*(?:\w+\s+)?(?:hourly|hour|daily|weekly|monthly)\b|\b(?:hourly|hour|daily|weekly|monthly)\b(?:\s+\w+)?\s*(?:\bor\b|\/|\band\/or\b)\s*(?:\w+\s+)?(?:salary|salaried)\b/i;

/** 2026-12-10 (the audit's review, A2): a period's word before the pay it names ("hourly rate", "annual base salary",
 *  "day rate") or in a choice ("hourly or annual"), never "HR"; and the unit after a pay ("rate per hour", "pay/hr"). */
const PERIOD_ADJECTIVE = String.raw`(?:bi-?weekly|semi-?monthly|fortnightly|hourly|hour|daily|day|weekly|week|monthly|month|annual(?:ly|ized)?|annum|yearly|year)`;
const PERIOD_UNIT = String.raw`(?:hour|hrs?|day|week|wk|month|year|annum)`;
const PAY_NOUN = String.raw`(?:salary|salaries|pay|rate|wages?|compensation|comp|income|earnings|ctc|base|remuneration|stipend|amount|figure|expectations?)`;
/** 2026-12-10 (the audit's review, A2): a period joined to the pay asked, which names the figure's period whatever
 *  else the question says ("What is your expected hourly rate for this 6-month contract?"). */
const PERIOD_WITH_PAY = new RegExp(String.raw`\b(${PERIOD_ADJECTIVE})\s+(?:[\w-]+\s+){0,2}?${PAY_NOUN}\b`
  + String.raw`|\b${PAY_NOUN}\s+(?:[\w-]+\s+){0,2}?(?:per|each)\s+(${PERIOD_UNIT})\b`
  + String.raw`|\b${PAY_NOUN}\s+an?\s+(${PERIOD_UNIT})\b|\b${PAY_NOUN}\s*\/\s*(${PERIOD_UNIT})\b`, 'gi');
/** 2026-12-10 (the audit's review, A2): two periods offered as alternatives ("hourly or annual", "annual/hourly", "per
 *  hour or per year"): the person's choice. */
const PERIOD_CHOICE = new RegExp(String.raw`\b(?:per\s+|an?\s+)?${PERIOD_ADJECTIVE}\s*,?\s*(?:or|\/|and\/or)\s*`
  + String.raw`(?:per\s+|an?\s+)?${PERIOD_ADJECTIVE}\b`, 'i');
/** 2026-12-10 (the audit's review, A2): a period's word that names no period of the figure: a length of time ("a
 *  6-month contract", "the first year", "for 40hrs", "20 hours per week") or how often pay is paid ("paid
 *  bi-weekly"); never an amount's unit ("$50 hr"). */
const NOT_THE_FIGURES_PERIOD = new RegExp([
  String.raw`(?<![$\u{00A3}\u{20AC}\u{20B9}\u{00A5}]\s?)(?<![\d.,])\b\d+(?:\.\d+)?(?:\s*(?:-|\u2013|to)\s*\d+(?:\.\d+)?)?`
    + String.raw`[\s-]*(?:hours?|hrs?|days?|weeks?|wks?|months?|mos?|years?|yrs?)\b`,
  String.raw`\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|an?)[\s-]+(?:hour|day|week|month|year)s?`
    + String.raw`[\s-]+(?:long|contract|term|assignment|engagement|project|period|position|role|program|internship)\b`,
  String.raw`\b(?:first|second|third|1st|2nd|3rd|next|initial|following)\s+(?:\d+\s+)?(?:hour|day|week|month|year)s?\b`,
  String.raw`\b(?:hours?|hrs?|days?|shifts?)\s*(?:\/|per\b|an?\b|each\b|every\b)\s*(?:day|week|wk|month|year)\b`,
  String.raw`\bpaid\s+(?:out\s+)?(?:every\s+(?:two|other|2)\s+weeks|twice\s+(?:a|per)\s+month|${PERIOD_ADJECTIVE})\b`,
].join('|'), 'giu');

/** 2026-12-10 (the audit's review, A2): the period a period's word names. */
function periodOfWord(word: string): AnyPayPeriod {
  const lower = word.toLowerCase();
  if (OTHER_PERIOD.test(lower)) return 'other';
  if (/^(?:hourly|hour|hrs?)$/.test(lower)) return 'hour';
  if (/^(?:daily|day)$/.test(lower)) return 'day';
  if (/^(?:weekly|week|wk)$/.test(lower)) return 'week';
  if (/^(?:monthly|month)$/.test(lower)) return 'month';
  return 'year';
}

/** The period a pay question names, if any. 2026-12-10 (audit, R2-03): none where it names more than one ("hourly or
 *  annual", "Desired Salary or Hourly Rate"): the person's choice, never one of them taken (the profile's period is
 *  written, else its section's pay basis: D6); a period it rules out ("not hourly") is not named. 2026-12-10 (the
 *  audit's review, A2: "What is your expected hourly rate for this 6-month contract?" named two, so none, and the
 *  yearly figure went into an hourly box): a period joined to the pay asked names it (PERIOD_WITH_PAY), and a length
 *  of time or how often pay is paid names none (NOT_THE_FIGURES_PERIOD); two only when offered as a choice. */
export function payPeriodNamed(text: string): AnyPayPeriod | null {
  if (SALARY_OR_RATE.test(text)) return null;
  const rest = text.replace(PERIOD_RULED_OUT, ' ').replace(NOT_THE_FIGURES_PERIOD, ' ');
  if (PERIOD_CHOICE.test(rest)) return null;
  const joined = new Set<AnyPayPeriod>();
  for (const found of rest.matchAll(PERIOD_WITH_PAY)) {
    const word = found.slice(1).find((group) => group !== undefined);
    if (word !== undefined) joined.add(periodOfWord(word));
  }
  if (joined.size > 0) return joined.size === 1 ? [...joined][0]! : null;
  const named = new Set<AnyPayPeriod>();
  let left = rest;
  for (const [period, words] of PERIOD_NAMES) {
    left = left.replace(words, () => {
      named.add(period);
      return ' ';
    });
  }
  return named.size === 1 ? [...named][0]! : null;
}

/** 2026-12-10 (audit, R2-01, R2-03, R2-06): a question's clauses: its sentences, lines and the parts a semicolon
 *  divides ("e.g. 120k" stays whole: a full stop divides only before a capital), then its parentheticals, each with its
 *  brackets ("(k)", "(min - max)"). */
const BRACKETED = /\([^()]*\)|\[[^[\]]*\]/g;
function clausesOf(text: string): string[] {
  const main = text.replace(BRACKETED, ' ; ').split(/[\n;]|(?<=[?!])\s+|(?<=\.)\s+(?=[A-Z])/);
  return [...main, ...(text.match(BRACKETED) ?? [])].map((clause) => clause.trim()).filter((clause) => clause !== '');
}
/** 2026-12-10 (audit, R2-01, R2-06): a clause that states the posting's pay rather than asks the person's: one that
 *  writes an amount ("The base salary range for this role is $150,000 - $180,000.", "(Base pay range: $200k-$250k)",
 *  "(approx. 104k annually)"), or names the posting's range ("Our range is competitive"), and neither gives an example
 *  ("e.g. 120k") nor addresses the person ("What is your expected salary range for this role?"). */
const POSTED_RANGE_NAMED = /\b(?:range|band)\s+(?:for|of)\s+(?:this|the)\s+(?:role|position|job|opening|posting|requisition)\s+(?:is|are|will|starts?|ranges?)\b|\b(?:range|band)\s+(?:is|are)\b/i;
const EXAMPLE_GIVEN = /\b(?:e\.?\s?g|i\.?\s?e|ex|example|such\s+as|for\s+instance)\b/i;
const ADDRESSES_PERSON = /\b(?:you|your|yours)\b/i;
/** 2026-12-10 (the audit's review, A1: "Expected hourly rate on W2" read as a quote, so its hour was lost and a yearly
 *  figure went into an hourly box): an amount of money a clause writes, as a posting's pay is quoted: one with a
 *  currency's sign or code, a "k" or an "M" ("104k", never "401k"), thousands written with commas ("150,000"), a bare
 *  figure of 10,000 or more ("150000"), or one per a period ("25 per hour", "5000 a month"); never a number inside a
 *  word or of a length of time ("W2", "C2C", "1099", "a 6 month contract", "40hrs", "2026"). */
const RATE_AFTER = /^\s*(?:\/|per\b|an?\b|each\b)\s*(?:hours?|hrs?|day|week|wk|month|mo|year|yr|annum)\b/i;
function writesMoney(clause: string): boolean {
  return amountsOf(clause).some((token) => {
    const written = clause.slice(token.index, token.end).trim();
    if (/^(?:401|403)\s?k$/i.test(written)) return false;
    const before = clause.slice(0, token.index);
    const after = clause.slice(token.end);
    if (/[\p{L}\d]$/u.test(before) || /^[\p{L}\d]/u.test(after)) return false;
    return token.currency !== null || /[kKmM]$/.test(written) || /\d,\d{3}/.test(written) || token.value >= 10_000
      || RATE_AFTER.test(after);
  });
}
const quotesPosting = (clause: string) => !EXAMPLE_GIVEN.test(clause) && !ADDRESSES_PERSON.test(clause)
  && (writesMoney(clause) || POSTED_RANGE_NAMED.test(clause));
/** 2026-12-10 (audit, R2-03, R2-06): a help text's clause that asks for the figure or names its unit ("Enter an hourly
 *  rate", "Please provide your desired annual salary", "Annual base salary in USD", the engine's "Pay period:
 *  Monthly", "(annual)"), not one that mentions pay in passing ("This is a part-time position, 20 hours per week.",
 *  "Bonus is paid monthly.", "Our HR team will review your answer."). */
const ASKS_FIGURE = /\b(?:enter|provide|give|state|specify|indicate|include|write|type|share|input|submit|list|tell\s+us|let\s+us\s+know)\b|\byour\s+(?:\w+\s+){0,3}?(?:salary|pay|rate|compensation|expectations?|amount|figure|wages?|ctc)\b|\b(?:basis|period|frequency|time\s*frame)\s*:|^(?:the\s+|your\s+)?(?:hourly|annual|annualized|yearly|monthly|weekly|daily)\s+(?:\w+\s+)?(?:salary|pay|rate|compensation|amount|wages?|figure|ctc)\b|^\(\s*(?:per\s+)?(?:hour|hourly|annual|annually|yearly|year|annum|monthly|month|weekly|week|daily|day)\s*\)$/i;

/** 2026-12-10 (the audit's review, A3: help text "Per hour", "In thousands (e.g. 120)" or "(in $K)" was ignored, so a
 *  yearly figure in units went into an hourly or a thousands box): a help clause that asks for the answer in a unit
 *  ("Please answer in USD per hour"), or names only the figure's unit or scale ("Per hour", "Hourly", "USD, in
 *  thousands", "Amount in thousands (USD).", "Figures in $000s"); never a length of time ("20 hours per week"). */
const ANSWER_IN = /\b(?:answer|respond|reply)\s+(?:\w+\s+){0,2}?(?:in|as|per|with)\b/i;
const UNIT_FILLER = /\b(?:in|per|an?|the|amounts?|figures?|numbers?|values?|only|please|e\.?\s?g|ex|example|gross|base|pre-?tax)\b|[$\u{00A3}\u{20AC}\u{20B9}\u{00A5}]|\b\d+(?:[.,]\d+)?\b|[()[\]{}.,:;!?'"/\u2013-]/giu;
const UNIT_WORDS = /^(?:\s|hourly|hour|hr|daily|day|weekly|week|monthly|month|annual|annually|annum|yearly|year|thousands?|k|000'?s|lakhs?|lacs?|crores?|millions?|lpa)+$/i;
function namesUnitOnly(clause: string): boolean {
  const rest = clause.replace(/\b[A-Z]{3}\b/g, ' ').replace(UNIT_FILLER, ' ');
  return /\S/.test(rest) && UNIT_WORDS.test(rest);
}
/** 2026-12-10 (audit, R2-03, R2-06): what a question's help text asks of the figure: its clauses that ask for it or
 *  name its unit, without those that quote the posting's pay. */
const helpAsked = (description: string) => clausesOf(description)
  .filter((clause) => (ASKS_FIGURE.test(clause) || ANSWER_IN.test(clause) || namesUnitOnly(clause))
    && !quotesPosting(clause)).join(' ; ');

/** The currencies a dollar sign or the word "dollars" may mean. */
const DOLLAR_CURRENCIES = ['USD', 'CAD', 'AUD', 'NZD', 'SGD', 'HKD', 'TWD', 'MXN', 'ARS', 'CLP', 'COP', 'UYU', 'JMD',
  'TTD', 'BSD', 'BBD', 'BZD', 'BMD', 'KYD', 'XCD', 'FJD', 'NAD', 'LRD', 'GYD', 'SRD', 'BND'] as const;
/** How pay questions name a currency, the most specific first, each with the ISO codes it may mean: a marker found is
 *  taken out of the text, so "US$" is not read again as a bare "$". A sign's letters ("C$", "A$") and the ISO codes
 *  count only in capitals and joined to the sign ("as a $ amount" names no Australian dollars; "CAD" is never the word
 *  "cad"); a currency's name counts in any case. */
const CURRENCY_MARKERS: ReadonlyArray<readonly [RegExp, readonly string[]]> = [
  [/\bUS ?\$/g, ['USD']],
  [/\bCA?N?\$/g, ['CAD']],
  [/\bAU?\$/g, ['AUD']],
  [/\bNZ\$/g, ['NZD']],
  [/\bSG?\$/g, ['SGD']],
  [/\bHK\$/g, ['HKD']],
  [/\bR\$/g, ['BRL']],
  [/\bMX\$/g, ['MXN']],
  [/\bU\.?\s?S\.?\s+dollars?\b|\bamerican\s+dollars?\b/gi, ['USD']],
  [/\bcanadian\s+dollars?\b/gi, ['CAD']],
  [/\baustralian\s+dollars?\b/gi, ['AUD']],
  [/\bnew\s+zealand\s+dollars?\b/gi, ['NZD']],
  [/\bsingapore\s+dollars?\b/gi, ['SGD']],
  [/\bhong\s+kong\s+dollars?\b/gi, ['HKD']],
  [/\bbrazilian\s+reais\b/gi, ['BRL']],
  [/\bmexican\s+pesos?\b/gi, ['MXN']],
  [/\$|\bdollars?\b/gi, DOLLAR_CURRENCIES],
  [/\u{00A3}|\bpounds?\s+sterling\b|\bsterling\b|\bpounds?\b/giu, ['GBP']],
  [/\u{20AC}|\beuros?\b/giu, ['EUR']],
  [/\u{20B9}|\brupees?\b|\blakhs?\b|\blacs?\b|\blpa\b|\bcrores?\b/giu, ['INR', 'PKR', 'LKR', 'NPR', 'BDT']],
  [/\u{00A5}|\byen\b/giu, ['JPY', 'CNY']],
  [/\byuan\b|\brenminbi\b|\bRMB\b/gi, ['CNY']],
  [/\u{20A9}/gu, ['KRW']],
  [/\u{20AA}|\bshekels?\b/giu, ['ILS']],
  [/\u{20B1}/gu, ['PHP']],
  [/\u{20BA}|\blira\b/giu, ['TRY']],
  [/\u{20BD}|\broubles?\b|\brubles?\b/giu, ['RUB']],
  [/\bz\u{0142}|\bzloty\b/giu, ['PLN']],
  [/\bswiss\s+francs?\b/gi, ['CHF']],
  [/\bkronor\b|\bkrona\b/gi, ['SEK', 'ISK']],
  [/\bkroner\b|\bkrone\b/gi, ['NOK', 'DKK']],
  [/\bpesos?\b/gi, ['MXN', 'ARS', 'CLP', 'COP', 'PHP', 'UYU', 'DOP']],
  [/\b(?:USD|EUR|GBP|CAD|AUD|NZD|CHF|JPY|CNY|HKD|SGD|INR|SEK|NOK|DKK|ISK|PLN|CZK|HUF|RON|BGN|ILS|AED|SAR|QAR|KWD|BRL|MXN|ARS|CLP|COP|PEN|ZAR|NGN|KES|EGP|KRW|TWD|THB|MYR|IDR|PHP|VND|TRY|RUB|UAH|PKR|BDT|LKR|NPR)\b/g, []],
];

/** The currencies a pay question names, as ISO codes; empty when it names none. 2026-12-10 (audit, R2-08): a currency
 *  written out ("USD", "US$", "Canadian dollars") beats the ones a sign or a word may mean that it is among ("$",
 *  "dollars", "rupees"): "Desired salary (USD $)" names US dollars alone; a sign none of those written out may be still
 *  names its own ("Salary (EUR or $)"). */
export function currenciesNamed(text: string): Set<string> {
  const found: Array<readonly string[]> = [];
  let rest = text;
  for (const [marker, codes] of CURRENCY_MARKERS) {
    rest = rest.replace(marker, (match) => {
      found.push(codes.length > 0 ? codes : [match]);
      return ' ';
    });
  }
  const written = new Set(found.filter((codes) => codes.length === 1).flat());
  const named = new Set(written);
  for (const codes of found) {
    if (codes.length > 1 && !codes.some((code) => written.has(code))) for (const code of codes) named.add(code);
  }
  return named;
}

/** The scales a pay question may ask in, the largest first: crores, millions, lakhs ("LPA": lakhs a year), thousands
 *  ("in thousands", "(k)", "$K", "000s"); a question whose own example writes "120k" takes the "k" too. 401(k) is no
 *  scale. */
const PAY_SCALES: ReadonlyArray<readonly [RegExp, number]> = [
  [/\bcrores?\b/i, 10_000_000],
  [/\bin\s+millions\b|\bmillions?\b/i, 1_000_000],
  [/\blakhs?\b|\blacs?\b|\blpa\b/i, 100_000],
  [/\bin\s+(?:thousands|k)\b|\bthousands\b|\(\s*k\s*\)|[$\u{00A3}\u{20AC}\u{20B9}\u{00A5}]\s?k\b|(?:\b|')000'?s\b/iu, 1000],
];
/** 2026-12-10 (audit, R2-06): the question's own example in thousands ("e.g. 120k", "for example $120k"), never an
 *  amount it quotes ("The range for this role is $120K - $150K", "approx. 104k annually"). */
const EXAMPLE_K = /\b(?:e\.?\s?g|ex(?:ample)?|for\s+example|such\s+as|for\s+instance)\b\.?\s*[:,]?\s*[$\u{00A3}\u{20AC}\u{20B9}\u{00A5}]?\s?(?!401k\b)\d+(?:[.,]\d+)?\s?k\b/iu;

/** What a pay question asks for (payAskOf): its own period, currencies and scale, and which part of a range its box
 *  takes. */
export interface PayAsk {
  /** The period it names, else null. */
  period: AnyPayPeriod | null;
  /** The currencies it names, as ISO codes (empty: none). */
  currencies: ReadonlySet<string>;
  /** What one unit written stands for: 1, or 1,000, 100,000, 1,000,000 or 10,000,000. */
  scale: number;
  /** Its own example writes thousands with a "k" ("e.g. 120k"): the answer does too. */
  suffix: '' | 'k';
  /** One figure, the low or the high end of a range, or the range itself ("Expected pay range"). */
  part: 'single' | 'min' | 'max' | 'range';
}

/** A range asked for: the word, or both its ends named ("Salary expectations (min - max)"). 2026-12-10 (audit, R2-01):
 *  the range the person is asked for ("Expected pay range", "Salary range", "What range are you looking for?"), read
 *  without the clauses that quote the posting's range (payAskOf). */
const ASKS_RANGE = /\b(?:salary|pay|compensation|wage|rate|ctc|expected|desired|target|preferred|requested)\s+(?:\w+\s+){0,2}?range\b|\brange\b(?:\s+\w+){0,4}?\s+(?:you|expected|desired|wanted|sought)\b|^\s*range\s*$|\bmin(?:imum)?\b.*\bmax(?:imum)?\b|\b(?:as|in)\s+a\s+range\b|\b(?:give|provide|enter|state|share|list|specify|indicate|include)\s+(?:us\s+)?(?:a|your)\s+(?:\w+\s+)?range\b/;
/** 2026-12-10 (the audit's review, A4: ADP's "Based on the salary range provided in the job description for this
 *  role, what are your salary expectations?" read as a range asked, so TailorIT's AI was never asked): the posting's
 *  range named as the premise or the subject of a statement, in a label's folded words ("based on the salary range",
 *  "the pay range listed above", "the range in the job posting", "our range for this role is"). */
const RANGE_PREMISE = /\b(?:based\s+on|given|considering|in\s+light\s+of|according\s+to|in\s+line\s+with|within)\s+(?:(?:the|this|our|its|that)\s+)?(?:\w+\s+){0,2}?(?:range|band)\b|\b(?:range|band)\s+(?:(?:that|which)\s+(?:is|was|we)\s+)?(?:provided|listed|posted|stated|shown|advertised|mentioned|indicated|outlined|published|above|below)\b|\b(?:range|band)\s+(?:in|on|of)\s+(?:the|this|our)\s+(?:\w+\s+){0,2}?(?:description|posting|ad|advert|advertisement|listing|post)\b|\b(?:posted|listed|advertised|stated|published|provided|mentioned)\s+(?:\w+\s+)?(?:range|band)\b|\b(?:our|the|this)\s+(?:\w+\s+){0,2}?(?:range|band)\s+(?:for\s+(?:this|the)\s+\w+\s+)?(?:is|are|will|starts?|ranges?)\b/g;
/** A box that takes a range's low end ("Minimum Desired Salary", "Salary (min)", "minimum hourly rate you would
 *  consider"), or its high end ("Maximum Desired Salary", "Salary (max)"). 2026-12-10 (audit, R2-01): "upper" or
 *  "lower" only of the range's end, never of a role ("Desired salary for this upper-level role"). */
const LOW_END = /\b(?:min|minimum|lowest|floor)\b|\blower\s+(?:end|limit|bound)\b/;
const HIGH_END = /\b(?:max|maximum|highest|ceiling)\b|\bupper\s+(?:end|limit|bound)\b/;

/** What a pay question asks for: its period, currencies and scale from its label and help text as written, and its
 *  part from its label with its parentheticals. 2026-12-10 (audit): by what it asks, not what it quotes of the
 *  posting: its part and scale without the clauses that state the posting's pay (R2-01, R2-06: "The range for this role
 *  is $120K - $150K" asks one figure, in units), the help text's only where it asks for the figure or names its unit;
 *  its period from its label (without such clauses too), else from such help text (R2-03: "Enter an hourly rate",
 *  never "20 hours per week" or "Bonus is paid monthly"); a thousands scale or a "k" never for an hour's, a day's or a
 *  week's pay. */
export function payAskOf(spec: Pick<FieldSpec, 'label' | 'description'>): PayAsk {
  const question = `${spec.label} ${spec.description}`;
  // 2026-12-10 (audit, R2-01): what its label asks, without the clauses that quote the posting's pay.
  const labelClauses = clausesOf(spec.label).filter((clause) => !quotesPosting(clause));
  const label = labelClauses.join(' ; ');
  const help = helpAsked(spec.description);
  const asked = `${label} ; ${help}`;
  const period = payPeriodNamed(label) ?? payPeriodNamed(help);
  const small = period === 'hour' || period === 'day' || period === 'week';
  const scaled = small ? undefined : PAY_SCALES.find(([re]) => re.test(asked));
  const example = !small && scaled === undefined && EXAMPLE_K.test(asked);
  // 2026-12-10 (the audit's review, A4, A9): each clause's folded words alone ("…salary? Our range…" is no "salary
  // range"; "Range (USD)" is "range"), without the posting's range named as a premise (RANGE_PREMISE).
  const clauseWords = labelClauses.map((clause) => {
    const read = normalize(clause, 'label');
    return [read.folded, ...read.qualifiers.map((qualifier) => qualifier.tokens.join(' '))].join(' ')
      .replace(RANGE_PREMISE, ' ');
  });
  const words = clauseWords.join(' ');
  const low = LOW_END.test(words);
  const high = HIGH_END.test(words);
  const part = clauseWords.some((clause) => ASKS_RANGE.test(clause)) ? 'range'
    : low && !high ? 'min' : high && !low ? 'max' : 'single';
  return { period, currencies: currenciesNamed(question), scale: scaled?.[1] ?? (example ? 1000 : 1),
    suffix: example ? 'k' : '', part };
}

/** The formats whose box takes one plain number (plan/answers.ts NUMBER_FORMATS: an input of type number drops
 *  anything else). */
const NUMBER_FORMATS: ReadonlySet<FieldFormat> = new Set<FieldFormat>(['number', 'integer', 'currency']);

/**
 * 2026-12-10 (audit, R2-04, R2-06): what a pay box takes once its figure's period is known: a number box (format
 * number, integer or currency) one plain figure, as plan/answers.ts numberAnswer writes the AI's (no "k", which its
 * example's thousands then are not either: "e.g. 120k" takes 120000; no "lo-hi": a range question its figure, the
 * range's low end); an hour's, a day's or a week's pay never in thousands.
 */
export function payBoxAsk(ask: PayAsk, period: AnyPayPeriod, format: FieldFormat | undefined): PayAsk {
  const number = format !== undefined && NUMBER_FORMATS.has(format);
  const small = period === 'hour' || period === 'day' || period === 'week';
  const units = small || (number && ask.suffix === 'k');
  return { ...ask, ...(units ? { scale: 1, suffix: '' as const } : {}),
    ...(number && ask.part === 'range' ? { part: 'single' as const } : {}) };
}

/** One amount as a box takes it: in the question's scale, a whole number in an integer box, else to two decimals at
 *  most, with the question's own "k" where its example writes one. */
export function payAmountText(amount: number, ask: Pick<PayAsk, 'scale' | 'suffix'>, integer = false): string {
  const scaled = amount / ask.scale;
  const rounded = integer ? Math.round(scaled) : Math.round(scaled * 100) / 100;
  return `${rounded}${ask.suffix}`;
}

/** The text a pay box takes for a range's two ends (payAskOf's part): one end, or both as "lo-hi" (one number when they
 *  are equal). */
export function payText(pay: Pick<ExpectedPay, 'figure' | 'lo' | 'hi'>, ask: PayAsk, integer = false): string {
  if (ask.part === 'range') {
    const [lo, hi] = [payAmountText(pay.lo, ask, integer), payAmountText(pay.hi, ask, integer)];
    return lo === hi ? lo : `${lo}-${hi}`;
  }
  return payAmountText(ask.part === 'max' ? pay.hi : ask.part === 'min' ? pay.lo : pay.figure, ask, integer);
}

/** The amount a box's part takes (payAskOf): the range's low end for a minimum, its high end for a maximum, else the
 *  figure (a range's figure too, for a list). */
export function payAmountOf(pay: Pick<ExpectedPay, 'figure' | 'lo' | 'hi'>, ask: Pick<PayAsk, 'part'>): number {
  return ask.part === 'max' ? pay.hi : ask.part === 'min' ? pay.lo : pay.figure;
}

/**
 * D1 for an AI's figure (wave 2): the one amount the AI's text states (parsePayAmount; a figure under the question's
 * scale is read in it: "180" in thousands is 180,000), bound by boundPay in the period the field takes (its named one,
 * else its section's basis, else the target's, else a year) and in `currency` (else the target's, else the posting's;
 * unbound with none), then written as the box takes it (payText: one figure, in the question's scale). Null when the
 * text states no one amount.
 * 2026-12-10 (audit): `inUnits`, an answer asked with its pay context, is a figure in units (TailorIT's prompt: "the
 * figure alone as a plain number", "135000"), never read in the question's scale (R2-06); in a number box, or for an
 * hour's, a day's or a week's pay, one plain figure (payBoxAsk, R2-04, R2-06); null too where the question names its
 * currencies and the figure would be bound in another (R2-08: as salaryValue leaves it, the currency never converted).
 */
export function payAnswerText(spec: Pick<FieldSpec, 'label' | 'description' | 'constraints'>, text: string,
  fit: PayFit & { basis?: AnyPayPeriod; currency?: string; inUnits?: boolean }): string | null {
  const asked = payAskOf(spec);
  const stated = parsePayAmount(text);
  if (stated === null) return null;
  const period = asked.period ?? fit.basis ?? fit.target?.period ?? 'year';
  const ask = payBoxAsk(asked, period, spec.constraints.format);
  const currency = fit.currency ?? fit.target?.currency ?? fit.posted?.currency ?? '';
  if (currency !== '' && asked.currencies.size > 0 && !asked.currencies.has(currency)) return null;
  // 2026-12-10 (the audit's review, A6): an answer asked in units that still states less than one of the question's
  // scale ("135" to "in thousands") is read in that scale where only that reading lies near D1's bounds.
  const inScale = ask.scale !== 1 && stated < ask.scale
    && (fit.inUnits !== true || nearerInScale(stated, ask.scale, currency === '' ? null
      : payBoundsOf(period, currency, fit)));
  const amount = inScale ? stated * ask.scale : stated;
  const bound = currency === '' ? amount : boundPay(amount, period, currency, fit);
  const figure = bound === amount ? roundPay(amount, period) : bound;
  return payText({ figure, lo: figure, hi: figure }, { ...ask, part: 'single' }, spec.constraints.format === 'integer');
}

/** 2026-12-10 (the audit's review, A6): whether a figure lies near D1's bounds (within half their low end and twice
 *  their high end) only when read in the question's scale; false with no bounds, so an answer in units stands. */
function nearerInScale(stated: number, scale: number, bounds: PayRange | null): boolean {
  if (bounds === null || bounds.lo === null) return false;
  const near = (value: number) => value >= bounds.lo! / 2 && value <= (bounds.hi ?? bounds.lo!) * 2;
  return near(stated * scale) && !near(stated);
}

/** 2026-12-09 (D1, D6): the period and the currency a pay field asks its figure in (payFrameOf). */
export interface PayFrame {
  period: AnyPayPeriod;
  /** ISO 4217; null where nothing names one. */
  currency: string | null;
  /** 2026-12-10 (audit, R2-08): the question names its currency, or the currencies it may be ("$"): with none of D6's
   *  order among them (`currency` null), it is asked by its words alone (plan/frame.ts payContextOf). */
  named: boolean;
}

/**
 * 2026-12-09 (D6: "Currency: the profile's expected-salary currency, else the posting's currency, else the posting
 * country's, else the profile address country's. Pay basis: the profile's period, else the posting's, else Annually;
 * the amount is written in that basis"): the period and currency a pay field asks its figure in. The period: the one
 * the question names, else its section's pay basis, else the target's, else the posting's, else a year. The currency:
 * the one the question names (of several it may mean, the first of D6's order among them), else D6's order: the
 * target's, the posted pay's, the posting country's, the address country's. What TailorIT's AI is asked the figure in
 * (the pay context's fieldPeriod and fieldCurrency), and what L1's posted minimum is written in. 2026-12-10 (audit):
 * a currency the question writes out beats the ones its "$" may mean (R2-08, currenciesNamed); the posting's period
 * is the one its size gives where the lookup names none (R4-01, postedPeriodOf).
 */
export function payFrameOf(spec: Pick<FieldSpec, 'label' | 'description'>, target: Salary | undefined,
  context: Pick<PayContext, 'posted' | 'basis' | 'postingCountry'>, homeCountry?: string): PayFrame {
  const ask = payAskOf(spec);
  const posted = context.posted === undefined ? null : postedPeriodOf(context.posted);
  const period = ask.period ?? context.basis ?? target?.period ?? posted ?? 'year';
  const order = [target?.currency, context.posted?.currency, currencyOfCountry(context.postingCountry),
    currencyOfCountry(homeCountry)].filter((code): code is string => typeof code === 'string' && /^[A-Z]{3}$/.test(code));
  const named = [...ask.currencies].filter((code) => /^[A-Z]{3}$/.test(code));
  const currency = named.length === 0 ? order[0] ?? null
    : named.length === 1 ? named[0]! : order.find((code) => named.includes(code)) ?? null;
  return { period, currency, named: named.length > 0 };
}

// ── The pay basis (D6) ───────────────────────────────────────────────────────────────────────────────────────────

/** The words each pay period is written with on a list ("Annually | Hourly", ADP's; iCIMS's Time Frame "Hr., Da., Wk.,
 *  Mo., Yr."), the first a box's. */
export const PERIOD_WORDS: Readonly<Record<AnyPayPeriod, readonly [string, ...string[]]>> = {
  year: ['Annually', 'Annual', 'Yearly', 'Per Year', 'Per Annum', 'Salary', 'Salaried', 'Yr', 'Year'],
  month: ['Monthly', 'Per Month', 'Month', 'Mo'],
  week: ['Weekly', 'Per Week', 'Week', 'Wk'],
  day: ['Daily', 'Per Day', 'Day', 'Da'],
  hour: ['Hourly', 'Per Hour', 'Hour', 'Hr'],
  other: ['Bi-weekly', 'Biweekly', 'Every two weeks', 'Fortnightly', 'Semi-monthly', 'Semimonthly'],
};

const periodKey = (text: string) => normalize(text, 'label').key;
const PERIOD_KEYS: ReadonlyArray<readonly [AnyPayPeriod, ReadonlySet<string>]> =
  (Object.keys(PERIOD_WORDS) as AnyPayPeriod[]).map((period) => [period, new Set(PERIOD_WORDS[period].map(periodKey))]);

/** The pay period an option's own words name ("Yr.", "Hourly", "Per Month"), or null. */
export function periodOfOption(label: string): AnyPayPeriod | null {
  const key = periodKey(cutInjected(label).clean);
  return PERIOD_KEYS.find(([, keys]) => keys.has(key))?.[0] ?? null;
}

/** The basis a pay basis control takes (payBasisOf): its period, the option's own words (the period's first word for a
 *  list not read yet), and whether it is the profile's own period. */
export interface PayBasis {
  period: AnyPayPeriod;
  label: string;
  own: boolean;
}

/**
 * D6's pay basis ("the profile's period, else the posting's, else Annually"): the first of those the control offers
 * (exactly one option of its words); with the profile's pay, a period the amount cannot be written in (a day's) is
 * passed over, and where the list offers none of the three, its first period the amount converts into. A list not read
 * yet takes the first of them by its first word. Null for a read list that offers none.
 */
export function payBasisOf(spec: Pick<FieldSpec, 'options'>, own: AnyPayPeriod | undefined,
  posted: AnyPayPeriod | null | undefined): PayBasis | null {
  const paid = own !== undefined;
  const wanted = [own, posted ?? undefined, 'year' as const]
    .filter((period): period is AnyPayPeriod => period !== undefined && (!paid || isPayPeriod(period)));
  if (spec.options === 'lazy') {
    const period = wanted[0]!;
    return { period, label: PERIOD_WORDS[period][0], own: period === own };
  }
  const offered = spec.options.filter((option) => !option.disabled)
    .map((option) => ({ label: cutInjected(option.label).clean.trim(), period: periodOfOption(option.label) }))
    .filter((option): option is { label: string; period: AnyPayPeriod } => option.period !== null);
  const single = (period: AnyPayPeriod) => {
    const named = offered.filter((option) => option.period === period);
    return named.length === 1 ? named[0]! : null;
  };
  for (const period of wanted) {
    const found = single(period);
    if (found !== null) return { period, label: found.label, own: period === own };
  }
  if (!paid) return null;
  const any = offered.find((option) => isPayPeriod(option.period) && single(option.period) !== null);
  return any === undefined ? null : { period: any.period, label: any.label, own: false };
}

// ── Currency (D6) ────────────────────────────────────────────────────────────────────────────────────────────────

/** Each country's currency (ISO alpha-2 to ISO 4217), public facts; a country not listed names none. */
const CURRENCY_COUNTRIES: Readonly<Record<string, string>> = {
  EUR: 'AT BE CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK AD MC SM VA ME XK',
  USD: 'US EC SV PA PR GU AS VI MP TL FM MH PW TC VG BQ',
  GBP: 'GB IM JE GG', CAD: 'CA', AUD: 'AU KI NR TV', NZD: 'NZ CK NU PN TK', CHF: 'CH LI', SEK: 'SE', NOK: 'NO SJ',
  DKK: 'DK GL FO', ISK: 'IS', PLN: 'PL', CZK: 'CZ', HUF: 'HU', RON: 'RO', BGN: 'BG', RSD: 'RS', BAM: 'BA', MKD: 'MK',
  ALL: 'AL', MDL: 'MD', UAH: 'UA', BYN: 'BY', RUB: 'RU', TRY: 'TR', GEL: 'GE', AMD: 'AM', AZN: 'AZ', KZT: 'KZ',
  UZS: 'UZ', ILS: 'IL PS', AED: 'AE', SAR: 'SA', QAR: 'QA', KWD: 'KW', BHD: 'BH', OMR: 'OM', JOD: 'JO', LBP: 'LB',
  EGP: 'EG', MAD: 'MA', DZD: 'DZ', TND: 'TN', ZAR: 'ZA', NGN: 'NG', KES: 'KE', GHS: 'GH', UGX: 'UG', TZS: 'TZ',
  ETB: 'ET', RWF: 'RW', XOF: 'SN CI ML BF NE TG BJ GW', XAF: 'CM GA CG CF TD GQ', INR: 'IN', PKR: 'PK', BDT: 'BD',
  LKR: 'LK', NPR: 'NP', CNY: 'CN', HKD: 'HK', MOP: 'MO', TWD: 'TW', JPY: 'JP', KRW: 'KR', SGD: 'SG', MYR: 'MY',
  IDR: 'ID', PHP: 'PH', THB: 'TH', VND: 'VN', KHR: 'KH', MMK: 'MM', MXN: 'MX', BRL: 'BR', ARS: 'AR', CLP: 'CL',
  COP: 'CO', PEN: 'PE', UYU: 'UY', PYG: 'PY', BOB: 'BO', VES: 'VE', CRC: 'CR', GTQ: 'GT', HNL: 'HN', NIO: 'NI',
  DOP: 'DO', JMD: 'JM', TTD: 'TT', BSD: 'BS', BBD: 'BB', BZD: 'BZ',
};
const COUNTRY_CURRENCY: ReadonlyMap<string, string> = new Map(Object.entries(CURRENCY_COUNTRIES)
  .flatMap(([currency, countries]) => countries.split(' ').map((country) => [country, currency] as const)));

/** A country's currency (D6: "US gives USD"), or null for a country the table does not hold. */
export function currencyOfCountry(country: string | null | undefined): string | null {
  return country === null || country === undefined ? null : COUNTRY_CURRENCY.get(country.trim().toUpperCase()) ?? null;
}

/** A currency's names as lists write them, normalized (an option that is one of them, or starts with one, is it). */
const CURRENCY_NAMES: Readonly<Record<string, readonly string[]>> = {
  USD: ['united states dollar', 'united states dollars', 'us dollar', 'us dollars', 'u s dollar', 'u s dollars',
    'usa dollar', 'american dollar', 'american dollars', 'dollar us', 'dollars us', 'dollar united states'],
  EUR: ['euro', 'euros', 'euro member countries'],
  GBP: ['british pound', 'british pounds', 'pound sterling', 'pounds sterling', 'uk pound', 'great britain pound',
    'united kingdom pound', 'sterling'],
  CAD: ['canadian dollar', 'canadian dollars', 'canada dollar'],
  AUD: ['australian dollar', 'australian dollars', 'australia dollar'],
  NZD: ['new zealand dollar', 'new zealand dollars'],
  INR: ['indian rupee', 'indian rupees', 'india rupee'],
  JPY: ['japanese yen', 'japan yen', 'yen'],
  CNY: ['chinese yuan', 'chinese yuan renminbi', 'china yuan', 'china yuan renminbi', 'yuan renminbi', 'renminbi'],
  CHF: ['swiss franc', 'swiss francs', 'switzerland franc'],
  SEK: ['swedish krona', 'swedish kronor', 'sweden krona'],
  NOK: ['norwegian krone', 'norwegian kroner', 'norway krone'],
  DKK: ['danish krone', 'danish kroner', 'denmark krone'],
  PLN: ['polish zloty', 'poland zloty'],
  MXN: ['mexican peso', 'mexican pesos', 'mexico peso'],
  BRL: ['brazilian real', 'brazilian reais', 'brazil real'],
  ZAR: ['south african rand', 'south africa rand'],
  ILS: ['israeli shekel', 'israeli new shekel', 'new israeli shekel', 'israel shekel'],
  AED: ['uae dirham', 'emirati dirham', 'united arab emirates dirham'],
  SGD: ['singapore dollar', 'singapore dollars'],
  HKD: ['hong kong dollar', 'hong kong dollars'],
  KRW: ['south korean won', 'korean won', 'korea south won'],
  PHP: ['philippine peso', 'philippine pesos', 'philippines peso'],
  TRY: ['turkish lira', 'turkey lira'],
  RUB: ['russian ruble', 'russian rouble', 'russia ruble'],
};
/** A currency's signs, as an option that is nothing else writes it ("$", "€"). A bare dollar sign is the US dollar's
 *  alone. */
const CURRENCY_SIGNS: Readonly<Record<string, readonly string[]>> = {
  USD: ['$', 'US$', 'USD$'], EUR: ['€'], GBP: ['£'], JPY: ['¥', 'JP¥'], CNY: ['CN¥', 'RMB'], INR: ['₹', 'Rs', 'Rs.'],
  KRW: ['₩'], ILS: ['₪'], PHP: ['₱'], CAD: ['C$', 'CA$', 'CAD$'], AUD: ['A$', 'AU$', 'AUD$'], NZD: ['NZ$'],
  SGD: ['S$', 'SG$'], HKD: ['HK$'], MXN: ['MX$', 'Mex$'], BRL: ['R$'], TRY: ['₺'], RUB: ['₽'], NGN: ['₦'],
};

/**
 * The one option of a list that is `code` in the list's own words (D6), its clean label: the option that writes the
 * code in capitals ("United States Dollar ( USD )", "USD $", "USD"), else the one named by the currency's name ("US
 * Dollar", "Euro", "Pound Sterling"), else the one that is its sign alone ("$", "€"); null when none, or more than one,
 * is.
 */
export function currencyOption(options: readonly Option[], code: string): string | null {
  const read = options.filter((option) => !option.disabled).map((option) => cutInjected(option.label).clean.trim())
    .filter((label) => label !== '');
  const writes = new RegExp(String.raw`(?<![\p{L}\p{N}])${code}(?![\p{L}\p{N}])`, 'u');
  const coded = read.filter((label) => writes.test(label));
  if (coded.length === 1) return coded[0]!;
  if (coded.length > 1) return null;
  const names = CURRENCY_NAMES[code] ?? [];
  const named = read.filter((label) => {
    const key = normalize(label, 'label').key;
    return names.some((name) => key === name || key.startsWith(`${name} `));
  });
  if (named.length === 1) return named[0]!;
  if (named.length > 1) return null;
  const signs = CURRENCY_SIGNS[code] ?? [];
  const signed = read.filter((label) => signs.includes(label));
  return signed.length === 1 ? signed[0]! : null;
}
