/*
 * The practice page's panel (2026-12-07, docs/SPEC-AMENDMENTS.md §32): the panel's main view, drawn from its very
 * components (the job card, Autofill, Ask Custom Question, the Resume and Cover Letter cards, the progress sheet and the
 * step dock) in the DOM Panel.tsx gives them, so the panel's own stylesheet lays it out as on a job page. Its data is the
 * page's: a made-up job card, the practice fill's reports, and local stand-ins for every action.
 *
 * None of the panel's data hooks is mounted (no job, tailoring, letter or template read): every button that would ask
 * TailorIT or its AI shows a tip saying what it does on a real job page instead (`onTip`), and a link of a card to
 * TailorIT does the same. After the practice's Submit the stage shows the page's done view (`done`) in the cards' place,
 * the dock still saying "Submitted!".
 */
import { useCallback, useId, useRef, type ReactNode } from 'react';
import type { Answer } from '../../messaging/envelope';
import type { JobCard as JobCardData, PanelAskAnswer } from '../../messaging/page-schemas';
import { COPY } from '../../shared/copy';
import type { FrameReport } from '../../shared/report';
import { Brand } from '../brand/Logo';
import { Icon } from '../brand/Icon';
import { AskQuestion } from '../panel/Ask';
import { LetterCard, ResumeCard, type CardTailoring } from '../panel/DocumentCards';
import { JobCard, type ResumeLineActions } from '../panel/JobCard';
import { MainButton } from '../panel/MainButton';
import type { SeenClock } from '../panel/seen';
import { ProgressSheet, useSheetTop } from '../panel/Sheet';
import { TabBar, tabIds } from '../panel/TabBar';
import { adoptPanelV5Styles } from '../panel/v5-styles';
import { isWorking } from '../report/model';
import { Report, type PreviewKind } from '../report/Report';
import { StepDock, type PressAction } from '../report/StepDock';
import { TUTORIAL_COPY } from './copy';

/** The tips the practice shows in place of what it never does (TUTORIAL_COPY.practice). */
export type TipName = 'tailor' | 'letter' | 'editWithAi' | 'settings' | 'queue' | 'elsewhere' | 'attach';

/** The tab the practice panel stands for (any number: nothing is sent for it). */
export const PRACTICE_TAB_ID = 1;

type Answered = Extract<JobCardData, { state: 'answered' }>;

export type PracticePanelProps = {
  card: Answered;
  reports: readonly FrameReport[];
  submitted: boolean;
  /** The cover letter the practice fill wrote ("Written by TailorIT for this job"). */
  letterWritten: boolean;
  clock: SeenClock;
  /** The wall clock (the job card's posted date). */
  now(): number;
  onFill(): void;
  onPress: PressAction;
  /** A row of the progress sheet chosen: its field on the page. */
  onShowField(key: string): void;
  onMinimise(): void;
  /** Shows a tip by `anchor` (null: by the control the focus is on). */
  onTip(name: TipName, anchor: Element | null): void;
  /** Ask Custom Question's answer, written on the page. */
  ask(): Promise<Answer<PanelAskAnswer>>;
  copyText(text: string): Promise<boolean>;
  /** The done view, in the cards' place after the practice's Submit. */
  done: ReactNode;
} & ResumeLineActions;

