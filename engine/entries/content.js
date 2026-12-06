// The engine's driver in a page frame: what the reference's own in-page app did to run its fillers
// (hooks/useStartAutofill.js, contents/shared/helper-app.js), with the extension's panel in its place. The worker
// (src/background/engine) injects this bundle into a tab's frames when the person presses Autofill, asks each frame
// whether a reference site filler owns it, starts the ones that do, and hears their progress; this file does nothing
// else. The site fillers themselves (engine/ref/contents/sites/*) are the reference's, unchanged.
//
// Which frame fills is the reference's rule (helper-app.js getAutofillInstance): the top frame on a supported site, or
// a frame whose own address is a supported ATS form (an iframe-embedded application). Each such frame runs its filler's
// fillForm itself, as the reference did on its top frame and on the iframe it signalled.
import factoryModule from '~contents/crawler/factory';
import { getTargetName } from '~contents/crawler/target';
import { CancelledError } from '~contents/methods/cancellation';
import { checkSupportDomain, checkSupportIframeSrc, shouldSkipAutofillIframeSrc } from '~core/utils';
import { setAutofillInstance, jobId as initialJobId } from '~contents';
import { useAutofillInfoStore } from '~store/autofillInfo';
import { useProfileStore } from '~store/profile';
import { listen, onReconnect, post } from '../shims/runtime.js';
import { createNavigation } from './navigation.js';

const DRIVER_KEY = Symbol.for('tailorit-autofill.engine');
const GET_AUTOFILL_INSTANCE_KEY = '__tailoritGetAutofillInstance';
const PROGRESS_EVERY_MS = 300;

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
    return isTop() ? !!checkSupportDomain()
      : !!checkSupportIframeSrc(window.location.href) && !shouldSkipAutofillIframeSrc(window.location.href);
  } catch (error) {
    console.warn('[tia-engine] support check failed', error);
    return false;
  }
}

function startDriver() {
  const factory = factoryModule && factoryModule.default ? factoryModule.default : factoryModule;
  let instance = null;
  let instanceUrl = '';
  let run = null;

  function getInstance() {
    // A single-page application that moved to another posting gets a new filler, as a reloaded page would.
    if (instance && instanceUrl !== window.location.href && !run) instance = null;
    if (!instance && frameFills()) {
      instance = factory.create() || null;
      instanceUrl = window.location.href;
      if (instance) {
        if (initialJobId) instance.currentJobId = initialJobId;
        setAutofillInstance(instance);
      }
    }
    return instance;
  }
  globalThis[GET_AUTOFILL_INSTANCE_KEY] = getInstance;

  function probe() {
    let site = null;
    try {
      site = getTargetName() || null;
    } catch {
      site = null;
    }
    return { site: typeof site === 'string' ? site.slice(0, 80) : null, top: isTop(), fills: frameFills(),
      url: window.location.href.slice(0, 4096), running: !!run };
  }

  listen((message) => {
    if (message.kind !== 'cmd') return;
    if (message.cmd === 'probe') post({ kind: 'event', event: 'probe', ref: message.ref, data: probe() });
    else if (message.cmd === 'support') post({ kind: 'event', event: 'support', ref: message.ref, data: support(message.urls) });
    else if (message.cmd === 'start') start(message);
    else if (message.cmd === 'cancel') cancel(message.runId);
    else if (message.cmd === 'skip') skip(message.runId);
  });
  // The worker learns of this frame at once (its port is open), so it can ask without waiting; and again on every new
  // port after the browser stopped the worker.
  post({ kind: 'event', event: 'ready', data: probe() });
  onReconnect(() => post({ kind: 'event', event: 'ready', data: probe() }));

  async function start(message) {
    const { runId } = message;
    const filler = getInstance();
    if (!filler) {
      post({ kind: 'event', event: 'done', runId, data: { outcome: 'not-supported', snapshot: emptySnapshot() } });
      return;
    }
    if (run) {
      post({ kind: 'event', event: 'done', runId, data: { outcome: 'busy', snapshot: snapshotOf(filler) } });
      return;
    }
    // The person's autofill information, where the reference's in-page app kept it (store/autofillInfo.js and
    // store/profile.js), for the fillers that read those stores rather than ask.
    if (message.autofillInfo && typeof message.autofillInfo === 'object') primeStores(message.autofillInfo);
    // What the reference's resume store put on the filler before a run (store/resume.js updateAutofillInstance).
    if (message.resumeInfo !== undefined) filler.resumeInfo = message.resumeInfo;
    filler.disableUploadResume = !!message.disableUploadResume;
    if (message.coverLetter !== undefined) filler.coverLetter = message.coverLetter;
    if (message.jobId) filler.currentJobId = message.jobId;

    const controller = new AbortController();
    run = { runId, controller, last: '' };
    const send = (final) => {
      const snapshot = snapshotOf(filler);
      const text = JSON.stringify(snapshot);
      if (!final && text === run?.last) return;
      if (run) run.last = text;
      post({ kind: 'event', event: 'progress', runId, data: snapshot });
    };
    const timer = setInterval(() => send(false), PROGRESS_EVERY_MS);
    post({ kind: 'event', event: 'started', runId, data: probe() });
    let outcome = 'done';
    let result = null;
    let detail = '';
    try {
      result = await filler.fillForm(false, controller.signal, () => !controller.signal.aborted);
      if (controller.signal.aborted) outcome = 'cancelled';
    } catch (error) {
      if (error instanceof CancelledError || controller.signal.aborted) outcome = 'cancelled';
      else {
        outcome = 'failed';
        detail = String(error && error.message ? error.message : error).slice(0, 300);
        console.error('[tia-engine] fill failed', error);
      }
    } finally {
      clearInterval(timer);
    }
    const snapshot = snapshotOf(filler);
    run = null;
    post({ kind: 'event', event: 'done', runId, data: { outcome, result: summaryOf(result), detail, snapshot } });
  }

  function cancel(runId) {
    if (!run || (runId && run.runId !== runId)) return;
    run.controller.abort();
    try {
      if (instance && typeof instance.cancel === 'function') instance.cancel();
      else if (instance && typeof instance.cancelAutoFill === 'function') instance.cancelAutoFill();
    } catch (error) {
      console.warn('[tia-engine] cancel failed', error);
    }
  }

  function skip(runId) {
    if (!run || (runId && run.runId !== runId)) return;
    try {
      if (instance && typeof instance.skip === 'function') instance.skip();
    } catch (error) {
      console.warn('[tia-engine] skip failed', error);
    }
  }

  // The reference's navigation (navigation.js), for the extension's own run in this frame: it shares this isolated
  // world, so it reads it here synchronously (src/content/engine-nav.ts), only while the frame is the engine's.
  const navigation = createNavigation();
  return { getInstance, probe, fills: frameFills, nav: navigation, version: 1,
    announce: () => post({ kind: 'event', event: 'ready', data: probe() }) };
}

