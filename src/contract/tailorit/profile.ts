import { z } from 'zod';
import {
  CalendarDateSchema,
  CountryCodeSchema,
  InstantSchema,
  sensitive,
  textOf,
  WebUrlSchema,
  YearMonthSchema,
} from './common';
import { AUTOFILL_RESUME_KINDS } from './resumes';

// The autofill profile (GET and PUT /api/autofill/profile), edited on Settings › Autofill and seeded from a resume.
// Two parts, stored and served apart: the profile, which the extension reads for every fill, and the sensitive part
// (work authorization, self-identification, age, criminal record, pronouns, pay), which it fetches only when a form
// asks such a question, and only with the profile:sensitive scope. Entities, not strings: the extension's matcher maps
// them onto each site's options. The value lists equal the extension's own (its src/core/enums.ts): DEGREE_LEVELS as
// written there, the others in kebab case.

/** `professional` covers MBA, JD and MD. */
export const DEGREE_LEVELS = [
  'highSchool',
  'associate',
  'bachelor',
  'master',
  'doctorate',
  'professional',
  'other',
] as const;
export type DegreeLevel = (typeof DEGREE_LEVELS)[number];

export const LANGUAGE_PROFICIENCIES = [
  'elementary',
  'limited-working',
  'professional-working',
  'full-professional',
  'native',
] as const;
export type LanguageProficiency = (typeof LANGUAGE_PROFICIENCIES)[number];

/** The job preferences' own list (Settings), which the seed copies. */
export const WORK_ARRANGEMENTS = ['remote', 'hybrid', 'onsite'] as const;
export type WorkArrangement = (typeof WORK_ARRANGEMENTS)[number];

/**
 * Version 8: documents.coverLetters, when Prepare & Queue writes a cover letter: `required`, only when the
 * application requires one (a required cover-letter question, or a posting that says so); `always`, for every job.
 */
export const AUTOFILL_COVER_LETTER_MODES = ['required', 'always'] as const;
export type AutofillCoverLetterMode = (typeof AUTOFILL_COVER_LETTER_MODES)[number];

/** A repeatable entry's id, kept across edits so the page can tell the entries apart (a UUID will do). */
const EntryIdSchema = z.string().regex(/^[A-Za-z0-9_-]{1,40}$/);

/** The longest note the profile's `anythingElse` holds ("Anything else we should know?"). */
export const AUTOFILL_ANYTHING_ELSE_MAX = 2000;

// The extension's snapshot round 2 (2026-11-07, the owner: "you can add them on autofill profile data"): the answers its
// forms asked for that the profile could not give. Each one is optional in what is sent and has a default, so a page or
// a copy that does not know it still parses, and a save without it keeps the answer already stored (repository.ts).

/** Workday's required "Phone Device Type". */
export const PHONE_DEVICE_TYPES = ['mobile', 'home', 'work'] as const;
export type PhoneDeviceType = (typeof PHONE_DEVICE_TYPES)[number];

/** The kind of "How did you hear about us?" answer, for a list of kinds (Workday's two-level list: Career Websites,
 *  Employee Referral, In Person Event, Social Media...). */
export const REFERRAL_CATEGORIES = [
  'job-board',
  'company-website',
  'employee-referral',
  'recruiter',
  'social-media',
  'event',
  'other',
] as const;
export type ReferralCategory = (typeof REFERRAL_CATEGORIES)[number];

/** A certification ("Do you hold any industry related certifications?"): its name, who issued it, the year. */
export const AutofillCertificationSchema = z.object({
  name: textOf(150).min(1, 'Required'),
  /** '' when not known. */
  issuer: textOf(150),
  year: z.number().int().min(1950).max(2100).nullable(),
});
export type AutofillCertification = z.infer<typeof AutofillCertificationSchema>;

// 2026-12-11 (the owner: "You should build so that user can input all basic information data ... Reference, Company
// website on every role, location, ...."): what a form asks beside the profile's own facts: each role's employer details
// (its website and phone, the supervisor, whether it may be contacted, the reason for leaving), the person's references,
// and how "Were you referred by an employee?" is answered. Each one optional in what is sent and with a default, as
// snapshot round 2's are, so a page or a copy that does not know it still parses, and a save without it keeps the answer
// already stored (repository.ts: a role's own by its id).

/** A phone number as written ("+1 512 555 0100"), as the person's own is kept. */
const PhoneTextSchema = z
  .string()
  .max(30, 'Use at most 30 characters')
  .regex(/^[0-9+().\s-]*$/, 'Use digits, spaces and + ( ) - only');

/** An email address, or '' when not known. */
const EmailOrBlankSchema = z.union([
  z.literal(''),
  z.email('Enter a valid email address').max(254, 'Use at most 254 characters'),
]);

/** A role's supervisor ("Supervisor's Name", "Supervisor Phone"); '' for what is not known. */
export const AutofillSupervisorSchema = z.object({
  name: textOf(100),
  title: textOf(100),
  phone: PhoneTextSchema,
  email: EmailOrBlankSchema,
});
export type AutofillSupervisor = z.infer<typeof AutofillSupervisorSchema>;

/** A supervisor nobody named. */
const noSupervisor = (): AutofillSupervisor => ({ name: '', title: '', phone: '', email: '' });

/** A professional reference ("References: Please enter names and contact information"): who, how they know the person,
 *  where they work and how to reach them. */
export const AutofillReferenceSchema = z.object({
  id: EntryIdSchema,
  name: textOf(100).min(1, 'Required'),
  /** "Former manager", "Colleague"; '' when not said. */
  relationship: textOf(100),
  /** Where the reference works; '' when not said. */
  company: textOf(200),
  /** The reference's job title; '' when not said. */
  title: textOf(200),
  phone: PhoneTextSchema,
  email: EmailOrBlankSchema,
  /** How many years they have known the person; null when not said. */
  yearsKnown: z.number().int().min(0, 'Use 0 or more').max(80, 'Use at most 80').nullable(),
});
export type AutofillReference = z.infer<typeof AutofillReferenceSchema>;

/** The most references a profile keeps. */
export const AUTOFILL_REFERENCES_MAX = 10;

/** How "Were you referred by an employee?" is answered: `no`, No on every form; `leave`, left for the person. */
export const EMPLOYEE_REFERRAL_ANSWERS = ['no', 'leave'] as const;
export type EmployeeReferralAnswer = (typeof EMPLOYEE_REFERRAL_ANSWERS)[number];

/** 2026-12-15: how "Have you previously applied to us?" is answered: `no`, No on every form; `leave`, left for the
 *  person. */
export const PREVIOUS_APPLICATION_ANSWERS = ['no', 'leave'] as const;
export type PreviousApplicationAnswer = (typeof PREVIOUS_APPLICATION_ANSWERS)[number];

