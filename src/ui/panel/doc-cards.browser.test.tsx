/*
 * 2026-12-06 (the owner's spec for the Autofill tab): the Resume and Cover Letter cards (DocumentCards.tsx) in the side
 * panel: the match under the resume, the tailoring and the match only for a job TailorIT has, the template list (its
 * choice sent with the next tailoring, closed by a click on its scrim or by Escape), Download over the preview port,
 * and "Add this job" on a page Autofill does not work on.
 */
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { JobCard as Card } from '../../messaging/schemas';
import { COPY } from '../../shared/copy';
import { adoptPageStyles } from '../page/styles';
import { click, createFakeWorker, formPage, jobCard, mount, SEEN_AT_ONCE, settle, templateLists, typeInto, unmountAll,
  type FakeWorker } from '../ui.testkit';
import { Panel } from './Panel';
import { matchingResumes, searchOrderOf } from './ResumeSearch';

const NOW = Date.UTC(2026, 9, 31, 12);
const WORDS = COPY.docCards;

function withForm(card: Card | null = jobCard()): FakeWorker {
  const worker = createFakeWorker();
  worker.script.pages.set(5, formPage({ letter: true }));
  worker.script.cards.set(5, card);
  return worker;
}

async function open(worker: FakeWorker): Promise<HTMLElement> {
  const root = await mount(<Panel platform={worker.platform} pinnedTabId={5} now={() => NOW} seenClock={SEEN_AT_ONCE} />);
  await settle();
  return root;
}

const resumeCardOf = (root: ParentNode) => root.querySelector<HTMLElement>('[data-doc-card="resume"]')!;
const letterCardOf = (root: ParentNode) => root.querySelector<HTMLElement>('[data-doc-card="coverLetter"]')!;

afterEach(() => {
  vi.restoreAllMocks();
  unmountAll();
});

