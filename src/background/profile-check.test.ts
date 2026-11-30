/*
 * v4 ui: the side panel's check that the profile is complete reads panel/profile {sensitive: false}: the profile alone,
 * never the sensitive part (work authorization, self-identification), even where the connection may read it. The
 * editor's own read (no flag) still reads both.
 */
import { describe, expect, it, vi } from 'vitest';
import { createRateLimit } from './locks';
import { createProfileEditor } from './profile-editor';
import { goldens } from './worker.testkit';

describe('the side panel’s profile check (v4 ui)', () => {
  it('reads the profile alone with sensitive: false, and both for the editor', async () => {
    const server = {
      profile: vi.fn(async () => ({ ok: true as const, value: { ...goldens.profile, anythingElseFlaggedLines: [] } as never })),
      sensitive: vi.fn(async () => ({ ok: true as const, value: goldens.sensitive as never })),
      putProfile: vi.fn(),
    };
    const editor = createProfileEditor({ server: server as never, profiles: { drop: () => undefined },
      connected: async () => true, scopes: async () => ['profile:read', 'profile:sensitive'] as never,
      limit: createRateLimit(20, 60_000, () => 0) });
    expect(await editor.read({ v: 1, type: 'panel/profile', sensitive: false }))
      .toMatchObject({ ok: true, data: { sensitive: { state: 'not-shared' } } });
    expect([server.profile.mock.calls.length, server.sensitive.mock.calls.length]).toEqual([1, 0]);
    expect(await editor.read({ v: 1, type: 'panel/profile' }))
      .toMatchObject({ ok: true, data: { sensitive: { state: 'shared' } } });
    expect(server.sensitive).toHaveBeenCalledOnce();
  });
});

// v5 p1-panel (the Phase 1 review, S6): the check worked out in the worker, answered by name only.
describe('the panel’s profile check, worked out in the worker (v5)', () => {
  const editorOver = (profile: unknown, accountEmail: string | null = null) => {
    const server = {
      profile: vi.fn(async () => ({ ok: true as const, value: { profile, revision: 3, anythingElseFlaggedLines: [] } as never })),
      sensitive: vi.fn(async () => ({ ok: true as const, value: goldens.sensitive as never })),
      putProfile: vi.fn(),
    };
    const editor = createProfileEditor({ server: server as never, profiles: { drop: () => undefined },
      connected: async () => true, scopes: async () => ['profile:read', 'profile:sensitive'] as never,
      limit: createRateLimit(20, 60_000, () => 0), accountEmail: async () => accountEmail });
    return { server, editor };
  };

  it('answers what the profile lacks, by name only: never a value, never the sensitive part read', async () => {
    const full = goldens.profile.profile;
    const { server, editor } = editorOver(full);
    const answer = await editor.check();
    expect(answer).toEqual({ ok: true, data: { gaps: [], history: [] } });
    expect(server.sensitive).not.toHaveBeenCalled();
    // Nothing of the profile travels in the answer.
    for (const value of [full.name.first, full.name.last, full.contact.email]) {
      expect(JSON.stringify(answer)).not.toContain(value);
    }
    // A profile with no phone, no place and no history: those names; an empty email the account's address stands for.
    const lacking = { ...full, contact: { ...full.contact, email: '', phone: { ...full.contact.phone, number: '' },
      address: { ...full.contact.address, city: '', country: null } }, experience: [], education: [] };
    expect(await editorOver(lacking, 'morgan@example.test').editor.check())
      .toEqual({ ok: true, data: { gaps: ['phone', 'place'], history: ['experience', 'education'] } });
    expect(await editorOver(lacking, null).editor.check())
      .toEqual({ ok: true, data: { gaps: ['email', 'phone', 'place'], history: ['experience', 'education'] } });
  });

  it('refuses while not connected, and says when TailorIT could not be read', async () => {
    const offline = createProfileEditor({ server: { profile: vi.fn(), sensitive: vi.fn(), putProfile: vi.fn() } as never,
      profiles: { drop: () => undefined }, connected: async () => false, scopes: async () => [] as never,
      limit: createRateLimit(20, 60_000, () => 0) });
    expect(await offline.check()).toEqual({ ok: false, error: 'not_connected' });
    const failing = createProfileEditor({ server: { profile: vi.fn(async () => ({ ok: false as const, failure: 'unavailable',
      status: 503 })), sensitive: vi.fn(), putProfile: vi.fn() } as never, profiles: { drop: () => undefined },
    connected: async () => true, scopes: async () => [] as never, limit: createRateLimit(20, 60_000, () => 0) });
    expect(await failing.check()).toEqual({ ok: false, error: 'unavailable' });
  });
});

