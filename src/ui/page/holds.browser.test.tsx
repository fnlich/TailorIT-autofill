/*
 * 2026-12-09 (the owner's D8: "Every hold of Auto becomes visible (why Submit or Sign-in act as Manual, and how to fix
 * it)"; D1b: a notice changed about pay alone holds nothing else; D1: "Keep within the job's posted salary range" in
 * the extension's Settings, off by default): the panel's main view says which mode chosen Auto acts as Manual and links
 * to the settings page's card that fixes it, the notice's "?" says what waits for it, Sign-in's Auto can be chosen
 * while only the notice about pay waits, and the salary choice sits beside the AI answer settings.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../core/types/settings';
import { COPY } from '../../shared/copy';
import { Panel } from '../panel/Panel';
import { authStatus, click, createFakeWorker, mount, SEEN_AT_ONCE, settle, unmountAll, type FakeWorker } from '../ui.testkit';
import { adoptPageStyles } from './styles';

afterEach(() => unmountAll());

/** The side panel's main view for tab 5. */
async function panel(worker: FakeWorker): Promise<HTMLElement> {
  adoptPageStyles(document);
  const root = await mount(<Panel platform={worker.platform} pinnedTabId={5} seenClock={SEEN_AT_ONCE} />);
  await settle();
  return root;
}

/** Its Settings view, the gear pressed. */
async function settingsOf(worker: FakeWorker): Promise<HTMLElement> {
  const root = await panel(worker);
  await click(root.querySelector('button[data-panel-settings]'));
  await settle();
  return root.querySelector<HTMLElement>('[data-settings-view]')!;
}

const AUTO = { ...DEFAULT_SETTINGS, modes: { ...DEFAULT_SETTINGS.modes, submit: 'auto' as const, signIn: 'auto' as const } };

describe('the holds of Auto, said where the person looks (2026-12-09, the owner’s D8)', () => {
  // Undo proof: drop HeldStrip from Panel.tsx and nothing says Submit acts as Manual.
  it('says in the panel which mode chosen Auto acts as Manual, why, and links to the settings page’s card that fixes it', async () => {
    const worker = createFakeWorker();
    worker.script.settings = AUTO;
    worker.script.auth = authStatus({ disclosure: 'changed', signUp: 'not-set', payToAi: false,
      holds: { submit: ['disclosure'], signIn: ['disclosure', 'password'] } });
    const root = await panel(worker);
    const strip = root.querySelector<HTMLElement>('[data-strip="auto-held"]')!;
    expect([strip.dataset.tone, strip.getAttribute('role')]).toEqual(['warning', 'status']);
    const lines = [...strip.querySelectorAll<HTMLElement>('[data-held]')];
    expect(lines.map((line) => line.dataset.held)).toEqual(['submit', 'signIn']);
    expect(lines[0]!.textContent).toBe(`Submit is on Auto but acts as Manual until you choose I understand on the updated notice. ${COPY.options.modes.held.fix.disclosure}`);
    expect(lines[1]!.textContent).toBe('Sign-in is on Auto but acts as Manual until you choose I understand on the updated '
      + `notice and save a job-site password in Sign-up Information. ${COPY.options.modes.held.fix.disclosure}`);
    for (const line of lines) {
      const link = line.querySelector<HTMLAnchorElement>('a[data-settings-card]')!;
      expect([link.href, link.target, link.rel]).toEqual(['chrome-extension://memory-extension/options.html#settings-notice',
        '_blank', 'noreferrer']);
    }
  });

  it('links a password hold to Sign-up Information, and says nothing for a mode on Manual or held by nothing', async () => {
    const worker = createFakeWorker();
    worker.script.settings = AUTO;
    worker.script.auth = authStatus({ disclosure: 'current', signUp: 'not-set', payToAi: true,
      holds: { submit: [], signIn: ['password'] } });
    const root = await panel(worker);
    const lines = [...root.querySelectorAll<HTMLElement>('[data-strip="auto-held"] [data-held]')];
    expect(lines.map((line) => line.dataset.held)).toEqual(['signIn']);
    expect(lines[0]!.querySelector('a')?.getAttribute('href'))
      .toBe('chrome-extension://memory-extension/options.html#settings-signup');
    unmountAll();
    // Chosen Manual: nothing is held from the person, so nothing is said.
    const manual = createFakeWorker();
    manual.script.auth = authStatus({ disclosure: 'changed', holds: { submit: ['disclosure'], signIn: ['disclosure'] } });
    expect((await panel(manual)).querySelector('[data-strip="auto-held"]')).toBeNull();
    unmountAll();
    // An older worker's status, holding no holds: nothing is said.
    const older = createFakeWorker();
    older.script.settings = AUTO;
    expect((await panel(older)).querySelector('[data-strip="auto-held"]')).toBeNull();
  });

  // D1b. Undo proof: read `disclosure === 'changed'` alone in signInAvailability and Sign-in's Auto is held again.
  it('lets Sign-in’s Auto be chosen while only the notice about pay waits, and says in the notice’s "?" what waits', async () => {
    const worker = createFakeWorker();
    worker.script.auth = authStatus({ disclosure: 'changed', signUp: 'set', payToAi: false,
      holds: { submit: [], signIn: [] } });
    const root = await panel(worker);
    const notice = root.querySelector<HTMLElement>('[data-disclosure-changed]')!;
    expect(notice.dataset.disclosureWaits).toBe('pay');
    expect(notice.querySelector('[role="tooltip"]')?.textContent).toBe(COPY.panel.disclosureChanged.heldPay);
    await click(root.querySelector('button[data-panel-settings]'));
    await settle();
    const signIn = root.querySelector<HTMLElement>('[data-setting-group="modes.signIn"]')!;
    expect(signIn.hasAttribute('data-mode-blocked')).toBe(false);
    expect(signIn.querySelector<HTMLInputElement>('input[data-setting="modes.signIn"]')!.disabled).toBe(false);
    expect(signIn.querySelector('.tia-setrow__line')).toBeNull();
    unmountAll();
    // The notice every feature reads, unacknowledged: Sign-in's Auto waits for it, and the "?" says what else does.
    const older = createFakeWorker();
    older.script.auth = authStatus({ disclosure: 'changed', signUp: 'set', payToAi: false,
      holds: { submit: ['disclosure'], signIn: ['disclosure'] } });
    const page = await panel(older);
    expect(page.querySelector('[data-disclosure-changed] [role="tooltip"]')?.textContent)
      .toBe(COPY.panel.disclosureChanged.held);
    await click(page.querySelector('button[data-panel-settings]'));
    await settle();
    const held = page.querySelector<HTMLElement>('[data-setting-group="modes.signIn"]')!;
    expect(held.getAttribute('data-mode-blocked')).toBe('auto');
    const line = held.querySelector<HTMLElement>('[data-blocked="disclosure"]')!;
    expect(line.textContent).toBe(`${COPY.options.modes.signIn.needsDisclosure} ${COPY.options.modes.held.blockedFix.disclosure}`);
    expect(line.querySelector('a')?.getAttribute('href')).toBe('chrome-extension://memory-extension/options.html#settings-notice');
  });
});

