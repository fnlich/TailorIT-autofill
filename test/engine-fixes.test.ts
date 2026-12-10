/*
 * TailorIT's fixes to the reference's fillers, each in the function it changes (engine/src; until v4.0 the engine's
 * build made the first two as it bundled the vendored files; engine/README.md "Changes since v4.0" lists the others).
 * Each function is read from its file and run with what it calls stood in for, or, where it reads nothing but its
 * module's plain data, imported. The DOM ones are src/adapters/adp/engine-wfn.browser.test.ts's.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const SRC = fileURLToPath(new URL('../engine/src', import.meta.url));
const ANSWER = 'fill/methods/answer.ts';
const PAYLOCITY = 'sites/paylocity/operations.ts';
const ADP_OPERATIONS = 'sites/adp-workforcenow/operations.ts';
const ADP_FILLER = 'sites/adp-workforcenow/index.ts';
const ADP_NATIVE_ADDRESS = 'sites/adp-workforcenow/native-address.ts';
const INPUT = 'fill/crawler/utils/input.ts';
/** The engine's constants module for ADP Workforce Now: plain data. */
const ADP_CONSTANTS = '../engine/src/constants/sites/adp-workforcenow.ts';
/** The engine's constants module for the fill methods: plain data, loaded as the bundle loads it. */
const METHOD_CONSTANTS = '../engine/src/constants/fill/methods.ts';
/** Engine modules that read nothing but plain data (page scripts the tools' typecheck does not read). */
const EMAIL_ENTRY = '../engine/src/sites/icims/email-entry.ts';
const JOB_COUNTRY = '../engine/src/sites/adp-workforcenow/job-country.ts';

/** The function `head` starts in `file` (up to the next top-level function), as JavaScript, given `scope` as the names
 *  it reads from its module. */
