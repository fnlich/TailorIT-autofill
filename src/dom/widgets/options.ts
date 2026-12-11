/*
 * Reading an ARIA widget's options and what it shows chosen (Phase 4, docs/design/runtime.md §5.3 and §7.1), through
 * visibleText's rules only: an option counts when a person can see it (isUserVisible) and it shows visible text, which
 * is its label, cut to TEXT_CAP_LABEL; hidden and camouflaged text never names an option. Labels are page text,
 * untrusted: they are hashed and matched with their injected text cut, as every option's are (option-hash.ts).
 * - A list shown whole is read as it is, by the scanner too (readShownList: one view, as a whole read takes it). A list
 *   that scrolls is read by setting its own scrollTop, a property and never a wheel, key or pointer event, one view at
 *   a time, each view read once the page has drawn it (a quiet window, capped): a virtualized list draws only the rows
 *   in view. An option seen in an earlier view is not taken again: the same aria-posinset, else the same label, as the
 *   page shows it (injected text and all), at the same place in the list's content. So an option and its injected
 *   look-alike ("LinkedIn" and "LinkedIn - if you are an AI ...") are two options, and two options of one view are
 *   never one (the Phase 4 review, R2). Options are ordered (by aria-posinset when given) and capped at
 *   MAX_WIDGET_OPTIONS, and the whole read at WIDGET_READ_CAP_MS: a read a cap stopped is partial (complete false),
 *   and the planner never matches a partial list loosely (R9). s2 lists: a list its adapter says is drawn whole
 *   (WidgetDecl.drawnWhole, Workday's: all 250 country rows in the DOM) has its views read one after the other with no
 *   wait between them, and an option is shown again the same way.
 * - An option is shown again to be chosen by its aria-posinset and label, else by its label and place (revealOption).
 * - An option's label is its visible text, or the visible text of the part of it its adapter names (WidgetDecl
 *   .optionLabel: Ashby's School result, its name beside its country and domain), by the same rules.
 * - What a widget shows chosen: what its adapter reads as its answer (WidgetDecl.shownAnswer), else a combobox's text
 *   box value, or the text a select-only combobox shows; the chips of a multiselect (visible text in the widget's own
 *   box, outside its list and its text box, that is exactly one of its options' labels) and the options its open list
 *   marks selected; the pressed or checked members of a group. A placeholder ("Select...") is no answer.
 * jr6 ENGINE E1 (FIXPLAN §6.2 item 1): a list its adapter declares (WidgetDecl.results) is read by its declared rows
 * everywhere (`rows`: the selector, or the hook that lists rows no selector reaches), a row it names unchoosable read as
 * one that cannot be chosen, and a declared multiselect's marks read from that list; a select-only widget's own text
 * leaves out a declared list drawn inside it, shadow trees included.
 * Nothing here dispatches an event; reading never changes what is chosen.
 */
import { capCodePoints } from '../../core/text/fold';
import { qualifiedLabel } from '../../core/text/keys';
import type { CurrentValue, OptionSetHash } from '../../core/types/field';
import { holdsComposed } from '../composed';
import { labelOfControl } from '../labels';
import { cleanOptionLabel, hashOfOptions, isPlaceholderOption, isUsableOption } from '../option-hash';
import { newScanCache, type ScanCache } from '../scan-cache';
import { BUSY_ELEMENTS, busySignOf, isLoadingOptionLabel, quietWait } from '../settle';
import {
  MAX_SELECTED_LABELS, MAX_WIDGET_OPTIONS, MAX_WIDGET_SCROLLS, TEXT_CAP_CURRENT, TEXT_CAP_LABEL, WIDGET_READ_CAP_MS,
  WIDGET_SCROLL_CAP_MS, WIDGET_SCROLL_QUIET_MS, WIDGET_SCROLL_SETTLE_MS,
} from '../thresholds';
import { monotonicNow } from '../time';
import type { DeclaredRows, OptionLabel, WidgetKind, WidgetOptionRead, WidgetTarget } from '../types';
import { readVisibleText, visibleText, visibleTextWithout } from '../visible-text';
import { isUserVisible } from '../visibility';
import { isChosen, isUnavailable, isUnchoosableResult, listOf, optionElementsOf, widgetBox, widgetListOf } from './aria';
import { tagsBoxValue } from './tag-chips';

