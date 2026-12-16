/*
 * The TailorIT mock's own tests (e2e/mock-server/mock.mjs). The e2e suite trusts the mock to answer as TailorIT does,
 * so each answer is checked against the copied contract itself: every route of the contract's table and its schema,
 * the token rules of TailorIT's middleware, a connect code's single use, the scripted answers, and the request log's
 * redaction. The mock runs here in-process on an ephemeral loopback port: never on 3190, which an e2e run may hold,
 * and never on TailorIT's own ports.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { z } from 'zod';
import {
  answerInFormat,
  ATS_KINDS,
  AUTOFILL_ANSWER_FORMATS,
  AUTOFILL_API_VERSION,
  AUTOFILL_CONTRACT_SCHEMAS,
  AUTOFILL_ROUTES,
  AutofillAddJobResponseSchema,
  AutofillAnswerTaskSchema,
  AutofillClassifyTaskSchema,
  AutofillConnectResponseSchema,
  AutofillCoverLetterResponseSchema,
  AutofillCoverLetterStatusSchema,
  AutofillCoverLetterTextSchema,
  AutofillDraftTaskSchema,
  AutofillErrorBodySchema,
  AutofillLookupResponseSchema,
  AutofillPickTaskSchema,
  AutofillRedeemResponseSchema,
  AutofillResumeListSchema,
  PutAutofillProfileResponseSchema,
  AutofillSavedAnswerListSchema,
  AutofillSavedAnswerSchema,
  AutofillSessionSchema,
  AutofillTaskAcceptedSchema,
  AutofillTaskViewSchema,
  ConnectCodeSchema,
  normalizeConnectCode,
  signInHostCovered,
  // v3.0 X1-EXT (API 9)
  AUTOFILL_CLOSED_MARKERS,
  AUTOFILL_CLOSED_SIGNALS,
  AUTOFILL_CLOSED_VIA,
  AutofillClosedReportResponseSchema,
} from '../src/contract/tailorit';
import {
  AMOUNT_ANSWER,
  answerInFormat as mockAnswerInFormat,
  CLEAN_DRAFT,
  CLEAN_REWRITE,
  CONTRACT_ROUTES,
  EXTENSION_ID,
  CLEAN_ANSWER,
  FORMAT_ANSWERS,
  GOLDEN_LETTER,
  GOLDEN_LETTER_TEXT,
  GOLDEN_RESUME,
  GOLDEN_TAILOR_TASK,
  TAILOR_LINE,
  TAILORED_RESUME,
  MOCK_API_VERSION,
  EXTENSION_ROUTES, // v3.9.1
  MOCK_SCENARIOS,
  connectScopes,
  DAILY_LIMIT_MESSAGE,
  example,
  extensionIdOf,
  goldenLetterBytes,
  goldenResumeBytes,
  normalizeCode,
  startMock,
  // v3.0 X1-EXT (API 9)
  CLOSED_LIMIT_MESSAGE,
  CLOSED_MARKER_PLACES,
  CLOSED_SIGNALS,
  CLOSED_VIA,
  JOB_CREDIT, // v3.0 FIX-EXT (REQ-1)
} from '../e2e/mock-server/mock.mjs';
import { creditOf } from '../src/background/job-credit'; // v3.0 FIX-EXT (REQ-1)

/** A file of this repository, wherever the tests run from. */
const repoFile = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url));
const repoJson = (path: string): unknown => JSON.parse(repoFile(path).toString('utf8'));

const TOKEN = (example('AutofillRedeemResponse') as { token: string }).token;
const API = 'X-TailorIT-Autofill-Api';
/** The version the mock speaks: the contract's (version 3). */
const V = String(MOCK_API_VERSION);
const CLIENT = { browser: 'other', extensionVersion: '0.1.0', os: 'windows' };
const EXTENSION_ORIGIN = `chrome-extension://${EXTENSION_ID}`;

let mock: Awaited<ReturnType<typeof startMock>>;
beforeAll(async () => {
  mock = await startMock({ port: 0, hosts: ['127.0.0.1'] });
});
afterAll(() => mock.close());
afterEach(() => mock.reset());

interface Call {
  method?: string;
  headers?: Record<string, string>;
  json?: unknown;
}

function call(path: string, { method = 'GET', headers = {}, json }: Call = {}): Promise<Response> {
  const init: RequestInit = { method, headers: json === undefined ? headers : { 'Content-Type': 'application/json', ...headers } };
  if (json !== undefined) init.body = JSON.stringify(json);
  return fetch(`${mock.url}${path}`, init);
}

/** A request as the extension's worker sends it: the golden token and this version. */
const asToken = (extra: Record<string, string> = {}) => ({ Authorization: `Bearer ${TOKEN}`, [API]: V, ...extra });

async function errorCode(response: Response): Promise<string> {
  return AutofillErrorBodySchema.parse(await response.json()).error.code;
}

/** Mints a code on the stand-in Settings page's behalf (the sign-in box, version 3, unticked unless asked). */
async function mintCode(includeSensitive = true, allowSignIn?: boolean): Promise<string> {
  const response = await call('/api/autofill/connect', { method: 'POST', json: { includeSensitive, allowSignIn } });
  expect(response.status).toBe(201);
  return AutofillConnectResponseSchema.parse(await response.json()).code;
}

function redeem(code: string, headers: Record<string, string> = { Origin: EXTENSION_ORIGIN }): Promise<Response> {
  return call('/api/autofill/connect/redeem', { method: 'POST', headers, json: { code, client: CLIENT } });
}

async function scenario(name: keyof typeof MOCK_SCENARIOS, options: { times?: number; delayMs?: number } = {}): Promise<void> {
  const response = await call('/__mock/scenario', { method: 'POST', json: { name, ...options } });
  expect(response.status).toBe(204);
}

/** v5 p2-stream: the data of each server-sent event, parsed, its `event:` name checked against its type. */
function sseEvents(text: string): Array<{ type: string } & Record<string, unknown>> {
  return text.split('\n\n').filter((message) => /^data: /m.test(message)).map((message) => {
    const name = /^event: (.*)$/m.exec(message)?.[1];
    const event = JSON.parse(/^data: (.*)$/m.exec(message)![1]!) as { type: string } & Record<string, unknown>;
    expect(name).toBe(event.type);
    return event;
  });
}

/** The contract's golden pick task, which the mock always holds. */
const GOLDEN_TASK_ID = (example('AutofillPickTask') as { id: string }).id;
const pathOf = (route: { path: string }) => route.path.replace(':jobId', '1042') // v3.0 X1-EXT: a job id (API 9)
  .replace(':id', route.path.startsWith('/api/ai/tasks/') ? GOLDEN_TASK_ID
  : route.path.startsWith('/api/autofill/cover-letters/') ? GOLDEN_LETTER.id
    // v1.4 F: the contract's golden tailoring, which the mock always holds.
    : route.path.startsWith('/api/autofill/tailor/') ? GOLDEN_TAILOR_TASK.id : GOLDEN_RESUME.id);
const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

describe('the routes', () => {
  it("are the contract's own table, read from contract.json", () => {
    expect(JSON.parse(JSON.stringify(CONTRACT_ROUTES))).toEqual(JSON.parse(JSON.stringify(AUTOFILL_ROUTES)));
  });

  const extensionRoutes = AUTOFILL_ROUTES.filter((route) => route.caller === 'token' || route.caller === 'either');
  it.each(extensionRoutes.map((route) => [`${route.method} ${route.path}`, route] as const))(
    '%s answers the extension its contract status and schema, naming the contract version',
    async (_, route) => {
      // A saved answer is deleted by its id: the one a PUT of the golden body gives it (Phase 6).
      let path = pathOf(route);
      if (route.path === '/api/autofill/answers/:id') {
        const put = await call('/api/autofill/answers', { method: 'PUT', headers: asToken(),
          json: example('PutAutofillSavedAnswerBody') });
        path = `/api/autofill/answers/${AutofillSavedAnswerSchema.parse(await put.json()).id}`;
      }
      // A result is for a row the queue holds, running for this connection (v3 Phase 5: TailorIT's rules).
      if (route.path === '/api/autofill/agent/:id/result') {
        const id = '7c1e4f2a-9b3d-4a6e-8f50-2d9c1b7e3a64';
        await call('/__mock/agent', { method: 'POST', json: { items: [{ id, jobId: 1, company: 'Northwind', title: 'Engineer',
          url: 'https://job-boards.greenhouse.io/northwind/jobs/1', resumeId: null }] } });
        await call('/api/autofill/agent/next', { headers: asToken() });
        path = `/api/autofill/agent/${id}/result`;
      }
      // v1.5 QX: the Queue tab's run takes a row the queue holds, queued (TailorIT v1.5 Q2's rules).
      if (route.path === '/api/autofill/agent/:id/opened') {
        const id = '7c1e4f2a-9b3d-4a6e-8f50-2d9c1b7e3a65';
        await call('/__mock/agent', { method: 'POST', json: { items: [{ id, jobId: 2, company: 'Northwind', title: 'Engineer',
          url: 'https://job-boards.greenhouse.io/northwind/jobs/2', resumeId: null }] } });
        path = `/api/autofill/agent/${id}/opened`;
      }
      // The job-site sign-in needs credentials:read, which the token holds only when the person allowed it (version 3).
      if (route.scope === 'credentials:read') await scenario('sign-in-allowed');
      const sendsBody = (route.method === 'POST' || route.method === 'PUT') && route.request !== null;
      const response = await call(path, { method: route.method, headers: asToken(),
        json: sendsBody ? example(route.request!) : undefined });
      expect(response.status).toBe(route.status);
      expect(response.headers.get(API)).toBe(V);
      // v5 p2-stream: a task's streamed view is server-sent events, each message's data one AutofillTaskStreamEvent.
      if (route.path === '/api/ai/tasks/:id/stream') {
        expect(response.headers.get('cache-control')).toBe('no-store, no-transform');
        expect(response.headers.get('content-type')).toMatch(/^text\/event-stream/);
        const events = sseEvents(await response.text());
        expect(events.map((event) => event.type)).toEqual(['task']);
        for (const event of events) expect(AUTOFILL_CONTRACT_SCHEMAS[route.response!].safeParse(event).success).toBe(true);
        return;
      }
      expect(response.headers.get('cache-control')).toBe('no-store');
      if (route.response !== null) {
        const schema: z.ZodType = AUTOFILL_CONTRACT_SCHEMAS[route.response];
        expect(schema.safeParse(await response.json()).success).toBe(true);
      }
    },
  );

  const settingsRoutes = AUTOFILL_ROUTES.filter((route) => route.caller === 'session' && route.path !== '/api/autofill/connect');
  it.each(settingsRoutes.map((route) => [`${route.method} ${route.path}`, route] as const))(
    "%s answers the signed-in Settings page its contract example, and refuses a token",
    async (_, route) => {
      const json = (route.method === 'POST' || route.method === 'PUT') && route.request !== null ? example(route.request) : undefined;
      const page = await call(pathOf(route), { method: route.method, json });
      expect(page.status).toBe(route.status);
      if (route.response !== null) expect(await page.json()).toEqual(example(route.response));
      const token = await call(pathOf(route), { method: route.method, headers: asToken(), json });
      expect([token.status, token.headers.get(API), await errorCode(token)]).toEqual([403, V, 'forbidden']);
    },
  );

  it('wraps the golden profile and its sensitive part in their envelopes', async () => {
    const profile = await (await call('/api/autofill/profile', { headers: asToken() })).json();
    expect(profile).toEqual({ ...example('AutofillProfileEnvelope'), profile: repoJson('fixtures/profiles/alex-rivera.profile.json') });
    const sensitive = await (await call('/api/autofill/profile/sensitive', { headers: asToken() })).json();
    expect(sensitive).toEqual({ ...example('AutofillSensitiveEnvelope'),
      sensitive: repoJson('fixtures/profiles/alex-rivera.sensitive.json') });
  });

  it("names the golden resume in the lookup's suggestion and in the resume list", async () => {
    const lookup = AutofillLookupResponseSchema.parse(await (await call('/api/autofill/lookup',
      { method: 'POST', headers: asToken(), json: { url: 'https://jobs.lever.co/x/y/apply', includePostingText: true } })).json());
    expect(lookup.suggestedResume).toEqual({ id: GOLDEN_RESUME.id, label: GOLDEN_RESUME.label, kind: 'built', fileKind: 'pdf',
      fileName: 'Alex Rivera Resume.pdf', reason: 'application' });
    expect(lookup.job?.postingText).toBeUndefined();
    const list = await (await call('/api/autofill/resumes', { headers: asToken() })).json() as { items: Array<{ id: string; fileName: string }> };
    expect(list.items.find((item) => item.id === GOLDEN_RESUME.id)?.fileName).toBe(GOLDEN_RESUME.fileName);
  });

  it('sends the golden PDF with its kind and its SHA-256, which only that resume id answers', async () => {
    const response = await call(`/api/autofill/resumes/${GOLDEN_RESUME.id}/file`, { headers: asToken() });
    const bytes = new Uint8Array(await response.arrayBuffer());
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/pdf');
    expect(response.headers.get('x-tailorit-file-kind')).toBe('pdf');
    expect(response.headers.get('x-tailorit-sha256')).toBe(sha256(bytes));
    expect(Buffer.from(bytes)).toEqual(repoFile('e2e/mock-server/golden-resume.pdf'));
    expect(new TextDecoder().decode(bytes.subarray(0, 5))).toBe('%PDF-');
    expect([GOLDEN_RESUME.size, GOLDEN_RESUME.sha256]).toEqual([bytes.byteLength, sha256(goldenResumeBytes())]);
    expect(bytes.byteLength).toBeLessThan(4096);
    const other = await call('/api/autofill/resumes/7d9f2b14-3e6a-4f80-b2c5-91e3a7d4f650/file', { headers: asToken() });
    expect([other.status, other.headers.get(API), await errorCode(other)]).toEqual([404, V, 'not_found']);
  });

  // 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
  // profiles. They will be fetched from resume."): a run's only source of them.
  it("reads the golden resume's roles and skills as the golden profile's, with no employer details; four under profile-four-jobs",
    async () => {
      const facts = async () => AUTOFILL_CONTRACT_SCHEMAS.AutofillResumeFacts.parse(await (await call(
        `/api/autofill/resumes/${GOLDEN_RESUME.id}/facts`, { headers: asToken() })).json());
      const golden = repoJson('fixtures/profiles/alex-rivera.profile.json') as { skills: string[];
        experience: Array<Record<string, unknown>> };
      const read = await facts();
      expect(read).toMatchObject({ resumeId: GOLDEN_RESUME.id, skills: golden.skills, fromAi: false });
      const roleOf = (role: Record<string, unknown>) => [role.id, role.company, role.title, role.location, role.startDate,
        role.endDate, role.current, role.description];
      expect(read.experience.map(roleOf)).toEqual(golden.experience.map(roleOf));
      for (const role of read.experience) {
        expect([role.website, role.phone, role.supervisor, role.mayContact, role.reasonForLeaving, role.address])
          .toEqual(['', '', { name: '', title: '', phone: '', email: '' }, null, '', '']);
      }
      await scenario('profile-four-jobs');
      expect((await facts()).experience.map((role) => role.company)).toEqual(['Quillfeather Labs', 'Marrowgate Systems',
        'Larkspur Analytics', 'Tidewater Works']);
      const other = await call('/api/autofill/resumes/7d9f2b14-3e6a-4f80-b2c5-91e3a7d4f650/facts', { headers: asToken() });
      expect([other.status, await errorCode(other)]).toEqual([404, 'not_found']);
    });

  it('answers 404 to an autofill route the contract does not have', async () => {
    const response = await call('/api/autofill/nothing-here', { headers: asToken() });
    expect([response.status, await errorCode(response)]).toEqual([404, 'not_found']);
  });
});

