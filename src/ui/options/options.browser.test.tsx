import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { CONSENT_CATEGORIES } from '../../core/enums';
import { DEFAULT_SETTINGS, type Settings } from '../../core/types/settings';
import { COPY } from '../../shared/copy';
import { authStatus, button, click, createFakeWorker, mount, settle, typeInto, unmountAll, type FakeWorker } from '../ui.testkit';
import type { FrameScheduler } from './countdown';
import { Options } from './Options';
import { API8_COPY } from './copy-api8'; // v2.0 P9
import { API9_COPY, DISCLOSURE_PARAGRAPHS } from './copy-api9'; // v3.0 X1-EXT
import { V391_COPY } from './copy-v391'; // v3.9.1

const TEXT = COPY.options;

/** Frames the test runs by hand, and a clock it moves. */
function handFrames() {
  const pending: Array<() => void> = [];
  const clock = { now: Date.UTC(2026, 9, 30, 12, 0, 0) };
  const frames: FrameScheduler = (callback) => {
    pending.push(callback);
    return () => {
      const at = pending.indexOf(callback);
      if (at >= 0) pending.splice(at, 1);
    };
  };
  return {
    frames,
    now: () => clock.now,
    async advance(ms: number) {
      clock.now += ms;
      await act(async () => {
        for (const callback of pending.splice(0)) callback();
      });
    },
  };
}

async function open(worker: FakeWorker, time = handFrames()): Promise<HTMLElement> {
  const root = await mount(<Options platform={worker.platform} now={time.now} frames={time.frames} />);
  await settle();
  return root;
}

const setting = (root: ParentNode, name: string) => root.querySelector<HTMLInputElement>(`input[data-setting="${name}"]`)!;
const saves = (worker: FakeWorker) => worker.sentOfType('settings/save').map((message) => message.settings as Settings);

