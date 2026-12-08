/*
 * The practice page (tutorial.html; the owner, 2026-12-07, docs/SPEC-AMENDMENTS.md §32: "make the tutorial page so that
 * a new user can see and know how to work it"): a made-up job application on the left, the panel at the right edge as
 * a job page shows it, and a nine-step tour over both. The person opens the panel from the pill, presses Autofill,
 * watches the progress sheet tick each field, continues to page 2, reads the AI draft, and submits; the done view then
 * sets up their account with the panel's own set-up view.
 *
 * - Everything happens on the page: the fill, the cover letter, the draft, Edit With AI's rewrite, Ask Custom Question's
 *   answer and the Submit are written samples, and every control that would ask TailorIT or its AI shows a tip
 *   instead. The only messages it sends are use-practice-data.ts' reads, and Connect on the done view (the set-up
 *   view's own auth/startPairing).
 * - Connected, the practice fills with the person's own profile, which stays in this page's memory; otherwise with a
 *   sample. The form has no action and no names, and its every control has autocomplete off, so the browser keeps
 *   nothing either.
 * - The page's parts that are TailorIT's (the bar, the banner, the panel, the tour, the tips) carry `.tia-page`, whose
 *   tokens and Inter they need; the employer's column is a plain job site's look (styles.ts).
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import type { Answer } from '../../messaging/envelope';
import type { JobCard as JobCardData, PanelAskAnswer } from '../../messaging/page-schemas';
import type { PressAnswer } from '../../messaging/schemas';
import type { PagePlatform } from '../../platform/types';
import { PAGE_COPY } from '../../shared/copy';
import { historyGaps, profileGaps } from '../../shared/profile-gaps';
import { Icon } from '../brand/Icon';
import { LogoMark, Wordmark } from '../brand/Logo';
import { DisclosureText } from '../page/disclosure';
import { afterFrames } from '../page/frames';
import { TAILORIT_LINKS } from '../panel/links';
import type { ProfileCheck } from '../panel/profile-check';
import { BROWSER_SEEN_CLOCK, type SeenClock } from '../panel/seen';
import { SetupView } from '../panel/Setup';
import type { PressAction } from '../report/StepDock';
import { TUTORIAL_COPY, type PracticeKey, type TourStepNumber } from './copy';
import type { TutorialOnPage } from './on-page';
import { PracticePanel, type TipName } from './PracticePanel';
import {
  completeness, fieldsOf, PRACTICE_STEPS, resumeOf, SAMPLE_PROFILE, SAMPLE_RESUMES, valuesOf, type PracticeField,
} from './practice';
import { Tour, type TourState } from './Tour';
import { stepOf, TARGET_SELECTORS, TOUR_LENGTH, type TourTarget } from './tour-steps';
import { usePracticeData } from './use-practice-data';
import { usePracticeFill } from './use-practice-fill';

const POSTING = TUTORIAL_COPY.posting;

/** How long a tip stays, and how long after window.close() the page says it can be closed (it was not). */
export const TIP_MS = 6_000;
export const CLOSE_CHECK_MS = 300;

const DAY_MS = 86_400_000;

type Answered = Extract<JobCardData, { state: 'answered' }>;

export interface TutorialPageProps {
  platform: PagePlatform;
  onPage: TutorialOnPage;
  /** The clock every wait and every panel control's hold is timed on (tests pass their own). */
  clock?: SeenClock;
  /** The wall clock: the job card's posted date and the set-up view's pairing countdown. */
  now?: () => number;
  /** The person prefers reduced motion (the browser's setting by default). */
  reduced?: boolean;
}

/** A tip on show: its words and where it stands. */
interface Tip {
  name: TipName;
  left: number;
  top: number;
  place: 'below' | 'above';
}

