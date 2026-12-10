/*
 * resolver/pay.ts (2026-12-09, the owner's D1 and D6): the pay arithmetic, the posted pay's reading, D1's clamp, the
 * question's shape, the pay basis and the currency in a list's own words.
 */
import { describe, expect, it } from 'vitest';
import { optionsOf, specOf } from '../plan/plan.testkit';
import type { Salary } from '../types/profile';
import { AUTOFILL_EXPERIENCE_YEARS_MAX } from '../../contract/tailorit';
import {
  boundPay, clampPay, convertPay, currencyOfCountry, currencyOption, expectedPay, PAY_YEARS_MAX, parsePayAmount,
  parsePostedPay, payAnswerText, payAskOf, payBasisOf, payBoundsOf, payFrameOf, payText, PERIODS_PER_YEAR,
  postedRangeIn,
} from './pay';

const target = (min: number, max?: number, period: Salary['period'] = 'year', currency = 'USD'): Salary => ({ min,
  ...(max !== undefined ? { max } : {}), currency, period });

describe('periods (D1: 2,080 hours, 52 weeks, 12 months a year)', () => {
  it('converts between hourly, weekly, monthly and yearly, never a day', () => {
    expect(PERIODS_PER_YEAR).toEqual({ year: 1, month: 12, week: 52, hour: 2080 });
    expect(convertPay(60, 'hour', 'year')).toBe(124_800);
    expect(convertPay(120_000, 'year', 'month')).toBe(10_000);
    expect(convertPay(2_600, 'week', 'year')).toBe(135_200);
    expect(convertPay(120_000, 'year', 'hour')).toBeCloseTo(57.69, 2);
    expect(convertPay(500, 'day', 'year')).toBeNull();
    expect(convertPay(120_000, 'year', 'day')).toBeNull();
    expect(convertPay(500, 'day', 'day')).toBe(500);
  });

  it('clamps into a range whose open ends bound nothing', () => {
    expect(clampPay(120_000, { lo: 200_000, hi: 250_000 })).toBe(200_000);
    expect(clampPay(300_000, { lo: 200_000, hi: 250_000 })).toBe(250_000);
    expect(clampPay(300_000, { lo: 200_000, hi: null })).toBe(300_000);
    expect(clampPay(100, { lo: null, hi: null })).toBe(100);
  });
});

describe('amounts', () => {
  it.each([['120k', 120_000], ['$120,000', 120_000], ['1.2M', 1_200_000], ['62.50', 62.5], ['USD 95,000', 95_000],
    ['€85k', 85_000], ['About 140,000', 140_000]])('%j is %d', (text, amount) => {
    expect(parsePayAmount(text)).toBe(amount);
  });
  it('reads no one amount from a range or words', () => {
    expect(parsePayAmount('80,000 - 90,000')).toBeNull();
    expect(parsePayAmount('Negotiable')).toBeNull();
  });
});

describe('the posted pay (TailorIT’s Jobs page, or a posting’s words)', () => {
  it.each<[string, object]>([
    ['$120k - $150k/yr', { min: 120_000, max: 150_000, currency: 'USD', period: 'year' }],
    ['£325k - £390k/yr', { min: 325_000, max: 390_000, currency: 'GBP', period: 'year' }],
    ['$60/hr', { min: 60, max: 60, currency: 'USD', period: 'hour' }],
    ['€62.50/hr', { min: 62.5, max: 62.5, currency: 'EUR', period: 'hour' }],
    ['$120k+/yr', { min: 120_000, max: null, currency: 'USD', period: 'year' }],
    ['Up to $150k/yr', { min: null, max: 150_000, currency: 'USD', period: 'year' }],
    ['CA$90k - CA$110k/yr', { min: 90_000, max: 110_000, currency: 'CAD', period: 'year' }],
    ['$135.5k - $150k/yr', { min: 135_500, max: 150_000 }],
    ['$1.25M/yr', { min: 1_250_000, max: 1_250_000 }],
    ['$5k - $6k/mo', { min: 5_000, max: 6_000, period: 'month' }],
    ['USD 120,000 - 150,000 per year', { min: 120_000, max: 150_000, currency: 'USD', period: 'year' }],
    ['XYZ 120k/yr', { min: 120_000, currency: null, period: 'year' }],
    ['$95k - $120k', { min: 95_000, max: 120_000, period: null }],
  ])('%j', (text, posted) => {
    expect(parsePostedPay(text)).toMatchObject(posted);
  });
  it('reads none from no text, no amount, or more than two', () => {
    expect(parsePostedPay(null)).toBeNull();
    expect(parsePostedPay('')).toBeNull();
    expect(parsePostedPay('Competitive')).toBeNull();
    expect(parsePostedPay('$1 - $2 - $3')).toBeNull();
  });
  it('gives the posted range in the answer’s period, never in another currency (an unknown period is yearly)', () => {
    expect(postedRangeIn({ min: 100, max: 120, currency: 'USD', period: 'hour' }, 'year', 'USD'))
      .toEqual({ lo: 208_000, hi: 249_600 });
    expect(postedRangeIn({ min: 200_000, max: 250_000, currency: 'EUR', period: 'year' }, 'year', 'USD')).toBeNull();
    expect(postedRangeIn({ min: 120_000, max: null, currency: null, period: null }, 'month', 'USD'))
      .toEqual({ lo: 10_000, hi: null });
    expect(postedRangeIn({ min: 500, max: 600, currency: 'USD', period: 'day' }, 'year', 'USD')).toBeNull();
  });
});

