/*
 * s2 wd (snapshot round 2, the coordinator's decision 3): a date its page draws as separate parts, each a control a
 * person cannot see behind the digits it displays, as its adapter declares it (Adapter.dateFor: Workday's date input,
 * fixtures/workday/s2-exelixis-my-experience.html: per part an aria-hidden div[data-automation-id=dateSection<Part>-
 * display] showing "MM", "DD" or "YYYY" over a 1 px, scale(0.01) input[role=spinbutton]). The scanner makes one field of
 * kind 'date' of it (dom/scan.ts), its control the element around the parts; this module reads and writes it:
 * - what it holds (datePartsValue): the digits each part shows, read from its display, else its aria-valuenow (a part
 *   drawn with no display, its own value); a placeholder ("MM") is nothing. Every part showing digits is the ISO date of
 *   its parts ("2025-04" for month and year), none is empty, anything else the words it shows ("04/YYYY");
 * - the layout (formatOfParts): a year alone is 'year', month and year 'month-year', month, day and year 'date';
 * - the write (fillDateParts): each part's own digits ("04", "2025"), never a part the date lacks: a day is never made up,
 *   so a month and year go into no month/day/year input (format-unsupported). First the value setter, input and change
 *   on every part, and no focusout or blur between them: the page's answer is awaited (one quiet window, capped: never a
 *   fixed sleep), and only once the parts show what was taken is the date left, focusout and blur on each part in turn
 *   (leaveDate). The fix of 2026-11-08 (snapshot5, [pureinsurance.wd5.myworkdayjobs.com] Senior Security Analyst – Cloud
 *   Security.mht, My Experience after a fill): a blur after the month alone, before the year was written and drawn, had
 *   Workday validate the date then, and every date written so showed "Error: Invalid Date: 09/" under it and in the
 *   step's "Errors Found" though both parts then held their digits (its field alert, [data-automation-id=inputAlert],
 *   stays until the date is left again). A part the page did not take gets its own value back and, where its adapter
 *   declares the digits (`keys: 'digits'`), one untrusted keydown and keyup per digit, as a person's typing would send
 *   (events.ts DIGIT_KEYS, to that part only, through assertKeyTarget), the date left again once they show, and read back
 *   again. A date nothing was taken in is never left (the page would validate what it held: a required one, empty).
 *   A date that already holds the planned value but shows its page's alert (DatePartsTarget.alert: one left before it
 *   was whole, by this filler before the fix) is left once more, so the page validates it whole again.
 *   The calendar is never used. Read back as planned: verified; some part shows another value: written, not verified;
 *   nothing taken: each part gets its own value back, and the person writes it (needs-your-click).
 * jr6 ENGINE E3 (FIXPLAN §6.2 item 15, WD-23; Jobright 1.25.2's MyWorkDay date fill: per part focus, value, input and
 * change, then the parts left, then Workday's field alert read): each part gets focus and focusin (untrusted, the page's
 * focus never moved: events.ts fireFocus) right before each write of it, its setter's and its digits' alike. Once the
 * date was left, its page's alert (DatePartsTarget.alert) is read: where it shows though every part shows its digits,
 * the date is written again once with the declared digits, into every part (each given its own value back first, as a
 * part the setter did not reach is), and left again; a date whose alert still shows then is written, not verified
 * (value-rejected-by-site), and so is one whose adapter declares no digits. A date that held the planned value and was
 * left once more for its alert is retried the same way where the alert stays.
 * Values stay in memory: nothing here logs or sends one.
 */
import type { CurrentValue } from '../../core/types/field';
import { quietWait } from '../settle';
import { capFor, WIDGET_CAP_MS, WIDGET_QUIET_MS } from '../thresholds';
import type { DatePart, DatePartsTarget, FieldTarget, FillOutcome } from '../types';
import { fireChange, fireFocus, fireInput, fireKey, fireLeave, setValue, windowOf, type DigitKey } from './events';
import { assertKeyTarget, type NotSubmitContext } from './not-submit';
import { done, mismatch, refused } from './outcome';

/** The digits of a part as text: two for a month or a day, four for a year. */
const WIDTH: Record<DatePart['part'], number> = { month: 2, day: 2, year: 4 };

/** The number a part shows now: its display's digits, else its aria-valuenow (else, drawn with no display, its own
 *  value's digits); null while it shows a placeholder or nothing. */
export function partShown(part: DatePart): number | null {
  if (part.display !== null) {
    const text = (part.display.textContent ?? '').trim();
    if (/^\d{1,4}$/.test(text)) return Number(text);
  }
  const now = (part.input.getAttribute('aria-valuenow') ?? '').trim();
  if (/^\d{1,4}$/.test(now)) return Number(now);
  if (part.display === null && /^\d{1,4}$/.test(part.input.value.trim())) return Number(part.input.value.trim());
  return null;
}

