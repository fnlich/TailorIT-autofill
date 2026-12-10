/*
 * The company career sites, in the worker (v3 Phase 8, docs/SPEC-AMENDMENTS.md §12 Decision 13; docs/PRIVACY.md
 * "Company career sites"). LinkedIn is deferred to v5 by the owner (2026-11-06): nothing here ever reaches it, nor an
 * employee HR system (shared/hosts.ts isCompanySiteUrl).
 * - The person's choice (Options › "Where Autofill works" › Company career sites) is kept in storage.local
 *   (`sites:v1`, one flag). The place acts only while both the flag and Chrome's permission hold (`active`).
 *   v5 p1-rules (PLAN decision 10, like Jobright): every https and http page is a required host permission, granted at
 *   install, so the place is on unless the person turned it off (no flag stored reads as on), and turning it off no
 *   longer gives a permission back (Chrome keeps a required one; the person may still withhold site access in Chrome's
 *   own settings, which turns the place off as before).
 * - The sentinel's registration (shared/hosts.ts registrationsFor) is reconciled to what acts: at the worker's start,
 *   at install, whenever Chrome's permissions change (onAdded, onRemoved: the person may take it back in Chrome's own
 *   settings) and after a choice. One reconcile at a time; a registration that differs is replaced.
 * - Once it stops acting (the Phase 8 review, P1/B8), everything the worker injected stops with it: the injected
 *   documents are forgotten (memory and every `injected:*` key), the router and the resume port no longer take their
 *   messages (`injected` answers null unless it acts), and every tab's top frame is told `site/stop` (a page the worker
 *   injected ends its run and removes its UI; a running sentinel stops). Whether it acted is kept in storage.session
 *   (`sites:acting`), so a worker that restarted since still tells them.
 * - page/recognised (the sentinel's one message, from a tab's top frame) is taken at most RECOGNISED_LIMIT a minute per
 *   tab, its record and injection one at a time with the reconcile (M2: never after a stop). Its address is checked again here, from Chrome's description of the sender, never the page's word: a company's
 *   own https page (isCompanySiteUrl), while the career sites act; never in a private tab. Then the content script is
 *   injected into that one document (scripting.executeScript, its document id), once per document. The document is
 *   recorded first, in storage.session (`injected:<tab>:<document id>`, its frame; never an address) and in memory, so
 *   the router takes its content messages (senders.ts) as soon as the script sends one. A tab keeps the records of its
 *   last TAB_DOCUMENTS documents (B7: a page the back/forward cache brings back is still known).
 * - v5 p1-shell (PLAN decisions 1 and 2, with p1-rules' every page): the toolbar icon on a company's own https page whose
 *   top frame runs no script of ours (the sentinel recognised no form there) injects the content script into that top
 *   document the same way (injectTop), so the sidebar draws there: the person's click, never in a private tab, while the
 *   career sites act, its address checked again as the frame reads it (isCompanySiteUrl: never LinkedIn, an HR system,
 *   a CAPTCHA vendor's frame or an http page). The script fills only what it fills on such a page anyway.
 * - 2026-12-09 (D2; the owner: "every element filled and the application completed end to end with no human, in every
 *   case, including background tabs and unfocused windows"): a tab the worker itself opened for a job (the Queue's,
 *   the agent's) is never shown, and the sentinel reads a page only once it is drawn (docs/PRIVACY.md "Company career
 *   sites": never in a hidden tab), so a company page's form there would never be found: the worker injects the
 *   content script into that tab's top document itself (injectOpened), as the toolbar icon's click does, under the same
 *   checks. Its form, drawn later, is then found by the content script's own watch, which looks in a hidden tab too.
 * - v5 p2-detect, the P2 review (security 1): Oracle's Candidate Experience on an employer's own domain has no static
 *   page-world script. Its submit watcher is injected into one document (watch) only when the content script the worker
 *   injected there asks, once the Oracle adapter detected the app's own form in that document: never by the address
 *   alone, never at recognition.
 * Nothing here requests a page, and nothing is sent to TailorIT.
 */