// 2026-12-13 (the owner: "Country, City, County, I have a preferred or chosen name, `I would like to receive text
// message to this number about my job application`, `Were you referred by a current employee? If yes, enter their
// name.`, .... should be in profile info. so they should be filled from profile(not AI, or the other). Current Profile
// info is not enough"; "Profile should include all possible choice"): the rest of a form's basic information, which the
// extension answers from the profile by its own rules, never with an answer an AI wrote: the name's prefix, preferred
// last name, other names and pronunciation; a third address line, the county, a second phone and a second email; and
// how the person wants to be contacted and what work, days, shifts and hours they want. Each one optional in what is
// sent and with a default, as 2026-12-11's are, so a page or a copy that does not know it still parses, and a save
// without it keeps the answer already stored (repository.ts ADDED_PLACES). Not set (null, []) leaves a question as it
// was before them. No value was added to a list an older copy reads: it would refuse GET /profile whole.

/** 2026-12-13: a name's prefix ("Prefix", "Title", "Salutation"), shown Mr., Ms., Mrs., Miss, Mx., Dr., Prof. */
export const NAME_PREFIXES = ['mr', 'ms', 'mrs', 'miss', 'mx', 'dr', 'prof'] as const;
export type NamePrefix = (typeof NAME_PREFIXES)[number];

/** 2026-12-13: a yes or no the person answers once for every form (null where it may be: not said). */
export const YES_NO = ['yes', 'no'] as const;

/**
 * 2026-12-16 (the owner: "profile info will include: I understand (or consent - you should choose suitable expression
 * for all): AI analyze my resume, AI transcript for the interview, ..., Drug test, FingerPrint, ... All things. If these
 * types of question is encountered, it will be answered without AI. AI will be used for only matching"): the checks
 * and agreements an application asks the person to consent to or acknowledge. Each is answered from the profile alone
 * ('yes' consents or agrees, 'no' does not); null is not said, which leaves such a question to the extension's Consent
 * boxes setting for a box and to the person for a question.
 */
export const AGREEMENT_KINDS = [
  /** AI reviewing, screening or scoring the person's resume and application. */
  'aiScreening',
  /** AI note-taking, transcripts or summaries of the person's interviews. */
  'aiInterview',
  /** The person's interviews recorded (audio or video). */
  'interviewRecording',
  'backgroundCheck',
  /** 2026-12-17 (the owner's screenshot: "do you consent to identity verification through Didit ..., including the
   *  collection of your ID image, a live selfie, and the facial data created from them"): the person's identity
   *  verified from an ID document's image and a live selfie, with the facial data made from them. */
  'identityVerification',
  /** A drug test or drug screening. */
  'drugTest',
  'fingerprinting',
  'creditCheck',
  /** A driving record (MVR) check. */
  'drivingRecord',
  /** A pre-employment medical exam or physical. */
  'medicalExam',
  /** Complying with a vaccination requirement. */
  'vaccination',
  /** The person's references contacted. */
  'referenceCheck',
  /** An assessment, a skills test or a personality test. */
  'assessment',
  /** A confidentiality or non-disclosure agreement signed. */
  'confidentiality',
  /** A polygraph examination taken. */
  'polygraph',
  /** The employer's use of E-Verify acknowledged. */
  'eVerify',
  /** 2026-12-17 (the owner, asked whether the one "I understand and agree to" row of boxes should have an 'Other' box:
   *  "Add an Other box"): any other check or agreement an application asks the person to consent to or acknowledge, one
   *  none of the kinds above names (a social media screening, an education verification, a psychological evaluation). */
  'other',
] as const;
export type AgreementKind = (typeof AGREEMENT_KINDS)[number];

const agreement = z.enum(YES_NO).nullable().default(null);
/** 2026-12-16: the person's answer to each check and agreement (AGREEMENT_KINDS). */
export const AutofillAgreementsSchema = z.object({
  aiScreening: agreement,
  aiInterview: agreement,
  interviewRecording: agreement,
  backgroundCheck: agreement,
  identityVerification: agreement,
  drugTest: agreement,
  fingerprinting: agreement,
  creditCheck: agreement,
  drivingRecord: agreement,
  medicalExam: agreement,
  vaccination: agreement,
  referenceCheck: agreement,
  assessment: agreement,
  confidentiality: agreement,
  polygraph: agreement,
  eVerify: agreement,
  other: agreement,
});
export type AutofillAgreements = z.infer<typeof AutofillAgreementsSchema>;
/** Every agreement not said. */
export const EMPTY_AUTOFILL_AGREEMENTS: AutofillAgreements = {
  aiScreening: null,
  aiInterview: null,
  interviewRecording: null,
  backgroundCheck: null,
  identityVerification: null,
  drugTest: null,
  fingerprinting: null,
  creditCheck: null,
  drivingRecord: null,
  medicalExam: null,
  vaccination: null,
  referenceCheck: null,
  assessment: null,
  confidentiality: null,
  polygraph: null,
  eVerify: null,
  other: null,
};
export type YesNo = (typeof YES_NO)[number];

/** 2026-12-13: how the person prefers to be contacted ("Preferred method of contact"): email, a phone call, a text
 *  message (SMS) or WhatsApp. */
export const CONTACT_METHODS = ['email', 'phone', 'text', 'whatsapp'] as const;
export type ContactMethod = (typeof CONTACT_METHODS)[number];

/**
 * 2026-12-13: the kinds of work a person may want ("Employment type", "Are you looking for full-time work?"), in kebab
 * case: not the job listings' list of the same name in TailorIT's root package, which writes its fewer kinds in snake
 * case. This order is the priority order where a form takes one: the first of the person's that the form offers.
 */
export const EMPLOYMENT_TYPES = [
  'full-time',
  'part-time',
  'contract',
  'contract-to-hire',
  'temporary',
  'seasonal',
  'internship',
] as const;
export type AutofillEmploymentType = (typeof EMPLOYMENT_TYPES)[number];

/** 2026-12-13: the days of the week, Monday first ("Which days are you available to work?"). */
export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type AutofillWeekday = (typeof WEEKDAYS)[number];

/** 2026-12-13: the shifts a person may work ("Which shifts are you available to work?"). */
export const WORK_SHIFTS = ['day', 'evening', 'night', 'rotating'] as const;
export type WorkShift = (typeof WORK_SHIFTS)[number];

/** Where a school or a job is; '' or null for what is not known. */
export const AutofillPlaceSchema = z.object({
  city: textOf(100),
  region: textOf(100),
  country: CountryCodeSchema.nullable(),
});
export type AutofillPlace = z.infer<typeof AutofillPlaceSchema>;

