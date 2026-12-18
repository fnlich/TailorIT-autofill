/*
 * The EEO, legal and consent policy (docs/design/core.md §8.7, docs/ARCHITECTURE.md "Resolver"). These answers come
 * only from what the person stated: nothing is inferred, nothing is fuzzy-matched or sent to an LLM, and nothing is
 * cached (the matcher's domain table and the policy classes keep those stages off).
 * - EEO: an explicit value is matched through the EEO vocabulary; an explicit decline chooses the form's decline
 *   option (else blank, decline-option-missing). No answer chooses the form's decline option too while
 *   settings.interpretations.eeoDeclineByDefault is on (rule eeo.decline-default, the owner's amendments: a decline is
 *   no guess), and leaves the field blank and flagged otherwise (eeo-not-in-profile). A self-described gender chooses
 *   the self-describe option and types the person's own words into the box it reveals, always flagged. Several races
 *   on a single-choice question are blank and flagged, unless interpretation 2 is on ("Two or More Races", flagged). A
 *   race option that asserts a Hispanic or Latino answer is chosen only when the person's own explicit answer agrees
 *   (MatchInput.hispanicLatino).
 * - Legal: the answer of the work-authorization entry for the country the question names. A question that names no
 *   country, or several, is blank and flagged. Interpretation 1 answers one that names none from the entry for the
 *   posting's country, flagged: the country the lookup's location names (postingCountryOf), else the profile's only
 *   work-authorization entry's. A combined "now or in the future" sponsorship question is Yes when either answer is an
 *   explicit yes, No only when both are an explicit no, the decline option when either is declined and neither is yes,
 *   and blank otherwise. A question whose options state the basis of the right to work (workBasis.ts: permanent, a
 *   permit needing no sponsorship, sponsorship) takes the option the entry's answers state (basisOfEntry), and is left
 *   to the `all` scope's AI, with every option, when they do not settle it. Criminal history is the person's own
 *   answer in the sensitive part (version 2), matched by its polarity alone; absent or declined, the field is blank
 *   and flagged. It answers a generic conviction question; a narrower one (a felony, a time, unspent) only when it is
 *   No; never an arrest or a charge (criminal-not-covered).
 * - Consent: ticked when every consent kind the label names is approved (§8.7: under Consents: All, every kind the
 *   extension recognises, marketing and SMS included, v3 Phase 3; under Required only, those pre-approved in
 *   settings), else when the form requires it (the owner's decision of 2026-11-01: it is needed to apply, a binding
 *   clause included); an optional one not approved is left unticked, decided. An AI attestation is ticked only when
 *   the run used no AI at all. A signature types the person's full name on the same terms.
 * - The sensitive part (authorization, EEO, age, criminal record, pronouns, pay): until it is loaded no such field is
 *   answered. While it is 'not-loaded' the plan asks the worker to fetch it (planFrame's needsSensitive); when the
 *   token may not read it ('not-shared') or the fetch failed ('unavailable'), those fields are blank and flagged, but
 *   a self-identification question while it is not shared, which takes the decline default (eeoDeclineDefault).
 */
import {
  POSTING_COUNTRY_FACTOR, VALUE_CONSENT_PREAPPROVED, VALUE_EXPLICIT, VALUE_TRANSFORM, VALUE_TWO_OR_MORE_RACES,
} from '../confidence';
import { CONSENT_CATEGORIES, type ConsentCategory, type FieldKind, type WorkStatus } from '../enums';
import { intendedCountry, intendedDecline, intendedEntity, intendedText, intendedUnknown } from '../matcher/intended';
import { leadingPolarity } from '../matcher/polarity';
import type { MatchDomain, PreparedOption } from '../matcher/types';
import { conditionOf, notApplicableOption } from '../plan/conditional';
import type { PlanSensitiveState } from '../plan/types';
import { ageOn } from '../profile/canonicalize';
import { normalize } from '../text/normalize';
import type { FieldSpec } from '../types/field';
import type { FieldCategory, ProfilePath, RuleId, ValueOrigin, VocabDomain } from '../types/intent';
import type { AgreementKind, AsianSubgroup, Explicit, Profile, SexualOrientation, WorkAuthorization, Ymd } from '../types/profile';
import type { Settings } from '../types/settings';
import type { Vocab } from '../vocab/types';
import { none, value, type Candidate, type Choice, type ValueResult } from './candidate';
import { policyClassOf, USER_ONLY_CATEGORIES, VISA_NOT_APPLICABLE } from './categories';
import { prepareOptions } from '../matcher/prepare';
import {
  asksNamedRegion, CONFLICT_OF_ONE_KIND, KIN_AT_COMPANY, KIN_NAMED, maskAsides, PAST_SPONSORSHIP, RELATIVES_NOT,
  residencePlaceOf,
  YES_NO_QUESTION,
  type NeedsUserCause,
} from './labelRules';
import {
  companiesNamed, companyKey, CONTINGENT_TYPES, namesListedCompany, namesPostingCompany, rolesAtAskedCompany,
  sameCompany,
} from './values';
import {
  basisClassAt, basisCountryOf, basisOptionAt, readBasisOptions, type BasisClass, type BasisOption, type BasisOptions,
} from './workBasis';
import {
  asksYesOrNo, countriesOfStatus, meaningsOfStatus, namesStatusList, readStatusOptions, statusMeaningOf, statusOptionFor,
  type StatusMeaning, type StatusOption,
} from './workStatus';

const path = (text: string) => text as ProfilePath;
const fromProfile = (at: string, transform?: RuleId): ValueOrigin => (transform === undefined
  ? { provenance: 'profile', path: path(at) } : { provenance: 'profile', path: path(at), transform });
const byRule = (ruleId: RuleId, at: string): ValueOrigin => ({ provenance: 'rule', ruleId, path: path(at) });

// ---------------------------------------------------------------------------------------------------------------
// The sensitive part

/** The categories whose answer lives in the sensitive part: work authorization, age, criminal record (version 2),
 *  self-identification, pronouns and pay. Visa type, clearance, sexual orientation and transgender identity have no
 *  answer in either part, so they never need it. */
export const SENSITIVE_PART_CATEGORIES: ReadonlySet<FieldCategory> = new Set<FieldCategory>(['workAuth.authorized',
  'workAuth.sponsorship', 'workAuth.sponsorshipNow', 'workAuth.sponsorshipFuture', 'workAuth.status',
  'screening.over18', 'screening.criminalHistory', 'eeo.gender', 'eeo.hispanicLatino', 'eeo.race', 'eeo.veteran',
  'eeo.disability', 'identity.pronouns', 'salary.expected', 'salary.currency',
  // s2 core-gh: the snapshot round's answers from the sensitive part (core/types/profile.ts screening, eeo).
  'workAuth.clearance', 'workAuth.citizenship', 'screening.restrictiveAgreement', 'screening.governmentService',
  'screening.relatives', 'screening.essentialFunctions', 'eeo.sexualOrientation', 'eeo.transgender',
  // 2026-12-16: fired or asked to resign; a conflict of interest; a citizen or resident of a sanctioned country (§61).
  'screening.terminated', 'screening.conflictOfInterest', 'workAuth.sanctionedCountry',
  // 2026-12-16 (§63): a background that may affect a clearance; an exclusion and a reinstatement after one; belonging to
  // the LGBTQIA+ community.
  'screening.clearanceConcern', 'screening.healthcareExclusion', 'screening.exclusionReinstated', 'eeo.lgbtq',
  // jr6 RULES R2 (WD-30): OPT, from the work-authorization entry.
  'workAuth.opt',
  // jr6 RULES R3 (WD-29): military training, from the service and veteran answers.
  'screening.militaryTraining',
  // 2026-12-09 (D6): the pay basis, whose first choice is the expected pay's own period (values.ts payPeriodValue): a
  // browser that may not read the pay never chooses one in its place.
  'salary.period']);

/** What the sensitive part's state means for a field of this category: answer it ('ready'), fetch the part first
 *  ('fetch'), or leave it blank and flagged with the state's reason. */
export function sensitiveGate(category: FieldCategory, state: PlanSensitiveState): 'ready' | 'fetch' | ValueResult {
  if (!SENSITIVE_PART_CATEGORIES.has(category) || state === 'loaded') return 'ready';
  if (state === 'not-loaded') return 'fetch';
  return none(state === 'not-shared' ? 'sensitive-not-shared' : 'sensitive-unavailable');
}

// ---------------------------------------------------------------------------------------------------------------
// Legal

/** The combined "now or in the future" sponsorship answer (legal.sponsorship-combined): yes when either answer is an
 *  explicit yes, no only when both are an explicit no, a decline when either is declined and neither is yes; absent
 *  otherwise. */
export function combinedSponsorship(now: Explicit<boolean> | undefined, future: Explicit<boolean> | undefined):
  Explicit<boolean> | undefined {
  const answers = [now, future];
  if (answers.some((answer) => answer?.kind === 'value' && answer.value)) return { kind: 'value', value: true };
  if (answers.every((answer) => answer?.kind === 'value' && !answer.value)) return { kind: 'value', value: false };
  if (answers.some((answer) => answer?.kind === 'decline')) return { kind: 'decline' };
  return undefined;
}

/** A short country spelling ("US", "UK", "USA") counts only written in capitals, dots allowed ("U.S."): the lower-case
 *  word "us" is a pronoun ("Are you authorized to work for us?"). */
function shortFormInCapitals(token: string, raw: string): boolean {
  const letters = token.toUpperCase().split('').map((letter) => `${letter}\\.?\\s?`).join('');
  return new RegExp(String.raw`(?<![\p{L}\p{N}])${letters}(?![\p{L}\p{N}])`, 'u').test(raw);
}

/** Cities whose names hold a country's but that stand elsewhere, or in a country the name does not settle: Jersey City
 *  is in New Jersey, and Panama City is in Florida as well as Panama. */
const CITIES_NAMED_FOR_A_COUNTRY: ReadonlyArray<readonly string[]> = [['jersey', 'city'], ['panama', 'city']];

/** The longest phrase of `phrases` that starts at `at` in `tokens`, as its length (0 for none) and its entity id; a
 *  short spelling counts only in capitals in `raw`. */
function phraseAt(phrases: ReadonlyMap<string, ReadonlyArray<{ tokens: readonly string[]; id: string; ambiguous: boolean }>>,
  tokens: readonly string[], at: number, raw: string): { length: number; id: string | null } {
  for (const phrase of phrases.get(tokens[at]!) ?? []) {
    if (phrase.ambiguous || phrase.tokens.length > tokens.length - at) continue;
    if (!phrase.tokens.every((token, offset) => tokens[at + offset] === token)) continue;
    if (phrase.tokens.length === 1 && phrase.tokens[0]!.length <= 3 && !shortFormInCapitals(phrase.tokens[0]!, raw)) {
      continue;
    }
    return { length: phrase.tokens.length, id: phrase.id };
  }
  return { length: 0, id: null };
}

/** The countries a question names, and whether it names a place that may or may not be a country. */
export interface PlacesNamed {
  /** ISO alpha-2 codes, each once. */
  countries: string[];
  /** A name a country shares with a region ("Georgia"): which one the question means is not said. */
  ambiguous: boolean;
}

/**
 * The places a question names (the review, CORE-13), read left to right, longest first: a country's phrase from the
 * country vocabulary, unless a region's phrase or a city's name there is longer and holds it ("New Mexico", "New
 * Jersey", "Jersey City" name no country), and a phrase a country and a region share in full ("Georgia") is ambiguous.
 */
export function placesNamed(text: string, vocab: Vocab): PlacesNamed {
  const { countries, ambiguous } = readPlaces(text, vocab);
  return { countries, ambiguous };
}

/** placesNamed's reading, with the countries of the regions it read besides ("NY", "Ontario"). */
interface PlacesRead extends PlacesNamed {
  /** The ISO alpha-2 codes of the countries the regions read belong to, each once. */
  regionCountries: string[];
  /** 2026-12-15: the text's words (`tokens`), and where each country it names stands among them, in order. */
  tokens: readonly string[];
  spans: ReadonlyArray<{ start: number; end: number }>;
}

/** The places a text names, read left to right, longest first (placesNamed), with its regions' countries. */
function readPlaces(text: string, vocab: Vocab): PlacesRead {
  const tokens = normalize(text, 'country').tokens;
  const countries = vocab.phrases('country');
  const regions = vocab.phrases('region');
  const found = new Set<string>();
  const ofRegions = new Set<string>();
  const spans: Array<{ start: number; end: number }> = [];
  let ambiguous = false;
  let at = 0;
  while (at < tokens.length) {
    const country = phraseAt(countries, tokens, at, text);
    const city = CITIES_NAMED_FOR_A_COUNTRY.find((name) => name.every((token, offset) => tokens[at + offset] === token));
    const regionFound = phraseAt(regions, tokens, at, text);
    const region = Math.max(regionFound.length, city?.length ?? 0);
    if (country.length === 0 || region > country.length) {
      // A region (not a city named for a country): the country it belongs to is named too.
      if (regionFound.length > 0 && regionFound.length >= (city?.length ?? 0) && regionFound.id !== null) {
        const entity = vocab.entity(regionFound.id);
        if (entity?.kind === 'region') ofRegions.add(entity.country);
      }
      at += Math.max(region, 1);
      continue;
    }
    if (region === country.length) {
      ambiguous = true;
    } else {
      const entity = vocab.entity(country.id!);
      if (entity?.kind === 'country') {
        found.add(entity.alpha2);
        spans.push({ start: at, end: at + country.length });
      }
    }
    at += country.length;
  }
  return { countries: [...found], ambiguous, regionCountries: [...ofRegions], tokens, spans };
}

/** 2026-12-15: the words that may stand between countries named as alternatives (countriesAsAlternatives). */
const BETWEEN_ALTERNATIVES: ReadonlySet<string> = new Set(['or', 'the', 'and']);

/**
 * 2026-12-15 (the owner's Greenhouse report: "Are you currently legally authorized to work for any employer in either
 * the US or Canada?" was left for them): whether a text names its countries as alternatives, any one of them enough:
 * nothing but "or", "the" or "and/or" between them, the last two joined by "or" ("either the US or Canada", "the US,
 * the UK or Canada", "the US and/or Canada"). Never "the US and Canada", which asks of both.
 */
function countriesAsAlternatives(text: string, vocab: Vocab): boolean {
  const { spans, tokens } = readPlaces(text, vocab);
  if (spans.length < 2) return false;
  let joined = false;
  for (let at = 1; at < spans.length; at += 1) {
    const between = tokens.slice(spans[at - 1]!.end, spans[at]!.start);
    if (!between.every((token) => BETWEEN_ALTERNATIVES.has(token))) return false;
    if (between.includes('and') && !between.includes('or')) return false;
    joined = between.includes('or');
  }
  return joined;
}

/** The countries a question names, as ISO alpha-2 codes (placesNamed's countries). */
export function countriesNamed(text: string, vocab: Vocab): string[] {
  return placesNamed(text, vocab).countries;
}

/**
 * The country a posting's location names (TailorIT's job location: "San Francisco, CA", "London, United Kingdom",
 * "Remote - Canada"), as an ISO alpha-2 code: the one country among those it names and those its regions (US states,
 * Canadian provinces) belong to; undefined when it names none, more than one ("New York, NY; London, United Kingdom",
 * "San Francisco, CA or Toronto, Canada": the Phase E review, MINOR 1), or a place that may or may not be a country.
 */
export function postingCountryOf(location: string, vocab: Vocab): string | undefined {
  const places = readPlaces(location, vocab);
  if (places.ambiguous) return undefined;
  const all = new Set([...places.countries, ...places.regionCountries]);
  return all.size === 1 ? [...all][0] : undefined;
}

/** What a legal question's country may come from besides its own words: interpretation 1, when it is on, and the
 *  posting's country, when the caller knows it (the lookup's location: postingCountryOf); with none, the profile's
 *  only work-authorization entry's. */
export interface LegalContext {
  settings: Settings;
  postingCountry?: string;
  /** s2 core-gh: the posting's company (a relative there) and the day (service within the last N years). */
  postingCompany?: string;
  now?: Ymd;
}

/** The work-authorization entry for the one country a question names (its label, else its description), or, under
 *  interpretation 1, the posting's country for a question that names none; or why there is none. A question that also
 *  names a place that may or may not be a country ("Georgia") names no one country. 2026-12-15: `alternatives`, a
 *  question of the right itself (workAuth.authorized), which may name its countries as alternatives (eitherEntry). */
function authorizationEntry(spec: FieldSpec, profile: Profile, vocab: Vocab, legal: LegalContext, alternatives = false):
  { index: number; fromPosting: boolean; located?: true }
  | { reason: 'work-auth-country-unknown' | 'legal-not-in-profile' } {
  let text = spec.label;
  let places = placesNamed(text, vocab);
  if (places.countries.length === 0 && !places.ambiguous && spec.description !== '') {
    text = spec.description;
    places = placesNamed(text, vocab);
  }
  if (places.ambiguous) return { reason: 'work-auth-country-unknown' };
  let countries = places.countries;
  // jr6 RULES (SR-4): countries each qualified by where the person is located.
  if (countries.length > 1) {
    const located = locatedCountry(spec.label, countries, profile, vocab, legal.postingCountry);
    // 2026-12-15: else, for the right itself, countries named as alternatives, any one of them enough (eitherEntry).
    if (located === null) {
      return (alternatives ? eitherEntry(text, countries, profile, vocab) : null)
        ?? { reason: 'work-auth-country-unknown' };
    }
    const index = profile.workAuthorization.findIndex((entry) => entry.country === located.country);
    if (index < 0) return { reason: 'legal-not-in-profile' };
    return located.own ? { index, fromPosting: false, located: true } : { index, fromPosting: true };
  }
  // 2026-12-15 (the owner's COCC report): a question asked of the application's own country ("… to work in the country
  // to which you are applying …": APPLIED_COUNTRY) names the posting's country: where that is known, its entry is read
  // as a country the question names, never an interpretation; else as below.
  if (countries.length === 0 && legal.postingCountry !== undefined
    && APPLIED_COUNTRY_ASKED.test(normalize(spec.label, 'label').key)) {
    const index = profile.workAuthorization.findIndex((entry) => entry.country === legal.postingCountry);
    return index < 0 ? { reason: 'legal-not-in-profile' } : { index, fromPosting: false };
  }
  // The posting's country, else the one country the person answered for (interpretation 1).
  const posting = legal.postingCountry
    ?? (profile.workAuthorization.length === 1 ? profile.workAuthorization[0]!.country : undefined);
  const fromPosting = countries.length === 0 && legal.settings.interpretations.postingCountryForLegal
    && posting !== undefined;
  if (fromPosting) countries = [posting];
  if (countries.length !== 1) return { reason: 'work-auth-country-unknown' };
  const index = profile.workAuthorization.findIndex((entry) => entry.country === countries[0]);
  return index < 0 ? { reason: 'legal-not-in-profile' } : { index, fromPosting };
}

/**
 * 2026-12-17 (the owner: "Why is not it answered?", an Ashby "What is your current Work Authorization Status?" offering
 * "US Citizen", "Green Card" and "Sponsorship Needed", left blank): a work status asked as a basis set (its sponsorship
 * option makes it one) whose label and description name no place reads the one country its options name, as a status
 * list does (statusCountry): the options' country is the question's own, never an interpretation, so the status is
 * written and nothing is flagged for it. Null where the label or description names a place, or the options name no
 * one country (authorizationEntry reads it, as before).
 */
function optionsCountryEntry(spec: FieldSpec, profile: Profile, vocab: Vocab):
  { index: number; fromPosting: false; located?: true } | { reason: 'legal-not-in-profile' } | null {
  for (const text of [spec.label, spec.description]) {
    const places = placesNamed(text, vocab);
    if (places.ambiguous || places.countries.length > 0) return null;
  }
  const named = [...new Set((readStatusOptions(spec, vocab) ?? []).flatMap((option) => option.countries))];
  if (named.length !== 1) return null;
  const index = profile.workAuthorization.findIndex((entry) => entry.country === named[0]);
  return index < 0 ? { reason: 'legal-not-in-profile' } : { index, fromPosting: false };
}

/**
 * 2026-12-15 (the owner's Greenhouse report, countriesAsAlternatives): the entry a question that names its countries as
 * alternatives reads, any one of them enough: one the person is authorized in (their own answer settles the question:
 * Yes); else, where every country named has an entry that says they are not, the first (No); else theirs
 * (legal-not-in-profile: a country named with no answer of theirs may be the one they hold). Null where the countries
 * are not alternatives.
 */
function eitherEntry(text: string, countries: readonly string[], profile: Profile, vocab: Vocab):
  { index: number; fromPosting: boolean } | { reason: 'legal-not-in-profile' } | null {
  // Never countries each qualified by where the person is located (SR-4: locatedCountry's, or no one country).
  if (text.search(LOCATED_IN) >= 0 || !countriesAsAlternatives(text, vocab)) return null;
  const indexes = countries.map((country) => profile.workAuthorization.findIndex((entry) => entry.country === country));
  const answerAt = (index: number) => index < 0 ? null : stated(profile.workAuthorization[index]!.authorized);
  const held = indexes.find((index) => answerAt(index) === true);
  if (held !== undefined) return { index: held, fromPosting: false };
  return indexes.every((index) => answerAt(index) === false) ? { index: indexes[0]!, fromPosting: false }
    : { reason: 'legal-not-in-profile' };
}

/** jr6 RULES (SR-4): "if you are located (based, residing) in <country>", as a question qualifies each country it names
 *  (Wiser's "… in the US (if you are located in the US) or Canada (if you are located in Canada)?"). */
const LOCATED_IN = /\bif\s+(?:you\s+)?(?:are\s+|re\s+)?(?:currently\s+)?(?:located|based|residing|living|reside|live|resident)\s+(?:in|within)\s+([^()?,;.]+)/giu;

/**
 * jr6 RULES (SR-4, fixtures/smartrecruiters/jr6-wiser-screening): of the countries a question names, each qualified by
 * where the person is located (LOCATED_IN), the person's own: their address's country among them, else the one they
 * hold a work-authorization entry for (`own`); else the posting's among them. Null when a country stands unqualified,
 * or none of these says.
 */
function locatedCountry(label: string, countries: readonly string[], profile: Profile, vocab: Vocab,
  postingCountry: string | undefined): { country: string; own: boolean } | null {
  const qualified = new Set([...label.matchAll(LOCATED_IN)].flatMap((found) => placesNamed(found[1]!, vocab).countries));
  if (!countries.every((country) => qualified.has(country))) return null;
  const home = profile.address?.country;
  if (home !== undefined && countries.includes(home)) return { country: home, own: true };
  const held = countries.filter((country) => profile.workAuthorization.some((entry) => entry.country === country));
  if (held.length === 1) return { country: held[0]!, own: true };
  return postingCountry !== undefined && countries.includes(postingCountry)
    ? { country: postingCountry, own: false } : null;
}

/** A yes/no legal or EEO answer in its shapes: an option chosen by polarity, or a lone box ticked for yes. */
function yesNo(answer: boolean, origin: ValueOrigin, confidence = VALUE_EXPLICIT, extra: Partial<Candidate> = {}):
  ValueResult {
  return value({ origin, confidence, choice: { intended: { kind: 'boolean', value: answer }, domain: 'polarity' },
    check: answer, ...extra });
}

/** An explicit yes/no legal answer, or its decline (legal.decline), or why there is none. An answer read for the
 *  posting's country (interpretation 1) carries legal.posting-country, scores POSTING_COUNTRY_FACTOR less and is
 *  always flagged. */
function legalAnswer(answer: Explicit<boolean> | undefined, at: string, transform?: RuleId, fromPosting = false,
  located = false): ValueResult {
  if (answer === undefined) return none('legal-not-in-profile');
  // jr6 RULES (SR-4): the located country's entry is flagged as the posting's is (legal.located-country).
  const factor = fromPosting || located ? POSTING_COUNTRY_FACTOR : 1;
  const extra: Partial<Candidate> = fromPosting || located ? { flag: 'filled-low-confidence' } : {};
  if (answer.kind === 'decline') {
    return value({ origin: byRule('legal.decline', at), confidence: VALUE_EXPLICIT * factor,
      choice: { intended: intendedDecline('polarity'), domain: 'polarity' }, ...extra });
  }
  const own = fromPosting ? 'legal.posting-country' : located ? 'legal.located-country' : transform;
  return yesNo(answer.value, fromProfile(at, own), (own === undefined ? VALUE_EXPLICIT : VALUE_TRANSFORM) * factor, extra);
}

/** The work-authorization questions a basis set may answer (workBasis.ts): authorization, sponsorship at any time, and
 *  a work status. */
const BASIS_CATEGORIES: ReadonlySet<FieldCategory> = new Set<FieldCategory>(['workAuth.authorized',
  'workAuth.sponsorship', 'workAuth.sponsorshipNow', 'workAuth.sponsorshipFuture', 'workAuth.status']);

/**
 * The basis of the person's right to work an entry states (workBasis.ts): sponsorship when they need it now or later;
 * else, when they are explicitly authorized, a permanent right as a citizen or permanent resident, or a permit or a
 * visa needing no sponsorship (a work-visa, student-visa or other status with both sponsorship answers an explicit
 * no); a decline when the answer that decides it is declined; null when the entry does not settle it (no authorization
 * answer, no status, or a visa status with a sponsorship answer missing). Authorization is never read from a status
 * (types/profile.ts). jr6 RULES (SR-12): an entry with no status is a citizen's when the person's citizenships include
 * its country (`citizen`); an explicit "not authorized" is no right to work.
 */
function basisOfEntry(entry: WorkAuthorization, citizen = false): BasisClass | 'decline' | null {
  const sponsorship = combinedSponsorship(entry.sponsorshipNow, entry.sponsorshipFuture);
  if (sponsorship?.kind === 'value' && sponsorship.value) return 'sponsorship';
  if (entry.authorized?.kind === 'decline') return 'decline';
  if (entry.authorized?.kind !== 'value') return null;
  if (!entry.authorized.value) return 'none';
  const status = entry.status;
  if (status?.kind === 'decline') return 'decline';
  if (status === undefined) return citizen ? 'permanent' : null;
  if (status.value === 'citizen' || status.value === 'permanent-resident') return 'permanent';
  if (sponsorship?.kind === 'decline') return 'decline';
  return sponsorship === undefined ? null : 'permit';
}

/**
 * 2026-12-16 (the owner's Ashby screenshot): the class of a set's options an entry states. A set whose one option of the
 * right held is the authorized one (workBasis.ts: "authorized to work here without sponsorship") asks no status: an
 * explicit authorized answer with sponsorship needed neither now nor later is it, and so is a citizen's or a permanent
 * resident's whatever their sponsorship answers; sponsorship, no right and a decline as basisOfEntry reads them; null
 * when the entry does not settle it. Any other set: basisOfEntry.
 */
function basisFor(entry: WorkAuthorization, citizen: boolean, options: BasisOptions): BasisClass | 'decline' | null {
  if (!options.has('authorized')) return basisOfEntry(entry, citizen);
  const sponsorship = combinedSponsorship(entry.sponsorshipNow, entry.sponsorshipFuture);
  if (sponsorship?.kind === 'value' && sponsorship.value) return 'sponsorship';
  if (entry.authorized?.kind === 'decline') return 'decline';
  if (entry.authorized?.kind !== 'value') return null;
  if (!entry.authorized.value) return 'none';
  const status = entry.status?.kind === 'value' ? entry.status.value : citizen ? 'citizen' : null;
  if (status === 'citizen' || status === 'permanent-resident') return 'authorized';
  if (sponsorship?.kind === 'decline') return 'decline';
  return sponsorship === undefined ? null : 'authorized';
}

/** jr6 RULES (SR-12): whether the person's citizenships include a country. 2026-12-17 (§75): the country's row's own
 *  answer to "Are you a citizen of …?" first (a No, or its decline, is no citizen's), as TailorIT's Profile reads it
 *  (citizen.ts citizenPill). */
function citizenOf(profile: Profile, country: string): boolean {
  return citizenAt(profile, country) !== null;
}

/** 2026-12-17 (§75): the profile path that makes the person a citizen of a country (citizenOf): the row's `citizen`
 *  where it says Yes, else the citizenships where the row says nothing and they list it; null where neither does. */
function citizenAt(profile: Profile, country: string): string | null {
  const index = profile.workAuthorization.findIndex((entry) => entry.country === country);
  const citizen = index < 0 ? undefined : profile.workAuthorization[index]!.citizen;
  if (citizen !== undefined) {
    return citizen.kind === 'value' && citizen.value ? `workAuthorization[${index}].citizen` : null;
  }
  const citizenships = profile.screening.citizenships;
  return citizenships?.kind === 'value' && citizenships.value.includes(country) ? 'screening.citizenships' : null;
}

/**
 * jr6 RULES (SR-12, SmartRecruiters' Xplor "Which of the following statements best describes your right to work in the
 * United States?", fixtures/smartrecruiters/xplor-screening): the one permanent option the person's status names, when
 * the class holds several ("I am a US citizen", "I am a US lawful permanent resident (Green Card holder)"): a citizen's
 * (the entry's status, or the person's citizenships) or a permanent resident's (workStatus.ts statusMeaningOf), else
 * null.
 */
function permanentOptionOf(options: readonly BasisOption[], entry: WorkAuthorization, citizen: boolean):
  BasisOption | null {
  const status = entry.status?.kind === 'value' ? entry.status.value : citizen ? 'citizen' : null;
  if (status !== 'citizen' && status !== 'permanent-resident') return null;
  const meanings = meaningsOfStatus(status);
  const found = options.filter((option) => {
    const meaning = statusMeaningOf(option.clean);
    return meaning !== null && meanings.includes(meaning);
  });
  return found.length === 1 ? found[0]! : null;
}

/**
 * A work-authorization question asked as a basis set (workBasis.ts), answered from the entry's basis: its option chosen
 * by its own words (legal.work-basis; the posting's country's entry under interpretation 1 is legal.posting-country,
 * flagged), the form's decline option for a declined answer (legal.decline). An entry that does not settle it is
 * legal-not-in-profile, which the `all` scope asks TailorIT's AI about with every option the form shows (plan/answers.ts;
 * no profile value, and no list narrowed by one, is ever sent); a basis the form offers no option for is no-match, left
 * as it is. Null when the options are no basis set (or not read yet), so the question is read as before. jr6 RULES
 * (SR-12): of several options of the basis, the permanent one the person's status names (permanentOptionOf); else, as
 * of several of another class, ambiguous-options.
 */
function workBasisValue(spec: FieldSpec, profile: Profile, entry: WorkAuthorization, at: string, fromPosting: boolean,
  vocab: Vocab): ValueResult | null {
  const options = readBasisOptions(spec, vocab);
  // 2026-12-16: a located set is read by where the person is first (locatedBasisValue), never here.
  if (options === null || basisCountryOf(options) !== undefined) return null;
  return basisPick(options, [...options.values()].flat(), profile, entry, at, fromPosting);
}

/** The option of `candidates` (options of the set `options`) the entry's basis gives (workBasisValue), or why there is
 *  none. 2026-12-16: of several of the basis, the one that says where the person is (`placed`) where only one does. */
function basisPick(options: BasisOptions, candidates: readonly BasisOption[], profile: Profile, entry: WorkAuthorization,
  at: string, fromPosting: boolean): ValueResult {
  const citizen = citizenOf(profile, entry.country);
  const basis = basisFor(entry, citizen, options);
  if (basis === null) return none('legal-not-in-profile');
  const factor = fromPosting ? POSTING_COUNTRY_FACTOR : 1;
  const extra: Partial<Candidate> = fromPosting ? { flag: 'filled-low-confidence' } : {};
  if (basis === 'decline') {
    return value({ origin: byRule('legal.decline', at), confidence: VALUE_EXPLICIT * factor,
      choice: { intended: intendedDecline('generic'), domain: 'generic' }, ...extra });
  }
  const ofBasis = options.get(basis) ?? [];
  const offered = candidates.filter((option) => ofBasis.includes(option));
  // jr6 RULES (SR-12): no right to work where the list offers none is left as before (the `all` scope's).
  if (offered.length === 0) return none(basis === 'none' ? 'legal-not-in-profile' : 'no-match');
  const placed = offered.filter((option) => option.place !== undefined);
  const option = offered.length === 1 ? offered[0]! : placed.length === 1 ? placed[0]!
    : basis === 'permanent' ? permanentOptionOf(offered, entry, citizen) : null;
  if (option === null) return none('ambiguous-options');
  const derived = (basis === 'permanent' || basis === 'authorized') && entry.status === undefined
    && (basis === 'permanent' || combinedSponsorship(entry.sponsorshipNow, entry.sponsorshipFuture) === undefined);
  // 2026-12-17 (§75): a citizen's by the row's own citizen answer names it, else the citizenships.
  return value({ origin: fromProfile(derived ? citizenAt(profile, entry.country) ?? 'screening.citizenships' : at,
    fromPosting ? 'legal.posting-country' : 'legal.work-basis'),
  confidence: VALUE_TRANSFORM * factor, choice: { intended: intendedText(option.clean), domain: 'generic' }, ...extra });
}

/**
 * 2026-12-16 (the owner's Ashby screenshot, "Which best describes your work eligibility?": "I'm based in the US and
 * authorized to work here without sponsorship", "I'm based in the US but will need visa sponsorship now or in the
 * future", "I'm based outside the US", handed to the person): a located set (workBasis.ts), answered by where the
 * person is, from their address's country, before their answers. Its options that say where they are not are never
 * theirs. Outside the set's country, the option that says only that is theirs, unless one that says so with a basis
 * matches their entry for the country; in it, the option of their basis (basisPick), the one that says so before one
 * that says nowhere. The country is the options' own, so no interpretation reads it and nothing is flagged for it. No
 * address country, or an entry that does not settle the basis, is legal-not-in-profile (the `all` scope's, guarded by
 * basisPickContradicts); a basis no option of theirs offers is no-match.
 */
function locatedBasisValue(profile: Profile, options: BasisOptions, country: string): ValueResult {
  const home = profile.address?.country;
  if (home === undefined) return none('legal-not-in-profile');
  const inside = home === country;
  const theirs = [...options.values()].flat().filter((option) => option.place === undefined
    || option.place.inside === inside).sort((a, b) => a.index - b.index);
  const elsewhere = theirs.filter((option) => basisClassAt(options, option.index) === 'elsewhere');
  const placedBasis = theirs.filter((option) => option.place !== undefined && !elsewhere.includes(option));
  const index = profile.workAuthorization.findIndex((entry) => entry.country === country);
  const at = `workAuthorization[${index}]`;
  // Outside the country: the place settles it where no option of theirs says a basis there.
  if (!inside && placedBasis.length === 0) {
    if (elsewhere.length !== 1) return none(elsewhere.length === 0 ? 'no-match' : 'ambiguous-options');
    return value({ origin: fromProfile('address.country', 'legal.work-basis'), confidence: VALUE_TRANSFORM,
      choice: { intended: intendedText(elsewhere[0]!.clean), domain: 'generic' } });
  }
  if (index < 0) return none('legal-not-in-profile');
  const entry = profile.workAuthorization[index]!;
  const picked = basisPick(options, inside ? theirs.filter((option) => !elsewhere.includes(option)) : placedBasis,
    profile, entry, at, false);
  // Outside it, with no option of their basis there: the one that says only where they are, when there is one.
  if (!inside && !picked.ok && picked.none.reason === 'no-match' && elsewhere.length === 1) {
    return value({ origin: fromProfile('address.country', 'legal.work-basis'), confidence: VALUE_TRANSFORM,
      choice: { intended: intendedText(elsewhere[0]!.clean), domain: 'generic' } });
  }
  return picked;
}

/**
 * Whether TailorIT's AI answer to a basis set (an `all` question the entry did not settle: workBasisValue) states what
 * the person's own answers deny: the sponsorship option when both sponsorship answers are an explicit no, an option
 * needing none when either is a yes, the permanent option when they are not authorized or hold a visa or another
 * status, the permit option when they are a citizen or permanent resident, the no-right option (jr6 RULES, SR-12) when
 * they are authorized. Such a pick is refused (planFrame planAnswer: llm-pick-rejected) and the field left flagged: a
 * guess never overrules the person's answer. Only the pick is compared here; nothing of the person's answers was sent.
 * False for any other field or option.
 */
export function basisPickContradicts(category: FieldCategory, spec: FieldSpec, index: number, profile: Profile,
  vocab: Vocab, legal: LegalContext): boolean {
  if (!BASIS_CATEGORIES.has(category)) return false;
  const options = readBasisOptions(spec, vocab);
  const picked = options === null ? null : basisClassAt(options, index);
  if (options === null || picked === null) return false;
  // 2026-12-16: a located set's option that says the person is where their address's country says they are not, and
  // the entry for the options' own country.
  const country = basisCountryOf(options);
  const place = basisOptionAt(options, index)?.place;
  const home = profile.address?.country;
  if (place !== undefined && home !== undefined && (home === country) !== place.inside) return true;
  if (picked === 'elsewhere') return false;
  const found = country === undefined ? authorizationEntry(spec, profile, vocab, legal)
    : { index: profile.workAuthorization.findIndex((entry) => entry.country === country) };
  if ('reason' in found || found.index < 0) return false;
  const entry = profile.workAuthorization[found.index]!;
  const sponsorship = combinedSponsorship(entry.sponsorshipNow, entry.sponsorshipFuture);
  const status = entry.status?.kind === 'value' ? entry.status.value : null;
  const permanentStatus = status === 'citizen' || status === 'permanent-resident';
  switch (picked) {
    case 'sponsorship':
      return sponsorship?.kind === 'value' && !sponsorship.value;
    case 'permanent':
      return (sponsorship?.kind === 'value' && sponsorship.value)
        || (entry.authorized?.kind === 'value' && !entry.authorized.value) || (status !== null && !permanentStatus);
    case 'permit':
      return (sponsorship?.kind === 'value' && sponsorship.value) || permanentStatus;
    case 'none':
      return entry.authorized?.kind === 'value' && entry.authorized.value;
    // 2026-12-16: the right held, needing no sponsorship.
    case 'authorized':
      return (sponsorship?.kind === 'value' && sponsorship.value)
        || (entry.authorized?.kind === 'value' && !entry.authorized.value);
  }
}

