/*
 * 2026-12-09 (D2; the owner: "every element filled and the application completed end to end with no human, in every
 * case, including background tabs and unfocused windows"): the content script injected by the worker into the top
 * document of a tab it opened for a job (sites.ts injectOpened), since the sentinel never reads a hidden tab and a
 * queued tab is never shown. Under injectTop's checks: the address as the tab's frame reads it, a company's own page
 * while the career sites act (recorded first, once per document), an applicant-tracking page whose static script did
 * not run (no record), and never a private tab, LinkedIn or an employee HR system.
 */
import { describe, expect, it } from 'vitest';
import type { SitesScripting, StorageArea } from '../platform/types';
import { CONTENT_SCRIPT_FILE } from '../shared/hosts';
import { createRateLimit } from './locks';
import { createSites, SITES_KEY } from './sites';

function memoryArea(): StorageArea {
  const held = new Map<string, unknown>();
  return {
    get: async (key) => held.get(key),
    getMany: async (prefix) => Object.fromEntries([...held].filter(([key]) => key.startsWith(prefix))),
    set: async (entries) => void Object.entries(entries).forEach(([key, value]) => held.set(key, value)),
    remove: async (keys) => void keys.forEach((key) => held.delete(key)),
    restrictToTrustedContexts: async () => undefined,
  };
}

/** The career sites with Chrome's permission held, the tab's top frame at `url` (null: Chrome refused it). */
async function sitesAt(url: string | null, chosen?: boolean) {
  const injected: Array<{ tabId: number; target: { frameId: number; documentId?: string }; file: string }> = [];
  const scripting: SitesScripting = {
    registered: async () => [],
    register: async () => undefined,
    unregister: async () => undefined,
    inject: async (tabId, target, file) => void injected.push({ tabId, target, file }),
    topDocument: async () => (url === null ? null : { documentId: 'doc-1', url }),
  };
  const local = memoryArea();
  if (chosen !== undefined) await local.set({ [SITES_KEY]: { sites: chosen } });
  const sites = createSites({ local, session: memoryArea(), scripting,
    permissions: { contains: async () => true, remove: async () => false, onChanged: () => undefined },
    limit: createRateLimit(10, 60_000, () => 0), now: () => 0 });
  return { sites, injected };
}

describe("the content script in a job tab the worker opened", () => {
  it("is injected into a company page's top document once, recorded first", async () => {
    const { sites, injected } = await sitesAt('https://careers.northwind.example/jobs/42/apply');
    expect(await sites.injectOpened(7, false)).toBe(true);
    expect(await sites.injectOpened(7, false)).toBe(true);
    expect(injected).toEqual([{ tabId: 7, target: { frameId: 0, documentId: 'doc-1' }, file: CONTENT_SCRIPT_FILE }]);
    expect(await sites.injected.read(7, 0, 'doc-1')).toBe('site');
  });

  it("is injected, with no record, into an applicant-tracking page whose own script did not run", async () => {
    const { sites, injected } = await sitesAt('https://job-boards.greenhouse.io/acme/jobs/1');
    expect(await sites.injectOpened(7, false)).toBe(true);
    expect(injected).toHaveLength(1);
    expect(await sites.injected.read(7, 0, 'doc-1')).toBeNull();
  });

  it('is never injected in a private tab, off a company page, where Chrome refused the tab, or with the career sites off',
    async () => {
      for (const [url, incognito, chosen] of [
        ['https://careers.northwind.example/jobs/42/apply', true, undefined],
        ['https://www.linkedin.com/jobs/view/4012345678/', false, undefined],
        [null, false, undefined],
        ['https://careers.northwind.example/jobs/42/apply', false, false],
      ] as const) {
        const { sites, injected } = await sitesAt(url, chosen);
        expect(await sites.injectOpened(7, incognito), String(url)).toBe(false);
        expect(injected, String(url)).toEqual([]);
      }
    });
});