describe('the Resume card (2026-12-06)', () => {
  it('shows the match beside its pill: its band and the keywords it matches', async () => {
    const good = resumeCardOf(await open(withForm()));
    const line = good.querySelector<HTMLElement>('[data-match-line="ok"]')!;
    expect(line.dataset.matchBand).toBe('good');
    expect(line.querySelector('[role="img"][data-job-match]')?.textContent).toBe('75%');
    expect(line.querySelector('.tia-matchline__band')?.textContent).toBe(WORDS.match.good);
    expect(line.querySelector('[data-match-keywords]')?.textContent).toBe(WORDS.keywords(9, 12, false));
    unmountAll();
    const low = resumeCardOf(await open(withForm(jobCard({ match: { state: 'ok', matchedCount: 3, total: 15,
      percentage: 20 } }))));
    expect(low.querySelector('.tia-matchline__band')?.textContent).toBe('Low Resume Match');
    expect(low.querySelector('[data-match-keywords]')?.textContent).toBe('Only matches 3 of 15 keywords');
  });

  it('shows neither the tailoring nor the match for a job TailorIT does not have; the resume and its icons stay', async () => {
    const root = await open(withForm(jobCard({ job: null, tracked: null })));
    const resume = resumeCardOf(root);
    expect(resume.querySelector('[data-resume-label]')?.textContent).toBe('Backend resume');
    expect(resume.querySelectorAll('.tia-docrow__tools button')).toHaveLength(3);
    expect(root.querySelector('[data-match-line], [data-tailor-action], [data-job-action="templates"], '
      + '[data-job-action="letter-templates"]')).toBeNull();
    // The Cover Letter card is there, without Generate Cover Letter.
    expect(letterCardOf(root).querySelector('.tia-doccard__lead')?.textContent).toBe(WORDS.letterLead);
  });

  it('lists the templates over the panel, sends the one chosen with the next tailoring, and closes on its scrim', async () => {
    const worker = withForm();
    worker.script.documents = templateLists({ resumeTemplateId: 'double-column' });
    const root = await open(worker);
    const opener = resumeCardOf(root).querySelector<HTMLButtonElement>('[data-job-action="templates"]')!;
    expect([opener.dataset.tip, opener.getAttribute('aria-haspopup'), opener.textContent])
      .toEqual([WORDS.templates, 'dialog', '']);
    // At the right of Tailor Resume, in its row.
    expect(opener.closest('.tia-tailor__row')?.querySelector('[data-tailor-action="resume"]')?.textContent)
      .toBe(COPY.tailor.start.resume);
    await click(opener);
    expect(worker.sentOfType('panel/documents')).toEqual([{ v: 1, type: 'panel/documents' }]);
    const dialog = root.querySelector<HTMLElement>('[data-modal="templates"]')!;
    expect(dialog.querySelector('h2')?.textContent).toBe(WORDS.templateDialog.title.resume);
    const choices = [...dialog.querySelectorAll<HTMLButtonElement>('[data-template-choice]')];
    expect(choices.map((each) => [each.dataset.templateChoice, each.getAttribute('aria-pressed')])).toEqual([
      ['', 'false'], ['one-column-slate', 'false'], ['double-column', 'true']]);
    expect(choices[2]!.textContent).toContain(WORDS.templateDialog.yourDefault);
    await click(choices[1]);
    expect(root.querySelector('[data-modal="templates"]')).toBeNull();
    expect(resumeCardOf(root).querySelector('[data-tailor-template]')?.textContent).toBe(WORDS.template('Slate'));
    await click(resumeCardOf(root).querySelector('[data-tailor-action="resume"]'));
    expect(worker.sentOfType('panel/tailor').filter((message) => 'start' in message)).toEqual([
      { v: 1, type: 'panel/tailor', tabId: 5, start: 'resume', template: 'one-column-slate' }]);
    // Opened again: the choice is marked; a click on the scrim closes it, and Escape does too.
    await click(resumeCardOf(root).querySelector('[data-job-action="templates"]'));
    expect(root.querySelector('[data-template-choice="one-column-slate"]')?.getAttribute('aria-pressed')).toBe('true');
    await click(root.querySelector('[data-modal="templates"] [data-modal-scrim]'));
    expect(root.querySelector('[data-modal="templates"]')).toBeNull();
    await click(letterCardOf(root).querySelector('[data-job-action="letter-templates"]'));
    const letters = root.querySelector<HTMLElement>('[data-modal="templates"]')!;
    expect(letters.dataset.templateKind).toBe('coverLetter');
    expect([...letters.querySelectorAll<HTMLElement>('[data-template-choice]')].map((each) => each.dataset.templateChoice))
      .toEqual(['', '9b2e4f61-7c3a-4d8e-b1f0-5a6c2d9e8f47', '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d']);
    await act(async () => letters.querySelector<HTMLElement>('[data-dialog-box]')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    expect(root.querySelector('[data-modal="templates"]')).toBeNull();
  });

  it('sends no template with a tailoring until one is chosen (the profile\'s own)', async () => {
    const worker = withForm();
    const root = await open(worker);
    await click(resumeCardOf(root).querySelector('[data-tailor-action="resume"]'));
    expect(worker.sentOfType('panel/tailor').filter((message) => 'start' in message)).toEqual([
      { v: 1, type: 'panel/tailor', tabId: 5, start: 'resume' }]);
  });

  it('downloads the resume over the preview port in Chrome\'s side panel, a Word one too, and saves it here', async () => {
    const saved: Array<{ name: string; href: string }> = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      saved.push({ name: this.download, href: this.href });
    });
    const worker = withForm(jobCard({ resume: { label: 'Word resume', fileKind: 'docx', reason: 'application' } }));
    const root = await open(worker);
    // A Word resume: Edit and Download, no Preview.
    expect([...resumeCardOf(root).querySelectorAll<HTMLElement>('.tia-docrow__tools button')]
      .map((each) => each.dataset.jobAction)).toEqual(['edit', 'download']);
    await click(resumeCardOf(root).querySelector('[data-job-action="download"]'));
    expect(worker.posted.filter((message) => (message as { type?: unknown }).type === 'preview/request'))
      .toEqual([{ v: 1, type: 'preview/request', tabId: 5, download: true }]);
    const bytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const sha256 = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
    const port = worker.ports.at(-1)!;
    await act(async () => {
      port.post({ v: 1, type: 'resume/header', name: 'Word resume.docx',
        mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', size: bytes.byteLength, sha256,
        chunkCount: 1 });
      port.post({ v: 1, type: 'resume/chunk', index: 0, data: btoa(String.fromCharCode(...bytes)) });
      port.post({ v: 1, type: 'resume/end' });
    });
    await settle();
    expect(saved).toHaveLength(1);
    expect(saved[0]!.name).toBe('Word resume.docx');
    expect(saved[0]!.href.startsWith('blob:')).toBe(true);
    expect(worker.sentOfType('panel/openDocument')).toEqual([]);
  });

  it('says when there is no file to download', async () => {
    const worker = withForm();
    const root = await open(worker);
    await click(resumeCardOf(root).querySelector('[data-job-action="download"]'));
    await act(async () => worker.ports.at(-1)!.post({ v: 1, type: 'resume/error', reason: 'resume-unavailable' }));
    await settle();
    expect(root.querySelector('.tia-feedback')?.textContent).toBe(WORDS.downloadFailed.unavailable);
  });
});