/** How a work status is written, for a list that offers statuses by name. */
const WORK_STATUS_TEXT: Readonly<Record<string, string>> = {
  citizen: 'Citizen', 'permanent-resident': 'Permanent resident', 'work-visa': 'Work visa',
  'student-visa': 'Student visa',
};

/** A criminal-history question the person's answer ("Have you ever been convicted of a crime?") never settles: an
 *  arrest, a charge (pending or not), sex-offender registration, a caution or warning, a sentence served, a diversion
 *  (the lead's decision on the Phase E review, M4). */
const NOT_CONVICTION = /\barrest\w*|\bcharge[sd]?\b|\bcharging\b|\bindict\w*|\bpending\b|\bsex(?:ual)?\s+offen\w*|\bregistered\s+(?:as\s+an?\s+)?(?:sex\s+)?offenders?\b|\boffenders?\s+regist\w*|\bcautions?\b|\breprimands?\b|\bfinal\s+warnings?\b|\bprobation\b|\bparole\b|\bincarcerat\w*|\bimprison\w*|\bjail\b|\bprison\b|\bdetained\b|\bunder\s+investigation\b|\bwarrants?\b|\bdiversion\b|\bdeferred\b|\bcited\b|\bcitations?\b/;
/** Wording that asks about a conviction at all: what the person's answer is to. */
const CONVICTION = /\bconvict\w*|\bcriminal\s+(?:records?|history|histories|background|past|offen[cs]es?|convictions?|activit\w*)\b|\bguilty\b|\bno\s+contest\b|\bnolo\s+contendere\b|\bcrimes?\b|\boffen[cs]es?\b/;
/** A narrower conviction question: one kind (a felony, a misdemeanour, a named offence), a time ("in the last 7 years",
 *  "since"), what is unspent, or exclusions ("other than minor traffic violations"). The person's No to any conviction
 *  answers it No; their Yes says nothing of it. */
const NARROWER_CONVICTION = /\bfelon\w*|\bmisdemeano\w*|\bunspent\b|\bspent\b|\b(?:in|within|during|over)\s+(?:the\s+)?(?:last|past|previous|preceding)\b|\b(?:last|past|previous)\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty)\s+(?:years?|months?)\b|\bsince\b|\bas\s+an?\s+(?:adult|juvenile)\b|\bexclud\w*|\bexcept\w*|\bother\s+than\b|\bnot\s+including\b|\bapart\s+from\b|\bexpunge\w*|\bsealed\b|\bpardon\w*|\bdui\b|\bdwi\b|\bdriving\b|\btraffic\b|\bdrugs?\b|\bviolen\w*|\bfraud\w*|\btheft\b|\bdishonest\w*|\bfinancial\b|\bassault\w*|\bweapons?\b|\bfirearms?\b|\bchild\w*|\bminors?\b|\bvulnerable\b|\bmoral\s+turpitude\b|\bbank\w*|\bembezzl\w*|\bmoney\s+laundering\b|\bbribery\b|\bcorruption\b|\bhealth\s?care\b/;

/**
 * The criminal-history answer (docs/SPEC-AMENDMENTS.md §6; the lead's decision on the Phase E review, M4): the person's
 * own answer is to "Have you ever been convicted of a crime?", matched by its polarity alone. A question with that
 * generic wording takes it; a narrower conviction question (NARROWER_CONVICTION) takes only a No, since no conviction
 * at all is none of a subset; an arrest, a charge or a registration (NOT_CONVICTION), or a question that asks about no
 * conviction at all, never takes it. What it does not settle is blank and flagged, criminal-not-covered.
 */
function criminalValue(spec: FieldSpec, profile: Profile): ValueResult {
  // A declined answer is theirs to give here: no decline rule fits it. 2026-12-13: theirs, never TailorIT's AI's guess
  // (the owner's 2026-12-12 rule: a held answer is never guessed over), for every criminal-history question, as
  // declineOf leaves a decline on a field: decline-option-missing, which no AI scope opens. It was legal-not-in-profile,
  // which the `all` scope answers (OPEN_GAPS), so a "Prefer not to say" was guessed over.
  const record = profile.screening.criminalRecord;
  if (record === undefined) return none('legal-not-in-profile');
  if (record.kind === 'decline') return none('decline-option-missing', true, true);
  const label = normalize(spec.label, 'label');
  const question = [label.key, ...label.qualifiers.map((qualifier) => qualifier.tokens.join(' ')),
    normalize(spec.description, 'label').key].join(' ');
  if (NOT_CONVICTION.test(question) || !CONVICTION.test(question)) return none('criminal-not-covered');
  if (NARROWER_CONVICTION.test(question) && record.value) return none('criminal-not-covered');
  return yesNo(record.value, fromProfile('screening.criminalRecord'));
}

// ── s2 core-gh: the snapshot round's legal answers, each the person's own from the sensitive part ────────────────

/** The question's words as the rules read them: the label with its parentheticals, and its help text. */
function questionText(spec: FieldSpec): string {
  const label = normalize(spec.label, 'label');
  return [label.key, ...label.qualifiers.map((qualifier) => qualifier.tokens.join(' ')),
    normalize(spec.description, 'label').key].join(' ');
}

/** The kinds a yes or no is typed in (asTyped). 2026-12-12 (review C3, E1): a paragraph box too, which a legal
 *  question the rules hand over on it may take (handOffValue). */
const TYPED_KINDS: ReadonlySet<FieldKind> = new Set<FieldKind>(['text', 'textarea']);

/** 2026-12-12 (review, round 2): what may lead a question without being a sentence of its own, set aside before the
 *  question is read: a required marker ("*"), a list number ("1.", "1)", "(1)", "Q1", "Question 4:") and a heading of a
 *  few words ("Work Authorization:"). A heading that states anything (a verb, a negation, a condition: "Sponsorship is
 *  not available:") is a sentence, never set aside. 2026-12-12 (review, round 4): a heading starts at its first word, so
 *  the spaces before it are read once, however many. */
const REQUIRED_MARK = /^\s*\*+\s*/;
const LIST_NUMBER = /^\s*(?:(?:q|question)\s*\d{1,3}\s*[.):-]?|\d{1,3}\s*[.)]|\(\d{1,3}\))\s+(?=\S)/i;
const HEADING = /^\s*([^\s.!?;:][^.!?;:]{0,59}?)\s*:\s+(?=\S)/;
const HEADING_STATES = /\b(?:is|are|am|was|were|be|been|being|not|no|never|must|will|would|shall|should|can|cannot|may|might|do|does|did|have|has|had|need|needs|require|requires|if|unless|without|only)\b/i;
const HEADING_WORDS = 5;

/** 2026-12-12 (review, round 2): a question with no verb that starts with what the rules read in it ("Authorized to
 *  work in the US without sponsorship?", "Under 18?", "Work permit required?"): yes or no where the label asks it (a
 *  question mark). */
const VERBLESS_QUESTION = /^(?:(?:legally|currently)\s+)?(?:authori[sz]ed|eligible|able|permitted|entitled)\s+to\s+(?:legally\s+)?work\b|^(?:under|over|at\s+least|older\s+than|younger\s+than|below)\s+(?:the\s+age\s+of\s+)?(?:\d{1,2}|eighteen|twenty\s+one)\b|^(?:\d{1,2}|eighteen|twenty\s+one)\s+(?:years\s+)?(?:of\s+age\s+)?(?:old\s+)?(?:or|and)\s+(?:older|over|above)\b|^(?:hold|have|need|require|possess)\w*\s+(?:an?\s+)?(?:valid\s+|current\s+)?(?:work|working|residence|residency)\s+permits?\b|^(?:work|working|residence|residency)\s+permits?\s+(?:required|needed|held)\b/;

/** 2026-12-12 (review, round 2): a label without what leads its question (a required marker, a list number, a heading
 *  that states nothing), as written. */
function withoutLead(label: string): string {
  let rest = label.replace(REQUIRED_MARK, '').replace(LIST_NUMBER, '');
  const heading = HEADING.exec(rest);
  if (heading !== null && !HEADING_STATES.test(heading[1]!)
    && heading[1]!.trim().split(/\s+/).length <= HEADING_WORDS) rest = rest.slice(heading[0].length);
  return rest.replace(LIST_NUMBER, '').replace(REQUIRED_MARK, '');
}

/** 2026-12-12 (review, round 2): a label's text without what leads its question (withoutLead), as the rules read it. */
const questionKey = (label: string) => normalize(withoutLead(label), 'label').key;

/** 2026-12-12 (review, round 2): whether a label asks yes or no (labelRules YES_NO_QUESTION) once what leads it is set
 *  aside (withoutLead: "1. Are you …", "Work Authorization: Are you …"), or asks it with no verb (VERBLESS_QUESTION).
 *  2026-12-12 (review, round 3): never a verbless one that joins another requirement by "and" (joinsAnother: "Over 18 and
 *  authorized to work in the US without sponsorship?"). */
function asksYesNo(label: string): boolean {
  const key = questionKey(label);
  return YES_NO_QUESTION.test(key) || (label.includes('?') && VERBLESS_QUESTION.test(key) && !joinsAnother(key));
}

/** 2026-12-12 (review, round 2): a question that asks for more than its yes or no ("…? Please explain.", "(please
 *  provide details)"). */
const ASKS_DETAILS = /\b(?:explain\w*|describe|elaborate|specify|details?)\b|\b(?:please|kindly)\s+(?:provide|list|give|share|tell)\b/;

/** A yes/no legal answer as the field takes it: in a text box (decision 11) the words "Yes" or "No", only for a question
 *  asked as yes or no (labelRules YES_NO_QUESTION), the origin's transform legal.yes-no-text where it had none.
 *  2026-12-12 (review, round 2): what leads the question set aside (asksYesNo); flagged where the question asks for
 *  more than its yes or no (ASKS_DETAILS: "Will you … require sponsorship …? Please explain."), so the person adds what
 *  it asks. 2026-12-12 (review, round 3): and where its help text asks it ("If yes, please explain."). */
function asTyped(result: ValueResult, spec: FieldSpec): ValueResult {
  if (!TYPED_KINDS.has(spec.kind) || !result.ok) return result;
  const { candidate } = result;
  const answer = candidate.choice?.intended;
  if (answer?.kind !== 'boolean' || !asksYesNo(spec.label)) return result;
  const origin = candidate.origin.provenance === 'profile' && candidate.origin.transform === undefined
    ? { ...candidate.origin, transform: 'legal.yes-no-text' as const } : candidate.origin;
  const details = candidate.flag === undefined
    && (ASKS_DETAILS.test(labelWords(spec.label)) || ASKS_DETAILS.test(labelWords(spec.description)));
  return value({ ...candidate, origin, text: answer.value ? 'Yes' : 'No',
    ...(details ? { flag: 'filled-low-confidence' as const } : {}) });
}

/** The countries of citizenship ("Country of Origin": decision 11, the first; s2-sandtech-salary-open
 *  question_9737048101): typed by name, chosen as a country, or all of them for a list that takes several. */
function citizenshipValue(spec: FieldSpec, profile: Profile, vocab: Vocab): ValueResult {
  const answer = profile.screening.citizenships;
  if (answer === undefined) return none('legal-not-in-profile');
  if (answer.kind === 'decline') {
    return value({ origin: byRule('legal.decline', 'screening.citizenships'), confidence: VALUE_EXPLICIT,
      choice: { intended: intendedDecline('country'), domain: 'country' } });
  }
  const countries = answer.value.filter((code) => code.trim() !== '');
  if (countries.length === 0) return none('legal-not-in-profile');
  const choices = countries.map((code): Choice => ({ intended: intendedCountry(code, code, vocab), domain: 'country' }));
  const several = spec.kind === 'checkbox-group' || spec.kind === 'multiselect';
  return value({ origin: fromProfile('screening.citizenships'), confidence: VALUE_EXPLICIT,
    text: vocab.countries.byAlpha2(countries[0]!)?.name ?? countries[0]!, choice: choices[0]!,
    ...(several ? { set: choices } : {}) });
}

/** A clearance's levels, from the least. */
const CLEARANCE_RANK: Readonly<Record<string, number>> = { none: 0, 'public-trust': 1, confidential: 2, secret: 3,
  'top-secret': 4, 'ts-sci': 5 };
const CLEARANCE_TEXT: Readonly<Record<string, string>> = { none: 'None', 'public-trust': 'Public Trust',
  confidential: 'Confidential', secret: 'Secret', 'top-secret': 'Top Secret', 'ts-sci': 'TS/SCI' };

/** The level a clearance question asks about (any clearance when it names none). */
function clearanceAsked(question: string): number {
  if (/\bts\s*sci\b|\bsci\b/.test(question)) return CLEARANCE_RANK['ts-sci']!;
  if (/\btop\s+secret\b/.test(question)) return CLEARANCE_RANK['top-secret']!;
  if (/\bsecret\b/.test(question)) return CLEARANCE_RANK.secret!;
  if (/\bconfidential\b/.test(question)) return CLEARANCE_RANK.confidential!;
  return CLEARANCE_RANK['public-trust']!;
}

/** s2 core-gh review (C2): a clearance not held now (one to obtain, undergo or be sponsored for, one held once): the
 *  profile's level says nothing of it. */
const CLEARANCE_NOT_HELD = /\b(?:able|eligible|willing|qualif\w*|ready|prepared)\b(?:\s+\w+){0,3}?\s+(?:to\s+)?(?:obtain|get|acquire|undergo|receive|apply|be\s+granted|be\s+sponsored|pass)\b|\bobtain\w*\b|\bundergo\w*\b|\bsponsor\w*|\b(?:ever|previously|formerly|once)\s+(?:\w+\s+)?(?:held|had|been\s+granted|possessed)\b|\bin\s+the\s+past\b|\bexpired\b|\binactive\b/;
/** A clearance held now: hold, have, possess or maintain one, an active or a current one. */
const CLEARANCE_HELD = /\b(?:hold|holds|have|has|possess|possesses|maintain|maintains)\b|\bactive\b|\bcurrent(?:ly)?\b/;

/**
 * A clearance (s2-virtru-clearance-open question_9225664005 "Do you hold an Active TS/SCI?"): yes when the person's
 * level is the one asked or higher and, where the question asks for an active one, it is active; a text box asked for
 * the level gets its name. Only a clearance held now is answered (the s2 review, C2): one to obtain, undergo or be
 * sponsored for, or one held once, a polygraph, or an active one the profile does not say has no profile answer (the AI
 * answers it as any legal question, as settings.modes.ai allows).
 */
function clearanceValue(spec: FieldSpec, profile: Profile, vocab: Vocab): ValueResult {
  const answer = profile.screening.clearance;
  if (answer === undefined) return none('legal-not-in-profile');
  if (answer.kind === 'decline') return legalAnswer({ kind: 'decline' }, 'screening.clearance');
  const question = questionText(spec);
  if (/\bpolygraph\b/.test(question) || CLEARANCE_NOT_HELD.test(question)) return none('legal-not-in-profile');
  const { level, active } = answer.value;
  // jr6 RULES (ADP-9): which clearance the person holds, asked as a list of them.
  if (asksClearanceType(spec, question)) return clearanceTypeValue(spec, level, vocab);
  const asksLevel = spec.kind === 'text' && !YES_NO_QUESTION.test(normalize(spec.label, 'label').key);
  if (asksLevel) {
    return value({ origin: fromProfile('screening.clearance'), confidence: VALUE_EXPLICIT,
      text: CLEARANCE_TEXT[level] ?? level });
  }
  if (!CLEARANCE_HELD.test(question)) return none('legal-not-in-profile');
  const held = (CLEARANCE_RANK[level] ?? 0) >= clearanceAsked(question) && level !== 'none';
  if (held && /\bactive\b|\bcurrent(?:ly)?\b/.test(question) && active !== true) {
    return active === false ? asTyped(yesNo(false, fromProfile('screening.clearance')), spec)
      : none('legal-not-in-profile');
  }
  return asTyped(yesNo(held, fromProfile('screening.clearance')), spec);
}

/** jr6 RULES (ADP-9): a clearance asked by its type or level ("Do you have a security clearance? If yes, please indicate
 *  which type"). */
const CLEARANCE_TYPE_ASKED = /\b(?:which|what)\s+(?:type|level|kind)\b|\btype\s+of\s+(?:security\s+)?clearance\b|\bclearance\s+(?:type|level)\b/;
/** jr6 RULES (ADP-9): the option that says the person holds none ("None", "No Clearance", "N/A", "I do not have a
 *  clearance"). */
const NO_CLEARANCE_OPTION = /^(?:none|no\s+(?:active\s+|current\s+|security\s+)?clearance|not\s+applicable|n\s?a|i\s+do\s+not\s+(?:have|hold)\b(?:\s+\w+){0,4}\s+clearance)\b/;
/** The spellings a list may write a clearance level with, the first its name. */
const CLEARANCE_SPELLINGS: Readonly<Record<string, readonly [string, ...string[]]>> = {
  none: ['None', 'No Clearance', 'Not Applicable', 'N/A', 'No Security Clearance'],
  'public-trust': ['Public Trust'], confidential: ['Confidential'], secret: ['Secret'], 'top-secret': ['Top Secret'],
  'ts-sci': ['TS/SCI', 'Top Secret/SCI', 'Top Secret SCI'],
};

/** jr6 RULES (ADP-9): whether a clearance question asks which one the person holds: a list that takes several, or a
 *  list whose question asks for a type or a level, or whose options are levels rather than a yes and a no. */
function asksClearanceType(spec: FieldSpec, question: string): boolean {
  if (spec.kind === 'multiselect' || spec.kind === 'checkbox-group') return true;
  if (spec.kind === 'checkbox' || spec.kind === 'text') return false;
  if (spec.options !== 'lazy' && asksYesOrNo(spec)) return false;
  return CLEARANCE_TYPE_ASKED.test(question);
}

/**
 * jr6 RULES (ADP-9, ADP's "Do you have a security clearance? If yes, please indicate which type (Hold CTRL to select
 * multiple)", fixtures/adp/questions): which clearance the person holds, chosen by its name: for a level of none the
 * option that says so (NO_CLEARANCE_OPTION), for a level held the option naming it. On a list read, exactly one option
 * must say it (else no-match or ambiguous-options); on a list not read yet, its spellings, which the matcher finds once
 * it loads. "Meets the requirement" and "eligible to obtain" are never read from citizenship (CLEARANCE_NOT_HELD).
 */
function clearanceTypeValue(spec: FieldSpec, level: string, vocab: Vocab): ValueResult {
  const spellings = CLEARANCE_SPELLINGS[level] ?? [level];
  let choice: Choice = { intended: intendedUnknown('generic', spellings[0], spellings.slice(1), vocab), domain: 'generic' };
  if (spec.options !== 'lazy') {
    const options = prepareOptions(spec.options, 'generic', vocab).list
      .filter((option) => !option.unusable && !option.disabled && !option.injected && option.clean.trim() !== '');
    const named = level === 'none'
      ? options.filter((option) => NO_CLEARANCE_OPTION.test(normalize(option.clean, 'label').key))
      : options.filter((option) => spellings.some((spelling) => normalize(spelling, 'label').key
        === normalize(option.clean, 'label').key));
    if (named.length === 0) return none('no-match');
    if (named.length > 1) return none('ambiguous-options');
    choice = { intended: intendedText(named[0]!.clean), domain: 'generic' };
  }
  const several = spec.kind === 'multiselect' || spec.kind === 'checkbox-group';
  return value({ origin: fromProfile('screening.clearance'), confidence: VALUE_EXPLICIT, choice,
    ...(several ? { set: [choice] } : {}) });
}

/** Numbers a "within the last N years" may be written in. */
const YEAR_WORDS: Readonly<Record<string, number>> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20 };
const YEAR_COUNT = String.raw`(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty)`;
/** "within the last five years", "within 5 years", "in the past 10 years" (the s2 review, C3). */
const WITHIN_YEARS = new RegExp(String.raw`\bwithin\s+(?:the\s+)?(?:(?:last|past|previous|preceding)\s+)?${YEAR_COUNT}\s+years?\b|\b(?:in|during|over)\s+the\s+(?:last|past|previous|preceding)\s+${YEAR_COUNT}\s+years?\b`);
/** A time limit of any wording ("since 2019", "in the last decade"): one WITHIN_YEARS cannot read has no answer. */
const TIME_LIMIT = /\bwithin\b|\b(?:last|past|previous|preceding)\s+(?:\w+\s+){0,2}?(?:years?|decade|months?)\b|\bsince\b/;
/** Service now: "currently", "now", "presently", "active", "a current federal employee". */
const SERVING_NOW = /\b(?:currently|presently|now)\b|\bat\s+present\b|\bactive\s+(?:duty|members?|service|serving|reserves?)\b|\bcurrent\s+(?:\w+\s+){0,2}?(?:employee|member|official|service)\b/;
/** A question about service before now too ("have you … served", "ever", "previously"). */
const SERVED_BEFORE = /\bhave\s+you\b|\bever\b|\bpreviously\b|\bformer(?:ly)?\b|\bin\s+the\s+past\b|\bwere\s+you\b/;

/**
 * U.S. military or government service (s2-onestream-related-open question_8152429009 "Are you currently or have you
 * within the last five years served in the U.S. armed forces or been employed by any U.S. federal, state, and local
 * government?"): yes when the person served in a branch the question names, and for a time limit ("within the last N
 * years", "within N years") ended it then or later; for service now only ("Are you currently…", "a current federal
 * employee"), still serves (no end year). No when every branch it names is a no, or ended outside that time. A time
 * limit it cannot read has no answer (the s2 review, C3). An empty end year means still serving.
 */
function governmentServiceValue(spec: FieldSpec, profile: Profile, now: Ymd | undefined): ValueResult {
  const answer = profile.screening.governmentService;
  if (answer === undefined) return none('legal-not-in-profile');
  // 2026-12-12: kin's service is none of the person's (labelRules KIN_NAMED: "Do you have any relatives employed by the
  // federal government?", named so by TailorIT's AI), read in the question's own words.
  const own = spec.label.includes('?') ? spec.label : `${spec.label} ${spec.description}`;
  if (KIN_NAMED.test(normalize(own, 'label').key)) return none('legal-not-in-profile');
  if (answer.kind === 'decline') return legalAnswer({ kind: 'decline' }, 'screening.governmentService');
  const question = questionText(spec);
  const military = /\b(?:armed\s+forces|military|army|navy|air\s+force|marines?|marine\s+corps|coast\s+guard|national\s+guard|space\s+force)\b/
    .test(question);
  const government = /\bgovernment\b|\bfederal\b|\bpublic\s+sector\b/.test(question);
  if (!military && !government) return none('legal-not-in-profile');
  const within = WITHIN_YEARS.exec(question);
  const count = within?.[1] ?? within?.[2];
  const years = count === undefined ? null : YEAR_WORDS[count] ?? Number(count);
  if (years === null && TIME_LIMIT.test(question)) return none('legal-not-in-profile');
  if (years !== null && now === undefined) return none('legal-not-in-profile');
  const nowOnly = years === null && SERVING_NOW.test(question) && !SERVED_BEFORE.test(question);
  const service = answer.value;
  /** Whether one branch answers yes: never served, no; still serving (no end year), yes; else within the limit. */
  const served = (did: boolean, ended: number | undefined): boolean => {
    if (!did) return false;
    if (ended === undefined) return true;
    if (nowOnly) return false;
    return years === null || ended >= now!.y - years;
  };
  const yes = (military && served(service.military, service.militaryEndYear))
    || (government && served(service.government, service.governmentEndYear));
  return asTyped(yesNo(yes, fromProfile('screening.governmentService')), spec);
}

/** 2026-12-12 (review, round 7): the company itself in words that name no company (relativesValue): "the company",
 *  "the Company", "the organization", "the firm", "the employer", or staff of no one else ("any current employee",
 *  "current employees", "a company employee"). Never another employer by its kind ("the government", "any current
 *  employee of the State"), nor what is the company's but not it ("the company's competitors"). Normalized words. */
const THE_COMPANY = /\bthe\s+(?:company|organi[sz]ation|firm|employer)\b|\b(?:an?|any|our|current)\s+(?:current\s+)?(?:company\s+)?(?:employees?|staff|personnel|workers?|team\s+members?)\b(?!\s+(?:of|at|with|for)\b)/;
/** 2026-12-12: kin employed or working by, at, for, with, in or of an employer that is not the company itself, by its
 *  kind, the first named after the verb: a competitor, an affiliate, a subsidiary, a sister or parent company, a
 *  government or a public body, or the military ("Do you have any relatives employed by a competitor of the Company?",
 *  "… by Acme's competitors?", "… by any of our affiliates?", "… who work for any government agency?", "… by a federal,
 *  state or local government?"); never the company "or" one of those ("… by the Company or its competitors?"), and
 *  never a company's group with its example list (values.ts companiesNamed). Normalized words. */
const KIN_AWAY = /\b(?:employed|working|works?|employees?|serv(?:e|es|ing))\s+(?:by|at|for|with|in|of)\s+(?:(?!(?:or|and|nor)\b)\w+\s+){0,4}?(?:competitors?|competing\s+(?:compan(?:y|ies)|firms?|businesses|organi[sz]ations?)|affiliat\w*|subsidiar(?:y|ies)|(?:sister|parent)\s+compan(?:y|ies)|(?:(?:federal|state|local|municipal|county|city|tribal|foreign|u\s+s|us)\s+(?:(?:or|and)\s+)?)*(?:governments?|governmental|government\s+(?:agenc(?:y|ies)|entit(?:y|ies)|bod(?:y|ies)|offices?|departments?))|public\s+(?:agenc(?:y|ies)|bod(?:y|ies)|offices?|sector|entit(?:y|ies))|(?:federal|state|local|municipal|county|city)\s+agenc(?:y|ies)|military|armed\s+forces)\b/;
/** 2026-12-12: the employer by a word for any employer, which names no company ("the Organization", "the Firm", "the
 *  Employer"), as companyKey reads it. */
const THE_EMPLOYER = /^(?:organi[sz]ation|firm|employer|business|enterprise|institution)$/;
/** 2026-12-12: the applicant asked beside their kin ("Have you or a member of your immediate family been employed by
 *  Acme?", "Have you or any of your relatives ever worked for Acme?"), whose own employment the relatives answer never
 *  settles. Normalized words. */
const YOU_TOO = /\b(?:you|yourself)\s+(?:or|and(?:\s+or)?|nor)\s+(?:\w+\s+){0,5}?(?:relatives?|family|spouses?|partners?|household|in\s+laws?|siblings?|parents?|children|cousins?)\b/;

/** 2026-12-16 (the owner: "Have you ever been terminated from or asked to leave any previous position? (or Have you
 *  ever been fired or asked to resign to avoid being fired from a job?)"): the person's answer, about any job. No
 *  answers every such question; Yes only one that names no one employer: one about this company ("from Acme", "with
 *  us", "this company": namesPostingCompany, the posting's company) is the person's, who answers it. */
function terminatedValue(spec: FieldSpec, profile: Profile, postingCompany: string | undefined): ValueResult {
  const answer = profile.screening.terminated;
  const result = asTyped(legalAnswer(answer, 'screening.terminated'), spec);
  if (answer?.kind !== 'value' || !answer.value) return result;
  const company = postingCompany === undefined ? '' : companyKey(postingCompany);
  return namesPostingCompany(`${spec.label} ${spec.description}`, company) ? none('low-confidence', true, true) : result;
}

/** 2026-12-16 (the owner: "Do you have any potential conflicts of interest or outside activities that could affect—or
 *  appear to affect— your work at (company)?"): the person's answer, about any kind of conflict. No answers every such
 *  question; Yes only one about any kind: one about one kind of conflict (labelRules CONFLICT_OF_ONE_KIND: outside
 *  employment, a board seat, a financial interest, a relationship with a vendor) is the person's, who answers it. */
function conflictValue(spec: FieldSpec, profile: Profile): ValueResult {
  const answer = profile.screening.conflictOfInterest;
  const result = asTyped(legalAnswer(answer, 'screening.conflictOfInterest'), spec);
  const words = normalize(`${spec.label} ${spec.description}`, 'label').key;
  // 2026-12-16 (docs/SPEC-AMENDMENTS.md §65, Xplor's "Do you have any personal relationships, such as friendships,
  // family connections, … with … individuals within Xplor …?"): one that asks of family too takes the No only where the
  // person's relatives answer says none works anywhere (screening.relativesAt: an empty list); else it is theirs.
  if (answer?.kind === 'value' && !answer.value && KIN_WORDS.test(words)) {
    const kin = profile.screening.relativesAt;
    if (kin?.kind !== 'value' || kin.value.length > 0) return none('low-confidence', true, true);
  }
  if (answer?.kind !== 'value' || !answer.value) return result;
  return CONFLICT_OF_ONE_KIND.test(words) ? none('low-confidence', true, true) : result;
}
/** Family or kin, in normalized words: never "the Xplor family of companies", "our parent company" or "related to your
 *  responsibilities". */
const KIN_WORDS = /\b(?:family(?!\s+of\s+(?:companies|brands|businesses|products))|familial|relatives?|spouses?|siblings?|parents?(?!\s+(?:company|companies|organi[sz]ations?|corporations?|entit(?:y|ies)))|children|in\s+laws?|household|related\s+(?:by\s+(?:blood|marriage)|to\s+(?:any(?:one|body)?|someone|somebody|an?\s+(?:current\s+)?(?:employee|person|individual|member|officer|director))))\b/;

// ── 2026-12-16 (docs/SPEC-AMENDMENTS.md §63): the owner's screenshots of the evening ───────────────────────────────────

/** An option that says the person never had the status asked ("I have never worked for Akamai Technologies"). */
const STATUS_NEVER = /\bnever\b|\bhave\s+not\s+(?:ever\s+)?(?:been|worked)\b|\bnot\s+(?:a\s+)?(?:current\s+or\s+(?:former|previous)|former|previous)\b/;
/** An option of the status now, and one of the status before. */
const STATUS_NOW = /\b(?:currently|current|presently|now)\b/;
const STATUS_BEFORE = /\b(?:previously|formerly|former|past|in\s+the\s+past|before|prior)\b/;
/** An option of a contingent worker's status (a contractor, a temporary, seasonal or agency worker, a consultant). */
const STATUS_CONTINGENT = /\b(?:contingent|temporary|temp|contract(?:or|ors)?|consultants?|seasonal|agency|freelance\w*|vendors?)\b/;
const STATUS_EMPLOYEE = /\bemployees?\b|\bemployed\b/;

/**
 * 2026-12-16 (§63, the owner, of "Are you currently or have you ever been an employee, temporary worker, or contingent
 * worker at Akamai Technologies?": "you should answer them without AI ... AI will be used for only matching"): a list
 * whose options each state a status at the company the question asks about: never there ("I have never worked for
 * …"), there now or before, as an employee or as a contingent or temporary worker. The person's roles at that company
 * are the worked-before answer's (values.ts rolesAtAskedCompany): none, never; a current role, now, else before. An
 * employee's for a role of full-time, part-time or internship work, a contingent worker's for contract,
 * contract-to-hire, temporary or seasonal work (each role's employment type); where the options tell no kinds apart,
 * the time alone. A role whose type is not given among options that tell the kinds apart, roles of both kinds, or no
 * one option that fits leaves it to the person. Null where the options are no such list, or the question asks about
 * no company: read as before (values.ts previouslyEmployedValue).
 */
export function employmentStatusValue(spec: FieldSpec, profile: Profile, postingCompany: string | undefined,
  vocab: Vocab): ValueResult | null {
  const options = plainOptions(spec, vocab);
  if (options === null || options.length < 2) return null;
  const read = options.map((option) => {
    const words = normalize(option.clean, 'label').key;
    const never = STATUS_NEVER.test(words);
    return { option, never, now: !never && STATUS_NOW.test(words), before: !never && STATUS_BEFORE.test(words),
      kind: STATUS_CONTINGENT.test(words) ? 'contingent' as const
        : STATUS_EMPLOYEE.test(words) ? 'employee' as const : 'any' as const };
  });
  if (!read.some((item) => item.never) || !read.some((item) => item.now || item.before)) return null;
  const at = rolesAtAskedCompany(profile, postingCompany, `${spec.label} ${spec.description}`);
  if (at === null) return null;
  const origin: ValueOrigin = { provenance: 'rule', ruleId: 'screening.employment-status' };
  const pick = (test: (item: (typeof read)[number]) => boolean): ValueResult => {
    const found = read.filter(test);
    return found.length === 1 ? value({ origin, confidence: VALUE_TRANSFORM,
      choice: { intended: intendedText(found[0]!.option.clean), domain: 'generic' },
      ...(at.another ? { flag: 'filled-low-confidence' as const } : {}) })
      : none('low-confidence', true, true);
  };
  if (at.roles.length === 0) return pick((item) => item.never);
  const current = at.roles.filter((entry) => entry.current);
  const now = current.length > 0;
  const atTime = (item: (typeof read)[number]) => (now ? item.now : item.before);
  const kinds = new Set((now ? current : at.roles).map((entry) => (entry.employmentType === undefined ? 'unknown'
    : CONTINGENT_TYPES.has(entry.employmentType) ? 'contingent' : 'employee')));
  const kind = kinds.size === 1 ? [...kinds][0]! : 'mixed';
  if (kind === 'employee' || kind === 'contingent') {
    return pick((item) => atTime(item) && (item.kind === kind || item.kind === 'any'));
  }
  const apart = read.some((item) => item.kind === 'contingent') && read.some((item) => item.kind === 'employee');
  return apart ? none('low-confidence', true, true) : pick(atTime);
}

/** 2026-12-16 (§63, the owner, of "Have you been reinstated after any period of exclusion, debarment, suspension or
 *  ineligibility?"): from the exclusion answer. Never excluded: the list's not-applicable option where it has one,
 *  else No; excluded, whether they were reinstated is the person's; a decline, the decline; no answer, the person's. */
function reinstatedValue(spec: FieldSpec, profile: Profile, vocab: Vocab): ValueResult {
  const answer = profile.screening.healthcareExclusion;
  if (answer === undefined || answer.kind === 'decline') {
    return asTyped(legalAnswer(answer, 'screening.healthcareExclusion'), spec);
  }
  if (answer.value) return none('low-confidence', true, true);
  const origin = fromProfile('screening.healthcareExclusion', 'legal.exclusion-reinstated');
  const options = plainOptions(spec, vocab);
  const labels = options?.map((option) => option.clean) ?? [];
  const at = notApplicableOption(labels);
  if (at !== null) {
    return value({ origin, confidence: VALUE_TRANSFORM, choice: { intended: intendedText(labels[at]!), domain: 'generic' } });
  }
  return asTyped(yesNo(false, origin, VALUE_TRANSFORM), spec);
}

// ── 2026-12-16: a citizen or resident of a sanctioned place (docs/SPEC-AMENDMENTS.md §61) ─────────────────────────────

/** The places a question about sanctions may name, by their names or their people's, as ISO alpha-2 codes: those of
 *  the United States Treasury's (OFAC's) country programs in 2026. Only these are read as named, so a question's other
 *  places ("relevant United States laws", "the Crimea region of Ukraine") never are. Normalized words. */
const SANCTIONED_NAMES: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bcuban?\b/, 'CU'], [/\biran(?:ian)?\b/, 'IR'],
  [/\bnorth\s+korean?\b|\bdprk\b|\bdemocratic\s+people\s*s?\s+republic\s+of\s+korea\b|\bkorea\s+(?:the\s+)?democratic\s+people\b/,
    'KP'],
  [/\bsyrian?\b/, 'SY'], [/(?<!\bsouth\s)\bsudan(?:ese)?\b/, 'SD'], [/\bsouth\s+sudan(?:ese)?\b/, 'SS'],
  [/\bvenezuelan?\b/, 'VE'], [/\brussian?\b/, 'RU'], [/\bbelarus(?:ian)?\b/, 'BY'], [/\bburm(?:a|ese)\b|\bmyanmar\b/, 'MM'],
  [/\bnicaraguan?\b/, 'NI'], [/\blibyan?\b/, 'LY'], [/\bsomali(?:a|an)?\b/, 'SO'], [/\byemeni?\b/, 'YE'],
  [/\biraqi?\b/, 'IQ'], [/\bleban(?:on|ese)\b/, 'LB'], [/\bafghan(?:istan|i)?\b/, 'AF'],
  [/\bcentral\s+african\s+republic\b/, 'CF'], [/\bdemocratic\s+republic\s+of\s+(?:the\s+)?congo\b|\bdrc\b/, 'CD'],
  [/\bmalian?\b/, 'ML'], [/\bethiopian?\b/, 'ET'], [/\bzimbabwe(?:an)?\b/, 'ZW'],
];

