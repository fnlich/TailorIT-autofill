/*
 * TailorIT's change to the autofill engine's Workday skills (engine/src/sites/myworkday/operations.ts; engine/README.md
 * "Changes since v4.0"), 2026-12-16 (the owner: "Currently there is some skills that is not mentioned on skills on my
 * resume on workday. Double check it and fix it", "you should use only skills in resume"): the skills box keeps the
 * resume's skills alone. removeWorkdaySkillsNotIn removes every other pill (Workday's own, drawn from the résumé it
 * read), one at a time, reading the pills again after each: Workday draws its list again on a removal, and the
 * reference clicked the delete marks of the list it had read once, which were no longer the page's.
 * The pills are shaped as jr6-workday.browser.test.ts's capture shows them (li[data-automation-id=menuItem] >
 * div[data-automation-id=selectedItem] > its DELETE_charm, then p[data-automation-id=promptOption]), in the list the
 * engine's selectors read (constants/site-rules/myworkday.json SELECTED_ITEMS_XP, SEARCH_ROOT_ANCESTOR_XP).
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

interface OperationsModule {
  removeWorkdaySkillsNotIn(searchInput: HTMLInputElement, keep: string[]): Promise<number>;
  getSelectedSkillNames(root: Element | null): string[];
  workdaySkillsWritable(): boolean;
}
/** 2026-12-16 (docs/SPEC-AMENDMENTS.md §64): the Advanced settings as the engine reads them, and a job row's field. */
interface FillWhenModule {
  setFillChoices(value: unknown): void;
  holdDescriptions(rows: ReadonlyArray<{ title: string; company: string; description: string }>): void;
}
interface AnswerModule {
  descriptionPlan(childRule: unknown, record: Record<string, unknown>): { skip: boolean; record: Record<string, unknown> };
  findValueInRecord(label: string, record: Record<string, unknown>): unknown;
}

/** A page script the tools' typecheck does not read (a glob: Vite finds the module, and what it imports, before the
 *  tests run). */
const ENGINE = import.meta.glob(['../../../engine/src/sites/myworkday/operations.ts',
  '../../../engine/src/fill/methods/fill-when.ts', '../../../engine/src/fill/methods/answer.ts']);
const operations = async () => await ENGINE['../../../engine/src/sites/myworkday/operations.ts']!() as OperationsModule;
const fillWhen = async () => await ENGINE['../../../engine/src/fill/methods/fill-when.ts']!() as FillWhenModule;
const answer = async () => await ENGINE['../../../engine/src/fill/methods/answer.ts']!() as AnswerModule;

beforeAll(() => {
  // The engine's port, which nothing here asks anything of.
  const port = { name: 'tia-engine', onMessage: { addListener: () => undefined },
    onDisconnect: { addListener: () => undefined }, postMessage: () => undefined, disconnect: () => undefined };
  vi.stubGlobal('chrome', { runtime: { id: 'tailorit-test', connect: () => port,
    getManifest: () => ({ version: '4.0.0' }), lastError: undefined } });
});

const mounted: HTMLElement[] = [];
afterEach(() => {
  for (const element of mounted.splice(0)) element.remove();
});

/**
 * A skills box holding `pills`. A pill's delete mark takes it out and draws the whole list again a moment later (new
 * nodes, as Workday does), and a mark of the list drawn over does nothing; a name in `stuck` never goes.
 */
function skillsBox(pills: string[], stuck: string[] = []) {
  const field = document.createElement('div');
  field.setAttribute('data-automation-id', 'formField-skills');
  const container = document.createElement('div');
  container.setAttribute('data-automation-id', 'multiSelectContainer');
  const list = document.createElement('ul');
  list.setAttribute('data-automation-id', 'selectedItemList');
  list.setAttribute('role', 'listbox');
  const input = document.createElement('input');
  input.setAttribute('data-automation-id', 'searchBox');
  input.placeholder = 'Search';
  container.append(list, input);
  field.append(container);
  document.body.append(field);
  mounted.push(field);
  const names = [...pills];
  let draws = 0;
  const draw = () => {
    draws += 1;
    list.replaceChildren(...names.map((name) => {
      const item = document.createElement('li');
      item.setAttribute('role', 'presentation');
      item.setAttribute('data-automation-id', 'menuItem');
      const chosen = document.createElement('div');
      chosen.setAttribute('role', 'option');
      chosen.setAttribute('data-automation-id', 'selectedItem');
      chosen.setAttribute('aria-label', name);
      const remove = document.createElement('div');
      remove.setAttribute('data-automation-id', 'DELETE_charm');
      remove.setAttribute('role', 'presentation');
      remove.setAttribute('aria-hidden', 'true');
      remove.addEventListener('click', () => {
        // A mark of a list drawn over is no longer the page's: Workday's own handlers never see its click.
        if (!remove.isConnected || stuck.includes(name)) return;
        names.splice(names.indexOf(name), 1);
        // eslint-disable-next-line no-restricted-globals -- the stand-in page's own delay, as Workday draws its list late
        setTimeout(draw, 20);
      });
      const label = document.createElement('p');
      label.setAttribute('data-automation-id', 'promptOption');
      label.setAttribute('data-automation-label', name);
      label.textContent = name;
      chosen.append(remove, label);
      item.append(chosen);
      return item;
    }));
  };
  draw();
  return { input, names, draws: () => draws };
}

