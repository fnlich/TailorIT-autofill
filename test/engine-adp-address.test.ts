/*
 * ADP Workforce Now's address and dates, 2026-12-11 (engine/README.md "Changes since v4.0"; the owner, on Address
 * Line 1 typed plainly, red, Google's suggestions under it: "you should follow how to write the answer on refer-source
 * (check again). Maybe write whole address on Address Line1, and select").
 * - The lookup (engine/src/sites/adp-workforcenow/native-address.ts selectAdpNativeAddress) is run against the worker's
 *   own client search (src/background/engine/search.ts createClientSearch: what it types, what it chooses), the shared
 *   driver (sites/address-client-search.ts, sites/client-search-execution.ts) and the module's own reading of Google's
 *   list, each function read from its file as test/engine-fixes.test.ts reads them. Google's list is stood in for as
 *   the reference's code reads it (native-address.js: a .pac-container of .pac-item rows, each a .pac-icon, the
 *   street's .pac-item-query and a span beside it; the row ArrowDown reaches is .pac-item-selected, and Enter chooses
 *   it).
 * - A date the worker answered year first, in ADP's date picker (date-answer.ts adpDatePickerAnswer, through the
 *   filler's text handler, index.ts getFieldHandlers).
 * The addresses are made up (the golden profile's, src/core/plan/plan.testkit.ts).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { bestPlace } from '../src/background/engine/match';
import { createClientSearch } from '../src/background/engine/search';

const SRC = fileURLToPath(new URL('../engine/src', import.meta.url));
const NATIVE_ADDRESS = 'sites/adp-workforcenow/native-address.ts';
const CLIENT_SEARCH = 'sites/address-client-search.ts';
const CLIENT_SEARCH_EXECUTION = 'sites/client-search-execution.ts';
const DATE_ANSWER = 'sites/adp-workforcenow/date-answer.ts';
const ADP_FILLER = 'sites/adp-workforcenow/index.ts';
/** Engine modules that read nothing but plain data (page scripts the tools' typecheck does not read): imported. */
const ADDRESS = '../engine/src/sites/adp-workforcenow/address.ts';
const ADP_CONSTANTS = '../engine/src/constants/sites/adp-workforcenow.ts';

/** The function `head` starts in `file` (up to the next top-level function), as JavaScript, given `scope` as the names
 *  it reads from its module (test/engine-fixes.test.ts functionOf). */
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

