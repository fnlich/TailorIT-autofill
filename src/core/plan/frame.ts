/*
 * planFrame: one plan/request in the core (docs/ARCHITECTURE.md "What the worker does"; docs/design/core.md §10.1's
 * pass, for one frame's fields). For each field: the honeypot and label checks, resolve (resolver/resolve.ts), match
 * the value onto the field's options (matchOne), plan the write in the shape the field's kind takes, pass it through
 * guardWrite, and give the field a row. The answer holds the values for this frame's own fields only, never the
 * profile.
 * - The LLM steps (Phase 4), each only while its setting is on: a field nothing classified, screened first
 *   (classify.ts), and a single answer the cascade hands to the tiebreak, wait for the LLM. Such a field is in
 *   `awaiting`, with its question in `ask` and the row that stands until the answer (blank, flagged). The worker asks,
 *   and plans the field again with the run's answers (`ai`): a classification decides its category (at most 0.70,
 *   always flagged), a verdict completes its match (completeTiebreak). A valid pick is written as an llm-pick naming
 *   its task, the candidate and the hash of the option's clean text as sent, at 0.75 at most, always flagged; the frame
 *   checks that text before it writes (llmPickStillValid). A set's values and a typeahead's results never go to the
 *   LLM, and neither does a tie whose pick could not reach the flag band (a field only the LLM classified, at 0.70).
 *   A list the widget read only in part (optionsPartial) never goes to the LLM either.
 * - The request carries the frame's whole scan and the keys this pass plans (planKeys; every spec without them). Only
 *   those are resolved, written and rowed, and only they can ask for the sensitive part; every spec is read for what
 *   the planner sees across the frame, so a phone planned again alone still knows the code select beside it (the
 *   Phase 3 review, LC-2).
 * - Rows never carry a value or an option label. A field with a write gets the row its fill produces when the value
 *   reads back as planned (wrote false, verification 'not-checked'); the content script settles it after the fill
 *   (settle.ts). A dry run returns the rows and no write.
 * - A text longer than the field's maxLength is never cut: a place takes its shorter form ("City, ST"), and
 *   (2026-12-15) a role's description may drop whole trailing lines, keeping its paragraph and leading bullets
 *   (resolver/values.ts descriptionForms), never a line cut; with no form that fits, the field is flagged
 *   maxlength-exceeded. 2026-12-15: a maxLength counts UTF-16 code units, as the browser and the filler count it.
 * - What the field already holds is read first. A value equal to the plan is left alone (already-correct); a page's
 *   own value in a structured field is overwritten and flagged (prefill-conflict), and in a box of prose kept and
 *   flagged (prefill-kept); a box the plan would not tick is never unticked (unexpected-selection). A phone the page
 *   shows in its national form while a country control in its section shows the number's dial code holds the
 *   planned number (format.ts phoneShownNationally): Greenhouse draws "+1 512 555 0188" as "(512) 555-0188" once a
 *   country is chosen beside it, and the number is never typed again with its code (the code would show twice).
 * - A field no visible label names gets no write: with no label at all it is skipped (it may be no question at all),
 *   and one named only by a label nobody sees (an aria-label whose words are not beside it) is flagged, both with the
 *   frame guard's reason, no-visible-label.
 * - While the sensitive part is not loaded, a field that needs it makes the whole answer needsSensitive, with nothing
 *   else in it: the worker fetches the part once and plans again. Only a field that could be written asks: never a
 *   honeypot, a disabled control or a field no visible label names.
 * - An options write carries each chosen option's clean label beside its index, from the prepared options.
 * - A remote typeahead (Phase 4) gets its queries; once the frame has typed one and read what it showed, it sends the
 *   field again with those results as its options, and one of them is chosen only in the fill band (§4.11). A
 *   typeahead that already shows the school is left alone; one showing another answer is searched, flagged.
 * - The canaries scanned for are the frame's and any its fields' own labels carry; only the frame's that equal no
 *   profile value may be kept in RunState (persistableCanaries).
 * - Repeatable sections (Phase 5): for each section the request names, each block gets its profile entry first
 *   (steps/blocks.ts: a block the site prefilled is matched to the entry it holds, the rest in order), and the resolver
 *   fills the block from that entry, not from the one its place names. The answer gives the frame the section's entry
 *   count, each block's entry and its current-job flag, for its Add clicks and "I currently work here".
 * - Phase 6: the person's saved answers apply by their exact key (resolver/saved.ts), a free-text one only for the
 *   company PlanInput.company names, and never to a field the classify screen withholds (resolve.ts, T6-1). With
 *   settings.llm.drafts on (never in a dry run), a free-text question no saved answer fills waits for a draft
 *   (drafts.ts: `ask.drafts`), unless it sits in an EEO, legal or sensitive context (its screen, the question that
 *   revealed it by PlanInput.revealEdges, its section's, the one it follows up: E2); the run's draft, once in
 *   (`ai.drafts`), is written as an llm-draft through guardWrite, and a discarded or over-long one leaves the field
 *   flagged with its reason. The writes' matches the accepted-match cache may take once accepted are
 *   `cacheCandidates`, and the cache entries a match found stale `cacheDrops`: both for the worker, never for the
 *   frame.
 * - The owner's amendments (docs/SPEC-AMENDMENTS.md, "fill everything"): a draft is accepted as written
 *   (llm-draft-written, verified, nothing asked of the person) unless settings.llm.confirmDrafts keeps the Phase 6
 *   confirmation. With settings.llm.answers on (never in a dry run), a question nothing else settled, and no tiebreak
 *   or classification waits on, waits for TailorIT's answer (answers.ts: `ask.answers`); the run's answer, once in
 *   (`ai.answers`), is written as an llm-pick of one of the field's own options (its hash checked against the option
 *   now) or an llm-answer text, through guardWrite, verified and needing nothing of the person: `ai-guess` when it
 *   rests on nothing, else llm-answer-written. A run that fills from the profile only (PlanInput.noAi: the posting
 *   forbids AI), or a frame whose scan holds an "I did not use AI" attestation (unless the person's setting is to use
 *   the AI anyway: `aiAttestation` then tells the frame), asks the LLM nothing at all: a question only a draft or an
 *   answer could fill is left flagged with ai-off-for-posting. PlanInput.posting gives the lookup's company and
 *   location: "Have you worked here before?" and interpretation 1's country.
 *   A lazy list such an answer would fill is rowed waiting-for-options, so the loop reads it and the next pass asks with
 *   its options (answers.ts answerWaitsForOptions). Only a real "I did not use AI" statement makes the frame
 *   profile-only; a consent that only names AI is never ticked, and switches nothing (the Phase E review, M5, M7). An
 *   AI pick of a basis-of-right-to-work option the person's own answers deny is refused (llm-pick-rejected,
 *   policy.ts basisPickContradicts): a guess never overrules them.
 * - Edit with AI: `aiEditable` names the planned text boxes the page may offer the button on (drafts.ts
 *   aiEditableField; never in a dry run, a profile-only run, or with settings.llm.drafts off). A request with
 *   PlanInput.rewrite plans that one field: its draft is asked with what it holds now (unless that names a sensitive
 *   answer or a contact detail: drafts.ts rewriteItemOf), and written over it once in.
 * - 2026-12-09 (the owner's D1 and D1b, "TailorIT's AI decides the expected-salary figure"; "pay goes to the AI only
 *   once v20 is accepted"): where the person allows it (PlanInput.payToAi, AI answers on with the `all` scope, the AI
 *   allowed for the frame, no dry run), an expected salary is asked of TailorIT's AI whatever the profile holds, with
 *   its pay context (answers.ts AnswerItem.pay: the target range, the years of experience from the work history, the
 *   posted range and required years, the setting, the field's period and currency), and waits for it with nothing
 *   written. Its figure is bound by D1 and written in the box's shape (resolver/pay.ts payAnswerText: into the posted
 *   range while the person keeps within it, else into the target range), the llm-answer origin kept; a band list takes
 *   the AI's band unless it lies wholly outside those bounds, then the band holding the bound it passed (bandPassed).
 *   Without the AI, or when it gives no figure, the profile's minimum clamped the same way (values.ts), else the lead's
 *   L1: the posted minimum while the person keeps within the posted range. A text box asking a range or one of its
 *   ends keeps the profile's own range; one with nothing to place a figure by in its currency is asked by its words
 *   alone, as before, and that answer's one figure is bound by D1 too. Current pay is never asked (D13).
 * - Save my answer (T6-1): `savable` names the planned fields whose answer the person may save, so the frame offers
 *   Save my answer on those only: a class whose saved answers are not 'never', a kind a saved answer can fill, and a
 *   question the classify screen lets through. Every other planned field, and any field no plan named, offers none.
 *   2026-12-15 (review): nor the person's skills or a role's description, which the run's resume alone answers
 *   (categories.ts RESUME_ONLY_CATEGORIES): the resolver never reads a saved answer for them. 2026-12-16 (review; the
 *   lead's D1b): nor any field whose answer rests on the run's resume (resolver/submitted.ts restsOnResume: a skill
 *   question by its words, a box of text the rules do not read in a job's entry), so the content script never marks
 *   it edited by the person nor reads its answer for TailorIT.
 * - Cover letters (Phase G; planCoverLetter): a cover-letter upload waits for the run's letter (`coverLetter`, never
 *   `awaiting`) until the worker has asked TailorIT, TailorIT's AI allowed to write it only where it may write any
 *   answer and never in a dry run; once ready (PlanInput.coverLetter) it is the profile's own document, planned and
 *   guarded as an upload, marked as the AI's when TailorIT's AI wrote it (during the run, or before it and never
 *   edited since). 2026-12-11 (the owner): under the person's cover-letter setting "Only when the application
 *   requires it" (PlanInput.lettersOnlyWhenRequired), a cover-letter upload or text box the form leaves optional is
 *   left empty (optionalLetter): nothing is waited for, asked or written for it.
 */
import { accepts, COVER_LETTER_FILE } from '../accept';
import {
  FLAG_AT, LABEL_RULE_CONFIDENCE, LLM_ANSWER, LLM_DRAFT, MATCH_LLM_PICK, TIEBREAK_LABEL_MAX, VALUE_DERIVED,
} from '../confidence';
import type { MatcherStage } from '../enums';
import { extractCanaries, persistableCanaries, profileIndex } from '../guard/canary';
import { checkHoneypot, llmMaySeeLabel } from '../guard/honeypot';
import { cutInjected } from '../guard/injected';
import { tripwireHits } from '../guard/tripwire';
import { guardWrite, type GuardContext, type WriteSubject } from '../guard/write';
import { coverAllowedFor } from '../guard/markAll';
import { cacheEntryFor } from '../matcher/cache';
import { noMatch, matchOne } from '../matcher/cascade';
import { matchPlace, matchStreet } from '../matcher/place';
import { otherBesideSchoolCompanion, settleSchoolCompanions, settleSecondaryPhones } from './neighbours';
import { completeTiebreak } from '../matcher/tiebreak';
import { dialCodeOf } from '../matcher/dialCode';
import { chooseable, prepareOptions } from '../matcher/prepare';
import { noMatchOtherMatch, otherMatch } from '../matcher/other';
import type { MatchInput, PreparedOptions, TiebreakItem } from '../matcher/types';
import { parseSelectionHints, selectionLimits } from '../multiselect/hints';
import { planMultiSelect, type MultiSelectValue } from '../multiselect/plan';
import { NOTE_REASONS, type Choice } from '../resolver/candidate';
import { phoneShownNationally } from '../resolver/format';
import { classifiable, classifyItemOf, isWorkAuthCategory, judgeClassification, loneBoxJudgeable, mapServerCategory,
  mayAskScreening, NORMALIZED_CLOSED_CATEGORIES, SCREENED, screenForClassify, settledByCategory, workAuthShownIn,
  type ClassifyItem, type ClassifyVerdict, type LlmClassification } from '../resolver/classify';
import { namesAnotherPerson, SIGNATURE_CONTEXT, typedNameAsSignature } from '../resolver/classifyRules';
import { referenceField, UNRECOGNISED_FIELD_RULES } from '../resolver/labelRules';
import { actionFor, classifyField, resolveField, type FieldClassification, type ResolvedField, type Shaped } from
  '../resolver/resolve';
import { planRepeatables } from '../steps/blocks';
import { sectionKey } from '../text/keys';
import { normalize, normalizeLabel } from '../text/normalize';
import { sha256Hex } from '../text/sha256';
import { asUntrusted } from '../text/untrusted';
import type { FieldKey, FieldSpec } from '../types/field';
import type { FillResult, PlannedWrite, ReasonCode } from '../types/fill';
import type { FieldCategory, PolicyClass, ValueOrigin, VocabDomain, WriteValue } from '../types/intent';
import { fillsWhen, type PlatformFillChoices } from '../types/settings';
import { intendedDecline } from '../matcher/intended';
import type { Match, MatchFlag, Resolution } from '../types/match';
import type { UntrustedText, VisibleText } from '../types/text';
import { ABOUT_OTHERS_CATEGORIES, GUESS_ONLY_CATEGORIES, PERSONAL_DETAIL_CATEGORIES, policyClassOf, takesSavedAnswers }
  from '../resolver/categories';
import {
  convertPay, isPayPeriod, PAY_YEARS_MAX, payAnswerText, payAskOf, payBasisOf, payBoundsOf, payBoxAsk, payFrameOf,
  postedPeriodOf, type AnyPayPeriod, type PayContext, type PayFit, type PayFrame, type PlacedPay, type PostedPay,
} from '../resolver/pay';
import { restsOnResume } from '../resolver/submitted';
import { isRoleDescription, yearsOfExperience } from '../resolver/values';
import { parseRange } from '../matcher/range';
import type { AutofillPayContext, AutofillPayRange } from '../../contract/tailorit';
import type { Salary } from '../types/profile';
import { basisPickContradicts, postingCountryOf, type LegalContext } from '../resolver/policy';
import { RESUME_MIME_TYPES, uploadName, withCoverLetter } from '../profile/canonicalize';
import { answerItemOf, answerRefusal, answerText, answerWaitsForOptions, type AnswerItem, type AnswerVerdict }
  from './answers';
import { holdsNoAiAttestation } from './attestation';
import { noMatchMode, noMatchOtherAllowed, REFERRAL_LISTS } from './noMatch';
import {
  answerWords, antecedentOf, conditionHolds, conditionOf, conditionOpposed, followUpLabel, notApplicableOption,
} from './conditional';
import { settleDeclineBoxes } from './eeoDeclineBox';
import {
  aiEditableField, draftItemOf, draftRefusal, draftText, rewriteItemOf, type DraftContext, type DraftItem,
  type DraftVerdict,
} from './drafts';
import type { CacheCandidate, CoverLetterState, PlanInput, PlanOutput } from './types';

/** 2026-12-13: the rule a lone box no rule reads is classified by (unrecognised consent). */
const UNRECOGNISED_BOX_RULE = UNRECOGNISED_FIELD_RULES.checkbox!.id;
/** 2026-12-14 (`screening`): the rule that hands a question to the person for its sensitive words alone. */
const SENSITIVE_TOPIC_RULE = 'label.sensitive-topic';

/** The match of a write with no options to choose from (text, a box, a date, a file, queries). */
const NOT_APPLICABLE: Match = { stage: 'not-applicable', optionIndex: null, rule: null, confidence: 1, flags: [],
  suggestions: [], reason: 'ok' };

/** Confidences are rounded to this many decimals, so float noise never moves a value across a threshold. */
const round = (value: number) => Math.round(value * 1e6) / 1e6;
/** 2026-12-15: a text's length as a box's maxLength counts it: UTF-16 code units, as the browser and the filler
 *  (dom/fillers/text.ts) count it, so an emoji counts two; never its code points, by which a text the box refuses
 *  passed the plan. */
const boxLength = (text: string) => text.length;

/** The weakest stage first: a set's row shows the least certain stage of its added options. */
const STAGE_TRUST: readonly MatcherStage[] = ['llm', 'other', 'fuzzy', 'cache', 'alias', 'exact', 'not-applicable', 'none'];

/** The classes whose set of values is one answer, written whole or not at all (the review, CORE-4). */
const WHOLE_ANSWER_CLASSES: readonly PolicyClass[] = ['eeo', 'legal', 'sensitive'];

/** The stages that may choose from a list read only in part (FieldSpec.optionsPartial, the Phase 4 review, R9): the
 *  value itself or one of its known spellings. A loose (fuzzy), Other or LLM choice could pass over the right answer
 *  past what was read. */
const PARTIAL_LIST_STAGES: ReadonlySet<MatcherStage> = new Set<MatcherStage>(['exact', 'alias', 'cache']);

/** The match flags the design always shows the person (§4.3, §4.4, §4.9, §4.12): an ignored `other` bracket only
 *  lowers the confidence. */
const FORCING_FLAGS: ReadonlySet<MatchFlag> = new Set<MatchFlag>(['injected-label', 'ambiguous-abbreviation',
  'level-fallback', 'same-entity-duplicates', 'small-margin']);

/** A row with nothing written. v4 (the owner, 2026-11-07: "Never flag to the user"): its status and needsUserAction stay
 *  the core's own word on the row (the Guard's, the loop's, the trap specs'); whether it asks anything of the person is
 *  shared/report.ts needsPerson's alone: a hard-rule stop only. */
function rowWithout(spec: FieldSpec, category: FieldCategory, status: FillResult['status'], reason: ReasonCode,
  confidence: number, match?: Match): FillResult {
  const options = spec.options === 'lazy' || spec.options.length > 0;
  const suggestions = match?.suggestions ?? [];
  return {
    key: spec.key, label: spec.label, kind: spec.kind, category, section: sectionKey(spec.section), required: spec.required,
    status, provenance: null, matcherStage: match?.stage ?? (options ? 'none' : 'not-applicable'),
    confidence: round(confidence), reason, wrote: false, verification: 'not-applicable',
    needsUserAction: status === 'flagged' || status === 'blocked',
    ...(suggestions.length > 0 ? { detail: { suggestions } } : {}),
  };
}

// ── behaviour review 2026-11-06 (M2): the owner's setting "Résumé already on the page" ──
/** Whether the person's résumé goes into a résumé field the page already shows holding a file (CurrentValue `held`:
 *  Adapter.uploadHeld, not a file in the input itself): only under "Upload mine again" (settings.modes.resumeOnPage
 *  'upload'); under Keep it (the default) the page's file stays, flagged prefill-kept. The integration of 2026-11-06,
 *  the duplicate guard: not even then while the page shows a file named as the person's chosen résumé (showsResume),
 *  which stays, flagged prefill-kept, since their résumé is on the page already. Workday's drop zone takes several
 *  files, so an upload puts the résumé in beside the page's file, and each later fill would put it in once more. A
 *  field showing only files of other names is replaced as the setting says. */
