/*
 * 2026-12-06 (the owner, from Chrome's Errors page: "Uncaught Error: Extension context invalidated." and "Unchecked
 * runtime.lastError: The page keeping the extension port is moved into back/forward cache, so the message channel is
 * closed."): the one wrapper of a runtime port (the worker's, the pages', the sidebar's and the content script's), and
 * the extension's own addresses worked out without asking the browser each time.
 * - A port the browser closed with a reason (the page went into the back/forward cache, the extension was reloaded)
 *   sets runtime.lastError while its onDisconnect listeners run; Chrome reports it as unchecked unless one reads it.
 *   Every listener here reads it: the close is expected, and each caller already handles it (the panel reconnects,
 *   the transfer fails over). And the port reads it itself from the moment it is wrapped, before any caller listens
 *   and after every caller stopped (the evening of 2026-12-06, the same entry again): a port no one listened to the
 *   close of (the worker's end of a page's port it only posts to, a caller that had unsubscribed) left it unread, and
 *   Chrome still listed it.
 * - Posting on a port that closed still throws ("Attempting to use a disconnected port object"): each caller catches
 *   it and learns from it that the port is gone (the engine's bridge opens a new one, the reports drop the watcher, the
 *   transfer ends). Disconnecting one whose extension is gone throws too, and tells no one anything: that is dropped.
 * - runtime.getURL throws once the extension's context is invalidated (the extension reloaded or updated while the
 *   sidebar stayed on a page), and the panel works out its links as it draws: the address is read once, as the
 *   platform is made, so a sidebar left behind draws (and then learns it is gone) rather than throwing in its render.
 */
import { browser } from 'wxt/browser';
import type { PortLike, Sender } from './types';

type RawPort = ReturnType<typeof browser.runtime.connect>;

/** Marks the browser's reason for a close as read (module header). */
function readLastError(): void {
  try {
    void browser.runtime?.lastError;
  } catch {
    // The extension's context is gone: there is no error to read.
  }
}

export function wrapPort(port: RawPort, sender?: Sender): PortLike {
  // Read whoever else listens (the module header): Chrome reports it unless some listener of the close reads it.
  port.onDisconnect.addListener(readLastError);
  return {
    name: port.name,
    ...(sender === undefined ? {} : { sender }),
    post: (message) => port.postMessage(message),
    onMessage(cb) {
      const listener = (message: unknown) => cb(message);
      port.onMessage.addListener(listener);
      return () => port.onMessage.removeListener(listener);
    },
    onDisconnect(cb) {
      const listener = () => {
        readLastError();
        cb();
      };
      port.onDisconnect.addListener(listener);
      return () => port.onDisconnect.removeListener(listener);
    },
    disconnect() {
      try {
        port.disconnect();
      } catch {
        // Already gone with the extension's context.
      }
    },
  };
}

/** The extension's own address for `path` (as runtime.getURL gives it), worked out from its root, read once here;
 *  '#' for every path where even that could not be read (module header). */
export function extensionUrls(): (path: string) => string {
  let root: string | null;
  try {
    root = browser.runtime.getURL('/' as never);
  } catch {
    root = null;
  }
  return (path) => (root === null ? '#' : `${root.replace(/\/$/, '')}/${path.replace(/^\//, '')}`);
}
