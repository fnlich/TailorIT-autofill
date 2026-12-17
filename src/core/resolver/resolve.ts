/*
 * The resolver (docs/design/core.md §8.1, §8.6; docs/ARCHITECTURE.md "Resolver"): what a field asks for, what value to
 * put there, where it came from and how sure we are. The spec's order (autocomplete, name/id, label rules, saved
 * answers, LLM classification, unknown) is read as the evaluation order:
 *   0. a tripwire in the field's own label or description blocks it, and an attention check is the person's; both
 *      pre-empt everything;
 *   1-3. the rules decide the category (classifyByRules, Phase 1), and where they leave a list, a combobox or a radio
 *      group open, its one option that agrees makes it a consent asked as a choice (classifyRules consentChoice, the
 *      owner's decisions of 2026-11-01); one that hands the field to the person (a needsUser cause) makes it
 *      needs-user, whatever its topic's class would allow;
 *   4. a saved answer with the exact key, in a scope the category's policy allows, supplies the value: that is how
 *      saved answers beat the profile and the rules. Never for a field the classify screen withholds
 *      (screenForClassify: a sensitive topic in its label, description, section or options, an EEO answer or a decline
 *      phrase among its options): an EEO or legal question whose label names no topic ("How do you identify?" with
 *      Man, Woman, Non-binary) is the person's every time (the Phase 6 review, T6-1);
 *   5. LLM classification (Phase 4, classify.ts): a field nothing classified takes the category the LLM gave it, when
 *      planFrame has one, always flagged (answerFromLlm); otherwise it is 'unknown', and takes only a saved answer;
 *   then the value: the profile's (values.ts), or the EEO, legal and consent policy's (policy.ts), behind the
 *   sensitive part's gate, shaped for the field's kind (candidate.ts).
 *   v1.3 B: where those leave a gap (no profile value, an unknown question, free text, an EEO or legal question the
 *   profile does not answer, or the decline default the policy would choose for want of an answer), the person's own
 *   answer to the same question in an application they submitted before fills it (submitted.ts: this job's first,
 *   another job's only for a question that is not sensitive), with provenance submitted-before and the note
 *   submitted-before; one whose option the field no longer offers is not written, and is flagged submitted-option-gone.
 *   So the profile wins wherever it holds a value (the profile is what the person keeps up to date; an answer typed into
 *   one form is a fact of that day), and an earlier answer still beats any AI. A field nothing classified that one
 *   fills is classified 'submitted', so no AI classifies or answers it.
 *   v1.5 X (PLAN decision 4): between this job's own earlier answer and another job's, the answer TailorIT prepared for
 *   this job ahead of time (its job application draft: submitted.ts findDraftAnswer), with provenance prebuilt and the
 *   note prebuilt-answer: the order is a saved answer, the profile or the policy, this job's earlier answer, the draft,
 *   another job's earlier answer, then the run-start AI batch and the AI. A field nothing classified that a draft fills
 *   is classified 'prebuilt'. Never a sensitive, consent or attention-check question, nor a file.
 *   2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
 *   profiles. They will be fetched from resume."; review): the person's skills and a role's description
 *   (RESUME_ONLY_CATEGORIES) take no saved answer and no placeholder, and a field whose answer rests on the run's
 *   resume no other job's earlier answer and no prepared one. 2026-12-16 (review; the lead's D1b): a field whose answer
 *   rests on the run's resume (submitted.ts restsOnResume: those; a question of the years with something, a screening
 *   question or one the rules do not read whose words ask about a skill, skill-question.ts asksAboutSkill; a box of
 *   text the rules do not read in a job's entry) takes none of the four: the run's resume answers it, else TailorIT's
 *   AI where it may (plan/answers.ts), else the person. The years at an address or in total take all four still.
 * Confidence is classification × value here; the match multiplies in later (planFrame). An unanswered EEO, legal or
 * sensitive question, and a required field with no value, are flagged rather than skipped, so the person sees them.
 */
import {
  CLASSIFY_LLM, CLASSIFY_PREBUILT, CLASSIFY_SAVED_EXACT, CLASSIFY_SUBMITTED, FILL_AT, FLAG_AT, LABEL_RULE_CONFIDENCE,
  VALUE_EXPLICIT,
} from '../confidence';
import { attentionHits, botCheckOf, namesConsentTopic } from '../guard/attention';
import { cutInjected } from '../guard/injected';
import { hasTripwire } from '../guard/tripwire';
import { searchCandidates, type SearchExtras } from '../matcher/candidates';
import { dialCodeOf } from '../matcher/dialCode';
import { intendedText } from '../matcher/intended';
import { prepareOptions } from '../matcher/prepare';
import { SEARCH_LIST_MIN_OPTIONS } from '../matcher/searchLimits';
import { typeaheadQueries } from '../matcher/typeahead';
import type { PlanSensitiveState } from '../plan/types';
import { normalize, normalizeLabel } from '../text/normalize';
import type { FieldSpec } from '../types/field';
import type { ReasonCode } from '../types/fill';
import type { FieldCategory, FileRef, IntendedValue } from '../types/intent';
import type { Action, Classifier, Resolution } from '../types/match';
import type { Profile, Ymd } from '../types/profile';
import type { SavedAnswer } from '../types/saved';
import type { Settings } from '../types/settings';
import type { SubmittedAnswer } from '../types/submitted';
import type { VisibleText } from '../types/text';
import type { Vocab } from '../vocab/types';
import { none, NOTE_REASONS, SHAPE_OF_KIND, value, type Candidate, type Choice, type ValueResult } from './candidate';
import { policyClassOf } from './categories';
import { NORMALIZED_CLOSED_CATEGORIES, screenForClassify, type LlmClassification } from './classify';
import {
  agreementKindsOf, classifyByRules, consentChoice, consentChoiceOption, countryListChoice, legacyConsentKindsOf,
  textsNameMoreOf,
  type RuleClassification,
} from './classifyRules';
import { dateIso, dateText, type DateParts } from './format';
import {
  AI_OPENABLE_CAUSES, asksToAgree, EEO_DECLINE_BOX_RULE, statementPolarity, type NeedsUserCause,
} from './labelRules';
import type { PayContext } from './pay';
import {
  agreementValue, consentChoiceOf, consentValue, countriesNamed, eeoDeclineBoxValue, eeoDeclineDefault, eeoValue,
  employmentStatusValue, handOffValue, inCountryValue,
  inListedRegionValue, legalValue, policyResidenceValue, residesInValue, sensitiveGate, signatureDateValue,
  type LegalContext,
} from './policy';
import { findSavedAnswer, type CompanyScope } from './saved';
import { findDraftAnswer, findSubmittedAnswer, restsOnResume } from './submitted';
import {
  descriptionForms, isRoleDescription, placeholderAsked, placeholderForNo, previouslyEmployedValue, profileValue,
  type BlockEntries,
} from './values';
import { askedAs } from './yesNoPair';

/** jr7 RULES-7 R2 (UKGR-V2, UKG Ready's "Please type your full name to confirm: …", snapshot7 secure7.saashr): a
 *  signature prompt that shows the name to type after its colon. */
const NAME_SHOWN = /\btype\s+(?:in\s+)?your\s+(?:full\s+)?(?:legal\s+)?name\s+(?:to\s+(?:confirm|sign)\s*)?(?:as\s+(?:shown|written)\s*)?:\s*\S/i;

/** jr7 RULES-7 (ADP7-3): the boxes of text a yes-or-no answer is typed into. */
const TYPED_YES_NO_KINDS: ReadonlySet<FieldSpec['kind']> = new Set<FieldSpec['kind']>(['text', 'textarea']);

