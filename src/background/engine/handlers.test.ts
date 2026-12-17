/*
 * The reference's background messages as the worker answers them (handlers.ts). 2026-12-09 (password FX1, iCIMS FX4):
 * the autofill information carries the job site's email, the Sign-up Information email, else the profile's, where the
 * reference's backend put the person's registration email (iCIMS's gate and Create a login read it); with no way to
 * read the Sign-up email, none, so a filler types none and never empties a box (engine/README.md). 2026-12-10 (the
 * audit of 2026-12-10): a fill's rules lose their placeholder options as the reference's background took them out
 * (S6-05); the reference's handlers get the tab's window and top address (S4-05); an iCIMS continuation is resumed only
 * by the run that armed it (S4-06); getSiteRules answers null (S6-06). 2026-12-11 (the owner's cover-letter setting): an
 * ask for cover-letter boxes the form leaves all optional writes none under "Only when the application requires it".
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { goldenProfile } from '../../core/plan/plan.testkit';
import { normalize } from '../../core/text/normalize';
import type { Profile } from '../../core/types/profile';
import { placeholders } from '../../core/vocab/data/answers.json';
import type { EngineRule } from './answerer';
import type { EngineFrom } from './bridge';
import {
  createEngineHandlers, PLACEHOLDER_OPTIONS, withoutPlaceholderOptions, type EngineHandlerDeps, type EngineRunInfo,
} from './handlers';

/** The engine's own default option filter (plain data, read as the engine's bundle reads it). */
const ENGINE_CORE_CONSTANTS = '../../../engine/src/constants/core.ts';

const FROM = { tabId: 3, frameId: 0, documentId: 'doc-1', url: 'https://careers-acme.icims.com/jobs/1/login' } as
  unknown as EngineFrom;

function handlers(registrationEmail?: () => Promise<string>, profile: Profile = goldenProfile()) {
  const deps = {
    profiles: { get: async () => ({ ok: true, value: { profile } }) },
    server: {}, letters: {}, search: {}, clientSearch: { step: () => ({}) },
    countryName: (alpha2: string) => (alpha2 === 'US' ? 'United States' : ''),
    runOf: () => null,
    answerRules: async () => ({ fill_data_list: [], profile_data: {} }),
    ...(registrationEmail === undefined ? {} : { registrationEmail }),
  } as unknown as EngineHandlerDeps;
  return createEngineHandlers(deps);
}

const infoOf = (answer: unknown) => answer as { regenerationEmail: string; personalInfo: { email: string } };

