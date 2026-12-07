/*
 * 2026-12-07 (the owner: "location on smartrecruiter or rippling is not working"): the searches the asking frame makes
 * itself. Each function runs in the frame on its own source (chrome.scripting.executeScript `func`), so each is run here
 * the same way, from its source text in a context that holds only what a page holds.
 */
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { fetchTextInPage, pageSearchOf, placesPredictionsInPage, type FrameScripting } from './page-search';

/** Runs `func` from its own source in `globals`, as Chrome runs an injected function. */
function inPage(func: (...args: never[]) => unknown, globals: Record<string, unknown>, args: unknown[]): Promise<unknown> {
  // eslint-disable-next-line no-restricted-globals -- the page's own timers, which the functions use there
  const context = vm.createContext({ setTimeout, clearTimeout, URL, AbortController, Promise, ...globals });
  context.globalThis = context;
  context.__args = args;
  return vm.runInContext(`(${func.toString()})(...__args)`, context) as Promise<unknown>;
}

describe("the asking frame's own searches", () => {
  it("asks the page's Places for city predictions and answers their descriptions", async () => {
    const asked: unknown[] = [];
    class AutocompleteService {
      getPlacePredictions(request: unknown, done: (predictions: unknown, status: string) => void) {
        asked.push(request);
        done([{ description: 'Austin, TX, USA' }, { description: ' Austin, MN, USA ' }, {}], 'OK');
      }
    }
    const google = { maps: { places: { AutocompleteService } } };
    expect(await inPage(placesPredictionsInPage, { google }, ['Austin, TX', 1000]))
      .toEqual(['Austin, TX, USA', 'Austin, MN, USA']);
    expect(asked).toEqual([{ input: 'Austin, TX', types: ['(cities)'] }]);
  });

  it('answers [] for no prediction, and null where the page holds no Places or it never answers', async () => {
    class None {
      getPlacePredictions(_request: unknown, done: (predictions: unknown, status: string) => void) {
        done(null, 'ZERO_RESULTS');
      }
    }
    class Silent {
      getPlacePredictions() {}
    }
    expect(await inPage(placesPredictionsInPage, { google: { maps: { places: { AutocompleteService: None } } } },
      ['Nowhere', 1000])).toEqual([]);
    expect(await inPage(placesPredictionsInPage, {}, ['Austin', 1000])).toBeNull();
    expect(await inPage(placesPredictionsInPage, { google: { maps: { places: { AutocompleteService: Silent } } } },
      ['Austin', 20])).toBeNull();
  });

  it("fetches on the page's own origin only, with its cookies", async () => {
    const fetched: Array<[string, unknown]> = [];
    const fetch = async (url: string, init: unknown) => {
      fetched.push([url, init]);
      return { ok: true, text: async () => '{"content":[]}' };
    };
    const location = { href: 'https://jobs.smartrecruiters.com/oneclick-ui/company/Acme/publication/1',
      origin: 'https://jobs.smartrecruiters.com' };
    const url = 'https://jobs.smartrecruiters.com/oneclick-ui/api/location/autocomplete?q=Austin';
    expect(await inPage(fetchTextInPage, { fetch, location }, [url, { accept: 'application/json' }, 1000, 100]))
      .toBe('{"content":[]}');
    expect(fetched[0]).toMatchObject([url, { method: 'GET', credentials: 'same-origin',
      headers: { accept: 'application/json' } }]);
    expect(await inPage(fetchTextInPage, { fetch, location }, ['https://evil.example/x', {}, 1000, 100])).toBeNull();
    expect(await inPage(fetchTextInPage, { fetch, location }, [url, {}, 1000, 5])).toBeNull();
    expect(fetched).toHaveLength(2);
  });

  it('runs Places in the page world and the fetch in the isolated world, in the document that asked', async () => {
    const runs: Array<{ target: unknown; world: unknown; args: unknown[] }> = [];
    const scripting: FrameScripting = {
      run: async (_tabId, target, _func, args, world) => {
        runs.push({ target, world, args });
        return world === 'MAIN' ? ['Austin, TX, USA', 7] : 'text';
      },
    };
    const page = pageSearchOf(scripting, { tabId: 3, frameId: 2, documentId: 'doc-2',
      url: 'https://ats.rippling.com/acme/jobs/1/apply' });
    expect(page.origin).toBe('https://ats.rippling.com');
    expect(await page.places('Austin')).toEqual(['Austin, TX, USA']);
    expect(await page.fetchText('https://ats.rippling.com/x', {})).toBe('text');
    expect(runs.map((run) => [run.target, run.world])).toEqual([[{ frameId: 2, documentId: 'doc-2' }, 'MAIN'],
      [{ frameId: 2, documentId: 'doc-2' }, undefined]]);
  });
});
