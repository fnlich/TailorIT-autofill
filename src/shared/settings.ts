/*
 * The settings schema and where they are kept. The worker reads and writes them; content scripts receive the part
 * they need with run/begin and never touch storage. Version 15 (2026-12-16: who decides an expected salary,
 * `salary.decidedBy`; version 14, 2026-12-16: the Advanced settings, `advanced`; version 13, 2026-12-09: the salary
 * choice, `salary`; version 12, 2026-12-06: the anonymous counters' opt-in gone; version 11, v1.5 QX: the sequential
 * auto-apply's `queue`) is stored under the same key; a version 1 to 14 value read there is migrated
 * (core/types/settings.ts migrateSettings, migrateSettingsV2 to migrateSettingsV14) and stored again.
 * The older versions' schemas, which only the worker reads, are in ./settings-stored.ts (the behaviour review of
 * 2026-11-06: kept out of the content script's bundle, and its budget).
 */
import { z } from 'zod';
import { CONSENT_CATEGORIES } from '../core/enums';
import {
  AI_FORBIDDEN_MODES, AI_FORBIDDEN_MODES_V5, FILL_WHEN_CHOICES, MODE_CHOICES, NO_MATCH_MODES, NOTIFICATION_TIMES,
  PANEL_PLACES, PANEL_VIEWS, QUEUE_AUTOFILL_CHOICES, QUEUE_LIMITS, SALARY_DECIDERS, WORKDAY_APPLY_CHOICES,
  type AdvancedChoices, type QueueSettings, type SalaryChoices, type SalaryChoicesV14, type Settings,
} from '../core/types/settings';

export const SETTINGS_KEY = 'settings:v1';

export const Consents = z.array(z.enum(CONSENT_CATEGORIES)).max(CONSENT_CATEGORIES.length);

export const Llm = z.strictObject({ tiebreak: z.boolean(), classify: z.boolean(), drafts: z.boolean(), answers: z.boolean(),
  whenForbidden: z.enum(AI_FORBIDDEN_MODES) });

/** Versions 2 to 5's AI switches (read only to migrate them): the draft confirmation, and "Ask me each time". */
export const LlmV5 = z.strictObject({ tiebreak: z.boolean(), classify: z.boolean(), drafts: z.boolean(),
  answers: z.boolean(), confirmDrafts: z.boolean(), whenForbidden: z.enum(AI_FORBIDDEN_MODES_V5) });

export const Interpretations = z.strictObject({ postingCountryForLegal: z.boolean(), twoOrMoreRaces: z.boolean(),
  eeoDeclineByDefault: z.boolean() });

/** Version 4's modes (stored before version 5's resumeOnPage). */
export const ModesV4Schema = z.strictObject({
  signIn: z.enum(MODE_CHOICES.signIn),
  next: z.enum(MODE_CHOICES.next),
  afterPageTurn: z.enum(MODE_CHOICES.afterPageTurn),
  submit: z.enum(MODE_CHOICES.submit),
  /** The v3 Phase 4 review: a stored version 4 value from before it reads as on (its default). */
  recordOwn: z.enum(MODE_CHOICES.recordOwn).default('on'),
  consents: z.enum(MODE_CHOICES.consents),
  ai: z.enum(MODE_CHOICES.ai),
  agentSkip: z.strictObject({ requiredEmpty: z.boolean(), noAi: z.boolean(), legalGuess: z.boolean() }),
});

/** Version 5 (the behaviour review of 2026-11-06): "Résumé already on the page"; versions 5 and 6 stored these. */
export const ModesV6Schema = ModesV4Schema.extend({ resumeOnPage: z.enum(MODE_CHOICES.resumeOnPage) });

/** Version 7 (snapshot round 2): "When a list has no match" and how long the page's notifications stay; versions 7 and 8
 *  stored these. */
export const ModesV8Schema = ModesV6Schema.extend({ noMatch: z.enum(NO_MATCH_MODES),
  notifications: z.enum(NOTIFICATION_TIMES) });

/** v1.3 B (version 9): "Keep my submitted answers in TailorIT". */
export const ModesSchema = ModesV8Schema.extend({ keepAnswers: z.enum(MODE_CHOICES.keepAnswers) });

// v1.5 X
/** Version 10: the extension's own UI choices (the upload edit confirm's "Don't show this again"). */
export const UiChoicesSchema = z.strictObject({ skipUploadEditConfirm: z.boolean() });
// end v1.5 X

// v1.5 QX
/** Seconds in tenths at most (8, 8.5, 0.25 is not one), within `bounds`. */
const Tenths = (bounds: { min: number; max: number }) => z.number().min(bounds.min).max(bounds.max)
  .refine((value) => Math.abs(Math.round(value * 10) - value * 10) < 1e-9, { message: 'Seconds in tenths' });

/** Version 11: the sequential auto-apply (PLAN decision 8): duration 1-600 s, acceleration 0-60 s, at most 1-10 open
 *  tabs, and whether a queued tab fills by itself. */
export const QueueSettingsSchema = z.strictObject({
  durationSec: Tenths(QUEUE_LIMITS.durationSec),
  accelerationSec: Tenths(QUEUE_LIMITS.accelerationSec),
  autofillOnOpen: z.enum(QUEUE_AUTOFILL_CHOICES),
  maxOpenTabs: z.number().int().min(QUEUE_LIMITS.maxOpenTabs.min).max(QUEUE_LIMITS.maxOpenTabs.max),
}) satisfies z.ZodType<QueueSettings>;
// end v1.5 QX

/** Version 13 (2026-12-09, the owner's D1): "Keep within the job's posted salary range", as versions 13 and 14 store it
 *  (./settings-stored.ts). */