/** The method `head` starts in `file`'s class (its body, braces counted), as a function of the same name, given `scope`
 *  as the names it reads from its module (test/engine-fixes.test.ts methodOf). */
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
  const method = source.slice(start, end + 1).trim();
  const text = method.startsWith('async ') ? `async function ${method.slice('async '.length)}` : `function ${method}`;
  const js = ts.transpileModule(text, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  const name = /function ([\w$]+)\(/.exec(text)?.[1] ?? '';
  return new Function(...Object.keys(scope), `${js}\nreturn ${name};`)(...Object.values(scope)) as T;
}

interface AddressTarget {
  addressLine: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}
interface AddressModule {
  getAdpAddressSearchText(target: AddressTarget): string;
  getAdpAddressTargetValue(label: string, target: AddressTarget): string;
  matchesAdpNativeAddressOption(primary: string, secondary: string, target: AddressTarget): boolean;
  matchesAdpAddressTargetValue(label: string, value: string, target: AddressTarget): boolean;
  isAdpAddressCountryCompatible(country: string, other: string): boolean;
}
const address = async () => await import(/* @vite-ignore */ ADDRESS) as AddressModule;

/** The person's address as the worker answers ADP's fields (its State / Territory is ADP's option). */
const TARGET: AddressTarget = { addressLine: '4417 Quillfeather Lane', city: 'Austin', state: 'TX - Texas',
  postalCode: '78701', country: 'United States' };

/** A part of a suggestion's row: a tag, its classes, its text. */
class Part {
  constructor(readonly tag: string, readonly classes: string[], readonly textContent: string) {}

  matches(selector: string): boolean {
    if (selector !== 'span:not(.pac-icon)') throw new Error(`no stand-in for ${selector}`);
    return this.tag === 'span' && !this.classes.includes('pac-icon');
  }
}

/** Google's suggestion list (.pac-container): the rows it shows for what was typed last. */
class Menu {
  rows: Row[] = [];
  shown = false;

  get visible(): boolean {
    return this.shown && this.rows.length > 0;
  }

  querySelectorAll(selector: string): Row[] {
    if (selector !== '.pac-item') throw new Error(`no stand-in for ${selector}`);
    return this.rows;
  }

  querySelector(selector: string): Row | null {
    if (selector !== '.pac-item-selected') throw new Error(`no stand-in for ${selector}`);
    return this.rows.find((row) => row.selected) ?? null;
  }
}

/** One suggestion (.pac-item): its icon, its street (.pac-item-query) and its place beside it. */
class Row {
  readonly isConnected = true;
  readonly children: Part[];
  selected = false;
  readonly classList = {
    contains: (name: string) => name === 'pac-item' || (name === 'pac-item-selected' && this.selected),
  };

  constructor(private readonly menu: Menu, readonly street: string, readonly place: string) {
    this.children = [new Part('span', ['pac-icon', 'pac-icon-marker'], ''),
      new Part('span', ['pac-item-query'], street), new Part('span', [], place)];
  }

  get textContent(): string {
    return this.children.map((part) => part.textContent).join('');
  }

  get visible(): boolean {
    return this.menu.visible && this.menu.rows.includes(this);
  }

  querySelector(selector: string): Part | null {
    if (selector !== '.pac-item-query') throw new Error(`no stand-in for ${selector}`);
    return this.children[1] ?? null;
  }

  getAttribute(): null {
    return null;
  }

  getBoundingClientRect() {
    return { left: 0, top: 0, width: 300, height: 30 };
  }

  dispatchEvent(): boolean {
    throw new Error('a suggestion is chosen by its keys here, never clicked');
  }
}

/** A box of the address ADP fills itself once a suggestion is chosen (City, Zip Code), or never (State / Territory):
 *  the page's HTMLElement here. */
class Box {
  value = '';
}

/** What one lookup did: what it typed, the keys it sent, the options each search offered the worker, its outcome and
 *  the boxes at its end. */
interface Lookup {
  outcome: string;
  typed: string[];
  keys: string[];
  offered: string[][];
  street: string;
  city: string;
  zip: string;
  state: string;
}

/**
 * selectAdpNativeAddress for TARGET, on a page whose Google list answers each text typed with `suggestions[text]` (none
 * for any other), the worker's client search answering its steps. Choosing a row (ArrowDown to it, Enter) closes the
 * list, writes the row's street in the box and fills City and Zip Code as ADP does, from `details`.
 */
async function lookUp(suggestions: Record<string, Array<[string, string]>>,
  details: { city: string; zip: string } = { city: 'Austin', zip: '78701' }): Promise<Lookup> {
  const addressModule = await address();
  const { ADDRESS_FOCUS_WAIT_MS, ADDRESS_OWNER_SELECTOR } = await import(/* @vite-ignore */ ADP_CONSTANTS) as
    { ADDRESS_FOCUS_WAIT_MS: number; ADDRESS_OWNER_SELECTOR: string };
  let clock = 0;
  const clockNow = { now: () => clock };
  const wait = async (ms: number) => {
    clock += ms;
  };
  const menu = new Menu();
  const body = {};
  const listeners = { addEventListener: () => undefined, removeEventListener: () => undefined };
  const doc = { body, activeElement: body as object, hidden: false, hasFocus: () => true, defaultView: listeners,
    ...listeners, querySelectorAll: (selector: string) => (selector === '.pac-container' ? [menu] : []) };
  const typed: string[] = [];
  const keys: string[] = [];
  const city = new Box();
  const zip = new Box();
  const state = new Box();
  class HTMLInputElement extends EventTarget {
    readonly id = 'PersonalAddress_address_line1';
    readonly ownerDocument = doc;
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
  const street = new HTMLInputElement();
  // Google's lookup: a list for each text typed; ArrowDown and Enter choose a row of it.
  street.addEventListener('input', () => {
    typed.push(street.value);
    menu.rows = (suggestions[street.value] ?? []).map(([text, place]) => new Row(menu, text, place));
    menu.shown = menu.rows.length > 0;
  });
  street.addEventListener('keydown', (event) => {
    const key = (event as Event & { key: string }).key;
    keys.push(key);
    const at = menu.rows.findIndex((row) => row.selected);
    if (key === 'ArrowDown' && at + 1 < menu.rows.length) {
      menu.rows.forEach((row, index) => {
        row.selected = index === at + 1;
      });
    }
    const chosen = menu.rows[at];
    if (key === 'Enter' && chosen !== undefined) {
      menu.shown = false;
      street.value = chosen.street;
      city.value = details.city;
      zip.value = details.zip;
    }
  });
  const offered: string[][] = [];
  let sessions = 0;
  const worker = createClientSearch(() => clock, () => `session-${(sessions += 1)}`);
  class CancelledError extends Error {}
  class SkippedError extends Error {}
  const executionRequest = functionOf(CLIENT_SEARCH_EXECUTION, 'function executionRequest(', {});
  const requestClientSearchWithExecution = functionOf(CLIENT_SEARCH_EXECUTION,
    'async function requestClientSearchWithExecution(', { checkpoint: () => undefined, cancellableDelay: wait,
      executionRequest, Date: clockNow });
  const resolveAddressClientSearch = functionOf(CLIENT_SEARCH, 'async function resolveAddressClientSearch(', {
    checkpoint: () => undefined, CancelledError, SkippedError, requestClientSearchWithExecution, executionRequest });
  const isVisible = (element: { visible?: boolean }) => element.visible === true;
  const getEnabledPacItems = functionOf(NATIVE_ADDRESS, 'function getEnabledPacItems(', { isVisible });
  const select = functionOf<(street: object, target: object, dependents: object[], owner: object) => Promise<string>>(
    NATIVE_ADDRESS, 'async function selectAdpNativeAddress(', {
      HTMLInputElement, HTMLElement: Box, ADDRESS_FOCUS_WAIT_MS, ADDRESS_OWNER_SELECTOR, Date: clockNow,
      cancellableDelay: wait, checkpoint: () => undefined, console: { info: () => undefined, debug: () => undefined },
      isVisible, isEditableInput: () => true, adpAddressCountryValue: () => 'United States',
      currentAdpAddressControl: (control: object) => control, currentAdpAddressOwner: (owner: object) => owner,
      adpAddressFieldValue: (control: Box) => control.value,
      capturePacMenu: functionOf(NATIVE_ADDRESS, 'function capturePacMenu(', { getEnabledPacItems }),
      isSamePacMenuSnapshot: functionOf(NATIVE_ADDRESS, 'function isSamePacMenuSnapshot(', {}),
      readPacCandidates: functionOf(NATIVE_ADDRESS, 'function readPacCandidates(', {}),
      dispatchKeyEvents: (target: EventTarget, key: string) => target.dispatchEvent(Object.assign(new Event('keydown'),
        { key })),
      window: {}, PointerEvent: Event, MouseEvent: Event, ...addressModule,
      resolveAddressClientSearch,
      sendToBackground: async ({ name, body: step }: { name: string; body: Record<string, unknown> }) => {
        expect(name).toBe('resolveAutofillClientSearchStep');
        if (Array.isArray(step.options)) offered.push(step.options.map((option: { text: string }) => option.text));
        return worker.step(step);
      },
    });
  const dependents = [{ label: 'City', $input: city }, { label: 'State / Territory', $input: state },
    { label: 'Zip Code', $input: zip }];
  const outcome = await select(street, { ...TARGET }, dependents, { parentElement: {} });
  return { outcome, typed, keys, offered, street: street.value, city: city.value, zip: zip.value, state: state.value };
}

describe("ADP Workforce Now's address lookup (2026-12-11)", () => {
  it('asks the lookup with the street, the city and the state as the profile holds them', async () => {
    const { getAdpAddressSearchText } = await address();
    expect(getAdpAddressSearchText(TARGET)).toBe('4417 Quillfeather Lane, Austin, TX');
    // The state as the profile's own words give it, or ADP's code and name read as the code.
    expect(getAdpAddressSearchText({ ...TARGET, state: 'Texas' })).toBe('4417 Quillfeather Lane, Austin, Texas');
    expect(getAdpAddressSearchText({ ...TARGET, state: 'TX' })).toBe('4417 Quillfeather Lane, Austin, TX');
    expect(getAdpAddressSearchText({ ...TARGET, city: 'Toronto', state: 'ON - Ontario', country: 'Canada' }))
      .toBe('4417 Quillfeather Lane, Toronto, ON');
    // A code and a name of two states name none; no state, no city: the rest.
    expect(getAdpAddressSearchText({ ...TARGET, state: 'TX - California' })).toBe('4417 Quillfeather Lane, Austin');
    expect(getAdpAddressSearchText({ ...TARGET, state: '' })).toBe('4417 Quillfeather Lane, Austin');
    expect(getAdpAddressSearchText({ ...TARGET, city: '', state: '' })).toBe('4417 Quillfeather Lane');
  });

  it('types the whole address and chooses the one suggestion Google gives for it', async () => {
    const lookup = await lookUp({
      '4417 Quillfeather Lane, Austin, TX': [['4417 Quillfeather Lane', 'Austin, TX, USA']],
    });
    expect(lookup).toEqual({ outcome: 'committed', typed: ['4417 Quillfeather Lane, Austin, TX'],
      keys: ['ArrowDown', 'Enter'], offered: [['4417 Quillfeather Lane, Austin, TX, USA']],
      street: '4417 Quillfeather Lane', city: 'Austin', zip: '78701', state: '' });
  });

  it('offers the worker only the suggestions that are the address, so a near one never ends the lookup', async () => {
    const near: Array<[string, string]> = [['Quillfeather Lane', 'Austin, TX, USA'],
      ['4417 Quillfeather Lane', 'Georgetown, TX, USA']];
    const nearTexts = near.map(([text, place]) => `${text}, ${place}`);
    // What the worker alone chooses among them (by their words), with the address typed now (another town's street of
    // that number) and with the reference's answer as it was typed before (the street without the house's number):
    // both refused by the lookup's own check, which ended the lookup when the worker was offered them.
    expect(bestPlace('4417 Quillfeather Lane, Austin, TX', nearTexts))
      .toBe('4417 Quillfeather Lane, Georgetown, TX, USA');
    expect(bestPlace('4417 Quillfeather Lane, Austin, TX - Texas 78701, United States', nearTexts))
      .toBe('Quillfeather Lane, Austin, TX, USA');
    const { matchesAdpNativeAddressOption } = await address();
    expect(near.map(([text, place]) => matchesAdpNativeAddressOption(text, place, TARGET))).toEqual([false, false]);
    // The whole address draws only near ones: none is offered, and the worker names its next search, the street.
    const lookup = await lookUp({
      '4417 Quillfeather Lane, Austin, TX': near,
      '4417 Quillfeather Lane': [near[1]!, near[0]!, ['4417 Quillfeather Lane', 'Austin, TX, USA'],
        ['4417 Quillfeather Lane', 'Leander, TX, USA'], ['4417 Quillfeather Lane', 'Pflugerville, TX, USA']],
    });
    expect(lookup).toEqual({ outcome: 'committed',
      typed: ['4417 Quillfeather Lane, Austin, TX', '4417 Quillfeather Lane'],
      keys: ['ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter'],
      offered: [[], ['4417 Quillfeather Lane, Austin, TX, USA']],
      street: '4417 Quillfeather Lane', city: 'Austin', zip: '78701', state: '' });
  });

  it('chooses nothing where no suggestion is the address, and leaves the street to be typed plainly as before',
    async () => {
      const near: Array<[string, string]> = [['Quillfeather Lane', 'Austin, TX, USA'],
        ['4417 Quillfeather Lane', 'Georgetown, TX, USA']];
      const lookup = await lookUp({ '4417 Quillfeather Lane, Austin, TX': near, '4417 Quillfeather Lane': near,
        '4417 Quillfeather': near });
      // Each of the worker's searches typed, none chosen; the box given back as it was ('').
      expect(lookup).toEqual({ outcome: 'unavailable',
        typed: ['4417 Quillfeather Lane, Austin, TX', '4417 Quillfeather Lane', '4417 Quillfeather', ''], keys: [],
        offered: [[], [], []], street: '', city: '', zip: '', state: '' });
    });
});

describe("ADP Workforce Now's date picker (2026-12-11)", () => {
  /** An ADP text box: its classes and placeholder (fixtures/adp/jr6-questions2-blank's date picker reads
   *  "MM/DM/YYYY"). */
  class HTMLInputElement {
    readonly type = 'text';
    readonly classList: { contains(name: string): boolean };
    constructor(readonly className: string, readonly placeholder = '') {
      this.classList = { contains: (name: string) => className.split(' ').includes(name) };
    }
  }
  const datePickerAnswer = () => functionOf<(element: unknown, answer: unknown) => unknown>(DATE_ANSWER,
    'function adpDatePickerAnswer(', { HTMLInputElement });
  const picker = (placeholder: string) => new HTMLInputElement(
    'vdl-date-time-picker__input vdl-date-time-picker__input--lg', placeholder);

  it('writes a date the worker answered year first as the picker takes it, and anything else as it was', () => {
    const adpDatePickerAnswer = datePickerAnswer();
    expect(adpDatePickerAnswer(picker('MM/DD/YYYY'), '2027-01-15')).toBe('01/15/2027');
    expect(adpDatePickerAnswer(picker('MM/DM/YYYY'), ' 2027-01-15 ')).toBe('01/15/2027');
    for (const answer of ['01/15/2027', '2027-01', 'Two weeks after an offer', ['2027-01-15'], null]) {
      expect(adpDatePickerAnswer(picker('MM/DD/YYYY'), answer)).toBe(answer);
    }
    expect(adpDatePickerAnswer(new HTMLInputElement('vdl-textbox'), '2027-01-15')).toBe('2027-01-15');
    expect(adpDatePickerAnswer({ classList: { contains: () => true } }, '2027-01-15')).toBe('2027-01-15');
  });

  it("fills ADP's start-date question with the worker's date, where it was left empty", async () => {
    const written: Array<[string, unknown]> = [];
    const FIELD_TYPE = { TEXT: 'text', NUMBER: 'number', CHECKBOX: 'checkbox', SELECT: 'select', RADIOGROUP: 'radio' };
    const getFieldHandlers = methodOf<(this: object) => Record<string, { handler(rule: object, answer: unknown):
      Promise<unknown> }>>(ADP_FILLER, '  getFieldHandlers() {', {
      FIELD_TYPE, HTMLInputElement, adpDatePickerAnswer: datePickerAnswer(),
      isAdpDateInput: functionOf(DATE_ANSWER, 'function isAdpDateInput(', { HTMLInputElement }),
      normalizeAdpDateAnswer: functionOf(DATE_ANSWER, 'function normalizeAdpDateAnswer(', {}),
      isAdpWorkforceNowPhoneNumberLabel: () => false, isAdpInputAccepted: () => true,
      fillAdpWorkforceNowTextInput: async (input: { placeholder: string }, value: unknown) => {
        written.push([input.placeholder, value]);
        return true;
      },
    });
    const text = getFieldHandlers.call({ addressFallbackGuards: new WeakMap() })[FIELD_TYPE.TEXT]!;
    const label = 'If an offer is presented, how soon can you start?';
    expect(await text.handler({ label, $input: picker('MM/DD/YYYY') }, '2027-01-15')).toBe(true);
    expect(await text.handler({ label, $input: picker('MM/DM/YYYY') }, '2027-01-15')).toBe(true);
    // An answer that is no date stays unwritten in a MM/DD/YYYY box, as the reference left it.
    expect(await text.handler({ label, $input: picker('MM/DD/YYYY') }, 'Two weeks after an offer')).toBe(false);
    expect(written).toEqual([['MM/DD/YYYY', '01/15/2027'], ['MM/DM/YYYY', '01/15/2027']]);
  });
});
