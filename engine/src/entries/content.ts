// The engine's driver in a page frame: what the reference's own in-page app did to run its fillers
// (hooks/useStartAutofill.js, contents/shared/helper-app.js), with the extension's panel in its place. The worker
// (src/background/engine) injects this bundle into a tab's frames when the person presses Autofill, asks each frame
// whether a reference site filler owns it, starts the ones that do, and hears their progress; this file does nothing
// else. The site fillers themselves (engine/src/sites/*) are the reference's, unchanged.
//
// Which frame fills is the reference's rule (helper-app.js getAutofillInstance): the top frame on a supported site, or
// a frame whose own address is a supported ATS form (an iframe-embedded application). Each such frame runs its filler's
// fillForm itself, as the reference did on its top frame and on the iframe it signalled.
import factoryModule from "../fill/crawler/factory";
import { getTargetName } from "../fill/crawler/target";
import { checkSupportDomain, checkSupportIframeSrc, shouldSkipAutofillIframeSrc } from "../core/utils";
import { setAutofillInstance, jobId as initialJobId } from "../fill/session";
import { useAutofillInfoStore } from "../store/autofill-info";
import { useProfileStore } from "../store/profile";
import { alive, listen, onReconnect, post } from "../platform/runtime";
import { createKeeper } from "../driver/keeper";
import { driverWait, fillEnd } from "../driver/fill-end";
import { createNavigation } from "../driver/navigation";
import { confirmSubmission } from "../driver/confirm";
import { DRIVER_KEY } from "../driver/presence";
import { createSelfFills } from "../driver/self-fill";
import { quietPatternChecks } from "../driver/validity";
import { PROGRESS_EVERY_MS, ENTER_WAIT_MS, ENTER_POLL_MS, ENTER_LOAD_MS, ENTER_FIND_MS, ENTRIES } from "../constants/entries";
import { GET_AUTOFILL_INSTANCE_KEY } from "../constants/fill/session";
/** The `enter` waiting for its control now, or null: a `cancel` (the panel's Cancel) ends the wait, and the control is
 *  then never pressed. */
let entering = null;

/**
 * 2026-12-06 (the owner: "Apply is not working on comeet"): the sites whose reference filler fills only an application
 * already open, and the site's own control that opens it, by the filler's site name (fill/crawler/target.ts getTargetName).
 * The person's Autofill presses it first (`enter`, asked of the top frame by the worker: src/background/engine/bridge.ts),
 * as the extension presses an Apply on the sites it reads itself (src/adapters/*: entryControl).
 * - comeet: a posting on www.comeet.com draws no application until its <button id="showApplyForm" ng-click=
 *   "state.showApplyForm = !state.showApplyForm;">Apply for this job</button> is pressed; the press draws
 *   <div id="applyFormWrapper"><iframe title="Job Application form" src="https://www.comeet.co/jobs/<company>/<id>/apply?...">
 *   in place (the public posting of that day), the frame the Comeet filler fills (sites/comeet/rules.ts
 *   isRunningInComeetIframe); its top frame waits for that frame's result (sites/comeet/index.ts doFillForm). Pressed again,
 *   the button closes the application: never pressed while the iframe shows.
 * - gohire (2026-12-07, the live check of TailorIT's API 10 platforms: the application's frame was never the engine's):
 *   a posting on jobs.gohire.io draws its application in a drawer, <iframe src="https://app.gohire.io/widget/<key>/<id>
 *   ?host=jobs.gohire.io">, once its "Apply Now" is pressed; the GoHire filler of the top frame presses it itself, but
 *   the drawn frame then holds no engine to answer it (sites/gohire/index.ts fillFormInWidgetIframe). Its control is the
 *   reference's own APPLY_BUTTON_XPATH (an <a> or <button> reading "Apply Now", or whose onclick calls apply(), the first
 *   in the document), as `xpath`.
 * - ripplehire (2026-12-07, the owner: "fix RippleHire too"): a posting, <tenant>.ripplehire.com/candidate/#detail/job/
 *   <id>, opens its application (#apply/job/<id>: its terms, then form#savecandidate) on <button type="button"
 *   id="btn-apply">. The reference's filler presses it itself only while it reads "Apply now"
 *   (sites/ripplehire/entry-navigation.ts findUniqueButton); a tenant's own words differ (Mphasis's public posting of that
 *   day: "APPLY"), and the filler then waited its 15 s and filled nothing. Pressed here by its id alone; the filler
 *   goes on from the application's step as it reads it.
 */

