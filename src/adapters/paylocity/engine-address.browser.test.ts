/*
 * TailorIT's changes to the autofill engine's Paylocity personal address (engine/src/sites/paylocity; engine/README.md
 * "Changes since v4.0"), 2026-12-16 (the owner, on Address Line 1 left empty and "Austin, TX" in Address Line 2: "my
 * profile has Address1, and Address2 is empty. But as you can see the screenshot. it is not exactly filled. This is
 * occured on paylocity. Fix it"; then, with the reference's own run, the street and city typed in Address Line 1 and
 * the address chosen from Paylocity's list: "You can refer this image and refer-source code"):
 * - Address Line 1: the engine's lookup (address-search-dom.ts fillPaylocityAddressWithClientSearch) types what the
 *   worker's own client search names (src/background/engine/search.ts createClientSearch, behind the engine's port) and
 *   chooses the person's address from the list. Paylocity's list is stood in for as the reference's code reads it
 *   (address-search-dom.js: the box's aria-controls list, its options' titles, "<street>, <city>, <ST> <zip>", shown
 *   while the box is aria-expanded; choosing one writes the street, city, state and zip).
 * - Address Line 2 (operations.ts clearPaylocityStrayAddressLine2): the home place alone in it is emptied where the
 *   profile has no second line, before the address is written (paylocity.ts fillRegularFields).
 * No capture shows Paylocity's address; the markup is shaped on the engine's selectors. The address is made up.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createClientSearch } from '../../background/engine/search';

interface Rule {
  type: string;
  label: string;
  $input?: Element;
}
interface SearchModule {
  fillPaylocityAddressWithClientSearch(input: HTMLInputElement, street: string, record: Record<string, unknown>):
    Promise<boolean>;
}
interface OperationsModule {
  clearPaylocityStrayAddressLine2(record: Record<string, unknown>, options?: { wait?: (ms: number) => Promise<void> }):
    Promise<boolean>;
}
interface FillerModule {
  Paylocity: { prototype: object };
}
interface BaseModule {
  BaseFiller: { prototype: { fillRegularFields(rules: Rule[]): Promise<unknown> } };
}

/** Page scripts the tools' typecheck does not read (a glob: Vite finds the modules, and what they import, before the
 *  tests run). */
const ENGINE = import.meta.glob(['../../../engine/src/sites/paylocity/address-search-dom.ts',
  '../../../engine/src/sites/paylocity/operations.ts', '../../../engine/src/sites/paylocity.ts',
  '../../../engine/src/sites/base-filler.ts']);
const engineModule = async <T>(path: string): Promise<T> => {
  const load = ENGINE[`../../../engine/src/${path}`];
  if (load === undefined) throw new Error(`no engine module ${path}`);
  return await load() as T;
};

/** The worker's client search, answering the engine's port as src/background/engine/handlers.ts does. */
let worker = createClientSearch(() => Date.now(), () => 'pay');
/** What the engine asked the worker. */
const steps: Array<Record<string, unknown>> = [];

beforeAll(() => {
  const listeners: Array<(message: unknown) => void> = [];
  const port = {
    name: 'tia-engine',
    onMessage: { addListener: (listener: (message: unknown) => void) => void listeners.push(listener) },
    onDisconnect: { addListener: () => undefined },
    postMessage: (message: { kind?: string; id?: number; name?: string; body?: Record<string, unknown> }) => {
      if (message.kind !== 'req') return;
      let data: unknown = null;
      if (message.name === 'resolveAutofillClientSearchStep') {
        steps.push(message.body ?? {});
        data = worker.step(message.body);
      }
      queueMicrotask(() => {
        for (const listener of listeners) listener({ kind: 'res', id: message.id, data });
      });
    },
    disconnect: () => undefined,
  };
  vi.stubGlobal('chrome', { runtime: { id: 'tailorit-test', connect: () => port,
    getManifest: () => ({ version: '4.0.0' }), lastError: undefined } });
});

/** What the tests mounted, taken out after each. */
const mounted: HTMLElement[] = [];
afterEach(() => {
  for (const host of mounted.splice(0)) host.remove();
  steps.length = 0;
  worker = createClientSearch(() => Date.now(), () => 'pay');
});

