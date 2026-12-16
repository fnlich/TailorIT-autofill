/*
 * "Your autofill information" in the side panel (v3 Phase 3b; docs/ARCHITECTURE.md "v3 Phase 3b"): the person views
 * and edits the autofill profile TailorIT keeps, without leaving the application. The worker is still the only caller
 * of TailorIT:
 * - panel/profile: GET /profile (scope profile:read) and, only when the connection holds profile:sensitive, GET
 *   /profile/sensitive, answered to the side panel, an extension page, for its editor: the person's own data, shown
 *   only there, kept in the panel's memory while the editor is open, never in storage, a log line or a message to a
 *   page. `canWrite` says whether the connection holds profile:write (a connection made before API version 3 does not:
 *   the editor is then read-only and says to connect again).
 * - panel/saveProfile: PUT /profile with the revision the editor loaded, the sensitive part only where the connection
 *   may read and write it (TailorIT answers 403 otherwise). A stale revision is TailorIT's 409 `revision_conflict`
 *   ('conflict': the editor offers to load it again, the person's changes kept on screen), a value TailorIT refuses its
 *   400 ('invalid'). The profile's note, "Anything else we should know?", comes back with the lines TailorIT keeps from
 *   the AI (`anythingElseFlaggedLines`), which the editor names.
 * - Coherence: a save the worker made, or one it may have made (any answer but a refusal before TailorIT), drops the
 *   worker's own profile cache, so the next plan reads the profile as saved; a run in progress reads it at its next
 *   plan. A 409 drops it too: the profile changed elsewhere, so the copy the worker holds is no longer TailorIT's.
 *   Nothing else is cached.
 * - v5 p1-panel (the Phase 1 review, S6): panel/profileCheck reads the profile (never its sensitive part) and answers
 *   only the names of what it lacks (shared/profile-gaps.ts: the set-up view's items, and no work experience or no
 *   education), so the profile never reaches a page's process for the panel's check (the on-page sidebar).
 * - v3.9.2 (TailorIT's plan X-4, X-5; the owner: "if there is no resume, show ... If usage is run all, show ..."): the
 *   check also asks, beside the profile, GET /resumes (whether the account holds none: `resumes`, never a resume's name)
 *   and GET /ai/usage (whether the person's AI use is used up for today, with TailorIT's words: `aiUsedUp`); either one
 *   that could not be read is left out of the answer, never a refusal of the check. An older TailorIT's 404 to
 *   /ai/usage stops that read until the worker restarts. v392 FIX-EXT2 (TailorIT's SP v392 FIXES DX3; the ext review's
 *   LOW-2): a usage read that says it is not used up answers `aiUsedUp: false`, so the panel tells a read from a read
 *   that failed (left out) and keeps its strip through a failure.
 * - 2026-12-06: panel/resumeFacts answers the account's resumes (GET /resumes: each one's id, name and whether it is
 *   the default) and what TailorIT reads from the one asked about, else the default, else the one changed last
 *   (2026-12-07: GET /resumes/:id/facts, its roles, each with its summary, and its skills; GET /profile/seed, which
 *   TailorIT keeps for its own Settings page, is no longer asked). A 403 is `not-allowed`, and the resumes still come.
 *   2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
 *   profiles. They will be fetched from resume."): no page fills the profile from a resume any more (each application
 *   takes the skills and each role's description from the resume chosen for that job, attached or not), so the
 *   Autofill Information dialog and the practice page ask the list alone (`facts: false`): GET /resumes only, and no
 *   role or skill leaves the worker. Nothing is kept or logged.
 * - At most PROFILE_EDIT_LIMIT reads and saves a minute (one key: the side panel is one person's); the check has its
 *   own key under the same limit.
 * No value is ever logged: statuses and counts only.
 */
import {
  AutofillProfileSaveSchema, AutofillSensitiveSaveSchema, cutAtWord, type ExtensionScope,
} from '../contract/tailorit';
import { ok, refuse, type Answer } from '../messaging/envelope';
import type { PageMessage, PanelSaveProfileAnswer, ProfileSaveRefusal, ProfileView } from '../messaging/schemas';
import type { DocumentsAnswer, ProfileCheckAnswer, ResumeFactsAnswer } from '../messaging/page-schemas';
import { log } from '../shared/log';
import { historyGaps, profileGaps } from '../shared/profile-gaps';
import type { createRateLimit } from './locks';
import type { ProfileCache } from './profile-cache';
import type { ServerClient, ServerResult } from './server-client';

/** The editor's reads and saves a minute: a person's pace, and a bound on what a stuck panel could ask. */
export const PROFILE_EDIT_LIMIT = { count: 20, windowMs: 60_000 } as const;

type Of<T extends PageMessage['type']> = Extract<PageMessage, { type: T }>;

