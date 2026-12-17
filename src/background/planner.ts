/*
 * plan/request and plan/poll: the worker runs the core's planFrame over one pass of a frame's fields with the
 * canonical profile it holds, and answers that frame's planned writes and value-free rows. The request carries the
 * frame's whole scan as context and the keys this pass plans (planKeys, each a spec's key: the schema checks it); the
 * worker plans and answers those only (the Phase 3 review, LC-2). So a frame receives values for its own fields only,
 * never the profile. When the plan needs the sensitive part and it is not in memory, the worker fetches it once per
 * run and plans again; a 403 makes it 'not-shared' and any other failure 'unavailable', and the core leaves those
 * fields blank and flagged. A pass that plans a file field first attaches the run's resume (resume-choice.ts), the one
 * the resume port then sends. A dry run's answer never carries a write. Every answer is checked against
 * PlanAnswerSchema (its caps included) before it leaves.
 *
 * The LLM steps (Phase 4; docs/design/runtime.md §4.5): a plan's awaiting keys go, with their questions, to the run's
 * RunAi (ai-tasks.ts), which submits them as TailorIT tasks, one in flight per run; the answer lists those keys as
 * awaiting, each with the row that stands until the LLM answers. plan/poll answers the keys whose answers are in: they
 * are planned again over the scan and canaries they were asked with, and the run's answers, so a pick arrives as an
 * llm-pick write (which the frame checks again before it writes) and a classification as the field's category; keys
 * still waited for stay awaiting. A poll answers at once: the frame waits between polls, and each poll keeps the worker
 * awake. A key the run does not know (a worker that restarted lost its memory) is left out of the answer, and a poll
 * that names no key the run knows answers expired: the frame plans those fields again with plan/request, and the batch
 * is read again by its task id (RunState.aiTasks) or reattached by TailorIT's dedupe key. An item never sent, and an
 * answer already in, are planned again within the same message.
 *
 * Repeatable sections (Phase 5): plan/request names the sections the frame's adapter shows on its step, and planFrame
 * gives each block its profile entry (core/steps/blocks.ts: a block the site prefilled keeps the entry it holds) and
 * fills the block from it; the answer carries each section's entry count, block entries and current-job flags, never a
 * fingerprint. A request that carries an assignment (the frame's, from an earlier answer) is planned with it, and the
 * fields that wait for the LLM are planned again with the entries their blocks were given.
 *
 * Phase 6 (wave 2):
 * - Saved answers: every plan reads the person's saved answers the profile cache holds (GET /answers, read with the
 *   profile, memory only), and the company the frame's address names (adapters/company.ts companyOfUrl), so a
 *   free-text answer applies only on its own company's forms. The run's memo keeps that company for Save my answer;
 *   a worker stopped meanwhile takes the frame's own word for it instead (row-actions.ts, E5).
 * - Drafts: a plan that asks for drafts sends them with the posting text the frame read (plan/request's postingText;
 *   '' without it, as for a form embedded in another page), the lookup's company and job title, and the resume the run
 *   attaches (resume-choice.ts), with the request's canaries. The request's reveal edges (revealEdges) are planned
 *   with, so a box an EEO, legal or sensitive question revealed gets no draft (the Phase 6 review, E2).
 * - Save my answer (T6-1): the answer names the planned keys whose answer the person may save (`savable`, the core's
 *   screen), and the frame offers Save on those only.
 * - The accepted-match cache (match-cache.ts): every plan reads it, its stale entries are dropped, and the writes'
 *   candidates go to the accept book, which stores them once the field was unchanged at the run's done.
 *
 * The owner's amendments (docs/SPEC-AMENDMENTS.md):
 * - Answers: a plan that asks for drafts or answers sends them with the same job context (the posting text the frame
 *   read, the lookup's company and title, the resume the run attaches). Every plan reads the run's lookup for the
 *   posting's company and location ("Have you worked here before?", interpretation 1's country), from the worker's
 *   memory: the lookup never reaches the frame. 2026-12-09 (the owner's D1, D6): and its posted pay (the lookup's
 *   structured job.pay, else its display text read by core/resolver/pay.ts parsePostedPay: postingOf), the years of
 *   experience it requires and its country, with the person's "Keep within the job's posted salary range"
 *   (settings.salary.withinPostedRange): an expected pay is clamped into that range, and a currency or a pay basis the
 *   profile does not name takes the posting's. Wave 2 (D1, D1b): once the person accepted the notice that says what a
 *   pay question gives TailorIT's AI (PlannerDeps.payToAiAllowed, the notice's version 20), the plan lets that AI
 *   decide an expected salary's figure with its pay context (PlanInput.payToAi); before, never.
 * - Profile only: a request that says its run fills from the profile only (plan/request's noAi) is planned with no LLM
 *   step, and so are its fields when they are planned again; nothing is asked of TailorIT's AI. The first such request
 *   marks the run (in memory, by its memo), so its later plans and polls, those of keys asked before the mark included,
 *   ask nothing either, and draft/rewrite is refused (the Phase E review, security MINOR 4). 2026-12-12 (review): nor
 *   is a batch asked before the mark asked again (its one more ask after a failure, its next try after ai_busy): the
 *   run's gate (aiOf, RunAi's `allowed`) shuts, as it does for a step the settings last read had off. 2026-12-12
 *   (review, round 3): or last stored (SettingsStore.onSaved), so it shuts though no frame polls; and the run's cover
 *   letter has the same gate, read before each ask that may write it (awaitLetter).
 * - Edit with AI (draft/rewrite): the one field is planned as a rewrite (PlanInput.rewrite) over the scan the frame
 *   sent, the run's earlier draft or answer of it forgotten, and its draft asked with what the box holds now; the
 *   answer is plan/request's (the field awaiting), and plan/poll brings the write. Never in a dry run, a profile-only
 *   run, or with AI-written answers off (settings.llm.drafts: the Phase E review, MINOR 8).
 * - The answer names the keys the page may offer Edit with AI on (`aiEditable`), and says when the frame's scan holds
 *   an "I did not use AI" attestation (`aiAttestation`).
 *
 * Cover letters (Phase G; cover-letters.ts): a plan's cover-letter uploads (PlanOutput.coverLetter) have the run ask
 * TailorIT for its letter once (the lookup's job, else the request's `posting` names; the resume the run attaches; and,
 * where TailorIT's AI may write it, the request's posting text and canaries), and wait for it as awaiting keys the frame
 * polls; plan/poll plans them again once the letter is settled, with the letter's state in PlanInput.coverLetter. The
 * letter's id stays in the run's memo for the resume port. 2026-12-11 (the owner): every plan reads the person's
 * cover-letter setting from the profile (documents.coverLetters); under "Only when the application requires it" (the
 * default) a cover-letter field the form leaves optional is planned with no letter (PlanInput.lettersOnlyWhenRequired),
 * so a plan of only such fields asks TailorIT for none.
 *
 * v5 p2-stream (Jobright parity, Phase 2: each AI answer fills as it lands): when a run's answers come in (an answer or
 * draft on its task's stream, or a batch's end: ai-tasks.ts onReady), the run's own frame and document are told,
 * `plan/ready {runId}` (one message per burst, never an answer), and poll at once; the frame's own poll every
 * AI_POLL_MS stays the fallback and keeps the worker awake.
 * v5 p2-stream (one round): every plan asks a question nothing classified its category with its answer
 * (PlanInput.oneRound), unless TailorIT showed it does not classify within an answer task (ai-tasks.ts).
 * The P2 review (security 5): plan/ready names the keys whose answer or draft the run took from its stream and whose
 * reply TailorIT then voided as a whole (`reviews`, RunAi.takeReviews): the frame flags what it wrote from them.
 *
 * v1.3 B (the coordinator's decision 5; docs/SPEC-AMENDMENTS.md §16):
 * - Every plan reads the person's earlier submitted answers (known-forms.ts: the job's read at run/begin, waited for
 *   KNOWN_FORM_WAIT_MS at most) and plans with them (PlanInput.submittedAnswers): they fill a gap the profile leaves,
 *   with no AI (core/resolver/submitted.ts). The questions a plan leaves open (no write; visible, labelled, enabled;
 *   no upload) that TailorIT keeps none of for the job are then read once each (readOpen, KNOWN_FIELDS_READS a run at
 *   most) for the person's answers on other jobs, and planned again with them: a question the profile fills, or a
 *   hidden one, is never named to TailorIT before the Submit.
 * - The run-start AI batch: at a run's first plan/request, when TailorIT keeps the job's questions, every one of them
 *   is planned once as a spec of its own (known-forms.ts knownSpecsOf: no value, no cache, no sensitive read, nothing
 *   written), and the answer items that plan asks (those neither the profile nor an earlier answer covers, across
 *   every step) go to the run's RunAi.prefetch at once, with the frame's posting text and canaries, as one batch (or
 *   as few as the caps allow). A later step's fields take those answers at once (ai-tasks.ts signatureOf). Never in a
 *   dry run, a profile-only run, or with AI-written answers off: the same screens as any plan's. 2026-12-12 (review):
 *   never an expected salary's item (one with pay context) either: its own step asks it, in its field's pay context.
 *
 * 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
 * profiles. They will be fetched from resume."): every plan fills with the run's profile
 * (core/profile/resume-summaries.ts runProfileOf): the person's skills and each role's description are the facts of the
 * resume the run uses for its job (resume-roles.ts), never the profile's; with none read, none. So the resolver, the
 * guard and the canaries all read that profile. The run-start batch chooses the resume and reads its facts before it
 * plans, and readOpen names TailorIT no skill or role-description question, nor a question key holding a value of
 * either profile. Each plan's questions are asked named by that resume (withResume: ai-tasks.ts runResumeOf).
 * 2026-12-15 (review): readOpen names no question whose answer rests on the run's resume (core/resolver/submitted.ts
 * restsOnResume: 2026-12-16, a skill question by its words, the years with a skill among them, and a box of text in a
 * job's entry the rules do not read); the years at an address, in college or in total it still names.
 * A plan's draft context names the resume the plan read too (withResume), so a Change a poll follows asks again with
 * the new resume, never by the old one's batch name; and each plan's batches are named by the digest of the resume's
 * facts it read (factsOf), so the resume edited under the same id asks again rather than read the old one's task.
 */
