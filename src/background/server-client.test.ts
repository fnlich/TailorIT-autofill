import { afterEach, describe, expect, it, vi } from 'vitest';
import { AUTOFILL_API_VERSION } from '../contract/tailorit';
import {
  AI_STREAM_IDLE_MS, createServerClient, isAllowedRequest, SERVER_TIMEOUT_MS, type ServerClientDeps,
} from './server-client';
import { tailorRefusalOf } from './tailor'; // v2.0 P9
import { createFakeTailorIT, fakePdf, fileReply, goldens, GOLDEN_TOKEN, ORIGIN, START_MS, type FakeTailorIT } from './worker.testkit';

const REDEEM_BODY = { code: 'K7QM2XRD9VHTPA3C', client: { browser: 'chrome' as const, extensionVersion: '0.1.0', os: 'windows' as const } };

function client(overrides: Partial<ServerClientDeps> = {}, tailorit: FakeTailorIT = createFakeTailorIT()) {
  const timeouts: Array<{ ms: number; controller: AbortController }> = [];
  const unauthorized: string[] = [];
  const versions: boolean[] = [];
  const deps: ServerClientDeps = {
    origin: ORIGIN,
    platform: {
      fetch: tailorit.fetch,
      timeout: (ms) => {
        const controller = new AbortController();
        timeouts.push({ ms, controller });
        return controller.signal;
      },
      now: () => START_MS,
    },
    token: async () => GOLDEN_TOKEN,
    onUnauthorized: async (token) => void unauthorized.push(token),
    onVersion: (matches) => void versions.push(matches),
    ...overrides,
  };
  return { server: createServerClient(deps), tailorit, timeouts, unauthorized, versions };
}

const errorBody = (code: string, extra: Record<string, unknown> = {}) => ({ error: { code, message: 'Refused.', ...extra } });

afterEach(() => vi.restoreAllMocks());

