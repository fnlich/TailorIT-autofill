/*
 * getGptResults (engine/README.md): the reference's site fillers send the form's rules (each field's label, type,
 * options, whether it is required, and for an education or employment section its child fields) and wait for
 * `{ data: { fill_data_list, profile_data } }`: a value per label, and the person's records (contents/methods/answer.js
 * initUserData and getElementRules). The reference's backend is not TailorIT's; this module answers in its place, from
 * TailorIT:
 *
 * 1. The rules become the planner's field specs (the extension's own planner, planner.ts: the person's profile, saved
 *    answers, earlier applications and TailorIT's AI for what those leave), the regular fields in one section, each
 *    education and employment child field once per profile entry, in that entry's block (repeatables).
 * 2. The planner's writes come back as the option texts the rules named (a choice is the option itself, never its
 *    place), and the formats the rules' descriptions ask for (format.ts: "+1 United States", the national number,
 *    YYYY-MM, digits only).
 * 3. `profile_data` is the profile's records in the reference's shape (structured.ts), each education and employment
 *    record keyed by the form's own child labels too, so the fillers' findValueInRecord reads them. 2026-12-16
 *    (review): the run's profile as its resume is once the planner answered (AnswererDeps.profileNow).
 * Fields neither the profile nor the AI settle are left out of fill_data_list: the filler leaves them for the person,
 * as it did when the reference's backend answered nothing.
 */
import type { FieldFormat, FieldKind, Platform } from '../../core/enums';
import { policyClassOf } from '../../core/resolver/categories';
import { periodOfOption } from '../../core/resolver/pay';
import { classifyField } from '../../core/resolver/resolve';
import { assignOrdinals, baseKey, fieldKey, labelSlug, OPTION_SET_NONE, optionSetHash } from '../../core/text/keys';
import type { FieldKey, FieldSpec } from '../../core/types/field';
import type { FieldCategory, WriteValue } from '../../core/types/intent';
import { fillChoicesProfile } from '../../core/profile/resume-summaries';
import type { ExperienceEntry, Profile } from '../../core/types/profile';
import type { PlatformFillChoices } from '../../core/types/settings';
import { FieldSpecSchema, type ContentMessage } from '../../messaging/schemas';
import type { Answer } from '../../messaging/envelope';
import { log } from '../../shared/log';
import type { FrameRef } from '../runs';
import type { Timers } from '../timers';
import { entryCategoryOf } from '../../shared/engine-rows';
import { formatAnswer, NUMBER_LAYOUT, presetAnswer } from './format';
import { bestOption } from './match';
import { baseProfileData, educationRecord, employmentRecord, putKey, type CountryName } from './structured';

type PlanRequest = Extract<ContentMessage, { type: 'plan/request' }>;
type PlanPoll = Extract<ContentMessage, { type: 'plan/poll' }>;
interface PlanAnswerLike {
  writes: Array<{ key: string; value: WriteValue }>;
  awaiting: string[];
  /** The planner's rows for the keys it settled (the AI's guesses marked `ai-guess`). */
  results?: ReadonlyArray<{ key?: string; label: string; category: string; reason: string }>;
}

/** One field as the reference's filler sends it (its serializeRuleForRequest: DOM handles and children dropped). */
export interface EngineRule {
  type?: unknown;
  label?: unknown;
  options?: unknown;
  required?: unknown;
  description?: unknown;
  /** The box's own maxlength (2026-12-09: TailorIT's fix to the reference's serializeRuleForRequest). */
  maxLength?: unknown;
  /** "radio": a checkbox rule whose boxes are all radio buttons; "textarea" (2026-12-09): a rule whose box is a text
   *  area (TailorIT's fixes to the reference's serializeRuleForRequest, engine/src/fill/methods/answer.ts). */
  inputType?: unknown;
}

export interface AnswererDeps {
  planner: {
    request(message: PlanRequest, from: FrameRef & { url: string }): Promise<Answer<PlanAnswerLike>>;
    poll(message: PlanPoll, from: FrameRef & { url: string }): Promise<Answer<PlanAnswerLike>>;
  };
  countryName: CountryName;
  timers: Timers;
  now(): number;
  /** 2026-12-16 (review): the run's profile as its resume is now (service.ts followResume: the skills and role
   *  descriptions of the resume the run chose, a Change mid-run followed), asked once the planner answered, after the
   *  wait for TailorIT's AI: profile_data and the entry parts the planner left are read from it, so a Change during
   *  the wait gives them the new resume's, as the re-plan's answers are. Absent: the run's profile as the request
   *  began. */
  profileNow?(): Promise<Profile>;
  /** 2026-12-16 (docs/SPEC-AMENDMENTS.md §64): the person's Advanced settings for the page's platform (when the skills
   *  box and each job's description are filled), read as this getGptResults began. The answer carries them
   *  (`fill_when`: the filler reads each box before it writes it, engine/src/fill/methods/fill-when.ts), and its
   *  profile_data and the parts of a row the planner left drop what is left to the person (fillChoicesProfile). Absent,
   *  or null: a platform with no such setting, everything as before. */
  fillChoices?: PlatformFillChoices | null;
}

/** The run a frame's fill belongs to (service.ts), and its count of passes so far. */
export interface AnswerRun {
  runId: string;
  from: FrameRef & { url: string };
  platform: Platform;
  profile: Profile;
  passes: number;
  /** The run fills from the profile only (a posting that forbids AI, the person's setting): every plan says noAi. */
  noAi?: boolean;
  /** The labels of the fields whose answer was the AI's guess, each with whether it is a legal question (a content
   *  run's engine step reads them: engine/poll). */
  guessed?: Map<string, boolean>;
}

/** At most this many guessed labels are kept per run. */
const MAX_GUESSED = 100;