if (!globalThis[DRIVER_KEY]) {
  globalThis[DRIVER_KEY] = startDriver();
} else {
  // Injected again into a document that already runs the driver (the worker lost its port): the first driver says
  // `ready` again on a port of its own; this copy does nothing more.
  globalThis[DRIVER_KEY].announce?.();
}
function isTop() {
  try {
    return window.top === window.self;
  } catch {
    return false;
  }
}

/** The reference's rule for a frame that fills (helper-app.js getAutofillInstance). */
function frameFills() {
  try {
    // A subframe as the top frame's `support` reads its address (bridge.ts claim), so one injected alone (a content
    // run's step: bridge.ts claimFrame) is the engine's by the same rule.
    return isTop() ? !!checkSupportDomain() : !!checkSupportIframeSrc(window.location.href) && !shouldSkipAutofillIframeSrc(window.location.href);
  } catch (error) {
    console.warn('[tia-engine] support check failed', error);
    return false;
  }
}
function startDriver() {
  // 2026-12-08: the fillers' validity reads never compile a page's pattern Chrome cannot compile (driver/validity.ts), so
  // Chrome's "Pattern attribute value ... is not a valid regular expression" is never the extension's.
  quietPatternChecks(globalThis);
  const factory = factoryModule && (factoryModule as any).default ? (factoryModule as any).default : factoryModule;
  /** 2026-12-10 (the audit's review, B-6): whether the frame's site filler goes on by itself on a new page. */
  const continuesOnNextPage = () => {
    try {
      return typeof factory.continuesOnNextPage === 'function' && factory.continuesOnNextPage() === true;
    } catch {
      return false;
    }
  };
  let run = null;
  // 2026-12-10 (the audit's S3-02): a fill the filler begins itself while no run goes on is asked of the worker, and run
  // as the run it adopts it as (driver/self-fill.ts).
  const selfFills = createSelfFills({
    post,
    busy: () => run !== null,
    probe: () => probe(),
    adopt: (filler, message, fill) => runFill(filler, message, controller => fill(controller.signal, () => !controller.signal.aborted), true),
    decline: runId => post({
      kind: 'event',
      event: 'done',
      runId,
      data: {
        outcome: 'not-supported',
        snapshot: emptySnapshot()
      }
    }),
    // 2026-12-10 (the audit's review, B-1): refused or not answered, the fill never runs, and what its filler armed to
    // fill its next page by itself goes with it.
    drop: filler => dropContinuation(filler)
  });
  // One filler for the application's life in the document (driver/keeper.ts), made only where one fills the frame.
  const keeper = createKeeper(() => {
    if (!frameFills()) return null;
    const made = factory.create() || null;
    if (made) {
      if (initialJobId) made.currentJobId = initialJobId;
      setAutofillInstance(made);
      selfFills.hear(made);
    }
    return made;
  });
  const getInstance = keeper.get;
  globalThis[GET_AUTOFILL_INSTANCE_KEY] = getInstance;
  function probe() {
    let site = null;
    try {
      site = getTargetName() || null;
    } catch {
      site = null;
    }
    // A frame whose address names no site filler (fill/crawler/target.ts getTargetName) never gets one (factory.create), as
    // in the reference: a Google sign-in or file-picker frame whose address names the ATS page is no frame that fills.
    return {
      site: typeof site === 'string' ? site.slice(0, 80) : null,
      top: isTop(),
      fills: !!site && frameFills(),
      url: window.location.href.slice(0, 4096),
      running: !!run,
      // 2026-12-10 (the audit's review, B-6): its filler goes on by itself on a new page (the worker's wake is for it).
      continues: !!site && continuesOnNextPage()
    };
  }
  listen(message => {
    if (message.kind !== 'cmd') return;
    if (message.cmd === 'probe') post({
      kind: 'event',
      event: 'probe',
      ref: message.ref,
      data: probe()
    });else if (message.cmd === 'support') post({
      kind: 'event',
      event: 'support',
      ref: message.ref,
      data: support(message.urls)
    });else if (message.cmd === 'enter') {
      void enterOnce().then(data => post({
        kind: 'event',
        event: 'enter',
        ref: message.ref,
        data
      }));
    } else if (message.cmd === 'start') start(message);else if (message.cmd === 'cancel') {
      if (entering !== null) entering.cancelled = true;
      cancel(message.runId);
    } else if (message.cmd === 'skip') skip(message.runId);else if (message.cmd === 'adopt') selfFills.answered(message);else if (message.cmd === 'wake') {
      // 2026-12-10 (the audit's S3-02): the worker took the person's run on to this page; the frame's filler is made now,
      // as the reference made it at the page's load, and restores the continuation it saved on the page before.
      // 2026-12-10 (the audit's review, B-6): only a filler that goes on by itself on a new page: no other site's
      // filler does its page-load work (a style, a page watch) on a page the person never pressed on.
      try {
        if (continuesOnNextPage()) keeper.get();
      } catch (error) {
        console.warn('[tia-engine] wake failed', error);
      }
    } else if (message.cmd === 'confirm') {
      // 2026-12-10 (the audit's S2-01): this document is the tab's next page after a Submit the extension armed on the
      // site `site` at `armedHref`: read for the site's success rules (driver/confirm.ts), answered with a rule's id alone.
      const answer = ruleId => post({
        kind: 'event',
        event: 'confirm',
        ref: message.ref,
        data: {
          ruleId
        }
      });
      void confirmSubmission(document, message.site, message.armedHref).then(answer, () => answer(null));
    }
  });
  // The worker learns of this frame at once (its port is open), so it can ask without waiting; and again on every new
  // port after the browser stopped the worker.
  post({
    kind: 'event',
    event: 'ready',
    data: probe()
  });
  onReconnect(() => post({
    kind: 'event',
    event: 'ready',
    data: probe()
  }));
  async function start(message) {
    const {
      runId
    } = message;
    const filler = keeper.forRun(message.applicationKey, window.location.href, !!run);
    if (!filler) {
      post({
        kind: 'event',
        event: 'done',
        runId,
        data: {
          outcome: 'not-supported',
          snapshot: emptySnapshot()
        }
      });
      return;
    }
    if (run) {
      post({
        kind: 'event',
        event: 'done',
        runId,
        data: {
          outcome: 'busy',
          snapshot: snapshotOf(filler)
        }
      });
      return;
    }
    await runFill(filler, message, controller => filler.fillForm(false, controller.signal, () => !controller.signal.aborted));
  }
  /** Runs `fill` as the run `message.runId` (a `start`, or a fill its filler began itself, adopted: `own`), with what the
   *  message puts on the filler: its progress while it fills, then its end. Resolves the fill's result; an adopted
   *  fill's throw is the filler's own again once its end is said. */
  async function runFill(filler, message, fill, own = false) {
    const {
      runId
    } = message;
    // The person's autofill information, where the reference's in-page app kept it (store/autofill-info.ts and
    // store/profile.ts), for the fillers that read those stores rather than ask.
    if (message.autofillInfo && typeof message.autofillInfo === 'object') primeStores(message.autofillInfo);
    // What the reference's resume store put on the filler before a run (store/resume.ts updateAutofillInstance).
    if (message.resumeInfo !== undefined) filler.resumeInfo = message.resumeInfo;
    filler.disableUploadResume = !!message.disableUploadResume;
    if (message.coverLetter !== undefined) filler.coverLetter = message.coverLetter;
    if (message.jobId) filler.currentJobId = message.jobId;
    const controller = new AbortController();
    run = {
      runId,
      controller,
      last: ''
    };
    const send = final => {
      const snapshot = snapshotOf(filler);
      const text = JSON.stringify(snapshot);
      if (!final && text === run?.last) return;
      if (run) run.last = text;
      post({
        kind: 'event',
        event: 'progress',
        runId,
        data: snapshot
      });
    };
    const timer = setInterval(() => {
      if (alive()) {
        send(false);
        return;
      }
      // 2026-12-07: the extension went away mid-fill (reloaded, updated, removed). Nothing can see, report or stop this
      // fill now, so it stops, as the run's own fill stops with its content script.
      clearInterval(timer);
      cancel(runId);
    }, PROGRESS_EVERY_MS);
    post({
      kind: 'event',
      event: 'started',
      runId,
      data: probe()
    });
    let outcome = 'done';
    let result = null;
    let detail = '';
    let thrown = null;
    try {
      result = await fill(controller);
      if (controller.signal.aborted) outcome = 'cancelled';
    } catch (error) {
      // 2026-12-10 (wave 2): a filler that ended its own fill, nobody asking (Workday's step check once the page shows
      // another step), is 'moved', never the person's Stop (driver/fill-end.ts).
      outcome = fillEnd(error, controller.signal.aborted);
      if (outcome === 'failed') {
        detail = String(error && error.message ? error.message : error).slice(0, 300);
        console.error('[tia-engine] fill failed', error);
      }
      thrown = {
        error
      };
    } finally {
      clearInterval(timer);
    }
    const snapshot = snapshotOf(filler);
    run = null;
    post({
      kind: 'event',
      event: 'done',
      runId,
      data: {
        outcome,
        result: summaryOf(result),
        detail,
        snapshot
      }
    });
    if (own && thrown !== null) throw thrown.error;
    return result;
  }
  function cancel(runId) {
    // 2026-12-10 (the audit's review, B-1): the worker's cancel with no fill going on here (the run ended, or none was
    // this frame's: the person's Stop or Cancel on the tab, the agent letting it go) drops what the filler armed to
    // fill its next page by itself, so nothing that run began goes on after it. Another run's stop is not this one's.
    if (!run) {
      dropContinuation(keeper.current());
      return;
    }
    if (runId && run.runId !== runId) return;
    run.controller.abort();
    try {
      const instance = keeper.current();
      // The filler's own cancel, which drops its armed continuation too (the sites' `cancel`).
      if (instance && typeof instance.cancel === 'function') instance.cancel();else if (instance && typeof instance.cancelAutoFill === 'function') instance.cancelAutoFill();
    } catch (error) {
      console.warn('[tia-engine] cancel failed', error);
    }
  }
  function skip(runId) {
    if (!run || runId && run.runId !== runId) return;
    try {
      const instance = keeper.current();
      if (instance && typeof instance.skip === 'function') instance.skip();
    } catch (error) {
      console.warn('[tia-engine] skip failed', error);
    }
  }

  // The reference's navigation (driver/navigation.ts), for the extension's own run in this frame: it shares this isolated
  // world, so it reads it here synchronously (src/content/engine-nav.ts), only while the frame is the engine's.
  const navigation = createNavigation();
  return {
    getInstance,
    probe,
    fills: frameFills,
    nav: navigation,
    // 2026-12-10 (the audit's S3-02): whether no fill runs now (driver/presence.ts driverIdle).
    idle: () => run === null,
    version: 1,
    announce: () => post({
      kind: 'event',
      event: 'ready',
      data: probe()
    })
  };
}
function shown(element) {
  if (!(element instanceof window.HTMLElement) || !element.isConnected) return false;
  const box = element.getBoundingClientRect();
  if (box.width <= 0 || box.height <= 0) return false;
  const style = window.getComputedStyle(element);
  return style.visibility !== 'hidden' && style.display !== 'none';
}