/** Whether the browser asks for reduced motion. */
function prefersReducedMotion(): boolean {
  return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

async function clipboardCopy(text: string): Promise<boolean> {
  try {
    await globalThis.navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** The practice page (module header). */
export function TutorialPage({ platform, onPage, clock = BROWSER_SEEN_CLOCK, now = Date.now,
  reduced: reducedProp }: TutorialPageProps) {
  const root = useRef<HTMLDivElement>(null);
  const restartButton = useRef<HTMLButtonElement>(null);
  const formId = useId();
  const [reduced] = useState(() => reducedProp ?? prefersReducedMotion());
  const [postedAt] = useState(() => now() - 2 * DAY_MS);
  const data = usePracticeData(platform, root);
  const [panelOpen, setPanelOpen] = useState(false);
  const [tour, setTour] = useState<TourState | null>({ kind: 'welcome' });
  const [tip, setTip] = useState<Tip | null>(null);
  const [useMine, setUseMine] = useState<boolean | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [without, setWithout] = useState(false);
  const [formError, setFormError] = useState(false);
  const [closing, setClosing] = useState(false);
  const [closeNote, setCloseNote] = useState(false);

  // Whose details the practice fills with (module header).
  const mineChosen = useMine ?? data.connectedAtLoad === true;
  const read = data.read;
  const mine = mineChosen && read?.state === 'read' ? read : null;
  const profile = mine?.profile ?? SAMPLE_PROFILE;
  const accountEmail = mine === null ? null : data.status?.account?.email ?? null;
  const resumes = mine?.resumes ?? SAMPLE_RESUMES;
  const resume = without ? null : resumes.find((each) => each.label === chosen) ?? resumeOf(resumes);
  const card = useMemo<Answered>(() => ({
    state: 'answered',
    job: { title: POSTING.title, company: POSTING.company, location: POSTING.meta.split(' · ')[0]!, closed: false,
      postedAt, salary: '$62,000–$74,000', workArrangement: 'remote', industry: 'Design' },
    tracked: null,
    resume: resume === null ? null : { label: resume.label, fileKind: 'pdf', reason: chosen === null ? 'default' : 'chosen' },
    match: { state: 'ok', matchedCount: 9, total: 14, percentage: 64 },
    addable: false,
    ...(without ? { withoutResume: true as const } : {}),
  }), [postedAt, resume, chosen, without]);
  // What a fill writes, read as each page's scan ends; held while the person's own profile is still being read.
  const plan = useMemo(() => valuesOf(profile, accountEmail, resume), [profile, accountEmail, resume]);
  const practice = usePracticeFill(clock, reduced, plan, mineChosen && data.reading);
  const { state } = practice;

  // ── The tour's steps advance where their action happens ──
  const advanceFrom = useCallback((n: TourStepNumber) => {
    setTour((was) => (was?.kind === 'step' && was.n === n && n < TOUR_LENGTH
      ? { kind: 'step', n: (n + 1) as TourStepNumber } : was));
  }, []);

  const showTip = useCallback((name: TipName, anchor: Element | null) => {
    const doc = root.current?.ownerDocument;
    const view = doc?.defaultView;
    if (doc === undefined || view === null || view === undefined) return;
    const at = anchor ?? doc.activeElement;
    const rect = at !== null && at !== doc.body ? at.getBoundingClientRect() : null;
    const width = Math.min(280, view.innerWidth - 16);
    const left = rect === null ? (view.innerWidth - width) / 2
      : Math.max(8, Math.min(rect.left + rect.width / 2 - width / 2, view.innerWidth - width - 8));
    const below = rect === null ? 72 : rect.bottom + 10;
    const above = rect !== null && below > view.innerHeight - 96;
    setTip({ name, left, top: above ? rect.top - 10 : below, place: above ? 'above' : 'below' });
  }, []);

  const openPanel = useCallback(() => {
    setPanelOpen(true);
    advanceFrom(1);
  }, [advanceFrom]);

  const startFill = () => {
    setPanelOpen(true);
    if (practice.start()) advanceFrom(4);
  };

  const pressNext = (): boolean => {
    setFormError(false);
    if (!practice.turn()) return false;
    advanceFrom(6);
    return true;
  };

  const localPress: PressAction = async (_frameId, target, confirmed): Promise<PressAnswer> => {
    if (target === 'next') return pressNext() ? { outcome: 'pressed' } : { outcome: 'not-offered' };
    if (practice.left > 0 && !confirmed) return { outcome: 'required-empty', count: practice.left };
    practice.pressSubmit();
    return { outcome: 'pressed' };
  };

  const restart = (openTour: boolean) => {
    practice.reset();
    setPanelOpen(false);
    setChosen(null);
    setWithout(false);
    setTip(null);
    setFormError(false);
    setClosing(false);
    setCloseNote(false);
    root.current?.ownerDocument.defaultView?.scrollTo(0, 0);
    if (openTour) setTour({ kind: 'step', n: 1 });
  };

  const closeTour = useCallback(() => {
    setTour(null);
    restartButton.current?.focus();
  }, []);

  const onTourNext = () => {
    if (tour?.kind !== 'step') return;
    const { n } = tour;
    const step = stepOf(n);
    if (step.action === 'open') openPanel();
    else if (step.action === 'fill') startFill();
    else if (step.action === 'next') pressNext();
    else if (step.action === 'submit') {
      if (state.submitted) {
        closeTour();
        return;
      }
      void localPress(0, 'submit', true);
    }
    advanceFrom(n);
  };

  const findTarget = useCallback((target: TourTarget): HTMLElement | null => {
    if (target === 'pill') return onPage.pillElement();
    return root.current?.querySelector<HTMLElement>(TARGET_SELECTORS[target]) ?? null;
  }, [onPage]);

  const fieldId = (key: PracticeKey) => `${formId}-${key}`;
  const showField = (key: string) => {
    const doc = root.current?.ownerDocument;
    const control = doc?.getElementById(`${formId}-${key}`) ?? null;
    if (control === null) return;
    control.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
    control.focus({ preventScroll: true });
  };

  // ── The on-page controls ──
  useEffect(() => {
    if (panelOpen) onPage.hidePill();
    else onPage.showPill(openPanel);
  }, [panelOpen, onPage, openPanel]);

  const draftBox = useRef<HTMLTextAreaElement>(null);
  const editable = state.step === 2 && state.phase?.kind === 'rest' && !state.submitted;
  useEffect(() => {
    const box = draftBox.current;
    onPage.setEditTargets(editable && box !== null ? [{ key: 'whyFit', element: box }] : []);
  }, [editable, onPage]);

  const { input } = practice;
  useEffect(() => onPage.onEdit((event) => {
    if (event.kind === 'hide') {
      showTip('elsewhere', onPage.pillElement());
      return;
    }
    if (event.key !== 'whyFit') return;
    // Edit With AI's Generate: the second written sample, no AI asked.
    input('whyFit', TUTORIAL_COPY.practice.draftRewrite, 'practice');
    onPage.setEditText('whyFit', null);
    showTip('editWithAi', draftBox.current);
  }), [onPage, input, showTip]);

  // A tip goes after TIP_MS, or at a press anywhere but on it.
  const tipBox = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (tip === null) return undefined;
    const doc = root.current?.ownerDocument;
    const cancel = afterFrames(TIP_MS, () => setTip(null), clock.now, clock.frames);
    const onDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node) || tipBox.current?.contains(event.target) !== true) setTip(null);
    };
    doc?.addEventListener('pointerdown', onDown, true);
    return () => {
      cancel();
      doc?.removeEventListener('pointerdown', onDown, true);
    };
  }, [tip, clock]);

  useEffect(() => {
    if (!closing) return undefined;
    return afterFrames(CLOSE_CHECK_MS, () => setCloseNote(true), clock.now, clock.frames);
  }, [closing, clock]);

  // ── The banner ──
  const connected = data.status?.connection === 'connected';
  const banner = mine !== null ? 'mine' : mineChosen && read?.state === 'refused' ? 'refused'
    : mineChosen && data.reading ? 'mine' : 'sample';
  const tourPastStart = tour?.kind === 'step' && tour.n > 1;
  const offerMine = !mineChosen && read?.state === 'read' && (!tourPastStart || state.submitted);

  // ── The done view's set-up check, from the profile read (never the profile check) ──
  const check: ProfileCheck = !connected ? { state: 'idle' } : read === null ? { state: 'reading' }
    : read.state === 'refused' ? { state: 'unreadable' }
      : { state: 'read', gaps: profileGaps(read.profile, data.status?.account?.email ?? null),
        history: historyGaps(read.profile) };
  const percent = mine === null ? null : completeness(mine.profile, accountEmail, mine.resumes.length > 0);

  const done = (
    <section className="tia-tutorial__done" data-practice-done="" aria-labelledby={`${formId}-done`}>
      <div className="tia-tutorial__applied">
        <Icon name="tick" size={22} className="tia-icon tia-tutorial__applied-icon" />
        <h2 id={`${formId}-done`}>{PAGE_COPY.applied.title}</h2>
        <p>{TUTORIAL_COPY.done.practice}</p>
      </div>
      {percent !== null && (
        <div className="tia-tutorial__meter" data-profile-meter="">
          <p className="tia-tutorial__meter-label">{TUTORIAL_COPY.done.score(percent)}</p>
          <div className="tia-tutorial__meter-track" role="progressbar" aria-valuemin={0} aria-valuemax={100}
            aria-valuenow={percent} aria-label={TUTORIAL_COPY.done.score(percent)}>
            <span style={{ width: `${percent}%` }} />
          </div>
        </div>
      )}
      {data.status !== null && (
        <SetupView platform={platform} status={data.status} refresh={data.refresh} profile={check}
          withAccount={data.connectedAtLoad !== true} autofillUrl={TAILORIT_LINKS.autofillInfo}
          settingsUrl={platform.runtime.getURL('/options.html')} now={now} frames={clock.frames}
          onStart={() => {
            setClosing(true);
            root.current?.ownerDocument.defaultView?.close();
          }} />
      )}
      {closeNote && <p className="tia-feedback" role="status">{TUTORIAL_COPY.done.closeTab}</p>}
      <div className="tia-tutorial__pin" data-practice-pin="">
        <Icon name="info" size={18} className="tia-icon" />
        <div>
          <h3>{TUTORIAL_COPY.done.pinTitle}</h3>
          <p>{TUTORIAL_COPY.done.pin}</p>
        </div>
      </div>
      <ul className="tia-tutorial__notes">
        <li>{TUTORIAL_COPY.done.reload}</li>
        <li>{TUTORIAL_COPY.done.unsupported}</li>
        <li>{TUTORIAL_COPY.done.sites}</li>
      </ul>
      <details className="tia-tutorial__notice">
        <summary>{TUTORIAL_COPY.done.noticeTitle}</summary>
        <DisclosureText />
      </details>
      <button type="button" className="tia-button tia-tutorial__again" data-action="practice-again"
        onClick={() => restart(true)}>{TUTORIAL_COPY.done.again}</button>
    </section>
  );

  const ask = async (): Promise<Answer<PanelAskAnswer>> => ({ ok: true, data: { outcome: 'answered',
    text: TUTORIAL_COPY.practice.askAnswer, resumeLabel: resume?.label ?? SAMPLE_RESUMES[0]!.label, policy: false } });

  const step = state.step;
  const left = practice.left;
  return (
    <div className="tia-tutorial" ref={root} data-panel-open={panelOpen ? '' : undefined}>
      <header className="tia-page tia-tutorial__bar">
        <span className="tia-tutorial__brand"><LogoMark size={28} /><Wordmark /></span>
        <span className="tia-tutorial__badge">{TUTORIAL_COPY.tour.badge}</span>
        <button type="button" ref={restartButton} className="tia-button tia-button--quiet tia-tutorial__restart"
          data-action="restart-tour" onClick={() => restart(true)}>{TUTORIAL_COPY.tour.restart}</button>
      </header>
      <div className="tia-page tia-tutorial__banner">
        <p className="tia-strip" data-tone={banner === 'refused' ? 'warning' : 'neutral'} data-banner={banner}>
          <span>{TUTORIAL_COPY.banner[banner]}</span>
          {offerMine && (
            <>
              {' '}
              <button type="button" className="tia-button" data-action="practice-mine" aria-describedby={`${formId}-mine`}
                onClick={() => {
                  setUseMine(true);
                  // The practice starts again: so does an open tour, at step 1 (a later step's target is gone).
                  restart(tour?.kind === 'step');
                }}>{TUTORIAL_COPY.banner.useMine}</button>
              <span className="tia-visually-hidden" id={`${formId}-mine`}>{TUTORIAL_COPY.banner.useMineNote}</span>
            </>
          )}
        </p>
      </div>
      <div className="tia-tutorial__site">
        <article className="tia-tutorial__posting" aria-labelledby={`${formId}-title`}>
          <header className="tia-tutorial__employer">
            <span className="tia-tutorial__initials" aria-hidden="true">{POSTING.initials}</span>
            <div>
              <p className="tia-tutorial__company">{POSTING.company}</p>
              <h1 className="tia-tutorial__title" id={`${formId}-title`}>{POSTING.title}</h1>
              <p className="tia-tutorial__meta">{POSTING.meta}</p>
            </div>
          </header>
          {state.submitted ? (
            <div className="tia-tutorial__thanks" role="status" data-practice-thanks="">
              <h2>{POSTING.thanks}</h2>
              <p>{POSTING.thanksMore}</p>
            </div>
          ) : (
            <>
              {step === 1 && (
                <section className="tia-tutorial__about">
                  <h2>{POSTING.aboutHeading}</h2>
                  {POSTING.about.map((paragraph) => <p key={paragraph.slice(0, 24)}>{paragraph}</p>)}
                  <ul>{POSTING.bullets.map((bullet) => <li key={bullet.slice(0, 24)}>{bullet}</li>)}</ul>
                </section>
              )}
              <form className="tia-tutorial__form" noValidate autoComplete="off" data-practice-form=""
                aria-labelledby={`${formId}-form`} onSubmit={(event) => event.preventDefault()}>
                <div className="tia-tutorial__formhead">
                  <h2 id={`${formId}-form`}>{POSTING.formHeading}</h2>
                  <p className="tia-tutorial__progress">
                    {POSTING.step(step, PRACTICE_STEPS)}{' · '}{POSTING.stepTitles[step]}
                  </p>
                  <p className="tia-tutorial__legend">{POSTING.required}</p>
                </div>
                <div className="tia-tutorial__fields">
                  {fieldsOf(step).map((field) => (
                    <Field key={field.key} field={field} id={fieldId(field.key)} value={state.fields[field.key].value}
                      boxRef={field.key === 'whyFit' ? draftBox : undefined}
                      onChange={(value) => {
                        setFormError(false);
                        input(field.key, value);
                      }}
                      onAttach={(button) => {
                        input(field.key, POSTING.practiceFile);
                        showTip('attach', button);
                      }} />
                  ))}
                </div>
                {formError && <p className="tia-tutorial__error" role="alert">{POSTING.requiredError}</p>}
                <div className="tia-tutorial__formfoot">
                  {step === 1 ? (
                    <button type="button" className="tia-tutorial__sitebutton" data-site-action="next" onClick={() => {
                      if (left > 0) setFormError(true);
                      else pressNext();
                    }}>{POSTING.next}</button>
                  ) : (
                    <button type="button" className="tia-tutorial__sitebutton" data-site-action="submit" onClick={() => {
                      if (left > 0) setFormError(true);
                      else practice.pressSubmit();
                    }}>{POSTING.submit}</button>
                  )}
                </div>
              </form>
            </>
          )}
        </article>
      </div>
      {panelOpen && (
        <aside className="tia-tutorial__panel" aria-label={PAGE_COPY.sidebar.region}>
          <PracticePanel card={card} reports={practice.reports} submitted={state.submitted}
            letterWritten={state.fields.coverLetter.value !== '' && state.fields.coverLetter.by === 'practice'}
            clock={clock} now={now} onFill={startFill} onPress={localPress} onShowField={showField}
            onMinimise={() => setPanelOpen(false)} onTip={showTip} ask={ask} copyText={clipboardCopy}
            loadResumes={async () => resumes.map((each, index) => ({ id: `practice-${index}`, label: each.label,
              fileKind: 'pdf' as const, kind: 'uploaded' as const, current: each.label === resume?.label,
              ...(each.isDefault ? { isDefault: true as const } : {}) }))}
            chooseResume={(resumeId) => {
              setWithout(false);
              const index = resumeId === null ? -1 : Number(resumeId.replace('practice-', ''));
              setChosen(resumes[index]?.label ?? null);
            }}
            setWithout={setWithout}
            done={done} />
        </aside>
      )}
      <div className="tia-page tia-tutorial__tiplayer">
        <p ref={tipBox} className="tia-tutorial__tip" role="status" data-practice-tip={tip?.name}
          data-place={tip?.place} hidden={tip === null}
          style={tip === null ? undefined : { left: `${Math.round(tip.left)}px`, top: `${Math.round(tip.top)}px` }}>
          {tip === null ? '' : TUTORIAL_COPY.practice[tip.name]}
        </p>
      </div>
      {tour !== null && (
        <Tour tour={tour} findTarget={findTarget} onStart={() => setTour({ kind: 'step', n: 1 })}
          onExplore={() => setTour(null)} onNext={onTourNext} onClose={closeTour}
          onBack={() => setTour((was) => (was?.kind === 'step' && was.n > 1
            ? { kind: 'step', n: (was.n - 1) as TourStepNumber } : was))}
          // Watch It Fill and Read AI Drafts go on once the page they point at is filled (the draft typed in).
          nextHeld={tour.kind === 'step' && (tour.n === 5 || tour.n === 7)
            && (state.phase?.kind === 'scan' || state.phase?.kind === 'fill')}
          finished={state.submitted} clock={clock} reduced={reduced}
          watch={`${state.revision}|${panelOpen}|${step}`} />
      )}
    </div>
  );
}

