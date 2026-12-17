/*
 * 2026-12-12 (the owner: "EEO, or profile details information should be deterministic (not using AI), AI is used for
 * only matching"; "check all process and find possible issues and fix them"):
 * - a question the rules hand over is answered from the person's own answers where they settle it (policy.ts
 *   handOffValue): authorization without sponsorship, a work permit, a sponsorship time that cannot be read, an age
 *   line other than 18; anything they do not settle stays as before (the person's, or TailorIT's AI's guess where the
 *   person lets it);
 * - such a hand-off waits for the sensitive part, and stays the person's where this browser may not read it;
 * - a country or place of birth, a national or ethnic origin, is never TailorIT's AI's answer;
 * - a radio list of countries takes the person's citizenships;
 * - every legal answer of the AI's is shown as its guess;
 * - relatives the person named, at a company the question does not tell, are theirs;
 * - a relatives category TailorIT names takes the profile's answer only on kin's words;
 * - a one-line box answered in one round is never drafted as well.
 * 2026-12-12 (review): a preamble, a condition or a joined status never settles a hand-off (C1); kin in any of their
 * words (C2); a legal question in a box of text takes the person's own yes or no, typed, and any other hand-off they
 * hold an answer to is theirs, never TailorIT's AI's guess (C3, E1); a declined answer is the decline (C4); relatives
 * at a company the question does not tell take this job's own earlier answer (C5); a paragraph box answered in one
 * round is never drafted as well (E2).
 * 2026-12-12 (review, round 2): a time, an age line, a permit or the past read only after the question leaves a
 * hand-off to the person; kin "related to" whatever person; a follow-up read by what it asks; authorization asked
 * beyond whether it is held never takes the authorized answer; a question whether the person knows or accepts a
 * statement, or a permit joined to a right to work, is theirs; an age line after a permit preamble is the age line's;
 * a heading, a number or a marker before the question is set aside, and a question without a verb is one; a yes or no
 * that asks for more is typed and flagged.
 * 2026-12-12 (review, round 3): work authorization is read in its question sentence (a preamble's condition asks
 * nothing; a right without restriction is a citizen's or a permanent resident's; how long it lasts is the person's); a
 * question whether the person knows a statement is theirs wherever it asks so; a requirement joined by "and", a permit
 * of a kind, or help text that reads another time or line is theirs; a follow-up that asks whether is theirs; an age
 * line before a permit statement is the age line's; kin "related to" a person only; help text that asks for details
 * flags the typed answer; a decline beside the Yes and the No is no answer of its own.
 * 2026-12-12 (review, round 4): a hand-off is settled only in a wording a template reads whole, any other is the
 * person's where they hold an answer it reads; on the plain question's path an instruction for the answer, a statement
 * the question embeds or what the right is tied to is theirs, a condition of the offer or the job's term asks nothing,
 * and the age of 18 joined to a right to work is answered from both; kin "related to" any person; a follow-up that
 * asks to explain whether is theirs.
 * 2026-12-12 (review, round 5): a hand-off is settled on a plain pair of a Yes and a No only, never on a list of several
 * Yes or No answers; help text that instructs its answer in any verb is read with it; a permit of a kind, or the past
 * joined by a condition, is the person's where they hold either answer it reads (a new permit is a plain one); a joined
 * question that asks the right without restriction beside its parts is a Yes only where the entry states it; a clause
 * that leads a joined question asks nothing; help text that only restates the question instructs nothing; a status of
 * a country the question does not name, or of another, is never the person's US status.
 * 2026-12-12 (review, round 6): a status whose question sentence names no country takes the one its lead or preamble
 * names; sanctions route a status only where they qualify the country asked about, and a No stands only where they
 * offer no other way to answer Yes; help text that names an answer without directing it instructs nothing; relatives
 * at the company asked beside close friends or customers take the Yes a relative there entails, any other answer the
 * person holds being theirs; a policy note in the help text refuses no relatives category, and a heading's help text
 * is read as its question.
 * 2026-12-12 (review, round 7): relatives at the company beside close friends take that Yes in more shapes too, and
 * where the question names the company only as "the company" or its staff; help text that directs an answer still
 * directs it when the next sentence or clause opens on an answer.
 */
import { describe, expect, it } from 'vitest';
import { judgeClassification, type ClassifyVerdict } from '../resolver/classify';
import { legalValue } from '../resolver/policy';
import { resolve, resolveField, type ResolveContext } from '../resolver/resolve';
import { normalizeLabel } from '../text/normalize';
import { sha256Hex } from '../text/sha256';
import type { FieldKey, FieldSpec } from '../types/field';
import type { Profile, WorkAuthorization } from '../types/profile';
import { DEFAULT_SETTINGS } from '../types/settings';
import type { SubmittedAnswer } from '../types/submitted';
import type { AnswerVerdict } from './answers';
import { fieldOf, goldenProfile, NOW, planOf, specOf, vocab } from './plan.testkit';
import type { PlanAi } from './types';

const YES_NO = ['Yes', 'No'];
const ctx = (extra: Partial<ResolveContext> = {}): ResolveContext => ({ profile: goldenProfile(),
  sensitiveState: 'loaded', savedAnswers: [], settings: DEFAULT_SETTINGS, vocab, now: NOW, ...extra });
const yes = { kind: 'value', value: true } as const;
const no = { kind: 'value', value: false } as const;

/** The golden profile with its US entry changed. */
function withUs(entry: Partial<WorkAuthorization>): Profile {
  const golden = goldenProfile();
  return { ...golden, workAuthorization: [{ ...golden.workAuthorization[0]!, ...entry }] };
}

const intendedOf = (spec: FieldSpec, profile: Profile = goldenProfile()) => resolve(spec, ctx({ profile }));

describe('a hand-off the person’s own answers settle', () => {
  const joined = specOf('Are you authorized to work in the US without sponsorship?', 'radio', { optionLabels: YES_NO });

  it('answers authorization without sponsorship from both answers', () => {
    expect(intendedOf(joined)).toMatchObject({ category: 'workAuth.authorized', intended: { kind: 'boolean', value: true },
      origin: { provenance: 'profile', transform: 'legal.authorized-without-sponsorship' } });
    expect(intendedOf(joined).action).not.toBe('needs-user');
    expect(intendedOf(joined, withUs({ sponsorshipFuture: yes })).intended).toEqual({ kind: 'boolean', value: false });
    expect(intendedOf(joined, withUs({ authorized: no })).intended).toEqual({ kind: 'boolean', value: false });
    // Not settled: authorized, sponsorship unknown.
    const { sponsorshipNow: _now, ...rest } = goldenProfile().workAuthorization[0]!;
    expect(intendedOf(joined, { ...goldenProfile(), workAuthorization: [rest] }))
      .toMatchObject({ action: 'needs-user', reason: 'legal-not-in-profile' });
    // A future-only question reads only the answer for later; a "currently" in another clause is not read at all.
    const later = specOf('Will you be able to work in the US in the future without needing sponsorship?', 'radio',
      { optionLabels: YES_NO });
    expect(intendedOf(later, withUs({ sponsorshipNow: yes })).intended).toEqual({ kind: 'boolean', value: true });
    expect(intendedOf(later, withUs({ sponsorshipFuture: yes })).intended).toEqual({ kind: 'boolean', value: false });
    const elsewhere = specOf('Are you currently able to work in the US without sponsorship?', 'radio',
      { optionLabels: YES_NO });
    expect(intendedOf(elsewhere).action).toBe('needs-user');
  });

  it('leaves a question with a condition, a second clause, an inability or statement options unanswered', () => {
    // 2026-12-12 (review C3): the person's where they hold an answer it reads (low-confidence: no gap TailorIT's AI
    // answers); as before where they hold none.
    const none = { ...goldenProfile(), workAuthorization: [] };
    for (const label of ['Are you authorized to work in the US without sponsorship? If not, please explain.',
      'Are you unable to work in the US without sponsorship?']) {
      const spec = specOf(label, 'radio', { optionLabels: YES_NO });
      expect(intendedOf(spec), label).toMatchObject({ action: 'needs-user', reason: 'low-confidence', intended: null });
      expect(planOf([spec]).ask?.answers ?? [], label).toEqual([]);
      expect(intendedOf(spec, none), label).toMatchObject({ action: 'needs-user', reason: 'legal-not-in-profile' });
    }
    const statements = specOf('Are you authorized to work in the US without sponsorship?', 'radio',
      { optionLabels: ['I am authorized', 'I will need sponsorship'] });
    expect(intendedOf(statements)).toMatchObject({ action: 'needs-user' });
  });

  it('answers a work permit needed or held, where the status and authorization settle it', () => {
    const needed = specOf('Do you need a work permit to work in the US?', 'radio', { optionLabels: YES_NO });
    expect(intendedOf(needed, withUs({ status: { kind: 'value', value: 'citizen' } })))
      .toMatchObject({ intended: { kind: 'boolean', value: false }, origin: { transform: 'legal.work-permit' } });
    expect(intendedOf(needed, withUs({ authorized: no })).intended).toEqual({ kind: 'boolean', value: true });
    // Authorized with no status: not settled.
    expect(intendedOf(needed).action).toBe('needs-user');
    const held = specOf('Do you hold a valid work permit for the US?', 'radio', { optionLabels: YES_NO });
    expect(intendedOf(held, withUs({ status: { kind: 'value', value: 'work-visa' } })).intended)
      .toEqual({ kind: 'boolean', value: true });
    expect(intendedOf(held, withUs({ authorized: no })).intended).toEqual({ kind: 'boolean', value: false });
    expect(intendedOf(held, withUs({ status: { kind: 'value', value: 'citizen' } })).action).toBe('needs-user');
  });

  it('answers No to a sponsorship time it cannot read when no sponsorship is needed at all, never in the past tense', () => {
    // 2026-12-12 (review, round 4): settled only in a wording a template reads whole ("Do you currently, or will you,
    // require sponsorship …?"); "Are you currently located in the US, and will you require sponsorship?" asks two
    // things, and is the person's.
    const unclear = specOf('Do you currently, or will you, require sponsorship to work in the US?', 'radio',
      { optionLabels: YES_NO });
    expect(intendedOf(unclear)).toMatchObject({ intended: { kind: 'boolean', value: false },
      origin: { transform: 'legal.sponsorship-combined' } });
    expect(intendedOf(unclear, withUs({ sponsorshipNow: yes })).action).toBe('needs-user');
    const located = specOf('Are you currently located in the US, and will you require sponsorship?', 'radio',
      { optionLabels: YES_NO });
    expect(intendedOf(located)).toMatchObject({ action: 'needs-user', reason: 'low-confidence', intended: null });
    const past = specOf('Have you ever been sponsored for a US work visa?', 'radio', { optionLabels: YES_NO });
    expect(intendedOf(past).action).toBe('needs-user');
  });

  it('answers an age line other than 18 from the over-18 answer only where it settles it', () => {
    const under18 = specOf('Are you under 18 years of age?', 'radio', { optionLabels: YES_NO });
    expect(intendedOf(under18)).toMatchObject({ intended: { kind: 'boolean', value: false },
      origin: { transform: 'legal.age-line' } });
    const minor = { ...goldenProfile(), screening: { ...goldenProfile().screening, over18: no } };
    expect(intendedOf(under18, minor).intended).toEqual({ kind: 'boolean', value: true });
    const over21 = specOf('Are you 21 years of age or older?', 'radio', { optionLabels: YES_NO });
    expect(intendedOf(over21).action).toBe('needs-user');
    expect(intendedOf(over21, minor).intended).toEqual({ kind: 'boolean', value: false });
    // A date of birth or an age stays the person's.
    expect(intendedOf(specOf('Date of birth', 'text')).action).toBe('needs-user');
  });

  it('waits for the sensitive part, and leaves the hand-off to the person where it may not be read', () => {
    expect(resolveField(joined, ctx({ sensitiveState: 'not-loaded' })).needsSensitive).toBe(true);
    expect(resolve(joined, ctx({ sensitiveState: 'not-shared' })))
      .toMatchObject({ action: 'needs-user', reason: 'sensitive-not-shared' });
    // An unshared part is no gap TailorIT's AI answers.
    const out = planOf([joined], { sensitiveState: 'not-shared' });
    expect(out.ask?.answers ?? []).toEqual([]);
  });
});

describe('the AI’s part', () => {
  it('never asks it a country or place of birth, or a national origin', () => {
    for (const [label, kind] of [['Country of birth', 'select'], ['Place of birth', 'text'],
      ['What is your national origin?', 'text']] as const) {
      const spec = specOf(label, kind, kind === 'select' ? { optionLabels: ['United States', 'Canada', 'Mexico'] } : {});
      expect(planOf([spec]).ask?.answers ?? [], label).toEqual([]);
    }
  });

  it('chooses the person’s citizenship on a radio list of countries', () => {
    const golden = goldenProfile();
    const profile = { ...golden, screening: { ...golden.screening, citizenships: { kind: 'value', value: ['CA'] } } } as
      Profile;
    const spec = specOf('Nationality', 'radio', { optionLabels: ['United States', 'Canada', 'Other'] });
    const out = planOf([spec], { profile });
    expect(fieldOf(out, spec).write?.value).toMatchObject({ kind: 'option', cleanLabel: 'Canada' });
    expect(out.ask?.answers ?? []).toEqual([]);
  });

  // 2026-12-16 (§63): never asks a legal question, and writes no AI answer for one should it come.
  it('never asks a legal question nor writes an AI’s answer for one', () => {
    const spec = specOf('Are you authorized to work in the US without sponsorship?', 'radio', { optionLabels: YES_NO });
    const profile = { ...goldenProfile(), workAuthorization: [] };
    expect((planOf([spec], { profile }).ask?.answers ?? []).map((item) => item.key)).toEqual([]);
    const answer: AnswerVerdict = { key: spec.key as FieldKey, kind: 'choice', optionSetHash: spec.optionSetHash,
      index: 0, labelHash: sha256Hex('Yes'), basis: 'resume', taskId: 'task-1' };
    const ai: PlanAi = { verdicts: new Map(), classifications: new Map(), answers: new Map([[spec.key as string, answer]]) };
    const { write, row } = fieldOf(planOf([spec], { profile, ai }), spec);
    expect(write).toBeUndefined();
    expect(row).toMatchObject({ status: 'flagged', needsUserAction: true });
  });

  it('leaves relatives the person named, at a company the question does not tell, to the person', () => {
    const golden = goldenProfile();
    const profile = { ...golden, screening: { ...golden.screening,
      relativesAt: { kind: 'value', value: ['Marrowgate Systems'] } } } as Profile;
    const spec = specOf('Do you have relatives employed by the company?', 'radio', { optionLabels: YES_NO });
    const out = planOf([spec], { profile });
    expect(fieldOf(out, spec).write).toBeUndefined();
    expect(out.ask?.answers ?? []).toEqual([]);
  });

  it('takes a relatives category TailorIT names only on kin’s words', () => {
    const verdict = (spec: FieldSpec): ClassifyVerdict => ({ key: spec.key as FieldKey,
      category: 'relatives_employed' as never, why: 'ok' });
    for (const label of ['Do you have experience working with children?', 'Have you worked for our parent company?',
      'Are any of our business partners known to you?']) {
      const spec = specOf(label, 'radio', { optionLabels: YES_NO });
      expect(judgeClassification(spec, verdict(spec), vocab), label)
        .not.toEqual({ kind: 'category', category: 'screening.relatives' });
    }
    const kin = specOf('Are any of your family members employed here?', 'radio', { optionLabels: YES_NO });
    expect(judgeClassification(kin, verdict(kin), vocab)).toEqual({ kind: 'category', category: 'screening.relatives' });
  });

  it('never drafts a one-line box it answered in one round', () => {
    const spec = specOf('Tell us one thing about you', 'text');
    const classified: ClassifyVerdict = { key: spec.key as FieldKey, category: 'free_text_question' as never, why: 'ok' };
    const answer: AnswerVerdict = { key: spec.key as FieldKey, kind: 'text', text: 'I restore old bicycles.',
      basis: 'resume', taskId: 'task-2', oneRound: 'standard' };
    const ai: PlanAi = { verdicts: new Map(), classifications: new Map([[spec.key as string, classified]]),
      answers: new Map([[spec.key as string, answer]]) };
    const out = planOf([spec], { ai });
    expect(out.ask?.drafts ?? []).toEqual([]);
    expect(fieldOf(out, spec).write?.value).toEqual({ kind: 'text', text: 'I restore old bicycles.' });
    // Without that answer it is drafted, as before, and so it is when the answer does not fit the box.
    const drafted = planOf([spec], { ai: { ...ai, answers: new Map() } });
    expect((drafted.ask?.drafts ?? []).map((item) => item.key)).toEqual([spec.key]);
    const twoLines: AnswerVerdict = { ...answer, text: 'I restore old bicycles.\nAnd I sail.' };
    const unfit = planOf([spec], { ai: { ...ai, answers: new Map([[spec.key as string, twoLines]]) } });
    expect((unfit.ask?.drafts ?? []).map((item) => item.key)).toEqual([spec.key]);
  });
});