/** What a question about sanctions or an embargo in general means, whatever it names: the places under a
 *  comprehensive United States embargo (Cuba, Iran, North Korea). */
const EMBARGOED: ReadonlySet<string> = new Set(['CU', 'IR', 'KP']);

/** Places with a United States sanctions program of their own that a question about sanctions in general may or may
 *  not mean (Syria, whose embargo was lifted in 2025; Russia, Belarus, Venezuela, Burma, Sudan, …): a citizen or
 *  resident of one answers such a question, never the profile. One the question names is sanctioned. */
const SANCTIONS_UNSURE: ReadonlySet<string> = new Set(['SY', 'RU', 'BY', 'VE', 'MM', 'NI', 'SD', 'SS', 'LY', 'SO', 'YE',
  'IQ', 'LB', 'AF', 'CF', 'CD', 'ML', 'ET', 'ZW']);

/** A question about sanctions or an embargo in general, not only a list of places. Normalized words. */
const SANCTIONS_IN_GENERAL = /\bembargo\w*|\bsanction\w*|\bofac\b|\boffice\s+of\s+foreign\s+assets\s+control\b/;

/** The sanctioned regions of Ukraine (Crimea, Sevastopol, Donetsk, Luhansk), which an address in Ukraine or Russia may
 *  be in: its country never says. Normalized words. */
const SANCTIONED_REGION = /\bcrimea\w*|\bsevastopol\b|\bdonetsk\b|\blu[hg]ansk\b|\b(?:occupied|covered)\s+regions?\b/;

/** What ties a sanctions question to the person: a citizenship, a residence or a nationality. Normalized words. */
const SANCTIONED_TIE = /\bcitizen\w*|\bresiden(?:t|ts|ce|cy)\b|\bnationals?\b|\bnationalit(?:y|ies)\b/;

/** Words that leave a sanctions question the person's: asked in the negative ("I am not a citizen of …", "… a country
 *  not subject to sanctions"), of the past or of a birth ("Have you ever lived in …", "born in"), of someone else (a
 *  family member, a spouse), of travel, or of the Export Administration Regulations' country groups (D:1 holds China).
 *  Normalized words, read in the question sentence (NOT_NEGATING set aside). */
const SANCTIONED_UNSETTLED = /\b(?:not|neither|nor|never|non)\b|\b(?:ever|previously|formerly|born|birth\w*|lived|resided)\b|\b(?:famil\w*|relatives?|spouses?|partners?|parents?|household|dependents?|children)\b|\btravel\w*|\bvisit\w*|\bcountry\s+groups?\b/;

/** A "not" that negates nothing asked ("including but not limited to", "whether or not"). Normalized words. */
const NOT_NEGATING = /\b(?:but\s+)?not\s+limited\s+to\b|\bwhether\s+or\s+not\b|\bor\s+not\b/g;

/**
 * 2026-12-16 (the owner's export-control screenshot, Oracle's "… Are you a citizen or permanent resident of any country
 * or region subject to an embargo/sanctions order from the United States Office of Foreign Assets Control (OFAC)
 * (including Cuba, Iran, North Korea, Sudan, Syria or Crimea)?": "You should answer without AI even if user profile
 * include these country work authorization"): whether the person is a citizen or resident of a sanctioned place, from
 * the profile alone (labelRules asksSanctionedPlace). The places asked about are those the question names
 * (SANCTIONED_NAMES), and for a question about sanctions or an embargo in general the embargoed ones too (EMBARGOED).
 * The person's ties are their citizenships, every country a work-authorization entry states them a citizen or a
 * permanent resident of, and their address's country. Yes where a tie is a place asked about; theirs (never an AI's)
 * where a tie, or an entry that may make them a citizen or permanent resident (no status, "other", declined), is a
 * place a question in general may mean (SANCTIONS_UNSURE), or they may live in a sanctioned region (an address in
 * Ukraine or Russia), or the question asks what the profile never states (SANCTIONED_UNSETTLED); the decline where they
 * declined their citizenships; No where they list citizenships; and, without them, a No flagged for a look where an
 * entry states a citizenship (a second one may be missing). Else theirs, never an AI's (the category is not
 * AI-opened).
 */
function sanctionedCountryValue(spec: FieldSpec, profile: Profile): ValueResult {
  const words = `${labelWords(spec.label)} ${spec.description === '' ? '' : labelWords(spec.description)}`;
  const ownSentence = labelWords(questionSentence(spec.label));
  const sentence = SANCTIONED_TIE.test(ownSentence) || spec.description === '' ? ownSentence
    : labelWords(questionSentence(spec.description));
  if (SANCTIONED_UNSETTLED.test(sentence.replace(NOT_NEGATING, ' '))) return none('low-confidence', true, true);
  const general = SANCTIONS_IN_GENERAL.test(words);
  const asked = new Set<string>([...SANCTIONED_NAMES.filter(([re]) => re.test(words)).map(([, code]) => code),
    ...(general ? EMBARGOED : [])]);
  const unsure = (country: string) => general && !asked.has(country) && SANCTIONS_UNSURE.has(country);
  const citizenships = profile.screening.citizenships;
  const listed = citizenships?.kind === 'value' ? citizenships.value.filter((code) => code.trim() !== '') : [];
  const ties: Array<{ country: string; at: string }> = listed.map((country) => ({ country,
    at: 'screening.citizenships' }));
  const maybe: string[] = [];
  profile.workAuthorization.forEach((entry, index) => {
    const status = entry.status?.kind === 'value' ? entry.status.value : undefined;
    if (status === 'citizen' || status === 'permanent-resident') {
      ties.push({ country: entry.country, at: `workAuthorization[${index}].status` });
    } else if (status !== 'work-visa' && status !== 'student-visa'
      && !(entry.authorized?.kind === 'value' && !entry.authorized.value)) {
      maybe.push(entry.country);
    }
  });
  const home = profile.address?.country;
  if (home !== undefined && home !== '') ties.push({ country: home, at: 'address.country' });
  const answer = (yes: boolean, at: string, extra: Partial<Candidate> = {}) => asTyped(yesNo(yes,
    fromProfile(at, 'legal.sanctioned-country'), VALUE_TRANSFORM, extra), spec);
  const hit = ties.find((tie) => asked.has(tie.country));
  if (hit !== undefined) return answer(true, hit.at);
  const region = general || SANCTIONED_REGION.test(words);
  const nearRegion = (country: string | undefined) => country === 'UA' || country === 'RU';
  if (ties.some((tie) => unsure(tie.country)) || maybe.some((country) => asked.has(country) || unsure(country))
    || (region && (home === undefined || home === '' ? ties.some((tie) => nearRegion(tie.country)) : nearRegion(home)))) {
    return none('low-confidence', true, true);
  }
  if (citizenships?.kind === 'decline') return asTyped(legalAnswer({ kind: 'decline' }, 'screening.citizenships'), spec);
  if (listed.length > 0) return answer(false, 'screening.citizenships');
  const citizen = profile.workAuthorization.findIndex((entry) => entry.status?.kind === 'value'
    && entry.status.value === 'citizen');
  return citizen < 0 ? none('legal-not-in-profile')
    : answer(false, `workAuthorization[${citizen}].status`, { flag: 'filled-low-confidence' });
}

/**
 * A relative at the company (s2-onestream-related-open question_8152427009 "Are you related to anyone currently
 * employed at OneStream?"): yes when the person named the posting's company (values.ts companyKey) among those where a
 * relative works, no otherwise (none named: no everywhere). Only for a question that names the posting's company or
 * points at it ("here", "this company"); without the posting's company there is no answer. No relative's name is held.
 * 2026-12-12 (review, round 6): a question that asks besides of someone the relatives answer never settles, in its own
 * words (labelRules RELATIVES_NOT, owner Q14: a close friend, a customer, a client, a vendor, a supplier, a
 * subcontractor: "Do you have any relatives or close friends who are currently employed by Acme?") takes only the Yes
 * a relative at a company those words name entails; any other answer the person holds is theirs (low-confidence),
 * never TailorIT's AI's. Its own words are its label where that asks a question, else its help text too (a heading over
 * the question: "Relatives" over "Do you have any relatives or close friends employed by Acme?"). 2026-12-12 (review,
 * round 7): those words ask about the posting's company too where they put the kin at the company itself
 * (labelRules KIN_AT_COMPANY) in words that name none (THE_COMPANY: "Do you have relatives or close friends working
 * for the company?", "… of any current employee?") and no company is named ("the Company" names none).
 */
function relativesValue(spec: FieldSpec, profile: Profile, postingCompany: string | undefined): ValueResult {
  const answer = profile.screening.relativesAt;
  if (answer === undefined) return none('legal-not-in-profile');
  if (answer.kind === 'decline') return legalAnswer({ kind: 'decline' }, 'screening.relativesAt');
  const own = spec.label.includes('?') ? spec.label : `${spec.label} ${spec.description}`;
  const ownKey = normalize(own, 'label').key;
  // 2026-12-12: the applicant asked besides (YOU_TOO) is someone else the relatives answer never settles too.
  const others = RELATIVES_NOT.test(ownKey) || YOU_TOO.test(ownKey);
  const question = others ? own : `${spec.label} ${spec.description}`;
  const company = postingCompany === undefined ? '' : companyKey(postingCompany);
  const posting = company !== '' && namesPostingCompany(question, company);
  // 2026-12-09 (D12, Infor's Pinpoint "Do you have relatives who are currently employed by Infor or a Koch affiliated
  // company (ex. Georgia-Pacific, …)?"): the companies the question names itself count too, with or without the
  // posting's (values.ts companiesNamed: the one employer it names, or a company's group and its example list). Yes
  // for a relative at any of them (or in its group), else No; a No over a group's examples is flagged for a look,
  // unless no relative works anywhere.
  // 2026-12-12: "the Company", "the Organization", "the Firm" or "the Employer" names no company (companyKey '', or
  // THE_EMPLOYER), so a question that names no other asks about the posting's ("Do you have any relatives employed by
  // the Company?").
  const found = companiesNamed(question);
  const named = { ...found,
    names: found.names.filter((name) => companyKey(name) !== '' && !THE_EMPLOYER.test(companyKey(name))) };
  // 2026-12-11 (the owner: "Do you have any relatives employed by the Company or its affiliates? -> auto-No"): no
  // relative working anywhere answers No whatever company the question names, or none ("the Company"); a question
  // naming no company of its own asks about the posting's, when it is known. 2026-12-12 (review, round 6): never one
  // that asks of others besides (`others`): its own words name the company, or it is theirs.
  if (answer.value.length === 0) {
    return others ? none('low-confidence', true, true) : asTyped(yesNo(false, fromProfile('screening.relativesAt')), spec);
  }
  // 2026-12-12: kin at an employer that is not the company itself, by its kind (KIN_AWAY), are none the person's list
  // settles, unless the question asks of the company itself besides ("… who work for competitors or for Acme?",
  // labelRules KIN_AT_COMPANY): then only the Yes a relative there entails.
  const away = !named.group && KIN_AWAY.test(ownKey);
  const atCompany = KIN_AT_COMPANY.test(ownKey);
  if (away && !(atCompany && (posting || THE_COMPANY.test(ownKey)))) return none('low-confidence', true, true);
  const besides = others || away;
  // 2026-12-12 (review, round 7): one that asks of others besides asks about the posting's too where its own words put
  // the kin at the company itself in words that name none, and it names no company ("the Company": companyKey '').
  const itself = besides && named.names.length === 0 && atCompany && THE_COMPANY.test(ownKey);
  const asksPosting = posting || (company !== '' && (besides ? itself : named.names.length === 0));
  // 2026-12-16 (docs/SPEC-AMENDMENTS.md §65, Milliman's "Are you related to any current Milliman employee …?", which
  // companiesNamed does not read): an employer of the person's list the question names itself (namesListedCompany) is
  // one it asks about, whatever the posting's company is called (a brand's, a staffing agency's) or if it is unknown:
  // Yes.
  const listedNamed = answer.value.some((name) => namesListedCompany(question, name));
  // 2026-12-12: the person named relatives, and which company the question asks about is unknown: theirs to say, never
  // TailorIT's AI's guess past the list they gave (low-confidence is no gap it answers).
  if (!asksPosting && named.names.length === 0 && !listedNamed) return none('low-confidence', true, true);
  const related = listedNamed || answer.value.some((name) => (asksPosting && companyKey(name) === company)
    || named.names.some((other) => (named.group ? sameCompany(name, other) : companyKey(name) === companyKey(other))));
  if (besides && !related) return none('low-confidence', true, true);
  // A No read for a company the question names only as "the Company" (its affiliates too, maybe) is flagged for a look,
  // as one over a group's examples is.
  const sure = related || (!named.group && (posting || named.names.length > 0));
  return asTyped(yesNo(related, fromProfile('screening.relativesAt'), VALUE_EXPLICIT,
    sure ? {} : { flag: 'filled-low-confidence' }), spec);
}

/** The two sentences a right-to-work question may offer instead of a Yes and a No (s2-tripledot-right-to-work-open
 *  question_9934444101: "I have the right to work", "I require visa/sponsorship"), as normalizeLabel reads them. */
const RIGHT_OPTION = /^i\s+(?:have|hold)\s+(?:the\s+|a\s+)?(?:legal\s+)?right\s+to\s+work\b|^i\s+am\s+(?:legally\s+)?(?:authori[sz]ed|eligible|entitled|permitted)\s+to\s+work\b/;
const NEED_OPTION = /^i\s+(?:will\s+)?(?:require|need)\b(?:\s+\w+){0,3}?\s+(?:visas?|sponsor\w*|work\s+permits?|immigration)\b/;

/**
 * An authorization question whose two options state the right to work and the need for a visa or sponsorship: the
 * first for a person explicitly authorized, the second for one who is not and needs sponsorship (now or later), chosen
 * by its own words. Null for any other list (or one not read yet), so the question is read as before.
 */
function rightToWorkValue(spec: FieldSpec, entry: WorkAuthorization, at: string, fromPosting: boolean, vocab: Vocab):
  ValueResult | null {
  if (spec.options === 'lazy') return null;
  const usable = prepareOptions(spec.options, 'generic', vocab).list.filter((option) => !option.unusable);
  if (usable.length !== 2) return null;
  const read = usable.map((option) => ({ option, label: normalize(option.clean, 'label').key }));
  const right = read.find(({ label }) => RIGHT_OPTION.test(label));
  const need = read.find(({ label }) => NEED_OPTION.test(label));
  if (right === undefined || need === undefined || right === need) return null;
  const authorized = entry.authorized;
  if (authorized === undefined) return none('legal-not-in-profile');
  if (authorized.kind === 'decline') return none('decline-option-missing');
  const sponsorship = combinedSponsorship(entry.sponsorshipNow, entry.sponsorshipFuture);
  const chosen = authorized.value ? right : sponsorship?.kind === 'value' && sponsorship.value ? need : null;
  if (chosen === null) return none('legal-not-in-profile');
  const factor = fromPosting ? POSTING_COUNTRY_FACTOR : 1;
  return value({ origin: fromProfile(`${at}.authorized`, fromPosting ? 'legal.posting-country' : undefined),
    confidence: VALUE_EXPLICIT * factor, choice: { intended: intendedText(chosen.option.clean), domain: 'generic' },
    ...(fromPosting ? { flag: 'filled-low-confidence' as const } : {}) });
}

// s2 core-gh end

/** 2026-12-12 (review, round 2): a question that names work authorization but asks something other than whether it is
 *  held: its denial or revocation, its end (an expiry, a lapse, an end date, how long or until when it is valid), what
 *  it is tied to. The person's authorized answer states none of it ("Have you ever been denied work authorization in the
 *  US?" is no Yes for one who holds it). 2026-12-12 (review, round 3): a restriction it asks about is RESTRICTION_ASKED. */
const BEYOND_HELD = new RegExp([
  String.raw`\b(?:expir\w*|expiry|denied|denial|revok\w*|revocation|rescind\w*|lapse[sd]?|lapsing)\b`,
  String.raw`\bend\s+date\b|\bhow\s+long\b|\bhow\s+many\s+(?:more\s+)?(?:days|weeks|months|years)\b`,
  String.raw`\bvalid\s+(?:until|through|thru|till)\b`,
  String.raw`\bvalid\s+for\s+(?:at\s+least|a\s+minimum\s+of|more\s+than|less\s+than|over|under|the\s+(?:next|duration|length|entire|full|whole)|a\s+(?:year|period)|\d|one|two|three|four|five|six|twelve|eighteen|twenty)\b`,
  String.raw`\bwhen\s+(?:does|do|did|will|would|is|was)\b`,
].join('|'));
/** 2026-12-12 (review, round 3): a negation a few words before a word ("without visa restrictions", "without any type
 *  of restriction", "with no restrictions", "not limited to a specific employer"). 2026-12-12 (review, round 4): up to
 *  six words before it, past no verb or condition of its own ("without any sort of visa-related restrictions", "with no
 *  visa, sponsorship or employer restrictions"). */
const NEGATED = String.raw`\b(?:without|no|not|free\s+of|free\s+from)(?:\s+(?!(?:is|are|was|were|do|does|did|have|has|had|will|would|can|could|if|but|unless|when|except|whether)\b)\w+){0,6}\s+`;
/** 2026-12-12 (review, round 4, K): what the right depends on, is tied, linked or specific to, or rests on ("Is your US
 *  work authorization dependent on your current employer?", "employer-specific", "based on a visa", "sponsored by your
 *  employer"): a citizen's authorized Yes would say it does ('tied'). Negated ("without any employer-specific
 *  restrictions", "not tied to one employer"), the right is asked without it ('unrestricted'). */
const TIED_WORDS = String.raw`(?:\bdepend(?:s|ent|ant)?\s+(?:up)?on\b|\b(?:tied|linked|specific)\s+to\b|\bemployer\s+specific\b|\bbased\s+on\s+(?:an?\s+)?visa\b|\b(?:is|are|was|were)\s+(?:\w+\s+){0,4}?sponsored\s+by\b)`;
const TIED = new RegExp(String.raw`(?<!${NEGATED})${TIED_WORDS}`);
const TIED_NAMED = new RegExp(TIED_WORDS);
/** 2026-12-12 (review, round 3): a restriction, a limit or a condition the question names. Asked about ("Is your work
 *  authorization restricted to one employer?"), the person's authorized answer states nothing of it
 *  (RESTRICTION_ASKED); lifted by a negation a few words before it ("without visa restrictions", "without any type of
 *  restriction", "with no restrictions", "not limited to a specific employer", "without the need for visa sponsorship or
 *  other employment restrictions"), it asks whether the right is held without one ('unrestricted'). 2026-12-12 (review,
 *  round 4): the negation up to six words before it (NEGATED), or a list "without …, or (any) (other) …" ("without the
 *  need for sponsorship or any restrictions"). */
const RESTRICTION = String.raw`\b(?:restrict\w*|limitations?|limited\s+to|conditions?|conditional)\b`;
const RESTRICTION_NAMED = new RegExp(RESTRICTION);
const RESTRICTION_ASKED = new RegExp(String.raw`(?<!${NEGATED}|\bwithout(?:\s+\w+){1,8}\s+or\s+(?:any\s+)?(?:other\s+)?(?:\w+\s+){0,2})${RESTRICTION}`);
/** 2026-12-12 (review, round 3): a right asked as held without restriction in words of its own ("unrestricted work
 *  authorization", "for any employer"). 2026-12-12 (review, round 4): unconditional, without limits, unlimited, and any
 *  employer a few words on ("any U.S. employer", "any US-based employer", "any company in the United States"). */
const UNRESTRICTED = /\bunrestrict\w*|\bunconditional\w*|\bwithout\s+(?:any\s+)?limit\w*|\bno\s+limit\w*|\bunlimited\b|\bany\s+(?:\w+\s+){0,3}?(?:employers?|compan(?:y|ies)|organi[sz]ations?)\b/;
/** 2026-12-12 (review, round 4): a restriction lifted beside the question, after it ("…? (without restrictions)") or in
 *  help text that qualifies it ("i.e., without visa restrictions"): the right asked without one. */
const LIFTED = /\b(?:restrict\w*|limitations?|limited\s+to)\b/;
/** 2026-12-12 (review, round 3): how long the right lasts ("Is your US work authorization temporary?", "permanent work
 *  authorization", "contingent on your current employer"): no authorized answer states it. A permanent resident named
 *  among who may answer ("e.g., as a citizen or lawful permanent resident") is no such word. */
const TERM = /\b(?:temporar\w*|permanent(?!\s+residen)\w*|contingent)\b/;
/** 2026-12-12 (review, round 4): the job's term, never the right's ("for this permanent position", "a temporary
 *  assignment", "this temporary role"): set aside before TERM is read. */
const TERM_OF_JOB = /\b(?:temporar\w*|permanent(?!\s+residen)\w*|contingent|seasonal|fixed\s+term|contract)\s+(?:\w+\s+){0,2}?(?:position|role|assignment|job|offer|contract|employment|opportunit(?:y|ies)|hire|placement|project|opening|vacanc(?:y|ies)|engagement)\b(?!\s+(?:authori[sz]ation|eligibility|status|visa|permit))/g;
/** 2026-12-12 (review, round 4): a condition of the offer, never of the right ("As a condition of employment, are you
 *  …", "subject to the conditions of employment", "any offer is conditional upon E-Verify", "conditional on
 *  verification"): set aside before a restriction or a term is read. "Contingent on your current employer" stays.
 *  And a law's ("Under the conditions of the Immigration Reform and Control Act, are you …"), never a visa's or a
 *  permit's ("Under the conditions of your visa, …" stays). */
const CONDITION_OF_OFFER = new RegExp([
  String.raw`\b(?:under|subject\s+to|pursuant\s+to)\s+(?:the\s+)?(?:terms\s+and\s+)?conditions?\s+of\s+(?:the\s+)?(?:\w+\s+){0,5}?(?:act|acts|law|laws|statutes?|irca)\b`,
  String.raw`\bas\s+a\s+condition\s+of\s+(?:(?:any|an|the|your|this|our)\s+)?(?:employment|hire|hiring|(?:job\s+)?offers?|offer\s+of\s+employment)\b`,
  String.raw`\b(?:subject\s+to\s+)?(?:the\s+)?conditions?\s+of\s+(?:(?:any|an|the|your|this|our)\s+)?(?:employment|hire|hiring|(?:job\s+)?offers?)\b`,
  String.raw`\b(?:employment|offers?|hire|hiring)\s+(?:of\s+employment\s+)?(?:is|are|will\s+be|may\s+be)\s+(?:\w+\s+)?(?:conditional|contingent)\s+(?:up)?on\b`,
  String.raw`\b(?:conditional|contingent)\s+(?:up)?on\s+(?:(?:the|a|an|your)\s+)?(?:successful\s+)?(?:verification|verifying|e\s?verify|background\s+checks?|proof|passing|drug\s+(?:tests?|screens?|screening)|reference\s+checks?)\b`,
].join('|'), 'g');
/** 2026-12-12 (review, round 3): boilerplate that widens a question, never limits it ("including, but not limited to,
 *  as a citizen, permanent resident, or visa holder", "including without limitation"). */
const NOT_LIMITING = /\bincluding\s+(?:but\s+)?(?:not\s+limited\s+to|without\s+limitation)\b/g;
/** An extension or a renewal of it ("Will your current work authorization require an extension in the next year?"),
 *  where the label names no sponsorship (whose own examples are "a new visa, transfer, renewal, extension"). */
const RENEWAL = /\b(?:extension|extend\w*|renew\w*)\b/;
/** 2026-12-12 (review, round 2): a yes or no that asks whether the person knows or accepts a statement ("Do you
 *  acknowledge that this position requires authorization to work in the US without sponsorship?", "Do you understand
 *  that you must have a work permit …?"): its Yes is no answer of theirs to what the statement names. Never one that
 *  asserts their own fact ("Do you certify that you are …": confirm, certify, attest), nor an employment they may take
 *  ("Are you able to accept employment …?"). 2026-12-12 (review, round 3): accept and agree only as the question opens;
 *  an employment they may take a word or two later too ("accept full-time employment", "accept US employment"), never
 *  past "that" ("Do you accept that this role requires …"). */
const ACKNOWLEDGES = /^(?:are|is|am|was|were|do|does|did|have|has|had|will|would|can|could)\s+(?:you\s+)?(?:\w+\s+){0,3}?(?:understand\w*|understood|acknowledg\w*|accept\w*(?!\s+(?:(?!that\b)\w+\s+){0,2}?(?:employment|work|jobs?|positions?|roles?|offers?)\b)|agree\w*|recogni[sz]\w*|realiz\w*|realis\w*|aware|know\s+that|knew\s+that)\b/;
/** 2026-12-12 (review, round 3): the knowing anywhere in the question sentence, however far past its opening ("Do you
 *  confirm that you have read and understand that this position requires …"). 2026-12-12 (review, round 4): aware
 *  (never "aware of", which ACKNOWLEDGES reads as the question opens), reviewed, noted, clear to you, consent and OK
 *  with ("Can you confirm that you are aware this role requires …", "Is it clear to you that …"). */
const ACKNOWLEDGES_ANYWHERE = /\b(?:understand\w*|understood|acknowledg\w*|recogni[sz]\w*|realiz\w*|realis\w*|reviewed|noted|consent\w*)\b|\baware\b(?!\s+of\b)|\bclear\s+to\s+you\b|\bok(?:ay)?\s+with\b|\bread\s+and\b/;
/** 2026-12-12 (review, round 4): a statement about the role or the applicants inside the question sentence ("… that
 *  this position requires authorization …", "the requirement that applicants be authorized …", "applicants must …"):
 *  its Yes is no answer of the person's to what the statement names. A label that is the statement itself ("Applicants
 *  must be at least 18 years of age to be considered for employment.") asks whether the person meets it, as before. */
const EMBEDS_STATEMENT = /\b(?:this|the|our)\s+(?:position|role|job|opening|opportunity|posting|employer|company)\s+(?:requires?|required|will\s+require|needs|is\s+only\s+open|is\s+open\s+only)\b|\bthe\s+requirements?\s+(?:that|to|of|for)\b|\b(?:all\s+)?(?:applicants|candidates|individuals|employees|hires)\s+(?:must|be|are\s+required|need\s+to|will\s+need\s+to|should|have\s+to)\b/;

/** 2026-12-12 (review, round 3): whether a label asks whether the person knows or accepts a statement: as its question
 *  opens (ACKNOWLEDGES), or anywhere in its question sentence (ACKNOWLEDGES_ANYWHERE; a preamble's "We understand …"
 *  or a statement after the question is no part of it). 2026-12-12 (review, round 4): or embeds a statement about the
 *  role or the applicants (EMBEDS_STATEMENT). */
function acknowledges(label: string): boolean {
  const sentence = normalize(questionSentence(withoutLead(label)), 'label').key;
  return ACKNOWLEDGES.test(questionKey(label)) || ACKNOWLEDGES_ANYWHERE.test(sentence)
    || (EMBEDS_STATEMENT.exec(sentence)?.index ?? 0) > 0;
}

/** 2026-12-12 (review, round 3): a label's question sentence as written: its text after the last sentence end before
 *  its last question mark (a dotted "U.S." or "e.g." ends none: labelRules afterPreamble), up to that mark; a label
 *  that asks no question, whole. A preamble ("As a condition of employment, you will be required to provide proof …")
 *  is no part of it. 2026-12-12 (review, round 4): nor does a ":" or ";" inside a parenthetical or a bracket ("(for
 *  example: H-1B, TN)": labelRules maskAsides). */
function questionSentence(label: string): string {
  const end = label.lastIndexOf('?');
  if (end < 0) return label;
  const masked = maskAsides(label.slice(0, end));
  let start = 0;
  for (const found of masked.matchAll(SENTENCE_ENDS)) start = found.index + found[0].length;
  return label.slice(start, end);
}

/** 2026-12-12 (review, round 5): a clause that leads a question and names no requirement of its own, a comma segment's
 *  whole words (fromOpener): "To be considered for this position", "At the time of hire", "In compliance with federal
 *  law", "In accordance with federal and state law", "As required by law". */
const LEAD_IN = new RegExp([
  String.raw`^(?:in\sorder\s)?to\sbe\sconsidered(?:\sfor\s(?:this|the|a|any|our)\s(?:\w+\s){0,2}?(?:position|role|job|opportunity|opening|vacancy|employment))?$`,
  String.raw`^for\s(?:this|the)\s(?:position|role|job|opportunity|opening)$`,
  String.raw`^at\sthe\stime\sof\s(?:your\s)?(?:hire|hiring|application|applying|offer|employment|start)$`,
  String.raw`^in\s(?:compliance|accordance|keeping|line)\swith\s(?:\w+\s){0,6}?(?:laws?|regulations?|requirements?|statutes?|acts?|polic(?:y|ies)|irca)$`,
  String.raw`^(?:as\s)?(?:required|mandated)\sby\s(?:\w+\s){0,4}?(?:laws?|regulations?|statutes?|acts?)$`,
  String.raw`^(?:per|under|pursuant\sto|by)\s(?:\w+\s){0,4}?(?:laws?|regulations?|statutes?)$`,
  String.raw`^for\s(?:legal|compliance|verification|eligibility)\s(?:reasons|purposes)$`,
].join('|'));
/** 2026-12-12 (review, round 5): how far past a comma the question's opening is looked for, and how many comma
 *  segments may lead it (fromOpener). */
const OPENER_CHARS = 40;
const OPENER_LEADS = 4;

/** 2026-12-12 (review, round 5): a question sentence from its opener: without the comma segments before it that name
 *  no requirement, a condition of the offer or a law's alone (CONDITION_OF_OFFER: "As a condition of employment, are you
 *  …") or a clause that leads it (LEAD_IN) where the question opens right after ("To be considered for this position,
 *  are you …": SECOND_QUESTION, PART_LEAD), a few at most (OPENER_LEADS). A segment that names anything else ends the
 *  search: no requirement in it is set aside. */
function fromOpener(sentence: string): string {
  const masked = maskAsides(sentence);
  let start = 0;
  for (let comma = masked.indexOf(','), leads = 0; comma >= 0 && leads < OPENER_LEADS;
    comma = masked.indexOf(',', comma + 1), leads += 1) {
    const lead = normalize(sentence.slice(start, comma), 'label').key.replace(CONDITION_OF_OFFER, ' ').trim();
    if (lead !== '') {
      if (!LEAD_IN.test(lead)) break;
      const next = normalize(sentence.slice(comma + 1, comma + 1 + OPENER_CHARS), 'label').key;
      if (!SECOND_QUESTION.test(next) && !PART_LEAD.test(next)) break;
    }
    start = comma + 1;
  }
  return sentence.slice(start);
}

/** 2026-12-12 (review, round 3): whether a plain question joins another requirement by "and" in its question sentence
 *  (joinsAnother: "Are you at least 18 years old and legally authorized to work in the US?", "Are you over 18 and
 *  willing to submit to a background check?"): the person's answer to one is no answer to both. Its parentheticals
 *  join none ("(e.g., citizens and permanent residents)"). 2026-12-12 (review, round 4): nor do commas between two
 *  requirements ("Are you over 18, authorized to work in the US?": PART_START); joinedValue reads its parts. A condition
 *  of the offer or a law's is set aside first: the "and" in "Under the conditions of the Immigration Reform and Control
 *  Act, are you …" joins no requirement (CONDITION_OF_OFFER). 2026-12-12 (review, round 5): read from its opener
 *  (fromOpener): the "and" in "In accordance with federal and state law, are you …" joins none either. */
function joinedQuestion(label: string): boolean {
  const sentence = fromOpener(questionSentence(withoutLead(label)));
  const words = normalize(sentence, 'label').key.replace(CONDITION_OF_OFFER, ' ').replace(/\s+/g, ' ').trim();
  if (joinsAnother(words)) return true;
  const segments = sentence.replace(/\([^()]*\)/g, ' ').split(',')
    .map((segment) => normalize(segment, 'label').key).filter((segment) => segment !== '');
  return segments.length > 1 && segments.every((segment) => PART_START.test(segment));
}

/** What a work-authorization label asks of the right (authorizationAsked). */
type AuthorizationAsked = 'held' | 'unrestricted' | 'term' | 'tied' | 'beyond';

/** 2026-12-12 (review, round 4): the label's words after its last question mark, and help text that qualifies the
 *  question (helpQualifies), each without what limits nothing or conditions the offer: where a lifted restriction
 *  beside the question is read (LIFTED, UNRESTRICTED). */
function besideQuestion(spec: FieldSpec): string[] {
  const end = spec.label.lastIndexOf('?');
  const help = labelWords(spec.description).trim();
  return [end < 0 ? '' : labelWords(spec.label.slice(end + 1)), help !== '' && helpQualifies(help) ? help : '']
    .map((words) => words.replace(NOT_LIMITING, ' ').replace(CONDITION_OF_OFFER, ' ').trim())
    .filter((words) => words !== '');
}

/** 2026-12-12 (review, round 2): whether a work-authorization label asks something other than whether authorization is
 *  held (BEYOND_HELD, RENEWAL); the profile holds no answer to such a question: as any it does not hold
 *  (legal-not-in-profile), never the authorized answer, in any kind. 2026-12-12 (review, round 3): read in its question
 *  sentence alone (questionSentence, with its parentheticals): a preamble's "condition" or a statement after the
 *  question asks nothing. 'beyond' also for a restriction it asks about (RESTRICTION_ASKED); 'term' for how long the
 *  right lasts (TERM: theirs where they hold an answer for the country); 'unrestricted' for the right held without
 *  restriction (a lifted RESTRICTION, UNRESTRICTED: answered only where the entry states it, unrestrictedRight); else
 *  'held'. "Including, but not limited to" limits nothing (NOT_LIMITING). 2026-12-12 (review, round 4): nor does a
 *  condition of the offer (CONDITION_OF_OFFER) or the job's term (TERM_OF_JOB); a restriction lifted after the question
 *  or in help text that qualifies it is 'unrestricted' too (besideQuestion), never 'beyond'; 'tied' for what the right
 *  is tied to (TIED), 'unrestricted' where that is negated. */
function authorizationAsked(spec: FieldSpec): AuthorizationAsked {
  const words = labelWords(questionSentence(spec.label)).replace(NOT_LIMITING, ' ').replace(CONDITION_OF_OFFER, ' ')
    .replace(TERM_OF_JOB, ' ');
  if (BEYOND_HELD.test(words) || RESTRICTION_ASKED.test(words)
    || (RENEWAL.test(words) && !/\bsponsor/.test(labelWords(spec.label)))) return 'beyond';
  if (TIED.test(words)) return 'tied';
  if (TERM.test(words)) return 'term';
  if (RESTRICTION_NAMED.test(words) || UNRESTRICTED.test(words) || TIED_NAMED.test(words)) return 'unrestricted';
  return besideQuestion(spec).some((more) => LIFTED.test(more) || UNRESTRICTED.test(more)) ? 'unrestricted' : 'held';
}

/** 2026-12-12 (review, round 3): whether an entry states a right to work without restriction: a citizen's or a
 *  permanent resident's; with no status, one whose citizenships include the country, or who needs no sponsorship now
 *  nor later. A visa, another status or a declined one does not say (an H-1B is tied to its employer). */
function unrestrictedRight(entry: WorkAuthorization, citizen: boolean): boolean {
  const status = entry.status;
  if (status !== undefined) {
    return status.kind === 'value' && (status.value === 'citizen' || status.value === 'permanent-resident');
  }
  return citizen || stated(combinedSponsorship(entry.sponsorshipNow, entry.sponsorshipFuture)) === false;
}

/** 2026-12-12 (review, round 3): whether an entry holds any answer a question about the right may read. 2026-12-17
 *  (§75): its citizen answer too. */
const entryHeld = (entry: WorkAuthorization) => anyHeld([entry.citizen, entry.authorized, entry.status,
  entry.sponsorshipNow, entry.sponsorshipFuture]);

// ── 2026-12-12 (review, round 4): the words of a right to work and of an age, as the templates below and a joined
// question's parts read them (a label's normalized words: lower case, no punctuation, one space between) ─────────────

/** Legally or lawfully, before a right or the work it is to. */
const LAWFULLY = String.raw`(?:(?:legally|lawfully)\s)?`;
/** A right held ("authorized", "eligible", "permitted", "entitled", "allowed", "able"), or two for the one right
 *  ("authorized and eligible"). */
const RIGHT_WORD = String.raw`(?:authori[sz]ed|eligible|permitted|entitled|allowed|able)`;
const RIGHT_HELD = String.raw`${LAWFULLY}${RIGHT_WORD}(?:\s(?:and\s)?${LAWFULLY}${RIGHT_WORD})?`;
/** To work, or to live and work ("to live and work", "to work and reside"). */
const TO_WORK = String.raw`to\s(?:(?:live|reside)\s(?:and\s)?)?${LAWFULLY}work(?:\s(?:and\s)?(?:live|reside))?`;
/** The right to work ("the legal right to work", "the right to live and work"). */
const RIGHT_TO_WORK = String.raw`the\s(?:legal\s)?right\s${TO_WORK}`;
/** 2026-12-15 (the owner's COCC report: "Are you legally authorized to work in the country to which you are applying
 *  without the need for sponsorship now or in the future?"): the country of the application, named as such ("the
 *  country to which you are applying", "the country where the position is located"): no place of its own, so the
 *  country authorizationEntry reads (one the label names, else the posting's). */
