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
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildEngine } from '../engine/build.mjs';

type Answer = { handled: false } | { handled: true; data: unknown };
interface Bundle {
  REFERENCE_HANDLER_NAMES: readonly string[];
  handleReferenceMessage(name: string, body: unknown, sender: unknown): Promise<Answer>;
}

const event = { addListener() {}, removeListener() {}, hasListener: () => false };
let dir = '';
let bundle: Bundle;
const scripted: unknown[] = [];

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'tailorit-engine-'));
  await buildEngine({ outDir: dir, quiet: true });
  const area = { get: async () => ({}), set: async () => undefined, remove: async () => undefined };
  (globalThis as Record<string, unknown>).chrome = {
    runtime: { id: 'test', onMessage: event, onConnect: event, onInstalled: event, onStartup: event,
      getURL: (path: string) => path, getManifest: () => ({ version: '0.0.0' }) },
    scripting: { executeScript: async (options: unknown) => {
      scripted.push(options);
      return [{ frameId: 0, documentId: 'doc', result: true }];
    } },
    tabs: { onRemoved: event, onUpdated: event, onActivated: event, query: async () => [], get: async () => ({}) },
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

describe("the engine's page bundle", () => {
  it("names none of the reference's backend hosts", () => {
    const source = readFileSync(join(dir, 'content.js'), 'utf8');
    expect(source).not.toContain('api.tailorit.org');
    expect(source.length).toBeGreaterThan(1_000_000);
  });
});
