/*
 * The practice page's tour (2026-12-07, docs/SPEC-AMENDMENTS.md §32): its nine steps, what each points at, and where its
 * coach mark goes. Pure: the steps are data, and the placement takes rectangles in and gives a place out (Tour.tsx
 * measures and draws).
 *
 * - The panel's parts are pointed at from the left (the panel is at the window's right); the form's from below, or
 *   above where there is no room; a mark always stays MARK_MARGIN_PX inside the window. In a window narrower than
 *   NARROW_PX the mark docks to the bottom as a sheet. A step whose target is gone shows centred.
 * - Steps 1, 4, 6 and 9 wait for the person's own action (open the panel, Autofill, Continue, Submit); their Next does
 *   the same action through the page's own handler (never a synthetic click: the pill takes trusted clicks only).
 */
import { COPY, PAGE_COPY } from '../../shared/copy';
import { TUTORIAL_COPY, type TourStepNumber } from './copy';

/** What a step points at. */
export type TourTarget = 'pill' | 'job' | 'documents' | 'autofill' | 'sheet' | 'dock' | 'whyFit' | 'gear';

/** The action a step waits for (its Next does it for the person): open the panel, start the fill, press Continue, press
 *  Submit; null: Next only. */
export type TourAction = 'open' | 'fill' | 'next' | 'submit' | null;

export interface TourStep {
  n: TourStepNumber;
  target: TourTarget;
  /** Where the mark goes beside its target. */
  side: 'left' | 'below';
  action: TourAction;
  /** More room between the ring and the mark (the pill's "×" shows outside it, at its top-left, while it is out). */
  room?: number;
}

export const TOUR_STEPS: readonly TourStep[] = [
  { n: 1, target: 'pill', side: 'left', action: 'open', room: 20 },
  { n: 2, target: 'job', side: 'left', action: null },
  { n: 3, target: 'documents', side: 'left', action: null },
  { n: 4, target: 'autofill', side: 'left', action: 'fill' },
  { n: 5, target: 'sheet', side: 'left', action: null },
  { n: 6, target: 'dock', side: 'left', action: 'next' },
  { n: 7, target: 'whyFit', side: 'below', action: null },
  { n: 8, target: 'gear', side: 'left', action: null },
  { n: 9, target: 'dock', side: 'left', action: 'submit' },
];

export const TOUR_LENGTH = TOUR_STEPS.length;

/** The step of a number. */
export function stepOf(n: TourStepNumber): TourStep {
  return TOUR_STEPS[n - 1]!;
}

/** The control an action step names in its hint ("Choose Autofill to go on."). */
export function controlOf(action: Exclude<TourAction, null>): string {
  switch (action) {
    case 'open':
      return TUTORIAL_COPY.tour.pill;
    case 'fill':
      return COPY.panel.fill;
    case 'next':
      return PAGE_COPY.panel.step.next;
    case 'submit':
      return PAGE_COPY.panel.step.submit;
  }
}

/** Where a page target is found (the pill is the on-page controls' own, asked of them). */
export const TARGET_SELECTORS: Readonly<Record<Exclude<TourTarget, 'pill'>, string>> = {
  job: '[data-tour-target="job"]',
  documents: '[data-tour-target="documents"]',
  autofill: '[data-tour-target="autofill"]',
  sheet: '.tia-tutorial__panel .tia-sheet',
  dock: '.tia-tutorial__panel .tia-dock',
  whyFit: '[data-tour-target="whyFit"]',
  gear: '[data-tour-target="gear"]',
};

/** The control an action step's target hands the focus to, once enabled (under its target). */
export const FOCUS_SELECTORS: Readonly<Partial<Record<TourTarget, string>>> = {
  autofill: 'button.tia-cta',
  dock: 'button.tia-dock__button',
};

/** How far the ring stands outside its target, and the mark from the ring. */
export const RING_PX = 6;
export const MARK_GAP_PX = 12;
/** How close a mark comes to the window's edges. */
export const MARK_MARGIN_PX = 12;
/** Narrower than this, the mark docks to the bottom. */
export const NARROW_PX = 900;

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Where a mark goes: at a place, docked to the bottom, or centred. */
export type MarkPlace = { kind: 'at'; left: number; top: number } | { kind: 'docked' } | { kind: 'centred' };

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(value, Math.max(low, high)));

/** Where a mark of size `mark` goes beside `target` (null: gone) in a window of `view`'s size, `room` further out than
 *  usual (module header). */
export function placeMark(target: Box | null, mark: { width: number; height: number },
  view: { width: number; height: number }, side: TourStep['side'], room = 0): MarkPlace {
  if (view.width < NARROW_PX) return { kind: 'docked' };
  if (target === null) return { kind: 'centred' };
  const out = RING_PX + MARK_GAP_PX + room;
  const maxLeft = view.width - mark.width - MARK_MARGIN_PX;
  const maxTop = view.height - mark.height - MARK_MARGIN_PX;
  if (side === 'left') {
    const left = target.left - out - mark.width;
    if (left >= MARK_MARGIN_PX) {
      return { kind: 'at', left, top: clamp(target.top + target.height / 2 - mark.height / 2, MARK_MARGIN_PX, maxTop) };
    }
  }
  const left = clamp(target.left, MARK_MARGIN_PX, maxLeft);
  const below = target.top + target.height + out;
  if (below + mark.height <= view.height - MARK_MARGIN_PX) return { kind: 'at', left, top: below };
  const above = target.top - out - mark.height;
  if (above >= MARK_MARGIN_PX) return { kind: 'at', left, top: above };
  return { kind: 'at', left, top: clamp(below, MARK_MARGIN_PX, maxTop) };
}