function uploadsHeldResume(spec: FieldSpec, category: FieldCategory, input: PlanInput): boolean {
  const { current } = spec;
  return category === 'file.resume' && current.kind === 'files' && current.held === true
    && input.settings.modes.resumeOnPage === 'upload' && !showsResume(current.names, input.profile.resume);
}

/** Whether a field's shown file names (CurrentValue `names`, Adapter.uploadHeldNames) include the person's chosen
 *  résumé's: its name as TailorIT holds it, or as the run uploads it (uploadName: a run's own earlier upload shows
 *  under that one). A run of spaces counts as one, and nothing else is loosened: the name is the page's, exactly. */
function showsResume(names: readonly string[] | undefined, resume: PlanInput['profile']['resume']): boolean {
  if (names === undefined || resume === undefined) return false;
  const spaced = (name: string) => name.replace(/\s+/g, ' ').trim();
  const kind = resume.mime === RESUME_MIME_TYPES.pdf ? 'pdf' : resume.mime === RESUME_MIME_TYPES.docx ? 'docx' : null;
  const mine = new Set([resume.fileName, ...(kind === null ? [] : [uploadName(resume.fileName, kind)])].map(spaced));
  mine.delete('');
  return names.some((name) => mine.has(spaced(name)));
}
// ── end behaviour review (M2) ──

/** jr6 RULES R4 (ICIMS-23): the platforms whose held résumé's input a person reaches only through a replace control the
 *  extension never presses (iCIMS's "Replace Resume", button#PortalProfileFields.Resume_Button, the hidden input's
 *  visible control: the iCIMS package's uploadWidgets; pressing it waits on owner question 2). Workday's drop zone takes
 *  a file beside the one it holds, so its held résumé is uploaded again under "Upload mine again", as before. */
const REPLACED_ONLY_BY_CONTROL: ReadonlySet<FieldSpec['platform']> = new Set<FieldSpec['platform']>(['icims']);

/** jr6 RULES R4 (ICIMS-23, FIXPLAN §6.3 item 64): whether a held résumé's input is not visible itself, only its
 *  replace control (REPLACED_ONLY_BY_CONTROL): it is never written. */
function behindReplaceControl(spec: FieldSpec): boolean {
  return spec.visibility === 'hidden-file-with-visible-control' && REPLACED_ONLY_BY_CONTROL.has(spec.platform);
}

/** jr6 RULES R4 (U-17): the origin of a place written in its shorter form: the profile's place, composed. 2026-12-15:
 *  a role's description keeps its own (undefined): its shorter form is its leading whole lines, as written. */
function shortPlaceOrigin(origin: ValueOrigin | null): ValueOrigin | undefined {
  if (isRoleDescription(origin)) return undefined;
  return origin?.provenance === 'profile' ? { ...origin, transform: 'location.compose' } : undefined;
}

/** The status of a field the Guard keeps from being written: a honeypot is blocked; a field with no label at all is
 *  skipped, since it may be no question at all; one named only by a label nobody sees is flagged, since it names a
 *  question the person may want to answer. */
function refusedStatus(spec: FieldSpec, reason: ReasonCode): FillResult['status'] {
  if (reason !== 'no-visible-label') return 'blocked';
  return spec.labelSource === 'none' ? 'skipped' : 'flagged';
}

/** The row of a resolution that writes nothing. */
function rowOfResolution(spec: FieldSpec, resolution: Resolution): FillResult {
  const status: FillResult['status'] = resolution.reason === 'tripwire-in-label' ? 'blocked'
    : resolution.action === 'skip' ? 'skipped' : 'flagged';
  return rowWithout(spec, resolution.category, status, resolution.reason, resolution.confidence);
}

/** The dial codes the frame's country controls show now, by section: a phone's country or a country, chosen (a phone
 *  country picker's "Canada +1", or its "+1" alone) or typed. */
function phoneCodesShown(classified: ReadonlyArray<{ spec: FieldSpec; classification: FieldClassification }>):
  Map<string, Set<string>> {
  const codes = new Map<string, Set<string>>();
  for (const { spec, classification } of classified) {
    const category = categoryOf(classification);
    if (category !== 'contact.phoneCountry' && category !== 'address.country') continue;
    const shown = spec.current.kind === 'selected' ? spec.current.labels
      : spec.current.kind === 'text' ? [spec.current.text] : [];
    for (const label of shown) {
      const code = dialCodeOf(cutInjected(label).clean);
      if (code === null) continue;
      const section = sectionKey(spec.section);
      codes.set(section, (codes.get(section) ?? new Set<string>()).add(code));
    }
  }
  return codes;
}

/** Two texts the field would show alike: digits for a phone, case for an email or a link, spaces and case for the
 *  rest. */
function sameText(category: FieldCategory, a: string, b: string): boolean {
  if (category === 'contact.phone') return a.replace(/\D/g, '') === b.replace(/\D/g, '');
  const tidy = (text: string) => text.replace(/\s+/g, ' ').trim().toLowerCase();
  return tidy(a) === tidy(b);
}

/** The usable options a field has selected now, by index: their own selected flags, and the labels the scan read as
 *  selected (chips). A placeholder ("Select...") a native select shows by default is no selection. */
function selectedIndices(spec: FieldSpec, prepared: PreparedOptions): Set<number> {
  const labels = spec.current.kind === 'selected'
    ? new Set(spec.current.labels.map((label) => cutInjected(label).clean.trim().toLowerCase())) : new Set<string>();
  return new Set(prepared.list.filter((option) => !option.unusable && (option.selected
    || (option.clean !== '' && labels.has(option.clean.trim().toLowerCase())))).map((option) => option.index));
}

/** What the planner knows of the run, for one field, and what it gathers across the frame. */
interface FieldPlanContext {
  input: PlanInput;
  guard: GuardContext;
  /** Cache entries a match found stale (matchOne's cacheDrop), for the worker to delete. */
  drops: Set<string>;
  /** What a legal question's country may come from besides its words (interpretation 1, the posting's country), for
   *  the check of an AI pick against the person's own answers (basisPickContradicts). */
  legal: LegalContext;
  /** The dial codes the frame's country controls show now ("Canada +1": "1"), by section (phoneCodesShown). */
  phoneCodes: ReadonlyMap<string, ReadonlySet<string>>;
  /** jr6 RULES (WD-07): the profile entry each block of an assigned repeatable section is filled from. */
  blockEntries: Readonly<Partial<Record<string, readonly (number | null)[]>>>;
}

/** jr6 RULES (WD-07, fixtures s2-exelixis-my-experience after Workday's résumé parse): whether a field sits in a block
 *  the run assigned an entry and its value is that entry's own (the profile's path under `experience[n]` or
 *  `education[n]`): a box of prose there (Role Description) holds the parse's text of perhaps another job, which the
 *  profile's replaces. */
function fromAssignedBlock(spec: FieldSpec, resolution: Resolution, ctx: FieldPlanContext): boolean {
  const { block, id } = spec.section;
  const entry = block === undefined ? undefined : ctx.blockEntries[id]?.[block];
  const origin = resolution.origin;
  return entry !== undefined && entry !== null && origin?.provenance === 'profile'
    && (origin.path === `${id}[${entry}]` || origin.path.startsWith(`${id}[${entry}].`));
}

/** A field's write before the Guard: its value, its match, a reason it must be flagged for, if any, and the origin
 *  when it is not the resolution's (the LLM's pick). */
interface Planned {
  value: WriteValue;
  match: Match;
  flag?: ReasonCode;
  multi?: WriteSubject['multi'];
  origin?: ValueOrigin;
  /** The matches the worker may cache once the write is accepted (Phase 6). */
  cache?: CacheCandidate[];
}

/** A field that waits for the LLM's tiebreak: its question, and the row that stands until the answer comes. */
interface Asked {
  asked: TiebreakItem;
  row: FillResult;
}

/** What matching one value of a single-answer field gave, the LLM allowed: a match (with the llm-pick origin when the
 *  LLM chose), a wait for options, or a question for the LLM and the match that stands until it answers. */
type Matched =
  | { kind: 'match'; match: Match; origin?: ValueOrigin }
  | { kind: 'waiting' }
  | { kind: 'ask'; item: TiebreakItem; fallback: Match };

/** The input matchOne reads for one of the field's values. */
function matchInputOf(spec: FieldSpec, resolution: Resolution, choice: Choice, options: PreparedOptions,
  valueRef?: string): MatchInput {
  return {
    key: spec.key,
    ...(valueRef !== undefined ? { valueRef } : {}),
    platform: spec.platform,
    labelKey: normalizeLabel(spec.label),
    // A label known only from aria-label (or none) never reaches an LLM.
    fieldLabel: llmMaySeeLabel(spec.labelSource) ? asUntrusted(spec.label as VisibleText, TIEBREAK_LABEL_MAX)
      : '' as UntrustedText,
    optionSetHash: spec.optionSetHash,
    policy: resolution.policy,
    intended: choice.intended,
    options,
    ...(choice.degreeField ? { degreeField: choice.degreeField } : {}),
    ...(choice.hispanicLatino !== undefined ? { hispanicLatino: choice.hispanicLatino } : {}),
  };
}

/** Whether a valid pick could be written at all: the field's own confidence times a pick's (0.75) reaches the flag
 *  band. A field only the LLM classified (0.70) never does, so its tie is never asked about: the answer could only
 *  leave it blank (the Phase 4 review, R6). */
function pickCouldFill(resolution: Resolution): boolean {
  return round(resolution.confidence * MATCH_LLM_PICK) >= FLAG_AT;
}

/** One value's match, the LLM off: a field the LLM would be asked about falls back to Other or blank. A set's values
 *  and a typeahead's results never go to the LLM (a pick's provenance names one option, and a search chooses only in
 *  the fill band, which a pick never reaches). */
function matchValue(input: MatchInput, ctx: FieldPlanContext): Match | 'waiting' {
  const outcome = matchOne(input, { vocab: ctx.input.vocab, llm: false, ...(ctx.input.cache ? { cache: ctx.input.cache }
    : {}) });
  if ('cacheDrop' in outcome && outcome.cacheDrop !== undefined) ctx.drops.add(outcome.cacheDrop);
  if (outcome.done) return outcome.match;
  return 'waiting' in outcome ? 'waiting' : outcome.partial.fallback;
}

/** A place's match where the text stages chose nothing (Choice.place, matcher/place.ts): the options read as places,
 *  so a location search's "Austin, Texas, United States" is the person's "Austin, TX". The text stages' answer stands
 *  when the places give none either, unless they found several (ambiguous-options). */
function orPlace(match: Match, choice: Choice, options: PreparedOptions, ctx: FieldPlanContext): Match {
  // jr6 RULES R3 (O2): an address line's or a postal code's results, read by what they start with (Choice.street).
  if (match.stage === 'none' && choice.street !== undefined) {
    const street = matchStreet(choice.street, options);
    if (street.stage !== 'none' || street.reason === 'ambiguous-options') return street;
  }
  if (match.stage !== 'none' || choice.place === undefined) return match;
  const placed = matchPlace(choice.place, options, ctx.input.vocab);
  return placed.stage !== 'none' || placed.reason === 'ambiguous-options' ? placed : match;
}

/**
 * A single answer's match with the LLM tiebreak allowed (settings.llm.tiebreak; the domain and the policy class decide
 * the rest: matchOne's stage plan). A field the cascade hands to the LLM completes with the run's verdict for its
 * item (completeTiebreak, which refuses a verdict of another item or a changed label), else waits for one. A valid
 * pick is written as an llm-pick: the task, the candidate and the hash of the option's clean text as sent.
 */
function matchChoice(input: MatchInput, ctx: FieldPlanContext): Matched {
  const llm = ctx.input.settings.llm.tiebreak;
  const outcome = matchOne(input, { vocab: ctx.input.vocab, llm, ...(ctx.input.cache ? { cache: ctx.input.cache }
    : {}) });
  if ('cacheDrop' in outcome && outcome.cacheDrop !== undefined) ctx.drops.add(outcome.cacheDrop);
  if (outcome.done) return { kind: 'match', match: outcome.match };
  if ('waiting' in outcome) return { kind: 'waiting' };
  const answered = ctx.input.ai?.verdicts.get(outcome.tiebreak.id);
  if (answered === undefined) return { kind: 'ask', item: outcome.tiebreak, fallback: outcome.partial.fallback };
  const { verdict, taskId } = answered;
  const match = completeTiebreak(outcome.partial, verdict);
  if (match.stage !== 'llm' || verdict.picked === null || verdict.labelHash === null) return { kind: 'match', match };
  return { kind: 'match', match,
    origin: { provenance: 'llm-pick', taskId, pickedCandidate: verdict.picked, labelHash: verdict.labelHash } };
}

// s2 core-gh (decision 12; the eeo study's §2A.3: s2-pie-eeo-6's Male / Female / Decline To Self Identify for a
// non-binary person) ──────────────────────────────────────────────────────────────────────────────────────────────

/** Why a match found no option the value is: then an EEO answer may be one the list does not offer. */
const NOT_OFFERED_REASONS: ReadonlySet<ReasonCode> = new Set<ReasonCode>(['no-match', 'distinctive-token-mismatch',
  'partial-multi-select']);
const NOT_OFFERED: ValueOrigin = { provenance: 'rule', ruleId: 'eeo.not-offered' };

/** The list's own decline option for a self-identification answer it does not offer (the person's explicit answer, a
 *  list read whole), as eeo.not-offered; null where there is none, or for any other field. jr6 RULES (JZ-6, JazzHR's
 *  ", not Hispanic or Latino" races): only a list whose every answer the vocabulary understood, none of them the
 *  person's own answers (`choices`), does not offer it; a list with an option the matcher could not read, or one that
 *  names the person's answer under a qualifier the profile cannot settle (a race with no Hispanic answer), is no-match,
 *  flagged for the person, never declined. */
function declineInstead(spec: FieldSpec, resolution: Resolution, choice: Choice, ctx: FieldPlanContext,
  choices: readonly Choice[] = [choice]): { index: number; clean: string; match: Match } | null {
  if (resolution.policy !== 'eeo' || resolution.origin?.provenance !== 'profile' || spec.options === 'lazy'
    || spec.optionsPartial === true) return null;
  const decline: Choice = { intended: intendedDecline(choice.domain as VocabDomain), domain: choice.domain };
  const prepared = prepareOptions(spec.options, decline.domain, ctx.input.vocab);
  const answers = prepared.list.filter((option) => !option.unusable && !option.disabled && !option.decline
    && !option.other && !option.exclusive);
  const own = choices.flatMap((each) => (each.intended.kind === 'entity' && each.intended.id !== null
    ? [each.intended.id] : []));
  if (answers.some((option) => option.entityIds.length === 0)
    || answers.some((option) => option.entityIds.some((id) => own.includes(id)))) return null;
  const found = matchValue(matchInputOf(spec, resolution, decline, prepared), ctx);
  if (found === 'waiting' || found.stage === 'none' || found.optionIndex === null) return null;
  const option = prepared.list.find((candidate) => candidate.index === found.optionIndex);
  return option === undefined || option.disabled ? null : { index: option.index, clean: option.clean, match: found };
}

// s2 core-gh end

/** A row with nothing written, for the field being planned. */
type Blank = (status: FillResult['status'], reason: ReasonCode, match?: Match) => FillResult;

/** The cache entry a match would give once accepted, as a candidate for this field (cacheEntryFor: never an LLM pick
 *  the person did not confirm, an Other choice, or a field outside the open classes). */
function candidateOf(spec: FieldSpec, input: MatchInput, match: Match): CacheCandidate[] {
  const found = cacheEntryFor(input, match, 'run-complete', 0);
  if (found === null) return [];
  const { label, stage, confidence } = found.entry;
  return [{ fieldKey: spec.key, cacheKey: found.key, entry: { label, stage, confidence } }];
}

// ── v4 (drop): candidate answers typed into a long list, and a search's results chosen in the fill band ──────────

/** Whether a match reaches the fill band with nothing that forces a flag (planField's action, `fill`): a search's
 *  results are chosen from only then (§4.11: the first result that reaches it ends the search), and a widget that
 *  already shows the value counts as already correct only then. */
function fillsWithoutDoubt(resolution: Resolution, match: Match): boolean {
  const forced = match.reason !== 'ok' || match.flags.some((item) => FORCING_FLAGS.has(item))
    || (resolution.reason !== 'ok' && !NOTE_REASONS.has(resolution.reason));
  return actionFor(round(resolution.confidence * match.confidence), forced) === 'fill';
}

/**
 * A long list's search where no option of its read is the value (the owner's words of 2026-11-07: "you can write
 * possible answer ... and choose the correct answer on dropdown. you can try multiple with possible answer"): the
 * value's candidate answers (Shaped choice.search, core/matcher/candidates.ts), which the frame types one at a time
 * into the list's own text box (content/pass.ts searchField, dom/widgets' searchesList), each query's results matched
 * again here as a search's (FieldSpec.searchResults). A widget that already shows the value is already correct; one
 * that shows another answer is searched, flagged prefill-conflict, as a remote search is. Null when the list is not
 * searched: no candidates, not a combobox, a search's own results, or a value whose own confidence cannot reach the
 * fill band (a search chooses only there).
 */
function searchInstead(spec: FieldSpec, resolution: Resolution, choice: Choice, search: readonly string[],
  ctx: FieldPlanContext, blank: Blank): Planned | FillResult | null {
  if (search.length === 0 || spec.kind !== 'combobox' || spec.searchResults === true) return null;
  if (actionFor(round(resolution.confidence), false) !== 'fill') return null;
  const planned: Planned = { value: queryValue(search, resolution, ctx), match: NOT_APPLICABLE };
  const current = spec.current;
  const shown = current.kind === 'text' ? [current.text] : current.kind === 'selected' ? current.labels : [];
  if (shown.every((text) => text.trim() === '')) return planned;
  const prepared = prepareOptions(shown.map((label, index) => ({ index, label, disabled: false, selected: false })),
    choice.domain, ctx.input.vocab);
  const plain = matchValue(matchInputOf(spec, resolution, choice, prepared), ctx);
  const match = plain === 'waiting' ? plain : orPlace(plain, choice, prepared, ctx);
  if (match !== 'waiting' && match.optionIndex !== null && fillsWithoutDoubt(resolution, match)) {
    return blank('skipped', 'already-correct');
  }
  return { ...planned, flag: 'prefill-conflict' };
}

// ── end v4 (drop) ──

// ── s2 core-wd: three styles, then the list's own "Other" or nothing (plan/noMatch.ts) ──