describe("the Resume card's name and its search (2026-12-06)", () => {
  const SEARCH = WORDS.resumeSearch;
  const LONG = 'Seeq - Platform Software Engineer - Staff/Principal Engineer, Infrastructure and Developer Experience';
  const RESUMES = [
    { id: 'r-tailored', label: 'Senior / Staff Platform Software Engineer', fileKind: 'pdf', kind: 'built', current: false,
      madeBy: 'tailor', createdAt: '2026-12-05T10:00:00.000Z' },
    { id: 'r-backend', label: 'Senior Backend Software Engineer', fileKind: 'pdf', kind: 'built', current: false,
      madeBy: 'editor' },
    { id: 'r-default', label: 'Andrew_Moreland_resume', fileKind: 'pdf', kind: 'uploaded', current: true, madeBy: 'upload',
      isDefault: true },
    { id: 'r-long', label: LONG, fileKind: 'docx', kind: 'uploaded', current: false, madeBy: 'upload' },
  ] as const;

  /** The panel in a 360 px column with the pages' own stylesheet, as Chrome's side panel draws it. */
  async function narrow(card: Card | null = jobCard()): Promise<{ root: HTMLElement; worker: FakeWorker }> {
    adoptPageStyles(document);
    document.body.style.width = '360px';
    const worker = withForm(card);
    worker.script.resumes = RESUMES.map((each) => ({ ...each }));
    return { root: await open(worker), worker };
  }

  afterEach(() => {
    document.body.style.width = '';
  });

  const searchOf = (root: ParentNode) => root.querySelector<HTMLInputElement>('[data-doc-card="resume"] input[data-resume-search]');
  const optionsOf = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>('[data-doc-card="resume"] [role="option"]')];
  const key = (target: Element, name: string) => act(async () => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
  });

  it('ends a long name in "…" and keeps Preview, Edit and Download in the row', async () => {
    const answered = jobCard();
    if (answered?.state !== 'answered' || answered.resume === null) throw new Error('the card has no resume');
    const { root } = await narrow({ ...answered, resume: { ...answered.resume, label: LONG } });
    const row = resumeCardOf(root).querySelector<HTMLElement>('.tia-docrow')!;
    const label = row.querySelector<HTMLElement>('[data-resume-label]')!;
    expect(label.textContent).toBe(LONG);
    expect(row.querySelector('[data-job-action="change"]')?.getAttribute('title')).toBe(LONG);
    expect(getComputedStyle(label).textOverflow).toBe('ellipsis');
    expect(label.scrollWidth).toBeGreaterThan(label.clientWidth);
    const card = resumeCardOf(root).getBoundingClientRect();
    expect(card.right).toBeLessThanOrEqual(360);
    const inRow = row.getBoundingClientRect();
    const tools = [...row.querySelectorAll<HTMLElement>('.tia-docrow__tools button')];
    expect(tools.map((each) => each.dataset.jobAction)).toEqual(['preview', 'edit', 'download']);
    for (const tool of tools) expect(tool.getBoundingClientRect().right).toBeLessThanOrEqual(inRow.right + 0.5);
  });

  it('opens a search box in the row from its arrow: the default first and marked, the attached one chosen', async () => {
    const { root, worker } = await narrow();
    await click(resumeCardOf(root).querySelector('button[data-job-action="change"]'));
    expect(worker.sentOfType('panel/resumes')).toHaveLength(1);
    const search = searchOf(root)!;
    expect([search.placeholder, search.getAttribute('role'), search.getAttribute('aria-expanded')])
      .toEqual([SEARCH.placeholder, 'combobox', 'true']);
    expect(search.ownerDocument.activeElement).toBe(search);
    // The icons stay at the box's right.
    expect(resumeCardOf(root).querySelector('.tia-docrow > .tia-docrow__tools')).not.toBeNull();
    const options = optionsOf(root);
    expect(options.map((each) => [each.textContent, each.getAttribute('aria-selected')])).toEqual([
      [`Andrew_Moreland_resume ${SEARCH.isDefault}`, 'true'],
      [LONG, 'false'],
      ['Senior Backend Software Engineer', 'false'],
      ['Senior / Staff Platform Software Engineer', 'false'],
    ]);
    expect(search.getAttribute('aria-activedescendant')).toBe(options[0]!.id);
    // A dropdown of a fixed size: as wide as the box, six resumes tall at most, one line each.
    const box = resumeCardOf(root).querySelector<HTMLElement>('.tia-combo__box')!.getBoundingClientRect();
    const pop = resumeCardOf(root).querySelector<HTMLElement>('[data-resume-pop]')!.getBoundingClientRect();
    expect([Math.round(pop.left), Math.round(pop.width)]).toEqual([Math.round(box.left), Math.round(box.width)]);
    const list = resumeCardOf(root).querySelector<HTMLElement>('[role="listbox"]')!;
    expect(getComputedStyle(list).maxHeight).toBe('216px');
    expect(options.map((each) => Math.round(each.getBoundingClientRect().height))).toEqual([36, 36, 36, 36]);
    const long = options[1]!.querySelector<HTMLElement>('.tia-combo__label')!;
    expect(long.scrollWidth).toBeGreaterThan(long.clientWidth);
    expect(options[1]!.title).toBe(LONG);
  });

  it('keeps the resumes whose name holds every word typed, and chooses with the keys', async () => {
    const { root, worker } = await narrow();
    await click(resumeCardOf(root).querySelector('button[data-job-action="change"]'));
    const search = searchOf(root)!;
    await typeInto(search, 'staff ENGINEER');
    expect(optionsOf(root).map((each) => each.textContent)).toEqual([LONG, 'Senior / Staff Platform Software Engineer']);
    await key(search, 'ArrowDown');
    await key(search, 'Enter');
    await settle();
    expect(worker.sentOfType('panel/setResume')).toEqual([{ v: 1, type: 'panel/setResume', tabId: 5,
      resumeId: 'r-tailored' }]);
    expect(searchOf(root)).toBeNull();
    const name = resumeCardOf(root).querySelector('button[data-job-action="change"]');
    expect(name?.ownerDocument.activeElement).toBe(name);
  });

  it('says when nothing matches, and closes on Escape, its arrow, or a press outside', async () => {
    const { root, worker } = await narrow();
    const opener = () => resumeCardOf(root).querySelector<HTMLButtonElement>('button[data-job-action="change"]')!;
    await click(opener());
    await typeInto(searchOf(root)!, 'zzz');
    expect(optionsOf(root)).toEqual([]);
    expect(resumeCardOf(root).querySelector('.tia-combo__note')?.textContent).toBe(SEARCH.noMatch('zzz'));
    await key(searchOf(root)!, 'Escape');
    expect(searchOf(root)).toBeNull();
    expect(opener().ownerDocument.activeElement).toBe(opener());
    await click(opener());
    const arrow = resumeCardOf(root).querySelector<HTMLButtonElement>('.tia-combo__arrow')!;
    expect(arrow.getAttribute('aria-label')).toBe(SEARCH.close);
    await click(arrow);
    expect(searchOf(root)).toBeNull();
    await click(opener());
    await act(async () => {
      root.querySelector('[data-doc-card="coverLetter"]')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    });
    expect(searchOf(root)).toBeNull();
    expect(worker.sentOfType('panel/setResume')).toEqual([]);
  });

  // 2026-12-06 (the owner: "I've changed the resume, and then Job Summary, Resume & Cover Letter disappeared
  // unexpectedly"): the card read again after Change may come back with none (held back, the frame gone quiet, the
  // lookup failed); the page has not changed, so the job, the Resume and the Cover Letter cards stay, naming the resume
  // chosen, its match unknown until a card is read again.
  it.each([
    ['no card', () => ({ ok: true, data: { tabId: 5, card: null } })],
    ['a held-back read', () => ({ ok: true, data: { tabId: 5, card: null, retryMs: 60_000 } })],
    ['TailorIT could not say', () => ({ ok: true, data: { tabId: 5, card: { state: 'unavailable' } } })],
    ['a refusal', () => ({ ok: false, error: 'unavailable' })],
  ])('keeps the job and both cards when the read after Change answers %s, naming the resume chosen', async (_, reply) => {
    const { root, worker } = await narrow();
    expect(root.querySelector('[data-job-card]')?.getAttribute('data-job-state')).toBe('found');
    worker.on('panel/job', reply);
    await click(resumeCardOf(root).querySelector('button[data-job-action="change"]'));
    await click(optionsOf(root).find((each) => each.textContent === 'Senior Backend Software Engineer')!);
    await settle();
    expect(worker.sentOfType('panel/setResume').at(-1)).toMatchObject({ resumeId: 'r-backend' });
    expect(worker.sentOfType('panel/job').length).toBeGreaterThanOrEqual(2);
    expect(root.querySelector('[data-job-card]')?.getAttribute('data-job-state')).toBe('found');
    expect(root.querySelector('.tia-job__title')?.textContent).toBe('Senior Backend Engineer');
    expect(resumeCardOf(root).querySelector('[data-resume-label]')?.textContent).toBe('Senior Backend Software Engineer');
    expect(resumeCardOf(root).querySelector('[data-match-line]')).toBeNull();
    expect(letterCardOf(root)).not.toBeNull();
    // The next card read replaces it, as ever.
    worker.on('panel/job', () => ({ ok: true, data: { tabId: 5, card: jobCard({ job: null, tracked: null }) } }));
    await click(resumeCardOf(root).querySelector('button[data-job-action="change"]'));
    await click(optionsOf(root).find((each) => each.textContent === LONG)!);
    await settle();
    expect(root.querySelector('[data-job-card]')?.getAttribute('data-job-state')).toBe('not-found');
  });

  it('keeps the card on "Apply without resume" when the read after it answers none', async () => {
    const { root, worker } = await narrow();
    worker.on('panel/job', () => ({ ok: true, data: { tabId: 5, card: null } }));
    await click(resumeCardOf(root).querySelector('button[data-job-action="change"]'));
    await click(resumeCardOf(root).querySelector('[data-resume-choice="without"]'));
    await settle();
    expect(worker.sentOfType('panel/withoutResume').at(-1)).toMatchObject({ without: true });
    expect(root.querySelector('[data-job-card]')?.getAttribute('data-job-state')).toBe('found');
    expect(resumeCardOf(root)).not.toBeNull();
  });

  it('orders and matches the list as a pure function', () => {
    const items = RESUMES.map((each) => ({ ...each }));
    expect(searchOrderOf(items).map((each) => each.id)).toEqual(['r-default', 'r-long', 'r-backend', 'r-tailored']);
    expect(matchingResumes(items, '  ').map((each) => each.id)).toHaveLength(4);
    expect(matchingResumes([{ ...items[1]!, label: 'Résumé Ingénieur' }], 'resume ingenieur')).toHaveLength(1);
  });
});

