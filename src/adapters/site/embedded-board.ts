/*
 * v3.9 X1-X2 (TailorIT's v3.9 plan; the owner's request of 2026-11-27: "In regards to the career page with embedded
 * greenhouse or ashby (e.g. https://www.fieldwire.com/job/8959370002/?gh_jid=8959370002), extension should report
 * embedded link (not full career link) to server"): the posting a company's own page names TailorIT when it embeds a
 * Greenhouse or Ashby job board, read from the page's markup and its own address, writing nothing. The site adapter's
 * tailoritAddress (./index.ts) gives it in the top frame's frame/hello, and the worker checks it again
 * (background/frames.ts checkedTailoritAddress) before every lookup, Add, applied report, submission and closed report
 * of that frame names TailorIT the page by it.
 * - Greenhouse: the posting the embed's frame shows (job-boards[.eu].greenhouse.io/embed/job_app?for=<board>&token=<id>,
 *   which only the live document holds: the loader script draws it), else the board its loader names
 *   (…greenhouse.io/embed/job_board/js?for=<board>) with the page's own ?gh_jid=<id>.
 * - Ashby: the posting the embed's frame shows (jobs.ashbyhq.com/<board>/<uuid>[/application]?embed=js), else the board
 *   its loader names (jobs.ashbyhq.com/<board>/embed) with the page's own ?ashby_jid=<uuid>.
 * - Written as the contract's parseAtsUrl writes it first (./board-posting.ts: https://job-boards[.eu].greenhouse.io/
 *   <board>/jobs/<id>, the EU host kept; https://jobs.ashbyhq.com/<board>/<uuid>), never the embed's own address: its
 *   token, validityToken, jr_id and every other parameter dropped.
 * - Only when the page names exactly one board (every frame, frame of a board's list and loader of the two platforms, by
 *   platform, region and name in lower case) and one posting of it: a frame's (which wins over the page's ?gh_jid= or
 *   ?ashby_jid=), else the page's own. Two frames showing two postings, a posting of the other platform or region, two
 *   boards, or a board with no posting known: null, and the page's own address goes as before (its origin and path with
 *   a gh_jid or ashby_jid: adapters/ats-address.ts originPathAndPosting), which TailorIT resolves since its v3.8.1.
 * - The page's own posting is read from its query alone (the name in any case, as parseAtsUrl reads it): a number in a
 *   path names no posting by itself.
 * - Bounded as the page signals are (dom/page-signals.ts MAX_ELEMENTS of each kind of element); no text is read.
 */
import { parseAtsUrl } from '../../contract/tailorit/lookup';
import { MAX_ELEMENTS } from '../../dom/page-signals';
import { boardPostingAddress } from './board-posting';

type BoardKind = 'greenhouse' | 'ashby';

/** What one frame or loader of the page names: its platform, Greenhouse's region ('' or 'eu.'), the board as written
 *  (null: a frame naming a posting and no board) and the posting its frame shows (null: a loader, a board's list). */
interface Named {
  kind: BoardKind;
  region: string;
  board: string | null;
  id: string | null;
}

/** Greenhouse's hosts and their EU twins (the contract's GREENHOUSE_REGIONS). */
const GREENHOUSE_HOST = /^(?:job-)?boards\.(eu\.)?greenhouse\.io$/;
const ASHBY_HOST = 'jobs.ashbyhq.com';
/** The contract's shapes: a Greenhouse board's name and job id, an Ashby board's name (percent-decoded) and posting. */
const GREENHOUSE_BOARD = /^[A-Za-z0-9_-]+$/;
const GREENHOUSE_ID = /^\d+$/;
const ASHBY_BOARD = /^[A-Za-z0-9_. -]{1,100}$/;
const ASHBY_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The first value of a query parameter, its name compared in lower case (as parseAtsUrl compares them). */
function queryValue(url: URL, name: string): string | null {
  for (const [key, value] of url.searchParams) if (key.toLowerCase() === name) return value;
  return null;
}

/** The path's segments, one trailing slash ignored. */
function segmentsOf(url: URL): string[] {
  const path = url.pathname.endsWith('/') ? url.pathname.slice(0, -1) : url.pathname;
  return path === '' ? [] : path.split('/').slice(1);
}

/** An Ashby board's name from its path segment, percent-decoded, in lower case; null when it is no board's. */
function ashbyBoard(segment: string | undefined): string | null {
  if (segment === undefined) return null;
  try {
    const name = decodeURIComponent(segment);
    return ASHBY_BOARD.test(name) ? name.toLowerCase() : null;
  } catch {
    return null;
  }
}

