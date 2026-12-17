/*
 * What each field category means for policy (docs/design/core.md §8.2). Its class decides what may supply a value and
 * which uncertain steps may play any part in it, and CATEGORY_KINDS lists the field kinds it can appear on. The
 * resolver checks every rule's output and every LLM classification against CATEGORY_KINDS, so a category on a kind
 * that cannot hold it ("email" on a checkbox, "job title" on a select of honorifics) is no match at all.
 */
import { FIELD_KINDS, type FieldKind } from '../enums';
import type { FieldCategory, PolicyClass } from '../types/intent';

/** The policy class of every category (§8.2's table). Sexual orientation and transgender identity are eeo. */
export const CATEGORY_CLASS: Readonly<Record<FieldCategory, PolicyClass>> = {
  'identity.fullName': 'profile', 'identity.firstName': 'profile', 'identity.middleName': 'profile',
  'identity.lastName': 'profile', 'identity.preferredName': 'profile', 'identity.pronouns': 'sensitive',
  'contact.email': 'profile', 'contact.phone': 'profile', 'contact.phoneCountry': 'profile',
  'contact.phoneType': 'profile',
  'address.line1': 'profile', 'address.line2': 'profile', 'address.city': 'profile', 'address.region': 'profile',
  'address.postalCode': 'profile', 'address.country': 'profile', 'location.current': 'profile',
  'links.linkedin': 'profile', 'links.github': 'profile', 'links.portfolio': 'profile', 'links.website': 'profile',
  'links.twitter': 'profile', 'links.other': 'profile',
  'workAuth.authorized': 'legal', 'workAuth.sponsorship': 'legal', 'workAuth.sponsorshipNow': 'legal',
  'workAuth.sponsorshipFuture': 'legal', 'workAuth.status': 'legal', 'workAuth.visaType': 'legal',
  'workAuth.clearance': 'legal', 'screening.over18': 'legal', 'screening.criminalHistory': 'legal',
  'eeo.gender': 'eeo', 'eeo.hispanicLatino': 'eeo', 'eeo.race': 'eeo', 'eeo.veteran': 'eeo', 'eeo.disability': 'eeo',
  'eeo.sexualOrientation': 'eeo', 'eeo.transgender': 'eeo',
  'education.school': 'profile', 'education.degree': 'profile', 'education.highestLevel': 'profile',
  'education.field': 'profile', 'education.minor': 'profile', 'education.startDate': 'profile',
  'education.endDate': 'profile', 'education.gpa': 'profile', 'education.current': 'profile',
  'experience.company': 'profile', 'experience.title': 'profile', 'experience.location': 'profile',
  'experience.startDate': 'profile', 'experience.endDate': 'profile', 'experience.current': 'profile',
  'experience.description': 'profile', 'experience.currentCompany': 'profile', 'experience.currentTitle': 'profile',
  'experience.totalYears': 'profile',
  'languages.language': 'profile', 'languages.proficiency': 'profile', 'skills.list': 'profile',
  'salary.expected': 'sensitive', 'salary.currency': 'sensitive',
  'availability.startDate': 'profile', 'availability.noticePeriod': 'profile',
  'preferences.relocation': 'profile', 'preferences.workArrangement': 'profile', 'preferences.travel': 'profile',
  'referral.source': 'profile', 'referral.referrerName': 'profile',
  'consent.privacy': 'consent', 'consent.terms': 'consent', 'consent.certify': 'consent',
  'consent.dataRetention': 'consent', 'consent.marketing': 'consent', 'consent.sms': 'consent',
  'consent.backgroundCheck': 'consent', 'consent.signature': 'consent', 'consent.aiAttestation': 'consent',
  'consent.other': 'consent',
  attentionCheck: 'attention',
  'freeText.whyCompany': 'free-text', 'freeText.whyRole': 'free-text', 'freeText.coverLetter': 'free-text',
  'freeText.additionalInfo': 'free-text', 'freeText.other': 'free-text',
  'file.resume': 'file', 'file.coverLetter': 'file', 'file.other': 'file',
  'screening.previouslyEmployed': 'unknown', 'screening.other': 'unknown',
  // s2 core-gh: the new categories (types/intent.ts). The citizenships and the screening answers are the person's own
  // from the sensitive part, matched by polarity or by country, never sent to an AI: legal.
  'links.telegram': 'profile', 'address.full': 'profile', 'workAuth.citizenship': 'legal',
  'screening.restrictiveAgreement': 'legal', 'screening.governmentService': 'legal', 'screening.relatives': 'legal',
  'screening.essentialFunctions': 'legal', 'skills.certifications': 'profile', 'preferences.relocationPlaces': 'profile',
  // 2026-12-16: fired or asked to resign; a conflict of interest. Not AI-opened (AI_OPENED_CATEGORIES): left for the
  // person where the profile holds no answer, as the owner's rule of the day has profile info.
  'screening.terminated': 'legal', 'screening.conflictOfInterest': 'legal',
  // 2026-12-16 (§63): a background that may affect a clearance or Public Trust; an exclusion from a federal health care
  // program and a reinstatement after one; belonging to the LGBTQIA+ community (a self-identification).
  'screening.clearanceConcern': 'legal', 'screening.healthcareExclusion': 'legal',
  'screening.exclusionReinstated': 'legal', 'eeo.lgbtq': 'eeo',
  'education.summary': 'profile',
  // s2 core-gh end
  // s2 core-wd
  'identity.suffix': 'profile', 'contact.phoneExtension': 'profile', 'identity.hasPreferredName': 'profile',
  // jr6 RULES (types/intent.ts): a signature's date is decided as its signature is (consent); the rest are the
  // profile's, or a rule over the form's own options.
  'consent.signatureDate': 'consent', 'languages.formLanguage': 'profile', 'identity.employeeId': 'profile',
  'experience.city': 'profile', 'experience.region': 'profile', 'experience.country': 'profile',
  'education.city': 'profile', 'education.region': 'profile', 'education.country': 'profile',
  'address.lookup': 'profile', 'address.county': 'profile', 'location.policyResidence': 'profile',
  'referral.employeeReferred': 'profile', 'location.residesIn': 'profile',
  // jr6 RULES R2: OPT or CPT, a legal answer from the work-authorization entry (WD-30).
  'workAuth.opt': 'legal',
  // jr6 RULES R3: military training from the sensitive part's service and veteran answers (legal); the rest the
  // profile's, or a rule over its own values.
  'screening.militaryTraining': 'legal', 'address.type': 'profile', 'referral.detail': 'profile',
  'preferences.timeZone': 'profile', 'location.inTimeZone': 'profile', 'experience.yearsIn': 'profile',
  'skills.experienceWith': 'profile',
  // jr6 RULES R3 (items 49 to 61): the profile's address, and a name the profile never holds.
  'location.inCountry': 'profile', 'identity.formerName': 'profile',
  // jr6 RULES R4 (items 62 to 79): the pay's period is the expected pay's (sensitive); the rest the profile's.
  'identity.prefix': 'profile', 'education.graduated': 'profile', 'address.line3': 'profile', 'salary.period': 'sensitive',
  'application.resumeMethod': 'profile', 'education.highSchool': 'profile', 'address.mailing': 'profile',
  'links.facebook': 'profile', 'links.numbered': 'profile',
  // jr7 RULES-7 (UKGR-14): a national id or a social security number, which the profile never holds and nothing else
  // may give (sensitive: no saved answer, no AI, no tiebreak).
  'identity.nationalId': 'sensitive',
  // jr7 RULES-7 R2 (DF7-11, ICIMS7-14): an entry's detail and a licence's number or state, the profile's (none held).
  'experience.detail': 'profile', 'skills.certificationDetail': 'profile',
  // jr7 RULES-7 R2 (WD7V-02): the person's native language.
  'languages.preferred': 'profile',
  // jr7 RULES-7 R2 (RBP7-08): from the profile's address.
  'location.inListedRegion': 'profile',
  // 2026-12-11 (the owner's "basic information"): a job entry's employer details and the references, the profile's.
  'experience.website': 'profile', 'experience.phone': 'profile', 'experience.supervisorName': 'profile',
  'experience.supervisorTitle': 'profile', 'experience.supervisorPhone': 'profile',
  'experience.supervisorEmail': 'profile', 'experience.mayContact': 'profile', 'experience.reasonForLeaving': 'profile',
  'reference.name': 'profile', 'reference.relationship': 'profile', 'reference.company': 'profile',
  'reference.title': 'profile', 'reference.phone': 'profile', 'reference.email': 'profile',
  'reference.yearsKnown': 'profile', 'reference.list': 'profile',
  // 2026-12-13 (the owner: "... should be in profile info. so they should be filled from profile(not AI, or the
  // other)"): the basic information's new questions are the profile's; WhatsApp messages and other or future jobs are
  // consents, as text messages are.
  'identity.preferredLastName': 'profile', 'identity.pronunciation': 'profile', 'contact.altPhone': 'profile',
  'contact.altEmail': 'profile', 'consent.whatsapp': 'consent', 'consent.otherJobs': 'consent',
  'preferences.contactMethod': 'profile', 'preferences.employmentType': 'profile', 'availability.days': 'profile',
  'availability.shifts': 'profile', 'availability.hoursPerWeek': 'profile', 'preferences.onCall': 'profile',
  'preferences.overtime': 'profile', 'preferences.officeDays': 'profile', 'preferences.driversLicense': 'profile',
  'preferences.transportation': 'profile',
  // 2026-12-15 (the owner's COCC report): working anywhere now, from the experience entries; applied to the employer
  // before, by the profile's choice. The profile's alone: no AI answers either (not ANSWERABLE_PROFILE_CATEGORIES).
  'screening.currentlyEmployed': 'profile', 'screening.previouslyApplied': 'profile',
  // 2026-12-15: a job entry's street address, the profile's (no AI answers it).
  'experience.address': 'profile',
  // 2026-12-16 (the owner's export-control screenshot, docs/SPEC-AMENDMENTS.md §61): a citizen or resident of a
  // sanctioned country, the person's own, from the sensitive part. Not AI-opened (AI_OPENED_CATEGORIES): left for the
  // person where the profile does not settle it, under every AI setting.
  'workAuth.sanctionedCountry': 'legal',
  // 2026-12-16 (§62): consent wording, decided by the profile's answer first; never an AI's.
  'consent.agreement': 'consent',
  unknown: 'unknown',
};

