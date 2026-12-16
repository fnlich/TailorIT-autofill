/*
 * Which resume a run attaches (ARCHITECTURE "Resume transfer"): the one the person chose in the side panel for the
 * run's tab (v2: its lookup asked TailorIT for it, so TailorIT names it as the suggestion when it can be attached), else
 * the lookup's suggestion, which TailorIT already falls back to the profile's choice, the default or the latest; and when
 * the lookup failed, the chosen resume, else the profile's own choice. The planner attaches it to the profile it plans
 * with, and the resume port sends it, so the field a plan fills with the resume and the file that arrives are the same
 * one. A run chooses once and keeps the answer in its memory-only memo; a choice TailorIT could not be asked for is not
 * kept, so a later ask can still find it, and nothing read with a token that has since changed is kept or used.
 *
 * v2: the tab's choice is read at every ask, so a Change the person makes while a run goes on applies to every file the
 * run has not uploaded yet: the run's kept choice goes, and its lookup's suggestion (asked for the old choice) is asked
 * again for the new one. A file already uploaded stays as it is.
 * The v3 Phase 4 review (M3): so does the job the person chose for the application ("Autofill for another job"): a new
 * choice, or going back to the page's own job, asks the lookup again for it, so the run's job facts, its resume and
 * the job a submission records are the tab's choice now, never the one the run began with.
 *
 * 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
 * profiles. They will be fetched from resume."): the choice also names the resume whose skills and descriptions the run
 * fills (resume-roles.ts), so a lookup that failed at run/begin is no final answer: run/begin leaves it unasked and the
 * first choice asks it again (once: a second failure is kept), and no "none" that came after a failed lookup is kept
 * for the run. The tab's chosen resume is read for the application run/begin read it for (run-begin.ts choiceAppOf; the
 * audit's m9: one chosen for another application is none).
 * 2026-12-15 (review): a run chooses one at a time (an ask while another chooses waits for it), so two asks right after
 * a Change never settle on the old choice's suggestion; and a choice that settles on another resume than the run's last
 * settled one drops what TailorIT's AI answered from it, though a failed choice or a token change came between.
 * 2026-12-16 (review): so does a choice that cannot settle (TailorIT's lookup and resume list out of reach) while the
 * tab names another resume than the run's last, at once, so no plan meanwhile writes what the old one gave, and the
 * plans meanwhile ask with the one the tab names (planner.ts askedResumeOf); and the first choice that settles drops
 * what the AI answered before any did (asked with the tab's resume, else none) unless it settles on that one
 * (followAnswers).
 */
import { applicationOf } from '../adapters';
import type { AutofillFileKind } from '../contract/tailorit';
import type { ProfileCache } from './profile-cache';
import type { RunMemo, RunRegistry } from './runs';
import type { ServerClient } from './server-client';

/** The resume a run attaches: its id, what TailorIT says it is, and the name it is uploaded under. */
export interface ResumeChoice {
  id: string;
  fileKind: AutofillFileKind;
  fileName: string;
}

/** What choosing needs. */
export interface ResumeChooserDeps {
  runs: RunRegistry;
  server: ServerClient;
  profiles: ProfileCache;
  /** The token keeper's generation (auth.ts): what was read across a change is dropped. */
  generation?(): number;
  /** The resume the person chose for a tab in the side panel now (job-cards.ts; null: none). 2026-12-15: for the
   *  application `applicationKey` when one is given (a choice made for another application is none). */
  chosen?(tabId: number, applicationKey?: string | null): string | null;
  /** v3 Phase 3b: the job the person chose for the tab's page ("Autofill for another job"; null: none), whose resume a
   *  lookup made here asks for. */
  chosenJob?(tabId: number, applicationKey: string | null): number | null;
}

/** Chooses a run's resume from the frame at `url`: null when there is none to attach or TailorIT could not say. */
export type ResumeChooser = (runId: string, url: string) => Promise<ResumeChoice | null>;

/** 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
 *  profiles. They will be fetched from resume."): the run's resume changed, so what TailorIT's AI answered or drafted
 *  from the old one goes, with the tasks still asking (RunAi.stop): no field takes an answer the old resume gave. The
 *  fields that waited for them are unknown to the run now, so the frame plans them again (content/loop.ts requeue) and
 *  they are asked with the new one (2026-12-16 (review): the one the tab names while none can be chosen, planner.ts
 *  askedResumeOf; followAnswers). Whether the run asked TailorIT's AI stays known (RunMemo.aiUsed). */