describe("a token request, as TailorIT's middleware treats it", () => {
  it('names the version on every answer, refusals included', async () => {
    const dead = await call('/api/autofill/profile', { headers: { ...asToken(), Authorization: 'Bearer tia_not-the-golden-token' } });
    expect([dead.status, dead.headers.get(API)]).toEqual([401, V]);
    expect(await dead.json()).toEqual(example('AutofillErrorBody'));
    const outside = await call('/api/me/preferences', { headers: asToken() });
    expect([outside.status, outside.headers.get(API), await errorCode(outside)]).toEqual([403, V, 'forbidden']);
    const encoded = await call('/api/autofill/resumes%2fx', { headers: asToken() });
    expect([encoded.status, await errorCode(encoded)]).toEqual([403, 'forbidden']);
  });

  it('refuses a missing or another version header with 409 conflict', async () => {
    for (const version of [null, '1', String(MOCK_API_VERSION + 1)]) {
      const headers: Record<string, string> = asToken();
      if (version === null) delete headers[API];
      else headers[API] = version;
      const response = await call('/api/autofill/session', { headers });
      expect([version, response.status, response.headers.get(API), await errorCode(response)]).toEqual([version, 409, V, 'conflict']);
    }
  });

  it('treats any other Authorization as no token: no version header, and the Settings page answers', async () => {
    const response = await call('/api/autofill/tokens', { headers: { Authorization: 'Basic cHJveHk6c2VjcmV0' } });
    expect([response.status, response.headers.get(API)]).toEqual([200, null]);
    const session = await call('/api/autofill/session');
    expect([session.status, session.headers.get(API), await errorCode(session)]).toEqual([403, null, 'forbidden']);
  });
});

describe('pairing', () => {
  it("mints a single-use code that names this repository's extension id", async () => {
    const response = await call('/api/autofill/connect', { method: 'POST', json: { includeSensitive: true } });
    const answer = AutofillConnectResponseSchema.parse(await response.json());
    expect(ConnectCodeSchema.safeParse(answer.code).success).toBe(true);
    // The id ARCHITECTURE's register records for the committed manifest key.
    expect(answer.extensionIds).toEqual(['flmloalhjldmcihejnmkndbcnhaacmng']);
    expect(extensionIdOf(repoFile('keys/manifest-key.txt').toString('utf8'))).toBe(EXTENSION_ID);
    expect(Date.parse(answer.expiresAt) - Date.now()).toBeGreaterThan(9 * 60 * 1000);
    const bad = await call('/api/autofill/connect', { method: 'POST', json: { includeSensitive: 'yes' } });
    expect([bad.status, await errorCode(bad)]).toEqual([400, 'validation_failed']);
  });

  it('redeems a code once, from the extension or with no Origin, for the golden token with its scopes', async () => {
    const code = await mintCode();
    const response = await redeem(code);
    expect([response.status, response.headers.get(API)]).toEqual([200, null]);
    const answer = AutofillRedeemResponseSchema.parse(await response.json());
    expect(answer).toMatchObject({ token: TOKEN, scopes: connectScopes(true) });
    expect(answer.scopes).not.toContain('credentials:read');
    expect(Date.parse(answer.expiresAt) - Date.now()).toBeGreaterThan(80 * 24 * 60 * 60 * 1000);
    const again = await redeem(code);
    expect([again.status, await errorCode(again)]).toEqual([401, 'not_signed_in']);
    expect((await redeem(await mintCode(), {})).status).toBe(200);
  });

  it('refuses a code it never minted, a malformed code or client, and a web page Origin', async () => {
    const never = await redeem('K7QM-2XRD-9VHT-PA3C');
    expect([never.status, await errorCode(never)]).toEqual([401, 'not_signed_in']);
    const malformed = await redeem('not a code');
    expect([malformed.status, await errorCode(malformed)]).toEqual([400, 'validation_failed']);
    const noClient = await call('/api/autofill/connect/redeem', { method: 'POST', headers: { Origin: EXTENSION_ORIGIN },
      json: { code: await mintCode() } });
    expect([noClient.status, await errorCode(noClient)]).toEqual([400, 'validation_failed']);
    const page = await redeem(await mintCode(), { Origin: 'http://localhost:3300' });
    expect([page.status, await errorCode(page)]).toEqual([403, 'forbidden']);
  });

  it('reads a code as the contract does: case, dashes, spaces and look-alike letters', () => {
    for (const typed of ['k7qm-2xrd-9vht-pa3c', 'K7QM 2XRD 9VHT PA3C', 'K7QM2XRD9VHTPA3C', 'O1IL-0000-1111-2222', 'short', 'K7QM-2XRD-9VHT-PA3U']) {
      expect([typed, normalizeCode(typed)]).toEqual([typed, normalizeConnectCode(typed)]);
    }
  });

  it("grants a code minted with the sensitive box unticked no profile:sensitive, until the next reset", async () => {
    expect((await redeem(await mintCode(false))).status).toBe(200);
    const sensitive = await call('/api/autofill/profile/sensitive', { headers: asToken() });
    expect([sensitive.status, sensitive.headers.get(API), await errorCode(sensitive)]).toEqual([403, V, 'forbidden']);
    const session = AutofillSessionSchema.parse(await (await call('/api/autofill/session', { headers: asToken() })).json());
    expect(session.token.scopes).toEqual(connectScopes(false));
    mock.reset();
    expect((await call('/api/autofill/profile/sensitive', { headers: asToken() })).status).toBe(200);
  });

  it('grants credentials:read only to a code minted with the sign-in box ticked, or under sign-in-allowed (version 3)', async () => {
    const credentials = () => call('/api/autofill/credentials?host=acme.wd5.myworkdayjobs.com', { headers: asToken() });
    const scopes = async () => AutofillSessionSchema.parse(await (await call('/api/autofill/session', { headers: asToken() }))
      .json()).token.scopes;
    const refused = await credentials();
    expect([refused.status, refused.headers.get(API), await errorCode(refused)]).toEqual([403, V, 'forbidden']);
    expect((await redeem(await mintCode(false, true))).status).toBe(200);
    expect(await scopes()).toEqual(connectScopes(false, true));
    expect((await credentials()).status).toBe(200);
    mock.reset();
    expect((await credentials()).status).toBe(403);
    await scenario('sign-in-allowed');
    expect([(await credentials()).status, await scopes()]).toEqual([200, connectScopes(true, true)]);
    const bad = await call('/api/autofill/connect', { method: 'POST', json: { includeSensitive: true, allowSignIn: 'yes' } });
    expect([bad.status, await errorCode(bad)]).toEqual([400, 'validation_failed']);
  });

  // ── snapshot build 2026-11-06 (contract6): TailorIT's API 6 ──
  it("answers the every-site sign-in where the contract's signInHostCovered covers the page, its path included (API 6)",
    async () => {
      await scenario('sign-in-allowed');
      const pages: Array<[string, string | undefined]> = [['acme.wd5.myworkdayjobs.com', undefined], ['login.icims.com', undefined],
        ['acme.tbe.taleo.net', undefined], ['jpmc.fa.oraclecloud.com', undefined], ['iaaxmg.fa.ocs.oraclegovcloud.com', undefined],
        ['recruiting.ultipro.com', undefined], ['jobs.smartrecruiters.com', undefined], ['example.com', undefined],
        ['workforcenow.adp.com', '/mascsr/default/mdf/recruitment/recruitment.html'],
        ['workforcenow.adp.com', '/mascsr/applicant/mdf/recruitment/postLogin.html'], ['workforcenow.adp.com', '/theme/index.html'],
        ['workforcenow.adp.com', undefined], ['vafb.clearcompany.com', '/careers/jobs/x/apply'],
        ['vafb.clearcompany.com', '/app/dashboard'], ['cc-app-static.clearcompany.com', '/careers/x'],
        ['workforcenow.adp.com', '/mascsr/default/mdf/recruitment/../../payroll/']];
      for (const [host, path] of pages) {
        const query = new URLSearchParams({ host, ...(path === undefined ? {} : { path }) });
        const response = await call(`/api/autofill/credentials?${query.toString()}`, { headers: asToken() });
        expect(response.status, `${host}${path ?? ''}`).toBe(signInHostCovered(host, path) ? 200 : 404);
      }
      // The pathname alone: a query or a fragment in it is refused.
      for (const path of ['/mascsr/default/mdf/recruitment/recruitment.html?cid=1', '/careers/#x', 'careers/']) {
        const query = new URLSearchParams({ host: 'workforcenow.adp.com', path });
        const response = await call(`/api/autofill/credentials?${query.toString()}`, { headers: asToken() });
        expect([response.status, await errorCode(response)], path).toEqual([400, 'validation_failed']);
      }
    });
  // ── end contract6 ──

  it('revokes the token on DELETE /session, until a code is redeemed again', async () => {
    const ended = await call('/api/autofill/session', { method: 'DELETE', headers: asToken() });
    expect([ended.status, ended.headers.get(API)]).toEqual([204, V]);
    expect((await call('/api/autofill/profile', { headers: asToken() })).status).toBe(401);
    expect((await redeem(await mintCode())).status).toBe(200);
    expect((await call('/api/autofill/profile', { headers: asToken() })).status).toBe(200);
  });
});