/** What the resolver reads besides the field. */
export interface ResolveContext {
  profile: Profile;
  sensitiveState: PlanSensitiveState;
  savedAnswers: readonly SavedAnswer[];
  settings: Settings;
  vocab: Vocab;
  now: Ymd;
  /** The company the form belongs to, for answers saved for one company; absent when unknown. */
  company?: CompanyScope;
  /** The form has its own control for the phone's country code in this field's section. */
  separatePhoneCountry?: boolean;
  /** The posting's country (ISO alpha-2), for interpretation 1 (the lookup's location: postingCountryOf); absent when
   *  unknown. */
  postingCountry?: string;
  /** The posting's company (the lookup's), for "Have you worked here before?"; absent when unknown. */
  postingCompany?: string;
  /** The profile entry each block of an assigned repeatable section is filled from (steps/blocks.ts, Phase 5). */
  blockEntries?: BlockEntries;
  /** 2026-12-11: a reference field's place among the frame's fields of its kind that name no reference's number
   *  (plan/frame.ts referencePlaces): the reference it is about (values.ts). */
  referenceAt?: number;
  /** jr7 RULES-7 (ICIMS7-05): the field's block shows an "I currently work here" box (values.ts currentEndDate). */
  currentBox?: boolean;
  /** The run used no AI at all (a profile-only frame, and no AI asked for its application before): an "I did not use
   *  AI" attestation is then true, and ticked (the owner's decision of 2026-11-01). */
  aiFree?: boolean;
  /** v1.3 B: the person's answers in applications they submitted before (TailorIT's known questions, the worker's
   *  memory for the run): they fill a gap the profile leaves (submitted.ts). Absent: none known. */
  submitted?: readonly SubmittedAnswer[];
  /** 2026-12-09 (D1, D6): what a pay answer reads besides the profile (pay.ts): the job's posted pay, the person's
   *  "Keep within the job's posted salary range", and the period the field's section's pay basis takes. Absent: none
   *  known (the expected pay is then the profile's minimum, in the question's period). Wave 2: the posting's country the
   *  lookup names (its countryCode), before the one its location names; a figure the plan placed, or L1's posted
   *  minimum (pay.ts PayContext). */
  pay?: PayContext;
}

/** 2026-12-09 (D1, D6): the categories a pay answer is made for, which read the pay context. */
const PAY_CATEGORIES: ReadonlySet<FieldCategory> = new Set<FieldCategory>(['salary.expected', 'salary.currency',
  'salary.period']);

/** The pay context a pay field's value reads (values.ts): the plan's, with the posting's country (the lookup's
 *  countryCode, 2026-12-09 wave 2; else its location's; else the one country the field's own help text names: an engine
 *  rule's "Target job country: United States (US)") for its currency (D6). Undefined for any other field. */
function payContextOf(category: FieldCategory, spec: FieldSpec, ctx: ResolveContext): PayContext | undefined {
  if (!PAY_CATEGORIES.has(category)) return undefined;
  const known = ctx.pay?.postingCountry ?? ctx.postingCountry;
  const described = known === undefined && category === 'salary.currency'
    ? countriesNamed(spec.description, ctx.vocab) : [];
  const country = known ?? (described.length === 1 ? described[0] : undefined);
  return { ...ctx.pay, ...(country !== undefined ? { postingCountry: country } : {}) };
}

/** What decided a field's category, before any value: a tripwire in its label, an attention check, the rules, the
 *  LLM (step 5, Phase 4: classify.ts's judgement of its answer, or of the screen that kept the field from it), or
 *  nothing. */
export type FieldClassification =
  | { by: 'tripwire'; rules: RuleClassification | null }
  /** `botCheck`: a bot check (guard/attention.ts botCheckOf, the audit of 2026-11-06), the person's alone. */
  | { by: 'attention'; patternId: string; consent: FieldCategory | null; botCheck?: true }
  | { by: 'rules'; rules: RuleClassification }
  | { by: 'llm'; llm: LlmClassification }
  | { by: 'none' };

/** Step 0 and steps 1 to 3 (§8.1): the tripwire in the field's own text, then attention checks, then the rules; with
 *  the vocabulary, a consent asked as a choice where the rules leave it open (classifyRules consentChoice: one
 *  option that plainly agrees, as the live BeyondTrust form's "Acknowledge/Confirm"). */
export function classifyField(field: FieldSpec, vocab?: Vocab): FieldClassification {
  // Core pass Z2 of 2026-11-06: a Yes/No pair of checkboxes is classified as the Yes/No radio it asks (yesNoPair.ts).
  const spec = askedAs(field);
  if (hasTripwire(spec.label as VisibleText) || hasTripwire(spec.description as VisibleText)) {
    return { by: 'tripwire', rules: classifyByRules(spec) };
  }
  // A bot check (the audit of 2026-11-06, S-2 and S-3) comes before any consent reading: a site's own "I'm not a robot"
  // box is never ticked, and "Are you a robot?" or a sum is never answered.
  const bot = botCheckOf(spec.label, spec.description, spec.kind);
  if (bot !== null) return { by: 'attention', patternId: bot, consent: null, botCheck: true };
  const attention = attentionHits(spec.label, spec.description);
  if (attention.length > 0) {
    let consent: FieldCategory | null = null;
    if (namesConsentTopic(spec.label, spec.description)) {
      const rules = classifyByRules(spec);
      const category = rules?.category ?? rules?.asks;
      consent = category !== undefined && policyClassOf(category) === 'consent' ? category : 'consent.other';
    }
    return { by: 'attention', patternId: attention[0]!, consent };
  }
  const rules = classifyByRules(spec);
  const choice = vocab === undefined ? null : consentChoice(spec, rules, vocab);
  if (choice !== null) return { by: 'rules', rules: choice };
  // 2026-12-16 (§65): where the person is, asked over a few countries (classifyRules countryListChoice).
  const country = vocab === undefined ? null
    : countryListChoice(spec, rules, (text) => countriesNamed(text, vocab).length === 1);
  if (country !== null) return { by: 'rules', rules: country };
  return rules === null ? { by: 'none' } : { by: 'rules', rules };
}

/** The value in the shape the field's kind takes. */
export type Shaped =
  /** `shorter` (jr6 RULES R4, U-17): a place's shorter forms, for a box whose maxlength the whole text passes.
   *  2026-12-15: and a role description's, its leading whole lines (values.ts descriptionForms). */
  | { shape: 'text'; text: string; shorter?: string[] }
  /** `search` (v4, drop): the candidate answers a long list's search types when none of its options read is the value
   *  (listSearchFor). */
  | { shape: 'choice'; choice: Choice; search?: string[] }
  | { shape: 'set'; set: Choice[] }
  | { shape: 'check'; check: boolean }
  | { shape: 'date'; iso: string }
  | { shape: 'file'; ref: FileRef }
  | { shape: 'search'; queries: string[]; choice: Choice };

/** The resolver's full answer for one field: the Resolution, the value shaped for the field, and whether the field
 *  waits for the sensitive part. */
export interface ResolvedField {
  resolution: Resolution;
  /** Null when nothing is to be written. */
  shaped: Shaped | null;
  /** The field needs the sensitive part, which is not loaded yet (planFrame then asks the worker to fetch it). */
  needsSensitive: boolean;
}

/** The action a confidence gives (§8.6): fill at FILL_AT or more, fill and flag from FLAG_AT, else leave blank. A
 *  value that must always be flagged is filled and flagged at most. v4 (D2): 'fill-and-flag' fills like 'fill' (the
 *  planner rows it verified, with its reason), so the band only says how sure the fill was; below FLAG_AT the field is
 *  left empty, silently, unless the AI answers it where the person's AI mode allows (plan/answers.ts). */
export function actionFor(confidence: number, alwaysFlag: boolean): Action {
  if (confidence >= FILL_AT && !alwaysFlag) return 'fill';
  if (confidence >= FLAG_AT) return 'fill-and-flag';
  return 'leave-blank';
}

/** v4 (D5): the causes for which a consent the rules hand over is decided by the Consents mode instead. A kind that
 *  cannot hold the answer, a reading another source contradicts and a question about how the application was made stay
 *  unanswered (never ticked: the extension is automation itself). */
const DECIDED_CONSENT_CAUSES: ReadonlySet<NeedsUserCause> = new Set<NeedsUserCause>(['binding-waiver',
  'description-only']);

/** Why a field handed to the person is so, as the panel words it: by the class of what it asks, or a conflict. */
function needsUserReason(cause: NeedsUserCause, asks: FieldCategory): ReasonCode {
  if (cause === 'source-conflict') return 'classification-conflict';
  if (cause === 'how-made') return 'how-application-made';
  switch (policyClassOf(asks)) {
    case 'legal':
      return 'legal-not-in-profile';
    case 'eeo':
      return 'eeo-not-in-profile';
    case 'consent':
      return 'consent-requires-user';
    case 'sensitive':
      return 'no-profile-value';
    case 'attention':
      return 'attention-check';
    case 'free-text':
      return 'free-text-requires-user';
    default:
      return 'unknown-field';
  }
}

