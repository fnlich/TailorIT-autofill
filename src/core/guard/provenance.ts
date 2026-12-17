/*
 * Provenance (docs/design/core.md §7.6, docs/ARCHITECTURE.md "Provenance"). A value without provenance cannot exist:
 * PlannedWrite requires an origin, and because messages cross contexts the Guard checks it again at run time, blocking
 * the field as a bug when it fails. Two forms of the check:
 * - checkProvenance, in the worker, which holds the profile and the saved answers: a profile path must resolve to a
 *   value, a rule must be known and allowed for the field's category, a saved answer must exist with this field's key,
 *   and an llm-pick must name a visible option whose clean text hashes as it did when the LLM saw it;
 * - checkProvenanceShape, in the content script before each write, without the profile: the origin is present, its
 *   path fits PROFILE_PATH_PATTERN, its rule id is known and an llm-pick's hash has the right shape. With the field's
 *   current options the frame also checks the llm-pick's option (llmPickStillValid).
 * Then the category policy (checkCategoryPolicy): EEO and legal values need `profile` or the decline rule (for EEO also
 * the decline-default rule), consent the pre-approval rule, a free text a saved answer, a draft or an AI answer, an
 * upload its own category's document (a resume upload the profile's resume, a cover-letter upload the run's cover
 * letter, Phase G; any other upload nothing, and a file write's origin always names the document it carries); an
 * attention check, and every category only the person answers, allow nothing. An AI
 * answer's text (llm-answer, version 2; or a date input's date, version 4) fills an unknown or free-text field, or one of the profile categories
 * ANSWERABLE_PROFILE_CATEGORIES lists; never a sensitive, legal, EEO or consent one.
 * The owner's decisions of 2026-11-01 (docs/SPEC-AMENDMENTS.md §11): with `answerAll` (settings.modes.ai 'all', the AI
 * allowed for the frame) an AI pick or answer may fill a category of AI_OPENED_CATEGORIES (the legal questions, the
 * expected pay and its currency, an attention check); a required consent may be ticked by consent.required, an
 * unrecognised one too; and an AI attestation only by consent.no-ai-attestation. Nothing else fills a category only
 * the person answered before.
 * 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
 * profiles. They will be fetched from resume."; review): the person's skills and a role's description
 * (RESUME_ONLY_CATEGORIES) take no saved answer, no placeholder, no other job's earlier answer and no prepared one: a
 * second check behind the resolver (resolver/resolve.ts, resolver/submitted.ts restsOnResume). 2026-12-16 (review; the
 * lead's D1b): a skill question of another category (the years with a skill, one the rules do not read) is the
 * resolver's to refuse by its words, field by field; the category alone cannot tell it from the years as a title.
 */
import { TIEBREAK_LABEL_MAX } from '../confidence';
import { PROVENANCES } from '../enums';
import {
  AI_OPENED_CATEGORIES, ANSWERABLE_PROFILE_CATEGORIES, policyClassOf, PROFILE_INFO_CATEGORIES, RESUME_ONLY_CATEGORIES,
  USER_ONLY_CATEGORIES, VISA_NOT_APPLICABLE, WORK_HISTORY_CATEGORIES,
} from '../resolver/categories';
import { normalizeLabel } from '../text/normalize';
import { sha256Hex } from '../text/sha256';
import { asUntrusted } from '../text/untrusted';
import type { FieldSpec } from '../types/field';
import type { PlannedWrite, ReasonCode } from '../types/fill';
import {
  ANSWER_BASES, COVER_LETTER_TEXT_PATH, FILE_PATHS, NO_VALUE_PLACEHOLDERS, PROFILE_PATH_PATTERN, RULE_IDS,
  type FieldCategory, type PolicyClass,
  type RuleId,
  type ValueOrigin,
} from '../types/intent';
import type { Profile } from '../types/profile';
import type { SavedAnswer } from '../types/saved';
import type { SubmittedAnswer } from '../types/submitted';
import type { VisibleText } from '../types/text';
import { cutInjected } from './injected';

/** A check's answer: pass, or the reason the field is blocked. */
export type GuardVerdict = { ok: true } | { ok: false; reason: ReasonCode };

const PASS: GuardVerdict = { ok: true };
const fail = (reason: ReasonCode): GuardVerdict => ({ ok: false, reason });

