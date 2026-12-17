/*
 * What a field asks for, what we mean to put in it, and where that value came from. A value without an origin cannot
 * be typed: PlannedWrite requires one, and the Guard re-checks it at run time because messages cross contexts.
 */
import type { DegreeLevel, DegreeType } from '../enums';

/** What a field asks for. The resolver's rules, the LLM classification (through SERVER_CATEGORY_MAP) and saved answers
 *  all land on one of these. */
export const FIELD_CATEGORIES = [
  'identity.fullName', 'identity.firstName', 'identity.middleName', 'identity.lastName', 'identity.preferredName',
  'identity.pronouns',
  'contact.email', 'contact.phone', 'contact.phoneCountry', 'contact.phoneType',
  'address.line1', 'address.line2', 'address.city', 'address.region', 'address.postalCode', 'address.country',
  'location.current',
  'links.linkedin', 'links.github', 'links.portfolio', 'links.website', 'links.twitter', 'links.other',
  'workAuth.authorized', 'workAuth.sponsorship', 'workAuth.sponsorshipNow', 'workAuth.sponsorshipFuture',
  'workAuth.status', 'workAuth.visaType', 'workAuth.clearance', 'screening.over18', 'screening.criminalHistory',
  // Sexual orientation and transgender identity are recognised so they are never "unknown": the profile holds no answer
  // for them yet (a Later item), so they are left blank and flagged like any unanswered EEO question.
  'eeo.gender', 'eeo.hispanicLatino', 'eeo.race', 'eeo.veteran', 'eeo.disability', 'eeo.sexualOrientation',
  'eeo.transgender',
  'education.school', 'education.degree', 'education.highestLevel', 'education.field', 'education.minor',
  'education.startDate', 'education.endDate', 'education.gpa', 'education.current',
  'experience.company', 'experience.title', 'experience.location', 'experience.startDate', 'experience.endDate',
  'experience.current', 'experience.description', 'experience.currentCompany', 'experience.currentTitle',
  'experience.totalYears',
  'languages.language', 'languages.proficiency', 'skills.list',
  'salary.expected', 'salary.currency', 'availability.startDate', 'availability.noticePeriod',
  'preferences.relocation', 'preferences.workArrangement', 'preferences.travel',
  'referral.source', 'referral.referrerName',
  'consent.privacy', 'consent.terms', 'consent.certify', 'consent.dataRetention', 'consent.marketing', 'consent.sms',
  'consent.backgroundCheck', 'consent.signature', 'consent.aiAttestation', 'consent.other',
  'attentionCheck',
  'freeText.whyCompany', 'freeText.whyRole', 'freeText.coverLetter', 'freeText.additionalInfo', 'freeText.other',
  'file.resume', 'file.coverLetter', 'file.other',
  'screening.previouslyEmployed', 'screening.other',
  // s2 core-gh (snapshot round 2, the gh and eeo studies): a Telegram link; a whole address in one box ("What is your
  // current address?", "Primary Residence Address"); the countries of citizenship ("Country of Origin"); a restrictive
  // agreement (a non-compete), U.S. military or government service, a relative at the company, the role's essential
  // functions, all from the sensitive part; the person's certifications, where they would relocate to, and their
  // education written out ("College Name; Degree Obtained").
  'links.telegram', 'address.full', 'workAuth.citizenship', 'screening.restrictiveAgreement',
  'screening.governmentService', 'screening.relatives', 'screening.essentialFunctions', 'skills.certifications',
  'preferences.relocationPlaces', 'education.summary',
  // s2 core-gh end
  // 2026-12-16 (the owner: "Profile should include following so that can answer for this kind of questions"): ever
  // fired or asked to resign; a conflict of interest or outside activity; both from the sensitive part.
  'screening.terminated', 'screening.conflictOfInterest',
  // 2026-12-16 (the owner: "you should answer them without AI. If new sample question is needed on profile info,
  // add"): a background that may affect a clearance or Public Trust; an exclusion from a federal health care program,
  // and a reinstatement after one; all from the sensitive part. Belonging to the LGBTQIA+ community, from the sexual
  // orientation, transgender and gender answers.
  'screening.clearanceConcern', 'screening.healthcareExclusion', 'screening.exclusionReinstated', 'eeo.lgbtq',
  // s2 core-wd: Workday's My Information (the wd study §5): a name's suffix, the phone's extension, and whether the
  // person goes by a preferred name ("I have a preferred name").
  'identity.suffix', 'contact.phoneExtension', 'identity.hasPreferredName',
  // jr6 RULES (FIXPLAN §6.3 R1): the date beside a signature (JV-1, JZ-15, workday-new-1); the language a form is
  // written in, never the person's (workday-new-1); an employer's own employee number (workday-new-1); a job's or a
  // school's city, region and country, never the home address (ICIMS-09, O7); an address search's "Enter manually"
  // (ICIMS-08); the county (JV-3, WD-26, ADP-14, O3); the residence a privacy policy is chosen by (JV-9); whether a
  // current employee referred the person (JV-15, ADP-19, U-11); a question that asks only of those living in a place
  // (JV-17).
  'consent.signatureDate', 'languages.formLanguage', 'identity.employeeId', 'experience.city', 'experience.region',
  'experience.country', 'education.city', 'education.region', 'education.country', 'address.lookup', 'address.county',
  'location.policyResidence', 'referral.employeeReferred', 'location.residesIn',
  // jr6 RULES R2 (FIXPLAN §6.3 items 27 to 34): OPT or CPT to begin or continue employment (WD-30).
  'workAuth.opt',
  // jr6 RULES R3 (FIXPLAN §6.3 items 35 to 48): military training or a certification for the role (WD-29); an address's
  // own type (ICIMS-13); how the person heard, specified further (ICIMS-19); the person's time zone, and whether they
  // live in one (ICIMS-26, JV-16); N years of experience in something, and experience with something (JV-16).
  'screening.militaryTraining', 'address.type', 'referral.detail', 'preferences.timeZone', 'location.inTimeZone',
  'experience.yearsIn', 'skills.experienceWith',
  // jr6 RULES R3 (FIXPLAN §6.3 items 49 to 61): whether the person lives or will work in a country a question names
  // (JZ-11); a former, previous or maiden name, which the profile never holds (U-11).
  'location.inCountry', 'identity.formerName',
  // jr6 RULES R4 (FIXPLAN §6.3 items 62 to 79): a name's prefix or salutation, which the profile never holds (WD-25); a
  // school entry's graduation (ICIMS-25); an address's third line (ADP-14); the pay's period (ADP-16); how the résumé is
  // provided (ADP-18); a high-school diploma or GED (ADP-20); a mailing address only if it differs (JV-19); a Facebook
  // link (SR-13); a numbered link box, the profile's links in order (O13).
  'identity.prefix', 'education.graduated', 'address.line3', 'salary.period', 'application.resumeMethod',
  'education.highSchool', 'address.mailing', 'links.facebook', 'links.numbered',
  // jr6 RULES end
  // jr7 RULES-7 (FIX7PLAN §6.3 R1, UKGR-14): a national id or social security number (UKG Ready's SSN box, labelled
  // only by its "999-99-9999" placeholder), and the type of one: never filled, never asked of an AI.
  'identity.nationalId',
  // jr7 RULES-7 R2 (DF7-11, ICIMS7-14): a job entry's department (or an optional reason for leaving), and a licence or
  // certification's number or issuing state: no profile value, never an AI's, skipped.
  'experience.detail', 'skills.certificationDetail',
  // jr7 RULES-7 R2 (WD7V-02): the language the person prefers to be written to in (their native one).
  'languages.preferred',
  // jr7 RULES-7 R2 (RBP7-08): whether the person lives in one of the states a question lists.
  'location.inListedRegion',
  // 2026-12-11 (the owner's "basic information"): a job entry's employer details, the profile's (its website and phone,
  // the supervisor's name, title, phone and email, whether the employer may be contacted, the reason for leaving); a
  // reference's name, relationship, company, title, phone, email and the years they have known the person, and the
  // references written out in one box ("References").
  'experience.website', 'experience.phone', 'experience.supervisorName', 'experience.supervisorTitle',
  'experience.supervisorPhone', 'experience.supervisorEmail', 'experience.mayContact', 'experience.reasonForLeaving',
  'reference.name', 'reference.relationship', 'reference.company', 'reference.title', 'reference.phone',
  'reference.email', 'reference.yearsKnown', 'reference.list',
  // 2026-12-13 (the owner: "Country, City, County, I have a preferred or chosen name, ... should be in profile info. so
  // they should be filled from profile(not AI, or the other). Current Profile info is not enough"): the basic
  // information's own questions, each answered from the profile's new values (a name's prefix, a former or other name,
  // a third address line, the county and "I have a preferred name" had categories already): a preferred last name, how
  // to say the name, a second phone and a second email; WhatsApp messages and being considered for other or future
  // jobs, consents of their own beside text messages (consent.sms); how the person prefers to be contacted, the kinds
  // of work they want, the days, shifts and hours a week they can work, on-call work, overtime, the days a week they
  // can work from an office, a driver's license and reliable transportation.
  'identity.preferredLastName', 'identity.pronunciation', 'contact.altPhone', 'contact.altEmail', 'consent.whatsapp',
  'consent.otherJobs', 'preferences.contactMethod', 'preferences.employmentType', 'availability.days',
  'availability.shifts', 'availability.hoursPerWeek', 'preferences.onCall', 'preferences.overtime',
  'preferences.officeDays', 'preferences.driversLicense', 'preferences.transportation',
  // 2026-12-15 (the owner's COCC report: "It is not answered. Fix them"): whether the person works anywhere now ("Are
  // you employed now?"), from the experience entries; and whether they applied to the employer before ("Have you
  // previously applied for employment by COCC?"), by the profile's choice (preferences.previouslyApplied).
  'screening.currentlyEmployed', 'screening.previouslyApplied',
  // 2026-12-15 (the owner: "When each roles on work experience ask for address, city, state, They should be fetched
  // from profile info. If user profile doesn't include them, you should leave them for user"): a job entry's street
  // address (an iCIMS role's "Address"), the role's own, never the home address.
  'experience.address',
  // 2026-12-16 (the owner's export-control screenshot: "You should answer without AI even if user profile include these
  // country work authorization"): whether the person is a citizen or resident of a country or region under a United
  // States embargo or sanctions (OFAC: Cuba, Iran, North Korea, Syria, Crimea), from the profile alone
  // (docs/SPEC-AMENDMENTS.md §61).
  'workAuth.sanctionedCountry',
  // 2026-12-16 (the owner: "profile info will include: I understand (or consent ...): AI analyze my resume, AI transcript
  // for the interview, ..., Drug test, FingerPrint, ... If these types of question is encountered, it will be answered
  // without AI"): a box or a question that asks only the person's consent, agreement or acknowledgement to checks and
  // agreements (a drug test, fingerprinting, AI reviewing the application...), from the profile's answer to each
  // (docs/SPEC-AMENDMENTS.md §62).
  'consent.agreement',
  'unknown',
] as const;
export type FieldCategory = (typeof FIELD_CATEGORIES)[number];

