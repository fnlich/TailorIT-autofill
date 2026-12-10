/*
 * What the review panel asks of a tab's frames. panel/fill starts every registered frame of the tab that has a form;
 * the toolbar's continue and cancel reach the frames that reported; focus and describe go to the one frame that holds
 * the field. describe's option labels pass straight through to the panel: never stored, never logged. panel/open, sent
 * from a content script's trusted launcher click, opens the side panel for that tab (see openSidePanel).
 *
 * v3 Phase 3: Skip (panel/skip) goes to the one frame that holds the field, as run/skip, and that frame gives up the
 * write it is making of that field, if it is; a key, never a value.
 *
 * v3 Phase 4: the side panel's "Continue to the next page" and "Submit application" (panel/press, sent from the
 * person's click in the side panel, an extension page no page can script) go to the one frame whose report offers that
 * button, as run/press; the frame presses its adapter's own Next or Submit, and nothing else, if its step still offers
 * it (src/content/press.ts). Never to a frame whose report does not offer it: a report the run sent at rest says what
 * its step offers (FrameReport.buttons). The frame's answer (its outcome) passes through.
 *
 * v4 (docs/SPEC-AMENDMENTS.md §13): panel/fill {signIn: true} is "Sign up & Autofill": the tab is granted Sign-in Auto for one run
 * (background/sign-up.ts, PanelDeps.signUp) before its frames hear run/start {signIn: true}. Where no frame of the tab
 * has a form but its application frame shows an account wall or a choice of how to apply (frames.ts wallFrameOf), that
 * frame hears run/start (it signs in there, or presses the adapter's declared entry), and the tab's next form is
 * started once it says hello. A plain panel/fill ends any grant the tab held. The v4 review (M1): the grant is given for
 * the tab's application frame as it is now (wallFrameOf: its origin, and its application key where it has one), so it
 * holds for that site alone (sign-up.ts). v5 p2-fill: and where it shows a posting whose adapter offers its own Apply
 * (frame/wall's `entry`), that frame presses it, and the tab's next form is started the same way.
 * jr6 apply F3a (APPLYPLAN §1 D2-D3, §5 F3a items 1 and 6): Autofill on a page with no form reaches the tab's
 * application frame whatever it told (it looks again, waits for a late Apply, presses it or says why not). Where that
 * frame shows a wall or a choice the grant is given at once, as before; anywhere else it is a pending entry grant, armed
 * only by that frame's entry/pressed (sign-up.ts). A plain Autofill while an armed grant waits for its form at the same
 * origin and application keeps it (apply-c-new-1). The panel's Cancel also reaches the application frame while it
 * says it is entering, and ends a pending or armed entry grant of the tab.
 * The policy card's decision has its own message, addressed to one frame: panel/policyDecision becomes
 * run/policyDecision for that frame only, and only while its report says its run waits at policy-notice. Continue
 * never stands in for Fill anyway: with one frame at the policy card and another at a CAPTCHA pause, the toolbar's
 * Continue resumes the pause and leaves the card waiting for the person's own decision.
 */
import { answerSchema, ok, refuse, type Answer } from '../messaging/envelope';
import {
  DoneAnswerSchema, FieldDescribeAnswerSchema, PressAnswerSchema, type PageMessage, type PressAnswer,
} from '../messaging/schemas';
import type { WorkerPlatform } from '../platform/types';
import { log } from '../shared/log';
import { framesOfTab, wallFrameOf, type FrameEntry } from './frames';
import type { FramePlace, Grant, GrantPlace } from './sign-up';
import type { Reports } from './reports';

type Of<T extends PageMessage['type']> = Extract<PageMessage, { type: T }>;
type FieldDescription = { options: Array<{ index: number; label: string }> };

/** The autofill engine (background/engine/service.ts): the reference's site fillers, which fill a tab's frames they own
 *  in place of the content script's run. */
