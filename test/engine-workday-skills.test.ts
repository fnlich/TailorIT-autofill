/*
 * Workday's skills, 2026-12-16 (engine/README.md "Changes since v4.0"; the owner: "You should use skills and soft
 * skills in resume. Currently there is some skills that is not mentioned on skills on my resume on workday. Double
 * check it and fix it", "You don't need to write 30 all. you should use only skills in resume"): whether a skill a page
 * shows (a search's result, a chosen pill) is one the resume names (engine/src/fill/methods/same-skill.ts), which the
 * engine's Workday filler reads to choose a result and to keep a pill. The page's part is in
 * src/adapters/workday/engine-skills.browser.test.ts.
 */
import { describe, expect, it } from 'vitest';

/** An engine module that reads nothing but plain data (a page script the tools' typecheck does not read): imported. */
const SAME_SKILL = '../engine/src/fill/methods/same-skill.ts';

interface SameSkill {
  isSameSkill(shown: unknown, skill: unknown): boolean;
  pickSameSkillOption<T extends { textContent?: string | null }>(skill: unknown, options: readonly T[]): T | null;
}
const load = async () => await import(/* @vite-ignore */ SAME_SKILL) as SameSkill;

describe('a skill the page shows is the resume’s skill', () => {
  it('when it is the same words, case, spaces and Workday’s marks aside', async () => {
    const { isSameSkill } = await load();
    for (const [shown, skill] of [['Python', 'Python'], ['python', 'Python'], ['  Project   Management ', 'Project Management'],
      ['Python (Suggested)', 'Python'], ['PythonPython', 'Python'], ['Python Python', 'Python'], ['Node.js', 'Node.js'],
      ['C++', 'C++'], ['C#', 'C#'], ['.NET', '.NET'], ['Customer Service.', 'Customer Service']]) {
      expect(isSameSkill(shown, skill), `${shown} / ${skill}`).toBe(true);
    }
  });

  it('when it is the same name with a note, or a name with its own abbreviation', async () => {
    const { isSameSkill } = await load();
    for (const [shown, skill] of [['Python (Programming Language)', 'Python'], ['Amazon Web Services (AWS)', 'AWS'],
      ['Amazon Web Services (AWS)', 'Amazon Web Services'], ['AWS', 'Amazon Web Services (AWS)'],
      ['Structured Query Language (SQL)', 'SQL'], ['Customer Relationship Management (CRM)', 'CRM'],
      ['Amazon Web Services (AWS) (Suggested)', 'AWS']]) {
      expect(isSameSkill(shown, skill), `${shown} / ${skill}`).toBe(true);
    }
  });

  it('never when it only contains the skill, is contained in it, or is a near spelling', async () => {
    const { isSameSkill } = await load();
    for (const [shown, skill] of [['Microsoft SQL Server', 'SQL'], ['Agile Project Management', 'Project Management'],
      ['Java', 'JavaScript'], ['JavaScript', 'Java'], ['C', 'C++'], ['C++', 'C#'], ['Pythons', 'Python'],
      ['Customer Service Management', 'Customer Service'], ['Excel (Suggested)', 'Python'], ['', 'Python'],
      ['Python', ''], ['Amazon (Retail)', 'AWS'], ['Amazon Web Services (Cloud)', 'AWS']]) {
      expect(isSameSkill(shown, skill), `${shown} / ${skill}`).toBe(false);
    }
  });

  it('chooses the result of the same name first, else one that is the skill, else none', async () => {
    const { pickSameSkillOption } = await load();
    const option = (text: string) => ({ textContent: text });
    const results = [option('Microsoft SQL Server'), option('SQL (Structured Query Language)'), option('SQL'),
      option('NoSQL')];
    expect(pickSameSkillOption('SQL', results)).toBe(results[2]);
    expect(pickSameSkillOption('SQL', results.filter((each) => each.textContent !== 'SQL'))).toBe(results[1]);
    expect(pickSameSkillOption('SQL', [option('Microsoft SQL Server'), option('NoSQL')])).toBeNull();
    expect(pickSameSkillOption('', results)).toBeNull();
  });
});
