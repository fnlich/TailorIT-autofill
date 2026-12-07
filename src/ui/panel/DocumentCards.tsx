/*
 * 2026-12-06 (the owner's spec for the Autofill tab, and Jobright's images 1 and 2, read for their layout alone and
 * drawn in TailorIT's teal): the Resume and Cover Letter cards under Autofill and Ask Custom Question.
 *
 * - Each is a white card whose head ("Resume", "Cover Letter") folds it. The Cover Letter card says "No Field Found" on
 *   its head where the form asks for no letter, and starts folded there.
 * - Resume: the resume a fill attaches, its name a button that opens the search in its row (ResumeSearch, 2026-12-06:
 *   the account's resumes and "Apply without resume"; a long name ends in "…", the owner: "If length of name is big,
 *   it is over"), and at its right Preview (a PDF's), Edit and Download as icons alone, each
 *   named by its tooltip and, to a screen reader, by what it acts on (the owner: "Preview, Edit, Download should be
 *   shown as only image (not text). text will be shown as tooltip"); for a job TailorIT has, the match ("26%", "Low
 *   Resume Match", "Only matches 3 of 15 keywords") and Tailor Resume, with the template list's button at its right.
 * - Cover Letter: "Boost your application with a tailored cover letter", the letter for this job ("No cover letter
 *   uploaded", yours, or written by TailorIT) with its icons, "Upload your own cover letter" (TailorIT's Documents, its
 *   Cover Letters tab, in a new tab), and, for a job TailorIT has, Generate Cover Letter with its template list.
 * - A job TailorIT does not have (the card's `job` null) shows neither tailoring nor the match (the owner: "If the job
 *   is not registered on server, there is no `Tailor Resume`, or `Generate Coverletter` button. and resume score too").
 * - TemplateDialog, the template list (the owner: "there will be templates at right of `Tailor Resume` or `Generate
 *   Coverletter` button. if it is clicked, the list of template will be shown as dialog"): TailorIT's templates
 *   (panel/documents' lists), the one the next tailoring writes on marked (the profile's own until the person picks
 *   another here: kept by the panel for its tabs, never saved to the profile), over the panel with a scrim. A click on
 *   the scrim (the owner: "all Dialog … will be removed if the other area except dialog is clicked"), Escape or ×
 *   closes it; the focus starts on × and goes back where it was.
 *
 * Presentational: what to show comes in, and every action goes out as a callback. States only: no id, and no word of a
 * document. The resume's title is the person's own, shown on purpose, as the resume the fill attaches.
 */
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import type { Answer } from '../../messaging/envelope';
import type { DocumentsAnswer, TailorKind, TailorView } from '../../messaging/page-schemas';
import type { JobCard, LetterOutcome } from '../../messaging/schemas';
import type { IconName } from '../../shared/icons';
import { COPY } from '../../shared/copy';
import { Icon } from '../brand/Icon';
import { matchBandOf, MatchRing, type ResumeLineActions } from './JobCard';
import { ModalLayer } from './ModalLayer';
import { ResumeSearch, type SearchClose } from './ResumeSearch';
import type { SeenClock } from './seen';
import { TailorRow } from './tailor';
import { TemplateThumb, type TemplatePictures } from './TemplateThumb';
import { adoptPanelV5Styles } from './v5-styles';

const WORDS = COPY.docCards;

/** What a document's icon does: Preview, Edit (TailorIT's editor) or Download. */
export type DocumentHow = 'preview' | 'edit' | 'download';

/** A template picked from the list for the next tailoring: its id (null: the resume's own template, or a letter with
 *  none) and its name. Absent: the profile's own. */
export interface ChosenTemplate {
  id: string | null;
  name: string;
}

/** TailorIT's Documents page at its Cover Letters tab, where the person uploads a letter of their own. */
export const LETTERS_URL = `${__TAILORIT_ORIGIN__}/documents?tab=cover-letters`;

type Answered = Extract<JobCard, { state: 'answered' }>;

/** An icon button: the icon alone, its word the tooltip (`tip`), its name for a screen reader `label`. */
function IconAction({ icon, tip, label, action, onClick, popup = false }: { icon: IconName; tip: string; label: string;
  action: string; onClick(): void; popup?: boolean }) {
  return (
    <button type="button" className="tia-iconaction" aria-label={label} data-tip={tip} data-job-action={action}
      aria-haspopup={popup ? 'dialog' : undefined} onClick={onClick}>
      <Icon name={icon} size={16} />
    </button>
  );
}