/** The policy class of a category. */
export function policyClassOf(category: FieldCategory): PolicyClass {
  return CATEGORY_CLASS[category];
}

// Kind groups for CATEGORY_KINDS. A typeahead-remote field searches a server as the person types (a school, a city).

/** One line of text. */
const LINE: readonly FieldKind[] = ['text'];
/** A line or a box of text. */
const PROSE: readonly FieldKind[] = ['text', 'textarea'];
/** One answer from a short list. */
const CHOICE: readonly FieldKind[] = ['select', 'radio', 'combobox'];
/** Yes or no: one answer from a short list, or a lone box ticked for yes. */
const YES_NO: readonly FieldKind[] = ['select', 'radio', 'combobox', 'checkbox'];
/** A place or a name from a long list: typed, chosen or searched for. */
const LOOKUP: readonly FieldKind[] = ['text', 'select', 'combobox', 'typeahead-remote'];
/** A name typed or searched for, never chosen from a fixed list (an employer, a job title). A combobox is a fixed list:
 *  Greenhouse draws every single-choice question as one, Yes/No included, so a title there is never this. */
const TYPED_NAME: readonly FieldKind[] = ['text', 'typeahead-remote'];
/** A date: a date control, typed text, or month and year lists. */
const DATE: readonly FieldKind[] = ['text', 'date', 'select', 'combobox'];
/** s2 core-gh (decision 11): a yes/no legal question, also asked in a text box ("Yes" or "No" typed). */
const YES_NO_TEXT: readonly FieldKind[] = [...YES_NO, 'text'];
/** A self-identification answer: chosen from the form's options, never typed. A lone box covers "I am a veteran". */
const EEO: readonly FieldKind[] = ['select', 'radio', 'combobox', 'checkbox', 'checkbox-group', 'multiselect'];
/** A consent: a box to tick, or a Yes/I agree radio (the comment above the design's consent rules). A list or a
 *  combobox whose one option agrees ("Acknowledge/Confirm") is read as consent by its options, beside the label rules
 *  (classifyRules consentChoice), never through these kinds. */
