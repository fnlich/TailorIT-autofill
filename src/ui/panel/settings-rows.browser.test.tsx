/*
 * 2026-12-06 (the owner: "all settings page is useless. all settings will be on settings"): the controls that moved from
 * the options page into the panel's Settings (ui/page/settings-extras.tsx, ui/page/modes.tsx), over the scripted
 * worker: Run auto-apply and its one-time confirmation, Close the application tab, TailorIT's daily-limit words; the
 * job postings' two switches and Company career sites (Chrome asked inside the click); the consent boxes' closed list;
 * Clear saved runs; the connection's row (Disconnect, and Connect with the notice's consent line under it). The ones
 * whose messages the sidebar on the page may not send say so there instead.
 */
import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { CONSENT_CATEGORIES } from '../../core/enums';
import { COPY } from '../../shared/copy';
import { API8_COPY } from '../options/copy-api8';
import { API9_COPY } from '../options/copy-api9';
import { V391_COPY } from '../options/copy-v391';
import { adoptPageStyles } from '../page/styles';
import type { SidebarMount } from '../../shared/sidebar';
import { createSidebarApp } from '../sidebar/mount';
import { authStatus, click, createFakeWorker, mount, SEEN_AT_ONCE, settle, unmountAll, type FakeWorker } from '../ui.testkit';
import { Panel } from './Panel';
import { SettingsView } from './SettingsView';

const TEXT = COPY.options;

/** The panel's Settings view, its gear pressed. */
async function settingsOf(worker: FakeWorker): Promise<HTMLElement> {
  adoptPageStyles(document);
  const root = await mount(<Panel platform={worker.platform} pinnedTabId={5} seenClock={SEEN_AT_ONCE} />);
  await settle();
  await click(root.querySelector('button[data-panel-settings]'));
  await settle();
  return root.querySelector<HTMLElement>('[data-settings-view]')!;
}

const setting = (root: ParentNode, name: string) => root.querySelector<HTMLInputElement>(`input[data-setting="${name}"]`)!;

afterEach(() => unmountAll());

describe('Settings › Auto-Apply (v3 Phase 5, v2.0 P9; the options page until 2026-12-06)', () => {
  it('turns Run auto-apply on only after the person confirms, once; shows the status, Stop and TailorIT’s page', async () => {
    const worker = createFakeWorker();
    const settings = await settingsOf(worker);
    const rows = settings.querySelector<HTMLElement>('[data-settings-auto-apply]')!;
    expect(rows.closest('[data-setting-section]')?.getAttribute('data-setting-section')).toBe('auto-apply');
    expect(setting(rows, 'agent.on').checked).toBe(false);
    expect(rows.querySelector('[data-agent-line]')?.textContent).toBe(COPY.agent.line(worker.script.agent));
    expect(rows.querySelector<HTMLAnchorElement>('a[data-tailorit-link="auto-apply"]')?.href).toMatch(/\/auto-apply$/);
    // The first time: the confirmation, and nothing sent until the person confirms.
    await click(setting(rows, 'agent.on'));
    expect(rows.querySelector('[data-agent-confirm]')?.textContent).toContain(TEXT.agent.confirm);
    expect(worker.sentOfType('agent/set')).toEqual([]);
    await click(rows.querySelector('button[data-action="agent-cancel"]'));
    expect(rows.querySelector('[data-agent-confirm]')).toBeNull();
    expect(setting(rows, 'agent.on').checked).toBe(false);
    await click(setting(rows, 'agent.on'));
    await click(rows.querySelector('button[data-action="agent-confirm"]'));
    expect(worker.sentOfType('agent/set')).toEqual([{ v: 1, type: 'agent/set', on: true, confirmed: true }]);
    expect(setting(rows, 'agent.on').checked).toBe(true);
    await click(rows.querySelector('button[data-action="agent-stop"]'));
    expect(worker.sentOfType('agent/stop')).toHaveLength(1);
    expect(setting(rows, 'agent.on').checked).toBe(false);
    // Confirmed once: on again at a click, with no question.
    await click(setting(rows, 'agent.on'));
    expect(rows.querySelector('[data-agent-confirm]')).toBeNull();
    expect(worker.sentOfType('agent/set').at(-1)).toEqual({ v: 1, type: 'agent/set', on: true });
    // None of it is the Settings' draft: Save stays grey.
    expect(settings.querySelector<HTMLButtonElement>('button[data-action="save-settings"]')!.disabled).toBe(true);
  });

  it('cannot be turned on while not allowed, and says why; TailorIT’s daily-limit words as they are', async () => {
    const blocked = createFakeWorker();
    blocked.script.agent = { ...blocked.script.agent, allowed: false, blocked: 'no-scope' };
    const settings = await settingsOf(blocked);
    expect(setting(settings, 'agent.on').disabled).toBe(true);
    expect(settings.querySelector('[data-agent-blocked]')?.textContent).toBe(TEXT.agent.blocked['no-scope']);
    unmountAll();
    const limited = createFakeWorker();
    const message = 'You have used today’s 7 auto-applies on the Free plan. They start again tomorrow at 7:00.';
    limited.script.agent = { ...limited.script.agent, on: true, confirmed: true, phase: 'blocked', blocked: 'daily-limit',
      limit: { message, resetsAt: Date.UTC(2026, 10, 3, 7) } };
    const again = await settingsOf(limited);
    const limit = again.querySelector<HTMLElement>('[data-settings-auto-apply] [data-agent-limit]')!;
    expect(limit.textContent).toBe(`${message} ${API8_COPY.subscribe}`);
    expect(again.querySelector('[data-agent-blocked]')).toBeNull();
    expect(setting(again, 'agent.on').checked).toBe(true);
  });

  it('offers "Close the application tab when it’s submitted", on by default, saved through the worker', async () => {
    const worker = createFakeWorker();
    let stored = true;
    let refuse = false;
    worker.on('autoApply/closeTab', (message) => {
      if (refuse) return { ok: false, error: 'unavailable' };
      if (typeof message.on === 'boolean') stored = message.on;
      return { ok: true, data: { on: stored } };
    });
    const settings = await settingsOf(worker);
    const close = setting(settings, 'autoApply.closeTab');
    expect(close.checked).toBe(true);
    expect(close.closest('.tia-setrow')?.textContent).toContain(API8_COPY.closeTab);
    await click(close);
    expect(worker.sentOfType('autoApply/closeTab').at(-1)).toEqual({ v: 1, type: 'autoApply/closeTab', on: false });
    expect(setting(settings, 'autoApply.closeTab').checked).toBe(false);
    // A refused change shows the box as it was.
    refuse = true;
    await click(setting(settings, 'autoApply.closeTab'));
    expect(setting(settings, 'autoApply.closeTab').checked).toBe(false);
    expect(stored).toBe(false);
  });
});