import type { z } from 'zod';
import type { AutofillLookupResponse } from '../contract/tailorit';
import type { PlanAsk, PlanInput, PlanOutput, PlanSensitiveState } from '../core/plan/types';
import { runProfileOf, type ResumeFacts } from '../core/profile/resume-summaries';
import type { RepeatableAnswer } from '../core/steps/blocks';
import type { BaseKey, FieldKey, FieldSpec } from '../core/types/field';
import type { FillResult, PlannedWrite } from '../core/types/fill';
import { ok, refuse, type Answer } from '../messaging/envelope';
import { PlanAnswerSchema, type ContentMessage } from '../messaging/schemas';
import { log } from '../shared/log';
import type { RunRecord } from '../shared/stored';
import { createRunAi, factsDigestOf, type AiKind, type AiTasks, type AskContext, type RunAi } from './ai-tasks';
import type { AiNotices } from './ai-notice'; // v2.0 fix wave (REQ-1)
import { createRunLetter, type LetterDeps } from './cover-letters';
import { ymdOf, type CoreFunctions } from './core';
import type { AcceptBook, MatchCache } from './match-cache';
import type { ProfileCache } from './profile-cache';
import { companyOfUrl } from './saved-answers';
import type { ResumeChooser } from './resume-choice';
import type { ResumeFactsReader } from './resume-roles';
import type { FrameRef, RunMemo, RunRegistry } from './runs';
import type { RunStateStore } from './runstate-store';
import type { SettingsStore } from './settings';
import type { WorkerPlatform } from '../platform/types';
// v1.3 B
import { canaryWords, profileIndex } from '../core/guard/canary';
import { checkHoneypot } from '../core/guard/honeypot';
import type { Profile } from '../core/types/profile';
import { advancedFillPlatform, type PlatformFillChoices, type Settings } from '../core/types/settings';
import { parsePostedPay } from '../core/resolver/pay';
import { restsOnResume } from '../core/resolver/submitted';
import { PLATFORMS, type Platform } from '../core/enums';
import { platformOfUrl } from '../shared/hosts';
import type { SubmittedAnswer } from '../core/types/submitted';
import {
  fieldKeyOf, KNOWN_FIELDS_READS, KNOWN_FORM_WAIT_MS, knownSpecsOf, within, type KnownForms,
} from './known-forms';
import type { Timers } from './timers';

type PlanAnswer = z.infer<typeof PlanAnswerSchema>;
type PlanRequest = Extract<ContentMessage, { type: 'plan/request' }>;

/**
 * 2026-12-09 (D1: 'The setting "Keep within the job's posted salary range" lives in the extension's Settings, off by
 * default'): whether the person keeps a pay answer within the job's posted range (settings version 13's
 * salary.withinPostedRange). Only a true counts: settings without it are off.
 */
export function keepWithinPostedOf(settings: Settings): boolean {
  return (settings.salary as Settings['salary'] | undefined)?.withinPostedRange === true;
}

/** 2026-12-16 (docs/SPEC-AMENDMENTS.md §65): whether the person has the extension decide an expected salary from the
 *  profile (settings version 15's salary.decidedBy 'profile'), never TailorIT's AI. Only 'profile' counts: settings
 *  without it (a test's) have TailorIT's AI decide, as before. */
export function salaryFromProfileOf(settings: Settings): boolean {
  return (settings.salary as Partial<Settings['salary']> | undefined)?.decidedBy === 'profile';
}

/** 2026-12-16 (docs/SPEC-AMENDMENTS.md §64): the plan's PlanInput.fillWhen for a run on `platform`, from the person's
 *  Advanced settings; none for a platform they do not govern, or where both are 'always' (as before). Settings without
 *  them (a test's) give none. */
