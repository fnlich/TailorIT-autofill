/*
 * ADP Workforce Now's Address Line 1 while ADP's address lookup starts, 2026-12-11 (engine/README.md "Changes since
 * v4.0"; engine/src/sites/adp-workforcenow/native-address.ts waitForAdpAddressLookup, from index.ts runPreFillForm): on
 * the owner's captures, read-only with "Initializing..." as loaded, no country chosen (fixtures/adp/
 * jr7-adp1-personal-blank), and open with Google's lookup once one is (jr7-adp1-personal-filled: "pac-target-input",
 * "Enter a location"). The rules skip a read-only box, so read while the lookup starts the street was never the
 * lookup's.
 */
import { afterEach, describe, expect, it } from 'vitest';
import blankHtml from '../../../fixtures/adp/jr7-adp1-personal-blank.html?raw';
import filledHtml from '../../../fixtures/adp/jr7-adp1-personal-filled.html?raw';
import { startDeadline } from '../../dom/time';

interface EngineRule {
  type: string;
  label: string;
  $input?: Element;
}
interface NativeAddressModule {
  waitForAdpAddressLookup(doc?: Document): Promise<boolean>;
}
interface RulesModule {
  getRules(): Promise<EngineRule[]>;
}
interface ConstantsModule {
  ADDRESS_LOOKUP_START_WAIT_MS: number;
}

/** Page scripts the tools' typecheck does not read (a glob: Vite finds the modules, and what they import, before the
 *  tests run). */
const ENGINE = import.meta.glob(['../../../engine/src/sites/adp-workforcenow/native-address.ts',
  '../../../engine/src/sites/adp-workforcenow/rules.ts', '../../../engine/src/constants/sites/adp-workforcenow.ts']);
const engineModule = async <T>(path: string): Promise<T> => {
  const load = ENGINE[`../../../engine/src/${path}.ts`];
  if (load === undefined) throw new Error(`no engine module ${path}`);
  return await load() as T;
};
const nativeAddress = () => engineModule<NativeAddressModule>('sites/adp-workforcenow/native-address');
const rules = () => engineModule<RulesModule>('sites/adp-workforcenow/rules');
const constants = () => engineModule<ConstantsModule>('constants/sites/adp-workforcenow');

/** The personal step's address, as each capture draws it. */
const PERSONAL_STEP = '.personal-step-container:has(#PersonalAddress_address_line1)';

const mounted: HTMLElement[] = [];

/** The part of a capture `css` finds, mounted in this page. */
function mount(html: string, css: string): HTMLElement {
  const part = new DOMParser().parseFromString(html, 'text/html').querySelector(css);
  if (part === null) throw new Error(`no ${css} in the capture`);
  const host = document.createElement('div');
  host.setHTMLUnsafe(part.outerHTML);
  document.body.append(host);
  mounted.push(host);
  return host;
}

afterEach(() => {
  for (const host of mounted.splice(0)) host.remove();
});

const street = () => document.getElementById('PersonalAddress_address_line1') as HTMLInputElement;

/** Address Line 1 as ADP draws it while its lookup starts (jr7-adp1-personal-blank), or once it has (-filled). */
function drawStarting(input: HTMLInputElement, starting: boolean): void {
  input.readOnly = starting;
  input.placeholder = starting ? 'Initializing...' : 'Enter a location';
  input.classList.toggle('pac-target-input', !starting);
}

const streetRules = async () => (await (await rules()).getRules())
  .filter((rule) => rule.label === 'Address Line 1');

describe("the engine's ADP address lookup as it starts (jr7-adp1-personal-blank, jr7-adp1-personal-filled)", () => {
  it('reads Address Line 1 once the lookup has started for the country chosen, and it is then a rule', async () => {
    mount(filledHtml, PERSONAL_STEP);
    const input = street();
    drawStarting(input, true);
    // Read while the lookup starts, the street is no rule.
    expect(await streetRules()).toEqual([]);
    const started = performance.now();
    startDeadline(300, () => drawStarting(input, false));
    expect(await (await nativeAddress()).waitForAdpAddressLookup()).toBe(true);
    expect(performance.now() - started).toBeGreaterThanOrEqual(250);
    const found = await streetRules();
    expect(found.map((rule) => [rule.type, rule.$input])).toEqual([['text', input]]);
  });

  it('waits for nothing where the box is open, or where no country is chosen (as loaded)', async () => {
    mount(filledHtml, PERSONAL_STEP);
    const { waitForAdpAddressLookup } = await nativeAddress();
    let started = performance.now();
    expect(await waitForAdpAddressLookup()).toBe(true);
    expect(performance.now() - started).toBeLessThan(200);
    for (const host of mounted.splice(0)) host.remove();
    // No country chosen: the lookup does not start, and the page is read as it is.
    mount(blankHtml, PERSONAL_STEP);
    expect([street().readOnly, street().placeholder]).toEqual([true, 'Initializing...']);
    started = performance.now();
    expect(await waitForAdpAddressLookup()).toBe(false);
    expect(performance.now() - started).toBeLessThan(200);
  });

  it('reads the page as it is once the lookup has not started within its wait', async () => {
    mount(filledHtml, PERSONAL_STEP);
    drawStarting(street(), true);
    const { ADDRESS_LOOKUP_START_WAIT_MS } = await constants();
    expect(ADDRESS_LOOKUP_START_WAIT_MS).toBe(5_000);
    const started = performance.now();
    expect(await (await nativeAddress()).waitForAdpAddressLookup()).toBe(false);
    expect(performance.now() - started).toBeGreaterThanOrEqual(ADDRESS_LOOKUP_START_WAIT_MS - 50);
    expect(performance.now() - started).toBeLessThan(ADDRESS_LOOKUP_START_WAIT_MS + 1_000);
  });
});