/** Preview (a PDF's), Edit and Download of a document a fill attaches, as icons (module header). */
function DocumentTools({ kind, preview, download, onOpen }: { kind: TailorKind; preview: boolean; download: boolean;
  onOpen(kind: TailorKind, how: DocumentHow): void }) {
  const what = COPY.tailor.kinds[kind];
  const action = (how: DocumentHow) => (kind === 'resume' ? how : `letter-${how}`);
  return (
    <span className="tia-docrow__tools">
      {preview && (
        <IconAction icon="eye" tip={WORDS.preview} label={WORDS.previewLabel(what)} action={action('preview')}
          onClick={() => onOpen(kind, 'preview')} />
      )}
      <IconAction icon="pencil" tip={WORDS.edit} label={WORDS.editLabel(what)} action={action('edit')}
        onClick={() => onOpen(kind, 'edit')} />
      {download && (
        <IconAction icon="download" tip={WORDS.download} label={WORDS.downloadLabel(what)} action={action('download')}
          onClick={() => onOpen(kind, 'download')} />
      )}
    </span>
  );
}

/** A card's head: its title (and `aside`, the Cover Letter card's "No Field Found"), folding the card. */
function CardHead({ id, title, open, controls, aside, onToggle }: { id: string; title: string; open: boolean;
  controls: string; aside?: string | null; onToggle(): void }) {
  return (
    <h3 className="tia-doccard__heading" id={id}>
      <button type="button" className="tia-doccard__head" aria-expanded={open} aria-controls={open ? controls : undefined}
        data-doc-toggle="" onClick={onToggle}>
        <span className="tia-doccard__title">{title}</span>
        {aside !== undefined && aside !== null && <span className="tia-doccard__aside" data-doc-aside="">{aside}</span>}
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={16} className="tia-icon tia-doccard__chev" />
      </button>
    </h3>
  );
}

/** The tailoring's row with the template list's button at its right (module header). */
function TailorBar({ kind, tabId, view, clock, template, onStart, onTemplates }: { kind: TailorKind; tabId: number;
  view: TailorView | null; clock: SeenClock; template: ChosenTemplate | undefined;
  onStart(kind: TailorKind, template?: string | null): void; onTemplates(kind: TailorKind): void }) {
  return (
    <TailorRow kind={kind} tabId={tabId} view={view} clock={clock}
      onStart={(each) => (template === undefined ? onStart(each) : onStart(each, template.id))}
      template={template?.name}
      aside={(
        <IconAction icon="templates" tip={WORDS.templates} label={WORDS.templatesLabel(COPY.tailor.kinds[kind])}
          action={kind === 'resume' ? 'templates' : 'letter-templates'} popup onClick={() => onTemplates(kind)} />
      )} />
  );
}

/** What the cards' tailoring needs from the panel. */
export interface CardTailoring {
  tabId: number;
  view: TailorView | null;
  clock: SeenClock;
  start(kind: TailorKind, template?: string | null): void;
  /** Opens the template list of `kind` (the panel draws it over itself: TemplateDialog). */
  onTemplates(kind: TailorKind): void;
  /** The template picked for each kind (absent: the profile's own). */
  templates: Partial<Record<TailorKind, ChosenTemplate>>;
}

/** The match under the resume ("26%", "Low Resume Match", "Only matches 3 of 15 keywords"), or TailorIT's word that it
 *  has none. */
function MatchLine({ match }: { match: NonNullable<Answered['match']> }) {
  if (match.state !== 'ok') {
    return (
      <p className="tia-matchline__note" data-match-line={match.state}>
        {match.state === 'no-keywords' ? COPY.job.noKeywords : COPY.job.unreadable}
      </p>
    );
  }
  const band = matchBandOf(match.percentage);
  return (
    <div className="tia-matchline" data-match-line="ok" data-match-band={band}>
      <MatchRing percentage={match.percentage} matched={match.matchedCount} total={match.total} />
      <span className="tia-matchline__text">
        <strong className="tia-matchline__band">{WORDS.match[band]}</strong>
        <span className="tia-matchline__keywords" data-match-keywords="">
          {WORDS.keywords(match.matchedCount, match.total, band === 'poor' || band === 'fair')}
        </span>
      </span>
    </div>
  );
}