// 2026-12-16 (§63, the owner's "Are you currently authorized to work in the country in which this role is listed?"):
// and the country it is listed, posted, advertised or offered in.
const APPLIED_COUNTRY = String.raw`the\scountry\s(?:(?:to|in|for)\swhich|where|that)\syou\s(?:are\s|re\s)?(?:applying|apply)(?:\s(?:to|for|in))?|the\scountry\s(?:where|in\swhich)\s(?:the|this)\s(?:position|job|role)\sis\s(?:located|based|listed|posted|advertised|offered)|the\scountry\sof\s(?:the|this)\s(?:position|job|role)`;
/** A right asked in the application's own country (authorizationEntry). */
const APPLIED_COUNTRY_ASKED = new RegExp(String.raw`\b(?:in|within)\s(?:${APPLIED_COUNTRY})\b`);
/** The place a right is held in, a few words countryAt reads as one country ("in the United States"), or the
 *  application's own country (APPLIED_COUNTRY). */
const IN_PLACE = String.raw`(?:\s(?:in|within)\s(?:${APPLIED_COUNTRY}|(?<place>(?:\w+\s){0,4}?\w+)))?`;
/** Years of age after an age ("18 years of age", "21 years old", "18 of age"). */
const AGE_YEARS = String.raw`(?:\syears(?:\sof\sage|\sold)?|\sof\sage)?`;

/** 2026-12-12 (review, round 4; the review's nit to round 3): how long the right lasts, asked in a plain wording of its
 *  own ("Do you have permanent work authorization in the US?", "Is your US work authorization temporary?", "Are you
 *  permanently authorized to work in the US?"): termValue's. */
const TERM_ASKED: readonly RegExp[] = [
  new RegExp(String.raw`^(?<opener>(?:do|does)\syou\s)(?:currently\s)?(?:have|hold|possess)\s(?:an?\s)?(?:(?:valid|current)\s)?(?<term>permanent|temporary)\s(?:(?<adj>us|usa|uk)\s)?(?:work|employment)\s(?:authori[sz]ation|eligibility|status)${IN_PLACE}$`),
  new RegExp(String.raw`^(?<opener>is\syour\s)(?:current\s)?(?:(?<adj>us|usa|uk)\s)?(?:work|employment)\s(?:authori[sz]ation|eligibility|status)${IN_PLACE}\s(?<term>permanent|temporary)$`),
  new RegExp(String.raw`^(?<opener>are\syou\s)?(?<term>permanently|temporarily)\s(?:authori[sz]ed|eligible|allowed|permitted)\s${TO_WORK}${IN_PLACE}$`),
];

/**
 * 2026-12-12 (review, round 3): how long the right lasts is theirs where they hold an answer for the country.
 * 2026-12-12 (review, round 4; the review's nit to round 3): asked in a wording of its own (TERM_ASKED: one question, no
 * other words beside it), a permanent right is Yes for an authorized citizen or permanent resident (their status, else
 * with none a citizenship of the country) and No for a person not authorized; a temporary one, No for that citizen or
 * permanent resident. Never from the sponsorship answers: a person who needs none may hold a temporary right (an EAD).
 */
function termValue(spec: FieldSpec, profile: Profile, vocab: Vocab, entry: WorkAuthorization, at: string,
  fromPosting: boolean, located: boolean): ValueResult {
  const asked = handOffKey(spec, [FORM_ASIDE]);
  const term = asked === null ? undefined : templateOf(asked, spec.label, TERM_ASKED, vocab)?.groups?.term;
  if (term === undefined) return unsettled(entryHeld(entry));
  const authorized = stated(entry.authorized);
  const status = entry.status;
  // 2026-12-17 (§75): with no status, a citizen's by the row's own citizen answer, else by the citizenships.
  const citizenPath = citizenAt(profile, entry.country);
  const lasting = authorized === true && (status === undefined ? citizenPath !== null
    : status.kind === 'value' && (status.value === 'citizen' || status.value === 'permanent-resident'));
  const permanent = term.startsWith('permanent');
  const answer = permanent ? (authorized === false ? false : lasting ? true : null) : (lasting ? false : null);
  if (answer === null) return unsettled(entryHeld(entry));
  const from = authorized === false || status !== undefined ? `${at}.${authorized === false ? 'authorized' : 'status'}`
    : citizenPath ?? 'screening.citizenships';
  return asTyped(legalAnswer({ kind: 'value', value: answer }, from, 'legal.work-status', fromPosting, located), spec);
}

/** 2026-12-12 (review, round 4): an instruction for the answer ("If you require a work permit, please answer No.",
 *  "Select No if you hold a temporary work permit.", "Applicants who need a work permit should answer No.") that turns
 *  on what the person's answer to the question does not say (INSTRUCTION_TURNS_ON: a permit, a visa, sponsorship, a
 *  restriction, a status, a time, an age). "Answer Yes or No." instructs nothing. ANSWER_NO: one that directs a No.
 *  2026-12-12 (review, round 5): "chose" too, as it is often written for "choose" ("Please chose No."); ANSWER_YES: one
 *  that directs a Yes. */
const ANSWER_VERB = String.raw`(?:answer|select|choose|chose|mark|respond|check|tick|pick|click|indicate|reply|say)`;
const ANSWER_INSTRUCTION = new RegExp(String.raw`\b${ANSWER_VERB}\s(?:with\s)?(?:an?\s)?(?:yes|no)\b(?!\s(?:or|and)\s(?:yes|no)\b)|\b(?:yes|no)\s(?:if|only|unless|when)\b|\bshould\s${ANSWER_VERB}\b`);
const ANSWER_NO = new RegExp(String.raw`\b${ANSWER_VERB}\s(?:with\s)?(?:an?\s)?no\b(?!\s(?:or|and)\s(?:yes|no)\b)|\bno\s(?:if|only|unless|when)\b|\bshould\s${ANSWER_VERB}\s(?:with\s)?(?:an?\s)?no\b`);
const ANSWER_YES = new RegExp(String.raw`\b${ANSWER_VERB}\s(?:with\s)?(?:an?\s)?yes\b(?!\s(?:or|and)\s(?:yes|no)\b)|\byes\s(?:if|only|unless|when)\b|\bshould\s${ANSWER_VERB}\s(?:with\s)?(?:an?\s)?yes\b`);
const INSTRUCTION_TURNS_ON = /\b(?:permits?|visas?|sponsor\w*|restrict\w*|limit\w*|conditions?|status|citizen\w*|residen\w*|green\s+card|opt|cpt|ead|temporar\w*|permanent\w*|currently|current|future|time|employers?|minors?|under|age|\d{1,2})\b/;

/** 2026-12-12 (review, round 5): the words of a question that help text may restate in an instruction (instructs): the
 *  question's own (`asked`: "18 years of age or older", "currently authorized to work") and the question negated
 *  (`negated`: "under the age of 18", "minors", "not currently authorized to work"). Each read by replace alone. */
interface Restates {
  asked: RegExp;
  negated: RegExp;
}
const OVER_18_RESTATES: Restates = {
  asked: new RegExp(String.raw`\b(?:(?:at\sleast|over|older\sthan|above)\s(?:the\sage\sof\s)?(?:18|eighteen)${AGE_YEARS}(?:\s(?:or|and)\s(?:older|over|above))?|(?:18|eighteen)${AGE_YEARS}\s(?:or|and)\s(?:older|over|above)|(?:18|eighteen)\s(?:years\s(?:of\sage|old)|of\sage))\b`, 'g'),
  negated: new RegExp(String.raw`\b(?:(?:under|younger\sthan|below|less\sthan)\s(?:the\sage\sof\s)?(?:18|eighteen)${AGE_YEARS}|not\s(?:yet\s)?(?:at\sleast\s|over\s)?(?:18|eighteen)${AGE_YEARS}|(?:17|seventeen)${AGE_YEARS}\sor\s(?:younger|under|below)|minors?)\b`, 'g'),
};
const AUTHORIZED_RESTATES: Restates = {
  asked: /\b(?:(?:currently|presently|now)\s)?(?:(?:legally|lawfully)\s)?(?:authori[sz]ed|eligible|permitted|entitled)\sto\s(?:(?:legally|lawfully)\s)?work\b/g,
  negated: /\b(?:not\s(?:(?:currently|presently|yet|now)\s)?(?:(?:legally|lawfully)\s)?(?:authori[sz]ed|eligible|permitted|entitled)|unauthori[sz]ed|ineligible)(?:\sto\s(?:(?:legally|lawfully)\s)?work)?\b/g,
};

/** 2026-12-12 (review, round 5): a time an instruction may turn on in words INSTRUCTION_TURNS_ON does not read ("on your
 *  start date", "by the date of hire", "before you begin"). */
const INSTRUCTION_TIME = /\b(?:start\w*|dates?|hire|hired|hiring|begin\w*|commenc\w*|until|before|after|within|by\s(?:the|your))\b/;

/** 2026-12-12 (review, round 5): whether help text's instruction only restates the question (`restates`): it directs
 *  one answer alone, a No on the question negated ("If you are under 18, please select No.", "If you are not currently
 *  authorized to work in the U.S., please select No.") or a Yes on the question itself ("Select Yes if you are 18 or
 *  older."), and turns on nothing else once those words are set aside (INSTRUCTION_TURNS_ON, INSTRUCTION_TIME: "If you
 *  are under 18 or need a work permit, select No." and "If you will be under 18 on your start date, select No." still
 *  instruct). */
function restatesQuestion(words: string, restates: Restates): boolean {
  const no = ANSWER_NO.test(words);
  if (no === ANSWER_YES.test(words)) return false;
  const rest = words.replace(no ? restates.negated : restates.asked, ' ');
  return !INSTRUCTION_TURNS_ON.test(rest) && !INSTRUCTION_TIME.test(rest);
}

/** 2026-12-12 (review, round 4): whether the label (beside its question too) or its help text instructs the answer
 *  (ANSWER_INSTRUCTION; `directsNo`, a No: ANSWER_NO): the person's own answer is then no answer to the question so
 *  instructed, theirs where they hold it. 2026-12-12 (review, round 5): never help text that only restates the question
 *  (`restates`: restatesQuestion). */
function instructs(spec: FieldSpec, directsNo = false, restates?: Restates): boolean {
  const instruction = directsNo ? ANSWER_NO : ANSWER_INSTRUCTION;
  return [labelWords(spec.label), labelWords(spec.description)]
    .some((words, at) => instruction.test(words) && INSTRUCTION_TURNS_ON.test(words)
      && !(at === 1 && restates !== undefined && restatesQuestion(words, restates)));
}

/** 2026-12-12 (review, round 4): a comma segment that starts a requirement of its own (joinedQuestion): a right to
 *  work, an age line ("Are you over 18, authorized to work in the US?"). */
const PART_START = new RegExp(String.raw`^(?:and\s)?(?:(?:(?:are|r)\syou|do\syou|you\sare|i\sam|im)\s)?(?:currently\s)?(?:${LAWFULLY}${RIGHT_WORD}\sto\b|(?:have\s)?the\s(?:legal\s)?right\sto\b|(?:over|at\sleast|older\sthan|above|under|younger\sthan|below)\s(?:the\sage\sof\s)?(?:\d|eighteen|twenty)|(?:\d{1,2}|eighteen|twenty\sone)\s(?:years|or|and)\b)`);
/** 2026-12-12 (review, round 4): what a joined question's parts may not hold: a second question after the first ("…,
 *  and do you …"), an alternative or a condition ("or", "if", "unless", "either", "but"); and what a No may not read: a
 *  part about another person ("anyone who …"). PART_LEAD: the opening a part's own words follow. */
const SECOND_QUESTION = /^(?:are|is|do|does|did|have|has|will|would|can|could|should|may)\s+you\b/;
const NOT_A_PART = /\bor\b(?!\s+(?:older|over|above)\b)|\b(?:nor|if|unless|otherwise|except|whether|either|but|instead|rather)\b/;
const OTHER_PERSON = /\b(?:who|whom|whose|which|that|anyone|anybody|someone|somebody|relatives?|family|spouse|partner|child|children)\b/;
const PART_LEAD = /^(?:(?:are|r)\s+you|do\s+you|you\s+are|i\s+am|im)\s+/;
/** 2026-12-17 (the owner's screenshot, "This also should be answered": "Are you either a US Citizen OR a Legal
 *  resident/Green card Holder, and able to work in the US without sponsorship?"): a part that asks the person's own
 *  status ("a us citizen"), or its statuses joined by "or" ("either a us citizen or a legal resident green card
 *  holder"), whose "either" and "or" choose among statuses, no alternative to the question (NOT_A_PART). A resident
 *  named alone is no status ("a resident of Texas"). Normalized words. */
const STATUS_NOUN = String.raw`(?:a\s|an\s)?(?:(?:u\s?s|united\sstates|american)\s)?(?:citizen|(?:(?:lawful|legal)\s(?:permanent\s)?|permanent\s)resident(?:\sgreen\scard\sholder)?|green\scard\sholder)(?:\sof\s(?:the\s)?(?:u\s?s|united\sstates))?`;
const STATUS_PART = new RegExp(String.raw`^(?:(?:(?:are|r)\syou|you\sare|i\sam|im)\s)?(?:currently\s|now\s)?(?:either\s)?${STATUS_NOUN}(?:\s(?:or|and\sor)\s${STATUS_NOUN})*$`);
/** 2026-12-17: the sponsorship a right's part is held without ("able to work in the us without sponsorship"), which the
 *  question's own reading keeps (authorizationAsked: 'unrestricted'); the part's place is read before it. */
const SPONSORSHIP_TAIL = /\s(?:without|with\sno|not\srequiring|without\s(?:requiring|needing|the\sneed\sfor))\s(?:\w+\s){0,2}?sponsorship(?:\s(?:now\s)?(?:or|and)\s(?:in\s)?(?:the\s)?future)?$/;
/** 2026-12-12 (review, round 4): the parts joinedValue reads: the age of 18 ("at least 18 years old", "18 years of age
 *  or older", "over the age of 18") and a right to work ("legally authorized to work in the US", "have the right to
 *  work in the UK"). */
const OVER_18_PART = new RegExp(String.raw`^(?:(?:over|at\sleast|older\sthan|above)\s(?:the\sage\sof\s)?(?:18|eighteen)${AGE_YEARS}(?:\s(?:or|and)\s(?:older|over|above))?|(?:18|eighteen)${AGE_YEARS}\s(?:or|and)\s(?:older|over|above)|(?:18|eighteen)\s(?:years\s(?:of\sage|old)|of\sage))$`);
const RIGHT_PART = new RegExp(String.raw`^(?:currently\s)?(?:${RIGHT_HELD}\s${TO_WORK}|(?:have\s)?${RIGHT_TO_WORK})${IN_PLACE}$`);

/** 2026-12-12 (review, round 4): a joined question's parts (joinedQuestion), each its own words without its opening
 *  (PART_LEAD): its question sentence without parentheticals, cut at its commas and at each "and" that joins another
 *  requirement (JOINED_AND). Null where a part asks a second question or an alternative (SECOND_QUESTION, NOT_A_PART).
 *  2026-12-12 (review, round 5): read from its opener (fromOpener), each segment without a condition of the offer or a
 *  law's (CONDITION_OF_OFFER), as joinedQuestion reads it. */
function joinedParts(label: string): string[] | null {
  const sentence = fromOpener(questionSentence(withoutLead(label))).replace(/\([^()]*\)/g, ' ');
  if (/[()[\]]/.test(sentence)) return null;
  const parts: string[] = [];
  for (const segment of sentence.split(',')) {
    const key = normalize(segment, 'label').key.replace(CONDITION_OF_OFFER, ' ').replace(/\s+/g, ' ').trim()
      .replace(AND_OF_ONE, '').replace(/^and\s/, '');
    if (key === '') continue;
    let start = 0;
    for (const found of key.matchAll(JOINED_AND_EACH)) {
      parts.push(key.slice(start, found.index).trim());
      start = found.index + found[0].length;
    }
    parts.push(key.slice(start).trim());
  }
  if (parts.length < 2 || parts.some((part, at) => part === '' || (NOT_A_PART.test(part) && !STATUS_PART.test(part))
    || (at > 0 && SECOND_QUESTION.test(part)))) return null;
  return parts.map((part) => part.replace(PART_LEAD, ''));
}

/** A joined question's part as the person's answers read it: the answer, its profile path, and whether it was read for
 *  the posting's or the located country (flagged). 2026-12-12 (review, round 5): and a right's entry (`entry`, null for
 *  an age), which says whether the right is held without restriction (joinedValue). */
interface PartRead {
  answer: Explicit<boolean> | undefined;
  at: string;
  flagged: boolean;
  entry: WorkAuthorization | null;
}

/** 2026-12-12 (review, round 4): a part the person's answers read (OVER_18_PART, RIGHT_PART: a right in the country it
 *  names, else in the one the question reads, authorizationEntry), or null. "Able to work" names a right only with a
 *  place or "legally". */
function readPart(part: string, spec: FieldSpec, profile: Profile, vocab: Vocab, legal: LegalContext): PartRead | null {
  if (OVER_18_PART.test(part)) {
    return { answer: profile.screening.over18, at: 'screening.over18', flagged: false, entry: null };
  }
  // 2026-12-17: the person's own status (statusPart); a right held without sponsorship, read in its place.
  if (STATUS_PART.test(part)) return statusPart(part, spec, profile, vocab, legal);
  const right = RIGHT_PART.exec(part.replace(SPONSORSHIP_TAIL, ''));
  if (right === null) return null;
  const place = right.groups?.place;
  if (place === undefined) {
    if (/^(?:currently\s)?(?:able|allowed)\b/.test(part)) return null;
    const found = authorizationEntry(spec, profile, vocab, legal);
    if ('reason' in found) return { answer: undefined, at: '', flagged: false, entry: null };
    const entry = profile.workAuthorization[found.index]!;
    return { answer: entry.authorized, at: `workAuthorization[${found.index}].authorized`,
      flagged: found.fromPosting || found.located === true, entry };
  }
  const country = countryAt(place, spec.label, vocab);
  if (country === null) return null;
  const index = profile.workAuthorization.findIndex((entry) => entry.country === country);
  const entry = index < 0 ? null : profile.workAuthorization[index]!;
  return { answer: entry?.authorized, at: `workAuthorization[${index}].authorized`, flagged: false, entry };
}

/** 2026-12-17 (the owner's screenshot: "As a government contractor, our positions require either US citizenship OR
 *  legal residence within the US (Green card Holder). Are you either a US Citizen OR a Legal resident/Green card
 *  Holder, and able to work in the US without sponsorship?"): a status part (STATUS_PART) as statusYesNo reads a status
 *  asked yes or no: true for a status among those it names (a citizen by the person's citizenships too, where it names
 *  a citizen), false for any other the person states; of the one country it names, else of the one the question reads.
 *  Unread (no answer) where the person states none. */
function statusPart(part: string, spec: FieldSpec, profile: Profile, vocab: Vocab, legal: LegalContext): PartRead {
  const unread: PartRead = { answer: undefined, at: '', flagged: false, entry: null };
  const meaning = statusMeaningOf(part);
  const asked = meaning === null ? undefined : ASKED_STATUSES[meaning];
  const named = countriesOfStatus(part, vocab);
  if (asked === undefined || named.length > 1) return unread;
  let country = named[0];
  let flagged = false;
  if (country === undefined) {
    const found = authorizationEntry(spec, profile, vocab, legal);
    if ('reason' in found) return unread;
    country = profile.workAuthorization[found.index]!.country;
    flagged = found.fromPosting || found.located === true;
  }
  const person = personStatus(profile, country);
  // 2026-12-17 (§75): the person's own No to "Are you a citizen of …?" is a citizen part's No, as statusYesNo reads it.
  const saidNo = citizenNoAt(profile, country);
  if (person === null && saidNo !== null && asked.length === 1 && asked[0] === 'citizen') {
    return { answer: { kind: 'value', value: false }, at: saidNo, flagged, entry: null };
  }
  if (person === null || (person.derived && !asked.includes('citizen'))) return unread;
  return { answer: person.status === 'decline' ? { kind: 'decline' }
    : { kind: 'value', value: asked.includes(person.status) }, at: person.at, flagged, entry: null };
}

/** 2026-12-12 (review, round 5): what a joined question beside its parts asks of the right (joinedValue): a sponsorship,
 *  a restriction or an employer named in a parenthetical its parts drop ("(without restrictions)", "(without
 *  sponsorship)", "(for any employer)", "(no sponsorship required)"), after its question mark or in help text that
 *  qualifies it ("i.e., without visa restrictions"); what limits nothing or conditions the offer is set aside. */
const RIGHT_QUALIFIER = /\b(?:sponsor\w*|restrict\w*|unrestrict\w*|limit\w*|unlimited|conditions?|conditional|unconditional\w*|employers?)\b/;

/** 2026-12-12 (review, round 5): how a joined question asks of the right its parts read: 'held' (whether it is held),
 *  'unrestricted' (held without restriction: authorizationAsked's, or a qualifier beside the parts, RIGHT_QUALIFIER),
 *  or 'beyond' (what the right is tied to, its term, or anything else authorizationAsked reads beyond it). */
function joinedRightAsked(spec: FieldSpec): 'held' | 'unrestricted' | 'beyond' {
  const asked = authorizationAsked(spec);
  if (asked !== 'held') return asked === 'unrestricted' ? 'unrestricted' : 'beyond';
  const asides = [...questionSentence(withoutLead(spec.label)).matchAll(/\(([^()]*)\)/g)]
    .map((found) => labelWords(found[1]!).replace(NOT_LIMITING, ' ').replace(CONDITION_OF_OFFER, ' '));
  return [...asides, ...besideQuestion(spec)].some((words) => RIGHT_QUALIFIER.test(words)) ? 'unrestricted' : 'held';
}

/**
 * 2026-12-12 (review, round 4; the review's nit to round 3, and G): a plain question that joins requirements
 * (joinedQuestion: "Are you at least 18 years old and legally authorized to work in the US?", "Are you legally
 * authorized to work in the United States and over the age of 18?"), answered from its parts (readPart): No where a part
 * the person holds is No, the first part theirs and none about anyone else (a minor's "Are you 18 years of age or older
 * and able to provide proof of age?"); Yes where every part is read and each is Yes. Else theirs where they hold an
 * answer it reads (`held`, or a part's), else as before (legal-not-in-profile). 2026-12-12 (review, round 5): a right
 * asked beside its parts without restriction (joinedRightAsked: "… and legally authorized to work in the United States
 * (without restrictions)?", "…? (without sponsorship)") is a Yes only where the entry states it is unrestricted
 * (unrestrictedRight); asked beyond whether it is held, never a Yes. A No stays the No.
 */
function joinedValue(spec: FieldSpec, profile: Profile, vocab: Vocab, legal: LegalContext, held: boolean,
  own: string): ValueResult {
  const parts = joinedParts(spec.label);
  if (parts === null) return unsettled(held);
  const read = parts.map((part) => readPart(part, spec, profile, vocab, legal));
  const known = read.filter((part): part is PartRead => part !== null);
  const no = known.find((part) => stated(part.answer) === false);
  const asked = known.some((part) => part.entry !== null) ? joinedRightAsked(spec) : 'held';
  const sure = ({ answer, entry }: PartRead) => stated(answer) === true && (entry === null || asked === 'held'
    || (asked === 'unrestricted' && unrestrictedRight(entry, citizenOf(profile, entry.country))));
  const yes = known.length === read.length && known.every(sure);
  const used = no !== undefined && read[0] !== null && !parts.some((part) => OTHER_PERSON.test(part)) ? [no]
    : yes ? known : [];
  if (used.length === 0) return unsettled(held || known.some((part) => part.answer !== undefined));
  const flagged = used.some((part) => part.flagged);
  const at = (used.find((part) => part.at.startsWith(own)) ?? used[0]!).at;
  return asTyped(yesNo(used[0] !== no, fromProfile(at, 'legal.joined-answer'),
    VALUE_TRANSFORM * (flagged ? POSTING_COUNTRY_FACTOR : 1), flagged ? { flag: 'filled-low-confidence' } : {}), spec);
}

/** The value of a legal question (§8.7): authorization, sponsorship, status and age from explicit answers only. */
export function legalValue(category: FieldCategory, spec: FieldSpec, profile: Profile, vocab: Vocab,
  legal: LegalContext): ValueResult {
  if (category === 'screening.criminalHistory') return criminalValue(spec, profile);
  // 2026-12-12 (review, round 2): never the authorized answer to what it does not state (authorizationAsked).
  // 2026-12-12 (review, round 3): nor read for a basis set, whose options state the restriction (workBasisValue).
  const asked = category === 'workAuth.authorized' && readBasisOptions(spec, vocab) === null
    ? authorizationAsked(spec) : 'held';
  // 2026-12-12 (review, round 4, K): nor what the right is tied to (TIED), which no answer of theirs states.
  if (asked === 'beyond' || asked === 'tied') return none('legal-not-in-profile');
  // 2026-12-12 (review E1): typed "Yes" or "No" where a hand-off on a box of text takes it (handOffValue).
  // 2026-12-12 (review, round 3): an age joined to another requirement is theirs where they hold it (joinedQuestion).
  // 2026-12-12 (review, round 4): answered from its parts where they settle it (joinedValue); an acknowledgement or an
  // instruction for the answer is theirs where they hold the answer (acknowledges, instructs).
  // 2026-12-12 (review, round 5): help text that only restates the question instructs nothing ("If you are under 18,
  // please select No.": OVER_18_RESTATES).
  if (category === 'screening.over18') {
    const held = profile.screening.over18 !== undefined;
    // 2026-12-17: a question asked only of minors, whose list offers an adult's own option (minorsOnlyValue).
    const adultOption = minorsOnlyOption(spec, vocab);
    if (adultOption !== null) return minorsOnlyValue(adultOption, profile);
    if (acknowledges(spec.label) || instructs(spec, false, OVER_18_RESTATES)) return unsettled(held);
    if (joinedQuestion(spec.label)) return joinedValue(spec, profile, vocab, legal, held, 'screening.over18');
    return asTyped(legalAnswer(profile.screening.over18, 'screening.over18'), spec);
  }
  // s2 core-gh: the snapshot round's legal answers (decision 11 and the gh study's §1).
  switch (category) {
    case 'workAuth.citizenship':
      return citizenshipValue(spec, profile, vocab);
    // 2026-12-16 (the owner's export-control screenshot, docs/SPEC-AMENDMENTS.md §61).
    case 'workAuth.sanctionedCountry':
      return sanctionedCountryValue(spec, profile);
    case 'workAuth.clearance':
      return clearanceValue(spec, profile, vocab);
    case 'screening.restrictiveAgreement':
      return asTyped(legalAnswer(profile.screening.restrictiveAgreement, 'screening.restrictiveAgreement'), spec);
    case 'screening.essentialFunctions':
      return asTyped(legalAnswer(profile.screening.essentialFunctions, 'screening.essentialFunctions'), spec);
    // 2026-12-16 (the owner: "Profile should include following so that can answer for this kind of questions").
    case 'screening.terminated':
      return terminatedValue(spec, profile, legal.postingCompany);
    case 'screening.conflictOfInterest':
      return conflictValue(spec, profile);
    // 2026-12-16 (§63): a background that may affect a clearance or Public Trust; an exclusion from a federal health
    // care program, and a reinstatement after one.
    case 'screening.clearanceConcern':
      return asTyped(legalAnswer(profile.screening.clearanceConcern, 'screening.clearanceConcern'), spec);
    case 'screening.healthcareExclusion':
      return asTyped(legalAnswer(profile.screening.healthcareExclusion, 'screening.healthcareExclusion'), spec);
    case 'screening.exclusionReinstated':
      return reinstatedValue(spec, profile, vocab);
    case 'screening.governmentService':
      return governmentServiceValue(spec, profile, legal.now);
    case 'screening.relatives':
      return relativesValue(spec, profile, legal.postingCompany);
    // jr6 RULES R3 (WD-29).
    case 'screening.militaryTraining':
      return asTyped(militaryTrainingValue(profile), spec);
    default:
      break;
  }
  if (category === 'workAuth.visaType') return visaTypeValue(spec, profile, vocab, legal);
  // jr6 RULES (JV-7, JV-11, JZ-7, JZ-8): a work status by its meaning, for the country the question or its options name;
  // a basis set whose options state a sponsorship need is read as before, below (a visa named by its type alone, "H-1B
  // Visa", is a status there).
  if (category === 'workAuth.status' && (readBasisOptions(spec, vocab) === null
    || (spec.options !== 'lazy' && namesStatusList(spec.options.map((option) => option.label))))) {
    return workStatusValue(spec, profile, vocab, legal);
  }
  // 2026-12-16 (the owner's Ashby screenshot): a basis set whose options say where the person is based, read by where
  // they are first (locatedBasisValue).
  const basisOptions = BASIS_CATEGORIES.has(category) ? readBasisOptions(spec, vocab) : null;
  const basisCountry = basisOptions === null ? undefined : basisCountryOf(basisOptions);
  if (basisOptions !== null && basisCountry !== undefined) {
    return locatedBasisValue(profile, basisOptions, basisCountry);
  }
  // 2026-12-15: the right itself may name its countries as alternatives ("in either the US or Canada": eitherEntry).
  // 2026-12-17 (the owner's Ashby "What is your current Work Authorization Status?"): a status asked as a basis set
  // reads the country its options name where its own words name none (optionsCountryEntry).
  const found = (category === 'workAuth.status' && basisOptions !== null ? optionsCountryEntry(spec, profile, vocab)
    : null) ?? authorizationEntry(spec, profile, vocab, legal, category === 'workAuth.authorized');
  if ('reason' in found) return none(found.reason);
  const entry = profile.workAuthorization[found.index]!;
  const at = `workAuthorization[${found.index}]`;
  const { fromPosting } = found;
  // jr6 RULES (SR-4): the located country's entry, flagged (a basis set or a right-to-work pair as the posting's).
  const located = found.located === true;
  const flagged = fromPosting || located;
  // A status is never read for a country the question does not name (below), as a basis set or by name.
  const basis = BASIS_CATEGORIES.has(category) && !(category === 'workAuth.status' && fromPosting)
    ? workBasisValue(spec, profile, entry, at, flagged, vocab) : null;
  if (basis !== null) return basis;
  switch (category) {
    // s2 core-gh (decision 11): a text box asked yes or no takes the words (asTyped).
    case 'workAuth.authorized': {
      // 2026-12-12 (review, round 3): how long the right lasts is theirs where they hold an answer for the country.
      // 2026-12-12 (review, round 4): answered where its own wording settles it (termValue).
      if (asked === 'term') return termValue(spec, profile, vocab, entry, at, fromPosting, located);
      // 2026-12-12 (review, round 2): an acknowledgement ("Do you understand that you must be legally authorized to
      // work in the US?") is theirs where they hold the answer it names, as a hand-off's is (oneQuestion).
      if (acknowledges(spec.label)) return unsettled(entry.authorized !== undefined);
      // 2026-12-12 (review, round 4, B): and so one whose label or help instructs the answer ("Do you have the right
      // to work in the UK? If you require a work permit, please answer No."), where they hold any answer for the
      // country. 2026-12-12 (review, round 5): never help that only restates the question ("If you are not currently
      // authorized to work in the U.S., please select No.": AUTHORIZED_RESTATES), naming no other country.
      const helpPlaces = placesNamed(spec.description, vocab);
      const ownHelp = !helpPlaces.ambiguous && helpPlaces.countries.every((country) => country === entry.country);
      if (instructs(spec, false, ownHelp ? AUTHORIZED_RESTATES : undefined)) return unsettled(entryHeld(entry));
      // 2026-12-12 (review, round 3): and so one joined to another requirement ("… and willing to relocate?").
      // 2026-12-12 (review, round 4): answered from its parts where they settle it (joinedValue).
      if (joinedQuestion(spec.label)) {
        return joinedValue(spec, profile, vocab, legal, entry.authorized !== undefined, 'workAuthorization');
      }
      // 2026-12-12 (review, round 3): held without restriction ("without visa restrictions"): their Yes only where the
      // entry states the right is unrestricted (unrestrictedRight); a visa holder's is theirs, in two sentences too.
      if (asked === 'unrestricted' && stated(entry.authorized) === true
        && !unrestrictedRight(entry, citizenOf(profile, entry.country))) return unsettled(true);
      return rightToWorkValue(spec, entry, at, flagged, vocab)
        ?? asTyped(legalAnswer(entry.authorized, `${at}.authorized`, undefined, fromPosting, located), spec);
    }
    // 2026-12-12 (review, round 4): an acknowledgement ("Can you confirm that you are aware this role does not offer
    // sponsorship?") or an instruction for the answer is theirs where they hold the answer it reads; a combined
    // question's instruction only where it directs a No (one that directs a Yes, "… planning to ask for sponsorship in
    // the future should answer Yes", is the combined answer's own Yes).
    case 'workAuth.sponsorshipNow':
      if (acknowledges(spec.label) || instructs(spec)) return unsettled(entry.sponsorshipNow !== undefined);
      return asTyped(legalAnswer(entry.sponsorshipNow, `${at}.sponsorshipNow`, undefined, fromPosting, located), spec);
    case 'workAuth.sponsorshipFuture':
      if (acknowledges(spec.label) || instructs(spec)) return unsettled(entry.sponsorshipFuture !== undefined);
      return asTyped(legalAnswer(entry.sponsorshipFuture, `${at}.sponsorshipFuture`, undefined, fromPosting, located),
        spec);
    case 'workAuth.sponsorship':
      if (acknowledges(spec.label) || instructs(spec, true)) {
        return unsettled(anyHeld([entry.sponsorshipNow, entry.sponsorshipFuture]));
      }
      return asTyped(legalAnswer(combinedSponsorship(entry.sponsorshipNow, entry.sponsorshipFuture), at,
        'legal.sponsorship-combined', fromPosting, located), spec);
    case 'workAuth.status': {
      const status = entry.status;
      if (status === undefined) return none('legal-not-in-profile');
      // A status is written by name, never read for a country the question does not name.
      if (fromPosting) return none('work-auth-country-unknown');
      if (status.kind === 'decline') {
        return value({ origin: byRule('legal.decline', `${at}.status`), confidence: VALUE_EXPLICIT,
          choice: { intended: intendedDecline('generic'), domain: 'generic' } });
      }
      const text = WORK_STATUS_TEXT[status.value];
      if (text === undefined) return none('legal-not-in-profile');
      return value({ origin: fromProfile(`${at}.status`), confidence: VALUE_EXPLICIT, text,
        choice: { intended: { kind: 'text', text }, domain: 'generic' } });
    }
    // jr6 RULES (WD-30): OPT or CPT to begin or continue employment.
    case 'workAuth.opt':
      return asTyped(optValue(entry, at, flagged), spec);
    default:
      return none('legal-not-in-profile');
  }
}

// ── 2026-12-12 (the owner: "EEO, or profile details information should be deterministic (not using AI), AI is used
// for only matching"): a question the rules hand over, answered where the person's own answers settle it ─────────────

/** A condition on the answer ("If not, …", "otherwise"): its Yes is no one answer of the person's. */
const NOT_ONE_QUESTION = /\bif\s+(?:not|no|so|yes)\b|\botherwise\b/;
/** An option of a yes or no question ("Yes", "No", "Yes, I am", "No - I will need sponsorship"). */
const YES_NO_OPTION = /^(?:yes|no|y|n)\b/;
/** 2026-12-12 (review C1): a dotted abbreviation ("U.S.", "e.g."), read as one word; and a sentence ended before more of
 *  the label. */
const DOTTED_ABBREVIATION = /\b(?:[A-Za-z]\.){2,}/g;
const SENTENCE_THEN_MORE = /[.!;:]\s+\S/;
/** 2026-12-12 (review, round 3): each sentence end before more of the label (questionSentence). */
const SENTENCE_ENDS = /[.!;:]\s+(?=\S)/g;
/** 2026-12-12 (review, round 3): a second requirement joined by "and" ("Are you authorized to work in the US without
 *  sponsorship and willing to relocate to Austin, TX?", "Are you 18 years of age or older and authorized to work …?"):
 *  the person's answer to one is no answer to both. Never the joined sponsorship clause itself ("… and do not require
 *  sponsorship", "… and will not require sponsorship now or in the future", "… and without the need for sponsorship"),
 *  a time ("now and in the future") or an age ("18 and over"). 2026-12-12 (review, round 4, G): "and over" ("and
 *  older", "and above", "and up") is an age's own only right after it ("18 and over", "18 years of age and older"),
 *  never after another requirement ("… authorized to work in the United States and over the age of 18?"). */
const JOINED_AND = /\band\b(?!\s+(?:in\s+(?:the\s+)?)?(?:future|later|going\s+forward)\b)(?!(?<=\b(?:\d{1,2}|eighteen|one|years|age|old)\s+and)\s+(?:older|over|above|up)\b)(?!\s+(?:(?:do|does|will|would|shall|also)\s+)?(?:not|never|dont|wont|doesnt|no\s+longer)\s+(?:\w+\s+){0,6}?(?:need|require)\w*(?:\s+\w+){0,4}?\s+sponsor)(?!\s+(?:without|no)\b(?:\s+\w+){0,5}?\s+sponsor)/;
/** 2026-12-12 (review, round 4): each "and" that joins another requirement (joinedParts). */
const JOINED_AND_EACH = new RegExp(JOINED_AND.source, 'g');
/** 2026-12-12 (review, round 3): an "and" that joins no other requirement: in a country's name ("Trinidad and Tobago",
 *  "Bosnia and Herzegovina"), between two words for the one right ("live and work", "work and reside", "authorized
 *  and eligible to work"), or before the right the age of majority gives (jr6 RULES WD-12: "Are you at least the age
 *  of majority … and have the right to contract in your own name?"). 2026-12-15 (the owner's Greenhouse screenshot:
 *  "Do you have unlimited and unrestricted authorization to work in the United States …?", left unanswered): or between
 *  two words for how full the one right is ("unlimited and unrestricted", "full and unconditional"). Later that day
 *  (the owner's Greenhouse report, countriesAsAlternatives): or the "and" of "and/or" ("in the US and/or Canada").
 *  2026-12-16 (§65, the I-9's "documentation establishing your identity and eligibility to be legally employed"): or
 *  the identity and the eligibility one document proves. */