export const AutofillEducationSchema = z.object({
  id: EntryIdSchema,
  institution: z.object({
    /** The full official name ("The University of Texas at Austin"). */
    canonicalName: textOf(200).min(1, 'Required'),
    /** Other names forms use ("UT Austin", "UT-Austin"). */
    aliases: z.array(textOf(200)).max(10),
    /** Its IPEDS unit id and ROR id, when known: the extension's vocabulary looks those up first. */
    ids: z
      .object({ ipeds: z.string().regex(/^\d{6}$/).optional(), ror: z.string().regex(/^0[a-z0-9]{8}$/).optional() })
      .optional(),
  }),
  degree: z.object({
    level: z.enum(DEGREE_LEVELS),
    /** "BS", "BSc", "MBA"; '' when only the level is known. */
    type: textOf(40),
    /** Field of study ("Computer Science"); '' for none. */
    field: textOf(150),
    /** CIP 2020 code ("11.0701"), when known. */
    cip: z.string().regex(/^\d{2}\.\d{4}$/).optional(),
  }),
  /** '' for none. */
  minor: textOf(150),
  startDate: YearMonthSchema.nullable(),
  endDate: YearMonthSchema.nullable(),
  /** Still studying there; `endDate` is then the expected graduation. */
  current: z.boolean(),
  gpa: z.object({ value: z.number().min(0).max(100), scale: z.number().positive().max(100) }).nullable(),
  location: AutofillPlaceSchema,
});
export type AutofillEducation = z.infer<typeof AutofillEducationSchema>;

export const AutofillExperienceSchema = z.object({
  id: EntryIdSchema,
  company: textOf(200).min(1, 'Required'),
  title: textOf(200).min(1, 'Required'),
  location: AutofillPlaceSchema,
  startDate: YearMonthSchema.nullable(),
  endDate: YearMonthSchema.nullable(),
  /** "I currently work here": the extension ticks it and leaves the end date alone. */
  current: z.boolean(),
  /**
   * Plain text, for forms that ask for a description per role. 2026-12-15 (the owner: "For autofill, It won't use
   * Skills and description on each role on work experience on profiles. They will be fetched from resume."): kept for
   * older copies of the extension, never filled by "Fill from my resume", and unused by autofill since: a form's role
   * summary is the attached resume's (AutofillResumeFactsSchema).
   */
  description: textOf(4000),
  /** 2026-12-11: the employer's website ("Company Website"); '' when not known. */
  website: WebUrlSchema.default(''),
  /** 2026-12-11: the employer's phone ("Company Phone Number"), as written; '' when not known. */
  phone: PhoneTextSchema.default(''),
  /** 2026-12-11: the person's supervisor in this role. */
  supervisor: AutofillSupervisorSchema.default(noSupervisor),
  /** 2026-12-11: "May we contact this employer?"; null when not said. */
  mayContact: z.boolean().nullable().default(null),
  /** 2026-12-11: "Reason for Leaving"; '' when not said. */
  reasonForLeaving: textOf(300).default(''),
  /** 2026-12-15 (the owner: "When each roles on work experience ask for address, city, state, They should be fetched
   *  from profile info ... User Profile work experience on frontend should include address as well"): the employer's
   *  street address for this role ("6830 Coal Creek Pkwy SE"), its city, region and country in `location`; '' when not
   *  said. */
  address: textOf(200).default(''),
  /** 2026-12-16 (the owner, of "Are you currently or have you ever been an employee, temporary worker, or contingent
   *  worker at Akamai Technologies?": "you should answer them without AI. If new sample question is needed on profile
   *  info, add"): the kind of work this role was (EMPLOYMENT_TYPES: an employee's full-time or part-time work, or
   *  contract, temporary or seasonal work); null when not said. */
  employmentType: z.enum(EMPLOYMENT_TYPES).nullable().default(null),
});
export type AutofillExperience = z.infer<typeof AutofillExperienceSchema>;

/** 2026-12-11: a role's employer details. 2026-12-15: and its street address. 2026-12-16: and its employment type. */
export type AutofillEmployerDetails = Pick<AutofillExperience, 'website' | 'phone' | 'supervisor' | 'mayContact' |
  'reasonForLeaving' | 'address' | 'employmentType'>;

/** 2026-12-11: a role's employer details when nothing is known of them, as the schema's defaults give them (a role read
 *  off a resume, which names none). */
export function blankEmployerDetails(): AutofillEmployerDetails {
  return { website: '', phone: '', supervisor: noSupervisor(), mayContact: null, reasonForLeaving: '', address: '',
    employmentType: null };
}

