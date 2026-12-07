/*
 * The options page (it opens in a tab). 2026-12-06 (the owner: "all settings page is useless. all settings will be on
 * settings"): it keeps the connection (the first-run disclosure and its consent line before Connect and the typed code)
 * and Sign-up Information, and says where the rest went; every setting is tested in the panel's Settings
 * (ui/panel/settings-rows.browser.test.tsx).
 */
import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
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

  it('holds only the connection and Sign-up Information, and says the rest is in the panel (2026-12-06)', async () => {
    const worker = createFakeWorker();
    const root = await open(worker);
    expect([...root.querySelectorAll<HTMLElement>('[data-card]')].map((card) => card.dataset.card))
      .toEqual(['connection', 'signup']);
    expect(root.querySelector('[data-options-moved]')?.textContent).toBe(TEXT.moved);
    // No setting is drawn here, and nothing is read or saved for one.
    expect(root.querySelector('[data-setting], [data-telemetry], [data-card="agent"], [data-card="reports"]')).toBeNull();
    expect(worker.sentOfType('settings/get')).toEqual([]);
    expect(worker.sentOfType('settings/save')).toEqual([]);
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
