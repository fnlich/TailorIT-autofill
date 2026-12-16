/*
 * 2026-12-06: panel/resumeFacts, the Autofill Information dialog's read of a resume's roles' summaries and skills: the
 * account's resumes (GET /resumes) and, 2026-12-07, what TailorIT reads from the one asked about, else the default, else
 * the one changed last (GET /resumes/:id/facts). A 403 is said as `not-allowed`, the resumes still listed. 2026-12-15
 * (the owner: "For autofill, It won't use Skills and description on each role on work experience on profiles. They
 * will be fetched from resume."): `facts: false` asks for the list alone (the dialog's Resume to attach and the
 * practice page), which reads no resume; the sidebar may ask nothing else.
 */
import { describe, expect, it, vi } from 'vitest';
import { PAGE_ANSWER_SCHEMAS, PageMessageSchema } from '../messaging/page-schemas';
import { createRateLimit } from './locks';
import { createProfileEditor } from './profile-editor';
import { sidebarMayAsk, type Channel } from './senders';

const ITEM = { kind: 'uploaded', fileKind: 'pdf', fileName: 'Elena Ruiz Resume.pdf', updatedAt: '2026-11-02T00:00:00.000Z' };
const LIST = { defaultResumeId: 'r-1', items: [{ ...ITEM, id: 'r-1', label: 'Elena Ruiz, Backend', isDefault: true },
  { ...ITEM, id: 'r-2', label: 'Elena Ruiz, Platform', isDefault: false }] };
const ROLE = { id: 'e1', company: 'Northwind', title: 'Backend Engineer', location: { city: '', region: '', country: null },
  startDate: '2022-03', endDate: null, current: true, description: 'Built the billing service.\n- Cut latency 40%' };
const FACTS = { resumeId: 'r-2', experience: [ROLE], skills: ['Go', 'Postgres'], fromAi: false };

function editor(server: Record<string, unknown>, options: { connected?: boolean; limit?: number } = {}) {
  return createProfileEditor({ server: server as never, profiles: { drop: () => undefined },
    connected: async () => options.connected ?? true, scopes: async () => ['profile:read'] as never,
    limit: createRateLimit(options.limit ?? 20, 60_000, () => 0) });
}

