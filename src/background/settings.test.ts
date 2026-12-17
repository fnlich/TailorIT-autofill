import { describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { DEFAULT_SETTINGS, type Settings } from '../core/types/settings';
import type { StorageArea } from '../platform/types';
import { contentHoldsOf, contentSettingsOf, createSettingsStore, holdReasonsOf } from './settings';
import { HOLD_REASONS } from '../messaging/page-schemas';
import { SIGN_IN_HOLD_REASONS } from '../shared/settings';
import {
  contentSender, pageSender, saveSignup, sentToFrames, startTestWorker, tokenRecord, typeOfSent,
} from './worker.testkit';

const OPTIONS = pageSender('options.html');
const CHOSEN = { ...DEFAULT_SETTINGS, panel: 'side' as const, view: 'minimized' as const,
  modes: { ...DEFAULT_SETTINGS.modes, next: 'auto' as const, consents: 'required' as const },
  preapprovedConsent: ['privacy' as const], llm: { ...DEFAULT_SETTINGS.llm, tiebreak: false, classify: true, drafts: true },
  offerToSaveAnswers: false };
/** CHOSEN as a frame receives it: its content settings. */
const CHOSEN_CONTENT = { panel: 'side', view: 'minimized', modes: { next: CHOSEN.modes.next, afterPageTurn: CHOSEN.modes.afterPageTurn,
  submit: CHOSEN.modes.submit, agentSkip: CHOSEN.modes.agentSkip, signIn: CHOSEN.modes.signIn,
  noMatch: CHOSEN.modes.noMatch, notifications: CHOSEN.modes.notifications,
  // jr7 AUTO-7 (ENGINE-7 E2's edit 1: UP7-04, EFA-6): the Consents mode, for the account terms and upload prompts.
  consents: CHOSEN.modes.consents }, llm: CHOSEN.llm,
  offerToSaveAnswers: false,
  // jr6: no job-site password saved in this browser.
  typeSignIn: false,
  preapprovedConsent: CHOSEN.preapprovedConsent, // jr7 AUTO-7 (ENGINE-7 E2's edit 1)
  workdayApply: CHOSEN.advanced.workdayApply }; // 2026-12-16 (§64)
/** v5 p1-shell: CHOSEN as versions 1 to 7 stored it, Chrome's side panel; and where every version 8 migration puts
 *  the panel, the page (the owner, 2026-11-08: the Jobright-like sidebar for everyone). */
const OLD_PANEL = { panel: 'side' as const };
/** v5: every earlier install's panel on the page, and (the review's F9) its Default view Expanded. */
const ON_PAGE = { panel: 'page' as const, view: 'expanded' as const };
// v1.5 X: CHOSEN as versions 1 to 9 stored it, with no UI choices (each older version's test is pinned to its era);
// v1.5 QX: nor the queue settings (version 11); and (2026-12-06) with the anonymous counters' opt-in every version
// before 12 held, on; 2026-12-09: no version before 13 held the salary choice.
const OPTED_IN = { telemetry: { optIn: true } };
/** 2026-12-09: CHOSEN as version 12 stored it, before the salary choice (and 2026-12-16's Advanced settings). */
const { salary: _salary, advanced: _advancedV12, ...CHOSEN_V12_FIELDS } = CHOSEN;
/** 2026-12-16: CHOSEN as version 13 stored it, before the Advanced settings. */
const { advanced: _advanced, ...CHOSEN_V13_FIELDS } = CHOSEN;
/** 2026-12-16 (§65): CHOSEN as version 14 stored it, before who decides an expected salary. */
const { salary: _salaryV14, ...CHOSEN_V14_FIELDS } = CHOSEN;
const { ui: _ui, queue: _queue, ...CHOSEN_V9_FIELDS } = CHOSEN_V12_FIELDS;
const CHOSEN_V9 = { ...CHOSEN_V9_FIELDS, ...OPTED_IN };
/** v1.5 QX: CHOSEN as version 10 stored it, before the queue settings. */
const { queue: _queueV10, ...CHOSEN_V10_FIELDS } = CHOSEN_V12_FIELDS;
const CHOSEN_V10 = { ...CHOSEN_V10_FIELDS, ...OPTED_IN };
/** v1.3 B: CHOSEN's modes as versions 7 and 8 stored them, before "Keep my submitted answers in TailorIT". */
const { keepAnswers: _keepAnswers, ...CHOSEN_MODES_V8 } = CHOSEN.modes;
/** CHOSEN's modes as version 6 stored them, before "When a list has no match" and the notifications' time. */
const { noMatch: _noMatch, notifications: _notifications, ...CHOSEN_MODES_V6 } = CHOSEN_MODES_V8;

/** Version 1's settings as an install stored them before the owner's amendments, on its defaults. */
const V1_DEFAULTS = { version: 1, panel: 'side', autoAdvance: false, preapprovedConsent: [],
  llm: { tiebreak: true, classify: true, drafts: false }, telemetry: { optIn: false }, offerToSaveAnswers: true,
  interpretations: { postingCountryForLegal: false, twoOrMoreRaces: false } };

describe('settings', () => {
  it('answers the defaults until something is saved', async () => {
    const worker = await startTestWorker();
    expect(await worker.deliver({ v: 1, type: 'settings/get' }, OPTIONS)).toEqual({ ok: true, data: { settings: DEFAULT_SETTINGS } });
  });

  it('saves to storage.local and answers what it stored', async () => {
    const worker = await startTestWorker();
    expect(await worker.deliver({ v: 1, type: 'settings/save', settings: CHOSEN }, OPTIONS)).toEqual({ ok: true, data: { settings: CHOSEN } });
    expect(await fakeBrowser.storage.local.get('settings:v1')).toEqual({ 'settings:v1': CHOSEN });
    expect(await worker.deliver({ v: 1, type: 'settings/get' }, OPTIONS)).toEqual({ ok: true, data: { settings: CHOSEN } });
  });

  it('reads a version 4 value stored before "Record applications I submit myself" as on, keeping every choice (the v3 Phase 4 review)', async () => {
    const { recordOwn: _added, ...before } = CHOSEN.modes;
    const worker = await startTestWorker({ before: async () => {
      await fakeBrowser.storage.local.set({ 'settings:v1': { ...CHOSEN, modes: before } });
    } });
    expect(await worker.deliver({ v: 1, type: 'settings/get' }, OPTIONS)).toEqual({ ok: true,
      data: { settings: { ...CHOSEN, modes: { ...CHOSEN.modes, recordOwn: 'on' } } } });
    const off = { ...CHOSEN, modes: { ...CHOSEN.modes, recordOwn: 'off' as const } };
    expect(await worker.deliver({ v: 1, type: 'settings/save', settings: off }, OPTIONS)).toEqual({ ok: true,
      data: { settings: off } });
  });

  it('keeps Sign-in Auto as chosen (v3 Phase 5) once a job-site password is saved (jr6), and a frame gets it only while it may act', async () => {
    const chosen = { ...CHOSEN, modes: { ...CHOSEN.modes, signIn: 'auto' as const, submit: 'auto' as const } };
    // jr6: no credentials:read needed any more: the password is this browser's own.
    const scopes = tokenRecord().scopes.filter((scope) => scope !== 'credentials:read');
    const allowed = await startTestWorker({ token: tokenRecord({ scopes }) });
    // Auto without a password saved is refused (jr6, Sign-in mode's guard), and nothing is stored.
    expect(await allowed.deliver({ v: 1, type: 'settings/save', settings: chosen }, OPTIONS))
      .toEqual({ ok: false, error: 'unavailable' });
    expect(await allowed.deliver({ v: 1, type: 'settings/get' }, OPTIONS)).toEqual({ ok: true,
      data: { settings: DEFAULT_SETTINGS } });
    await saveSignup(allowed);
    expect(await allowed.deliver({ v: 1, type: 'settings/save', settings: chosen }, OPTIONS)).toEqual({ ok: true,
      data: { settings: chosen } });
    expect(await allowed.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: true }, contentSender()))
      .toMatchObject({ ok: true, data: { settings: { modes: { signIn: 'auto', submit: 'auto' }, typeSignIn: true } } });
    // The disclosure not acknowledged as it reads now: Sign-in and Submit both Manual, as they act; nothing typed.
    const older = await startTestWorker({ token: tokenRecord(), disclosure: 2 });
    await saveSignup(older);
    expect(await older.deliver({ v: 1, type: 'settings/save', settings: chosen }, OPTIONS)).toMatchObject({ ok: true });
    expect(await older.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: true }, contentSender()))
      .toMatchObject({ ok: true, data: { settings: { modes: { signIn: 'manual', submit: 'manual' }, typeSignIn: false } } });
  });

  it('jr6: settings that held Sign-in Auto before (the password then TailorIT\'s) go back to Manual at start-up', async () => {
    const chosen = { ...CHOSEN, modes: { ...CHOSEN.modes, signIn: 'auto' as const } };
    const worker = await startTestWorker({ token: tokenRecord(),
      before: async () => fakeBrowser.storage.local.set({ 'settings:v1': chosen }) });
    const manual = { ...chosen, modes: { ...chosen.modes, signIn: 'manual' } };
    expect(await worker.deliver({ v: 1, type: 'settings/get' }, OPTIONS)).toEqual({ ok: true, data: { settings: manual } });
    expect(await fakeBrowser.storage.local.get('settings:v1')).toEqual({ 'settings:v1': manual });
  });

  it('gives the agent’s tab Next and Submit on Auto, the person’s posting rule kept (v3 Phase 5 review; v4: no card)', () => {
    const ask = { ...DEFAULT_SETTINGS, llm: { ...DEFAULT_SETTINGS.llm, whenForbidden: 'use-ai' as const } };
    expect(contentSettingsOf(ask, { agent: true })).toMatchObject({ modes: { next: 'auto', afterPageTurn: 'auto',
      submit: 'auto' }, llm: { whenForbidden: 'use-ai' } });
    expect(contentSettingsOf(ask).llm.whenForbidden).toBe('use-ai');
    expect(contentSettingsOf(ask, { agent: false, holdSubmit: true }).modes.submit).toBe('manual');
    // v5 p1-shell (the review's F5): the sidebar never opens by itself in the agent's window.
    expect(contentSettingsOf({ ...ask, view: 'expanded' }, { agent: true }).view).toBe('minimized');
    expect(contentSettingsOf({ ...ask, view: 'expanded' }).view).toBe('expanded');
    // Any other choice is the person's in the agent's window too.
    for (const whenForbidden of ['use-ai', 'profile-only'] as const) {
      expect(contentSettingsOf({ ...ask, llm: { ...ask.llm, whenForbidden } }, { agent: true }).llm.whenForbidden)
        .toBe(whenForbidden);
    }
  });

  it('refuses settings that do not parse, and keeps what was stored', async () => {
    const worker = await startTestWorker();
    await worker.deliver({ v: 1, type: 'settings/save', settings: CHOSEN }, OPTIONS);
    for (const settings of [
      { ...CHOSEN, panel: 'floating' },
      { ...CHOSEN, preapprovedConsent: ['i-did-not-use-ai'] },
      { ...CHOSEN, extra: true },
      { ...CHOSEN, version: 1 },
      { ...CHOSEN, version: 3 },
      { ...CHOSEN, autoAdvance: true },
      { ...CHOSEN, view: 'folded' },
      { ...CHOSEN, modes: { ...CHOSEN.modes, consents: 'some' } },
      { ...CHOSEN, modes: { ...CHOSEN.modes, agentSkip: undefined } },
      { ...CHOSEN, llm: { ...CHOSEN.llm, answerAll: true } },
      { ...CHOSEN, llm: { ...CHOSEN.llm, whenForbidden: 'sometimes' } },
      { ...CHOSEN, llm: { tiebreak: true, classify: true, drafts: true } },
    ]) {
      expect(await worker.deliver({ v: 1, type: 'settings/save', settings }, OPTIONS)).toEqual({ ok: false, error: 'bad_message' });
    }
    expect(await fakeBrowser.storage.local.get('settings:v1')).toEqual({ 'settings:v1': CHOSEN });
  });

  it('reads stored settings that no longer parse as the defaults', async () => {
    const worker = await startTestWorker({
      before: async () => fakeBrowser.storage.local.set({ 'settings:v1': { version: 1, panel: 'sideways' } }),
    });
    expect(await worker.deliver({ v: 1, type: 'settings/get' }, OPTIONS)).toEqual({ ok: true, data: { settings: DEFAULT_SETTINGS } });
  });

  it('migrates version 1 settings still on its defaults to version 4’s, and stores them (the owner’s amendments)', async () => {
    const worker = await startTestWorker({
      before: async () => fakeBrowser.storage.local.set({ 'settings:v1': V1_DEFAULTS }),
    });
    // v5 p1-shell: its place, Chrome's side panel, moves to the page (the owner's word), as every migrated install's.
    const expected = { ...DEFAULT_SETTINGS, panel: 'page' };
    expect(await worker.deliver({ v: 1, type: 'settings/get' }, OPTIONS)).toEqual({ ok: true, data: { settings: expected } });
    expect(await fakeBrowser.storage.local.get('settings:v1')).toEqual({ 'settings:v1': expected });
  });

  it('keeps every version 1 choice the person changed when it migrates', async () => {
    const chosen = { ...V1_DEFAULTS, panel: 'in-page', autoAdvance: true, preapprovedConsent: ['privacy', 'marketing'],
      llm: { tiebreak: false, classify: false, drafts: true }, telemetry: { optIn: true }, offerToSaveAnswers: false,
      interpretations: { postingCountryForLegal: true, twoOrMoreRaces: false } };
    const worker = await startTestWorker({ before: async () => fakeBrowser.storage.local.set({ 'settings:v1': chosen }) });
    expect(await worker.deliver({ v: 1, type: 'settings/get' }, OPTIONS)).toEqual({ ok: true, data: { settings: {
      // v5 p1-shell: version 7's 'in-page' (the small card) is the sidebar on the page (version 8).
      version: 15, panel: 'page', view: 'expanded',
      // Auto-advance became the Next mode; version 3's `all` answers took their default (All), and act only while
      // answers are on; the other modes take theirs.
      modes: { ...DEFAULT_SETTINGS.modes, next: 'auto' },
      preapprovedConsent: ['privacy', 'marketing'],
      // The AI turned off (tiebreak and classification): answers stay off, drafts as the person set them (MINOR 4).
      llm: { tiebreak: false, classify: false, drafts: true, answers: false, whenForbidden: 'profile-only' },
      // 2026-12-06 (version 12): the anonymous counters' opt-in gone.
      offerToSaveAnswers: false,
      // Interpretation 2 was on version 1's default (off), so it takes version 2's.
      interpretations: { postingCountryForLegal: true, twoOrMoreRaces: true, eeoDeclineByDefault: true },
      // v1.5 X: version 10's UI choices at their defaults.
      ui: { skipUploadEditConfirm: false },
      // v1.5 QX: version 11's queue settings at their defaults.
      queue: { durationSec: 8, accelerationSec: 0.5, autofillOnOpen: 'auto', maxOpenTabs: 5 },
      // 2026-12-09: version 13's salary choice, off; 2026-12-16 (version 15): TailorIT's AI decides it.
      salary: { withinPostedRange: false, decidedBy: 'ai' },
      // 2026-12-16: version 14's Advanced settings at their defaults.
      advanced: DEFAULT_SETTINGS.advanced,
    } } });
  });

  it('migrates version 2 settings to version 9’s, every choice kept, the `all` answers on (the owner’s decision of 2026-11-01) and "Ask me each time" Profile only (v4)', async () => {
    const { modes: _modes, view: _view, version: _version, ...rest } = CHOSEN_V9;
    const v2 = { ...rest, ...OLD_PANEL, version: 2, autoAdvance: true, llm: { ...CHOSEN.llm, answers: false, confirmDrafts: true,
      whenForbidden: 'ask' } };
    const worker = await startTestWorker({ before: async () => fakeBrowser.storage.local.set({ 'settings:v1': v2 }) });
    const expected = { ...CHOSEN, ...ON_PAGE, view: 'expanded', modes: { ...DEFAULT_SETTINGS.modes, next: 'auto', ai: 'all' },
      llm: { ...CHOSEN.llm, answers: false, whenForbidden: 'profile-only' } };
    expect(await worker.deliver({ v: 1, type: 'settings/get' }, OPTIONS)).toEqual({ ok: true,
      data: { settings: expected } });
    expect(await fakeBrowser.storage.local.get('settings:v1')).toEqual({ 'settings:v1': expected });
  });

  it('migrates version 3 settings to version 9’s: auto-advance is the Next mode, the `all` answers the AI answers mode (v3 Phase 3)', async () => {
    const { modes: _modes, view: _view, ...rest } = CHOSEN_V9;
    for (const [autoAdvance, answerAll] of [[true, false], [false, true]] as const) {
      const v3 = { ...rest, ...OLD_PANEL, version: 3, autoAdvance, llm: { ...CHOSEN.llm, confirmDrafts: false, answerAll } };
      const worker = await startTestWorker({ before: async () => fakeBrowser.storage.local.set({ 'settings:v1': v3 }) });
      // Every other choice kept; the consents take the owner's default (All); the view its default (Expanded).
      const expected = { ...CHOSEN, ...ON_PAGE, view: 'expanded', modes: { ...DEFAULT_SETTINGS.modes,
        next: autoAdvance ? 'auto' : 'manual', ai: answerAll ? 'all' : 'profile' } };
      expect(await worker.deliver({ v: 1, type: 'settings/get' }, OPTIONS)).toEqual({ ok: true,
        data: { settings: expected } });
      expect(await fakeBrowser.storage.local.get('settings:v1')).toEqual({ 'settings:v1': expected });
    }
    expect(DEFAULT_SETTINGS.modes).toEqual({ signIn: 'manual', next: 'manual', afterPageTurn: 'auto', submit: 'manual',
      recordOwn: 'on', consents: 'all', ai: 'all', resumeOnPage: 'keep',
      agentSkip: { requiredEmpty: true, noAi: true, legalGuess: false }, noMatch: 'other', notifications: 'until-closed',
      keepAnswers: 'on' });
    expect(DEFAULT_SETTINGS.view).toBe('expanded');
  });

  it('migrates version 4 settings to version 9’s, every choice kept and "Résumé already on the page" Keep it, and stores them (the behaviour review of 2026-11-06)', async () => {
    const { resumeOnPage: _added, ...v4modes } = CHOSEN_MODES_V6;
    const v4 = { ...CHOSEN_V9, ...OLD_PANEL, version: 4, modes: { ...v4modes, recordOwn: 'off', submit: 'auto' },
      llm: { ...CHOSEN.llm, confirmDrafts: false } };
    const worker = await startTestWorker({ before: async () => fakeBrowser.storage.local.set({ 'settings:v1': v4 }) });
    const expected = { ...CHOSEN, ...ON_PAGE, modes: { ...CHOSEN.modes, recordOwn: 'off', submit: 'auto', resumeOnPage: 'keep' } };
    expect(await worker.deliver({ v: 1, type: 'settings/get' }, OPTIONS)).toEqual({ ok: true,
      data: { settings: expected } });
    expect(await fakeBrowser.storage.local.get('settings:v1')).toEqual({ 'settings:v1': expected });
    // A version 4 value from before "Record applications I submit myself" reads it as on, too.
    const { recordOwn: _older, ...older } = v4modes;
    const oldest = await startTestWorker({ before: async () => fakeBrowser.storage.local.set({ 'settings:v1':
      { ...v4, modes: older } }) });
    expect(await oldest.deliver({ v: 1, type: 'settings/get' }, OPTIONS)).toMatchObject({ ok: true,
      data: { settings: { version: 15, modes: { recordOwn: 'on', resumeOnPage: 'keep', keepAnswers: 'on' } } } });
  });

  it('migrates version 5 settings to version 9’s (v4, D6): "Ask me each time" Profile only, the draft confirmation gone, and stores them', async () => {
    const v5 = { ...CHOSEN_V9, ...OLD_PANEL, version: 5, modes: CHOSEN_MODES_V6,
      llm: { ...CHOSEN.llm, confirmDrafts: true, whenForbidden: 'ask' } };
    const worker = await startTestWorker({ before: async () => fakeBrowser.storage.local.set({ 'settings:v1': v5 }) });
    const expected = { ...CHOSEN, ...ON_PAGE, llm: { ...CHOSEN.llm, whenForbidden: 'profile-only' } };
    expect(await worker.deliver({ v: 1, type: 'settings/get' }, OPTIONS)).toEqual({ ok: true,
      data: { settings: expected } });
    expect(await fakeBrowser.storage.local.get('settings:v1')).toEqual({ 'settings:v1': expected });
    // A save that still names them is refused: they are gone.
    expect(await worker.deliver({ v: 1, type: 'settings/save', settings: { ...CHOSEN,
      llm: { ...CHOSEN.llm, whenForbidden: 'ask' } } }, OPTIONS)).toEqual({ ok: false, error: 'bad_message' });
    expect(await worker.deliver({ v: 1, type: 'settings/save', settings: { ...CHOSEN,
      llm: { ...CHOSEN.llm, confirmDrafts: false } } }, OPTIONS)).toEqual({ ok: false, error: 'bad_message' });
  });

  // s2 profile (snapshot round 2): "When a list has no match" and how long the page's notifications stay.
  it('migrates version 6 settings to version 9’s, every choice kept, Other and Until closed, and stores them', async () => {
    const v6 = { ...CHOSEN_V9, ...OLD_PANEL, version: 6, modes: CHOSEN_MODES_V6 };
    const worker = await startTestWorker({ before: async () => fakeBrowser.storage.local.set({ 'settings:v1': v6 }) });
    const expected = { ...CHOSEN, ...ON_PAGE, modes: { ...CHOSEN.modes, noMatch: 'other', notifications: 'until-closed' } };
    expect(await worker.deliver({ v: 1, type: 'settings/get' }, OPTIONS)).toEqual({ ok: true,
      data: { settings: expected } });
    expect(await fakeBrowser.storage.local.get('settings:v1')).toEqual({ 'settings:v1': expected });
  });

  // v5 p1-shell (settings version 8): "Where the panel shows".
  it('migrates version 7 settings to version 9’s: the panel on the page and Default view Expanded for every install (the review, F9), every other choice kept, and stores them', async () => {
    for (const [stored, read] of [['in-page', 'page'], ['side', 'page']] as const) {
      const v7 = { ...CHOSEN_V9, version: 7, panel: stored, modes: CHOSEN_MODES_V8 };
      const worker = await startTestWorker({ before: async () => fakeBrowser.storage.local.set({ 'settings:v1': v7 }) });
      const expected = { ...CHOSEN, panel: read, view: 'expanded' };
      expect(await worker.deliver({ v: 1, type: 'settings/get' }, OPTIONS)).toEqual({ ok: true,
        data: { settings: expected } });
      expect(await fakeBrowser.storage.local.get('settings:v1')).toEqual({ 'settings:v1': expected });
    }
    // Versions 8 and 9 hold no 'in-page', and their default is the page.
    const worker = await startTestWorker();
    expect(await worker.deliver({ v: 1, type: 'settings/save', settings: { ...CHOSEN, panel: 'in-page' } }, OPTIONS))
      .toEqual({ ok: false, error: 'bad_message' });
    expect(DEFAULT_SETTINGS.panel).toBe('page');
    expect(contentSettingsOf({ ...CHOSEN, panel: 'page', view: 'expanded' })).toMatchObject({ panel: 'page',
      view: 'expanded' });
  });

  // v1.3 B (settings version 9): "Keep my submitted answers in TailorIT".
  it('migrates version 8 settings to version 9’s: every choice kept, Keep my submitted answers On, and stores them; saves Off; refuses a choice it does not know', async () => {
    const v8 = { ...CHOSEN_V9, version: 8, modes: CHOSEN_MODES_V8 };
    const worker = await startTestWorker({ before: async () => fakeBrowser.storage.local.set({ 'settings:v1': v8 }) });
    const expected = { ...CHOSEN, modes: { ...CHOSEN.modes, keepAnswers: 'on' } };
    expect(await worker.deliver({ v: 1, type: 'settings/get' }, OPTIONS)).toEqual({ ok: true,
      data: { settings: expected } });
    expect(await fakeBrowser.storage.local.get('settings:v1')).toEqual({ 'settings:v1': expected });
    const off = { ...CHOSEN, modes: { ...CHOSEN.modes, keepAnswers: 'off' as const } };
    expect(await worker.deliver({ v: 1, type: 'settings/save', settings: off }, OPTIONS)).toEqual({ ok: true,
      data: { settings: off } });
    expect(await worker.deliver({ v: 1, type: 'settings/save', settings: { ...CHOSEN,
      modes: { ...CHOSEN.modes, keepAnswers: 'sometimes' } } }, OPTIONS)).toEqual({ ok: false, error: 'bad_message' });
    // A version 9 save that leaves it out is refused: it is no version 8 value.
    expect(await worker.deliver({ v: 1, type: 'settings/save', settings: { ...CHOSEN, modes: CHOSEN_MODES_V8 } },
      OPTIONS)).toEqual({ ok: false, error: 'bad_message' });
  });

  // v1.5 X (settings version 10): the upload edit confirm's "Don't show this again".
  it('migrates version 9 settings to version 10’s: every choice kept, the upload edit confirm shown, and stores them; saves it off; refuses a version 10 value without the UI choices', async () => {
    const v9 = { ...CHOSEN_V9, version: 9, modes: { ...CHOSEN.modes, keepAnswers: 'off' } };
    const worker = await startTestWorker({ before: async () => fakeBrowser.storage.local.set({ 'settings:v1': v9 }) });
    const expected = { ...CHOSEN, modes: { ...CHOSEN.modes, keepAnswers: 'off' }, ui: { skipUploadEditConfirm: false } };
    expect(await worker.deliver({ v: 1, type: 'settings/get' }, OPTIONS)).toEqual({ ok: true,
      data: { settings: expected } });
    expect(await fakeBrowser.storage.local.get('settings:v1')).toEqual({ 'settings:v1': expected });
    const skip = { ...CHOSEN, ui: { skipUploadEditConfirm: true } };
    expect(await worker.deliver({ v: 1, type: 'settings/save', settings: skip }, OPTIONS)).toEqual({ ok: true,
      data: { settings: skip } });
    for (const settings of [CHOSEN_V9, { ...CHOSEN, ui: {} }, { ...CHOSEN, ui: { skipUploadEditConfirm: 'yes' } },
      { ...CHOSEN, ui: { skipUploadEditConfirm: true, more: true } }]) {
      expect(await worker.deliver({ v: 1, type: 'settings/save', settings }, OPTIONS))
        .toEqual({ ok: false, error: 'bad_message' });
    }
    // The content settings never carry it: the page's script has no use for it.
    expect('ui' in contentSettingsOf(skip)).toBe(false);
  });

  // v1.5 QX
  it('migrates version 10 settings to version 11’s: every choice kept, the queue at its defaults, and stores them; saves a queue within its bounds; refuses one outside them', async () => {
    const v10 = { ...CHOSEN_V10, version: 10, ui: { skipUploadEditConfirm: true } };
    const worker = await startTestWorker({ before: async () => fakeBrowser.storage.local.set({ 'settings:v1': v10 }) });
    const expected = { ...CHOSEN, ui: { skipUploadEditConfirm: true },
      queue: { durationSec: 8, accelerationSec: 0.5, autofillOnOpen: 'auto', maxOpenTabs: 5 } };
    expect(await worker.deliver({ v: 1, type: 'settings/get' }, OPTIONS)).toEqual({ ok: true, data: { settings: expected } });
    expect(await fakeBrowser.storage.local.get('settings:v1')).toEqual({ 'settings:v1': expected });
    for (const queue of [{ durationSec: 1, accelerationSec: 0, autofillOnOpen: 'manual', maxOpenTabs: 1 },
      { durationSec: 600, accelerationSec: 60, autofillOnOpen: 'auto', maxOpenTabs: 10 },
      { durationSec: 12.5, accelerationSec: 1.5, autofillOnOpen: 'auto', maxOpenTabs: 3 }] as const) {
      const chosen = { ...CHOSEN, queue };
      expect(await worker.deliver({ v: 1, type: 'settings/save', settings: chosen }, OPTIONS)).toEqual({ ok: true,
        data: { settings: chosen } });
    }
    const good = CHOSEN.queue;
    for (const queue of [{ ...good, durationSec: 0.5 }, { ...good, durationSec: 601 }, { ...good, accelerationSec: -1 },
      { ...good, accelerationSec: 61 }, { ...good, accelerationSec: 0.25 }, { ...good, maxOpenTabs: 0 },
      { ...good, maxOpenTabs: 11 }, { ...good, maxOpenTabs: 2.5 }, { ...good, autofillOnOpen: 'later' },
      { ...good, extra: 1 }, {}]) {
      expect(await worker.deliver({ v: 1, type: 'settings/save', settings: { ...CHOSEN, queue } }, OPTIONS))
        .toEqual({ ok: false, error: 'bad_message' });
    }
    // A version 10 value saved as it is: refused (the queue is version 11's).
    expect(await worker.deliver({ v: 1, type: 'settings/save', settings: { ...CHOSEN_V10_FIELDS, salary: CHOSEN.salary,
      advanced: CHOSEN.advanced, version: 15 } }, OPTIONS)).toEqual({ ok: false, error: 'bad_message' });
    // The content settings never carry it: the worker opens the tabs and starts their fills.
    expect('queue' in contentSettingsOf(CHOSEN)).toBe(false);
  });
  // end v1.5 QX

  it('migrates version 11 settings to version 12’s (2026-12-06): every choice kept but the anonymous counters’ opt-in, the counts kept removed, and stores them; refuses a save that names the opt-in', async () => {
    const v11 = { ...CHOSEN_V12_FIELDS, version: 11, ...OPTED_IN };
    const counts = [{ platform: 'lever', fieldKind: 'email', matcherStage: 'exact', outcome: 'success',
      tripwireTriggered: false, count: 3 }];
    const worker = await startTestWorker({ before: async () => fakeBrowser.storage.local.set({ 'settings:v1': v11,
      'telemetry:v1': counts }) });
    expect(await worker.deliver({ v: 1, type: 'settings/get' }, OPTIONS)).toEqual({ ok: true, data: { settings: CHOSEN } });
    expect(await fakeBrowser.storage.local.get('settings:v1')).toEqual({ 'settings:v1': CHOSEN });
    expect(await fakeBrowser.storage.local.get('telemetry:v1')).toEqual({});
    // Off, as most installs had it: the same settings.
    const off = await startTestWorker({ before: async () => fakeBrowser.storage.local.set({ 'settings:v1':
      { ...v11, telemetry: { optIn: false } } }) });
    expect(await off.deliver({ v: 1, type: 'settings/get' }, OPTIONS)).toEqual({ ok: true, data: { settings: CHOSEN } });
    // A save that still names the opt-in is refused: it is gone.
    expect(await worker.deliver({ v: 1, type: 'settings/save', settings: { ...CHOSEN, ...OPTED_IN } }, OPTIONS))
      .toEqual({ ok: false, error: 'bad_message' });
  });

  // 2026-12-09 (the owner's D1: "The setting 'Keep within the job's posted salary range' lives in the extension's
  // Settings, off by default").
  it('migrates version 12 settings to version 13’s: every choice kept, the salary choice off, and stores them; saves it on; refuses a version 13 value without it or with a choice it does not know', async () => {
    const v12 = { ...CHOSEN_V12_FIELDS, version: 12, modes: { ...CHOSEN.modes, submit: 'auto' } };
    const worker = await startTestWorker({ before: async () => fakeBrowser.storage.local.set({ 'settings:v1': v12 }) });
    // Read as version 15 (§65): TailorIT's AI decides an expected salary, as before.
    const expected = { ...CHOSEN, modes: { ...CHOSEN.modes, submit: 'auto' }, salary: { withinPostedRange: false,
      decidedBy: 'ai' } };
    expect(await worker.deliver({ v: 1, type: 'settings/get' }, OPTIONS)).toEqual({ ok: true, data: { settings: expected } });
    expect(await fakeBrowser.storage.local.get('settings:v1')).toEqual({ 'settings:v1': expected });
    const within = { ...CHOSEN, salary: { withinPostedRange: true, decidedBy: 'ai' } };
    expect(await worker.deliver({ v: 1, type: 'settings/save', settings: within }, OPTIONS)).toEqual({ ok: true,
      data: { settings: within } });
    expect(await worker.deliver({ v: 1, type: 'settings/get' }, OPTIONS)).toEqual({ ok: true, data: { settings: within } });
    for (const settings of [{ ...CHOSEN_V12_FIELDS, version: 15 }, { ...CHOSEN, salary: {} },
      { ...CHOSEN, salary: { withinPostedRange: 'yes' } }, { ...CHOSEN, salary: { withinPostedRange: true, more: 1 } },
      { ...v12 }]) {
      expect(await worker.deliver({ v: 1, type: 'settings/save', settings }, OPTIONS))
        .toEqual({ ok: false, error: 'bad_message' });
    }
    // The content settings never carry it: the worker plans the salary answer.
    expect('salary' in contentSettingsOf(within)).toBe(false);
    // A save from the sidebar may turn it on or off: it lets the extension act no more on its own.
    expect(DEFAULT_SETTINGS.salary.withinPostedRange).toBe(false);
  });

  // 2026-12-16 (docs/SPEC-AMENDMENTS.md §64, the owner's Advanced settings).
  it('migrates version 13 settings to version 14’s: every choice kept, the Advanced settings at their defaults, and stores them; saves them; refuses a version 14 value without them or with a choice it does not know; tells frames the Workday apply method alone', async () => {
    const v13 = { ...CHOSEN_V13_FIELDS, version: 13, salary: { withinPostedRange: true } };
    const worker = await startTestWorker({ before: async () => fakeBrowser.storage.local.set({ 'settings:v1': v13 }) });
    // Read as version 15 (§65): TailorIT's AI decides an expected salary, as before.
    const expected = { ...CHOSEN, salary: { withinPostedRange: true, decidedBy: 'ai' },
      advanced: DEFAULT_SETTINGS.advanced };
    expect(await worker.deliver({ v: 1, type: 'settings/get' }, OPTIONS)).toEqual({ ok: true, data: { settings: expected } });
    expect(await fakeBrowser.storage.local.get('settings:v1')).toEqual({ 'settings:v1': expected });
    const chosen: Settings = { ...CHOSEN, advanced: { workdayApply: 'resume', fill: {
      workday: { skills: 'empty', descriptions: 'never' }, ultipro: { skills: 'empty-required', descriptions: 'empty' },
      oracle: { skills: 'empty-required', descriptions: 'empty' } } } };
    expect(await worker.deliver({ v: 1, type: 'settings/save', settings: chosen }, OPTIONS)).toEqual({ ok: true,
      data: { settings: chosen } });
    expect(await worker.deliver({ v: 1, type: 'settings/get' }, OPTIONS)).toEqual({ ok: true, data: { settings: chosen } });
    for (const settings of [{ ...CHOSEN_V13_FIELDS, version: 15 }, { ...CHOSEN, advanced: {} },
      { ...CHOSEN, advanced: { ...chosen.advanced, workdayApply: 'linkedin' } },
      { ...CHOSEN, advanced: { ...chosen.advanced, fill: { ...chosen.advanced.fill, workday: { skills: 'sometimes',
        descriptions: 'never' } } } },
      { ...CHOSEN, advanced: { ...chosen.advanced, fill: { ...chosen.advanced.fill, icims: chosen.advanced.fill.oracle } } },
      { ...v13 }]) {
      expect(await worker.deliver({ v: 1, type: 'settings/save', settings }, OPTIONS))
        .toEqual({ ok: false, error: 'bad_message' });
    }
    // A frame is told how Workday's application starts, never the fill choices (the worker and the engine read them).
    const content = contentSettingsOf(chosen);
    expect(content.workdayApply).toBe('resume');
    expect('advanced' in content).toBe(false);
    expect(contentSettingsOf(CHOSEN).workdayApply).toBe('manual');
  });

  // 2026-12-16 (docs/SPEC-AMENDMENTS.md §65; the owner, of an expected salary: "user can set").
  it('migrates version 14 settings to version 15’s: every choice kept, TailorIT’s AI deciding an expected salary, and stores them; saves the profile’s figure; refuses a version 15 value without it or with a choice it does not know', async () => {
    const v14 = { ...CHOSEN_V14_FIELDS, version: 14, salary: { withinPostedRange: true } };
    const worker = await startTestWorker({ before: async () => fakeBrowser.storage.local.set({ 'settings:v1': v14 }) });
    const expected = { ...CHOSEN, salary: { withinPostedRange: true, decidedBy: 'ai' } };
    expect(await worker.deliver({ v: 1, type: 'settings/get' }, OPTIONS)).toEqual({ ok: true, data: { settings: expected } });
    expect(await fakeBrowser.storage.local.get('settings:v1')).toEqual({ 'settings:v1': expected });
    const profile = { ...CHOSEN, salary: { withinPostedRange: false, decidedBy: 'profile' } };
    expect(await worker.deliver({ v: 1, type: 'settings/save', settings: profile }, OPTIONS)).toEqual({ ok: true,
      data: { settings: profile } });
    expect(await worker.deliver({ v: 1, type: 'settings/get' }, OPTIONS)).toEqual({ ok: true, data: { settings: profile } });
    for (const settings of [{ ...CHOSEN_V14_FIELDS, version: 15 }, { ...CHOSEN, salary: { withinPostedRange: true } },
      { ...CHOSEN, salary: { withinPostedRange: true, decidedBy: 'recruiter' } }, { ...v14 }]) {
      expect(await worker.deliver({ v: 1, type: 'settings/save', settings }, OPTIONS))
        .toEqual({ ok: false, error: 'bad_message' });
    }
    // The content settings never carry it: the worker plans the salary answer.
    expect('salary' in contentSettingsOf(profile)).toBe(false);
  });

  // 2026-12-09 (the owner's D8: "Every hold of Auto becomes visible (why Submit or Sign-in act as Manual, and how to fix
  // it)"): one rule for what frames are told and what the extension's pages show.
  it('holds Submit for the notice, and Sign-in for the notice and a saved password, as frames are told', () => {
    expect(holdReasonsOf({ disclosed: true, password: true })).toEqual({ submit: [], signIn: [] });
    expect(holdReasonsOf({ disclosed: true, password: false })).toEqual({ submit: [], signIn: ['password'] });
    expect(holdReasonsOf({ disclosed: false, password: true })).toEqual({ submit: ['disclosure'], signIn: ['disclosure'] });
    expect(holdReasonsOf({ disclosed: false, password: false }))
      .toEqual({ submit: ['disclosure'], signIn: ['disclosure', 'password'] });
    // What contentSettingsOf reads, as index.ts holds() gave it before (a saved password typed wherever Sign-in may act).
    for (const disclosed of [true, false]) {
      for (const password of [true, false]) {
        expect(contentHoldsOf(holdReasonsOf({ disclosed, password })), `${disclosed} ${password}`).toEqual({
          holdSubmit: !disclosed, holdSignIn: !(disclosed && password), typeSignIn: disclosed && password });
      }
    }
    const auto = { ...DEFAULT_SETTINGS, modes: { ...DEFAULT_SETTINGS.modes, submit: 'auto' as const, signIn: 'auto' as const } };
    expect(contentSettingsOf(auto, contentHoldsOf(holdReasonsOf({ disclosed: true, password: false }))).modes)
      .toMatchObject({ submit: 'auto', signIn: 'manual' });
  });

  // 2026-12-10 (the owner's D8, wave 2 F1): a frame whose person chose Sign-in Auto hears why it is held, so a run that
  // leaves a sign-in or an account section to the person says so; never where they chose Manual, nor where nothing holds.
  it('tells a frame why Sign-in, chosen Auto, is held (ContentSettings.signInHeld), in the agent’s window too', async () => {
    const auto = { ...DEFAULT_SETTINGS, modes: { ...DEFAULT_SETTINGS.modes, signIn: 'auto' as const } };
    const heldBy = (facts: { disclosed: boolean; password: boolean }) => {
      const reasons = holdReasonsOf(facts);
      return { ...contentHoldsOf(reasons), signInHeldBy: reasons.signIn };
    };
    expect(contentSettingsOf(auto, heldBy({ disclosed: true, password: false })))
      .toMatchObject({ modes: { signIn: 'manual' }, typeSignIn: false, signInHeld: ['password'] });
    expect(contentSettingsOf(auto, { ...heldBy({ disclosed: false, password: false }), agent: true }).signInHeld)
      .toEqual(['disclosure', 'password']);
    expect('signInHeld' in contentSettingsOf(auto, heldBy({ disclosed: true, password: true }))).toBe(false);
    expect('signInHeld' in contentSettingsOf(DEFAULT_SETTINGS, heldBy({ disclosed: true, password: false }))).toBe(false);
    // Sign up & Autofill's grant is a chosen Auto too.
    expect(contentSettingsOf(DEFAULT_SETTINGS, { ...heldBy({ disclosed: true, password: false }), signUp: true })
      .signInHeld).toEqual(['password']);
    // The words are the page catalogue's own.
    expect([...SIGN_IN_HOLD_REASONS]).toEqual([...HOLD_REASONS]);
    // Through the worker: a frame's hello says it.
    const worker = await startTestWorker({ token: tokenRecord() });
    expect(await worker.deliver({ v: 1, type: 'settings/save', settings: { ...CHOSEN, modes: { ...CHOSEN.modes,
      signIn: 'manual' as const } } }, OPTIONS)).toMatchObject({ ok: true });
    const hello = await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: true }, contentSender()) as
      { data: { settings: Record<string, unknown> } };
    expect('signInHeld' in hello.data.settings).toBe(false);
  });

  it('acts as chosen once only the notice about pay waits (2026-12-09, the owner’s D1b: "a notice change about pay must not switch Auto off")', async () => {
    const chosen = { ...CHOSEN, modes: { ...CHOSEN.modes, signIn: 'auto' as const, submit: 'auto' as const } };
    const worker = await startTestWorker({ token: tokenRecord(), disclosure: 19 });
    await saveSignup(worker);
    expect(await worker.deliver({ v: 1, type: 'settings/save', settings: chosen }, OPTIONS)).toMatchObject({ ok: true });
    expect(await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: true }, contentSender()))
      .toMatchObject({ ok: true, data: { settings: { modes: { signIn: 'auto', submit: 'auto' }, typeSignIn: true } } });
    // The notice shows again, and nothing but pay waits for it.
    expect(await worker.deliver({ v: 1, type: 'auth/status' }, OPTIONS)).toMatchObject({ ok: true,
      data: { disclosure: 'changed', holds: { submit: [], signIn: [] }, payToAi: false } });
  });

  it('saves a list with no match left empty and each notification time, gives them to a frame, and refuses a choice it does not know or a version 7 value without them', async () => {
    const worker = await startTestWorker();
    for (const notifications of ['off', '5s', '10s', '30s', 'until-closed'] as const) {
      const chosen = { ...CHOSEN, modes: { ...CHOSEN.modes, noMatch: 'leave' as const, notifications } };
      expect(await worker.deliver({ v: 1, type: 'settings/save', settings: chosen }, OPTIONS)).toEqual({ ok: true,
        data: { settings: chosen } });
      expect(contentSettingsOf(chosen).modes).toMatchObject({ noMatch: 'leave', notifications });
      // The agent's window keeps the person's own.
      expect(contentSettingsOf(chosen, { agent: true }).modes).toMatchObject({ noMatch: 'leave', notifications });
    }
    for (const modes of [{ ...CHOSEN.modes, noMatch: 'skip' }, { ...CHOSEN.modes, notifications: '60s' },
      CHOSEN_MODES_V6]) {
      expect(await worker.deliver({ v: 1, type: 'settings/save', settings: { ...CHOSEN, modes } }, OPTIONS))
        .toEqual({ ok: false, error: 'bad_message' });
    }
  });

  it('acts as Sign-in Auto for a tab Sign up & Autofill granted, unless Sign-in is held (v4)', () => {
    expect(contentSettingsOf(DEFAULT_SETTINGS, { signUp: true }).modes.signIn).toBe('auto');
    expect(contentSettingsOf(DEFAULT_SETTINGS, { signUp: true, holdSignIn: true }).modes.signIn).toBe('manual');
    expect(contentSettingsOf(DEFAULT_SETTINGS).modes.signIn).toBe('manual');
  });

  it('never types a saved password on Manual in the auto-apply agent’s window (the jr6 review, sec-3)', () => {
    expect(contentSettingsOf(DEFAULT_SETTINGS, { typeSignIn: true }).typeSignIn).toBe(true);
    expect(contentSettingsOf(DEFAULT_SETTINGS, { typeSignIn: true, agent: true }).typeSignIn).toBe(false);
    // Its Sign-in on Auto still acts there.
    const auto = { ...DEFAULT_SETTINGS, modes: { ...DEFAULT_SETTINGS.modes, signIn: 'auto' as const } };
    expect(contentSettingsOf(auto, { typeSignIn: true, agent: true }).modes.signIn).toBe('auto');
  });

  it('saves "Upload mine again", and refuses a version 5 value without "Résumé already on the page" or with a choice it does not know', async () => {
    const worker = await startTestWorker();
    const upload = { ...CHOSEN, modes: { ...CHOSEN.modes, resumeOnPage: 'upload' as const } };
    expect(await worker.deliver({ v: 1, type: 'settings/save', settings: upload }, OPTIONS)).toEqual({ ok: true,
      data: { settings: upload } });
    const { resumeOnPage: _gone, ...without } = CHOSEN.modes;
    for (const modes of [without, { ...CHOSEN.modes, resumeOnPage: 'replace' }]) {
      expect(await worker.deliver({ v: 1, type: 'settings/save', settings: { ...CHOSEN, modes } }, OPTIONS))
        .toEqual({ ok: false, error: 'bad_message' });
    }
    expect(await fakeBrowser.storage.local.get('settings:v1')).toEqual({ 'settings:v1': upload });
  });

  it('keeps the AI off for a person who turned it off in version 1: no drafts, no answers (the Phase E review, MINOR 4)', async () => {
    const off = { ...V1_DEFAULTS, llm: { tiebreak: false, classify: false, drafts: false } };
    const worker = await startTestWorker({ before: async () => fakeBrowser.storage.local.set({ 'settings:v1': off }) });
    expect(await worker.deliver({ v: 1, type: 'settings/get' }, OPTIONS)).toMatchObject({ ok: true, data: { settings: {
      llm: { tiebreak: false, classify: false, drafts: false, answers: false } } } });
    // One of the two still on: the new defaults, as before.
    const one = { ...V1_DEFAULTS, llm: { tiebreak: false, classify: true, drafts: false } };
    const again = await startTestWorker({ before: async () => fakeBrowser.storage.local.set({ 'settings:v1': one }) });
    expect(await again.deliver({ v: 1, type: 'settings/get' }, OPTIONS)).toMatchObject({ ok: true, data: { settings: {
      llm: { tiebreak: false, classify: true, drafts: true, answers: true } } } });
  });

  it('reach every frame with a form, and (v5, the review, F1) every top frame of ours, once saved, as its content settings, so a run reads auto-advance afresh (the Phase 5 review, C-S2) and a sidebar follows where the panel shows', async () => {
    const worker = await startTestWorker();
    const other = contentSender({ tab: { id: 8 }, frameId: 3, documentId: 'doc-3' });
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: true }, contentSender());
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: false, hasForm: true }, other);
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: false, hasForm: false },
      contentSender({ frameId: 5, documentId: 'doc-5' }));
    // A posting's top frame with no form (its sidebar open): told too.
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: false },
      contentSender({ tab: { id: 9 }, documentId: 'doc-9' }));
    // One frame is gone: the save is answered all the same.
    worker.fakes.frameAnswers = ({ options }) => {
      if (options?.frameId === 3) throw new Error('Could not establish connection. Receiving end does not exist.');
      return { ok: true, data: {} };
    };
    expect(await worker.deliver({ v: 1, type: 'settings/save', settings: CHOSEN }, OPTIONS))
      .toEqual({ ok: true, data: { settings: CHOSEN } });
    const pushed = sentToFrames(worker).filter((sent) => typeOfSent(sent) === 'settings/changed')
      .sort((a, b) => a.tabId - b.tabId);
    const message = { v: 1, type: 'settings/changed', settings: CHOSEN_CONTENT };
    expect(pushed).toEqual([
      { tabId: 7, message, options: { frameId: 0, documentId: 'doc-1' } },
      { tabId: 8, message, options: { frameId: 3, documentId: 'doc-3' } },
      { tabId: 9, message, options: { frameId: 0, documentId: 'doc-9' } },
    ]);
    // A save that does not parse tells no frame anything.
    await worker.deliver({ v: 1, type: 'settings/save', settings: { ...CHOSEN, panel: 'floating' } }, OPTIONS);
    expect(sentToFrames(worker).filter((sent) => typeOfSent(sent) === 'settings/changed')).toHaveLength(3);
  });

  it('are read and written by extension pages, and (v5) by the sidebar from a tab\'s top frame only while the panel shows on the page', async () => {
    const worker = await startTestWorker();
    // A subframe never.
    const sub = contentSender({ frameId: 2, documentId: 'doc-2' });
    expect(await worker.deliver({ v: 1, type: 'settings/get' }, sub)).toEqual({ ok: false, error: 'bad_sender' });
    expect(await worker.deliver({ v: 1, type: 'settings/save', settings: CHOSEN }, sub)).toEqual({ ok: false, error: 'bad_sender' });
    // The top frame, while the panel shows on the page (the default): the sidebar's Settings view.
    expect(await worker.deliver({ v: 1, type: 'settings/get' }, contentSender())).toEqual({ ok: true,
      data: { settings: DEFAULT_SETTINGS } });
    expect(await worker.deliver({ v: 1, type: 'settings/save', settings: CHOSEN }, contentSender())).toEqual({ ok: true,
      data: { settings: CHOSEN } });
    // CHOSEN's place is Chrome's side panel: the page's channel is closed from then on.
    expect(await worker.deliver({ v: 1, type: 'settings/get' }, contentSender())).toEqual({ ok: false, error: 'bad_sender' });
    expect(await worker.deliver({ v: 1, type: 'settings/save', settings: { ...CHOSEN, panel: 'page' } }, contentSender()))
      .toEqual({ ok: false, error: 'bad_sender' });
    expect(await fakeBrowser.storage.local.get('settings:v1')).toEqual({ 'settings:v1': CHOSEN });
  });

  it('reach a frame only as its content settings, with frame/hello\'s connection state', async () => {
    const offline = await startTestWorker({ before: async () => fakeBrowser.storage.local.set({ 'settings:v1': CHOSEN }) });
    expect(await offline.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: true }, contentSender())).toEqual({
      ok: true,
      data: { frameId: 0, connected: false, settings: CHOSEN_CONTENT, launcher: { top: null, hidden: false } },
    });
    const connected = await startTestWorker({ token: tokenRecord() });
    expect(await connected.deliver({ v: 1, type: 'frame/hello', isTop: false, hasForm: false }, contentSender({ frameId: 2 })))
      .toMatchObject({ ok: true, data: { frameId: 2, connected: true } });
    // frame/hello reads no profile and asks TailorIT nothing.
    expect(connected.tailorit.requests).toHaveLength(0);
  });
});