export const AutofillProfileSchema = z.object({
  name: z.object({
    first: textOf(100),
    middle: textOf(100),
    last: textOf(100),
    /** "Jr.", "III". */
    suffix: textOf(20),
    /** "Preferred first name"; '' = the same as `first`. 2026-12-13: it also answers "I have a preferred or chosen
     *  name": yes when it is set and is not `first`. */
    preferred: textOf(100),
    /** 2026-12-13: "Prefix" (NAME_PREFIXES); null when not said. */
    prefix: z.enum(NAME_PREFIXES).nullable().default(null),
    /** 2026-12-13: "Preferred last name"; '' = the same as `last`. */
    preferredLast: textOf(100).default(''),
    /** 2026-12-13: former, maiden or other names the person has used ("Other names used"), at most five. */
    otherNames: z.array(textOf(100).min(1, 'Required')).max(5).default([]),
    /** 2026-12-13: how to say the name ("Name pronunciation"); '' when not said. */
    pronunciation: textOf(100).default(''),
  }),
  contact: z.object({
    /** '' = the account's sign-in address (GET answers with it filled in, when this rule takes it; else ''). */
    email: z.union([z.literal(''), z.email('Enter a valid email address').max(254, 'Use at most 254 characters')]),
    phone: z.object({
      /** As written, E.164 preferred ("+1 512 555 0100"); the extension formats it per widget. */
      number: z
        .string()
        .max(30, 'Use at most 30 characters')
        .regex(/^[0-9+().\s-]*$/, 'Use digits, spaces and + ( ) - only'),
      country: CountryCodeSchema.nullable(),
      extension: z.string().max(8, 'Use at most 8 digits').regex(/^\d*$/, 'Use digits only'),
      /** Snapshot round 2: mobile, home or work phone; null when not said. */
      type: z.enum(PHONE_DEVICE_TYPES).nullable().default(null),
    }),
    address: z.object({
      line1: textOf(200),
      line2: textOf(200),
      /** 2026-12-13: "Address Line 3"; '' for none. */
      line3: textOf(200).default(''),
      city: textOf(100),
      /** 2026-12-13: "County" as the person types it ("Travis County" or "Travis"); '' when not said. */
      county: textOf(100).default(''),
      /** A US state or Canadian province code ("TX", "ON"), else the region as written. */
      region: textOf(100),
      postalCode: textOf(20),
      country: CountryCodeSchema.nullable(),
    }),
    /** 2026-12-13: a second phone number ("Alternate phone"), as written, as `phone.number` is; '' for none. */
    altPhone: PhoneTextSchema.default(''),
    /** 2026-12-13: a second email address ("Alternate email"); '' for none. */
    altEmail: EmailOrBlankSchema.default(''),
  }),
  links: z.object({
    linkedin: WebUrlSchema,
    github: WebUrlSchema,
    portfolio: WebUrlSchema,
    website: WebUrlSchema,
    /** Snapshot round 2: X (Twitter) and Telegram profiles as links ("https://x.com/<handle>", "https://t.me/<handle>");
     *  a form's "username" box takes the handle from them. */
    x: WebUrlSchema.default(''),
    telegram: WebUrlSchema.default(''),
    other: z.array(z.object({ label: textOf(60), url: WebUrlSchema })).max(10),
  }),
  /** Most recent first, as on the resume. */
  education: z.array(AutofillEducationSchema).max(10),
  experience: z.array(AutofillExperienceSchema).max(30),
  languages: z
    .array(
      z.object({ language: textOf(60).min(1, 'Required'), proficiency: z.enum(LANGUAGE_PROFICIENCIES).nullable() }),
    )
    .max(20),
  /** 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
   *  profiles. They will be fetched from resume."): kept for older copies of the extension, never filled by "Fill from
   *  my resume", and unused by autofill since: a form's skills are the attached resume's
   *  (AutofillResumeFactsSchema). */
  skills: z.array(textOf(80)).max(200),
  preferences: z.object({
    earliestStartDate: CalendarDateSchema.nullable(),
    noticePeriodWeeks: z.number().int().min(0).max(52).nullable(),
    willingToRelocate: z.enum(YES_NO).nullable(),
    workArrangements: z.array(z.enum(WORK_ARRANGEMENTS)).max(3),
    travelPercent: z.number().int().min(0).max(100).nullable(),
    /** The usual answer to "How did you hear about us?"; '' = ask each time. */
    referralSource: textOf(100),
    /** Snapshot round 2: the kind of that answer, for a list of kinds; null when not said. */
    referralSourceCategory: z.enum(REFERRAL_CATEGORIES).nullable().default(null),
    /** Snapshot round 2: the places the person would relocate to or work hybrid from ("Boulder, CO"), at most ten. */
    relocationPlaces: z.array(textOf(100).min(1, 'Required')).max(10).default([]),
    /**
     * 2026-12-11 (the owner: "Are you referred by employee -> Auto-No/leave for you"): how "Were you referred by an
     * employee?" is answered: `no`, No; `leave`, left for the person; null, as before by the usual referral source (No
     * when it is a job board, a site or the like; left when it could name someone at the company).
     */
    referredByEmployee: z.enum(EMPLOYEE_REFERRAL_ANSWERS).nullable().default(null),
    /**
     * 2026-12-15 (the owner: "Have you previously applied for employment by COCC?" was left unanswered; "If needed, you
     * can add some field to profile info"): how "Have you previously applied to us?" is answered: `no`, No; `leave`,
     * left for the person; null, not said (left for the person too: no AI answers it, since none can know).
     */
    previouslyApplied: z.enum(PREVIOUS_APPLICATION_ANSWERS).nullable().default(null),
    // 2026-12-13 (the owner: "Profile should include all possible choice"): how the person wants to be contacted about
    // their applications, and what work, days, shifts and hours they want. Null or [] is not said: such a question is
    // then answered as before (an opt-in by the extension's Consents setting).
    /** Text messages (SMS) about the person's applications ("I would like to receive text messages to this number
     *  about my job application"): yes or no; null when not said. */
    textMessages: z.enum(YES_NO).nullable().default(null),
    /** WhatsApp messages about the person's applications, a choice apart from text messages; null when not said. */
    whatsappMessages: z.enum(YES_NO).nullable().default(null),
    /** "Preferred method of contact" (CONTACT_METHODS); null when not said. */
    contactMethod: z.enum(CONTACT_METHODS).nullable().default(null),
    /** Being contacted about, or considered for, other or future jobs ("Please consider me for other positions");
     *  null when not said. */
    otherJobs: z.enum(YES_NO).nullable().default(null),
    /** The kinds of work the person wants (EMPLOYMENT_TYPES); [] when not said. */
    employmentTypes: z.array(z.enum(EMPLOYMENT_TYPES)).max(EMPLOYMENT_TYPES.length).default([]),
    /** The days the person can work (WEEKDAYS); [] when not said. */
    availableDays: z.array(z.enum(WEEKDAYS)).max(WEEKDAYS.length).default([]),
    /** The shifts the person can work (WORK_SHIFTS); [] when not said. */
    shifts: z.array(z.enum(WORK_SHIFTS)).max(WORK_SHIFTS.length).default([]),
    /** The most hours a week the person can work, 1 to 80; null when not said. */
    hoursPerWeek: z.number().int().min(1).max(80).nullable().default(null),
    /** Can be on call; null when not said. */
    onCall: z.enum(YES_NO).nullable().default(null),
    /** Can work overtime; null when not said. */
    overtime: z.enum(YES_NO).nullable().default(null),
    /** The most days a week the person can work on site, 0 (remote only) to 5; null when not said. */
    officeDays: z.number().int().min(0).max(5).nullable().default(null),
    /** Holds a valid driver's license; null when not said. */
    driversLicense: z.enum(YES_NO).nullable().default(null),
    /** Has reliable transportation to work; null when not said. */
    transportation: z.enum(YES_NO).nullable().default(null),
    /** 2026-12-16: the checks and agreements (AGREEMENT_KINDS); each null when not said. */
    agreements: AutofillAgreementsSchema.default(() => ({ ...EMPTY_AUTOFILL_AGREEMENTS })),
  }),
  /** Snapshot round 2: the person's certifications, at most twenty. */
  certifications: z.array(AutofillCertificationSchema).max(20).default([]),
  /** 2026-12-11: the person's professional references, in the order they would give them; at most ten. */
  references: z.array(AutofillReferenceSchema).max(AUTOFILL_REFERENCES_MAX).default([]),
  /**
   * The resume to attach unless the application tracked for the job names its own; null = TailorIT's best match for
   * each job. The extension attaches the lookup's suggestedResume. 2026-12-15: the resume chosen for each application,
   * attached or not, is the one its skills and role summaries come from (AutofillResumeFactsSchema); `resumeId` is also
   * the one whose facts an AI request that names none is answered from (AutofillAnswerRequestSchema's `resumeId`).
   */
  documents: z.object({
    resumeId: z.string().max(64).nullable(),
    // v1.4 D (decision 18): the templates a tailored resume and its cover letter are written on (GET
    // /api/autofill/templates lists them). null: the source resume's own template; a letter in TailorIT's own layout.
    // Optional in what is sent: a save without them (an older page or extension) keeps the stored ones.
    resumeTemplateId: z.string().max(64).nullable().default(null),
    coverLetterTemplateId: z.string().max(64).nullable().default(null),
    // end v1.4 D
    /**
     * 2026-12-15 (the owner: "Tailor Origin Resume: this will be used for tailoring resume (this will be sent to AI and
     * will make the resume)"): the resume tailoring starts from, apart from the one forms get. null: as before it
     * existed, `resumeId` while it names one, else the account's default resume (features/tailor/source.ts). Optional
     * in what is sent: a save without it (an older page or extension) keeps the stored one.
     */
    tailorResumeId: z.string().max(64).nullable().default(null),
    // Version 8 (v2.0, replacing v1.5's boolean `prebuildCoverLetters`): when TailorIT's Prepare & Queue writes a
    // cover letter beside a saved job's tailored resume: `required`, only when the application requires one (the
    // default), or `always`. Optional in what is sent: a save without it (an older page or extension) keeps the stored
    // choice.
    coverLetters: z.enum(AUTOFILL_COVER_LETTER_MODES).default('required'),
    // end version 8
  }),
  /**
   * "Anything else we should know?" (version 3): the person's standing note to TailorIT's AI, which reads it beside
   * the profile's facts when it drafts or answers a question as the applicant; '' for none. Not a place for the
   * sensitive answers: a line of it that states one (a visa, a salary, an age...) is left out of what the AI reads, and
   * it never reaches the AI with a sensitive or attention-check question. Optional in what is sent: a save without it
   * (a page or a copy older than version 3) keeps the note already stored.
   */
  anythingElse: textOf(AUTOFILL_ANYTHING_ELSE_MAX).default(''),
});
export type AutofillProfile = z.infer<typeof AutofillProfileSchema>;