/** The Resume card (module header). */
export function ResumeCard({ card, tailoring, onOpen, loadResumes, chooseResume, setWithout }: { card: Answered;
  tailoring: CardTailoring; onOpen(kind: TailorKind, how: DocumentHow): void } & ResumeLineActions) {
  const [open, setOpen] = useState(true);
  const [picking, setPicking] = useState(false);
  const headId = useId();
  const bodyId = useId();
  const nameRef = useRef<HTMLButtonElement>(null);
  // The focus goes back to the resume's name after a choice, the arrow or Escape; never after a press elsewhere.
  const refocus = useRef(false);
  const closePicker = useCallback((how: SearchClose) => {
    refocus.current = how !== 'outside';
    setPicking(false);
  }, []);
  useEffect(() => {
    if (picking || !refocus.current) return;
    refocus.current = false;
    nameRef.current?.focus();
  }, [picking]);
  const { resume } = card;
  const without = card.withoutResume === true;
  const registered = card.job !== null;
  const label = without ? WORDS.withoutResume : resume === null ? WORDS.noResume : resume.label;
  return (
    <section className="tia-doccard" data-doc-card="resume" data-job-resume=""
      data-without-resume={without ? '' : undefined} aria-labelledby={headId}>
      <CardHead id={headId} title={WORDS.resume} open={open} controls={bodyId} onToggle={() => setOpen((was) => !was)} />
      {open && (
        <div className="tia-doccard__body" id={bodyId}>
          <div className="tia-docrow" data-picking={picking ? '' : undefined}>
            {picking ? (
              <ResumeSearch card={card} loadResumes={loadResumes} chooseResume={chooseResume} onClose={closePicker}
                {...(setWithout === undefined ? {} : { setWithout })} />
            ) : (
              <button type="button" ref={nameRef} className="tia-docrow__name" aria-expanded="false" title={label}
                data-job-action="change" onClick={() => setPicking(true)}>
                <Icon name="doc" size={16} className="tia-icon tia-docrow__icon" />
                <span className="tia-docrow__label" data-resume-label="">{label}</span>
                <span className="tia-visually-hidden">{` ${COPY.docCards.resumeSearch.open}`}</span>
                <Icon name="chevron-down" size={16} className="tia-icon tia-docrow__chev" />
              </button>
            )}
            {!without && resume !== null && (
              <DocumentTools kind="resume" preview={resume.fileKind === 'pdf'} download={resume.fileKind !== 'doc'}
                onOpen={onOpen} />
            )}
          </div>
          {registered && card.match !== null && card.match !== undefined && <MatchLine match={card.match} />}
          {registered && (
            <TailorBar kind="resume" tabId={tailoring.tabId} view={tailoring.view} clock={tailoring.clock}
              template={tailoring.templates.resume} onStart={tailoring.start} onTemplates={tailoring.onTemplates} />
          )}
        </div>
      )}
    </section>
  );
}

/** The Cover Letter card (module header). `asked`: the form asks for a letter; `outcome` and `checking`: what TailorIT
 *  said of the person's letter for this job; `tailored`: this tab's tailoring wrote one. */
export function LetterCard({ registered, asked, outcome, checking, tailored, tailoring, onOpen }: { registered: boolean;
  asked: boolean; outcome: LetterOutcome | null; checking: boolean; tailored: boolean; tailoring: CardTailoring;
  onOpen(kind: TailorKind, how: DocumentHow): void }) {
  // Open where the form asks for a letter; folded under "No Field Found" otherwise, until the person opens it. A form
  // read as asking later opens it, unless the person folded it meanwhile.
  const [toggled, setToggled] = useState<boolean | null>(null);
  const open = toggled ?? asked;
  const headId = useId();
  const bodyId = useId();
  const has = tailored || outcome === 'yours' || outcome === 'written';
  const state = tailored || outcome === 'written' ? WORDS.letterStates.written : outcome === 'yours'
    ? WORDS.letterStates.yours : checking ? WORDS.letterStates.checking : WORDS.letterStates.none;
  return (
    <section className="tia-doccard" data-doc-card="coverLetter" data-job-letter="" data-letter-state={has ? 'ready' : 'none'}
      data-letter-field={asked ? 'asked' : 'none'} aria-labelledby={headId}>
      <CardHead id={headId} title={WORDS.coverLetter} open={open} controls={bodyId} aside={asked ? null : WORDS.noField}
        onToggle={() => setToggled(!open)} />
      {open && (
        <div className="tia-doccard__body" id={bodyId}>
          <p className="tia-doccard__lead">{WORDS.letterLead}</p>
          <div className="tia-docrow">
            <span className="tia-docrow__name tia-docrow__name--static">
              <Icon name="doc" size={16} className="tia-icon tia-docrow__icon" />
              <span className="tia-docrow__label" data-letter-label="">{state}</span>
            </span>
            {has && <DocumentTools kind="coverLetter" preview download onOpen={onOpen} />}
          </div>
          <a className="tia-doccard__link" href={LETTERS_URL} target="_blank" rel="noreferrer"
            data-tailorit-link="cover-letters">{WORDS.uploadLetter}</a>
          {registered && (
            <TailorBar kind="coverLetter" tabId={tailoring.tabId} view={tailoring.view} clock={tailoring.clock}
              template={tailoring.templates.coverLetter} onStart={tailoring.start} onTemplates={tailoring.onTemplates} />
          )}
        </div>
      )}
    </section>
  );
}

/** The list's state: reading it, why not, or TailorIT's lists. */
type ListState = { state: 'loading' } | { state: 'failed'; text: string }
  | { state: 'ready'; answer: Extract<DocumentsAnswer, { outcome: 'ready' }> };

