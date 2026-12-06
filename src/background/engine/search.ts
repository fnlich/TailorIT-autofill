/*
 * The two searches the reference's site fillers asked its backend to steer (engine/README.md), answered in the worker
 * now, with no AI and no server but the site's own:
 *
 * - resolveAutofillOperation: a school, discipline or place whose list the site serves from a search address
 *   (`search_request_schema`) or names inline (`options`, `candidates`). The site's own search is asked (GET, the
 *   address the filler built, the person's answer as the search parameter, shorter forms of it after), and the option
 *   text most like the answer is chosen (match.ts). Nothing alike: RETURN_EMPTY; the search failed: RETRYABLE_FAILURE,
 *   on which every filler keeps the person's own words (its fallback in the reference too).
 * - resolveAutofillClientSearchStep: the round-trip protocol (api/autofill-client-search.js) where the filler types a
 *   search the worker names (REQUEST_SEARCH), reports what the list showed, and the worker picks (SELECT_OPTIONS) or
 *   names a shorter search, at most MAX_SEARCHES, never one twice, then RETURN_EMPTY.
 */
import type { Timers } from '../timers';
import { bestOption, words } from './match';

/** The result shapes the reference's fillers read (resolveAutofillOperation's `result`). */
export type OperationResult =
  | { action: 'SELECT_OPTIONS'; selected_values: string[] }
  | { action: 'RETURN_EMPTY'; selected_values: [] }
  | { action: 'RETRYABLE_FAILURE'; selected_values: [] };

/** At most this many searches per question (the fillers stop at five rounds). */
export const MAX_SEARCHES = 4;
/** How long one search of a site may take. */
export const SEARCH_TIMEOUT_MS = 8_000;
/** A search answer read past this size is not read. */
const MAX_SEARCH_BYTES = 1_000_000;

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

/** The searches to try for an answer, longest first: the whole answer, the part before a comma or a dash, its first
 *  words; each different from the ones before. */
