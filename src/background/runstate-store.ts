/*
 * RunState, the multi-step machine's memory across reloads (Requirement C). Stored per application in storage.local
 * (`run:<applicationKey>`) and indexed per tab in storage.session (`tabrun:<tabId>`), because a run resumes only in its
 * own tab (2026-12-10, wave 2 F3, the owner's D4: but a run resting at the person's email step is carried to the tab the
 * email's link opens, adopt). Every entry is checked with RunStateSchema on the way in and on the way out, weighs at most
 * MAX_RUN_STATE_BYTES, expires 24 hours after its last update (by the worker's clock, not the page's), and at most 20
 * are kept, the oldest dropped first.
 *
 * RunState holds no field value. Its one page-derived text, the canary set, is checked here: every canary that equals
 * a profile value is dropped before storing (the core's persistableCanaries), with the profile loaded first if it is
 * not in memory; when it cannot be loaded, the canary set is stored empty. A canary is never stored unchecked.
 *
 * RunState.aiTasks (Phase 4) is the worker's own: a batch hash to its TailorIT task id, never a value. The worker notes
 * an id the moment TailorIT gives one (aiTasks()), in storage.session's `aitasks` record, since the content script puts
 * its RunState only at a run's end; every put folds the application's entries in. A batch asked again after a worker
 * restart or a reload is read by its id, from either place, within TailorIT's hour.
 *
 * A private (incognito) tab (the audit of 2026-11-06, S-6): nothing of its runs reaches storage.local, where it would
 * outlive the private session. Its RunStates and its AI task ids are kept in one storage.session record of that tab
 * alone (`privrun:<tabId>`, at most MAX_PRIVATE_STATES RunStates, each checked and weighed as above), which goes when
 * the tab closes (forgetTab) and with runs/clear. The worker marks the tab private at its frames' hello (markPrivate),
 * before any run of it can note an AI task; a tab's record says it is private from then on, whatever a put says.
 */
import { AUTOFILL_TASK_RETENTION_MS } from '../contract/tailorit';
import { RESUME_AUTO_MS, RUN_STATE_TTL_MS, type RunState } from '../core/types/run';
import { ok, refuse, type Answer } from '../messaging/envelope';
import { RunStateSchema } from '../messaging/schemas';
import type { StorageArea } from '../platform/types';
import { log } from '../shared/log';
import { AI_TASKS_KEY, AiTaskRecordSchema, MAX_AI_TASK_ENTRIES, type AiTaskRecord } from '../shared/stored';
import type { Profile } from '../core/types/profile';
import type { AiTaskIds } from './ai-tasks';
import type { CoreFunctions } from './core';
import { createKeyedQueue } from './locks';
import type { ProfileResult } from './profile-cache';

/** At most this many RunStates are kept. */
export const MAX_RUN_STATES = 20;

/**
 * The most a stored RunState may weigh: its JSON, in UTF-8 bytes, as storage.local counts it against its 10 MiB quota.
 * The worst legitimate one, at the step guard (30 steps of 25 written fields at the longest key the core builds, 100
 * reveal edges, 32 full-length canaries, every repeatable counter, four AI tasks a step), is about 160 KiB; a real
 * application (6 to 8 steps) stays under 60 KiB. 256 KiB leaves 60% over the first, and keeps 20 of them at 5 MiB,
 * half the quota, so settings always fit. A put past it is refused (`too_large`) before anything is read or written.
 */
export const MAX_RUN_STATE_BYTES = 256 * 1024;
const STATE_PREFIX = 'run:';
const TAB_PREFIX = 'tabrun:';
/** 2026-12-10 (wave 2 F4): the application a tab's run was carried away from (adopt), in storage.session. */
const HANDED_PREFIX = 'handed:';
/** 2026-12-10 (FIX-1, the run-flow review's finding 6): when the worker saw a tab open (tabs.onCreated: tabOpened), by
 *  its clock, in storage.session: a run is carried only into a tab opened after it paused (adopt). */
const OPENED_PREFIX = 'opened:';
/** S-6: a private tab's runs, in storage.session only. */
export const PRIVATE_RUN_PREFIX = 'privrun:';
/** S-6: at most this many RunStates a private tab keeps (the latest updated first kept). */
export const MAX_PRIVATE_STATES = 3;