// ── 2026-12-12 (review) ──────────────────────────────────────────────────────────────────────────────────────────────

/** The golden profile with its screening answers changed. */
function withScreening(screening: Partial<Profile['screening']>): Profile {
  const golden = goldenProfile();
  return { ...golden, screening: { ...golden.screening, ...screening } } as Profile;
}

/** The golden profile with no work-authorization answer at all. */
const noEntries = (): Profile => ({ ...goldenProfile(), workAuthorization: [] });

/** The keys TailorIT's AI is asked to answer. */
const askedOf = (spec: FieldSpec, profile: Profile = goldenProfile()) => (planOf([spec], { profile }).ask?.answers ?? [])
  .map((item) => item.key);

describe('a hand-off read from its own question alone (review C1)', () => {
  const refused: ReadonlyArray<readonly [string, Profile?]> = [
    ['Candidates must be able to work in the US without sponsorship. Will you now or in the future require sponsorship?'],
    ['No visa sponsorship is available for this role. Do you require sponsorship?'],
    ['This role is not eligible for sponsorship. Do you require sponsorship?'],
    ['If you are not a US citizen, will you require sponsorship?'],
    ['Applicants under 18 must have a work permit. Are you under 18?',
      withUs({ status: { kind: 'value', value: 'work-visa' } })],
    ['Are you a US citizen or permanent resident who does not require sponsorship?'],
  ];

  it('never answers from a preamble, a condition before the question or a status joined to it', () => {
    for (const [label, profile = goldenProfile()] of refused) {
      const spec = specOf(label, 'radio', { optionLabels: YES_NO });
      expect(intendedOf(spec, profile), label).toMatchObject({ action: 'needs-user', intended: null, origin: null });
      const out = planOf([spec], { profile });
      expect(fieldOf(out, spec).write, label).toBeUndefined();
      // The person holds an answer it reads: no gap TailorIT's AI answers.
      expect(out.ask?.answers ?? [], label).toEqual([]);
    }
  });

  it('still answers one question with a dotted abbreviation', () => {
    const spec = specOf('Are you authorized to work in the U.S. without sponsorship?', 'radio', { optionLabels: YES_NO });
    expect(intendedOf(spec)).toMatchObject({ intended: { kind: 'boolean', value: true },
      origin: { transform: 'legal.authorized-without-sponsorship' } });
    expect(fieldOf(planOf([spec]), spec).write?.value).toMatchObject({ kind: 'option', cleanLabel: 'Yes' });
  });

  // 2026-12-16 (§63): the person's, never TailorIT's AI's any more.
  it('leaves one to the person where they hold no answer', () => {
    const spec = specOf(refused[0]![0], 'radio', { optionLabels: YES_NO });
    expect(intendedOf(spec, noEntries())).toMatchObject({ action: 'needs-user', reason: 'legal-not-in-profile' });
    expect(askedOf(spec, noEntries())).toEqual([]);
  });
});

describe('a relatives category TailorIT names, on kin’s words (review C2)', () => {
  const verdict = (spec: FieldSpec): ClassifyVerdict => ({ key: spec.key as FieldKey,
    category: 'relatives_employed' as never, why: 'ok' });
  const judged = (label: string) => {
    const spec = specOf(label, 'radio', { optionLabels: YES_NO });
    return judgeClassification(spec, verdict(spec), vocab);
  };

  it('takes kin in any of their words', () => {
    for (const label of ['Is any member of your household employed by Acme?', 'Is your partner employed by Acme?',
      'Are you related by blood or marriage to anyone employed by Acme?', 'Is anyone in your immediate family employed here?',
      'Do you have a significant other who works here?', 'Are you related to anyone currently employed by Acme?',
      'Are you related to an employee of Acme?', 'Are you related to a current employee of Acme?',
      'Are you related to any member of our board of directors?',
      // 2026-12-12 (review, round 2): "related to" whatever person it names.
      'Are you related to a current Marrowgate Systems employee?', 'Are you related to any Acme Corp employees?',
      'Are you related to Acme employees?', 'Are you related to any Acme team members?',
      'Are you related to, or in a relationship with, any Acme employee?']) {
      expect(judged(label), label).toEqual({ kind: 'category', category: 'screening.relatives' });
    }
  });

  it('never takes words that only look like kin', () => {
    for (const label of ['Do you have experience working with children?', 'Have you worked for our parent company?',
      'Are any of our business partners known to you?', 'Do you have related experience?',
      'Do you have a degree in a related field?', 'Do you have related skills?',
      'Do you have experience related to the role?',
      // 2026-12-12 (review, round 2): what a subject relates to, or "related to" a thing.
      'Do you have experience related to software development?', 'Is your degree related to the position?']) {
      expect(judged(label), label).not.toEqual({ kind: 'category', category: 'screening.relatives' });
    }
  });
});

describe('a legal hand-off the person holds an answer to (review C3, E1)', () => {
  it('types their own yes or no into a text box or a paragraph box asked as one yes or no question', () => {
    const adult = specOf('Are you at least 18 years of age?', 'text');
    expect(fieldOf(planOf([adult]), adult).write?.value).toEqual({ kind: 'text', text: 'Yes' });
    expect(fieldOf(planOf([adult], { profile: withScreening({ over18: no }) }), adult).write?.value)
      .toEqual({ kind: 'text', text: 'No' });
    expect(askedOf(adult)).toEqual([]);
    const sponsorship = specOf('Will you now or in the future require sponsorship for employment visa status?',
      'textarea');
    expect(fieldOf(planOf([sponsorship]), sponsorship).write?.value).toEqual({ kind: 'text', text: 'No' });
    expect(fieldOf(planOf([sponsorship], { profile: withUs({ sponsorshipFuture: yes }) }), sponsorship).write?.value)
      .toEqual({ kind: 'text', text: 'Yes' });
    expect(askedOf(sponsorship, withUs({ sponsorshipFuture: yes }))).toEqual([]);
    const authorized = specOf('Are you legally authorized to work in the United States?', 'textarea');
    expect(fieldOf(planOf([authorized], { profile: withUs({ authorized: no }) }), authorized).write?.value)
      .toEqual({ kind: 'text', text: 'No' });
    expect(askedOf(authorized, withUs({ authorized: no }))).toEqual([]);
    const agreement = specOf('Are you currently subject to any non-competition, non-solicitation or confidentiality '
      + 'agreement?', 'textarea');
    const bound = planOf([agreement], { profile: withScreening({ restrictiveAgreement: no }) });
    expect(fieldOf(bound, agreement).write?.value).toEqual({ kind: 'text', text: 'No' });
    expect(fieldOf(bound, agreement).row).toMatchObject({ provenance: 'profile', status: 'verified' });
    // A clearance asked as yes or no in a text box (clearanceValue) passes the Guard as well (legal.yes-no-text).
    const clearance = specOf('Do you have an active security clearance?', 'text');
    const cleared = planOf([clearance], { profile: withScreening({ clearance: { kind: 'value',
      value: { level: 'secret', active: true } } }) });
    expect(fieldOf(cleared, clearance).write?.value).toEqual({ kind: 'text', text: 'Yes' });
    expect(fieldOf(cleared, clearance).row).toMatchObject({ provenance: 'profile', status: 'verified' });
  });

  it('leaves to them one whose words it cannot read their answer from, and never asks TailorIT’s AI', () => {
    const confirm = specOf('Please confirm you are legally authorized to work in the U.S.', 'text');
    expect(intendedOf(confirm)).toMatchObject({ action: 'needs-user', reason: 'low-confidence', intended: null });
    expect(askedOf(confirm)).toEqual([]);
    const help = specOf('Question 4', 'radio', { optionLabels: YES_NO,
      description: 'Are you legally authorized to work in the United States?' });
    expect(intendedOf(help)).toMatchObject({ action: 'needs-user', intended: null });
    expect(askedOf(help)).toEqual([]);
    // 2026-12-16 (the owner's export-control screenshot, docs/SPEC-AMENDMENTS.md §61): a citizen or resident of the
    // sanctioned places listed is answered from the citizenships listed (sanctioned-2026-12-16.test.ts).
    const nationality = specOf('Are you a citizen or permanent resident of any of the following countries: Cuba, Iran, '
      + 'North Korea, Syria?', 'radio', { optionLabels: YES_NO });
    const citizen = withScreening({ citizenships: { kind: 'value', value: ['US'] } });
    expect(intendedOf(nationality, citizen)).toMatchObject({ category: 'workAuth.sanctionedCountry',
      intended: { kind: 'boolean', value: false } });
    expect(askedOf(nationality, citizen)).toEqual([]);
  });

  // 2026-12-16 (§63): the person's, never TailorIT's AI's any more.
  it('leaves it to the person where they hold none', () => {
    const adult = specOf('Are you at least 18 years of age?', 'text');
    expect(askedOf(adult, withScreening({ over18: undefined }))).toEqual([]);
    const sponsorship = specOf('Will you now or in the future require sponsorship for employment visa status?',
      'textarea');
    expect(askedOf(sponsorship, noEntries())).toEqual([]);
    const help = specOf('Question 4', 'radio', { optionLabels: YES_NO,
      description: 'Are you legally authorized to work in the United States?' });
    expect(askedOf(help, noEntries())).toEqual([]);
    // 2026-12-16 (docs/SPEC-AMENDMENTS.md §61): a citizen or resident of sanctioned places never, now: the person's
    // where the profile lists no citizenship.
    const nationality = specOf('Are you a citizen or permanent resident of any of the following countries: Cuba, Iran, '
      + 'North Korea, Syria?', 'radio', { optionLabels: YES_NO });
    expect(askedOf(nationality)).toEqual([]);
  });

  it('leaves a follow-up that asks more than their yes or no as before', () => {
    // Its answer is no yes or no they hold (conditional.test.ts: asked with the question it follows).
    const months = specOf('If no, how many months is your current work authorization valid for?', 'text');
    expect(intendedOf(months)).toMatchObject({ action: 'needs-user', reason: 'legal-not-in-profile' });
  });
});

describe('a hand-off the person declined (review C4)', () => {
  it('chooses the decline option, or leaves it to them, never TailorIT’s AI', () => {
    const declined = { kind: 'decline' } as const;
    const joined = specOf('Are you authorized to work in the US without sponsorship?', 'radio', { optionLabels: YES_NO });
    const silent = withUs({ authorized: declined });
    expect(intendedOf(joined, silent)).toMatchObject({ intended: { kind: 'decline' },
      origin: { provenance: 'rule', ruleId: 'legal.decline' } });
    const out = planOf([joined], { profile: silent });
    expect(out.ask?.answers ?? []).toEqual([]);
    expect(fieldOf(out, joined)).toMatchObject({ write: undefined, row: { reason: 'decline-option-missing' } });
    const offered = specOf('Are you authorized to work in the US without sponsorship?', 'radio',
      { optionLabels: ['Yes', 'No', 'I prefer not to answer'] });
    expect(fieldOf(planOf([offered], { profile: silent }), offered).write?.value)
      .toMatchObject({ kind: 'option', cleanLabel: 'I prefer not to answer' });
    const under18 = specOf('Are you under 18?', 'radio', { optionLabels: YES_NO });
    const age = withScreening({ over18: declined });
    const minor = planOf([under18], { profile: age });
    expect(minor.ask?.answers ?? []).toEqual([]);
    expect(fieldOf(minor, under18)).toMatchObject({ write: undefined, row: { reason: 'decline-option-missing' } });
  });
});

describe('relatives at a company the question does not tell (review C5)', () => {
  it('takes this job’s own earlier answer', () => {
    const profile = withScreening({ relativesAt: { kind: 'value', value: ['Marrowgate Systems'] } });
    const spec = specOf('Do you have relatives employed by the company?', 'radio', { optionLabels: YES_NO });
    const before: SubmittedAnswer = { id: 'submitted-1', labelKey: normalizeLabel(spec.label),
      optionSetHash: spec.optionSetHash, kind: 'radio', answer: { kind: 'options', labels: ['No'] }, sameJob: true,
      submittedAt: 1 };
    const out = planOf([spec], { profile, submittedAnswers: [before] });
    expect(fieldOf(out, spec).write?.value).toMatchObject({ kind: 'option', cleanLabel: 'No' });
    expect(fieldOf(out, spec).row).toMatchObject({ provenance: 'submitted-before' });
    // Another job's is no answer to it.
    const other = planOf([spec], { profile, submittedAnswers: [{ ...before, sameJob: false }] });
    expect(fieldOf(other, spec)).toMatchObject({ write: undefined, row: { reason: 'low-confidence' } });
  });
});

