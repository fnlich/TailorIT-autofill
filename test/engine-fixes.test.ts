/*
 * TailorIT's fixes to the reference's fillers, each in the function it changes (engine/src; until v4.0 the engine's
 * build made the first two as it bundled the vendored files; engine/README.md "Changes since v4.0" lists the others).
 * Each function is read from its file and run with what it calls stood in for, or, where it reads nothing but its
 * module's plain data, imported. The DOM ones are src/adapters/adp/engine-wfn.browser.test.ts's.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it, vi } from 'vitest';

const SRC = fileURLToPath(new URL('../engine/src', import.meta.url));
const ANSWER = 'fill/methods/answer.ts';
const PAYLOCITY = 'sites/paylocity/operations.ts';
const ADP_OPERATIONS = 'sites/adp-workforcenow/operations.ts';
const ADP_FILLER = 'sites/adp-workforcenow/index.ts';
const ADP_NATIVE_ADDRESS = 'sites/adp-workforcenow/native-address.ts';
const INPUT = 'fill/crawler/utils/input.ts';
/** The engine's constants module for ADP Workforce Now: plain data. */
const ADP_CONSTANTS = '../engine/src/constants/sites/adp-workforcenow.ts';
/** The engine's constants module for the fill methods: plain data, loaded as the bundle loads it. */
const METHOD_CONSTANTS = '../engine/src/constants/fill/methods.ts';
/** The engine's constants module for the driver: plain data. */
const DRIVER_CONSTANTS = '../engine/src/constants/driver.ts';
const JOBSCORE_FILLER = 'sites/jobscore/index.ts';
const JOBSCORE_OPERATIONS = 'sites/jobscore/operations.ts';
/** The reference's background handler for JobScore's résumé import: it imports nothing, and reads `chrome` when called. */
const JOBSCORE_FLOW = '../engine/src/background/handlers/jobscoreResumeFlow.ts';
/** Engine modules that read nothing but plain data (page scripts the tools' typecheck does not read). */
const EMAIL_ENTRY = '../engine/src/sites/icims/email-entry.ts';
const JOB_COUNTRY = '../engine/src/sites/adp-workforcenow/job-country.ts';
/** 2026-12-10: Meta Careers' city choice (plain data, and Chrome's only inside the handler's own function). */
const META_RESOLVE = '../engine/src/background/meta-careers-location-resolve.ts';
const META_HANDLER = '../engine/src/background/handlers/resolveCapturedMetaCareersLocation.ts';
const STREAM_CONFIG = '../engine/src/core/autofill-stream-config.ts';
const STREAM_READ = 'fill/methods/autofill-stream-config.ts';
/** 2026-12-11: what a fill asks of its cover letter. */
const COVER_LETTER = 'fill/methods/cover-letter.ts';

/** The function `head` starts in `file` (up to the next top-level function), as JavaScript, given `scope` as the names
 *  it reads from its module. */