/** One field of the employer's form: a text box, the open question's box, a select, or a file box (Attach puts the
 *  practice file in it; nothing is read). */
function Field({ field, id, value, boxRef, onChange, onAttach }: { field: PracticeField; id: string; value: string;
  boxRef?: RefObject<HTMLTextAreaElement | null> | undefined; onChange(value: string): void;
  onAttach(button: HTMLButtonElement): void }) {
  const label = POSTING.labels[field.key];
  const labelId = `${id}-label`;
  const name: ReactNode = (
    <>
      {label}
      {field.required && <span className="tia-tutorial__star" aria-hidden="true"> *</span>}
    </>
  );
  if (field.kind === 'file') {
    return (
      <div className="tia-tutorial__field" data-field={field.key}>
        <span className="tia-tutorial__label" id={labelId}>{name}</span>
        <div className="tia-tutorial__file" role="group" aria-labelledby={labelId} data-attached={value === '' ? undefined : ''}>
          <span className="tia-tutorial__chip">{value === '' ? POSTING.noFile : POSTING.attached(value)}</span>
          {value === '' ? (
            <button type="button" id={id} className="tia-tutorial__attach" aria-describedby={labelId}
              data-site-action="attach" onClick={(event) => onAttach(event.currentTarget)}>{POSTING.attach}</button>
          ) : (
            <button type="button" id={id} className="tia-tutorial__attach" aria-describedby={labelId}
              data-site-action="remove" onClick={() => onChange('')}>{POSTING.remove}</button>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="tia-tutorial__field" data-field={field.key}
      data-tour-target={field.key === 'whyFit' ? 'whyFit' : undefined}>
      <label className="tia-tutorial__label" htmlFor={id}>{name}</label>
      {field.kind === 'textarea' ? (
        <textarea id={id} ref={boxRef} rows={6} autoComplete="off" aria-required={field.required} value={value}
          onChange={(event) => onChange(event.target.value)} />
      ) : field.kind === 'select' ? (
        <select id={id} autoComplete="off" aria-required={field.required} value={value}
          onChange={(event) => onChange(event.target.value)}>
          <option value="">{POSTING.choose}</option>
          {(field.key === 'gender' ? POSTING.options.gender : POSTING.options.veteran).map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </select>
      ) : (
        <input id={id} type={field.key === 'email' ? 'email' : field.key === 'phone' ? 'tel' : 'text'} autoComplete="off"
          aria-required={field.required} value={value} onChange={(event) => onChange(event.target.value)} />
      )}
    </div>
  );
}
