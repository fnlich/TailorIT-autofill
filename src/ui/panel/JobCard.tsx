/*
 * The side panel's job card (v2; v4 ui in Jobright's layout, the owner's screenshots 2 and 3): what TailorIT knows of
 * the job in the tab's form. Presentational: the view comes in (job.ts), and Add goes out as a callback.
 *
 * - The job: a square tile with the company's initial, the company (bold) and under it its industry (grey; none when
 *   TailorIT names none); the title, bold and large, with an "Applied" badge from the tracker's Applied on; then "2 days
 *   ago · $120k - $150k/yr · Austin, TX". No chips and no "Already in your tracker" sentence (D1: the badge says it).
 * - Not found: "+ Add this job in one click", a mint pill with a sparkle (screenshot 2), where TailorIT can add from
 *   this site (`addable`; 2026-12-10: and from what the page shows where it cannot), and what came of it.
 * - Loading (a busy skeleton), and unavailable.
 * - MatchRing, the match pill ("75%", its outline filled to the percentage; pointing at it or focusing it shows "9 of
 *   12 keywords in this posting are in your resume…" in a black bubble), drawn by the Resume card.
 *
 * 2026-12-06 (the owner's spec for the Autofill tab: "top: company logo, company name, job title, post date, salary,
 * location (if this job link is not registered on tailorit server, only show `Add with 1-click` button)"):
 * - the meta line names the salary too (TailorIT's display text); the tile holds the company's initial, as TailorIT's
 *   lookup sends no logo;
 * - the match moved to the Resume card (DocumentCards.tsx), under the resume it scores;
 * - a job TailorIT does not have shows no card: only "+ Add This Job In One Click" where TailorIT can add from the
 *   page (`addable`), and what came of it (2026-12-10, the audit's G-NO-ADD-UNREADABLE: on every such card, the
 *   worker adding what the page shows where TailorIT cannot add by the page's link; never "Autofill Not Supported" or
 *   Submit Request there);
 * - the résumé line went to the Resume card, which offers Change's picker (ResumePicker, here: the review's résumé
 *   row offers it after a run too).
 *
 * v3.0 FIX-EXT (REQ-1): the job's source credit under its date and location, "Source: Himalayas" (credit.tsx), when
 * the source's terms ask for one.
 *
 * v3.0 X1-EXT (autofill API 9; background/closed-check.ts, closed-reports.ts), for a job TailorIT shows as open: "This
 * posting looks closed." when the extension's look in the page found a closed sign, then "Reported to TailorIT." when it
 * went by itself; "You reported this posting as closed." once TailorIT says this account did; and, for a job held for
 * review, "Only you see this job in TailorIT until it is approved."
 *
 * 2026-12-06 (the owner: "Remove `Not This Job?` and `Report as Closed`. If the job on link is expired, extension will
 * report it automatically"): the card offers neither "Not this job?" ("Autofill for another job") nor Report as closed,
 * under it or after "This posting looks closed.": a closed posting is reported by itself (Settings, "Report closed jobs
 * to TailorIT automatically", on unless turned off).
 *
 * It never shows an id, an address, the posting text or a file name: the card holds none (the credit's link is the
 * job's source's own). The resume's title is the
 * person's own and may be their name; it is shown on purpose, as the resume the fill attaches.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { AUTOFILL_TRACKER_STATUSES } from '../../contract/tailorit/lookup';
import type {
  AddJobOutcome, JobCard as Card, ResumeListAnswer,
} from '../../messaging/schemas';
import { COPY } from '../../shared/copy';
import { Icon } from '../brand/Icon';
import type { JobView } from './job';
import { postedDaysAgo } from './posted';
import { dayLabel, folderOf, foldersOf, type ResumeFolder } from './resume-folders'; // v1.5 X
import { API9_COPY } from '../options/copy-api9'; // v3.0 X1-EXT
import { CreditLine } from './credit'; // v3.0 FIX-EXT (REQ-1)

type Answered = Extract<Card, { state: 'answered' }>;
type ResumeItem = ResumeListAnswer['items'][number];

/** A tracked application's status as the tracker names it, or null for a code added later. */
export function trackerLabel(status: number): string | null {
  return AUTOFILL_TRACKER_STATUSES.find((entry) => entry.code === status)?.label ?? null;
}