/** Notes the planner's rows that are the AI's guesses on the run. */
function noteGuesses(run: AnswerRun, results: PlanAnswerLike['results']): void {
  if (run.guessed === undefined || results === undefined) return;
  for (const row of results) {
    if (row.reason !== 'ai-guess' || row.label === '') continue;
    const label = row.label.slice(0, 300);
    if (!run.guessed.has(label) && run.guessed.size >= MAX_GUESSED) continue;
    let legal = false;
    try {
      legal = policyClassOf(row.category as FieldCategory) === 'legal';
    } catch {
      legal = false;
    }
    run.guessed.set(label, run.guessed.get(label) === true || legal);
  }
}

/** At most this many rules are planned per request (the planner's own cap is 500 specs). */
export const MAX_ENGINE_RULES = 300;
/** At most this many profile entries of one kind are planned as blocks. */
export const MAX_ENGINE_BLOCKS = 10;
/** How long the AI's answers are waited for, all polls together. */
export const ANSWER_WAIT_MS = 150_000;
/** Between two polls. */
export const ANSWER_POLL_MS = 1_500;

const GROUP_TYPES: Record<string, 'education' | 'experience'> = { education: 'education', school: 'education',
  employment: 'experience', experience: 'experience' };
/** Rule types the filler handles itself (uploads, buttons, a section's heading) or never asks a value for. */
const SKIPPED_TYPES = new Set(['file', 'submit', 'continue', 'error', 'section', 'password']);

const text = (value: unknown) => (typeof value === 'string' ? value : '');

/** The option texts of a rule (strings only; a child rule list is not options). */
export function optionsOf(rule: EngineRule): string[] {
  return Array.isArray(rule.options) ? rule.options.filter((option): option is string => typeof option === 'string'
    && option.trim() !== '').slice(0, 5000) : [];
}

/** The child rules of an education or employment rule (its `options`, as serializeRuleForRequest leaves them). */
function childrenOf(rule: EngineRule): EngineRule[] {
  return Array.isArray(rule.options) ? rule.options.filter((child): child is EngineRule => child !== null
    && typeof child === 'object' && !Array.isArray(child)) : [];
}

/**
 * Whether a rule's boxes are a Yes and a No, one of which is chosen. 2026-12-08 (the owner, on an Ashby form whose
 * screening questions, "Have you been the primary owner of production infrastructure on AWS, Azure, or GCP…?" and seven
 * more, were left empty: "can you make all select box work?"): Ashby draws a yes/no question as two buttons, and the
 * reference sends them as a checkbox rule whose options are "Yes" and "No" (its ashby/rules.js; its filler presses the
 * one button the single answer names, ashby/operations.js fillCheckboxField). Planned as a group of boxes, such a
 * question was answered only where the profile's rules knew its topic (work authorization, sponsorship): TailorIT's AI
 * picks one option of a single choice (core/plan/answers.ts CHOICE_KINDS), never boxes. A Yes and a No are one choice.
 */
function isYesNoPair(options: readonly string[]): boolean {
  if (options.length !== 2) return false;
  const [first, second] = options.map((option) => option.trim().toLowerCase());
  return (/^yes\b/.test(first!) && /^no\b/.test(second!)) || (/^no\b/.test(first!) && /^yes\b/.test(second!));
}

/** Rule types the planner takes as a text area whatever their box. */
const TEXTAREA_TYPES: ReadonlySet<string> = new Set(['cover-letter', 'textarea']);

/** The planner's kind for a rule's type (core/enums.ts FIELD_TYPE in the reference); null: not planned. */
export function kindOf(rule: EngineRule): FieldKind | null {
  const type = text(rule.type).toLowerCase();
  const options = optionsOf(rule);
  if (SKIPPED_TYPES.has(type) || type in GROUP_TYPES) return null;
  if (type === 'checkbox') {
    // One choice: a group of radio buttons a filler sends as a checkbox rule (UltiPro's among others; the engine's
    // serializeRuleForRequest marks it), or Ashby's Yes and No buttons (isYesNoPair).
    if (options.length <= 1) return 'checkbox';
    return text(rule.inputType) === 'radio' || isYesNoPair(options) ? 'radio' : 'checkbox-group';
  }
  if (type === 'radio' || type === 'radio-group') return options.length > 0 ? 'radio' : 'text';
  if (type === 'multi-select' || type === 'skill_set') return options.length > 0 ? 'multiselect' : 'typeahead-remote';
  if (type === 'select' || type === 'dropdown' || type === 'select-original' || type === 'listbox'
    || type === 'lyte-dropdown') return options.length > 0 ? 'select' : 'typeahead-remote';
  // 2026-12-17 (the owner: "If state value is 2 letter(e.g. TX, CO, ...), should be converted to that style", Ashby's
  // "Where do you plan to reside while working from home? This should be your state of primary residence." over the
  // states' codes, left empty): a search box's options are those its list drew when the filler opened it, maybe only
  // the first of them, so it is a combobox, as TailorIT's own scan reads one: a value none of them is becomes a search
  // (core/plan/frame.ts searchInstead), typed in the style the drawn options show (queryInStyle).
  if (type === 'search' || type === 'ashby-search') return options.length > 0 ? 'combobox' : 'typeahead-remote';
  if (type === 'location' || type === 'complex') return options.length > 0 ? 'select' : 'typeahead-remote';
  if (type === 'date' || type === 'sdf-date-picker') return 'date';
  if (TEXTAREA_TYPES.has(type)) return 'textarea';
  // 2026-12-09 (the owner's decision on AI answers, D3: "a one-line box at most 20 words"): a text rule whose box is a
  // text area, as the engine's request now says (engine/README.md "Changes since v4.0"), is planned as one, never as a
  // one-line box. 2026-12-10: only where its question is an open one (specsOf, asksOpenly).
  if (text(rule.inputType) === 'textarea' && options.length <= 1) return 'textarea';
  return options.length > 1 ? 'select' : 'text';
}

