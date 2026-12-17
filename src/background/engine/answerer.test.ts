import { describe, expect, it, vi } from 'vitest';
import type { WriteValue } from '../../core/types/intent';
import { goldenProfile, inputOf } from '../../core/plan/plan.testkit';
import { runProfileOf } from '../../core/profile/resume-summaries';
import type { AnswerItem, AnswerVerdict } from '../../core/plan/answers';
import type { DraftItem } from '../../core/plan/drafts';
import { planFrame } from '../../core/plan/frame';
import type { PlanInput, PlanOutput } from '../../core/plan/types';
import { payAskOf } from '../../core/resolver/pay';
import type { FieldKey, FieldSpec } from '../../core/types/field';
import type { Profile, Salary } from '../../core/types/profile';
import { DEFAULT_SETTINGS, type Settings } from '../../core/types/settings';
import {
  ANSWER_POLL_MS, ANSWER_WAIT_MS, answerRules, kindOf, queryInStyle, valueOfWrite, yearFirst, type AnswererDeps,
  type AnswerRun, type EngineRule,
} from './answerer';
import { engineReport } from './report';

const NAMES: Record<string, string> = { US: 'United States' };
const countryName = (alpha2: string) => NAMES[alpha2] ?? '';
const FROM = { tabId: 7, frameId: 0, documentId: 'doc-1', url: 'https://boards.greenhouse.io/acme/jobs/1' };

interface Spec { key: string; label: string; kind: string; section: { id: string; block?: number }; options: unknown }

/** A planner that answers by label: a write now, a write after one poll (`later`), or nothing. */
function fakePlanner(now: Record<string, WriteValue>, later: Record<string, WriteValue> = {}) {
  const requests: Array<{ specs: Spec[]; repeatables?: unknown; pass: number }> = [];
  let pending: Spec[] = [];
  const planner: AnswererDeps['planner'] = {
    async request(message) {
      const specs = message.specs as unknown as Spec[];
      requests.push({ specs, repeatables: message.repeatables, pass: message.pass });
      pending = specs.filter((spec) => later[spec.label] !== undefined);
      const writes = specs.flatMap((spec) => {
        const value = now[`${spec.label}#${spec.section.block ?? ''}`] ?? now[spec.label];
        return value === undefined ? [] : [{ key: spec.key, value }];
      });
      return { ok: true, data: { writes, awaiting: pending.map((spec) => spec.key) } };
    },
    async poll() {
      const writes = pending.map((spec) => ({ key: spec.key, value: later[spec.label]! }));
      pending = [];
      return { ok: true, data: { writes, awaiting: [] } };
    },
  };
  return { planner, requests };
}

function deps(planner: AnswererDeps['planner']): AnswererDeps {
  let clock = 0;
  return {
    planner,
    countryName,
    timers: { after: (ms, run) => { clock += ms; queueMicrotask(run); return () => undefined; } } as AnswererDeps['timers'],
    now: () => clock,
  };
}

function runOf(): AnswerRun {
  return { runId: 'run-1', from: FROM, platform: 'greenhouse', profile: goldenProfile(), passes: 0 };
}

/** A planner that plans as the worker's does (core/plan/frame.ts planFrame, over the keys each request plans), with
 *  `profile` and `settings`, and asks no AI; it keeps each request's specs. */
function realPlanner(profile: Profile = goldenProfile(), settings: Settings = DEFAULT_SETTINGS) {
  const requests: FieldSpec[][] = [];
  const planner: AnswererDeps['planner'] = {
    async request(message) {
      const specs = message.specs as unknown as FieldSpec[];
      requests.push(specs);
      const out = planFrame(inputOf(specs, { profile, settings, planKeys: message.planKeys as unknown as FieldKey[],
        ...(message.noAi === true ? { noAi: true } : {}) }));
      return { ok: true, data: { writes: out.writes.map((write) => ({ key: write.key, value: write.value })),
        awaiting: [], results: out.results.map((row) => ({ key: row.key, label: row.label, category: row.category,
          reason: row.reason })) } };
    },
    async poll() {
      return { ok: true, data: { writes: [], awaiting: [] } };
    },
  };
  return { planner, requests };
}

/** The golden profile with an expected pay. */
const paid = (value: Salary): Profile => {
  const golden = goldenProfile();
  return { ...golden, preferences: { ...golden.preferences, expectedSalary: { kind: 'value', value } } };
};

/** ADP Workforce Now's desired salary block as the engine sends it (engine/src/sites/adp-workforcenow/rules.ts
 *  extractSalaryRules: the pay basis, the currency, then the amount). */
const ADP_SALARY: EngineRule[] = [
  { type: 'radio-group', label: 'What is your desired salary? pay basis', options: ['Annually', 'Hourly'], required: false },
  { type: 'select', label: 'What is your desired salary? - Select currency type', required: true,
    options: ['United States Dollar ( USD )', 'Canada Dollar ( CAD )', 'Euro Member Countries ( EUR )'] },
  { type: 'number', label: 'What is your desired salary?', required: false },
];
const answerOf = (answer: { fill_data_list: Array<{ name: string; value: unknown }> }, name: string) =>
  answer.fill_data_list.find((entry) => entry.name === name)?.value;

describe("the engine's rules as the planner's fields", () => {
  it("reads each of the reference's field types as a planner kind, or none", () => {
    expect(kindOf({ type: 'text' })).toBe('text');
    expect(kindOf({ type: 'textarea' })).toBe('textarea');
    expect(kindOf({ type: 'select', options: ['Yes', 'No'] })).toBe('select');
    expect(kindOf({ type: 'select' })).toBe('typeahead-remote');
    expect(kindOf({ type: 'radio', options: ['Yes', 'No'] })).toBe('radio');
    expect(kindOf({ type: 'checkbox', options: ['I agree'] })).toBe('checkbox');
    expect(kindOf({ type: 'checkbox', options: ['A', 'B'] })).toBe('checkbox-group');
    // Ashby's Yes and No buttons: one choice.
    expect(kindOf({ type: 'checkbox', options: ['Yes', 'No'] })).toBe('radio');
    expect(kindOf({ type: 'checkbox', options: ['No', 'Yes'] })).toBe('radio');
    expect(kindOf({ type: 'checkbox', options: ['Yes, I agree', 'No'] })).toBe('radio');
    expect(kindOf({ type: 'checkbox', options: ['Yes', 'No', 'Maybe'] })).toBe('checkbox-group');
    expect(kindOf({ type: 'checkbox', options: ['True', 'False'] })).toBe('checkbox-group');
    // A group of radio buttons sent as a checkbox rule (UltiPro's), marked by the engine's build: one choice.
    expect(kindOf({ type: 'checkbox', options: ['High school', "Bachelor's", "Master's"], inputType: 'radio' }))
      .toBe('radio');
    expect(kindOf({ type: 'checkbox', options: ['I agree'], inputType: 'radio' })).toBe('checkbox');
    expect(kindOf({ type: 'multi-select', options: ['A', 'B'] })).toBe('multiselect');
    // 2026-12-17: a search box whose list drew options is a combobox (it may have drawn only its first ones).
    expect(kindOf({ type: 'ashby-search', options: ['AL', 'AK'] })).toBe('combobox');
    expect(kindOf({ type: 'search', options: ['AL', 'AK'] })).toBe('combobox');
    expect(kindOf({ type: 'ashby-search' })).toBe('typeahead-remote');
    expect(kindOf({ type: 'location', options: ['Austin, TX', 'Boston, MA'] })).toBe('select');
    expect(kindOf({ type: 'date' })).toBe('date');
    // 2026-12-09: a text rule whose box is a text area (the engine's request says so) is one.
    expect(kindOf({ type: 'text', inputType: 'textarea' })).toBe('textarea');
    expect(kindOf({ type: 'text' })).toBe('text');
    for (const type of ['file', 'submit', 'education', 'employment', 'password']) expect(kindOf({ type })).toBeNull();
  });

  it("gives a choice back as the rule's own option text, never its place", () => {
    const rule: EngineRule = { type: 'select', options: ['Yes', 'No'] };
    expect(valueOfWrite({ kind: 'option', index: 1, cleanLabel: 'no' }, rule)).toBe('No');
    expect(valueOfWrite({ kind: 'options', indices: [0, 1], cleanLabels: ['yes', 'no'] }, rule)).toEqual(['Yes', 'No']);
    expect(valueOfWrite({ kind: 'check' }, { type: 'checkbox', options: ['I agree'] })).toEqual(['I agree']);
    // A Yes/No pair of boxes chosen as one option: the box's text in a list, as its boxes were always answered.
    expect(valueOfWrite({ kind: 'option', index: 1, cleanLabel: 'no' }, { type: 'checkbox', options: ['Yes', 'No'] }))
      .toEqual(['No']);
    // A lone box with no label of its own: the reference's "Yes" (its fillers' checkbox convention).
    expect(valueOfWrite({ kind: 'check' }, { type: 'checkbox' })).toEqual(['Yes']);
    expect(valueOfWrite({ kind: 'query', queries: ['Austin, TX'] }, { type: 'location' })).toBe('Austin, TX');
    expect(valueOfWrite({ kind: 'date', iso: '2019-05-01' }, { type: 'date' })).toBe('2019-05-01');
  });

  // 2026-12-17 (the owner: "If state value is 2 letter(e.g. TX, CO, ...), should be converted to that style").
  it("types a search's candidate answer in the style of the options its list drew", () => {
    expect(queryInStyle(['Texas', 'TX'], ['AL', 'AK', 'AZ'])).toBe('TX');
    expect(queryInStyle(['Texas', 'TX'], ['Alabama', 'Alaska'])).toBe('Texas');
    expect(queryInStyle(['TX', 'Texas'], ['Alabama', 'Alaska'])).toBe('Texas');
    // None drawn, or one alone: the first candidate, as before.
    expect(queryInStyle(['Texas', 'TX'], [])).toBe('Texas');
    expect(queryInStyle(['Texas', 'TX'], ['AL'])).toBe('Texas');
    // No candidate in the drawn options' style: the first.
    expect(queryInStyle(['Texas'], ['AL', 'AK'])).toBe('Texas');
    expect(valueOfWrite({ kind: 'query', queries: ['Texas', 'TX'] }, { type: 'ashby-search', options: ['AL', 'AK'] }))
      .toBe('TX');
  });
});