/** A search's query write: its candidate answers (three styles at most, core/matcher/candidates.ts), and, where the
 *  person's setting and the field allow it (noMatchOtherAllowed), the list's own "Other" searched for once they find
 *  nothing (content/pass.ts searchField). */
function queryValue(queries: readonly string[], resolution: Resolution, ctx: FieldPlanContext): WriteValue {
  return { kind: 'query', queries: [...queries],
    ...(noMatchOtherAllowed(resolution, ctx.input.settings) ? { other: true as const } : {}) };
}

/** What the list's own "Other" query showed (FieldSpec.searchOther): its one "Other" chosen, the person's own text
 *  kept for the box it may reveal (stage e's way), or nothing (no-match). Only where the planner would have asked for it
 *  (noMatchOtherAllowed: the frame's word is never taken alone), and only for a value whose own confidence reaches the
 *  fill band, as any search's. */
function planNoMatchOther(spec: FieldSpec, resolution: Resolution, choice: Choice, prepared: PreparedOptions,
  ctx: FieldPlanContext, blank: Blank): Planned | FillResult {
  if (!noMatchOtherAllowed(resolution, ctx.input.settings) || actionFor(round(resolution.confidence), false) !== 'fill') {
    return blank('flagged', 'no-match');
  }
  const display = choice.intended.kind === 'entity' ? choice.intended.display
    : choice.intended.kind === 'text' ? choice.intended.text : '';
  const match = noMatchOtherMatch(prepared, choice.freeText ?? display);
  if (match === null || match.optionIndex === null) return blank('flagged', 'no-match');
  const option = prepared.list.find((candidate) => candidate.index === match.optionIndex)!;
  return { value: { kind: 'option', index: option.index, cleanLabel: option.clean,
    ...(match.freeText !== undefined ? { freeText: match.freeText } : {}) }, match };
}

// ── end s2 core-wd ──

/** One answer chosen among a field's options (a select, a radio group, a combobox, a typeahead's results), or the row
 *  it gets instead. With `llm`, a tie may go to the LLM tiebreak: the field then waits for it (Asked). With `search`
 *  (v4, drop: a long list's candidate answers), a list with no option that is the value is searched instead
 *  (searchInstead). A search's own results (FieldSpec.searchResults) never go to the LLM, and one of them is chosen
 *  only in the fill band. */
function planChoice(spec: FieldSpec, resolution: Resolution, choice: Choice, ctx: FieldPlanContext, blank: Blank,
  llm = false, search: readonly string[] = []): Planned | Asked | FillResult {
  if (spec.options === 'lazy') return blank('flagged', 'waiting-for-options');
  const prepared = prepareOptions(spec.options, choice.domain, ctx.input.vocab);
  const input = matchInputOf(spec, resolution, choice, prepared);
  const partial = spec.optionsPartial === true;
  const searched = spec.searchResults === true;
  // s2 core-wd: the list's own "Other" query's results are read for that "Other" alone.
  if (searched && spec.searchOther === true) return planNoMatchOther(spec, resolution, choice, prepared, ctx, blank);
  let matched: Matched;
  // jr6 RULES R3 (ICIMS-19, ICIMS-20: NYU's "How did you hear about us?", uscareers | Job Fair | NYU Alumni | Other |
  // USA Job Portal, fixtures nyu-profile.frame-1): a referral list whose own "Other" may be chosen takes the source by an
  // exact or alias match only, else that "Other": never an LLM tiebreak among weak or parent-level matches. A list with
  // no "Other" of its own asks the tiebreak as before.
  const referralOther = REFERRAL_LISTS.has(resolution.category) && noMatchOtherAllowed(resolution, ctx.input.settings)
    && prepared.list.filter((option) => option.other && !option.unusable && !option.disabled).length === 1;
  // A list read only in part never goes to the LLM, nor does a search's results.
  if (llm && !partial && !searched && !referralOther) {
    matched = matchChoice(input, ctx);
  } else {
    const plain = matchValue(input, ctx);
    matched = plain === 'waiting' ? { kind: 'waiting' } : { kind: 'match', match: plain };
  }
  if (referralOther && matched.kind === 'match' && matched.match.stage === 'fuzzy') {
    const display = choice.intended.kind === 'entity' ? choice.intended.display
      : choice.intended.kind === 'text' ? choice.intended.text : '';
    const other = otherMatch(prepared, choice.freeText ?? display);
    if (other !== null) matched = { ...matched, match: other };
  }
  if (matched.kind === 'waiting') return blank('flagged', 'waiting-for-options');
  if (matched.kind === 'match') matched = { ...matched, match: orPlace(matched.match, choice, prepared, ctx) };
  // s2 core-wd: "When a list has no match: leave it empty" (settings.modes.noMatch 'leave') leaves stage e's "Other"
  // unchosen too.
  if (matched.kind === 'match' && matched.match.stage === 'other' && noMatchMode(ctx.input.settings) === 'leave') {
    matched = { ...matched, match: noMatch('no-match', matched.match.suggestions) };
  }
  // s2 core-wd: a less precise answer of the profile's (Choice.fallback: a referral source's kind, "Job board") where
  // no option is the value itself, on a list read whole or among a search's results, before any LLM tiebreak.
  if (choice.fallback !== undefined && !partial && (matched.kind === 'ask'
    || matched.match.stage === 'none' || matched.match.stage === 'other')) {
    const kind = planChoice(spec, resolution, choice.fallback, ctx, blank);
    if ('value' in kind && kind.match.stage !== 'other') return kind;
  }
  if (matched.kind === 'ask') {
    // Until the LLM answers, the field stands as the cascade left it, blank and flagged.
    return { asked: matched.item, row: blank('flagged', matched.fallback.stage === 'none' ? matched.fallback.reason
      : 'ambiguous-options', { ...matched.fallback, stage: 'none', optionIndex: null }) };
  }
  const { match, origin } = matched;
  if (partial && (match.stage === 'none' || !PARTIAL_LIST_STAGES.has(match.stage))) {
    return searchInstead(spec, resolution, choice, search, ctx, blank) ?? blank('flagged', 'options-incomplete');
  }
  if (match.stage === 'none' || match.optionIndex === null) {
    // s2 core-gh (decision 12): a self-identification answer the list does not offer is declined.
    const declined = NOT_OFFERED_REASONS.has(match.reason) ? declineInstead(spec, resolution, choice, ctx) : null;
    if (declined !== null) {
      return { value: { kind: 'option', index: declined.index, cleanLabel: declined.clean }, match: declined.match,
        origin: NOT_OFFERED };
    }
    return searchInstead(spec, resolution, choice, search, ctx, blank) ?? blank('flagged', match.reason, match);
  }
  // A search's result is chosen only in the fill band; anything less leaves it, and the frame types its next query.
  if (searched && !fillsWithoutDoubt(resolution, match)) {
    return blank('flagged', match.reason !== 'ok' ? match.reason : 'low-confidence', match);
  }
  const option = prepared.list.find((candidate) => candidate.index === match.optionIndex)!;
  const selected = selectedIndices(spec, prepared);
  if (selected.has(option.index)) return blank('skipped', 'already-correct');
  const freeText = match.freeText ?? choice.freeText;
  // A checked radio or a chosen combobox value is the page's own answer (a resume parse): the profile wins,
  // flagged. A native select always shows some option, so its selection says something only when the select has
  // a placeholder to show instead (the review, CORE-17).
  const prefilled = selected.size > 0 && (spec.kind !== 'select' || prepared.list.some((item) => item.placeholder));
  const cache = candidateOf(spec, input, match);
  return {
    value: { kind: 'option', index: option.index, cleanLabel: option.clean, ...(freeText ? { freeText } : {}) },
    match, ...(prefilled ? { flag: 'prefill-conflict' as const } : partial ? { flag: 'options-incomplete' as const } : {}),
    ...(origin ? { origin } : {}), ...(cache.length > 0 ? { cache } : {}),
  };
}

/** The planned write of a field, the row it gets instead, or the question it waits on. */
function plan(spec: FieldSpec, resolution: Resolution, shaped: Shaped, ctx: FieldPlanContext): Planned | Asked | FillResult {
  const { category } = resolution;
  const blank: Blank = (status, reason, match) =>
    rowWithout(spec, category, status, reason, resolution.confidence * (match?.confidence ?? 1), match);
  const current = spec.current;
  switch (shaped.shape) {
    case 'text': {
      const maxLength = spec.constraints.maxLength;
      // jr6 RULES R4 (U-17): a place too long for the box is written in its shorter form ("City, ST"), never cut.
      // 2026-12-15: a role's description in the longest of its forms that fits, whole lines dropped from its end.
      const over = maxLength !== undefined && boxLength(shaped.text) > maxLength;
      const fitting = over ? shaped.shorter?.find((form) => boxLength(form) <= maxLength!) : undefined;
      if (over && fitting === undefined) return blank('flagged', 'maxlength-exceeded');
      const text = fitting ?? shaped.text;
      const origin = fitting === undefined ? undefined : shortPlaceOrigin(resolution.origin);
      if (current.kind === 'text' && current.text.trim() !== '') {
        if (sameText(category, current.text, text)) return blank('skipped', 'already-correct');
        // The page drew the number nationally beside a country control that shows its dial code: it holds the number.
        const codes = category === 'contact.phone' ? ctx.phoneCodes.get(sectionKey(spec.section)) : undefined;
        if (codes !== undefined && phoneShownNationally(current.text, text, codes)) {
          return blank('skipped', 'already-correct');
        }
        // A page's own text in a box of prose is the person's to judge; in a structured field the profile wins.
        // jr6 RULES (WD-07): and so does it in a box of prose of a block the run assigned, from that block's entry.
        if (spec.kind === 'textarea' && !fromAssignedBlock(spec, resolution, ctx)) return blank('flagged', 'prefill-kept');
        return { value: { kind: 'text', text }, match: NOT_APPLICABLE, flag: 'prefill-conflict',
          ...(origin !== undefined ? { origin } : {}) };
      }
      return { value: { kind: 'text', text }, match: NOT_APPLICABLE, ...(origin !== undefined ? { origin } : {}) };
    }
    case 'date':
      if (current.kind === 'text' && current.text.trim() === shaped.iso) return blank('skipped', 'already-correct');
      return { value: { kind: 'date', iso: shaped.iso }, match: NOT_APPLICABLE,
        ...(current.kind === 'text' && current.text.trim() !== '' ? { flag: 'prefill-conflict' as const } : {}) };
    case 'file':
      // A file the field holds is kept (prefill-kept), unless it is a résumé the page shows (not the input's own file)
      // and the person chose "Résumé already on the page: Upload mine again" (uploadsHeldResume).
      if (current.kind === 'files' && current.count > 0 && !uploadsHeldResume(spec, category, ctx.input)) {
        return blank('flagged', 'prefill-kept');
      }
      // jr6 RULES R4 (ICIMS-23): one whose input sits behind a replace control is never written: the person's.
      if (uploadsHeldResume(spec, category, ctx.input) && behindReplaceControl(spec)) {
        return blank('flagged', 'resume-held-no-input');
      }
      return { value: { kind: 'file', ref: shaped.ref }, match: NOT_APPLICABLE };
    case 'check': {
      const checked = current.kind === 'checked' && current.checked;
      if (!shaped.check) return checked ? blank('flagged', 'unexpected-selection') : blank('skipped', 'already-correct');
      if (checked) return blank('skipped', 'already-correct');
      return { value: { kind: 'check' }, match: NOT_APPLICABLE };
    }
    case 'search': {
      // The results one of its queries showed, which the frame read (Phase 4, §4.11): matched as a choice. Only a match
      // in the fill band chooses one (planField); anything less leaves them unchosen, and the frame types its next
      // query.
      if (spec.options !== 'lazy' && spec.options.length > 0) {
        const chosen = planChoice(spec, resolution, shaped.choice, ctx, blank);
        return 'asked' in chosen ? chosen.row : chosen;
      }
      const search: Planned = { value: queryValue(shaped.queries, resolution, ctx), match: NOT_APPLICABLE };
      const shown = current.kind === 'text' ? [current.text] : current.kind === 'selected' ? current.labels : [];
      if (shown.length === 0 || shown.every((text) => text.trim() === '')) return search;
      // What the widget shows already: our earlier choice, or the page's own answer, which the profile replaces,
      // flagged.
      const prepared = prepareOptions(shown.map((label, index) => ({ index, label, disabled: false, selected: false })),
        shaped.choice.domain, ctx.input.vocab);
      const plain = matchValue(matchInputOf(spec, resolution, shaped.choice, prepared), ctx);
      const match = plain === 'waiting' ? plain : orPlace(plain, shaped.choice, prepared, ctx);
      const confidence = resolution.confidence * (match === 'waiting' ? 0 : match.confidence);
      if (match !== 'waiting' && match.optionIndex !== null
        && actionFor(confidence, match.flags.some((item) => FORCING_FLAGS.has(item))) === 'fill') {
        return blank('skipped', 'already-correct');
      }
      return { ...search, flag: 'prefill-conflict' };
    }
    case 'choice':
      // 2026-12-13 (the review: a county or prefix list with no certain match sent the person's county or prefix to
      // TailorIT's AI as a tiebreak; the owner's basic information: "Personal details never go to the AI"): a personal
      // detail's list is matched without the LLM, its tie left for the person.
      return planChoice(spec, resolution, shaped.choice, ctx, blank,
        pickCouldFill(resolution) && !PERSONAL_DETAIL_CATEGORIES.has(resolution.category), shaped.search);
    case 'set': {
      if (spec.options === 'lazy') return blank('flagged', 'waiting-for-options');
      const preparedBy = new Map<string, PreparedOptions>();
      const prepare = (choice: Choice) => {
        let prepared = preparedBy.get(choice.domain);
        if (!prepared) {
          prepared = prepareOptions(spec.options as Exclude<FieldSpec['options'], 'lazy'>, choice.domain,
            ctx.input.vocab);
          preparedBy.set(choice.domain, prepared);
        }
        return prepared;
      };
      const values: MultiSelectValue[] = [];
      const inputs = new Map<string, MatchInput>();
      const partial = spec.optionsPartial === true;
      for (const [order, choice] of shaped.set.entries()) {
        const ref = `v${order}`;
        const valueInput = matchInputOf(spec, resolution, choice, prepare(choice), ref);
        inputs.set(ref, valueInput);
        const found = matchValue(valueInput, ctx);
        if (found === 'waiting') return blank('flagged', 'waiting-for-options');
        // A list read only in part takes a value's exact or alias match only.
        const match = partial && !PARTIAL_LIST_STAGES.has(found.stage) ? noMatch('options-incomplete') : found;
        values.push({ ref, priority: order, order, match });
      }
      const options = prepare(shaped.set[0]!);
      const selected = selectedIndices(spec, options);
      // 2026-12-14 (the owner: "Tick them all"): the profile's days, shifts or kinds of work may tick the whole group
      // when every box matches one of them (guard/markAll.ts coverAllowedFor); every other group never.
      const multi = planMultiSelect({ options: options.list, selected, values,
        limits: selectionLimits(spec.constraints, parseSelectionHints(spec.label, spec.description)),
        coverAllowed: coverAllowedFor(resolution.origin, resolution.category) });
      // 2026-12-10 (the audit's review, A7; the owner's report, a Greenhouse gender list given "Man" and then "I don't
      // wish to answer"): a list that shows a choice its options do not name (one that hides what is chosen) holds an
      // answer the planner cannot read, so no exclusive option, a decline among them, goes in beside it.
      const heldUnread = selected.size === 0 && spec.current.kind === 'selected'
        && spec.current.labels.some((label) => label.trim() !== '');
      const addsExclusive = (indices: readonly number[]) => indices.some((index) =>
        options.list.find((option) => option.index === index)?.exclusive === true);
      if (multi.verdict === 'mark-all-aborted' || multi.verdict === 'exceeds-profile-set') {
        return blank('blocked', multi.reason);
      }
      // An EEO, legal or sensitive set is one answer: part of it states another (Asian alone for Asian and White), and
      // so does a set beside an option the page chose. It is written only when every value is selected and nothing
      // else is (the review, CORE-4).
      // s2 core-gh (decision 12, the owner's word): a self-identification list that takes several gets every option the
      // person's answers match, the rest left out ("Asian" on a list that splits it: the others kept), and the decline
      // option when it offers none of them.
      const eeoPart = resolution.policy === 'eeo' && multi.reason === 'partial-multi-select'
        && multi.extraneous.length === 0 && multi.conflicts.length === 0 && multi.skippedByMax.length === 0;
      if (eeoPart && multi.add.length === 0 && multi.keep.length === 0) {
        if (heldUnread) return blank('flagged', 'preselected-left-untouched');
        const declined = declineInstead(spec, resolution, shaped.set[0]!, ctx, shaped.set);
        if (declined !== null) return { value: { kind: 'options', indices: [declined.index], cleanLabels: [declined.clean] },
          match: declined.match, origin: NOT_OFFERED,
          multi: { profileSetSize: 1, kept: 0, exclusive: new Set(prepare(shaped.set[0]!).list
            .filter((option) => option.exclusive).map((option) => option.index)) } };
      }
      if (WHOLE_ANSWER_CLASSES.includes(resolution.policy) && multi.reason !== 'ok' && multi.reason !== 'already-correct'
        && !eeoPart) {
        return blank('flagged', multi.reason);
      }
      if (multi.add.length === 0) return blank(multi.reason === 'already-correct' || eeoPart ? 'skipped' : 'flagged',
        eeoPart ? 'already-correct' : multi.reason);
      if (heldUnread && addsExclusive(multi.add.map((item) => item.index))) {
        return blank('flagged', 'preselected-left-untouched');
      }
      const added = multi.add.map((item) => values.find((candidate) => candidate.ref === item.ref)!.match);
      const weakest = added.reduce((low, match) => (STAGE_TRUST.indexOf(match.stage) < STAGE_TRUST.indexOf(low.stage)
        ? match : low));
      const confidence = Math.min(...added.map((match) => match.confidence));
      const flags = [...new Set(added.flatMap((match) => match.flags))];
      const match: Match = { ...noMatch('ok'), stage: weakest.stage, rule: weakest.rule, confidence, flags,
        reason: added.find((candidate) => candidate.reason !== 'ok')?.reason ?? 'ok' };
      const exclusive = new Set(options.list.filter((option) => option.exclusive).map((option) => option.index));
      const cleanOf = (index: number) => options.list.find((option) => option.index === index)!.clean;
      const cache = multi.add.flatMap((item) => candidateOf(spec, inputs.get(item.ref)!,
        values.find((candidate) => candidate.ref === item.ref)!.match));
      return { value: { kind: 'options', indices: multi.add.map((item) => item.index),
        cleanLabels: multi.add.map((item) => cleanOf(item.index)), ...(multi.covers ? { coverAllowed: true as const } : {}) },
        match,
        ...(multi.reason !== 'ok' && !eeoPart ? { flag: multi.reason } : partial ? { flag: 'options-incomplete' as const }
          : {}),
        multi: { profileSetSize: shaped.set.length, kept: multi.keep.length, exclusive },
        ...(cache.length > 0 ? { cache } : {}) };
    }
  }
}

