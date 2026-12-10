/*
 * 2026-12-10 (wave 2 F4; the owner's D2: "every element filled and the application completed end to end with no
 * human, in every case, including background tabs and unfocused windows"; inv/background.json FX2, inv/icims.json
 * FX11): whether a frame of ours inside another page is shown there, judged by the worker for a frame whose own document
 * is hidden (a queued or agent's tab that is never shown, a window minimized or covered). The run's frame check (S1,
 * content/orchestrator.ts: a frame inside another page fills, presses Next and presses Submit only while it is seen
 * there) otherwise asks the frame's launcher through IntersectionObserver v2, which never reports in a hidden document
 * and so always failed closed there; nothing inside a frame can read a page of another origin around it. The owner
 * approved this check for hidden documents (D2: "the worker reading the iframe element in the parent page").
 *
 * How: on frame/shown from a frame of ours that said hello from this very document, the worker runs one self-contained
 * function (frameElementsShown) in every frame of the tab Chrome lets it into (scripting.executeScript allFrames, the
 * isolated world, as the engine's frames() does). Each frame answers, for each iframe or frame element in its document
 * (chrome.runtime.getFrameId), whether that element is shown on its page by the visibility rules the fields are read
 * with (dom/visibility.ts, the parts a frame element needs: display, visibility, the opacity product of it and its
 * ancestors, a box of at least MIN_BOX_PX, on the page across and not above its top, not clipped by an ancestor's
 * overflow to less than MIN_BOX_PX) and (2026-12-10, FIX-1, the privacy review's finding 5) no clip-path, clip or mask
 * on it or an ancestor, a filter's opacity() counted, no further than FRAME_MAX_SCREENS viewport heights below the top,
 * and on top in the page's own hit test where its box shows in the viewport (elementFromPoint, which works in a hidden
 * document; IntersectionObserver v2, which the shown tab uses, does not). The worker walks from the asking frame up to
 * the top frame (shownInTab): shown only where every frame element on the way is; null where a link cannot be read (a
 * parent Chrome does not let it into), which the content script reads as not seen (fail closed, as before). Nothing is
 * read but those elements' styles, boxes and hit tests; booleans and frame ids alone come back; nothing is kept. At most
 * FRAME_SHOWN_LIMIT a minute per frame.
 * The content script asks only while its own document is hidden (content/runtime.ts frameShown); a page cannot send it
 * (the isolated world's channel). The sentinel never may (senders.ts allowedOn).
 */
import { ok, refuse, type Answer } from '../messaging/envelope';
import type { StorageArea } from '../platform/types';
import { log } from '../shared/log';
import { frameEntry } from './frames';
import type { createRateLimit } from './locks';
import type { ContentChannel } from './router';

/** frame/shown per frame: one at each of a run's frame checks (its start, each later scan and pass, before a press). */
export const FRAME_SHOWN_LIMIT = { count: 60, windowMs: 60_000 } as const;
/** The smallest box, in CSS px, that counts as shown (mirrors dom/thresholds.ts MIN_BOX_PX; the worker never imports
 *  the DOM layer, and frame-shown.browser.test.ts checks they agree). */
export const FRAME_MIN_BOX_PX = 4;
/** The smallest opacity product that counts as shown (mirrors dom/thresholds.ts MIN_OPACITY, checked the same way). */
export const FRAME_MIN_OPACITY = 0.05;
/** The frame elements one document answers for, at most. */
export const FRAME_ELEMENTS_MAX = 64;
/** The frames walked from the asking frame up to the top, at most. */
export const FRAME_DEPTH_MAX = 8;
/** 2026-12-10 (FIX-1, the privacy review's finding 5): a frame element further below its document's top than this many
 *  viewport heights (at least 480 px each) is not shown: a page that places it far off its own scroll area hides it. */
export const FRAME_MAX_SCREENS = 10;

