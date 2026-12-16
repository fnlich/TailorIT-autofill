/*
 * The side panel's job card, as data (v2): panel/job for the followed tab, read whenever what it depends on changes,
 * and only then. No timer, no focus or visibility read: the panel never wakes a stopped worker on its own.
 *
 * The read key is the tab, the form frame's document (the page state's formKey, which also moves when a single-page
 * application shows another address in it), the connection (its expiry: every new token has a new one; and every
 * connection change the worker announced, so a change made in another window drops the card at once), the tab's runs (so the card the fill's own lookup left is shown once a fill starts) and a count
 * the panel bumps after Add, Save or Change. An answer counts only while its key is still current. A change of tab,
 * document or connection shows the loading card at once, so a card is never shown under another page or another
 * connection (the v2 review, M2); a change of runs or a bump keeps the card on show until the new answer lands. A null
 * card hides it; a refusal shows "unavailable", so a loading card always ends.
 *
 * TailorIT is asked only when the tab shows a form of ours and the extension is connected; the worker answers from its
 * memory when it holds the card, and through the form frame otherwise. The audit of 2026-11-06 (M1): a panel port
 * opened again (`relinked`: the worker may have restarted) reads the card again too, keeping the one shown meanwhile.
 *
 * 2026-12-06 (the owner: "job summary is not shown on some link"): the one timer. A sidebar that opened by itself
 * whose lookup the worker held back (LOOKUP_ON_LOAD_LIMIT) is told when to ask again (`retryMs`): the card shows
 * loading meanwhile, never nothing, and is read again then (on animation frames, ui/page/frames.ts: so a page that is
 * hidden by then is read again once it is shown).
 *
 * 2026-12-06 (the owner: "I've changed the resume, and then Job Summary, Resume & Cover Letter disappeared
 * unexpectedly"): a card read again for the same tab, page and connection (`base`) never takes away a card already
 * shown there. Before, the read Change sets off (the worker reads the card again with the new resume, through the
 * frame) could come back with no card, held back or failed, and the job summary went, and with it the Resume and Cover
 * Letter cards, which stand on it, though the page had not changed. Now such an answer keeps the last answered card for
 * that base, with what the person just chose on it (`reload`'s patch: the resume chosen, its match then unknown, or
 * "Apply without resume"); the next answered card replaces it. A new tab, document or connection still starts afresh.
 */
import { useCallback, useEffect, useState } from 'react';
import type { JobCard, PageState } from '../../messaging/schemas';
import type { PagePlatform } from '../../platform/types';
import type { FrameReport } from '../../shared/report';
import { afterFrames, animationFrames, type FrameScheduler } from '../page/frames';
import { request } from '../page/request';

/** The answered card. */
type Answered = Extract<JobCard, { state: 'answered' }>;

/** What the person just chose for the tab, put on the card kept meanwhile (the module header): the resume chosen with
 *  Change (its match unknown until the card is read again), or "Apply without resume" on or off. */
export interface JobCardPatch {
  resume?: NonNullable<Answered['resume']>;
  withoutResume?: boolean;
}

/** The kept card with the person's choices on it. */
function patched(card: Answered, patch: JobCardPatch): Answered {
  let next: Answered = card;
  if (patch.resume !== undefined) {
    // Choosing a resume is choosing to attach one (background/job-cards.ts setResume).
    const { withoutResume: _attaches, ...rest } = next;
    next = { ...rest, resume: patch.resume, match: null };
  }
  if (patch.withoutResume === true) next = { ...next, withoutResume: true };
  else if (patch.withoutResume === false) {
    const { withoutResume: _off, ...rest } = next;
    next = rest;
  }
  return next;
}

/** What the card shows: nothing, a card that asks to connect, a loading card, or the worker's card. */
export type JobView =
  | { state: 'hidden' }
  | { state: 'disconnected' }
  | { state: 'loading' }
  | { state: 'shown'; card: JobCard };

/** The tab's runs, as the read key holds them. */
export function runsKeyOf(reports: readonly FrameReport[]): string {
  return reports.map((report) => `${report.frameId}:${report.runId}`).sort().join(',');
}

/**
 * The card of `tabId`'s form. `connection` is undefined while the connection is unknown, null when not connected, and
 * otherwise a string that changes with the token (its expiry) and with each connection change the worker announced.
 */
