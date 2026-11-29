/*
 * v3.9.2 EXT: what TailorIT v3.9.2 adds to the extension's contract folder outside its hash-pinned autofill folder
 * (packages/shared/src/extension), defined here until TailorIT's integration is pulled (scripts/contract-pull.mjs), as
 * v3.9.1 built against its own before its pull:
 * - its plan X-5 (TWEB): GET /api/autofill/ai/usage, the extension's token with any scope, answered { usedUp, message }:
 *   whether the person's AI use is used up for today (the AI gate's own refusal), with TailorIT's words for it
 *   (MSG_AI_USAGE_EXHAUSTED: by default the owner's "Today's AI use is used up: get extra credit, or use your own AI via
 *   MCP."), and nothing about TailorIT's own AI being off or busy (its v20 FIX-A SEC-4: that stays usedUp false). An
 *   older TailorIT answers 404.
 * - its plan E5-a (EMBED): embedFormAddress, the Greenhouse embed form (job-boards.greenhouse.io/embed/job_app?for=<board>
 *   &token=<id>) a queued task hands the agent as it is, for a board that lives on its company's own site, whose job
 *   page on Greenhouse redirects there.
 * Once pulled, src/contract/tailorit-extension holds them, byte for byte from TailorIT, and this file goes.
 */
import { z } from 'zod';

/** GET /api/autofill/ai/usage's answer (module header). */
export const AutofillAiUsageResponseSchema = z.object({
  usedUp: z.boolean(),
  message: z.string().nullable(),
});
export type AutofillAiUsageResponse = z.infer<typeof AutofillAiUsageResponseSchema>;

/** The hosts a Greenhouse embed form is served on (the global ones: the extension fills no EU host yet). */
const GREENHOUSE_EMBED_HOSTS: ReadonlySet<string> = new Set(['job-boards.greenhouse.io', 'boards.greenhouse.io']);
const BOARD = /^[A-Za-z0-9_-]+$/;
const JOB_ID = /^\d+$/;

/** The Greenhouse embed form `url` names, as https://job-boards.greenhouse.io/embed/job_app?for=<board>&token=<id>: an
 *  https address on Greenhouse's host, on the default port, with no credentials, at /embed/job_app, naming exactly one
 *  board (`for`) and one job id (`token`); any other parameter is left out. Null for any other address. */
export function embedFormAddress(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' || parsed.port !== '' || parsed.username !== '' || parsed.password !== ''
    || !GREENHOUSE_EMBED_HOSTS.has(parsed.hostname) || parsed.pathname.replace(/\/$/, '') !== '/embed/job_app') return null;
  const board = parsed.searchParams.getAll('for');
  const token = parsed.searchParams.getAll('token');
  if (board.length !== 1 || token.length !== 1 || !BOARD.test(board[0]!) || !JOB_ID.test(token[0]!)) return null;
  return `https://job-boards.greenhouse.io/embed/job_app?for=${board[0]!}&token=${token[0]!}`;
}