function functionOf<T>(file: string, head: string, scope: Record<string, unknown>): T {
  const source = readFileSync(join(SRC, file), 'utf8');
  const start = source.indexOf(head);
  expect(start).toBeGreaterThanOrEqual(0);
  const rest = source.slice(start + head.length).search(/\n(?:export )?(?:async )?function /);
  const text = source.slice(start, rest < 0 ? undefined : start + head.length + rest);
  const js = ts.transpileModule(text, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  const name = /function ([\w$]+)\(/.exec(head)?.[1] ?? '';
  return new Function(...Object.keys(scope), `${js}\nreturn ${name};`)(...Object.values(scope)) as T;
}

/** The method `head` starts in `file`'s class (its body, braces counted), as a function of the same name, given
 *  `scope` as the names it reads from its module. */
function methodOf<T>(file: string, head: string, scope: Record<string, unknown>): T {
  const source = readFileSync(join(SRC, file), 'utf8');
  const start = source.indexOf(head);
  expect(start).toBeGreaterThanOrEqual(0);
  let depth = 0;
  let end = source.indexOf('{', start);
  for (; end < source.length; end += 1) {
    if (source[end] === '{') depth += 1;
    else if (source[end] === '}' && --depth === 0) break;
  }
  const text = `function ${source.slice(start, end + 1).trim()}`;
  const js = ts.transpileModule(text, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  const name = /function ([\w$]+)\(/.exec(text)?.[1] ?? '';
  return new Function(...Object.keys(scope), `${js}\nreturn ${name};`)(...Object.values(scope)) as T;
}

/** fill/methods/answer.ts serializeRuleForRequest, with lodash's omit and the reference's helpers stood in for. */
async function serializeRule(): Promise<(rule: Record<string, unknown>) => Record<string, unknown>> {
  const { REQUEST_OMITTED_RULE_KEYS, TEXT_INPUT_TYPE_REGEX } = await import(/* @vite-ignore */ METHOD_CONSTANTS) as
    { REQUEST_OMITTED_RULE_KEYS: string[]; TEXT_INPUT_TYPE_REGEX: RegExp };
  const omit = (rule: Record<string, unknown>, ...keys: string[]) => Object.fromEntries(Object.entries(rule)
    .filter(([key]) => !keys.includes(key)));
  return functionOf(ANSWER, 'function serializeRuleForRequest(', { omit, REQUEST_OMITTED_RULE_KEYS,
    TEXT_INPUT_TYPE_REGEX, isNumberInputRule: () => false, formatFieldLabelForDisplay: (label: string) => label,
    withCheckboxTitleOption: (rule: unknown) => rule });
}

/** sites/paylocity/operations.ts typeCharacters, run with the reference's delay answered at once. */
function typeCharacters(): (input: object, text: string, initial?: string) => Promise<void> {
  return functionOf(PAYLOCITY, 'async function typeCharacters(', { delay: async () => undefined,
    KeyboardEvent: class { constructor(readonly type: string) {} } });
}

/** A box of `type` that records each value written to it and each key event. */
function box(type: string) {
  const writes: string[] = [];
  const keys: string[] = [];
  return { writes, keys, input: { type, set value(text: string) { writes.push(text); },
    dispatchEvent: (event: { type: string }) => void keys.push(event.type) } };
}

describe("TailorIT's fixes to the reference's fillers", () => {
  // 2026-12-08 (the owner's "can you make all select box work?"; UltiPro's radio groups, sent as checkbox rules).
  it("says in the request's copy of a rule when its boxes are radio buttons", async () => {
    const serialize = await serializeRule();
    const radios = [{ type: 'radio' }, { type: 'radio' }, { type: 'radio' }];
    expect(serialize({ type: 'checkbox', label: 'Highest level of education', options: ['A', 'B', 'C'],
      $checkboxs: radios })).toEqual({ type: 'checkbox', label: 'Highest level of education', options: ['A', 'B', 'C'],
      inputType: 'radio' });
    // Real boxes, a lone radio button, and a rule with no boxes say nothing.
    for (const $checkboxs of [[{ type: 'checkbox' }, { type: 'checkbox' }], [{ type: 'radio' }, { type: 'checkbox' }],
      [{ type: 'radio' }], undefined]) {
      expect(serialize({ type: 'checkbox', label: 'Q', options: ['A', 'B'], $checkboxs })).not.toHaveProperty('inputType');
    }
  });

  // 2026-12-07 (the owner's error page: 'The specified value "2" does not conform to the required format,
  // "yyyy-MM-dd"', from Paylocity's Available to Start).
  it("writes Paylocity's typed date to a date box whole, with every keystroke still sent", async () => {
    const type = typeCharacters();
    for (const kind of ['date', 'month', 'week', 'time', 'datetime-local']) {
      const date = box(kind);
      await type(date.input, '2026-12-14');
      expect(date.writes).toEqual(['2026-12-14']);
      expect(date.keys).toHaveLength(20);
    }
    // A text box still gets each part, as the reference typed it.
    const text = box('text');
    await type(text.input, '2026');
    expect(text.writes).toEqual(['2', '20', '202', '2026']);
    expect(text.keys).toHaveLength(8);
  });
});

/** An email box as iCIMS's gate draws it: what is written into it, and its value. */
function emailBox(value = '', options: { disabled?: boolean } = {}) {
  const writes: string[] = [];
  const input = { value, disabled: options.disabled === true, readOnly: false, type: 'email' };
  const writeValue = async (target: typeof input, text: string) => {
    writes.push(text);
    target.value = text;
  };
  return { input, writes, writeValue };
}

interface EmailEntry {
  fillIcimsEmailEntry(options: { root: object; info: unknown; isVisible: () => boolean;
    writeValue: (input: unknown, text: string) => Promise<void> }): Promise<{ filled: boolean } | null>;
  fillIcimsProfileContactEmail(options: { rule: object; info: unknown;
    writeValue: (input: unknown, text: string) => Promise<void> }): Promise<{ filled: boolean } | null>;
}

describe("TailorIT's changes to the reference's fillers since v4.0 (engine/README.md)", () => {
  // 2026-12-09 (the owner's decision on AI answers: "Never more characters than the box allows"; ai-length FX7).
  it("keeps a text box's own maxlength in the request's copy, and says when the box is a text area", async () => {
    const serialize = await serializeRule();
    expect(serialize({ type: 'text', label: 'Anything else?', $input: { tagName: 'TEXTAREA', maxLength: 3500 } }))
      .toEqual({ type: 'text', label: 'Anything else?', maxLength: 3500, inputType: 'textarea' });
    expect(serialize({ type: 'text', label: 'City', $input: { tagName: 'INPUT', type: 'text', maxLength: 80 } }))
      .toEqual({ type: 'text', label: 'City', maxLength: 80 });
    // No maxlength (-1), a box of no text kind, or no box: nothing more.
    expect(serialize({ type: 'text', label: 'Why us?', $input: { tagName: 'TEXTAREA', maxLength: -1 } }))
      .toEqual({ type: 'text', label: 'Why us?', inputType: 'textarea' });
    // A rich text editor takes lines too.
    expect(serialize({ type: 'text', label: 'Cover note', $input: { tagName: 'DIV', isContentEditable: true } }))
      .toEqual({ type: 'text', label: 'Cover note', inputType: 'textarea' });
    expect(serialize({ type: 'text', label: 'Summary', $input: { tagName: 'DIV',
      getAttribute: (name: string) => (name === 'aria-multiline' ? 'true' : null) } }))
      .toEqual({ type: 'text', label: 'Summary', inputType: 'textarea' });
    for (const $input of [{ tagName: 'INPUT', type: 'number', maxLength: -1 }, { tagName: 'INPUT', type: 'checkbox',
      maxLength: 5 }, { tagName: 'DIV' }, undefined]) {
      expect(serialize({ type: 'text', label: 'Q', $input })).toEqual({ type: 'text', label: 'Q' });
    }
    // A group of radio buttons still says so.
    expect(serialize({ type: 'checkbox', label: 'Q', options: ['A', 'B'], $checkboxs: [{ type: 'radio' }, { type: 'radio' }],
      $input: { tagName: 'TEXTAREA', maxLength: 10 } })).toEqual({ type: 'checkbox', label: 'Q', options: ['A', 'B'],
      inputType: 'radio', maxLength: 10 });
  });

  // 2026-12-09 (password FX1, iCIMS FX4: the gate's email was emptied by the engine's own run).
  it("never empties iCIMS's gate email, never writes it again unchanged, and still writes the job site's email",
    async () => {
      const { fillIcimsEmailEntry } = await import(/* @vite-ignore */ EMAIL_ENTRY) as EmailEntry;
      const fill = async (box: ReturnType<typeof emailBox>, info: unknown) => fillIcimsEmailEntry({
        root: { querySelectorAll: () => [box.input] }, info, isVisible: () => true,
        writeValue: box.writeValue as (input: unknown, text: string) => Promise<void> });
      // No registration email: the typed email stays, and reads filled; an empty box stays empty, missed.
      const typed = emailBox('alex@example.com');
      expect(await fill(typed, { regenerationEmail: '' })).toMatchObject({ filled: true });
      expect(await fill(typed, {})).toMatchObject({ filled: true });
      expect([typed.writes, typed.input.value]).toEqual([[], 'alex@example.com']);
      const empty = emailBox();
      expect(await fill(empty, null)).toMatchObject({ filled: false });
      expect(empty.writes).toEqual([]);
      // The job site's email: written where the box holds another, once.
      const other = emailBox('old@example.com');
      expect(await fill(other, { regenerationEmail: ' signup@example.com ' })).toMatchObject({ filled: true });
      expect(await fill(other, { regenerationEmail: 'signup@example.com' })).toMatchObject({ filled: true });
      expect(other.writes).toEqual(['signup@example.com']);
      // A box that cannot be written is left, and is missed where it holds another email.
      const locked = emailBox('old@example.com', { disabled: true });
      expect(await fill(locked, { regenerationEmail: 'signup@example.com' })).toMatchObject({ filled: false });
      expect(locked.writes).toEqual([]);
    });

  it("never empties iCIMS's profile contact email either", async () => {
    const { fillIcimsProfileContactEmail } = await import(/* @vite-ignore */ EMAIL_ENTRY) as EmailEntry;
    const fill = async (box: ReturnType<typeof emailBox>, email: string) => fillIcimsProfileContactEmail({
      rule: { label: 'Email', $input: { ...box.input, id: 'PersonProfileFields.Email',
        closest: (css: string) => (css === 'form#profileForm' ? {} : null) } },
      info: { personalInfo: { email } }, writeValue: box.writeValue as (input: unknown, text: string) => Promise<void> });
    const typed = emailBox('alex@example.com');
    expect(await fill(typed, '')).toMatchObject({ filled: true });
    expect(typed.writes).toEqual([]);
  });

  // 2026-12-09 (the owner: "currency type is not applied automatically on adp ... fix it too").
  it("tells ADP's salary currency the requisition's posted country, as it tells the work-authorization questions",
    async () => {
      const { needsAdpJobCountry, addAdpJobCountryContext } = await import(/* @vite-ignore */ JOB_COUNTRY) as {
        needsAdpJobCountry(rule: object): boolean; addAdpJobCountryContext(rules: object[], country: object | null): object[] };
      const currency = { type: 'select', label: 'What is your desired salary? - Select currency type', options: ['A'] };
      const twin = { type: 'select', label: 'Desired salary - Select currency type [question_currency_type_8]' };
      const authorization = { type: 'radio-group',
        label: 'Are you legally authorized to work in the country where this job is located?' };
      for (const rule of [currency, twin, authorization]) expect(needsAdpJobCountry(rule), rule.label).toBe(true);
      for (const rule of [{ type: 'select', label: 'How did you learn about this position?' },
        { type: 'text', label: 'What is your desired salary?' }, { type: 'text', label: 'Select currency type' }]) {
        expect(needsAdpJobCountry(rule), rule.label).toBe(false);
      }
      const [withCountry, other] = addAdpJobCountryContext([currency, { type: 'text', label: 'First Name' }],
        { code: 'US', name: 'United States' });
      expect(withCountry).toMatchObject({ description:
        "Target job country: United States (US), from this ADP requisition's posted location." });
      expect(other).not.toHaveProperty('description');
    });

  // 2026-12-09 (the same): a currency ADP shows is kept only where it is the answer's.
  it("replaces a currency ADP shows that is not the answer's, and keeps one that is", async () => {
    const shown = 'United States Dollar ( USD )';
    const run = async (answer: unknown) => {
      const selected: unknown[] = [];
      const currency = { tagName: 'SDF-SELECT-SIMPLE', closest: () => ({}) };
      const isMatched = (a: unknown, b: unknown) => typeof a === 'string' && typeof b === 'string'
        && a.replace(/\W+/g, ' ').trim().toLowerCase() === b.replace(/\W+/g, ' ').trim().toLowerCase();
      const isSameAdpCurrency = functionOf<(shown: string, answer: string) => boolean>(ADP_OPERATIONS,
        'function isSameAdpCurrency(', { isMatched, currencyCodesOf: (text: string) =>
          new Set(String(text).match(/\b[A-Z]{3}\b/g) ?? []) });
      const fill = functionOf<(element: object, answer: unknown) => Promise<unknown>>(ADP_OPERATIONS,
        'async function fillCustomSelectField(', { normalizeText: (text: string) => text.trim().toLowerCase(),
          getMultiSelectValueContainer: () => null, getAdpSalaryControls: () => ({ currency }),
          readAdpSalaryCurrency: () => shown, isEnabledElement: () => true, isSameAdpCurrency, isMatched,
          selectDropdownOption: async (_element: unknown, value: unknown) => {
            selected.push(value);
            return true;
          } });
      return { result: await fill(currency, answer), selected };
    };
    expect(await run(['Euro Member Countries ( EUR )'])).toEqual({ result: true,
      selected: ['Euro Member Countries ( EUR )'] });
    // The answer's own currency, in its words or by its code: kept, the list never opened.
    expect(await run([shown])).toEqual({ result: true, selected: [] });
    expect(await run(['USD'])).toEqual({ result: true, selected: [] });
  });

  // 2026-12-09 (the owner: "And if I select this selectbox, full name input field is appeared. it should be applied
  // automatically too"): the self-attestation's box and the name box it draws go to the worker's answers.
  it("answers ADP's self-attestation box and its e-signature, and still leaves the Country to its own fill", () => {
    const getAnswerRules = methodOf<(rules: Array<{ label: string }>) => Array<{ label: string }>>(ADP_FILLER,
      '  getAnswerRules(rules) {', { isCountryRule: (rule: { label: string }) => rule.label === 'Country',
        isAdpWorkforceNowManualPersonalCheckboxRule: (rule: { label: string }) => rule.label === 'Preferred or chosen name',
        isAdpWorkforceNowSelfAttestationRule: () => true });
    const labels = ['Country', 'Self Attestation is required.', 'Please type your full name.', 'Preferred or chosen name',
      'First Name'];
    expect(getAnswerRules(labels.map((label) => ({ label }))).map((rule) => rule.label))
      .toEqual(['Self Attestation is required.', 'Please type your full name.', 'First Name']);
  });

  // 2026-12-09 (the owner's decision D6: "Pay basis (Annually/Hourly): the profile's period, else the posting's, else
  // Annually"): the reference clicked Annually before any rule was read; the pay basis is a rule the worker answers now.
  it("no longer clicks ADP's Annually before the rules are read", () => {
    for (const file of [ADP_FILLER, ADP_OPERATIONS]) {
      expect(readFileSync(join(SRC, file), 'utf8'), file).not.toMatch(/preselectDesiredSalaryControls/);
    }
  });

  // engine/README.md "Constants": "A constant value is defined once, in constants/, and imported where it is used."
  it('defines the constant values added since v4.0 in constants/, as they were, and nowhere else', async () => {
    const methods = await import(/* @vite-ignore */ METHOD_CONSTANTS) as Record<string, unknown>;
    const adp = await import(/* @vite-ignore */ ADP_CONSTANTS) as Record<string, unknown>;
    const pattern = (value: unknown) => value instanceof RegExp ? `/${value.source}/${value.flags}` : value;
    expect([methods.TEXT_INPUT_TYPE_REGEX, adp.SALARY_CURRENCY_LABEL_REGEX, adp.PAY_BASIS_OPTION].map(pattern)).toEqual([
      '/^(?:text|email|tel|url|search)?$/i',
      String.raw`/(?:^|\s-\s)select currency type(?:\s*\[[^\]]*\])?$/i`,
      String.raw`/^(?:annual(?:ly)?|yearly|per\s+(?:year|annum|month|week|day|hour)|(?:semi-?)?monthly|(?:bi-?)?weekly|daily|hourly)$/i`,
    ]);
    expect([methods.WORKER_DELAY_MESSAGE, methods.WORKER_TIMED_WAIT_MAX_MS, methods.HIDDEN_POLL_MIN_MS,
      adp.ADDRESS_FOCUS_WAIT_MS]).toEqual(['workdayDelay', 30_000, 100, 5_000]);
    const sources = [ANSWER, ADP_OPERATIONS, 'sites/adp-workforcenow/salary.ts', 'sites/adp-workforcenow/job-country.ts',
      'fill/methods/cancellation.ts', 'fill/methods/observer.ts', 'background/handlers/workdayDelay.ts', ADP_NATIVE_ADDRESS]
      .map((file) => readFileSync(join(SRC, file), 'utf8')).join('\n');
    expect(sources).not.toMatch(/\bconst (?:PAY_BASIS_OPTION|WORKER_\w+|HIDDEN_POLL_MIN_MS|ADDRESS_FOCUS_WAIT_MS)\b/);
    expect(sources).not.toMatch(/select currency type\(\?:|\/\^\(\?:text\|email/);
  });
});

// The page's events, as Node's EventTarget sends them.
class FocusEvent extends Event {}
class KeyboardEvent extends Event {}
class MouseEvent extends Event {}

/** A text box in a page that has its focus (`focused`: its blur sends blur and focusout, as Chrome does) or not (its
 *  blur sends nothing: a background tab, a window behind another application's); `heard` lists what reached it. */
function textBox(focused: boolean) {
  const heard: string[] = [];
  const focusouts: Event[] = [];
  class Box extends EventTarget {
    readonly isConnected = true;
    readonly disabled = false;
    readonly readOnly = false;
    readonly type = 'text';
    private text = '';
    get value() {
      return this.text;
    }
    set value(text: string) {
      this.text = text;
    }
    matches() {
      return false;
    }
    getAttribute() {
      return null;
    }
    focus() {
      heard.push('focus()');
    }
    blur() {
      heard.push('blur()');
      if (!focused) return;
      this.dispatchEvent(new FocusEvent('blur'));
      this.dispatchEvent(new FocusEvent('focusout', { bubbles: true, composed: true }));
    }
  }
  const input = new Box();
  for (const type of ['input', 'change', 'blur', 'keydown', 'keyup', 'focusout', 'focus', 'click']) {
    input.addEventListener(type, (event) => {
      heard.push(type);
      if (type === 'focusout') focusouts.push(event);
    });
  }
  return { input, heard, focusouts };
}

/** fill/crawler/utils/input.ts fillDefaultInputField, with its blur (blurInput) and the page's event classes. */
function fillDefaultInputField(): (input: object, value: string) => Promise<unknown> {
  const blurInput = functionOf(INPUT, 'function blurInput(', { FocusEvent });
  return functionOf(INPUT, 'async function fillDefaultInputField(', { blurInput, Event, FocusEvent, KeyboardEvent,
    MouseEvent });
}

/** The page ADP's address lookup (sites/adp-workforcenow/native-address.ts selectAdpNativeAddress) runs in here: whether
 *  it is hidden and has focus (a test changes them), the clock the lookup's waits advance, and its searches. */
interface AddressPage {
  hidden: boolean;
  focused: boolean;
  clock: number;
  searches: number;
}
type AddressSearch = (page: AddressPage, hooks: { capture(query: string): Promise<{ status: string }> }) =>
  Promise<{ success: boolean; rounds?: number }>;

/** selectAdpNativeAddress run on a street box in `page`, its site search (resolveAddressClientSearch) stood in for by
 *  `search`, and what it reads of the page by stand-ins (the box editable, the country the address's): its outcome. */
async function lookUpAddress(page: AddressPage, search: AddressSearch): Promise<string> {
  const { ADDRESS_FOCUS_WAIT_MS, ADDRESS_OWNER_SELECTOR } = await import(/* @vite-ignore */ ADP_CONSTANTS) as
    { ADDRESS_FOCUS_WAIT_MS: number; ADDRESS_OWNER_SELECTOR: string };
  const body = {};
  const listeners = { addEventListener: () => undefined, removeEventListener: () => undefined };
  const doc = { body, activeElement: body as object, querySelectorAll: () => [], defaultView: listeners, ...listeners,
    get hidden() {
      return page.hidden;
    },
    hasFocus: () => page.focused };
  class HTMLInputElement {
    readonly id = 'street';
    readonly ownerDocument = doc;
    readonly addEventListener = listeners.addEventListener;
    readonly removeEventListener = listeners.removeEventListener;
    private text = '';
    get value() {
      return this.text;
    }
    set value(text: string) {
      this.text = text;
    }
    focus() {
      doc.activeElement = this;
    }
    blur() {
      doc.activeElement = body;
    }
  }
  const select = functionOf<(street: object, target: object, dependents: object[], owner: object) => Promise<string>>(
    ADP_NATIVE_ADDRESS, 'async function selectAdpNativeAddress(', {
      HTMLInputElement, ADDRESS_FOCUS_WAIT_MS, ADDRESS_OWNER_SELECTOR,
      Date: { now: () => page.clock },
      cancellableDelay: async (ms: number) => {
        page.clock += ms;
      },
      checkpoint: () => undefined,
      console: { info: () => undefined, debug: () => undefined },
      isVisible: () => false,
      isEditableInput: () => true,
      adpAddressCountryValue: () => 'United States',
      isAdpAddressCountryCompatible: () => true,
      currentAdpAddressControl: (control: object) => control,
      currentAdpAddressOwner: (owner: object) => owner,
      getAdpAddressTargetValue: () => '',
      sendToBackground: async () => ({}),
      resolveAddressClientSearch: async (_query: string, _options: unknown, hooks: Parameters<AddressSearch>[1]) => {
        page.searches += 1;
        return search(page, hooks);
      },
    });
  return select(new HTMLInputElement(), { addressLine: '1 Main St', city: 'Springfield', state: 'IL',
    postalCode: '62701', country: 'United States' }, [], { parentElement: {} });
}

describe("TailorIT's changes for a page without focus (engine/README.md)", () => {
  // 2026-12-09 (the owner: "every element filled and the application completed end to end with no human, in every
  // case, including background tabs and unfocused windows"; background FX5 step 4).
  it("sends the focusout Chrome withholds from a page without focus, after the input's blur, and no second one", async () => {
    const fill = fillDefaultInputField();
    const unfocused = textBox(false);
    await fill(unfocused.input, 'Springfield');
    expect(unfocused.input.value).toBe('Springfield');
    expect(unfocused.heard).toEqual(['focus()', 'input', 'change', 'blur', 'keydown', 'keyup', 'blur()', 'focusout',
      'focus', 'click', 'change', 'blur']);
    // Bubbling and composed, as Chrome's: React 17 and later hear it at their root as onBlur.
    expect(unfocused.focusouts.map((event) => [event.bubbles, event.composed])).toEqual([[true, true]]);
    // A page with focus hears Chrome's own, and nothing more.
    const focused = textBox(true);
    await fill(focused.input, 'Springfield');
    expect(focused.heard).toEqual(['focus()', 'input', 'change', 'blur', 'keydown', 'keyup', 'blur()', 'blur', 'focusout',
      'focus', 'click', 'change', 'blur']);
    expect(focused.focusouts).toHaveLength(1);
  });

  // 2026-12-09 (the same; background FX5 step 5): the reference waited for the page's focus until the run's step cap.
  it("waits at most 5 s in all for ADP's address lookup to have focus, then has the address typed plainly", async () => {
    const { ADDRESS_FOCUS_WAIT_MS } = await import(/* @vite-ignore */ ADP_CONSTANTS) as { ADDRESS_FOCUS_WAIT_MS: number };
    expect(ADDRESS_FOCUS_WAIT_MS).toBe(5_000);
    const searched: AddressSearch = async () => ({ success: true, rounds: 1 });
    // A background tab, and a shown window behind another application's: no focus comes.
    for (const unfocused of [{ hidden: true, focused: false }, { hidden: false, focused: false }]) {
      const page = { ...unfocused, clock: 0, searches: 0 };
      expect(await lookUpAddress(page, searched)).toBe('unavailable');
      expect(page.searches).toBe(0);
      expect(page.clock).toBeGreaterThanOrEqual(ADDRESS_FOCUS_WAIT_MS);
      expect(page.clock).toBeLessThanOrEqual(ADDRESS_FOCUS_WAIT_MS + 150);
    }
    // Focus back within it (a second after the lookup began): the lookup searches as before.
    const back: AddressPage = { hidden: false, clock: 0, searches: 0, get focused() {
      return this.clock >= 1_000;
    } };
    expect(await lookUpAddress(back, searched)).toBe('committed');
    expect([back.searches, back.clock]).toEqual([1, 1_050]);
  });

  it("shares that wait between the lookup's restarts: focus lost while it searches ends it within 5 s too",
    async () => {
      const { ADDRESS_FOCUS_WAIT_MS } = await import(/* @vite-ignore */ ADP_CONSTANTS) as
        { ADDRESS_FOCUS_WAIT_MS: number };
      const page = { hidden: false, focused: true, clock: 0, searches: 0 };
      const captured: string[] = [];
      const outcome = await lookUpAddress(page, async (current, hooks) => {
        current.focused = false;
        captured.push((await hooks.capture('1 Main St, Springfield, IL 62701, United States')).status);
        return { success: false, rounds: 1 };
      });
      expect([outcome, page.searches, captured]).toEqual(['unavailable', 1, ['failed']]);
      expect(page.clock).toBeGreaterThanOrEqual(ADDRESS_FOCUS_WAIT_MS);
      expect(page.clock).toBeLessThanOrEqual(ADDRESS_FOCUS_WAIT_MS + 150);
    });
});
