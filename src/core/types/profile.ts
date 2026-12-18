/*
 * The canonical profile: entities, not strings (Requirement A). canonicalizeProfile (Phase 2) builds it in the worker
 * from TailorIT's two wire parts, AutofillProfile and, when fetched, AutofillSensitive. It never leaves the worker; a
 * frame receives only the values planned for its own fields.
 */
import type { DegreeLevel, DegreeType, Gender, Proficiency, Race, WorkStatus } from '../enums';

/** An explicit answer or an explicit decline. Absent means never answered: the field is left blank and flagged.
 *  TailorIT's "not provided" maps to absent, its "declined" to `{kind: 'decline'}`. */
export type Explicit<T> = { kind: 'value'; value: T } | { kind: 'decline' };

export interface YearMonth {
  y: number;
  m?: number;
}
export interface Ymd {
  y: number;
  m: number;
  d: number;
}

export interface Institution {
  canonicalName: string;
  aliases: string[];
  ids: { ipeds?: string; ror?: string };
  city?: string;
  /** The USPS code in the US, else the subdivision's name. */
  region?: string;
  /** ISO 3166-1 alpha-2. */
  country?: string;
  campus?: string;
  /** 'user' when the vocabulary did not resolve it: the person's own spelling is used. */
  source: 'vocab' | 'user';
  /** Exactly what the person typed: the first spelling the matcher tries. */
  userText: string;
}

export interface FieldOfStudy {
  name: string;
  /** CIP 2020 code ("11.0701"), when known. */
  cip?: string;
  aliases: string[];
  userText: string;
}

export interface Degree {
  level: DegreeLevel;
  type?: DegreeType;
  field?: FieldOfStudy;
  userText: string;
}

export interface EducationEntry {
  institution: Institution;
  degree: Degree;
  minor?: FieldOfStudy;
  startDate?: YearMonth;
  endDate?: YearMonth;
  /** Still studying there, or the end date is after `now`. */
  inProgress: boolean;
  gpa?: { value: number; scale?: number };
}

export interface PlaceRef {
  text: string;
  city?: string;
  region?: { code?: string; name: string };
  country?: string;
}

export interface ExperienceEntry {
  /** 2026-12-15: the role's random editor id ("e-1a2b3c4d": a profile seeded from a resume keeps that resume's), by
   *  which a resume made from the same one matches it (core/profile/resume-summaries.ts); absent for any other id. */
  id?: string;
  company: string;
  title: string;
  location?: PlaceRef;
  startDate?: YearMonth;
  endDate?: YearMonth;
  /** "I currently work here": the box is ticked and the end date left alone. */
  current: boolean;
  description?: string;
  /** 2026-12-11 (the owner: "Company website on every role"): the employer's website and phone, as the person wrote
   *  them; absent when not known. */
  website?: string;
  phone?: string;
  /** 2026-12-11: the person's supervisor in this role, each part absent when not known (absent as a whole when none). */
  supervisor?: Supervisor;
  /** 2026-12-11: "May we contact this employer?", as the person answered it; absent when not answered. */
  mayContact?: boolean;
  /** 2026-12-11: why the person left the role, in their words; absent when not given. */
  reasonForLeaving?: string;
  /** 2026-12-15 (the owner: "When each roles on work experience ask for address, city, state, They should be fetched
   *  from profile info"): the employer's street address for this role ("6830 Coal Creek Pkwy SE"), its city, region and
   *  country in `location`; absent when not given. */
  address?: string;
  /** 2026-12-16 (the owner, of "Are you currently or have you ever been an employee, temporary worker, or contingent
   *  worker at Akamai Technologies?"): the kind of work the role was (EMPLOYMENT_TYPES); absent when not said. */
  employmentType?: AutofillEmploymentType;
}

/** 2026-12-11: a role's supervisor ("Supervisor's Name", "Supervisor Phone"). */
export interface Supervisor {
  name?: string;
  title?: string;
  phone?: string;
  email?: string;
}

/** 2026-12-11: one of the person's professional references, as they wrote it: a name, and what else they gave. */
export interface Reference {
  name: string;
  relationship?: string;
  company?: string;
  title?: string;
  phone?: string;
  email?: string;
  /** Whole years the reference has known the person. */
  yearsKnown?: number;
}

/** One country's work authorization. Explicit only: authorization is never inferred from citizenship. A combined
 *  "now or in the future" question is derived from the two sponsorship answers (rule legal.sponsorship-combined). */
export interface WorkAuthorization {
  country: string;
  /** 2026-12-17 (§75; the owner's screenshots: "Are you a citizen of the United States?", asked for each country
   *  chosen): the person's own answer to whether they are a citizen of `country`, TailorIT's row `citizen`; absent when
   *  not said, and in a copy older than it. Read before the status and the citizenships (policy.ts personStatus). */
  citizen?: Explicit<boolean>;
  authorized?: Explicit<boolean>;
  sponsorshipNow?: Explicit<boolean>;
  sponsorshipFuture?: Explicit<boolean>;
  status?: Explicit<WorkStatus>;
}