/** The longest profile path the messages carry. */
const PROFILE_PATH_MAX = 200;
/** An llm-pick's label hash: the 64-hex SHA-256 of the clean option text as sent. */
const LABEL_HASH = /^[0-9a-f]{64}$/;

const isRuleId = (value: unknown): value is RuleId => typeof value === 'string'
  && (RULE_IDS as readonly string[]).includes(value);
const isPath = (value: unknown): value is string => typeof value === 'string' && value.length <= PROFILE_PATH_MAX
  && PROFILE_PATH_PATTERN.test(value);
const nonEmpty = (value: unknown): value is string => typeof value === 'string' && value !== '';

const IDENTITY_NAMES: readonly FieldCategory[] = ['identity.fullName', 'identity.firstName', 'identity.middleName',
  'identity.lastName'];
const DATES: readonly FieldCategory[] = ['education.startDate', 'education.endDate', 'experience.startDate',
  'experience.endDate', 'availability.startDate'];
/** The consent categories a person may pre-approve (settings' CONSENT_CATEGORIES, signature apart). */
const PREAPPROVABLE: readonly FieldCategory[] = ['consent.privacy', 'consent.terms', 'consent.certify',
  'consent.dataRetention', 'consent.marketing', 'consent.sms', 'consent.backgroundCheck'];
/** 2026-12-13: the consents the person's own profile choice decides (policy.ts consentValue), which a box may name
 *  beside the kinds above; with no choice made, the Consents setting approves them as it approved the kinds the same
 *  words were read as before (consent.preapproved). */
const PROFILE_CHOSEN: readonly FieldCategory[] = ['consent.whatsapp', 'consent.otherJobs',
  // 2026-12-16 (§62): checks and agreements, whose box with no answer said keeps the reading it had before them.
  'consent.agreement'];
const OPEN_FOR_FOLLOW_UP: readonly PolicyClass[] = ['profile', 'free-text', 'unknown'];
/** 2026-12-14: the only texts rule conditional.not-applicable-text types (frame.ts notApplicableTextOf). */
const FOLLOW_UP_NOT_APPLICABLE: readonly string[] = ['N/A', 'Not applicable'];

/**
 * The categories each rule may produce or transform a value for (§7.6: a rule "not allowed for the category" is a
 * policy violation). guard.revert restores a field's own earlier value, so it fits any category the extension writes.
 */