/** The first element an XPath names in the document (an entry's `xpath`), or null; never a throw. */
function firstByXpath(xpath) {
  try {
    return document.evaluate(xpath, document, null, window.XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
  } catch {
    return null;
  }
}
/** 2026-12-10 (wave 2): worker-timed while the document is hidden (driver/fill-end.ts driverWait). */
function wait(ms) {
  return driverWait(ms);
}

/** The application its press drew, once its document loaded (or ENTER_LOAD_MS after it was drawn). */
function loaded(frame) {
  return new Promise(resolve => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      frame.removeEventListener('load', finish);
      resolve();
    };
    frame.addEventListener('load', finish);
    setTimeout(finish, ENTER_LOAD_MS);
  });
}

/** One `enter` at a time: one asked while another goes on answers as that one does, since two would press the control
 *  twice (a second press closes Comeet's application). */
function enterOnce() {
  if (entering === null) {
    const ticket = {
      cancelled: false,
      done: null
    };
    ticket.done = enter(ticket).finally(() => {
      if (entering === ticket) entering = null;
    });
    entering = ticket;
  }
  return entering.done;
}

/**
 * Opens the application where the page's site is in ENTRIES (see there): in the top frame alone, while no run goes on
 * and the application is not drawn yet, waits ENTER_FIND_MS at most for the site's control to be drawn (shown and
 * enabled), presses it once and waits ENTER_WAIT_MS at most for the application to be drawn and load. A cancel while it
 * waits for the control ends the wait, unpressed (`ticket.cancelled`). `pressed`: the control was pressed; `open`: the
 * application shows.
 */
