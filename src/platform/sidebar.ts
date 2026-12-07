/*
 * v5 p1-shell (PLAN decision 1): the sidebar's transport. The sidebar draws the side panel's views (src/ui/panel) in the
 * tab's top frame, inside the content script's closed shadow root, and they ask the worker what they ask from Chrome's
 * side panel, through the same PagePlatform: here over that frame's content channel (runtime.sendMessage and
 * runtime.connect from the extension's isolated world), which the worker takes for the sidebar's own messages alone
 * (background/senders.ts SIDEBAR_PAGE_MESSAGES, sidebarMayAsk) while the panel shows on the page.
 * - The tab is fixed: the one the worker named in sidebar/load's answer. activeTabId answers it; the sidebar never
 *   follows another tab, and hears no tab change (its document is the tab's page: a new page is a new sidebar).
 * - A page has no Chrome tabs or permissions API: no tab event reaches it (the `panel` port carries every change), and
 *   no host permission is asked for from the page.
 * - Links to the extension's own pages cannot open from a page (they are not web-accessible); the sidebar sends
 *   sidebar/options instead (content/ui/sidebar.ts), so getURL is only what its links name.
 */
import { browser } from 'wxt/browser';
import { asOpened } from '../shared/sidebar';
import { extensionUrls, wrapPort } from './port'; // 2026-12-06
import type { PagePlatform, SendFailure } from './types';

function sendFailure(error: unknown): SendFailure {
  const message = error instanceof Error ? error.message : String(error);
  return /context invalidated/i.test(message) ? 'context-invalidated' : 'no-receiver';
}

/** The sidebar's platform for the tab `tabId` (sidebar/load's answer); `byItself`: whether the sidebar opened by itself
 *  and the person has not used it yet (ui/sidebar/mount.tsx), asked at each message. */
export function createSidebarPlatform(tabId: number, byItself: () => boolean = () => false): PagePlatform {
  const none = () => () => undefined;
  const urls = extensionUrls();
  return {
    runtime: {
      get id() {
        return browser.runtime?.id;
      },
      async send(message) {
        try {
          return await browser.runtime.sendMessage(asOpened(message, byItself()));
        } catch (error) {
          throw sendFailure(error);
        }
      },
      connect: (name) => wrapPort(browser.runtime.connect({ name })),
      // 2026-12-06: read once (platform/port.ts): a sidebar left on a page after the extension reloaded draws its
      // links rather than throwing in its render ("Extension context invalidated").
      getURL: urls,
      isValid: () => browser.runtime?.id != null,
    },
    activeTabId: async () => tabId,
    onActiveTabChanged: none,
    onTabLoaded: none,
    requestHosts: async () => false,
    removeHosts: async () => false,
  };
}
