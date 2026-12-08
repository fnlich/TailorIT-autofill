/*
 * The practice page's words (2026-12-07, docs/SPEC-AMENDMENTS.md §32): sentences read as sentences, the tour's bodies
 * and the tips are one sentence each and short enough for a coach mark, its buttons are Title Case, it never names a
 * button the extension does not have, and none of its words sits in COPY (the sidebar's bundle never carries them).
 */
import { describe, expect, it } from 'vitest';
import { COPY } from '../../shared/copy';
import { TUTORIAL_COPY } from './copy';

/** A sentence a person reads (src/shared/copy.test.ts SENTENCE). */
const SENTENCE = /^["A-Z(].*[.]$/s;
/** Where one sentence ends and the next starts (src/shared/copy.test.ts, the "?" registry's). */
const SENTENCE_BREAK = /(?<=[.!?])\s+(?=["A-Z])/;

/** Every string a tree holds (a function's own source too, for the words it builds). */
function stringsOf(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (typeof value === 'function') return [String(value)];
  if (value !== null && typeof value === 'object') return Object.values(value).flatMap(stringsOf);
  return [];
}

const tourBodies = Object.values(TUTORIAL_COPY.tour.steps).map((step) => step.body);
const tips = [TUTORIAL_COPY.practice.tailor, TUTORIAL_COPY.practice.letter, TUTORIAL_COPY.practice.editWithAi,
  TUTORIAL_COPY.practice.settings, TUTORIAL_COPY.practice.queue, TUTORIAL_COPY.practice.elsewhere,
  TUTORIAL_COPY.practice.attach, TUTORIAL_COPY.practice.askAnswer];

describe('the practice page words', () => {
  it('writes every sentence as a sentence', () => {
    const sentences = [
      TUTORIAL_COPY.welcome.body, ...tourBodies, ...tips,
      TUTORIAL_COPY.practice.draft, TUTORIAL_COPY.practice.draftRewrite,
      TUTORIAL_COPY.banner.sample, TUTORIAL_COPY.banner.mine, TUTORIAL_COPY.banner.refused, TUTORIAL_COPY.banner.useMineNote,
      TUTORIAL_COPY.done.practice, TUTORIAL_COPY.done.pin, TUTORIAL_COPY.done.reload, TUTORIAL_COPY.done.unsupported,
      TUTORIAL_COPY.done.sites, TUTORIAL_COPY.done.closeTab,
      TUTORIAL_COPY.posting.thanks, TUTORIAL_COPY.posting.thanksMore, TUTORIAL_COPY.posting.requiredError,
      ...TUTORIAL_COPY.posting.about, ...TUTORIAL_COPY.posting.bullets,
      TUTORIAL_COPY.tour.hint('Autofill'),
    ];
    for (const sentence of sentences) expect([sentence, SENTENCE.test(sentence)]).toEqual([sentence, true]);
  });

  it('keeps each tour body and tip to one sentence of at most 140 characters', () => {
    for (const text of [...tourBodies, ...tips]) {
      expect([text, text.split(SENTENCE_BREAK).length, text.length <= 140]).toEqual([text, 1, true]);
    }
  });

  it('names its buttons in Title Case', () => {
    expect([TUTORIAL_COPY.welcome.start, TUTORIAL_COPY.welcome.explore, TUTORIAL_COPY.tour.restart,
      TUTORIAL_COPY.tour.finish, TUTORIAL_COPY.banner.useMine, TUTORIAL_COPY.done.again, TUTORIAL_COPY.done.pinTitle,
      TUTORIAL_COPY.tour.steps[7].title, TUTORIAL_COPY.tour.steps[3].title, TUTORIAL_COPY.tour.steps[5].title,
      COPY.setup.tutorial, COPY.settingsView.tutorial]).toEqual(['Start Tour', 'Explore On My Own', 'Restart Tour', 'Finish',
      'Practice With My Profile', 'Practice Again', 'Pin TailorIT Autofill', 'Read AI Drafts',
      'Check Your Resume And Letter', 'Watch It Fill', 'See How It Works', 'How TailorIT Autofill Works']);
  });

  // test/no-open-application.test.ts already keeps the old Apply button's name out of every file under src/ui.
  it('never names a button the extension does not have', () => {
    for (const text of stringsOf(TUTORIAL_COPY)) {
      expect([text, /\bFill again\b|choose Fill\b|Sign Up & Autofill/i.test(text)]).toEqual([text, false]);
    }
  });

  it('keeps its words out of COPY', () => {
    // Short labels ("Next", "Finish", "Gender") are the same words by design; a sentence or a long label never is.
    const copy = JSON.stringify(COPY);
    const long = stringsOf(TUTORIAL_COPY).filter((text) => typeof text === 'string' && text.length >= 25
      && !text.includes('=>'));
    expect(long.length).toBeGreaterThan(30);
    for (const text of long) expect([text, copy.includes(JSON.stringify(text).slice(1, -1))]).toEqual([text, false]);
  });
});