export const RULE_SCOPES: Readonly<Record<RuleId, (category: FieldCategory) => boolean>> = {
  // 2026-12-11: a supervisor's or a reference's first or last name too.
  'name.split': (category) => IDENTITY_NAMES.includes(category) || category === 'experience.supervisorName'
    || category === 'reference.name',
  // 2026-12-13: a second phone (the profile's altPhone) is formatted as the main one is.
  'phone.format': (category) => category === 'contact.phone' || category === 'contact.phoneCountry'
    || category === 'contact.altPhone',
  'date.format': (category) => DATES.includes(category),
  'location.compose': (category) => category === 'location.current' || category === 'experience.location',
  'years.from-experience': (category) => category === 'experience.totalYears',
  'availability.from-notice': (category) => category === 'availability.startDate',
  'education.highest-completed': (category) => category === 'education.highestLevel'
    || category === 'education.degree',
  'experience.current-checkbox': (category) => category === 'experience.current',
  'education.current-checkbox': (category) => category === 'education.current',
  'eeo.decline': (category) => policyClassOf(category) === 'eeo',
  'eeo.self-describe': (category) => category === 'eeo.gender',
  'eeo.two-or-more-races': (category) => category === 'eeo.race',
  'legal.decline': (category) => policyClassOf(category) === 'legal' && category !== 'screening.criminalHistory',
  'legal.sponsorship-combined': (category) => category === 'workAuth.sponsorship',
  'legal.posting-country': (category) => category.startsWith('workAuth.'),
  'legal.work-basis': (category) => category.startsWith('workAuth.'),
  'consent.preapproved': (category) => PREAPPROVABLE.includes(category) || PROFILE_CHOSEN.includes(category),
  'consent.signature-preapproved': (category) => category === 'consent.signature',
  // A required consent (the owner's decision of 2026-11-01): any but the AI attestation, which has its own rule.
  'consent.required': (category) => policyClassOf(category) === 'consent' && category !== 'consent.aiAttestation',
  'consent.no-ai-attestation': (category) => category === 'consent.aiAttestation',
  'numeric.range-bucket': (category) => category === 'salary.expected' || category === 'experience.totalYears'
    || category === 'availability.noticePeriod',
  'other.free-text': (category) => OPEN_FOR_FOLLOW_UP.includes(policyClassOf(category)),
  'guard.revert': () => true,
  'typeahead.query': (category) => policyClassOf(category) === 'profile',
  'eeo.decline-default': (category) => policyClassOf(category) === 'eeo',
  'screening.previously-employed': (category) => category === 'screening.previouslyEmployed',
  // 2026-12-15 (the owner's COCC report): working anywhere now, from the experience entries.
  'screening.employed-now': (category) => category === 'screening.currentlyEmployed',
  // 2026-12-16 (docs/SPEC-AMENDMENTS.md §61): a citizen or resident of a sanctioned country, its own category's only.
  'legal.sanctioned-country': (category) => category === 'workAuth.sanctionedCountry',
  // 2026-12-16 (§62): what the date of birth gives an age question the age rule reads (labelRules label.age).
  'legal.birth-date': (category) => category === 'screening.over18',
  // 2026-12-16 (§63): a reinstatement from the exclusion answer; belonging to the LGBTQIA+ community from the orientation,
  // transgender and gender answers; a status at a company from the work history.
  'legal.exclusion-reinstated': (category) => category === 'screening.exclusionReinstated',
  'eeo.lgbtq': (category) => category === 'eeo.lgbtq',
  'screening.employment-status': (category) => category === 'screening.previouslyEmployed',
  // 2026-12-16 (§65): LinkedIn for where more about the person can be read; a preferred name with its last name.
  'links.website-from-linkedin': (category) => category === 'links.website',
  'identity.preferred-full-name': (category) => category === 'identity.preferredName',
  'education.degree-held': (category) => category === 'education.graduated',
  'education.school-kind': (category) => category === 'education.degree',
  'education.study-status': (category) => category === 'education.graduated',
  // s2 core-gh: the N/A an instruction asks for, in a profile category the profile holds no value for (decision 8); a
  // link's handle (decision 9); the portfolio for a website and a Yes or No typed for a legal question (decision 11);
  // the Hispanic or Latino option of a race list, and a self-identification answer the list does not offer, declined
  // (decision 12); a text composed from the profile's parts.
  // 2026-12-15 (review): the N/A never the person's skills nor a role's description (RESUME_ONLY_CATEGORIES): the
  // run's resume giving none is not the person having none.
  'placeholder.no-profile': (category) => policyClassOf(category) === 'profile'
    && !RESUME_ONLY_CATEGORIES.has(category),
  'link.handle': (category) => category === 'links.twitter' || category === 'links.telegram',
  'links.website-from-portfolio': (category) => category === 'links.website',
  'legal.yes-no-text': (category) => YES_NO_LEGAL.includes(category),
  'eeo.hispanic-race': (category) => category === 'eeo.race',
  'eeo.not-offered': (category) => policyClassOf(category) === 'eeo',
  'compose.text': (category) => COMPOSED.includes(category),
  // s2 core-gh end
  // jr6 RULES (types/intent.ts): each rule fills its own category; a follow-up's "Not Applicable" any question of the
  // open classes (a legal, EEO or consent one never takes it).
  'consent.signature-date': (category) => category === 'consent.signatureDate',
  'form.language': (category) => category === 'languages.formLanguage',
  'address.enter-manually': (category) => category === 'address.lookup',
  'conditional.not-applicable': (category) => OPEN_FOR_FOLLOW_UP.includes(policyClassOf(category)),
  // 2026-12-14: the N/A a follow-up's own words tell to type, an open or a legal question's (never EEO or consent).
  'conditional.not-applicable-text': (category) => [...OPEN_FOR_FOLLOW_UP, 'legal'].includes(policyClassOf(category)),
  'location.policy-residence': (category) => category === 'location.policyResidence',
  'referral.not-employee': (category) => category === 'referral.employeeReferred',
  'location.not-there': (category) => category === 'location.residesIn',
  'skills.qualifications': (category) => category === 'skills.list',
  // jr6 RULES R2: a work status by its meaning, the located country's entry, and OPT, each a work-authorization
  // answer.
  'legal.work-status': (category) => category.startsWith('workAuth.'),
  'legal.located-country': (category) => category.startsWith('workAuth.'),
  'legal.opt': (category) => category === 'workAuth.opt',
  // 2026-12-14 (the owner's report): N/A for a visa's type asked only of a person on one (policy.ts visaTypeValue).
  'legal.visa-not-applicable': (category) => category === 'workAuth.visaType',
  // jr6 RULES R3: each fills its own category.
  'legal.military-training': (category) => category === 'screening.militaryTraining',
  'address.type-home': (category) => category === 'address.type',
  'location.time-zone': (category) => category === 'preferences.timeZone' || category === 'location.inTimeZone',
  'experience.years-in': (category) => category === 'experience.yearsIn',
  'skills.experience-with': (category) => category === 'skills.experienceWith',
  // jr6 RULES R3 (JZ-11): living or working in a country, from the address.
  // 2026-12-14: also a country named in a question labelRules asksNamedRegion reads (location.inListedRegion).
  'location.in-country': (category) => category === 'location.inCountry' || category === 'location.inListedRegion',
  // jr6 RULES R4 (ICIMS-25, ADP-20, ADP-18).
  'education.graduated': (category) => category === 'education.graduated',
  'education.high-school': (category) => category === 'education.highSchool',
  'resume.upload-method': (category) => category === 'application.resumeMethod',
  // jr6 RULES end
  // 2026-12-09 (D1, D6: resolver/pay.ts): each fills its own pay part.
  // 2026-12-12 (policy.ts handOffValue): each a yes or no to the question the rules handed over.
  'legal.authorized-without-sponsorship': (category) => category === 'workAuth.authorized',
  'legal.work-permit': (category) => category === 'workAuth.authorized',
  'legal.age-line': (category) => category === 'screening.over18',
  // 2026-12-12 (review, round 4: policy.ts joinedValue): the age of 18 joined to a right to work, either asked.
  'legal.joined-answer': (category) => category === 'workAuth.authorized' || category === 'screening.over18',
  'salary.fit': (category) => category === 'salary.expected',
  'salary.currency-from-posting': (category) => category === 'salary.currency',
  'salary.currency-from-country': (category) => category === 'salary.currency',
  'salary.period-default': (category) => category === 'salary.period',
  // 2026-12-13 (policy.ts consentValue, values.ts): a consent the person's own choice decides, whichever of its kinds
  // the field is read as (a box that names texts beside a privacy policy is the privacy policy's; a No, even where an
  // unrecognised clause is the strictest), never an AI attestation nor a signature; a Yes or No from the profile's
  // lists, and from its numbers; the No or N/A of a referrer's box.
  'consent.profile-choice': (category) => policyClassOf(category) === 'consent' && category !== 'consent.aiAttestation'
    && category !== 'consent.signature' && category !== 'consent.signatureDate',
  'preferences.includes': (category) => category === 'preferences.employmentType' || category === 'availability.days'
    || category === 'availability.shifts',
  'preferences.compare': (category) => category === 'availability.hoursPerWeek' || category === 'preferences.officeDays',
  'referral.no-referrer': (category) => category === 'referral.referrerName',
};