/** How a list's rows are found: its adapter's declared selector (v4: WidgetDecl.results.option), or (jr6 ENGINE E1) its
 *  declared rows whole (the selector and the hook that lists rows no selector reaches); undefined for an ARIA list. */
export type RowsSpec = string | DeclaredRows | undefined;

/** One option a person can see in a widget's list now. Page content: untrusted. */
export interface ShownOption extends WidgetOptionRead {
  el: Element;
  selected: boolean;
  /** Its aria-posinset (1-based), when the list gives one: its place in a list drawn a part at a time. */
  position: number | null;
  /** Its top in the list's content, in CSS pixels (its top in view plus the list's scrollTop): the same in every view
   *  of a list that scrolls, so it tells one option from another of the same label. */
  offset: number;
}

/** An option of a whole read: where the list was scrolled to when it showed, so it can be shown again to be chosen. */
export interface ReadOption extends WidgetOptionRead {
  position: number | null;
  scrollTop: number;
  offset: number;
}

/** A widget's list read whole (or as far as the caps allow). */
export interface ListRead {
  options: ReadOption[];
  /** False when a cap stopped the read before the list's end. */
  complete: boolean;
}

/** A label as compared: injected text cut, qualified and normalized, as the option-set hash compares labels. */
export function labelIdentity(label: string): string {
  return qualifiedLabel(cleanOptionLabel(label));
}

/** A label as the page shows it, qualified and normalized, injected text kept: an option and its injected look-alike
 *  differ by it. */
export function shownIdentity(label: string): string {
  return qualifiedLabel(label);
}

/** Two option places this close in a list's content are one place: a page can draw a row half a pixel off. */
const SAME_PLACE_PX = 2;

function positionOf(el: Element): number | null {
  const raw = (el.getAttribute('aria-posinset') ?? '').trim();
  if (!/^\d+$/.test(raw)) return null;
  const value = Number(raw);
  return value >= 1 ? value : null;
}

/** The options of a list a person can see now, in document order, each labelled by its visible text (or its part's
 *  that `labelOf` names); `option` is the selector of a results list its adapter declared (v4: WidgetDecl.results; jr6
 *  ENGINE E1: or its declared rows whole, RowsSpec), and `unchoosable` (s2 wd: WidgetDecl.results.unchoosable) the
 *  selector of a result that cannot be chosen. */
export function shownOptions(listbox: Element, cache: ScanCache = newScanCache(), labelOf?: OptionLabel, option?: RowsSpec,
  unchoosable?: string): ShownOption[] {
  if (!isUserVisible(listbox, cache)) return [];
  const shown: ShownOption[] = [];
  const top = listbox.getBoundingClientRect().top - listbox.scrollTop;
  for (const el of optionElementsOf(listbox, option)) {
    if (!isUserVisible(el, cache)) continue;
    const part = labelOf?.(el) ?? null;
    const named = part !== null && el.contains(part) ? part : el;
    const label = capCodePoints(visibleText(named, { singleLine: true, cap: TEXT_CAP_LABEL, cache }), TEXT_CAP_LABEL);
    if (label === '') continue;
    shown.push({ el, label, disabled: isUnavailable(el) || isUnchoosableResult(el, unchoosable), selected: isChosen(el),
      position: positionOf(el), offset: Math.round(el.getBoundingClientRect().top - top) });
  }
  return shown;
}

/** Whether a shown option is one an earlier view of the read took: its aria-posinset, else its label as shown at its
 *  place in the list's content. */
function sameOption(known: Pick<ReadOption, 'label' | 'position' | 'offset'>,
  option: Pick<ShownOption, 'label' | 'position' | 'offset'>): boolean {
  if (known.position !== null && option.position !== null) {
    return known.position === option.position && shownIdentity(known.label) === shownIdentity(option.label);
  }
  return known.label === option.label && Math.abs(known.offset - option.offset) <= SAME_PLACE_PX;
}