export const RACE_CATEGORIES = [
  'american-indian-alaska-native',
  'asian',
  'black-african-american',
  'middle-eastern-north-african',
  'native-hawaiian-pacific-islander',
  'white',
] as const;
export type RaceCategory = (typeof RACE_CATEGORIES)[number];

/** `self-describe` carries the person's own words (`selfDescribed`). */
export const GENDER_IDENTITIES = ['female', 'male', 'non-binary', 'self-describe'] as const;
export type GenderIdentity = (typeof GENDER_IDENTITIES)[number];

export const WORK_STATUSES = ['citizen', 'permanent-resident', 'work-visa', 'student-visa', 'other'] as const;
export type WorkStatus = (typeof WORK_STATUSES)[number];

export const EXPECTED_SALARY_PERIODS = ['year', 'month', 'hour'] as const;
export type ExpectedSalaryPeriod = (typeof EXPECTED_SALARY_PERIODS)[number];

/** Snapshot round 2: the Asian subgroups a form's race list may offer instead of "Asian" (Greenhouse's U.S. Standard
 *  Demographic Questions: East Asian, South Asian, Southeast Asian). Each one implies `asian` among the races. */
export const ASIAN_SUBGROUPS = ['east-asian', 'south-asian', 'southeast-asian'] as const;
export type AsianSubgroup = (typeof ASIAN_SUBGROUPS)[number];

/** Snapshot round 2: "How would you describe your sexual orientation? (mark all that apply)". `self-describe` carries
 *  the person's own words. */
export const SEXUAL_ORIENTATIONS = [
  'asexual',
  'bisexual-pansexual',
  'gay',
  'heterosexual',
  'lesbian',
  'queer',
  'self-describe',
] as const;
export type SexualOrientation = (typeof SEXUAL_ORIENTATIONS)[number];

/** Snapshot round 2: a security clearance, from none up ("Do you hold an Active TS/SCI?"). */
export const CLEARANCE_LEVELS = ['none', 'public-trust', 'confidential', 'secret', 'top-secret', 'ts-sci'] as const;
export type ClearanceLevel = (typeof CLEARANCE_LEVELS)[number];

/** The polygraph a clearance came with: none, counterintelligence, full scope. */
export const POLYGRAPH_KINDS = ['none', 'ci', 'full-scope'] as const;
export type PolygraphKind = (typeof POLYGRAPH_KINDS)[number];

/** An answer the sensitive part gained after its first version: absent in what is sent reads as not provided. */
const notProvided = () => ({ state: 'not_provided' as const });

/** 2026-12-16: whether "YYYY-MM-DD" names a day the calendar has (no 31 April, no 29 February in 2025). */
function isCalendarDay(date: string): boolean {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const day = new Date(Date.UTC(y, m - 1, d));
  return day.getUTCFullYear() === y && day.getUTCMonth() === m - 1 && day.getUTCDate() === d;
}

/** Today as "YYYY-MM-DD", in UTC. */
function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

/** 2026-12-16: a date of birth: a real calendar day from 1900 on, not after today. */
const BirthDateSchema = CalendarDateSchema.refine(isCalendarDay, 'Enter a real date')
  .refine((date) => date >= '1900-01-01', 'Enter a year from 1900 on')
  .refine((date) => date <= todayUtc(), 'A date of birth cannot be in the future');

/** 2026-12-16: a person's age in whole years on `on` ("YYYY-MM-DD"), born on `birthDate`: a birthday on 29 February
 *  counts from 1 March in a year without one. */