/** The tracker's Applied, and every status after it (Interviewing, Offer, …): the job is applied for. */
export const APPLIED_STATUS = 2;

/** The match's bands by its percentage, highest first (v3 Phase 3, Jobright's wording on TailorIT's keyword match). */
export const MATCH_BANDS = [
  { band: 'excellent', from: 80 },
  { band: 'good', from: 60 },
  { band: 'fair', from: 40 },
  { band: 'poor', from: 0 },
] as const;
export type MatchBand = (typeof MATCH_BANDS)[number]['band'];

/** The band of a match percentage. */
export function matchBandOf(percentage: number): MatchBand {
  return MATCH_BANDS.find((entry) => percentage >= entry.from)?.band ?? 'poor';
}

/** What the card's buttons ask the panel to do. */
export interface JobCardActions {
  /** Add this job to TailorIT. */
  onAdd(): void;
}

export interface JobCardProps extends JobCardActions {
  view: JobView;
  /** Add is on its way. */
  adding: boolean;
  /** What came of the last Add. */
  outcome: AddJobOutcome | null;
  /** The clock (ms), for "2 days ago". */
  now: number;
}

export function JobCard(props: JobCardProps) {
  const { view } = props;
  if (view.state === 'hidden') return null;
  if (view.state === 'loading') {
    return (
      <section className="tia-jobcol" data-job-card="" data-job-state="loading" aria-label={COPY.job.region} aria-busy="true">
        <div className="tia-job tia-job--loading">
          <span className="tia-visually-hidden">{COPY.job.loading}</span>
          <div className="tia-job__top" aria-hidden="true">
            <span className="tia-job__tile tia-skeleton" />
            <span className="tia-job__who">
              <span className="tia-skeleton tia-skeleton--line" />
              <span className="tia-skeleton tia-skeleton--short" />
            </span>
          </div>
          <span className="tia-skeleton tia-skeleton--title" aria-hidden="true" />
          <span className="tia-skeleton tia-skeleton--chips" aria-hidden="true" />
        </div>
      </section>
    );
  }
  if (view.state === 'disconnected' || view.card.state === 'unavailable') {
    const state = view.state === 'disconnected' ? 'disconnected' : 'unavailable';
    return (
      <section className="tia-jobcol" data-job-card="" data-job-state={state} aria-label={COPY.job.region}>
        <div className="tia-job tia-job--slim">
          <p className="tia-job__slim">
            <Icon name="info" size={18} className="tia-icon tia-job__slim-icon" />
            {state === 'disconnected' ? COPY.job.disconnected : COPY.job.unavailable}
          </p>
        </div>
      </section>
    );
  }
  return <AnsweredCard {...props} card={view.card} />;
}

/** "2 days ago · $120k - $150k/yr · Austin, TX": the posting's date, its salary (2026-12-06) and its location, each when
 *  known; null for none. */
function metaOf(job: NonNullable<Answered['job']>, now: number): string | null {
  const parts = [job.postedAt === null ? '' : COPY.mainView.ago(postedDaysAgo(job.postedAt, now)),
    (job.salary ?? '').trim(), job.location.trim()].filter((part) => part !== '');
  return parts.length === 0 ? null : parts.join(' · ');
}