const stateKey = (applicationKey: string) => `${STATE_PREFIX}${applicationKey}`;
const tabKey = (tabId: number) => `${TAB_PREFIX}${tabId}`;
const handedKey = (tabId: number) => `${HANDED_PREFIX}${tabId}`;
const openedKey = (tabId: number) => `${OPENED_PREFIX}${tabId}`;
const privateKey = (tabId: number) => `${PRIVATE_RUN_PREFIX}${tabId}`;

/** A private tab's record (S-6): its RunStates by application, and its AI tasks' ids. */
interface PrivateRecord {
  states: Record<string, RunState>;
  tasks: AiTaskRecord;
}

/** Statuses a run never resumes from. */
const FINISHED: ReadonlySet<RunState['status']> = new Set(['done', 'stopped']);

/** 2026-12-10 (wave 2 F3; the owner's D4, pinpoint FX10): whether a RunState may be carried to the tab the person's
 *  email link opened (RunStateStore.adopt): it rests at the person's email step (an email code, or a sign-in, account or
 *  email-gate wall: steps/machine.ts pastPause's pauses), never one handed off from review (a Submit pressed there),
 *  and was updated within RESUME_AUTO_MS (by the worker's clock). */
function carriable(state: RunState, now: number): boolean {
  const paused = state.status === 'auth-needed' || (state.status === 'handoff' && state.pauseReason === 'email-code');
  return paused && state.resumeStatus !== 'review' && now - state.updatedAt <= RESUME_AUTO_MS && now >= state.updatedAt;
}

/** RunState, as the content script and runs/clear reach it. */
export interface RunStateStore {
  /** This tab's RunState for the application, or null (none, expired, or another tab's). */
  get(applicationKey: string, tabId: number): Promise<RunState | null>;
  /** Stores a RunState for this tab, its canaries checked; answers the stored updatedAt, or `too_large` (nothing
   *  stored) when its stored form would exceed MAX_RUN_STATE_BYTES. A private tab's (`incognito`, or a tab marked
   *  private) is kept in its storage.session record alone (S-6). */
  put(runState: RunState, tabId: number, options?: { incognito?: boolean }): Promise<Answer<{ updatedAt: number }>>;
  /** S-6: the tab is a private (incognito) one: its runs are kept for it alone, in storage.session. */
  markPrivate(tabId: number): Promise<void>;
  clear(applicationKey: string, tabId: number): Promise<void>;
  /** runs/clear: every RunState and tab index. Answers how many RunStates went. */
  clearAll(): Promise<number>;
  /** Whether this tab holds an unfinished RunState for the application (run/begin's 'resume' trigger). */
  activeFor(applicationKey: string, tabId: number): Promise<boolean>;
  /** A closed tab's index goes; its RunState stays until it expires. A private tab's record goes whole (S-6). */
  forgetTab(tabId: number): Promise<void>;
  /** 2026-12-10 (wave 2 F3; the owner's D4: "Email verification stays manual ...; afterwards the run resumes by itself,
   *  including in the new tab the email link opens"; the investigation's pinpoint FX10): the application's RunState
   *  carried to this tab, which shows the application's form and holds no RunState of it, where it rests at the
   *  person's email step (carriable: an email code, or a sign-in, account or email-gate wall, never one handed off from
   *  review) and was updated within RESUME_AUTO_MS. The tab indexes it from then on (the tab that held it no more); the
   *  answer names that tab, or null when none did. Never into or out of a private tab (S-6: a private tab's runs are
   *  its own record's, never storage.local's). 2026-12-10 (wave 2 F4; F3's open issue): the tab it was carried away from
   *  is marked handed over (storage.session `handed:<tabId>`): it never carries it back by itself (a document of its
   *  own loading meanwhile), until a run of the application stored from there (the person's own Autofill there) or the
   *  tab closes. 2026-12-10 (FIX-1, the run-flow review's finding 6, the privacy review's finding 2): only into a tab
   *  opened after the run paused (tabOpened: the email link's, never one the person had open already), only from a tab
   *  that still holds it (a run whose tab closed stays where it was: no tab of the application takes it up by itself),
   *  and never from a holder `options.holderRefused` refuses (the auto-apply agent's). The answer's `from` is that tab. */
  adopt(applicationKey: string, tabId: number, options?: AdoptOptions): Promise<{ state: RunState; from: number } | null>;
  /** 2026-12-10 (FIX-1, the run-flow review's finding 6): the tab was opened now (tabs.onCreated), noted for adopt. */
  tabOpened(tabId: number): Promise<void>;
  /** Drops expired and unreadable entries, then the oldest beyond MAX_RUN_STATES. */
  prune(): Promise<void>;
  /** The AI tasks' ids of one application, for a run in this tab (Phase 4): noted in storage.session at once, and read
   *  from there or from this tab's RunState.aiTasks. */
  aiTasks(applicationKey: string, tabId: number): AiTaskIds;
}