export interface PanelEngine {
  /** The tab's frames a reference filler owns, and how many of them it started itself (every owned frame but those in
   *  `except`, whose content script runs the fill: its steps filled by the engine, its Next and Submit the reference's);
   *  null when it owns none (the content script fills then). */
  fill(tabId: number, except?: ReadonlySet<number>): Promise<{ owned: number[]; started: number } | null>;
  cancel(tabId: number): number;
  skip(tabId: number, frameId: number): boolean;
  /** An engine run the press started fills the frame (the panel's Stop tells it, not the frame's content script). */
  owns(tabId: number, frameId: number): boolean;
  /** A content run's engine step fills the frame (Skip reaches the filler; Stop still reaches the run). */
  stepping?(tabId: number, frameId: number): boolean;
}

/** What the panel's handlers need. */
export interface PanelDeps {
  /** The autofill engine: tried first on every Autofill (a dry run and Sign up & Autofill excepted). */
  engine?: PanelEngine;
  platform: Pick<WorkerPlatform, 'tabs' | 'sidePanel' | 'storage'>;
  reports: Reports;
  connected(): Promise<boolean>;
  /** Checks, in the background, that the tab's frames are still there; what it removes reaches the panel port. */
  check?(tabId: number): void;
  /** v4: grants the tab Sign up & Autofill and/or the start of its next form (sign-up.ts), for the frame `place` names
   *  (the v4 review, M1: the tab's application frame now; jr6 apply F3a: the document run/start goes to), its frames
   *  told the settings as they act then; a grant of nothing, or with no place, ends the tab's grant. */
  signUp?(tabId: number, grant: Grant, place: (GrantPlace & { documentId?: string | null }) | null): Promise<void>;
  /** jr6 apply F3a (apply-c-new-1): a plain Autofill at `frame` while an armed entry grant of the tab waits for its form
   *  there keeps that grant (sign-up.ts keep): answers whether it did. */
  keepEntry?(tabId: number, frame: FramePlace): boolean;
  /** jr6 apply F3a: the panel's Cancel ends a pending or armed entry grant of the tab (sign-up.ts endEntry). */
  endEntry?(tabId: number): Promise<void>;
}

const targetOf = (frame: FrameEntry) =>
  frame.documentId === null ? { frameId: frame.frameId } : { frameId: frame.frameId, documentId: frame.documentId };

/**
 * Opens the side panel for the tab whose launcher was clicked. It calls sidePanel.open before anything is awaited,
 * because the browser counts the click as the person's gesture only until the handler first yields.
 */
export function openSidePanel(platform: Pick<WorkerPlatform, 'sidePanel'>, tabId: number): Promise<Answer<Record<string, never>>> {
  const opening = platform.sidePanel.open(tabId);
  return opening.then(
    () => {
      log('panel.opened');
      return ok({});
    },
    () => {
      log('panel.open-failed');
      return refuse('unavailable');
    },
  );
}