describe("the engine's autofill information", () => {
  it("carries the Sign-up Information email as the job site's", async () => {
    const answer = handlers(async () => 'signup@example.com');
    expect(infoOf(await answer('getAutofillInfo', {}, FROM)).regenerationEmail).toBe('signup@example.com');
    const profile = await answer('getUserProfile', {}, FROM) as { data: { userProfile: { profile: unknown } } };
    expect(infoOf(profile.data.userProfile.profile).regenerationEmail).toBe('signup@example.com');
    // The profile's own email is still its contact email.
    expect(infoOf(await answer('getAutofillInfo', {}, FROM)).personalInfo.email).toBe('alex.rivera.f7q2@example.com');
  });

  it("is the profile's email where none is saved, or its read fails", async () => {
    for (const read of [async () => '', async () => {
      throw new Error('storage');
    }]) {
      expect(infoOf(await handlers(read)('getAutofillInfo', {}, FROM)).regenerationEmail)
        .toBe('alex.rivera.f7q2@example.com');
    }
  });

  it('is none where the worker gives no way to read it, and never names a password', async () => {
    const answer = await handlers()('getAutofillInfo', { withAutoUpdate: true }, FROM) as { data: unknown };
    expect(infoOf(answer.data).regenerationEmail).toBe('');
    expect(JSON.stringify(answer)).not.toMatch(/password/i);
  });
  // 2026-12-16 (docs/SPEC-AMENDMENTS.md §64): the person's Advanced settings for the frame's platform, and nothing they
  // leave to the person. Undo proof: drop fillChoicesProfile from getAutofillInfo and the skills are given under Never.
  it("carries the person's Advanced settings, and no skills or descriptions they leave to the person", async () => {
    const profile = goldenProfile();
    // The run's resume's skills and each role's description (a fill's are its resume's: runProfileOf).
    const facts = { skills: ['Go', 'Rust'], roles: profile.experience.map((entry, at) => ({ company: entry.company,
      title: entry.title, startDate: null, description: `Role ${at}` })) };
    const asked: string[] = [];
    const withChoices = (choices: { skills: 'never' | 'empty'; descriptions: 'never' | 'empty' } | null) => {
      const deps = {
        profiles: { get: async () => ({ ok: true, value: { profile } }) },
        factsOf: async () => facts,
        server: {}, letters: {}, search: {}, clientSearch: { step: () => ({}) },
        countryName: (alpha2: string) => (alpha2 === 'US' ? 'United States' : ''),
        runOf: () => null,
        answerRules: async () => ({ fill_data_list: [], profile_data: {} }),
        fillChoicesOf: async (from: EngineFrom) => (asked.push(from.url), choices),
      } as unknown as EngineHandlerDeps;
      return createEngineHandlers(deps);
    };
    type Shown = { skills: string[]; workExperience: Array<{ summary: string }>; fillWhen?: unknown };
    const info = async (choices: Parameters<typeof withChoices>[0]) =>
      await withChoices(choices)('getAutofillInfo', {}, FROM) as Shown;
    const none = await info(null);
    expect(none.fillWhen).toBeUndefined();
    expect(none.skills).toEqual(['Go', 'Rust']);
    expect(none.workExperience.map((role) => role.summary)).toEqual(['Role 0', 'Role 1']);
    const empty = await info({ skills: 'empty', descriptions: 'empty' });
    expect(empty.fillWhen).toEqual({ skills: 'empty', descriptions: 'empty' });
    expect(empty.skills).toEqual(['Go', 'Rust']);
    const never = await info({ skills: 'never', descriptions: 'never' });
    expect(never.fillWhen).toEqual({ skills: 'never', descriptions: 'never' });
    expect(never.skills).toEqual([]);
    expect(never.workExperience.map((role) => role.summary)).toEqual(['', '']);
    const user = await withChoices({ skills: 'never', descriptions: 'never' })('getUserProfile', {}, FROM) as
      { data: { userProfile: { profile: Shown } } };
    expect(user.data.userProfile.profile.skills).toEqual([]);
    expect(asked.every((url) => url === FROM.url)).toBe(true);
  });
});

type Reference = NonNullable<EngineHandlerDeps['reference']>;

/** The handlers with the reference's own handlers stood in for, and the frames' runs as `runs` says (by document). */
function withReference(reference: Reference, runs: Map<string, string> = new Map(),
  answerRules: EngineHandlerDeps['answerRules'] = async () => ({ fill_data_list: [], profile_data: {} })) {
  const deps = {
    reference,
    profiles: { get: async () => ({ ok: true, value: { profile: goldenProfile() } }) },
    server: {}, letters: {}, search: {}, clientSearch: { step: () => ({}) },
    countryName: () => '',
    runOf: (from: EngineFrom) => {
      const runId = runs.get(from.documentId ?? '');
      return runId === undefined ? null : { answer: { runId } } as unknown as EngineRunInfo;
    },
    answerRules,
  } as unknown as EngineHandlerDeps;
  return createEngineHandlers(deps);
}

const PACKET = 'https://acme.icims.com/forms?module=Forms&action=showForm&form=Self_ID&isPacket=1&step=6';
const TOP = 'https://careers-acme.icims.com/jobs/4828/engineer/form?form=Self_ID&step=6&isPacket=1';
const FROM_RUN = { tabId: 3, frameId: 0, documentId: 'doc-1', url: 'https://acme.example.com/apply' } as EngineFrom;

