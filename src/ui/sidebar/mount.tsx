/*
 * v5 p1-shell (PLAN decision 1, Jobright's sidebar, read for behaviour only): the sidebar's views, as its bundle
 * (src/entrypoints/sidebar-app.ts) mounts them into the container the content script gives it (content/ui/sidebar.ts):
 * the side panel's own Panel (set-up, main, Settings, the profile editor, the review), pinned to the sidebar's tab, with
 * the header's minimise (`shell`), over the sidebar's transport (platform/sidebar.ts; the review's S1: a sidebar that
 * opened by itself asks for its job card as a page that loads), and the page's own reload for the Panel's "extension
 * updated → Refresh Page" (`refreshPage`, P1-panel's). The views know they are on the page (OnPageContext, the
 * review's S6 and S7: what they leave to Chrome's side panel and the settings page). The views' stylesheets (the
 * report's, the pages' and the profile editor's, and the few lines that fit them to the sidebar) are added to the
 * content script's closed shadow root, which the container belongs to (adoptStyles adds, never replaces: Edit with AI's
 * own sheets there stay); Inter goes to the page's document while it is open (ui/brand/font.ts; S10). The container is
 * as tall as the sidebar (nothing of ours sits above the Panel), so the main view fills it.
 */
import { createRoot } from 'react-dom/client';
import type { PagePlatform } from '../../platform/types';
import type { SidebarApp } from '../../shared/sidebar';
import { addInter, removeInter } from '../brand/font';
import { PROFILE_CSS } from '../panel/profile-styles';
import { OnPageContext } from '../panel/on-page';
import { Panel } from '../panel/Panel';
import { PAGE_CSS } from '../page/styles';
import { adoptStyles, REPORT_CSS } from '../report/styles';

/** 2026-12-06 (the owner: "I've changed the resume, and then Job Summary, Resume & Cover Letter disappeared"): what
 *  ends a sidebar's "opened by itself". The review's S1 holds its job card to a page load's rules (panel/job `onLoad`:
 *  the lookups-on-load budget, never in a private tab, only once the disclosure is acknowledged) because no one asked
 *  for it; a person who then presses or types in it is there and asking, so from the first such trusted event its reads
 *  are the person's, as an opening on their click is. Before, the card read again after Change was still held to
 *  those rules and could come back held back or empty: the card, and with it the Resume and Cover Letter cards, went. */
export const SIDEBAR_USED_EVENTS = ['pointerdown', 'keydown'] as const;

/** The views fitted to the sidebar: white, as wide as it is, as tall as it is (a definite height the main view fills;
 *  a longer view scrolls in the sidebar's body). */
export const SIDEBAR_VIEWS_CSS = `
.sidebar__app { height: 100%; --tia-panel-height: 100%; }
.sidebar__app .tia-page { min-height: 100%; background: var(--tia-bg); }
.sidebar__app .tia-panel { max-width: none; margin: 0; }
`;

/** The sidebar's views: `platformFor` builds the transport for the tab the worker named. (The bundle's entry adds the
 *  in-page card's views, content/ui/card.tsx, which this layer may not import.) */
export function createSidebarApp(platformFor: (tabId: number, byItself: () => boolean) => PagePlatform):
  Pick<SidebarApp, 'mount'> {
  return {
    mount({ container, tabId, minimise, byItself }) {
      const root = container.getRootNode();
      for (const css of [REPORT_CSS, PAGE_CSS, PROFILE_CSS, SIDEBAR_VIEWS_CSS]) adoptStyles(root, css);
      const doc = container.ownerDocument;
      addInter(doc);
      const reactRoot = createRoot(container);
      // No StrictMode: the views open their ports once, as the page they live in keeps them. "Refresh Page" reloads the
      // page the sidebar is on.
      // Opened by itself until the person first uses it (SIDEBAR_USED_EVENTS).
      let unused = byItself === true;
      const used = (event: Event) => {
        if (event.isTrusted) unused = false;
      };
      for (const type of SIDEBAR_USED_EVENTS) container.addEventListener(type, used, { capture: true });
      const platform = platformFor(tabId, () => unused);
      // 2026-12-09 (the owner's D8): the settings page itself; each link names the card it opens.
      const onPage = { sidePanelUrl: platform.runtime.getURL('/sidepanel.html'),
        settingsUrl: platform.runtime.getURL('/options.html') };
      reactRoot.render(
        <OnPageContext.Provider value={onPage}>
          <Panel platform={platform} pinnedTabId={tabId} shell={{ minimise }} refreshPage={() => doc.location.reload()} />
        </OnPageContext.Provider>,
      );
      // The review's S10: the face goes with the sidebar, as everything it added to the page does.
      return { unmount: () => {
        for (const type of SIDEBAR_USED_EVENTS) container.removeEventListener(type, used, { capture: true });
        reactRoot.unmount();
        removeInter(doc);
      } };
    },
  };
}
