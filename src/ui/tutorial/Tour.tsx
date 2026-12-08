/*
 * The practice page's coach marks (2026-12-07, docs/SPEC-AMENDMENTS.md §32): the welcome card, then one mark at a time
 * beside what its step points at (tour-steps.ts), with a ring around that and the rest of the page dimmed.
 *
 * - The mark is a non-modal dialog (the page under it stays usable: the person does each step's action themselves),
 *   named by its title and described by its body; a visually hidden status says "Step 4 of 9: Try Autofill" as each
 *   step opens. On a Next step the focus goes to Next (a held one takes it as it frees, if the focus was lost
 *   meanwhile); on an action step to the control it names once that takes clicks
 *   (re-checked each frame for up to ACTION_FOCUS_MS on the clock: the panel holds a control CONTROL_SEEN_MS after it
 *   shows).
 * - Esc closes the tour (the page then focuses Restart Tour), unless something else took it first (defaultPrevented)
 *   or it came from inside another dialog or a list box (the resume search, a modal, the dock's question).
 * - The mark is placed again on a resize, a scroll anywhere (capture), a change of the target's or the body's size, and
 *   whenever the page says it changed (`watch`), at most once a frame. A target not on the page yet is looked up again
 *   at each placing, so one the page shows a moment after the step opens still gets its ring.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { COPY } from '../../shared/copy';
import type { SeenClock } from '../panel/seen';
import { TUTORIAL_COPY, type TourStepNumber } from './copy';
import {
  controlOf, FOCUS_SELECTORS, placeMark, RING_PX, stepOf, TOUR_LENGTH, type Box, type MarkPlace, type TourTarget,
} from './tour-steps';

const WORDS = TUTORIAL_COPY.tour;

/** How long an action step waits for its control to take clicks before it stops trying to focus it. */
export const ACTION_FOCUS_MS = 1_000;
/** How long the mark follows its target every frame after a step opens (a slide, a smooth scroll). */
export const SETTLE_MS = 800;

/** Where the tour stands: its welcome card, or a step. */
export type TourState = { kind: 'welcome' } | { kind: 'step'; n: TourStepNumber };

export interface TourProps {
  tour: TourState;
  /** The element a step points at, or null when it is not on the page. */
  findTarget(target: TourTarget): HTMLElement | null;
  onStart(): void;
  onExplore(): void;
  /** Next: on an action step, the page does the step's action first. */
  onNext(): void;
  onBack(): void;
  /** The × or Esc. */
  onClose(): void;
  /** Next waits for the page (step 5, until the fill rests). */
  nextHeld: boolean;
  /** The last step's action is done: Finish in Next's place. */
  finished: boolean;
  clock: SeenClock;
  reduced: boolean;
  /** Changes whenever the page's layout may have (the mark is placed again). */
  watch: unknown;
}

/** What the tour draws around a step: the target's ring (null: no target) and the mark's place. */
interface Layout {
  ring: Box | null;
  place: MarkPlace;
}

/** The coach marks (module header). */
export function Tour(props: TourProps) {
  const { tour } = props;
  return tour.kind === 'welcome' ? <Welcome {...props} /> : <Mark {...props} n={tour.n} />;
}

/** The card before the tour, centred. */
function Welcome({ onStart, onExplore }: TourProps) {
  const titleId = useId();
  const bodyId = useId();
  const start = useRef<HTMLButtonElement>(null);
  useEffect(() => start.current?.focus(), []);
  return (
    <div className="tia-page tia-tour" data-tour="welcome">
      <div className="tia-tour__scrim" aria-hidden="true" />
      <div className="tia-tour__mark tia-tour__mark--welcome" role="dialog" aria-modal="false" aria-labelledby={titleId}
        aria-describedby={bodyId} data-tour-mark="">
        <h2 className="tia-tour__title" id={titleId}>{TUTORIAL_COPY.welcome.title}</h2>
        <p className="tia-tour__body" id={bodyId}>{TUTORIAL_COPY.welcome.body}</p>
        <div className="tia-tour__actions">
          <button type="button" className="tia-button tia-button--quiet" data-tour-action="explore" onClick={onExplore}>
            {TUTORIAL_COPY.welcome.explore}
          </button>
          <button type="button" ref={start} className="tia-button tia-button--primary" data-tour-action="start"
            onClick={onStart}>{TUTORIAL_COPY.welcome.start}</button>
        </div>
      </div>
    </div>
  );
}

