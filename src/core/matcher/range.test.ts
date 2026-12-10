import { describe, expect, it } from 'vitest';
import type { IntendedValue } from '../types/intent';
import { doneMatch, inputOf, outcomeOf } from './matcher.testkit';
import { inRange, MATCH_RANGE_NEAREST, parseRange } from './range';

const years = (value: number): IntendedValue => ({ kind: 'number', value, unit: 'years' });
const salary = (value: number, currency = 'USD'): IntendedValue => ({ kind: 'number', value, unit: 'currency-year',
  currency });
const match = (intended: IntendedValue, labels: string[]) =>
  doneMatch(outcomeOf(inputOf(intended, labels, 'number', { policy: 'sensitive' }), false));

describe('parseRange', () => {
  it.each([
    ['$100k–$120k', { lo: 100_000, hi: 120_000, loOpen: false, hiOpen: false, currency: 'USD' }],
    ['$100,000 - $120,000 per year', { lo: 100_000, hi: 120_000, currency: 'USD', unit: 'year' }],
    ['100-120k', { lo: 100_000, hi: 120_000 }],
    ['3-5 years', { lo: 3, hi: 5, unit: 'year' }],
    ['3 to 5 years', { lo: 3, hi: 5 }],
    ['10+ years', { lo: 10, hi: Infinity, loOpen: false }],
    ['More than 10 years', { lo: 10, hi: Infinity, loOpen: true }],
    ['Less than 2 years', { lo: -Infinity, hi: 2, hiOpen: true }],
    ['Up to 2 years', { lo: -Infinity, hi: 2, hiOpen: false }],
    ['5 years', { lo: 5, hi: 5 }],
    ['€50k - €60k', { currency: 'EUR' }],
  ] as const)('%j', (label, expected) => {
    expect(parseRange(label)).toMatchObject(expected);
  });

  it('reads no range from text without numbers or with more than two', () => {
    expect(parseRange('Entry level')).toBeNull();
    expect(parseRange('1, 2 or 3 years')).toBeNull();
    expect(parseRange('3 years, 5 months')).toBeNull();
  });

  it('respects open and closed ends', () => {
    expect(inRange(10, parseRange('10+')!)).toBe(true);
    expect(inRange(10, parseRange('More than 10')!)).toBe(false);
    expect(inRange(2, parseRange('Less than 2')!)).toBe(false);
  });
});

describe('the numeric-range rule (§4.3)', () => {
  it('chooses the one range that holds the value, at 0.95', () => {
    expect(match(years(4), ['0-2 years', '3-5 years', '6+ years']))
      .toMatchObject({ stage: 'alias', optionIndex: 1, rule: 'numeric-range', confidence: 0.95 });
    expect(match(salary(110_000), ['$80k-$100k', '$100k-$120k', '$120k+'])).toMatchObject({ optionIndex: 1 });
  });

  it('leaves a value on a shared boundary blank', () => {
    expect(match(years(5), ['0-5 years', '5-10 years'])).toMatchObject({ stage: 'none', optionIndex: null });
  });

  it('never chooses another currency or another unit of time', () => {
    expect(match(salary(55_000), ['€50k - €60k']).optionIndex).toBeNull();
    expect(match({ kind: 'number', value: 3, unit: 'weeks' }, ['1-2 months', '3-4 months']).optionIndex).toBeNull();
  });

  it('has no exact stage: the value is never compared as text', () => {
    expect(match(years(3), ['3']).stage).toBe('alias');
  });
});

// 2026-12-09 (the owner's D1: "Pay may be converted between hourly, weekly, monthly and yearly (2,080 hours, 52 weeks,
// 12 months a year); currency is never converted"), for pay alone.
describe('pay bands (D1)', () => {
  const pay = (value: number, unit: 'currency-year' | 'currency-month' | 'currency-week' | 'currency-hour',
    currency = 'USD'): IntendedValue => ({ kind: 'number', value, unit, currency });

  it('reads a band in another period with the pay converted into it', () => {
    // 57,200 a year is 27.50 an hour.
    expect(match(pay(57_200, 'currency-year'), ['$20 - $25 per hour', '$25 - $30 per hour', '$30+ per hour']))
      .toMatchObject({ optionIndex: 1, rule: 'numeric-range', confidence: 0.95 });
    expect(match(pay(10_000, 'currency-month'), ['$100k - $110k per year', '$110k - $130k per year']))
      .toMatchObject({ optionIndex: 1 });
    expect(match(pay(2_600, 'currency-week'), ['$100k - $130k annually', '$130k - $150k annually']))
      .toMatchObject({ optionIndex: 1 });
  });

  it('takes the upper of two bands whose shared boundary the pay sits on', () => {
    expect(match(pay(120_000, 'currency-year'), ['$100k - $120k', '$120k - $140k', '$140k+']))
      .toMatchObject({ optionIndex: 1, confidence: 0.95 });
  });

  it('chooses the nearest band where none holds the pay, flagged lower', () => {
    expect(match(pay(155_000, 'currency-year'), ['$100k - $120k', '$120k - $150k']))
      .toMatchObject({ optionIndex: 1, rule: 'numeric-range', confidence: MATCH_RANGE_NEAREST });
    expect(match(pay(69_999.8, 'currency-year'), ['$60,000 - $69,999', '$70,000 - $79,999']))
      .toMatchObject({ optionIndex: 1, confidence: MATCH_RANGE_NEAREST });
    // Two bands as near: none; one band alone: none.
    expect(match(pay(105_000, 'currency-year'), ['$90k - $100k', '$110k - $120k']).optionIndex).toBeNull();
    expect(match(pay(155_000, 'currency-year'), ['$100k - $150k', 'Prefer not to say']).optionIndex).toBeNull();
  });

  it('never converts a currency, nor a day’s pay, and leaves years and weeks as the rule was', () => {
    expect(match(pay(55_000, 'currency-year'), ['€40k - €50k', '€50k - €60k']).optionIndex).toBeNull();
    expect(match(pay(57_200, 'currency-year'), ['$200 - $250 per day', '$250+ per day']).optionIndex).toBeNull();
    expect(match(years(5), ['0-5 years', '5-10 years']).optionIndex).toBeNull();
    expect(match(years(12), ['0-5 years', '5-10 years']).optionIndex).toBeNull();
  });
});