describe('the server client', () => {
  describe('its path allow-list', () => {
    it.each([
      ['GET', '/api/autofill/profile', true],
      ['GET', '/api/autofill/profile/sensitive', true],
      ['POST', '/api/autofill/lookup', true],
      ['DELETE', '/api/autofill/session', true],
      ['GET', '/api/autofill/resumes/c5a3e1f0-6b2d-4c8e-9f17-2a4b6d8e0c13/file', true],
      ['GET', '/api/ai/tasks/0f8e2d1c-3b4a-4c5d-9e6f-7a8b9c0d1e2f', true],
      // Never a cancel: TailorIT shares one task between callers that ask the same (the Phase 4 review, T-F2).
      ['DELETE', '/api/ai/tasks/0f8e2d1c-3b4a-4c5d-9e6f-7a8b9c0d1e2f', false],
      ['POST', '/api/ai/tasks/0f8e2d1c-3b4a-4c5d-9e6f-7a8b9c0d1e2f', false],
      ['GET', '/api/ai/tasks/not-a-task', false],
      ['GET', '/api/applications', false],
      ['GET', '/api/autofill/', false],
      ['GET', '/api/autofill//profile', false],
      ['GET', '/api/autofill/../users', false],
      ['GET', '/api/autofill/Profile', false],
      ['GET', '/api/autofill/profile?debug=1', false],
      ['GET', '/api/autofill/profile%2F..', false],
      ['PATCH', '/api/autofill/profile', false],
    ])('%s %s → %s', (method, path, allowed) => {
      expect(isAllowedRequest(method, path)).toBe(allowed);
    });

    it('refuses a resume id that could leave the file route, before any request', async () => {
      const { server, tailorit } = client();
      for (const id of ['../../users', 'ABC', 'a/b', 'x?y', '']) {
        expect(await server.resumeFile(id)).toMatchObject({ ok: false, failure: 'refused-path' });
      }
      expect(tailorit.requests).toHaveLength(0);
    });
  });

  it('calls only TailorIT\'s origin, with no cookie, no redirect, no cache and a 25-second timeout', async () => {
    const { server, tailorit, timeouts } = client();
    await server.session();
    await server.profile();
    await server.sensitive();
    await server.lookup({ url: 'https://jobs.lever.co/a/b/apply', includePostingText: true });
    await server.resumes();
    await server.resumeFile('c5a3e1f0-6b2d-4c8e-9f17-2a4b6d8e0c13');
    await server.endSession();
    await server.redeem(REDEEM_BODY);
    expect(tailorit.requests).toHaveLength(8);
    for (const [index, request] of tailorit.requests.entries()) {
      expect(request.url.startsWith(`${ORIGIN}/api/autofill/`)).toBe(true);
      expect(request.init).toMatchObject({ credentials: 'omit', redirect: 'error', cache: 'no-store', referrerPolicy: 'no-referrer' });
      expect(request.init.signal).toBe(timeouts[index]!.controller.signal);
    }
    expect(timeouts.map((timeout) => timeout.ms)).toEqual(Array(8).fill(SERVER_TIMEOUT_MS));
    expect(SERVER_TIMEOUT_MS).toBe(25_000);
  });

  it('sends the version header on every request and the token on every token request', async () => {
    const { server, tailorit } = client();
    await server.profile();
    await server.lookup({ url: 'https://jobs.lever.co/a/b/apply', includePostingText: true });
    await server.redeem(REDEEM_BODY);
    const [profile, lookup, redeem] = tailorit.requests;
    expect(profile!.headers).toMatchObject({ 'x-tailorit-autofill-api': String(AUTOFILL_API_VERSION), authorization: `Bearer ${GOLDEN_TOKEN}` });
    expect(lookup!.headers).toMatchObject({ 'x-tailorit-autofill-api': String(AUTOFILL_API_VERSION), authorization: `Bearer ${GOLDEN_TOKEN}`,
      'content-type': 'application/json' });
    expect(JSON.parse(lookup!.body!)).toEqual({ url: 'https://jobs.lever.co/a/b/apply', includePostingText: true });
    expect(redeem!.headers['x-tailorit-autofill-api']).toBe(String(AUTOFILL_API_VERSION));
  });

  it('redeems with no Authorization header and no cookie, even while a token is held', async () => {
    const { server, tailorit } = client();
    const answer = await server.redeem(REDEEM_BODY);
    expect(answer).toMatchObject({ ok: true, value: { token: GOLDEN_TOKEN } });
    const [redeem] = tailorit.requests;
    expect(redeem!.method).toBe('POST');
    expect(redeem!.path).toBe('/api/autofill/connect/redeem');
    expect(redeem!.headers.authorization).toBeUndefined();
    expect(redeem!.headers.cookie).toBeUndefined();
    expect(redeem!.init.credentials).toBe('omit');
    expect(JSON.parse(redeem!.body!)).toEqual(REDEEM_BODY);
  });

  it('answers not-connected without a request when there is no token', async () => {
    const { server, tailorit } = client({ token: async () => null });
    expect(await server.profile()).toEqual({ ok: false, failure: 'not-connected' });
    expect(tailorit.requests).toHaveLength(0);
  });

  it('parses every answer with the contract\'s schema', async () => {
    const tailorit = createFakeTailorIT();
    tailorit.reply('GET /api/autofill/profile', { json: { ...goldens.profile, profile: { name: 'not a profile' } } });
    tailorit.reply('GET /api/autofill/session', { json: { apiVersion: 1 } });
    const { server } = client({}, tailorit);
    expect(await server.profile()).toMatchObject({ ok: false, failure: 'bad-answer', status: 200 });
    expect(await server.session()).toMatchObject({ ok: false, failure: 'bad-answer' });
    tailorit.reply('GET /api/autofill/profile', { json: goldens.profile });
    expect(await server.profile()).toMatchObject({ ok: true, value: { revision: goldens.profile.revision } });
  });

  it('times a request out through its signal', async () => {
    const tailorit = createFakeTailorIT();
    tailorit.reply('GET /api/autofill/profile', { fail: 'hang' });
    const { server, timeouts } = client({}, tailorit);
    const pending = server.profile();
    await vi.waitFor(() => expect(timeouts).toHaveLength(1));
    timeouts[0]!.controller.abort(new DOMException('The operation timed out.', 'TimeoutError'));
    expect(await pending).toEqual({ ok: false, failure: 'timeout' });
  });

  it('answers unreachable when the fetch itself fails (offline, or a redirect refused)', async () => {
    const tailorit = createFakeTailorIT();
    tailorit.reply('GET /api/autofill/profile', { fail: 'network' });
    const { server } = client({}, tailorit);
    expect(await server.profile()).toEqual({ ok: false, failure: 'unreachable' });
  });

  describe('versions', () => {
    it('differ only when the answer\'s header says so, whatever the status', async () => {
      const tailorit = createFakeTailorIT();
      const { server, versions } = client({}, tailorit);
      tailorit.reply('GET /api/autofill/profile', { status: 409, json: errorBody('conflict'), headers: { 'X-TailorIT-Autofill-Api': String(AUTOFILL_API_VERSION + 1) } });
      expect(await server.profile()).toMatchObject({ ok: false, failure: 'version-mismatch', status: 409 });
      tailorit.reply('GET /api/autofill/profile', { status: 200, json: goldens.profile, headers: { 'X-TailorIT-Autofill-Api': String(AUTOFILL_API_VERSION + 1) } });
      expect(await server.profile()).toMatchObject({ ok: false, failure: 'version-mismatch', status: 200 });
      expect(versions).toEqual([false, false]);
    });

    it('treat a 409 with this version\'s header as a conflict of another kind', async () => {
      const tailorit = createFakeTailorIT();
      tailorit.reply('GET /api/autofill/profile', { status: 409, json: errorBody('ai_busy') });
      const { server, versions } = client({}, tailorit);
      expect(await server.profile()).toMatchObject({ ok: false, failure: 'conflict', status: 409, code: 'ai_busy' });
      expect(versions).toEqual([true]);
    });

    it('report a matching version again once the header agrees', async () => {
      const tailorit = createFakeTailorIT();
      const { server, versions } = client({}, tailorit);
      tailorit.reply('GET /api/autofill/profile', { status: 409, json: errorBody('conflict'), headers: { 'X-TailorIT-Autofill-Api': String(AUTOFILL_API_VERSION + 1) } });
      await server.profile();
      tailorit.reply('GET /api/autofill/profile', { json: goldens.profile });
      await server.profile();
      expect(versions).toEqual([false, true]);
    });

    it('say nothing when an answer carries no version header (redeem)', async () => {
      const { server, versions } = client();
      await server.redeem(REDEEM_BODY);
      expect(versions).toEqual([]);
    });
  });

  describe('refusals', () => {
    it('drop the token on a 401 to a token request', async () => {
      const tailorit = createFakeTailorIT();
      tailorit.reply('GET /api/autofill/profile', { status: 401, json: errorBody('not_signed_in') });
      const { server, unauthorized } = client({}, tailorit);
      expect(await server.profile()).toMatchObject({ ok: false, failure: 'unauthorized', status: 401 });
      expect(unauthorized).toEqual([GOLDEN_TOKEN]);
    });

    it('keep the token on a 401 to redeem, which carried none (the code was wrong, used or expired)', async () => {
      const tailorit = createFakeTailorIT();
      tailorit.reply('POST /api/autofill/connect/redeem', { status: 401, json: errorBody('not_signed_in') });
      const { server, unauthorized } = client({}, tailorit);
      expect(await server.redeem(REDEEM_BODY)).toMatchObject({ ok: false, failure: 'unauthorized' });
      expect(unauthorized).toEqual([]);
    });

    it('answer forbidden for the sensitive part this token may not read', async () => {
      const tailorit = createFakeTailorIT();
      tailorit.reply('GET /api/autofill/profile/sensitive', { status: 403, json: errorBody('forbidden') });
      const { server } = client({}, tailorit);
      expect(await server.sensitive()).toMatchObject({ ok: false, failure: 'forbidden', status: 403 });
    });

    it('carry the retry hint of a rate limit, from the body or the header', async () => {
      const tailorit = createFakeTailorIT();
      tailorit.reply('POST /api/autofill/lookup', { status: 429, json: errorBody('rate_limited', { retryAfterSeconds: 12 }) }, { once: true });
      tailorit.reply('GET /api/autofill/resumes', { status: 429, headers: { 'Retry-After': '30' } });
      const { server } = client({}, tailorit);
      expect(await server.lookup({ url: 'https://jobs.lever.co/a/b', includePostingText: false }))
        .toMatchObject({ ok: false, failure: 'rate-limited', retryAfterSeconds: 12 });
      expect(await server.resumes()).toMatchObject({ ok: false, failure: 'rate-limited', retryAfterSeconds: 30 });
    });

    it('map the other statuses', async () => {
      const tailorit = createFakeTailorIT();
      const { server } = client({}, tailorit);
      for (const [status, failure] of [[400, 'bad-request'], [404, 'not-found'], [413, 'too-large'], [500, 'server-error'],
        [503, 'server-error']] as const) {
        tailorit.reply('GET /api/autofill/resumes', { status, json: errorBody('x') });
        expect(await server.resumes()).toMatchObject({ ok: false, failure, status });
      }
    });
  });

  describe('the resume file', () => {
    it('answers the bytes with their kind and SHA-256 headers', async () => {
      const tailorit = createFakeTailorIT();
      const bytes = fakePdf(4000);
      tailorit.reply('GET /api/autofill/resumes/abc-123/file', await fileReply(bytes, 'pdf', 'f'.repeat(64)));
      const { server } = client({}, tailorit);
      const answer = await server.resumeFile('abc-123');
      expect(answer.ok).toBe(true);
      if (!answer.ok) return;
      expect(answer.value.kind).toBe('pdf');
      expect(answer.value.sha256).toBe('f'.repeat(64));
      expect([...answer.value.bytes]).toEqual([...bytes]);
    });

    it('refuses a file over the cap, by its declared length or while reading', async () => {
      const tailorit = createFakeTailorIT();
      tailorit.reply('GET /api/autofill/resumes/abc-123/file', await fileReply(fakePdf(5000)));
      const { server } = client({}, tailorit);
      expect(await server.resumeFile('abc-123', 4999)).toMatchObject({ ok: false, failure: 'too-large' });
      expect(await server.resumeFile('abc-123', 5000)).toMatchObject({ ok: true });
    });
  });

  it('logs codes and numbers only: never the token, an address or a body', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const tailorit = createFakeTailorIT();
    const { server } = client({}, tailorit);
    await server.profile();
    await server.lookup({ url: 'https://jobs.lever.co/secret-board/xyz/apply', includePostingText: true });
    tailorit.reply('GET /api/autofill/session', { status: 401, json: errorBody('not_signed_in', { message: 'Elena Ruiz' }) });
    await server.session();
    await server.redeem(REDEEM_BODY);
    const logged = JSON.stringify(info.mock.calls);
    for (const secret of [GOLDEN_TOKEN, 'secret-board', 'Elena', 'elena.ruiz@example.com', 'K7QM2XRD9VHTPA3C', ORIGIN]) {
      expect(logged).not.toContain(secret);
    }
    expect(info).toHaveBeenCalled();
  });
});

