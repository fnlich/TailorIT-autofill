/*
 * Paylocity's personal address, 2026-12-16 (engine/README.md "Changes since v4.0"; the owner, on Address Line 1 left
 * empty and "Austin, TX" in Address Line 2: "my profile has Address1, and Address2 is empty. But as you can see the
 * screenshot. it is not exactly filled. This is occured on paylocity. Fix it", then, with the reference's own run, the
 * street and city typed in Address Line 1 and the address chosen from Paylocity's list: "You can refer this image and
 * refer-source code"):
 * - the lookup (engine/src/sites/paylocity/address-client-search.ts, the shared driver sites/address-client-search.ts)
 *   run against the worker's own client search (src/background/engine/search.ts createClientSearch): what it types,
 *   and which suggestion it chooses, offered only the person's address (matchesPaylocityAddressCandidate);
 * - what an Address Line 2 may hold and still be emptied (isPaylocityHomePlaceText): the home place alone.
 * The page's part is in src/adapters/paylocity/engine-address.browser.test.ts. The addresses are made up.
 */
import { describe, expect, it } from 'vitest';
import { createClientSearch } from '../src/background/engine/search';

/** Engine modules that read nothing but plain data (page scripts the tools' typecheck does not read): imported. */
const PAYLOCITY_ADDRESS = '../engine/src/sites/paylocity/address-client-search.ts';

interface AddressParts {
  street: string;
  line2: string;
  city: string;
  state: string;
  zip: string;
  country: string;
}
interface Candidate {
  candidate_key: string;
  value: string;
  text: string;
}
interface SearchResult {
  success: boolean;
  rounds: number;
  reason?: string;
  selected?: Candidate;
}
interface Handlers {
  requestStep(body: Record<string, unknown>): Promise<Record<string, unknown>>;
  capture(query: string): Promise<{ status: string; candidates: Candidate[] }>;
  readCurrent(query: string): Promise<{ status: string; candidates: Candidate[] }>;
  commit(candidate: Candidate): Promise<boolean>;
}
interface AddressModule {
  PAYLOCITY_LOCATION_MAX_LENGTH: number;
  getPaylocityAddressParts(street: string, record: Record<string, unknown>): AddressParts;
  getPaylocityAddressOriginal(street: string, record: Record<string, unknown>): string;
  resolvePaylocityAddress(original: string, handlers: Handlers, address?: { street: string; city: string }):
    Promise<SearchResult>;
  matchesPaylocityAddressCandidate(text: string, target: Partial<AddressParts>): boolean;
  isPaylocityHomePlaceText(value: string, parts: Partial<AddressParts>): boolean;
}
const paylocity = async () => await import(/* @vite-ignore */ PAYLOCITY_ADDRESS) as AddressModule;

/** The worker's answers for Paylocity's address fields (their labels as Paylocity words them), and the country the
 *  filler adds (paylocity.ts: the person's location's). */
const RECORD = { 'Address Line 1': '4417 Quillfeather Lane', City: 'Austin', State: 'TX', 'Zip Code': '78701',
  Country: 'United States' };
const TARGET = { street: '4417 Quillfeather Lane', line2: '', city: 'Austin', state: 'TX', zip: '78701' };

describe("Paylocity's address suggestions, the person's alone", () => {
  it('reads a suggestion as the address when its street, unit, city, state and postal code are the profile\'s', async () => {
    const { matchesPaylocityAddressCandidate: matches } = await paylocity();
    expect(matches('4417 Quillfeather Lane, Austin, TX 78701', TARGET)).toBe(true);
    // The street's suffix and directions in either form, a ZIP+4, the state by its name in the profile.
    expect(matches('4417 Quillfeather Ln, Austin, TX 78701-4402', TARGET)).toBe(true);
    expect(matches('4417 Quillfeather Lane, Austin, TX 78701', { ...TARGET, state: 'Texas' })).toBe(true);
    expect(matches('12 E 51st 1/2 St, Austin, TX 78701', { ...TARGET, street: '12 East 51st 1/2 Street' })).toBe(true);
    // Another house, another street of the number, a unit the person's address lacks, another place.
    expect(matches('4471 Quillfeather Lane, Austin, TX 78701', TARGET)).toBe(false);
    expect(matches('12 E 51st St, Austin, TX 78701', { ...TARGET, street: '12 East 51st 1/2 Street' })).toBe(false);
    expect(matches('4417 Quillfeather Lane Apt 2, Austin, TX 78701', TARGET)).toBe(false);
    expect(matches('4417 Quillfeather Lane, Round Rock, TX 78664', TARGET)).toBe(false);
    expect(matches('4417 Quillfeather Lane, Austin, AR 78701', TARGET)).toBe(false);
    expect(matches('4417 Quillfeather Lane, Austin, TX 78702', TARGET)).toBe(false);
    // The profile's second line is the address's unit.
    expect(matches('4417 Quillfeather Lane Apt 9, Austin, TX 78701', { ...TARGET, line2: 'Unit 9' })).toBe(true);
    expect(matches('4417 Quillfeather Lane, Austin, TX 78701', { ...TARGET, line2: 'Unit 9' })).toBe(false);
    // Not a suggestion's shape, or nothing to read it against.
    expect(matches('4417 Quillfeather Lane', TARGET)).toBe(false);
    expect(matches('4417 Quillfeather Lane, Austin, TX 78701', { ...TARGET, street: '' })).toBe(false);
  });

  it('keys the address\'s parts by the answers\' labels, as the filler\'s search reads them', async () => {
    const { getPaylocityAddressParts, getPaylocityAddressOriginal } = await paylocity();
    expect(getPaylocityAddressParts('4417 Quillfeather Lane', RECORD)).toEqual({ ...TARGET, country: 'United States' });
    expect(getPaylocityAddressParts('', { ...RECORD, 'Address Line 2': 'Unit 9' }).line2).toBe('Unit 9');
    expect(getPaylocityAddressOriginal('4417 Quillfeather Lane', RECORD))
      .toBe('4417 Quillfeather Lane, Austin, TX 78701, United States');
  });
});