describe('the options page', () => {
  afterEach(() => unmountAll());

  it('shows the stored settings, saves each change through the worker, and shows what the worker answered', async () => {
    const worker = createFakeWorker();
    const root = await open(worker);
    // Version 2's defaults (the owner's amendments, docs/SPEC-AMENDMENTS.md), and version 4's modes (v3 Phase 3).
    expect(setting(root, 'modes.next.manual').checked).toBe(true);
    expect(setting(root, 'modes.afterPageTurn.auto').checked).toBe(true);
    expect(setting(root, 'modes.consents.all').checked).toBe(true);
    expect(setting(root, 'modes.ai.all').checked).toBe(true);
    expect(setting(root, 'view.expanded').checked).toBe(true);
    expect(setting(root, 'llm.tiebreak').checked).toBe(true);
    expect(setting(root, 'llm.classify').checked).toBe(true);
    expect(setting(root, 'llm.drafts').checked).toBe(true);
    expect(setting(root, 'llm.answers').checked).toBe(true);
    expect(setting(root, 'llm.whenForbidden.profile-only').checked).toBe(true);
    expect(setting(root, 'interpretations.eeoDeclineByDefault').checked).toBe(true);
    // v5 p1-shell (settings version 8): the panel on the page by default.
    expect(setting(root, 'panel.page').checked).toBe(true);
    // v4 (D6): no draft confirmation, and no "Ask me each time" for a posting that forbids AI.
    expect(root.querySelector('input[data-setting="llm.confirmDrafts"], input[data-setting="llm.whenForbidden.ask"]')).toBeNull();
    expect([...root.querySelectorAll<HTMLInputElement>('input[name="when-forbidden"]')].map((input) => input.value))
      .toEqual(['profile-only', 'use-ai']);
    // Under Consent boxes: All agreements every kind is ticked: each toggle shows so, fixed, and a line says where the
    // choice is (v3 Phase 3 review).
    for (const category of CONSENT_CATEGORIES) {
      expect([setting(root, `consent.${category}`).checked, setting(root, `consent.${category}`).disabled], category)
        .toEqual([true, true]);
    }
    expect(root.querySelector('[data-consents-all]')?.textContent).toBe(TEXT.consent.allMode);
    // Required only: the kinds pre-approved, each the person's to change.
    await click(setting(root, 'modes.consents.required'));
    expect(root.querySelector('[data-consents-all]')).toBeNull();
    for (const category of CONSENT_CATEGORIES) {
      expect([setting(root, `consent.${category}`).checked, setting(root, `consent.${category}`).disabled], category)
        .toEqual([category !== 'marketing' && category !== 'sms', false]);
    }

    await click(setting(root, 'modes.next.auto'));
    await click(setting(root, 'consent.marketing'));
    await click(setting(root, 'consent.privacy'));
    await click(setting(root, 'llm.drafts'));
    await click(setting(root, 'llm.whenForbidden.use-ai'));
    await click(setting(root, 'interpretations.twoOrMoreRaces'));
    await click(setting(root, 'panel.side'));
    expect(saves(worker)).toHaveLength(8);
    // Each save is the whole settings, built on the last answer; consent stays in the closed list's order.
    expect(saves(worker).at(-1)).toEqual({ ...DEFAULT_SETTINGS, modes: { ...DEFAULT_SETTINGS.modes, next: 'auto',
      consents: 'required' },
      preapprovedConsent: ['terms', 'certify', 'dataRetention', 'marketing', 'backgroundCheck', 'signature'],
      llm: { ...DEFAULT_SETTINGS.llm, drafts: false, whenForbidden: 'use-ai' }, panel: 'side',
      interpretations: { ...DEFAULT_SETTINGS.interpretations, twoOrMoreRaces: false } });
    expect(root.textContent).toContain(TEXT.saved);
    for (const name of ['modes.next.auto', 'consent.marketing', 'llm.whenForbidden.use-ai', 'panel.side']) {
      expect(setting(root, name).checked, name).toBe(true);
    }
    for (const name of ['consent.privacy', 'llm.drafts', 'interpretations.twoOrMoreRaces', 'llm.whenForbidden.profile-only']) {
      expect(setting(root, name).checked, name).toBe(false);
    }
  });
  it('shows the modes in their own card, each saved at once, Submit since v3 Phase 4, Sign-in and the skip rules since v3 Phase 5', async () => {
    const worker = createFakeWorker();
    const root = await open(worker);
    const card = root.querySelector<HTMLElement>('[data-card="modes"]')!;
    expect(card.id).toBe('settings-modes');
    expect(card.querySelector('h2')?.textContent).toBe(TEXT.modes.heading);
    // v4 ui: the side panel's order and look (radio cards, each title with its "?").
    expect([...card.querySelectorAll<HTMLElement>('[data-setting-group]')].map((group) => [group.dataset.settingGroup,
      group.querySelector('.tia-mode__name')?.textContent])).toEqual([
      ['modes.afterPageTurn', TEXT.modes.afterPageTurn.name], ['view', TEXT.modes.view.name],
      ['panel', TEXT.modes.panel.name], ['modes.next', TEXT.modes.next.name], ['modes.submit', TEXT.modes.submit.name], ['modes.signIn', TEXT.modes.signIn.name],
      ['modes.consents', TEXT.modes.consents.name], ['modes.ai', TEXT.modes.ai.name],
      ['modes.resumeOnPage', TEXT.modes.resumeOnPage.name], ['modes.recordOwn', TEXT.modes.recordOwn.name],
      // v1.3 B (settings version 9).
      ['modes.keepAnswers', TEXT.modes.keepAnswers.name],
      ['modes.noMatch', TEXT.modes.noMatch.name], ['modes.notifications', TEXT.modes.notifications.name],
      ['modes.agentSkip', TEXT.modes.agentSkip.name]]);
    // v1.3 B: "Keep my submitted answers in TailorIT" is On, and Off is saved at once.
    expect(setting(root, 'modes.keepAnswers.on').checked).toBe(true);
    await click(setting(root, 'modes.keepAnswers.off'));
    expect(saves(worker).at(-1)).toEqual({ ...DEFAULT_SETTINGS, modes: { ...DEFAULT_SETTINGS.modes, keepAnswers: 'off' } });
    await click(setting(root, 'modes.keepAnswers.on'));
    // Submit is Manual unless the person sets it to Auto.
    expect(setting(root, 'modes.submit.manual').checked).toBe(true);
    await click(setting(root, 'modes.submit.auto'));
    expect(saves(worker).at(-1)).toEqual({ ...DEFAULT_SETTINGS, modes: { ...DEFAULT_SETTINGS.modes, submit: 'auto' } });
    await click(setting(root, 'modes.submit.manual'));
    // The skip rules (v3 Phase 5), each a box saved at once.
    expect(setting(root, 'modes.agentSkip.legalGuess').checked).toBe(false);
    await click(setting(root, 'modes.agentSkip.legalGuess'));
    expect(saves(worker).at(-1)).toEqual({ ...DEFAULT_SETTINGS, modes: { ...DEFAULT_SETTINGS.modes,
      agentSkip: { ...DEFAULT_SETTINGS.modes.agentSkip, legalGuess: true } } });
    await click(setting(root, 'modes.agentSkip.legalGuess'));
    // The AI's answers to legal, pay and attention-check questions (version 3's switch) are the AI answers mode.
    expect(root.querySelector('input[data-setting="llm.answerAll"]')).toBeNull();
    await click(setting(root, 'modes.ai.profile'));
    expect(saves(worker).at(-1)).toEqual({ ...DEFAULT_SETTINGS, modes: { ...DEFAULT_SETTINGS.modes, ai: 'profile' } });
    await click(setting(root, 'modes.consents.required'));
    await click(setting(root, 'modes.afterPageTurn.manual'));
    await click(setting(root, 'view.minimized'));
    expect(saves(worker).at(-1)).toEqual({ ...DEFAULT_SETTINGS, view: 'minimized', modes: { ...DEFAULT_SETTINGS.modes,
      ai: 'profile', consents: 'required', afterPageTurn: 'manual' } });
    // Each mode's explanation is its "?", describing its group.
    for (const [group, help] of [['modes.next', TEXT.modes.next.help], ['modes.consents', TEXT.modes.consents.help],
      ['modes.ai', TEXT.modes.ai.help]] as const) {
      const shown = card.querySelector<HTMLElement>(`[data-setting-group="${group}"]`)!;
      const tip = shown.querySelector<HTMLElement>('[role="tooltip"]')!;
      expect([tip.textContent, shown.getAttribute('aria-describedby')]).toEqual([help, tip.id]);
    }
    expect(card.querySelector('.tia-help')).toBeNull();
  });
  // s2 profile (snapshot round 2, settings version 7).
  it('shows "When a list has no match" and the notifications’ time with the modes, each choice said and saved at once', async () => {
    const worker = createFakeWorker();
    const root = await open(worker);
    const noMatch = root.querySelector<HTMLElement>('[data-card="modes"] [data-setting-group="modes.noMatch"]')!;
    expect([...noMatch.querySelectorAll('label')].map((label) => label.textContent)).toEqual(['Choose its Other',
      'Leave it empty']);
    expect(setting(root, 'modes.noMatch.other').checked).toBe(true);
    expect(noMatch.querySelector('[role="tooltip"]')?.textContent).toBe(TEXT.modes.noMatch.help);
    await click(setting(root, 'modes.noMatch.leave'));
    expect(saves(worker).at(-1)).toEqual({ ...DEFAULT_SETTINGS, modes: { ...DEFAULT_SETTINGS.modes, noMatch: 'leave' } });
    const times = root.querySelector<HTMLElement>('[data-card="modes"] [data-setting-group="modes.notifications"]')!;
    expect([...times.querySelectorAll('label')].map((label) => label.textContent)).toEqual(['Until I close them',
      '30 seconds', '10 seconds', '5 seconds', 'Never show them']);
    expect(setting(root, 'modes.notifications.until-closed').checked).toBe(true);
    await click(setting(root, 'modes.notifications.off'));
    expect(saves(worker).at(-1)).toEqual({ ...DEFAULT_SETTINGS, modes: { ...DEFAULT_SETTINGS.modes, noMatch: 'leave',
      notifications: 'off' } });
    await click(setting(root, 'modes.notifications.10s'));
    expect(saves(worker).at(-1)?.modes.notifications).toBe('10s');
  });

  it('shows "Résumé already on the page" with the modes: Keep it by default, Upload mine again saved at once, each choice said (the behaviour review of 2026-11-06)', async () => {
    const worker = createFakeWorker();
    const root = await open(worker);
    const group = root.querySelector<HTMLElement>('[data-card="modes"] [data-setting-group="modes.resumeOnPage"]')!;
    expect(group.querySelector('.tia-mode__name')?.textContent).toBe('Résumé already on the page');
    expect([...group.querySelectorAll('label')].map((label) => label.textContent)).toEqual(['Keep it', 'Upload mine again']);
    expect(setting(root, 'modes.resumeOnPage.keep').checked).toBe(true);
    // The "?" says what each choice does: the page's file kept, or the person's uploaded through the site's own upload
    // (v3.2 EXT, E5: in one short sentence).
    const help = group.querySelector('[role="tooltip"]')?.textContent ?? '';
    expect(help).toBe(TEXT.modes.resumeOnPage.help);
    for (const words of ['already shows a résumé', 'keep it', "upload yours through the site's own upload"]) {
      expect(help).toContain(words);
    }
    // D4: a kept résumé counts as filled: nothing "flags" it.
    expect(help).not.toContain('flag');
    await click(setting(root, 'modes.resumeOnPage.upload'));
    expect(saves(worker).at(-1)).toEqual({ ...DEFAULT_SETTINGS, modes: { ...DEFAULT_SETTINGS.modes, resumeOnPage: 'upload' } });
    expect(setting(root, 'modes.resumeOnPage.upload').checked).toBe(true);
    await click(setting(root, 'modes.resumeOnPage.keep'));
    expect(saves(worker).at(-1)).toEqual(DEFAULT_SETTINGS);
  });
  it('shows the settings the worker stored, not the ones it was sent, and the old ones when a save is refused', async () => {
    const worker = createFakeWorker();
    // The worker stores something else than asked (as storage would after a schema change): the page shows it.
    worker.on('settings/save', () => ({ ok: true, data: { settings: { ...DEFAULT_SETTINGS,
      llm: { ...DEFAULT_SETTINGS.llm, tiebreak: false, classify: true, drafts: false } } } }));
    const root = await open(worker);
    await click(setting(root, 'modes.next.auto'));
    expect(setting(root, 'modes.next.auto').checked).toBe(false);
    expect(setting(root, 'llm.tiebreak').checked).toBe(false);

    worker.on('settings/save', () => ({ ok: false, error: 'bad_message' }));
    await click(setting(root, 'llm.classify'));
    expect(setting(root, 'llm.classify').checked).toBe(true);
    expect(root.textContent).toContain(TEXT.notSaved);
  });

  it('holds every control still while a change is on its way', async () => {
    const worker = createFakeWorker();
    let answer: (value: unknown) => void = () => undefined;
    worker.on('settings/save', (message) => new Promise((resolve) => {
      answer = () => resolve({ ok: true, data: { settings: message.settings } });
    }));
    const root = await open(worker);
    await click(setting(root, 'modes.next.auto'));
    expect(setting(root, 'modes.next.auto').checked).toBe(true);
    expect(setting(root, 'llm.drafts').disabled).toBe(true);
    expect(setting(root, 'modes.consents.required').disabled).toBe(true);
    await act(async () => answer(undefined));
    await settle();
    expect(setting(root, 'llm.drafts').disabled).toBe(false);
  });

  it('offers only the closed list of consent categories, with a warning on certify, and says what never goes to the AI', async () => {
    const root = await open(createFakeWorker());
    const offered = [...root.querySelectorAll<HTMLInputElement>('input[data-setting^="consent."]')].map((input) => input.dataset.setting);
    expect(offered).toEqual(CONSENT_CATEGORIES.map((category) => `consent.${category}`));
    expect(root.querySelector('[data-warning="certify"]')?.textContent).toBe(TEXT.consent.certifyWarning);
    // v3.2 EXT (E5): the card's "?" says, in one sentence, that "I did not use AI" is ticked only when no AI was used.
    expect(root.querySelector('[data-card="consent"] .tia-card__head [role="tooltip"]')?.textContent).toBe(TEXT.consent.intro);
    expect(TEXT.consent.intro).toContain('"I did not use AI" only when no AI was used');
    expect(root.querySelector('[data-ai-never]')?.textContent).toBe(TEXT.ai.never);
    expect(root.textContent).toContain(TEXT.modes.next.help);
    // v5 p1-shell: "Where the panel shows" with the modes.
    expect(root.textContent).toContain(TEXT.modes.panel.help);
  });

  it('offers no "Your fixes" card: Save my answer is not offered any more (v4, D6)', async () => {
    const root = await open(createFakeWorker());
    expect(root.querySelector('[data-card="answers"], input[data-setting="offerToSaveAnswers"]')).toBeNull();
    expect(root.textContent).not.toContain(TEXT.answers.offerHelp);
  });

  it('puts every card\'s and setting\'s explanation in a "?" beside its title or name, still describing it (v4 ui)', async () => {
    const root = await open(createFakeWorker());
    // The cards' explanations.
    for (const [name, help] of [['modes', TEXT.modes.intro], ['ai', TEXT.ai.intro], ['interpretations', TEXT.interpretations.intro],
      ['runs', TEXT.data.intro], ['telemetry', TEXT.telemetry.intro],
      // v1.4 F: the templates.
      ['documents', COPY.documents.help]] as const) {
      const head = root.querySelector(`[data-card="${name}"] .tia-card__head`)!;
      expect([name, head.querySelector('[role="tooltip"]')?.textContent]).toEqual([name, help]);
    }
    // A toggle's explanation describes its box.
    const drafts = setting(root, 'llm.drafts');
    const tip = document.getElementById(drafts.getAttribute('aria-describedby')!)!;
    expect([tip.getAttribute('role'), tip.textContent]).toEqual(['tooltip', TEXT.ai.draftsHelp]);
    expect(tip.closest('[data-helptip]')).not.toBeNull();
    // What stays as text: the plan's sentence on what never goes to the AI.
    expect(root.querySelector('[data-ai-never]')?.textContent).toBe(TEXT.ai.never);
    // v3.2 EXT (E5): no explanatory paragraph left at all: what the counters count is the opt-in's "?".
    expect(root.querySelectorAll('.tia-help, .tia-list, [data-telemetry-fields]')).toHaveLength(0);
    const optIn = setting(root, 'telemetry.optIn');
    expect(document.getElementById(optIn.getAttribute('aria-describedby')!)?.textContent).toBe(TEXT.telemetry.optInHelp);
  });
  // v392 FIX-EXT2 (TailorIT's SP v392 FIXES DX1; the ext review's HIGH-1, MEDIUM-2): as before v3.9.2, the summary in
  // view (its line on what it tells TailorIT among it), the full notice one click away, then the consent line, all
  // before Connect and the typed code's form; the line ("Choosing Connect means you agree to this.") names no one
  // button, so it covers Connect to TailorIT and Connect with this code alike. Undo proof: draw ConsentFold here again
  // and this fails (the summary folded, no consent line).
  it("shows the first-run disclosure's summary and consent line before Connect, and Connect opens TailorIT with its countdown", async () => {
    const worker = createFakeWorker();
    const time = handFrames();
    worker.script.auth = authStatus({ connection: 'not-connected', account: null, scopes: [], expiresAt: null });
    const root = await open(worker, time);
    const disclosure = root.querySelector('[data-disclosure]')!;
    const connect = button(root, TEXT.connection.connect)!;
    const consent = disclosure.querySelector<HTMLElement>('[data-consent-line]')!;
    expect([disclosure.querySelector('h3')?.textContent, consent.textContent])
      .toEqual([TEXT.connection.disclosureHeading, TEXT.connection.consentLine]);
    expect(disclosure.querySelector('[data-consent-fold]')).toBeNull();
    const lines = [...disclosure.querySelectorAll<HTMLElement>('[data-disclosure-summary] li')];
    expect(lines.map((li) => li.textContent)).toEqual([...TEXT.connection.summary]);
    const full = disclosure.querySelector<HTMLDetailsElement>('details[data-disclosure-full]')!;
    expect([full.open, full.querySelector('summary')?.textContent]).toEqual([false, TEXT.connection.fullNotice]);
    expect(disclosure.textContent).toContain(TEXT.connection.disclosure[0]);
    expect(full.compareDocumentPosition(consent) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // What is read and sent, in view before either pairing control: drawn, not in the folded part of a closed
    // <details>, and earlier in the page than Connect and the typed code's form.
    const inView = (element: Element) => element instanceof HTMLElement && element.checkVisibility()
      && element.closest('details:not([open]) > :not(summary)') === null;
    const says = lines.find((li) => li.textContent === TEXT.connection.summary[2])!;
    const typed = button(root, TEXT.connection.codeSubmit)!;
    for (const control of [connect, typed]) {
      for (const element of [says, consent]) {
        expect(inView(element)).toBe(true);
        expect(element.compareDocumentPosition(control) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      }
    }
    // Each button pairs (and pairing records the acknowledgement: auth.ts redeem) only while both are in view.
    const shownAt: Record<string, boolean> = {};
    worker.on('auth/startPairing', () => {
      shownAt.connect = inView(says) && inView(consent);
      worker.script.auth = { ...worker.script.auth, pairingExpiresAt: time.now() + 10 * 60 * 1000 };
      return { ok: true, data: { expiresAt: worker.script.auth.pairingExpiresAt } };
    });

    await click(connect);
    expect(worker.sentOfType('auth/startPairing')).toEqual([{ v: 1, type: 'auth/startPairing' }]);
    expect(shownAt.connect).toBe(true);
    await time.advance(0);
    expect(root.querySelector('[data-pairing]')?.textContent).toBe(`${TEXT.connection.waiting} ${TEXT.connection.endsIn('10:00')}`);
    await time.advance(19_000);
    expect(root.querySelector('[data-pairing]')?.textContent).toContain(TEXT.connection.endsIn('9:41'));
    await time.advance(10 * 60 * 1000);
    expect(root.querySelector('[data-pairing="lapsed"]')?.textContent).toBe(TEXT.connection.lapsed);
  });

  it('connects with a typed code, and explains a code TailorIT refuses', async () => {
    const worker = createFakeWorker();
    worker.script.auth = authStatus({ connection: 'not-connected', account: null, scopes: [], expiresAt: null });
    // v392 FIX-EXT2 (DX1; the ext review's MEDIUM-2): Connect with this code pairs too (auth.ts redeem records the
    // acknowledgement), so the summary's line on what it tells TailorIT and the consent line are in view at its press.
    const inView = (element: Element | null | undefined) => element instanceof HTMLElement && element.checkVisibility()
      && element.closest('details:not([open]) > :not(summary)') === null;
    const shownAtRedeem: boolean[] = [];
    worker.on('auth/redeemCode', (message) => {
      shownAtRedeem.push(inView([...document.querySelectorAll('[data-disclosure-summary] li')]
        .find((li) => li.textContent === TEXT.connection.summary[2])) && inView(document.querySelector('[data-consent-line]')));
      return message.code === 'K7QM-2XRD-9VHT-PA3C'
        ? { ok: true, data: authStatus({ scopes: ['profile:read', 'resumes:read', 'jobs:lookup', 'ai:run', 'answers:write'] }) }
        : { ok: false, error: 'expired' };
    });
    const root = await open(worker);
    const input = root.querySelector<HTMLInputElement>('input.tia-code__input')!;

    await typeInto(input, 'not a code');
    await click(button(root, TEXT.connection.codeSubmit));
    expect(root.textContent).toContain(TEXT.connection.codeInvalid);
    expect(worker.sentOfType('auth/redeemCode')).toEqual([]);

    await typeInto(input, 'zzzz zzzz zzzz zzzz');
    await click(button(root, TEXT.connection.codeSubmit));
    expect(root.textContent).toContain(TEXT.connection.codeRefused);

    // Typed loosely (lower case, spaces): sent in the form TailorIT shows it.
    await typeInto(input, 'k7qm 2xrd 9vht pa3c');
    await click(button(root, TEXT.connection.codeSubmit));
    expect(worker.sentOfType('auth/redeemCode').at(-1)).toEqual({ v: 1, type: 'auth/redeemCode', code: 'K7QM-2XRD-9VHT-PA3C' });
    expect(shownAtRedeem.length > 0 && shownAtRedeem.every(Boolean)).toBe(true);
    expect(root.textContent).toContain(TEXT.connection.connectedAs('Morgan Lee', 'morgan@example.test'));
    expect(root.textContent).toContain(TEXT.connection.sensitiveNotShared);
    expect(root.querySelector('[data-disclosure]')).toBeNull();
  });

  it('shows the connection, disconnects, and explains expired, revoked, a version mismatch and refused storage', async () => {
    const worker = createFakeWorker();
    worker.on('auth/disconnect', () => ({ ok: true, data: authStatus({ connection: 'not-connected', account: null, scopes: [], expiresAt: null }) }));
    const root = await open(worker);
    expect(root.textContent).toContain(TEXT.connection.connectedAs('Morgan Lee', 'morgan@example.test'));
    expect(root.textContent).toContain(TEXT.connection.sensitiveShared);
    expect(button(root, TEXT.connection.connect)).toBeNull();
    await click(button(root, TEXT.connection.disconnect));
    expect(worker.sentOfType('auth/disconnect')).toHaveLength(1);
    expect(root.textContent).toContain(TEXT.connection.disconnected);
    expect(root.querySelector('[data-disclosure]')).not.toBeNull();

    for (const [status, text] of [
      [authStatus({ connection: 'expired', account: null }), TEXT.connection.expired],
      [authStatus({ connection: 'revoked', account: null }), TEXT.connection.revoked],
      [authStatus({ versionMismatch: true }), TEXT.connection.versionMismatch],
      [authStatus({ storageAccess: 'refused' }), TEXT.connection.storageRefused],
    ] as const) {
      const each = createFakeWorker();
      each.script.auth = status;
      expect((await open(each)).textContent, text).toContain(text);
    }
  });

  it('clears the saved runs and says how many went', async () => {
    const worker = createFakeWorker();
    worker.on('runs/clear', () => ({ ok: true, data: { cleared: 3 } }));
    const root = await open(worker);
    await click(button(root, TEXT.data.clear));
    expect(worker.sentOfType('runs/clear')).toEqual([{ v: 1, type: 'runs/clear' }]);
    expect(root.textContent).toContain(TEXT.data.cleared(3));
  });
});

describe('Options › Auto-apply and Sign-in (v3 Phase 5)', () => {
  it('turns Run auto-apply on only after the person confirms, once; shows the status, Stop and TailorIT’s page', async () => {
    const worker = createFakeWorker();
    const root = await open(worker);
    const card = root.querySelector<HTMLElement>('[data-card="agent"]')!;
    expect(card.querySelector('h2')?.textContent).toBe(TEXT.agent.heading);
    const run = setting(card, 'agent.on');
    expect(run.checked).toBe(false);
    expect(card.querySelector('[data-agent-line]')?.textContent).toBe(COPY.agent.line(worker.script.agent));
    expect(card.querySelector<HTMLAnchorElement>('a[data-tailorit-link="auto-apply"]')?.href)
      .toMatch(/\/auto-apply$/);
    // The first time: the confirmation, and nothing sent until the person confirms.
    await click(run);
    expect(card.querySelector('[data-agent-confirm]')?.textContent).toContain(TEXT.agent.confirm);
    expect(worker.sentOfType('agent/set')).toEqual([]);
    await click(card.querySelector<HTMLButtonElement>('button[data-action="agent-cancel"]')!);
    expect(card.querySelector('[data-agent-confirm]')).toBeNull();
    expect(setting(card, 'agent.on').checked).toBe(false);
    await click(setting(card, 'agent.on'));
    await click(card.querySelector<HTMLButtonElement>('button[data-action="agent-confirm"]')!);
    expect(worker.sentOfType('agent/set')).toEqual([{ v: 1, type: 'agent/set', on: true, confirmed: true }]);
    expect(setting(card, 'agent.on').checked).toBe(true);
    // Stop: off, the job running left for the person.
    await click(card.querySelector<HTMLButtonElement>('button[data-action="agent-stop"]')!);
    expect(worker.sentOfType('agent/stop')).toHaveLength(1);
    expect(setting(card, 'agent.on').checked).toBe(false);
    // Confirmed once: on again at a click, with no question.
    await click(setting(card, 'agent.on'));
    expect(card.querySelector('[data-agent-confirm]')).toBeNull();
    expect(worker.sentOfType('agent/set').at(-1)).toEqual({ v: 1, type: 'agent/set', on: true });
  });

  it('cannot be turned on while not allowed, and says why', async () => {
    const worker = createFakeWorker();
    worker.script.agent = { ...worker.script.agent, allowed: false, blocked: 'no-scope' };
    const root = await open(worker);
    const card = root.querySelector<HTMLElement>('[data-card="agent"]')!;
    expect(setting(card, 'agent.on').disabled).toBe(true);
    expect(card.querySelector('[data-agent-blocked]')?.textContent).toBe(TEXT.agent.blocked['no-scope']);
  });

  it('offers Sign-in’s Auto only with a job-site password saved (jr6) and the disclosure acknowledged, saying how otherwise', async () => {
    const worker = createFakeWorker();
    // A connection holding credentials:read no longer counts (jr6): the password is this browser's Sign-up Information.
    worker.script.auth = authStatus({ scopes: ['profile:read', 'agent:run', 'credentials:read'], signUp: 'not-set' });
    const root = await open(worker);
    expect(setting(root, 'modes.signIn.manual').checked).toBe(true);
    expect(setting(root, 'modes.signIn.auto').disabled).toBe(true);
    // v4 ui: why, in the group's "?".
    const group = root.querySelector<HTMLElement>('[data-setting-group="modes.signIn"]')!;
    expect(group.dataset.modeBlocked).toBe('auto');
    expect(group.querySelector('[role="tooltip"]')?.textContent).toBe(`${TEXT.modes.signIn.help} ${TEXT.modes.signIn.needsPassword}`);
    unmountAll();
    const allowed = createFakeWorker();
    allowed.script.auth = authStatus({ scopes: ['profile:read', 'agent:run'], signUp: 'set' });
    const again = await open(allowed);
    expect(setting(again, 'modes.signIn.auto').disabled).toBe(false);
    const open_ = again.querySelector<HTMLElement>('[data-setting-group="modes.signIn"]')!;
    expect(open_.dataset.modeBlocked).toBeUndefined();
    expect(open_.querySelector('[role="tooltip"]')?.textContent).toBe(TEXT.modes.signIn.help);
    await click(setting(again, 'modes.signIn.auto'));
    expect(saves(allowed).at(-1)).toEqual({ ...DEFAULT_SETTINGS, modes: { ...DEFAULT_SETTINGS.modes, signIn: 'auto' } });
  });
});

describe('the options page: Where Autofill works (v3 Phase 8)', () => {
  afterEach(() => unmountAll());

  it("asks Chrome for every https page on the person's click, then turns the company career sites on", async () => {
    const worker = createFakeWorker();
    let state = { on: false, granted: false };
    worker.on('sites/get', () => ({ ok: true, data: state }));
    worker.on('sites/set', (message) => {
      state = { on: message.on as boolean, granted: message.on as boolean };
      return { ok: true, data: state };
    });
    const root = await open(worker);
    const toggle = setting(root, 'sites.on');
    expect(toggle.checked).toBe(false);
    await click(toggle);
    await settle();
    expect(worker.platform.hostRequests).toEqual([['https://*/*']]);
    expect(worker.sentOfType('sites/set')).toEqual([{ v: 1, type: 'sites/set', on: true }]);
    expect(setting(root, 'sites.on').checked).toBe(true);
    // Off: nothing is asked of Chrome; the worker gives the permission back.
    await click(setting(root, 'sites.on'));
    await settle();
    expect(worker.platform.hostRequests).toHaveLength(1);
    expect(worker.sentOfType('sites/set').at(-1)).toEqual({ v: 1, type: 'sites/set', on: false });
    expect(setting(root, 'sites.on').checked).toBe(false);
  });

  it("stays off when Chrome does not give the permission, and says when Chrome's was taken back", async () => {
    const worker = createFakeWorker();
    worker.on('sites/get', () => ({ ok: true, data: { on: true, granted: false } }));
    worker.platform.requestHosts = async (origins) => {
      worker.platform.hostRequests.push([...origins]);
      return false;
    };
    const root = await open(worker);
    expect(setting(root, 'sites.on').checked).toBe(false);
    expect(root.textContent).toContain(TEXT.sites.needsPermission);
    await click(setting(root, 'sites.on'));
    await settle();
    expect(worker.sentOfType('sites/set')).toEqual([]);
    expect(root.textContent).toContain(TEXT.sites.refused);
  });

  // v5 p1-rules (PLAN decision 10): the permission is the install's own (every https and http page is a required host),
  // so a choice that could not be saved gives nothing back (the Phase 8 review's P8 gave back an optional one).
  it('gives nothing back when the choice could not be saved: the permission is the install’s', async () => {
    const worker = createFakeWorker();
    worker.on('sites/get', () => ({ ok: true, data: { on: false, granted: true } }));
    worker.on('sites/set', () => ({ ok: false, error: 'internal' }));
    const root = await open(worker);
    await click(setting(root, 'sites.on'));
    await settle();
    expect(worker.platform.hostRequests).toEqual([['https://*/*']]);
    expect(worker.platform.hostRemovals).toEqual([]);
    expect(setting(root, 'sites.on').checked).toBe(false);
    expect(root.textContent).toContain(TEXT.sites.failed);
  });
});

describe('the options page left open (the audit of 2026-11-06, M4)', () => {
  afterEach(() => unmountAll());

  it('reads the settings again when the worker says they changed, and saves its change with what it read', async () => {
    const worker = createFakeWorker();
    const root = await open(worker);
    expect(setting(root, 'modes.next.manual').checked).toBe(true);
    // The side panel's gear turns Next page to Auto meanwhile; the worker tells every page.
    const gear: Settings = { ...DEFAULT_SETTINGS, modes: { ...DEFAULT_SETTINGS.modes, next: 'auto' } };
    worker.script.settings = gear;
    await act(async () => {
      for (const port of worker.ports) port.post({ v: 1, type: 'panel/changed', what: 'settings' });
    });
    await settle();
    expect(setting(root, 'modes.next.auto').checked).toBe(true);
    // The page's own change goes with the settings it read, so the worker applies that change alone.
    await click(setting(root, 'llm.classify'));
    const sent = worker.sentOfType('settings/save').at(-1)!;
    expect(sent.base).toEqual(gear);
    expect(sent.settings).toEqual({ ...gear, llm: { ...gear.llm, classify: false } });
  });

  it('reads the settings again when it is seen again', async () => {
    const worker = createFakeWorker();
    const root = await open(worker);
    const reads = worker.sentOfType('settings/get').length;
    worker.script.settings = { ...DEFAULT_SETTINGS, modes: { ...DEFAULT_SETTINGS.modes, submit: 'auto' } };
    await act(async () => window.dispatchEvent(new Event('focus')));
    await settle();
    expect(worker.sentOfType('settings/get').length).toBe(reads + 1);
    expect(setting(root, 'modes.submit.auto').checked).toBe(true);
  });
});

describe('the Documents card (v1.4 F, PLAN decision 18)', () => {
  afterEach(() => unmountAll());

  const card = (root: ParentNode) => root.querySelector<HTMLElement>('[data-card="documents"]')!;
  const select = (root: ParentNode, kind: string) =>
    card(root).querySelector<HTMLSelectElement>(`[data-template-field="${kind}"] select`)!;
  const choose = async (field: HTMLSelectElement, value: string) => act(async () => {
    field.value = value;
    field.dispatchEvent(new Event('change', { bubbles: true }));
  });

  it('reads the profile’s two templates with TailorIT’s lists, and saves them alone', async () => {
    const worker = createFakeWorker();
    worker.script.documents = { ...(worker.script.documents as Extract<typeof worker.script.documents,
      { outcome: 'ready' }>), resumeTemplateId: 'one-column-slate', coverLetterTemplateId: 'gone-template' };
    const root = await open(worker);
    expect(worker.sentOfType('panel/documents')).toEqual([{ v: 1, type: 'panel/documents' }]);
    expect(select(root, 'resume').value).toBe('one-column-slate');
    // A stored template TailorIT no longer lists stays a choice, named as such: nothing changes unasked.
    expect(select(root, 'coverLetter').value).toBe('gone-template');
    expect(select(root, 'coverLetter').selectedOptions[0]?.textContent).toBe(COPY.documents.missing);
    const save = card(root).querySelector<HTMLButtonElement>('button[data-action="save-documents"]')!;
    expect(save.disabled).toBe(true);
    await choose(select(root, 'resume'), '');
    await choose(select(root, 'coverLetter'), '9b2e4f61-7c3a-4d8e-b1f0-5a6c2d9e8f47');
    await click(save);
    expect(worker.sentOfType('panel/documents').at(-1)).toEqual({ v: 1, type: 'panel/documents',
      save: { resumeTemplateId: null, coverLetterTemplateId: '9b2e4f61-7c3a-4d8e-b1f0-5a6c2d9e8f47' } });
    expect(card(root).querySelector('[data-documents-note]')?.textContent).toBe(COPY.documents.saved);
    expect(select(root, 'resume').selectedOptions[0]?.textContent).toBe(COPY.documents.ownTemplate);
  });

  it('asks nothing until connected, shows them read-only without profile:write, and says a refusal with Try Again', async () => {
    const offline = createFakeWorker();
    offline.script.auth = authStatus({ connection: 'not-connected', account: null, scopes: [], expiresAt: null });
    const off = await open(offline);
    expect(offline.sentOfType('panel/documents')).toEqual([]);
    expect(card(off).textContent).toContain(COPY.documents.refusals['not-connected']);
    unmountAll();
    const reader = createFakeWorker();
    reader.script.documents = { ...(reader.script.documents as Extract<typeof reader.script.documents,
      { outcome: 'ready' }>), canWrite: false };
    const read = await open(reader);
    expect(select(read, 'resume').disabled).toBe(true);
    expect(card(read).querySelector('[data-documents-read-only]')?.textContent).toBe(COPY.documents.readOnly);
    expect(card(read).querySelector('button[data-action="save-documents"]')).toBeNull();
    unmountAll();
    const refusing = createFakeWorker();
    refusing.script.documents = { outcome: 'not-allowed' };
    const refused = await open(refusing);
    expect(card(refused).textContent).toContain(COPY.documents.refusals['not-allowed']);
    refusing.script.documents = (createFakeWorker()).script.documents;
    await click(card(refused).querySelector('button[data-documents-retry]'));
    expect(card(refused).querySelector('[data-documents="ready"]')).not.toBeNull();
  });
});

// ── v2.0 P9 (autofill API 8; docs/design/v2.0/09-extension-api8.md) ──
describe('Options › Auto-apply on autofill API 8 (v2.0 P9)', () => {
  afterEach(() => unmountAll());

  // Undo proof: drop AgentStatusLine's limit line and nothing shows TailorIT's words.
  it('shows TailorIT’s daily-limit words as they are, with Subscribe, and no blocked note of its own', async () => {
    const worker = createFakeWorker();
    const message = 'You have used today’s 7 auto-applies on the Free plan. They start again tomorrow at 7:00.';
    worker.script.agent = { ...worker.script.agent, on: true, confirmed: true, phase: 'blocked', blocked: 'daily-limit',
      limit: { message, resetsAt: Date.UTC(2026, 10, 3, 7) } };
    const root = await open(worker);
    const card = root.querySelector<HTMLElement>('[data-card="agent"]')!;
    const limit = card.querySelector<HTMLElement>('[data-agent-limit]')!;
    expect(limit.textContent).toBe(`${message} ${API8_COPY.subscribe}`);
    const subscribe = limit.querySelector<HTMLAnchorElement>('a[data-tailorit-link="subscribe"]')!;
    expect(subscribe.href).toMatch(/\/settings#account$/);
    expect(subscribe.target).toBe('_blank');
    expect(card.querySelector('[data-agent-blocked]')).toBeNull();
    // Run auto-apply stays on (the agent waits for the reset by itself).
    expect(setting(card, 'agent.on').checked).toBe(true);
    unmountAll();
    // A TailorIT that sent no words: the extension's own.
    const plain = createFakeWorker();
    plain.script.agent = { ...plain.script.agent, on: true, confirmed: true, phase: 'blocked', blocked: 'daily-limit',
      limit: { message: null, resetsAt: Date.UTC(2026, 10, 3, 7) } };
    const again = await open(plain);
    expect(again.querySelector('[data-agent-limit]')?.textContent)
      .toBe(`${API8_COPY.limitReached(Date.UTC(2026, 10, 3, 7))} ${API8_COPY.subscribe}`);
    // Any other block: no limit line.
    unmountAll();
    const other = createFakeWorker();
    other.script.agent = { ...other.script.agent, allowed: false, blocked: 'no-scope' };
    const third = await open(other);
    expect(third.querySelector('[data-agent-limit]')).toBeNull();
  });

  // Undo proof: drop <CloseTab> and the switch is not there.
  it('offers "Close the application tab when it’s submitted", on by default, saved through the worker', async () => {
    const worker = createFakeWorker();
    let stored = true;
    let refuse = false;
    worker.on('autoApply/closeTab', (message) => {
      if (refuse) return { ok: false, error: 'unavailable' };
      if (typeof message.on === 'boolean') stored = message.on;
      return { ok: true, data: { on: stored } };
    });
    const root = await open(worker);
    const card = root.querySelector<HTMLElement>('[data-card="agent"]')!;
    const close = setting(card, 'autoApply.closeTab');
    expect(close.checked).toBe(true);
    expect(card.textContent).toContain(API8_COPY.closeTab);
    await click(close);
    await settle();
    expect(worker.sentOfType('autoApply/closeTab').at(-1)).toEqual({ v: 1, type: 'autoApply/closeTab', on: false });
    expect(setting(card, 'autoApply.closeTab').checked).toBe(false);
    // A refused change shows the switch as it was.
    refuse = true;
    await click(setting(card, 'autoApply.closeTab'));
    await settle();
    expect(setting(card, 'autoApply.closeTab').checked).toBe(false);
    expect(stored).toBe(false);
  });
});
// ── end v2.0 P9 ──

// ── v3.0 X1-EXT (autofill API 9) ──
describe('Options › Job postings (v3.0 X1-EXT; v3.9.1: "Closed job postings" until then)', () => {
  // Undo proof: drop <JobPostings> and the card is not there.
  it('offers "Report closed jobs to TailorIT automatically", on by default, saved through the worker', async () => {
    const worker = createFakeWorker();
    const root = await open(worker);
    const card = root.querySelector<HTMLElement>('[data-card="reports"]')!;
    expect(card.querySelector('h2')?.textContent).toBe(V391_COPY.options.heading);
    expect(card.textContent).toContain(API9_COPY.options.toggle);
    expect(setting(card, 'reports.closedAuto').checked).toBe(true);
    await click(setting(card, 'reports.closedAuto'));
    await settle();
    expect(worker.sentOfType('reports/closedAuto').at(-1)).toEqual({ v: 1, type: 'reports/closedAuto', on: false });
    expect(worker.script.reportClosedAuto).toBe(false);
    expect(setting(card, 'reports.closedAuto').checked).toBe(false);
    // A refused change shows the switch as it was.
    worker.on('reports/closedAuto', () => ({ ok: false, error: 'unavailable' }));
    await click(setting(card, 'reports.closedAuto'));
    await settle();
    expect(setting(card, 'reports.closedAuto').checked).toBe(false);
  });

  it('shows the disclosure with the reports’ line after its second paragraph (version 17), then the automatic adds’ (18)', async () => {
    const worker = createFakeWorker();
    worker.script.auth = authStatus({ connection: 'not-connected', account: null, scopes: [], expiresAt: null });
    const root = await open(worker);
    const paragraphs = [...root.querySelectorAll('[data-disclosure] p')].map((p) => p.textContent);
    expect(paragraphs.slice(0, 5)).toEqual([...DISCLOSURE_PARAGRAPHS.slice(0, 5)]);
    expect(paragraphs[2]).toBe(API9_COPY.disclosure);
    expect(paragraphs[3]).toBe(V391_COPY.disclosure);
    expect(DISCLOSURE_PARAGRAPHS).toEqual([TEXT.connection.disclosure[0], TEXT.connection.disclosure[1], API9_COPY.disclosure,
      V391_COPY.disclosure, ...TEXT.connection.disclosure.slice(2)]);
  });
});
// ── end v3.0 X1-EXT ──

// ── v3.9.1 (TailorIT's v391 AUTO) ──
describe('Options › Job postings › "Add new jobs I open to TailorIT automatically" (v3.9.1)', () => {
  // Undo proof: drop the Toggle of reports.newAuto and the first expectation fails.
  it('offers it first in the card, on by default, saved through the worker; a refused change shows it as it was', async () => {
    const worker = createFakeWorker();
    const root = await open(worker);
    const card = root.querySelector<HTMLElement>('[data-card="reports"]')!;
    const toggles = [...card.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')].map((input) => input.dataset.setting);
    expect(toggles).toEqual(['reports.newAuto', 'reports.closedAuto']);
    expect(card.textContent).toContain(V391_COPY.options.toggle);
    expect(setting(card, 'reports.newAuto').checked).toBe(true);
    await click(setting(card, 'reports.newAuto'));
    await settle();
    expect(worker.sentOfType('reports/newAuto').at(-1)).toEqual({ v: 1, type: 'reports/newAuto', on: false });
    expect(worker.script.addNewAuto).toBe(false);
    expect(setting(card, 'reports.newAuto').checked).toBe(false);
    // The closed reports' switch is its own.
    expect(setting(card, 'reports.closedAuto').checked).toBe(true);
    worker.on('reports/newAuto', () => ({ ok: false, error: 'unavailable' }));
    await click(setting(card, 'reports.newAuto'));
    await settle();
    expect(setting(card, 'reports.newAuto').checked).toBe(false);
  });

  it('shows the card only once both switches read (an older worker that answers neither shows none)', async () => {
    const worker = createFakeWorker();
    worker.on('reports/newAuto', () => ({ ok: false, error: 'unavailable' }));
    const root = await open(worker);
    expect(root.querySelector('[data-card="reports"]')).toBeNull();
  });
});
// ── end v3.9.1 ──