describe('the AI routes (Phase 4)', () => {
  const PICK_BODY = { items: [{ key: 'lever|main|source|9d4c2b7e1f0a3c58|0', category: 'referral_source' as const,
    optionSetHash: '9d4c2b7e1f0a3c58', intendedValue: 'LinkedIn', aliases: [], label: 'How did you hear about us?',
    options: [{ index: 0, label: 'LinkedIn job post' }] }] };
  const TASK_ID = '3f6a2d1e-8b4c-4e7a-9d05-1c2b3a4f5e60';

  it('posts a pick within the server client’s rules, and takes a finished task (200) or the id to poll (202)', async () => {
    const { server, tailorit, timeouts } = client();
    tailorit.reply('POST /api/autofill/ai/pick', { json: { ...goldens.lookup, ignored: true } }, { once: true });
    expect(await server.aiPick(PICK_BODY)).toMatchObject({ ok: false, failure: 'bad-answer' });
    const golden = (await import('../contract/tailorit/v1/fixtures/AutofillPickTask/valid/golden.json')).default;
    tailorit.reply('POST /api/autofill/ai/pick', { json: golden }, { once: true });
    expect(await server.aiPick(PICK_BODY)).toEqual({ ok: true, value: { done: true, task: golden } });
    tailorit.reply('POST /api/autofill/ai/pick', { status: 202, json: { taskId: TASK_ID } }, { once: true });
    expect(await server.aiPick(PICK_BODY)).toEqual({ ok: true, value: { done: false, taskId: TASK_ID } });
    const sent = tailorit.requests.at(-1)!;
    expect(sent).toMatchObject({ method: 'POST', path: '/api/autofill/ai/pick', body: JSON.stringify(PICK_BODY) });
    expect(sent.init).toMatchObject({ credentials: 'omit', redirect: 'error', cache: 'no-store' });
    expect(sent.headers).toMatchObject({ 'x-tailorit-autofill-api': String(AUTOFILL_API_VERSION), authorization: `Bearer ${GOLDEN_TOKEN}` });
    expect(timeouts.at(-1)?.ms).toBe(SERVER_TIMEOUT_MS);
  });

  it('reads a 409 ai_busy as a conflict with its code, and a string index as an answer off the contract', async () => {
    const { server, tailorit } = client();
    tailorit.reply('POST /api/autofill/ai/pick', { status: 409, json: errorBody('ai_busy') }, { once: true });
    expect(await server.aiPick(PICK_BODY)).toMatchObject({ ok: false, failure: 'conflict', status: 409, code: 'ai_busy' });
    const golden = (await import('../contract/tailorit/v1/fixtures/AutofillPickTask/valid/golden.json')).default;
    const stringIndex = { ...golden, result: { picks: [{ ...golden.result.picks[0], index: '3' }] } };
    tailorit.reply('POST /api/autofill/ai/pick', { json: stringIndex }, { once: true });
    expect(await server.aiPick(PICK_BODY)).toMatchObject({ ok: false, failure: 'bad-answer' });
  });

  it('polls a task by its id, never cancels one, and refuses an id that is not one before any request', async () => {
    const { server, tailorit } = client();
    const running = (await import('../contract/tailorit/v1/fixtures/AutofillPickTask/valid/running.json')).default;
    tailorit.reply(`GET /api/ai/tasks/${TASK_ID}`, { json: running }, { once: true });
    expect(await server.aiTask(TASK_ID)).toEqual({ ok: true, value: running });
    expect('aiCancel' in server).toBe(false);
    const before = tailorit.requests.length;
    for (const id of ['../profile', 'ABC', TASK_ID.toUpperCase(), '']) {
      expect(await server.aiTask(id)).toMatchObject({ ok: false, failure: 'refused-path' });
    }
    expect(tailorit.requests.length).toBe(before);
  });
});