/** The origin a planned write carries: a typed query is the profile value with the typeahead.query transform. */
function originOf(resolution: Resolution, value: WriteValue): ValueOrigin {
  const origin = resolution.origin!;
  if (value.kind === 'query' && origin.provenance === 'profile') return { ...origin, transform: 'typeahead.query' };
  return origin;
}

/** A field planned: its write, if any, its row, the tiebreak it waits on, and the matches it may cache. */
interface FieldPlan {
  write?: PlannedWrite;
  row: FillResult;
  asked?: TiebreakItem;
  cache?: CacheCandidate[];
}

/**
 * A free-text field with its draft (drafts.ts): the draft written as an llm-draft through guardWrite (its canary scan
 * included), accepted as written (llm-draft-written, verified: v4, no draft waits for the person's confirmation any
 * more); or, for a draft TailorIT discarded or one past the field's cap, a flagged row with the reason, and nothing
 * written. A Guard refusal blocks it, as any write's.
 */
function planDraft(spec: FieldSpec, resolution: Resolution, verdict: DraftVerdict, ctx: FieldPlanContext): FieldPlan {
  const { category } = resolution;
  if (verdict.text === null) return { row: rowWithout(spec, category, 'flagged', verdict.why, 0) };
  // 2026-12-09 (D3): a one-line box's draft on one line (drafts.ts draftText); past the box's cap it is refused, never
  // cut.
  const text = draftText(spec, verdict.text);
  const refusal = draftRefusal(spec, text);
  if (refusal !== null) return { row: rowWithout(spec, category, 'flagged', refusal, 0) };
  const write: PlannedWrite = { key: spec.key, value: { kind: 'text', text },
    origin: { provenance: 'llm-draft', taskId: verdict.taskId, confirmedByUser: false }, match: NOT_APPLICABLE };
  const guarded = guardWrite(write, { spec, category }, ctx.guard);
  if (!guarded.ok) {
    return { row: rowWithout(spec, category, refusedStatus(spec, guarded.reason), guarded.reason, LLM_DRAFT) };
  }
  return {
    write,
    row: {
      key: spec.key, label: spec.label, kind: spec.kind, category, section: sectionKey(spec.section),
      required: spec.required, status: 'verified', provenance: 'llm-draft', matcherStage: 'not-applicable',
      confidence: LLM_DRAFT, reason: 'llm-draft-written', wrote: false, verification: 'not-checked',
      needsUserAction: false,
    },
  };
}

/** The reasons an AI answer's absence leaves an optional question skipped: the AI had none, could not be reached, or
 *  was never asked. */
const QUIET_GAPS: ReadonlySet<ReasonCode> = new Set<ReasonCode>(['llm-no-answer', 'llm-unavailable',
  'llm-disabled-for-category']);

/** The text an option's label is sent as to an LLM (the tiebreak's and the answer's), whose hash an llm-pick names. */
function sentLabelOf(label: string): string {
  return asUntrusted(cutInjected(label).clean as VisibleText, TIEBREAK_LABEL_MAX);
}

/**
 * A field with its AI answer (answers.ts): a choice written as an llm-pick of the option it names (still enabled, its
 * option set and its label's hash unchanged since it was sent), a text as an llm-answer within the field's cap, each
 * through guardWrite (its canary scan included), verified and needing nothing of the person: `ai-guess` when the answer
 * rests on nothing, else llm-answer-written. An answer TailorIT did not give, or one that no longer fits the field,
 * leaves the row planField gave (`standing`), flagged with its reason unless the field could be skipped.
 */
function planAnswer(spec: FieldSpec, resolution: Resolution, standing: FillResult, verdict: AnswerVerdict,
  ctx: FieldPlanContext): FieldPlan {
  const { category } = resolution;
  // An optional question the AI had no answer for stays skipped; any other gap, or a refused answer, is flagged.
  const left = (reason: ReasonCode): FieldPlan => ({ row: standing.status === 'skipped' && QUIET_GAPS.has(reason)
    ? standing : rowWithout(spec, category, 'flagged', reason, 0) });
  if (verdict.kind === 'none') return left(verdict.why);
  let write: PlannedWrite;
  if (verdict.kind === 'choice') {
    if (spec.options === 'lazy' || spec.optionSetHash !== verdict.optionSetHash) return left('options-changed');
    const option = spec.options.find((candidate) => candidate.index === verdict.index);
    if (option === undefined || option.disabled) return left('llm-pick-rejected');
    // 2026-12-14 (JazzHR's "-- No answer --"): only an option the answer was asked with (answers.ts choiceOptions) is
    // written; a placeholder is the list's empty state, and writing it would mark an empty field filled.
    const prepared = prepareOptions([option], 'generic', ctx.input.vocab).list[0];
    if (prepared === undefined || !chooseable(prepared)) return left('llm-pick-rejected');
    const cut = cutInjected(option.label);
    if (cut.injected || cut.clean === '' || sha256Hex(sentLabelOf(option.label)) !== verdict.labelHash) {
      return left('llm-pick-rejected');
    }
    // A basis of the right to work the person's own answers deny is never written: a guess never overrules them.
    if (basisPickContradicts(category, spec, option.index, ctx.guard.profile, ctx.input.vocab, ctx.legal)) {
      return left('llm-pick-rejected');
    }
    write = { key: spec.key, value: { kind: 'option', index: option.index, cleanLabel: cut.clean },
      origin: { provenance: 'llm-pick', taskId: verdict.taskId, pickedCandidate: option.index,
        labelHash: verdict.labelHash },
      match: { stage: 'llm', optionIndex: option.index, rule: 'llm-index', confidence: LLM_ANSWER, flags: [],
        suggestions: [], reason: 'ok' } };
  } else {
    const refusal = answerRefusal(spec, verdict.text);
    if (refusal !== null) return left(refusal);
    // A number box gets the one number the answer states ("85,000" is 85000): it drops anything else. A date input
    // takes its YYYY-MM-DD answer as a date; a text date box its answer as written, in the layout it shows.
    const text = answerText(spec, verdict.text) ?? verdict.text;
    const value: WriteValue = spec.kind === 'date' ? { kind: 'date', iso: text.trim() } : { kind: 'text', text };
    write = { key: spec.key, value, origin: { provenance: 'llm-answer', taskId: verdict.taskId, basis: verdict.basis },
      match: NOT_APPLICABLE };
  }
  const guarded = guardWrite(write, { spec, category }, ctx.guard);
  if (!guarded.ok) {
    return { row: rowWithout(spec, category, refusedStatus(spec, guarded.reason), guarded.reason, LLM_ANSWER) };
  }
  return {
    write,
    row: {
      key: spec.key, label: spec.label, kind: spec.kind, category, section: sectionKey(spec.section),
      required: spec.required, status: 'verified', provenance: write.origin.provenance, matcherStage: write.match.stage,
      // jr6 fix (revD-04): an answer in a category no résumé can settle is a guess, whatever basis it came with.
      // 2026-12-12: so is any legal answer of the AI's (what the person's own answers settle never reaches it:
      // resolve.ts), so the auto-apply agent's legal-guess rule sees it and it is never shown as a fact.
      confidence: LLM_ANSWER, reason: verdict.basis === 'guess' || GUESS_ONLY_CATEGORIES.has(category)
        || policyClassOf(category) === 'legal' ? 'ai-guess' : 'llm-answer-written', wrote: false,
      verification: 'not-checked', needsUserAction: false,
    },
  };
}

/** One field's write, if any, its row, and the tiebreak it waits on, if any. */
function planField(spec: FieldSpec, resolved: ResolvedField, ctx: FieldPlanContext): FieldPlan {
  const { resolution, shaped } = resolved;
  const honeypot = checkHoneypot(spec);
  if (!honeypot.ok) {
    return { row: rowWithout(spec, resolution.category, refusedStatus(spec, honeypot.reason), honeypot.reason, 0) };
  }
  const fills = resolution.action === 'fill' || resolution.action === 'fill-and-flag';
  if (spec.disabled || spec.readOnly) {
    // The behaviour review of 2026-11-06 (M2): the person's résumé would go in again, but the page offers no file input
    // while it shows one (ClearCompany disables its upload while a file is listed: atlas-uploads-saving).
    if (fills && shaped?.shape === 'file' && uploadsHeldResume(spec, resolution.category, ctx.input)) {
      return { row: rowWithout(spec, resolution.category, 'flagged', 'resume-held-no-input', resolution.confidence) };
    }
    return { row: rowWithout(spec, resolution.category, 'skipped', 'disabled-or-readonly', resolution.confidence) };
  }
  if (!fills || shaped === null || resolution.origin === null) return { row: rowOfResolution(spec, resolution) };

  const planned = plan(spec, resolution, shaped, ctx);
  if ('asked' in planned) return { row: planned.row, asked: planned.asked };
  if (!('value' in planned)) return { row: planned };
  const confidence = round(resolution.confidence * planned.match.confidence);
  // A note (the decline default) names how the value came without flagging it.
  const note = NOTE_REASONS.has(resolution.reason) ? resolution.reason : undefined;
  const flag = planned.flag ?? (resolution.reason !== 'ok' && note === undefined ? resolution.reason : undefined)
    ?? (planned.match.reason !== 'ok' ? planned.match.reason : undefined);
  const action = actionFor(confidence, flag !== undefined || planned.match.flags.some((item) => FORCING_FLAGS.has(item)));
  if (action === 'leave-blank') {
    return { row: rowWithout(spec, resolution.category, 'flagged', 'low-confidence', confidence, planned.match) };
  }
  // A remote typeahead chooses one of its results only in the fill band (§4.11: the first result that reaches it ends
  // the search). A weaker match, or one always flagged (an injected label's clean part), is left unchosen with its
  // reason, and the frame types its next query: blank beats wrong. v4: kept as it is, a decision of its own (the
  // search goes on to a clean result, and never takes one a page aimed at AI tools: docs/SPEC-AMENDMENTS.md §13, D2).
  // s2 core-wd: the list's own "Other", chosen once three styles found nothing (planNoMatchOther), is the person's
  // setting's decision, in the flag band by design (MATCH_NO_MATCH_OTHER).
  if (spec.kind === 'typeahead-remote' && planned.value.kind === 'option' && action !== 'fill'
    && spec.searchOther !== true) {
    return { row: rowWithout(spec, resolution.category, 'flagged', flag ?? 'low-confidence', confidence, planned.match) };
  }
  const write: PlannedWrite = { key: spec.key, value: planned.value,
    origin: planned.origin ?? originOf(resolution, planned.value), match: planned.match };
  const verdict = guardWrite(write, { spec, category: resolution.category,
    ...(planned.multi ? { multi: planned.multi } : {}) }, ctx.guard);
  if (!verdict.ok) {
    return { row: rowWithout(spec, resolution.category, refusedStatus(spec, verdict.reason), verdict.reason, confidence) };
  }
  const status: FillResult['status'] = action === 'fill' ? 'verified' : 'flagged';
  const reason: ReasonCode = flag ?? (action === 'fill-and-flag' ? 'filled-low-confidence' : note ?? 'ok');
  return {
    write,
    ...(planned.cache !== undefined ? { cache: planned.cache } : {}),
    row: {
      key: spec.key, label: spec.label, kind: spec.kind, category: resolution.category, section: sectionKey(spec.section),
      required: spec.required, status, provenance: write.origin.provenance, matcherStage: planned.match.stage,
      // A fill flagged for its confidence is still written (D2): its flag only says how it came (shared/report.ts
      // isReady counts it filled; nothing asks for the person or holds Next for it); a write that fails is flagged
      // again where it fails.
      confidence, reason, wrote: false, verification: 'not-checked', needsUserAction: false,
    },
  };
}

/** The canaries a field's own label or description carries, when a tripwire matches there. */
function labelCanaries(spec: FieldSpec): string[] {
  return [spec.label, spec.description].flatMap((text) => {
    const hits = tripwireHits(text as VisibleText);
    return hits.length === 0 ? [] : extractCanaries(text, hits);
  });
}

/** The kinds a saved answer can fill (resolver/saved.ts answerFitsKind): a typed text, a list's options, a lone box. */
const SAVABLE_KINDS: ReadonlySet<FieldSpec['kind']> = new Set<FieldSpec['kind']>(['text', 'textarea', 'select', 'radio',
  'combobox', 'checkbox-group', 'multiselect', 'checkbox']);

/** Whether the person may save their answer to a planned field (module header, T6-1): its row's class takes saved
 *  answers, its kind can hold one, and the classify screen lets its question through. 2026-12-15 (review): never the
 *  person's skills nor a role's description (categories.ts takesSavedAnswers), which the run's resume alone answers.
 *  2026-12-16 (review; the lead's D1b): nor any field whose answer rests on the run's resume by its words or its place
 *  (resolver/submitted.ts restsOnResume: "Rate your proficiency in SQL", an "Accomplishments" box in a job's entry),
 *  for which the resolver never reads a saved answer either. */
function savableField(spec: FieldSpec, row: FillResult, vocab: PlanInput['vocab']): boolean {
  return takesSavedAnswers(row.category) && !restsOnResume(spec, row.category) && SAVABLE_KINDS.has(spec.kind)
    && row.status !== 'blocked' && screenForClassify(spec, vocab) === null;
}

/** 2026-12-11 (the owner's "basic information"): the reference categories a field of one reference takes (the
 *  references written out aside). */
const ONE_REFERENCE: ReadonlySet<FieldCategory> = new Set<FieldCategory>(['reference.name', 'reference.relationship',
  'reference.company', 'reference.title', 'reference.phone', 'reference.email', 'reference.yearsKnown']);

/**
 * 2026-12-11: the reference each reference field is about where neither its label nor its section numbers one
 * (labelRules referenceField) and it has no block of its own: its place, in page order, among the frame's fields of its
 * kind that number none (the second "Reference Name" box is the second reference's). A field's kind is the rules'
 * category, else the one TailorIT's classification named for it. The rest are absent.
 */
function referencePlaces(fields: ReadonlyArray<{ spec: FieldSpec; classification: FieldClassification }>,
  verdicts: ReadonlyMap<string, ClassifyVerdict> | undefined): Map<string, number> {
  const seen = new Map<FieldCategory, number>();
  const places = new Map<string, number>();
  const ordered = [...fields].sort((a, b) => a.spec.domOrder - b.spec.domOrder);
  for (const { spec, classification } of ordered) {
    const verdict = classification.by === 'none' ? verdicts?.get(spec.key) : undefined;
    const named = verdict?.category === undefined || verdict.category === null ? null
      : mapServerCategory(verdict.category, spec.section);
    const category = categoryOf(classification) ?? (named === 'needs-user' ? null : named);
    if (category === null || !ONE_REFERENCE.has(category) || spec.section.block !== undefined
      || referenceField(normalizeLabel(spec.label), spec.section.id)?.index != null) continue;
    const place = seen.get(category) ?? 0;
    places.set(spec.key, place);
    seen.set(category, place + 1);
  }
  return places;
}

/** The category a classification gives, for the planner's look across the frame's fields. */
function categoryOf(classification: FieldClassification): FieldCategory | null {
  return classification.by === 'rules' ? classification.rules.category ?? null : null;
}

/** s2 core-gh (decision 14): the single-choice lists read before they are classified. */
const READ_FIRST_KINDS: ReadonlySet<FieldSpec['kind']> = new Set<FieldSpec['kind']>(['select', 'combobox']);

// s2 core-gh (decision 13, the gh study's 3d): s2-onestream-related-open question_8152432009 ("If yes, please enter the
// referring employee's full name") and Sand's "If you selected other, Sand Staff or Media, please specify" took the
// profile's referral text once the LLM classified them as the referral source.
/** An LLM classification as the plan takes it: an applicant's own detail (a profile category) is refused, as no
 *  classification at all, on a field about someone else (classifyRules namesAnotherPerson) and on a follow-up to the
 *  answer above ("If yes, …", "If you selected other, please specify": conditional.ts conditionOf), whose answer is
 *  never the profile's own value. Any other verdict stands. */
function withoutOwnDetail(spec: FieldSpec, judged: LlmClassification): LlmClassification {
  if (judged.kind !== 'category' || policyClassOf(judged.category) !== 'profile') return judged;
  // 2026-12-11: the person's own record about someone else (a supervisor, a reference) is what such a field asks.
  const another = namesAnotherPerson(spec) && !ABOUT_OTHERS_CATEGORIES.has(judged.category);
  return another || conditionOf(spec.label) !== null ? { kind: 'none', reason: 'unknown-field' } : judged;
}
// s2 core-gh end

// jr6 RULES (JV-6) ──────────────────────────────────────────────────────────────────────────────────────────────

/** The classes a follow-up's "Not Applicable" may fill (guard/provenance.ts RULE_SCOPES conditional.not-applicable),
 *  and the kinds it is chosen in. */
const NOT_APPLICABLE_CLASSES: ReadonlySet<PolicyClass> = new Set<PolicyClass>(['profile', 'free-text', 'unknown']);
const NOT_APPLICABLE_KINDS: ReadonlySet<FieldSpec['kind']> = new Set<FieldSpec['kind']>(['select', 'radio',
  'combobox']);

/**
 * jr6 RULES (JV-6, fixtures jr6-sikich-step3: "If yes, do the terms of the agreement restrict you from working at
 * Sikich?" with Yes / No / Not Applicable, after a non-compete question answered No): a follow-up whose answer above is
 * the opposite of what it follows (conditional.ts conditionOpposed) takes its list's one "Not Applicable" ("N/A", "Does
 * not apply", "None"), flagged (rule conditional.not-applicable), through guardWrite. Null where the list offers no such
 * option or several, is not read whole, or the field is no open question (a legal, EEO or consent one, a tripwire, an
 * attention check, how the application was made, a binding waiver).
 */
