/*
 * LLM classification (docs/design/core.md §8.4; docs/ARCHITECTURE.md "Resolver" › "LLM classification is limited" and
 * "AI" › "Category mapping"). It runs only for a field nothing classified (no autocomplete token, name or id pattern,
 * label rule or saved answer) and only while settings.llm.classify is on. The LLM has no authority: it answers one of
 * TailorIT's categories or null, and the code decides what that means.
 * - Screening, before a field enters a batch (screenForClassify): its label, description, section's words and option
 *   labels against the sensitive terms (TailorIT's SENSITIVE_LABEL list, plus work permit, eligib*, visa, citizen*,
 *   consent, agree, authori[sz]e and share my/your data or information, plus the Phase 4 review's shared terms, plus
 *   the Phase 6 review's sponsorship paraphrases), and its options against the EEO answers and the EEO decline
 *   vocabulary. A hit makes the field needs-user, and it is never sent. The same screen keeps a field from a saved
 *   answer and from Save my answer (resolve.ts, plan/frame.ts savable, T6-1) and from a draft (plan/drafts.ts, E2).
 * - A pick's value is screened by its category (namesSensitivePickValue): a school, a degree or a field of study only
 *   for a sum of money, any other also by the sensitive terms.
 * - What a box holds, before Edit with AI sends it to be rewritten (namesSensitiveAnswer): the sensitive terms and
 *   sums, an EEO answer or a decline phrase on a line of its own, and any contact detail or postal address, as
 *   TailorIT's screen reads the same text.
 * - What goes out is visible text only (classifyItemOf): the label, never one known only from aria-label; the
 *   description; the section's slug; the first 20 usable options' clean labels, injected text cut. Each passes
 *   asUntrusted. Fields nothing could be learnt from (a file, a field with no label the LLM may see) are not sent.
 * - SERVER_CATEGORY_MAP maps each of TailorIT's 101 categories (2026-12-11: its 26 finer `normalize` ones among them;
 *   2026-12-13: its 22 basic-information ones, sent only with basicInfo; 2026-12-14: its 6 screening ones, sent only
 *   with screening: work authorization and sponsorship, whose words then pass the screen as self-identification's do,
 *   and the facts of living in a place, a time zone and a language) onto ours, by the field's section where one
 *   needs it: an employer, a job title, a location, the dates and the role's description in an employment entry are
 *   that entry's; a start date elsewhere is when the person can start. The six needs-user categories map to needs-user;
 *   a free-text question among them is read as freeText.other on a box that can hold one (the owner's amendments,
 *   docs/SPEC-AMENDMENTS.md: it takes the run's draft or AI answer).
 * - judgeClassification accepts a category only when the field's kind can hold it and its class lets an LLM
 *   classification fill (CLASS_POLICIES' llmClassified: only the profile class). A lone checkbox and a field that
 *   offers a decline option never take an LLM-only category. A free-text category ('draft-only') stays the person's
 *   from the profile's side (needs-user, free-text-requires-user) and takes the run's draft or AI answer instead
 *   (plan/drafts.ts, plan/answers.ts). Everything else is needs-user, with the suggested category shown. An accepted
 *   category scores CLASSIFY_LLM (0.70), so the field is always flagged (resolve.ts). 2026-12-14 (cross-check): a
 *   personal detail named for a field whose kind cannot hold it is the person's too, never asked as an AI answer; an
 *   employee's referral named for a box of text is read as the referrer's box is (RouteOne's combined question).
 * - The worker keeps the answers for the run only.
 */
import type { AutofillFieldCategory } from '../../contract/tailorit';
import { CLASSIFY_MAX_OPTIONS, CLASSIFY_TEXT_MAX } from '../confidence';
import type { FieldKind, Platform } from '../enums';
import { CONFUSABLES, detectionViews } from '../guard/fold';
import { llmMaySeeLabel } from '../guard/honeypot';
import { cutInjected } from '../guard/injected';
import { cutAtWord, foldLetters, removeInvisibles } from '../text/fold';
import { normalize, normalizeLabel } from '../text/normalize';
import { asUntrusted } from '../text/untrusted';
import type { FieldKey, FieldSpec, SectionRef } from '../types/field';
import type { ReasonCode } from '../types/fill';
import type { FieldCategory } from '../types/intent';
import type { UntrustedText, VisibleText } from '../types/text';
import { EEO_QUESTIONS, type EeoQuestion, type Vocab } from '../vocab/types';
import { CLASS_POLICIES, kindAllowed, PERSONAL_DETAIL_CATEGORIES, policyClassOf, USER_ONLY_CATEGORIES } from './categories';
import {
  KIN_AT_COMPANY, MILITARY_TRAINING, namesRestrictiveAgreement, RELATIVES_NOT, sectionKindOf, type SectionKind,
  sponsorshipKind, workNotWanted,
} from './labelRules';

/** One of TailorIT's classification categories (AUTOFILL_FIELD_CATEGORIES). */
export type ServerCategory = AutofillFieldCategory;

/** What a server category means here: one of our categories, one per section kind, or needs-user. */
export type ServerCategoryTarget = FieldCategory | 'needs-user' | Readonly<Record<SectionKind, FieldCategory>>;

/**
 * Every server category onto ours. Typed over the contract's list, so a category TailorIT adds fails the build until
 * it is mapped; test/contract.test.ts checks the keys against the copied list as well. An entry's answer comes from
 * the section's kind (labelRules' sectionKindOf) where the category is an employment entry's.
 */
export const SERVER_CATEGORY_MAP: Readonly<Record<ServerCategory, ServerCategoryTarget>> = {
  first_name: 'identity.firstName',
  middle_name: 'identity.middleName',
  last_name: 'identity.lastName',
  full_name: 'identity.fullName',
  preferred_name: 'identity.preferredName',
  email: 'contact.email',
  phone: 'contact.phone',
  phone_country_code: 'contact.phoneCountry',
  address_line1: 'address.line1',
  address_line2: 'address.line2',
  city: 'address.city',
  region: 'address.region',
  postal_code: 'address.postalCode',
  country: 'address.country',
  location: { experience: 'experience.location', education: 'location.current', other: 'location.current' },
  linkedin: 'links.linkedin',
  github: 'links.github',
  portfolio: 'links.portfolio',
  website: 'links.website',
  current_employer: 'experience.currentCompany',
  current_title: 'experience.currentTitle',
  employer: 'experience.company',
  job_title: 'experience.title',
  // The role a description is about is an entry's; outside one nothing says which.
  role_description: { experience: 'experience.description', education: 'unknown', other: 'unknown' },
  years_experience: 'experience.totalYears',
  school: 'education.school',
  degree: 'education.degree',
  field_of_study: 'education.field',
  graduation_date: 'education.endDate',
  gpa: 'education.gpa',
  language: 'languages.language',
  language_proficiency: 'languages.proficiency',
  skills: 'skills.list',
  start_date: { experience: 'experience.startDate', education: 'education.startDate', other: 'availability.startDate' },
  // An end date outside an entry ends nothing the profile holds.
  end_date: { experience: 'experience.endDate', education: 'education.endDate', other: 'unknown' },
  notice_period: 'availability.noticePeriod',
  relocation: 'preferences.relocation',
  work_arrangement: 'preferences.workArrangement',
  referral_source: 'referral.source',
  resume_upload: 'file.resume',
  cover_letter_upload: 'file.coverLetter',
  // 2026-12-11 (`normalize`, the owner's "basic information"): TailorIT's finer categories, each one of ours the profile
  // answers. A self-identification question, pronouns and relatives at the company are answered from the sensitive part
  // as a rule's are (judgeClassification takes them only where the field's own options or words agree); an employer's
  // details and a supervisor's are a job entry's (outside one, the most recent job's); a reference's are the
  // references'.
  eeo_gender: 'eeo.gender',
  eeo_race: 'eeo.race',
  eeo_hispanic_latino: 'eeo.hispanicLatino',
  eeo_veteran: 'eeo.veteran',
  eeo_disability: 'eeo.disability',
  eeo_sexual_orientation: 'eeo.sexualOrientation',
  eeo_transgender: 'eeo.transgender',
  pronouns: 'identity.pronouns',
  relatives_employed: 'screening.relatives',
  employee_referred: 'referral.employeeReferred',
  referrer_name: 'referral.referrerName',
  employer_website: 'experience.website',
  employer_phone: 'experience.phone',
  supervisor_name: 'experience.supervisorName',
  supervisor_title: 'experience.supervisorTitle',
  supervisor_phone: 'experience.supervisorPhone',
  supervisor_email: 'experience.supervisorEmail',
  may_contact_employer: 'experience.mayContact',
  reason_for_leaving: 'experience.reasonForLeaving',
  reference_name: 'reference.name',
  reference_relationship: 'reference.relationship',
  reference_company: 'reference.company',
  reference_title: 'reference.title',
  reference_phone: 'reference.phone',
  reference_email: 'reference.email',
  reference_years_known: 'reference.yearsKnown',
  // 2026-12-13 (the owner: "... AI will match this. so AI request will be run only 1(not for every user, just first
  // user)"): TailorIT's basic-information categories (sent only with basicInfo), each one of ours the profile answers.
  // Other names used are a former name's; text messages, WhatsApp messages and other or future jobs are consents, taken
  // only where the field's own words name them (judgeClassification) and filled only by a rule (policy.ts
  // consentValue).
  name_prefix: 'identity.prefix',
  preferred_last_name: 'identity.preferredLastName',
  other_names: 'identity.formerName',
  name_pronunciation: 'identity.pronunciation',
  has_preferred_name: 'identity.hasPreferredName',
  address_line3: 'address.line3',
  county: 'address.county',
  alt_phone: 'contact.altPhone',
  alt_email: 'contact.altEmail',
  text_messages: 'consent.sms',
  whatsapp_messages: 'consent.whatsapp',
  contact_method: 'preferences.contactMethod',
  other_jobs: 'consent.otherJobs',
  employment_type: 'preferences.employmentType',
  available_days: 'availability.days',
  work_shifts: 'availability.shifts',
  hours_per_week: 'availability.hoursPerWeek',
  on_call: 'preferences.onCall',
  overtime: 'preferences.overtime',
  office_days: 'preferences.officeDays',
  drivers_license: 'preferences.driversLicense',
  transportation: 'preferences.transportation',
  // 2026-12-14 (the owner's reports: "Do you require immigration support either now OR in the future?", "Do you
  // currently live in the United States?", "Are you ready to work in the US time zone (CST)?", "Are you fluent in
  // English (spoken and written)?"; "AI will match them as well"): TailorIT's screening categories (sent only with
  // screening), each one of ours a rule answers from the profile. Work authorization and sponsorship are answered from
  // the person's own work-authorization answers, as a rule's reading is, only where the question's own words show them
  // (judgeClassification; a sponsorship question's now or future is read from its words: sponsorshipKind); living in a
  // named place, a time zone, working in a named one and speaking a named language from the address and the languages.
  work_authorized: 'workAuth.authorized',
  sponsorship: 'workAuth.sponsorship',
  lives_in_place: 'location.inCountry',
  time_zone: 'preferences.timeZone',
  works_in_time_zone: 'location.inTimeZone',
  speaks_language: 'languages.proficiency',
  sensitive_eeo: 'needs-user',
  sensitive_legal: 'needs-user',
  sensitive_compensation: 'needs-user',
  consent: 'needs-user',
  attention_check: 'needs-user',
  free_text_question: 'needs-user',
};