/** s2 core-gh: the yes/no legal questions a text box may ask (legal.yes-no-text), and the texts composed from the
 *  profile's parts (compose.text). */
const YES_NO_LEGAL: readonly FieldCategory[] = ['workAuth.authorized', 'workAuth.sponsorship', 'workAuth.sponsorshipNow',
  'workAuth.sponsorshipFuture',
  // jr6 RULES R2 (WD-30).
  'workAuth.opt',
  // 2026-12-12 (review C3, E1: policy.ts handOffValue): the other legal yes or no questions, typed where the rules hand
  // one over on a box of text or a paragraph box, and a clearance asked as yes or no in a text box (clearanceValue).
  'screening.over18', 'screening.relatives', 'screening.restrictiveAgreement', 'screening.governmentService',
  'screening.essentialFunctions', 'workAuth.clearance',
  // 2026-12-16: fired or asked to resign; a conflict of interest.
  'screening.terminated', 'screening.conflictOfInterest',
  // 2026-12-16 (§63): a background that may affect a clearance; an exclusion and a reinstatement after one.
  'screening.clearanceConcern', 'screening.healthcareExclusion', 'screening.exclusionReinstated'];
const COMPOSED: readonly FieldCategory[] = ['address.full', 'preferences.relocationPlaces', 'skills.certifications',
  'education.summary',
  // 2026-12-11: the references written out.
  'reference.list'];