/** The lookup on a list that answers each text typed with `lists[text]` (none for any other), the filler offering the
 *  worker only the person's address as address-search-dom.ts readCurrent does, the worker's client search answering its
 *  steps: what was typed, what the first request said, which suggestion was chosen. */
async function lookUp(lists: Record<string, string[]>) {
  const module = await paylocity();
  const worker = createClientSearch(() => 0, () => 'pay');
  const typed: string[] = [];
  const requests: Array<Record<string, unknown>> = [];
  let chosen: Candidate | null = null;
  const target = module.getPaylocityAddressParts('4417 Quillfeather Lane', RECORD);
  const listFor = (query: string) => (lists[query] ?? []).map((text, index) => ({ candidate_key: `a1:${index}`,
    value: text, text }));
  const offered = (query: string) => ({ status: listFor(query).length > 0 ? 'ready' : 'no-results',
    candidates: listFor(query).filter((option) => module.matchesPaylocityAddressCandidate(option.text, target)) });
  const result = await module.resolvePaylocityAddress(module.getPaylocityAddressOriginal(target.street, RECORD), {
    requestStep: async (body) => {
      requests.push(body);
      return worker.step(body);
    },
    capture: async (query) => {
      typed.push(query);
      return offered(query);
    },
    readCurrent: async (query) => offered(query),
    commit: async (candidate) => {
      chosen = candidate;
      return true;
    },
  }, { street: target.street, city: target.city });
  return { result, typed, first: requests[0], chosen: chosen as Candidate | null };
}

describe("Paylocity's address lookup with the worker's search", () => {
  it('types the street and city, as the reference did, and chooses the person\'s address among the neighbours',
    async () => {
      const { result, typed, first, chosen } = await lookUp({ '4417 Quillfeather Lane, Austin': [
        '4417 Quillfeather Lane Apt 2, Austin, TX 78701', '4471 Quillfeather Lane, Austin, TX 78701',
        '4417 Quillfeather Lane, Austin, TX 78701', '4417 Quillfeather Lane, Round Rock, TX 78664'] });
      expect(first).toMatchObject({ source: 'paylocity', max_query_length: 40,
        address: { street: '4417 Quillfeather Lane', city: 'Austin' },
        original_answer: '4417 Quillfeather Lane, Austin, TX 78701, United States' });
      // Before, the first search was the whole address (55 characters): the lookup ended at once, nothing typed.
      expect(typed).toEqual(['4417 Quillfeather Lane, Austin']);
      expect(result).toMatchObject({ success: true, rounds: 1 });
      expect(chosen?.text).toBe('4417 Quillfeather Lane, Austin, TX 78701');
    });

  it('searches the street alone where the street and city list nothing of the address, then gives up', async () => {
    const found = await lookUp({ '4417 Quillfeather Lane, Austin': ['4471 Quillfeather Lane, Austin, TX 78701'],
      '4417 Quillfeather Lane': ['4417 Quillfeather Ln, Austin, TX 78701-4402'] });
    expect(found.typed).toEqual(['4417 Quillfeather Lane, Austin', '4417 Quillfeather Lane']);
    expect(found.chosen?.text).toBe('4417 Quillfeather Ln, Austin, TX 78701-4402');
    const none = await lookUp({ '4417 Quillfeather Lane, Austin': ['4471 Quillfeather Lane, Austin, TX 78701'] });
    expect(none.typed).toEqual(['4417 Quillfeather Lane, Austin', '4417 Quillfeather Lane']);
    expect(none.result).toMatchObject({ success: false, reason: 'no-matching-address' });
    expect(none.chosen).toBeNull();
  });
});

describe('an Address Line 2 that holds the home place alone', () => {
  it('reads the city, state, postal code and country as the home place, any other words as a second line', async () => {
    const { isPaylocityHomePlaceText: homePlace } = await paylocity();
    const parts = { city: 'Austin', state: 'TX', zip: '78701', country: 'United States' };
    for (const value of ['Austin, TX', 'Austin, Texas 78701', 'Austin TX 78701-4402', 'Austin, TX, United States',
      'austin', 'TX 78701']) expect(homePlace(value, parts), value).toBe(true);
    for (const value of ['Unit 9', 'Apt 2, Austin', 'Dallas, TX', 'Austin, TX 75201', '', '   ']) {
      expect(homePlace(value, parts), value).toBe(false);
    }
    // The state by its name in the answers; nothing to compare with.
    expect(homePlace('Austin, TX', { ...parts, state: 'Texas' })).toBe(true);
    expect(homePlace('Austin', { city: '', state: '', zip: '', country: '' })).toBe(false);
  });
});
