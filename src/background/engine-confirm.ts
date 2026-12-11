/*
 * 2026-12-10 (the audit's S2-01 = S5-02; engine/README.md "Next, Submit and the confirmation"): the page after a Submit
 * that loads as a new document, on a site the autofill engine fills (a company's own career page, Taleo Business
 * Edition, JobScore, CATS, HiringThing, Gusto, Jacobs and the rest), where nothing of the extension's own reads its
 * confirmation. The reference resumed its watch of the Submit in the tab's next document (its background kept the
 * pending submission: engine/src/driver/confirm.ts says how). Here:
 * - when the tab finishes loading a page (tabs.onUpdated 'complete': index.ts), and only while one of its Submits armed
 *   with the engine's site waits for its confirmation page (submissions.ts engineWaiting: CONFIRMATION_PAGE_MS after the
 *   press, SUBMIT_ARM_MS after a hand-over), the tab's frames are listed;
 * - each document of the armed address's origin that is not the arming one (the tab's top frame's next document, or a
 *   frame of that origin under it: JobScore's OFCCP frame), and that the engine may enter (bridge.ts engineMayEnter),
 *   gets the engine's driver and is read by the site's success rules against the armed address (bridge.ts confirm),
 *   once per document; 2026-12-10 (the audit's review, C-5, C-7): once more where that read found nothing (at the next
 *   load, or ENGINE_REREAD_MS later: MAX_DOCUMENT_READS), and of a press's subframes MAX_ENGINE_SUBFRAMES at most;
 * - 2026-12-10 (the audit's review, C-1): for the tab's newest press alone (engineWaiting: a press supersedes every
 *   earlier one, as the reference's one pending submission per tab did), and only in a document new since it: never
 *   one the tab showed at the press (its baseline: a frame that already showed a success), nor one that began more
 *   than ENGINE_PRESS_SLACK_MS before it (startedAt, its time origin: an older page back from the back-forward cache);
 * - a rule that matched is taken as that frame's confirmation page (submissions.ts engineConfirmed), so POST /applied,
 *   the page's "Application Submitted!", and the agent's and the Queue's hooks follow as for any confirmation;
 * - 2026-12-10 (the audit's review, C-2): and the run hears it, as it would its own sign (engineTaken): the arming
 *   document is told (submit/taken), so its run is done and never says to submit again; where it is gone, the
 *   application's RunState stored for the tab is marked submitted here, so its form opened again offers nothing.
 * No other tab is read, nor this one while none of its Submits waits so; never a private tab. What is read of the page:
 * whether a success rule of the site matches it, and (C-1) when the document began; nothing leaves the page but that
 * rule's id and that time. 2026-12-10 (the audit's review, C-10): docs/PRIVACY.md says so under "The autofill engine",
 * its bullet "The page after a Submit, a new document", and lists both reads made with chrome.scripting (the tab's
 * frames at the press, the document's time origin) in its permissions table's `scripting` row.
 */
import { reduceRun } from '../core/steps/machine';
import type { Answer } from '../messaging/envelope';
import { log } from '../shared/log';
import type { ContentChannel } from './router';
import { MAX_ENGINE_SUBFRAMES } from './engine/bridge';
import type { RunStateStore } from './runstate-store';
import type { EngineArm } from './submissions';

/** A document of a tab's frame, as the worker lists them (platform.scripting.frames). */
export interface ConfirmFrame {
  frameId: number;
  documentId: string;
  url: string;
}

export interface EngineConfirmDeps {
  /** The tab's Submit whose page after submitting the engine's rules read, still waiting (submissions.ts): the review's
   *  C-1, the tab's newest press alone, else null. */
  waiting(tabId: number): Promise<EngineArm | null>;
  /** The tab's frames now: every frame's document and address (the top frame's alone where no more can be listed). */
  frames(tabId: number): Promise<ConfirmFrame[]>;
  /** Whether the engine may be injected at an address (bridge.ts engineMayEnter). */
  mayEnter(url: string): boolean;
  /** 2026-12-10 (the audit's review, C-1): when a document began (its performance.timeOrigin, on the clock of the arm's
   *  press), or null where it could not be read. Absent: not read, each document counting as begun after the press. */
  startedAt?(tabId: number, frame: ConfirmFrame): Promise<number | null>;
  /** The engine's reading of one document as the page after the Submit (service.ts confirm): a rule's id, or null. */
  confirm(frame: ConfirmFrame & { tabId: number }, site: string, armedHref: string): Promise<string | null>;
  /** A rule matched: the arm's confirmation, from that frame (submissions.ts engineConfirmed). */
  confirmed(applicationKey: string, from: ContentChannel, ruleId: string): Promise<Answer<Record<string, never>>>;
  /** 2026-12-10 (the audit's review, C-2): the arm's confirmation was taken: its run hears it (engineTaken). Absent:
   *  none. */
  taken?(tabId: number, arm: EngineArm): Promise<void>;
  /** Whether the engine runs at all now (index.ts: its build flag and the e2e gate). Absent: it does. */
  allowed?(): Promise<boolean>;
  /** 2026-12-10 (the audit's review, C-5): runs `run` once after `ms` (the worker's timers); answers its cancel.
   *  Absent: a document is read again only at the tab's next load. */
  after?(ms: number, run: () => void): () => void;
}

