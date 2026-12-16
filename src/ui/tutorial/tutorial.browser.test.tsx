/*
 * The practice page (2026-12-07, docs/SPEC-AMENDMENTS.md §32) over the scripted worker and a fake set of on-page
 * controls, on a clock the test moves: it reads only what it may (auth/status; connected, the profile without its
 * sensitive part and the resumes' titles, 2026-12-15 the list alone, once each), fills its own form from that profile
 * with the panel's own parts, walks the tour, turns to page 2, asks before a Submit with required fields empty, and
 * ends on the set-up view. Every action that would ask TailorIT or its AI shows a tip instead, and the form keeps
 * nothing for the browser.
 */
import { act, StrictMode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { PAGE_COPY } from '../../shared/copy';
import { adoptPageStyles } from '../page/styles';
import { adoptStyles } from '../report/styles';
import {
  authStatus, click, completeProfile, createFakeWorker, manualClock, mount, settle, typeInto, unmountAll, type FakeWorker,
} from '../ui.testkit';
import { TUTORIAL_COPY } from './copy';
import type { TutorialEditEvent, TutorialOnPage } from './on-page';
import { TUTORIAL_CSS } from './styles';
import { TutorialPage } from './TutorialPage';

/** The messages the page may ever send. */
const ALLOWED = new Set(['auth/status', 'panel/profile', 'panel/resumeFacts', 'auth/startPairing']);

/** A stand-in for the on-page controls: a pill button the test presses as a trusted click would. */
function fakeOnPage() {
  const pill = document.createElement('button');
  pill.textContent = 'pill';
  document.body.append(pill);
  let open: (() => void) | null = null;
  let shown = false;
  const listeners = new Set<(event: TutorialEditEvent) => void>();
  const record = { destroyed: 0, targets: [] as string[][], said: [] as Array<[string, string | null]> };
  const onPage: TutorialOnPage = {
    showPill(onOpen) {
      open = onOpen;
      shown = true;
    },
    hidePill() {
      shown = false;
    },
    pillElement: () => (shown ? pill : null),
    setEditTargets(items) {
      record.targets.push(items.map((item) => item.key));
    },
    onEdit(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setEditText(key, said) {
      record.said.push([key, said]);
    },
    destroy() {
      record.destroyed += 1;
    },
  };
  return {
    onPage, record,
    get shown() {
      return shown;
    },
    pressPill: () => act(() => open?.()),
    emit: (event: TutorialEditEvent) => act(() => {
      for (const listener of [...listeners]) listener(event);
    }),
    remove: () => pill.remove(),
  };
}

type Clock = ReturnType<typeof manualClock>;

/** Moves the clock on by `ms`, a frame every `step`. */
async function advance(clock: Clock, ms: number, step = 50): Promise<void> {
  for (let passed = 0; passed < ms; passed += step) {
    clock.at += step;
    await clock.flush();
  }
}

const sentTypes = (worker: FakeWorker) => worker.platform.sent.map((message) => (message as { type: string }).type);
const resumeFacts = () => ({ ok: true, data: { outcome: 'ready', resumes: [{ id: 'r-1', label: 'Morgan resume', isDefault: true }],
  facts: { state: 'read', source: { resumeId: 'r-1', label: 'Morgan resume' },
    experience: [], skills: ['Quillfeather SQL'] } } });

const pages: Array<ReturnType<typeof fakeOnPage>> = [];

async function open(worker: FakeWorker, options: { strict?: boolean } = {}) {
  adoptPageStyles(document);
  adoptStyles(document, TUTORIAL_CSS);
  const controls = fakeOnPage();
  pages.push(controls);
  const clock = manualClock();
  const page = <TutorialPage platform={worker.platform} onPage={controls.onPage} clock={clock} now={() => Date.UTC(2026, 11, 7)}
    reduced={false} />;
  const root = await mount(options.strict === true ? <StrictMode>{page}</StrictMode> : page);
  await settle();
  return { root, clock, controls };
}

const notConnected = (worker: FakeWorker) => {
  worker.script.auth = authStatus({ connection: 'not-connected', account: null, scopes: [], expiresAt: null });
};
const field = (root: ParentNode, label: string) => {
  const box = [...root.querySelectorAll('label')].find((each) => each.textContent?.startsWith(label));
  return root.querySelector<HTMLInputElement>(`[id="${box?.htmlFor ?? ''}"]`);
};
const tourAction = (root: ParentNode, action: string) => root.querySelector<HTMLButtonElement>(`[data-tour-action="${action}"]`);
const tourStep = (root: ParentNode) => root.querySelector<HTMLElement>('[data-tour="step"]')?.dataset.tourStep ?? null;
const autofill = (root: ParentNode) => root.querySelector<HTMLButtonElement>('[data-tour-target="autofill"] button.tia-cta');
const dockButton = (root: ParentNode) => root.querySelector<HTMLButtonElement>('.tia-dock button.tia-dock__button');

/** Opens the panel and runs Autofill to its rest on the page shown. */
async function fillPage(root: HTMLElement, clock: Clock, controls: ReturnType<typeof fakeOnPage>) {
  if (root.querySelector('[data-practice-panel]') === null) await controls.pressPill();
  await advance(clock, 700);
  await click(autofill(root));
  await advance(clock, 6_000);
}

describe('the practice page', () => {
  afterEach(() => {
    unmountAll();
    for (const page of pages.splice(0)) page.remove();
  });

  it('reads only auth/status while not connected, and practises with the sample', async () => {
    const worker = createFakeWorker();
    notConnected(worker);
    const { root, clock, controls } = await open(worker);
    expect(sentTypes(worker)).toEqual(['auth/status']);
    expect(root.querySelector('[data-banner]')?.getAttribute('data-banner')).toBe('sample');
    expect(root.querySelector('[data-banner]')?.textContent).toContain(TUTORIAL_COPY.banner.sample);
    await click(tourAction(root, 'explore'));
    await fillPage(root, clock, controls);
    expect(field(root, 'First Name')?.value).toBe('Jordan');
    expect(field(root, 'Email')?.value).toBe('jordan.lee@example.com');
    expect(new Set(sentTypes(worker))).toEqual(new Set(['auth/status']));
  });

  it('reads the profile without its sensitive part and the resumes once each, and fills with them', async () => {
    const worker = createFakeWorker();
    worker.on('panel/resumeFacts', resumeFacts);
    const { root, clock, controls } = await open(worker, { strict: true });
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await settle();
    expect(worker.sentOfType('panel/profile')).toEqual([{ v: 1, type: 'panel/profile', sensitive: false }]);
    // 2026-12-15: the list alone (`facts: false`).
    expect(worker.sentOfType('panel/resumeFacts')).toEqual([{ v: 1, type: 'panel/resumeFacts', facts: false }]);
    expect(root.querySelector('[data-banner]')?.getAttribute('data-banner')).toBe('mine');
    await click(tourAction(root, 'explore'));
    await fillPage(root, clock, controls);
    expect(field(root, 'First Name')?.value).toBe(completeProfile().name.first);
    expect(field(root, 'Location (City)')?.value).toBe('Austin');
    expect(root.querySelector('[data-resume-label]')?.textContent).toBe('Morgan resume');
    expect(root.querySelector('[data-field="resume"]')?.textContent).toContain('Morgan resume');
    for (const type of sentTypes(worker)) expect([type, ALLOWED.has(type)]).toEqual([type, true]);
    // A resume's facts (roles, skills), had a worker sent them, never reach the page.
    expect(root.textContent).not.toContain('Quillfeather SQL');
  });

  it('falls back to the sample when the profile is refused', async () => {
    const worker = createFakeWorker();
    worker.script.profile = null;
    worker.on('panel/resumeFacts', resumeFacts);
    const { root } = await open(worker);
    expect(root.querySelector('[data-banner]')?.getAttribute('data-banner')).toBe('refused');
  });

  it('walks the tour: the counter, Back and Next, the fill from step 4, Esc, and Restart', async () => {
    const worker = createFakeWorker();
    notConnected(worker);
    const { root, clock, controls } = await open(worker);
    expect(root.querySelector('[data-tour="welcome"] h2')?.textContent).toBe(TUTORIAL_COPY.welcome.title);
    await click(tourAction(root, 'start'));
    expect(root.querySelector('[data-tour-counter]')?.textContent).toBe('1 of 9');
    expect(root.querySelector('[data-tour-status]')?.textContent).toBe(`Step 1 of 9: ${TUTORIAL_COPY.tour.steps[1].title}`);
    expect(root.querySelector('[data-tour-hint]')?.textContent).toBe('Choose the TailorIT button to go on.');
    // The pill's own click opens the panel and moves the tour on.
    await controls.pressPill();
    expect(controls.shown).toBe(false);
    expect(tourStep(root)).toBe('2');
    await click(tourAction(root, 'back'));
    expect(tourStep(root)).toBe('1');
    await click(tourAction(root, 'next'));
    await click(tourAction(root, 'next'));
    expect(tourStep(root)).toBe('3');
    await click(tourAction(root, 'next'));
    expect(tourStep(root)).toBe('4');
    // Step 4's Next runs Autofill itself.
    await click(tourAction(root, 'next'));
    expect(tourStep(root)).toBe('5');
    await advance(clock, 200);
    expect(root.querySelector('.tia-sheet')).not.toBeNull();
    expect(tourAction(root, 'next')?.disabled).toBe(true);
    await advance(clock, 6_000);
    expect(tourAction(root, 'next')?.disabled).toBe(false);
    // Esc inside the resume search is the search's own.
    await click(tourAction(root, 'next'));
    expect(tourStep(root)).toBe('6');
    await click(root.querySelector('[data-job-action="change"]'));
    const search = root.querySelector<HTMLInputElement>('input[role="combobox"]');
    expect(search).not.toBeNull();
    await act(async () => {
      search!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    });
    expect(tourStep(root)).toBe('6');
    // Esc anywhere else closes the tour, the focus on Restart Tour.
    await act(async () => {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    });
    expect(root.querySelector('[data-tour]')).toBeNull();
    expect(document.activeElement?.getAttribute('data-action')).toBe('restart-tour');
    // Restart: the form empty, the panel closed, the pill back, step 1.
    expect(field(root, 'First Name')?.value).toBe('Jordan');
    await click(root.querySelector('[data-action="restart-tour"]'));
    expect(field(root, 'First Name')?.value).toBe('');
    expect(root.querySelector('[data-practice-panel]')).toBeNull();
    expect(controls.shown).toBe(true);
    expect(tourStep(root)).toBe('1');
  });

  it('continues to page 2, asks before a Submit with a required field empty, and ends on the set-up view', async () => {
    const worker = createFakeWorker();
    notConnected(worker);
    const { root, clock, controls } = await open(worker);
    await click(tourAction(root, 'explore'));
    await fillPage(root, clock, controls);
    await advance(clock, 700);
    expect(dockButton(root)?.textContent).toBe(PAGE_COPY.panel.step.next);
    await click(dockButton(root));
    expect(root.querySelector('.tia-tutorial__progress')?.textContent).toContain('Step 2 of 2');
    await advance(clock, 6_000);
    const draft = root.querySelector<HTMLTextAreaElement>('[data-tour-target="whyFit"] textarea')!;
    expect(draft.value).toBe(TUTORIAL_COPY.practice.draft);
    expect(field(root, 'Gender')?.value).toBe(TUTORIAL_COPY.posting.decline);
    // Edit With AI's button shows on the draft at rest; its Generate writes the second sample, no AI asked.
    expect(controls.record.targets.at(-1)).toEqual(['whyFit']);
    await controls.emit({ kind: 'generate', key: 'whyFit' });
    expect(draft.value).toBe(TUTORIAL_COPY.practice.draftRewrite);
    expect(controls.record.said.at(-1)).toEqual(['whyFit', null]);
    expect(root.querySelector('[data-practice-tip]')?.textContent).toBe(TUTORIAL_COPY.practice.editWithAi);
    await typeInto(draft, '');
    await advance(clock, 700);
    expect(dockButton(root)?.textContent).toBe(PAGE_COPY.panel.step.submit);
    await click(dockButton(root));
    expect(root.querySelector('[data-step-confirm]')?.textContent).toContain(PAGE_COPY.panel.step.submitAnyway);
    await advance(clock, 700);
    await click(root.querySelector('[data-step-action="confirm"]'));
    await advance(clock, 1_000);
    expect(root.querySelector('[data-practice-thanks]')?.textContent).toContain(TUTORIAL_COPY.posting.thanks);
    expect(root.querySelector('[data-practice-done] h2')?.textContent).toBe(PAGE_COPY.applied.title);
    expect(root.querySelector('[data-practice-done] [data-setup]')).not.toBeNull();
    expect(root.querySelector('[data-tailorit-link="tracker"]')).toBeNull();
    expect(root.textContent).not.toContain(PAGE_COPY.applied.tracker);
    expect(dockButton(root)?.textContent).toContain(PAGE_COPY.panel.step.submitted);
    for (const type of sentTypes(worker)) expect([type, ALLOWED.has(type)]).toEqual([type, true]);
  });

  it('shows a tip for what it never does, and Attach gives the resume box a practice file', async () => {
    const worker = createFakeWorker();
    notConnected(worker);
    const { root, controls } = await open(worker);
    await click(tourAction(root, 'explore'));
    await controls.pressPill();
    await click(root.querySelector('[data-tour-target="gear"]'));
    expect(root.querySelector('[data-practice-tip]')?.textContent).toBe(TUTORIAL_COPY.practice.settings);
    await click(root.querySelector('[role="tab"]:not([aria-selected="true"])'));
    expect(root.querySelector('[data-practice-tip]')?.textContent).toBe(TUTORIAL_COPY.practice.queue);
    await controls.emit({ kind: 'hide' });
    expect(root.querySelector('[data-practice-tip]')?.textContent).toBe(TUTORIAL_COPY.practice.elsewhere);
    await click(root.querySelector('[data-field="resume"] [data-site-action="attach"]'));
    expect(root.querySelector('[data-practice-tip]')?.textContent).toBe(TUTORIAL_COPY.practice.attach);
    expect(root.querySelector('[data-field="resume"]')?.textContent).toContain(TUTORIAL_COPY.posting.practiceFile);
    expect(sentTypes(worker)).toEqual(['auth/status']);
  });

  it('keeps nothing for the browser: autocomplete off, no action and no names', async () => {
    const worker = createFakeWorker();
    notConnected(worker);
    const { root, clock, controls } = await open(worker);
    await click(tourAction(root, 'explore'));
    const form = root.querySelector('form[data-practice-form]')!;
    const check = () => {
      expect(form.hasAttribute('action')).toBe(false);
      expect(form.querySelector('[name]')).toBeNull();
      const controlsNow = [...form.querySelectorAll('input, select, textarea')];
      expect(controlsNow.length).toBeGreaterThan(3);
      for (const control of controlsNow) expect(control.getAttribute('autocomplete')).toBe('off');
    };
    check();
    await fillPage(root, clock, controls);
    await advance(clock, 700);
    await click(dockButton(root));
    check();
  });

  it('holds a fill pressed while the profile is still read, then fills with it, never the sample', async () => {
    const worker = createFakeWorker();
    let answer: (value: unknown) => void = () => undefined;
    worker.on('panel/resumeFacts', () => new Promise((resolve) => {
      answer = resolve;
    }));
    const { root, clock, controls } = await open(worker);
    expect(root.querySelector('[data-banner]')?.getAttribute('data-banner')).toBe('mine');
    await click(tourAction(root, 'explore'));
    await fillPage(root, clock, controls);
    // Autofill still reads the page: nothing written yet, under a banner naming the person's own profile.
    expect(field(root, 'First Name')?.value).toBe('');
    expect(root.querySelector('.tia-sheet')).not.toBeNull();
    await act(async () => answer(resumeFacts()));
    await settle();
    await advance(clock, 6_000);
    expect(field(root, 'First Name')?.value).toBe(completeProfile().name.first);
    expect(root.querySelector('[data-field="resume"]')?.textContent).toContain('Morgan resume');
    expect(root.querySelector('[data-field="resume"]')?.textContent).not.toContain(TUTORIAL_COPY.posting.practiceFile);
  });

  it('starts an open tour again at step 1 when Practice With My Profile starts the practice again', async () => {
    const worker = createFakeWorker();
    notConnected(worker);
    worker.on('panel/resumeFacts', resumeFacts);
    const { root, clock, controls } = await open(worker);
    await click(tourAction(root, 'start'));
    await controls.pressPill();
    await click(tourAction(root, 'next'));
    await click(tourAction(root, 'next'));
    await click(tourAction(root, 'next'));
    await advance(clock, 6_000);
    await click(tourAction(root, 'next'));
    await click(tourAction(root, 'next'));
    await advance(clock, 6_000);
    await click(tourAction(root, 'next'));
    await click(tourAction(root, 'next'));
    expect(tourStep(root)).toBe('9');
    await click(tourAction(root, 'next'));
    await advance(clock, 1_000);
    expect(root.querySelector('[data-practice-done]')).not.toBeNull();
    // Connected from the done view (pairing ends in TailorIT's tab): the page reads the profile and offers it.
    worker.script.auth = authStatus();
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });
    await settle();
    const mine = root.querySelector<HTMLButtonElement>('[data-action="practice-mine"]');
    expect(mine).not.toBeNull();
    await click(mine);
    expect(tourStep(root)).toBe('1');
    expect(field(root, 'First Name')?.value).toBe('');
    expect(root.querySelector('[data-banner]')?.getAttribute('data-banner')).toBe('mine');
  });

  it('rings the pill at step 1 after Restart Tour closed the open panel', async () => {
    const worker = createFakeWorker();
    notConnected(worker);
    const { root, clock, controls } = await open(worker);
    await click(tourAction(root, 'explore'));
    await controls.pressPill();
    expect(controls.shown).toBe(false);
    await click(root.querySelector('[data-action="restart-tour"]'));
    await advance(clock, 100);
    expect(tourStep(root)).toBe('1');
    expect(controls.shown).toBe(true);
    expect(root.querySelector('.tia-tour__ring')).not.toBeNull();
  });

  it('gives Next the focus once the page it waited for is filled, when the focus was lost meanwhile', async () => {
    const worker = createFakeWorker();
    notConnected(worker);
    const { root, clock, controls } = await open(worker);
    await click(tourAction(root, 'start'));
    await controls.pressPill();
    await click(tourAction(root, 'next'));
    await click(tourAction(root, 'next'));
    await click(tourAction(root, 'next'));
    expect(tourStep(root)).toBe('5');
    (document.activeElement as HTMLElement | null)?.blur();
    expect(tourAction(root, 'next')?.disabled).toBe(true);
    await advance(clock, 6_000);
    expect(tourAction(root, 'next')?.disabled).toBe(false);
    expect(document.activeElement).toBe(tourAction(root, 'next'));
  });

  it('never takes the on-page controls off itself: a StrictMode remount keeps them', async () => {
    const worker = createFakeWorker();
    notConnected(worker);
    const { controls } = await open(worker, { strict: true });
    expect(controls.shown).toBe(true);
    unmountAll();
    expect(controls.record.destroyed).toBe(0);
  });
});