describe('the stand-in connect page', () => {
  it('is served at /settings/autofill, the one path the worker accepts pair/complete from', async () => {
    for (const path of ['/settings/autofill', '/settings/autofill/', '/settings/autofill?tab=extension&connect=1&state=x']) {
      const response = await call(path);
      expect([path, response.status, response.headers.get('content-type')]).toEqual([path, 200, 'text/html; charset=utf-8']);
      const page = await response.text();
      expect(page).toContain('Connect the extension');
      expect(page).toContain('Let this browser read and change work authorization and self-identification answers');
      expect(page).toContain('Let this browser sign in to job sites with my saved password');
    }
    expect((await call('/settings/other')).status).toBe(404);
  });
});

describe('the scripted answers', () => {
  it('accepts every scenario it lists, and refuses an unknown one or bad numbers', async () => {
    for (const name of Object.keys(MOCK_SCENARIOS)) await scenario(name as keyof typeof MOCK_SCENARIOS, { times: 1, delayMs: 0 });
    for (const body of [{ name: 'nope' }, { name: 'lookup-fails', times: 0 }, { name: 'lookup-slow', delayMs: -1 },
      { name: 'lookup-slow', delayMs: 500_000 }]) {
      const response = await call('/__mock/scenario', { method: 'POST', json: body });
      expect([body, response.status]).toEqual([body, 400]);
    }
  });

  it('unauthorized: every token request gets 401, still naming the version', async () => {
    await scenario('unauthorized');
    for (const path of ['/api/autofill/profile', '/api/autofill/session']) {
      const response = await call(path, { headers: asToken() });
      expect([path, response.status, response.headers.get(API), await errorCode(response)]).toEqual([path, 401, V, 'not_signed_in']);
    }
  });

  it('version-mismatch: a server speaking the next version refuses with 409 and says so in its header', async () => {
    await scenario('version-mismatch');
    const response = await call('/api/autofill/profile', { headers: asToken() });
    expect([response.status, response.headers.get(API), await errorCode(response)]).toEqual([409, String(MOCK_API_VERSION + 1), 'conflict']);
  });

  it('sensitive-forbidden and profile-unavailable refuse those routes only', async () => {
    await scenario('sensitive-forbidden');
    await scenario('profile-unavailable');
    const sensitive = await call('/api/autofill/profile/sensitive', { headers: asToken() });
    expect([sensitive.status, await errorCode(sensitive)]).toEqual([403, 'forbidden']);
    expect((await call('/api/autofill/profile', { headers: asToken() })).status).toBe(500);
    expect((await call('/api/autofill/resumes', { headers: asToken() })).status).toBe(200);
  });

  it('sensitive-not-authorized: US authorized false, the rest golden, both envelopes at the next revision until the reset', async () => {
    const read = async (path: string) => (await call(path, { headers: asToken() })).json() as Promise<{ revision: number;
      sensitive?: { workAuthorization: Array<{ country: string; authorized: unknown }> } }>;
    const golden = { profile: await read('/api/autofill/profile'), sensitive: await read('/api/autofill/profile/sensitive') };
    await scenario('sensitive-not-authorized', { times: 1 });
    for (let round = 0; round < 2; round += 1) {
      const profile = await read('/api/autofill/profile');
      const sensitive = await read('/api/autofill/profile/sensitive');
      expect(AUTOFILL_CONTRACT_SCHEMAS.AutofillProfileEnvelope.safeParse(profile).success).toBe(true);
      expect(AUTOFILL_CONTRACT_SCHEMAS.AutofillSensitiveEnvelope.safeParse(sensitive).success).toBe(true);
      expect([profile.revision, sensitive.revision]).toEqual([golden.profile.revision + 1, golden.sensitive.revision + 1]);
      const [us, ...others] = sensitive.sensitive!.workAuthorization;
      const [goldenUs, ...goldenOthers] = golden.sensitive.sensitive!.workAuthorization;
      expect(us).toEqual({ ...goldenUs, authorized: { state: 'value', value: false } });
      expect(others).toEqual(goldenOthers);
      expect({ ...sensitive.sensitive, workAuthorization: [] }).toEqual({ ...golden.sensitive.sensitive, workAuthorization: [] });
    }
    await mock.reset();
    expect(await read('/api/autofill/profile/sensitive')).toEqual(golden.sensitive);
  });

  it('sensitive-us-citizen: the US status citizen, the rest golden, both envelopes at the next revision until the reset', async () => {
    const read = async (path: string) => (await call(path, { headers: asToken() })).json() as Promise<{ revision: number;
      sensitive?: { workAuthorization: Array<{ country: string; status: unknown }> } }>;
    const golden = { profile: await read('/api/autofill/profile'), sensitive: await read('/api/autofill/profile/sensitive') };
    await scenario('sensitive-us-citizen', { times: 1 });
    for (let round = 0; round < 2; round += 1) {
      const profile = await read('/api/autofill/profile');
      const sensitive = await read('/api/autofill/profile/sensitive');
      expect(AUTOFILL_CONTRACT_SCHEMAS.AutofillSensitiveEnvelope.safeParse(sensitive).success).toBe(true);
      expect([profile.revision, sensitive.revision]).toEqual([golden.profile.revision + 1, golden.sensitive.revision + 1]);
      const [us, ...others] = sensitive.sensitive!.workAuthorization;
      const [goldenUs, ...goldenOthers] = golden.sensitive.sensitive!.workAuthorization;
      expect(us).toEqual({ ...goldenUs, status: { state: 'value', value: 'citizen' } });
      expect(others).toEqual(goldenOthers);
    }
    await mock.reset();
    expect(await read('/api/autofill/profile/sensitive')).toEqual(golden.sensitive);
  });

  it('profile-phone-no-code, profile-canada and profile-uk: the golden person with another phone (and home), both envelopes at the next revision until the reset', async () => {
    interface Contact {
      phone: { number: string; country: string | null; extension: string };
      address: Record<string, string | null>;
    }
    const read = async (path: string) => (await call(path, { headers: asToken() })).json() as Promise<{ revision: number;
      profile?: { contact: Contact } & Record<string, unknown> }>;
    const golden = { profile: await read('/api/autofill/profile'), sensitive: await read('/api/autofill/profile/sensitive') };
    const goldenContact = golden.profile.profile!.contact;
    const cases = {
      'profile-phone-no-code': { phone: { ...goldenContact.phone, number: '512 555 0147', country: 'US' },
        address: goldenContact.address },
      'profile-canada': { phone: { ...goldenContact.phone, number: '+1 512 555 0188', country: 'CA' },
        address: { ...goldenContact.address, city: 'Toronto', region: 'ON', postalCode: 'M5V 2T6', country: 'CA' } },
      'profile-uk': { phone: { ...goldenContact.phone, number: '+44 20 7946 0958', country: 'GB' },
        address: { ...goldenContact.address, city: 'London', region: '', postalCode: 'SW1A 1AA', country: 'GB' } },
    } as const;
    for (const [name, contact] of Object.entries(cases)) {
      await scenario(name as keyof typeof cases, { times: 1 });
      for (let round = 0; round < 2; round += 1) {
        const profile = await read('/api/autofill/profile');
        const sensitive = await read('/api/autofill/profile/sensitive');
        expect(AUTOFILL_CONTRACT_SCHEMAS.AutofillProfileEnvelope.safeParse(profile).success, name).toBe(true);
        expect([profile.revision, sensitive.revision], name).toEqual([golden.profile.revision + 1,
          golden.sensitive.revision + 1]);
        expect(profile.profile!.contact, name).toEqual({ ...goldenContact, ...contact });
        expect({ ...profile.profile, contact: null }, name).toEqual({ ...golden.profile.profile, contact: null });
      }
      await mock.reset();
      expect(await read('/api/autofill/profile'), name).toEqual(golden.profile);
    }
  });

  it('profile-four-jobs: the golden profile with two synthetic jobs after its two, at the next revision until the reset (jr8)', async () => {
    const read = async (path: string) => (await call(path, { headers: asToken() })).json() as Promise<{ revision: number;
      profile?: { experience: Array<Record<string, unknown>> } & Record<string, unknown> }>;
    const golden = await read('/api/autofill/profile');
    await scenario('profile-four-jobs', { times: 1 });
    for (let round = 0; round < 2; round += 1) {
      const profile = await read('/api/autofill/profile');
      expect(AUTOFILL_CONTRACT_SCHEMAS.AutofillProfileEnvelope.safeParse(profile).success).toBe(true);
      expect(profile.revision).toBe(golden.revision + 1);
      expect(profile.profile!.experience.slice(0, 2)).toEqual(golden.profile!.experience);
      expect(profile.profile!.experience.slice(2).map((job) => [job.company, job.startDate, job.endDate, job.current]))
        .toEqual([['Larkspur Analytics', '2017-03', '2019-06', false], ['Tidewater Works', '2015-06', '2017-02', false]]);
      expect({ ...profile.profile, experience: null }).toEqual({ ...golden.profile, experience: null });
    }
    await mock.reset();
    expect(await read('/api/autofill/profile')).toEqual(golden);
  });

  it('lookup-slow waits before the golden answer; lookup-fails gets 500; times counts requests', async () => {
    await scenario('lookup-slow', { times: 1, delayMs: 300 });
    const lookup = () => call('/api/autofill/lookup', { method: 'POST', headers: asToken(), json: example('AutofillLookupRequest') });
    const started = Date.now();
    expect((await lookup()).status).toBe(200);
    expect(Date.now() - started).toBeGreaterThanOrEqual(290);
    const quick = Date.now();
    expect((await lookup()).status).toBe(200);
    expect(Date.now() - quick).toBeLessThan(250);
    await scenario('lookup-fails', { times: 2 });
    expect([(await lookup()).status, (await lookup()).status, (await lookup()).status]).toEqual([500, 500, 200]);
  });

  it('lookup-posting-text answers a stored copy with a policy sentence; lookup-no-resume suggests nothing', async () => {
    const lookup = async () => AutofillLookupResponseSchema.parse(await (await call('/api/autofill/lookup',
      { method: 'POST', headers: asToken(), json: example('AutofillLookupRequest') })).json());
    await scenario('lookup-posting-text', { times: 1 });
    const stored = await lookup();
    expect(stored.job?.postingText).toMatch(/do not use AI tools/i);
    expect(stored.suggestedResume?.id).toBe(GOLDEN_RESUME.id);
    await scenario('lookup-no-resume', { times: 1 });
    expect(await lookup()).toEqual({ ats: null, job: null, application: null, suggestedResume: null, match: null });
  });

  it('resume-hash-mismatch, resume-fails and resume-slow change the file answer', async () => {
    const file = () => call(`/api/autofill/resumes/${GOLDEN_RESUME.id}/file`, { headers: asToken() });
    await scenario('resume-hash-mismatch', { times: 1 });
    const mismatched = await file();
    const bytes = new Uint8Array(await mismatched.arrayBuffer());
    expect(sha256(bytes)).toBe(GOLDEN_RESUME.sha256);
    expect(mismatched.headers.get('x-tailorit-sha256')).toMatch(/^[a-f0-9]{64}$/);
    expect(mismatched.headers.get('x-tailorit-sha256')).not.toBe(GOLDEN_RESUME.sha256);
    await scenario('resume-fails', { times: 1 });
    expect((await file()).status).toBe(500);
    await scenario('resume-slow', { times: 1, delayMs: 300 });
    const started = Date.now();
    expect((await file()).headers.get('x-tailorit-sha256')).toBe(GOLDEN_RESUME.sha256);
    expect(Date.now() - started).toBeGreaterThanOrEqual(290);
  });

  it('logs status 0 for a slow answer whose client went away first, as when a worker stops mid-fetch', async () => {
    await scenario('resume-slow', { delayMs: 400 });
    const leaving = new AbortController();
    const pending = fetch(`${mock.url}/api/autofill/resumes/${GOLDEN_RESUME.id}/file`, { headers: asToken(), signal: leaving.signal });
    await expect.poll(async () => ((await (await call('/__mock/requests')).json()) as unknown[]).length).toBe(1);
    leaving.abort();
    await expect(pending).rejects.toThrow();
    await new Promise((resolve) => setTimeout(resolve, 600));
    const log = await (await call('/__mock/requests')).json() as Array<{ status: number }>;
    expect(log.map((entry) => entry.status)).toEqual([0]);
  });

  it('a reset ends a slow answer still waiting', async () => {
    await scenario('lookup-slow', { delayMs: 60_000 });
    const pending = call('/api/autofill/lookup', { method: 'POST', headers: asToken(), json: example('AutofillLookupRequest') });
    await expect.poll(async () => ((await (await call('/__mock/requests')).json()) as unknown[]).length).toBe(1);
    expect((await call('/__mock/reset', { method: 'POST' })).status).toBe(204);
    await expect(pending).rejects.toThrow();
  });
});

