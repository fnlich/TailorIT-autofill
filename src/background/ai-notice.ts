/*
 * v2.0 fix wave (REQ-1; docs/design/v2.0/09-extension-api8.md "The new AI error code", 03-ai-usage.md "How a refusal
 * arrives"): TailorIT's two blocked states of its AI, in its own words.
 *
 * - aiRefusalOf: a refusal of TailorIT's AI that the person is told of as TailorIT words it (its message, cut at
 *   AI_REFUSAL_MESSAGE_MAX): `ai_unavailable` (503: AI off, held, or the server's capacity block) and, autofill API 8,
 *   `ai_usage_exhausted` (429: the person's daily AI usage and extra credit used up). Any other code's message is never
 *   kept, so nothing else TailorIT says on a refusal reaches a page. 2026-12-12: and `payer_limit` (403: a shared
 *   profile's AI help paid by the person who prepared the job stopped at that person's own limit; TailorIT's
 *   MSG_AI_PAYER_LIMIT, which names no reset).
 * - aiNoticeOf (2026-12-12): what an autofill run's AI task tells the person besides, in the extension's own words: a
 *   429 `rate_limited` (with when to try again, where Retry-After says), and a draft's or an answer's resume TailorIT
 *   no longer has (its 404 `not_found` whose words name a resume, not a missing route).
 * - createAiNotices: per tab, the first such refusal a run of it met (its AI tasks, its cover letter): the run fills on
 *   without AI, as for an unavailable AI, and the panels show TailorIT's words once for that run, above its progress
 *   (reports.ts carries them with the tab's reports while that run's report is among them). A later refusal of the same
 *   run changes nothing; another run's replaces it. Memory only, never logged; the tab's close and the token's change
 *   drop it. Nothing of it reaches the content script.
 */
import { cutAtWord } from '../contract/tailorit';
import { log } from '../shared/log';

/** The refusals of TailorIT's AI whose words are shown as they are. 2026-12-12: `payer_limit` too (module header). */
export const AI_REFUSAL_CODES = ['ai_unavailable', 'ai_usage_exhausted', 'payer_limit'] as const;
export type AiRefusalCode = (typeof AI_REFUSAL_CODES)[number];
/** The longest of TailorIT's words kept for one (its daily-limit words' cap, AutofillDailyLimitSchema.message). */
export const AI_REFUSAL_MESSAGE_MAX = 400;

/** 2026-12-12: what a run's notice may be for: TailorIT's refusals in its words, and the two the extension words. */
export type AiNoticeCode = AiRefusalCode | 'rate_limited' | 'resume_missing';

/** A refusal of TailorIT's AI, with its words. */
export interface AiRefusal {
  code: AiNoticeCode;
  message: string;
}

/** The refusal with its words, for AI_REFUSAL_CODES alone and words that are not empty; else null. */
export function aiRefusalOf(failure: { code?: string | undefined; message?: string | undefined } | null | undefined):
  AiRefusal | null {
  const code = failure?.code;
  if (code === undefined || !(AI_REFUSAL_CODES as readonly string[]).includes(code)) return null;
  const message = cutAtWord((failure?.message ?? '').trim(), AI_REFUSAL_MESSAGE_MAX);
  return message === '' ? null : { code: code as AiRefusalCode, message };
}

/** 2026-12-12: how long to wait, in plain words ("40 seconds", "2 minutes", "3 hours"). */
function waitWords(seconds: number): string {
  const amount = (count: number, unit: string) => `${count} ${unit}${count === 1 ? '' : 's'}`;
  if (seconds < 90) return amount(Math.max(1, Math.ceil(seconds)), 'second');
  if (seconds < 90 * 60) return amount(Math.ceil(seconds / 60), 'minute');
  return amount(Math.ceil(seconds / 3600), 'hour');
}

/** 2026-12-12: the notice for a 429 `rate_limited`: when to try again where Retry-After says it. */
export function rateLimitedNotice(retryAfterSeconds?: number): AiRefusal {
  return { code: 'rate_limited', message: retryAfterSeconds === undefined
    ? 'There have been too many AI requests. Please try again later.'
    : `There have been too many AI requests. Please wait ${waitWords(retryAfterSeconds)} and try again.` };
}

/** 2026-12-12: the notice for a draft's or an answer's resume TailorIT no longer has. */
export const RESUME_MISSING_NOTICE: AiRefusal = { code: 'resume_missing',
  message: "The resume for this job was not found, so TailorIT's AI did not answer. Choose another resume, then fill "
    + 'again.' };

/**
 * 2026-12-12 (module header): the notice an autofill run's AI task gives for a refusal, or null for none: TailorIT's
 * words for AI_REFUSAL_CODES (aiRefusalOf); a 429 `rate_limited` (or one with no code) in the extension's words, with
 * its Retry-After; and, for a draft or an answer (`resume`), a 404 `not_found` whose words name a resume (TailorIT
 * answers a route it does not have 404 `not_found` too, in other words).
 */
export function aiNoticeOf(failure: { failure?: string; status?: number; code?: string | undefined;
  message?: string | undefined; retryAfterSeconds?: number } | null | undefined, resume = false): AiRefusal | null {
  const words = aiRefusalOf(failure);
  if (words !== null || failure === null || failure === undefined) return words;
  if (failure.failure === 'rate-limited' && (failure.code === undefined || failure.code === 'rate_limited')) {
    return rateLimitedNotice(failure.retryAfterSeconds);
  }
  if (resume && failure.status === 404 && failure.code === 'not_found' && /\bresume\b/i.test(failure.message ?? '')) {
    return RESUME_MISSING_NOTICE;
  }
  return null;
}

/** What the notices need. */
export interface AiNoticesDeps {
  /** The tab's notice changed: its panels are sent its reports again (reports.ts refresh). */
  changed(tabId: number): void;
}

/** The notices of each tab's run (module header). */
export function createAiNotices(deps: AiNoticesDeps) {
  const held = new Map<number, { runId: string; refusal: AiRefusal }>();
  return {
    /** A run of the tab met a refusal of TailorIT's AI: kept and told, once per run. */
    note(tabId: number, runId: string, refusal: AiRefusal): void {
      if (held.get(tabId)?.runId === runId) return;
      held.set(tabId, { runId, refusal });
      log('ai.refused-notice', { usage: refusal.code === 'ai_usage_exhausted',
        limited: refusal.code === 'rate_limited' || refusal.code === 'payer_limit',
        resume: refusal.code === 'resume_missing' });
      deps.changed(tabId);
    },
    /** The words to show for the tab while the run that met them is among `runIds` (its reports'); else null. */
    of(tabId: number, runIds: readonly string[]): string | null {
      const entry = held.get(tabId);
      return entry !== undefined && runIds.includes(entry.runId) ? entry.refusal.message : null;
    },
    forgetTab(tabId: number): void {
      held.delete(tabId);
    },
    dropTokenData(): void {
      held.clear();
    },
  };
}

/** The notices, as index.ts wires them. */
export type AiNotices = ReturnType<typeof createAiNotices>;