describe('a paragraph box answered in one round (review E2)', () => {
  const answered = (spec: FieldSpec, text: string): PlanAi => ({ verdicts: new Map(),
    classifications: new Map([[spec.key as string, { key: spec.key as FieldKey,
      category: 'free_text_question' as never, why: 'ok' } satisfies ClassifyVerdict]]),
    answers: new Map([[spec.key as string, { key: spec.key as FieldKey, kind: 'text', text, basis: 'resume',
      taskId: 'task-3', oneRound: 'standard' } satisfies AnswerVerdict]]) });
  const ENJOYED = 'Shipping the offline mode with a small team.';

  it('is never drafted as well', () => {
    const spec = specOf('What did you enjoy most about your last role?', 'textarea', { constraints: { maxLength: 60 } });
    const out = planOf([spec], { ai: answered(spec, ENJOYED) });
    expect(out.ask?.drafts ?? []).toEqual([]);
    expect(fieldOf(out, spec).write?.value).toEqual({ kind: 'text', text: ENJOYED });
    // One that does not fit the box, or says nothing, is drafted, as before.
    for (const text of ['Shipping the offline mode with a small team, and teaching two juniors to review code.', ' ']) {
      const drafted = planOf([spec], { ai: answered(spec, text) });
      expect((drafted.ask?.drafts ?? []).map((item) => item.key), text).toEqual([spec.key]);
    }
  });

  // 2026-12-16 (the owner: "profile info like each role on work experience, employment details on each role, reason
  // for leaving, ... inputs should be filled from profile info(not AI). If these value is empty, you should leave them
  // for the user(don't make it)"): in a job's own block (the E2 review's case) it is the entry's, so the person's.
  it("is neither written nor drafted in a job's own block", () => {
    const spec = specOf('What did you enjoy most about this role?', 'textarea', { section: { id: 'experience', block: 0 },
      constraints: { maxLength: 60 } });
    for (const text of [ENJOYED, 'Shipping the offline mode with a small team, and teaching two juniors to review code.']) {
      const out = planOf([spec], { ai: answered(spec, text) });
      expect(fieldOf(out, spec).write, text).toBeUndefined();
      expect(out.ask?.drafts ?? [], text).toEqual([]);
      expect(out.ask?.answers ?? [], text).toEqual([]);
    }
  });
});

// ── 2026-12-12 (review, round 2) ─────────────────────────────────────────────────────────────────────────────────────

/** A person authorized now whose sponsorship need comes later (OPT): no sponsorship now, sponsorship later. */
const opt = () => withUs({ sponsorshipNow: no, sponsorshipFuture: yes });
/** The golden profile on a US work visa. */
const workVisa = () => withUs({ status: { kind: 'value', value: 'work-visa' } });
/** A UK citizen, authorized there. */
const ukCitizen = (): Profile => ({ ...goldenProfile(), workAuthorization: [{ country: 'GB', authorized: yes,
  status: { kind: 'value', value: 'citizen' } }] });
const radio = (label: string) => specOf(label, 'radio', { optionLabels: YES_NO });

/** The field is left to the person: no write, no answer, and no item for TailorIT's AI. */
function leftToThem(spec: FieldSpec, profile: Profile = goldenProfile()): void {
  expect(intendedOf(spec, profile), spec.label).toMatchObject({ action: 'needs-user', reason: 'low-confidence',
    intended: null, origin: null });
  const out = planOf([spec], { profile });
  expect(fieldOf(out, spec).write, spec.label).toBeUndefined();
  expect(out.ask?.answers ?? [], spec.label).toEqual([]);
}

describe('a hand-off whose label reads more after its question (review, round 2)', () => {
  it('leaves to the person a time, an age line, a permit or the past read only in the rest of the label', () => {
    for (const label of ['Are you authorized to work in the US without sponsorship? (at this time)',
      'Are you authorized to work in the US without sponsorship? We mean currently.',
      'Are you authorized to work in the US without sponsorship? Answer for today.']) {
      leftToThem(radio(label), opt());
    }
    // 2026-12-16 (the owner): another age line for named places is answered by the line asked
    // (age-line-2026-12-16.test.ts); another condition is not.
    leftToThem(radio('Are you under 18? (or under 21 in order to serve alcohol)'));
    leftToThem(radio('Do you hold a valid work permit for the US? (Answer No if you require a work permit.)'),
      workVisa());
    leftToThem(radio('Are you currently located in the US, and will you require sponsorship? We have sponsored many '
      + 'people before.'));
  });

  it('still answers one whose question holds its time', () => {
    for (const label of ['Are you authorized to work in the US without sponsorship?',
      'Are you authorized to work in the US without sponsorship? (now or in the future)']) {
      expect(intendedOf(radio(label), opt()), label).toMatchObject({ intended: { kind: 'boolean', value: false },
        origin: { transform: 'legal.authorized-without-sponsorship' } });
    }
    expect(intendedOf(radio('Are you under 18?')).intended).toEqual({ kind: 'boolean', value: false });
  });
});

describe('a follow-up that asks a yes or no (review, round 2)', () => {
  const above = radio('Are you legally authorized to work in the United States?');
  const followUps: ReadonlyArray<readonly [string, 'text' | 'radio', Profile]> = [
    ['If yes, please confirm that you will not require sponsorship now or in the future', 'text', goldenProfile()],
    ['If yes, please confirm that you will not require sponsorship now or in the future', 'radio', goldenProfile()],
    ['If yes, please indicate whether you are able to work without sponsorship', 'radio',
      withUs({ sponsorshipFuture: yes })],
    ['If yes, please confirm you are at least 18 years of age', 'text', goldenProfile()],
  ];

  it('is the person’s where they hold its answer, never TailorIT’s AI’s', () => {
    for (const [label, kind, profile] of followUps) {
      const follow = specOf(label, kind, kind === 'radio' ? { optionLabels: YES_NO, ordinal: 1 } : { ordinal: 1 });
      const out = planOf([above, follow], { profile });
      expect(fieldOf(out, above).write?.value, label).toMatchObject({ kind: 'option', cleanLabel: 'Yes' });
      expect(fieldOf(out, follow), label).toMatchObject({ write: undefined, row: { reason: 'low-confidence' } });
      expect(out.ask?.answers ?? [], label).toEqual([]);
    }
  });

  // 2026-12-16 (docs/SPEC-AMENDMENTS.md §63): the person's now, never TailorIT's AI's.
  it('leaves one that asks more than a yes or no to the person', () => {
    const sponsorship = radio('Will you now or in the future require sponsorship for employment visa status?');
    const months = specOf('If no, how many months is your current work authorization valid for?', 'text',
      { ordinal: 1 });
    expect((planOf([sponsorship, months]).ask?.answers ?? []).map((item) => item.key)).toEqual([]);
  });
});

describe('work authorization asked beyond whether it is held (review, round 2)', () => {
  it('never takes the authorized answer, in a list, a text box or a paragraph box', () => {
    for (const label of ['Have you ever been denied work authorization in the US?',
      'Does your current US work authorization expire within the next 12 months?',
      'Has your US work authorization ever been revoked?', 'Is your US work authorization tied to your current employer?',
      'Is your US work authorization valid for at least 12 months?']) {
      for (const spec of [radio(label), specOf(label, 'text'), specOf(label, 'textarea')]) {
        const at = `${label} (${spec.kind})`;
        expect(intendedOf(spec), at).toMatchObject({ reason: 'legal-not-in-profile', intended: null });
        const out = planOf([spec]);
        expect(fieldOf(out, spec).write, at).toBeUndefined();
        // The profile holds no answer to it: the person's (§63; TailorIT's AI's guess under the `all` scope before).
        expect((out.ask?.answers ?? []).map((item) => item.key), at).toEqual([]);
      }
    }
    // A hand-off asked so too.
    for (const [label, profile] of [['Have you ever been denied authorization to work in the US without sponsorship?',
      goldenProfile()], ['Does your current work permit expire within 12 months?', workVisa()]] as const) {
      expect(intendedOf(radio(label), profile), label).toMatchObject({ reason: 'legal-not-in-profile', intended: null });
    }
  });

  it('still answers one asked without restriction, or with a statement after it', () => {
    for (const label of ['Are you legally authorized to work in the US without restriction?',
      'Are you authorized to work in the US without any restrictions or conditions?',
      'Are you legally authorized to work in the US? Offers are conditional on verification.']) {
      expect(fieldOf(planOf([radio(label)]), radio(label)).write?.value, label)
        .toMatchObject({ kind: 'option', cleanLabel: 'Yes' });
      expect(fieldOf(planOf([specOf(label, 'text')]), specOf(label, 'text')).write?.value, label)
        .toEqual({ kind: 'text', text: 'Yes' });
    }
  });
});

describe('a question whether the person knows or accepts a statement (review, round 2)', () => {
  it('is the person’s where they hold the answer it names', () => {
    leftToThem(radio('Do you acknowledge that this position requires authorization to work in the US without '
      + 'sponsorship?'), withUs({ sponsorshipNow: yes, sponsorshipFuture: yes }));
    leftToThem(radio('Do you understand that you must have a work permit to be employed in the US?'),
      withUs({ authorized: no }));
    leftToThem(radio('Do you understand that you must be legally authorized to work in the US?'),
      withUs({ authorized: no }));
  });

  it('still answers one that asserts their own fact', () => {
    for (const label of ['Do you certify that you are legally authorized to work in the US without sponsorship?',
      'Do you certify that you are legally authorized to work in the US?',
      'Are you legally able to accept employment in the US without sponsorship?']) {
      expect(intendedOf(radio(label)).intended, label).toEqual({ kind: 'boolean', value: true });
    }
  });
});

describe('a permit question joined to a right to work (review, round 2)', () => {
  it('is the person’s', () => {
    leftToThem(radio('Do you have the right to work in the UK or require a work permit?'), ukCitizen());
    leftToThem(radio('Do you have the right to work in the UK, or will a work permit be required?'), ukCitizen());
    // A second clause joined by "or" and a verb of its own: one who needs a permit is no No to holding one.
    leftToThem(radio('Do you hold a work permit for the US or need one?'), withUs({ authorized: no }));
  });

  it('still answers a permit or a sponsorship asked alone, or at both times', () => {
    expect(intendedOf(radio('Do you need a work permit to work in the UK?'), ukCitizen()))
      .toMatchObject({ intended: { kind: 'boolean', value: false }, origin: { transform: 'legal.work-permit' } });
    const both = radio('Will you now or in the future require sponsorship?');
    expect(fieldOf(planOf([both]), both).write?.value).toMatchObject({ kind: 'option', cleanLabel: 'No' });
  });
});

describe('an age line after a permit preamble (review, round 2)', () => {
  it('is the age line’s, never a permit’s, and never TailorIT’s AI’s where the over-18 answer is held', () => {
    const spec = radio('Applicants under 18 must have a work permit. Are you under 18?');
    for (const profile of [noEntries(), goldenProfile(), workVisa()]) {
      expect(intendedOf(spec, profile)).toMatchObject({ rule: 'label.age', category: 'screening.over18' });
      // The preamble is still no part of the answer (review C1): theirs.
      leftToThem(spec, profile);
    }
    expect(intendedOf(radio('Do you need a work permit to work in the US?'),
      withUs({ status: { kind: 'value', value: 'citizen' } }))).toMatchObject({ rule: 'label.work-permit',
      intended: { kind: 'boolean', value: false } });
  });
});

describe('a question led by a heading, a number or a marker, or asked without a verb (review, round 2)', () => {
  it('is answered as its question', () => {
    for (const label of ['Authorized to work in the US without sponsorship?',
      'Work Authorization: Are you authorized to work in the US without sponsorship?',
      '1. Are you authorized to work in the US without sponsorship?', 'Q1 Are you authorized to work in the US without '
      + 'sponsorship?', 'Question 4: Are you authorized to work in the US without sponsorship?']) {
      expect(intendedOf(radio(label)), label).toMatchObject({ intended: { kind: 'boolean', value: true },
        origin: { transform: 'legal.authorized-without-sponsorship' } });
    }
    expect(intendedOf(radio('Under 18?'))).toMatchObject({ intended: { kind: 'boolean', value: false },
      origin: { transform: 'legal.age-line' } });
    const typed = specOf('1. Are you at least 18 years of age?', 'text');
    expect(fieldOf(planOf([typed]), typed).write?.value).toEqual({ kind: 'text', text: 'Yes' });
  });

  it('still refuses a preamble that states something', () => {
    leftToThem(radio('Note: Candidates must be authorized. Are you authorized to work in the US without sponsorship?'));
    leftToThem(radio('Sponsorship is not available: are you authorized to work in the US without sponsorship?'));
  });
});

describe('a yes or no in a box of text that asks for more (review, round 2)', () => {
  it('types the answer and flags it, so the person adds what it asks', () => {
    const explain = specOf('Will you now or in the future require sponsorship to work in the US? Please explain.',
      'textarea');
    const out = planOf([explain], { profile: opt() });
    expect(fieldOf(out, explain).write?.value).toEqual({ kind: 'text', text: 'Yes' });
    expect(fieldOf(out, explain).row).toMatchObject({ provenance: 'profile', status: 'flagged',
      reason: 'filled-low-confidence' });
    const box = specOf('Are you legally authorized to work in the US? Please explain.', 'text');
    expect(fieldOf(planOf([box]), box)).toMatchObject({ write: { value: { kind: 'text', text: 'Yes' } },
      row: { status: 'flagged', reason: 'filled-low-confidence' } });
    // Asked as a yes or no alone, it is verified, as before.
    const plain = specOf('Are you legally authorized to work in the US?', 'textarea');
    expect(fieldOf(planOf([plain]), plain)).toMatchObject({ write: { value: { kind: 'text', text: 'Yes' } },
      row: { status: 'verified' } });
  });
});

// ── 2026-12-12 (review, round 3) ─────────────────────────────────────────────────────────────────────────────────────

/** The golden profile needing sponsorship now and later. */
const needsSponsorship = () => withUs({ sponsorshipNow: yes, sponsorshipFuture: yes });
/** The golden profile, not authorized in the US. */
const notAuthorized = () => withUs({ authorized: no });
/** The golden profile, a US citizen. */
const usCitizen = () => withUs({ status: { kind: 'value', value: 'citizen' } });
/** The golden profile, under 18. */
const minor = () => withScreening({ over18: no });
/** A work visa holder in Canada who needs no sponsorship there. */
const caVisa = (): Profile => ({ ...goldenProfile(), workAuthorization: [{ country: 'CA', authorized: yes,
  sponsorshipNow: no, sponsorshipFuture: no, status: { kind: 'value', value: 'work-visa' } }] });
/** A person authorized in the UK who needs no sponsorship there. */
const ukSettled = (): Profile => ({ ...goldenProfile(), workAuthorization: [{ country: 'GB', authorized: yes,
  sponsorshipNow: no, sponsorshipFuture: no }] });
/** What the plan writes into the field. */
const writtenOf = (spec: FieldSpec, profile: Profile = goldenProfile()) =>
  fieldOf(planOf([spec], { profile }), spec).write?.value;
/** An option the plan chooses, by its clean label. */
const chosen = (cleanLabel: string) => ({ kind: 'option', cleanLabel });

