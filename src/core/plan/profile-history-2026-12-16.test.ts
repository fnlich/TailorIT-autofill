/*
 * 2026-12-16, the owner's Paylocity report (three screenshots of Work History 1 to 3; "Company Phone Number" held the
 * same number in every group): the employer's phone, labelled so, in a box whose id only says it is a phone, is the
 * job's (classifyRules MORE_PRECISE_THAN), never the person's own. The groups themselves:
 * adapters/paylocity/work-history.browser.test.ts.
 *
 * The same day ("May MeridianLink contact your CURRENT or MOST RECENT employer? This question will be matched to `May
 * we contact this employer?` answer of employer details on last position"): the company asking in place of "we", and
 * two times joined (labelRules CONTACT_ASKER, CONTACT_TARGET), answered by the current job's answer, else the most
 * recent job's (values.ts employerDetailEntry, CURRENT_OR_RECENT), left where it holds none.
 */
import { describe, expect, it } from 'vitest';
import { canonicalizeProfile } from '../profile/canonicalize';
import type { FieldKind } from '../enums';
import type { FieldSpec } from '../types/field';
import type { Profile } from '../types/profile';
import { fieldOf, goldenWire, NOW, planOf, specOf, vocab } from './plan.testkit';

/** The golden profile whose current job names its own phone. Made-up values only. */
function withJobPhone(): Profile {
  const wire = goldenWire();
  wire.profile.experience = wire.profile.experience.map((job, index) =>
    (index === 0 ? { ...job, phone: '+1 303 555 0188' } : job));
  return canonicalizeProfile(wire.profile, wire.sensitive, vocab, NOW).profile;
}

describe('the employer\'s phone by its label, whatever its id says', () => {
  it('a job block\'s "Company Phone Number" whose id says phone is the job\'s phone', () => {
    const spec = specOf('Company Phone Number', 'text', { platform: 'paylocity', section: { id: 'experience', block: 0 },
      idAttr: 'workHistory.phone.0' });
    const out = planOf([spec], { profile: withJobPhone() });
    const field = fieldOf(out, spec);
    expect(field.row.category).toBe('experience.phone');
    expect(field.write?.value).toMatchObject({ kind: 'text' });
    expect(JSON.stringify(field.write?.value)).toMatch(/303/);
    expect(JSON.stringify(field.write?.value)).not.toMatch(/512/); // the person's own number
  });

  it('outside a block it is still the employer\'s (the latest job\'s), never the person\'s own', () => {
    const spec = specOf('Company Phone Number', 'text', { platform: 'paylocity', section: { id: 'work-history' },
      idAttr: 'workHistory.phone.1' });
    const field = fieldOf(planOf([spec], { profile: withJobPhone() }), spec);
    expect(field.row.category).toBe('experience.phone');
    expect(JSON.stringify(field.write?.value ?? null)).not.toMatch(/512/);
  });

  it('a phone the label names as the person\'s stays the person\'s', () => {
    const spec = specOf('Phone Number', 'text', { platform: 'paylocity', idAttr: 'public-site-phone' });
    const field = fieldOf(planOf([spec], { profile: withJobPhone() }), spec);
    expect(field.row.category).toBe('contact.phone');
    expect(JSON.stringify(field.write?.value)).toMatch(/512/);
  });
});

/** The golden profile (Quillfeather Labs, current; Marrowgate Systems before it) with each job's may-we-contact answer,
 *  and every job ended where `ended`. */
function withMayContact(answers: readonly (boolean | null)[], ended = false): Profile {
  const wire = goldenWire();
  wire.profile.experience = wire.profile.experience.map((job, index) => ({ ...job, mayContact: answers[index] ?? null,
    ...(ended ? { current: false, endDate: job.endDate ?? '2026-08' } : {}) }));
  return canonicalizeProfile(wire.profile, wire.sensitive, vocab, NOW).profile;
}