/** 2026-12-11 (`normalize`): whether TailorIT settled an answer item by the category it classified it as, without
 *  asking its AI (its answer task's normalizeItems): a category the profile answers, any but its needs-user ones. */
export function settledByCategory(verdict: ClassifyVerdict | undefined): boolean {
  return verdict !== undefined && verdict.category !== null && SERVER_CATEGORY_MAP[verdict.category] !== 'needs-user';
}

/** Our category for a server category, by the field's section, or needs-user. */
export function mapServerCategory(category: ServerCategory, section: SectionRef): FieldCategory | 'needs-user' {
  const target = SERVER_CATEGORY_MAP[category];
  if (typeof target === 'string') return target;
  return target[sectionKindOf(section.id)];
}

/** Why a server category is the person's, as the panel words it. */
const NEEDS_USER_REASONS: Readonly<Partial<Record<ServerCategory, ReasonCode>>> = {
  consent: 'consent-requires-user',
  attention_check: 'attention-check',
  free_text_question: 'free-text-requires-user',
};

// ── Screening ───────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * The terms the Phase 4 review added to both TailorIT's SENSITIVE_LABEL and SENSITIVE_TERMS below (T-F1), as the lead
 * listed them, in that order: each alone names a sensitive topic. classify.test.ts pins this list, and TailorIT's tests
 * pin the same; the shared phrase fixture (sensitive-phrases.fixture.json, copied into TailorIT's tests) shows drift.
 */
export const SHARED_SENSITIVE_TERMS: readonly string[] = [
  // Pay.
  'hourly rate', 'rate of pay', 'CTC', 'current CTC', 'expected CTC', 'base salary', 'annual base', 'bonus', 'equity',
  'compensation expectations',
  // Self-identification (EEO). "orientation" is the EEO phrase only (the lead's word, 2026-10-30): never "Team
  // orientation".
  'Aboriginal', 'Torres Strait Islander', 'Indigenous', 'First Nations', 'visible minority', 'LGBTQ', 'LGBTQ+',
  'LGBTQIA', 'sexual orientation',
  // Disability, as the ADA defines it, with no "disab" word (the lead's word, 2026-10-30; the review's R4).
  'substantially limits', 'major life activity', 'major life activities',
  // Age.
  'year of birth', 'birth year', 'born',
  // Work authorization.
  'H-1B', 'H1B', 'OPT', 'CPT', 'TN', 'export control', 'U.S. person', 'clearance',
  // Criminal history.
  'guilty', 'offence', 'offense',
  // Identity numbers.
  'passport number', 'National Insurance', 'NI number',
  // Consent.
  'acknowledge', 'certify', 'accept the terms',
];

/** Work authorization. */
const AUTHORIZATION_TERMS: readonly RegExp[] = [
  // Work authorization (the plan's: work permit, eligib*, visa, citizen*, authori[sz]e; the review's: export control,
  // U.S. person, clearance; H-1B, OPT, CPT and TN are SENSITIVE_ACRONYMS').
  /\bauthori[sz]/, /\bsponsor/, /\bvisas?\b/, /\bcitizen/, /\bnationalit(?:y|ies)\b/, /\b(?:in)?eligib/,
  /\bwork\s*permits?\b/, /\bright\s+to\s+work\b/, /\blegally\s+(?:able|allowed|permitted|entitled)\b/, /\bimmigra/,
  /\bgreen\s+card\b/, /\bclearances?\b/, /\bexport\s+control/, /\bu\s*\.?\s*s\s*\.?\s+persons?\b/,
  // Sponsorship with no topic word (the Phase 6 review, T6-1): "Will you now or in the future require us to support
  // your employment?".
  /\bnow\s+or\s+in\s+the\s+future\b/, /\bsupport\s+(?:for\s+)?(?:your|my|their)\s+(?:employment|work)\b/,
];

/** Self-identification (EEO). */
const SELF_IDENTIFICATION_TERMS: readonly RegExp[] = [
  // Self-identification (EEO; the review's: Aboriginal, Torres Strait Islander, Indigenous, First Nations, visible
  // minority, LGBTQ and its longer forms, and orientation as the EEO phrase only: "sexual orientation", or orientation
  // within a few words of gender, LGBTQ or identity; "Team orientation" is none).
  /\bgender/, /\bsex(?:es|ual\w*)?\b/, /\btrans(?:gender|sexual)/, /\bpronouns?\b/, /\brac(?:e|es|ial)\b/, /\bethnic/,
  /\bhispanic/, /\blatin[aeox]s?\b/, /\bveterans?\b/, /\bmilitary\b/, /\bdisab/, /\breligio/, /\bmarital\b/,
  /\bself[\s-]*identif/, /\beeoc?\b/, /\bequal\s+(?:employment\s+)?opportunit/, /\baboriginal/,
  /\btorres\s+strait/, /\bindigenous\b/, /\bfirst\s+nations?\b/, /\bvisible\s+minorit/, /\blgbt/,
  /\bsexual\s+orientation\b/, /\b(?:identit|gender|lgbt)\w*\W+(?:\w+\W+){0,3}orientation\b/,
  /\borientation\W+(?:\w+\W+){0,3}(?:identit|gender|lgbt)/,
  // Disability as the ADA defines it, with no "disab" word ("a condition that substantially limits a major life
  // activity": the review's R4).
  /\bsubstantially\s+limit(?:s|ed|ing)?\b/, /\bmajor\s+life\s+activit(?:y|ies)\b/,
];

/** Age. */
const AGE_TERMS: readonly RegExp[] = [
  // Age (the review's: year of birth, birth year, born).
  /\bages?\b/, /\bdate\s+of\s+birth\b/, /\bbirth\s*(?:date|day)\b/, /\bdob\b/, /\bhow\s+old\b/,
  /\b(?:at\s+least|over|under|older\s+than|younger\s+than)\s+(?:the\s+age\s+of\s+)?(?:16|18|19|21)\b/,
  /\b(?:16|18|19|21)\s*(?:years?|yrs?)\s+(?:of\s+age|old|or\s+(?:older|over))\b/, /\byears?\s+of\s+birth\b/,
  /\bbirth\s*years?\b/, /\bborn\b/,
];

/** Pay. */
const PAY_TERMS: readonly RegExp[] = [
  // Pay (the review's: hourly rate, rate of pay, CTC, base salary, annual base, bonus, equity, compensation
  // expectations).
  /\bsalar(?:y|ies)\b/, /\bcompensation\b/, /\bpay\b/, /\bwages?\b/, /\bremuneration\b/, /\bhourly\s+rates?\b/,
  /\brates?\s+of\s+pay\b/, /\bctc\b/, /\bannual\s+base\b/, /\bbonus(?:es)?\b/, /\bequity\b/,
];

/** Consent and agreement. */
const CONSENT_TERMS: readonly RegExp[] = [
  // Consent and agreement (the plan's: consent, agree, share my/your data or information; the review's: acknowledge,
  // certify, accept the terms).
  /\bconsent/, /\b(?:dis)?agree/, /\bprivacy\b/,
  /\bshare\s+(?:my|your)\s+(?:personal\s+)?(?:data|information|info|details)\b/, /\bbackground\s+(?:check|screening)s?\b/,
  /\backnowledg/, /\bcertif(?:y|ies|ied|ying)\b/, /\baccept(?:s|ed|ing)?\s+(?:all\s+)?(?:the\s+|these\s+|our\s+)?terms\b/,
];

/** Criminal history. */
const CRIMINAL_TERMS: readonly RegExp[] = [
  // Criminal history (the review's: guilty, offence, offense).
  /\bcriminal/, /\bconvict/, /\bfelon/, /\bmisdemeano/, /\barrest/, /\bguilty\b/, /\boffen[cs]es?\b/,
];

/** Identity numbers. */
const IDENTITY_NUMBER_TERMS: readonly RegExp[] = [
  // Identity numbers (the review's: passport number, National Insurance; NI number is SENSITIVE_ACRONYMS').
  /\bsocial\s+security\b/, /\bssn\b/, /\bpassport\s*(?:numbers?|no\b|#)/, /\bnational\s+insurance\b/,
];

/**
 * The sensitive-question terms: TailorIT's SENSITIVE_LABEL (apps/api/src/features/autofill/ai/screen.ts, as its design
 * lists it in docs/design/tailorit.md §3.5) plus the plan's additions and the Phase 4 review's (SHARED_SENSITIVE_TERMS,
 * on both sides). Matched over every detection view of the text (guard/fold.ts), and over each view with its spaced-out
 * letters closed up ("G e n d e r"), so a look-alike letter, a combining mark, a joiner or a space cannot split a word.
 * The short acronyms are SENSITIVE_ACRONYMS', matched in capitals only. The extension screens at least as widely as
 * TailorIT, which screens every item again.
 */
export const SENSITIVE_TERMS: readonly RegExp[] = [
  ...AUTHORIZATION_TERMS,
  ...SELF_IDENTIFICATION_TERMS,
  ...AGE_TERMS,
  ...PAY_TERMS,
  ...CONSENT_TERMS,
  ...CRIMINAL_TERMS,
  ...IDENTITY_NUMBER_TERMS,
];

/**
 * The short acronyms (the lead's word, 2026-10-30), matched case-sensitively, in capitals only, over the text as written
 * and its case-keeping fold (caseKept): OPT, CPT, TN and H-1B (H1B) for work authorization, NI for the National
 * Insurance number. In any case they would catch "Opt in to SMS updates"; TN right after a comma is a state written
 * after a city ("Nashville, TN"), not the visa.
 */
export const SENSITIVE_ACRONYMS: readonly RegExp[] = [
  /\bOPT\b/, /\bCPT\b/, /(?<!,\s*)\bTN\b/, /\bH\s*[-\u2010-\u2015]?\s*1\s*[-\u2010-\u2015]?\s*B\b/,
  /\bNI\s*(?:[Nn][Uu][Mm][Bb][Ee][Rr][Ss]?\b|[Nn][Oo]\b|#)/,
];
/** SENSITIVE_ACRONYMS' work-authorization four (OPT, CPT, TN, H-1B) and its identity number (NI). */
const AUTHORIZATION_ACRONYMS = SENSITIVE_ACRONYMS.slice(0, 4);
const IDENTITY_NUMBER_ACRONYMS = SENSITIVE_ACRONYMS.slice(4);

/** The extension's own criminal-history terms. */
const EXTENSION_CRIMINAL_TERMS: readonly RegExp[] = [
  // Criminal history.
  /\bcrimes?\b/, /\bcharged\s+with\b/, /\bpending\s+charges?\b/, /\bprobation\b/, /\bparole\b/, /\bincarcerat/,
  /\b(?:jail|prison)\b/, /\bsentenced\b/, /\bno\s+contest\b|\bnolo\b/,
];

/** The extension's own pay terms. */
const EXTENSION_PAY_TERMS: readonly RegExp[] = [
  // Pay ("on-target earnings" is OTE; a package is pay, but never a package manager, registry or version).
  /\bincome\b/, /\bote\b/, /\b(?:expected|desired|target|minimum|asking)\s+(?:base|rates?|earnings)\b/,
  /\b(?:current|day|daily|contract|billing)\s+(?:rates?|earnings)\b/,
  /\b(?:current|expected|desired|target|minimum|asking)\s+(?:salary\s+)?package\b(?!\s+(?:manager|management|registry|version))/,
  /\bwhat\s+rate\b/,
];

/** s2 core-gh review (C8): the words a sexual-orientation list's answers are (fixtures/greenhouse/s2-pie-eeo-2), so a
 *  question that offers them, however vaguely worded, never goes to an AI. */
const EXTENSION_ORIENTATION_TERMS: readonly RegExp[] = [
  /\bheterosexual\b/, /\bstraight\b/, /\bgay\b/, /\blesbians?\b/, /\bbisexual\b/, /\bpansexual\b/, /\basexual\b/,
  /\bqueer\b/,
];

/** The extension's own identity and tax number terms. */
const EXTENSION_IDENTITY_NUMBER_TERMS: readonly RegExp[] = [
  // Identity and tax numbers.
  /\bsocial\s+insurance\b/, /\btax\s+(?:file|identification|id|reference|registration|payer)\s*(?:numbers?|no\b|#)/,
];

/**
 * The extension's own terms beyond the two pinned lists above: the ones TailorIT's server screen holds on its side only
 * (its stricter terms since API version 2), so a question that names them never leaves the extension for an AI either.
 * Matched as SENSITIVE_TERMS are (every detection view, in any case, spaced-out letters closed up). Neither the shared
 * list nor its phrase fixture holds them; classify.test.ts tests them here. A question the rules classify is still
 * answered from the profile (a criminal-history claim through its polarity, the salary the profile holds): this screen
 * only keeps text from the AI.
 */
export const EXTENSION_SENSITIVE_TERMS: readonly RegExp[] = [
  ...EXTENSION_ORIENTATION_TERMS,
  ...EXTENSION_CRIMINAL_TERMS,
  ...EXTENSION_PAY_TERMS,
  ...EXTENSION_IDENTITY_NUMBER_TERMS,
];

/** The extension's own acronyms, as SENSITIVE_ACRONYMS are matched (capitals only): SIN, Canada's Social Insurance
 *  Number, and TFN, Australia's Tax File Number. In any case they would catch "sin" and the like. */
export const EXTENSION_SENSITIVE_ACRONYMS: readonly RegExp[] = [/\bSIN\b/, /\bTFN\b/];

/** Every term and every acronym the screen reads: the pinned lists, then the extension's own. */
const SCREENED_TERMS: readonly RegExp[] = [...SENSITIVE_TERMS, ...EXTENSION_SENSITIVE_TERMS];
const SCREENED_ACRONYMS: readonly RegExp[] = [...SENSITIVE_ACRONYMS, ...EXTENSION_SENSITIVE_ACRONYMS];

/** The text with its case kept: invisible characters deleted, a look-alike letter read as its Latin letter (a capital
 *  as a capital), then decomposed with its combining marks deleted, so "OPT" in Cyrillic or full-width capitals reads
 *  "OPT". */
function caseKept(text: string): string {
  let out = '';
  for (const cp of removeInvisibles(text)) {
    const latin = CONFUSABLES.get(cp);
    out += latin === undefined ? cp : cp !== cp.toLowerCase() ? latin.toUpperCase() : latin;
  }
  return foldLetters(out);
}

/** Three or more single letters with one space or joiner between each ("g e n d e r", "p.a.s.s"), closed up. */
const SPACED_LETTERS = /(?<![\p{L}\p{N}])\p{L}(?:[ \-_.\u00B7]\p{L}(?![\p{L}\p{N}])){2,}/gu;

/** A view with its spaced-out letters closed up: a page can spell a word one letter at a time. */
function closedUp(view: string): string {
  return view.replace(SPACED_LETTERS, (run) => run.replace(/[ \-_.\u00B7]/g, ''));
}

/** Whether page text names a sensitive topic: the terms read in every detection view, in any case, and the acronyms
 *  in capitals, as written and in the case-keeping fold, spaced-out letters closed up in each (the pinned lists and the
 *  extension's own). */
export function namesSensitiveTopic(text: string): boolean {
  if (text.trim() === '') return false;
  const kept = caseKept(text);
  for (const view of new Set([text, kept, closedUp(text), closedUp(kept)])) {
    if (SCREENED_ACRONYMS.some((term) => term.test(view))) return true;
  }
  return detectionViews(text).some((view) => {
    const lower = view.toLowerCase();
    const closed = closedUp(lower);
    return SCREENED_TERMS.some((term) => term.test(lower) || (closed !== lower && term.test(closed)));
  });
}

/**
 * What a sensitive term names (the owner's decision of 2026-11-01; TailorIT's SENSITIVE_TOPICS): with
 * settings.modes.ai 'all', a question of the open topics (OPEN_SCREEN_TOPICS) may be answered by TailorIT's AI,
 * and one of any other never is.
 */
export const SCREEN_TOPICS = ['authorization', 'self_identification', 'age', 'pay', 'consent', 'criminal',
  'identity_number'] as const;
export type ScreenTopic = (typeof SCREEN_TOPICS)[number];

/** The topics TailorIT's `all` answer scope asks about: pay. TailorIT's own OPEN_TOPICS also hold work authorization
 *  (sponsorship, a visa, citizenship or residence status, a clearance, export control), age and criminal history,
 *  which 2026-12-16 (docs/SPEC-AMENDMENTS.md §63, the owner: "you should answer them without AI ... AI will be used for
 *  only matching") the extension never asks about: the profile's answer, or the person's. */
export const OPEN_SCREEN_TOPICS: ReadonlySet<ScreenTopic> = new Set<ScreenTopic>(['pay']);

/** Each topic's terms and acronyms, the pinned lists' and the extension's own: together, exactly the screen's. */
const TOPIC_SCREENS: ReadonlyArray<{ topic: ScreenTopic; terms: readonly RegExp[]; acronyms: readonly RegExp[] }> = [
  { topic: 'authorization', terms: AUTHORIZATION_TERMS, acronyms: AUTHORIZATION_ACRONYMS },
  { topic: 'self_identification', terms: [...SELF_IDENTIFICATION_TERMS, ...EXTENSION_ORIENTATION_TERMS], acronyms: [] },
  { topic: 'age', terms: AGE_TERMS, acronyms: [] },
  { topic: 'pay', terms: [...PAY_TERMS, ...EXTENSION_PAY_TERMS], acronyms: [] },
  { topic: 'consent', terms: CONSENT_TERMS, acronyms: [] },
  { topic: 'criminal', terms: [...CRIMINAL_TERMS, ...EXTENSION_CRIMINAL_TERMS], acronyms: [] },
  { topic: 'identity_number', terms: [...IDENTITY_NUMBER_TERMS, ...EXTENSION_IDENTITY_NUMBER_TERMS],
    acronyms: [...IDENTITY_NUMBER_ACRONYMS, ...EXTENSION_SENSITIVE_ACRONYMS] },
];

/** The topics page text names, read as namesSensitiveTopic reads it (so the set is empty exactly when it is false):
 *  "Will you now or in the future require sponsorship?" names authorization, "Gender" self-identification. */
export function sensitiveTopicsOf(text: string): Set<ScreenTopic> {
  const topics = new Set<ScreenTopic>();
  if (text.trim() === '') return topics;
  const kept = caseKept(text);
  const cased = [...new Set([text, kept, closedUp(text), closedUp(kept)])];
  const lowered = detectionViews(text).flatMap((view) => {
    const lower = view.toLowerCase();
    const closed = closedUp(lower);
    return closed === lower ? [lower] : [lower, closed];
  });
  for (const { topic, terms, acronyms } of TOPIC_SCREENS) {
    if (cased.some((view) => acronyms.some((term) => term.test(view)))
      || lowered.some((view) => terms.some((term) => term.test(view)))) topics.add(topic);
  }
  return topics;
}

/** A sum of money ("$120,000", "120k", "USD 95000", "45 per hour"), as TailorIT's screen reads one. */
const MONEY: readonly RegExp[] = [
  /[$€£¥₹]\s*\d/, /\b(?:usd|eur|gbp|cad|aud|inr|chf|jpy)\s*\d/, /\b\d[\d,.]*\s*(?:k|usd|eur|gbp|cad|aud|inr|chf|jpy)\b/,
  /\b\d[\d,.]*\s*(?:per|an?|\/)\s*(?:year|yr|month|mo|hour|hr|annum)\b/,
];

/** Whether text names a sum of money, read in every detection view. */
export function namesSum(text: string): boolean {
  return detectionViews(text).some((view) => {
    const lower = view.toLowerCase();
    return MONEY.some((money) => money.test(lower));
  });
}

/** Whether a value from the profile (a tiebreak's intended value or an alias) is one no LLM may see: a sensitive topic
 *  or a sum of money (TailorIT's isSensitiveValue). The core never builds such an item; the worker checks again. */
export function namesSensitiveValue(text: string): boolean {
  return namesSensitiveTopic(text) || namesSum(text);
}

/** The pick categories whose values are names of schools, degrees and fields of study: "United States Military
 *  Academy" and "Gender Studies" are ordinary answers, so their topic words withhold nothing (the review, T-F4). */
const NAMED_BY_TOPIC_WORDS: ReadonlySet<string> = new Set(['school', 'degree', 'field_of_study']);

/** Whether a pick's value or alias of this category is one no LLM may see: for a school, a degree or a field of study
 *  only a sum of money (TailorIT then compares it with the person's sensitive answers), for any other category a
 *  sensitive topic or a sum (namesSensitiveValue). */
export function namesSensitivePickValue(text: string, category: string): boolean {
  return NAMED_BY_TOPIC_WORDS.has(category) ? namesSum(text) : namesSensitiveValue(text);
}

/** jr6 RULES R3 (ICIMS-19, iCIMS ARS's "Please specify" list of job boards, fixtures jr6-ars-profile-filled:
 *  "Salary.com", "Talent.com"): a site's name, which names a site, never a topic of its words. */
const SITE_NAME = /(?<![\p{L}\p{N}@])[\p{L}\p{N}][\p{L}\p{N}-]*(?:\.[\p{L}\p{N}-]+)*\.(?:com|net|org|io|co|jobs|ai|us|ca|uk|info|biz|careers)(?![\p{L}\p{N}])/giu;

/** The option labels a field shows, clean (injected text cut) and non-empty; none for a lazy list. */
function cleanOptions(spec: Pick<FieldSpec, 'options'>): string[] {
  if (spec.options === 'lazy') return [];
  return spec.options.map((option) => cutInjected(option.label).clean.trim()).filter((label) => label !== '');
}

/** The option labels the screens read: cleanOptions', a site's name in one read as a name (jr6 RULES R3, ICIMS-19:
 *  SITE_NAME), never screened by its words. */
function screenedOptions(spec: Pick<FieldSpec, 'options'>): string[] {
  return cleanOptions(spec).map((label) => label.replace(SITE_NAME, ' ').trim()).filter((label) => label !== '');
}

/** Whether a label (its answer-context key) is a decline phrase: the generic ones or any EEO question's own. */
function isDeclinePhrase(label: string, vocab: Vocab): boolean {
  const key = normalize(label, 'answer').key;
  if (key === '') return false;
  if (vocab.answers.decline.has(key)) return true;
  return EEO_QUESTIONS.some((question) => vocab.answers.eeo[question].decline.has(key));
}

/** Whether a field offers a decline option ("Prefer not to say", "I don't wish to answer"). */
export function offersDecline(spec: Pick<FieldSpec, 'options'>, vocab: Vocab): boolean {
  return cleanOptions(spec).some((label) => isDeclinePhrase(label, vocab));
}

/** The answer keys of every EEO answer the vocabulary knows ("Woman", "Non-binary", "Asian", "White", "Black or
 *  African American"), but yes and no, which answer far more than EEO questions. One set per vocabulary. */
const EEO_ANSWER_KEYS = new WeakMap<Vocab, ReadonlySet<string>>();

function eeoAnswerKeys(vocab: Vocab): ReadonlySet<string> {
  let keys = EEO_ANSWER_KEYS.get(vocab);
  if (keys === undefined) {
    const { yes, no } = vocab.answers.polarity;
    keys = new Set(EEO_QUESTIONS.flatMap((question) => vocab.answers.eeo[question].values)
      .flatMap((value) => value.surfaces.map((surface) => surface.key))
      .filter((key) => key !== '' && !yes.has(key) && !no.has(key)));
    EEO_ANSWER_KEYS.set(vocab, keys);
  }
  return keys;
}

/** Whether an option's clean label is one of the EEO answers the vocabulary knows (its answer-context key). */
function isEeoAnswer(label: string, vocab: Vocab): boolean {
  const key = normalize(label, 'answer').key;
  return key !== '' && eeoAnswerKeys(vocab).has(key);
}

/**
 * Whether the option labels of an answer the person would save name what a saved answer may never answer (the Phase 6
 * review, T6-1): an EEO answer the vocabulary knows ("Woman", "Asian"), a decline phrase ("Prefer not to say"), or a
 * sensitive topic. Injected text is cut first. The worker reads it at Save my answer, whatever the question's label.
 */
export function namesUnsavableAnswer(labels: readonly string[], vocab: Vocab): boolean {
  return labels.some((label) => {
    const clean = cutInjected(label).clean.trim();
    return clean !== '' && (namesSensitiveTopic(clean) || isEeoAnswer(clean, vocab) || isDeclinePhrase(clean, vocab));
  });
}

// ── What a box holds (Edit with AI) ─────────────────────────────────────────────────────────────────────────────────
// The contact patterns of TailorIT's screen (apps/api/src/features/autofill/ai/contacts.ts), which refuses a current
// answer sent to be rewritten that holds any: an email address, a link, a domain, a phone number or a postal address.

const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.\p{L}{2,}/gu;
const LINK = /\b(?:[a-z][a-z0-9+.-]*:\/\/|www\.)[^\s<>"'`]+/gi;
/** A domain with a path ("evil.ru/apply"), but a code name ("Node.js/TypeScript", "ASP.NET/C#"). */
const PATHED_DOMAIN = /(?<![\p{L}\p{N}@._/-])(?<domain>(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?\.)+(?<ending>\p{L}{2,63}))\/[^\s<>"'`]*/giu;
/** A domain without a path, in lower case, with one of these endings; a product ending ("socket.io") only with a path. */
const BARE_DOMAIN = /(?<![\p{L}\p{N}@._/-])(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?<ending>com|net|org|io|ai|co|dev|app|me|info|biz|xyz|link|site|online|tech|cloud|page|us|uk|ca|de|fr|eu|in|au|nz|gg|tv|ly|sh|to)(?![\p{L}\p{N}-])/gu;
const PRODUCT_ENDINGS: ReadonlySet<string> = new Set(['io', 'ai', 'dev', 'app', 'me', 'tech', 'cloud', 'gg', 'tv', 'ly',
  'sh', 'to']);
const CODE_ENDINGS: ReadonlySet<string> = new Set(['js', 'jsx', 'ts', 'tsx', 'mjs', 'cjs', 'json', 'yaml', 'yml', 'toml',
  'html', 'htm', 'css', 'scss', 'sass', 'cpp', 'hpp', 'java', 'kt', 'kts', 'swift', 'txt', 'csv', 'exe', 'dll', 'lock',
  'vue', 'svelte']);
const DOT_NET_NAMES: ReadonlySet<string> = new Set(['asp.net', 'vb.net', 'ado.net']);
/** A run of digits and the separators phone numbers are written with. */
const PHONE_RUN = /\+?\(?\d[\d\s().\-‐-―]{5,}\d/g;
/** The words a street address ends its street with ("221B Baker Street", "12 Elm St."). */
const STREET_WORDS = String.raw`(?:street|st|road|rd|avenue|ave|boulevard|blvd|lane|ln|drive|dr|court|ct|place|pl|way|terrace|close|crescent|square|sq|parkway|pkwy|highway|hwy|row|mews|grove|gardens|walk|circle|cir|trail|alley|plaza)`;
const POSTCODE_END = String.raw`(?=\s*(?:$|[,;|)]))`;
/** A postal address in a line: a street address, a post office box or an apartment, a UK or Canadian postcode in
 *  capitals, or a US state and ZIP code. */
const ADDRESS: readonly RegExp[] = [
  new RegExp(String.raw`(?:^|[,|;:]\s*)\d{1,6}[a-z]?\s+(?:[\p{L}'.-]+\s+){0,3}${STREET_WORDS}\b`, 'imu'),
  /\b(?:p\.?\s?o\.?\s+box|apt\.?\s*#?\s*\d|apartment\s+#?\d|suite\s+#?\d|flat\s+\d)/i,
  new RegExp(String.raw`\b[A-Z]{1,2}\d[A-Z\d]?\s+\d[A-Z]{2}\b${POSTCODE_END}`, 'm'),
  new RegExp(String.raw`\b[A-Z]\d[A-Z]\s?\d[A-Z]\d\b${POSTCODE_END}`, 'm'),
  /\b(?:AL|AK|AZ|AR|CA|CO|CT|DE|DC|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY)\s+\d{5}(?:-\d{4})?\b/,
];

/** A run that is a phone number: 9 to 15 digits, and not years only ("2019 2023"). */
function isPhoneNumber(run: string): boolean {
  const digits = run.replace(/\D/g, '');
  if (digits.length < 9 || digits.length > 15) return false;
  return !run.split(/\D+/).filter(Boolean).every((group) => /^(?:19|20)\d\d$/.test(group));
}

/** The views the contact patterns read: the text as written, and its compatibility form with look-alike letters read
 *  as Latin ones, case kept. */
const contactViews = (text: string) => [...new Set([text, caseKept(text.normalize('NFKC'))])];

/** Whether text holds a contact detail (TailorIT's namesForeignContact with no contacts of the person's) or a postal
 *  address (holdsPostalAddress). */
export function namesContactDetail(text: string): boolean {
  return contactViews(text).some((view) => {
    if (ADDRESS.some((pattern) => pattern.test(view))) return true;
    let rest = view;
    if ((rest.match(EMAIL) ?? []).length > 0) return true;
    rest = rest.replace(EMAIL, ' ');
    if ((rest.match(LINK) ?? []).length > 0) return true;
    rest = rest.replace(LINK, ' ');
    for (const match of rest.matchAll(PATHED_DOMAIN)) {
      const { domain = '', ending = '' } = match.groups ?? {};
      if (!CODE_ENDINGS.has(ending.toLowerCase()) && !DOT_NET_NAMES.has(domain.toLowerCase())) return true;
    }
    rest = rest.replace(PATHED_DOMAIN, ' ');
    for (const match of rest.matchAll(BARE_DOMAIN)) {
      if (!PRODUCT_ENDINGS.has(match.groups?.ending ?? '')) return true;
    }
    rest = rest.replace(BARE_DOMAIN, ' ');
    return (rest.match(PHONE_RUN) ?? []).some(isPhoneNumber);
  });
}

/**
 * Whether what a box holds is one no LLM may see (Edit with AI's current text: the Phase E review, MAJOR 3): a
 * sensitive topic or a sum (namesSensitiveValue), a line that is an EEO answer the vocabulary knows or a decline
 * phrase, or a contact detail or postal address (namesContactDetail, as TailorIT screens the same text). The core asks
 * no rewrite of such a box (plan/drafts.ts rewriteItemOf), and the worker checks again (ai-tasks.ts draftBatches).
 */
export function namesSensitiveAnswer(text: string, vocab: Vocab): boolean {
  if (text.trim() === '') return false;
  if (namesSensitiveValue(text)) return true;
  const lines = text.split(/\r\n?|\n/).map((line) => cutInjected(line).clean.trim()).filter((line) => line !== '');
  if (lines.some((line) => namesSensitiveValue(line) || isEeoAnswer(line, vocab) || isDeclinePhrase(line, vocab))) {
    return true;
  }
  return namesContactDetail(text);
}

/** Why a field may not enter a classify batch, or null when it may: a sensitive topic in its label, description,
 *  section's words or options, or an option that is an EEO answer ("How do you identify?" with Man, Woman and
 *  Non-binary: the review, R4) ('sensitive'); or a decline option among its options ('decline'). Such a field is
 *  needs-user. 2026-12-11 (`normalize`, the owner: "EEO-relevant question is a little different … so autofill is not
 *  applying for this"): with `normalize`, a field whose only sensitive topic is self-identification (its words, an EEO
 *  answer or a decline among its options) may go, so TailorIT names its question (eeo_veteran, pronouns, …) and the
 *  person's own answer fills it (judgeClassification, resolve.ts); any other topic still keeps it, and so does a field
 *  whose own words and options could bear out none of those categories (closedPossible): its words would go for nothing.
 *  */
export function screenForClassify(spec: Pick<FieldSpec, 'label' | 'description' | 'section' | 'options'>, vocab: Vocab,
  normalize = false): 'sensitive' | 'decline' | null {
  const options = screenedOptions(spec);
  const texts = [spec.label, spec.description, sectionWords(spec.section), ...options];
  if (normalize) {
    return onlySelfIdentification(texts, workAuthShownIn([spec.label, spec.description])) && closedPossible(spec, vocab)
      ? null : 'sensitive';
  }
  if (texts.some(namesSensitiveTopic)) return 'sensitive';
  if (options.some((label) => isEeoAnswer(label, vocab))) return 'sensitive';
  return options.some((label) => isDeclinePhrase(label, vocab)) ? 'decline' : null;
}

/** 2026-12-11 (`normalize`; the e2e's "Which perk matters most?", whose option "Military leave" named the only
 *  sensitive topic): whether a field's own words or options could bear out a closed category TailorIT may name
 *  (closedAgrees), the only verdict judgeClassification takes for a field the standard screen keeps; a field that could
 *  bear out none stays screened, never sent. */
function closedPossible(spec: Pick<FieldSpec, 'label' | 'description' | 'options'>, vocab: Vocab): boolean {
  return [...NORMALIZED_CLOSED_CATEGORIES].some((category) => closedAgrees(spec, category, vocab));
}

/** 2026-12-11 (`normalize`): whether texts name no sensitive topic but self-identification (TailorIT's classify screen
 *  under `normalize` reads them the same way: classifyIsSensitive). 2026-12-14 (`screening`): or work authorization,
 *  with `authorization` (a question whose own words show work authorization or sponsorship alone: workAuthShownIn). */
export function onlySelfIdentification(texts: readonly string[], authorization = false): boolean {
  return texts.every((text) => [...sensitiveTopicsOf(text)].every((topic) => topic === 'self_identification'
    || (authorization && topic === 'authorization')));
}

/** 2026-12-14 (`screening`; the owner: "Do you require immigration support either now OR in the future?"; "If this is
 *  different a little, AI will match this"): the work-authorization questions TailorIT's AI may name, sponsorship and
 *  the authorization to work. */
type WorkAuthAsked = 'sponsorship' | 'work_authorized';

/** 2026-12-14 (`screening`): the words that show each work-authorization question, over a text's normalized words:
 *  TailorIT's AUTOFILL_WORK_AUTH_WORDS, mirrored here (the core imports only types from the contract;
 *  test/contract.test.ts checks the two read alike). Sponsorship: a sponsor, or a need for a visa, immigration, a work
 *  permit, a green card or an H-1B, or visa or immigration support. Authorization: authorized, eligible, permitted or
 *  able to work, the right to work, working legally, work authorization. */
export const WORK_AUTH_WORDS: Readonly<Record<WorkAuthAsked, RegExp>> = {
  sponsorship:
    /\bsponsor\w*|\b(?:require|requires|required|requiring|need|needs|needed|needing)\b(?: \w+){0,5}? (?:visas?|immigra\w*|work permits?|green cards?|h ?1 ?b)\b|\b(?:visa|immigration) (?:support|assistance|help|filings?|processing)\b/,
  work_authorized:
    /\b(?:authori[sz]ed|eligible|permitted|entitled|allowed|able|free) to (?:legally |lawfully )?(?:work|be employed|take up employment|accept employment)\b|\bright to work\b|\b(?:legally|lawfully)(?: \w+){0,3}? (?:work|employed|employment)\b|\b(?:work|employment) authori[sz]ation\b/,
};

/** 2026-12-14 (`screening`): what makes a work-authorization question neither (TailorIT's WORK_AUTH_NEITHER): a
 *  citizenship, a nationality, permanent residence, a clearance, export control, or the person's visa, its type or
 *  status, each the person's own question or another rule's. */
const WORK_AUTH_NEITHER = /\bcitizen\w*|\bnationalit\w*|\bpermanent residen\w*|\bclearances?\b|\bexport\b|\b(?:your|my|current|present) visa (?:type|status|category|class)\b|\b(?:type|kind) of visa\b|\b(?:which|what) visa\b/;

/** 2026-12-14 (`screening`): whether a text's normalized words show one work-authorization question alone: its words,
 *  not the other's (a question that asks both is the person's), and none of WORK_AUTH_NEITHER (TailorIT's
 *  showsWorkAuth). */
export function showsWorkAuthAlone(words: string, asked: WorkAuthAsked): boolean {
  const other: WorkAuthAsked = asked === 'sponsorship' ? 'work_authorized' : 'sponsorship';
  return WORK_AUTH_WORDS[asked].test(words) && !WORK_AUTH_WORDS[other].test(words) && !WORK_AUTH_NEITHER.test(words);
}

/** 2026-12-14 (`screening`): whether any of a question's own texts (its label, its description) shows a
 *  work-authorization question alone, `asked` or either, as TailorIT reads each (namesWorkAuth). */
export function workAuthShownIn(texts: readonly string[], asked?: WorkAuthAsked): boolean {
  const questions: readonly WorkAuthAsked[] = asked === undefined ? ['sponsorship', 'work_authorized'] : [asked];
  return texts.some((text) => {
    const words = normalizeLabel(text);
    return questions.some((one) => showsWorkAuthAlone(words, one));
  });
}

/** 2026-12-14 (the owner's reports: "Do you currently live in the United States?", "Are you ready to work in the US
 *  time zone (CST)?", "Are you fluent in English (spoken and written)?"; "AI will match them as well"): the words of a
 *  question that may ask a screening fact the profile answers (living in a place, a time zone, speaking a language), in
 *  its label or description. Such a question nothing classified is classified first, by a classify task that may name
 *  it (TailorIT answers screening categories only there), never asked with its answer in one round, where TailorIT's AI
 *  would answer it instead of the profile (plan/frame.ts). Only the route: what it asks is TailorIT's AI's to name. */
const SCREENING_FACT_WORDS = /\b(?:live|lives|living|reside|resides|residing|resident|residence|located|based)\b|\btime\s?zones?\b|\b[ecmp][sd]t\b|\b(?:eastern|central|mountain|pacific)\s+(?:standard\s+|daylight\s+)?time\b|\b(?:fluent|fluency|fluently|speak|speaks|speaking|spoken|bilingual|proficien\w*)\b/;

/** 2026-12-14: whether a question's own words may ask a screening fact (SCREENING_FACT_WORDS) or show a
 *  work-authorization question (workAuthShownIn): it is classified first (plan/frame.ts). */
export function mayAskScreening(spec: Pick<FieldSpec, 'label' | 'description'>): boolean {
  return SCREENING_FACT_WORDS.test(normalizeLabel(`${spec.label} ${spec.description}`))
    || workAuthShownIn([spec.label, spec.description]);
}

/**
 * The topics a field's own text names, for an AI answer of TailorIT's `all` scope (settings.modes.ai 'all', the owner's
 * decision of 2026-11-01), or null when it may get none: its label, description, section's words and options may name
 * only open topics (OPEN_SCREEN_TOPICS; a consent only in an attention check's own words), none of its options is an
 * EEO answer the vocabulary knows, and a decline option ("Prefer not to say") stands only beside a question that names
 * an open topic (a fair answer to a legal or pay question; elsewhere the mark of a self-identification one).
 */
export function openAnswerTopics(spec: Pick<FieldSpec, 'label' | 'description' | 'section' | 'options'>, vocab: Vocab,
  attention: boolean): Set<ScreenTopic> | null {
  return openTopicsOfTexts([spec.label, spec.description, sectionWords(spec.section)], screenedOptions(spec), vocab,
    attention);
}

/** jr6 RULES (jobvite-new-1, fixtures jr6-sikich-step3: "Are you currently subject to a non-compete, non-solicitation
 *  or any other restrictive employment agreement?"): in a text about a restrictive agreement asked as a fact, or one
 *  naming a non-compete, non-solicitation, employment or confidentiality agreement (labelRules
 *  namesRestrictiveAgreement), "agreement" names a contract, never a consent: the word is read as such. The screens
 *  that keep text from an AI (namesSensitiveTopic, screenForClassify) read it as before. */
function withoutContractAgreement(text: string): string {
  return namesRestrictiveAgreement(normalizeLabel(text)) ? text.replace(/\bagreements?\b/gi, 'contract') : text;
}

/** jr6 RULES R3 (WD-29, Workday's AEP "Do you have military training or a military certification related to this
 *  position?"): in a question of military training or a certification for the role (labelRules MILITARY_TRAINING),
 *  "military" names a qualification, never a veteran's self-identification: the `all` scope's AI may answer it where the
 *  profile's service and veteran answers do not. The screens that keep text from an AI read it as before. */
function withoutMilitaryQualification(text: string): string {
  return MILITARY_TRAINING.test(normalizeLabel(text)) ? text.replace(/\bmilitary\b/gi, 'service') : text;
}

/** openAnswerTopics over a question's texts (its label, hint and section's words) and its clean option labels, as the
 *  worker screens an answer item again (ai-tasks.ts answerItemOfCore). */
export function openTopicsOfTexts(asked: readonly string[], options: readonly string[], vocab: Vocab,
  attention: boolean): Set<ScreenTopic> | null {
  const topics = new Set<ScreenTopic>();
  for (const text of [...asked, ...options]) {
    for (const topic of sensitiveTopicsOf(withoutMilitaryQualification(withoutContractAgreement(text)))) {
      topics.add(topic);
    }
  }
  if ([...topics].some((topic) => !OPEN_SCREEN_TOPICS.has(topic) && !(attention && topic === 'consent'))) return null;
  if (options.some((label) => isEeoAnswer(label, vocab))) return null;
  const opened = [...topics].some((topic) => OPEN_SCREEN_TOPICS.has(topic));
  return !opened && options.some((label) => isDeclinePhrase(label, vocab)) ? null : topics;
}

// ── The request ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** One field for the LLM to classify: visible text only, each string made by asUntrusted. */
export interface ClassifyItem {
  /** The field's key: the item's identity, repeated in the answer. */
  key: FieldKey;
  platform: Platform;
  kind: FieldKind;
  label: UntrustedText;
  /** The field's visible description, '' when none. */
  hint: UntrustedText;
  /** The section's slug as words ("work experience"), '' for the form's main part. */
  section: UntrustedText;
  /** The first CLASSIFY_MAX_OPTIONS usable options' clean labels. */
  options: UntrustedText[];
}

/** Whether classification could tell anything about a field: not an upload (no LLM classification may attach a file),
 *  and with a label the LLM may see. */
export function classifiable(spec: Pick<FieldSpec, 'kind' | 'label' | 'labelSource'>): boolean {
  return spec.kind !== 'file' && llmMaySeeLabel(spec.labelSource) && spec.label.trim() !== '';
}

/** How much of a text is cleaned before it is cut to CLASSIFY_TEXT_MAX: the scanner's own caps are below it. */
const QUOTE_MAX = 2000;

/** The section id as the words it was made from: 'main' is no section. */
function sectionWords(section: SectionRef): string {
  return section.id === 'main' ? '' : section.id.replace(/[-_]+/g, ' ').trim();
}

/** A row's section (text/keys.ts sectionKey: the id, and "[n]" for a repeatable block) as the words it was made from;
 *  '' for the form's main part. */
export function sectionWordsOfKey(key: string): string {
  return sectionWords({ id: key.replace(/\[\d+\]$/, '') });
}

/**
 * The classify item of a field (the caller has screened it: screenForClassify null), or null when classification could
 * tell nothing about it. The scanner read every label, description, section heading and option through visibleText;
 * FieldSpec carries them as plain strings.
 */
export function classifyItemOf(spec: FieldSpec): ClassifyItem | null {
  if (!classifiable(spec)) return null;
  // Cleaned whole, then cut after a whole word as TailorIT takes it; cutting only drops text, so it stays quotable.
  const quote = (text: string) =>
    cutAtWord(asUntrusted(text as VisibleText, QUOTE_MAX), CLASSIFY_TEXT_MAX) as UntrustedText;
  const label = quote(spec.label);
  if (label === '') return null;
  return {
    key: spec.key,
    platform: spec.platform,
    kind: spec.kind,
    label,
    hint: quote(spec.description),
    section: quote(sectionWords(spec.section)),
    options: cleanOptions(spec).slice(0, CLASSIFY_MAX_OPTIONS).map(quote).filter((option) => option !== ''),
  };
}

// ── The answer ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** What the LLM answered for one field, once the worker read TailorIT's result: a category, or why there is none
 *  ('unknown-field': it named none; 'llm-invalid-output', 'llm-unavailable'; 'llm-disabled-for-category': TailorIT
 *  screened it). */
export type ClassifyVerdict =
  | { key: FieldKey; category: ServerCategory; why: 'ok' }
  | { key: FieldKey; category: null; why: 'unknown-field' | 'llm-invalid-output' | 'llm-unavailable'
      | 'llm-disabled-for-category' };

/** What a classification means for one field. */
export type LlmClassification =
  /** Accepted: the field may be filled with this category, always flagged. */
  | { kind: 'category'; category: FieldCategory }
  /** The person's: nothing is filled. `category` is the suggestion the row shows ('unknown' when there is none). */
  | { kind: 'needs-user'; category: FieldCategory; reason: ReasonCode }
  /** Still nothing known: the field stays unknown, with this reason. */
  | { kind: 'none'; reason: ReasonCode };

/** The needs-user classification of a field that was screened, never sent. */
export const SCREENED: LlmClassification = { kind: 'needs-user', category: 'unknown', reason: 'llm-disabled-for-category' };

/**
 * 2026-12-11 (`normalize`, the owner's "basic information"): the closed categories TailorIT's finer classification
 * names (SERVER_CATEGORY_MAP) whose answer then comes from the person's own sensitive answers, exactly as a rule's
 * reading does (resolve.ts answerFromLlm): a self-identification question, pronouns, and relatives at the company.
 * Each is taken only where the field's own words or options agree (closedAgrees), never on a lone box. 2026-12-14
 * (`screening`): and work authorization and sponsorship, from the person's own work-authorization answers (policy.ts
 * legalValue), where the question's own words show that question alone (WORK_AUTH_ASKED).
 */
export const NORMALIZED_CLOSED_CATEGORIES: ReadonlySet<FieldCategory> = new Set<FieldCategory>(['eeo.gender',
  'eeo.race', 'eeo.hispanicLatino', 'eeo.veteran', 'eeo.disability', 'eeo.sexualOrientation', 'eeo.transgender',
  'identity.pronouns', 'screening.relatives', 'workAuth.authorized', 'workAuth.sponsorship', 'workAuth.sponsorshipNow',
  'workAuth.sponsorshipFuture']);

/** 2026-12-14 (`screening`): the work-authorization question each closed work-authorization category asks, which the
 *  field's own label or description must show alone (workAuthShownIn) for the category to be taken. */
const WORK_AUTH_ASKED: Readonly<Partial<Record<FieldCategory, WorkAuthAsked>>> = {
  'workAuth.authorized': 'work_authorized', 'workAuth.sponsorship': 'sponsorship', 'workAuth.sponsorshipNow': 'sponsorship',
  'workAuth.sponsorshipFuture': 'sponsorship',
};

/** 2026-12-14 (`screening`): whether a category is one of the work-authorization ones TailorIT's AI may name. */
export const isWorkAuthCategory = (category: FieldCategory): boolean => WORK_AUTH_ASKED[category] !== undefined;

/** 2026-12-12 (review, round 2): "related to" as kin, never what a subject relates to ("experience related to software
 *  development", "skills related to …"). 2026-12-12 (review, round 3): only where a person follows it within a few
 *  words (KIN_PERSON: "any Acme field employees", "any work colleague at Acme", "a current Marrowgate Systems
 *  employee", "…, or in a relationship with, any Acme employee"), or the applicant ("anyone related to you", "anyone at
 *  Acme you are related to"): never a thing ("conflicts of interest related to your current employer", "an offense
 *  related to theft or fraud", "outside employment related to our business", "experience related to the role").
 *  2026-12-12 (review, round 4): a person up to eight words on ("any current or former Marrowgate Systems employees"),
 *  associates, contractors, teammates, crew, interns and consultants too ("any current Walmart associates"); or the
 *  applicant related to what is no thing within four words (RELATED_THING: "Are you related to any elected official
 *  at Acme?"; never "the field of finance", "the position in any way"). What a thing is related to is never kin ("any
 *  outstanding debts related to your former employer", "any lawsuits related to …", "any patents related to team
 *  collaboration software"). 2026-12-12 (review, round 5): nor a conflict of interest's other party: a public or
 *  government official (an official at the company still a person there), a government, a company, an organization,
 *  a competitor, a customer, a client, a vendor, a supplier, a political party, a union, litigation, an application,
 *  a posting, an opening or a foundation ("Are you related to any public official?", "… any competitor of Acme?",
 *  "Is anyone related to this application?"). */
const KIN_PERSON = String.raw`(?:anyone|anybody|someone|somebody|employees?|staff|members?|directors?|officers?|managers?|owners?|persons?|people|individuals?|relatives?|colleagues?|co\s+workers?|coworkers?|workers?|personnel|executives?|founders?|partners?|board|ceo|team|holders?|associates?|contractors?|teammates?|team\s+mates?|crew|interns?|consultants?)`;
const RELATED_THING = String.raw`(?:roles?|positions?|jobs?|fields?|industr(?:y|ies)|experiences?|skills?|requirements?|duties|business(?:es)?|theft|fraud|offen[cs]es?|crimes?|conflicts?|matters?|issues?|(?:public|foreign|political|civil|state|federal|local|municipal)\s+officials?|officials?(?!\s+(?:at|within)\b)|governments?|governmental|compan(?:y|ies)|organi[sz]ations?|competitors?|customers?|clients?|vendors?|suppliers?|part(?:y|ies)|unions?|litigation|applications?|postings?|openings?|foundations?)`;
const RELATED_TO_KIN = String.raw`(?<!\b(?:experience|skills?|knowledge|background|work|projects?|questions?|courses?|coursework|degrees?|studies|training|duties|tasks|anything|something|roles?|positions?|jobs?|fields?|areas?|interests?|conflicts?|employment|offen[cs]es?|claims?|matters?|issues?|obligations?|agreements?|licen[cs]es?|certifications?|qualifications?|expertise|activit(?:y|ies)|business|debts?|lawsuits?|litigation|proceedings?|patents?|awards?|publications?|papers?|actions?|reasons?|disputes?|complaints?|grievances?|charges?|allegations?|investigations?|violations?|incidents?|injur(?:y|ies)|payments?|products?|software|services?|information|documents?|materials?|research|expenses?)\s+)related\s+to\b(?=\s+you\b|(?:\s+(?:or|and)\s+(?:\w+\s+){0,4}?(?:with|to))?\s+(?:\w+\s+){0,7}?${KIN_PERSON}\b)|\b(?:you|anyone|anybody|someone|somebody|applicants?|candidates?)\s+(?:(?:currently|presently|now|also)\s+)?related\s+to\b(?!(?:\s+\w+){0,3}?\s+${RELATED_THING}\b)|\b(?:you|whom\s+you)\s+(?:are|re|were)\s+related\b|\byoure\s+related\b`;

/** The words a closed category's question is asked in, read in the field's label and description (normalized). */
const CLOSED_WORDS: Readonly<Partial<Record<FieldCategory, RegExp>>> = {
  'eeo.gender': /\b(?:gender|sex|man|woman|male|female)\b/,
  'eeo.race': /\b(?:race|races|racial|ethnic\w*|ethnicit\w*)\b/,
  'eeo.hispanicLatino': /\b(?:hispanic|latin[oax]\w*)\b/,
  'eeo.veteran': /\b(?:veterans?|military|armed\s+forces|uniformed\s+services?|service\s+members?)\b/,
  // The ADA's own definition too, as the screen reads it (SELF_IDENTIFICATION_TERMS): "a condition that substantially
  // limits a major life activity".
  'eeo.disability': /\b(?:disabilit\w*|disabled|handicap\w*|impairments?|substantially\s+limit(?:s|ed|ing)?|major\s+life\s+activit(?:y|ies))\b/,
  'eeo.sexualOrientation': /\b(?:sexual\s+orientation|orientation|sexuality|lgbt\w*|queer|gay|lesbian|bisexual|heterosexual|straight)\b/,
  'eeo.transgender': /\b(?:transgender|trans|cisgender|gender\s+identity|assigned\s+at\s+birth)\b/,
  'identity.pronouns': /\bpronouns?\b/,
  // 2026-12-12: never a business partner, a parent company, a reference's relationship, "related experience" or
  // working with children: kin only. 2026-12-12 (review C2): kin in any of its words ("related by blood or marriage",
  // "related to anyone employed", a household, a partner, a significant other), never "experience related to the role".
  // 2026-12-12 (review, round 2): "related to" whatever its object (RELATED_TO_KIN: "a current Acme employee", "any
  // Acme team members", "Acme employees", "related to, or in a relationship with, …"). 2026-12-12 (review, round 3):
  // only a person.
  'screening.relatives': new RegExp(String.raw`\b(?:relatives?|related\s+by|by\s+(?:blood|marriage)|${RELATED_TO_KIN}|family|spouses?|(?<!business\s)partners?(?!\s+(?:compan|organi|firm|agenc))|significant\s+others?|siblings?|parents?(?!\s+compan)|in\s+laws?|cousins?|household)\b`),
};

/** The vocabulary's EEO question each self-identification category asks. */
const EEO_QUESTION_OF: Readonly<Partial<Record<FieldCategory, EeoQuestion>>> = {
  'eeo.gender': 'gender', 'eeo.race': 'race', 'eeo.hispanicLatino': 'hispanicLatino', 'eeo.veteran': 'veteran',
  'eeo.disability': 'disability', 'eeo.sexualOrientation': 'sexualOrientation', 'eeo.transgender': 'transgender',
};

/** 2026-12-12 (review, round 5): the words that make a closed category's question another one, as the label rules read
 *  them (their `unless`): a relationship with a customer, a client, a vendor, a supplier, a subcontractor or a close
 *  friend is none the profile's relatives answer settles (owner Q14: labelRules RELATIVES_NOT), "Are you related to any
 *  of our customers or clients?", "… any vendor, supplier or contractor of Acme?". */
const CLOSED_NOT: Readonly<Partial<Record<FieldCategory, RegExp>>> = {
  'screening.relatives': RELATIVES_NOT,
};

/** 2026-12-12 (review, round 6): the words that still ask a closed category's own question beside another's
 *  (CLOSED_NOT): relatives at the company itself (labelRules KIN_AT_COMPANY, there since round 7), whose answer the
 *  value step gives only where the person's own answer entails it (policy.ts relativesValue). */
const CLOSED_TOO: Readonly<Partial<Record<FieldCategory, RegExp>>> = {
  'screening.relatives': KIN_AT_COMPANY,
};

/** Whether a field's own words name a closed category's topic, or one of its options is an answer the vocabulary
 *  knows for that very question (yes and no aside, which answer every question). 2026-12-12 (review, round 5): never
 *  where its words name another question's (CLOSED_NOT). 2026-12-12 (review, round 6): that refusal reads the
 *  question's own words (its label where that asks a question: never a policy note in its help text, "…
 *  relationships with employees, customers and suppliers."; a heading's help text too, "Relatives" over "Do you have
 *  any relatives employed by our customers?"), and spares words that ask the category's own question too
 *  (CLOSED_TOO). */
function closedAgrees(spec: Pick<FieldSpec, 'label' | 'description' | 'options'>, category: FieldCategory,
  vocab: Vocab): boolean {
  const asked = WORK_AUTH_ASKED[category];
  if (asked !== undefined) return workAuthShownIn([spec.label, spec.description], asked);
  const words = normalizeLabel(`${spec.label} ${spec.description}`);
  const own = spec.label.includes('?') ? normalizeLabel(spec.label) : words;
  if (CLOSED_NOT[category]?.test(own) === true && CLOSED_TOO[category]?.test(own) !== true) return false;
  if (CLOSED_WORDS[category]?.test(words) === true) return true;
  const question = EEO_QUESTION_OF[category];
  if (question === undefined) return false;
  const { yes, no } = vocab.answers.polarity;
  const keys = new Set(vocab.answers.eeo[question].values.flatMap((one) => one.surfaces.map((surface) => surface.key))
    .filter((key) => key !== '' && !yes.has(key) && !no.has(key)));
  return cleanOptions(spec).some((label) => keys.has(normalize(label, 'answer').key));
}

/** 2026-12-14 (the final review: "Which shifts are you unable to work?" and "What days do you prefer to have off?" were
 *  given the shifts and days the person works): the work the person wants, which a question asked in the negative
 *  (labelRules workNotWanted) never takes from the profile, whatever TailorIT's AI names it: the person's. */
const WANTED_WORK: ReadonlySet<FieldCategory> = new Set<FieldCategory>(['preferences.employmentType', 'availability.days',
  'availability.shifts', 'availability.hoursPerWeek', 'preferences.onCall', 'preferences.overtime',
  'preferences.officeDays']);

/** 2026-12-13: the categories TailorIT's AI may name for a lone box no rule reads, each with the words the box's own
 *  label must hold for it (text, SMS, WhatsApp or a message; other or future positions, opportunities, roles or jobs; a
 *  name). */
const LONE_BOX_WORDS: Readonly<Partial<Record<ServerCategory, RegExp>>> = {
  text_messages: /\b(?:texts?|texting|sms|whats\s?app|messages?|messaging)\b/,
  whatsapp_messages: /\b(?:texts?|texting|sms|whats\s?app|messages?|messaging)\b/,
  other_jobs: /\b(?:other|future|positions?|opportunit(?:y|ies)|roles?|jobs?)\b/,
  has_preferred_name: /\bnames?\b/,
};

/** 2026-12-16 (docs/SPEC-AMENDMENTS.md §65, the owner: "My goal is that almost question on job application should be
 *  answered without AI"): whether TailorIT's reading of a lone box could ever be taken (judgeClassification: only where
 *  its own label's words name what it is read as, LONE_BOX_WORDS). One whose words name none of them ("Keep me signed
 *  in", "I do not have an entry", "Advertising Cookies") is never asked: its verdict would be dropped. */
export function loneBoxJudgeable(label: string): boolean {
  const words = normalizeLabel(label);
  return Object.values(LONE_BOX_WORDS).some((re) => re.test(words));
}

/**
 * Validates a classification in code (§8.4): the category maps onto ours, the field's kind can hold it, its class lets
 * an LLM classification fill (the profile class only), and the field is not a lone checkbox and offers no decline
 * option. Anything else is needs-user or nothing. 2026-12-11 (`normalize`): a closed category TailorIT's finer
 * classification names (NORMALIZED_CLOSED_CATEGORIES) is taken where the field's own words or options agree, a decline
 * option or not (a self-identification question offers one): the person's own answer fills it, never an AI's.
 */
export function judgeClassification(spec: Pick<FieldSpec, 'kind' | 'section' | 'options' | 'label' | 'description'>,
  verdict: ClassifyVerdict, vocab: Vocab): LlmClassification {
  if (verdict.category === null) {
    return verdict.why === 'llm-disabled-for-category' ? SCREENED : { kind: 'none', reason: verdict.why };
  }
  // 2026-12-14 (cross-check: NinjaOne's "Were you referred to this role by a current NinjaOne employee?" in a text box,
  // named employee_referred, went to TailorIT's AI for its answer): an employee's referral asked in a box of text is the
  // referrer's box, as RouteOne's combined question is (values.ts referrerNameValue: "No", or the person's).
  // 2026-12-14 (`screening`): a sponsorship question is the combined one, now-only or future-only by its own words, as
  // the rules read it (labelRules sponsorshipKind).
  const target = verdict.category === 'employee_referred' && (spec.kind === 'text' || spec.kind === 'textarea')
    ? 'referral.referrerName'
    : verdict.category === 'sponsorship' ? sponsorshipKind(normalizeLabel(spec.label))
      : mapServerCategory(verdict.category, spec.section);
  if (target !== 'needs-user' && WANTED_WORK.has(target) && workNotWanted(normalizeLabel(spec.label))) {
    return { kind: 'needs-user', category: target, reason: 'llm-disabled-for-category' };
  }
  // 2026-12-13 (the owner: "... AI will match this. so AI request will be run only 1(not for every user, just first
  // user)"): a lone box no rule reads, named by TailorIT as text messages, WhatsApp messages, other jobs or a preferred
  // name, where its own label's words name that (LONE_BOX_WORDS); any other reading of a lone box leaves it the rules'
  // (unrecognised consent, unticked as before: plan/frame.ts).
  const words = LONE_BOX_WORDS[verdict.category];
  if (spec.kind === 'checkbox' && words !== undefined && typeof target === 'string' && target !== 'needs-user'
    && words.test(normalizeLabel(spec.label))) {
    return { kind: 'category', category: target };
  }
  // A free-text question on a box that can hold one is the person's from the profile's side, and takes the run's draft
  // or AI answer (the owner's amendments: §8.2's "draft only").
  if (verdict.category === 'free_text_question' && kindAllowed('freeText.other', spec.kind)
    && !offersDecline(spec, vocab)) {
    return { kind: 'needs-user', category: 'freeText.other', reason: 'free-text-requires-user' };
  }
  if (target === 'needs-user') {
    return { kind: 'needs-user', category: 'unknown',
      reason: NEEDS_USER_REASONS[verdict.category] ?? 'llm-disabled-for-category' };
  }
  // 2026-12-14 (cross-check, the owner: "... should be in profile info. so they should be filled from profile(not AI,
  // or the other)"): a personal detail (PERSONAL_DETAIL_CATEGORIES) named for a field whose kind cannot hold it is the
  // person's, with the category shown, never an unknown question TailorIT's AI is then asked to answer.
  if (target !== 'unknown' && PERSONAL_DETAIL_CATEGORIES.has(target) && !kindAllowed(target, spec.kind)) {
    return { kind: 'needs-user', category: target, reason: 'llm-disabled-for-category' };
  }
  if (target === 'unknown' || !kindAllowed(target, spec.kind)) return { kind: 'none', reason: 'unknown-field' };
  if (NORMALIZED_CLOSED_CATEGORIES.has(target)) {
    return spec.kind !== 'checkbox' && closedAgrees(spec, target, vocab) ? { kind: 'category', category: target }
      : { kind: 'needs-user', category: target, reason: 'llm-disabled-for-category' };
  }
  const fills = CLASS_POLICIES[policyClassOf(target)].llmClassified === 'fill-flagged' && !USER_ONLY_CATEGORIES.has(target);
  // A lone box would be ticked on the LLM's word alone; a decline option says the question is one only the person
  // answers (the design's rule for an LLM-only category).
  if (!fills || spec.kind === 'checkbox' || offersDecline(spec, vocab)) {
    return { kind: 'needs-user', category: target, reason: 'llm-disabled-for-category' };
  }
  return { kind: 'category', category: target };
}
