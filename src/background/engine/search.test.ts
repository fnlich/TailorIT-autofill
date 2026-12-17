import { describe, expect, it } from 'vitest';
import { bestOption, bestPlace, placeWords, similarity, words } from './match';
import { bestDegree } from './match';
import { clientSearchTerms, createClientSearch, isPlacesPredictions, isPlaceType, optionTexts, resolveOperation, searchTerms,
  searchUrl }
  from './search';

const timers = { after: () => () => undefined };

function fakeFetch(answers: Record<string, unknown>, seen: string[] = []): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = String(input);
    seen.push(url);
    const term = new URL(url).searchParams.get('term') ?? '';
    const body = answers[term];
    if (body === undefined) return new Response('[]', { status: 200 });
    return new Response(JSON.stringify(body), { status: 200 });
  }) as typeof fetch;
}

describe('the engine text matching', () => {
  it('reads abbreviations and punctuation as the words they stand for', () => {
    expect(words('Univ. of California, Berkeley')).toEqual(['university', 'california', 'berkeley']);
    expect(words('B.S. Computer Science')).toEqual(['bachelor', 'computer', 'science']);
  });

  it('scores the same school written two ways as alike, and different schools as not', () => {
    expect(similarity('University of California, Berkeley', 'Univ of California Berkeley')).toBe(1);
    expect(similarity('Stanford University', 'University of Michigan')).toBeLessThan(0.6);
  });

  it('chooses the option most like the answer, or none below the threshold', () => {
    const options = ['University of California, Los Angeles', 'University of California, Berkeley', 'Other'];
    expect(bestOption('UC Berkeley University of California', options)).toBe('University of California, Berkeley');
    expect(bestOption('Massachusetts Institute of Technology', options)).toBeNull();
  });

  it("reads a place's region codes and short words as the names they stand for", () => {
    expect(placeWords('Austin, TX, USA')).toEqual(['austin', 'texas', 'united', 'states']);
    expect(placeWords('St. Louis, MO')).toEqual(['saint', 'louis', 'missouri']);
    expect(isPlaceType('location')).toBe(true);
    expect(isPlaceType('City')).toBe(true);
    expect(isPlaceType('text')).toBe(false);
  });

  it('chooses the place an answer names: by its words, its city among several, its postal code', () => {
    expect(bestPlace('Austin, TX, United States', ['Austin, Texas, United States', 'Boston, Massachusetts, United States']))
      .toBe('Austin, Texas, United States');
    expect(bestPlace('Austin', ['Austin, Texas, United States', 'Houston, Texas, United States']))
      .toBe('Austin, Texas, United States');
    expect(bestPlace('Austin, Texas, United States, 78701', ['Austin, Williamson, Texas, United States - 78717',
      'Austin, Travis, Texas, United States - 78701', 'Bellville, Austin, Texas, United States - 77418']))
      .toBe('Austin, Travis, Texas, United States - 78701');
    // Two places equally like the answer and nothing to tell them apart: none.
    expect(bestPlace('Springfield, United States', ['Springfield, Illinois, United States',
      'Springfield, Missouri, United States'])).toBeNull();
  });
});