describe('the expectation (D1)', () => {
  const posted = { min: 200_000, max: 250_000, currency: 'USD', period: 'year' as const };
  it('the owner’s example: 120–150K against a posted 200–250K is 200K kept within, the minimum otherwise', () => {
    expect(expectedPay(target(120_000, 150_000), 'year', { posted, keepWithinPosted: true })).toEqual({ figure: 200_000,
      lo: 200_000, hi: 200_000, converted: false, clamped: true });
    expect(expectedPay(target(120_000, 150_000), 'year', { posted })).toEqual({ figure: 120_000, lo: 120_000,
      hi: 150_000, converted: false, clamped: false });
  });
  it('clamps a range above the posted one to its top, and leaves one inside it', () => {
    expect(expectedPay(target(300_000, 350_000), 'year', { posted, keepWithinPosted: true }))
      .toMatchObject({ figure: 250_000, hi: 250_000, clamped: true });
    expect(expectedPay(target(210_000, 240_000), 'year', { posted, keepWithinPosted: true }))
      .toMatchObject({ figure: 210_000, hi: 240_000, clamped: false });
  });
  it('converts into the period asked, and clamps there', () => {
    expect(expectedPay(target(65, undefined, 'hour'), 'year', {})).toMatchObject({ figure: 135_200, hi: 135_200,
      converted: true });
    expect(expectedPay(target(120_000), 'hour', { keepWithinPosted: true,
      posted: { min: 70, max: 80, currency: 'USD', period: 'hour' } })).toMatchObject({ figure: 70, clamped: true });
    expect(expectedPay(target(120_000), 'day', {})).toBeNull();
  });
  it('never clamps into a posted range in another currency', () => {
    expect(expectedPay(target(120_000, 150_000, 'year', 'EUR'), 'year', { posted, keepWithinPosted: true }))
      .toMatchObject({ figure: 120_000, clamped: false });
  });
  it('bounds any figure (the AI’s) into the posted range kept within, else the profile’s own', () => {
    const fit = { target: target(120_000, 150_000), posted };
    expect(boundPay(180_000, 'year', 'USD', { ...fit, keepWithinPosted: true })).toBe(200_000);
    expect(boundPay(180_000, 'year', 'USD', fit)).toBe(150_000);
    expect(boundPay(100_000, 'year', 'USD', fit)).toBe(120_000);
    expect(boundPay(180_000, 'year', 'USD', {})).toBe(180_000);
    expect(boundPay(90, 'hour', 'USD', fit)).toBeCloseTo(72.12, 2);
  });
});