describe('work authorization read in its question sentence (review, round 3)', () => {
  it('writes the held answer again where a preamble or a parenthetical names a condition or a limit', () => {
    for (const label of ['As a condition of employment, you will be required to provide proof of your identity and '
      + 'eligibility to work in the United States. Are you legally eligible to work in the United States?',
    'All offers of employment are conditional upon verification of your eligibility to work. Are you legally '
      + 'authorized to work in the United States?',
    'Employment is conditional on passing a background check. Are you legally authorized to work in the US?',
    'Please read: offers are conditional. Are you legally authorized to work in the U.S.?',
    'Are you legally authorized to work in the United States (including, but not limited to, as a citizen, permanent '
      + 'resident, or visa holder)?']) {
      expect(writtenOf(radio(label)), label).toMatchObject(chosen('Yes'));
      expect(writtenOf(radio(label), workVisa()), label).toMatchObject(chosen('Yes'));
      expect(writtenOf(radio(label), notAuthorized()), label).toMatchObject(chosen('No'));
      expect(askedOf(radio(label)), label).toEqual([]);
    }
  });

  it('answers the right held without restriction only where the entry states it, and leaves a visa’s to the person',
    () => {
      for (const label of ['Are you legally authorized to work in the United States without visa restrictions?',
        'Are you legally authorized to work in the United States without any type of restriction?',
        'Are you legally authorized to work in the US for any employer (i.e., not limited to a specific employer)?',
        'Are you legally authorized to work in the US without sponsorship or other restrictions?',
        'Are you authorized to work in the US without the need for visa sponsorship or other employment restrictions?']) {
        expect(writtenOf(radio(label)), label).toMatchObject(chosen('Yes'));
        expect(writtenOf(radio(label), usCitizen()), label).toMatchObject(chosen('Yes'));
        expect(writtenOf(radio(label), notAuthorized()), label).toMatchObject(chosen('No'));
        // An H-1B is tied to its employer: the profile does not say the right is unrestricted.
        leftToThem(radio(label), workVisa());
      }
      const box = specOf('Are you legally authorized to work in the United States without employment restrictions?',
        'text');
      expect(writtenOf(box)).toEqual({ kind: 'text', text: 'Yes' });
      leftToThem(box, workVisa());
      expect(writtenOf(radio('Do you have the right to work in the UK without any visa restrictions?'), ukCitizen()))
        .toMatchObject(chosen('Yes'));
      // Offered as two sentences, the right's is no visa holder's either.
      const pair = specOf('Do you have the right to work in the US without restrictions?', 'radio',
        { optionLabels: ['I have the right to work', 'I require visa/sponsorship'] });
      expect(writtenOf(pair)).toMatchObject(chosen('I have the right to work'));
      expect(writtenOf(pair, usCitizen())).toMatchObject(chosen('I have the right to work'));
      expect(writtenOf(pair, withUs({ authorized: no, sponsorshipNow: yes, sponsorshipFuture: yes })))
        .toMatchObject(chosen('I require visa/sponsorship'));
      leftToThem(pair, workVisa());
    });

  it('keeps a basis set’s own option where its label names a restriction or a condition', () => {
    const options = ['I have the right to work in the US on a permanent basis',
      'I have or will obtain a work permit not requiring sponsorship from Acme',
      'I will require sponsorship or other immigration support to obtain the right to work in the US'];
    for (const label of ['Is your right to work in the US permanent, or limited to a work permit or sponsorship?',
      'Which of the following best describes your right to work in the US, including any restrictions?']) {
      const spec = specOf(label, 'radio', { optionLabels: options });
      expect(writtenOf(spec, usCitizen()), label).toMatchObject(chosen(options[0]!));
      expect(writtenOf(spec, workVisa()), label).toMatchObject(chosen(options[1]!));
      expect(writtenOf(spec, needsSponsorship()), label).toMatchObject(chosen(options[2]!));
    }
  });

  it('leaves how long the right lasts to the person where they hold an answer for the country', () => {
    for (const label of ['Is your US work authorization temporary?', 'Do you have permanent work authorization in the US?',
      'Is your US work authorization contingent on your current employer?']) {
      leftToThem(radio(label));
      leftToThem(specOf(label, 'text'));
      // The profile holds nothing for the country: the person's (§63; TailorIT's AI's guess under `all` before).
      expect(intendedOf(radio(label), noEntries()), label).toMatchObject({ reason: 'legal-not-in-profile' });
      expect(askedOf(radio(label), noEntries()), label).toEqual([]);
    }
    leftToThem(radio('Is your authorization to work in the US without sponsorship temporary?'));
    leftToThem(radio('Are you authorized to work in the US permanently and without sponsorship?'));
  });

  it('still never takes the authorized answer to a restriction it asks about', () => {
    for (const label of ['Do you have any restrictions on your US work authorization?',
      'Is your US work authorization subject to any conditions?']) {
      expect(intendedOf(radio(label)), label).toMatchObject({ reason: 'legal-not-in-profile', intended: null });
      expect(writtenOf(radio(label)), label).toBeUndefined();
    }
  });
});

describe('a question whether the person knows a statement, wherever it asks so (review, round 3)', () => {
  it('is the person’s where they hold the answer it names', () => {
    for (const label of ['Do you confirm that you have read and understand that this position requires authorization '
      + 'to work in the US without sponsorship?', 'Can you confirm that you have read and understood that this role '
      + 'requires authorization to work in the US without sponsorship?', 'Do you certify that you have read and '
      + 'understand the requirement that applicants be authorized to work in the US without sponsorship?',
    'Can you please confirm that you understand this role requires authorization to work in the US without '
      + 'sponsorship?']) {
      leftToThem(radio(label), needsSponsorship());
      leftToThem(radio(label));
    }
    leftToThem(radio('Do you confirm that you have read and understand that you must have a work permit to be '
      + 'employed in the US?'), notAuthorized());
    leftToThem(radio('Do you confirm that you have read and understand that you must be legally authorized to work in '
      + 'the US?'), notAuthorized());
  });

  it('still answers an employment the person may accept', () => {
    for (const label of ['Would you be able to accept full-time employment in the US without requiring sponsorship?',
      'Are you legally eligible to accept US employment without sponsorship?',
      'Can you accept paid employment in the US without sponsorship?']) {
      expect(writtenOf(radio(label)), label).toMatchObject(chosen('Yes'));
      expect(writtenOf(radio(label), needsSponsorship()), label).toMatchObject(chosen('No'));
    }
  });
});

describe('a question that joins another requirement by “and” (review, round 3)', () => {
  it('is the person’s where they hold an answer it reads', () => {
    const notWilling = (): Profile => ({ ...goldenProfile(), preferences: { ...goldenProfile().preferences,
      relocation: no } });
    for (const label of ['Are you authorized to work in the US without sponsorship and willing to relocate to Austin, '
      + 'TX?', 'Are you legally authorized to work in the United States without sponsorship and able to work in our '
      + 'Boston office 3 days a week?']) {
      leftToThem(radio(label));
      leftToThem(radio(label), notWilling());
    }
    for (const label of ['Are you 18 years of age or older and authorized to work in the US without sponsorship?',
      'Are you at least 18 and legally authorized to work in the United States without sponsorship?',
      'Over 18 and authorized to work in the US without sponsorship?']) {
      leftToThem(radio(label), minor());
      leftToThem(radio(label));
    }
    // 2026-12-12 (review, round 4): a plain question whose parts the person's answers read is answered from them
    // (policy.ts joinedValue): a minor's No, and a Yes where each part is Yes.
    const plain = radio('Are you at least 18 years old and legally authorized to work in the US?');
    expect(writtenOf(plain, minor())).toMatchObject(chosen('No'));
    expect(writtenOf(plain)).toMatchObject(chosen('Yes'));
    leftToThem(specOf('Are you legally authorized to work in the US and willing to relocate?', 'textarea'));
    leftToThem(radio('Are you over 18 and willing to submit to a background check?'));
    leftToThem(radio('Do you hold a valid work permit for the US and a driver licence?'), workVisa());
    leftToThem(radio('Are you under 18 and enrolled in high school?'), minor());
  });

  it('still answers the joined sponsorship clause, both times, a name or the one right', () => {
    for (const label of ['Are you legally authorized to work in the United States and do not require sponsorship?',
      'Are you legally authorized to work in the United States and will not require sponsorship now or in the future?',
      'Are you authorized to work in the US now and in the future without sponsorship?',
      'Are you authorized and eligible to work in the US without sponsorship?',
      'Are you authorized to work in the US without sponsorship (e.g., H-1B and TN)?']) {
      expect(writtenOf(radio(label)), label).toMatchObject(chosen('Yes'));
      expect(writtenOf(radio(label), needsSponsorship()), label).toMatchObject(chosen('No'));
    }
    expect(writtenOf(radio('Do you have the right to live and work in the UK without sponsorship?'), ukSettled()))
      .toMatchObject(chosen('Yes'));
    expect(writtenOf(radio('Are you 18 years and older?'))).toMatchObject(chosen('Yes'));
    // 21 joined so, for an adult, is no answer the profile holds: as before.
    const over21 = radio('Are you 21 years of age or older and able to lift 50 pounds?');
    expect(intendedOf(over21)).toMatchObject({ reason: 'legal-not-in-profile' });
    leftToThem(over21, minor());
  });
});

describe('a permit of a kind (review, round 3)', () => {
  it('is the person’s', () => {
    for (const label of ['Do you hold an open work permit for Canada?', 'Do you hold an employer-specific work permit?',
      'Do you hold a post-graduation work permit?', 'Do you hold a spousal open work permit?']) {
      leftToThem(radio(label), caVisa());
    }
    for (const label of ['Do you have an unrestricted work permit for the US?',
      'Do you hold a valid US work permit that allows you to work for any employer?']) {
      leftToThem(radio(label), workVisa());
      leftToThem(radio(label), notAuthorized());
    }
  });

  it('still answers a plain work permit', () => {
    expect(writtenOf(radio('Do you hold a valid work permit for Canada?'), caVisa())).toMatchObject(chosen('Yes'));
    const ead = radio('Do you hold a US work permit, including but not limited to an EAD?');
    expect(writtenOf(ead, workVisa())).toMatchObject(chosen('Yes'));
    expect(writtenOf(ead, notAuthorized())).toMatchObject(chosen('No'));
  });
});

describe('help text read with a hand-off’s question (review, round 3)', () => {
  const joined = (description: string) => specOf('Are you authorized to work in the US without sponsorship?', 'radio',
    { optionLabels: YES_NO, description });

  it('leaves to the person a time, an age line or a permit its help text reads another way', () => {
    for (const description of ['Answer for your status at this time.', '(currently)', 'e.g. currently on OPT',
      'We mean today, not in the future.']) {
      leftToThem(joined(description), opt());
    }
    // 2026-12-16 (the owner): but for another age line for named places (age-line-2026-12-16.test.ts).
    leftToThem(specOf('Are you under 18?', 'radio', { optionLabels: YES_NO,
      description: '(or under 21 to serve alcohol)' }));
    leftToThem(specOf('Do you hold a valid work permit for the US?', 'radio', { optionLabels: YES_NO,
      description: 'Answer No if you require a work permit.' }), workVisa());
  });

  it('never reads a company’s own statement', () => {
    for (const description of ['We do not sponsor visas at this time.',
      'Acme is unable to offer sponsorship now or in the future.', 'Applicants must be authorized to work in the US.']) {
      expect(intendedOf(joined(description), opt()), description).toMatchObject({
        intended: { kind: 'boolean', value: false }, origin: { transform: 'legal.authorized-without-sponsorship' } });
      expect(writtenOf(joined(description)), description).toMatchObject(chosen('Yes'));
    }
  });
});

describe('a follow-up that asks whether (review, round 3)', () => {
  it('is the person’s where they hold its answer, never TailorIT’s AI’s', () => {
    const above = radio('Are you legally authorized to work in the United States?');
    for (const label of ['If yes, please tell us whether you will require sponsorship now or in the future',
      'If yes, please specify whether you will require sponsorship now or in the future',
      'If yes, please share whether you will require sponsorship now or in the future',
      'If yes, tell us if you are at least 18 years of age']) {
      const follow = specOf(label, 'text', { ordinal: 1 });
      const out = planOf([above, follow]);
      expect(fieldOf(out, above).write?.value, label).toMatchObject(chosen('Yes'));
      expect(fieldOf(out, follow), label).toMatchObject({ write: undefined, row: { reason: 'low-confidence' } });
      expect(out.ask?.answers ?? [], label).toEqual([]);
    }
  });
});

describe('an age line before a permit statement (review, round 3)', () => {
  it('is the age line’s, answered from the over-18 answer, never TailorIT’s AI’s', () => {
    for (const label of ['Are you under 18? Applicants under 18 must have a work permit.',
      'Are you under the age of 18? Minors must provide a valid work permit before starting.']) {
      for (const profile of [noEntries(), goldenProfile(), workVisa()]) {
        expect(intendedOf(radio(label), profile), label).toMatchObject({ rule: 'label.age',
          category: 'screening.over18', intended: { kind: 'boolean', value: false } });
        expect(askedOf(radio(label), profile), label).toEqual([]);
      }
      expect(writtenOf(radio(label), minor()), label).toMatchObject(chosen('Yes'));
    }
  });
});

describe('a relatives category TailorIT names, “related to” a person (review, round 3)', () => {
  const verdict = (spec: FieldSpec): ClassifyVerdict => ({ key: spec.key as FieldKey,
    category: 'relatives_employed' as never, why: 'ok' });
  const judged = (label: string) => {
    const spec = specOf(label, 'radio', { optionLabels: YES_NO });
    return judgeClassification(spec, verdict(spec), vocab);
  };
  const relatives = { kind: 'category', category: 'screening.relatives' };

  it('takes a person related to the applicant in any of their words', () => {
    for (const label of ['Are you related to any Acme field employees?', 'Are you related to any work colleague at Acme?',
      'Are you related to any Acme field staff or office staff?', 'Are you related to anyone who works here?',
      'Are you related to the hiring manager?', 'Are you related to any of our co-workers?',
      'Are you related to any Acme personnel?', 'Is there anyone at Acme to whom you are related?',
      'Are you related to the CEO or any executive of Acme?', 'Are you related to anyone on our team?']) {
      expect(judged(label), label).toEqual(relatives);
    }
  });

  it('never takes what a thing is related to', () => {
    for (const label of ['Do you have any conflicts of interest related to your current employer?',
      'Have you been convicted of an offense related to theft or fraud?',
      'Do you have any outside employment related to our business?', 'Do you have experience related to the role?',
      'Do you have any financial interests related to Acme or its competitors?',
      'Have you ever filed a claim related to a workplace injury?',
      'Do you have any conflicts of interest related to Acme board members?',
      'Have you been convicted of an offense related to theft that you committed against an employer?',
      'Are you related to the field of finance?', 'Are you related to the position in any way?']) {
      expect(judged(label), label).not.toEqual(relatives);
    }
  });

  it('never writes the profile’s relatives answer into a conflict of interest', () => {
    const spec = radio('Do you have any conflicts of interest related to your current employer?');
    const ai: PlanAi = { verdicts: new Map(), classifications: new Map([[spec.key as string, verdict(spec)]]),
      answers: new Map() };
    const out = planOf([spec], { profile: withScreening({ relativesAt: { kind: 'value', value: [] } }), ai });
    expect(fieldOf(out, spec).write).toBeUndefined();
    const kin = radio('Are you related to any Acme field employees?');
    const kinAi: PlanAi = { ...ai, classifications: new Map([[kin.key as string, verdict(kin)]]) };
    expect(fieldOf(planOf([kin], { profile: withScreening({ relativesAt: { kind: 'value', value: [] } }),
      ai: kinAi }), kin).write?.value).toMatchObject(chosen('No'));
  });
});