/** A saved answer as a candidate (provenance 'saved'): option labels matched as text, a text typed, a box ticked. */
function savedCandidate(answer: SavedAnswer): Candidate {
  const origin = { provenance: 'saved' as const, savedAnswerId: answer.id };
  const { answer: saved } = answer;
  switch (saved.kind) {
    case 'options': {
      const set = saved.labels.map((label): Choice => ({ intended: intendedText(label), domain: 'generic' }));
      return { origin, confidence: 1, set, ...(set.length === 1 ? { choice: set[0]! } : {}) };
    }
    case 'text':
      return { origin, confidence: 1, text: saved.text, choice: { intended: intendedText(saved.text), domain: 'generic' } };
    case 'checked':
      return { origin, confidence: 1, check: saved.checked };
  }
}

/** v1.3 B: an earlier submitted answer as a candidate (provenance submitted-before, the note submitted-before): option
 *  labels matched as text, a text typed, a box ticked. */
function submittedCandidate(answer: SubmittedAnswer): Candidate {
  const origin = { provenance: 'submitted-before' as const, submittedId: answer.id, sameJob: answer.sameJob };
  const note = 'submitted-before' as const;
  const { answer: given } = answer;
  switch (given.kind) {
    case 'options': {
      const set = given.labels.map((label): Choice => ({ intended: intendedText(label), domain: 'generic' }));
      return { origin, confidence: 1, note, set,
        ...(set.length === 1 ? { choice: set[0]!, text: given.labels[0]! } : {}) };
    }
    case 'text':
      return { origin, confidence: 1, note, text: given.text,
        choice: { intended: intendedText(given.text), domain: 'generic' } };
    case 'checked':
      return { origin, confidence: 1, note, check: given.checked };
  }
}

/** v1.5 X (PLAN decision 4): an answer TailorIT prepared for this job as a candidate (provenance prebuilt, the note
 *  prebuilt-answer): option labels matched as text, a text typed, a box ticked (a lone box only on an affirmative
 *  statement, as any AI answer). */
function prebuiltCandidate(answer: SubmittedAnswer): Candidate {
  const origin = { provenance: 'prebuilt' as const, draftId: answer.id };
  const note = 'prebuilt-answer' as const;
  const { answer: given } = answer;
  switch (given.kind) {
    case 'options': {
      const set = given.labels.map((label): Choice => ({ intended: intendedText(label), domain: 'generic' }));
      return { origin, confidence: 1, note, set,
        ...(set.length === 1 ? { choice: set[0]!, text: given.labels[0]! } : {}) };
    }
    case 'text':
      return { origin, confidence: 1, note, text: given.text,
        choice: { intended: intendedText(given.text), domain: 'generic' } };
    case 'checked':
      return { origin, confidence: 1, note, check: given.checked };
  }
}

/** v1.3 B: the gaps an earlier submitted answer may fill (resolveField): the profile holds no value, the question is
 *  unknown or free text, or an EEO or legal question the profile leaves unanswered. Never a gap the profile decided
 *  (an end date a current job has none of), nor one only the person may fill. 2026-12-12 (review C5): and relatives
 *  the person named at a company the question does not tell (policy.ts relativesValue's low-confidence, the one value
 *  result of that reason): a legal question, so only this job's own earlier answer fills it (submitted.ts), once the
 *  sensitive part is loaded. */
const SUBMITTED_GAPS: ReadonlySet<ReasonCode> = new Set<ReasonCode>(['no-profile-value', 'unknown-field',
  'free-text-requires-user', 'eeo-not-in-profile', 'legal-not-in-profile', 'criminal-not-covered',
  'work-auth-country-unknown', 'low-confidence']);

/** The months, by their English names, as a list of months shows them. */
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October',
  'November', 'December'] as const;

/** Which part of a date a field asks for, by its label's last word: "Start Date month" and "Start date year", as
 *  Ashby's Education block (its adapter's suffixes) and Greenhouse's education fields name them; null otherwise.
 *  jr6 RULES: the day too (ICIMS-10: iCIMS's "Start Date (if you do not know the day, enter 1) day", the label
 *  contract's "<base label> month/day/year"), and the last word outside the label's brackets (U-02: UltiPro's "From
 *  Year (YYYY)"). */
export function datePartOf(label: string): 'month' | 'day' | 'year' | null {
  const read = label.replace(/\([^()]*\)/g, ' ').trim().toLowerCase();
  const last = read.split(/\s+/).at(-1);
  if (last === 'month' || last === 'day' || last === 'year') return last;
  // 2026-12-16 (§62): a date of birth's part named before it ("Year of birth", "What is your month of birth?").
  const ofBirth = /\b(month|day|year)\s+of\s+birth\W*$/.exec(read)?.[1];
  return ofBirth === 'month' || ofBirth === 'day' || ofBirth === 'year' ? ofBirth : null;
}

/** jr6 RULES (ICIMS-10): the day an option's label names ("1", "01", "1st"), or null. */
export function dayOfLabel(label: string): number | null {
  const found = /^0?([1-9]|[12]\d|3[01])(?:st|nd|rd|th)?$/i.exec(label.trim());
  return found === null ? null : Number(found[1]);
}

/** jr6 RULES (ICIMS-10): a day part's day: the date's own, else the 1st, as iCIMS's label asks ("if you do not know
 *  the day, enter 1") and Jobright's ./operations fillDateField does (cited). */
const dayOf = (date: DateParts) => date.d ?? 1;

/** The month an option's label names: its English name or abbreviation ("January", "Jan", "Sept."), its number ("1",
 *  "01"), or both ("01 - January", "1. Jan"); null for any other label, and for a label whose parts name two months. */
export function monthOfLabel(label: string): number | null {
  const words = label.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word !== '');
  if (words.length === 0 || words.length > 2) return null;
  let month: number | null = null;
  for (const word of words) {
    let named: number | null = null;
    if (/^\d{1,2}$/.test(word)) {
      const number = Number(word);
      named = number >= 1 && number <= 12 ? number : null;
    } else {
      const at = MONTH_NAMES.findIndex((name) => name.toLowerCase() === word
        || (word.length >= 3 && name.toLowerCase().startsWith(word) && (word.length === 3 || word === 'sept')));
      named = at < 0 ? null : at + 1;
    }
    if (named === null || (month !== null && month !== named)) return null;
    month = named;
  }
  return month;
}

/** A date's part as a list of months or of years answers it (datePartOf). The year is its four digits. The month is the
 *  option the list itself shows for it, read by monthOfLabel ("Aug", "08", "08 - August"), when the list is read and
 *  exactly one option names it; a list whose options name months but none or several of them this one has no answer
 *  (flagged); otherwise its English name, which the matcher then finds among the options. Undefined for any other
 *  label, and for a month the date lacks. */
export function datePartChoice(label: string, date: DateParts, options: FieldSpec['options'] = 'lazy'): Choice | undefined {
  const part = datePartOf(label);
  if (part === 'year') return { intended: intendedText(String(date.y)), domain: 'generic' };
  // jr6 RULES (ICIMS-10): the day, as the list itself shows it ("01" or "1") when it names days.
  if (part === 'day') {
    const day = dayOf(date);
    if (options !== 'lazy') {
      const read = options.map((option) => cutInjected(option.label).clean.trim());
      const named = read.filter((label) => dayOfLabel(label) === day);
      if (named.length === 1) return { intended: intendedText(named[0]!), domain: 'generic' };
      if (named.length > 1 || read.some((label) => dayOfLabel(label) !== null)) return undefined;
    }
    return { intended: intendedText(String(day)), domain: 'generic' };
  }
  if (part !== 'month' || date.m === undefined || date.m < 1 || date.m > 12) return undefined;
  if (options !== 'lazy') {
    const read = options.map((option) => cutInjected(option.label).clean.trim());
    const named = read.filter((label) => monthOfLabel(label) === date.m);
    if (named.length === 1) return { intended: intendedText(named[0]!), domain: 'generic' };
    if (named.length > 1 || read.some((label) => monthOfLabel(label) !== null)) return undefined;
  }
  return { intended: intendedText(MONTH_NAMES[date.m - 1]!), domain: 'generic' };
}

/** A dial code as the profile's phone gives it (values.ts contact.phoneCountry: "+1"). */
const DIAL_CODE_TEXT = /^\+\d{1,4}$/;

