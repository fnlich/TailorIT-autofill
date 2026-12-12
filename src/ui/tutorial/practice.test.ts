/*
 * The practice fill's pure part (2026-12-07, docs/SPEC-AMENDMENTS.md §32): the sample profile is a real profile, every
 * report the practice makes is one the content script could send (FrameReportSchema), the rows end as the real fill's
 * defaults do, and the done view's meter counts what the set-up check counts.
 */
import { describe, expect, it } from 'vitest';
import { AutofillProfileSchema, blankEmployerDetails, EMPTY_AUTOFILL_PROFILE } from '../../contract/tailorit';
import { FrameReportSchema } from '../../shared/report';
import { TUTORIAL_COPY, type PracticeKey } from './copy';
import {
  completeness, degreeOf, emptyFields, fieldOf, fieldsOf, PRACTICE_FIELDS, reportOf, requiredLeft, resumeOf, rowOf, SAMPLE_PROFILE,
  SAMPLE_RESUMES, valuesOf, type FillPhase, type PracticeFields, type PracticeStep,
} from './practice';
import { initialPractice, practiceReducer, TYPE_CHUNKS, type PracticeState } from './use-practice-fill';

const sampleValues = () => valuesOf(SAMPLE_PROFILE, null, resumeOf(SAMPLE_RESUMES));

/** The form after the practice fill wrote every value of `step`. */
function filled(step: PracticeStep, fields: PracticeFields = emptyFields()): PracticeFields {
  const values = sampleValues();
  const next = { ...fields };
  for (const field of fieldsOf(step)) next[field.key] = { value: values[field.key], by: 'practice' };
  return next;
}

/** Every report the reducer's fill of both pages makes, driven to the end. */
function playedOut(): PracticeState[] {
  const seen: PracticeState[] = [];
  let state = practiceReducer(initialPractice(), { type: 'start' });
  const drive = () => {
    for (let guard = 0; guard < 500; guard += 1) {
      seen.push(state);
      if (state.phase?.kind === 'scan') state = practiceReducer(state, { type: 'scanned', plan: sampleValues() });
      else if (state.phase?.kind === 'fill') {
        state = practiceReducer(state, state.typed >= TYPE_CHUNKS ? { type: 'next-field' } : { type: 'type', all: false });
      } else return;
    }
  };
  drive();
  state = practiceReducer(state, { type: 'turn' });
  drive();
  state = practiceReducer(state, { type: 'press-submit' });
  seen.push(state);
  state = practiceReducer(state, { type: 'submitted' });
  seen.push(state);
  return seen;
}