export interface Salary {
  min: number;
  max?: number;
  currency: string;
  period: 'year' | 'month' | 'hour';
}

export type StartDate = { kind: 'immediately' } | { kind: 'date'; date: Ymd } | { kind: 'notice'; weeks: number };

/** Whether the sensitive part (authorization, EEO, age, pronouns, pay) is in hand. 'not-shared': this browser's token
 *  lacks the scope, so those questions are left blank with sensitive-not-shared. */
export type SensitiveState = 'loaded' | 'not-loaded' | 'not-shared';

/** Snapshot round 2 (2026-11-07): the new profile values' choices. */
export const PHONE_DEVICE_TYPES = ['mobile', 'home', 'work'] as const;
export type PhoneDeviceType = (typeof PHONE_DEVICE_TYPES)[number];
export const ASIAN_SUBGROUPS = ['east-asian', 'south-asian', 'southeast-asian'] as const;
export type AsianSubgroup = (typeof ASIAN_SUBGROUPS)[number];
export const SEXUAL_ORIENTATIONS = ['asexual', 'bisexual-pansexual', 'gay', 'heterosexual', 'lesbian', 'queer',
  'self-describe'] as const;
export type SexualOrientation = (typeof SEXUAL_ORIENTATIONS)[number];
export const CLEARANCE_LEVELS = ['none', 'public-trust', 'confidential', 'secret', 'top-secret', 'ts-sci'] as const;
export type ClearanceLevel = (typeof CLEARANCE_LEVELS)[number];
export const REFERRAL_CATEGORIES = ['job-board', 'company-website', 'employee-referral', 'recruiter', 'social-media',
  'event', 'other'] as const;
export type ReferralCategory = (typeof REFERRAL_CATEGORIES)[number];

/** 2026-12-13 (the owner: "Profile should include all possible choice"): the basic information's choices, as TailorIT's
 *  contract lists them (src/contract/tailorit/profile.ts, which the core may import only for its types; a test checks
 *  they stay equal). A name's prefix; how the person wants to be contacted; the kinds of work they want, in the order a
 *  single choice takes them; the days and the shifts they can work. */
export const NAME_PREFIXES = ['mr', 'ms', 'mrs', 'miss', 'mx', 'dr', 'prof'] as const;
export type NamePrefix = (typeof NAME_PREFIXES)[number];
export const CONTACT_METHODS = ['email', 'phone', 'text', 'whatsapp'] as const;
export type ContactMethod = (typeof CONTACT_METHODS)[number];
export const EMPLOYMENT_TYPES = ['full-time', 'part-time', 'contract', 'contract-to-hire', 'temporary', 'seasonal',
  'internship'] as const;
export type AutofillEmploymentType = (typeof EMPLOYMENT_TYPES)[number];
export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type AutofillWeekday = (typeof WEEKDAYS)[number];
export const WORK_SHIFTS = ['day', 'evening', 'night', 'rotating'] as const;
export type WorkShift = (typeof WORK_SHIFTS)[number];
/** 2026-12-16 (the owner: "profile info will include: I understand (or consent ...): AI analyze my resume, AI transcript
 *  for the interview, ..., Drug test, FingerPrint, ... All things"): the checks and agreements an application asks the
 *  person to consent to or acknowledge, TailorIT's AGREEMENT_KINDS. 2026-12-17 (the owner's screenshot: "do you
 *  consent to identity verification through Didit ..., including the collection of your ID image, a live selfie, and
 *  the facial data created from them"): an identity verified from an ID's image and a live selfie too. 2026-12-17 (the
 *  owner, asked whether TailorIT's one "I understand and agree to" row of boxes should have an 'Other' box: "Add an
 *  Other box"): any other check none of the kinds above names (docs/SPEC-AMENDMENTS.md §73). */
export const AGREEMENT_KINDS = ['aiScreening', 'aiInterview', 'interviewRecording', 'backgroundCheck',
  'identityVerification', 'drugTest', 'fingerprinting', 'creditCheck', 'drivingRecord', 'medicalExam', 'vaccination',
  'referenceCheck', 'assessment', 'confidentiality', 'polygraph', 'eVerify', 'other'] as const;
export type AgreementKind = (typeof AGREEMENT_KINDS)[number];

/** A phone number as the profile holds it: as written, its digits, and its calling code and country when known. */
export interface PhoneNumber {
  text: string;
  digits: string;
  countryCallingCode?: string;
  country?: string;
}