const AND_OF_ONE = /(?<=\b(?:trinidad|bosnia|antigua|kitts|tome|turks|vincent|britain|england)\s)and\s(?=(?:the\s)?(?:tobago|herzegovina|barbuda|nevis|principe|caicos|grenadines|northern\sireland|wales)\b)|(?<=\b(?:live|living|reside|residing|stay|remain)\s)and\s(?=work\b)|(?<=\bwork\s)and\s(?=(?:live|reside|stay|remain)\b)|(?<=\b(?:authori[sz]ed|eligible|entitled|permitted|able|allowed)\s)and\s(?=(?:legally\s)?(?:authori[sz]ed|eligible|entitled|permitted|able|allowed)\sto\b)|\band\s(?=(?:have|has|having)\s(?:the\s)?(?:legal\s)?(?:right|capacity)\sto\s(?:enter\s(?:into\s)?)?contracts?\b)|(?<=\b(?:unlimited|unrestricted|full|unconditional|permanent|indefinite)\s)and\s(?=(?:unlimited|unrestricted|full|unconditional|permanent|indefinite)\b)|\band\s(?=or\s)|(?<=\bidentity\s)and\s(?=(?:(?:employment|work)\s)?(?:eligibility|authori[sz]ation)\b)/g;

/** 2026-12-12 (review, round 3): whether a question's words join another requirement by "and" (JOINED_AND), past an
 *  "and" that joins none (AND_OF_ONE). */
const joinsAnother = (words: string) => JOINED_AND.test(words.replace(AND_OF_ONE, ''));
/** A place or a date of birth, or a national or ethnic origin: no citizenship answers it. */
const NOT_CITIZENSHIP = /\bbirth\w*|\bborn\b|\b(?:national|ethnic)\s+origin\b/;
/** The kinds whose own decline option a decline may choose (the matcher). */
const DECLINE_KINDS: ReadonlySet<FieldKind> = new Set<FieldKind>(['select', 'radio', 'combobox']);
/** The hand-offs answered from the person's yes or no answers alone (handOffValue). */
const YES_NO_CAUSES: ReadonlySet<NeedsUserCause> = new Set<NeedsUserCause>(['authorization-and-sponsorship',
  'work-permit', 'unclear-time', 'age']);

/** 2026-12-12 (review, round 5): how a field takes a hand-off's yes or no (takesYesNo): as one ('yes-no'), as one of a
 *  list of several Yes and No answers ('several'), or not at all ('none'). */
type YesNoTaken = 'yes-no' | 'several' | 'none';
/** 2026-12-12 (review, round 5): an option that leads with a Yes. */
const YES_OPTION = /^(?:yes|y)\b/;

/** Whether the field takes a yes or no: a lone box, a text box asked as yes or no (asTyped), or a list whose every
 *  option it may choose starts with a Yes or a No. 2026-12-12 (review E1): a paragraph box asked as yes or no too.
 *  2026-12-12 (review, round 2): what leads the question set aside (asksYesNo). 2026-12-12 (review, round 3): a decline
 *  beside the Yes and the No ("Yes" / "No" / "Prefer not to say") is no answer of its own: the matcher chooses the Yes or
 *  the No for a settled answer, and the decline for a declined one (declineOf). 2026-12-12 (review, round 5): a list
 *  only as a plain pair, one Yes and one No (an "N/A" beside them is no answer of its own either); in a longer list each
 *  Yes and each No means something of its own (Ashby's "Yes - … as a Citizen or US Permanent Resident" / "Yes - … via a
 *  non-immigrant visa" / "No - I am not currently authorized to work in the US", UKG's "Yes - Without sponsorship" /
 *  "Yes - Sponsorship needed now" / "Yes - Future sponsorship needed" / "No"), which no one yes or no of the person's
 *  chooses ('several'). */
function takesYesNo(spec: FieldSpec, vocab: Vocab): YesNoTaken {
  if (spec.kind === 'checkbox') return 'yes-no';
  if (TYPED_KINDS.has(spec.kind)) return asksYesNo(spec.label) ? 'yes-no' : 'none';
  if (spec.options === 'lazy') return 'none';
  const read = prepareOptions(spec.options, 'generic', vocab).list
    .filter((option) => !option.unusable && !option.placeholder && !option.decline)
    .map((option) => ({ key: normalize(option.clean, 'label').key, exclusive: option.exclusive }));
  if (read.length < 2 || !read.every(({ key }) => YES_NO_OPTION.test(key))) return 'none';
  const answers = read.filter(({ exclusive }) => !exclusive);
  return answers.length === 2 && answers.filter(({ key }) => YES_OPTION.test(key)).length === 1 ? 'yes-no'
    : 'several';
}

/** A label's words as the rules read them: its text, then its parentheticals. */
function labelWords(label: string): string {
  const read = normalize(label, 'label');
  return [read.key, ...read.qualifiers.map((qualifier) => qualifier.tokens.join(' '))].join(' ');
}

/** 2026-12-12 (review, round 3): help text that speaks to the person's answer ("Answer for your status at this time.",
 *  "Select Yes if …") or says what the question means ("We mean today, not in the future."). 2026-12-12 (review, round
 *  4): or that is short ("Current status only.", "Under 21 in some states.": HELP_WORDS words at most) or has no verb
 *  ("i.e., without visa restrictions"): helpQualifies. A company's own statement ("We do not sponsor visas at this
 *  time.") does none of these. HELP_NAMES: a time, an age, a permit, sponsorship, a status or a restriction, which help
 *  that qualifies the question reads in it (helpReads); "full-time" names no time. 2026-12-12 (review, round 4): a time
 *  in other words too ("(at the moment)", "at this point", "as of the application date", "within a year"). */
const HELP_SPEAKS = /\b(?:you|your|yours|yourself|answer\w*|select\w*|indicate\w*|respond\w*|response|only|if|mean|means|meant|refers?|referring|question|asks?|asked|asking)\b/;
const HELP_NAMES = /\b(?:now|currently|current|presently|present|today|future|later|moments?|point|stage|dates?|days?|weeks?|months?|years?|period|immediate\w*|soon|yet|still|anymore|ongoing|upcoming|next|until|duration|expir\w*|extend\w*|extensions?|renew\w*|transfer\w*|sponsor\w*|visas?|permits?|restrict\w*|limit\w*|condition\w*|status|citizen\w*|residen\w*|nationalit\w*|immigra\w*|opt|cpt|ead|stem|h\s?1\s?b|green\s+cards?|daca|tps|asyl\w*|refugees?|temporar\w*|permanent\w*|ever|before|previously|past|ages?|aged|minors?|older|younger|majority|birth\w*|\d{1,3}|eighteen|nineteen|twenty)\b|(?<!\b(?:full|part)\s)\btimes?\b/;
const HELP_VERB = /\b(?:is|are|am|was|were|be|been|being|do|does|did|have|has|had|will|would|can|could|may|might|must|shall|should|needs?|requires?|offers?|sponsors?|provides?|supports?|accepts?|considers?|hires?|apply|applies)\b/;
const HELP_WORDS = 6;

/** 2026-12-12 (review, round 4): whether help text's words qualify the question (HELP_SPEAKS, a few words, no verb). */
function helpQualifies(words: string): boolean {
  return HELP_SPEAKS.test(words) || words.split(/\s+/).length <= HELP_WORDS || !HELP_VERB.test(words);
}

/** 2026-12-12 (review, round 6): an answer help text names without directing it (helpReads): what an answer leads to
 *  ("If you select No, you will not be able to continue.", "If you answer yes, we will verify your eligibility with
 *  E-Verify.") or the form's own Yes/No pair ("Please select Yes/No.", "Answer Yes / No"). */
const ANSWER_NAMED = new RegExp(String.raw`\bif\syou\s${ANSWER_VERB}\s(?:with\s)?(?:an?\s)?(?:yes|no)\b|\b${ANSWER_VERB}\s(?:with\s)?(?:an?\s)?(?:yes|no)\s(?:(?:or|and)\s)?(?:yes|no)\b`, 'g');
/** 2026-12-12 (review, round 7): where help text's parts end, read apart before their words lose their marks
 *  (helpReads): a sentence end or a line break ("Individuals on F-1 OPT should choose No. No exceptions will be
 *  made."), a comma or a dash ("TN holders should select No, no exceptions."). A Yes/No pair is two answers with
 *  nothing but a space, a slash, "or" or "and" between them. */
const HELP_PART_END = /[.!?;,\r\n\u2013\u2014]|\s-\s/;

/** 2026-12-12 (review, round 4): whether a hand-off's help text reads its question (`question`, its words): help that
 *  qualifies it (helpQualifies) and names a time, an age, a permit, sponsorship, a status or a restriction
 *  (HELP_NAMES). Help that repeats the question reads nothing more. 2026-12-12 (review, round 5): and help that
 *  directs an answer, in any verb and whatever it names (ANSWER_NO, ANSWER_YES: "Individuals on F-1 OPT should choose
 *  No.", "Candidates on a TN or E-3 visa should mark No.", "TN holders must check No."): the person's answer is then
 *  no answer to the question so instructed. 2026-12-12 (review, round 6): only an answer it directs, never one it
 *  names (ANSWER_NAMED). 2026-12-12 (review, round 7): named within one part of the help (HELP_PART_END), never across
 *  a sentence end: "should choose No. No exceptions will be made." still directs a No. */
function helpReads(description: string, question: string): boolean {
  const help = labelWords(description).trim();
  if (help === '' || question.includes(help)) return false;
  const directs = description.split(HELP_PART_END).map((part) => labelWords(part).replace(ANSWER_NAMED, ' ')).join(' ');
  return ANSWER_NO.test(directs) || ANSWER_YES.test(directs) || (HELP_NAMES.test(help) && helpQualifies(help));
}

/** 2026-12-12 (review, round 4): the asides a hand-off's question may hold and still be read (handOffKey), each a
 *  parenthetical's normalized words. VISA_LIST: the sponsorship it means, by its visas ("(e.g., H-1B, TN)", "(such as
 *  an employment visa)"); never OPT, CPT, an EAD or a student visa, which name a status. TIME_ASIDE: both times ("(now
 *  or in the future)"). FORM_ASIDE: the form's own words ("(required)", "(Yes/No)"). */
const VISA_NAMED = String.raw`(?:h\s?1\s?b1?(?:\s(?:visa|transfer|status))?|tn(?:\s(?:visa|status))?|l\s?1[ab]?|e\s?[23]|o\s?1|h\s?2b|green\scard|(?:employment|work|employer\ssponsored|employment\sbased)\svisas?|visas?(?:\s(?:status|sponsorship|transfer))?)`;
const VISA_LIST = new RegExp(String.raw`^(?:(?:eg|e\sg|ie|i\se|such\sas|for\sexample|for\sinstance|including|like)\s)?(?:an?\s)?${VISA_NAMED}(?:\s(?:(?:or|and)\s)?(?:an?\s)?${VISA_NAMED}){0,7}(?:\s(?:etc|and\sothers|or\sothers|or\ssimilar))?$`);
const TIME_ASIDE = /^(?:(?:either|both)\s)?(?:now|currently|presently)\s(?:or|and)\s(?:(?:in\s(?:the\s)?)?future|later|going\sforward|at\sany\s(?:time|point)(?:\sin\s(?:the\s)?future)?)$/;
const FORM_ASIDE = /^(?:required|optional|yes\s(?:or\s)?no|y\s(?:or\s)?n)$/;
/** 2026-12-15 (the owner's COCC report): the I-9 notice after a without-sponsorship question ("(Candidates for
 *  employment in the United States, in compliance with federal law, will be required to verify identity and eligibility
 *  to work in the United States and to complete the required employment eligibility verification document form upon
 *  hire.)"): what every hire shows, no part of the question asked; never one that names a sponsorship, a visa, a status,
 *  a condition or an answer besides. */
const I9_ASIDE = /^(?!.*\b(?:sponsor\w*|visas?|opt|cpt|stem|h\s?1\s?b|tn|e\s?3|green\scard|citizens?|residents?|answer|select|choose|check|mark|if|unless|only|except)\b)(?:.*\b(?:verify|verification\sof|confirm)\s(?:(?:your|their|the)\s)?identity\sand\s(?:(?:employment|work)\s)?eligibility\b|.*\bemployment\seligibility\sverification\b|.*\bform\si\s?9\b|.*\bi\s?9\s(?:form|verification|documentation)\b)/;
/** 2026-12-12 (review, round 4): what may follow a hand-off's question mark besides one harmless parenthetical:
 *  FORM_TRAILER, the form's own ask ("Please select one.", "Answer Yes or No."); MINORS_PERMIT, an age line's own
 *  statement ("Applicants under 18 must have a work permit."). */
const FORM_TRAILER = /^(?:please\s)?(?:select|choose|answer|pick|check|mark)\s(?:one|yes\sor\sno|one\soption|an\soption)$|^(?:required|optional)$/;
const MINORS_PERMIT = new RegExp(String.raw`^(?:all\s)?(?:applicants|candidates|minors|individuals|persons|people|employees|workers|those|anyone)(?:\s(?:who\sare\s)?under\s(?:the\sage\sof\s)?(?:18|eighteen)${AGE_YEARS})?\s(?:must|should|need\sto|needs\sto|have\sto|has\sto|will\sneed\sto|are\srequired\sto|is\srequired\sto|will\sbe\srequired\sto)\s(?:have|hold|provide|obtain|present|submit|show)\s(?:an?\s)?(?:valid\s)?work(?:ing)?\spermits?(?:\s(?:before|prior\sto)\s(?:starting|start|beginning|employment|work|hire|their\sfirst\sday))?$`);

/** 2026-12-12 (review, round 4): a hand-off's question as a template reads it (templateOf): its normalized words
 *  without what leads it (withoutLead) or its harmless asides, whether the label asks it with a question mark, and
 *  whether an aside named both times. */
interface HandOffKey {
  key: string;
  asked: boolean;
  times: boolean;
}

/**
 * 2026-12-12 (review, round 4; three rounds of refusal patterns had not converged): a hand-off's question as one
 * sentence a template may read whole, or null where anything else stands in the label: a second question mark, a
 * bracket, a sentence before the question, a parenthetical other than `asides`, more after the question mark than one
 * such parenthetical or a known trailer (`trailers`), or help text that reads its time, age, permit, sponsorship, status
 * or restriction (helpReads) and is no such aside itself. A label with no question mark is read up to its full stop ("I
 * am authorized to work in the US and do not require sponsorship.").
 */
function handOffKey(spec: FieldSpec, asides: readonly RegExp[], trailers: readonly RegExp[] = [FORM_TRAILER]):
  HandOffKey | null {
  const label = withoutLead(spec.label).trim();
  const end = label.indexOf('?');
  if (/[[\]]/.test(label) || (end >= 0 && label.indexOf('?', end + 1) >= 0)) return null;
  let stop = end < 0 ? label.length : end;
  while (end < 0 && stop > 0 && /[\s.!]/.test(label[stop - 1]!)) stop -= 1;
  let times = false;
  const harmless = (text: string): boolean => {
    const key = normalize(text, 'label').key;
    const read = asides.some((aside) => aside.test(key));
    if (read && TIME_ASIDE.test(key)) times = true;
    return read;
  };
  let read = true;
  const question = label.slice(0, stop).replace(/\(([^()]*)\)/g, (_aside, inner: string) => {
    read = read && harmless(inner);
    return ' ';
  });
  if (!read || /[()]/.test(question) || SENTENCE_THEN_MORE.test(maskAsides(question))) return null;
  const rest = end < 0 ? '' : label.slice(end + 1).replace(/\*/g, ' ').trim();
  const enclosed = /^\(([^()]*)\)\s*[.!]?$/.exec(rest);
  if (rest !== '' && (enclosed !== null ? !harmless(enclosed[1]!)
    : !trailers.some((trailer) => trailer.test(normalize(rest, 'label').key)))) return null;
  const key = normalize(question, 'label').key;
  // Help text that is itself a harmless aside ("(now or in the future)") reads as that aside does.
  const help = /^\s*\(([^()]*)\)\s*[.!]?\s*$/.exec(spec.description)?.[1] ?? spec.description;
  if (key === '' || (helpReads(spec.description, key) && !harmless(help))) return null;
  return { key, asked: end >= 0, times };
}

/** 2026-12-12 (review, round 4): the one country a template's place names in full ("the United States", "the U.S.",
 *  "Canada"), as its ISO alpha-2 code; null for a region, a city, a name a country shares with a region ("Georgia"),
 *  several places, or more words than the country's. A short form counts only in capitals in `raw` (phraseAt). */
function countryAt(words: string, raw: string, vocab: Vocab): string | null {
  const tokens = normalize(words, 'country').core;
  if (tokens.length === 0) return null;
  const found = phraseAt(vocab.phrases('country'), tokens, 0, raw);
  if (found.id === null || found.length !== tokens.length) return null;
  if (phraseAt(vocab.phrases('region'), tokens, 0, raw).length >= found.length) return null;
  const entity = vocab.entity(found.id);
  return entity?.kind === 'country' ? entity.alpha2 : null;
}

/** 2026-12-12 (review, round 4): the first of `templates` that reads the whole question (handOffKey), or null. One with
 *  no opening of its own ("Authorized to work in the US without sponsorship?", "Under 18?") reads only a question asked
 *  with a question mark; the one place it names must be a country (countryAt). */
function templateOf(asked: HandOffKey, raw: string, templates: readonly RegExp[], vocab: Vocab):
  RegExpExecArray | null {
  for (const template of templates) {
    const found = template.exec(asked.key);
    if (found === null || (found.groups?.opener === undefined && !asked.asked)) continue;
    const places = [found.groups?.place, found.groups?.adj].filter((place): place is string => place !== undefined);
    if (places.length > 1 || places.some((place) => countryAt(place, raw, vocab) === null)) continue;
    return found;
  }
  return null;
}

/** 2026-12-12 (review, round 4): sponsorship as the templates name it ("sponsorship", "visa sponsorship", "employer
 *  sponsorship", "an employer-sponsored visa", "a visa sponsor", "a sponsor"). */
const SPONSORSHIP = String.raw`(?:(?:(?:visa|employer|employment|company|immigration|work|job|h\s?1\s?b|employer\ssponsored|employment\sbased)\s){0,2}sponsorship|(?:an?\s)?(?:employer\s)?sponsor(?:ed)?\svisa|(?:an?\s)?visa\ssponsor(?:ship)?|(?:an?\s)?(?:(?:visa|employer)\s)?sponsor)`;
/** Both times, or any time ("now or in the future", "currently or in the future", "at any time in the future"). */
const BOTH_TIMES = String.raw`(?:\s(?:(?:either|both)\s)?(?:now|currently|presently)\s(?:or|and)\s(?:(?:in\s(?:the\s)?)?future|later|going\sforward|at\sany\s(?:time|point)(?:\sin\s(?:the\s)?future)?)|\sat\sany\s(?:time|point)(?:\sin\s(?:the\s)?future)?)?`;
/** Without sponsorship ("without needing sponsorship", "without the need for visa sponsorship", "without requiring
 *  employer sponsorship", "without any sponsorship"). */
const NO_SPONSORSHIP = String.raw`without\s(?:(?:needing|requiring)\s|(?:(?:the|a|any)\s)?(?:need|requirement|necessity)\s(?:for|of)\s)?(?:any\s)?${SPONSORSHIP}`;
/** "… or (any) other restrictions": the right asked without restriction too (unrestrictedRight). */
const NO_OTHER_RESTRICTION = String.raw`(?<restricted>\sor\s(?:any\s)?(?:other\s)?(?:(?:employment|work|visa|immigration|legal)\s)?(?:restrictions?|limitations?))?`;
/** A need denied ("do not require sponsorship", "will not need visa sponsorship now or in the future", "not in need of
 *  sponsorship"). */
const NEEDS_NONE = String.raw`(?:(?:(?:(?:do|will|would|shall)\s)?(?:not|never)|dont|wont|do\snot\sand\swill\snot|dont\sand\swont)\s(?:now\sor\sin\sthe\sfuture\s)?(?:need|require)|not\sin\sneed\sof)\s(?:any\s)?${SPONSORSHIP}${BOTH_TIMES}`;
/** For the posting's employer ("for us", "for this company"). */
const FOR_US = String.raw`(?:\sfor\s(?:us|this\s(?:company|employer|organi[sz]ation)|our\s(?:company|organi[sz]ation)))?`;
/** An employment the person may accept ("full-time employment", "US employment", "an offer of employment", "a job
 *  offer", "a position", "this job"). */
const EMPLOYMENT = String.raw`(?:(?:an?|this|the)\s)?(?:offer\sof\s)?(?:(?:full|part)\stime\s|paid\s)?(?:(?<adj>us|usa|uk)\s)?(?:employment|work|(?:job|employment)\soffer|job|position|role)`;
/** The rest of a without-sponsorship question after the right: its place, both times, without sponsorship, and other
 *  restrictions. */
const WITHOUT = String.raw`${FOR_US}${IN_PLACE}${BOTH_TIMES}\s${NO_SPONSORSHIP}${NO_OTHER_RESTRICTION}${BOTH_TIMES}`;

/** 2026-12-12 (review, round 4): the wordings a without-sponsorship hand-off settles, each read whole, as the combined
 *  need (both times): asked of the right ("Are you (legally) authorized to work in the US without sponsorship?", "Do you
 *  certify that you are …", with no verb "Authorized to work in the US without sponsorship?"), of the right to (live
 *  and) work, of work one can do or will be able to do ("Will you now and in the future be able to …"), of employment
 *  one may accept ("Can you accept a job offer in the US without sponsorship?"), joined to a need denied ("… and do not
 *  require sponsorship", "… and not in need of sponsorship"), and stated on a lone box ("I am legally authorized to work
 *  in the United States and do not require sponsorship now or in the future"). */
const WITHOUT_SPONSORSHIP_ASKED: readonly RegExp[] = [
  new RegExp(String.raw`^(?<opener>are\syou\s|do\syou\s(?:certify|confirm|attest)\s(?:that\s)?you\sare\s)?${RIGHT_HELD}\s${TO_WORK}${WITHOUT}$`),
  new RegExp(String.raw`^(?<opener>do\syou\shave\s)?${RIGHT_TO_WORK}${WITHOUT}$`),
  new RegExp(String.raw`^(?<opener>(?:can|could)\syou\s)${LAWFULLY}work${WITHOUT}$`),
  new RegExp(String.raw`^(?<opener>(?:will|would)\syou\s(?:(?:now|currently)\s(?:and|or)\sin\sthe\sfuture\s)?be\s)${RIGHT_HELD}\s${TO_WORK}${WITHOUT}$`),
  new RegExp(String.raw`^(?<opener>are\syou\s|(?:will|would)\syou\sbe\s)?${RIGHT_HELD}\sto\saccept\s${EMPLOYMENT}${WITHOUT}$`),
  new RegExp(String.raw`^(?<opener>(?:can|could)\syou\s)${LAWFULLY}accept\s${EMPLOYMENT}${WITHOUT}$`),
  new RegExp(String.raw`^(?<opener>are\syou\s)?${RIGHT_HELD}\s${TO_WORK}${FOR_US}${IN_PLACE}${BOTH_TIMES}\sand\s${NEEDS_NONE}$`),
  new RegExp(String.raw`^(?<opener>i\sam\s|im\s)${RIGHT_HELD}\s${TO_WORK}${FOR_US}${IN_PLACE}${BOTH_TIMES}(?:\sand(?:\si)?|\si)?\s${NEEDS_NONE}$`),
  new RegExp(String.raw`^(?<opener>i\sam\s|im\s)${RIGHT_HELD}\s${TO_WORK}${WITHOUT}$`),
  new RegExp(String.raw`^(?<opener>i\shave\s)${RIGHT_TO_WORK}${FOR_US}${IN_PLACE}${BOTH_TIMES}(?:\sand(?:\si)?|\si)?\s${NEEDS_NONE}$`),
  new RegExp(String.raw`^(?<opener>i\shave\s)${RIGHT_TO_WORK}${WITHOUT}$`),
];
/** 2026-12-12 (review, round 4): the future need alone ("Will you be able to work in the US in the future without
 *  sponsorship?", "… without needing sponsorship in the future", "Will you in the future be able to …"). */
const LATER = String.raw`\sin\s(?:the\s)?future`;
const LATER_WITHOUT_SPONSORSHIP_ASKED: readonly RegExp[] = [
  new RegExp(String.raw`^(?<opener>(?:will|would)\syou\sbe\s)${RIGHT_HELD}\s${TO_WORK}${FOR_US}${IN_PLACE}(?:${LATER}\s${NO_SPONSORSHIP}|\s${NO_SPONSORSHIP}${LATER})$`),
  new RegExp(String.raw`^(?<opener>(?:will|would)\syou\sin\sthe\sfuture\sbe\s)${RIGHT_HELD}\s${TO_WORK}${FOR_US}${IN_PLACE}\s${NO_SPONSORSHIP}$`),
];
/** 2026-12-12 (review, round 4): a plain work permit, needed ("Do you need a work permit to work in Canada?", "Will you
 *  require a work permit for Canada?", "Work permit required?"; a permit of a kind, "a temporary work permit", only a
 *  citizen's or permanent resident's No) or held ("Do you hold a valid work permit for Canada?", "Do you have a work
 *  permit valid for the UK?"). */
const PERMIT_PLACE = String.raw`(?:\s(?:to\s${LAWFULLY}work\s)?(?:in|within|for)\s(?<place>(?:\w+\s){0,4}?\w+))?`;
const PERMIT_NEEDED_ASKED: readonly RegExp[] = [
  new RegExp(String.raw`^(?<opener>(?:do|will|would)\syou\s)?(?:need|require)\s(?:an?\s)?(?:(?<kind>temporary|open|new)\s)?(?:valid\s)?work(?:ing)?\spermit${PERMIT_PLACE}$`),
  new RegExp(String.raw`^work(?:ing)?\spermit\s(?:required|needed)${PERMIT_PLACE}$`),
];
const PERMIT_HELD_ASKED: readonly RegExp[] = [
  new RegExp(String.raw`^(?<opener>(?:do|does)\syou\s)?(?:currently\s)?(?:hold|have|possess)\s(?:an?\s)?(?:(?:valid|current)\s){0,2}(?:(?<adj>us|usa|uk)\s)?work(?:ing)?\spermit(?:\s(?:valid\s)?(?:for|in)\s(?<place>(?:\w+\s){0,4}?\w+))?(?:\sincluding\s(?:but\snot\slimited\sto\s)?(?:an?\s)?(?:ead|employment\sauthori[sz]ation\sdocument))?$`),
];
/** 2026-12-12 (review, round 4): a sponsorship question whose time labelRules cannot read, in a wording that asks
 *  sponsorship at either time ("Do you currently, or will you, require sponsorship to work in the US?", "Will you (now
 *  or in the future) require sponsorship?"): No answers it at any time. */
const UNCLEAR_TIME_ASKED: readonly RegExp[] = [
  new RegExp(String.raw`^(?<opener>(?:will|would)\syou\s|do\syou\s(?:currently|now|presently)\sor\swill\syou\s(?:in\s(?:the\s)?future\s)?)(?:(?:now\sor\sin\sthe\sfuture|at\sany\stime)\s)?(?:need|require)\s(?:any\s)?${SPONSORSHIP}(?:\s(?:to\s${LAWFULLY}work|for\semployment)(?:\s(?:in|within|for)\s(?<place>(?:\w+\s){0,4}?\w+))?)?${BOTH_TIMES}$`),
];
/** 2026-12-12 (review, round 4): the age lines an over-18 answer settles, each its wording read whole: under 18 (the
 *  over-18 answer's opposite), under 21 and 21 or older (only for a person under 18). AGE_18: 18 named, a line the
 *  over-18 answer reads; OTHER_AGE: another age, which a minor's answer reads too. 2026-12-16 (the owner: "A single
 *  tick box, like "I am under 18" ... in this case, should answer. AI or code will match with profile's "Are you 18 or
 *  older?""): each stated too ("I am under 18", "I'm under the age of 18": AGE_OPENER), on a lone box ticked for Yes
 *  and left as it is for No. */
const AGE_OPENER = String.raw`(?<opener>(?:are\syou|i\sam|im)\s)?`;
const AGE_LINES: ReadonlyArray<{ asked: RegExp; answer: (adult: boolean) => boolean | null }> = [
  { asked: new RegExp(String.raw`^${AGE_OPENER}(?:under|younger\sthan|below)\s(?:the\sage\sof\s)?(?:18|eighteen)${AGE_YEARS}$`),
    answer: (adult) => !adult },
  { asked: new RegExp(String.raw`^${AGE_OPENER}(?:under|younger\sthan|below)\s(?:the\sage\sof\s)?(?:21|twenty\sone)${AGE_YEARS}$`),
    answer: (adult) => (adult ? null : true) },
  { asked: new RegExp(String.raw`^${AGE_OPENER}(?:(?:over|at\sleast|older\sthan|above)\s(?:the\sage\sof\s)?(?:21|twenty\sone)${AGE_YEARS}|(?:21|twenty\sone)${AGE_YEARS}\s(?:or|and)\s(?:older|over|above))$`),
    answer: (adult) => (adult ? null : false) },
];
const AGE_18 = /\b(?:18|eighteen)\b/;
/** 2026-12-16 (§62): a label naming 18 or 21, whose lines AGE_LINES reads as before. */
const AGE_18_NAMED = /\b(?:18|eighteen|21|twenty\sone)\b/;
const OTHER_AGE = /\b(?:19|2\d|nineteen|twenty(?:\s+(?:one|two|three|four|five))?)\b/;

/** 2026-12-16 (the owner: "When the question also names another age, like "Are you under 18? (or under 21 in
 *  Alabama)" ... in this case, should answer"): another age line for named places, beside the line asked ("(or under 21
 *  in Alabama)", "(under 19 in Alabama and Nebraska)", "Under 21 in some states.", "(19 in AL & NE; 21 in
 *  Mississippi)"), is set aside and the line asked is answered (withoutPlaceAges). Each of its places is a state's, a
 *  province's or a country's name (onlyPlaces), or places in general (SOME_PLACES); any other condition ("(or under 21
 *  in order to serve alcohol)") stays the person's. PLACE_AGE: where one such age starts. */
const PLACE_AGE = new RegExp(String.raw`(?:or\s)?(?:(?:under|younger\sthan|below|over|at\sleast|older\sthan|above)\s)?(?:the\sage\sof\s)?(?:19|20|21|nineteen|twenty(?:\sone)?)${AGE_YEARS}\sin\s`, 'g');
const SOME_PLACES = /^(?:some|certain|several|other|most|many|a\sfew)\s(?:us\s)?(?:states|jurisdictions|locations|areas|countries|provinces|regions|territories)$/;
/** Words between places' names ("the state of Alabama", "Alabama or Nebraska"; normalize drops "and", "of", "the"). */
const PLACE_JOINERS: ReadonlySet<string> = new Set(['or', 'in', 'state', 'states', 'province', 'provinces']);

/** Whether `words` names places only: each a state's, a province's or a country's name (a short form counts only in
 *  capitals in `raw`: "AL", "NE"), or places in general (SOME_PLACES). */
function onlyPlaces(words: string, raw: string, vocab: Vocab): boolean {
  if (SOME_PLACES.test(words)) return true;
  const tokens = normalize(words, 'country').core;
  let named = 0;
  for (let at = 0; at < tokens.length;) {
    if (PLACE_JOINERS.has(tokens[at]!)) {
      at += 1;
      continue;
    }
    const length = Math.max(phraseAt(vocab.phrases('region'), tokens, at, raw).length,
      phraseAt(vocab.phrases('country'), tokens, at, raw).length);
    if (length === 0) return false;
    at += length;
    named += 1;
  }
  return named > 0;
}

/** Whether an aside's words are only other age lines for named places (PLACE_AGE, onlyPlaces). */
function placeAgeAside(text: string, vocab: Vocab): boolean {
  const key = normalize(text, 'label').key;
  const starts = [...key.matchAll(PLACE_AGE)];
  if (starts[0]?.index !== 0) return false;
  return starts.every((start, index) => onlyPlaces(
    key.slice(start.index + start[0].length, starts[index + 1]?.index ?? key.length).trim(), text, vocab));
}

/** The field as its age line reads it, with its place-age asides set aside (placeAgeAside): a parenthetical in its
 *  label, what follows its question mark, and its help text whole. */
function withoutPlaceAges(spec: FieldSpec, vocab: Vocab): FieldSpec {
  let label = spec.label.replace(/\(([^()]*)\)/g, (aside, inner: string) => (placeAgeAside(inner, vocab) ? ' ' : aside));
  const end = label.indexOf('?');
  if (end >= 0 && placeAgeAside(label.slice(end + 1), vocab)) label = label.slice(0, end + 1);
  const help = /^\s*\(([^()]*)\)\s*[.!]?\s*$/.exec(spec.description)?.[1] ?? spec.description;
  return { ...spec, label, description: placeAgeAside(help, vocab) ? '' : spec.description };
}

/** 2026-12-12 (review C1; review, round 2; review, round 3): whether a label is one yes or no question, as
 *  kindMismatchValue types it: one question mark at most, no condition ("If not, …"), asked as yes or no (asksYesNo),
 *  no acknowledgement (acknowledges), and no sentence ended before it (a dotted "U.S." or "e.g." is a word). */
function isOneQuestion(spec: FieldSpec): boolean {
  const label = withoutLead(spec.label);
  const end = label.lastIndexOf('?');
  const question = end < 0 ? label : label.slice(0, end);
  return (spec.label.match(/\?/g)?.length ?? 0) <= 1 && !NOT_ONE_QUESTION.test(labelWords(spec.label))
    && asksYesNo(spec.label) && !acknowledges(spec.label)
    && !SENTENCE_THEN_MORE.test(question.replace(DOTTED_ABBREVIATION, 'X'));
}

/** 2026-12-12 (review, round 2): a follow-up's own words that ask more than a yes or no: a wh-question ("how many
 *  months …", "please indicate which …"), or a request for details ("please explain", "provide details"). "Please
 *  confirm whether …" asks a yes or no. 2026-12-12 (review, round 3): so does "please tell us whether …", "please
 *  specify whether …", "tell us if …": a request whose object is whether, if or that. 2026-12-12 (review, round 4):
 *  and "please explain whether …", "describe if …" anywhere in it; details asked still ask more. */
const ASKS_MORE = /^(?:(?:please|kindly)\s+)?(?:(?:also\s+)?(?:indicate|state|tell\s+us|let\s+us\s+know|confirm|select|answer|note|share|specify)\s+)?(?:how|what|which|when|where|why|who|whom|whose)\b|^(?:(?:please|kindly)\s+)?(?:also\s+)?(?:explain|describe|list|provide|specify|enter|elaborate|give|share|detail|tell)\b(?!\s+(?:us\s+|me\s+)?(?:whether|if|that)\b)|\bdetails?\b|\b(?:explain\w*|describe|elaborate)\b(?!\s+(?:to\s+)?(?:us\s+|me\s+)?(?:whether|if|that)\b)/;

/** 2026-12-12 (review C3, E1): a follow-up (conditional.ts conditionOf) whose own question, after its condition, asks
 *  more than a yes or no ("If no, how many months is your current work authorization valid for?", "If yes, please
 *  explain"): no yes or no of the person's answers it, and the plan holds it until the answer above is the one it
 *  follows. 2026-12-12 (review, round 2): read by what it asks (ASKS_MORE), not by its first word: "If no, please
 *  confirm whether you will require sponsorship" asks a yes or no, which a hand-off's template leaves to the person
 *  where they hold the answer. */
function followUpAsksMore(label: string): boolean {
  if (conditionOf(label) === null) return false;
  const comma = label.indexOf(',');
  const own = comma < 0 ? label.replace(/^\s*if\s+(?:yes|no|so)\b/i, '') : label.slice(comma + 1);
  return ASKS_MORE.test(normalize(own, 'label').key);
}

/** The entry a work-authorization question reads (authorizationEntry), or why there is none. */
function entryAsked(spec: FieldSpec, profile: Profile, vocab: Vocab, legal: LegalContext):
  { entry: WorkAuthorization; at: string; fromPosting: boolean; located: boolean }
  | { reason: 'work-auth-country-unknown' | 'legal-not-in-profile' } {
  const found = authorizationEntry(spec, profile, vocab, legal);
  if ('reason' in found) return found;
  return { entry: profile.workAuthorization[found.index]!, at: `workAuthorization[${found.index}]`,
    fromPosting: found.fromPosting, located: found.located === true };
}

/** An explicit yes or no of the person's own, or null. */
const stated = (answer: Explicit<boolean> | undefined): boolean | null => answer?.kind === 'value' ? answer.value : null;

