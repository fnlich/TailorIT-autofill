import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  ATS_KINDS,
  ATS_NAMES,
  AutofillCredentialQuerySchema,
  AUTOFILL_SIGN_IN_PATH_MAX,
  AUTOFILL_AI_LIMITS,
  AUTOFILL_API_VERSION,
  AUTOFILL_BASIC_CATEGORIES,
  AUTOFILL_FIELD_CATEGORIES,
  AUTOFILL_NEEDS_USER_CATEGORIES,
  AUTOFILL_PICK_CATEGORIES,
  AUTOFILL_SCREENING_CATEGORIES,
  AUTOFILL_WORK_AUTH_WORDS,
  AUTOFILL_CONTRACT_SCHEMAS,
  AUTOFILL_FIELD_KINDS,
  AUTOFILL_ROUTES,
  AUTOFILL_DRAFT_REASONS,
  AUTOFILL_SAVED_ANSWER_FIELD_KINDS,
  AUTOFILL_SAVED_ANSWER_LIMITS,
  AUTOFILL_UNSAVED_CATEGORIES,
  AutofillFormsKnownResponseSchema,
  AutofillKnownQuestionSchema,
  type AutofillFormsKnownResponse,
  ASIAN_SUBGROUPS as CONTRACT_ASIAN_SUBGROUPS,
  CLEARANCE_LEVELS as CONTRACT_CLEARANCE_LEVELS,
  CONTACT_METHODS as CONTRACT_CONTACT_METHODS,
  DEGREE_LEVELS as CONTRACT_DEGREE_LEVELS,
  EMPLOYMENT_TYPES as CONTRACT_EMPLOYMENT_TYPES,
  GENDER_IDENTITIES,
  LANGUAGE_PROFICIENCIES,
  NAME_PREFIXES as CONTRACT_NAME_PREFIXES,
  PHONE_DEVICE_TYPES as CONTRACT_PHONE_DEVICE_TYPES,
  RACE_CATEGORIES,
  REFERRAL_CATEGORIES as CONTRACT_REFERRAL_CATEGORIES,
  SEXUAL_ORIENTATIONS as CONTRACT_SEXUAL_ORIENTATIONS,
  WEEKDAYS as CONTRACT_WEEKDAYS,
  WORK_SHIFTS as CONTRACT_WORK_SHIFTS,
  WORK_STATUSES as CONTRACT_WORK_STATUSES,
  cutAtWord as contractCutAtWord,
  showsWorkAuth,
  signInHostCovered,
} from '../src/contract/tailorit';
import {
  CLASSIFY_MAX_ITEMS, CLASSIFY_MAX_OPTIONS, CLASSIFY_TEXT_MAX, DRAFT_DEFAULT_LENGTH, DRAFT_MAX_LENGTH, DRAFT_MAX_QUESTIONS,
  DRAFT_MIN_LENGTH, DRAFT_QUESTION_MAX, TIEBREAK_ALIAS_MAX, TIEBREAK_ID_MAX, TIEBREAK_INTENDED_MAX, TIEBREAK_LABEL_MAX,
  TIEBREAK_MAX_ALIASES, TIEBREAK_MAX_CANDIDATES, TIEBREAK_MAX_ITEMS, TIEBREAK_REQUEST_TEXT_MAX,
} from '../src/core/confidence';
import { REASON_CODES } from '../src/core/types/fill';
import {
  ASIAN_SUBGROUPS, CLEARANCE_LEVELS, CONTACT_METHODS, EMPLOYMENT_TYPES, NAME_PREFIXES, PHONE_DEVICE_TYPES,
  REFERRAL_CATEGORIES, SEXUAL_ORIENTATIONS, WEEKDAYS, WORK_SHIFTS,
} from '../src/core/types/profile';
import { MAX_POSTING_TEXT } from '../src/messaging/schemas';
import { knownSpecsOf } from '../src/background/known-forms';
import { draftAnswersOf, submittedAnswersOf } from '../src/background/submitted-forms';
import { COPY } from '../src/shared/copy';
import { PICK_CATEGORIES } from '../src/core/matcher/types';
import { SERVER_CATEGORY_MAP, showsWorkAuthAlone, WORK_AUTH_WORDS } from '../src/core/resolver/classify';
import { normalizeLabel } from '../src/core/text/normalize';
import { cutAtWord } from '../src/core/text/fold';
import {
  DEGREE_LEVELS, FIELD_KINDS, GENDERS, PLATFORMS, PLATFORMS_AHEAD_OF_CONTRACT, PROFICIENCIES, RACES, WORK_STATUSES,
} from '../src/core/enums';

