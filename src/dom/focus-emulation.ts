/*
 * 2026-12-09 (D2; the owner: "every element filled and the application completed end to end with no human, in every
 * case, including background tabs and unfocused windows"; and their decision of the day: no new permission, so no
 * debugger and its "Emulate a focused page", and no tab brought to the front): the page's focus, emulated while a run
 * writes in a page that has none (a queued tab in the background, the agent's unfocused window, a window behind
 * another application's). Chrome moves the focus there on focus() and blur() but fires no focus event, so what opens or
 * commits on one never hears it (patch-protocol.ts focusEmulation). A hold (holdPageFocus) emulates it:
 * - for the run's own calls and the engine's, in the isolated world they share (a rich-text box's focus, the engine's
 *   input.focus() and blur()), for as long as the hold stands;
 * - and, while the page has no focus, for the page's own calls (react-select focusing its input on our mousedown):
 *   the page patches are asked (focus.emulate, page/patches.ts) as the hold begins, whenever the window loses its focus
 *   while it stands, and every FOCUS_RENEW_MS (each ask keeps the page's FOCUS_EMULATE_MS), and told focus.release at
 *   its end. A page with its focus hears the browser's own events and nothing more.
 * The end puts everything back, the element the emulation focused left with its blur and focusout while the page still
 * has no focus, so no late focus pops a list open when the person comes back. Holds nest. Nothing is logged, and no
 * value crosses into the page's world: an op and a random id (dom/patches.ts).
 * Its caller is the run, which knows when it writes: it holds the emulation through a step's fill (the engine's or its
 * own) and ends it when that fill ends.
 */
import { askPatches } from './patches';
import { focusEmulation, type FocusEmulation } from './patch-protocol';
import { startDeadline, type Cancel } from './time';

/** While a hold stands, the page's own world is asked again this often (each ask keeps it FOCUS_EMULATE_MS). */
export const FOCUS_RENEW_MS = 20_000;

/** A document's holds: how many stand, the isolated world's emulation, whether the page's own world was asked, and
 *  how its asks stop. */
interface Holds {
  count: number;
  own: FocusEmulation;
  asked: boolean;
  stop: Cancel;
}

const holdsOf = new WeakMap<Document, Holds>();

/** Emulates the page's focus in `doc` (see the header) until the function answered is called (twice is harmless). */
export function holdPageFocus(doc: Document): () => void {
  const view = doc.defaultView as (Window & typeof globalThis) | null;
  const root = doc.documentElement;
  if (view === null || root === null) return () => undefined;
  let holds = holdsOf.get(doc);
  if (holds === undefined) {
    holds = { count: 0, own: focusEmulation(view), asked: false, stop: () => undefined };
    holdsOf.set(doc, holds);
  }
  const held = holds;
  held.count += 1;
  if (held.count === 1) {
    held.own.arm();
    let renew: Cancel = () => undefined;
    const ask = (): void => {
      if (held.count === 0) return;
      // The page's own world only once the page has no focus (one with it hears the browser's own events); asked
      // again from then on, while the hold stands.
      if (held.asked || !doc.hasFocus()) held.asked = askPatches(root, 'focus.emulate')?.ok === true || held.asked;
      renew();
      renew = startDeadline(FOCUS_RENEW_MS, ask);
    };
    // The window losing its focus while the hold stands (the person turned to another tab or application).
    view.addEventListener('blur', ask);
    held.stop = () => {
      renew();
      view.removeEventListener('blur', ask);
    };
    ask();
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    held.count -= 1;
    if (held.count > 0) return;
    held.stop();
    held.stop = () => undefined;
    if (held.asked && root.isConnected) askPatches(root, 'focus.release');
    held.asked = false;
    held.own.release();
  };
}