describe("a fill's rules, as the reference's background sent them (S6-05)", () => {
  it("lose their placeholder options, a select whose only option is one asked as having none", async () => {
    const asked: EngineRule[][] = [];
    const answer = withReference(async () => ({ handled: false }), new Map([['doc-1', 'run-1']]),
      async (_run, rules) => {
        asked.push([...rules]);
        return { fill_data_list: [], profile_data: {} };
      });
    await answer('getGptResults', { params: { elements: [
      { type: 'select', label: 'Country', options: ['Select option'] },
      { type: 'select', label: 'Authorized?', options: ['-- Select --', 'Select a option', 'Yes', 'No', 'yesno', ''] },
      { type: 'radio', label: 'Relocate?', options: ['Please choose a option', 'Yes', 'No'] },
      { type: 'education', label: 'Education', options: [{ type: 'select', label: 'Degree',
        options: ['Choose option...', "Bachelor's", 'Select...'] }, 'Please select option'] },
      { type: 'checkbox', label: 'I agree *', options: ['Select'] },
      { type: 'text', label: 'Name' },
    ] } }, FROM_RUN);
    expect(asked).toEqual([[
      { type: 'select', label: 'Country', options: [] },
      { type: 'select', label: 'Authorized?', options: ['Yes', 'No'] },
      { type: 'radio', label: 'Relocate?', options: ['Yes', 'No'] },
      { type: 'education', label: 'Education', options: [{ type: 'select', label: 'Degree', options: ["Bachelor's"] }] },
      // A checkbox left with no option offers its label, as the reference's filter made it do.
      { type: 'checkbox', label: 'I agree *', options: ['I agree'] },
      { type: 'text', label: 'Name' },
    ]]);
  });

  it("are the reference's own list, and every phrase of it is a placeholder to the planner too", async () => {
    const { DEFAULT_AUTOFILL_OPTION_FILTER_CONFIG } = await import(/* @vite-ignore */ ENGINE_CORE_CONSTANTS) as
      { DEFAULT_AUTOFILL_OPTION_FILTER_CONFIG: { excludedValues: string[] } };
    expect([...PLACEHOLDER_OPTIONS]).toEqual(DEFAULT_AUTOFILL_OPTION_FILTER_CONFIG.excludedValues);
    const planner = new Set(placeholders.map((phrase) => phrase[1]));
    for (const phrase of PLACEHOLDER_OPTIONS) expect(planner.has(normalize(phrase, 'answer').key), phrase).toBe(true);
    // A real option stays, whatever its case or edges; a list that is no rule's is left as it is.
    expect(withoutPlaceholderOptions({ type: 'select', options: ['SELECT ONE', '— Choose —', 'Selected',
      'Choose wisely'] })).toEqual({ type: 'select', options: ['Selected', 'Choose wisely'] });
    expect(withoutPlaceholderOptions(['Select'])).toEqual(['Select']);
  });
});