function primeStores(autofillInfo) {
  try {
    useAutofillInfoStore.setState({ autofillInfo, country: autofillInfo.location?.country ?? '',
      city: autofillInfo.location?.city ?? '', autoUpdate: true, revision: null });
  } catch (error) {
    console.warn('[tia-engine] autofill information store unavailable', error);
  }
  try {
    const state = useProfileStore.getState();
    if (typeof state.setUserProfile === 'function') state.setUserProfile({ step: 5, profile: autofillInfo });
  } catch (error) {
    console.warn('[tia-engine] profile store unavailable', error);
  }
}

/** Which of a tab's frame addresses are an ATS form the reference fills inside its iframe (helper-app.js: the iframe
 *  whose src checkSupportIframeSrc accepts, never one shouldSkipAutofillIframeSrc names). Asked of the top frame. */
function support(urls) {
  return (Array.isArray(urls) ? urls : []).map((url) => {
    try {
      return typeof url === 'string' && !!checkSupportIframeSrc(url) && !shouldSkipAutofillIframeSrc(url);
    } catch {
      return false;
    }
  });
}

function emptySnapshot() {
  return { fields: [], filled: [], missing: [], current: null, sections: [] };
}

function labelsOf(list) {
  return Array.isArray(list)
    ? list.filter((item) => typeof item === 'string').slice(0, 1000).map((item) => item.slice(0, 300)) : [];
}

/** What the filler's progress holds now: the reference's ProgressTracker (BaseFiller) or, for the older fillers
 *  (crawler/newBase.js AutoFillBase), the same lists on the filler itself. Labels and statuses only. */
function snapshotOf(filler) {
  const status = filler && filler.progressTracker && filler.progressTracker.fieldStatus
    ? filler.progressTracker.fieldStatus
    : filler || {};
  const required = Array.isArray(status.fieldRequiredStatus) ? status.fieldRequiredStatus : [];
  const sections = Array.isArray(status.sectionResults) ? status.sectionResults : [];
  return {
    fields: required.filter((item) => item && typeof item.label === 'string').slice(0, 500)
      .map((item) => ({ label: item.label.slice(0, 300), required: !!item.required })),
    filled: labelsOf(status.filledFields),
    missing: labelsOf(status.missingFields),
    current: typeof status.currentField === 'string' ? status.currentField.slice(0, 300) : null,
    sections: sections.filter((section) => section && typeof section === 'object').slice(0, 20).map((section) => ({
      type: String(section.type || '').slice(0, 40),
      label: String(section.label || '').slice(0, 300),
      rows: (Array.isArray(section.rows) ? section.rows : []).slice(0, 100).map((row) => ({
        title: typeof row.title === 'string' ? row.title.slice(0, 300) : '',
        status: String(row.status || '').slice(0, 20),
      })),
    })),
  };
}

/** fillForm's result as the reference returns it: the filled and missing lists, or an error code. */
function summaryOf(result) {
  if (result === null || result === undefined) return null;
  if (typeof result === 'number' || typeof result === 'string' || typeof result === 'boolean') return result;
  if (typeof result === 'object') {
    return { filled: labelsOf(result.filledFields).length, missing: labelsOf(result.missingFields).length };
  }
  return null;
}
