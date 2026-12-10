/*
 * TailorIT's changes to the autofill engine's ADP Workforce Now filler (engine/src/sites/adp-workforcenow; engine/README.md
 * "Changes since v4.0"), on the owner's captures (fixtures/adp): each part of the page is mounted in this test page's
 * own document, which the engine's rules read as the frame they fill, its shadow roots as ADP draws them.
 * - The desired salary's block (jr6-questions2-blank, 2026-12-09, the owner: "currency type is not applied automatically
 *   on adp ... fix it too"): its currency labelled "<title> - Select currency type", as TailorIT's scan labels it (the
 *   select's id only where two blocks share a title); its pay basis a field of its own ("<title> pay basis"), answered
 *   before the amount; its fields in the order ADP checks them (the pay basis, the currency, the amount).
 * - The self-attestation (jr7-adp1-self-attest-ticked, 2026-12-09, the owner: "And if I select this selectbox, full name
 *   input field is appeared. it should be applied automatically too"): the box carries what the person attests.
 */
import { afterEach, describe, expect, it } from 'vitest';
import questions2Html from '../../../fixtures/adp/jr6-questions2-blank.html?raw';
import questionsHtml from '../../../fixtures/adp/questions.html?raw';
import attestHtml from '../../../fixtures/adp/jr7-adp1-self-attest-ticked.html?raw';
import { scan } from '../../dom/scan';
import { adpAdapter } from './index';

interface SalaryControls {
  amount: HTMLInputElement;
  currency: Element;
  amountLabel: string;
  currencyLabel: string;
  basis: Element | null;
  basisOptions: string[];
  basisLabel: string;
}
interface SalaryModule {
  getAdpSalaryControls(container: Element): SalaryControls | null;
  reconcileAdpSalaryProgress(rules: object[], tracker: object, committed?: (input: Element) => boolean | undefined): void;
}
interface EngineRule {
  type: string;
  label: string;
  required?: boolean;
  options?: string[];
  description?: string;
  $input?: Element;
  $radioParent?: Element;
}
interface RulesModule {
  getRules(): Promise<EngineRule[]>;
}

/** Page scripts the tools' typecheck does not read (a glob: Vite finds the modules, and what they import, before the
 *  tests run). */
const ENGINE = import.meta.glob(['../../../engine/src/sites/adp-workforcenow/salary.ts',
  '../../../engine/src/sites/adp-workforcenow/rules.ts']);
const engineModule = async <T>(name: string): Promise<T> => {
  const load = ENGINE[`../../../engine/src/sites/adp-workforcenow/${name}.ts`];
  if (load === undefined) throw new Error(`no engine module ${name}`);
  return await load() as T;
};
const salary = () => engineModule<SalaryModule>('salary');
const rules = () => engineModule<RulesModule>('rules');

/** What the tests mounted, taken out after each. */
const mounted: HTMLElement[] = [];

/** The part of a capture `css` finds, mounted in this page (in `wrap`'s markup around it, if given), its declarative
 *  shadow roots attached. */
function mount(html: string, css: string, wrap: (part: string) => string = (part) => part): HTMLElement {
  const part = new DOMParser().parseFromString(html, 'text/html').querySelector(css);
  if (part === null) throw new Error(`no ${css} in the capture`);
  const host = document.createElement('div');
  host.setHTMLUnsafe(wrap(part.outerHTML));
  document.body.append(host);
  mounted.push(host);
  return host;
}

/** The desired salary's block in ADP's questions list, as jr6-questions2-blank draws it. */
const SALARY_BLOCK = '#desiredEmplSalaryBlock';
const inQuestions = (part: string) => `<div class="quesitions-container">${part}</div>`;

afterEach(() => {
  for (const host of mounted.splice(0)) host.remove();
});

/** The label TailorIT's own scan (the ADP adapter's) gives the field of `control` under `root`: the engine's row of the
 *  same words is linked to that field (src/content/engine-step.ts). */
function scannedLabel(root: Element, control: Element): string | undefined {
  const result = scan(root, adpAdapter, { platform: 'adp' });
  return result.fields.find((field) => {
    const target = result.target(field.key);
    return target !== null && (target.control === control || target.widget?.element === control);
  })?.label;
}

/** A progress tracker that records each field's last state. */
function tracker() {
  const state = new Map<string, string>();
  const required = new Map<string, boolean>();
  return { state, required, updateFilledProgress: (label: string) => state.set(label, 'filled'),
    updateMissedProgress: (label: string) => state.set(label, 'missed'),
    replaceFieldRequiredStatus: (rule: { label: string; required: boolean }) => required.set(rule.label, rule.required) };
}

