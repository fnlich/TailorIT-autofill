/*
 * 2026-12-16 (docs/SPEC-AMENDMENTS.md §64, the owner: "user can set on extension advanced settings: 1. workday -
 * workday apply method: manually, autofill on workday - when skills input is filled by tailorit autofill: always(if
 * exists, refilled), if empty, if empty and only required, leave - when each job description is filled by tailorit
 * autofill: always(if exists, refilled), if empty, if empty and only required, leave 2. ultipro/oraclecloud - when skills
 * input is filled ... - when each job description is filled ..."): the panel's Settings view's Advanced Settings group
 * (modes.tsx AdvancedFields), in the owner's two groups, saved with Save.
 */
import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../core/types/settings';
import { COPY } from '../../shared/copy';
import { Panel } from '../panel/Panel';
import { click, createFakeWorker, mount, SEEN_AT_ONCE, settle, unmountAll, type FakeWorker } from '../ui.testkit';
import { adoptPageStyles } from './styles';

afterEach(() => unmountAll());

const WORDS = COPY.settingsView.advanced;

/** The side panel's Settings view for tab 5, the gear pressed. */
async function settingsOf(worker: FakeWorker): Promise<HTMLElement> {
  adoptPageStyles(document);
  const root = await mount(<Panel platform={worker.platform} pinnedTabId={5} seenClock={SEEN_AT_ONCE} />);
  await settle();
  await click(root.querySelector('button[data-panel-settings]'));
  await settle();
  return root.querySelector<HTMLElement>('[data-settings-view]')!;
}

/** Chooses `value` in a select, as a person does. */
async function choose(select: HTMLSelectElement, value: string): Promise<void> {
  await act(async () => {
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

describe('the Advanced Settings group (2026-12-16)', () => {
  // Undo proof: drop AdvancedFields from modes.tsx ModesFields and none of these rows is drawn.
  it('draws the Workday apply method and the two fill choices for Workday, then for UltiPro and Oracle Cloud', async () => {
    const settings = await settingsOf(createFakeWorker());
    const group = settings.querySelector<HTMLElement>('[data-setting-section="advanced"]')!;
    expect(group).not.toBeNull();
    const selects = [...group.querySelectorAll<HTMLSelectElement>('select[data-setting]')];
    expect(selects.map((select) => select.dataset.setting)).toEqual(['advanced.workdayApply',
      'advanced.workday.skills', 'advanced.workday.descriptions', 'advanced.ultiproOracle.skills',
      'advanced.ultiproOracle.descriptions']);
    const names = selects.map((select) => select.closest('[data-setting-group]')!.querySelector('label')!.textContent);
    expect(names).toEqual([WORDS.workdayApply.name, WORDS.skills.name('Workday'), WORDS.descriptions.name('Workday'),
      WORDS.skills.name('UltiPro and Oracle Cloud'), WORDS.descriptions.name('UltiPro and Oracle Cloud')]);
    expect([...selects[0]!.options].map((option) => [option.value, option.textContent])).toEqual([
      ['manual', 'Apply Manually'], ['resume', 'Autofill with Resume']]);
    for (const select of selects.slice(1)) {
      expect([...select.options].map((option) => option.value)).toEqual(['always', 'empty', 'empty-required', 'never']);
      expect(select.value).toBe('always');
    }
    expect(selects[0]!.value).toBe('manual');
    expect(selects[1]!.closest('[data-setting-group]')!.querySelector('[role="tooltip"]')?.textContent)
      .toBe(WORDS.skills.help);
  });

  it('saves the choices with Save, UltiPro and Oracle Cloud together', async () => {
    const worker = createFakeWorker();
    const settings = await settingsOf(worker);
    const select = (setting: string) => settings.querySelector<HTMLSelectElement>(`select[data-setting="${setting}"]`)!;
    await choose(select('advanced.workdayApply'), 'resume');
    await choose(select('advanced.workday.skills'), 'empty');
    await choose(select('advanced.workday.descriptions'), 'never');
    await choose(select('advanced.ultiproOracle.skills'), 'empty-required');
    await choose(select('advanced.ultiproOracle.descriptions'), 'empty');
    expect(worker.sentOfType('settings/save')).toEqual([]);
    await click(settings.querySelector('button[data-action="save-settings"]'));
    const advanced = { workdayApply: 'resume', fill: { workday: { skills: 'empty', descriptions: 'never' },
      ultipro: { skills: 'empty-required', descriptions: 'empty' },
      oracle: { skills: 'empty-required', descriptions: 'empty' } } };
    expect(worker.sentOfType('settings/save').at(-1)).toMatchObject({ settings: { advanced },
      base: { advanced: DEFAULT_SETTINGS.advanced } });
    expect(worker.script.settings.advanced).toEqual(advanced);
  });
});