/**
 * v4 (drop): the candidate answers a long list's search types when none of its options read is the value
 * (plan/frame.ts planChoice; core/matcher/candidates.ts): only for a combobox, the one kind a frame searches (dom/widgets'
 * searchesList: its adapter declared it and its text box filters its list as typed), whose list is long
 * (SEARCH_LIST_MIN_OPTIONS options or more) or was read only in part, and only for the profile's value (a typed query is
 * the profile's, transform typeahead.query). A phone-country list whose options show a dial code ("Canada +1",
 * Greenhouse's) is also searched by the person's dial code ("+1"). None for a search's own results.
 */
function listSearchFor(spec: FieldSpec, candidate: Candidate, choice: Choice, vocab: Vocab): string[] {
  if (spec.kind !== 'combobox' || spec.options === 'lazy' || spec.searchResults === true
    || candidate.origin.provenance !== 'profile') return [];
  if (spec.optionsPartial !== true && spec.options.length < SEARCH_LIST_MIN_OPTIONS) return [];
  const dial = candidate.text?.trim() ?? '';
  const showsDialCodes = DIAL_CODE_TEXT.test(dial) && spec.options.some((option) => dialCodeOf(option.label) !== null);
  return searchCandidates(choice.intended, vocab, searchPlace(candidate, choice),
    { ...(showsDialCodes ? { dialCode: dial } : {}), ...searchKind(choice), ...postalSearch(candidate) });
}

/** jr6 fix (REVC-3): the place a search types besides the value. A city's place parts only read the results ("Austin,
 *  Texas, United States"); its queries stay the city as the profile writes it ("Austin"), as before. A location's
 *  (location.current) are typed too ("Austin, TX", "Austin, Texas"). */
function searchPlace(candidate: Candidate, choice: Choice): Choice['place'] {
  return candidate.origin.provenance === 'profile' && candidate.origin.path === 'address.city' ? undefined : choice.place;
}

// s2 core-wd: what else a search types.

/** A referral source's kind (Choice.fallback), which a search types as its reduced style (matcher/candidates.ts). */
function searchKind(choice: Choice): SearchExtras {
  const kind = choice.fallback?.intended;
  return kind?.kind === 'entity' && kind.id !== null ? { kind: kind.id } : {};
}

/** What a remote search types besides the value's spellings: a referral source's kind, and a phone country's dial
 *  code (Workday's Country Phone Code lists "United States of America (+1)": the wd study §1). */
function remoteSearchExtras(spec: FieldSpec, candidate: Candidate, choice: Choice): SearchExtras {
  const dial = candidate.text?.trim() ?? '';
  const phoneCountry = choice.domain === 'country' && candidate.origin.provenance === 'profile'
    && candidate.origin.path === 'contact.phone' && DIAL_CODE_TEXT.test(dial);
  return { ...(phoneCountry && spec.kind === 'typeahead-remote' ? { dialCode: dial } : {}), ...searchKind(choice),
    ...postalSearch(candidate) };
}

/** jr6 RULES R3 (O2): a search for the profile's postal code types its five digits, then its first three. */
function postalSearch(candidate: Candidate): SearchExtras {
  return candidate.origin.provenance === 'profile' && candidate.origin.path === 'address.postalCode'
    ? { postalCode: true } : {};
}

// end s2 core-wd

/** The value in the shape the field's kind takes (candidate.ts), and whether its layout was guessed; null when the
 *  value has no such shape. A date for a list of months or of years is its part (datePartChoice), and for a text box
 *  that asks for its year (Greenhouse's "Start date year") its four digits. */
export function shapeFor(spec: FieldSpec, candidate: Candidate, vocab: Vocab): { shaped: Shaped; guessed: boolean } | null {
  const plain = (shaped: Shaped) => ({ shaped, guessed: false });
  switch (SHAPE_OF_KIND[spec.kind]) {
    case 'text': {
      // 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
      // profiles. They will be fetched from resume."): a role's description, the run's resume's, on one line in a
      // one-line box (which drops line breaks, so it would read back otherwise), with shorter forms by whole lines.
      const forms = candidate.text !== undefined && isRoleDescription(candidate.origin)
        ? descriptionForms(candidate.text, spec.kind) : [];
      const whole = forms[0];
      if (whole !== undefined) {
        return plain({ shape: 'text', text: whole, ...(forms.length > 1 ? { shorter: forms.slice(1) } : {}) });
      }
      if (candidate.text !== undefined) {
        const shorter = shorterPlaces(candidate.text, candidate.choice?.place);
        return plain({ shape: 'text', text: candidate.text, ...(shorter.length > 0 ? { shorter } : {}) });
      }
      if (candidate.date === undefined) return null;
      if (datePartOf(spec.label) === 'year') return plain({ shape: 'text', text: String(candidate.date.y) });
      // jr6 RULES (ICIMS-10): a box of two characters at most that asks for the day takes the day alone.
      if (datePartOf(spec.label) === 'day' && (spec.constraints.maxLength ?? Infinity) <= 2) {
        return plain({ shape: 'text', text: String(dayOf(candidate.date)) });
      }
      const laid = dateText(candidate.date, spec.constraints);
      return laid === null ? null : { shaped: { shape: 'text', text: laid.text }, guessed: laid.guessed };
    }
    case 'choice': {
      const choice = candidate.choice ?? (candidate.set?.length === 1 ? candidate.set[0] : undefined)
        ?? (candidate.date === undefined ? undefined : datePartChoice(spec.label, candidate.date, spec.options));
      if (!choice) return null;
      const search = listSearchFor(spec, candidate, choice, vocab);
      return plain({ shape: 'choice', choice, ...(search.length > 0 ? { search } : {}) });
    }
    case 'set': {
      const set = candidate.set ?? (candidate.choice ? [candidate.choice] : undefined);
      return set && set.length > 0 ? plain({ shape: 'set', set }) : null;
    }
    case 'check':
      return candidate.check === undefined ? null : plain({ shape: 'check', check: candidate.check });
    case 'date': {
      if (candidate.date === undefined) return null;
      // jr7 RULES-7 (DF7-04): a month-precision date in a full-date control is the month's 1st, guessed (flagged).
      const laid = dateIso(candidate.date, spec.constraints);
      return laid === null ? null : { shaped: { shape: 'date', iso: laid.iso }, guessed: laid.guessed };
    }
    case 'file':
      return candidate.file ? plain({ shape: 'file', ref: candidate.file }) : null;
    case 'search': {
      const choice = candidate.choice ?? (candidate.text !== undefined
        ? { intended: intendedText(candidate.text), domain: 'generic' as const } : undefined);
      if (!choice) return null;
      const queries = typeaheadQueries(choice.intended, vocab, searchPlace(candidate, choice),
        remoteSearchExtras(spec, candidate, choice));
      return queries.length === 0 ? null : plain({ shape: 'search', queries, choice });
    }
  }
}

/** jr6 RULES R4 (U-17: UltiPro's experience "Location", maxlength 20, fixtures/ultipro/resume-review; Jobright cuts
 *  it to 20 characters: ours never cuts a value): a place's shorter forms built from its parts, shortest last: its city
 *  with its region's code ("San Francisco, CA"), then its city alone; none for a value that is no place. */
function shorterPlaces(text: string, place: Choice['place']): string[] {
  const city = place?.city?.trim() ?? '';
  if (city === '') return [];
  const code = place?.region?.code?.trim() ?? '';
  return [...new Set([code === '' ? '' : `${city}, ${code}`, city])]
    .filter((form) => form !== '' && form.length < text.trim().length);
}

/** The intended value a shaped value stands for, for the Resolution. */
function intendedOf(shaped: Shaped): IntendedValue {
  switch (shaped.shape) {
    case 'text':
      return { kind: 'text', text: shaped.text };
    case 'choice':
    case 'search':
      return shaped.choice.intended;
    case 'set':
      return { kind: 'set', items: shaped.set.map((choice, priority) => ({ value: choice.intended, priority })) };
    case 'check':
      return { kind: 'boolean', value: shaped.check };
    case 'date': {
      const [y, m, d] = shaped.iso.split('-').map(Number);
      return { kind: 'date', y: y!, ...(m !== undefined ? { m } : {}), ...(d !== undefined ? { d } : {}) };
    }
    case 'file':
      return { kind: 'file', file: shaped.ref };
  }
}