// ── 2026-12-12 (review, round 3) ─────────────────────────────────────────────────────────────────────────────────
describe('the settings store’s listeners (onSaved)', () => {
  /** A storage area in memory: the store on its own. */
  function memoryArea(): StorageArea {
    const data = new Map<string, unknown>();
    return {
      get: async (key) => data.get(key),
      getMany: async (prefix) => Object.fromEntries([...data].filter(([key]) => key.startsWith(prefix))),
      async set(entries) {
        for (const [key, value] of Object.entries(entries)) data.set(key, structuredClone(value));
      },
      async remove(keys) {
        for (const key of keys) data.delete(key);
      },
      async restrictToTrustedContexts() {},
    };
  }

  // Undo proof: drop save's call of its listeners (settings.ts) and none hears the save: the planner's AI gates read a
  // step turned off only at a frame's next plan or poll (planner-known-batch.test.ts, the worker's half).
  it('tells each save to every listener as it was stored; one that throws fails no save, and a refused save is told none',
    async () => {
      const store = createSettingsStore(memoryArea());
      const heard: Settings[] = [];
      store.onSaved!(() => {
        throw new Error('A listener’s own failure.');
      });
      store.onSaved!((settings) => heard.push(settings));
      const off = { ...DEFAULT_SETTINGS, llm: { ...DEFAULT_SETTINGS.llm, answers: false } };
      expect(await store.save(off)).toEqual(off);
      expect(heard).toEqual([off]);
      // A page's save from what it last read: told merged, as stored.
      const drafts = await store.save({ ...DEFAULT_SETTINGS, llm: { ...DEFAULT_SETTINGS.llm, drafts: false } },
        DEFAULT_SETTINGS);
      expect(drafts.llm).toMatchObject({ answers: false, drafts: false });
      expect(heard).toEqual([off, drafts]);
      await expect(store.save({ ...off, panel: 'floating' } as unknown as Settings)).rejects.toThrow();
      expect(heard).toHaveLength(2);
      expect(await store.get()).toEqual(drafts);
    });
});