/**
 * Whether a field read as a one-line box asks an open question: the rules give it a free-text category (freeText.*:
 * "Why do you want to work here?", "Anything else?"), or none ("unknown" included: "Please describe your military
 * experience", a sensitive topic the person answers either way). 2026-12-10 (the audit of 2026-12-10, R3-01): the
 * engine's extractors send a text area as a text or number rule (Workday's questions, ADP's, Lever's), and the kind also
 * decides what the question is read as: a text area is no name, company, phone or work authorization
 * (core/resolver/categories.ts CATEGORY_KINDS), so "Name of current employer" planned as one became an AI draft (empty
 * in a profile-only run), and "Are you legally authorized to work in the United States?" a kind-mismatch, the AI's
 * guess or the person's, never the profile's answer. So such a rule is a text area (D3's draft lengths) only where its
 * question is an open one; any other keeps the one-line box it was before, and its profile answer.
 */
function asksOpenly(spec: FieldSpec): boolean {
  const classification = classifyField(spec);
  if (classification.by === 'attention') return false;
  const rules = classification.by === 'rules' || classification.by === 'tripwire' ? classification.rules : null;
  const category = rules?.category ?? rules?.asks;
  return category === undefined || category === 'unknown' || category.startsWith('freeText.');
}

/**
 * 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
 * profiles. They will be fetched from resume."): whether a field read as a one-line box asks for a role's description
 * (Workday's "Role Description"). Such a text area stays one, so the core writes the run's resume's lines into it
 * (core/resolver/values.ts descriptionForms gives any other box the description on one line).
 */
function describesRole(spec: FieldSpec): boolean {
  const classification = classifyField(spec);
  const rules = classification.by === 'rules' || classification.by === 'tripwire' ? classification.rules : null;
  return (rules?.category ?? rules?.asks) === 'experience.description';
}

/** The reference's instructions to its backend: format.ts reads those, the planner never does. */
const INSTRUCTION = /^(return|select the country calling code|answer|provide|output)\b/i;

/** A rule's description when it is the page's own words, never one of the reference's instructions to its backend
 *  (format.ts reads those). */
function pageDescription(rule: EngineRule): string {
  const description = text(rule.description).trim();
  return INSTRUCTION.test(description) || NUMBER_MARKER.test(description) ? '' : description.slice(0, 2000);
}

/** 2026-12-11 (the owner's Ashby report: Chrome logged "The specified value "About 30%" cannot be parsed, or is out of
 *  range"): the description Ashby's extractor gives an <input type="number"> (engine/src/sites/ashby/rules.ts
 *  getInputTypeDescription), its mark of a number box, never the page's words. */
const NUMBER_MARKER = /^\s*number\s*$/i;
/** A number as a number box takes it (the HTML's valid floating-point number). */
const PLAIN_NUMBER = /^-?(?:\d+(?:\.\d+)?|\.\d+)$/;
/** The formats a number box is planned with (numberFormatOf). */
const NUMBER_FORMATS: ReadonlySet<string> = new Set(['number', 'integer', 'currency']);

/**
 * 2026-12-09 (salary FX5; the owner's decision on pay, D1: "Pay may be converted between hourly, weekly, monthly and
 * yearly"): what an instruction of the reference's says of its box's pay that the planner reads, as the page's facts
 * ("Pay period: Monthly", "Currency: US Dollar"): careers-page's salary box says "Currency is US Dollar and period is
 * Monthly". The instruction itself stays the reference's (format.ts), so a monthly box gets a monthly figure.
 */
function unitFacts(rule: EngineRule): string[] {
  const description = text(rule.description).trim();
  if (!INSTRUCTION.test(description)) return [];
  const facts: string[] = [];
  const period = /\bperiod is (hourly|daily|weekly|bi-?weekly|monthly|annual(?:ly)?|yearly)\b/i.exec(description)?.[1];
  if (period !== undefined) facts.push(`Pay period: ${period}`);
  const currency = /\bcurrency is ([a-z][a-z .]*?[a-z])(?=\s+and\b|\s*[.;,]|\s*$)/i.exec(description)?.[1]
    ?? /\bas a number in ([A-Z]{3})\b/.exec(description)?.[1];
  if (currency !== undefined) facts.push(`Currency: ${currency}`);
  return facts;
}

/** Words that make a number box a pay box. */
const PAY_WORDS = /\b(?:salary|salaries|compensation|pay|wages?|remuneration|earnings|ctc|hourly\s+rate)\b/i;

/**
 * 2026-12-09 (salary FX5): the layout a rule's answer takes as the planner's format: a number box's (the reference's
 * "number" type, or an instruction asking for a number alone: format.ts NUMBER_LAYOUT) is an integer where the
 * instruction says so, an amount of money where the box asks pay ("currency"), else a number; none for any other box. So
 * TailorIT's AI is asked for one number, and its "120k" is written 120000 (core/plan/answers.ts numberAnswer).
 */
function numberFormatOf(rule: EngineRule, label: string): FieldFormat | undefined {
  const description = text(rule.description);
  if (text(rule.type).toLowerCase() !== 'number' && !NUMBER_MARKER.test(description) && !NUMBER_LAYOUT.test(description)) {
    return undefined;
  }
  if (/\b(?:whole number|integer)\b/i.test(description)) return 'integer';
  return PAY_WORDS.test(`${label} ${description}`) ? 'currency' : 'number';
}

/** The legend of the US disability self-identification form (OFCCP's CC-305), the question its boxes answer: Workday's
 *  Self Identify step (the reference's SELF_IDENTIFY_LABEL), iCIMS's and others'. */
const CC305_LEGEND = 'please check one of the boxes below';
/** The form's own title, which the planner reads as the disability question (as the Workday adapter names the boxes:
 *  adapters/workday/application.ts disabilityTitleOf). */
const DISABILITY_TITLE = 'Voluntary Self-Identification of Disability';
/** ADP's e-signature box's words, and its name box's label (fixtures/adp/jr7-adp1-self-attest-ticked.html), and the
 *  words TailorIT's ADP adapter adds to that label (src/adapters/adp labelSuffix). */
