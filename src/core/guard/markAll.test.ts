import { describe, expect, it } from 'vitest';
import type { ProfilePath, ValueOrigin } from '../types/intent';
import { checkMarkAll, coverAllowedFor, type MarkAllOption } from './markAll';

/** Options from a pattern: 'o' a plain option, 'x' an exclusive one, 's' selected, 'u' unusable. */
const options = (pattern: string): MarkAllOption[] => pattern.split(' ').map((flags, index) => ({ index,
  selectable: !flags.includes('u'), exclusive: flags.includes('x'), selected: flags.includes('s') }));

describe('the mark-all check (§7.7)', () => {
  it('aborts a write that would leave every selectable option selected in a group of more than two', () => {
    expect(checkMarkAll({ options: options('o o o'), added: [0, 1, 2], kept: 0, profileSetSize: 3 }))
      .toEqual({ ok: false, reason: 'mark-all-aborted' });
    // Leaving "None of the above" out does not dodge it.
    expect(checkMarkAll({ options: options('o o o x'), added: [0, 1, 2], kept: 0, profileSetSize: 3 }))
      .toEqual({ ok: false, reason: 'mark-all-aborted' });
    // The page's own selections count towards the cover.
    expect(checkMarkAll({ options: options('os o o'), added: [1, 2], kept: 1, profileSetSize: 3 }))
      .toEqual({ ok: false, reason: 'mark-all-aborted' });
  });

  it('lets a group of two be filled whole, and a group of more be filled in part', () => {
    expect(checkMarkAll({ options: options('o o'), added: [0, 1], kept: 0, profileSetSize: 2 })).toEqual({ ok: true });
    expect(checkMarkAll({ options: options('o o o o o o'), added: [0, 3], kept: 0, profileSetSize: 3 }))
      .toEqual({ ok: true });
    // Unusable options are not selectable, so they leave no gap.
    expect(checkMarkAll({ options: options('o o o u'), added: [0, 1, 2], kept: 0, profileSetSize: 3 }))
      .toEqual({ ok: false, reason: 'mark-all-aborted' });
  });

  it('aborts when the options the person would hold outnumber the profile’s values', () => {
    expect(checkMarkAll({ options: options('o o o o o'), added: [0, 1], kept: 1, profileSetSize: 2 }))
      .toEqual({ ok: false, reason: 'exceeds-profile-set' });
    // The page's own selections are not ours to count.
    expect(checkMarkAll({ options: options('os os o o o o'), added: [2, 3], kept: 0, profileSetSize: 2 }))
      .toEqual({ ok: true });
  });

  it('adds nothing to a group the page selected whole', () => {
    expect(checkMarkAll({ options: options('os os os'), added: [], kept: 2, profileSetSize: 2 })).toEqual({ ok: true });
    expect(checkMarkAll({ options: options('os os os x'), added: [3], kept: 0, profileSetSize: 1 }))
      .toEqual({ ok: false, reason: 'preselected-left-untouched' });
  });

  it('runs the cover test alone where the profile is unknown (the frame)', () => {
    expect(checkMarkAll({ options: options('o o o'), added: [0, 1, 2] })).toEqual({ ok: false, reason: 'mark-all-aborted' });
    expect(checkMarkAll({ options: options('o o o'), added: [0, 1] })).toEqual({ ok: true });
  });
});

// 2026-12-14 (the owner: "Tick them all", only for days, shifts and kinds of work, and only when every box matches a
// choice in the profile; the safety rule still applies to every other group).
describe('the mark-all check, for the profile’s days, shifts and kinds of work', () => {
  it('lets such a write tick the whole group, and says so', () => {
    expect(checkMarkAll({ options: options('o o o o o o o'), added: [0, 1, 2, 3, 4, 5, 6], kept: 0, profileSetSize: 7,
      coverAllowed: true })).toEqual({ ok: true, covers: true });
    // With the page's own selection, and beside a "None of the above" left out.
    expect(checkMarkAll({ options: options('os o o x'), added: [1, 2], kept: 1, profileSetSize: 3, coverAllowed: true }))
      .toEqual({ ok: true, covers: true });
    // In the frame, which knows no profile.
    expect(checkMarkAll({ options: options('o o o'), added: [0, 1, 2], coverAllowed: true })).toEqual({ ok: true, covers: true });
    // A write that leaves a box out covers nothing.
    expect(checkMarkAll({ options: options('o o o o'), added: [0, 1], kept: 0, profileSetSize: 2, coverAllowed: true }))
      .toEqual({ ok: true });
  });

  it('keeps the other checks', () => {
    expect(checkMarkAll({ options: options('o o o'), added: [0, 1, 2], kept: 0, profileSetSize: 2, coverAllowed: true }))
      .toEqual({ ok: false, reason: 'exceeds-profile-set' });
    expect(checkMarkAll({ options: options('os os os x'), added: [3], kept: 0, profileSetSize: 1, coverAllowed: true }))
      .toEqual({ ok: false, reason: 'preselected-left-untouched' });
  });

  it('allows it only for the profile’s own days, shifts or kinds of work', () => {
    const at = (path: string, transform?: 'preferences.includes'): ValueOrigin => ({ provenance: 'profile',
      path: path as ProfilePath, ...(transform ? { transform } : {}) });
    for (const path of ['preferences.availableDays', 'preferences.shifts', 'preferences.employmentTypes']) {
      expect(coverAllowedFor(at(path)), path).toBe(true);
    }
    expect(coverAllowedFor(at('preferences.availableDays'), 'availability.days')).toBe(true);
    expect(coverAllowedFor(at('preferences.shifts'), 'availability.shifts')).toBe(true);
    expect(coverAllowedFor(at('preferences.employmentTypes'), 'preferences.employmentType')).toBe(true);
    // Another category, another path, a transform (a yes or no), or anything but the profile: never.
    expect(coverAllowedFor(at('preferences.availableDays'), 'skills.list')).toBe(false);
    expect(coverAllowedFor(at('skills'))).toBe(false);
    expect(coverAllowedFor(at('languages'), 'availability.days')).toBe(false);
    expect(coverAllowedFor(at('preferences.availableDays', 'preferences.includes'))).toBe(false);
    expect(coverAllowedFor({ provenance: 'llm-pick', taskId: 't1', pickedCandidate: 0, labelHash: 'a'.repeat(64) }))
      .toBe(false);
    expect(coverAllowedFor({ provenance: 'saved', savedAnswerId: 's1' }, 'availability.days')).toBe(false);
    expect(coverAllowedFor(null)).toBe(false);
    expect(coverAllowedFor(undefined, 'availability.days')).toBe(false);
  });
});
