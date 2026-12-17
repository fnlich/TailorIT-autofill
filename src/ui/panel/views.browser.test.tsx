/*
 * v4 ui (the owner, 2026-11-07): the side panel's views over the scripted worker. The set-up view while the extension is
 * not connected (both steps) or the profile is not complete (only "Complete your profile details"), its GO pills
 * (v3.9.2: step 1's pairs at once under its one consent line, the notice folded, then Waiting…; step 2's opens
 * TailorIT's Settings › Autofill in a new tab, and the check is read again as the person comes back), Start applying
 * grey until both are done; a panel that opens complete goes straight to the main view, one completed during the
 * session shows both ticks and Start applying. v3.9.2: the Autofill tab's red strips (no resume, AI used up). The
 * Settings view in place of everything under the head: ✕ back, Save grey until something changed, Save with its base,
 * ✕ discarding; 2026-12-06: the connection, Autofill Information (a dialog over it, closed by ✕, Escape or a click
 * outside), Autofill Settings as switches and boxes, Queue Settings.
 */
import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { PROFILE_RECHECK_MS } from './profile-check';
import { COPY } from '../../shared/copy';
import { adoptPageStyles } from '../page/styles';
import {
  authStatus, click, completeProfile, createFakeWorker, formPage, frameReport, mount, row, SEEN_AT_ONCE, settle,
  unmountAll, type FakeWorker,
} from '../ui.testkit';
import { Panel } from './Panel';
import { profileGaps } from './profile-check';

const WORDS = COPY.setup;

async function open(worker: FakeWorker): Promise<HTMLElement> {
  adoptPageStyles(document);
  const root = await mount(<Panel platform={worker.platform} pinnedTabId={5} seenClock={SEEN_AT_ONCE} />);
  await settle();
  return root;
}

const viewOf = (root: ParentNode) => root.querySelector<HTMLElement>('main')?.dataset.view;
const stepsOf = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>('[data-step]')]
  .map((step) => [step.dataset.step, step.dataset.stepState]);
const tipOf = (root: ParentNode, step: string) => root.querySelector(`[data-step="${step}"] [role="tooltip"]`)?.textContent;
const start = (root: ParentNode) => root.querySelector<HTMLButtonElement>('button[data-action="start-applying"]')!;

/** A profile with no phone and no city or country. */
const incomplete = () => completeProfile({ contact: { ...completeProfile().contact, phone: { number: '', country: null,
  extension: '', type: null }, address: { ...completeProfile().contact.address, city: '', country: null } } });

describe('what makes the profile complete (v4 ui)', () => {
  it('needs a first and last name, an email (or the account’s), a phone, and a city or a country', () => {
    expect(profileGaps(completeProfile(), null)).toEqual([]);
    expect(profileGaps(incomplete(), null)).toEqual(['phone', 'place']);
    const noEmail = completeProfile({ contact: { ...completeProfile().contact, email: '' } });
    expect(profileGaps(noEmail, null)).toEqual(['email']);
    expect(profileGaps(noEmail, 'morgan@example.test')).toEqual([]);
    const countryOnly = completeProfile({ contact: { ...completeProfile().contact,
      address: { ...completeProfile().contact.address, city: ' ', country: 'CA' } } });
    expect(profileGaps(countryOnly, null)).toEqual([]);
    const nameless = completeProfile({ name: { ...completeProfile().name, first: '', last: '  ' } });
    expect(profileGaps(nameless, null)).toEqual(['first', 'last']);
  });
});

