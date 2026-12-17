/*
 * 2026-12-16 (docs/SPEC-AMENDMENTS.md §64, engine/README.md "Changes since v4.0"; the owner: "when skills input is filled
 * by tailorit autofill: always(if exists, refilled), if empty, if empty and only required, leave - when each job
 * description is filled by tailorit autofill: ..."): what the engine's fillers read of the person's Advanced settings
 * (engine/src/fill/methods/fill-when.ts): the choices the worker says, when a box is written, the text a box holds, a
 * job's description box by its label, and the description a Workday row held before its rows were added again.
 */
import { describe, expect, it } from 'vitest';

/** An engine module that reads nothing but plain data (a page script the tools' typecheck does not read): imported. */
const FILL_WHEN = '../engine/src/fill/methods/fill-when.ts';

type FillWhen = 'always' | 'empty' | 'empty-required' | 'never';
interface FillWhenModule {
  setFillChoices(value: unknown): void;
  fillChoicesNow(): { skills: FillWhen; descriptions: FillWhen };
  fillsWhen(when: FillWhen, filled: boolean, required: boolean): boolean;
  boxText(input: unknown): string;
  isRoleDescriptionLabel(label: unknown): boolean;
  holdDescriptions(rows: ReadonlyArray<{ title: string; company: string; description: string }>): void;
  heldDescriptionOf(title: unknown, company: unknown): string;
}
const load = async () => await import(/* @vite-ignore */ FILL_WHEN) as FillWhenModule;

describe("the engine's reading of the Advanced settings (2026-12-16)", () => {
  it('takes the choices the worker says, and reads anything else as none (Always)', async () => {
    const fill = await load();
    fill.setFillChoices({ skills: 'empty', descriptions: 'never' });
    expect(fill.fillChoicesNow()).toEqual({ skills: 'empty', descriptions: 'never' });
    // An answer that says nothing leaves them as they are.
    fill.setFillChoices(undefined);
    expect(fill.fillChoicesNow()).toEqual({ skills: 'empty', descriptions: 'never' });
    for (const odd of [null, {}, { skills: 'empty' }, { skills: 'sometimes', descriptions: 'never' }, 'never']) {
      fill.setFillChoices(odd);
      expect(fill.fillChoicesNow(), JSON.stringify(odd)).toEqual({ skills: 'always', descriptions: 'always' });
    }
  });

  it('writes a box always, only empty, only empty and required, or never', async () => {
    const { fillsWhen } = await load();
    for (const [filled, required] of [[false, false], [false, true], [true, false], [true, true]] as const) {
      expect(fillsWhen('always', filled, required)).toBe(true);
      expect(fillsWhen('empty', filled, required)).toBe(!filled);
      expect(fillsWhen('empty-required', filled, required)).toBe(!filled && required);
      expect(fillsWhen('never', filled, required)).toBe(false);
    }
  });

  it('reads the text a box holds, spaces aside', async () => {
    const { boxText } = await load();
    expect(boxText({ value: '  Built the ledger.  ' })).toBe('Built the ledger.');
    expect(boxText({ value: '   ' })).toBe('');
    expect(boxText({ isContentEditable: true, textContent: ' Led a team ' })).toBe('Led a team');
    for (const none of [null, undefined, 'text', {}, { textContent: 'not editable' }]) expect(boxText(none)).toBe('');
  });

  it("knows a job's description box by its label, and nothing else of the row", async () => {
    const { isRoleDescriptionLabel } = await load();
    for (const label of ['Role Description', 'Description', 'Responsibilities', 'Job Description', 'Duties',
      'Description of Duties', 'Describe your role', 'Duties and Responsibilities', 'Role Description *']) {
      expect(isRoleDescriptionLabel(label), label).toBe(true);
    }
    for (const label of ['Job Title', 'Company', 'Location', 'Reason for Leaving', 'Company Description',
      'Description of the company', 'From', '', undefined]) {
      expect(isRoleDescriptionLabel(label), String(label)).toBe(false);
    }
  });

  it('finds the description a row held by its job title and company, and none for an unknown or doubled job', async () => {
    const { holdDescriptions, heldDescriptionOf } = await load();
    holdDescriptions([
      { title: 'Senior Software Engineer', company: 'Quillfeather Labs', description: ' Built the ledger. ' },
      { title: 'Software Engineer', company: 'Marrowgate Systems', description: '' },
      { title: 'Analyst', company: 'Northwind', description: 'First.' },
      { title: 'Analyst', company: 'Northwind', description: 'Second.' },
    ]);
    expect(heldDescriptionOf('senior software engineer', 'Quillfeather Labs')).toBe('Built the ledger.');
    expect(heldDescriptionOf('Senior Software Engineer', '')).toBe('Built the ledger.');
    // A row with no description held nothing; another job, or one two rows match, none.
    expect(heldDescriptionOf('Software Engineer', 'Marrowgate Systems')).toBe('');
    expect(heldDescriptionOf('Designer', 'Quillfeather Labs')).toBe('');
    expect(heldDescriptionOf('Analyst', 'Northwind')).toBe('');
    expect(heldDescriptionOf('', '')).toBe('');
    // Held again: the rows before the next clearing alone.
    holdDescriptions([]);
    expect(heldDescriptionOf('Senior Software Engineer', 'Quillfeather Labs')).toBe('');
  });
});