describe('a yes or no in a box of text whose help text asks for more (review, round 3)', () => {
  it('types the answer and flags it', () => {
    for (const description of ['If yes, please explain.', 'Please provide details.']) {
      const sponsorship = specOf('Will you now or in the future require sponsorship to work in the US?', 'textarea',
        { description });
      expect(fieldOf(planOf([sponsorship], { profile: opt() }), sponsorship), description).toMatchObject({
        write: { value: { kind: 'text', text: 'Yes' } }, row: { status: 'flagged', reason: 'filled-low-confidence' } });
      const authorized = specOf('Are you legally authorized to work in the US?', 'textarea', { description });
      expect(fieldOf(planOf([authorized]), authorized), description).toMatchObject({
        write: { value: { kind: 'text', text: 'Yes' } }, row: { status: 'flagged', reason: 'filled-low-confidence' } });
    }
    const plain = specOf('Are you legally authorized to work in the US?', 'textarea', { description: 'Answer Yes or No.' });
    expect(fieldOf(planOf([plain]), plain)).toMatchObject({ write: { value: { kind: 'text', text: 'Yes' } },
      row: { status: 'verified' } });
  });
});

describe('a yes or no list with a decline beside (review, round 3)', () => {
  it('chooses the Yes or the No for a settled answer, and the decline for a declined one', () => {
    for (const decline of ['Prefer not to say', 'I prefer not to answer', 'Decline to answer']) {
      const options = ['Yes', 'No', decline];
      const joined = specOf('Are you authorized to work in the US without sponsorship?', 'radio', { optionLabels: options });
      expect(fieldOf(planOf([joined]), joined), decline).toMatchObject({ write: { value: chosen('Yes') },
        row: { status: 'verified' } });
      expect(writtenOf(joined, needsSponsorship()), decline).toMatchObject(chosen('No'));
      expect(writtenOf(joined, withUs({ authorized: { kind: 'decline' } })), decline).toMatchObject(chosen(decline));
      const listed = specOf('Are you authorized to work in the US without sponsorship?', 'select',
        { optionLabels: ['Select...', ...options] });
      expect(writtenOf(listed), decline).toMatchObject(chosen('Yes'));
      const under18 = specOf('Are you under 18?', 'radio', { optionLabels: options });
      expect(writtenOf(under18), decline).toMatchObject(chosen('No'));
      expect(writtenOf(under18, minor()), decline).toMatchObject(chosen('Yes'));
    }
  });

  it('still leaves to the person a list with another answer beside the Yes and the No', () => {
    const unsure = specOf('Are you authorized to work in the US without sponsorship?', 'radio',
      { optionLabels: ['Yes', 'No', 'Not sure'] });
    expect(intendedOf(unsure)).toMatchObject({ action: 'needs-user', reason: 'format-unsupported' });
    expect(writtenOf(unsure)).toBeUndefined();
  });
});

// ── 2026-12-12 (review, round 4) ─────────────────────────────────────────────────────────────────────────────────────

/** A Canadian citizen, authorized there. */
const caCitizen = (): Profile => ({ ...withScreening({ citizenships: { kind: 'value', value: ['CA'] } }),
  workAuthorization: [{ country: 'CA', authorized: yes, sponsorshipNow: no, sponsorshipFuture: no,
    status: { kind: 'value', value: 'citizen' } }] });
/** A work visa holder in the UK who needs no sponsorship there. */
const ukVisa = (): Profile => ({ ...goldenProfile(), workAuthorization: [{ country: 'GB', authorized: yes,
  sponsorshipNow: no, sponsorshipFuture: no, status: { kind: 'value', value: 'work-visa' } }] });
/** An Australian citizen, authorized there. */
const auCitizen = (): Profile => ({ ...goldenProfile(), workAuthorization: [{ country: 'AU', authorized: yes,
  sponsorshipNow: no, sponsorshipFuture: no, status: { kind: 'value', value: 'citizen' } }] });
/** A question with its help text. */
const helped = (label: string, description: string) => specOf(label, 'radio', { optionLabels: YES_NO, description });

describe('a hand-off settled only in a wording a template reads whole (review, round 4)', () => {
  it('answers each template’s wording from the person’s answers', () => {
    for (const label of ['Will you now and in the future be able to work in the US without sponsorship?',
      'Are you authorized to work in the US and not in need of sponsorship?',
      'Can you accept a job offer in the US without sponsorship?',
      'Are you able to accept a position in the US without requiring sponsorship?',
      'Are you legally authorized to work in the United States without employer sponsorship, now or in the future?',
      'Are you authorized to work in the US without sponsorship (e.g., H-1B, TN)?']) {
      expect(writtenOf(radio(label)), label).toMatchObject(chosen('Yes'));
      expect(writtenOf(radio(label), needsSponsorship()), label).toMatchObject(chosen('No'));
      expect(writtenOf(radio(label), opt()), label).toMatchObject(chosen('No'));
    }
    expect(writtenOf(radio('Are you legally entitled to live and work in Australia without sponsorship?'), auCitizen()))
      .toMatchObject(chosen('Yes'));
    expect(writtenOf(radio('Do you have the right to work and live in the UK without sponsorship?'), ukSettled()))
      .toMatchObject(chosen('Yes'));
    expect(writtenOf(radio('Do you have a work permit valid for the UK?'), ukVisa())).toMatchObject(chosen('Yes'));
    // Help text that is a harmless aside itself reads as that aside does.
    const both = helped('Are you authorized to work in the US without sponsorship?', '(now or in the future)');
    expect(writtenOf(both)).toMatchObject(chosen('Yes'));
    expect(writtenOf(both, opt())).toMatchObject(chosen('No'));
  });

  it('ticks a lone box whose statement is the person’s own answer, and only then (a round-1 loss)', () => {
    for (const label of ['I am legally authorized to work in the United States and do not require sponsorship now or in '
      + 'the future', 'I am authorized to work in the US, I do not require sponsorship.']) {
      const statement = specOf(label, 'checkbox');
      expect(intendedOf(statement), label).toMatchObject({ intended: { kind: 'boolean', value: true },
        origin: { transform: 'legal.authorized-without-sponsorship' } });
      expect(writtenOf(statement), label).toEqual({ kind: 'check' });
      expect(intendedOf(statement, needsSponsorship()).intended, label).toEqual({ kind: 'boolean', value: false });
      expect(writtenOf(statement, needsSponsorship()), label).toBeUndefined();
    }
  });

  it('leaves any other wording to the person, never TailorIT’s AI where they hold an answer it reads', () => {
    for (const label of ['Note: Candidates must be authorized. Are you authorized to work in the US without sponsorship?',
      'Are you authorized to work in the US without sponsorship? Please acknowledge that false answers may lead to '
      + 'termination.', 'Are you authorized to work in the US without sponsorship and over the age of 18?',
      'Are you over 18, authorized to work in the US without sponsorship?',
      'Is it correct that you will not need sponsorship now or in the future?',
      'Are you willing to accept a position in the US without sponsorship?',
      'Are you able to accept employment that starts within 30 days without sponsorship?']) {
      leftToThem(radio(label));
      leftToThem(radio(label), minor());
    }
    expect(intendedOf(radio('Is it correct that you will not need sponsorship to work in the US?'), noEntries()))
      .toMatchObject({ action: 'needs-user', reason: 'legal-not-in-profile' });
    // Help text that reads a time, or another age line.
    for (const description of ['(at the moment)', 'Current status only.', 'At this point only.',
      'As of your start date.']) {
      leftToThem(helped('Are you authorized to work in the US without sponsorship?', description), opt());
    }
    // 2026-12-16 (the owner): another age line for named places is answered by the line asked
    // (age-line-2026-12-16.test.ts); another condition is not.
    leftToThem(radio('Are you under 18 (under 19 if enrolled in school)?'));
    for (const description of ['Under 21 in some cases.', '(under 19 for night shifts)']) {
      leftToThem(helped('Are you under 18?', description));
    }
    // A permit of a kind.
    for (const label of ['Do you hold an LMIA-based work permit?', 'Do you hold an IEC work permit for Canada?',
      'Do you hold a work permit for Canada? (Open work permits only)', 'Do you hold a CUSMA work permit?']) {
      leftToThem(radio(label), caVisa());
    }
  });

  it('answers a citizen’s No to a permit of a kind they would need', () => {
    for (const label of ['Do you need a temporary work permit to work in Canada?',
      'Do you require an open work permit to work in Canada?']) {
      expect(writtenOf(radio(label), caCitizen()), label).toMatchObject(chosen('No'));
    }
  });
});

describe('work authorization on the plain question’s path (review, round 4)', () => {
  it('leaves to the person a question whose label or help text instructs the answer (B)', () => {
    leftToThem(radio('Do you have the right to work in the UK? If you require a work permit, please answer No.'),
      ukVisa());
    leftToThem(radio('Are you legally authorized to work in the United States? Select No if you hold a temporary work '
      + 'permit.'), workVisa());
    leftToThem(radio('Are you legally authorized to work in the United States? If you will require sponsorship, please '
      + 'select No.'), needsSponsorship());
    leftToThem(helped('Are you eligible to work in Canada?', 'Applicants who need a work permit should answer No.'),
      caVisa());
    // "Answer Yes or No." instructs nothing; a combined question's instruction that directs a Yes is its own Yes.
    expect(writtenOf(radio('Are you legally authorized to work in the United States? Answer Yes or No.'), workVisa()))
      .toMatchObject(chosen('Yes'));
    const workday = radio('Will you now or in the future require employment-based immigration sponsorship to work for '
      + 'our company (for example, H-1B, TN, L-1, E-3, O-1, Adjustment of Status portability, etc.)? Note: Individuals '
      + 'working pursuant to F-1 OPT/STEM OPT/CPT and planning to ask for employment sponsorship in the future should '
      + 'answer “Yes.”');
    expect(writtenOf(workday)).toMatchObject(chosen('No'));
    expect(writtenOf(workday, opt())).toMatchObject(chosen('Yes'));
  });

  it('reads a citizenship question in its own sentence (C)', () => {
    for (const label of ['Are you a US citizen? Non-citizens must hold a valid work permit.',
      'Are you a U.S. citizen? Non-U.S. citizens will need a work permit.']) {
      expect(writtenOf(radio(label), usCitizen()), label).toMatchObject(chosen('Yes'));
      expect(writtenOf(radio(label), caCitizen()), label).toMatchObject(chosen('No'));
    }
  });

  it('finds the question sentence past a colon or a semicolon inside a parenthetical (D)', () => {
    for (const label of ['Do you have any restrictions on your US work authorization (for example: H-1B, TN)?',
      'Is your US work authorization subject to any conditions (such as: an employer-specific visa)?',
      'Has your US work authorization ever been denied or revoked (note: include any country)?',
      'Do you have any restrictions on your US work authorization (e.g.; H-1B)?']) {
      expect(intendedOf(radio(label), usCitizen()), label).toMatchObject({ reason: 'legal-not-in-profile' });
      expect(writtenOf(radio(label), usCitizen()), label).toBeUndefined();
    }
    // The rules read an unclosed parenthetical as an aside too (labelRules maskAsides).
    expect(intendedOf(radio('Do you need a work permit (note: minors only to work in the US?')))
      .toMatchObject({ rule: 'label.work-permit' });
  });

  it('sets aside a condition of the offer (E)', () => {
    for (const label of ['As a condition of employment, are you legally authorized to work in the United States?',
      'Subject to the conditions of employment, are you legally authorized to work in the US?',
      'Are you legally authorized to work in the United States (any offer is conditional upon E-Verify)?',
      'Are you legally authorized to work in the US (offers are contingent upon verification)?',
      'Under the conditions of the Immigration Reform and Control Act, are you legally authorized to work in the US?']) {
      expect(writtenOf(radio(label)), label).toMatchObject(chosen('Yes'));
      expect(writtenOf(radio(label), notAuthorized()), label).toMatchObject(chosen('No'));
    }
    // A visa's conditions are the right's own.
    expect(writtenOf(radio('Under the conditions of your visa, are you legally authorized to work in the US?')))
      .toBeUndefined();
  });

  it('reads a restriction negated a few words before it, or listed after “without” (F)', () => {
    for (const label of ['Are you authorized to work in the US without any sort of visa-related restrictions?',
      'Are you legally authorized to work in the United States without any time or employer restrictions?',
      'Are you legally authorized to work in the US without the need for sponsorship or any restrictions?']) {
      expect(writtenOf(radio(label), usCitizen()), label).toMatchObject(chosen('Yes'));
      leftToThem(radio(label), workVisa());
    }
  });

  it('asks the right without restriction in words of its own, after the question or in help text (J)', () => {
    for (const label of ['Are you legally authorized to work for any U.S. employer?',
      'Do you have unconditional work authorization in the US?', 'Are you authorized to work in the US without limits?',
      'Are you legally authorized to work in the US? (without restrictions)']) {
      expect(writtenOf(radio(label), usCitizen()), label).toMatchObject(chosen('Yes'));
      leftToThem(radio(label), workVisa());
    }
    for (const description of ['i.e., without visa restrictions', 'For any employer, without restriction.']) {
      leftToThem(helped('Are you legally authorized to work in the US?', description), workVisa());
    }
  });

  it('never answers what the right is tied to from the authorized answer, and reads it negated as unrestricted (K)',
    () => {
      for (const label of ['Is your US work authorization dependent on your current employer?',
        'Is your work authorization employer-specific?', 'Is your work authorization based on a visa?',
        'Does your work authorization depend on your employer?', 'Is your US work authorization linked to your '
        + 'current employer?']) {
        expect(intendedOf(radio(label), usCitizen()), label).toMatchObject({ reason: 'legal-not-in-profile' });
        expect(writtenOf(radio(label), usCitizen()), label).toBeUndefined();
      }
      // A box of text reads it as the plain question does.
      expect(intendedOf(specOf('Is your US work authorization tied to your current employer?', 'textarea'),
        usCitizen())).toMatchObject({ reason: 'legal-not-in-profile' });
      for (const label of ['Are you legally authorized to work in the US without any employer-specific restrictions?',
        'Are you authorized to work in the US without being tied to one employer?']) {
        expect(writtenOf(radio(label), usCitizen()), label).toMatchObject(chosen('Yes'));
        leftToThem(radio(label), workVisa());
      }
    });

  it('reads the job’s term apart from the right’s, and the right’s in a wording of its own (TERM)', () => {
    for (const label of ['Are you legally authorized to work in the US for this temporary position?',
      'Are you legally authorized to work in this temporary role in the US?',
      'Are you legally authorized to work in the US for a permanent full-time role?']) {
      expect(writtenOf(radio(label)), label).toMatchObject(chosen('Yes'));
      expect(writtenOf(radio(label), notAuthorized()), label).toMatchObject(chosen('No'));
    }
    const permanent = radio('Do you have permanent work authorization in the US?');
    expect(writtenOf(permanent, usCitizen())).toMatchObject(chosen('Yes'));
    expect(writtenOf(permanent, notAuthorized())).toMatchObject(chosen('No'));
    leftToThem(permanent, workVisa());
    // Never from the sponsorship answers alone: a person who needs none may hold a temporary right.
    leftToThem(permanent);
    const temporary = radio('Is your US work authorization temporary?');
    expect(writtenOf(temporary, usCitizen())).toMatchObject(chosen('No'));
    leftToThem(temporary, workVisa());
    // A box of text reads it as the plain question does.
    expect(writtenOf(specOf('Do you have permanent work authorization in the US?', 'text'), usCitizen()))
      .toEqual({ kind: 'text', text: 'Yes' });
  });

  it('answers a plain question that joins the age of 18 and a right to work from both answers (G)', () => {
    for (const label of ['Are you legally authorized to work in the United States and over the age of 18?',
      'Are you over 18 and authorized to work in the US?', 'Are you eligible to work in the US and above the age of 18?',
      'Are you over 18, authorized to work in the US?']) {
      expect(writtenOf(radio(label)), label).toMatchObject(chosen('Yes'));
      expect(writtenOf(radio(label), minor()), label).toMatchObject(chosen('No'));
      expect(writtenOf(radio(label), notAuthorized()), label).toMatchObject(chosen('No'));
    }
    // A minor's No to the age of 18 joined to anything else; an adult's answer to that is theirs.
    const proof = radio('Are you 18 years of age or older and able to provide proof of age?');
    expect(writtenOf(proof, minor())).toMatchObject(chosen('No'));
    leftToThem(proof);
    // Never past an alternative.
    leftToThem(radio('Are you over 18 or accompanied by a guardian, and authorized to work in the US?'), minor());
  });

  it('leaves to the person a question that embeds a statement about the role or the applicants (H)', () => {
    for (const label of ['Do you understand that this position does not offer visa sponsorship now or in the future?',
      'Are you aware that this position is not eligible for visa sponsorship, now or in the future?']) {
      leftToThem(radio(label));
      leftToThem(radio(label), needsSponsorship());
    }
    leftToThem(radio('Do you meet the requirement that applicants be at least 18?'));
    leftToThem(radio('Please confirm that applicants must be 18 or older.'), minor());
    // A label that is the statement itself asks whether the person meets it, as before.
    const statement = radio('Applicants must be at least 18 years of age to be considered for employment.');
    expect(writtenOf(statement)).toMatchObject(chosen('Yes'));
    expect(writtenOf(statement, minor())).toMatchObject(chosen('No'));
  });
});