describe('Settings › TailorIT: the job postings and Company career sites (the first-run notice’s off-switches)', () => {
  it('offers both job-posting switches, on by default, each saved through the worker; a refused change shows it as it was', async () => {
    const worker = createFakeWorker();
    const settings = await settingsOf(worker);
    const group = settings.querySelector<HTMLElement>('[data-setting-section="tailorit"]')!;
    expect(group.textContent).toContain(V391_COPY.options.toggle);
    expect(group.textContent).toContain(API9_COPY.options.toggle);
    expect([setting(group, 'reports.newAuto').checked, setting(group, 'reports.closedAuto').checked]).toEqual([true, true]);
    await click(setting(group, 'reports.newAuto'));
    expect(worker.sentOfType('reports/newAuto').at(-1)).toEqual({ v: 1, type: 'reports/newAuto', on: false });
    expect(worker.script.addNewAuto).toBe(false);
    await click(setting(group, 'reports.closedAuto'));
    expect(worker.sentOfType('reports/closedAuto').at(-1)).toEqual({ v: 1, type: 'reports/closedAuto', on: false });
    expect(worker.script.reportClosedAuto).toBe(false);
    worker.on('reports/newAuto', () => ({ ok: false, error: 'unavailable' }));
    await click(setting(group, 'reports.newAuto'));
    expect(setting(group, 'reports.newAuto').checked).toBe(false);
  });

  it("asks Chrome for every https page inside the person's click, then turns the company career sites on", async () => {
    const worker = createFakeWorker();
    let state = { on: false, granted: false };
    worker.on('sites/get', () => ({ ok: true, data: state }));
    worker.on('sites/set', (message) => {
      state = { on: message.on as boolean, granted: message.on as boolean };
      return { ok: true, data: state };
    });
    const settings = await settingsOf(worker);
    expect(setting(settings, 'sites.on').checked).toBe(false);
    await click(setting(settings, 'sites.on'));
    await settle();
    expect(worker.platform.hostRequests).toEqual([['https://*/*']]);
    expect(worker.sentOfType('sites/set')).toEqual([{ v: 1, type: 'sites/set', on: true }]);
    expect(setting(settings, 'sites.on').checked).toBe(true);
    // Off: nothing is asked of Chrome.
    await click(setting(settings, 'sites.on'));
    await settle();
    expect(worker.platform.hostRequests).toHaveLength(1);
    expect(worker.sentOfType('sites/set').at(-1)).toEqual({ v: 1, type: 'sites/set', on: false });
  });

  it("stays off when Chrome does not give the permission, and says when Chrome's was taken back", async () => {
    const worker = createFakeWorker();
    worker.on('sites/get', () => ({ ok: true, data: { on: true, granted: false } }));
    worker.platform.requestHosts = async (origins) => {
      worker.platform.hostRequests.push([...origins]);
      return false;
    };
    const settings = await settingsOf(worker);
    expect(setting(settings, 'sites.on').checked).toBe(false);
    expect(settings.textContent).toContain(TEXT.sites.needsPermission);
    await click(setting(settings, 'sites.on'));
    await settle();
    expect(worker.sentOfType('sites/set')).toEqual([]);
    expect(settings.textContent).toContain(TEXT.sites.refused);
  });
});