/** s2 core-gh (decision 8): the kinds the N/A rule types its placeholder into. */
const PLACEHOLDER_KINDS: ReadonlySet<FieldSpec['kind']> = new Set<FieldSpec['kind']>(['text', 'textarea']);

/** 2026-12-13: the consent kinds of the basic information that were read as other kinds before (policy.ts
 *  ConsentContext.legacy). */
const PROFILE_CHOSEN_CONSENTS: ReadonlySet<FieldCategory> = new Set<FieldCategory>(['consent.whatsapp',
  'consent.otherJobs']);

/** The kinds a consent may be asked on as a choice among options (policy.ts ConsentContext.list). */
const LIST_KINDS: ReadonlySet<FieldSpec['kind']> = new Set<FieldSpec['kind']>(['radio', 'select', 'combobox']);

/** The legal context of a resolution: the settings, the day, the posting's country and company where known. */
function legalContextOf(ctx: ResolveContext): LegalContext {
  return { settings: ctx.settings, now: ctx.now,
    ...(ctx.postingCountry !== undefined ? { postingCountry: ctx.postingCountry } : {}),
    ...(ctx.postingCompany !== undefined ? { postingCompany: ctx.postingCompany } : {}) };
}

/** The value of a classified field, by its class (§8.2): the profile's, the policy's, or none. */
function valueOf(category: FieldCategory, rules: RuleClassification, spec: FieldSpec, ctx: ResolveContext): ValueResult {
  const { profile, settings, vocab, now } = ctx;
  switch (policyClassOf(category)) {
    case 'legal':
      return legalValue(category, spec, profile, vocab, legalContextOf(ctx));
    case 'eeo':
      // jr6 RULES (U-09, ADP-17): a lone box that declines the question beside it.
      if (rules.rule === EEO_DECLINE_BOX_RULE.id) return eeoDeclineBoxValue(category, profile);
      return eeoValue(category, spec, profile, settings, vocab);
    case 'consent':
      // jr6 RULES (JV-1, JZ-15, workday-new-1): today beside a signature, on the signature's terms.
      if (category === 'consent.signatureDate') return signatureDateValue(spec, settings, now);
      // 2026-12-16 (§62): checks and agreements, from the profile's answer to each; otherwise as the field was read
      // before them: a consent as before, anything else the person's.
      if (category === 'consent.agreement') {
        return agreementValue(agreementKindsOf(spec), profile, { required: spec.required,
          choice: consentChoiceOption(spec, vocab), list: LIST_KINDS.has(spec.kind) }, () => {
          // An AI's use read before as an "I did not use AI" attestation is the person's too.
          const before = classifyByRules(spec, { noAgreements: true });
          return before?.category !== undefined && before.needsUser === undefined
            && policyClassOf(before.category) === 'consent' && before.category !== 'consent.agreement'
            && before.category !== 'consent.aiAttestation' && !(before.consentKinds ?? []).includes('consent.aiAttestation')
            ? valueOf(before.category, before, spec, ctx) : none('consent-requires-user', true, true);
        });
      }
      return consentValue(category, rules.consentKinds, profile, settings,
        { required: spec.required, aiFree: ctx.aiFree === true, choice: consentChoiceOption(spec, vocab),
          list: LIST_KINDS.has(spec.kind),
          // jr6 RULES R3 (ICIMS-15): a signature asked as a box.
          ...(spec.kind === 'checkbox' ? { box: true } : {}),
          // Only DECIDED_CONSENT_CAUSES reach here with a needsUser (resolveField hands every other cause over); a
          // consent read from its help text alone is decided by its kinds, as any (the v4 review, security M3).
          ...(rules.needsUser === 'binding-waiver' ? { bindingWaiver: true as const } : {}),
          // jr7 RULES-7 R2 (UKGR-V2): a prompt that shows the name to type.
          ...(NAME_SHOWN.test(`${spec.label} ${spec.description}`) ? { namePrompt: true as const } : {}),
          // 2026-12-13: how a WhatsApp or other-jobs consent was read before, for a person who has made no choice.
          ...((rules.consentKinds ?? [category]).some((kind) => PROFILE_CHOSEN_CONSENTS.has(kind))
            ? { legacy: legacyConsentKindsOf(spec) } : {}),
          // 2026-12-14 (the final review): a text-message consent that names more than texts about the application.
          ...((rules.consentKinds ?? [category]).includes('consent.sms') && textsNameMoreOf(spec)
            ? { textsBeyond: true as const } : {}),
          // 2026-12-16 (§62): the checks and agreements it names besides.
          ...(agreementKindsOf(spec).length > 0 ? { agreements: agreementKindsOf(spec) } : {}) });
    case 'attention':
      return none('attention-check', true, true);
    case 'free-text':
      // v3 Phase 3b: a cover-letter text box takes the run's letter's words, once the worker holds them.
      if (category === 'freeText.coverLetter' && profile.coverLetter?.text !== undefined) {
        return profileValue(category, { spec, profile, vocab, now, separatePhoneCountry: false });
      }
      return none('free-text-requires-user', true, true);
    case 'unknown':
      // 2026-12-16 (§63): a list of statuses at the company ("I am currently an employee at …", "I have never worked
      // for …") from the work history and each role's employment type, before the yes or no.
      return category === 'screening.previouslyEmployed'
        ? employmentStatusValue(spec, profile, ctx.postingCompany, vocab)
          ?? previouslyEmployedValue(profile, ctx.postingCompany, `${spec.label} ${spec.description}`)
        : none('unknown-field', false);
    default:
      // jr6 RULES (JV-9, JV-17): a choice read from the list's own words and the profile's address.
      if (category === 'location.policyResidence') return policyResidenceValue(spec, profile, vocab);
      if (category === 'location.residesIn') return residesInValue(spec, profile, vocab);
      // jr6 RULES R3 (JZ-11): living or working in a country the question names, from the address.
      if (category === 'location.inCountry') return inCountryValue(spec, profile, vocab);
      // jr7 RULES-7 R2 (RBP7-08): living in one of the states a question lists, from the address.
      if (category === 'location.inListedRegion') return inListedRegionValue(spec, profile, vocab);
      // jr6 RULES R3 (ICIMS-21, JV-8, JZ-9): the state the person lives in, asked as a question.
      if (category === 'address.region' && RESIDENCE_STATE_RULES.has(rules.rule)) {
        return residenceStateValue(spec, rules.rule, profileValue(category, { spec, profile, vocab, now,
          separatePhoneCountry: false }), vocab);
      }
      return profileValue(category, { spec, profile, vocab, now, separatePhoneCountry: ctx.separatePhoneCountry ?? false,
        ...(ctx.blockEntries ? { blockEntries: ctx.blockEntries } : {}),
        ...(ctx.referenceAt !== undefined ? { referenceAt: ctx.referenceAt } : {}),
        ...(ctx.currentBox === true ? { currentBox: true } : {}),
        // 2026-12-09 (D1, D6): a pay field's context.
        ...(PAY_CATEGORIES.has(category) ? { pay: payContextOf(category, spec, ctx)! } : {}) });
  }
}

/** jr6 RULES R3: the rules that read a question as the state the person lives in (labelRules). */
const RESIDENCE_STATE_RULES: ReadonlySet<string> = new Set(['label.residence-state', 'label.work-state']);
/** An option that says none of the list is the answer ("none of these", "None of the above", "Other", "Not listed"). */
const NONE_OF_THESE = /^(?:none\s+of\s+(?:these|the\s+above|the\s+listed)|other(?:\s+state)?|not\s+listed|my\s+state\s+is\s+not\s+listed|n\/?a)\b/i;

/**
 * jr6 RULES R3 (ICIMS-21: Sentinel's "What state are you physically located in today?", JV-8: NinjaOne's "In which
 * state do you currently live?" with 20 state codes and "none of these", JZ-9: WellHive's "From which state will you be
 * working?"): the state the person lives in, chosen from the list by its name or its code; where the list does not offer
 * it, its one "none of these" (or Other) instead (Choice.fallback, tried only once no option is the state). The state
 * one will work from is read as the one lived in: flagged.
 */