describe('Keep within the job’s posted salary range (2026-12-09, the owner’s D1; settings version 13)', () => {
  // Undo proof: drop its row from modes.tsx and nothing in Settings turns it on.
  it('sits beside the AI answer settings, off by default, and is saved with Save', async () => {
    const worker = createFakeWorker();
    const settings = await settingsOf(worker);
    const box = settings.querySelector<HTMLInputElement>('input[data-setting="salary.withinPostedRange"]')!;
    expect(box.closest('[data-setting-section]')?.getAttribute('data-setting-section')).toBe('answers');
    const row = box.closest<HTMLElement>('[data-setting-group]')!;
    expect(row.querySelector('label')?.textContent).toBe(COPY.options.ai.withinPostedRange);
    expect(row.querySelector('[role="tooltip"]')?.textContent).toBe(COPY.options.ai.withinPostedRangeHelp);
    expect(box.checked).toBe(false);
    await click(box);
    await click(settings.querySelector('button[data-action="save-settings"]'));
    expect(worker.sentOfType('settings/save').at(-1)).toMatchObject({ settings: { salary: { withinPostedRange: true } },
      base: { salary: { withinPostedRange: false } } });
    // Version 15 (§65): who decides it stays as it was, TailorIT's AI.
    expect(worker.script.settings.salary).toEqual({ withinPostedRange: true, decidedBy: 'ai' });
  });
});

// 2026-12-16 (docs/SPEC-AMENDMENTS.md §65, settings version 15; the owner, of an expected salary: "user can set").
describe('Let TailorIT’s AI decide my expected salary (2026-12-16, §65; settings version 15)', () => {
  // Undo proof: drop its row from modes.tsx and nothing in Settings has the profile decide it.
  it('sits beside the AI answer settings, on by default, and Save stores the profile deciding once it is off', async () => {
    const worker = createFakeWorker();
    const settings = await settingsOf(worker);
    const box = settings.querySelector<HTMLInputElement>('input[data-setting="salary.decidedBy"]')!;
    expect(box.closest('[data-setting-section]')?.getAttribute('data-setting-section')).toBe('answers');
    const row = box.closest<HTMLElement>('[data-setting-group]')!;
    expect(row.querySelector('label')?.textContent).toBe(COPY.options.ai.salaryByAi);
    expect(row.querySelector('[role="tooltip"]')?.textContent).toBe(COPY.options.ai.salaryByAiHelp);
    expect(box.checked).toBe(true);
    await click(box);
    await click(settings.querySelector('button[data-action="save-settings"]'));
    expect(worker.sentOfType('settings/save').at(-1)).toMatchObject({ settings: { salary: { decidedBy: 'profile' } },
      base: { salary: { decidedBy: 'ai' } } });
    expect(worker.script.settings.salary).toEqual({ withinPostedRange: false, decidedBy: 'profile' });
  });
});

describe('the auto-apply agent’s and the queue’s own limit (2026-12-09, the owner’s D8: "Unattended sign-in and account creation follow Sign-in Auto")', () => {
  it('says under Auto-apply that a job asking for a sign-in is left for the person while Sign-in acts as Manual', async () => {
    const note = (root: ParentNode) => root.querySelector<HTMLElement>('[data-setting-section="auto-apply"] [data-unattended-sign-in]');
    // Sign-in chosen Manual.
    const manual = createFakeWorker();
    expect(note(await settingsOf(manual))?.textContent).toBe(COPY.options.modes.held.unattended);
    unmountAll();
    // On Auto and acting so: nothing to say.
    const auto = createFakeWorker();
    auto.script.settings = AUTO;
    auto.script.auth = authStatus({ signUp: 'set', disclosure: 'current', payToAi: true, holds: { submit: [], signIn: [] } });
    expect(note(await settingsOf(auto))).toBeNull();
    unmountAll();
    // On Auto but held (the notice): Manual it acts as, so it is said again.
    const held = createFakeWorker();
    held.script.settings = AUTO;
    held.script.auth = authStatus({ signUp: 'set', disclosure: 'changed', payToAi: false,
      holds: { submit: ['disclosure'], signIn: ['disclosure'] } });
    expect(note(await settingsOf(held))?.textContent).toBe(COPY.options.modes.held.unattended);
  });
});