const CONSENT: readonly FieldKind[] = ['checkbox', 'radio'];
/** Anything that holds an answer. */
const ANY: readonly FieldKind[] = FIELD_KINDS;
/** Any answer except an upload. */
const ANY_ANSWER: readonly FieldKind[] = FIELD_KINDS.filter((kind) => kind !== 'file');

/**
 * The field kinds each category allows (§8.2). The design fixes four: `file.*` only `file`, `contact.email` only
 * `text`, `experience.current` only `checkbox`, `consent.signature` only `text`. The rest follow the same idea: a kind
 * is listed when that category's answer can really be given through it. A legal or yes/no question in a text box is
 * left out on purpose: no value could be matched into it, so the label rules hand it to the person (needs-user,
 * `kind-mismatch`) rather than let a later rule claim it. s2 core-gh (decision 11): authorization and sponsorship take
 * a text box, only when asked as yes or no (labelRules TYPED_YES_NO), where "Yes" or "No" is typed.
 */
export const CATEGORY_KINDS: Readonly<Record<FieldCategory, readonly FieldKind[]>> = {
  'identity.fullName': LINE, 'identity.firstName': LINE, 'identity.middleName': LINE, 'identity.lastName': LINE,
  'identity.preferredName': LINE,
  'identity.pronouns': ['text', 'select', 'radio', 'combobox', 'checkbox-group', 'multiselect'],
  // s2 core-wd: Workday's Country Phone Code is a prompt (a remote search: the wd study §5).
  'contact.email': LINE, 'contact.phone': LINE,
  'contact.phoneCountry': ['text', 'select', 'combobox', 'typeahead-remote'],
  'contact.phoneType': CHOICE,
  'address.line1': ['text', 'textarea', 'typeahead-remote'], 'address.line2': LINE, 'address.city': LOOKUP,
  // jr6 RULES R3 (O2: Oracle's ZIP Code, a cx-select search, fixtures/oracle/hjf-apply-section): a postal code is also
  // searched for, or chosen from a list.
  'address.region': LOOKUP, 'address.postalCode': ['text', 'combobox', 'typeahead-remote'], 'address.country': [...LOOKUP, 'radio'],
  // jr6 RULES R3 (U-11: UltiPro's "Where are you currently located?" drawn as a box of prose, fixtures/ultipro/
  // application): a box of prose too, where the label is only that question (labelRules LOCATION_WHOLE).
  'location.current': [...LOOKUP, 'textarea'],
  // s2 core-gh (decision 9; the gh study's 2a: s2-onestream-related-open question_8152421009, "LinkedIn Profile" drawn as
  // a textarea, was read as free text and asked for an AI essay): a link goes into a line or a box of text.
  'links.linkedin': PROSE, 'links.github': PROSE, 'links.portfolio': PROSE, 'links.website': PROSE,
  'links.twitter': PROSE, 'links.other': PROSE,
  // s2 core-gh (decision 11; s2-robotspencils-clear-id-open question_18670483008, s2-ahead-0's "Will you now or in the
  // future require AHEAD to sponsor you…?"): a Yes/No legal question asked in a text box takes "Yes" or "No" from the
  // profile's explicit answer (policy.ts legal.yes-no-text).
  'workAuth.authorized': YES_NO_TEXT, 'workAuth.sponsorship': YES_NO_TEXT, 'workAuth.sponsorshipNow': YES_NO_TEXT,
  'workAuth.sponsorshipFuture': YES_NO_TEXT,
  // jr6 RULES (JZ-8): a status asked as yes or no on a lone box too ("I am a U.S. citizen").
  'workAuth.status': YES_NO, 'workAuth.visaType': ['text', ...CHOICE],
  // jr6 RULES (ADP-9): which clearances are held, on a list that takes several too.
  'workAuth.clearance': ['text', ...YES_NO, 'checkbox-group', 'multiselect'], 'screening.over18': YES_NO,
  // Never filled: recognised on any answer widget, so it is never taken for something else.
  'screening.criminalHistory': ['text', 'textarea', ...YES_NO],
  'eeo.gender': EEO, 'eeo.hispanicLatino': EEO, 'eeo.race': EEO, 'eeo.veteran': EEO, 'eeo.disability': EEO,
  'eeo.sexualOrientation': EEO, 'eeo.transgender': EEO,
  'education.school': LOOKUP, 'education.degree': ['text', 'select', 'radio', 'combobox', 'typeahead-remote'],
  // 2026-12-16 (§65): a list of boxes too, one of them ticked ("What is your highest level of education?").
  'education.highestLevel': ['text', ...CHOICE, 'checkbox-group'], 'education.field': LOOKUP, 'education.minor': LOOKUP,
  'education.startDate': DATE, 'education.endDate': DATE, 'education.gpa': ['text', 'select', 'combobox'],
  // 2026-12-16 (§65, Paycom's "Currently Enrolled" and "Current Employer" in each entry): a Yes and a No too.
  'education.current': YES_NO,
  'experience.company': TYPED_NAME, 'experience.title': TYPED_NAME, 'experience.location': LOOKUP,
  'experience.startDate': DATE, 'experience.endDate': DATE, 'experience.current': YES_NO,
  'experience.description': PROSE, 'experience.currentCompany': TYPED_NAME, 'experience.currentTitle': TYPED_NAME,
  'experience.totalYears': ['text', ...CHOICE],
  'languages.language': [...LOOKUP, 'checkbox-group', 'multiselect'], 'languages.proficiency': CHOICE,
  'skills.list': ['text', 'textarea', 'combobox', 'typeahead-remote', 'checkbox-group', 'multiselect'],
  'salary.expected': ['text', 'textarea', ...CHOICE], 'salary.currency': ['text', 'select', 'combobox'],
  // jr7 RULES-7 (WD7-02: Workday draws its questionnaire's text questions as textareas, aristocrat's required "What is
  // your notice period in weeks, if applicable?", snapshot7 workday1): a notice period in a box of prose too.
  'availability.startDate': ['text', 'textarea', 'date', ...CHOICE],
  'availability.noticePeriod': ['text', 'textarea', ...CHOICE],
  // 2026-12-16 (§65): asked as yes or no in a box of text too (labelRules label.relocation), its "No" or "Yes" typed.
  'preferences.relocation': [...YES_NO, 'text', 'textarea'], 'preferences.workArrangement': [...YES_NO, 'checkbox-group', 'multiselect'],
  // A text box takes the profile's travel share (docs/SPEC-AMENDMENTS.md §8; the Phase E review, MINOR 6).
  'preferences.travel': [...YES_NO, 'text'],
  // s2 core-wd: Workday's "How Did You Hear About Us?" is a prompt on some tenants (verily, exelixis: the wd study §5).
  // jr7 RULES-7 (RBP7-19: Pinpoint's required "How did you hear about this job?" is a textarea, snapshot7 pinpointhq1):
  // the profile's source written in a box of prose too.
  'referral.source': ['text', 'textarea', ...CHOICE, 'typeahead-remote', 'checkbox-group', 'multiselect'],
  // 2026-12-13 (the survey: HJF's "Were you referred by an HJF employee? If so, please provide their name." in a
  // textarea): a referrer's name in a box of prose too.
  'referral.referrerName': PROSE,
  'consent.privacy': CONSENT, 'consent.terms': CONSENT, 'consent.certify': CONSENT, 'consent.dataRetention': CONSENT,
  'consent.marketing': CONSENT, 'consent.sms': CONSENT, 'consent.backgroundCheck': CONSENT,
  // jr6 RULES R3 (ICIMS-15, iCIMS's IForm Signature box `icims_f_signature`): a signature is also a box to tick.
  'consent.signature': ['text', 'checkbox'], 'consent.aiAttestation': CONSENT, 'consent.other': CONSENT,
  attentionCheck: ANY,
  'freeText.whyCompany': PROSE, 'freeText.whyRole': PROSE, 'freeText.coverLetter': PROSE,
  'freeText.additionalInfo': PROSE, 'freeText.other': PROSE,
  'file.resume': ['file'], 'file.coverLetter': ['file'], 'file.other': ['file'],
  'screening.previouslyEmployed': ANY_ANSWER, 'screening.other': ANY_ANSWER,
  // s2 core-gh: the new categories.
  'links.telegram': PROSE, 'address.full': PROSE,
  // 2026-12-12: a radio list of countries too ("Nationality: US / Canada / Other"), never TailorIT's AI's guess.
  'workAuth.citizenship': ['text', 'select', 'radio', 'combobox', 'typeahead-remote', 'checkbox-group', 'multiselect'],
  // 2026-12-17 (the owner: "They should be answered without AI"): a restrictive agreement asked in a box of text or
  // prose takes "Yes" or "No" (labelRules RESTRICTIVE_FACT asks it yes or no; policy.ts asTyped).
  'screening.restrictiveAgreement': [...YES_NO, 'text', 'textarea'], 'screening.governmentService': YES_NO,
  'screening.relatives': YES_NO,
  'screening.essentialFunctions': YES_NO, 'skills.certifications': [...PROSE, ...YES_NO],
  'screening.terminated': YES_NO, 'screening.conflictOfInterest': YES_NO,
  // 2026-12-16 (§63).
  'screening.clearanceConcern': YES_NO, 'screening.healthcareExclusion': YES_NO, 'screening.exclusionReinstated': YES_NO,
  'eeo.lgbtq': EEO,
  'preferences.relocationPlaces': [...PROSE, 'checkbox-group', 'multiselect'], 'education.summary': PROSE,
  // s2 core-gh end
  // s2 core-wd: a suffix typed or chosen from a list (Workday's Suffix); an extension typed; "I have a preferred name"
  // ticked, or answered yes or no.
  'identity.suffix': ['text', ...CHOICE], 'contact.phoneExtension': LINE, 'identity.hasPreferredName': YES_NO,
  // jr6 RULES: a signature's date in a date control or typed (JV-1's Jobvite date, Workday's "Date signed"); a form's
  // language chosen; an employee number typed; a job's or a school's place as its address parts are; an address
  // search's "Enter manually", on iCIMS's dropdown (never a remote search: the label contract of FIXPLAN §3.2); a
  // county typed or chosen; a privacy policy's residence, a place a question asks only of its residents, chosen; a
  // referral by an employee, yes or no. jr6 fix (RULES-R11): a signature's date drawn in parts takes its month and day
  // from lists (iCIMS's IForm dates; labelRules reads a list only as one part of the date).
  'consent.signatureDate': ['text', 'date', 'select', 'combobox'], 'languages.formLanguage': CHOICE,
  'identity.employeeId': LINE,
  'experience.city': LOOKUP, 'experience.region': LOOKUP, 'experience.country': LOOKUP, 'education.city': LOOKUP,
  'education.region': LOOKUP, 'education.country': LOOKUP, 'address.lookup': ['select', 'combobox'],
  // 2026-12-13: a county searched for too, as a city is.
  'address.county': LOOKUP, 'location.policyResidence': CHOICE,
  'referral.employeeReferred': YES_NO, 'location.residesIn': CHOICE,
  // jr6 RULES R2: OPT or CPT, yes or no (WD-30).
  'workAuth.opt': YES_NO_TEXT,
  // jr6 RULES R3: yes or no questions; an address's type, a source's detail chosen from a list; a time zone typed or
  // chosen, jr6 fix (RULES-R48-TZ, IC-R2: ARS's iCIMS "Time Zone", a dropdown with icimsdropdown-search, fixtures
  // jr6-ars-profile) or searched for.
  'screening.militaryTraining': YES_NO, 'address.type': CHOICE, 'referral.detail': CHOICE,
  // jr7 RULES-7 (ADP7-4: ADP's "What time zone do you live in?" is a multi react-select, snapshot7 adp1): one zone as a
  // set of one on a list that takes several too.
  'preferences.timeZone': ['text', ...CHOICE, 'typeahead-remote', 'multiselect'], 'location.inTimeZone': YES_NO,
  'experience.yearsIn': YES_NO,
  'skills.experienceWith': YES_NO,
  // jr6 RULES R3: living or working in a country, yes or no; a former name typed. 2026-12-14 (cross-check: "Have you
  // ever used any other names?" as a Yes/No went to TailorIT's AI): the other names typed in a box of prose too, and
  // whether there are any asked as yes or no (values.ts).
  'location.inCountry': YES_NO, 'identity.formerName': [...PROSE, ...YES_NO],
  // jr6 RULES R4: a prefix typed or chosen; yes or no; a line typed; a period, a method chosen; a box of an address or a
  // link.
  'identity.prefix': ['text', ...CHOICE], 'education.graduated': YES_NO, 'address.line3': LINE, 'salary.period': CHOICE,
  'application.resumeMethod': CHOICE, 'education.highSchool': YES_NO, 'address.mailing': PROSE,
  'links.facebook': PROSE, 'links.numbered': PROSE,
  // jr7 RULES-7 (UKGR-14): a national id or social security number typed, or its type chosen; never filled.
  'identity.nationalId': ['text', ...CHOICE],
  // jr7 RULES-7 R2: an entry's detail typed or chosen; a licence's number typed, its state typed, chosen or searched.
  'experience.detail': ['text', 'textarea', ...CHOICE], 'skills.certificationDetail': [...LOOKUP],
  'languages.preferred': ['text', ...CHOICE], 'location.inListedRegion': YES_NO,
  // 2026-12-11: an employer's website in a line or a box of text (a link), its phone and the supervisor's parts typed;
  // "May we contact this employer?" yes or no, also typed; a reason for leaving typed or chosen from a list
  // ("Resigned", "Laid off"); a reference's parts typed, the relationship and the years known also chosen; the
  // references written out in a line or a box.
  'experience.website': PROSE, 'experience.phone': LINE, 'experience.supervisorName': LINE,
  'experience.supervisorTitle': LINE, 'experience.supervisorPhone': LINE, 'experience.supervisorEmail': LINE,
  'experience.mayContact': YES_NO_TEXT, 'experience.reasonForLeaving': ['text', 'textarea', ...CHOICE],
  'reference.name': LINE, 'reference.relationship': ['text', ...CHOICE], 'reference.company': TYPED_NAME,
  'reference.title': TYPED_NAME, 'reference.phone': LINE, 'reference.email': LINE,
  'reference.yearsKnown': ['text', ...CHOICE], 'reference.list': PROSE,
  // 2026-12-13 (the owner's basic information): a preferred last name, how to say the name, a second phone and email
  // typed; WhatsApp messages and other or future jobs ticked or agreed to, as any consent; a contact method typed or
  // chosen; the kinds of work, the days and the shifts chosen, ticked in a group, typed, or asked as yes or no ("Are you
  // looking for full-time work?", "Are you able to work weekends?"); the hours and the office days typed, chosen, or
  // asked as yes or no ("Are you available to work 20 hours per week?"); on-call work, overtime, a driver's license and
  // transportation, yes or no (typed too).
  'identity.preferredLastName': LINE, 'identity.pronunciation': PROSE, 'contact.altPhone': LINE,
  'contact.altEmail': LINE, 'consent.whatsapp': CONSENT, 'consent.otherJobs': CONSENT,
  'preferences.contactMethod': ['text', ...CHOICE], 'preferences.employmentType': [...YES_NO_TEXT, 'checkbox-group',
    'multiselect'],
  'availability.days': [...YES_NO_TEXT, 'checkbox-group', 'multiselect'],
  'availability.shifts': [...YES_NO_TEXT, 'checkbox-group', 'multiselect'], 'availability.hoursPerWeek': YES_NO_TEXT,
  'preferences.onCall': YES_NO_TEXT, 'preferences.overtime': YES_NO_TEXT, 'preferences.officeDays': YES_NO_TEXT,
  'preferences.driversLicense': YES_NO_TEXT, 'preferences.transportation': YES_NO_TEXT,
  // 2026-12-15: yes or no, also typed.
  // 2026-12-16 (§65): applied (or interviewed) before, in a box of prose too.
  'screening.currentlyEmployed': YES_NO_TEXT, 'screening.previouslyApplied': [...YES_NO_TEXT, 'textarea'],
  // 2026-12-15: a street address typed in a line, or a box of text.
  'experience.address': PROSE,
  // 2026-12-16: yes or no; a box of text takes "Yes" or "No" as the other legal questions do (policy.ts handOffValue).
  'workAuth.sanctionedCountry': YES_NO,
  // 2026-12-16 (§62): a box, or a question asked as a choice (Yes and No, or an option that agrees).
  'consent.agreement': ['checkbox', 'radio', 'select', 'combobox'],
  unknown: ANY,
};