/** The value a profile path names ('contact.email', 'education[0].institution'), or undefined. Only the profile's own
 *  data is read (the review, CORE-16): a name is an own property of an object that is no list, an index an own entry
 *  of a list, so 'identity.constructor' and 'skills.length' name nothing, and neither does a function. Empty strings
 *  and empty lists name nothing. */
export function resolveProfilePath(profile: Profile, path: string): unknown {
  if (!isPath(path)) return undefined;
  let value: unknown = profile;
  for (const [, name, index] of path.matchAll(/([A-Za-z0-9]+)|\[(\d+)\]/g)) {
    if (value === null || typeof value !== 'object') return undefined;
    const key = name ?? index!;
    if (Array.isArray(value) === (name !== undefined) || !Object.hasOwn(value, key)) return undefined;
    value = (value as Record<string, unknown>)[key];
  }
  if (value === '' || value === null || typeof value === 'function'
    || (Array.isArray(value) && value.length === 0)) return undefined;
  return value;
}

/** The text an llm-pick's labelHash was taken over: the option's clean label as the tiebreak sends it. */
function sentLabel(label: string): string {
  return asUntrusted(cutInjected(label).clean as VisibleText, TIEBREAK_LABEL_MAX);
}

/** Whether an llm-pick still names the option the LLM saw: an option write to a current, enabled option whose label
 *  had nothing cut and whose clean text hashes to the origin's labelHash. True for any other origin. */
export function llmPickStillValid(write: PlannedWrite, spec: Pick<FieldSpec, 'options'>): boolean {
  const { origin, value } = write;
  if (origin.provenance !== 'llm-pick') return true;
  if (value.kind !== 'option' || spec.options === 'lazy') return false;
  const option = spec.options.find((candidate) => candidate.index === value.index);
  if (!option || option.disabled) return false;
  const cut = cutInjected(option.label);
  if (cut.injected || cut.clean === '') return false;
  return sha256Hex(sentLabel(option.label)) === origin.labelHash;
}

/** The structural check (§7.6) the content script runs before each write, without the profile. */
export function checkProvenanceShape(write: PlannedWrite): GuardVerdict {
  const origin = (write as { origin?: unknown }).origin as ValueOrigin | undefined;
  if (origin === undefined || origin === null || typeof origin !== 'object'
    || !(PROVENANCES as readonly string[]).includes(origin.provenance)) return fail('missing-provenance');
  switch (origin.provenance) {
    case 'profile':
      if (!isPath(origin.path)) return fail('missing-provenance');
      // An upload names the document it takes, and its origin the profile's path of that document (Phase G): the
      // resume is never sent as a cover letter, nor a cover letter as the resume.
      if (write.value.kind === 'file' && (origin.transform !== undefined
        || origin.path !== FILE_PATHS[write.value.ref])) return fail('policy-violation');
      // The cover letter's words (v3 Phase 3b) are text, as they are, never transformed.
      if (origin.path === COVER_LETTER_TEXT_PATH && (write.value.kind !== 'text' || origin.transform !== undefined)) {
        return fail('policy-violation');
      }
      // 2026-12-14: a visa's type from the profile is its N/A and nothing else (policy.ts visaTypeValue).
      if (origin.transform === 'legal.visa-not-applicable' && write.value.kind === 'text'
        && write.value.text !== VISA_NOT_APPLICABLE) return fail('policy-violation');
      return origin.transform === undefined || isRuleId(origin.transform) ? PASS : fail('policy-violation');
    case 'saved':
      return nonEmpty(origin.savedAnswerId) ? PASS : fail('missing-provenance');
    case 'rule':
      if (!isRuleId(origin.ruleId)) return fail('policy-violation');
      // s2 core-gh review (C9): the N/A rule writes one of our placeholders and nothing else.
      if (origin.ruleId === 'placeholder.no-profile' && (write.value.kind !== 'text'
        || !(NO_VALUE_PLACEHOLDERS as readonly string[]).includes(write.value.text))) return fail('policy-violation');
      // 2026-12-14: the follow-up's N/A is that N/A and nothing else.
      if (origin.ruleId === 'conditional.not-applicable-text' && (write.value.kind !== 'text'
        || !FOLLOW_UP_NOT_APPLICABLE.includes(write.value.text))) return fail('policy-violation');
      return origin.path === undefined || isPath(origin.path) ? PASS : fail('missing-provenance');
    case 'llm-pick':
      if (!nonEmpty(origin.taskId) || !Number.isInteger(origin.pickedCandidate) || origin.pickedCandidate < 0
        || typeof origin.labelHash !== 'string' || !LABEL_HASH.test(origin.labelHash)) return fail('llm-pick-rejected');
      return write.value.kind === 'option' ? PASS : fail('llm-pick-rejected');
    case 'llm-draft':
      if (!nonEmpty(origin.taskId)) return fail('missing-provenance');
      return write.value.kind === 'text' ? PASS : fail('policy-violation');
    case 'llm-answer':
      if (!nonEmpty(origin.taskId) || !(ANSWER_BASES as readonly string[]).includes(origin.basis)) {
        return fail('missing-provenance');
      }
      // A text, or (TailorIT's API 4) a date input's one date, which TailorIT and the worker checked in its format.
      return write.value.kind === 'text' || write.value.kind === 'date' ? PASS : fail('policy-violation');
    // v1.3 B: an earlier submitted answer names it, and whose it was.
    case 'submitted-before':
      if (!nonEmpty(origin.submittedId) || typeof origin.sameJob !== 'boolean') return fail('missing-provenance');
      // A text, an option or several, or a box: never a file or a date.
      return write.value.kind === 'file' || write.value.kind === 'date' ? fail('policy-violation') : PASS;
    // v1.5 X: an answer TailorIT prepared for this job names it; a text, an option or several, or a box.
    case 'prebuilt':
      if (!nonEmpty(origin.draftId)) return fail('missing-provenance');
      return write.value.kind === 'file' || write.value.kind === 'date' ? fail('policy-violation') : PASS;
    default:
      return fail('missing-provenance');
  }
}

