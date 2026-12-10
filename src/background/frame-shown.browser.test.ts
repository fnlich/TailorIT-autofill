/*
 * 2026-12-10 (wave 2 F4; the owner's D2; background FX2, iCIMS FX11): the worker's in-page function for a hidden frame's
 * frame check (frame-shown.ts frameElementsShown) in a real layout engine: for each frame element of a page, whether the
 * page shows it by the fields' visibility rules (dom/visibility.ts), the parts a frame element needs, and its frame id
 * as Chrome names it (stood in for here). Booleans and ids alone come back. It runs from its own source text, as Chrome
 * serialises it. Its thresholds are the DOM layer's.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { loadFixture, removeFixtures } from '../dom/fixture.testkit';
import { MIN_BOX_PX, MIN_OPACITY } from '../dom/thresholds';
import { FRAME_ELEMENTS_MAX, FRAME_MAX_SCREENS, FRAME_MIN_BOX_PX, FRAME_MIN_OPACITY, frameElementsShown } from './frame-shown';

afterEach(() => removeFixtures(document));

/** A frame of `style`, `data-id` its frame id, kept off the network. */
const frame = (id: number, style: string) => `<iframe data-id="${id}" srcdoc="<p>x</p>"
  style="width:300px;height:150px;border:0;display:block;${style}"></iframe>`;

const PAGE = `<!doctype html><body style="margin:0">
  ${frame(1, '')}
  ${frame(2, 'opacity:0')}
  <div style="opacity:0.2"><div style="opacity:0.2">${frame(3, '')}</div></div>
  <div style="opacity:0.5">${frame(4, '')}</div>
  <div style="display:none">${frame(5, '')}</div>
  ${frame(6, 'visibility:hidden')}
  ${frame(7, 'height:2px')}
  ${frame(8, 'position:absolute;left:-5000px;top:0')}
  <div style="height:0;overflow:hidden">${frame(9, '')}</div>
  <div style="height:0;overflow:hidden">${frame(10, 'position:absolute;left:0;top:300px')}</div>
  <div style="height:0;overflow:hidden;position:relative">${frame(11, 'position:absolute;left:0;top:0')}</div>
  <div style="margin-top:3000px">${frame(12, '')}</div>
  ${frame(-1, '')}
  <iframe srcdoc="<p>y</p>" style="width:300px;height:150px"></iframe>
</body>`;

/** The frame ids the page's elements stand for (data-id; none: Chrome names none, -1). */
const idOf = (el: Element) => Number(el.getAttribute('data-id') ?? -1);

describe("the worker's reading of a page's frame elements (frameElementsShown)", () => {
  it('reads each frame element by the fields’ rules: display, opacity, visibility, its box, its place, its clipping', async () => {
    const { doc } = await loadFixture(document, PAGE, { width: 900, height: 700 });
    expect(new Map(frameElementsShown(FRAME_MIN_BOX_PX, FRAME_MIN_OPACITY, FRAME_ELEMENTS_MAX, FRAME_MAX_SCREENS, doc, idOf))).toEqual(new Map([
      [1, true], // shown
      [2, false], // opacity 0
      [3, false], // an opacity product of 0.04
      [4, true], // half see-through
      [5, false], // inside display: none
      [6, false], // visibility: hidden
      [7, false], // 2 px tall
      [8, false], // off the page to the left
      [9, false], // in a wrapper of no height that clips it
      [10, true], // placed outside that wrapper, which does not hold it (not positioned)
      [11, false], // held, and clipped, by a positioned wrapper of no height
      [12, true], // below the fold
    ]));
  });

  it('names no frame Chrome names none for, at most the frames asked, and nothing but ids and booleans', async () => {
    const { doc } = await loadFixture(document, PAGE, { width: 900, height: 700 });
    const two = frameElementsShown(FRAME_MIN_BOX_PX, FRAME_MIN_OPACITY, 2, FRAME_MAX_SCREENS, doc, idOf);
    expect(two).toEqual([[1, true], [2, false]]);
    const throwing = frameElementsShown(FRAME_MIN_BOX_PX, FRAME_MIN_OPACITY, FRAME_ELEMENTS_MAX, FRAME_MAX_SCREENS, doc, (el) => {
      if (idOf(el) === 1) throw new Error('not a frame');
      return idOf(el);
    });
    expect(throwing.map(([id]) => id)).not.toContain(1);
    expect(JSON.parse(JSON.stringify(throwing))).toEqual(throwing);
  });

  it('runs from its own source text, as Chrome serialises it: no closure, the same answer', async () => {
    const { doc } = await loadFixture(document, PAGE, { width: 900, height: 700 });
    // eslint-disable-next-line no-restricted-syntax -- rebuilt from its source text, as Chrome serialises it for executeScript
    const fresh = new Function(`return (${frameElementsShown.toString()});`)() as typeof frameElementsShown;
    expect(fresh(FRAME_MIN_BOX_PX, FRAME_MIN_OPACITY, FRAME_ELEMENTS_MAX, FRAME_MAX_SCREENS, doc, idOf))
      .toEqual(frameElementsShown(FRAME_MIN_BOX_PX, FRAME_MIN_OPACITY, FRAME_ELEMENTS_MAX, FRAME_MAX_SCREENS, doc, idOf));
  });

  // 2026-12-10 (FIX-1, the privacy review's finding 5): what CSS alone did not say: a frame clipped, masked or faded by a
  // filter, laid under an opaque element of the page, or placed far below its document's top.
  it('reads a frame clipped, masked, faded by a filter, covered, or placed far off the page as not shown', async () => {
    const HIDING = `<!doctype html><body style="margin:0">
      ${frame(21, '')}
      ${frame(22, 'clip-path:inset(50%)')}
      <div style="clip-path:inset(0 0 100% 0)">${frame(23, '')}</div>
      ${frame(24, 'mask-image:linear-gradient(transparent, transparent)')}
      ${frame(25, 'filter:opacity(0)')}
      <div style="filter:opacity(3%)">${frame(26, '')}</div>
      <div style="position:relative">${frame(27, '')}<div style="position:absolute;inset:0;background:#fff"></div></div>
      ${frame(28, 'position:absolute;left:0;top:100000px')}
      <div style="position:relative">${frame(29, '')}<div style="position:absolute;left:0;top:0;width:300px;height:30px;
        background:#fff"></div></div>
      ${frame(30, 'filter:drop-shadow(2px 2px 2px #000)')}
    </body>`;
    const { doc } = await loadFixture(document, HIDING, { width: 900, height: 2000 });
    expect(new Map(frameElementsShown(FRAME_MIN_BOX_PX, FRAME_MIN_OPACITY, FRAME_ELEMENTS_MAX, FRAME_MAX_SCREENS, doc,
      idOf))).toEqual(new Map([
      [21, true], // shown
      [22, false], // its clip-path hides it
      [23, false], // a wrapper's clip-path hides it
      [24, false], // masked
      [25, false], // a filter's opacity(0)
      [26, false], // a wrapper's filter fades it to 3 %
      [27, false], // an opaque element of the page laid over the whole of it
      [28, false], // 100000 px below the page's top
      [29, true], // a strip over its top alone: it is still seen
      [30, true], // a drop shadow is no fading
    ]));
  });

  it('judges by the thresholds the fields are read with', () => {
    expect(FRAME_MIN_BOX_PX).toBe(MIN_BOX_PX);
    expect(FRAME_MIN_OPACITY).toBe(MIN_OPACITY);
  });
});
