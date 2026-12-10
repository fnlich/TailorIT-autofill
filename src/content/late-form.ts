/*
 * A form root its page draws late (docs/ARCHITECTURE.md "How it works at run time"): Ashby's application form is drawn
 * by the page's own React 4.8 to 6.8 s after the page loads (the capture of 2026-11-01), long after the content script
 * started at document_idle, and again after the overview's Application tab changes the address. An adapter that says
 * so (quirks.formLateMs) has the content runtime look for its form root again as the page changes: each burst of
 * mutations in the document is answered by one look, LATE_FORM_LOOK_MS after its first record, until the look finds
 * one, the adapter's own wait is over (held at LATE_FORM_CAP_MS), or the runtime's signal aborts. No adapter of the
 * address saying so, nothing is watched: a page without a form shows no launcher, as before. A look reads the page
 * (the adapters' detect), never writes it.
 * While that wait runs, only the adapters that say their page draws its form late may claim the page (lateAdapters):
 * the generic adapter, which takes any page with a visible control, never takes one before its own adapter's form is
 * drawn; once the wait is over without it, every adapter may. The same watch waits for a posting page's own text
 * (Adapter.postingText: Ashby's overview, drawn as late), which is then read for the policy notice.
 * v3 Phase 8 (the review's B5): a company's own page, where the worker injected the content script, is watched for its
 * form for the document's life instead (watchForSiteForm), and cheaply: a batch of mutations counts only when it adds a
 * form, a control or JSON-LD (dom/page-signals.ts addsFormParts, by tag and attribute alone), and each look waits for
 * the browser's next frame and for its gap, SITE_LOOK_GAP_MS doubling up to SITE_LOOK_MAX_GAP_MS. 2026-12-09 (D2; the
 * owner: "every element filled and the application completed end to end with no human, in every case, including
 * background tabs and unfocused windows"): a hidden tab draws no frame, so there a look waits for a short timer instead
 * (dom/time.ts frameOrTimer): a form a company page or an ADP, BambooHR, JobDiva or UKG Ready page (formInPlace) draws
 * after it loaded in a queued or agent's tab is found without the tab being shown.
 * jr6 apply F2 item 5 (APPLYPLAN D5; C3, apply-c-new-1): a page may draw its form hidden and show it later by an
 * attribute alone (a dialog's `open`, a class, a style, `hidden`: Workable's job site opens its form's dialog so), so
 * both watches also hear those attributes (SHOWN_ATTRIBUTES); an attribute change counts only on an element that is,
 * or holds, a control (attributesShow, a selector match: cheap), the company-page watch's its form's parts alone.
 * jr6 ifix B3 (the integration review's behaviour lens): never on the page's html or body, and a wrapper that holds a
 * part (not a part or a dialog itself) only as it turns from drawn hidden to drawn, so a scroll class, a carousel or a
 * sticky header holding a search box no longer costs a full look every 12 s for the page's life.
 */
import type { Adapter } from '../adapters/types';
import { addsFormParts } from '../dom/page-signals';
import { MIN_BOX_PX } from '../dom/thresholds';
import { frameOrTimer, monotonicNow, startDeadline, type Cancel } from '../dom/time';

/** One look at the page this long after the first mutation of a burst: the page has drawn more of its form by then. */
export const LATE_FORM_LOOK_MS = 100;
/** An adapter's wait for its late form is held at this at most. */
export const LATE_FORM_CAP_MS = 30_000;

/** The adapters that may claim a page while its own adapter waits for a form it draws late: those that say so (their
 *  order kept); every adapter when none does. */
export function lateAdapters(adapters: readonly Adapter[]): Adapter[] {
  const late = adapters.filter((adapter) => (adapter.quirks?.formLateMs ?? 0) > 0);
  return late.length > 0 ? late : [...adapters];
}

/** How long the adapters of an address wait for a late form root: the longest any of them says, held at the cap; 0
 *  when none says its form is drawn late. */
export function lateFormMs(adapters: readonly Adapter[]): number {
  let longest = 0;
  for (const adapter of adapters) {
    const ms = adapter.quirks?.formLateMs ?? 0;
    if (Number.isFinite(ms) && ms > longest) longest = ms;
  }
  return Math.min(longest, LATE_FORM_CAP_MS);
}