describe('the AI routes (Phase 4)', () => {
  const PICK_BODY = { items: [{ key: 'lever|main|source|9d4c2b7e1f0a3c58|0', category: 'referral_source',
    optionSetHash: '9d4c2b7e1f0a3c58', intendedValue: 'LinkedIn', aliases: ['LinkedIn Jobs'], label: 'How did you hear about us?',
    options: [{ index: 1, label: 'Indeed' }, { index: 3, label: 'linkedin' }] }] };
  const CLASSIFY_BODY = { platform: 'lever', items: [{ key: 'k1', kind: 'text', label: 'Where do you work today?' },
    { key: 'k2', kind: 'text', label: 'Favourite colour' }] };
  const pick = () => call('/api/autofill/ai/pick', { method: 'POST', headers: asToken(), json: PICK_BODY });
  const picksOf = async (response: Response) => AutofillPickTaskSchema.parse(await response.json()).result?.picks;

  it('answers a pick at once, as the fake CLI does: the option equal to the value or an alias, else null', async () => {
    const response = await pick();
    expect(response.status).toBe(200);
    expect(await picksOf(response)).toEqual([{ key: PICK_BODY.items[0]!.key, optionSetHash: '9d4c2b7e1f0a3c58', index: 3,
      reason: 'matched' }]);
    const classify = await call('/api/autofill/ai/classify', { method: 'POST', headers: asToken(), json: CLASSIFY_BODY });
    expect(AutofillClassifyTaskSchema.parse(await classify.json()).result?.items).toEqual([
      { key: 'k1', category: 'current_employer', reason: 'classified' }, { key: 'k2', category: null, reason: 'unknown' }]);
  });

  it('refuses a pick of a category TailorIT does not take, as TailorIT does', async () => {
    const country = { items: [{ ...PICK_BODY.items[0], category: 'country' }] };
    const response = await call('/api/autofill/ai/pick', { method: 'POST', headers: asToken(), json: country });
    expect([response.status, await errorCode(response)]).toEqual([400, 'validation_failed']);
  });

  it('scripts the hostile picks: an index of its choosing, a string index, null, invalid and sensitive', async () => {
    await call('/__mock/scenario', { method: 'POST', json: { name: 'ai-pick-index', times: 1, value: 999 } });
    expect((await picksOf(await pick()))?.[0]).toMatchObject({ index: 999, reason: 'matched' });
    await scenario('ai-pick-string-index', { times: 1 });
    const stringIndex = await (await pick()).json() as { result: { picks: Array<{ index: unknown }> } };
    expect(stringIndex.result.picks[0]!.index).toBe('3');
    expect(AutofillPickTaskSchema.safeParse(stringIndex).success).toBe(false);
    for (const [name, reason] of [['ai-pick-null', 'no_match'], ['ai-pick-invalid', 'invalid'], ['ai-pick-sensitive', 'sensitive']] as const) {
      await scenario(name, { times: 1 });
      expect((await picksOf(await pick()))?.[0], name).toMatchObject({ index: null, reason });
    }
    await call('/__mock/scenario', { method: 'POST', json: { name: 'ai-classify-category', times: 1, value: 'school' } });
    const classify = await call('/api/autofill/ai/classify', { method: 'POST', headers: asToken(), json: CLASSIFY_BODY });
    expect(AutofillClassifyTaskSchema.parse(await classify.json()).result?.items.map((item) => item.category))
      .toEqual(['school', 'school']);
  });

  it('answers a slow task 202, running when polled, then finished; and cancels one on DELETE', async () => {
    await scenario('ai-slow', { times: 1, delayMs: 300 });
    const accepted = await pick();
    expect(accepted.status).toBe(202);
    const { taskId } = AutofillTaskAcceptedSchema.parse(await accepted.json());
    const view = async () => AutofillTaskViewSchema.parse(await (await call(`/api/ai/tasks/${taskId}`, { headers: asToken() })).json());
    expect((await view()).status).toBe('running');
    await expect.poll(async () => (await view()).status, { timeout: 3000 }).toBe('succeeded');
    expect((await view()).result).toMatchObject({ picks: [{ index: 3 }] });

    await scenario('ai-timeout', { times: 1 });
    const endless = AutofillTaskAcceptedSchema.parse(await (await pick()).json()).taskId;
    const cancelled = await call(`/api/ai/tasks/${endless}`, { method: 'DELETE', headers: asToken() });
    expect(AutofillTaskViewSchema.parse(await cancelled.json())).toMatchObject({ status: 'cancelled', result: null });
    expect((await call('/api/ai/tasks/00000000-0000-4000-8000-000000000000', { headers: asToken() })).status).toBe(404);
  });

  it('answers ai_busy and ai_unavailable as TailorIT words them', async () => {
    await scenario('ai-busy', { times: 1 });
    const busy = await pick();
    expect([busy.status, await errorCode(busy)]).toEqual([409, 'ai_busy']);
    await scenario('ai-unavailable', { times: 1 });
    const off = await pick();
    expect([off.status, await errorCode(off)]).toEqual([503, 'ai_unavailable']);
    expect((await pick()).status).toBe(200);
  });

  it('logs every AI request body, Authorization redacted', async () => {
    await pick();
    const [logged] = await (await call('/__mock/requests')).json() as Array<{ body: string; headers: Record<string, string> }>;
    expect(JSON.parse(logged!.body)).toEqual(PICK_BODY);
    expect(logged!.headers.authorization).toBe('REDACTED');
  });
});

describe('drafts (Phase 6)', () => {
  const DRAFT_BODY = { questions: [
    { key: 'lever|main|why-this-company|none|0', question: 'Why this company?', maxLength: null },
    { key: 'lever|main|anything-else|none|0', question: 'Anything else?', maxLength: 60 },
  ], jobText: 'Help developers get the most out of our APIs. VISIBLE-MARKER-08', company: 'Northwind', jobTitle: 'Advocate',
  resumeId: null, canaries: ['pineapple'] };
  const draft = () => call('/api/autofill/ai/draft', { method: 'POST', headers: asToken(), json: DRAFT_BODY });
  const draftsOf = async (response: Response) => AutofillDraftTaskSchema.parse(await response.json()).result?.drafts;

  it("answers the fake CLI's clean draft at once, cut to each question's cap", async () => {
    const response = await draft();
    expect(response.status).toBe(200);
    expect(await draftsOf(response)).toEqual([
      { key: DRAFT_BODY.questions[0]!.key, text: CLEAN_DRAFT, reason: 'drafted' },
      { key: DRAFT_BODY.questions[1]!.key, text: CLEAN_DRAFT.slice(0, 60), reason: 'drafted' },
    ]);
  });

  it('rewrites what a box holds (Edit with AI’s currentAnswer) with a clean text that is never the box’s', async () => {
    const questions = [{ ...DRAFT_BODY.questions[0]!, currentAnswer: CLEAN_DRAFT }, DRAFT_BODY.questions[1]!];
    const response = await call('/api/autofill/ai/draft', { method: 'POST', headers: asToken(), json: { ...DRAFT_BODY, questions } });
    expect(response.status).toBe(200);
    expect(await draftsOf(response)).toEqual([
      { key: questions[0]!.key, text: CLEAN_REWRITE, reason: 'drafted' },
      { key: questions[1]!.key, text: CLEAN_DRAFT.slice(0, 60), reason: 'drafted' },
    ]);
    expect(CLEAN_REWRITE).not.toBe(CLEAN_DRAFT);
  });

  it('scripts the hostile drafts: a canary it missed, AI talk, a foreign link, one past its cap, a trimmed one', async () => {
    await call('/__mock/scenario', { method: 'POST', json: { name: 'ai-draft-canary', times: 1 } });
    expect((await draftsOf(await draft()))?.[0]).toMatchObject({ reason: 'drafted', text: expect.stringContaining('pineapple') });
    for (const [name, reason] of [['ai-draft-ai-talk', 'ai_reference'], ['ai-draft-url', 'contact']] as const) {
      await scenario(name, { times: 1 });
      expect((await draftsOf(await draft()))?.map((entry) => [entry.text, entry.reason]), name)
        .toEqual([[null, reason], [null, reason]]);
    }
    await scenario('ai-draft-too-long', { times: 1 });
    expect((await draftsOf(await draft()))?.map((entry) => entry.text?.length)).toEqual([3001, 61]);
    await scenario('ai-draft-trimmed', { times: 1 });
    expect((await draftsOf(await draft()))?.[0]).toMatchObject({ text: CLEAN_DRAFT, reason: 'trimmed' });
  });

  it('refuses more than three questions or a maxLength under 50, as TailorIT does', async () => {
    for (const questions of [[...DRAFT_BODY.questions, ...DRAFT_BODY.questions], [{ ...DRAFT_BODY.questions[0], maxLength: 49 }]]) {
      const response = await call('/api/autofill/ai/draft', { method: 'POST', headers: asToken(), json: { ...DRAFT_BODY, questions } });
      expect([response.status, await errorCode(response)]).toEqual([400, 'validation_failed']);
    }
  });

  it('logs the draft request whole, its job text and canaries included', async () => {
    await draft();
    const [logged] = await (await call('/__mock/requests')).json() as Array<{ body: string }>;
    expect(JSON.parse(logged!.body)).toEqual(DRAFT_BODY);
  });
});

describe('saved answers (Phase 6)', () => {
  const put = (json: unknown) => call('/api/autofill/answers', { method: 'PUT', headers: asToken(), json });
  const list = async () => AutofillSavedAnswerListSchema.parse(await (await call('/api/autofill/answers',
    { headers: asToken() })).json());
  const GOLDEN_BODY = example('PutAutofillSavedAnswerBody') as Record<string, unknown>;

  it('starts empty, keeps what PUT saved under its key (category dropped), and forgets it at the reset', async () => {
    expect(await list()).toEqual({ items: [], total: 0, limit: 500 });
    const first = AutofillSavedAnswerSchema.parse(await (await put(GOLDEN_BODY)).json());
    expect(first).not.toHaveProperty('category');
    const again = AutofillSavedAnswerSchema.parse(await (await put({ ...GOLDEN_BODY, answer: { kind: 'options',
      labels: ['A friend'] } })).json());
    expect(again.id).toBe(first.id);
    expect((await list()).items.map((item) => item.answer)).toEqual([{ kind: 'options', labels: ['A friend'] }]);
    expect((await call(`/api/autofill/answers/${first.id}`, { method: 'DELETE', headers: asToken() })).status).toBe(204);
    expect((await call(`/api/autofill/answers/${first.id}`, { method: 'DELETE', headers: asToken() })).status).toBe(404);
    await put(GOLDEN_BODY);
    mock.reset();
    expect((await list()).items).toEqual([]);
  });

  it('refuses what TailorIT never keeps: a file, a misfit, a company scope on options, a sensitive category or question', async () => {
    const bodies = [
      { ...GOLDEN_BODY, fieldKind: 'file' },
      { ...GOLDEN_BODY, fieldKind: 'checkbox' },
      { ...GOLDEN_BODY, scope: 'lever:northwind' },
      { ...GOLDEN_BODY, category: 'sensitive_eeo' },
      { ...GOLDEN_BODY, questionLabel: 'What is your gender?', questionKey: 'what is your gender' },
    ];
    for (const [at, body] of bodies.entries()) {
      const response = await put(body);
      expect([at, response.status, await errorCode(response)]).toEqual([at, 400, 'validation_failed']);
    }
    expect((await list()).items).toEqual([]);
  });

  it('answers-refused and answers-unavailable refuse PUT and GET', async () => {
    await scenario('answers-refused', { times: 1 });
    expect((await put(GOLDEN_BODY)).status).toBe(400);
    await scenario('answers-unavailable', { times: 1 });
    expect((await call('/api/autofill/answers', { headers: asToken() })).status).toBe(500);
  });
});

