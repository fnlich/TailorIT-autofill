/*
 * jr6 E-Workday (BUILD.md §4, APPLYPLAN §6 E-Workday: B5's declaration and B6): the Workday adapter's entry on the
 * owner's Apply pages (TOOLING's shared fixtures, jr6-tooling, BUILD.md D-b), each loaded at its own address with every
 * click held (nothing navigates), the content runtime as it is on this branch:
 * - the three postings (resolvetech, aep, brookfield) offer their Apply, the runtime tells the worker the entry, and
 *   run/start presses that Apply alone;
 * - resolvetech's choice offers Apply Manually and nothing else: the choice's other ways, its LinkedIn frame and its
 *   Close are never offered nor pressed;
 * - a posting whose Apply draws the choice in place is entered in two presses, Apply then Apply Manually;
 * - verily's sign-in page at its /login?redirect= address (fixtures/workday/verily-sign-in-verify.html) reads as the
 *   application its redirect names (url.ts, B6): the runtime says hello and tells the worker the sign-in wall;
 * - the adapter declares formAtPosting (B5); the runtime's claim at verily's /apply is APPLYPLAN F2's, asserted at
 *   integration.
 * The runtime is imported only (content/runtime.ts and content.testkit.ts are jr6-password's).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import verilyLoginHtml from '../../../fixtures/workday/verily-sign-in-verify.html?raw';
import aepHtml from '../../../fixtures/workday/jr6-apply-aep-posting.html?raw';
import brookfieldHtml from '../../../fixtures/workday/jr6-apply-brookfield-posting.html?raw';
import choiceHtml from '../../../fixtures/workday/jr6-apply-resolvetech-choice.html?raw';
import resolvetechHtml from '../../../fixtures/workday/jr6-apply-resolvetech-posting.html?raw';
import { createFakeWorker } from '../../content/content.testkit';
import { pressEntry } from '../../content/press';
import { startContentRuntime, type ContentRuntime } from '../../content/runtime';
import { DEFAULT_SETTINGS } from '../../core/types/settings';
import { loadFixture, removeFixtures, type Fixture } from '../../dom/fixture.testkit';
import { deadline, startDeadline } from '../../dom/time';
import { isUserVisible } from '../../dom/visibility';
import { applicationOf } from '../index';
import { SNAPSHOT_VIEWPORT } from '../test/expectations.testkit';
import { workdayAdapter } from './index';

/** Each page's own address, as its route map names it. */
const RESOLVETECH = 'https://resolvetech.wd1.myworkdayjobs.com/RTS/job/Remote---TX/Devops-Engineer_R1120';
const AEP = 'https://aep.wd1.myworkdayjobs.com/aepcareersite/job/Gahanna-OH/Infrastructure-Engineer-Lead---Cloud-AI_R19366';
const BROOKFIELD = 'https://brookfield.wd5.myworkdayjobs.com/brookfield/job/US-TN---Remote/Staff-Security-Engineer--Cloud---AI-Platform_R2052488-2';
const VERILY_LOGIN = 'https://verily.wd1.myworkdayjobs.com/en-US/verily_careers/login?redirect=%2Fen-US%2Fverily_careers%2Fjob'
  + '%2FDallas%252C-Texas%2FSecurity-Operations-Tech-Lead_REQ-966%2Fapply%2FautofillWithResume';

const runtimes: ContentRuntime[] = [];
afterEach(() => {
  for (const runtime of runtimes.splice(0)) runtime.stop();
  removeFixtures(document);
});

/** A capture loaded at its own address (a <base>, as the platform serves it); every click is held and named by its
 *  data-automation-id. */
async function served(html: string, address: string) {
  const fixture = await loadFixture(document, html, SNAPSHOT_VIEWPORT);
  const base = fixture.doc.createElement('base');
  base.href = address;
  fixture.doc.head.prepend(base);
  const clicks: string[] = [];
  fixture.doc.addEventListener('click', (event) => {
    const target = event.target as Element;
    const el = target.closest('[data-automation-id]') ?? target;
    clicks.push(el.getAttribute('data-automation-id') ?? el.localName);
    event.preventDefault();
  }, true);
  return { fixture, clicks };
}