/** Whether a field of this kind can hold this category's answer. */
export function kindAllowed(category: FieldCategory, kind: FieldKind): boolean {
  return CATEGORY_KINDS[category].includes(kind);
}

/** What may supply a field's value (§8.2's "Value comes from"). */
export const VALUE_SOURCES = [
  /** The profile, derived values included (a name split, years computed from entries, a composed location). */
  'profile',
  /** Only a value the person gave explicitly in the profile: nothing derived or inferred. */
  'explicit-profile',
  /** The form's decline option, when the profile holds an explicit decline. */
  'explicit-decline',
  /** A deterministic rule ("I currently work here" from the current entry, a start date from a notice period). */
  'rule',
  /** A consent category the person pre-approved in settings. */
  'preapproved-consent',
  /** An answer the person saved earlier (Requirement F). */
  'saved',
  /** A draft from the resume (version 2: written and accepted; kept for the person's confirmation while
   *  settings.llm.confirmDrafts is on). */
  'llm-draft',
  /** An AI answer (version 2): one of the field's own options, or a short text, marked "AI guess" when nothing settles
   *  it (plan/answers.ts). */
  'llm-answer',
] as const;
export type ValueSource = (typeof VALUE_SOURCES)[number];

/** Where a class's value may come from, and which uncertain steps may play any part in it (one row of §8.2). */
export interface ClassPolicy {
  valueFrom: readonly ValueSource[];
  /** Whether a saved answer may supply the value: in any scope, only the company's (same platform and board), never. */
  savedAnswers: 'global' | 'company' | 'never';
  /** Whether the LLM tiebreak may choose an option: as the matcher's domain allows, for any option list (the
   *  `generic` pick category), or never. */
  llmTiebreak: 'per-domain' | 'allowed' | 'never' | 'not-applicable';
  /** What a category that came only from LLM classification may do: fill, always flagged; write a draft; nothing. */
  llmClassified: 'fill-flagged' | 'draft-only' | 'never' | 'not-applicable';
  /** Whether fuzzy matching may run: as the matcher's domain allows, the generic matching, or never. */
  fuzzy: 'per-domain' | 'generic' | 'never' | 'not-applicable';
}

