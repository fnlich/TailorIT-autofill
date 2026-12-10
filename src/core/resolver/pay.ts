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
 * Nothing here reads the clock, the page or the profile beyond what it is given.
 */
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
 *  yearly, as TailorIT reads one (packages/shared jobs/salary.ts annualize). */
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
 *  converted), or its period does not convert. A posted range with no currency named is taken as the answer's. */
export function postedRangeIn(posted: PostedPay | undefined, period: AnyPayPeriod, currency: string): PayRange | null {
  if (posted === undefined || (posted.min === null && posted.max === null)) return null;
  if (posted.currency !== null && posted.currency !== currency) return null;
  const from = posted.period ?? 'year';
  const lo = posted.min === null ? null : convertPay(posted.min, from, period);
  const hi = posted.max === null ? null : convertPay(posted.max, from, period);
  if ((posted.min !== null && lo === null) || (posted.max !== null && hi === null)) return null;
  return { lo, hi };
}

/** The bounds D1 clamps a figure into: the posted range (in the answer's period and currency) while the person keeps
 *  within it and one is known, else the profile's target range (in that period, in its own currency only); null when
 *  neither is known. 2026-12-09 (wave 2): exported, for the check of the AI's band (plan/frame.ts). */
export function payBoundsOf(period: AnyPayPeriod, currency: string, fit: PayFit): PayRange | null {
  const posted = fit.keepWithinPosted === true ? postedRangeIn(fit.posted, period, currency) : null;
  if (posted !== null) return posted;
  const target = fit.target;
  if (target === undefined || target.currency !== currency) return null;
  const lo = convertPay(target.min, target.period, period);
  const hi = convertPay(target.max ?? target.min, target.period, period);
  return lo === null || hi === null ? null : { lo, hi };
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

/** The period a pay question names, if any (an hour first, as before; a week or a day only by their own words). */
export function payPeriodNamed(text: string): AnyPayPeriod | null {
  // Every two weeks or twice a month first, which "weekly" and "monthly" would otherwise read ("bi-weekly").
  if (OTHER_PERIOD.test(text)) return 'other';
  if (/\b(?:hour|hourly|per\s+hour|an\s+hour|hr)\b/i.test(text)) return 'hour';
  if (/\b(?:daily|per\s+day|day\s+rate)\b/i.test(text)) return 'day';
  if (/\b(?:weekly|per\s+week|wk)\b/i.test(text)) return 'week';
  if (/\b(?:month|monthly|per\s+month|a\s+month)\b/i.test(text)) return 'month';
  // "LPA": lakhs per annum.
  if (/\b(?:annual|annually|annum|yearly|year|per\s+year|a\s+year|lpa)\b/i.test(text)) return 'year';
  return null;
}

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

/** The currencies a pay question names, as ISO codes; empty when it names none. */
export function currenciesNamed(text: string): Set<string> {
  const named = new Set<string>();
  let rest = text;
  for (const [marker, codes] of CURRENCY_MARKERS) {
    rest = rest.replace(marker, (found) => {
      for (const code of codes.length > 0 ? codes : [found]) named.add(code);
      return ' ';
    });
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
const EXAMPLE_K = /\b(?!401k\b)\d+(?:[.,]\d+)?\s?k\b/i;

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

/** A range asked for: the word, or both its ends named ("Salary expectations (min - max)"). */
const ASKS_RANGE = /\brange\b|\bmin(?:imum)?\b.*\bmax(?:imum)?\b/;
/** A box that takes a range's low end ("Minimum Desired Salary", "Salary (min)", "minimum hourly rate you would
 *  consider"), or its high end ("Maximum Desired Salary", "Salary (max)"). */
const LOW_END = /\b(?:min|minimum|lowest|floor)\b/;
const HIGH_END = /\b(?:max|maximum|highest|ceiling|upper)\b/;

/** What a pay question asks for: its period, currencies and scale from its label and help text as written, and its
 *  part from its label with its parentheticals. */
export function payAskOf(spec: Pick<FieldSpec, 'label' | 'description'>): PayAsk {
  const question = `${spec.label} ${spec.description}`;
  const scaled = PAY_SCALES.find(([re]) => re.test(question));
  const example = scaled === undefined && EXAMPLE_K.test(question);
  const read = normalize(spec.label, 'label');
  const words = [read.key, ...read.qualifiers.map((qualifier) => qualifier.tokens.join(' '))].join(' ');
  const low = LOW_END.test(words);
  const high = HIGH_END.test(words);
  const part = ASKS_RANGE.test(words) ? 'range' : low && !high ? 'min' : high && !low ? 'max' : 'single';
  return { period: payPeriodNamed(question), currencies: currenciesNamed(question),
    scale: scaled?.[1] ?? (example ? 1000 : 1), suffix: example ? 'k' : '', part };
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
 */
export function payAnswerText(spec: Pick<FieldSpec, 'label' | 'description' | 'constraints'>, text: string,
  fit: PayFit & { basis?: AnyPayPeriod; currency?: string }): string | null {
  const ask = payAskOf(spec);
  const stated = parsePayAmount(text);
  if (stated === null) return null;
  const amount = ask.scale !== 1 && stated < ask.scale ? stated * ask.scale : stated;
  const period = ask.period ?? fit.basis ?? fit.target?.period ?? 'year';
  const currency = fit.currency ?? fit.target?.currency ?? fit.posted?.currency ?? '';
  const bound = currency === '' ? amount : boundPay(amount, period, currency, fit);
  const figure = bound === amount ? roundPay(amount, period) : bound;
  return payText({ figure, lo: figure, hi: figure }, { ...ask, part: 'single' }, spec.constraints.format === 'integer');
}

/** 2026-12-09 (D1, D6): the period and the currency a pay field asks its figure in (payFrameOf). */
export interface PayFrame {
  period: AnyPayPeriod;
  /** ISO 4217; null where nothing names one. */
  currency: string | null;
}

/**
 * 2026-12-09 (D6: "Currency: the profile's expected-salary currency, else the posting's currency, else the posting
 * country's, else the profile address country's. Pay basis: the profile's period, else the posting's, else Annually;
 * the amount is written in that basis"): the period and currency a pay field asks its figure in. The period: the one
 * the question names, else its section's pay basis, else the target's, else the posting's, else a year. The currency:
 * the one the question names (of several it may mean, the first of D6's order among them), else D6's order: the
 * target's, the posted pay's, the posting country's, the address country's. What TailorIT's AI is asked the figure in
 * (the pay context's fieldPeriod and fieldCurrency), and what L1's posted minimum is written in.
 */
export function payFrameOf(spec: Pick<FieldSpec, 'label' | 'description'>, target: Salary | undefined,
  context: Pick<PayContext, 'posted' | 'basis' | 'postingCountry'>, homeCountry?: string): PayFrame {
  const ask = payAskOf(spec);
  const period = ask.period ?? context.basis ?? target?.period ?? context.posted?.period ?? 'year';
  const order = [target?.currency, context.posted?.currency, currencyOfCountry(context.postingCountry),
    currencyOfCountry(homeCountry)].filter((code): code is string => typeof code === 'string' && /^[A-Z]{3}$/.test(code));
  const named = [...ask.currencies].filter((code) => /^[A-Z]{3}$/.test(code));
  const currency = named.length === 0 ? order[0] ?? null
    : named.length === 1 ? named[0]! : order.find((code) => named.includes(code)) ?? null;
  return { period, currency };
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
