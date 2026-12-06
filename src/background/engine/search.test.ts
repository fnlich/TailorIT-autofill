import { describe, expect, it } from 'vitest';
import { bestOption, similarity, words } from './match';
import { createClientSearch, optionTexts, resolveOperation, searchTerms, searchUrl } from './search';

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