export function searchTerms(answer: string, fieldType = ''): string[] {
  const whole = answer.trim().replace(/\s+/g, ' ');
  if (whole === '') return [];
  const terms = [whole];
  const head = whole.split(/\s*[,(|/]\s*|\s+[-–—]\s+/)[0]?.trim() ?? '';
  terms.push(head);
  const plain = whole.replace(/\b(the|inc|llc|ltd|corp|co)\b\.?/gi, ' ').replace(/\s+([,.])/g, '$1')
    .replace(/[\s,.;:]+$/, '').replace(/\s+/g, ' ').trim();
  terms.push(plain);
  if (/degree/i.test(fieldType)) {
    const level = words(whole).find((word) => ['bachelor', 'master', 'doctorate', 'associate'].includes(word));
    if (level !== undefined) terms.push(level.charAt(0).toUpperCase() + level.slice(1));
  }
  const first = head.split(' ');
  if (first.length > 2) terms.push(first.slice(0, 2).join(' '));
  const seen = new Set<string>();
  return terms.filter((term) => {
    const key = term.toLowerCase();
    if (term.length < 2 || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, MAX_SEARCHES);
}

/** Every option-like text in a search answer: the strings under the keys lists use for a label, at any depth. */
export function optionTexts(body: unknown): string[] {
  const found: string[] = [];
  const LABEL_KEYS = ['text', 'label', 'name', 'title', 'display', 'displayName', 'display_name', 'value',
    'description', 'shortDescription', 'formattedAddress', 'formatted_address', 'fullName'];
  const walk = (node: unknown, depth: number) => {
    if (depth > 6 || found.length >= 500) return;
    if (Array.isArray(node)) {
      for (const item of node) {
        if (typeof item === 'string') found.push(item);
        else walk(item, depth + 1);
      }
      return;
    }
    if (node === null || typeof node !== 'object') return;
    const record = node as Record<string, unknown>;
    const label = LABEL_KEYS.map((key) => text(record[key])).find((value) => value !== '' && !/^\d+$/.test(value));
    if (label !== undefined) found.push(label);
    for (const value of Object.values(record)) if (value !== null && typeof value === 'object') walk(value, depth + 1);
  };
  walk(body, 0);
  return [...new Set(found.map((value) => value.replace(/\s+/g, ' ').trim()).filter((value) => value !== ''))];
}

interface SearchParam {
  name?: unknown;
  location?: unknown;
  default_value?: unknown;
  isSearchParam?: unknown;
  isMetaParam?: unknown;
}

/** The site's search address for one term, as the operation's schema describes it; null when it describes none the
 *  worker may call (an https or http GET address). */
export function searchUrl(schema: unknown, term: string): { url: string; headers: Record<string, string> } | null {
  if (schema === null || typeof schema !== 'object') return null;
  const { url, allowed_methods: methods, headers, params } = schema as Record<string, unknown>;
  if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) return null;
  if (Array.isArray(methods) && methods.length > 0 && !methods.some((method) => String(method).toUpperCase() === 'GET')) {
    return null;
  }
  let address: URL;
  try {
    address = new URL(url);
  } catch {
    return null;
  }
  for (const param of (Array.isArray(params) ? params : []) as SearchParam[]) {
    const name = text(param.name);
    if (name === '' || (param.location !== undefined && param.location !== 'query')) continue;
    if (param.isSearchParam === true) address.searchParams.set(name, term);
    else if (param.default_value !== undefined && param.default_value !== null && param.default_value !== '') {
      address.searchParams.set(name, String(param.default_value));
    }
  }
  const safeHeaders: Record<string, string> = {};
  if (headers !== null && typeof headers === 'object') {
    for (const [key, value] of Object.entries(headers as Record<string, unknown>)) {
      // Only the headers a list's own page sends with a plain read; never a cookie or an authorization.
      if (typeof value === 'string' && /^(accept|accept-language|content-type|x-requested-with)$/i.test(key)) {
        safeHeaders[key] = value;
      }
    }
  }
  return { url: address.toString(), headers: safeHeaders };
}

export interface SearchDeps {
  fetch: typeof fetch;
  timers: Timers;
}

async function fetchOptions(deps: SearchDeps, request: { url: string; headers: Record<string, string> }):
  Promise<string[] | null> {
  const controller = new AbortController();
  const cancelTimer = deps.timers.after(SEARCH_TIMEOUT_MS, () => controller.abort());
  try {
    const response = await deps.fetch(request.url, { method: 'GET', headers: request.headers, credentials: 'omit',
      signal: controller.signal, redirect: 'follow' });
    if (!response.ok) return null;
    const raw = await response.text();
    if (raw.length > MAX_SEARCH_BYTES) return null;
    return optionTexts(JSON.parse(raw));
  } catch {
    return null;
  } finally {
    cancelTimer();
  }
}

/** resolveAutofillOperation's answer for one operation (the reference's `{ operation, result }`). */
export async function resolveOperation(deps: SearchDeps, operation: unknown):
  Promise<{ operation: unknown; result: OperationResult }> {
  const failure: OperationResult = { action: 'RETRYABLE_FAILURE', selected_values: [] };
  if (operation === null || typeof operation !== 'object') return { operation, result: failure };
  const record = operation as Record<string, unknown>;
  const answer = text(record.original_answer) || (Array.isArray(record.original_answer)
    ? text(record.original_answer.find((item) => text(item) !== '')) : '');
  if (answer === '') return { operation, result: { action: 'RETURN_EMPTY', selected_values: [] } };
  const inline = [...optionTexts(record.options), ...optionTexts(record.candidates)];
  if (inline.length > 0) {
    const chosen = bestOption(answer, inline);
    return { operation, result: chosen === null ? { action: 'RETURN_EMPTY', selected_values: [] }
      : { action: 'SELECT_OPTIONS', selected_values: [chosen] } };
  }
  let searched = false;
  for (const term of searchTerms(answer, text(record.field_type))) {
    const request = searchUrl(record.search_request_schema, term);
    if (request === null) break;
    const options = await fetchOptions(deps, request);
    if (options === null) continue;
    searched = true;
    const chosen = bestOption(answer, options);
    if (chosen !== null) return { operation, result: { action: 'SELECT_OPTIONS', selected_values: [chosen] } };
  }
  return { operation, result: searched ? { action: 'RETURN_EMPTY', selected_values: [] } : failure };
}

interface ClientSession {
  answer: string;
  terms: string[];
  next: number;
  round: number;
  started: number;
}

/** At most this many client-search sessions are kept; the oldest go first. */
const MAX_SESSIONS = 50;
/** A session not continued within this long is forgotten. */
const SESSION_TTL_MS = 10 * 60_000;

/** The client-search protocol's sessions, in the worker's memory only. */
export function createClientSearch(now: () => number, newId: () => string) {
  const sessions = new Map<string, ClientSession>();

  function prune(): void {
    const time = now();
    for (const [id, session] of sessions) if (time - session.started > SESSION_TTL_MS) sessions.delete(id);
    while (sessions.size > MAX_SESSIONS) sessions.delete(sessions.keys().next().value!);
  }

  function nextSearch(id: string, session: ClientSession) {
    const term = session.terms[session.next];
    if (term === undefined) {
      sessions.delete(id);
      return { action: 'RETURN_EMPTY' as const };
    }
    session.next += 1;
    session.round += 1;
    return { action: 'REQUEST_SEARCH' as const, resolve_session_id: id, round_id: `${id}-r${session.round}`,
      search_input: term.slice(0, 256) };
  }

  return {
    step(request: unknown): Record<string, unknown> {
      prune();
      if (request === null || typeof request !== 'object') return { action: 'RETRYABLE_FAILURE' };
      const body = request as Record<string, unknown>;
      if ('source' in body) {
        const answer = text(body.original_answer).slice(0, 512);
        if (answer === '') return { action: 'RETURN_EMPTY' };
        const id = newId();
        const session: ClientSession = { answer, terms: searchTerms(answer, text(body.field_type)), next: 0, round: 0,
          started: now() };
        sessions.set(id, session);
        return nextSearch(id, session);
      }
      const id = text(body.resolve_session_id);
      const session = sessions.get(id);
      if (session === undefined) return { action: 'RETRYABLE_FAILURE' };
      const options = (Array.isArray(body.options) ? body.options : []).flatMap((option) => {
        if (option === null || typeof option !== 'object') return [];
        const entry = option as Record<string, unknown>;
        return typeof entry.text === 'string' && typeof entry.candidate_key === 'string'
          ? [{ text: entry.text, key: entry.candidate_key }] : [];
      });
      const status = text(body.execution_status);
      if (status !== '' && status !== 'COMPLETED' && options.length === 0) {
        return status === 'PERMANENT_ERROR' ? (sessions.delete(id), { action: 'RETURN_EMPTY' }) : nextSearch(id, session);
      }
      const chosen = bestOption(session.answer, options.map((option) => option.text));
      if (chosen !== null) {
        const matching = options.filter((option) => option.text === chosen);
        sessions.delete(id);
        return { action: 'SELECT_OPTIONS', selected_values: [chosen], round_id: text(body.round_id),
          ...(matching.length === 1 ? { selected_candidate_key: matching[0]!.key } : {}) };
      }
      return nextSearch(id, session);
    },
  };
}
