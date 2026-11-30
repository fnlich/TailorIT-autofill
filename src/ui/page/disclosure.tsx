/*
 * The disclosure shown again (the v3 Phase 4 review): when its version changed since the person connected
 * (AuthStatus.disclosure 'changed'), the side panel and the options page show it, with I understand
 * (auth/acknowledgeDisclosure). Until then the worker keeps Submit Manual, records nothing as Applied and looks no page
 * up as it loads.
 * v4 ui: what waits for I understand is the "?" beside its heading.
 * v5 p1-shell (the review's S7): in the sidebar on the page, I understand is chosen in Chrome's side panel (a link to it
 * stands in its place): the worker takes it from the extension's pages alone.
 * v3.2 EXT (E5, the owner: "All description including extension should be very brief"): every page draws the
 * first-run disclosure as DisclosureText: its summary in short lines, then the full notice (DISCLOSURE_PARAGRAPHS,
 * unchanged, the words DISCLOSURE_VERSION pins) one click away in a native <details>, which a keyboard opens with Enter
 * or Space and a screen reader announces as expandable; closed, its words stay in the document, and the consent line
 * after it covers them.
 * v3.9.2 (E-1, E-2; the owner: GO "not showing description"): where one press pairs, ConsentFold draws it as one consent
 * line beside the button, the summary and the full notice folded under it; the words and DISCLOSURE_VERSION (18) are
 * unchanged.
 * v392 FIX-EXT2 (TailorIT's SP v392 FIXES DX1, DX2; the ext review's HIGH-1, MEDIUM-1, MEDIUM-2): ConsentFold's line
 * names what is read and sent (it carries the summary's own line on what it tells TailorIT, word for word: consentBy),
 * and only the set-up view's GO draws it; the options page draws DisclosureText and its consent line again, as before
 * v3.9.2. The notice is version 19 (one clause on the automatic adds' line: the posting a careers page shows from its
 * Greenhouse or Ashby job board), shown again here, with I understand, to every browser that acknowledged 18.
 */
import { useId } from 'react';
import { COPY } from '../../shared/copy';
import { DISCLOSURE_PARAGRAPHS } from '../options/copy-api9'; // v3.0 X1-EXT: with the reports' line
import { InSidePanel, useOnPage } from '../panel/on-page';
import { HelpTip } from './HelpTip';

/** v3.2 EXT: the disclosure's summary, then the full notice behind "Read the full notice". `scroll`: the full notice in
 *  a scrolling, focusable region of its own (the narrow panel's views). */
export function DisclosureText({ scroll = false }: { scroll?: boolean }) {
  const words = COPY.options.connection;
  const paragraphs = DISCLOSURE_PARAGRAPHS.map((paragraph) => <p key={paragraph.slice(0, 40)}>{paragraph}</p>);
  return (
    <>
      <ul className="tia-disclosure__summary" data-disclosure-summary="">
        {words.summary.map((line) => <li key={line}>{line}</li>)}
      </ul>
      <details className="tia-disclosure__full" data-disclosure-full="">
        <summary className="tia-disclosure__more">{words.fullNotice}</summary>
        {scroll ? (
          <div className="tia-consent__text" tabIndex={0} role="region" aria-label={words.disclosureHeading}>
            {paragraphs}
          </div>
        ) : <div className="tia-disclosure__paragraphs">{paragraphs}</div>}
      </details>
    </>
  );
}

/** v3.9.2 (E-1, E-2): the first-run disclosure beside a button that pairs at once (the set-up view's GO): one visible
 *  line, the summary of a native <details> that a keyboard opens with Enter or Space; the notice under it, folded: its
 *  summary, then the full notice one more click away (DisclosureText). Closed, its words stay in the document. v392
 *  FIX-EXT2 (DX1): the line is "By pressing <button> you agree to TailorIT Autofill's notice: it tells your TailorIT
 *  which job page you are on, …" (consentBy: the summary's line, word for word), drawn whether the fold is open or not. */
export function ConsentFold({ button, scroll = false }: { button: string; scroll?: boolean }) {
  return (
    <details className="tia-consent-fold" data-consent-fold="">
      <summary className="tia-consent-fold__line" data-consent-line="">{COPY.options.connection.consentBy(button)}</summary>
      <div className="tia-consent-fold__notice">
        <DisclosureText scroll={scroll} />
      </div>
    </details>
  );
}

/** The review: the disclosure changed since the person connected: it is shown again, with I understand. Until then,
 *  Submit stays Manual, nothing is recorded as Applied and no page is looked up as it loads (the worker holds them). */
export function DisclosureChanged({ onUnderstand }: { onUnderstand(): void }) {
  const headingId = useId();
  const onPage = useOnPage();
  return (
    <section className="tia-disclosure-changed" data-disclosure-changed="" aria-labelledby={headingId}>
      <div className="tia-disclosure-changed__head">
        <h2 className="tia-disclosure-changed__heading" id={headingId}>{COPY.panel.disclosureChanged.heading}</h2>
        {/* v4 ui: what waits for I understand is the "?" beside the heading (v3.2 EXT: one sentence). */}
        <HelpTip text={COPY.panel.disclosureChanged.held} topic={COPY.panel.disclosureChanged.heading} />
      </div>
      <DisclosureText scroll />
      {onPage !== null ? <InSidePanel text={COPY.onPage.disclosure} onPage={onPage} /> : (
        <button type="button" className="tia-button tia-button--primary" data-action="acknowledge-disclosure"
          onClick={onUnderstand}>{COPY.panel.disclosureChanged.understand}</button>
      )}
    </section>
  );
}
