/*
 * The practice fill (2026-12-07, docs/SPEC-AMENDMENTS.md §32): the form's state and the run that fills it, played out
 * on the page alone. Autofill reads the page for SCAN_MS, then writes each field in turn, typed in a few chunks over
 * TYPE_MS (the open question's row spins DRAFT_SPIN_MS first, as an AI draft takes a moment), then rests with the step's
 * buttons; Continue turns to page 2, which fills by itself (Autofill after page turn is Auto by default); Submit's
 * confirmation follows SUBMIT_MS after its press. Under reduced motion every value is set at once, GAP_REDUCED_MS apart.
 * What a page's fill writes is the page's plan as its scan ends, as a real fill reads the profile as it runs; while the
 * page says `hold` (the person's profile still being read) the scan goes on, so a fill pressed early never writes the
 * sample person under a banner naming the person's own profile.
 *
 * Every wait is afterFrames on the page's clock (src may hold no timer), in an effect keyed on where the run stands, so
 * StrictMode's second run and an unmount cancel it. Nothing is sent: the reports it makes are the panel's to draw.
 */
import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import type { FrameReport } from '../../shared/report';
import { afterFrames } from '../page/frames';
import type { SeenClock } from '../panel/seen';
import type { PracticeKey } from './copy';
import {
  emptyFields, fieldOf, fieldsOf, reportOf, requiredLeft, type FillPhase, type PracticeFields, type PracticeStep,
  type PracticeValues,
} from './practice';

/** How long Autofill reads the page before it writes. */
export const SCAN_MS = 700;
/** How long a field's typing takes, in TYPE_CHUNKS chunks. */
export const TYPE_MS = 250;
export const TYPE_CHUNKS = 5;
/** How long the open question's row spins before its draft is typed. */
export const DRAFT_SPIN_MS = 600;
/** The pause between two fields, and under reduced motion. */
export const GAP_MS = 80;
export const GAP_REDUCED_MS = 120;
/** How long a Submit waits for its confirmation. */
export const SUBMIT_MS = 800;

export interface PracticeState {
  step: PracticeStep;
  fields: PracticeFields;
  /** Where the fill of this page stands; null: none yet (the form as it loaded, or page 2 reached by the form's own Next
   *  with no fill before). */
  phase: FillPhase | null;
  /** What the fill of this page writes, set as its scan ends. */
  plan: PracticeValues | null;
  /** The chunks of the field being written typed so far. */
  typed: number;
  /** The application went through (the practice's Submit). */
  submitted: boolean;
  /** Orders the reports (their updatedAt). */
  revision: number;
}

type Action =
  | { type: 'start' }
  | { type: 'scanned'; plan: PracticeValues }
  | { type: 'type'; all: boolean }
  | { type: 'next-field' }
  | { type: 'input'; key: PracticeKey; value: string; by: 'practice' | 'person' }
  | { type: 'turn' }
  | { type: 'press-submit' }
  | { type: 'submitted' }
  | { type: 'reset' };

export function initialPractice(revision = 0): PracticeState {
  return { step: 1, fields: emptyFields(), phase: null, plan: null, typed: 0, submitted: false, revision };
}

/** The fill's next state (pure). */
export function practiceReducer(state: PracticeState, action: Action): PracticeState {
  const revision = state.revision + 1;
  const { phase } = state;
  switch (action.type) {
    case 'start':
      if (phase !== null || state.submitted) return state;
      return { ...state, phase: { kind: 'scan' }, typed: 0, revision };
    case 'scanned': {
      if (phase?.kind !== 'scan') return state;
      // The person's own answers stay (the real fill keeps what a field already holds).
      const keys = fieldsOf(state.step).map((field) => field.key)
        .filter((key) => state.fields[key].by !== 'person' || state.fields[key].value.trim() === '');
      const plan = action.plan;
      if (keys.length === 0) return { ...state, phase: { kind: 'rest', pressed: false }, plan, revision };
      return { ...state, phase: { kind: 'fill', current: keys[0]!, pending: keys.slice(1) }, plan, typed: 0, revision };
    }
    case 'type': {
      if (phase?.kind !== 'fill' || phase.current === null || state.plan === null) return state;
      const key = phase.current;
      const text = state.plan[key];
      const typed = action.all ? TYPE_CHUNKS : Math.min(TYPE_CHUNKS, state.typed + 1);
      const value = text.slice(0, Math.ceil((text.length * typed) / TYPE_CHUNKS));
      return { ...state, typed, fields: { ...state.fields, [key]: { value, by: 'practice' } }, revision };
    }
    case 'next-field': {
      if (phase?.kind !== 'fill') return state;
      const [next, ...pending] = phase.pending;
      if (next === undefined) return { ...state, phase: { kind: 'rest', pressed: false }, typed: 0, revision };
      return { ...state, phase: { kind: 'fill', current: next, pending }, typed: 0, revision };
    }
    case 'input':
      if (state.submitted) return state;
      return { ...state, fields: { ...state.fields, [action.key]: { value: action.value, by: action.by } }, revision };
    case 'turn':
      if (state.step !== 1) return state;
      // Page 2 fills by itself after a fill of page 1 (Autofill after page turn, Auto by default).
      return { ...state, step: 2, phase: phase === null ? null : { kind: 'scan' }, typed: 0, revision };
    case 'press-submit':
      if (state.step !== 2 || state.submitted) return state;
      if (phase === null) return { ...state, submitted: true, revision };
      if (phase.kind !== 'rest' || phase.pressed) return state;
      return { ...state, phase: { kind: 'rest', pressed: true }, revision };
    case 'submitted':
      return phase?.kind === 'rest' && phase.pressed ? { ...state, submitted: true, revision } : state;
    case 'reset':
      return initialPractice(revision);
  }
}