// TailorIT's contract as `npm run contract:pull` copies it into src/contract/tailorit/: the schemas, their record
// (v1/contract.json) and the examples beside it, never edited by hand. TailorIT's own test
// (apps/api/test/autofill-contract.test.ts) checks its side against the same record, so a failure here means the copy
// was edited or pulled half-way: pull it again rather than fix it.

const CONTRACT = fileURLToPath(new URL('../src/contract/tailorit', import.meta.url));

interface ContractRecord {
  apiVersion: number;
  zod: string;
  files: Record<string, string>;
  fixtures: Record<string, string>;
  schemas: Record<string, unknown>;
  routes: unknown;
}
const record = JSON.parse(readFileSync(join(CONTRACT, 'v1', 'contract.json'), 'utf8')) as ContractRecord;
const source = JSON.parse(readFileSync(join(CONTRACT, 'SOURCE.json'), 'utf8')) as {
  commit: string;
  apiVersion: number;
  zod: string;
};

/** TailorIT's hash: SHA-256 over the text with LF line ends. */
const sha256 = (file: string) =>
  createHash('sha256').update(readFileSync(file, 'utf8').replace(/\r\n?/g, '\n'), 'utf8').digest('hex');

/** Every file under `dir`, relative to it with forward slashes, sorted. */
function filesUnder(dir: string, prefix = ''): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) =>
      entry.isDirectory() ? filesUnder(join(dir, entry.name), `${prefix}${entry.name}/`) : [`${prefix}${entry.name}`],
    )
    .sort();
}

const SCHEMA_NAMES = Object.keys(AUTOFILL_CONTRACT_SCHEMAS) as (keyof typeof AUTOFILL_CONTRACT_SCHEMAS)[];
const EXAMPLES = Object.keys(record.fixtures);
const readExample = (file: string): unknown =>
  JSON.parse(readFileSync(join(CONTRACT, 'v1', 'fixtures', ...file.split('/')), 'utf8'));
const examplesOf = (schema: string, kind: 'valid' | 'invalid') =>
  EXAMPLES.filter((file) => file.startsWith(`${schema}/${kind}/`));
