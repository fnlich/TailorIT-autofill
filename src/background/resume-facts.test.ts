/*
 * 2026-12-06: panel/resumeFacts, the Autofill Information dialog's read of a resume's roles' summaries and skills: the
 * account's resumes (GET /resumes) and TailorIT's seed for the one asked about (GET /profile/seed?resumeId=). A seed
 * TailorIT keeps to its own Settings page (403) is said as `not-allowed`, the resumes still listed.
 */
import { describe, expect, it, vi } from 'vitest';
import { PAGE_ANSWER_SCHEMAS } from '../messaging/page-schemas';
import { createRateLimit } from './locks';
import { createProfileEditor } from './profile-editor';
import { goldens } from './worker.testkit';

const ITEM = { kind: 'uploaded', fileKind: 'pdf', fileName: 'Elena Ruiz Resume.pdf', updatedAt: '2026-11-02T00:00:00.000Z' };
const LIST = { defaultResumeId: 'r-1', items: [{ ...ITEM, id: 'r-1', label: 'Elena Ruiz, Backend', isDefault: true },
  { ...ITEM, id: 'r-2', label: 'Elena Ruiz, Platform', isDefault: false }] };
const ROLE = { id: 'e1', company: 'Northwind', title: 'Backend Engineer', location: { city: '', region: '', country: null },
  startDate: '2022-03', endDate: null, current: true, description: 'Built the billing service.\n- Cut latency 40%' };
const SEED = { source: { resumeId: 'r-2', label: 'Elena Ruiz, Platform', kind: 'uploaded' },
  profile: { ...goldens.profile.profile, experience: [ROLE], skills: ['Go', 'Postgres'] }, filled: [], notes: [] };

function editor(server: Record<string, unknown>, options: { connected?: boolean; limit?: number } = {}) {
  return createProfileEditor({ server: server as never, profiles: { drop: () => undefined },
    connected: async () => options.connected ?? true, scopes: async () => ['profile:read'] as never,
    limit: createRateLimit(options.limit ?? 20, 60_000, () => 0) });
}

describe('panel/resumeFacts (2026-12-06)', () => {
  it('lists the resumes and reads the roles and skills of the one asked about', async () => {
    const server = {
      resumes: vi.fn(async () => ({ ok: true as const, value: LIST })),
      profileSeed: vi.fn(async () => ({ ok: true as const, value: SEED })),
    };
    const answer = await editor(server).facts({ v: 1, type: 'panel/resumeFacts', resumeId: 'r-2' });
    expect(server.profileSeed).toHaveBeenCalledWith('r-2');
    expect(answer).toEqual({ ok: true, data: { outcome: 'ready',
      resumes: [{ id: 'r-1', label: 'Elena Ruiz, Backend', isDefault: true },
        { id: 'r-2', label: 'Elena Ruiz, Platform', isDefault: false }],
      facts: { state: 'read', source: { resumeId: 'r-2', label: 'Elena Ruiz, Platform' }, experience: [ROLE],
        skills: ['Go', 'Postgres'] } } });
    // What the page is sent passes the page's own schema.
    expect(PAGE_ANSWER_SCHEMAS['panel/resumeFacts'].safeParse(answer.ok ? answer.data : null).success).toBe(true);
  });

  it('asks for the default (no resumeId) when none is named', async () => {
    const server = {
      resumes: vi.fn(async () => ({ ok: true as const, value: LIST })),
      profileSeed: vi.fn(async () => ({ ok: true as const, value: SEED })),
    };
    await editor(server).facts({ v: 1, type: 'panel/resumeFacts' });
    expect(server.profileSeed).toHaveBeenCalledWith(undefined);
  });

  it('says not-allowed where TailorIT keeps the seed to its own page (403), the resumes still listed', async () => {
    const server = {
      resumes: vi.fn(async () => ({ ok: true as const, value: LIST })),
      profileSeed: vi.fn(async () => ({ ok: false as const, failure: 'forbidden', status: 403 })),
    };
    const answer = await editor(server).facts({ v: 1, type: 'panel/resumeFacts' });
    expect(answer).toMatchObject({ ok: true, data: { outcome: 'ready', facts: { state: 'not-allowed' } } });
    expect(answer.ok && answer.data.outcome === 'ready' ? answer.data.resumes : []).toHaveLength(2);
  });

  it('says why nothing was read: not connected, the resumes unreadable, too many reads', async () => {
    const never = { resumes: vi.fn(), profileSeed: vi.fn() };
    expect(await editor(never, { connected: false }).facts({ v: 1, type: 'panel/resumeFacts' }))
      .toEqual({ ok: true, data: { outcome: 'not-connected' } });
    expect(never.resumes).not.toHaveBeenCalled();
    const down = {
      resumes: vi.fn(async () => ({ ok: false as const, failure: 'unavailable', status: 503 })),
      profileSeed: vi.fn(async () => ({ ok: true as const, value: SEED })),
    };
    expect(await editor(down).facts({ v: 1, type: 'panel/resumeFacts' }))
      .toEqual({ ok: true, data: { outcome: 'unavailable' } });
    const busy = {
      resumes: vi.fn(async () => ({ ok: true as const, value: LIST })),
      profileSeed: vi.fn(async () => ({ ok: true as const, value: SEED })),
    };
    const limited = editor(busy, { limit: 1 });
    await limited.facts({ v: 1, type: 'panel/resumeFacts' });
    expect(await limited.facts({ v: 1, type: 'panel/resumeFacts' }))
      .toEqual({ ok: true, data: { outcome: 'rate-limited' } });
  });
});