/** The worker's answers for the address's fields, and the country the filler adds (paylocity.ts). */
const RECORD = { 'Address Line 1': '4417 Quillfeather Lane', City: 'Austin', State: 'TX', 'Zip Code': '78701',
  Country: 'United States' };

/**
 * Paylocity's personal address, Address Line 2 holding `line2`; its Address Line 1 lists `lists[text]` for each text
 * typed (nothing for any other), and choosing an option writes its street, city, state and zip, as Paylocity does.
 * Returns the boxes and the texts typed in Address Line 1.
 */
function addressSection(lists: Record<string, string[]>, line2 = '') {
  const host = document.createElement('div');
  host.setHTMLUnsafe(`<div data-automation-id="public-site-address">
    <div class="form-group form-required"><label for="public-site-address-address-1">Address Line 1</label>
      <input type="text" id="public-site-address-address-1" role="combobox" aria-autocomplete="list"
        aria-controls="public-site-address-address-1-listbox" aria-expanded="false" autocomplete="off">
      <ul id="public-site-address-address-1-listbox" role="listbox"></ul></div>
    <div class="form-group"><label for="public-site-address-address-2">Address Line 2 (optional)</label>
      <input type="text" id="public-site-address-address-2"></div>
    <div class="form-group"><label for="public-site-address-city">City</label>
      <input type="text" id="public-site-address-city"></div>
    <div id="public-site-address-us-state-select-wrapper"><div class="input-select-input-single-value"></div>
      <input type="text" id="public-site-address-us-state"></div>
    <div class="form-group"><label for="public-site-address-zip">Zip Code</label>
      <input type="text" id="public-site-address-zip"></div>
  </div>`);
  document.body.append(host);
  mounted.push(host);
  const box = (id: string) => host.querySelector<HTMLInputElement>(`#public-site-address-${id}`)!;
  const line1 = box('address-1');
  const list = host.querySelector('ul')!;
  box('address-2').value = line2;
  const typed: string[] = [];
  line1.addEventListener('input', () => {
    const query = line1.value;
    if (query !== '') typed.push(query);
    // eslint-disable-next-line no-restricted-globals -- the stand-in page's own delay, as Paylocity draws its list late
    setTimeout(() => {
      if (line1.value !== query) return;
      const texts = lists[query] ?? [];
      list.replaceChildren(...texts.map((text) => {
        const option = document.createElement('li');
        option.setAttribute('role', 'option');
        option.title = text;
        option.textContent = text;
        option.addEventListener('click', () => {
          const [, street, city, state, zip] = /^(.+),\s*([^,]+),\s*([A-Z]{2})\s+(\S+)$/.exec(text)!;
          line1.value = street!;
          box('city').value = city!;
          host.querySelector('.input-select-input-single-value')!.textContent = state!;
          box('zip').value = zip!;
          list.replaceChildren();
          line1.setAttribute('aria-expanded', 'false');
        });
        return option;
      }));
      line1.setAttribute('aria-expanded', String(texts.length > 0));
    }, 30);
  });
  return { line1, line2: box('address-2'), city: box('city'), zip: box('zip'), typed };
}

