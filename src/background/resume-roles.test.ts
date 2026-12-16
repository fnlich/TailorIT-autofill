/*
 * 2026-12-07: the roles of a run's resume (resume-roles.ts), for its roles' summaries: asked once per run and resume,
 * shared by frames asking at once, none when TailorIT could not read them or the token changed meanwhile.
 * 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
 * profiles. They will be fetched from resume."): its facts, the roles and the skills; only TailorIT's answer is kept, and
 * a read that failed for now is read again, a few times at most.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Profile } from '../core/types/profile';
import { createResumeFacts, factsKept, FACTS_RETRY_MS, FACTS_TRIES, runProfilesOf } from './resume-roles';
import type { RunMemo } from './runs';

const ROLE = { id: 'e-1a2b3c4d', company: 'Northwind', title: 'Backend Engineer',
  location: { city: 'Seattle', region: 'WA', country: 'US' }, startDate: '2022-03', endDate: null, current: true,
  description: 'Built the billing service.' };
const FACTS = { resumeId: 'r-1', experience: [ROLE], skills: ['Go', 'SQL'], fromAi: false };
const READ = { roles: [{ id: 'e-1a2b3c4d', company: 'Northwind', title: 'Backend Engineer', startDate: '2022-03',
  endDate: null, current: true, description: 'Built the billing service.' }], skills: ['Go', 'SQL'] };
const NONE = { roles: [], skills: [] };

function setup(resumeFacts: (id: string) => Promise<unknown>, generation = () => 0) {
  const memos = new Map<string, RunMemo>();
  const runs = { memo: (runId: string) => memos.get(runId) ?? memos.set(runId, {}).get(runId)! };
  const server = { resumeFacts: vi.fn(resumeFacts) };
  const clock = { now: 1_000 };
  const facts = createResumeFacts({ server: server as never, runs, now: () => clock.now, generation });
  return { facts, server, memos, runs, clock };
}

afterEach(() => vi.restoreAllMocks());

describe("a run's resume facts (2026-12-07, 2026-12-15)", () => {
  it('reads the roles, with what matching reads, and the skills once per run and resume, frames asking at once sharing the read', async () => {
    const { facts, server, runs } = setup(async () => ({ ok: true, value: FACTS }));
    const [first, second] = await Promise.all([facts('run-1', 'r-1'), facts('run-1', 'r-1')]);
    expect(first).toEqual(READ);
    expect(second).toBe(first);
    expect(await facts('run-1', 'r-1')).toBe(first);
    expect(factsKept(runs.memo('run-1'))).toBe(first);
    expect(server.resumeFacts).toHaveBeenCalledTimes(1);
    // Another run, and a Change of resume, read again.
    await facts('run-2', 'r-1');
    await facts('run-1', 'r-2');
    expect(server.resumeFacts.mock.calls).toEqual([['r-1'], ['r-1'], ['r-2']]);
  });

  it("keeps TailorIT's word that there are none (an unknown resume, a token without the scope, a resume it has not read)", async () => {
    for (const answer of [{ ok: false, failure: 'not-found', status: 404 }, { ok: false, failure: 'forbidden', status: 403 },
      { ok: true, value: { resumeId: 'r-1', experience: [], skills: [], fromAi: false } }]) {
      const { facts, server, runs, clock } = setup(async () => answer);
      expect(await facts('run-1', 'r-1')).toEqual(NONE);
      clock.now += FACTS_RETRY_MS;
      expect(await facts('run-1', 'r-1')).toEqual(NONE);
      expect(server.resumeFacts).toHaveBeenCalledTimes(1);
      expect(factsKept(runs.memo('run-1'))).toEqual(NONE);
    }
  });

  it('gives no facts after a read that failed for now, and reads again FACTS_RETRY_MS later', async () => {
    const answers: unknown[] = [{ ok: false, failure: 'server-error', status: 503 }, { ok: false, failure: 'timeout' }];
    const { facts, server, runs, clock } = setup(async () => answers.shift() ?? { ok: true, value: FACTS });
    expect(await facts('run-1', 'r-1')).toBeNull();
    expect(factsKept(runs.memo('run-1'))).toBeNull();
    // Too soon: the failed read is the answer.
    clock.now += FACTS_RETRY_MS - 1;
    expect(await facts('run-1', 'r-1')).toBeNull();
    expect(server.resumeFacts).toHaveBeenCalledTimes(1);
    clock.now += 1;
    expect(await facts('run-1', 'r-1')).toBeNull();
    clock.now += FACTS_RETRY_MS;
    expect(await facts('run-1', 'r-1')).toEqual(READ);
    expect(server.resumeFacts).toHaveBeenCalledTimes(3);
    expect(factsKept(runs.memo('run-1'))).toEqual(READ);
  });

  it('reads at most FACTS_TRIES times per run and resume, whatever passing failure TailorIT answers', async () => {
    for (const failure of ['not-connected', 'unauthorized', 'version-mismatch', 'rate-limited', 'server-error',
      'unreachable', 'timeout', 'bad-answer']) {
      const { facts, server, clock } = setup(async () => ({ ok: false, failure }));
      for (let read = 0; read < FACTS_TRIES + 2; read += 1) {
        expect(await facts('run-1', 'r-1')).toBeNull();
        clock.now += FACTS_RETRY_MS;
      }
      expect(server.resumeFacts).toHaveBeenCalledTimes(FACTS_TRIES);
    }
    // A client that threw is one that failed for now too.
    let thrown = true;
    const offline = setup(async () => {
      if (thrown) throw new Error('offline');
      return { ok: true, value: FACTS };
    });
    expect(await offline.facts('run-1', 'r-1')).toBeNull();
    thrown = false;
    offline.clock.now += FACTS_RETRY_MS;
    expect(await offline.facts('run-1', 'r-1')).toEqual(READ);
  });

  it('uses nothing read across a token change, and reads again with the new one', async () => {
    let generation = 0;
    let changes = 1;
    const { facts, clock } = setup(async () => {
      if (changes > 0) {
        changes -= 1;
        generation += 1;
      }
      return { ok: true, value: FACTS };
    }, () => generation);
    expect(await facts('run-1', 'r-1')).toBeNull();
    clock.now += FACTS_RETRY_MS;
    expect(await facts('run-1', 'r-1')).toEqual(READ);
  });

  it('logs a status and counts, never a role, a skill or a word of the resume', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const { facts } = setup(async () => ({ ok: true, value: FACTS }));
    await facts('run-1', 'r-1');
    expect(info).toHaveBeenCalledWith('[tailorit-autofill] resume.roles', { status: 200, kept: true, roles: 1, skills: 2 });
    expect(JSON.stringify(info.mock.calls)).not.toMatch(/Northwind|Backend|billing|"Go"|SQL/);
  });

  it("gives the profiles the tab's runs of an application fill with, from the facts they keep", async () => {
    const { facts, runs } = setup(async () => ({ ok: true, value: FACTS }));
    await facts('run-1', 'r-1');
    runs.memo('run-2');
    const profile = { experience: [{ company: 'Northwind', title: 'Backend Engineer', current: true,
      description: 'Profile words' }], skills: ['Profile skill'] } as unknown as Profile;
    const memosOf = vi.fn(() => [runs.memo('run-1'), runs.memo('run-2')]);
    const filled = runProfilesOf({ memosOf }, profile, 7, 'greenhouse:0123456789abcdef');
    expect(memosOf).toHaveBeenCalledWith(7, 'greenhouse:0123456789abcdef');
    expect(filled).toEqual([{ experience: [{ company: 'Northwind', title: 'Backend Engineer', current: true,
      description: 'Built the billing service.' }], skills: ['Go', 'SQL'] }]);
  });
});
