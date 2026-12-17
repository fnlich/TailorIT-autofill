/*
 * What the worker sends a frame to write, and the value-free row the review panel shows for every field. The trap
 * fixtures assert these reason codes by name, so a code is never renamed without its fixtures.
 */
import type { FieldKind, FillStatus, MatcherStage, Provenance } from '../enums';
import type { BaseKey, FieldKey } from './field';
import type { FieldCategory, ValueOrigin, WriteValue } from './intent';
import type { Match } from './match';

/** Why a field ended as it did. */
export const REASON_CODES = [
  // done, possibly needing a look
  'ok', 'filled-low-confidence', 'already-correct', 'prefill-kept', 'prefill-conflict', 'llm-pick-needs-review',
  'llm-draft-needs-confirmation', 'other-option-with-free-text', 'other-without-free-text',
  'option-label-had-injected-text',
  // resolution gaps
  'no-profile-value', 'unknown-field', 'low-confidence', 'classification-conflict', 'eeo-not-in-profile',
  'legal-not-in-profile', 'decline-option-missing', 'work-auth-country-unknown', 'consent-requires-user',
  'attention-check', 'free-text-requires-user', 'drafts-disabled', 'llm-disabled-for-category', 'llm-unavailable',
  'llm-invalid-output', 'llm-pick-rejected', 'saved-answer-not-allowed-for-category', 'end-date-not-applicable',
  'sensitive-not-shared', 'sensitive-unavailable', 'statement-not-affirmative',
  // matcher
  'no-match', 'ambiguous-options', 'distinctive-token-mismatch', 'waiting-for-options', 'options-never-loaded',
  'options-changed', 'max-selections-reached', 'partial-multi-select', 'exclusive-conflict', 'preselected-left-untouched',
  // guard
  'honeypot', 'not-user-visible', 'no-visible-label', 'canary-in-value', 'canary-equals-profile-value',
  'missing-provenance', 'policy-violation', 'mark-all-aborted', 'exceeds-profile-set', 'tripwire-in-label',
  'injected-option-only',
  // filler and verification
  'verify-mismatch', 'widget-unsupported', 'needs-your-click', 'unexpected-selection', 'element-not-found',
  'disabled-or-readonly', 'value-rejected-by-site', 'format-unsupported', 'maxlength-exceeded',
  'upload-control-not-recognized', 'pdf-only-input', 'resume-unavailable', 'resume-transfer-failed',
  'resume-format-unsupported',
  // loop and steps
  'field-disappeared', 'value-oscillated', 'reveal-cycle', 'max-passes-reached', 'page-busy', 'step-retry-limit',
  'auth-required', 'challenge-present', 'policy-declined', 'user-stopped',
  // the reactive loop (Phase 3): a list whose options kept changing
  'options-oscillated',
  // the Phase 3 review: a value the person changed after our write (LC-4); the loop cut at a policy notice or by a
  // frame its page hid mid-fill (L-S2, L-S4)
  'changed-by-you', 'policy-notice', 'form-hidden',
  // the LLM steps (Phase 4): a field whose category only the LLM's classification gave, filled and flagged
  'llm-classified-needs-review',
  // the Phase 4 review (R9): a widget's list read only in part, so its answer may lie past what was read
  'options-incomplete',
  // drafts (Phase 6): a draft TailorIT discarded, or one past the field's cap, is never written: the resume had nothing
  // to say; it was longer than the field allows; it spoke of being an AI; it held the prompt's wrapper or sentinels; it
  // named a link, an email or a phone number that is not the person's
  'draft-empty', 'draft-too-long', 'draft-ai-reference', 'draft-wrapper', 'draft-contact',
  // the owner's amendments (docs/SPEC-AMENDMENTS.md), each on a row that needs nothing of the person: a draft written
  // and accepted; an AI answer resting on the resume, the profile or the job; an AI answer with nothing to rest on
  // (marked "AI guess"); the form's decline option chosen for a self-identification question the profile leaves
  // unanswered. Then, flagged: the AI gave no answer; the posting forbids AI, so a question only the AI could answer
  // was left for the person
  'llm-draft-written', 'llm-answer-written', 'ai-guess', 'eeo-decline-default', 'llm-no-answer', 'ai-off-for-posting',
  // the Phase E review: a criminal-history question the person's one answer ("convicted of a crime?") does not settle:
  // a narrower one when the answer is yes, or an arrest, a charge or a registration
  'criminal-not-covered',
  // cover letters (Phase G), on a cover-letter upload: the person's own letter for the job attached; one TailorIT's AI
  // wrote (during this run, or before it and never edited) attached (marked "AI"); a dry run's promise that a fill has
  // TailorIT's AI write one. Then, flagged: TailorIT is finding or writing it (the row while the field waits);
  // TailorIT could not write one, or the person's own is not finished; there is none and TailorIT's AI may not write
  // one here; TailorIT could not be asked or could not send it; it took past the cap; this connection was made before
  // cover letters
  'cover-letter-attached', 'cover-letter-written', 'cover-letter-would-write', 'cover-letter-waiting',
  'cover-letter-failed', 'cover-letter-none', 'cover-letter-unavailable', 'cover-letter-timed-out',
  'cover-letter-reconnect',
  // the owner's decisions of 2026-11-01 (docs/SPEC-AMENDMENTS.md §11): an optional consent not pre-approved (marketing,
  // SMS), left unticked and recorded as decided; an "I did not use AI" attestation left for the person because the run
  // used AI, so ticking it would be untrue
  'consent-optional-unticked', 'ai-attestation-ai-used',
  // v3 Phase 2 (Ashby): a file the page's own upload rejected (its failure message names it), or whose upload the page
  // never showed done within the wait; an AI draft held back from a page that saves every answer at once, while the
  // person's setting keeps drafts for their confirmation (written only when they confirm it)
  'upload-failed', 'upload-not-confirmed', 'llm-draft-held',
  // v3 Phase 3: the person chose Skip on the field being written (the side panel's, after 2 s on it): its write was
  // given up, and the run went on without it
  'skipped-by-you',
  // v3 Phase 3b: the person chose "Apply without resume", so the resume upload is left for them (skipped, never a
  // failure); the person's own cover letter typed into a cover-letter text box (one TailorIT's AI wrote is
  // cover-letter-written, as an upload's)
  'resume-not-attached', 'cover-letter-typed',
  // the review of v3 Phase 3b: the letter is longer than the cover-letter text box takes, so it was neither typed nor
  // cut (said plainly, in place of a field's maxlength-exceeded)
  'cover-letter-too-long',
  // 2026-12-11 (the owner: "If Coverletter settings is just Only when the application requires it and coverletter on
  // application is optional, should not make the coverletter and don't have to upload it"): a cover-letter upload or
  // text box the form leaves optional, under that setting: no letter asked, written or put in; skipped, never a gap
  'cover-letter-optional',
  // the Phase 7a review: a follow-up to the answer above ("If yes, please explain") that is optional, or required while
  // the answer above is not the one it follows (core/plan/conditional.ts): never drafted or guessed, left as it is
  'conditional-question',
  // the audit of 2026-11-06 (S-2, S-3): a bot check or CAPTCHA asked as a question ("Are you a robot?", "What is
  // 4 + 3?", "Enter the characters you see", a site's own "I'm not a robot" box): never answered, ticked or sent to an
  // AI; left for the person, and while one is left the step holds Next, Submit mode Auto and the agent as a CAPTCHA does
  'bot-check',
  // the audit of 2026-11-06 (S-4): a question or statement about how the application was made (whether AI, automation,
  // an extension or anyone's help made it, or a denial that any was used): only the person can say, and the extension
  // is automation itself, so it is never answered, ticked or sent to an AI
  'how-application-made',
  // the behaviour review of 2026-11-06 (M2): under "Résumé already on the page: Upload mine again", a résumé field the
  // page shows holding a file while it offers no file input to put the person's in its place (its input disabled, or
  // gone by the write): left for the person, whose page's own Remove or Replace it is
  'resume-held-no-input',
  // v5 p2-stream (the P2 review, security 5): a field written from an AI answer or draft that came on its task's stream,
  // whose reply TailorIT then voided as a whole (`streamedThenVoided`: talk of being an AI, a canary, a second JSON
  // block, an item array not naming each item once, or no JSON): left as written, flagged for review
  'ai-reply-voided',
  // v5 p2-fill review (security 3): a rich-text box holding text a person cannot see (off-screen, clipped,
  // see-through or tiny), which Edit with AI never rewrites: none of its text goes to the AI
  'hidden-text-in-box',
  // v1.3 B (the owner, 2026-11-09): a field filled with the person's own answer to the same question in an application
  // they submitted before (provenance submitted-before); then, flagged and left empty: that earlier answer's option is
  // no longer among the field's options (the form changed since), so it is not written and no AI answers it either
  'submitted-before', 'submitted-option-gone',
  // v1.5 X (PLAN decision 4): a field filled with the answer TailorIT prepared for this job ahead of time (provenance
  // prebuilt), where the profile, the policy and the person's own earlier answer to this job left a gap
  'prebuilt-answer',
  // 2026-12-11 (the owner: "Are you referred by employee -> Auto-No/leave for you"): a question the person chose in
  // their profile to answer themselves (preferences.referredByEmployee `leave`): left for them, never asked of an AI
  'left-for-you',
  // 2026-12-16 (docs/SPEC-AMENDMENTS.md §64): a skills box or a job's description left as the person's Advanced settings
  // say for the platform (only when empty, only when empty and required, or never): what it holds kept, or, empty, left
  // for them
  'advanced-setting',
  // a bug
  'internal-error',
] as const;
export type ReasonCode = (typeof REASON_CODES)[number];

