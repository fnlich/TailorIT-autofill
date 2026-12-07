/*
 * 2026-12-07 (the owner: "each job summary on work experience should be fetched from resume. Because resume is
 * different for every jobs, so job summary for auto-fill should be matched with resume"): the roles of the resume a run
 * attaches for its job (resume-choice.ts), as TailorIT reads them (GET /resumes/:id/facts), for the run's roles'
 * summaries (core/profile/resume-summaries.ts). The planner and the engine both read them.
 *
 * Asked once per run and resume: the answer (or the ask under way) is kept in the run's memory-only memo, so frames
 * planning at once share one ask, and a Change of resume mid-run asks for the new one. A read that fails (offline, a
 * TailorIT without the route, an upload TailorIT has not read yet) is no roles: the run fills the profile's own
 * summaries. Nothing read across a token change is kept or used (the memo's roles go with the token, runs.ts). The log
 * says a status and how many roles, never a role or a word of a resume.
 */
import type { ResumeRole } from '../core/profile/resume-summaries';
import { log } from '../shared/log';
import type { RunRegistry } from './runs';
import type { ServerClient } from './server-client';

/** What reading a run's resume roles needs. */
export interface ResumeRolesDeps {
  server: Pick<ServerClient, 'resumeFacts'>;
  runs: Pick<RunRegistry, 'memo'>;
  /** The token keeper's generation (auth.ts): what was read across a change is dropped. */
  generation?(): number;
}

/** The roles of resume `resumeId` for run `runId` (none when it could not be read). */
export type ResumeRoles = (runId: string, resumeId: string) => Promise<readonly ResumeRole[]>;

export function createResumeRoles(deps: ResumeRolesDeps): ResumeRoles {
  async function read(resumeId: string): Promise<readonly ResumeRole[]> {
    const generation = deps.generation?.() ?? 0;
    const answer = await deps.server.resumeFacts?.(resumeId).catch(() => undefined);
    if (answer === undefined || (deps.generation?.() ?? 0) !== generation) return [];
    log('resume.roles', { status: answer.ok ? 200 : answer.status ?? 0,
      roles: answer.ok ? answer.value.experience.length : 0 });
    if (!answer.ok) return [];
    return answer.value.experience.map(({ company, title, startDate, description }) =>
      ({ company, title, startDate, description }));
  }

  return (runId, resumeId) => {
    const memo = deps.runs.memo(runId);
    if (memo.roles?.resumeId !== resumeId) memo.roles = { resumeId, roles: read(resumeId) };
    return memo.roles.roles;
  };
}
