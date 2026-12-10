/*
 * The reference's background messages (engine/README.md), answered for the engine's frames (bridge.ts `answer`):
 * - the reference's own handlers that need nothing but the browser (a script in the page's world, a frame read, a tab
 *   opened) run as they were (engine/dist/background.js handleReferenceMessage);
 * - everything its handlers asked its backend is answered from TailorIT through the worker's own client, at the
 *   extension's TailorIT origin (never the reference's): the autofill information and each fill's answers (the person's
 *   profile, answerer.ts), the resume and cover letter files, the searches (search.ts);
 * - its credits, telemetry, attribution and job-tracking calls answer as a backend that has nothing to say would
 *   (TailorIT has no credits; the extension's own submission recording stays its own).
 * An unknown name answers null, as a handler that found nothing did.
 */
import { withResumeSummaries, type ResumeRole } from '../../core/profile/resume-summaries';
import type { Profile } from '../../core/types/profile';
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
  /** 2026-12-07: the roles of the run's resume, whose summaries the run fills (resume-roles.ts). */
  roles?: readonly ResumeRole[];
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

export function createEngineHandlers(deps: EngineHandlerDeps) {
  /** The profile now, with each role's summary from the resume the asking frame's run attaches (2026-12-07). */
  async function profileNow(from: EngineFrom): Promise<Profile | null> {
    const loaded = await deps.profiles.get();
    return loaded.ok ? withResumeSummaries(loaded.value.profile, deps.runOf(from)?.roles) : null;
  }

  /** The autofill information in the reference's shape, with the job site's email (registrationEmail). */
  async function autofillInfoNow(profile: Profile) {
    const signup = deps.registrationEmail === undefined ? null : await deps.registrationEmail().catch(() => '');
    return autofillInfoOf(profile, deps.countryName, signup === null ? '' : jobSiteEmail(signup, profile));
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
      const data = await autofillInfoNow(profile);
      return body.withAutoUpdate === true ? { data, autoUpdate: true, revision: null } : data;
    },
    async getGptResults(body, from) {
      const run = deps.runOf(from);
      if (run === null) return { data: { HTTP_STATUS: HTTP.forbidden } };
      const params = record(body.params);
      const rules = Array.isArray(params.elements) ? params.elements.filter((rule): rule is EngineRule =>
        rule !== null && typeof rule === 'object') : [];
      try {
        return { data: await deps.answerRules(run.answer, rules) };
      } catch (error) {
        const message = error instanceof Error ? error.message : '';
        return { data: { HTTP_STATUS: /not_connected|expired/.test(message) ? HTTP.forbidden : HTTP.serverError } };
      }
    },
    async getAutofillConfig() {
      // The reference's streamed answers need its backend's stream: off, so every fill asks getGptResults.
      return { autofillStreamEnabled: false };
    },
    async getSiteToken(body) {
      return body.includeStatus === true ? { token: ENGINE_SITE_TOKEN } : ENGINE_SITE_TOKEN;
    },
    async getResumeBlob(body, from) {
      return resumeBlob(text(body.resumeId) || (deps.runOf(from)?.resumeId ?? ''));
    },
    async getBaseResumeBlob(body, from) {
      const blob = await resumeBlob(text(body.resumeId) || (deps.runOf(from)?.resumeId ?? ''));
      return { base64URL: blob.base64URL };
    },
    async getTailorResumeBlob(_body, from) {
      // A tailored resume is TailorIT's resume file too: the run's.
      const blob = await resumeBlob(deps.runOf(from)?.resumeId ?? '');
      return { base64URL: blob.base64URL };
    },
    async getCoverLetterBlob(body) {
      const id = text(body.coverLetterId);
      if (id === '' || id.length > 64) return { base64URL: '' };
      const file = await deps.server.coverLetterFile(id);
      return { base64URL: file.ok && file.value.bytes.length > 0 ? dataUrl(file.value.bytes, file.value.kind ?? 'pdf') : '' };
    },
    async generateAutofillCoverLetter(_body, from) {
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
      return { data: { userStage: { logined: true }, userProfile: { step: 5, profile: await autofillInfoNow(profile) } } };
    },
  };

  return async function answer(name: string, rawBody: unknown, from: EngineFrom): Promise<unknown> {
    const body = record(rawBody);
    const own = handlers[name];
    if (own !== undefined) return own(body, from);
    if (deps.reference !== undefined) {
      // The bundle adds the extension's id (handleReferenceMessage).
      const sender = { tab: { id: from.tabId, url: from.url }, frameId: from.frameId, documentId: from.documentId,
        url: from.url };
      const answered = await deps.reference(name, rawBody, sender);
      if (answered.handled) return answered.data;
    }
    if (ACKNOWLEDGED.has(name)) return { success: true };
    log('engine.unanswered');
    return null;
  };
}