import { ok, refuse, type Answer } from '../messaging/envelope';
import type { ContentMessage, SitesState } from '../messaging/schemas';
import type { HostPermissions, SitesScripting, StorageArea } from '../platform/types';
import {
  CONTENT_SCRIPT_FILE, isCompanySiteUrl, onAtsMatch, onOwnOrigin, registrationsFor, SITES_MATCH, SITES_REGISTRATION_ID, type SiteRegistration,
  // v5 p2-detect
  platformOfUrl, SUBMIT_WATCH_FILE,
} from '../shared/hosts';
import { log } from '../shared/log';
import { createKeyedQueue, type createRateLimit } from './locks';
import type { ContentChannel } from './router';
import type { InjectedKind, InjectedOf } from './senders';

/** The person's choice, in storage.local. */
export const SITES_KEY = 'sites:v1';
/** Whether the career sites acted when last reconciled, in storage.session. */
export const ACTING_KEY = 'sites:acting';
/** The injected documents, in storage.session: `injected:<tabId>:<documentId>`. */
export const INJECTED_PREFIX = 'injected:';
/** page/recognised per tab: a page that keeps changing what it shows asks a few times at most. */
export const RECOGNISED_LIMIT = { count: 10, windowMs: 60_000 } as const;
/** The most injected documents a tab's records keep (the back/forward cache holds a few). */
export const TAB_DOCUMENTS = 4;

/** One injected document's record: its frame, the kind it was injected as, and when. */
interface InjectedEntry {
  frameId: number;
  kind: InjectedKind;
  at: number;
}

export interface SitesDeps {
  local: StorageArea;
  session: StorageArea;
  scripting: SitesScripting;
  permissions: HostPermissions;
  /** RECOGNISED_LIMIT, keyed `${tabId}/`. */
  limit: ReturnType<typeof createRateLimit>;
  now(): number;
  /** Tells every tab's top frame `site/stop` (the career sites stopped acting). */
  stopPages?(): Promise<void>;
  /** v5 p1-shell (the review's S11): TailorIT's own origin, whose pages the career sites never reach. */
  tailorit?: string;
  /** The e2e build only: a record of each recognition and injection, for the specs (never an address). */
  note?(event: { type: 'page-recognised'; reason: string; tabId: number; injected: boolean }): Promise<void>;
}

export interface Sites {
  /** Reconciles Chrome's registration to what acts now, and stops what was injected once it no longer acts. */
  reconcile(): Promise<void>;
  /** Loads the injected documents into memory, then reconciles (the worker's start). */
  start(): Promise<void>;
  state(): Promise<SitesState>;
  set(on: boolean): Promise<SitesState>;
  recognised(message: Extract<ContentMessage, { type: 'page/recognised' }>, from: ContentChannel): Promise<Answer<{ injected: boolean }>>;
  /** v5 p1-shell: the toolbar icon's click on tab `tabId` (its address and privacy as the click's tab says): the content
   *  script injected into the tab's top document (the module header), recorded first. True when the script runs there
   *  now (injected, or recorded before); false off a company's own https page, in a private tab, while the career sites
   *  do not act, or where Chrome refused. The review's F7: on an applicant-tracking page whose static script is not
   *  there (the tab loaded before the extension was installed or updated), the content script is injected too, with no
   *  record (the router knows those hosts) and whether or not the career sites act; never in a private tab. */
  injectTop(tabId: number, url: string | undefined, incognito: boolean): Promise<boolean>;
  /** 2026-12-09 (D2): the content script injected into the top document of a tab the worker itself opened for a job
   *  (the module header), as injectTop does on the person's click: its address as its frame reads it now, never in a
   *  private tab, on a company's own page while the career sites act, or (F7) an applicant-tracking page whose static
   *  script did not run. True when the script runs there now. The Queue and the agent call it once their tab's page has
   *  loaded with no frame of ours heard from. */
  injectOpened(tabId: number, incognito: boolean): Promise<boolean>;
  /** The router's reading of a frame off the ATS hosts (senders.ts InjectedOf): null unless the career sites act. */
  injected: InjectedOf;
  /** Whether the career sites act now (the side panel's reload hint). */
  active(): Promise<boolean>;
  forgetTab(tabId: number): void;
  /** v5 p2-detect, the P2 review (security 1): the page-world submit watcher (SUBMIT_WATCH_FILE, world MAIN) injected
   *  into the one document the sender is, at most once: a frame the worker injected the content script into (kind
   *  `site`), at an employer's own domain's Oracle Candidate Experience address (shared/hosts.ts platformOfUrl, never
   *  Oracle's own hosts, whose manifest entry runs it), while the career sites act, never in a private tab. The content
   *  script asks only once the Oracle adapter detected the app's form there (content/runtime.ts): the address alone
   *  never brings it. Remembered in memory per document (a worker that restarted may inject it again: the content
   *  script asks once per document). */
  watch(from: ContentChannel): Promise<Answer<Record<string, never>>>;
}