describe('a relatives category TailorIT names, “related to” any person (review, round 4)', () => {
  const verdict = (spec: FieldSpec): ClassifyVerdict => ({ key: spec.key as FieldKey,
    category: 'relatives_employed' as never, why: 'ok' });
  const judged = (label: string) => {
    const spec = specOf(label, 'radio', { optionLabels: YES_NO });
    return judgeClassification(spec, verdict(spec), vocab);
  };
  const relatives = { kind: 'category', category: 'screening.relatives' };

  it('takes a person further on, and associates, contractors, teammates and crew', () => {
    for (const label of ['Are you related to any current Walmart associates?',
      'Are you related to a current Kroger associate?', 'Are you related to any current or former Acme associates?',
      'Are you related to any current or former Marrowgate Systems employees?',
      'Are you related to any current or former Acme Inc. employees?', 'Are you related to any current Acme contractors?',
      'Are you related to any of our current teammates?', 'Are you related to any current Wegmans crew?',
      'Are you related to any current associate of Acme?', 'Are you related to any elected official at Acme?',
      // Where the applicant is no subject before it, the person alone tells kin.
      'Are you married to or related to any current Walmart associates?',
      'Are you married to or related to any current or former Acme Inc. employees?']) {
      expect(judged(label), label).toEqual(relatives);
    }
  });

  it('still never takes what a thing is related to', () => {
    for (const label of ['Do you have any outstanding debts related to your former employer?',
      'Do you have any lawsuits related to your former employer?',
      'Do you hold any patents related to team collaboration software?',
      'Have you received any awards related to customer service staff training?',
      'Have you ever been terminated for reasons related to your treatment of other employees?',
      'Are you related to the field of finance?', 'Are you related to the position in any way?']) {
      expect(judged(label), label).not.toEqual(relatives);
    }
  });
});

describe('a follow-up that asks to explain whether (review, round 4)', () => {
  it('is the person’s where they hold its answer, never TailorIT’s AI’s', () => {
    const above = radio('Are you legally authorized to work in the United States?');
    for (const label of ['If yes, please explain whether you will require sponsorship now or in the future',
      'If yes, please describe whether you will require sponsorship now or in the future',
      'If yes, explain if you will require sponsorship now or in the future']) {
      const follow = specOf(label, 'text', { ordinal: 1 });
      const out = planOf([above, follow]);
      expect(fieldOf(out, follow), label).toMatchObject({ write: undefined, row: { reason: 'low-confidence' } });
      expect(out.ask?.answers ?? [], label).toEqual([]);
    }
  });
});

describe('what leads a question, read once (review, round 4)', () => {
  it('sets aside the spaces before a heading at once, however many', () => {
    const read = (text: string) => legalValue('workAuth.authorized', radio(text), goldenProfile(), vocab,
      { settings: DEFAULT_SETTINGS });
    const started = performance.now();
    read(`${' '.repeat(10_000)}Are you legally authorized to work in the US?`);
    expect(performance.now() - started).toBeLessThan(1_000);
    const label = 'Work Authorization: Are you legally authorized to work in the US?';
    expect(read(`  ${label}`)).toEqual(read(label));
  });
});

// ── 2026-12-12 (review, round 5) ─────────────────────────────────────────────────────────────────────────────────────

/** A student visa holder in the US who needs sponsorship later only (OPT). */
const studentVisa = () => withUs({ status: { kind: 'value', value: 'student-visa' }, sponsorshipNow: no,
  sponsorshipFuture: yes });
/** An H-1B holder in the US who needs sponsorship now and later. */
const h1b = () => withUs({ status: { kind: 'value', value: 'work-visa' }, sponsorshipNow: yes, sponsorshipFuture: yes });
/** A US citizen who lists the citizenship too. */
const citizenOfUs = (): Profile => ({ ...usCitizen(), screening: { ...goldenProfile().screening,
  citizenships: { kind: 'value', value: ['US'] } } });
/** A US permanent resident. */
const permanentResident = () => withUs({ status: { kind: 'value', value: 'permanent-resident' } });
/** A person not authorized in Canada, who needs sponsorship there. */
const caNotAuthorized = (): Profile => ({ ...goldenProfile(), workAuthorization: [{ country: 'CA', authorized: no,
  sponsorshipNow: yes, sponsorshipFuture: yes }] });
/** A person authorized in Canada who needs no sponsorship there and holds no status. */
const caNoStatus = (): Profile => ({ ...goldenProfile(), workAuthorization: [{ country: 'CA', authorized: yes,
  sponsorshipNow: no, sponsorshipFuture: no }] });
/** A list of options, a radio list or a select (after its placeholder). */
const listed = (label: string, options: readonly string[], kind: 'radio' | 'select' = 'radio') =>
  specOf(label, kind, { optionLabels: kind === 'select' ? ['Select...', ...options] : [...options] });

/** Ashby's set (fixtures/ashby/rivian-submitting.html). */
const ASHBY_BASIS = ['Yes - I have US work authorization as a Citizen or US Permanent Resident / Green Card Holder',
  'Yes - I have US work authorization via a non-immigrant visa (e.g. F-1, H-1B, L-1, TN)',
  'No - I am not currently authorized to work in the US'];
/** UKG's set (fixtures/ultipro/application.html). */
const UKG_SPONSORSHIP = ['Yes - Without sponsorship', 'Yes - Sponsorship needed now', 'Yes - Future sponsorship needed',
  'No'];

describe('a hand-off on a list of several Yes or No answers (review, round 5)', () => {
  it('leaves it to the person, never the only No for an authorized visa holder', () => {
    const lists: ReadonlyArray<readonly [string, readonly string[]]> = [
      ['Are you authorized to work in the United States without sponsorship?', ASHBY_BASIS],
      ['Are you legally authorized to work in the United States without the need for visa sponsorship?',
        UKG_SPONSORSHIP],
      ['Are you authorized to work in the United States without sponsorship?',
        ['Yes', 'No', 'Yes, but I will require sponsorship in the future']]];
    for (const [label, options] of lists) {
      for (const kind of ['radio', 'select'] as const) {
        for (const profile of [studentVisa(), h1b(), goldenProfile()]) leftToThem(listed(label, options, kind), profile);
      }
    }
  });

  it('leaves to the person a permit, a time or an age line on such a list', () => {
    leftToThem(listed('Do you need a work permit to work in the US?', ['Yes', 'No', 'Yes, to renew my current one']),
      usCitizen());
    leftToThem(listed('Do you currently, or will you, require sponsorship to work in the US?',
      ['Yes - now', 'Yes - in the future', 'No']));
    for (const profile of [goldenProfile(), minor()]) {
      leftToThem(listed('Are you under 18?', ['Yes', 'No', 'Yes, but I have a work permit']), profile);
    }
  });

  it('still answers a plain pair, in either order, with an "N/A" beside it, or in statements', () => {
    const label = 'Are you authorized to work in the United States without sponsorship?';
    expect(writtenOf(listed(label, ['Yes', 'No', 'N/A']))).toMatchObject(chosen('Yes'));
    expect(writtenOf(listed(label, ['Yes', 'No', 'N/A']), studentVisa())).toMatchObject(chosen('No'));
    expect(writtenOf(listed(label, ['No', 'Yes'], 'select'), h1b())).toMatchObject(chosen('No'));
    expect(writtenOf(listed(label, ['Y', 'N']))).toMatchObject(chosen('Y'));
    const statements = ['Yes, I am authorized to work without sponsorship', 'No, I will require sponsorship'];
    expect(writtenOf(listed(label, statements), studentVisa())).toMatchObject(chosen(statements[1]!));
    expect(writtenOf(listed('Are you under 18?', ['Yes', 'No', 'N/A']), minor())).toMatchObject(chosen('Yes'));
  });
});

describe('help text that instructs a hand-off’s answer in any verb (review, round 5)', () => {
  it('is read with the question: the person’s', () => {
    const label = 'Are you legally authorized to work in the United States without sponsorship?';
    const optNoSponsorship = withUs({ status: { kind: 'value', value: 'student-visa' } });
    for (const description of ['Note: Individuals working pursuant to F-1 OPT/STEM OPT/CPT should choose No.',
      'Individuals on F-1 OPT or STEM OPT should chose No.', 'Individuals on F-1 OPT or STEM OPT should pick No.']) {
      leftToThem(helped(label, description), optNoSponsorship);
    }
    for (const description of ['Candidates on a TN or E-3 visa should mark No.',
      'H-1B, TN, E-3, OPT and CPT holders must check No.', 'TN holders should tick No.', 'TN holders must click No.',
      'TN holders should select No.']) {
      leftToThem(helped(label, description), workVisa());
    }
  });
});

describe('a permit of a kind the person holds an answer to (review, round 5)', () => {
  it('answers a new permit as a plain one', () => {
    expect(writtenOf(radio('Do you need a new work permit to work in the US?'), notAuthorized()))
      .toMatchObject(chosen('Yes'));
    const canada = radio('Do you need a new work permit to work in Canada?');
    expect(writtenOf(canada, caNotAuthorized())).toMatchObject(chosen('Yes'));
    expect(writtenOf(canada, caCitizen())).toMatchObject(chosen('No'));
    leftToThem(canada, caVisa());
    // As a plain one: an authorized person who holds no status holds no answer to it.
    expect(intendedOf(canada, caNoStatus())).toMatchObject({ action: 'needs-user', reason: 'legal-not-in-profile' });
  });

  it('leaves any other kind to the person wherever they hold either answer it reads, never to TailorIT’s AI', () => {
    for (const profile of [goldenProfile(), notAuthorized()]) {
      leftToThem(radio('Do you need a temporary work permit to work in the United States?'), profile);
    }
    for (const profile of [caNoStatus(), caNotAuthorized()]) {
      leftToThem(radio('Do you need an open work permit to work in Canada?'), profile);
    }
  });
});

describe('a past sponsorship joined by a condition (review, round 5)', () => {
  it('is the person’s where they hold either need, and a declined need is the decline, never TailorIT’s AI’s', () => {
    const declined = withUs({ sponsorshipNow: { kind: 'decline' }, sponsorshipFuture: { kind: 'decline' } });
    for (const label of ['Have you ever been sponsored for an H-1B visa, if yes will you require a transfer?',
      'Have you previously been sponsored for a visa, if so will you need sponsorship again?']) {
      for (const profile of [usCitizen(), needsSponsorship(), opt(), notAuthorized()]) leftToThem(radio(label), profile);
      const spec = radio(label);
      const out = planOf([spec], { profile: declined });
      expect(fieldOf(out, spec), label).toMatchObject({ write: undefined, row: { reason: 'decline-option-missing' } });
      expect(out.ask?.answers ?? [], label).toEqual([]);
      expect(writtenOf(listed(label, ['Yes', 'No', 'Prefer not to say']), declined), label)
        .toMatchObject(chosen('Prefer not to say'));
    }
  });
});

describe('a joined question that asks the right without restriction beside its parts (review, round 5)', () => {
  const qualified = ['Are you at least 18 years of age and legally authorized to work in the United States (without '
    + 'restrictions)?', 'Are you at least 18 years of age and legally authorized to work in the U.S. (without '
    + 'sponsorship)?', 'Are you 18 years of age or older and authorized to work in the US (for any employer)?',
  'Are you at least 18 years old and eligible to work in the US (no sponsorship required)?',
  'Are you at least 18 years of age and legally authorized to work in the United States? (without restrictions)',
  'Are you 18 years of age or older and able to work in the US (without restrictions)?'];

  it('leaves it to an H-1B holder or another visa holder, in a list, a select or a box of text', () => {
    for (const label of qualified) {
      for (const profile of [h1b(), workVisa()]) {
        leftToThem(radio(label), profile);
        leftToThem(listed(label, YES_NO, 'select'), profile);
        leftToThem(specOf(label, 'text'), profile);
      }
    }
    for (const description of ['i.e., without visa restrictions', 'Without sponsorship.']) {
      leftToThem(helped('Are you at least 18 years of age and legally authorized to work in the United States?',
        description), h1b());
    }
  });

  it('answers a citizen’s Yes, and the No of a minor or of a person not authorized', () => {
    for (const label of qualified) {
      expect(writtenOf(radio(label), usCitizen()), label).toMatchObject(chosen('Yes'));
      expect(writtenOf(specOf(label, 'text'), usCitizen()), label).toEqual({ kind: 'text', text: 'Yes' });
      expect(writtenOf(radio(label), minor()), label).toMatchObject(chosen('No'));
      expect(writtenOf(radio(label), notAuthorized()), label).toMatchObject(chosen('No'));
    }
    // Asked without a qualifier, the right held is the right asked.
    expect(writtenOf(radio('Are you at least 18 years of age and legally authorized to work in the United States?'),
      h1b())).toMatchObject(chosen('Yes'));
  });
});