// ── snapshot build 2026-11-06 (contract6): TailorIT's API 6 ──
describe('GET /credentials (version 6: the page path)', () => {
  const CREDENTIAL = { host: '*', email: 'alex.rivera@example.com', password: 'dummy-password-not-real' };
  const GUEST = '/mascsr/default/mdf/recruitment/recruitment.html';

  it('names the host, and the page path as &path= where the caller names one: the pathname, never a query', async () => {
    const { server, tailorit } = client();
    tailorit.reply('GET /api/autofill/credentials', { json: CREDENTIAL });
    expect(await server.credential('workforcenow.adp.com', GUEST)).toEqual({ ok: true, value: CREDENTIAL });
    expect(await server.credential('acme.wd5.myworkdayjobs.com')).toMatchObject({ ok: true });
    const [adp, workday] = tailorit.requests.map((request) => new URL(request.url));
    expect([adp!.pathname, [...adp!.searchParams]]).toEqual(['/api/autofill/credentials',
      [['host', 'workforcenow.adp.com'], ['path', GUEST]]]);
    expect([...workday!.searchParams]).toEqual([['host', 'acme.wd5.myworkdayjobs.com']]);
  });

  it('never sends a path the contract would refuse (a query, a fragment, a space, no leading slash): the host alone', async () => {
    const { server, tailorit } = client();
    tailorit.reply('GET /api/autofill/credentials', { json: CREDENTIAL });
    for (const path of [`${GUEST}?cid=1`, `${GUEST}#top`, '/careers/my jobs', 'careers/', `/${'a'.repeat(2048)}`]) {
      expect(await server.credential('workforcenow.adp.com', path), path).toMatchObject({ ok: true });
    }
    for (const request of tailorit.requests) {
      expect([...new URL(request.url).searchParams]).toEqual([['host', 'workforcenow.adp.com']]);
      expect(request.url).not.toContain('cid=1');
      expect(request.url).not.toContain('#');
    }
    // A host that is no host name is still refused before any request.
    const before = tailorit.requests.length;
    expect(await server.credential('workforcenow.adp.com/x', GUEST)).toMatchObject({ ok: false, failure: 'refused-path' });
    expect(tailorit.requests.length).toBe(before);
  });
});
// ── end contract6 ──

// ── v5 p2-stream: a task's streamed view, and Prefer: respond-async ──
describe('the AI task stream (v5 p2-stream)', () => {
  const TASK_ID = '3f6a2d1e-8b4c-4e7a-9d05-1c2b3a4f5e60';
  const STREAM = `/api/ai/tasks/${TASK_ID}/stream`;
  const ANSWER_BODY = { items: [{ key: 'lever|main|t1|none|0', shape: 'text' as const, kind: 'text' as const,
    question: 'How many years of Go?', hint: '', section: '', optionSetHash: null, options: [], maxLength: 40 }],
  scope: 'standard' as const, jobText: '', company: 'Northwind', jobTitle: 'Engineer', resumeId: null, canaries: [] };
  const answer = { key: 'lever|main|t1|none|0', optionSetHash: null, index: null, text: 'Four years', basis: 'resume',
    reason: 'answered' };
  const sse = (...events: Array<Record<string, unknown> & { type: string }>) => new TextEncoder().encode(
    `: ping\n\n${events.map((event) => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join('')}`);
  const streamReply = (bytes: Uint8Array) => ({ bytes, headers: { 'Content-Type': 'text/event-stream; charset=utf-8' } });
  const finished = async () => (await import('../contract/tailorit/v1/fixtures/AutofillTaskView/valid/answer.json')).default;

  it.each([
    ['GET', STREAM, true],
    ['DELETE', STREAM, false],
    ['POST', STREAM, false],
    ['GET', `${STREAM}/x`, false],
    ['GET', '/api/ai/tasks/not-a-task/stream', false],
  ])('allows %s %s: %s', (method, path, allowed) => {
    expect(isAllowedRequest(method, path)).toBe(allowed);
  });

  it('reads each answer as it comes and answers the finished task, its headers within 25 s, each read within the idle limit', async () => {
    const { server, tailorit, timeouts } = client();
    const task = await finished();
    tailorit.reply(`GET ${STREAM}`, streamReply(sse({ type: 'answer', answer }, { type: 'task', task })));
    const heard: unknown[] = [];
    const read = await server.aiTaskStream(TASK_ID, { signal: new AbortController().signal,
      onEvent: (event) => heard.push(event) });
    expect(read).toEqual({ ok: true, value: task });
    expect(heard).toEqual([{ type: 'answer', answer }]);
    const sent = tailorit.requests.at(-1)!;
    expect(sent.headers).toMatchObject({ accept: 'text/event-stream', authorization: `Bearer ${GOLDEN_TOKEN}`,
      'x-tailorit-autofill-api': String(AUTOFILL_API_VERSION) });
    expect(sent.init).toMatchObject({ credentials: 'omit', redirect: 'error', cache: 'no-store' });
    expect(timeouts.map((timeout) => timeout.ms)).toEqual(expect.arrayContaining([SERVER_TIMEOUT_MS, AI_STREAM_IDLE_MS]));
  });

  it('answers null for a stream that ends without its task, and bad-answer for a message off the contract', async () => {
    const { server, tailorit } = client();
    const signal = new AbortController().signal;
    const read = () => server.aiTaskStream(TASK_ID, { signal, onEvent: () => undefined });
    tailorit.reply(`GET ${STREAM}`, streamReply(sse({ type: 'answer', answer })), { once: true });
    expect(await read()).toEqual({ ok: true, value: null });
    // An event named for another type, an answer off the contract, a body that is not JSON.
    const named = new TextEncoder().encode(`event: draft\ndata: ${JSON.stringify({ type: 'answer', answer })}\n\n`);
    tailorit.reply(`GET ${STREAM}`, streamReply(named), { once: true });
    expect(await read()).toMatchObject({ ok: false, failure: 'bad-answer' });
    tailorit.reply(`GET ${STREAM}`, streamReply(sse({ type: 'answer', answer: { ...answer, basis: null } })), { once: true });
    expect(await read()).toMatchObject({ ok: false, failure: 'bad-answer' });
    tailorit.reply(`GET ${STREAM}`, streamReply(new TextEncoder().encode('event: task\ndata: {\n\n')), { once: true });
    expect(await read()).toMatchObject({ ok: false, failure: 'bad-answer' });
    // JSON where a stream belongs.
    tailorit.reply(`GET ${STREAM}`, { json: await finished() }, { once: true });
    expect(await read()).toMatchObject({ ok: false, failure: 'bad-answer' });
  });

  it('answers not-found for a TailorIT without the stream, and refuses an id that is not one before any request', async () => {
    const { server, tailorit } = client();
    const signal = new AbortController().signal;
    const read = (id: string) => server.aiTaskStream(id, { signal, onEvent: () => undefined });
    expect(await read(TASK_ID)).toMatchObject({ ok: false, failure: 'not-found' });
    const before = tailorit.requests.length;
    for (const id of ['../profile', TASK_ID.toUpperCase(), '']) {
      expect(await read(id)).toMatchObject({ ok: false, failure: 'refused-path' });
    }
    expect(tailorit.requests.length).toBe(before);
  });

  it('gives up a stream quiet past the idle limit, or when the caller aborts: null, and the caller polls', async () => {
    let feed: ReadableStreamDefaultController<Uint8Array> | null = null;
    // A body its request's signal ends, as a browser's fetch does.
    const body = (signal: AbortSignal | null | undefined) => new ReadableStream<Uint8Array>({ start: (controller) => {
      feed = controller;
      signal?.addEventListener('abort', () => controller.error(new DOMException('The request was aborted.', 'AbortError')),
        { once: true });
    } });
    const timeouts: Array<{ ms: number; controller: AbortController }> = [];
    const { server } = client({ platform: {
      fetch: async (_url, init) => new Response(body(init?.signal), { headers: { 'Content-Type': 'text/event-stream',
        'X-TailorIT-Autofill-Api': String(AUTOFILL_API_VERSION) } }),
      timeout: (ms) => {
        const controller = new AbortController();
        timeouts.push({ ms, controller });
        return controller.signal;
      },
      now: () => START_MS,
    } });
    const heard: unknown[] = [];
    const quiet = server.aiTaskStream(TASK_ID, { signal: new AbortController().signal,
      onEvent: (event) => heard.push(event) });
    await vi.waitFor(() => expect(timeouts.some((timeout) => timeout.ms === AI_STREAM_IDLE_MS)).toBe(true));
    // The 25 s limit is on the headers alone: once they came, it ends nothing.
    // (Its timeout is the first asked for, before the request; the idle limit's come with each read.)
    expect(timeouts[0]!.ms).toBe(SERVER_TIMEOUT_MS);
    timeouts[0]!.controller.abort();
    feed!.enqueue(sse({ type: 'answer', answer }));
    await vi.waitFor(() => expect(heard).toHaveLength(1));
    for (const timeout of timeouts.slice(1)) timeout.controller.abort();
    expect(await quiet).toEqual({ ok: true, value: null });
    feed = null;
    const stop = new AbortController();
    const stopped = server.aiTaskStream(TASK_ID, { signal: stop.signal, onEvent: () => undefined });
    await vi.waitFor(() => expect(feed).not.toBeNull());
    stop.abort();
    expect(await stopped).toEqual({ ok: true, value: null });
  });

  it('keeps a CR LF split between two chunks one line end (the P2 review, security 7a)', async () => {
    const task = await finished();
    const text = [{ type: 'answer', answer }, { type: 'task', task }]
      .map((event) => `event: ${event.type}\r\ndata: ${JSON.stringify(event)}\r\n\r\n`).join('');
    // Each chunk ends right after a CR, so every CR LF is split between two chunks.
    const chunks = text.split(/(?<=\r)/).map((part) => new TextEncoder().encode(part));
    expect(chunks.length).toBeGreaterThan(6);
    const { server } = client({ platform: {
      fetch: async () => new Response(new ReadableStream<Uint8Array>({ start: (controller) => {
        for (const chunk of chunks) controller.enqueue(chunk);
        controller.close();
      } }), { headers: { 'Content-Type': 'text/event-stream', 'X-TailorIT-Autofill-Api': String(AUTOFILL_API_VERSION) } }),
      timeout: () => new AbortController().signal,
      now: () => START_MS,
    } });
    const heard: unknown[] = [];
    const read = await server.aiTaskStream(TASK_ID, { signal: new AbortController().signal,
      onEvent: (event) => heard.push(event) });
    expect(read).toEqual({ ok: true, value: task });
    expect(heard).toEqual([{ type: 'answer', answer }]);
  });

  it('asks an AI route with Prefer: respond-async only when told to', async () => {
    const { server, tailorit } = client();
    tailorit.reply('POST /api/autofill/ai/answer', { status: 202, json: { taskId: TASK_ID } });
    expect(await server.aiAnswer(ANSWER_BODY, { async: true })).toEqual({ ok: true, value: { done: false, taskId: TASK_ID } });
    expect(tailorit.requests.at(-1)!.headers.prefer).toBe('respond-async');
    await server.aiAnswer(ANSWER_BODY);
    expect(tailorit.requests.at(-1)!.headers.prefer).toBeUndefined();
  });
});

