/*
 * 2026-12-07: the roles of a run's resume (resume-roles.ts), for its roles' summaries: asked once per run and resume,
 * shared by frames asking at once, none when TailorIT could not read them or the token changed meanwhile.
 */
import { describe, expect, it, vi } from 'vitest';
import { createResumeRoles } from './resume-roles';
import type { RunMemo } from './runs';

const ROLE = { id: 'e1', company: 'Northwind', title: 'Backend Engineer', location: { city: '', region: '', country: null },
  startDate: '2022-03', endDate: null, current: true, description: 'Built the billing service.' };
const FACTS = { resumeId: 'r-1', experience: [ROLE], skills: ['Go'], fromAi: false };

function setup(resumeFacts: (id: string) => Promise<unknown>, generation = () => 0) {
  const memos = new Map<string, RunMemo>();
  const runs = { memo: (runId: string) => memos.get(runId) ?? memos.set(runId, {}).get(runId)! };
  const server = { resumeFacts: vi.fn(resumeFacts) };
  return { roles: createResumeRoles({ server: server as never, runs, generation }), server, memos };
}

describe("a run's resume roles (2026-12-07)", () => {
  it('reads the roles once per run and resume, frames asking at once sharing the one ask', async () => {
    const { roles, server } = setup(async () => ({ ok: true, value: FACTS }));
    const [first, second] = await Promise.all([roles('run-1', 'r-1'), roles('run-1', 'r-1')]);
    expect(first).toEqual([{ company: 'Northwind', title: 'Backend Engineer', startDate: '2022-03',
      description: 'Built the billing service.' }]);
    expect(second).toBe(first);
    expect(await roles('run-1', 'r-1')).toBe(first);
    expect(server.resumeFacts).toHaveBeenCalledTimes(1);
    // Another run, and a Change of resume, ask again.
    await roles('run-2', 'r-1');
    await roles('run-1', 'r-2');
    expect(server.resumeFacts.mock.calls).toEqual([['r-1'], ['r-1'], ['r-2']]);
  });

  it('answers none when TailorIT could not read them, and does not ask again for that resume', async () => {
    const { roles, server } = setup(async () => ({ ok: false, failure: 'not-found', status: 404 }));
    expect(await roles('run-1', 'r-1')).toEqual([]);
    expect(await roles('run-1', 'r-1')).toEqual([]);
    expect(server.resumeFacts).toHaveBeenCalledTimes(1);
    const thrown = setup(async () => { throw new Error('offline'); });
    expect(await thrown.roles('run-1', 'r-1')).toEqual([]);
  });

  it('uses nothing read across a token change', async () => {
    let generation = 0;
    const { roles } = setup(async () => {
      generation += 1;
      return { ok: true, value: FACTS };
    }, () => generation);
    expect(await roles('run-1', 'r-1')).toEqual([]);
  });
});