/** Where a value may come from, per category. Only profile, free-text and unknown allow saved answers, the LLM tiebreak,
 *  LLM classification or fuzzy matching to play any part (docs/design/core.md §8.2). */
export const POLICY_CLASSES = ['profile', 'sensitive', 'legal', 'eeo', 'consent', 'attention', 'free-text', 'file',
  'unknown'] as const;
export type PolicyClass = (typeof POLICY_CLASSES)[number];

/** Rules that produce or transform a value; every 'rule' provenance names one. 'eeo.two-or-more-races',
 *  'legal.posting-country' and 'eeo.decline-default' apply only while the matching interpretation is on in settings
 *  (on by default since settings version 2). 'eeo.decline-default' chooses the form's decline option for a
 *  self-identification question the profile does not answer (it names no profile path); 'screening.previously-employed'
 *  answers "Have you worked here before?" from the profile's employers and the posting's company; 'legal.work-basis'
 *  chooses the option of a basis-of-right-to-work list the entry's answers state (resolver/workBasis.ts). */
export const RULE_IDS = ['name.split', 'phone.format', 'date.format', 'location.compose', 'years.from-experience',
  'availability.from-notice', 'education.highest-completed', 'experience.current-checkbox', 'education.current-checkbox',
  'eeo.decline',
  'eeo.self-describe', 'eeo.two-or-more-races', 'legal.decline', 'legal.sponsorship-combined', 'legal.posting-country',
  'consent.preapproved',
  'consent.signature-preapproved', 'numeric.range-bucket', 'other.free-text', 'guard.revert', 'typeahead.query',
  'eeo.decline-default', 'screening.previously-employed', 'consent.required', 'consent.no-ai-attestation',
  'legal.work-basis',
  // s2 core-gh: the N/A an instruction asks for where the profile holds no value (decision 8); a handle taken from a
  // link (decision 9); the portfolio for a website (decision 11); a Yes or No written as text (decision 11); the
  // Hispanic or Latino option of a race list (decision 12); an answer a list does not offer, declined (decision 12);
  // an address, a list of places or of certifications, or the education, written out from the profile's parts.
  'placeholder.no-profile', 'link.handle', 'links.website-from-portfolio', 'legal.yes-no-text', 'eeo.hispanic-race',
  'eeo.not-offered', 'compose.text',
  // s2 core-gh end
  // jr6 RULES (FIXPLAN §6.3 R1): today's date beside an approved or required signature (JV-1, JZ-15); English for a
  // form's own language (workday-new-1); an address search's "Enter manually" (ICIMS-08); a follow-up's one "Not
  // Applicable" once the answer above is the opposite of its trigger (JV-6); a privacy policy's residence option (JV-9);
  // No to "referred by a current employee" for a source that is no person (JV-15, ADP-19, U-11); the "I do not live
  // there" option of a question asked only of those who do (JV-17); the qualifications a checklist names among the
  // person's skills and degrees (JV-5).
  'consent.signature-date', 'form.language', 'address.enter-manually', 'conditional.not-applicable',
  'location.policy-residence', 'referral.not-employee', 'location.not-there', 'skills.qualifications',
  // 2026-12-14 (the owner's screenshot): the N/A a required follow-up's own words tell to type after the opposite
  // answer above ("If you answered no, you can answer N/A."), a legal one's too: frame.ts planNotApplicableText.
  'conditional.not-applicable-text',
  // 2026-12-14 (the owner's report): N/A for a visa's type asked only of a person on one, where the profile says the
  // person holds none (resolver/policy.ts visaTypeValue).
  'legal.visa-not-applicable',
  // jr6 RULES R2 (FIXPLAN §6.3 items 27 to 34): a work status chosen by its meaning, or answered yes or no, from the
  // entry's status, the person's citizenships or a non-citizen's authorization and sponsorship answers (JV-7, JV-11,
  // JZ-7, JZ-8); the entry of the country the person is located in, among those a question qualifies so (SR-4); OPT or
  // CPT from the sponsorship answers and a student visa (WD-30).
  'legal.work-status', 'legal.located-country', 'legal.opt',
  // jr6 RULES R3 (FIXPLAN §6.3 items 35 to 48): No to military training from no military service and no veteran status
  // (WD-29); a home address's type (ICIMS-13); a time zone from the profile's state (ICIMS-26, JV-16); years in
  // something from the experience entries' titles and durations, and experience with something from the skills and the
  // entries (JV-16); an employer the question names, compared with the profile's (WD-17: screening.previously-employed
  // as before).
  'legal.military-training', 'address.type-home', 'location.time-zone', 'experience.years-in', 'skills.experience-with',
  // jr6 RULES R3 (FIXPLAN §6.3 items 49 to 61): yes or no to living or working in the country a question names, from the
  // profile's address (JZ-11).
  'location.in-country',
  // jr6 RULES R4 (FIXPLAN §6.3 items 62 to 79): a school entry graduated from its degree and end date (ICIMS-25); a high
  // school diploma from the education entries (ADP-20); "Upload File" for a run that has a résumé (ADP-18).
  'education.graduated', 'education.high-school', 'resume.upload-method',
  // jr6 RULES end
  // 2026-12-09 (the owner's D1 and D6, resolver/pay.ts): the expected pay converted between periods, clamped into the
  // job's posted range or laid out in the question's scale or range (a transform of the profile's figure); a currency
  // from the job's posted pay, or from the posting's or the address's country; a pay basis from the posting's period,
  // else Annually.
  'salary.fit', 'salary.currency-from-posting', 'salary.currency-from-country', 'salary.period-default',
  // 2026-12-12 (the owner: "EEO, or profile details information should be deterministic (not using AI)"): a question
  // the rules hand over, answered from the person's own answers where they settle it (policy.ts handOffValue): being
  // authorized to work without sponsorship from the authorization and sponsorship answers, holding or needing a work
  // permit from the authorization and the status, and an age line other than 18 from the over-18 answer.
  'legal.authorized-without-sponsorship', 'legal.work-permit', 'legal.age-line',
  // 2026-12-12 (review, round 4: policy.ts joinedValue): a question that joins the age of 18 and a right to work,
  // answered from the over-18 and the authorized answers (No where one is No, Yes where each is Yes).
  'legal.joined-answer',
  // 2026-12-13 (the owner: "`I would like to receive text message to this number about my job application`, `Were you
  // referred by a current employee? If yes, enter their name.`, .... should be in profile info"): a consent the
  // person's own profile choice decides (text messages, WhatsApp messages, other or future jobs: ticked or Yes for
  // yes, No for no); a Yes or No from whether the profile's list holds what a question names (full-time work, weekends,
  // a night shift); a Yes or No from comparing the number a question names with the profile's (hours a week, office
  // days); and the No, or the N/A, a referrer's box takes once the person was referred by no employee.
  'consent.profile-choice', 'preferences.includes', 'preferences.compare', 'referral.no-referrer',
  // 2026-12-15 (the owner's COCC report): Yes or No to "Are you employed now?" from whether an experience entry is a
  // current role (values.ts currentlyEmployedValue).
  'screening.employed-now',
  // 2026-12-16 (the owner's export-control screenshot, docs/SPEC-AMENDMENTS.md §61): Yes or No to being a citizen or
  // resident of a sanctioned country, from the citizenships, the work-authorization statuses and the address
  // (policy.ts sanctionedCountryValue).
  'legal.sanctioned-country',
  // 2026-12-16: an age, a date or year of birth, an age range or an age line, from the profile's date of birth (§62).
  'legal.birth-date',
  // 2026-12-16 (§63): a reinstatement after an exclusion, from the exclusion answer; belonging to the LGBTQIA+
  // community, from the orientation, transgender and gender answers; an employee's or a contingent worker's status at
  // a company, now or before, from the work history and each role's employment type.
  'legal.exclusion-reinstated', 'eeo.lgbtq', 'screening.employment-status',
  // 2026-12-16 (§65): LinkedIn for "Where can we learn more about you?" with no website or portfolio; a preferred full
  // name, the preferred (else first) name with the preferred (else legal) last name.
  'links.website-from-linkedin', 'identity.preferred-full-name',
  // 2026-12-16 (§65): a degree of the level asked, in a field asked, held (values.ts degreeHeldValue); the kind of
  // school a degree was earned at, and a study's status, in a list's own words (schoolKindValue, studyStatusValue).
  'education.degree-held', 'education.school-kind', 'education.study-status',
] as const;
export type RuleId = (typeof RULE_IDS)[number];