const MERIDIANLINK = 'May MeridianLink contact your CURRENT or MOST RECENT employer?';
const CHOICES: ReadonlyArray<readonly [FieldKind, readonly string[]]> = [['select', ['--', 'Yes', 'No']],
  ['radio', ['Yes', 'No']]];

/** The plan of `label` asked as `kind` with `optionLabels`, on `profile`. */
function asked(label: string, kind: FieldKind, optionLabels: readonly string[], profile: Profile) {
  const spec = specOf(label, kind, { platform: 'greenhouse', optionLabels: [...optionLabels] });
  const out = planOf([spec], { profile });
  return { ...fieldOf(out, spec), ai: out.awaiting.includes(spec.key) };
}

describe('"May <company> contact your current or most recent employer?" (the owner, 2026-12-16)', () => {
  it('is the latest job\'s "May we contact this employer?" answer, Yes or No, never the AI\'s', () => {
    for (const [kind, options] of CHOICES) {
      for (const [answer, chosen] of [[true, 'Yes'], [false, 'No']] as const) {
        const field = asked(MERIDIANLINK, kind, options, withMayContact([answer, !answer]));
        expect(field.row.category, `${kind} ${answer}`).toBe('experience.mayContact');
        expect(field.write?.value, `${kind} ${answer}`).toMatchObject({ kind: 'option', cleanLabel: chosen });
        expect(field.write?.origin, `${kind} ${answer}`).toMatchObject({ provenance: 'profile',
          path: 'experience[0].mayContact' });
      }
    }
  });

  it('is left for the person where the latest job holds no answer, whatever the earlier one says', () => {
    for (const [kind, options] of CHOICES) {
      const field = asked(MERIDIANLINK, kind, options, withMayContact([null, true]));
      expect(field.row.category).toBe('experience.mayContact');
      expect(field.write).toBeUndefined();
      expect(field.ai).toBe(false);
      expect(field.row.reason).toBe('no-profile-value');
    }
  });

  it('takes the most recent job where none is current', () => {
    const field = asked(MERIDIANLINK, 'select', ['--', 'Yes', 'No'], withMayContact([true, false], true));
    expect(field.write?.value).toMatchObject({ kind: 'option', cleanLabel: 'Yes' });
    expect(field.write?.origin).toMatchObject({ path: 'experience[0].mayContact' });
  });

  it('reads the other wordings of the same question, and a previous employer\'s stays the previous job\'s', () => {
    const profile = withMayContact([true, false]);
    for (const label of ['May we contact your current or most recent employer?',
      'May Acme Corp contact your current employer?', 'Can we contact your current/most recent employer?',
      'May we contact your present or last employer?']) {
      const field = asked(label, 'select', ['--', 'Yes', 'No'], profile);
      expect(field.row.category, label).toBe('experience.mayContact');
      expect(field.write?.value, label).toMatchObject({ cleanLabel: 'Yes' });
    }
    const previous = asked('May we contact your previous employer?', 'select', ['--', 'Yes', 'No'], profile);
    expect(previous.write?.value).toMatchObject({ cleanLabel: 'No' });
    expect(previous.write?.origin).toMatchObject({ path: 'experience[1].mayContact' });
  });

  it('never reads a question about contacting the person', () => {
    for (const label of ['May we contact you by text message?', 'Can you contact your current employer for a letter?']) {
      expect(asked(label, 'select', ['--', 'Yes', 'No'], withMayContact([true])).row.category, label)
        .not.toBe('experience.mayContact');
    }
  });
});

/** The golden profile with the two screening answers of 2026-12-16 as `answer` (TailorIT's sensitive part). */
function withScreening(answer: 'yes' | 'no' | 'unset' | 'declined'): Profile {
  const wire = goldenWire();
  const sent = answer === 'unset' ? { state: 'not_provided' as const } : answer === 'declined'
    ? { state: 'declined' as const } : { state: 'value' as const, value: answer === 'yes' };
  wire.sensitive.legal = { ...wire.sensitive.legal, terminated: sent, conflictOfInterest: sent };
  return canonicalizeProfile(wire.profile, wire.sensitive, vocab, NOW).profile;
}