const pad = (value: number, width: number) => String(value).padStart(width, '0');

/** The layout a date's parts take (see the header); undefined for parts no layout names. */
export function formatOfParts(parts: readonly Pick<DatePart, 'part'>[]): 'year' | 'month-year' | 'date' | undefined {
  const names = parts.map((part) => part.part).sort().join(',');
  if (names === 'year') return 'year';
  if (names === 'month,year') return 'month-year';
  if (names === 'day,month,year') return 'date';
  return undefined;
}

/** What a date drawn in parts holds now (see the header), as the scanner and the read-back read it. */
export function datePartsValue(target: DatePartsTarget): CurrentValue {
  const shown = target.parts.map(partShown);
  if (shown.every((value) => value === null)) return { kind: 'empty' };
  const at = (name: DatePart['part']) => {
    const index = target.parts.findIndex((part) => part.part === name);
    return index < 0 ? undefined : shown[index];
  };
  const [year, month, day] = [at('year'), at('month'), at('day')];
  if (shown.every((value) => value !== null) && typeof year === 'number' && formatOfParts(target.parts) !== undefined) {
    return { kind: 'text', text: [pad(year, 4), ...(typeof month === 'number' ? [pad(month, 2)] : []),
      ...(typeof day === 'number' ? [pad(day, 2)] : [])].join('-') };
  }
  const words = target.parts.map((part, index) => {
    const value = shown[index];
    return typeof value === 'number' ? pad(value, WIDTH[part.part]) : (part.display?.textContent ?? '').trim();
  });
  return { kind: 'text', text: words.join('/') };
}

/** The value each part takes for an ISO date (YYYY, YYYY-MM or YYYY-MM-DD), in the parts' order; null when a part the
 *  page draws is one the date lacks (a day is never made up). */
export function partValuesFor(parts: readonly Pick<DatePart, 'part'>[], iso: string): number[] | null {
  const match = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(iso.trim());
  if (match === null || parts.length === 0) return null;
  const values: Record<DatePart['part'], number | undefined> = { year: Number(match[1]),
    month: match[2] === undefined ? undefined : Number(match[2]), day: match[3] === undefined ? undefined : Number(match[3]) };
  const out: number[] = [];
  for (const part of parts) {
    const value = values[part.part];
    if (value === undefined) return null;
    out.push(value);
  }
  return out;
}

/** Whether a date drawn in parts shows `iso` now: every part shows its own value of it. */
export function holdsDateParts(target: DatePartsTarget, iso: string): boolean {
  const wanted = partValuesFor(target.parts, iso);
  return wanted !== null && target.parts.every((part, index) => partShown(part) === wanted[index]);
}

/** What a write into a date drawn in parts needs: the adapter and the form root (assertKeyTarget, and where the page's
 *  answer is watched), and the run's signal. */
export interface DatePartsContext extends NotSubmitContext {
  root: Element;
  signal?: AbortSignal;
}

/** The value setter's write of one part, with input and change: never focusout or blur, which leave the date (the fix of
 *  2026-11-08, see the header; leaveDate). */
function writePart(input: HTMLInputElement, text: string): void {
  setValue(input, text);
  fireInput(input, 'text');
  fireChange(input);
}

/** The alert the page shows for a date now (DatePartsTarget.alert), or null; a hook that fails shows none. */
function alertOf(target: DatePartsTarget): Element | null {
  try {
    return target.alert?.() ?? null;
  } catch {
    return null;
  }
}

/** Leaves the date once its parts show what was taken: focusout and blur on each part in turn (the page validates the
 *  whole date then, every part drawn), and its answer awaited. False when the run's signal ended the wait. */
async function leaveDate(parts: readonly DatePart[], ctx: DatePartsContext): Promise<boolean> {
  for (const part of parts) fireLeave(part.input);
  return answered(ctx);
}

/** The page's answer to what was just sent: one quiet window on the form root, at most WIDGET_CAP_MS (React draws a
 *  part's digits after the event that set them; 2026-12-09, D2: longer while the document is hidden, capFor). False
 *  when the run's signal ended the wait. */
async function answered(ctx: DatePartsContext): Promise<boolean> {
  const wait = quietWait<boolean>({ view: windowOf(ctx.root), quietMs: WIDGET_QUIET_MS,
    capMs: capFor(WIDGET_CAP_MS, ctx.root.ownerDocument), signal: ctx.signal, aborted: false, atQuiet: () => true,
    atCap: () => true });
  wait.observe(ctx.root);
  return wait.done;
}

