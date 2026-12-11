/*
 * The autofill engine's bundles (engine/build.mjs), built afresh into a temporary folder: the background bundle loads
 * with Chrome's APIs stood in, and every reference handler it names answers as its Plasmo handler did (a function per
 * name: each handler module's default export, which engine/src/entries/background.ts reads); and the page bundle names
 * none of the reference's backend hosts.
 */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildEngine } from '../engine/build.mjs';

type Answer = { handled: false } | { handled: true; data: unknown };
interface Bundle {
  REFERENCE_HANDLER_NAMES: readonly string[];
  handleReferenceMessage(name: string, body: unknown, sender: unknown): Promise<Answer>;
  engineSupportsFrameAddress(href: unknown): boolean;
}

const event = { addListener() {}, removeListener() {}, hasListener: () => false };
let dir = '';
let bundle: Bundle;
const scripted: unknown[] = [];
/** What a test's page answers chrome.scripting.executeScript (undefined: every frame answers `true`). */
type ScriptOptions = { target: { tabId: number; frameIds?: number[]; allFrames?: boolean }; func: (...args: never[]) =>
  unknown; args?: unknown[]; world?: string };
let pageAnswers: (options: ScriptOptions) => unknown[] | undefined = () => undefined;
const createdTabs: unknown[] = [];

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'tailorit-engine-'));
  await buildEngine({ outDir: dir, quiet: true });
  const area = { get: async () => ({}), set: async () => undefined, remove: async () => undefined };
  (globalThis as Record<string, unknown>).chrome = {
    runtime: { id: 'test', onMessage: event, onConnect: event, onInstalled: event, onStartup: event,
      getURL: (path: string) => path, getManifest: () => ({ version: '0.0.0' }) },
    scripting: { executeScript: async (options: ScriptOptions) => {
      scripted.push(options);
      return pageAnswers(options) ?? [{ frameId: 0, documentId: 'doc', result: true }];
    } },
    tabs: { onRemoved: event, onUpdated: event, onActivated: event, query: async () => [], get: async () => ({}),
      create: async (properties: unknown) => {
        createdTabs.push(properties);
        return { id: 99 };
      } },
    storage: { local: area, session: area, onChanged: event },
    windows: { onRemoved: event, onFocusChanged: event },
    alarms: { onAlarm: event, create() {}, clear: async () => true },
  };
  bundle = await import(pathToFileURL(join(dir, 'background.js')).href) as Bundle;
}, 120_000);

afterAll(() => {
  delete (globalThis as Record<string, unknown>).chrome;
  if (dir !== '') rmSync(dir, { recursive: true, force: true });
});

const SENDER = { tab: { id: 7, url: 'https://job-boards.greenhouse.io/acme/jobs/1' }, frameId: 0,
  url: 'https://job-boards.greenhouse.io/acme/jobs/1' };