// v3.9.2 (TailorIT's plan X-4, X-5): beside the profile, whether the account holds no resume and whether its AI use is
// used up for today, each left out when TailorIT could not be asked.
describe('the profile check’s resumes and AI usage (v3.9.2)', () => {
  type Answer = { ok: true; value: unknown } | { ok: false; failure: string; status?: number };
  const editorWith = (resumes: () => Answer, aiUsage: () => Answer) => {
    const server = {
      profile: vi.fn(async () => ({ ok: true as const, value: { ...goldens.profile, anythingElseFlaggedLines: [] } as never })),
      sensitive: vi.fn(),
      putProfile: vi.fn(),
      resumes: vi.fn(async () => resumes()),
      aiUsage: vi.fn(async () => aiUsage()),
    };
    const editor = createProfileEditor({ server: server as never, profiles: { drop: () => undefined },
      connected: async () => true, scopes: async () => ['profile:read'] as never,
      limit: createRateLimit(20, 60_000, () => 0), accountEmail: async () => null });
    return { server, editor };
  };
  const list = (count: number): Answer => ({ ok: true, value: { items: Array.from({ length: count }, (_, n) => ({ id: `r${n}`,
    label: `Resume ${n}` })), defaultResumeId: null } });
  const usage = (usedUp: boolean, message: string | null): Answer => ({ ok: true, value: { usedUp, message } });
  const WORDS = "Today's AI use is used up: get extra credit, or use your own AI via MCP.";

  // Undo proof: drop profile-editor.ts's resumesOf and the 'none' goes.
  it('says none or some resumes, by a word only, never a resume’s name', async () => {
    const none = await editorWith(() => list(0), () => usage(false, null)).editor.check();
    expect(none).toEqual({ ok: true, data: { gaps: [], history: [], resumes: 'none', aiUsedUp: false } });
    const some = await editorWith(() => list(2), () => usage(false, null)).editor.check();
    expect(some).toEqual({ ok: true, data: { gaps: [], history: [], resumes: 'some', aiUsedUp: false } });
    expect(JSON.stringify(some)).not.toContain('Resume 0');
  });

  // Undo proof: drop profile-editor.ts's usageOf and no aiUsedUp comes.
  it('carries TailorIT’s words when the AI use is used up, cut at 400 characters, and null when it says none', async () => {
    expect(await editorWith(() => list(1), () => usage(true, WORDS)).editor.check())
      .toEqual({ ok: true, data: { gaps: [], history: [], resumes: 'some', aiUsedUp: { message: WORDS } } });
    expect(await editorWith(() => list(1), () => usage(true, null)).editor.check())
      .toEqual({ ok: true, data: { gaps: [], history: [], resumes: 'some', aiUsedUp: { message: null } } });
    const long = await editorWith(() => list(1), () => usage(true, `${'word '.repeat(120)}end`)).editor.check();
    expect(long.ok && long.data.aiUsedUp !== false && long.data.aiUsedUp?.message?.length).toBeLessThanOrEqual(400);
  });

  it('leaves either out when TailorIT could not answer it; the check itself still answers', async () => {
    const failed: Answer = { ok: false, failure: 'unavailable', status: 503 };
    expect(await editorWith(() => failed, () => failed).editor.check())
      .toEqual({ ok: true, data: { gaps: [], history: [] } });
  });

  // v392 FIX-EXT2 (TailorIT's SP v392 FIXES DX3; the ext review's LOW-2): a usage read that says it is not used up is
  // told apart from one that could not be made, so the panel clears its strip on the first alone. Undo proof: answer
  // undefined again for not used up and this fails.
  it('answers aiUsedUp false when TailorIT says the AI use is not used up, and leaves it out when it could not be asked', async () => {
    expect(await editorWith(() => list(1), () => usage(false, WORDS)).editor.check())
      .toEqual({ ok: true, data: { gaps: [], history: [], resumes: 'some', aiUsedUp: false } });
    expect(await editorWith(() => list(1), () => ({ ok: false, failure: 'rate-limited', status: 429 })).editor.check())
      .toEqual({ ok: true, data: { gaps: [], history: [], resumes: 'some' } });
  });

  // Undo proof: drop the usageMissing flag and the second check asks /ai/usage again.
  it('stops asking an older TailorIT’s missing /ai/usage (404) while the worker lives', async () => {
    const { server, editor } = editorWith(() => list(1), () => ({ ok: false, failure: 'not-found', status: 404 }));
    expect(await editor.check()).toEqual({ ok: true, data: { gaps: [], history: [], resumes: 'some' } });
    await editor.check();
    expect([server.aiUsage.mock.calls.length, server.resumes.mock.calls.length]).toEqual([1, 2]);
  });
});