/** What a frame's address names (module header): a posting it shows, or a board's list; null for anything else. */
function frameNamed(url: URL): Named | null {
  const greenhouse = GREENHOUSE_HOST.exec(url.hostname);
  if (greenhouse !== null) {
    const region = greenhouse[1] ?? '';
    const path = segmentsOf(url).join('/');
    if (path === 'embed/job_board') {
      const board = queryValue(url, 'for');
      return board !== null && GREENHOUSE_BOARD.test(board) ? { kind: 'greenhouse', region, board, id: null } : null;
    }
    const parsed = parseAtsUrl(url.href);
    // The embed's form (with its board or not) and a board's job page; never a board's own page with ?gh_jid=.
    if (parsed?.kind !== 'greenhouse' || (parsed.board === null && path !== 'embed/job_app')) return null;
    return { kind: 'greenhouse', region, board: parsed.board, id: parsed.externalId };
  }
  if (url.hostname !== ASHBY_HOST) return null;
  const parsed = parseAtsUrl(url.href);
  if (parsed?.kind === 'ashby' && parsed.board !== null) {
    return { kind: 'ashby', region: '', board: parsed.board, id: parsed.externalId };
  }
  // The board's embedded list: /<board>/embed, or the board's own page.
  const [first, second, ...rest] = segmentsOf(url);
  if (rest.length > 0 || (second !== undefined && second !== 'embed')) return null;
  const board = ashbyBoard(first);
  return board === null ? null : { kind: 'ashby', region: '', board, id: null };
}

/** What a loader script's address names (module header): the board it draws; null for anything else. */
function loaderNamed(url: URL): Named | null {
  const greenhouse = GREENHOUSE_HOST.exec(url.hostname);
  if (greenhouse !== null) {
    if (segmentsOf(url).join('/') !== 'embed/job_board/js') return null;
    const board = queryValue(url, 'for');
    return board !== null && GREENHOUSE_BOARD.test(board)
      ? { kind: 'greenhouse', region: greenhouse[1] ?? '', board, id: null } : null;
  }
  if (url.hostname !== ASHBY_HOST) return null;
  const [first, second, ...rest] = segmentsOf(url);
  const board = second === 'embed' && rest.length === 0 ? ashbyBoard(first) : null;
  return board === null ? null : { kind: 'ashby', region: '', board, id: null };
}

/** Reads the first MAX_ELEMENTS elements `selector` finds, each by its `attribute` read against the document, over
 *  https alone. */
function readAll(doc: Document, selector: string, attribute: string, read: (url: URL) => Named | null): Named[] {
  const found = doc.querySelectorAll(selector);
  const named: Named[] = [];
  for (let index = 0; index < found.length && index < MAX_ELEMENTS; index += 1) {
    const raw = found[index]!.getAttribute(attribute);
    if (raw === null || raw.trim() === '') continue;
    try {
      const url = new URL(raw, doc.baseURI);
      const one = url.protocol === 'https:' ? read(url) : null;
      if (one !== null) named.push(one);
    } catch {
      // Not an address: it names nothing.
    }
  }
  return named;
}

/** A board's identity across the page's frames and loaders: platform, region and name in lower case. */
const boardKey = (named: Named) => `${named.kind}:${named.region}${(named.board ?? '').toLowerCase()}`;

/** The posting the page's own query names for a board of `kind` (?gh_jid=<digits>, ?ashby_jid=<uuid>), or null. */
function pagePosting(here: URL, kind: BoardKind): string | null {
  const value = queryValue(here, kind === 'greenhouse' ? 'gh_jid' : 'ashby_jid');
  if (value === null) return null;
  return (kind === 'greenhouse' ? GREENHOUSE_ID : ASHBY_ID).test(value) ? value : null;
}

/** The embedded board's posting the page names TailorIT by (module header), or null. */
export function embeddedBoardPostingOf(doc: Document, here: URL): string | null {
  const named = [...readAll(doc, 'iframe[src], frame[src]', 'src', frameNamed),
    ...readAll(doc, 'script[src]', 'src', loaderNamed)];
  const boards = new Set(named.filter((one) => one.board !== null).map(boardKey));
  if (boards.size !== 1) return null;
  const [key] = boards;
  // The board as a frame showing one of its postings writes it (its own frame names it so), else as any names it.
  const board = named.find((one) => one.id !== null && one.board !== null) ?? named.find((one) => one.board !== null)!;
  const shown = named.filter((one) => one.id !== null);
  // Every posting a frame shows is the one board's (or a board-less frame's of its platform and region), and only one.
  if (shown.some((one) => (one.board === null ? `${one.kind}:${one.region}` !== `${board.kind}:${board.region}`
    : boardKey(one) !== key))) return null;
  const ids = new Set(shown.map((one) => one.id!.toLowerCase()));
  if (ids.size > 1) return null;
  const id = shown[0]?.id ?? pagePosting(here, board.kind);
  if (id === null) return null;
  const link = board.kind === 'greenhouse' ? `https://job-boards.${board.region}greenhouse.io/${board.board!}/jobs/${id}`
    : `https://jobs.ashbyhq.com/${encodeURIComponent(board.board!)}/${id}`;
  const canonical = parseAtsUrl(link)?.canonical[0];
  return canonical === undefined ? null : boardPostingAddress(canonical);
}