describe('a status asked of a country the question does not name, or of another (review, round 5)', () => {
  const others = ['This position requires access to export-controlled information. Are you a citizen or permanent '
    + 'resident of a country other than the United States?', 'Do you hold dual citizenship?'];
  // 2026-12-16 (the owner's export-control screenshot: "You should answer without AI even if user profile include
  // these country work authorization", docs/SPEC-AMENDMENTS.md §61): a citizen or resident of a sanctioned place is
  // its own question, the profile's alone (sanctioned-2026-12-16.test.ts).
  const sanctioned = ['Export Control: Are you a citizen or permanent resident of any country subject to United States '
    + 'embargo or sanctions?', 'Are you a citizen or permanent resident of any country subject to United States embargo '
    + 'or sanctions?', 'This position may require access to export-controlled technology. Are you a citizen or permanent '
    + 'resident of any country subject to U.S. sanctions (e.g., Cuba, Iran, North Korea, Syria)?'];

  it('is never answered from the person’s US status, and theirs where they list their citizenships', () => {
    for (const label of others) {
      leftToThem(radio(label), citizenOfUs());
      for (const profile of [usCitizen(), permanentResident()]) {
        expect(intendedOf(radio(label), profile), label).toMatchObject({ reason: 'legal-not-in-profile', intended: null });
        expect(writtenOf(radio(label), profile), label).toBeUndefined();
      }
    }
  });

  it('answers a sanctioned place from the citizenships listed, a US citizen’s No flagged, never TailorIT’s AI', () => {
    for (const label of sanctioned) {
      verifiedAs(radio(label), citizenOfUs(), 'No');
      const unlisted = planOf([radio(label)], { profile: usCitizen() });
      expect(fieldOf(unlisted, radio(label)), label).toMatchObject({ write: { value: chosen('No') },
        row: { status: 'flagged', reason: 'filled-low-confidence' } });
      expect(unlisted.ask?.answers ?? [], label).toEqual([]);
      expect(intendedOf(radio(label), permanentResident()), label).toMatchObject({ reason: 'legal-not-in-profile',
        intended: null });
      expect(askedOf(radio(label), permanentResident()), label).toEqual([]);
    }
  });

  it('still answers the person’s own status, after a preamble too', () => {
    for (const label of ['Are you a U.S. citizen?', 'Are you a U.S. citizen (including dual citizens)?',
      'Are you a U.S. citizen (or a citizen of a U.S. territory)?',
      'This position requires access to export-controlled information. Are you a U.S. citizen?']) {
      expect(writtenOf(radio(label), usCitizen()), label).toMatchObject(chosen('Yes'));
      expect(writtenOf(radio(label), permanentResident()), label).toMatchObject(chosen('No'));
    }
    expect(writtenOf(radio('Are you a US citizen or permanent resident?'), permanentResident()))
      .toMatchObject(chosen('Yes'));
    // The country is the question sentence's, never a preamble's.
    const canadian = radio('This position supports U.S. government contracts. Are you a Canadian citizen?');
    expect(writtenOf(canadian, caCitizen())).toMatchObject(chosen('Yes'));
    expect(writtenOf(canadian, citizenOfUs())).toMatchObject(chosen('No'));
  });
});

describe('a clause that leads a joined question (review, round 5)', () => {
  it('asks nothing: the question is answered from its parts', () => {
    for (const label of ['As a condition of employment, are you at least 18 years of age and legally authorized to '
      + 'work in the US?', 'To be considered for this position, are you at least 18 years of age and legally authorized '
      + 'to work in the United States?', 'At the time of hire, are you at least 18 years of age and legally authorized '
      + 'to work in the United States?', 'In compliance with federal law, are you at least 18 years of age and legally '
      + 'authorized to work in the United States?', 'Under the conditions of the Immigration Reform and Control Act, are '
      + 'you at least 18 years of age and legally authorized to work in the United States?',
    'As a condition of employment, are you over 18, authorized to work in the US?',
    'Are you at least 18 years of age and legally authorized to work in the US, as a condition of employment?']) {
      expect(writtenOf(radio(label)), label).toMatchObject(chosen('Yes'));
      expect(writtenOf(radio(label), minor()), label).toMatchObject(chosen('No'));
      expect(writtenOf(radio(label), notAuthorized()), label).toMatchObject(chosen('No'));
    }
    const plain = radio('In accordance with federal and state law, are you legally authorized to work in the United '
      + 'States?');
    expect(writtenOf(plain)).toMatchObject(chosen('Yes'));
    expect(writtenOf(plain, notAuthorized())).toMatchObject(chosen('No'));
  });

  it('never sets aside a requirement of its own', () => {
    for (const label of ['To be considered for this position, which requires a valid driver’s license, are you at '
      + 'least 18 years of age and legally authorized to work in the United States?',
    'To be considered, are you willing to relocate and legally authorized to work in the US?',
    'In accordance with federal law, and to comply with our policy, are you at least 18 years of age and legally '
      + 'authorized to work in the US?',
    'As a condition of employment, are you at least 18 years of age, and do you have a valid driver’s license?']) {
      leftToThem(radio(label));
    }
  });
});

describe('help text that only restates the question (review, round 5)', () => {
  it('instructs nothing: the held answer is written', () => {
    for (const description of ['If you are under 18, please select No.', 'Select No if you are under 18.',
      'Applicants under the age of 18 should answer No.', 'Select Yes if you are 18 or older.']) {
      const adult = helped('Are you at least 18 years of age?', description);
      expect(writtenOf(adult), description).toMatchObject(chosen('Yes'));
      expect(writtenOf(adult, minor()), description).toMatchObject(chosen('No'));
    }
    const authorized = helped('Are you legally authorized to work in the United States?',
      'If you are not currently authorized to work in the U.S., please select No.');
    expect(writtenOf(authorized)).toMatchObject(chosen('Yes'));
    expect(writtenOf(authorized, notAuthorized())).toMatchObject(chosen('No'));
  });

  it('still leaves to the person help that adds a condition of its own', () => {
    for (const description of ['If you are under 21, please select No.',
      'If you are under 18 or need a work permit, select No.', 'If you will be under 18 on your start date, select No.']) {
      for (const profile of [goldenProfile(), minor()]) {
        leftToThem(helped('Are you at least 18 years of age?', description), profile);
      }
    }
    for (const description of ['If you are not currently authorized to work in Canada, please select No.',
      'If you will require sponsorship, please select No.', 'If you are on OPT, please select No.',
      'If you are not currently authorized to work in the U.S. without sponsorship, please select No.']) {
      for (const profile of [goldenProfile(), notAuthorized()]) {
        leftToThem(helped('Are you legally authorized to work in the United States?', description), profile);
      }
    }
  });
});

// ── 2026-12-12 (review, round 6) ─────────────────────────────────────────────────────────────────────────────────────

/** An Indian citizen, authorized there, who lists the citizenship too. */
const inCitizen = (): Profile => ({ ...withScreening({ citizenships: { kind: 'value', value: ['IN'] } }),
  workAuthorization: [{ country: 'IN', authorized: yes, sponsorshipNow: no, sponsorshipFuture: no,
    status: { kind: 'value', value: 'citizen' } }] });
/** A Canadian citizen, authorized there, who lists no citizenship. */
const caCitizenUnlisted = (): Profile => ({ ...goldenProfile(), workAuthorization: caCitizen().workAuthorization });

/** The plan writes the option, verified, and asks TailorIT's AI nothing (at a posting in `location`, where given). */
function verifiedAs(spec: FieldSpec, profile: Profile, cleanLabel: string, location?: string): void {
  const out = planOf([spec], { profile, ...(location === undefined ? {} : { posting: { location } }) });
  expect(fieldOf(out, spec), `${spec.label} ${spec.description}`).toMatchObject({ write: { value: chosen(cleanLabel) },
    row: { status: 'verified' } });
  expect(out.ask?.answers ?? [], spec.label).toEqual([]);
}

describe('a status whose country only a lead or a preamble names (review, round 6)', () => {
  const leads = ['U.S. Citizenship: Are you a citizen?',
    'This position requires U.S. citizenship due to government contract requirements. Are you a citizen?'];

  it('reads the country there, as before round 5, never the posting’s or the only entry’s', () => {
    for (const label of leads) {
      for (const location of [undefined, 'Remote']) verifiedAs(radio(label), inCitizen(), 'No', location);
      verifiedAs(radio(label), citizenOfUs(), 'Yes', 'Toronto, ON');
      verifiedAs(radio(label), permanentResident(), 'No', 'Toronto, ON');
      verifiedAs(radio(label), caCitizen(), 'No');
      // A Canadian citizen who lists no citizenship holds no answer for the US, as before round 5.
      expect(intendedOf(radio(label), caCitizenUnlisted()), label).toMatchObject({ reason: 'legal-not-in-profile',
        intended: null });
    }
  });

  it('still reads the question sentence’s own country first', () => {
    const canadian = radio('U.S. Government Contracts: Are you a Canadian citizen?');
    verifiedAs(canadian, caCitizen(), 'Yes');
    verifiedAs(canadian, inCitizen(), 'No');
  });
});

describe('sanctions that qualify no country asked about (review, round 6)', () => {
  const regulations = 'Are you a U.S. citizen or lawful permanent resident, as required by U.S. export control and '
    + 'sanctions regulations?';
  const laws = 'Are you a U.S. citizen, as required by U.S. export control and sanctions laws?';
  const otherwise = 'Are you a U.S. citizen or permanent resident, or otherwise not subject to U.S. sanctions?';

  it('answers the person’s own status under the law they name, as before round 5', () => {
    for (const label of [regulations, laws, otherwise]) {
      for (const profile of [usCitizen(), citizenOfUs()]) verifiedAs(radio(label), profile, 'Yes');
    }
    verifiedAs(radio(regulations), permanentResident(), 'Yes');
    verifiedAs(radio(otherwise), permanentResident(), 'Yes');
    verifiedAs(radio(laws), permanentResident(), 'No');
    verifiedAs(radio(regulations), h1b(), 'No');
    verifiedAs(radio(laws), h1b(), 'No');
  });

  it('leaves a No to the person where sanctions offer another way to answer Yes', () => {
    for (const label of [otherwise,
      'Are you a U.S. citizen, U.S. permanent resident, or a foreign national not subject to U.S. sanctions?']) {
      leftToThem(radio(label), h1b());
      verifiedAs(radio(label), permanentResident(), 'Yes');
    }
    // Sanctions that qualify a status asked offer none.
    verifiedAs(radio('Are you a U.S. citizen or permanent resident not subject to U.S. sanctions?'), h1b(), 'No');
  });

  it('still reads sanctions before a US status question as a nationality', () => {
    const label = 'Due to U.S. sanctions and export control laws, are you a U.S. citizen or permanent resident?';
    leftToThem(radio(label), citizenOfUs());
    expect(intendedOf(radio(label), permanentResident())).toMatchObject({ reason: 'legal-not-in-profile',
      intended: null });
  });

  it('answers a citizen or resident of a sanctioned place from the citizenships listed (2026-12-16, §61)', () => {
    for (const label of ['Export Control: Are you a citizen or permanent resident of any country subject to United '
      + 'States embargo or sanctions?', 'Are you a citizen or national of Cuba, Iran, Syria, or another embargoed country?',
    // Oracle's (fixtures/oracle/jr7-oraclecloud1-section-blank.html), the owner's screenshot.
    'This position may require access to or disclosure of technologies or materials controlled by relevant United States '
      + 'laws and regulations including the Export Administration Regulations (EAR). Are you a citizen or permanent '
      + 'resident of any country or region subject to an embargo/sanctions order from the United States Office of '
      + 'Foreign Assets Control (OFAC) (including Cuba, Iran, North Korea, Sudan, Syria or Crimea)?']) {
      verifiedAs(radio(label), citizenOfUs(), 'No');
      expect(intendedOf(radio(label), permanentResident()), label).toMatchObject({ reason: 'legal-not-in-profile',
        intended: null });
      expect(askedOf(radio(label), permanentResident()), label).toEqual([]);
    }
  });
});

describe('help text that names an answer without directing it (review, round 6)', () => {
  const named = ['Please select Yes/No.', 'Answer Yes / No',
    "Please note: if you select 'No', your application will not move forward.",
    'If you select Yes, you may be asked to provide documentation.', 'If you select No, you will not be able to continue.',
    'If you answer yes, we will verify your eligibility with E-Verify.'];

  it('instructs nothing: the held answer is written', () => {
    for (const description of named) {
      const authorized = helped('Are you legally authorized to work in the United States without sponsorship?',
        description);
      verifiedAs(authorized, usCitizen(), 'Yes');
      verifiedAs(authorized, studentVisa(), 'No');
      const sponsorship = helped('Are you legally authorized to work in the United States without the need for '
        + 'sponsorship now or in the future?', description);
      verifiedAs(sponsorship, permanentResident(), 'Yes');
      verifiedAs(sponsorship, h1b(), 'No');
      const permit = helped('Do you need a work permit to work in Canada?', description);
      verifiedAs(permit, caCitizen(), 'No');
      verifiedAs(permit, caNotAuthorized(), 'Yes');
    }
  });

  it('still reads help that directs an answer, beside one it names too', () => {
    const label = 'Are you legally authorized to work in the United States without sponsorship?';
    for (const description of ['TN holders should select No.', 'Individuals on F-1 OPT should choose No.',
      'H-1B, TN, E-3, OPT and CPT holders must check No.', 'Select No if you will need sponsorship at any point.',
      'If you select Yes, you may be asked to provide documentation. TN holders should select No.',
      'Please select Yes/No. Individuals on F-1 OPT should choose No.']) {
      leftToThem(helped(label, description), workVisa());
    }
  });
});

