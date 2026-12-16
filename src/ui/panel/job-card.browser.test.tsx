/*
 * The side panel's v2 parts: the page strip before a run, the job card (its states, its reads and their key, Add; v4 ui:
 * Jobright's card, the Add pill, no chips and no warning), the résumé line and its Change, the custom question, the run
 * buttons' line that a newer report clears, and (v4 ui) the résumé and cover-letter rows' Preview.
 */
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { JobCard as Card, PageMessage } from '../../messaging/schemas';
import { COPY } from '../../shared/copy';
import { authStatus, button, click, createFakeWorker, formPage, frameReport, jobCard, mount, PROFILE_SENTINELS, row,
  SEEN_AT_ONCE, settle, typeInto, unmountAll, type FakeWorker } from '../ui.testkit';
import { adoptPageStyles } from '../page/styles';
import { JobCard, type JobCardProps } from './JobCard';
import { ResumeCard, type CardTailoring } from './DocumentCards'; // 2026-12-06
import { API9_COPY } from '../options/copy-api9'; // v3.0 X1-EXT
import { Panel } from './Panel';

const NOW = Date.UTC(2026, 9, 31, 12);
/** The testkit card's job, to vary one fact of it. */
const JOB = (jobCard() as Extract<Card, { state: 'answered' }>).job!;
const reads = (worker: FakeWorker, type: PageMessage['type']) => worker.sentOfType(type).length;
const cardOf = (root: ParentNode) => root.querySelector<HTMLElement>('[data-job-card]');

async function open(worker: FakeWorker, tabId: number | null = 5, copyText?: (text: string) => Promise<boolean>):
  Promise<HTMLElement> {
  const root = await mount(<Panel platform={worker.platform} pinnedTabId={tabId} now={() => NOW} copyText={copyText}
    seenClock={SEEN_AT_ONCE} />);
  await settle();
  return root;
}

/** A worker whose tab 5 shows a Lever form that asks for a cover letter (v3 Phase 3: its hello said so), with `card` as
 *  its job card. */
function withForm(card: Card | null = jobCard()): FakeWorker {
  const worker = createFakeWorker();
  worker.script.pages.set(5, formPage({ letter: true }));
  worker.script.cards.set(5, card);
  return worker;
}

async function drawCard(card: Card, props: Partial<JobCardProps> = {}): Promise<HTMLElement> {
  // In a page of ours, whose tokens the stylesheet reads.
  return mount(<div className="tia-page"><JobCard view={{ state: 'shown', card }} adding={false} outcome={null} now={NOW}
    onAdd={() => undefined} {...props} /></div>);
}

/** v1.5 X: opens one of Change's folders. */
const openFolder = (root: ParentNode, folder: 'uploaded' | 'edited' | 'tailored') =>
  click(root.querySelector(`[data-resume-folder="${folder}"] .tia-folder__head`));

/** The answered card of `card`. */
const answered = (card: Card) => card as Extract<Card, { state: 'answered' }>;

/** 2026-12-06: the Resume card alone, with no tailoring under way. */
const TAILORING: CardTailoring = { tabId: 5, view: null, clock: SEEN_AT_ONCE, start: () => undefined,
  onTemplates: () => undefined, templates: {} };
const resumeCard = (card: Card, props: Partial<Parameters<typeof ResumeCard>[0]> = {}) => mount(
  <div className="tia-page"><ResumeCard card={answered(card)} tailoring={TAILORING} onOpen={() => undefined}
    loadResumes={async () => []} chooseResume={() => undefined} {...props} /></div>);
const changeOf = (root: ParentNode) => root.querySelector<HTMLButtonElement>('[data-job-action="change"]');

afterEach(() => unmountAll());

describe('the page strip (v2)', () => {
  it("shows the page's state before a run from panel/reports and panel/update when no card says more, and the run's progress once one reports", async () => {
    const worker = withForm(null);
    const root = await open(worker);
    const strip = () => root.querySelector<HTMLElement>('.tia-strip[data-strip]');
    expect(strip()?.dataset.strip).toBe('form');
    expect(strip()?.textContent).toBe(COPY.strip.form('Lever'));
    expect(strip()?.dataset.tone).toBe('brand');
    await act(async () => worker.push({ v: 1, type: 'panel/update', tabId: 5, reports: [],
      page: { support: 'no-form', platform: null, formKey: null } }));
    expect(strip()?.textContent).toBe(COPY.strip.noForm);
    // v3 Phase 3: a page Autofill does not work on says so, with the sites it works on.
    await act(async () => worker.push({ v: 1, type: 'panel/update', tabId: 5, reports: [],
      page: { support: 'none', platform: null, formKey: null } }));
    expect(strip()).toBeNull();
    expect(root.querySelector('[data-unsupported] h2')?.textContent).toBe(COPY.panel.unsupported.heading);
    await act(async () => worker.push({ v: 1, type: 'panel/update', tabId: 5, reports: [frameReport(0, { status: 'fill-step',
      filling: { current: null, pending: [] } })], page: formPage() }));
    expect(strip()).toBeNull();
    expect(root.querySelector('[data-progress]')?.getAttribute('data-progress')).toBe('scanning');
  });

  it('reads its tab again when the tab finishes loading, and not for another tab', async () => {
    const worker = withForm();
    await open(worker);
    expect(reads(worker, 'panel/reports')).toBe(1);
    await act(async () => worker.platform.loaded(9));
    await act(async () => worker.platform.loaded(5));
    await settle();
    expect(reads(worker, 'panel/reports')).toBe(2);
  });
});