function AnsweredCard({ card, adding, outcome, now, onAdd }: JobCardProps & { card: Answered }) {
  const { job, tracked } = card;
  const outcomeLine = outcome !== null
    && <p className="tia-job__note" role="status" data-job-outcome={outcome}>{COPY.job.addOutcomes[outcome]}</p>;
  // 2026-12-06: a job TailorIT does not have: Add alone (module header). 2026-12-10 (the audit's G-NO-ADD-UNREADABLE):
  // whether or not TailorIT can add it by its link (`addable`, `data-add-by`): where it cannot, the worker adds what
  // the page shows (background/job-cards.ts), and the line under the pill says what came of it.
  if (job === null) {
    return (
      <section className="tia-jobcol" data-job-card="" data-job-state="not-found" aria-label={COPY.job.region}>
        <div className="tia-addjob">
          <button type="button" className="tia-addpill" disabled={adding} data-job-action="add"
            data-add-by={card.addable ? 'link' : 'page'} onClick={onAdd}>
            {adding ? <Icon name="spinner" size={16} className="tia-icon tia-spin" /> : <Icon name="plus" size={16} />}
            {adding ? COPY.job.adding : COPY.mainView.addJob}
            <Icon name="sparkle" size={18} className="tia-icon tia-addpill__spark" />
          </button>
        </div>
        {outcomeLine}
      </section>
    );
  }
  const applied = tracked !== null && tracked.status >= APPLIED_STATUS;
  const industry = job.industry?.trim() ?? '';
  const meta = metaOf(job, now);
  return (
    <section className="tia-jobcol" data-job-card="" data-job-state="found" aria-label={COPY.job.region}>
      <div className="tia-job">
        <div className="tia-job__top">
          <span className="tia-job__tile" aria-hidden="true">{[...job.company.trim()][0]?.toUpperCase() ?? '?'}</span>
          <span className="tia-job__who">
            <span className="tia-job__company" title={job.company}>{job.company}</span>
            {industry !== '' && <span className="tia-job__industry" data-job-industry="">{industry}</span>}
          </span>
        </div>
        <p className="tia-job__title">
          {job.title}
          {applied && (
            <span className="tia-job__applied" data-job-applied="">
              <Icon name="tick" size={12} className="tia-icon" />
              {COPY.job.applied}
            </span>
          )}
        </p>
        {meta !== null && <p className="tia-job__meta" data-job-meta="">{meta}</p>}
        <CreditLine credit={job.credit} className="tia-job__credit" />
        {!job.closed && <ClosedLines card={card} />}
      </div>
      {outcomeLine}
    </section>
  );
}

/** v3.0 X1-EXT: the card's lines about a closed posting and a held job (2026-12-06: no Report as closed among them). */
function ClosedLines({ card }: { card: Answered }) {
  const words = API9_COPY.card;
  const yours = card.reported === 'person';
  const auto = card.reported === 'auto';
  return (
    <>
      {yours && <p className="tia-job__note" data-job-closed="yours">{words.reportedYours}</p>}
      {!yours && card.closedSeen === true && (
        <div className="tia-job__closed" data-job-closed={auto ? 'reported' : 'seen'}>
          <p className="tia-job__note">{auto ? `${words.looksClosed} ${words.reportedAuto}` : words.looksClosed}</p>
        </div>
      )}
      {!yours && card.closedSeen !== true && auto && (
        <p className="tia-job__note" data-job-closed="reported">{words.reportedAuto}</p>
      )}
      {card.held === true && <p className="tia-job__note" data-job-held="">{words.held}</p>}
    </>
  );
}

/**
 * The match (screenshot 3): a pill whose outline fills to the percentage, "75%" in it, named "75% match: Good";
 * focusing or pointing at it shows the tip ("9 of 12 keywords in this posting are in your resume…") in the black
 * bubble the "?" buttons use, which also describes it to a screen reader.
 */
