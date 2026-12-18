/*
 * The label rules (docs/design/core.md §8.3), the third of the three rule sources: regular expressions over the
 * normalized label (normalizeLabel: folded, punctuation as spaces, parentheticals left out). LABEL_RULES is the design's
 * list, verbatim and in its order, and the first rule that matches decides, with two refinements the design states
 * beside it: a rule whose category the field's kind cannot hold is no match, so the next rule is tried, and when a
 * label matches several consent kinds the strictest wins (§8.7).
 *
 * The resolver review (2026-10-30) found real wordings the list answers wrongly with no flag, so more refinements sit
 * beside the list rather than in it, which keeps the list the design's (docs/design/core.md §8.3 is to record them):
 * - PRE_RULES run first. A question that ties authorization to sponsorship, a work permit, a nationality and an age
 *   are questions no profile answer states, so they go to the person (a `needsUser` hit).
 * - A lone checkbox or a radio worded as consent (a consent verb, "Do you consent", "Would you like to receive", an AI
 *   attestation) is read as consent before anything else, so a box that certifies or consents is never ticked from a
 *   profile answer (the specification: consent is never inferred). A criminal-history claim still goes to the person
 *   first.
 * - REFINEMENTS narrow some of the design's rules (a phone, an employer or a job title must be the label's own noun,
 *   not a word in a question; a self-identification topic needs a self-identification wording; sponsorship needs its
 *   immigration sense) and widen others to the wordings real forms use (gender, race, veterans, criminal history, AI
 *   attestations, unrecognised consent).
 * - A legal, EEO or sensitive question on a kind that cannot hold its answer stops at a needs-user hit instead of
 *   letting a later rule claim it; consent does the same once no consent kind fits the field.
 * - Consent wording adds unrecognised consent (`consent.other`) for each clause no specific kind covers, and an AI
 *   attestation whenever it names AI; only a real "I did not use AI" statement (attestsNoAiUse) is one a run reads as
 *   forbidding AI (the Phase E review, M5).
 * - Data retention is the employer retaining or keeping the application on file; being contacted about future roles,
 *   job alerts and a talent community or pool are marketing (the Phase E review, B1), which is never pre-approved by
 *   default.
 */
import { LABEL_RULE_CONFIDENCE } from '../confidence';
import type { FieldKind } from '../enums';
import { normalize } from '../text/normalize';
import type { FieldCategory, PolicyClass } from '../types/intent';
import { AGREEMENT_KINDS, type AgreementKind } from '../types/profile';
import { kindAllowed, policyClassOf, USER_ONLY_CATEGORIES } from './categories';

/** How sure a label rule is: strong 0.97, normal 0.92, weak 0.75 (LABEL_RULE_CONFIDENCE). */
export const RULE_STRENGTHS = ['strong', 'normal', 'weak'] as const;
export type RuleStrength = (typeof RULE_STRENGTHS)[number];

/** What a section is about, for the rules that tell an employment date from a school date. */
export const SECTION_KINDS = ['experience', 'education', 'other'] as const;
export type SectionKind = (typeof SECTION_KINDS)[number];

/** What a rule's category function reads. */
export interface RuleCtx {
  /** The text the rule matched: the normalized label, or the normalized label and description together. */
  label: string;
  section: SectionKind;
  kind: FieldKind;
  /** The normalized words of the label's parentheticals, '' when none: the sponsorship rule reads a time there too. */
  qualifiers: string;
  /** The label as the page wrote it, '' when the caller has none: "Why Acme?" needs the capital. */
  rawLabel: string;
  /** The field's block, when it sits in a repeatable section. */
  block?: number;
  /** jr6 RULES (ICIMS-09, O7): the entry the field belongs to, when it sits in a job's or a school's own block
   *  (entryOf): its place parts are that entry's, never the home address. */
  entry?: EntryKind;
}

/** jr6 RULES: the kinds of profile entry a section may hold. */
export type EntryKind = 'experience' | 'education';

/**
 * jr6 RULES (ICIMS-09, O7): the entry a field's section is, or null: a section about work or school (sectionKindOf)
 * that is a repeatable block (it has a block index) or that the adapter names by the entry's own word ("experience",
 * "education": iCIMS's employer and school blocks, Oracle's education editor). A heading that only mentions employment
 * ("Employment Application") is no entry, so the person's own address there stays theirs.
 */
export function entryOf(section: { id: string; block?: number }): EntryKind | null {
  const kind = sectionKindOf(section.id);
  if (kind === 'other') return null;
  return section.block !== undefined || section.id === kind ? kind : null;
}

/** What matchLabelRules reads besides the text, when the caller has it (classifyByRules always passes all three). */
export interface LabelContext {
  qualifiers?: string;
  rawLabel?: string;
  block?: number;
  /** s2 core-gh (decision 13): the label's question sentences alone (questionSentences), normalized, when it also
   *  states something after its last question ("…? You must be work authorized … without the need for employer
   *  sponsorship."): a pre-rule that joins two answers reads only what is asked. Absent otherwise. */
  questions?: string;
  /** jr6 RULES: the entry the field's section is (entryOf), when it is one. */
  entry?: EntryKind;
  /** jr7 RULES-7 (ICIMS7-06): the field is a list read whole whose options are exactly a Yes and a No: a skills list it
   *  never is. */
  yesNoOptions?: true;
  /** jr7 RULES-7 R2 (DF7-11): the field is required. */
  required?: true;
  /** 2026-12-16 (§62): read without the checks-and-agreements rule (agreementHit): how the field was read before it,
   *  which a box whose answer the profile does not settle keeps, or one whose help text binds the person to more. */
  noAgreements?: true;
  /** 2026-12-17 (review of section 73): the field's help text, normalized, when the label is read without it: the
   *  checks-and-agreements rule never reads Other beside Form I-9, E-Verify or an eligibility to work it names
   *  (agreementKindsIn). */
  description?: string;
}

/** One label rule. `^…$` in a pattern means the whole label must match. */
export interface LabelRule {
  id: string;
  re: RegExp;
  category: FieldCategory | ((ctx: RuleCtx) => FieldCategory);
  strength: RuleStrength;
}

/**
 * Why the rules hand a field to the person: nothing (the profile, a pre-approval, a saved answer or an LLM) may answer
 * it, and the resolver gives it the action `needs-user`, blank and flagged, whatever its category's policy allows.
 */
export const NEEDS_USER_CAUSES = [
  /** A legal, EEO or sensitive question, or consent, on a kind that cannot hold its answer. */
  'kind-mismatch',
  /** A legal, EEO, consent or sensitive category read from the help text alone, never from the label. */
  'description-only',
  /** A legal, EEO, consent or sensitive reading that another source contradicts. */
  'source-conflict',
  /** A self-identification or other sensitive topic in a question that does not ask for the person's own answer. */
  'sensitive-topic',
  /** Authorization tied to sponsorship ("authorized to work without sponsorship"): no one profile answer states it. */
  'authorization-and-sponsorship',
  /** A sponsorship question whose time cannot be read: a "currently" in another clause, or the past tense. */
  'unclear-time',
  /** Whether a work or residence permit is held or needed: neither authorization nor sponsorship says it. */
  'work-permit',
  /** Nationality, or a country of citizenship, birth or origin: the profile holds none. */
  'nationality',
  /** Age or date of birth: the profile holds only whether the person is over 18. */
  'age',
  /** Current, previous or historical pay: the profile holds only expected pay, and saved answers refuse pay. */
  'current-pay',
  /** How the application was made (the audit of 2026-11-06, S-4): whether AI, automation, an extension or someone's help
   *  made it, or a denial that any was used. Only the person can say; the extension is automation itself. */
  'how-made',
  /** A binding waiver or covenant (arbitration, a jury-trial or class-action waiver, a non-compete or non-solicitation)
   *  asked on anything but a lone checkbox (the audit of 2026-11-06, S-5): the person's, never an AI's. */
  'binding-waiver',
  /** jr7 RULES-7 (UKGR-14): a national id or a social security number, or its type: only the person types one, never a
   *  profile value, a saved or earlier answer, nor an AI. */
  'identifier',
] as const;
export type NeedsUserCause = (typeof NEEDS_USER_CAUSES)[number];

/** What a rule's hand-off to the person still lets the `all` scope answer (plan/answers.ts openAnswerable): a legal
 *  question on a kind its profile answer could not be matched into (a yes or no in a text box), one read from its help
 *  text, authorization tied to sponsorship, a sponsorship time that cannot be read, a work permit, a nationality, an
 *  age (never a birth date). 2026-12-12: the resolver first answers one from the person's own answers where they settle
 *  it (policy.ts handOffValue), and one whose answer lives in a sensitive part this browser may not read stays theirs. */
export const AI_OPENABLE_CAUSES: ReadonlySet<NeedsUserCause> = new Set<NeedsUserCause>(['kind-mismatch',
  'description-only', 'authorization-and-sponsorship', 'unclear-time', 'work-permit', 'nationality', 'age']);

const EXPERIENCE_WORDS = new Set(['experience', 'experiences', 'employment', 'employer', 'employers', 'internship',
  'internships']);
const EDUCATION_WORDS = new Set(['education', 'educational', 'academic', 'academics', 'school', 'schools',
  'schooling', 'university', 'college']);
/** Headings that name a work history in two words although neither word does alone ("career history"). */
const EXPERIENCE_PAIRS: ReadonlyArray<readonly [string, readonly string[]]> = [
  ['work', ['history', 'experience', 'background', 'positions']],
  ['job', ['history']],
  ['career', ['history', 'background']],
  ['professional', ['experience', 'background', 'history']],
  ['positions', ['held']],
];

/**
 * What a section id is about. The id is an adapter's ('experience', 'education', 'main') or the slug of the nearest
 * heading ('work-experience', 'employment-history', 'education-history'), camelCase included ('workExperience'). A
 * work, job or career history and internships count as experience; bare 'work' or 'professional' do not
 * ('work-authorization', 'professional-references'). An id that names both, or neither, is 'other'.
 */
export function sectionKindOf(sectionId: string): SectionKind {
  const words = sectionId.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/)
    .filter((word) => word !== '');
  const experience = words.some((word) => EXPERIENCE_WORDS.has(word))
    || (words.includes('history') && (words.includes('work') || words.includes('job')))
    || words.some((word, at) => EXPERIENCE_PAIRS.some(([first, seconds]) => word === first
      && seconds.includes(words[at + 1] ?? '')));
  const education = words.some((word) => EDUCATION_WORDS.has(word));
  if (experience === education) return 'other';
  return experience ? 'experience' : 'education';
}

/** Which time a sponsorship question asks about; 'unclear' goes to the person. */
export const SPONSORSHIP_TIMES = ['combined', 'now', 'future', 'unclear'] as const;
export type SponsorshipTime = (typeof SPONSORSHIP_TIMES)[number];

const NOW_WORD = String.raw`(?:now|currently|presently|today|at\s+present|at\s+this\s+time|at\s+the\s+moment)`;
const FUTURE_WORD = String.raw`(?:future|later|going\s+forward|eventually|down\s+the\s+road|in\s+the\s+coming\s+\w+|at\s+a\s+later\s+(?:date|time|point))`;
const NEED_WORD = String.raw`(?:require|requires|required|requiring|need|needs|needed|needing)`;
/** Words that cover now as well as later: the combined question even with no "now" ("Will you ever require..."). */
const ANY_TIME = /\b(?:ever|at\s+any\s+(?:time|point)|anytime|at\s+some\s+point)\b/;
const FUTURE = new RegExp(String.raw`\b${FUTURE_WORD}\b`);
const ANY_NOW = new RegExp(String.raw`\b${NOW_WORD}\b`);
/** A "now" that belongs to the requirement: within a few words of require or need, or paired with a future time ("now
 *  or later"). Further off it may be another clause's ("a role you are currently applying for"). */
const NOW_OF_THE_NEED = new RegExp(String.raw`\b${NOW_WORD}\s+(?:\w+\s+){0,2}?${NEED_WORD}\b|\b${NEED_WORD}\s+(?:\w+\s+){0,3}?${NOW_WORD}\b|\b${NOW_WORD}\s+or\s+(?:(?:will|would)\s+you\s+)?(?:in\s+the\s+)?${FUTURE_WORD}\b`);
/** A present-tense question joined to a future one: "Do you require sponsorship, or will you in the future?" */
const NOW_OR_WILL = new RegExp(String.raw`\b(?:do|does)\s+you\s+(?:\w+\s+){0,2}?${NEED_WORD}\b.*\bor\s+(?:will|would)\s+you\b|\b(?:do|does)\s+you\s+or\s+(?:will|would)\s+you\b`);
/** Sponsorship in the past: "Have you ever been sponsored?", "Has an employer sponsored you?" */
export const PAST_SPONSORSHIP = /\b(?:have|has|had|was|were)\b(?:\s+\w+){0,3}?\s+(?:been\s+)?sponsored\b|\bsponsored\s+(?:you|by)\b|\b(?:have|has|had)\s+you\s+(?:ever\s+|previously\s+|already\s+)?(?:required|needed|held|received|obtained)\b/;

/**
 * Which time a normalized sponsorship question asks about (docs/ARCHITECTURE.md defines the kinds by meaning). A word
 * that covers any time ("ever", "at any point"), a "now" of the requirement with a future time ("now or later"), or a
 * present-tense question joined to a "will you" one is the combined question. A future time alone is future-only; a
 * "now" of the requirement alone ("currently require", "at this time", "presently") is now-only. A "now" in another
 * clause ("Are you currently located in the US, and will you require sponsorship?") and the past tense are 'unclear'.
 * No time at all is the combined question, which answers No only when both of the person's answers are an explicit no.
 */
export function sponsorshipTime(label: string): SponsorshipTime {
  if (PAST_SPONSORSHIP.test(label)) return 'unclear';
  if (ANY_TIME.test(label)) return 'combined';
  const future = FUTURE.test(label);
  const now = NOW_OF_THE_NEED.test(label);
  if ((now && future) || NOW_OR_WILL.test(label)) return 'combined';
  if (future) return 'future';
  if (now) return 'now';
  return ANY_NOW.test(label) ? 'unclear' : 'combined';
}

/**
 * Which sponsorship question a normalized label asks (§8.3 and docs/ARCHITECTURE.md), from sponsorshipTime: the
 * combined question is `workAuth.sponsorship`, answered by `legal.sponsorship-combined`; a future-only question
 * `workAuth.sponsorshipFuture`; a now-only one `workAuth.sponsorshipNow`. An unclear time is read as the combined
 * question here, and matchLabelRules hands that field to the person.
 */
export function sponsorshipKind(label: string): FieldCategory {
  const time = sponsorshipTime(label);
  if (time === 'future') return 'workAuth.sponsorshipFuture';
  if (time === 'now') return 'workAuth.sponsorshipNow';
  return 'workAuth.sponsorship';
}

// ── 2026-12-13: the basic information's consents (the owner: "Country, City, County, I have a preferred or chosen
// name, `I would like to receive text message to this number about my job application`, ... should be in profile info.
// so they should be filled from profile(not AI, or the other)"; the owner's decision of 2026-12-13: text messages and
// WhatsApp are two separate profile choices) ──────────────────────────────────────────────────────────────────────────

/** WhatsApp messages agreed to ("WhatsApp Opt-in", "I consent to receiving WhatsApp messages", "… would like to receive
 *  two-way conversational messages via WhatsApp."), never a WhatsApp number alone. */
const WHATSAPP_MESSAGES = /\bwhats\s?app\s+(?:\w+\s+){0,2}?(?:opt\s+in|messages?|messaging|updates?|notifications?|communications?|alerts?|chats?|consent)\b|\b(?:opt\s+in|messages?|messaging|updates?|notifications?|communications?|alerts?|contact(?:ed)?|reach(?:ed)?|texts?|chat)\b(?:\s+\w+){0,6}?\s+(?:via|by|on|through|over|using|in)\s+whats\s?app\b/;
/** Other or future roles, as OTHER_JOBS names them (2026-12-13, the review: with every noun of them, "future job
 *  opportunities", so the words left beside them are the label's others: consentEntries MORE_TOPICS). */
const ROLE_NOUN = String.raw`(?:jobs?|roles?|positions?|openings?|opportunit\w*|vacanc\w*|careers?)`;
const OTHER_ROLES = String.raw`(?:future|other|additional|similar|upcoming|alternative|alternate)\s+(?:\w+\s+){0,2}?${ROLE_NOUN}(?:\s+${ROLE_NOUN})*`;
/** Other or future jobs: being considered for them ("I would like to be considered for other positions", "Would you
 *  like to be considered for future opportunities at Twitch when you apply?") or contacted about them ("Spotify has my
 *  consent to contact me about future job opportunities."). Emails, alerts and newsletters about new openings stay
 *  marketing (MARKETING_WIDE). 2026-12-13 (the review: "Text me about other opportunities at Acme" was a text-message
 *  consent alone, ticked by the person's yes to texts about their applications though they said no to other jobs):
 *  texted about them too, by the roles' own words, so the texting stays the text-message consent's (consentEntries).
 *  2026-12-14 (cross-check: Tripledot's "By checking this box, I agree to allow Tripledot Studios to retain my data for
 *  future opportunities for employment for up to 730 days ..." was data retention alone, ticked though the person said
 *  no to other jobs): the person's data or application retained, kept or held (on file) for other or future roles or
 *  employment, by the roles' own words, so the keeping stays the retention's and the label needs both approved. */
const OTHER_JOBS = new RegExp(String.raw`\bconsider(?:ed|ing)?\s+(?:me\s+|you\s+)?for\s+(?:\w+\s+){0,2}?${OTHER_ROLES}\b|\b(?:contact|contacted|contacting|reach\s+out\s+to|reached\s+out\s+to|get\s+in\s+touch\s+with)(?:\s+(?:me|you))?\s+(?:\w+\s+){0,2}?(?:about|regarding|for|on|with|concerning)\s+(?:any\s+)?${OTHER_ROLES}\b|(?<=\btext(?:ed|ing)?\s+(?:me|you)\s+(?:\w+\s+){0,2}?)(?:about|regarding|on|concerning)\s+(?:\w+\s+){0,3}?${OTHER_ROLES}\b|(?<=\b(?:(?:(?:retain|keep|store|hold)\w*|storing|kept|held)\s+(?:\w+\s+){0,6}?(?:data|information|details|applications?|cv|resume|profile)|on\s+file)\s+(?:\w+\s+){0,6}?)for\s+(?:\w+\s+){0,2}?(?:future|other|additional|similar|upcoming)\s+(?:\w+\s+){0,2}?(?:${ROLE_NOUN}|employment)\b`);
/** Texts asked in fewer words (the survey of 2026-12-13: Paycom's "Opt in for texts to this number", CareerPlug's "Text
 *  me updates about my application"), text alerts, and text-message updates about the application. Their words are a
 *  text-message consent's alone only where the rest of the label names nothing more (consentEntries MORE_TOPICS).
 *  2026-12-14 (cross-check: Concurrent's "By providing your phone number you agree to receive informational text
 *  messages ... will send updates about your application via SMS." was marketing too, left unticked by the person's yes
 *  to texts under Required only): updates about the application sent by text. */
const SMS_TEXTS = /^(?:yes\s+)?(?:please\s+)?text\s+me\b(?:\s+\w+){0,4}?\s+(?:about|regarding|on)\s+(?:my|the)\s+(?:job\s+)?application\b|^(?:yes\s+)?(?:please\s+)?text\s+me\b|\btexts?\s+(?:to|on|at)\s+(?:this|my|the)\s+(?:phone\s+|mobile\s+|cell\s+)?(?:number|phone)\b|\bopt\s+in\s+(?:for|to)\s+(?:receiv\w+\s+)?texts?\b|\btext\s+(?:alerts?|notifications?)\b|\b(?:sms|text\s+messages?)\s+(?:updates?|alerts?|notifications?)\s+(?:about|regarding|on|for)\s+(?:my|your|the)\s+(?:job\s+)?application\b|\bupdates?\s+(?:about|regarding|on)\s+(?:my|your|the)\s+(?:job\s+)?application\s+(?:via|by|through|over)\s+(?:sms|texts?|text\s+messages?)\b/;
/** 2026-12-13 (the review): what a consent's words may name beside a taking kind's own (consentEntries): jobs, roles or
 *  openings other than the one applied for, news, offers, promotions, events, products or marketing. */
const MORE_TOPICS = /\b(?:jobs|careers?|vacanc\w*|postings?|news|newsletters?|offers?|promotions?|promotional|deals?|discounts?|events?|marketing|products?|services?|surveys?)\b|(?<!\b(?:this|the|that|my)\s)\b(?:roles?|positions?|openings?|opportunit\w*)\b|\bjob\s+(?!applications?\b)\w+/;

/** §8.3's label rules, verbatim and in the design's order: the first that matches decides. */
export const LABEL_RULES: ReadonlyArray<LabelRule> = [
  { id: 'label.preferred-name', re: /preferred\s+(?:first\s+)?name|nickname|name\s+you\s+go\s+by/, category: 'identity.preferredName', strength: 'strong' },
  { id: 'label.first-name', re: /^(?:legal\s+)?first\s+name$|^given\s+name$|^forename$/, category: 'identity.firstName', strength: 'strong' },
  { id: 'label.middle-name', re: /^middle\s+(?:name|initial)/, category: 'identity.middleName', strength: 'strong' },
  { id: 'label.last-name', re: /^(?:legal\s+)?(?:last\s+name|surname|family\s+name)$/, category: 'identity.lastName', strength: 'strong' },
  { id: 'label.full-name', re: /^(?:full\s+|legal\s+)?name$|^your\s+(?:full\s+)?name$/, category: 'identity.fullName', strength: 'strong' },
  { id: 'label.pronouns', re: /\bpronouns?\b/, category: 'identity.pronouns', strength: 'normal' },
  { id: 'label.email', re: /^e\s?mail(?:\s+address)?$/, category: 'contact.email', strength: 'strong' },
  { id: 'label.phone-country', re: /country\s+code|dial(?:ing)?\s+code/, category: 'contact.phoneCountry', strength: 'normal' },
  { id: 'label.phone', re: /\b(?:phone|mobile|cell|telephone)\b(?!\s+type)/, category: 'contact.phone', strength: 'normal' },
  { id: 'label.address2', re: /address\s+line\s*2|\bapt\b|\bsuite\b|\bunit\b/, category: 'address.line2', strength: 'normal' },
  { id: 'label.address1', re: /^(?:street\s+)?address(?:\s+line)?\s*1?$/, category: 'address.line1', strength: 'normal' },
  { id: 'label.city', re: /^city$|^town$/, category: 'address.city', strength: 'strong' },
  { id: 'label.region', re: /^(?:state|province|region|state\s+province|state\s+region)$/, category: 'address.region', strength: 'strong' },
  { id: 'label.postal', re: /\bzip\b|postal|post\s?code/, category: 'address.postalCode', strength: 'strong' },
  { id: 'label.country', re: /^country(?:\s+of\s+residence)?$/, category: 'address.country', strength: 'strong' },
  // 2026-12-16 (§63, the owner's "What city & state do you currently and permanently reside in?"): the city (and state)
  // the person lives in, asked so.
  { id: 'label.location', re: /^(?:current\s+)?location$|where\s+are\s+you\s+(?:currently\s+)?(?:located|based)|^city\s+state$|^(?:in\s+)?(?:what|which)\s+city(?:\s+(?:and\s+)?(?:state|province|region))?\s+(?:do|are)\s+you\s+(?:currently\s+)?(?:(?:and\s+)?permanently\s+)?(?:reside|live|located|based)(?:\s+in)?$|^where\s+do\s+you\s+(?:currently\s+)?(?:(?:and\s+)?permanently\s+)?(?:reside|live)$/, category: 'location.current', strength: 'normal' },
  { id: 'label.linkedin', re: /linked\s?in/, category: 'links.linkedin', strength: 'strong' },
  { id: 'label.github', re: /git\s?hub/, category: 'links.github', strength: 'strong' },
  { id: 'label.portfolio', re: /\bportfolio\b/, category: 'links.portfolio', strength: 'normal' },
  { id: 'label.twitter', re: /\btwitter\b|\bx\s+(?:handle|profile)\b/, category: 'links.twitter', strength: 'normal' },
  { id: 'label.website', re: /(?:personal\s+)?web\s?site|\burl\b|\bblog\b/, category: 'links.website', strength: 'weak' },
  { id: 'label.work-auth', re: /(?:legally\s+)?(?:authori[sz]ed|eligible|permitted)\s+to\s+work|right\s+to\s+work|work\s+authori[sz]ation/, category: 'workAuth.authorized', strength: 'strong' },
  { id: 'label.sponsorship', re: /\bsponsor(?:ship)?\b|\bh\s?1\s?b\b|visa\s+(?:support|transfer)/, category: (c) => sponsorshipKind(c.label), strength: 'strong' },
  { id: 'label.visa-type', re: /(?:visa|immigration)\s+(?:type|status)|current\s+visa/, category: 'workAuth.visaType', strength: 'normal' },
  { id: 'label.citizenship', re: /\bcitizen(?:ship)?\b/, category: 'workAuth.status', strength: 'normal' },
  { id: 'label.clearance', re: /security\s+clearance|clearance\s+level/, category: 'workAuth.clearance', strength: 'normal' },
  { id: 'label.over18', re: /(?:at\s+least|over|older\s+than)\s+18|18\s+years\s+(?:of\s+age|or\s+older)|legal\s+(?:working\s+)?age/, category: 'screening.over18', strength: 'strong' },
  { id: 'label.criminal', re: /\bconvicted\b|\bfelony\b|\bcriminal\b/, category: 'screening.criminalHistory', strength: 'strong' },
  { id: 'label.hispanic', re: /hispanic|latin[oax]/, category: 'eeo.hispanicLatino', strength: 'strong' },
  { id: 'label.race', re: /^race\b|\bethnicity\b|\bracial\b/, category: 'eeo.race', strength: 'strong' },
  { id: 'label.gender', re: /^gender(?:\s+identity)?$|^sex$|what\s+is\s+your\s+gender/, category: 'eeo.gender', strength: 'strong' },
  { id: 'label.veteran', re: /\bveteran\b|military\s+service/, category: 'eeo.veteran', strength: 'strong' },
  { id: 'label.disability', re: /\bdisabilit(?:y|ies)\b/, category: 'eeo.disability', strength: 'strong' },
  // 2026-12-16 (§63, the owner's "Do you belong to the LGBTQIA+ community?"): the person's own belonging to it, from the
  // orientation, transgender and gender answers (policy.ts lgbtqValue); never experience with it ("Do you have
  // experience supporting LGBTQ+ youth?"), which stays the person's.
  { id: 'label.lgbtq', re: /\b(?:belong(?:s|ing)?\s+to|members?\s+of|part\s+of|identify\s+(?:as|with)|consider\s+(?:yourself|myself)|are\s+you|i\s+am|im)\s+(?:\w+\s+){0,4}?lgbt\w*|^(?:\w+\s+){0,2}?lgbt\w*(?:\s+(?:community|status|identity|self\s+identification|membership|member))*$/, category: 'eeo.lgbtq', strength: 'strong' },
  { id: 'label.orientation', re: /sexual\s+orientation/, category: 'eeo.sexualOrientation', strength: 'strong' },
  { id: 'label.transgender', re: /\btransgender\b/, category: 'eeo.transgender', strength: 'strong' },
  { id: 'label.highest-level', re: /highest\s+(?:level\s+of\s+)?(?:education|degree)/, category: 'education.highestLevel', strength: 'strong' },
  { id: 'label.degree', re: /^degree(?:\s+type)?$|degree\s+(?:obtained|earned|level)|level\s+of\s+education/, category: 'education.degree', strength: 'normal' },
  { id: 'label.field', re: /\bdiscipline\b|\bmajor\b|field\s+of\s+study|area\s+of\s+study|concentration|speciali[sz]ation/, category: 'education.field', strength: 'normal' },
  { id: 'label.minor', re: /^minor\b/, category: 'education.minor', strength: 'normal' },
  { id: 'label.gpa', re: /\bc?gpa\b|grade\s+point/, category: 'education.gpa', strength: 'strong' },
  { id: 'label.school', re: /\bschool\b|\buniversity\b|\bcollege\b|\binstitution\b/, category: 'education.school', strength: 'normal' },
  { id: 'label.start-date', re: /start\s+date|^from$|date\s+started/, category: (c) => c.section === 'experience' ? 'experience.startDate' : c.section === 'education' ? 'education.startDate' : 'availability.startDate', strength: 'normal' },
  { id: 'label.end-date', re: /end\s+date|^to$|graduation\s+date|date\s+(?:ended|graduated)|expected\s+graduation/, category: (c) => c.section === 'experience' ? 'experience.endDate' : 'education.endDate', strength: 'normal' },
  { id: 'label.current-job', re: /currently\s+(?:work|working)\s+here|i\s+currently\s+work|current\s+(?:role|position|job)$/, category: 'experience.current', strength: 'strong' },
  { id: 'label.current-study', re: /\bstill\s+(?:a\s+)?(?:student|studying|enrolled|attending)\b|\bcurrently\s+(?:a\s+student|studying|enrolled|attending)\b|\bi\s+(?:currently\s+)?(?:study|attend)\s+here\b/, category: 'education.current', strength: 'strong' },
  { id: 'label.company', re: /\bcompany\b|\bemployer\b|\borgani[sz]ation\b/, category: (c) => /current/.test(c.label) ? 'experience.currentCompany' : 'experience.company', strength: 'normal' },
  { id: 'label.title', re: /(?:job\s+)?title|\bposition\b|\brole\b/, category: (c) => /current/.test(c.label) ? 'experience.currentTitle' : 'experience.title', strength: 'normal' },
  { id: 'label.years', re: /years\s+of\s+(?:professional\s+|relevant\s+)?experience|how\s+many\s+years/, category: 'experience.totalYears', strength: 'normal' },
  { id: 'label.salary', re: /\bsalary\b|compensation|pay\s+(?:expectation|requirement)|desired\s+pay|expected\s+(?:base\s+)?(?:salary|compensation)/, category: (c) => /current|previous/.test(c.label) ? 'unknown' : 'salary.expected', strength: 'normal' },
  { id: 'label.availability', re: /when\s+can\s+you\s+start|earliest\s+start|available\s+to\s+start|\bavailability\b/, category: 'availability.startDate', strength: 'normal' },
  { id: 'label.notice', re: /notice\s+period/, category: 'availability.noticePeriod', strength: 'strong' },
  { id: 'label.relocation', re: /\brelocat/, category: 'preferences.relocation', strength: 'strong' },
  { id: 'label.arrangement', re: /\bremote\b|\bhybrid\b|\bon\s?site\b|in\s+office|work\s+arrangement/, category: 'preferences.workArrangement', strength: 'weak' },
  { id: 'label.travel', re: /\btravel\b/, category: 'preferences.travel', strength: 'weak' },
  { id: 'label.referral-source', re: /how\s+did\s+you\s+(?:hear|find|learn)|where\s+did\s+you\s+(?:hear|find|see)|source\s+of\s+(?:your\s+)?application|referral\s+source/, category: 'referral.source', strength: 'strong' },
  { id: 'label.referrer', re: /referr(?:ed|er)s?\s+(?:by|name)|who\s+referred\s+you/, category: 'referral.referrerName', strength: 'normal' },
  // 2026-12-16 (§63, the owner's "Are you currently or have you ever been an employee, temporary worker, or contingent
  // worker at Akamai Technologies?"): ever (or now) an employee, a contractor or a contingent worker there too.
  { id: 'label.previously-employed', re: /(?:previously|ever)\s+(?:been\s+)?(?:worked|employed)\s+(?:for|at|by)|former\s+employee|\b(?:ever|previously)\s+been\s+(?:an?\s+)?(?:employee|contractor|consultant|intern|(?:temporary|contingent|contract|seasonal)\s+(?:worker|employee))\b/, category: 'screening.previouslyEmployed', strength: 'normal' },
  { id: 'label.language', re: /^languages?\b|languages?\s+(?:spoken|you\s+speak)/, category: 'languages.language', strength: 'normal' },
  { id: 'label.proficiency', re: /proficiency|fluency/, category: 'languages.proficiency', strength: 'normal' },
  { id: 'label.skills', re: /\bskills\b|technologies|tools\s+you\s+(?:use|know)/, category: 'skills.list', strength: 'weak' },
  { id: 'label.resume', re: /\bresume\b|\bcv\b|curriculum\s+vitae/, category: (c) => c.kind === 'file' ? 'file.resume' : 'unknown', strength: 'strong' },
  { id: 'label.cover-letter', re: /cover\s+letter/, category: (c) => c.kind === 'file' ? 'file.coverLetter' : 'freeText.coverLetter', strength: 'strong' },
  { id: 'label.why-company', re: /why\s+(?:do\s+you\s+want\s+to\s+work|are\s+you\s+interested\s+in\s+(?:us|working)|this\s+company|join)/, category: 'freeText.whyCompany', strength: 'normal' },
  { id: 'label.why-role', re: /why\s+(?:this|the)\s+(?:role|position)|what\s+interests\s+you\s+about\s+(?:this|the)\s+role/, category: 'freeText.whyRole', strength: 'normal' },
  { id: 'label.additional', re: /additional\s+information|anything\s+else/, category: 'freeText.additionalInfo', strength: 'normal' },
  // consent kinds: checkbox or radio (signature: text) labels
  { id: 'label.consent-ai', re: /(?:did\s+not|didn't|have\s+not|haven't)\s+use[d]?\s+(?:ai|artificial\s+intelligence)|not\s+(?:been\s+)?(?:written|generated)\s+(?:by|with|using)\s+ai|without\s+(?:the\s+use\s+of\s+)?ai/, category: 'consent.aiAttestation', strength: 'strong' },
  { id: 'label.consent-privacy', re: /privacy\s+(?:policy|notice|statement)|candidate\s+privacy|data\s+protection|\bgdpr\b/, category: 'consent.privacy', strength: 'strong' },
  { id: 'label.consent-terms', re: /terms\s+(?:of\s+(?:use|service)|and\s+conditions)/, category: 'consent.terms', strength: 'strong' },
  { id: 'label.consent-certify', re: /i\s+(?:hereby\s+)?certify|true\s+and\s+(?:complete|accurate)|to\s+the\s+best\s+of\s+my\s+knowledge|\battest\b/, category: 'consent.certify', strength: 'strong' },
  { id: 'label.consent-retention', re: /future\s+(?:job\s+)?opportunit|retain\s+my\s+(?:data|information)|talent\s+(?:pool|community)|keep\s+my\s+(?:application|information)\s+on\s+file/, category: 'consent.dataRetention', strength: 'strong' },
  { id: 'label.consent-marketing', re: /newsletter|job\s+alerts|marketing|updates\s+about/, category: 'consent.marketing', strength: 'strong' },
  { id: 'label.consent-sms', re: /text\s+messages?|\bsms\b|receive\s+texts/, category: 'consent.sms', strength: 'strong' },
  { id: 'label.consent-background', re: /background\s+check|consumer\s+report/, category: 'consent.backgroundCheck', strength: 'strong' },
  { id: 'label.consent-signature', re: /\bsignature\b|sign\s+(?:here|below)|type\s+your\s+(?:full\s+)?(?:legal\s+)?name\s+to\s+sign/, category: 'consent.signature', strength: 'strong' },
  { id: 'label.consent-generic', re: /\bi\s+(?:agree|consent|acknowledge|accept|understand)\b/, category: 'consent.other', strength: 'strong' },
];

/** §8.3: a textarea with no label that no rule (autocomplete, name/id or label) classifies. classifyByRules applies it
 *  last. */
export const UNLABELLED_TEXTAREA_RULE: { readonly id: string; readonly category: FieldCategory;
  readonly strength: RuleStrength } = { id: 'label.unlabelled-textarea', category: 'freeText.other', strength: 'weak' };

/**
 * The fallbacks classifyByRules applies after everything else (the resolver review): a labelled textarea no rule
 * classifies is free text, whose saved answers stay with one company, never the open unknown class; a lone checkbox
 * no rule classifies is unrecognised consent, which only the person ticks (§8.7), never one a saved answer ticks.
 */
export const UNRECOGNISED_FIELD_RULES: Readonly<Partial<Record<FieldKind, { readonly id: string;
  readonly category: FieldCategory; readonly strength: RuleStrength }>>> = {
  textarea: { id: 'label.unrecognised-textarea', category: 'freeText.other', strength: 'weak' },
  checkbox: { id: 'label.unrecognised-checkbox', category: 'consent.other', strength: 'weak' },
};

/**
 * The consent kinds from the strictest down (§8.7): an AI attestation, unrecognised consent, a certification, a
 * signature; every other kind ranks after these, equally. When a label matches several kinds the strictest wins, and
 * among equals the earlier rule.
 */
export const CONSENT_STRICTNESS: readonly FieldCategory[] = ['consent.aiAttestation', 'consent.other',
  'consent.certify', 'consent.signature'];

/**
 * 2026-12-13 (the owner's basic information): WhatsApp messages and other or future jobs are consents of their own,
 * decided by the person's choice first (policy.ts consentValue), and texts asked in fewer words are text messages: read
 * after §8.3's rules (matchLabelRules), and beside its consent rules wherever consent wording is read (consentEntries).
 * Their words are theirs alone: a wider kind that reads the same words (marketing's "updates about", "contact me about
 * future job opportunities") does not read them too.
 */
const BASIC_CONSENT_RULES: ReadonlyArray<LabelRule> = [
  { id: 'label.consent-whatsapp', re: WHATSAPP_MESSAGES, category: 'consent.whatsapp', strength: 'strong' },
  { id: 'label.consent-other-jobs', re: OTHER_JOBS, category: 'consent.otherJobs', strength: 'strong' },
  { id: 'label.consent-sms-texts', re: SMS_TEXTS, category: 'consent.sms', strength: 'strong' },
];

/** The rules whose category is a consent kind, in order (2026-12-13: the basic information's last). */
const CONSENT_RULES = [...LABEL_RULES, ...BASIC_CONSENT_RULES].filter((rule) => typeof rule.category === 'string'
  && policyClassOf(rule.category) === 'consent');

/** What a label rule says a field is. */
export interface LabelRuleHit {
  /** The rule's id ('label.first-name'): the review panel shows it. */
  rule: string;
  category: FieldCategory;
  strength: RuleStrength;
  confidence: number;
  /**
   * For a consent category, every consent kind the text matched, strictest first; `category` is the first. The
   * consent policy can require each of them to be pre-approved, so a box that also certifies is never ticked on a
   * privacy pre-approval alone.
   */
  consentKinds?: FieldCategory[];
  /** Set when nothing may answer the field: see NEEDS_USER_CAUSES. `category` then says only what it asks about. */
  needsUser?: NeedsUserCause;
}

function hitOf(rule: { id: string; strength: RuleStrength }, category: FieldCategory): LabelRuleHit {
  return { rule: rule.id, category, strength: rule.strength, confidence: LABEL_RULE_CONFIDENCE[rule.strength] };
}

const consentRank = (category: FieldCategory) => {
  const rank = CONSENT_STRICTNESS.indexOf(category);
  return rank < 0 ? CONSENT_STRICTNESS.length : rank;
};

const ruleById = (id: string) => LABEL_RULES.find((rule) => rule.id === id)!;

// ---- The review's refinements (2026-10-30) ----

/** A leading ask ("What is your", "Please enter your", "Your") set aside before a label is read as a noun phrase. */
const ASK = /^(?:(?:please|kindly)\s+)?(?:(?:what\s+(?:is|are|was|were)|whats|who\s+(?:is|was)|whos|enter|provide|list|share|give|state|indicate|type|add|include|tell\s+us)\s+)?(?:(?:your|the)\s+)?/;

/** Words that may qualify an employer, a job title or a phone in the field's own label. */
const WHEN = String.raw`(?:current|currently|most\s+recent|recent|previous|prior|past|last|present|former|your|the)`;

/** A phone number's own label ("Phone", "Mobile number", "Best phone number to reach you"); not "Phone extension",
 *  not a question that mentions a phone ("availability for a phone interview", "mobile development experience"). */
const PHONE_NOUN = /^(?:(?:primary|main|daytime|day|evening|home|work|business|contact|mobile|cell|cellular|personal|best|preferred|current|your)\s+)*(?:phone|mobile|cell|cellphone|telephone)(?:\s+(?:phone|number|no|num))*(?:\s+(?:to\s+(?:reach|contact)\s+you|where\s+(?:we\s+can\s+reach\s+you|you\s+can\s+be\s+reached)|(?:with|including|incl|include)\s+(?:the\s+)?(?:country|area)\s+code))?$/;
/** A phone number whose label also names its country code: the number, not the code. */
const PHONE_WITH_CODE = /\b(?:phone|mobile|telephone)\s+(?:number\s+)?(?:with|including|incl|include)\s+(?:the\s+)?country\s+code\b/;
/** Address line 2's own label ("Apt / Suite", "Unit"); not "business unit", not "Office Suite". */
// jr7 RULES-7 R3 (DFPC-7 P2, Paycom's "Apt / Suite / Other", snapshot7 paycomonline1): "other" after the line's own
// nouns too, never alone.
// 2026-12-11: its number alone too ("Address2", "Street Address 2").
const ADDRESS2_NOUN = /address\s+line\s*2|^(?:street\s+)?address\s*2\b|^(?:apt|apartment|suite|ste|unit|floor|fl|building|bldg|room)(?:\s+(?:apt|apartment|suite|ste|unit|floor|fl|building|bldg|room|number|no|or|and|etc|other))*$/;
/** A portfolio link's own label; not "What size portfolio have you managed?" */
const PORTFOLIO_NOUN = /^(?:(?:online|personal|design|work|professional|your)\s+)*portfolio(?:\s+(?:url|link|website|site|web\s+site|address|or\s+website))*$|\b(?:link|url)\s+to\s+(?:your\s+|a\s+|an\s+)?(?:online\s+)?portfolio\b|\bportfolio\s+(?:url|link|website|site)\b/;
/** A field of study: the design's longer wordings anywhere, but "major" and "discipline" only as the label's own noun
 *  ("Major", "Intended major"); not "What are your major accomplishments?" */
const FIELD_NOUN = /field\s+of\s+study|area\s+of\s+study|concentration|speciali[sz]ation|^(?:(?:your|primary|intended|declared|first|second|double|academic|main)\s+)*(?:majors?|discipline)(?:\s+(?:and\s+|or\s+)?(?:majors?|minors?|discipline|subject|field|area))*$/;
const COMPANY_WORD = String.raw`(?:company|employer|organi[sz]ation)`;
/** An employer's own label ("Current company", "Employer name", "Who is your current employer?"); not a question that
 *  mentions a company ("Have you previously worked for this company?", "How did you hear about our company?").
 *  2026-12-16 (§65, GitHub's iCIMS "Who is your current or most recent employer?"): its time words joined by "or" or
 *  "and" too. */
const COMPANY_NOUN = new RegExp(String.raw`^(?:${WHEN}\s+(?:(?:or|and)\s+)?)*${COMPANY_WORD}(?:\s+(?:or\s+|and\s+)?${COMPANY_WORD})*(?:\s+name)?$|^name\s+of\s+(?:${WHEN}\s+)*${COMPANY_WORD}$`);
const TITLE_WORD = String.raw`(?:title|position|role)`;
/** A job title's own label ("Job title", "Current position", "Title/Position"); not "Position applied for", not a
 *  question about a role, and not "title" inside a word ("entitled"). */
// 2026-12-16 (§65): its time words joined by "or" or "and" too ("Current or most recent job title").
const TITLE_NOUN = new RegExp(String.raw`^(?:(?:${WHEN}|job|position|role|professional|work)\s+(?:(?:or|and)\s+)?)*${TITLE_WORD}(?:\s+(?:or\s+|and\s+)?${TITLE_WORD})*(?:\s+(?:name|held))?$|^title\s+of\s+(?:${WHEN}\s+)*(?:position|role|job)$`);
/** Total experience. Years with a skill or in a role ("years of experience with Python") are another question. */
// jr7 RULES-7 (ADP7-9, ADP's "How many years of related experience do you have?", snapshot7 adp1): related too.
const TOTAL_YEARS = /^(?:total\s+)?(?:number\s+of\s+)?years\s+of\s+(?:total\s+|professional\s+|relevant\s+|related\s+|work\s+|working\s+|industry\s+)?experience$|how\s+many\s+(?:total\s+)?years\s+of\s+(?:total\s+|professional\s+|relevant\s+|related\s+|work\s+|working\s+|industry\s+)?experience\s+do\s+you\s+have$/;
/** Availability to start. Availability for an interview, a shift or a weekend is another question. */
const START_AVAILABILITY = /when\s+can\s+you\s+start|earliest\s+start|available\s+to\s+start|availability\s+(?:to|for)\s+(?:start|starting|begin|employment)\b|\bstart(?:ing)?\s+availability\b|^availability(?:\s+date)?$/;
/** jr7 RULES-7 R2 (RBP7-15, BambooHR's "Date Available", snapshot7 bamboohr1 and bamboohr2): the date the person is
 *  available to start, laid out by its placeholder. */
const DATE_AVAILABLE = /^(?:the\s+)?date\s+(?:you\s+are\s+)?available(?:\s+to\s+(?:start|begin))?$/;
/** Pay as a topic rather than the person's pay: "compensation planning", "experience with payroll". */
const PAY_TOPIC = /\b(?:compensation|salary|salaries|pay|payroll)\s+(?:planning|plans?|strateg(?:y|ies)|benchmark\w*|analysis|analyst|analytics|structures?|philosophy|programs?|committee|management|administration|surveys?|data|consulting|practices|polic(?:y|ies)|reviews?|cycles?|design|tools?|software|systems?|teams?|functions?|benefits|equity|transparency|laws?|regulations?)\b|\b(?:compensation|salary|pay)\s+and\s+benefits\b|\b(?:experience|familiar|familiarity|knowledge|expertise)\s+(?:with|in|of)\s+(?:\w+\s+){0,2}(?:compensation|salary|salaries|payroll)\b/;
/** Current, previous or historical pay, the time word qualifying the pay itself. */
const PAST_PAY = /\b(?:current|currently|previous|prior|last|present|most\s+recent|existing|former)\s+(?:\w+\s+){0,2}?(?:salary|salaries|compensation|pay|wages?|remuneration|ctc|earnings|income|base)\b|\b(?:salary|pay|compensation)\s+history\b|\bhow\s+much\s+(?:do|did)\s+you\s+(?:currently\s+)?(?:make|earn)\b/;
/** 2026-12-09 (D13: "Current-salary questions stay unanswered unless they actually ask for the expectation"): current
 *  pay as the premise of a question ("Given your current salary, …"), not what it asks. 2026-12-10 (audit, R2-02): not
 *  "above", "over" or "beyond" current pay, which ask for a difference ("How much above your current salary do you
 *  expect?"): the extension never holds current pay, so no expected figure answers those. */
const CURRENT_PAY_PREMISE = /\b(?:given|based\s+on|considering|in\s+light\s+of|taking\s+into\s+account|compared\s+(?:to|with)|relative\s+to)\s+(?:(?:your|the|my)\s+)?(?:current|currently|previous|prior|last|present|most\s+recent|existing|former)\s+(?:\w+\s+){0,2}?(?:salary|salaries|compensation|pay|wages?|remuneration|ctc|earnings|income|base)\b/g;
/** D13: what an expectation is asked with ("salary expectations", "expected", "desired", "looking for"). */
const PAY_EXPECTED = /\b(?:expect\w*|desired?|target|requested|requirements?|looking\s+for|seeking)\b/;
/** 2026-12-10 (audit, R2-02): an increase over current pay asked for, in an amount or a share ("What percentage
 *  increase do you expect compared to your current salary?", "the hike you expect"): no expected salary answers it. */
const PAY_INCREASE = /\b(?:increase|increment|hike|raise|rise|bump|jump|percent|percentage|per\s+cent|difference|premium)\b|\bhow\s+much\s+(?:more|higher|above|over)\b/;
/** 2026-12-10 (the audit's review, A9): a rise that is no pay's ("the rise in cost of living"), set aside before
 *  PAY_INCREASE is read. */
const NOT_PAYS_RISE = /\b(?:rise|rising|increases?|increasing|growth|jump|hike)\s+(?:in\s+|of\s+)?(?:the\s+)?(?:cost\s+of\s+living|living\s+costs?|inflation|prices?|rents?|demand|interest\s+rates?)\b/g;
/** 2026-12-10 (the audit's review, A5, A9): a change in pay or a bonus asked for, whether or not current pay is named
 *  ("What is your expected salary hike?", "Expected salary increase (%)", "What is your expected bonus as a percentage
 *  of salary?"): no expected salary answers it. The increase is of pay, never a word in passing ("the rise in cost of
 *  living"). */
const PAY_CHANGE = /\b(?:hike|increment|raise|appraisal)\b|\b(?:salary|pay|compensation|ctc|wages?|income|package)\s+(?:increase|rise|bump|jump|growth|difference|change)\b|\b(?:increase|rise|bump|jump|growth|difference|change|premium)\s+(?:in|on|of|over|from|above)\s+(?:(?:your|the|my)\s+)?(?:current\s+|present\s+|existing\s+|previous\s+|last\s+|base\s+)?(?:salary|pay|compensation|ctc|wages?|income|package)\b|\b(?:percent(?:age)?|per\s+cent)\s+(?:\w+\s+){0,2}?(?:increase|more|higher|above|over|raise|hike)\b|\bhow\s+much\s+(?:more|higher|above|over)\b|\b(?:expected|desired|target|anticipated)\s+(?:\w+\s+)?bonus\b|\bbonus\s+(?:\w+\s+){0,3}?(?:percent(?:age)?|expect\w*|target)\b/;

/** Whether normalized text asks for current, previous or historical pay (PAST_PAY), the person's to give. D13: never a
 *  question that asks for the expectation with current pay only as its premise ("Given your current salary, what are
 *  your salary expectations?"): that is the expected pay. One that asks both ("current and expected salary") stays
 *  theirs. */
function asksPastPay(text: string): boolean {
  if (!PAST_PAY.test(text)) return false;
  const rest = text.replace(CURRENT_PAY_PREMISE, ' ');
  // 2026-12-10 (audit, R2-02): an increase over current pay asked for stays the person's (PAY_INCREASE; the audit's
  // review, A9: never a rise that is no pay's, "the rise in cost of living").
  return rest === text || PAST_PAY.test(rest) || !PAY_EXPECTED.test(rest)
    || PAY_INCREASE.test(rest.replace(NOT_PAYS_RISE, ' '));
}
/** Expected-pay wordings §8.3's rule misses. An hourly or day rate is not among them: the value is a yearly figure. */
// 2026-12-16 (§65, "Please state your OTE expectations"): on-target earnings (OTE) too.
const PAY_EXPECTATION = /\bpay\s+range\b|\bbase\s+pay\b|\b(?:desired|expected|target|requested)\s+(?:(?:annual|yearly|base|total)\s+)*(?:pay|compensation|salary)\b|\btotal\s+compensation\b|\bote\b|\bon\s+target\s+earnings\b/;
/** jr7 RULES-7 (ADP7-8, ADP's "What is the minimum hourly rate you would consider for this position?", snapshot7 adp1):
 *  the lowest, desired or expected hourly or daily rate asked for: the expected pay in its own period (values.ts never
 *  converts it). */
const PAY_RATE_EXPECTATION = /\b(?:minimum|lowest|desired|expected|target|requested)\s+(?:hourly|daily)\s+(?:pay\s+)?rate\b/;
/** Language names, for a proficiency question about a language rather than a tool ("Excel proficiency"). */
/** 2026-12-16 (§65): a language's own name, as LANGUAGE_PROFICIENCY reads it (values.ts languageAsked). */
export const LANGUAGE_NAME = /\b(?:english|spanish|french|german|italian|portuguese|dutch|polish|russian|ukrainian|turkish|arabic|hebrew|persian|farsi|hindi|urdu|bengali|punjabi|tamil|telugu|marathi|gujarati|mandarin|cantonese|chinese|japanese|korean|vietnamese|thai|indonesian|malay|tagalog|filipino|swahili|greek|swedish|norwegian|danish|finnish|czech|slovak|hungarian|romanian|bulgarian|serbian|croatian|catalan|irish|welsh|afrikaans|amharic|nepali|sign\s+language)\b/;
const LANGUAGE_PROFICIENCY = new RegExp(String.raw`\blanguages?\b|${LANGUAGE_NAME.source}|^(?:proficiency|fluency)(?:\s+level)?$|^level\s+of\s+(?:proficiency|fluency)$`);
/** More wordings of work authorization: "entitled to work", "(legally) eligible to be employed". */
// jr7 RULES-7 (WD7-09, Workday's aristocrat "Do you currently have the right/entitlement to work in the country where the
// job is located?", snapshot7 workday1; UKGR-16, UKG Ready's required box "Eligible For Work in the USA", snapshot7
// secure7.saashr): a right or an entitlement to work, and eligible for work in a place. In the refinement, never in
// §8.3's own pattern (the design-verbatim test).
// 2026-12-16 (§65): "eligible to be legally employed" too.
const WORK_AUTH_WIDE = /\bentitled\s+to\s+work\b|\b(?:eligible|authori[sz]ed|permitted|entitled)\s+to\s+be\s+(?:legally\s+|lawfully\s+)?(?:employed|hired)\b|\beligible\s+for\s+employment\b|\bright\s+(?:(?:or|and)\s+)?entitlement\s+to\s+work\b|\bentitlement\s+to\s+work\b|\beligible\s+for\s+work\s+in\b/;
/** A question about which work authorization status the applicant holds (Workable's "Work Authorization Status",
 *  "Which best describes your work authorization status?"): which status, never yes or no. 2026-12-16: an eligibility
 *  status too ("What is your work eligibility status?"). */
const WORK_AUTH_STATUS = /\bauthori[sz]ation\s+status\b|\bwork\s+(?:authori[sz]ation\s+|eligibility\s+)?status\b|\bemployment\s+eligibility\s+status\b/;
/** jr6 RULES (JV-7, Jobvite's NinjaOne "What is your US Work Authorization type?", fixtures/jobvite/ninjaone-step3): the
 *  type of an authorization or a visa, and a country's or an immigration employment status, asked as which one; never
 *  beside a sponsorship ("sponsorship for any visa type"), nor a person's employment ("current employment status"). */
const WORK_AUTH_TYPE = /\bauthori[sz]ation\s+type\b|\btype\s+of\s+(?:work\s+|employment\s+)?authori[sz]ation\b|\bvisa\s+type\b|\btype\s+of\s+visa\b|\b(?:us|u\s+s|united\s+states|immigration|citizenship|legal)\s+(?:\w+\s+)?employment\s+status\b/;
/** An experience block's own summary of the role, labelled with that one word (the Phase 7a review: Workable's
 *  Experience "Summary"). s2 core-wd: or the role's, the job's or the position's ("Role Description", Workday's
 *  formField-roleDescription in fixtures/workday/s2-exelixis-my-experience; the wd study §4). Any longer wording is left
 *  to the LLM's classification, as before. */
// jr7 RULES-7 (ICIMS7-08, arc-onesolutions' required "Duties" in every employment block, snapshot7 iCIMS1; DF7-11,
// Dayforce's "Duties and Responsibilities", snapshot7 dayforce1; jr7-O4, Oracle's tile editor "Responsibilities",
// snapshot7 oraclecloud1): the role's duties or responsibilities.
// 2026-12-15 (review; the owner: "They will be fetched from resume."): and a description or a summary of them
// ("Description of duties", "Description of your job duties"), and the two joined by a slash, which normalizes to a
// space ("Job Duties/Responsibilities"), so the run's resume gives them and no other job's answer does. Read only in a
// job's entry (matchLabelRules, entryFieldHit), never elsewhere.
// 2026-12-16 (§65, ClearCompany's "Description, Duties, and Responsibilities"): the description with its duties.
const EXPERIENCE_DESCRIPTION = /^(?:(?:role|job|position)\s+)?(?:summary|description)$|^(?:(?:role|job|position)\s+)?(?:description|summary)(?:\s+(?:(?:and|or)\s+)?(?:duties|responsibilities|achievements|accomplishments))+$|^(?:(?:description|summary)\s+of\s+(?:(?:your|the)\s+)?)?(?:(?:job|role|position|main|key|primary)\s+)?(?:duties|responsibilities)(?:\s+(?:(?:and|or)\s+)?(?:duties|responsibilities))?$/;
const EXPERIENCE_DESCRIPTION_RULE = { id: 'label.experience-description', strength: 'normal' } as const;
const WORK_AUTH_STATUS_RULE = { id: 'label.work-auth-status', strength: 'strong' } as const;
/** 2026-12-14 (the owner: "If you are currently on a VISA sponsorship, what type of VISA? (H-1B, J1, F1, OPT, etc.)", a
 *  required JazzHR box left empty): which visa, asked as which one ("what type of visa", "which visa"), even beside a
 *  sponsorship, which only qualifies it there: the visa's type, never sponsorship's yes or no. */
const VISA_KIND_ASKED = /\b(?:what|which)\s+(?:(?:type|kind|category|class|sort)\s+of\s+)?(?:(?:work|immigration|employment|current|nonimmigrant|non\s+immigrant)\s+)?visas?\b/;
const VISA_TYPE_RULE = { id: 'label.visa-type', strength: 'normal' } as const;

/** A legal reading of "eligible", "permitted" or "entitled to work": a place, "legally", "lawfully" or any employer.
 *  Without one it is a question about the job ("eligible to work overtime"). */
const WORK_AUTH_LEGAL = /authori[sz]ed\s+to\s+work|right\s+to\s+work|entitlement\s+to\s+work|eligible\s+for\s+work\s+(?:in|within)\s+(?!(?:a|an|our|shifts?|teams?|person|office|offices|hybrid|remote|remotely|this\s+(?:role|position|job|team|office)|the\s+(?:office|field|evenings?|mornings?|afternoons?|weekends?|days?|nights?|shifts?|role|position|job|team|warehouse|store|lab|clinic))\b)\w+|work\s+authori[sz]ation|\b(?:legally|lawfully)\b|(?:eligible|permitted|entitled)\s+to\s+work\s+(?:\w+\s+){0,4}?(?:in|within)\s+(?!(?:a|an|our|shifts?|teams?|person|office|offices|hybrid|remote|remotely|this\s+(?:role|position|job|team|office)|the\s+(?:office|field|evenings?|mornings?|afternoons?|weekends?|days?|nights?|shifts?|role|position|job|team|warehouse|store|lab|clinic))\b)\w+|(?:eligible|permitted|entitled)\s+to\s+work\s+for\s+(?:any|an|all)\s+employers?/;
/** Sponsorship in the immigration sense: a visa or work authorization named, or sponsorship required or needed.
 *  Without one it is sponsorship in the business sense ("sponsorship sales"). */
const VISA_SPONSORSHIP = /\bvisas?\b|\bimmigra\w*|\bh\s?1\s?b\b|\bgreen\s+card\b|\bpermanent\s+residen\w*|\bcitizen\w*|\bwork\s+(?:authori[sz]\w*|permits?|status|eligibility)\b|\bemployment\s+(?:authori[sz]\w*|visas?|status|eligibility|based)\b|\bto\s+work\b|\bfor\s+employment\b|\b(?:require|requires|required|requiring|need|needs|needed|needing)\b(?:\s+\w+){0,3}?\s+sponsor\w*|\bsponsor\w*\s+(?:\w+\s+){0,2}?(?:required|needed|status)\b|^(?:visa\s+)?sponsorship\b|\bsponsorship\s+(?:now|in\s+the\s+future|to\s+work)\b/;
/** The core pass of 2026-11-06: a need for sponsored authorization, sponsorship asked about the work authorization
 *  itself (ClassPass on Greenhouse, the owner's snapshot "[job-boards.greenhouse.io] ... Sr Software Engineer - Backend
 *  at ClassPass": "Do you now, or will you in the future, require employer-sponsored work authorization to legally work
 *  in the country where this role is located?"). §8.3's authorization rule, read first, took it for authorization. */
// jr6 RULES (WD-13, fixtures jr6-travelers-application-questions: "Will you now or in the future require support from an
// employer to obtain/extend a work visa/permit in order to be employed (for example, H-1B, …)?"): a need for an
// employer's support or assistance to obtain, extend or maintain a visa, a work permit or a work authorization is
// sponsorship too; VISA_SPONSORSHIP still refines it, and label.work-auth's `unless` keeps the authorization rule off it.
const SPONSORED_NEED = /\b(?:require|requires|required|requiring|need|needs|needed|needing)\b(?:\s+\w+){0,3}?\s+sponsored\s+(?:work|employment|visas?|immigration)\b|\b(?:require|requires|required|requiring|need|needs|needed|needing)\b(?:\s+\w+){0,3}?\s+(?:support|assistance)\s+from\s+(?:an|the|your)\s+(?:\w+\s+){0,2}?employer\s+to\s+(?:obtain|extend|maintain)\b(?:\s+\w+){0,6}?\s+(?:visas?|work\s+permits?|work\s+authori[sz]ation)\b/;
// s2 core-gh (decision 13, the gh study's 3b: fixtures/greenhouse/s2-onestream-related-open question_8152423009, "Will
// you now or in the future require OneStream to sponsor your employment visa status/work authorization in the
// country/province you are applying for?"): a need for the employer to sponsor, a few words on, is sponsorship, whatever
// "work authorization" the sentence names after it. §8.3's authorization rule, read first, took it for authorization
// and answered a person who needs no sponsorship "Yes".
// jr7 RULES-7 (WD7-01, Workday's aristocrat "Will you now, or in the future, require any immigration filing or visa
// sponsorship by Aristocrat to maintain work authorization (…)?", snapshot7 workday1): five words between the need and
// the sponsorship, the narrowest width that reads it (the verifier's trial of {0,4} to {0,8}).
const NEED_TO_SPONSOR = /\b(?:require|requires|required|requiring|need|needs|needed|needing)\b(?:\s+\w+){0,5}?\s+sponsor\w*/;
// 2026-12-14 (the owner's screenshot: "Do you require immigration support either now OR in the future?", left empty):
// a need for immigration or visa support, assistance or help, and immigration or visa support asked as required or
// needed, is sponsorship ("Will you need us to provide immigration support?", "Do you require assistance with your
// visa?", "Immigration support required?"); VISA_SPONSORSHIP still refines it. Never support the person gives
// ("Have you provided immigration support to clients?"): a need comes first.
const NEED_IMMIGRATION_SUPPORT = /\b(?:require|requires|required|requiring|need|needs|needed|needing)\b(?:\s+\w+){0,3}?\s+(?:(?:immigration|visa)\s+(?:support|assistance|help|sponsorship)|(?:support|assistance|help)\s+(?:with|for|in|on)\s+(?:(?:your|an?|the|any)\s+)?(?:immigration|visas?)\b)|^(?:immigration|visa)\s+(?:support|assistance)\b(?:\s+\w+){0,2}?\s+(?:required|needed)\b/;
// 2026-12-15 (the owner's screenshot, Alarm.com on Greenhouse: "Are you currently on a nonimmigrant visa (ex. F-1)? If
// you are, will you now or in the future require Alarm.com to provide a written submission to your school or a
// government agency for you to maintain your employment eligibility (ex. CPT/OPT/STEM OPT)?", handed to the person as a
// sensitive topic): a need for the employer to provide, file or submit something so the person keeps or gets the right
// to work, or immigration paperwork, is sponsorship too (the employer's immigration filings, as NEED_TO_SPONSOR's);
// VISA_SPONSORSHIP still refines it, and label.work-auth's `unless` keeps the authorization rule off it.
const EMPLOYER_FILING_NEED = /\b(?:require|requires|required|requiring|need|needs|needed|needing)\b(?:\s+\w+){0,4}?\s+to\s+(?:provide|file|submit|complete|prepare|sign)\b(?:\s+\w+){0,16}?\s+(?:(?:maintain|obtain|extend|keep|secure|continue)\s+(?:\w+\s+)?(?:employment|work)\s+(?:eligibility|authori[sz]ation|status|permits?|visas?)|(?:immigration|visa)\s+(?:petitions?|paperwork|filings?|documents?|documentation|forms?|applications?))\b/;
// s2 core-gh end

// Self-identification wordings: a topic word without one ("experience supporting individuals with disabilities") is a
// question about the job, which the person answers; it never takes their self-identification answer.
const HISPANIC_WORD = String.raw`(?:hispanic|latin[oax]|latine|spanish)`;
// 2026-12-17 (the owner's screenshot: "Do you identify as being of Hispanic or Latino Origin?", read as a sensitive
// topic and left blank): identifying as being of it, or considering oneself of it.
const HISPANIC_SELF = new RegExp(String.raw`^(?:(?:are|r)\s+you\s+|ethnicity\s+|i\s+am\s+|you\s+are\s+)?(?:of\s+)?(?:not\s+)?${HISPANIC_WORD}(?:\s+(?:or\s+|and\s+)?${HISPANIC_WORD})*(?:\s+(?:origin|descent|heritage|ethnicity|status|background|self\s+identification))*$|\b(?:are\s+you|i\s+am|you\s+are)\s+(?:not\s+)?(?:of\s+)?(?:hispanic|latin)|\bidentify\s+(?:yourself\s+)?as\s+(?:being\s+)?(?:of\s+)?(?:a\s+)?(?:hispanic|latin)|\bconsider\s+yourself\s+(?:to\s+be\s+)?(?:of\s+)?(?:a\s+)?(?:hispanic|latin)`);
// jr6 RULES (WD-08, Workday's Voluntary Disclosures: fixtures jr6-gnw-, jr6-resolvetech-, jr6-travelers-,
// jr6-cisive- and jr6-verawholehealth-voluntary-disclosures, danafarber-voluntary-disclosures): "If you identify with
// one or more ethnic groups please choose from the list below" names ethnic groups, not "ethnicity".
// 2026-12-11 (the owner: Workday's \"Please select the race which most accurately describes how you identify yourself.\"
// went unread): a race within eight words of identify, or of describes you, as RACE_SELF reads it.
const RACE_WIDE = /\b(?:your|my)\s+(?:race|races|racial|ethnicity|ethnicities|ethnic)\b|\b(?:race|races|ethnicity|ethnicities)\s+(?:do\s+you|you)\s+(?:most\s+)?identify\b|\b(?:which|what)\s+(?:race|races)\b|\bethnic\s+groups?\b|\bidentify\b(?:\s+\w+){0,8}?\s+(?:race|races|racial)\b|\b(?:race|races|racial)\b(?:\s+\w+){0,8}?\s+(?:identify|identification|describes?\s+(?:you|yourself)|applies\s+to\s+you)\b/;
// jr6 RULES (WD-08): a race or an ethnicity within eight words of identify or identification ("Please select the
// ethnicity which most accurately describes how you identify yourself."), of "describe(s) you/yourself" or "applies to
// you" ("Please select the race/ethnicity that best applies to you:"), and "race/ethnicity" itself (normalized "race
// ethnicity").
const RACE_SELF = /^(?:race|races|ethnicity|ethnicities|racial|ethnic)\b|\b(?:your|my)\s+(?:race|races|racial|ethnicity|ethnicities|ethnic)\b|\b(?:race|races|ethnicity|ethnicities)\s+(?:do\s+you|you)\s+(?:most\s+)?identify\b|\b(?:which|what)\s+(?:race|races|ethnicity|ethnicities)\b|\bidentify\b(?:\s+\w+){0,8}?\s+(?:race|races|ethnicity|ethnicities|racial|ethnic)\b|\b(?:race|races|ethnicity|ethnicities|racial|ethnic)\b(?:\s+\w+){0,8}?\s+(?:identify|identification|describes?\s+(?:you|yourself)|applies\s+to\s+you)\b|\b(?:race|ethnicity)\s+(?:and|or)\s+(?:race|ethnicity)\b|\brace\s+ethnicity\b/;
/** Gender wordings §8.3's anchored rule misses ("What best describes your gender?", "Which gender do you identify
 *  as?"). A question that sets gender identity against the sex assigned at birth is the transgender question. */
// jr6 RULES (WD-11, Workday's Dana-Farber "Please select a gender.", web's "Veterans Status", Dana-Farber's "If you
// believe you belong to any of the categories of protected veterans listed below, …": fixtures
// danafarber-voluntary-disclosures, jr6-web-voluntary-disclosures): a gender asked to be selected, chosen, indicated or
// provided (never "gender neutral"); veterans in the plural, and the categories of protected veterans one belongs to.
// jr7 RULES-7 (EFA-10, Eightfold's twilio "Voluntary Self-Identification of Gender", snapshot7 twillio): the
// self-identification of a gender or a sex, its noun after. 2026-12-11 (the owner: Workday's "Please select the gender
// which most accurately describes how you identify yourself." went unread): a gender or a sex within eight words of
// identify, or of describes you.
const GENDER_WIDE = /^(?!.*\b(?:transgender|cisgender|assigned\s+at\s+birth|sexual\s+orientation)\b)(?:.*\b(?:your|my)\s+(?:gender|sex)\b|.*\b(?:which|what)\s+gender\b|.*\bgender\s+(?:do\s+you|you)\s+(?:\w+\s+)?identify\b|^(?:gender|sex)\s+(?:identity|identification|self\s+identification)$|.*\b(?:select|choose|indicate|provide|specify)\s+(?:a|your)\s+gender\b(?!\s+neutral)|^(?:voluntary\s+)?self\s+identification\s+(?:of\s+)?(?:gender|sex)(?:\s+identity)?$|.*\b(?:gender|sex)\b(?:\s+\w+){0,8}?\s+(?:identify|describes?\s+(?:you|yourself)|applies\s+to\s+you)\b)/;
const VETERAN_WIDE = /\b(?:have|did)\s+you\s+(?:ever\s+)?serve[d]?\s+in\s+the\s+(?:us\s+|u\s+s\s+|united\s+states\s+)?(?:military|armed\s+forces|army|navy|air\s+force|marines?|marine\s+corps|coast\s+guard|national\s+guard|reserves?|space\s+force)\b|\bmilitary\s+status\b|\bveterans\b/;
const VETERAN_SELF = /^(?:(?:protected|military|us|u\s+s|armed\s+forces)\s+(?:and\s+|or\s+)?)*(?:veterans?|military)(?:\s+(?:and\s+|or\s+)?(?:veterans?|military|protected))*(?:\s+(?:status|self\s+identification|classification|information|service))*$|\b(?:are\s+you|i\s+am|you\s+are)\s+(?:not\s+)?(?:a\s+|an\s+)?(?:(?:protected|military|us|u\s+s|armed\s+forces|disabled|recently\s+separated)\s+)*veteran\b|\bidentify\s+as\s+(?:a\s+|one\s+or\s+more\s+of\s+the\s+classifications\s+of\s+)?(?:protected\s+)?veteran\b|\b(?:veterans?|military)\s+status\b|\bprotected\s+veterans?\b|\b(?:have|did)\s+you\s+(?:ever\s+)?serve[d]?\s+in\s+the\b|\b(?:your|my)\s+(?:veteran|military)\s+(?:status|service)\b|\bbelongs?\s+to\s+(?:any\s+of\s+|one\s+or\s+more\s+of\s+)?the\s+(?:categories|classifications)\s+of\s+protected\s+veterans\b/;
const DISABILITY_SELF = /^(?:voluntary\s+)?(?:self\s+identification\s+(?:of\s+)?)?disabilit(?:y|ies)(?:\s+(?:status|self\s+identification|disclosure|information|inclusion))*$|\bdisability\s+status\b|\b(?:do|did)\s+you\s+(?:currently\s+)?(?:identify|consider\s+yourself)\s+(?:as\s+|to\s+be\s+)?(?:a\s+)?disabled\b|\b(?:do|did)\s+you\s+(?:currently\s+)?(?:have|consider\s+yourself\s+to\s+have|identify\s+as\s+(?:having|a\s+person\s+with|an?\s+individual\s+with))\s+(?:a\s+|any\s+)?disabilit|\b(?:are\s+you|i\s+am)\s+(?:a\s+|an\s+)?(?:person|individual)\s+with\s+(?:a\s+)?disabilit|\bi\s+(?:have|do\s+not\s+have|dont\s+have)\s+(?:a\s+)?disabilit|\b(?:have\s+you\s+ever\s+had|history\s+of)\s+(?:a\s+)?disabilit|\bself\s+identif\w*(?:\s+\w+){0,4}\s+disabilit|\bdisabilit\w*(?:\s+\w+){0,4}\s+self\s+identif/;
const ORIENTATION_WIDE = /\blgbt\w*|\bqueer\b/;
// jr7 RULES-7 (EFA-10, Eightfold's twilio "Voluntary Self-Identification of Sexual Orientation", snapshot7 twillio).
const ORIENTATION_SELF = /^(?:voluntary\s+)?self\s+identification\s+(?:of\s+)?sexual\s+orientation$|^(?:your\s+)?sexual\s+orientation\b|\b(?:your|my)\s+sexual\s+orientation\b|\bsexual\s+orientation\s+(?:do\s+you|you)\s+(?:most\s+)?identify\b|\bidentify\b(?:\s+\w+){0,4}\s+sexual\s+orientation\b|\b(?:do\s+you\s+identify\s+as|are\s+you|i\s+am|i\s+identify\s+as|i\s+consider\s+myself|do\s+you\s+consider\s+yourself)\b(?:\s+\w+){0,4}?\s+(?:lgbt\w*|queer|gay|lesbian|bisexual)\b|^(?:lgbt\w*\+?|queer)(?:\s+(?:status|identity|community|community\s+member))?$/;
const TRANSGENDER_WIDE = /\bassigned\s+at\s+birth\b|\bcisgender\b/;
const TRANSGENDER_SELF = /^transgender(?:\s+(?:status|identity|experience|history))?$|\b(?:do\s+you\s+identify\s+as|are\s+you|i\s+am|i\s+identify\s+as|do\s+you\s+consider\s+yourself|i\s+consider\s+myself)\s+(?:to\s+be\s+)?(?:a\s+)?(?:trans|transgender|cisgender|cis)\b|\bassigned\s+at\s+birth\b|\bcisgender\b|\btransgender\s+(?:experience|history|status|identity)\b/;
/** Over-18 wordings §8.3's rule misses ("over the age of 18", "18 or older"). "Under 18" is not among them: its yes
 *  means the opposite. jr6 RULES (WD-12, Workday's verily "Are you at least the age of majority under applicable law
 *  …?", fixtures jr6-verily-application-questions): the age of majority. */
/** 2026-12-12: 18 as a count of something else, never an age: "Do you have at least 18 months of experience in
 *  sales?", "Do you have at least 18 years of experience?", "Can you lift at least 18 kg?", "Are you able to lift
 *  over 180 pounds?", "Have you served in the military for at least 180 days?". Years of age ("at least 18 years of
 *  age", "18 years in age", "18 years old") stay the age. */
const AGE_18_COUNT = /\b(?:at\s+least|over|older\s+than)\s+(?:18\d|(?:18|eighteen)\b(?=\s+(?:months?|weeks?|days?|hours?|hrs?|minutes?|pounds?|lbs?|kgs?|kilograms?|miles?|kilometers?|kilometres?|km|credits?|units?|percent|inches?|feet|foot|people|persons?|employees|dollars?)\b|\s+years?\s+(?!(?:(?:of|in)\s+age|old|or\s+(?:older|over|above)|and\s+(?:older|over|above))\b)(?:of|in|with|as|at|doing|working|experience|professional|relevant|related)\b))/;
/** 2026-12-15 (the owner's COCC report: "Have you reached your 18th birthday?" was read as a date of birth): an 18th
 *  birthday reached, attained or passed is the over-18 question, never an age or a date asked (label.age). */
const BIRTHDAY_18 = /\b(?:reached|attained|turned|passed|past|celebrated|had)\s+(?:your\s+|the\s+)?(?:18th|eighteenth)\s+birthday\b/;
const OVER18_WIDE = new RegExp(String.raw`\b(?:over|above|older\s+than)\s+the\s+age\s+of\s+(?:18|eighteen)\b|\b(?:18|eighteen)\s+(?:years\s+)?(?:of\s+age\s+)?(?:old\s+)?(?:or|and)\s+(?:older|over|above)\b|\b(?:at\s+least|over|older\s+than)\s+eighteen\b|\beighteen\s+years\s+(?:of\s+age|or\s+older)\b|\bage\s+of\s+majority\b|${BIRTHDAY_18.source}`);
/** Criminal-history wordings §8.3's rule misses ("unspent convictions", "found guilty", "an offence"). */
const CRIMINAL_WIDE = /\bconvictions?\b|\boffen[cs]es?\b|\boffenders?\b|\bguilty\b|\barrested\b|\bunspent\b|\bmisdemeanou?rs?\b|\bnolo\s+contendere\b|\bcharged\s+with\s+(?:a\s+|an\s+|any\s+)?(?:crime|criminal|offen[cs]e|felony|misdemeanou?r)\b|\bcrimes?\b/;
/** Data retention as the Phase E review reads it (B1): the employer retaining, storing or keeping the application on
 *  file. Being considered for, contacted about or told of future roles, and a talent community or pool, are not. */
const RETENTION_ONLY = /\bretain(?:s|ed|ing)?\b|\bretention\b|\bkeep(?:s|ing)?\s+(?:\w+\s+){0,4}?on\s+file\b|\bon\s+file\b|\bstor(?:e|es|ed|ing)\s+(?:my|your)\s+(?:personal\s+)?(?:data|information|details|application|cv|resume|profile)\b/;
/** Retention wordings §8.3's rule misses ("retaining my CV", "storing your details"). */
const RETENTION_WIDE = /\bretain(?:s|ed|ing)?\s+(?:my|your)\s+(?:personal\s+)?(?:data|information|details|application|cv|resume|profile)\b|\bkeep(?:s|ing)?\s+(?:my|your)\s+(?:personal\s+)?(?:data|information|details|application|cv|resume|profile)\s+on\s+file\b|\bstor(?:e|es|ed|ing)\s+(?:my|your)\s+(?:personal\s+)?(?:data|information|details|application|cv|resume|profile)\b/;
/** Future roles named after a contact verb: "about future job opportunities", "of other openings". */
const FUTURE_ROLES = String.raw`(?:future|other|new|upcoming|similar|relevant|additional|open|more)\s+(?:\w+\s+){0,2}?(?:jobs?|careers?|roles?|positions?|openings?|opportunit\w*|vacanc\w*|postings?)`;
const CONTACT_VERB = String.raw`(?:contact|contacted|contacting|email|emailed|emailing|e\s?mail|e\s?mailed|notify|notified|notifying|notifications?|reach\s+out|reached\s+out|call|called|text|texted|message|messaged|send|sent|sending|receive|receiving|hear|inform|informed|alert|alerted|updates?|updated)`;
/** Marketing as the Phase E review reads it (B1): being contacted, emailed, notified, sent updates or alerts about
 *  future roles, or joining a talent community or pool. Never pre-approved by default (docs/SPEC-AMENDMENTS.md §7). */
const MARKETING_WIDE = new RegExp(String.raw`\b${CONTACT_VERB}\b(?:\s+\w+){0,6}?\s+${FUTURE_ROLES}\b|\b(?:talent|candidate)\s+(?:pool|community|network|database)s?\b|\bkeep\s+me\s+(?:updated|informed|posted)\b|\bstay\s+in\s+touch\b|\bjob\s+(?:alerts?|notifications?|updates?)\b|\bcareer\s+(?:updates?|newsletters?|alerts?)\b`);

/** A check the person consents to, which is not a claim about their record ("a criminal background check"). */
const RECORD_CHECK = /\b(?:criminal\s+)?(?:background|record|records|history)\s+(?:checks?|screenings?|search|searches|investigations?|reports?|verifications?)\b|\bcriminal\s+(?:checks?|screenings?|search|searches|investigations?|reports?)\b/g;

/** AI, by its name or a named assistant (the audit of 2026-11-06, S-4: Claude, Gemini, Bard, Perplexity, machine
 *  learning, an AI or writing assistant, and the like). */
const AI_TERM = String.raw`(?:ai|a\s+i|artificial\s+intelligence|chat\s?gpt|gpt\w*|llms?|large\s+language\s+models?|language\s+models?|generative|genai|gen\s+ai|copilot|claude|gemini|bard|perplexity|openai|anthropic|deepseek|grammarly|quillbot|chat\s?bots?|machine\s+learning|(?:ai\s+|virtual\s+)?(?:writing|ai)\s+assistants?)`;
const NEGATION = String.raw`(?:did\s+not|didnt|have\s+not|havent|has\s+not|hasnt|had\s+not|hadnt|was\s+not|wasnt|were\s+not|werent|do\s+not|dont|does\s+not|doesnt|will\s+not|wont|not|never|no|without)`;
/** A statement that the application is the applicant's own work (the Phase 7a review: Workable's "Can you confirm that
 *  everything in this application is true and your own?"), which a fill that used AI cannot make: an AI attestation.
 *  The audit of 2026-11-06 (S-4) adds a claim of sole authorship ("I wrote every answer in this application myself",
 *  "I completed this application myself"), ticked, like the attestation, only when the run used no AI at all.
 *  jr6 RULES (SR-3, fixtures/smartrecruiters/xplor-screening: "Think about the industry … In your own words, what's one
 *  real challenge …"): OWN_WORK counts only on a box or a choice the person affirms it on (OWN_WORK_KINDS), where "in my
 *  own words" attests too (jr6 fix RULES-R22: "I certify that all answers are in my own words", ticked); on a text box
 *  or a textarea, where "in your own words" is an instruction, attestationFor reads the explicit denials alone. */
const OWN_WORK = String.raw`\btrue\s+and\s+(?:\w+\s+)?(?:my|your|their)\s+own\b|\b(?:entirely\s+|completely\s+|all\s+)?(?:my|your)\s+own\s+(?:work|words|writing)\b|\b(?:i|myself)\b(?:\s+\w+){0,3}?\s+(?:wrote|written|write|authored|composed|drafted|prepared|completed|filled\s+(?:in|out))\b(?:\s+\w+){0,8}?\s+(?:myself|by\s+myself|on\s+my\s+own|personally|alone|without\s+(?:any\s+)?(?:help|assistance))\b|\b(?:written|authored|composed|prepared|completed)\s+(?:entirely\s+|solely\s+|only\s+|wholly\s+)?by\s+me\b|\bsole\s+author\b`;

/** What fills or writes an application other than the person: automation, autofill, a bot, a script, software, a tool,
 *  an extension or plug-in, an app, or someone's help (the audit of 2026-11-06, S-4). The extension itself is such
 *  automation, so a statement that none was used is never true of a run of it. */
const AUTOMATION_TERM = String.raw`(?:automat\w*|auto\s?fill\w*|autocomplete\w*|bots?|robots?|scripts?|software|tools?|(?:browser\s+)?extensions?|plug\s?ins?|add\s?ons?|third\s+part(?:y|ies)|assistance|help|helpers?|anyone\s+else|another\s+person|someone\s+else)`;
/** A negation the person makes of their own doing ("I did not", "I have never"), or an impersonal one ("no", "without",
 *  "not used"): never a company's ("this company does not use automated decision-making"). */
const PERSON_NEGATION = String.raw`(?:\bi\s+(?:\w+\s+){0,2}?(?:did\s+not|didnt|have\s+not|havent|had\s+not|hadnt|do\s+not|dont|will\s+not|wont|never|was\s+not|wasnt)\b|\b(?:no|without|neither|nor)\b|\bnot\s+(?:used|employed|relied|assisted|helped|aided|with|by)\b)`;
/** A denial that automation or help was used ("I confirm that no autofill software or browser extension was used",
 *  "I completed this application without automated tools or bots"): never ticked or answered yes, whatever the run
 *  used, since the extension is automation (S-4). */
const AUTOMATION_DENIAL = new RegExp(String.raw`${PERSON_NEGATION}(?:\s+\w+){0,3}?\s+(?:(?:the\s+)?(?:use|help|aid|assistance|support)\s+of\s+)?(?:any\s+|an\s+|a\s+)?(?:\w+\s+)??${AUTOMATION_TERM}\b|\b${AUTOMATION_TERM}\b(?:\s+\w+){0,4}?\s+(?:was|were|has\s+been|have\s+been|is|are)\s+(?:not|never)\s+(?:used|involved|employed)\b`);
/** A tool, software or help named by its AI ("AI tools", "machine learning software", "AI-powered assistance"): AI. */
const AI_QUALIFIED = new RegExp(String.raw`\b(${AI_TERM})\s+(?:based\s+|powered\s+|driven\s+|enabled\s+|writing\s+)?(?:tools?|software|assistance|help|helpers?|bots?|scripts?|extensions?|plug\s?ins?|add\s?ons?)\b`, 'g');
/** The person speaking of themselves: a denial in the first person, not a company's ("We do not use automated
 *  decisions"). */
const FIRST_PERSON = /\b(?:i|my|me|myself)\b/;
/** What a question about how the application was made asks about: THIS application, or the person's own materials in
 *  it ("this application", "your cover letter", "the form", "your answers", "these responses"). A plural or another
 *  application ("web applications", "a production application", "application deployment") is a skills question, never
 *  this one (the review of the audit's S-4). */
const THIS_APPLICATION = /\b(?:this|your|the)\s+(?:(?:job|own|online|whole|entire|written)\s+)?(?:application|form|answers?|responses?|submission|essays?|cover\s+letter|resume|cv)\b|\bthese\s+(?:answers|responses)\b/;
/** A question's start ("Did you", "Was this application", "Has anyone", "Were any of your answers"). */
const QUESTION_START = /^(?:(?:please|kindly)\s+)?(?:\w+\s+){0,2}?(?:did|have|has|had|were|was|is|are|do|does|will|would|can)\s+(?:you|anyone|anybody|anything|someone|something|any|this|your|the|it|ai)\b/;
/** Who or what made the application, as a question asks it: AI, automation, an autofill, a bot, a script, an extension,
 *  or the person alone ("yourself"). */
const MADE_BY_AGENT = String.raw`(?:${AI_TERM}|automat\w*|auto\s?fill\w*|autocomplete\w*|(?:ro)?bots?|scripts?|(?:browser\s+)?extensions?|plug\s?ins?|add\s?ons?|yourself|by\s+yourself|on\s+your\s+own|your\s+own\s+(?:work|words|writing))`;
/** What making the application is: using, helping, completing, filling, writing, preparing, answering, drafting,
 *  generating or submitting it. */
const MAKING_VERB = String.raw`(?:use[ds]?|using|help\w*|assist\w*|complet\w*|fill\w*|writ\w*|wrote|prepar\w*|answer\w*|draft\w*|generat\w*|submit\w*)`;
/** Who or what made the application, as a question asks it, beside the making (the review of the audit's S-4): an agent
 *  within a few words of a making verb, either way round ("use AI to complete", "written by ChatGPT", "complete this
 *  application yourself"), or someone's help to make it ("Did anyone help you", "help you fill"). "Built automation
 *  tools", "experience with test automation" or "worked with Claude" name no making of this application. */
const MADE_BY = new RegExp(String.raw`\b${MADE_BY_AGENT}\b(?:\s+\w+){0,4}?\s+${MAKING_VERB}\b|\b${MAKING_VERB}\b(?:\s+\w+){0,4}?\s+${MADE_BY_AGENT}\b|\b(?:anyone|anybody|anything|someone|something|any\s+(?:one|person|tool|tools))\b(?:\s+\w+){0,3}?\s+(?:help|helped|assist|assisted)\b|\b(?:help|helped|assist|assisted)\s+(?:\w+\s+){0,2}?(?:fill|complet|writ|wrote|prepar|answer|draft)\w*`);

/**
 * Whether normalized text asks or states how the application was made, which only the person can say (the audit of
 * 2026-11-06, S-4): a question whether AI, automation, an autofill, an extension or someone's help made it, or whether
 * the person made it alone ("Did you use Claude to complete this application?", "Was this application filled in by an
 * autofill tool?", "Did you complete this application yourself?"); or a first-person denial that automation or help
 * was used, on a box or a choice (`statement`: a statement to tick), elsewhere only about the application or the form.
 * Never answered, ticked or sent to an AI.
 */
export function asksHowApplicationMade(text: string, statement = false): boolean {
  if (QUESTION_START.test(text) && THIS_APPLICATION.test(text) && MADE_BY.test(text)) return true;
  // "AI tools", "machine learning software": AI, which the attestation's rule reads (ticked only in a run that used
  // none), not a denial of automation.
  const denial = text.replace(AI_QUALIFIED, '$1');
  return FIRST_PERSON.test(denial) && AUTOMATION_DENIAL.test(denial) && (statement || THIS_APPLICATION.test(denial));
}

/** What binds the person beyond applying (the audit of 2026-11-06, S-5): arbitration, a jury-trial or class-action
 *  waiver, a non-compete or non-solicitation covenant, a waiver or release of claims, giving up inventions. A waiver
 *  counts only beside what it gives up in law (a right, a claim, a jury, a trial, a class, a lawsuit or a court: the
 *  review of the audit's S-5), never "waive the 2-week notice" or "a waiting period waiver". */
const BINDING_WAIVER = /\barbitrat\w*|\bjury\b|\bclass\s+action\b|\bnon\s?compet\w*|\bnoncompet\w*|\bnon\s?solicit\w*|\bnonsolicit\w*|\brestrictive\s+covenants?\b|\bwaiv(?:e|ed|es|er|ers|ing)\b(?:\s+\w+){0,4}?\s+(?:rights?|claims?|jury|trial|class|lawsuits?|suits?|courts?|litigation|legal\s+actions?)\b|\b(?:rights?|claims?|jury|trial|class|lawsuits?|courts?|litigation)\b(?:\s+\w+){0,4}?\s+waiv(?:e|ed|es|er|ers|ing)\b|\brelease\s+(?:of\s+)?(?:all\s+|any\s+)?(?:claims|liability)\b|\b(?:assign|relinquish|transfer|surrender|forfeit)\w*\s+(?:\w+\s+){0,4}?(?:inventions?|intellectual\s+property|copyrights?|patents?)\b|\binventions?\s+assignment\b/;
/** Wording that asks the person to take on such a commitment ("Do you agree", "Are you willing to sign", "waive"). */
const BINDING_ASK = /\b(?:agree\w*|accept\w*|consent\w*|sign\w*|willing|bound|abide|waive\w*|submit\w*\s+to|enter\w*\s+into|comply|relinquish\w*|assign\w*|forfeit\w*|release)\b/;

/** The kinds a statement is ticked or chosen on, where a denial of automation is read alone. */
const STATEMENT_KINDS: ReadonlySet<FieldKind> = new Set<FieldKind>(['checkbox', 'radio', 'select', 'combobox']);
const HOW_MADE_RULE = { id: 'label.how-application-made', strength: 'strong' } as const;
const BINDING_WAIVER_RULE = { id: 'label.binding-waiver', strength: 'strong' } as const;

/** Whether normalized text asks the person to take on a binding waiver or covenant (BINDING_WAIVER with BINDING_ASK):
 *  never an AI's to answer. v4 (D5): one that asks the person to agree (asksToAgree) is decided by the Consents mode;
 *  any other (whether one binds them now) stays unanswered. */
export function namesBindingWaiver(text: string): boolean {
  return BINDING_WAIVER.test(text) && BINDING_ASK.test(text);
}

// ── v4 run (D5) ──
/** An ask to take something on now: "Do you agree to", "Will you sign", "Are you willing to", "I agree to", "Do you
 *  waive". */
const AGREE_ASK = /\b(?:do|will|would|can)\s+you\s+(?:\w+\s+){0,2}?(?:agree|accept|consent|waive|sign|submit|abide|comply|relinquish|assign|forfeit|release)\b|\bare\s+you\s+willing\b|\bi\s+(?:(?:hereby|also|further|expressly|fully|do)\s+)*(?:agree|accept|consent|waive|acknowledge)\b/;
/** 2026-12-09 (D12: '"Have you at any time signed a non-compete …" is a fact question, not a waiver'; Infor's
 *  Pinpoint form): the time a question of fact may name between its "have you" and its verb ("ever", "at any time",
 *  "previously", "in the past"), up to two of them ("ever previously"). */
const ANY_TIME_BEFORE = String.raw`(?:(?:ever|previously|at\s+any\s+(?:time|point)|in\s+the\s+past)\s+){0,2}`;
/** A question of fact about a commitment: whether one binds the person now, or did ("Are you subject to a
 *  non-competition agreement", "Have you signed", "Have you at any time signed", "Are you bound by", "Do you have").
 *  Its Yes would state a fact. */
const COMMITMENT_FACT = new RegExp(String.raw`\b(?:are|were)\s+you\s+(?:currently\s+|now\s+|still\s+)?(?:subject|bound|party|a\s+party|under)\b|\bhave\s+you\s+${ANY_TIME_BEFORE}(?:signed|entered|agreed|been)\b|\bdo\s+you\s+(?:currently\s+)?have\b`);

/** The v4 review (security M2): an ask whose object is a "that"-clause ("I acknowledge that I am not bound by …", "Do
 *  you agree that you are not currently subject to …"): it asks the person to say something is so, not to take
 *  something on. */
const AGREE_THAT = /\b(?:agree\w*|accept\w*|consent\w*|acknowledge\w*|waive\w*|confirm\w*|certif\w*|attest\w*|declare\w*|understand\w*|represent\w*)\s+(?:(?:hereby|also|further|expressly|fully)\s+)*that\b/;
/** The v4 review (security M2): a first- or second-person state now or then, whatever the question around it ("I am /
 *  I'm / you are / I have (not) … bound, subject, party to, signed, under, entered into"): its Yes would state a fact.
 *  normalizeLabel deletes apostrophes ("im", "youre", "ive"). */
const COMMITMENT_STATE = /\b(?:i\s+am|im|i\s+was|you\s+are|youre|you\s+were|i\s+have|ive|i\s+had|you\s+have|youve)\s+(?:\w+\s+){0,3}?(?:bound|subject|party|signed|under|entered)\b/;

/** v4 (D5): whether normalized text asks the person to agree to something now, never whether something binds them: a
 *  binding waiver asked so is decided by the Consents mode; one asked as a fact stays unanswered (never a false Yes).
 *  The v4 review (security M2): only when its sole ask is to take something on from now on: a "that"-clause
 *  (AGREE_THAT), a first- or second-person state (COMMITMENT_STATE) or any word that denies (DENIES: "not bound", "no
 *  agreement") makes it a statement of fact the run cannot know, never answered. */
export function asksToAgree(text: string): boolean {
  return AGREE_ASK.test(text) && !COMMITMENT_FACT.test(text) && !AGREE_THAT.test(text)
    && !COMMITMENT_STATE.test(text) && !DENIES.test(text);
}
/** The core pass of 2026-11-06: a denial that AI made or helped make the work, in two joined participles (Dropzone's AI
 *  policy on Greenhouse, the owner's snapshot "[job-boards.greenhouse.io] ... Forward Deployed Engineer at Dropzone AI":
 *  "... are my own original work and were not generated or substantially assisted by any AI tool"), whose AI term sits
 *  six words past its negation, one more than AI_ATTESTATION's own reach. */
const NOT_MADE_BY_AI = String.raw`\b(?:not|never)\s+(?:been\s+)?(?:written|generated|assisted)\s+(?:or|nor)\s+(?:\w+\s+)?(?:written|generated|assisted)\s+(?:by|with|using)\s+(?:any\s+|an\s+)?${AI_TERM}\b`;
/** An "I did not use AI" attestation as normalizeLabel writes it (no apostrophes: "didnt", "havent"), with a few words
 *  between the negation and the AI term, either way round. jr6 RULES (SR-3): these explicit denials hold on any kind of
 *  field. */
const AI_DENIAL = String.raw`\b${NEGATION}\b(?:\s+\w+){0,5}?\s+${AI_TERM}\b|\b${AI_TERM}\b(?:\s+\w+){0,4}?\s+(?:was|were|has\s+been|have\s+been|is|are)\s+(?:not|never)\s+(?:used|involved)\b|${NOT_MADE_BY_AI}`;
const AI_DENIAL_RE = new RegExp(AI_DENIAL);
/** The denials, or a statement that it is the applicant's own (OWN_WORK). */
const AI_ATTESTATION = new RegExp(String.raw`${AI_DENIAL}|${OWN_WORK}`);
/** jr6 RULES (SR-3): the kinds a statement that the work is one's own is affirmed on (a box ticked, an option chosen);
 *  on a text box or a textarea it is a question or an instruction, never the person's attestation. */
const OWN_WORK_KINDS: ReadonlySet<FieldKind> = new Set<FieldKind>(['checkbox', 'radio', 'select', 'combobox']);
/** The attestation patterns a field of this kind is read with (undefined: any kind, the strictest reading). */
const attestationFor = (kind: FieldKind | undefined) => (kind === undefined || OWN_WORK_KINDS.has(kind)
  ? AI_ATTESTATION : AI_DENIAL_RE);
/** AI named anywhere in consent wording: that box is an AI attestation, which is never pre-approved (§8.7). */
const AI_NAMED = new RegExp(String.raw`\b${AI_TERM}\b`);
/** Unrecognised-consent wordings beyond §8.3's "I agree, consent, acknowledge, accept, understand". */
const CONSENT_WIDE = /\bi\s+(?:(?:hereby|also|further|expressly|fully)\s+)*(?:confirm|declare|have\s+read|give\s+(?:my\s+)?(?:permission|consent)|authori[sz]e|grant|allow)\b|\byou\s+(?:also\s+)?(?:agree|consent|acknowledge|accept|confirm|authori[sz]e)\b|\bby\s+(?:checking|ticking|clicking|selecting|submitting)\b|\bi\s+would\s+like\s+to\s+(?:receive|be\s+(?:contacted|considered|notified|added|kept))\b/;
/** A radio that asks for consent: a first-person consent verb, or "Do you consent", "Would you like to receive", or
 *  "Check Yes or No to indicate your agreement to receive text message updates" (Ashby's SMS consent). On a radio
 *  without one, a consent topic word ("experience in marketing") is not consent. jr6 RULES (JV-14): or a company asking
 *  to text the person by its name ("Can NinjaOne text you about your application?"). */
// 2026-12-16 (§65, "Please confirm you read and understand the above."): asked to confirm having read the text above
// (READ_CONFIRMED).
const CONSENT_ASK = /\bindicate\s+your\s+(?:agreement|consent)\b|\b(?:please\s+)?confirm\s+(?:that\s+)?you\s+(?:have\s+)?(?:read|reviewed)(?:\s+and\s+(?:understand|understood|agree(?:\s+to)?|accept))?\s+(?:the\s+above|the\s+(?:above|following|foregoing)\s+\w+|this(?:\s+\w+)?|it)$|\bi\s+(?:(?:hereby|also|further|expressly|fully|do)\s+)*(?:agree|consent|acknowledge|accept|understand|certify|attest|confirm|declare|authori[sz]e|give|grant|allow|have\s+read)\b|\b(?:do|would|will|can|may)\s+(?:you|we)\s+(?:\w+\s+){0,2}?(?:consent|agree|accept|acknowledge|authori[sz]e|allow|permit|opt|subscribe|receive|join|store|keep|retain|contact|share|use|send|text|email)\b|\b(?:would|do)\s+you\s+(?:like|want|wish)\s+to\b|\bopt\s+(?:in|out)\b|\bsign\s+up\b|\bsubscribe\b|\bby\s+(?:checking|ticking|clicking|selecting|submitting)\b|\b(?:can|may|could)\s+(?:\w+\s+){1,3}?(?:text|sms|message)\s+(?:you|me)\b/;
/** Where a consent clause starts: a consent verb, with its "I". */
const CONSENT_VERB = /(?:\bi\s+(?:(?:hereby|also|further|expressly|fully|do)\s+)*)?\b(?:agree|consent|acknowledge|accept|understand|certify|attest|confirm|declare|authori[sz]e|give|grant|allow)\b/g;
/** Words that carry no object of their own, so a clause of only these after its verb ("I acknowledge that I have read
 *  and") belongs to the next one, or, at the end ("Privacy policy: I agree"), to the one before. */
const CLAUSE_FILLER = new Set(['that', 'i', 'have', 'has', 'had', 'read', 'and', 'or', 'understood', 'understand',
  'receipt', 'of', 'the', 'above', 'below', 'following', 'hereby', 'fully', 'carefully', 'also', 'both', 'all',
  'these', 'those', 'this', 'a', 'an', 'to', 'am', 'been', 'reviewed', 'review', 'received', 'it', 'them', 'any',
  'with', 'my', 'do', 'further', 'expressly']);
/** Words that name no object a person agrees to: the filler, the consent verbs, and the words around a tick. */
const NO_OBJECT: ReadonlySet<string> = new Set([...CLAUSE_FILLER, 'agree', 'agreed', 'consent', 'consented',
  'acknowledge', 'acknowledged', 'accept', 'accepted', 'certify', 'attest', 'confirm', 'declare', 'authorize',
  'authorise', 'give', 'grant', 'allow', 'yes', 'please', 'by', 'checking', 'ticking', 'clicking', 'selecting',
  'box', 'here', 'hereto', 'herein', 'same', 'its', 'their', 'your', 'our']);

/**
 * Commitments no pre-approval covers, named anywhere in consent wording (the review, CORE-1): a box that also binds
 * the person to arbitration, a jury or class-action waiver, a restrictive covenant, a drug test or a credit check is
 * unrecognised consent, wherever the commitment stands. Normalization reads commas as spaces, so a list joined by
 * commas alone ("the privacy policy, arbitration agreement") is caught here rather than by the coordinators below.
 */
const BINDING_COMMITMENT = /\barbitrat\w*|\bjury\b|\bclass\s+action\b|\bnon\s?compet\w*|\bnoncompet\w*|\bnon\s?solicit\w*|\bnonsolicit\w*|\bnon\s?disclosure\b|\bnda\b|\bconfidentiality\s+agreements?\b|\bdrug\s+(?:tests?|testing|screens?|screening)\b|\bcredit\s+(?:checks?|reports?|history)\b|\bat\s+will\b|\bwaive[ds]?\b|\bwaivers?\b|\brelease\s+(?:of\s+)?(?:all\s+|any\s+)?(?:claims|liability)\b|\bindemnif\w*|\bassign\w*\s+(?:of\s+)?(?:all\s+|my\s+)?(?:inventions|intellectual\s+property)\b/;

/**
 * Consent wording that declines or opts out rather than agrees (the review, CORE-2): "I do not consent", "I do not
 * wish to receive", "Opt out of SMS", "Do not contact me", "Check this box if you do not want ...", "Would you like to
 * opt out ...?". Such a box names a consent kind but is not that consent, so it is unrecognised consent, which only
 * the person ticks. A sentence that only says opting out is possible later ("Reply STOP to opt out", "you may
 * unsubscribe at any time") is no opt-out. normalizeLabel deletes apostrophes ("dont").
 */
const OPT_OUT = new RegExp([
  String.raw`\b(?:i|you)\s+(?:(?:hereby|also|further|really|would|d)\s+)*(?:do\s+not|dont|does\s+not|doesnt|will\s+not|wont|would\s+not|wouldnt|cannot|can\s+not|cant|am\s+not|never|not)\s+(?:\w+\s+){0,2}?(?:consent|agree|accept|acknowledge|authori[sz]e|allow|permit|give|grant|wish|want|like|opt|subscribe|sign|join|certify|confirm)\b`,
  String.raw`\b(?:i|you)\s+(?:(?:hereby|also|would|d)\s+)*(?:decline|refuse|withdraw|object|revoke|opt\s+out|unsubscribe|prefer\s+not|rather\s+not)\b`,
  String.raw`(?:^|\b(?:please|kindly)\s+)(?:opt\s+(?:me\s+)?out|unsubscribe|remove\s+me|do\s+not|dont|never)\b`,
  String.raw`\bopt\s+me\s+out\b|\bunsubscribe\s+me\b|\bremove\s+me\s+from\b`,
  String.raw`\b(?:do\s+not|dont|never)\s+(?:contact|send|email|e\s?mail|text|call|message|share|sell|keep|retain|store|add|subscribe|enroll|enrol|sign)(?:\s+(?:or|and)\s+\w+)?\s+(?:me|my)\b`,
  String.raw`\b(?:check|tick|select|mark|click)\s+(?:this\s+|the\s+|here\s+)?(?:box\s+)?(?:if\s+you\s+(?:\w+\s+){0,3}?|to\s+)(?:opt\s+out|unsubscribe|decline|withdraw|not|do\s+not|dont|never|are\s+not)\b`,
  String.raw`^(?:no|opt\s+out)\b`,
  String.raw`\b(?:do|would|will|can|may)\s+you\s+(?:\w+\s+){0,3}?(?:opt\s+out|unsubscribe|decline|withdraw)\b`,
  String.raw`\b(?:do|would|will)\s+you\s+not\b`,
  String.raw`(?<!\b(?:may|can|could|to|will\s+be\s+able\s+to)\s)\bopt\s+out\s+of\b`,
].join('|'));

/** A span a specific consent kind matched stands as this one character, so the words joined inside it ("terms and
 *  conditions", "true and complete") join no objects. No normalized label holds it. */
const KIND_MARK = '\u{E000}';
/** Coordinators that always join a further object to a consent verb. */
const ALWAYS_JOINS: ReadonlyArray<readonly string[]> = [['as', 'well', 'as'], ['along', 'with'], ['together', 'with'],
  ['in', 'addition', 'to'], ['which', 'includes'], ['which', 'include'], ['which', 'contains'], ['including'],
  ['plus']];
/** Coordinators that join a further object when a kind's span stands right before them or one starts right after
 *  them ("the privacy policy and binding arbitration", "and to binding arbitration", "and the arbitration
 *  agreement"); otherwise they join words inside one object ("the collection and processing of my data"). */
const JOINS_IF = new Set(['and', 'or', 'nor']);
/** The words that start a further object after "and" or "or". */
const OBJECT_START = new Set(['to', 'the', 'a', 'an', 'any', 'all', 'my', 'your', 'our', 'its', 'their', 'that',
  'this', 'these', 'those', 'being', 'having', 'also']);

// ── s2 core-gh (snapshot round 2: the gh and eeo studies' Greenhouse and Lever questions) ──────────────────────────

/** X, the old Twitter, by its own name beside what the box takes ("X username", "X (formerly Twitter) profile": the
 *  parenthetical is left out), never a bare "X" (screenshot 7 of 2026-11-07). */
export const X_LINK = /\bx\s+(?:formerly\s+(?:known\s+as\s+)?twitter\s+)?(?:user\s?names?|handles?|accounts?|profiles?|urls?|links?)\b|\bx\s+com\b/;
/** The person's place of residence asked as a question (s2-ahead-0 "Where do you currently reside? (City/State)?",
 *  s2-tripledot-right-to-work-open "Please provide your city and state of residence", s2-robotspencils-clear-id-open
 *  "What city are you located in?"); never "Do you currently reside in …?", a yes or no. */
const RESIDENCE = /^where\s+do\s+you\s+(?:currently\s+|now\s+)?(?:reside|live)\b|\b(?:your\s+)?city\s+(?:and|or)\s+(?:state|province|region|country)\s+of\s+residence\b|^(?:what|which)\s+city\s+(?:are\s+you|do\s+you)\s+(?:currently\s+)?(?:located|based|live|reside)\b|\bcity\s+of\s+(?:current\s+)?residence\b/;
/** Employed or appointed by the company before (s2-horacemann-certify-open question_20182379004 "Have you ever been
 *  employed or appointed by Horace Mann …"), with a second verb §8.3's rule misses. */
// 2026-12-16 (§65, GitHub's "Have you previously been employed as a Full-Time Employee or Intern at GitHub?",
// Microsoft's "… have you previously worked as a contractor / external staff / vendor (through an agency) on assignment
// at Microsoft?"): employed or worked as something, at the company.
const EMPLOYED_BEFORE = /\b(?:previously|ever)\s+(?:been\s+)?(?:worked|employed|appointed|contracted)(?:\s+or\s+(?:worked|employed|appointed|contracted))?(?:\s+as(?:\s+\w+){1,10}?)?\s+(?:for|at|by|with)\b/;
/** Employed by the company now (s2-horacemann-certify-open question_20182378004 "Are you currently a Full-Time/
 *  Part-Time employee or appointee of Horace Mann Inc …?"): the previously-employed rule's value then reads the current
 *  entries only (values.ts previouslyEmployedValue). */
// jr6 RULES R3 (JV-13, NinjaOne's Jobvite "Are you a current NinjaOne Employee", fixtures/jobvite/ninjaone-step3): or a
// current (or present) employee, contractor or appointee with the company named before the noun; never "a current or
// former employee", which asks of every employer (§8.3's "former employee").
export const EMPLOYED_NOW = /\bare\s+you\s+(?:currently|presently|now)\s+(?:an?\s+)?(?:\w+\s+){0,4}?(?:employee|appointee|employed|contractor|working)\b(?:\s+or\s+\w+)?\s+(?:of|at|by|for|with)\b|\bare\s+you\s+(?:an?\s+)?(?:current|present)\s+(?!or\b)(?:\w+\s+){0,3}?(?:employee|contractor|appointee)s?\b/;
/** Tools or technologies asked as a list the person has used (s2-pie-cicd-open question_20266022004[] "Which of the
 *  following infrastructure-as-code tools have you used in a production environment?"). */
const SKILLS_USED = /\b(?:which|what)\s+(?:of\s+the\s+following\s+)?(?:\w+\s+){0,4}?(?:tools|technologies|languages|frameworks|platforms|libraries|databases|services)\b(?:\s+\w+){0,6}?\s+(?:have\s+you|do\s+you)\s+(?:used|use|worked\s+with|know)\b/;
/** A security clearance by its levels (s2-virtru-clearance-open question_9225664005 "Do you hold an Active TS/SCI?"). */
const CLEARANCE_WIDE = /\bts\s*sci\b|\btop\s+secret\b|\b(?:security\s+)?clearances?\b|\bpolygraph\b|\bpublic\s+trust\b/;
/** A consent to an identity check asked as a question (s2-robotspencils-clear-id-open question_18795013008 "… we are
 *  sending automated CLEAR ID verification … are you okay doing this validation?"): unrecognised consent, decided by
 *  the Consents mode (decision 10). Only a check, a verification or a validation: "Are you comfortable doing on-call?"
 *  is a question. */
const CHECK_CONSENT = /\bare\s+you\s+(?:ok|okay|comfortable|fine|happy|willing|alright)\s+(?:with\s+)?(?:doing|completing|undergoing|taking|having|going\s+through)\s+(?:this|the|a|an|our)?\s*(?:\w+\s+){0,2}?(?:validation|verification|identity\s+check|id\s+check|background\s+check|screening)\b/;
/** A restrictive agreement asked as a fact (s2-horacemann-certify-open question_20182385004 "Are you subject to any
 *  agreement (Non-compete, non-solicitation, …) that may restrict your ability to be employed …?", s2-onestream-
 *  related-open question_8152425009 "Are you subject to a non-compete or other agreement … that would preclude or
 *  restrict your employment …?"): the person's own answer (screening.restrictiveAgreement), read with the
 *  parentheticals; an ask to agree to one stays the binding waiver it is. */
// jr6 RULES (WD-14, Workday's Genworth "Do you have an agreement in place with a current or former employer that would
// prevent or limit your ability to do this role at Genworth?", fixtures jr6-gnw-application-questions): an agreement in
// place with an employer that would prevent, limit or restrict the role.
const RESTRICTIVE_TOPIC = /\bnon\s?compet\w*|\bnoncompet\w*|\bnon\s?solicit\w*|\bnonsolicit\w*|\brestrictive\s+covenants?\b|\bsubject\s+to\s+(?:any|an?)\s+(?:\w+\s+){0,2}?agreements?\b(?:\s+\w+){0,8}?\s+(?:restrict|preclude|prevent|limit|prohibit)\w*|\bagreements?\s+in\s+place\s+with\s+(?:an?\s+|any\s+|your\s+)?(?:current|former|previous|prior|past)\b(?:\s+\w+){0,4}?\s+employers?\b(?:\s+\w+){0,8}?\s+(?:prevent|limit|restrict|preclude|prohibit)\w*/;
// 2026-12-09 (D12, Infor's Pinpoint "Have you at any time signed a non-compete, non-solicitation, confidential
// information or similar agreement with any previous employer?"): or at any time, previously or in the past
// (ANY_TIME_BEFORE): a fact the person's own answer states, never the binding waiver an ask to sign one is.
// 2026-12-17 (the owner's screenshot: "Are you currently restricted from working with any employer due to a non-compete
// or non-solicitation agreement", read as a binding waiver): or restricted, prevented or barred by one now.
const RESTRICTIVE_FACT = new RegExp(String.raw`^(?:(?:are|were)\s+you\s+(?:currently\s+|now\s+|still\s+)?(?:subject|bound|party|a\s+party|under|restricted|prevented|prohibited|precluded|barred|limited)\b|(?:have|did)\s+you\s+${ANY_TIME_BEFORE}(?:signed|entered|agreed)\b|do\s+you\s+(?:currently\s+)?have\b)`);
/** U.S. military or government service asked as one question (s2-onestream-related-open question_8152429009 "Are you
 *  currently or have you within the last five years served in the U.S. armed forces or been employed by any U.S.
 *  federal, state, and local government?"): a federal, state or local government, or the armed forces beside one.
 *  Military service alone is the veteran question, and "a government agency" alone an employment question the AI
 *  answers. jr6 RULES R3 (adp-new-2, ADP's "Have you ever been employed as a civilian employee at a government
 *  agency?", fixtures/adp/questions): except employed or worked as a (civilian or federal) employee at, of, for or with
 *  a government agency, which is government service (policy.ts governmentServiceValue: the government answer). */
export const GOVERNMENT_SERVICE = /\b(?:employed|worked)\s+as\s+an?\s+(?:civilian\s+|federal\s+)?employee\s+(?:at|of|for|with)\s+(?:an?\s+|any\s+|the\s+)?(?:(?:federal|state|local|u\s+s|us)\s+)?government\s+agenc(?:y|ies)\b|\b(?:employed|worked|served|serving|working)\s+(?:by|for|in|at|with)\s+(?:an?\s+|any\s+|the\s+)?(?:\w+\s+){0,5}?(?:federal|state|local|municipal|u\s+s|us)\s+(?:\w+\s+){0,3}?government\b|\b(?:armed\s+forces|military)\b(?:\s+\w+){0,14}?\s+government\b|\bgovernment\b(?:\s+\w+){0,14}?\s+(?:armed\s+forces|military)\b|\b(?:federal|government)\s+(?:employee|official)\b/;
/** s2 core-gh review (C5): a government's contractor, vendor, supplier, subcontractor, contract or client. */
const GOVERNMENT_TRADE = /\b(?:government|federal|state|public\s+sector)\s+(?:\w+\s+)?(?:contractors?|vendors?|suppliers?|subcontractors?|contracts?|clients?|customers?)\b/;
/** A relative at the company (s2-onestream-related-open question_8152427009 "Are you related to anyone currently
 *  employed at OneStream?"). */
// jr6 RULES (WD-15, Workday's Genworth "Do you have a familial or personal relationship with any current Genworth
// employee (…)?", Parsons' "Are you a relative … of a Parsons employee?"): a familial or personal relationship with an
// employee, a relative of one. A close friend, a customer, a subcontractor or a vendor stays unclassified (owner Q14):
// label.relatives' `unless`.
// 2026-12-09 (D12: '"relatives who are currently employed by X" is recognised'; Infor's Pinpoint "Do you have relatives
// who are currently employed by Infor or a Koch affiliated company …?"): relatives who are (currently, presently, now)
// employed or working, the verb after its time word too.
// 2026-12-16 (§65, Milliman's "Are you related to any current Milliman employee or married to any current Milliman
// employee?"): related or married to an employee the company's name comes before.
const RELATIVES = /\b(?:related|married)\s+to\s+(?:anyone|anybody|someone|any\s+(?:one|person)|(?:any|an?)\s+(?:current\s+)?(?:(?!(?:or|and|of|at|by|for)\b)\w+\s+){0,3}?employees?)\b|\b(?:any\s+)?(?:relatives?|family\s+members?)\s+(?:who\s+(?:(?:are|is)\s+)?(?:currently\s+|presently\s+|now\s+)?(?:work|works|working|employed|(?:is|are)\s+employed)|(?:currently\s+)?(?:working|employed))\b|\b(?:familial|family|personal)\s+(?:(?:or|and)\s+(?:familial|family|personal)\s+)?relationships?\s+with\s+(?:any\s+|an?\s+)?(?:current\s+)?(?:\w+\s+){0,3}?employees?\b|\brelatives?\s+of\s+(?:an?\s+|any\s+)?(?:current\s+)?(?:\w+\s+){0,3}?employees?\b/;
/** jr6 RULES (WD-15): a relationship the profile's relatives never answer: a close friend's, or one with a customer, a
 *  subcontractor, a vendor or a supplier (owner Q14). 2026-12-12: any friend's ("relatives or friends"), never a
 *  "Friends of the …" employer. 2026-12-16 (§65, Oracle's HJF "Do you have any family members, close personal
 *  relationships, or business relationships with someone who is employed by HJF …?"): a close personal relationship
 *  (a close friend's) and a business relationship too; "a familial or personal relationship" stays kin (WD-15). */
export const RELATIVES_NOT = /\b(?:close\s+(?:personal\s+)?)?friends?\b(?!\s+of\s+the\b)|\bacquaintances?\b|\b(?:customers?|subcontractors?|vendors?|suppliers?|clients?)\b|\bclose\s+personal\s+relationships?\b|\bbusiness\s+relationships?\b/;
/** 2026-12-12 (review, round 6): an employer of kin that is not the company itself (KIN_AT_COMPANY): a customer, a
 *  client, a vendor, a supplier or a subcontractor ("Acme's customers", "an Acme supplier", "one of our
 *  subcontractors"), one company of any ("a competitor", "any of its clients"), or what is the company's but not it
 *  ("our competitors"). 2026-12-12 (review, round 7): moved here from classify.ts, for policy.ts relativesValue too;
 *  and a competitor by its noun ("Acme's competitors", "competitors of Acme"). */
const KIN_ELSEWHERE = String.raw`(?:(?:a|an|any|one|some|another|other|each|either|none)\b|(?:our|its|their|your)\s+(?!(?:company|organi[sz]ation|firm|business|employer|group)\b)|(?:the\s+)?(?:(?!(?:its|their|our|your|or|and|nor|by|at|for|with|in|of|to|the|a|an|any|one|some)\b)\w+\s+){0,2}(?:customers?|clients?|vendors?|suppliers?|subcontractors?|competitors?|close\s+friends?)\b)`;
/** 2026-12-12 (review, round 6): kin employed or working by, at, for or with what follows, or at it, now. 2026-12-12
 *  (review, round 7): or employed or working here, or in this or our company ("who work here", "currently working
 *  here", "working in this company"); "with us" reads as any "with" does. 2026-12-12 (review, round 7's check): never
 *  a clause set off before the employer ("work for, or serve as officers or directors of, a competitor of the
 *  Company"), and past an employer elsewhere joined by or and a preposition to the next ("who work for competitors or
 *  for Acme"). */
const KIN_WORKS = String.raw`(?:\s+(?:who|that))?(?:\s+(?:is|are))?(?:\s+(?:currently|presently|now))?\s+(?:(?:(?:employed|working|works?)\s+(?:by|at|for|with)|employees?\s+(?:of|at)|at)\s+(?:${KIN_ELSEWHERE}(?:\s+of\s+\w+)?\s+(?:or|and)\s+(?:by|at|for|with|of)\s+)?(?!(?:or|and)\b|${KIN_ELSEWHERE})|(?:employed|working|works?)\s+(?:here|in\s+(?:this|our)\s+(?:company|organi[sz]ation|firm))\b)`;
/** 2026-12-12 (review, round 6): a close friend beside the kin ("relatives or close friends", "a relative or close
 *  friend of yours"). 2026-12-12 (review, round 7): or a household member, in a list whose commas the words lose
 *  ("relatives, close friends, or household members"). 2026-12-12: or any friend ("relatives or friends"). */
// 2026-12-16 (§65): or an acquaintance, a friend's kind (RELATIVES_NOT).
const KIN_FRIENDS = String.raw`(?:(?:\s+(?:or|and))?\s+(?:a\s+|any\s+)?(?:(?:close\s+)?(?:personal\s+)?friends?|acquaintances?|household\s+members?)){0,2}(?:\s+of\s+yours)?`;
/** 2026-12-12 (review, round 6): the company's own people, now ("a Parsons employee", "any current Acme employee"),
 *  never its former ones, nor those of a customer or of one company of any ("Acme supplier employees", "an employee of
 *  a customer"). 2026-12-12 (review, round 7's check): nor those of one at the end of a list of roles ("employees,
 *  officers or directors of any customer, supplier or competitor of the Company", "employees or contractors of a
 *  competitor"). */
const KIN_STAFF = String.raw`(?:an?\s+|any\s+|the\s+|our\s+)?(?:current\s+)?(?:(?!(?:former|ex|previous|past|retired)\b)\w+\s+){0,3}?(?<!\b(?:customers?|clients?|vendors?|suppliers?|subcontractors?|friends?)\s)(?:employees?|staff|personnel|workers?|team\s+members?)\b(?!(?:\s+(?:or|and|officers?|directors?|owners?|agents?|representatives?|contractors?|consultants?|partners?|shareholders?|principals?|executives?|interns?)){0,6}\s+(?:of|at|with|for|to)\s+(?:(?:or|and)\b|${KIN_ELSEWHERE}))`;
/** 2026-12-12 (review, round 7): the applicant related to someone, or a close friend of them too ("related to, or a
 *  close friend of, any current Acme employee", "related to or close friends with any Acme employees"). */
const KIN_RELATED = String.raw`\brelated\s+to(?:\s+or\s+(?:a\s+)?(?:close\s+)?(?:personal\s+)?friends?\s+(?:of|with))?`;
/** 2026-12-12 (review, round 6): relatives, family or kin at the company itself, though the question asks of someone
 *  the relatives answer never settles besides (RELATIVES_NOT, owner Q14): "Do you have any relatives or close friends
 *  who are currently employed by Acme?", "Is any member of your family employed by Acme or any of its subcontractors?",
 *  "Are you related to anyone employed by Acme or any of its customers?", "Are you a relative or close friend of a
 *  Parsons employee?". Never kin at a customer, a vendor or a subcontractor alone ("Are you related to anyone who works
 *  for one of our subcontractors?"), nor a customer, a vendor or a contractor itself ("Are you related to any vendor,
 *  supplier or contractor of Acme?"). Read in normalized words. 2026-12-12 (review, round 7): kin who are its staff
 *  ("relatives or close friends who are current Acme employees", "Are any of your relatives or close friends current
 *  Acme employees?", "a relative or close friend who is a current employee of Acme"), and kin of anyone who works
 *  there ("Are you a relative or close friend of anyone who works at Acme?"). */
export const KIN_AT_COMPANY = new RegExp([
  String.raw`\b(?:relatives?|family(?:\s+members?)?|members?\s+of\s+your\s+(?:immediate\s+)?family)${KIN_FRIENDS}${KIN_WORKS}`,
  String.raw`\brelatives?${KIN_FRIENDS}\s+of\s+${KIN_STAFF}`,
  String.raw`${KIN_RELATED}\s+(?:anyone|anybody|someone|somebody|any\s+(?:one|person|individual))${KIN_WORKS}`,
  String.raw`${KIN_RELATED}\s+${KIN_STAFF}`,
  String.raw`\b(?:(?:is|are)\s+any\s+(?:of\s+your\s+)?relatives?${KIN_FRIENDS}|relatives?${KIN_FRIENDS}(?:\s+(?:who|that))?\s+(?:is|are))\s+${KIN_STAFF}`,
  String.raw`\brelatives?${KIN_FRIENDS}\s+of\s+(?:anyone|anybody|someone|somebody|any\s+(?:one|person|individual))${KIN_WORKS}`,
].join('|'));
/** 2026-12-12: kin, a household member or a friend, whose employment or service a question asks about ("Do you
 *  have any relatives or close friends employed here?", "Has any member of your family ever worked for Acme?", "Have
 *  you or any of your relatives ever worked for Acme?", "Do you have any relatives employed by the federal
 *  government?"): never the person's own employment or service (label.previously-employed, label.government-service;
 *  values.ts previouslyEmployedValue, policy.ts governmentServiceValue), whose answer is no answer to it. A family of
 *  companies is no kin. Normalized words. */
export const KIN_NAMED = /\b(?:relatives?|family\s+members?|members?\s+of\s+(?:their|the)\s+(?:immediate\s+)?family|your\s+(?:immediate\s+)?family(?!\s+of\b)|immediate\s+family|in\s+laws?|siblings?|cousins?|household\s+members?|(?:close\s+(?:personal\s+)?)?friends?(?!\s+of\s+the\b)|related\s+to\s+(?:anyone|anybody|someone|somebody|any\s+(?:one|person|individual|current\s+employee|employee)|an?\s+(?:current\s+)?employee))\b/;
/** The role's essential functions (s2-ahead-0 "Confirm the ability to perform the requisite duties of the role with or
 *  without reasonable accommodations"). */
const ESSENTIAL_FUNCTIONS = /\b(?:able|ability)\s+to\s+perform\b(?:\s+\w+){0,6}?\s+(?:duties|functions|requirements|tasks)\b(?:\s+\w+){0,8}?\s+(?:with\s+or\s+without|reasonable\s+accommodations?)\b|\bessential\s+(?:job\s+)?functions\b/;
/** 2026-12-16 (the owner: "Have you ever been terminated from or asked to leave any previous position? (or Have you
 *  ever been fired or asked to resign to avoid being fired from a job?)"; "this kind of questions"): how a job ended
 *  so: terminated, fired (never "fired up"), discharged, dismissed, let go (never "let go of"), asked or made to leave or
 *  resign, separated for cause or involuntarily. */
const ENDED_SO = String.raw`(?:terminated|fired(?!\s+(?:\w+\s+)?up\b)|discharged|dismissed|let\s+go(?!\s+of\b)|asked\s+to\s+(?:leave|resign)|(?:requested|forced|told|pressured)\s+to\s+resign|separated\s+(?:from\s+(?:\w+\s+){0,3}?)?for\s+cause|involuntarily\s+separated)`;
/** The person asked whether a job ever ended so (ENDED_SO), wherever the question starts ("Have you ever been
 *  discharged or asked to resign from any job?", "Were you ever fired?", "Termination history: have you ever been
 *  fired?", "Please indicate whether you have ever been terminated from a job", "Has any employer ever terminated your
 *  employment?", "Has your employment ever been terminated for cause?", "Have you ever been involuntarily separated
 *  from employment?", "Have you ever resigned in lieu of termination?"). Never a military discharge, a school's, or a
 *  lease's (TERMINATED_NOT), and never whether the person ended someone else's ("Have you ever terminated an
 *  employee?": "have" or "had" asks it only as "been"). Wordings these miss are the person's, never TailorIT's AI's
 *  (asksFiredOrConflict). */
const TERMINATED = new RegExp([
  String.raw`\b(?:were|was)\s+you\s+(?:ever\s+)?(?:(?:involuntarily|previously)\s+)?${ENDED_SO}\b`,
  String.raw`\b(?:have|had)\s+you\s+(?:ever\s+)?been\s+(?:ever\s+)?(?:(?:involuntarily|previously)\s+)?${ENDED_SO}\b`,
  String.raw`\byou\s+(?:have\s+)?(?:ever\s+)?been\s+(?:(?:involuntarily|previously)\s+)?${ENDED_SO}\b`,
  String.raw`\b(?:has|have|did)\s+(?:an?|any)\s+(?:(?:previous|former|prior|past)\s+)?(?:employers?|company|companies|organi[sz]ations?)\s+(?:ever\s+)?(?:terminated|fired|dismissed|discharged|let\s+go)\s+you(?:r\s+employment)?\b`,
  String.raw`\b(?:has|was)\s+your\s+employment\s+(?:ever\s+)?(?:been\s+)?(?:(?:involuntarily|previously)\s+)?terminated\b`,
  String.raw`\b(?:have|did)\s+you\s+(?:ever\s+)?resign(?:ed)?\b(?:\s+\w+){0,4}?\s+(?:in\s+lieu\s+of|instead\s+of|to\s+avoid)\b`,
].join('|'));
const TERMINATED_NOT = /\b(?:military|armed\s+forces|army|navy|air\s+force|marines?|coast\s+guard|national\s+guard|reserves?|honorabl\w*|dishonorabl\w*|schools?|college|university|lease|tenan\w*|apartment|rental)\b/;
/** 2026-12-16 (the owner: "Do you have any potential conflicts of interest or outside activities that could affect—or
 *  appear to affect— your work at (company)?"): a conflict of interest, an outside business activity or interest, a
 *  conflict with the role's duties, responsibilities or obligations ("Is there anything that could create a conflict
 *  with your duties at Acme?"), or a competing interest. A relative at the company is its own question (label.relatives,
 *  tried first). */
// 2026-12-16 (docs/SPEC-AMENDMENTS.md §65, SmartRecruiters' Xplor: "Board Memberships: Are you involved or serve on the
// board of directors or advisory board for any vendors, suppliers, or competitor companies …?", "Personal Relationships:
// Do you have any personal relationships, such as friendships, family connections, or other close associations, with
// vendors, contractors, competitors, … or conflicts of interest?", whose last words a long label loses): a seat on a
// board of a vendor, a supplier, a competitor, a customer or a client, and any close relationship with one; questions
// of one kind (CONFLICT_OF_ONE_KIND), which the profile's No answers.
const CONFLICT_OF_INTEREST = /\bconflicts?\s+of\s+interests?\b|\boutside\s+(?:business\s+)?(?:activit(?:y|ies)|interests?)\b|\bconflicts?\s+with\s+(?:your|the|their)\s+(?:\w+\s+){0,2}?(?:duties|responsibilit(?:y|ies)|obligations)\b|\bcompeting\s+(?:business\s+|financial\s+)?interests?\b|\b(?:serve|serving|sit|sitting|seat|member|involved)\b(?:\s+\w+){0,6}?\s+(?:board\s+of\s+directors|advisory\s+board)\b(?:\s+\w+){0,8}?\s+(?:vendors?|suppliers?|competitors?|customers?|clients?)\b|\bany\s+(?:\w+\s+)?(?:personal|close|familial|family)\s+(?:relationships?|associations?|connections?)\b(?:\s+\w+){0,12}?\s+with\s+(?:any\s+)?(?:\w+\s+)?(?:vendors?|suppliers?|contractors?|competitors?|customers?|clients?)\b/;
/** 2026-12-16: a conflict-of-interest question about one kind of conflict only (outside employment or consulting, a
 *  board or advisory seat, a business, financial or ownership interest, a relationship with a vendor, supplier,
 *  contractor, customer or competitor; SmartRecruiters' Xplor: "Outside Employment: Do you have any outside employment
 *  or consulting arrangements with any potential competitors …?"). The profile's answer covers every kind ("any
 *  potential conflicts of interest or outside activities"): its No answers such a question, its Yes does not say
 *  which kind (policy.ts conflictValue). Normalized words. */
export const CONFLICT_OF_ONE_KIND = /\b(?:outside\s+employment|consult\w*|board|advisory|directors?|financial|ownership|own(?:s|ed)?\s+(?:or\s+\w+\s+)?(?:any|an?|stock|shares)|stocks?|shares|equity|invest\w*|business\s+(?:dealings|interests?|relationships?)|relationships?|friendships?|associations?|vendors?|suppliers?|contractors?|customers?|clients?|competitors?)\b/;
/** 2026-12-16: the words of a question about either answer, wider than the rules that answer it (TERMINATED,
 *  CONFLICT_OF_INTEREST): a job ended by a termination, a firing, a dismissal, a discharge, being let go or laid off,
 *  being made to leave or resign, or a separation that was involuntary or for cause; a conflict of interest, a conflict
 *  with a job's duties or with an employer, a competing, business or financial interest that could compete or
 *  conflict, outside employment, moonlighting, or an outside activity or interest that could conflict with, affect or
 *  interfere with the work. Normalized words. */
const FIRED_ASKED = /\b(?:terminat(?:ed|ion)|fired(?!\s+(?:\w+\s+)?up\b)|dismiss(?:ed|al)|discharged|let\s+go(?!\s+of\b)|laid\s+off|(?:asked|forced|requested|told|pressured|made)\s+to\s+(?:leave|resign)|resign\w*\s+(?:\w+\s+){0,4}?(?:in\s+lieu\s+of|instead\s+of|to\s+avoid)|involuntar(?:y|ily)\s+(?:\w+\s+)?(?:separat|terminat|discharg|dismiss|resign|leav|depart)\w*|separat(?:ed|ion)\s+(?:\w+\s+){0,5}?for\s+cause)\b/;
/** A firing the person did ("Have you ever terminated an employee?", "Have you had to let go a team member?"), not one
 *  done to them ("been", "were", "was", "got": FIRED_TO_YOU), which FIRED_ASKED leaves out. */
const FIRED_BY_YOU = /\b(?:have|had|did)\s+you\s+(?:ever\s+)?(?:had\s+to\s+)?(?:terminated?|fired?|dismiss(?:ed)?|let\s+go)\s+(?:an?|any|the|your|someone|somebody|anyone|employees?|staff|people|direct\s+reports?|team\s+members?|contractors?|vendors?|contracts?|agreements?)\b/;
const FIRED_TO_YOU = /\b(?:been|were|was|got|gotten|get|being)\s+(?:\w+\s+){0,2}?(?:terminated|fired|dismissed|discharged|let\s+go)\b/;
const CONFLICT_ASKED = /\bconflicts?\s+of\s+interests?\b|\bconflicts?\s+with\s+(?:your|the|this|these|their|its)\s+(?:\w+\s+){0,2}?(?:duties|responsibilit(?:y|ies)|obligations?|position|job|employment|employer)\b|\bcompeting\s+(?:\w+\s+)?interests?\b|\b(?:business|financial|ownership|investment)\s+interests?\s+(?:in|with)\b|\binterests?\s+(?:that|which)\s+(?:could|may|might|would|will)\s+(?:compete|conflict)\b|\boutside\s+(?:employment|business\s+(?:activit(?:y|ies)|interests?))\b|\boutside\s+(?:activit(?:y|ies)|interests?|work|jobs?|positions?|engagements?)\b(?:\s+\w+){0,10}?\s+(?:conflict|compet|interfer|affect|impair)\w*|\bmoonlighting\b|\bsecondary\s+employment\b/;

/**
 * 2026-12-16 (the owner: "Profile should include following so that can answer for this kind of questions"; with
 * "profile info ... should be filled from profile info(not AI)"): whether a field's own words (its label or its
 * description) ask whether the person was ever fired or asked to resign, or about a conflict of interest or an outside
 * activity (FIRED_ASKED, CONFLICT_ASKED; never a military discharge, a school's or a lease's: TERMINATED_NOT). The
 * profile answers the wordings its rules read; a wording they miss, and a box that only asks for more about one ("If
 * yes, please explain"), is the person's: never TailorIT's AI's answer or draft (plan/drafts.ts inClosedContext).
 */
export function asksFiredOrConflict(spec: { label: string; description: string }): boolean {
  return [spec.label, spec.description].some((text) => {
    const words = normalize(text, 'label').key;
    const firedByYou = FIRED_BY_YOU.test(words) && !FIRED_TO_YOU.test(words);
    return (FIRED_ASKED.test(words) && !TERMINATED_NOT.test(words) && !firedByYou) || CONFLICT_ASKED.test(words);
  });
}
/** 2026-12-16 (§63): the words of a question the profile answers since the owner's screenshots of the evening, wider
 *  than the rules that answer them (CLEARANCE_CONCERN, HEALTHCARE_EXCLUSION, EXCLUSION_REINSTATED, label.lgbtq, the
 *  status at a company): an exclusion, debarment or suspension from, or ineligibility for, a health care program,
 *  Medicare or Medicaid; a reinstatement after one; a clearance, a Public Trust or a suitability determination asked
 *  with the person's background or their ability to obtain or keep one; the LGBTQ community; being, now or before, an
 *  employee, a contractor, or a contingent or temporary worker of a company. Normalized words. */
const SCREENING_OF_PROFILE = /\b(?:excluded|debarred|suspended|ineligible|exclusion|debarment)\b(?:\s+\w+){0,14}?\s+(?:health\s*care|medicare|medicaid)\b|\b(?:medicare|medicaid|health\s*care\s+programs?)\b(?:\s+\w+){0,10}?\s+(?:excluded|debarred|suspended|ineligible|exclusion|debarment)\b|\breinstated\b|\b(?:clearance|public\s+trust|suitability)\b(?:\s+\w+){0,20}?\s+(?:background|history|past|affect\w*|obtain\w*|maintain\w*|eligib\w*)\b|\b(?:background|history|past|affect\w*|obtain\w*|maintain\w*)\b(?:\s+\w+){0,20}?\s+(?:clearance|public\s+trust|suitability)\b|\blgbt\w*|\b(?:currently|ever|previously|formerly|now)\s+(?:\w+\s+){0,6}?(?:employees?|contractors?|consultants?|interns?|(?:contingent|temporary|temp|contract|seasonal|agency)\s+(?:workers?|employees?|staff))\s+(?:at|of|for|with|by)\b/;

/**
 * 2026-12-16 (§63, the owner: "you should answer them without AI ... AI will be used for only matching"): whether a
 * field's own words (its label or its description) ask a question the profile answers (asksFiredOrConflict,
 * SCREENING_OF_PROFILE). A wording the rules miss, and a box that only asks for more about one, is the person's: never
 * TailorIT's AI's answer or draft (plan/drafts.ts closedQuestion, closesOpenAnswer, inClosedContext).
 */
export function asksScreeningOfProfile(spec: { label: string; description: string }): boolean {
  return asksFiredOrConflict(spec)
    || [spec.label, spec.description].some((text) => SCREENING_OF_PROFILE.test(normalize(text, 'label').key));
}

/** 2026-12-16 (§63, the owner's "Is there anything in your background that you believe may affect your ability to
 *  successfully obtain and maintain a U.S. Government Public Trust determination?"): something in the person's
 *  background (their history, their past) that may affect a security clearance, a Public Trust or a suitability
 *  determination, or a reason they could not obtain or hold one. Normalized words. */
const CLEARANCE_CONCERN = /\b(?:anything|something|any\s+(?:issues?|reasons?|concerns?|circumstances?|information))\s+in\s+your\s+(?:personal\s+|financial\s+|criminal\s+)?(?:background|history|past)\b(?:\s+\w+){0,20}?\s+(?:clearance|public\s+trust|suitability)\b|\bany\s+reasons?\s+(?:why\s+)?you\s+(?:would|could|might|may)\s+not\s+(?:be\s+able\s+to\s+)?(?:obtain|be\s+granted|receive|get|hold|maintain|pass)\b(?:\s+\w+){0,6}?\s+(?:clearance|public\s+trust|suitability)\b/;
/** 2026-12-16 (§63, the owner's "Are you excluded, debarred or suspended from, or otherwise ineligible to participate
 *  in any Federal health care program?"): an exclusion, debarment or suspension from, or an ineligibility for, a
 *  federal (or federally funded) health care program, Medicare or Medicaid, or the OIG's exclusion list. 2026-12-17
 *  (the owner's screenshot: "Have you ever been sanctioned or excluded by the Office of the Inspector General for
 *  fraud, abuse or any other reason?", sent to TailorIT's AI to be read): excluded or sanctioned by the OIG itself.
 *  Never one that also names federal contracts or procurement (EXCLUSION_NOT_HEALTHCARE), which the profile's answer
 *  does not cover. Normalized words. */
const HEALTHCARE_EXCLUSION = /\b(?:excluded|debarred|suspended|sanctioned|ineligible)\b(?:\s+\w+){0,14}?\s+(?:federal(?:ly\s+funded)?|state|government)\s+health\s*care\s+programs?\b|\b(?:medicare|medicaid)\b(?:\s+\w+){0,10}?\s+(?:excluded|debarred|suspended|sanctioned|exclusion)\b|\b(?:excluded|debarred|suspended|sanctioned|exclusion)\b(?:\s+\w+){0,10}?\s+(?:medicare|medicaid)\b|\boig\b(?:\s+\w+){0,6}?\s+exclusions?\b|\b(?:excluded|debarred|suspended|sanctioned)\b(?:\s+\w+){0,4}?\s+(?:by|from)\s+(?:the\s+)?(?:(?:hhs|u\s?s)\s+)?(?:office\s+of\s+(?:the\s+)?inspector\s+general|oig)\b/;
const EXCLUSION_NOT_HEALTHCARE = /\b(?:procurement|nonprocurement|contracts?|contracting|contractor|sam\s+gov)\b/;
/** 2026-12-16 (§63, the owner's "Have you been reinstated after any period of exclusion, debarment, suspension or
 *  ineligibility?"): a reinstatement after an exclusion, debarment, suspension or ineligibility. */
const EXCLUSION_REINSTATED = /\breinstated\b(?:\s+\w+){0,6}?\s+(?:exclusions?|debarments?|suspensions?|ineligibility)\b/;
/** The person's certifications (s2-ahead-0 "Do you hold any industry related certifications?"); never "I certify".
 *  2026-12-17 (the owner's screenshot: "Do you currently hold, or have you ever held, a professional license or
 *  certification?", sent to TailorIT's AI to be read): a license asked together with a certification, either order;
 *  never a driver's license. */
const LICENSE = String.raw`(?<!\bdrivers?\s)licen[cs]es?`;
const CERTIFICATIONS = new RegExp(String.raw`\b(?:any|your|list|hold|have)\s+(?:(?:industry(?:\s+related)?|professional|relevant|technical|other)\s+)?certifications?\b|^(?:(?:professional|industry|relevant|technical)\s+)?certifications?(?:\s+(?:held|obtained|earned))?$|\b(?:hold|held|have|had|possess|possessed)\b(?:\s+\w+){0,5}?\s+(?:an?\s+|any\s+)?(?:(?:professional|industry|relevant|technical|valid|active|current)\s+)?(?:${LICENSE}\s+(?:or|and|and\s+or)\s+(?:an?\s+|any\s+)?(?:(?:professional|industry|relevant|technical)\s+)?certifications?|certifications?\s+(?:or|and|and\s+or)\s+(?:an?\s+|any\s+)?(?:(?:professional|state)\s+)?${LICENSE})\b`);
/** Where the person would relocate or work from (s2-ahead-0 "If so, where would you be open to relocating?",
 *  s2-lightning-0 "… select all locations you are able to work a hybrid schedule from"). */
const RELOCATION_PLACES = /\bwhere\b(?:\s+\w+){0,6}?\s+relocat\w*|\brelocat\w*\s+to\s+(?:which|what)\s+(?:locations?|cities|places|countries)\b|\b(?:select|choose|which|what)\b(?:\s+\w+){0,4}?\s+locations?\b(?:\s+\w+){0,6}?\s+(?:work|relocat\w*|commute)\b/;
/** The education written out (s2-ahead-0 "Provide All Post-Secondary Education Attained - Formatted as: College Name;
 *  Degree Obtained …"). */
const EDUCATION_SUMMARY = /\beducation\s+attained\b|^(?:please\s+)?(?:list|provide|describe)\s+(?:all\s+)?(?:of\s+)?(?:your\s+)?(?:post\s+secondary\s+|higher\s+|formal\s+)?education\b/;
/** A whole address in one box (s2-horacemann-certify-open question_20182381004 "What is your current address?",
 *  s2-ahead-0 "Primary Residence Address"; 2026-12-14, the owner's report: "Current Legal Address", "Legal Address");
 *  "Address", "Your address", a home or street address or a line stays the street's (a form with its own city and
 *  postcode boxes asks the street there). */
// 2026-12-17 (the owner's screenshot: "What is your mailing address?", sent to TailorIT's AI to be read): a mailing
// address, and one asked as a question ("What is your current address?"); where its section has its own city or
// postcode box, the street's still (plan/frame.ts streetWhereSplit).
const FULL_ADDRESS = /^(?:(?:what\s+is\s+)?your\s+)?(?:(?:current|full|complete|primary|permanent|residence|residential|legal|mailing)\s+)+address$|^(?:current\s+)?address\s+of\s+(?:current\s+)?residence$/;
/** A bracket naming a part of an address other than the whole: a line continued, a second line, a unit. */
const ADDRESS_PART_NOTE = /\b(?:cont(?:inued|d)?|line\s+(?:2|two|ii)|(?:2nd|second)\s+line|apt|apartment|suite|unit)\b/;
/** A nationality asked by country (decision 11: "Country of Origin" is the first citizenship; s2-sandtech-salary-open
 *  question_9737048101): never a birth place or a national origin, and never a yes or no about one country. */
const CITIZENSHIP_ASKED = /\bnationalit(?:y|ies)\b|\bcountr(?:y|ies)\s+of\s+(?:citizenship|nationality|origin)\b|\bcitizenship\s+countr(?:y|ies)\b|\bcountr(?:y|ies)\b(?:\s+\w+){0,4}?\s+citizen(?:ship)?s?\b|\bcitizen(?:ship)?s?\s+(?:\w+\s+){0,2}?countr(?:y|ies)\b|\bpassport\s+(?:country|nationality)\b/;
const NOT_CITIZENSHIP = /\bbirth\w*|\bborn\b|\bnational\s+origin\b/;
/** The yes/no legal questions a text box may take, as "Yes" or "No" (decision 11; categories.ts YES_NO_TEXT). */
const TYPED_YES_NO: ReadonlySet<FieldCategory> = new Set<FieldCategory>(['workAuth.authorized', 'workAuth.sponsorship',
  'workAuth.sponsorshipNow', 'workAuth.sponsorshipFuture']);
/** A yes-or-no question: an auxiliary verb leads it. */
export const YES_NO_QUESTION = /^(?:are|is|am|was|were|do|does|did|have|has|had|will|would|can|could|may|might|shall|should)\b/;
/** jr6 RULES R4 (WD-28): any text that is no yes-or-no question. */
const NOT_YES_NO = new RegExp(`^(?!${YES_NO_QUESTION.source.slice(1)})`);

/** The rules s2 core-gh adds, tried in order before §8.3's list, each on a kind its category takes. */
const S2_RULES: ReadonlyArray<{ id: string; re: RegExp; category: FieldCategory; strength: RuleStrength;
  unless?: RegExp; unlessQualifiers?: RegExp }> = [
  { id: 'label.telegram', re: /\btelegram\b/, unless: /\btelegram\s+(?:number|phone)\b/, category: 'links.telegram',
    strength: 'normal' },
  // 2026-12-17: never a whole address its bracket calls another part ("Mailing Address (continued)": the second line).
  { id: 'label.full-address', re: FULL_ADDRESS, unlessQualifiers: ADDRESS_PART_NOTE, category: 'address.full',
    strength: 'normal' },
  // s2 core-gh review (C5): working for a government contractor, vendor or client is no government service.
  // 2026-12-12: nor kin's service (KIN_NAMED: "Do you have any relatives employed by the federal government?").
  { id: 'label.government-service', re: GOVERNMENT_SERVICE,
    unless: new RegExp(`${GOVERNMENT_TRADE.source}|${KIN_NAMED.source}`),
    category: 'screening.governmentService', strength: 'strong' },
  { id: 'label.relatives', re: RELATIVES, unless: RELATIVES_NOT, category: 'screening.relatives', strength: 'strong' },
  { id: 'label.essential-functions', re: ESSENTIAL_FUNCTIONS, category: 'screening.essentialFunctions',
    strength: 'strong' },
  // 2026-12-16 (the owner: "Profile should include following so that can answer for this kind of questions").
  { id: 'label.terminated', re: TERMINATED, unless: TERMINATED_NOT, category: 'screening.terminated', strength: 'strong' },
  { id: 'label.conflict-of-interest', re: CONFLICT_OF_INTEREST, category: 'screening.conflictOfInterest',
    strength: 'strong' },
  // 2026-12-16 (§63, the owner: "you should answer them without AI. If new sample question is needed on profile info,
  // add"), before a clearance's own rule (label.clearance) reads the first.
  { id: 'label.clearance-concern', re: CLEARANCE_CONCERN, category: 'screening.clearanceConcern', strength: 'strong' },
  { id: 'label.healthcare-exclusion', re: HEALTHCARE_EXCLUSION, unless: EXCLUSION_NOT_HEALTHCARE,
    category: 'screening.healthcareExclusion', strength: 'strong' },
  { id: 'label.exclusion-reinstated', re: EXCLUSION_REINSTATED, category: 'screening.exclusionReinstated',
    strength: 'strong' },
  { id: 'label.certifications', re: CERTIFICATIONS, category: 'skills.certifications', strength: 'normal' },
  { id: 'label.relocation-places', re: RELOCATION_PLACES, category: 'preferences.relocationPlaces', strength: 'normal' },
  { id: 'label.education-summary', re: EDUCATION_SUMMARY, category: 'education.summary', strength: 'normal' },
];
/** s2 core-gh: the rules tried after §8.3's list, when none of it matched. */
const S2_LATE_RULES: typeof S2_RULES = [
  { id: 'label.skills-used', re: SKILLS_USED, category: 'skills.list', strength: 'normal' },
];
const RESTRICTIVE_RULE = { id: 'label.restrictive-agreement', strength: 'strong' } as const;
const CITIZENSHIP_RULE = { id: 'label.citizenship-country', strength: 'normal' } as const;

/** 2026-12-16 (docs/SPEC-AMENDMENTS.md §61): whether the person ties to a sanctioned place: a citizenship, a residence
 *  or a nationality ("national or resident of", "nationality"). Normalized words. */
const SANCTIONED_TIE = /\bcitizen\w*|\bresiden(?:t|ts|ce|cy)\b|\bnationals?\s+(?:of|or)\b|\bnationalit(?:y|ies)\b/;
/** Asked of the person as a yes or no, or stated by them ("are you", "do you", "is your", "whether you", "I am"). */
const SANCTIONED_ASKS = /\b(?:are|do|have)\s+you\b|\bis\s+your\b|\bwhether\s+(?:or\s+not\s+)?you\b|\bi\s+(?:am|m)\b/;
/** About sanctions or an embargo in general (OFAC: the Treasury's Office of Foreign Assets Control). */
const SANCTIONS_ASKED = /\bembargo\w*|\bsanction\w*|\bofac\b|\boffice\s+of\s+foreign\s+assets\s+control\b/;
/** A sanctioned place by name, two of which make a list of them (policy.ts SANCTIONED_NAMES reads the rest). */
const SANCTIONED_PLACES = /\bcuba\b|\biran\b|\bnorth\s+korea\b|\bdprk\b|\bsyria\b|\bsudan\b|\bcrimea\w*|\bsevastopol\b|\bdonetsk\b|\blu[hg]ansk\b/g;
/** The United States status export control asks about ("Are you a U.S. citizen, as required by U.S. export control and
 *  sanctions laws?", "a U.S. person", "a protected individual"), which the person's US status answers. */
const US_STATUS_ASKED = /\b(?:u\s*s|united\s+states|american)\s+(?:citizen\w*|nationals?|persons?|permanent\s+residen\w*|lawful\s+permanent|green\s+card)\b|\b(?:citizen|residen)\w*\s+of\s+the\s+(?:u\s*s|united\s+states)\b|\bprotected\s+(?:individual|person)s?\b/;
const SANCTIONED_RULE = { id: 'label.sanctioned-country', strength: 'strong' } as const;

/**
 * 2026-12-16 (the owner's export-control screenshot, Oracle's "This position may require access to or disclosure of
 * technologies or materials controlled by relevant United States laws and regulations including the Export
 * Administration Regulations (EAR). Are you a citizen or permanent resident of any country or region subject to an
 * embargo/sanctions order from the United States Office of Foreign Assets Control (OFAC) (including Cuba, Iran, North
 * Korea, Sudan, Syria or Crimea)?": "You should answer without AI even if user profile include these country work
 * authorization"): whether a label (its parentheticals too) asks the person, as a yes or no, whether they are a
 * citizen, national or resident of a sanctioned place: one about sanctions or an embargo in general, or a list that
 * names two sanctioned places at least (Eightfold's twilio "Please indicate whether you are either a citizen or
 * resident of any of the following countries: Cuba, Iran, North Korea, Syria or Crimea Region of Ukraine.", which owner
 * Q7-3 had left the person's). Never the United States status asked under export control (US_STATUS_ASKED), the
 * person's US status's (policy.ts workStatusValue). Answered from the profile alone (policy.ts sanctionedCountryValue).
 */
export function asksSanctionedPlace(text: string): boolean {
  if (!SANCTIONED_TIE.test(text) || !SANCTIONED_ASKS.test(text) || US_STATUS_ASKED.test(text)) return false;
  return SANCTIONS_ASKED.test(text) || (text.match(SANCTIONED_PLACES) ?? []).length >= 2;
}
const CHECK_CONSENT_RULE = { id: 'label.consent-check', strength: 'strong' } as const;

// s2 core-gh end

/** How the review narrows or widens one of the design's rules. */
interface Refinement {
  /** More wordings the rule covers. */
  also?: RegExp;
  /** jr6 RULES (SR-3): the wordings `also` covers on a field of this kind, where the kind is known (`also` stands for
   *  any kind). */
  alsoFor?: (kind: FieldKind) => RegExp;
  /** The rule applies only when this matches too; tested without a leading ask ("What is your") when `ask` is set. */
  only?: RegExp;
  ask?: boolean;
  /** jr6 RULES R3 (U-11): what the rule takes on a field of this kind, where narrower than its patterns (none: as on any
   *  kind): "Where are you currently located?" on a box of prose only as the whole question. */
  onlyFor?: (kind: FieldKind) => RegExp | undefined;
  /** Wordings the rule leaves alone. */
  unless?: RegExp;
  /** s2 core-gh review (C1): `unless` reads only the label's question sentences where the label states more after them
   *  (LabelContext.questions): a disclaimer after the question ("Candidates requiring sponsorship are not eligible.")
   *  turns nothing away. */
  unlessQuestionsOnly?: true;
  /** What a text the rule matched but `only` or `unless` turned away is instead; without it the next rule is tried. */
  otherwise?: { id: string; category: FieldCategory; strength: RuleStrength; needsUser?: NeedsUserCause };
  /** The category in place of the design's. */
  category?: (ctx: RuleCtx) => FieldCategory;
  /** The category and needsUser read the label with its parentheticals ("Do you require sponsorship (now)?"). */
  readsQualifiers?: boolean;
  /** Why nothing may answer what the rule matched, when the text says so. */
  needsUser?: (ctx: RuleCtx) => NeedsUserCause | null;
}

// jr6 RULES: the refinements' own wordings (see REFINEMENTS).
/** workday-new-2: an outside business, one doing business with the company, or its vendor, supplier, customer,
 *  subcontractor or competitor that the person works for or owns ("worked for one of our vendors", "employed by a
 *  competitor", "employee of a supplier"). jr6 fix (RULES-R4-OUTSIDE-BUSINESS-CAPACITY-LIST): never a capacity in which
 *  the person worked for the company itself ("… for any other Alphabet company as an employee, temp, vendor, contingent
 *  worker, or intern?", workday/jr6-verily-application-questions; "as a vendor"). */
const OUTSIDE_BUSINESS = /\boutside\s+(?:\w+\s+)?(?:company|companies|organi[sz]ations?|business(?:es)?|firms?|entit(?:y|ies))\b|\bdoing\s+business\s+with\b|\b(?:for|by|of|with)\s+(?:(?!as\b)\w+\s+){0,6}?(?:vendors?|suppliers?|customers?|subcontractors?|competitors?)\b/;
const SCHOOL_WORD = String.raw`(?:school|schools|university|universities|college|colleges|institution|institutions|academy)`;
/** JV-4: a school's own label ("School", "School name", "College / University", "University attended", "Name of
 *  institution", "Enter school name if not in the list above"), or which one the person attended. jr6 fix
 *  (RULES-R14-SCHOOL-ONLY-TOO-NARROW): also "Select your school", "Search for your school", "Name of the school you
 *  attended" and "Highest Level School Attended", which main read as the school. */
const SCHOOL_NOUN = new RegExp(String.raw`^(?:name\s+of\s+(?:the\s+|your\s+)?)?(?:(?:current|most\s+recent|recent|last|previous|prior|high|graduate|undergraduate|secondary|post\s+secondary|educational|education|academic|other|your|the)\s+)*${SCHOOL_WORD}(?:\s+(?:(?:or|and)\s+)?${SCHOOL_WORD})*(?:\s+(?:name|attended|of\s+study))*(?:\s+if\s+not\s+in\s+the\s+list(?:\s+above)?)?$|^(?:which|what)\s+${SCHOOL_WORD}\s+(?:did|do)\s+you\s+(?:attend|graduate\s+from|study\s+at)\b|^(?:select|choose|search\s+for|find|enter)\s+(?:your|the|a)\s+${SCHOOL_WORD}(?:\s+name)?$|^search\s+${SCHOOL_WORD}$|^name\s+of\s+(?:the\s+)?${SCHOOL_WORD}\s+(?:you\s+)?(?:attended|graduated\s+from)$|^highest\s+(?:level\s+(?:of\s+)?)?${SCHOOL_WORD}\s+attended$`);
/** JV-14: a company asking to text the person ("Can NinjaOne text you about your application?"), to contact them by
 *  text, or to send them texts; never "the text you entered". */
const SMS_WIDE = /\b(?:can|may|could|will|would|to|we|us|they)\s+(?:\w+\s+){0,2}?text\s+(?:you|me)\b|\bcontact\s+(?:you|me)\s+(?:by|via|through)\s+text\b|\bsend\s+(?:you|me)\s+(?:a\s+)?texts?\b/;
/** JV-15, JV-22, ADP-19, U-11: the name of whoever referred the person. 2026-12-13 (the survey): the referring
 *  employee's name too ("If yes, please enter the referring employee's full name"). */
// 2026-12-16 (§65, Greenhouse's BeyondTrust "If you were referred to BeyondTrust please enter their name below"): the
// referral first, the name asked after it.
const REFERRER_WIDE = /\breferred\s+(?:to|by)\b(?:\s+\w+){0,6}?\s+(?:enter|provide|list|give|type|write)\s+(?:their|the|his|her)\s+(?:full\s+)?name\b|\breferral\s+name\b|\bname\s+of\s+(?:your\s+|the\s+)?(?:referral|referrer|referring\s+(?:employee|person))\b|\bname\s+of\s+the\s+(?:employee|person)\s+who\s+referred\s+you\b|\bprovide\s+(?:their|the|his|her)\s+(?:full\s+)?name\b(?:\s+\w+){0,8}?\s+referred\b|\breferring\s+(?:employees?|persons?|team\s+members?|associates?|staff\s+members?)\s+(?:full\s+)?name\b/;
// jr6 RULES R3 (items 49 to 61).
/** icims-new-3 (GitHub's iCIMS profile "Preferred Last Name", fixtures/icims/githubinc-profile.frame-1): the last name
 *  the person goes by, a preferred or chosen one (NinjaOne's Jobvite "Chosen Last Name", fixtures/jobvite/ninjaone-step1).
 *  2026-12-13: the profile holds a preferred last name of its own (name.preferredLast), else the legal one. */
const PREFERRED_LAST_NAME = /^(?:your\s+)?(?:preferred|chosen)\s+(?:last|family)\s+name$|^(?:your\s+)?(?:preferred|chosen)\s+surname$/;
/** icims-new-3's neighbour (NinjaOne's "Chosen First Name"): a chosen first name is the preferred one. */
const CHOSEN_FIRST_NAME = /^chosen\s+(?:first\s+)?name$/;
/** 2026-12-13 (the survey: "Town/City", "City/Town", "City or Town"): a town or a city, asked together. */
const TOWN_OR_CITY = /^(?:(?:your|current|home)\s+)?(?:town\s+(?:or\s+)?city|city\s+(?:or\s+)?town|(?:town|city)\s+(?:or\s+)?(?:suburb|village)|(?:suburb|village)\s+(?:or\s+)?(?:town|city))$/;
/** ADP-4 (ADP's "State / Territory", fixtures/adp/personal): a territory, a state or a province or territory. */
// 2026-12-16 (§65, ClearCompany's "State or Province" over the states): a state, a province or a region joined by "or".
const REGION_TERRITORY = /^(?:(?:state|province)\s+(?:or\s+)?)*territory$|^(?:state|province|region)\s+or\s+(?:state|province|region)$/;
/** ADP-8 (ADP's "If an offer is presented, how soon can you start?"), WD-27 (Workday's Parsons "When could you
 *  start?"): when the person could start, asked so. */
// jr7 RULES-7 (WD7-12, Workday's republic "If hired, when can you begin work?", snapshot7 workday2): or begin.
const START_WHEN = /\bhow\s+soon\s+(?:can|could|would|will)\s+you\s+(?:be\s+(?:able|available)\s+to\s+)?(?:start|begin)\b|\bwhen\s+(?:could|can|would|will)\s+you\s+(?:be\s+(?:able|available)\s+to\s+)?(?:start|begin)\b/;
/** The job or its company as a referral-source question names it ("this position", "the job posting", "us"). */
const THE_JOB = String.raw`(?:us|(?:this|the|our|that|these)\s+(?:\w+\s+){0,2}?(?:jobs?|roles?|positions?|openings?|postings?|opportunit(?:y|ies)|vacanc(?:y|ies)|listings?|adverts?|advertisements?|ads?|careers?|company|organi[sz]ation|employer|team|requisitions?))`;
/** SR-7 (Xplor's SmartRecruiters "How did you first hear about this opportunity?", fixtures/smartrecruiters/
 *  xplor-screening): how the person first, initially or originally heard. 2026-12-14 (cross-check): as TailorIT's
 *  Prepare reads it (REFERRAL_SOURCE), how the person heard of anything but their own ("How did you hear about us?",
 *  "... about Stripe?"), learned of, found, saw or came across only the job or its company ("How did you first learn
 *  about Affirm as an employer?", "Where did you find this job posting?"), the source of the application, or "Source"
 *  alone; never how they learned a skill or found their last job ("How did you learn to code?", "How did you find your
 *  last job?", "How did you learn about Kubernetes?"). */
const REFERRAL_ABOUT = new RegExp([
  String.raw`\b(?:how|where)\s+(?:did\s+)?you\s+(?:(?:first|initially|originally)\s+)?(?:hear|heard|find\s+out|found\s+out)\s+(?:about|of)\b(?!\s+(?:your|my|yourself)\b)`,
  String.raw`\b(?:how|where)\s+(?:did\s+)?you\s+(?:(?:first|initially|originally)\s+)?(?:learn|learned|learnt)\s+(?:about|of)\s+(?:${THE_JOB}\b|(?:\w+\s+){1,3}?as\s+an?\s+(?:employer|company|place\s+to\s+work)\b)`,
  String.raw`\b(?:how|where)\s+(?:did\s+)?you\s+(?:(?:first|initially|originally)\s+)?(?:find|found|see|saw|discover|discovered|come\s+across|came\s+across|locate|located|encounter)\s+${THE_JOB}\b`,
  String.raw`\bsource\s+of\s+(?:your\s+)?application\b|\breferral\s+source\b|^(?:application\s+|candidate\s+)?source$`,
].join('|'));
/** UKGR-16: "Referral" (or "Referral Type") on a list too. */
const REFERRAL_LIST = new RegExp(`${REFERRAL_ABOUT.source}|^referral(?:\\s+type)?$`);
/** U-11 (UltiPro's "Where are you currently located?" as a box of prose, fixtures/ultipro/application): on a textarea,
 *  only the whole question of where the person is. */
export const LOCATION_WHOLE = /^(?:(?:what\s+is\s+)?your\s+)?(?:current\s+)?location$|^where\s+are\s+you\s+(?:currently\s+|presently\s+)?(?:located|based)(?:\s+(?:now|today|currently))?$|^where\s+do\s+you\s+(?:currently\s+)?(?:live|reside)$/;
// jr6 RULES end

// ── jr7 RULES-7 (FIX7PLAN §6.3 R1): the refinements' own wordings, each from the owner's snapshot7 ──────────────────

/** ICIMS7-06: an attestation's words, which a skills list never holds (label.consent-certify's: "I (hereby) certify",
 *  "true and complete/accurate", "to the best of my knowledge", "attest"). */
// jr7 RULES-7 R2 (WD7-11, Workday's republic "Please list any job related military experience or skills", snapshot7
// workday2): nor a military, veteran or armed-forces question.
const SKILLS_NOT = /\bi\s+(?:hereby\s+)?certify\b|\btrue\s+and\s+(?:complete|accurate)\b|\bto\s+the\s+best\s+of\s+my\s+knowledge\b|\battest\b|\bmilitary\b|\bveterans?\b|\barmed\s+forces\b/;
/** 2026-12-17 (review of section 73: "Are you willing to undergo a criminal record check?" was answered No from the
 *  person's "never convicted", which tells the employer they refuse; "Are you willing to undergo pre-employment checks,
 *  including a police check?" named no background check): a criminal record or history check, a police check or
 *  clearance (Australia, New Zealand, Canada) and a DBS check (the UK), each a background check as the person reads
 *  their answer to one (AGREEMENT_WORDS.backgroundCheck).
 *  2026-12-17 (review of section 73, round 2: "Will you consent to a criminal history record check?", "Do you agree to
 *  a check of your criminal record?", "I authorize the company to obtain my criminal history record." were still
 *  answered No from "never convicted"): the US's criminal history record check and its record information, a criminal
 *  conviction check, a criminal record and judicial matters check, a check of the record, the record checked, and the
 *  record obtained. */
const CRIMINAL_RECORD_CHECK = [
  String.raw`\bcriminal\s+(?:history\s+)?records?\s+(?:checks?|search\w*|screen\w*|reports?|verifications?|information)\b`,
  String.raw`\bcriminal\s+(?:history|convictions?)\s+(?:checks?|search\w*|screen\w*|reports?|verifications?)\b`,
  String.raw`\bcriminal\s+records?\s+and\s+(?:\w+\s+){1,2}?checks?\b`,
  String.raw`\bchecks?\s+(?:of|on|into)\s+(?:my|your)\s+criminal\s+(?:records?|history|background)\b`,
  String.raw`\bcheck(?:ing|ed)\s+(?:my|your)\s+criminal\s+(?:records?|history)\b`,
  String.raw`\b(?:my|your)\s+criminal\s+(?:records?|history)\s+(?:be\s+|being\s+)?checked\b`,
  String.raw`\bobtain\w*\s+(?:a\s+cop(?:y|ies)\s+of\s+)?(?:my|your)\s+criminal\s+(?:history|records?)\b`,
  String.raw`\bpolice\s+(?:checks?|clearances?|record\s+checks?|certificates?)\b|\bdbs\s+checks?\b`,
].join('|');
/** 2026-12-17 (review of section 73, round 2): conviction words that ask about the person's record, never the name of
 *  a check ("a criminal conviction check"). */
const CONVICTION_ASKED = String.raw`\b(?:convicted|convictions?|felon\w*|pleaded|pled|charged|arrest\w*|guilty|misdemeanou?rs?|offen[cs]es?)\b(?!\s+(?:checks?|search\w*|screen\w*|reports?|verifications?)\b)`;
/** ICIMS7-07 (careers-quartzbenefits' Q47 "… contingent upon successful completion of a pre-employment criminal
 *  background check. Are you willing to submit to a pre-employment background check if offered a position?", snapshot7
 *  icims3): a willingness or a consent to undergo a (criminal) background check, with no conviction asked about.
 *  2026-12-17 (review of section 73): or to undergo or submit to a criminal record check, a police check or a DBS check
 *  (CRIMINAL_RECORD_CHECK), so the conviction answer never answers a willingness to undergo one. 2026-12-17 (review of
 *  section 73, round 2): a conviction named only as a check asks none (CONVICTION_ASKED). */
const WILLING_CHECK = new RegExp(String.raw`^(?!.*${CONVICTION_ASKED}).*\b(?:willing|consent\w*|agree\w*|authori[sz]\w*|undergo\w*|submit\w*)\b(?:\s+\w+){0,8}?\s+(?:(?:criminal\s+)?background\s+(?:checks?|screenings?|investigations?)\b|${CRIMINAL_RECORD_CHECK})`);
/** 2026-12-17 (review of section 73, round 2: "Do you have a clear criminal record check?", "Can you pass a criminal
 *  record check?" were answered No from "never convicted", a fact about a check the person never stated): a criminal
 *  record, police or DBS check held, passed, provided or obtained. */
const HELD_CHECK = /\b(?:have|has|hold|holds|pass|passing|possess|provide|providing|obtain|obtaining)\s+(?:(?:a|an|your|the|any)\s+)?(?:\w+\s+){0,2}?(?:criminal\s+(?:history\s+)?(?:records?|history|background|convictions?)|police|dbs)\s+(?:checks?|certificates?|clearances?|screen\w*|reports?)\b/;
/** The conviction asked as a fact ("Have you ever been convicted …?", "Do you have any criminal convictions?"). */
const CONVICTION_FACT = String.raw`\b(?:have|had|were)\s+you\s+(?:ever\s+)?(?:been\s+)?(?:convicted|pleaded|pled|charged|arrested|found\s+guilty)\b|\bdo\s+you\s+have\s+(?:a|any)\s+(?:criminal\s+)?(?:convictions?|records?)\b`;
/** 2026-12-17 (review of section 73, round 2: "Do you agree to a criminal background check and to disclose any criminal
 *  convictions?", and ICIMS7-07's "Are you willing to disclose any criminal convictions in a background check?", were
 *  answered No from "never convicted", which says the person would not disclose them): a willingness, a consent or a
 *  promise to disclose or report convictions or the criminal record, beside no conviction asked as a fact. */
const CONVICTIONS_DISCLOSED = new RegExp(String.raw`^(?!.*(?:${CONVICTION_FACT})).*\b(?:willing\w*|agree\w*|consent\w*|commit\w*|undertak\w*|promis\w*|prepared|able|ready|acknowledg\w*|understand\w*)\b(?:\s+\w+){0,10}?\s+(?:to|must|will|shall)\s+(?:\w+\s+)?(?:disclos|report|declar|list|reveal|notify)\w*\s+(?:\w+\s+){0,3}?(?:convictions?|offen[cs]es?|criminal\s+(?:records?|history|charges?|background))\b`);
/** Whether label.criminal's text asks no conviction of the person: a check held or passed (HELD_CHECK), or
 *  convictions they would disclose (CONVICTIONS_DISCLOSED). The conviction answer never answers it, nor a consent or a
 *  pre-approval: it is the person's (needsUser 'sensitive-topic'). */
const asksNoConviction = (text: string): boolean => HELD_CHECK.test(text) || CONVICTIONS_DISCLOSED.test(text);
/** J7-GH-1: "zip" that is no postal code: inside a yes-or-no question, or the name of an organisation after a
 *  preposition ("support from Zip", "work at Zip", "hear about Zip"), never "Zip code" or "Zip+4". */
const POSTAL_NOT = new RegExp(String.raw`${YES_NO_QUESTION.source}|\b(?:at|for|with|from|about|join(?:ing)?|to|by)\s+zip\b(?!\s*(?:code|postal|\+))`);
/** RBP7-07, UKGR-18: a name typed as the person's signature: by typing it (to acknowledge), typed to confirm, sign,
 *  acknowledge or certify, or typed as a signature. A bare "Please type your full name." stays a name box (ADP's
 *  e-signature is one only by its "electronic signature" suffix: adapters/adp adp-4). */
const TYPED_NAME_SIGNATURE = /\btyping\s+(?:in\s+)?your\s+(?:full\s+)?(?:legal\s+)?name\b|\btype\s+(?:in\s+)?your\s+(?:full\s+)?(?:legal\s+)?name\s+(?:to\s+(?:confirm|sign|acknowledge|certify|attest|agree)|as\s+(?:your\s+)?(?:electronic\s+)?signature|below\s+to\s+(?:confirm|sign|acknowledge|certify|attest|agree))\b|\bfull\s+(?:legal\s+)?name\s+to\s+(?:confirm|sign)\b/;
/** 2026-12-09 (D5, the adp-esign study's FX6: ADP's "Yes, I agree to sign electronically."): wording that signs
 *  electronically, as normalizeLabel writes it ("sign electronically", "electronically signed", "e sign",
 *  "esignature"); "electronic signature" is the signature rule's own word already. */
const E_SIGN = /\bsign(?:ed|ing|s)?\s+(?:(?:this|the|my|it|documents?|forms?|attestation|application)\s+){0,2}electronically\b|\belectronically\s+sign\w*|\be\s?sign(?:ed|ing|s|ature|atures)?\b|\besignatures?\b/;
/** D5: on a box of text, e-sign wording asks for the signature itself (a box or a radio is consentEntries'). */
const TYPED_OR_E_SIGNATURE = new RegExp(`${TYPED_NAME_SIGNATURE.source}|${E_SIGN.source}`);
/** UKGR-16: the single-choice kinds a bare "Referral" is the source on. */
const CHOICE_KINDS: ReadonlySet<FieldKind> = new Set<FieldKind>(['select', 'radio', 'combobox']);
/** UKGR-18: a signature's prompt with the name it shows, to its end ("please type your full name to confirm <name>"). */
const SIGNATURE_PROMPT = /\b(?:please\s+)?typ(?:e|ing)\s+(?:in\s+)?your\s+(?:full\s+)?(?:legal\s+)?name\s+to\s+(?:confirm|sign)(?:\s+\w+){0,4}\s*$/;
/** jr7 RULES-7 R4 (RBP7-07): whether normalized text asks for the person's name typed as their signature
 *  (TYPED_NAME_SIGNATURE: by typing it, typed to confirm or sign, or as a signature), never a bare mention of a name. */
export function asksNameTypedAsSignature(text: string): boolean {
  return TYPED_NAME_SIGNATURE.test(text);
}
/** DF7-V3: the application's own candidate acknowledgement ("I agree to the Candidate Acknowledgement"). */
const CANDIDATE_ACKNOWLEDGEMENT = /\b(?:candidate|applicant)\s+acknowledge?ments?\b/;
/** UP7-08: a certification that the information is truthful (and complete, and accurate). */
const CERTIFY_WIDE = /\btruthful\s+(?:and\s+)?(?:complete|accurate|correct)\b|\b(?:complete|accurate|correct)\s+and\s+truthful\b|\btrue\s+(?:complete|correct)\s+and\s+(?:accurate|complete|correct)\b/;
/** UP7-08 (UltiPro's "If offered employment by <employer>, would you be legally eligible in the United States to begin
 *  employment immediately?", snapshot7 ultipro1): legally eligible to begin, start or take up employment. */
const ELIGIBLE_TO_BEGIN = /\b(?:legally|lawfully)\s+eligible\b(?:\s+\w+){0,5}?\s+to\s+(?:begin|start|commence|take\s+up|accept)\s+(?:employment|work)\b/;
/** 2026-12-15 (the owner's screenshot, a Greenhouse select: "Do you have unlimited and unrestricted authorization to work
 *  in the United States (or, if the position is not based in the United States., do you have unlimited and unrestricted
 *  authorization to work in the country where the position is located)?", left unanswered): the noun, authorization to
 *  (legally) work. Only the verb's form ("authorized to work") was read, so the fallback handed it to the person as a
 *  sensitive topic. */
const AUTHORIZATION_TO_WORK = /\bauthori[sz]ation\s+to\s+(?:legally\s+|lawfully\s+)?work\b/;
/** 2026-12-17 (the owner's screenshot: "If hired, can you provide proof of eligibility?", left as a sensitive topic):
 *  proof of the eligibility asked of every hire (the I-9's documents), to work or for employment where it says so;
 *  never more after it ("proof of eligibility for veterans' preference"), and never the age's (UNDER_AGE_ASKED). */
const PROOF_OF_ELIGIBILITY = /\b(?:provide|furnish|submit|show|present|produce)\s+(?:\w+\s+){0,2}?(?:proof|evidence|documentation|documents?)\s+of\s+(?:your\s+)?(?:(?:legal|employment|work)\s+)?eligibility(?:\s+(?:to\s+(?:legally\s+)?work|for\s+employment|to\s+be\s+employed)(?:\s+in\s+(?:the\s+)?\w+(?:\s+\w+){0,2})?)?$/;
/** 2026-12-17: a question asked only of someone under the age of 18, the age's (screening.over18). */
const UNDER_AGE_ASKED = /\bunder\s+(?:the\s+age\s+of\s+)?(?:18|eighteen)\b|\bminors?\b/;
/** 2026-12-16 (the owner's screenshot, an Ashby radio: "Which best describes your work eligibility?", handed to the
 *  person as a sensitive topic): eligibility to work, the noun ("work eligibility", "employment eligibility", "eligibility
 *  to work"), as authorization's (AUTHORIZATION_TO_WORK); never the employer's verification of it ("Employment
 *  Eligibility Verification", "… will verify your employment eligibility"), which asks no right of the person; nor beside
 *  a citizenship (JazzHR's "What's your citizenship / employment eligibility?", jr6 RULES JZ-7: which status). */
const WORK_ELIGIBILITY = /(?<!\bcitizen\w*\b.*)(?:(?<!\bverif\w*\s+(?:\w+\s+){0,2})\b(?:work|employment)\s+eligibility\b(?!\s+verif)|\beligibility\s+(?:for\s+(?:employment|work)\b|to\s+(?:be\s+)?(?:legally\s+|lawfully\s+)?(?:work|employed|hired)\b))(?!.*\bcitizen)/;
/** 2026-12-16 (the owner's screenshots, Regions on Workday: "Do you currently require Regions' sponsorship or need
 *  Regions' assistance to obtain or maintain authorization to work legally in the United States? …" and its "In the
 *  future, will you require …", both handed to the person): the right to work as the thing to obtain, keep or extend
 *  ("assistance to obtain or maintain authorization to work", "sponsorship for authorization to work", "sponsorship to
 *  remain authorized to work") is what the need is for, never a second question of whether it is held, which the
 *  combined rule (label.authorization-and-sponsorship, read before it as a lookbehind) joins to the need. */
const RIGHT_SOUGHT = String.raw`\b(?:(?:obtain|maintain|secur|keep|retain|acquir|extend|renew|continu|gain|get)\w*|apply(?:ing)?\s+for|for|to\s+(?:be|become|remain|stay))(?:\s+(?:or|and)\s+\w+)?(?:\s+(?:your|the|a|an|their|my|legal|lawful|valid|continued|ongoing|proper|necessary|required))*\s+`;

/** jr7 RULES-7 R3: a box that states the person has no middle name. */
const NO_MIDDLE_NAME = /^i\s+(?:do\s+not|dont|have\s+no)\s+(?:have\s+)?(?:a\s+)?(?:legal\s+)?middle\s+(?:name|initial)$|^no\s+(?:legal\s+)?middle\s+(?:name|initial)$/;
const NO_MIDDLE_NAME_RULE = { id: 'label.no-middle-name', strength: 'strong' } as const;

// jr7 RULES-7 R2: the fields of a job's or a school's entry the rules missed.
/** jr7-O4 (Oracle's tile editor "Employer City", "Employer Country", snapshot7 oraclecloud1): the employer's place, the
 *  entry's, never the home address. */
const EMPLOYER_PLACE = /^(?:employer|company|job|work)\s+(city|state|region|province|country)$/;
/** 2026-12-11 (the owner: "Company website on every role, location"): the employer's location ("Employer Location") is
 *  the job entry's place; its address, street address, address line, zip or postal code ("Company Address", "Company
 *  Zip") an entry detail the profile does not hold, left empty, never the place nor the person's own (the owner: "if
 *  address 2 or other profile details is not mentioned in the profile, you don't need to write this"; an employment
 *  row reads it so too, shared/engine-rows.ts EXPERIENCE_CATEGORIES). Captured: location. 2026-12-15 (the owner: "When
 *  each roles on work experience ask for address, city, state, They should be fetched from profile info. If user
 *  profile doesn't include them, you should leave them for user"): its address, street address or first address line
 *  is the role's address (`experience.address`, captured second); a second line, a zip or a postal code is still left. */
const EMPLOYER_ADDRESS = /^(?:employer|company|job|work)(?:\s?s)?\s+(?:(location)|(address|street\s+address|address\s+line(?:\s+1)?)|address\s+line\s+\d|zip(?:\s+code)?|postal\s+code|post\s?code)$/;
/** 2026-12-11: in a job's entry, the job's pay ("Starting Salary", "Ending Salary", "Hourly Rate", "Pay Rate"): an
 *  entry detail the profile does not hold, never the pay the person expects (`salary.expected`) nor an AI's figure. */
const ENTRY_PAY = /\b(?:salary|salaries|wages?|pay|pay\s+rate|hourly\s+rate|rate\s+of\s+pay|compensation|earnings)\b/;
const PAY_WANTED = /\b(?:desired|expected|expectations?|requirements?|requested|target|wish|want)\b/;
/** 2026-12-11 (the owner's Paylocity report: its work history's "Company Website" was written with the company's
 *  name): the employer's own website, address on the web, email, phone or fax ("Company Website", "Employer Phone
 *  Number", "Previous employer's email"), never the person's (their website, phone or email): its website and phone
 *  the job entry's (employerContactCategory), its email or fax an entry detail. Not "Business Phone" or "Work Email",
 *  the person's own. */
const EMPLOYER_CONTACT = new RegExp(String.raw`^(?:${WHEN}\s+)?(?:company|employer|organi[sz]ation|firm|agency)(?:\s?s)?\s+(web\s?site|web\s+address|url|home\s?page|e\s?mail(?:\s+address)?|(?:tele)?phone(?:\s+(?:number|no|num))?|fax(?:\s+(?:number|no|num))?)\b`);
/** The same employer's website named after the word for it ("Website of your current employer"): never the person's. */
const EMPLOYER_SITE_AFTER = /\b(?:web\s?site|url|home\s?page)\s+(?:of|for)\s+(?:the\s+|your\s+|this\s+)?(?:(?:current|previous|prior|past|last|former|most\s+recent)\s+)?(?:company|employer|organi[sz]ation|firm|agency)\b/;
/** UKGR-15 (UKG Ready's work editor "Job title #1", snapshot7 secure7.saashr): a job title numbered by its entry. */
const NUMBERED_TITLE = /^(?:job\s+|position\s+)?title\s+\d{1,2}$/;
/** UKGR-15 (UKG Ready's work editor "Present"): the entry is the current job. */
const PRESENT_JOB = /^(?:present|current|to\s+present|until\s+present|still\s+(?:employed|working)(?:\s+here)?)$/;
/** DF7-11 (Dayforce's education record "Not Completed", snapshot7 dayforce1; Jobright reads `input[id*="notCompleted"]`
 *  as the education's isCurrent: cited): the school entry is not finished yet. */
export const NOT_COMPLETED = /^(?:not\s+(?:yet\s+)?(?:completed|complete|finished)|incomplete|in\s+progress|still\s+in\s+progress)$/;
/** 2026-12-16 (§65, Paycom's "Current Employer" in each job, a Yes and a No): whether the job is held now. */
const CURRENT_EMPLOYER = /^(?:(?:is\s+this\s+)?(?:your\s+)?(?:current|present)\s+(?:employer|job|position|employment)|currently\s+(?:employed|working)(?:\s+here)?|(?:still\s+)?(?:employed|working)\s+here)$/;
/** 2026-12-16 (§65): a school entry's type ("Institution Type", "Type") and its status ("Status"). */
const SCHOOL_KIND_LABEL = /^(?:(?:institution|school|college|educational\s+institution|education)\s+)?type$|^type\s+of\s+(?:institution|school|education)$/;
const STUDY_STATUS_LABEL = /^(?:(?:degree|education|educational|graduation|completion|enrollment|school)\s+)?status$/;
/** 2026-12-16 (§65, Paycom's "Currently Enrolled" in each school, a Yes and a No): whether the school is attended now. */
const ENROLLED_NOW = /^(?:(?:are\s+you\s+)?(?:currently|still)\s+(?:enrolled|attending|studying)(?:\s+here)?|(?:current|still\s+a)\s+student)$/;
/** DF7-11 (Dayforce's employment record "Division / Dept."): an entry's department: no profile answer, and no AI's to
 *  invent. */
const ENTRY_DEPARTMENT = /^(?:division|department|dept|business\s+unit)(?:\s+(?:or\s+|and\s+)?(?:division|department|dept))*(?:\s+name)?$/;
/** DF7-11 (Dayforce's "Reason For Leaving?"); 2026-12-11 (the owner's "basic information"): why the person left a job
 *  ("Reason for Leaving", "Reason for leaving this position", "Why did you leave?", "Leaving reason"), in any section:
 *  the entry's reasonForLeaving (values.ts), else the person's (2026-12-16: never TailorIT's AI's guess any more,
 *  categories.ts PROFILE_INFO_CATEGORIES). */
const REASON_FOR_LEAVING = /^(?:(?:your|the)\s+)?(?:reasons?\s+(?:for|of)\s+(?:leaving|departure|separation)|why\s+did\s+you\s+leave|leaving\s+reason)(?:\s+(?:(?:this|that|the|your)\s+)?(?:(?:current|previous|prior|last|former)\s+)?(?:job|position|role|employer|company|employment|organi[sz]ation))?$/;
/** 2026-12-11: in a job's entry, the employer's own phone or website by its one word ("Phone", "Phone Number",
 *  "Website"): an entry's contact is never the person's own (values.ts OWN_CONTACT_CATEGORIES). */
const ENTRY_PHONE = /^(?:(?:tele)?phone|(?:tele)?phone\s+(?:number|no|num)|contact\s+(?:phone|number|telephone))$/;
const ENTRY_WEBSITE = /^(?:web\s?site|web\s+address|url|home\s?page)$/;
const ENTRY_FIELD_RULE = { id: 'label.entry-field', strength: 'normal' } as const;

/** 2026-12-11 (the owner's "basic information"): the person's supervisor at a job, by their own label ("Supervisor",
 *  "Supervisor's Name", "Manager Name", "Supervisor Title", "Supervisor Phone Number", "Email of your supervisor"):
 *  the part asked, captured (after the supervisor, or before "of"). Never a hiring manager or a recruiter. */
const SUPERVISOR_WORD = String.raw`(?:(?:your|immediate|direct|reporting|current|previous|former|last|job)\s+)*(?:supervisors?|managers?)(?:\s+(?:or\s+|and\s+)?(?:supervisors?|managers?))?`;
const SUPERVISOR_PARTS = String.raw`(full\s+name|first\s+name|last\s+name|name|job\s+title|title|position|(?:tele)?phone(?:\s+(?:number|no|num))?|contact\s+(?:number|phone)|e\s?mail(?:\s+address)?)`;
const SUPERVISOR_FIELD = new RegExp(String.raw`^${SUPERVISOR_WORD}(?:\s+${SUPERVISOR_PARTS})?$|^${SUPERVISOR_PARTS}\s+of\s+(?:your\s+|the\s+)?${SUPERVISOR_WORD}$`);
/** 2026-12-11: whether an employer may be contacted ("May we contact your current employer?", "OK to contact this
 *  employer?", "May we contact your supervisor?", "Contact employer?"), never a consent to contact the person. */
// 2026-12-16 (the owner: "May MeridianLink contact your CURRENT or MOST RECENT employer? This question will be matched
// to `May we contact this employer?` answer of employer details on last position"): two times joined ("current or most
// recent", "current/most recent", which normalizing reads "current most recent"), and the company asking in place of
// "we" (one to four words, never "you" or "I"); values.ts
// employerDetailEntry takes the current job, else the most recent.
const CONTACT_WHEN = String.raw`(?:current|present|previous|prior|former|past|last|latest|most\s+recent)`;
const CONTACT_TARGET = String.raw`(?:(?:your|this|the|that)\s+)?(?:${CONTACT_WHEN}(?:(?:\s+(?:and\s+)?or)?\s+${CONTACT_WHEN})?\s+)?(?:employers?|supervisors?|managers?|company|organi[sz]ation)`;
const CONTACT_ASKER = String.raw`(?:we|(?!(?:you|i)\b)[a-z0-9]+(?:\s+(?!contact\b)[a-z0-9]+){0,3})`;
const MAY_CONTACT = new RegExp(String.raw`\b(?:may|can|could)\s+${CONTACT_ASKER}\s+contact\s+${CONTACT_TARGET}\b|\b(?:ok(?:ay)?|permission)\s+to\s+contact\s+${CONTACT_TARGET}\b|^(?:may\s+)?contact\s+(?:this\s+|current\s+|previous\s+)?(?:employer|supervisor|manager)$`);
/** 2026-12-11 (Paylocity's employment row: "May We Contact for Reference?"): in a job's entry, a may-we-contact that
 *  names no one, the entry's employer. */
// 2026-12-16 (§65, Paycom's "Can Contact" in each job): may or can be contacted, in two words.
const MAY_CONTACT_IN_JOB = /^(?:(?:may|can|could)\s+we\s+contact|(?:ok(?:ay)?|permission)\s+to\s+contact)(?:\s+(?:them|for\s+(?:a\s+)?references?|as\s+(?:a\s+)?references?))?$|^(?:may|can|ok(?:ay)?\s+to)\s+contact$/;

/** 2026-12-11: a supervisor's field's category, by the part it asks for: a bare "Supervisor" names the supervisor only
 *  in a job's entry (`job`) or as "your", "immediate", "direct" or "reporting" supervisor. Null for any other text. */
function supervisorCategory(text: string, job: boolean): FieldCategory | null {
  const found = SUPERVISOR_FIELD.exec(text);
  if (found === null) return null;
  const part = found[1] ?? found[2];
  if (part === undefined) return job || /^(?:your|immediate|direct|reporting)\b/.test(text) ? 'experience.supervisorName' : null;
  if (/name$/.test(part)) return 'experience.supervisorName';
  if (/title|position/.test(part)) return 'experience.supervisorTitle';
  return /mail/.test(part) ? 'experience.supervisorEmail' : 'experience.supervisorPhone';
}

/** 2026-12-11 (the owner: "Company website on every role"): what an employer's contact field asks for: its website
 *  or phone, the job entry's (the profile's; outside an entry the most recent job's); its email or fax an entry
 *  detail no profile value or AI fills. Null for any other text. */
function employerContactCategory(text: string): FieldCategory | null {
  if (EMPLOYER_SITE_AFTER.test(text)) return 'experience.website';
  const what = EMPLOYER_CONTACT.exec(text)?.[1];
  if (what === undefined) return null;
  if (/^(?:web|url|home)/.test(what)) return 'experience.website';
  return /phone/.test(what) ? 'experience.phone' : 'experience.detail';
}

/**
 * jr7 RULES-7 R2 (jr7-O4, UKGR-15, DF7-11, ICIMS7-08): an entry's own field: the employer's city or country (any
 * section); in a job's entry (its block, or a section the adapter names "experience") its duties as its description, a
 * numbered job title, "Present" as its current flag, and its department or an optional reason for leaving as an
 * entry detail no profile value or AI fills (`experience.detail`); in a school's entry "Not Completed" as its
 * in-progress flag. 2026-12-11: the employer's website and phone (EMPLOYER_CONTACT, any section; by their one word in
 * a job's entry) as the entry's, its email or fax as an entry detail; why the person left a job (any section). Null
 * for any other field.
 */
function entryFieldHit(text: string, section: SectionKind, kind: FieldKind, context: LabelContext): LabelRuleHit | null {
  const place = EMPLOYER_PLACE.exec(text)?.[1];
  if (place !== undefined) {
    const category: FieldCategory = place === 'city' ? 'experience.city'
      : place === 'country' ? 'experience.country' : 'experience.region';
    return kindAllowed(category, kind) ? hitOf(ENTRY_FIELD_RULE, category) : null;
  }
  const address = EMPLOYER_ADDRESS.exec(text);
  if (address !== null) {
    const category: FieldCategory = address[1] !== undefined ? 'experience.location'
      : address[2] !== undefined ? 'experience.address' : 'experience.detail';
    return kindAllowed(category, kind) ? hitOf(ENTRY_FIELD_RULE, category) : null;
  }
  // 2026-12-11 (the owner's Paylocity report, then "Company website on every role"): the employer's website and phone
  // are the job entry's; its email or fax is left, never guessed.
  const contact = employerContactCategory(text);
  if (contact !== null && kindAllowed(contact, kind)) return hitOf(ENTRY_FIELD_RULE, contact);
  // 2026-12-11: why the person left a job, in any section (the most recent job's outside an entry).
  if (REASON_FOR_LEAVING.test(text) && kindAllowed('experience.reasonForLeaving', kind)) {
    return hitOf(ENTRY_FIELD_RULE, 'experience.reasonForLeaving');
  }
  const job = section === 'experience' && (context.block !== undefined || context.entry === 'experience');
  // 2026-12-11: the person's supervisor at the job, and whether the employer may be contacted.
  const supervisor = supervisorCategory(text, job);
  if (supervisor !== null && kindAllowed(supervisor, kind)) return hitOf(ENTRY_FIELD_RULE, supervisor);
  if (MAY_CONTACT.test(text) && kindAllowed('experience.mayContact', kind)) {
    return hitOf(ENTRY_FIELD_RULE, 'experience.mayContact');
  }
  const school = section === 'education' && (context.block !== undefined || context.entry === 'education');
  const hits: Array<[boolean, FieldCategory]> = [
    [job && EXPERIENCE_DESCRIPTION.test(text), 'experience.description'],
    [job && NUMBERED_TITLE.test(text), 'experience.title'],
    [job && kind === 'checkbox' && PRESENT_JOB.test(text), 'experience.current'],
    [job && ENTRY_DEPARTMENT.test(text), 'experience.detail'],
    [job && MAY_CONTACT_IN_JOB.test(text), 'experience.mayContact'],
    [job && ENTRY_PAY.test(text) && !PAY_WANTED.test(text), 'experience.detail'],
    // 2026-12-11: the employer's phone or website by its one word, in a job's entry.
    [job && ENTRY_PHONE.test(text), 'experience.phone'],
    [job && ENTRY_WEBSITE.test(text), 'experience.website'],
    [school && kind === 'checkbox' && NOT_COMPLETED.test(text), 'education.current'],
    // 2026-12-16 (§65, Paycom's "Current Employer" and "Currently Enrolled" in each entry, a Yes and a No): the job
    // held now, the school attended now.
    [job && context.yesNoOptions === true && CURRENT_EMPLOYER.test(text), 'experience.current'],
    [school && context.yesNoOptions === true && ENROLLED_NOW.test(text), 'education.current'],
    // 2026-12-16 (§65, Paycom's "Institution Type", UKG Ready's "Type" and "Status" in each school): the degree's (or
    // the kind of school's, by the list: values.ts schoolKindValue) and the graduation's (or the study's status).
    [school && SCHOOL_KIND_LABEL.test(text), 'education.degree'],
    [school && STUDY_STATUS_LABEL.test(text), 'education.graduated'],
  ];
  const found = hits.find(([matched, category]) => matched && kindAllowed(category, kind));
  if (found !== undefined) return hitOf(ENTRY_FIELD_RULE, found[1]);
  // ICIMS7-14 (arc-onesolutions' optional "License/Certification Name/Type", "… Number", "… State", snapshot7 iCIMS1):
  // the name or type is a certification the profile may hold; its number or state none (skipped, never an AI's).
  if (LICENCE_NAME.test(text) && kindAllowed('skills.certifications', kind)) {
    return hitOf(LICENCE_RULE, 'skills.certifications');
  }
  if (LICENCE_DETAIL.test(text) && kindAllowed('skills.certificationDetail', kind)) {
    return hitOf(LICENCE_RULE, 'skills.certificationDetail');
  }
  return null;
}
const LICENCE_WORD = String.raw`(?:(?:professional\s+)?licen[cs]e(?:\s+(?:or\s+|and\s+)?certification)?|certification(?:\s+(?:or\s+|and\s+)?licen[cs]e)?)`;
const LICENCE_NAME = new RegExp(String.raw`^${LICENCE_WORD}\s+(?:name|type|title)(?:\s+(?:or\s+|and\s+)?(?:name|type|title))*$`);
const LICENCE_DETAIL = new RegExp(String.raw`^${LICENCE_WORD}\s+(?:number|no|num|id|state|issuing\s+(?:state|authority|body)|country|expiration(?:\s+date)?|expiry(?:\s+date)?|issue\s+date|date\s+(?:issued|obtained))$`);
const LICENCE_RULE = { id: 'label.licence', strength: 'normal' } as const;

// ── 2026-12-11 (the owner's "basic information": "Reference, Company website on every role, ..."): references ───────

/** A reference's own word, ordered or numbered when it is ("Second reference", "Reference 2", "Referee #1",
 *  "Professional reference"), "your" or "the" before it. Captured: the order's word, the number (a digit or a word). */
const REFERENCE_TOKEN = /\b(?:(?:your|the|a|this)\s+)?(?:(first|second|third|fourth|fifth|1st|2nd|3rd|4th|5th)\s+)?(?:(?:professional|personal|work|character|business)\s+)?(?:references?|referees?)(?:\s+(?:#\s*)?(\d{1,2}|one|two|three|four|five)(?![\p{L}\p{N}]))?(?![\p{L}\p{N}])/u;
/** No reference of the person's: a job's or a requisition's reference, a reference number, code or id, a reference
 *  letter or check, references "available upon request". */
const REFERENCE_NOT = /\b(?:job|requisition|posting|vacancy|role|position)\s+references?\b|\breferences?\s+(?:number|no|num|code|id|letters?|checks?|checking|available|upon)\b/;
/** A references section's id as its words ("references", "professional-references", "reference-2"). */
const REFERENCES_SECTION = /\b(?:references?|referees?)\b/;
/** The section's number for its reference ("reference-2", "2nd-reference"). */
const SECTION_REFERENCE_NUMBER = /\b(?:references?|referees?)\s+(\d{1,2}|one|two|three|four|five)\b|\b(first|second|third|fourth|fifth|1st|2nd|3rd|4th|5th|\d{1,2})\s+(?:references?|referees?)\b/;
/** An order's or a number's word as a reference's index (0-based). */
const REFERENCE_ORDER: Readonly<Record<string, number>> = { first: 0, '1st': 0, one: 0, second: 1, '2nd': 1, two: 1,
  third: 2, '3rd': 2, three: 2, fourth: 3, '4th': 3, four: 3, fifth: 4, '5th': 4, five: 4 };
/** What part of a reference a label asks for, once the reference's word is taken out ("Reference 2 Phone" → "phone",
 *  "Name of your first reference" → "name"), or a references section's label as it stands. */
const REFERENCE_PARTS: ReadonlyArray<readonly [RegExp, FieldCategory]> = [
  [/^(?:(?:full|first|last|given|family)\s+)?name$|^surname$/, 'reference.name'],
  [/^(?:relationship|relation|relationship\s+to\s+(?:you|applicant|candidate|the\s+applicant)|how\s+do\s+you\s+know\s+(?:them|this\s+person|him|her|this\s+reference)|nature\s+of\s+(?:the\s+|your\s+)?relationship|capacity\s+known)$/, 'reference.relationship'],
  [/^(?:company|employer|organi[sz]ation|(?:company|employer|organi[sz]ation|business)\s+name|place\s+of\s+employment)$/, 'reference.company'],
  [/^(?:(?:job\s+)?title|position|occupation|job\s+position)$/, 'reference.title'],
  [/^(?:(?:tele)?phone(?:\s+(?:number|no|num))?|contact\s+(?:number|phone)|(?:mobile|cell)(?:\s+(?:phone|number))?|(?:daytime|primary)\s+phone(?:\s+number)?)$/, 'reference.phone'],
  [/^e\s?mail(?:\s+address)?$/, 'reference.email'],
  [/^(?:(?:number\s+of\s+)?years?\s+(?:known|acquainted)|how\s+long\s+(?:have\s+you\s+known(?:\s+(?:them|this\s+person|this|him|her))?|known)|length\s+of\s+(?:time\s+)?(?:acquaintance|relationship|time\s+known)|years\s+of\s+acquaintance|time\s+known)$/, 'reference.yearsKnown'],
];
/** A request to list or give references, what is left of it once the references' word is taken out ("Please list three
 *  professional references", "Provide 3 references with their name, phone and email"). */
const REFERENCE_LIST_ASK = /^(?:please\s+)?(?:list|provide|enter|include|give|share|add)(?:\s+(?:at\s+least\s+|up\s+to\s+)?(?:\d|one|two|three|four|five))?(?:\s+(?:of\s+)?(?:your|the))?(?:\s+(?:with|including|and)\b.*)?$/;

/** A section id as words ("professionalReferences" → "professional references"). */
function sectionText(sectionId: string): string {
  return sectionId.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/** The index an order's or a number's word gives (a digit counts from 1), or null. */
function referenceOrder(word: string | undefined): number | null {
  if (word === undefined) return null;
  if (/^\d+$/.test(word)) return Number(word) >= 1 ? Number(word) - 1 : null;
  return REFERENCE_ORDER[word] ?? null;
}

/**
 * 2026-12-11: what a reference's field asks for, and which reference (0-based) where its label or its section numbers
 * it (null: by its place among its kind, plan/frame.ts referencePlaces): a label that names a reference ("Reference 2
 * Phone", "Name of your first reference", "Referee email"), or in a references section a label alone ("Name",
 * "Relationship", "Years known"). "References" alone, or a request to list them, is them all written out
 * (reference.list); "Reference 2" alone that one. Null for any other field, and for a job's reference, a reference
 * number, letter or check. The caller checks the kind (CATEGORY_KINDS).
 */
export function referenceField(label: string, sectionId: string): { category: FieldCategory; index: number | null }
  | null {
  if (label === '' || REFERENCE_NOT.test(label)) return null;
  const section = sectionText(sectionId);
  const inSection = REFERENCES_SECTION.test(section) && !REFERENCE_NOT.test(section);
  const token = REFERENCE_TOKEN.exec(label);
  if (token === null && !inSection) return null;
  const raw = (token === null ? label : `${label.slice(0, token.index)} ${label.slice(token.index + token[0].length)}`)
    .replace(/\s+/g, ' ').trim();
  const rest = raw.replace(/^(?:please\s+)?(?:(?:provide|enter|give)\s+)?(?:the\s+|your\s+)?/, '')
    .replace(/^(?:of|for)\s+|\s+(?:of|for|to)(?:\s+(?:your|the|this))?$/g, '').trim();
  const numbered = section.match(SECTION_REFERENCE_NUMBER);
  const index = referenceOrder(token?.[1] ?? token?.[2]) ?? referenceOrder(numbered?.[1] ?? numbered?.[2]);
  if (rest === '') return { category: 'reference.list', index };
  const part = REFERENCE_PARTS.find(([re]) => re.test(rest));
  if (part !== undefined) return { category: part[1], index };
  return token !== null && REFERENCE_LIST_ASK.test(raw) ? { category: 'reference.list', index: null } : null;
}

/** 2026-12-11: the part of a person's name a label asks for ("Supervisor First Name", "Reference 2 Last Name"):
 *  the first, the last, or the whole. */
export function namePartAsked(label: string): 'first' | 'last' | 'full' {
  if (/\b(?:first|given)\s+name\b/.test(label)) return 'first';
  return /\b(?:last|family)\s+name\b|\bsurname\b/.test(label) ? 'last' : 'full';
}

/** UKGR-14 (UKG Ready's "Primary National ID" list and its SSN box, snapshot7 secure7.saashr): a national id's or a
 *  social security number's own label, or the type of one. */
const NATIONAL_ID_LABEL = /^(?:(?:your|primary|secondary)\s+)*(?:ssn|social\s+security(?:\s+(?:number|no|num|card))?|social\s+insurance\s+(?:number|no)|national\s+(?:id|identification|identity|insurance)(?:\s+(?:number|no|num|card|type))?|(?:type\s+of\s+)?national\s+id|tax\s+(?:id|identification)\s+(?:number|no))$|\blast\s+(?:4|four)\s+(?:digits\s+)?of\s+(?:your\s+)?(?:ssn|social\s+security(?:\s+number)?)\b/;
/** UKGR-14: a social security number's mask ("999-99-9999", "###-##-####"), as a placeholder or the label it gave. */
const SSN_MASK = /^[9#Xx0]{3}-[9#Xx0]{2}-[9#Xx0]{4}$/;
/** UKGR-14: a national id or social security number by the control's name or id ("SSN", "social_security_number"). */
const NATIONAL_ID_NAME = /(?:^|[_ ])(?:ssn|social_?security(?:_?(?:number|no|num))?|social_?insurance_?number|national_?id(?:_?number)?)(?=[_ \d]|$)/;
const NATIONAL_ID_RULE = { id: 'label.national-id', strength: 'strong' } as const;

/**
 * jr7 RULES-7 (UKGR-14, the safety line: UKG Ready's SSN box, labelled only by its "999-99-9999" placeholder, was read as
 * the phone and planned with the person's number): whether a field asks for a national id or a social security number
 * (or its type) by its label, its mask (the label or the pattern a placeholder gave) or its name or id. Such a field is
 * `identity.nationalId`, handed to the person (`identifier`): never filled, never asked of an AI, never a phone.
 */
export function nationalIdHit(label: string, rawLabel: string, pattern: string | undefined, nameId: string):
  LabelRuleHit | null {
  if (!NATIONAL_ID_LABEL.test(label) && !SSN_MASK.test(rawLabel.trim()) && !SSN_MASK.test((pattern ?? '').trim())
    && !NATIONAL_ID_NAME.test(nameId)) return null;
  return { ...hitOf(NATIONAL_ID_RULE, 'identity.nationalId'), needsUser: 'identifier' };
}
// jr7 RULES-7 end

/** A self-identification topic without a self-identification wording: a question about the job, the person's own. */
const SENSITIVE_TOPIC = { id: 'label.sensitive-topic', category: 'screening.other', strength: 'normal',
  needsUser: 'sensitive-topic' } as const;

/** A pattern nothing matches. */
const NEVER = /(?!)/;
/** 2026-12-16 (§65, "Please confirm you read and understand the above."): asked to confirm having read what the form
 *  shows above, the label ending with it; never a statement confirmed ("… that you must be legally authorized …"). */
const READ_CONFIRMED = /\b(?:please\s+)?confirm\s+(?:that\s+)?you\s+(?:have\s+)?(?:read|reviewed)(?:\s+and\s+(?:understand|understood|agree(?:\s+to)?|accept))?\s+(?:the\s+above|the\s+(?:above|following|foregoing)\s+\w+|this(?:\s+\w+)?|it)$/;
/** 2026-12-16 (§65): a label asked as yes or no, never joined to another question ("… and are you …"). */
const YES_NO_ASKED_ALONE = /^(?!.*\b(?:and|or)\s+(?:are|do|can|will|would|have|is|did)\s+you\b)(?:are|is|am|was|were|do|does|did|have|has|had|will|would|can|could|may|might|shall|should)\b/;

/** The review's refinements, by the design rule they change. */
const REFINEMENTS: Readonly<Record<string, Refinement>> = {
  // jr6 RULES R3 (icims-new-3's neighbour): a chosen first name (CHOSEN_FIRST_NAME).
  // 2026-12-14 (cross-check: UKG's and ADP's "You may enter one or multiple previously used names, including legal names
  // or nicknames, by separating them with commas." took the preferred name): never names used before or other names
  // (BASIC_INFO_RULES' label.other-names reads them first in a box of text), though "Nickname or other name you go by"
  // still is.
  // 2026-12-16 (§65, "[Optional] Preferred Full Name"): the preferred full name too (values.ts: with the last name).
  'label.preferred-name': { also: new RegExp(String.raw`name\s+you(?:d|\s+would)?\s+(?:prefer|like)\s+(?:us\s+)?to\s+(?:use|call\s+you)|\bname\s+you\s+prefer\b|\bpreferred\s+full\s+name\b|${CHOSEN_FIRST_NAME.source}`),
    unless: /\b(?:previously|formerly)\s+used\s+names?\b|\b(?:other|former|previous|prior)\s+names\b/ },
  // jr6 RULES R3 (icims-new-3): a preferred or chosen last name was the last name here; 2026-12-13 (the owner's basic
  // information) it is the person's own preferred last name (BASIC_INFO_RULES, label.preferred-last-name).
  // jr7 RULES-7 R3 (DFPC-7 P2, Paycom's required "Legal Middle Name", snapshot7 paycomonline1): a legal middle name.
  'label.middle-name': { also: /^legal\s+middle\s+(?:name|initial)$/ },
  // 2026-12-16 (§65): the job held now and the school attended now are a lone box's here, as before; their Yes and No in
  // an entry are entryFieldHit's (CURRENT_EMPLOYER, ENROLLED_NOW).
  'label.current-job': { onlyFor: (kind) => (kind === 'checkbox' ? undefined : NEVER) },
  'label.current-study': { onlyFor: (kind) => (kind === 'checkbox' ? undefined : NEVER) },
  // s2 core-wd: Workday's "Country Phone Code" (formField-countryPhoneCode, fixtures/workday/s2-exelixis-state-open), and
  // a "Phone country" alone.
  // 2026-12-16 (§65, "Country/Region Code" over "Albania (+355)", "United States (+1)"): a country or region's code.
  'label.phone-country': { also: /\bcountry\s+phone\s+code\b|\bphone\s+country(?:\s+code)?\b|\bcountry\s+region\s+(?:phone\s+)?code\b/,
    unless: PHONE_WITH_CODE },
  'label.phone': { only: PHONE_NOUN, ask: true },
  // 2026-12-11 (the owner: an Address Line 2 written "San Diego, CA"; "In regards to profile detail, you don't ask to
  // AI"): an address's second line by its number alone ("Address 2", "Address2", "Street Address 2": Paylocity's,
  // UltiPro's), which no rule read and TailorIT's AI was asked to place, is the profile's, left where it holds none.
  'label.address2': { also: /^(?:street\s+)?address\s*2\b/, only: ADDRESS2_NOUN },
  // jr7 RULES-7 (UKGR-16, UKG Ready's required Address "Street", snapshot7 secure7.saashr): the street alone.
  // 2026-12-15 (the owner: "When each roles on work experience ask for address, city, state, They should be fetched
  // from profile info"): in a job's own block, the role's street address (iCIMS's Professional Experience "Address");
  // in a school's, the home address's category, which the block never takes (values.ts HOME_PLACE_CATEGORIES).
  'label.address1': { also: /^(?:street|street\s+name|street\s+and\s+number)$/,
    category: (c) => (c.entry === 'experience' ? 'experience.address' : 'address.line1') },
  // jr7 RULES-7 (J7-GH-1, Greenhouse's "Do you now or will you in the future require any form of immigration sponsorship
  // or work authorization support from Zip to legally work in the United States …?", snapshot7 greenhouse): "zip" is the
  // postal code only as the label's own noun, never inside a yes-or-no question nor right after a preposition naming
  // an organisation (POSTAL_NOT); the next rule is tried.
  'label.postal': { unless: POSTAL_NOT },
  // jr6 RULES (ICIMS-09, O7): a City, a State/Region or a Country in a job's or a school's block is that entry's
  // (fixtures/icims/nyu-profile.frame-1's employer and school blocks; Oracle's education editor), never the home
  // address.
  // 2026-12-13 (the owner: "Country, City, ... should be in profile info"; the survey's "Town/City", "City or Town"):
  // a town or city asked together (TOWN_OR_CITY).
  'label.city': { also: TOWN_OR_CITY, category: (c) => ENTRY_PLACE[c.entry ?? 'home'].city },
  // jr6 RULES R3 (ADP-4): a territory too (REGION_TERRITORY).
  'label.region': { also: REGION_TERRITORY, category: (c) => ENTRY_PLACE[c.entry ?? 'home'].region },
  // jr6 RULES R4 (SR-10: SmartRecruiters' "Country/Region" in the location's manual mode, fixtures
  // jr6-xplor-one-click-filled; SuccessFactors' "Country/Region of Residence"): a country or region.
  'label.country': { also: /^(?:what\s+is\s+your\s+)?(?:current\s+)?country(?:\s+(?:or\s+)?region)?(?:\s+of\s+(?:current\s+)?residence)?$|^what\s+country\s+do\s+you\s+(?:currently\s+)?(?:live|reside)\s+in$/,
    category: (c) => ENTRY_PLACE[c.entry ?? 'home'].country },
  // s2 core-gh: a residence asked as a question (RESIDENCE). s2 core-wd: "Location" inside a job's block is that job's
  // place (Workday's formField-location in each Work Experience block, fixtures/workday/s2-exelixis-my-experience),
  // never the person's current location.
  // jr6 RULES R3 (U-11): on a box of prose, only the whole question (LOCATION_WHOLE).
  'label.location': { also: new RegExp(String.raw`^(?:what\s+is\s+)?your\s+(?:current\s+)?location$|` + RESIDENCE.source),
    onlyFor: (kind) => (kind === 'textarea' ? LOCATION_WHOLE : undefined),
    category: (c) => (c.section === 'experience' && c.block !== undefined && !/\bcurrent\b/.test(c.label)
      ? 'experience.location' : 'location.current') },
  'label.portfolio': { only: PORTFOLIO_NOUN, ask: true },
  // s2 core-gh: X by its own name (decision 9), a clearance by its levels.
  'label.twitter': { also: X_LINK },
  'label.clearance': { also: CLEARANCE_WIDE },
  // The Phase 7a review: "legally eligible to be employed" is authorization too (a work authorization status is read
  // before this rule: matchLabelRules).
  // The core pass of 2026-11-06: a need for employer-sponsored work authorization is sponsorship (SPONSORED_NEED).
  // s2 core-gh (decision 13): a need for the employer to sponsor is sponsorship too (NEED_TO_SPONSOR).
  // s2 core-gh review (C1): read in the question alone, so a disclaimer after it ("Are you authorized to work in the
  // US? Candidates requiring sponsorship are not eligible.") leaves the authorization question authorization.
  // jr7 RULES-7 (UP7-08): legally eligible to begin employment (ELIGIBLE_TO_BEGIN).
  // 2026-12-15: authorization to work, the noun (AUTHORIZATION_TO_WORK); never the employer's filings for it
  // (EMPLOYER_FILING_NEED).
  // 2026-12-16 (the owner's Ashby screenshot): eligibility to work, the noun (WORK_ELIGIBILITY).
  // 2026-12-17 (the owner's screenshot): proof of eligibility to provide if hired (PROOF_OF_ELIGIBILITY).
  'label.work-auth': { also: new RegExp(`${WORK_AUTH_WIDE.source}|${ELIGIBLE_TO_BEGIN.source}|${AUTHORIZATION_TO_WORK.source}|${WORK_ELIGIBILITY.source}|${PROOF_OF_ELIGIBILITY.source}`),
    only: new RegExp(`${WORK_AUTH_LEGAL.source}|${AUTHORIZATION_TO_WORK.source}|${WORK_ELIGIBILITY.source}|${PROOF_OF_ELIGIBILITY.source}`),
    unless: new RegExp(`${SPONSORED_NEED.source}|${NEED_TO_SPONSOR.source}|${EMPLOYER_FILING_NEED.source}|${UNDER_AGE_ASKED.source}`),
    unlessQuestionsOnly: true },
  // 2026-12-15: the employer's filings to keep the right to work (EMPLOYER_FILING_NEED).
  'label.sponsorship': { also: new RegExp(`${SPONSORED_NEED.source}|${NEED_IMMIGRATION_SUPPORT.source}|${EMPLOYER_FILING_NEED.source}`),
    only: VISA_SPONSORSHIP, readsQualifiers: true,
    needsUser: (c) => (sponsorshipTime(c.label) === 'unclear' ? 'unclear-time' : null) },
  // 2026-12-12: never a count of something else (AGE_18_COUNT).
  'label.over18': { also: OVER18_WIDE, unless: AGE_18_COUNT },
  // jr7 RULES-7 (ICIMS7-07): a willingness to undergo a (criminal) background check is no claim about a record
  // (WILLING_CHECK): label.consent-background then decides it. 2026-12-17 (review of section 73): nor one to undergo a
  // criminal record check, a police check or a DBS check; a box or a question the checks-and-agreements rule claims
  // first (agreementHit) is answered from the person's Background check. 2026-12-17 (review of section 73, round 2): a
  // check held or passed ("Do you have a clear criminal record check?"), and convictions the person would disclose
  // ("Are you willing to disclose any criminal convictions in a background check?"), are the person's
  // (asksNoConviction).
  'label.criminal': { also: CRIMINAL_WIDE, unless: WILLING_CHECK,
    needsUser: (c) => (asksNoConviction(c.label) ? 'sensitive-topic' : null) },
  'label.hispanic': { only: HISPANIC_SELF, otherwise: SENSITIVE_TOPIC },
  'label.race': { also: RACE_WIDE, only: RACE_SELF, otherwise: SENSITIVE_TOPIC },
  'label.gender': { also: GENDER_WIDE },
  'label.veteran': { also: VETERAN_WIDE, only: VETERAN_SELF, otherwise: SENSITIVE_TOPIC },
  'label.disability': { only: DISABILITY_SELF, otherwise: SENSITIVE_TOPIC },
  'label.orientation': { also: ORIENTATION_WIDE, only: ORIENTATION_SELF, otherwise: SENSITIVE_TOPIC },
  'label.transgender': { also: TRANSGENDER_WIDE, only: TRANSGENDER_SELF, otherwise: SENSITIVE_TOPIC },
  'label.field': { only: FIELD_NOUN, ask: true },
  // jr6 RULES R4 (O7: Oracle's education editor "Average Grade", fixtures/oracle/hjf-after-submit): the GPA.
  'label.gpa': { also: /^(?:average\s+grade|grade\s+average)$/ },
  'label.company': { only: COMPANY_NOUN, ask: true },
  'label.title': { only: TITLE_NOUN, ask: true },
  'label.years': { only: TOTAL_YEARS,
    otherwise: { id: 'label.skill-years', category: 'screening.other', strength: 'normal' } },
  // jr7 RULES-7 (ADP7-8): or an hourly or daily rate asked so (PAY_RATE_EXPECTATION).
  // 2026-12-09 (D13): current pay as an expectation's premise is no current pay asked (asksPastPay).
  'label.salary': { also: new RegExp(`${PAY_EXPECTATION.source}|${PAY_RATE_EXPECTATION.source}`), unless: PAY_TOPIC,
    // 2026-12-10 (the audit's review, A5): a change in pay or a bonus asked for is no expected salary either: a raise
    // or a hike is over current pay, the person's to give; a bonus is left to the AI's words (PAY_CHANGE).
    category: (c) => (asksPastPay(c.label) || PAY_CHANGE.test(c.label) ? 'unknown' : 'salary.expected'),
    needsUser: (c) => (asksPastPay(c.label) || (PAY_CHANGE.test(c.label) && !/\bbonus\b/.test(c.label))
      ? 'current-pay' : null) },
  // jr6 RULES R3 (ADP-8, WD-27): "how soon can you start", "when could you start" (START_WHEN).
  // jr7 RULES-7 R2 (RBP7-15): "Date Available" (DATE_AVAILABLE).
  'label.availability': { also: new RegExp(`${START_WHEN.source}|${DATE_AVAILABLE.source}`),
    only: new RegExp(`${START_AVAILABILITY.source}|${START_WHEN.source}|${DATE_AVAILABLE.source}`),
    ask: true, otherwise: { id: 'label.other-availability', category: 'screening.other', strength: 'normal' } },
  // jr6 RULES (JV-4, fixtures jr6-vhl-step1: "Have you been employed by any United States K-12 School District since
  // 2016 in any capacity?"): a school's own label, never a word in a question.
  // 2026-12-16 (§65, Ashby's Plaid school picker "Search schools..."): schools searched, plural.
  'label.school': { also: /^search\s+(?:for\s+)?(?:schools|universities|colleges|institutions)$/, only: SCHOOL_NOUN,
    ask: true },
  // 2026-12-16 (§65, SmartRecruiters' "Please be informed that your application to this job offer will trigger some
  // processing of your personal data …", whose "privacy notice" a long label loses): personal data processed.
  'label.consent-privacy': { also: /\bprocessing\s+of\s+(?:your\s+)?personal\s+data\b|\bpersonal\s+data\s+processing\b/ },
  // 2026-12-16 (§65, Paycom's textarea "Are you looking and/or willing to relocate? If so, please include detail
  // here"): a box of text only where the label asks it as yes or no, never joined to another question.
  'label.relocation': { unless: /\brelocat\w*\s+(?:assistance|package|support|benefits?|reimbursement|bonus|expenses?|costs?|stipend|allowance|help|budget|polic(?:y|ies)|services?)\b/,
    onlyFor: (kind) => (kind === 'text' || kind === 'textarea' ? YES_NO_ASKED_ALONE : undefined) },
  // "Have you worked here before?" (docs/SPEC-AMENDMENTS.md §8), which §8.3's rule misses. The rule's value is taken
  // only for a question that names the posting's company or points at it (values.ts, the Phase E review, M3).
  // s2 core-gh: employed or appointed before, and employed now (EMPLOYED_BEFORE, EMPLOYED_NOW).
  'label.previously-employed': { also: new RegExp(String.raw`\bworked\s+(?:here|for\s+us|with\s+us)\b|\bemployed\s+(?:here|by\s+us)\b|\bworked\s+(?:at|for)\s+(?:\w+\s+){1,4}?(?:previously|before|in\s+the\s+past|in\s+any\s+capacity)\b|\b(?:been\s+)?an?\s+(?:independent\s+)?contractor\s+(?:at|for|with)\b|\bex\s+employees?\b|\bformer\s+employees?\b|\b(?:previous|prior|past)\s+(?:\w+\s+){0,3}?(?:employee|worker|contractor)s?\b|`
    + `${EMPLOYED_BEFORE.source}|${EMPLOYED_NOW.source}`),
    // jr6 RULES (workday-new-2, fixtures jr6-parsons-application-questions: "Are you currently the owner or employee
    // of any outside company that is currently …"): working for an outside business, for one doing business with the
    // company, or for its vendor, supplier, customer, subcontractor or competitor is no employment by the company.
    // jr6 RULES (WD-16, JV-12: VHL's "Have you worked for VHL in any capacity previously?", fixtures jr6-vhl-step1;
    // WD-17: AEP's "Are you now or have you ever been a contractor at AEP?", fixtures aep-application-questions-2):
    // worked for a company previously, before, in the past or in any capacity; a contractor at or for it.
    // 2026-12-12: nor kin's employment (KIN_NAMED: "Do you have any relatives or close friends employed here?", "Has
    // any member of your family ever worked for Acme?").
    unless: new RegExp(`${OUTSIDE_BUSINESS.source}|${KIN_NAMED.source}`) },
  // jr6 RULES R4 (WD-28, Workday's Dana-Farber "Have you ever, or are you currently participating in a student training
  // program …", fixtures jr6-danafarber-application-questions-1): skills never on a yes or no question (a list that takes
  // several answers aside: "Do you have any of these skills?" over the skills themselves).
  // jr7 RULES-7 (ICIMS7-06, careers-quartzbenefits' required "I certify that the information provided in this
  // application … I confirm that all statements regarding my skills, qualifications, and experiences, are my own. …",
  // an iCIMS dropdown, snapshot7 icims3): never an attestation (SKILLS_NOT), whose consent reading then decides it.
  'label.skills': { onlyFor: (kind) => (kind === 'checkbox-group' || kind === 'multiselect' ? undefined : NOT_YES_NO),
    unless: SKILLS_NOT },
  'label.travel': { unless: /\btravel\s+(?:restrictions?|limitations?|constraints?|bans?|reimbursements?|expenses?|polic(?:y|ies)|documents?|history)\b|\brestrictions?\s+on\s+(?:your\s+)?travel\b/ },
  // "Which languages do you speak?" (Phase 2): §8.3's rule takes "languages you speak" with nothing between. Only
  // "speak": "What programming languages do you know?" asks about skills.
  // 2026-12-16 (§65, SmartRecruiters' "Please type in a language that you speak"): a language that or which you speak.
  'label.language': { also: /\blanguages?\s+(?:(?:that|which)\s+)?(?:do\s+|can\s+)?you\s+(?:can\s+)?speak\b/,
    unless: /\b(?:proficiency|fluency|level)\b/ },
  // 2026-12-16 (§65, Ashby's Cohere "What's your level of German language?"): a language's level (values.ts
  // languageAsked: of the language it names, never another).
  'label.proficiency': { also: /\blevel\s+of\s+(?:\w+\s+)?language\b|\blanguage\s+level\b/, only: LANGUAGE_PROFICIENCY },
  'label.resume': { category: (c) => (c.kind === 'file' ? 'file.resume'
    : c.kind === 'checkbox' || c.kind === 'radio' ? 'consent.other' : 'unknown') },
  'label.why-company': { also: /why\s+do\s+you\s+want\s+to\s+(?:work|join)|why\s+(?:are\s+you\s+)?interested\s+in\s+(?:joining|working\s+(?:at|for|with))|what\s+(?:excites|interests|attracts|draws)\s+you\s+(?:to|about)\s+(?:joining|working\s+(?:at|for|with)|our\s+company|the\s+company|us)\b|^why\s+us$/ },
  'label.why-role': { also: /why\s+(?:are\s+you\s+)?interested\s+in\s+(?:this|the|our)\s+(?:role|position|job|opportunity)|why\s+do\s+you\s+want\s+(?:this|the)\s+(?:role|position|job)|why\s+(?:are\s+you\s+)?applying\s+(?:for|to)\s+(?:this|the)\s+(?:role|position|job)|what\s+(?:excites|interests|attracts|draws|appeals\s+to)\s+you\s+(?:about|in|to)\s+(?:this|the)\s+(?:role|position|job|opportunity)/ },
  // jr6 RULES (SR-3): a statement that the work is one's own counts only where it is affirmed (attestationFor).
  'label.consent-ai': { also: AI_ATTESTATION, alsoFor: attestationFor },
  'label.consent-retention': { also: RETENTION_WIDE, only: RETENTION_ONLY },
  'label.consent-marketing': { also: MARKETING_WIDE },
  // jr6 RULES (JV-14, fixtures ninjaone-step1: "Can NinjaOne text you about your application?").
  'label.consent-sms': { also: SMS_WIDE },
  // 2026-12-16 (§65): or asked to confirm the person read the text above (READ_CONFIRMED).
  'label.consent-generic': { also: new RegExp(`${CONSENT_WIDE.source}|${READ_CONFIRMED.source}`) },
  // jr7 RULES-7 (UP7-08, UltiPro's "I confirm that the information provided within this application is truthful,
  // complete, and accurate…", snapshot7 ultipro1): a certification by "truthful" (CERTIFY_WIDE).
  'label.consent-certify': { also: CERTIFY_WIDE },
  // jr7 RULES-7 R2 (RBP7-07, Rippling's attestation help "… acknowledge this by typing your full name in the text field",
  // snapshot7 rippling1; UKGR-18, UKG Ready's "Please type your full name to confirm: …", "Full name to confirm" by the
  // label contract of FIX7PLAN §3.3, snapshot7 secure7.saashr): a typed name asked for, a signature.
  // 2026-12-09 (D5, adp-esign FX6): on any kind but a box or a radio, e-sign wording too ("Sign electronically",
  // "E-Sign here"): a box's or a radio's is read beside its clause (consentEntries).
  'label.consent-signature': { also: TYPED_NAME_SIGNATURE,
    alsoFor: (kind) => (kind === 'checkbox' || kind === 'radio' ? TYPED_NAME_SIGNATURE : TYPED_OR_E_SIGNATURE) },
  // jr7 RULES-7 (DF7-V3, Dayforce's Submit step "I agree to the Candidate Acknowledgement", fixtures/dayforce/
  // submit-challenge; Jobright's agreeCheckbox rule treats it as the application's required terms: cited): the
  // application's terms, decided by the Consents mode.
  'label.consent-terms': { also: CANDIDATE_ACKNOWLEDGEMENT },
  // jr6 RULES (JV-15, JV-22, ADP-19, U-11): the name of whoever referred the person ("Referral Name", "If yes, please
  // provide their name or enter N/A if you were not referred.").
  // 2026-12-14 (cross-check: NinjaOne's "Were you referred to this role by a current NinjaOne employee?", "9. Were you
  // referred to this position by a current employee of our company?" and "Employee Referral" in a text box went to
  // TailorIT's AI though the profile says No): an employee's referral asked in a box of text is read as RouteOne's
  // combined question is (values.ts referrerNameValue: "No", or left for the person, never the AI's).
  'label.referrer': { also: REFERRER_WIDE,
    alsoFor: (kind) => (kind === 'text' || kind === 'textarea' ? REFERRER_OR_ASKED : REFERRER_WIDE) },
  // jr6 RULES R3 (SR-7): how the person first heard (REFERRAL_ABOUT).
  // jr7 RULES-7 R2 (UKGR-16, UKG Ready's "Referral" select, snapshot7 secure7.saashr): "Referral" on a list (never a
  // box, where it may name the referrer).
  // 2026-12-14 (cross-check: "How did you learn to code?" and "How did you find your last job?" took the profile's
  // source, which TailorIT then kept as the question's for every account): only how the person heard of, learned of
  // or found this job, its company or "us", and "Source" alone (REFERRAL_ABOUT, as TailorIT's Prepare reads it).
  'label.referral-source': { also: REFERRAL_ABOUT,
    alsoFor: (kind) => (CHOICE_KINDS.has(kind) ? REFERRAL_LIST : REFERRAL_ABOUT), only: REFERRAL_LIST },
  // 2026-12-17 (the owner's screenshot: "Please let us know how you found out about this job opportunity (e.g., company
  // website, job board, referral, social media, etc.", which took the portfolio link): a website named among the
  // sources of a question of how the person heard of the job is no link asked (label.referral-source reads it).
  'label.website': { unless: REFERRAL_ABOUT },
};

/** "Why Acme?" as the page wrote it: a why-question naming the company with its own capitals, never "Why not?" or
 *  "Why leaving?". A label all in capitals tells nothing, so it never counts. */
const WHY_NAME = /^\s*[Ww][Hh][Yy]\s+\p{Lu}[\p{L}\p{N}&.\u2019'-]*(?:\s+\p{Lu}[\p{L}\p{N}&.\u2019'-]*)*[\s?*]*$/u;
const whyName = (rawLabel: string) => WHY_NAME.test(rawLabel) && rawLabel !== rawLabel.toUpperCase();

/** A rule that decides before §8.3's list (the review): each is a question no profile answer states. */
interface PreRule {
  id: string;
  re: RegExp;
  unless?: RegExp;
  /** The rule reads the label's parentheticals too: "Country (of citizenship)" asks for a nationality. */
  readsQualifiers?: boolean;
  /** s2 core-gh (decision 13): the rule reads only the label's question sentences where the label states more after
   *  them (LabelContext.questions). */
  questionsOnly?: true;
  /** 2026-12-12 (review, round 2): the rule reads the label without the statements before its last question
   *  (afterPreamble): a requirement stated before it ("Applicants under 18 must have a work permit.") asks nothing.
   *  2026-12-12 (review, round 3): with questionsOnly, the question sentence alone. */
  afterPreamble?: true;
  category: FieldCategory;
  strength: RuleStrength;
  needsUser: NeedsUserCause;
}

/** 2026-12-12 (review, round 2): in the raw label (afterPreamble), a dotted abbreviation ("U.S.", "e.g."), which ends
 *  no sentence, and a sentence's end before more of the label. */
const DOTTED_WORD = /\b(?:[A-Za-z]\.){2,}/g;
const SENTENCE_END = /[.!;:]\s+(?=\S)/g;

/** 2026-12-12 (review, round 4): a raw text with its dotted abbreviations ("U.S.", "e.g.") and what stands inside
 *  parentheses or brackets written over, each character by an "x": no sentence ends there ("(for example: H-1B, TN)",
 *  "(note: include OPT)"). An opening left unclosed covers the rest. The length is kept, so a place in it is the same
 *  place in the text. */
export function maskAsides(text: string): string {
  const dotted = text.replace(DOTTED_WORD, (word) => 'x'.repeat(word.length));
  let depth = 0;
  let masked = '';
  for (let at = 0; at < dotted.length; at += 1) {
    const char = dotted[at]!;
    if (char === '(' || char === '[') depth += 1;
    masked += depth > 0 ? 'x' : char;
    if ((char === ')' || char === ']') && depth > 0) depth -= 1;
  }
  return masked;
}

/** 2026-12-12 (review, round 2): the normalized `text` from the label's last question sentence on, without the
 *  statements before it ("Applicants under 18 must have a work permit. Are you under 18?" reads "are you under 18"); the
 *  text itself where the label states nothing before its question, or where the two cannot be lined up. 2026-12-12
 *  (review, round 4): no sentence ends inside a parenthetical or a bracket (maskAsides). */
function afterPreamble(text: string, rawLabel: string): string {
  const end = rawLabel.lastIndexOf('?');
  if (end < 0) return text;
  const masked = maskAsides(rawLabel.slice(0, end));
  let start = -1;
  for (const match of masked.matchAll(SENTENCE_END)) start = match.index + match[0].length;
  if (start < 0) return text;
  const rest = normalize(rawLabel.slice(start), 'label').key;
  const at = rest === '' ? -1 : text.indexOf(rest);
  return at > 0 && text[at - 1] === ' ' ? text.slice(at) : text;
}

/** The rules run before §8.3's list, in order. */
export const PRE_RULES: ReadonlyArray<PreRule> = [
  // "Are you authorized to work in the US without sponsorship?" and "I am authorized to work and do not require
  // sponsorship" join two answers; "able to work without sponsorship" inverts the sponsorship one.
  // s2 core-gh (decision 13, the gh study's 3c: s2-ridgeline-sponsorship-open question_32819764003, "Will you now or in
  // the future require sponsorship …? You must be work authorized in the United States without the need for employer
  // sponsorship."): only the question sentences are read, so a requirement stated after the question joins no second
  // answer to it.
  // 2026-12-15: authorization to work, the noun, as the verb's form (AUTHORIZATION_TO_WORK).
  // 2026-12-16 (the owner's Regions screenshots): never the right as what the need is for (RIGHT_SOUGHT).
  { id: 'label.authorization-and-sponsorship', re: new RegExp(String.raw`\bwithout\b(?:\s+\w+){0,5}?\s+sponsor\w*|\b(?:not|never|dont|wont|doesnt|cannot|cant|no\s+longer)\b(?:\s+\w+){0,6}?\s+(?:need|require)\w*(?:\s+\w+){0,4}?\s+sponsor\w*|\bno\s+(?:need\s+for\s+|requirement\s+for\s+)?(?:\w+\s+)?sponsorship\b|(?<!${RIGHT_SOUGHT})(?:authori[sz]ed|authori[sz]ation|eligible|permitted|entitled)\s+to\s+work\b.*\bsponsor\w*|\bsponsor\w*\b.*\b(?<!${RIGHT_SOUGHT})(?:authori[sz]ed|authori[sz]ation|eligible|permitted|entitled)\s+to\s+work\b`),
    questionsOnly: true, category: 'workAuth.authorized', strength: 'strong', needsUser: 'authorization-and-sponsorship' },
  // 2026-12-12 (review, round 2): read after the label's preamble ("Applicants under 18 must have a work permit. Are you
  // under 18?" asks an age line: label.age). 2026-12-12 (review, round 3): and before a statement after the question
  // ("Are you under 18? Applicants under 18 must have a work permit." asks the age line too).
  { id: 'label.work-permit', re: /\b(?:work|working|residence|residency)\s+permits?\b|\bblue\s+card\b|\bpermit\s+to\s+work\b/,
    unless: /\bsponsor/, questionsOnly: true, afterPreamble: true, category: 'workAuth.authorized', strength: 'strong',
    needsUser: 'work-permit' },
  // jr7 RULES-7 (EFA-10, Eightfold's twilio "Please indicate whether you are either a citizen or resident of any of
  // the following countries: Cuba, Iran, North Korea, Syria or Crimea Region of Ukraine.", snapshot7 twillio; and
  // WD7-07's export-control "… a citizen or permanent resident of any of the following countries/regions?"): a citizen
  // or resident of any listed country asks a citizenship whose No the profile never states: the person's (owner Q7-3,
  // default theirs).
  { id: 'label.nationality', re: /\bcitizens?\s+(?:or|and|and\s+or)\s+(?:a\s+)?(?:permanent\s+)?residents?\s+of\s+any\s+of\s+the\s+(?:following|listed|below|these)\b|\bresidents?\s+(?:or|and)\s+(?:a\s+)?citizens?\s+of\s+any\s+of\s+the\s+(?:following|listed|below|these)\b|\bnationalit(?:y|ies)\b|\bnational\s+origin\b|\bcountr(?:y|ies)\s+of\s+(?:citizenship|nationality|birth|origin)\b|\bcountr(?:y|ies)\b(?:\s+\w+){0,6}?\s+citizen\w*|\bcitizen\w*(?:\s+\w+){0,4}?\s+countr(?:y|ies)\b|\bpassport\s+(?:country|nationality)\b|\bplace\s+of\s+birth\b|\bbirth\s*place\b/,
    readsQualifiers: true, category: 'workAuth.status', strength: 'normal', needsUser: 'nationality' },
  // An age, a date of birth, or an age line other than 18 ("under 18" inverts the over-18 answer; 21 is another line).
  { id: 'label.age', re: /^(?:what\s+is\s+)?(?:your\s+)?(?:current\s+)?age(?:\s+(?:range|group|bracket|in\s+years))?$|\bdate\s+of\s+birth\b|\bbirth\s*date\b|\bbirthday\b|\bdob\b|\bhow\s+old\s+are\s+you\b|\byear\s+of\s+birth\b|\bbirth\s+year\b|\b(?:month|day)\s+of\s+birth\b|\bbirth\s*month\b|\byour\s+age\b|^(?:which|what)\s+age\s+(?:range|group|bracket)\b|\b(?:under|younger\s+than|below)\s+(?:the\s+age\s+of\s+)?(?:18|eighteen|21|twenty\s+one)\b|\b(?:21|twenty\s+one)\s+(?:years\s+)?(?:of\s+age\s+)?(?:old\s+)?(?:or|and)\s+(?:older|over|above)\b|\b(?:over|at\s+least|older\s+than)\s+(?:the\s+age\s+of\s+)?(?:21|twenty\s+one)\b|\b(?:under|younger\s+than|below|over|above|at\s+least|older\s+than)\s+(?:the\s+age\s+of\s+(?!18\b)\d{1,2}\b|(?!18\b)\d{1,2}\s+years?\s+(?:of\s+age|old)\b)|\b(?!18\b)\d{1,2}\s+years?\s+(?:(?:of\s+age|old)\s+(?:or|and)\s+(?:older|over|above|younger|under|below)|(?:or|and)\s+(?:older|younger))\b|\b(?:age|are\s+you|i\s+am|im)\s+(?!18\b)\d{1,2}\s+(?:or|and)\s+(?:older|over|above)\b/,
    // 2026-12-16 (§62): and an age line of another age than 18 ("Are you at least 16 years old?", "Are you 40 years of
    // age or older?", "I am under the age of 16"), which the date of birth answers (policy.ts birthDateValue); one of
    // 18 is the over-18 question's, as before.
    // 2026-12-15: never an 18th birthday reached ("Have you reached your 18th birthday?"), the over-18 question.
    unless: BIRTHDAY_18, readsQualifiers: true, category: 'screening.over18', strength: 'normal', needsUser: 'age' },
];

// s2 core-wd: Workday's My Information and My Experience (the wd study §4-5), each from a snapshot.

/** A label rule of snapshot round 2, read before §8.3's list (matchLabelRules): its own label, on a kind its category
 *  holds. */
interface InfoRule {
  id: string;
  re: RegExp;
  category: FieldCategory;
  strength: RuleStrength;
}

/** Workday's My Information fields no rule of §8.3 reads (fixtures/workday/s2-exelixis-state-open,
 *  s2-verily-my-information): "Phone Device Type" (formField-phoneType, required), "Suffix" (formField-legalName--social),
 *  "Phone Extension" (formField-extension) and "I have a preferred name" (formField-preferredCheck). Each is the
 *  label's own noun: "Phone type" or "Type of phone" too, a name's suffix, an extension alone; never a question that
 *  mentions one. */
const WORKDAY_INFO_RULES: readonly InfoRule[] = [
  { id: 'label.phone-type', re: /^(?:phone|telephone|mobile)\s+(?:device\s+|number\s+)?type$|^type\s+of\s+(?:phone|telephone)(?:\s+number)?$|^phone\s+device$/,
    category: 'contact.phoneType', strength: 'strong' },
  // jr7 RULES-7 R3 (DFPC-7 P2, Paycom's "Legal Suffix"): a legal (name's) suffix too.
  { id: 'label.suffix', re: /^(?:legal\s+)?(?:name\s+)?suffix$|^suffix\s+name$/, category: 'identity.suffix', strength: 'strong' },
  { id: 'label.phone-extension', re: /^(?:phone\s+|telephone\s+)?(?:extension|ext)(?:\s+number)?$/,
    category: 'contact.phoneExtension', strength: 'strong' },
  // jr6 RULES R4 (adp-new-3: ADP's "I have a preferred or chosen name", fixtures/adp/personal): or a chosen one.
  // 2026-12-13 (the owner: "I have a preferred or chosen name ... should be in profile info"; the survey: Paycom's
  // "Have preferred name", "Add Preferred Name", "I have a chosen or preferred name").
  { id: 'label.has-preferred-name', re: /^(?:(?:i\s+)?have|do\s+you\s+have|i\s+use|do\s+you\s+use|add)\s+(?:a\s+)?(?:preferred\s+(?:or\s+chosen\s+)?|chosen\s+(?:or\s+preferred\s+)?)(?:first\s+)?name$/,
    category: 'identity.hasPreferredName', strength: 'strong' },
  // jr6 RULES R3 (ICIMS-13, Jobright's normalizeIcimsAddressTypeLabel relabels iCIMS's address "Type" so: cited): an
  // address's own type.
  { id: 'label.address-type', re: /^(?:address\s+type|type\s+of\s+address)$/, category: 'address.type',
    strength: 'strong' },
];

/** "Overall Result (GPA)" (Workday's formField-gradeAverage, fixtures/workday/s2-verily-field-of-study-open): a result,
 *  grade, score or average whose parenthetical is the GPA alone. */
const GPA_QUALIFIER = /^(?:c?gpa|grade\s+point\s+average)$/;
const RESULT_WORD = /\b(?:results?|grades?|score|average|marks?)\b/;
const GPA_RULE = { id: 'label.gpa', strength: 'strong' } as const;

/** Snapshot round 2's rules for Workday's My Information and a GPA asked in a parenthetical (see above), or null. */
function workdayInfoHit(text: string, kind: FieldKind, qualifiers: string): LabelRuleHit | null {
  for (const rule of WORKDAY_INFO_RULES) {
    if (rule.re.test(text) && kindAllowed(rule.category, kind)) return hitOf(rule, rule.category);
  }
  if (GPA_QUALIFIER.test(qualifiers.trim()) && RESULT_WORD.test(text) && kindAllowed('education.gpa', kind)) {
    return hitOf(GPA_RULE, 'education.gpa');
  }
  return null;
}

// end s2 core-wd

// ── jr6 RULES (FIXPLAN §6.3 R1): the eight platform audits' wordings, each from an owner's snapshot ─────────────────

/** ICIMS-09, O7: the place categories of the home address, a job's and a school's. */
const ENTRY_PLACE: Readonly<Record<EntryKind | 'home', { city: FieldCategory; region: FieldCategory;
  country: FieldCategory }>> = {
  home: { city: 'address.city', region: 'address.region', country: 'address.country' },
  experience: { city: 'experience.city', region: 'experience.region', country: 'experience.country' },
  education: { city: 'education.city', region: 'education.region', country: 'education.country' },
};

/** JV-1 (Jobvite's "Today's Date", read with the adapter's "signature" after it), workday-new-1 (Workday's Self
 *  Identify date, "Date signed" by the label contract of FIXPLAN §3.2), JZ-15 (JazzHR's disability signature date, no
 *  capture): the date that goes with a signature. jr6 fix (RULES-R11, IC-R1: iCIMS's IForm dates drawn in parts, "<base
 *  label> month/day/year" by the label contract of FIXPLAN §3.2: Edgewater's and Sentinel's "Today's Date month",
 *  fixtures edgewater-self-id-veteran.frame-2, jr6-sentinel-iform-selfid.frame-2; NYU's "Date" with the adapter's
 *  "signature" before the part, nyu-self-id-disability.frame-2): or one part of it (captured). */
const SIGNATURE_DATE = /^(?:todays?\s+date|current\s+date|date\s+signed|signature\s+date|date\s+of\s+signature|signed\s+on|date)\s+signature(?:\s+(month|day|year))?$|^(?:todays?\s+date|date\s+signed|signature\s+date|date\s+of\s+signature|date\s+signed\s+on)(?:\s+(month|day|year))?$/;
/** workday-new-1 (Workday's disability form "Language", "Language of this form" by the label contract): the language
 *  the form itself is in, never the person's languages. */
const FORM_LANGUAGE = /^(?:the\s+)?language\s+of\s+(?:this|the)\s+(?:form|document|survey|questionnaire)$|^(?:form|document)\s+language$/;
/** jr7 RULES-7 R2 (WD7V-02, Workday's aristocrat required "What is your preferred language for written
 *  communications?", snapshot7 workday1): the language the person prefers to be written to in. */
const PREFERRED_LANGUAGE = /^(?:what\s+is\s+)?(?:your\s+)?preferred\s+language(?:\s+(?:for|of)\s+(?:written\s+)?(?:communications?|correspondences?|contact))?$/;
/** workday-new-1 (Workday's Self Identify "Employee ID (if applicable)"): an employer's own number for the person,
 *  which the profile never holds. */
const EMPLOYEE_ID = /^(?:your\s+)?(?:current\s+)?employee\s+(?:id|identification|number|no|num)(?:\s+(?:number|no))?$/;
/** JV-3 (Jobvite's "County of Residence"), WD-26 (Workday's Address "County"), ADP-14 (ADP's "County"), O3 (Oracle's
 *  "County"): the word county, never "country", asked for, not as a yes or no. jr6 fix (RULES-R13): a county's own
 *  label only ("County", "County of Residence", "County Name", "County or Parish", "Home County"); never a region's
 *  label that names a county among a state, province or country ("County/State/Province", "State or County"), nor a
 *  county of employment or a preference ("Which counties are you willing to work in?"): those go to the AI as before. */
const COUNTY = /^(?:(?:your|current|home|residence|residential|resident)\s+)*county(?:\s+(?:or|and)\s+(?:parish|borough))?(?:\s+(?:name|of\s+(?:your\s+)?(?:current\s+)?(?:residence|home|address)))?$/;
/** JV-9 (Jobvite's consent gate, "Location of Residence and Language", the label contract): the residence a privacy
 *  policy is chosen by. */
const POLICY_RESIDENCE = /^(?:your\s+)?(?:location|country|region)\s+of\s+residence\s+and\s+language$/;
/** JV-15 (NinjaOne's "Were you referred to this role by a current NinjaOne employee?"), ADP-19 ("Did any of our
 *  employees inform you about this position?"), U-11 (UltiPro's "Were you referred by a current employee?"): whether
 *  an employee of the company referred the person, asked yes or no. */
// 2026-12-11 (the owner: "Are you referred by employee"): asked in the present ("Are you referred by an employee?",
// "Have you been referred by …"), by a current employee referring you ("Did a current employee refer you?"), or as the
// two words alone on a Yes/No ("Employee Referral", "Referred by an employee", "Is this an employee referral?").
// 2026-12-13 (the survey): by a team member, an associate or staff, or by anyone in the company.
export const REFERRED_BY_EMPLOYEE = /\b(?:are|were|was|have|has)\s+you\s+(?:been\s+|being\s+)?referred\b(?:\s+\w+){0,5}?\s+by\s+(?:an?\s+|any\s+|one\s+of\s+our\s+|our\s+)?(?:current\s+)?(?:\w+\s+){0,2}?(?:employees?|team\s+members?|associates?|staff(?:\s+members?)?|colleagues?)\b|\b(?:are|were|was|have|has)\s+you\s+(?:been\s+)?referred\s+by\s+(?:anyone|someone|somebody)\s+(?:in|at|from|who\s+works\s+(?:at|for))\s+(?:our|the|this)\s+(?:company|organi[sz]ation|firm|team)\b|\b(?:did|has|have)\s+(?:any(?:one)?\s+(?:of\s+)?)?(?:our|the|its|a|an)\s+(?:current\s+)?employees?\s+(?:\w+\s+){0,2}?(?:inform\w*|tell|told|refer\w*|recommend\w*|notif\w*)\s+you\b|^(?:(?:is\s+this\s+an?\s+)?employee\s+referral|referred\s+by\s+(?:an?\s+)?(?:current\s+)?employee|employee\s+referred)$/;
/** 2026-12-14 (cross-check): a referrer's box, or an employee's referral asked in a box of text (label.referrer). */
const REFERRER_OR_ASKED = new RegExp(`${REFERRER_WIDE.source}|${REFERRED_BY_EMPLOYEE.source}`);
/** JV-17 (VHL's "Question 10: If within commutable distance to Boston, MA, are you willing and able to work the Hybrid
 *  schedule …", NinjaOne's "If you live in Illinois, is your address in the City of Chicago?"): a question asked only
 *  of those who live in, or within reach of, a place it names (captured: the place). */
const RESIDES_IN = /^(?:question\s+\d+\s+)?if\s+(?:(?:you\s+(?:currently\s+)?(?:live|reside)\s+in)|(?:you\s+are\s+)?(?:with)?in\s+(?:a\s+)?commut\w*\s+distance\s+(?:to|of|from))\s+(.+?)\s+(?:is|are|do|does|will|would|can|could|have|has|please|what|which|how)\b/;
/** U-02 (UltiPro's period boxes, "From Month", "From Year (YYYY)", "To Month", "To Year (YYYY)" by the label contract):
 *  a part of a job's or a school's start (from) or end (to). */
const PERIOD_PART = /^(from|to)\s+(?:month|year)\b/;
/** jr6 RULES R2 (WD-30, Workday's AEP "Will you be using Optional Practical Training (OPT) or STEM OPT to begin
 *  employment at AEP?", fixtures/workday/aep-application-questions-2): OPT or CPT to begin or continue employment. */
/** jr6 RULES R3 (WD-29, Workday's AEP "Do you have military training or a military certification related to this
 *  position?", fixtures aep-application-questions-2): military training or a certification for the role, a
 *  qualification, never the veteran's self-identification. */
export const MILITARY_TRAINING = /\bmilitary\s+(?:training|certifications?|qualifications?)\b(?:\s+\w+){0,8}?\s+(?:related|relevant|applicable)\s+to\s+(?:this|the)\s+(?:position|role|job)\b/;
/** jr6 RULES R3 (ICIMS-21: Sentinel's "What state are you physically located in today?", fixtures
 *  jr6-sentinel-job-questions; JV-8: NinjaOne's "In which state do you currently live?", fixtures/jobvite/ninjaone-step3;
 *  JZ-9: "What state do you live in?", "state of residence"): the state the person lives in. */
// jr7 RULES-7 (J7-GH-2, Greenhouse's "What US state do you reside in?", snapshot7 greenhouse): a country's state.
// jr8 (the owner's snapshot10, Ashby's Honeydew form: "What is your primary state of residence?", a list of two-letter
// codes): the state of residence asked as a question, and the person's primary one, read by the rules: the AI's
// screen reads a list of the states' codes as naming the TN visa (classify.ts SENSITIVE_ACRONYMS), so it never asks.
// 2026-12-17 (the owner's screenshot: "Where do you plan to reside while working from home? This should be your state
// of primary residence.", a list of the states' codes sent to TailorIT's AI to be read): where the person will live,
// said to be the state of primary residence. And (the owner's next screenshot, "This also should be answered": "Please
// list the state that you plan to be physically located in while employed with our company? For employment at <the
// company>, it is required to be located within the United States; even for remote based roles.", read as the work
// arrangement): the state the person will be located in while employed, the one they live in.
const RESIDENCE_STATE = /^(?:in\s+)?(?:which|what)\s+(?:(?:u\s?s|united\s+states|american)\s+)?state\s+(?:do|are)\s+you\s+(?:(?:currently|physically|presently|now)\s+)*(?:live|reside|located|based|living|residing)(?:\s+in)?(?:\s+(?:today|now|currently|at\s+present))?$|^(?:(?:what|which)\s+is\s+)?(?:your\s+|current\s+|present\s+|primary\s+)*state\s+of\s+(?:current\s+|primary\s+)?residen(?:ce|cy)$|^(?:where|which\s+state|what\s+state)\s+(?:do|will)\s+you\s+(?:plan\s+to\s+|intend\s+to\s+|expect\s+to\s+)?(?:reside|live|be\s+based)\b(?:\s+\w+){0,6}?\s+(?:this|that|it)\s+(?:should|must|will)\s+be\s+your\s+(?:current\s+|primary\s+|permanent\s+)?state\s+of\s+(?:current\s+|primary\s+|permanent\s+)?residen(?:ce|cy)$|^(?:(?:please\s+)?(?:list|select|choose|indicate|enter|provide|specify|share|tell\s+us)\s+(?:the\s+|which\s+)?(?:u\s?s\s+)?state\s+(?:that\s+|which\s+|where\s+|in\s+which\s+)?you|(?:in\s+)?(?:which|what)\s+(?:u\s?s\s+)?state\s+(?:will|would|do)\s+you)\s+(?:(?:plan|intend|expect)\s+to\s+|will\s+|would\s+)?(?:be\s+)?(?:(?:physically|primarily)\s+)?(?:located|based|living|residing|reside|live|working\s+from|work\s+from)(?:\s+in)?(?:\s+while\s+(?:employed|working)\b.*)?$/;
/** jr6 RULES R3 (JZ-9: WellHive's "From which state will you be working?", fixtures/jazzhr/wellhive-submitting): the
 *  state the person will work from, read as the one they live in (an inference: flagged, resolve.ts). */
const WORK_STATE = /^(?:from\s+)?(?:which|what)\s+state\s+will\s+you\s+be\s+working(?:\s+from)?$|^(?:which|what)\s+state\s+(?:do|will)\s+you\s+(?:plan\s+to\s+)?work\s+(?:from|in)$/;
/** jr6 RULES R3 (ICIMS-26: ARS's "Time Zone", fixtures jr6-ars-profile): the person's time zone. */
const TIME_ZONE = /^(?:(?:your|current|preferred|local|home)\s+)*time\s?zone$|^(?:what|which)\s+time\s?zone\s+(?:are\s+you\s+(?:currently\s+)?(?:in|located\s+in|based\s+in)|do\s+you\s+(?:currently\s+)?(?:live|work|reside)\s+in)$/;
/** jr6 RULES R3 (JV-16: VHL's "Question 9: Do you currently reside in a state located within the Eastern US Time
 *  Zone?", fixtures jr6-vhl-step3-filled): whether the person lives in a US time zone (its name captured). */
export const IN_TIME_ZONE = /\b(?:reside|resides|residing|live|lives|living|located|based)\b(?:\s+\w+){0,6}?\s+(?:within|in)\s+(?:the\s+)?(eastern|central|mountain|pacific|alaska|hawaii)\s+(?:us\s+|u\s+s\s+)?time\s?zone\b/;
/** 2026-12-14 (the owner's JazzHR report: "Are you ready to work in the US time zone (CST)?"): whether the person can
 *  work in a time zone the question names, in its words or its brackets (values.ts inTimeZoneValue reads which), or in
 *  a zone's hours ("work EST hours"). Never across or outside zones, or another one. */
const WORK_IN_TIME_ZONE = /\bwork(?:ing)?\b(?:\s+\w+){0,5}?\s+time\s?zones?\b|\bwork(?:ing)?\b(?:\s+\w+){0,4}?\s+(?:eastern|central|mountain|pacific|est|edt|cst|cdt|mst|mdt|pst|pdt)\s+(?:(?:us\s+|standard\s+)?(?:business\s+|working\s+|office\s+)?hours|time)\b/;
const WORK_IN_TIME_ZONE_NOT = /\b(?:outside|other\s+than|different|another|multiple|across|any|all|overlap\w*)\b/;
/** 2026-12-14 (the owner's JazzHR report: "Are you fluent in English (spoken and written)?"): whether the person is
 *  fluent in a language the question names (LANGUAGE_PROFICIENCY), asked yes or no (values.ts fluentValue). */
const FLUENT_IN = /\b(?:fluent|fluency|proficient)\s+in\b|\bspeak\b(?:\s+\w+){1,3}?\s+(?:fluently|proficiently)\b|\b(?:fluent|native)\s+(?:\w+\s+)?speaker\b/;
/** jr6 RULES R3 (JV-16: VHL's "Question 2: Do you have 10+ years of work experience in Engineering?", "Question 3: Do
 *  you have 5+ years' work experience in a DevOps role?"): N years of experience in or as something (N and it
 *  captured). */
export const YEARS_IN = /^(?:do|have)\s+you\s+(?:have\s+)?(?:at\s+least\s+|a\s+minimum\s+of\s+)?(\d{1,2})\s+(?:or\s+more\s+)?years?\s+(?:of\s+)?(?:(?:professional|relevant|hands\s+on|work|working|industry)\s+)*experience\s+(?:in|as|with|working\s+(?:in|as|with))\s+(.+)$/;
/** 2026-12-16 (§65, the owner: "My goal is that almost question on job application should be answered without AI";
 *  Milliman's "Do you have at least 12 years of software engineering experience?"): N years of experience with what it
 *  is of named before the word (N and it captured, "software engineering"), or nothing named ("Do you have 5+ years of
 *  professional experience?"). YEARS_IN's wording, with something after "experience", is never this. */
export const YEARS_OF = /^(?:do|have)\s+you\s+(?:have\s+)?(?:at\s+least\s+|a\s+minimum\s+of\s+)?(\d{1,2})\s+(?:or\s+more\s+)?years?\s+(?:of\s+)?(?:(.+?)\s+)?experience$/;
/** jr6 RULES R3 (JV-16: VHL's "Question 4: Do you have experience with …?"): experience with or using a tool (it
 *  captured), no number of years; never "experience in" a field ("in marketing": the AI's, as before). jr6 fix
 *  (RULES-R48-EXPERIENCE-WITH-USING, REVC-8): VHL's own wording "experience with using Terraform" captures the tool, not
 *  "using terraform". */
export const EXPERIENCE_WITH = /^(?:do|have)\s+you\s+(?:have\s+)?(?:any\s+)?(?:(?:prior|previous|professional|hands\s+on|practical)\s+)*experience\s+(?:with\s+(?:using\s+)?|using\s+|working\s+with\s+)(.+)$/;
/** 2026-12-17 (the owner: "Why is not it answered?", "Do you have experience mentoring other and helping with
 *  onboarding?", sent to TailorIT's AI to be read): experience doing something, its verb's -ing form right after the
 *  word ("experience mentoring others", "experience managing budgets"), what is done captured (values.ts
 *  experienceWithValue). "Using" and "working with" are EXPERIENCE_WITH's; a light verb ("working", "doing") names no
 *  experience of its own, and "experience in" a field stays the AI's, as before. */
export const EXPERIENCE_DOING = /^(?:do|have)\s+you\s+(?:have\s+)?(?:any\s+)?(?:(?:prior|previous|professional|hands\s+on|practical)\s+)*experience\s+(?!(?:using|working|doing|being|having|getting|going|making|taking)\b)([a-z]+ing(?:\s.*)?)$/;
/** jr6 RULES R3: what experience with a tool is never asked about: a self-identification, legal, pay or consent topic
 *  ("experience with sponsorship sales", "racial equity programs": the person's own, as the sensitive screen reads them),
 *  a government's or another client's work (the AI's, as before). */
const EXPERIENCE_WITH_NOT = /\b(?:disabilit\w*|disabled|veterans?|military|race|races|racial|ethnic\w*|hispanic|latin[oax]|gender|sex|sexual|transgender|lgbt\w*|pronouns?|citizen\w*|nationalit\w*|visas?|sponsor\w*|immigra\w*|criminal|convict\w*|felon\w*|religio\w*|pregnan\w*|salar(?:y|ies)|compensation|pay|payroll|wages?|consent\w*|government|federal|clients?|customers?)\b/;
const OPT_WORK = /\b(?:(?:stem\s+)?opt|cpt|optional\s+practical\s+training|curricular\s+practical\s+training)\b(?:\s+\w+){0,8}?\s+(?:to|in\s+order\s+to)\s+(?:begin|start|continue|commence|extend)\s+(?:\w+\s+){0,2}?(?:employment|working|work)\b/;
/** jr6 RULES R3 (ADP-7: ADP's "Select currency type", fixtures/adp/questions): the currency the person is paid in, asked
 *  for; never a yes or no about one, nor a currency as a field of work ("currency trading"). */
const CURRENCY = /\bcurrency\b/;
const CURRENCY_NOT = /\bcurrency\s+(?:trading|exchange|markets?|risk|conversion|hedging|operations|management)\b|\bforeign\s+currency\b/;
/** jr6 fix (RULES-R51): on a text box, only a label that is the currency itself ("Currency", "Desired Salary currency",
 *  "Currency code"): "What is your expected salary? Please specify the currency." asks for the pay, in a currency. */
const CURRENCY_ALONE = /^(?:(?:select|choose|enter|your|the|preferred|desired|expected|salary|pay|compensation|wage|rate)\s+)*currency(?:\s+(?:type|code))?$/;
/** jr6 RULES R3 (JZ-11: JazzHR's "Will you be working from inside the United States?" on invaluable-form, "Are you able
 *  to work remotely from a state within the United States?" on wellhive-submitting; "Do you currently reside in the
 *  United States?"): whether the person lives or will work inside the place named last (a country: policy.ts
 *  inCountryValue reads it), asked yes or no; never a county, a city, an area or a state ("Do you currently reside in Los
 *  Angeles County?", "in the Denver Metro area?": the AI's, as before). */
export const IN_COUNTRY = /^(?:will|would|do|are|can|could)\s+you\s+(?:\w+\s+){0,4}?(?:(?:live|living|reside|residing|located|based)\b(?:\s+\w+){0,5}?\s+(?:inside|within|in)|(?:work|working)\b(?:\s+\w+){0,4}?\s+(?:inside|within|from\s+(?:\w+\s+){0,3}?(?:inside|within|in)))\s+(?:the\s+)?(?!(?:a|an|any|one|this|that|our|your|which|what)\b)(?!(?:\w+\s+){0,3}?(?:county|counties|area|metro|metropolitan|city|town|region|district|borough|parish|state|province|office|campus)\b)(\w+(?:\s+\w+){0,3})$/;
/** 2026-12-17 (the owner's screenshot: "Is your primary residence in the United States?", sent to TailorIT's AI to be
 *  read): whether the person's residence is in a country it names, asked of the residence (policy.ts inCountryValue
 *  reads the place, a state as asksNamedRegion's); never a county, a city or an area, as IN_COUNTRY. */
const RESIDENCE_IN = /^is\s+your\s+(?:(?:primary|permanent|current|main|principal|legal|usual|home)\s+)*(?:place\s+of\s+)?residen(?:ce|cy)\s+(?:currently\s+)?(?:located\s+)?(?:inside|within|in)\s+(?:the\s+)?(?!(?:a|an|any|one|this|that|our|your|which|what)\b)(?!(?:\w+\s+){0,3}?(?:county|counties|area|metro|metropolitan|city|town|region|district|borough|parish|office|campus)\b)\w+(?:\s+\w+){0,3}$/;
/** jr7 RULES-7 R2 (RBP7-08, Rippling's required "<employer> can only hire candidates with a primary residence in the
 *  following States: AZ, CA, … TX, …", snapshot7 rippling1; BambooHR's "Do you currently reside in one of the states
 *  where <employer> is au…", snapshot7 bamboohr2): whether the person lives in one of the states a question lists.
 *  2026-12-15 (the owner's Greenhouse screenshot: "This role requires you to be based in one of the following eligible
 *  states prior to your start date. Do you currently reside in, or are you willing and able to relocate to, one of the
 *  states listed below before your start date?", read as the start date): a word or two before the states ("the
 *  following eligible states"), and a move to them asked in between ("reside in, or … relocate to, one of the states
 *  listed below"), which policy.ts inListedRegionValue answers from the relocation answer.
 *  2026-12-17 (the owner: "why is it not answered? I've already checked all AI on settings", "Do you currently reside
 *  or are open to relocating in one of the following states: Arizona, California, … Texas, Utah, Washington, or
 *  Wisconsin?", read as the relocation preference and left while that is unset): a move offered beside the residence
 *  ("reside or are open to relocating in", "live in or are you willing to move to"), the address answering it first. */
const IN_LISTED_REGIONS = /\b(?:residen(?:ce|cy|t|ts)|resides?|reside|live|lives|located|based)\b(?:\s+\w+){0,4}?\s+in\s+(?:one\s+of\s+)?the\s+(?:following|listed|below)\s+(?:\w+\s+){0,2}?(?:states|provinces|regions)\b|\b(?:reside|live|located|based)\s+in\s+(?:(?:\w+\s+){1,10}?(?:to|in)\s+)?one\s+of\s+the\s+(?:\w+\s+){0,2}?(?:states|provinces|regions)\s+(?:where|in\s+which|listed|below)\b|\b(?:resides?|residing|live|lives|living|located|based)\b(?:\s+in)?\s+or\s+(?:\w+\s+){0,5}?(?:relocat\w*|move|moving)\s+(?:in|to|into)\s+(?:one\s+of\s+)?the\s+(?:following|listed|below)\s+(?:\w+\s+){0,2}?(?:states|provinces|regions)\b/;
/** jr6 RULES R3 (JZ-11): never a preference, a move, a commute or travel ("Are you willing to relocate to the United
 *  States?"), and never the right to work there (work authorization's own question). */
const IN_COUNTRY_NOT = /\b(?:willing|open|prepared|happy|want|wish|like|prefer|plan|planning|intend|intending|relocat\w*|move|moving|commut\w*|travel\w*|authori[sz]\w*|eligib\w*|permit\w*|entitled|right|legal\w*|lawful\w*|citizen\w*|visas?|sponsor\w*|resident|residency|remote\s+role)\b/;
/** 2026-12-14 (the owner's JazzHR report: "For important payroll matters, do you reside in the greater Boston area or
 *  in Massachusetts?"): whether the person lives in a state or province the question names, asked yes or no anywhere in
 *  the label. The address answers it (policy.ts inListedRegionValue); TailorIT's AI is never sent the address, so it
 *  could only guess. One that names no state is the AI's, as before; never a list of states (IN_LISTED_REGIONS, tried
 *  first), a move, a commute or travel (IN_COUNTRY_NOT). */
const IN_NAMED_REGION = /\b(?:do|are)\s+you\s+(?:currently\s+|presently\s+|now\s+|still\s+)?(?:live|living|reside|residing|located|based)\s+(?:with)?in\s+\w/;
/** Never a list, a move or travel; never "What country do you live in?" (a place asked for, not named), nor one whose
 *  place is only a county, a city or an area ("Do you currently reside in Los Angeles County?": the AI's, as before). */
const IN_NAMED_REGION_NOT = new RegExp(`${IN_COUNTRY_NOT.source}|\\b(?:following|listed|below|one\\s+of)\\b`
  + '|\\b(?:what|which|where)\\s+(?:\\w+\\s+){0,3}?(?:do|are)\\s+you\\b'
  + '|\\b(?:county|counties|city|town|borough|parish|district|metro|metropolitan|area|region|vicinity)$');
/** Whether a normalized label asks if the person lives in a state it names (IN_NAMED_REGION), not in one of a list. */
export function asksNamedRegion(label: string): boolean {
  return (IN_NAMED_REGION.test(label) || RESIDENCE_IN.test(label)) && !IN_NAMED_REGION_NOT.test(label)
    && !IN_LISTED_REGIONS.test(label);
}
/** jr6 RULES R3 (U-11: UltiPro's "Former Name", fixtures/ultipro/application and resume-review): a former, previous,
 *  prior, maiden or other name, which the profile never holds: left as the page has it, never asked of an AI. */
const FORMER_NAME = /^(?:(?:your|any)\s+)?(?:former|previous|prior|maiden|other)\s+(?:(?:last|first|legal|family|full)\s+)?names?(?:\s+(?:used|if\s+any|if\s+applicable))*$|^name\s+at\s+birth$/;
/** jr6 RULES R4 (WD-25: Workday's "Prefix" in Legal Name, fixtures resolvetech-source-open, s2-exelixis-state-open): a
 *  name's prefix, salutation or honorific, which the profile never holds (classifyRules reads a "Title" whose options
 *  are honorifics so). */
const PREFIX = /^(?:(?:name|your)\s+)?(?:prefix|salutation|honorific)(?:\s+name)?$/;
/** jr6 RULES R4 (ICIMS-25: NYU's iCIMS "Did You Graduate?" in an education block, fixtures jr6-nyu-profile-parsed): the
 *  entry's graduation, asked yes or no. */
const GRADUATED = /^(?:did|have)\s+you\s+graduated?(?:\s+from\s+(?:this|the)\s+(?:school|program|institution|university|college))?$|^graduated$/;
/** jr6 RULES R4 (ADP-14: ADP's "Address Line 3", fixtures/adp/personal; Oracle's, hjf-apply-section): an address's third
 *  line, which the profile never holds. */
const ADDRESS_LINE3 = /^(?:street\s+)?address\s*(?:line\s*)?3$/;
/** jr6 RULES R4 (ADP-16: ADP's desired-salary Annually | Hourly radios, "<block title> pay basis" by the label contract
 *  of FIXPLAN §3.2): the period the pay is asked in. jr6 fix (RULES-R68-PAY-BASIS-NEAR-MISS): only a label that ends
 *  with it ("… pay basis", "Desired Salary period"); a pay frequency asked for ("Please indicate your preferred pay
 *  frequency", how often payroll pays) is no period of the expected pay. */
// jr7 RULES-7 (ICIMS7-V3, iCIMS's arc-onesolutions "Desired Salary" Time Frame select, "Desired Salary time frame" by the
// label contract of FIX7PLAN §3.3, snapshot7 iCIMS1): or its time frame.
const PAY_BASIS = /\b(?:pay|salary|compensation|wage|rate)\s+(?:basis|period|time\s*frame)$/;
/** jr6 RULES R4 (ADP-18: ADP's "How would you like to provide the candidate's resume?", Upload File | Enter Professional
 *  Details, fixtures jr6-resume-choice): how the résumé is given, chosen; never a consent. */
const RESUME_METHOD = /\bhow\s+(?:would|do|will|can)\s+you\s+(?:like\s+to\s+|want\s+to\s+|prefer\s+to\s+)?(?:provide|submit|share|send|add|give|attach|upload)\s+(?:the\s+candidates?\s+|your\s+|a\s+|the\s+)?(?:resume|cv)\b/;
/** jr6 RULES R4 (ADP-20: ADP's "Are you a high school graduate or passed the GED?", fixtures jr6-questions2-blank): a
 *  high-school diploma or its equivalent, asked yes or no. */
const HIGH_SCHOOL = /\bhigh\s+school\s+(?:graduate|diploma|degree|education)\b|\bged\b|\bg\s+e\s+d\b/;
/** jr6 fix (RULES-R70): what may stand between two of HIGH_SCHOOL's phrases ("… graduate or passed the GED"), and after
 *  the last ("… diploma or (its) equivalent"); anything else asks for more than the diploma. 2026-12-17 (the owner's
 *  screenshot: "Do you have a High School Diploma or GED equivalent?", sent to TailorIT's AI to be read): the
 *  equivalent named right after the last ("GED equivalent"). */
const DIPLOMA_BETWEEN = /^\s+or\s+(?:(?:have\s+|has\s+)?(?:passed|completed|obtained|earned|received|hold|have)\s+)?(?:the\s+|a\s+|an\s+|its\s+)?$/;
const DIPLOMA_AFTER = /^(?:\s+(?:equivalent|equivalency)(?:\s+(?:diploma|certificate|degree|test|exam|education))?)?(?:\s+or\s+(?:(?:have\s+|has\s+)?(?:passed|completed|obtained|earned|received|hold|have)\s+)?(?:the\s+|a\s+|an\s+|its\s+)?(?:equivalent|equivalency|high\s+school\s+equivalency|ged|g\s+e\s+d)(?:\s+(?:diploma|certificate|degree|test|exam|education))?)*\s*$/;
/** jr6 fix (RULES-R70: "Do you have a high school diploma and a valid driver's license?", VHL's "Question 1: Do you have
 *  a minimum of a High School diploma or GED along with relevant/required work experience?"): whether a question asks
 *  for the diploma (or its equivalent) and nothing more; a compound question is the AI's, as before. */
function asksDiplomaAlone(text: string): boolean {
  const found = [...text.matchAll(new RegExp(HIGH_SCHOOL.source, 'g'))];
  if (found.length === 0) return false;
  const first = found[0]!;
  const last = found.at(-1)!;
  if (/\b(?:and|with|along|plus|also)\b/.test(text.slice(0, first.index))) return false;
  for (let at = 1; at < found.length; at += 1) {
    const before = found[at - 1]!;
    if (!DIPLOMA_BETWEEN.test(text.slice(before.index + before[0].length, found[at]!.index))) return false;
  }
  return DIPLOMA_AFTER.test(text.slice(last.index + last[0].length));
}
/** jr6 RULES R4 (JV-19: VHL's "Mailing Address, if different from above", fixtures jr6-vhl-step1): a second address
 *  asked only where it differs, which the profile never holds. */
const ADDRESS_IF_DIFFERENT = /\b(?:mailing|postal|address)\b(?:\s+\w+){0,4}?\s+if\s+(?:it\s+is\s+)?different\s+(?:from|than)\s+(?:the\s+)?(?:above|home|current|permanent|residential|physical|your)\b/;
/** jr6 RULES R4 (SR-13: SmartRecruiters' "Facebook", fixtures/smartrecruiters/xplor-one-click): a Facebook link's own
 *  box; Jobright keeps only a facebook.com address there (cited). */
const FACEBOOK = /^(?:your\s+)?facebook(?:\s+(?:profile|page|url|link|username|user\s+name|handle|account))*$/;

/** jr8 ICIMS (snapshot11, careers-healthedge's Candidate Profile: a required text box "Email Verification", rcf2020,
 *  beside its Email; SmartRecruiters' "Confirm your email", SuccessFactors' "Retype Email Address" alike): the email
 *  typed again, anchored, so a code sent to the email ("Email verification code") is never it. */
const EMAIL_AGAIN = /^(?:please\s+)?(?:confirm|verify|re\s?enter|re\s?type|repeat)\s+(?:your\s+)?e\s?mail(?:\s+address)?(?:\s+again)?$|^e\s?mail(?:\s+address)?\s+(?:verification|confirmation|again)$/;
/** API 10 (2026-12-07, RippleHire's application at Mphasis: a required "Email ID", the Indian-English name of an email
 *  address, which label.email never read, so the person's email was left for them): the email itself, anchored, so
 *  another's ("Email ID of your referrer") or an employee number is never it. */
const EMAIL_ID = /^(?:your\s+)?(?:personal\s+)?e\s?mail\s+id$/;

/** A jr6 label rule: its pattern, the category (or none, for a section or kind it does not fit). */
interface Jr6Rule {
  id: string;
  re: RegExp;
  unless?: RegExp;
  category: FieldCategory | ((ctx: RuleCtx, found: RegExpExecArray) => FieldCategory | null);
  strength: RuleStrength;
}

/** 2026-12-14 (cross-check): other names named in a box of text only, as TailorIT's Prepare reads them; on a list or a
 *  box they are whether there are any, asked (label.other-names-asked), or TailorIT's AI's to name once. */
const TYPED_NAMES = (c: RuleCtx): FieldCategory | null => (c.kind === 'text' || c.kind === 'textarea'
  ? 'identity.formerName' : null);

/** The jr6 rules, tried in order before §8.3's list, each on a kind its category holds. */
const JR6_RULES: readonly Jr6Rule[] = [
  // jr6 fix (RULES-R11): a list takes one part of the date (its month or its day), never the whole date.
  { id: 'label.signature-date', re: SIGNATURE_DATE, strength: 'strong', category: (c, found) => ((c.kind === 'select'
    || c.kind === 'combobox') && (found[1] ?? found[2]) === undefined ? null : 'consent.signatureDate') },
  { id: 'label.form-language', re: FORM_LANGUAGE, category: 'languages.formLanguage', strength: 'strong' },
  // jr7 RULES-7 R2 (WD7V-02).
  { id: 'label.preferred-language', re: PREFERRED_LANGUAGE, category: 'languages.preferred', strength: 'normal' },
  { id: 'label.employee-id', re: EMPLOYEE_ID, category: 'identity.employeeId', strength: 'strong' },
  { id: 'label.county', re: COUNTY, unless: YES_NO_QUESTION, category: 'address.county', strength: 'normal' },
  { id: 'label.policy-residence', re: POLICY_RESIDENCE, category: 'location.policyResidence', strength: 'strong' },
  { id: 'label.employee-referred', re: REFERRED_BY_EMPLOYEE, category: 'referral.employeeReferred',
    strength: 'normal' },
  { id: 'label.resides-in', re: RESIDES_IN, category: 'location.residesIn', strength: 'normal' },
  // U-02: by the section's kind (sectionKindOf); in any other section the part names no date the profile holds.
  { id: 'label.period-part', re: PERIOD_PART, strength: 'normal', category: (c, found) => (c.section === 'other' ? null
    : found[1] === 'from' ? `${c.section}.startDate` : `${c.section}.endDate`) },
  // jr6 RULES R2 (WD-30).
  { id: 'label.opt', re: OPT_WORK, category: 'workAuth.opt', strength: 'strong' },
  // jr6 RULES R3 (WD-29, ICIMS-21, JV-8, JZ-9, ICIMS-26, JV-16).
  { id: 'label.military-training', re: MILITARY_TRAINING, category: 'screening.militaryTraining', strength: 'normal' },
  { id: 'label.residence-state', re: RESIDENCE_STATE, category: 'address.region', strength: 'normal' },
  { id: 'label.work-state', re: WORK_STATE, category: 'address.region', strength: 'normal' },
  // jr6 fix (RULES-R48-TZ): the label is the time zone's own and nothing else (anchored), as strong as the form's
  // language's, so a search may choose a single zone's result (frame.ts: a remote typeahead chooses in the fill band).
  { id: 'label.time-zone', re: TIME_ZONE, category: 'preferences.timeZone', strength: 'strong' },
  { id: 'label.in-time-zone', re: IN_TIME_ZONE, category: 'location.inTimeZone', strength: 'normal' },
  // 2026-12-14 (the owner's JazzHR report): a zone to work in, from the address's state.
  { id: 'label.work-in-time-zone', re: WORK_IN_TIME_ZONE, unless: WORK_IN_TIME_ZONE_NOT, category: 'location.inTimeZone',
    strength: 'normal' },
  // 2026-12-14 (the owner's JazzHR report): fluent in a language the question names, from the profile's languages.
  { id: 'label.fluent-in', re: FLUENT_IN, category: (c) => (LANGUAGE_PROFICIENCY.test(c.label) ? 'languages.proficiency'
    : null), strength: 'normal' },
  { id: 'label.years-in', re: YEARS_IN, category: 'experience.yearsIn', strength: 'normal' },
  // 2026-12-16 (§65): N years of something's experience, named before the word (YEARS_OF).
  { id: 'label.years-of', re: YEARS_OF, category: 'experience.yearsIn', strength: 'normal' },
  { id: 'label.experience-with', re: EXPERIENCE_WITH, unless: EXPERIENCE_WITH_NOT, category: 'skills.experienceWith',
    strength: 'normal' },
  // jr6 RULES R3 (ADP-7, JZ-11, U-11).
  // jr6 fix (RULES-R51): the word anywhere on a list (FIXPLAN item 51: select, combobox); on a text box only the
  // currency's own label (CURRENCY_ALONE), never a pay question that asks for its currency too.
  { id: 'label.currency', re: CURRENCY, unless: new RegExp(`${YES_NO_QUESTION.source}|${CURRENCY_NOT.source}`),
    category: (c) => (c.kind === 'text' && !CURRENCY_ALONE.test(c.label) ? null : 'salary.currency'),
    strength: 'normal' },
  { id: 'label.in-country', re: IN_COUNTRY, unless: IN_COUNTRY_NOT, category: 'location.inCountry', strength: 'normal' },
  // 2026-12-17 (the owner's screenshot): a residence asked of itself (RESIDENCE_IN).
  { id: 'label.residence-in', re: RESIDENCE_IN, category: 'location.inCountry', strength: 'normal' },
  // jr7 RULES-7 R2 (RBP7-08).
  { id: 'label.in-listed-regions', re: IN_LISTED_REGIONS, category: 'location.inListedRegion', strength: 'normal' },
  // 2026-12-14 (the owner's JazzHR report): one state or more the question names, from the address.
  { id: 'label.in-named-region', re: IN_NAMED_REGION, unless: IN_NAMED_REGION_NOT, category: 'location.inListedRegion',
    strength: 'normal' },
  { id: 'label.former-name', re: FORMER_NAME, category: TYPED_NAMES, strength: 'strong' },
  // jr6 RULES R4 (WD-25, ICIMS-25, ADP-14, ADP-16, ADP-18, ADP-20, JV-19, SR-13).
  { id: 'label.prefix', re: PREFIX, category: 'identity.prefix', strength: 'strong' },
  { id: 'label.graduated', re: GRADUATED, category: 'education.graduated', strength: 'normal' },
  { id: 'label.address3', re: ADDRESS_LINE3, category: 'address.line3', strength: 'strong' },
  { id: 'label.pay-basis', re: PAY_BASIS, category: 'salary.period', strength: 'normal' },
  { id: 'label.resume-method', re: RESUME_METHOD, category: 'application.resumeMethod', strength: 'normal' },
  // jr6 fix (RULES-R70): only a question of the diploma alone (asksDiplomaAlone).
  { id: 'label.high-school', re: HIGH_SCHOOL, category: (c) => (YES_NO_QUESTION.test(c.label)
    && asksDiplomaAlone(c.label) ? 'education.highSchool' : null), strength: 'normal' },
  { id: 'label.address-if-different', re: ADDRESS_IF_DIFFERENT, category: 'address.mailing', strength: 'normal' },
  { id: 'label.facebook', re: FACEBOOK, category: 'links.facebook', strength: 'strong' },
  // jr8 ICIMS: the email typed again is the email, never the AI's.
  { id: 'label.email-again', re: EMAIL_AGAIN, category: 'contact.email', strength: 'strong' },
  // API 10 RippleHire: "Email ID" is the email.
  { id: 'label.email-id', re: EMAIL_ID, category: 'contact.email', strength: 'strong' },
];

/** The first jr6 rule (or the first of `rules`) that reads `text` on a field of this kind, or null. */
function jr6Hit(text: string, ctx: RuleCtx, rules: readonly Jr6Rule[] = JR6_RULES): LabelRuleHit | null {
  for (const rule of rules) {
    const found = rule.re.exec(text);
    if (found === null || (rule.unless?.test(text) ?? false)) continue;
    const category = typeof rule.category === 'function' ? rule.category(ctx, found) : rule.category;
    if (category !== null && kindAllowed(category, ctx.kind)) return hitOf(rule, category);
  }
  return null;
}

// ── 2026-12-13: the basic information (the owner: "Country, City, County, I have a preferred or chosen name, ... should
// be in profile info. so they should be filled from profile(not AI, or the other). Current Profile info is not
// enough"; "Profile should include all possible choice") ──────────────────────────────────────────────────────────────

/** How to say the name ("Name Pronunciation", "How do you pronounce your name?"). */
const NAME_PRONUNCIATION = /^(?:(?:your|preferred)\s+)?(?:name\s+)?pronunciation(?:\s+(?:of\s+(?:your\s+)?name|guide))?$|^how\s+(?:do\s+you|should\s+we|would\s+you\s+like\s+us\s+to|to)\s+pronounce\s+(?:your\s+)?(?:first\s+|last\s+|full\s+|preferred\s+)?name$|^phonetic\s+(?:spelling\s+of\s+(?:your\s+)?)?name$|^(?:first\s+|last\s+)?name\s+phonetic(?:\s+spelling)?$/;
/** Other names the person has used, besides FORMER_NAME's ("Previously used names", "Aliases", "Other names you have
 *  used"). 2026-12-14 (cross-check: UKG's and ADP's "You may enter one or multiple previously used names, including
 *  legal names or nicknames, by separating them with commas.", as the label or under a bare "Names", took the preferred
 *  name): names used before, anywhere in the label, as TailorIT's Prepare reads them. */
const OTHER_NAMES = /^(?:(?:please\s+)?(?:list|enter|provide)\s+)?(?:any\s+)?(?:other|previous|former|prior)\s+names?\s+(?:you\s+(?:have\s+)?(?:used|gone\s+by|been\s+known\s+by)|used)(?:\s+(?:if\s+(?:any|applicable)|before))?$|\b(?:previously|formerly)\s+used\s+names?\b|^(?:aliases|alias|also\s+known\s+as)(?:\s+names?)?$/;
/** 2026-12-14 (cross-check: "Have you ever used any other names?" as a Yes/No went to TailorIT's AI): whether the person
 *  has used another name, asked ("Have you used any other names?", "Have you ever been known by another name?", "Has
 *  your name ever been changed?"), as TailorIT's Prepare reads it: Yes where the profile lists other names, else the
 *  person's (values.ts). */
export const OTHER_NAMES_ASKED = /^(?:have|has|do|did)\s+you\s+(?:ever\s+)?(?:used|gone\s+by|been\s+known\s+(?:by|as)|had|worked\s+under)\s+(?:any\s+)?(?:other|another|a\s+different|different|previous|former|prior|maiden)\s+(?:(?:legal|last|first|full)\s+)?names?\b|^(?:have|has)\s+your\s+(?:legal\s+)?name\s+(?:ever\s+)?(?:been\s+)?changed\b/;
/** A lone box that says the person has a preferred or chosen name in two words ("Preferred or Chosen Name"). */
const PREFERRED_NAME_BOX = /^(?:preferred|chosen)\s+(?:or\s+(?:preferred|chosen)\s+)?(?:first\s+)?name$/;
/** A second contact's word: "Secondary Phone", "Alternate Email", "Backup phone number". */
const SECOND_WORD = String.raw`(?:secondary|alternate|alternative|alt|additional|second|2nd|backup|other|another)`;
const PHONE_WORDS = String.raw`(?:(?:(?:tele)?phone|mobile|cell(?:\s?phone)?)(?:\s+(?:number|no|num))?|contact\s+(?:phone\s+)?number)`;
/** A second phone number (the survey: "Secondary Phone", "Secondary Phone Number", "Alternate Phone"), never the main one
 *  ("Home Phone", "Business Phone" stay the profile's one number, label.phone). */
const ALT_PHONE = new RegExp(String.raw`^(?:(?:your|an?)\s+)?${SECOND_WORD}\s+${PHONE_WORDS}$|^(?:(?:tele)?phone|mobile|cell)(?:\s+(?:number|no))?\s+(?:2|two)$|\b(?:provide|enter|give|list|add)\s+(?:us\s+)?(?:with\s+)?(?:an?\s+)?${SECOND_WORD}\s+${PHONE_WORDS}\b`);
/** A second email address (the survey: "Secondary Email", "Alternate Email", Workable's "Please provide an alternate
 *  email address we can use to contact you if needed."). */
const ALT_EMAIL = new RegExp(String.raw`^(?:(?:your|an?)\s+)?${SECOND_WORD}\s+(?:contact\s+|personal\s+)?e\s?mail(?:\s+(?:address|id))?$|^e\s?mail(?:\s+address)?\s+(?:2|two)$|\b(?:provide|enter|give|list|add)\s+(?:us\s+)?(?:with\s+)?(?:an?\s+)?${SECOND_WORD}\s+e\s?mail(?:\s+address)?\b`);
/** How the person likes to be contacted ("Preferred Contact Method", "What is your preferred method of
 *  communication?"). */
const CONTACT_METHOD = /^(?:what\s+is\s+)?(?:your\s+)?(?:preferred|primary|best|preferable)\s+(?:(?:method|mode|means|way|form)\s+(?:of|for)\s+(?:contact(?:ing\s+you)?|communication|correspondence|reaching\s+you)|contact\s+(?:method|preference|channel)|communication\s+(?:method|preference|channel))$|^how\s+(?:would|do|should)\s+(?:you\s+(?:like|prefer)\s+(?:to\s+be\s+contacted|us\s+to\s+(?:contact|reach)\s+you)|we\s+(?:best\s+)?(?:contact|reach)\s+you)$|^(?:contact|communication)\s+(?:method|preference)s?$/;
/** On-call work ("Are you available to participate in an on-call rotation?"), never its pay. */
const ON_CALL = /\bon\s+call\b/;
const PAY_WORDS = /\b(?:pay|paid|rate|rates|salary|wage|wages|compensation|compensated|stipend|exempt|eligible|eligibility|entitled|entitlement)\b/;
/** Overtime worked ("Will you work overtime if required?"), never its pay. */
const OVERTIME = /\b(?:work|working|available\s+for|willing\s+to\s+work|able\s+to\s+work)\b(?:\s+\w+){0,3}?\s+overtime\b|^overtime(?:\s+(?:availability|willingness))?$|\bovertime\s+(?:if|when|as)\s+(?:required|needed|necessary)\b/;
/** The days a week asked of the person in the office (OFFICE_DAYS): a digit or a word. */
const DAY_COUNT = String.raw`(\d|one|two|three|four|five|six|seven)`;
const WEEK_DAYS = String.raw`days?\s+(?:a|per|each|every)\s+week`;
/** Working N days a week in the office (the survey: "Are you able to work from our San Francisco HQ 3 days per week?",
 *  "Are you happy to work from our office at least 3 days a week?", "This role requires working in our New York City
 *  office four days per week. …"), captured: N. */
const OFFICE_DAYS = new RegExp(String.raw`\b(?:work(?:ing)?|be|come\s+(?:in)?to|commut\w*\s+to|report\s+to)\s+(?:(?:from|in|at|into|out\s+of)\s+)?(?:(?:our|the|an?|your)\s+)?(?:\w+\s+){0,4}?(?:office|offices|hq|headquarters|campus|site|location|studio)\s+(?:for\s+)?(?:at\s+least\s+|a\s+minimum\s+of\s+|minimum\s+|up\s+to\s+)?${DAY_COUNT}\s+${WEEK_DAYS}\b|\b(?:in\s+(?:the\s+)?office|on\s?site|in\s+person)\s+(?:for\s+)?(?:at\s+least\s+|a\s+minimum\s+of\s+|minimum\s+|up\s+to\s+)?${DAY_COUNT}\s+${WEEK_DAYS}\b`);
/** 2026-12-16 (§65, Notion's "We work from our offices on Mondays, Tuesdays, and Thursdays (Anchor Days). … Are you
 *  able to commit to working from one of our offices on Anchor Days each week?"): working in the office on the
 *  weekdays it names, two of them at least (captured: officeDaysAsked counts them). */
const OFFICE_WEEKDAYS = /\b(?:work|working|be|come\s+(?:in)?to)\s+(?:(?:from|in|at|into)\s+)?(?:(?:our|the|one\s+of\s+our)\s+)?(?:\w+\s+){0,3}?(?:office|offices|hq|headquarters|campus|site)\s+(?:on\s+)?((?:(?:mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|saturdays?|sundays?)\s+(?:(?:and|or)\s+)?){1,6}(?:mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|saturdays?|sundays?))\b/;
/** How many days a week in the office, asked for a number. */
const OFFICE_DAYS_ASKED = /^how\s+many\s+days\s+(?:a|per|each)\s+week\s+(?:can|could|would|are|will)\s+you\b(?:\s+\w+){0,4}?\s+(?:in\s+(?:the\s+)?office|on\s?site|in\s+person)\b/;
/** The hours a week the person can work: asked for a number ("How many hours per week can you work?") or as yes or no
 *  of N hours ("Are you available to work 16 hours per week?", captured: N). */
const HOURS_ASKED = /^(?:how\s+many\s+hours\s+(?:a|per|each)\s+week|(?:desired|preferred|available|expected)\s+(?:weekly\s+)?hours(?:\s+(?:a|per)\s+week)?|hours\s+(?:available\s+)?(?:a|per)\s+week|weekly\s+hours(?:\s+available)?|number\s+of\s+hours\s+(?:available\s+)?(?:a|per)\s+week)\b/;
const HOURS_N = /\b(?:work|available\s+(?:to\s+work|for)|commit\s+to|able\s+to\s+work|provide)\s+(?:at\s+least\s+|a\s+minimum\s+of\s+|minimum\s+(?:of\s+)?|up\s+to\s+|approximately\s+|around\s+)?(\d{1,2})\s+(?:or\s+more\s+)?hours?\s+(?:a|per|each|every)\s+week\b/;
const HOURS_NOT = /\bcurrently\b|\bcurrent\s+(?:job|role|position|employer)\b|\b(?:pay|salary|rate|wage|overtime|travel|commute)\b/;
/** The shifts the person works ("Which shifts are you available to work?", "Are you able to work nights?"). */
const WORK_SHIFTS = /^(?:which|what)\s+shifts?\b|\bshifts?\s+(?:preference|preferences|availability|preferred|desired)\b|\b(?:preferred|desired|available)\s+shifts?\b|\b(?:available|able|willing)\s+to\s+work\s+(?:the\s+|a\s+|an\s+)?(?:nights?|evenings?|overnights?|(?:night|evening|overnight|day|graveyard|rotating|first|second|third)\s+shifts?)\b|^(?:work\s+)?shifts?$|\b(?:work|working)\s+(?:a\s+)?rotating\s+shifts?\b/;
/** The days the person works ("Which days are you available to work?", "Are you able to work weekends?"). */
const AVAILABLE_DAYS = /^(?:which|what)\s+days?\s+(?:of\s+the\s+week\s+)?(?:are\s+you|can\s+you|would\s+you\s+be|do\s+you)\s+(?:available|able|willing|work|prefer)\b|^(?:days?\s+(?:of\s+the\s+week\s+)?(?:available|availability)|available\s+days|availability\s+days|days\s+available(?:\s+to\s+work)?)$|\b(?:available|able|willing)\s+to\s+work\s+(?:on\s+)?(?:the\s+)?weekends?\b|\bweekend\s+(?:work|shifts?|availability)\b|\bwork\s+(?:on\s+)?weekends?\b/;
/** A kind of work, as the forms name one. */
const EMPLOYMENT_TYPE_WORD = String.raw`(?:full\s+time|part\s+time|temporary|temp|seasonal|contract|contractor|freelance|per\s+diem|internship|intern|permanent)`;
/** The kinds of work the person wants ("Desired Type of Employment", "What kind of work are you looking for?", "Are you
 *  looking for full-time work?", "Are you interested in being considered for a temporary assignment?"). */
const EMPLOYMENT_TYPE = new RegExp(String.raw`^(?:type|kind)s?\s+of\s+(?:employment|position|job|work)(?:\s+(?:desired|preferred|sought|wanted))?$|^(?:(?:your|the)\s+)?(?:desired|preferred|sought)\s+(?:type\s+of\s+|kind\s+of\s+)?(?:employment|position|job|work)(?:\s+type)?$|^(?:employment|job|position|work)\s+type(?:\s+(?:desired|preferred|sought))?$|^(?:what|which)\s+(?:kinds?|types?)\s+of\s+(?:work|employment|positions?|jobs?|roles?|opportunit\w*)\s+(?:are\s+you|would\s+you\s+be|do\s+you)\s+(?:looking\s+for|interested\s+in|seeking|want|prefer)\b|\b(?:are|would)\s+you\s+(?:be\s+)?(?:looking\s+for|seeking|interested\s+in|open\s+to|available\s+for)\s+(?:an?\s+)?${EMPLOYMENT_TYPE_WORD}\b|\bconsidered\s+for\s+(?:an?\s+)?${EMPLOYMENT_TYPE_WORD}\s+(?:assignments?|positions?|roles?|work|jobs?|employment|opportunit\w*)\b`);
/** A driver's license held ("Do you have a valid driver's license?", "Valid driver's license"), never its number,
 *  state or class, nor a license named in another question ("… which requires a valid driver's license, are you at
 *  least 18 …?"). */
const DRIVERS_LICENSE = /^(?:do|does|have|has|will|would|can|are)\s+you\s+(?:currently\s+)?(?:have|possess|hold|own|carry|maintain)\s+(?:an?\s+)?(?:(?:valid|current|active|clean|full|unrestricted)\s+)*(?:(?:us|state)\s+)?driv(?:er|ers|ing)\s+licen[cs]es?\b|^(?:(?:valid|current)\s+)?driv(?:er|ers|ing)\s+licen[cs]es?(?:\s+(?:held|status))?$|^i\s+(?:have|hold|possess)\s+(?:an?\s+)?(?:valid\s+)?driv(?:er|ers|ing)\s+licen[cs]es?\b/;
const DRIVERS_LICENSE_NOT = /\b(?:number|no|num|state|class|expir\w*|issu\w*|copy|upload|province|country|date|attach\w*)\b/;
/** A yes-or-no question joined to another ("… and are you able to …?"): the AI's, as before. */
const JOINED_QUESTION = /\b(?:and|or)\s+(?:are|do|can|will|would|have|is|did)\s+you\b/;
/** 2026-12-13 (the review: "Did you work overtime?", "Were you on call?", "Have you participated in an on-call rotation
 *  before?" and "Do you currently work weekends?" were answered from the work the person wants): a question about work
 *  done, now or before (a job's, the person's experience), never the work the person wants; read as before. */
const WORK_DONE = /^(?:did|were|was|had)\s+you\b|\b(?:did|were)\s+you\s+(?:\w+\s+){0,2}?(?:work|works|worked|working)\b|\bhave\s+you\s+(?:ever\s+|previously\s+|already\s+)?(?:\w+\s+){0,2}?(?:worked|been|participated|served|done|held|performed|taken|covered|had)\b|\b(?:previously|in\s+the\s+past)\b|\bbefore$|\bexperiences?\b|\b(?:currently|presently)\s+(?!(?:available|able|willing|open|eligible|interested|seeking|looking|considering)\b)\w+|\b(?:previous|prior|last|current|past|present|most\s+recent)\s+(?:job|role|position|employer|employment|company|workplace)\b/;
/** 2026-12-13 (the review: "Are you available to work evenings and weekends?" was answered by the evening shift alone):
 *  the days a shift question names besides (weekends, named days, holidays), and the shifts a days question names
 *  besides. Two topics in one question are the AI's or the person's, as before. */
const NAMES_DAYS = /\b(?:weekends?|weekdays?|holidays?|(?:mon|tues|wednes|thurs|fri|satur|sun)days?)\b/;
const NAMES_SHIFT = /\b(?:evenings?|nights?|overnights?|mornings?|afternoons?|graveyard|holidays?)\b|(?<!\bweekend\s)\bshifts?\b/;
/** Transportation to work ("Do you have reliable transportation?", "… to and from work?"), asked as yes or no. */
const TRANSPORTATION = /\b(?:reliable|dependable|own|personal)\s+(?:means\s+of\s+|form\s+of\s+)?(?:transportation|transport|vehicle|car|automobile)\b|\baccess\s+to\s+(?:a\s+)?(?:reliable\s+|dependable\s+)?(?:vehicle|car|transportation)\b|\btransportation\s+to\s+(?:and\s+from\s+)?(?:work|the\s+(?:job|office|site|workplace|job\s+site))\b|^(?:reliable\s+)?transportation$/;

/** 2026-12-15 (the owner's COCC report: "Are you employed now? If so, date available (MM/DD/YYYY)"): whether the person
 *  works anywhere now, asked as yes or no ("Are you currently employed?", "Are you employed now?", "Are you presently
 *  working?", "Currently employed?"). Never employed or working by, at, for or with someone (EMPLOYED_NOW, the
 *  company's own employee; "working with a recruiter"), as or in something, full or part time. */
const EMPLOYED_ANYWHERE = /\bare\s+you\s+(?:currently\s+|presently\s+|now\s+)?(?:employed|working)\s+(?:now|currently|presently|at\s+(?:this\s+time|present|the\s+moment))\b|\bare\s+you\s+(?:currently|presently|now)\s+(?:employed|working)\b(?!\s+(?:by|at|with|for|in|as|on|under|toward|towards|or|and|full|part|remotely|from|through|via)\b)|\bare\s+you\s+(?:currently\s+|presently\s+)?employed(?:\s+(?:anywhere|elsewhere))?$|^(?:currently|presently)\s+employed$/;
/** Nor a second question joined after "if so" ("Are you presently employed? If so, may we contact your employer?"). */
const EMPLOYED_ANYWHERE_NOT = /\bif\s+(?:so|yes)\b(?:\s+\w+){0,3}?\s+(?:may|can|could|do|does|will|would|should|is|are|have)\s+(?:we|you|i|they)\b/;
/** 2026-12-15 (the owner's COCC report: "Have you previously applied for employment by COCC? If "Yes", please give
 *  date(s) and location(s)"): applied to the employer before ("Have you ever applied to Acme before?", "Have you applied
 *  for a position with us in the past?", "… in the last 12 months?", "Previously applied?"). */
const APPLIED_BEFORE = /\bhave\s+you\s+(?:ever\s+|previously\s+|already\s+)?applied\b(?:\s+\w+){0,8}?\s+(?:before|previously|in\s+the\s+past|prior|in\s+the\s+(?:last|past)\s+(?:\w+\s+){0,2}?(?:days?|weeks?|months?|years?))\b|\bhave\s+you\s+(?:ever|previously|already)\s+applied\s+(?:for|to|with|at)\b|\b(?:previously|ever)\s+applied\s+(?:for\s+(?:employment|a\s+(?:job|position|role))|to|with|at)\b|^(?:previously|prior)\s+applied$|\bprevious\s+applicant\b/;
/** Never applied for something else (a benefit, a clearance, a visa, a licence), nor joined to having worked there
 *  ("Have you ever applied for or been employed by Acme?": screening.previouslyEmployed's too). */
const APPLIED_FOR_ELSE = /\b(?:benefits?|unemployment|clearances?|visas?|patents?|loans?|licen[cs]es?|permits?|green\s+card|citizenship|naturali[sz]ation|asylum|grants?|scholarships?|credit|insurance|mortgage|employed|worked|interned)\b/;
/** A yes-or-no topic's category: on a text box only where the label asks it as yes or no; never a question joined to
 *  another (JOINED_QUESTION). */
const yesNoOn = (category: FieldCategory) => (c: RuleCtx): FieldCategory | null => ((c.kind === 'text'
  && !YES_NO_QUESTION.test(c.label)) || JOINED_QUESTION.test(c.label) ? null : category);
/** A Yes or No from the profile alone (screening.currentlyEmployed, screening.previouslyApplied): never in a job's or a
 *  school's own entry, nor a text box that asks for a date ("If so, date available (MM/DD/YYYY)"). */
const profileYesNo = (category: FieldCategory) => (c: RuleCtx): FieldCategory | null => (c.entry !== undefined
  || (c.kind === 'text' && /\b(?:date|when|mm|dd|yyyy)\b/.test(c.label)) ? null : yesNoOn(category)(c));
/** A number's category (hours, office days): asked for the number on any kind, or as yes or no of N (a text box only
 *  where the label asks it as yes or no). */
const numberOn = (category: FieldCategory, asked: RegExp) => (c: RuleCtx): FieldCategory | null => (asked.test(c.label)
  ? category : yesNoOn(category)(c));
/** 2026-12-14 (the final review: "Which shifts are you unable to work?", "Which days do you prefer not to work?" and
 *  "What days do you prefer to have off?" were given the shifts and days the person works, every box ticked): work asked
 *  of in the negative, the days, shifts, kinds or hours the person does not want, never the profile's. "Whether or
 *  not" and "If not, …" ask nothing in the negative. normalizeLabel deletes apostrophes ("cant"). */
const NOT_WANTED = /(?<!\b(?:or|if)\s)\bnot\b|\b(?:never|unable|unavailable|unwilling|cannot|cant|wont|dont|doesnt|wouldnt|couldnt|avoid|except|excluding|off)\b/;
/** 2026-12-14: whether a label (normalized) asks of work the person does not want (NOT_WANTED), which the profile's
 *  choices never answer: read by no rule here, and the person's where TailorIT's AI names it (classify.ts). */
export function workNotWanted(label: string): boolean {
  return NOT_WANTED.test(label);
}
/** 2026-12-13 (the review: an experience entry's "Hours per week" and "Shift" took the person's own): a category of the
 *  work the person wants, never read in a job's or a school's own entry (entryOf) nor of work done (WORK_DONE).
 *  2026-12-14 (the final review): nor of work not wanted (NOT_WANTED). */
const wanted = (read: (c: RuleCtx) => FieldCategory | null) => (c: RuleCtx): FieldCategory | null =>
  (c.entry !== undefined || WORK_DONE.test(c.label) || NOT_WANTED.test(c.label) ? null : read(c));

// ── 2026-12-16 (docs/SPEC-AMENDMENTS.md §65, the owner: "My goal is that almost question on job application should be
// answered without AI"): wordings of what the profile already answers, which went to TailorIT's AI to classify ─────────

/** Words that ask for the start too ("What is your notice period or earliest availability?"). */
export const START_ASKED_TOO = /\bavailab\w*|\bstart(?:ing)?\b/;
/** A list's label that names only what the pay is per (UKG Ready's "Per" beside its required salary: year, month, week,
 *  hour, PP). */
const PAY_PER = /^(?:(?:pay|paid|salary|wage|rate)\s+)?per$/;
/** Where the person's code can be seen ("Where can we find samples of your code?", "Code samples"). */
const CODE_SAMPLES = /\b(?:samples?|examples?)\s+of\s+(?:your\s+)?(?:code|coding|source\s+code)\b|^(?:your\s+)?code\s+samples?$|\bwhere\s+can\s+(?:we|i)\s+(?:find|see|view|review)\s+(?:some\s+of\s+)?your\s+(?:code|coding\s+work)\b/;
/** Where more about the person can be read ("Where can we learn more about you?"): their website, else the portfolio,
 *  else LinkedIn (values.ts LEARN_MORE). */
export const LEARN_MORE = /\bwhere\s+can\s+(?:we|i)\s+(?:learn|find\s+out|read|see|find)\s+more\s+about\s+(?:you|your\s+work)\b|^(?:learn\s+)?more\s+about\s+you$/;
/** Links besides the named ones ("Other Links", "Additional URLs"). */
const OTHER_LINKS = /^(?:any\s+)?(?:other|additional|more)\s+(?:links?|urls?|web\s+links?|online\s+profiles?|social\s+(?:media\s+)?(?:links?|profiles?))(?:\s+if\s+any)?$/;
/** A profile's one-line headline (Workable's "Headline"): the current title. */
const HEADLINE = /^(?:your\s+)?(?:professional\s+)?headline$/;
/** The country the person will work from ("Which country do you intend to work from?"): where they live. */
const WORK_FROM_COUNTRY = /^(?:in\s+|from\s+)?(?:which|what)\s+country\s+(?:do|will|would|are)\s+you\s+(?:\w+\s+){0,3}?(?:work|working|be\s+working|be\s+based|be\s+located|reside|live|located|based)(?:\s+(?:from|in))?$/;
/** 2026-12-17 (the owner's screenshot: "Which country, and which state or province if applicable, do you live in?",
 *  sent to TailorIT's AI to be read): the country and its state or province the person lives in, asked with no city
 *  (values.ts writes "Texas, United States"); or "Country and State of Residence". "Country or Region" stays the
 *  country alone (label.country). */
export const COUNTRY_AND_REGION = /^(?:in\s+)?(?:which|what)\s+country\s+(?:and\s+)?(?:(?:in\s+)?(?:which|what)\s+)?(?:state|province|region)(?:\s+(?:or|and)\s+(?:state|province|region|territory))*(?:\s+if\s+(?:applicable|any))?\s+(?:do|are)\s+you\s+(?:currently\s+|now\s+)?(?:live|living|reside|residing|located|based)(?:\s+in)?$|^(?:your\s+)?(?:current\s+)?country\s+and\s+(?:state|province)(?:\s+(?:or\s+|and\s+)?(?:state|province|region|territory))*(?:\s+of\s+(?:current\s+)?residence)?$/;
/** Where the person will work from ("From where do you intend to work?", "Where will you be working from?"). */
const WORK_FROM_PLACE = /^(?:from\s+)?where\s+(?:do|will|would)\s+you\s+(?:\w+\s+){0,3}?(?:work|working|be\s+working|be\s+based)(?:\s+from)?$/;

/** 2026-12-16 (§65, Paycom's "Have you previously interviewed with Citrin Cooperman? If so, include details here."):
 *  interviewed with the employer before, which no one did who never applied (values.ts previouslyAppliedValue). */
const INTERVIEWED_BEFORE = /^(?:have|had)\s+you\s+(?:ever\s+|previously\s+|already\s+)?(?:interviewed|been\s+interviewed)\s+(?:with|at|for|by)\b/;
/** The kind of place the person wants to work from, asked so (UltiPro's "When it comes to work location type, you
 *  are…", over office, hybrid and remote options). */
const WORK_LOCATION_TYPE = /\bwork\s+location\s+(?:types?|preferences?)\b|\b(?:type|kind)\s+of\s+work\s+(?:location|environment|setting|arrangement)\b|\bwork\s+(?:environment|setting)\s+(?:do\s+you\s+)?prefer\w*\b|\bpreferred\s+work\s+(?:location\s+type|environment|setting|model)\b/;
/** A degree of a level held ("Do you have a bachelor's degree?", "… a Master's degree or higher?", "… a bachelor's
 *  degree in Environmental Science, Engineering, Ecology, or Biology?"): the level captured, then what follows it
 *  (values.ts degreeHeldValue). A high school's is label.high-school's. */
export const DEGREE_HELD = /^(?:do|have|did)\s+you\s+(?:currently\s+)?(?:have|hold|earned|earn|completed|complete|obtained|obtain|received|possess|attained)\s+(?:an?\s+|any\s+|your\s+)?(?:(?:4|four)\s+year\s+|accredited\s+|college\s+|university\s+)*(associates?|bachelors?|undergraduate|masters?|graduate|advanced|doctoral|doctorate|phd|ph\s+d|mba)(?:\s+level)?\s+(?:degree|diploma)\b(.*)$/;

/** Family members, or relatives, with a relationship to someone employed by, at, for or with what follows (Oracle's
 *  HJF "Do you have any family members, close personal relationships, or business relationships with someone who is
 *  employed by HJF …?"). Normalized words. */
const KIN_WITH_STAFF = /\b(?:relatives?|family\s+members?)\b(?:\s+\w+){0,8}?\s+with\s+(?:someone|anyone|anybody|any\s+(?:one|person|individual)|a\s+person)\s+(?:who\s+(?:is|are)\s+)?(?:currently\s+)?(?:employed|working|works)\s+(?:by|at|for|with)\b/;
/** Relatives at the company, or with a relationship to someone there (KIN_AT_COMPANY, KIN_WITH_STAFF). */
const KIN_AND_OTHERS = new RegExp(`${KIN_AT_COMPANY.source}|${KIN_WITH_STAFF.source}`);
/** A box for an entry's notes ("Description", "Details", "Comments"). */
const ENTRY_NOTES = /^(?:description|details|notes|comments|additional\s+(?:information|details))$/;

/** 2026-12-16 (§65): the rules, tried after the basic information's, each on a kind its category holds. */
const NO_AI_RULES: readonly Jr6Rule[] = [
  // "What is your notice period or earliest availability?": label.availability, before label.notice, took it as
  // another availability (screening.other).
  { id: 'label.notice-and-start', re: /\bnotice\s+period\b/, strength: 'normal',
    category: (c) => (START_ASKED_TOO.test(c.label) ? 'availability.noticePeriod' : null) },
  { id: 'label.pay-per', re: PAY_PER, category: 'salary.period', strength: 'normal' },
  { id: 'label.code-samples', re: CODE_SAMPLES, category: 'links.github', strength: 'normal' },
  { id: 'label.learn-more', re: LEARN_MORE, category: 'links.website', strength: 'normal' },
  { id: 'label.other-links', re: OTHER_LINKS, category: 'links.other', strength: 'normal' },
  { id: 'label.headline', re: HEADLINE, strength: 'normal',
    category: (c) => (c.entry === undefined ? 'experience.currentTitle' : null) },
  { id: 'label.work-from-country', re: WORK_FROM_COUNTRY, category: 'address.country', strength: 'normal' },
  { id: 'label.work-from', re: WORK_FROM_PLACE, category: 'location.current', strength: 'normal' },
  // 2026-12-17 (the owner's screenshot): the country and the state lived in (COUNTRY_AND_REGION).
  { id: 'label.country-and-region', re: COUNTRY_AND_REGION, category: 'location.current', strength: 'normal' },
  // 2026-12-17 (the owner's screenshot, "Do you have experience mentoring other and helping with onboarding?"):
  // experience doing something, read as experience with it (EXPERIENCE_DOING; values.ts experienceWithValue).
  { id: 'label.experience-doing', re: EXPERIENCE_DOING, unless: EXPERIENCE_WITH_NOT, category: 'skills.experienceWith',
    strength: 'normal' },
  { id: 'label.interviewed-before', re: INTERVIEWED_BEFORE, strength: 'normal',
    category: (c) => (c.kind === 'textarea' && JOINED_QUESTION.test(c.label) ? null
      : profileYesNo('screening.previouslyApplied')(c)) },
  { id: 'label.work-location-type', re: WORK_LOCATION_TYPE, strength: 'normal',
    category: wanted(() => 'preferences.workArrangement') },
  // A degree of a level, asked as yes or no: whether one was earned is the graduation's question (values.ts
  // graduatedValue reads the level and the fields asked).
  { id: 'label.degree-held', re: DEGREE_HELD, category: 'education.graduated', strength: 'normal' },
  // Relatives at the company asked with friends, a customer or a vendor besides (ClearCompany's "Do you have any
  // relatives or friends employed by this company?"), which label.relatives turns away (owner Q14) and TailorIT's AI
  // was asked to name, to be taken only so (classify.ts CLOSED_TOO): the relatives' question, of which the person's
  // list gives only the Yes it entails, any other answer left to them (policy.ts relativesValue).
  // Its label's own words: help text under a heading ("Relatives") stays TailorIT's to name, as before (closedAgrees).
  { id: 'label.kin-at-company', re: KIN_AND_OTHERS, strength: 'strong',
    category: (c) => (RELATIVES_NOT.test(c.label) && KIN_AND_OTHERS.test(normalize(c.rawLabel, 'label').key)
      ? 'screening.relatives' : null) },
  // An education entry's own description ("Description" on UltiPro's school), which the profile never holds: the
  // person's, never TailorIT's AI's to name or write.
  { id: 'label.school-description', re: ENTRY_NOTES, strength: 'normal',
    category: (c) => (c.section === 'education' ? 'unknown' : null) },
];

/** 2026-12-13: the basic information's rules, tried in order after the jr6 rules, each on a kind its category holds. */
const BASIC_INFO_RULES: readonly Jr6Rule[] = [
  { id: 'label.preferred-last-name', re: PREFERRED_LAST_NAME, category: 'identity.preferredLastName', strength: 'strong' },
  { id: 'label.name-pronunciation', re: NAME_PRONUNCIATION, category: 'identity.pronunciation', strength: 'strong' },
  { id: 'label.other-names', re: OTHER_NAMES, category: TYPED_NAMES, strength: 'strong' },
  { id: 'label.other-names-asked', re: OTHER_NAMES_ASKED, category: 'identity.formerName', strength: 'strong' },
  { id: 'label.has-preferred-name', re: PREFERRED_NAME_BOX, strength: 'strong',
    category: (c) => (c.kind === 'checkbox' ? 'identity.hasPreferredName' : null) },
  { id: 'label.alt-phone', re: ALT_PHONE, category: 'contact.altPhone', strength: 'strong' },
  { id: 'label.alt-email', re: ALT_EMAIL, category: 'contact.altEmail', strength: 'strong' },
  { id: 'label.contact-method', re: CONTACT_METHOD, category: 'preferences.contactMethod', strength: 'normal' },
  { id: 'label.on-call', re: ON_CALL, unless: PAY_WORDS, category: wanted(yesNoOn('preferences.onCall')),
    strength: 'normal' },
  { id: 'label.overtime', re: OVERTIME, unless: PAY_WORDS, category: wanted(yesNoOn('preferences.overtime')),
    strength: 'normal' },
  { id: 'label.office-days', re: new RegExp(`${OFFICE_DAYS.source}|${OFFICE_DAYS_ASKED.source}|${OFFICE_WEEKDAYS.source}`),
    unless: /\bremote\b|\bhybrid\b/, category: wanted(numberOn('preferences.officeDays', OFFICE_DAYS_ASKED)),
    strength: 'normal' },
  { id: 'label.hours-per-week', re: new RegExp(`${HOURS_ASKED.source}|${HOURS_N.source}`), unless: HOURS_NOT,
    category: wanted(numberOn('availability.hoursPerWeek', HOURS_ASKED)), strength: 'normal' },
  // A shift question that names days besides ("evenings and weekends"), and a days question that names a shift or the
  // holidays besides, are no single topic (NAMES_DAYS, NAMES_SHIFT).
  { id: 'label.work-shifts', re: WORK_SHIFTS, unless: ON_CALL, strength: 'normal',
    category: wanted((c) => (NAMES_DAYS.test(c.label) ? null : yesNoOn('availability.shifts')(c))) },
  { id: 'label.available-days', re: AVAILABLE_DAYS, strength: 'normal',
    category: wanted((c) => (JOINED_QUESTION.test(c.label) || NAMES_SHIFT.test(c.label) ? null : 'availability.days')) },
  // A job's own type, in an experience entry, is that job's, never the work the person wants.
  { id: 'label.employment-type', re: EMPLOYMENT_TYPE, strength: 'normal',
    category: wanted((c) => (c.section === 'experience' || JOINED_QUESTION.test(c.label) ? null
      : 'preferences.employmentType')) },
  { id: 'label.drivers-license', re: DRIVERS_LICENSE, unless: new RegExp(`${DRIVERS_LICENSE_NOT.source}|${TRANSPORTATION.source}`),
    category: yesNoOn('preferences.driversLicense'), strength: 'normal' },
  { id: 'label.transportation', re: TRANSPORTATION, unless: /\bdriv(?:er|ers|ing)\s+licen[cs]es?\b/,
    category: (c) => (YES_NO_QUESTION.test(c.label) || /^(?:reliable\s+)?transportation$/.test(c.label)
      ? yesNoOn('preferences.transportation')(c) : null), strength: 'normal' },
  // 2026-12-15 (the owner's COCC report): working anywhere now; applied to the employer before.
  { id: 'label.employed-now', re: EMPLOYED_ANYWHERE, unless: EMPLOYED_ANYWHERE_NOT, strength: 'normal',
    category: profileYesNo('screening.currentlyEmployed') },
  { id: 'label.previously-applied', re: APPLIED_BEFORE, unless: APPLIED_FOR_ELSE, strength: 'normal',
    category: profileYesNo('screening.previouslyApplied') },
];

/** 2026-12-13 (the review): whether a label (normalized) asks of work done, now or before, rather than the work the
 *  person wants (WORK_DONE): "Did you work overtime?", "Do you currently work weekends?". */
export function workDoneAsked(label: string): boolean {
  return WORK_DONE.test(label);
}

/** 2026-12-13 (the review): whether a question of the person's shifts names days besides ("evenings and weekends"), or
 *  one of their days names a shift or the holidays besides (`topic`: what the question is read as). */
export function schedulesJoined(label: string, topic: 'shifts' | 'days'): boolean {
  return (topic === 'shifts' ? NAMES_DAYS : NAMES_SHIFT).test(label);
}

/** 2026-12-13: the hours a week a label asks the person to work as yes or no ("Are you available to work 16 hours per
 *  week?"), or null when it asks for none (it asks for the number). */
export function hoursAsked(label: string): number | null {
  const found = HOURS_N.exec(label);
  return found === null || HOURS_ASKED.test(label) ? null : Number(found[1]);
}

const DAY_WORDS: Readonly<Record<string, number>> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
/** 2026-12-13: the days a week a label asks the person to work in the office as yes or no, or null when it asks for none
 *  (it asks for the number). */
export function officeDaysAsked(label: string): number | null {
  const found = OFFICE_DAYS.exec(label);
  const count = found === null ? undefined : found[1] ?? found[2];
  // 2026-12-16 (§65): the weekdays named for the office, counted once each (OFFICE_WEEKDAYS).
  const weekdays = OFFICE_WEEKDAYS.exec(label)?.[1];
  if (count === undefined && weekdays !== undefined && !OFFICE_DAYS_ASKED.test(label)) {
    return new Set(weekdays.split(' ').filter((word) => /day/.test(word)).map((day) => day.replace(/s$/, ''))).size;
  }
  if (count === undefined || OFFICE_DAYS_ASKED.test(label)) return null;
  return DAY_WORDS[count] ?? Number(count);
}

/** JV-17: the place a question asks only its residents about ("illinois", "boston ma"), as normalized words, and
 *  whether it asks of those within commuting distance (rather than living there); null for any other label. */
export function residencePlaceOf(text: string): { place: string; commute: boolean } | null {
  const found = RESIDES_IN.exec(text);
  return found === null ? null : { place: found[1]!, commute: /\bcommut/.test(found[0]) };
}

/** U-09 (UltiPro's "I decline to say" boxes beside its EEO lists, "<question> I decline to say" by the label contract)
 *  and ADP-17 (ADP's "I decline to identify my race and ethnicity"): a lone box that declines a self-identification
 *  question, by its own topic. */
const DECLINE_BOX = /\b(?:i\s+)?(?:decline|refuse|prefer\s+not|do\s+not\s+wish|dont\s+wish|choose\s+not|would\s+rather\s+not)\s+to\s+(?:say|answer|identify|self\s+identify|disclose|state|specify|provide|respond)\b/;
/** The self-identification topics a decline box names, in the order a box naming two is read by. */
const DECLINE_BOX_TOPICS: ReadonlyArray<readonly [RegExp, FieldCategory]> = [
  [/\b(?:race|races|racial)\b/, 'eeo.race'],
  [/\bethnic\s+origin\b|\bhispanic\b|\blatin[oax]\b/, 'eeo.hispanicLatino'],
  [/\bethnic\w*\b/, 'eeo.race'],
  // 2026-12-11: an ethnicity list holding the Hispanic or Latino answers is that question's (classifyRules
  // options.hispanic-answers), so a box declining "ethnicity" (ADP's "I decline to identify my race and ethnicity")
  // belongs to it too.
  [/\bethnic\w*\b/, 'eeo.hispanicLatino'],
  [/\bgender\b|\bsex\b/, 'eeo.gender'],
  [/\bveterans?\b|\bmilitary\b/, 'eeo.veteran'],
  [/\bdisabilit(?:y|ies)\b/, 'eeo.disability'],
];
export const EEO_DECLINE_BOX_RULE = { id: 'label.eeo-decline-box', strength: 'strong' } as const;

/** U-09, ADP-17: the self-identification topics a lone box declines (DECLINE_BOX), the first its category; [] for a box
 *  that declines nothing of the kind. */
export function declineBoxTopics(text: string): FieldCategory[] {
  if (!DECLINE_BOX.test(text)) return [];
  return [...new Set(DECLINE_BOX_TOPICS.filter(([re]) => re.test(text)).map(([, category]) => category))];
}

/** jobvite-new-1 (Sikich's "Are you currently subject to a non-compete, non-solicitation or any other restrictive
 *  employment agreement?"): a restrictive agreement asked as a fact, or one that names a non-compete, a
 *  non-solicitation, an employment or a confidentiality agreement: there "agreement" names a contract the person may
 *  hold, never a consent the run gives (classify.ts openTopicsOfTexts, plan/answers.ts). */
export function namesRestrictiveAgreement(text: string): boolean {
  return restrictiveAgreementFact(text) || NAMED_AGREEMENT.test(text);
}

/** jobvite-new-1: a restrictive agreement asked as a fact ("Are you currently subject to a non-compete …?"): a
 *  question about a contract the person may hold, never an ask to take one on (namesBindingWaiver), so an AI may answer
 *  it in the `all` scope (plan/answers.ts namesUnanswerableTopic). An ask to agree to one stays the binding waiver. */
export function restrictiveAgreementFact(text: string): boolean {
  return RESTRICTIVE_TOPIC.test(text) && RESTRICTIVE_FACT.test(text);
}
const NAMED_AGREEMENT = /\b(?:non\s?compet\w*|noncompet\w*|non\s?solicit\w*|nonsolicit\w*|restrictive|employment|confidentiality|non\s?disclosure)\s+(?:\w+\s+){0,2}?agreements?\b/;

// jr6 RULES end

/** The design's own rules for dates, which in a repeatable section the design does not name belong to the block. */
const DATE_RULES = new Set(['label.start-date', 'label.end-date']);
/** The classes whose question stops at a needs-user hit on a kind that cannot hold it, so no later rule claims it. */
const STOPPING_CLASSES: readonly PolicyClass[] = ['legal', 'eeo', 'sensitive', 'attention'];

const SPECIFIC_CONSENT_RULES = CONSENT_RULES.filter((rule) => rule.id !== 'label.consent-generic');
const GENERIC_CONSENT_RULE = ruleById('label.consent-generic');
const SIGNATURE_RULE = ruleById('label.consent-signature');
const AI_CONSENT_RULE = ruleById('label.consent-ai');
const CRIMINAL_RULE = ruleById('label.criminal');

/** Whether `rule`, with its refinement, reads `text` as its own: 'match', 'turned-away' (`only` or `unless` refused a
 *  text the rule's patterns matched), or null. */
function refinedMatch(rule: LabelRule, text: string, questions?: string, kind?: FieldKind): 'match' | 'turned-away'
  | null {
  const refinement = REFINEMENTS[rule.id];
  const also = kind !== undefined && refinement?.alsoFor !== undefined ? refinement.alsoFor(kind) : refinement?.also;
  if (!rule.re.test(text) && !(also?.test(text) ?? false)) return null;
  if (refinement === undefined) return 'match';
  const unlessText = refinement.unlessQuestionsOnly === true && questions !== undefined ? questions : text;
  if (refinement.unless?.test(unlessText)) return 'turned-away';
  const only = refinement.only;
  if (only !== undefined && !only.test(refinement.ask ? text.replace(ASK, '') : text)) return 'turned-away';
  // jr6 RULES R3 (U-11): a kind's own narrower reading.
  const onlyKind = kind === undefined ? undefined : refinement.onlyFor?.(kind);
  if (onlyKind !== undefined && !onlyKind.test(text)) return 'turned-away';
  return 'match';
}

/** The consent clauses of `text`: from one consent verb to the next, a clause with no object of its own joined to its
 *  neighbour. Text before the first verb is no clause; [] when there is no consent verb. */
function consentClauses(text: string): string[] {
  const verbs = [...text.matchAll(CONSENT_VERB)];
  const first = verbs[0];
  if (first === undefined) return [];
  const pieces = verbs.map((verb, at) => {
    const end = verbs[at + 1]?.index ?? text.length;
    const rest = text.slice(verb.index + verb[0].length, end).split(' ').filter((word) => word !== '');
    return { text: text.slice(verb.index, end), filler: rest.every((word) => CLAUSE_FILLER.has(word)) };
  });
  const clauses: string[] = [];
  let pending = '';
  for (const [at, piece] of pieces.entries()) {
    const joined = pending + piece.text;
    pending = '';
    if (piece.filler && at + 1 < pieces.length) pending = joined;
    else if (piece.filler && clauses.length > 0) clauses[clauses.length - 1] += joined;
    else if (piece.filler) clauses.push(text.slice(0, first.index) + joined);
    else clauses.push(joined);
  }
  return clauses;
}

/** The patterns of `rules` (each rule's and its refinement's `also`), global and widened to whole words, for marking
 *  the spans they match. */
const spansOf = (rules: readonly LabelRule[]): RegExp[] => rules.flatMap((rule) => [rule.re, REFINEMENTS[rule.id]?.also]
  .filter((re): re is RegExp => re !== undefined)
  .map((re) => new RegExp(String.raw`\S*(?:${re.source})\S*`, 'g')));
/** Every specific consent kind's patterns, global and widened to whole words, for marking the spans they match. */
const KIND_SPANS: readonly RegExp[] = spansOf(SPECIFIC_CONSENT_RULES);

/** 2026-12-13 (the owner's basic information): the consent rules whose words are theirs alone (LABEL_RULES' WhatsApp,
 *  other-jobs and fewer-words texts rules), and their spans. */
const TAKING_RULE_IDS: ReadonlySet<string> = new Set(['label.consent-whatsapp', 'label.consent-other-jobs',
  'label.consent-sms-texts']);
const TAKING_RULES = SPECIFIC_CONSENT_RULES.filter((rule) => TAKING_RULE_IDS.has(rule.id));
const TAKING_SPANS: readonly RegExp[] = spansOf(TAKING_RULES);
/** 2026-12-13 (the review): `text` with every match of `spans` blanked, each found in the text as written (one rule's
 *  span may need words another's holds: the other-jobs rule's texted roles follow the texting). */
function blanked(text: string, spans: readonly RegExp[]): string {
  const units = text.split('');
  for (const re of spans) {
    for (const found of text.matchAll(re)) units.fill(' ', found.index, found.index + found[0].length);
  }
  return units.join('');
}
/** 2026-12-13: the consent rules and spans as they were before the basic information, for the reading a consent the
 *  person has made no choice on keeps (legacyConsentKinds). */
const LEGACY_CONSENT_RULES = SPECIFIC_CONSENT_RULES.filter((rule) => !TAKING_RULE_IDS.has(rule.id));
const LEGACY_KIND_SPANS: readonly RegExp[] = spansOf(LEGACY_CONSENT_RULES);
/** 2026-12-14 (the final review): the text-message consent rules' spans, and the other-jobs rule, for the jobs a
 *  text-message consent is about (consentEntries TEXTED_JOBS). */
const SMS_SPANS: readonly RegExp[] = spansOf(SPECIFIC_CONSENT_RULES.filter((rule) => rule.category === 'consent.sms'));
const OTHER_JOBS_RULE = SPECIFIC_CONSENT_RULES.find((rule) => rule.id === 'label.consent-other-jobs')!;
/** 2026-12-14 (the final review: "I agree to receive text messages about job opportunities" was a text-message consent
 *  alone, and "… about future job opportunities" marketing beside it, both ticked though the person said no to other
 *  jobs): jobs, openings, roles or opportunities a text-message consent names besides its texts, never the one applied
 *  for ("this role", "the position") nor a job's offer or application. */
const TEXTED_JOBS = /\bjobs\b|\bjob\s+(?:opportunit\w*|openings?|alerts?|postings?|listings?|leads?|matches|recommendations?|vacanc\w*)\b|\bcareer\s+opportunit\w*|\bvacanc\w*|\bpostings?\b|(?<!\b(?:this|the|that|my|your|its|their|which|what)\s)\b(?:roles?|positions?|openings?|opportunit(?:y|ies))\b/;
/** 2026-12-14 (the final review: "I agree to receive text messages about news and offers", "… about upcoming events",
 *  "… about products and services" were ticked by the person's yes to texts about their applications under Required
 *  only): what a text-message consent may name besides texts about the application, which that yes does not cover. "Job
 *  offers" and "offer letters" are the application's own; "Terms of Service" names no topic. */
const TEXTED_MORE = /\bnews\b|\bnewsletters?\b|(?<!\bjob\s)\boffers\b|\bspecial\s+offers?\b|\bpromotions\b|\bpromotional\b|\bdeals\b|\bdiscounts?\b|\bevents\b|\bevent\s+(?:invitations?|invites?|updates?|reminders?)\b|\bmarketing\b|\bproducts\b|\bsurveys?\b/;
/** 2026-12-14: whether a text-message consent's words (normalized label and help text) name more than texts about the
 *  application (TEXTED_MORE): the person's yes to texts does not tick it, their no still unticks it (policy.ts). */
export function textsNameMore(text: string): boolean {
  return TEXTED_MORE.test(blanked(text, SMS_SPANS));
}
/** 2026-12-13: the consent kinds the person's own choice decides first (policy.ts consentValue) that a radio may ask
 *  without consent wording. */
// 2026-12-16 (§65, "Text me updates about my application" as Yes or No): text messages too (SMS_TEXTS' own words).
const PROFILE_CHOSEN: ReadonlySet<FieldCategory> = new Set<FieldCategory>(['consent.whatsapp', 'consent.otherJobs',
  'consent.sms']);

/** 2026-12-09 (D5): e-sign wording's span, marked as a kind's on a box of text (consentEntries). */
const E_SIGN_SPAN = new RegExp(String.raw`\S*(?:${E_SIGN.source})\S*`, 'g');

/** The objects a consent clause joins (the review, CORE-1): its words with every specific kind's span marked (`spans`),
 *  cut at the coordinators that join a further object. */
function clauseObjects(clause: string, spans: readonly RegExp[] = KIND_SPANS): string[][] {
  const marked = spans.reduce((text, re) => text.replace(re, KIND_MARK), clause);
  const words = marked.split(' ').filter((word) => word !== '');
  const objects: string[][] = [[]];
  for (let at = 0; at < words.length;) {
    const always = ALWAYS_JOINS.find((joiner) => joiner.every((word, offset) => words[at + offset] === word));
    const next = words[at + 1];
    const joinsIf = JOINS_IF.has(words[at]!) && (words[at - 1] === KIND_MARK
      || (next !== undefined && (next === KIND_MARK || OBJECT_START.has(next))));
    if (always !== undefined || joinsIf) {
      objects.push([]);
      at += always?.length ?? 1;
      continue;
    }
    objects[objects.length - 1]!.push(words[at]!);
    at += 1;
  }
  return objects;
}

/** Whether a consent clause holds an object no specific kind names: one with a word of its own and no kind's span. */
const namesUnrecognisedObject = (clause: string, spans: readonly RegExp[] = KIND_SPANS) => clauseObjects(clause, spans)
  .some((object) => !object.includes(KIND_MARK) && object.some((word) => !NO_OBJECT.has(word)));

interface ConsentEntry {
  rule: LabelRule;
  category: FieldCategory;
}

/**
 * Every consent kind `text` reads as, strictest first (§8.7), equals in rule order, each with its rule: the specific
 * kinds over the whole text; unrecognised consent for consent wording that names nothing, and whenever the text binds
 * the person to more than its kinds name (the review, CORE-1 and CORE-2): a clause, or an object a coordinator joins
 * ("and to binding arbitration", "and phone calls"), that no specific kind names; a binding commitment named anywhere;
 * an opt-out or a refusal. A text with no consent verb is read as one clause when it names a kind. An AI attestation is
 * added when consent wording names AI; its own negation ("I did not use AI") is no opt-out.
 */
function consentEntries(text: string, kind?: FieldKind, legacy = false): ConsentEntry[] {
  let entries: ConsentEntry[] = [];
  const add = (rule: LabelRule, category: FieldCategory) => {
    if (!entries.some((entry) => entry.category === category)) entries.push({ rule, category });
  };
  for (const rule of legacy ? LEGACY_CONSENT_RULES : SPECIFIC_CONSENT_RULES) {
    if (refinedMatch(rule, text, undefined, kind) === 'match') add(rule, rule.category as FieldCategory);
  }
  // 2026-12-13 (the owner's basic information): the WhatsApp, other-jobs and fewer-words texts rules' words are theirs
  // alone: a kind that reads only those words ("contact me about future job opportunities" as marketing, "Text me updates
  // about my application" as marketing) is not read. `legacy`: the reading before them (legacyConsentKinds).
  const taking = legacy ? [] : TAKING_RULES.filter((rule) => refinedMatch(rule, text, undefined, kind) === 'match');
  if (taking.length > 0) {
    const own = new Set(taking.map((rule) => rule.category as FieldCategory));
    const rest = blanked(text, TAKING_SPANS).replace(/\s+/g, ' ').trim();
    // 2026-12-13 (the review: "Text me about new jobs", "Opt in to receive texts about my application and future job
    // openings", "Text me news and offers from Acme" were text-message consents alone, ticked by the person's yes to
    // texts about their applications): words they leave that name more (MORE_TOPICS) keep every kind the label reads,
    // and where only their own kinds read it, those words are an object no kind names (unrecognised consent).
    if (MORE_TOPICS.test(rest)) {
      if (entries.every((entry) => own.has(entry.category))) add(GENERIC_CONSENT_RULE, 'consent.other');
    } else {
      entries = entries.filter((entry) => own.has(entry.category)
        || refinedMatch(entry.rule, rest, undefined, kind) === 'match');
    }
  }
  // 2026-12-14 (the final review: "I agree to receive text messages about job opportunities" was a text-message consent
  // alone, ticked by the person's yes to texts though they said no to other jobs): the jobs a text-message consent is
  // about besides its texts (TEXTED_JOBS) are other jobs, as texts about them are (OTHER_JOBS), so the label needs both
  // approved and a no to other jobs leaves it unticked. A person with no choice on other jobs keeps the reading before
  // it (legacyConsentKinds).
  if (!legacy && entries.some((entry) => entry.category === 'consent.sms')
    && !entries.some((entry) => entry.category === 'consent.otherJobs') && TEXTED_JOBS.test(blanked(text, SMS_SPANS))) {
    add(OTHER_JOBS_RULE, 'consent.otherJobs');
  }
  // 2026-12-09 (D5, adp-esign FX6: ADP's "Yes, I agree to sign electronically."): wording that signs electronically
  // names a signature too. On a box or a radio (or a choice, `kind` unknown) it is what the person agrees to: its words
  // stay the clause's own, so the agreement keeps the strictest kind it reads as (unrecognised consent, ticked where
  // the form requires it, as before) with the signature beside it; on a box of text it is the signature itself, its
  // span marked as the signature rule's own words are.
  const eSign = E_SIGN.test(text);
  if (eSign) add(SIGNATURE_RULE, 'consent.signature');
  const kindSpans = legacy ? LEGACY_KIND_SPANS : KIND_SPANS;
  const spans = eSign && kind !== undefined && kind !== 'checkbox' && kind !== 'radio' ? [...kindSpans, E_SIGN_SPAN]
    : kindSpans;
  // Wording that names AI is an AI attestation (below), the strictest kind, which nothing ticks: its own negation is
  // no opt-out, and nothing it joins can make it stricter.
  const namesAi = AI_NAMED.test(text);
  const clauses = consentClauses(text).map((clause) => (clause.startsWith('i ') ? clause : `i ${clause}`));
  const read = namesAi ? [] : clauses.length > 0 ? clauses : entries.length > 0 ? [text] : [];
  if (read.some((clause) => namesUnrecognisedObject(clause, spans))
    || (entries.length > 0 && !namesAi && (BINDING_COMMITMENT.test(text) || OPT_OUT.test(text)))
    || (entries.length === 0 && refinedMatch(GENERIC_CONSENT_RULE, text) === 'match')) {
    add(GENERIC_CONSENT_RULE, 'consent.other');
  }
  if (entries.length > 0 && AI_NAMED.test(text)) add(AI_CONSENT_RULE, 'consent.aiAttestation');
  return entries.sort((a, b) => consentRank(a.category) - consentRank(b.category));
}

/**
 * The hit for consent `entries` on a field of `kind`: the strictest kind the field can hold, with all such kinds. When
 * no kind fits, or the strictest is one nothing may fill (an AI attestation, unrecognised consent) and the field cannot
 * hold it ("Sign below to agree to binding arbitration" in a text box), the field is the person's.
 */
function consentVerdict(entries: readonly ConsentEntry[], kind: FieldKind): LabelRuleHit {
  const top = entries[0]!;
  const fitting = entries.filter((entry) => kindAllowed(entry.category, kind));
  const winner = fitting[0];
  if (winner === undefined || (USER_ONLY_CATEGORIES.has(top.category) && !kindAllowed(top.category, kind))) {
    return { ...hitOf(top.rule, top.category), consentKinds: entries.map((entry) => entry.category),
      needsUser: 'kind-mismatch' };
  }
  return { ...hitOf(winner.rule, winner.category), consentKinds: fitting.map((entry) => entry.category) };
}

/**
 * 2026-12-13 (the owner's basic information: a WhatsApp or other-jobs consent the person has made no choice on stays
 * "as before"): the consent kinds normalized `text`, with its field's normalized `description`, read as on a field of
 * `kind` before the WhatsApp, other-jobs and fewer-words texts rules: [] when it read as no consent there (a radio whose
 * words ask no consent, a box no consent rule read, which was unrecognised consent) or as one the person answers. A
 * list (a select or a combobox) holds every kind it reads (classifyRules consentChoice).
 */
export function legacyConsentKinds(text: string, description: string, kind: FieldKind): FieldCategory[] {
  if (kind === 'radio' && !CONSENT_ASK.test(text) && !attestationFor(kind).test(text)) return [];
  const own = consentEntries(text, kind, true);
  if (own.length === 0) return [];
  const extra = description === '' ? [] : consentEntries(description, kind, true)
    .filter((entry) => !own.some((mine) => mine.category === entry.category));
  const entries = [...own, ...extra].sort((a, b) => consentRank(a.category) - consentRank(b.category));
  if (kind !== 'checkbox' && kind !== 'radio') return entries.map((entry) => entry.category);
  const verdict = consentVerdict(entries, kind);
  return verdict.needsUser !== undefined ? [] : verdict.consentKinds ?? [];
}

/** The core pass of 2026-11-06: the hit for an "I did not use AI" statement a field's own label makes past the 300
 *  characters the worker sees (FieldSpec.statesNoAi; Dropzone's AI policy): label.consent-ai's on a field of `kind`, as
 *  consentVerdict gives it there (the person's where the kind cannot hold an AI attestation). */
export function noAiStatementHit(kind: FieldKind): LabelRuleHit {
  return consentVerdict([{ rule: AI_CONSENT_RULE, category: 'consent.aiAttestation' }], kind);
}

/** Words that deny a lone checkbox's statement or say it does not hold ("I am not authorized", "unable to relocate",
 *  "with no restrictions"). normalizeLabel deletes apostrophes ("dont"). */
const DENIES = /\b(?:not|no|never|neither|nor|none|cannot|cant|dont|doesnt|didnt|wont|wouldnt|isnt|arent|wasnt|werent|havent|hasnt|hadnt|shouldnt|couldnt|unable|unwilling|ineligible|unauthori[sz]ed|refuse[sd]?|decline[sd]?|without|opt\s+out)\b/;
/** Words that make a statement hold only sometimes ("unless the role is remote", "except", "whether"). */
const ONLY_SOMETIMES = /\b(?:unless|except|excepting|other\s+than|instead\s+of|rather\s+than|whether|if\s+not|or\s+not|depending|depends|provided\s+that|only\s+if)\b/;

/** How a lone checkbox's statement reads: affirmative, negated, or unclear. */
export const STATEMENT_POLARITIES = ['affirmative', 'negated', 'unclear'] as const;
export type StatementPolarity = (typeof STATEMENT_POLARITIES)[number];

/**
 * How the statement of a lone checkbox reads (the review, CORE-2), from its normalized text: 'negated' when a word
 * denies it or says it does not hold ("I am not legally authorized", "I am unable to relocate"), 'unclear' when it
 * holds only sometimes ("unless", "except", "whether"), else 'affirmative'. A box is ticked from a yes or no answer
 * only when its statement is affirmative, so ticking it says exactly the person's answer; any other goes to the
 * person. Consent reads its own wording (consentEntries: an opt-out is unrecognised consent).
 */
export function statementPolarity(text: string): StatementPolarity {
  if (DENIES.test(text)) return 'negated';
  return ONLY_SOMETIMES.test(text) ? 'unclear' : 'affirmative';
}

/** A claim about the person's criminal record, which only they make, even inside a certification; a criminal
 *  background check they consent to is not one. 2026-12-17 (review of section 73, round 2: "Do you consent to us
 *  checking your criminal record?" was answered No from "never convicted"): nor a consent to a check that asks no
 *  conviction (WILLING_CHECK), which is read as the consent it is. */
const criminalClaim = (text: string) => {
  if (WILLING_CHECK.test(text)) return false;
  const claims = text.replace(RECORD_CHECK, ' ');
  return CRIMINAL_RULE.re.test(claims) || CRIMINAL_WIDE.test(claims);
};
/** label.criminal's hit on a consent's wording, left to the person where it asks no conviction (asksNoConviction), as
 *  REFINEMENTS' label.criminal leaves it. */
const criminalHit = (text: string): LabelRuleHit => {
  const hit = hitOf(CRIMINAL_RULE, 'screening.criminalHistory');
  return asksNoConviction(text) ? { ...hit, needsUser: 'sensitive-topic' } : hit;
};

// ── 2026-12-16 (§62): the checks and agreements an application asks the person to consent to ──

/** 2026-12-16 (the owner: "profile info will include: I understand (or consent ...): AI analyze my resume, AI transcript
 *  for the interview, ..., Drug test, FingerPrint, ... All things"): an AI the employer uses, as consent wording names
 *  it (AI_TERM, or an automated decision tool, machine learning, an algorithm). */
const EMPLOYER_AI = String.raw`(?:${AI_TERM}|automated\s+(?:decision\w*|employment\s+decision\s+tools?|tools?|systems?|technolog\w*|screening)|machine\s+learning|algorithm\w*)`;
/** What AI does with the application, and what it does with it to. */
const AI_REVIEWS = String.raw`(?:review|screen|evaluat|assess|analy[sz]|scor|rank|process|sort|filter|match)\w*`;
const APPLICATION = String.raw`(?:resumes?|applications?|candidac\w*|qualifications?|cvs?|submissions?|applicants?|candidates?)`;
const AI_NOTES = String.raw`(?:note\s*tak\w*|notetak\w*|transcri\w*|summar\w*)`;
/** 2026-12-17 (review of section 73): what an employment, education or licence verification verifies ("my employment
 *  and education history", "prior employment", "degrees"), never an eligibility, an authorization or a right to work
 *  ("employment eligibility", "work authorization"). 2026-12-17 (review of section 73, round 2: "Are you willing to
 *  verify your academic standing with the registrar?" was answered from the Other box): of the academic, its records,
 *  transcripts, credentials, history, qualifications or degrees alone. */
const VERIFIED_RECORD = String.raw`(?:(?:prior|previous|past)\s+)?(?:employment|education\w*|work\s+(?:history|experience)|degrees?|diplomas?|credentials?|academic\s+(?:records?|transcripts?|credentials?|history|histories|qualifications?|degrees?)|licen[cs]es?|certifications?)(?:\s+(?:history|histories|records?|experience))?`;
const VERIFIED = String.raw`${VERIFIED_RECORD}(?:\s+(?:and|or)\s+${VERIFIED_RECORD})*\b(?!\s+(?:eligib|authori[sz]))`;
/** 2026-12-17 (review of section 73, round 2): the applicant as the one who acts: asked whether they will ("are, will,
 *  can, could, would or do you"), saying they will ("I am", "I will", …), or a label that starts at the willingness
 *  ("Willing to …"). */
const APPLICANT_ACTS = String.raw`(?:\b(?:are|will|can|could|would|do)\s+you|\bi\s+(?:am|will|would|can|could|may|might|shall|should|must)|\bim|^(?=(?:willing|able|prepared|ready|available)\b))`;
/** What may stand between the applicant and the verb of what they do ("willing to", "be responsible for", "willing and
 *  able to", "undergo training to"): never someone else ("us", "ABC Corp"), nor a consent ("agree to ABC conducting"). */
const ACTS_BETWEEN = String.raw`(?:\s*\b(?:be|being|willing|able|prepared|ready|comfortable|happy|open|available|also|still|to|with|ok|okay|fine|interested|in|capable|of|responsible|for|expected|required|asked|going|want|wish|like|need|needed|have|currently|regularly|routinely|occasionally|personally|directly|physically|and|or|both|either|sometimes|often|frequently|undergo|complete|receive|attend|get|take|the|necessary|training|trained|certified|qualified|licensed|experienced|competent)\b)*?`;
/** The applicant verifying or reviewing something themselves, before the verb ("Are you willing to review your social
 *  media accounts and remove …?", "I agree to verify my employment history"): never the employer's check of them. */
const BY_APPLICANT = String.raw`(?<!${APPLICANT_ACTS}${ACTS_BETWEEN}\s+|\b(?:agree\w*|commit\w*|promise\w*|undertake\w*)\s+to\s+)`;
/**
 * 2026-12-17 (the owner, asked whether TailorIT's one "I understand and agree to" row of boxes should have an 'Other'
 * box: "Add an Other box"; docs/SPEC-AMENDMENTS.md §73): a check or screening none of the other kinds names, by its
 * object: a social media screening, an education, degree or employment-history verification, a licence or certification
 * check, a sex offender registry search, a psychological evaluation, a tuberculosis, hearing or vision test, a health
 * screening, a Social Security number trace, an exclusion (OIG) check. Never a criminal record or police check (a
 * background check, as the person would read their Yes to one), never Form I-9's or E-Verify's eligibility verification
 * (NEVER_OTHER), never the verb "check".
 * 2026-12-17 (review of section 73): a registry search, never the registration itself ("Are you required to comply with
 * sex offender registration requirements?" stays the criminal-history question it was); an employment verification
 * only of the history ("employment history verification", "verification of my employment history"), never Form I-9's
 * "employment verification"; the employer's verification of the employment and education ("I authorize the company to
 * verify my employment and education history", "a verification of employment") and its review of the person's social
 * media; never a server's, a vehicle's or a system's health check.
 * 2026-12-17 (review of section 73, round 2: "Are you willing to verify the applicant's employment history and
 * references?", "Are you willing to review your social media accounts and remove any content …?" were answered from the
 * Other box): the employer verifying or reviewing the person's own, never the applicant verifying or reviewing a
 * candidate's or their own (BY_APPLICANT).
 */
const OTHER_OBJECT = new RegExp([
  String.raw`\bsocial\s+media\s+(?:screen\w*|checks?|reviews?|searches|search(?:ing)?|investigations?|background\s+checks?)\b`,
  String.raw`\breviews?\s+of\s+(?:my|your)\s+(?:public\s+)?social\s+media\b`,
  String.raw`${BY_APPLICANT}\breview(?:s|ing)?\s+(?:my|your)\s+(?:public\s+)?social\s+media(?:\s+(?:profiles?|accounts?|presence|activit(?:y|ies)|posts?|pages?|content))?\b`,
  String.raw`\b(?:education\w*|academic|degrees?|diplomas?|credentials?|transcripts?)\s+(?:verifications?|checks?|validations?)\b`,
  String.raw`\b(?:(?:prior|previous|past)\s+(?:employment|work)(?:\s+history)?|(?:employment|work)\s+history)\s+(?:verifications?|checks?)\b`,
  String.raw`${BY_APPLICANT}\bverif(?:y|ying)\s+(?:my|your)\s+${VERIFIED}`,
  String.raw`\bverification\s+of\s+(?:(?:my|your)\s+)?${VERIFIED}`,
  String.raw`${BY_APPLICANT}\bverif(?:y|ying|ication\s+of)\b(?:\s+\w+){0,6}?\s+including\s+(?:my|your)\s+${VERIFIED}`,
  String.raw`\b(?:professional\s+)?licen[cs]es?\s+(?:verifications?|checks?)\b|\bcertifications?\s+(?:verifications?|checks?)\b`,
  String.raw`\bsex\s+offender\s+regist(?:ry|ries)\s+(?:checks?|search(?:es)?|screen\w*|verifications?)\b`,
  String.raw`\b(?:psychological|psychiatric|mental\s+health)\s+(?:evaluations?|exam\w*|screen\w*|testing|tests?)\b`,
  // 2026-12-17 (review of section 73, round 2): "a hearing and vision test" whole.
  String.raw`\b(?:tuberculosis|tb)\s+(?:tests?|testing|screen\w*|skin\s+tests?)\b|\b(?:hearing|vision|eye)(?:\s+(?:and|or)\s+(?:hearing|vision|eye))*\s+(?:tests?|testing|exam\w*|screen\w*)\b`,
  // A person's health, never a server's, a system's or a vehicle's; a site's only on site ("on-site health screening").
  // 2026-12-17 (review of section 73, round 2): nor an automated one ("automated health checks, gating, and rollback").
  String.raw`(?<!\b(?:servers?|systems?|vehicles?|equipment|network|database|applications?|apps?|services?|platforms?|machines?|devices?|fleet|infrastructure|websites?|automated)\s)(?<!(?<!\bon\s)\bsite\s)\bhealth\s+(?:screen\w*|checks?)\b`,
  String.raw`\b(?:ssn|social\s+security(?:\s+number)?)\s+(?:verifications?|traces?|checks?)\b`,
  String.raw`\b(?:oig|exclusions?)\s+(?:checks?|screen\w*|searches)\b`,
].join('|'));
/** 2026-12-17 (§73; review of section 73: "Are you willing to undergo a pre-employment screening, including a
 *  background check and drug test?" lost the Yes the person's Background check and Drug test gave it): a pre-employment
 *  screening, and the "other checks" or "other screenings" a box names, are Other only where the words name no other
 *  kind; beside the kinds they list, those kinds decide (agreementKindsIn). 2026-12-17 (review of section 73, round 2):
 *  "all pre-employment screenings" and "the pre-employment checks listed above" stay Other as §73 is written, over a No
 *  to another kind too; whether they should is the owner's to decide. */
const OTHER_UMBRELLA = /\bpre\s?employment\s+(?:screen\w*|checks)\b|\b(?:any\s+)?other\s+(?:pre\s?employment\s+)?(?:checks|screenings|verifications)\b/;
const OTHER_CHECK = new RegExp(`${OTHER_OBJECT.source}|${OTHER_UMBRELLA.source}`);
/** 2026-12-17 (review of section 73: "Will you be able to complete employment verification (Form I-9) within 3 days of
 *  hire?" was answered Yes from the Other box, a claim of eligibility to work the person never made): Form I-9,
 *  E-Verify, an eligibility, an authorization or a right to work, in the words, the label's parentheticals or its help
 *  text: Other is never read beside them. */
const NEVER_OTHER = /\bi\s?9\b|\be\s?verify\b|\beligib\w*|\bauthori[sz]\w*\s+to\s+work\b|\bwork\s+authori[sz]\w*|\bright\s+to\s+work\b/;
/** 2026-12-17 (review of section 73, round 2: "Are you willing to obtain your license verification letter from the
 *  state board?" was answered from the Other box): a check's words naming something else, a letter, training, a team,
 *  equipment, a role, a duty, a skill, never the check itself ("the E-Verify system", "AI note-taking tools" stay
 *  theirs). */
const CHECK_MODIFIES = /^\s+(?:training|letters?|teams?|departments?|technicians?|specialists?|coordinators?|equipment|machines?|devices?|kits?|jobs?|roles?|positions?|duties|responsibilities|experience|skills?|careers?|industry)\b/;
/** Whether `spans` (a check's words, global) name a check in `text`: once, at least, not as the name of something
 *  else (CHECK_MODIFIES). */
const namesCheck = (spans: RegExp, text: string): boolean => [...text.matchAll(spans)]
  .some((found) => !CHECK_MODIFIES.test(text.slice(found.index + found[0].length)));
/** 2026-12-17 (review of section 73, round 2): what the applicant would do to a check as a duty of the job, never to
 *  undergo one ("conduct", "administer", "read" TB skin tests, "assist" or "help" with screenings, "staff" a clinic,
 *  "work" in one, "learn", "support", "handle" or "review" checks …). */
const DOES_CHECK = String.raw`(?:conduct(?:ing)?|administer(?:ing)?|oversee(?:ing)?|manag(?:e|ing)|carry(?:ing)?\s+out|supervis(?:e|ing)|read(?:ing)?|plac(?:e|ing)|assist(?:ing)?|help(?:ing)?|staff(?:ing)?|work(?:ing)?|learn(?:ing)?|support(?:ing)?|handl(?:e|ing)|review(?:ing)?|interpret(?:ing)?|facilitat(?:e|ing)|initiat(?:e|ing)|monitor(?:ing)?|track(?:ing)?|collect(?:ing)?|evaluat(?:e|ing)|assess(?:ing)?|teach(?:ing)?)`;
/** What the applicant does either way: a duty where many are done, or one for others ("perform eye exams", "run credit
 *  checks on loan applicants"); undergoing it where it is one, or theirs ("perform a drug screen if hired", "process
 *  your fingerprints through Live Scan"). */
const DOES_OR_TAKES = String.raw`(?:perform(?:ing)?|run(?:ning)?|process(?:ing)?|coordinat(?:e|ing)|schedul(?:e|ing)|order(?:ing)?|giv(?:e|ing)|provid(?:e|ing)|verif(?:y|ying))`;
/** Words that show a check is undergone or consented to, or done by someone else (us, the company, its vendor), or a
 *  clause or a policy between it and the verb before. */
const TAKES = String.raw`(?:undergo\w*|submit\w*|tak(?:e|es|ing|en)|pass\w*|hav(?:e|ing)|get|getting|be|being|been|sign\w*|compl(?:y|ies|ying)|participat\w*|accept\w*|consent\w*|agree\w*|authori[sz]\w*|allow\w*|permit\w*|permission|let|letting|acknowledg\w*|understand\w*|approv\w*|release\w*|us|we|they|them|company|companies|employers?|vendors?|agenc(?:y|ies)|providers?|third|including|which|that|who|policy|policies|requirements?|programs?)`;
/** And one completed (a check completed is undergone, unless it is done for others). */
const NOT_DONE = String.raw`(?:${TAKES}|complet\w*)`;
/** One check, or the person's own ("a drug screen", "the authorization", "your fingerprints"). */
const ONE_CHECK = String.raw`(?:a|an|the|this|that|one|your|my|our|his|her|any)`;
const THEIR_OWN = String.raw`(?:your|yourself|my|myself|own)`;
/** Others a check is done for or on: "on residents", "to patients", "for new hires", "of inmates", "on loan
 *  applicants". */
const OTHERS = String.raw`(?:residents?|students?|patients?|clients?|clientele|candidates?|applicants?|employees?|staff|hires|inmates?|volunteers?|customers?|members?|children|kids|youth|minors?|pupils?|learners?|workers?|personnel|tenants?|participants?|people|individuals?|others|persons|visitors?|contractors?|drivers?|users?|seniors?|families|athletes?|recruits?|trainees?|borrowers?|consumers?|guests?|passengers?|offenders?|detainees?|prisoners?|juveniles?|adults?|infants?|newborns?|coworkers?|colleagues?|subordinates?|caregivers?|seekers?)`;
const FOR_OTHERS = String.raw`(?:for|on|to|of|with|among|across)\s+(?:(?:the|our|all|any|every|each|new|prospective|potential|incoming|current|other|their|its|local|school|elderly|adult|young|facility|clinic|hospital|company|agency|program|employee|job|loan|team|staff)\s+){0,3}${OTHERS}\b`;
/** 2026-12-17 (review of section 73, round 2: "Are you willing to perform drug testing as required by DOT regulations?"
 *  lost the Yes the person's Drug test gave it): words after the checks that put the applicant under them, so they
 *  undergo what they "perform" ("as required", "if hired", "upon offer", "before your start date"). */
const UNDERGONE_AFTER = String.raw`\s+(?:as\s+(?:required|requested|directed|mandated)|if\s+(?:hired|offered|selected|employed|requested|asked|required)|(?:up)?on\s+(?:hire|request|offer)|when\s+(?:asked|requested|required)|(?:prior\s+to|before)\s+(?:(?:my|your|the)\s+)?(?:start\w*|hir\w*|employment|first\s+day))\b`;
/** 2026-12-17 (review of section 73: "Are you willing to perform server health checks …?", "… administer TB tests to
 *  residents?", "… conduct psychological evaluations of inmates?", and before them "… conduct reference checks on
 *  candidates?", were answered Yes from a check the person agreed to undergo): the applicant doing a check, a duty of
 *  the job. 2026-12-17 (review of section 73, round 2: "Are you willing to do health checks on residents?", "… give
 *  hearing tests to patients?", "… read TB skin tests?", "… assist the school nurse with vision and hearing
 *  screenings?", "… complete vision screenings for students?" were answered Yes from the Other box, and "Are you willing
 *  to perform a drug screen if hired?", "… process your fingerprints through Live Scan?", "Do you agree to ABC Corp
 *  conducting a drug test?" no longer from the person's Drug test or Fingerprinting): over `text` with each check marked
 *  (markedChecks), the applicant (APPLICANT_ACTS, ACTS_BETWEEN) doing it: by a verb that only does one (DOES_CHECK); by
 *  one that does or undergoes it (DOES_OR_TAKES), where several are done with no article or owner before them and
 *  nothing after puts the applicant under them (UNDERGONE_AFTER), or one is done for others (FOR_OTHERS); or, by any
 *  verb that undergoes nothing, several for others. Never with one
 *  undergone, consented to or done by someone else between (TAKES, NOT_DONE): "Will you allow us to conduct a
 *  background check?", "I authorize XYZ Corp to conduct a background check", "Are you willing to conduct yourself
 *  professionally and submit to a background check?" stay consents.
 */
const DOES_A_CHECK = new RegExp([
  String.raw`${APPLICANT_ACTS}${ACTS_BETWEEN}\s+${DOES_CHECK}\b(?:\s+(?!${NOT_DONE}\b)\w+){0,6}?\s+zzchecks?\b`,
  String.raw`${APPLICANT_ACTS}${ACTS_BETWEEN}\s+${DOES_OR_TAKES}\b(?:\s+(?!(?:${NOT_DONE}|${ONE_CHECK}|${THEIR_OWN})\b)\w+){0,3}?\s+zzchecks\b(?!${UNDERGONE_AFTER})`,
  String.raw`${APPLICANT_ACTS}${ACTS_BETWEEN}\s+${DOES_OR_TAKES}\b(?:\s+(?!(?:${NOT_DONE}|${THEIR_OWN})\b)\w+){0,4}?\s+zzchecks?\s+${FOR_OTHERS}`,
  String.raw`${APPLICANT_ACTS}(?:\s*\b(?!(?:${TAKES}|${THEIR_OWN})\b)\w+\b){0,8}?\s+zzchecks\s+${FOR_OTHERS}`,
].join('|'));
/** The applicant verifying, reviewing, checking or contacting others, read over the words as written, before a check
 *  that holds the verb is marked ("Are you willing to verify the candidate's identity?", "… check candidates'
 *  references?"). */
const CHECKS_OTHERS = new RegExp(String.raw`${APPLICANT_ACTS}${ACTS_BETWEEN}\s+(?:verif(?:y|ying)|review(?:ing)?|check(?:ing)?|screen(?:ing)?|vet(?:ting)?|contact(?:ing)?|call(?:ing)?)\s+(?:(?:the|all|our|new|prospective|potential|incoming|other|their)\s+)*${OTHERS}\b`);
/** One check marked before it: an article or an owner in the three words before. */
const ONE_BEFORE = new RegExp(String.raw`\b${ONE_CHECK}\s+(?:\S+\s+){0,2}$`);

/** 2026-12-17 (review of section 73, round 2): `text` with the words of each check `kinds` names marked: "zzchecks" for
 *  several, or one with no article or owner before it ("eye exams", "drug screening"), "zzcheck" for one ("a drug
 *  screen", "your fingerprints" stays "zzchecks", its owner read by DOES_A_CHECK). */
function markedChecks(text: string, kinds: readonly AgreementKind[]): string {
  const found = agreementSpans(kinds).flatMap((re) => [...text.matchAll(re)]
    .map((match) => ({ start: match.index, end: match.index + match[0].length })))
    .sort((a, b) => a.start - b.start);
  let marked = '';
  let at = 0;
  for (let next = 0; next < found.length;) {
    const { start } = found[next]!;
    let { end } = found[next]!;
    for (next += 1; next < found.length && found[next]!.start < end; next += 1) end = Math.max(end, found[next]!.end);
    const many = /[^s]s$/.test(text.slice(start, end)) || !ONE_BEFORE.test(text.slice(0, start));
    marked += `${text.slice(at, start)}${many ? 'zzchecks' : 'zzcheck'}`;
    at = end;
  }
  return marked + text.slice(at);
}

/** 2026-12-17 (review of section 73, round 2): whether `text` asks the applicant to do a check `kinds` names, a duty of
 *  the job (DOES_A_CHECK, CHECKS_OTHERS), never to undergo one. */
function doesACheck(text: string, kinds: readonly AgreementKind[]): boolean {
  return CHECKS_OTHERS.test(text) || DOES_A_CHECK.test(markedChecks(text, kinds));
}
/** Each check or agreement by its words, as normalizeLabel writes them (no hyphens, no apostrophes). */
const AGREEMENT_WORDS: Readonly<Record<AgreementKind, RegExp>> = {
  aiScreening: new RegExp(String.raw`\b${EMPLOYER_AI}\b(?:\s+\w+){0,8}?\s+${AI_REVIEWS}\b(?:\s+\w+){0,4}?\s+${APPLICATION}\b|\b${AI_REVIEWS}\b(?:\s+\w+){0,4}?\s+${APPLICATION}\b(?:\s+\w+){0,6}?\s+(?:with|using|by|through|via)\s+(?:\w+\s+){0,2}?${EMPLOYER_AI}\b`),
  aiInterview: new RegExp(String.raw`\b${EMPLOYER_AI}\b(?:\s+\w+){0,6}?\s+${AI_NOTES}\b(?:\s+\w+){0,6}?\s+interviews?\b|\binterviews?\b(?:\s+\w+){0,8}?\s+${EMPLOYER_AI}\s+(?:\w+\s+){0,2}?${AI_NOTES}\b|\b${EMPLOYER_AI}\s+${AI_NOTES}\b`),
  interviewRecording: /\brecord\w*(?:\s+\w+){0,4}?\s+(?:video\s+)?interviews?\b|\binterviews?\b(?:\s+\w+){0,4}?\s+(?:be\s+|being\s+)?recorded\b|\binterview\s+recordings?\b/,
  // 2026-12-17 (review of section 73): a criminal record check, a police check or a DBS check too
  // (CRIMINAL_RECORD_CHECK).
  backgroundCheck: new RegExp(String.raw`\bbackground\s+(?:checks?|checking|screen\w*|investigations?|verifications?|reports?)\b|\bconsumer\s+(?:investigative\s+)?reports?\b|${CRIMINAL_RECORD_CHECK}`),
  // 2026-12-17 (the owner's screenshot: "do you consent to identity verification through Didit ..., including the
  // collection of your ID image, a live selfie, and the facial data created from them"): never Form I-9's proof of
  // identity and work authorization ("verify your identity and employment eligibility").
  identityVerification: /\b(?:identity|id)\s+verification\b|\bverif(?:y|ying|ied|ication\s+of)\s+(?:your|my|the\s+candidates?|the\s+applicants?)\s+identity\b(?!\s+and\s+(?:your\s+|my\s+)?(?:employment|work|eligibility)\b)|\blive\s+selfies?\b|\bselfie\s+(?:verification|checks?|photos?|images?)\b|\bfacial\s+(?:data|scans?|geometry|biometrics?)\b/,
  drugTest: /\b(?:drug|substance(?:\s+abuse)?|alcohol)\s+(?:(?:and|or)\s+(?:alcohol|drug)\s+)?(?:tests?|testing|screens?|screening)\b|\burinalysis\b/,
  fingerprinting: /\bfingerprint\w*/,
  creditCheck: /\bcredit\s+(?:checks?|reports?|history|screen\w*|inquir\w*)\b/,
  drivingRecord: /\b(?:motor\s+vehicle|driving|driver)\s+(?:records?|reports?|history|abstracts?)\b|\bmvr\b/,
  medicalExam: /\b(?:medical|physical)\s+(?:exam\w*|evaluations?|assessments?|screen\w*)\b|\bpre\s?employment\s+physicals?\b|\bphysical\s+abilit\w*\s+tests?\b/,
  vaccination: /\bvaccin\w*|\bimmuni[sz]ation\w*/,
  referenceCheck: /\breferences?\s+checks?\b|\b(?:contact\w*|call\w*|check\w*|reach\w*\s+out\s+to)\s+(?:\w+\s+){0,2}?(?:professional\s+)?references\b/,
  assessment: /\b(?:skills?|aptitude|personality|cognitive|technical|behavioral|behavioural|psychometric|online|pre\s?employment)\s+(?:assessments?|tests?|testing|evaluations?|exams?)\b|(?<!\b(?:medical|physical|self|risk)\s)\bassessments?\b/,
  confidentiality: /\bconfidentiality\s+(?:and\s+\w+\s+)?agreements?\b|\bnon\s?disclosure\s+agreements?\b|\bnda\b/,
  polygraph: /\bpolygraph\w*|\blie\s+detector\b/,
  eVerify: /\be\s?verify\b/,
  other: OTHER_CHECK,
};
/** Each check's and agreement's words, global and widened to whole words, for blanking the spans of those a text
 *  names. */
const AGREEMENT_SPANS: ReadonlyMap<AgreementKind, RegExp> = new Map(AGREEMENT_KINDS.map((agreement) =>
  [agreement, new RegExp(String.raw`\S*(?:${AGREEMENT_WORDS[agreement].source})\S*`, 'g')]));
/** 2026-12-17 (review of section 73): the spans of the checks and agreements `kinds` alone (agreementKindsIn), so words
 *  Other does not count (an umbrella beside another kind, a check beside Form I-9) stay read as before it. */
const agreementSpans = (kinds: readonly AgreementKind[]): RegExp[] =>
  kinds.map((agreement) => AGREEMENT_SPANS.get(agreement)!);
/** An ask to take one on: consent, agreement, acknowledgement, willingness ("Are you willing to submit to", "May we
 *  contact"). Never "pass" ("Can you pass a drug test?" asks no consent). */
const AGREEMENT_ASK = /\b(?:consent\w*|agree\w*|authori[sz]\w*|acknowledg\w*|understand|accept\w*|permission|permit|allow|willing\w*|submit\w*\s+to|undergo\w*|comply|participat\w*|sign|take|complete|release)\b|\b(?:may|can)\s+we\b/;
/** A question or a statement of fact about one, now or before, which a consent never answers ("Have you ever failed a
 *  drug test?", "Are you vaccinated?", "Do you have a clearance with a polygraph?", "I have passed a background
 *  check"). */
const AGREEMENT_FACT = /\b(?:have|had|did|were)\s+you\b|\bhas\s+(?:your|the)\b|\bare\s+you\s+(?:currently\s+|now\s+|fully\s+)?(?:vaccinated|immuni[sz]ed|bound|subject|a\s+party|enrolled|registered)\b|\bdo\s+you\s+(?:currently\s+)?(?:have|hold|possess)\b|\bi\s+have\s+(?:\w+\s+)?(?:passed|failed|been|had|taken|signed|completed|received)\b|\bi\s+(?:am|m)\s+(?:currently\s+|fully\s+)?(?:vaccinated|immuni[sz]ed|bound|subject)\b/;
/** 2026-12-17 (the owner's screenshot: "Have you read the Candidate Identity Verification and Interview Notice, and do
 *  you consent to identity verification through Didit ...?"): a notice read, asked before the consent itself; the
 *  consent's own words are what AGREEMENT_FACT reads ("Have you read and signed the NDA?" stays a fact). */
const READ_THEN_ASKED = /^(?:have|did)\s+you\s+(?:carefully\s+|fully\s+)?(?:read|reviewed)\b(?:\s+\w+){0,12}?\s+(?:and\s+)?((?:do|will|would)\s+you\s+(?:consent|agree|acknowledge|authori[sz]e|accept)\b.*)$/;
/** Wording that refuses or withholds the consent, which only the person ticks or answers. */
const AGREEMENT_REFUSED = /\b(?:do\s+not|dont|does\s+not|doesnt|will\s+not|wont|unwilling|refuse\w*|decline\w*)\b|\bnot\s+(?:consent|agree|willing|authori[sz]e|acknowledge)\w*/;
/** 2026-12-17 (review of section 73, round 2: "Would you have any concerns about undergoing a police check?", "Is there
 *  any reason you could not undergo a DBS check?", "Are you opposed to undergoing a DBS check?" were answered Yes, the
 *  agreeing answer, which says the person objects): a question asked in the negative, whose Yes is an objection, a
 *  concern or a reason not to ("no objection to", "you cannot start until …" ask none). Read as before the checks and
 *  agreements. */
const AGREEMENT_NEGATIVE = /\bany\s+(?:concerns?|reservations?|objections?|hesitations?|hesitancy)\b|\bany\s+(?:issues?|problems?|difficult\w*)\s+(?:with|about|in|undergoing|taking|completing|passing|submitting)\b|(?<!\bno\s)\bobject(?:ions?|s|ing)?\s+to\b|\b(?:opposed|hesitant|reluctant|averse|uncomfortable)\b|\bprevent\w*\s+(?:you|me)\b|\b(?:reasons?|anything|something)\s+(?:\w+\s+){0,3}?(?:you|i)\s+(?:\w+\s+){0,2}?(?:cannot|cant|can\s+not|could\s*not|couldnt|would\s*not|wouldnt|unable|not\s+able)\b|\b(?:are\s+you|i\s+am|im)\s+(?:\w+\s+)?(?:unable|not\s+able)\b/;
/** 2026-12-17 (review of section 73, round 2: "May we verify your employment with your current employer?", "I authorize
 *  ABC to verify my employment history with my current and former employers." were answered from the Other box): the
 *  current employer contacted or the current employment verified, which only the person allows
 *  (experience.mayContact). Read as before the checks and agreements. */
const AGREEMENT_CURRENT_EMPLOYER = /\b(?:contact\w*|verif\w*|call\w*|reach\w*|speak\w*|talk\w*|confirm\w*|referenc\w*)\b(?:\s+\w+){0,8}?\s+(?:current|present|existing)\s+(?:(?:and|or)\s+(?:former|past|previous|prior)\s+)?(?:employers?|employment|supervisors?|managers?|bosses?|company)\b/;
/** Never a laboratory, a vendor, the company or an agent giving it ("… require the agent to provide proof …"). */
const PERSON_GIVES = String.raw`(?<!\b(?:lab|labs|laborator(?:y|ies)|facilit(?:y|ies)|clinics?|providers?|vendors?|agenc(?:y|ies)|company|employers?|agents?|they|it|we|us)\s+(?:(?:to|will|may|shall|must|can|would)\s+)?)`;
/** 2026-12-17 (review of section 73, round 2: "Are you willing to undergo an enhanced DBS check at your own expense?",
 *  "I agree to provide proof of a negative TB test prior to my start date.", and Vera Whole Health's "… Are you willing to
 *  submit documentation to support current licensure and education history?" were answered from the person's Background
 *  check or Other box): what a box or a question binds the person to besides the check: paying for it, a result they
 *  give or have (a negative test, proof, a copy, documentation), or a licence held now. A negative result the employer
 *  requires ("contingent upon a negative drug test") binds the person to nothing more. */
const AGREEMENT_EXTRA = new RegExp([
  String.raw`\bat\s+(?:your|my|their)\s+(?:own\s+)?(?:expense|cost)\b|\bown\s+(?:expense|cost)\b|\bpay(?:ing)?\s+for\b`,
  String.raw`\b(?:cover|bear)\w*\s+(?:the\s+)?(?:cost|fees?|expense)\b`,
  String.raw`${PERSON_GIVES}\b(?:provid|submit|send|bring|present|furnish|upload|produc|show|hav|maintain|obtain)\w*\s+(?:\w+\s+){0,4}?negative\b|\btest(?:s|ed|ing)?\s+negative\b|\bproof\s+of\b`,
  String.raw`${PERSON_GIVES}\b(?:provid|submit|send|bring|present|furnish|upload|produc|show)\w*\s+(?:(?:a|an|the|any|all|your|my|their)\s+)?(?:(?:written|signed|official|current|valid|supporting|required|necessary)\s+)?(?:cop(?:y|ies)|proof|documentation|documents?|evidence|results?)\b`,
  String.raw`\b(?:current|valid|active|unrestricted)\s+(?:licensure|licen[cs]es?|certifications?)\b`,
].join('|'));
/** The kinds whose field asks it as a box or as a choice among options. */
const AGREEMENT_FIELD_KINDS: ReadonlySet<FieldKind> = new Set<FieldKind>(['checkbox', 'radio', 'select', 'combobox']);
const AGREEMENT_RULE = { id: 'label.agreement', strength: 'strong' } as const;

/** 2026-12-16 (§62): the checks and agreements normalized `text` names, in AGREEMENT_KINDS order. 2026-12-17 (review of
 *  section 73): Other by an object of its own (OTHER_OBJECT), or by an umbrella where no other kind is named
 *  (OTHER_UMBRELLA); never beside Form I-9, E-Verify or an eligibility to work (NEVER_OTHER) in `text` or `around`, the
 *  rest of the field (the label's parentheticals and its help text, normalized). */
export function agreementKindsIn(text: string, around = ''): AgreementKind[] {
  const named = AGREEMENT_KINDS.filter((agreement) => agreement !== 'other' && AGREEMENT_WORDS[agreement].test(text));
  const other = (OTHER_OBJECT.test(text) || (named.length === 0 && OTHER_UMBRELLA.test(text)))
    && !NEVER_OTHER.test(around === '' ? text : `${text} ${around}`);
  return AGREEMENT_KINDS.filter((agreement) => (agreement === 'other' ? other : named.includes(agreement)));
}

/** 2026-12-16 (§62): whether a field's normalized help text is consent wording that binds the person to more than
 *  checks and agreements ("By checking this box you also agree to binding arbitration"): the field is then read as
 *  before them. */
export function bindsMoreThanAgreements(description: string, kind: FieldKind): boolean {
  return description !== '' && consentEntries(description, kind).length > 0 && !namesOnlyAgreements(description, kind);
}

/** 2026-12-16 (§62): `text` with every check's and agreement's words blanked. 2026-12-17 (review of section 73): the
 *  words of those it names (`kinds`). */
function withoutAgreements(text: string, kinds: readonly AgreementKind[] = agreementKindsIn(text)): string {
  return blanked(text, agreementSpans(kinds)).replace(/\s+/g, ' ').trim();
}

/** 2026-12-16 (§62): whether normalized consent wording binds the person to nothing but checks and agreements: no other
 *  consent kind (the privacy policy, terms), no binding commitment or opt-out, no clause or joined object of its own.
 *  2026-12-17 (review of section 73): those it names (`kinds`). 2026-12-17 (review of section 73, round 2): nor a cost,
 *  a result or a licence held besides (AGREEMENT_EXTRA). */
export function namesOnlyAgreements(text: string, kind?: FieldKind,
  kinds: readonly AgreementKind[] = agreementKindsIn(text)): boolean {
  const rest = withoutAgreements(text, kinds);
  if (SPECIFIC_CONSENT_RULES.some((rule) => refinedMatch(rule, rest, undefined, kind) === 'match')) return false;
  if (BINDING_COMMITMENT.test(rest) || OPT_OUT.test(text) || AGREEMENT_EXTRA.test(text)) return false;
  const spans = [...KIND_SPANS, ...agreementSpans(kinds)];
  return !consentClauses(text).map((clause) => (clause.startsWith('i ') ? clause : `i ${clause}`))
    .some((clause) => namesUnrecognisedObject(clause, spans));
}

/**
 * 2026-12-16 (the owner: "If these types of question is encountered, it will be answered without AI (like previous
 * one). AI will be used for only matching"; docs/SPEC-AMENDMENTS.md §62): a box or a question that asks the person's
 * consent, agreement or acknowledgement to checks and agreements alone (agreementKindsIn), answered from the profile's
 * answer to each (policy.ts agreementValue). Never a question of fact (AGREEMENT_FACT), a refusal, an "I did not use AI"
 * attestation (the employer's AI reviewing the application is not how it was made), a box that also agrees to more
 * (namesOnlyAgreements), or one whose other words ask another question ("Are you 18 and willing to submit to a drug
 * test?"): those are read as before. 2026-12-17 (review of section 73): nor a check the applicant would do, of any kind
 * ("Are you willing to administer TB tests to residents?"); and Other never beside Form I-9, E-Verify or an eligibility
 * to work, in the label's parentheticals or help text either (agreementKindsIn). 2026-12-17 (review of section 73,
 * round 2): the check the applicant would do read by what they do to it (doesACheck); nor words that name only
 * something else ("your license verification letter": namesCheck); nor a question asked in the negative
 * (AGREEMENT_NEGATIVE), nor one about the current employer, in the label or its parentheticals
 * (AGREEMENT_CURRENT_EMPLOYER).
 */
function agreementHit(text: string, section: SectionKind, kind: FieldKind, context: LabelContext): LabelRuleHit | null {
  if (context.noAgreements === true || !AGREEMENT_FIELD_KINDS.has(kind)) return null;
  const kinds = agreementKindsIn(text, `${context.qualifiers ?? ''} ${context.description ?? ''}`.trim());
  if (kinds.length === 0 || !kinds.some((agreement) => namesCheck(AGREEMENT_SPANS.get(agreement)!, text))
    || AGREEMENT_NEGATIVE.test(text) || AGREEMENT_CURRENT_EMPLOYER.test(`${text} ${context.qualifiers ?? ''}`)
    || doesACheck(text, kinds)) return null;
  const asks = AGREEMENT_ASK.test(text) || (kind === 'checkbox' && CONSENT_ASK.test(text));
  if (!asks || AGREEMENT_FACT.test(READ_THEN_ASKED.exec(text)?.[1] ?? text) || AGREEMENT_REFUSED.test(text)
    || attestationFor(kind).test(text) || !namesOnlyAgreements(text, kind, kinds)) return null;
  const rest = withoutAgreements(text, kinds);
  const other = rest === '' ? null : matchLabelRules(rest, section, kind, { ...context, noAgreements: true });
  if (other !== null && policyClassOf(other.category) !== 'consent' && other.category !== 'unknown') return null;
  return hitOf(AGREEMENT_RULE, 'consent.agreement');
}

/**
 * The first label rule that matches `text` (a normalized label, or a normalized label and description) and whose
 * category the field's kind can hold, or null, with the review's refinements (see the header): PRE_RULES first; on a
 * lone checkbox or a radio worded as consent, consent first; then §8.3's list, each rule narrowed or widened by its
 * refinement. A consent match is settled by strictness among all the consent rules. A legal, EEO or sensitive rule on
 * a kind that cannot hold its category stops at a needs-user hit.
 */
export function matchLabelRules(text: string, section: SectionKind, kind: FieldKind, context: LabelContext = {}):
  LabelRuleHit | null {
  if (text === '') return null;
  const ctx: RuleCtx = { label: text, section, kind, qualifiers: context.qualifiers ?? '',
    rawLabel: context.rawLabel ?? '' };
  if (context.block !== undefined) ctx.block = context.block;
  if (context.entry !== undefined) ctx.entry = context.entry;
  // An experience block's own "Summary" or "Description" is the role's description (the Phase 7a review). 2026-12-16
  // (§65, UltiPro's one job form, "Description" in its "Work Experience" with no block): a box of prose in an
  // experience section too, as the job form's title and dates beside it are (values.ts entryIndex: the latest job).
  if (section === 'experience' && (context.block !== undefined || (kind === 'textarea' && context.entry === undefined))
    && EXPERIENCE_DESCRIPTION.test(text) && kindAllowed('experience.description', kind)) {
    return hitOf(EXPERIENCE_DESCRIPTION_RULE, 'experience.description');
  }
  // jr7 RULES-7 R3 (DFPC-7 P2, Paycom's "I do not have a middle name", snapshot7 paycomonline1): a statement the
  // profile never makes (an absent middle name is no proof there is none), so the box is the person's: never ticked,
  // not even as a required consent. Jobright ticks it for a profile with none (fillPaycomMissingMiddleName: cited).
  if (kind === 'checkbox' && NO_MIDDLE_NAME.test(text)) {
    return { ...hitOf(NO_MIDDLE_NAME_RULE, 'identity.middleName'), needsUser: 'kind-mismatch' };
  }
  // jr7 RULES-7 R2: an entry's own fields (entryFieldHit).
  const entryField = entryFieldHit(text, section, kind, context);
  if (entryField !== null) return entryField;
  // s2 core-gh (decision 11): a nationality asked by country takes the person's citizenships, before the pre-rule that
  // hands every nationality question over.
  const withQualifiers = ctx.qualifiers === '' ? text : `${text} ${ctx.qualifiers}`;
  if (CITIZENSHIP_ASKED.test(withQualifiers) && !NOT_CITIZENSHIP.test(withQualifiers) && !YES_NO_QUESTION.test(text)
    && kindAllowed('workAuth.citizenship', kind)) {
    return hitOf(CITIZENSHIP_RULE, 'workAuth.citizenship');
  }
  // 2026-12-16 (the owner's export-control screenshot, docs/SPEC-AMENDMENTS.md §61): a citizen or resident of a
  // sanctioned place, before the pre-rule that hands a nationality of listed countries over: the profile's answer
  // (policy.ts sanctionedCountryValue), never an AI's; a box of text takes its "Yes" or "No" as the other legal
  // questions do (policy.ts handOffValue).
  if (asksSanctionedPlace(withQualifiers)) {
    const hit = hitOf(SANCTIONED_RULE, 'workAuth.sanctionedCountry');
    return kindAllowed('workAuth.sanctionedCountry', kind) ? hit : { ...hit, needsUser: 'kind-mismatch' };
  }
  // 2026-12-16 (§62): consent to checks and agreements alone, before any rule that reads their words as something
  // else (a polygraph as a clearance, an NDA as a sensitive topic, AI as how the application was made).
  const agreement = agreementHit(text, section, kind, context);
  if (agreement !== null) return agreement;
  for (const rule of PRE_RULES) {
    // 2026-12-12 (review, round 3): a rule that reads both, the question sentence alone (the questions, from the
    // label's last question sentence on).
    const questionsOnly = rule.questionsOnly === true && context.questions !== undefined;
    const asked = questionsOnly ? context.questions! : text;
    const own = rule.afterPreamble !== true ? asked : afterPreamble(asked,
      questionsOnly ? ctx.rawLabel.slice(0, ctx.rawLabel.lastIndexOf('?') + 1) : ctx.rawLabel);
    const reads = rule.readsQualifiers && ctx.qualifiers !== '' ? [own, `${own} ${ctx.qualifiers}`] : [own];
    if (reads.some((read) => rule.re.test(read) && !(rule.unless?.test(read) ?? false))) {
      return { ...hitOf(rule, rule.category), needsUser: rule.needsUser };
    }
  }
  // The audit of 2026-11-06: how the application was made (S-4), on any field, and a binding waiver on anything but a
  // lone checkbox (S-5), are the person's, before any consent reading. A required lone box still follows the Consents
  // mode (consent.required), since the person cannot apply without it.
  if (asksHowApplicationMade(text, STATEMENT_KINDS.has(kind))) {
    return { ...hitOf(HOW_MADE_RULE, 'consent.aiAttestation'), consentKinds: ['consent.aiAttestation'],
      needsUser: 'how-made' };
  }
  // s2 core-gh: a restrictive agreement asked as a fact is the person's own answer (screening.restrictiveAgreement),
  // never the binding waiver an ask to agree to one is. jr7 RULES-7 (UP7-08, UltiPro's required textarea "Are you
  // currently subject to any non-competition, non-solicitation …?", snapshot7 ultipro1): in a box of prose too, before
  // the waiver rule claims it. 2026-12-17 (the owner's screenshot: "Have you signed any non-competition or
  // non-solicitation agreement …? If yes, please explain." in a box of prose, "They should be answered without AI"):
  // RESTRICTIVE_FACT asks it yes or no, so the box takes the profile's answer typed (policy.ts asTyped), where it once
  // was the person's or TailorIT's AI's guess.
  if (RESTRICTIVE_TOPIC.test(withQualifiers) && RESTRICTIVE_FACT.test(text)
    && kindAllowed('screening.restrictiveAgreement', kind)) {
    return hitOf(RESTRICTIVE_RULE, 'screening.restrictiveAgreement');
  }
  if (kind !== 'checkbox' && namesBindingWaiver(text)) {
    return { ...hitOf(BINDING_WAIVER_RULE, 'consent.other'), consentKinds: ['consent.other'],
      needsUser: 'binding-waiver' };
  }
  // jr6 RULES (U-09, ADP-17): a lone box that declines a self-identification question is that question's, never a
  // consent: its tick is the person's explicit decline (policy.ts eeoDeclineBoxValue, plan/eeoDeclineBox.ts).
  if (kind === 'checkbox') {
    const declined = declineBoxTopics(text)[0];
    if (declined !== undefined) return hitOf(EEO_DECLINE_BOX_RULE, declined);
  }
  // Consent first only for wording that consents: a box that names a consent topic and nothing more ("Willing to
  // travel for marketing events") keeps §8.3's order, where the consent rules come last.
  const asksConsent = CONSENT_ASK.test(text);
  if ((kind === 'checkbox' || kind === 'radio') && (asksConsent || attestationFor(kind).test(text))) {
    if (criminalClaim(text)) return criminalHit(text);
    const entries = consentEntries(text, kind);
    if (entries.length > 0) return consentVerdict(entries, kind);
  }
  // Which work authorization status (the Phase 7a review), before the design's authorization rule reads it as yes or
  // no.
  if (WORK_AUTH_STATUS.test(text) && kindAllowed('workAuth.status', kind)) {
    return hitOf(WORK_AUTH_STATUS_RULE, 'workAuth.status');
  }
  // jr6 RULES (JV-7): the type of an authorization or a visa, never beside a sponsorship.
  if (WORK_AUTH_TYPE.test(text) && !/\bsponsor\w*/.test(text) && kindAllowed('workAuth.status', kind)) {
    return hitOf(WORK_AUTH_STATUS_RULE, 'workAuth.status');
  }
  // 2026-12-14 (the owner's report): which visa, even beside a sponsorship (VISA_KIND_ASKED), on a kind the visa's type
  // takes (a box of text among them, which the status above never takes).
  if (VISA_KIND_ASKED.test(text) && kindAllowed('workAuth.visaType', kind)) {
    return hitOf(VISA_TYPE_RULE, 'workAuth.visaType');
  }
  // s2 core-gh: the snapshot round's own rules (S2_RULES), and a consent to an identity check asked as a question
  // (decision 10), which the Consents mode decides as a consent asked as a choice (classifyRules consentChoice).
  const asked = text.replace(ASK, '');
  for (const rule of S2_RULES) {
    if ((rule.re.test(text) || rule.re.test(asked)) && !(rule.unless?.test(text) ?? false)
      && !(rule.unlessQualifiers?.test(ctx.qualifiers) ?? false) && kindAllowed(rule.category, kind)) {
      return hitOf(rule, rule.category);
    }
  }
  if (CHECK_CONSENT.test(text)) {
    return consentVerdict([{ rule: { ...CHECK_CONSENT_RULE, re: CHECK_CONSENT, category: 'consent.other' },
      category: 'consent.other' }], kind);
  }
  // s2 core-wd: Workday's My Information (WORKDAY_INFO_RULES).
  const info = workdayInfoHit(text, kind, ctx.qualifiers);
  if (info !== null) return info;
  // jr6 RULES: the eight platform audits' wordings (JR6_RULES).
  const jr6 = jr6Hit(text, ctx);
  if (jr6 !== null) return jr6;
  // 2026-12-13: the basic information's own wordings (BASIC_INFO_RULES).
  const basic = jr6Hit(text, ctx, BASIC_INFO_RULES);
  if (basic !== null) return basic;
  // 2026-12-16 (§65): what the profile answers in other words (NO_AI_RULES).
  const known = jr6Hit(text, ctx, NO_AI_RULES);
  if (known !== null) return known;
  for (const rule of LABEL_RULES) {
    if (DATE_RULES.has(rule.id) && section === 'other' && context.block !== undefined) continue;
    // jr7 RULES-7 (ICIMS7-06): a list of a Yes and a No is never the skills list.
    if (rule.id === 'label.skills' && context.yesNoOptions === true) continue;
    const verdict = refinedMatch(rule, text, context.questions, kind);
    if (verdict === null) continue;
    const refinement = REFINEMENTS[rule.id];
    if (verdict === 'turned-away') {
      const otherwise = refinement?.otherwise;
      if (otherwise === undefined) continue;
      const hit = hitOf(otherwise, otherwise.category);
      if (otherwise.needsUser !== undefined) return { ...hit, needsUser: otherwise.needsUser };
      if (kindAllowed(otherwise.category, kind)) return hit;
      continue;
    }
    const read: RuleCtx = refinement?.readsQualifiers && ctx.qualifiers !== ''
      ? { ...ctx, label: `${text} ${ctx.qualifiers}` } : ctx;
    const category = refinement?.category?.(read)
      ?? (typeof rule.category === 'function' ? rule.category(read) : rule.category);
    const needsUser = refinement?.needsUser?.(read) ?? null;
    if (needsUser !== null) return { ...hitOf(rule, category), needsUser };
    const policy = policyClassOf(category);
    if (policy === 'consent') {
      if (kind === 'radio' && !asksConsent && category !== 'consent.aiAttestation') continue;
      const entries = consentEntries(text, kind);
      if (entries.length > 0) return consentVerdict(entries, kind);
      return consentVerdict([{ rule, category }], kind);
    }
    // s2 core-gh (decision 11): a yes/no legal question takes a text box only when it is asked as yes or no.
    if (!kindAllowed(category, kind) || (kind === 'text' && TYPED_YES_NO.has(category) && !YES_NO_QUESTION.test(text))) {
      if (STOPPING_CLASSES.includes(policy)) return { ...hitOf(rule, category), needsUser: 'kind-mismatch' };
      continue;
    }
    return hitOf(rule, category);
  }
  // 2026-12-13: the basic information's consents (BASIC_CONSENT_RULES), read as §8.3's consent rules are; a radio asks
  // WhatsApp messages or other jobs without consent wording too ("Interested in being considered for other positions?").
  for (const rule of BASIC_CONSENT_RULES) {
    const category = rule.category as FieldCategory;
    if (!rule.re.test(text) || (kind === 'radio' && !asksConsent && !PROFILE_CHOSEN.has(category))) continue;
    const entries = consentEntries(text, kind);
    return consentVerdict(entries.length > 0 ? entries : [{ rule, category }], kind);
  }
  // s2 core-gh: tools used asked as a list (S2_LATE_RULES).
  for (const rule of S2_LATE_RULES) {
    if (rule.re.test(text) && kindAllowed(rule.category, kind)) return hitOf(rule, rule.category);
  }
  if (whyName(ctx.rawLabel) && kindAllowed('freeText.whyCompany', kind)) {
    return hitOf(ruleById('label.why-company'), 'freeText.whyCompany');
  }
  return null;
}

/**
 * A consent hit with the consent kinds its field's description adds: help text that binds the box to more ("By ticking
 * this box you also agree to binding arbitration") or names AI makes it stricter, never laxer (§8.7).
 */
export function withDescriptionConsent(hit: LabelRuleHit, description: string, kind: FieldKind): LabelRuleHit {
  if (hit.consentKinds === undefined || hit.needsUser !== undefined || description === '') return hit;
  // jr7 RULES-7 R2 (UKGR-18, UKG Ready's "Please type your full name to confirm: <the name>"): a signature's own prompt,
  // with the name it shows, names nothing more the person agrees to; the rest of the help text still reads.
  const read = hit.category === 'consent.signature' ? description.replace(SIGNATURE_PROMPT, ' ').trim() : description;
  if (read === '') return hit;
  const extra = consentEntries(read, kind);
  if (extra.length === 0) return hit;
  const own = hit.consentKinds.map((category) => ({ category,
    rule: (category === hit.category ? LABEL_RULES.find((rule) => rule.id === hit.rule) : undefined)
      ?? CONSENT_RULES.find((rule) => rule.category === category)! }));
  const merged = [...own, ...extra.filter((entry) => !hit.consentKinds!.includes(entry.category))]
    .sort((a, b) => consentRank(a.category) - consentRank(b.category));
  return consentVerdict(merged, kind);
}

/**
 * Whether normalized text is a real "I did not use AI" attestation (the Phase E review, M5): label.consent-ai's own
 * wording or its negation pattern (AI_ATTESTATION). Consent wording that only names AI ("AI tools may be used to review
 * my application") is an AI attestation to the consent policy, never ticked, but no such statement: it does not switch
 * a run to the profile only. jr6 RULES (SR-3): with the field's `kind`, a statement that the work is one's own counts
 * only on a box or a choice (OWN_WORK_KINDS); without it, it counts wherever it stands (the strictest reading).
 */
export function attestsNoAiUse(text: string, kind?: FieldKind): boolean {
  return AI_CONSENT_RULE.re.test(text) || attestationFor(kind).test(text);
}

/** The rule a consent asked as a choice is read by (consentChoiceHit). */
const CONSENT_CHOICE_RULE = { id: 'label.consent-choice', strength: 'strong' } as const;

/**
 * The hit for a consent asked as a choice (classifyRules consentChoice; the owner's decision of 2026-11-01): every
 * consent kind `text` (the normalized label, with the one option's words once they are read) reads as, strictest first
 * (consentEntries: unrecognised consent for an object no kind names, an AI attestation whenever it names AI), with the
 * kinds the field's description adds, which only make it stricter (withDescriptionConsent). A signature is typed, never
 * chosen, so a choice that names one is unrecognised consent. Null when the text is no consent wording.
 */
export function consentChoiceHit(text: string, description = ''): LabelRuleHit | null {
  const entries = consentEntries(text);
  if (entries.length === 0) return null;
  const extra = description === '' ? [] : consentEntries(description)
    .filter((entry) => !entries.some((own) => own.category === entry.category));
  const chosen = [...entries, ...extra].filter((entry) => entry.category !== 'consent.signature')
    .sort((a, b) => consentRank(a.category) - consentRank(b.category));
  const kinds = chosen.length > 0 ? chosen.map((entry) => entry.category) : ['consent.other' as const];
  return { ...hitOf(CONSENT_CHOICE_RULE, kinds[0]!), consentKinds: kinds };
}

/** An option that plainly agrees (normalizeLabel: no apostrophes, parentheticals left out): it starts with yes, an OK,
 *  "I do", "I will", a consent verb ("Acknowledge/Confirm", "I agree", "I accept", "Understood") or "I have read". */
const AFFIRMATIVE_OPTION = /^(?:yes|y|ok|okay|i\s+(?:do|will)|(?:i\s+)?(?:(?:hereby|fully|also)\s+)?(?:acknowledge[ds]?|confirm(?:ed|s)?|agree[ds]?|accept(?:ed|s)?|consent(?:ed|s)?|certif(?:y|ies|ied)|attest(?:ed|s)?|understand|understood)|(?:i\s+)?(?:have|ive)\s+(?:fully\s+|carefully\s+)?read|read\s+and\s+(?:understood|agreed|accepted|acknowledged))\b/;

/** Whether a normalized option is plainly affirmative: an AFFIRMATIVE_OPTION start, and nothing that denies it or makes
 *  it hold only sometimes (statementPolarity: "I do not agree", "I agree unless", "Decline"). */
export function affirmativeOption(text: string): boolean {
  return AFFIRMATIVE_OPTION.test(text) && statementPolarity(text) === 'affirmative';
}

/** Marketing and contact wordings a question can carry with no consent verb ("Receive our newsletter?", "Can we text
 *  you?"). */
const CONTACT_TOPIC = /\bnewsletters?\b|\bjob\s+alerts?\b|\bmarketing\s+(?:e\s?mails?|communications?|messages?|materials?|updates?|offers?|lists?)\b|\btext\s+messages?\b|\bsms\b|\b(?:un)?subscribe\b|\bopt\s+(?:in|out)\b|\b(?:text|sms|call|e\s?mail|contact|message)\s+(?:you|me)\b/;

/**
 * Whether normalized text asks for a consent the person gives (B1's marketing and retention wordings, newsletters,
 * texts, being contacted), with or without a consent verb: on a radio or a list such a question is no consent kind to
 * the rules, but an AI answer must never give it (plan/answers.ts namesUnanswerableTopic).
 */
export function namesConsentTopic(text: string): boolean {
  return MARKETING_WIDE.test(text) || RETENTION_WIDE.test(text) || CONTACT_TOPIC.test(text);
}

/** UNLABELLED_TEXTAREA_RULE's hit for a textarea whose normalized label is empty, else null. */
export function unlabelledTextarea(normalizedLabel: string, kind: FieldKind): LabelRuleHit | null {
  return kind === 'textarea' && normalizedLabel === ''
    ? hitOf(UNLABELLED_TEXTAREA_RULE, UNLABELLED_TEXTAREA_RULE.category)
    : null;
}

/** UNRECOGNISED_FIELD_RULES' hit for a labelled textarea or a lone checkbox no rule classified, else null. */
export function unrecognisedField(kind: FieldKind): LabelRuleHit | null {
  const rule = UNRECOGNISED_FIELD_RULES[kind];
  if (rule === undefined) return null;
  const hit = hitOf(rule, rule.category);
  return policyClassOf(rule.category) === 'consent' ? { ...hit, consentKinds: [rule.category] } : hit;
}
