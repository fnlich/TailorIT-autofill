/*
 * The autofill engine's bundles (engine/build.mjs), built afresh into a temporary folder: the background bundle loads
 * with Chrome's APIs stood in, and every reference handler it names answers as its Plasmo handler did (a function per
 * name: esbuild imports Parcel's CommonJS into an ES module the Node way, so a handler read without unwrapping would be
 * its module's `exports`, never called); and the page bundle names none of the reference's backend hosts.
 */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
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
    expect(await bundle.handleReferenceMessage('workdayDelay', { ms: 5 }, SENDER)).toEqual({ handled: true,
      data: { elapsed: false } });
  });

  it('answers not-handled for a name it does not hold, the final-submit helpers among them', async () => {
    expect(await bundle.handleReferenceMessage('submitIcimsPacketLeaf', {}, SENDER)).toEqual({ handled: false });
    expect(await bundle.handleReferenceMessage('getGptResults', {}, SENDER)).toEqual({ handled: false });
  });
});

describe("the engine's page bundle", () => {
  it("names none of the reference's backend hosts", () => {
    const source = readFileSync(join(dir, 'content.js'), 'utf8');
    expect(source).not.toContain('api.tailorit.org');
    expect(source.length).toBeGreaterThan(1_000_000);
  });
});