describe("the reference's searches, answered in the worker", () => {
  it('tries the whole answer first, then shorter forms, never one twice', () => {
    expect(searchTerms('Stanford University - Graduate School of Business, CA')).toEqual([
      'Stanford University - Graduate School of Business, CA', 'Stanford University']);
    expect(searchTerms('Acme Robotics, Inc.')).toEqual(['Acme Robotics, Inc.', 'Acme Robotics']);
    expect(searchTerms('The Boring Company LLC')).toEqual(['The Boring Company LLC', 'Boring Company', 'The Boring']);
    expect(searchTerms('B.S. in Computer Science', 'degree')).toContain('Bachelor');
    expect(searchTerms('')).toEqual([]);
  });

  it('reads option texts from a search answer at any depth', () => {
    expect(optionTexts({ items: [{ id: 1, text: 'MIT' }, { id: 2, label: 'Harvard University' }], meta: { total: 2 } }))
      .toEqual(['MIT', 'Harvard University']);
    expect(optionTexts(['Boston, MA', 'Boston, England'])).toEqual(['Boston, MA', 'Boston, England']);
  });

  it("builds the site's search address from the schema, with no cookie or authorization header", () => {
    const request = searchUrl({ url: 'https://boards-api.example.com/v1/schools', allowed_methods: ['GET'],
      headers: { Accept: 'application/json', Cookie: 'secret=1', Authorization: 'Bearer x' },
      params: [{ name: 'term', location: 'query', isSearchParam: true }, { name: 'page', location: 'query',
        default_value: 1, isMetaParam: true }] }, 'Stanford');
    expect(request).toEqual({ url: 'https://boards-api.example.com/v1/schools?term=Stanford&page=1',
      headers: { Accept: 'application/json' } });
    expect(searchUrl({ url: 'https://x.example.com/', allowed_methods: ['POST'] }, 'a')).toBeNull();
    expect(searchUrl({ url: 'javascript:alert(1)' }, 'a')).toBeNull();
  });

  it("puts the term inside a search parameter whose default is a JSON object (Ashby's location search)", () => {
    // The reference's Ashby schema (engine/src/sites/ashby/location-operation.ts), as a job page builds it.
    const locationTypes = ['Country', 'Region', 'City'];
    const schema = { url: 'https://jobs.ashbyhq.com/api/non-user-graphql?op=ApiLocationSearch', allowed_methods: ['GET'],
      headers: { accept: 'application/json', referer: 'https://jobs.ashbyhq.com/acme/1/application' },
      params: [
        { name: 'operationName', location: 'query', default_value: 'ApiLocationSearch', isMetaParam: true },
        { name: 'variables', location: 'query', default_value: JSON.stringify({ text: '', locationTypes }), isSearchParam: true },
        { name: 'query', location: 'query', default_value: 'query ApiLocationSearch { x }', isMetaParam: true },
      ] };
    const address = new URL(searchUrl(schema, 'Austin, TX')!.url);
    expect(JSON.parse(address.searchParams.get('variables')!)).toEqual({ text: 'Austin, TX', locationTypes });
    expect(address.searchParams.get('operationName')).toBe('ApiLocationSearch');
    // Its one empty text when no key is named as the words', and the term alone for any default that is not an object.
    const only = (defaultValue: unknown) => new URL(searchUrl({ url: 'https://x.example.com/s',
      params: [{ name: 'v', isSearchParam: true, default_value: defaultValue }] }, 'Austin')!.url).searchParams.get('v');
    expect(JSON.parse(only('{"where":"","limit":5}')!)).toEqual({ where: 'Austin', limit: 5 });
    expect(only('{"a":"","b":""}')).toBe('Austin');
    expect(only('["x"]')).toBe('Austin');
    expect(only('{not json')).toBe('Austin');
    expect(only('Boston')).toBe('Austin');
  });

  it('selects the search result most like the answer', async () => {
    const seen: string[] = [];
    const deps = { fetch: fakeFetch({ 'Stanford University': { items: [{ text: 'Stanford University' },
      { text: 'Stanford Online High School' }] } }, seen), timers };
    const operation = { field_type: 'school', original_answer: 'Stanford University', search_request_schema: {
      url: 'https://boards.example.com/schools', allowed_methods: ['GET'], params: [{ name: 'term', isSearchParam: true }] } };
    const { result } = await resolveOperation(deps, operation);
    expect(result).toEqual({ action: 'SELECT_OPTIONS', selected_values: ['Stanford University'] });
    expect(seen).toHaveLength(1);
  });

  it('answers RETURN_EMPTY when nothing is alike, and RETRYABLE_FAILURE when the search cannot be made', async () => {
    const deps = { fetch: fakeFetch({}), timers };
    const schema = { url: 'https://boards.example.com/schools', params: [{ name: 'term', isSearchParam: true }] };
    expect((await resolveOperation(deps, { original_answer: 'Nowhere College', search_request_schema: schema })).result.action)
      .toBe('RETURN_EMPTY');
    const failing = { fetch: (async () => new Response('', { status: 500 })) as unknown as typeof fetch, timers };
    expect((await resolveOperation(failing, { original_answer: 'Nowhere College', search_request_schema: schema })).result
      .action).toBe('RETRYABLE_FAILURE');
  });

  // 2026-12-07 (the owner: "location on smartrecruiter or rippling is not working"): page-search.ts.
  it("asks the page's own Places for Rippling's Location, and never Google from the worker", async () => {
    const seen: string[] = [];
    const asked: string[] = [];
    const page = { origin: 'https://ats.rippling.com', fetchText: async () => null,
      places: async (input: string) => {
        asked.push(input);
        return ['Austin, TX, USA', 'Austin, MN, USA', 'Austintown, OH, USA'];
      } };
    const operation = { field_type: 'location', original_answer: 'Austin, Texas, United States', search_request_schema: {
      url: 'https://maps.googleapis.com/maps/api/place/js/AutocompletionService.GetPredictionsJson?1sAustin&4sen&key=k',
      allowed_methods: ['GET'], params: [{ name: 'token', location: 'query', default_value: '1', isMetaParam: true }] } };
    const { result } = await resolveOperation({ fetch: fakeFetch({}, seen), timers }, operation, page);
    expect(result).toEqual({ action: 'SELECT_OPTIONS', selected_values: ['Austin, TX, USA'] });
    expect(asked).toEqual(['Austin, Texas, United States']);
    expect(seen).toEqual([]);
    // No page to ask (a frame the worker cannot reach) or a page without Places: the filler keeps the person's words.
    expect((await resolveOperation({ fetch: fakeFetch({}, seen), timers }, operation)).result.action)
      .toBe('RETRYABLE_FAILURE');
    expect((await resolveOperation({ fetch: fakeFetch({}, seen), timers }, operation,
      { ...page, places: async () => null })).result.action).toBe('RETRYABLE_FAILURE');
    expect(seen).toEqual([]);
    expect(isPlacesPredictions('https://maps.googleapis.com/maps/api/js/AutocompletionService.GetPredictionsJs?1sA'))
      .toBe(true);
    expect(isPlacesPredictions('https://maps.googleapis.com/maps/api/place/details/json?x=1')).toBe(false);
    expect(isPlacesPredictions('https://evil.example/maps/api/place/js/AutocompletionService.GetPredictionsJson'))
      .toBe(false);
  });

  it("makes a same-origin search in the page, with its cookies, only where the worker's own failed", async () => {
    const operation = { field_type: 'location', original_answer: 'Austin, TX', search_request_schema: {
      url: 'https://jobs.smartrecruiters.com/oneclick-ui/api/location/autocomplete', allowed_methods: ['GET'],
      params: [{ name: 'q', location: 'query', isSearchParam: true }, { name: 'dcId', default_value: 'DCRA1' }] } };
    const fetched: string[] = [];
    const page = { origin: 'https://jobs.smartrecruiters.com', places: async () => null,
      fetchText: async (url: string) => {
        fetched.push(url);
        return JSON.stringify({ content: [{ label: 'Austin, TX, United States' }, { label: 'Austin, MN, United States' }] });
      } };
    const refused = { fetch: (async () => new Response('Access is temporarily restricted', { status: 403 })) as unknown as
      typeof fetch, timers };
    expect((await resolveOperation(refused, operation, page)).result)
      .toEqual({ action: 'SELECT_OPTIONS', selected_values: ['Austin, TX, United States'] });
    expect(new URL(fetched[0]!).searchParams.get('q')).toBe('Austin, TX');
    // The worker's own answer stands where it came; another origin than the page's is never asked of the page.
    fetched.length = 0;
    const answering = { fetch: fakeFetch({}), timers };
    expect((await resolveOperation(answering, operation, page)).result.action).toBe('RETURN_EMPTY');
    expect((await resolveOperation(refused, operation, { ...page, origin: 'https://evil.example' })).result.action)
      .toBe('RETRYABLE_FAILURE');
    expect(fetched).toEqual([]);
  });

  it('chooses among inline candidates without a search', async () => {
    const { result } = await resolveOperation({ fetch: fakeFetch({}), timers },
      { original_answer: 'Computer Science', candidates: ['Computer Science', 'Computer Engineering', 'Biology'] });
    expect(result).toEqual({ action: 'SELECT_OPTIONS', selected_values: ['Computer Science'] });
  });

  it('runs the client-search protocol: a search, then a pick by candidate key', () => {
    let id = 0;
    const search = createClientSearch(() => 0, () => `s${++id}`);
    const first = search.step({ source: 'icims', field_type: 'school', question: 'What school did you attend?',
      original_answer: 'University of Texas at Austin' });
    expect(first).toMatchObject({ action: 'REQUEST_SEARCH', resolve_session_id: 's1', search_input: 'University of Texas at Austin' });
    const picked = search.step({ resolve_session_id: 's1', round_id: first.round_id, execution_status: 'COMPLETED',
      options: [{ candidate_key: 'a', value: '1', text: 'University of Texas at Dallas' },
        { candidate_key: 'b', value: '2', text: 'The University of Texas at Austin' }] });
    expect(picked).toEqual({ action: 'SELECT_OPTIONS', selected_values: ['The University of Texas at Austin'],
      round_id: first.round_id, selected_candidate_key: 'b' });
  });

  it("has the page read a list still loading again, as the reference's backend did, before the next search", () => {
    const search = createClientSearch(() => 0, () => 'kula');
    const first = search.step({ source: 'kula', field_type: 'major', question: 'q', original_answer: 'Computer Science' });
    const pending = { resolve_session_id: 'kula', round_id: first.round_id, options: [], execution_status: 'PENDING' };
    expect(search.step({ ...pending, execution_attempt: 0 })).toMatchObject({ action: 'RETRYABLE_FAILURE',
      retryable: true, failure_code: 'CLIENT_SEARCH_PENDING' });
    expect(search.step({ ...pending, execution_attempt: 1 })).toMatchObject({ failure_code: 'CLIENT_SEARCH_PENDING' });
    // Read again: the list now shows.
    expect(search.step({ resolve_session_id: 'kula', round_id: first.round_id, execution_status: 'COMPLETED',
      execution_attempt: 2, options: [{ candidate_key: 'major:0', value: 'Computer Science', text: 'Computer Science' }] }))
      .toMatchObject({ action: 'SELECT_OPTIONS', selected_values: ['Computer Science'] });
    // Still loading after the reads: no further search for a one-word answer, so nothing.
    const again = createClientSearch(() => 0, () => 'k2');
    const start = again.step({ source: 'kula', field_type: 'major', question: 'q', original_answer: 'Computer Science' });
    expect(again.step({ resolve_session_id: 'k2', round_id: start.round_id, options: [], execution_status: 'PENDING',
      execution_attempt: 2 })).toEqual({ action: 'RETURN_EMPTY' });
  });

  it("takes the person's degree by its level where the list names levels (Kula's degree search)", () => {
    expect(bestDegree('Bachelor of Science', ["Bachelor's degree or equivalent", "Bachelor's or equivalent"]))
      .toBe("Bachelor's or equivalent");
    expect(bestDegree('B.S.', ["Master's degree", "Bachelor's degree"])).toBe("Bachelor's degree");
    expect(bestDegree('Bachelor of Science', ['Bachelor of Arts', 'Bachelor of Science'])).toBe('Bachelor of Science');
    // Two of the level alike: never a guess between them.
    expect(bestDegree('B.S.', ['Bachelor of Arts', 'Bachelor of Fine Arts', 'Master of Science'])).toBeNull();
    expect(bestDegree('Bachelor of Science', ["Master's degree", 'Doctorate'])).toBeNull();
    const search = createClientSearch(() => 0, () => 'deg');
    const first = search.step({ source: 'kula', field_type: 'degree', question: 'q', original_answer: 'Bachelor of Science' });
    expect(search.step({ resolve_session_id: 'deg', round_id: first.round_id, execution_status: 'COMPLETED',
      options: [{ candidate_key: 'degree:0', value: 'x', text: "Bachelor's degree or equivalent" },
        { candidate_key: 'degree:1', value: 'y', text: "Master's degree or equivalent" }] }))
      .toMatchObject({ action: 'SELECT_OPTIONS', selected_values: ["Bachelor's degree or equivalent"] });
  });

  // 2026-12-16 (the owner, on Paylocity's Address Line 1 left empty, the reference's own run beside it, "<street>,
  // <city>" typed in Address Line 1 and the address chosen from the list: "You can refer this image and refer-source
  // code"). The address is the golden profile's (made up).
  it("searches an address as the reference did, its street and city first, never past the filler's length", () => {
    const whole = '4417 Quillfeather Lane, Austin, TX 78701, United States';
    const address = { street: '4417 Quillfeather Lane', city: 'Austin' };
    expect(clientSearchTerms(whole, 'location', address, 40)).toEqual(['4417 Quillfeather Lane, Austin',
      '4417 Quillfeather Lane']);
    // A street and city past the length: the street alone; a street past it too: nothing to search.
    expect(clientSearchTerms(whole, 'location', { street: '4417 Quillfeather Lane', city: 'Rancho Santa Margarita' }, 40))
      .toEqual(['4417 Quillfeather Lane']);
    expect(clientSearchTerms(whole, 'location', { street: 'x'.repeat(41), city: 'Austin' }, 40)).toEqual([]);
    // No address named (ADP's lookup, Kula's search): the answer's own searches, as before, none past the length.
    expect(clientSearchTerms('University of Texas at Austin', 'school')).toEqual(searchTerms('University of Texas at Austin',
      'school'));
    expect(clientSearchTerms(whole, 'location', undefined, 40)).toEqual(searchTerms(whole, 'location')
      .filter((term) => term.length <= 40));
    expect(clientSearchTerms(whole, 'location', undefined, 40)).not.toContain(whole);

    // The protocol: the first search is the street and city, which Paylocity's filler types (its 40 characters; the
    // whole address, 55, ended its search before anything was typed); the person's address is chosen from its list.
    const search = createClientSearch(() => 0, () => 'pay');
    const first = search.step({ source: 'paylocity', field_type: 'location', question: 'What is your street address?',
      original_answer: whole, max_query_length: 40, address });
    expect(first).toMatchObject({ action: 'REQUEST_SEARCH', search_input: '4417 Quillfeather Lane, Austin' });
    expect(search.step({ resolve_session_id: 'pay', round_id: first.round_id, execution_status: 'COMPLETED',
      options: [{ candidate_key: 'a1:0', value: '4417 Quillfeather Lane, Austin, TX 78701',
        text: '4417 Quillfeather Lane, Austin, TX 78701' }] }))
      .toMatchObject({ action: 'SELECT_OPTIONS', selected_values: ['4417 Quillfeather Lane, Austin, TX 78701'],
        selected_candidate_key: 'a1:0' });
    // A list without the address (the filler offers none of a neighbour's): the street alone, then nothing.
    const again = createClientSearch(() => 0, () => 'pay2');
    const start = again.step({ source: 'paylocity', field_type: 'location', question: 'q', original_answer: whole,
      max_query_length: 40, address });
    const next = again.step({ resolve_session_id: 'pay2', round_id: start.round_id, execution_status: 'COMPLETED',
      options: [] });
    expect(next).toMatchObject({ action: 'REQUEST_SEARCH', search_input: '4417 Quillfeather Lane' });
    expect(again.step({ resolve_session_id: 'pay2', round_id: next.round_id, execution_status: 'COMPLETED',
      options: [] })).toEqual({ action: 'RETURN_EMPTY' });
  });

  it('names a shorter search when nothing matched, then gives up with RETURN_EMPTY', () => {
    const search = createClientSearch(() => 0, () => 'only');
    const first = search.step({ source: 'kula', field_type: 'company', question: 'q', original_answer: 'Acme Robotics, Inc.' });
    const queries = [first.search_input];
    let step = first;
    for (let round = 0; round < 6 && step.action === 'REQUEST_SEARCH'; round += 1) {
      step = search.step({ resolve_session_id: 'only', round_id: step.round_id, options: [] });
      if (step.action === 'REQUEST_SEARCH') queries.push(step.search_input);
    }
    expect(step).toEqual({ action: 'RETURN_EMPTY' });
    expect(new Set(queries).size).toBe(queries.length);
    expect(search.step({ resolve_session_id: 'only', round_id: 'x', options: [] })).toEqual({ action: 'RETRYABLE_FAILURE' });
  });
});