async function enter(ticket) {
  const none = {
    pressed: false,
    open: false
  };
  if (!isTop()) return none;
  let site = null;
  try {
    site = getTargetName() || null;
  } catch {
    site = null;
  }
  const entry = typeof site === 'string' && Object.prototype.hasOwnProperty.call(ENTRIES, site) ? ENTRIES[site] : null;
  if (entry === null) return none;
  const application = () => document.querySelector(entry.open);
  const controlOf = () => entry.xpath ? firstByXpath(entry.xpath) : document.querySelector(entry.control);
  let control = null;
  for (let waited = 0;; waited += ENTER_POLL_MS) {
    if (application() !== null) return {
      pressed: false,
      open: true
    };
    if (ticket.cancelled || globalThis[DRIVER_KEY]?.probe?.().running === true) return none;
    control = controlOf();
    if (shown(control) && !control.disabled) break;
    if (waited >= ENTER_FIND_MS) return none;
    await wait(ENTER_POLL_MS);
  }
  control.click();
  for (let waited = 0; waited < ENTER_WAIT_MS; waited += ENTER_POLL_MS) {
    const frame = application();
    if (frame !== null) {
      if (frame instanceof window.HTMLIFrameElement) await loaded(frame);
      return {
        pressed: true,
        open: true
      };
    }
    await wait(ENTER_POLL_MS);
  }
  return {
    pressed: true,
    open: false
  };
}
function primeStores(autofillInfo) {
  try {
    useAutofillInfoStore.setState({
      autofillInfo,
      country: autofillInfo.location?.country ?? '',
      city: autofillInfo.location?.city ?? '',
      autoUpdate: true,
      revision: null
    });
  } catch (error) {
    console.warn('[tia-engine] autofill information store unavailable', error);
  }
  try {
    const state = useProfileStore.getState();
    if (typeof state.setUserProfile === 'function') state.setUserProfile({
      step: 5,
      profile: autofillInfo
    });
  } catch (error) {
    console.warn('[tia-engine] profile store unavailable', error);
  }
}

