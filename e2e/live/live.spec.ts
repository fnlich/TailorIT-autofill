/*
 * A live check (playwright.live.config.ts; never part of verify): the panel's Autofill on real ATS application pages,
 * with the e2e build against the mock TailorIT (the golden synthetic profile) and the autofill engine on. Nothing is
 * submitted (Submit mode Manual). For each address in TIA_LIVE (a JSON file of { name, url }), it writes what the run
 * shows to TIA_LIVE_OUT: the frame reports' rows (label, status, section, category), the worker's engine log, the
 * page's console lines from the reference's fillers, every visible field's label and value, and a screenshot.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures.ts';
import { mock } from '../helpers/mock.ts';

interface Target {
  name: string;
  url: string;
  /** Run the extension's own adapters, not the engine. */
  own?: boolean;
  scenarios?: string[];
}

const TARGETS: Target[] = JSON.parse(readFileSync(process.env.TIA_LIVE ?? 'e2e/live/targets.json', 'utf8')) as Target[];
const OUT = process.env.TIA_LIVE_OUT ?? 'e2e/artifacts/live';

/** Every visible form control's label and value, across open shadow roots. */
async function fieldsOf(page: Page): Promise<Array<{ frame: string; label: string; value: string; tag: string }>> {
  const all: Array<{ frame: string; label: string; value: string; tag: string }> = [];
  for (const frame of page.frames()) {
    const rows = await frame.evaluate(() => {
      const out: Array<{ label: string; value: string; tag: string }> = [];
      const visit = (root: Document | ShadowRoot) => {
        for (const el of Array.from(root.querySelectorAll<HTMLElement>('input, select, textarea, [role="combobox"]'))) {
          const box = el.getBoundingClientRect();
          const input = el as HTMLInputElement;
          if (input.type === 'hidden' || (box.width === 0 && box.height === 0 && input.type !== 'file')) continue;
          const id = el.id;
          const byFor = id ? (root.querySelector(`label[for="${CSS.escape(id)}"]`)?.textContent ?? '') : '';
          const label = (el.getAttribute('aria-label') || byFor || el.closest('label')?.textContent
            || el.getAttribute('placeholder') || el.getAttribute('name') || id || '').replace(/\s+/g, ' ').trim();
          let value = '';
          if (input.type === 'checkbox' || input.type === 'radio') value = input.checked ? 'checked' : '';
          else if (input.type === 'file') value = `${input.files?.length ?? 0} file(s)`;
          else if (el instanceof HTMLSelectElement) value = el.selectedOptions[0]?.textContent?.trim() ?? '';
          else value = (input.value ?? el.textContent ?? '').toString().trim();
          out.push({ label: label.slice(0, 80), value: value.slice(0, 80), tag: `${el.tagName.toLowerCase()}:${input.type ?? ''}` });
        }
        for (const host of Array.from(root.querySelectorAll('*'))) if (host.shadowRoot) visit(host.shadowRoot);
      };
      visit(document);
      return out;
    }).catch(() => []);
    for (const row of rows) all.push({ frame: frame === page.mainFrame() ? 'top' : frame.url().slice(0, 60), ...row });
  }
  return all;
}

async function engine(page: Page, on: boolean): Promise<void> {
  await page.evaluate((value) => (globalThis as unknown as { chrome: { storage: { session: {
    set(entries: Record<string, unknown>): Promise<void> } } } }).chrome.storage.session.set({ 'e2e:engine': value }), on);
}

for (const target of TARGETS) {
  test(`live: ${target.name}`, async ({ extContext, connected: ext, logs }) => {
    // Everything goes through to the real site (the fixture's strict routes are for the suite).
    await extContext.route('**/*', (route) => route.continue());
    for (const scenario of target.scenarios ?? []) await mock.scenario(scenario as never);
    await engine(await ext.page(), target.own !== true);
    const page = await extContext.newPage();
    await page.goto(target.url, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await page.waitForTimeout(8_000);
    const dir = join(OUT, target.name);
    mkdirSync(dir, { recursive: true });
    let tabId = -1;
    let error = '';
    let frames: Record<string, unknown> = {};
    try {
      // The panel's Autofill as a plain panel/fill, whether or not a frame shows a form yet (a posting whose filler
      // presses the site's own Apply, as the reference's did).
      tabId = await ext.tabIdOf(page);
      const session = await ext.session();
      frames = Object.fromEntries(Object.entries(session).filter(([key]) => key.startsWith(`frames:${tabId}:`)));
      await ext.data({ v: 1, type: 'panel/fill', tabId, dryRun: false });
      await page.bringToFront();
      // The run rests (review, a pause, waiting for Next) or is still going after 150 s.
      await expect.poll(async () => {
        const reports = await ext.reports(tabId);
        return reports.length > 0 && reports.every((report) => !['fill-step', 'scanning', 'planning', 'starting']
          .includes(report.status) && report.status !== 'fill-step');
      }, { timeout: 150_000, intervals: [2_000] }).toBe(true).catch(() => undefined);
      await page.waitForTimeout(2_000);
    } catch (caught) {
      error = caught instanceof Error ? caught.message : String(caught);
    }
    const reports = tabId === -1 ? [] : await ext.reports(tabId);
    const lines = logs().map((entry) => `${entry.source} ${entry.text}`.slice(0, entry.text.includes('tia-debug') ? 20_000 : 600));
    writeFileSync(join(dir, 'result.json'), JSON.stringify({
      url: page.url(),
      error,
      frames,
      reports: reports.map((report) => ({ frameId: report.frameId, adapter: report.adapter, status: report.status,
        mode: report.mode, rows: report.fields.map((row) => `${row.status.padEnd(9)} ${row.section} | ${row.category} | ${row.label}`) })),
      fields: await fieldsOf(page),
      engineLog: lines.filter((line) => /engine|content\.engine|panel\.|run\.(begun|ended)/.test(line)).slice(-200),
      debugLog: lines.filter((line) => line.includes('tia-debug')),
      ownLog: lines.filter((line) => line.includes('[tailorit-autofill]')).slice(-300),
      fillerLog: lines.filter((line) => /^(?:page|content) \[|tia-engine|Error|error/.test(line)).slice(-400),
    }, null, 2));
    await page.screenshot({ path: join(dir, 'page.png'), fullPage: true }).catch(() => undefined);
  });
}