/** s2 core-gh (decision 8): what the N/A rule (placeholder.no-profile) types: the only texts that rule may write
 *  (guard/provenance.ts checkProvenanceShape). */
export const NO_VALUE_PLACEHOLDERS = ['N/A', 'NA', 'None'] as const;
export type NoValuePlaceholder = (typeof NO_VALUE_PLACEHOLDERS)[number];

/** A profile location such as 'contact.email' or 'education[0].institution'. The worker checks that it resolves; the
 *  content script checks only its shape. */
export type ProfilePath = string & { readonly __brand: 'ProfilePath' };
// s2 core-gh: the profile's certifications (snapshot round 2) are a root of their own.
export const PROFILE_PATH_PATTERN =
  /^(identity|contact|address|location|links|workAuthorization|eeo|screening|education|experience|languages|skills|preferences|referralSource|resume|coverLetter|certifications|references)(\.[A-Za-z0-9]+|\[\d+\])*$/;

/** Where a value came from. A value without one cannot exist: the Guard blocks it as a bug. */
export type ValueOrigin =
  | { provenance: 'profile'; path: ProfilePath; transform?: RuleId }
  | { provenance: 'saved'; savedAnswerId: string }
  | { provenance: 'rule'; ruleId: RuleId; path?: ProfilePath }
  /** labelHash: an unkeyed SHA-256 of the clean option text as sent. Page text, never stored; it proves the option
   *  has not changed since the LLM saw it. */
  | { provenance: 'llm-pick'; taskId: string; pickedCandidate: number; labelHash: string }
  | { provenance: 'llm-draft'; taskId: string; confirmedByUser: boolean }
  /** A short text TailorIT's AI answered with (version 2), and what it rested on: the resume, the profile, the job's
   *  own words, or nothing (a guess, marked "AI guess"). */
  | { provenance: 'llm-answer'; taskId: string; basis: AnswerBasis }
  /** v1.3 B: the person's own answer to this question in an application they submitted before (TailorIT's known
   *  questions; core/resolver/submitted.ts): `submittedId` names it in the run's list, `sameJob` says whether it was
   *  this job's (a re-apply) or another job's (only ever for a question that is not sensitive). */
  | { provenance: 'submitted-before'; submittedId: string; sameJob: boolean }
  /** v1.5 X (PLAN decision 4): the answer TailorIT prepared for this job's question ahead of time (its job application
   *  draft, read with the job's known questions; core/resolver/submitted.ts findDraftAnswer): `draftId` names it in the
   *  run's list. Never for a sensitive, consent or attention-check question, nor a file. */
  | { provenance: 'prebuilt'; draftId: string };