// ── jr6 apply F2 item 5 (APPLYPLAN D5; C3, apply-c-new-1): attributes that show what was drawn hidden ──
/** The attributes whose change can show a form, a dialog or a control the page drew hidden. */
export const SHOWN_ATTRIBUTES = ['class', 'style', 'hidden', 'open'] as const;
/** What an attribute change must touch to count for the prompt watch: a form's parts, a control a press may want (an
 *  Apply, a choice's), a dialog. */
export const PROMPT_PARTS = 'form, input, select, textarea, button, a[href], [role="button"], [role="link"], dialog, '
  + '[role="dialog"], [aria-modal="true"]';
/** What an attribute change must touch to count for the company-page watch: a form's parts. */
export const FORM_PARTS = 'form, input, select, textarea';
/** At most this many attribute records of a batch are read; a batch with more counts (as addsFormParts's own cap). */
export const ATTRIBUTE_RECORDS_READ = 50;
/** jr6 ifix B3: a dialog, whose own attribute change counts with what it holds. */
export const DIALOGS = 'dialog, [role="dialog"], [aria-modal="true"]';

/** jr6 ifix B3: whether an element is drawn now (display and content-visibility: the browser's checkVisibility; an
 *  opacity or a visibility in transition is no reason to miss a form shown). */
function drawnNow(el: Element): boolean {
  return typeof el.checkVisibility === 'function' ? el.checkVisibility() : el.getClientRects().length > 0;
}

/** Whether a batch of mutations changed an attribute of SHOWN_ATTRIBUTES on an element that shows `parts`: one that is
 *  a part itself, a dialog holding one, or (jr6 ifix B3) a wrapper holding one that was drawn hidden and is drawn now,
 *  as `drawn` last read it (each watch keeps its own; the first read of a wrapper drawn now counts once), never the
 *  document's html or body. A class or style toggled on a page's body, a sticky header or a footer holding a search
 *  box (the integration review's B3) counts no more after that once. A selector match each, and a wrapper's own
 *  display read; each element once a batch; past ATTRIBUTE_RECORDS_READ: yes. */
export function attributesShow(records: readonly MutationRecord[], parts: string,
  drawn: WeakMap<Element, boolean> = new WeakMap()): boolean {
  const seen = new Set<Node>();
  for (const record of records) {
    if (record.type !== 'attributes' || seen.has(record.target)) continue;
    seen.add(record.target);
    if (seen.size > ATTRIBUTE_RECORDS_READ) return true;
    const target = record.target;
    if (target.nodeType !== 1) continue;
    const el = target as Element;
    // jr6 ifix B3: the page's own html and body never count (a scroll class, a theme).
    if (el === el.ownerDocument.documentElement || el === el.ownerDocument.body) continue;
    try {
      if (el.matches(parts)) return true;
      if (el.querySelector(parts) === null) continue;
      if (el.matches(DIALOGS)) return true;
      // jr6 ifix B3: a wrapper counts only as it turns from drawn hidden to drawn.
      const now = drawnNow(el);
      const before = drawn.get(el);
      drawn.set(el, now);
      if (now && before !== true) return true;
    } catch {
      return true;
    }
  }
  return false;
}
// ── end jr6 apply F2 item 5 ──

/** 2026-12-10 (iCIMS FX10): whether a window is too small for anything in it to be seen (dom/visibility.ts's frame
 *  rule: MIN_BOX_PX either way). */
function tooSmall(view: Window): boolean {
  return view.innerWidth < MIN_BOX_PX || view.innerHeight < MIN_BOX_PX;
}

/**
 * Watches `doc` for `capMs` (see the header), calling `look` once after each burst of mutations; stops as soon as a
 * look answers true, at the cap (calling `expired`), or when `signal` aborts. Answers how to stop it sooner.
 * jr6 apply F2 item 5: a burst of attribute changes alone counts where it shows a control (attributesShow).
 * 2026-12-10 (iCIMS FX10): and its window given a size from one too small to show anything, which changes nothing in
 * its DOM: a frame its page sizes only after it loaded (iCIMS's wrapper sizing iframe#icims_content_iframe).
 */