/** 2026-12-10 (the audit's review, C-2): what telling a run of its engine confirmation needs (index.ts). */
export interface EngineTakenDeps {
  /** Sends submit/taken to the arming frame's document: whether it took it (its run is then done). */
  tell(tabId: number, target: { frameId: number; documentId: string }, applicationKey: string): Promise<boolean>;
  runStates: Pick<RunStateStore, 'get' | 'put'>;
  /** The application reached done: the matches its fields held are accepted (index.ts, as runstate/put does). */
  done(applicationKey: string): Promise<unknown>;
  now(): number;
}

/** C-2: the Submit `arm` armed was confirmed by the engine's reading of another document of the tab (engineConfirmed):
 *  its run hears it as it would its own sign. The arming document is told (submit/taken): its run is then done and
 *  says nothing more of that Submit. Where it cannot be told (gone with the press's own navigation, or Chrome named no
 *  document), the application's RunState stored for the tab is marked submitted here (SUBMITTED), as that document's
 *  own sign would have had it (content/runtime.ts markSubmitted), so its form opened again in the tab offers
 *  nothing. */
export async function engineTaken(tabId: number, arm: EngineArm, deps: EngineTakenDeps): Promise<void> {
  const target = arm.documentId === null ? null : { frameId: arm.frameId, documentId: arm.documentId };
  if (target !== null && await deps.tell(tabId, target, arm.applicationKey).catch(() => false)) return;
  const state = await deps.runStates.get(arm.applicationKey, tabId).catch(() => null);
  if (state === null) return;
  const next = reduceRun(state, { type: 'SUBMITTED' }, { autoAdvance: false, now: deps.now() });
  if (next.state === state) return;
  const stored = await deps.runStates.put(next.state, tabId).catch(() => null);
  if (stored?.ok === true && next.state.status === 'done') await deps.done(arm.applicationKey).catch(() => undefined);
}

/** At most this many documents of one press are read (C-7: of them, MAX_ENGINE_SUBFRAMES subframes at most). */
export const MAX_CONFIRM_DOCUMENTS = 64;
/** 2026-12-10 (the audit's review, C-5): how often one document is read for one press at most: as it loads, and once
 *  more where that read found nothing (a thank-you drawn after its watch, CONFIRM_WATCH_MS; or a read that failed: the
 *  injection refused, no answer in time), at the tab's next load or ENGINE_REREAD_MS later, whichever comes first. */
export const MAX_DOCUMENT_READS = 2;
/** C-5: how long after a read that found nothing the tab's documents are read again, while the press still waits. */
export const ENGINE_REREAD_MS = 5_000;
/** 2026-12-10 (the audit's review, C-1): how long before the worker took a press a document that began still counts as
 *  begun after it: the press's own navigation starts as the page is clicked, the worker hears of it later (asleep, it
 *  is woken first). An older page back from the back-forward cache keeps the time it first began. */
export const ENGINE_PRESS_SLACK_MS = 10_000;

function originOf(url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.origin : null;
  } catch {
    return null;
  }
}

/** One document of a press, as it was read (C-5): how often, whether a read is under way, and whether it began after
 *  the press (C-1; null: not yet known). */
interface DocumentReads {
  reads: number;
  busy: boolean;
  after: boolean | null;
}

/** A tab's newest press, as its documents were read (C-5, C-7). */
interface PressReads {
  press: string;
  documents: Map<string, DocumentReads>;
  subframes: number;
  /** The reading again under way (ENGINE_REREAD_MS), its cancel. */
  again: (() => void) | null;
}