describe('what a pay question asks, written as its box takes it', () => {
  const ask = (label: string, description = '') => payAskOf({ label, description });
  it('reads the period, the currencies and the scale it names', () => {
    expect(ask('Desired hourly rate')).toMatchObject({ period: 'hour', scale: 1, suffix: '', part: 'single' });
    expect(ask('Expected salary (in thousands)')).toMatchObject({ period: null, scale: 1000, suffix: '' });
    expect(ask('Expected salary, e.g. 120k')).toMatchObject({ scale: 1000, suffix: 'k' });
    expect(ask('Expected salary (excluding 401k)')).toMatchObject({ scale: 1 });
    expect(ask('Expected CTC (LPA)')).toMatchObject({ period: 'year', scale: 100_000 });
    expect([...ask('Expected salary (GBP)').currencies]).toEqual(['GBP']);
    expect(ask('Expected salary', 'Pay basis: Annually')).toMatchObject({ period: 'year' });
    expect(ask('Expected salary', 'Pay period: Monthly')).toMatchObject({ period: 'month' });
    // Every two weeks or twice a month is no week and no month, and converts into nothing (D1 names neither).
    for (const label of ['Expected bi-weekly pay', 'Desired pay (fortnightly)', 'Expected semi-monthly salary']) {
      expect(ask(label).period, label).toBe('other');
    }
    expect(convertPay(5_000, 'other', 'year')).toBeNull();
    expect(parsePostedPay('$4k - $5k bi-weekly')).toMatchObject({ period: 'other' });
  });
  it('reads which part of a range a box takes', () => {
    expect(ask('Expected pay range').part).toBe('range');
    expect(ask('Salary expectations (min - max)').part).toBe('range');
    expect(ask('Minimum Desired Salary').part).toBe('min');
    expect(ask('Desired salary (max)').part).toBe('max');
    expect(ask('What is the minimum hourly rate you would consider for this position?').part).toBe('min');
    expect(ask('Desired salary').part).toBe('single');
  });
  it('writes a range as "lo-hi", one number where its ends meet, in the question’s scale', () => {
    const pay = { figure: 120_000, lo: 120_000, hi: 150_000 };
    expect(payText(pay, ask('Expected pay range'))).toBe('120000-150000');
    expect(payText(pay, ask('Salary range expected (in thousands)'))).toBe('120-150');
    expect(payText({ figure: 200_000, lo: 200_000, hi: 200_000 }, ask('Expected pay range'))).toBe('200000');
    expect(payText(pay, ask('Maximum Desired Salary'))).toBe('150000');
    expect(payText({ figure: 57.69, lo: 57.69, hi: 57.69 }, ask('Hourly rate'), true)).toBe('58');
  });
  it('writes the AI’s figure bound by D1 in the box’s shape (wave 2)', () => {
    const fit = { target: target(120_000, 150_000), posted: { min: 200_000, max: 250_000, currency: 'USD',
      period: 'year' as const }, keepWithinPosted: true };
    expect(payAnswerText(specOf('Desired salary', 'text'), '$180,000', fit)).toBe('200000');
    expect(payAnswerText(specOf('Desired salary (in thousands)', 'text'), '180', fit)).toBe('200');
    expect(payAnswerText(specOf('Desired salary', 'text'), '$220k', fit)).toBe('220000');
    expect(payAnswerText(specOf('Desired salary', 'text'), 'Negotiable', fit)).toBeNull();
  });
});

describe('the pay basis (D6: the profile’s period, else the posting’s, else Annually)', () => {
  const adp = { options: optionsOf(['Annually', 'Hourly']) };
  const icims = { options: optionsOf(['Hr.', 'Da.', 'Wk.', 'Mo.', 'Yr.']) };
  it('takes the profile’s period, then the posting’s, then Annually, in the list’s own words', () => {
    expect(payBasisOf(adp, 'hour', 'year')).toEqual({ period: 'hour', label: 'Hourly', own: true });
    expect(payBasisOf(adp, undefined, 'hour')).toEqual({ period: 'hour', label: 'Hourly', own: false });
    expect(payBasisOf(adp, undefined, undefined)).toEqual({ period: 'year', label: 'Annually', own: false });
    expect(payBasisOf(icims, 'month', null)).toEqual({ period: 'month', label: 'Mo.', own: true });
    expect(payBasisOf(icims, undefined, 'week')).toEqual({ period: 'week', label: 'Wk.', own: false });
    expect(payBasisOf(icims, undefined, 'day')).toEqual({ period: 'day', label: 'Da.', own: false });
  });
  it('with the profile’s pay, passes a day over and takes a period the amount converts into', () => {
    expect(payBasisOf(adp, 'month', 'day')).toEqual({ period: 'year', label: 'Annually', own: false });
    expect(payBasisOf({ options: optionsOf(['Hourly', 'Daily']) }, 'year', 'day'))
      .toEqual({ period: 'hour', label: 'Hourly', own: false });
    expect(payBasisOf({ options: optionsOf(['Daily']) }, 'year', null)).toBeNull();
    expect(payBasisOf({ options: optionsOf(['Daily']) }, undefined, null)).toBeNull();
    expect(payBasisOf({ options: 'lazy' }, undefined, null)).toEqual({ period: 'year', label: 'Annually', own: false });
  });
});