describe("the engine's background bundle", () => {
  it('holds every reference handler it names, each one callable', async () => {
    expect(bundle.REFERENCE_HANDLER_NAMES.length).toBeGreaterThanOrEqual(45);
    expect(bundle.REFERENCE_HANDLER_NAMES).toContain('injectReactSelectFiber');
    // 2026-12-10 (the audit's S4-01): Meta Careers' current location, which nothing answered.
    expect(bundle.REFERENCE_HANDLER_NAMES).toContain('resolveCapturedMetaCareersLocation');
    expect(await bundle.handleReferenceMessage('getCurrentTabUrl', {}, SENDER)).toEqual({ handled: true,
      data: SENDER.url });
    expect(await bundle.handleReferenceMessage('injectReactSelectFiber', {}, SENDER)).toMatchObject({ handled: true });
    expect(scripted).toHaveLength(1);
    // 2026-12-09: the worker times a hidden document's waits for every frame of the engine (a Greenhouse one here), up to
    // 30 s; the reference answered *.myworkdayjobs.com alone (test/engine-hidden-waits.test.ts).
    expect(await bundle.handleReferenceMessage('workdayDelay', { ms: 5 }, SENDER)).toEqual({ handled: true,
      data: { elapsed: true } });
    expect(await bundle.handleReferenceMessage('workdayDelay', { ms: 30_001 }, SENDER)).toEqual({ handled: true,
      data: { elapsed: false } });
  });

  it('answers not-handled for a name it does not hold, the final-submit helpers among them', async () => {
    expect(await bundle.handleReferenceMessage('submitIcimsPacketLeaf', {}, SENDER)).toEqual({ handled: false });
    expect(await bundle.handleReferenceMessage('getGptResults', {}, SENDER)).toEqual({ handled: false });
  });

  // 2026-12-07 (the owner: "some ats platform auto-apply delay time is so slow"): a function the handlers run in the
  // page (executeScript `func`, world MAIN) is sent as its own source, so it may name nothing of the bundle's. With
  // esbuild's keepNames each held `__name(inner, "inner")`, threw in the page before it listened, and every Greenhouse
  // select waited out its 3 s answer.
  it("hands the page functions that run on their own source, naming none of the bundle's helpers", async () => {
    expect(readFileSync(join(dir, 'background.js'), 'utf8')).not.toContain('__name');
    const before = scripted.length;
    await bundle.handleReferenceMessage('injectReactSelectFiber', {}, SENDER);
    const { func } = scripted.at(-1) as { func: () => void };
    expect(scripted).toHaveLength(before + 1);
    const listened: string[] = [];
    const page = vm.createContext({ document: { addEventListener: (type: string) => listened.push(type),
      dispatchEvent: () => true, querySelector: () => null }, CustomEvent: class {} });
    page.window = page;
    expect(() => vm.runInContext(`(${func.toString()})()`, page)).not.toThrow();
    expect(listened).toEqual(['__ti_react_select_request', '__ti_react_select_click_request']);
  });

  // The owner, 2026-12-07: "myworkday is also same". Workday's filler reads and sets every text box, select, date and
  // checkbox through its own main-world helper, and waited out 1 to 3 s for each answer while that helper threw.
  it("hands Workday's page helper over runnable on its own source, listening for each kind of field", async () => {
    await bundle.handleReferenceMessage('injectWorkdayFiber', {}, SENDER);
    const { func, world } = scripted.at(-1) as { func: () => void; world: string };
    expect(world).toBe('MAIN');
    const listened: string[] = [];
    const page = vm.createContext({ document: { addEventListener: (type: string) => listened.push(type),
      dispatchEvent: () => true, querySelector: () => null }, CustomEvent: class {} });
    page.window = page;
    expect(() => vm.runInContext(`(${func.toString()})()`, page)).not.toThrow();
    expect(listened).toEqual(['__ti_workday_text_request', '__ti_workday_select_request',
      '__ti_workday_select_options_request', '__ti_workday_date_request', '__ti_workday_checkbox_request']);
  });
});

const META_PAGE = 'https://www.metacareers.com/profile/create_application/1234567890/';
const META_SEARCH = 'https://www.metacareers.com/ajax/typeahead/global_cities.php';
/** Meta's typeahead answer, as global_cities.php writes one (test/engine-fixes.test.ts says more). */
const META_ANSWER = 'for (;;);{"__ar":1,"payload":{"entries":[{"uid":"1","text":"Austintown, Ohio","type":"city"},'
  + '{"uid":"2","text":"Austin, Texas","type":"city"}]},"lid":"1"}';