const ADP_ESIGN_AGREEMENT = /\bagree\s+to\s+sign\s+electronically\b/i;
const ADP_ESIGN_NAME = /^please\s+type\s+your\s+full\s+name\.?\s*\*?$/i;
const ADP_ESIGN_SUFFIX = 'electronic signature';

/**
 * The label a rule is planned under. 2026-12-08 (the owner, on a Workday tenant's Self Identify step, the boxes "Yes, I
 * have a disability, or have had one in the past", "No, I do not have a disability and have not had one in the past" and
 * "I do not want to answer": "This is not working on extension (can't select)"): the form's legend names no topic, so
 * the planner left the boxes for the person, and the reference's fallback, the profile's bare "No" (structured.ts
 * employmentInfo.disability), matches none of them (its Workday filler ticks a box whose words are the answer's). Planned
 * under the form's title, the planner answers with the box for the profile's answer, and the answer still goes back
 * under the rule's own label. Only where at least two boxes speak of a disability: iCIMS asks its veteran question under
 * the same legend.
 *
 * 2026-12-09 (the owner, on ADP Workforce Now's "Self Attestation is required." step: "And if I select this selectbox,
 * full name input field is appeared. it should be applied automatically too"): ADP's two e-signature fields, which the
 * engine now sends (engine/README.md "Changes since v4.0"), are planned under readings the planner's rules know, as
 * TailorIT's own ADP adapter reads them:
 * - the box, labelled by the step's heading ("Self Attestation is required."), under its own words, "Yes, I agree to
 *   sign electronically." (an agreement: ticked by the consent rules, the form requiring it);
 * - the name box the tick draws, "Please type your full name.", as an electronic signature (the adapter's labelSuffix):
 *   the person's full legal name, typed by the signature rule.
 */
function plannedLabel(rule: EngineRule, label: string, options: readonly string[], platform: Platform): string {
  const comparable = label.toLowerCase().replace(/[^a-z]+/g, ' ').trim();
  if (comparable === CC305_LEGEND) {
    return options.filter((option) => /\bdisabilit(?:y|ies)\b/i.test(option)).length >= 2 ? DISABILITY_TITLE : label;
  }
  if (platform === 'adp') {
    const type = text(rule.type).toLowerCase();
    if (type === 'checkbox' && options.length === 1 && ADP_ESIGN_AGREEMENT.test(options[0]!)) return options[0]!.trim();
    if (type === 'text' && ADP_ESIGN_NAME.test(label)) return `${label} ${ADP_ESIGN_SUFFIX}`;
  }
  return label;
}

interface Planned {
  spec: FieldSpec;
  rule: EngineRule;
  /** null: a regular field; else the block's kind and index. */
  block: { kind: 'education' | 'experience'; index: number } | null;
}

function specsOf(rules: readonly EngineRule[], profile: Profile, platform: Platform): Planned[] {
  const drafts: Array<Omit<Planned, 'spec'> & { kind: FieldKind; section: FieldSpec['section']; label: string;
    options: string[] }> = [];
  const templates: Partial<Record<'education' | 'experience', EngineRule[]>> = {};
  for (const rule of rules.slice(0, MAX_ENGINE_RULES)) {
    const group = GROUP_TYPES[text(rule.type).toLowerCase()];
    if (group !== undefined) {
      if (templates[group] === undefined && childrenOf(rule).length > 0) templates[group] = childrenOf(rule);
      continue;
    }
    const kind = kindOf(rule);
    const label = text(rule.label).trim();
    if (kind === null || label === '') continue;
    const options = optionsOf(rule);
    drafts.push({ rule, block: null, kind, section: { id: 'main' }, label: plannedLabel(rule, label, options, platform),
      options });
  }
  for (const group of ['education', 'experience'] as const) {
    const children = templates[group];
    if (children === undefined) continue;
    const count = Math.min(group === 'education' ? profile.education.length : profile.experience.length,
      MAX_ENGINE_BLOCKS);
    for (let index = 0; index < count; index += 1) {
      for (const child of children) {
        const kind = kindOf(child);
        const label = text(child.label).trim();
        if (kind === null || label === '') continue;
        drafts.push({ rule: child, block: { kind: group, index }, kind, section: { id: group, block: index }, label,
          options: optionsOf(child) });
      }
    }
  }
  const slugs = drafts.map((draft) => labelSlug({ label: draft.label, kind: draft.kind, nameAttr: '', idAttr: '' }));
  const ordinals = assignOrdinals(drafts.map((draft, at) => ({ platform, section: draft.section, labelSlug: slugs[at]! })));
  const planned: Planned[] = [];
  drafts.forEach((draft, at) => {
    const options = draft.options.map((label, index) => ({ index, label: label.slice(0, 300), disabled: false,
      selected: false }));
    const lazy = draft.kind === 'typeahead-remote';
    const hash = lazy ? ('lazy' as FieldSpec['optionSetHash']) : options.length > 0
      ? optionSetHash(options.map((option) => option.label)) : OPTION_SET_NONE;
    const parts = { platform, section: draft.section, labelSlug: slugs[at]!, ordinal: ordinals[at]! };
    // The box's own maxlength (2026-12-09: the engine's request carries it, engine/README.md "Changes since v4.0").
    const maxLength = typeof draft.rule.maxLength === 'number' && Number.isInteger(draft.rule.maxLength)
      && draft.rule.maxLength > 0 ? draft.rule.maxLength : undefined;
    const format = numberFormatOf(draft.rule, draft.label);
    const candidate = {
      key: fieldKey({ ...parts, optionSetHash: hash }),
      baseKey: baseKey(parts),
      platform,
      section: draft.section,
      kind: draft.kind,
      label: draft.label.slice(0, 300),
      labelSource: 'adapter' as const,
      labelVisible: true,
      description: [pageDescription(draft.rule), ...unitFacts(draft.rule)].filter((part) => part !== '').join('\n')
        .slice(0, 2000),
      required: draft.rule.required === true,
      options: lazy ? ('lazy' as const) : options,
      optionSetHash: hash,
      constraints: {
        ...(maxLength === undefined ? {} : { maxLength }),
        ...(format === undefined ? {} : { format }),
      },
      autocomplete: [],
      nameAttr: '',
      idAttr: '',
      ordinal: parts.ordinal,
      domOrder: at,
      visibility: 'visible' as const,
      disabled: false,
      readOnly: false,
      current: { kind: 'empty' as const },
    };
    const parsed = FieldSpecSchema.safeParse(candidate);
    if (!parsed.success) return;
    const spec = parsed.data as unknown as FieldSpec;
    // 2026-12-10 (asksOpenly): a text or number rule whose box is a text area is read as a one-line box first; it is
    // planned as a text area only where that reading leaves its question open. Its maxlength is kept either way.
    const byBox = spec.kind === 'textarea' && !TEXTAREA_TYPES.has(text(draft.rule.type).toLowerCase());
    const asText: FieldSpec | null = byBox ? { ...spec, kind: 'text' } : null;
    planned.push({ spec: asText !== null && !asksOpenly(asText) && !describesRole(asText) ? asText : spec,
      rule: draft.rule, block: draft.block });
  });
  return planned;
}