describe('getGptResults, answered from TailorIT', () => {
  const rules: EngineRule[] = [
    { type: 'text', label: 'First Name', required: true },
    { type: 'select', label: 'Are you legally authorized to work in the United States?', options: ['Yes', 'No'] },
    { type: 'text', label: 'Phone Country Code' },
    { type: 'textarea', label: 'Why Acme?' },
    { type: 'file', label: 'Resume' },
    { type: 'text', label: 'Start date', description: 'Return the date in YYYY-MM format' },
    { type: 'education', label: 'Education', options: [{ type: 'text', label: 'School Name' },
      { type: 'select', label: 'Degree Type', options: ["Bachelor's", "Master's"] }] },
  ];

  it('plans the fields once, the education children once per entry, and answers in the reference shape', async () => {
    const { planner, requests } = fakePlanner({
      'First Name': { kind: 'text', text: 'Alex' },
      'Are you legally authorized to work in the United States?': { kind: 'option', index: 0, cleanLabel: 'yes' },
      'Start date': { kind: 'date', iso: '2027-01-15' },
      'School Name': { kind: 'text', text: 'The University of Texas at Austin' },
      'Degree Type': { kind: 'option', index: 0, cleanLabel: "bachelor's" },
    }, { 'Why Acme?': { kind: 'text', text: 'Because of the ledger work.' } });
    const run = runOf();
    const answer = await answerRules(deps(planner), run, rules);

    expect(requests).toHaveLength(1);
    const labels = requests[0]!.specs.map((spec) => `${spec.label}@${spec.section.id}${spec.section.block ?? ''}`);
    expect(labels).toEqual(['First Name@main', 'Are you legally authorized to work in the United States?@main',
      'Why Acme?@main', 'Start date@main', 'School Name@education0', 'Degree Type@education0']);
    expect(requests[0]!.repeatables).toEqual([{ kind: 'education', entries: [0] }]);
    expect(run.passes).toBe(1);

    expect(answer.fill_data_list).toEqual([
      { name: 'Phone Country Code', value: '+1 United States' },
      { name: 'First Name', value: 'Alex' },
      { name: 'Are you legally authorized to work in the United States?', value: 'Yes' },
      { name: 'Why Acme?', value: 'Because of the ledger work.' },
      { name: 'Start date', value: '2027-01' },
    ]);
    const education = answer.profile_data.Education as Array<Record<string, unknown>>;
    expect(education[0]).toMatchObject({ School: 'The University of Texas at Austin',
      'School Name': 'The University of Texas at Austin', 'Degree Type': "Bachelor's" });
    expect(answer.profile_data.phoneCountryCode).toBe('+1 United States');
  });

  it("leaves out what the planner does not settle, and never plans the reference's own conventions", async () => {
    const { planner, requests } = fakePlanner({});
    const answer = await answerRules(deps(planner), runOf(), [{ type: 'text', label: 'Phone Country Code' },
      { type: 'text', label: 'Favourite colour' }]);
    expect(requests[0]!.specs.map((spec) => spec.label)).toEqual(['Favourite colour']);
    expect(answer.fill_data_list).toEqual([{ name: 'Phone Country Code', value: '+1 United States' }]);
  });

  it("answers an education or employment field the planner left by the entry's part its label names", async () => {
    const { planner } = fakePlanner({ 'Company *#0': { kind: 'text', text: 'Quillfeather Labs' } });
    const answer = await answerRules(deps(planner), runOf(), [
      { type: 'education', label: 'Education', options: [{ type: 'text', label: 'Institute / School *' },
        { type: 'text', label: 'Major / Department *' }, { type: 'checkbox', label: 'Currently pursuing' }] },
      { type: 'employment', label: 'Employment', options: [{ type: 'text', label: 'Occupation / Title *' },
        { type: 'text', label: 'Company *' }, { type: 'select', label: 'Start Month', options: ['Jan', 'Jun'] }] },
    ]);
    const education = answer.profile_data.Education as Array<Record<string, unknown>>;
    const employment = answer.profile_data.Employment as Array<Record<string, unknown>>;
    expect(education[0]).toMatchObject({ 'Institute / School *': 'The University of Texas at Austin',
      'Major / Department *': 'Computer Science' });
    expect(education[0]!['Currently pursuing']).toBeUndefined();
    expect(employment[0]).toMatchObject({ 'Occupation / Title *': 'Senior Software Engineer',
      'Company *': 'Quillfeather Labs' });
    expect(employment[1]).toMatchObject({ 'Occupation / Title *': 'Software Engineer', 'Company *': 'Marrowgate Systems' });
    expect(employment[0]!['Start Month']).toBe('June');
  });

  // 2026-12-11 (the owner's Paylocity report: "company website is written with company name"): a field the planner left
  // whose label names the company's website, email or phone takes no part of the entry, never the company's name.
  it("never answers a company's website, email or phone the planner left with the entry's company", async () => {
    const { planner } = fakePlanner({});
    const answer = await answerRules(deps(planner), runOf(), [
      { type: 'employment', label: 'Employment', options: [{ type: 'text', label: 'Company Name' },
        { type: 'text', label: 'Company Website' }, { type: 'text', label: 'Company Email' },
        { type: 'text', label: 'Company Phone Number' }] },
    ]);
    const employment = answer.profile_data.Employment as Array<Record<string, unknown>>;
    expect(employment[0]).toMatchObject({ 'Company Name': 'Quillfeather Labs' });
    for (const label of ['Company Website', 'Company Email', 'Company Phone Number']) {
      expect(employment[0]![label], label).toBeUndefined();
    }
  });

  // 2026-12-11 (the owner: "Company website on every role"): the employer details the profile holds for each job are
  // that job's row's, whether the planner answered them or left them; its email still no part of the entry.
  describe("an employment row's employer details, from the profile", () => {
    const detailed = (): Profile => {
      const golden = goldenProfile();
      const [first, ...rest] = golden.experience;
      return { ...golden, experience: [{ ...first!, website: 'https://quillfeather.example', phone: '+1 512 555 0100',
        supervisor: { name: 'Dana Whitlock', title: 'Engineering Director', phone: '+1 512 555 0101',
          email: 'dana@quillfeather.example' }, mayContact: true, reasonForLeaving: 'Seeking a larger role' },
      ...rest] };
    };
    const ROW: EngineRule[] = [
      { type: 'employment', label: 'Employment', options: [{ type: 'text', label: 'Company Name' },
        { type: 'text', label: 'Company Website' }, { type: 'text', label: 'Company Email' },
        { type: 'text', label: 'Company Phone Number' }, { type: 'text', label: 'Supervisor Name' },
        { type: 'text', label: 'Supervisor Title' }, { type: 'select', label: 'May We Contact for Reference?',
          options: ['Yes', 'No'] }, { type: 'text', label: 'Reason for Leaving' }] },
    ];
    const expected = { 'Company Name': 'Quillfeather Labs', 'Company Website': 'https://quillfeather.example',
      'Company Phone Number': '+1 512 555 0100', 'Supervisor Name': 'Dana Whitlock',
      'Supervisor Title': 'Engineering Director', 'May We Contact for Reference?': 'Yes',
      'Reason for Leaving': 'Seeking a larger role' };

    it('fills them where the planner left them', async () => {
      const { planner } = fakePlanner({});
      const answer = await answerRules(deps(planner), { ...runOf(), profile: detailed() }, ROW);
      const employment = answer.profile_data.Employment as Array<Record<string, unknown>>;
      expect(employment[0]).toMatchObject(expected);
      expect(employment[0]!['Company Email']).toBeUndefined();
      // The second job holds none: nothing of the first job's is written there.
      expect(employment[1]!['Company Website']).toBeUndefined();
      expect(employment[1]!['Supervisor Name']).toBeUndefined();
    });

    it('fills them as the planner answers them', async () => {
      const profile = detailed();
      const { planner } = realPlanner(profile);
      const answer = await answerRules(deps(planner), { ...runOf(), profile }, ROW);
      const employment = answer.profile_data.Employment as Array<Record<string, unknown>>;
      expect(employment[0]).toMatchObject(expected);
      expect(employment[0]!['Company Email']).toBeUndefined();
      expect(employment[1]!['Company Website']).toBeUndefined();
    });
  });

  // 2026-12-11 (the owner's Paylocity work history: Costco's Address Line 1, Address Line 2, County and Zip Code each
  // written "Issaquah, WA", JPMorgan's "Columbus, OH"; "if address 2 or other profile details is not mentioned in the
  // profile, you don't need to write this"): a job's street, county and zip are left where the profile holds none, its
  // City, State and Country are its place's own parts, and only a field asking the place whole takes the place.
  describe("an employment row's address, from the profile's place for the job", () => {
    const PAYLOCITY_JOB: EngineRule[] = [
      { type: 'employment', label: 'Work History', options: [{ type: 'text', label: 'Company Name' },
        { type: 'text', label: 'Company Website' }, { type: 'text', label: 'Company Phone' },
        { type: 'select', label: 'Country', options: ['Canada', 'United States'] },
        { type: 'select', label: 'State', options: ['OH', 'TX', 'WA'] }, { type: 'text', label: 'City' },
        { type: 'text', label: 'Address Line 1' }, { type: 'text', label: 'Address Line 2 (optional)' },
        { type: 'text', label: 'County' }, { type: 'text', label: 'Zip Code' }, { type: 'text', label: 'Job Location' }] },
    ];
    const LEFT = ['Address Line 1', 'Address Line 2 (optional)', 'County', 'Zip Code', 'Company Website', 'Company Phone'];

    const expectRows = (employment: Array<Record<string, unknown>>) => {
      expect(employment[0]).toMatchObject({ 'Company Name': 'Quillfeather Labs', Country: 'United States', State: 'TX',
        City: 'Austin', 'Job Location': 'Austin, TX' });
      for (const label of LEFT) expect(employment[0]![label], label).toBeUndefined();
      // The second job's place is empty: none of its parts, nor the first job's, is written there.
      expect(employment[1]).toMatchObject({ 'Company Name': 'Marrowgate Systems' });
      for (const label of [...LEFT, 'Country', 'State', 'City', 'Job Location']) {
        expect(employment[1]![label], label).toBeUndefined();
      }
    };

    it('leaves what the profile does not hold where the planner left it, and writes the parts it holds', async () => {
      const { planner } = fakePlanner({});
      const answer = await answerRules(deps(planner), runOf(), PAYLOCITY_JOB);
      expectRows(answer.profile_data.Employment as Array<Record<string, unknown>>);
    });

    it('answers as the planner answers', async () => {
      const { planner } = realPlanner();
      const answer = await answerRules(deps(planner), runOf(), PAYLOCITY_JOB);
      expectRows(answer.profile_data.Employment as Array<Record<string, unknown>>);
    });

    it("types a state box's code, else its name, and chooses a state by its name or its code", async () => {
      const golden = goldenProfile();
      const [first, ...rest] = golden.experience;
      const named: Profile = { ...golden, experience: [{ ...first!, location: { text: 'Issaquah, Washington',
        city: 'Issaquah', region: { name: 'Washington' }, country: 'US' } }, ...rest] };
      const { planner } = fakePlanner({});
      const rows = async (profile: Profile, state: EngineRule) => {
        const answer = await answerRules(deps(planner), { ...runOf(), profile }, [{ type: 'employment',
          label: 'Work History', options: [{ type: 'text', label: 'Company Name' }, state] }]);
        return (answer.profile_data.Employment as Array<Record<string, unknown>>)[0]!.State;
      };
      expect(await rows(goldenProfile(), { type: 'text', label: 'State' })).toBe('TX');
      expect(await rows(goldenProfile(), { type: 'select', label: 'State', options: ['Ohio', 'Texas'] })).toBe('Texas');
      expect(await rows(named, { type: 'text', label: 'State' })).toBe('Washington');
      expect(await rows(named, { type: 'select', label: 'State', options: ['Ohio', 'Washington'] })).toBe('Washington');
      expect(await rows(named, { type: 'select', label: 'State', options: ['Alaska', 'Oregon'] })).toBeUndefined();
    });

    // 2026-12-15 (the owner: "When each roles on work experience ask for address, city, state, They should be fetched
    // from profile info. If user profile doesn't include them, you should leave them for user"): the role's address.
    it("writes the role's own address into Address Line 1, never Line 2, County or Zip, nor another role's", async () => {
      const golden = goldenProfile();
      const [first, ...rest] = golden.experience;
      const addressed: Profile = { ...golden, experience: [{ ...first!, address: '6830 Coal Creek Pkwy SE' }, ...rest] };
      const { planner } = fakePlanner({});
      const answer = await answerRules(deps(planner), { ...runOf(), profile: addressed }, PAYLOCITY_JOB);
      const employment = answer.profile_data.Employment as Array<Record<string, unknown>>;
      expect(employment[0]).toMatchObject({ 'Address Line 1': '6830 Coal Creek Pkwy SE', City: 'Austin', State: 'TX' });
      for (const label of ['Address Line 2 (optional)', 'County', 'Zip Code']) {
        expect(employment[0]![label], label).toBeUndefined();
      }
      expect(employment[1]!['Address Line 1']).toBeUndefined();
    });
  });

  it("refuses when the planner refuses the run", async () => {
    const planner: AnswererDeps['planner'] = {
      request: async () => ({ ok: false, error: 'stale-run' }) as never,
      poll: async () => ({ ok: false, error: 'stale-run' }) as never,
    };
    await expect(answerRules(deps(planner), runOf(), [{ type: 'text', label: 'First Name' }])).rejects
      .toThrow('plan_stale-run');
  });

  // 2026-12-15 (review): the run's resume changed while the AI's answers were awaited (resume-choice.ts dropAnswers
  // drops what was asked with the old one), so the run forgot those keys: the wait gave up on them and the fields
  // stayed empty. Now they are planned once more, as the content loop asks them again. Undo proof: put back `if
  // (!polled.ok) break;` and `awaiting = polled.data.awaiting;` alone in answerRules' wait (no re-plan) and the first
  // four fail (the last guards the bounds).
  describe('keys the run forgot while they waited', () => {
    const KUBERNETES = 'Do you have experience with Kubernetes?';
    const forgetRules: EngineRule[] = [{ type: 'text', label: 'First Name' }, { type: 'textarea', label: 'Why Acme?' },
      { type: 'text', label: KUBERNETES }];
    const later: Record<string, WriteValue> = { 'Why Acme?': { kind: 'text', text: 'The ledger work.' },
      [KUBERNETES]: { kind: 'text', text: 'Yes, three years.' } };

    /** A planner whose run forgets what it awaits: a request writes First Name and awaits the AI for every key it plans
     *  of `ai`; each poll is the next of `polls` (refused, or `leaveOut`'s keys left out with no write and no row, the
     *  rest still awaited), and once those are used it writes `ai`'s answers. A request numbered `refuseAt` is
     *  refused. */
    function forgetful(polls: Array<{ refuse: 'expired' | 'not_connected' } | { leaveOut: string[] }>,
      refuseAt?: number, ai: Record<string, WriteValue> = later) {
      const requests: Array<{ scan: string[]; planned: string[] }> = [];
      const labels = new Map<string, string>();
      let polled = 0;
      const planner: AnswererDeps['planner'] = {
        async request(message) {
          const specs = message.specs as unknown as Spec[];
          for (const spec of specs) labels.set(spec.key, spec.label);
          const keys = message.planKeys as unknown as string[];
          requests.push({ scan: specs.map((spec) => spec.label), planned: keys.map((key) => labels.get(key)!) });
          if (requests.length === refuseAt) return { ok: false, error: 'expired' };
          const writes = keys.filter((key) => labels.get(key) === 'First Name')
            .map((key) => ({ key, value: { kind: 'text', text: 'Alex' } as WriteValue }));
          return { ok: true, data: { writes, awaiting: keys.filter((key) => ai[labels.get(key)!] !== undefined) } };
        },
        async poll(message) {
          const keys = message.keys as unknown as string[];
          const step = polls[polled];
          polled += 1;
          if (step !== undefined && 'refuse' in step) return { ok: false, error: step.refuse };
          if (step !== undefined) {
            const awaiting = keys.filter((key) => !step.leaveOut.includes(labels.get(key)!));
            return { ok: true, data: { writes: [], awaiting } };
          }
          const writes = keys.map((key) => ({ key, value: ai[labels.get(key)!]! }));
          return { ok: true, data: { writes, awaiting: [] } };
        },
      };
      return { planner, requests, polls: () => polled };
    }

    it('plans them once more when the poll answers expired, in their own scan, and writes their answers', async () => {
      const { planner, requests } = forgetful([{ refuse: 'expired' }]);
      const run = runOf();
      const answer = await answerRules(deps(planner), run, forgetRules);
      expect(requests).toEqual([
        { scan: ['First Name', 'Why Acme?', KUBERNETES], planned: ['First Name', 'Why Acme?', KUBERNETES] },
        { scan: ['First Name', 'Why Acme?', KUBERNETES], planned: ['Why Acme?', KUBERNETES] }]);
      expect(run.passes).toBe(2);
      expect(answer.fill_data_list).toEqual([{ name: 'First Name', value: 'Alex' },
        { name: 'Why Acme?', value: 'The ledger work.' }, { name: KUBERNETES, value: 'Yes, three years.' }]);
    });

    it('plans again the one key a poll leaves out with no write and no row, and waits on for the other', async () => {
      const { planner, requests } = forgetful([{ leaveOut: ['Why Acme?'] }]);
      const answer = await answerRules(deps(planner), runOf(), forgetRules);
      expect(requests.map((request) => request.planned)).toEqual([['First Name', 'Why Acme?', KUBERNETES],
        ['Why Acme?']]);
      expect([answerOf(answer, 'Why Acme?'), answerOf(answer, KUBERNETES)])
        .toEqual(['The ledger work.', 'Yes, three years.']);
    });

    it("plans a salary block's currency again in its own request's scan, with the pay basis", async () => {
      const [basis, currency, amount] = ADP_SALARY.map((rule) => rule.label as string);
      const { planner, requests } = forgetful([{ refuse: 'expired' }], undefined,
        { [currency!]: { kind: 'option', index: 0, cleanLabel: 'United States Dollar ( USD )' } });
      const answer = await answerRules(deps(planner), { ...runOf(), platform: 'adp' }, ADP_SALARY);
      expect(requests).toEqual([{ scan: [basis, currency], planned: [basis, currency] },
        { scan: [amount], planned: [amount] }, { scan: [basis, currency], planned: [currency] }]);
      expect([answerOf(answer, basis!), answerOf(answer, currency!)])
        .toEqual(['Annually', 'United States Dollar ( USD )']);
    });

    it('plans them again once only, and answers what is in where that plan is refused', async () => {
      const always = forgetful(Array.from({ length: 10 }, () => ({ refuse: 'expired' as const })));
      const answer = await answerRules(deps(always.planner), runOf(), forgetRules);
      expect([always.requests.length, always.polls()]).toEqual([2, 2]);
      expect(answer.fill_data_list).toEqual([{ name: 'First Name', value: 'Alex' }]);
      const refused = forgetful([{ refuse: 'expired' }], 2);
      const kept = await answerRules(deps(refused.planner), runOf(), forgetRules);
      expect([refused.requests.length, refused.polls()]).toEqual([2, 1]);
      expect(kept.fill_data_list).toEqual([{ name: 'First Name', value: 'Alex' }]);
    });

    it('never plans again after another refusal, or once the wait is over', async () => {
      const offline = forgetful([{ refuse: 'not_connected' }]);
      await answerRules(deps(offline.planner), runOf(), forgetRules);
      expect([offline.requests.length, offline.polls()]).toEqual([1, 1]);
      // The last poll the wait allows finds them forgotten: nothing is asked again.
      const last = ANSWER_WAIT_MS / ANSWER_POLL_MS;
      const late = forgetful([...Array.from({ length: last - 1 }, () => ({ leaveOut: [] })),
        { refuse: 'expired' as const }]);
      const answer = await answerRules(deps(late.planner), runOf(), forgetRules);
      expect([late.requests.length, late.polls()]).toEqual([1, last]);
      expect(answerOf(answer, 'Why Acme?')).toBeUndefined();
    });

    // 2026-12-16 (review): the re-plan is said in the log (engine.answers-replanned), counts and flags only. Undo
    // proof: drop the log('engine.answers-replanned', ...) line in answerRules and this fails.
    it('says each plan made again in the log: how many keys and whether the poll answered expired, never a key',
      async () => {
        const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
        const said = () => info.mock.calls.filter(([line]) => line === '[tailorit-autofill] engine.answers-replanned')
          .map(([, data]) => data as unknown);
        try {
          await answerRules(deps(forgetful([{ refuse: 'expired' }]).planner), runOf(), forgetRules);
          expect(said()).toEqual([{ keys: 2, expired: true }]);
          info.mockClear();
          await answerRules(deps(forgetful([{ leaveOut: ['Why Acme?'] }]).planner), runOf(), forgetRules);
          expect(said()).toEqual([{ keys: 1, expired: false }]);
          info.mockClear();
          // Nothing planned again, nothing said: the answers in time, another refusal, every later refusal.
          await answerRules(deps(forgetful([]).planner), runOf(), forgetRules);
          await answerRules(deps(forgetful([{ refuse: 'not_connected' }]).planner), runOf(), forgetRules);
          expect(said()).toEqual([]);
          const always = forgetful(Array.from({ length: 10 }, () => ({ refuse: 'expired' as const })));
          await answerRules(deps(always.planner), runOf(), forgetRules);
          expect(said()).toEqual([{ keys: 2, expired: true }]);
        } finally {
          info.mockRestore();
        }
      });
  });

  // 2026-12-16 (review): profile_data and the entry parts the planner left are read from the run's profile as it is
  // once the planner answered (AnswererDeps.profileNow: engine/service.ts followResume, the resume chosen during the
  // wait), never from the one the request began with. Undo proof: drop `current = await deps.profileNow()` in
  // answerRules and this fails (the skills ['Go'], each row the first resume's description).
  it("reads profile_data and the entry parts the planner left from the run's profile once the planner answered",
    async () => {
      const golden = goldenProfile();
      const roleOf = (at: number, description: string) => ({ company: golden.experience[at]!.company,
        title: golden.experience[at]!.title, startDate: null, description });
      const began = runProfileOf(golden, { skills: ['Go'], roles: [roleOf(0, 'First 0.'), roleOf(1, 'First 1.')] });
      // The resume chosen while the answer waited lacks the second role.
      const now = runProfileOf(golden, { skills: ['Rust'], roles: [roleOf(0, 'Other 0.')] });
      const events: string[] = [];
      const fake = fakePlanner({}, { 'Why Acme?': { kind: 'text', text: 'The ledger work.' } });
      const planner: AnswererDeps['planner'] = {
        request: async (message, from) => (events.push('request'), fake.planner.request(message, from)),
        poll: async (message, from) => (events.push('poll'), fake.planner.poll(message, from)),
      };
      const rules: EngineRule[] = [{ type: 'textarea', label: 'Why Acme?' }, { type: 'employment', label: 'Employment',
        options: [{ type: 'text', label: 'Role Description', inputType: 'textarea' }] }];
      const answer = await answerRules({ ...deps(planner), profileNow: async () => (events.push('profileNow'), now) },
        { ...runOf(), platform: 'workday', profile: began }, rules);
      expect(events).toEqual(['request', 'poll', 'profileNow']);
      expect(answerOf(answer, 'Why Acme?')).toBe('The ledger work.');
      expect(answer.profile_data.skills).toEqual(['Rust']);
      const rows = answer.profile_data.Employment as Array<Record<string, unknown>>;
      expect(rows.map((row) => [row.Description, row['Role Description']]))
        .toEqual([['Other 0.', 'Other 0.'], [undefined, undefined]]);
      // No hook (a run with no resume to follow): the run's profile as the request began.
      const plain = await answerRules(deps(fakePlanner({}).planner),
        { ...runOf(), platform: 'workday', profile: began }, rules);
      expect(plain.profile_data.skills).toEqual(['Go']);
      expect((plain.profile_data.Employment as Array<Record<string, unknown>>).map((row) => row['Role Description']))
        .toEqual(['First 0.', 'First 1.']);
    });

  // 2026-12-16 (docs/SPEC-AMENDMENTS.md §64, the owner's Advanced settings: "when skills input is filled by tailorit
  // autofill: always(if exists, refilled), if empty, if empty and only required, leave", the same for each job
  // description): the answer tells the filler the choices, and gives it no skills or descriptions it leaves to the
  // person. Undo proof: drop fillChoicesProfile from answerRules and the skills and descriptions are given under Never.
  it("tells the filler the person's Advanced settings, and gives it nothing they leave to the person", async () => {
    const golden = goldenProfile();
    const roleOf = (at: number, description: string) => ({ company: golden.experience[at]!.company,
      title: golden.experience[at]!.title, startDate: null, description });
    const profile = runProfileOf(golden, { skills: ['Go'], roles: [roleOf(0, 'First 0.'), roleOf(1, 'First 1.')] });
    const rules: EngineRule[] = [{ type: 'employment', label: 'Employment',
      options: [{ type: 'text', label: 'Role Description', inputType: 'textarea' }] }];
    const run = { ...runOf(), platform: 'workday' as const, profile };
    const answered = async (fillChoices: AnswererDeps['fillChoices']) =>
      answerRules({ ...deps(fakePlanner({}).planner), fillChoices }, run, rules);
    const descriptions = (answer: Awaited<ReturnType<typeof answered>>) =>
      (answer.profile_data.Employment as Array<Record<string, unknown>>).map((row) => row['Role Description'] ?? null);
    // None given (a platform the settings do not govern): as before, and no choices said.
    const plain = await answered(undefined);
    expect('fill_when' in plain).toBe(false);
    expect(plain.profile_data.skills).toEqual(['Go']);
    expect(descriptions(plain)).toEqual(['First 0.', 'First 1.']);
    // Only when empty: everything given, the filler reads each box before it writes it.
    const empty = await answered({ skills: 'empty', descriptions: 'empty-required' });
    expect(empty.fill_when).toEqual({ skills: 'empty', descriptions: 'empty-required' });
    expect(empty.profile_data.skills).toEqual(['Go']);
    expect(descriptions(empty)).toEqual(['First 0.', 'First 1.']);
    // Never: neither given.
    const never = await answered({ skills: 'never', descriptions: 'never' });
    expect(never.fill_when).toEqual({ skills: 'never', descriptions: 'never' });
    expect(never.profile_data.skills).toEqual([]);
    expect(descriptions(never)).toEqual([null, null]);
    expect((never.profile_data.Employment as Array<Record<string, unknown>>).map((row) => row.Description ?? null))
      .toEqual([null, null]);
    // The run's own profile is unchanged: the planner's other answers still read it.
    expect(run.profile.skills).toEqual(['Go']);
  });

  // 2026-12-08 (the owner, on a Workday tenant's Self Identify step: "This is not working on extension (can't select)"):
  // the disability form's legend names no topic, so its boxes are planned under the form's title, and the answer goes
  // back under the legend, the rule's own label, where the reference's Workday filler reads it.
  it("plans the disability form's boxes under its title, and answers them under their legend", async () => {
    const boxes = ['Yes, I have a disability, or have had one in the past',
      'No, I do not have a disability and have not had one in the past', 'I do not want to answer'];
    const { planner, requests } = fakePlanner({
      'Voluntary Self-Identification of Disability': { kind: 'options', indices: [1], cleanLabels: ['no'] },
    });
    const answered = await answerRules(deps(planner), { ...runOf(), platform: 'workday' },
      [{ type: 'checkbox', label: 'Please check one of the boxes below:', options: boxes, required: true }]);
    expect(requests[0]!.specs.map((spec) => [spec.label, spec.kind])).toEqual([
      ['Voluntary Self-Identification of Disability', 'checkbox-group']]);
    expect(answered.fill_data_list).toEqual([{ name: 'Please check one of the boxes below:', value: [boxes[1]] }]);
  });

  // 2026-12-08 (the owner, on an Ashby form whose eight screening Yes/No questions were left empty): Ashby's Yes and No
  // buttons come as a checkbox rule; planned as one choice, TailorIT's AI may pick one (it picks no boxes), and the
  // answer goes back as the one button's text, in a list, as the reference's Ashby filler reads it.
  it("plans Ashby's Yes and No buttons as one choice, and answers with the one button", async () => {
    const question = 'Have you built and owned CI/CD pipelines for production deployments?';
    const { planner, requests } = fakePlanner({ [question]: { kind: 'option', index: 0, cleanLabel: 'yes' } });
    const answered = await answerRules(deps(planner), { ...runOf(), platform: 'ashby' },
      [{ type: 'checkbox', label: question, options: ['Yes', 'No'], required: true }]);
    expect(requests[0]!.specs.map((spec) => [spec.label, spec.kind])).toEqual([[question, 'radio']]);
    expect(answered.fill_data_list).toEqual([{ name: question, value: ['Yes'] }]);
  });

  // 2026-12-17 (the owner's screenshot of Ashby's two-letter state list, left empty): the profile's state is chosen in
  // the style of the list's codes, from the codes the list drew or a search past them.
  it("answers Ashby's state list in its own style, from the codes it drew or a search past them", async () => {
    const question = 'Where do you plan to reside while working from home? This should be your state of primary '
      + 'residence.';
    const codes = ['AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'DC', 'FL', 'GA', 'TN', 'TX', 'UT', 'VT', 'VA'];
    const answer = async (rule: EngineRule) => {
      const { planner, requests } = realPlanner();
      const answered = await answerRules(deps(planner), { ...runOf(), platform: 'ashby' }, [rule]);
      return { value: answered.fill_data_list.find((item) => item.name === question)?.value, requests };
    };
    // The whole list drawn: its code chosen, in one request.
    const whole = await answer({ type: 'ashby-search', label: question, options: codes, required: true });
    expect(whole.value).toBe('TX');
    expect(whole.requests).toHaveLength(1);
    // Only its first ten drawn: planned again as a list read in part, and its code typed into the search.
    const first = await answer({ type: 'ashby-search', label: question, options: codes.slice(0, 10), required: true });
    expect(first.value).toBe('TX');
    expect(first.requests.map((specs) => specs.map((spec) => spec.optionsPartial ?? false))).toEqual([[false], [true]]);
    // A list of names: the name.
    expect((await answer({ type: 'ashby-search', label: question, options: ['Alabama', 'Alaska', 'Arizona'],
      required: true })).value).toBe('Texas');
    // A fixed list (a select) is never searched: none of its options is the state, so nothing is written.
    const fixed = await answer({ type: 'select', label: question, options: codes.slice(0, 10), required: true });
    expect(fixed.value).toBeUndefined();
    expect(fixed.requests).toHaveLength(1);
  });

  it('keeps the legend where its boxes are not the disability answers (iCIMS asks its veteran question under it)', async () => {
    const { planner, requests } = fakePlanner({});
    await answerRules(deps(planner), { ...runOf(), platform: 'icims' }, [{ type: 'radio',
      label: 'Please check one of the boxes below:', options: ['I identify as one or more of the classifications of '
        + 'protected veteran listed above', 'I am not a protected veteran', "I don't wish to answer"] }]);
    expect(requests[0]!.specs.map((spec) => spec.label)).toEqual(['Please check one of the boxes below:']);
  });
});

// 2026-12-09 (the owner's decision on AI answers, D3: "Never more characters than the box allows"; ai-length FX7).
describe("a box's own limits, from the engine's request", () => {
  it("plans a box with its own maxlength, and a text area as one", async () => {
    const { planner, requests } = fakePlanner({});
    await answerRules(deps(planner), runOf(), [{ type: 'text', label: 'City', maxLength: 80 },
      { type: 'text', label: 'Anything else you would like us to know?', maxLength: 3500, inputType: 'textarea' },
      { type: 'text', label: 'Nickname', maxLength: 0 }]);
    const specs = requests[0]!.specs as unknown as FieldSpec[];
    expect(specs.map((spec) => [spec.label, spec.kind, spec.constraints.maxLength])).toEqual([['City', 'text', 80],
      ['Anything else you would like us to know?', 'textarea', 3500], ['Nickname', 'text', undefined]]);
  });

  // 2026-12-09 (the owner's D3: "a one-line box at most 20 words; 'Anything else?' ... at most 40 words; every other
  // open question ... at most 75 words"): the planner names each draft's length from the box the engine describes.
  it("asks ADP's \"anything else\" box for a brief draft, a one-line box for a line, any other for an ordinary one",
    async () => {
      const asked: DraftItem[] = [];
      const planner: AnswererDeps['planner'] = {
        async request(message) {
          const specs = message.specs as unknown as FieldSpec[];
          const out = planFrame(inputOf(specs, { planKeys: message.planKeys as unknown as FieldKey[] }));
          asked.push(...(out.ask?.drafts ?? []));
          return { ok: true, data: { writes: [], awaiting: [] } };
        },
        async poll() {
          return { ok: true, data: { writes: [], awaiting: [] } };
        },
      };
      await answerRules(deps(planner), { ...runOf(), platform: 'adp' }, [
        { type: 'text', label: '7. Do you want to tell us anything else about yourself?', maxLength: 3500,
          inputType: 'textarea' },
        { type: 'textarea', label: 'Why are you interested in this role?' },
        { type: 'text', label: 'Why do you want to work here?', maxLength: 200 }]);
      expect(asked.map((item) => [item.question, item.maxLength, item.length])).toEqual([
        ['7. Do you want to tell us anything else about yourself?', 3500, 'brief'],
        ['Why are you interested in this role?', null, 'ordinary'],
        ['Why do you want to work here?', 200, 'line']]);
    });

  it('answers a one-line box on one line, and a text area with its lines', async () => {
    const twoLines = 'I like the ledger work.\n\nAnd the team.';
    const { planner } = fakePlanner({ 'Why us?': { kind: 'text', text: twoLines },
      'Why Acme?': { kind: 'text', text: twoLines } });
    const answer = await answerRules(deps(planner), runOf(), [{ type: 'text', label: 'Why us?' },
      { type: 'text', label: 'Why Acme?', inputType: 'textarea' }]);
    expect(answerOf(answer, 'Why us?')).toBe('I like the ledger work. And the team.');
    expect(answerOf(answer, 'Why Acme?')).toBe(twoLines);
  });
});

// 2026-12-10 (the audit of 2026-12-10, R3-01): a text or number rule whose box is a text area (Workday's, ADP's and
// Lever's questions) is planned as one only where its question is an open one; a profile or legal question keeps the
// one-line box, and its profile answer.
describe("a text area's question, read as the box it asks for", () => {
  const EMPLOYER = 'Name of current employer';
  const AUTHORIZED = 'Are you legally authorized to work in the United States?';
  const YEARS = 'How many years of experience do you have?';
  // Workday's questionnaire, as its generic extractor sends a text area (engine/src/sites/myworkday/rules.ts
  // extractSectionRule).
  const WORKDAY: EngineRule[] = [
    { type: 'text', label: EMPLOYER, required: true, maxLength: 255, inputType: 'textarea' },
    { type: 'text', label: AUTHORIZED, required: true, inputType: 'textarea' },
    { type: 'number', label: YEARS, required: true, inputType: 'textarea' }];
  const workdayRun = (): AnswerRun => ({ ...runOf(), platform: 'workday' });

  it("writes the profile's current employer, work authorization and years, as one-line boxes keeping their maxlength",
    async () => {
      const { planner, requests } = realPlanner();
      const answer = await answerRules(deps(planner), workdayRun(), WORKDAY);
      expect(requests[0]!.map((spec) => [spec.label, spec.kind, spec.constraints.maxLength])).toEqual([
        [EMPLOYER, 'text', 255], [AUTHORIZED, 'text', undefined], [YEARS, 'text', undefined]]);
      expect(answer.fill_data_list).toEqual([{ name: EMPLOYER, value: 'Quillfeather Labs' },
        { name: AUTHORIZED, value: 'Yes' }, { name: YEARS, value: '7' }]);
    });

  it('writes them in a profile-only run too', async () => {
    const { planner } = realPlanner();
    const answer = await answerRules(deps(planner), { ...workdayRun(), noAi: true }, WORKDAY);
    expect(answer.fill_data_list).toEqual([{ name: EMPLOYER, value: 'Quillfeather Labs' },
      { name: AUTHORIZED, value: 'Yes' }, { name: YEARS, value: '7' }]);
  });

  it("writes the profile's name in Lever's preferred-name text area (fixtures/lever/zoox-fostercity)", async () => {
    const label = 'What is your preferred first name and last name? If your legal first and last name is your preferred '
      + 'name, you do not need to respond.';
    const { planner, requests } = realPlanner();
    const answer = await answerRules(deps(planner), { ...runOf(), platform: 'lever' },
      [{ type: 'text', label, inputType: 'textarea' }]);
    expect(requests[0]!.map((spec) => spec.kind)).toEqual(['text']);
    expect(answerOf(answer, label)).toBe('Alex');
  });

  // 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
  // profiles. They will be fetched from resume."): the run's profile (engine/service.ts) holds the resume's alone.
  it("keeps the lines of the resume's description in a work experience block's text area", async () => {
    const golden = goldenProfile();
    const description = 'Leads the ledger platform team.\nShipped the audit trail.';
    const own = golden.experience[0]!;
    const profile = runProfileOf(golden, { skills: [], roles: [{ company: own.company, title: own.title,
      startDate: null, description }] });
    const { planner, requests } = realPlanner(profile);
    const answer = await answerRules(deps(planner), { ...workdayRun(), profile }, [{ type: 'employment',
      label: 'Work Experience', options: [{ type: 'text', label: 'Role Description', inputType: 'textarea' }] }]);
    // A role's description keeps the text area it is (describesRole), so its lines stay.
    expect(requests[0]!.find((spec) => spec.section.block === 0)?.kind).toBe('textarea');
    expect((answer.profile_data.Employment as Array<Record<string, unknown>>)[0]!['Role Description'])
      .toBe(description);
  });

  it("plans no description for a role the run's resume lacks, never the profile's own", async () => {
    const golden = goldenProfile();
    const owns = golden.experience.map((entry) => entry.description ?? '').filter((text) => text !== '');
    expect(owns.length).toBeGreaterThan(0);
    const profile = runProfileOf(golden, { skills: [], roles: [{ company: 'Another Company', title: 'Chef',
      startDate: null, description: 'Cooked for the team.' }] });
    const { planner } = realPlanner(profile);
    const answer = await answerRules(deps(planner), { ...workdayRun(), profile }, [{ type: 'employment',
      label: 'Work Experience', options: [{ type: 'text', label: 'Description', inputType: 'textarea' }] }]);
    const employment = answer.profile_data.Employment as Array<Record<string, unknown>>;
    expect(employment[0]!.Description ?? '').toBe('');
    for (const text of [...owns, 'Cooked for the team.']) expect(JSON.stringify(answer)).not.toContain(text);
  });

  // 2026-12-15: Workday's "Role Description" was read as the role's title ("Role" before "Description" in
  // shared/engine-rows.ts entryCategoryOf, which entryPartOf reads), so a role the resume lacks got its title there.
  it("leaves Workday's Role Description empty, not the role's title, where the run's resume lacks the role", async () => {
    const golden = goldenProfile();
    const profile = runProfileOf(golden, { skills: [], roles: [{ company: 'Another Company', title: 'Chef',
      startDate: null, description: 'Cooked for the team.' }] });
    const { planner } = realPlanner(profile);
    const answer = await answerRules(deps(planner), { ...workdayRun(), profile }, [{ type: 'employment',
      label: 'Work Experience', options: [{ type: 'text', label: 'Role Description', inputType: 'textarea' }] }]);
    const employment = answer.profile_data.Employment as Array<Record<string, unknown>>;
    expect(employment[0]!['Role Description'] ?? '').toBe('');
  });

  it("still asks an open question in a text area for an ordinary draft, and a one-line box's for a line", async () => {
    const asked: DraftItem[] = [];
    const kinds: Array<[string, string]> = [];
    const planner: AnswererDeps['planner'] = {
      async request(message) {
        const specs = message.specs as unknown as FieldSpec[];
        kinds.push(...specs.map((spec): [string, string] => [spec.label, spec.kind]));
        const out = planFrame(inputOf(specs, { planKeys: message.planKeys as unknown as FieldKey[] }));
        asked.push(...(out.ask?.drafts ?? []));
        return { ok: true, data: { writes: [], awaiting: [] } };
      },
      async poll() {
        return { ok: true, data: { writes: [], awaiting: [] } };
      },
    };
    await answerRules(deps(planner), workdayRun(), [
      { type: 'text', label: 'Why do you want to work here?', required: true, inputType: 'textarea' },
      { type: 'text', label: 'What interests you about this role?', required: true }]);
    expect(kinds).toEqual([['Why do you want to work here?', 'textarea'],
      ['What interests you about this role?', 'text']]);
    expect(asked.map((item) => [item.question, item.length])).toEqual([['Why do you want to work here?', 'ordinary'],
      ['What interests you about this role?', 'line']]);
  });
});

// 2026-12-09 (salary FX5; the owner's decision on pay, D1).
describe("a number box's layout and pay units, from the reference's instructions", () => {
  it('asks a number box for one number, an amount of money where it asks pay, and keeps the units it names',
    async () => {
      const { planner, requests } = fakePlanner({});
      await answerRules(deps(planner), runOf(), [
        // careers-page's salary box (engine/src/sites/careers-page/rules.ts).
        { type: 'text', label: 'Expected Salary', description: 'Return a numeric value only (digits, optional decimal). '
          + 'Currency is US Dollar and period is Monthly; do not include symbols or units.' },
        // ADP MyJobs' amount (engine/src/sites/adp-myjobs/rules.ts).
        { type: 'text', label: 'Desired Salary - Amount', description: 'Return one non-negative number for the salary '
          + 'amount, without currency, grouping separators, a range, or a time period.' },
        // iCIMS's number fields (engine/src/sites/icims/answer.ts).
        { type: 'text', label: 'How many weeks of notice do you need?', description: 'Return an integer using digits '
          + 'only, between -2147483648 and 2147483647. Respect the unit in the question (for example weeks).' },
        { type: 'number', label: 'How many years of related experience do you have?' },
        { type: 'number', label: 'What is your desired salary?' },
        { type: 'text', label: 'Preferred name', description: 'Return the name the person goes by.' },
      ]);
      const specs = requests[0]!.specs as unknown as FieldSpec[];
      expect(specs.map((spec) => [spec.label, spec.constraints.format, spec.description])).toEqual([
        ['Expected Salary', 'currency', 'Pay period: Monthly\nCurrency: US Dollar'],
        ['Desired Salary - Amount', 'currency', ''],
        ['How many weeks of notice do you need?', 'integer', ''],
        ['How many years of related experience do you have?', 'number', ''],
        ['What is your desired salary?', 'currency', ''],
        ['Preferred name', undefined, ''],
      ]);
      // The planner reads the monthly box's period and currency (core/resolver/pay.ts payAskOf).
      const ask = payAskOf(specs[0]!);
      expect([ask.period, [...ask.currencies]]).toEqual(['month', ['USD']]);
    });

  // 2026-12-11 (the owner's Ashby report: Chrome logged 'The specified value "About 30%" cannot be parsed, or is out of
  // range'): Ashby's extractor marks an <input type="number"> with the description "number" alone.
  it("reads Ashby's number box as one, and never sends a number box words it cannot parse", async () => {
    const ashby = (label: string): EngineRule => ({ type: 'text', label, description: 'number' });
    const { planner, requests } = fakePlanner({
      'What percentage of your time is hands-on coding?': { kind: 'text', text: 'About 30%' },
      'How many direct reports have you managed?': { kind: 'text', text: '4' },
      'Years of Go': { kind: 'text', text: 'undefined' },
    });
    const answer = await answerRules(deps(planner), runOf(), [ashby('What percentage of your time is hands-on coding?'),
      ashby('How many direct reports have you managed?'), ashby('Years of Go')]);
    const specs = requests[0]!.specs as unknown as FieldSpec[];
    // Asked as a number box, the marker no page's words.
    expect(specs.map((spec) => [spec.constraints.format, spec.description])).toEqual([['number', ''], ['number', ''],
      ['number', '']]);
    expect(answer.fill_data_list).toEqual([{ name: 'How many direct reports have you managed?', value: '4' }]);
  });
});

// 2026-12-09 (the owner, on ADP Workforce Now's last step: "And if I select this selectbox, full name input field is
// appeared. it should be applied automatically too"): the engine sends the box and the name box its tick draws.
describe("ADP's self-attestation, answered", () => {
  const MESSAGE = 'I certify that I have read and understand the applicant instructions included with this application '
    + 'and that the answers given by me to the foregoing questions and statements made by me are complete and true to the '
    + 'best of my knowledge and belief.';
  const BOX: EngineRule = { type: 'checkbox', label: 'Self Attestation is required.', required: true,
    options: ['Yes, I agree to sign electronically.'], description: MESSAGE };
  const NAME: EngineRule = { type: 'text', label: 'Please type your full name.', required: true, maxLength: 255 };
  const adpRun = (): AnswerRun => ({ ...runOf(), platform: 'adp' });

  it('plans the box under its own words and the name box as an electronic signature', async () => {
    const { planner, requests } = realPlanner();
    await answerRules(deps(planner), adpRun(), [BOX, NAME]);
    expect(requests[0]!.map((spec) => [spec.label, spec.kind])).toEqual([
      ['Yes, I agree to sign electronically.', 'checkbox'], ['Please type your full name. electronic signature', 'text']]);
    // Anywhere else, the labels are the rules' own.
    const other = realPlanner();
    await answerRules(deps(other.planner), runOf(), [BOX, NAME]);
    expect(other.requests[0]!.map((spec) => spec.label)).toEqual(['Self Attestation is required.',
      'Please type your full name.']);
  });

  it("ticks the box and types the person's full legal name, under both Consent modes, each under its own label",
    async () => {
      const requiredOnly: Settings = { ...DEFAULT_SETTINGS, modes: { ...DEFAULT_SETTINGS.modes, consents: 'required' },
        preapprovedConsent: DEFAULT_SETTINGS.preapprovedConsent.filter((kind) => kind !== 'signature') };
      for (const settings of [DEFAULT_SETTINGS, requiredOnly]) {
        const { planner } = realPlanner(goldenProfile(), settings);
        const answer = await answerRules(deps(planner), adpRun(), [BOX, NAME]);
        expect(answer.fill_data_list).toEqual([
          { name: 'Self Attestation is required.', value: ['Yes, I agree to sign electronically.'] },
          { name: 'Please type your full name.', value: goldenProfile().identity.fullName }]);
      }
      // The name box alone, as the engine's combo round sends it once the tick drew it.
      const { planner } = realPlanner();
      const answer = await answerRules(deps(planner), adpRun(), [NAME]);
      expect(answerOf(answer, 'Please type your full name.')).toBe(goldenProfile().identity.fullName);
    });

  it('leaves an optional box under Required only, as any optional agreement', async () => {
    const requiredOnly: Settings = { ...DEFAULT_SETTINGS, modes: { ...DEFAULT_SETTINGS.modes, consents: 'required' } };
    const { planner } = realPlanner(goldenProfile(), requiredOnly);
    const answer = await answerRules(deps(planner), adpRun(), [{ ...BOX, required: false }]);
    expect(answer.fill_data_list).toEqual([]);
  });
});

// 2026-12-09 (the owner's decision D6: "Pay basis (Annually/Hourly): the profile's period, else the posting's, else
// Annually; the amount is written in that basis").
describe("ADP's desired salary: the pay basis first, the amount in it", () => {
  it('plans the pay basis with the currency, then the amount told the basis chosen', async () => {
    const { planner, requests } = fakePlanner({
      'What is your desired salary? pay basis': { kind: 'option', index: 1, cleanLabel: 'Hourly' },
      'What is your desired salary?': { kind: 'text', text: '60' } });
    const answer = await answerRules(deps(planner), { ...runOf(), platform: 'adp' }, [{ type: 'text', label: 'Email' },
      ...ADP_SALARY]);
    expect(requests.map((request) => request.specs.map((spec) => spec.label))).toEqual([
      ['What is your desired salary? pay basis', 'What is your desired salary? - Select currency type'],
      ['Email', 'What is your desired salary?']]);
    const amount = (requests[1]!.specs as unknown as FieldSpec[])[1]!;
    expect([amount.description, amount.constraints.format]).toEqual(['Pay basis: Hourly', 'currency']);
    expect(answerOf(answer, 'What is your desired salary? pay basis')).toBe('Hourly');
    expect(answerOf(answer, 'What is your desired salary?')).toBe('60');
  });

  it('chooses Annually where the planner chooses none, and asks the amount in it', async () => {
    const { planner, requests } = fakePlanner({});
    const answer = await answerRules(deps(planner), { ...runOf(), platform: 'adp' }, ADP_SALARY);
    expect((requests[1]!.specs as unknown as FieldSpec[])[0]!.description).toBe('Pay basis: Annually');
    expect(answerOf(answer, 'What is your desired salary? pay basis')).toBe('Annually');
  });

  it("writes the person's pay in its own period where the basis offers it", async () => {
    const hourly = realPlanner(paid({ min: 60, currency: 'CAD', period: 'hour' }));
    const byHour = await answerRules(deps(hourly.planner), { ...runOf(), platform: 'adp' }, ADP_SALARY);
    expect([answerOf(byHour, 'What is your desired salary? pay basis'),
      answerOf(byHour, 'What is your desired salary? - Select currency type'),
      answerOf(byHour, 'What is your desired salary?')]).toEqual(['Hourly', 'Canada Dollar ( CAD )', '60']);
    const yearly = realPlanner(paid({ min: 150_000, currency: 'EUR', period: 'year' }));
    const byYear = await answerRules(deps(yearly.planner), { ...runOf(), platform: 'adp' }, ADP_SALARY);
    expect([answerOf(byYear, 'What is your desired salary? pay basis'),
      answerOf(byYear, 'What is your desired salary? - Select currency type'),
      answerOf(byYear, 'What is your desired salary?')]).toEqual(['Annually', 'Euro Member Countries ( EUR )', '150000']);
  });

  // 2026-12-09 (wave 2: the owner's D1 and D1b): through the same planner, the engine's amount is TailorIT's AI's
  // figure under the same gate, asked with its pay context and bounded by D1.
  it("asks the amount's figure of TailorIT's AI with its pay context once the person allows it, and bounds it",
    async () => {
      const posting = { pay: { min: 200_000, max: 250_000, currency: 'USD', period: 'year' as const }, minYears: 5 };
      const target = paid({ min: 120_000, max: 150_000, currency: 'USD', period: 'year' });
      /** The real planFrame with `extra`; a poll answers each waiting key with the AI's `said`. */
      const aiPlanner = (said: string, extra: Partial<PlanInput>) => {
        const asked: AnswerItem[] = [];
        let last: FieldSpec[] = [];
        const rows = (out: PlanOutput) => ({ writes: out.writes.map((write) => ({ key: write.key, value: write.value })),
          awaiting: out.awaiting as string[], results: out.results.map((row) => ({ key: row.key, label: row.label,
            category: row.category, reason: row.reason })) });
        const planner: AnswererDeps['planner'] = {
          async request(message) {
            last = message.specs as unknown as FieldSpec[];
            const out = planFrame(inputOf(last, { profile: target, ...extra,
              planKeys: message.planKeys as unknown as FieldKey[] }));
            asked.push(...(out.ask?.answers ?? []));
            return { ok: true, data: rows(out) };
          },
          async poll(message) {
            const keys = message.keys as unknown as FieldKey[];
            const answers = new Map<string, AnswerVerdict>(keys.map((key) => [key, { key, kind: 'text', text: said,
              basis: 'profile', taskId: 'task-pay' }]));
            return { ok: true, data: rows(planFrame(inputOf(last, { profile: target, ...extra, planKeys: keys,
              ai: { verdicts: new Map(), classifications: new Map(), answers } }))) };
          },
        };
        return { planner, asked };
      };
      const amountOf = async (said: string, extra: Partial<PlanInput>) => {
        const { planner, asked } = aiPlanner(said, extra);
        const answer = await answerRules(deps(planner), { ...runOf(), platform: 'adp', profile: target }, ADP_SALARY);
        return { asked, amount: answerOf(answer, 'What is your desired salary?') };
      };
      const kept = await amountOf('180000', { payToAi: true, posting, keepWithinPosted: true });
      expect(kept.asked.map((item) => [item.question, item.scope, item.pay?.fieldPeriod, item.pay?.keepWithinPosted]))
        .toEqual([['What is your desired salary?', 'all', 'year', true]]);
      expect(kept.asked[0]!.pay).toMatchObject({ target: { min: 120_000, max: 150_000 }, posted: posting.pay,
        requiredYears: 5, fieldCurrency: 'USD' });
      expect(kept.amount).toBe('200000');
      expect((await amountOf('180000', { payToAi: true, posting })).amount).toBe('150000');
      // Without the notice accepted: never asked, the profile's minimum (D1).
      const before = await amountOf('180000', { posting });
      expect([before.asked, before.amount]).toEqual([[], '120000']);
    });

  it('asks a monthly pay in the basis it chose, never a monthly figure under Annually', async () => {
    const monthly = realPlanner(paid({ min: 8000, currency: 'USD', period: 'month' }));
    const answer = await answerRules(deps(monthly.planner), { ...runOf(), platform: 'adp' }, ADP_SALARY);
    expect(answerOf(answer, 'What is your desired salary? pay basis')).toBe('Annually');
    expect(monthly.requests[1]![0]!.description).toBe('Pay basis: Annually');
    expect(answerOf(answer, 'What is your desired salary?')).not.toBe('8000');
  });
});

describe("an engine run's frame report", () => {
  const snapshot = {
    fields: [{ label: 'First Name', required: true }, { label: 'Email', required: true },
      { label: 'Why Acme?', required: false }],
    filled: ['First Name'],
    missing: ['Email'],
    current: 'Why Acme?',
    sections: [{ type: 'education', label: 'Education', rows: [{ title: 'UT Austin', status: 'filled' }] }],
  };

  it('shows the fills mid-run, with what is left pending', () => {
    const report = engineReport({ runId: 'run-1', frameId: 0, platform: 'greenhouse', snapshot, status: 'fill-step',
      now: 1 });
    expect(report.fields.map((row) => [row.label, row.status])).toEqual([['First Name', 'filled'], ['Email', 'flagged'],
      ['Why Acme?', 'skipped'], ['Education 1: UT Austin', 'filled']]);
    expect(report.filling).toEqual({ current: 'engine|why-acme', pending: ['engine|why-acme'] });
    expect(report.fields[1]!.needsUserAction).toBe(true);
  });

  it('rests with a required field it missed flagged and an optional one left, and skipped after a stop', () => {
    const review = engineReport({ runId: 'run-1', frameId: 0, platform: 'greenhouse', snapshot, status: 'review', now: 1 });
    expect(review.filling).toBeUndefined();
    expect(review.fields[1]).toMatchObject({ status: 'flagged', needsUserAction: true });
    expect(review.fields[2]).toMatchObject({ status: 'skipped', reason: 'no-profile-value', needsUserAction: false });
    const stopped = engineReport({ runId: 'run-1', frameId: 0, platform: 'greenhouse', snapshot, status: 'stopped',
      now: 1 });
    expect(stopped.fields[2]).toMatchObject({ status: 'skipped', reason: 'user-stopped' });
  });

  it('keys two fields of the same label apart', () => {
    const report = engineReport({ runId: 'run-1', frameId: 2, platform: 'workday', status: 'review', now: 1,
      snapshot: { fields: [], filled: [], missing: [], current: null, sections: [{ type: 'employment', label: '',
        rows: [{ title: '', status: 'missing' }, { title: '', status: 'missing' }] }] } });
    expect(report.fields.map((row) => row.key)).toEqual(['engine|employment|0', 'engine|employment|1']);
    expect(report.fields.map((row) => row.section)).toEqual(['experience[0]', 'experience[1]']);
  });

  it("lists a section's rows as the panel's entries, each field with its own status, its own line once", () => {
    const report = engineReport({ runId: 'run-1', frameId: 0, platform: 'smartrecruiters', status: 'review', now: 1,
      snapshot: { fields: [{ label: 'First name', required: true }, { label: 'Employment', required: false }],
        filled: ['First name'], missing: ['Title'], current: null, sections: [{ type: 'employment', label: 'Employment',
          rows: [{ index: 0, title: 'Quillfeather Labs', status: 'missed', fields: [
            { label: 'Title *', status: 'missed', required: true }, { label: 'Company', status: 'filled', required: true },
            { label: 'I currently work here', status: 'filled' }] }] }] } });
    expect(report.fields.map((row) => [row.label, row.section, row.category, row.status])).toEqual([
      ['First name', 'Application', 'unknown', 'filled'],
      ['Title', 'experience[0]', 'experience.title', 'flagged'],
      ['Company', 'experience[0]', 'experience.company', 'filled'],
      ['I currently work here', 'experience[0]', 'experience.current', 'filled'],
    ]);
  });
});

describe("the reference's year-first dates", () => {
  it('writes a month and year, and a full date where the field is a date, year first', () => {
    expect(yearFirst('06/2021', false)).toBe('2021-06');
    expect(yearFirst('6/2021', true)).toBe('2021-06');
    expect(yearFirst('06/15/2021', true)).toBe('2021-06-15');
    expect(yearFirst('06/15/2021', false)).toBe('06/15/2021');
    expect(yearFirst('2021-06', true)).toBe('2021-06');
    expect(yearFirst(['Yes'], true)).toEqual(['Yes']);
  });
});