export interface PracticeFill {
  state: PracticeState;
  /** The page's frame report while a fill ran on it (none before). */
  reports: readonly FrameReport[];
  /** The required fields of the page shown still empty. */
  left: number;
  /** Autofill: starts the fill of the page shown; false when one ran already. */
  start(): boolean;
  /** The person's own input (an Attach among it), or the practice's own rewrite (Edit With AI's written sample). */
  input(key: PracticeKey, value: string, by?: 'practice' | 'person'): void;
  /** The form's Next pressed: page 2 shows; false when it could not be pressed (page 2 already, or a fill working). */
  turn(): boolean;
  /** The form's Submit pressed (its confirmation follows SUBMIT_MS on; nothing is sent anywhere). */
  pressSubmit(): void;
  /** Everything back as the page loaded. */
  reset(): void;
}

/** The practice form and its fill (module header). `reduced`: the person prefers reduced motion; `plan`: what a fill
 *  writes, read as each page's scan ends; `hold`: the scan waits (the person's profile is still being read). */
export function usePracticeFill(clock: SeenClock, reduced: boolean, plan: PracticeValues, hold: boolean): PracticeFill {
  const [state, dispatch] = useReducer(practiceReducer, undefined, () => initialPractice());
  const { phase, typed, submitted, step, fields } = state;
  // The latest plan, for the scan's end: a dependency of the wait would start the scan again at every render.
  const latest = useRef(plan);
  useEffect(() => {
    latest.current = plan;
  }, [plan]);

  useEffect(() => {
    const wait = (ms: number, then: () => void) => afterFrames(ms, then, clock.now, clock.frames);
    if (phase === null) return undefined;
    if (phase.kind === 'scan') return hold ? undefined : wait(SCAN_MS, () => dispatch({ type: 'scanned', plan: latest.current }));
    if (phase.kind === 'rest') {
      return phase.pressed && !submitted ? wait(SUBMIT_MS, () => dispatch({ type: 'submitted' })) : undefined;
    }
    if (phase.current === null) return wait(GAP_MS, () => dispatch({ type: 'next-field' }));
    if (typed >= TYPE_CHUNKS) return wait(reduced ? GAP_REDUCED_MS : GAP_MS, () => dispatch({ type: 'next-field' }));
    const { kind, key } = fieldOf(phase.current);
    const types = !reduced && (kind === 'text' || kind === 'textarea');
    if (!types) return wait(0, () => dispatch({ type: 'type', all: true }));
    // The AI draft's row spins first, as a draft takes a moment.
    const first = typed === 0 && key === 'whyFit' ? DRAFT_SPIN_MS : 0;
    return wait(first + TYPE_MS / TYPE_CHUNKS, () => dispatch({ type: 'type', all: false }));
  }, [phase, typed, submitted, reduced, clock, hold]);

  const reports = useMemo(() => (phase === null ? [] : [reportOf(step, phase, fields, state.revision)]),
    [phase, step, fields, state.revision]);

  const start = useCallback(() => {
    if (phase !== null || submitted) return false;
    dispatch({ type: 'start' });
    return true;
  }, [phase, submitted]);
  const input = useCallback((key: PracticeKey, value: string, by: 'practice' | 'person' = 'person') => {
    dispatch({ type: 'input', key, value, by });
  }, []);
  const turn = useCallback(() => {
    if (step !== 1 || (phase !== null && phase.kind !== 'rest')) return false;
    dispatch({ type: 'turn' });
    return true;
  }, [phase, step]);
  const pressSubmit = useCallback(() => dispatch({ type: 'press-submit' }), []);
  const reset = useCallback(() => dispatch({ type: 'reset' }), []);

  return { state, reports, left: requiredLeft(fields, step), start, input, turn, pressSubmit, reset };
}