describe('Workday’s skills box keeps the resume’s skills alone', () => {
  it('removes every pill that is not one, reading the list again after each removal', async () => {
    const { removeWorkdaySkillsNotIn } = await operations();
    const box = skillsBox(['Python (Suggested)', 'Excel', 'Customer Service', 'SQL', 'Microsoft SQL Server',
      'Amazon Web Services (AWS)', 'Forklift Operation']);
    const removed = await removeWorkdaySkillsNotIn(box.input, ['Python', 'SQL', 'AWS', 'Teamwork']);
    expect(removed).toBe(4);
    expect(box.names).toEqual(['Python (Suggested)', 'SQL', 'Amazon Web Services (AWS)']);
    // Each removal drew the list anew, and each was read again.
    expect(box.draws()).toBe(5);
  });

  it('removes nothing when every pill is one, and empties a box of none', async () => {
    const { removeWorkdaySkillsNotIn } = await operations();
    const kept = skillsBox(['Python', 'SQL']);
    expect(await removeWorkdaySkillsNotIn(kept.input, ['Python', 'SQL', 'Teamwork'])).toBe(0);
    expect(kept.names).toEqual(['Python', 'SQL']);
    const stray = skillsBox(['Excel', 'Typing']);
    expect(await removeWorkdaySkillsNotIn(stray.input, ['Python'])).toBe(2);
    expect(stray.names).toEqual([]);
  });

  // 2026-12-17 (the owner: "these are skills on my resume, and skills filled on workday / Find the issue and fix it as
  // well", the box showing "Docker" and "Docker (Software)", "Terraform" and "Terraform (Software)").
  it('removes a pill that is a skill a pill before it shows already, keeping the first', async () => {
    const { removeWorkdaySkillsNotIn } = await operations();
    const box = skillsBox(['Docker', 'Terraform', 'Java (Programming Language)', 'Python', 'Docker (Software)',
      'Terraform (Software)', 'Kubernetes', 'Excel', 'Jenkins (Software)', 'Java']);
    const resume = ['Java', 'Python', 'Docker', 'Kubernetes', 'Terraform', 'Jenkins'];
    // The search's own choices are kept too, as fillSkills keeps them: never a second pill of one skill.
    expect(await removeWorkdaySkillsNotIn(box.input, [...resume, 'Java (Programming Language)', 'Docker (Software)']))
      .toBe(4);
    expect(box.names).toEqual(['Docker', 'Terraform', 'Java (Programming Language)', 'Python', 'Kubernetes',
      'Jenkins (Software)']);
    // Skills of their own each keep their pill.
    const apart = skillsBox(['Java', 'JavaScript', 'SQL', 'Microsoft SQL Server', 'C', 'C++', 'C#']);
    expect(await removeWorkdaySkillsNotIn(apart.input, ['Java', 'JavaScript', 'SQL', 'Microsoft SQL Server', 'C', 'C++',
      'C#'])).toBe(0);
    expect(apart.names).toEqual(['Java', 'JavaScript', 'SQL', 'Microsoft SQL Server', 'C', 'C++', 'C#']);
  });

  it('reads each pill by its name, never by words beside it that no one sees', async () => {
    const { getSelectedSkillNames, removeWorkdaySkillsNotIn } = await operations();
    const box = skillsBox(['Docker', 'Terraform']);
    const root = box.input.closest('[data-automation-id="multiSelectContainer"]');
    const unseen = document.createElement('span');
    unseen.setAttribute('style', 'position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0)');
    unseen.textContent = 'press delete to remove';
    root!.querySelector('[data-automation-id="selectedItem"]')!.append(unseen);
    expect(root!.querySelector('[data-automation-id="menuItem"]')!.textContent).toBe('Dockerpress delete to remove');
    expect(getSelectedSkillNames(root)).toEqual(['docker', 'terraform']);
    expect(await removeWorkdaySkillsNotIn(box.input, ['Docker', 'Terraform'])).toBe(0);
    expect(getSelectedSkillNames(null)).toEqual([]);
  });

  it('stops at a pill that does not go, never looping on it', async () => {
    const { removeWorkdaySkillsNotIn } = await operations();
    const box = skillsBox(['Excel', 'Typing', 'Python'], ['Excel']);
    expect(await removeWorkdaySkillsNotIn(box.input, ['Python'])).toBe(0);
    expect(box.names).toEqual(['Excel', 'Typing', 'Python']);
  });
});