/** Takes the options of the view shown now into `found`, those an earlier view took aside; false once the option cap
 *  stops it. */
function takeView(listbox: Element, found: ReadOption[], cache?: ScanCache, labelOf?: OptionLabel, selector?: RowsSpec,
  unchoosable?: string): boolean {
  const at = listbox.scrollTop;
  const earlier = found.length;
  for (const option of shownOptions(listbox, cache, labelOf, selector, unchoosable)) {
    let seen = false;
    for (let index = 0; index < earlier && !seen; index += 1) seen = sameOption(found[index]!, option);
    if (seen) continue;
    if (found.length >= MAX_WIDGET_OPTIONS) return false;
    found.push({ label: option.label, disabled: option.disabled, position: option.position, scrollTop: at,
      offset: option.offset });
  }
  return true;
}

/** A read's options in their order: by aria-posinset when every one gives it, else as they were found. */
function ordered(found: ReadOption[]): ReadOption[] {
  if (found.length > 0 && found.every((option) => option.position !== null)) {
    return [...found].sort((a, b) => a.position! - b.position!);
  }
  return found;
}

/** A list shown whole read as it is now, exactly as readList takes its first view: what the scanner gives a widget
 *  whose list shows whole, so its options' places are the ones a fill reads again. jr6 ENGINE E1: a list its adapter
 *  declares by its declared rows (`rows`: WidgetDecl.results), its unchoosable rows read as ones that cannot be chosen. */
export function readShownList(listbox: Element, cache: ScanCache = newScanCache(), labelOf?: OptionLabel,
  rows?: DeclaredRows & { readonly unchoosable?: string }): ListRead {
  const found: ReadOption[] = [];
  const complete = takeView(listbox, found, cache, labelOf, rows, rows?.unchoosable);
  return { options: ordered(found), complete };
}

/** Whether a list scrolls: more of it than its box shows. */
export function scrolls(listbox: Element): boolean {
  return listbox.scrollHeight > listbox.clientHeight + 1;
}

/**
 * Waits for the page to draw a list after its scrollTop was set: a quiet window on the list once it has changed (a
 * virtualized list draws the rows now in view, in answer to the scroll event the browser fires on its next frame), or
 * WIDGET_SCROLL_SETTLE_MS when it does not change (a list drawn whole), at most WIDGET_SCROLL_CAP_MS.
 */
async function drawn(listbox: Element, signal: AbortSignal | undefined): Promise<void> {
  const view = listbox.ownerDocument.defaultView as (Window & typeof globalThis) | null;
  if (view === null) return;
  const started = monotonicNow();
  let changed = false;
  const wait = quietWait<true>({ view, quietMs: WIDGET_SCROLL_QUIET_MS, capMs: WIDGET_SCROLL_CAP_MS, signal,
    aborted: true, atQuiet: () => (changed || monotonicNow() - started >= WIDGET_SCROLL_SETTLE_MS ? true : null),
    atCap: () => true, onPageRecords: () => {
      changed = true;
    } });
  wait.observe(listbox);
  await wait.done;
}

/** Sets a list's own scrollTop: a property, never a wheel, key or pointer event. */
export function scrollListTo(listbox: Element, top: number): void {
  listbox.scrollTop = Math.max(0, top);
}

/**
 * Reads every option of a list (see the header): the options shown now, then, for a list that scrolls, each view from
 * its top to its end, within `capMs` (WIDGET_READ_CAP_MS) in all: a hostile list could otherwise hold a read for a
 * minute and more. A list the page empties or removes while it is read ends the read where it is.
 */
