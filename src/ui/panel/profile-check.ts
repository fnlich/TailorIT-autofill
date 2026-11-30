/*
 * v4 ui (the owner, 2026-11-07): whether the person's autofill information is complete enough for the side panel's
 * main view, as data. Complete: a first name, a last name, an email (the profile's, or the account's sign-in address an
 * empty one stands for), a phone number, and a city or a country. The set-up view's second step lists what is missing.
 *
 * v5 p1-panel (PLAN decision 6, Jobright's resume check): the same check says whether the profile holds no work
 * experience or no education (`history`, the kinds missing), so the main view's Autofill can say so in a modal before it
 * fills, as Jobright's "missing key info" popup does.
 *
 * The Phase 1 review (S6): the panel runs in the page's process too (the on-page sidebar), so the profile never comes
 * here for the check: panel/profileCheck asks the worker, which reads the profile (never its sensitive part), works the
 * check out there (shared/profile-gaps.ts) and answers the names of what is missing alone. It is asked while the
 * extension is connected, once per connection key (every new token, every connection change the worker announced) and
 * again when the panel asks (after the editor saved). A check refused or failed counts as unreadable: the panel then
 * shows its main view rather than lock the person out (the fill reads the profile itself).
 *
 * v3.9.2 (TailorIT's plan X-3, X-4, X-5; DECISIONS E-4, E-5, E-6):
 * - The answer also says whether the account holds no resume (`resumes`) and, when its AI use is used up for today,
 *   TailorIT's words for it (`aiUsedUp`): the main view's red strips.
 * - Asked again when the person comes back to the panel, since the set-up view's GO and those strips' links send them
 *   to TailorIT to finish there: its document turning visible, its window taking the focus, or the tab the panel follows
 *   changing (Chrome's side panel stays visible while the person is on TailorIT's tab: only the tab change tells it).
 *   Only while something waits on it (the set-up view shows: `watch.setup`; or the last answer said no resume or the
 *   AI use used up), and no sooner than PROFILE_RECHECK_MS after the last ask: one that comes sooner is asked once that
 *   time is up. The worker allows the check 20 times a minute
 *   (profile-editor.ts PROFILE_EDIT_LIMIT), and a refused check reads as unreadable.
 * - v392 FIX-EXT2 (TailorIT's SP v392 FIXES DX3; the ext review's LOW-2): a check asked again for the same connection
 *   that fails (refused, a 5xx, a 429, the worker's limit) keeps the last read on show, its strips included, so the
 *   watch above goes on asking on the person's next return; a read that could not ask GET /resumes or GET /ai/usage
 *   (each left out of the answer) keeps that strip as the last read had it. Only a read that says otherwise clears a
 *   strip: `resumes: 'some'`, or `aiUsedUp: false`.
 */
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { ProfileCheckAnswer } from '../../messaging/page-schemas';
import type { PagePlatform } from '../../platform/types';
import {
  HISTORY_KINDS, historyGaps, PROFILE_GAPS, profileGaps, type HistoryGap, type ProfileGap,
} from '../../shared/profile-gaps';
import { afterFrames, animationFrames, type FrameScheduler } from '../page/frames';
import { request } from '../page/request';

export { HISTORY_KINDS, historyGaps, PROFILE_GAPS, profileGaps, type HistoryGap, type ProfileGap };

/** v3.9.2: the least time between two checks the panel asks for by itself (well under the worker's 20 a minute). */
export const PROFILE_RECHECK_MS = 5_000;

/** Where the profile check stands: not asked (not connected), being read, read (its gaps), or unreadable. v3.9.2: read,
 *  also whether the account holds no resume, and TailorIT's words when its AI use is used up. */
export type ProfileCheck =
  | { state: 'idle' }
  | { state: 'reading' }
  | { state: 'read'; gaps: readonly ProfileGap[]; history: readonly HistoryGap[];
    resumes?: ProfileCheckAnswer['resumes']; aiUsedUp?: Exclude<ProfileCheckAnswer['aiUsedUp'], false | undefined> }
  | { state: 'unreadable' };

/** v3.9.2: when the check is asked again by itself (module header). */
export interface ProfileWatch {
  /** An element of the panel: its document and window say when the person comes back. */
  anchor: RefObject<Element | null>;
  /** The tab the panel follows. */
  tabId: number | null;
  /** Whether the set-up view shows (it waits on the check). */
  setup: boolean;
  /** The clock (ms) and the frames a deferred ask waits on (the pages' one way to wait); the browser's by default. */
  now?: () => number;
  frames?: FrameScheduler;
}

