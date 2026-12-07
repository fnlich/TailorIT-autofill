/*
 * API 10 (the live check of 2026-12-07): RippleHire's application at Mphasis asks the email in a required text box
 * labelled "Email ID", which no rule read, so the person's email was left for them. "Email ID" is the email
 * (label.email-id); another's email, or an ID that is not an email, never is.
 */
import { describe, expect, it } from 'vitest';
import type { FieldKind } from '../enums';
import { specOf, vocab } from '../plan/plan.testkit';
import { classifyField } from './resolve';

function read(label: string, kind: FieldKind = 'text') {
  const classified = classifyField(specOf(label, kind, {}), vocab);
  return classified.by === 'rules' ? { category: classified.rules?.category ?? null, rule: classified.rules?.rule ?? null }
    : { category: null, rule: null };
}

describe('API 10 RippleHire: "Email ID" is the email', () => {
  it.each(['Email ID', 'Email ID:', 'E-mail ID', 'Email Id', 'Your email ID', 'Personal Email ID'])(
    '%s: contact.email by label.email-id', (label) => {
      expect(read(label)).toEqual({ category: 'contact.email', rule: 'label.email-id' });
    });

  it('keeps the email itself and the email typed again on their own rules', () => {
    expect(read('Email')).toEqual({ category: 'contact.email', rule: 'label.email' });
    expect(read('Confirm Email Address')).toEqual({ category: 'contact.email', rule: 'label.email-again' });
  });

  it.each(['Employee ID', 'Email ID of your referrer', 'Referrer Email ID', 'Candidate ID', 'Official Email ID'])(
    '%s: never the email by this rule', (label) => {
      expect(read(label).rule).not.toBe('label.email-id');
    });

  it('never ticks a box for it', () => {
    expect(read('Email ID', 'checkbox').category).not.toBe('contact.email');
  });
});