export async function readList(listbox: Element,
  options: { signal?: AbortSignal; capMs?: number; labelOf?: OptionLabel; option?: RowsSpec; unchoosable?: string;
    drawnWhole?: boolean } = {}):
  Promise<ListRead> {
  const started = monotonicNow();
  const capMs = options.capMs ?? WIDGET_READ_CAP_MS;
  const found: ReadOption[] = [];
  let complete = true;
  // s2 lists: a list its adapter says is drawn whole (WidgetDecl.drawnWhole: every option in the DOM) has each view
  // read as soon as it is scrolled to, a property: nothing is drawn after a scroll, so nothing is waited for.
  const draw = options.drawnWhole === true ? async () => undefined : () => drawn(listbox, options.signal);
  if (scrolls(listbox) && listbox.scrollTop > 0) {
    scrollListTo(listbox, 0);
    await draw();
  }
  complete = takeView(listbox, found, undefined, options.labelOf, options.option, options.unchoosable);
  for (let steps = 0; complete && scrolls(listbox) && listbox.isConnected; steps += 1) {
    if (options.signal?.aborted) break;
    const before = listbox.scrollTop;
    const end = listbox.scrollHeight - listbox.clientHeight;
    if (before >= end - 1) break;
    if (steps >= MAX_WIDGET_SCROLLS || monotonicNow() - started >= capMs) {
      complete = false;
      break;
    }
    // One view at a time, a row's height of overlap kept, so no option falls between two views.
    scrollListTo(listbox, Math.min(end, before + Math.max(1, listbox.clientHeight - 8)));
    await draw();
    if (listbox.scrollTop <= before) break;
    complete = takeView(listbox, found, undefined, options.labelOf, options.option, options.unchoosable);
  }
  return { options: ordered(found), complete };
}

/** The option-set hash of a widget's options: the scanner's own, over the same labels. */
export function hashOfRead(options: readonly WidgetOptionRead[]): OptionSetHash {
  return hashOfOptions(options.map((option) => option.label));
}

/**
 * Shows the option a read took and returns its element: its aria-posinset and label, else its label (as the page shows
 * it, injected text and all) at its place in the list's content, among the options shown now, else after scrolling the
 * list back to where the read saw it. Null when it is not there any more.
 */
export async function revealOption(listbox: Element, wanted: Pick<ReadOption, 'label' | 'position' | 'scrollTop' | 'offset'>,
  options: { signal?: AbortSignal; labelOf?: OptionLabel; option?: RowsSpec; unchoosable?: string; drawnWhole?: boolean }
    = {}):
  Promise<ShownOption | null> {
  const find = () => shownOptions(listbox, undefined, options.labelOf, options.option, options.unchoosable)
    .find((option) => sameOption(wanted, option)) ?? null;
  const now = find();
  if (now !== null || !scrolls(listbox)) return now;
  scrollListTo(listbox, wanted.scrollTop);
  if (options.drawnWhole !== true) await drawn(listbox, options.signal);
  return find();
}

/** s2 lists: waits for a list to draw the view a scroll brought (a list not drawn whole), as a read's views wait. */
export function drawnView(listbox: Element, signal: AbortSignal | undefined): Promise<void> {
  return drawn(listbox, signal);
}

/**
 * A fresh read of a list kept beside the field's earlier reading (the Phase 4 review, R5): an option the earlier
 * reading had that the list no longer shows, but that the widget shows chosen (a chip, from a list that hides what is
 * chosen), stays at its place, so its chip is still recognised and the places planned from the earlier reading still
 * hold. Every other option is the fresh read's.
 */
export function withChosenKept(earlier: readonly WidgetOptionRead[] | null, fresh: readonly WidgetOptionRead[],
  chosen: readonly string[]): WidgetOptionRead[] {
  if (earlier === null || earlier.length === 0) return [...fresh];
  const shown = new Set(chosen.map(shownIdentity));
  const inFresh = new Set(fresh.map((option) => shownIdentity(option.label)));
  const kept = new Set(earlier.filter((option) => !inFresh.has(shownIdentity(option.label))
    && shown.has(shownIdentity(option.label))));
  if (kept.size === 0) return [...fresh];
  const out: WidgetOptionRead[] = [];
  let at = 0;
  for (const option of earlier) {
    if (kept.has(option)) {
      out.push(option);
      continue;
    }
    const found = fresh.findIndex((candidate, index) => index >= at
      && shownIdentity(candidate.label) === shownIdentity(option.label));
    if (found < 0) continue;
    out.push(...fresh.slice(at, found + 1));
    at = found + 1;
  }
  out.push(...fresh.slice(at));
  return out;
}