// ── v2.0 P9 (autofill API 8: ai_usage_exhausted) ──
describe('v2.0 P9: the person’s AI usage used up (ai_usage_exhausted, API 8)', () => {
  const PICK_BODY = { items: [{ key: 'lever|main|source|9d4c2b7e1f0a3c58|0', category: 'referral_source' as const,
    optionSetHash: '9d4c2b7e1f0a3c58', intendedValue: 'LinkedIn', aliases: [], label: 'How did you hear about us?',
    options: [{ index: 0, label: 'LinkedIn job post' }] }] };

  // Undo proof: drop refusalOf's ai_usage_exhausted branch and the 429 reads rate-limited, with its long wait.
  it('reads it as TailorIT’s AI unavailable: a server error with its code, and no wait for the daily reset', async () => {
    const { server, tailorit } = client();
    tailorit.reply('POST /api/autofill/ai/pick', { status: 429, headers: { 'retry-after': '36000' },
      json: errorBody('ai_usage_exhausted', { retryAfterSeconds: 36_000 }) }, { once: true });
    const answer = await server.aiPick(PICK_BODY);
    // v2.0 fix wave (REQ-1): with TailorIT's words for it.
    expect(answer).toEqual({ ok: false, failure: 'server-error', status: 429, code: 'ai_usage_exhausted',
      message: 'Refused.' });
    // As a 503 ai_unavailable reads.
    tailorit.reply('POST /api/autofill/ai/pick', { status: 503, json: errorBody('ai_unavailable') }, { once: true });
    expect(await server.aiPick(PICK_BODY)).toMatchObject({ ok: false, failure: 'server-error', code: 'ai_unavailable' });
    // Any other 429 is TailorIT's rate limit, as before.
    tailorit.reply('POST /api/autofill/ai/pick', { status: 429, json: errorBody('rate_limited', { retryAfterSeconds: 12 }) },
      { once: true });
    expect(await server.aiPick(PICK_BODY)).toMatchObject({ ok: false, failure: 'rate-limited', retryAfterSeconds: 12 });
  });

  // Undo proof: drop tailor.ts's ai_usage_exhausted and these say 'unavailable' and 'failed'.
  it('ends a tailoring as AI unavailable, refused at its start or failed by TailorIT', () => {
    expect(tailorRefusalOf({ ok: false, failure: 'server-error', status: 429, code: 'ai_usage_exhausted' }))
      .toBe('ai-unavailable');
    expect(tailorRefusalOf({ ok: false, failure: 'server-error', status: 503, code: 'ai_unavailable' }))
      .toBe('ai-unavailable');
    expect(tailorRefusalOf({ ok: false, failure: 'rate-limited', status: 429, code: 'rate_limited' })).toBe('rate-limited');
  });
});
// ── end v2.0 P9 ──