/**
 * §8.2's table, one row per class. The owner's amendments (docs/SPEC-AMENDMENTS.md) put back its "draft only" cell for
 * a free-text category only the LLM classified (docs/ARCHITECTURE.md had made it needs-user), and add the AI answer as
 * a source of the unknown and free-text classes (a short text, or one of the field's options), and of the profile
 * categories ANSWERABLE_PROFILE_CATEGORIES lists. The rule source of the unknown class is
 * screening.previously-employed. 2026-12-12 (review, round 5): the draft of the person's Edit with AI is a source of
 * the unknown class too, as it is of free text (plan/drafts.ts aiEditableField offers it there, and the Guard's
 * guard/provenance.ts CLASS_PROVENANCES lets it in). valueFrom is the design's record, which no code reads: the
 * Guard's table is the one enforced.
 */
export const CLASS_POLICIES: Readonly<Record<PolicyClass, ClassPolicy>> = {
  profile: { valueFrom: ['profile', 'rule'], savedAnswers: 'global', llmTiebreak: 'per-domain',
    llmClassified: 'fill-flagged', fuzzy: 'per-domain' },
  sensitive: { valueFrom: ['explicit-profile'], savedAnswers: 'never', llmTiebreak: 'never', llmClassified: 'never',
    fuzzy: 'never' },
  legal: { valueFrom: ['explicit-profile', 'explicit-decline'], savedAnswers: 'never', llmTiebreak: 'never',
    llmClassified: 'never', fuzzy: 'never' },
  eeo: { valueFrom: ['explicit-profile', 'explicit-decline'], savedAnswers: 'never', llmTiebreak: 'never',
    llmClassified: 'never', fuzzy: 'never' },
  consent: { valueFrom: ['preapproved-consent'], savedAnswers: 'never', llmTiebreak: 'never', llmClassified: 'never',
    fuzzy: 'never' },
  attention: { valueFrom: [], savedAnswers: 'never', llmTiebreak: 'never', llmClassified: 'never', fuzzy: 'never' },
  'free-text': { valueFrom: ['saved', 'llm-draft', 'llm-answer'], savedAnswers: 'company', llmTiebreak: 'not-applicable',
    llmClassified: 'draft-only', fuzzy: 'not-applicable' },
  file: { valueFrom: ['profile'], savedAnswers: 'never', llmTiebreak: 'never', llmClassified: 'never',
    fuzzy: 'not-applicable' },
  unknown: { valueFrom: ['saved', 'rule', 'llm-draft', 'llm-answer'], savedAnswers: 'global', llmTiebreak: 'allowed',
    llmClassified: 'not-applicable', fuzzy: 'generic' },
};