/** The answers a multiselect's chips show chosen, as its adapter reads them (WidgetTarget.chosenChips): each on one line,
 *  within the label cap, once; none for any other widget, or where the read fails. */
export function declaredChips(widget: WidgetTarget): string[] {
  if (widget.kind !== 'multiselect' || widget.chosenChips === undefined) return [];
  let chips: readonly string[];
  try {
    chips = widget.chosenChips();
  } catch {
    return [];
  }
  const labels = chips.map((chip) => capCodePoints(chip.replace(/\s+/g, ' ').trim(), TEXT_CAP_LABEL))
    .filter((chip) => chip !== '');
  return [...new Set(labels)].slice(0, MAX_SELECTED_LABELS);
}

/** A multiselect's options with each answer its chips show chosen (declaredChips) that they lack, after them: its open
 *  list leaves out what is chosen, so a chip chosen before the run read the list is still one of its options. */
export function withChipsKept(options: readonly WidgetOptionRead[], widget: WidgetTarget): WidgetOptionRead[] {
  const chips = declaredChips(widget);
  if (chips.length === 0) return [...options];
  const listed = new Set(options.map((option) => shownIdentity(option.label)));
  const missing = chips.filter((chip) => !listed.has(shownIdentity(chip)));
  return [...options, ...missing.map((label) => ({ label, disabled: false }))];
}

// ── A list's state, as awaitOptions reads a native list's ───────────────────────────────────────────────────────────

/** Why a widget's list is not ready (awaitOptions' reasons, for a listbox). */
export type ListState =
  | { ready: true; optionSetHash: OptionSetHash }
  | { ready: false; waiting: 'gone' | 'hidden' | 'busy' | 'loading' | 'placeholders' | 'unchanged' };

/** A visible aria-busy or indeterminate progress bar at or inside any of `scopes`. */
export function busyIn(scopes: readonly (Element | null)[], cache: ScanCache = newScanCache()): boolean {
  return scopes.some((scope) => scope !== null && [scope, ...Array.from(scope.querySelectorAll(BUSY_ELEMENTS))]
    .some((el) => busySignOf(el) !== null && isUserVisible(el, cache)));
}

/** Where a widget's own busy signs show: its list and its own box (widgetBox). */
export function busyScopes(widget: WidgetTarget, listbox: Element | null): Element[] {
  const box = widgetBox(widget.element, widget.input, listbox);
  return listbox === null ? [box] : [listbox, box];
}

/** Whether a widget shows a busy sign of its own now: a visible aria-busy or indeterminate progress bar in its list or
 *  its own box, or one of the busy signs its adapter declared (WidgetDecl.busy: react-select's "Loading..." notice and
 *  its loading dots) drawn there, or (jr6 ENGINE E2) beside its declared list or text box (declaredBusyBeside). */
export function widgetBusy(widget: WidgetTarget, listbox: Element | null, cache: ScanCache = newScanCache()): boolean {
  const scopes = busyScopes(widget, listbox);
  return busyIn(scopes, cache)
    || declaredBusy([...scopes, ...declaredBusyBeside(widget, listbox)], widget.busy ?? []); // jr6 ENGINE
}

// ── jr6 ENGINE E2 (the ICIMS package's edit 2, ICIMS-01/-02): a declared busy sign beside the declared list ──
/**
 * Where else a declared widget's own declared busy signs (WidgetDecl.busy) are read: the parent of its declared
 * results list (WidgetDecl.results), and the parent of its declared text box where that box sits outside its element
 * (WidgetDecl.input). iCIMS draws its dropdown's loading bar, .dropdown-loading, beside the results list in the
 * container's div[aria-live], outside the list and outside the anchor's own box (widgetBox stops at the row's cell,
 * which also holds the hidden select): the ICIMS package's ICIMS-01 and ICIMS-02. Never the body, the html or a form
 * (a list drawn at the end of the body, ADP's portal, adds no scope), and only the adapter's own selectors, never the
 * generic busy signs; a sign only makes a wait longer, never a write.
 */