/** The person's answers a hand-off reads: each explicit, declined, or absent. */
type HeldAnswers = ReadonlyArray<Explicit<unknown> | undefined>;
const anyHeld = (answers: HeldAnswers) => answers.some((answer) => answer !== undefined);
const allHeld = (answers: HeldAnswers) => answers.every((answer) => answer !== undefined);

/** 2026-12-12 (review C3, E1; the owner: "the AI never guesses over an answer the profile holds"): a hand-off the
 *  person's own answers do not settle. Theirs where they hold an answer it reads (low-confidence: no gap TailorIT's AI
 *  answers), else as before (legal-not-in-profile: TailorIT's AI's guess under the `all` scope, where they let it). */
function unsettled(held: boolean): ValueResult {
  return held ? none('low-confidence', true, true) : none('legal-not-in-profile');
}

/** A hand-off's yes or no from the person's own answers: on a field that takes one (takesYesNo), that answer; on one
 *  that does not, theirs (format-unsupported). 2026-12-12 (review, round 5): on a list of several Yes and No answers,
 *  theirs as an answer they hold that does not settle it (low-confidence). */
const settledAs = (result: ValueResult, takes: YesNoTaken): ValueResult => (takes === 'yes-no' ? result
  : none(takes === 'several' ? 'low-confidence' : 'format-unsupported', true, true));

/** 2026-12-12 (review C4): the first declined answer a hand-off reads (each with its profile path), where the others do
 *  not settle it: on a list, the decline (its decline option, else decline-option-missing: the matcher); on any other
 *  field, theirs (decline-option-missing). Never TailorIT's AI's guess. Null when none is declined. */
function declineOf(spec: FieldSpec, answers: ReadonlyArray<readonly [Explicit<unknown> | undefined, string]>,
  fromPosting = false, located = false): ValueResult | null {
  const at = answers.find(([answer]) => answer?.kind === 'decline')?.[1];
  if (at === undefined) return null;
  return DECLINE_KINDS.has(spec.kind) ? legalAnswer({ kind: 'decline' }, at, undefined, fromPosting, located)
    : none('decline-option-missing', true, true);
}

/** "Are you authorized to work in the US without sponsorship?": Yes when the person is authorized and needs no
 *  sponsorship at the time asked, No when they are not authorized or need it. 2026-12-12 (review C1, C4): any other
 *  wording is theirs where they hold an answer it may read; a declined answer it reads, where the others do not settle
 *  it, is the decline. 2026-12-12 (review, round 3): asked without other restrictions too ("… without sponsorship or
 *  other restrictions?"), a Yes only where the entry states the right is unrestricted (unrestrictedRight). 2026-12-12
 *  (review, round 4; three rounds of refusal patterns had not converged): settled only for a wording a template reads
 *  whole (WITHOUT_SPONSORSHIP_ASKED, the combined need; LATER_WITHOUT_SPONSORSHIP_ASKED, the future need, where a
 *  person not authorized now is theirs), with nothing beside it but a harmless aside and no help text that reads it
 *  (handOffKey). */
function withoutSponsorshipValue(spec: FieldSpec, takes: YesNoTaken, profile: Profile, vocab: Vocab,
  legal: LegalContext, unrestricted = false): ValueResult {
  const asked = entryAsked(spec, profile, vocab, legal);
  if ('reason' in asked) return none(asked.reason);
  const { entry, at, fromPosting, located } = asked;
  // 2026-12-17 (the owner's screenshot, "This also should be answered": "Are you either a US Citizen OR a Legal
  // resident/Green card Holder, and able to work in the US without sponsorship?"): the person's status joined to the
  // right held without sponsorship, answered from its parts (joinedValue, statusPart).
  if (joinedQuestion(spec.label) && (joinedParts(spec.label)?.some((part) => STATUS_PART.test(part)) ?? false)) {
    return settledAs(joinedValue(spec, profile, vocab, legal, entryHeld(entry), 'workAuthorization'), takes);
  }
  const question = handOffKey(spec, [VISA_LIST, TIME_ASIDE, FORM_ASIDE, I9_ASIDE]);
  const both = question === null ? null : templateOf(question, spec.label, WITHOUT_SPONSORSHIP_ASKED, vocab);
  const later = question === null || both !== null || question.times ? null
    : templateOf(question, spec.label, LATER_WITHOUT_SPONSORSHIP_ASKED, vocab);
  const found = both ?? later;
  if (found === null) return unsettled(anyHeld([entry.authorized, entry.sponsorshipNow, entry.sponsorshipFuture]));
  const need = later !== null ? entry.sponsorshipFuture
    : combinedSponsorship(entry.sponsorshipNow, entry.sponsorshipFuture);
  const needAt = later !== null ? `${at}.sponsorshipFuture` : at;
  const authorized = stated(entry.authorized);
  const needed = stated(need);
  const answer = needed === true || (authorized === false && later === null) ? false
    : authorized === true && needed === false ? true : null;
  if (answer === true && (unrestricted || found.groups?.restricted !== undefined)
    && !unrestrictedRight(entry, citizenOf(profile, entry.country))) return unsettled(true);
  if (answer !== null) {
    return settledAs(asTyped(legalAnswer({ kind: 'value', value: answer }, at, 'legal.authorized-without-sponsorship',
      fromPosting, located), spec), takes);
  }
  return declineOf(spec, [[entry.authorized, `${at}.authorized`], [need, needAt]], fromPosting, located)
    ?? unsettled(allHeld([entry.authorized, need]));
}

/** A work or residence permit: needed (Yes for a person not authorized, No for a citizen or permanent resident who is
 *  not denied it) or held (No for a person not authorized, Yes for an authorized one on a work visa). 2026-12-12 (review
 *  C1, C4): any other wording is theirs where they hold an answer it may read; a declined answer it reads, where the
 *  others do not settle it, is the decline. 2026-12-12 (review, round 4): settled only for a plain permit in a wording
 *  a template reads whole (PERMIT_NEEDED_ASKED, PERMIT_HELD_ASKED, handOffKey): a permit of a kind ("an open work
 *  permit", "LMIA-based", "(Open work permits only)") is theirs, but for a citizen's or permanent resident's No to one
 *  needed. 2026-12-12 (review, round 5): theirs wherever they hold either answer it reads, as before round 4
 *  (anyHeld); and a new permit is a plain one (Yes for a person not authorized, No for a citizen or permanent
 *  resident, theirs for a visa holder, who may need one). */
function permitValue(spec: FieldSpec, takes: YesNoTaken, profile: Profile, vocab: Vocab, legal: LegalContext):
  ValueResult {
  const asked = entryAsked(spec, profile, vocab, legal);
  if ('reason' in asked) return none(asked.reason);
  const { entry, at, fromPosting, located } = asked;
  const question = handOffKey(spec, [FORM_ASIDE]);
  const needed = question === null ? null : templateOf(question, spec.label, PERMIT_NEEDED_ASKED, vocab);
  const held = question === null || needed !== null ? null
    : templateOf(question, spec.label, PERMIT_HELD_ASKED, vocab);
  if (needed === null && held === null) return unsettled(anyHeld([entry.authorized, entry.status]));
  const authorized = stated(entry.authorized);
  const status = entry.status?.kind === 'value' ? entry.status.value : null;
  const permanent = status === 'citizen' || status === 'permanent-resident';
  const kind = needed?.groups?.kind;
  const plain = kind === undefined || kind === 'new';
  const answer = needed !== null
    ? authorized === false ? (plain ? true : null) : permanent ? false : null
    : authorized === false ? false : authorized === true && status === 'work-visa' ? true : null;
  if (answer !== null) {
    return settledAs(asTyped(legalAnswer({ kind: 'value', value: answer }, at, 'legal.work-permit', fromPosting,
      located), spec), takes);
  }
  return declineOf(spec, [[entry.authorized, `${at}.authorized`], [entry.status, `${at}.status`]], fromPosting, located)
    ?? unsettled((plain ? allHeld : anyHeld)([entry.authorized, entry.status]));
}

/** A sponsorship question whose time cannot be read: No when the person needs none now nor later, whatever the time.
 *  The past tense reads no answer the person holds. 2026-12-12 (review C3, C4): any other is theirs where they hold
 *  either answer (which one it reads cannot be told); a declined one is the decline. 2026-12-12 (review, round 4):
 *  settled only for a wording a template reads whole (UNCLEAR_TIME_ASKED, handOffKey): "Are you currently located in
 *  the US, and will you require sponsorship?" asks two things, and is theirs. */
function unclearTimeValue(spec: FieldSpec, takes: YesNoTaken, profile: Profile, vocab: Vocab, legal: LegalContext):
  ValueResult {
  const asked = entryAsked(spec, profile, vocab, legal);
  if ('reason' in asked) return none(asked.reason);
  const { entry, at, fromPosting, located } = asked;
  const answers = [entry.sponsorshipNow, entry.sponsorshipFuture];
  const question = handOffKey(spec, [VISA_LIST, TIME_ASIDE, FORM_ASIDE, I9_ASIDE]);
  // The past tense alone reads no answer of theirs; joined to a need ("Have you been sponsored before, and will you
  // require sponsorship?"), it is theirs where they hold either answer. 2026-12-12 (review, round 5): so too joined
  // by a condition ("…, if yes will you require a transfer?", "…, if so will you need sponsorship again?":
  // NOT_ONE_QUESTION), and a declined need is the decline.
  if (question !== null && PAST_SPONSORSHIP.test(question.key)) {
    if (!/\b(?:and|or)\b/.test(question.key) && !NOT_ONE_QUESTION.test(question.key)) {
      return none('legal-not-in-profile');
    }
    return declineOf(spec, [[combinedSponsorship(entry.sponsorshipNow, entry.sponsorshipFuture), at]], fromPosting,
      located) ?? unsettled(anyHeld(answers));
  }
  if (question === null || templateOf(question, spec.label, UNCLEAR_TIME_ASKED, vocab) === null) {
    return unsettled(anyHeld(answers));
  }
  const need = combinedSponsorship(entry.sponsorshipNow, entry.sponsorshipFuture);
  if (stated(need) === false) {
    return settledAs(asTyped(legalAnswer(need, at, 'legal.sponsorship-combined', fromPosting, located), spec), takes);
  }
  return declineOf(spec, [[need, at]], fromPosting, located) ?? unsettled(anyHeld(answers));
}

/**
 * 2026-12-16 (§62, the owner: "Profile will include birthday(this is used for age-relevant question like `Are you 18
 * or older?`? or age range in EEO, ...)"): what the date of birth answers, never sent to TailorIT's AI. A date of birth
 * asked whole, its label naming nothing else (its format a parenthetical: "Date of Birth (MM/DD/YYYY)"), or one of its
 * parts ("Year of birth", "Birth month", "Date of Birth - Day"): BIRTH_ASKED; the age ("Age", "What is your age?", "How
 * old are you?"): AGE_ASKED; its range ("Age range", "Which age group are you in?"): AGE_RANGE_ASKED, the one option
 * whose range holds the age ("Under 40", "40 or older", "25-34", "65+"); and an age line of any age (AGE_LINE: "Are
 * you at least 16 years old?", "Are you 21 years of age or older?", "I am under 18").
 */
const ASK_LEAD = String.raw`(?:(?:what\sis|please\s(?:enter|provide|state|select|indicate|choose)|enter|provide|state|select|indicate|choose)\s)?(?:your\s)?`;
const BIRTH_ASKED = new RegExp(String.raw`^${ASK_LEAD}(?:(?:date\sof\sbirth|birth\s?date|birthday|dob|d\so\sb)(?:\s(?<after>month|day|year))?|(?<of>month|day|year)\sof\sbirth|birth\s?(?<birth>month|year))$`);
const AGE_ASKED = new RegExp(String.raw`^${ASK_LEAD}(?:current\s)?age(?:\sin\syears)?$|^how\sold\sare\syou$`);
const AGE_RANGE_ASKED = new RegExp(String.raw`^${ASK_LEAD}(?:current\s)?age\s(?:range|group|bracket)$|^(?:which|what)\sage\s(?:range|group|bracket)\s(?:are\syou\sin|do\syou\s(?:fall|belong)\s(?:in|into|under|to|within))$`);
const AGE_NUMBER = String.raw`\d{1,2}|sixteen|seventeen|eighteen|nineteen|twenty\sone|twenty|forty`;
const AGE_LINE = new RegExp(String.raw`^${AGE_OPENER}(?:(?<before>at\sleast|over|above|older\sthan|under|below|younger\sthan|less\sthan)\s(?:the\sage\sof\s)?(?<n1>${AGE_NUMBER})${AGE_YEARS}|(?:age\s)?(?<n2>${AGE_NUMBER})${AGE_YEARS}\s(?:or|and)\s(?<after>older|over|above|younger|under|below))$`);
const AGE_WORDS: Readonly<Record<string, number>> = { sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  twenty: 20, 'twenty one': 21, forty: 40 };
const AGE_NAMED = new RegExp(String.raw`\b(?:${AGE_NUMBER})\b`, 'g');
/** The kinds a date of birth's part or an age range is chosen in. */
const BIRTH_LIST_KINDS: ReadonlySet<FieldKind> = new Set<FieldKind>(['select', 'radio', 'combobox', 'typeahead-remote']);

const ageNumberOf = (word: string): number => AGE_WORDS[word] ?? Number(word);

/** An age line read whole (AGE_LINE, a template handOffKey reads: "Are you at least 16 years old?", "I am under 21"):
 *  its answer for an age, Yes or No where every age it names answers alike (its own, and those of the place-age asides
 *  set aside: withoutPlaceAges, "(or under 21 in Alabama)"), else null; null for any other wording. At least, over,
 *  older than, or N or older: that age or more ("Are you over 21?" asks 21 or more, as the 21 line always read it);
 *  under, below, younger than: less; N or younger, N and under: that age or less. */
function ageLineOf(spec: FieldSpec, vocab: Vocab): ((age: number) => boolean | null) | null {
  const read = withoutPlaceAges(spec, vocab);
  const question = handOffKey(read, [FORM_ASIDE], [FORM_TRAILER, MINORS_PERMIT]);
  const found = question === null ? null : templateOf(question, read.label, [AGE_LINE], vocab);
  const groups = found?.groups;
  const asked = groups?.n1 ?? groups?.n2;
  if (groups === undefined || asked === undefined) return null;
  const less = groups.before !== undefined && /^(?:under|below|younger\sthan|less\sthan)$/.test(groups.before);
  const most = groups.after !== undefined && /^(?:younger|under|below)$/.test(groups.after);
  const holds = (age: number, limit: number) => (less ? age < limit : most ? age <= limit : age >= limit);
  const set = read.label !== spec.label || read.description !== spec.description;
  const ages = [ageNumberOf(asked), ...(set ? [...`${labelWords(spec.label)} ${labelWords(spec.description)}`
    .matchAll(AGE_NAMED)].map((named) => ageNumberOf(named[0])) : [])];
  return (age) => {
    const answers = new Set(ages.map((limit) => holds(age, limit)));
    return answers.size === 1 ? holds(age, ages[0]!) : null;
  };
}

/** 2026-12-16 (§62): an age question from the date of birth (above); what it does not read is the person's, never
 *  TailorIT's AI's (the profile holds the answer). */
function birthDateValue(spec: FieldSpec, takes: YesNoTaken, birth: Ymd, now: Ymd, vocab: Vocab): ValueResult {
  const origin = fromProfile('screening.birthDate', 'legal.birth-date');
  const key = normalize(spec.label, 'label').key;
  const typed = TYPED_KINDS.has(spec.kind);
  const listed = BIRTH_LIST_KINDS.has(spec.kind);
  const asked = BIRTH_ASKED.exec(key);
  if (asked !== null) {
    const part = asked.groups?.after ?? asked.groups?.of ?? asked.groups?.birth;
    if (part === undefined) {
      return spec.kind === 'date' || typed ? value({ origin, confidence: VALUE_EXPLICIT, date: birth })
        : none('format-unsupported', true, true);
    }
    if (typed && part !== 'month') {
      return value({ origin, confidence: VALUE_EXPLICIT, text: String(part === 'year' ? birth.y : birth.d) });
    }
    // A list's part as resolve.ts datePartChoice reads it from the label (datePartOf).
    return listed ? value({ origin, confidence: VALUE_EXPLICIT, date: birth }) : none('format-unsupported', true, true);
  }
  const age = ageOn(birth, now);
  const range = AGE_RANGE_ASKED.test(key);
  if (range || AGE_ASKED.test(key)) {
    // The age is exact, as the date is: its range is no guess.
    if (typed && !range) return value({ origin, confidence: VALUE_EXPLICIT, text: String(age) });
    return listed ? value({ origin, confidence: VALUE_EXPLICIT,
      choice: { intended: { kind: 'number', value: age, unit: 'years' }, domain: 'number' } })
      : none('format-unsupported', true, true);
  }
  const answer = ageLineOf(spec, vocab)?.(age) ?? null;
  if (answer === null) return none('low-confidence', true, true);
  return settledAs(asTyped(yesNo(answer, origin, VALUE_TRANSFORM), spec), takes);
}

/** An age line other than 18: under 18 is the over-18 answer's opposite; under or over 21 is settled only for a person
 *  under 18. 2026-12-16 (§62): with a date of birth in the profile, every age question from it (birthDateValue);
 *  without one, a date of birth, an age or its range is as before (the profile holds none of them). 2026-12-12 (review
 *  C1, C4): a declined over-18 answer is the decline for any of them; 21 for an adult is as before (the profile holds no
 *  answer to it). 2026-12-12 (review, round 4): settled only for a line a template reads whole (AGE_LINES, handOffKey:
 *  "Are you under 18?", "Are you 21 years of age or older?", followed only by "Applicants under 18 must have a work
 *  permit."); any other that names 18 (or, for a minor, another age) is theirs. 2026-12-16 (the owner): but for
 *  another age line for named places beside it ("Are you under 18? (or under 21 in Alabama)": withoutPlaceAges), which
 *  the line asked answers. */
function ageLineValue(spec: FieldSpec, takes: YesNoTaken, profile: Profile, vocab: Vocab, now?: Ymd): ValueResult {
  const declined = declineOf(spec, [[profile.screening.over18, 'screening.over18']]);
  if (declined !== null) return declined;
  const birth = profile.screening.birthDate;
  if (birth?.kind === 'value' && now !== undefined) return birthDateValue(spec, takes, birth.value, now, vocab);
  const adult = stated(profile.screening.over18);
  if (adult === null) return none('legal-not-in-profile');
  const read = withoutPlaceAges(spec, vocab);
  const question = handOffKey(read, [FORM_ASIDE], [FORM_TRAILER, MINORS_PERMIT]);
  const line = question === null ? undefined
    : AGE_LINES.find(({ asked }) => templateOf(question, read.label, [asked], vocab) !== null);
  if (line === undefined) {
    // 2026-12-16 (§62): another age's line ("Are you at least 16 years old?"), with no date of birth: the over-18
    // answer's, where every age it allows answers it alike (an adult is at least 16, a minor not 19 or older); else
    // the person's.
    const other = AGE_18_NAMED.test(labelWords(spec.label)) ? null : ageLineOf(spec, vocab);
    if (other !== null) {
      const [youngest, oldest] = adult ? [18, 130] : [0, 17];
      const first = other(youngest);
      if (first === null || other(oldest) !== first) return none('low-confidence', true, true);
      return settledAs(asTyped(yesNo(first, fromProfile('screening.over18', 'legal.age-line'), VALUE_TRANSFORM),
        spec), takes);
    }
    const words = `${labelWords(spec.label)} ${labelWords(spec.description)}`;
    return unsettled(AGE_18.test(words) || (!adult && OTHER_AGE.test(words)));
  }
  const answer = line.answer(adult);
  if (answer === null) return none('legal-not-in-profile');
  return settledAs(asTyped(yesNo(answer, fromProfile('screening.over18', 'legal.age-line'), VALUE_TRANSFORM), spec),
    takes);
}

/** 2026-12-17 (the owner's screenshot: "If you are under 18 years of age, can you provide required proof of your
 *  eligibility to work?", its options "N/A, I am 18 years of age or older", "I am under 18 years of age and can provide
 *  …", "… cannot provide …", left blank): a question asked only of someone under 18. Normalized words. */
const MINORS_ONLY = /^(?:question\s+\d+\s+)?(?:if|for\s+(?:applicants|candidates|those))\s+(?:you\s+are\s+|who\s+are\s+)?(?:under|younger\s+than|below|less\s+than)\s+(?:the\s+age\s+of\s+)?(?:18|eighteen)\b/;
/** An option that says the person is 18 or older ("N/A, I am 18 years of age or older", "I am over 18"). */
const ADULT_OPTION = /\b(?:i\s+am|im)\s+(?:(?:at\s+least|over|older\s+than|above)\s+(?:the\s+age\s+of\s+)?(?:18|eighteen)|(?:18|eighteen)(?:\s+years(?:\s+of\s+age|\s+old)?)?\s+(?:or|and)\s+(?:older|over|above))\b/;
/** An option that only says the question does not apply ("N/A", "Not applicable"). */
const NOT_APPLICABLE_OPTION = /^(?:n\s?a|not\s+applicable|does\s+not\s+apply)$/;

/** The one option of a list read whole that says the person is 18 or older (ADULT_OPTION), else its one bare "N/A";
 *  null for any other list, or several such options. */
function adultOptionOf(spec: FieldSpec, vocab: Vocab): string | null {
  if (spec.options === 'lazy' || spec.optionsPartial === true) return null;
  const usable = prepareOptions(spec.options, 'generic', vocab).list.filter((option) => !option.unusable);
  const words = (clean: string) => normalize(clean, 'label').key;
  const stated = usable.filter((option) => ADULT_OPTION.test(words(option.clean))
    && !MINORS_ONLY_OPTION.test(words(option.clean)));
  if (stated.length === 1) return stated[0]!.clean;
  if (stated.length > 1) return null;
  const bare = usable.filter((option) => NOT_APPLICABLE_OPTION.test(words(option.clean)));
  return bare.length === 1 ? bare[0]!.clean : null;
}
/** An option a minor answers with ("I am under 18 …"). */
const MINORS_ONLY_OPTION = /\b(?:i\s+am|im)\s+(?:not\s+(?:yet\s+)?(?:18|eighteen)|(?:under|younger\s+than|below|less\s+than)\s+(?:the\s+age\s+of\s+)?(?:18|eighteen))\b/;

/** The adult's own option of a question asked only of minors (MINORS_ONLY, adultOptionOf), or null. */
function minorsOnlyOption(spec: FieldSpec, vocab: Vocab): string | null {
  return MINORS_ONLY.test(normalize(withoutLead(spec.label), 'label').key) ? adultOptionOf(spec, vocab) : null;
}

/** A question asked only of minors whose list offers an adult's own option (adultOptionOf): that option where the person
 *  is 18 or older (legal.age-line); a minor's answer is theirs, where the profile says they are one. */
function minorsOnlyValue(option: string, profile: Profile): ValueResult {
  const over18 = profile.screening.over18;
  if (over18 === undefined) return none('legal-not-in-profile');
  if (over18.kind !== 'value' || !over18.value) return none('low-confidence', true, true);
  return value({ origin: fromProfile('screening.over18', 'legal.age-line'), confidence: VALUE_EXPLICIT,
    choice: { intended: intendedText(option), domain: 'generic' } });
}

/** 2026-12-12 (review C3, E1): a legal question on a kind its category does not take (labelRules: a yes or no in a box
 *  of text, a paragraph box). The person's own explicit yes or no to it is typed, "Yes" or "No" (asTyped), in a text box
 *  or a paragraph box asked as one yes or no question (isOneQuestion); their decline, a label that is no one question, or
 *  an answer the box cannot take leaves it theirs. Where they hold none, legalValue's own reason, as a plain question's
 *  (legal-not-in-profile: TailorIT's AI's guess where they let it); and so for a follow-up that asks more than their
 *  yes or no (followUpAsksMore). */
function kindMismatchValue(category: FieldCategory, spec: FieldSpec, profile: Profile, vocab: Vocab,
  legal: LegalContext): ValueResult {
  const held = legalValue(category, spec, profile, vocab, legal);
  if (!held.ok) return held;
  const { candidate } = held;
  if (candidate.choice?.intended.kind === 'boolean' && followUpAsksMore(spec.label)) {
    return none('legal-not-in-profile');
  }
  if (candidate.choice?.intended.kind === 'decline') return none('decline-option-missing', true, true);
  if (!isOneQuestion(spec)) return none('low-confidence', true, true);
  const typed = TYPED_KINDS.has(spec.kind) && candidate.text !== undefined
    && candidate.choice?.intended.kind === 'boolean';
  return typed ? held : none('format-unsupported', true, true);
}

/** 2026-12-12 (review E1): a nationality the rules hand over (a citizen or resident of any listed country, one on a kind
 *  its category does not take): never answered from the citizenships, and theirs where they hold any (or declined
 *  them); else as before. A birth place or a national origin reads no citizenship. */
function nationalityValue(spec: FieldSpec, profile: Profile): ValueResult {
  const citizenships = profile.screening.citizenships;
  const held = citizenships?.kind === 'decline'
    || (citizenships?.kind === 'value' && citizenships.value.some((code) => code.trim() !== ''));
  return held && !NOT_CITIZENSHIP.test(labelWords(spec.label)) ? none('low-confidence', true, true)
    : none('legal-not-in-profile');
}

/**
 * 2026-12-12: what the person's own answers give a legal question the rules hand over (labelRules AI_OPENABLE_CAUSES),
 * or null for any other hand-off (as before: the person's). The owner (2026-12-12): where the profile holds the answer,
 * it is answered from it, or left to the person where the wording cannot be mapped safely; TailorIT's AI never guesses
 * over it. Authorization without sponsorship, a work permit, a sponsorship time that cannot be read and an age line
 * other than 18 are answered yes or no on a field that takes one (takesYesNo), for a wording a template reads whole
 * (review, round 4: handOffKey, templateOf); a legal question on a kind its category does not take is typed "Yes" or
 * "No" (review C3, E1); one read from its help text alone, or a nationality, is never answered. A declined answer it reads is the decline (review C4); an answer the
 * person holds that does not settle it leaves it theirs (low-confidence, format-unsupported, decline-option-missing: no
 * gap TailorIT's AI answers, plan/answers.ts OPEN_GAPS); only where they hold none, or for a follow-up that asks more
 * than their yes or no (followUpAsksMore), is it as before (legal-not-in-profile: the person's, or TailorIT's AI's
 * guess where they let it).
 */
export function handOffValue(cause: NeedsUserCause, category: FieldCategory, spec: FieldSpec, profile: Profile,
  vocab: Vocab, legal: LegalContext): ValueResult | null {
  if (policyClassOf(category) !== 'legal') return null;
  if (YES_NO_CAUSES.has(cause) && followUpAsksMore(spec.label)) return null;
  // 2026-12-12 (review, round 2): an authorization or a permit asked beyond whether it is held (authorizationAsked) is
  // no answer the profile holds, as legalValue's own. 2026-12-12 (review, round 3): how long it lasts is theirs where
  // they hold an answer for the country; one asked without other restrictions is settled Yes only where the entry
  // states the right is unrestricted (withoutSponsorshipValue). A basis set's options state the restriction.
  const asked = category === 'workAuth.authorized' && readBasisOptions(spec, vocab) === null
    ? authorizationAsked(spec) : 'held';
  if (asked === 'beyond') return none('legal-not-in-profile');
  // 2026-12-12 (review, round 4, K): what it is tied to too ("Do you hold an employer-specific work permit?"). A
  // permit's own term ("Do you need a temporary work permit to work in Canada?") is permitValue's: a citizen needs none.
  // A box of text reads either as legalValue does (kindMismatchValue).
  if (cause !== 'kind-mismatch' && ((asked === 'term' && cause !== 'work-permit') || asked === 'tied')) {
    const found = entryAsked(spec, profile, vocab, legal);
    return 'reason' in found ? none(found.reason) : unsettled(entryHeld(found.entry));
  }
  switch (cause) {
    case 'authorization-and-sponsorship':
      return withoutSponsorshipValue(spec, takesYesNo(spec, vocab), profile, vocab, legal, asked === 'unrestricted');
    case 'work-permit':
      return permitValue(spec, takesYesNo(spec, vocab), profile, vocab, legal);
    case 'unclear-time':
      return unclearTimeValue(spec, takesYesNo(spec, vocab), profile, vocab, legal);
    case 'age': {
      // 2026-12-17: a question asked only of minors, whose list offers an adult's own option (minorsOnlyValue).
      const adultOption = minorsOnlyOption(spec, vocab);
      if (adultOption !== null) return minorsOnlyValue(adultOption, profile);
      return ageLineValue(spec, takesYesNo(spec, vocab), profile, vocab, legal.now);
    }
    case 'kind-mismatch':
      return kindMismatchValue(category, spec, profile, vocab, legal);
    case 'description-only': {
      // Never answered from its help text alone.
      const held = legalValue(category, spec, profile, vocab, legal);
      return held.ok ? none('low-confidence', true, true) : held;
    }
    case 'nationality':
      return nationalityValue(spec, profile);
    default:
      return null;
  }
}

// ── jr6 RULES (FIXPLAN §6.3 R2, items 27 to 34): work authorization read by its meaning ──────────────────────────────

/** The country a work-status question asks about (JV-7, JV-11, JZ-7, JZ-8), or why there is none: the one its label
 *  (else its description) names, by name, short form or its people's adjective; else the one its options name (each
 *  names at most one: "U.S. Citizen/Permanent Resident", "Canadian Citizen/Permanent Resident"), and of several the one
 *  the person holds an entry or a citizenship for, else the posting's among them (JZ-7); else, under interpretation 1,
 *  the posting's (`fromPosting`), where only a yes or no is ever read (a status is never written for a country the
 *  question does not name). 2026-12-12 (review, round 5): the label read is `label` (a yes or no's question sentence,
 *  workStatusValue: a preamble's "U.S. export control laws" names no country of the status). 2026-12-12 (review, round
 *  6): a question sentence that names no country reads the one the whole label names, its lead or preamble ("U.S.
 *  Citizenship: Are you a citizen?"), as before round 5; a status of another country never reaches here
 *  (OTHER_COUNTRY). */
function statusCountry(spec: FieldSpec, label: string, profile: Profile, vocab: Vocab, legal: LegalContext,
  options: readonly StatusOption[] | null): { country: string; fromPosting: boolean }
  | { reason: 'work-auth-country-unknown' } {
  let places = placesNamed(label, vocab);
  let named = countriesOfStatus(label, vocab);
  if (named.length === 0 && !places.ambiguous && label !== spec.label) {
    places = placesNamed(spec.label, vocab);
    named = countriesOfStatus(spec.label, vocab);
  }
  if (named.length === 0 && !places.ambiguous && spec.description !== '') {
    places = placesNamed(spec.description, vocab);
    named = countriesOfStatus(spec.description, vocab);
  }
  if (places.ambiguous || named.length > 1) return { reason: 'work-auth-country-unknown' };
  if (named.length === 1) return { country: named[0]!, fromPosting: false };
  const offered = [...new Set((options ?? []).flatMap((option) => option.countries))];
  if (offered.length === 1) return { country: offered[0]!, fromPosting: false };
  if (offered.length > 1) {
    const citizenships = profile.screening.citizenships?.kind === 'value' ? profile.screening.citizenships.value : [];
    const held = offered.filter((country) => profile.workAuthorization.some((entry) => entry.country === country)
      || citizenships.includes(country));
    if (held.length === 1) return { country: held[0]!, fromPosting: false };
    return legal.postingCountry !== undefined && offered.includes(legal.postingCountry)
      ? { country: legal.postingCountry, fromPosting: false } : { reason: 'work-auth-country-unknown' };
  }
  const posting = legal.postingCountry
    ?? (profile.workAuthorization.length === 1 ? profile.workAuthorization[0]!.country : undefined);
  return legal.settings.interpretations.postingCountryForLegal && posting !== undefined
    ? { country: posting, fromPosting: true } : { reason: 'work-auth-country-unknown' };
}

/** The person's work status for a country: the entry's own (or its decline), else a citizen of a country among their
 *  citizenships (`derived`: item 28, "status from screening.citizenships when none is set"); null when neither says.
 *  2026-12-17 (§75; citizen.ts citizenPill, TailorIT's ARCHITECTURE.md: "the one reading of the answer for the
 *  editor and the card (and the extension's)"): the entry's own answer to "Are you a citizen of …?" first: declined, a
 *  decline; Yes, a citizen's; No, the entry's status where it is a non-citizen's, else null (never a citizen's from the
 *  citizenships: the person said No; statusYesNo answers a citizen question No from it). Not said, as before. */
function personStatus(profile: Profile, country: string):
  { status: WorkStatus | 'decline'; at: string; derived: boolean; index: number } | null {
  const index = profile.workAuthorization.findIndex((entry) => entry.country === country);
  const citizen = index < 0 ? undefined : profile.workAuthorization[index]!.citizen;
  const status = index < 0 ? undefined : profile.workAuthorization[index]!.status;
  if (citizen !== undefined) {
    const at = `workAuthorization[${index}].citizen`;
    if (citizen.kind === 'decline') return { status: 'decline', at, derived: false, index };
    if (citizen.value) return { status: 'citizen', at, derived: false, index };
    return status?.kind === 'value' && status.value !== 'citizen'
      ? { status: status.value, at: `workAuthorization[${index}].status`, derived: false, index } : null;
  }
  if (status !== undefined) {
    return { status: status.kind === 'decline' ? 'decline' : status.value, at: `workAuthorization[${index}].status`,
      derived: false, index };
  }
  const citizenships = profile.screening.citizenships;
  if (citizenships?.kind === 'value' && citizenships.value.includes(country)) {
    return { status: 'citizen', at: 'screening.citizenships', derived: true, index };
  }
  return null;
}

/** 2026-12-17 (§75): the path of the country's entry's own No to "Are you a citizen of …?"; null for any other
 *  answer, none, or no entry. */
function citizenNoAt(profile: Profile, country: string): string | null {
  const index = profile.workAuthorization.findIndex((entry) => entry.country === country);
  const citizen = index < 0 ? undefined : profile.workAuthorization[index]!.citizen;
  return citizen?.kind === 'value' && !citizen.value ? `workAuthorization[${index}].citizen` : null;
}

/** The right a non-citizen's entry states (JV-11, JZ-7: "Non-citizen allowed to work …"), only from its authorization
 *  and sponsorship answers: authorized with no sponsorship now or later, any employer; authorized and needing it now,
 *  the current employer; not authorized, seeking authorization. Null when they do not say. */
function nonCitizenRight(entry: WorkAuthorization | undefined): StatusMeaning | null {
  if (entry?.authorized?.kind !== 'value') return null;
  if (!entry.authorized.value) return 'seeking';
  const sponsorship = combinedSponsorship(entry.sponsorshipNow, entry.sponsorshipFuture);
  if (sponsorship?.kind === 'value' && !sponsorship.value) return 'any-employer';
  return entry.sponsorshipNow?.kind === 'value' && entry.sponsorshipNow.value ? 'current-employer' : null;
}

/** The statuses a yes-or-no question asks about (JZ-8): a citizen, a permanent resident, or either. */
const ASKED_STATUSES: Readonly<Partial<Record<StatusMeaning, readonly WorkStatus[]>>> = {
  citizen: ['citizen'], resident: ['permanent-resident'], 'citizen-or-resident': ['citizen', 'permanent-resident'],
};

/** 2026-12-12 (review, round 5): a status asked of a country the question does not name, or of one other than it
 *  names: "a citizen or permanent resident of any country subject to United States embargo or sanctions", "of a
 *  country other than the United States", "of one of the following countries", or whether the person holds a dual or
 *  second citizenship ("Do you hold dual citizenship?", never "(including dual citizens)"): workStatusValue, as a
 *  nationality (nationalityValue). Read in the question's own words, without its parentheticals. 2026-12-12 (review,
 *  round 6): an embargo or sanctions only where they qualify the country asked about ("a country subject to U.S.
 *  sanctions", "an embargoed country"), never the law the person's own status is asked under ("Are you a U.S. citizen
 *  or lawful permanent resident, as required by U.S. export control and sanctions regulations?"). */
const OTHER_COUNTRY = /\b(?:citizen|resident|national)\w*\s(?:\w+\s){0,3}?of\s(?:any|a|an|another|one)\b|\bother\sthan\b|\b(?:countr\w*|regions?|nations?)\s(?:\w+\s){0,6}?(?:subject\sto|under)\s(?:\w+\s){0,6}?(?:embargo\w*|sanction\w*)|\b(?:embargoed|sanctioned)\s(?:countr\w*|regions?|nations?)\b|\bfollowing\scountr|\b(?:hold|have|possess|are\syou\sa)\s(?:a\s|any\s)?(?:dual|multiple|second|additional)(?:\s(?:or|and)\s(?:dual|multiple|second|additional))?\s(?:citizen\w*|nationalit\w*)|\bmore\sthan\sone\s(?:citizen\w*|nationalit\w*|countr\w*)/;
/** 2026-12-12 (review, round 6): sanctions or an embargo named in a question sentence that does not open on the
 *  person's own status (ASKS_OWN_STATUS: "Due to U.S. sanctions and export control laws, are you a U.S. citizen or
 *  permanent resident?"): a nationality, as round 5 read every one (workStatusValue). */
const SANCTIONS = /\b(?:embargo|sanction)\w*/;