describe('Settings › Agreement Boxes and Saved Runs', () => {
  it('offers only the closed list of consent kinds, under Required only, with a warning on certify; saved with Save', async () => {
    const worker = createFakeWorker();
    const settings = await settingsOf(worker);
    // All agreements (the default): no kind to choose.
    expect(setting(settings, 'modes.consents').checked).toBe(true);
    expect(settings.querySelector('[data-setting^="consent."]')).toBeNull();
    await click(setting(settings, 'modes.consents'));
    expect([...settings.querySelectorAll<HTMLInputElement>('input[data-setting^="consent."]')]
      .map((input) => input.dataset.setting)).toEqual(CONSENT_CATEGORIES.map((category) => `consent.${category}`));
    expect(settings.querySelector('[data-warning="certify"]')?.textContent).toBe(TEXT.consent.certifyWarning);
    await click(setting(settings, 'consent.marketing'));
    await click(settings.querySelector('button[data-action="save-settings"]'));
    const sent = worker.sentOfType('settings/save').at(-1)!.settings as { modes: { consents: string };
      preapprovedConsent: string[] };
    expect(sent.modes.consents).toBe('required');
    expect(sent.preapprovedConsent).toContain('marketing');
  });

  it('clears the saved runs and says how many went', async () => {
    const worker = createFakeWorker();
    worker.on('runs/clear', () => ({ ok: true, data: { cleared: 3 } }));
    const settings = await settingsOf(worker);
    await click(settings.querySelector('button[data-action="clear-runs"]'));
    expect(worker.sentOfType('runs/clear')).toEqual([{ v: 1, type: 'runs/clear' }]);
    expect(settings.textContent).toContain(TEXT.data.cleared(3));
  });
});

describe('Settings › the connection (2026-12-06: "Connect with ...")', () => {
  it('disconnects from the row, and the panel follows what the worker answered', async () => {
    const worker = createFakeWorker();
    worker.on('auth/disconnect', () => ({ ok: true, data: authStatus({ connection: 'not-connected', account: null,
      scopes: [], expiresAt: null }) }));
    const settings = await settingsOf(worker);
    const row = settings.querySelector<HTMLElement>('[data-settings-section="connection"]')!;
    expect(row.dataset.connection).toBe('connected');
    await click(row.querySelector('button[data-action="disconnect"]'));
    expect(worker.sentOfType('auth/disconnect')).toHaveLength(1);
  });

  it('puts the notice’s consent line under Connect With TailorIT where it is not connected', async () => {
    const worker = createFakeWorker();
    worker.script.auth = authStatus({ connection: 'expired', account: null });
    adoptPageStyles(document);
    // The Settings view itself (the panel shows its set-up view while not connected).
    const root = await mount(<SettingsView platform={worker.platform} settings={worker.script.settings}
      status={worker.script.auth} onClose={() => undefined} onSaved={() => undefined} onAutofillInfo={() => undefined} />);
    await settle();
    const row = root.querySelector<HTMLElement>('[data-settings-section="connection"]')!;
    const connect = row.querySelector<HTMLButtonElement>('button[data-action="connect"]')!;
    expect(connect.textContent).toBe(COPY.settingsView.connect);
    const fold = row.querySelector('[data-consent-fold]')!;
    expect(fold.textContent).toContain(TEXT.connection.consentBy(COPY.settingsView.connect));
    expect(connect.compareDocumentPosition(fold) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await click(connect);
    expect(worker.sentOfType('auth/startPairing')).toHaveLength(1);
  });
});

describe('Settings in the sidebar on the page: what only Chrome’s side panel may change', () => {
  const sidebars: Array<{ host: HTMLElement; mounted: SidebarMount }> = [];
  afterEach(() => {
    for (const { host, mounted } of sidebars.splice(0)) {
      act(() => mounted.unmount());
      host.remove();
    }
  });

  it('says Auto-apply and Saved runs are changed in Chrome’s side panel, and draws no Company career sites or Disconnect', async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const worker = createFakeWorker();
    const host = document.createElement('div');
    document.body.append(host);
    const shadow = host.attachShadow({ mode: 'open' });
    const container = document.createElement('div');
    shadow.append(container);
    const app = createSidebarApp(() => worker.platform);
    let mounted: SidebarMount | null = null;
    await act(async () => {
      mounted = app.mount({ container, tabId: 7, minimise: () => undefined });
    });
    sidebars.push({ host, mounted: mounted! });
    await settle();
    await click(container.querySelector('button[data-panel-settings]'));
    await settle();
    expect(container.querySelector('[data-settings-auto-apply] [data-on-page-elsewhere]')).not.toBeNull();
    expect(container.querySelector('input[data-setting="agent.on"], input[data-setting="sites.on"]')).toBeNull();
    expect(container.querySelector('button[data-action="clear-runs"], button[data-action="disconnect"]')).toBeNull();
    expect(worker.sentOfType('sites/get')).toEqual([]);
  });
});