export function dropAnswers(memo: RunMemo): void {
  if (memo.ai?.used() === true) memo.aiUsed = true;
  memo.ai?.stop();
  memo.ai = undefined;
}

/** The chooser the planner and the resume port share; both read and keep the choice in the run's memo. */
export function createResumeChooser(deps: ResumeChooserDeps): ResumeChooser {
  /** The application an address belongs to (null: none a parser reads). */
  function applicationKeyOf(url: string): string | null {
    try {
      return applicationOf(new URL(url))?.applicationKey ?? null;
    } catch {
      return null;
    }
  }

  /** 2026-12-15: the application the tab's chosen resume is read for: the one run/begin read it for (run-begin.ts
   *  choiceAppOf), else the one the frame's address names. */
  function choiceAppOf(memo: RunMemo, url: string): string | null {
    return memo.choiceApp === undefined ? applicationKeyOf(url) : memo.choiceApp;
  }

  /** The job the person chose for the run's application changed since its lookup (the review, M3): the lookup is asked
   *  again for the job chosen now (or the page's own), its posting text with it, and the resume chosen for the old one
   *  goes. */
  async function followJob(memo: RunMemo, url: string, current: () => boolean): Promise<boolean> {
    if (memo.tabId === undefined || deps.chosenJob === undefined || memo.lookup === undefined || memo.lookup === null) {
      return true;
    }
    const now = deps.chosenJob(memo.tabId, applicationKeyOf(url));
    const held = memo.lookup.job?.matchedBy === 'chosen' ? memo.lookup.job.id : null;
    if (now === held) return true;
    const chosen = deps.chosen?.(memo.tabId, choiceAppOf(memo, url)) ?? null;
    const answer = await deps.server.lookup({ url, includePostingText: true, ...(chosen === null ? {} : { resumeId: chosen }),
      ...(now === null ? {} : { jobId: now }) });
    if (!current()) return false;
    if (answer.ok) {
      memo.lookup = answer.value;
      memo.resume = undefined;
    }
    return true;
  }

  /** The tab's choice changed since the run chose (a Change mid-run): what was chosen for the old one goes. */
  async function followTab(memo: RunMemo, url: string, current: () => boolean): Promise<boolean> {
    if (!(await followJob(memo, url, current))) return false;
    if (memo.tabId === undefined || deps.chosen === undefined) return true;
    const now = deps.chosen(memo.tabId, choiceAppOf(memo, url));
    if (now === (memo.chosen ?? null)) return true;
    memo.chosen = now;
    memo.resume = undefined;
    // The lookup named its suggestion for the old choice; its job facts stay, its suggestion is asked again.
    if (memo.lookup !== undefined && memo.lookup !== null) {
      // 2026-12-15 (review): the old choice's suggestion goes at once, with the resume, before the lookup is asked
      // again: nothing that reads the memo meanwhile, nor a lookup that fails by throwing, brings it back.
      memo.lookup = { ...memo.lookup, suggestedResume: null, match: null };
      const job = memo.lookup.job?.matchedBy === 'chosen' ? memo.lookup.job.id : null;
      const answer = await deps.server.lookup({ url, includePostingText: false, ...(now === null ? {} : { resumeId: now }),
        ...(job === null ? {} : { jobId: job }) });
      if (!current()) return false;
      if (memo.lookup !== null && memo.lookup !== undefined) {
        memo.lookup = { ...memo.lookup, suggestedResume: answer.ok ? answer.value.suggestedResume : null,
          match: answer.ok ? answer.value.match : null };
      }
    }
    return true;
  }

  /** 2026-12-15 (review): one choice at a time per run (RunMemo.choosing): an ask that comes while another chooses (a
   *  plan's, the resume port's, the engine's) waits for it, then chooses itself, so it never settles on the old
   *  choice's suggestion while the other asks the lookup again for the new one. */
  const choose: ResumeChooser = (runId, url) => {
    const memo = deps.runs.memo(runId);
    const before = memo.choosing;
    const turn = before === undefined ? chooseOnce(runId, url) : before.then(() => chooseOnce(runId, url));
    const ended = turn.then(() => undefined, () => undefined);
    memo.choosing = ended;
    void ended.then(() => {
      if (memo.choosing === ended) memo.choosing = undefined;
    });
    return turn;
  };

  /** 2026-12-16 (review): what TailorIT's AI answered stays only for the resume its asks named. A choice that settles
   *  on another than the run's last (RunMemo.lastChoice; at the run's first, an AI that asked before it asked with
   *  none, as its asks named) drops it (dropAnswers). So does a choice that cannot settle (TailorIT's lookup and resume
   *  list out of reach after a Change) while the tab names another resume than the last: at once, so no plan meanwhile
   *  writes what the old one gave. The plans meanwhile ask with the one the tab names (planner.ts askedResumeOf), the
   *  run's last since: they ask on, and what they asked stays once the choice settles on it. */
  function followAnswers(memo: RunMemo): void {
    if (memo.resume !== undefined) {
      const id = memo.resume?.id ?? null;
      const last = memo.lastChoice !== undefined ? memo.lastChoice : memo.ai?.used() === true ? null : undefined;
      if (last !== undefined && last !== id) dropAnswers(memo);
      memo.lastChoice = id;
      return;
    }
    const named = memo.chosen ?? null;
    if (named === null || named === memo.lastChoice) return;
    dropAnswers(memo);
    memo.lastChoice = named;
  }

  /** The audit of 2026-11-06 (M6): what the run chose, and the job its lookup names, kept in its record (ids only), so a
   *  Submit after the worker was stopped still records them. Nothing chosen across a token change is kept.
   *  2026-12-15: a run whose resume changed since its last choice (a Change mid-run, or the job it follows) drops what
   *  TailorIT's AI answered from the old one (dropAnswers). 2026-12-15 (review): the last choice that settled
   *  (RunMemo.lastChoice), which a Change, a job chosen and a token change leave, so a re-choice that failed first, or
   *  one after a token change, still drops once it settles on another. 2026-12-16 (review): and one that cannot settle,
   *  failed or thrown, drops them at once where the tab names another (followAnswers). */
  const chooseOnce: ResumeChooser = async (runId, url) => {
    const generation = deps.generation?.() ?? 0;
    const choice = await chooseNow(runId, url).finally(() => followAnswers(deps.runs.memo(runId)));
    const memo = deps.runs.memo(runId);
    if ((deps.generation?.() ?? 0) === generation && memo.resume !== undefined) {
      await deps.runs.noteAttached(runId, { resumeId: memo.resume?.id ?? null,
        ...(memo.lookup === undefined ? {} : { jobId: memo.lookup?.job?.id ?? null }) });
    }
    return choice;
  };

  const chooseNow: ResumeChooser = async (runId, url) => {
    const memo = deps.runs.memo(runId);
    const generation = deps.generation?.() ?? 0;
    const current = () => (deps.generation?.() ?? 0) === generation;
    if (!(await followTab(memo, url, current))) return null;
    if (memo.resume !== undefined) return memo.resume;
    const chosen = memo.chosen ?? null;
    // After the worker was stopped the run's lookup is gone: read it again from the frame's own address. 2026-12-15: so
    // is one that failed at run/begin (left unasked there); a second failure is kept.
    if (memo.lookup === undefined) {
      const job = memo.tabId === undefined ? null : deps.chosenJob?.(memo.tabId, applicationKeyOf(url)) ?? null;
      const answer = await deps.server.lookup({ url, includePostingText: false, ...(chosen === null ? {} : { resumeId: chosen }),
        ...(job === null ? {} : { jobId: job }) });
      if (!current()) return null;
      memo.lookup = answer.ok ? answer.value : null;
    }
    const suggested = memo.lookup?.suggestedResume;
    if (suggested) {
      memo.resume = { id: suggested.id, fileKind: suggested.fileKind, fileName: suggested.fileName };
      return memo.resume;
    }
    let wanted = chosen;
    if (wanted === null) {
      const profile = await deps.profiles.get();
      if (!profile.ok || !current()) return null;
      if (profile.value.resumeId === null) {
        // 2026-12-15: none is the run's answer only where its lookup answered and suggested none; after a lookup that
        // could not say, the next choice looks again (a Change, a job chosen, the profile's choice).
        if (memo.lookup !== null) memo.resume = null;
        return null;
      }
      wanted = profile.value.resumeId;
    }
    const list = await deps.server.resumes();
    if (!list.ok || !current()) return null;
    const item = list.value.items.find((entry) => entry.id === wanted);
    memo.resume = item ? { id: item.id, fileKind: item.fileKind, fileName: item.fileName } : null;
    return memo.resume;
  };

  return choose;
}