export interface Profile {
  identity: {
    fullName: string;
    firstName: string;
    middleName?: string;
    lastName: string;
    preferredName?: string;
    /** Snapshot round 2 (2026-11-07): the contract's name.suffix ("Jr.", "III"), for Workday's Suffix list. */
    suffix?: string;
    pronouns?: Explicit<string>;
    /** 2026-12-13 (the owner: "Current Profile info is not enough"): the name's prefix ("Prefix", "Title"); a preferred
     *  last name; other names the person has used (at most five, never empty); how to say the name. Each absent when
     *  not given. */
    prefix?: NamePrefix;
    preferredLastName?: string;
    otherNames?: string[];
    pronunciation?: string;
    /** First and last name were split from the full name, so the panel asks the person to check them. */
    nameSplitDerived: boolean;
  };
  contact: { email: string; phone?: PhoneNumber & {
    /** Snapshot round 2: the contract's phone.extension (digits), and the phone's device type (Workday's required
     *  "Phone Device Type"). */
    extension?: string; type?: PhoneDeviceType };
    /** 2026-12-13: a second phone ("Alternate Phone", "Secondary Phone") and a second email, absent when not given. */
    altPhone?: PhoneNumber; altEmail?: string };
  address?: { line1?: string; line2?: string;
    /** 2026-12-13: a third line ("Address Line 3"), absent when not given. */
    line3?: string; city?: string;
    /** 2026-12-13 (the owner: "Country, City, County ... should be in profile info"): the county as the person typed
     *  it ("Travis" or "Travis County"), absent when not given. */
    county?: string;
    region?: { code?: string; name: string }; postalCode?: string; country?: string };
  links: { linkedin?: string; github?: string; portfolio?: string; website?: string;
    /** Snapshot round 2 (the owner: "you can add them on autofill profile data"): X (Twitter) and Telegram, as links
     *  (https://x.com/<handle>, https://t.me/<handle>); a "username" box takes the handle. */
    x?: string; telegram?: string;
    other: Array<{ label: string; url: string }> };
  workAuthorization: WorkAuthorization[];
  eeo: {
    /** 'self-describe' carries the person's own words, typed into the box the form's self-describe option reveals. */
    gender?: Explicit<{ identity: Gender; selfDescribed?: string }>;
    hispanicLatino?: Explicit<boolean>;
    race?: Explicit<Race[]>;
    veteran?: Explicit<{ veteran: boolean; protected: boolean;
      /** Snapshot round 2: serving now ("a veteran or active member of the United States Armed Forces"). */
      activeDuty?: boolean }>;
    disability?: Explicit<boolean>;
    /** Snapshot round 2 (Greenhouse's U.S. Standard Demographic Questions, fixtures/greenhouse/s2-pie-eeo-*): the
     *  Asian subgroups a list may split "Asian" into, the person's own words for race, sexual orientation (a set, with
     *  self-described words) and whether the person identifies as transgender. All from the sensitive part. */
    raceSubgroups?: AsianSubgroup[];
    raceSelfDescribed?: string;
    sexualOrientation?: Explicit<{ values: SexualOrientation[]; selfDescribed?: string }>;
    transgender?: Explicit<boolean>;
  };
  /** From the sensitive part: whether the person is 18 or older, and (version 2) whether they have ever been convicted
   *  of a crime, answered once in TailorIT and matched to a question by its polarity alone, never guessed and never
   *  sent to an AI. */
  screening: { over18?: Explicit<boolean>; criminalRecord?: Explicit<boolean>;
    /** Snapshot round 2, from the sensitive part, each answered once in TailorIT and matched by polarity, never sent to
     *  an AI: bound by a non-compete or non-solicitation agreement now; U.S. military or government service (and the
     *  year it ended, for "within the last N years"); the companies where a relative works (empty: none); able to
     *  perform the role's essential functions with or without accommodation; a security clearance; citizenships
     *  (ISO alpha-2, for "Country of Origin" and nationality questions). */
    restrictiveAgreement?: Explicit<boolean>;
    /** 2026-12-16 (the owner: "Profile should include following so that can answer for this kind of questions"), the
     *  same way: ever fired, or asked to leave or resign a job; a conflict of interest or outside activity that could
     *  affect, or appear to affect, the person's work at the company. */
    terminated?: Explicit<boolean>;
    conflictOfInterest?: Explicit<boolean>;
    /** 2026-12-16 (the owner: "you should answer them without AI. If new sample question is needed on profile info,
     *  add"), the same way: something in the background that may affect a security clearance or a Public Trust
     *  determination; an exclusion, debarment or suspension from a federal health care program. */
    clearanceConcern?: Explicit<boolean>;
    healthcareExclusion?: Explicit<boolean>;
    governmentService?: Explicit<{ military: boolean; militaryEndYear?: number; government: boolean;
      governmentEndYear?: number }>;
    relativesAt?: Explicit<string[]>;
    essentialFunctions?: Explicit<boolean>;
    clearance?: Explicit<{ level: ClearanceLevel; active?: boolean; polygraph?: 'none' | 'ci' | 'full-scope' }>;
    citizenships?: Explicit<string[]>;
    /** 2026-12-16 (the owner: "Profile will include birthday (this is used for age-relevant question like `Are you 18
     *  or older?`? or age range in EEO, ...)"): the date of birth, from the sensitive part, never sent to an AI: a date
     *  of birth, a year of birth, an age, an age range and any age line are answered from it (policy.ts
     *  birthDateValue), and `over18` is the age it gives on the run's day. */
    birthDate?: Explicit<Ymd>;
  };
  education: EducationEntry[];
  experience: ExperienceEntry[];
  languages: Array<{ code?: string; name: string; proficiency?: Proficiency }>;
  skills: string[];
  preferences: {
    expectedSalary?: Explicit<Salary>;
    startDate?: StartDate;
    relocation?: Explicit<boolean>;
    workArrangements?: Array<'remote' | 'hybrid' | 'onsite'>;
    /** How much of the time the person is willing to travel, 0 to 100 (TailorIT's travelPercent). */
    travelPercent?: number;
    /** Snapshot round 2: where the person would relocate or work hybrid from (place texts, at most 10). */
    relocationPlaces?: string[];
    /** 2026-12-11 (the owner: "Are you referred by employee -> Auto-No/leave for you"): how "Were you referred by an
     *  employee?" is answered: `no`, No on every form; `leave`, left for the person; absent, by the referral source as
     *  before. */
    referredByEmployee?: 'no' | 'leave';
    /** 2026-12-15 (the owner's COCC report: "Have you previously applied for employment by COCC?"; "If needed, you can
     *  add some field to profile info"): how "Have you applied to us before?" is answered: `no`, No on every form;
     *  `leave`, or absent, left for the person (never the AI, which cannot know). */
    previouslyApplied?: 'no' | 'leave';
    /** 2026-12-13 (the owner: "`I would like to receive text message to this number about my job application` ...
     *  should be in profile info"): the person's own yes (true) or no (false) to text messages about their
     *  applications, to WhatsApp messages, to being considered for other or future jobs, to on-call work, to overtime,
     *  to holding a driver's license and to having reliable transportation; absent when not said, where such a
     *  question is answered as before. */
    textMessages?: boolean;
    whatsappMessages?: boolean;
    otherJobs?: boolean;
    onCall?: boolean;
    overtime?: boolean;
    driversLicense?: boolean;
    transportation?: boolean;
    /** 2026-12-16 (the owner: "If these types of question is encountered, it will be answered without AI. AI will be
     *  used for only matching"): the person's yes (true) or no (false) to each check and agreement; a kind not said is
     *  absent, where its box keeps the reading it had before (policy.ts agreementValue) and its question is theirs. */
    agreements?: Partial<Record<AgreementKind, boolean>>;
    /** 2026-12-13: how the person prefers to be contacted; absent when not said. */
    contactMethod?: ContactMethod;
    /** 2026-12-13: the kinds of work the person wants (in EMPLOYMENT_TYPES order), the days (in WEEKDAYS order) and
     *  the shifts (in WORK_SHIFTS order) they can work; absent when none is said. */
    employmentTypes?: AutofillEmploymentType[];
    availableDays?: AutofillWeekday[];
    shifts?: WorkShift[];
    /** 2026-12-13: the hours a week the person can work (1 to 80), and the days a week they can work from an office
     *  (0 to 5); absent when not said. */
    hoursPerWeek?: number;
    officeDays?: number;
  };
  /** Snapshot round 2: the person's certifications ("Do you hold any industry related certifications?"). */
  certifications?: Array<{ name: string; issuer?: string; year?: number }>;
  /** 2026-12-11: the person's professional references, in the order they would give them; absent when none. */
  references?: Reference[];
  /** "How did you hear about us": a referral-vocabulary id, or 'other' with text. */
  referralSource?: { id: string; otherText?: string;
    /** Snapshot round 2 (Workday's two-level "How Did You Hear About Us?"): its kind, for a list of categories. */
    category?: ReferralCategory };
  resume?: { id: string; fileName: string; mime: string; sizeBytes: number };
  /** The run's cover letter (Phase G), attached by the worker only once TailorIT has it ready to upload
   *  (withCoverLetter): whether TailorIT's AI wrote it (and the person never edited it). No id, no name and no word of
   *  the letter: they stay in the worker's memory, and the bytes travel only over the resume port. */
  coverLetter?: { aiWritten: boolean; text?: string };
}