export function fillWhenOf(settings: Settings, platform: Platform): { fillWhen?: PlatformFillChoices } {
  const at = advancedFillPlatform(platform);
  const choices = at === null ? undefined : (settings.advanced as Settings['advanced'] | undefined)?.fill[at];
  return choices === undefined || (choices.skills === 'always' && choices.descriptions === 'always') ? {}
    : { fillWhen: { skills: choices.skills, descriptions: choices.descriptions } };
}

/** The platform a run fills: its application key's (`${platform}:${hash}`, the adapter's), else its frame's address's. */
function platformOfRun(applicationKey: string, url: string): Platform {
  const named = applicationKey.slice(0, applicationKey.indexOf(':'));
  return (PLATFORMS as readonly string[]).includes(named) ? named as Platform : platformOfUrl(url) ?? 'site';
}

/** The lookup's job, as the run's memo holds it. */
type LookupJob = NonNullable<AutofillLookupResponse['job']>;

/**
 * What the run's lookup knows of the posting, for the plan (PlanInput.posting; memory only): its company and location
 * (the owner's amendments), and (2026-12-09, D1 and D6) its posted pay (the lookup's structured job.pay; its display
 * text, "$120k - $150k/yr", read by parsePostedPay only where it has none), the years of experience it requires
 * (job.requiredYears) and its country (job.countryCode: D6's "the posting country's" currency).
 */
export function postingOf(job: LookupJob): NonNullable<PlanInput['posting']> {
  // 2026-12-10 (the audit's review, E-05): a pay TailorIT gives as none (null: a size of no certain period, a currency
  // it has no rate for) stays none; only an older TailorIT's lookup, which sends no pay at all, is read from the
  // salary's words.
  const structured = job.pay ?? null;
  const pay = job.pay === null ? null
    : structured !== null && (structured.min !== null || structured.max !== null) ? structured
      : parsePostedPay(job.salary);
  return { company: job.companyName, location: job.location, ...(pay === null ? {} : { pay }),
    ...(typeof job.requiredYears === 'number' ? { minYears: job.requiredYears } : {}),
    ...(typeof job.countryCode === 'string' && job.countryCode !== '' ? { countryCode: job.countryCode } : {}) };
}

/** 2026-12-09 (D1b): whether pay may go to TailorIT's AI: the notice that says so accepted (PlannerDeps.payToAiAllowed);
 *  false without the dep, and when it cannot be read. */
async function payToAiOf(deps: Pick<PlannerDeps, 'payToAiAllowed'>): Promise<boolean> {
  if (deps.payToAiAllowed === undefined) return false;
  try {
    return (await deps.payToAiAllowed()) === true;
  } catch {
    return false;
  }
}
type PlanPoll = Extract<ContentMessage, { type: 'plan/poll' }>;
type DraftRewrite = Extract<ContentMessage, { type: 'draft/rewrite' }>;

/** How many times one message plans keys again whose answers are already in (an item never sent, or a classification
 *  whose tiebreak's answer is in too). What is left waits for the next poll. */
const MAX_REPLANS = 2;

/** What the planner needs. */
export interface PlannerDeps {
  runs: RunRegistry;
  profiles: ProfileCache;
  settings: SettingsStore;
  core: Pick<CoreFunctions, 'planFrame' | 'vocab' | 'attachResume'>;
  /** The resume a run attaches; the resume port sends the same one. */
  chooseResume: ResumeChooser;
  /** 2026-12-07: the roles of the resume a run attaches, whose summaries the run fills (resume-roles.ts). 2026-12-15:
   *  and its skills, the run's only ones. Absent: none, every role's description and the skills left for the person. */
  resumeFacts?: ResumeFactsReader;
  /** The AI task client (ai-tasks.ts), shared by every run. */
  ai: AiTasks;
  /** Each run's AI task ids: RunState.aiTasks (runstate-store.ts). */
  aiTaskIds: Pick<RunStateStore, 'aiTasks'>;
  /** The accepted-match cache (Phase 6): read at every plan, its stale entries dropped. Absent: plans run without one. */
  cache?: Pick<MatchCache, 'ready' | 'get' | 'sealLabel' | 'drop'>;
  /** Which writes' matches the cache may take once accepted (Phase 6). */
  accepts?: Pick<AcceptBook, 'planned'>;
  /** What a run's cover letter is asked with (Phase G, cover-letters.ts). Absent: no plan asks for one, and a
   *  cover-letter upload waits until the frame stops waiting (tests that plan no letter). */
  letters?: LetterDeps;
  now(): number;
  /** v3 Phase 3b: whether the person chose "Apply without resume" for a tab (job-cards.ts): its runs attach none. */
  withoutResume?(tabId: number, applicationKey: string | null): boolean;
  /** v5 p2-stream: where a run's frame is told its answers came in (plan/ready). Absent: the frame's polls find them. */
  tabs?: Pick<WorkerPlatform['tabs'], 'sendToFrame'>;
  /** v1.3 B: the person's earlier answers to the questions a frame shows (known-forms.ts). Absent: only the run's
   *  first read. */
  knownForms?: Pick<KnownForms, 'fields'>;
  /** v1.3 B: how long a plan waits for a read of the known form (KNOWN_FORM_WAIT_MS). Absent: it waits for it. */
  timers?: Timers;
  /** v2.0 fix wave (REQ-1): where a run's refusal by TailorIT's AI (its tasks, its letter) is noted for its tab, once
   *  per run, for the panels (ai-notice.ts). Absent: not noted. */
  aiNotices?: Pick<AiNotices, 'note'>;
  /**
   * 2026-12-09 (the owner's D1b: "pay goes to the AI only once v20 is accepted (auth.payToAiAllowed())"): whether the
   * person accepted the notice that says what a pay question gives TailorIT's AI (index.ts wires
   * `() => auth.payToAiAllowed()`). Absent, or a failed read: false, and no pay context is ever sent.
   */
  payToAiAllowed?(): Promise<boolean>;
}

const profileRefusal = (failure: 'not-connected' | 'unavailable' | 'internal') =>
  refuse(failure === 'not-connected' ? 'not_connected' : failure === 'internal' ? 'internal' : 'unavailable');

/** A plan and the profile's revision it read, or the refusal the frame gets instead. */
/** 2026-12-15: `resumeId`, the run's resume whose skills and descriptions the plan read (null: none; absent: not known,
 *  with no facts to read). 2026-12-15 (review): `factsDigest`, the digest of the facts it read (null: none read). */
type Planned = { output: PlanOutput; revision: number; resumeId?: string | null; factsDigest?: string | null }
  | { refusal: Answer<never> };

/** A plan's parts as the answer carries them, gathered over the plans of one message. */
interface Gathered {
  writes: PlannedWrite[];
  results: FillResult[];
  awaiting: FieldKey[];
  /** The keys whose answer the person may save (T6-1), as the latest plan of each key said. */
  savable: FieldKey[];
  /** The keys the page may offer Edit with AI on, as the latest plan of each key said. */
  aiEditable: FieldKey[];
  /** A plan found an "I did not use AI" attestation in the frame's scan. */
  aiAttestation?: true;
  repeatables?: RepeatableAnswer[];
}

