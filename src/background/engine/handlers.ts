/*
 * The reference's background messages (engine/README.md), answered for the engine's frames (bridge.ts `answer`):
 * - the reference's own handlers that need nothing but the browser (a script in the page's world, a frame read) run as
 *   they were (engine/dist/background.js handleReferenceMessage), but none opens a tab (2026-12-10, the audit's review,
 *   D-1: Dayforce's policy links are refused, and the engine leaves the agreement box for the person);
 * - everything its handlers asked its backend is answered from TailorIT through the worker's own client, at the
 *   extension's TailorIT origin (never the reference's): the autofill information and each fill's answers (the person's
 *   profile, answerer.ts), the resume and cover letter files, the searches (search.ts);
 * - its credits, telemetry, attribution and job-tracking calls answer as a backend that has nothing to say would
 *   (TailorIT has no credits; the extension's own submission recording stays its own).
 * An unknown name answers null, as a handler that found nothing did.
 */
import { fillChoicesProfile, runProfileOf, type ResumeFacts } from '../../core/profile/resume-summaries';
import type { Profile } from '../../core/types/profile';
import type { PlatformFillChoices } from '../../core/types/settings';
import { log } from '../../shared/log';
import { toBase64 } from '../bytes';
import { fetchLetter, type LetterDeps } from '../cover-letters';
import type { ProfileCache } from '../profile-cache';
import type { ServerClient } from '../server-client';
import type { AnswerRun, EngineRule } from './answerer';
import type { EngineFrom } from './bridge';
import { resolveOperation, type PageSearch, type SearchDeps } from './search';
import { autofillInfoOf, jobSiteEmail, type CountryName } from './structured';

/** What the engine's fill of one frame knows (service.ts): its run, and the posting and resume it is for. */
export interface EngineRunInfo {
  answer: AnswerRun;
  jobId: number | null;
  resumeId: string | null;
  /** 2026-12-15: the person chose "Apply without resume" for the run's application: no resume file is served (the
   *  letter is still the chosen resume's, as a content run's is). */
  withoutResume?: true;
  company: string;
  jobTitle: string;
  jobText: string;
}

export interface EngineHandlerDeps {
  /** The reference's own browser-only handlers (engine/dist/background.js); absent where the bundle is not built. */
  reference?(name: string, body: unknown, sender: unknown): Promise<{ handled: false } | { handled: true; data: unknown }>;
  profiles: Pick<ProfileCache, 'get'>;
  server: Pick<ServerClient, 'resumeFile' | 'coverLetterFile' | 'coverLetterText'>;
  letters: LetterDeps;
  countryName: CountryName;
  search: SearchDeps;
  /** What the asking frame can search itself (page-search.ts pageSearchOf): Rippling's Google Places, and a site's
   *  same-origin search with the page's cookies where the worker's own fails. Absent: the worker's searches alone. */
  pageSearch?(from: EngineFrom): PageSearch;
  clientSearch: { step(body: unknown): Record<string, unknown> };
  /** The frame's engine run (null: none, as for a message from a frame between runs). */
  runOf(from: EngineFrom): EngineRunInfo | null;
  /** 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
   *  profiles. They will be fetched from resume."): the facts of the resume the asking frame's run chose now (a frame
   *  with no run of its own: its tab's run's). Absent, or null: none (no skills, every description left empty). */
  factsOf?(from: EngineFrom): Promise<ResumeFacts | null>;
  /** 2026-12-16 (docs/SPEC-AMENDMENTS.md §64): the person's Advanced settings for the asking frame's platform (when the
   *  skills box and each job's description are filled). The autofill information carries them (`fillWhen`) and drops
   *  what they leave to the person (fillChoicesProfile). Absent, or null: none, everything as before. */
  fillChoicesOf?(from: EngineFrom): Promise<PlatformFillChoices | null>;
  /** Answers a fill's rules (answerer.ts answerRules, bound to the worker's planner). */
  answerRules(run: AnswerRun, rules: readonly EngineRule[]):
    Promise<{ fill_data_list: Array<{ name: string; value: unknown }>; profile_data: Record<string, unknown> }>;
  /** 2026-12-09 (password FX1, iCIMS FX4): the Sign-up Information email, in the clear ('' with none saved; never the
   *  password). Given, the autofill information's registration email is the job site's (structured.ts jobSiteEmail:
   *  this email, else the profile's); absent, it is '' and the fillers type none. */
  registrationEmail?(): Promise<string>;
}

