import '../../shared/zod-setup';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createPagePlatform } from '../../platform/chrome';
import { addInter } from '../../ui/brand/font';
import { BROWSER_SEEN_CLOCK } from '../../ui/panel/seen';
import { adoptPageStyles } from '../../ui/page/styles';
import { adoptStyles } from '../../ui/report/styles';
import { TUTORIAL_CSS } from '../../ui/tutorial/styles';
import { TutorialPage } from '../../ui/tutorial/TutorialPage';
import { createTutorialOnPage } from './on-page';

// 2026-12-07 (docs/SPEC-AMENDMENTS.md §32): the practice page (tutorial.html), an extension page under no manifest key,
// which the worker opens in a tab of its own on install, and the set-up and Settings views link to. Its on-page
// controls are built once for the page's life (StrictMode's second mount reuses them) and taken off as it goes.
adoptPageStyles(document);
adoptStyles(document, TUTORIAL_CSS);
addInter(document);
const onPage = createTutorialOnPage(document);
addEventListener('pagehide', () => onPage.destroy(), { once: true });
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TutorialPage platform={createPagePlatform()} onPage={onPage} clock={BROWSER_SEEN_CLOCK} />
  </StrictMode>,
);