/** Writes an ISO date into a date drawn in parts and reads it back (see the header). */
export async function fillDateParts(target: FieldTarget, iso: string, ctx: DatePartsContext): Promise<FillOutcome> {
  const dated = target.dateParts;
  if (dated === undefined) return refused('internal-error');
  const { parts } = dated;
  if (parts.some((part) => !part.input.isConnected)) return refused('element-not-found');
  if (parts.some((part) => part.input.disabled || part.input.readOnly)) return refused('disabled-or-readonly');
  const wanted = partValuesFor(parts, iso);
  if (wanted === null) return refused('format-unsupported');
  const shownBefore = parts.map(partShown);
  const valuesBefore = parts.map((part) => part.input.value);
  const texts = wanted.map((value, index) => pad(value, WIDTH[parts[index]!.part]));
  if (parts.every((_, index) => shownBefore[index] === wanted[index])) {
    // The fix of 2026-11-08: a date that holds the planned value but shows its page's alert (left before it was whole,
    // as this filler did before: snapshot5) is left once more, so the page validates it whole.
    if (alertOf(dated) === null) return done(false, 'already-correct');
    await leaveDate(parts, ctx);
    // jr6 ENGINE E3 (FIXPLAN §6.2 item 15, WD-23): an alert that stays has the date written again once with its digits
    // (where its adapter declares them), and left again.
    if (alertOf(dated) === null || !dated.digits) return done(false, 'already-correct');
    if (await typeDigits(parts, parts.map((_, index) => index), texts, valuesBefore, ctx)) await leaveDate(parts, ctx);
    const whole = parts.every((part, index) => partShown(part) === wanted[index]);
    if (whole && alertOf(dated) === null) return done(true, 'ok');
    return mismatch(whole ? 'value-rejected-by-site' : 'verify-mismatch');
  }
  const pending = () => parts.flatMap((part, index) => (partShown(part) === wanted[index] ? [] : [index]));

  // Whether the page took something since the write began: a part shows another value than before it.
  const taken = () => parts.some((part, index) => partShown(part) !== shownBefore[index]);
  // The value setter first, each part the date does not show yet, every part before the date is left. jr6 ENGINE E3
  // (FIXPLAN §6.2 item 15, WD-23): each part focused before its write (focus and focusin, untrusted).
  for (const index of pending()) {
    fireFocus(parts[index]!.input);
    writePart(parts[index]!.input, texts[index]!);
  }
  const outcome = (): FillOutcome => {
    const left = pending();
    // jr6 ENGINE E3 (WD-23): every part shows its digits, but the page shows the date's alert: it did not take it.
    if (left.length === 0) return alertOf(dated) === null ? done(true, 'ok') : mismatch('value-rejected-by-site');
    // A part the page did not take gets its own value back: what it shows and what it holds agree again. v5 review
    // (T1): only while it still holds what this filler wrote; a value typed meanwhile (the person's) is never erased.
    for (const index of left) {
      const input = parts[index]!.input;
      if (partShown(parts[index]!) === shownBefore[index] && input.value !== valuesBefore[index]
        && input.value === texts[index]) {
        writePart(input, valuesBefore[index]!);
      }
    }
    const changed = parts.some((part, index) => partShown(part) !== shownBefore[index]);
    return changed ? mismatch('verify-mismatch') : refused('needs-your-click');
  };
  if (!await answered(ctx)) return outcome();
  // The parts are drawn: the date is left once, now, where the page took something (a date it took nothing in is not
  // validated by us).
  if (taken() && !await leaveDate(parts, ctx)) return outcome();
  // jr6 ENGINE E3 (FIXPLAN §6.2 item 15, WD-23): left whole, the date's alert read: where it shows, every part is
  // written again once with its digits.
  const rejected = pending().length === 0 && taken() && alertOf(dated) !== null;
  if ((pending().length === 0 && !rejected) || !dated.digits) return outcome();
  const again = rejected ? parts.map((_, index) => index) : pending();
  if (await typeDigits(parts, again, texts, valuesBefore, ctx) && taken()) await leaveDate(parts, ctx);
  return outcome();
}

/** The digits its adapter declares, typed into each part of `indices` (the parts the setter's write did not reach, or,
 *  jr6 ENGINE E3, every part of a date its page showed its alert for), each focused first (jr6 ENGINE E3, WD-23) and
 *  given its own value back, so the page's state and the part agree before the keys; then the page's answer awaited.
 *  False when the run's signal ended that wait. */
async function typeDigits(parts: readonly DatePart[], indices: readonly number[], texts: readonly string[],
  valuesBefore: readonly string[], ctx: DatePartsContext): Promise<boolean> {
  for (const index of indices) {
    const input = parts[index]!.input;
    if (!assertKeyTarget(input, ctx).ok) continue;
    // v5 review (T1): a part holding neither its own value nor what this filler wrote was typed into meanwhile: the
    // person's, never given back nor typed over.
    if (input.value !== valuesBefore[index] && input.value !== texts[index]) continue;
    fireFocus(input);
    if (input.value !== valuesBefore[index]) writePart(input, valuesBefore[index]!);
    for (const digit of texts[index]!) fireKey(input, digit as DigitKey);
  }
  return answered(ctx);
}