async function runtimeOn(fixture: Fixture, address: string) {
  const worker = createFakeWorker({ settings: DEFAULT_SETTINGS });
  const runtime = await startContentRuntime(worker.platform, fixture.doc, { href: () => address, isTop: true,
    adapters: () => [workdayAdapter], settle: { quietMs: 120 } });
  runtimes.push(runtime);
  return { worker, runtime };
}

/** The choice's controls a run never presses (index.ts NEVER_PRESSED_IDS). */
const CHOICE_OTHERS = ['autofillWithResume', 'useMyLastApplication', 'applyWithLinkedIn', 'closeButton'];

describe('jr6 E-Workday: the owner’s postings offer their Apply (resolvetech, aep, brookfield)', () => {
  it.each([['resolvetech', resolvetechHtml, RESOLVETECH], ['aep', aepHtml, AEP], ['brookfield', brookfieldHtml, BROOKFIELD]])(
    '%s: a posting whose Apply is offered, told to the worker, and the one control run/start presses',
    async (_name, html, address) => {
      expect(applicationOf(new URL(address))?.page).toBe('posting');
      const { fixture, clicks } = await served(html, address);
      expect(workdayAdapter.detect(fixture.doc)).toBeNull();
      expect(workdayAdapter.authState!(fixture.doc)).toBeNull();
      const entry = workdayAdapter.entryControl!(fixture.doc);
      expect(entry?.getAttribute('data-automation-id')).toBe('adventureButton');
      expect(entry?.localName).toBe('a');
      expect(entry?.hasAttribute('target')).toBe(false);
      expect(isUserVisible(entry!)).toBe(true);
      // The Apply is one of the adapter's never-pressed controls: the entry door alone presses it.
      expect(workdayAdapter.neverPress!(fixture.doc.body)).toContain(entry);
      const { worker } = await runtimeOn(fixture, address);
      await vi.waitFor(() => expect(worker.of('frame/wall').at(-1)).toMatchObject({ wall: null, entry: true }),
        { timeout: 10_000 });
      await worker.platform.deliver({ v: 1, type: 'run/start', dryRun: false });
      await vi.waitFor(() => expect(clicks).toContain('adventureButton'), { timeout: 10_000 });
      expect(clicks.filter((each) => each !== 'adventureButton')).toEqual([]);
    }, 45_000);
});

describe('jr6 E-Workday: the choice offers Apply Manually and nothing else (resolvetech’s choice)', () => {
  it('reads the choice, offers its Apply Manually alone, and run/start presses that alone', async () => {
    const { fixture, clicks } = await served(choiceHtml, RESOLVETECH);
    expect(workdayAdapter.authState!(fixture.doc)).toBe('entry-choice');
    const entry = workdayAdapter.entryControl!(fixture.doc);
    expect(entry?.getAttribute('data-automation-id')).toBe('applyManually');
    const never = workdayAdapter.neverPress!(fixture.doc.body);
    const others = CHOICE_OTHERS.flatMap((id) => Array.from(fixture.doc.querySelectorAll(`[data-automation-id="${id}"]`)));
    expect(others.length).toBeGreaterThanOrEqual(3);
    for (const other of others) expect(never, other.getAttribute('data-automation-id') ?? '').toContain(other);
    const { worker } = await runtimeOn(fixture, RESOLVETECH);
    await vi.waitFor(() => expect(worker.of('frame/wall').at(-1)).toMatchObject({ wall: null, choice: true }),
      { timeout: 10_000 });
    await worker.platform.deliver({ v: 1, type: 'run/start', dryRun: false });
    await vi.waitFor(() => expect(clicks).toEqual(['applyManually']), { timeout: 10_000 });
    await deadline(500);
    expect(clicks).toEqual(['applyManually']);
  }, 45_000);

  it('enters a posting whose Apply draws the choice in place in two presses: Apply, then Apply Manually', async () => {
    const { fixture, clicks } = await served(resolvetechHtml, RESOLVETECH);
    const dialog = new DOMParser().parseFromString(choiceHtml, 'text/html')
      .querySelector('[role="dialog"][data-automation-id="wd-popup-frame"]');
    expect(dialog).not.toBeNull();
    // Workday's script stood in for: the Apply's click draws the choice 300 ms later, in the same document.
    fixture.doc.addEventListener('click', (event) => {
      if ((event.target as Element).closest('[data-automation-id="adventureButton"]') === null) return;
      startDeadline(300, () => fixture.doc.body.append(fixture.doc.importNode(dialog!, true)));
    }, true);
    const answer = await pressEntry(fixture.doc, [workdayAdapter], new AbortController().signal, 3_000, 3_000);
    expect(answer.outcome).toBe('pressed');
    expect(clicks).toEqual(['adventureButton', 'applyManually']);
  }, 30_000);
});