/** What the worker's full check reads besides the write. */
export interface ProvenanceContext {
  profile: Profile;
  savedAnswers: readonly SavedAnswer[];
  /** v1.3 B: the run's earlier submitted answers (core/resolver/submitted.ts); absent: none. v1.5 X: and the answers
   *  TailorIT prepared for the job (`draft`). */
  submittedAnswers?: readonly SubmittedAnswer[];
}

/** The key a saved answer is matched by: the field's normalized label and its observed option-set hash. */
export function savedAnswerFits(answer: SavedAnswer, spec: Pick<FieldSpec, 'label' | 'optionSetHash'>): boolean {
  return answer.labelKey === normalizeLabel(spec.label) && answer.optionSetHash === spec.optionSetHash;
}

/**
 * The worker's full provenance check (§7.6): the structural check, then a profile path that resolves, a known rule
 * allowed for the category (and its path, when it names one), a saved answer that exists with this field's key, and an
 * llm-pick of a current option whose text is unchanged.
 */
export function checkProvenance(write: PlannedWrite, spec: FieldSpec, category: FieldCategory, ctx: ProvenanceContext):
  GuardVerdict {
  const shape = checkProvenanceShape(write);
  if (!shape.ok) return shape;
  const { origin } = write;
  switch (origin.provenance) {
    case 'profile':
      if (resolveProfilePath(ctx.profile, origin.path) === undefined) return fail('missing-provenance');
      return origin.transform === undefined || RULE_SCOPES[origin.transform](category) ? PASS : fail('policy-violation');
    case 'rule':
      if (!RULE_SCOPES[origin.ruleId](category)) return fail('policy-violation');
      if (origin.path !== undefined && resolveProfilePath(ctx.profile, origin.path) === undefined) {
        return fail('missing-provenance');
      }
      return PASS;
    case 'saved': {
      const answer = ctx.savedAnswers.find((candidate) => candidate.id === origin.savedAnswerId);
      return answer !== undefined && savedAnswerFits(answer, spec) ? PASS : fail('missing-provenance');
    }
    // v1.3 B: one the run holds, for this field's question, whose it says it is.
    case 'submitted-before': {
      const answer = ctx.submittedAnswers?.find((candidate) => candidate.id === origin.submittedId);
      return answer !== undefined && answer.draft !== true && answer.sameJob === origin.sameJob
        && answer.labelKey === normalizeLabel(spec.label) ? PASS : fail('missing-provenance');
    }
    // v1.5 X: a draft the run holds, for this field's question.
    case 'prebuilt': {
      const answer = ctx.submittedAnswers?.find((candidate) => candidate.id === origin.draftId);
      return answer !== undefined && answer.draft === true && answer.labelKey === normalizeLabel(spec.label)
        ? PASS : fail('missing-provenance');
    }
    case 'llm-pick':
      return llmPickStillValid(write, spec) ? PASS : fail('llm-pick-rejected');
    case 'llm-draft':
    case 'llm-answer':
      return PASS;
  }
}