/** A code: two or three capitals ("TX", "CO", "USA"). */
const CODE = /^[A-Z]{2,3}$/;

/**
 * 2026-12-17 (the owner: "If state value is 2 letter(e.g. TX, CO, ...), should be converted to that style"): the one
 * query the filler types into a search (it types one), of the planner's candidate answers in order ("Texas", "TX"): the
 * first written as the options the list drew are, codes where every one of them is a code, else the first that is no
 * code; the first of all where the list drew none, or none is in its style.
 */
export function queryInStyle(queries: readonly string[], options: readonly string[]): string | undefined {
  const drawn = options.map((option) => option.trim()).filter((option) => option !== '');
  if (drawn.length >= 2) {
    const codes = drawn.every((option) => CODE.test(option));
    const styled = queries.find((query) => CODE.test(query.trim()) === codes);
    if (styled !== undefined) return styled;
  }
  return queries[0];
}

/** A planned write as the value the reference's filler expects: the rule's own option texts for a choice. */
export function valueOfWrite(write: WriteValue, rule: EngineRule): unknown {
  const options = optionsOf(rule);
  switch (write.kind) {
    case 'text':
      return write.text;
    case 'option': {
      const chosen = options[write.index] ?? write.cleanLabel;
      // A Yes/No pair of boxes (isYesNoPair) is answered as its boxes always were: the one box's text, in a list.
      return text(rule.type).toLowerCase() === 'checkbox' ? [chosen] : chosen;
    }
    case 'options':
      return write.indices.map((index, at) => options[index] ?? write.cleanLabels[at] ?? '').filter((label) => label !== '');
    case 'query':
      return queryInStyle(write.queries, options) ?? '';
    case 'check':
      // A box on its own is ticked by "Yes" (the reference's convention: its fillers read yes/true, and the shared
      // single-box fill also its label); a group's box by its option's label.
      return options.length === 0 ? ['Yes'] : [options[0]!];
    case 'date':
      return write.iso;
    case 'file':
      return undefined;
  }
}

function sleep(timers: Timers, ms: number): Promise<void> {
  return new Promise((resolve) => {
    timers.after(ms, resolve);
  });
}

/** A date the planner wrote as text (MM/YYYY, M/D/YYYY), as the reference's fillers read dates: year first
 *  (YYYY-MM, YYYY-MM-DD; contents/methods/answer.js parseDateParts). A day-and-month date is read only for a field the
 *  planner placed as a date; any other text is unchanged. */
export function yearFirst(value: unknown, dateField: boolean): unknown {
  if (typeof value !== 'string') return value;
  const pad = (part: string) => part.padStart(2, '0');
  const monthYear = /^\s*(0?[1-9]|1[0-2])\s*[/.-]\s*(\d{4})\s*$/.exec(value);
  if (monthYear !== null) return `${monthYear[2]}-${pad(monthYear[1]!)}`;
  const full = /^\s*(0?[1-9]|1[0-2])\s*[/.-]\s*(0?[1-9]|[12]\d|3[01])\s*[/.-]\s*(\d{4})\s*$/.exec(value);
  if (full !== null && dateField) return `${full[3]}-${pad(full[1]!)}-${pad(full[2]!)}`;
  return value;
}

/** Whether a planned row's category is a date (a start or end date, a date of birth or signature, an availability). */
const isDateCategory = (category: string | undefined) => category !== undefined
  && /date$|\.dob$|availab/i.test(category);

/** The parts of an education or employment entry a child field's label can name (shared/engine-rows.ts
 *  entryCategoryOf), by the record's own names (structured.ts educationRecord, employmentRecord). */
const ENTRY_PARTS: Readonly<Partial<Record<FieldCategory, string>>> = {
  'education.school': 'School', 'education.degree': 'Degree', 'education.field': 'Discipline', 'education.gpa': 'GPA',
  'experience.title': 'Job Title', 'experience.company': 'Company', 'experience.location': 'Location',
  'experience.description': 'Description',
};

/** 2026-12-11 (the owner: "Company website on every role"): an employment entry's employer details a child field's
 *  label can name (shared/engine-rows.ts entryCategoryOf), as the profile holds them; may-we-contact as "Yes" or "No". */
const EMPLOYER_DETAIL_PARTS: Readonly<Partial<Record<FieldCategory, (entry: ExperienceEntry) => string | undefined>>> = {
  'experience.website': (entry) => entry.website,
  'experience.phone': (entry) => entry.phone,
  'experience.supervisorName': (entry) => entry.supervisor?.name,
  'experience.supervisorTitle': (entry) => entry.supervisor?.title,
  'experience.supervisorPhone': (entry) => entry.supervisor?.phone,
  'experience.supervisorEmail': (entry) => entry.supervisor?.email,
  'experience.mayContact': (entry) => (entry.mayContact === undefined ? undefined : entry.mayContact ? 'Yes' : 'No'),
  'experience.reasonForLeaving': (entry) => entry.reasonForLeaving,
  // 2026-12-15: the role's street address (an employment row's "Address Line 1"); absent, the field is the person's.
  'experience.address': (entry) => entry.address,
};

