/*
 * v3.9 X1-X2 (TailorIT's v3.9 plan; the owner's request of 2026-11-27: "In regards to the career page with embedded
 * greenhouse or ashby (e.g. https://www.fieldwire.com/job/8959370002/?gh_jid=8959370002), extension should report
 * embedded link (not full career link) to server"): the posting a company's own page names TailorIT when it embeds a
 * Greenhouse or Ashby job board, read from the page's markup and its own address, writing nothing. The site adapter's
 * tailoritAddress (./index.ts) gives it in the top frame's frame/hello, and the worker checks it again
 * (background/frames.ts checkedTailoritAddress, ./board-posting.ts) before every lookup, Add, applied report, submission
 * and closed report of that frame names TailorIT the page by it.
 * - Greenhouse: the posting the embed's frame shows (job-boards[.eu].greenhouse.io/embed/job_app?for=<board>&token=<id>,
 *   which only the live document holds: the loader script draws it), else the board its loader names
 *   (…greenhouse.io/embed/job_board/js?for=<board>) with the page's own ?gh_jid=<id>.
 * - Ashby: the posting the embed's frame shows (jobs.ashbyhq.com/<board>/<uuid>[/application]?embed=js), else the board
 *   its loader names (jobs.ashbyhq.com/<board>/embed) with the page's own ?ashby_jid=<uuid>.
 * - Written as the contract's parseAtsUrl writes the posting first, the one form the worker takes (./board-posting.ts):
 *   https://job-boards[.eu].greenhouse.io/<board>/jobs/<id> (the board as written, the EU host kept) and
 *   https://jobs.ashbyhq.com/<board>/<uuid> (both in lower case), never the embed's own address: its token,
 *   validityToken, jr_id and every other parameter dropped. Built here from the contract's shapes (its board names and
 *   ids), not with its parseAtsUrl, which the content script does not bundle (its budget: scripts/check-build.mjs);
 *   embedded-board.browser.test.ts holds every address it writes to parseAtsUrl's first canonical one.
 * - Only when the page names exactly one board (every frame, frame of a board's list and loader of the two platforms, by
 *   platform, region and name in lower case) and one posting of it: a frame's (which wins over the page's ?gh_jid= or
 *   ?ashby_jid=), else the page's own. Two frames showing two postings, a posting of the other platform or region, two
 *   boards, or a board with no posting known: null, and the page's own address goes as before (its origin and path with
 *   a gh_jid or ashby_jid: adapters/ats-address.ts originPathAndPosting), which TailorIT resolves since its v3.8.1.
 * - The page's own posting is read from its query alone (the name in any case, as parseAtsUrl reads it): a number in a
 *   path names no posting by itself.
 * - Bounded as the page signals are (dom/page-signals.ts MAX_ELEMENTS of each kind of element); no text is read.
 *   v3.9 FIX-EXT (the v3.9 ext review's L1): the bound counts candidates alone (a frame or script whose src as written
 *   names Greenhouse's or Ashby's domain, BOARD_FRAMES and BOARD_LOADERS, the content runtime's embed watch's own test),
 *   so a busy page's tag manager, consent and analytics scripts ahead of the loader never hide it or a second board.
 */
import { MAX_ELEMENTS } from '../../dom/page-signals';

/** The frames and the loader scripts that may be a board's: their src as written names Greenhouse's or Ashby's domain
 *  (any case). Each read is of these alone (module header), and the content runtime's embed watch looks for them. */
export const BOARD_FRAMES = 'iframe[src*="greenhouse.io/" i], iframe[src*="ashbyhq.com/" i], '
  + 'frame[src*="greenhouse.io/" i], frame[src*="ashbyhq.com/" i]';
export const BOARD_LOADERS = 'script[src*="greenhouse.io/" i], script[src*="ashbyhq.com/" i]';

type BoardKind = 'greenhouse' | 'ashby';

/** What one frame or loader of the page names: its platform, Greenhouse's region ('' or 'eu.'), the board (as written
 *  for Greenhouse, in lower case for Ashby; null: a frame naming a posting and no board) and the posting its frame shows
 *  (null: a loader, a board's list). */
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

/** A value when it has the shape, else null. */
const shaped = (value: string | null | undefined, shape: RegExp) =>
  (value !== null && value !== undefined && shape.test(value) ? value : null);

/** An Ashby board's name from its path segment, percent-decoded, in lower case; null when it is no board's. */
function ashbyBoard(segment: string | undefined): string | null {
  if (segment === undefined) return null;
  try {
    return shaped(decodeURIComponent(segment), ASHBY_BOARD)?.toLowerCase() ?? null;
  } catch {
    return null;
  }
}