describe("the engine's ADP desired salary block (jr6-questions2-blank)", () => {
  it('labels the currency by the block and the select, and finds the pay basis', async () => {
    const host = mount(questions2Html, SALARY_BLOCK);
    const controls = (await salary()).getAdpSalaryControls(host.querySelector(SALARY_BLOCK)!)!;
    expect([controls.amountLabel, controls.currencyLabel, controls.basisLabel]).toEqual(['What is your desired salary?',
      'What is your desired salary? - Select currency type', 'What is your desired salary? pay basis']);
    expect(controls.basis).toBe(host.querySelector('#salaryOptions sdf-radio-group'));
    expect(controls.basisOptions).toEqual(['Annually', 'Hourly']);
    expect(controls.currency).toBe(host.querySelector('sdf-select-simple#add_info_select_box'));
    // TailorIT's scan titles the amount and the currency in the same words.
    expect([scannedLabel(host, controls.amount), scannedLabel(host, controls.currency)])
      .toEqual([controls.amountLabel, controls.currencyLabel]);
  });

  it("names the select's id only where two blocks share a title, as the reference did", async () => {
    const host = mount(questions2Html, SALARY_BLOCK);
    const twin = host.querySelector(SALARY_BLOCK)!.cloneNode(true) as Element;
    twin.id = 'twinSalaryBlock';
    twin.querySelector('sdf-select-simple')!.id = 'twin_select_box';
    host.append(twin);
    const { getAdpSalaryControls } = await salary();
    expect(getAdpSalaryControls(host.querySelector(SALARY_BLOCK)!)!.currencyLabel)
      .toBe('What is your desired salary? - Select currency type [add_info_select_box]');
    expect(getAdpSalaryControls(twin)!.currencyLabel)
      .toBe('What is your desired salary? - Select currency type [twin_select_box]');
  });

  it('sends the pay basis, the currency and the amount, in that order', async () => {
    mount(questions2Html, SALARY_BLOCK, inQuestions);
    const found = (await (await rules()).getRules()).filter((rule) => rule.label.startsWith('What is your desired salary?'));
    expect(found.map((rule) => [rule.type, rule.label])).toEqual([
      ['radio-group', 'What is your desired salary? pay basis'],
      ['select', 'What is your desired salary? - Select currency type'],
      ['number', 'What is your desired salary?'],
    ]);
    const [basis, currency] = found;
    expect(basis!.options).toEqual(['Annually', 'Hourly']);
    expect(basis!.$radioParent).toBe(document.querySelector('#salaryOptions sdf-radio-group'));
    expect(currency!.options).toHaveLength(158);
    expect(currency!.options![0]).toBe('United States Dollar ( USD )');
    // No button was pressed: the page's pay basis is as it was drawn, none chosen.
    expect(Array.from(document.querySelectorAll('#salaryOptions sdf-radio-button'))
      .map((button) => button.getAttribute('aria-checked'))).toEqual(['false', 'false']);
  });

  it('reads the pay basis as missed until a button is chosen, then as filled', async () => {
    mount(questions2Html, SALARY_BLOCK, inQuestions);
    const found = (await (await rules()).getRules()).filter((rule) => rule.label.startsWith('What is your desired salary?'));
    const progress = tracker();
    const { reconcileAdpSalaryProgress } = await salary();
    reconcileAdpSalaryProgress(found, progress);
    expect(progress.state.get('What is your desired salary? pay basis')).toBe('missed');
    expect(progress.required.has('What is your desired salary? pay basis')).toBe(true);
    document.querySelector('sdf-radio-button#hourly')!.setAttribute('aria-checked', 'true');
    reconcileAdpSalaryProgress(found, progress);
    expect(progress.state.get('What is your desired salary? pay basis')).toBe('filled');
  });

  it('labels the question-layout currency by its question, with no pay basis (questions)', async () => {
    const host = mount(questionsHtml, '.qMainDiv:has(#question_currency_type_8)');
    const controls = (await salary()).getAdpSalaryControls(host.querySelector('.qMainDiv')!)!;
    expect(controls.currencyLabel).toBe('Based on the salary range provided in the job description for this role, what '
      + 'are your salary expectations? - Select currency type');
    expect([controls.basis, controls.basisOptions]).toEqual([null, []]);
    // 2026-12-09 (adp-salary F4): TailorIT's scan titles the amount and the currency in the same words (the adapter's
    // labelFor and labelSuffix for input#question_currency_type_N), so the engine's rows are linked to both fields.
    const currency = host.querySelector('input#question_currency_type_8')!;
    expect([scannedLabel(host, controls.amount), scannedLabel(host, currency)])
      .toEqual([controls.amountLabel, controls.currencyLabel]);
  });
});

describe("the engine's ADP self-attestation (jr7-adp1-self-attest-ticked)", () => {
  it('sends the box with what the person attests, and the name box the tick drew', async () => {
    mount(attestHtml, '#selfReviewView');
    const found = await (await rules()).getRules();
    const box = found.find((rule) => rule.type === 'checkbox')!;
    expect([box.label, box.options, box.required]).toEqual(['Self Attestation is required.',
      ['Yes, I agree to sign electronically.'], true]);
    expect(box.description).toMatch(/^I certify that I have read and understand the applicant instructions .* belief\. I understand that any false information/);
    expect(box.description).toMatch(/contract of continued employment\.$/);
    const name = found.find((rule) => rule.$input?.id === 'electronicSignature')!;
    expect([name.type, name.label, name.required]).toEqual(['text', 'Please type your full name.', true]);
    expect(name).not.toHaveProperty('description');
  });
});