/** A job's place part as the profile holds it: typed as `text`, chosen as the first of `choices` a list offers. */
interface PlacePart {
  text: string;
  choices: string[];
}

/** 2026-12-11 (the owner's Paylocity report: a job's Address Line 1 and 2, County and Zip Code each written with its
 *  whole location, "Issaquah, WA"): a job's City, State or Country is its place's own part, as the planner answers it
 *  (core/resolver/values.ts entryPlaceValue: the state typed by its code, else its name; the country by its name), never
 *  the whole place; its street, county or postal code is none (shared/engine-rows.ts entryCategoryOf). */
const PLACE_PARTS: Readonly<Partial<Record<FieldCategory, (entry: ExperienceEntry, countryName: CountryName) =>
  PlacePart | undefined>>> = {
  'experience.city': (entry) => {
    const city = entry.location?.city?.trim() ?? '';
    return city === '' ? undefined : { text: city, choices: [city] };
  },
  'experience.region': (entry) => {
    const region = entry.location?.region;
    if (region === undefined) return undefined;
    const code = region.code?.trim() ?? '';
    const name = region.name.trim();
    return code === '' && name === '' ? undefined : { text: code || name, choices: [name, code] };
  },
  'experience.country': (entry, countryName) => {
    const alpha2 = entry.location?.country?.trim() ?? '';
    if (alpha2 === '') return undefined;
    const name = countryName(alpha2);
    return { text: name || alpha2, choices: [name, alpha2] };
  },
};

/** The part of the profile's entry a child field's label names (a text, or the option most like it), else undefined:
 *  never for a checkbox or a date, which the fillers read from the record's own names. */
function entryPartOf(kind: 'education' | 'experience', rule: EngineRule, profile: Profile, index: number,
  countryName: CountryName): unknown {
  if (/checkbox|radio|date|month|year/i.test(text(rule.type))) return undefined;
  const category = entryCategoryOf(kind, text(rule.label));
  const detail = kind === 'experience' ? EMPLOYER_DETAIL_PARTS[category] : undefined;
  const place = kind === 'experience' ? PLACE_PARTS[category] : undefined;
  const name = ENTRY_PARTS[category];
  if (name === undefined && detail === undefined && place === undefined) return undefined;
  const entry = kind === 'education' ? profile.education[index] : profile.experience[index];
  if (entry === undefined) return undefined;
  const options = Array.isArray(rule.options) ? rule.options.filter((option): option is string => typeof option === 'string') : [];
  if (place !== undefined) {
    const part = place(entry as ExperienceEntry, countryName);
    if (part === undefined) return undefined;
    if (options.length === 0) return part.text;
    for (const choice of part.choices) {
      const best = choice === '' ? null : bestOption(choice, options);
      if (best !== null) return best;
    }
    return undefined;
  }
  const record = kind === 'education' ? educationRecord(entry as Profile['education'][number])
    : employmentRecord(entry as Profile['experience'][number]);
  const value = detail !== undefined ? detail(entry as ExperienceEntry) : record[name!];
  if (typeof value !== 'string' || value === '') return undefined;
  return options.length === 0 ? value : bestOption(value, options) ?? undefined;
}

/** "<title> pay basis": a salary block's pay basis as the engine labels it (engine/src/sites/adp-workforcenow/salary.ts
 *  getAdpSalaryControls), and as TailorIT's ADP adapter names the same group (labelSuffix). */
const PAY_BASIS_LABEL = /^(.+?)\s+pay\s+basis$/i;
/** The kinds an amount box is planned as. */
const AMOUNT_KINDS: ReadonlySet<FieldKind> = new Set<FieldKind>(['text', 'textarea']);

/** A salary block: its pay basis, its amount (the rule labelled with the block's title), and its other choices (the
 *  currency, "<title> - Select currency type"). */
interface PayBlock {
  basis: Planned;
  amount: Planned;
  parts: Planned[];
}

/** The salary blocks among the planned fields (PayBlock). */
function payBlocksOf(planned: readonly Planned[]): PayBlock[] {
  const labelOf = (entry: Planned) => text(entry.rule.label).replace(/\s+/g, ' ').trim().toLowerCase();
  const blocks: PayBlock[] = [];
  for (const basis of planned) {
    if (basis.block !== null || basis.spec.kind !== 'radio') continue;
    const title = PAY_BASIS_LABEL.exec(labelOf(basis))?.[1]?.trim();
    if (title === undefined || title === '') continue;
    const others = planned.filter((entry) => entry !== basis && entry.block === null);
    const amounts = others.filter((entry) => AMOUNT_KINDS.has(entry.spec.kind) && labelOf(entry) === title);
    if (amounts.length !== 1) continue;
    const parts = others.filter((entry) => labelOf(entry).startsWith(`${title} - `) && /\bcurrency\b/.test(labelOf(entry)));
    blocks.push({ basis, amount: amounts[0]!, parts });
  }
  return blocks;
}

/** The option a pay basis takes: the planner's choice, else D6's last resort, the yearly option ("Annually"); null where
 *  it offers none. */
function basisChoiceOf(basis: Planned, write: unknown): { label: string; write: WriteValue } | null {
  const options = optionsOf(basis.rule);
  const planned = write as WriteValue | undefined;
  if (planned?.kind === 'option') {
    const label = options[planned.index] ?? planned.cleanLabel;
    if (label.trim() !== '') return { label, write: planned };
  }
  const yearly = options.findIndex((option) => periodOfOption(option) === 'year');
  if (yearly < 0) return null;
  const label = options[yearly]!;
  return { label, write: { kind: 'option', index: yearly, cleanLabel: label } };
}

/** A one-line box's answer on one line (a text area keeps its lines): its line breaks, which the box would drop, are
 *  spaces. 2026-12-10 (asksOpenly): by the box itself, so a text area planned as a one-line box (Workday's "Role
 *  Description" in a work experience block, the profile's description) keeps its lines. */