const issuesOf = (error: z.ZodError) =>
  error.issues.map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`);
/** A value as JSON holds it: what contract.json's parts were written from. */
const asJson = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

/** Every object key in a JSON value, as a path ("profile.education.0.id"). */
function keyPaths(value: unknown, at = ''): string[] {
  if (Array.isArray(value)) return value.flatMap((item, index) => keyPaths(item, `${at}${index}.`));
  if (value === null || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, item]) => [`${at}${key}`, ...keyPaths(item, `${at}${key}.`)]);
}

describe("the copy of TailorIT's contract (src/contract/tailorit)", () => {
  it('holds exactly what contract.json records, unedited (to change it, pull it again: npm run contract:pull)', () => {
    const expected = [
      ...Object.keys(record.files),
      'SOURCE.json',
      'v1/contract.json',
      ...EXAMPLES.map((file) => `v1/fixtures/${file}`),
    ].sort();
    expect(filesUnder(CONTRACT)).toEqual(expected);
    for (const [file, hash] of Object.entries(record.files)) expect(sha256(join(CONTRACT, file)), file).toBe(hash);
    for (const [file, hash] of Object.entries(record.fixtures)) {
      expect(sha256(join(CONTRACT, 'v1', 'fixtures', ...file.split('/'))), file).toBe(hash);
    }
  });

  it('names API version 11 and the zod this extension pins, as SOURCE.json does', () => {
    const zod = (createRequire(import.meta.url)('zod/package.json') as { version: string }).version;
    // 2026-12-11: TailorIT 07f1ad2's API 11 (nine more platforms); 2026-12-06 SYNC: TailorIT 91a2832's API 10 (eleven
    // platforms); v3.0 X1-EXT: v30-ct's API 9 (the closed-link reports); v2.0 P9's was 8.
    expect(record.apiVersion).toBe(11);
    expect(AUTOFILL_API_VERSION).toBe(record.apiVersion);
    expect(zod).toBe('4.6.7');
    expect(record.zod).toBe(zod);
    expect(source.commit).toMatch(/^[0-9a-f]{40}$/);
    expect([source.apiVersion, source.zod]).toEqual([record.apiVersion, record.zod]);
  });

  it("gives the JSON Schemas and the route table its record holds, through this extension's zod", () => {
    expect(Object.keys(record.schemas)).toEqual(SCHEMA_NAMES);
    for (const name of SCHEMA_NAMES) {
      expect(asJson(z.toJSONSchema(AUTOFILL_CONTRACT_SCHEMAS[name])), name).toEqual(record.schemas[name]);
    }
    expect(asJson(AUTOFILL_ROUTES)).toEqual(record.routes);
  });
});

describe('the examples (v1/fixtures)', () => {
  it('give each schema its valid/golden.json (the mock answers with it) and an invalid case', () => {
    for (const name of SCHEMA_NAMES) {
      expect(examplesOf(name, 'valid'), name).toContain(`${name}/valid/golden.json`);
      expect(examplesOf(name, 'invalid').length, name).toBeGreaterThan(0);
    }
  });

  describe.each(SCHEMA_NAMES)('%s', (name) => {
    const schema: z.ZodType = AUTOFILL_CONTRACT_SCHEMAS[name];

    it('parses every valid example, and knows every key in it', () => {
      for (const file of examplesOf(name, 'valid')) {
        const example = readExample(file);
        const result = schema.safeParse(example);
        expect(result.error ? issuesOf(result.error) : [], file).toEqual([]);
        const kept = new Set(keyPaths(result.data));
        expect(keyPaths(example).filter((path) => !kept.has(path)), `${file}: keys the schema drops`).toEqual([]);
      }
    });

    it('refuses every invalid example, each for exactly one reason', () => {
      for (const file of examplesOf(name, 'invalid')) {
        const result = schema.safeParse(readExample(file));
        expect(result.success, `${file} parses`).toBe(false);
        expect(issuesOf(result.error!), `${file} should break exactly one rule`).toHaveLength(1);
      }
    });
  });
});

// 2026-12-14 (cross-check; TailorIT's forms.ts CATEGORY_NAME, as its migration 0089 checks a kept category): a known
// question's category is any name in a category's form, or null, never only one of TailorIT's 95 of the day, so a
// category a later TailorIT adds never fails this extension's whole POST /forms/known answer (server-client.ts parses
// it with AutofillFormsKnownResponseSchema). Nothing of the extension reads it (known-forms.ts knownSpecsOf,
// submitted-forms.ts submittedAnswersOf and draftAnswersOf): a known question is read by the rules, or classified.
// Undo proof: with forms.ts's enum of the 95, the later name fails the whole answer.
describe("a known question's category (POST /forms/known; the cross-check of 2026-12-14)", () => {
  const drafts = readExample('AutofillFormsKnownResponse/valid/drafts.json') as AutofillFormsKnownResponse;
  const asked = (category: unknown) => ({ ...drafts.questions[0]!, category });

  it("parses a name a later TailorIT adds, and refuses one not in a category's form", () => {
    const later = readExample('AutofillFormsKnownResponse/valid/later-category.json') as AutofillFormsKnownResponse;
    const name = later.questions[0]!.category!;
    expect((AUTOFILL_FIELD_CATEGORIES as readonly string[]).includes(name), `${name} is one of today's`).toBe(false);
    const parsed = AutofillFormsKnownResponseSchema.safeParse(later);
    expect(parsed.error ? issuesOf(parsed.error) : []).toEqual([]);
    for (const category of ['commute_minutes', 'county', 'text_messages', 'a', `x${'y'.repeat(59)}`, 'q2_answer', null]) {
      expect(AutofillKnownQuestionSchema.safeParse(asked(category)).success, String(category)).toBe(true);
    }
    expect(AutofillKnownQuestionSchema.safeParse(drafts.questions[0]).success).toBe(true);
    for (const category of ['County', '', '2nd_phone', '_county', 'county-name', 'county name', 'county.name',
      `x${'y'.repeat(60)}`, 42, true]) {
      expect(AutofillKnownQuestionSchema.safeParse(asked(category)).success, String(category)).toBe(false);
    }
  });

  it('is read by nothing of the extension: the same plans and earlier answers whatever the categories', () => {
    const withCategory = (category: unknown) => AutofillFormsKnownResponseSchema.parse({ ...drafts,
      questions: drafts.questions.map((question) => ({ ...question, category })) });
    const reads = (known: AutofillFormsKnownResponse) => ({ specs: knownSpecsOf(known.questions, 'greenhouse'),
      answers: submittedAnswersOf(known), drafts: draftAnswersOf(known) });
    const plain = reads(AutofillFormsKnownResponseSchema.parse(drafts));
    expect([plain.specs.length, plain.answers.length, plain.drafts.length].every((count) => count > 0)).toBe(true);
    for (const category of ['commute_minutes', 'county', 'other_names', null]) {
      expect(reads(withCategory(category)), String(category)).toEqual(plain);
    }
  });
});