/** One document's answer: for each frame element in it, its frame's id and whether the element is shown. */
export type FrameVerdicts = Array<[frameId: number, shown: boolean]>;

/**
 * The function the worker runs in every frame of the tab (scripting.executeScript `func`, with `args` [minBoxPx,
 * minOpacity, maxFrames, maxScreens]). It must stay self-contained: Chrome serialises it, so it may name only its
 * arguments and the page's globals. `doc` is the frame's document and `frameIdOf` Chrome's chrome.runtime.getFrameId (a
 * test passes a fixture's document and its own ids). Whatever it cannot read is no frame shown (fail closed).
 * 2026-12-10 (FIX-1, the privacy review's finding 5): beyond the CSS read before, a frame element is not shown where it
 * or an ancestor clips it with clip-path or the legacy clip, masks it (mask-image), or fades it with a filter's
 * opacity() (into the opacity product); where it lies more than `maxScreens` viewport heights below the document's top
 * (top: 100000px); or where the page's own hit test (elementFromPoint, layout-based, so it works in a hidden document)
 * finds another element on top at most of the points of its visible box inside the viewport (an opaque element laid
 * over it). A box wholly outside the viewport (below the fold) is not hit-tested: it can be scrolled to.
 */
export function frameElementsShown(minBoxPx: number, minOpacity: number, maxFrames: number, maxScreens: number,
  // eslint-disable-next-line no-restricted-globals -- read in the page this function is run in, never in the worker
  doc: Document = document,
  frameIdOf: (el: Element) => number = (el) => (globalThis as unknown as {
    chrome: { runtime: { getFrameId(el: Element): number } } }).chrome.runtime.getFrameId(el)): FrameVerdicts {
  const view = doc.defaultView;
  const said: FrameVerdicts = [];
  if (view === null) return said;
  const parentOf = (el: Element): Element | null => {
    if (el.parentElement !== null) return el.parentElement;
    const root = el.parentNode;
    return root !== null && 'host' in root ? (root as ShadowRoot).host : null;
  };
  /** The factor a filter's opacity() functions fade an element by (1 for none). */
  const filterOpacity = (filter: string): number => {
    let factor = 1;
    for (const match of filter.matchAll(/opacity\(\s*([\d.]+)(%?)\s*\)/g)) {
      const value = parseFloat(match[1]!);
      if (!Number.isNaN(value)) factor *= match[2] === '%' ? value / 100 : value;
    }
    return factor;
  };
  /** Whether a style clips or masks what it holds (clip-path, the legacy clip of a positioned box, a mask image). */
  const clipsOrMasks = (style: CSSStyleDeclaration): boolean => {
    const masked = (value: string | undefined) => value !== undefined && value !== '' && value !== 'none';
    return masked(style.clipPath) || masked(style.maskImage)
      || masked(style.getPropertyValue('-webkit-mask-image'))
      || ((style.position === 'absolute' || style.position === 'fixed') && masked(style.clip) && style.clip !== 'auto');
  };
  /** The topmost element at a point of the viewport, through open shadow roots. */
  const topAt = (x: number, y: number): Element | null => {
    let hit = doc.elementFromPoint(x, y);
    for (let depth = 0; hit?.shadowRoot != null && depth < 16; depth += 1) {
      const inner = hit.shadowRoot.elementFromPoint(x, y);
      if (inner === null || inner === hit) break;
      hit = inner;
    }
    return hit;
  };
  const shown = (frame: Element): boolean => {
    if (!frame.isConnected) return false;
    if (typeof frame.checkVisibility === 'function'
      && !frame.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
    let opacity = 1;
    for (let at: Element | null = frame; at !== null; at = parentOf(at)) {
      const style = view.getComputedStyle(at);
      if (style.display === 'none') return false;
      const own = parseFloat(style.opacity);
      if (!Number.isNaN(own)) opacity *= own;
      // FIX-1: a filter's opacity() fades it as opacity does; a clip-path, a clip or a mask may hide all of it.
      opacity *= filterOpacity(style.filter);
      if (clipsOrMasks(style)) return false;
    }
    if (opacity < minOpacity) return false;
    const own = view.getComputedStyle(frame);
    if (own.visibility === 'hidden' || own.visibility === 'collapse') return false;
    const box = frame.getBoundingClientRect();
    if (box.width < minBoxPx || box.height < minBoxPx) return false;
    // Across, within the viewport's width; down, anywhere below the document's top (content below the fold counts),
    // FIX-1: within maxScreens viewport heights of it.
    if (box.right <= 0 || box.left >= view.innerWidth || box.bottom + view.scrollY <= 0) return false;
    if (box.top + view.scrollY > maxScreens * Math.max(view.innerHeight, 480)) return false;
    // Clipped by an ancestor's overflow, along the containing blocks (a fixed box escapes all but a transformed one;
    // an absolute one, those not positioned); the root and the body scroll the viewport, which clips nothing here.
    let left = box.left;
    let top = box.top;
    let right = box.right;
    let bottom = box.bottom;
    let position = own.position;
    for (let at = parentOf(frame); at !== null && at !== doc.documentElement && at !== doc.body; at = parentOf(at)) {
      const style = view.getComputedStyle(at);
      const contains = style.transform !== 'none' || style.filter !== 'none' || style.perspective !== 'none'
        || /paint|layout|strict|content/.test(style.contain);
      const containing = position === 'fixed' ? contains : position === 'absolute' ? style.position !== 'static' || contains
        : true;
      if (!containing) continue;
      position = style.position;
      const clipsX = style.overflowX !== 'visible';
      const clipsY = style.overflowY !== 'visible';
      if (!clipsX && !clipsY) continue;
      const edge = at.getBoundingClientRect();
      if (clipsX) {
        left = Math.max(left, edge.left);
        right = Math.min(right, edge.right);
      }
      if (clipsY) {
        top = Math.max(top, edge.top);
        bottom = Math.min(bottom, edge.bottom);
      }
    }
    if (right - left < minBoxPx || bottom - top < minBoxPx) return false;
    // FIX-1: the page's own hit test at points of the visible box inside the viewport: the frame on top at most of them.
    const width = right - left;
    const height = bottom - top;
    const points: Array<[number, number]> = [[left + width / 2, top + height / 2], [left + width / 4, top + height / 4],
      [right - width / 4, top + height / 4], [left + width / 4, bottom - height / 4], [right - width / 4, bottom - height / 4]];
    let tested = 0;
    let hits = 0;
    for (const [x, y] of points) {
      if (x < 0 || y < 0 || x >= view.innerWidth || y >= view.innerHeight) continue;
      tested += 1;
      if (topAt(x, y) === frame) hits += 1;
    }
    return tested === 0 || hits * 2 > tested;
  };
  for (const frame of Array.from(doc.querySelectorAll('iframe, frame'))) {
    if (said.length >= maxFrames) break;
    let id = -1;
    try {
      id = frameIdOf(frame);
    } catch {
      id = -1;
    }
    if (typeof id !== 'number' || id <= 0) continue;
    let verdict = false;
    try {
      verdict = shown(frame);
    } catch {
      verdict = false;
    }
    said.push([id, verdict]);
  }
  return said;
}

/** Whether frame `frameId` is shown in its tab, from every document's answer (frameElementsShown, with the frame id
 *  Chrome named for it): each frame element from it up to the top frame shown; false where one is not; null where a
 *  link is missing (a document that did not answer), named twice, or the walk is deeper than FRAME_DEPTH_MAX. */
export function shownInTab(answers: ReadonlyArray<{ frameId: number; verdicts: FrameVerdicts }>, frameId: number):
  boolean | null {
  let at = frameId;
  for (let depth = 0; depth < FRAME_DEPTH_MAX; depth += 1) {
    if (at === 0) return true;
    const holders = answers.flatMap((answer) => answer.verdicts.filter(([id]) => id === at)
      .map(([, shown]) => ({ parent: answer.frameId, shown })));
    if (holders.length !== 1) return null;
    const [{ parent, shown }] = holders as [{ parent: number; shown: boolean }];
    if (!shown) return false;
    if (parent === at) return null;
    at = parent;
  }
  return null;
}

/** A self-contained function run in every frame of a tab, with its JSON arguments (platform SitesScripting.everyFrame). */
export type EveryFrame = (tabId: number, func: (...args: never[]) => unknown, args: unknown[]) =>
  Promise<Array<{ frameId: number; result: unknown }>>;

export interface FrameShownDeps {
  /** Absent on a platform without it: every frame/shown then answers null (not seen). */
  everyFrame?: EveryFrame;
  session: StorageArea;
  /** FRAME_SHOWN_LIMIT, keyed `${tabId}/${frameId}`. */
  limit: ReturnType<typeof createRateLimit>;
}

export interface FrameShown {
  answer(from: ContentChannel): Promise<Answer<{ shown: boolean | null }>>;
  /** 2026-12-10 (FIX-1, the privacy review's finding 1): the same reading for the worker's own use (sign-in.ts: an
   *  embedded claim frame's credential), whether its document is shown or hidden; no rate limit, nothing kept. */
  inTab(tabId: number, frameId: number): Promise<boolean | null>;
}

/** Whether a result is a document's verdicts as frameElementsShown answers them (anything else reads as none). */
function verdictsOf(result: unknown): FrameVerdicts | null {
  if (!Array.isArray(result) || result.length > FRAME_ELEMENTS_MAX) return null;
  const verdicts: FrameVerdicts = [];
  for (const item of result as unknown[]) {
    if (!Array.isArray(item) || item.length !== 2 || !Number.isInteger(item[0]) || typeof item[1] !== 'boolean') return null;
    verdicts.push([item[0] as number, item[1] as boolean]);
  }
  return verdicts;
}

export function createFrameShown(deps: FrameShownDeps): FrameShown {
  /** Every document's reading of its frame elements, walked from `frameId` up to the top frame (shownInTab). */
  async function readTab(tabId: number, frameId: number): Promise<boolean | null> {
    if (frameId === 0) return null;
    if (deps.everyFrame === undefined) return null;
    let answers: Array<{ frameId: number; verdicts: FrameVerdicts }> = [];
    try {
      const results = await deps.everyFrame(tabId, frameElementsShown as (...args: never[]) => unknown,
        [FRAME_MIN_BOX_PX, FRAME_MIN_OPACITY, FRAME_ELEMENTS_MAX, FRAME_MAX_SCREENS]);
      answers = results.flatMap((result) => {
        const verdicts = verdictsOf(result.result);
        return verdicts === null ? [] : [{ frameId: result.frameId, verdicts }];
      });
    } catch {
      answers = [];
    }
    return shownInTab(answers, frameId);
  }
  return {
    inTab: readTab,
    async answer(from) {
      if (from.reach === 'sentinel' || from.documentId === undefined) return refuse('bad_sender');
      // The top frame is inside no page: nothing to judge.
      if (from.frameId === 0) return ok({ shown: null });
      // A frame of ours that said hello from this very document.
      const entry = await frameEntry(deps.session, from.tabId, from.frameId);
      if (entry === null || entry.documentId !== from.documentId) return refuse('expired');
      const retry = deps.limit.take(`${from.tabId}/${from.frameId}`);
      if (retry !== null) return { ok: false, error: 'rate_limited', retryAfterSeconds: retry };
      const shown = await readTab(from.tabId, from.frameId);
      log('frame.shown-asked', shown === null ? { unknown: true } : { shown });
      return ok({ shown });
    },
  };
}
