// The engine's one line to the extension's worker: a port named "tia-engine" (src/background/engine/bridge.ts). The
// vendored modules' sendToBackground (plasmo-messaging.js) asks through it, and the driver (entries/content.js) hears
// the worker's commands on it. A worker the browser stopped drops the port; the next message opens a new one.
const PORT_NAME = 'tia-engine';
let port = null;
let seq = 0;
const pending = new Map();
const listeners = new Set();
const reconnects = new Set();
const RECONNECT_MS = 1000;
/** A worker that keeps closing the port at once (it does not know this frame) is not asked again after this many. */
const MAX_REFUSALS = 5;
let refusals = 0;

function contextError() {
  return new Error('Extension context invalidated.');
}

/** 2026-12-06: the browser's reason for a close (the page went into the back/forward cache, the extension reloaded),
 *  read so Chrome does not report it as an unchecked runtime.lastError: the close is expected and handled below. */
function readLastError() {
  try {
    void globalThis.chrome?.runtime?.lastError;
  } catch {
    // The extension's context is gone: there is no error to read.
  }
}

function connect() {
  if (!globalThis.chrome?.runtime?.id) throw contextError();
  const next = chrome.runtime.connect({ name: PORT_NAME });
  let heard = false;
  next.onMessage.addListener((message) => {
    if (!message || typeof message !== 'object') return;
    heard = true;
    refusals = 0;
    if (message.kind === 'res') {
      const waiter = pending.get(message.id);
      if (!waiter) return;
      pending.delete(message.id);
      if (message.error) waiter.reject(new Error(String(message.error)));
      else waiter.resolve(message.data);
      return;
    }
    for (const listener of listeners) {
      try {
        listener(message);
      } catch (error) {
        console.error('[tia-engine] listener failed', error);
      }
    }
  });
  next.onDisconnect.addListener(() => {
    readLastError();
    if (port === next) port = null;
    // 2026-12-08: a worker the browser stopped fails what was asked of it; an extension that is gone leaves it unanswered
    // (request), so nothing the reference awaits throws on the page it left.
    const went = alive();
    for (const [, waiter] of pending) if (went) waiter.reject(new Error('The extension worker went away.'));
    pending.clear();
    // A frame that listens (the driver) opens a new port once the worker is back, and says so (onReconnect).
    if (!heard) refusals += 1;
    if (listeners.size > 0 && refusals < MAX_REFUSALS) setTimeout(reopen, RECONNECT_MS * (refusals + 1));
  });
  port = next;
  return next;
}

function reopen() {
  if (port || listeners.size === 0) return;
  try {
    connect();
  } catch {
    return;
  }
  for (const callback of reconnects) {
    try {
      callback();
    } catch (error) {
      console.error('[tia-engine] reconnect listener failed', error);
    }
  }
}

/** Called each time the port opens again after the worker dropped it. */
export function onReconnect(callback) {
  reconnects.add(callback);
  return () => reconnects.delete(callback);
}

/** Whether this frame's extension is still there: false once it was reloaded, updated or removed, when every call to it
 *  throws "Extension context invalidated.". */
export function alive() {
  try {
    return !!globalThis.chrome?.runtime?.id;
  } catch {
    return false;
  }
}

/** Sends `message` to the worker; false where the extension is gone (alive), when nothing can hear it. 2026-12-07 (the
 *  owner's error page: "Uncaught Error: Extension context invalidated."): such a message is dropped, never thrown from
 *  the driver's progress timer. */
export function post(message) {
  if (!port && !alive()) return false;
  const open = port ?? connect();
  try {
    open.postMessage(message);
    return true;
  } catch (error) {
    // 2026-12-06: a port the browser closed before its onDisconnect ran: dropped, and the next message opens a new one.
    if (port === open) port = null;
    if (!alive()) return false;
    throw error;
  }
}

/** Asks the worker `name` with `body` and resolves its answer (one of the reference's background messages). 2026-12-08
 *  (the owner's error page: "Uncaught (in promise) Error: Extension context invalidated.", on Rippling and Greenhouse):
 *  where the extension is gone it never answers. The reference awaits most of its asks without a catch (its Submit
 *  tracking, its field progress), and a page the extension left has nothing to do with an answer or a failure. */
export function request(name, body) {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    try {
      if (post({ kind: 'req', id, name, body: body === undefined ? null : body })) return;
      pending.delete(id);
    } catch (error) {
      pending.delete(id);
      if (alive()) reject(error);
    }
  });
}

/** Hears the worker's commands (anything but an answer). Opens the port if it is not open yet, and the extension is
 *  still there. */
export function listen(listener) {
  listeners.add(listener);
  if (!port && alive()) connect();
  return () => listeners.delete(listener);
}