describe('the currency (D6)', () => {
  it('knows each country’s currency (US gives USD)', () => {
    expect(currencyOfCountry('US')).toBe('USD');
    expect(currencyOfCountry('de')).toBe('EUR');
    expect(currencyOfCountry('GB')).toBe('GBP');
    expect(currencyOfCountry('IN')).toBe('INR');
    expect(currencyOfCountry('CA')).toBe('CAD');
    expect(currencyOfCountry('ZZ')).toBeNull();
    expect(currencyOfCountry(undefined)).toBeNull();
  });
  it('finds it in a list’s own words: its code, its name, its sign', () => {
    // ADP's 158 rows, written "United States Dollar ( USD )".
    const adp = optionsOf(['Afghanistan Afghani ( AFN )', 'United States Dollar ( USD )', 'Euro Member Countries ( EUR )',
      ...Array.from({ length: 155 }, (_, at) => `Currency ${at} ( Q${String(at).padStart(2, '0')} )`)]);
    expect(currencyOption(adp, 'USD')).toBe('United States Dollar ( USD )');
    expect(currencyOption(optionsOf(['USD $', 'EUR €', 'CAD $']), 'USD')).toBe('USD $');
    expect(currencyOption(optionsOf(['US Dollar', 'Euro', 'British Pound']), 'USD')).toBe('US Dollar');
    expect(currencyOption(optionsOf(['US Dollar', 'Euro', 'British Pound']), 'GBP')).toBe('British Pound');
    expect(currencyOption(optionsOf(['$', 'C$', '€']), 'USD')).toBe('$');
    expect(currencyOption(optionsOf(['$', 'C$', '€']), 'CAD')).toBe('C$');
    expect(currencyOption(optionsOf(['Euro', 'Pound']), 'USD')).toBeNull();
    expect(currencyOption(optionsOf(['USD (cash)', 'USD (stock)']), 'USD')).toBeNull();
  });
});

// 2026-12-09 (D1, wave 2: "TailorIT's AI decides the expected-salary figure"; D6's order).
describe('the field’s period and currency, and D1’s bounds (wave 2)', () => {
  const desired = specOf('What is your desired salary?', 'text');
  const posted = { min: 200_000, max: 250_000, currency: 'USD', period: 'year' as const };

  it('takes the period the question names, else its section’s basis, the target’s, the posting’s, a year', () => {
    expect(payFrameOf(specOf('Expected hourly rate', 'text'), target(120_000), { basis: 'month' }).period).toBe('hour');
    expect(payFrameOf(desired, target(120_000), { basis: 'month' }).period).toBe('month');
    expect(payFrameOf(desired, target(60, 80, 'hour'), { posted }).period).toBe('hour');
    expect(payFrameOf(desired, undefined, { posted: { ...posted, period: 'month' } }).period).toBe('month');
    expect(payFrameOf(desired, undefined, {}).period).toBe('year');
    expect(payFrameOf(specOf('Bi-weekly pay expected', 'text'), target(120_000), {}).period).toBe('other');
  });

  it('takes the currency the question names, else D6’s: the target’s, the posting’s, its country’s, the address’s', () => {
    expect(payFrameOf(specOf('Desired salary (EUR)', 'text'), target(120_000), { posted }).currency).toBe('EUR');
    // "$" may be many dollars: the first of D6's order it may mean.
    expect(payFrameOf(specOf('Desired salary ($)', 'text'), target(120_000, undefined, 'year', 'CAD'), { posted })
      .currency).toBe('CAD');
    expect(payFrameOf(desired, target(120_000, undefined, 'year', 'GBP'), { posted }).currency).toBe('GBP');
    expect(payFrameOf(desired, undefined, { posted, postingCountry: 'DE' }, 'US').currency).toBe('USD');
    expect(payFrameOf(desired, undefined, { posted: { ...posted, currency: null }, postingCountry: 'DE' }, 'US')
      .currency).toBe('EUR');
    expect(payFrameOf(desired, undefined, {}, 'US').currency).toBe('USD');
    expect(payFrameOf(desired, undefined, {}).currency).toBeNull();
  });

  it('bounds by the posted range kept within, else the target range, in the field’s period and currency', () => {
    expect(payBoundsOf('year', 'USD', { target: target(120_000, 150_000), posted, keepWithinPosted: true }))
      .toEqual({ lo: 200_000, hi: 250_000 });
    expect(payBoundsOf('year', 'USD', { target: target(120_000, 150_000), posted })).toEqual({ lo: 120_000,
      hi: 150_000 });
    expect(payBoundsOf('month', 'USD', { target: target(120_000, 150_000) })).toEqual({ lo: 10_000, hi: 12_500 });
    expect(payBoundsOf('year', 'EUR', { target: target(120_000, 150_000), posted, keepWithinPosted: true })).toBeNull();
    expect(payBoundsOf('year', 'USD', {})).toBeNull();
  });

  it('caps a pay context’s years as the contract does', () => {
    expect(PAY_YEARS_MAX).toBe(AUTOFILL_EXPERIENCE_YEARS_MAX);
  });
});