/**
 * The only classes in which saved answers, the LLM tiebreak, LLM classification or fuzzy matching may play any part
 * (docs/ARCHITECTURE.md). In every other class the value comes only from the profile, a rule or settings.
 */
export const OPEN_CLASSES: readonly PolicyClass[] = ['profile', 'free-text', 'unknown'];

/**
 * Categories no profile value, saved answer, LLM classification or pre-approval may fill: an attention check, an AI
 * attestation and unrecognised consent can never be pre-approved (§8.7). Criminal history was here until the owner's
 * amendments (docs/SPEC-AMENDMENTS.md §6). Since the owner's decisions of 2026-11-01 (§11) each has one way in of its
 * own: an attention check TailorIT's AI answers while settings.modes.ai is 'all' (AI_OPENED_CATEGORIES), a required
 * unrecognised consent is ticked by the rule consent.required, and an AI attestation by consent.no-ai-attestation, only
 * when the run used no AI at all (policy.ts consentValue; the Guard allows those and nothing else).
 */
export const USER_ONLY_CATEGORIES: ReadonlySet<FieldCategory> = new Set<FieldCategory>(['attentionCheck',
  'consent.aiAttestation', 'consent.other']);

/**
 * The closed categories TailorIT's AI may answer when the profile holds no value for them, while the person lets it
 * (settings.modes.ai 'all', the default: the owner's decision of 2026-11-01, docs/SPEC-AMENDMENTS.md §11): the expected
 * pay and its currency, and attention checks. Since 2026-12-16 (§63) no legal or screening question: work
 * authorization, sponsorship, a work status, a visa type, a clearance, being 18 or over and criminal history were
 * here, and are the profile's alone now, else the person's. Never a self-identification (EEO) question, pronouns, a
 * consent, a contact detail or an identity number. The answer is TailorIT's `all` scope (an "AI guess" unless a fact
 * settles it); the person's own sensitive answers never reach the AI.
 */