describe("the engine's background bundle, since the audit of 2026-12-10 (engine/README.md)", () => {
  afterEach(() => {
    pageAnswers = () => undefined;
  });

  // S4-01: the filler asked for it, and nothing answered, so Meta's "Current location" was left empty on every run.
  it("resolves Meta Careers' current location from the search its page made, made again in that frame", async () => {
    const sender = { tab: { id: 9, windowId: 1, url: META_PAGE }, frameId: 0, documentId: 'doc-meta', url: META_PAGE };
    const place = 'Austin, Texas, United States';
    const pageSearch = { method: 'POST', url: META_SEARCH, pageUrl: META_PAGE,
      formData: { value: [place], lsd: ['AVq1'], __a: ['1'] },
      headers: { 'content-type': 'application/x-www-form-urlencoded', 'x-fb-lsd': 'AVq1' } };
    pageAnswers = (options) => {
      const [arg] = (options.args ?? []) as Array<Record<string, unknown> | undefined>;
      // The capture installed in the page's world; the search made again; else the capture consumed: the page's own.
      if (arg?.ttlMs !== undefined) return [{ frameId: 0, result: true }];
      if (arg?.formData !== undefined) return [{ frameId: 0, result: META_ANSWER }];
      return [{ frameId: 0, result: { requestId: `main-world:${String(arg?.captureId)}`, ...pageSearch } }];
    };
    const prepared = await bundle.handleReferenceMessage('prepareMetaCareersLocationCapture', { expectedValue: place },
      sender) as { handled: true; data: { captureId: string } };
    expect(prepared.data.captureId).toEqual(expect.any(String));
    const { captureId } = prepared.data;
    expect(await bundle.handleReferenceMessage('resolveCapturedMetaCareersLocation', { captureId }, sender)).toEqual({
      handled: true, data: { action: 'SELECT_OPTIONS', selected_values: ['Austin, Texas'] } });
    const replay = scripted.at(-1) as ScriptOptions;
    expect(replay).toMatchObject({ target: { tabId: 9, frameIds: [0] }, world: 'MAIN',
      args: [{ url: META_SEARCH, formData: pageSearch.formData, headers: pageSearch.headers }] });
    // A capture is resolved once.
    expect(await bundle.handleReferenceMessage('resolveCapturedMetaCareersLocation', { captureId }, sender)).toEqual({
      handled: true, data: { action: 'RETRYABLE_FAILURE', selected_values: [] } });

    // The page runs the search on the function's own source: the same form posted, same-origin with its cookies.
    const posted: Array<{ url: string; init: Record<string, unknown> }> = [];
    let respond = () => new Response(META_ANSWER);
    const page = vm.createContext({ URL, URLSearchParams, AbortController, TextDecoder, setTimeout, clearTimeout,
      location: { href: META_PAGE, origin: 'https://www.metacareers.com' },
      fetch: async (url: string, init: Record<string, unknown>) => {
        posted.push({ url, init });
        return respond();
      } });
    const searchInPage = vm.runInContext(`(${replay.func.toString()})`, page) as (request: unknown) => Promise<unknown>;
    expect(await searchInPage(replay.args![0])).toBe(META_ANSWER);
    expect(posted).toHaveLength(1);
    expect(posted[0]).toMatchObject({ url: META_SEARCH, init: { method: 'POST', credentials: 'same-origin',
      headers: pageSearch.headers } });
    expect(String(posted[0]!.init.body)).toBe('value=Austin%2C+Texas%2C+United+States&lsd=AVq1&__a=1');
    // Never to another origin.
    expect(await searchInPage({ ...(replay.args![0] as object), url: 'https://elsewhere.example/ajax' })).toBeNull();
    expect(posted).toHaveLength(1);

    // 2026-12-10 (the audit's review, D-6): the answer is read through its stream, its bytes counted as they come, and
    // the read cancelled once they pass maxBytes; it was read whole first, its size then counted in UTF-16 units.
    const request = replay.args![0] as Record<string, unknown>;
    expect(request.maxBytes).toBe(1_000_000);
    respond = () => new Response('São Paulo, Brazil');
    expect(await searchInPage({ ...request, maxBytes: 18 })).toBe('São Paulo, Brazil');
    expect(await searchInPage({ ...request, maxBytes: 17 })).toBeNull();
    // A long answer: no more of it read than the cap's worth, and the rest cancelled.
    let pulls = 0;
    let cancelled = false;
    const chunk = new TextEncoder().encode('x'.repeat(1_000));
    respond = () => new Response(new ReadableStream({
      pull(controller) {
        pulls += 1;
        if (pulls > 50) controller.close();
        else controller.enqueue(chunk);
      },
      cancel() {
        cancelled = true;
      },
    }));
    expect(await searchInPage({ ...request, maxBytes: 2_500 })).toBeNull();
    await vi.waitFor(() => expect(cancelled).toBe(true));
    expect(pulls).toBeLessThan(10);
    // A character split between two chunks is read whole.
    const bytes = new TextEncoder().encode('São Paulo, Brazil');
    respond = () => new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(bytes.slice(0, 2));
        controller.enqueue(bytes.slice(2));
        controller.close();
      },
    }));
    expect(await searchInPage(request)).toBe('São Paulo, Brazil');
  });

  // 2026-12-10 (the audit's S6-03): the reference's frame rule, read off the address an iframe of a company's page
  // names (src/background/reports.ts offers Autofill there): its iframe hosts, matched as text, and never BrassRing's
  // résumé or cover-letter upload.
  it("reads the reference's frame rule off an iframe's address", () => {
    for (const url of ['https://www.comeet.co/jobs/northwind/12.345/software-engineer/AB.123?iframe=true',
      'https://app.gohire.io/widget/abc123/', 'https://acme.zohorecruit.com/jobs/Careers/1/Engineer?iframe=true',
      'https://careers.jobscore.com/careers/acme/jobs/engineer-abc?iframe=1',
      'https://sjobs.brassring.com/TGnewUI/Search/Home/Home?partnerid=1&siteid=5']) {
      expect(bundle.engineSupportsFrameAddress(url), url).toBe(true);
    }
    for (const url of ['https://googleads.g.doubleclick.net/pagead/ads?client=ca-pub-1', 'https://www.youtube.com/embed/a',
      'https://sjobs.brassring.com/TGNewUI/Profile/Home/ProfileBuilder?calledFrom=resume', '', 'not an address', null]) {
      expect(bundle.engineSupportsFrameAddress(url), String(url)).toBe(false);
    }
  });

  // 2026-12-10 (the audit's review, D-1): S4-05 gave the sender the tab's window, and with it Dayforce's policy links
  // opened in two new tabs on www.dayforce.com during a registration fill, the agreement box then ticked. A fill never
  // opens a tab or crosses to another site by itself, so the open is refused with the window as without it, and the
  // Dayforce filler leaves the agreement box for the person.
  it("refuses to open Dayforce's policy links, with or without the tab's window", async () => {
    const register = 'https://dfid.dayforcehcm.com/globalidentity/account/register';
    for (const url of ['https://www.dayforce.com/privacy', 'https://www.dayforce.com/terms']) {
      expect(await bundle.handleReferenceMessage('openDayforcePolicyTab', { url }, { tab: { id: 7, url: register },
        frameId: 0, url: register })).toEqual({ handled: true, data: { ok: false } });
      expect(await bundle.handleReferenceMessage('openDayforcePolicyTab', { url }, { tab: { id: 7, windowId: 3,
        url: register }, frameId: 0, documentId: 'doc-dayforce', url: register })).toEqual({ handled: true,
        data: { ok: false } });
    }
    expect(createdTabs).toEqual([]);
  });

  // S4-03: every child frame's parent was frame 0, so an iCIMS packet an employer's page embeds (through iCIMS's job
  // frame) had no application, and the iCIMS filler filled nothing there.
  it("finds an employer-embedded iCIMS packet's application, its parent read from its ancestors' origins", async () => {
    const employer = 'https://www.acme.com/careers?job=4828';
    const jobFrame = 'https://careers-acme.icims.com/jobs/4828/engineer/form?form=Self_ID&step=6&isPacket=1&in_iframe=1';
    const packet = 'https://acme.icims.com/forms?module=Forms&action=showForm&form=Self_ID&isPacket=1&step=6&in_iframe=1';
    const tree = [
      { frameId: 0, documentId: 'doc-top', href: employer, ancestors: [] as string[] },
      { frameId: 4, documentId: 'doc-ad', href: 'https://ads.example.net/frame', ancestors: ['https://www.acme.com'] },
      { frameId: 7, documentId: 'doc-job', href: jobFrame, ancestors: ['https://www.acme.com'] },
      { frameId: 9, documentId: 'doc-packet', href: packet,
        ancestors: ['https://careers-acme.icims.com', 'https://www.acme.com'] },
    ];
    pageAnswers = (options) => (options.target.allFrames === true ? tree.map(({ frameId, documentId, href, ancestors }) =>
      ({ frameId, documentId, result: { href, ancestors } })) : undefined);
    const sender = { tab: { id: 7, windowId: 1, url: employer }, frameId: 9, documentId: 'doc-packet', url: packet };
    expect(await bundle.handleReferenceMessage('getIcimsAutofillApplication', { url: packet }, sender)).toEqual({
      handled: true, data: { url: 'https://careers-acme.icims.com/jobs/4828/' } });
    // The probe runs on its own source in each frame.
    const probe = (scripted.at(-1) as ScriptOptions).func;
    const frame = vm.createContext({ Array, location: { href: packet, ancestorOrigins: ['https://careers-acme.icims.com',
      'https://www.acme.com'] } });
    expect(vm.runInContext(`(${probe.toString()})()`, frame)).toEqual({ href: packet,
      ancestors: ['https://careers-acme.icims.com', 'https://www.acme.com'] });
    // Two frames alike one level up: which embeds the packet is not known, so its parent is frame 0, as every child
    // frame's was before, and no application is found.
    tree.push({ frameId: 8, documentId: 'doc-job-2', href: jobFrame.replace('step=6', 'step=5'),
      ancestors: ['https://www.acme.com'] });
    expect(await bundle.handleReferenceMessage('getIcimsAutofillApplication', { url: packet }, sender)).toEqual({
      handled: true, data: { reason: 'no-application' } });
  });
});

describe("the engine's page bundle", () => {
  it("names none of the reference's backend hosts", () => {
    const source = readFileSync(join(dir, 'content.js'), 'utf8');
    expect(source).not.toContain('api.tailorit.org');
    expect(source.length).toBeGreaterThan(1_000_000);
  });

  // 2026-12-10 (the audit's review, D-1): the worker's jobscoreResumeFlow handler can open JobScore's import page in a
  // new tab (its "open"), but only a page-bundle message names it, and since 2026-12-10 no filler asks for that page
  // (sites/jobscore/resume-flow.ts, which held the asking code, is called by nothing). The bundle holds no message of
  // that name, so no run can reach the open.
  it("asks the worker for no JobScore import tab", () => {
    expect(readFileSync(join(dir, 'content.js'), 'utf8')).not.toContain('jobscoreResumeFlow');
  });
});