// ── v2.0 fix wave (REQ-1) ──
describe('v2.0 fix wave REQ-1: TailorIT’s words kept for its AI’s two refusals alone', () => {
  const PICK_BODY = { items: [{ key: 'lever|main|source|9d4c2b7e1f0a3c58|0', category: 'referral_source' as const,
    optionSetHash: '9d4c2b7e1f0a3c58', intendedValue: 'LinkedIn', aliases: [], label: 'How did you hear about us?',
    options: [{ index: 0, label: 'LinkedIn job post' }] }] };
  const USAGE = 'You’ve used your AI usage. Get extra credit or use your own AI via MCP.';

  // Undo proof: drop refusalOf's kept words (or errorOf's message) and neither answer carries them.
  it('keeps the message of ai_usage_exhausted and ai_unavailable, and drops every other refusal’s', async () => {
    const { server, tailorit } = client();
    tailorit.reply('POST /api/autofill/ai/pick', { status: 429, headers: { 'retry-after': '36000' },
      json: { error: { code: 'ai_usage_exhausted', message: USAGE, retryAfterSeconds: 36_000 } } }, { once: true });
    expect(await server.aiPick(PICK_BODY)).toEqual({ ok: false, failure: 'server-error', status: 429,
      code: 'ai_usage_exhausted', message: USAGE });
    tailorit.reply('POST /api/autofill/ai/pick', { status: 503, json: errorBody('ai_unavailable') }, { once: true });
    expect(await server.aiPick(PICK_BODY)).toMatchObject({ ok: false, failure: 'server-error', status: 503,
      code: 'ai_unavailable', message: 'Refused.' });
    for (const [status, code] of [[409, 'ai_busy'], [429, 'rate_limited'], [400, 'validation_failed'], [403, 'forbidden'],
      [500, 'internal']] as const) {
      tailorit.reply('POST /api/autofill/ai/pick', { status, json: errorBody(code) }, { once: true });
      expect(await server.aiPick(PICK_BODY), code).not.toHaveProperty('message');
    }
  });
});
// ── end v2.0 fix wave ──

// ── 2026-12-12: the client's fixes ──
describe('2026-12-12: the words of a payer’s limit and of an AI route’s 404; the finer categories sent again', () => {
  const PICK_BODY = { items: [{ key: 'lever|main|source|9d4c2b7e1f0a3c58|0', category: 'referral_source' as const,
    optionSetHash: '9d4c2b7e1f0a3c58', intendedValue: 'LinkedIn', aliases: [], label: 'How did you hear about us?',
    options: [{ index: 0, label: 'LinkedIn job post' }] }] };
  const DRAFT_BODY = { questions: [{ key: 'k', question: 'Why us?', maxLength: 500 }], jobText: '', company: '',
    jobTitle: '', resumeId: 'resume-1', canaries: [] };
  const PAYER = 'This stopped: the person who started it reached their AI limit.';

  // Undo proof: drop payer_limit from AI_REFUSAL_CODES, or refusalOf's aiRoute, and the words are gone.
  it('keeps a 403 payer_limit’s words, and an AI route’s 404 not_found’s, never another route’s', async () => {
    const { server, tailorit } = client();
    tailorit.reply('POST /api/autofill/ai/pick', { status: 403, json: { error: { code: 'payer_limit', message: PAYER } } },
      { once: true });
    expect(await server.aiPick(PICK_BODY)).toEqual({ ok: false, failure: 'forbidden', status: 403, code: 'payer_limit',
      message: PAYER });
    tailorit.reply('POST /api/autofill/ai/draft', { status: 404,
      json: { error: { code: 'not_found', message: 'That resume was not found.' } } }, { once: true });
    expect(await server.aiDraft(DRAFT_BODY)).toEqual({ ok: false, failure: 'not-found', status: 404, code: 'not_found',
      message: 'That resume was not found.' });
    tailorit.reply('POST /api/autofill/forms/known', { status: 404, json: errorBody('not_found') }, { once: true });
    expect(await server.knownForm({ jobId: 1 })).not.toHaveProperty('message');
  });

  // Undo proof: drop the resend (refusedCategories) and the form's questions go to POST /applied, lost.
  it('sends a submission and a saved answer once more with the coarse categories after a 400 validation_failed', async () => {
    const { server, tailorit } = client();
    const submitted = { lookup: { ats: null, job: null, application: null, suggestedResume: null }, job: 'shared',
      questionsAdded: 1, questionsKnown: 0, answersKept: 0 };
    tailorit.reply('POST /api/autofill/submissions', { json: submitted });
    tailorit.reply('POST /api/autofill/submissions', { status: 400, json: errorBody('validation_failed') }, { once: true });
    const question = { ref: 'workday|main|sup|none|0', questionKey: 'supervisor name', label: 'Supervisor name',
      kind: 'text' as const, options: [], optionSetHash: '', section: 'main', required: false, step: 0, position: 0 };
    const body = { jobId: 1042, questions: [{ ...question, category: 'supervisor_name' as const },
      { ...question, ref: 'workday|main|g|none|0', questionKey: 'gender', label: 'Gender', category: 'eeo_gender' as const },
      { ...question, ref: 'workday|main|r|none|0', questionKey: 'source', label: 'Source',
        category: 'referral_source' as const }] };
    expect(await server.submissions(body)).toMatchObject({ ok: true });
    const sent = tailorit.requests.filter((request) => request.path === '/api/autofill/submissions')
      .map((request) => (JSON.parse(request.body!) as typeof body).questions.map((entry) => entry.category));
    expect(sent).toEqual([['supervisor_name', 'eeo_gender', 'referral_source'], [null, 'sensitive_eeo', 'referral_source']]);
    // Nothing finer to map: no second request (the 400 stands, and POST /applied records the application).
    tailorit.reply('POST /api/autofill/submissions', { status: 400, json: errorBody('validation_failed') }, { once: true });
    expect(await server.submissions({ ...body, questions: [{ ...question, category: null }] }))
      .toMatchObject({ ok: false, failure: 'bad-request' });
    expect(tailorit.count('POST /api/autofill/submissions')).toBe(3);
    // PUT /answers likewise.
    tailorit.reply('PUT /api/autofill/answers', { status: 400, json: errorBody('validation_failed') }, { once: true });
    const answer = { questionKey: 'supervisor name', optionSetHash: '', scope: '', fieldKind: 'text' as const,
      questionLabel: 'Supervisor name', platform: null, answer: { kind: 'text' as const, text: 'Dana Lee' },
      category: 'supervisor_name' as const };
    expect(await server.putAnswer(answer)).toMatchObject({ ok: true });
    const puts = tailorit.requests.filter((request) => request.method === 'PUT')
      .map((request) => (JSON.parse(request.body!) as { category: string | null }).category);
    expect(puts).toEqual(['supervisor_name', null]);
  });

  // 2026-12-13 (`basicInfo`; the owner: "AI request will be run only 1(not for every user, just first user)"): a
  // TailorIT of 2026-12-11 or 12 refuses the basic-information categories alone, and keeps the other finer ones; an
  // older one refuses those too. Undo proof: one resend with every finer category coarse, and eeo_gender is lost to the
  // first; or none after the first refusal, and the questions are lost to POST /applied.
  it('sends a submission with the basic-information categories coarse first, then every finer one', async () => {
    const { server, tailorit } = client();
    const submitted = { lookup: { ats: null, job: null, application: null, suggestedResume: null }, job: 'shared',
      questionsAdded: 1, questionsKnown: 0, answersKept: 0 };
    tailorit.reply('POST /api/autofill/submissions', { json: submitted });
    tailorit.reply('POST /api/autofill/submissions', { status: 400, json: errorBody('validation_failed') }, { once: true });
    const question = { ref: 'adp|main|county|none|0', questionKey: 'county', label: 'County', kind: 'text' as const,
      options: [], optionSetHash: '', section: 'main', required: false, step: 0, position: 0 };
    const body = { jobId: 1042, questions: [{ ...question, category: 'county' as const },
      { ...question, ref: 'adp|main|g|none|0', questionKey: 'gender', label: 'Gender', category: 'eeo_gender' as const },
      { ...question, ref: 'adp|main|sms|none|0', questionKey: 'texts', label: 'Texts', kind: 'checkbox' as const,
        category: 'text_messages' as const }] };
    const categories = () => tailorit.requests.filter((request) => request.path === '/api/autofill/submissions')
      .map((request) => (JSON.parse(request.body!) as typeof body).questions.map((entry) => entry.category));
    // A TailorIT of 2026-12-12: refused once, kept with its finer categories.
    expect(await server.submissions(body)).toMatchObject({ ok: true });
    expect(categories()).toEqual([['county', 'eeo_gender', 'text_messages'], [null, 'eeo_gender', 'consent']]);
    // An older one: refused twice, kept with every category coarse.
    const refused = { status: 400, json: errorBody('validation_failed') };
    tailorit.reply('POST /api/autofill/submissions', refused, { once: true });
    tailorit.reply('POST /api/autofill/submissions', refused, { once: true });
    expect(await server.submissions(body)).toMatchObject({ ok: true });
    expect(categories().slice(2)).toEqual([['county', 'eeo_gender', 'text_messages'], [null, 'eeo_gender', 'consent'],
      [null, 'sensitive_eeo', 'consent']]);
  });
});
// ── end 2026-12-12 ──