/** The rules each class's values may come from, besides `profile` and `saved` where the class allows those. */
const CLASS_RULES: Readonly<Record<PolicyClass, readonly RuleId[] | 'any'>> = {
  profile: 'any',
  // 2026-12-09 (D6): a pay currency from the job's posted pay or a country, and a pay basis from the posting's period,
  // else Annually (each its own category's only: RULE_SCOPES). Wave 2 (D1, the lead's L1): an expected pay fitted to
  // the posting with no expected salary in the profile (the posted minimum, or the bound an AI's band passed).
  sensitive: ['guard.revert', 'salary.currency-from-posting', 'salary.currency-from-country', 'salary.period-default',
    'salary.fit'],
  legal: ['legal.decline', 'guard.revert', 'conditional.not-applicable-text'],
  eeo: ['eeo.decline', 'eeo.decline-default', 'eeo.not-offered', 'guard.revert'],
  consent: ['consent.preapproved', 'consent.signature-preapproved', 'consent.required', 'consent.no-ai-attestation',
    // jr6 RULES (JV-1): today's date beside a signature, approved as the signature is.
    'consent.signature-date', 'guard.revert',
    // 2026-12-13: a consent the person's own profile choice decides.
    'consent.profile-choice'],
  attention: [],
  'free-text': ['other.free-text', 'conditional.not-applicable', 'conditional.not-applicable-text', 'guard.revert'],
  file: [],
  // jr6 RULES (JV-6): a follow-up's one "Not Applicable".
  unknown: ['other.free-text', 'screening.previously-employed', 'screening.employment-status', 'conditional.not-applicable',
    'conditional.not-applicable-text', 'guard.revert'],
};

/** The provenances each class's values may have (§7.6, §8.2): `rule` is narrowed further by CLASS_RULES. */
const CLASS_PROVENANCES: Readonly<Record<PolicyClass, readonly ValueOrigin['provenance'][]>> = {
  // v1.5 X: an answer TailorIT prepared for the job (prebuilt) fills a profile, free-text or unknown question alone.
  profile: ['profile', 'saved', 'rule', 'llm-pick', 'llm-answer', 'submitted-before', 'prebuilt'],
  // v1.3 B: an EEO, legal or sensitive question takes this job's own earlier answer alone (checkCategoryPolicy).
  sensitive: ['profile', 'rule', 'submitted-before'],
  legal: ['profile', 'rule', 'submitted-before'],
  eeo: ['profile', 'rule', 'submitted-before'],
  consent: ['rule'],
  attention: [],
  'free-text': ['saved', 'llm-draft', 'llm-answer', 'rule', 'submitted-before', 'prebuilt'],
  file: ['profile'],
  // 2026-12-12 (review, round 5): and the person's Edit with AI (drafts.ts aiEditableField offers it on an unknown
  // question too, "Years of experience in cell culture"), whose rewrite this table refused, so each click cost a draft
  // and wrote nothing. A run's own draft is asked for free text alone (drafts.ts draftItemOf).
  unknown: ['saved', 'llm-pick', 'llm-answer', 'llm-draft', 'rule', 'submitted-before', 'prebuilt'],
};

/** v1.3 B: the classes another job's earlier answer may fill (core/resolver/submitted.ts): never a sensitive one, nor
 *  free text, which was that job's. */
const OTHER_JOB_CLASSES: ReadonlySet<PolicyClass> = new Set<PolicyClass>(['profile', 'unknown']);

/** What the category policy reads besides the origin and the category. */
export interface CategoryPolicyOptions {
  /** TailorIT's AI may answer the categories of AI_OPENED_CATEGORIES (settings.modes.ai 'all', the AI allowed). */
  answerAll?: boolean;
}

/** The one rule that may fill each category only the person answered before (USER_ONLY_CATEGORIES): a required
 *  unrecognised consent's tick, and an AI attestation's when the run used no AI at all. */
const OWN_RULES: Readonly<Partial<Record<FieldCategory, RuleId>>> = {
  'consent.other': 'consent.required',
  'consent.aiAttestation': 'consent.no-ai-attestation',
};