const keyOf = (tabId: number, documentId: string) => `${INJECTED_PREFIX}${tabId}:${documentId}`;

/** Who had the content script injected into a tab's top document: the person's click on the toolbar icon, or (since
 *  2026-12-09) the worker for a job tab of its own (injectOpened). Logged as a flag. */
type InjectedBy = 'icon' | 'opened';

/** Whether two registrations are the same in what the extension sets. */
function same(a: SiteRegistration, b: SiteRegistration): boolean {
  const list = (value: readonly string[] | undefined) => JSON.stringify([...(value ?? [])].sort());
  return a.id === b.id && list(a.js) === list(b.js) && list(a.matches) === list(b.matches)
    && list(a.excludeMatches) === list(b.excludeMatches) && a.allFrames === b.allFrames && a.runAt === b.runAt
    && a.persistAcrossSessions === b.persistAcrossSessions && a.world === b.world;
}

/** A company's own page, as the career sites' registration reaches it (shared/hosts.ts isCompanySiteUrl). */
export const siteAddress = isCompanySiteUrl;

export function createSites(deps: SitesDeps): Sites {
  const queue = createKeyedQueue();
  const memory = new Map<string, InjectedEntry>();
  /** v5 p2-detect: the documents the submit watcher was injected into (watch), by their record's key. */
  const watched = new Set<string>();
  let loaded = false;
  /** Whether the career sites act, as the last reconcile found (undefined before the first). */
  let acting: boolean | undefined;

  /** The person's choice: on unless they turned it off (v5 p1-rules, PLAN decision 10: on by default). */
  async function chosen(): Promise<boolean> {
    return ((await deps.local.get(SITES_KEY)) as { sites?: unknown } | undefined)?.sites !== false;
  }

  async function granted(): Promise<boolean> {
    return deps.permissions.contains([SITES_MATCH]).catch(() => false);
  }

  /** Whether the career sites act: the person's choice, while Chrome holds its permission (read first: v5 p1-rules made
   *  the choice on by default, and a worker Chrome gave no site access reads no more than before). */
  async function active(): Promise<boolean> {
    return (await granted()) && (await chosen());
  }

  /** Everything injected stops (the module header): the records forgotten, every tab's top frame told. */
  async function stopInjected(): Promise<void> {
    memory.clear();
    watched.clear();
    const stored = await deps.session.getMany(INJECTED_PREFIX).catch(() => ({}));
    await deps.session.remove([...Object.keys(stored), ACTING_KEY]).catch(() => undefined);
    await deps.stopPages?.().catch(() => undefined);
    log('sites.stopped');
  }

  function reconcile(): Promise<void> {
    return queue.run('reconcile', async () => {
      const sites = await active();
      const wanted = registrationsFor({ sites, own: deps.tailorit });
      try {
        const current = await deps.scripting.registered([SITES_REGISTRATION_ID]);
        const stale = current.filter((held) => !wanted.some((want) => same(want, held))).map((held) => held.id);
        if (stale.length > 0) await deps.scripting.unregister(stale);
        const missing = wanted.filter((want) => !current.some((held) => same(want, held)));
        if (missing.length > 0) await deps.scripting.register(missing);
        log('sites.reconciled', { sites });
      } catch {
        log('sites.reconcile-failed');
      }
      const before = acting ?? ((await deps.session.get(ACTING_KEY).catch(() => undefined)) === true);
      acting = sites;
      if (sites && !before) await deps.session.set({ [ACTING_KEY]: true }).catch(() => undefined);
      if (!sites && (before || memory.size > 0)) await stopInjected();
    });
  }

  async function state(): Promise<SitesState> {
    return { on: await chosen(), granted: await granted() };
  }

  async function entryOf(tabId: number, documentId: string): Promise<InjectedEntry | null> {
    const held = memory.get(keyOf(tabId, documentId));
    if (held !== undefined) return held;
    return ((await deps.session.get(keyOf(tabId, documentId))) as InjectedEntry | undefined) ?? null;
  }

  const kindIn = (entry: InjectedEntry | null | undefined, frameId: number): InjectedKind | null =>
    (entry !== null && entry !== undefined && entry.frameId === frameId ? entry.kind : null);

  /** A company's own page the career sites may reach (siteAddress), never TailorIT's own (S11). */
  const companySite = (url: string) => siteAddress(url) && !onOwnOrigin(url, deps.tailorit);

  /** F7: the content script in an applicant-tracking tab's top document, once the frame's own address says it still
   *  shows such a page; its static script's guard (entrypoints/content-script.ts) keeps a second one from running. */
  async function injectAts(tabId: number, by: InjectedBy): Promise<boolean> {
    const top = await deps.scripting.topDocument(tabId);
    if (top === null || !onAtsMatch(top.url)) return false;
    try {
      await deps.scripting.inject(tabId, { frameId: 0, documentId: top.documentId }, CONTENT_SCRIPT_FILE);
    } catch {
      log('sites.inject-failed');
      return false;
    }
    log('sites.injected', { [by]: true, ats: true });
    return true;
  }

  /** The content script in a tab's top document (injectTop's, and since 2026-12-09 injectOpened's): `by` the person's
   *  click on the toolbar icon, or the worker's own job tab. */
  async function injectTopDocument(tabId: number, url: string | undefined, incognito: boolean, by: InjectedBy):
    Promise<boolean> {
    if (incognito || url === undefined) return false;
    if (onAtsMatch(url)) return injectAts(tabId, by);
    if (!companySite(url) || !(await active())) return false;
    // The frame's own document and address now (the tab may have moved on since the click).
    const top = await deps.scripting.topDocument(tabId);
    if (top === null || !companySite(top.url)) return false;
    if (kindIn(await entryOf(tabId, top.documentId), 0) !== null) return true;
    const key = keyOf(tabId, top.documentId);
    // As recognised() does: recorded before the script runs, one at a time with the reconcile.
    return queue.run('reconcile', async () => {
      if (!(await active())) return false;
      const entry: InjectedEntry = { frameId: 0, kind: 'site', at: deps.now() };
      memory.set(key, entry);
      await deps.session.set({ [key]: entry });
      await bound(tabId);
      try {
        await deps.scripting.inject(tabId, { frameId: 0, documentId: top.documentId }, CONTENT_SCRIPT_FILE);
      } catch {
        memory.delete(key);
        await deps.session.remove([key]);
        log('sites.inject-failed');
        return false;
      }
      log('sites.injected', { [by]: true });
      return true;
    });
  }

  /** The tab's records beyond its last TAB_DOCUMENTS documents, forgotten (the oldest first). */
  async function bound(tabId: number): Promise<void> {
    const prefix = `${INJECTED_PREFIX}${tabId}:`;
    const stored = (await deps.session.getMany(prefix)) as Record<string, InjectedEntry>;
    const keys = Object.keys(stored).sort((a, b) => (stored[b]?.at ?? 0) - (stored[a]?.at ?? 0));
    const drop = keys.slice(TAB_DOCUMENTS);
    for (const key of drop) memory.delete(key);
    if (drop.length > 0) await deps.session.remove(drop);
  }

  return {
    reconcile,
    async start() {
      try {
        for (const [key, value] of Object.entries(await deps.session.getMany(INJECTED_PREFIX))) {
          memory.set(key, value as InjectedEntry);
        }
      } finally {
        loaded = true;
      }
      await reconcile();
    },
    state,
    active,
    async set(on) {
      await deps.local.set({ [SITES_KEY]: { sites: on } });
      // v5 p1-rules (PLAN decision 10): the permission is the install's own (a required host), so turning the place off
      // gives nothing back: the registration goes (reconcile) and what was injected stops.
      await reconcile();
      return state();
    },
    async recognised(message, from) {
      const retry = deps.limit.take(`${from.tabId}/`);
      if (retry !== null) return { ok: false, error: 'rate_limited', retryAfterSeconds: retry };
      if (from.reach !== 'sentinel' || from.frameId !== 0 || from.incognito === true || from.documentId === undefined) {
        return refuse('bad_sender');
      }
      const refused = async () => {
        log('sites.refused');
        await deps.note?.({ type: 'page-recognised', reason: message.reason, tabId: from.tabId, injected: false });
        return refuse('bad_message');
      };
      if (!(await active()) || !companySite(from.url)) return refused();
      log('sites.recognised');
      const documentId = from.documentId;
      const key = keyOf(from.tabId, documentId);
      if (kindIn(await entryOf(from.tabId, documentId), from.frameId) !== null) return ok({ injected: true });
      // Recorded and injected one at a time with the reconcile (round 2 of the Phase 8 review, M2): the career sites
      // turned off while this waited are read again here, and a reconcile that stops them waits until the injection is
      // done, so it forgets this document and tells its page to stop too.
      const injected = await queue.run('reconcile', async (): Promise<Answer<{ injected: boolean }> | null> => {
        if (!(await active())) return null;
        // Recorded before the script runs: its first message must find its document known.
        const entry: InjectedEntry = { frameId: from.frameId, kind: 'site', at: deps.now() };
        memory.set(key, entry);
        await deps.session.set({ [key]: entry });
        await bound(from.tabId);
        try {
          await deps.scripting.inject(from.tabId, { frameId: from.frameId, documentId }, CONTENT_SCRIPT_FILE);
        } catch {
          memory.delete(key);
          await deps.session.remove([key]);
          log('sites.inject-failed');
          return refuse('unavailable');
        }
        return ok({ injected: true });
      });
      if (injected === null) return refused();
      if (!injected.ok) return injected;
      log('sites.injected');
      await deps.note?.({ type: 'page-recognised', reason: message.reason, tabId: from.tabId, injected: true });
      return injected;
    },
    injectTop: (tabId, url, incognito) => injectTopDocument(tabId, url, incognito, 'icon'),
    // 2026-12-09 (D2): the address as the tab's top frame reads it now (the worker opened the tab; it reads no tab's).
    async injectOpened(tabId, incognito) {
      if (incognito) return false;
      const top = await deps.scripting.topDocument(tabId);
      return top !== null && injectTopDocument(tabId, top.url, false, 'opened');
    },
    // ── v5 p2-detect, the P2 review (security 1) ──
    async watch(from) {
      if (from.reach !== 'site' || from.incognito === true || from.documentId === undefined) return refuse('bad_sender');
      // An employer's own domain's Oracle Candidate Experience address alone (Oracle's own hosts run the watcher from
      // the manifest), from Chrome's description of the sender, never the page's word.
      if (platformOfUrl(from.url) !== 'oracle' || onAtsMatch(from.url) || !companySite(from.url)) return refuse('bad_message');
      const documentId = from.documentId;
      const key = keyOf(from.tabId, documentId);
      if (watched.has(key)) return ok({});
      // One at a time with the reconcile, as an injection is: never after the career sites stopped.
      return queue.run('reconcile', async (): Promise<Answer<Record<string, never>>> => {
        if (!(await active())) return refuse('unavailable');
        if (kindIn(await entryOf(from.tabId, documentId), from.frameId) !== 'site') return refuse('bad_sender');
        if (watched.has(key)) return ok({});
        watched.add(key);
        try {
          await deps.scripting.inject(from.tabId, { frameId: from.frameId, documentId }, SUBMIT_WATCH_FILE, 'MAIN');
        } catch {
          watched.delete(key);
          log('sites.inject-failed');
          return refuse('unavailable');
        }
        log('sites.injected', { watch: true });
        return ok({});
      });
    },
    // ── end v5 p2-detect ──
    injected: {
      // From memory: undefined until both the records and the first reconcile are in (a worker that restarted), null
      // while the career sites do not act.
      now: (tabId, frameId, documentId) => {
        if (!loaded || acting === undefined) return undefined;
        if (!acting || documentId === undefined) return null;
        return kindIn(memory.get(keyOf(tabId, documentId)), frameId);
      },
      read: async (tabId, frameId, documentId) => {
        if (documentId === undefined || !(await active())) return null;
        return kindIn(await entryOf(tabId, documentId), frameId);
      },
    },
    forgetTab(tabId) {
      const prefix = `${INJECTED_PREFIX}${tabId}:`;
      for (const key of [...memory.keys()].filter((each) => each.startsWith(prefix))) memory.delete(key);
      for (const key of [...watched].filter((each) => each.startsWith(prefix))) watched.delete(key);
      void deps.session.getMany(prefix).then((stored) => deps.session.remove(Object.keys(stored))).catch(() => undefined);
      deps.limit.forget(`${tabId}/`);
    },
  };
}