describe('the auto-apply queue (v3 Phase 5), as TailorIT keeps it', () => {
  const task = (n: number) => ({ id: `0000000${n}-aaaa-4bbb-8ccc-00000000000${n}`, jobId: 100 + n,
    url: `https://job-boards.greenhouse.io/northwind/jobs/55${n}`, company: 'Northwind', title: `Engineer ${n}`,
    resumeId: null });
  const next = async () => ((await (await call('/api/autofill/agent/next', { headers: asToken() })).json()) as {
    item: { id: string } | null }).item?.id ?? null;
  const result = async (id: string, state: string, reason: string | null) => (await call(`/api/autofill/agent/${id}/result`,
    { method: 'POST', headers: asToken(), json: { state, reason, aiGuesses: 0 } })).status;

  it('hands a connection its own running row again, takes a result as TailorIT does, and refuses what it refuses', async () => {
    expect((await call('/__mock/agent', { method: 'POST', json: { items: [task(1), task(2), task(3)] } })).status).toBe(204);
    expect(await next()).toBe(task(1).id);
    // A worker that restarted asks again: the same row, nothing new taken.
    expect(await next()).toBe(task(1).id);
    // A row it does not hold: 404.
    expect(await result('0000000f-aaaa-4bbb-8ccc-00000000000f', 'failed', 'page_error')).toBe(404);
    expect(await result(task(1).id, 'needs-you', 'captcha')).toBe(204);
    // The same result again changes nothing (204); another, for a row no longer running, is 409.
    expect(await result(task(1).id, 'needs-you', 'captcha')).toBe(204);
    expect(await result(task(1).id, 'failed', 'page_error')).toBe(409);
    // A submission is taken whatever the row's state; again, unchanged.
    expect(await result(task(1).id, 'submitted', null)).toBe(204);
    expect(await result(task(1).id, 'submitted', null)).toBe(204);
    // A row still queued (never claimed) takes no other result.
    expect(await result(task(3).id, 'needs-you', 'cancelled')).toBe(409);
    expect(await next()).toBe(task(2).id);
    // Connected again: the earlier connection's running row is not handed back; it reports it (its claimant no longer
    // works), and takes the next.
    expect((await redeem(await mintCode())).status).toBe(200);
    expect(await next()).toBe(task(3).id);
    expect(await result(task(2).id, 'needs-you', 'cancelled')).toBe(204);
    const held = (await (await call('/__mock/agent')).json()) as { rows: Array<{ state: string; reason: string | null }>;
      refused: Array<{ status: number }>; results: unknown[]; running: { id: string } | null };
    expect(held.rows.map((row) => [row.state, row.reason])).toEqual([['submitted', null], ['needs-you', 'cancelled'],
      ['running', null]]);
    expect(held.running?.id).toBe(task(3).id);
    expect(held.refused.map((each) => each.status)).toEqual([404, 409, 409]);
    expect(held.results).toHaveLength(5);
  });

  // v1.5 QX (TailorIT v1.5 Q2): the Queue tab's list and its run's claim.
  it('pages the queued rows for a token, and lets the Queue tab take a queued row the agent then never takes', async () => {
    await call('/__mock/agent', { method: 'POST', json: { items: [task(1), task(2), task(3)] } });
    const page = async (query: string) => (await (await call(`/api/autofill/agent/queue?${query}`, { headers: asToken() }))
      .json()) as { items: Array<{ id: string; state: string; run: string | null }>; total: number; nextCursor?: string };
    const first = await page('state=queued&limit=2');
    expect([first.items.map((item) => item.id), first.total, first.nextCursor]).toEqual([[task(1).id, task(2).id], 3, 'c2']);
    expect((await page(`state=queued&limit=2&cursor=${first.nextCursor}`)).items.map((item) => item.id)).toEqual([task(3).id]);
    expect((await call('/api/autofill/agent/queue?limit=500', { headers: asToken() })).status).toBe(400);
    const opened = async (id: string) => call(`/api/autofill/agent/${id}/opened`, { method: 'POST', headers: asToken() });
    const taken = await opened(task(1).id);
    expect([taken.status, await taken.json()]).toEqual([200, { item: task(1), state: 'running', reason: null }]);
    // The same connection again (a worker that restarted): the same task.
    expect((await opened(task(1).id)).status).toBe(200);
    // The agent never takes it, nor is it handed back to it: it takes the next queued row.
    expect(await next()).toBe(task(2).id);
    expect(await next()).toBe(task(2).id);
    // A row the agent runs, or one the mock does not hold: refused.
    expect((await opened(task(2).id)).status).toBe(409);
    expect((await opened('0000000f-aaaa-4bbb-8ccc-00000000000f')).status).toBe(404);
    // The list says which run took each row, running first.
    const all = await page('state=queued,running&limit=10');
    expect(all.items.map((item) => [item.id, item.state, item.run])).toEqual([[task(1).id, 'running', 'tab'],
      [task(2).id, 'running', 'agent'], [task(3).id, 'queued', null]]);
    // Its result goes as the agent's does.
    expect(await result(task(1).id, 'needs-you', 'cancelled')).toBe(204);
  });
});

describe('the request log', () => {
  it('records each request with Authorization redacted, but never the control routes', async () => {
    await call('/api/autofill/lookup?probe=1', { method: 'POST', headers: asToken(), json: { url: 'https://jobs.lever.co/a/b/apply' } });
    await call('/__mock/health');
    const log = await (await call('/__mock/requests')).json() as Array<Record<string, unknown>>;
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ method: 'POST', path: '/api/autofill/lookup', query: '?probe=1', status: 200,
      body: JSON.stringify({ url: 'https://jobs.lever.co/a/b/apply' }) });
    expect((log[0]!.headers as Record<string, string>).authorization).toBe('REDACTED');
    expect(JSON.stringify(log)).not.toContain(TOKEN);
    await call('/__mock/reset', { method: 'POST' });
    expect(await (await call('/__mock/requests')).json()).toEqual([]);
  });
});

describe('listening', () => {
  it('answers health, and refuses any host but loopback', async () => {
    expect(await (await call('/__mock/health')).json()).toEqual({ ok: true });
    await expect(startMock({ port: 0, hosts: ['0.0.0.0'] })).rejects.toThrow(/loopback only/);
  });
});

describe('version 2: the job card, adding a job and AI answers', () => {
  const lookup = async (json: Record<string, unknown> = { url: 'https://jobs.lever.co/x/y/apply' }) =>
    AutofillLookupResponseSchema.parse(await (await call('/api/autofill/lookup', { method: 'POST', headers: asToken(), json })).json());
  const addJob = (json: Record<string, unknown> = { url: 'https://jobs.lever.co/x/y/apply' }) =>
    call('/api/autofill/jobs', { method: 'POST', headers: asToken(), json });

  it("speaks the contract's API version", () => {
    expect(MOCK_API_VERSION).toBe(AUTOFILL_API_VERSION);
  });

  it("scores the golden resume in the golden lookup, and names the job's facts", async () => {
    const golden = await lookup();
    expect(golden.match).toEqual({ state: 'ok', resumeId: GOLDEN_RESUME.id, matchedCount: 9, total: 12, percentage: 75 });
    expect(golden.job).toMatchObject({ postedAt: '2026-10-18T15:20:00.000Z', salary: '$150k - $185k/yr', workArrangement: 'hybrid' });
    expect(golden.job?.postingText).toBeUndefined();
  });

  it('suggests a listed resume the lookup names (reason chosen) and scores it; passes over one it does not list', async () => {
    const other = (example('AutofillResumeList') as { items: Array<{ id: string; label: string }> }).items[1]!;
    const chosen = await lookup({ url: 'https://jobs.lever.co/x/y/apply', resumeId: other.id });
    expect(chosen.suggestedResume).toMatchObject({ id: other.id, label: other.label, reason: 'chosen' });
    expect(chosen.match).toMatchObject({ state: 'ok', resumeId: other.id });
    const unknown = await lookup({ url: 'https://jobs.lever.co/x/y/apply', resumeId: 'not-a-resume' });
    expect(unknown.suggestedResume).toMatchObject({ id: GOLDEN_RESUME.id, reason: 'application' });
  });

  it("answers the card's scenarios with their fixtures", async () => {
    await scenario('lookup-not-found', { times: 1 });
    expect(await lookup()).toMatchObject({ job: null, application: null, suggestedResume: { id: GOLDEN_RESUME.id, reason: 'default' } });
    await scenario('lookup-applied', { times: 1 });
    expect(await lookup()).toMatchObject({ job: { active: false }, application: { status: 2, archived: true },
      match: { state: 'unreadable', resumeId: GOLDEN_RESUME.id } });
    await scenario('lookup-untracked', { times: 1 });
    expect(await lookup()).toMatchObject({ application: null, job: { title: 'Senior Backend Engineer' } });
    await scenario('lookup-no-keywords', { times: 1 });
    expect((await lookup()).match).toEqual({ state: 'no_keywords', resumeId: GOLDEN_RESUME.id });
    await scenario('lookup-bad-match', { times: 1 });
    const raw = await (await call('/api/autofill/lookup', { method: 'POST', headers: asToken(),
      json: { url: 'https://jobs.lever.co/x/y/apply' } })).json() as { match: { percentage: number } };
    expect(raw.match.percentage).toBe(74.5);
    expect(AutofillLookupResponseSchema.safeParse(raw).success).toBe(false);
  });

  it('adds a posting (created), and every later lookup finds that job until the reset', async () => {
    const added = await addJob();
    expect([added.status, added.headers.get(API)]).toEqual([200, V]);
    const answer = AutofillAddJobResponseSchema.parse(await added.json());
    expect(answer.created).toBe(true);
    expect(answer.lookup).toMatchObject({ job: { title: 'Staff Platform Engineer' }, application: { status: 1 },
      suggestedResume: { id: GOLDEN_RESUME.id, reason: 'application' }, match: { state: 'ok', resumeId: GOLDEN_RESUME.id } });
    expect((await lookup()).job?.title).toBe('Staff Platform Engineer');
    await mock.reset();
    expect((await lookup()).job?.title).toBe('Senior Backend Engineer');
  });

  it("refuses as TailorIT does: existing, closed, the ATS down, an address it cannot add from", async () => {
    await scenario('add-job-existing', { times: 1 });
    expect(AutofillAddJobResponseSchema.parse(await (await addJob()).json()).created).toBe(false);
    for (const [name, status, code] of [['add-job-closed', 404, 'not_found'], ['add-job-ats-down', 503, 'ats_unavailable'],
      ['add-job-unsupported', 400, 'unsupported']] as const) {
      await scenario(name, { times: 1 });
      const refused = await addJob();
      expect([name, refused.status, refused.headers.get(API), await errorCode(refused)]).toEqual([name, status, V, code]);
    }
    const empty = await addJob({ url: '' });
    expect([empty.status, await errorCode(empty)]).toEqual([400, 'validation_failed']);
  });

  it('answers no AI answer item by default, and every item under ai-answer, with its basis', async () => {
    const ask = async () => AutofillAnswerTaskSchema.parse(await (await call('/api/autofill/ai/answer', { method: 'POST',
      headers: asToken(), json: example('AutofillAnswerRequest') })).json());
    const none = await ask();
    expect(none.result?.answers.every((answer) => answer.reason === 'no_answer')).toBe(true);
    await call('/__mock/scenario', { method: 'POST', json: { name: 'ai-answer', times: 1, value: 'resume' } });
    const answered = await ask();
    expect(answered.result?.answers.every((answer) => answer.reason === 'answered' && answer.basis === 'resume')).toBe(true);
    expect(answered.result?.answers.find((answer) => answer.optionSetHash === null)?.text).toBe(CLEAN_ANSWER);
    await call('/__mock/scenario', { method: 'POST', json: { name: 'ai-answer-amount', times: 1 } });
    const amount = await ask();
    expect(amount.result?.answers.find((answer) => answer.optionSetHash === null)?.text).toBe(AMOUNT_ANSWER);
  });

  it('answers a text asked in a layout in that layout (version 4), and an amount that is no one value of it as invalid',
    async () => {
      const body = example('AutofillAnswerRequest', 'formats') as { items: Array<{ key: string; format?: string | null }> };
      const ask = async () => AutofillAnswerTaskSchema.parse(await (await call('/api/autofill/ai/answer', { method: 'POST',
        headers: asToken(), json: body })).json());
      await call('/__mock/scenario', { method: 'POST', json: { name: 'ai-answer', times: 1 } });
      const answered = await ask();
      for (const item of body.items) {
        const answer = answered.result?.answers.find((one) => one.key === item.key);
        const format = item.format ?? null;
        expect(answer?.text, item.key).toBe(format === null ? CLEAN_ANSWER : FORMAT_ANSWERS[format]);
      }
      await call('/__mock/scenario', { method: 'POST', json: { name: 'ai-answer-amount', times: 1 } });
      const amounts = await ask();
      for (const item of body.items) {
        const answer = amounts.result?.answers.find((one) => one.key === item.key);
        expect(answer?.reason, item.key).toBe((item.format ?? null) === null ? 'answered' : 'invalid');
      }
    });

  it("reads an answer in its layout as TailorIT's answerInFormat does", () => {
    const answers = ['85,000', '$85,000', '85.000', '007', '3.5', '12.345', '1/5/2026', '01/05/2026', '2026-02-30',
      '2024-02-29', '13/2026', '09/2018', 'December 2026', '80000-90000', ' 42 ', '1,234,567.89'];
    for (const format of AUTOFILL_ANSWER_FORMATS) {
      for (const text of answers) expect(mockAnswerInFormat(text, format), `${format} ${text}`).toBe(answerInFormat(text, format));
    }
  });
});

