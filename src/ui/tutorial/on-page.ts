/*
 * What the practice page asks of the on-page controls it shows (2026-12-07, docs/SPEC-AMENDMENTS.md §32): the very pill
 * at the window's right edge and the very Edit With AI button a job page shows, built from the content script's own
 * plain-DOM modules by the page's entrypoint (entrypoints/tutorial/on-page.ts), since src/ui may not import them. The
 * page holds this interface only, so its tests pass a fake.
 *
 * Nothing behind it sends anything: the pill opens the practice panel, its hide menu only says it would hide, and Edit
 * With AI's Generate only tells the page, which writes its second written sample (no AI is asked).
 */

/** What the controls tell the page: Edit With AI's Generate on a field, or the pill's hide menu chosen. */
export type TutorialEditEvent = { kind: 'generate'; key: string } | { kind: 'hide' };

/** A field Edit With AI shows its button on: its key and its own box. */
export interface TutorialEditTarget {
  key: string;
  element: Element;
}

export interface TutorialOnPage {
  /** Shows the pill; its trusted click (never one that ends a drag) calls `onOpen`, the latest given. Idempotent. */
  showPill(onOpen: () => void): void;
  /** Hides the pill. Idempotent. */
  hidePill(): void;
  /** The pill's button while it shows (the tour's first step points at it), else null. */
  pillElement(): HTMLElement | null;
  /** The fields Edit With AI shows its button on (none: no button). */
  setEditTargets(items: readonly TutorialEditTarget[]): void;
  /** Listens to the controls; answers how to stop. */
  onEdit(listener: (event: TutorialEditEvent) => void): () => void;
  /** What a Generate on `key` came to: null when its text is in (the button rests again). */
  setEditText(key: string, said: string | null): void;
  /** Takes every control off the page (the page is going). */
  destroy(): void;
}