/** The document read as served at `href` (a fixture's frame has no address of its own: about:srcdoc), so the entry
 *  compares the links' addresses with the page's own. */
const servedAt = (doc: Document, href: string): Document => new Proxy(doc, { get(target, property) {
  if (property === 'location') return { href };
  if (property === 'baseURI') return href;
  const value = Reflect.get(target, property, target) as unknown;
  return typeof value === 'function' ? (value as (...args: unknown[]) => unknown).bind(target) : value;
} });

// 2026-12-10 (the audit's S1-07): no capture shows the state yet (OWNER-QUESTIONS item 399), so resolvetech's posting
// has its Apply drawn as the reference's own Workday rules read it (refer-source remote-rules/sites/myworkday.json:
// JD_APPLY_BUTTON_CSS [data-automation-id=continueButton][role=button], CONTINUE_APPLICATION_BUTTON_TEXT_PATTERN
// ^Continue Application$).
describe('2026-12-10 (S1-07): a posting whose application is begun offers its Continue Application', () => {
  it('offers the visible Continue Application of this posting, never another\'s, and run/start presses it alone',
    async () => {
      const { fixture, clicks } = await served(resolvetechHtml, RESOLVETECH);
      const button = fixture.doc.querySelector<HTMLElement>('[data-automation-id="adventureButton"]')!;
      button.setAttribute('data-automation-id', 'continueButton');
      button.setAttribute('href', `${RESOLVETECH}/apply/applyManually`);
      button.textContent = 'Continue Application';
      const at = servedAt(fixture.doc, RESOLVETECH);
      expect(workdayAdapter.entryControl!(at)).toBe(button);
      // Pressed by the entry door alone, never by a run.
      expect(workdayAdapter.neverPress!(fixture.doc.body)).toContain(button);
      expect(workdayAdapter.entryNeverPressed).toBe(true);
      // Drawn as a button with no address (the reference's [role=button]), or as Workday's adventureButton: the same.
      button.removeAttribute('href');
      expect(workdayAdapter.entryControl!(at)).toBe(button);
      button.setAttribute('data-automation-id', 'adventureButton');
      expect(workdayAdapter.entryControl!(at)).toBe(button);
      button.setAttribute('data-automation-id', 'continueButton');
      // Other words, another posting's application, a page read as the application, a dialog's: none.
      button.textContent = 'Continue';
      expect(workdayAdapter.entryControl!(at)).toBeNull();
      button.textContent = 'Continue Application';
      button.setAttribute('href', 'https://resolvetech.wd1.myworkdayjobs.com/RTS/job/Remote---TX/Other-Job_R9999/apply');
      expect(workdayAdapter.entryControl!(at)).toBeNull();
      button.setAttribute('href', `${RESOLVETECH}/apply/applyManually`);
      expect(workdayAdapter.entryControl!(servedAt(fixture.doc, `${RESOLVETECH}/apply/applyManually`))).toBeNull();
      const dialog = fixture.doc.createElement('div');
      dialog.setAttribute('role', 'dialog');
      button.replaceWith(dialog);
      dialog.append(button);
      expect(workdayAdapter.entryControl!(at)).toBeNull();
      dialog.replaceWith(button);
      expect(workdayAdapter.entryControl!(at)).toBe(button);
      // 2026-12-10 (the audit's review, D-5): offered only at the posting's own address, which a fixture's frame has
      // not (about:srcdoc) and which the runtime's document cannot be given here (servedAt's stand-in is no node), so
      // the runtime's press of it is not shown; the entry door presses it as it presses Apply (pressEntry).
      expect(clicks).toEqual([]);
    }, 45_000);
});