// ── v3.0 X1-EXT (autofill API 9) ──
describe('v3.0 X1-EXT: POST /jobs/:jobId/closed, the closed-link report', () => {
  const REPORT = { url: 'https://jobs.smartrecruiters.com/Northwind/744000159908317-engineer?trid=abc', signal: 'marker' as const,
    marker: 'smartrecruiters.expired' as const, via: 'page' as const, seenAt: '2026-11-14T18:00:00.000Z' };
  const LIMIT = 'You can report up to 50 closed jobs a day. You can report more after 12:00 AM Pacific Time.';

  it('posts the report for the job, naming the page to TailorIT as every address is, and reads its outcome', async () => {
    const { server, tailorit } = client();
    tailorit.reply('POST /api/autofill/jobs/1042/closed', { json: { outcome: 'queued' } });
    expect(await server.closedReport(1042, REPORT)).toEqual({ ok: true, value: { outcome: 'queued' } });
    const [request] = tailorit.requests;
    expect([request!.method, request!.path]).toEqual(['POST', '/api/autofill/jobs/1042/closed']);
    expect(request!.headers['x-tailorit-autofill-api']).toBe(String(AUTOFILL_API_VERSION));
    // SmartRecruiters' page is named by its posting's canonical address (tailoritAddressOf): no tracking parameter.
    expect(JSON.parse(request!.body!)).toEqual({ ...REPORT,
      url: 'https://jobs.smartrecruiters.com/Northwind/744000159908317' });
  });

  it('refuses a job id that is no positive integer, or a body the contract refuses, before any request', async () => {
    const { server, tailorit } = client();
    tailorit.reply('POST /api/autofill/jobs/1042/closed', { json: { outcome: 'queued' } });
    for (const jobId of [0, -1, 1.5, Number.NaN]) {
      expect(await server.closedReport(jobId, REPORT), String(jobId)).toEqual({ ok: false, failure: 'bad-request' });
    }
    expect(await server.closedReport(1042, { ...REPORT, signal: 'person' })).toEqual({ ok: false, failure: 'bad-request' });
    expect(await server.closedReport(1042, { ...REPORT, extra: 'page text' } as never)).toMatchObject({ ok: true });
    // A key the contract does not name is stripped by its schema, never sent.
    expect(JSON.parse(tailorit.requests.at(-1)!.body!)).not.toHaveProperty('extra');
    expect(tailorit.requests).toHaveLength(1);
  });

  it("keeps TailorIT's words and its reset for the daily cap (429 rate_limited), and drops them for any other refusal", async () => {
    const { server, tailorit } = client();
    tailorit.reply('POST /api/autofill/jobs/1042/closed', { status: 429, json: { error: { code: 'rate_limited', message: LIMIT,
      resetAt: '2026-11-15T08:00:00.000Z' } } }, { once: true });
    expect(await server.closedReport(1042, REPORT)).toMatchObject({ ok: false, failure: 'rate-limited', status: 429,
      code: 'rate_limited', message: LIMIT, resetAt: '2026-11-15T08:00:00.000Z' });
    tailorit.reply('POST /api/autofill/jobs/1042/closed', { status: 404, json: errorBody('not_found') }, { once: true });
    const missing = await server.closedReport(1042, REPORT);
    expect(missing).toMatchObject({ ok: false, failure: 'not-found', status: 404, code: 'not_found' });
    expect(missing).not.toHaveProperty('message');
    // Another route's 429 keeps neither (the lookup's rate limit).
    tailorit.reply('POST /api/autofill/lookup', { status: 429, json: { error: { code: 'rate_limited', message: LIMIT,
      resetAt: '2026-11-15T08:00:00.000Z' } } }, { once: true });
    const lookup = await server.lookup({ url: REPORT.url, includePostingText: false });
    expect(lookup).not.toHaveProperty('message');
    expect(lookup).not.toHaveProperty('resetAt');
  });
});
// ── end v3.0 X1-EXT ──