export const SalaryChoicesV14Schema = z.strictObject({ withinPostedRange: z.boolean() }) satisfies
  z.ZodType<SalaryChoicesV14>;
/** Version 15 (2026-12-16, docs/SPEC-AMENDMENTS.md §65): and who decides an expected salary. */
export const SalaryChoicesSchema = SalaryChoicesV14Schema.extend({ decidedBy: z.enum(SALARY_DECIDERS) }) satisfies
  z.ZodType<SalaryChoices>;

/** Version 14 (2026-12-16, docs/SPEC-AMENDMENTS.md §64): the panel's Advanced settings. */
const PlatformFillSchema = z.strictObject({ skills: z.enum(FILL_WHEN_CHOICES), descriptions: z.enum(FILL_WHEN_CHOICES) });
export const AdvancedChoicesSchema = z.strictObject({
  workdayApply: z.enum(WORKDAY_APPLY_CHOICES),
  fill: z.strictObject({ workday: PlatformFillSchema, ultipro: PlatformFillSchema, oracle: PlatformFillSchema }),
}) satisfies z.ZodType<AdvancedChoices>;

export const SettingsSchema = z.strictObject({
  version: z.literal(15),
  panel: z.enum(PANEL_PLACES),
  view: z.enum(PANEL_VIEWS),
  modes: ModesSchema,
  preapprovedConsent: Consents,
  llm: Llm,
  offerToSaveAnswers: z.boolean(),
  interpretations: Interpretations,
  ui: UiChoicesSchema, // v1.5 X
  queue: QueueSettingsSchema, // v1.5 QX
  salary: SalaryChoicesSchema, // 2026-12-09 (version 13); 2026-12-16 (version 15): decidedBy
  advanced: AdvancedChoicesSchema, // 2026-12-16 (version 14)
}) satisfies z.ZodType<Settings>;

/** The modes a content script acts on (v3 Phase 3 review): Next, and whether a new step fills as it appears; since v3
 *  Phase 4, Submit and the skip rules it reads; since v3 Phase 5, Sign-in (as it acts: Manual unless the connection may
 *  read sign-ins and the disclosure was acknowledged); since version 7, how long the page's notifications stay
 *  (ui/toasts.ts) and what a searched list with no match takes (the search's "Other" query). The rest (Consent boxes
 *  and AI answers, the planner's) stay in the worker. */
export const ContentModesSchema = ModesSchema.pick({ next: true, afterPageTurn: true, submit: true, agentSkip: true,
  signIn: true }).extend({
  // jr7 AUTO-7 (ENGINE-7 E2's edit 1: UP7-04, EFA-6, FIX7PLAN D-9): the Consents mode, for the account terms and the upload
  // prompts the content ticks or presses per it. A message without it (a test's, an older worker's) reads none: left.
  consents: z.enum(MODE_CHOICES.consents).optional(),
  // Version 7: the worker always sends both; a message without them (a test's, an older worker's) reads their defaults.
  noMatch: z.enum(NO_MATCH_MODES).default('other'),
  notifications: z.enum(NOTIFICATION_TIMES).default('until-closed'),
});

/** 2026-12-10 (the owner's D8: "Every hold of Auto is visible"; wave 2 F1): why Sign-in acts as Manual though the person
 *  chose Auto, in the words of the worker's one rule (background/settings.ts holdReasonsOf; the same as
 *  messaging/page-schemas.ts HOLD_REASONS, which shared/settings.test.ts holds them to): the updated notice not accepted,
 *  no job-site password saved in this browser. */
export const SIGN_IN_HOLD_REASONS = ['disclosure', 'password'] as const;

/** What a content script needs to know of the settings for a run: panel placement, the modes it acts on
 *  (ContentModesSchema), the AI switches (what a posting that forbids AI does among them), and whether to offer saving
 *  a fixed answer (Phase 6: off means no row is marked for the offer). v5 p1-shell (version 8): the Default view, so the
 *  top frame opens the sidebar by itself on a supported page under Expanded (a message without it, a test's or an older
 *  worker's, reads Expanded). jr6: `typeSignIn`, whether a job-site password is saved in this browser and may be typed
 *  now (the disclosure acknowledged): with Sign-in on Manual, a sign-in or create-account page then gets the email and
 *  the password typed and its button left to the person (a message without it reads false: nothing typed). */
export const ContentSettingsSchema = SettingsSchema.pick({ panel: true, llm: true, offerToSaveAnswers: true })
  .extend({ modes: ContentModesSchema, view: z.enum(PANEL_VIEWS).default('expanded'),
    typeSignIn: z.boolean().default(false),
    // jr7 AUTO-7 (ENGINE-7 E2's edit 1): the optional consents the person pre-approved (Settings.preapprovedConsent).
    preapprovedConsent: Consents.optional(),
    // 2026-12-10 (the owner's D8): Sign-in chosen Auto (or the tab's Sign up & Autofill grant) acting as Manual, and why
    // (SIGN_IN_HOLD_REASONS): a run that leaves a sign-in or the form's account section to the person says so, in its
    // report's notices and the page's toast. Absent: nothing held (a message without it, an older worker's, reads none).
    signInHeld: z.array(z.enum(SIGN_IN_HOLD_REASONS)).max(SIGN_IN_HOLD_REASONS.length).optional(),
    // 2026-12-16 (§64): how Workday's application starts once Apply is pressed (the Advanced settings). A message
    // without it (a test's, an older worker's) reads Apply Manually, as before.
    workdayApply: z.enum(WORKDAY_APPLY_CHOICES).default('manual') });
export type ContentSettings = z.infer<typeof ContentSettingsSchema>;
