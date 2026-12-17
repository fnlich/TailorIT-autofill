/*
 * 2026-12-16 (docs/SPEC-AMENDMENTS.md §64, the owner: "user can set on extension advanced settings: 1. workday -
 * workday apply method: manually, autofill on workday - when skills input is filled by tailorit autofill: always(if
 * exists, refilled), if empty, if empty and only required, leave - when each job description is filled by tailorit
 * autofill: always(if exists, refilled), if empty, if empty and only required, leave 2. ultipro/oraclecloud - ..."):
 * TailorIT's own fill of a skills box and each job's description box under the person's choice for the run's platform
 * (PlanInput.fillWhen, frame.ts advancedKept). The engine's fillers read the same choice off the page
 * (engine/src/fill/methods/fill-when.ts: test/engine-fill-when.test.ts).
 * Undo proofs: each `it` names the rule whose removal fails it.
 */
import { describe, expect, it } from 'vitest';
import type { FieldSpec } from '../types/field';
import type { Profile } from '../types/profile';
import type { FillWhen, PlatformFillChoices } from '../types/settings';
import { fieldOf, goldenProfile, planOf, specOf } from './plan.testkit';

const JOB = (block: number) => ({ id: 'experience', block });

/** The profile the planner hands the core: the run's resume's skills, and its description of each role. */
function runProfile(): Profile {
  const golden = goldenProfile();
  return { ...golden, skills: ['Go', 'Rust'], experience: golden.experience.map((entry, at) => ({ ...entry,
    description: `Resume role ${at}` })) };
}

const skillsBox = (extra: Partial<FieldSpec> = {}) => specOf('Skills', 'textarea', extra);
const roleBox = (extra: Partial<FieldSpec> = {}) => specOf('Description', 'textarea', { section: JOB(0), ...extra });
const holding = (text: string) => ({ current: { kind: 'text' as const, text } });

/** The plan of one box under `when` for both parts. */
function planned(spec: FieldSpec, when: FillWhen | undefined) {
  const fillWhen: PlatformFillChoices | undefined = when === undefined ? undefined
    : { skills: when, descriptions: when };
  return fieldOf(planOf([spec], { profile: runProfile(), ...(fillWhen === undefined ? {} : { fillWhen }) }), spec);
}

describe('a skills box and a job’s description under the Advanced settings (2026-12-16)', () => {
  // Under Always each box is planned as before: an empty one filled, one the page holds as the planner always plans it
  // (it keeps a text box a page filled, but a role's description in a block assigned its entry: fromAssignedBlock; the
  // engine's filler is the one that refills a box: fill-when.ts).
  it('plans them as before under Always, and without a choice', () => {
    for (const when of [undefined, 'always'] as const) {
      expect(planned(skillsBox(), when).write?.value, `skills ${when}`).toEqual({ kind: 'text', text: 'Go, Rust' });
      expect(planned(roleBox(), when).write?.value).toEqual({ kind: 'text', text: 'Resume role 0' });
    }
    for (const spec of [skillsBox(holding('Excel')), roleBox(holding('Parsed text'))]) {
      expect(planned(spec, 'always')).toEqual(planned(spec, undefined));
      expect(planned(spec, 'always').row.reason).not.toBe('advanced-setting');
    }
  });

  it('keeps what a box holds under every other choice: nothing written over it', () => {
    for (const when of ['empty', 'empty-required', 'never'] as const) {
      for (const spec of [skillsBox(holding('Excel')), roleBox(holding('My own words')),
        skillsBox({ ...holding('Excel'), required: true }), roleBox({ ...holding('Mine'), required: true })]) {
        const { write, row } = planned(spec, when);
        expect(write, `${spec.label} ${when}`).toBeUndefined();
        expect(row, `${spec.label} ${when}`).toMatchObject({ status: 'skipped', reason: 'advanced-setting',
          needsUserAction: false });
      }
    }
  });

  it('fills an empty box under Only when empty, required or not', () => {
    for (const required of [false, true]) {
      expect(planned(skillsBox({ required }), 'empty').write?.value).toEqual({ kind: 'text', text: 'Go, Rust' });
      expect(planned(roleBox({ required }), 'empty').write?.value).toEqual({ kind: 'text', text: 'Resume role 0' });
    }
  });

  it('fills an empty box under Only when empty and required where the form requires it, else skips it', () => {
    expect(planned(skillsBox({ required: true }), 'empty-required').write?.value)
      .toEqual({ kind: 'text', text: 'Go, Rust' });
    expect(planned(roleBox({ required: true }), 'empty-required').write?.value)
      .toEqual({ kind: 'text', text: 'Resume role 0' });
    for (const spec of [skillsBox(), roleBox()]) {
      const { write, row } = planned(spec, 'empty-required');
      expect(write).toBeUndefined();
      expect(row).toMatchObject({ status: 'skipped', reason: 'advanced-setting', needsUserAction: false });
    }
  });

  it('leaves an empty box to the person under Never: flagged where the form requires it, and asks the AI nothing', () => {
    for (const required of [false, true]) {
      for (const spec of [skillsBox({ required }), roleBox({ required })]) {
        const output = planOf([spec], { profile: { ...runProfile(), skills: [] },
          fillWhen: { skills: 'never', descriptions: 'never' } });
        const { write, row } = fieldOf(output, spec);
        expect(write).toBeUndefined();
        expect(row).toMatchObject({ status: required ? 'flagged' : 'skipped', reason: 'advanced-setting',
          needsUserAction: required });
        // No resume skills: under Always the skills would wait for TailorIT's AI; under Never nothing is asked.
        expect(output.ask?.answers ?? []).toEqual([]);
        expect(output.awaiting).toEqual([]);
      }
    }
  });

  // Undo proof: drop the advancedKept call from frame.ts planOne and the role's description is written.
  it('reads each part apart, and never another question', () => {
    const skills = skillsBox();
    const role = roleBox(holding('Parsed'));
    const city = specOf('City', 'text');
    const output = planOf([skills, role, city], { profile: runProfile(),
      fillWhen: { skills: 'always', descriptions: 'never' } });
    expect(fieldOf(output, skills).write?.value).toEqual({ kind: 'text', text: 'Go, Rust' });
    expect(fieldOf(output, role).write).toBeUndefined();
    expect(fieldOf(output, role).row.reason).toBe('advanced-setting');
    expect(fieldOf(output, city).write).toBeDefined();
  });
});
