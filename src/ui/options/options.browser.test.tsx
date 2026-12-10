/*
 * The options page (it opens in a tab). 2026-12-06 (the owner: "all settings page is useless. all settings will be on
 * settings"): it keeps the connection (the first-run disclosure and its consent line before Connect and the typed code)
 * and Sign-up Information, and says where the rest went; every setting is tested in the panel's Settings
 * (ui/panel/settings-rows.browser.test.tsx). 2026-12-09 (the owner's D8): a changed notice first on the page, and
 * Submit and Sign-in (the choices the sidebar on a job page cannot make), each saying why it acts as Manual.
 */
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '../../core/types/settings';
import { COPY } from '../../shared/copy';
import { authStatus, button, click, createFakeWorker, mount, settle, typeInto, unmountAll, type FakeWorker } from '../ui.testkit';
import type { FrameScheduler } from './countdown';
import { Options } from './Options';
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

describe('the options page', () => {
  afterEach(() => unmountAll());

  it('holds the connection, Sign-up Information and (2026-12-09) Submit and Sign-in, and says the rest is in the panel (2026-12-06)', async () => {
    const worker = createFakeWorker();
    const root = await open(worker);
    expect([...root.querySelectorAll<HTMLElement>('[data-card]')].map((card) => card.dataset.card))
      .toEqual(['connection', 'signup', 'modes']);
    expect(root.querySelector('[data-options-moved]')?.textContent).toBe(TEXT.moved);
    // 2026-12-09 (the owner's D8): the one card of settings is the choices the sidebar on a job page cannot make; no
    // other setting is drawn here, and nothing is saved until the person changes one.
    const modes = root.querySelector<HTMLElement>('#settings-modes')!;
    expect(modes.querySelector('h2')?.textContent).toBe(TEXT.auto.heading);
    expect([...root.querySelectorAll<HTMLInputElement>('[data-setting]')].map((input) => input.dataset.setting))
      .toEqual(['modes.submit', 'modes.signIn', 'modes.agentSkip.requiredEmpty', 'modes.agentSkip.noAi',
        'modes.agentSkip.legalGuess']);
    expect([...root.querySelectorAll('[data-setting]')].every((input) => modes.contains(input))).toBe(true);
    expect(root.querySelector('[data-telemetry], [data-card="agent"], [data-card="reports"]')).toBeNull();
    expect(worker.sentOfType('settings/get')).toHaveLength(1);
    expect(worker.sentOfType('settings/save')).toEqual([]);
    // Not connected: no such card (connecting comes first).
    const off = createFakeWorker();
    off.script.auth = authStatus({ connection: 'not-connected', account: null, scopes: [], expiresAt: null });
    expect([...(await open(off)).querySelectorAll<HTMLElement>('[data-card]')].map((card) => card.dataset.card))
      .toEqual(['connection', 'signup']);
  });

  // 2026-12-09 (the owner's D8: "the on-page sidebar still cannot raise autonomy but says so and opens the Options page").
  // Undo proof: drop the card, or its save, and the person has no page where Submit's Auto can be chosen from a link.
  it('saves Submit, Sign-in and the skip rules at once, with the settings it read as the base, and shows a refusal as it was', async () => {
    const worker = createFakeWorker();
    worker.script.auth = authStatus({ signUp: 'set', disclosure: 'current', holds: { submit: [], signIn: [] },
      payToAi: true });
    const root = await open(worker);
    const setting = (name: string) => root.querySelector<HTMLInputElement>(`input[data-setting="${name}"]`)!;
    await click(setting('modes.submit'));
    expect(worker.sentOfType('settings/save')).toEqual([{ v: 1, type: 'settings/save', base: DEFAULT_SETTINGS,
      settings: { ...DEFAULT_SETTINGS, modes: { ...DEFAULT_SETTINGS.modes, submit: 'auto' } } }]);
    expect(worker.script.settings.modes.submit).toBe('auto');
    expect(setting('modes.submit').checked).toBe(true);
    expect(root.querySelector('[data-auto-note]')?.textContent).toBe(TEXT.saved);
    await click(setting('modes.signIn'));
    expect(worker.script.settings.modes.signIn).toBe('auto');
    await click(setting('modes.agentSkip.requiredEmpty'));
    expect(worker.script.settings.modes.agentSkip.requiredEmpty).toBe(false);
    // A save the worker refuses: shown as it was, and said.
    worker.on('settings/save', () => ({ ok: false, error: 'unavailable' }));
    await click(setting('modes.submit'));
    expect(setting('modes.submit').checked).toBe(true);
    expect(root.querySelector('[data-auto-note]')?.textContent).toBe(TEXT.notSaved);
  });

  it('says why Sign-in’s Auto cannot be chosen and why a chosen Auto acts as Manual, linking to this page’s own card', async () => {
    const worker = createFakeWorker();
    // No job-site password saved: Sign-in's Auto cannot be chosen, and its line points at Sign-up Information.
    const root = await open(worker);
    const blocked = root.querySelector<HTMLElement>('[data-setting-group="modes.signIn"] [data-blocked="password"]')!;
    expect(blocked.textContent).toBe(`${TEXT.modes.signIn.needsPassword} ${TEXT.modes.held.blockedFix.password}`);
    const fix = blocked.querySelector<HTMLAnchorElement>('a')!;
    expect([fix.getAttribute('href'), fix.target]).toEqual(['#settings-signup', '']);
    expect(root.querySelector('#settings-signup')).not.toBeNull();
    unmountAll();
    // Submit and Sign-in on Auto, the notice not acknowledged: each says it acts as Manual, and where to fix it.
    const held = createFakeWorker();
    held.script.settings = { ...DEFAULT_SETTINGS, modes: { ...DEFAULT_SETTINGS.modes, submit: 'auto', signIn: 'auto' } };
    held.script.auth = authStatus({ signUp: 'set', disclosure: 'changed', payToAi: false,
      holds: { submit: ['disclosure'], signIn: ['disclosure'] } });
    const page = await open(held);
    for (const mode of ['submit', 'signIn'] as const) {
      const line = page.querySelector<HTMLElement>(`[data-setting-group="modes.${mode}"] [data-held="${mode}"]`)!;
      expect(line.textContent, mode).toBe(`${TEXT.modes.held.line(mode, ['disclosure'])} ${TEXT.modes.held.fix.disclosure}`);
      expect(line.querySelector('a')?.getAttribute('href')).toBe('#settings-notice');
    }
    expect(page.querySelector('#settings-notice')).not.toBeNull();
  });

  // 2026-12-09 (the owner's D8: "Make the 'I understand' for an updated notice unmissable on the Options page"; D1b: a
  // notice changed about pay alone holds nothing else). Undo proof: draw it inside the connection's card again and it is
  // no longer first.
  it('shows a changed notice first on the page, what waits for it in view, and I understand', async () => {
    for (const [holds, waits] of [[{ submit: ['disclosure'], signIn: ['disclosure', 'password'] }, 'all'],
      [{ submit: [], signIn: ['password'] }, 'pay']] as const) {
      const worker = createFakeWorker();
      worker.script.auth = authStatus({ disclosure: 'changed', holds: { submit: [...holds.submit],
        signIn: [...holds.signIn] }, payToAi: false });
      worker.on('auth/acknowledgeDisclosure', () => {
        worker.script.auth = authStatus({ disclosure: 'current', holds: { submit: [], signIn: ['password'] }, payToAi: true });
        return { ok: true, data: worker.script.auth };
      });
      const root = await open(worker);
      const banner = root.querySelector<HTMLElement>('[data-notice-banner]')!;
      expect(banner.id).toBe('settings-notice');
      // First on the page, before every card.
      expect(root.querySelector('main')!.querySelector('header')!.nextElementSibling).toBe(banner);
      expect(banner.dataset.disclosureWaits).toBe(waits);
      const said = banner.querySelector<HTMLElement>('[data-disclosure-held]')!;
      expect(said.textContent).toBe(waits === 'pay' ? COPY.panel.disclosureChanged.heldPay
        : COPY.panel.disclosureChanged.held);
      expect(said.checkVisibility()).toBe(true);
      // The connection's card no longer draws a second one.
      expect(root.querySelectorAll('[data-disclosure-changed]')).toHaveLength(1);
      await click(banner.querySelector('button[data-action="acknowledge-disclosure"]'));
      expect(worker.sentOfType('auth/acknowledgeDisclosure')).toEqual([{ v: 1, type: 'auth/acknowledgeDisclosure' }]);
      expect(root.querySelector('[data-notice-banner]')).toBeNull();
      unmountAll();
    }
  });

  it('brings the card its address names into view once that card is drawn (the sidebar’s links)', async () => {
    const scrolled: string[] = [];
    const spy = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element) {
      scrolled.push(this.id);
    });
    const before = window.location.href;
    try {
      for (const section of ['settings-modes', 'settings-notice']) {
        window.history.replaceState(null, '', `#${section}`);
        const worker = createFakeWorker();
        worker.script.auth = authStatus({ disclosure: 'changed', holds: { submit: ['disclosure'], signIn: ['disclosure'] } });
        await open(worker);
        await settle();
        unmountAll();
      }
      expect(scrolled).toEqual(['settings-modes', 'settings-notice']);
    } finally {
      window.history.replaceState(null, '', before);
      spy.mockRestore();
    }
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