export function useTabJob(platform: PagePlatform, tabId: number | null, options: {
  page: PageState | null;
  connection: string | null | undefined;
  reports: readonly FrameReport[];
  /** How many times the panel's port was opened again (useTabReports relinked). */
  relinked?: number;
  /** v3.0 X1-EXT: how many times the worker said what a card says of a closed posting changed (panel/changed 'job'):
   *  the card is read again, the one shown kept meanwhile. */
  heard?: number;
  /** Tests: the clock and the frames the held-back read waits on (module header). */
  clock?: { now(): number; frames: FrameScheduler };
}): { view: JobView; reload(patch?: JobCardPatch): void } {
  const [bump, setBump] = useState(0);
  const [answer, setAnswer] = useState<{ base: string; key: string; view: JobView; retryMs?: number } | null>(null);
  /** The last answered card for a base, and what the person chose since (the module header). */
  const [kept, setKept] = useState<{ base: string; card: Answered; patch: JobCardPatch } | null>(null);
  const { page, connection } = options;
  // v3 Phase 3b: a recognised posting page with no form has its card too; the review: so has the platform's page after
  // submitting, once a submission there gave it one (the worker answers none otherwise); 2026-12-16 (the owner: "job
  // summary is not appeared during the applying"): and an application's own page with no form, a sign-in step's.
  const form = tabId !== null && page !== null && (page.support === 'form' || page.posting === true
    || page.application === true || (page.confirmation === true && page.submitted !== undefined));
  const runs = runsKeyOf(options.reports);
  const base = form && typeof connection === 'string' ? `${tabId}|${page.formKey ?? ''}|${connection}` : null;
  // v3 Phase 4: a submitted application's tracker answer becomes the card (Applied): read again when it lands.
  const key = base === null ? null
    : `${base}|${runs}|${bump}|${page?.submitted ?? ''}|${options.relinked ?? 0}|${options.heard ?? 0}`;

  useEffect(() => {
    if (key === null || base === null || tabId === null) return undefined;
    let live = true;
    void request(platform, { v: 1, type: 'panel/job', tabId }).then((reply) => {
      if (!live) return;
      let view: JobView;
      if (!reply.ok) view = { state: 'shown', card: { state: 'unavailable' } };
      else if (reply.data.tabId !== tabId) return;
      else if (reply.data.card === null && reply.data.retryMs !== undefined) {
        setAnswer({ base, key, view: { state: 'loading' }, retryMs: reply.data.retryMs });
        return;
      } else view = reply.data.card === null ? { state: 'hidden' } : { state: 'shown', card: reply.data.card };
      setAnswer({ base, key, view });
      if (reply.ok && reply.data.card?.state === 'answered') setKept({ base, card: reply.data.card, patch: {} });
    });
    return () => {
      live = false;
    };
  }, [platform, tabId, base, key]);

  // The held-back lookup, asked again when the worker said (module header).
  const retryMs = answer !== null && answer.key === key ? answer.retryMs : undefined;
  const clock = options.clock;
  useEffect(() => {
    if (retryMs === undefined) return undefined;
    return afterFrames(retryMs, () => setBump((count) => count + 1), clock?.now ?? (() => performance.now()),
      clock?.frames ?? animationFrames);
  }, [retryMs, key, clock]);

  const reload = useCallback((patch?: JobCardPatch) => {
    if (patch !== undefined) {
      setKept((was) => (was === null || was.base !== base ? was : { ...was, patch: { ...was.patch, ...patch } }));
    }
    setBump((count) => count + 1);
  }, [base]);
  if (!form) return { view: { state: 'hidden' }, reload };
  if (connection === undefined) return { view: { state: 'hidden' }, reload };
  if (connection === null) return { view: { state: 'disconnected' }, reload };
  const keptHere = kept !== null && kept.base === base ? { state: 'shown' as const, card: patched(kept.card, kept.patch) }
    : null;
  // The answer for this very key, unless it has no card where one was shown for the same tab, page and connection.
  if (answer !== null && answer.key === key) {
    const answered = answer.view.state === 'shown' && answer.view.card.state === 'answered';
    return { view: answered || keptHere === null ? answer.view : keptHere, reload };
  }
  // While the same tab, page and connection read again, the card already shown.
  if (keptHere !== null) return { view: keptHere, reload };
  if (answer !== null && answer.base === base && answer.view.state === 'shown') return { view: answer.view, reload };
  return { view: { state: 'loading' }, reload };
}