function residenceStateValue(spec: FieldSpec, rule: string, result: ValueResult, vocab: Vocab): ValueResult {
  if (!result.ok) return result;
  const { candidate } = result;
  const choice = candidate.choice;
  const options = spec.options === 'lazy' ? [] : prepareOptionsOf(spec, vocab)
    .filter((option) => NONE_OF_THESE.test(option.clean.trim()));
  const fallback = options.length === 1 && choice !== undefined
    ? { fallback: { intended: intendedText(options[0]!.clean), domain: 'generic' as const } } : {};
  return value({ ...candidate, ...(choice !== undefined ? { choice: { ...choice, ...fallback } } : {}),
    ...(rule === 'label.work-state' ? { flag: 'filled-low-confidence' as const } : {}) });
}

/** A field's usable options, prepared in the generic domain. */
function prepareOptionsOf(spec: FieldSpec, vocab: Vocab) {
  if (spec.options === 'lazy') return [];
  return prepareOptions(spec.options, 'generic', vocab).list.filter((option) => !option.unusable && !option.disabled
    && !option.injected);
}

/** No value: needs-user for a field only the person answers, leave-blank (flagged) when a candidate existed or the
 *  person must see it (a required field among them), skip otherwise. */
function withoutValue(base: Omit<Resolution, 'action' | 'reason' | 'intended' | 'origin'>, spec: FieldSpec,
  reason: ReasonCode, flagged: boolean, needsUser: boolean): Resolution {
  const required = spec.required && (reason === 'no-profile-value' || reason === 'unknown-field');
  const action: Action = needsUser ? 'needs-user' : flagged || required ? 'leave-blank' : 'skip';
  return { ...base, intended: null, origin: null, action, reason };
}

/** Confidences are rounded to this many decimals, so float noise never moves a value across a threshold. */
const round = (value: number) => Math.round(value * 1e6) / 1e6;

/** Everything a lone checkbox's statement says, normalized: its label with the parentheticals, and its help text
 *  when the rules read the category there. */
function statementText(spec: FieldSpec, rules: RuleClassification | null): string {
  const label = normalize(spec.label, 'label');
  const words = [label.key, ...label.qualifiers.map((qualifier) => qualifier.tokens.join(' '))];
  if (rules?.matchedOn === 'description') words.push(normalizeLabel(spec.description));
  return words.join(' ');
}

/** What answerFromLlm's resolutions share. */
type LlmBase = Pick<Resolution, 'key' | 'category' | 'classifiedBy' | 'rule' | 'confidence' | 'policy' | 'awaiting'>;

/**
 * 2026-12-11 (`normalize`): a closed category TailorIT's finer classification named (classify.ts
 * NORMALIZED_CLOSED_CATEGORIES), resolved as a rule's reading of it is (valueOf: the sensitive part's own answer, its
 * decline, the decline default where the sensitive part is not shared), scored CLASSIFY_LLM at most, so always flagged.
 * Never a lone box ticked (judgeClassification never takes one).
 */
function closedFromLlm(spec: FieldSpec, ctx: ResolveContext, base: LlmBase): ResolvedField {
  const { category } = base;
  const gate = sensitiveGate(category, ctx.sensitiveState);
  if (gate === 'fetch') {
    return { resolution: withoutValue(base, spec, 'no-profile-value', true, false), shaped: null, needsSensitive: true };
  }
  const asRule: RuleClassification = { category, confidence: CLASSIFY_LLM, classifiedBy: 'label-rule',
    rule: 'llm.classify', reason: 'ok' };
  const declined = gate !== 'ready' && policyClassOf(category) === 'eeo' && ctx.sensitiveState === 'not-shared'
    ? eeoDeclineDefault(category, spec, ctx.settings) : null;
  const result = gate === 'ready' ? valueOf(category, asRule, spec, ctx) : declined ?? gate;
  if (!result.ok) {
    const { reason, flagged, needsUser } = result.none;
    return { resolution: withoutValue(base, spec, reason, flagged, needsUser === true), shaped: null,
      needsSensitive: false };
  }
  const { candidate } = result;
  const shaped = shapeFor(spec, candidate, ctx.vocab);
  if (shaped === null || shaped.shaped.shape === 'check') {
    return { resolution: withoutValue(base, spec, shaped === null ? 'format-unsupported' : 'llm-disabled-for-category',
      true, shaped !== null), shaped: null, needsSensitive: false };
  }
  // 2026-12-14 (`screening`): a work-authorization answer, its question shown by its own words alone
  // (judgeClassification), scores what the person's answer does, CLASSIFY_LLM at most, as a consent's does: one read
  // for the posting's country from the person's one entry (flagged) is still written for a look.
  const confidence = round(policyClassOf(category) === 'legal' ? Math.min(CLASSIFY_LLM, candidate.confidence)
    : Math.min(CLASSIFY_LLM, CLASSIFY_LLM * candidate.confidence));
  const action = actionFor(confidence, true);
  const note = candidate.note !== undefined && NOTE_REASONS.has(candidate.note) ? candidate.note : undefined;
  return { resolution: { ...base, confidence, intended: intendedOf(shaped.shaped), origin: candidate.origin, action,
    reason: action === 'leave-blank' ? 'low-confidence' : candidate.flag ?? note ?? 'llm-classified-needs-review' },
  shaped: action === 'leave-blank' ? null : shaped.shaped, needsSensitive: false };
}

/**
 * Step 5 (§8.4): a field only the LLM classified (classify.ts judged its answer). An accepted category scores
 * CLASSIFY_LLM (0.70) at most and is always flagged; a field the person must answer (a needs-user category, a screened
 * field, a lone checkbox, one that offers a decline option) shows the suggested category and stays blank; one the LLM
 * left unknown keeps its reason, flagged when the LLM could not help (unreachable, or an answer that could not be used).
 */
function answerFromLlm(spec: FieldSpec, ctx: ResolveContext, llm: LlmClassification): ResolvedField {
  const answer = (resolution: Resolution, shaped: Shaped | null = null): ResolvedField =>
    ({ resolution, shaped, needsSensitive: false });
  if (llm.kind === 'none') {
    const unknown = { key: spec.key, category: 'unknown' as const, classifiedBy: 'none' as const, rule: null,
      confidence: 0, policy: 'unknown' as const, awaiting: null };
    return answer(withoutValue(unknown, spec, llm.reason, llm.reason !== 'unknown-field', false));
  }
  const { category } = llm;
  const base = { key: spec.key, category, classifiedBy: 'llm-classify' as const, rule: 'llm.classify',
    confidence: CLASSIFY_LLM, policy: policyClassOf(category), awaiting: null };
  if (llm.kind === 'needs-user') {
    return answer({ ...base, intended: null, origin: null, action: 'needs-user', reason: llm.reason });
  }
  // 2026-12-11 (`normalize`): a self-identification question, pronouns or relatives at the company TailorIT named
  // (judgeClassification took it where the field's own words or options agree) takes the person's own answer from the
  // sensitive part, as a rule's reading does (valueOf), and nothing else: flagged as an LLM's classification.
  if (NORMALIZED_CLOSED_CATEGORIES.has(category)) return closedFromLlm(spec, ctx, base);
  // 2026-12-13 (the owner's basic information): a lone box TailorIT named as text messages, WhatsApp messages or other
  // jobs, its own words agreeing (judgeClassification), is decided by the person's own choice on that kind, as a
  // consent: by a rule, never the AI's word alone. With no choice made it stays the unrecognised consent the rules read.
  if (spec.kind === 'checkbox' && policyClassOf(category) === 'consent') {
    const kind: FieldCategory = consentChoiceOf(category, ctx.profile) === undefined ? 'consent.other' : category;
    const decided = consentValue(kind, [kind], ctx.profile, ctx.settings,
      { required: spec.required, aiFree: ctx.aiFree === true, box: true });
    const boxBase = { ...base, category: kind };
    if (!decided.ok) {
      const { reason, flagged, needsUser } = decided.none;
      return answer(withoutValue(boxBase, spec, reason, flagged, needsUser === true));
    }
    const boxShaped = shapeFor(spec, decided.candidate, ctx.vocab);
    if (boxShaped === null) return answer(withoutValue(boxBase, spec, 'format-unsupported', true, false));
    const boxConfidence = round(Math.min(CLASSIFY_LLM, decided.candidate.confidence));
    return answer({ ...boxBase, confidence: boxConfidence, intended: intendedOf(boxShaped.shaped),
      origin: decided.candidate.origin, action: actionFor(boxConfidence, true), reason: 'llm-classified-needs-review' },
    boxShaped.shaped);
  }
  // judgeClassification lets only the profile class through, whose values need no sensitive part; checked again.
  if (sensitiveGate(category, ctx.sensitiveState) !== 'ready' || policyClassOf(category) !== 'profile') {
    return answer(withoutValue(base, spec, 'llm-disabled-for-category', true, true));
  }
  // 2026-12-14 (`screening`, the owner: "Do you currently live in the United States?"; "AI will match them as well"):
  // living in a place TailorIT named is read from the address, as the rule's reading is.
  const result = category === 'location.inCountry' ? inCountryValue(spec, ctx.profile, ctx.vocab)
    : profileValue(category, { spec, profile: ctx.profile, vocab: ctx.vocab, now: ctx.now,
      separatePhoneCountry: ctx.separatePhoneCountry ?? false, ...(ctx.blockEntries ? { blockEntries: ctx.blockEntries } : {}),
      ...(ctx.referenceAt !== undefined ? { referenceAt: ctx.referenceAt } : {}) });
  if (!result.ok) {
    const { reason, flagged, needsUser } = result.none;
    return answer(withoutValue(base, spec, reason, flagged, needsUser === true));
  }
  const { candidate } = result;
  const shaped = shapeFor(spec, candidate, ctx.vocab);
  if (shaped === null) return answer(withoutValue(base, spec, 'format-unsupported', true, false));
  // Never a tick on the LLM's word alone. 2026-12-13: "I have a preferred or chosen name" named by TailorIT (its own
  // words agreeing: judgeClassification) is ticked from the profile where the box says so plainly.
  if (shaped.shaped.shape === 'check' && !(category === 'identity.hasPreferredName'
    && statementPolarity(normalizeLabel(spec.label)) === 'affirmative')) {
    return answer(withoutValue(base, spec, 'llm-disabled-for-category', true, true));
  }
  const confidence = round(Math.min(CLASSIFY_LLM, CLASSIFY_LLM * candidate.confidence));
  const action = actionFor(confidence, true);
  return answer({ ...base, confidence, intended: intendedOf(shaped.shaped), origin: candidate.origin, action,
    reason: action === 'leave-blank' ? 'low-confidence' : candidate.flag ?? 'llm-classified-needs-review' },
  action === 'leave-blank' ? null : shaped.shaped);
}