/** The category policy (§7.6's last row, §8.2): whether a value of this origin may fill a field of this category. */
export function checkCategoryPolicy(origin: ValueOrigin, category: FieldCategory, options: CategoryPolicyOptions = {}):
  GuardVerdict {
  if ((origin.provenance === 'llm-pick' || origin.provenance === 'llm-answer') && options.answerAll === true
    && AI_OPENED_CATEGORIES.has(category)) return PASS;
  if (USER_ONLY_CATEGORIES.has(category)) {
    return origin.provenance === 'rule' && OWN_RULES[category] === origin.ruleId ? PASS : fail('policy-violation');
  }
  // The cover letter's words (v3 Phase 3b) go into a cover-letter text box, and into nothing else.
  if (origin.provenance === 'profile' && origin.path === COVER_LETTER_TEXT_PATH) {
    return category === 'freeText.coverLetter' && origin.transform === undefined ? PASS : fail('policy-violation');
  }
  const policy = policyClassOf(category);
  if (!CLASS_PROVENANCES[policy].includes(origin.provenance)) return fail('policy-violation');
  // v1.3 B: another job's earlier answer fills only a question that is not sensitive, and no free text.
  if (origin.provenance === 'submitted-before' && !origin.sameJob && !OTHER_JOB_CLASSES.has(policy)) {
    return fail('policy-violation');
  }
  // 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
  // profiles. They will be fetched from resume."): the person's skills, the experience a question names and a role's
  // description (RESUME_ONLY_CATEGORIES) take neither another job's earlier answer (another resume may have given it)
  // nor TailorIT's prepared one (it names no resume), a second check behind resolver/submitted.ts restsOnResume; nor,
  // 2026-12-15 (review), a saved answer, which names no resume (a description saved once, keyed by its label alone,
  // would fill every role). 2026-12-16 (review; the lead's D1b): the years with something no longer by their category
  // (a title's years take all three): the resolver refuses a skill's by the field's words.
  if (RESUME_ONLY_CATEGORIES.has(category) && (origin.provenance === 'prebuilt' || origin.provenance === 'saved'
    || (origin.provenance === 'submitted-before' && !origin.sameJob))) {
    return fail('policy-violation');
  }
  // v1.5 X: as an AI answer, a prepared one fills only the profile categories an AI may answer.
  if ((origin.provenance === 'llm-answer' || origin.provenance === 'prebuilt') && policy === 'profile'
    && !ANSWERABLE_PROFILE_CATEGORIES.has(category)) {
    return fail('policy-violation');
  }
  // 2026-12-16 (the owner: "profile info ... inputs should be filled from profile info(not AI)"; categories.ts
  // PROFILE_INFO_CATEGORIES): nor the profile info's own answers, which TailorIT's AI wrote no answer it prepared for,
  // a second check behind resolver/submitted.ts findDraftAnswer. Its live answer matches a value the profile holds
  // (plan/answers.ts), which this check, seeing the category alone, cannot tell from one it does not.
  if (origin.provenance === 'prebuilt' && PROFILE_INFO_CATEGORIES.has(category)) return fail('policy-violation');
  // 2026-12-16 (the owner: "this should be answered without AI"; categories.ts WORK_HISTORY_CATEGORIES): nor whether
  // the person worked for a company before, which no AI answer and no prepared one gives, a second check behind
  // plan/answers.ts answerableGap and resolver/submitted.ts findDraftAnswer.
  if ((origin.provenance === 'llm-answer' || origin.provenance === 'prebuilt') && WORK_HISTORY_CATEGORIES.has(category)) {
    return fail('policy-violation');
  }
  if (origin.provenance === 'rule') {
    const rules = CLASS_RULES[policy];
    if (rules !== 'any' && !rules.includes(origin.ruleId)) return fail('policy-violation');
  }
  // An upload takes only its own category's document (Phase G): a resume upload the profile's resume, a cover-letter
  // upload the run's cover letter, and any other upload nothing.
  if (policy === 'file' && (origin.provenance !== 'profile' || origin.transform !== undefined
    || origin.path !== FILE_DOCUMENTS[category])) {
    return fail('policy-violation');
  }
  return PASS;
}

/** The profile path of the one document each upload category takes (Phase G): none for any other upload. */
const FILE_DOCUMENTS: Readonly<Partial<Record<FieldCategory, string>>> = {
  'file.resume': FILE_PATHS.resume,
  'file.coverLetter': FILE_PATHS['cover-letter'],
};