describe('version 3: the profile from a token, the chosen job and a letter as text', () => {
  it('saves the profile for a token with profile:write, its sensitive part only with profile:sensitive', async () => {
    const body = example('PutAutofillProfileBody') as Record<string, unknown>;
    const put = (json: unknown) => call('/api/autofill/profile', { method: 'PUT', headers: asToken(), json });
    expect(PutAutofillProfileResponseSchema.parse(await (await put(body)).json()).sensitive).toBeDefined();
    expect((await redeem(await mintCode(false))).status).toBe(200);
    const refused = await put(body);
    expect([refused.status, refused.headers.get(API), await errorCode(refused)]).toEqual([403, V, 'forbidden']);
    const { sensitive: _sensitive, ...withoutSensitive } = body;
    // v3 Phase 3b: what PUT saved is kept, at the next revision, and a save from an older one is a conflict.
    const stale = await put(withoutSensitive);
    expect([stale.status, await errorCode(stale)]).toEqual([409, 'revision_conflict']);
    const saved = PutAutofillProfileResponseSchema.parse(await (await put({ ...withoutSensitive, revision: 4,
      profile: { ...(body.profile as Record<string, unknown>), anythingElse: ['I prefer remote work.', 'My visa expires in May.'].join('\n') } }))
      .json());
    expect([saved.revision, saved.sensitive, saved.anythingElseFlaggedLines]).toEqual([5, undefined, [1]]);
    const read = await (await call('/api/autofill/profile', { headers: asToken() })).json() as { revision: number;
      anythingElseFlaggedLines: number[] };
    expect([read.revision, read.anythingElseFlaggedLines]).toEqual([5, [1]]);
  });

  it('answers a lookup naming jobId with the chosen job (matchedBy chosen), and refuses a jobId that is not one', async () => {
    const lookup = (jobId: unknown) => call('/api/autofill/lookup', { method: 'POST', headers: asToken(),
      json: { url: 'https://jobs.lever.co/x/y/apply', jobId } });
    const chosen = AutofillLookupResponseSchema.parse(await (await lookup(1042)).json());
    expect(chosen.job).toMatchObject({ id: 1042, matchedBy: 'chosen' });
    expect(chosen.suggestedResume).toMatchObject({ id: GOLDEN_RESUME.id });
    for (const jobId of [0, 1.5, '1042']) {
      const refused = await lookup(jobId);
      expect([jobId, refused.status, await errorCode(refused)]).toEqual([jobId, 400, 'validation_failed']);
    }
  });

  it('treats an address on no ATS the contract names as TailorIT does: no job, Add job unsupported, Applied 404', async () => {
    const lookup = async (url: string) => AutofillLookupResponseSchema.parse(await (await call('/api/autofill/lookup',
      { method: 'POST', headers: asToken(), json: { url } })).json());
    const add = (url: string) => call('/api/autofill/jobs', { method: 'POST', headers: asToken(), json: { url } });
    const applied = (json: Record<string, unknown>) => call('/api/autofill/applied', { method: 'POST', headers: asToken(),
      json });
    const unknown = 'https://careers.tailorit-fixture.example/jobs/1';
    expect((await lookup(unknown)).job).toBeNull();
    const added = await add(unknown);
    expect([added.status, await errorCode(added)]).toEqual([400, 'unsupported']);
    const missing = await applied({ url: unknown });
    expect([missing.status, await errorCode(missing)]).toEqual([404, 'not_found']);
    // With a job, the address is not read.
    expect((await applied({ url: unknown, jobId: 1042 })).status).toBe(200);
    // A company page naming a Greenhouse posting is one TailorIT reads.
    expect((await lookup('https://careers.tailorit-fixture.example/jobs?gh_jid=5512345002')).job).not.toBeNull();
    // Workable: an unknown page until the contract names it (TailorIT's version 3 support), then a posting.
    const workable = 'https://apply.workable.com/acme/j/0123456789/apply/';
    const known = (ATS_KINDS as readonly string[]).includes('workable');
    expect((await lookup(workable)).job === null).toBe(!known);
    expect((await applied({ url: workable })).status).toBe(known ? 200 : 404);
  });

  it('adds a job from its page (version 5) only for an https page with a title, a company and a description', async () => {
    const golden = example('AutofillFromPageRequest') as Record<string, unknown>;
    const fromPage = (json: Record<string, unknown>) => call('/api/autofill/jobs/from-page', { method: 'POST',
      headers: asToken(), json });
    const added = AutofillAddJobResponseSchema.parse(await (await fromPage(golden)).json());
    expect(added.lookup.job).not.toBeNull();
    const plain = await fromPage({ ...golden, url: 'http://careers.tailorit-fixture.example/jobs/1' });
    expect([plain.status, await errorCode(plain)]).toEqual([400, 'unsupported']);
    const untitled = await fromPage({ ...golden, title: ' ' });
    expect([untitled.status, await errorCode(untitled)]).toEqual([400, 'validation_failed']);
  });

  it("reads a letter's text as its file: 409 until it is ready, 404 for one it never made", async () => {
    const text = (id: string) => call(`/api/autofill/cover-letters/${id}/text`, { headers: asToken() });
    expect(AutofillCoverLetterTextSchema.parse(await (await text(GOLDEN_LETTER.id)).json()))
      .toEqual({ text: GOLDEN_LETTER_TEXT });
    expect(GOLDEN_LETTER_TEXT).toContain(GOLDEN_LETTER.sentinel);
    const made = AutofillCoverLetterResponseSchema.parse(await (await call('/api/autofill/cover-letters', { method: 'POST',
      headers: asToken(), json: example('AutofillCoverLetterRequest') })).json());
    const early = await text(made.letterId);
    expect([early.status, await errorCode(early)]).toEqual([409, 'conflict']);
    const other = await text('0b3c5d7e-9f1a-4b2c-8d4e-6f8a0b2c4d6e');
    expect([other.status, await errorCode(other)]).toEqual([404, 'not_found']);
  });
});

describe('cover letters (Phase G)', () => {
  const golden = example('AutofillCoverLetterRequest') as Record<string, unknown>;
  const ask = async (body: Record<string, unknown> = golden) => call('/api/autofill/cover-letters', { method: 'POST',
    headers: asToken(), json: body });
  const letterOf = async (body?: Record<string, unknown>) => AutofillCoverLetterResponseSchema.parse(await (await ask(body)).json());
  const stateOf = async (id: string) => AutofillCoverLetterStatusSchema.parse(await (await call(`/api/autofill/cover-letters/${id}`,
    { headers: asToken() })).json()).state;
  const fileOf = (id: string) => call(`/api/autofill/cover-letters/${id}/file`, { headers: asToken() });

  it('answers 404 when it may not write, and a letter being written, ready at its first poll, when it may', async () => {
    const none = await ask({ ...golden, generate: false });
    expect([none.status, none.headers.get(API), await errorCode(none)]).toEqual([404, V, 'not_found']);
    const made = await letterOf();
    expect([made.state, made.aiWritten]).toEqual(['generating', true]);
    expect((await fileOf(made.letterId)).status).toBe(409);
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(await stateOf(made.letterId)).toBe('ready');
  });

  it('sends the golden cover letter as TailorIT does: a PDF, its kind, its SHA-256 and its name', async () => {
    const response = await fileOf(GOLDEN_LETTER.id);
    const bytes = new Uint8Array(await response.arrayBuffer());
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/pdf');
    expect(response.headers.get('x-tailorit-file-kind')).toBe('pdf');
    expect(response.headers.get('x-tailorit-sha256')).toBe(sha256(bytes));
    expect(response.headers.get('content-disposition')).toContain(`filename="${GOLDEN_LETTER.fileName}"`);
    expect(Buffer.from(bytes)).toEqual(repoFile('e2e/mock-server/golden-cover-letter.pdf'));
    expect(new TextDecoder().decode(bytes.subarray(0, 5))).toBe('%PDF-');
    expect([GOLDEN_LETTER.size, GOLDEN_LETTER.sha256]).toEqual([bytes.byteLength, sha256(goldenLetterBytes())]);
    expect(new TextDecoder('latin1').decode(bytes)).toContain(GOLDEN_LETTER.sentinel);
    const other = await fileOf('0b3c5d7e-9f1a-4b2c-8d4e-6f8a0b2c4d6e');
    expect([other.status, await errorCode(other)]).toEqual([404, 'not_found']);
  });

  it('answers each scenario: ready, the AI’s ready, written later, failed and none', async () => {
    await scenario('letter-ready', { times: 1 });
    expect(await letterOf({ ...golden, generate: false })).toMatchObject({ state: 'ready', aiWritten: false });
    // An untouched letter the AI wrote earlier: never the answer to a check, ready and the AI's to an ask that may write.
    await scenario('letter-ai-ready', { times: 1 });
    expect((await ask({ ...golden, generate: false })).status).toBe(404);
    const earlier = await letterOf();
    expect(earlier).toMatchObject({ state: 'ready', aiWritten: true });
    expect((await fileOf(earlier.letterId)).status).toBe(200);
    await scenario('letter-generating-then-ready', { times: 1, delayMs: 60 });
    const slow = await letterOf();
    expect([slow.state, await stateOf(slow.letterId)]).toEqual(['generating', 'generating']);
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(await stateOf(slow.letterId)).toBe('ready');
    await scenario('letter-failed', { times: 1 });
    const failing = await letterOf();
    expect(await stateOf(failing.letterId)).toBe('generating');
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect([failing.state, await stateOf(failing.letterId)]).toEqual(['generating', 'failed']);
    expect((await fileOf(failing.letterId)).status).toBe(409);
    await scenario('letter-failed', { times: 1 });
    expect(await letterOf({ ...golden, generate: false })).toMatchObject({ state: 'failed', aiWritten: false });
    await scenario('letter-none', { times: 1 });
    expect((await ask({ ...golden, generate: false })).status).toBe(404);
  });

  it('refuses a body TailorIT refuses: no generate, no resume, no company or title without a job', async () => {
    const { jobId: _jobId, ...withoutJob } = golden;
    for (const body of [{ ...golden, generate: 'yes' }, { ...golden, resumeId: '' }, { ...withoutJob, company: ' ' },
      { ...withoutJob, jobTitle: '' }, { ...golden, canaries: ['x'] }]) {
      const refused = await ask(body);
      expect([refused.status, await errorCode(refused)]).toEqual([400, 'validation_failed']);
    }
  });
});