describe("the every-site sign-in's hosts (TailorIT's API 5)", () => {
  it('cover login.icims.com, a Taleo Business Edition portal and a region-less Oracle tenant, as decided', () => {
    for (const host of ['login.icims.com', 'acme.tbe.taleo.net', 'jpmc.fa.oraclecloud.com', 'elhr.fa.us2.oraclecloud.com',
      'careers-acme.icims.com', 'hdr.taleo.net', 'acme.wd5.myworkdayjobs.com', 'wd5.myworkdaysite.com', 'career2.successfactors.eu']) {
      expect(signInHostCovered(host), host).toBe(true);
    }
    for (const host of ['www.icims.com', 'api.icims.com', 'tbe.taleo.net', 'www.taleo.net', 'objectstorage.us-ashburn-1.oraclecloud.com',
      'fa.oraclecloud.com', 'performancemanager4.successfactors.com', 'example.com']) {
      expect(signInHostCovered(host), host).toBe(false);
    }
  });
});

// ── snapshot build 2026-11-06 (contract6): TailorIT's API 6 ──
describe("the every-site sign-in's hosts and paths (TailorIT's API 6)", () => {
  // The owner's snapshots' pages (fixtures/adp, fixtures/clearcompany, fixtures/ultipro, the Oracle government cloud's).
  const ADP = 'workforcenow.adp.com';
  const ADP_GUEST = '/mascsr/default/mdf/recruitment/recruitment.html';
  const ADP_STEPS = '/mascsr/applicant/mdf/recruitment/postLogin.html';
  const CC = 'vafb.clearcompany.com';
  const CC_APPLY = '/careers/jobs/9485c936-3d5f-0a3b-27a4-708fe87203d8/apply';

  it('cover UltiPro and the government cloud by their host, ADP and ClearCompany by their candidate paths alone', () => {
    for (const host of ['recruiting.ultipro.com', 'iaaxmg.fa.ocs.oraclegovcloud.com']) {
      expect(signInHostCovered(host), host).toBe(true);
    }
    const candidate: Array<[string, string]> = [[ADP, ADP_GUEST], [ADP, ADP_STEPS], [CC, CC_APPLY],
      ['atlas-tech.clearcompany.com', '/careers/']];
    for (const [host, path] of candidate) {
      expect(signInHostCovered(host, path), `${host}${path}`).toBe(true);
      // Never without the page's path.
      expect(signInHostCovered(host), host).toBe(false);
    }
    // An employee's page of the same hosts, a path that only looks like a candidate one, the file hosts.
    const other: Array<[string, string]> = [[ADP, '/theme/index.html'], [ADP, '/mascsr/default/mdf/payroll/'],
      [ADP, '/mascsr/default/mdf/'], [ADP, `/x${ADP_GUEST}`], [ADP, '/mascsr/default/mdf/recruitment/../../../payroll/'],
      [ADP, '/mascsr/default/mdf/recruitment%2F'], [ADP, `${ADP_GUEST}?cid=1`], [CC, '/app/dashboard'], [CC, '/Careers/jobs'],
      ['cc-app-static.clearcompany.com', CC_APPLY], ['www.clearcompany.com', '/careers/'], ['www.ultipro.com', '/'],
      ['iaaxmg.fa.oraclegovcloud.com', '/']];
    for (const [host, path] of other) {
      expect(signInHostCovered(host, path), `${host}${path}`).toBe(false);
    }
  });

  it('take the path alone, the pathname, as the credential query (no query, no fragment)', () => {
    expect(AutofillCredentialQuerySchema.safeParse({ host: ADP, path: ADP_GUEST }).success).toBe(true);
    expect(AutofillCredentialQuerySchema.safeParse({ host: ADP }).success).toBe(true);
    for (const path of [`${ADP_GUEST}?cid=1`, `${ADP_GUEST}#top`, 'mascsr/', `/${'a'.repeat(AUTOFILL_SIGN_IN_PATH_MAX)}`]) {
      expect(AutofillCredentialQuerySchema.safeParse({ host: ADP, path }).success, path).toBe(false);
    }
  });
});
// ── end contract6 ──

