import { describe, expect, it } from 'vitest';
import type { WriteValue } from '../../core/types/intent';
import { goldenProfile } from '../../core/plan/plan.testkit';
import {
  answerRules, kindOf, valueOfWrite, yearFirst, type AnswererDeps, type AnswerRun, type EngineRule,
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
    expect(kindOf({ type: 'date' })).toBe('date');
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

  it("refuses when the planner refuses the run", async () => {
    const planner: AnswererDeps['planner'] = {
      request: async () => ({ ok: false, error: 'stale-run' }) as never,
      poll: async () => ({ ok: false, error: 'stale-run' }) as never,
    };
    await expect(answerRules(deps(planner), runOf(), [{ type: 'text', label: 'First Name' }])).rejects
      .toThrow('plan_stale-run');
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

  it('keeps the legend where its boxes are not the disability answers (iCIMS asks its veteran question under it)', async () => {
    const { planner, requests } = fakePlanner({});
    await answerRules(deps(planner), { ...runOf(), platform: 'icims' }, [{ type: 'radio',
      label: 'Please check one of the boxes below:', options: ['I identify as one or more of the classifications of '
        + 'protected veteran listed above', 'I am not a protected veteran', "I don't wish to answer"] }]);
    expect(requests[0]!.specs.map((spec) => spec.label)).toEqual(['Please check one of the boxes below:']);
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