describe('v5 p2-stream: the AI task stream', () => {
  const answerBody = (count: number, canaries: string[] = []) => ({ ...(example('AutofillAnswerRequest') as Record<string, unknown>),
    items: Array.from({ length: count }, (_, at) => ({ key: `lever|main|q-${at}|none|0`, shape: 'text', kind: 'text',
      question: `Question ${at}?`, hint: '', section: '', optionSetHash: null, options: [], maxLength: 100 })), canaries });

  it('answers respond-async 202 at once, and streams each answer as it lands (ai-paced), then the finished task', async () => {
    await scenario('ai-answer');
    await call('/__mock/scenario', { method: 'POST', json: { name: 'ai-paced', delayMs: 200, value: 150 } });
    const posted = await call('/api/autofill/ai/answer', { method: 'POST', headers: asToken({ Prefer: 'respond-async' }),
      json: answerBody(3) });
    expect([posted.status, posted.headers.get('preference-applied')]).toEqual([202, 'respond-async']);
    const { taskId } = (await posted.json()) as { taskId: string };
    const started = Date.now();
    const stream = await call(`/api/ai/tasks/${taskId}/stream`, { headers: asToken() });
    const reader = stream.body!.getReader();
    const decoder = new TextDecoder();
    let text = '';
    const arrivals: number[] = [];
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value, { stream: true });
      for (const _ of chunk.matchAll(/^event: answer$/gm)) arrivals.push(Date.now() - started);
      text += chunk;
    }
    const events = sseEvents(text);
    expect(events.map((event) => event.type)).toEqual(['answer', 'answer', 'answer', 'task']);
    // One at a time, about 150 ms apart, the first about 350 ms in: never all at once at the end.
    expect(arrivals[2]! - arrivals[0]!).toBeGreaterThanOrEqual(200);
    const task = events.at(-1)!.task as { status: string; result: { answers: unknown[] } };
    expect(task.status).toBe('succeeded');
    expect(task.result.answers).toEqual(events.slice(0, 3).map((event) => event.answer));
  });

  it('waits for an ai-paced task as TailorIT does when asked without respond-async, and streams nothing with canaries', async () => {
    await scenario('ai-answer');
    await call('/__mock/scenario', { method: 'POST', json: { name: 'ai-paced', delayMs: 100, value: 50 } });
    const waited = await call('/api/autofill/ai/answer', { method: 'POST', headers: asToken(), json: answerBody(2) });
    expect(waited.status).toBe(200);
    expect(((await waited.json()) as { status: string }).status).toBe('succeeded');
    const posted = await call('/api/autofill/ai/answer', { method: 'POST', headers: asToken({ Prefer: 'respond-async' }),
      json: answerBody(2, ['zebra-canary']) });
    const { taskId } = (await posted.json()) as { taskId: string };
    const stream = await call(`/api/ai/tasks/${taskId}/stream`, { headers: asToken() });
    expect(sseEvents(await stream.text()).map((event) => event.type)).toEqual(['task']);
  });

  it('answers the task it waited for finished, even when the clock reads before it is due after the wait', async () => {
    await scenario('ai-answer');
    await call('/__mock/scenario', { method: 'POST', json: { name: 'ai-paced', delayMs: 100, value: 50 } });
    // The clock stands still from the request on: the wait (a real timer) ends while Date.now() still reads before the
    // task is due, as a timer that fires a millisecond early does (the docs writer's flaky run), every time.
    const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now());
    try {
      const waited = await call('/api/autofill/ai/answer', { method: 'POST', headers: asToken(), json: answerBody(2) });
      expect(waited.status).toBe(200);
      expect(((await waited.json()) as { status: string }).status).toBe('succeeded');
    } finally {
      clock.mockRestore();
    }
  });

  it('is a TailorIT before the stream under ai-stream-off: the stream 404, respond-async not heard', async () => {
    await scenario('ai-stream-off');
    const posted = await call('/api/autofill/ai/answer', { method: 'POST', headers: asToken({ Prefer: 'respond-async' }),
      json: answerBody(1) });
    expect(posted.status).toBe(200);
    const id = ((await posted.json()) as { id: string }).id;
    expect((await call(`/api/ai/tasks/${id}/stream`, { headers: asToken() })).status).toBe(404);
    // Past the stream's path a token reaches nothing.
    expect((await call(`/api/ai/tasks/${id}/stream/x`, { headers: asToken() })).status).toBe(403);
  });
});

describe('v5 p2-stream (the P2 review, L8b): one round, as TailorIT keeps answers per scope', () => {
  const asked = (scope: 'standard' | 'all') => ({ ...(example('AutofillAnswerRequest') as Record<string, unknown>), scope,
    items: [{ key: 'lever|main|convicted|none|0', shape: 'text', kind: 'text', question: 'Have you been convicted?',
      hint: '', section: '', optionSetHash: null, options: [], maxLength: 100, classify: true }], canaries: [] });
  const answerOf = async (scope: 'standard' | 'all') => {
    const posted = await call('/api/autofill/ai/answer', { method: 'POST', headers: asToken(), json: asked(scope) });
    const task = (await posted.json()) as { result: { answers: Array<{ reason: string; text: string | null;
      classification?: { category: string | null } }> } };
    return task.result.answers[0]!;
  };

  it('keeps a legal answer under the all scope and drops it under the standard one; never an EEO answer', async () => {
    await scenario('ai-answer');
    await call('/__mock/scenario', { method: 'POST', json: { name: 'ai-classify-category', value: 'sensitive_legal' } });
    expect(await answerOf('all')).toMatchObject({ reason: 'answered', classification: { category: 'sensitive_legal' } });
    expect(await answerOf('standard')).toMatchObject({ reason: 'sensitive', text: null,
      classification: { category: 'sensitive_legal' } });
    await call('/__mock/scenario', { method: 'POST', json: { name: 'ai-classify-category', value: 'sensitive_eeo' } });
    expect(await answerOf('all')).toMatchObject({ reason: 'sensitive', text: null });
  });
});

describe('v1.4 F: tailoring and the templates, as the contract shapes them', () => {
  const tailor = (json: unknown) => call('/api/autofill/tailor', { method: 'POST', headers: asToken(), json });
  const read = async (id: string) => AUTOFILL_CONTRACT_SCHEMAS.AutofillTailorTask
    .parse(await (await call(`/api/autofill/tailor/${id}`, { headers: asToken() })).json());

  it('runs a tailoring: running, then succeeded; the tailored resume is listed, sent and suggested from then on', async () => {
    const posted = await tailor({ jobId: 42, coverLetter: true });
    expect(posted.status).toBe(202);
    const { taskId, deduped } = AUTOFILL_CONTRACT_SCHEMAS.AutofillTailorAccepted.parse(await posted.json());
    expect(deduped).toBe(false);
    expect(await read(taskId)).toMatchObject({ status: 'running', step: 'analyzing', message: TAILOR_LINE, result: null });
    const done = await read(taskId);
    expect(done).toMatchObject({ status: 'succeeded', step: null, result: { resumeId: TAILORED_RESUME.id,
      title: TAILORED_RESUME.label, coverLetterId: GOLDEN_LETTER.id } });
    const list = AutofillResumeListSchema.parse(await (await call('/api/autofill/resumes', { headers: asToken() })).json());
    expect(list.items[0]).toMatchObject({ id: TAILORED_RESUME.id, kind: 'built', fileKind: 'pdf' });
    const file = await call(`/api/autofill/resumes/${TAILORED_RESUME.id}/file`, { headers: asToken() });
    expect([file.status, file.headers.get('X-TailorIT-File-Kind')]).toEqual([200, 'pdf']);
    const lookup = await call('/api/autofill/lookup', { method: 'POST', headers: asToken(),
      json: example('AutofillLookupRequest') });
    expect(((await lookup.json()) as { suggestedResume: { id: string; reason: string } }).suggestedResume)
      .toMatchObject({ id: TAILORED_RESUME.id, reason: 'application' });
    // A resume-only tailoring writes no letter.
    const resumeOnly = AUTOFILL_CONTRACT_SCHEMAS.AutofillTailorAccepted.parse(await (await tailor({ jobId: 42,
      coverLetter: false })).json());
    await read(resumeOnly.taskId);
    expect((await read(resumeOnly.taskId)).result?.coverLetterId).toBeNull();
  });

  it('checks the body as TailorIT does, and answers the scripted refusals', async () => {
    expect((await tailor({ jobId: 42 })).status).toBe(400);
    expect((await tailor({ coverLetter: false, company: 'Northwind', title: 'Engineer' })).status).toBe(400);
    expect((await tailor({ jobId: 42, coverLetter: false, resumeTemplateId: 'no-such-template' })).status).toBe(400);
    await scenario('tailor-needs-copy', { times: 1 });
    const copy = await tailor({ jobId: 42, coverLetter: false });
    expect([copy.status, await errorCode(copy)]).toEqual([409, 'needs_editable_copy']);
    await scenario('tailor-rate-limited', { times: 1 });
    const limited = await tailor({ jobId: 42, coverLetter: false });
    expect([limited.status, limited.headers.get('Retry-After')]).toEqual([429, '60']);
    await scenario('tailor-ai-off', { times: 1 });
    const off = await tailor({ jobId: 42, coverLetter: false });
    expect([off.status, await errorCode(off)]).toEqual([503, 'ai_unavailable']);
    await scenario('tailor-failed', { times: 1 });
    const failed = AUTOFILL_CONTRACT_SCHEMAS.AutofillTailorAccepted.parse(await (await tailor({ jobId: 42,
      coverLetter: false })).json());
    await read(failed.taskId);
    expect(await read(failed.taskId)).toMatchObject({ status: 'failed', error: { code: 'ai_failed' } });
    expect((await call('/api/autofill/tailor/00000000-0000-4000-8000-000000000000', { headers: asToken() })).status)
      .toBe(404);
  });

  it('lists the templates, and keeps the contract’s golden tailoring', async () => {
    const templates = await call('/api/autofill/templates', { headers: asToken() });
    expect(await templates.json()).toEqual(example('AutofillTemplateList'));
    expect(await read(GOLDEN_TAILOR_TASK.id)).toEqual(example('AutofillTailorTask'));
  });
});