/** What an AI answer rested on (TailorIT's AUTOFILL_ANSWER_BASES): `guess` when nothing in the resume, the profile or
 *  the posting settles it. */
export const ANSWER_BASES = ['resume', 'profile', 'job', 'guess'] as const;
export type AnswerBasis = (typeof ANSWER_BASES)[number];

/** Vocabulary domains: which tables, and which matcher stages, a value is compared through. */
export const VOCAB_DOMAINS = ['institution', 'degree', 'field', 'country', 'region', 'language', 'proficiency',
  'referral', 'eeo.gender', 'eeo.race', 'eeo.hispanicLatino', 'eeo.veteran', 'eeo.disability', 'polarity',
  'generic'] as const;
export type VocabDomain = (typeof VOCAB_DOMAINS)[number];

/** How trustworthy a spelling of an entity is. 'raw' is exactly what the person typed. */
export const SURFACE_TIERS = ['raw', 'primary', 'curated', 'vocab', 'generated', 'flagship'] as const;
export type SurfaceTier = (typeof SURFACE_TIERS)[number];
/** A spelling the matcher may compare against. */
export interface Surface {
  text: string;
  tier: SurfaceTier;
  ambiguous: boolean;
}

/** What the resolver means to put in a field, before the matcher maps it onto this site's widget. In memory only. */
export type IntendedValue =
  | { kind: 'text'; text: string }
  | { kind: 'entity'; domain: VocabDomain; id: string | null; display: string; surfaces: Surface[] }
  | { kind: 'degree'; level: DegreeLevel; type: DegreeType | null; display: string; surfaces: Surface[] }
  /** Yes/no questions; true on a checkbox means "tick", false means "leave it alone". */
  | { kind: 'boolean'; value: boolean }
  /** Choose the form's decline option. */
  | { kind: 'decline'; domain: VocabDomain }
  /** 2026-12-09 (D1): pay per week too ('currency-week'), the four periods pay converts between. */
  | { kind: 'number'; value: number; unit: 'currency-year' | 'currency-month' | 'currency-week' | 'currency-hour'
      | 'years' | 'weeks'; currency?: string }
  | { kind: 'date'; y: number; m?: number; d?: number }
  /** A set, highest priority first (a lower number is more important). */
  | { kind: 'set'; items: Array<{ value: IntendedValue; priority: number }> }
  | { kind: 'file'; file: FileRef };