export const AI_OPENED_CATEGORIES: ReadonlySet<FieldCategory> = new Set<FieldCategory>(['salary.expected',
  'salary.currency', 'attentionCheck',
  // 2026-12-16 (§63, the owner, of a United States citizen, work authorization, sponsorship and Public Trust question
  // among others: "you should answer them without AI ... AI will be used for only matching"): no legal or screening
  // question is TailorIT's AI's guess any more: work authorization, sponsorship (now, in the future, or both), a work
  // status, a visa type, a clearance, being 18 or over, criminal history, government or military service, a
  // restrictive agreement, relatives at the company, OPT and military training (opened here since 2026-11-01, §11, and
  // jr6) are the profile's alone, else the person's.
]);

/**
 * jr6 fix (revD-04): the AI-opened categories no résumé or posting can settle (a contract the person may be bound by,
 * relatives at the company, military training for this role): TailorIT's answer to one is always written as an "AI
 * guess" (plan/frame.ts planAnswer), whatever basis it gives, so a legal guess is never shown as a fact and the
 * auto-apply agent's legal-guess rule (settings.agentSkip.legalGuess) sees it.
 */
export const GUESS_ONLY_CATEGORIES: ReadonlySet<FieldCategory> = new Set<FieldCategory>([
  'screening.restrictiveAgreement', 'screening.relatives', 'screening.militaryTraining']);

/**
 * 2026-12-11 (the owner's "basic information"): the profile categories whose value is the person's own record about
 * someone else: a supervisor's details, a reference's, whether an employer or a supervisor may be contacted, and a
 * referral by an employee. A field that names another person takes them, where it takes none of the applicant's own
 * details (classifyRules isOwnDetail, plan/frame.ts withoutOwnDetail).
 */
export const ABOUT_OTHERS_CATEGORIES: ReadonlySet<FieldCategory> = new Set<FieldCategory>([
  'experience.supervisorName', 'experience.supervisorTitle', 'experience.supervisorPhone', 'experience.supervisorEmail',
  'experience.mayContact', 'reference.name', 'reference.relationship', 'reference.company', 'reference.title',
  'reference.phone', 'reference.email', 'reference.yearsKnown', 'reference.list', 'referral.employeeReferred',
  'referral.referrerName']);

/**
 * The profile categories an AI answer may fill when the profile holds no value for them (the owner's amendments): job
 * preferences, availability, how the person heard of the job, years of experience and a skill chosen from a list. Never
 * a name, contact detail, address, link, school, employer, date or file: those come from the profile or stay blank.
 * 2026-12-16 (PROFILE_INFO_CATEGORIES): a job preference, the start date or notice period and how the person heard of
 * jobs only where the profile holds a value the AI matches to the question; the work-availability questions (added
 * 2026-12-13) never: they left this list.
 */
export const ANSWERABLE_PROFILE_CATEGORIES: ReadonlySet<FieldCategory> = new Set<FieldCategory>([
  'preferences.relocation', 'preferences.workArrangement', 'preferences.travel', 'availability.noticePeriod',
  'availability.startDate', 'referral.source', 'experience.totalYears', 'skills.list',
  // s2 core-gh review (C4): certifications the profile does not settle, as the AI answered them before this round.
  'skills.certifications',
  // jr6 RULES R3 (JV-16): years in something, experience with something, and a time zone the rules do not settle.
  'experience.yearsIn', 'skills.experienceWith', 'location.inTimeZone',
  // jr6 RULES R3 (JZ-11): living or working in a country the address does not settle (a place no country names).
  'location.inCountry',
  // jr7 RULES-7 R2 (RBP7-08): living in one of the listed states, where the list cannot be read.
  'location.inListedRegion',
  // jr6 RULES R4 (ICIMS-25, ADP-20): a graduation, a high-school diploma the education entries do not settle.
  'education.graduated', 'education.highSchool']);

/**
 * 2026-12-13 (the owner: "... should be in profile info. so they should be filled from profile(not AI, or the
 * other)"): the personal details only the profile answers, never TailorIT's AI, not even to settle a tie among a list's
 * options (plan/answers.ts answerableGap): a name's prefix, a preferred last name, other names, how to say the name, a
 * third address line, the county, a second phone or email, and a referrer's name.
 */
export const PERSONAL_DETAIL_CATEGORIES: ReadonlySet<FieldCategory> = new Set<FieldCategory>(['identity.prefix',
  'identity.preferredLastName', 'identity.formerName', 'identity.pronunciation', 'address.line3', 'address.county',
  'contact.altPhone', 'contact.altEmail', 'referral.referrerName']);