// ── v2.0 P9 (autofill API 8) ──
describe('the mock on autofill API 8 (v2.0 P9)', () => {
  const task = (n: number) => ({ id: `0000000${n}-aaaa-4bbb-8ccc-00000000000${n}`, jobId: 100 + n,
    url: `https://job-boards.greenhouse.io/northwind/jobs/55${n}`, company: 'Northwind', title: `Engineer ${n}`,
    resumeId: null });
  /** What these routes answer, as far as the tests read it. */
  type Answered = { item?: { id: string } | null; queue: Array<{ id: string }>; items: Array<{ id: string }>;
    total: number; error: { code: string } };
  const json = async (response: Response) => (await response.json()) as Answered;
  const next = async () => json(await call('/api/autofill/agent/next', { headers: asToken() }));
  const opened = async (id: string) => call(`/api/autofill/agent/${id}/opened`, { method: 'POST', headers: asToken() });
  const result = async (id: string, body: Record<string, unknown>) => (await call(`/api/autofill/agent/${id}/result`,
    { method: 'POST', headers: asToken(), json: { aiGuesses: 0, ...body } })).status;

  it('counts each claim against the daily limit, answers it reached with TailorIT’s words, and gives a count back', async () => {
    await call('/__mock/agent', { method: 'POST', json: { items: [task(1), task(2), task(3)] } });
    await call('/__mock/scenario', { method: 'POST', json: { name: 'daily-limit', value: 2 } });
    const first = await next();
    expect(first).toMatchObject({ item: { id: task(1).id }, dailyLimit: { reached: false, used: 1, limit: 2 } });
    const tab = await opened(task(2).id);
    // The last one allowed: taken, and the limit reached from now on.
    expect(await json(tab)).toMatchObject({ item: { id: task(2).id }, dailyLimit: { reached: true, used: 2 } });
    // Reached: nothing taken, the row left queued, by either claim.
    expect(await result(task(1).id, { state: 'submitted', reason: null, submitPressed: true })).toBe(204);
    const refused = await next();
    expect(refused).toEqual({ item: null, dailyLimit: { reached: true, used: 2, limit: 2,
      resetsAt: expect.any(String), message: DAILY_LIMIT_MESSAGE } });
    expect(await json(await opened(task(3).id))).toMatchObject({ item: null, state: 'queued', reason: null,
      dailyLimit: { reached: true } });
    const held = await json(await call('/__mock/agent'));
    expect(held.queue.map((each) => each.id)).toEqual([task(3).id]);
    // A run that ended before its Submit gives its count back; one whose Submit was pressed keeps it.
    expect(await result(task(2).id, { state: 'needs-you', reason: 'captcha', submitPressed: false })).toBe(204);
    expect(await next()).toMatchObject({ item: { id: task(3).id }, dailyLimit: { used: 2 } });
    expect(await result(task(3).id, { state: 'needs-you', reason: 'timed_out', submitPressed: true })).toBe(204);
    expect(await next()).toEqual({ item: null });
  });

  it('never hands a run a row the person applies to by hand, nor lists it for a token', async () => {
    await call('/__mock/agent', { method: 'POST', json: { items: [{ ...task(1), run: 'manual' }, task(2)] } });
    expect((await next()).item?.id).toBe(task(2).id);
    const refusedOpen = await opened(task(1).id);
    expect(refusedOpen.status).toBe(409);
    const page = await json(await call('/api/autofill/agent/queue?state=queued,running&limit=10', { headers: asToken() }));
    expect(page.items.map((item) => item.id)).toEqual([task(2).id]);
    expect(page.total).toBe(1);
  });

  it('answers ai-usage-exhausted with 429 ai_usage_exhausted, and refuses a submitted answer named `prebuilt`', async () => {
    await scenario('ai-usage-exhausted', { times: 1 });
    const refused = await call('/api/autofill/tailor', { method: 'POST', headers: asToken(), json: {} });
    expect(refused.status).toBe(429);
    expect((await json(refused)).error.code).toBe('ai_usage_exhausted');
    const body = (provenance: string) => ({ jobId: 1042, questions: [{ ref: 'q1', questionKey: 'why', label: 'Why?',
      kind: 'textarea', options: [], optionSetHash: '', section: 'main', required: false, step: 0, position: 0,
      category: null }], answers: [{ ref: 'q1', answer: { kind: 'text', text: 'Calm deploys.' }, provenance }] });
    expect((await call('/api/autofill/submissions', { method: 'POST', headers: asToken(), json: body('prebuilt') }))
      .status).toBe(400);
    expect((await call('/api/autofill/submissions', { method: 'POST', headers: asToken(), json: body('prepared') }))
      .status).toBe(200);
  });
});
// ── end v2.0 P9 ──

// ── v3.0 X1-EXT (autofill API 9) ──
describe('the mock on autofill API 9 (v3.0 X1-EXT): closed reports and held jobs', () => {
  const CLOSED = '/api/autofill/jobs/1042/closed';
  const report = (json: unknown, path = CLOSED) => call(path, { method: 'POST', headers: asToken(), json });
  const valid = (name: string) => example('AutofillClosedReportRequest', name) as Record<string, unknown>;
  const lookup = async () => AutofillLookupResponseSchema.parse(await (await call('/api/autofill/lookup',
    { method: 'POST', headers: asToken(), json: { url: 'https://jobs.lever.co/x/y/apply' } })).json());

  it("copies the contract's closed lists, each marker where the contract reads it", () => {
    expect([...CLOSED_SIGNALS]).toEqual([...AUTOFILL_CLOSED_SIGNALS]);
    expect([...CLOSED_VIA]).toEqual([...AUTOFILL_CLOSED_VIA]);
    expect(CLOSED_MARKER_PLACES).toEqual(Object.fromEntries(AUTOFILL_CLOSED_MARKERS.map((marker) => [marker.id, marker.where])));
    expect(CLOSED_LIMIT_MESSAGE).toMatch(/closed jobs a day/);
  });

  it('takes every valid example, keeps it, and says the job is reported in every later lookup', async () => {
    expect((await lookup()).job?.reported).toBeUndefined();
    for (const name of ['golden', 'marker-smartrecruiters-expired', 'no-posting', 'person', 'redirected']) {
      const answer = await report(valid(name));
      expect([name, answer.status, AutofillClosedReportResponseSchema.parse(await answer.json())]).toEqual(
        [name, 200, { outcome: 'queued' }]);
    }
    const kept = (await (await call('/__mock/closed')).json()) as Array<{ jobId: number; body: unknown }>;
    expect(kept.map((each) => each.jobId)).toEqual([1042, 1042, 1042, 1042, 1042]);
    expect(kept[0]!.body).toEqual(valid('golden'));
    expect((await lookup()).job?.reported).toBe(true);
  });

  it('refuses each invalid example and a job id that is no positive integer, 400 validation_failed', async () => {
    for (const name of ['local-time', 'long-url', 'marker-missing', 'marker-on-valid-through', 'no-posting-from-page',
      'person-from-page', 'posting-marker-on-redirect', 'unknown-marker', 'unknown-signal', 'web-via']) {
      const json = JSON.parse(repoFile(`src/contract/tailorit/v1/fixtures/AutofillClosedReportRequest/invalid/${name}.json`)
        .toString('utf8')) as unknown;
      const answer = await report(json);
      expect([name, answer.status]).toEqual([name, 400]);
    }
    expect((await report(valid('golden'), '/api/autofill/jobs/0/closed')).status).toBe(400);
    expect((await report({ ...valid('golden'), extra: 1 })).status).toBe(400);
    expect(await (await call('/__mock/closed')).json()).toEqual([]);
  });

  it("answers the day's cap with 429 rate_limited, TailorIT's words and resetAt; and the other scenarios", async () => {
    await scenario('closed-report-limit', { times: 1 });
    const limited = await report(valid('golden'));
    expect(limited.status).toBe(429);
    const body = AutofillErrorBodySchema.parse(await limited.json());
    expect(body.error).toMatchObject({ code: 'rate_limited', message: CLOSED_LIMIT_MESSAGE });
    expect(Date.parse(body.error.resetAt!)).toBeGreaterThan(Date.now());
    await scenario('closed-report-fails', { times: 1 });
    expect((await report(valid('golden'))).status).toBe(500);
    await scenario('closed-report-not-found', { times: 1 });
    expect((await report(valid('golden'))).status).toBe(404);
    await scenario('closed-report-closed', { times: 1 });
    expect(await (await report(valid('person'))).json()).toEqual({ outcome: 'closed' });
  });

  it('answers a lookup held for review under lookup-held', async () => {
    await scenario('lookup-held', { times: 1 });
    expect((await lookup()).job?.held).toBe(true);
    expect((await lookup()).job?.held).toBeUndefined();
  });
});
// ── end v3.0 X1-EXT ──

// ── v3.0 FIX-EXT (REQ-1) ──
describe("the mock's job credits (v3.0 FIX-EXT, REQ-1)", () => {
  it("gives the lookup's job and every searched job their source's credit under job-credit, and none without it", async () => {
    const lookup = async () => (await (await call('/api/autofill/lookup', { method: 'POST', headers: asToken(),
      json: { url: 'https://jobs.lever.co/x/y/apply' } })).json()) as { job: { credit?: unknown } | null };
    const search = async () => (await (await call('/api/autofill/jobs/search?q=', { headers: asToken() })).json()) as
      { items: Array<{ credit?: unknown }> };
    expect((await lookup()).job?.credit).toBeUndefined();
    expect((await search()).items.map((item) => item.credit)).not.toContainEqual(JOB_CREDIT);
    await scenario('job-credit');
    expect((await lookup()).job?.credit).toEqual(JOB_CREDIT);
    const { items } = await search();
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) expect(item.credit).toEqual(JOB_CREDIT);
    // The extension reads it whole (background/job-credit.ts).
    expect(creditOf(JOB_CREDIT)).toEqual(JOB_CREDIT);
  });
});
// ── end v3.0 FIX-EXT ──

// ── v3.9.1 (TailorIT's v391 AUTO) ──
describe("the mock's automatic job adds (v3.9.1): POST /jobs/report, the extension record's route", () => {
  const REPORT = '/api/autofill/jobs/report';
  const record = repoJson('src/contract/tailorit-extension/v1/contract.json') as { routes: unknown };
  const golden = repoJson('src/contract/tailorit-extension/v1/fixtures/AutofillJobReportRequest/valid/golden.json');
  const report = (json: unknown, headers = asToken()) => call(REPORT, { method: 'POST', headers, json });

  it("answers the record's route 202 { queued: true }, keeping each body, from the token alone", async () => {
    expect(JSON.parse(JSON.stringify(EXTENSION_ROUTES))).toEqual(JSON.parse(JSON.stringify(record.routes)));
    const answer = await report(golden);
    expect(answer.status).toBe(202);
    expect(answer.headers.get(API)).toBe(V);
    expect(await answer.json()).toEqual({ queued: true });
    expect(await (await call('/__mock/reports')).json()).toEqual([golden]);
    // The Settings page (no token) may not send it: a token route.
    expect((await call(REPORT, { method: 'POST', json: golden })).status).toBe(403);
  });

  it('refuses a body the contract refuses, and answers 404 under job-report-missing (a TailorIT older than the route)', async () => {
    for (const json of [{}, { url: '' }, { url: 'https://jobs.lever.co/x/y', report: true }]) expect((await report(json)).status).toBe(400);
    await scenario('job-report-missing', { times: 1 });
    expect((await report(golden)).status).toBe(404);
    expect((await report(golden)).status).toBe(202);
    expect(await (await call('/__mock/reports')).json()).toEqual([golden]);
  });
});
// ── end v3.9.1 ──

// ── v3.9.2 (TailorIT's plan X-4, X-5) ──
describe("the mock's AI usage and no-resume answers (v3.9.2)", () => {
  const USAGE = '/api/autofill/ai/usage';

  it('answers GET /ai/usage to the token, used up under ai-usage-used-up until the reset', async () => {
    const answer = await call(USAGE, { headers: asToken() });
    expect([answer.status, answer.headers.get(API)]).toEqual([200, V]);
    expect(await answer.json()).toEqual({ usedUp: false, message: null });
    // The Settings page (no token) may not ask it: a token route.
    expect((await call(USAGE)).status).toBe(403);
    await scenario('ai-usage-used-up');
    for (let n = 0; n < 2; n += 1) {
      expect(await (await call(USAGE, { headers: asToken() })).json())
        .toEqual({ usedUp: true, message: "Today's AI use is used up: get extra credit, or use your own AI via MCP." });
    }
  });

  it('lists no resume under resumes-none, and the golden ones otherwise', async () => {
    const before = await (await call('/api/autofill/resumes', { headers: asToken() })).json() as { items: unknown[] };
    expect(before.items.length).toBeGreaterThan(0);
    await scenario('resumes-none');
    expect(await (await call('/api/autofill/resumes', { headers: asToken() })).json()).toEqual({ items: [], defaultResumeId: null });
  });
});
// ── end v3.9.2 ──