/** What the editor's handlers need. */
export interface ProfileEditorDeps {
  server: Pick<ServerClient, 'profile' | 'sensitive' | 'putProfile'>
    & Partial<Pick<ServerClient, 'templates' | 'resumes' | 'aiUsage' | 'resumeFacts'>>; // v3.9.2: resumes and aiUsage
    // (2026-12-07: resumeFacts)
  /** The worker's profile cache: dropped after a save, so plans read the profile as saved. */
  profiles: Pick<ProfileCache, 'drop'>;
  connected(): Promise<boolean>;
  /** The connection's scopes (the token record's). */
  scopes(): Promise<readonly ExtensionScope[]>;
  limit: ReturnType<typeof createRateLimit>;
  /** v5 p1-panel (S6): the account's sign-in address, which an empty profile email stands for; null when not known. */
  accountEmail?(): Promise<string | null>;
}

/** The side panel's "Your autofill information". */
export function createProfileEditor(deps: ProfileEditorDeps) {
  /** v3.9.2: an older TailorIT has no GET /ai/usage (it answered 404): not asked again while this worker lives. */
  let usageMissing = false;

  /** v3.9.2 (X-4): 'none' when the account holds no resume, 'some' when it holds one; undefined when unread. */
  const resumesOf = async (): Promise<ProfileCheckAnswer['resumes']> => {
    const answer = await deps.server.resumes?.();
    if (answer === undefined || !answer.ok) return undefined;
    return answer.value.items.length === 0 ? 'none' : 'some';
  };

  /** v3.9.2 (X-5): TailorIT's words when the person's AI use is used up (null: it said none); v392 FIX-EXT2 (DX3): false
   *  when it said it is not; undefined when it could not be asked. */
  const usageOf = async (): Promise<ProfileCheckAnswer['aiUsedUp']> => {
    if (usageMissing) return undefined;
    const answer = await deps.server.aiUsage?.();
    if (answer === undefined) return undefined;
    if (!answer.ok) {
      if (answer.failure === 'not-found') usageMissing = true;
      return undefined;
    }
    if (!answer.value.usedUp) return false;
    const words = cutAtWord((answer.value.message ?? '').trim(), 400);
    return { message: words === '' ? null : words };
  };

  return {
    /** panel/profile: the profile as TailorIT holds it, for the editor. */
    async read(message: Of<'panel/profile'>): Promise<Answer<ProfileView>> {
      const retry = deps.limit.take('profile');
      if (retry !== null) return { ok: false, error: 'rate_limited', retryAfterSeconds: retry };
      if (!(await deps.connected())) return refuse('not_connected');
      const scopes = await deps.scopes();
      const answer = await deps.server.profile();
      if (!answer.ok) {
        log('profile.editor-read', { status: answer.status ?? 0 });
        return refuse(answer.failure === 'not-connected' || answer.failure === 'unauthorized' ? 'not_connected'
          : answer.failure === 'rate-limited' ? 'rate_limited' : 'unavailable');
      }
      let sensitive: ProfileView['sensitive'] = { state: 'not-shared' };
      // v4 ui: the side panel's completeness check asks for the profile alone (`sensitive: false`): nothing sensitive
      // is read for it.
      if (scopes.includes('profile:sensitive') && message.sensitive !== false) {
        const read = await deps.server.sensitive();
        sensitive = read.ok ? { state: 'shared', value: read.value.sensitive }
          : read.failure === 'forbidden' ? { state: 'not-shared' } : { state: 'unavailable' };
      }
      log('profile.editor-read', { status: 200, sensitive: sensitive.state === 'shared' });
      return ok({ revision: answer.value.revision, profile: answer.value.profile,
        flaggedLines: answer.value.anythingElseFlaggedLines.slice(0, 500), canWrite: scopes.includes('profile:write'),
        sensitive });
    },

    /** 2026-12-06: panel/resumeFacts: the resumes, and the roles and skills of the one asked about; 2026-12-15: the
     *  resumes alone for `facts: false` (module header). */
    async facts(message: Of<'panel/resumeFacts'>): Promise<Answer<ResumeFactsAnswer>> {
      const retry = deps.limit.take('facts');
      if (retry !== null) return ok({ outcome: 'rate-limited' });
      if (!(await deps.connected())) return ok({ outcome: 'not-connected' });
      const list = await deps.server.resumes?.();
      if (list === undefined || !list.ok) {
        log('profile.resume-facts', { status: list === undefined || list.ok ? 0 : list.status ?? 0 });
        return ok({ outcome: list !== undefined && !list.ok && (list.failure === 'not-connected'
          || list.failure === 'unauthorized') ? 'not-connected'
          : list !== undefined && !list.ok && list.failure === 'rate-limited' ? 'rate-limited' : 'unavailable' });
      }
      const items = list.value.items.filter((item) => item.id.length > 0 && item.id.length <= 64).slice(0, 200);
      const resumes = items.map((item) => ({ id: item.id, label: cutAtWord(item.label, 200), isDefault: item.isDefault }));
      // 2026-12-15 (module header): the list alone: no resume is read.
      if (message.facts === false) {
        log('profile.resume-facts', { status: 200, listOnly: true });
        return ok({ outcome: 'ready', resumes });
      }
      // The resume asked about, else the account's default, else the one changed last (as TailorIT's seed chose).
      const latest = items.reduce<(typeof items)[number] | null>((best, item) =>
        best === null || item.updatedAt > best.updatedAt ? item : best, null);
      const wanted = message.resumeId ?? list.value.defaultResumeId ?? latest?.id ?? null;
      const item = items.find((entry) => entry.id === wanted) ?? null;
      const read = item === null ? undefined : await deps.server.resumeFacts?.(item.id);
      let facts: NonNullable<Extract<ResumeFactsAnswer, { outcome: 'ready' }>['facts']>;
      if (item === null) facts = { state: 'unavailable' };
      else if (read === undefined) facts = { state: 'not-allowed' };
      else if (!read.ok) {
        facts = { state: read.failure === 'forbidden' ? 'not-allowed' : read.failure === 'rate-limited' ? 'rate-limited'
          : 'unavailable' };
      } else {
        facts = { state: 'read', source: { resumeId: item.id, label: cutAtWord(item.label, 200) },
          experience: read.value.experience.slice(0, 30), skills: read.value.skills.slice(0, 200) };
      }
      log('profile.resume-facts', { status: read !== undefined && !read.ok ? read.status ?? 0 : 200,
        read: facts.state === 'read' });
      return ok({ outcome: 'ready', resumes, facts });
    },

    /** v5 p1-panel (S6): panel/profileCheck: what the profile lacks, by name only (module header). */
    async check(): Promise<Answer<ProfileCheckAnswer>> {
      const retry = deps.limit.take('check');
      if (retry !== null) return { ok: false, error: 'rate_limited', retryAfterSeconds: retry };
      if (!(await deps.connected())) return refuse('not_connected');
      // v3.9.2: the resumes and the AI usage beside the profile, at once.
      const [answer, resumes, aiUsedUp] = await Promise.all([deps.server.profile(), resumesOf(), usageOf()]);
      if (!answer.ok) {
        log('profile.editor-read', { status: answer.status ?? 0 });
        return refuse(answer.failure === 'not-connected' || answer.failure === 'unauthorized' ? 'not_connected'
          : answer.failure === 'rate-limited' ? 'rate_limited' : 'unavailable');
      }
      const email = (await deps.accountEmail?.()) ?? null;
      return ok({ gaps: profileGaps(answer.value.profile, email), history: historyGaps(answer.value.profile),
        ...(resumes === undefined ? {} : { resumes }), ...(aiUsedUp === undefined ? {} : { aiUsedUp }) });
    },

    /** panel/saveProfile: the editor's save (module header). */
    async save(message: Of<'panel/saveProfile'>): Promise<Answer<PanelSaveProfileAnswer>> {
      const retry = deps.limit.take('profile');
      if (retry !== null) return ok({ outcome: 'rate-limited' });
      if (!(await deps.connected())) return ok({ outcome: 'not-connected' });
      const scopes = await deps.scopes();
      if (!scopes.includes('profile:write')) return ok({ outcome: 'not-allowed' });
      // What TailorIT checks on a save, checked first: a value it would refuse is said at once, and nothing is sent.
      const profile = AutofillProfileSaveSchema.safeParse(message.profile);
      const sensitive = message.sensitive === undefined ? null : AutofillSensitiveSaveSchema.safeParse(message.sensitive);
      if (!profile.success || (sensitive !== null && !sensitive.success)) {
        log('profile.editor-save', { checked: false });
        return ok({ outcome: 'invalid' });
      }
      // The sensitive part only where the connection may read it: TailorIT refuses it otherwise.
      if (sensitive !== null && !scopes.includes('profile:sensitive')) return ok({ outcome: 'not-allowed' });
      const answer = await deps.server.putProfile({ revision: message.revision, profile: profile.data,
        ...(sensitive === null ? {} : { sensitive: sensitive.data! }) });
      // TailorIT may have saved it (an answer that did not read, a time-out): the cache goes either way. A conflict
      // means it changed elsewhere since: the worker's copy is stale, and goes too.
      if (answer.ok || !['not-connected', 'unauthorized', 'forbidden', 'bad-request', 'rate-limited',
        'refused-path'].includes(answer.failure)) deps.profiles.drop();
      if (answer.ok) {
        log('profile.editor-save', { status: 200, flagged: answer.value.anythingElseFlaggedLines.length });
        return ok({ outcome: 'saved', revision: answer.value.revision,
          flaggedLines: answer.value.anythingElseFlaggedLines.slice(0, 500) });
      }
      log('profile.editor-save', { status: answer.status ?? 0 });
      return ok({ outcome: saveRefusalOf(answer) });
    },

    /**
     * v1.4 F (PLAN decision 18): panel/documents, the templates a tailored resume and its letter are written on, for
     * Options' Documents card, the Settings view's and the editor's Documents section: the profile's two choices and
     * TailorIT's lists (GET /profile and GET /templates, scope profile:read). `save` changes those two alone (scope
     * profile:write): on the profile as TailorIT holds it now, read afresh, with its revision (PUT /profile), every other
     * field as read, the email that stands for the account's address saved as '' again (as the editor saves it) and the
     * sensitive part left out (TailorIT keeps it). A template TailorIT does not list is refused before anything is sent.
     */
    async documents(message: Of<'panel/documents'>): Promise<Answer<DocumentsAnswer>> {
      const retry = deps.limit.take('documents');
      if (retry !== null) return ok({ outcome: 'rate-limited' });
      if (!(await deps.connected())) return ok({ outcome: 'not-connected' });
      const scopes = await deps.scopes();
      if (!scopes.includes('profile:read') || deps.server.templates === undefined) return ok({ outcome: 'not-allowed' });
      const [read, list] = await Promise.all([deps.server.profile(), deps.server.templates()]);
      if (!read.ok) {
        log('profile.documents', { status: read.status ?? 0 });
        return ok({ outcome: saveRefusalOf(read) });
      }
      if (!list.ok) {
        log('profile.documents', { status: list.status ?? 0 });
        return ok({ outcome: saveRefusalOf(list) });
      }
      const resumeTemplates = list.value.resumeTemplates.filter((each) => each.id.length > 0 && each.id.length <= 64)
        .slice(0, 100).map((each) => ({ id: each.id, name: cutAtWord(each.name, 120) }));
      const coverLetterTemplates = list.value.coverLetterTemplates
        .filter((each) => each.id.length > 0 && each.id.length <= 64).slice(0, 200)
        .map((each) => ({ id: each.id, name: cutAtWord(each.name, 120), isSystem: each.isSystem }));
      let { profile } = read.value;
      let saved = false;
      if (message.save !== undefined) {
        if (!scopes.includes('profile:write')) return ok({ outcome: 'not-allowed' });
        const { resumeTemplateId, coverLetterTemplateId } = message.save;
        if ((resumeTemplateId !== null && !resumeTemplates.some((each) => each.id === resumeTemplateId))
          || (coverLetterTemplateId !== null && !coverLetterTemplates.some((each) => each.id === coverLetterTemplateId))) {
          return ok({ outcome: 'invalid' });
        }
        const email = (await deps.accountEmail?.()) ?? null;
        const follows = email !== null && email !== ''
          && profile.contact.email.trim().toLowerCase() === email.trim().toLowerCase();
        const checked = AutofillProfileSaveSchema.safeParse({ ...profile,
          contact: follows ? { ...profile.contact, email: '' } : profile.contact,
          documents: { ...profile.documents, resumeTemplateId, coverLetterTemplateId } });
        if (!checked.success) return ok({ outcome: 'invalid' });
        const answer = await deps.server.putProfile({ revision: read.value.revision, profile: checked.data });
        if (answer.ok || !['not-connected', 'unauthorized', 'forbidden', 'bad-request', 'rate-limited',
          'refused-path'].includes(answer.failure)) deps.profiles.drop();
        log('profile.documents', { status: answer.ok ? 200 : answer.status ?? 0, saved: answer.ok });
        if (!answer.ok) return ok({ outcome: saveRefusalOf(answer) });
        profile = answer.value.profile;
        saved = true;
      }
      return ok({ outcome: 'ready', resumeTemplateId: profile.documents.resumeTemplateId ?? null,
        coverLetterTemplateId: profile.documents.coverLetterTemplateId ?? null, resumeTemplates, coverLetterTemplates,
        canWrite: scopes.includes('profile:write'), ...(saved ? { saved: true as const } : {}) });
    },
  };
}

/** What a refused profile call means to the person (panel/saveProfile's and panel/documents' refusals). */
function saveRefusalOf(answer: Extract<ServerResult<unknown>, { ok: false }>): ProfileSaveRefusal {
  if (answer.failure === 'conflict') return 'conflict';
  if (answer.failure === 'bad-request') return 'invalid';
  if (answer.failure === 'forbidden') return 'not-allowed';
  if (answer.failure === 'not-connected' || answer.failure === 'unauthorized') return 'not-connected';
  if (answer.failure === 'rate-limited') return 'rate-limited';
  return 'unavailable';
}

/** The profile editor, as index.ts wires it. */
export type ProfileEditor = ReturnType<typeof createProfileEditor>;