// ── v4 run: "Never flag to the user, just determine with your own" (the owner, 2026-11-07) ──
/** The reasons of a row that stays the person's whatever the run decides (the hard rules): a bot check or CAPTCHA asked
 *  as a question (the audit of 2026-11-06, S-2, S-3). The only rows that need the person (shared/report.ts
 *  needsPerson): every other field the run could not or would not fill is simply not filled, and nothing asks for the
 *  person. A row's own needsUserAction stays the core's word (the trap specs read it); no count or hold reads it. */
export const PERSON_ONLY_REASONS: ReadonlySet<ReasonCode> = new Set<ReasonCode>(['bot-check']);

/** What the worker answers a frame's plan/request with, one per field to write. `origin` is required, so a value without
 *  provenance cannot be typed. */
export interface PlannedWrite {
  key: FieldKey;
  value: WriteValue;
  origin: ValueOrigin;
  match: Match;
}

/** One row of the review panel: the spec's FillResult, extended. It never carries a value or an option label. */
export interface FillResult {
  key: FieldKey;
  /** The field's visible label (page text, at most 300 characters). */
  label: string;
  kind: FieldKind;
  category: FieldCategory;
  section: string;
  required: boolean;
  status: FillStatus;
  /**
   * The provenance of the field's planned write: null exactly when the field has no write, planned or done. A dry run
   * writes nothing, yet its rows keep the provenance a fill would use (with `wrote` false), so the panel shows where
   * each value would come from; a write the frame refused or could not make (settleRow's blocked and not-written) is
   * null again.
   */
  provenance: Provenance | null;
  matcherStage: MatcherStage;
  confidence: number;
  reason: ReasonCode;
  wrote: boolean;
  verification: 'verified' | 'mismatch' | 'not-checked' | 'not-applicable';
  needsUserAction: boolean;
  /**
   * Suggestions by index and score only; the panel asks the frame for their labels when a row is expanded.
   * `userEdited`: the person changed this field with their own (trusted) input after the run left it flagged, so the
   * review may offer "Save my answer" (Requirement F; the content runtime sets it, Phase 6 wave 2). Never a value.
   * `filledByYou` (v3 Phase 3): the person's own input left an answer in a field the run left for them, so the review's
   * lists show it filled at once, as Jobright's flip; a flag, never the answer.
   */
  detail?: { suggestions?: Array<{ index: number; score: number }>; revealedBy?: BaseKey; userEdited?: true;
    filledByYou?: true; letterLength?: { length: number; limit: number } };
}