/** The practice panel (module header). */
export function PracticePanel({ card, reports, submitted, letterWritten, clock, now, onFill, onPress, onShowField,
  onMinimise, onTip, ask, copyText, loadResumes, chooseResume, setWithout, done }: PracticePanelProps) {
  const tabsId = useId();
  const dashboardId = useId();
  const stage = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const anchor = useRef<HTMLDivElement>(null);
  const sheetShown = reports.length > 0 && !submitted;
  const sheetTop = useSheetTop(stage, anchor, scroller, sheetShown);
  const working = reports.some(isWorking);
  const mainRef = useCallback((node: HTMLElement | null) => {
    if (node !== null) adoptPanelV5Styles(node);
  }, []);
  const tailoring: CardTailoring = {
    tabId: PRACTICE_TAB_ID, view: null, clock, templates: {},
    start: (kind) => onTip(kind === 'resume' ? 'tailor' : 'letter', null),
    onTemplates: () => onTip('elsewhere', null),
  };
  const openDocument = () => onTip('elsewhere', null);
  return (
    <main className="tia-page tia-panel" ref={mainRef} data-view="main" data-panel-tab="autofill" data-practice-panel=""
      onClickCapture={(event) => {
        // A card's link to TailorIT (Upload your own cover letter, Make a copy) opens nothing from the practice.
        const link = event.target instanceof Element ? event.target.closest('.tia-doccard a, .tia-tailor a') : null;
        if (link === null) return;
        event.preventDefault();
        onTip('elsewhere', link);
      }}>
      <header className="tia-panel__head">
        <h1 className="tia-brand"><Brand markSize={28} large /></h1>
        <span className="tia-panel__tools">
          <button type="button" className="tia-iconbutton" aria-label={COPY.mainView.settings} title={COPY.mainView.settings}
            data-tour-target="gear" data-panel-settings="" onClick={(event) => onTip('settings', event.currentTarget)}>
            <Icon name="gear" size={18} />
          </button>
          <button type="button" className="tia-iconbutton" aria-label={COPY.sidebar.minimise} title={COPY.sidebar.minimise}
            data-panel-minimise="" onClick={onMinimise}>
            <Icon name="minimise" size={18} />
          </button>
        </span>
      </header>
      <TabBar tab="autofill" idPrefix={tabsId} onChange={(tab) => {
        if (tab === 'queue') onTip('queue', null);
      }} />
      <div className="tia-stage" ref={stage} data-sheet={sheetShown ? '' : undefined} role="tabpanel"
        id={tabIds(tabsId, 'autofill').panel} aria-labelledby={tabIds(tabsId, 'autofill').tab}>
        <div className="tia-stage__scroll" ref={scroller}>
          {submitted ? done : (
            <>
              <div data-tour-target="job">
                <JobCard view={{ state: 'shown', card }} adding={false} outcome={null} now={now()} onAdd={() => undefined} />
              </div>
              <div className="tia-sheet-anchor" ref={anchor} aria-hidden="true" />
              <div data-tour-target="autofill">
                <MainButton tabId={PRACTICE_TAB_ID} meaning="fill" working={working} clock={clock} saved
                  onRun={() => onFill()} />
              </div>
              <AskQuestion ask={() => ask()} copy={copyText} connected noResume={card.resume === null} policy={false} />
              <div className="tia-tutorial__cards" data-tour-target="documents">
                <ResumeCard card={card} tailoring={tailoring} onOpen={openDocument} loadResumes={loadResumes}
                  chooseResume={chooseResume} {...(setWithout === undefined ? {} : { setWithout })} />
                <p className="tia-tutorial__sample" data-sample-match="">{TUTORIAL_COPY.practice.sampleMatch}</p>
                <LetterCard registered asked outcome={letterWritten ? 'written' : null} checking={false} tailored={false}
                  tailoring={tailoring} onOpen={openDocument} />
              </div>
            </>
          )}
        </div>
        {sheetShown && (
          <ProgressSheet working={working} top={sheetTop} labelledBy={dashboardId}>
            {(control) => (
              <Report reports={reports} notices={false} sheet={control} clock={clock}
                onShowField={(_frameId, key) => onShowField(key)}
                previewOf={(row): PreviewKind | null => (row.category === 'file.resume' && row.wrote ? 'resume'
                  : row.category === 'file.coverLetter' && row.wrote ? 'coverLetter' : null)}
                openPreview={() => onTip('elsewhere', null)} />
            )}
          </ProgressSheet>
        )}
      </div>
      {reports.length > 0 && <StepDock reports={reports} submitted={submitted} clock={clock} onPress={onPress} />}
    </main>
  );
}