export function ageOn(birthDate: string, on: string): number {
  const [by, bm, bd] = birthDate.split('-').map(Number) as [number, number, number];
  const [y, m, d] = on.split('-').map(Number) as [number, number, number];
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

/** 2026-12-16: the 18-or-older answer the date of birth gives on `on` (today by default), or the saved answer where
 *  there is no date: GET /profile/sensitive serves it so (the field's own note). */
export function atLeast18Of(
  legal: Pick<AutofillSensitive['legal'], 'atLeast18' | 'birthDate'>,
  on: string = todayUtc(),
): AutofillSensitive['legal']['atLeast18'] {
  return legal.birthDate.state === 'value' ? { state: 'value', value: ageOn(legal.birthDate.value, on) >= 18 } : legal.atLeast18;
}

/** A year a service ended, or null while it goes on. */
const ServiceEndSchema = z.number().int().min(1940).max(2100).nullable();

export const AutofillSensitiveSchema = z.object({
  /** One row per country answered for; a question about another country is left blank and flagged. */
  workAuthorization: z
    .array(
      z.object({
        country: CountryCodeSchema,
        /**
         * 2026-12-17 (the owner's screenshots: "Are you a citizen of the United States?", asked for each country
         * chosen): the person's own answer to it. A Yes is a citizen's: the page also writes the citizen status, the
         * three answers below as a citizen gives them, and the country among the citizenships; a No says only that
         * (the status stays the person's own answer). Optional in what is sent: a copy older than it leaves it out,
         * and the server keeps the stored row's.
         */
        citizen: sensitive(z.boolean()).default(notProvided),
        /** "Are you legally authorized to work in <country>?" */
        authorized: sensitive(z.boolean()),
        /** "Will you now require sponsorship…?" */
        sponsorshipNow: sensitive(z.boolean()),
        /** "Will you in the future require sponsorship…?" A combined "now or in the future" question uses both. */
        sponsorshipFuture: sensitive(z.boolean()),
        /** Only where a form asks for the status itself; never derived from the answers above. */
        status: sensitive(z.enum(WORK_STATUSES)),
      }),
    )
    .max(20),
  eeo: z.object({
    gender: sensitive(z.object({ identity: z.enum(GENDER_IDENTITIES), selfDescribed: textOf(100) })),
    hispanicOrLatino: sensitive(z.boolean()),
    /** Every race that applies; "Two or more races" is derived from two or more. */
    races: sensitive(z.array(z.enum(RACE_CATEGORIES)).min(1, 'Choose at least one').max(6)),
    /**
     * Snapshot round 2: the Asian subgroups that apply, for a list that splits "Asian"; only beside `asian` among the
     * races. [] for none. Optional in what is sent, as are the answers below marked so.
     */
    raceSubgroups: z.array(z.enum(ASIAN_SUBGROUPS)).max(3).default([]),
    /** Snapshot round 2: the person's own words for a race list's "I prefer to self-describe"; '' for none. */
    raceSelfDescribed: textOf(100).default(''),
    /** `isActiveDuty` (snapshot round 2): serving now ("a veteran or active member of the United States Armed
     *  Forces"); absent reads as false. */
    veteran: sensitive(
      z.object({ isVeteran: z.boolean(), isProtectedVeteran: z.boolean(), isActiveDuty: z.boolean().default(false) }),
    ),
    disability: sensitive(z.boolean()),
    pronouns: sensitive(textOf(40).min(1, 'Required')),
    /** Snapshot round 2: every sexual orientation that applies; `selfDescribed` the words for `self-describe`. */
    sexualOrientation: sensitive(
      z.object({
        values: z.array(z.enum(SEXUAL_ORIENTATIONS)).min(1, 'Choose at least one').max(SEXUAL_ORIENTATIONS.length),
        selfDescribed: textOf(100),
      }),
    ).default(notProvided),
    /** Snapshot round 2: "Do you identify as transgender?" */
    transgender: sensitive(z.boolean()).default(notProvided),
  }),
  legal: z.object({
    /**
     * "Are you 18 or older?" 2026-12-16: no longer asked on the Profile, which asks the date of birth instead
     * (`birthDate`); GET /profile/sensitive answers it from that date where the person gave one (atLeast18Of), so an
     * extension that reads only this answer still has it. An answer saved before stays for one without a date.
     */
    atLeast18: sensitive(z.boolean()),
    /**
     * 2026-12-16 (the owner: "Profile will include birthday (this is used for age-relevant question like `Are you 18 or
     * older?`? or age range in EEO, ...) So `Are you 18 or older?` question will be useless anymore"): the date of
     * birth, a real calendar date from 1900 on and not in the future. Never sent to an AI; optional in what is sent like
     * `criminalRecord`.
     */
    birthDate: sensitive(BirthDateSchema).default(notProvided),
    /**
     * "Have you ever been convicted of a crime?" (version 2): true, yes; false, no. Matched to a form's question by
     * its polarity alone, never guessed and never sent to Claude. Optional in what is sent (an older extension's
     * copy, a row saved before it): absent reads as not provided, so every answer carries it, and a save that leaves
     * it out keeps the answer already stored.
     */
    criminalRecord: sensitive(z.boolean()).default(() => ({ state: 'not_provided' as const })),
    /**
     * Snapshot round 2, each answered once, matched to a question by its polarity alone, never guessed and never sent
     * to Claude, optional in what is sent like `criminalRecord`. "Are you subject to a non-compete, non-solicitation or
     * other agreement that may restrict your employment?"
     */
    restrictiveAgreement: sensitive(z.boolean()).default(notProvided),
    /**
     * 2026-12-16 (the owner: "Profile should include following so that can answer for this kind of questions: Have you
     * ever been terminated from or asked to leave any previous position? (or Have you ever been fired or asked to
     * resign to avoid being fired from a job?)"): true, yes; false, no. Matched to a question by its polarity alone,
     * never guessed and never sent to Claude, optional in what is sent like `criminalRecord`.
     */
    terminated: sensitive(z.boolean()).default(notProvided),
    /**
     * 2026-12-16 (the owner: "Do you have any potential conflicts of interest or outside activities that could affect—
     * or appear to affect— your work at (company)?"): true, yes; false, no; the same way.
     */
    conflictOfInterest: sensitive(z.boolean()).default(notProvided),
    /**
     * 2026-12-16 (the owner, of "Is there anything in your background that you believe may affect your ability to
     * successfully obtain and maintain a U.S. Government Public Trust determination?": "you should answer them without
     * AI. If new sample question is needed on profile info, add"): true, something in the person's background may affect
     * a security clearance or a Public Trust determination; false, nothing; the same way.
     */
    clearanceConcern: sensitive(z.boolean()).default(notProvided),
    /**
     * 2026-12-16 (the owner, of "Are you excluded, debarred or suspended from, or otherwise ineligible to participate in
     * any Federal health care program?" and "Have you been reinstated after any period of exclusion, ...?"): true, the
     * person is excluded, debarred or suspended from, or ineligible for, a federal health care program (Medicare,
     * Medicaid); false, not; the same way.
     */
    healthcareExclusion: sensitive(z.boolean()).default(notProvided),
    /** U.S. armed forces and U.S. federal, state or local government service: whether the person served, and the
     *  year it ended (null while it goes on), for "within the last five years". */
    governmentService: sensitive(
      z.object({
        military: z.boolean(),
        militaryEndYear: ServiceEndSchema,
        government: z.boolean(),
        governmentEndYear: ServiceEndSchema,
      }),
    ).default(notProvided),
    /** The companies where a relative of the person works ("Are you related to anyone employed at <company>?");
     *  [] for none anywhere. No relative's name is kept. */
    relativesAt: sensitive(z.array(textOf(100).min(1, 'Required')).max(20)).default(notProvided),
    /** "Can you perform the essential functions of the role, with or without reasonable accommodation?" */
    essentialFunctions: sensitive(z.boolean()).default(notProvided),
    /** A security clearance: its level, whether it is active now (null: not said), and its polygraph (null: not
     *  said). */
    clearance: sensitive(
      z.object({
        level: z.enum(CLEARANCE_LEVELS),
        active: z.boolean().nullable(),
        polygraph: z.enum(POLYGRAPH_KINDS).nullable(),
      }),
    ).default(notProvided),
    /** The person's citizenships, the first the one a "Country of Origin" question takes; at most three. */
    citizenships: sensitive(z.array(CountryCodeSchema).min(1, 'Choose at least one').max(3)).default(notProvided),
  }),
  compensation: z.object({
    expectedSalary: sensitive(
      z.object({
        min: z.number().int().positive(),
        max: z.number().int().positive().nullable(),
        currency: z.string().regex(/^[A-Z]{3}$/, 'Use a three-letter currency code, like USD'),
        period: z.enum(EXPECTED_SALARY_PERIODS),
      }),
    ),
  }),
});
export type AutofillSensitive = z.infer<typeof AutofillSensitiveSchema>;

/** "2021" or "2021-09" as a year and maybe a month; null when malformed (that is reported on its own). */
function yearMonthOf(text: string | null): { year: number; month: number | null } | null {
  const match = text === null ? null : /^(\d{4})(?:-(\d{2}))?$/.exec(text);
  if (!match) return null;
  return { year: Number(match[1]), month: match[2] === undefined ? null : Number(match[2]) };
}

/** An end before its start. Months count only when both dates have one: "2021" ends "2021-09" fine. */
function endsBeforeStart(start: string | null, end: string | null): boolean {
  const from = yearMonthOf(start);
  const to = yearMonthOf(end);
  if (!from || !to) return false;
  if (to.year !== from.year) return to.year < from.year;
  return from.month !== null && to.month !== null && to.month < from.month;
}

const END_BEFORE_START = 'The end date is before the start date';

interface DatedEntry {
  id: string;
  startDate: string | null;
  endDate: string | null;
  current: boolean;
}

function checkEntries(list: 'education' | 'experience', entries: readonly DatedEntry[], ctx: z.RefinementCtx): void {
  const ids = new Set<string>();
  entries.forEach((entry, index) => {
    if (ids.has(entry.id)) {
      ctx.addIssue({ code: 'custom', path: [list, index, 'id'], message: 'Each entry needs its own id' });
    }
    ids.add(entry.id);
    if (!entry.current && endsBeforeStart(entry.startDate, entry.endDate)) {
      ctx.addIssue({ code: 'custom', path: [list, index, 'endDate'], message: END_BEFORE_START });
    }
  });
}

/** First and last name required; an end never before its start (unless current); a GPA within its scale; unique ids
 *  (2026-12-11: a reference's too). */
function checkProfile(profile: AutofillProfile, ctx: z.RefinementCtx): void {
  if (!profile.name.first.trim()) ctx.addIssue({ code: 'custom', path: ['name', 'first'], message: 'Required' });
  if (!profile.name.last.trim()) ctx.addIssue({ code: 'custom', path: ['name', 'last'], message: 'Required' });
  checkEntries('education', profile.education, ctx);
  checkEntries('experience', profile.experience, ctx);
  // 2026-12-11: each reference its own id too.
  const referenceIds = new Set<string>();
  profile.references.forEach((reference, index) => {
    if (referenceIds.has(reference.id)) {
      ctx.addIssue({ code: 'custom', path: ['references', index, 'id'], message: 'Each entry needs its own id' });
    }
    referenceIds.add(reference.id);
  });
  profile.education.forEach((entry, index) => {
    if (entry.gpa && entry.gpa.value > entry.gpa.scale) {
      ctx.addIssue({
        code: 'custom',
        path: ['education', index, 'gpa', 'value'],
        message: 'The GPA is above its scale',
      });
    }
  });
}

/** One row per country; a self-described gender has its words; a protected veteran is a veteran; max >= min. */
function checkSensitive(answers: AutofillSensitive, ctx: z.RefinementCtx): void {
  const countries = new Set<string>();
  answers.workAuthorization.forEach((row, index) => {
    if (countries.has(row.country)) {
      ctx.addIssue({
        code: 'custom',
        path: ['workAuthorization', index, 'country'],
        message: 'That country is already listed',
      });
    }
    countries.add(row.country);
    // 2026-12-17: the citizen answer and the status agree (the page writes them together): a No never holds the
    // citizen status, a Yes no other.
    const { citizen, status } = row;
    if (citizen.state === 'value' && status.state === 'value' && (status.value === 'citizen') !== citizen.value) {
      ctx.addIssue({
        code: 'custom',
        path: ['workAuthorization', index, 'status'],
        message: citizen.value ? "A citizen's status is Citizen" : 'Choose a status other than Citizen',
      });
    }
  });
  const { gender, veteran } = answers.eeo;
  if (gender.state === 'value' && gender.value.identity === 'self-describe' && !gender.value.selfDescribed.trim()) {
    ctx.addIssue({
      code: 'custom',
      path: ['eeo', 'gender', 'value', 'selfDescribed'],
      message: 'Describe your gender, or choose another answer',
    });
  }
  if (veteran.state === 'value' && veteran.value.isProtectedVeteran && !veteran.value.isVeteran) {
    ctx.addIssue({ code: 'custom', path: ['eeo', 'veteran'], message: 'A protected veteran is a veteran' });
  }
  // Snapshot round 2.
  const { races, raceSubgroups, sexualOrientation } = answers.eeo;
  if (raceSubgroups.length > 0 && !(races.state === 'value' && races.value.includes('asian'))) {
    ctx.addIssue({ code: 'custom', path: ['eeo', 'raceSubgroups'], message: 'Choose Asian among your races first' });
  }
  if (
    sexualOrientation.state === 'value' &&
    sexualOrientation.value.values.includes('self-describe') &&
    !sexualOrientation.value.selfDescribed.trim()
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['eeo', 'sexualOrientation', 'value', 'selfDescribed'],
      message: 'Describe it in your words, or untick that answer',
    });
  }
  const citizenships = answers.legal.citizenships;
  if (citizenships.state === 'value' && new Set(citizenships.value).size !== citizenships.value.length) {
    ctx.addIssue({ code: 'custom', path: ['legal', 'citizenships', 'value'], message: 'That country is already listed' });
  }
  const salary = answers.compensation.expectedSalary;
  if (salary.state === 'value' && salary.value.max !== null && salary.value.max < salary.value.min) {
    ctx.addIssue({
      code: 'custom',
      path: ['compensation', 'expectedSalary', 'value', 'max'],
      message: 'The maximum is below the minimum',
    });
  }
}