describe('the value lists the two sides share', () => {
  // TailorIT's test holds the same lists (as this extension's src/core/enums.ts writes them): change both sides at once.
  it("are this extension's, value for value and in its order", () => {
    expect(AUTOFILL_FIELD_KINDS).toEqual(FIELD_KINDS);
    // A platform ahead of the contract is named to TailorIT nowhere until it lists it: this fails once it does, and the
    // list is emptied then (iCIMS, Taleo, SuccessFactors and Oracle, listed since TailorIT's API 5; the new ATSs and
    // SmartRecruiters since its API 6, which leaves `site` alone, a company's own page, which is no ATS).
    expect(ATS_KINDS).toEqual(PLATFORMS.filter((platform) => !PLATFORMS_AHEAD_OF_CONTRACT.includes(platform)));
    expect(PLATFORMS_AHEAD_OF_CONTRACT.some((platform) => (ATS_KINDS as readonly string[]).includes(platform))).toBe(false);
    // jr7: the snapshot7 platforms were ahead until TailorIT's API 7 (TAILORIT-7 7b, pulled by INT-7 round 2), which
    // lists UKG Ready, Paycom, JobDiva and Eightfold; site and jibe stay (TailorIT keeps a Jibe job as the iCIMS job its
    // Apply leads to: FIX7PLAN §5 D-6).
    // 2026-12-11 (TailorIT's API 11, pulled): its nine platforms, ahead of the contract until the pull, are listed.
    const API11 = ['dover', 'gem', 'recruitee', 'recruiterflow', 'teamtailor', 'personio', 'zohorecruit', 'isolvedhire',
      'avature'];
    expect(PLATFORMS_AHEAD_OF_CONTRACT).toEqual(['site', 'jibe']);
    // 2026-12-06 SYNC: TailorIT's API 10 lists eleven more after Eightfold; the extension appends them after Jibe.
    const API10 = ['trakstar', 'polymer', 'kula', 'gohire', 'jobscore', 'manatal', 'freshteam', 'catsone', 'hiringthing',
      'comeet', 'ripplehire'];
    expect(ATS_KINDS.slice(-24)).toEqual(['ukgready', 'paycom', 'jobdiva', 'eightfold', ...API10, ...API11]);
    expect(PLATFORMS.slice(-25)).toEqual(['ukgready', 'paycom', 'jobdiva', 'eightfold', 'jibe', ...API10, ...API11]);
    // Each ATS's name, as TailorIT's pages write it (its ATS_NAMES, version 7), is the one the panel and the report show.
    expect(ATS_KINDS.filter((kind) => ATS_NAMES[kind] !== COPY.platforms[kind])).toEqual([]);
    expect(CONTRACT_DEGREE_LEVELS).toEqual(DEGREE_LEVELS);
    expect(LANGUAGE_PROFICIENCIES).toEqual(PROFICIENCIES);
    expect(RACE_CATEGORIES).toEqual(RACES);
    expect(GENDER_IDENTITIES).toEqual(GENDERS);
    expect(CONTRACT_WORK_STATUSES).toEqual(WORK_STATUSES);
    // s2 profile (snapshot round 2, 2026-11-07): the new profile values' lists, in src/core/types/profile.ts.
    expect(CONTRACT_PHONE_DEVICE_TYPES).toEqual(PHONE_DEVICE_TYPES);
    expect(CONTRACT_ASIAN_SUBGROUPS).toEqual(ASIAN_SUBGROUPS);
    expect(CONTRACT_SEXUAL_ORIENTATIONS).toEqual(SEXUAL_ORIENTATIONS);
    expect(CONTRACT_CLEARANCE_LEVELS).toEqual(CLEARANCE_LEVELS);
    expect(CONTRACT_REFERRAL_CATEGORIES).toEqual(REFERRAL_CATEGORIES);
    // 2026-12-13 (the owner: "Profile should include all possible choice"): the basic information's lists, the core's
    // copies in src/core/types/profile.ts; EMPLOYMENT_TYPES' order is the priority a form taking one kind is answered
    // by. (Its yes or no answers are booleans in the core, which keeps no copy of YES_NO.)
    expect(CONTRACT_NAME_PREFIXES).toEqual(NAME_PREFIXES);
    expect(CONTRACT_CONTACT_METHODS).toEqual(CONTACT_METHODS);
    expect(CONTRACT_EMPLOYMENT_TYPES).toEqual(EMPLOYMENT_TYPES);
    expect(CONTRACT_WEEKDAYS).toEqual(WEEKDAYS);
    expect(CONTRACT_WORK_SHIFTS).toEqual(WORK_SHIFTS);
  });

  // The AI contract (Phase 4): the lists the core keeps of its own, since it may import none of the contract at run time.
  it('give the core the pick categories, a mapping for every classification category and TailorIT’s caps', () => {
    expect(PICK_CATEGORIES).toEqual(AUTOFILL_PICK_CATEGORIES);
    expect(Object.keys(SERVER_CATEGORY_MAP)).toEqual([...AUTOFILL_FIELD_CATEGORIES]);
    // 2026-12-13 (TailorIT's contract of the day): its 22 basic-information categories (AUTOFILL_BASIC_CATEGORIES)
    // after 'reference_years_known' and before the needs-user ones, each mapped to a category of the core's own, no two
    // to the same one (submitted-forms.ts names a submitted question by the reverse of the map). 2026-12-14: 101, its 6
    // screening ones (AUTOFILL_SCREENING_CATEGORIES) after the basic-information ones, each mapped to a category of the
    // core's own (speaks_language to the proficiency language_proficiency names first, so the reverse names that one).
    expect(AUTOFILL_FIELD_CATEGORIES).toHaveLength(101);
    const screeningAt = AUTOFILL_FIELD_CATEGORIES.indexOf(AUTOFILL_SCREENING_CATEGORIES[0]);
    expect(AUTOFILL_FIELD_CATEGORIES[screeningAt - 1]).toBe(AUTOFILL_BASIC_CATEGORIES.at(-1));
    expect(AUTOFILL_FIELD_CATEGORIES.slice(screeningAt, screeningAt + AUTOFILL_SCREENING_CATEGORIES.length))
      .toEqual([...AUTOFILL_SCREENING_CATEGORIES]);
    expect(AUTOFILL_SCREENING_CATEGORIES.map((category) => SERVER_CATEGORY_MAP[category])).toEqual(['workAuth.authorized',
      'workAuth.sponsorship', 'location.inCountry', 'preferences.timeZone', 'location.inTimeZone', 'languages.proficiency']);
    expect(AUTOFILL_FIELD_CATEGORIES.indexOf('language_proficiency')).toBeLessThan(screeningAt);
    const basicAt = AUTOFILL_FIELD_CATEGORIES.indexOf(AUTOFILL_BASIC_CATEGORIES[0]);
    expect(AUTOFILL_FIELD_CATEGORIES[basicAt - 1]).toBe('reference_years_known');
    expect(AUTOFILL_FIELD_CATEGORIES.slice(basicAt, basicAt + AUTOFILL_BASIC_CATEGORIES.length))
      .toEqual([...AUTOFILL_BASIC_CATEGORIES]);
    const basicMapped = AUTOFILL_BASIC_CATEGORIES.map((category) => SERVER_CATEGORY_MAP[category]);
    expect(basicMapped.filter((mapped) => mapped === null || mapped === 'needs-user')).toEqual([]);
    expect(new Set(basicMapped).size).toBe(AUTOFILL_BASIC_CATEGORIES.length);
    expect(Object.values(SERVER_CATEGORY_MAP).filter((mapped) => basicMapped.includes(mapped as never)))
      .toHaveLength(AUTOFILL_BASIC_CATEGORIES.length);
    expect(AUTOFILL_NEEDS_USER_CATEGORIES.map((category) => SERVER_CATEGORY_MAP[category]))
      .toEqual(AUTOFILL_NEEDS_USER_CATEGORIES.map(() => 'needs-user'));
    const { pick, classify } = AUTOFILL_AI_LIMITS;
    expect([TIEBREAK_MAX_ITEMS, TIEBREAK_MAX_CANDIDATES, TIEBREAK_MAX_ALIASES, TIEBREAK_INTENDED_MAX, TIEBREAK_ALIAS_MAX,
      TIEBREAK_LABEL_MAX, TIEBREAK_ID_MAX, TIEBREAK_REQUEST_TEXT_MAX]).toEqual([pick.items, pick.options, pick.aliases,
      pick.intendedValue, pick.alias, pick.optionLabel, AUTOFILL_AI_LIMITS.key, AUTOFILL_AI_LIMITS.requestText]);
    expect(TIEBREAK_LABEL_MAX).toBeLessThanOrEqual(pick.label);
    expect([CLASSIFY_MAX_ITEMS, CLASSIFY_MAX_OPTIONS, CLASSIFY_TEXT_MAX]).toEqual([classify.items, classify.options,
      classify.text]);
  });

  // 2026-12-14 (`screening`): the core's own copy of the words that show a work-authorization question, as it may import
  // none of the contract at run time (classify.ts WORK_AUTH_WORDS, showsWorkAuthAlone).
  it('give the core TailorIT’s words for a work-authorization question, read alike', () => {
    expect(Object.fromEntries(Object.entries(WORK_AUTH_WORDS).map(([key, re]) => [key, re.source])))
      .toEqual(Object.fromEntries(Object.entries(AUTOFILL_WORK_AUTH_WORDS).map(([key, re]) => [key, re.source])));
    const texts = ['Do you require immigration support either now OR in the future?', 'Will you need a work visa?',
      'Will you now or in the future require sponsorship for employment visa status?',
      'Are you legally authorized to work in the United States?', 'Do you have the right to work in the UK?',
      'Are you authorized to work without sponsorship?', 'Are you a US citizen or do you require sponsorship?',
      'Please describe your current visa status.', 'What type of visa do you hold?', 'Do you hold a security clearance?',
      'Are you eligible to work in Canada?', 'Do you need H-1B sponsorship?', 'Can you lawfully take up employment here?',
      'Are you a permanent resident?', 'Is this role subject to export control?', 'What is your nationality?',
      'Do you need visa support to relocate?', 'Tell us about yourself.'];
    for (const text of texts) {
      const words = normalizeLabel(text);
      for (const asked of ['sponsorship', 'work_authorized'] as const) {
        expect(showsWorkAuthAlone(words, asked), `${asked}: ${text}`).toBe(showsWorkAuth(words, asked));
      }
    }
  });

  // Phase 6: drafts and saved answers.
  it('give the core TailorIT’s draft caps, and the extension a reason for every draft reason', async () => {
    const { draft } = AUTOFILL_AI_LIMITS;
    expect([DRAFT_MAX_QUESTIONS, DRAFT_MIN_LENGTH, DRAFT_MAX_LENGTH, DRAFT_DEFAULT_LENGTH, DRAFT_QUESTION_MAX,
      MAX_POSTING_TEXT]).toEqual([draft.questions, draft.minLength, draft.maxLength, draft.defaultLength, draft.question,
      draft.jobText]);
    // Each of TailorIT's reasons for no draft becomes a reason the report can say (ai-tasks.ts draftVerdicts).
    const { draftVerdicts } = await import('../src/background/ai-tasks');
    const key = 'lever|main|why|none|0' as never;
    for (const reason of AUTOFILL_DRAFT_REASONS) {
      const text = reason === 'drafted' || reason === 'trimmed' ? 'A draft.' : null;
      const verdict = draftVerdicts([{ key, question: 'Why?' as never, maxLength: null }],
        { drafts: [{ key, text, reason }] }, 't').get(key)!;
      if (text === null) expect(REASON_CODES, reason).toContain((verdict as { why: string }).why);
      else expect(verdict, reason).toMatchObject({ text: 'A draft.' });
    }
  });

  it('save answers only for kinds the core fills, and never for a category the core keeps from saved answers', () => {
    expect([...AUTOFILL_SAVED_ANSWER_FIELD_KINDS]).toEqual(FIELD_KINDS.filter((kind) => kind !== 'file'));
    // The unsaved categories are the ones the core hands to the person: never classified into a fillable category.
    for (const category of AUTOFILL_UNSAVED_CATEGORIES) expect(SERVER_CATEGORY_MAP[category], category).toBe('needs-user');
    expect(AUTOFILL_SAVED_ANSWER_LIMITS).toMatchObject({ text: 5000, labels: 50, label: 300, questionKey: 300 });
  });

  it('cut text after a word as TailorIT does: the core’s cutAtWord is the contract’s', () => {
    const texts = ['', 'short', 'two words', 'a'.repeat(300), `${'word '.repeat(60)}end`, 'x y', '  padded  ',
      'Uni\u{1F600}code \u{1F600}\u{1F600} w\u{F6}rds', `first ${'z'.repeat(250)}`];
    for (const text of texts) {
      for (const max of [0, 1, 4, 5, 10, 200]) {
        expect(cutAtWord(text, max), `${text.slice(0, 20)} at ${max}`).toBe(contractCutAtWord(text, max));
      }
    }
  });
});