function planNotApplicable(spec: FieldSpec, resolution: Resolution, classification: FieldClassification,
  ctx: FieldPlanContext): FieldPlan | null {
  if (classification.by === 'tripwire' || classification.by === 'attention') return null;
  const handed = classification.by === 'rules' ? classification.rules.needsUser : undefined;
  if (handed === 'how-made' || handed === 'binding-waiver') return null;
  if (NOT_APPLICABLE_TEXT_KINDS.has(spec.kind)) return planNotApplicableText(spec, resolution, ctx);
  if (!NOT_APPLICABLE_CLASSES.has(policyClassOf(resolution.category)) || !NOT_APPLICABLE_KINDS.has(spec.kind)
    || spec.options === 'lazy' || spec.optionsPartial === true || spec.disabled || spec.readOnly
    || !checkHoneypot(spec).ok) return null;
  const prepared = prepareOptions(spec.options, 'generic', ctx.input.vocab);
  const usable = prepared.list.filter((option) => !option.unusable && !option.disabled && !option.injected);
  const at = notApplicableOption(usable.map((option) => option.clean));
  if (at === null) return null;
  const option = usable[at]!;
  const confidence = round(VALUE_DERIVED);
  if (selectedIndices(spec, prepared).has(option.index)) {
    return { row: rowWithout(spec, resolution.category, 'skipped', 'already-correct', confidence) };
  }
  const write: PlannedWrite = { key: spec.key, value: { kind: 'option', index: option.index, cleanLabel: option.clean },
    origin: { provenance: 'rule', ruleId: 'conditional.not-applicable' },
    match: { ...NOT_APPLICABLE, stage: 'exact', optionIndex: option.index, rule: 'raw' } };
  const verdict = guardWrite(write, { spec, category: resolution.category }, ctx.guard);
  if (!verdict.ok) {
    return { row: rowWithout(spec, resolution.category, refusedStatus(spec, verdict.reason), verdict.reason, confidence) };
  }
  return { write, row: { key: spec.key, label: spec.label, kind: spec.kind, category: resolution.category,
    section: sectionKey(spec.section), required: spec.required, status: 'flagged', provenance: 'rule',
    matcherStage: 'exact', confidence, reason: 'filled-low-confidence', wrote: false, verification: 'not-checked',
    needsUserAction: false } };
}

/** 2026-12-14: the text boxes a follow-up's own "answer N/A" is typed into. */
const NOT_APPLICABLE_TEXT_KINDS: ReadonlySet<FieldSpec['kind']> = new Set<FieldSpec['kind']>(['text', 'textarea']);
/** 2026-12-14: a follow-up's own words telling to answer N/A ("If you answered no, you can answer N/A.", "Please enter
 *  N/A if not applicable", "N/A if no"), read in the raw label or description (the slash is no word). The group is what
 *  to type, as the page spells it. */