export function MatchRing({ percentage, matched, total }: { percentage: number; matched?: number; total?: number }) {
  const tipId = useId();
  const shown = Math.min(100, Math.max(0, Math.round(percentage)));
  const band = matchBandOf(shown);
  const tip = matched === undefined || total === undefined ? null : COPY.job.matchTip(matched, total);
  return (
    <span className="tia-ringwrap" data-match-band={band}>
      <span className="tia-ring" role="img" aria-label={COPY.job.matchLabel(shown, COPY.job.bands[band])} data-job-match=""
        data-match={shown} tabIndex={tip === null ? undefined : 0} aria-describedby={tip === null ? undefined : tipId}>
        <span className="tia-ring__pill" aria-hidden="true">
          <svg className="tia-ring__svg" viewBox="0 0 64 34" width="64" height="34" focusable="false">
            <rect className="tia-ring__track" x="1.5" y="1.5" width="61" height="31" rx="15.5" />
            {shown > 0 && (
              <rect className="tia-ring__arc" x="1.5" y="1.5" width="61" height="31" rx="15.5" pathLength="100"
                strokeDasharray={`${shown} 100`} />
            )}
          </svg>
          <span className="tia-ring__value">{shown}<span className="tia-ring__pct">%</span></span>
        </span>
      </span>
      {tip !== null && <span className="tia-ring__tip" role="tooltip" id={tipId} data-match-tip="">{tip}</span>}
    </span>
  );
}

/** What Change's picker asks the panel to do (the Resume card's, and the review's résumé row's after a run). */
export interface ResumeLineActions {
  /** The resumes the picker lists, or null when they could not be read. */
  loadResumes(): Promise<readonly ResumeItem[] | null>;
  /** The person chose a resume (null: TailorIT's own choice again). */
  chooseResume(resumeId: string | null): void;
  /** v3 Phase 3b: "Apply without resume" (true), or attach one again (false). */
  setWithout?(without: boolean): void;
}

// ── v1.5 X (PLAN decision 6): the list in folders (resume-folders.ts) ──

/** One resume of the list: its title, its file's kind and whether it is attached now. */
function Choice({ item, choose }: { item: ResumeItem; choose(resumeId: string): void }) {
  return (
    <li>
      <button type="button" className="tia-picker__item" aria-pressed={item.current} data-resume-choice=""
        onClick={() => choose(item.id)}>
        <span className="tia-picker__label">{item.label}</span>
        <span className="tia-picker__meta">
          {`${COPY.job.fileKinds[item.fileKind]} · ${COPY.job.picker.kinds[item.kind]}`}
          {item.current && ` · ${COPY.job.picker.current}`}
        </span>
      </button>
    </li>
  );
}

/** Uploaded, Edited and Tailored (by day, newest first), each folding: the one holding the resume attached now opens
 *  (none attached: the first that holds any); an empty one shows its name and 0 and does not open. */
function Folders({ items, choose }: { items: readonly ResumeItem[]; choose(resumeId: string): void }) {
  const groups = foldersOf(items);
  const [open, setOpen] = useState<ReadonlySet<ResumeFolder>>(() => {
    const current = items.find((item) => item.current);
    const first = current === undefined ? groups.find((group) => group.items.length > 0)?.folder : folderOf(current);
    return new Set(first === undefined ? [] : [first]);
  });
  const baseId = useId();
  const words = COPY.job.picker;
  return (
    <div className="tia-folders" data-resume-folders="">
      {groups.map(({ folder, items: held, days }) => {
        const shown = open.has(folder) && held.length > 0;
        const listId = `${baseId}-${folder}`;
        return (
          <section key={folder} className="tia-folder" data-resume-folder={folder} data-open={shown ? '' : undefined}>
            <button type="button" className="tia-folder__head" aria-expanded={shown} aria-controls={listId}
              disabled={held.length === 0} aria-label={words.folderLabel(words.folders[folder], held.length)}
              onClick={() => setOpen((was) => {
                const next = new Set(was);
                if (next.has(folder)) next.delete(folder);
                else next.add(folder);
                return next;
              })}>
              <Icon name={shown ? 'chevron-up' : 'chevron-down'} size={14} className="tia-icon" />
              <span className="tia-folder__name">{words.folders[folder]}</span>
              <span className="tia-folder__count">{held.length}</span>
            </button>
            {shown && (folder === 'tailored' ? (
              <div id={listId} className="tia-folder__days">
                {days.map(({ day, items: dayItems }) => (
                  <div key={day ?? 'undated'} className="tia-folder__day" data-resume-day={day ?? 'undated'}>
                    <p className="tia-folder__date">{day === null ? words.undated : dayLabel(day)}</p>
                    <ul className="tia-picker__list">
                      {dayItems.map((item) => <Choice key={item.id} item={item} choose={choose} />)}
                    </ul>
                  </div>
                ))}
              </div>
            ) : (
              <ul id={listId} className="tia-picker__list">
                {held.map((item) => <Choice key={item.id} item={item} choose={choose} />)}
              </ul>
            ))}
          </section>
        );
      })}
    </div>
  );
}
// ── end v1.5 X ──