function oneLine(value: unknown, kind: FieldKind, rule: EngineRule): unknown {
  return kind === 'text' && text(rule.inputType) !== 'textarea' && typeof value === 'string' && /[\r\n]/.test(value)
    ? value.replace(/\s*[\r\n]+\s*/g, ' ').trim() : value;
}

/** One plan/request over `entries` (the frame's whole scan of them, each planned; 2026-12-15 (review): or, the scan
 *  the same, only the keys in `only`): their writes and rows noted in `values` and `categories` (2026-12-17: and each
 *  row's reason in `reasons`, when given); answers the keys it awaits. */
async function planEntries(deps: AnswererDeps, run: AnswerRun, entries: readonly Planned[],
  values: Map<FieldKey, unknown>, categories: Map<string, string>, only?: ReadonlySet<string>,
  reasons?: Map<string, string>): Promise<string[]> {
  const specs = entries.map((entry) => entry.spec);
  const keys = specs.map((spec) => spec.key).filter((key) => only === undefined || only.has(key));
  const repeatables = (['education', 'experience'] as const).flatMap((kind) => {
    const blocks = [...new Set(entries.filter((entry) => entry.block?.kind === kind).map((entry) => entry.block!.index))];
    return blocks.length === 0 ? [] : [{ kind, entries: blocks.sort((a, b) => a - b) }];
  });
  run.passes += 1;
  const message = { v: 1 as const, type: 'plan/request' as const, runId: run.runId, pass: run.passes,
    specs: specs as unknown as PlanRequest['specs'], planKeys: keys as unknown as PlanRequest['planKeys'],
    canaries: [], notices: [], ...(repeatables.length > 0 ? { repeatables } : {}),
    ...(run.noAi === true ? { noAi: true as const } : {}) };
  const first = await deps.planner.request(message, run.from);
  if (!first.ok) {
    log('engine.plan-refused');
    throw new Error(`plan_${first.error}`);
  }
  for (const write of first.data.writes) values.set(write.key as FieldKey, write.value);
  for (const row of first.data.results ?? []) {
    if (row.key === undefined) continue;
    categories.set(row.key, row.category);
    reasons?.set(row.key, row.reason);
  }
  noteGuesses(run, first.data.results);
  return first.data.awaiting;
}

/** The search boxes' rule types (kindOf: a combobox where the filler drew options). */
const SEARCH_TYPES: ReadonlySet<string> = new Set(['search', 'ashby-search']);

/**
 * 2026-12-17 (the owner: "If state value is 2 letter(e.g. TX, CO, ...), should be converted to that style"): the search
 * boxes none of whose drawn options is the profile's value (no-match: a list that drew only its first codes, the
 * person's state past them), planned once more as lists read in part (FieldSpec.optionsPartial), so the planner
 * searches them with the value's candidate answers (core/plan/frame.ts searchInstead), and the filler types the one in
 * the drawn options' style (queryInStyle: "TX" among codes). Never a box the planner answered, or left for any other
 * reason.
 */
async function searchUnmatched(deps: AnswererDeps, run: AnswerRun, planned: readonly Planned[],
  values: Map<FieldKey, unknown>, categories: Map<string, string>, reasons: Map<string, string>): Promise<void> {
  const unmatched = planned.filter((entry) => entry.spec.kind === 'combobox'
    && SEARCH_TYPES.has(text(entry.rule.type).toLowerCase()) && !values.has(entry.spec.key)
    && reasons.get(entry.spec.key) === 'no-match');
  if (unmatched.length === 0) return;
  log('engine.search-unmatched', { boxes: unmatched.length });
  try {
    await planEntries(deps, run, unmatched.map((entry) => ({ ...entry, spec: { ...entry.spec, optionsPartial: true } })),
      values, categories, undefined, reasons);
  } catch {
    // Refused (planEntries logged it): the boxes stay as they were, unanswered.
  }
}