describe('the set-up view (v4 ui)', () => {
  afterEach(() => unmountAll());

  it('shows both steps when not connected, GO pairing at once under its consent line, then Waiting… and the typed-code link', async () => {
    const worker = createFakeWorker();
    worker.script.auth = authStatus({ connection: 'not-connected', account: null, scopes: [], expiresAt: null });
    const root = await open(worker);
    expect(viewOf(root)).toBe('setup');
    expect(root.querySelector('h2')?.textContent).toBe(WORDS.heading);
    // v3.2 EXT (E5): the line under the heading is the heading's "?", keyboard-reachable and describing its button.
    const headTip = root.querySelector<HTMLElement>('.tia-setup__head [data-helptip]')!;
    expect(headTip.querySelector('[role="tooltip"]')?.textContent).toBe(WORDS.intro);
    expect(headTip.querySelector('button')?.getAttribute('aria-label')).toBe(COPY.help.about(WORDS.heading));
    expect(root.querySelector('.tia-setup__intro')).toBeNull();
    expect(stepsOf(root)).toEqual([['account', 'go'], ['profile', 'go']]);
    // Jobright has no gear here; and nothing of the main view.
    expect(root.querySelector('button[data-panel-settings], .tia-cta[data-main-action], [data-job-card]')).toBeNull();
    expect(start(root).disabled).toBe(true);
    // Step 2 waits for step 1.
    expect(root.querySelector<HTMLButtonElement>('button[data-step-action="profile"]')!.disabled).toBe(true);
    // The explanations are each step's "?".
    expect(tipOf(root, 'account')).toBe(WORDS.accountHelp);
    // v3.9.2 (E-1): the first-run disclosure is one visible line under the step, "By pressing GO you agree to …", the
    // notice folded under it: its summary, then the full notice one more click away. Nothing unfolds at GO.
    const fold = root.querySelector<HTMLDetailsElement>('[data-step="account"] details[data-consent-fold]')!;
    // v392 FIX-EXT2 (DX1): the line names what is read and sent, with the summary's own line on what it tells TailorIT,
    // word for word. Undo proof: put consentBy back to "By pressing GO you agree to TailorIT Autofill's notice." and
    // this fails.
    expect([fold.open, fold.querySelector('summary')?.textContent]).toEqual([false, "By pressing GO you agree to TailorIT "
      + "Autofill's notice: it tells your TailorIT which job page you are on, which postings look closed, and new job "
      + 'postings you open for it to add (unless you turn those off).']);
    expect(fold.querySelector('summary')!.textContent).toContain(COPY.options.connection.summary[2]!.slice(1));
    expect(fold.textContent).toContain(COPY.options.connection.disclosure[0]);
    expect([...fold.querySelectorAll('[data-disclosure-summary] li')].map((li) => li.textContent))
      .toEqual([...COPY.options.connection.summary]);
    expect(fold.querySelector<HTMLDetailsElement>('details[data-disclosure-full]')!.open).toBe(false);
    // The line is visible; the notice is not, until the line is opened.
    expect(fold.querySelector('summary')!.checkVisibility()).toBe(true);
    expect(fold.querySelector<HTMLElement>('[data-disclosure-summary]')!.checkVisibility()).toBe(false);
    expect(root.querySelector('[data-consent], button.tia-button--primary')).toBeNull();
    // GO pairs at once (TailorIT's connect page opens in a new tab, the worker's: auth.ts startPairing).
    const go = root.querySelector<HTMLButtonElement>('button[data-step-action="account"]')!;
    expect([go.textContent, go.getAttribute('aria-label'), go.hasAttribute('aria-expanded')])
      .toEqual([WORDS.go, WORDS.goLabel(WORDS.account), false]);
    // v392 FIX-EXT2 (DX1): GO pairs (and pairing records the acknowledgement: auth.ts redeem) only while the line is in
    // view: drawn, and not in the folded part of a closed <details>.
    const consentShown = () => {
      const line = root.querySelector<HTMLElement>('[data-step="account"] [data-consent-line]');
      return line !== null && line.checkVisibility() && line.closest('details:not([open]) > :not(summary)') === null;
    };
    let shownAtPress: boolean | null = null;
    worker.on('auth/startPairing', () => {
      shownAtPress = consentShown();
      worker.script.auth = { ...worker.script.auth, pairingExpiresAt: Date.now() + 600_000 };
      return { ok: true, data: { expiresAt: worker.script.auth.pairingExpiresAt } };
    });
    await click(go);
    expect(worker.sentOfType('auth/startPairing')).toEqual([{ v: 1, type: 'auth/startPairing' }]);
    expect(shownAtPress).toBe(true);
    await settle();
    // While it waits, the consent line goes with GO.
    expect(root.querySelector('[data-consent-fold]')).toBeNull();
    expect(stepsOf(root)[0]).toEqual(['account', 'waiting']);
    expect(root.querySelector('[data-step="account"] .tia-step__pill')?.textContent).toBe(WORDS.waiting);
    expect(root.querySelector('a[data-open-settings="connect"]')?.getAttribute('href'))
      .toBe('chrome-extension://memory-extension/options.html#settings-connection');
  });

  // 2026-12-07 (docs/SPEC-AMENDMENTS.md §32): the practice page, before connecting too, in a tab of its own.
  it('links to the practice page between the steps and Start Applying, connected or not', async () => {
    const worker = createFakeWorker();
    worker.script.auth = authStatus({ connection: 'not-connected', account: null, scopes: [], expiresAt: null });
    const root = await open(worker);
    const link = root.querySelector<HTMLAnchorElement>('.tia-setup a[data-open-tutorial]')!;
    expect([link.textContent, link.getAttribute('href'), link.target, link.rel]).toEqual([WORDS.tutorial,
      'chrome-extension://memory-extension/tutorial.html', '_blank', 'noreferrer']);
    // After the steps, before Start Applying.
    expect(link.compareDocumentPosition(root.querySelector('.tia-setup__steps')!) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
    expect(link.compareDocumentPosition(start(root)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows only "Complete your profile details" when connected with a profile not complete, naming what is missing', async () => {
    const worker = createFakeWorker();
    worker.script.profile = incomplete();
    const root = await open(worker);
    expect(viewOf(root)).toBe('setup');
    expect(stepsOf(root)).toEqual([['profile', 'go']]);
    expect(root.querySelector('[data-step="profile"] .tia-step__number')?.textContent).toBe('1');
    expect(tipOf(root, 'profile')).toBe(WORDS.profileMissing([WORDS.gaps.phone, WORDS.gaps.place])); // v3.2 EXT: one sentence
    expect(start(root).disabled).toBe(true);
  });

  it('goes straight to the main view when the panel opens complete, and to the set-up view when the connection goes', async () => {
    const worker = createFakeWorker();
    const root = await open(worker);
    expect(viewOf(root)).toBe('main');
    // The Phase 1 review (S6): the worker checks the profile; the panel asks for the names of what is missing alone, and
    // never reads the profile for it (nor its sensitive part).
    expect(worker.sentOfType('panel/profileCheck')).toEqual([{ v: 1, type: 'panel/profileCheck' }]);
    expect(worker.sentOfType('panel/profile')).toEqual([]);
    expect(root.querySelector('button[data-panel-settings]')).not.toBeNull();
    expect(root.querySelector('[data-setup]')).toBeNull();
    worker.script.auth = authStatus({ connection: 'expired', account: null });
    await act(async () => worker.push({ v: 1, type: 'panel/changed', what: 'connection' }));
    await settle();
    expect(viewOf(root)).toBe('setup');
    expect(stepsOf(root)).toEqual([['account', 'go'], ['profile', 'go']]);
    expect(tipOf(root, 'account')).toBe(WORDS.accountExpired); // v3.2 EXT: the reason alone
  });

  it('shows the main view when the profile cannot be read: nothing locks the person out', async () => {
    const worker = createFakeWorker();
    worker.script.profile = null;
    expect(viewOf(await open(worker))).toBe('main');
  });

  it('opens TailorIT’s Settings › Autofill from step 2’s GO; the profile completed there ticks it as the person comes back (v3.9.2)', async () => {
    const worker = createFakeWorker();
    worker.script.auth = authStatus({ connection: 'not-connected', account: null, scopes: [], expiresAt: null });
    worker.script.profile = incomplete();
    let clock = 1_000_000;
    adoptPageStyles(document);
    const root = await mount(<Panel platform={worker.platform} pinnedTabId={5} seenClock={SEEN_AT_ONCE} now={() => clock} />);
    await settle();
    // Not connected: GO waits for step 1, a button.
    expect(root.querySelector('[data-step="profile"] button[data-step-action="profile"]')).not.toBeNull();
    worker.script.auth = authStatus();
    await act(async () => worker.push({ v: 1, type: 'panel/changed', what: 'connection' }));
    await settle();
    expect(stepsOf(root)).toEqual([['account', 'done'], ['profile', 'go']]);
    // v3.9.2 (E-4): GO is a link to TailorIT's Settings › Autofill (the profile), in a new tab, as Open In TailorIT;
    // drawn as the GO pill.
    const go = root.querySelector<HTMLAnchorElement>('a[data-step-action="profile"]')!;
    expect([go.textContent, go.getAttribute('aria-label'), go.getAttribute('href'), go.target, go.rel,
      go.dataset.tailoritLink]).toEqual([WORDS.go, WORDS.goLabel(WORDS.profile), `${__TAILORIT_ORIGIN__}/settings/autofill`,
      '_blank', 'noreferrer', 'autofill']);
    const pill = getComputedStyle(go);
    expect([pill.color, pill.backgroundColor, pill.textDecorationLine, pill.borderTopLeftRadius])
      .toEqual(['rgb(255, 255, 255)', 'rgb(25, 25, 25)', 'none', '999px']);
    const checks = worker.sentOfType('panel/profileCheck').length;
    // The person completes it in TailorIT and comes back: the panel's window takes the focus, the check is read again.
    worker.script.profile = completeProfile();
    clock += PROFILE_RECHECK_MS;
    await act(async () => window.dispatchEvent(new Event('focus')));
    await settle();
    expect(worker.sentOfType('panel/profileCheck').length).toBe(checks + 1);
    expect(stepsOf(root)).toEqual([['account', 'done'], ['profile', 'done']]);
    expect(start(root).disabled).toBe(false);
    await click(start(root));
    expect(viewOf(root)).toBe('main');
    // The main view (complete, nothing waiting) asks no more as the person comes and goes.
    clock += PROFILE_RECHECK_MS;
    await act(async () => window.dispatchEvent(new Event('focus')));
    await settle();
    expect(worker.sentOfType('panel/profileCheck').length).toBe(checks + 1);
  });

  it('opens Start applying once connected when the profile cannot be read, its "?" saying so (the v4 review, M-L6)', async () => {
    const worker = createFakeWorker();
    worker.script.auth = authStatus({ connection: 'not-connected', account: null, scopes: [], expiresAt: null });
    worker.script.profile = null;
    const root = await open(worker);
    expect(viewOf(root)).toBe('setup');
    expect(start(root).disabled).toBe(true);
    // TailorIT's page connected this browser; the profile then cannot be read.
    worker.script.auth = authStatus();
    await act(async () => worker.push({ v: 1, type: 'panel/changed', what: 'connection' }));
    await settle();
    // The Phase 1 review (S6): the worker's check, by name only.
    expect(worker.sentOfType('panel/profileCheck')).toEqual([{ v: 1, type: 'panel/profileCheck' }]);
    // The view stays, step 1 ticked; step 2 a GO whose "?" says the profile could not be read; Start applying opens.
    expect(viewOf(root)).toBe('setup');
    expect(stepsOf(root)).toEqual([['account', 'done'], ['profile', 'go']]);
    expect(tipOf(root, 'profile')).toBe(WORDS.profileUnreadable); // v3.2 EXT: one sentence
    // v3.9.2 (E-4): its GO is TailorIT's Settings › Autofill.
    expect(root.querySelector('a[data-step-action="profile"]')).not.toBeNull();
    expect(start(root).disabled).toBe(false);
    await click(start(root));
    expect(viewOf(root)).toBe('main');
  });
});

describe('the Settings view (v4 ui; 2026-12-06: switches and boxes)', () => {
  afterEach(() => unmountAll());

  it('replaces everything under the head: the connection, Autofill Information, Autofill Settings, Queue Settings; ✕ returns', async () => {
    const worker = createFakeWorker();
    worker.script.reports.set(5, [frameReport(0, { fields: [row('a')] })]);
    const root = await open(worker);
    const gear = root.querySelector<HTMLButtonElement>('button[data-panel-settings]')!;
    expect(gear.getAttribute('aria-label')).toBe(COPY.mainView.settings);
    await click(gear);
    expect(viewOf(root)).toBe('settings');
    expect(root.querySelector('.tia-settings__heading')?.textContent).toBe(COPY.settingsView.heading);
    expect(root.querySelector('li[data-field-key], .tia-cta[data-main-action], [data-ask]')).toBeNull();
    // The owner's order, and no All Settings link any more.
    expect([...root.querySelectorAll<HTMLElement>('.tia-settings__body > [data-settings-section]')]
      .map((section) => section.dataset.settingsSection)).toEqual(['connection', 'autofill-info', 'autofill', 'queue']);
    expect(root.querySelector('a[data-open-settings]')).toBeNull();
    expect(root.querySelector('[data-settings-section="connection"]')?.textContent)
      .toContain(COPY.settingsView.connectedWith('Morgan Lee'));
    // A Manual/Auto choice: its name and "?", then the hand, a switch (on is Auto) and the robot.
    const afterPageTurn = root.querySelector('[data-setting-group="modes.afterPageTurn"]')!;
    expect(afterPageTurn.querySelector('.tia-setrow__name')?.textContent).toBe(COPY.options.modes.afterPageTurn.name);
    expect(afterPageTurn.querySelector('[role="tooltip"]')?.textContent).toBe(COPY.options.modes.afterPageTurn.help);
    const sides = [...afterPageTurn.querySelectorAll<HTMLElement>('.tia-modeswitch > *')]
      .map((part) => part.dataset.side ?? part.getAttribute('role'));
    expect(sides).toEqual(['manual', 'switch', 'auto']);
    expect(afterPageTurn.querySelector<HTMLInputElement>('input[data-setting="modes.afterPageTurn"]')!.checked).toBe(true);
    expect(root.querySelector<HTMLInputElement>('input[data-setting="modes.next"]')!.checked).toBe(false);
    // Every other setting a box named for what it does when ticked.
    const view = root.querySelector<HTMLInputElement>('input[data-setting="view"]')!;
    expect([view.type, view.checked]).toEqual(['checkbox', true]);
    // The groups, each under its title (2026-12-16, docs/SPEC-AMENDMENTS.md §64: Advanced Settings after TailorIT).
    expect([...root.querySelectorAll<HTMLElement>('[data-settings-section="autofill"] [data-setting-section]')]
      .map((group) => group.dataset.settingSection))
      .toEqual(['filling', 'panel', 'answers', 'consents', 'auto-apply', 'tailorit', 'advanced', 'data']);
    await click(root.querySelector('button[data-action="close-settings"]'));
    expect(viewOf(root)).toBe('main');
    expect(root.querySelector('li[data-field-key="a"]')).not.toBeNull();
  });

  it('keeps Save grey until something changed, saves with its base, and shows what the worker stored', async () => {
    const worker = createFakeWorker();
    worker.script.reports.set(5, [frameReport(0, { fields: [row('a')] })]);
    const root = await open(worker);
    await click(root.querySelector('button[data-panel-settings]'));
    const save = () => root.querySelector<HTMLButtonElement>('button[data-action="save-settings"]')!;
    expect([save().textContent, save().disabled]).toEqual([COPY.settingsView.save, true]);
    const base = structuredClone(worker.script.settings);
    await click(root.querySelector('input[data-setting="view"]'));
    await click(root.querySelector('input[data-setting="modes.afterPageTurn"]'));
    await click(root.querySelector('input[data-setting="llm.drafts"]'));
    expect(save().disabled).toBe(false);
    // Nothing is sent before Save.
    expect(worker.sentOfType('settings/save')).toEqual([]);
    await click(save());
    const sent = worker.sentOfType('settings/save');
    expect(sent).toHaveLength(1);
    expect(sent[0]!.base).toEqual(base);
    expect(sent[0]!.settings).toMatchObject({ view: 'minimized', modes: { afterPageTurn: 'manual' },
      llm: { drafts: false } });
    expect(root.querySelector('.tia-settings__note')?.textContent).toBe(COPY.settingsView.saved);
    expect(save().disabled).toBe(true);
    await click(root.querySelector('button[data-action="close-settings"]'));
    expect(root.querySelector('li[data-field-key="a"]')).not.toBeNull();
  });

  it('discards an unsaved change on ✕', async () => {
    const worker = createFakeWorker();
    const root = await open(worker);
    await click(root.querySelector('button[data-panel-settings]'));
    await click(root.querySelector('input[data-setting="modes.next"]'));
    expect(root.querySelector<HTMLInputElement>('input[data-setting="modes.next"]')!.checked).toBe(true);
    await click(root.querySelector('button[data-action="close-settings"]'));
    await click(root.querySelector('button[data-panel-settings]'));
    expect(root.querySelector<HTMLInputElement>('input[data-setting="modes.next"]')!.checked).toBe(false);
    expect(root.querySelector<HTMLButtonElement>('button[data-action="save-settings"]')!.disabled).toBe(true);
    expect(worker.sentOfType('settings/save')).toEqual([]);
  });

  // 2026-12-07 (docs/SPEC-AMENDMENTS.md §32): the practice page's row beside Autofill Information, in a tab of its own.
  it('links to the practice page from a row under Autofill Information', async () => {
    const worker = createFakeWorker();
    const root = await open(worker);
    await click(root.querySelector('button[data-panel-settings]'));
    const link = root.querySelector<HTMLAnchorElement>('.tia-settings__links a.tia-linkrow[data-open-tutorial]')!;
    expect([link.textContent, link.getAttribute('href'), link.target, link.rel]).toEqual([COPY.settingsView.tutorial,
      'chrome-extension://memory-extension/tutorial.html', '_blank', 'noreferrer']);
    expect(link.previousElementSibling?.matches('button[data-open-profile]')).toBe(true);
  });

  it('opens Autofill Information as a dialog over Settings, closed by ✕, Escape or a click outside it', async () => {
    const worker = createFakeWorker();
    const root = await open(worker);
    await click(root.querySelector('button[data-panel-settings]'));
    const row = root.querySelector<HTMLButtonElement>('.tia-settings button[data-open-profile]')!;
    expect([row.textContent, row.getAttribute('aria-haspopup')]).toEqual([COPY.settingsView.autofillInfo, 'dialog']);
    const dialog = () => root.querySelector<HTMLElement>('[data-modal="autofill-info"]');
    for (const close of ['button', 'escape', 'scrim'] as const) {
      await click(row);
      await settle();
      // 2026-12-06: a native modal <dialog> (the top layer: over the page in the sidebar). 2026-12-15: at Personal.
      expect(dialog()?.matches('dialog:modal')).toBe(true);
      expect(dialog()?.querySelector<HTMLElement>('[data-profile]')?.dataset.infoCategory).toBe('personal');
      // The Settings view stays under it.
      expect(viewOf(root)).toBe('settings');
      expect(root.querySelector('main')?.hasAttribute('data-info-open')).toBe(true);
      if (close === 'button') await click(dialog()!.querySelector('button[data-profile-action="close"]'));
      if (close === 'scrim') await click(dialog()!.querySelector('[data-modal-scrim]'));
      if (close === 'escape') {
        await act(async () => {
          dialog()!.querySelector('[data-dialog-box]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape',
            bubbles: true }));
        });
        await settle();
      }
      expect(dialog(), close).toBeNull();
      expect(viewOf(root)).toBe('settings');
      expect(root.querySelector('main')?.hasAttribute('data-info-open')).toBe(false);
    }
  });

  it('holds Sign-in Auto off, saying why in its "?", and offers the AI switches with no "Ask me" and no draft confirmation', async () => {
    const worker = createFakeWorker();
    const root = await open(worker);
    await click(root.querySelector('button[data-panel-settings]'));
    const signIn = root.querySelector('[data-setting-group="modes.signIn"]')!;
    expect(signIn.getAttribute('data-mode-blocked')).toBe('auto');
    expect(signIn.querySelector<HTMLInputElement>('input[data-setting="modes.signIn"]')!.disabled).toBe(true);
    expect(signIn.querySelector('[role="tooltip"]')?.textContent)
      .toBe(`${COPY.options.modes.signIn.help} ${COPY.options.modes.signIn.needsPassword}`);
    // 2026-12-06: the AI switches moved here from the options page.
    for (const name of ['llm.tiebreak', 'llm.classify', 'llm.drafts', 'llm.answers', 'llm.whenForbidden']) {
      expect(root.querySelector(`input[data-setting="${name}"]`), name).not.toBeNull();
    }
    expect(root.querySelector('[data-setting="llm.confirmDrafts"], [data-setting="offerToSaveAnswers"]')).toBeNull();
    expect(root.textContent).not.toContain(COPY.options.ai.whenForbidden.ask);
    expect(root.textContent).not.toContain(COPY.options.ai.confirmDrafts);
    expect(root.querySelector('[data-ai-never]')?.textContent).toBe(COPY.options.ai.never);
  });
});

// ── v3.9.2 (TailorIT's plan X-4, X-5, X-7; DECISIONS E-5, E-6, E-9) ──
describe('the Autofill tab’s red strips (v3.9.2)', () => {
  afterEach(() => unmountAll());

  const RED = 'rgb(180, 38, 37)';
  const RED_TINT = 'rgb(251, 229, 229)';
  const USED_UP = "Today's AI use is used up: get extra credit, or use your own AI via MCP.";

  /** The panel on its clock (`clock.at`, ms). */
  async function openAt(worker: FakeWorker, clock: { at: number }): Promise<HTMLElement> {
    adoptPageStyles(document);
    const root = await mount(<Panel platform={worker.platform} pinnedTabId={5} seenClock={SEEN_AT_ONCE}
      now={() => clock.at} />);
    await settle();
    return root;
  }
  const comeBack = async () => {
    await act(async () => document.dispatchEvent(new Event('visibilitychange')));
    await settle();
  };
  const frames = (count: number) => act(async () => {
    for (let each = 0; each < count; each += 1) await new Promise<void>((done) => requestAnimationFrame(() => done()));
  });
  const strip = (root: ParentNode, name: string) => root.querySelector<HTMLElement>(`[data-strip="${name}"]`);

  // Undo proof: drop Panel.tsx's Readiness (or the worker's resumes in the check) and no strip says it.
  it('says there is no resume yet, in red, with Upload in TailorIT, until the person comes back with one', async () => {
    const worker = createFakeWorker();
    worker.script.resumes = [];
    const clock = { at: 1_000_000 };
    const root = await openAt(worker, clock);
    expect(viewOf(root)).toBe('main');
    const noResume = strip(root, 'no-resume')!;
    expect([noResume.dataset.tone, noResume.getAttribute('role'), noResume.textContent])
      .toEqual(['problem', 'status', 'There is no resume yet. Upload at least 1 resume. Upload in TailorIT']);
    const link = noResume.querySelector('a')!;
    expect([link.textContent, link.getAttribute('href'), link.target, link.rel])
      .toEqual(['Upload in TailorIT', `${__TAILORIT_ORIGIN__}/documents?tab=resumes`, '_blank', 'noreferrer']);
    // Red words, and its link, on the danger tint; first in the Autofill tab.
    expect([getComputedStyle(noResume).color, getComputedStyle(noResume).backgroundColor, getComputedStyle(link).color])
      .toEqual([RED, RED_TINT, RED]);
    expect(root.querySelector('.tia-stage__scroll [data-strip]')).toBe(noResume);
    // Not on the Queue tab.
    await click(root.querySelector('[role="tab"][data-panel-tab="queue"], button[data-tab="queue"]'));
    expect(strip(root, 'no-resume')).toBeNull();
    await click(root.querySelector('[role="tab"][data-panel-tab="autofill"], button[data-tab="autofill"]'));
    expect(strip(root, 'no-resume')).not.toBeNull();
    // A resume uploaded in TailorIT: the person comes back and it goes.
    const checks = worker.sentOfType('panel/profileCheck').length;
    worker.script.resumes = [{ id: 'resume-1', label: 'Backend resume', fileKind: 'pdf', kind: 'built', current: true }];
    clock.at += PROFILE_RECHECK_MS;
    await comeBack();
    expect(worker.sentOfType('panel/profileCheck').length).toBe(checks + 1);
    expect(strip(root, 'no-resume')).toBeNull();
    // Nothing waits now: coming back asks nothing more.
    clock.at += PROFILE_RECHECK_MS;
    await comeBack();
    expect(worker.sentOfType('panel/profileCheck').length).toBe(checks + 1);
  });

  it('asks again no sooner than PROFILE_RECHECK_MS after the last ask: a return sooner is asked once that time is up', async () => {
    const worker = createFakeWorker();
    worker.script.resumes = [];
    const clock = { at: 1_000_000 };
    const root = await openAt(worker, clock);
    const checks = worker.sentOfType('panel/profileCheck').length;
    clock.at += 1_000;
    await comeBack();
    await act(async () => window.dispatchEvent(new Event('focus')));
    await frames(3);
    expect(worker.sentOfType('panel/profileCheck').length).toBe(checks);
    clock.at += PROFILE_RECHECK_MS;
    await frames(3);
    await settle();
    expect(worker.sentOfType('panel/profileCheck').length).toBe(checks + 1);
    expect(strip(root, 'no-resume')).not.toBeNull();
  });

  // v392 FIX-EXT2 (TailorIT's SP v392 FIXES DX3; the ext review's LOW-2): TailorIT blipping while the person comes back
  // (a refused check, or a check that could not read the resumes or the usage) leaves both strips as they were, and the
  // next return asks again; only a read that says otherwise clears one. Undo proof: let a failed re-check replace the
  // last read with 'unreadable' again (profile-check.ts) and this fails.
  it('keeps both red strips through a failed re-check, asks again at the next return, and clears each on a read alone', async () => {
    const worker = createFakeWorker();
    worker.script.resumes = [];
    worker.script.aiUsedUp = { message: null };
    const clock = { at: 1_000_000 };
    const root = await openAt(worker, clock);
    const shown = () => ['no-resume', 'ai-used-up'].filter((name) => strip(root, name) !== null);
    expect(shown()).toEqual(['no-resume', 'ai-used-up']);
    let checks = worker.sentOfType('panel/profileCheck').length;
    // The check refused: both stay.
    worker.script.checkFails = true;
    clock.at += PROFILE_RECHECK_MS;
    await comeBack();
    expect(worker.sentOfType('panel/profileCheck').length).toBe(checks += 1);
    expect(shown()).toEqual(['no-resume', 'ai-used-up']);
    // Still watching: the next return asks again; this time the resumes and the usage could not be read: both stay.
    worker.script.checkFails = false;
    worker.script.checkResumes = false;
    worker.script.aiUsedUp = undefined;
    clock.at += PROFILE_RECHECK_MS;
    await comeBack();
    expect(worker.sentOfType('panel/profileCheck').length).toBe(checks += 1);
    expect(shown()).toEqual(['no-resume', 'ai-used-up']);
    // A read that says the AI use is not used up clears that strip alone; one that finds a resume clears the other.
    worker.script.aiUsedUp = false;
    clock.at += PROFILE_RECHECK_MS;
    await comeBack();
    expect(worker.sentOfType('panel/profileCheck').length).toBe(checks += 1);
    expect(shown()).toEqual(['no-resume']);
    worker.script.checkResumes = true;
    worker.script.resumes = [{ id: 'resume-1', label: 'Backend resume', fileKind: 'pdf', kind: 'built', current: true }];
    clock.at += PROFILE_RECHECK_MS;
    await comeBack();
    expect(worker.sentOfType('panel/profileCheck').length).toBe(checks += 1);
    expect(shown()).toEqual([]);
  });

  it('shows nothing when the resumes could not be read, and nothing while the account holds one', async () => {
    const unread = createFakeWorker();
    unread.script.resumes = [];
    unread.script.checkResumes = false;
    expect(strip(await openAt(unread, { at: 0 }), 'no-resume')).toBeNull();
    unmountAll();
    expect(strip(await openAt(createFakeWorker(), { at: 0 }), 'no-resume')).toBeNull();
  });

  // Undo proof: drop Panel.tsx's ai-used-up strip and nothing says it before a run.
  it('says the AI use is used up, in TailorIT’s words and red, before any run; the owner’s words when it sends none', async () => {
    const worker = createFakeWorker();
    worker.script.aiUsedUp = { message: 'Your AI use is used up for today. (TailorIT’s words.)' };
    const root = await openAt(worker, { at: 0 });
    const usedUp = strip(root, 'ai-used-up')!;
    expect([usedUp.dataset.tone, usedUp.getAttribute('role'), usedUp.textContent])
      .toEqual(['problem', 'status', 'Your AI use is used up for today. (TailorIT’s words.)']);
    expect([getComputedStyle(usedUp).color, getComputedStyle(usedUp).backgroundColor]).toEqual([RED, RED_TINT]);
    unmountAll();
    const none = createFakeWorker();
    none.script.aiUsedUp = { message: null };
    expect(strip(await openAt(none, { at: 0 }), 'ai-used-up')?.textContent).toBe(USED_UP);
    expect(COPY.mainView.aiUsedUp).toBe(USED_UP);
    unmountAll();
    // Both, the resume's first.
    const both = createFakeWorker();
    both.script.resumes = [];
    both.script.aiUsedUp = { message: null };
    const twice = await openAt(both, { at: 0 });
    expect([...twice.querySelectorAll<HTMLElement>('.tia-strip--alert')].map((each) => each.dataset.strip))
      .toEqual(['no-resume', 'ai-used-up']);
  });

  // Undo proof: drop the refusal strip's tia-strip--alert and its words draw in black.
  it('turns a run’s AI refusal red, and draws it once when the used-up strip says the same words', async () => {
    const worker = createFakeWorker();
    worker.script.pages.set(5, formPage());
    const root = await openAt(worker, { at: 0 });
    await act(async () => worker.push({ v: 1, type: 'panel/update', tabId: 5, reports: [], page: formPage(),
      aiNotice: USED_UP }));
    await settle();
    const refused = strip(root, 'ai-refused')!;
    expect([refused.dataset.tone, getComputedStyle(refused).color, getComputedStyle(refused).backgroundColor])
      .toEqual(['problem', RED, RED_TINT]);
    unmountAll();
    // The check already says the same words: one strip.
    const both = createFakeWorker();
    both.script.pages.set(5, formPage());
    both.script.aiUsedUp = { message: USED_UP };
    const once = await openAt(both, { at: 0 });
    await act(async () => both.push({ v: 1, type: 'panel/update', tabId: 5, reports: [], page: formPage(),
      aiNotice: USED_UP }));
    await settle();
    expect([...once.querySelectorAll<HTMLElement>('.tia-strip')].filter((each) => each.textContent === USED_UP)
      .map((each) => each.dataset.strip)).toEqual(['ai-used-up']);
  });

  // Undo proof: drop STRIP_TONES' warning row (report/styles.ts) and the strip draws the brand's teal.
  it('gives a warning strip the warning colours (E-9)', async () => {
    const worker = createFakeWorker();
    worker.script.pages.set(5, { ...formPage({ support: 'no-form', formKey: null }), entryRefused: true, refusal: 'ambiguous' });
    const root = await openAt(worker, { at: 0 });
    const warning = strip(root, 'entry-refused')!;
    expect(warning.dataset.tone).toBe('warning');
    expect([getComputedStyle(warning).backgroundColor, getComputedStyle(warning, '::before').backgroundColor])
      .toEqual(['rgb(248, 244, 229)', 'rgb(145, 63, 12)']);
  });
});
// ── end v3.9.2 ──