/** The picker's state: reading the resumes, unreadable, or the list. */
type Picker = { state: 'loading' } | { state: 'failed' } | { state: 'open'; items: readonly ResumeItem[] };

/**
 * Change's picker (v2; v4 ui: the résumé line's before the first run, the review's résumé row's after it): the account's
 * resumes, read when it opens, the one attached now marked; "Apply without resume" (or attach one again) and TailorIT's
 * own choice back; Cancel. A choice closes it (`onClose`).
 */
export function ResumePicker({ id, card, loadResumes, chooseResume, setWithout, onClose }: { id?: string; card: Answered;
  onClose(): void } & Pick<ResumeLineActions, 'loadResumes' | 'chooseResume' | 'setWithout'>) {
  const [picker, setPicker] = useState<Picker>({ state: 'loading' });
  const { resume } = card;
  const without = card.withoutResume === true;
  // Read once as it opens (the container's loader); an answer after it closed changes nothing.
  const load = useRef(loadResumes);
  useEffect(() => {
    let live = true;
    void load.current().then((items) => {
      if (live) setPicker(items === null ? { state: 'failed' } : { state: 'open', items });
    });
    return () => {
      live = false;
    };
  }, []);
  const choose = (resumeId: string | null) => {
    onClose();
    chooseResume(resumeId);
  };
  return (
    <div className="tia-picker" id={id} role="group" aria-label={COPY.job.picker.heading} data-resume-picker="">
      <p className="tia-picker__heading">{COPY.job.picker.heading}</p>
      {picker.state === 'loading' && <p className="tia-picker__note">{COPY.job.picker.loading}</p>}
      {picker.state === 'failed' && <p className="tia-picker__note">{COPY.job.picker.failed}</p>}
      {picker.state === 'open' && picker.items.length === 0 && <p className="tia-picker__note">{COPY.job.picker.empty}</p>}
      {picker.state === 'open' && picker.items.length > 0 && (
        <Folders items={picker.items} choose={choose} />
      )}
      <div className="tia-picker__actions">
        {setWithout !== undefined && !without && (
          <button type="button" className="tia-button tia-button--quiet" data-resume-choice="without"
            onClick={() => {
              onClose();
              setWithout(true);
            }}>{COPY.job.withoutResume}</button>
        )}
        {setWithout !== undefined && without && (
          <button type="button" className="tia-button tia-button--quiet" data-resume-choice="with"
            onClick={() => {
              onClose();
              setWithout(false);
            }}>{COPY.job.picker.suggested}</button>
        )}
        {!without && resume?.reason === 'chosen' && (
          <button type="button" className="tia-button tia-button--quiet" data-resume-choice="suggested"
            onClick={() => choose(null)}>{COPY.job.picker.suggested}</button>
        )}
        <button type="button" className="tia-button tia-button--quiet" onClick={onClose}>{COPY.job.picker.cancel}</button>
      </div>
    </div>
  );
}