/** The template list over the panel (module header). `load` reads TailorIT's lists (panel/documents); `chosen` is the
 *  template picked before (absent: the profile's own). A choice closes it. */
export function TemplateDialog({ kind, load, pictures, chosen, onChoose, onClose }: { kind: TailorKind;
  load(): Promise<Answer<DocumentsAnswer>>; pictures: TemplatePictures; chosen: ChosenTemplate | undefined;
  onChoose(chosen: ChosenTemplate): void; onClose(): void }) {
  const [list, setList] = useState<ListState>({ state: 'loading' });
  const titleId = useId();
  const box = useRef<HTMLDivElement | null>(null);
  const close = useRef<HTMLButtonElement>(null);
  const words = WORDS.templateDialog;
  const ref = useCallback((node: HTMLDivElement | null) => {
    box.current = node;
    if (node !== null) adoptPanelV5Styles(node);
  }, []);
  // Read once as it opens (the panel's loader); an answer after it closed changes nothing.
  const loader = useRef(load);
  useEffect(() => {
    let live = true;
    void loader.current().then((answer) => {
      if (!live) return;
      if (answer.ok && answer.data.outcome === 'ready') setList({ state: 'ready', answer: answer.data });
      else setList({ state: 'failed', text: answer.ok && answer.data.outcome !== 'ready'
        ? COPY.documents.refusals[answer.data.outcome] : COPY.documents.refusals.unavailable });
    });
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    const before = close.current?.ownerDocument.activeElement as HTMLElement | null | undefined;
    close.current?.focus({ preventScroll: true });
    return () => {
      if (before?.isConnected === true) before.focus({ preventScroll: true });
    };
  }, []);
  const keys = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== 'Tab' || box.current === null) return;
    const order = [...box.current.querySelectorAll<HTMLButtonElement>('button')].filter((each) => !each.disabled);
    if (order.length === 0) return;
    const at = order.indexOf(event.target as HTMLButtonElement);
    const next = event.shiftKey ? (at <= 0 ? order.length - 1 : at - 1) : (at === -1 || at === order.length - 1 ? 0 : at + 1);
    event.preventDefault();
    order[next]?.focus();
  };

  let items: Array<{ id: string | null; name: string; meta: string | null; system?: boolean }> = [];
  let current: string | null = null;
  if (list.state === 'ready') {
    const { answer } = list;
    const profile = kind === 'resume' ? answer.resumeTemplateId : answer.coverLetterTemplateId;
    current = chosen === undefined ? profile : chosen.id;
    const mark = (id: string | null, meta: string | null) => (id === profile ? words.yourDefault : meta);
    items = kind === 'resume'
      ? [{ id: null, name: words.own, meta: mark(null, null) },
        ...answer.resumeTemplates.map((each) => ({ id: each.id, name: each.name, meta: mark(each.id, null) }))]
      : [{ id: null, name: words.none, meta: mark(null, null) },
        ...answer.coverLetterTemplates.map((each) => ({ id: each.id, name: each.name, system: each.isSystem,
          meta: mark(each.id, each.isSystem ? words.system : words.yours) }))];
  }
  return (
    <ModalLayer label={titleId} onClose={onClose} data-modal="templates" data-template-kind={kind}>
      <div ref={ref} className="tia-modal__box tia-templates" data-dialog-box="" tabIndex={-1} onKeyDown={keys}>
        <div className="tia-templates__head">
          <h2 className="tia-templates__title" id={titleId}>{words.title[kind]}</h2>
          <button ref={close} type="button" className="tia-iconbutton" aria-label={words.close} data-template-action="close"
            onClick={onClose}>
            <Icon name="close" size={16} />
          </button>
        </div>
        {list.state === 'loading' && <p className="tia-templates__note" role="status">{words.loading}</p>}
        {list.state === 'failed' && <p className="tia-templates__note" role="status" data-templates-failed="">{list.text}</p>}
        {list.state === 'ready' && (
          <ul className="tia-templates__list" data-dialog-body="">
            {items.map((item) => (
              <li key={item.id ?? ''}>
                <button type="button" className="tia-templates__item" aria-pressed={item.id === current}
                  data-template-choice={item.id ?? ''} onClick={() => {
                    onChoose({ id: item.id, name: item.name });
                    onClose();
                  }}>
                  <TemplateThumb kind={kind} id={item.id} name={item.name} system={item.system} pictures={pictures} />
                  <span className="tia-templates__name">{item.name}</span>
                  {item.meta !== null && <span className="tia-templates__meta">{item.meta}</span>}
                  {item.id === current && (
                    <span className="tia-templates__tick" aria-hidden="true"><Icon name="tick" size={14} /></span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </ModalLayer>
  );
}