describe("Paylocity's Address Line 1, chosen from Paylocity's list", () => {
  it("types the street and city, as the reference did, and chooses the person's address among the neighbours",
    async () => {
      const { fillPaylocityAddressWithClientSearch } = await engineModule<SearchModule>(
        'sites/paylocity/address-search-dom.ts');
      const page = addressSection({ '4417 Quillfeather Lane, Austin': ['4471 Quillfeather Lane, Austin, TX 78701',
        '4417 Quillfeather Lane Apt 2, Austin, TX 78701', '4417 Quillfeather Lane, Austin, TX 78701-4402'] });
      expect(await fillPaylocityAddressWithClientSearch(page.line1, '4417 Quillfeather Lane', RECORD)).toBe(true);
      // Before, the worker's first search was the whole address with its state, zip and country (55 characters, past
      // Paylocity's 40): the lookup ended at once, nothing typed, and Address Line 1 stayed empty.
      expect(page.typed).toEqual(['4417 Quillfeather Lane, Austin']);
      expect(steps[0]).toMatchObject({ max_query_length: 40, address: { street: '4417 Quillfeather Lane', city: 'Austin' } });
      expect([page.line1.value, page.city.value, page.zip.value]).toEqual(['4417 Quillfeather Lane', 'Austin',
        '78701-4402']);
    });

  it('never chooses a suggestion that is not the person’s address, offering the worker none of them', async () => {
    const { fillPaylocityAddressWithClientSearch } = await engineModule<SearchModule>(
      'sites/paylocity/address-search-dom.ts');
    // The same street in another town, and another unit: neither is the person's address.
    const page = addressSection({ '4417 Quillfeather Lane, Austin': ['4417 Quillfeather Lane, Round Rock, TX 78664'],
      '4417 Quillfeather Lane': ['4417 Quillfeather Lane, Round Rock, TX 78664',
        '4417 Quillfeather Lane Apt 2, Austin, TX 78701'] });
    await fillPaylocityAddressWithClientSearch(page.line1, '4417 Quillfeather Lane', RECORD);
    expect(page.typed.slice(0, 2)).toEqual(['4417 Quillfeather Lane, Austin', '4417 Quillfeather Lane']);
    expect([page.city.value, page.zip.value]).toEqual(['', '']);
    expect(page.line1.value).not.toMatch(/Apt 2/);
  });
});

describe("Paylocity's Address Line 2 with the home place alone in it", () => {
  it('is emptied where the profile has no second line, and any second line is kept', async () => {
    const { clearPaylocityStrayAddressLine2: clear } = await engineModule<OperationsModule>(
      'sites/paylocity/operations.ts');
    const now = async () => undefined;
    const stray = addressSection({}, 'Austin, TX');
    let heard = 0;
    stray.line2.addEventListener('input', () => {
      heard += 1;
    });
    expect(await clear(RECORD, { wait: now })).toBe(true);
    expect(stray.line2.value).toBe('');
    expect(heard).toBe(1);
    mounted.splice(0).forEach((host) => host.remove());
    // A second line of the person's own words, or the profile's own second line, which the fill writes: kept.
    const unit = addressSection({}, 'Unit 9');
    expect(await clear(RECORD, { wait: now })).toBe(false);
    expect(unit.line2.value).toBe('Unit 9');
    mounted.splice(0).forEach((host) => host.remove());
    const own = addressSection({}, 'Austin, TX');
    expect(await clear({ ...RECORD, 'Address Line 2': 'Unit 9' }, { wait: now })).toBe(false);
    expect(own.line2.value).toBe('Austin, TX');
  });

  it("is emptied before the filler writes the address (paylocity.ts fillRegularFields)", async () => {
    const { Paylocity } = await engineModule<FillerModule>('sites/paylocity.ts');
    const { BaseFiller } = await engineModule<BaseModule>('sites/base-filler.ts');
    const page = addressSection({}, 'Austin, TX');
    const seen: string[] = [];
    const base = BaseFiller.prototype.fillRegularFields;
    BaseFiller.prototype.fillRegularFields = async (rules: Rule[]) => {
      for (const rule of rules) seen.push(`${rule.label}: Address Line 2 "${page.line2.value}"`);
    };
    try {
      const filler = Object.assign(Object.create(Paylocity.prototype) as {
        fillRegularFields(rules: Rule[]): Promise<void>;
      }, { answer: { regular: RECORD }, personalAddressCountry: 'United States' });
      await filler.fillRegularFields([{ type: 'text', label: 'Email' },
        { type: 'text', label: 'City', $input: page.city },
        { type: 'text', label: 'Address Line 1', $input: page.line1 }]);
    } finally {
      BaseFiller.prototype.fillRegularFields = base;
    }
    expect(seen).toEqual(['Email: Address Line 2 "Austin, TX"', 'Address Line 1: Address Line 2 ""',
      'City: Address Line 2 ""']);
  });
});