describe("the reference's handlers' sender (S4-05)", () => {
  it("is the tab with its window and its top address, as Chrome's MessageSender was, and the frame's own", async () => {
    const senders: unknown[] = [];
    const answer = withReference(async (_name, _body, sender) => {
      senders.push(sender);
      return { handled: true, data: 'answered' };
    });
    const packet: EngineFrom = { tabId: 3, frameId: 5, documentId: 'doc-packet', url: PACKET, windowId: 11, tabUrl: TOP };
    expect(await answer('icimsAuthContinuation', { action: 'peek' }, packet)).toBe('answered');
    expect(senders.at(-1)).toEqual({ tab: { id: 3, windowId: 11, url: TOP }, frameId: 5, documentId: 'doc-packet',
      url: PACKET });
    // Where Chrome said nothing of the tab: the frame's own address, as before.
    await answer('getCurrentTabUrl', {}, FROM);
    expect(senders.at(-1)).toEqual({ tab: { id: 3, url: FROM.url }, frameId: 0, documentId: 'doc-1', url: FROM.url });
  });

  // 2026-12-10 (the audit's review, D-7): the tab's window and top address are the port's, read once at its connect
  // (bridge.ts accept), so a top page that changes its address in place (history.pushState) leaves the old one here.
  // Each of the reference's handlers that reads them was checked for a stale value: JobScore's tab open, the window's
  // one reader, is reached by no run (Dayforce's, the other, refuses every open: D-1); getCurrentTabUrl is asked only
  // by a frame with no address of its own, which the engine is never put in; Oracle's empty timeline refuses on a
  // stale address, and its page-world script checks the page's own address again; iCIMS's continuations compare it
  // with the same value it was armed with, and resume only the frame's own application. A new reader is to be checked
  // alike.
  it('is read for its window and top address only by the handlers checked for a stale one', () => {
    const root = fileURLToPath(new URL('../../../engine/src/background', import.meta.url));
    const reads = (file: string) => /\btab\??\.url\b|\bwindowId\b/.test(readFileSync(join(root, file), 'utf8')
      // The frame's own address first, the tab's only where Chrome gave none: the tab's is never read there.
      .replace(/\bsender\??\.url \?\? req\.sender\??\.tab\??\.url\b/g, ''));
    const readers = readdirSync(root, { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.ts') && reads(file)).map((file) => file.replace(/\\/g, '/')).sort();
    expect(readers).toEqual(['handlers/getCurrentTabUrl.ts', 'handlers/jobscoreResumeFlow.ts',
      'handlers/recoverOracleEmptyInlineTimeline.ts', 'icims-auth-continuation.ts', 'icims-tab-continuation.ts']);
  });

  it('answers getSiteRules with null, as a backend with no remote rules (S6-06)', async () => {
    const asked: string[] = [];
    const answer = withReference(async (name) => {
      asked.push(name);
      return { handled: false };
    });
    expect(await answer('getSiteRules', {}, FROM)).toBeNull();
    expect(asked).toEqual([]);
  });
});

/** The reference's iCIMS continuation as its handler keeps it (one intent per tab), and what it was asked. */
function continuationStore() {
  const asked: string[] = [];
  let intent: { token: string; context: unknown } | null = null;
  const reference: Reference = async (name, body) => {
    if (name !== 'icimsTabContinuation') return { handled: false };
    const message = body as { action: string; context?: unknown; token?: string };
    asked.push(message.action);
    if (message.action === 'arm') intent = { token: 'token-1', context: message.context };
    if (message.action === 'cancel') intent = null;
    if (message.action === 'arm' || message.action === 'cancel') return { handled: true, data: { success: true } };
    if (intent === null) return { handled: true, data: { success: false, reason: 'no-intent' } };
    if (message.action === 'peek') return { handled: true, data: { success: true, token: intent.token } };
    const context = intent.context;
    intent = null;
    return { handled: true, data: { success: true, context } };
  };
  return { asked, reference, held: () => intent !== null };
}

describe("the reference's iCIMS continuation (S4-06)", () => {
  const step = (documentId: string): EngineFrom => ({ tabId: 3, frameId: 5, documentId, url: PACKET, windowId: 1,
    tabUrl: TOP });

  it('is resumed by the run that armed it: its Continue pressed after its step was filled, the next drawn in place',
    async () => {
      const store = continuationStore();
      const runs = new Map([['doc-step-1', 'run-1']]);
      const answer = withReference(store.reference, runs);
      await answer('getAutofillInfo', {}, step('doc-step-1'));
      // The step's fill ended (the run's entry gone), then the run's Next pressed Continue, and the packet drew its next
      // step in the same document (the reference's bindIcimsContinueAutofill then peeks).
      runs.delete('doc-step-1');
      expect(await answer('icimsTabContinuation', { action: 'arm', context: { fromAgent: false } }, step('doc-step-1')))
        .toEqual({ success: true });
      expect(await answer('icimsTabContinuation', { action: 'peek' }, step('doc-step-1')))
        .toEqual({ success: true, token: 'token-1' });
      expect(await answer('icimsTabContinuation', { action: 'consume', token: 'token-1' }, step('doc-step-1')))
        .toEqual({ success: true, context: { fromAgent: false } });
      expect(store.asked).toEqual(['arm', 'peek', 'consume']);
    });

  it('is never resumed by another run, nor after the worker started again, and is forgotten', async () => {
    const store = continuationStore();
    const runs = new Map([['doc-step-1', 'run-1']]);
    const answer = withReference(store.reference, runs);
    await answer('icimsTabContinuation', { action: 'arm', context: { fromAgent: true } }, step('doc-step-1'));
    expect(store.held()).toBe(true);
    // The next document (a Continue that loaded a page, or the person's reload): its run is its own (each document's run
    // begins anew: run/begin), which the earlier run's continuation is not. Its run's own fill fills the step.
    runs.set('doc-step-2', 'run-2');
    expect(await answer('icimsTabContinuation', { action: 'peek' }, step('doc-step-2')))
      .toEqual({ success: false, reason: 'no-intent' });
    expect(store.asked).toEqual(['arm', 'cancel']);
    expect(store.held()).toBe(false);

    // Armed, then the worker started again (what it remembered is gone; storage.session kept the intent).
    await answer('icimsTabContinuation', { action: 'arm', context: { fromAgent: true } }, step('doc-step-1'));
    const restarted = withReference(store.reference, runs);
    runs.set('doc-step-1', 'run-1');
    expect(await restarted('icimsTabContinuation', { action: 'consume', token: 'token-1' }, step('doc-step-1')))
      .toEqual({ success: false, reason: 'no-intent' });
    expect(store.held()).toBe(false);
  });
});

/** The handlers with a run for the frame and TailorIT's letters stood in for, under the person's cover-letter setting
 *  (`mode`; undefined: the profile names none, null: it cannot be read), and the asks TailorIT was sent. */
function withLetters(mode: 'required' | 'always' | undefined | null) {
  const asked: Array<{ generate: boolean }> = [];
  const deps = {
    profiles: { get: async () => (mode === null ? { ok: false, failure: 'unavailable' }
      : { ok: true, value: { profile: goldenProfile(), ...(mode === undefined ? {} : { coverLetters: mode }) } }) },
    server: { coverLetterText: async () => ({ ok: true, value: { text: 'Dear Acme,' } }) },
    letters: {
      // None of the person's for the job (the check, 404); the ask that may write has TailorIT's AI write one at once.
      server: { coverLetter: async (request: { generate: boolean }) => {
        asked.push(request);
        return request.generate ? { ok: true, value: { letterId: 'cl-1', state: 'ready', aiWritten: true } }
          : { ok: false, failure: 'not-found', status: 404 };
      }, coverLetterState: async () => ({ ok: true, value: { state: 'ready' } }) },
      timers: { after: () => () => undefined }, now: () => 0,
    },
    search: {}, clientSearch: { step: () => ({}) }, countryName: () => '',
    runOf: () => ({ answer: { runId: 'run-1' }, jobId: 42, resumeId: 'resume-1', company: 'Acme', jobTitle: 'Engineer',
      jobText: 'A posting.' }),
    answerRules: async () => ({ fill_data_list: [], profile_data: {} }),
  } as unknown as EngineHandlerDeps;
  return { answer: createEngineHandlers(deps), asked };
}

// 2026-12-11 (the owner: "If Coverletter settings is just Only when the application requires it and coverletter on
// application is optional, should not make the coverletter and don't have to upload it"): the engine's ask says whether
// the form requires one of its cover-letter boxes (engine/src/fill/methods/cover-letter.ts, engine/README.md).
describe("the engine's cover-letter ask (generateAutofillCoverLetter) under the person's cover-letter setting", () => {
  const LETTER = { data: { coverLetterId: 'cl-1', coverLetterName: 'Cover Letter', markdown: 'Dear Acme,' } };

  it('writes none for boxes the form leaves all optional under "Only when the application requires it"', async () => {
    for (const mode of ['required', undefined, null] as const) {
      const { answer, asked } = withLetters(mode);
      for (const body of [{}, { required: false }, { jobId: 42, userPrompt: 'Write it.' }]) {
        expect(await answer('generateAutofillCoverLetter', body, FROM), `${mode}`).toEqual({ data: null });
      }
      expect(asked, `${mode}`).toEqual([]);
    }
  });

  it('asks TailorIT, which may write one, for a box the form requires, and for any box under "Always"', async () => {
    for (const [mode, body] of [['required', { required: true }], [undefined, { required: true }],
      ['always', {}], ['always', { required: true }]] as const) {
      const { answer, asked } = withLetters(mode);
      expect(await answer('generateAutofillCoverLetter', body, FROM), `${mode}`).toEqual(LETTER);
      expect(asked.map((request) => request.generate), `${mode}`).toEqual([false, true]);
    }
  });
});

// 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
// profiles. They will be fetched from resume."): the autofill information's skills and role descriptions are the run's
// resume's alone; and "Apply without resume" serves no resume file.
describe("the engine's autofill information from the run's resume (2026-12-15)", () => {
  type Info = { skills: string[]; workExperience: Array<{ summary: string; job_descriptions: string[] }> };
  const golden = goldenProfile();
  const own = golden.experience[0]!;
  const FACTS = { skills: ['Go', 'Rust'], roles: [{ company: own.company, title: own.title, startDate: null,
    description: 'From the resume.\nAnd its second line.' }] };

  function withFacts(factsOf?: EngineHandlerDeps['factsOf'], run: Partial<EngineRunInfo> | null = null) {
    const files: string[] = [];
    const deps = {
      profiles: { get: async () => ({ ok: true, value: { profile: golden } }) },
      server: { resumeFile: async (id: string) => {
        files.push(id);
        return { ok: true, value: { bytes: new Uint8Array([37, 80, 68, 70]), kind: 'pdf' } };
      } },
      letters: {}, search: {}, clientSearch: { step: () => ({}) },
      countryName: () => '',
      runOf: () => (run === null ? null : { answer: { runId: 'run-1' }, ...run } as unknown as EngineRunInfo),
      answerRules: async () => ({ fill_data_list: [], profile_data: {} }),
      ...(factsOf === undefined ? {} : { factsOf }),
    } as unknown as EngineHandlerDeps;
    return { answer: createEngineHandlers(deps), files };
  }

  it("takes the skills and each role's description from the resume the frame's run chose", async () => {
    const asked: EngineFrom[] = [];
    const { answer } = withFacts(async (from) => {
      asked.push(from);
      return FACTS;
    });
    const info = await answer('getAutofillInfo', {}, FROM) as Info;
    expect(asked).toEqual([FROM]);
    expect(info.skills).toEqual(['Go', 'Rust']);
    expect(info.workExperience[0]!.summary).toBe('From the resume.\nAnd its second line.');
    expect(info.workExperience[0]!.job_descriptions).toEqual(['From the resume.', 'And its second line.']);
    // A role the resume lacks has none.
    expect(info.workExperience.slice(1).map((role) => role.summary)).toEqual(golden.experience.slice(1).map(() => ''));
    const profile = await answer('getUserProfile', {}, FROM) as { data: { userProfile: { profile: Info } } };
    expect(profile.data.userProfile.profile.skills).toEqual(['Go', 'Rust']);
  });

  it("gives no skills and no descriptions where none were read, never the profile's own", async () => {
    expect(golden.skills.length).toBeGreaterThan(0);
    for (const factsOf of [undefined, async () => null, async () => {
      throw new Error('offline');
    }]) {
      const info = await withFacts(factsOf).answer('getAutofillInfo', {}, FROM) as Info;
      expect(info.skills).toEqual([]);
      expect(info.workExperience.map((role) => role.summary)).toEqual(golden.experience.map(() => ''));
      for (const entry of golden.experience) {
        if (entry.description !== undefined) expect(JSON.stringify(info)).not.toContain(entry.description);
      }
    }
  });

  it('serves no resume file where the person applies without one, and the run\'s file otherwise', async () => {
    const without = withFacts(undefined, { resumeId: 'r-1', withoutResume: true });
    expect(await without.answer('getResumeBlob', { resumeId: 'r-1' }, FROM)).toEqual({ base64URL: '', extension: '' });
    expect(await without.answer('getResumeBlob', {}, FROM)).toEqual({ base64URL: '', extension: '' });
    expect(await without.answer('getBaseResumeBlob', {}, FROM)).toEqual({ base64URL: '' });
    expect(await without.answer('getTailorResumeBlob', {}, FROM)).toEqual({ base64URL: '' });
    expect(without.files).toEqual([]);
    const attached = withFacts(undefined, { resumeId: 'r-1' });
    expect(await attached.answer('getResumeBlob', {}, FROM)).toMatchObject({ extension: 'pdf' });
    expect(await attached.answer('getTailorResumeBlob', {}, FROM)).toMatchObject({ base64URL: expect.stringMatching(/^data:/) });
    expect(attached.files).toEqual(['r-1', 'r-1']);
  });
});
