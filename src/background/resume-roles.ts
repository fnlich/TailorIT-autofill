/*
 * 2026-12-07 (the owner: "each job summary on work experience should be fetched from resume. Because resume is
 * different for every jobs, so job summary for auto-fill should be matched with resume"): the roles of the resume a run
 * attaches for its job (resume-choice.ts), as TailorIT reads them (GET /resumes/:id/facts), for the run's roles'
 * summaries (core/profile/resume-summaries.ts). The planner and the engine both read them.
 *
 * 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
 * profiles. They will be fetched from resume."): the run's resume's facts, its roles (each with its summary, and its
 * id, dates and whether it is current, for matching) and its skills, are the only source of the run's skills and
 * roles' descriptions (resume-summaries.ts runProfileOf). The resume is the one the run's chooser names, also where the
 * person applies without attaching it.
 *
 * Read once per run and resume: the read (or the read under way) is kept in the run's memory-only memo, so frames
 * planning at once share one, and a Change of resume reads the new one. 2026-12-15: only TailorIT's answer is kept, its
 * facts or its word that there are none (an unknown resume's 404, a resume it has not read: 200 with nothing, a token
 * without resumes:read); a read that failed for now (offline, a timeout, 429, a 5xx, another API version, an answer the
 * contract refuses) gives the plan no facts, and a later plan reads again, at most FACTS_TRIES reads per run and
 * resume, FACTS_RETRY_MS apart. Nothing read across a token change is kept or used (the memo's facts go with the token,
 * runs.ts). The log says a status and how many roles and skills, never a role, a skill or a word of a resume.
 */
import { runProfileOf, type ResumeFacts } from '../core/profile/resume-summaries';
import type { Profile } from '../core/types/profile';
import { log } from '../shared/log';
import type { RunFacts, RunMemo, RunRegistry } from './runs';
import type { ServerClient, ServerFailure } from './server-client';

/** 2026-12-15: at most this many reads of one resume's facts per run (the first, and those after a failure). */
export const FACTS_TRIES = 3;
/** 2026-12-15: a read after a failure begins at least this long after the failed one began. */
export const FACTS_RETRY_MS = 5_000;

/** 2026-12-15: the failures TailorIT may answer otherwise a moment later, after which the facts are read again. Any
 *  other (404, 403, 400, an id refused before any request) is its answer: none. */
const PASSING: ReadonlySet<ServerFailure> = new Set<ServerFailure>(['not-connected', 'unauthorized', 'version-mismatch',
  'rate-limited', 'server-error', 'unreachable', 'timeout', 'bad-answer']);

/** No facts: TailorIT's word that the resume has none. */
const NONE: ResumeFacts = { roles: [], skills: [] };

/** What reading a run's resume facts needs. */
export interface ResumeFactsDeps {
  server: Pick<ServerClient, 'resumeFacts'>;
  runs: Pick<RunRegistry, 'memo'>;
  /** 2026-12-15: the worker's clock, for FACTS_RETRY_MS. */
  now(): number;
  /** The token keeper's generation (auth.ts): what was read across a change is dropped. */
  generation?(): number;
}

/** The facts of resume `resumeId` for run `runId`; null when none were read (a read that failed for now). */
export type ResumeFactsReader = (runId: string, resumeId: string) => Promise<ResumeFacts | null>;

/** 2026-12-15: the facts a run's memo keeps (TailorIT's answer), read at once; null while none are kept. */
export function factsKept(memo: RunMemo): ResumeFacts | null {
  return memo.facts?.state === 'kept' ? memo.facts.kept ?? null : null;
}

/** 2026-12-15: the profiles the tab's runs of an application fill with (their resumes' facts kept), for a check of
 *  stored canaries against every value a run may write (runstate-store.ts). */
export function runProfilesOf(runs: Pick<RunRegistry, 'memosOf'>, profile: Profile, tabId: number,
  applicationKey: string): Profile[] {
  return runs.memosOf(tabId, applicationKey).flatMap((memo) => {
    const facts = factsKept(memo);
    return facts === null ? [] : [runProfileOf(profile, facts)];
  });
}

export function createResumeFacts(deps: ResumeFactsDeps): ResumeFactsReader {
  /** One read: the facts and whether they are TailorIT's answer, to keep. */
  async function read(resumeId: string): Promise<{ facts: ResumeFacts | null; kept: boolean }> {
    const generation = deps.generation?.() ?? 0;
    // A client without the route (a test double) has none to read, as a TailorIT without it answers.
    if (deps.server.resumeFacts === undefined) return { facts: NONE, kept: true };
    const answer = await deps.server.resumeFacts(resumeId).catch(() => null);
    if ((deps.generation?.() ?? 0) !== generation) return { facts: null, kept: false };
    const kept = answer !== null && (answer.ok || !PASSING.has(answer.failure));
    log('resume.roles', { status: answer === null ? 0 : answer.ok ? 200 : answer.status ?? 0, kept,
      roles: answer?.ok === true ? answer.value.experience.length : 0,
      skills: answer?.ok === true ? answer.value.skills.length : 0 });
    if (answer === null || !answer.ok) return { facts: kept ? NONE : null, kept };
    return { kept, facts: { skills: [...answer.value.skills],
      roles: answer.value.experience.map(({ id, company, title, startDate, endDate, current, description }) =>
        ({ id, company, title, startDate, endDate, current, description })) } };
  }

  return (runId, resumeId) => {
    const memo = deps.runs.memo(runId);
    const held = memo.facts?.resumeId === resumeId ? memo.facts : undefined;
    if (held !== undefined && (held.state !== 'failed' || held.tries >= FACTS_TRIES
      || deps.now() - held.at < FACTS_RETRY_MS)) return held.read;
    const entry: RunFacts = { resumeId, state: 'reading', tries: (held?.tries ?? 0) + 1, at: deps.now(),
      read: Promise.resolve(null) };
    entry.read = read(resumeId).then(({ facts, kept }) => {
      entry.state = kept ? 'kept' : 'failed';
      if (kept && facts !== null) entry.kept = facts;
      return facts;
    });
    memo.facts = entry;
    return entry.read;
  };
}