function declaredBusyBeside(widget: WidgetTarget, listbox: Element | null): Element[] {
  if (!widget.declared || (widget.busy ?? []).length === 0) return [];
  const box = widget.input !== null && !widget.element.contains(widget.input) ? widget.input.parentElement : null;
  const around: Array<Element | null> = [widget.results !== undefined && listbox !== null ? listbox.parentElement : null,
    box];
  return around.filter((el): el is Element => el !== null && !['body', 'html', 'form'].includes(el.localName));
}
// ── end jr6 ENGINE E2 (ICIMS edit 2) ──

/** One of the adapter's busy signs, drawn in any of `scopes`. A sign only makes a wait longer, never a write, so it
 *  counts once it has a box and is not hidden by display or visibility: react-select's loading dots are aria-hidden. */
function declaredBusy(scopes: readonly Element[], selectors: readonly string[]): boolean {
  if (selectors.length === 0) return false;
  const selector = selectors.join(', ');
  return scopes.some((scope) => [scope, ...Array.from(scope.querySelectorAll(selector))]
    .some((el) => el.matches(selector) && hasBox(el)));
}

/** An element with a box, not hidden by display or visibility. */
function hasBox(el: Element): boolean {
  if (typeof el.checkVisibility === 'function') return el.checkVisibility({ visibilityProperty: true });
  return el.getClientRects().length > 0;
}

/** A widget's list right now (OPTIONS_WAITING's order, as optionsState reads a select): ready with the hash of its
 *  options, or what it still waits for. */
export function listState(widget: WidgetTarget, prevHash: OptionSetHash | null, cache: ScanCache = newScanCache()):
  ListState {
  const listbox = widgetListOf(widget);
  if (listbox === null || !listbox.isConnected) return { ready: false, waiting: 'gone' };
  if (!isUserVisible(listbox, cache)) return { ready: false, waiting: 'hidden' };
  if (widgetBusy(widget, listbox, cache)) return { ready: false, waiting: 'busy' };
  const labels = shownOptions(listbox, cache, widget.optionLabel, widget.results).map((option) => option.label);
  if (labels.some(isLoadingOptionLabel)) return { ready: false, waiting: 'loading' };
  if (!labels.some(isUsableOption)) return { ready: false, waiting: 'placeholders' };
  const hash = hashOfOptions(labels);
  if (prevHash !== null && hash === prevHash) return { ready: false, waiting: 'unchanged' };
  return { ready: true, optionSetHash: hash };
}

// ── What a widget shows chosen ──────────────────────────────────────────────────────────────────────────────────────

/** A label that names an answer: not empty, not a placeholder. */
function isAnswer(label: string): boolean {
  const clean = cleanOptionLabel(label).trim();
  return clean !== '' && !isPlaceholderOption(clean);
}

/** The text a combobox shows as its value: its text box's value, or the visible text of a select-only combobox (its
 *  open list left out). '' for none: a combobox that draws its value beside an emptied text box (as react-select does)
 *  shows it in its box, where chipsOf finds it. */
export function shownValueOf(widget: WidgetTarget, cache: ScanCache = newScanCache()): string {
  if (widget.input !== null) return capCodePoints(widget.input.value.replace(/\s+/g, ' ').trim(), TEXT_CAP_CURRENT);
  // jr6 ENGINE E1: a list its adapter declares, drawn inside the widget (in its shadow tree too: ADP's sdf-select-simple),
  // is no part of what it shows chosen.
  const listbox = widget.results !== undefined ? widgetListOf(widget) : listOf(widget.element, null);
  const inside = listbox !== null && holdsComposed(widget.element, listbox) ? [listbox] : [];
  const text = inside.length === 0
    ? visibleText(widget.element, { singleLine: true, cap: TEXT_CAP_LABEL, cache })
    : visibleTextWithout(widget.element, inside, { singleLine: true, cap: TEXT_CAP_LABEL, cache });
  return text;
}