/** The reference backend's HTTP statuses its fillers read (enums/http.js HTTP_STATUS_CODES). */
const HTTP = { forbidden: 403, serverError: 500 } as const;
/** The file kinds TailorIT names (X-TailorIT-File-Kind) and their MIME types. */
const MIME: Record<string, string> = { pdf: 'application/pdf', doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
/** The site token a filler sends back with each fill (the reference's per-site credit token; TailorIT has none). */
export const ENGINE_SITE_TOKEN = 'tailorit';

/** Messages that report to the reference's backend: answered as a success that changes nothing. */
const ACKNOWLEDGED = new Set(['saveSubmitStatus', 'updateAutofillSection', 'postEventSubmit', 'markAtsJobApplied',
  'postAutofillAnswerPairAttributed', 'reportAutofillFirstUseAttribution', 'flushAutofillInstallAttribution',
  'acceptAutofillInstallAttribution', 'postExternalJobImport', 'saveSignupInformation', 'trackEvent', 'track']);

const record = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : '');

function dataUrl(bytes: Uint8Array, kind: string | null): string {
  return `data:${MIME[kind ?? 'pdf'] ?? MIME.pdf};base64,${toBase64(bytes)}`;
}

/**
 * 2026-12-10 (the audit's S6-05): the placeholder options the reference's background took out of every fill's rules
 * before its backend read them (its api/autoFill.js, through engine/src/core/autofill-options.ts
 * sanitizeAutofillRequestOptions, which the engine holds but never calls), as its default filter lists them
 * (engine/src/constants/core.ts DEFAULT_AUTOFILL_OPTION_FILTER_CONFIG.excludedValues; handlers.test.ts holds the two
 * alike). A select whose only option is "Select option" is asked as having none, so the planner searches its answer.
 */
export const PLACEHOLDER_OPTIONS: ReadonlySet<string> = new Set(['', 'select', 'select one', 'select option',
  'select an option', 'select a option', 'please select', 'please select one', 'please select option',
  'please select an option', 'please select a option', 'choose', 'choose one', 'choose option', 'choose an option',
  'choose a option', 'please choose', 'please choose one', 'please choose option', 'please choose an option',
  'please choose a option', 'yesno']);

/** An option as the reference's filter read it (autofill-options.ts normalizeOptionValue): its edge dashes, dots and
 *  spaces cut, its spaces one, in lower case. */
function optionKey(option: string): string {
  return option.normalize('NFKC').trim().replace(/^[\s\-–—.]+|[\s\-–—.]+$/g, '').replace(/\s+/g, ' ')
    .toLowerCase();
}

/** The reference's withCheckboxTitleOption, which its filter ran on each rule it cleaned: a checkbox rule with no
 *  options, or only blank ones, offers its label (as engine/src/utils/field-label.ts formatFieldLabelForDisplay shows
 *  it) as its one option. */
function withTitleOption(rule: Record<string, unknown>): Record<string, unknown> {
  if (rule.type !== 'checkbox' || typeof rule.label !== 'string') return rule;
  const label = rule.label.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').replace(/(?:\s*\*)+\s*$/g, '').trim();
  const options = rule.options;
  const blank = options === undefined || options === null || (Array.isArray(options)
    && options.every((option) => typeof option === 'string' && option.trim() === ''));
  return label !== '' && blank ? { ...rule, options: [label] } : rule;
}

/** A rule as the reference's filter sent it (autofill-options.ts sanitizeFieldOptions): its placeholder options out,
 *  and its child rules' (an education or employment rule's `options`) the same way. */
export function withoutPlaceholderOptions(rule: unknown): unknown {
  if (rule === null || typeof rule !== 'object' || Array.isArray(rule)) return rule;
  const fields = rule as Record<string, unknown>;
  return withTitleOption(Array.isArray(fields.options) ? { ...fields, options: fields.options
    .filter((option: unknown) => typeof option !== 'string' || !PLACEHOLDER_OPTIONS.has(optionKey(option)))
    .map(withoutPlaceholderOptions) } : fields);
}