/** What a save must pass: the shapes above and the cross-field rules. Answers stay lenient (the empty one parses). */
export const AutofillProfileSaveSchema = AutofillProfileSchema.superRefine(checkProfile);
export const AutofillSensitiveSaveSchema = AutofillSensitiveSchema.superRefine(checkSensitive);

/**
 * GET /api/autofill/profile. With no row yet: the empty profile, revision 0 and updatedAt null. An empty
 * `contact.email` is answered as the account's sign-in address when the email rule above takes it, else it stays ''.
 * It never carries the sensitive part. `anythingElseFlaggedLines` (version 3): as PUT's answer has it, the note's lines
 * that state a sensitive answer, so a page loaded later can say so too.
 */
export const AutofillProfileEnvelopeSchema = z.object({
  apiVersion: z.number().int(),
  /** Bumped by every save; a save names the revision it was made from. */
  revision: z.number().int().nonnegative(),
  updatedAt: InstantSchema.nullable(),
  profile: AutofillProfileSchema,
  anythingElseFlaggedLines: z.array(z.number().int().nonnegative()),
});
export type AutofillProfileEnvelope = z.infer<typeof AutofillProfileEnvelopeSchema>;

/** GET /api/autofill/profile/sensitive (scope profile:sensitive): the same row, its sensitive part only. */
export const AutofillSensitiveEnvelopeSchema = z.object({
  apiVersion: z.number().int(),
  revision: z.number().int().nonnegative(),
  updatedAt: InstantSchema.nullable(),
  sensitive: AutofillSensitiveSchema,
});
export type AutofillSensitiveEnvelope = z.infer<typeof AutofillSensitiveEnvelopeSchema>;

/**
 * PUT /api/autofill/profile (the Settings page, and since version 3 a token with profile:write: the side panel's
 * "Autofill information"): both parts in one save, from the revision the page or the panel loaded (0 before the first
 * save; GET /profile's `revision`). A stale revision is refused (409 `revision_conflict`). `sensitive` absent keeps
 * the stored sensitive part as it is; only the Settings session and a token that also holds profile:sensitive may send
 * it (403 otherwise).
 */
