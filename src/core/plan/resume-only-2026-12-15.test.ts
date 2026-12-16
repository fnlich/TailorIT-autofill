/*
 * 2026-12-15 (review; the owner: "For autofill, It won't use Skills and description on each role on work experience on
 * profiles. They will be fetched from resume."): the person's skills and a role's description
 * (categories.ts RESUME_ONLY_CATEGORIES) come only from the run's resume. A saved answer never fills them (it names no
 * resume, and a description saved once, keyed by its label alone, would fill every role), Save my answer is never
 * offered on them, and the N/A an instruction asks for never fills them (the run's resume giving none, or none read for
 * now, is not the person having none): the skills stay for TailorIT's AI, a role's description for the person. The
 * years with something keep their saved answer.
 * Undo proofs: each `it` names the rule whose removal fails it.
 */
import { describe, expect, it } from 'vitest';
import { normalizeLabel } from '../text/normalize';
import type { FieldSpec } from '../types/field';
import type { Profile } from '../types/profile';
import type { SavedAnswer } from '../types/saved';
import { fieldOf, goldenProfile, planOf, specOf } from './plan.testkit';

const JOB = (block: number) => ({ id: 'experience', block });

/** A global saved answer to `spec`, by its exact key. */
function savedFor(spec: FieldSpec, answer: SavedAnswer['answer']): SavedAnswer {
  return { id: `saved-${spec.baseKey}`, labelKey: normalizeLabel(spec.label), optionSetHash: spec.optionSetHash,
    kind: spec.kind, scope: { kind: 'global' }, question: spec.label, answer, updatedAt: 1 };
}

/** The profile the planner hands the core: the run's resume's skills, and its description of each role
 *  ("Resume role 0", …), or none. */
function runProfile(skills: string[], described: boolean): Profile {
  const golden = goldenProfile();
  return { ...golden, skills, experience: golden.experience.map((entry, at) => ({ ...entry,
    description: described ? `Resume role ${at}` : '' })) };
}

describe('a saved answer never fills the person’s skills or a role’s description (2026-12-15)', () => {
  // Undo proof: drop `RESUME_ONLY_CATEGORIES.has(category)` from resolve.ts's saved-answer lookup and the saved answers
  // win (planned as saved, and blocked by the Guard): no write of the resume's skills or descriptions.
  it('fills the run’s resume’s skills and each role’s own description over a saved answer to the same label', () => {
    const skills = specOf('Skills', 'textarea');
    const roles = [0, 1].map((block) => specOf('Description', 'textarea', { section: JOB(block) }));
    const saved = [savedFor(skills, { kind: 'text', text: 'Python, Django' }),
      savedFor(roles[0]!, { kind: 'text', text: 'Role one text' })];
    const output = planOf([skills, ...roles], { profile: runProfile(['Go', 'Rust'], true), savedAnswers: saved });
    const filled = fieldOf(output, skills);
    expect(filled.write?.value).toEqual({ kind: 'text', text: 'Go, Rust' });
    expect(filled.write?.origin.provenance).toBe('profile');
    roles.forEach((role, at) => {
      const { write, row } = fieldOf(output, role);
      expect(row.category).toBe('experience.description');
      expect(write?.value, `role ${at}`).toEqual({ kind: 'text', text: `Resume role ${at}` });
      expect(write?.origin, `role ${at}`).toEqual({ provenance: 'profile', path: `experience[${at}].description` });
    });
  });

  // Undo proof: the same; the saved answer is then planned in their place (the Guard blocks it), and nothing is asked
  // of TailorIT's AI.
  it('leaves the skills for TailorIT’s AI where the run’s resume gives none, never the saved answer', () => {
    const skills = specOf('Skills', 'textarea');
    const output = planOf([skills], { profile: runProfile([], false),
      savedAnswers: [savedFor(skills, { kind: 'text', text: 'Python, Django' })] });
    expect(fieldOf(output, skills).write).toBeUndefined();
    expect(output.awaiting).toEqual([skills.key]);
    expect((output.ask?.answers ?? []).map((item) => item.key)).toEqual([skills.key]);
  });

  // 2026-12-16 (review; the lead's D1b): the years with a skill take none either (resolver/submitted.ts restsOnResume:
  // a skill question by its words), and wait for TailorIT's AI; the years as a title still take the person's saved
  // answer. Undo proof: look the saved answer up whatever restsOnResume says (resolve.ts) and Kafka's "Yes" is written.
  it('fills the years with a skill from no saved answer; the years as a title still from one', () => {
    const years = specOf('Do you have 3+ years of experience with Kafka?', 'radio', { optionLabels: ['Yes', 'No'] });
    const chef = specOf('Do you have 5+ years of experience as a Pastry Chef?', 'radio',
      { optionLabels: ['Yes', 'No'] });
    const output = planOf([years, chef], { profile: runProfile(['Go'], false),
      savedAnswers: [savedFor(years, { kind: 'options', labels: ['Yes'] }),
        savedFor(chef, { kind: 'options', labels: ['No'] })] });
    expect(fieldOf(output, years).row.category).toBe('experience.yearsIn');
    expect(fieldOf(output, years).write).toBeUndefined();
    expect(output.awaiting).toContain(years.key);
    expect(fieldOf(output, chef).write?.origin)
      .toEqual({ provenance: 'saved', savedAnswerId: `saved-${chef.baseKey}` });
  });
});

