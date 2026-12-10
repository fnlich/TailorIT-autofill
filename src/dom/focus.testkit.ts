/*
 * 2026-12-09 (D2): browser-mode helpers for the page's focus emulation (dom/patch-protocol.ts focusEmulation). A
 * fixture's page made to behave as Chrome makes a page that has no focus (a background tab, a window behind another
 * application's): its document says it has none, and the browser's own focus events never reach it. The test's own
 * page has its focus, so the browser still sends them; they are stopped at the fixture's window, before the page hears
 * any, while the focus itself still moves as Chrome moves it. And a log of the focus events the page hears.
 */
import type { Fixture } from './fixture.testkit';

/** The focus events a page hears. */
export const FOCUS_EVENT_TYPES = ['focus', 'blur', 'focusin', 'focusout'] as const;

/** Makes the fixture's page one with no focus (see the header) until the function answered is called. */
export function withoutPageFocus(fixture: Fixture): () => void {
  const proto = fixture.view.Document.prototype;
  const own = Object.getOwnPropertyDescriptor(proto, 'hasFocus');
  Object.defineProperty(proto, 'hasFocus', { configurable: true, writable: true, value: () => false });
  const stop = (event: Event) => {
    if (event.isTrusted) event.stopImmediatePropagation();
  };
  for (const type of FOCUS_EVENT_TYPES) fixture.view.addEventListener(type, stop, true);
  return () => {
    if (own !== undefined) Object.defineProperty(proto, 'hasFocus', own);
    for (const type of FOCUS_EVENT_TYPES) fixture.view.removeEventListener(type, stop, true);
  };
}

/** The focus events the fixture's page hears from now on, each `type:id`, then `>id` naming its relatedTarget, and a
 *  final `!` where the browser sent it (trusted). */
export function focusLog(fixture: Fixture): string[] {
  const heard: string[] = [];
  for (const type of FOCUS_EVENT_TYPES) {
    fixture.doc.addEventListener(type, (event) => {
      const related = (event as FocusEvent).relatedTarget as Element | null;
      heard.push(`${type}:${(event.target as Element).id}${related === null ? '' : `>${related.id}`}${event.isTrusted ? '!' : ''}`);
    }, true);
  }
  return heard;
}