describe('"Add this job" on a page Autofill does not work on (2026-12-06)', () => {
  it('asks the worker to add what the page shows, and says what came of it', async () => {
    const worker = createFakeWorker();
    worker.script.pages.set(5, { support: 'none', platform: null, formKey: null });
    worker.on('panel/addFromPage', () => ({ ok: true, data: { outcome: 'added' } }));
    const root = await open(worker);
    const add = root.querySelector<HTMLButtonElement>('[data-unsupported] button[data-action="add-from-page"]')!;
    expect(add.textContent).toBe(COPY.panel.unsupported.addJob);
    await click(add);
    expect(worker.sentOfType('panel/addFromPage')).toEqual([{ v: 1, type: 'panel/addFromPage', tabId: 5 }]);
    expect(root.querySelector('[data-from-page-outcome]')?.textContent).toBe(COPY.job.addOutcomes.added);
    worker.on('panel/addFromPage', () => ({ ok: true, data: { outcome: 'unreadable' } }));
    await click(add);
    expect(root.querySelector('[data-from-page-outcome]')?.textContent).toBe(COPY.job.addOutcomes.unreadable);
    // No job card, Autofill or cards on such a page.
    expect(root.querySelector('[data-job-card], .tia-cta, [data-doc-card]')).toBeNull();
  });
});