/** The plan of a Yes/No question, the posting at Example Employer. */
function screened(label: string, profile: Profile, kind: FieldKind = 'radio') {
  const spec = specOf(label, kind, { platform: 'greenhouse', ...(kind === 'radio' ? { optionLabels: ['Yes', 'No'] } : {}) });
  const out = planOf([spec], { profile, posting: { company: 'Example Employer', location: 'Remote, US' } });
  return { ...fieldOf(out, spec), ai: out.awaiting.includes(spec.key) };
}

const TERMINATED = ['Have you ever been terminated from or asked to leave any previous position?',
  'Have you ever been fired or asked to resign to avoid being fired from a job?',
  'Have you ever been discharged or asked to resign from any job?', 'Were you ever fired?',
  'Have you ever resigned in lieu of termination?'];
const CONFLICT = ['Do you have any potential conflicts of interest or outside activities that could affect—or appear '
  + 'to affect— your work at MeridianLink?', 'Are you aware of any conflict of interest?',
'Do you have any outside business activities?'];

describe('fired or asked to resign, and a conflict of interest, from the profile (the owner, 2026-12-16)', () => {
  it('reads the answers from the sensitive part, and none from a copy older than them', () => {
    expect(withScreening('yes').screening).toMatchObject({ terminated: { kind: 'value', value: true },
      conflictOfInterest: { kind: 'value', value: true } });
    expect(withScreening('declined').screening.terminated).toEqual({ kind: 'decline' });
    const older = goldenWire();
    const { terminated: _t, conflictOfInterest: _c, ...legal } = older.sensitive.legal;
    older.sensitive.legal = legal as typeof older.sensitive.legal;
    const profile = canonicalizeProfile(older.profile, older.sensitive, vocab, NOW).profile;
    expect(profile.screening.terminated).toBeUndefined();
    expect(profile.screening.conflictOfInterest).toBeUndefined();
  });

  it('answers each wording Yes or No as the profile says, a lone box ticked for Yes', () => {
    for (const [label, category] of [...TERMINATED.map((each) => [each, 'screening.terminated'] as const),
      ...CONFLICT.map((each) => [each, 'screening.conflictOfInterest'] as const)]) {
      for (const [answer, chosen] of [['no', 'No'], ['yes', 'Yes']] as const) {
        const field = screened(label, withScreening(answer));
        expect(field.row.category, label).toBe(category);
        expect(field.write?.value, `${label} ${answer}`).toMatchObject({ kind: 'option', cleanLabel: chosen });
        expect(field.write?.origin, label).toMatchObject({ provenance: 'profile' });
      }
      expect(screened(label, withScreening('yes'), 'checkbox').write?.value, label).toEqual({ kind: 'check' });
      expect(screened(label, withScreening('no'), 'checkbox').write, label).toBeUndefined();
    }
  });

  it('leaves them for the person, never the AI, where the profile holds no answer or declines', () => {
    for (const label of [...TERMINATED, ...CONFLICT]) {
      for (const answer of ['unset', 'declined'] as const) {
        const field = screened(label, withScreening(answer));
        expect(field.write, `${label} ${answer}`).toBeUndefined();
        expect(field.ai, `${label} ${answer}`).toBe(false);
      }
    }
  });

  it('a Yes never answers a question about the company applied to, which the person answers; a No does', () => {
    for (const label of ['Have you ever been terminated from employment with Example Employer?',
      'Have you ever been fired by this company?', 'Were you ever asked to resign from a position with us?']) {
      const yes = screened(label, withScreening('yes'));
      expect(yes.row.category, label).toBe('screening.terminated');
      expect(yes.write, label).toBeUndefined();
      expect(yes.ai, label).toBe(false);
      expect(screened(label, withScreening('no')).write?.value, label).toMatchObject({ cleanLabel: 'No' });
    }
  });

  it('a Yes answers a question about any kind of conflict, never one about one kind; a No answers both', () => {
    const anyKind = ['Do you have any potential conflicts of interest or outside activities that could affect—or appear '
      + 'to affect— your work at MeridianLink?', 'Are you aware of any conflict of interest?',
    'Is there anything that could create a conflict with your duties at Example Employer?'];
    const oneKind = ['Outside Employment: Do you have any outside employment or consulting arrangements with any potential '
      + 'competitors or companies that may be perceived to conflict with your responsibilities at Xplor?',
    'Do you have any competing business interests?',
    'Do you have a conflict of interest through a financial interest in a supplier?'];
    for (const label of anyKind) {
      expect(screened(label, withScreening('yes')).write?.value, label).toMatchObject({ cleanLabel: 'Yes' });
    }
    for (const label of oneKind) {
      const yes = screened(label, withScreening('yes'));
      expect(yes.row.category, label).toBe('screening.conflictOfInterest');
      expect(yes.write, label).toBeUndefined();
      expect(yes.ai, label).toBe(false);
    }
    for (const label of [...anyKind, ...oneKind]) {
      expect(screened(label, withScreening('no')).write?.value, label).toMatchObject({ cleanLabel: 'No' });
    }
  });

  it('never reads a military discharge, a school\'s dismissal, or a relative at the company as either', () => {
    for (const label of ['Have you ever been discharged from the military?', 'Have you ever been dismissed from a school?',
      'Do you have any relatives employed here that could create a conflict of interest?']) {
      const field = screened(label, withScreening('no'));
      expect(field.row.category, label).not.toBe('screening.terminated');
      expect(field.row.category, label).not.toBe('screening.conflictOfInterest');
    }
  });
});