function functionOf<T>(file: string, head: string, scope: Record<string, unknown>): T {
  const source = readFileSync(join(SRC, file), 'utf8');
  const start = source.indexOf(head);
  expect(start).toBeGreaterThanOrEqual(0);
  const rest = source.slice(start + head.length).search(/\n(?:export )?(?:async )?function /);
  const text = source.slice(start, rest < 0 ? undefined : start + head.length + rest);
  const js = ts.transpileModule(text, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  const name = /function ([\w$]+)\(/.exec(head)?.[1] ?? '';
  return new Function(...Object.keys(scope), `${js}\nreturn ${name};`)(...Object.values(scope)) as T;
}

/** The method `head` starts in `file`'s class (its body, braces counted), as a function of the same name (an async one
 *  for an async method), given `scope` as the names it reads from its module. */
function methodOf<T>(file: string, head: string, scope: Record<string, unknown>): T {
  const source = readFileSync(join(SRC, file), 'utf8');
  const start = source.indexOf(head);
  expect(start).toBeGreaterThanOrEqual(0);
  let depth = 0;
  let end = source.indexOf('{', start);
  for (; end < source.length; end += 1) {
    if (source[end] === '{') depth += 1;
    else if (source[end] === '}' && --depth === 0) break;
  }
  const method = source.slice(start, end + 1).trim();
  const text = method.startsWith('async ') ? `async function ${method.slice('async '.length)}` : `function ${method}`;
  const js = ts.transpileModule(text, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  const name = /function ([\w$]+)\(/.exec(text)?.[1] ?? '';
  return new Function(...Object.keys(scope), `${js}\nreturn ${name};`)(...Object.values(scope)) as T;
}

/** fill/methods/answer.ts serializeRuleForRequest, with lodash's omit and the reference's helpers stood in for. */
async function serializeRule(): Promise<(rule: Record<string, unknown>) => Record<string, unknown>> {
  const { REQUEST_OMITTED_RULE_KEYS, TEXT_INPUT_TYPE_REGEX } = await import(/* @vite-ignore */ METHOD_CONSTANTS) as
    { REQUEST_OMITTED_RULE_KEYS: string[]; TEXT_INPUT_TYPE_REGEX: RegExp };
  const omit = (rule: Record<string, unknown>, ...keys: string[]) => Object.fromEntries(Object.entries(rule)
    .filter(([key]) => !keys.includes(key)));
  return functionOf(ANSWER, 'function serializeRuleForRequest(', { omit, REQUEST_OMITTED_RULE_KEYS,
    TEXT_INPUT_TYPE_REGEX, isNumberInputRule: () => false, formatFieldLabelForDisplay: (label: string) => label,
    withCheckboxTitleOption: (rule: unknown) => rule });
}

/** sites/paylocity/operations.ts typeCharacters, run with the reference's delay answered at once. */
function typeCharacters(): (input: object, text: string, initial?: string) => Promise<void> {
  return functionOf(PAYLOCITY, 'async function typeCharacters(', { delay: async () => undefined,
    KeyboardEvent: class { constructor(readonly type: string) {} } });
}

/** A box of `type` that records each value written to it and each key event. */
function box(type: string) {
  const writes: string[] = [];
  const keys: string[] = [];
  return { writes, keys, input: { type, set value(text: string) { writes.push(text); },
    dispatchEvent: (event: { type: string }) => void keys.push(event.type) } };
}

describe("TailorIT's fixes to the reference's fillers", () => {
  // 2026-12-08 (the owner's "can you make all select box work?"; UltiPro's radio groups, sent as checkbox rules).
  it("says in the request's copy of a rule when its boxes are radio buttons", async () => {
    const serialize = await serializeRule();
    const radios = [{ type: 'radio' }, { type: 'radio' }, { type: 'radio' }];
    expect(serialize({ type: 'checkbox', label: 'Highest level of education', options: ['A', 'B', 'C'],
      $checkboxs: radios })).toEqual({ type: 'checkbox', label: 'Highest level of education', options: ['A', 'B', 'C'],
      inputType: 'radio' });
    // Real boxes, a lone radio button, and a rule with no boxes say nothing.
    for (const $checkboxs of [[{ type: 'checkbox' }, { type: 'checkbox' }], [{ type: 'radio' }, { type: 'checkbox' }],
      [{ type: 'radio' }], undefined]) {
      expect(serialize({ type: 'checkbox', label: 'Q', options: ['A', 'B'], $checkboxs })).not.toHaveProperty('inputType');
    }
  });

  // 2026-12-07 (the owner's error page: 'The specified value "2" does not conform to the required format,
  // "yyyy-MM-dd"', from Paylocity's Available to Start).
  it("writes Paylocity's typed date to a date box whole, with every keystroke still sent", async () => {
    const type = typeCharacters();
    for (const kind of ['date', 'month', 'week', 'time', 'datetime-local']) {
      const date = box(kind);
      await type(date.input, '2026-12-14');
      expect(date.writes).toEqual(['2026-12-14']);
      expect(date.keys).toHaveLength(20);
    }
    // A text box still gets each part, as the reference typed it.
    const text = box('text');
    await type(text.input, '2026');
    expect(text.writes).toEqual(['2', '20', '202', '2026']);
    expect(text.keys).toHaveLength(8);
  });
});

/** An email box as iCIMS's gate draws it: what is written into it, and its value. */
function emailBox(value = '', options: { disabled?: boolean } = {}) {
  const writes: string[] = [];
  const input = { value, disabled: options.disabled === true, readOnly: false, type: 'email' };
  const writeValue = async (target: typeof input, text: string) => {
    writes.push(text);
    target.value = text;
  };
  return { input, writes, writeValue };
}

interface EmailEntry {
  fillIcimsEmailEntry(options: { root: object; info: unknown; isVisible: () => boolean;
    writeValue: (input: unknown, text: string) => Promise<void> }): Promise<{ filled: boolean } | null>;
  fillIcimsProfileContactEmail(options: { rule: object; info: unknown;
    writeValue: (input: unknown, text: string) => Promise<void> }): Promise<{ filled: boolean } | null>;
}

describe("TailorIT's changes to the reference's fillers since v4.0 (engine/README.md)", () => {
  // 2026-12-09 (the owner's decision on AI answers: "Never more characters than the box allows"; ai-length FX7).
  it("keeps a text box's own maxlength in the request's copy, and says when the box is a text area", async () => {
    const serialize = await serializeRule();
    expect(serialize({ type: 'text', label: 'Anything else?', $input: { tagName: 'TEXTAREA', maxLength: 3500 } }))
      .toEqual({ type: 'text', label: 'Anything else?', maxLength: 3500, inputType: 'textarea' });
    expect(serialize({ type: 'text', label: 'City', $input: { tagName: 'INPUT', type: 'text', maxLength: 80 } }))
      .toEqual({ type: 'text', label: 'City', maxLength: 80 });
    // No maxlength (-1), a box of no text kind, or no box: nothing more.
    expect(serialize({ type: 'text', label: 'Why us?', $input: { tagName: 'TEXTAREA', maxLength: -1 } }))
      .toEqual({ type: 'text', label: 'Why us?', inputType: 'textarea' });
    // A rich text editor takes lines too.
    expect(serialize({ type: 'text', label: 'Cover note', $input: { tagName: 'DIV', isContentEditable: true } }))
      .toEqual({ type: 'text', label: 'Cover note', inputType: 'textarea' });
    expect(serialize({ type: 'text', label: 'Summary', $input: { tagName: 'DIV',
      getAttribute: (name: string) => (name === 'aria-multiline' ? 'true' : null) } }))
      .toEqual({ type: 'text', label: 'Summary', inputType: 'textarea' });
    for (const $input of [{ tagName: 'INPUT', type: 'number', maxLength: -1 }, { tagName: 'INPUT', type: 'checkbox',
      maxLength: 5 }, { tagName: 'DIV' }, undefined]) {
      expect(serialize({ type: 'text', label: 'Q', $input })).toEqual({ type: 'text', label: 'Q' });
    }
    // A group of radio buttons still says so.
    expect(serialize({ type: 'checkbox', label: 'Q', options: ['A', 'B'], $checkboxs: [{ type: 'radio' }, { type: 'radio' }],
      $input: { tagName: 'TEXTAREA', maxLength: 10 } })).toEqual({ type: 'checkbox', label: 'Q', options: ['A', 'B'],
      inputType: 'radio', maxLength: 10 });
  });

  // 2026-12-09 (password FX1, iCIMS FX4: the gate's email was emptied by the engine's own run).
  it("never empties iCIMS's gate email, never writes it again unchanged, and still writes the job site's email",
    async () => {
      const { fillIcimsEmailEntry } = await import(/* @vite-ignore */ EMAIL_ENTRY) as EmailEntry;
      const fill = async (box: ReturnType<typeof emailBox>, info: unknown) => fillIcimsEmailEntry({
        root: { querySelectorAll: () => [box.input] }, info, isVisible: () => true,
        writeValue: box.writeValue as (input: unknown, text: string) => Promise<void> });
      // No registration email: the typed email stays, and reads filled; an empty box stays empty, missed.
      const typed = emailBox('alex@example.com');
      expect(await fill(typed, { regenerationEmail: '' })).toMatchObject({ filled: true });
      expect(await fill(typed, {})).toMatchObject({ filled: true });
      expect([typed.writes, typed.input.value]).toEqual([[], 'alex@example.com']);
      const empty = emailBox();
      expect(await fill(empty, null)).toMatchObject({ filled: false });
      expect(empty.writes).toEqual([]);
      // The job site's email: written where the box holds another, once.
      const other = emailBox('old@example.com');
      expect(await fill(other, { regenerationEmail: ' signup@example.com ' })).toMatchObject({ filled: true });
      expect(await fill(other, { regenerationEmail: 'signup@example.com' })).toMatchObject({ filled: true });
      expect(other.writes).toEqual(['signup@example.com']);
      // A box that cannot be written is left, and is missed where it holds another email.
      const locked = emailBox('old@example.com', { disabled: true });
      expect(await fill(locked, { regenerationEmail: 'signup@example.com' })).toMatchObject({ filled: false });
      expect(locked.writes).toEqual([]);
    });

  it("never empties iCIMS's profile contact email either", async () => {
    const { fillIcimsProfileContactEmail } = await import(/* @vite-ignore */ EMAIL_ENTRY) as EmailEntry;
    const fill = async (box: ReturnType<typeof emailBox>, email: string) => fillIcimsProfileContactEmail({
      rule: { label: 'Email', $input: { ...box.input, id: 'PersonProfileFields.Email',
        closest: (css: string) => (css === 'form#profileForm' ? {} : null) } },
      info: { personalInfo: { email } }, writeValue: box.writeValue as (input: unknown, text: string) => Promise<void> });
    const typed = emailBox('alex@example.com');
    expect(await fill(typed, '')).toMatchObject({ filled: true });
    expect(typed.writes).toEqual([]);
  });

  // 2026-12-09 (the owner: "currency type is not applied automatically on adp ... fix it too").
  it("tells ADP's salary currency the requisition's posted country, as it tells the work-authorization questions",
    async () => {
      const { needsAdpJobCountry, addAdpJobCountryContext } = await import(/* @vite-ignore */ JOB_COUNTRY) as {
        needsAdpJobCountry(rule: object): boolean; addAdpJobCountryContext(rules: object[], country: object | null): object[] };
      const currency = { type: 'select', label: 'What is your desired salary? - Select currency type', options: ['A'] };
      const twin = { type: 'select', label: 'Desired salary - Select currency type [question_currency_type_8]' };
      const authorization = { type: 'radio-group',
        label: 'Are you legally authorized to work in the country where this job is located?' };
      for (const rule of [currency, twin, authorization]) expect(needsAdpJobCountry(rule), rule.label).toBe(true);
      for (const rule of [{ type: 'select', label: 'How did you learn about this position?' },
        { type: 'text', label: 'What is your desired salary?' }, { type: 'text', label: 'Select currency type' }]) {
        expect(needsAdpJobCountry(rule), rule.label).toBe(false);
      }
      const [withCountry, other] = addAdpJobCountryContext([currency, { type: 'text', label: 'First Name' }],
        { code: 'US', name: 'United States' });
      expect(withCountry).toMatchObject({ description:
        "Target job country: United States (US), from this ADP requisition's posted location." });
      expect(other).not.toHaveProperty('description');
    });

  // 2026-12-09 (the same): a currency ADP shows is kept only where it is the answer's.
  it("replaces a currency ADP shows that is not the answer's, and keeps one that is", async () => {
    const shown = 'United States Dollar ( USD )';
    const run = async (answer: unknown) => {
      const selected: unknown[] = [];
      const currency = { tagName: 'SDF-SELECT-SIMPLE', closest: () => ({}) };
      const isMatched = (a: unknown, b: unknown) => typeof a === 'string' && typeof b === 'string'
        && a.replace(/\W+/g, ' ').trim().toLowerCase() === b.replace(/\W+/g, ' ').trim().toLowerCase();
      const isSameAdpCurrency = functionOf<(shown: string, answer: string) => boolean>(ADP_OPERATIONS,
        'function isSameAdpCurrency(', { isMatched, currencyCodesOf: (text: string) =>
          new Set(String(text).match(/\b[A-Z]{3}\b/g) ?? []) });
      const fill = functionOf<(element: object, answer: unknown) => Promise<unknown>>(ADP_OPERATIONS,
        'async function fillCustomSelectField(', { normalizeText: (text: string) => text.trim().toLowerCase(),
          getMultiSelectValueContainer: () => null, getAdpSalaryControls: () => ({ currency }),
          readAdpSalaryCurrency: () => shown, isEnabledElement: () => true, isSameAdpCurrency, isMatched,
          selectDropdownOption: async (_element: unknown, value: unknown) => {
            selected.push(value);
            return true;
          } });
      return { result: await fill(currency, answer), selected };
    };
    expect(await run(['Euro Member Countries ( EUR )'])).toEqual({ result: true,
      selected: ['Euro Member Countries ( EUR )'] });
    // The answer's own currency, in its words or by its code: kept, the list never opened.
    expect(await run([shown])).toEqual({ result: true, selected: [] });
    expect(await run(['USD'])).toEqual({ result: true, selected: [] });
  });

  // 2026-12-09 (the owner: "And if I select this selectbox, full name input field is appeared. it should be applied
  // automatically too"): the self-attestation's box and the name box it draws go to the worker's answers.
  it("answers ADP's self-attestation box and its e-signature, and still leaves the Country to its own fill", () => {
    const getAnswerRules = methodOf<(rules: Array<{ label: string }>) => Array<{ label: string }>>(ADP_FILLER,
      '  getAnswerRules(rules) {', { isCountryRule: (rule: { label: string }) => rule.label === 'Country',
        isAdpWorkforceNowManualPersonalCheckboxRule: (rule: { label: string }) => rule.label === 'Preferred or chosen name',
        isAdpWorkforceNowSelfAttestationRule: () => true });
    const labels = ['Country', 'Self Attestation is required.', 'Please type your full name.', 'Preferred or chosen name',
      'First Name'];
    expect(getAnswerRules(labels.map((label) => ({ label }))).map((rule) => rule.label))
      .toEqual(['Self Attestation is required.', 'Please type your full name.', 'First Name']);
  });

  // 2026-12-09 (the owner's decision D6: "Pay basis (Annually/Hourly): the profile's period, else the posting's, else
  // Annually"): the reference clicked Annually before any rule was read; the pay basis is a rule the worker answers now.
  it("no longer clicks ADP's Annually before the rules are read", () => {
    for (const file of [ADP_FILLER, ADP_OPERATIONS]) {
      expect(readFileSync(join(SRC, file), 'utf8'), file).not.toMatch(/preselectDesiredSalaryControls/);
    }
  });

  // 2026-12-10 (the audit's S1-04, S4-02, S7-01): the reference imported the résumé in a tab it brought to the front and
  // went on with the application there; here nothing drives that tab and none may be brought forward (D2).
  it("leaves the résumé to the person where JobScore offers only its import, and fills the rest at once", async () => {
    const status = { fieldRequiredStatus: [] as Array<{ label: string; required: boolean }>, filledFields: [] as string[],
      missingFields: [] as string[] };
    const tracker = {
      fieldStatus: status,
      updateFieldRequiredStatus: (field: { label: string; required: boolean }) => {
        status.fieldRequiredStatus = [...status.fieldRequiredStatus.filter((each) => each.label !== field.label), field];
      },
      updateFilledProgress: (label: string) => {
        status.missingFields = status.missingFields.filter((each) => each !== label);
        status.filledFields = [...status.filledFields.filter((each) => each !== label), label];
      },
      updateMissedProgress: (label: string) => {
        status.filledFields = status.filledFields.filter((each) => each !== label);
        status.missingFields = [...status.missingFields.filter((each) => each !== label), label];
      },
      setFieldsRequiredStatus: (rules: Array<{ label: string; required?: boolean }>) => {
        status.fieldRequiredStatus = rules.map((rule) => ({ label: rule.label, required: rule.required === true }));
      },
    };
    const contact = { label: 'First Name', required: true, type: 'text',
      $input: { closest: (selector: string) => (selector === '.js-area-container.contact' ? {} : null) } };
    const done: string[] = [];
    const filler = {
      progressTracker: tracker,
      disableUploadResume: false,
      resumeInfo: { id: 'resume-1' },
      answer: {},
      currentRunCountryPrefilled: false,
      isRunningInJobScoreIframe: () => false,
      hasOFCCPIframe: () => false,
      initializeFillForm: async () => undefined,
      extractAndPrepareFormRules: async () => [contact],
      handleResumeUpload: async () => void done.push('handleResumeUpload'),
      fetchFormAnswers: async () => ({}),
      extractFormRules: async () => [contact],
      prepareCoverLetterRules: (rules: unknown) => rules,
      fillRegularFields: async (rules: Array<{ label: string }>) => void done.push(`fill ${rules.map((rule) => rule.label)}`),
      fillCoverLetterFields: async () => undefined,
      runComboQuestionAutofillIfNeeded: async (rules: unknown) => rules,
      executeSiteSpecificSteps: async () => undefined,
      finalizeFillForm: () => 'final progress',
    };
    const restoreResumeProgressAfterRulesUpdate = functionOf(JOBSCORE_OPERATIONS,
      'function restoreResumeProgressAfterRulesUpdate(', {});
    const doFillForm = methodOf<(this: typeof filler, fromAgent?: boolean) => Promise<unknown>>(JOBSCORE_FILLER,
      'async doFillForm(fromAgent = false) {', {
        // The page: no résumé attached, no file box, JobScore's import link alone (resume-flow.ts getJobScoreResumeEntry).
        consumeJobScoreImportedResume: () => null,
        resetFilledElementsForNewRun: () => undefined,
        hasJobScoreAttachedResume: () => false,
        getJobScoreResumeEntry: () => ({ href: 'https://careers.jobscore.com/apply_flow/resume_import/new' }),
        isResumeOnlyPage: () => false,
        restoreResumeProgressAfterRulesUpdate,
        FIELD_TYPE: { EDUCATION: 'education', EMPLOYMENT: 'employment' },
        partitionJobScoreContactRules: (rules: unknown[]) => ({ mainCountryRules: [], regularRules: rules }),
        orderJobScoreContactRules: (rules: unknown[]) => rules,
        extractRules: async () => [],
        getJobScoreLocationRetryRules: () => [],
        syncResumeFilledProgress: () => undefined,
      });
    expect(await doFillForm.call(filler)).toBe('final progress');
    // No import tab, no wait: the form's own fields are filled, and the résumé is a required field left to the person.
    expect(done).toEqual(['fill First Name']);
    expect(status.fieldRequiredStatus).toContainEqual({ label: 'Resume/CV', required: true });
    expect(status.missingFields).toEqual(['Resume/CV']);
    expect(status.filledFields).not.toContain('Resume/CV');
    expect(readFileSync(join(SRC, JOBSCORE_FILLER), 'utf8')).not.toMatch(/openJobScoreResumeFlow\(/);
  });

  // 2026-12-10 (the audit's S4-02): the reference's handler opened the import's tab in front, in the window last focused,
  // and never closed it.
  it("opens JobScore's import tab in the background, in its opener's window, and closes it with its flow", async () => {
    const JOB_ID = 'abcdefghijklmnopqrstuv';
    const stored = new Map<string, unknown>();
    const created: Array<Record<string, unknown>> = [];
    const removed: number[] = [];
    vi.stubGlobal('chrome', {
      runtime: { id: 'extension' },
      tabs: {
        create: async (options: Record<string, unknown>) => (created.push(options), { id: 70 + created.length }),
        get: async (tabId: number) => ({ id: tabId, windowId: 3 }),
        remove: async (tabId: number) => void removed.push(tabId),
      },
      storage: { session: {
        get: async (key: string) => ({ [key]: stored.get(key) }),
        set: async (entries: Record<string, unknown>) => {
          for (const [key, value] of Object.entries(entries)) stored.set(key, value);
        },
        remove: async (key: string) => void stored.delete(key),
      } },
    });
    try {
      const { default: handler } = await import(/* @vite-ignore */ JOBSCORE_FLOW) as
        { default: (req: unknown, res: { send(data: unknown): void }) => Promise<void> };
      const ask = async (body: Record<string, unknown>, tab: Record<string, unknown>) => {
        let answer: unknown;
        await handler({ body, sender: { id: 'extension', frameId: 0, tab, url:
          `https://careers.jobscore.com/apply_flow/standard_applications/apply?job_id=${JOB_ID}` } },
        { send: (data) => void (answer = data) });
        return answer as { ok: boolean };
      };
      const importUrl = `https://careers.jobscore.com/apply_flow/resume_import/new?from=unregistered_apply&job_id=${JOB_ID}`;
      expect(await ask({ action: 'open', url: importUrl, resumeInfo: {} }, { id: 5, windowId: 2 }))
        .toMatchObject({ ok: true });
      expect(created).toEqual([{ url: importUrl, active: false, openerTabId: 5, windowId: 2 }]);
      expect(await ask({ action: 'cancel' }, { id: 5, windowId: 2 })).toEqual({ ok: true });
      expect(removed).toEqual([71]);
      // A sender that names no window: the opener's own.
      await ask({ action: 'open', url: importUrl, resumeInfo: {} }, { id: 6 });
      expect(created[1]).toEqual({ url: importUrl, active: false, openerTabId: 6, windowId: 3 });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  // engine/README.md "Constants": "A constant value is defined once, in constants/, and imported where it is used."
  it('defines the constant values added since v4.0 in constants/, as they were, and nowhere else', async () => {
    const methods = await import(/* @vite-ignore */ METHOD_CONSTANTS) as Record<string, unknown>;
    const adp = await import(/* @vite-ignore */ ADP_CONSTANTS) as Record<string, unknown>;
    const driver = await import(/* @vite-ignore */ DRIVER_CONSTANTS) as Record<string, unknown>;
    // 2026-12-10 (the audit's S3-02): a fill its filler began itself waits this long for the worker's word on it.
    expect(driver.SELF_START_WAIT_MS).toBe(20_000);
    expect(readFileSync(join(SRC, 'driver/self-fill.ts'), 'utf8')).not.toMatch(/\bconst SELF_START_WAIT_MS\b|20_?000/);
    const pattern = (value: unknown) => value instanceof RegExp ? `/${value.source}/${value.flags}` : value;
    expect([methods.TEXT_INPUT_TYPE_REGEX, adp.SALARY_CURRENCY_LABEL_REGEX, adp.PAY_BASIS_OPTION].map(pattern)).toEqual([
      '/^(?:text|email|tel|url|search)?$/i',
      String.raw`/(?:^|\s-\s)select currency type(?:\s*\[[^\]]*\])?$/i`,
      String.raw`/^(?:annual(?:ly)?|yearly|per\s+(?:year|annum|month|week|day|hour)|(?:semi-?)?monthly|(?:bi-?)?weekly|daily|hourly)$/i`,
    ]);
    expect([methods.WORKER_DELAY_MESSAGE, methods.WORKER_TIMED_WAIT_MAX_MS, methods.HIDDEN_POLL_MIN_MS,
      adp.ADDRESS_FOCUS_WAIT_MS]).toEqual(['workdayDelay', 30_000, 100, 5_000]);
    const sources = [ANSWER, ADP_OPERATIONS, 'sites/adp-workforcenow/salary.ts', 'sites/adp-workforcenow/job-country.ts',
      'fill/methods/cancellation.ts', 'fill/methods/observer.ts', 'background/handlers/workdayDelay.ts', ADP_NATIVE_ADDRESS]
      .map((file) => readFileSync(join(SRC, file), 'utf8')).join('\n');
    expect(sources).not.toMatch(/\bconst (?:PAY_BASIS_OPTION|WORKER_\w+|HIDDEN_POLL_MIN_MS|ADDRESS_FOCUS_WAIT_MS)\b/);
    expect(sources).not.toMatch(/select currency type\(\?:|\/\^\(\?:text\|email/);
    // 2026-12-10 (the audit's S2-01, S2-03): the page after a Submit, a new document, read at the reference's delays;
    // Jacobs' page after submitting by its address; Mphasis's thank-you route.
    const core = await import(/* @vite-ignore */ '../engine/src/constants/core.ts') as Record<string, unknown>;
    expect([driver.CONFIRM_READ_DELAYS_MS, driver.CONFIRM_WATCH_MS, driver.CONFIRM_READ_GAP_MS,
      pattern(driver.CONFIRM_RULE_ID), driver.JACOBS_URL_CONFIRM_RULE, driver.JACOBS_SUCCESS_PATH,
      core.MPHASIS_THANK_YOU_ROUTE_RULE]).toEqual([[0, 100, 500, 1500], 10_000, 100, '/^[A-Za-z0-9_-]{1,100}$/',
      'jacobs-url-confirm', '/en_US/careers/Success', 'ripplehire-mphasis-thank-you-route']);
    const added = ['driver/confirm.ts', 'core/mphasis-ripplehire-submission.ts']
      .map((file) => readFileSync(join(SRC, file), 'utf8')).join('\n');
    expect(added).not.toMatch(/\bconst [A-Z][A-Z0-9_]* =|"ripplehire-mphasis-thank-you-route"|"\/en_US\/careers\/Success"/);
  });
});

// The page's events, as Node's EventTarget sends them.
class FocusEvent extends Event {}
class KeyboardEvent extends Event {}
class MouseEvent extends Event {}

/** A text box in a page that has its focus (`focused`: its blur sends blur and focusout, as Chrome does) or not (its
 *  blur sends nothing: a background tab, a window behind another application's); `heard` lists what reached it. */
function textBox(focused: boolean) {
  const heard: string[] = [];
  const focusouts: Event[] = [];
  class Box extends EventTarget {
    readonly isConnected = true;
    readonly disabled = false;
    readonly readOnly = false;
    readonly type = 'text';
    private text = '';
    get value() {
      return this.text;
    }
    set value(text: string) {
      this.text = text;
    }
    matches() {
      return false;
    }
    getAttribute() {
      return null;
    }
    focus() {
      heard.push('focus()');
    }
    blur() {
      heard.push('blur()');
      if (!focused) return;
      this.dispatchEvent(new FocusEvent('blur'));
      this.dispatchEvent(new FocusEvent('focusout', { bubbles: true, composed: true }));
    }
  }
  const input = new Box();
  for (const type of ['input', 'change', 'blur', 'keydown', 'keyup', 'focusout', 'focus', 'click']) {
    input.addEventListener(type, (event) => {
      heard.push(type);
      if (type === 'focusout') focusouts.push(event);
    });
  }
  return { input, heard, focusouts };
}

/** fill/crawler/utils/input.ts fillDefaultInputField, with its blur (blurInput) and the page's event classes. */
function fillDefaultInputField(): (input: object, value: string) => Promise<unknown> {
  const blurInput = functionOf(INPUT, 'function blurInput(', { FocusEvent });
  return functionOf(INPUT, 'async function fillDefaultInputField(', { blurInput, Event, FocusEvent, KeyboardEvent,
    MouseEvent });
}

/** The page ADP's address lookup (sites/adp-workforcenow/native-address.ts selectAdpNativeAddress) runs in here: whether
 *  it is hidden and has focus (a test changes them), the clock the lookup's waits advance, and its searches. */
interface AddressPage {
  hidden: boolean;
  focused: boolean;
  clock: number;
  searches: number;
}
type AddressSearch = (page: AddressPage, hooks: { capture(query: string): Promise<{ status: string }> }) =>
  Promise<{ success: boolean; rounds?: number }>;

/** selectAdpNativeAddress run on a street box in `page`, its site search (resolveAddressClientSearch) stood in for by
 *  `search`, and what it reads of the page by stand-ins (the box editable, the country the address's): its outcome. */
async function lookUpAddress(page: AddressPage, search: AddressSearch): Promise<string> {
  const { ADDRESS_FOCUS_WAIT_MS, ADDRESS_OWNER_SELECTOR } = await import(/* @vite-ignore */ ADP_CONSTANTS) as
    { ADDRESS_FOCUS_WAIT_MS: number; ADDRESS_OWNER_SELECTOR: string };
  const body = {};
  const listeners = { addEventListener: () => undefined, removeEventListener: () => undefined };
  const doc = { body, activeElement: body as object, querySelectorAll: () => [], defaultView: listeners, ...listeners,
    get hidden() {
      return page.hidden;
    },
    hasFocus: () => page.focused };
  class HTMLInputElement {
    readonly id = 'street';
    readonly ownerDocument = doc;
    readonly addEventListener = listeners.addEventListener;
    readonly removeEventListener = listeners.removeEventListener;
    private text = '';
    get value() {
      return this.text;
    }
    set value(text: string) {
      this.text = text;
    }
    focus() {
      doc.activeElement = this;
    }
    blur() {
      doc.activeElement = body;
    }
  }
  const select = functionOf<(street: object, target: object, dependents: object[], owner: object) => Promise<string>>(
    ADP_NATIVE_ADDRESS, 'async function selectAdpNativeAddress(', {
      HTMLInputElement, ADDRESS_FOCUS_WAIT_MS, ADDRESS_OWNER_SELECTOR,
      Date: { now: () => page.clock },
      cancellableDelay: async (ms: number) => {
        page.clock += ms;
      },
      checkpoint: () => undefined,
      console: { info: () => undefined, debug: () => undefined },
      isVisible: () => false,
      isEditableInput: () => true,
      adpAddressCountryValue: () => 'United States',
      isAdpAddressCountryCompatible: () => true,
      currentAdpAddressControl: (control: object) => control,
      currentAdpAddressOwner: (owner: object) => owner,
      getAdpAddressTargetValue: () => '',
      // 2026-12-11: what the lookup asks first (test/engine-adp-address.test.ts reads it, and the lookup, as they are).
      getAdpAddressSearchText: () => '1 Main St, Springfield, IL',
      sendToBackground: async () => ({}),
      resolveAddressClientSearch: async (_query: string, _options: unknown, hooks: Parameters<AddressSearch>[1]) => {
        page.searches += 1;
        return search(page, hooks);
      },
    });
  return select(new HTMLInputElement(), { addressLine: '1 Main St', city: 'Springfield', state: 'IL',
    postalCode: '62701', country: 'United States' }, [], { parentElement: {} });
}

describe("TailorIT's changes for a page without focus (engine/README.md)", () => {
  // 2026-12-09 (the owner: "every element filled and the application completed end to end with no human, in every
  // case, including background tabs and unfocused windows"; background FX5 step 4).
  it("sends the focusout Chrome withholds from a page without focus, after the input's blur, and no second one", async () => {
    const fill = fillDefaultInputField();
    const unfocused = textBox(false);
    await fill(unfocused.input, 'Springfield');
    expect(unfocused.input.value).toBe('Springfield');
    expect(unfocused.heard).toEqual(['focus()', 'input', 'change', 'blur', 'keydown', 'keyup', 'blur()', 'focusout',
      'focus', 'click', 'change', 'blur']);
    // Bubbling and composed, as Chrome's: React 17 and later hear it at their root as onBlur.
    expect(unfocused.focusouts.map((event) => [event.bubbles, event.composed])).toEqual([[true, true]]);
    // A page with focus hears Chrome's own, and nothing more.
    const focused = textBox(true);
    await fill(focused.input, 'Springfield');
    expect(focused.heard).toEqual(['focus()', 'input', 'change', 'blur', 'keydown', 'keyup', 'blur()', 'blur', 'focusout',
      'focus', 'click', 'change', 'blur']);
    expect(focused.focusouts).toHaveLength(1);
  });

  // 2026-12-09 (the same; background FX5 step 5): the reference waited for the page's focus until the run's step cap.
  it("waits at most 5 s in all for ADP's address lookup to have focus, then has the address typed plainly", async () => {
    const { ADDRESS_FOCUS_WAIT_MS } = await import(/* @vite-ignore */ ADP_CONSTANTS) as { ADDRESS_FOCUS_WAIT_MS: number };
    expect(ADDRESS_FOCUS_WAIT_MS).toBe(5_000);
    const searched: AddressSearch = async () => ({ success: true, rounds: 1 });
    // A background tab, and a shown window behind another application's: no focus comes.
    for (const unfocused of [{ hidden: true, focused: false }, { hidden: false, focused: false }]) {
      const page = { ...unfocused, clock: 0, searches: 0 };
      expect(await lookUpAddress(page, searched)).toBe('unavailable');
      expect(page.searches).toBe(0);
      expect(page.clock).toBeGreaterThanOrEqual(ADDRESS_FOCUS_WAIT_MS);
      expect(page.clock).toBeLessThanOrEqual(ADDRESS_FOCUS_WAIT_MS + 150);
    }
    // Focus back within it (a second after the lookup began): the lookup searches as before.
    const back: AddressPage = { hidden: false, clock: 0, searches: 0, get focused() {
      return this.clock >= 1_000;
    } };
    expect(await lookUpAddress(back, searched)).toBe('committed');
    expect([back.searches, back.clock]).toEqual([1, 1_050]);
  });

  it("shares that wait between the lookup's restarts: focus lost while it searches ends it within 5 s too",
    async () => {
      const { ADDRESS_FOCUS_WAIT_MS } = await import(/* @vite-ignore */ ADP_CONSTANTS) as
        { ADDRESS_FOCUS_WAIT_MS: number };
      const page = { hidden: false, focused: true, clock: 0, searches: 0 };
      const captured: string[] = [];
      const outcome = await lookUpAddress(page, async (current, hooks) => {
        current.focused = false;
        captured.push((await hooks.capture('1 Main St, Springfield, IL 62701, United States')).status);
        return { success: false, rounds: 1 };
      });
      expect([outcome, page.searches, captured]).toEqual(['unavailable', 1, ['failed']]);
      expect(page.clock).toBeGreaterThanOrEqual(ADDRESS_FOCUS_WAIT_MS);
      expect(page.clock).toBeLessThanOrEqual(ADDRESS_FOCUS_WAIT_MS + 150);
    });
});

/**
 * An answer of Meta's city typeahead (www.metacareers.com/ajax/typeahead/global_cities.php) as Facebook's servers write
 * one: `for (;;);` and its JSON, the cities in `payload.entries`. No live recording is in the repository; this follows
 * the shape of those servers' typeahead answers, Meta's first city not the person's.
 */
const GLOBAL_CITIES_BODY = 'for (;;);{"__ar":1,"payload":{"entries":['
  + '{"uid":"112548152092705","text":"Seattle Heights, Washington","subtext":"United States","type":"city","index":-1000},'
  + '{"uid":"110843418940484","text":"Seattle, Washington","subtext":"United States","type":"city","index":-999,'
  + '"photo":"https://static.xx.fbcdn.net/rsrc.php/city.png"},'
  + '{"uid":"103973242973498","text":"West Seattle, Washington","subtext":"United States","type":"city","index":-998}'
  + ']},"bootloadable":{},"ixData":{},"lid":"7412580392213461234"}';

interface MetaResolve {
  readMetaCareersCityOptions(body: unknown): string[];
  chooseMetaCareersCity(options: unknown, expected: string): string;
}
interface MetaHandler {
  resolveCapturedMetaCareersLocationMessage(request: unknown, deps: { consumeFn?: () => unknown;
    replayFn?: (captured: unknown) => Promise<string | null> }): Promise<unknown>;
}

describe("TailorIT's changes of the audit of 2026-12-10 (engine/README.md)", () => {
  // S4-01: the reference's backend chose the city from the search Meta's page made; nothing answered it, so Meta's
  // "Current location" was left empty on every run.
  it("chooses Meta Careers' current location from a global_cities.php answer, its for (;;); prefix and all", async () => {
    const { readMetaCareersCityOptions, chooseMetaCareersCity } = await import(/* @vite-ignore */ META_RESOLVE) as
      MetaResolve;
    const cities = readMetaCareersCityOptions(GLOBAL_CITIES_BODY);
    expect(cities).toEqual(['Seattle Heights, Washington', 'Seattle, Washington', 'West Seattle, Washington']);
    expect(chooseMetaCareersCity(cities, 'Seattle, Washington, United States')).toBe('Seattle, Washington');
    expect(chooseMetaCareersCity(cities, 'Seattle, Washington')).toBe('Seattle, Washington');
    // The place's own city, the one naming most of its other parts; accents and spacing aside (2026-12-10, the audit's
    // review, D-2: else none, never Meta's first).
    expect(chooseMetaCareersCity(['Paris, Texas', 'Paris, Île-de-France, France'], 'Paris, France'))
      .toBe('Paris, Île-de-France, France');
    expect(chooseMetaCareersCity(['Sao Paulo ,SP, Brazil'], 'São Paulo, SP, Brazil')).toBe('Sao Paulo ,SP, Brazil');
    expect(chooseMetaCareersCity(['Bangalore, Karnataka'], 'Bengaluru, Karnataka, India')).toBe('Bangalore, Karnataka');
    expect(chooseMetaCareersCity([], 'Seattle')).toBe('');
    // What is no typeahead answer names no city.
    for (const body of ['for (;;);{"__ar":1,"error":1357001,"errorSummary":"Not logged in"}', '<html></html>', '', null]) {
      expect(readMetaCareersCityOptions(body)).toEqual([]);
    }
    expect(readMetaCareersCityOptions('{"payload":{"entries":[{"uid":"1","text":"Austin, Texas"}]}}'))
      .toEqual(['Austin, Texas']);
  });

  // 2026-12-10 (the audit's review, D-2): a city of the same name in another state or country was chosen, and where
  // none was named as the place's city, Meta's first answer; the filler then pressed it in Meta's list.
  it("chooses no city of Meta's answer that is another place than the person's, leaving the field to the person",
    async () => {
      const { chooseMetaCareersCity } = await import(/* @vite-ignore */ META_RESOLVE) as MetaResolve;
      // The review's four: another state, another country, both, another city's name.
      expect(chooseMetaCareersCity(['Springfield, Missouri', 'Springfield, Massachusetts'],
        'Springfield, Illinois, United States')).toBe('');
      expect(chooseMetaCareersCity(['Cambridge, Massachusetts', 'Cambridge, United Kingdom'],
        'Cambridge, Ontario, Canada')).toBe('');
      expect(chooseMetaCareersCity(['Dublin, Ireland', 'Dublin, California'], 'Dublin, Ohio, United States')).toBe('');
      expect(chooseMetaCareersCity(['Seattle Heights, Washington'], 'Seattle, Washington, United States')).toBe('');
      // Its country named alike is not enough where its state is another; nor a city whose state or country is unnamed.
      expect(chooseMetaCareersCity(['Dublin, California, United States'], 'Dublin, Ohio, United States')).toBe('');
      expect(chooseMetaCareersCity(['Paris, Texas'], 'Paris, France')).toBe('');
      expect(chooseMetaCareersCity(['London, Ontario, Canada', 'London, England, United Kingdom'], 'London, UK'))
        .toBe('London, England, United Kingdom');
      // The same place in other words: a state's code, accents and case, a city's other name matched through its state.
      expect(chooseMetaCareersCity(['Springfield, Missouri', 'Springfield, Illinois'],
        'Springfield, IL, United States')).toBe('Springfield, Illinois');
      expect(chooseMetaCareersCity(['Springfield, Missouri', 'Springfield, IL'],
        'Springfield, Illinois, United States')).toBe('Springfield, IL');
      expect(chooseMetaCareersCity(['MONTRÉAL, QUÉBEC'], 'Montreal, QC, Canada')).toBe('MONTRÉAL, QUÉBEC');
      expect(chooseMetaCareersCity(['Bangalore, Karnataka'], 'Bengaluru, Karnataka, India'))
        .toBe('Bangalore, Karnataka');
      expect(chooseMetaCareersCity(['Bengaluru, Karnataka, India'], 'Bangalore, Karnataka'))
        .toBe('Bengaluru, Karnataka, India');
      expect(chooseMetaCareersCity(['Bangalore, Ohio'], 'Bengaluru, Karnataka, India')).toBe('');
      // A place of its city alone: the one city of its name, none of several.
      expect(chooseMetaCareersCity(['Seattle Heights, Washington', 'Seattle, Washington'], 'Seattle'))
        .toBe('Seattle, Washington');
      expect(chooseMetaCareersCity(['Springfield, Missouri', 'Springfield, Illinois'], 'Springfield')).toBe('');
    });

  it("answers the captured search with the city chosen, as the reference's backend answered, and says when it failed",
    async () => {
      const { resolveCapturedMetaCareersLocationMessage: resolve } = await import(/* @vite-ignore */ META_HANDLER) as
        MetaHandler;
      const captured = { requestId: 'main-world:c1', method: 'POST',
        url: 'https://www.metacareers.com/ajax/typeahead/global_cities.php',
        pageUrl: 'https://www.metacareers.com/profile/create_application/1/',
        formData: { value: ['Seattle, Washington, United States'], lsd: ['AVq1'] },
        headers: { 'content-type': 'application/x-www-form-urlencoded', 'x-fb-lsd': 'AVq1' } };
      const replayed: unknown[] = [];
      expect(await resolve({ captureId: 'c1' }, { consumeFn: () => captured, replayFn: async (request) => {
        replayed.push(request);
        return GLOBAL_CITIES_BODY;
      } })).toEqual({ action: 'SELECT_OPTIONS', selected_values: ['Seattle, Washington'] });
      expect(replayed).toEqual([captured]);
      expect(await resolve({ captureId: 'c1' }, { consumeFn: () => captured,
        replayFn: async () => 'for (;;);{"payload":{"entries":[]}}' })).toEqual({ action: 'RETURN_EMPTY', selected_values: [] });
      for (const deps of [{ consumeFn: () => captured, replayFn: async () => null }, { consumeFn: () => null,
        replayFn: async () => GLOBAL_CITIES_BODY }]) {
        expect(await resolve({ captureId: 'c1' }, deps)).toEqual({ action: 'RETRYABLE_FAILURE', selected_values: [] });
      }
      // Its values are the constants module's (engine/README.md "Constants").
      const source = ['background/meta-careers-location-resolve.ts', 'background/handlers/resolveCapturedMetaCareersLocation.ts']
        .map((file) => readFileSync(join(SRC, file), 'utf8')).join('\n');
      expect(source).not.toMatch(/\bconst (?:META_CAREERS_\w+|RETRYABLE_FAILURE_RESULT)\b|for\\s\*\\\(/);
    });

  // S6-04: the reference streamed whenever getAutofillConfig's answer came after 1 s or failed, and the worker serves
  // no stream: that batch of answers came back as a server error.
  it('asks getGptResults for every fill, never the stream, however late or failed the config answer', async () => {
    const { isAutofillStreamEnabled } = await import(/* @vite-ignore */ STREAM_CONFIG) as
      { isAutofillStreamEnabled: (config: unknown) => boolean };
    class CancelledError extends Error {}
    class AutofillStreamRequestError extends Error {
      constructor(readonly status: number) {
        super('stream');
      }
    }
    class HTTPError extends Error {}
    const readAutofillStreamEnabled = functionOf(STREAM_READ, 'function readAutofillStreamEnabled(',
      { isAutofillStreamEnabled, CancelledError });
    const connects: unknown[] = [];
    const chrome = { runtime: { connect: (options: unknown) => {
      connects.push(options);
      return {};
    } } };
    const configs = [
      () => new Promise((resolve) => setTimeout(() => resolve({ autofillStreamEnabled: false }), 1_500)),
      async () => {
        throw new Error('no answer');
      },
    ];
    (globalThis as Record<string, unknown>).chrome = chrome;
    try {
      for (const config of configs) {
        const asked: string[] = [];
        const requestAutofillResults = functionOf<(params: unknown) => Promise<unknown>>(ANSWER,
          'async function requestAutofillResults(', {
            getCurrentCancelSignal: () => undefined, CancelledError, readAutofillStreamEnabled,
            sendToBackground: async ({ name }: { name: string }) => {
              asked.push(name);
              return name === 'getAutofillConfig' ? config() : { data: { fill_data_list: [] } };
            },
            // The reference's stream client: it opens the stream's port, which the worker closes at once.
            requestStreamedGptResults: async () => {
              chrome.runtime.connect({ name: 'getGptResultsStream' });
              throw new AutofillStreamRequestError(500);
            },
            AutofillStreamRequestError, HTTPError, ResumeMissingCodeError: Error, CUSTOM_ERROR_CODES: {},
          });
        expect(await requestAutofillResults({ elements: [] })).toEqual({ data: { fill_data_list: [] } });
        expect(asked).toContain('getGptResults');
      }
      expect(connects).toEqual([]);
    } finally {
      delete (globalThis as Record<string, unknown>).chrome;
    }
  });
});

describe("TailorIT's changes of 2026-12-11 (engine/README.md)", () => {
  // The owner: "If Coverletter settings is just Only when the application requires it and coverletter on application is
  // optional, should not make the coverletter and don't have to upload it".
  it('says in its cover-letter ask when the form requires one of its cover-letter boxes, and only then', async () => {
    const FIELD_TYPE = { COVER_LETTER: 'cover-letter' };
    const findCoverLetterRules = functionOf(COVER_LETTER, 'function findCoverLetterRules(', { FIELD_TYPE });
    const asked: unknown[] = [];
    const start = functionOf<(options: Record<string, unknown>) => Promise<unknown> | null>(COVER_LETTER,
      'function startAutofillCoverLetterRequest(', {
        findCoverLetterRules, hasCoverLetterMarkdown: () => false, getCurrentAutofillJobId: (jobId: unknown) => jobId,
        DEFAULT_AUTOFILL_COVER_LETTER_PROMPT: 'Write a cover letter.',
        parseAutofillCoverLetterResumeId: (resumeId: unknown) => resumeId,
        requestAutofillCoverLetter: async () => null, notifyCoverLetterGenerated: () => undefined,
      });
    const ask = async (rules: unknown[]) => {
      await start({ rules, jobId: 42, resumeId: 'resume-1', generateCoverLetter: async (payload: unknown) => {
        asked.push(payload);
        return null;
      } });
      return asked.at(-1);
    };
    const box = (required?: boolean) => ({ type: 'cover-letter', label: 'Cover Letter',
      ...(required === undefined ? {} : { required }) });
    const plain = { jobId: 42, userPrompt: 'Write a cover letter.', resumeId: 'resume-1' };
    // Optional, or saying nothing of it: the ask says nothing either.
    expect(await ask([box(false)])).toEqual(plain);
    expect(await ask([box()])).toEqual(plain);
    // Another rule the form requires says nothing of the letter.
    expect(await ask([{ type: 'text', label: 'First name', required: true }, box(false)])).toEqual(plain);
    // One box the form requires, among others or within a section's rules: required.
    expect(await ask([box(false), box(true)])).toEqual({ ...plain, required: true });
    expect(await ask([{ type: 'section', label: 'Documents', children: [box(true)] }])).toEqual({ ...plain,
      required: true });
    // No cover-letter box: nothing is asked.
    expect(start({ rules: [{ type: 'text', label: 'First name', required: true }], jobId: 42 })).toBeNull();
    expect(asked).toHaveLength(5);
  });
});

// 2026-12-11 (the owner's Ashby report: Chrome logged 'The specified value "undefined" cannot be parsed, or is out of
// range' and the same for "About 30%"): a number box is given a number only, never words, not even through its probe.
describe('a number box, never given words', () => {
  /** The module constant `name` of `file`, as its source writes it (a regular expression literal). */
  const constantOf = (file: string, name: string): RegExp => {
    const source = readFileSync(join(SRC, file), 'utf8');
    const literal = new RegExp(String.raw`const ${name} = (\/.+\/[a-z]*);`).exec(source)?.[1];
    expect(literal, name).toBeDefined();
    return new Function(`return ${literal};`)() as RegExp;
  };
  /** A number box that records every value written to it or to a copy of it. */
  function numberBox(writes: string[]) {
    class Box {
      type = 'number';
      placeholder = '';
      current = '';
      get value() { return this.current; }
      set value(text: string) { writes.push(String(text)); this.current = /^-?\d+(?:\.\d+)?$/.test(String(text)) ? String(text) : ''; }
      get valueAsNumber() { return this.current === '' ? Number.NaN : Number(this.current); }
      get validity() { return { valid: true }; }
      cloneNode() { return new Box(); }
      blur() { return undefined; }
    }
    return { Box, input: new Box() };
  }

  it("refuses words in Ashby's number box before any value is written", async () => {
    const writes: string[] = [];
    const { Box, input } = numberBox(writes);
    class FillError extends Error {}
    const fill = functionOf<(input: object, answer: unknown, label?: string) => Promise<void>>('sites/ashby/operations.ts',
      'async function fillInputTextField(', {
        HTMLInputElement: Box, FillError, PLAIN_NUMBER: constantOf('sites/ashby/operations.ts', 'PLAIN_NUMBER'),
        assertFieldWritable: () => undefined, resolveTextInputValue: (_input: object, text: string) => text,
        isDatePickerInput: () => false, parseDateValue: () => null,
        setTextInputValue: async (box: { value: string }, text: string) => { box.value = text; },
        document: { querySelector: () => null, body: {} }, textField: { datepickerPopperCss: () => '', commitDelayMs: () => 0 },
        dispatchTextInputEvents: () => undefined, delay: async () => undefined,
        verifyTextInputValue: async (box: { value: string }, text: string) => box.value === text,
      });
    for (const answer of [['About 30%'], ['undefined'], 'About 30%', ['1,000'], ['']]) {
      await expect(fill(input, answer, 'Q'), JSON.stringify(answer)).rejects.toThrow(FillError);
    }
    expect(writes).toEqual([]);
    await fill(input, ['30'], 'Q');
    expect(writes.at(-1)).toBe('30');
    expect(writes.every((text) => text === '30')).toBe(true);
  });

  it('gives the shared fill nothing to write for no value, and no words for a number box', async () => {
    const writes: string[] = [];
    const { input } = numberBox(writes);
    const filled: unknown[] = [];
    const fill = functionOf<(input: object, value: unknown) => Promise<boolean>>('fill/methods/dom.ts',
      'async function fillInputTextField(', {
        PLAIN_NUMBER: constantOf('fill/methods/dom.ts', 'PLAIN_NUMBER'),
        fillDefaultInputField: async (box: { value: string }, value: unknown) => {
          filled.push(value);
          box.value = String(value);
          return true;
        },
      });
    for (const value of [undefined, null, 'About 30%', 'undefined']) {
      expect(await fill(input, value), String(value)).toBe(false);
    }
    expect([writes, filled]).toEqual([[], []]);
    expect(await fill(input, '30')).toBe(true);
    expect(filled).toEqual(['30']);
  });
});

// 2026-12-11 (the owner's Workable report: Submit answered "You have unsaved changes. Please save them, in order to
// proceed."): the filler leaves no editor of its own open where it can close or save it.
describe("Workable's entries, never left in an open editor", () => {
  const WORKABLE = 'sites/workable.ts';
  class SkippedError extends Error {}
  class CancelledError extends Error {}

  /** sites/workable.ts fillEducationAndEmployment, run on `answer` with the page's presses stood in for: `failing`
   *  names the entries ("education 0") with a field the fill could not write, `refused` those Workable will not save,
   *  and `stopped` is a Stop asked before the section's presses. Answers what was pressed and read, in order. */
  async function fill(answer: { education: unknown[]; workExperience: unknown[] },
    { failing = [] as string[], refused = [] as string[], stopped = false } = {}) {
    const log: string[] = [];
    const counts: Record<string, number> = { education: 0, experience: 0 };
    const withSkip = async (task: () => unknown) => {
      if (stopped) throw new CancelledError();
      return await task();
    };
    const section = (name: string) => ({
      add: async () => (log.push(`add ${name}`), true),
      rules: async () => [{ label: name, section: name }],
      save: async () => {
        log.push(`save ${name}`);
        return !refused.includes(`${name} ${(counts[name] ?? 0) - 1}`);
      },
      close: async () => (log.push(`cancel ${name}`), true),
    });
    const education = section('education');
    const experience = section('experience');
    const closeUnusedEditor = functionOf(WORKABLE, 'async function closeUnusedEditor(', { withSkip, SkippedError });
    const run = methodOf<(this: unknown, rules: unknown[]) => Promise<void>>(WORKABLE, 'async fillEducationAndEmployment(', {
      createSequentialSectionResultReporter: (type: string) => ({
        forRecord: () => ({ onSectionResultChanged: () => undefined }),
        markRecordMissed: (index: number) => void log.push(`${type} ${index} missed`),
        setRecordFocus: () => undefined, clearRecordFocus: () => undefined,
      }),
      createTrackedSectionOperationConfig: (_config: unknown, rules: Array<{ section: string }>) => {
        const name = rules[0]!.section;
        const index = counts[name]!;
        counts[name] = index + 1;
        return { operationConfig: {}, hasFailed: () => failing.includes(`${name} ${index}`), hasIncomplete: () => false };
      },
      withSkip, SkippedError, updateCurrentField: () => undefined, closeUnusedEditor,
      addEducation: education.add, getEduRules: education.rules, saveEducation: education.save,
      closeUnusedEducationEditor: education.close, getEducationOperations: () => [],
      getLatestSavedEducationFocusRule: () => ({}),
      addExperience: experience.add, getExpRules: experience.rules, saveExperience: experience.save,
      closeUnusedExperienceEditor: experience.close, getEmploymentOperations: () => [],
      getLatestSavedExperienceFocusRule: () => ({}), sortCurrentWorkCheckboxFirst: (rules: unknown) => rules,
    });
    const filler = {
      answer, operationConfig: {}, taskQueue: { add: () => undefined, run: async () => undefined },
      progressTracker: {
        updateMissedProgress: (label: string) => void log.push(`${label} missed`),
        updateFilledProgress: (label: string) => void log.push(`${label} filled`),
      },
    };
    await run.call(filler, []);
    return log;
  }

  it('closes the editor it opened for a section the answers hold no entry for', async () => {
    expect(await fill({ education: [], workExperience: [] })).toEqual(['cancel education', 'cancel experience']);
    expect(await fill({ education: [{}], workExperience: [] })).toEqual(['add education', 'save education',
      'Education filled', 'cancel experience']);
  });

  it('saves an entry with a field it could not write, and adds the next', async () => {
    expect(await fill({ education: [{}, {}], workExperience: [{}, {}] },
      { failing: ['education 0', 'experience 1'] })).toEqual(['add education', 'save education', 'add education',
      'save education', 'Education missed', 'add experience', 'save experience', 'add experience', 'save experience',
      'Employment missed']);
  });

  it('leaves an entry Workable will not save in its editor, for the person', async () => {
    expect(await fill({ education: [{}, {}], workExperience: [{}] },
      { failing: ['education 0'], refused: ['education 0'] })).toEqual(['add education', 'save education',
      'education 0 missed', 'Education missed', 'add experience', 'save experience', 'Employment filled']);
  });

  it('presses nothing once the person has stopped', async () => {
    await expect(fill({ education: [], workExperience: [] }, { stopped: true })).rejects.toThrow(CancelledError);
    await expect(fill({ education: [{}], workExperience: [] }, { stopped: true })).rejects.toThrow(CancelledError);
  });
});

describe("iCIMS's résumé, uploaded once (2026-12-14)", () => {
  const ICIMS = 'sites/icims/index.ts';
  const OPERATIONS_ICIMS = 'sites/icims/operations.ts';
  const POLICY = '../engine/src/sites/icims/resume-upload-policy.ts';
  const ICIMS_CONSTANTS = '../engine/src/constants/sites/icims.ts';
  const PAGE = 'https://careers-acme.icims.com/jobs/1/engineer/candidate?from=login&hashed=x';
  type Policy = { shouldUploadIcimsResume: (options: Record<string, unknown>) => boolean };
  type Filler = { shouldUploadResumeFirst(): boolean; savePendingUploadAutofill(fromAgent: boolean): string | null };

  /** The iCIMS filler's résumé decision (Icims.shouldUploadResumeFirst and what it reads), on a page at `href` that
   *  shows a résumé on record or not, its tab's session storage `stored`, a fill the continuation's or not. */
  async function filler(page: { href: string; onRecord: boolean; prefill?: string; automatic?: boolean },
    stored: Map<string, string>): Promise<Filler> {
    const { shouldUploadIcimsResume } = await import(/* @vite-ignore */ POLICY) as Policy;
    const { UPLOAD_PENDING_AUTOFILL_KEY, UPLOAD_PENDING_AUTOFILL_TTL_MS } = await import(/* @vite-ignore */ ICIMS_CONSTANTS) as
      { UPLOAD_PENDING_AUTOFILL_KEY: string; UPLOAD_PENDING_AUTOFILL_TTL_MS: number };
    const window = { location: { href: page.href }, sessionStorage: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => void stored.set(key, value),
      removeItem: (key: string) => void stored.delete(key),
    } };
    const hasUploadedResumeQueryFlag = functionOf(OPERATIONS_ICIMS, 'function hasUploadedResumeQueryFlag(', { window });
    const scope = { window, shouldUploadIcimsResume, hasUploadedResumeQueryFlag, hasUploadedResume: () => page.onRecord,
      hasResumeSection: () => true, UPLOAD_PENDING_AUTOFILL_KEY, UPLOAD_PENDING_AUTOFILL_TTL_MS };
    const methods = ['shouldUploadResumeFirst() {', 'isPageAfterUpload() {', 'isReadyForSecondPhase() {',
      'readPendingUploadAutofill() {', 'savePendingUploadAutofill(fromAgent) {', 'clearPendingUploadAutofill(raw?) {',
      'getUploadPendingSignature() {', 'isSamePendingUploadPage(pending) {', 'hasUploadRefreshTransition(pending) {'];
    return Object.assign({ disableUploadResume: false, automaticContinuation: page.automatic === true,
      resumeInfo: { resumeId: 'r1' }, getIcimsPrefillSignature: () => page.prefill ?? '1:0' },
    ...methods.map((head) => ({ [head.slice(0, head.indexOf('('))]: methodOf(ICIMS, `  ${head}`, scope) }))) as unknown as Filler;
  }

  it('never uploads again on the page its upload came back to, whoever asks the filler', async () => {
    const after = { href: `${PAGE}&uploadResume=1`, onRecord: true };
    expect((await filler(after, new Map())).shouldUploadResumeFirst()).toBe(false);
    expect((await filler({ ...after, href: `${PAGE}&resumeSubmitted=1` }, new Map())).shouldUploadResumeFirst()).toBe(false);
    expect((await filler({ ...after, automatic: true }, new Map())).shouldUploadResumeFirst()).toBe(false);
  });

  it("uploads where nothing says an upload came back: a page with no résumé, or a returning candidate's from before",
    async () => {
      expect((await filler({ href: PAGE, onRecord: false }, new Map())).shouldUploadResumeFirst()).toBe(true);
      // iCIMS's flag with no résumé on record is no upload taken.
      expect((await filler({ href: `${PAGE}&uploadResume=1`, onRecord: false }, new Map())).shouldUploadResumeFirst())
        .toBe(true);
      // A résumé on record from before is replaced, as the reference replaced it on each press.
      expect((await filler({ href: PAGE, onRecord: true }, new Map())).shouldUploadResumeFirst()).toBe(true);
      // The continuation's own rule is the reference's: nothing uploaded where a résumé is on record.
      expect((await filler({ href: PAGE, onRecord: true, automatic: true }, new Map())).shouldUploadResumeFirst())
        .toBe(false);
    });

  it("never uploads again where this tab's own upload of the page is recorded and the page changed since", async () => {
    const stored = new Map<string, string>();
    const before = await filler({ href: PAGE, onRecord: false }, stored);
    expect(before.shouldUploadResumeFirst()).toBe(true);
    expect(before.savePendingUploadAutofill(false)).not.toBeNull();
    // The page came back with no flag in its address, its résumé on record now (or iCIMS's error instead).
    expect((await filler({ href: PAGE, onRecord: true }, stored)).shouldUploadResumeFirst()).toBe(false);
    expect((await filler({ href: PAGE, onRecord: false, prefill: '1:3' }, stored)).shouldUploadResumeFirst()).toBe(false);
    // Nothing changed on the page: no upload came back to it.
    expect((await filler({ href: PAGE, onRecord: false }, stored)).shouldUploadResumeFirst()).toBe(true);
    // Another page of the portal is never the upload's.
    const other = new Map<string, string>();
    (await filler({ href: PAGE, onRecord: false }, other)).savePendingUploadAutofill(false);
    expect((await filler({ href: 'https://careers-acme.icims.com/jobs/2/analyst/candidate', onRecord: true }, other))
      .shouldUploadResumeFirst()).toBe(true);
  });

  it('forgets its record of an upload once it is older than the record lasts', async () => {
    const stored = new Map<string, string>();
    (await filler({ href: PAGE, onRecord: false }, stored)).savePendingUploadAutofill(false);
    const [key, raw] = [...stored][0]!;
    stored.set(key, JSON.stringify({ ...JSON.parse(raw), startedAt: Date.now() - 10 * 60 * 1000 }));
    expect((await filler({ href: PAGE, onRecord: true }, stored)).shouldUploadResumeFirst()).toBe(true);
    expect(stored.size).toBe(0);
  });
});

describe("Workable's editors the fill opened, closed when it ends early (2026-12-14)", () => {
  const WORKABLE = 'sites/workable.ts';
  class SkippedError extends Error {}
  class CancelledError extends Error {}

  /** sites/workable.ts Workable.doFillForm, run with its preclick's editors stood in for (`opened`: the sections whose
   *  editor the fill's own "+ Add" opened and still holds no entry of it) and the answers' request answering as
   *  `answers` says ('ok', 'refused': the worker's error status, 'fails': an error, 'stopped': the person's Stop).
   *  Answers what was pressed and said, in order, and the fill's end. */
  async function run({ ready = true, answers = 'ok' as 'ok' | 'refused' | 'fails' | 'stopped' } = {}) {
    const log: string[] = [];
    let stopped = false;
    const opened = new Set(['education', 'experience']);
    const withSkip = async (task: () => unknown) => {
      if (stopped) throw new CancelledError();
      return await task();
    };
    const close = (section: string) => async () => {
      if (!opened.delete(section)) return true;
      log.push(`cancel ${section}`);
      return true;
    };
    const closeUnusedEditor = functionOf(WORKABLE, 'async function closeUnusedEditor(', { withSkip, SkippedError });
    const closeEditorsLeftUnused = functionOf(WORKABLE, 'async function closeEditorsLeftUnused(', { closeUnusedEditor,
      closeUnusedEducationEditor: close('education'), closeUnusedExperienceEditor: close('experience') });
    const doFillForm = methodOf<(this: unknown, fromAgent: boolean) => Promise<unknown>>(WORKABLE, 'async doFillForm(', {
      closeEditorsLeftUnused, CancelledError, CUSTOM_ERROR_CODES: { NO_ELEMENTS: 'no-elements' },
      sendHttpStatusMessage: (code: string) => void log.push(`said ${code}`), bindSubmitButton: () => undefined,
      getSubmitButtonText: () => 'Submit', fillDateInDetailsSection: async () => undefined, blurPage: () => undefined,
    });
    const filler = {
      workableFormReady: ready, timeTrace: {},
      initializeFillForm: async () => undefined,
      extractAndPrepareFormRules: async () => [],
      progressTracker: { setFieldsRequiredStatus: () => undefined, fieldStatus: {} },
      fetchFormAnswers: async () => {
        if (answers === 'refused') return '403';
        if (answers === 'fails') throw new Error('no answers');
        if (answers === 'stopped') {
          stopped = true;
          throw new CancelledError();
        }
        return undefined;
      },
      ensureAgreementCheckboxAnswers: () => undefined, fillRegularFields: async () => undefined,
      // The 2026-12-11 path: entries in both sections, so the fill's editors hold them.
      fillEducationAndEmployment: async () => {
        opened.clear();
        log.push('entries saved');
      },
      handleResumeUpload: async () => undefined, taskQueue: { add: () => undefined, run: async () => undefined },
      fillCoverLetterFields: async () => undefined, hasAgreementCheckboxRules: () => false,
      executeSiteSpecificSteps: async () => undefined, finalizeFillForm: () => 'progress',
    };
    try {
      return { log, end: await doFillForm.call(filler, false) };
    } catch (error) {
      return { log, end: error };
    }
  }

  it('closes them where the answers were refused, the form was not ready, or the fill failed', async () => {
    expect(await run({ answers: 'refused' })).toEqual({ log: ['cancel education', 'cancel experience'], end: '403' });
    expect(await run({ ready: false })).toEqual({ log: ['cancel education', 'cancel experience', 'said no-elements'],
      end: 'no-elements' });
    const failed = await run({ answers: 'fails' });
    expect(failed.log).toEqual(['cancel education', 'cancel experience']);
    expect(failed.end).toBeInstanceOf(Error);
  });

  it('presses nothing after the person has stopped, and nothing more where the fill put its entries in', async () => {
    const stopped = await run({ answers: 'stopped' });
    expect(stopped.log).toEqual([]);
    expect(stopped.end).toBeInstanceOf(CancelledError);
    expect(await run()).toEqual({ log: ['entries saved'], end: 'progress' });
  });
});