/** The context a plan's waiting keys are planned again with: its sections with the entries the plan gave their
 *  blocks (Phase 5), so a field the LLM answers is filled from the same entry. */
function withEntries(context: AskContext, output: PlanOutput): AskContext {
  if (output.repeatables === undefined) return context;
  return { ...context, repeatables: output.repeatables.map((answer) => ({ kind: answer.kind, entries: answer.entries })) };
}

/** 2026-12-15 (the owner: "They will be fetched from resume."): the context a plan's questions are asked with, named
 *  by the run's resume the plan read its skills and descriptions from (ai-tasks.ts runResumeOf: a pick batch's name and
 *  a run-start answer's signature hold it). 2026-12-15 (review): and by the digest of the facts it read (factsDigest,
 *  which its batches' names hold); and its draft context names that resume too, which a draft or an answer request
 *  names TailorIT, so a Change the plan followed (a poll's too) is asked with the new resume, never read again by the
 *  old one's batch name. Where the plan read none (no resume, or a choice that failed) the draft context goes and the
 *  next ask makes it again (withDraftContext), as the chooser then says: never one that names the old resume. */
export function withResume(context: AskContext, planned: { resumeId?: string | null; factsDigest?: string | null }):
  AskContext {
  if (planned.resumeId === undefined) return context;
  const { resumeId } = planned;
  const factsDigest = planned.factsDigest ?? null;
  const stale = context.draft !== undefined && context.draft.resumeId !== resumeId;
  if (!stale && context.resumeId === resumeId && (context.factsDigest ?? null) === factsDigest) return context;
  const { draft, ...rest } = context;
  const kept = draft === undefined || (stale && resumeId === null) ? undefined
    : stale ? { ...draft, resumeId } : draft;
  return { ...rest, resumeId, factsDigest, ...(kept === undefined ? {} : { draft: kept }) };
}

/** 2026-12-12 (review): the setting (settings.llm) each kind of AI task belongs to, which a run's gate reads (aiOf). */
const STEP_OF = { pick: 'tiebreak', classify: 'classify', draft: 'drafts', answer: 'answers' } as const satisfies
  Record<AiKind, keyof Settings['llm']>;