export function createEngineConfirm(deps: EngineConfirmDeps) {
  /** By tab, its newest press's documents as read (`<frameId>:<documentId>`): an earlier press's go with it. */
  const pressReads = new Map<number, PressReads>();

  function readsOf(tabId: number, arm: EngineArm): PressReads {
    const press = `${arm.applicationKey}@${arm.at}`;
    const held = pressReads.get(tabId);
    if (held !== undefined && held.press === press) return held;
    held?.again?.();
    const fresh: PressReads = { press, documents: new Map(), subframes: 0, again: null };
    pressReads.set(tabId, fresh);
    return fresh;
  }

  /** C-1: whether `frame`'s document began after the arm's press (ENGINE_PRESS_SLACK_MS); null where unread. */
  async function begunAfter(tabId: number, arm: EngineArm, frame: ConfirmFrame): Promise<boolean | null> {
    if (deps.startedAt === undefined) return true;
    const at = await deps.startedAt(tabId, frame).catch(() => null);
    if (at === null || !Number.isFinite(at)) return null;
    return at >= arm.at - ENGINE_PRESS_SLACK_MS;
  }

  /** One reading of a document (module header): whether a rule matched there. */
  async function read(tabId: number, arm: EngineArm, frame: ConfirmFrame): Promise<boolean> {
    const ruleId = await deps.confirm({ tabId, ...frame }, arm.site, arm.armedHref).catch(() => null);
    log('engine.confirm-read', { top: frame.frameId === 0, matched: ruleId !== null });
    if (ruleId === null) return false;
    const from: ContentChannel = { kind: 'content', tabId, frameId: frame.frameId, documentId: frame.documentId,
      url: frame.url };
    const answer = await deps.confirmed(arm.applicationKey, from, ruleId).catch(() => null);
    if (answer?.ok === true) await deps.taken?.(tabId, arm).catch(() => undefined);
    return true;
  }

  /** C-5: the tab's documents read again ENGINE_REREAD_MS from now, once at a time per press. */
  function readAgain(tabId: number, reads: PressReads): void {
    if (reads.again !== null || deps.after === undefined) return;
    reads.again = deps.after(ENGINE_REREAD_MS, () => {
      reads.again = null;
      if (pressReads.get(tabId) === reads) void loaded(tabId, false).catch(() => undefined);
    });
  }

  /** A document read for the press (C-1: only one begun after it), once more where it found nothing (C-5). */
  async function readDocument(tabId: number, arm: EngineArm, frame: ConfirmFrame, reads: PressReads,
    entry: DocumentReads): Promise<void> {
    try {
      if (entry.after !== true) entry.after = await begunAfter(tabId, arm, frame);
      if (entry.after === false) {
        entry.reads = MAX_DOCUMENT_READS;
        return;
      }
      const matched = entry.after === true && await read(tabId, arm, frame);
      // A rule that matched there is read no more, taken or not.
      if (matched) entry.reads = MAX_DOCUMENT_READS;
      else if (entry.reads < MAX_DOCUMENT_READS) readAgain(tabId, reads);
    } finally {
      entry.busy = false;
    }
  }

  /** The tab finished loading a page (module header). */
  async function loaded(tabId: number, incognito?: boolean): Promise<void> {
    if (incognito === true) return;
    const arm = await deps.waiting(tabId).catch(() => null);
    if (arm === null) return;
    if (deps.allowed !== undefined && !(await deps.allowed().catch(() => false))) return;
    const origin = originOf(arm.armedHref);
    if (origin === null) return;
    const frames = await deps.frames(tabId).catch(() => [] as ConfirmFrame[]);
    const baseline = new Set(arm.baseline);
    const reads = readsOf(tabId, arm);
    const pending: Array<Promise<void>> = [];
    for (const frame of frames) {
      // The arming document's own confirmation is its content script's to read (content/runtime.ts arm). C-1: nor a
      // document the tab showed at the press.
      if (frame.frameId === arm.frameId && frame.documentId === arm.documentId) continue;
      if (baseline.has(frame.documentId)) continue;
      if (originOf(frame.url) !== origin || !deps.mayEnter(frame.url)) continue;
      const key = `${frame.frameId}:${frame.documentId}`;
      let entry = reads.documents.get(key);
      if (entry === undefined) {
        // C-7: at most MAX_ENGINE_SUBFRAMES subframes of a press, as the claim path injects at most so many.
        if (reads.documents.size >= MAX_CONFIRM_DOCUMENTS) continue;
        if (frame.frameId !== 0 && reads.subframes >= MAX_ENGINE_SUBFRAMES) continue;
        if (frame.frameId !== 0) reads.subframes += 1;
        entry = { reads: 0, busy: false, after: null };
        reads.documents.set(key, entry);
      }
      // Checked and counted before anything is awaited: a load heard meanwhile never reads it twice at once.
      if (entry.busy || entry.reads >= MAX_DOCUMENT_READS) continue;
      entry.busy = true;
      entry.reads += 1;
      pending.push(readDocument(tabId, arm, frame, reads, entry));
    }
    await Promise.all(pending);
  }

  return {
    loaded,

    forgetTab(tabId: number): void {
      pressReads.get(tabId)?.again?.();
      pressReads.delete(tabId);
    },
  };
}

export type EngineConfirm = ReturnType<typeof createEngineConfirm>;
