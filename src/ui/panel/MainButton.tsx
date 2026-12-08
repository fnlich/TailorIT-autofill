/*
 * The main view's main button (v4 ui): big and teal, "Autofill" or "Sign up & Autofill" (its "?" beside it), spinning
 * while a run works. The v4 review (L4): it takes no click until what it means (what it sends, to which tab) has been
 * shown CONTROL_SEEN_MS (seen.ts), disabled meanwhile; a click then sends the message of the meaning it shows. The jr6
 * review (R5): with no job-site password saved (`saved` false), Sign up & Autofill's "?" says to save one first. jr6
 * apply F1: on a page whose site offers its own Apply ('open') it reads Autofill, its "?" saying that Autofill presses
 * that Apply first; while the frame presses or waits (PageState.entering) it spins, disabled, its word unchanged. The F1
 * fixer (the line P review, C4): busy (aria-busy) while it spins, and its click says whether it had the focus.
 *
 * 2026-12-07 (docs/SPEC-AMENDMENTS.md §32): moved out of Panel.tsx unchanged, so the practice page (ui/tutorial) draws
 * the very button the panel draws. Presentational: it sends nothing itself, only hands its message to `onRun`.
 */
import type { PageMessage } from '../../messaging/schemas';
import { COPY } from '../../shared/copy';
import { Icon } from '../brand/Icon';
import { HelpTip } from '../page/HelpTip';
import { useShownFor, type SeenClock } from './seen';

/** The messages the main view's run buttons send. */
export type RunMessage = Extract<PageMessage, { type: 'panel/fill' | 'panel/continue' | 'panel/cancel' }>;

/** What the main button says and sends: Autofill, Sign up & Autofill, or (labelled Autofill) go on with a paused run;
 *  v5 p2-fill: 'open', on a posting whose site offers its own Apply (a panel/fill: its frame presses it). jr6 apply F1
 *  (the owner, 2026-11-10: "`Autofill` word will be kept"): 'open' reads Autofill too, and shares 'fill''s seen key. */
export type MainMeaning = 'fill' | 'sign-up' | 'continue' | 'open';

/** The main button's message for what it means. */
export function mainMessageOf(meaning: MainMeaning, tabId: number): RunMessage {
  if (meaning === 'sign-up') return { v: 1, type: 'panel/fill', tabId, dryRun: false, signIn: true };
  if (meaning === 'continue') return { v: 1, type: 'panel/continue', tabId };
  return { v: 1, type: 'panel/fill', tabId, dryRun: false };
}

/** The main button (module header). */
export function MainButton({ tabId, meaning, working, clock, onRun, saved }: { tabId: number; meaning: MainMeaning;
  working: boolean; clock: SeenClock; onRun(message: RunMessage, focused: boolean): void; saved: boolean }) {
  // jr6 apply F1 (APPLYPLAN D1): 'open' and 'fill' read the same word and send the same panel/fill, so they share one
  // seen key: an Apply the page draws late, flipping 'fill' to 'open', never drops a click the person aimed at Autofill.
  const seen = useShownFor(`${tabId}|${meaning === 'open' ? 'fill' : meaning}`, clock);
  // jr6 apply F1: one word, Autofill, for every meaning but Sign Up & Autofill at an account wall (OQ1: kept).
  const label = meaning === 'sign-up' ? COPY.mainView.signUpFill : COPY.panel.fill;
  return (
    <div className="tia-toolbar">
      <button type="button" className="tia-cta" disabled={working || !seen} data-working={working ? 'true' : undefined}
        aria-busy={working ? 'true' : undefined} data-main-action={meaning} onClick={(event) => {
          // Decided at the click, on what this render shows: a meaning not yet shown long enough is never acted on.
          if (seen && !working) onRun(mainMessageOf(meaning, tabId), event.currentTarget.matches(':focus'));
        }}>
        {working && <Icon name="spinner" size={20} className="tia-icon tia-spin" />}
        {label}
      </button>
      {meaning === 'sign-up' && (
        <HelpTip text={saved ? COPY.mainView.signUpHelp : COPY.mainView.signUpNeedsPassword}
          topic={COPY.mainView.signUpFill} className="tia-toolbar__tip" />
      )}
      {meaning === 'open' && (
        <HelpTip text={COPY.mainView.entryHelp} topic={COPY.panel.fill} className="tia-toolbar__tip" />
      )}
    </div>
  );
}