describe('Save my answer is never offered on the person’s skills or a role’s description (2026-12-15)', () => {
  // Undo proof: check the class alone in frame.ts savableField (CLASS_POLICIES, as before) and the skills, the
  // experience with Kafka and the role's description are savable.
  it('names none of them savable, and still the questions the profile answers', () => {
    const skills = specOf('Skills', 'textarea', { required: true });
    const kafka = specOf('Do you have experience with Kafka?', 'radio',
      { optionLabels: ['Yes', 'No'], required: true });
    const role = specOf('Description', 'textarea', { required: true, section: JOB(0) });
    const years = specOf('Do you have 3+ years of experience with Kafka?', 'radio', { optionLabels: ['Yes', 'No'] });
    const chef = specOf('Do you have 5+ years of experience as a Pastry Chef?', 'radio',
      { optionLabels: ['Yes', 'No'] });
    const office = specOf('Which of our offices would you visit first?', 'text');
    const output = planOf([skills, kafka, role, years, chef, office], { profile: runProfile([], false) });
    expect(fieldOf(output, skills).row.category).toBe('skills.list');
    expect(fieldOf(output, kafka).row.category).toBe('skills.experienceWith');
    expect(fieldOf(output, role).row).toMatchObject({ category: 'experience.description', status: 'flagged' });
    // 2026-12-16 (review; the lead's D1b): nor the years with a skill, by the field's words (frame.ts savableField
    // reads restsOnResume); the years as a title still are.
    for (const spec of [skills, kafka, role, years]) expect(output.savable ?? [], spec.label).not.toContain(spec.key);
    expect(output.savable).toEqual([chef.key, office.key]);
  });
});

describe('the N/A an instruction asks for never fills the person’s skills or a role’s description (2026-12-15)', () => {
  // Undo proof: drop `!RESUME_ONLY_CATEGORIES.has(category)` from resolve.ts's placeholder step and both are planned
  // as N/A (blocked by the Guard): the skills are never asked of TailorIT's AI, and the role's row is blocked.
  it('asks TailorIT’s AI for the skills, and leaves a role’s description for the person', () => {
    const skills = specOf('Skills (if none, type N/A)', 'textarea', { required: true });
    const role = specOf('Description (type N/A if none)', 'textarea', { required: true, section: JOB(0) });
    const output = planOf([skills, role], { profile: runProfile([], false) });
    expect(fieldOf(output, skills).write).toBeUndefined();
    expect(fieldOf(output, skills).row).toMatchObject({ category: 'skills.list', reason: 'no-profile-value' });
    expect((output.ask?.answers ?? []).map((item) => item.key)).toEqual([skills.key]);
    expect(output.awaiting).toEqual([skills.key]);
    expect(fieldOf(output, role).write).toBeUndefined();
    expect(fieldOf(output, role).row).toMatchObject({ category: 'experience.description', status: 'flagged',
      reason: 'no-profile-value' });
  });

  it('still types it into another profile box whose own words ask for it', () => {
    const golden = goldenProfile();
    const profile = { ...golden, links: { ...golden.links, telegram: '' } };
    const telegram = specOf('Telegram (If you don\'t have one, type N/A)', 'text', { required: true });
    expect(fieldOf(planOf([telegram], { profile }), telegram).write).toMatchObject({
      value: { kind: 'text', text: 'N/A' }, origin: { provenance: 'rule', ruleId: 'placeholder.no-profile' } });
  });
});