// 2026-12-16 (docs/SPEC-AMENDMENTS.md §64, the owner: "when skills input is filled by tailorit autofill: always(if
// exists, refilled), if empty, if empty and only required, leave - when each job description is filled ..."): the
// engine's Workday filler under the person's Advanced settings.
describe('the skills box and each job’s description under the Advanced settings (2026-12-16)', () => {
  afterEach(async () => {
    const { setFillChoices, holdDescriptions } = await fillWhen();
    setFillChoices(null);
    holdDescriptions([]);
  });

  /** The skills box, its label marked required or not. */
  function labelled(pills: string[], required: boolean) {
    const box = skillsBox(pills);
    const label = document.createElement('label');
    label.textContent = required ? 'Skills*' : 'Skills';
    box.input.closest('[data-automation-id="formField-skills"]')!.prepend(label);
    return box;
  }

  it('takes skills always, only into an empty box, only into an empty required one, or never', async () => {
    const { workdaySkillsWritable } = await operations();
    const { setFillChoices } = await fillWhen();
    const cases: Array<[string, string[], boolean, boolean]> = [
      // choice, pills, required, written
      ['always', ['Excel'], false, true], ['always', [], false, true],
      ['empty', [], false, true], ['empty', ['Excel'], true, false],
      ['empty-required', [], true, true], ['empty-required', [], false, false], ['empty-required', ['Excel'], true, false],
      ['never', [], true, false],
    ];
    for (const [when, pills, required, written] of cases) {
      setFillChoices({ skills: when, descriptions: 'always' });
      const box = labelled(pills, required);
      expect(workdaySkillsWritable(), `${when} ${pills.join()} ${required}`).toBe(written);
      box.input.closest('[data-automation-id="formField-skills"]')!.remove();
    }
  });

  /** A job row's description box, holding `text`. */
  function roleBox(text: string, required = false) {
    const box = document.createElement('textarea');
    box.value = text;
    document.body.append(box);
    mounted.push(box);
    return { label: 'Role Description', required, $input: box };
  }
  const record = { 'Job Title': 'Senior Software Engineer', Company: 'Quillfeather Labs',
    Description: 'Resume text.' };

  it("writes a job's description from the record as the choice allows, and keeps what the box holds", async () => {
    const { descriptionPlan } = await answer();
    const { setFillChoices } = await fillWhen();
    setFillChoices({ skills: 'always', descriptions: 'always' });
    expect(descriptionPlan(roleBox('Parsed.'), record)).toEqual({ skip: false, record });
    setFillChoices({ skills: 'always', descriptions: 'empty' });
    expect(descriptionPlan(roleBox(''), record)).toEqual({ skip: false, record });
    expect(descriptionPlan(roleBox('My words.'), record).skip).toBe(true);
    setFillChoices({ skills: 'always', descriptions: 'empty-required' });
    expect(descriptionPlan(roleBox('', true), record)).toEqual({ skip: false, record });
    expect(descriptionPlan(roleBox(''), record).skip).toBe(true);
    setFillChoices({ skills: 'always', descriptions: 'never' });
    expect(descriptionPlan(roleBox('', true), record).skip).toBe(true);
    // Another field of the row is never the choice's.
    expect(descriptionPlan({ ...roleBox(''), label: 'Job Title' }, record)).toEqual({ skip: false, record });
  });

  it('writes back the description a cleared row held, unless Always, and leaves one it never had', async () => {
    const { descriptionPlan, findValueInRecord } = await answer();
    const { setFillChoices, holdDescriptions } = await fillWhen();
    holdDescriptions([{ title: 'Senior Software Engineer', company: 'Quillfeather Labs', description: 'My words.' }]);
    for (const when of ['empty', 'empty-required', 'never']) {
      setFillChoices({ skills: 'always', descriptions: when });
      const kept = descriptionPlan(roleBox('', true), record);
      expect(kept.skip, when).toBe(false);
      // The filler reads the row's value by the field's own label first (answer.ts findValueInRecord).
      expect(kept.record['Role Description'], when).toBe('My words.');
      expect(findValueInRecord('Role Description', kept.record), when).toBe('My words.');
      expect(record.Description).toBe('Resume text.');
    }
    setFillChoices({ skills: 'always', descriptions: 'always' });
    expect(descriptionPlan(roleBox('', true), record)).toEqual({ skip: false, record });
    // Another job's row held nothing: Never leaves it empty.
    setFillChoices({ skills: 'always', descriptions: 'never' });
    expect(descriptionPlan(roleBox(''), { ...record, 'Job Title': 'Designer' }).skip).toBe(true);
  });
});