/** One step's ring and mark. */
function Mark({ n, findTarget, onNext, onBack, onClose, nextHeld, finished, clock, reduced, watch }: TourProps &
  { n: TourStepNumber }) {
  const step = stepOf(n);
  const words = WORDS.steps[n];
  const titleId = useId();
  const bodyId = useId();
  const mark = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const [layout, setLayout] = useState<Layout | null>(null);

  // Placed now, then again on whatever may move the target or the mark, once a frame at most.
  useLayoutEffect(() => {
    const doc = mark.current?.ownerDocument;
    const view = doc?.defaultView;
    if (doc === undefined || view === null || view === undefined) return undefined;
    let pending: (() => void) | null = null;
    const Observer = view.ResizeObserver;
    const observer = Observer === undefined ? null : new Observer(() => schedule());
    let target: HTMLElement | null = null;
    let grip: HTMLElement | null = null;
    // The target, looked up again while it is missing: one the page shows only after this step opened (the pill, shown
    // again by the page's own effect after a restart closed the panel) gets its ring as it appears.
    const locate = () => {
      if (target?.isConnected === true) return;
      target = findTarget(step.target);
      // The pill's ring goes round the launcher and its grip beside it, as the person sees the pill.
      grip = step.target === 'pill' ? target?.parentElement?.querySelector<HTMLElement>('.edge__grip') ?? null : null;
      if (target !== null) observer?.observe(target);
    };
    const measure = () => {
      pending = null;
      locate();
      const rect = target?.isConnected === true ? unionOf(target, grip) : null;
      const ring = rect === null || (rect.width === 0 && rect.height === 0) ? null
        : { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
      const box = mark.current;
      const size = { width: box?.offsetWidth ?? 0, height: box?.offsetHeight ?? 0 };
      const place = placeMark(ring, size, { width: view.innerWidth, height: view.innerHeight }, step.side, step.room);
      setLayout((was) => (was !== null && sameLayout(was, { ring, place }) ? was : { ring, place }));
    };
    const schedule = () => {
      pending ??= clock.frames(measure);
    };
    // A target that slides as it takes the focus (the pill) or as the panel scrolls it into view moves with no resize:
    // the mark follows it every frame for SETTLE_MS after the step opens.
    const settleUntil = clock.now() + SETTLE_MS;
    const settle = () => {
      measure();
      if (clock.now() < settleUntil) pending = clock.frames(settle);
    };
    measure();
    pending = clock.frames(settle);
    view.addEventListener('resize', schedule);
    doc.addEventListener('scroll', schedule, { capture: true, passive: true });
    if (doc.body !== null) observer?.observe(doc.body);
    return () => {
      pending?.();
      view.removeEventListener('resize', schedule);
      doc.removeEventListener('scroll', schedule, { capture: true });
      observer?.disconnect();
    };
  }, [findTarget, step, clock, watch]);

  // As the step opens: its target into view, then the focus (module header).
  useEffect(() => {
    const target = findTarget(step.target);
    if (target !== null && step.target !== 'pill') {
      target.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
    }
    if (step.action === null) {
      next.current?.focus({ preventScroll: true });
      return undefined;
    }
    const until = clock.now() + ACTION_FOCUS_MS;
    let cancel: (() => void) | null = null;
    const tryFocus = () => {
      cancel = null;
      const found = findTarget(step.target);
      const selector = FOCUS_SELECTORS[step.target];
      const control = selector === undefined ? found : found?.querySelector<HTMLElement>(selector) ?? null;
      if (control !== null && !(control instanceof HTMLButtonElement && control.disabled)) {
        control.focus({ preventScroll: true });
        return;
      }
      if (clock.now() < until) cancel = clock.frames(tryFocus);
    };
    tryFocus();
    return () => cancel?.();
    // The step's opening only: a target that moves later keeps the focus where the person put it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);

  // A Next held while the page works (steps 5 and 7) takes the focus as it frees, if the focus was lost meanwhile (the
  // dock's Continue goes with the page it turned); never from a control the person is in.
  useEffect(() => {
    if (step.action !== null || nextHeld) return;
    const doc = mark.current?.ownerDocument;
    const active = doc?.activeElement ?? null;
    if (active === null || active === doc?.body) next.current?.focus({ preventScroll: true });
  }, [step, nextHeld]);

  // Esc closes the tour (module header).
  useEffect(() => {
    const doc = mark.current?.ownerDocument;
    if (doc === undefined) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      const from = event.target instanceof Element ? event.target : null;
      const inside = from?.closest('[role="dialog"], [role="alertdialog"], [role="listbox"]') ?? null;
      if (inside !== null && inside !== mark.current) return;
      if (from?.closest('[role="combobox"]') != null) return;
      onClose();
    };
    doc.addEventListener('keydown', onKey);
    return () => doc.removeEventListener('keydown', onKey);
  }, [onClose]);

  const place = layout?.place ?? { kind: 'centred' };
  const ring = layout?.ring ?? null;
  const markStyle = place.kind === 'at' ? { left: `${Math.round(place.left)}px`, top: `${Math.round(place.top)}px` }
    : undefined;
  const last = n === TOUR_LENGTH;
  return (
    <div className="tia-page tia-tour" data-tour="step" data-tour-step={n}>
      {ring === null ? <div className="tia-tour__scrim" aria-hidden="true" /> : (
        <div className="tia-tour__ring" aria-hidden="true" style={{
          left: `${Math.round(ring.left - RING_PX)}px`, top: `${Math.round(ring.top - RING_PX)}px`,
          width: `${Math.round(ring.width + RING_PX * 2)}px`, height: `${Math.round(ring.height + RING_PX * 2)}px`,
        }} />
      )}
      <div ref={mark} className={`tia-tour__mark tia-tour__mark--${place.kind}`} role="dialog" aria-modal="false"
        aria-labelledby={titleId} aria-describedby={bodyId} data-tour-mark="" style={markStyle}>
        <div className="tia-tour__top">
          <span className="tia-tour__counter" data-tour-counter="">{WORDS.counter(n, TOUR_LENGTH)}</span>
          <button type="button" className="tia-iconbutton tia-tour__close" aria-label={WORDS.close} title={WORDS.close}
            data-tour-action="close" onClick={onClose}>
            <span aria-hidden="true">×</span>
          </button>
        </div>
        <h2 className="tia-tour__title" id={titleId}>{words.title}</h2>
        <p className="tia-tour__body" id={bodyId}>{words.body}</p>
        {step.action !== null && !(last && finished) && (
          <p className="tia-tour__hint" data-tour-hint="">{WORDS.hint(controlOf(step.action))}</p>
        )}
        <div className="tia-tour__actions">
          {n > 1 && (
            <button type="button" className="tia-button tia-button--quiet" data-tour-action="back" onClick={onBack}>
              {COPY.profile.back}
            </button>
          )}
          <button type="button" ref={next} data-tour-action={last && finished ? 'finish' : 'next'}
            className={step.action === null || (last && finished) ? 'tia-button tia-button--primary' : 'tia-button'}
            disabled={nextHeld && !(last && finished)} onClick={onNext}>
            {last && finished ? WORDS.finish : WORDS.next}
          </button>
        </div>
      </div>
      <p className="tia-visually-hidden" role="status" data-tour-status="">{WORDS.status(n, TOUR_LENGTH, words.title)}</p>
    </div>
  );
}

/** The box round an element and, when it shows, a second one beside it. */
function unionOf(first: Element, second: Element | null): Box {
  const a = first.getBoundingClientRect();
  const b = second?.isConnected === true ? second.getBoundingClientRect() : null;
  if (b === null || (b.width === 0 && b.height === 0)) return { left: a.left, top: a.top, width: a.width, height: a.height };
  const left = Math.min(a.left, b.left);
  const top = Math.min(a.top, b.top);
  return { left, top, width: Math.max(a.right, b.right) - left, height: Math.max(a.bottom, b.bottom) - top };
}

/** Whether two layouts draw the same (no new render for a measure that moved nothing). */
function sameLayout(a: Layout, b: Layout): boolean {
  const boxSame = (x: Box | null, y: Box | null) => (x === null || y === null ? x === y
    : x.left === y.left && x.top === y.top && x.width === y.width && x.height === y.height);
  const placeSame = a.place.kind === b.place.kind && (a.place.kind !== 'at' || b.place.kind !== 'at'
    || (a.place.left === b.place.left && a.place.top === b.place.top));
  return boxSame(a.ring, b.ring) && placeSame;
}