/** The reference's iCIMS step continuation (engine/src/background/icims-tab-continuation.ts), which its filler arms as
 *  Continue is pressed and the next document's filler resumes. */
const ICIMS_TAB_CONTINUATION = 'icimsTabContinuation';
/** The frames whose run the worker remembers (the last ones heard), for the continuation's guard. */
const REMEMBERED_FRAMES = 200;

export function createEngineHandlers(deps: EngineHandlerDeps) {
  /** The profile now, with each role's summary from the resume the asking frame's run attaches (2026-12-07);
   *  2026-12-15: and its skills, never the profile's own (runProfileOf). */
  async function profileNow(from: EngineFrom): Promise<Profile | null> {
    const loaded = await deps.profiles.get();
    if (!loaded.ok) return null;
    const facts = deps.factsOf === undefined ? null : await deps.factsOf(from).catch(() => null);
    return runProfileOf(loaded.value.profile, facts);
  }

  /** 2026-12-16 (§64): the person's Advanced settings for the frame's platform; null where none applies. */
  async function choicesNow(from: EngineFrom): Promise<PlatformFillChoices | null> {
    return deps.fillChoicesOf === undefined ? null : await deps.fillChoicesOf(from).catch(() => null);
  }

  /** The autofill information in the reference's shape, with the job site's email (registrationEmail). */
  async function autofillInfoNow(profile: Profile) {
    const signup = deps.registrationEmail === undefined ? null : await deps.registrationEmail().catch(() => '');
    return autofillInfoOf(profile, deps.countryName, signup === null ? '' : jobSiteEmail(signup, profile));
  }

  /** The resume a frame's fill uploads: the one it names, else its run's; 2026-12-15: none where the person chose
   *  "Apply without resume" for the run's application. */
  function uploadOf(from: EngineFrom, named: string): string {
    const run = deps.runOf(from);
    return run?.withoutResume === true ? '' : named || (run?.resumeId ?? '');
  }

  async function resumeBlob(id: string): Promise<{ base64URL: string; extension: string }> {
    if (id === '' || id.length > 64) return { base64URL: '', extension: '' };
    const file = await deps.server.resumeFile(id);
    if (!file.ok || file.value.bytes.length === 0) {
      log('engine.resume-unavailable');
      return { base64URL: '', extension: '' };
    }
    return { base64URL: dataUrl(file.value.bytes, file.value.kind), extension: file.value.kind ?? 'pdf' };
  }

  /** 2026-12-11 (the owner): whether the person's cover-letter setting in TailorIT is "Always" (the profile's
   *  documents.coverLetters); else, or when the profile cannot be read, TailorIT's default, "Only when the application
   *  requires it". */
  async function lettersAlways(): Promise<boolean> {
    const loaded = await deps.profiles.get();
    return loaded.ok && loaded.value.coverLetters === 'always';
  }

  /** The person's cover letter for the run's posting: TailorIT's, written now when `generate`. */
  async function letterOf(run: EngineRunInfo | null, generate: boolean):
    Promise<{ coverLetterId: string; coverLetterName: string; markdown: string } | null> {
    if (run === null) return null;
    const result = await fetchLetter(deps.letters, { jobId: run.jobId, company: run.company, jobTitle: run.jobTitle,
      jobText: run.jobText, resumeId: run.resumeId, generate, canaries: [] }, () => true, { waitOnLimit: true });
    if (result.state !== 'ready') return null;
    const words = await deps.server.coverLetterText(result.letterId);
    return { coverLetterId: result.letterId, coverLetterName: 'Cover Letter',
      markdown: words.ok ? words.value.text : '' };
  }

  const handlers: Record<string, (body: Record<string, unknown>, from: EngineFrom) => Promise<unknown>> = {
    async getAutofillInfo(body, from) {
      const profile = await profileNow(from);
      if (profile === null) return null;
      // 2026-12-16 (§64): the person's Advanced settings for the frame's platform, and what they leave out.
      const choices = await choicesNow(from);
      const data = { ...await autofillInfoNow(fillChoicesProfile(profile, choices)),
        ...(choices === null ? {} : { fillWhen: { skills: choices.skills, descriptions: choices.descriptions } }) };
      return body.withAutoUpdate === true ? { data, autoUpdate: true, revision: null } : data;
    },
    async getGptResults(body, from) {
      const run = deps.runOf(from);
      if (run === null) return { data: { HTTP_STATUS: HTTP.forbidden } };
      const params = record(body.params);
      // 2026-12-10 (S6-05): without the placeholder options, as the reference's background sent them.
      const rules = Array.isArray(params.elements) ? params.elements.map(withoutPlaceholderOptions)
        .filter((rule): rule is EngineRule => rule !== null && typeof rule === 'object') : [];
      try {
        return { data: await deps.answerRules(run.answer, rules) };
      } catch (error) {
        const message = error instanceof Error ? error.message : '';
        return { data: { HTTP_STATUS: /not_connected|expired/.test(message) ? HTTP.forbidden : HTTP.serverError } };
      }
    },
    async getAutofillConfig() {
      // The reference's streamed answers need its backend's stream: off, so every fill asks getGptResults (and since
      // 2026-12-10 the engine never streams whatever this says: engine/src/fill/methods/answer.ts).
      return { autofillStreamEnabled: false };
    },
    async getSiteRules() {
      // 2026-12-10 (the audit's S6-06): the reference's remote site rules are left out (engine/README.md "Deliberately
      // left out"): its built-in rules are the ones a filler reads. Answered as its backend with none would.
      return null;
    },
    async getSiteToken(body) {
      return body.includeStatus === true ? { token: ENGINE_SITE_TOKEN } : ENGINE_SITE_TOKEN;
    },
    async getResumeBlob(body, from) {
      return resumeBlob(uploadOf(from, text(body.resumeId)));
    },
    async getBaseResumeBlob(body, from) {
      const blob = await resumeBlob(uploadOf(from, text(body.resumeId)));
      return { base64URL: blob.base64URL };
    },
    async getTailorResumeBlob(_body, from) {
      // A tailored resume is TailorIT's resume file too: the run's.
      const blob = await resumeBlob(uploadOf(from, ''));
      return { base64URL: blob.base64URL };
    },
    async getCoverLetterBlob(body) {
      const id = text(body.coverLetterId);
      if (id === '' || id.length > 64) return { base64URL: '' };
      const file = await deps.server.coverLetterFile(id);
      return { base64URL: file.ok && file.value.bytes.length > 0 ? dataUrl(file.value.bytes, file.value.kind ?? 'pdf') : '' };
    },
    async generateAutofillCoverLetter(body, from) {
      // 2026-12-11 (the owner: "If Coverletter settings is just Only when the application requires it and coverletter
      // on application is optional, should not make the coverletter and don't have to upload it"): under that setting,
      // an ask for cover-letter boxes the form leaves all optional (it names none `required`: engine/src/fill/methods/
      // cover-letter.ts startAutofillCoverLetterRequest) is answered with no letter, and TailorIT is not asked: none is
      // written, and the engine leaves the boxes empty, as the planner leaves them (core/plan/frame.ts optionalLetter).
      if (body.required !== true && !(await lettersAlways())) return { data: null };
      const letter = await letterOf(deps.runOf(from), true);
      return letter === null ? { data: null, error: { HTTP_STATUS: HTTP.serverError } } : { data: letter };
    },
    async getCurrentCoverLetter(_body, from) {
      return letterOf(deps.runOf(from), false);
    },
    async resolveAutofillOperation(body, from) {
      return resolveOperation(deps.search, body.operation, deps.pageSearch?.(from));
    },
    async resolveAutofillClientSearchStep(body) {
      return deps.clientSearch.step(body);
    },
    async getCreditsLeft() {
      return { credits: Number.MAX_SAFE_INTEGER, balance: Number.MAX_SAFE_INTEGER, subscribed: true };
    },
    async getCreditSwitchStatus() {
      return { enabled: false };
    },
    async getUserProfile(_body, from) {
      const profile = await profileNow(from);
      if (profile === null) return { data: { userStage: null, userProfile: null } };
      // 2026-12-16 (§64): without what the person's Advanced settings leave to them, as the autofill information.
      const shown = fillChoicesProfile(profile, await choicesNow(from));
      return { data: { userStage: { logined: true }, userProfile: { step: 5, profile: await autofillInfoNow(shown) } } };
    },
  };

  /** The run each frame's document was last heard in (by tab and frame), the latest last. */
  const lastRuns = new Map<string, { documentId: string | undefined; runId: string }>();
  /** The run that armed each tab's iCIMS continuation (null: none known), by tab. */
  const continuationRuns = new Map<number, string | null>();

  /** The run of the asking frame's document: its run now, else the one it was last heard in (a Continue pressed after
   *  its step's fill ended). */
  function runIdOf(from: EngineFrom): string | null {
    const key = `${from.tabId}:${from.frameId}`;
    const now = deps.runOf(from)?.answer.runId;
    if (now !== undefined) {
      lastRuns.delete(key);
      lastRuns.set(key, { documentId: from.documentId, runId: now });
      const oldest = lastRuns.keys().next();
      if (lastRuns.size > REMEMBERED_FRAMES && !oldest.done) lastRuns.delete(oldest.value);
      return now;
    }
    const last = lastRuns.get(key);
    return last !== undefined && last.documentId === from.documentId ? last.runId : null;
  }

  /** The sender the reference's handlers read (2026-12-10, S4-05: as Chrome's MessageSender gave it to them): the tab
   *  with its window and its top address (the frame's where Chrome said none), the frame, its document and address.
   *  The bundle adds the extension's id (handleReferenceMessage). */
  function senderOf(from: EngineFrom) {
    return { tab: { id: from.tabId, ...(from.windowId === undefined ? {} : { windowId: from.windowId }),
      url: from.tabUrl ?? from.url }, frameId: from.frameId, documentId: from.documentId, url: from.url };
  }

  /**
   * The reference's iCIMS continuation, with one guard (2026-12-10, the audit's S4-06): a continuation is resumed only
   * by the run that armed it. The reference also forgot one at the person's own navigation (a reload, back or forward,
   * an address typed: its webNavigation.onCommitted, which the engine's stand-in never fires) and at a fresh Autofill;
   * here one armed by an earlier run, or before the worker started, is never resumed alongside the run's own fill of the
   * step (since tab.url is the tab's top address, S4-05, a packet's peek could otherwise pass), and is forgotten. Each
   * document begins its own run (run/begin), so only a step drawn in the arming document resumes, as the reference's own
   * checks let it; a new document's step is the run's own fill's, as before S4-05.
   */
  async function tabContinuation(rawBody: unknown, from: EngineFrom,
    reference: NonNullable<EngineHandlerDeps['reference']>) {
    const action = record(rawBody).action;
    const runId = runIdOf(from);
    const sender = senderOf(from);
    if ((action === 'peek' || action === 'consume') && (runId === null || continuationRuns.get(from.tabId) !== runId)) {
      continuationRuns.delete(from.tabId);
      await reference(ICIMS_TAB_CONTINUATION, { action: 'cancel' }, sender).catch(() => undefined);
      return { handled: true as const, data: { success: false, reason: 'no-intent' } };
    }
    const answered = await reference(ICIMS_TAB_CONTINUATION, rawBody, sender);
    const success = answered.handled && record(answered.data).success === true;
    if (action === 'arm' && success) continuationRuns.set(from.tabId, runId);
    if (action === 'cancel' || (action === 'consume' && success)) continuationRuns.delete(from.tabId);
    return answered;
  }

  return async function answer(name: string, rawBody: unknown, from: EngineFrom): Promise<unknown> {
    const body = record(rawBody);
    runIdOf(from);
    const own = handlers[name];
    if (own !== undefined) return own(body, from);
    if (deps.reference !== undefined) {
      const answered = name === ICIMS_TAB_CONTINUATION ? await tabContinuation(rawBody, from, deps.reference)
        : await deps.reference(name, rawBody, senderOf(from));
      if (answered.handled) return answered.data;
    }
    if (ACKNOWLEDGED.has(name)) return { success: true };
    log('engine.unanswered');
    return null;
  };
}