/** 2026-12-10 (FIX-1, the privacy review's finding 2): what else may refuse a carry (RunStateStore.adopt). */
export interface AdoptOptions {
  /** Whether the tab that holds the run may not give it up (the auto-apply agent's: its job is never the person's). */
  holderRefused?(tabId: number): Promise<boolean>;
}

/** What the RunState store needs. */
export interface RunStateStoreDeps {
  local: StorageArea;
  session: StorageArea;
  now(): number;
  /** The profile, from memory or fetched (the canary check). */
  profile(): Promise<ProfileResult>;
  core: Pick<CoreFunctions, 'persistableCanaries'>;
  /** 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
   *  profiles. They will be fetched from resume."): the profiles the tab's runs of an application fill with, their
   *  resumes' skills and roles' descriptions in them (resume-roles.ts runProfilesOf), whose values the canary check
   *  drops too. Absent: the profile's alone. */
  runProfiles?(profile: Profile, tabId: number, applicationKey: string): readonly Profile[];
}

/** The store over storage.local and its per-tab index in storage.session. */
export function createRunStateStore(deps: RunStateStoreDeps): RunStateStore {
  const { local, session } = deps;
  /** One queue for every RunState write, so a prune never races a put. */
  const queue = createKeyedQueue();

  const expired = (state: { updatedAt: number }) => state.updatedAt + RUN_STATE_TTL_MS <= deps.now();

  /** The noted AI tasks still within TailorIT's hour; an unreadable record reads as none. */
  async function taskEntries(): Promise<AiTaskRecord> {
    const parsed = AiTaskRecordSchema.safeParse(await session.get(AI_TASKS_KEY));
    if (!parsed.success) return [];
    return parsed.data.filter((entry) => entry.at + AUTOFILL_TASK_RETENTION_MS > deps.now());
  }

  /** S-6: the tab's private record, or null when the tab is no private one. What does not check reads as empty. */
  async function privateOf(tabId: number): Promise<PrivateRecord | null> {
    const stored = await session.get(privateKey(tabId));
    if (stored === undefined) return null;
    const raw = (stored ?? {}) as { states?: unknown; tasks?: unknown };
    const states: Record<string, RunState> = {};
    if (raw.states !== null && typeof raw.states === 'object') {
      for (const [applicationKey, value] of Object.entries(raw.states as Record<string, unknown>)) {
        const parsed = RunStateSchema.safeParse(value);
        if (parsed.success && parsed.data.applicationKey === applicationKey && !expired(parsed.data)) {
          states[applicationKey] = parsed.data as unknown as RunState;
        }
      }
    }
    const tasks = AiTaskRecordSchema.safeParse(raw.tasks);
    return { states, tasks: tasks.success
      ? tasks.data.filter((entry) => entry.at + AUTOFILL_TASK_RETENTION_MS > deps.now()) : [] };
  }

  /** S-6: stores the tab's private record, its latest MAX_PRIVATE_STATES RunStates kept. */
  async function storePrivate(tabId: number, record: PrivateRecord): Promise<void> {
    const kept = Object.values(record.states).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, MAX_PRIVATE_STATES);
    await session.set({ [privateKey(tabId)]: { states: Object.fromEntries(kept.map((state) => [state.applicationKey, state])),
      tasks: record.tasks.slice(-MAX_AI_TASK_ENTRIES) } });
  }

  /** An application's noted tasks, as RunState.aiTasks holds them. */
  const tasksOf = (entries: AiTaskRecord, applicationKey: string) => Object.fromEntries(entries
    .filter((entry) => entry.applicationKey === applicationKey).map((entry) => [entry.hash, entry.taskId]));

  /** RunState.aiTasks with the application's noted tasks folded in, the latest kept within its cap. */
  function withTasks(aiTasks: Readonly<Record<string, string>>, noted: Record<string, string>): Record<string, string> {
    const merged = { ...aiTasks, ...noted };
    return Object.fromEntries(Object.entries(merged).slice(-MAX_AI_TASK_ENTRIES));
  }

  /** The stored entry when it parses and has not expired; an entry that does neither is removed. */
  async function read(applicationKey: string): Promise<RunState | null> {
    const stored = await local.get(stateKey(applicationKey));
    if (stored === undefined) return null;
    const parsed = RunStateSchema.safeParse(stored);
    if (parsed.success && parsed.data.applicationKey === applicationKey && !expired(parsed.data)) {
      // The schema's strings are the core's branded keys (messaging/schemas.check.ts proves the shapes equal).
      return parsed.data as unknown as RunState;
    }
    await local.remove([stateKey(applicationKey)]);
    return null;
  }

  /** The canaries that may be stored: those the core lets through, never more than were given. 2026-12-15: checked
   *  against the profile and the profiles the tab's runs of the application fill with (their resumes' values). */
  async function checkedCanaries(canaries: readonly string[], tabId: number, applicationKey: string):
    Promise<string[]> {
    if (canaries.length === 0) return [];
    const loaded = await deps.profile();
    if (!loaded.ok) return [];
    let kept: string[];
    try {
      kept = deps.core.persistableCanaries(canaries, loaded.value.profile);
      for (const profile of deps.runProfiles?.(loaded.value.profile, tabId, applicationKey) ?? []) {
        kept = deps.core.persistableCanaries(kept, profile);
      }
    } catch {
      return [];
    }
    const given = new Set(canaries);
    return [...new Set(kept)].filter((canary) => given.has(canary));
  }

  async function pruneNow(): Promise<void> {
    const stored = await local.getMany(STATE_PREFIX);
    const live: Array<{ key: string; updatedAt: number }> = [];
    const dead: string[] = [];
    for (const [key, value] of Object.entries(stored)) {
      const parsed = RunStateSchema.safeParse(value);
      if (parsed.success && stateKey(parsed.data.applicationKey) === key && !expired(parsed.data)) {
        live.push({ key, updatedAt: parsed.data.updatedAt });
      } else {
        dead.push(key);
      }
    }
    live.sort((a, b) => a.updatedAt - b.updatedAt);
    dead.push(...live.slice(0, Math.max(0, live.length - MAX_RUN_STATES)).map((entry) => entry.key));
    if (dead.length === 0) return;
    await local.remove(dead);
    const gone = new Set(dead.map((key) => key.slice(STATE_PREFIX.length)));
    const pointers = await session.getMany(TAB_PREFIX);
    const stale = Object.entries(pointers).filter(([, key]) => typeof key !== 'string' || gone.has(key)).map(([key]) => key);
    if (stale.length > 0) await session.remove(stale);
    log('runstate.pruned', { removed: dead.length });
  }

  const store: RunStateStore = {
    async get(applicationKey, tabId) {
      // S-6: a private tab reads its own record alone.
      const own = await privateOf(tabId);
      if (own !== null) return own.states[applicationKey] ?? null;
      if ((await session.get(tabKey(tabId))) !== applicationKey) return null;
      const state = await read(applicationKey);
      // The tab's pointer goes with an entry that expired or no longer parses.
      if (state === null) await session.remove([tabKey(tabId)]);
      return state;
    },
    put(runState, tabId, options = {}) {
      return queue.run('runstate', async (): Promise<Answer<{ updatedAt: number }>> => {
        const now = deps.now();
        const own = await privateOf(tabId);
        const secret = own !== null || options.incognito === true;
        const noted = secret ? own?.tasks ?? [] : await taskEntries();
        const aiTasks = withTasks(runState.aiTasks, tasksOf(noted, runState.applicationKey));
        const stamped = { ...runState, aiTasks, startedAt: Math.min(runState.startedAt, now), updatedAt: now };
        // Weighed as it would be stored, before the canary check (which may fetch the profile) and before any write;
        // dropping canaries only makes it lighter.
        const bytes = new TextEncoder().encode(JSON.stringify(stamped)).length;
        if (bytes > MAX_RUN_STATE_BYTES) {
          log('runstate.too-large', { kib: Math.ceil(bytes / 1024) });
          return refuse('too_large');
        }
        const canarySet = await checkedCanaries(runState.canarySet, tabId, runState.applicationKey);
        const stored = RunStateSchema.parse({ ...stamped, canarySet });
        if (secret) {
          // S-6: a private tab's RunState stays in its own storage.session record, never storage.local.
          const record = own ?? { states: {}, tasks: [] };
          await storePrivate(tabId, { ...record,
            states: { ...record.states, [stored.applicationKey]: stored as unknown as RunState } });
          log('runstate.private', { canaries: canarySet.length });
          return ok({ updatedAt: now });
        }
        await local.set({ [stateKey(stored.applicationKey)]: stored });
        // 2026-12-10 (wave 2 F4): a run of the application stored from a tab its run was carried away from (one the
        // person started there) clears that mark.
        if ((await session.get(handedKey(tabId))) === stored.applicationKey) await session.remove([handedKey(tabId)]);
        // A run lives in one tab: any other tab's pointer to this application goes.
        const pointers = await session.getMany(TAB_PREFIX);
        const others = Object.entries(pointers)
          .filter(([key, value]) => value === stored.applicationKey && key !== tabKey(tabId))
          .map(([key]) => key);
        if (others.length > 0) await session.remove(others);
        await session.set({ [tabKey(tabId)]: stored.applicationKey });
        log('runstate.stored', { canaries: canarySet.length, dropped: runState.canarySet.length - canarySet.length });
        await pruneNow();
        return ok({ updatedAt: now });
      });
    },
    markPrivate(tabId) {
      return queue.run('runstate', async () => {
        if ((await session.get(privateKey(tabId))) === undefined) await storePrivate(tabId, { states: {}, tasks: [] });
      });
    },
    clear(applicationKey, tabId) {
      return queue.run('runstate', async () => {
        const own = await privateOf(tabId);
        if (own !== null) {
          const { [applicationKey]: _gone, ...states } = own.states;
          await storePrivate(tabId, { states, tasks: own.tasks.filter((entry) => entry.applicationKey !== applicationKey) });
          return;
        }
        await local.remove([stateKey(applicationKey)]);
        if ((await session.get(tabKey(tabId))) === applicationKey) await session.remove([tabKey(tabId)]);
      });
    },
    clearAll() {
      return queue.run('runstate', async () => {
        const states = Object.keys(await local.getMany(STATE_PREFIX));
        const pointers = Object.keys(await session.getMany(TAB_PREFIX));
        // S-6: the private tabs' RunStates go too; their records stay (empty), so they stay private.
        const privates = Object.keys(await session.getMany(PRIVATE_RUN_PREFIX));
        let privateStates = 0;
        for (const key of privates) {
          const own = await privateOf(Number(key.slice(PRIVATE_RUN_PREFIX.length)));
          privateStates += Object.keys(own?.states ?? {}).length;
          await session.set({ [key]: { states: {}, tasks: [] } });
        }
        if (states.length > 0) await local.remove(states);
        if (pointers.length > 0) await session.remove(pointers);
        // 2026-12-10 (wave 2 F4): the hand-over marks go with the runs.
        const handed = Object.keys(await session.getMany(HANDED_PREFIX));
        if (handed.length > 0) await session.remove(handed);
        await session.remove([AI_TASKS_KEY]);
        return states.length + privateStates;
      });
    },
    async activeFor(applicationKey, tabId) {
      const state = await store.get(applicationKey, tabId);
      return state !== null && !FINISHED.has(state.status);
    },
    async forgetTab(tabId) {
      // S-6: a private tab's record goes whole with it. 2026-12-10 (wave 2 F4): and its hand-over mark (FIX-1: and when
      // it opened).
      await queue.run('runstate', () => session.remove([tabKey(tabId), privateKey(tabId), handedKey(tabId),
        openedKey(tabId)]));
    },
    async tabOpened(tabId) {
      await session.set({ [openedKey(tabId)]: deps.now() });
    },
    adopt(applicationKey, tabId, options = {}) {
      return queue.run('runstate', async () => {
        if ((await privateOf(tabId)) !== null || (await session.get(tabKey(tabId))) === applicationKey) return null;
        // 2026-12-10 (wave 2 F4): never back into a tab it was carried away from.
        if ((await session.get(handedKey(tabId))) === applicationKey) return null;
        const state = await read(applicationKey);
        if (state === null || !carriable(state, deps.now())) return null;
        // 2026-12-10 (FIX-1, the run-flow review's finding 6): only into a tab opened after the run paused (the tab the
        // email's link opened), never one the person had open already.
        const opened = await session.get(openedKey(tabId));
        if (typeof opened !== 'number' || opened < state.updatedAt) return null;
        const pointers = await session.getMany(TAB_PREFIX);
        const holders = Object.entries(pointers).filter(([, value]) => value === applicationKey).map(([key]) => key);
        // 2026-12-10 (FIX-1): only from the one tab that still holds it (a run whose tab closed is carried nowhere: the
        // person's next tab of the application starts as before), and never from one that may not give it up (the
        // auto-apply agent's, the privacy review's finding 2).
        const held = holders.length === 1 ? Number(holders[0]!.slice(TAB_PREFIX.length)) : null;
        if (held === null || !Number.isInteger(held) || held < 0) return null;
        if (options.holderRefused !== undefined && await options.holderRefused(held).catch(() => true)) return null;
        await session.remove(holders);
        await session.set({ [tabKey(tabId)]: applicationKey });
        // 2026-12-10 (wave 2 F4): the tab it left is marked handed over (index.ts tells its frames: run/carried).
        await session.set({ [handedKey(held)]: applicationKey });
        log('runstate.adopted', { held: true });
        return { state, from: held };
      });
    },
    prune() {
      return queue.run('runstate', pruneNow);
    },
    aiTasks(applicationKey, tabId) {
      /** The tab's noted tasks: its private record's (S-6), else the shared record's. */
      const entriesOf = async () => (await privateOf(tabId))?.tasks ?? taskEntries();
      return {
        async get(hash) {
          const noted = (await entriesOf()).find((entry) => entry.applicationKey === applicationKey && entry.hash === hash);
          if (noted !== undefined) return noted.taskId;
          return (await store.get(applicationKey, tabId))?.aiTasks[hash] ?? null;
        },
        note(hash, taskId) {
          return queue.run('aitasks', async () => {
            const noted = (entries: AiTaskRecord) => AiTaskRecordSchema.parse([...entries
              .filter((entry) => !(entry.applicationKey === applicationKey && entry.hash === hash)),
            { applicationKey, hash, taskId, at: deps.now() }].slice(-MAX_AI_TASK_ENTRIES));
            // S-6: a private tab notes its tasks in its own record, under the RunStates' queue (its one writer).
            if ((await privateOf(tabId)) !== null) {
              await queue.run('runstate', async () => {
                const own = await privateOf(tabId);
                if (own !== null) await storePrivate(tabId, { ...own, tasks: noted(own.tasks) });
              });
              return;
            }
            await session.set({ [AI_TASKS_KEY]: noted(await taskEntries()) });
          });
        },
        async any() {
          if ((await entriesOf()).some((entry) => entry.applicationKey === applicationKey)) return true;
          return Object.keys((await store.get(applicationKey, tabId))?.aiTasks ?? {}).length > 0;
        },
        forget(hash) {
          return queue.run('aitasks', async () => {
            const own = await privateOf(tabId);
            if (own !== null) {
              await queue.run('runstate', async () => {
                const now = await privateOf(tabId);
                if (now === null) return;
                const tasks = now.tasks.filter((entry) => !(entry.applicationKey === applicationKey && entry.hash === hash));
                const state = now.states[applicationKey];
                const states = state === undefined || !(hash in state.aiTasks) ? now.states : { ...now.states,
                  [applicationKey]: { ...state, aiTasks: Object.fromEntries(Object.entries(state.aiTasks)
                    .filter(([name]) => name !== hash)) } };
                await storePrivate(tabId, { states, tasks });
              });
              return;
            }
            const entries = await taskEntries();
            const kept = entries.filter((entry) => !(entry.applicationKey === applicationKey && entry.hash === hash));
            if (kept.length !== entries.length) await session.set({ [AI_TASKS_KEY]: kept });
            // A RunState that still names it would send the next ask to the same dead id.
            await queue.run('runstate', async () => {
              const state = await store.get(applicationKey, tabId);
              if (state === null || !(hash in state.aiTasks)) return;
              const aiTasks = Object.fromEntries(Object.entries(state.aiTasks).filter(([name]) => name !== hash));
              await local.set({ [stateKey(applicationKey)]: RunStateSchema.parse({ ...state, aiTasks }) });
            });
          });
        },
      };
    },
  };
  return store;
}