/** The answer to one getGptResults: `{ fill_data_list, profile_data }`, the reference backend's `result`. */
export async function answerRules(deps: AnswererDeps, run: AnswerRun, rules: readonly EngineRule[]):
  Promise<{ fill_data_list: Array<{ name: string; value: unknown }>; profile_data: Record<string, unknown>;
    fill_when?: PlatformFillChoices }> {
  const { profile } = run;
  const values = new Map<FieldKey, unknown>();
  const categories = new Map<string, string>();
  const reasons = new Map<string, string>();
  const presets = new Map<EngineRule, unknown>();
  // The reference's own conventions first (the phone's country code, its national and international forms).
  for (const rule of rules.slice(0, MAX_ENGINE_RULES)) {
    const preset = presetAnswer(rule, profile, deps.countryName);
    if (preset !== undefined) presets.set(rule, preset);
  }
  const planned = specsOf(rules.filter((rule) => !presets.has(rule)), profile, run.platform);
  // 2026-12-16 (review): what profile_data and the entry parts the planner left are read from (profileNow).
  let current = profile;
  if (planned.length > 0) {
    let awaiting: string[] = [];
    // 2026-12-09 (the owner's decision D6: "Pay basis (Annually/Hourly): the profile's period, else the posting's, else
    // Annually; the amount is written in that basis"): a salary block's pay basis is planned first, with the block's
    // currency (whose plan reads the person's pay, so the basis reads it too), and its amount then in the basis chosen:
    // "Pay basis: Hourly" among its facts, which the planner reads as the period the amount is asked in.
    const blocks = payBlocksOf(planned);
    const first = new Set(blocks.flatMap((block) => [block.basis, ...block.parts]));
    if (first.size > 0) {
      awaiting = await planEntries(deps, run, [...first], values, categories, undefined, reasons);
      for (const block of blocks) {
        const choice = basisChoiceOf(block.basis, values.get(block.basis.spec.key));
        if (choice === null) continue;
        values.set(block.basis.spec.key, choice.write);
        awaiting = awaiting.filter((key) => key !== block.basis.spec.key);
        const description = [`Pay basis: ${choice.label}`, block.amount.spec.description].filter((part) => part !== '');
        block.amount.spec = { ...block.amount.spec, description: description.join('\n').slice(0, 2000) };
      }
    }
    const rest = planned.filter((entry) => !first.has(entry));
    if (rest.length > 0) {
      awaiting = [...awaiting, ...await planEntries(deps, run, rest, values, categories, undefined, reasons)];
    }
    const started = deps.now();
    // 2026-12-15 (review): keys the run forgot while they waited (its resume changed: resume-choice.ts dropAnswers
    // dropped what the AI was asked with the old one, so the poll answers expired, or leaves a key out with no write
    // and no row) are planned once more, as the content loop asks such fields again (content/loop.ts requeue): in their
    // own request's scan, those keys alone, once per getGptResults and within ANSWER_WAIT_MS. Before, the wait gave up
    // on them and the fields stayed empty.
    let replanned = false;
    while (awaiting.length > 0 && deps.now() - started < ANSWER_WAIT_MS) {
      await sleep(deps.timers, ANSWER_POLL_MS);
      const asked = awaiting;
      const polled = await deps.planner.poll({ v: 1, type: 'plan/poll', runId: run.runId,
        keys: asked as unknown as PlanPoll['keys'] }, run.from);
      const mayReplan = !replanned && deps.now() - started < ANSWER_WAIT_MS;
      if (!polled.ok && (polled.error !== 'expired' || !mayReplan)) break;
      const heard = new Set<string>();
      awaiting = [];
      if (polled.ok) {
        for (const write of polled.data.writes) values.set(write.key as FieldKey, write.value);
        for (const row of polled.data.results ?? []) if (row.key !== undefined) categories.set(row.key, row.category);
        noteGuesses(run, polled.data.results);
        awaiting = polled.data.awaiting;
        for (const key of [...awaiting, ...polled.data.writes.map((write) => write.key),
          ...(polled.data.results ?? []).map((row) => row.key)]) if (key !== undefined) heard.add(key);
      }
      const forgotten = new Set(asked.filter((key) => !heard.has(key)));
      if (forgotten.size === 0 || !mayReplan) continue;
      replanned = true;
      // 2026-12-16 (review): how many keys, and whether the poll answered expired (never a key or a value).
      log('engine.answers-replanned', { keys: forgotten.size, expired: !polled.ok });
      try {
        for (const scan of [[...first], rest]) {
          if (!scan.some((entry) => forgotten.has(entry.spec.key))) continue;
          awaiting = [...awaiting, ...await planEntries(deps, run, scan, values, categories, forgotten, reasons)];
        }
      } catch {
        // Refused (planEntries logged it): what is in so far is answered.
        break;
      }
    }
    if (awaiting.length > 0) log('engine.answers-timed-out', { left: awaiting.length });
    await searchUnmatched(deps, run, planned, values, categories, reasons);
    // 2026-12-16 (review): the run's resume read again now the planner answered. Its profile was built as the request
    // began (service.ts), so after a Change during the wait profile_data (the skills, each Employment Description) and
    // the entry parts the planner left were still the old resume's, beside the re-plan's answers from the new one;
    // now they are the new resume's, and a role it lacks gets no description.
    if (deps.profileNow !== undefined) current = await deps.profileNow();
  }

  const fillDataList: Array<{ name: string; value: unknown }> = [];
  for (const [rule, value] of presets) fillDataList.push({ name: text(rule.label), value });
  // 2026-12-16 (§64): no skills, or no role's description, where the person's Advanced settings leave them to them.
  const choices = deps.fillChoices ?? null;
  current = fillChoicesProfile(current, choices);
  const profileData = baseProfileData(current, deps.countryName);
  const education = profileData.Education as Array<Record<string, unknown>>;
  const employment = profileData.Employment as Array<Record<string, unknown>>;
  for (const entry of planned) {
    const write = values.get(entry.spec.key);
    if (write === undefined) {
      // An education or employment field the planner left unanswered whose label still names a part of the entry
      // ("Institute / School", "Occupation / Title"): that part, as the reference's backend answered every such field.
      if (entry.block !== null) {
        const records = entry.block.kind === 'education' ? education : employment;
        const record = records[entry.block.index];
        const part = record === undefined ? undefined
          : entryPartOf(entry.block.kind, entry.rule, current, entry.block.index, deps.countryName);
        if (record !== undefined && part !== undefined) putKey(record, text(entry.rule.label), part);
      }
      continue;
    }
    const raw = yearFirst(valueOfWrite(write as WriteValue, entry.rule), isDateCategory(categories.get(entry.spec.key)));
    // 2026-12-09 (the owner's decision on AI answers, D3): a one-line box's answer on one line.
    const value = oneLine(formatAnswer(entry.rule, raw, current, deps.countryName), entry.spec.kind, entry.rule);
    if (value === undefined || value === '' || (Array.isArray(value) && value.length === 0)) continue;
    // 2026-12-11 (the owner's Ashby report): a number box takes a number or nothing, never words it cannot parse.
    const format = entry.spec.constraints.format;
    if (format !== undefined && NUMBER_FORMATS.has(format) && !(typeof value === 'number'
      || (typeof value === 'string' && PLAIN_NUMBER.test(value.trim())))) {
      log('engine.answer-not-a-number');
      continue;
    }
    if (entry.block === null) {
      fillDataList.push({ name: text(entry.rule.label), value });
      continue;
    }
    const records = entry.block.kind === 'education' ? education : employment;
    const record = records[entry.block.index];
    if (record !== undefined) putKey(record, text(entry.rule.label), value);
  }
  log('engine.answered', { rules: rules.length, values: fillDataList.length });
  return { fill_data_list: fillDataList, profile_data: profileData,
    ...(choices === null ? {} : { fill_when: { skills: choices.skills, descriptions: choices.descriptions } }) };
}