describe('the practice fill', () => {
  it('fills from a sample that is a real profile', () => {
    expect(AutofillProfileSchema.safeParse(SAMPLE_PROFILE).success).toBe(true);
    expect(SAMPLE_PROFILE.links.linkedin).toBe('');
  });

  it('makes only reports the content script could send, through both pages and the Submit', () => {
    const states = playedOut();
    expect(states.length).toBeGreaterThan(40);
    for (const state of states) {
      if (state.phase === null) continue;
      const report = reportOf(state.step, state.phase, state.fields, state.revision);
      expect(FrameReportSchema.safeParse(report).success).toBe(true);
    }
    const last = states.at(-1)!;
    expect(last.submitted).toBe(true);
    expect(last.fields.first.value).toBe('Jordan');
    expect(last.fields.whyFit.value).toBe(TUTORIAL_COPY.practice.draft);
  });

  it('ends the rows as the real fill defaults do', () => {
    const fields = filled(2, filled(1));
    const rows = new Map(PRACTICE_FIELDS.map((field) => [field.key, rowOf(field, fields[field.key])]));
    expect(rows.get('first')).toMatchObject({ status: 'verified', provenance: 'profile', reason: 'ok', wrote: true });
    expect(rows.get('whyFit')).toMatchObject({ status: 'filled', provenance: 'llm-draft', reason: 'llm-draft-written' });
    for (const key of ['gender', 'veteran'] as const) {
      expect(fields[key].value).toBe(TUTORIAL_COPY.posting.decline);
      expect(rows.get(key)).toMatchObject({ status: 'verified', provenance: 'rule', reason: 'eeo-decline-default' });
    }
    expect(rows.get('coverLetter')).toMatchObject({ status: 'verified', reason: 'cover-letter-written' });
    // The sample has no LinkedIn: an empty circle, never "needs you".
    expect(rows.get('linkedin')).toMatchObject({ status: 'flagged', reason: 'no-profile-value', needsUserAction: false });
  });

  it('leaves the resume and the letter out without a resume, and Attach makes the resume the person\'s', () => {
    const values = valuesOf(SAMPLE_PROFILE, null, null);
    expect([values.resume, values.coverLetter]).toEqual(['', '']);
    const fields = emptyFields();
    expect(rowOf(fieldOf('resume'), fields.resume)).toMatchObject({ status: 'flagged', reason: 'resume-unavailable' });
    expect(rowOf(fieldOf('coverLetter'), fields.coverLetter)).toMatchObject({ reason: 'cover-letter-unavailable' });
    const attached = rowOf(fieldOf('resume'), { value: TUTORIAL_COPY.posting.practiceFile, by: 'person' });
    expect(attached).toMatchObject({ status: 'verified', detail: { filledByYou: true } });
  });

  it('counts the required fields left, and holds Continue while one is', () => {
    const fields = filled(1);
    expect(requiredLeft(fields, 1)).toBe(0);
    const cleared = { ...fields, phone: { value: '', by: 'person' as const } };
    expect(requiredLeft(cleared, 1)).toBe(1);
    const rest: FillPhase = { kind: 'rest', pressed: false };
    expect(reportOf(1, rest, cleared, 1).buttons).toEqual({ final: 'not-final', next: true, submit: false, requiredLeft: 1 });
    expect(reportOf(1, rest, fields, 1).buttons).toEqual({ final: 'not-final', next: true, submit: false });
    expect(reportOf(2, { kind: 'rest', pressed: true }, filled(2), 1).buttons)
      .toEqual({ final: 'final', next: false, submit: true, pressed: 'submit' });
  });

  it("writes the account's email where the profile has none", () => {
    const profile = { ...SAMPLE_PROFILE, contact: { ...SAMPLE_PROFILE.contact, email: '' } };
    expect(valuesOf(profile, 'account@example.com', null).email).toBe('account@example.com');
    expect(valuesOf(SAMPLE_PROFILE, 'account@example.com', null).email).toBe('jordan.lee@example.com');
  });

  it('measures the profile over the set-up items, the history and a resume', () => {
    const full = { ...SAMPLE_PROFILE, experience: [{ id: 'exp-1', company: 'Contoso', title: 'Analyst',
      location: { city: '', region: '', country: null }, startDate: null, endDate: null, current: true, description: '',
      ...blankEmployerDetails() }] };
    expect(completeness(full, null, true)).toBe(100);
    const noPhone = { ...full, contact: { ...full.contact, phone: { ...full.contact.phone, number: '' } } };
    expect(completeness(noPhone, null, true)).toBe(88);
    expect(completeness(EMPTY_AUTOFILL_PROFILE, null, false)).toBe(0);
  });

  it('names a degree by its type, else by its level where the profile knows only the level', () => {
    expect(degreeOf({ level: 'bachelor', type: 'BS', field: 'Statistics' })).toBe('BS Statistics');
    expect(degreeOf({ level: 'master', type: 'MBA', field: '' })).toBe('MBA');
    expect(degreeOf({ level: 'bachelor', type: '', field: 'Statistics' })).toBe("Bachelor's in Statistics");
    expect(degreeOf({ level: 'doctorate', type: ' ', field: '' })).toBe('Doctorate');
    expect(degreeOf({ level: 'other', type: '', field: 'Design' })).toBe('Design');
    expect(degreeOf({ level: 'other', type: '', field: '' })).toBe('');
    const levelOnly = { ...SAMPLE_PROFILE, education: [{ ...SAMPLE_PROFILE.education[0]!,
      degree: { level: 'associate' as const, type: '', field: '' } }] };
    expect(valuesOf(levelOnly, null, null).degree).toBe('Associate');
  });

  it("keeps the person's own answers when the fill starts", () => {
    let state = practiceReducer(initialPractice(), { type: 'input', key: 'first', value: 'Sam', by: 'person' });
    state = practiceReducer(state, { type: 'start' });
    state = practiceReducer(state, { type: 'scanned', plan: sampleValues() });
    expect(state.phase).toMatchObject({ kind: 'fill', current: 'last' satisfies PracticeKey });
    expect(state.fields.first).toEqual({ value: 'Sam', by: 'person' });
  });
});