describe('panel/resumeFacts (2026-12-06)', () => {
  it('lists the resumes and reads the roles and skills of the one asked about', async () => {
    const server = {
      resumes: vi.fn(async () => ({ ok: true as const, value: LIST })),
      resumeFacts: vi.fn(async () => ({ ok: true as const, value: FACTS })),
    };
    const answer = await editor(server).facts({ v: 1, type: 'panel/resumeFacts', resumeId: 'r-2' });
    expect(server.resumeFacts).toHaveBeenCalledWith('r-2');
    expect(answer).toEqual({ ok: true, data: { outcome: 'ready',
      resumes: [{ id: 'r-1', label: 'Elena Ruiz, Backend', isDefault: true },
        { id: 'r-2', label: 'Elena Ruiz, Platform', isDefault: false }],
      facts: { state: 'read', source: { resumeId: 'r-2', label: 'Elena Ruiz, Platform' }, experience: [ROLE],
        skills: ['Go', 'Postgres'] } } });
    // What the page is sent passes the page's own schema.
    expect(PAGE_ANSWER_SCHEMAS['panel/resumeFacts'].safeParse(answer.ok ? answer.data : null).success).toBe(true);
  });

  it('asks for the default when none is named, else the one changed last, and reads none it does not list', async () => {
    const server = {
      resumes: vi.fn(async () => ({ ok: true as const, value: LIST })),
      resumeFacts: vi.fn(async () => ({ ok: true as const, value: FACTS })),
    };
    const answer = await editor(server).facts({ v: 1, type: 'panel/resumeFacts' });
    expect(server.resumeFacts).toHaveBeenCalledWith('r-1');
    expect(answer).toMatchObject({ ok: true, data: { facts: { state: 'read',
      source: { resumeId: 'r-1', label: 'Elena Ruiz, Backend' } } } });
    const later = { ...LIST, defaultResumeId: null, items: [LIST.items[0]!,
      { ...LIST.items[1]!, updatedAt: '2026-12-01T00:00:00.000Z' }] };
    const none = { resumes: vi.fn(async () => ({ ok: true as const, value: later })),
      resumeFacts: vi.fn(async () => ({ ok: true as const, value: FACTS })) };
    await editor(none).facts({ v: 1, type: 'panel/resumeFacts' });
    expect(none.resumeFacts).toHaveBeenCalledWith('r-2');
    const unknown = { resumes: vi.fn(async () => ({ ok: true as const, value: LIST })), resumeFacts: vi.fn() };
    expect(await editor(unknown).facts({ v: 1, type: 'panel/resumeFacts', resumeId: 'r-9' }))
      .toMatchObject({ ok: true, data: { outcome: 'ready', facts: { state: 'unavailable' } } });
    expect(unknown.resumeFacts).not.toHaveBeenCalled();
  });

  it('says not-allowed where TailorIT refuses the read (403), the resumes still listed', async () => {
    const server = {
      resumes: vi.fn(async () => ({ ok: true as const, value: LIST })),
      resumeFacts: vi.fn(async () => ({ ok: false as const, failure: 'forbidden', status: 403 })),
    };
    const answer = await editor(server).facts({ v: 1, type: 'panel/resumeFacts' });
    expect(answer).toMatchObject({ ok: true, data: { outcome: 'ready', facts: { state: 'not-allowed' } } });
    expect(answer.ok && answer.data.outcome === 'ready' ? answer.data.resumes : []).toHaveLength(2);
  });

  it('says why nothing was read: not connected, the resumes unreadable, too many reads', async () => {
    const never = { resumes: vi.fn(), resumeFacts: vi.fn() };
    expect(await editor(never, { connected: false }).facts({ v: 1, type: 'panel/resumeFacts' }))
      .toEqual({ ok: true, data: { outcome: 'not-connected' } });
    expect(never.resumes).not.toHaveBeenCalled();
    const down = {
      resumes: vi.fn(async () => ({ ok: false as const, failure: 'unavailable', status: 503 })),
      resumeFacts: vi.fn(async () => ({ ok: true as const, value: FACTS })),
    };
    expect(await editor(down).facts({ v: 1, type: 'panel/resumeFacts' }))
      .toEqual({ ok: true, data: { outcome: 'unavailable' } });
    const busy = {
      resumes: vi.fn(async () => ({ ok: true as const, value: LIST })),
      resumeFacts: vi.fn(async () => ({ ok: true as const, value: FACTS })),
    };
    const limited = editor(busy, { limit: 1 });
    await limited.facts({ v: 1, type: 'panel/resumeFacts' });
    expect(await limited.facts({ v: 1, type: 'panel/resumeFacts' }))
      .toEqual({ ok: true, data: { outcome: 'rate-limited' } });
  });

  // 2026-12-15 (header): Resume to attach's read.
  it('lists the resumes alone for `facts: false`, reading none of them (2026-12-15)', async () => {
    const server = {
      resumes: vi.fn(async () => ({ ok: true as const, value: LIST })),
      resumeFacts: vi.fn(async () => ({ ok: true as const, value: FACTS })),
    };
    const message = { v: 1, type: 'panel/resumeFacts', facts: false } as const;
    expect(PageMessageSchema.safeParse(message).success).toBe(true);
    expect(PageMessageSchema.safeParse({ ...message, facts: true }).success).toBe(false);
    const answer = await editor(server).facts(message);
    expect(answer).toEqual({ ok: true, data: { outcome: 'ready',
      resumes: [{ id: 'r-1', label: 'Elena Ruiz, Backend', isDefault: true },
        { id: 'r-2', label: 'Elena Ruiz, Platform', isDefault: false }] } });
    expect(server.resumeFacts).not.toHaveBeenCalled();
    expect(PAGE_ANSWER_SCHEMAS['panel/resumeFacts'].safeParse(answer.ok ? answer.data : null).success).toBe(true);
    // Its refusals are the list's own.
    const never = { resumes: vi.fn(), resumeFacts: vi.fn() };
    expect(await editor(never, { connected: false }).facts(message))
      .toEqual({ ok: true, data: { outcome: 'not-connected' } });
    const down = { resumes: vi.fn(async () => ({ ok: false as const, failure: 'unavailable', status: 503 })),
      resumeFacts: vi.fn() };
    expect(await editor(down).facts(message)).toEqual({ ok: true, data: { outcome: 'unavailable' } });
    expect(down.resumeFacts).not.toHaveBeenCalled();
  });

  it('takes panel/resumeFacts from the sidebar on the page only as a list alone (2026-12-15)', () => {
    const top: Extract<Channel, { kind: 'content' }> = { kind: 'content', tabId: 7, frameId: 0, documentId: 'd-1',
      url: 'https://jobs.lever.co/northwind/1' };
    expect(sidebarMayAsk(top, { type: 'panel/resumeFacts', facts: false })).toBe(true);
    expect(sidebarMayAsk(top, { type: 'panel/resumeFacts' })).toBe(false);
    expect(sidebarMayAsk(top, { type: 'panel/resumeFacts', resumeId: 'r-2' } as { type: string })).toBe(false);
    // Never from a frame under the top one; other messages as before.
    expect(sidebarMayAsk({ ...top, frameId: 3 }, { type: 'panel/resumeFacts', facts: false })).toBe(false);
    expect(sidebarMayAsk(top, { type: 'panel/profile' })).toBe(true);
  });
});