/**
 * The profile check for the panel (module header). `key` is null while not connected (nothing is asked), and otherwise
 * changes with the connection. `recheck()` asks again; v3.9.2: so does the person's return, with `watch`.
 */
export function useProfileCheck(platform: PagePlatform, key: string | null, watch?: ProfileWatch):
  { check: ProfileCheck; recheck(): void } {
  const [reads, setReads] = useState(0);
  const [answer, setAnswer] = useState<{ key: string; reads: number; check: ProfileCheck } | null>(null);
  /** v3.9.2: what the listeners read as they fire (refs, so they stay put), when the last ask went, and the ask that
   *  waits for PROFILE_RECHECK_MS (its timer). */
  const shown = key !== null && answer !== null && answer.key === key ? answer.check : null;
  const strips = shown?.state === 'read' && (shown.resumes === 'none' || shown.aiUsedUp !== undefined);
  const live = useRef({ active: false, connected: false, now: Date.now as () => number,
    frames: animationFrames as FrameScheduler });
  live.current = { active: watch?.setup === true || strips, connected: key !== null, now: watch?.now ?? Date.now,
    frames: watch?.frames ?? animationFrames };
  const askedAt = useRef(Number.NEGATIVE_INFINITY);
  const waiting = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (key === null) return undefined;
    let still = true;
    askedAt.current = live.current.now();
    // The worker's check: names of what is missing, never the profile (S6).
    void request(platform, { v: 1, type: 'panel/profileCheck' }).then((reply) => {
      if (!still) return;
      // v392 FIX-EXT2 (DX3): the last read for this connection, which a failed or partial check asked again keeps.
      setAnswer((last) => {
        const before = last !== null && last.key === key && last.check.state === 'read' ? last.check : null;
        if (!reply.ok) return { key, reads, check: before ?? { state: 'unreadable' } };
        const resumes = reply.data.resumes ?? before?.resumes;
        const aiUsedUp = reply.data.aiUsedUp === undefined ? before?.aiUsedUp
          : reply.data.aiUsedUp === false ? undefined : reply.data.aiUsedUp;
        return { key, reads, check: { state: 'read', gaps: reply.data.gaps, history: reply.data.history,
          ...(resumes === undefined ? {} : { resumes }), ...(aiUsedUp === undefined ? {} : { aiUsedUp }) } };
      });
    });
    return () => {
      still = false;
    };
  }, [platform, key, reads]);

  const recheck = useCallback(() => setReads((count) => count + 1), []);

  // v3.9.2: the person's return asks again (module header).
  const again = useCallback(() => {
    const { active, connected, now, frames } = live.current;
    if (!active || !connected || waiting.current !== null) return;
    const left = askedAt.current + PROFILE_RECHECK_MS - now();
    if (left <= 0) {
      recheck();
      return;
    }
    waiting.current = afterFrames(left, () => {
      waiting.current = null;
      if (live.current.active && live.current.connected) recheck();
    }, now, frames);
  }, [recheck]);
  useEffect(() => () => {
    waiting.current?.();
    waiting.current = null;
  }, []);

  const anchor = watch?.anchor;
  useEffect(() => {
    const doc = anchor?.current?.ownerDocument;
    if (doc === undefined) return undefined;
    const view = doc.defaultView;
    const onVisible = () => {
      if (doc.visibilityState === 'visible') again();
    };
    const onFocus = () => again();
    doc.addEventListener('visibilitychange', onVisible);
    view?.addEventListener('focus', onFocus);
    return () => {
      doc.removeEventListener('visibilitychange', onVisible);
      view?.removeEventListener('focus', onFocus);
    };
  }, [anchor, again]);

  const tabId = watch?.tabId ?? null;
  const lastTab = useRef(tabId);
  useEffect(() => {
    if (lastTab.current === tabId) return;
    lastTab.current = tabId;
    again();
  }, [tabId, again]);

  if (key === null) return { check: { state: 'idle' }, recheck };
  // The answer for this key (a newer read of the same key keeps the last answer on show until it lands).
  if (answer !== null && answer.key === key) return { check: answer.check, recheck };
  return { check: { state: 'reading' }, recheck };
}