/** Which of a tab's frame addresses are an ATS form the reference fills inside its iframe (helper-app.js: the iframe
 *  whose src checkSupportIframeSrc accepts, never one shouldSkipAutofillIframeSrc names). Asked of the top frame. */
function support(urls) {
  return (Array.isArray(urls) ? urls : []).map(url => {
    try {
      return typeof url === 'string' && !!checkSupportIframeSrc(url) && !shouldSkipAutofillIframeSrc(url);
    } catch {
      return false;
    }
  });
}
/**
 * 2026-12-10 (the audit's review, B-1): what a filler armed to fill its next page by itself goes (its
 * `dropContinuation`: a questionnaire's saved continuation and its Next listener, ADP's screening watch, Apple's
 * Continue listener, iCIMS's step and sign-in continuations), nothing of a fill going on stopped. Fillers with none
 * have nothing to drop.
 */
function dropContinuation(filler) {
  try {
    if (filler && typeof filler.dropContinuation === 'function') {
      void Promise.resolve(filler.dropContinuation()).catch(error => console.warn('[tia-engine] drop failed', error));
    }
  } catch (error) {
    console.warn('[tia-engine] drop failed', error);
  }
}
function emptySnapshot() {
  return {
    fields: [],
    filled: [],
    missing: [],
    current: null,
    sections: []
  };
}
function labelsOf(list) {
  return Array.isArray(list) ? list.filter(item => typeof item === 'string').slice(0, 1000).map(item => item.slice(0, 300)) : [];
}