// ── v3.9.1 (TailorIT's v391 AUTO) ──
describe('v3.9.1: POST /jobs/report, the automatic job adds', () => {
  const BULLHORN = 'https://www.northwind-staffing.dev/wp-content/plugins/bullhorn-oscp/#/jobs/188';

  it('posts the address as the caller names it (a Bullhorn portal keeps its #/jobs/<id>), and reads 202 { queued }', async () => {
    const { server, tailorit } = client();
    tailorit.reply('POST /api/autofill/jobs/report', { status: 202, json: { queued: true } });
    expect(await server.jobReport({ url: BULLHORN })).toEqual({ ok: true, value: { queued: true } });
    const [request] = tailorit.requests;
    expect([request!.method, request!.path, request!.init.credentials]).toEqual(['POST', '/api/autofill/jobs/report', 'omit']);
    expect(request!.headers.authorization).toBe(`Bearer ${GOLDEN_TOKEN}`);
    expect(JSON.parse(request!.body!)).toEqual({ url: BULLHORN });
    tailorit.reply('POST /api/autofill/jobs/report', { json: { queued: false } });
    expect(await server.jobReport({ url: BULLHORN })).toEqual({ ok: true, value: { queued: false } });
  });

  it('refuses a body the contract refuses before any request, and reads an older TailorIT\'s 404 as not-found', async () => {
    const { server, tailorit } = client();
    expect(await server.jobReport({ url: '' })).toEqual({ ok: false, failure: 'bad-request' });
    expect(await server.jobReport({ url: BULLHORN, page: 'text' } as never)).toEqual({ ok: false, failure: 'bad-request' });
    expect(tailorit.requests).toHaveLength(0);
    expect(await server.jobReport({ url: BULLHORN })).toMatchObject({ ok: false, failure: 'not-found', status: 404 });
  });
});

// v3.9.1 FIX-EXT (D1; the review's ext-H1, M1, M2, M3): Add names a page TailorIT's posting patterns name by the
// pattern's address, any other as every request does (tailoritAddressOf). Undo proof: name every Add by
// tailoritAddressOf again and the first four fail.
describe('v3.9.1 FIX-EXT: POST /jobs, the address Add sends', () => {
  it.each([
    ['a Bullhorn portal: its #/jobs/<id>, not the portal page',
      'https://www.northwind-staffing.dev/wp-content/plugins/bullhorn-oscp/?jr_id=6af7#/jobs/188/apply',
      'https://www.northwind-staffing.dev/wp-content/plugins/bullhorn-oscp/#/jobs/188'],
    ['a Taleo Business Edition requisition: a made-up crumb, email and tracking id dropped',
      'https://chp.tbe.taleo.net/chp02/ats/careers/v2/viewRequisition?org=ACME&cws=3&rid=2741&_s.crb=MADEUP&email=ada%40example.com&utm_source=x#x',
      'https://chp.tbe.taleo.net/chp02/ats/careers/v2/viewRequisition?org=ACME&cws=3&rid=2741'],
    ['a SmartRecruiters uuid whose first group is all digits: whole',
      'https://jobs.smartrecruiters.com/AcmeRobotics1/11111111-2222-4333-8444-555555555555?trid=abc',
      'https://jobs.smartrecruiters.com/AcmeRobotics1/11111111-2222-4333-8444-555555555555'],
    ['a Dayforce posting: its locale',
      'https://jobs.dayforcehcm.com/en-GB/acmeinsurance/candidateportal/jobs/2468?jr_id=6b04',
      'https://jobs.dayforcehcm.com/en-GB/acmeinsurance/candidateportal/jobs/2468'],
    ['a page no pattern names: as before (a company page by its origin, path and gh_jid)',
      'https://careers.acme-robotics.dev/jobs/robotics-engineer?gh_jid=4012345678&utm_source=x',
      'https://careers.acme-robotics.dev/jobs/robotics-engineer?gh_jid=4012345678'],
  ])('%s', async (_name, page, address) => {
    const { server, tailorit } = client();
    await server.addJob({ url: page });
    const [request] = tailorit.requests;
    expect([request!.method, request!.path]).toEqual(['POST', '/api/autofill/jobs']);
    expect(JSON.parse(request!.body!)).toEqual({ url: address });
  });
});
// ── end v3.9.1 ──

// v3.9.2 (TailorIT's plan X-5): GET /ai/usage, whether the person's AI use is used up for today.
describe('v3.9.2: GET /ai/usage', () => {
  it('reads { usedUp, message } with the token, no body, and an older TailorIT’s 404 as not-found', async () => {
    const { server, tailorit } = client();
    const words = "Today's AI use is used up: get extra credit, or use your own AI via MCP.";
    tailorit.reply('GET /api/autofill/ai/usage', { json: { usedUp: true, message: words } });
    expect(await server.aiUsage()).toEqual({ ok: true, value: { usedUp: true, message: words } });
    const [request] = tailorit.requests;
    expect([request!.method, request!.path, request!.init.credentials, request!.body ?? null])
      .toEqual(['GET', '/api/autofill/ai/usage', 'omit', null]);
    expect(request!.headers.authorization).toBe(`Bearer ${GOLDEN_TOKEN}`);
    tailorit.reply('GET /api/autofill/ai/usage', { json: { usedUp: false, message: null } });
    expect(await server.aiUsage()).toEqual({ ok: true, value: { usedUp: false, message: null } });
    tailorit.reply('GET /api/autofill/ai/usage', { json: { usedUp: 'yes' } });
    expect(await server.aiUsage()).toMatchObject({ ok: false, failure: 'bad-answer' });
    const older = client();
    expect(await older.server.aiUsage()).toMatchObject({ ok: false, failure: 'not-found', status: 404 });
  });
});