/** JZ-8: a question (or a box's statement) of the person's own status: "Are you a US citizen …", "I am a U.S. citizen",
 *  "Do you hold a green card". Never a requirement the status may meet ("… which requires US citizenship. Do you meet
 *  this requirement?": ADP-9, never inferred from citizenship). */
const ASKS_OWN_STATUS = /^(?:(?:are|r)\s+you|i\s+am|im|you\s+are)\s+(?:currently\s+|now\s+|either\s+)?(?:a\s+|an\s+)?(?:\w+\s+){0,3}?(?:citizen|permanent\s+resident|green\s+card)|^(?:do|did)\s+you\s+(?:currently\s+)?(?:have|hold|possess)\s+(?:a\s+|an\s+)?(?:\w+\s+){0,2}?(?:citizenship|green\s+card|permanent\s+residen\w*)/;

/** 2026-12-12 (review, round 6): another way to answer Yes beside the statuses asked, by sanctions or an embargo ("Are
 *  you a U.S. citizen or permanent resident, or otherwise not subject to U.S. sanctions?", "… or a foreign national not
 *  subject to U.S. sanctions?"): no other status of the person's is its No (statusYesNo). Never sanctions that qualify a
 *  status asked ("… or permanent resident not subject to U.S. sanctions?"). */
const BEYOND_STATUS = /\bor\s(?:(?!(?:citizens?|residents?|permanent|lawful|green|cards?)\b)\w+\s){0,4}?(?:otherwise|not\s(?:\w+\s)?subject\sto)\s(?:\w+\s){0,6}?(?:embargo|sanction)\w*/;

/**
 * JZ-8 (JazzHR's "Are you a US Citizen or Permanent Resident?", Yes/No boxes; "Are you a U.S. citizen?"): a status asked
 * as yes or no. Yes for a status among those it asks of that country (a citizen among the person's citizenships too),
 * no for any other explicit status, and for a citizenship-only question no when the person's citizenships, stated, do
 * not include that country; else nothing (legal-not-in-profile). Only a question of the person's own status
 * (ASKS_OWN_STATUS). 2026-12-12 (review, round 4, C): read in its question sentence alone, without what leads it
 * ("Are you a US citizen? Non-citizens must hold a valid work permit." asks the citizen's status); a parenthetical that
 * reads another status ("(non-citizens must hold …)"), or an instruction for the answer ("Answer Yes if you are a
 * permanent resident."), leaves it theirs where they hold a status or a citizenship. 2026-12-12 (review, round 6): and
 * so does a No where it offers another way to answer Yes (BEYOND_STATUS: "…, or otherwise not subject to U.S.
 * sanctions?"); a status asked is still its Yes. 2026-12-17 (§75; TailorIT's CHANGELOG: "Nothing is guessed: a citizen
 * question you leave empty reads Not answered and is left for you on the form, even when you answered the others"; "a
 * citizen question about a country you did not choose is answered from your citizenships"): the entry's own No to "Are
 * you a citizen of …?" answers a citizenship-only question No (personStatus reads its Yes and its decline); and the
 * citizenships' No only where the profile holds no entry for that country, so an entry with nothing said and the
 * country not among the citizenships leaves it to the person.
 */
function statusYesNo(spec: FieldSpec, profile: Profile, country: string, fromPosting: boolean): ValueResult {
  const question = questionSentence(withoutLead(spec.label));
  // 2026-12-17: a question that points back to the statuses named before it is read in the sentence that names them.
  const pointsBack = THESE_STATUSES.test(normalize(question, 'label').key);
  const sentence = pointsBack ? sentenceBefore(withoutLead(spec.label), question) : question;
  const meaning = statusMeaningOf(sentence);
  const person = personStatus(profile, country);
  const citizenships = profile.screening.citizenships;
  const saidNo = citizenNoAt(profile, country);
  if (meaning !== statusMeaningOf(sentence.replace(/\([^()]*\)|\[[^[\]]*\]/g, ' ')) || instructs(spec)) {
    return unsettled(person !== null || citizenships !== undefined || saidNo !== null);
  }
  const key = ownStatusKey(normalize(sentence, 'label').key);
  const asked = pointsBack || ASKS_OWN_STATUS.test(key) ? ASKED_STATUSES[meaning ?? 'visa'] : undefined;
  if (asked === undefined) return none('legal-not-in-profile');
  const beyond = BEYOND_STATUS.test(key);
  const factor = fromPosting ? POSTING_COUNTRY_FACTOR : 1;
  const extra: Partial<Candidate> = fromPosting ? { flag: 'filled-low-confidence' } : {};
  const transform = fromPosting ? 'legal.posting-country' : 'legal.work-status';
  if (person?.status === 'decline') return legalAnswer({ kind: 'decline' }, person.at, undefined, fromPosting);
  if (person !== null && (!person.derived || asked.includes('citizen'))) {
    if (beyond && !asked.includes(person.status)) return none('low-confidence', true, true);
    return yesNo(asked.includes(person.status), fromProfile(person.at, transform),
      (person.derived ? VALUE_TRANSFORM : VALUE_EXPLICIT) * factor, extra);
  }
  const citizenOnly = asked.length === 1 && asked[0] === 'citizen';
  // 2026-12-17 (§75): the person's own No for this country.
  if (person === null && citizenOnly && saidNo !== null) {
    return beyond ? none('low-confidence', true, true)
      : yesNo(false, fromProfile(saidNo, transform), VALUE_EXPLICIT * factor, extra);
  }
  if (person === null && citizenOnly && citizenships?.kind === 'value' && citizenships.value.length > 0
    && !profile.workAuthorization.some((entry) => entry.country === country)) {
    return beyond ? none('low-confidence', true, true)
      : yesNo(false, fromProfile('screening.citizenships', transform), VALUE_TRANSFORM * factor, extra);
  }
  return none('legal-not-in-profile');
}

/** 2026-12-17 (the owner's screenshot: "This role requires US Citizenship or a Permanent Resident (Green Card) status.
 *  Do you currently hold either of these statuses?", left blank though the profile holds the status): a question of the
 *  person's own status that points back to the statuses named before it ("either of these statuses", "this status"),
 *  which statusYesNo reads in the sentence before it. Never "Do you meet this requirement?" (ADP-9: ASKS_OWN_STATUS).
 *  Normalized words. */
const THESE_STATUSES = /^(?:do|did)\s+you\s+(?:currently\s+|now\s+|still\s+)?(?:hold|have|possess)\s+(?:(?:either|any|one|both)\s+of\s+(?:these|those|the\s+above|the\s+two)\s+status(?:es)?|(?:this|that|such\s+a|such)\s+status)$/;

/** The sentence a label states right before `question` (its question sentence), as written; '' where none. A dotted
 *  "U.S." ends no sentence. */
function sentenceBefore(label: string, question: string): string {
  const at = label.lastIndexOf(question.trim());
  const before = at > 0 ? label.slice(0, at).trim() : '';
  return before.split(/(?<=[\p{Ll}\p{N})\]][.!;:])\s+(?=\P{Ll})/u).filter((part) => part.trim() !== '').at(-1) ?? '';
}

/** 2026-12-16 (§63, the owner's "To confirm eligibility for this position, please indicate whether you are a United
 *  States citizen."): an ask to state the person's own status ("please indicate whether you are …", "confirm if you
 *  are …"), after any clause that leads it, read as the question it asks ("you are …"). Normalized words. */
const STATED_STATUS_ASK = /^(?:.*?\s)?(?:please\s+)?(?:indicate|confirm|state|specify|select|tell\s+us|let\s+us\s+know)\s+(?:whether|if)\s+(?=you\s+are\s)/;
const ownStatusKey = (key: string): string => key.replace(STATED_STATUS_ASK, '');

/** 2026-12-14: an option's yes ("Yes - I am a born US Citizen"). */
const YES_LEAD = /^\s*yes\b/i;
/** 2026-12-14: a citizen's option that says the person holds or held another citizenship, or was born one. */
const OTHER_CITIZENSHIPS = /\b(?:other|another|additional|multiple|dual|second)\s+(?:\w+\s+)?(?:citizenships?|nationalit(?:y|ies))\b|\bdual\s+(?:citizens?|nationals?)\b/;
const BORN_CITIZEN = /\bborn\b|\bby\s+birth\b/;

/**
 * 2026-12-14 (the owner's report: "Are you a U.S. Citizen or U.S. Person? To conform to ... (ITAR) ...", its options
 * "Yes - I am a born US Citizen", "Yes - I am a US citizen but I have held other citizenships", "Yes - I am a US Person
 * (green card holder)", "No - I am not a US Citizen or Person", left empty): a yes or no whose several yes options each
 * state a status is read by those statuses, for the person's own (personStatus): a permanent resident's option; a
 * citizen's, the one that says other citizenships where the person holds one beside this country's, else the one that
 * says born, flagged (the profile does not say how the citizenship was gained). Null for any other status, or a list
 * these do not settle: statusYesNo reads it as yes or no (a visa's holder, the one "No").
 */
function detailedStatusValue(spec: FieldSpec, profile: Profile, vocab: Vocab, country: string, fromPosting: boolean):
  ValueResult | null {
  const options = readStatusOptions(spec, vocab);
  const yes = (options ?? []).filter((option) => YES_LEAD.test(option.clean));
  if (yes.length < 2 || yes.some((option) => option.meaning === null)) return null;
  const person = personStatus(profile, country);
  if (person === null || (person.status !== 'citizen' && person.status !== 'permanent-resident')) return null;
  const offered = statusOptionsOf(yes, meaningsOfStatus(person.status), country);
  let chosen: StatusOption | undefined = offered.length === 1 ? offered[0] : undefined;
  let flagged = fromPosting;
  if (chosen === undefined && person.status === 'citizen' && offered.length > 1) {
    const citizenships = profile.screening.citizenships;
    const other = citizenships?.kind === 'value' && citizenships.value.some((code) => code !== country);
    const words = (option: StatusOption) => normalize(option.clean, 'label').folded;
    const pick = offered.filter((option) => (other ? OTHER_CITIZENSHIPS : BORN_CITIZEN).test(words(option))
      && !(other ? BORN_CITIZEN : OTHER_CITIZENSHIPS).test(words(option)));
    if (pick.length !== 1) return null;
    chosen = pick[0];
    flagged ||= !other;
  }
  if (chosen === undefined) return null;
  const factor = fromPosting ? POSTING_COUNTRY_FACTOR : 1;
  return value({ origin: fromProfile(person.at, fromPosting ? 'legal.posting-country' : 'legal.work-status'),
    confidence: (person.derived || flagged ? VALUE_TRANSFORM : VALUE_EXPLICIT) * factor,
    choice: { intended: intendedText(chosen.clean), domain: 'generic' },
    ...(flagged ? { flag: 'filled-low-confidence' as const } : {}) });
}

/** The options of `meanings` that name no country or name `country` (workStatus.ts statusOptionFor, every one). */
function statusOptionsOf(options: readonly StatusOption[], meanings: readonly StatusMeaning[], country: string):
  StatusOption[] {
  return options.filter((option) => option.meaning !== null && meanings.includes(option.meaning)
    && (option.countries.length === 0 || option.countries.includes(country)));
}

/**
 * JV-7, JV-11, JZ-7 (FIXPLAN §6.3 items 27 to 29): a work status chosen among a list's statuses by their meaning
 * (workStatus.ts), for the country the question names, or its options name (statusCountry): a citizen's (or a citizen
 * by the person's citizenships) or a permanent resident's own option, of that country or none; a non-citizen's right
 * (nonCitizenRight), flagged; never a visa by its type (the profile holds none). A status the profile does not settle is
 * legal-not-in-profile, which the `all` scope asks TailorIT's AI about, never work-auth-country-unknown; a known status
 * the list does not offer is no-match. A list not read yet (or read in part) takes the status by name, as before; a
 * status asked as yes or no is statusYesNo's.
 */
function workStatusValue(spec: FieldSpec, profile: Profile, vocab: Vocab, legal: LegalContext): ValueResult {
  const yesOrNo = asksYesOrNo(spec);
  // 2026-12-12 (review, round 5): a status asked of a country the question does not name, or of another, is no
  // status of the person's (OTHER_COUNTRY); a yes or no's country is read in its question sentence alone. 2026-12-12
  // (review, round 6): there first, then in the whole label where the sentence names none (statusCountry). Sanctions
  // named where the sentence does not open on the person's own status are a nationality, as before (SANCTIONS).
  const sentence = questionSentence(withoutLead(spec.label));
  const key = normalize(sentence, 'label').key;
  if (yesOrNo && (OTHER_COUNTRY.test(key) || (SANCTIONS.test(key) && !ASKS_OWN_STATUS.test(key)))) {
    return nationalityValue(spec, profile);
  }
  const options = yesOrNo ? null : readStatusOptions(spec, vocab);
  const found = statusCountry(spec, yesOrNo ? sentence : spec.label, profile, vocab, legal, options);
  if ('reason' in found) return none(found.reason);
  const { country, fromPosting } = found;
  if (yesOrNo) {
    const detailed = detailedStatusValue(spec, profile, vocab, country, fromPosting);
    return detailed ?? statusYesNo(spec, profile, country, fromPosting);
  }
  const person = personStatus(profile, country);
  if (person === null) return none('legal-not-in-profile');
  // A status is written by name, never read for a country the question does not name.
  if (fromPosting) return none('work-auth-country-unknown');
  if (person.status === 'decline') {
    return value({ origin: byRule('legal.decline', person.at), confidence: VALUE_EXPLICIT,
      choice: { intended: intendedDecline('generic'), domain: 'generic' } });
  }
  if (options === null) {
    const text = WORK_STATUS_TEXT[person.status];
    if (text === undefined || person.derived) return none('legal-not-in-profile');
    return value({ origin: fromProfile(person.at), confidence: VALUE_EXPLICIT, text,
      choice: { intended: { kind: 'text', text }, domain: 'generic' } });
  }
  const entry = person.index < 0 ? undefined : profile.workAuthorization[person.index];
  const permanent = person.status === 'citizen' || person.status === 'permanent-resident';
  const right = permanent ? null : nonCitizenRight(entry);
  if (!permanent && right === null) return none('legal-not-in-profile');
  const meanings = permanent ? meaningsOfStatus(person.status as 'citizen' | 'permanent-resident') : [right!];
  const option = statusOptionFor(options, meanings, country);
  if (option === 'none') return none(permanent ? 'no-match' : 'legal-not-in-profile');
  if (option === 'several') return none('ambiguous-options');
  const at = permanent ? person.at : `workAuthorization[${person.index}].authorized`;
  return value({ origin: fromProfile(at, 'legal.work-status'),
    confidence: permanent && !person.derived ? VALUE_EXPLICIT : VALUE_TRANSFORM,
    choice: { intended: intendedText(option.clean), domain: 'generic' },
    ...(permanent ? {} : { flag: 'filled-low-confidence' as const }) });
}

/**
 * WD-30 (AEP's "Will you be using Optional Practical Training (OPT) or STEM OPT to begin employment at AEP?"): OPT or
 * CPT to begin or continue employment. No only when the person needs no sponsorship now or later (both an explicit
 * no); yes for a student visa (F-1, on which OPT is worked), flagged; otherwise nothing.
 */
function optValue(entry: WorkAuthorization, at: string, fromPosting: boolean): ValueResult {
  const sponsorship = combinedSponsorship(entry.sponsorshipNow, entry.sponsorshipFuture);
  const factor = fromPosting ? POSTING_COUNTRY_FACTOR : 1;
  const transform = fromPosting ? 'legal.posting-country' : 'legal.opt';
  if (sponsorship?.kind === 'value' && !sponsorship.value) {
    return yesNo(false, fromProfile(at, transform), VALUE_TRANSFORM * factor,
      fromPosting ? { flag: 'filled-low-confidence' } : {});
  }
  if (entry.status?.kind === 'value' && entry.status.value === 'student-visa') {
    return yesNo(true, fromProfile(`${at}.status`, transform), VALUE_TRANSFORM * factor,
      { flag: 'filled-low-confidence' });
  }
  return none('legal-not-in-profile');
}

// jr6 RULES end

/** 2026-12-14 (the owner: "If you are currently on a VISA sponsorship, what type of VISA? (H-1B, J1, F1, OPT, etc.)",
 *  a required JazzHR box left empty): a visa's type asked only of a person who holds one or needs one ("If you are
 *  currently on a visa sponsorship", "If you hold a visa", "If you require sponsorship", "if any", "if applicable"),
 *  read in the label's words and its parentheticals. */
const VISA_ASKED_IF = /\bif\s+(?:you\s+(?:\w+\s+){0,4}?(?:on|hold|holding|have|in|need|require|requires|requiring)\s+(?:\w+\s+){0,4}?(?:visas?|sponsor\w*|immigra\w*|work\s+permits?)\b|applicable\b|any\b)/;

/**
 * 2026-12-14 (the owner's report, above): a visa's type asked only of a person on one (VISA_ASKED_IF) is "N/A", or a
 * list's one "Not Applicable" (conditional.ts notApplicableOption), for a person the profile says holds none: a citizen
 * or permanent resident of the country asked about (the entry's status, else the citizenships: personStatus), or, with
 * no status, one who needs no sponsorship now or later (both an explicit no), flagged, since a visa that needs no
 * sponsorship is still a visa. Rule legal.visa-not-applicable. A visa held, a status declined, or a profile that does
 * not say stays as before: legal-not-in-profile, which the `all` scope asks TailorIT's AI (the owner's choice: visa
 * types go to the AI); a declined status, decline-option-missing, which no scope opens. A list with no such option is
 * no-match: no visa of it is the person's. Never a visa's type itself, which the profile does not hold.
 */
function visaTypeValue(spec: FieldSpec, profile: Profile, vocab: Vocab, legal: LegalContext): ValueResult {
  if (!VISA_ASKED_IF.test(labelWords(spec.label))) return none('legal-not-in-profile');
  const found = authorizationEntry(spec, profile, vocab, legal);
  if ('reason' in found) return none(found.reason);
  const entry = profile.workAuthorization[found.index]!;
  const person = personStatus(profile, entry.country);
  if (person?.status === 'decline') return none('decline-option-missing');
  const permanent = person?.status === 'citizen' || person?.status === 'permanent-resident';
  const sponsorship = combinedSponsorship(entry.sponsorshipNow, entry.sponsorshipFuture);
  const noSponsorship = person === null && sponsorship?.kind === 'value' && !sponsorship.value;
  if (!permanent && !noSponsorship) return none('legal-not-in-profile');
  const flagged = !permanent || found.fromPosting || found.located === true;
  const at = permanent ? person!.at : `workAuthorization[${found.index}]`;
  const extra: Partial<Candidate> = flagged ? { flag: 'filled-low-confidence' } : {};
  const confidence = VALUE_TRANSFORM * (found.fromPosting || found.located === true ? POSTING_COUNTRY_FACTOR : 1);
  const origin = fromProfile(at, 'legal.visa-not-applicable');
  if (spec.kind === 'text' || spec.kind === 'textarea') {
    return value({ origin, confidence, text: VISA_NOT_APPLICABLE,
      choice: { intended: { kind: 'text', text: VISA_NOT_APPLICABLE }, domain: 'generic' }, ...extra });
  }
  if (spec.options === 'lazy') return none('legal-not-in-profile');
  const usable = prepareOptions(spec.options, 'generic', vocab).list
    .filter((option) => !option.unusable && !option.disabled && !option.injected);
  const index = notApplicableOption(usable.map((option) => option.clean));
  if (index === null) return none('no-match');
  return value({ origin, confidence, choice: { intended: intendedText(usable[index]!.clean), domain: 'generic' },
    ...extra });
}

// ---------------------------------------------------------------------------------------------------------------
// EEO

/** The vocabulary domain of each EEO category the profile can answer. */
const EEO_DOMAIN: Readonly<Partial<Record<FieldCategory, VocabDomain>>> = {
  'eeo.gender': 'eeo.gender', 'eeo.hispanicLatino': 'eeo.hispanicLatino', 'eeo.race': 'eeo.race',
  'eeo.veteran': 'eeo.veteran', 'eeo.disability': 'eeo.disability',
};

/** The kinds an EEO answer is chosen through; a lone checkbox states one answer in its label, which the policy does
 *  not read, so it is left to the person. */
const EEO_CHOICE_KINDS: readonly FieldKind[] = ['select', 'radio', 'combobox', 'checkbox-group', 'multiselect'];

/** An EEO vocabulary entity as a choice. */
function eeoChoice(domain: VocabDomain, answer: string, vocab: Vocab, extra: Partial<Choice> = {}): Choice | null {
  const entity = vocab.entity(`${domain}:${answer}`);
  return entity ? { intended: intendedEntity(vocab, domain, entity), domain, ...extra } : null;
}

/** Whether a veteran question asks about protected status (VEVRAA's classifications), by its label, its help text or
 *  its options: then a veteran who is not a protected one answers "not a protected veteran". */
function asksProtectedStatus(spec: FieldSpec): boolean {
  const options = spec.options === 'lazy' ? [] : spec.options.map((option) => option.label);
  return [spec.label, spec.description, ...options].some((text) => /\bprotected\b/i.test(text));
}

/** The veteran answers (eeo.veteran ids) a list's options name, by the vocabulary; none while it is not read. */
function offeredVeteranAnswers(spec: FieldSpec, vocab: Vocab): ReadonlySet<string> {
  if (spec.options === 'lazy') return new Set();
  return new Set(prepareOptions(spec.options, 'eeo.veteran', vocab).list
    .filter((option) => !option.unusable && !option.disabled)
    .flatMap((option) => option.entityIds.map((id) => id.slice(id.indexOf(':') + 1))));
}

/**
 * The veteran answer a question takes (an eeo.veteran id). A protected veteran is one. 2026-12-11 (the owner's report:
 * Workday's "Please select the veteran status which most accurately describes how you identify yourself." left blank,
 * its list "I am not a veteran", "I am a veteran, but not a protected veteran", "I identify as one or more of the
 * classifications of protected veteran listed above", "I do not wish to self-identify"): the list's own answer first,
 * where it offers one that says exactly what the person said ("I am not a veteran" for someone who never served, "I am
 * a veteran, but not a protected veteran" for a veteran who is not a protected one). Otherwise, as before, a question
 * about protected status (VEVRAA's "I am not a protected veteran") is answered by protected status, and one about
 * service by service.
 */
function veteranAnswerId(veteran: { veteran: boolean; protected: boolean }, serving: boolean, spec: FieldSpec,
  vocab: Vocab): string {
  if (veteran.protected) return 'protected-veteran';
  const offered = offeredVeteranAnswers(spec, vocab);
  if (veteran.veteran || serving) {
    if (offered.has('veteran-not-protected')) return 'veteran-not-protected';
    if (!asksProtectedStatus(spec)) return 'veteran';
    // A list whose only "no" is "I am not a veteran" has no true answer for a veteran who is not a protected one: the
    // matcher never gives them that "no" (alias.ts), so the list's decline is chosen (plan/frame.ts declineInstead).
    return offered.has('not-protected-veteran') ? 'not-protected-veteran' : 'veteran-not-protected';
  }
  if (offered.has('not-veteran')) return 'not-veteran';
  return asksProtectedStatus(spec) ? 'not-protected-veteran' : 'not-veteran';
}

/**
 * The decline default (rule eeo.decline-default, settings.interpretations.eeoDeclineByDefault): the form's decline
 * option for a self-identification question the profile leaves unanswered, or one asked while this browser may not read
 * the sensitive part. It names no profile path; the matcher chooses only a decline option (decline-option-missing
 * when the form offers none), and a lone checkbox stays the person's. Null while the setting is off.
 */
export function eeoDeclineDefault(category: FieldCategory, spec: FieldSpec, settings: Settings): ValueResult | null {
  if (!settings.interpretations.eeoDeclineByDefault) return null;
  if (!EEO_CHOICE_KINDS.includes(spec.kind)) return none('format-unsupported');
  const domain: VocabDomain = EEO_DOMAIN[category] ?? 'generic';
  return value({ origin: { provenance: 'rule', ruleId: 'eeo.decline-default' }, confidence: VALUE_EXPLICIT,
    choice: { intended: intendedDecline(domain), domain }, note: 'eeo-decline-default' });
}

// ── s2 core-gh (decision 12: the eeo study's §2A, fixtures/greenhouse/s2-pie-eeo-0..8) ─────────────────────────────

/** A question that asks about serving members too ("a veteran or active member"). */
const ACTIVE_MEMBER = /\bactive\s+(?:duty|members?|military|service|serving|reserv\w*)\b|\bcurrently\s+serving\b/i;
/** 2026-12-12: service asked as such, which a person serving now has given ("Have you served in the U.S. military?",
 *  "Have you ever served in the Armed Forces?", "Are you a veteran or a current member of the armed forces?"), never
 *  only whether the person is a veteran ("Are you a veteran?"), which one serving now is not. */
const SERVICE_ASKED = /\bserv(?:ed|e|es|ing)\b|\bservice\s+members?\b|\b(?:current|present)\s+members?\b|\bmembers?\s+of\s+the\s+(?:u\.?\s?s\.?\s+)?(?:armed\s+forces|military|uniformed\s+services?|reserves?|national\s+guard)\b/i;
/** A race list's own Hispanic or Latino option, as normalizeLabel reads it ("Hispanic, Latinx or of Spanish Origin",
 *  "Hispanic or Latino"); "White (Not Hispanic or Latino)" reads "white". */
const HISPANIC_RACE_OPTION = /^(?:hispanic|latin[aoex]|latine|spanish)\b/;
/** A race list's Asian subgroup options, and its plain Asian option. */
const ASIAN_SUBGROUP_OPTION = /^(?:east|south|southeast|south\s+east)\s+asian\b/;
const ASIAN_OPTION = /^asian(?:\s+american)?$/;
/** The Asian subgroups as Pie's demographic list words them (s2-pie-eeo-1), with their other spellings. */
const SUBGROUP_LABELS: Readonly<Record<AsianSubgroup, readonly [string, ...string[]]>> = {
  'east-asian': ['East Asian'], 'south-asian': ['South Asian'], 'southeast-asian': ['Southeast Asian', 'South East Asian',
    'South-East Asian'],
};
/** Sexual orientations as Pie's demographic list words them (s2-pie-eeo-2), with their other spellings. */
const ORIENTATION_LABELS: Readonly<Record<SexualOrientation, readonly [string, ...string[]]>> = {
  asexual: ['Asexual'], 'bisexual-pansexual': ['Bisexual and/or pansexual', 'Bisexual or pansexual', 'Bisexual',
    'Pansexual'], gay: ['Gay'], heterosexual: ['Heterosexual', 'Straight', 'Heterosexual or straight',
    'Straight/Heterosexual'], lesbian: ['Lesbian'], queer: ['Queer'],
  'self-describe': ['I prefer to self-describe', 'Prefer to self-describe', 'Self-describe', 'I use another term'],
};
const SELF_DESCRIBE = ORIENTATION_LABELS['self-describe'];

const optionLabels = (spec: FieldSpec) => (spec.options === 'lazy' ? []
  : spec.options.map((option) => normalize(option.label, 'label').key));
/** Whether a race list offers its own Hispanic or Latino option. */
const offersHispanicRace = (spec: FieldSpec) => optionLabels(spec).some((label) => HISPANIC_RACE_OPTION.test(label));
/** Whether a race list splits Asian into subgroups and offers no plain Asian option. */
const splitsAsian = (spec: FieldSpec) => {
  const labels = optionLabels(spec);
  return labels.some((label) => ASIAN_SUBGROUP_OPTION.test(label)) && !labels.some((label) => ASIAN_OPTION.test(label));
};

/** An Asian subgroup as a choice, by its words. */
function subgroupChoice(subgroup: AsianSubgroup, vocab: Vocab, extra: Partial<Choice>): Choice {
  const [first, ...rest] = SUBGROUP_LABELS[subgroup];
  return { intended: intendedUnknown('eeo.race', first, rest, vocab), domain: 'eeo.race', ...extra };
}

/**
 * Sexual orientation (a set, s2-pie-eeo-2 "How would you describe your sexual orientation? (mark all that apply)")
 * and whether the person identifies as transgender (s2-pie-eeo-3), from the sensitive part: an orientation chosen by its
 * words, several on a list that takes several, one on a list that takes one only when there is one, the self-describe
 * option with the person's words; transgender by polarity. A decline is the form's decline option; no answer the
 * decline default, as before.
 */
function orientationOrTransgender(category: 'eeo.sexualOrientation' | 'eeo.transgender', spec: FieldSpec,
  profile: Profile, settings: Settings, vocab: Vocab): ValueResult {
  const answer = category === 'eeo.transgender' ? profile.eeo.transgender : profile.eeo.sexualOrientation;
  if (answer === undefined) return eeoDeclineDefault(category, spec, settings) ?? none('eeo-not-in-profile');
  if (!EEO_CHOICE_KINDS.includes(spec.kind)) return none('format-unsupported');
  const at = category === 'eeo.transgender' ? 'eeo.transgender' : 'eeo.sexualOrientation';
  if (answer.kind === 'decline') {
    return value({ origin: byRule('eeo.decline', at), confidence: VALUE_EXPLICIT,
      choice: { intended: intendedDecline('generic'), domain: 'generic' } });
  }
  if (typeof answer.value === 'boolean') return yesNo(answer.value, fromProfile(at));
  const { values, selfDescribed } = answer.value;
  const set = values.map((orientation): Choice => {
    const [first, ...rest] = ORIENTATION_LABELS[orientation];
    return { intended: intendedUnknown('generic', first, rest, vocab), domain: 'generic',
      ...(orientation === 'self-describe' && selfDescribed ? { freeText: selfDescribed } : {}) };
  });
  if (set.length === 0) return none('eeo-not-in-profile');
  const several = spec.kind === 'checkbox-group' || spec.kind === 'multiselect';
  if (!several && set.length > 1) return none('ambiguous-options');
  return value({ origin: fromProfile(at), confidence: VALUE_EXPLICIT, set,
    ...(set.length === 1 ? { choice: set[0]! } : {}) });
}

// s2 core-gh end

/**
 * 2026-12-16 (§63, the owner, of "Do you belong to the LGBTQIA+ community?": "you should answer them without AI"): from
 * the sexual orientation, transgender and gender answers of the sensitive part. Yes for an orientation other than
 * heterosexual (asexual, bisexual or pansexual, gay, lesbian, queer), for a person who identifies as transgender, or a
 * non-binary gender. No for heterosexual alone, not transgender, and a gender that is female or male, or none given. A
 * decline of either answer, with nothing that says yes, is the form's decline option; anything else (an orientation in
 * the person's own words alone, a self-described gender) is the person's; no answer, the decline default as before.
 */
function lgbtqValue(spec: FieldSpec, profile: Profile, settings: Settings, vocab: Vocab): ValueResult {
  if (!EEO_CHOICE_KINDS.includes(spec.kind)) return none('format-unsupported');
  // A list of orientations ("Gay", "Lesbian", "Straight"), with no Yes among its options, is the orientation's.
  const options = plainOptions(spec, vocab);
  if (options !== null && options.length > 0 && !options.some((option) => YES_LEAD.test(option.clean))) {
    return orientationOrTransgender('eeo.sexualOrientation', spec, profile, settings, vocab);
  }
  const { sexualOrientation: orientation, transgender, gender } = profile.eeo;
  const values = orientation?.kind === 'value' ? orientation.value.values : [];
  // The answer it rests on: the orientation where it says yes or is given, else the transgender or gender answer.
  const at = values.some((each) => each !== 'heterosexual' && each !== 'self-describe') || orientation !== undefined
    ? 'eeo.sexualOrientation' : transgender?.kind === 'value' && transgender.value ? 'eeo.transgender'
      : gender !== undefined ? 'eeo.gender' : 'eeo.transgender';
  const origin = fromProfile(at, 'eeo.lgbtq');
  const yes = values.some((each) => each !== 'heterosexual' && each !== 'self-describe')
    || (transgender?.kind === 'value' && transgender.value)
    || (gender?.kind === 'value' && gender.value.identity === 'non-binary');
  if (yes) return yesNo(true, origin, VALUE_TRANSFORM);
  if (orientation?.kind === 'decline' || transgender?.kind === 'decline') {
    return value({ origin: byRule('eeo.decline', orientation?.kind === 'decline' ? 'eeo.sexualOrientation'
      : 'eeo.transgender'), confidence: VALUE_EXPLICIT,
      choice: { intended: intendedDecline('generic'), domain: 'generic' } });
  }
  const straight = values.length > 0 && values.every((each) => each === 'heterosexual');
  const cisgender = transgender?.kind === 'value' && !transgender.value;
  const binary = gender?.kind !== 'value' || gender.value.identity === 'female' || gender.value.identity === 'male';
  if (straight && cisgender && binary) return yesNo(false, origin, VALUE_TRANSFORM);
  if (orientation === undefined && transgender === undefined) {
    return eeoDeclineDefault('eeo.lgbtq', spec, settings) ?? none('eeo-not-in-profile');
  }
  return none('low-confidence', true, true);
}