/** What the filler's progress holds now: the reference's ProgressTracker (BaseFiller) or, for the older fillers
 *  (fill/crawler/new-base.ts AutoFillBase), the same lists on the filler itself. Labels and statuses only. */
function snapshotOf(filler) {
  const status = filler && filler.progressTracker && filler.progressTracker.fieldStatus ? filler.progressTracker.fieldStatus : filler || {};
  const required = Array.isArray(status.fieldRequiredStatus) ? status.fieldRequiredStatus : [];
  const sections = Array.isArray(status.sectionResults) ? status.sectionResults : [];
  return {
    fields: required.filter(item => item && typeof item.label === 'string').slice(0, 500).map(item => ({
      label: item.label.slice(0, 300),
      required: !!item.required
    })),
    filled: labelsOf(status.filledFields),
    missing: labelsOf(status.missingFields),
    current: typeof status.currentField === 'string' ? status.currentField.slice(0, 300) : null,
    sections: sections.filter(section => section && typeof section === 'object').slice(0, 20).map(section => ({
      type: String(section.type || '').slice(0, 40),
      label: String(section.label || '').slice(0, 300),
      // Each row as the reference's panel listed it (components/AutoFillRuleGroup.js SectionResultDetails): its place,
      // its title, and its fields' labels, statuses and whether each is required; never a field's value.
      rows: (Array.isArray(section.rows) ? section.rows : []).filter(row => row && typeof row === 'object').slice(0, 100).map(row => ({
        ...(Number.isInteger(row.index) && row.index >= 0 && row.index <= 999 ? {
          index: row.index
        } : {}),
        title: typeof row.title === 'string' ? row.title.slice(0, 300) : '',
        status: String(row.status || '').slice(0, 20),
        fields: (Array.isArray(row.fields) ? row.fields : []).filter(field => field && typeof field.label === 'string').slice(0, 60).map(field => ({
          label: field.label.slice(0, 300),
          status: String(field.status || '').slice(0, 20),
          ...(typeof field.required === 'boolean' ? {
            required: field.required
          } : {})
        }))
      }))
    }))
  };
}

/** fillForm's result as the reference returns it: the filled and missing lists, or an error code. */
function summaryOf(result) {
  if (result === null || result === undefined) return null;
  if (typeof result === 'number' || typeof result === 'string' || typeof result === 'boolean') return result;
  if (typeof result === 'object') {
    return {
      filled: labelsOf(result.filledFields).length,
      missing: labelsOf(result.missingFields).length
    };
  }
  return null;
}
