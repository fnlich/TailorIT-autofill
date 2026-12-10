/*
 * 2026-12-10 (wave 2, workday FX2 and FX3; the owner: "sometimes myworkday", the next step not filled by itself after a
 * page turn): the Workday adapter's stepReady (application.ts), which the run waits for before the engine fills a step
 * and at the first scan of a run that goes on (content/orchestrator.ts awaitStepReady), read on the owner's snapshots,
 * and its quirks for the owner's D10 (a step waits 45 s for the next after the run's Next, and gets Next once more).
 * Drawn: one step page under a bar whose active step is not the account's, no loading panel or skeleton, the page's
 * questions there (My Experience and Review by their pages), Self Identify once its disability boxes show; the account
 * view and a page with no flow are drawn (nothing there is the step's to wait for).
 */
import { afterEach, describe, expect, it } from 'vitest';
import { loadFixture, removeFixtures, type Fixture } from '../../dom/fixture.testkit';
import { SNAPSHOT_VIEWPORT } from '../test/expectations.testkit';
import { stepReady, stepSignature } from './application';
import { workdayAdapter, WORKDAY_TRANSITION_CAP_MS } from './index';

const PAGES = import.meta.glob('../../../fixtures/workday/*.html', { query: '?raw', import: 'default', eager: true }) as
  Record<string, string>;
const byName = (name: string): string => {
  const found = Object.entries(PAGES).find(([path]) => path.endsWith(`/${name}.html`));
  if (found === undefined) throw new Error(`no fixture ${name}`);
  return found[1];
};

async function load(name: string): Promise<Fixture> {
  return loadFixture(document, byName(name), SNAPSHOT_VIEWPORT);
}

afterEach(() => removeFixtures(document));

describe("the Workday adapter's stepReady (workday FX2)", () => {
  it.each(['jr6-cisive-my-information', 'jr6-danafarber-my-experience', 'jr6-gnw-application-questions',
    'jr6-cisive-voluntary-disclosures', 'danafarber-self-identify', 'web-review', 'cisive-autofill-resume',
    'jr7-workday1-my-information-blank', 'jr7-workday3-self-identify-filled'])('%s: a step drawn is ready', async (name) => {
    const fixture = await load(name);
    expect(stepReady(fixture.doc)).toBe(true);
    expect(workdayAdapter.stepReady?.(fixture.doc)).toBe(true);
  });

  it('the account view and a page with no flow are ready: nothing there is the step\'s to wait for', async () => {
    for (const name of ['jr6-brookfield-sign-in', 'jr6-aep-create-account', 'jr7-workday1-posting']) {
      const fixture = await load(name);
      expect(stepReady(fixture.doc), name).toBe(true);
      removeFixtures(document);
    }
  });

  it('a step page whose questions still load (its skeleton, no question drawn) is not ready', async () => {
    const fixture = await load('jr6-brookfield-voluntary-disclosures');
    expect(fixture.doc.querySelector('[data-automation-id^="formField-"]')).toBeNull();
    expect(stepReady(fixture.doc)).toBe(false);
  });

  it('a step drawn under its bar is not ready while the loading panel shows, nor while two step pages show', async () => {
    const fixture = await load('jr6-cisive-my-information');
    const { doc } = fixture;
    const page = doc.querySelector('[data-automation-id="applyFlowMyInfoPage"]')!;
    // Workday's glass panel and its loading panel over the step (a save, the resume's parse).
    const glass = doc.createElement('div');
    glass.setAttribute('data-automation-id', 'wd-LoadingPanel');
    glass.style.cssText = 'display:block;width:200px;height:40px';
    glass.textContent = 'Loading';
    page.parentElement!.append(glass);
    expect(stepReady(doc)).toBe(false);
    glass.remove();
    expect(stepReady(doc)).toBe(true);
    // The next step's page drawn beside the one leaving: no one step a person sees.
    const next = doc.createElement('div');
    next.setAttribute('data-automation-id', 'applyFlowMyExpPage');
    next.style.cssText = 'display:block;width:200px;height:40px';
    next.textContent = 'My Experience';
    page.parentElement!.append(next);
    expect(stepSignature(doc).anchors).toEqual([]);
    expect(stepReady(doc)).toBe(false);
    next.remove();
    // No step page at all (the one leaving gone, the next not drawn yet).
    page.remove();
    expect(stepReady(doc)).toBe(false);
  });

  it('the next step\'s page under a bar still on the account\'s step is not ready (after a sign-in or Create Account)',
    async () => {
      const fixture = await load('jr6-cisive-my-information');
      const { doc } = fixture;
      const active = doc.querySelector('[data-automation-id="progressBarActiveStep"]')!;
      const name = Array.from(active.querySelectorAll(':scope > label')).find((label) => !label.hasAttribute('aria-live'))!;
      const was = name.textContent;
      name.textContent = 'Create Account/Sign In';
      expect(stepReady(doc)).toBe(false);
      name.textContent = was;
      expect(stepReady(doc)).toBe(true);
    });

  it('Self Identify is ready once its disability boxes show (the reference\'s own rule)', async () => {
    const fixture = await load('danafarber-self-identify');
    const { doc } = fixture;
    expect(stepReady(doc)).toBe(true);
    for (const box of Array.from(doc.querySelectorAll('[data-automation-id="formField-disabilityStatus"] input'))) box.remove();
    expect(stepReady(doc)).toBe(false);
  });
});

describe("the Workday adapter's quirks for the owner's D10 (workday FX3)", () => {
  it('waits 45 s for the next step after the run\'s Next, and may press Next once more', () => {
    expect(WORKDAY_TRANSITION_CAP_MS).toBe(45_000);
    expect(workdayAdapter.quirks).toMatchObject({ transitionCapMs: 45_000, pressNextAgain: true });
    // Workday's filler never moves the page through the adapter's steps itself: a step left for another is filled.
    expect(workdayAdapter.quirks?.engineMovesSteps).toBeUndefined();
  });
});