/** What TailorIT's classifier said of `specs`: it knows no category for any (the answer route is asked next). */
const unclassified = (specs: readonly FieldSpec[]) => ({ verdicts: new Map(), classifications: new Map(specs.map((spec) =>
  [spec.key as string, { key: spec.key, category: null, why: 'unknown-field' as const }])) });

/** Whether a plan asks TailorIT's AI to answer or to draft `spec`. */
const askedOfAi = (out: ReturnType<typeof planOf>, spec: FieldSpec) => (out.ask?.answers ?? [])
  .some((item) => item.key === spec.key) || (out.ask?.drafts ?? []).some((item) => item.key === spec.key);

describe('"this kind of questions" (the owner, 2026-12-16): other wordings, from the profile or left for the person', () => {
  const POSTING = { company: 'Example Employer', location: 'Remote, US' };

  it('answers other wordings of either question from the profile', () => {
    for (const [label, category] of [
      ['Has any employer ever terminated your employment?', 'screening.terminated'],
      ['Please indicate whether you have ever been terminated from a job.', 'screening.terminated'],
      ['Have you ever been involuntarily separated from employment?', 'screening.terminated'],
      ['Termination history: have you ever been fired?', 'screening.terminated'],
      ['Have you ever been separated from a job for cause?', 'screening.terminated'],
      ['Has your employment ever been terminated for cause?', 'screening.terminated'],
      ['Have you been discharged or forced to resign from any position?', 'screening.terminated'],
      ['Is there anything that could create a conflict with your duties at Example Employer?',
        'screening.conflictOfInterest'],
      ['Do you have any competing business interests?', 'screening.conflictOfInterest'],
    ] as const) {
      const field = screened(label, withScreening('no'));
      expect(field.row.category, label).toBe(category);
      expect(field.write?.value, label).toMatchObject({ kind: 'option', cleanLabel: 'No' });
    }
  });

  it('never reads a firing the person did, or words that only look alike, as either', () => {
    // A school's dismissal and a lease's termination keep the way they had (labelRules TERMINATED_NOT).
    for (const label of ['Have you ever terminated an employee?', 'Have you ever fired someone?',
      'Do you have any commitments that would conflict with your work schedule?',
      'Have you ever been dismissed from a school?', 'Was your lease ever terminated early?']) {
      const field = screened(label, withScreening('no'));
      expect(field.row.category, label).toBe('unknown');
      // Theirs as any other question: TailorIT's AI may answer it once its classifier knows no category for it.
      const spec = specOf(label, 'radio', { platform: 'greenhouse', optionLabels: ['Yes', 'No'] });
      expect(askedOfAi(planOf([spec], { profile: withScreening('no'), posting: POSTING, ai: unclassified([spec]) }), spec),
        label).toBe(true);
    }
    for (const label of ['What fired you up about this role?', 'Tell us about a time you had to let go of an idea.',
      'How do you handle conflicts with your work colleagues?', 'What are your outside interests?']) {
      const spec = specOf(label, 'textarea', { platform: 'greenhouse' });
      expect(askedOfAi(planOf([spec], { profile: withScreening('no'), posting: POSTING }), spec), label).toBe(true);
    }
  });

  it('leaves a wording no rule reads for the person: matched by TailorIT, never answered by its AI', () => {
    for (const label of ['Do you have any other business interests that could compete with Example Employer?',
      'Are you engaged in any outside employment?',
      'Do you hold any financial interest in a competitor, supplier or customer of Example Employer?',
      'Have you ever been laid off or asked to leave a position?', 'Please explain any dismissal from employment.']) {
      for (const kind of ['radio', 'text'] as const) {
        const spec = specOf(label, kind, { platform: 'greenhouse', ...(kind === 'radio' ? { optionLabels: ['Yes', 'No'] }
          : {}) });
        const out = planOf([spec], { profile: withScreening('no'), posting: POSTING, ai: unclassified([spec]) });
        expect(askedOfAi(out, spec), `${label} ${kind}`).toBe(false);
        expect(out.writes.find((write) => write.key === spec.key), `${label} ${kind}`).toBeUndefined();
      }
    }
  });

  it('never drafts or answers what more either asks for ("If yes, please explain"), read by a rule or not', () => {
    const section = { id: 'questions' };
    for (const parentLabel of ['Have you ever been terminated from or asked to leave any previous position?',
      'Do you have any potential conflicts of interest or outside activities that could affect your work at Example '
        + 'Employer?', 'Do you have any outside activities?',
      'Do you hold any financial interest in a competitor, supplier or customer of Example Employer?']) {
      for (const kind of ['textarea', 'text'] as const) {
        const parent = { ...specOf(parentLabel, 'radio', { platform: 'greenhouse', section, optionLabels: ['Yes', 'No'] }),
          domOrder: 1 };
        const child = { ...specOf('If yes, please explain.', kind, { platform: 'greenhouse', section }), domOrder: 2 };
        for (const answer of ['yes', 'no'] as const) {
          const first = planOf([parent, child], { profile: withScreening(answer), posting: POSTING });
          const second = planOf([parent, child], { profile: withScreening(answer), posting: POSTING,
            ai: unclassified([parent, child]) });
          expect(askedOfAi(first, child), `${parentLabel} ${kind} ${answer}`).toBe(false);
          expect(askedOfAi(second, child), `${parentLabel} ${kind} ${answer}`).toBe(false);
        }
      }
    }
  });

  it('never answers what more a question no rule read asks for, once the person answered it Yes themselves', () => {
    const section = { id: 'questions' };
    for (const parentLabel of ['Are you engaged in any outside employment?', 'Do you engage in moonlighting?']) {
      for (const childLabel of ['If yes, please explain.', 'Please provide details.']) {
        const parent = { ...specOf(parentLabel, 'radio', { platform: 'greenhouse', section, optionLabels: ['Yes', 'No'] }),
          domOrder: 1, current: { kind: 'selected' as const, labels: ['Yes'] } };
        const child = { ...specOf(childLabel, 'text', { platform: 'greenhouse', section }), domOrder: 2 };
        const out = planOf([parent, child], { profile: withScreening('yes'), posting: POSTING,
          ai: unclassified([parent, child]) });
        expect(askedOfAi(out, child), `${parentLabel} ${childLabel}`).toBe(false);
      }
    }
  });
});