/** The handlers of the panel/* page messages. */
export function createPanelHandlers(deps: PanelDeps) {
  const { platform } = deps;

  /** Sends one message to each frame; answers how many it reached. */
  async function sendTo(tabId: number, frames: FrameEntry[], message: unknown): Promise<number> {
    const reached = await Promise.all(frames.map(async (frame) => {
      try {
        await platform.tabs.sendToFrame(tabId, message, targetOf(frame));
        return true;
      } catch {
        log('frame.unreachable');
        return false;
      }
    }));
    const count = reached.filter(Boolean).length;
    log('panel.sent', { frames: count });
    return count;
  }

  /** The tab's frames that sent a report: the ones running a fill. */
  async function reportingFrames(tabId: number): Promise<FrameEntry[]> {
    const reporting = new Set((await deps.reports.ofTab(tabId)).map((report) => report.frameId));
    return (await framesOfTab(platform.storage.session, tabId)).filter((frame) => reporting.has(frame.frameId));
  }

  async function frameOf(tabId: number, frameId: number): Promise<FrameEntry | null> {
    return (await framesOfTab(platform.storage.session, tabId)).find((frame) => frame.frameId === frameId) ?? null;
  }

  return {
    // Each button then checks the tab's frames (v2): a tab that moved on to a page without our script says no hello,
    // and the check is what tells the panel its strip is stale.
    async fill(message: Of<'panel/fill'>): Promise<Answer<{ frames: number }>> {
      if (!(await deps.connected())) return refuse('not_connected');
      const all = await framesOfTab(platform.storage.session, message.tabId);
      const forms = all.filter((frame) => frame.hasForm);
      // jr6 apply F3a (D2, AF-2): a page with no form: its application frame alone, whatever it told (a wall, a choice
      // of how to apply, the site's own Apply, or nothing yet: it looks again, waits for a late Apply, presses it or
      // says why not), and the tab's next form is started once it shows (module header).
      const application = wallFrameOf(all);
      // The autofill engine: a frame a reference site filler owns is filled by that filler (engine/README.md). A frame
      // whose content script shows the form runs the fill itself (run/start below): its run attaches the engine, which
      // fills its steps, and its Next, Submit and confirmation are the reference's (content/engine-nav.ts). Any other
      // frame the engine owns, it fills on its own. Not at a page whose application frame shows a way in and no form
      // (the posting's own Apply, a choice of how to apply, a wall): its entry is pressed below, and the form it leads
      // to is a run whose steps the engine fills.
      const atEntry = forms.length === 0 && application !== null && (application.wall !== undefined
        || application.choice === true || application.entry === true || application.entering === true);
      if (deps.engine !== undefined && !message.dryRun && message.signIn !== true && !atEntry) {
        const own = new Set(forms.map((frame) => frame.frameId));
        // 2026-12-10 (iCIMS FX4): an iCIMS frame the content script reads as the application (its gate, a step, an
        // IForm leaf its chain keyed) is its content run's whether or not its hello said a form yet (the gate's frame
        // may speak before its form shows, or after the wrapper reloaded itself): never the engine's own run, whose
        // iCIMS filler rests at review with nothing pressed. Its form is started as it shows (the grant below).
        const waiting = all.filter((frame) => !frame.hasForm && frame.platform === 'icims'
          && frame.applicationKey !== undefined);
        for (const frame of waiting) own.add(frame.frameId);
        const engine = await deps.engine.fill(message.tabId, own).catch(() => null);
        if (engine !== null) {
          // iCIMS FX4: the application frame that waits for its form gets it started once it shows (sign-up.ts takeFill),
          // as Autofill at a page with no form does.
          const awaited = application !== null && waiting.includes(application) ? application : null;
          if (awaited !== null) {
            await deps.signUp?.(message.tabId, { signIn: false, fill: true }, { origin: awaited.origin,
              applicationKey: awaited.applicationKey, documentId: awaited.documentId });
          }
          // Every frame that shows a form runs, as the press runs it without the engine: an owned one's steps the engine.
          const reached = forms.length === 0 ? 0 : await sendTo(message.tabId, forms, { v: 1, type: 'run/start',
            dryRun: false });
          log('panel.sent', { frames: engine.started + reached });
          deps.check?.(message.tabId);
          return ok({ frames: engine.started + reached });
        }
      }
      const target = forms.length === 0 ? application : null;
      const atWall = target !== null && (target.wall !== undefined || target.choice === true);
      const signIn = message.signIn === true && !message.dryRun;
      const fill = target !== null && !message.dryRun;
      // apply-c-new-1: a plain Autofill while an armed entry grant waits for its form here keeps that grant.
      const kept = fill && !signIn && deps.keepEntry?.(message.tabId, target) === true;
      // The v4 review (M1): the grant is for the tab's application frame as it is now, its origin and application;
      // jr6 apply F3a: at a wall or a choice at once, anywhere else pending until that frame presses the site's Apply.
      if (!kept) {
        await deps.signUp?.(message.tabId, { signIn, fill, ...(fill && !atWall ? { entry: true } : {}) },
          application === null ? null : { origin: application.origin, applicationKey: application.applicationKey,
            ...(target === null ? {} : { documentId: target.documentId }) });
      }
      const reached = await sendTo(message.tabId, target !== null ? [target] : forms, { v: 1, type: 'run/start',
        dryRun: message.dryRun, ...(signIn ? { signIn: true as const } : {}) });
      deps.check?.(message.tabId);
      return ok({ frames: reached });
    },
    async continue(message: Of<'panel/continue'>): Promise<Answer<{ frames: number }>> {
      const reached = await sendTo(message.tabId, await reportingFrames(message.tabId), { v: 1, type: 'run/continue' });
      deps.check?.(message.tabId);
      return ok({ frames: reached });
    },
    async cancel(message: Of<'panel/cancel'>): Promise<Answer<{ frames: number }>> {
      const reporting = await reportingFrames(message.tabId);
      // jr6 apply F3a (item 6): and the application frame while it presses the site's Apply or waits for what the
      // press brings (its frame/wall's `entering`, beside a wall or a choice its press drew too: the line P review,
      // revA-3 and P-B3); a pending or armed entry grant of the tab ends.
      const application = wallFrameOf(await framesOfTab(platform.storage.session, message.tabId));
      const entering = application !== null && application.entering === true
        && !reporting.some((frame) => frame.frameId === application.frameId) ? [application] : [];
      await deps.endEntry?.(message.tabId);
      const stopped = deps.engine?.cancel(message.tabId) ?? 0;
      const engineFrames = (frame: FrameEntry) => deps.engine?.owns(message.tabId, frame.frameId) === true;
      const reached = await sendTo(message.tabId, [...reporting, ...entering].filter((frame) => !engineFrames(frame)),
        { v: 1, type: 'run/cancel' });
      deps.check?.(message.tabId);
      return ok({ frames: reached + stopped });
    },
    /** The side panel's policy card: the decision for the one named frame, while its report waits at policy-notice.
     *  `expired`: that frame is not registered, its run is not at the card, or the frame says nothing waits there.
     *  `unavailable`: it did not answer, or its answer fails the schema. */
    async policyDecision(message: Of<'panel/policyDecision'>): Promise<Answer<Record<string, never>>> {
      const frame = await frameOf(message.tabId, message.frameId);
      if (frame === null) return refuse('expired');
      const waiting = (await deps.reports.ofTab(message.tabId))
        .some((report) => report.frameId === message.frameId && report.status === 'policy-notice');
      if (!waiting) return refuse('expired');
      let answer: unknown;
      try {
        answer = await platform.tabs.sendToFrame(message.tabId,
          { v: 1, type: 'run/policyDecision', decision: message.decision }, targetOf(frame));
      } catch {
        log('frame.unreachable');
        return refuse('unavailable');
      }
      const parsed = answerSchema(DoneAnswerSchema).safeParse(answer);
      if (!parsed.success) return refuse('unavailable');
      log('panel.sent', { frames: parsed.data.ok ? 1 : 0 });
      if (parsed.data.ok) return ok({});
      return refuse(parsed.data.error === 'expired' ? 'expired' : 'unavailable');
    },
    /** v3 Phase 3: Skip on the field one frame's run writes now (the side panel's, after 2 s on it): run/skip to that
     *  frame alone, which gives that one write up. `expired`: the frame is gone, or writes another field, or none. */
    async skip(message: Of<'panel/skip'>): Promise<Answer<Record<string, never>>> {
      // An engine run gives up the field it is on (the reference's own Skip), a content run's engine step's included.
      if (deps.engine?.owns(message.tabId, message.frameId) === true
        || deps.engine?.stepping?.(message.tabId, message.frameId) === true) {
        return deps.engine.skip(message.tabId, message.frameId) ? ok({}) : refuse('expired');
      }
      const frame = await frameOf(message.tabId, message.frameId);
      if (frame === null) return refuse('expired');
      let answer: unknown;
      try {
        answer = await platform.tabs.sendToFrame(message.tabId, { v: 1, type: 'run/skip', fieldKey: message.fieldKey },
          targetOf(frame));
      } catch {
        log('frame.unreachable');
        return refuse('unavailable');
      }
      const parsed = answerSchema(DoneAnswerSchema).safeParse(answer);
      log('panel.skip-sent', { reached: parsed.success && parsed.data.ok });
      if (!parsed.success) return refuse('unavailable');
      return parsed.data.ok ? ok({}) : refuse('expired');
    },
    /** v3 Phase 4: the panel's Next or Submit for one frame (module header), while that frame's report offers it. */
    async press(message: Of<'panel/press'>): Promise<Answer<PressAnswer>> {
      const frame = await frameOf(message.tabId, message.frameId);
      if (frame === null) return ok({ outcome: 'gone' });
      const report = (await deps.reports.ofTab(message.tabId)).find((candidate) => candidate.frameId === message.frameId);
      const buttons = report?.buttons;
      const offered = buttons !== undefined && (message.target === 'next'
        ? buttons.final === 'not-final' && buttons.next : buttons.final === 'final' && buttons.submit);
      if (!offered) return ok({ outcome: 'not-offered' });
      let answer: unknown;
      try {
        answer = await platform.tabs.sendToFrame(message.tabId, { v: 1, type: 'run/press', target: message.target,
          confirmed: message.confirmed }, targetOf(frame));
      } catch {
        log('frame.unreachable');
        return ok({ outcome: 'gone' });
      }
      const parsed = answerSchema(PressAnswerSchema).safeParse(answer);
      if (!parsed.success) return refuse('unavailable');
      if (!parsed.data.ok) return ok({ outcome: parsed.data.error === 'expired' ? 'gone' : 'refused' });
      return ok(parsed.data.data);
    },
    async focus(message: Of<'panel/focus'>): Promise<Answer<Record<string, never>>> {
      const frame = await frameOf(message.tabId, message.frameId);
      if (frame === null) return refuse('expired');
      const reached = await sendTo(message.tabId, [frame], { v: 1, type: 'field/focus', fieldKey: message.fieldKey });
      return reached === 1 ? ok({}) : refuse('unavailable');
    },
    async describe(message: Of<'panel/describe'>): Promise<Answer<FieldDescription>> {
      const frame = await frameOf(message.tabId, message.frameId);
      if (frame === null) return refuse('expired');
      let answer: unknown;
      try {
        answer = await platform.tabs.sendToFrame(message.tabId, { v: 1, type: 'field/describe', fieldKey: message.fieldKey },
          targetOf(frame));
      } catch {
        log('frame.unreachable');
        return refuse('unavailable');
      }
      // The frame answers in the envelope; its labels are page text, checked and passed on, never kept.
      const data = (answer as { ok?: unknown; data?: unknown } | undefined)?.ok === true ? (answer as { data: unknown }).data : null;
      const parsed = FieldDescribeAnswerSchema.safeParse(data);
      return parsed.success ? ok(parsed.data) : refuse('unavailable');
    },
    /** Answers at once from what is known, with the tab's page state; the frame check it sets off pushes the pruned
     *  state on the panel port. */
    async reports(message: Of<'panel/reports'>) {
      deps.check?.(message.tabId);
      const [reports, page] = await Promise.all([deps.reports.ofTab(message.tabId), deps.reports.page(message.tabId)]);
      // v2.0 fix wave (REQ-1): the words of TailorIT's AI's refusal the tab's shown run met.
      const aiNotice = deps.reports.aiNoticeOf?.(message.tabId, reports) ?? null;
      return ok({ tabId: message.tabId, reports, page, ...(aiNotice === null ? {} : { aiNotice }) });
    },
  };
}

/** The panel/* handlers, as index.ts wires them. */
export type PanelHandlers = ReturnType<typeof createPanelHandlers>;