export function watchForLateForm(doc: Document, capMs: number, look: () => boolean, signal: AbortSignal,
  expired?: () => void): Cancel {
  const view = doc.defaultView;
  if (view === null || capMs <= 0 || signal.aborted) return () => undefined;
  let pending: Cancel | null = null;
  let done = false;
  /** jr6 ifix B3: the wrappers this watch read, drawn or not (attributesShow). */
  const drawn = new WeakMap<Element, boolean>();
  const soon = () => {
    if (done || pending !== null) return;
    pending = startDeadline(LATE_FORM_LOOK_MS, () => {
      pending = null;
      if (!done && look()) stop();
    }, signal);
  };
  const observer = new view.MutationObserver((records) => {
    if (done || pending !== null) return;
    // jr6 apply F2 item 5: nodes added count as before; attribute changes only where they show a control.
    if (!records.some((record) => record.type === 'childList') && !attributesShow(records, PROMPT_PARTS, drawn)) return;
    soon();
  });
  // 2026-12-10 (iCIMS FX10): the window given a size a person can see things in, from one too small for anything
  // (dom/visibility.ts: a frame under MIN_BOX_PX reads hidden), as a frame's page sizes it after it loaded.
  const resized = new AbortController();
  let small = tooSmall(view);
  view.addEventListener('resize', () => {
    const was = small;
    small = tooSmall(view);
    if (was && !small) soon();
  }, { signal: AbortSignal.any([resized.signal, signal]) });
  const cap = startDeadline(capMs, () => {
    if (done) return;
    stop();
    expired?.();
  }, signal);
  function stop(): void {
    if (done) return;
    done = true;
    observer.disconnect();
    resized.abort();
    pending?.();
    pending = null;
    cap();
    signal.removeEventListener('abort', stop);
  }
  signal.addEventListener('abort', stop, { once: true });
  // jr6 apply F2 item 5: and the attributes that show what was drawn hidden.
  observer.observe(doc.documentElement ?? doc, { childList: true, subtree: true, attributes: true,
    attributeFilter: [...SHOWN_ATTRIBUTES] });
  return stop;
}

/** The least time between two looks for a company page's form; it doubles with each look, up to the most. */
export const SITE_LOOK_GAP_MS = 750;
export const SITE_LOOK_MAX_GAP_MS = 12_000;

/** Watches a company page for its form for the document's life (the module header): calls `look` when the page adds a
 *  form's parts, at the browser's next frame (2026-12-09: or a short timer while the tab is hidden) once the gap is
 *  over; stops as soon as a look answers true or `signal` aborts. Answers how to stop it sooner. jr6 apply F2 item 5:
 *  or shows a form's parts by an attribute (attributesShow); the same cheap watch serves a platform that draws its form
 *  in place (Adapter.quirks.formInPlace: runtime.ts). */
export function watchForSiteForm(doc: Document, look: () => boolean, signal: AbortSignal): Cancel {
  const view = doc.defaultView;
  if (view === null || signal.aborted) return () => undefined;
  let looks = 0;
  let last = 0;
  let pending: Cancel | null = null;
  let done = false;
  /** jr6 ifix B3: the wrappers this watch read, drawn or not (attributesShow). */
  const drawn = new WeakMap<Element, boolean>();
  const observer = new view.MutationObserver((records) => {
    // jr6 apply F2 item 5: or an attribute change that shows a form's parts.
    if (done || pending !== null || !(addsFormParts(records) || attributesShow(records, FORM_PARTS, drawn))) return;
    const gap = looks === 0 ? 0 : Math.min(SITE_LOOK_GAP_MS * 2 ** (looks - 1), SITE_LOOK_MAX_GAP_MS);
    let frame: Cancel | null = null;
    const timer = startDeadline(Math.max(0, last + gap - monotonicNow()), () => {
      // 2026-12-09 (D2): a hidden tab draws no frame: a timer then (frameOrTimer).
      frame = frameOrTimer(view, () => {
        pending = null;
        looks += 1;
        last = monotonicNow();
        if (!done && look()) stop();
      }, signal);
    }, signal);
    pending = () => {
      timer();
      frame?.();
    };
  });
  function stop(): void {
    if (done) return;
    done = true;
    observer.disconnect();
    pending?.();
    pending = null;
    signal.removeEventListener('abort', stop);
  }
  signal.addEventListener('abort', stop, { once: true });
  // jr6 apply F2 item 5: and the attributes that show what was drawn hidden.
  observer.observe(doc.documentElement ?? doc, { childList: true, subtree: true, attributes: true,
    attributeFilter: [...SHOWN_ATTRIBUTES] });
  return stop;
}