/** What a frame's address names (module header): a posting it shows, or a board's list; null for anything else. */
function frameNamed(url: URL): Named | null {
  const parts = segmentsOf(url);
  const greenhouse = GREENHOUSE_HOST.exec(url.hostname);
  if (greenhouse !== null) {
    const region = greenhouse[1] ?? '';
    const path = parts.join('/');
    const named = shaped(queryValue(url, 'for'), GREENHOUSE_BOARD);
    // The embed's form (its board named or not), a board's embedded list, a board's job page.
    if (path === 'embed/job_app') {
      const id = shaped(queryValue(url, 'token'), GREENHOUSE_ID);
      return id === null ? null : { kind: 'greenhouse', region, board: named, id };
    }
    if (path === 'embed/job_board') return named === null ? null : { kind: 'greenhouse', region, board: named, id: null };
    const [board, jobs, id] = parts;
    return parts.length === 3 && jobs === 'jobs' && shaped(board, GREENHOUSE_BOARD) !== null && shaped(id, GREENHOUSE_ID) !== null
      ? { kind: 'greenhouse', region, board: board!, id: id! } : null;
  }
  if (url.hostname !== ASHBY_HOST) return null;
  // /<board>/<posting>[/application], the board's own page naming one in ?ashby_jid=, or its embedded list.
  const [first, second, ...rest] = parts;
  const board = ashbyBoard(first);
  if (board === null || rest.length > 1 || (rest.length === 1 && rest[0] !== 'application')) return null;
  const id = second === undefined ? shaped(queryValue(url, 'ashby_jid'), ASHBY_ID) : shaped(second, ASHBY_ID);
  if (id !== null) return { kind: 'ashby', region: '', board, id: id.toLowerCase() };
  return rest.length === 0 && (second === undefined || second === 'embed') ? { kind: 'ashby', region: '', board, id: null }
    : null;
}

/** What a loader script's address names (module header): the board it draws; null for anything else. */
function loaderNamed(url: URL): Named | null {
  const parts = segmentsOf(url);
  const [first, second, ...rest] = parts;
  const greenhouse = GREENHOUSE_HOST.exec(url.hostname);
  if (greenhouse !== null) {
    const board = parts.join('/') === 'embed/job_board/js' ? shaped(queryValue(url, 'for'), GREENHOUSE_BOARD) : null;
    return board === null ? null : { kind: 'greenhouse', region: greenhouse[1] ?? '', board, id: null };
  }
  const board = url.hostname === ASHBY_HOST && second === 'embed' && rest.length === 0 ? ashbyBoard(first) : null;
  return board === null ? null : { kind: 'ashby', region: '', board, id: null };
}

/** Reads the first MAX_ELEMENTS elements `selector` finds (candidates alone: BOARD_FRAMES, BOARD_LOADERS), each by its
 *  src read against the document, over https alone. */
function readAll(doc: Document, selector: string, read: (url: URL) => Named | null): Named[] {
  const found = doc.querySelectorAll(selector);
  const named: Named[] = [];
  for (let index = 0; index < found.length && index < MAX_ELEMENTS; index += 1) {
    const raw = found[index]!.getAttribute('src');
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

/** A board's platform and region, and its identity across the page's frames and loaders (its name in lower case). */
const placeOf = (named: Named) => `${named.kind}:${named.region}`;
const boardKey = (named: Named) => `${placeOf(named)}${(named.board ?? '').toLowerCase()}`;

/** The embedded board's posting the page names TailorIT by (module header), or null. */
export function embeddedBoardPostingOf(doc: Document, here: URL): string | null {
  const named = [...readAll(doc, BOARD_FRAMES, frameNamed), ...readAll(doc, BOARD_LOADERS, loaderNamed)]; // FIX-EXT L1
  const boards = new Set(named.filter((one) => one.board !== null).map(boardKey));
  if (boards.size !== 1) return null;
  // The board as a frame showing one of its postings writes it (its own frame names it so), else as any names it.
  const board = named.find((one) => one.id !== null && one.board !== null) ?? named.find((one) => one.board !== null)!;
  const shown = named.filter((one) => one.id !== null);
  // Every posting a frame shows is the one board's (or a board-less frame's of its platform and region), and only one.
  if (shown.some((one) => (one.board === null ? placeOf(one) !== placeOf(board) : boardKey(one) !== boardKey(board)))
    || new Set(shown.map((one) => one.id)).size > 1) return null;
  const greenhouse = board.kind === 'greenhouse';
  const id = shown[0]?.id ?? shaped(queryValue(here, greenhouse ? 'gh_jid' : 'ashby_jid'), greenhouse ? GREENHOUSE_ID : ASHBY_ID);
  if (id === null) return null;
  return new URL(greenhouse ? `https://job-boards.${board.region}greenhouse.io/${board.board!}/jobs/${id}`
    : `https://jobs.ashbyhq.com/${encodeURIComponent(board.board!)}/${id.toLowerCase()}`).href;
}