const SAYS_ANSWER_NOT_APPLICABLE = /\b(?:answer|enter|write|type|put|input|respond\s+with|reply\s+with|state|use|fill\s+in)\s+(?:with\s+)?["“'‘]?(n\s*\/\s*a|not\s+applicable)(?=$|[\s"”'’.,;:!?)])|(?:^|[\s"“'‘(])(n\s*\/\s*a|not\s+applicable)["”'’]?\s+(?:if|when|otherwise)\b/i;

/** The N/A a follow-up's own words tell to type ("N/A" or "Not applicable"), or null when they tell none. */
export function notApplicableTextOf(spec: Pick<FieldSpec, 'label' | 'description'>): string | null {
  const said = SAYS_ANSWER_NOT_APPLICABLE.exec(`${spec.label} ${spec.description}`);
  if (said === null) return null;
  return /^not/i.test(said[1] ?? said[2] ?? '') ? 'Not applicable' : 'N/A';
}

/** 2026-12-14: the classes a follow-up's N/A is typed into where its own words tell none (guard/provenance.ts: rule
 *  conditional.not-applicable-text's own scope); a self-identification, consent or pay box stays as before. */
const NOT_APPLICABLE_TEXT_CLASSES: ReadonlySet<PolicyClass> = new Set<PolicyClass>(['profile', 'free-text', 'unknown',
  'legal']);

/**
 * 2026-12-14 (the owner's screenshot: "If yes, please describe your current visa status. If you answered no, you can
 * answer N/A.", required, under "Do you require immigration support either now OR in the future?" answered No): a
 * required text box after an answer that is the opposite of what it follows (conditional.ts conditionOpposed), whose
 * own words tell to answer N/A, gets that N/A, flagged (rule conditional.not-applicable-text), through guardWrite, whatever
 * it asks: the page's own instruction after the person's own answer above, never a guess. The same day (the owner: "If
 * profile info for `Are you willing to relocate if needed?` question is `No`, `If so, where would you be open to
 * relocating?✱` will be `N/A`"): where its words tell none, "N/A", in a class of NOT_APPLICABLE_TEXT_CLASSES. Null where
 * it is optional (left empty, as before), it holds text already, or it cannot be typed into.
 */
function planNotApplicableText(spec: FieldSpec, resolution: Resolution, ctx: FieldPlanContext): FieldPlan | null {
  const told = notApplicableTextOf(spec);
  const text = told ?? (NOT_APPLICABLE_TEXT_CLASSES.has(policyClassOf(resolution.category)) ? 'N/A' : null);
  if (text === null || !spec.required || spec.disabled || spec.readOnly || !checkHoneypot(spec).ok) return null;
  const confidence = round(VALUE_DERIVED);
  if (spec.current.kind === 'text' && spec.current.text.trim() !== '') {
    return spec.current.text.trim().toLowerCase() === text.toLowerCase()
      ? { row: rowWithout(spec, resolution.category, 'skipped', 'already-correct', confidence) } : null;
  }
  const write: PlannedWrite = { key: spec.key, value: { kind: 'text', text },
    origin: { provenance: 'rule', ruleId: 'conditional.not-applicable-text' }, match: NOT_APPLICABLE };
  const verdict = guardWrite(write, { spec, category: resolution.category }, ctx.guard);
  if (!verdict.ok) {
    return { row: rowWithout(spec, resolution.category, refusedStatus(spec, verdict.reason), verdict.reason, confidence) };
  }
  return { write, row: { key: spec.key, label: spec.label, kind: spec.kind, category: resolution.category,
    section: sectionKey(spec.section), required: spec.required, status: 'flagged', provenance: 'rule',
    matcherStage: 'not-applicable', confidence, reason: 'filled-low-confidence', wrote: false,
    verification: 'not-checked', needsUserAction: false } };
}

// jr6 RULES end

/** jr6 RULES R3 (ICIMS-19): "Please specify" or "Please specify further", a list's own label for its detail. */
const SPECIFY_FURTHER = /^please\s+specify(?:\s+further)?$|^(?:if\s+other\s+)?please\s+specify\s+(?:the\s+)?(?:source|details?)$/;

/**
 * jr6 RULES R3 (ICIMS-19: iCIMS's dependent "Please specify" / "Please specify further" list right after "How did you
 * hear about us?", fixtures jr6-ars-profile-filled; Jobright re-reads iCIMS's combo questions once settled,
 * getIcimsComboQuestionRules: cited): a list labelled only so, that the rules read as nothing certain, right after a
 * referral source in its section (in the page's order), is the source specified further (referral.detail). Every other
 * classification stands.
 */
function referralDetailAfterSource(classified: ReadonlyArray<{ spec: FieldSpec; classification: FieldClassification }>):
  Array<{ spec: FieldSpec; classification: FieldClassification }> {
  const ordered = [...classified].sort((a, b) => a.spec.domOrder - b.spec.domOrder);
  const detail = new Set<FieldSpec>();
  ordered.forEach((field, at) => {
    const before = ordered[at - 1];
    const { spec, classification } = field;
    if (before === undefined || categoryOf(before.classification) !== 'referral.source'
      || sectionKey(before.spec.section) !== sectionKey(spec.section)) return;
    if (spec.kind !== 'select' && spec.kind !== 'combobox') return;
    if (!SPECIFY_FURTHER.test(normalize(spec.label, 'label').key)) return;
    const category = categoryOf(classification);
    if (classification.by === 'none' || category === 'unknown' || category === 'screening.other') detail.add(spec);
  });
  return classified.map((field) => (detail.has(field.spec) ? { ...field, classification: { by: 'rules',
    rules: { category: 'referral.detail', confidence: LABEL_RULE_CONFIDENCE.normal, classifiedBy: 'label-rule',
      rule: 'label.referral-detail', reason: 'ok', matchedOn: 'label' } } } : field));
}

/** jr6 RULES R3 (U-11): a box labelled with the word "Middle" alone. */
const MIDDLE_ALONE = /^middle$/;
/** jr6 RULES R3 (U-11): how far, in the section's order, the first and last names may sit from it. */
const NAME_REACH = 2;

/**
 * jr6 RULES R3 (U-11: UltiPro's "First", "Middle", "Last" name boxes, fixtures/ultipro/application and resume-review): a
 * text box labelled "Middle" alone, that the rules read as nothing certain, with a first name and a last name within
 * NAME_REACH fields of it in its section (in the page's order), is the middle name (identity.middleName). Every other
 * classification stands.
 */
function middleBesideNames(classified: ReadonlyArray<{ spec: FieldSpec; classification: FieldClassification }>):
  Array<{ spec: FieldSpec; classification: FieldClassification }> {
  const ordered = [...classified].sort((a, b) => a.spec.domOrder - b.spec.domOrder);
  const middle = new Set<FieldSpec>();
  ordered.forEach(({ spec, classification }, at) => {
    if (spec.kind !== 'text' || !MIDDLE_ALONE.test(normalize(spec.label, 'label').key)) return;
    const category = categoryOf(classification);
    if (classification.by !== 'none' && category !== 'unknown' && category !== 'screening.other') return;
    const near = ordered.slice(Math.max(0, at - NAME_REACH), at + NAME_REACH + 1)
      .filter((field) => field.spec !== spec && sectionKey(field.spec.section) === sectionKey(spec.section))
      .map((field) => categoryOf(field.classification));
    if (near.includes('identity.firstName') && near.includes('identity.lastName')) middle.add(spec);
  });
  return classified.map((field) => (middle.has(field.spec) ? { ...field, classification: { by: 'rules',
    rules: { category: 'identity.middleName', confidence: LABEL_RULE_CONFIDENCE.normal, classifiedBy: 'label-rule',
      rule: 'label.middle-beside-names', reason: 'ok', matchedOn: 'label' } } } : field));
}

/**
 * s2 core-gh review (C7): a whole-address box ("Current address", "Primary Residence Address": label.full-address) is
 * the street's (address.line1) where its section has its own city or postal-code box: the form asks the rest there.
 * Elsewhere it stays address.full. Every other classification stands.
 */
function streetWhereSplit(classified: ReadonlyArray<{ spec: FieldSpec; classification: FieldClassification }>):
  Array<{ spec: FieldSpec; classification: FieldClassification }> {
  const split = new Set(classified.filter((field) => {
    const category = categoryOf(field.classification);
    return category === 'address.city' || category === 'address.postalCode';
  }).map((field) => sectionKey(field.spec.section)));
  return classified.map((field) => {
    const { classification } = field;
    if (classification.by !== 'rules' || classification.rules.category !== 'address.full'
      || !split.has(sectionKey(field.spec.section))) return field;
    return { ...field, classification: { by: 'rules', rules: { ...classification.rules, category: 'address.line1' } } };
  });
}

/**
 * 2026-12-09 (D5: "the 'Please type your full name.' box it reveals gets the profile's full legal name …, in the same
 * run"; the adp-esign study's FX6): a "type your full name" box in a section that also holds a field naming a signature
 * or an attestation (its label or its options: ADP's self-attestation box "Yes, I agree to sign electronically.", under
 * "Self Attestation is required.") is the signature typed (classifyRules typedNameAsSignature), where nothing else
 * classified it. Every other classification stands.
 */
function nameBesideSignature(classified: ReadonlyArray<{ spec: FieldSpec; classification: FieldClassification }>):
  Array<{ spec: FieldSpec; classification: FieldClassification }> {
  // Only a box of text nothing else classified, whose label asks a name typed, is read again.
  const open = (field: { spec: FieldSpec; classification: FieldClassification }) => {
    const category = categoryOf(field.classification);
    return (field.spec.kind === 'text' || field.spec.kind === 'textarea') && TYPED_NAME_HINT.test(field.spec.label)
      && (field.classification.by === 'none' || category === 'unknown' || category === 'identity.fullName');
  };
  if (!classified.some(open)) return [...classified];
  // A field signs: a signature among its consent kinds, or its words (a box's options too) name a signature, signing
  // electronically or an attestation.
  const signs = ({ spec, classification }: { spec: FieldSpec; classification: FieldClassification }) => {
    const kinds = classification.by === 'rules' ? classification.rules.consentKinds ?? [] : [];
    if (kinds.includes('consent.signature')) return true;
    const options = spec.options === 'lazy' || !SIGNING_KINDS.has(spec.kind) || spec.options.length > SIGNING_OPTIONS
      ? [] : spec.options.map((option) => option.label);
    return [spec.label, ...options].some((text) => SIGNATURE_CONTEXT.test(normalizeLabel(text)));
  };
  const signed = new Set(classified.filter(signs).map((field) => sectionKey(field.spec.section)));
  return classified.map((field) => {
    if (!open(field) || !signed.has(sectionKey(field.spec.section))) return field;
    const signature = typedNameAsSignature(field.spec);
    return signature === null ? field : { ...field, classification: { by: 'rules', rules: signature } };
  });
}

/** D5: a label that may ask a name typed ("Please type your full name."), before the rules read it. */
const TYPED_NAME_HINT = /\b(?:type|enter|write|print)\b[\s\S]*?\bname\b/i;
/** D5: the kinds whose options a signing field's words may be in (ADP's box: "Yes, I agree to sign electronically."
 *  under "Self Attestation is required."), and how many of them are read at most. */
const SIGNING_KINDS: ReadonlySet<FieldSpec['kind']> = new Set<FieldSpec['kind']>(['checkbox', 'radio',
  'checkbox-group']);
const SIGNING_OPTIONS = 10;

/**
 * 2026-12-09 (D6: "Pay basis (Annually/Hourly): the profile's period, else the posting's, else Annually; the amount is
 * written in that basis"): the period each section's one pay basis control takes (resolver/pay.ts payBasisOf, as
 * values.ts payPeriodValue chooses it), so the section's amount is written in it. A section with two such controls has
 * none.
 */
function payBasesOf(classified: ReadonlyArray<{ spec: FieldSpec; classification: FieldClassification }>,
  profile: PlanInput['profile'], posted: AnyPayPeriod | null | undefined): Map<string, AnyPayPeriod> {
  const salary = profile.preferences.expectedSalary;
  const own = salary?.kind === 'value' ? salary.value.period : undefined;
  const controls = new Map<string, FieldSpec[]>();
  for (const { spec, classification } of classified) {
    if (categoryOf(classification) !== 'salary.period') continue;
    const at = sectionKey(spec.section);
    controls.set(at, [...(controls.get(at) ?? []), spec]);
  }
  const bases = new Map<string, AnyPayPeriod>();
  for (const [at, specs] of controls) {
    const basis = specs.length === 1 ? payBasisOf(specs[0]!, own, posted) : null;
    if (basis !== null) bases.set(at, basis.period);
  }
  return bases;
}

// ── 2026-12-09 (the owner's D1: "TailorIT's AI decides the expected-salary figure") ──

/** The boxes an expected salary's text is typed into (a range question's two ends are written from the profile's own
 *  range: the AI gives one figure). 2026-12-10 (audit, R2-04): a number box takes one figure (pay.ts payBoxAsk), which
 *  the AI decides. */
const PAY_TEXT_KINDS: ReadonlySet<FieldSpec['kind']> = new Set<FieldSpec['kind']>(['text', 'textarea']);

/** A posted pay as the pay context names it (the contract's AutofillPayRange); null with no amount, or in a period no
 *  figure converts from (every two weeks). 2026-12-10 (audit): nor a day's (R2-07: "a day's pay ... never convert[s]";
 *  pay.ts postedRangeIn keeps no figure within it either, so TailorIT's AI is never told to keep within a range the
 *  extension then overrides); one with no period in the one its size gives, as TailorIT reads it (R4-01,
 *  pay.ts postedPeriodOf: never a year by default, so an hourly $25-$30 is not $25-$30 a year). */
function postedRangeOf(posted: PostedPay | undefined): AutofillPayRange | null {
  const period = posted === undefined ? null : postedPeriodOf(posted);
  if (posted === undefined || period === null || period === 'other' || period === 'day') return null;
  const amount = (value: number | null) => (value !== null && Number.isFinite(value) && value > 0 ? value : null);
  const [min, max] = [amount(posted.min), amount(posted.max)];
  if (min === null && max === null) return null;
  const [lo, hi] = min !== null && max !== null && min > max ? [max, min] : [min, max];
  const currency = posted.currency !== null && /^[A-Z]{3}$/.test(posted.currency) ? posted.currency : null;
  return { min: lo, max: hi, period, currency };
}

/**
 * 2026-12-09 (the owner's D1: "It receives the profile's target range (min, max, period, currency), the person's
 * experience (years from the profile's work history, and the job level), the job's posted range (min, max, period,
 * currency) and required years of experience when known, and the 'keep within the posted range' setting"): an expected
 * salary's pay context (the contract's AutofillPayContext), for the field's period and currency (`frame`, pay.ts
 * payFrameOf): the profile's target range; the years of experience from its work history (to a tenth); the job's
 * posted range (the lookup's) and required years; the setting; the field's period and currency. No level: TailorIT
 * reads the levels the person's job preferences look for. Null when there is nothing to place a figure by in the
 * field's currency (neither a target nor a posted range in it, never converted), or the field asks per a period no
 * figure converts into (every two weeks): the question is then asked as before, by its words alone. 2026-12-10 (audit,
 * R2-08: "a question in another currency is left to TailorIT's AI, asked by its words alone"): null too where the
 * question names currencies none of D6's order is among ("Desired salary ($)" for a target in euros). 2026-12-10 (audit,
 * the lead after R2-07: "a day's pay ... never convert[s]"): null too where the field asks a day's pay ("Desired day
 * rate"), as for every two weeks, so TailorIT never converts the target into a day's at 260 working days.
 */
function payContextOf(frame: PayFrame, target: Salary | undefined, posting: NonNullable<PlanInput['posting']>,
  person: { years: number | null; keepWithinPosted: boolean }): AutofillPayContext | null {
  if (frame.period === 'other' || frame.period === 'day' || (frame.currency === null && frame.named)) return null;
  const own: AutofillPayRange | null = target !== undefined && target.min > 0 && /^[A-Z]{3}$/.test(target.currency)
    ? { min: target.min, max: target.max !== undefined && target.max >= target.min ? target.max : null,
      period: target.period, currency: target.currency } : null;
  const posted = postedRangeOf(posting.pay);
  const inCurrency = (range: AutofillPayRange | null) => range !== null
    && (frame.currency === null || range.currency === null || range.currency === frame.currency);
  if (!inCurrency(own) && !inCurrency(posted)) return null;
  const required = posting.minYears;
  return {
    target: own,
    experienceYears: person.years === null ? null
      : Math.min(Math.round(person.years * 10) / 10, PAY_YEARS_MAX),
    posted,
    requiredYears: required !== undefined && Number.isInteger(required) && required >= 0
      && required <= PAY_YEARS_MAX ? required : null,
    keepWithinPosted: person.keepWithinPosted,
    fieldPeriod: frame.period,
    fieldCurrency: frame.currency,
  };
}

/**
 * 2026-12-09 (D1, wave 2: "A choice item (a band list) gets the AI's option, then checked against the clamp: if that
 * band lies wholly outside the clamp range, take the band B's range matcher picks for the clamped figure"): the figure
 * a band TailorIT's AI chose is moved to, the bound of D1's range it lies wholly above or below (pay.ts payBoundsOf: the
 * posted range while the person keeps within it, else the target range), in the field's period and currency; null
 * when the band may stand: inside the range or across a bound of it, no range known, or a band that cannot be read in
 * the field's terms (no amounts, another currency, a period no figure converts in).
 */
function bandPassed(spec: FieldSpec, index: number, frame: PayFrame, fit: PayFit): PlacedPay | null {
  const currency = frame.currency ?? fit.target?.currency ?? fit.posted?.currency ?? null;
  if (spec.options === 'lazy' || currency === null || !isPayPeriod(frame.period)) return null;
  const period = frame.period;
  const option = spec.options.find((candidate) => candidate.index === index);
  const band = option === undefined ? null : parseRange(cutInjected(option.label).clean);
  if (band === null || (band.currency !== null && band.currency !== currency)) return null;
  const unit = band.unit ?? period;
  if (!isPayPeriod(unit)) return null;
  const inPeriod = (amount: number) => (Number.isFinite(amount) ? convertPay(amount, unit, period) : amount);
  const [lo, hi] = [inPeriod(band.lo), inPeriod(band.hi)];
  const bounds = payBoundsOf(period, currency, fit);
  if (lo === null || hi === null || bounds === null) return null;
  if (bounds.hi !== null && (lo > bounds.hi || (lo === bounds.hi && band.loOpen))) {
    return { amount: bounds.hi, period, currency };
  }
  if (bounds.lo !== null && (hi < bounds.lo || (hi === bounds.lo && band.hiOpen))) {
    return { amount: bounds.lo, period, currency };
  }
  return null;
}

// ── end D1 ──

/** The settings with every LLM step off: a run that fills from the profile only. */
function withoutAi(settings: PlanInput['settings']): PlanInput['settings'] {
  return { ...settings, llm: { ...settings.llm, tiebreak: false, classify: false, drafts: false, answers: false } };
}

/** How a cover-letter upload is planned (Phase G): the run's letter as the worker knows it, whether TailorIT's AI may
 *  write it here (not a profile-only frame, AI-written answers on), and where its key goes while it waits. */
interface LetterPlan {
  letter: CoverLetterState | undefined;
  /** The posting allows AI and AI-written answers are on (generation itself is never in a dry run). */
  aiMay: boolean;
  /** The frame is profile-only (its posting forbids AI, or it holds an "I did not use AI" attestation). */
  aiOff: boolean;
  canWrite: boolean;
  /** 2026-12-11 (the owner): the person's cover-letter setting is "Only when the application requires it"
   *  (PlanInput.lettersOnlyWhenRequired): a field the form leaves optional takes no letter (optionalLetter). */
  onlyWhenRequired: boolean;
  /** `text`: a ready letter's words are what it waits for (v3 Phase 3b). */
  wait(key: FieldKey, text?: boolean): void;
}

/**
 * 2026-12-11 (the owner: "If Coverletter settings is just Only when the application requires it and coverletter on
 * application is optional, should not make the coverletter and don't have to upload it"): under that setting
 * (LetterPlan.onlyWhenRequired), a cover-letter upload or text box the form leaves optional takes no letter. None is
 * waited for, asked, written or put in for it, not even one the run already holds for a field that requires one, so
 * TailorIT's AI writes none for it and a dry run promises none: it is left empty, skipped as cover-letter-optional,
 * which the person's counts leave out (shared/report.ts unfilledByRun). The field's own refusal stands (a trap, a field
 * hidden from people, a label aimed at AI tools: planField's row, left out as before), and one that already holds a
 * file or text keeps it (prefill-kept), as any cover-letter field does. Null: the field is planned as before (the
 * setting is "Always", or the form requires the letter). Edit with AI, the person's own click, is planned before this
 * (planOne's rewrite), and so still rewrites the box.
 */
function optionalLetter(spec: FieldSpec, field: ResolvedField, ctx: FieldPlanContext, how: LetterPlan):
  FieldPlan | null {
  if (!how.onlyWhenRequired || spec.required) return null;
  const { category, confidence } = field.resolution;
  const standing = planField(spec, field, ctx);
  if (!checkHoneypot(spec).ok || standing.row.status === 'blocked') return { row: standing.row };
  const holds = spec.current.kind === 'files' ? spec.current.count > 0
    : spec.current.kind === 'text' && spec.current.text.trim() !== '';
  if (holds) return { row: rowWithout(spec, category, 'flagged', 'prefill-kept', confidence) };
  return { row: rowWithout(spec, category, 'skipped', 'cover-letter-optional', 0) };
}

/** 2026-12-16 (docs/SPEC-AMENDMENTS.md §64): the categories the Advanced settings govern, each with its choice. */
const ADVANCED_CATEGORIES: ReadonlyMap<FieldCategory, keyof PlatformFillChoices> = new Map([
  ['skills.list', 'skills'], ['experience.description', 'descriptions'],
] as const);

/**
 * 2026-12-16 (docs/SPEC-AMENDMENTS.md §64, the owner's Advanced settings: "when skills input is filled by tailorit
 * autofill: always(if exists, refilled), if empty, if empty and only required, leave", the same for each job
 * description): a skills box or a job's description box the person's choice for the run's platform keeps from this
 * plan (PlanInput.fillWhen), as its row: one holding text or a choice keeps it (skipped, advanced-setting: nothing
 * written over it); an empty one is left for the person, flagged where the form requires it, else skipped. Null: the
 * field is planned as any other ('always', no choice given, another category, or the choice lets this one be written:
 * empty, and required where only a required one is).
 */
function advancedKept(spec: FieldSpec, field: ResolvedField, choices: PlatformFillChoices | undefined): FillResult | null {
  const which = choices === undefined ? undefined : ADVANCED_CATEGORIES.get(field.resolution.category);
  if (which === undefined || choices === undefined) return null;
  const filled = !currentEmpty(spec.current);
  if (fillsWhen(choices[which], filled, spec.required)) return null;
  const { category, confidence } = field.resolution;
  if (filled) return rowWithout(spec, category, 'skipped', 'advanced-setting', confidence);
  return rowWithout(spec, category, spec.required ? 'flagged' : 'skipped', 'advanced-setting', 0);
}

/** Whether a field shows nothing now: no text, no tick, no choice, no file. */
function currentEmpty(current: FieldSpec['current']): boolean {
  switch (current.kind) {
    case 'empty':
      return true;
    case 'text':
      return current.text.trim() === '';
    case 'checked':
      return !current.checked;
    case 'selected':
      return current.labels.length === 0;
    case 'files':
      return current.count === 0;
  }
}

/**
 * A cover-letter upload (Phase G; docs/SPEC-AMENDMENTS.md "Cover letters"). With the run's letter ready, the profile
 * carries it (withCoverLetter) and planField plans it as any upload, through guardWrite: provenance `profile`, path
 * `coverLetter` (the Guard allows a cover-letter upload nothing else); its row says whose letter it is
 * (cover-letter-attached), or that TailorIT's AI wrote it (cover-letter-written, marked "AI"). An
 * AI-written letter is never attached once the frame is profile-only, or with AI-written answers off. Without it, a
 * field that could take it (writable, the rules' file.coverLetter with nothing but the letter missing, empty) waits for
 * it (LetterPlan.wait, cover-letter-waiting) until the worker has asked TailorIT; a letter that will not come leaves it
 * flagged with why. An input whose accept list refuses a PDF (TailorIT's letter is one) is flagged format-unsupported:
 * nothing is waited for, asked or written. In a dry run the worker only asks whether the person has one: none, where a
 * fill would have TailorIT's AI write one, is that promise (cover-letter-would-write, as the would-be write's row).
 */
function planCoverLetter(spec: FieldSpec, field: ResolvedField, ctx: FieldPlanContext, how: LetterPlan): FieldPlan {
  // 2026-12-11 (the owner): an optional one under "Only when the application requires it" takes no letter.
  const optional = optionalLetter(spec, field, ctx, how);
  if (optional !== null) return optional;
  const { resolution } = field;
  const { category } = resolution;
  const standing = planField(spec, field, ctx);
  const { letter } = how;
  // An input whose accept list refuses a PDF takes no letter (TailorIT's is a PDF): it is never waited for or asked.
  const takesPdf = accepts(spec.constraints.accept ?? [], COVER_LETTER_FILE);
  if (standing.write !== undefined) {
    if (!takesPdf) return { row: rowWithout(spec, category, 'flagged', 'format-unsupported', 0) };
    const aiWritten = letter?.state === 'ready' && letter.aiWritten;
    if (aiWritten && !how.aiMay) {
      return { row: rowWithout(spec, category, 'flagged', how.aiOff ? 'ai-off-for-posting' : 'drafts-disabled', 0) };
    }
    if (standing.row.status !== 'verified') return standing;
    return { ...standing, row: { ...standing.row, reason: aiWritten ? 'cover-letter-written' : 'cover-letter-attached' } };
  }
  // Nothing to ask for: a field the Guard keeps from being written, one the rules hand to the person or whose label
  // speaks to AI tools, or one that already holds a file (the page's or the person's: kept, as a resume upload's is).
  if (!how.canWrite || resolution.reason !== 'no-profile-value') return standing;
  if (spec.current.kind === 'files' && spec.current.count > 0) {
    return { row: rowWithout(spec, category, 'flagged', 'prefill-kept', resolution.confidence) };
  }
  if (!takesPdf) return { row: rowWithout(spec, category, 'flagged', 'format-unsupported', 0) };
  if (letter === undefined || letter.state === 'waiting') {
    how.wait(spec.key);
    return { row: rowWithout(spec, category, 'flagged', 'cover-letter-waiting', 0) };
  }
  if (letter.state === 'none') {
    if (ctx.input.dryRun && letter.reason === 'cover-letter-none' && how.aiMay) {
      return { row: { key: spec.key, label: spec.label, kind: spec.kind, category, section: sectionKey(spec.section),
        required: spec.required, status: 'verified', provenance: 'profile', matcherStage: 'not-applicable',
        confidence: round(resolution.confidence), reason: 'cover-letter-would-write', wrote: false,
        verification: 'not-checked', needsUserAction: false } };
    }
    return { row: rowWithout(spec, category, 'flagged', letter.reason, 0) };
  }
  // Ready, yet planField planned nothing (the Guard refused it): its row stands.
  return standing;
}

/**
 * A cover-letter text box (v3 Phase 3b; docs/SPEC-AMENDMENTS.md §10 as amended by §12 Decision 7): the run's letter, as
 * a cover-letter upload gets it (the person's own for the job, else one TailorIT's AI writes where it may write any
 * answer), typed in as text through guardWrite: provenance `profile`, path `coverLetter.text`, which only a
 * cover-letter text box takes, every screen of a text write applied (the canaries, the field's visibility and label,
 * its maxLength). Its row is cover-letter-typed (the person's letter), or cover-letter-written (TailorIT's AI's,
 * marked "AI"). An AI-written letter is never typed into a profile-only frame, or with AI-written answers off: there a
 * box with no letter of the person's is left for them, as an upload is. A box that already holds text keeps it
 * (prefill-kept), and Edit with AI still rewrites what it holds. A ready letter whose words the worker has not read yet
 * waits for them (the worker reads them only for a text box: `coverLetter.text`). A dry run reads no words: a ready
 * letter is the would-be write's row.
 */
function planCoverLetterText(spec: FieldSpec, field: ResolvedField, ctx: FieldPlanContext, how: LetterPlan): FieldPlan {
  // 2026-12-11 (the owner): an optional one under "Only when the application requires it" takes no letter.
  const optional = optionalLetter(spec, field, ctx, how);
  if (optional !== null) return optional;
  const { resolution } = field;
  const { category } = resolution;
  const { letter } = how;
  const aiWritten = letter?.state === 'ready' && letter.aiWritten;
  if (aiWritten && !how.aiMay) {
    return { row: rowWithout(spec, category, 'flagged', how.aiOff ? 'ai-off-for-posting' : 'drafts-disabled', 0) };
  }
  const standing = planField(spec, field, ctx);
  if (standing.write !== undefined) {
    if (standing.row.status !== 'verified') return standing;
    return { ...standing, row: { ...standing.row, reason: aiWritten ? 'cover-letter-written' : 'cover-letter-typed' } };
  }
  // The letter is longer than the box takes: never cut, and said as the letter's length, not a typed answer's.
  if (standing.row.reason === 'maxlength-exceeded' && letter?.state === 'ready' && letter.text !== undefined) {
    const limit = spec.constraints.maxLength;
    return { row: { ...standing.row, reason: 'cover-letter-too-long', needsUserAction: true,
      ...(limit === undefined || limit < 1 ? {} : { detail: { ...standing.row.detail,
        letterLength: { length: boxLength(letter.text), limit } } }) } };
  }
  if (!how.canWrite || (resolution.reason !== 'free-text-requires-user' && resolution.reason !== 'no-profile-value')) {
    return standing;
  }
  // A box that holds text already (the person's, or the page's) keeps it.
  if (spec.current.kind === 'text' && spec.current.text.trim() !== '') {
    return { row: rowWithout(spec, category, 'flagged', 'prefill-kept', resolution.confidence) };
  }
  if (letter === undefined || letter.state === 'waiting') {
    how.wait(spec.key, true);
    return { row: rowWithout(spec, category, 'flagged', 'cover-letter-waiting', 0) };
  }
  if (letter.state === 'none') {
    if (ctx.input.dryRun && letter.reason === 'cover-letter-none' && how.aiMay) {
      return { row: wouldTypeRow(spec, category, resolution.confidence, 'cover-letter-would-write') };
    }
    return { row: rowWithout(spec, category, 'flagged', letter.reason, 0) };
  }
  // Ready. A dry run reads no words: what a fill would type.
  if (ctx.input.dryRun) {
    return { row: wouldTypeRow(spec, category, resolution.confidence, aiWritten ? 'cover-letter-written'
      : 'cover-letter-typed') };
  }
  if (letter.textUnavailable === true) return { row: rowWithout(spec, category, 'flagged', 'cover-letter-unavailable', 0) };
  // Its words are on their way (or planField refused them: the Guard's row stands).
  if (letter.text === undefined) {
    how.wait(spec.key, true);
    return { row: rowWithout(spec, category, 'flagged', 'cover-letter-waiting', 0) };
  }
  return standing;
}

/** A dry run's row for what a fill would type into a cover-letter text box (v3 Phase 3b): verified, nothing written. */
function wouldTypeRow(spec: FieldSpec, category: FieldCategory, confidence: number, reason: ReasonCode): FillResult {
  return { key: spec.key, label: spec.label, kind: spec.kind, category, section: sectionKey(spec.section),
    required: spec.required, status: 'verified', provenance: 'profile', matcherStage: 'not-applicable',
    confidence: round(confidence), reason, wrote: false, verification: 'not-checked', needsUserAction: false };
}

/** A resume upload the person left for themselves (v3 Phase 3b, "Apply without resume"): skipped, never a failure, and
 *  needing them only where the form requires one. */
function withoutResumeRow(spec: FieldSpec, category: FieldCategory): FillResult {
  return { ...rowWithout(spec, category, 'skipped', 'resume-not-attached', 0), needsUserAction: spec.required };
}

/** One plan/request (types.ts): every field of planKeys (every spec without them) resolved, matched, planned and
 *  guarded, each with a value-free row; the other specs are read for context only (the Phase 3 review, LC-2). */
export function planFrame(asked: PlanInput): PlanOutput {
  // The run's cover letter (Phase G), once ready, is planned with as the profile's own document (withCoverLetter).
  const profile = withCoverLetter(asked.profile, asked.coverLetter);
  // The canaries RunState may keep are checked against the profile's own values, never the letter's words (the review
  // of v3 Phase 3b): a page phrase the letter happens to hold gives nothing of the person's away, and dropping it would
  // let the next document of the application forget a canary the letter is refused for.
  const kept = persistableCanaries(asked.canaries, withCoverLetter(asked.profile, undefined));
  // An "I did not use AI" attestation anywhere in the frame's scan makes it a profile-only frame, as a posting that
  // forbids AI does (unless the person's setting is to use the AI anyway).
  const attestation = holdsNoAiAttestation(asked.specs);
  const aiOff = asked.noAi === true || (attestation && asked.settings.llm.whenForbidden !== 'use-ai');
  const input: PlanInput = aiOff ? { ...asked, settings: withoutAi(asked.settings) } : asked;
  const wantedLlm = asked.settings.llm;
  // Each requested section's blocks get their entries (a prefilled block its own) before anything is resolved.
  const repeatables = planRepeatables(input.repeatables ?? [], input.specs, profile, input.vocab);
  const blockEntries = Object.fromEntries(repeatables.map((answer) => [answer.kind, answer.entries]));
  const sections = repeatables.length > 0 ? { repeatables } : {};
  // Every spec is read across the frame; only the planned ones are resolved, written and rowed.
  const wanted = input.planKeys === undefined ? null : new Set<string>(input.planKeys);
  // jr6 RULES R3 (ICIMS-19): a "Please specify" list right after a referral source is its detail; (U-11) a "Middle" box
  // between the first and last names is the middle name.
  // 2026-12-09 (D5): a "type your full name" box beside a signature or an attestation is the signature typed.
  const classified = nameBesideSignature(middleBesideNames(referralDetailAfterSource(streetWhereSplit(input.specs
    .map((spec) => ({ spec, classification: classifyField(spec, input.vocab) }))))));
  // A phone number is written without its country code when the section has its own control for the code.
  const phoneCountrySections = new Set(classified
    .filter((field) => categoryOf(field.classification) === 'contact.phoneCountry')
    .map((field) => sectionKey(field.spec.section)));
  // jr7 RULES-7 (ICIMS7-05): the blocks that show an "I currently work here" box, which decides a current job's end
  // date there (values.ts currentEndDate).
  const currentBoxSections = new Set(classified
    .filter((field) => categoryOf(field.classification) === 'experience.current')
    .map((field) => sectionKey(field.spec.section)));
  // 2026-12-11 (the owner's "basic information"): each reference field that names no reference's number, by its
  // place among the frame's fields of its kind (referencePlaces).
  const referenceAt = referencePlaces(classified, input.ai?.classifications);
  // 2026-12-11 (the owner: "if send the request at a once, maybe able to say `If so, describe it`"): the question a
  // planned follow-up follows (conditional.ts), planned with it for its answer only: a poll plans the keys whose answers
  // came in, the question above among them or not. Its own write, row and asks are no part of this plan's output.
  const aboveOnly = new Set<string>();
  if (wanted !== null) {
    for (const field of classified) {
      if (!wanted.has(field.spec.key) || conditionOf(field.spec.label) === null) continue;
      const above = antecedentOf(field.spec, input.specs);
      if (above !== null && !wanted.has(above.key)) aboveOnly.add(above.key);
    }
  }
  const chosen = classified.filter((field) => wanted === null || wanted.has(field.spec.key)
    || aboveOnly.has(field.spec.key));
  const specs = chosen.map((field) => field.spec);
  // 2026-12-10 (audit, R4-01): a posted pay with no period (TailorIT's lookup may hand one) in the one its size
  // gives, as TailorIT reads it (pay.ts postedPeriodOf), for its basis, its range and the pay context alike.
  const given = input.posting ?? {};
  const posting = given.pay === undefined || given.pay.period !== null ? given
    : { ...given, pay: { ...given.pay, period: postedPeriodOf(given.pay) } };
  const postingCountry = posting.location === undefined ? undefined : postingCountryOf(posting.location, input.vocab);
  // 2026-12-09 (D1, D6): what a pay answer reads: the job's posted pay, the person's "Keep within the job's posted
  // salary range", and each section's pay basis (payBasesOf), the amount written in it.
  const payBases = payBasesOf(classified, profile, posting.pay?.period);
  // Wave 2 (D6): the posting's country as the lookup names it, before the one its location names.
  const payCountry = posting.countryCode ?? postingCountry;
  const payOf = (spec: FieldSpec): PayContext => {
    const basis = payBases.get(sectionKey(spec.section));
    return { ...(posting.pay !== undefined ? { posted: posting.pay } : {}),
      ...(input.keepWithinPosted === true ? { keepWithinPosted: true } : {}),
      ...(basis !== undefined ? { basis } : {}),
      ...(posting.countryCode !== undefined ? { postingCountry: posting.countryCode } : {}) };
  };
  // The run used no AI at all only in a profile-only frame of a run that asked none before (PlanInput.aiUsed): an "I
  // did not use AI" attestation is then true, and ticked (the owner's decision of 2026-11-01).
  const aiFree = aiOff && asked.aiUsed !== true;
  /** `also` (2026-12-09, D1 wave 2): what a pay field is resolved with besides the plan's pay context (a figure placed
   *  for it, or L1's posted minimum). */
  const resolveWith = (spec: FieldSpec, classification: FieldClassification, also: PayContext = {}) => resolveField(spec, {
    profile, sensitiveState: input.sensitiveState, savedAnswers: input.savedAnswers, settings: input.settings, aiFree,
    vocab: input.vocab, now: input.now, separatePhoneCountry: phoneCountrySections.has(sectionKey(spec.section)),
    ...(input.company !== undefined ? { company: input.company } : {}),
    // v1.3 B: the person's earlier submitted answers.
    ...(input.submittedAnswers !== undefined && input.submittedAnswers.length > 0
      ? { submitted: input.submittedAnswers } : {}),
    ...(repeatables.length > 0 ? { blockEntries } : {}),
    ...(referenceAt.has(spec.key) ? { referenceAt: referenceAt.get(spec.key)! } : {}),
    ...(currentBoxSections.has(sectionKey(spec.section)) ? { currentBox: true } : {}),
    ...(postingCountry !== undefined ? { postingCountry } : {}),
    ...(posting.company !== undefined && posting.company.trim() !== '' ? { postingCompany: posting.company } : {}),
    pay: { ...payOf(spec), ...also },
  }, classification);
  // Only a field that could be written asks for the sensitive part or the LLM: never a honeypot, a disabled control or
  // a field no visible label names (checkHoneypot).
  const writable = (spec: FieldSpec) => checkHoneypot(spec).ok && !spec.disabled && !spec.readOnly;
  const classify: ClassifyItem[] = [];
  /** v5 p2-stream (one round, PlanInput.oneRound): the fields nothing classified whose classification waits for the
   *  answer step, which asks it with their answer in one task where it can (else as a classification, as before). */
  const oneRound = input.oneRound === true && input.settings.llm.answers && !input.dryRun;
  const unclassified = new Map<string, ClassifyItem>();
  /** s2 core-gh (decision 14): the lazy lists nothing classified, rowed waiting-for-options so the loop reads them
   *  before they are classified. */
  const readFirst = new Set<string>();
  // What classified each planned field in the end: the rules', or the LLM's once it answered (for a draft's, an
  // answer's and Edit with AI's checks).
  const decided: FieldClassification[] = chosen.map((field) => field.classification);
  const resolved = chosen.map(({ spec, classification }, at) => {
    const first = resolveWith(spec, classification);
    // 2026-12-13 (the owner: "... AI will match this. so AI request will be run only 1(not for every user, just first
    // user)"): a lone box no rule reads (unrecognised consent) is classified once by TailorIT, by its label alone, and
    // ticked only once judged: its verdict is taken only where judgeClassification takes it (text messages, WhatsApp
    // messages, other jobs or a preferred name, the box's own words naming it); otherwise the box is the rules', as before.
    if (classification.by === 'rules' && classification.rules.rule === UNRECOGNISED_BOX_RULE && spec.kind === 'checkbox'
      && input.settings.llm.classify && writable(spec)) {
      const verdict = input.ai?.classifications.get(spec.key);
      if (verdict !== undefined) {
        const judged = judgeClassification(spec, verdict, input.vocab);
        if (judged.kind !== 'category') return first;
        decided[at] = { by: 'llm', llm: judged };
        return resolveWith(spec, decided[at]!);
      }
      // 2026-12-16 (§65): never a box whose verdict would be dropped (classify.ts loneBoxJudgeable).
      if (!loneBoxJudgeable(spec.label)) return first;
      const box: FieldSpec = { ...spec, description: '', options: [], section: { id: 'main' } };
      const item = screenForClassify(box, input.vocab) === null ? classifyItemOf(box) : null;
      if (item === null) return first;
      classify.push(item);
      // Meanwhile a box the rules leave unticked keeps their row (an optional consent, unticked); one they would tick
      // waits for the verdict, unwritten.
      return first.shaped === null ? first : resolveWith(spec, { by: 'none' });
    }
    // 2026-12-14 (`screening`; the owner: "Explain why? you didn't match with AI? only matching with exact phrase?"): a
    // question the rules hand to the person only for its sensitive words (label.sensitive-topic: "Going forward, will
    // you need a work visa from us?"), whose own words show work authorization or sponsorship alone (classify.ts
    // workAuthShownIn) and nothing else sensitive, is classified once by TailorIT, for every account, and takes only a
    // work-authorization category it names there: the person's own work-authorization answers fill it, as a rule's
    // reading does (judgeClassification, resolve.ts closedFromLlm); any other verdict leaves it the rules', as before.
    if (classification.by === 'rules' && classification.rules.rule === SENSITIVE_TOPIC_RULE
      && input.settings.llm.classify && writable(spec) && classifiable(spec)
      && workAuthShownIn([spec.label, spec.description]) && screenForClassify(spec, input.vocab, true) === null) {
      const verdict = input.ai?.classifications.get(spec.key);
      if (verdict !== undefined) {
        const judged = judgeClassification(spec, verdict, input.vocab);
        if (judged.kind !== 'category' || !isWorkAuthCategory(judged.category)) return first;
        decided[at] = { by: 'llm', llm: judged };
        return resolveWith(spec, decided[at]!);
      }
      if (spec.options === 'lazy' && READ_FIRST_KINDS.has(spec.kind)) {
        readFirst.add(spec.key);
        return first;
      }
      const item = classifyItemOf(spec);
      if (item !== null) classify.push(item);
      return first;
    }
    // Step 5: a field nothing classified, not even a saved answer, goes to the LLM (settings.llm.classify), screened
    // first; the run's answer, once it has one, decides it.
    if (classification.by !== 'none' || first.resolution.classifiedBy !== 'none' || !input.settings.llm.classify
      || !writable(spec) || !classifiable(spec)) return first;
    // 2026-12-11 (`normalize`): a field the screen keeps from the LLM only for its self-identification topic goes to
    // TailorIT's classification alone (never asked with an answer), and takes only a closed category it names there
    // (classify.ts NORMALIZED_CLOSED_CATEGORIES: the person's own answer fills it); any other verdict screens it, as
    // before.
    const screened = screenForClassify(spec, input.vocab) !== null;
    const normalizable = screened && screenForClassify(spec, input.vocab, true) === null;
    if (screened && !normalizable) {
      decided[at] = { by: 'llm', llm: SCREENED };
      return resolveWith(spec, decided[at]!);
    }
    const verdict = input.ai?.classifications.get(spec.key);
    if (verdict !== undefined) {
      const judged = withoutOwnDetail(spec, judgeClassification(spec, verdict, input.vocab));
      decided[at] = { by: 'llm', llm: screened && !(judged.kind === 'category'
        && NORMALIZED_CLOSED_CATEGORIES.has(judged.category)) ? SCREENED : judged };
      return resolveWith(spec, decided[at]!);
    }
    // s2 core-gh (decision 14): a list not read yet is read first and classified once, with its options; classified
    // while lazy, it was classified again under its read key (the key holds the option set): one AI task more.
    if (spec.options === 'lazy' && READ_FIRST_KINDS.has(spec.kind)) {
      readFirst.add(spec.key);
      return first;
    }
    const item = classifyItemOf(spec);
    if (item !== null) {
      // The P2 review (M1): one an answer task held back is classified first, as before one round; and so is
      // (2026-12-11) a self-identification question, which no answer task ever takes. 2026-12-14 (the owner's
      // reports; "AI will match them as well"): and one whose words may ask a screening fact or work authorization
      // (classify.ts mayAskScreening), which only a classify task may name, so the profile answers it, not the AI.
      if (oneRound && !normalizable && !mayAskScreening(spec) && input.ai?.classifyFirst?.has(spec.key) !== true) {
        unclassified.set(spec.key, item);
      }
      else classify.push(item);
    }
    return first;
  });
  if (input.sensitiveState === 'not-loaded' && resolved.some((field, at) => field.needsSensitive && writable(specs[at]!))) {
    return { writes: [], results: [], awaiting: [], needsSensitive: true, persistableCanaries: kept,
      ...sections };
  }
  // The canaries any label of the frame carries, the context's too: more to scan for is never less safe.
  const guard: GuardContext = { canaries: [...input.canaries, ...input.specs.flatMap(labelCanaries)], profile,
    profileIndex: profileIndex(profile), savedAnswers: input.savedAnswers,
    ...(input.submittedAnswers !== undefined ? { submittedAnswers: input.submittedAnswers } : {}),
    answerAll: input.settings.llm.answers && input.settings.modes.ai === 'all' };
  const ctx: FieldPlanContext = { input, guard, drops: new Set(),
    legal: { settings: input.settings, ...(postingCountry !== undefined ? { postingCountry } : {}) },
    phoneCodes: phoneCodesShown(classified), blockEntries };
  // Drafts (Phase 6): a free-text question no saved answer fills, with the setting on and never in a dry run, takes
  // the run's draft when there is one, and is asked for otherwise. Then answers (the owner's amendments): a question
  // nothing else settled, and no tiebreak or classification waits on, takes the run's answer, or is asked. A
  // profile-only run asks neither, and rows what only they could fill as ai-off-for-posting.
  const drafting = input.settings.llm.drafts && !input.dryRun;
  const answering = input.settings.llm.answers && !input.dryRun;
  // The `all` scope (settings.modes.ai 'all'): the pay and attention-check questions the profile leaves open are asked
  // too (2026-12-16, §63: never a legal one); a profile-only frame rows them ai-off-for-posting, as any question only
  // the AI could answer.
  const answerAll = wantedLlm.answers && input.settings.modes.ai === 'all';
  const draftContext: DraftContext = { fields: classified, revealEdges: input.revealEdges ?? [], vocab: input.vocab,
    noWorkAuthorization: input.sensitiveState === 'loaded' && profile.workAuthorization.length === 0 };
  const drafts: DraftItem[] = [];
  const answers: AnswerItem[] = [];
  const classifying = new Set<string>([...classify.map((item) => item.key), ...unclassified.keys()]);
  /** v5 p2-stream (one round): the unclassified fields asked with their answer, not as a classification. */
  const askedOnce = new Set<string>();
  /** The classification a field gets when the AI names no category: what the answer step asks it under. */
  const unknownClass: FieldClassification = { by: 'llm', llm: { kind: 'none', reason: 'unknown-field' } };
  const offAi = (row: FillResult): FillResult => (row.status === 'skipped' ? row
    : { ...row, status: 'flagged', reason: 'ai-off-for-posting', needsUserAction: true });
  // Cover letters (Phase G): TailorIT's AI may write one only where it may write any answer, and never in a dry run.
  const letterKeys: FieldKey[] = [];
  let letterText = false;
  const letterAi = !aiOff && wantedLlm.drafts;
  // 2026-12-11 (the owner): under "Only when the application requires it", an optional cover-letter field takes none.
  const lettersOnlyWhenRequired = input.lettersOnlyWhenRequired === true;
  // What this plan writes so far, in DOM order: a follow-up reads the answer above it from here, else from the page
  // (conditional.ts).
  const writing = new Map<FieldKey, WriteValue>();
  const answerAbove = (spec: FieldSpec): string[] | null => {
    const above = antecedentOf(spec, input.specs);
    return above === null ? null : answerWords(above, writing.get(above.key));
  };
  // ── 2026-12-09 (the owner's D1 and D1b: "TailorIT's AI decides the expected-salary figure"; "pay goes to the AI only
  // once v20 is accepted") ──
  /** The person allows TailorIT's AI to decide an expected salary with its pay context: the notice that says so
   *  accepted (PlanInput.payToAi), AI answers on with the `all` scope, the AI allowed for the frame, no dry run. */
  const payAi = input.payToAi === true && input.salaryFromProfile !== true && answerAll && answering && !aiOff;
  const expected = profile.preferences.expectedSalary;
  const target = expected?.kind === 'value' ? expected.value : undefined;
  /** What D1 clamps the AI's figure by: the target range, the posted pay and "Keep within the job's posted salary
   *  range". */
  const payFit: PayFit = { ...(target !== undefined ? { target } : {}),
    ...(posting.pay !== undefined ? { posted: posting.pay } : {}),
    ...(input.keepWithinPosted === true ? { keepWithinPosted: true } : {}) };
  /** The period and currency a pay field asks its figure in (D6). */
  const payFrameFor = (spec: FieldSpec): PayFrame => payFrameOf(spec, target, { ...payOf(spec),
    ...(payCountry !== undefined ? { postingCountry: payCountry } : {}) }, profile.address?.country);
  /** The pay context an expected salary's figure is placed by (payContextOf), at most once a field. */
  const payContextFor = (frame: PayFrame): AutofillPayContext | null => payContextOf(frame, target, posting,
    { years: yearsOfExperience(profile.experience, input.now), keepWithinPosted: input.keepWithinPosted === true });
  /** The lead's L1: an expected salary planned as the posted minimum, where that writes. */
  const postedMinimumPlan = (spec: FieldSpec, at: number): FieldPlan | null => {
    if (input.keepWithinPosted !== true || posting.pay === undefined) return null;
    const planned = planField(spec, resolveWith(spec, decided[at]!, { postedMinimum: true }), ctx);
    return planned.write === undefined ? null : planned;
  };
  /** An expected salary no AI answer fills (the AI not allowed, not asked, or not answering): the profile's figure (D1:
   *  "the profile minimum, clamped the same way"), else L1's posted minimum, else `left`. */
  const payFallback = (spec: FieldSpec, at: number, standing: FieldPlan, left: FieldPlan = standing): FieldPlan => {
    if (standing.write !== undefined || standing.asked !== undefined || standing.row.status === 'blocked') return standing;
    return postedMinimumPlan(spec, at) ?? left;
  };
  /** An expected salary planned with TailorIT's AI's answer: a text's figure bound by D1 and written in the box's shape
   *  (pay.ts payAnswerText), the llm-answer origin kept; a band the AI chose, unless it lies wholly outside D1's bounds,
   *  then the band holding the bound it passed (the range matcher: bandPassed). Else why it gives no figure. A text
   *  with no one figure in it: asked with the pay context (`placed`: TailorIT keeps only one plain number there), none;
   *  asked by its words alone, written as before (a range, or words, which that scope may answer). */
  const payAnswerOf = (spec: FieldSpec, at: number, standing: FieldPlan, verdict: AnswerVerdict, placed: boolean):
    FieldPlan | ReasonCode => {
    if (verdict.kind === 'none') return verdict.why;
    const { resolution } = resolved[at]!;
    const frame = payFrameFor(spec);
    const written = (planned: FieldPlan): FieldPlan | ReasonCode => (planned.write === undefined ? planned.row.reason
      : planned);
    if (verdict.kind === 'text') {
      // 2026-12-10 (audit, R2-06): an answer asked with its pay context is in units, never read in the question's
      // scale.
      const text = payAnswerText(spec, verdict.text, { ...payFit, basis: frame.period,
        ...(frame.currency !== null ? { currency: frame.currency } : {}), inUnits: placed });
      if (text === null) {
        return placed ? 'llm-invalid-output' : written(planAnswer(spec, resolution, standing.row, verdict, ctx));
      }
      return written(planAnswer(spec, resolution, standing.row, { ...verdict, text }, ctx));
    }
    const passed = bandPassed(spec, verdict.index, frame, payFit);
    if (passed === null) return written(planAnswer(spec, resolution, standing.row, verdict, ctx));
    return written(planField(spec, resolveWith(spec, decided[at]!, { placed: passed }), ctx));
  };
  /** An expected salary with an AI answer in: that answer (payAnswerOf), else the fallback (an optional question the
   *  AI had nothing for stays skipped, as planAnswer leaves it). */
  const payAnswered = (spec: FieldSpec, at: number, standing: FieldPlan, verdict: AnswerVerdict, placed: boolean):
    FieldPlan => {
    const answered = payAnswerOf(spec, at, standing, verdict, placed);
    if (typeof answered !== 'string') return answered;
    const left: FieldPlan = { row: standing.row.status === 'skipped' && QUIET_GAPS.has(answered) ? standing.row
      : rowWithout(spec, resolved[at]!.resolution.category, 'flagged', answered, 0) };
    return payFallback(spec, at, standing, left);
  };
  /**
   * An expected salary whose figure TailorIT's AI decides (payAi), with its pay context: asked whatever the profile
   * holds, its field waiting with nothing written until the answer is in (the profile's figure is the fallback, never
   * written first: a field once written is no longer waited for). Null where the AI does not decide it here: a text
   * box asking a range or one of its ends while the profile holds a range (written from that range: the AI gives one
   * figure), a field with nothing to place a figure by in its currency (no target, no posted range: asked as before,
   * by its words alone), or one the `all` scope's screens keep from the AI.
   */
  const planPayByAi = (spec: FieldSpec, at: number, standing: FieldPlan, canWrite: boolean): FieldPlan | null => {
    // A person who declined to name an expected salary keeps that answer: no figure is placed for them.
    if (expected?.kind === 'decline' || standing.asked !== undefined || standing.row.status === 'blocked') return null;
    const frame = payFrameFor(spec);
    if (target !== undefined && PAY_TEXT_KINDS.has(spec.kind)
      && payBoxAsk(payAskOf(spec), frame.period, spec.constraints.format).part !== 'single') return null;
    const context = payContextFor(frame);
    if (context === null) return null;
    const item = answerItemOf(spec, decided[at]!, resolved[at]!.resolution, standing.row, canWrite, draftContext, true,
      context);
    if (item === null) return null;
    const verdict = input.ai?.answers?.get(spec.key);
    // An answer asked with the question's category (one round) went without its pay context: asked again with it.
    if (verdict !== undefined && verdict.oneRound === undefined) return payAnswered(spec, at, standing, verdict, true);
    answers.push(item);
    return { row: standing.write === undefined ? standing.row
      : rowWithout(spec, resolved[at]!.resolution.category, 'flagged', 'llm-unavailable', 0) };
  };
  /** A question only the AI could answer, in a profile-only frame: ai-off-for-posting; an expected salary there takes
   *  L1's posted minimum first ("the AI not allowed"). */
  const payOrOff = (spec: FieldSpec, at: number, standing: FieldPlan, pay: boolean): FieldPlan => {
    const off: FieldPlan = { ...standing, row: offAi(standing.row) };
    return pay ? payFallback(spec, at, standing, off) : off;
  };
  // ── end D1 ──
  /** The keys this pass asks TailorIT's AI about (a tiebreak, a classification, a draft or an answer), so far in DOM
   *  order. */
  const askingNow = new Set<string>();
  /** 2026-12-11: the follow-ups asked with the answer above while that answer is asked too, each with the row it keeps
   *  until that answer is in (conditional-question); and those whose own answer came first, still awaited. */
  const heldFollowUps = new Map<string, { spec: FieldSpec; row: FillResult }>();
  const keptWaiting = new Set<string>();
  const planOne = (spec: FieldSpec, at: number) => {
    const field = resolved[at]!;
    const classification = decided[at]!;
    const canWrite = writable(spec);
    // 2026-12-11: a follow-up is asked of TailorIT's AI under its own words and the question it follows
    // (conditional.ts followUpLabel), so "If so, describe it" says what "it" is; its row keeps its own label.
    const above = conditionOf(spec.label) === null ? null : antecedentOf(spec, input.specs);
    const askSpec = above === null ? spec : { ...spec, label: followUpLabel(spec.label, above.label) };
    if (field.resolution.category === 'file.coverLetter' && spec.kind === 'file') {
      return { spec, ...planCoverLetter(spec, field, ctx, { letter: input.coverLetter, aiMay: letterAi, aiOff, canWrite,
        onlyWhenRequired: lettersOnlyWhenRequired, wait: (key) => letterKeys.push(key) }) };
    }
    // v3 Phase 3b: "Apply without resume": a resume upload is left for the person.
    if (input.withoutResume === true && field.resolution.category === 'file.resume' && spec.kind === 'file') {
      return { spec, row: withoutResumeRow(spec, field.resolution.category) };
    }
    // Edit with AI (the person's click): this field's draft, asked with what it holds now, written over it once in;
    // never in a dry run, a profile-only frame, or with AI-written answers off (the Phase E review, MINOR 8).
    if (input.rewrite === spec.key) {
      const standing = planField(spec, field, ctx);
      if (aiOff || input.dryRun || !input.settings.llm.drafts) return { spec, ...standing };
      const item = rewriteItemOf(spec, classification, field.resolution, standing.row, canWrite, draftContext);
      if (item !== null) {
        const verdict = input.ai?.drafts?.get(spec.key);
        if (verdict !== undefined) return { spec, ...planDraft(spec, field.resolution, verdict, ctx) };
        drafts.push(item);
      }
      return { spec, ...standing };
    }
    // 2026-12-16 (§64): a skills box or a job's description, as the person's Advanced settings say for the platform.
    const kept = advancedKept(spec, field, input.fillWhen);
    if (kept !== null) return { spec, row: kept };
    // v3 Phase 3b: a cover-letter text box takes the run's letter, typed in, rather than a draft of its own.
    if (field.resolution.category === 'freeText.coverLetter' && (spec.kind === 'textarea' || spec.kind === 'text')) {
      return { spec, ...planCoverLetterText(spec, field, ctx, { letter: input.coverLetter, aiMay: letterAi, aiOff,
        canWrite, onlyWhenRequired: lettersOnlyWhenRequired, wait: (key, text) => {
          letterKeys.push(key);
          if (text === true) letterText = true;
        } }) };
    }
    // A follow-up to the answer above ("If yes, …": conditional.ts) is never drafted or guessed until the answer above,
    // as written, is the one it follows; then it is any question, required or not (2026-12-11, the owner: "write all
    // answer without human as possible"). Where TailorIT's AI is asked the answer above in this same pass, the
    // follow-up is asked with it (the owner: "if send the request at a once, maybe able to say `If so, describe it`"),
    // and its answer is written only once the answer above is the one it follows (heldFollowUps). The profile's own
    // answer still stands.
    const condition = conditionOf(spec.label);
    const said = condition === null ? null : answerAbove(spec);
    if (condition !== null && !conditionHolds(condition, said)) {
      const standing = planField(spec, field, ctx);
      if (standing.write !== undefined || standing.asked !== undefined || standing.row.status === 'blocked') {
        return { spec, ...standing };
      }
      // jr6 RULES (JV-6): the answer above is the opposite of what it follows, and the list offers one "Not
      // Applicable".
      const notApplicable = conditionOpposed(condition, said)
        ? planNotApplicable(spec, field.resolution, classification, ctx) : null;
      if (notApplicable !== null) return { spec, ...notApplicable };
      const waiting = { spec, ...standing, row: rowWithout(spec, field.resolution.category,
        spec.required ? 'flagged' : 'skipped', 'conditional-question', standing.row.confidence) };
      if (condition.kind === 'unknown' || said !== null || above === null || !askingNow.has(above.key)) return waiting;
      heldFollowUps.set(spec.key, waiting);
    }
    // s2 core-gh (decision 14): a lazy list nothing classified is read before it is classified.
    if (readFirst.has(spec.key)) {
      const standing = planField(spec, field, ctx);
      if (standing.write !== undefined || standing.asked !== undefined || standing.row.status === 'blocked') {
        return { spec, ...standing };
      }
      return { spec, ...standing, row: rowWithout(spec, field.resolution.category, 'flagged', 'waiting-for-options',
        standing.row.confidence) };
    }
    const wouldDraft = drafting || (aiOff && wantedLlm.drafts && !input.dryRun);
    const item = wouldDraft ? draftItemOf(askSpec, classification, field.resolution, canWrite, draftContext) : null;
    if (item !== null) {
      const standing = planField(spec, field, ctx);
      if (aiOff) return { spec, ...standing, row: offAi(standing.row) };
      const verdict = input.ai?.drafts?.get(spec.key);
      if (verdict !== undefined) return { spec, ...planDraft(spec, field.resolution, verdict, ctx) };
      // 2026-12-12: a one-line box answered in the round that named it free text (one round) takes that answer, never a
      // draft as well: TailorIT's AI is not asked twice for one box. One that does not fit the box is drafted, as before.
      // 2026-12-12 (review E2): a paragraph box too (a role's "What did you enjoy most?" in a work-history block, which
      // the rules leave to TailorIT's classification): its answer was held to the draft's words.
      const once = spec.kind === 'text' || spec.kind === 'textarea' ? input.ai?.answers?.get(spec.key) : undefined;
      if (once?.oneRound !== undefined && once.kind === 'text' && answerRefusal(spec, once.text) === null) {
        return { spec, ...planAnswer(spec, field.resolution, standing.row, once, ctx) };
      }
      drafts.push(item);
      return { spec, ...standing };
    }
    const standing = planField(spec, field, ctx);
    // v5 p2-stream (one round): a field nothing classified asks its category with its answer, where the answer step
    // would ask it once classified unknown; the field stands as it is until both are in.
    if (unclassified.has(spec.key) && standing.write === undefined && standing.asked === undefined) {
      const unknown = resolveWith(spec, unknownClass);
      const asIfUnknown = planField(spec, unknown, ctx);
      const once = asIfUnknown.write === undefined && asIfUnknown.asked === undefined
        ? answerItemOf(askSpec, unknownClass, unknown.resolution, asIfUnknown.row, canWrite, draftContext, answerAll)
        : null;
      if (once !== null) {
        askedOnce.add(spec.key);
        answers.push({ ...once, classify: true, platform: spec.platform });
      }
      return { spec, ...standing };
    }
    // 2026-12-09 (the owner's D1): an expected salary's figure is TailorIT's AI's where the person allows it
    // (planPayByAi); without the AI, the profile's figure or L1's posted minimum (payFallback), and an AI answer asked
    // by the question's words alone is bound by D1 (payAnswered).
    const pay = field.resolution.category === 'salary.expected';
    // 2026-12-16 (docs/SPEC-AMENDMENTS.md §65, settings version 15's salary.decidedBy 'profile'): the extension's own,
    // never asked of TailorIT's AI: the profile's figure, else L1's posted minimum, else left for the person.
    if (pay && input.salaryFromProfile === true) return { spec, ...payFallback(spec, at, standing) };
    if (pay && payAi) {
      const byAi = planPayByAi(spec, at, standing, canWrite);
      if (byAi !== null) return { spec, ...byAi };
    }
    const wouldAnswer = answering || (aiOff && wantedLlm.answers && !input.dryRun);
    if (!wouldAnswer || standing.write !== undefined || standing.asked !== undefined || classifying.has(spec.key)) {
      return { spec, ...(pay ? payFallback(spec, at, standing) : standing) };
    }
    const question = answerItemOf(askSpec, classification, field.resolution, standing.row, canWrite, draftContext,
      answerAll);
    if (question === null) {
      // A lazy list it would answer: read first, asked at the next pass with its options (the Phase E review, M7).
      if (!answerWaitsForOptions(askSpec, classification, field.resolution, standing.row, canWrite, draftContext,
        answerAll)) {
        return { spec, ...(pay ? payFallback(spec, at, standing) : standing) };
      }
      if (aiOff) return { spec, ...payOrOff(spec, at, standing, pay) };
      return { spec, ...standing, row: rowWithout(spec, field.resolution.category, 'flagged', 'waiting-for-options',
        standing.row.confidence) };
    }
    if (aiOff) return { spec, ...payOrOff(spec, at, standing, pay) };
    const verdict = input.ai?.answers?.get(spec.key);
    // v5 p2-stream (one round): an answer asked with the question's category is used only where that category leaves
    // the question to the AI under the scope it was asked in: never for a category the profile fills (its value, or
    // today's own ask where it holds none), nor in another scope (asked again, as before).
    const asked = verdict?.oneRound;
    // 2026-12-11 (`normalize`): a one-round "no answer" TailorIT gave by the question's category alone, without asking
    // its AI (a category the profile answers: classify.ts settledByCategory), is no answer of the AI's: the question
    // is asked again, without its category.
    const byCategory = asked !== undefined && verdict?.kind === 'none' && verdict.why === 'llm-no-answer'
      && settledByCategory(input.ai?.classifications.get(spec.key));
    const usable = !byCategory && (asked === undefined || (asked === question.scope
      && !(classification.by === 'llm' && classification.llm.kind === 'category')));
    if (verdict !== undefined && usable) {
      if (pay) return { spec, ...payAnswered(spec, at, standing, verdict, false) };
      return { spec, ...planAnswer(spec, field.resolution, standing.row, verdict, ctx) };
    }
    answers.push(question);
    return { spec, ...standing };
  };
  // Planned in DOM order, so a follow-up sees what this plan writes above it; kept in the specs' order.
  const planned: Array<ReturnType<typeof planOne>> = new Array(specs.length);
  const asksNow = (key: string, one: ReturnType<typeof planOne>) => one.asked !== undefined || classifying.has(key)
    || drafts.some((item) => item.key === key) || answers.some((item) => item.key === key);
  /** Whether TailorIT's AI already gave a field its draft or answer (one it gave nothing for included). */
  const answeredFirst = (key: string) => input.ai?.drafts?.has(key) === true || input.ai?.answers?.has(key) === true;
  for (const at of specs.map((_, index) => index).sort((a, b) => specs[a]!.domOrder - specs[b]!.domOrder)) {
    const spec = specs[at]!;
    let one = planOne(spec, at);
    // 2026-12-11: a follow-up asked with the answer above keeps its conditional row until that answer is in, asked or
    // not; its own answer, in first, waits for that answer (keptWaiting), and is written only once the answer above is
    // the one it follows.
    const held = heldFollowUps.get(spec.key);
    if (held !== undefined) {
      if (!asksNow(spec.key, one) && answeredFirst(spec.key)) keptWaiting.add(spec.key);
      one = held;
    }
    if (one.write !== undefined) writing.set(spec.key, one.write.value);
    if (asksNow(spec.key, one)) askingNow.add(spec.key);
    planned[at] = one;
  }
  // jr6 RULES (U-09, ADP-17): an EEO decline box ticked only where the list beside it lacks a decline of its own.
  settleDeclineBoxes(planned, new Map(resolved.map((field) => [field.resolution.key, field.resolution])), classified,
    input.vocab);
  // jr6 RULES R4 (ICIMS-24): a school's companion box only where its list lacks the school; (U-16) a secondary phone
  // left empty beside the primary.
  settleSchoolCompanions(planned, classified, input.vocab);
  // jr7 RULES-7 R2 (the jr6 leftover): the list's "Other" beside its companion box carries no free text of its own.
  otherBesideSchoolCompanion(planned, classified);
  settleSecondaryPhones(planned, classified);
  // jr6 RULES R4 (jobvite-new-5, Sikich's optional "If yes, …" after a question answered No, fixtures jr6-sikich-step3):
  // an optional follow-up whose answer above is the opposite of what it follows is never classified (one AI round
  // less); it stays skipped, conditional-question.
  const opposed = new Set<string>(specs.filter((spec) => {
    const condition = spec.required ? null : conditionOf(spec.label);
    return condition !== null && conditionOpposed(condition, answerAbove(spec));
  }).map((spec) => spec.key));
  for (let at = classify.length - 1; at >= 0; at -= 1) if (opposed.has(classify[at]!.key)) classify.splice(at, 1);
  for (const key of opposed) unclassified.delete(key);
  // v5 p2-stream (one round): a field nothing classified whose answer was not asked with it (a draft took it, or the
  // answer step would not ask it) is classified first, as before.
  for (const [key, item] of unclassified) if (!askedOnce.has(key)) classify.push(item);
  // 2026-12-11: what the question above planned only for its answer (aboveOnly) wrote, rowed or asked is no part of the
  // output; it was planned, written and asked in its own plan.
  const own = (key: string) => !aboveOnly.has(key);
  if (aboveOnly.size > 0) {
    for (const list of [classify, drafts, answers] as Array<Array<{ key: string }>>) {
      for (let at = list.length - 1; at >= 0; at -= 1) if (!own(list[at]!.key)) list.splice(at, 1);
    }
    for (let at = letterKeys.length - 1; at >= 0; at -= 1) if (!own(letterKeys[at]!)) letterKeys.splice(at, 1);
  }
  const ownPlanned = planned.filter((field) => own(field.spec.key));
  const writes = ownPlanned.filter((field) => field.write !== undefined)
    .sort((a, b) => a.spec.domOrder - b.spec.domOrder).map((field) => field.write!);
  const tiebreaks = ownPlanned.flatMap((field) => field.asked === undefined ? [] : [field.asked]);
  // A follow-up whose answer came before the answer above it is still awaited (keptWaiting).
  const asking = new Set<string>([...classify.map((item) => item.key), ...drafts.map((item) => item.key),
    ...answers.map((item) => item.key), ...ownPlanned.filter((field) => field.asked !== undefined)
      .map((field) => field.spec.key), ...keptWaiting]);
  const awaiting = specs.filter((spec) => asking.has(spec.key) && own(spec.key)).map((spec) => spec.key);
  const cacheCandidates = input.dryRun ? [] : ownPlanned.flatMap((field) => (field.write === undefined ? []
    : field.cache ?? []));
  const savable = ownPlanned.filter((field) => savableField(field.spec, field.row, input.vocab))
    .map((field) => field.spec.key);
  // Edit with AI: the planned text boxes the page may offer it on, none still asked about (its answer comes with the
  // poll that brings it); never in a dry run, a profile-only frame, or with AI-written answers off (MINOR 8).
  const aiEditable: FieldKey[] = input.dryRun || aiOff || !input.settings.llm.drafts ? []
    : planned.flatMap((field, at) => (own(field.spec.key) && !asking.has(field.spec.key)
    && aiEditableField(field.spec, decided[at]!, resolved[at]!.resolution, field.row,
      writable(field.spec), draftContext) ? [field.spec.key] : []));
  return { writes: input.dryRun ? [] : writes, results: ownPlanned.map((field) => field.row), awaiting,
    ...(savable.length > 0 ? { savable } : {}),
    ...(awaiting.length > 0 ? { ask: { tiebreaks, classify, ...(drafts.length > 0 ? { drafts } : {}),
      ...(answers.length > 0 ? { answers } : {}) } } : {}),
    needsSensitive: false, persistableCanaries: kept, ...sections,
    ...(cacheCandidates.length > 0 ? { cacheCandidates } : {}),
    ...(ctx.drops.size > 0 ? { cacheDrops: [...ctx.drops] } : {}),
    ...(aiEditable.length > 0 ? { aiEditable } : {}),
    ...(attestation ? { aiAttestation: true as const } : {}),
    ...(letterKeys.length > 0 ? { coverLetter: { keys: letterKeys, generate: letterAi && !input.dryRun,
      ...(letterText ? { text: true as const } : {}) } } : {}) };
}