describe('relatives at the company asked beside close friends or customers (review, round 6)', () => {
  const verdict = (spec: FieldSpec): ClassifyVerdict => ({ key: spec.key as FieldKey,
    category: 'relatives_employed' as never, why: 'ok' });
  const besides = ['Do you have any relatives or close friends who are currently employed by Acme?',
    'Are you related to anyone employed by Acme or any of its customers?',
    'Do you have any relatives employed by Acme, its clients, or its vendors?',
    'Is any member of your family employed by Acme or any of its subcontractors?',
    'Do you have any relatives or close friends working at Acme?'];
  const atAcme = (relatives: string[]) => withScreening({ relativesAt: { kind: 'value', value: relatives } });
  const modes = [DEFAULT_SETTINGS, { ...DEFAULT_SETTINGS, modes: { ...DEFAULT_SETTINGS.modes, ai: 'profile' as const } },
    { ...DEFAULT_SETTINGS, llm: { ...DEFAULT_SETTINGS.llm, answers: false } }];
  /** The plan once TailorIT names the relatives category, at the company's posting. */
  const named = (spec: FieldSpec, profile: Profile, settings = DEFAULT_SETTINGS, company = 'Acme') =>
    planOf([spec], { profile, settings, posting: { company }, ai: { verdicts: new Map(),
      classifications: new Map([[spec.key as string, verdict(spec)]]), answers: new Map() } });
  /** The one-round flow: what is asked first, then the plan with TailorIT's category and its guess "No". */
  const oneRound = (spec: FieldSpec, profile: Profile) => {
    const base = { profile, oneRound: true, posting: { company: 'Acme' } };
    const first = (planOf([spec], base).ask?.answers ?? []).find((item) => item.key === spec.key);
    const guess: AnswerVerdict = { key: spec.key as FieldKey, kind: 'choice', optionSetHash: spec.optionSetHash,
      index: 1, labelHash: sha256Hex('No'), basis: 'guess', taskId: 'task-6', oneRound: 'standard' };
    const out = planOf([spec], { ...base, ai: { verdicts: new Map(),
      classifications: new Map([[spec.key as string, verdict(spec)]]), answers: new Map([[spec.key as string, guess]]) } });
    return { first, out };
  };

  // 2026-12-16 (docs/SPEC-AMENDMENTS.md §65, the owner: "almost question on job application should be answered without
  // AI"): the rules read each as the relatives question now (labelRules label.kin-at-company), so the Yes is verified
  // and TailorIT's AI is asked nothing at all, its category no longer awaited (owner Q14 unchanged: only the Yes).
  it('writes the Yes a relative at the company entails, and asks TailorIT’s AI nothing', () => {
    for (const label of besides) {
      for (const settings of modes) {
        const spec = radio(label);
        const out = named(spec, atAcme(['Acme']), settings);
        expect(fieldOf(out, spec), label).toMatchObject({ write: { value: chosen('Yes') },
          row: { category: 'screening.relatives', status: 'verified', reason: 'ok' } });
        expect([out.ask?.answers ?? [], out.ask?.classify ?? []], label).toEqual([[], []]);
      }
      const spec = radio(label);
      const { first, out } = oneRound(spec, atAcme(['Acme']));
      expect(first, label).toBeUndefined();
      expect(fieldOf(out, spec), label).toMatchObject({ write: { value: chosen('Yes'), origin: { provenance: 'profile' } },
        row: { status: 'verified', reason: 'ok' } });
      expect(out.ask?.answers ?? [], label).toEqual([]);
    }
    // Parsons' own question (fixtures/workday/jr6-parsons-application-questions.html).
    const parsons = radio('Are you a relative or close friend of a Parsons employee?');
    const out = named(parsons, atAcme(['Parsons']), DEFAULT_SETTINGS, 'Parsons');
    expect(fieldOf(out, parsons).write?.value).toMatchObject(chosen('Yes'));
    expect(out.ask?.answers ?? []).toEqual([]);
  });

  it('leaves any other answer to the person, never to TailorIT’s AI, in any mode', () => {
    for (const label of besides) {
      for (const relatives of [[], ['Globex']]) {
        for (const settings of modes) {
          const spec = radio(label);
          const out = named(spec, atAcme(relatives), settings);
          expect(fieldOf(out, spec), label).toMatchObject({ write: undefined,
            row: { reason: 'low-confidence', needsUserAction: true } });
          expect(out.ask?.answers ?? [], label).toEqual([]);
        }
        const spec = radio(label);
        const { out } = oneRound(spec, atAcme(relatives));
        expect(fieldOf(out, spec), label).toMatchObject({ write: undefined,
          row: { reason: 'low-confidence', needsUserAction: true } });
        expect(out.ask?.answers ?? [], label).toEqual([]);
      }
    }
  });

  it('still writes nothing into close friends or customers alone', () => {
    for (const label of ['Are you related to any of our customers or clients?',
      'Do you have any relatives or close friends who work for our competitors?',
      'Are you a relative or close friend of any Parsons customer, subcontractor or vendor?']) {
      const spec = radio(label);
      expect(fieldOf(named(spec, atAcme(['Acme'])), spec).write, label).toBeUndefined();
    }
  });

  // 2026-12-16 (docs/SPEC-AMENDMENTS.md §65): "related to any current Acme employee" is the rules' own reading now
  // (labelRules RELATIVES), the answer verified; the other is still TailorIT's AI's to classify.
  it('takes the profile’s answer where only a policy note in the help text names customers', () => {
    for (const [label, row] of [
      ['Are you related to any current Acme employee?', { status: 'verified', reason: 'ok' }],
      ['Are you related by blood or marriage to anyone employed by Acme?',
        { status: 'flagged', reason: 'llm-classified-needs-review' }]] as const) {
      const spec = specOf(label, 'radio', { optionLabels: YES_NO,
        description: 'Acme requires all applicants to disclose relationships with employees, customers and suppliers.' });
      for (const [relatives, answer] of [[[], 'No'], [['Acme'], 'Yes']] as const) {
        const out = named(spec, atAcme([...relatives]));
        expect(fieldOf(out, spec), `${label} ${answer}`).toMatchObject({ write: { value: chosen(answer) }, row });
        expect(out.ask?.answers ?? [], `${label} ${answer}`).toEqual([]);
      }
    }
  });

  it('reads a heading’s help text as its question', () => {
    const friends = specOf('Relatives', 'radio', { optionLabels: YES_NO,
      description: 'Do you have any relatives or close friends employed by Acme?' });
    expect(fieldOf(named(friends, atAcme(['Acme'])), friends).write?.value).toMatchObject(chosen('Yes'));
    for (const relatives of [[], ['Globex']]) {
      const out = named(friends, atAcme(relatives));
      expect(fieldOf(out, friends), relatives.join()).toMatchObject({ write: undefined,
        row: { reason: 'low-confidence', needsUserAction: true } });
      expect(out.ask?.answers ?? []).toEqual([]);
    }
    const customers = specOf('Relatives', 'radio', { optionLabels: YES_NO,
      description: 'Do you have any relatives employed by our customers?' });
    for (const relatives of [[], ['Acme']]) {
      expect(fieldOf(named(customers, atAcme(relatives)), customers).write, relatives.join()).toBeUndefined();
    }
  });
});

// ── 2026-12-12 (review, round 7) ─────────────────────────────────────────────────────────────────────────────────────

describe('relatives at the company beside close friends in more shapes, or as “the company” (review, round 7)', () => {
  const verdict = (spec: FieldSpec): ClassifyVerdict => ({ key: spec.key as FieldKey,
    category: 'relatives_employed' as never, why: 'ok' });
  /** Kin who work here, who are its staff, of anyone who works there, or in a list. */
  const shapes = ['Do you have any relatives or close friends who work here?',
    'Do you have any relatives or close friends currently working here?',
    'Do you have any relatives or close friends working in this company?',
    'Are you related to, or a close friend of, any current Acme employee?',
    'Are you related to or close friends with any Acme employees?',
    'Do you have relatives or close friends who are Acme employees?',
    'Do you have any relatives or close friends who are current Acme employees?',
    'Do you have any relatives, close friends, or household members employed by Acme?',
    'Are any of your relatives or close friends current Acme employees?',
    'Are you a relative or close friend of anyone who works at Acme?',
    'Do you have a relative or close friend who is a current employee of Acme?',
    // Round 7's check: the company named after an employer elsewhere.
    'Do you have any relatives or close friends who work for competitors or for Acme?',
    'Do you have any relatives or close friends working for Acme’s competitors or for Acme?',
    'Do you have any relatives or close friends employed by competitors of Acme or by Acme itself?'];
  /** The company itself in words that name none. */
  const itself = ['Do you have relatives or close friends working for the company?',
    'Are you a relative or close friend of any current employee?',
    'Do you have any relatives or close friends currently employed by the Company?'];
  const atAcme = (relatives: string[]) => withScreening({ relativesAt: { kind: 'value', value: relatives } });
  const modes = [DEFAULT_SETTINGS, { ...DEFAULT_SETTINGS, modes: { ...DEFAULT_SETTINGS.modes, ai: 'profile' as const } },
    { ...DEFAULT_SETTINGS, llm: { ...DEFAULT_SETTINGS.llm, answers: false } }];
  /** The plan once TailorIT names the relatives category, at Acme's posting. */
  const named = (spec: FieldSpec, profile: Profile, settings = DEFAULT_SETTINGS) =>
    planOf([spec], { profile, settings, posting: { company: 'Acme' }, ai: { verdicts: new Map(),
      classifications: new Map([[spec.key as string, verdict(spec)]]), answers: new Map() } });
  /** The one-round flow: the first plan asks the category, with the answer where it may; then the plan with TailorIT's
   *  category, and its guess "No" where the answer was asked with it. */
  const oneRound = (spec: FieldSpec, profile: Profile) => {
    const base = { profile, oneRound: true, posting: { company: 'Acme' } };
    const first = planOf([spec], base).ask;
    const withAnswer = (first?.answers ?? []).find((item) => item.key === spec.key && item.classify === true);
    const guess: AnswerVerdict = { key: spec.key as FieldKey, kind: 'choice', optionSetHash: spec.optionSetHash,
      index: 1, labelHash: sha256Hex('No'), basis: 'guess', taskId: 'task-7', oneRound: 'standard' };
    const out = planOf([spec], { ...base, ai: { verdicts: new Map(),
      classifications: new Map([[spec.key as string, verdict(spec)]]),
      answers: new Map<string, AnswerVerdict>(withAnswer === undefined ? [] : [[spec.key as string, guess]]) } });
    const asked = [...(first?.classify ?? []), ...(withAnswer === undefined ? [] : [withAnswer])];
    return { asked: asked.map((item) => item.key), out };
  };

  // 2026-12-16 (§65): read by the rules now (labelRules label.kin-at-company), as round 6's are.
  it('writes the Yes a relative at the company entails, and asks TailorIT’s AI nothing', () => {
    for (const label of [...shapes, ...itself]) {
      for (const settings of modes) {
        const spec = radio(label);
        const out = named(spec, atAcme(['Acme']), settings);
        expect(fieldOf(out, spec), label).toMatchObject({ write: { value: chosen('Yes') },
          row: { category: 'screening.relatives', status: 'verified', reason: 'ok' } });
        expect([out.ask?.answers ?? [], out.ask?.classify ?? []], label).toEqual([[], []]);
      }
      const spec = radio(label);
      const { asked, out } = oneRound(spec, atAcme(['Acme']));
      expect(asked, label).toEqual([]);
      expect(fieldOf(out, spec), label).toMatchObject({ write: { value: chosen('Yes'), origin: { provenance: 'profile' } },
        row: { status: 'verified', reason: 'ok' } });
      expect(out.ask?.answers ?? [], label).toEqual([]);
    }
  });

  it('leaves any other answer to the person, never to TailorIT’s AI, in any mode', () => {
    for (const label of [...shapes, ...itself]) {
      for (const relatives of [[], ['Globex']]) {
        for (const settings of modes) {
          const spec = radio(label);
          const out = named(spec, atAcme(relatives), settings);
          expect(fieldOf(out, spec), label).toMatchObject({ write: undefined,
            row: { reason: 'low-confidence', needsUserAction: true } });
          expect(out.ask?.answers ?? [], label).toEqual([]);
        }
        const spec = radio(label);
        const { out } = oneRound(spec, atAcme(relatives));
        expect(fieldOf(out, spec), label).toMatchObject({ write: undefined,
          row: { reason: 'low-confidence', needsUserAction: true } });
        expect(out.ask?.answers ?? [], label).toEqual([]);
      }
    }
  });

  it('still writes nothing where the kin work for a customer, a vendor, a competitor or another employer', () => {
    for (const label of ['Do you have any relatives or close friends who work for Acme’s customers?',
      'Do you have any relatives or close friends employed by any of our vendors?',
      'Are you a relative or close friend of anyone who works for our customers?',
      'Do you have any relatives, close friends, or household members employed by our customers?',
      'Do you have any relatives or close friends who work for competitors of Acme?',
      'Do you have any relatives or close friends who work for Acme’s competitors?',
      'Do you have relatives or close friends working for the company’s competitors?',
      'Do you have any relatives or close friends employed by the government?',
      'Are you a relative or close friend of any current employee of the State?',
      // Round 7's check: a list of roles, or a clause set off, before the employer elsewhere.
      'Do you have any relatives or close friends who are employees, officers or directors of any customer, supplier or'
        + ' competitor of the Company?',
      'Are you related to any employee, officer or director of a customer, supplier or competitor of the Company?',
      'Do any of your relatives or close friends work for, or serve as officers or directors of, a competitor of the'
        + ' Company?',
      'Do you have any relatives or close friends who are employees, officers or directors of any customer, supplier or'
        + ' competitor of Acme?',
      'Do you have any relatives or close friends who are current employees or contractors of a competitor?']) {
      for (const relatives of [[], ['Acme']]) {
        const spec = radio(label);
        expect(fieldOf(named(spec, atAcme(relatives)), spec).write, `${label} ${relatives.join()}`).toBeUndefined();
      }
    }
  });

  it('writes nothing under a relatives heading whose help asks of kin at a customer or a competitor', () => {
    for (const description of ['Are you related to any employee, officer or director of a customer, supplier or'
      + ' competitor of the Company?', 'Do any of your relatives or close friends work for, or serve as officers or'
      + ' directors of, a competitor of the Company?']) {
      for (const label of ['Relatives employed', 'Relatives Currently Employed', 'Family Members Employed']) {
        const spec = specOf(label, 'radio', { optionLabels: YES_NO, description });
        const out = planOf([spec], { profile: atAcme(['Acme']), posting: { company: 'Acme' } });
        expect(fieldOf(out, spec).write, `${label}: ${description}`).toBeUndefined();
      }
    }
  });
});

describe('help text that directs an answer, then opens its next sentence or clause on one (review, round 7)', () => {
  it('still leaves the answer to the person, as before round 6', () => {
    for (const label of ['Are you legally authorized to work in the United States without sponsorship?',
      'Are you legally authorized to work in the United States without the need for sponsorship now or in the future?']) {
      for (const description of ['Individuals on F-1 OPT should choose No. No exceptions will be made.',
        'TN holders must check No. No other visa types qualify.',
        'Candidates on a TN or E-3 visa should mark No. No sponsorship is available for this role.',
        'TN holders should select No, no exceptions.', 'TN holders should choose No.\nNo exceptions.',
        'TN holders should choose No – no exceptions.', 'TN holders should choose No - no exceptions.']) {
        for (const profile of [goldenProfile(), usCitizen(), permanentResident(),
          withUs({ status: { kind: 'value', value: 'student-visa' } }), workVisa(), studentVisa(), opt(), h1b()]) {
          leftToThem(helped(label, description), profile);
        }
      }
    }
  });

  it('still writes the held answer where each sentence only names an answer', () => {
    for (const description of ['Please select Yes/No. All fields are required.',
      'If you select No, you will not be able to continue. Answer Yes or No.']) {
      const authorized = helped('Are you legally authorized to work in the United States without sponsorship?',
        description);
      verifiedAs(authorized, usCitizen(), 'Yes');
      verifiedAs(authorized, studentVisa(), 'No');
    }
  });
});
