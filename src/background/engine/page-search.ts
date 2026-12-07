/*
 * 2026-12-07 (the owner: "location on smartrecruiter or rippling is not working"): the searches a site filler asks the
 * worker to make (resolveAutofillOperation, search.ts) that only the page itself can make.
 *
 * - Rippling's Location: the filler hands over Google's Places prediction request it read from the page
 *   (maps.googleapis.com AutocompletionService.GetPredictionsJs). Google answers it only for the page's own key and
 *   referrer, and in JSONP, which the reference's backend replayed with the page's referrer and read; the worker can
 *   do neither (a fetch sets no Referer). The page holds Google's Places itself: its AutocompleteService is asked for
 *   the predictions of the person's place, in the page's own world (`placesPredictionsInPage`), and the description
 *   most like the place is chosen. The filler then types that description and picks it from Rippling's own list.
 * - A site's search on the page's own origin (SmartRecruiters' City: /oneclick-ui/api/location/autocomplete): where the
 *   worker's request (no cookies) fails, the frame makes it as the page does, same-origin with the page's cookies
 *   (`fetchTextInPage`, the isolated world).
 *
 * Both functions run on their own source in the frame (chrome.scripting.executeScript `func`), so neither names
 * anything outside itself.
 */
import type { EngineFrom } from './bridge';
import type { PageSearch } from './search';

/** How long the page's Places may take to answer one prediction request. */
export const PLACES_TIMEOUT_MS = 5_000;
/** How long the frame's own search may take. */
export const PAGE_FETCH_TIMEOUT_MS = 8_000;
/** A search answer read past this size is not read (search.ts MAX_SEARCH_BYTES). */
const MAX_PAGE_BYTES = 1_000_000;

/** chrome.scripting as the searches need it (platform/chrome.ts createClosedScripting). */
export interface FrameScripting {
  run(tabId: number, target: { frameId: number; documentId?: string }, func: (...args: unknown[]) => unknown,
    args: unknown[], world?: 'ISOLATED' | 'MAIN'): Promise<unknown>;
}

/**
 * Runs in the page's own world: the descriptions Google's Places predicts for `input` (cities), as the page's own
 * AutocompleteService answers them; [] for none; null where the page holds no Places, or it failed or took too long.
 */
export function placesPredictionsInPage(input: string, timeoutMs: number): Promise<string[] | null> {
  return new Promise((resolve) => {
    try {
      const places = (globalThis as unknown as { google?: { maps?: { places?: { AutocompleteService?: unknown } } } })
        .google?.maps?.places;
      const Service = places?.AutocompleteService as
        | (new () => { getPlacePredictions(request: { input: string; types?: string[] },
          done: (predictions: Array<{ description?: unknown }> | null, status: string) => void): void })
        | undefined;
      if (typeof Service !== 'function') {
        resolve(null);
        return;
      }
      // eslint-disable-next-line no-restricted-globals -- run in the page this function is sent to, never in the worker
      const timer = setTimeout(() => resolve(null), timeoutMs);
      new Service().getPlacePredictions({ input, types: ['(cities)'] }, (predictions, status) => {
        clearTimeout(timer);
        if (Array.isArray(predictions)) {
          resolve(predictions.map((prediction) => String(prediction?.description ?? '').trim()).filter((text) => text !== ''));
        } else resolve(status === 'ZERO_RESULTS' ? [] : null);
      });
    } catch {
      resolve(null);
    }
  });
}

/**
 * Runs in the frame's isolated world: the text a GET of `url` answers, made as the page makes it (same origin, its
 * cookies); null for another origin, a failure, an answer over `maxBytes`, or one past `timeoutMs`.
 */
export async function fetchTextInPage(url: string, headers: Record<string, string>, timeoutMs: number,
  maxBytes: number): Promise<string | null> {
  try {
    if (new URL(url, location.href).origin !== location.origin) return null;
    const controller = new AbortController();
    // eslint-disable-next-line no-restricted-globals -- run in the frame this function is sent to, never in the worker
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, { method: 'GET', headers, credentials: 'same-origin', signal: controller.signal });
      if (!response.ok) return null;
      const text = await response.text();
      return text.length > maxBytes ? null : text;
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return null;
  }
}

/** A page function as chrome.scripting runs it: its JSON arguments in, what it returned out. */
type Run = (...args: unknown[]) => unknown;

/** The searches the frame that asked can make (module header). */
export function pageSearchOf(scripting: FrameScripting, from: EngineFrom): PageSearch {
  const target = { frameId: from.frameId, ...(from.documentId === undefined ? {} : { documentId: from.documentId }) };
  let origin = '';
  try {
    origin = new URL(from.url).origin;
  } catch {
    origin = '';
  }
  return {
    origin,
    async places(input) {
      const result = await scripting.run(from.tabId, target, placesPredictionsInPage as unknown as Run,
        [input, PLACES_TIMEOUT_MS], 'MAIN').catch(() => null);
      return Array.isArray(result) ? result.filter((item): item is string => typeof item === 'string') : null;
    },
    async fetchText(url, headers) {
      const result = await scripting.run(from.tabId, target, fetchTextInPage as unknown as Run,
        [url, headers, PAGE_FETCH_TIMEOUT_MS, MAX_PAGE_BYTES]).catch(() => null);
      return typeof result === 'string' ? result : null;
    },
  };
}