describe('the job card in the side panel (v2)', () => {
  it('reads the card once per page and connection, never without a form, and shows it above Autofill', async () => {
    const worker = withForm();
    const root = await open(worker);
    expect(worker.sentOfType('panel/job')).toEqual([{ v: 1, type: 'panel/job', tabId: 5 }]);
    const card = cardOf(root)!;
    expect(card.dataset.jobState).toBe('found');
    expect(card.compareDocumentPosition(root.querySelector('.tia-cta')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // The same page pushed again: no read. Another document in the frame: one more.
    await act(async () => worker.push({ v: 1, type: 'panel/update', tabId: 5, reports: [], page: formPage() }));
    expect(reads(worker, 'panel/job')).toBe(1);
    await act(async () => worker.push({ v: 1, type: 'panel/update', tabId: 5, reports: [], page: formPage({ formKey: '0:doc-2' }) }));
    await settle();
    expect(reads(worker, 'panel/job')).toBe(2);

    const posting = createFakeWorker();
    posting.script.pages.set(5, { support: 'no-form', platform: null, formKey: null });
    const none = await open(posting);
    expect(cardOf(none)).toBeNull();
    expect(reads(posting, 'panel/job')).toBe(0);
  });

  it("reads the card again when the connection changes, and never shows the old connection's card", async () => {
    const worker = withForm(jobCard({ job: { ...JOB, company: 'Account A Co' } }));
    const root = await open(worker);
    expect(cardOf(root)?.textContent).toContain('Account A Co');
    let answer: (value: unknown) => void = () => undefined;
    worker.on('panel/job', () => new Promise((resolve) => {
      answer = resolve;
    }));
    worker.script.auth = authStatus({ account: { name: 'Robin B', email: 'b@example.test' }, expiresAt: Date.UTC(2027, 1, 1) });
    await act(async () => window.dispatchEvent(new Event('focus')));
    await settle();
    expect(cardOf(root)?.dataset.jobState).toBe('loading');
    expect(root.textContent).not.toContain('Account A Co');
    await act(async () => answer({ ok: true, data: { tabId: 5, card: jobCard() } }));
    await settle();
    expect(cardOf(root)?.textContent).toContain('Northwind');
  });

  it('shows no card when the worker has none, unavailable when it refuses, and the set-up view when not connected', async () => {
    const empty = await open(withForm(null));
    expect(cardOf(empty)).toBeNull();
    const refusing = withForm();
    refusing.on('panel/job', () => ({ ok: false, error: 'unavailable' }));
    expect(cardOf(await open(refusing))?.dataset.jobState).toBe('unavailable');
    const offline = withForm();
    offline.script.auth = authStatus({ connection: 'not-connected', account: null, scopes: [], expiresAt: null });
    const root = await open(offline);
    // v4 ui: not connected is the set-up view's first step, not a card.
    expect(root.querySelector('main')?.dataset.view).toBe('setup');
    expect(cardOf(root)).toBeNull();
    expect(reads(offline, 'panel/job')).toBe(0);
  });
  it('reads the card again when a run starts, keeping the card on show meanwhile', async () => {
    const worker = withForm();
    const root = await open(worker);
    worker.on('panel/job', () => new Promise(() => undefined));
    await act(async () => worker.push({ v: 1, type: 'panel/update', tabId: 5, reports: [frameReport(0)], page: formPage() }));
    await settle();
    expect(reads(worker, 'panel/job')).toBe(2);
    expect(cardOf(root)?.dataset.jobState).toBe('found');
  });

  it('shows the Resume card under Autofill and Ask, folding, and keeps it once a run lists the résumé row (2026-12-06)', async () => {
    const worker = withForm();
    const root = await open(worker);
    const card = root.querySelector<HTMLElement>('[data-doc-card="resume"]')!;
    const head = card.querySelector<HTMLButtonElement>('[data-doc-toggle]')!;
    expect([head.textContent, head.getAttribute('aria-expanded')]).toEqual([COPY.docCards.resume, 'true']);
    expect(card.querySelector('[data-resume-label]')?.textContent).toBe('Backend resume');
    // Preview, Edit and Download as icons alone: their words are their tooltips, their names what they act on.
    const tools = [...card.querySelectorAll<HTMLButtonElement>('.tia-docrow__tools button')];
    expect(tools.map((each) => [each.dataset.jobAction, each.dataset.tip, each.getAttribute('aria-label'),
      each.textContent])).toEqual([
      ['preview', COPY.docCards.preview, COPY.docCards.previewLabel(COPY.tailor.kinds.resume), ''],
      ['edit', COPY.docCards.edit, COPY.docCards.editLabel(COPY.tailor.kinds.resume), ''],
      ['download', COPY.docCards.download, COPY.docCards.downloadLabel(COPY.tailor.kinds.resume), '']]);
    // Under Autofill and Ask custom question, outside the job card.
    expect(card.closest('[data-job-card]')).toBeNull();
    expect(root.querySelector('.tia-cta')!.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await click(head);
    expect(head.getAttribute('aria-expanded')).toBe('false');
    expect(card.querySelector('[data-resume-label]')).toBeNull();
    await click(head);
    // A run that lists the résumé's row keeps the card (its tailoring stays at hand).
    await act(async () => worker.push({ v: 1, type: 'panel/update', tabId: 5, reports: [frameReport(0, { fields: [
      row('cv', { kind: 'file', category: 'file.resume', label: 'Resume/CV' })] })], page: formPage({ letter: true }) }));
    await settle();
    expect(root.querySelector('[data-doc-card="resume"] [data-resume-label]')).not.toBeNull();
    expect(root.querySelector('li[data-field-key="cv"] button[data-action="preview"]')).not.toBeNull();
  });
  it('adds the job for the tab with "+ Add this job in one click", says what came of it, and reads the card again', async () => {
    const worker = withForm(jobCard({ job: null, tracked: null, match: null }));
    const root = await open(worker);
    expect(cardOf(root)?.dataset.jobState).toBe('not-found');
    await click(button(root, COPY.mainView.addJob));
    expect(worker.sentOfType('panel/addJob')).toEqual([{ v: 1, type: 'panel/addJob', tabId: 5 }]);
    expect(cardOf(root)?.textContent).toContain(COPY.job.addOutcomes.added);
    expect(reads(worker, 'panel/job')).toBe(2);
    worker.script.addOutcome = 'closed';
    await click(button(root, COPY.mainView.addJob));
    expect(cardOf(root)?.textContent).toContain(COPY.job.addOutcomes.closed);
  });
  // 2026-12-10 (the audit's G-NO-ADD-UNREADABLE; the owner: "You should check if `Add This Job In One Click` is shown,
  // and then if it is clicked, job is added"): a job TailorIT does not have and cannot add by the page's link.
  it('offers Add where TailorIT cannot add the job by its link, says what came of it plainly, and reads the card again',
    async () => {
      const worker = withForm(jobCard({ job: null, tracked: null, match: null, addable: false }));
      const root = await open(worker);
      expect(cardOf(root)?.dataset.jobState).toBe('not-found');
      worker.on('panel/addJob', () => ({ ok: true, data: { outcome: 'unreadable' } }));
      await click(button(root, COPY.mainView.addJob));
      expect(worker.sentOfType('panel/addJob')).toEqual([{ v: 1, type: 'panel/addJob', tabId: 5 }]);
      expect(cardOf(root)?.querySelector('[data-job-outcome]')?.textContent).toBe(COPY.job.addOutcomes.unreadable);
      expect(reads(worker, 'panel/job')).toBe(2);
      // The card's own Add: no Add from the page's Unsupported row, no "Autofill Not Supported", no Submit Request.
      expect(worker.sentOfType('panel/addFromPage')).toEqual([]);
      expect(root.querySelector('[data-unsupported], [data-action="site-request"], [data-action="add-from-page"]'))
        .toBeNull();
      expect(root.textContent).not.toContain(COPY.panel.unsupported.heading);
      // TailorIT added it: the card read again shows the job.
      worker.script.cards.set(5, jobCard());
      worker.on('panel/addJob', () => ({ ok: true, data: { outcome: 'added' } }));
      await click(button(root, COPY.mainView.addJob));
      expect(reads(worker, 'panel/job')).toBe(3);
      expect(cardOf(root)?.dataset.jobState).toBe('found');
      expect(cardOf(root)?.textContent).toContain('Northwind');
    });

  // 2026-12-10 (the audit's D6, G-ENGINE-ONLY-NO-CARD): a posting the autofill engine fills with no frame of ours
  // (PageState.frameless), its key following the tab's address (background/reports.ts framelessPage).
  it("reads the card of a posting the engine fills with no frame of ours, and again for the tab's next address",
    async () => {
      const frameless = (formKey: string) => ({ support: 'no-form' as const, platform: null, formKey,
        posting: true as const, frameless: true as const });
      const worker = createFakeWorker();
      worker.script.pages.set(5, frameless('top~0a1b2c3d'));
      worker.script.cards.set(5, jobCard({ job: null, tracked: null, match: null, addable: false }));
      const root = await open(worker);
      expect(worker.sentOfType('panel/job')).toEqual([{ v: 1, type: 'panel/job', tabId: 5 }]);
      expect(cardOf(root)?.querySelector<HTMLElement>('button.tia-addpill')?.dataset.addBy).toBe('page');
      expect(root.querySelector('[data-unsupported]')).toBeNull();
      worker.on('panel/addJob', () => ({ ok: true, data: { outcome: 'unreadable' } }));
      await click(button(root, COPY.mainView.addJob));
      expect(cardOf(root)?.querySelector('[data-job-outcome]')).not.toBeNull();
      expect(reads(worker, 'panel/job')).toBe(2);
      // The same page pushed again: no read. The tab's next posting: one more, and the last page's outcome is gone.
      await act(async () => worker.push({ v: 1, type: 'panel/update', tabId: 5, reports: [],
        page: frameless('top~0a1b2c3d') }));
      expect(reads(worker, 'panel/job')).toBe(2);
      await act(async () => worker.push({ v: 1, type: 'panel/update', tabId: 5, reports: [],
        page: frameless('top~4e5f6a7b') }));
      await settle();
      expect(reads(worker, 'panel/job')).toBe(3);
      expect(cardOf(root)?.querySelector('[data-job-outcome]')).toBeNull();
    });

  // 2026-12-16 (the owner, with Regions' Workday sign-in at .../apply/applyManually and no card: "currently job summary
  // is not appeared during the applying ... you should recognize the link, not progress"): an application's own page
  // with no form (PageState.application, read off its address by the worker) shows its card, with no page strip.
  it("reads the card of an application's sign-in step with no form, and draws no page strip there", async () => {
    const signIn = (formKey: string) => ({ support: 'no-form' as const, platform: 'workday' as const, formKey,
      application: true as const, wall: 'sign-in' as const });
    const worker = createFakeWorker();
    worker.script.pages.set(5, signIn('0:doc-1'));
    worker.script.cards.set(5, jobCard());
    const root = await open(worker);
    expect(worker.sentOfType('panel/job')).toEqual([{ v: 1, type: 'panel/job', tabId: 5 }]);
    expect(cardOf(root)?.dataset.jobState).toBe('found');
    expect(cardOf(root)?.textContent).toContain('Northwind');
    expect(root.querySelector('[data-strip]')).toBeNull();
    // A reload of the same address (a new document): read again.
    await act(async () => worker.push({ v: 1, type: 'panel/update', tabId: 5, reports: [], page: signIn('0:doc-2') }));
    await settle();
    expect(reads(worker, 'panel/job')).toBe(2);
    expect(cardOf(root)?.dataset.jobState).toBe('found');
    // Before the sign-in is drawn (no wall said yet), and with no card the worker has: no strip either, never the
    // posting's "Autofill presses Apply" nor "Open a job's application".
    const early = createFakeWorker();
    early.script.pages.set(5, { support: 'no-form', platform: 'workday', formKey: '0:doc-1', application: true });
    early.script.cards.set(5, null);
    const bare = await open(early);
    expect(reads(early, 'panel/job')).toBe(1);
    expect(cardOf(bare)).toBeNull();
    expect(bare.querySelector('[data-strip]')).toBeNull();
    expect(bare.textContent).not.toContain(COPY.strip.posting);
  });

  it('lists the resumes on Change, keeps the one chosen for the tab, and reads the card again', async () => {
    const worker = withForm();
    const root = await open(worker);
    await click(changeOf(root));
    expect(worker.sentOfType('panel/resumes')).toEqual([{ v: 1, type: 'panel/resumes', tabId: 5 }]);
    // 2026-12-06: the Resume card's search, one list in the folders' order (the upload, then the built resume), the
    // attached one chosen.
    const choices = [...root.querySelectorAll<HTMLElement>('[data-resume-choice=""]')];
    expect(choices.map((each) => each.getAttribute('aria-selected'))).toEqual(['false', 'true']);
    expect(choices[0]!.textContent).toContain('Platform resume');
    await click(choices[0]);
    expect(worker.sentOfType('panel/setResume')).toEqual([{ v: 1, type: 'panel/setResume', tabId: 5, resumeId: 'resume-2' }]);
    expect(root.querySelector('[data-resume-picker]')).toBeNull();
    expect(reads(worker, 'panel/job')).toBe(2);
  });

  it('draws only what the lookup said: a resume title that is a profile value appears in the résumé line alone', async () => {
    const [, , , employer] = PROFILE_SENTINELS;
    const worker = withForm(jobCard({ resume: { label: employer, fileKind: 'pdf', reason: 'chosen' } }));
    const root = await open(worker);
    expect(root.querySelector('[data-job-resume]')?.textContent).toContain(employer);
    const outside = root.cloneNode(true) as HTMLElement;
    outside.querySelector('[data-job-resume]')!.remove();
    for (const sentinel of PROFILE_SENTINELS) expect(outside.textContent).not.toContain(sentinel);
  });
});

describe('the job card states (v2)', () => {
  it('shows the tile, the company and its industry, the title and "2 days ago · $150k - $185k/yr · Remote, US"', async () => {
    adoptPageStyles(document);
    const root = await drawCard(jobCard({ job: { ...JOB, industry: 'Software' } }));
    const card = cardOf(root)!;
    expect(card.getAttribute('aria-label')).toBe(COPY.job.region);
    expect(card.querySelector('.tia-job__tile')?.textContent).toBe('N');
    expect(card.querySelector('.tia-job__company')?.textContent).toBe('Northwind');
    expect(card.querySelector('[data-job-industry]')?.textContent).toBe('Software');
    expect(getComputedStyle(card.querySelector('[data-job-industry]')!).color).toBe('rgb(102, 102, 102)');
    expect(card.querySelector('.tia-job__title')?.textContent).toBe('Senior Backend Engineer');
    expect(getComputedStyle(card.querySelector('.tia-job__title')!).fontWeight).toBe('800');
    // 2026-12-06 (the owner's spec): the posting's date, its salary (TailorIT's text) and its location.
    expect(card.querySelector('[data-job-meta]')?.textContent).toBe(`${COPY.mainView.ago(2)} · $150k - $185k/yr · Remote, US`);
    expect(COPY.mainView.ago(2)).toBe('2 days ago');
    const unpaid = cardOf(await drawCard(jobCard({ job: { ...JOB, salary: null } })))!;
    expect(unpaid.querySelector('[data-job-meta]')?.textContent).toBe(`${COPY.mainView.ago(2)} · Remote, US`);
    // D1: no chips, no warning, no resume or keywords in the card; 2026-12-06: the match is the Resume card's.
    expect(card.querySelector('[data-job-applied], [data-job-warning], .tia-job__chip, [data-job-resume], [data-job-match]'))
      .toBeNull();
    expect(card.textContent).not.toContain(COPY.job.resumeReasons.application);
    // TailorIT names no industry: none, and nothing in its place.
    const plain = cardOf(await drawCard(jobCard()))!;
    expect(plain.querySelector('[data-job-industry]')).toBeNull();
    expect(cardOf(await drawCard(jobCard({ job: { ...JOB, industry: null } })))!.querySelector('[data-job-industry]')).toBeNull();
    expect(plain.querySelector('.tia-job__who')?.textContent).toBe('Northwind');
  });
  it('marks a job the tracker holds as Applied with its badge alone: no warning, no chips; no score when unreadable', async () => {
    const root = await drawCard(jobCard({ job: { ...JOB, closed: true },
      tracked: { status: 2, archived: true }, match: { state: 'unreadable' } }));
    const card = cardOf(root)!;
    expect(card.querySelector('.tia-job__title [data-job-applied]')?.textContent).toBe(COPY.job.applied);
    expect(card.querySelector('[data-job-warning], .tia-job__chip')).toBeNull();
    for (const text of [COPY.job.alreadyApplied('Applied'), COPY.job.closed, COPY.job.archived, COPY.job.unreadable]) {
      expect(card.textContent).not.toContain(text);
    }
    expect(card.querySelector('[data-job-match]')).toBeNull();
    // A status TailorIT added later: the badge too.
    const later = cardOf(await drawCard(jobCard({ tracked: { status: 31, archived: false } })))!;
    expect(later.querySelector('[data-job-applied]')).not.toBeNull();
  });
  it('offers no Save to tracker (submitting records Applied), and gives no number for a posting without keywords', async () => {
    const card = cardOf(await drawCard(jobCard({ tracked: null, match: { state: 'no-keywords' } })))!;
    expect(button(card, COPY.job.save)).toBeNull();
    expect(card.querySelector('[data-job-action]:not([data-job-action="another"])')).toBeNull();
    expect(card.querySelector('[data-job-match]')).toBeNull();
  });
  // 2026-12-10 (the audit's G-NO-ADD-UNREADABLE): whether or not TailorIT can add it by its link.
  it('offers only the Add pill for a job TailorIT does not have (2026-12-06, the owner\'s spec)', async () => {
    adoptPageStyles(document);
    const addable = cardOf(await drawCard(jobCard({ job: null, tracked: null, match: null })))!;
    expect(addable.querySelector('.tia-job, .tia-job__tile, .tia-job__company')).toBeNull();
    expect(addable.textContent).toBe(COPY.mainView.addJob);
    const pill = addable.querySelector<HTMLButtonElement>('button.tia-addpill')!;
    expect([pill.textContent, pill.dataset.jobAction]).toEqual([COPY.mainView.addJob, 'add']);
    expect(COPY.mainView.addJob).toBe('Add This Job In One Click'); // v5 p1-panel: Title Case (PLAN decision 3)
    // A mint pill with a plus and a sparkle on its corner (screenshot 2).
    const style = getComputedStyle(pill);
    expect([style.backgroundColor, style.borderTopLeftRadius]).toEqual(['rgb(204, 246, 255)', '999px']);
    expect(pill.querySelectorAll('svg')).toHaveLength(2);
    expect(getComputedStyle(pill.querySelector('.tia-addpill__spark')!).position).toBe('absolute');
    expect(addable.textContent).not.toContain(COPY.job.notFoundHelp);
    expect(pill.dataset.addBy).toBe('link');
    // 2026-12-10 (the audit's G-NO-ADD-UNREADABLE): where TailorIT cannot add it by its link, the same pill (the worker
    // adds what the page shows), and never "Autofill Not Supported" or Submit Request.
    const elsewhere = cardOf(await drawCard(jobCard({ job: null, tracked: null, match: null, addable: false })))!;
    const byPage = elsewhere.querySelector<HTMLButtonElement>('button.tia-addpill')!;
    expect([byPage.textContent, byPage.dataset.jobAction, byPage.dataset.addBy]).toEqual([COPY.mainView.addJob, 'add',
      'page']);
    expect(elsewhere.textContent).toBe(COPY.mainView.addJob);
    expect(elsewhere.querySelector('[data-unsupported], [data-action="site-request"], [data-action="add-from-page"]'))
      .toBeNull();
    // A job TailorIT has is never offered again.
    expect(cardOf(await drawCard(jobCard()))!.querySelector('button.tia-addpill')).toBeNull();
  });
  it('says there is no resume to attach, and what came of an Add', async () => {
    const line = await resumeCard(jobCard({ resume: null, match: null }));
    expect(line.querySelector('[data-resume-label]')?.textContent).toBe(COPY.docCards.noResume);
    expect(line.querySelector('.tia-docrow__tools')).toBeNull();
    const card = cardOf(await drawCard(jobCard({ job: null, resume: null, match: null }), { outcome: 'not-allowed' }))!;
    expect(card.querySelector('[data-job-outcome]')?.textContent).toBe(COPY.job.addOutcomes['not-allowed']);
  });
  it('offers Change with no resume to attach, so one of the account’s resumes can be chosen', async () => {
    const choose = vi.fn();
    const root = await resumeCard(jobCard({ resume: null, match: null }), { chooseResume: choose,
      loadResumes: async () => [{ id: 'resume-2', label: 'Platform resume', fileKind: 'docx', kind: 'uploaded', current: false }] });
    const change = changeOf(root)!;
    expect(change.getAttribute('aria-expanded')).toBe('false');
    await click(change);
    // 2026-12-06: the search takes the name's place, its arrow the same action, open.
    expect(changeOf(root)?.getAttribute('aria-expanded')).toBe('true');
    await click(root.querySelector('[data-resume-choice]'));
    expect(choose).toHaveBeenCalledWith('resume-2');
    // None in the account: the picker says so.
    const empty = await resumeCard(jobCard({ resume: null, match: null }));
    await click(changeOf(empty));
    expect(empty.textContent).toContain(COPY.job.picker.empty);
  });
  it('drops the card read with the old connection the moment the worker says it changed, and reads both again', async () => {
    const worker = withForm();
    const root = await open(worker);
    expect(cardOf(root)?.dataset.jobState).toBe('found');
    const authReads = reads(worker, 'auth/status');
    // Another window connected again or disconnected: the panel hears of it on its port, before any read of its own.
    let answer: (reply: unknown) => void = () => undefined;
    worker.on('panel/job', () => new Promise((resolve) => {
      answer = resolve;
    }));
    await act(async () => worker.push({ v: 1, type: 'panel/changed', what: 'connection' }));
    await settle();
    expect(cardOf(root)?.dataset.jobState).toBe('loading');
    expect(reads(worker, 'auth/status')).toBe(authReads + 1);
    await act(async () => answer({ ok: true, data: { tabId: 5, card: jobCard({ job: { ...JOB, company: 'Contoso' } }) } }));
    await settle();
    expect(cardOf(root)?.querySelector('.tia-job__company')?.textContent).toBe('Contoso');
    // Disconnected: the set-up view, with no card (v4 ui).
    worker.script.auth = authStatus({ connection: 'not-connected', account: null, scopes: [], expiresAt: null });
    await act(async () => worker.push({ v: 1, type: 'panel/changed', what: 'connection' }));
    await settle();
    expect(root.querySelector('main')?.dataset.view).toBe('setup');
    expect(cardOf(root)).toBeNull();
  });
  it('shows a busy skeleton while loading, and a slim card when TailorIT could not say', async () => {
    const loading = await mount(<JobCard view={{ state: 'loading' }} adding={false} outcome={null} now={NOW}
      onAdd={() => undefined} />);
    expect(cardOf(loading)?.getAttribute('aria-busy')).toBe('true');
    expect(cardOf(loading)?.textContent).toBe(COPY.job.loading);
    const unavailable = cardOf(await drawCard({ state: 'unavailable' }))!;
    expect(unavailable.textContent).toBe(COPY.job.unavailable);
  });
  it('says the resumes could not be read, and hands back TailorIT its choice from a chosen resume', async () => {
    const choose = vi.fn();
    const failing = await resumeCard(jobCard({ resume: { label: 'Backend resume', fileKind: 'pdf', reason: 'chosen' } }),
      { loadResumes: async () => null, chooseResume: choose });
    await click(changeOf(failing));
    expect(failing.textContent).toContain(COPY.job.picker.failed);
    await click(button(failing, COPY.job.picker.suggested));
    expect(choose).toHaveBeenCalledWith(null);
  });
});

describe('Ask a custom question (v2)', () => {
  const summaryOf = (root: ParentNode) => root.querySelector<HTMLElement>('[data-ask] button[data-ask-action="open"]');
  const QUESTION = 'Why do you want to work at Northwind?';

  it('asks with the tab, the question and the length, and shows the answer with the resume it was written from', async () => {
    const copied: string[] = [];
    const worker = withForm();
    const root = await open(worker, 5, async (text) => {
      copied.push(text);
      return true;
    });
    await click(summaryOf(root));
    const input = root.querySelector<HTMLTextAreaElement>('[data-ask] textarea')!;
    expect(input.placeholder).toBe(COPY.ask.placeholder);
    await typeInto(input, QUESTION);
    await click(root.querySelector<HTMLInputElement>('[data-ask] input[value="long"]'));
    await click(button(root, COPY.ask.submit));
    expect(worker.sentOfType('panel/ask')).toEqual([{ v: 1, type: 'panel/ask', tabId: 5, question: QUESTION, length: 'long' }]);
    const answer = root.querySelector('[data-ask-answer]')!;
    expect(answer.textContent).toContain(COPY.ask.writtenFrom('Backend resume'));
    expect(answer.textContent).toContain(worker.script.askAnswer.outcome === 'answered' ? worker.script.askAnswer.text : '');
    await click(button(answer, COPY.ask.copy));
    expect(copied).toHaveLength(1);
    expect(root.textContent).toContain(COPY.ask.copied);
    await click(button(root, COPY.ask.regenerate));
    expect(worker.sentOfType('panel/ask')).toHaveLength(2);
  });

  it('says why a question was not answered', async () => {
    const worker = withForm();
    worker.script.askAnswer = { outcome: 'sensitive' };
    const root = await open(worker);
    await click(summaryOf(root));
    await typeInto(root.querySelector<HTMLTextAreaElement>('[data-ask] textarea')!, 'Do you need sponsorship?');
    await click(button(root, COPY.ask.submit));
    expect(root.querySelector('[data-ask-refused]')?.textContent).toBe(COPY.ask.outcomes.sensitive);
    expect(root.querySelector('[data-ask-answer]')).toBeNull();
  });

  // v2.0 fix wave (REQ-1). Undo proof: drop Ask.tsx's `data.message ??` and the extension's own words show.
  it('says TailorIT’s own words when its AI refused the question', async () => {
    const message = 'You’ve used your AI usage. Get extra credit or use your own AI via MCP.';
    const worker = withForm();
    worker.script.askAnswer = { outcome: 'unavailable', message };
    const root = await open(worker);
    await click(summaryOf(root));
    await typeInto(root.querySelector<HTMLTextAreaElement>('[data-ask] textarea')!, 'Why do you want to work here?');
    await click(button(root, COPY.ask.submit));
    expect(root.querySelector('[data-ask-refused]')?.textContent).toBe(message);
  });

  it('is disabled with a reason when there is no resume, and shows the no-AI notice above the box', async () => {
    const noResume = await open(withForm(jobCard({ resume: null, match: null })));
    expect(noResume.querySelector('[data-ask-disabled]')?.textContent).toBe(COPY.ask.outcomes['no-resume']);
    expect(noResume.querySelector<HTMLTextAreaElement>('[data-ask] textarea')?.disabled).toBe(true);

    const policy = withForm();
    policy.script.reports.set(5, [frameReport(0, { status: 'policy-notice', notices: [{ code: 'policy' }] })]);
    const withPolicy = await open(policy);
    expect(withPolicy.querySelector('[data-ask-policy]')?.textContent).toBe(COPY.ask.policy);
    expect(withPolicy.querySelector<HTMLTextAreaElement>('[data-ask] textarea')?.disabled).toBe(false);
  });
  it('shows the no-AI notice in every mode a run filled in: profile only, the attestation, past the card, the saved copy', async () => {
    for (const code of ['policy-profile-only', 'ai-attestation', 'policy', 'policy-stored-copy'] as const) {
      const worker = withForm();
      worker.script.reports.set(5, [frameReport(0, { status: 'review', notices: [{ code }] })]);
      const root = await open(worker);
      expect(root.querySelector('[data-ask-policy]')?.textContent, code).toBe(COPY.ask.policy);
      expect(root.querySelector<HTMLTextAreaElement>('[data-ask] textarea')?.disabled, code).toBe(false);
      unmountAll();
    }
    const clean = withForm();
    clean.script.reports.set(5, [frameReport(0, { status: 'review', notices: [{ code: 'tripwire' }] })]);
    expect((await open(clean)).querySelector('[data-ask-policy]')).toBeNull();
  });

  it('shows the no-AI notice with an answer that says the posting forbids AI, before any run', async () => {
    const worker = withForm();
    worker.script.askAnswer = { outcome: 'answered', text: 'An answer written by AI.', resumeLabel: 'Backend resume', policy: true };
    const root = await open(worker);
    expect(root.querySelector('[data-ask-policy]')).toBeNull();
    await click(summaryOf(root));
    await typeInto(root.querySelector<HTMLTextAreaElement>('[data-ask] textarea')!, QUESTION);
    await click(button(root, COPY.ask.submit));
    expect(root.querySelector('[data-ask-answer]')).not.toBeNull();
    expect(root.querySelector('[data-ask-policy]')?.textContent).toBe(COPY.ask.policy);
  });

  it('is disabled, saying why, while AI-written answers are off in Options, and follows the settings as they change', async () => {
    const worker = withForm();
    const llm = worker.script.settings.llm;
    worker.script.settings = { ...worker.script.settings, llm: { ...llm, drafts: false } };
    const root = await open(worker);
    const input = () => root.querySelector<HTMLTextAreaElement>('[data-ask] textarea')!;
    expect(root.querySelector('[data-ask-disabled]')?.textContent).toBe(COPY.ask.outcomes['ai-off']);
    expect(COPY.ask.outcomes['ai-off']).toBe('AI-written answers are turned off in Options.');
    expect(input().disabled).toBe(true);
    // Turned on again in Options: the worker says the settings changed, and the panel reads them.
    worker.script.settings = { ...worker.script.settings, llm: { ...llm, drafts: true } };
    await act(async () => worker.push({ v: 1, type: 'panel/changed', what: 'settings' }));
    await settle();
    expect(root.querySelector('[data-ask-disabled]')).toBeNull();
    expect(input().disabled).toBe(false);
  });
});

describe("the run buttons' line (the Phase F1 review, 7)", () => {
  it('holds only until a report newer than the click arrives; a row action’s stays', async () => {
    const worker = createFakeWorker();
    worker.script.reports.set(5, [frameReport(0, { updatedAt: 10, fields: [row('why')] })]);
    const root = await open(worker);
    await click(button(root, COPY.panel.fill));
    expect(root.querySelector('.tia-feedback')?.textContent).toBe(COPY.panel.started(1));
    await act(async () => worker.push({ v: 1, type: 'panel/update', tabId: 5, reports: [frameReport(0, { updatedAt: 20,
      status: 'review', fields: [row('why')] })] }));
    expect(root.querySelector('.tia-feedback')).toBeNull();
    // A row's Show on page that could not be done says so, and a newer report keeps the line.
    worker.on('panel/focus', () => ({ ok: false, error: 'expired' }));
    await click(root.querySelector('li[data-field-key="why"] button.tia-row__go'));
    await act(async () => worker.push({ v: 1, type: 'panel/update', tabId: 5, reports: [frameReport(0, { updatedAt: 30,
      fields: [row('why')] })] }));
    expect(root.querySelector('.tia-feedback')?.textContent).toBe(COPY.panel.focusFailed);
  });
});

describe('the cover letter and the résumé in the review (Phase G; v4 ui: the rows’ Preview)', () => {
  it('shows the Cover Letter card: open where the form asks for one, folded under "No Field Found" otherwise (2026-12-06)', async () => {
    const worker = withForm();
    worker.script.letter = { check: 'yours', write: 'written' };
    const root = await open(worker);
    const card = root.querySelector<HTMLElement>('[data-job-letter]')!;
    expect(card.dataset.letterField).toBe('asked');
    expect(card.querySelector('[data-doc-toggle]')?.textContent).toBe(COPY.docCards.coverLetter);
    expect(card.querySelector('.tia-doccard__lead')?.textContent).toBe(COPY.docCards.letterLead);
    expect(card.querySelector('[data-letter-label]')?.textContent).toBe(COPY.docCards.letterStates.yours);
    expect([...card.querySelectorAll<HTMLButtonElement>('.tia-docrow__tools button')].map((each) => each.dataset.jobAction))
      .toEqual(['letter-preview', 'letter-edit', 'letter-download']);
    const upload = card.querySelector<HTMLAnchorElement>('a[data-tailorit-link="cover-letters"]')!;
    expect([upload.textContent, upload.target]).toEqual([COPY.docCards.uploadLetter, '_blank']);
    expect(upload.href).toContain('/documents?tab=cover-letters');
    expect(card.querySelector('[data-tailor-action="coverLetter"]')?.textContent).toBe(COPY.tailor.start.coverLetter);
    // Still no Write it now.
    expect(root.querySelector('[data-job-action="write-letter"], [data-job-docs]')).toBeNull();
    // A run that lists the letter's row keeps the card.
    await act(async () => worker.push({ v: 1, type: 'panel/update', tabId: 5, reports: [frameReport(0, { fields: [
      row('letter', { kind: 'file', category: 'file.coverLetter', label: 'Cover letter' })] })],
    page: formPage({ letter: true }) }));
    await settle();
    expect(root.querySelector('[data-job-letter]')).not.toBeNull();
    unmountAll();
    // A form that asks for no letter: "No Field Found" on the folded card's head; opened, the same card.
    const plain = withForm();
    plain.script.pages.set(5, formPage());
    const folded = (await open(plain)).querySelector<HTMLElement>('[data-job-letter]')!;
    const head = folded.querySelector<HTMLButtonElement>('[data-doc-toggle]')!;
    expect([folded.dataset.letterField, head.getAttribute('aria-expanded'), head.querySelector('[data-doc-aside]')?.textContent])
      .toEqual(['none', 'false', COPY.docCards.noField]);
    expect(folded.querySelector('.tia-doccard__body')).toBeNull();
    await click(head);
    expect(folded.querySelector('[data-letter-label]')?.textContent).toBe(COPY.docCards.letterStates.none);
    unmountAll();
    // No letter yet: it says so, with no Preview, Edit or Download.
    const none = await open(withForm());
    expect(none.querySelector('[data-job-letter] [data-letter-label]')?.textContent).toBe(COPY.docCards.letterStates.none);
    expect(none.querySelector('[data-job-letter] .tia-docrow__tools')).toBeNull();
  });

  it('offers Preview on the cover-letter row when the fill attached a letter or TailorIT holds the person’s, Show always', async () => {
    const attached = withForm();
    attached.script.reports.set(5, [frameReport(0, { fields: [row('letter', { kind: 'file', category: 'file.coverLetter',
      label: 'Cover letter', reason: 'cover-letter-attached', wrote: true, status: 'verified' })] })]);
    const root = await open(attached);
    const line = root.querySelector<HTMLElement>('li[data-field-key="letter"]')!;
    expect(line.dataset.file).toBe('coverLetter');
    const preview = line.querySelector<HTMLButtonElement>('button[data-action="preview"]')!;
    expect([preview.textContent, preview.getAttribute('aria-label')])
      .toEqual([COPY.report.preview, COPY.report.previewLabel('Cover letter')]);
    await click(line.querySelector('button[data-action="show-file"]'));
    expect(attached.sentOfType('panel/focus')).toEqual([{ v: 1, type: 'panel/focus', tabId: 5, frameId: 0, fieldKey: 'letter' }]);
    unmountAll();

    // Not written yet, but TailorIT says the person has one (panel/letter): the letter a fill would attach.
    const yours = withForm();
    yours.script.letter = { check: 'yours', write: 'written' };
    yours.script.reports.set(5, [frameReport(0, { fields: [row('letter', { kind: 'file', category: 'file.coverLetter',
      reason: 'cover-letter-none', wrote: false, status: 'skipped', provenance: null })] })]);
    const would = await open(yours);
    expect(would.querySelector('li[data-field-key="letter"] button[data-action="preview"]')).not.toBeNull();
    unmountAll();

    // No letter at all: Show, no Preview.
    const none = withForm();
    none.script.reports.set(5, [frameReport(0, { fields: [row('letter', { kind: 'file', category: 'file.coverLetter',
      reason: 'cover-letter-none', wrote: false, status: 'skipped', provenance: null })] })]);
    const empty = await open(none);
    const bare = empty.querySelector<HTMLElement>('li[data-field-key="letter"]')!;
    expect(bare.querySelector('button[data-action="preview"]')).toBeNull();
    expect(bare.querySelector('button[data-action="show-file"]')).not.toBeNull();
  });

  it('asks TailorIT about the letter only when the form asks for one', async () => {
    const plain = withForm();
    plain.script.pages.set(5, formPage());
    await open(plain);
    expect(plain.sentOfType('panel/letter')).toEqual([]);
    unmountAll();
    const asking = withForm();
    await open(asking);
    expect(asking.sentOfType('panel/letter')).toEqual([{ v: 1, type: 'panel/letter', tabId: 5, write: false }]);
  });
  it('opens the résumé row’s and the cover letter’s Preview in the full-window page, each with its kind (v1.4 F)', async () => {
    const worker = withForm();
    worker.script.reports.set(5, [frameReport(0, { fields: [
      row('cv', { kind: 'file', category: 'file.resume', label: 'Resume/CV' }),
      row('letter', { kind: 'file', category: 'file.coverLetter', label: 'Cover letter', reason: 'cover-letter-written',
        wrote: true, status: 'verified' })] })]);
    const root = await open(worker);
    await click(root.querySelector('li[data-field-key="cv"] button[data-action="preview"]'));
    await click(root.querySelector('li[data-field-key="letter"] button[data-action="preview"]'));
    // v1.5 X: with the dialog's tabs, the documents this panel previews.
    expect(worker.sentOfType('panel/openDocument')).toEqual([
      { v: 1, type: 'panel/openDocument', tabId: 5, kind: 'resume', how: 'preview', kinds: ['resume', 'coverLetter'] },
      { v: 1, type: 'panel/openDocument', tabId: 5, kind: 'coverLetter', how: 'preview', kinds: ['resume', 'coverLetter'] }]);
    // Nothing unfolds under the rows, and no bytes come to the panel.
    expect(root.querySelector('[data-row-preview], [data-resume-preview], iframe')).toBeNull();
    expect(worker.posted.some((message) => (message as { type?: unknown }).type === 'preview/request')).toBe(false);
    expect(root.querySelector('li[data-field-key="cv"] button[data-action="preview"]')?.hasAttribute('aria-expanded'))
      .toBe(false);
    // A résumé that is not a PDF has no Preview on its row.
    unmountAll();
    const word = withForm(jobCard({ resume: { label: 'Word resume', fileKind: 'docx', reason: 'application' } }));
    word.script.reports.set(5, [frameReport(0, { fields: [row('cv', { kind: 'file', category: 'file.resume' })] })]);
    const docx = await open(word);
    expect(docx.querySelector('li[data-field-key="cv"] button[data-action="preview"]')).toBeNull();
    // v1.5 X (PLAN decision 3): its Edit, in Show's place.
    expect(docx.querySelector('li[data-field-key="cv"] button[data-action="edit-file"]')).not.toBeNull();
    expect(docx.querySelector('li[data-field-key="cv"] button[data-action="show-file"]')).toBeNull();
  });
});

describe('the résumé’s choice after a run (v4 ui)', () => {
  it('lives on the résumé row: Change lists the account’s resumes under it, and a choice is kept for the tab', async () => {
    const worker = withForm();
    worker.script.reports.set(5, [frameReport(0, { fields: [row('cv', { kind: 'file', category: 'file.resume',
      label: 'Resume/CV' })] })]);
    const root = await open(worker);
    const change = root.querySelector<HTMLButtonElement>('li[data-category="file.resume"] button[data-action="change"]')!;
    expect([change.textContent, change.getAttribute('aria-expanded')]).toEqual([COPY.job.change, 'false']);
    await click(change);
    await settle();
    expect(worker.sentOfType('panel/resumes')).toEqual([{ v: 1, type: 'panel/resumes', tabId: 5 }]);
    const picker = root.querySelector('li[data-category="file.resume"] [data-row-tool="change"] [data-resume-picker]')!;
    // v1.5 X: the upload's folder, opened.
    await openFolder(picker, 'uploaded');
    const choices = [...picker.querySelectorAll<HTMLButtonElement>('[data-resume-choice=""]')];
    expect(choices.map((each) => each.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
    await click(choices[0]);
    expect(worker.sentOfType('panel/setResume')).toEqual([{ v: 1, type: 'panel/setResume', tabId: 5, resumeId: 'resume-2' }]);
    expect(root.querySelector('[data-resume-picker]')).toBeNull();
    // Apply without resume from the row too: no Preview while none is attached.
    await click(root.querySelector('li[data-category="file.resume"] button[data-action="change"]'));
    await settle();
    worker.on('panel/withoutResume', () => {
      worker.script.cards.set(5, jobCard({ withoutResume: true }));
      return { ok: true, data: {} };
    });
    await click(root.querySelector('button[data-resume-choice="without"]'));
    await settle();
    expect(worker.sentOfType('panel/withoutResume')).toEqual([{ v: 1, type: 'panel/withoutResume', tabId: 5, without: true }]);
    expect(root.querySelector('li[data-category="file.resume"] button[data-action="preview"]')).toBeNull();
  });
});

describe('after a Submit, and the disclosure shown again (the v3 Phase 4 review)', () => {
  it('says Application submitted, naming the job, with Open Job Tracker; no Autofill; Try again when it was not recorded', async () => {
    const worker = withForm(jobCard({ tracked: { status: 2, archived: false } }));
    worker.script.pages.set(5, formPage({ submitted: 'not-recorded' }));
    worker.script.reports.set(5, [frameReport(0, { status: 'done', fields: [row('first')] })]);
    worker.on('panel/retryApplied', () => ({ ok: true, data: {} }));
    const root = await open(worker);
    await vi.waitFor(() => expect(root.querySelector('[data-submitted="not-recorded"]')).not.toBeNull());
    const shown = root.querySelector<HTMLElement>('[data-submitted]')!;
    expect(shown.querySelector('[data-submitted-job]')?.textContent).toBe(COPY.panel.submitted.job(JOB.title, JOB.company));
    expect(shown.querySelector('a[data-tailorit-link="tracker"]')?.textContent).toBe(COPY.panel.submitted.openTracker);
    expect(button(root, COPY.panel.fill)).toBeNull();
    // The card says Applied without warning of it: the person just applied.
    expect(root.querySelector('[data-job-warning]')).toBeNull();
    // The dock says Submitted, and the progress line offers no Cancel.
    expect(root.querySelector('button[data-step-action="submitted"]')?.textContent).toContain(COPY.panel.step.submitted);
    expect(root.querySelector('[data-action="cancel"]')).toBeNull();
    await click(shown.querySelector<HTMLButtonElement>('[data-action="retry-applied"]')!);
    expect(worker.sentOfType('panel/retryApplied')).toEqual([{ v: 1, type: 'panel/retryApplied', tabId: 5 }]);
  });

  it('says so when Apply without resume could not be kept', async () => {
    const worker = withForm();
    worker.on('panel/withoutResume', () => ({ ok: false, error: 'expired' }));
    const root = await open(worker);
    await click(root.querySelector<HTMLButtonElement>('button[data-job-action="change"]')!);
    await vi.waitFor(() => expect(root.querySelector('button[data-resume-choice="without"]')).not.toBeNull());
    await click(root.querySelector<HTMLButtonElement>('button[data-resume-choice="without"]')!);
    await vi.waitFor(() => expect(root.textContent).toContain(COPY.job.withoutFailed));
  });

  it('shows the disclosure again when it changed, until I understand', async () => {
    const worker = withForm();
    worker.script.auth = authStatus({ disclosure: 'changed' });
    worker.on('auth/acknowledgeDisclosure', () => {
      worker.script.auth = authStatus({ disclosure: 'current' });
      return { ok: true, data: worker.script.auth };
    });
    const root = await open(worker);
    const shown = root.querySelector<HTMLElement>('[data-disclosure-changed]')!;
    expect(shown.textContent).toContain(COPY.options.connection.disclosure[0]);
    expect(shown.textContent).toContain(COPY.panel.disclosureChanged.held);
    await click(shown.querySelector<HTMLButtonElement>('[data-action="acknowledge-disclosure"]')!);
    expect(worker.sentOfType('auth/acknowledgeDisclosure')).toHaveLength(1);
    await vi.waitFor(() => expect(root.querySelector('[data-disclosure-changed]')).toBeNull());
  });
});

describe('Preview and Edit on the résumé line (v1.4 F, PLAN decision 17)', () => {
  it('opens the full-window preview and TailorIT’s editor through the worker; says when there is nothing to open', async () => {
    const worker = withForm();
    const root = await open(worker);
    await click(root.querySelector<HTMLButtonElement>('[data-job-resume] button[data-job-action="preview"]')!);
    await click(root.querySelector<HTMLButtonElement>('[data-job-resume] button[data-job-action="edit"]')!);
    expect(worker.sentOfType('panel/openDocument')).toEqual([
      { v: 1, type: 'panel/openDocument', tabId: 5, kind: 'resume', how: 'preview', kinds: ['resume'] },
      { v: 1, type: 'panel/openDocument', tabId: 5, kind: 'resume', how: 'edit' }]);
    expect(root.querySelector('iframe, [data-resume-preview]')).toBeNull();
    worker.on('panel/openDocument', () => ({ ok: true, data: { opened: false } }));
    await click(root.querySelector<HTMLButtonElement>('[data-job-resume] button[data-job-action="edit"]')!);
    expect(root.querySelector('.tia-feedback')?.textContent).toBe(COPY.tailor.nothingToOpen);
    unmountAll();
    // A Word resume has Edit and no Preview; "Apply without resume" has neither.
    const word = await open(withForm(jobCard({ resume: { label: 'Word resume', fileKind: 'docx', reason: 'application' } })));
    expect(word.querySelector('[data-job-resume] button[data-job-action="preview"]')).toBeNull();
    expect(word.querySelector('[data-job-resume] button[data-job-action="edit"]')).not.toBeNull();
    unmountAll();
    const without = await open(withForm(jobCard({ withoutResume: true })));
    expect(without.querySelector('[data-job-resume] button[data-job-action="preview"], '
      + '[data-job-resume] button[data-job-action="edit"]')).toBeNull();
  });
});

describe('the audit of 2026-11-06 (M1, m7, m8)', () => {
  it('reads the card again when its port reconnects (the worker may have restarted), keeping the card on show', async () => {
    const worker = withForm();
    const root = await open(worker);
    expect(reads(worker, 'panel/job')).toBe(1);
    worker.on('panel/job', () => new Promise(() => undefined));
    await act(async () => worker.ports[0]!.disconnect());
    await settle();
    expect(worker.platform.connects).toBe(2);
    expect(reads(worker, 'panel/job')).toBe(2);
    expect(cardOf(root)?.dataset.jobState).toBe('found');
  });

  it("shows an Add's outcome and a custom answer only for the page they were made on", async () => {
    const worker = withForm(jobCard({ job: null, tracked: null, match: null }));
    const root = await open(worker);
    await click(button(root, COPY.mainView.addJob));
    expect(cardOf(root)?.textContent).toContain(COPY.job.addOutcomes.added);
    await click(root.querySelector<HTMLElement>('[data-ask] button[data-ask-action="open"]'));
    await typeInto(root.querySelector<HTMLTextAreaElement>('[data-ask] textarea')!, 'Why Northwind?');
    await click(button(root, COPY.ask.submit));
    expect(root.querySelector('[data-ask-answer]')).not.toBeNull();
    // The tab moves on to another posting: neither belongs to it.
    await act(async () => worker.push({ v: 1, type: 'panel/update', tabId: 5, reports: [],
      page: formPage({ letter: true, formKey: '0:doc-2' }) }));
    await settle();
    expect(cardOf(root)?.textContent).not.toContain(COPY.job.addOutcomes.added);
    expect(root.querySelector('[data-ask-answer]')).toBeNull();
  });

  it("asks for the cover letter again when the card's job changes with the same resume", async () => {
    const worker = withForm();
    await open(worker);
    expect(worker.sentOfType('panel/letter')).toHaveLength(1);
    // The person chose another job for the page ("Autofill for another job"): the card's lookup names it.
    worker.script.cards.set(5, jobCard({ job: { ...JOB, title: 'Backend Engineer, Payments' }, chosen: true }));
    await act(async () => worker.push({ v: 1, type: 'panel/update', tabId: 5, reports: [frameReport(0)],
      page: formPage({ letter: true }) }));
    await settle();
    expect(worker.sentOfType('panel/letter')).toHaveLength(2);
  });
});

// ── v3.0 X1-EXT (autofill API 9) ──
describe('v3.0 X1-EXT: the card’s lines about a closed posting and a held job', () => {
  const words = API9_COPY.card;
  const closedLine = (root: ParentNode) => root.querySelector<HTMLElement>('[data-job-closed]');
  const reportButton = (root: ParentNode) => root.querySelector<HTMLButtonElement>('[data-job-action="report-closed"]');

  it('says "This posting looks closed. Reported to TailorIT." once it went by itself, with no button', async () => {
    const card = cardOf(await drawCard(jobCard({ closedSeen: true, reported: 'auto' })))!;
    expect(closedLine(card)?.textContent).toBe(`${words.looksClosed} ${words.reportedAuto}`);
    expect(closedLine(card)?.dataset.jobClosed).toBe('reported');
    expect(reportButton(card)).toBeNull();
  });

  // 2026-12-06 (the owner: "Remove `Not This Job?` and `Report as Closed`. If the job on link is expired, extension will
  // report it automatically"): with the setting off, the card says what it saw and offers nothing to press.
  it('says "This posting looks closed." alone when it did not go by itself, with no button', async () => {
    const card = cardOf(await drawCard(jobCard({ closedSeen: true, reportable: true })))!;
    expect(closedLine(card)?.dataset.jobClosed).toBe('seen');
    expect(closedLine(card)?.textContent).toBe(words.looksClosed);
    expect(reportButton(card)).toBeNull();
    expect(card.querySelector('button')).toBeNull();
  });

  it('says "You reported this posting as closed." for the person’s own report, with no button', async () => {
    const card = cardOf(await drawCard(jobCard({ closedSeen: true, reported: 'person' })))!;
    expect(closedLine(card)?.textContent).toBe(words.reportedYours);
    expect(reportButton(card)).toBeNull();
  });

  it('offers neither Report as closed nor "Not this job?" under any card (2026-12-06)', async () => {
    for (const card of [jobCard({ reportable: true }), jobCard(), jobCard({ reportable: true, chosen: true }),
      jobCard({ reportable: true, job: { ...JOB, closed: true } })]) {
      const drawn = cardOf(await drawCard(card))!;
      expect(closedLine(drawn)).toBeNull();
      expect(reportButton(drawn)).toBeNull();
      expect(drawn.querySelector('[data-job-action="another"], [data-another-job], .tia-job__foot')).toBeNull();
      expect(drawn.textContent).not.toMatch(/Not this job|Report as closed/i);
    }
  });

  it('says a held job is the person’s alone until approved', async () => {
    const card = cardOf(await drawCard(jobCard({ held: true })))!;
    expect(card.querySelector('[data-job-held]')?.textContent).toBe(words.held);
    expect(cardOf(await drawCard(jobCard()))!.querySelector('[data-job-held]')).toBeNull();
  });

  it('in the panel: a closed posting offers nothing to press, and the panel never asks to report it or to search jobs',
    async () => {
      const worker = withForm(jobCard({ closedSeen: true, reportable: true }));
      const root = await open(worker);
      expect(closedLine(root)?.textContent).toBe(words.looksClosed);
      expect(reportButton(root)).toBeNull();
      expect(root.querySelector('[data-job-action="another"]')).toBeNull();
      expect(worker.sentOfType('panel/reportClosed')).toEqual([]);
      expect(worker.sentOfType('panel/jobSearch')).toEqual([]);
    });

  it('in the panel: reads the card again when the worker says what a card says of a closed posting changed', async () => {
    const worker = withForm(jobCard());
    const root = await open(worker);
    expect(closedLine(root)).toBeNull();
    worker.script.cards.set(5, jobCard({ closedSeen: true, reported: 'auto' }));
    await act(async () => worker.push({ v: 1, type: 'panel/changed', what: 'job' }));
    await settle();
    expect(reads(worker, 'panel/job')).toBe(2);
    expect(closedLine(root)?.textContent).toBe(`${words.looksClosed} ${words.reportedAuto}`);
  });
});
// ── end v3.0 X1-EXT ──
