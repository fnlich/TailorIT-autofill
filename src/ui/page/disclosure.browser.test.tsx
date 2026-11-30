/*
 * v3.2 EXT (E5, the owner, 2026-11-18: "All description including extension should be very brief and all description
 * should be ?tooltip"): the first-run disclosure as every page draws it (DisclosureText): its summary in short lines,
 * then the full notice, unchanged, one click away, opened and closed from the keyboard alone; the "?" the brief pages
 * lean on is reached with Tab and shows its sentence on focus. v3.9.2 (E-1, E-2): ConsentFold, the one consent line
 * beside a button that pairs at once, the notice folded under it, opened and closed from the keyboard.
 */
import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { COPY } from '../../shared/copy';
import { DISCLOSURE_PARAGRAPHS } from '../options/copy-api9';
import { mount, settle, unmountAll } from '../ui.testkit';
import { ConsentFold, DisclosureText } from './disclosure';
import { HelpTip } from './HelpTip';
import { adoptPageStyles } from './styles';

const WORDS = COPY.options.connection;

async function draw(scroll: boolean): Promise<HTMLElement> {
  adoptPageStyles(document);
  return mount(<div className="tia-page">
    <button type="button" data-before="">Before</button>
    <div className="tia-disclosure"><DisclosureText scroll={scroll} /></div>
  </div>);
}

/** Whether the element is drawn (not inside a closed <details>, not display: none). */
const shown = (element: Element) => element.checkVisibility();

describe('the disclosure, brief (v3.2 EXT)', () => {
  afterEach(() => unmountAll());

  it('shows the summary and keeps the full notice, word for word, behind "Read the full notice"', async () => {
    const root = await draw(false);
    const lines = [...root.querySelectorAll('[data-disclosure-summary] li')];
    expect(lines.map((line) => line.textContent)).toEqual([...WORDS.summary]);
    expect(lines.every(shown)).toBe(true);
    const full = root.querySelector<HTMLDetailsElement>('details[data-disclosure-full]')!;
    const paragraphs = [...full.querySelectorAll('p')];
    expect(paragraphs.map((p) => p.textContent)).toEqual([...DISCLOSURE_PARAGRAPHS]);
    expect([full.open, paragraphs.some(shown)]).toEqual([false, false]);
    await userEvent.click(full.querySelector('summary')!);
    await settle();
    expect([full.open, paragraphs.every(shown)]).toEqual([true, true]);
  });

  // v3.9.2 (E-1, E-2). Undo proof: draw ConsentFold's summary as a plain paragraph and the keyboard cannot open it.
  it('folds the notice under one consent line, which the keyboard opens and closes', async () => {
    adoptPageStyles(document);
    const root = await mount(<div className="tia-page">
      <button type="button" data-before="">Before</button>
      <ConsentFold button="GO" scroll />
    </div>);
    const fold = root.querySelector<HTMLDetailsElement>('details[data-consent-fold]')!;
    const line = fold.querySelector('summary')!;
    expect([line.textContent, shown(line), fold.open]).toEqual([WORDS.consentBy('GO'), true, false]);
    // v392 FIX-EXT2 (DX1; the ext review's HIGH-1): the one visible line names what is read and sent, in the summary's
    // own words (its line on what it tells TailorIT), so the store's prominent disclosure needs no click.
    expect(WORDS.consentBy('GO')).toBe("By pressing GO you agree to TailorIT Autofill's notice: it tells your TailorIT "
      + 'which job page you are on, which postings look closed, and new job postings you open for it to add (unless you '
      + 'turn those off).');
    expect(line.hasAttribute('data-consent-line')).toBe(true);
    const lines = [...fold.querySelectorAll('[data-disclosure-summary] li')];
    expect(lines.map((each) => each.textContent)).toEqual([...WORDS.summary]);
    expect(lines.some(shown)).toBe(false);
    // The words stay in the document, folded: the summary, then the full notice behind its own summary.
    expect([...fold.querySelectorAll('[data-disclosure-full] p')].map((p) => p.textContent)).toEqual([...DISCLOSURE_PARAGRAPHS]);
    await act(async () => root.querySelector<HTMLButtonElement>('[data-before]')!.focus());
    await userEvent.keyboard('{Tab}');
    expect(document.activeElement).toBe(line);
    await userEvent.keyboard('{Enter}');
    await settle();
    expect([fold.open, lines.every(shown)]).toEqual([true, true]);
    // A line as dark as the text, never faded; a ring when the keyboard is on it.
    expect(getComputedStyle(line).color).toBe('rgb(25, 25, 25)');
    expect(getComputedStyle(line).outlineStyle).toBe('solid');
    await userEvent.keyboard(' ');
    await settle();
    expect(fold.open).toBe(false);
  });

  it('opens and closes the full notice from the keyboard, and lets it scroll from the keyboard in the panel', async () => {
    const root = await draw(true);
    await act(async () => root.querySelector<HTMLButtonElement>('[data-before]')!.focus());
    await userEvent.keyboard('{Tab}');
    const summary = root.querySelector('summary')!;
    expect(document.activeElement).toBe(summary);
    expect(summary.textContent).toBe(WORDS.fullNotice);
    const full = summary.parentElement as HTMLDetailsElement;
    await userEvent.keyboard('{Enter}');
    await settle();
    expect(full.open).toBe(true);
    // The panel's notice scrolls in a named region of its own, which Tab reaches next.
    const region = full.querySelector<HTMLElement>('[role="region"]')!;
    expect([region.getAttribute('aria-label'), region.tabIndex]).toEqual([WORDS.disclosureHeading, 0]);
    await userEvent.keyboard('{Tab}');
    expect(document.activeElement).toBe(region);
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    await userEvent.keyboard(' ');
    await settle();
    expect(full.open).toBe(false);
  });

  it('reaches a "?" with Tab and says its sentence on focus, as its button\'s description', async () => {
    adoptPageStyles(document);
    const root = await mount(<div className="tia-page">
      <button type="button" data-before="">Before</button>
      <h2>{COPY.setup.heading} <HelpTip text={COPY.setup.intro} topic={COPY.setup.heading} /></h2>
    </div>);
    await act(async () => root.querySelector<HTMLButtonElement>('[data-before]')!.focus());
    await userEvent.keyboard('{Tab}');
    const button = root.querySelector<HTMLButtonElement>('.tia-helptip__button')!;
    expect(document.activeElement).toBe(button);
    const bubble = document.getElementById(button.getAttribute('aria-describedby')!)!;
    expect([bubble.hidden, bubble.textContent, button.getAttribute('aria-label')])
      .toEqual([false, COPY.setup.intro, COPY.help.about(COPY.setup.heading)]);
  });
});