/** The documents an upload field can be given (Phase G): the run's resume, or its cover letter from TailorIT. Each is
 *  the profile's own path (FILE_PATHS): an upload's origin must name the one its value names. */
export const FILE_REFS = ['resume', 'cover-letter'] as const;
export type FileRef = (typeof FILE_REFS)[number];

/** The profile path each document is attached at (the worker attaches it: attachResume, withCoverLetter). */
export const FILE_PATHS: Readonly<Record<FileRef, string>> = { resume: 'resume', 'cover-letter': 'coverLetter' };

/** The profile path of the run's cover letter as text (v3 Phase 3b): a cover-letter text box takes its words, and no
 *  other field may (the Guard's category policy). */
export const COVER_LETTER_TEXT_PATH = 'coverLetter.text';

/** What the filler writes. Indices point into the field's visible options as scanned; each choice also carries the
 *  clean label (injected text cut) of the option it means, so a list the page re-ordered or re-labelled since the plan
 *  is refused as options-changed instead of choosing whatever now sits at that place. */
export type WriteValue =
  | { kind: 'text'; text: string }
  | { kind: 'option'; index: number; cleanLabel: string; freeText?: string }
  /** cleanLabels[i] is the clean label of the option at indices[i]: the same length and order. `coverAllowed`
   *  (2026-12-14, the owner: "Tick them all"): the profile's days, shifts or kinds of work tick the whole group, which
   *  the mark-all check lets through for such a write alone (guard/markAll.ts coverAllowedFor). */
  | { kind: 'options'; indices: number[]; cleanLabels: string[]; coverAllowed?: true }
  /** Typeahead queries, typed one at a time; each is itself a guarded write. s2 core-wd: `other`, once they find
   *  nothing, the list's own "Other" is searched for (core/matcher/searchLimits.ts NO_MATCH_OTHER_QUERY) and chosen
   *  (settings.modes.noMatch 'other'; plan/frame.ts noMatchOtherAllowed). */
  | { kind: 'query'; queries: string[]; other?: true }
  | { kind: 'check' }
  /** The run's resume, or its cover letter (Phase G), which the frame receives over the resume port when it writes. */
  | { kind: 'file'; ref: FileRef }
  | { kind: 'date'; iso: string };