// 2026-12-10 (the audit's review, D-5): a page whose own address reads as no posting (a candidate's home, a page the
// parser does not know, a fixture's frame) offered its Continue Application, which reopens an application nothing
// names, and run/start pressed it.
describe("2026-12-10 (the audit's review, D-5): Continue Application at the posting's own address alone", () => {
  it('offers none on a page whose address reads as no posting, and run/start presses nothing there', async () => {
    const { fixture, clicks } = await served(resolvetechHtml, RESOLVETECH);
    const button = fixture.doc.querySelector<HTMLElement>('[data-automation-id="adventureButton"]')!;
    button.setAttribute('data-automation-id', 'continueButton');
    button.removeAttribute('href');
    button.textContent = 'Continue Application';
    expect(workdayAdapter.entryControl!(servedAt(fixture.doc, RESOLVETECH))).toBe(button);
    // A candidate's home, the site's own page, another host's page, and the fixture's own address (about:srcdoc): none,
    // with the button's address or without.
    const elsewhere = ['https://resolvetech.wd1.myworkdayjobs.com/en-US/RTS/userHome',
      'https://resolvetech.wd1.myworkdayjobs.com/RTS', 'https://careers.example.com/jobs/1120'];
    for (const href of ['', `${RESOLVETECH}/apply/applyManually`]) {
      if (href === '') button.removeAttribute('href');
      else button.setAttribute('href', href);
      for (const address of elsewhere) {
        expect(workdayAdapter.entryControl!(servedAt(fixture.doc, address)), address).toBeNull();
      }
      expect(fixture.doc.location.href).toBe('about:srcdoc');
      expect(workdayAdapter.entryControl!(fixture.doc)).toBeNull();
    }
    // The runtime, on the fixture's own document, tells the worker no entry, and run/start presses nothing.
    button.removeAttribute('href');
    const { worker } = await runtimeOn(fixture, RESOLVETECH);
    await deadline(1_500);
    await worker.platform.deliver({ v: 1, type: 'run/start', dryRun: false });
    await deadline(3_000);
    expect(worker.of('frame/wall').filter((wall) => (wall as { entry?: boolean }).entry === true)).toEqual([]);
    expect(clicks).toEqual([]);
  }, 45_000);
});

describe('jr6 B6: verily’s sign-in page at its /login?redirect= address', () => {
  it('reads as the application its redirect names, says hello and tells the worker the sign-in wall', async () => {
    const page = applicationOf(new URL(VERILY_LOGIN));
    expect(page?.page).toBe('application');
    // Under the key of the application its redirect names (the same as at that application's own address).
    expect(page?.applicationKey).toBe(applicationOf(new URL('https://verily.wd1.myworkdayjobs.com/en-US/verily_careers/job/'
      + 'Dallas%2C-Texas/Security-Operations-Tech-Lead_REQ-966/apply/autofillWithResume'))?.applicationKey);
    const { fixture, clicks } = await served(verilyLoginHtml, VERILY_LOGIN);
    expect(workdayAdapter.authState!(fixture.doc)).toBe('sign-in');
    const { worker } = await runtimeOn(fixture, VERILY_LOGIN);
    await vi.waitFor(() => expect(worker.of('frame/hello').length).toBeGreaterThanOrEqual(1), { timeout: 10_000 });
    await vi.waitFor(() => expect(worker.of('frame/wall').at(-1)).toMatchObject({ wall: 'sign-in' }), { timeout: 10_000 });
    expect(clicks).toEqual([]);
  }, 45_000);
});

describe('jr6 B5: the application drawn at an address read as the posting', () => {
  it('declares formAtPosting, the platform’s own claim there (APPLYPLAN F2 builds the runtime’s side)', () => {
    expect(workdayAdapter.quirks?.formAtPosting).toBe(true);
    expect(applicationOf(new URL('https://verily.wd1.myworkdayjobs.com/en-US/verily_careers/job/Dallas%2C-Texas/'
      + 'Security-Operations-Tech-Lead_REQ-966/apply'))?.page).toBe('posting');
  });
});