/** The value of a self-identification question (§8.7). */
export function eeoValue(category: FieldCategory, spec: FieldSpec, profile: Profile, settings: Settings, vocab: Vocab):
  ValueResult {
  // s2 core-gh (decision 12): sexual orientation and transgender identity have answers now.
  if (category === 'eeo.sexualOrientation' || category === 'eeo.transgender') {
    return orientationOrTransgender(category, spec, profile, settings, vocab);
  }
  // 2026-12-16 (§63): belonging to the LGBTQIA+ community.
  if (category === 'eeo.lgbtq') return lgbtqValue(spec, profile, settings, vocab);
  const domain = EEO_DOMAIN[category];
  if (domain === undefined) return eeoDeclineDefault(category, spec, settings) ?? none('eeo-not-in-profile');
  const { eeo } = profile;
  const question = category.slice('eeo.'.length) as 'gender' | 'hispanicLatino' | 'race' | 'veteran' | 'disability';
  const answer: Explicit<unknown> | undefined = eeo[question];
  if (answer === undefined) return eeoDeclineDefault(category, spec, settings) ?? none('eeo-not-in-profile');
  // jr7 RULES-7 R2 (jr7-O6, Oracle's lone "Hispanic or Latino" box under "Ethnicity", snapshot7 oraclecloud1): a lone box
  // whose label is that one answer is ticked only when the person's explicit answer is yes; a no or a decline leaves it
  // as it is (unticked: already correct), never a tick the person did not give.
  if (spec.kind === 'checkbox' && question === 'hispanicLatino') {
    const yes = answer.kind === 'value' && (answer as { value: boolean }).value;
    return value({ origin: answer.kind === 'decline' ? byRule('eeo.decline', `eeo.${question}`)
      : fromProfile(`eeo.${question}`), confidence: VALUE_EXPLICIT, check: yes });
  }
  if (!EEO_CHOICE_KINDS.includes(spec.kind)) return none('format-unsupported');
  const at = `eeo.${question}`;
  if (answer.kind === 'decline') {
    return value({ origin: byRule('eeo.decline', at), confidence: VALUE_EXPLICIT,
      choice: { intended: intendedDecline(domain), domain } });
  }
  const explicitValue = (choice: Choice | null, transform?: RuleId, extra: Partial<Candidate> = {}): ValueResult =>
    (choice === null ? none('eeo-not-in-profile')
      : value({ origin: fromProfile(at, transform), confidence: VALUE_EXPLICIT, choice, set: [choice], ...extra }));
  switch (question) {
    case 'gender': {
      const gender = eeo.gender as Extract<Profile['eeo']['gender'], { kind: 'value' }>;
      const { identity, selfDescribed } = gender.value;
      if (identity !== 'self-describe') return explicitValue(eeoChoice(domain, identity, vocab));
      const choice = eeoChoice(domain, identity, vocab, selfDescribed ? { freeText: selfDescribed } : {});
      return explicitValue(choice, 'eeo.self-describe', { flag: 'other-option-with-free-text' });
    }
    case 'hispanicLatino':
    case 'disability': {
      const yes = (answer as { value: boolean }).value;
      return explicitValue(eeoChoice(domain, yes ? 'yes' : 'no', vocab));
    }
    case 'veteran': {
      // A question about protected status (VEVRAA's "I am not a protected veteran") is answered by protected status:
      // every classification needs service, so someone who never served is not a protected veteran either. A question
      // about service is answered by service.
      const veteran = (eeo.veteran as Extract<Profile['eeo']['veteran'], { kind: 'value' }>).value;
      // s2 core-gh (decision 12; s2-pie-eeo-5 "Are you a veteran or active member of the United States Armed Forces?"):
      // serving now answers a question that asks about active members too. 2026-12-12: and one that asks about service
      // as such (SERVICE_ASKED): one serving now has served, never "No" to "Have you served in the U.S. military?".
      const text = `${spec.label} ${spec.description}`;
      const serving = veteran.activeDuty === true && (ACTIVE_MEMBER.test(text) || SERVICE_ASKED.test(text));
      return explicitValue(eeoChoice(domain, veteranAnswerId(veteran, serving, spec, vocab), vocab));
    }
    case 'race': {
      const races = (eeo.race as Extract<Profile['eeo']['race'], { kind: 'value' }>).value;
      const hispanic = eeo.hispanicLatino?.kind === 'value' ? { hispanicLatino: eeo.hispanicLatino.value } : {};
      // s2 core-gh (decision 12; s2-pie-eeo-1): a list that splits "Asian" takes the person's subgroups instead.
      const split = splitsAsian(spec);
      const subgroups = split ? eeo.raceSubgroups ?? [] : [];
      const choices = races.flatMap((race) => (race === 'asian' && subgroups.length > 0
        ? subgroups.map((subgroup) => subgroupChoice(subgroup, vocab, hispanic))
        : [eeoChoice(domain, race, vocab, hispanic)]));
      if (choices.some((choice) => choice === null)) return none('eeo-not-in-profile');
      const set = choices as Choice[];
      // s2 core-gh (decision 12): Hispanic or Latino, answered yes, is the list's Hispanic or Latino option where it
      // offers one: added to a list that takes several, chosen on a list that takes one (EEO-1's rule).
      const latino = hispanic.hispanicLatino === true && offersHispanicRace(spec)
        ? eeoChoice(domain, 'hispanic-latino', vocab, hispanic) : null;
      if (spec.kind === 'checkbox-group' || spec.kind === 'multiselect') {
        const own = eeo.raceSelfDescribed?.trim() ?? '';
        const described = own === '' ? [] : [{ intended: intendedUnknown('generic', SELF_DESCRIBE[0], SELF_DESCRIBE.slice(1),
          vocab), domain: 'generic', freeText: own } satisfies Choice];
        return value({ origin: fromProfile(at), confidence: VALUE_EXPLICIT,
          set: [...set, ...(latino === null ? [] : [latino]), ...described] });
      }
      if (latino !== null) return explicitValue(latino, 'eeo.hispanic-race');
      if (set.length === 1) return explicitValue(set[0]!);
      if (!settings.interpretations.twoOrMoreRaces) return none('ambiguous-options');
      const two = eeoChoice(domain, 'two-or-more-races', vocab, hispanic);
      return two === null ? none('ambiguous-options')
        : value({ origin: fromProfile(at, 'eeo.two-or-more-races'), confidence: VALUE_TWO_OR_MORE_RACES, choice: two,
          flag: 'filled-low-confidence' });
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Consent

/** The settings category a consent kind is pre-approved under; AI attestations and unrecognised consent have none. */
function consentCategoryOf(category: FieldCategory): ConsentCategory | null {
  const kind = category.startsWith('consent.') ? category.slice('consent.'.length) : '';
  return (CONSENT_CATEGORIES as readonly string[]).includes(kind) ? kind as ConsentCategory : null;
}

/** What a consent's answer reads besides its kinds (the owner's decision of 2026-11-01). */
export interface ConsentContext {
  /** The form requires it: it is needed to apply. */
  required: boolean;
  /** The run used no AI at all (a profile-only frame, and no AI asked for its application before), so an "I did not
   *  use AI" attestation is true. */
  aiFree: boolean;
  /** For a consent asked as a choice (classifyRules consentChoiceOption): the clean label of its one option that
   *  plainly agrees, which its tick chooses; 'pending' while its options are not read; null or absent for a box, or a
   *  radio group of Yes and No (its Yes chosen by polarity). */
  choice?: string | 'pending' | null;
  /** The field is a list, a combobox or a radio group (absent: a box or a text). With no `choice`, it offers an option
   *  that does not agree (a Yes and a No): a question. */
  list?: boolean;
  /** jr6 RULES R3 (ICIMS-15): the field is a lone box (a signature ticked, not typed). */
  box?: boolean;
  /** v4 (D5): a binding waiver the rules once handed to the person, asked as an agreement (Yes/No), decided here: agreed
   *  only when the form requires it, under either mode, and an optional one left unanswered, decided, as an optional
   *  binding box is (the disclosure: "except a binding clause the form does not require"). A consent read from its help
   *  text alone (the other cause the rules once handed over) needs no flag: its kinds decide it like any consent's (the
   *  v4 review, security M3). */
  bindingWaiver?: true;
  /** jr7 RULES-7 R2 (UKGR-V2): the signature's prompt shows the name to type ("Please type your full name to confirm:
   *  <first> <last>", the names the run typed at the start form): the profile's first and last name, in that order. */
  namePrompt?: true;
  /** 2026-12-13 (the owner's basic information): for a consent that names WhatsApp messages or other jobs, the kinds its
   *  words were read as before those kinds (classifyRules legacyConsentKindsOf): [] when they were read as no consent
   *  the field holds (a box: unrecognised consent). A person who has made no choice on such a kind keeps that reading. */
  legacy?: readonly FieldCategory[];
  /** 2026-12-14 (the final review: "I agree to receive text messages about news and offers" was ticked under Required
   *  only by the person's yes to texts about their applications): a text-message consent whose words name more than
   *  texts about the application (classifyRules textsNameMoreOf: news, offers, events, products, marketing). That yes
   *  does not approve it, which the Consents setting decides as before; a no to texts still unticks it. */
  textsBeyond?: true;
  /** 2026-12-16 (§62): the checks and agreements the field's words name (classifyRules agreementKindsOf), where it also
   *  agrees to more ("I agree to the privacy policy and consent to a drug test"): one the person said no to is never
   *  agreed to, as a kind they said no to is not; the rest decide as before. */
  agreements?: readonly AgreementKind[];
}

/** 2026-12-13 (the owner's decision: text messages and WhatsApp are two separate profile choices; "Profile should
 *  include all possible choice"): the profile choice each consent kind follows first. */
const CONSENT_CHOICES: Readonly<Partial<Record<FieldCategory, 'textMessages' | 'whatsappMessages' | 'otherJobs'>>> = {
  'consent.sms': 'textMessages', 'consent.whatsapp': 'whatsappMessages', 'consent.otherJobs': 'otherJobs',
};
/** 2026-12-13: the consent kinds read as other kinds before the basic information (ConsentContext.legacy). */
const READ_BEFORE_AS_OTHERS: ReadonlySet<FieldCategory> = new Set<FieldCategory>(['consent.whatsapp',
  'consent.otherJobs']);
/** 2026-12-17 (§74): the consent kinds that are one of the checks and agreements (a background check asked beside a
 *  privacy policy, or by a rule older than them), whose answer decides them as the words the field names do
 *  (ConsentContext.agreements). */
const CONSENT_AGREEMENTS: Readonly<Partial<Record<FieldCategory, AgreementKind>>> = {
  'consent.backgroundCheck': 'backgroundCheck',
};

/** 2026-12-13: the person's own choice on a consent kind (yes, no), or undefined where the kind has none or none is
 *  made. */
export function consentChoiceOf(kind: FieldCategory, profile: Profile): boolean | undefined {
  const choice = CONSENT_CHOICES[kind];
  return choice === undefined ? undefined : profile.preferences[choice];
}

/** A consent's tick (or Yes, or its one option that agrees: `option`), by the rule that gives it (2026-12-13: with the
 *  profile choice it follows, `at`). */
const ticked = (ruleId: RuleId, option?: string | null, at?: string): ValueResult => value({ origin: at === undefined
  ? { provenance: 'rule', ruleId } : byRule(ruleId, at),
  confidence: VALUE_CONSENT_PREAPPROVED,
  choice: typeof option === 'string' ? { intended: intendedText(option), domain: 'generic' satisfies MatchDomain }
    : { intended: { kind: 'boolean', value: true }, domain: 'polarity' satisfies MatchDomain }, check: true });

/**
 * The value of a consent field (§8.7; the owner's decision of 2026-11-01, docs/SPEC-AMENDMENTS.md §11): an AI
 * attestation (any consent that names AI) is ticked only when the run used no AI at all (consent.no-ai-attestation),
 * and otherwise left for the person (ai-attestation-ai-used), whatever the Consents mode. Every other consent is ticked
 * when each kind it names is approved (consent.preapproved), else when the form requires it, binding clauses included
 * (consent.required: it is needed to apply). Approved means, under Consents: All (settings.modes.consents, the
 * default since v3 Phase 3: the owner's decision of 2026-11-01, SPEC-AMENDMENTS §12), that every kind it names is one
 * the extension recognises, marketing, text messages and future jobs included, like Jobright; under Required only, that
 * each is pre-approved in settings. An unrecognised consent (a binding clause) is never approved: it is ticked only when
 * the form requires it. An optional one not approved is left unticked and recorded as decided
 * (consent-optional-unticked, never the person's). A signature types the person's full name on the same terms. A
 * consent asked as a choice ticks by choosing its one option that agrees (ConsentContext.choice), and waits for its
 * options while they are not read (waiting-for-options: the loop opens the list), so it is decided on what the list
 * really offers.
 */
export function consentValue(category: FieldCategory, consentKinds: readonly FieldCategory[] | undefined,
  profile: Profile, settings: Settings, consent: ConsentContext): ValueResult {
  const named = consentKinds && consentKinds.length > 0 ? consentKinds : [category];
  const attests = category === 'consent.aiAttestation' || named.includes('consent.aiAttestation');
  if (attests && !consent.aiFree) return none('ai-attestation-ai-used', true, true);
  if (consent.choice === 'pending') return none('waiting-for-options');
  const option = consent.choice;
  if (category === 'consent.aiAttestation') return ticked('consent.no-ai-attestation', option);
  // A true attestation among the label's kinds asks nothing more: the rest decide.
  const kinds = named.filter((kind) => kind !== 'consent.aiAttestation');
  const all = settings.modes.consents === 'all';
  const bySetting = (kind: FieldCategory): boolean => {
    const setting = consentCategoryOf(kind);
    return setting !== null && (all || settings.preapprovedConsent.includes(setting));
  };
  // 2026-12-13 (the owner: "`I would like to receive text message to this number about my job application` ... should
  // be in profile info"; text messages and WhatsApp are two separate profile choices): a kind the person said no to
  // (text messages, WhatsApp messages, other or future jobs) is never agreed to: a question gets its No, an optional box
  // is left unticked, and a required one, or a list whose one option agrees, is the person's. A binding waiver is
  // decided as before.
  const declined = consent.bindingWaiver === true ? undefined
    : kinds.find((kind) => consentChoiceOf(kind, profile) === false);
  // 2026-12-16 (§62): so too a check or agreement it names that the person said no to. 2026-12-17 (§74): and one its
  // consent kinds are (CONSENT_AGREEMENTS).
  const agreements = [...new Set([...consent.agreements ?? [],
    ...kinds.flatMap((kind) => CONSENT_AGREEMENTS[kind] ?? [])])];
  const said = profile.preferences.agreements ?? {};
  const refused = consent.bindingWaiver === true || declined !== undefined ? undefined
    : agreements.find((agreement) => said[agreement] === false);
  if (declined !== undefined || refused !== undefined) {
    // 2026-12-17 (§74; the review, V9): a No the Guard would block (consent.other takes consent.required alone:
    // guard/provenance.ts OWN_RULES) is never planned: the field is the person's.
    if (USER_ONLY_CATEGORIES.has(category)) return none('consent-requires-user', true, true);
    const at = declined !== undefined ? `preferences.${CONSENT_CHOICES[declined]!}` : `preferences.agreements.${refused!}`;
    if (consent.list === true && (consent.choice === null || consent.choice === undefined)) {
      return value({ origin: byRule('consent.profile-choice', at), confidence: VALUE_CONSENT_PREAPPROVED,
        choice: { intended: { kind: 'boolean', value: false }, domain: 'polarity' satisfies MatchDomain },
        check: false });
    }
    if (consent.required || consent.list === true) return none('consent-requires-user', true, true);
    return value({ origin: byRule('consent.profile-choice', at), confidence: VALUE_CONSENT_PREAPPROVED, check: false });
  }
  // 2026-12-17 (§74; the owner, asked what a box of TailorIT's "I agree to" and "I understand and agree to" rows left
  // unselected means: "Leave it unanswered"): a question (a Yes/No or any list) about text messages, WhatsApp messages,
  // other jobs, or a check or agreement, one of which the person has not chosen, is theirs, whatever the Consents
  // setting ("Tick every agreement box") and even where the form requires it (consent.required never answers it). A
  // binding waiver is decided as before; a box keeps the reading it had before those rows (below).
  if (consent.list === true && consent.bindingWaiver !== true
    && (kinds.some((kind) => CONSENT_CHOICES[kind] !== undefined && consentChoiceOf(kind, profile) !== true)
      || agreements.some((agreement) => said[agreement] !== true))) {
    return none('consent-requires-user', true, true);
  }
  // A kind the person said yes to is approved; any other kind as before: by the Consents setting, and WhatsApp messages
  // or other jobs, with no choice made, as the words were read before them (ConsentContext.legacy: each kind they were
  // read as approved; read as no consent, never). A question that was no consent before is the person's, as an AI's
  // reading of it was (2026-12-17, §74: every question about one not chosen is, above).
  const before = consent.legacy ?? [];
  // 2026-12-13 (the review: "I consent to receive text messages about my application and WhatsApp messages" was ticked
  // under Required only by the person's yes to texts, though they made no WhatsApp choice; the spec: "a profile choice
  // decides only its own kind", WhatsApp unset "as before: left unticked unless the Consents setting already ticked
  // them"): the kinds read before are approved by the Consents setting alone, as they were before, never by the
  // person's new choices.
  const approvedBefore = before.length > 0 && before.every((kind) => bySetting(kind));
  // The v4 review (security M3): a consent read from its help text alone is approved by its kinds like any other, never
  // whatever it covers: an optional binding clause there ("By checking this box I agree to binding arbitration") is
  // left unticked under All too.
  // 2026-12-14 (the final review): the person's yes to texts approves texts about their applications alone
  // (ConsentContext.textsBeyond).
  // 2026-12-17 (§74: "A box chosen is answered as agreed"): a kind that is one of the checks and agreements
  // (CONSENT_AGREEMENTS) the person chose is approved by that choice, as a kind of the "I agree to" row is.
  const choiceOf = (kind: FieldCategory): boolean | undefined => {
    const agreement = CONSENT_AGREEMENTS[kind];
    if (agreement !== undefined) return said[agreement] === true ? true : undefined;
    const chosen = consentChoiceOf(kind, profile);
    return chosen === true && kind === 'consent.sms' && consent.textsBeyond === true ? undefined : chosen;
  };
  const approved = consent.bindingWaiver !== true && kinds.length > 0 && kinds.every((kind) => {
    const chosen = choiceOf(kind);
    if (chosen !== undefined) return chosen;
    return READ_BEFORE_AS_OTHERS.has(kind) ? approvedBefore : bySetting(kind);
  });
  if (!approved && !consent.required) return none('consent-optional-unticked', false);
  // The profile choice a tick follows, where the person said yes to one of its kinds.
  const chosenYes = approved ? kinds.find((kind) => choiceOf(kind) === true) : undefined;
  const chosenAt = chosenYes === undefined ? undefined : CONSENT_AGREEMENTS[chosenYes] !== undefined
    ? `preferences.agreements.${CONSENT_AGREEMENTS[chosenYes]!}` : `preferences.${CONSENT_CHOICES[chosenYes]!}`;
  // v4 (D5, the owner's word of 2026-11-07: "just determine with your own"): a Yes/No question a consent is asked as
  // is decided like any consent: its agreeing answer is chosen (the Yes, by polarity) when approved or required. A
  // binding waiver is never approved, so it is agreed only when the form requires it, and an optional one is left
  // unanswered (decided, never the person's), as an optional binding box is. Both were the person's before (the audit of
  // 2026-11-06, S-5); nothing is the person's now.

  // jr6 RULES R3 (ICIMS-15, iCIMS's IForm Signature box `icims_f_signature`; Jobright's fillSignatureCheckboxes ticks
  // it: cited): a signature asked as a box is ticked on the signature's terms, as any consent box (written last in the
  // pass: plan/order.ts signatureLast). Owner Q6 may keep IForm signatures for the person.
  if (category === 'consent.signature' && consent.box === true) {
    return ticked(approved ? 'consent.signature-preapproved' : 'consent.required');
  }
  if (category === 'consent.signature') {
    // jr7 RULES-7 R2 (UKGR-V2): the first and last name where the prompt shows the name to type (never the page's own
    // words), else the full name.
    const shown = `${profile.identity.firstName} ${profile.identity.lastName}`.trim();
    const name = consent.namePrompt === true && profile.identity.firstName.trim() !== ''
      && profile.identity.lastName.trim() !== '' ? shown : profile.identity.fullName.trim();
    if (name === '') return none('no-profile-value');
    return value({ origin: byRule(approved ? 'consent.signature-preapproved' : 'consent.required', 'identity.fullName'),
      confidence: VALUE_CONSENT_PREAPPROVED, text: name });
  }
  if (chosenAt !== undefined && !USER_ONLY_CATEGORIES.has(category)) return ticked('consent.profile-choice', option, chosenAt);
  return ticked(approved && !USER_ONLY_CATEGORIES.has(category) ? 'consent.preapproved' : 'consent.required', option);
}

/**
 * 2026-12-16 (the owner: "profile info will include: I understand (or consent ...): AI analyze my resume, AI transcript
 * for the interview, ..., Drug test, FingerPrint, ... If these types of question is encountered, it will be answered
 * without AI (like previous one). AI will be used for only matching"; docs/SPEC-AMENDMENTS.md §62): a box or a question
 * that asks consent to checks and agreements alone (labelRules agreementHit), from the profile's answer to each it names
 * (`kinds`), never an AI's. A no to any: a question gets its No, an optional box is left unticked, and a required one,
 * or a list whose one option agrees, is the person's (as a consent kind they said no to is: consentValue). A yes to
 * every one: ticked, or its Yes (or its one option that agrees) chosen. Otherwise, as it was read before them
 * (`before`: a consent then decided as before, and anything else the person's). 2026-12-17 (§74; the owner, asked what
 * a box of TailorIT's "I understand and agree to" row left unselected means: "Leave it unanswered"): otherwise a
 * question (a Yes/No or any list) is the person's, whatever the Consents setting ("Tick every agreement box"); only a
 * box keeps the reading it had before them (a background check box ticked, pre-approved by default).
 */
export function agreementValue(kinds: readonly AgreementKind[], profile: Profile,
  consent: Pick<ConsentContext, 'required' | 'choice' | 'list'>, before: () => ValueResult): ValueResult {
  if (consent.choice === 'pending') return none('waiting-for-options');
  const said = profile.preferences.agreements ?? {};
  const refused = kinds.find((agreement) => said[agreement] === false);
  if (refused !== undefined) {
    const at = `preferences.agreements.${refused}`;
    if (consent.list === true && (consent.choice === null || consent.choice === undefined)) {
      return value({ origin: byRule('consent.profile-choice', at), confidence: VALUE_CONSENT_PREAPPROVED,
        choice: { intended: { kind: 'boolean', value: false }, domain: 'polarity' satisfies MatchDomain },
        check: false });
    }
    if (consent.required || consent.list === true) return none('consent-requires-user', true, true);
    return value({ origin: byRule('consent.profile-choice', at), confidence: VALUE_CONSENT_PREAPPROVED, check: false });
  }
  if (kinds.length > 0 && kinds.every((agreement) => said[agreement] === true)) {
    return ticked('consent.profile-choice', consent.choice, `preferences.agreements.${kinds[0]!}`);
  }
  // 2026-12-17 (§74): "Leave it unanswered".
  if (consent.list === true) return none('consent-requires-user', true, true);
  return before();
}

// ── jr6 RULES (FIXPLAN §6.3 R1): a signature's date, an EEO decline box, and the choices read from a list's own words ─

/**
 * JV-1, JZ-15, workday-new-1: the date that goes with a signature (consent.signatureDate: Jobvite's "Today's Date",
 * Workday's "Date signed"): today (`now`; YYYY-MM-DD in a date control, the layout the box shows in a text box),
 * written on the same terms as the signature's name (consentValue): when signatures are approved (Consents: All, or
 * "signature" pre-approved: consent.signature-date), else when the form requires it (consent.required); an optional
 * one not approved is left, decided. Never over a value the field holds (Jobright's jobvite `formatAnswer` sets
 * "Date" to today; cited as a behaviour).
 */
export function signatureDateValue(spec: FieldSpec, settings: Settings, now: Ymd): ValueResult {
  if (spec.current.kind === 'text' && spec.current.text.trim() !== '') return none('prefill-kept', false);
  const approved = settings.modes.consents === 'all' || settings.preapprovedConsent.includes('signature');
  if (!approved && !spec.required) return none('consent-optional-unticked', false);
  return value({ origin: { provenance: 'rule', ruleId: approved ? 'consent.signature-date' : 'consent.required' },
    confidence: VALUE_CONSENT_PREAPPROVED, date: { y: now.y, m: now.m, d: now.d } });
}

/** The EEO questions a decline box may belong to, by category. */
const DECLINE_BOX_QUESTIONS: Readonly<Partial<Record<FieldCategory, 'gender' | 'hispanicLatino' | 'race' | 'veteran'
  | 'disability'>>> = {
  'eeo.gender': 'gender', 'eeo.hispanicLatino': 'hispanicLatino', 'eeo.race': 'race', 'eeo.veteran': 'veteran',
  'eeo.disability': 'disability',
};

/**
 * U-09, ADP-17: a lone box that declines a self-identification question (labelRules label.eeo-decline-box: UltiPro's
 * "<question> I decline to say", ADP's "I decline to identify my race and ethnicity"): ticked (eeo.decline) for the
 * person's explicit decline, left unticked for an answer, which the list beside it carries; nothing without either (a
 * decline default is the list's, never the box's). Whether the list beside it already offers its own decline is the
 * planner's (plan/eeoDeclineBox.ts): the box is ticked only where the list lacks one.
 */
export function eeoDeclineBoxValue(category: FieldCategory, profile: Profile): ValueResult {
  const question = DECLINE_BOX_QUESTIONS[category];
  const answer: Explicit<unknown> | undefined = question === undefined ? undefined : profile.eeo[question];
  if (answer === undefined) return none('eeo-not-in-profile', false);
  const declined = answer.kind === 'decline';
  return value({ origin: declined ? byRule('eeo.decline', `eeo.${question}`) : fromProfile(`eeo.${question}`),
    confidence: VALUE_EXPLICIT, check: declined,
    choice: { intended: { kind: 'boolean', value: declined }, domain: 'polarity' } });
}

/** The usable options of a list read whole: none a placeholder, disabled, empty or injected. */
function plainOptions(spec: FieldSpec, vocab: Vocab) {
  if (spec.options === 'lazy') return null;
  return prepareOptions(spec.options, 'generic', vocab).list
    .filter((option) => !option.unusable && !option.disabled && !option.injected && option.clean.trim() !== '');
}

/** The one option of `options` a test picks, or null for none or several. */
function onlyOption<T extends { clean: string }>(options: readonly T[], test: (text: string) => boolean): T | null {
  const found = options.filter((option) => test(option.clean));
  return found.length === 1 ? found[0]! : null;
}

/**
 * JV-9 (Jobvite's consent gate, "Location of Residence and Language", select#jv-country-select: fixtures
 * ninjaone-consent-empty): the privacy policy's residence, chosen by the option naming the profile's country, else the
 * single real option, else one naming Global with English (then Global, then English), flagged
 * (location.policy-residence). Jobright's rules answer `label[for=jv-country-select]` through its server (cited).
 */
export function policyResidenceValue(spec: FieldSpec, profile: Profile, vocab: Vocab): ValueResult {
  const options = plainOptions(spec, vocab);
  if (options === null) return none('waiting-for-options', true);
  const country = profile.address?.country;
  const byCountry = country === undefined ? null
    : onlyOption(options, (text) => countriesNamed(text, vocab).includes(country));
  const chosen = byCountry ?? (options.length === 1 ? options[0]! : null)
    ?? onlyOption(options, (text) => /\bglobal\b/i.test(text) && /\benglish\b/i.test(text))
    ?? onlyOption(options, (text) => /\bglobal\b/i.test(text)) ?? onlyOption(options, (text) => /\benglish\b/i.test(text));
  if (chosen === null) return none('no-match', true);
  return value({ origin: { provenance: 'rule', ruleId: 'location.policy-residence',
    ...(byCountry !== null ? { path: 'address.country' as ProfilePath } : {}) }, confidence: VALUE_TRANSFORM,
  choice: { intended: intendedText(chosen.clean), domain: 'generic' }, flag: 'filled-low-confidence' });
}

/** JV-17: an option that says the person does not live in, or within reach of, the place ("N/A - I do not live in
 *  Illinois.", "Currently reside outside commutable distance"), as normalizeLabel reads it. jr6 fix (RULES-R19,
 *  REVC-6: NinjaOne's own options, fixtures/jobvite/ninjaone-step3, "N/A - I do not live in Illinois.", "No - I am in
 *  Illinois and outside of Chicago, IL.", "Yes - My address is in Chicago, IL."): a denial of living in the place the
 *  question asks about (NOT_THERE_DENIAL) wins; "outside" counts only for a commute, or outside that very place
 *  (NOT_THERE_OUTSIDE); an option that says the person is there (IN_THE_PLACE) is never one. */
const NOT_THERE_DENIAL = /\b(?:do\s+not|dont|does\s+not|doesnt)\s+(?:currently\s+)?(?:live|reside)\b|\bnot\s+(?:live|living|reside|residing|located|based)\b/;
const NOT_THERE_OUTSIDE = /\boutside\s+(?:of\s+)?(?:the\s+)?(.*)$/;
const IN_THE_PLACE = /\b(?:i\s+am|im|i\s+(?:currently\s+)?(?:live|reside))\s+(?:currently\s+)?in\b|\bmy\s+address\s+is\s+in\b/;

/** JV-17: the option among `options` that says the person does not live in, or within reach of, the asked place, or
 *  null for none or several (NOT_THERE_DENIAL before NOT_THERE_OUTSIDE). */
function notThereOption<T extends { clean: string }>(options: readonly T[], asked: { place: string; commute: boolean }):
  T | null {
  const place = asked.place.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  const names = (text: string) => new RegExp(String.raw`(?<![\p{L}\p{N}])${place}(?![\p{L}\p{N}])`, 'u').test(text);
  const keyOf = (text: string) => normalize(text, 'label').key;
  const denial = onlyOption(options, (text) => {
    const key = keyOf(text);
    const found = NOT_THERE_DENIAL.exec(key);
    if (found === null || IN_THE_PLACE.test(key)) return false;
    // "I do not live in Illinois" for Illinois, or "I do not live there"; never "I do not live in Chicago" for it.
    const after = key.slice(found.index + found[0].length);
    return names(after) || !/\bin\s+\w/.test(after);
  });
  if (denial !== null) return denial;
  return onlyOption(options, (text) => {
    const key = keyOf(text);
    const outside = NOT_THERE_OUTSIDE.exec(key);
    if (outside === null || IN_THE_PLACE.test(key)) return false;
    return asked.commute || names(outside[1]!);
  });
}

/** The regions a text names (a state's name, or its code in capitals in `raw`), as region entities. */
function regionsNamed(text: string, raw: string, vocab: Vocab): Array<{ code: string; country: string }> {
  const tokens = normalize(text, 'country').tokens;
  const phrases = vocab.phrases('region');
  const found: Array<{ code: string; country: string }> = [];
  for (let at = 0; at < tokens.length;) {
    const hit = phraseAt(phrases, tokens, at, raw);
    const entity = hit.id === null ? undefined : vocab.entity(hit.id);
    if (entity?.kind === 'region') found.push({ code: entity.code, country: entity.country });
    at += Math.max(hit.length, 1);
  }
  return found;
}

/**
 * JV-17 (VHL's "Question 10: If within commutable distance to Boston, MA, are you willing and able to work the Hybrid
 * schedule …", NinjaOne's "If you live in Illinois, is your address in the City of Chicago?"): a question asked only of
 * those living in, or within reach of, a place it names. When the profile's state is not that place's (or, for a place
 * with no state, its city or country is not that place), the option saying so is chosen (location.not-there, flagged);
 * when it is, or the profile does not say, nothing is (the person's, or the AI's).
 */
export function residesInValue(spec: FieldSpec, profile: Profile, vocab: Vocab): ValueResult {
  const asked = residencePlaceOf(normalize(spec.label, 'label').key);
  const address = profile.address;
  if (asked === null || address === undefined) return none('no-profile-value', false);
  const regions = regionsNamed(asked.place, spec.label, vocab);
  let elsewhere: { at: string } | null = null;
  if (regions.length > 0) {
    const own = address.region?.code;
    if (own === undefined) return none('no-profile-value', false);
    const home = regions.some((region) => region.code === own && region.country === (address.country ?? region.country));
    if (home) return none('no-profile-value', true);
    elsewhere = { at: 'address.region' };
  } else if (!asked.commute) {
    const countries = countriesNamed(asked.place, vocab);
    if (countries.length === 1 && address.country !== undefined) {
      if (countries[0] === address.country) return none('no-profile-value', true);
      elsewhere = { at: 'address.country' };
    } else if (address.city !== undefined) {
      if (normalize(address.city, 'label').key === asked.place) return none('no-profile-value', true);
      elsewhere = { at: 'address.city' };
    }
  }
  if (elsewhere === null) return none('no-profile-value', false);
  const options = plainOptions(spec, vocab);
  if (options === null) return none('waiting-for-options', true);
  const option = notThereOption(options, asked);
  if (option === null) return none('no-match', true);
  return value({ origin: byRule('location.not-there', elsewhere.at), confidence: VALUE_TRANSFORM,
    choice: { intended: intendedText(option.clean), domain: 'generic' }, flag: 'filled-low-confidence' });
}

/**
 * jr6 RULES R3 (WD-29, Workday's AEP "Do you have military training or a military certification related to this
 * position?", fixtures aep-application-questions-2): a qualification, never a self-identification. No when the person
 * served in no military branch (screening.governmentService) and is no veteran (eeo.veteran), both explicit
 * (legal.military-training); otherwise nothing (the `all` scope's AI).
 */
function militaryTrainingValue(profile: Profile): ValueResult {
  const service = profile.screening.governmentService;
  const veteran = profile.eeo.veteran;
  if (service?.kind !== 'value' || service.value.military || veteran?.kind !== 'value' || veteran.value.veteran) {
    return none('legal-not-in-profile');
  }
  return yesNo(false, fromProfile('screening.governmentService', 'legal.military-training'), VALUE_TRANSFORM);
}

/**
 * jr6 RULES R3 (JZ-11: JazzHR's "Will you be working from inside the United States?", "Are you able to work remotely
 * from a state within the United States?"; "Do you currently reside in the United States?"): yes when the profile's
 * address is in a country the question names (labelRules IN_COUNTRY), no when it is in another, flagged as the
 * inference it is (location.in-country). Nothing where the question names no country, or a place that may or may not be
 * one ("Georgia"), or the profile holds no country: TailorIT's AI answers it (ANSWERABLE_PROFILE_CATEGORIES). Never a
 * relocation question (labelRules IN_COUNTRY_NOT).
 */
export function inCountryValue(spec: FieldSpec, profile: Profile, vocab: Vocab): ValueResult {
  const places = placesNamed(spec.label, vocab);
  // 2026-12-14: a state where the country would be ("Do you reside in Massachusetts?") is the address's state's.
  if (!places.ambiguous && places.countries.length === 0 && asksNamedRegion(normalize(spec.label, 'label').key)) {
    return inListedRegionValue(spec, profile, vocab);
  }
  const home = inNamedCountry(spec, profile, vocab);
  return home === null ? none('no-profile-value', false) : inCountryAnswer(home);
}

/** Whether the address is in a country the label names; null where it names none, or a place that may or may not be
 *  one ("Georgia"), or the profile holds no country. */
function inNamedCountry(spec: FieldSpec, profile: Profile, vocab: Vocab): boolean | null {
  const home = profile.address?.country;
  const places = placesNamed(spec.label, vocab);
  if (home === undefined || places.ambiguous || places.countries.length === 0) return null;
  return places.countries.includes(home);
}

/** location.in-country's answer: yes or no, flagged as the inference it is. */
const inCountryAnswer = (home: boolean): ValueResult => yesNo(home, byRule('location.in-country', 'address.country'),
  VALUE_TRANSFORM, { flag: 'filled-low-confidence' });

/**
 * jr7 RULES-7 R2 (RBP7-08): whether the person lives in one of the states (or provinces) a question lists: yes when the
 * profile's region is among them, no when it is another one of the same country, flagged either way (the list is read
 * from the question's own words, codes in capitals only); nothing when the list cannot be read or the profile holds no
 * region (the `all` scope's AI).
 */
export function inListedRegionValue(spec: FieldSpec, profile: Profile, vocab: Vocab): ValueResult {
  const own = profile.address?.region?.code;
  const key = normalize(spec.label, 'label').key;
  // 2026-12-14 (labelRules asksNamedRegion): a question that names its states in its own words needs only one.
  const named = asksNamedRegion(key);
  const text = named ? spec.label : `${spec.label} ${spec.description}`;
  const regions = regionsNamed(text, text, vocab);
  // 2026-12-14 (the owner's "Our company can currently only hire candidates who physically reside in the US. Do you
  // currently live in the United States?"): a country named where no state is, the address's country's.
  if (named && regions.length === 0) {
    const home = inNamedCountry(spec, profile, vocab);
    return home === null || !namedRegionSettles(key, home, profile) ? none('no-profile-value', false)
      : inCountryAnswer(home);
  }
  if (own === undefined || regions.length < (named ? 1 : 2)) return none('no-profile-value', false);
  const country = profile.address?.country;
  const listed = regions.some((region) => region.code === own && (country === undefined || region.country === country));
  if (!listed && country !== undefined && !regions.some((region) => region.country === country)) {
    return none('no-profile-value', false);
  }
  if (named && !namedRegionSettles(key, listed, profile)) return none('no-profile-value', false);
  // 2026-12-15 (labelRules IN_LISTED_REGIONS): a move to one of them asked too, from the relocation answer where the
  // address is in none of them.
  if (!listed && !named && LISTED_MOVE.test(key)) {
    const move = profile.preferences.relocation;
    if (move === undefined || move.kind === 'decline') return none('no-profile-value', false);
    return listedAnswer(spec, vocab, move.value ? 'moves' : 'no', fromProfile('preferences.relocation'));
  }
  return listedAnswer(spec, vocab, listed ? 'lives' : 'no', fromProfile('address.region'));
}

/** 2026-12-15 (the owner's Greenhouse screenshot: "Do you currently reside in, or are you willing and able to relocate
 *  to, one of the states listed below before your start date?"): a move to one of the listed states asked too. */
const LISTED_MOVE = /\b(?:relocat\w*|move|moving)\b/;
/** An option's words for living there now ("Yes, I currently reside in one of the listed states"), and for moving
 *  there ("Yes, I am willing and able to relocate to one of the listed states prior to my start date"). */
const LIVES_THERE = /\b(?:currently|already|reside|resides|residing|resident|live|lives|living|located|based)\b/;
const MOVES_THERE = /\b(?:relocat\w*|move|moving|willing)\b/;

/**
 * The listed-states answer: yes from living in one of them or a move to one, else no; flagged, read from the address.
 * Where the form offers more than one yes ("Yes, I currently reside in …" / "Yes, I am willing and able to relocate
 * to …"), the one whose words say which: living there now, or moving there; none that says so alone is
 * ambiguous-options, left as it is.
 */
function listedAnswer(spec: FieldSpec, vocab: Vocab, answer: 'lives' | 'moves' | 'no', origin: ValueOrigin):
  ValueResult {
  const extra: Partial<Candidate> = { flag: 'filled-low-confidence' };
  const yeses = answer === 'no' || spec.options === 'lazy' ? []
    : prepareOptions(spec.options, 'generic', vocab).list
      .filter((option) => !option.unusable && !option.disabled && !option.injected && leadingPolarity(option) === true);
  if (yeses.length < 2) return yesNo(answer !== 'no', origin, VALUE_TRANSFORM, extra);
  const says = (option: PreparedOption) => {
    const key = option.norm.tokens.join(' ');
    return answer === 'lives' ? LIVES_THERE.test(key) && !MOVES_THERE.test(key) : MOVES_THERE.test(key);
  };
  const chosen = yeses.filter(says);
  if (chosen.length !== 1) return none('ambiguous-options');
  return value({ origin, confidence: VALUE_TRANSFORM, choice: { intended: intendedText(chosen[0]!.clean),
    domain: 'generic' }, ...extra });
}

/** A place smaller than a state, or around one: "the greater Boston area", "Denver metro", "Cook County". */
const NAMED_AREA = /\b(?:area|metro|metropolitan|greater|city|county|counties|town|vicinity|surrounding|near|nearby|miles?|km|kilomet(?:er|re)s?|radius|distance|outside)\b/;
/** A distance from a place, which crosses state lines: "within 50 miles of Boston, MA". */
const NAMED_DISTANCE = /\b(?:miles?|km|kilomet(?:er|re)s?|radius|distance|near|nearby|vicinity|surrounding|outside)\b/;

/**
 * 2026-12-14: whether the address settles a question that names a state (or a country) and maybe a place in it
 * (asksNamedRegion).
 * Its state alone, or the state offered as another choice ("the greater Boston area or in Massachusetts"): the state
 * answers yes, another state no. A place within the state ("the Denver metro area, Colorado"): yes only when the
 * profile's city is the place named, no from another state. A distance ("within 50 miles of Boston, MA") answers yes
 * from the state, as an "or" does, and never no: a neighbouring state may be within it.
 */
function namedRegionSettles(key: string, listed: boolean, profile: Profile): boolean {
  if (!NAMED_AREA.test(key)) return true;
  if (!listed) return !NAMED_DISTANCE.test(key);
  if (/\bor\b/.test(key)) return true;
  const city = profile.address?.city === undefined ? '' : normalize(profile.address.city, 'label').key;
  return city !== '' && ` ${key} `.includes(` ${city} `);
}

// jr6 RULES end