/**
 * 2026-12-16 (the owner: "profile info like each role on work experience, employment details on each role, reason for
 * leaving, ... inputs should be filled from profile info(not AI). If these value is empty, you should leave them for
 * the user(don't make it)"; docs/SPEC-AMENDMENTS.md §54): the answers the person keeps in their profile info, which
 * only the profile gives: the job preferences (relocation, work arrangement, travel), the start date and notice period,
 * how they heard of jobs and whether an employee referred them, the work availability (the contact method, the kinds
 * of work, the days, shifts and hours, on-call work, overtime, office days, a driver's license, transportation), and a
 * role's employment details (the employer's website, phone and address, the supervisor, whether the employer may be
 * contacted, the reason for leaving). Where the profile holds none, the field is left for the person: no answer of
 * TailorIT's AI (plan/answers.ts answerableGap), no "AI guess", and no answer TailorIT prepared for the job
 * (resolver/submitted.ts findDraftAnswer; the Guard, guard/provenance.ts). Where it holds one, TailorIT's AI may still
 * match it to a question's options the matcher could not settle, for those of ANSWERABLE_PROFILE_CATEGORIES alone (the
 * job preferences, the start date, the notice period and the source: the facts TailorIT's AI reads hold them). A
 * field in a job's or a school's own block is that entry's, whatever its category (plan/answers.ts, plan/drafts.ts).
 */
export const PROFILE_INFO_CATEGORIES: ReadonlySet<FieldCategory> = new Set<FieldCategory>([
  'preferences.relocation', 'preferences.workArrangement', 'preferences.travel', 'availability.startDate',
  'availability.noticePeriod', 'referral.source', 'referral.employeeReferred',
  'preferences.contactMethod', 'preferences.employmentType', 'availability.days', 'availability.shifts',
  'availability.hoursPerWeek', 'preferences.onCall', 'preferences.overtime', 'preferences.officeDays',
  'preferences.driversLicense', 'preferences.transportation',
  'experience.website', 'experience.phone', 'experience.address', 'experience.supervisorName',
  'experience.supervisorTitle', 'experience.supervisorPhone', 'experience.supervisorEmail', 'experience.mayContact',
  'experience.reasonForLeaving',
  // 2026-12-17 (the owner's screenshot: "Do you currently hold, or have you ever held, a professional license or
  // certification?", "They should be answered without AI. AI will be used for only matching"): the certifications.
  'skills.certifications']);

/**
 * 2026-12-16 (the owner, of Regions' Workday question "Have you previously worked for Regions or any of its
 * affiliates?": "this should be answered without AI. AI will be used for only matching for 1st applier";
 * docs/SPEC-AMENDMENTS.md §60): the questions the profile's work history alone answers, by the rule that reads the
 * employers they name (resolver/values.ts previouslyEmployedValue). Where it gives no answer (a spouse asked of too,
 * an employer by its kind: "a government agency"), the field is left for the person: no answer of TailorIT's AI
 * (plan/answers.ts answerableGap) and none TailorIT prepared for the job (resolver/submitted.ts findDraftAnswer; the
 * Guard, guard/provenance.ts). The person's own answers (saved, or given on an application before) still apply.
 */
export const WORK_HISTORY_CATEGORIES: ReadonlySet<FieldCategory> = new Set<FieldCategory>([
  'screening.previouslyEmployed']);

/**
 * 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
 * profiles. They will be fetched from resume."; docs/SPEC-AMENDMENTS.md §52): the questions only the run's resume
 * answers: the person's skills, the experience a question names and a role's description. None takes a saved answer
 * (it names no resume, and a description saved once would fill every role), another job's earlier answer (another
 * resume may have given it), TailorIT's prepared answer (it names no resume) or a placeholder (the resume giving none
 * is not the person having none): the run's resume answers them, else TailorIT's AI where it may answer a skills
 * question (plan/answers.ts), else the person. 2026-12-16 (review; the lead's D1b): so does every skill question the
 * words of a field show, whatever its category, field by field (resolver/submitted.ts restsOnResume, which the Guard,
 * seeing the category alone, cannot read): the years with a skill ("Do you have 3+ years of experience with Kafka?"),
 * never the years as a title; a level, rating, proficiency or familiarity in one.
 */
export const RESUME_ONLY_CATEGORIES: ReadonlySet<FieldCategory> = new Set<FieldCategory>(['skills.list',
  'skills.experienceWith', 'experience.description']);

/** 2026-12-15 (review): whether a question of this category may ever take a saved answer, so whether Save my answer is
 *  offered on it (plan/frame.ts savableField, background/row-actions.ts and ui/report/model.ts offersSave): its class
 *  takes saved answers (CLASS_POLICIES), and it is none of RESUME_ONLY_CATEGORIES, which the run's resume alone answers
 *  (resolve.ts never looks one up for them, and the Guard refuses one). 2026-12-16 (review; the lead's D1b): the
 *  category's gate only: a field whose own words rest it on the run's resume (resolver/submitted.ts restsOnResume) is
 *  refused field by field, where its spec is read (resolve.ts, plan/frame.ts savableField, which the content script
 *  follows: it never marks such a field edited by the person, nor reads its answer for TailorIT). */
export function takesSavedAnswers(category: FieldCategory): boolean {
  return CLASS_POLICIES[policyClassOf(category)].savedAnswers !== 'never' && !RESUME_ONLY_CATEGORIES.has(category);
}

/** 2026-12-14: the text a visa's type takes from the profile (policy.ts visaTypeValue), and the only one guard/provenance.ts
 *  lets rule legal.visa-not-applicable type. */
export const VISA_NOT_APPLICABLE = 'N/A';