/** The plan/request and plan/poll handlers. */
export function createPlanner(deps: PlannerDeps) {
  /** 2026-12-12 (review): settings.llm as this planner last read them (every plan and every poll reads the settings),
   *  for the runs' gates, which are read at once (aiOf); null before the first read. 2026-12-12 (review, round 3): and
   *  as each save stored them (SettingsStore.onSaved: the options page's, the side panel's), so a step turned off shuts
   *  the gates at once, though no frame polls (a run-start batch whose step awaits nothing). */
  let llmRead: Settings['llm'] | null = null;
  deps.settings.onSaved?.((settings) => {
    llmRead = settings.llm;
  });
  /** The settings now, their AI steps kept for the gates. */
  async function settingsNow(): Promise<Settings> {
    const settings = await deps.settings.get();
    llmRead = settings.llm;
    return settings;
  }

  // v5 p2-stream
  /** The runs whose frame is about to be told (one plan/ready per burst of answers). */
  const ringing = new Set<string>();
  /** Tells the run's own frame and document that answers it waits for came in: it polls at once. */
  function ready(run: RunRecord): void {
    const tabs = deps.tabs;
    if (tabs === undefined || ringing.has(run.runId)) return;
    ringing.add(run.runId);
    queueMicrotask(() => {
      ringing.delete(run.runId);
      const target = run.documentId === null ? { frameId: run.frameId }
        : { frameId: run.frameId, documentId: run.documentId };
      // The P2 review (security 5): with the keys whose streamed answer's reply was then voided, for review.
      const reviews = deps.runs.memo(run.runId).ai?.takeReviews() ?? [];
      void tabs.sendToFrame(run.tabId, { v: 1, type: 'plan/ready', runId: run.runId,
        ...(reviews.length === 0 ? {} : { reviews: reviews.slice(0, 500) }) }, target).catch(() => undefined);
    });
  }
  // v5 p2-stream end

  // v1.3 B
  /** A read, or `fallback` once KNOWN_FORM_WAIT_MS passed. */
  function waitFor<T>(promise: Promise<T>, fallback: T): Promise<T> {
    const timers = deps.timers;
    return timers === undefined ? promise : within(promise, KNOWN_FORM_WAIT_MS, fallback,
      (ms) => new Promise<void>((resolve) => void timers.after(ms, resolve)));
  }

  /** The person's earlier answers the run knows (module header): its first read's, waited for a short while. */
  async function submittedOf(run: RunRecord): Promise<readonly SubmittedAnswer[]> {
    const memo = deps.runs.memo(run.runId).known;
    if (memo === undefined) return [];
    const first = await waitFor(memo.first, null);
    if (first !== null && memo.merged !== true) {
      memo.merged = true;
      memo.answers.push(...first.answers);
    }
    return [...memo.answers];
  }

  /**
   * The questions a plan leaves open (no write; visible, labelled and enabled; no upload, and no lone box, whose label
   * is often an answer itself: a skill, a language, a place) that TailorIT keeps none of for the job: their keys (their
   * labels normalized, their options' hash) are read once each, at most KNOWN_FIELDS_READS a run, for the person's
   * answers to the same questions on other jobs. So a question the profile fills is never named to TailorIT before the
   * Submit, nor a hidden one, nor one whose key holds any of the person's own profile values (a title, a skill, a
   * place: "years of software engineering experience" names the person's title): no profile value is ever sent but as
   * an AI request's page text. True when that brought an answer. 2026-12-15: nor a skill or role-description question
   * (its answer is the run's resume's, never another job's), and the values screened are the run's profile's (its
   * resume's skills and descriptions) as well as the profile's own. 2026-12-15 (review): nor any question whose answer
   * rests on the run's resume (core/resolver/submitted.ts restsOnResume, as the resolver screens other jobs' answers):
   * 2026-12-16 (review; the lead's D1b), a skill question by its words ("Do you have 3+ years of experience with
   * Kafka?", "Rate your proficiency in SQL") or a box of text the rules do not read in a job's entry; never a
   * question about the work history as a whole or anything else ("How many years have you lived at your current
   * address?", "How many years of experience do you have in total?"), which it still names.
   */
  async function readOpen(run: RunRecord, specs: readonly FieldSpec[], planKeys: readonly FieldKey[],
    output: PlanOutput, profile: Profile, runProfile: Profile): Promise<boolean> {
    const memo = deps.runs.memo(run.runId).known;
    if (memo === undefined || deps.knownForms === undefined || memo.target === null || memo.reads >= KNOWN_FIELDS_READS) {
      return false;
    }
    const first = await waitFor(memo.first, null);
    const kept = new Set((first?.questions ?? []).map((question) => `${question.questionKey}|${question.optionSetHash ?? ''}`));
    const planned = new Set<string>(planKeys);
    const written = new Set<string>(output.writes.map((write) => write.key));
    const rows = new Map(output.results.map((row) => [row.key, row] as const));
    const own = [...new Set([...profileIndex(profile).values, ...profileIndex(runProfile).values])];
    const fresh = specs.flatMap((spec) => {
      const row = rows.get(spec.key);
      if (!planned.has(spec.key) || written.has(spec.key) || row === undefined || row.status === 'blocked'
        || row.provenance !== null || spec.disabled || !checkHoneypot(spec).ok || spec.kind === 'checkbox'
        || restsOnResume(spec, row.category)) return [];
      const named = fieldKeyOf(spec);
      if (named === null) return [];
      const words = canaryWords(named.questionKey);
      if (own.some((value) => words.includes(value))) return [];
      const id = `${named.questionKey}|${named.optionSetHash}`;
      if (kept.has(id) || memo.asked.has(id)) return [];
      memo.asked.add(id);
      return [named];
    });
    if (fresh.length === 0) return false;
    memo.reads += 1;
    const got = await waitFor(deps.knownForms.fields(memo.target, fresh), null);
    if (got === null || got.length === 0) return false;
    memo.answers.push(...got);
    return true;
  }

  /** The run-start AI batch (module header), once per run, at its first plan/request. */
  async function prestart(run: RunRecord, url: string, asked: AskContext): Promise<void> {
    const memo = deps.runs.memo(run.runId).known;
    if (memo === undefined || memo.prestarted || run.dryRun || aiOffFor(run, asked)) return;
    memo.prestarted = true;
    const form = await waitFor(memo.first, null);
    if (form === null || form.questions.length === 0) return;
    const settings = await settingsNow();
    if (!settings.llm.answers) return;
    const specs = knownSpecsOf(form.questions, run.applicationKey.split(':')[0] as Platform);
    if (specs.length === 0) return;
    // 2026-12-15 (the owner: "They will be fetched from resume."): the run's resume chosen first (its drafts'
    // context), so its plan reads that resume's skills and descriptions (factsOf): a question they settle is never
    // asked of the AI.
    const context = await withDraftContext(run, url, { specs, canaries: asked.canaries,
      ...(asked.postingText === undefined ? {} : { postingText: asked.postingText }),
      ...(asked.posting === undefined ? {} : { posting: asked.posting }) });
    const planned = await planOnce(run, url, context, specs.map((spec) => spec.key), true);
    if ('refusal' in planned) return;
    // 2026-12-12 (review): never an item that carries pay context (an expected salary), the sensitive part loaded or
    // not: its context is its field's (the pay period its help asks; with the part not loaded, no target here), and a
    // field of another context never takes the answer (ai-tasks.ts claimable) but asks it again. Its step asks it, once.
    const items = (planned.output.ask?.answers ?? []).filter((item) => item.pay === undefined);
    if (items.length === 0) return;
    // 2026-12-15 (review): a draft context withResume dropped (the plan read no resume) is made again, as any ask's.
    aiOf(run).prefetch?.(items, await withDraftContext(run, url, withResume(context, planned)), settings.llm,
      planned.revision);
  }
  // v1.3 B end

  /** The run's LLM questions and answers, made at its first need. 2026-12-12 (review): its gate shuts once the run is
   *  marked profile-only, and for a kind whose step the settings last read had off (settingsNow), so a batch asked
   *  before is not asked again (its one more ask, its next try after ai_busy). */
  function aiOf(run: RunRecord): RunAi {
    const memo = deps.runs.memo(run.runId);
    memo.ai ??= createRunAi(deps.ai, deps.aiTaskIds.aiTasks(run.applicationKey, run.tabId), deps.core.vocab(),
      () => ready(run), (refusal) => deps.aiNotices?.note(run.tabId, run.runId, refusal), // v2.0 fix wave (REQ-1)
      (kind) => !profileOnly.has(memo) && llmRead?.[STEP_OF[kind]] !== false);
    return memo.ai;
  }

  /** The runs that fill from the profile only (by their memory-only memo, so a run that goes takes its mark with it):
   *  the first request that says noAi marks its run, and every later plan of it, its polls and plans again included,
   *  asks no AI; draft/rewrite is refused (the Phase E review, security MINOR 4). */
  const profileOnly = new WeakSet<RunMemo>();
  const aiOffFor = (run: RunRecord, context: AskContext): boolean => context.noAi === true
    || profileOnly.has(deps.runs.memo(run.runId));

  /**
   * 2026-12-07 (the owner: "job summary for auto-fill should be matched with resume"): the roles of the resume the run
   * attaches for its job, whose summaries its plans fill over the profile's own (core/profile/resume-summaries.ts),
   * whether or not the person chose to apply without it. The run-start batch's plan reads only a resume already chosen.
   * 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
   * profiles. They will be fetched from resume."): its facts, its skills with its roles: the run's only skills and
   * descriptions (runProfileOf); null with none read (no resume, a read that failed for now). The run-start batch chose
   * the resume before it plans (prestart). 2026-12-15 (review): and their digest (ai-tasks.ts factsDigestOf), which
   * names the plan's AI batches beside the resume's id (withResume), so the resume edited under the same id asks again.
   */
  async function factsOf(run: RunRecord, url: string, known?: true):
    Promise<{ resumeId?: string | null; facts: ResumeFacts | null; factsDigest?: string | null }> {
    if (deps.resumeFacts === undefined) return { facts: null };
    const resume = known === true ? deps.runs.memo(run.runId).resume ?? null
      : await deps.chooseResume(run.runId, url).catch(() => null);
    const facts = resume === null ? null : await deps.resumeFacts(run.runId, resume.id).catch(() => null);
    return { resumeId: askedResumeOf(run, resume), facts, factsDigest: factsDigestOf(facts) };
  }

  /**
   * 2026-12-16 (review): the resume a plan's asks name TailorIT: the run's choice; while none can settle (TailorIT's
   * lookup and resume list out of reach), the one the tab names (RunMemo.chosen), so its AI answers from the resume the
   * person chose, never from the profile's, which TailorIT reads for none (draft-facts.ts draftFactsOf); none where the
   * tab names none, or once the choice settled on none. What was asked for it stays once the run settles on it, and goes
   * should it settle on another (resume-choice.ts followAnswers).
   */
  function askedResumeOf(run: RunRecord, resume: { id: string } | null): string | null {
    const memo = deps.runs.memo(run.runId);
    return resume?.id ?? (memo.resume === undefined ? memo.chosen ?? null : null);
  }

  /**
   * One plan of `planKeys` over a scan and its canaries: the sensitive part fetched once per run when the plan needs
   * it (then planned again), and the run's resume attached when it plans a file field.
   */
  async function planOnce(run: RunRecord, url: string, context: AskContext, planKeys: readonly FieldKey[],
    known?: true): Promise<Planned> {
    let loaded = await deps.profiles.get();
    if (!loaded.ok) return { refusal: profileRefusal(loaded.failure) };
    const planned = new Set<string>(planKeys);
    const resume = known !== true && context.specs.some((spec) => spec.kind === 'file' && planned.has(spec.key))
      ? await deps.chooseResume(run.runId, url) : null;
    // 2026-12-07: each role's summary from the resume chosen for the job (2026-12-16, review: the tab's Change, else
    // TailorIT's suggestion, else the profile's resume to attach), attached or not. 2026-12-15: and the skills, never
    // the profile's (runProfileOf).
    const { resumeId: factsResume, facts, factsDigest } = await factsOf(run, url, known);
    // v1.3 B: the person's earlier submitted answers (the run-start batch's plan reads no more than the first read's).
    let submittedAnswers = await submittedOf(run);
    // v3 Phase 3b: "Apply without resume": the resume upload is left for the person, and nothing is attached.
    const tabOf = deps.runs.memo(run.runId).tabId;
    const withoutResume = tabOf !== undefined && deps.withoutResume?.(tabOf, run.applicationKey) === true;
    const ai = aiOf(run);
    const settings = await settingsNow();
    // v1.3 B: the run-start batch's plan reads no cache (it may drop nothing, nor be cached).
    const cache = known === true ? undefined : deps.cache;
    await cache?.ready();
    // The company the frame's address names: a free-text saved answer applies only to its own (Phase 6).
    const company = companyOfUrl(url);
    deps.runs.memo(run.runId).company = company;
    // What the run's lookup knows of the posting: its company and location (the owner's amendments). Memory only.
    // 2026-12-09 (D1, D6): and its posted pay, required years and country (postingOf).
    const job = deps.runs.memo(run.runId).lookup?.job ?? null;
    const posting = job === null ? null : postingOf(job);
    // 2026-12-09 (D1b): pay goes to TailorIT's AI only once the person accepted the notice that says so. 2026-12-10
    // (FIX-1, the privacy review's finding 6): never in an engine-own run whose posting's AI policy is unknown or forbids
    // AI under "Fill from my profile only" (RunMemo.payWithheld).
    // 2026-12-16 (§65): never where the person has the extension decide an expected salary from the profile.
    const salaryFromProfile = salaryFromProfileOf(settings);
    const payToAi = !salaryFromProfile && deps.runs.memo(run.runId).payWithheld !== true && await payToAiOf(deps);
    // The run's cover letter as far as it is known (Phase G): planFrame attaches it once ready.
    const letter = deps.runs.memo(run.runId).letter?.input();
    // Whether the run, or an earlier one of its application, asked TailorIT's AI anything (a task submitted, a cover
    // letter written): its "I did not use AI" attestation is then untrue (the owner's decision of 2026-11-01).
    const aiUsed = ai.used() || deps.runs.memo(run.runId).aiUsed === true || run.letterWritten === true
      || (await deps.aiTaskIds.aiTasks(run.applicationKey, run.tabId).any?.()) === true;
    const plan = (state: PlanSensitiveState, profile: typeof loaded & { ok: true }) => deps.core.planFrame({
      specs: context.specs,
      planKeys,
      canaries: context.canaries,
      profile: deps.core.attachResume(runProfileOf(profile.value.profile, facts), withoutResume ? null : resume),
      sensitiveState: state,
      savedAnswers: profile.value.savedAnswers,
      ...(submittedAnswers.length > 0 ? { submittedAnswers } : {}),
      ...(company === null ? {} : { company }),
      settings,
      vocab: deps.core.vocab(),
      ...(cache === undefined ? {} : { cache }),
      dryRun: run.dryRun,
      now: ymdOf(deps.now()),
      ai: ai.answers,
      ...(context.repeatables === undefined ? {} : { repeatables: context.repeatables }),
      ...(context.revealEdges === undefined ? {} : { revealEdges: context.revealEdges }),
      ...(posting === null ? {} : { posting }),
      // 2026-12-09 (D1): "Keep within the job's posted salary range" (the extension's Settings, off by default).
      ...(keepWithinPostedOf(settings) ? { keepWithinPosted: true } : {}),
      // 2026-12-09 (D1, D1b): an expected salary's figure may be TailorIT's AI's, with its pay context.
      ...(payToAi ? { payToAi: true } : {}),
      // 2026-12-16 (§65): or the extension's own from the profile, as the person chose.
      ...(salaryFromProfile ? { salaryFromProfile: true } : {}),
      ...(aiOffFor(run, context) ? { noAi: true } : {}),
      ...(aiUsed ? { aiUsed: true } : {}),
      ...(context.rewrite === undefined ? {} : { rewrite: context.rewrite }),
      ...(letter === undefined ? {} : { coverLetter: letter }),
      ...(withoutResume ? { withoutResume: true } : {}),
      // 2026-12-11 (the owner): under the person's cover-letter setting "Only when the application requires it"
      // (TailorIT's default), a cover-letter field the form leaves optional takes no letter: none is asked for it.
      ...(profile.value.coverLetters === 'always' ? {} : { lettersOnlyWhenRequired: true }),
      // 2026-12-16 (docs/SPEC-AMENDMENTS.md §64): the person's Advanced settings for the run's platform (Workday,
      // UltiPro, Oracle Cloud): when a skills box and each job's description are written.
      ...fillWhenOf(settings, platformOfRun(run.applicationKey, url)),
      // v5 p2-stream (one round): a question nothing classified asks its category with its answer, while TailorIT
      // answers both (ai-tasks.ts oneRoundUsable).
      ...(deps.ai.oneRoundUsable?.() === false ? {} : { oneRound: true }),
    });
    try {
      const memory = loaded.value.sensitiveState;
      let state: PlanSensitiveState = memory !== 'not-loaded' ? memory
        : run.sensitive === 'not-shared' || run.sensitive === 'unavailable' ? run.sensitive : 'not-loaded';
      let output = plan(state, loaded);
      // v1.3 B: the run-start batch's plan never reads the sensitive part: those questions wait for their step.
      // 2026-12-12 (review): an expected salary waits for its step too, the part loaded or not (prestart).
      if (output.needsSensitive && state === 'not-loaded' && known === true) output = plan('unavailable', loaded);
      if (output.needsSensitive && state === 'not-loaded') {
        const fetched = await deps.profiles.loadSensitive();
        await deps.runs.setSensitive(run.runId, fetched);
        if (fetched === 'loaded') {
          loaded = await deps.profiles.get();
          if (!loaded.ok) return { refusal: profileRefusal(loaded.failure) };
          state = loaded.value.sensitiveState === 'not-loaded' ? 'unavailable' : loaded.value.sensitiveState;
        } else {
          state = fetched;
        }
        output = plan(state, loaded);
      }
      if (output.needsSensitive) throw new Error('the plan still needs the sensitive part');
      // v1.3 B: the questions it leaves open, read for the person's answers on other jobs, then planned again with them
      // (the run-start batch's plan reads only the job's).
      if (known !== true && await readOpen(run, context.specs, planKeys, output, loaded.value.profile,
        runProfileOf(loaded.value.profile, facts))) {
        submittedAnswers = await submittedOf(run);
        output = plan(state, loaded);
        if (output.needsSensitive) throw new Error('the plan still needs the sensitive part');
      }
      if (output.cacheDrops !== undefined) await cache?.drop(output.cacheDrops);
      if (output.cacheCandidates !== undefined && !run.dryRun && known !== true) {
        deps.accepts?.planned(run.applicationKey, output.cacheCandidates);
      }
      return { output, revision: loaded.value.revision,
        ...(factsResume === undefined ? {} : { resumeId: factsResume, factsDigest: factsDigest ?? null }) };
    } catch {
      log('plan.failed', { fields: planKeys.length });
      return { refusal: refuse('internal') };
    }
  }

  /**
   * The context a plan's drafts and answers are asked with (Phase 6; the owner's amendments): the posting text the
   * frame read ('' without it), the lookup's company and job title, and the resume the run attaches. Made once per
   * context. 2026-12-16 (review): while the choice cannot settle, the resume the tab names (askedResumeOf).
   */
  async function withDraftContext(run: RunRecord, url: string, context: AskContext): Promise<AskContext> {
    if (context.draft !== undefined) return context;
    const resume = await deps.chooseResume(run.runId, url);
    const job = deps.runs.memo(run.runId).lookup?.job ?? null;
    return { ...context, draft: { jobText: context.postingText ?? '', company: job?.companyName ?? '',
      jobTitle: job?.title ?? '', resumeId: askedResumeOf(run, resume) } };
  }

  /**
   * A plan's cover-letter uploads (Phase G): the run's letter is asked for once, by the first plan that has one to
   * fill, and they wait for it as keys the frame polls (planned again with this context once it is settled).
   * TailorIT's AI may write it only when the plan says so, the run is no dry run and it is not marked profile-only.
   * 2026-12-12 (review, round 3): read again before each ask that may write (its next try after ai_busy too), with
   * AI-written answers on as the settings last read or stored them.
   * The lookup's job (id, company, title) stays here; without one, the page's own title's names are asked with.
   */
  async function awaitLetter(run: RunRecord, url: string, context: AskContext, output: PlanOutput): Promise<FieldKey[]> {
    const wanted = output.coverLetter;
    if (wanted === undefined || wanted.keys.length === 0 || deps.letters === undefined) return [];
    const memo = deps.runs.memo(run.runId);
    memo.letter ??= createRunLetter(deps.letters, () => void deps.runs.noteLetterWritten(run.runId).catch(() => undefined),
      (refusal) => deps.aiNotices?.note(run.tabId, run.runId, refusal), // v2.0 fix wave (REQ-1)
      // 2026-12-12 (review, round 3): the letter's gate, as planFrame's letterAi reads it: no ask that may write once
      // the run is marked profile-only, or with AI-written answers off since (llmRead).
      () => !profileOnly.has(memo) && llmRead?.drafts !== false);
    if (memo.letter.input() === undefined) {
      const resume = await deps.chooseResume(run.runId, url);
      const job = memo.lookup?.job ?? null;
      memo.letter.ask({
        jobId: job?.id ?? null,
        company: job?.companyName ?? context.posting?.company ?? '',
        jobTitle: job?.title ?? context.posting?.title ?? '',
        jobText: context.postingText ?? '',
        resumeId: askedResumeOf(run, resume), // 2026-12-16 (review): the tab's while none can settle
        generate: wanted.generate && !run.dryRun && !aiOffFor(run, context),
        canaries: context.canaries,
        written: run.letterWritten === true,
      });
    }
    memo.letter.wait(wanted.keys, context, wanted.text === true && !run.dryRun);
    return wanted.keys;
  }

  /**
   * A plan's awaiting keys handed to the run's questions, and those whose answers are in at once (an item never sent)
   * planned again, at most MAX_REPLANS times: the keys planned again take their new rows and writes. Its cover-letter
   * uploads wait for the run's letter (awaitLetter).
   */
  async function withAnswers(run: RunRecord, url: string, asked: AskContext, output: PlanOutput, read: number):
    Promise<{ gathered: Gathered } | { refusal: Answer<never> }> {
    const ai = aiOf(run);
    const settings = await settingsNow();
    // A profile-only request, or any plan of a run marked profile-only since it was asked, asks nothing.
    const llm = aiOffFor(run, asked)
      ? { ...settings.llm, tiebreak: false, classify: false, drafts: false, answers: false } : settings.llm;
    let context = asked;
    const rows = new Map(output.results.map((row) => [row.key, row] as const));
    const writes = new Map(output.writes.map((write) => [write.key, write] as const));
    const savable = new Set<FieldKey>(output.savable ?? []);
    const aiEditable = new Set<FieldKey>(output.aiEditable ?? []);
    let aiAttestation = output.aiAttestation === true;
    let awaiting = [...output.awaiting, ...(await awaitLetter(run, url, asked, output))];
    let asking: readonly FieldKey[] = output.awaiting;
    let ask: PlanAsk | undefined = output.ask;
    let revision = read;
    for (let round = 0; ; round += 1) {
      if (asking.length > 0 && ask !== undefined && (((ask.drafts?.length ?? 0) > 0 && llm.drafts)
        || ((ask.answers?.length ?? 0) > 0 && llm.answers))) {
        context = await withDraftContext(run, url, context);
      }
      if (asking.length > 0 && ask !== undefined) ai.ask(ask, asking, context, llm, revision);
      const ready = awaiting.filter((key) => ai.state(key) === 'done');
      if (ready.length === 0 || round === MAX_REPLANS) break;
      ai.settle(ready);
      const again = await planOnce(run, url, context, ready);
      if ('refusal' in again) return again;
      context = withResume(context, again);
      for (const key of ready) {
        writes.delete(key);
        savable.delete(key);
        aiEditable.delete(key);
      }
      for (const key of again.output.savable ?? []) savable.add(key);
      for (const key of again.output.aiEditable ?? []) aiEditable.add(key);
      if (again.output.aiAttestation === true) aiAttestation = true;
      for (const row of again.output.results) rows.set(row.key, row);
      for (const write of again.output.writes) writes.set(write.key, write);
      const done = new Set<string>(ready);
      awaiting = [...awaiting.filter((key) => !done.has(key)), ...again.output.awaiting,
        ...(await awaitLetter(run, url, context, again.output))];
      asking = again.output.awaiting;
      ask = again.output.ask;
      revision = again.revision;
    }
    // Writes in DOM order, as planFrame gives them.
    const order = new Map(context.specs.map((spec) => [spec.key, spec.domOrder] as const));
    return { gathered: {
      writes: [...writes.values()].sort((a, b) => (order.get(a.key) ?? 0) - (order.get(b.key) ?? 0)),
      results: [...rows.values()],
      awaiting,
      savable: [...rows.keys()].filter((key) => savable.has(key)),
      aiEditable: [...rows.keys()].filter((key) => aiEditable.has(key)),
      ...(aiAttestation ? { aiAttestation: true as const } : {}),
    } };
  }

  /** The answer, checked against PlanAnswerSchema before it leaves. */
  function answerOf(run: RunRecord, gathered: Gathered, persistableCanaries: string[], fields: number):
    Answer<PlanAnswer> {
    const answer = PlanAnswerSchema.safeParse({
      // A dry run plans rows only: nothing that could be written ever reaches the frame.
      writes: run.dryRun ? [] : gathered.writes,
      results: gathered.results,
      awaiting: gathered.awaiting,
      ...(gathered.savable.length > 0 ? { savable: gathered.savable } : {}),
      // A dry run's page offers no Edit with AI.
      ...(gathered.aiEditable.length > 0 && !run.dryRun ? { aiEditable: gathered.aiEditable } : {}),
      ...(gathered.aiAttestation === true ? { aiAttestation: true as const } : {}),
      persistableCanaries,
      ...(gathered.repeatables === undefined ? {} : { repeatables: gathered.repeatables }),
    });
    if (!answer.success) {
      log('plan.failed', { fields, shape: true });
      return refuse('internal');
    }
    log('plan.answered', { fields, writes: answer.data.writes.length, dryRun: run.dryRun,
      awaiting: answer.data.awaiting.length });
    return ok(answer.data);
  }

  return {
    async request(message: PlanRequest, from: FrameRef & { url: string }): Promise<Answer<PlanAnswer>> {
      const run = await deps.runs.find(message.runId, from);
      if (run === null) return refuse('expired');
      if (message.noAi === true) {
        const memo = deps.runs.memo(run.runId);
        if (!profileOnly.has(memo)) log('plan.profile-only');
        profileOnly.add(memo);
      }
      // The schema's strings are the core's branded keys (messaging/schemas.check.ts proves the shapes equal).
      const asked: AskContext = { specs: message.specs as unknown as FieldSpec[], canaries: message.canaries,
        ...(message.repeatables === undefined ? {} : { repeatables: message.repeatables }),
        ...(message.postingText === undefined ? {} : { postingText: message.postingText }),
        ...(message.revealEdges === undefined ? {} : {
          revealEdges: message.revealEdges as unknown as Array<[BaseKey, BaseKey]> }),
        ...(message.noAi === true ? { noAi: true } : {}),
        ...(message.posting === undefined ? {} : { posting: message.posting }) };
      const planKeys = message.planKeys as unknown as FieldKey[];
      // v1.3 B: the run-start AI batch, once, before the step's own questions (module header).
      await prestart(run, from.url, asked);
      const planned = await planOnce(run, from.url, asked, planKeys);
      if ('refusal' in planned) return planned.refusal;
      const context = withEntries(withResume(asked, planned), planned.output);
      const answered = await withAnswers(run, from.url, context, planned.output, planned.revision);
      if ('refusal' in answered) return answered.refusal;
      const { repeatables } = planned.output;
      return answerOf(run, { ...answered.gathered, ...(repeatables === undefined ? {} : { repeatables }) },
        planned.output.persistableCanaries, planKeys.length);
    },

    /**
     * The waiting keys whose answers are in, planned again with what they were asked from; those still waited for stay
     * awaiting; those the run does not know are left out. `expired` when it knows none of them, or not the run.
     */
    async poll(message: PlanPoll, from: FrameRef & { url: string }): Promise<Answer<PlanAnswer>> {
      const run = await deps.runs.find(message.runId, from);
      if (run === null) return refuse('expired');
      // 2026-12-12 (review): the settings read at every poll too, so a step turned off while a batch flies shuts its
      // run's gate (aiOf) within the frame's next poll.
      await settingsNow().catch(() => undefined);
      const { ai, letter } = deps.runs.memo(run.runId);
      const keys = message.keys as unknown as FieldKey[];
      // A key waits for the LLM, or (Phase G) for the run's cover letter.
      const ofLetter = (key: FieldKey) => letter !== undefined && letter.state(key) !== 'unknown';
      const stateOf = (key: FieldKey) => (ofLetter(key) ? letter!.state(key) : ai?.state(key) ?? 'unknown');
      const contextOf = (key: FieldKey) => (ofLetter(key) ? letter!.contextOf(key) : ai?.contextOf(key));
      const known = keys.filter((key) => stateOf(key) !== 'unknown');
      if (known.length === 0) return refuse('expired');
      const gathered: Gathered = { writes: [], results: [], savable: [], aiEditable: [],
        awaiting: known.filter((key) => stateOf(key) === 'waiting') };
      // One plan per context the ready keys were asked from.
      const byContext = new Map<AskContext, FieldKey[]>();
      for (const key of known) {
        const context = contextOf(key);
        if (stateOf(key) !== 'done' || context === undefined) continue;
        byContext.set(context, [...(byContext.get(context) ?? []), key]);
      }
      for (const [context, ready] of byContext) {
        ai?.settle(ready.filter((key) => !ofLetter(key)));
        letter?.settle(ready.filter(ofLetter));
        const planned = await planOnce(run, from.url, context, ready);
        if ('refusal' in planned) return planned.refusal;
        const answered = await withAnswers(run, from.url, withResume(context, planned), planned.output,
          planned.revision);
        if ('refusal' in answered) return answered.refusal;
        gathered.writes.push(...answered.gathered.writes);
        gathered.results.push(...answered.gathered.results);
        gathered.awaiting.push(...answered.gathered.awaiting);
        gathered.savable.push(...answered.gathered.savable);
        gathered.aiEditable.push(...answered.gathered.aiEditable);
        if (answered.gathered.aiAttestation === true) gathered.aiAttestation = true;
      }
      return answerOf(run, gathered, [], keys.length);
    },

    /**
     * Edit with AI (draft/rewrite, module header): the one field planned as a rewrite over the scan the frame sent,
     * the run's earlier draft or answer of it forgotten first. Answered as plan/request is: the field awaiting its
     * draft, which plan/poll then brings. `expired` for a run the worker does not know; refused in a dry run.
     */
    async rewrite(message: DraftRewrite, from: FrameRef & { url: string }): Promise<Answer<PlanAnswer>> {
      const run = await deps.runs.find(message.runId, from);
      if (run === null) return refuse('expired');
      if (run.dryRun) return refuse('bad_message');
      // Edit with AI writes text with the AI: only while AI-written answers are on, and never once the run fills from
      // the profile only (the Phase E review, MINOR 8 and security MINOR 4).
      if (profileOnly.has(deps.runs.memo(run.runId)) || !(await settingsNow()).llm.drafts) {
        log('plan.rewrite-refused');
        return refuse('bad_message');
      }
      const key = message.fieldKey as unknown as FieldKey;
      const instruction = message.instruction?.trim() ?? '';
      const asked: AskContext = { specs: message.specs as unknown as FieldSpec[], canaries: message.canaries,
        ...(message.postingText === undefined ? {} : { postingText: message.postingText }),
        ...(message.revealEdges === undefined ? {} : {
          revealEdges: message.revealEdges as unknown as Array<[BaseKey, BaseKey]> }),
        rewrite: key, ...(instruction === '' ? {} : { instruction }) };
      aiOf(run).forget([key]);
      const planned = await planOnce(run, from.url, asked, [key]);
      if ('refusal' in planned) return planned.refusal;
      const answered = await withAnswers(run, from.url, withResume(asked, planned), planned.output, planned.revision);
      if ('refusal' in answered) return answered.refusal;
      return answerOf(run, answered.gathered, planned.output.persistableCanaries, 1);
    },
  };
}

/** The planner, as index.ts wires it. */
export type Planner = ReturnType<typeof createPlanner>;