export const PutAutofillProfileBodySchema = z.object({
  revision: z.number().int().nonnegative(),
  profile: AutofillProfileSaveSchema,
  sensitive: AutofillSensitiveSaveSchema.optional(),
});
export type PutAutofillProfileBody = z.infer<typeof PutAutofillProfileBodySchema>;

/**
 * PUT's answer: the row as saved. `sensitive` is absent for a token without profile:sensitive (version 3), which never
 * reads the sensitive part. `anythingElseFlaggedLines` (version 3): the 0-based indexes, in `profile.anythingElse`
 * split at its line breaks, of the lines that state a sensitive answer (a visa, a salary, an age...); they are saved,
 * but never reach the AI, so the page can say so. [] when none.
 */
export const PutAutofillProfileResponseSchema = z.object({
  revision: z.number().int().nonnegative(),
  updatedAt: InstantSchema,
  profile: AutofillProfileSchema,
  sensitive: AutofillSensitiveSchema.optional(),
  anythingElseFlaggedLines: z.array(z.number().int().nonnegative()),
});
export type PutAutofillProfileResponse = z.infer<typeof PutAutofillProfileResponseSchema>;

/** GET /api/autofill/profile/seed?resumeId= (the Settings page only): that resume, else the default, else the last. */
export const AutofillSeedQuerySchema = z.object({ resumeId: z.string().min(1).max(64).optional() });
export type AutofillSeedQuery = z.infer<typeof AutofillSeedQuerySchema>;

/** "Fill from my resume": the page merges it into empty fields only. Nothing sensitive is ever seeded. */
export const AutofillSeedSchema = z.object({
  /** The resume read; null when there is none to read. */
  source: z.object({ resumeId: z.string(), label: z.string(), kind: z.enum(AUTOFILL_RESUME_KINDS) }).nullable(),
  /** A whole profile: what the resume, the account and the preferences say; everything else empty. 2026-12-15: its
   *  skills and each role's description always empty (a form's are the resume's facts: AutofillResumeFactsSchema). */
  profile: AutofillProfileSchema,
  /** Paths the seed filled ("name.first", "education.0.degree.level"), so the page can mark them "From your resume". */
  filled: z.array(z.string()),
  /** Sentences to check ("Check how your name was split."). */
  notes: z.array(z.string()),
});
export type AutofillSeed = z.infer<typeof AutofillSeedSchema>;

/**
 * GET /api/autofill/resumes/:id/facts (Settings or a token, resumes:read): what one of the account's resumes says of the
 * person's roles and skills, read as "Fill from my resume" reads them (a built resume as it prints; an upload's roles
 * from the AI's reading TailorIT already keeps, else none, and its skills from its text, 2026-12-16), never the
 * account's or the preferences'. The extension fills a
 * form's role summaries from the resume it attaches for that job.
 * 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
 * profiles. They will be fetched from resume."): the only source of a form's skills and role summaries (the profile's
 * skills and descriptions are unused). Each role is named as the resume stores it (a company, title or period it hides
 * is still named, so a form's role is matched to it), its place and description as it prints. An upload TailorIT keeps
 * no reading of (none made, or one gone since) is read from its newest editable copy the person never edited, which
 * is that reading (`fromAi`).
 */
export const AutofillResumeFactsSchema = z.object({
  resumeId: z.string(),
  /** Each role's `description` is its summary (its description, then its bullets one per line); no employer details. */
  experience: z.array(AutofillExperienceSchema).max(30),
  /** 2026-12-15: the skills the resume names; 2026-12-16 (the owner: "you should use only skills in resume", "so you
   *  don't need to use AI to extract skills"), its Skills and Soft Skills sections' alone, never a role's own: the
   *  technical ones (grouped ones among them), then the soft ones; an uploaded file's read from its text, never by the
   *  AI. Each once (case aside), a longer one cut at a word's end within 80 characters. */
  skills: z.array(textOf(80)).max(200),
  /** The roles are the AI's reading of an uploaded file: worth checking (never its skills, since 2026-12-16). */
  fromAi: z.boolean(),
});
export type AutofillResumeFacts = z.infer<typeof AutofillResumeFactsSchema>;

/** Empty strings and lists, and null for what may be null: what GET answers before the first save. */
export const EMPTY_AUTOFILL_PROFILE: AutofillProfile = {
  name: {
    first: '',
    middle: '',
    last: '',
    suffix: '',
    preferred: '',
    prefix: null,
    preferredLast: '',
    otherNames: [],
    pronunciation: '',
  },
  contact: {
    email: '',
    phone: { number: '', country: null, extension: '', type: null },
    address: { line1: '', line2: '', line3: '', city: '', county: '', region: '', postalCode: '', country: null },
    altPhone: '',
    altEmail: '',
  },
  links: { linkedin: '', github: '', portfolio: '', website: '', x: '', telegram: '', other: [] },
  education: [],
  experience: [],
  languages: [],
  skills: [],
  preferences: {
    earliestStartDate: null,
    noticePeriodWeeks: null,
    willingToRelocate: null,
    workArrangements: [],
    travelPercent: null,
    referralSource: '',
    referralSourceCategory: null,
    relocationPlaces: [],
    referredByEmployee: null,
    previouslyApplied: null,
    textMessages: null,
    whatsappMessages: null,
    contactMethod: null,
    otherJobs: null,
    employmentTypes: [],
    availableDays: [],
    shifts: [],
    hoursPerWeek: null,
    onCall: null,
    overtime: null,
    officeDays: null,
    driversLicense: null,
    transportation: null,
    agreements: { ...EMPTY_AUTOFILL_AGREEMENTS },
  },
  certifications: [],
  references: [],
  documents: { resumeId: null, resumeTemplateId: null, coverLetterTemplateId: null, coverLetters: 'required', tailorResumeId: null },
  anythingElse: '',
};

/** Every answer not provided, and no country. */
export const EMPTY_AUTOFILL_SENSITIVE: AutofillSensitive = {
  workAuthorization: [],
  eeo: {
    gender: { state: 'not_provided' },
    hispanicOrLatino: { state: 'not_provided' },
    races: { state: 'not_provided' },
    raceSubgroups: [],
    raceSelfDescribed: '',
    veteran: { state: 'not_provided' },
    disability: { state: 'not_provided' },
    pronouns: { state: 'not_provided' },
    sexualOrientation: { state: 'not_provided' },
    transgender: { state: 'not_provided' },
  },
  legal: {
    atLeast18: { state: 'not_provided' },
    birthDate: { state: 'not_provided' },
    criminalRecord: { state: 'not_provided' },
    restrictiveAgreement: { state: 'not_provided' },
    terminated: { state: 'not_provided' },
    conflictOfInterest: { state: 'not_provided' },
    clearanceConcern: { state: 'not_provided' },
    healthcareExclusion: { state: 'not_provided' },
    governmentService: { state: 'not_provided' },
    relativesAt: { state: 'not_provided' },
    essentialFunctions: { state: 'not_provided' },
    clearance: { state: 'not_provided' },
    citizenships: { state: 'not_provided' },
  },
  compensation: { expectedSalary: { state: 'not_provided' } },
};