/** The resolver's full answer for one field (§8.1). `classification` is classifyField's, when the caller has it. */
export function resolveField(spec: FieldSpec, ctx: ResolveContext, classification = classifyField(spec, ctx.vocab)):
  ResolvedField {
  const answer = (resolution: Resolution, shaped: Shaped | null = null, needsSensitive = false): ResolvedField =>
    ({ resolution, shaped, needsSensitive });
  if (classification.by === 'tripwire') {
    const rules = classification.rules;
    const category = rules?.category ?? rules?.asks ?? 'unknown';
    return answer({ key: spec.key, category, classifiedBy: rules?.classifiedBy ?? 'none',
      rule: 'guard.tripwire-in-label', intended: null, origin: null, confidence: 0, policy: policyClassOf(category),
      action: 'needs-user', reason: 'tripwire-in-label', awaiting: null });
  }
  if (classification.by === 'attention') {
    const category = classification.botCheck === true ? 'attentionCheck' : classification.consent ?? 'attentionCheck';
    const reason: ReasonCode = classification.botCheck === true ? 'bot-check'
      : classification.consent === null ? 'attention-check' : 'consent-requires-user';
    return answer({ key: spec.key, category, classifiedBy: 'label-rule', rule: `attention.${classification.patternId}`,
      intended: null, origin: null, confidence: LABEL_RULE_CONFIDENCE.strong, policy: policyClassOf(category),
      action: 'needs-user', reason, awaiting: null });
  }
  if (classification.by === 'llm') return answerFromLlm(spec, ctx, classification.llm);
  const rules = classification.by === 'rules' ? classification.rules : null;
  // v4 (D5): a consent the rules hand to the person for a cause the Consents mode can decide (a binding waiver asked as
  // a Yes/No question, a consent read from its help text alone) is decided by it, like any consent.
  const decided = rules?.needsUser !== undefined && DECIDED_CONSENT_CAUSES.has(rules.needsUser)
    && policyClassOf(rules.asks) === 'consent'
    // A binding waiver asked as a fact ("Are you subject to a non-compete?") is never answered: its Yes would state one.
    && (rules.needsUser !== 'binding-waiver' || asksToAgree(normalizeLabel(spec.label)));
  // 2026-12-12 (the owner: "EEO, or profile details information should be deterministic (not using AI), AI is used
  // for only matching"): a hand-off TailorIT's AI may answer (AI_OPENABLE_CAUSES) whose answer lives in the sensitive
  // part waits for it, and stays the person's where this browser may not read it (a guess never overrules an answer
  // they may hold there); one the person's own answers settle is answered from them (policy.ts handOffValue).
  // 2026-12-12 (review C3, C4, E1): and one they hold an answer to that does not settle it, or decline, is theirs
  // (handOffValue's reason, no gap TailorIT's AI answers); only where they hold none, or for a follow-up that asks more
  // than their yes or no, is it as before (needsUserReason).
  let settled: ValueResult | null = null;
  if (rules?.needsUser !== undefined && !decided) {
    const cause = rules.needsUser;
    const handOff = (reason: ReasonCode, waits = false) => answer({ key: spec.key, category: rules.asks,
      classifiedBy: rules.classifiedBy, rule: rules.rule, intended: null, origin: null, confidence: rules.confidence,
      policy: policyClassOf(rules.asks), action: 'needs-user', reason, awaiting: null }, null, waits);
    const gate = AI_OPENABLE_CAUSES.has(cause) ? sensitiveGate(rules.asks, ctx.sensitiveState) : 'ready';
    if (gate === 'fetch') return handOff(needsUserReason(cause, rules.asks), true);
    if (gate !== 'ready') return handOff(gate.ok ? needsUserReason(cause, rules.asks) : gate.none.reason);
    settled = handOffValue(cause, rules.asks, spec, ctx.profile, ctx.vocab, legalContextOf(ctx));
    if (settled === null) return handOff(needsUserReason(cause, rules.asks));
    if (!settled.ok) return handOff(settled.none.reason);
  }
  const category: FieldCategory = rules === null ? 'unknown' : rules.category ?? rules.asks ?? 'unknown';
  const policy = policyClassOf(category);
  // A screened question never takes a saved answer (T6-1): screened only when one would apply, which is rare.
  // 2026-12-15 (review): nor the person's skills or a role's description (RESUME_ONLY_CATEGORIES), the run's resume's
  // alone: a saved answer names no resume, and a description saved once, keyed by its label alone, would fill every
  // role. 2026-12-16 (review; the lead's D1b): nor any field whose answer rests on the run's resume (submitted.ts
  // restsOnResume): a skill question by its words ("Rate your proficiency in SQL", "Do you have 3+ years of experience
  // with Kafka?"), or a box of text the rules do not read in a job's entry ("Accomplishments": one role's text would
  // fill every role); nor, below, another job's earlier answer, a prepared one or a placeholder.
  const fromResume = restsOnResume(spec, category);
  const found = settled !== null || fromResume ? null
    : findSavedAnswer(spec, ctx.savedAnswers, policy, ctx.company);
  const saved = found !== null && screenForClassify(spec, ctx.vocab) === null ? found : null;
  let classifiedBy: Classifier = rules?.classifiedBy ?? (saved ? 'saved' : 'none');
  let classifyConfidence = saved ? Math.max(rules?.confidence ?? 0, CLASSIFY_SAVED_EXACT) : rules?.confidence ?? 0;
  let base: { key: FieldSpec['key']; category: FieldCategory; classifiedBy: Classifier; rule: string | null;
    confidence: number; policy: typeof policy; awaiting: null } = { key: spec.key, category, classifiedBy,
    rule: saved ? 'saved.exact-key' : rules?.rule ?? null, confidence: classifyConfidence, policy, awaiting: null };

  let result: ValueResult;
  let needsSensitive = false;
  if (settled !== null) {
    result = settled;
  } else if (saved) {
    result = value(savedCandidate(saved));
  } else if (rules === null) {
    result = none('unknown-field', false);
  } else {
    const gate = sensitiveGate(category, ctx.sensitiveState);
    if (gate === 'fetch') {
      needsSensitive = true;
      result = none('no-profile-value');
    } else if (gate === 'ready') {
      // A Yes/No pair of checkboxes is answered as the Yes/No radio it asks (yesNoPair.ts); its value is shaped for
      // the group itself below (a set of the one box).
      result = valueOf(category, rules, askedAs(spec), ctx);
    } else {
      // A self-identification question this browser may not read the answer for takes the decline default; one whose
      // answer could not be read (the fetch failed) stays blank and flagged.
      const declined = policy === 'eeo' && ctx.sensitiveState === 'not-shared'
        ? eeoDeclineDefault(category, spec, ctx.settings) : null;
      result = declined ?? gate;
    }
  }
  // v1.3 B: a gap the profile, the policy and a saved answer left, or the decline default the policy chose for want of
  // an answer, takes the person's own answer to it in an application they submitted before (submitted.ts); one whose
  // option is gone is flagged and not written (and no AI answers it), unless the decline default stands anyway.
  const defaulted = result.ok && result.candidate.note === 'eeo-decline-default';
  if (!saved && !needsSensitive && ctx.submitted !== undefined && ctx.submitted.length > 0
    && (defaulted || (!result.ok && SUBMITTED_GAPS.has(result.none.reason)))) {
    const screened = screenForClassify(spec, ctx.vocab) !== null;
    // 2026-12-15: the category too, so the person's skills and a role's description never take another job's answer
    // or a prepared one: only the run's resume gives them. 2026-12-15 (review): and whether the answer rests on the
    // run's resume as the field's words and place tell (submitted.ts restsOnResume, read above: 2026-12-16, a skill
    // question by its words, and a box of text the rules do not read in a job's entry, most often the role's
    // description), so neither another job's answer nor a prepared one fills those either.
    const asked = { category, fromResume, policy, screened, sensitiveReady: ctx.sensitiveState === 'loaded' };
    // v1.5 X (PLAN decision 4): this job's own earlier answer first, then the answer TailorIT prepared for this job
    // ahead of time (submitted.ts findDraftAnswer: never a sensitive, consent or attention-check question, nor a
    // file, nor in place of the EEO decline default), then another job's earlier answer; any AI after them all.
    const earlier = ctx.submitted.filter((each) => each.draft !== true);
    const own = findSubmittedAnswer(spec, earlier.filter((each) => each.sameJob), asked);
    const draft = own !== null || defaulted ? null
      : findDraftAnswer(spec, ctx.submitted, { category, fromResume, policy, screened });
    const prior = own ?? (draft !== null ? null : findSubmittedAnswer(spec, earlier.filter((each) => !each.sameJob),
      asked));
    if (draft !== null) {
      classifiedBy = rules?.classifiedBy ?? 'prebuilt';
      classifyConfidence = Math.max(rules?.confidence ?? 0, CLASSIFY_PREBUILT);
      base = { ...base, classifiedBy, confidence: classifyConfidence, rule: 'prebuilt.draft' };
      result = value(prebuiltCandidate(draft));
    } else if (prior !== null && !(prior.gone && defaulted)) {
      classifiedBy = rules?.classifiedBy ?? 'submitted';
      classifyConfidence = Math.max(rules?.confidence ?? 0, CLASSIFY_SUBMITTED);
      base = { ...base, classifiedBy, confidence: classifyConfidence,
        rule: prior.answer.sameJob ? 'submitted.same-job' : 'submitted.other-job' };
      if (prior.gone) return answer(withoutValue(base, spec, 'submitted-option-gone', true, false));
      result = value(submittedCandidate(prior.answer));
    }
  }
  // s2 core-gh (decision 8): a box of a profile category the profile holds nothing for, whose own visible words tell an
  // applicant without the answer to type a placeholder, gets it from our own list (values.ts placeholderAsked).
  // 2026-12-13: never a referrer's box, whose No or N/A follows the referral's decision (values.ts referrerNameValue).
  // 2026-12-15 (review): nor the person's skills or a role's description (RESUME_ONLY_CATEGORIES): the run's resume
  // giving none, or none read for now, is not the person having none; the skills stay for TailorIT's AI
  // (plan/answers.ts), else, as a role's description does, for the person. 2026-12-16 (review; the lead's D1b): nor
  // any field whose answer rests on the run's resume (restsOnResume, above).
  if (!result.ok && result.none.reason === 'no-profile-value' && policy === 'profile' && !needsSensitive
    && PLACEHOLDER_KINDS.has(spec.kind) && category !== 'referral.referrerName' && !fromResume) {
    const placeholder = placeholderAsked(spec);
    if (placeholder !== null) {
      result = value({ origin: { provenance: 'rule', ruleId: 'placeholder.no-profile' }, confidence: VALUE_EXPLICIT,
        text: placeholder });
    }
  }
  if (!result.ok) {
    const { reason, flagged, needsUser } = result.none;
    return answer(withoutValue(base, spec, reason, flagged, needsUser === true), null, needsSensitive);
  }
  let { candidate } = result;
  let shaped = shapeFor(spec, candidate, ctx.vocab);
  // jr7 RULES-7 (ADP7-3, ADP's required text box "Have you ever worked for <employer>? … If no, type N/A.", snapshot7
  // adp1): a yes-or-no answer of the open classes asked in a box of text. A no is typed as the placeholder the
  // question's own words ask for (values.ts placeholderForNo: our own N/A, never the page's characters), else "No"; a
  // yes stays the person's (the name they were employed under is theirs), flagged.
  if (shaped === null && TYPED_YES_NO_KINDS.has(spec.kind) && (policy === 'unknown' || policy === 'profile')) {
    const intended = candidate.choice?.domain === 'polarity' ? candidate.choice.intended : undefined;
    if (intended?.kind === 'boolean' && intended.value) {
      return answer(withoutValue(base, spec, 'format-unsupported', true, true));
    }
    if (intended?.kind === 'boolean') {
      candidate = { ...candidate, text: placeholderForNo(spec) ?? 'No' };
      shaped = shapeFor(spec, candidate, ctx.vocab);
    }
  }
  if (shaped === null) return answer(withoutValue(base, spec, 'format-unsupported', true, false));
  // A lone checkbox states one thing, so it is ticked from an answer only when its statement is affirmative and the
  // tick then says exactly that answer (the review, CORE-2). A saved answer is the person's own for this very
  // statement; consent reads its own wording (an opt-out is unrecognised consent).
  if (shaped.shaped.shape === 'check' && candidate.origin.provenance !== 'saved'
    // v1.3 B: so is an earlier submitted answer to the same statement.
    && candidate.origin.provenance !== 'submitted-before' && policy !== 'consent'
    // jr6 RULES (U-09, ADP-17): a decline box states the decline its tick gives, the person's own explicit one.
    && rules?.rule !== EEO_DECLINE_BOX_RULE.id
    // jr7 RULES-7 R2 (DF7-11): Dayforce's "Not Completed" states the in-progress flag its tick gives.
    && !(rules?.rule === 'label.entry-field' && category === 'education.current')
    // 2026-12-12 (review, round 4): a hand-off settled from the person's own answers (policy.ts handOffValue) reads its
    // statement whole, negations included ("I am legally authorized to work in the United States and do not require
    // sponsorship"): its tick says exactly that answer.
    && settled === null
    && statementPolarity(statementText(spec, rules)) !== 'affirmative') {
    return answer(withoutValue(base, spec, 'statement-not-affirmative', true, true));
  }
  const confidence = round(classifyConfidence * candidate.confidence);
  const flag: ReasonCode | undefined = candidate.flag ?? (shaped.guessed ? 'filled-low-confidence' : undefined)
    ?? (rules?.reason === 'classification-conflict' ? 'classification-conflict' : undefined);
  const action = actionFor(confidence, flag !== undefined);
  // A note names how the value came (the decline default) without flagging it.
  const note = candidate.note !== undefined && NOTE_REASONS.has(candidate.note) ? candidate.note : undefined;
  return answer({ ...base, confidence, intended: intendedOf(shaped.shaped), origin: candidate.origin,
    action, reason: action === 'leave-blank' ? 'low-confidence' : flag ?? note ?? 'ok' }, action === 'leave-blank'
    ? null : shaped.shaped);
}

/** The resolver's verdict on one field (§8.1): what it asks for, what value to put there, where that value came from
 *  and how sure we are, before matching. */
export function resolve(spec: FieldSpec, ctx: ResolveContext): Resolution {
  return resolveField(spec, ctx).resolution;
}