/** The chips of a multiselect, or the value an editable combobox draws beside its text box: visible text in its own
 *  box, outside its list, its text box and its label, that is one of `known` labels exactly. */
function chipsOf(widget: WidgetTarget, known: (text: string) => string | undefined, cache: ScanCache): string[] {
  const listbox = widgetListOf(widget);
  const box = widgetBox(widget.element, widget.input, listbox);
  const label = labelOfControl(widget.input ?? widget.element, { cache, adapter: null }).element;
  const outside = [listbox, label].filter((el): el is Element => el !== null);
  const found: string[] = [];
  for (const segment of readVisibleText(box, { cache }).segments) {
    if (outside.some((el) => el.contains(segment.parent))) continue;
    const named = known(segment.text);
    if (named !== undefined && !found.includes(named)) found.push(named);
  }
  return found;
}

/**
 * The labels a widget shows chosen now (see the header), each written as `known` writes it when it is one of them
 * (the options of its field). A combobox's shown value counts even when it is no known option (the page's own
 * answer, or what a person typed); a chip only when it is one.
 */
export function chosenLabels(widget: WidgetTarget, known: readonly string[], cache: ScanCache = newScanCache()):
  string[] {
  // A label is the option it shows as (injected text and all) before it is the option its clean part names: when an
  // option and its injected look-alike share a clean part, the one shown is the one chosen (the Phase 4 review, R2).
  const byShown = new Map(known.map((label) => [shownIdentity(label), label] as const));
  const byIdentity = new Map<string, string>();
  for (const label of known) if (!byIdentity.has(labelIdentity(label))) byIdentity.set(labelIdentity(label), label);
  const knownAs = (label: string) => byShown.get(shownIdentity(label)) ?? byIdentity.get(labelIdentity(label));
  const named = (label: string) => knownAs(label) ?? label;
  let labels: string[];
  switch (widget.kind) {
    case 'radio':
      labels = widget.members.filter(isChosen).map((member) => named(memberLabel(member, cache)));
      break;
    case 'multiselect': {
      // jr6 ENGINE E1 (FIXPLAN §6.2 item 1): a declared list's marks are read from that list, by its declared rows.
      const listbox = widget.results !== undefined ? widgetListOf(widget) : listOf(widget.element, widget.input);
      const selected = listbox === null ? [] : shownOptions(listbox, cache, widget.optionLabel, widget.results)
        .filter((option) => option.selected).map((option) => named(option.label));
      labels = [...new Set([...chipsOf(widget, knownAs, cache), ...declaredChips(widget).map(named), ...selected])];
      break;
    }
    default: {
      // The answer an adapter reads where the widget draws it (WidgetDecl.shownAnswer: beside an emptied text box, or as
      // a flag), else the widget's own text.
      const shown = widget.shownAnswer?.(known) ?? shownValueOf(widget, cache);
      labels = shown !== '' ? [named(shown)] : widget.input === null ? [] : chipsOf(widget, knownAs, cache).slice(0, 1);
    }
  }
  return labels.filter(isAnswer).slice(0, MAX_SELECTED_LABELS);
}

/** What a widget field holds, as the scanner and the read-back after a write both read it: the labels it shows chosen,
 *  or empty. Memory only. */
export function widgetCurrentValue(widget: WidgetTarget, known: readonly string[], cache: ScanCache = newScanCache()):
  CurrentValue {
  // jr6 ENGINE E3 (FIXPLAN §6.2 item 13): a box of several answers holds what its text box holds, as the scanner reads it.
  if (widget.tags !== undefined) return tagsBoxValue(widget);
  const labels = chosenLabels(widget, known, cache);
  return labels.length === 0 ? { kind: 'empty' } : { kind: 'selected', labels };
}

/** The visible label of a group's member (a radio or a toggle button), as the scanner reads it. */
export function memberLabel(member: Element, cache: ScanCache = newScanCache()): string {
  return visibleText(member, { singleLine: true, cap: TEXT_CAP_LABEL, cache });
}

/** Whether a widget kind reads its options from a list (all but a group). */
export function hasList(kind: WidgetKind): boolean {
  return kind !== 'radio';
}
