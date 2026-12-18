// 2026-12-14 (the cross-check of the basic information, findings 6, 10, 11 and 13; the owner, 2026-12-13: "... should
// be in profile info. so they should be filled from profile(not AI, or the other)"; "Profile should include all
// possible choice"): five of the side panel's Profile "?"s, and sentences of the docs, said what the extension does not
// do. Each "?" is pinned here beside what the plan does for the cases it names, so the words and the rules change
// together; each stale sentence of the docs stays gone, and each corrected one is there. TailorIT's Profile page says
// the same words (its WhatsApp and other-jobs tips since this test showed them untrue: a yes to texts never ticks a box
// also about WhatsApp that the person did not choose, the review of 2026-12-13). 2026-12-14 (the owner, answering
// docs/OWNER-QUESTIONS.md item 500, finding 4: "Tick them all (Recommended)": only for days, shifts and kinds of work,
// and only when every box matches a choice in the profile; the safety rule still applies to every other group): the
// docs that said such a group is left for the person now say it is ticked whole, beside what the plan does.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COPY } from '../src/shared/copy';
import { fieldOf, goldenProfile, planOf, settingsWith, specOf } from '../src/core/plan/plan.testkit';
import type { PlanInput } from '../src/core/plan/types';
import type { FieldSpec } from '../src/core/types/field';
import type { Profile } from '../src/core/types/profile';
import { DEFAULT_SETTINGS } from '../src/core/types/settings';

const WORDS = COPY.profile;
const golden = goldenProfile();
const YES_NO = ['Yes', 'No'];
/** The defaults: Consent boxes All, AI answers All. */
const ALL = settingsWith();
const REQUIRED_ONLY = settingsWith({ modes: { ...DEFAULT_SETTINGS.modes, consents: 'required' } });
const PROFILE_ONLY = settingsWith({ modes: { ...DEFAULT_SETTINGS.modes, ai: 'profile' } });
const naming = (identity: Partial<Profile['identity']>): Profile => ({ ...golden,
  identity: { ...golden.identity, ...identity } });
const choosing = (preferences: Partial<Profile['preferences']>, base: Profile = golden): Profile => ({ ...base,
  preferences: { ...base.preferences, ...preferences } });

/** What the plan does with one field: what it writes ('check', an option's label or a text; undefined for nothing),
 *  whether the row is left for the person, and whether TailorIT's AI is asked anything about it. */
function outcome(spec: FieldSpec, extra: Partial<PlanInput> = {}) {
  const output = planOf([spec], extra);
  const { write, row } = fieldOf(output, spec);
  const value = write?.value;
  const written = value === undefined ? undefined
    : value.kind === 'option' ? value.cleanLabel : value.kind === 'text' ? value.text
      : value.kind === 'options' ? value.cleanLabels.join(', ') : value.kind;
  const ask = output.ask;
  const asksAi = [...(ask?.answers ?? []), ...(ask?.classify ?? []), ...(ask?.drafts ?? [])]
    .some((item) => item.key === spec.key);
  return { written, yours: row.needsUserAction, asksAi };
}

describe('the Profile’s "?"s, each beside what the plan does (the cross-check of 2026-12-14)', () => {
  it('preferred first name: "I have a preferred or chosen name" is Yes when it differs from the first name, else No', () => {
    expect(WORDS.preferredHelp).toBe(
      '"I have a preferred or chosen name" is answered Yes when it differs from your first name (No otherwise).');
    const question = specOf('I have a preferred or chosen name', 'radio', { optionLabels: YES_NO });
    const first = golden.identity.firstName;
    expect(outcome(question, { profile: naming({ preferredName: 'AJ' }) }).written).toBe('Yes');
    // Set to the first name, in any letter case, or not set: No (the old "?" said a set name answers Yes).
    for (const preferredName of [first, first.toLowerCase(), undefined]) {
      expect(outcome(question, { profile: naming({ preferredName }) }).written, String(preferredName)).toBe('No');
    }
  });

  it('other names: whole names typed, a box for one part left for you, a Yes/No Yes when you list any', () => {
    expect(WORDS.otherNamesHelp).toBe('Full names you have used; a box for one part (Maiden Name) is left for you; a '
      + 'Yes/No on other names is Yes when you list any, else yours.');
    const listed = naming({ otherNames: ['Alex Smith', 'Alexandra Rivera'] });
    expect(outcome(specOf('Other names used', 'text'), { profile: listed }).written)
      .toBe('Alex Smith, Alexandra Rivera');
    for (const label of ['Maiden Name', 'Former Last Name']) {
      expect(outcome(specOf(label, 'text'), { profile: listed }), label)
        .toEqual({ written: undefined, yours: true, asksAi: false });
    }
    const asked = specOf('Have you ever used any other names?', 'radio', { optionLabels: YES_NO });
    expect(outcome(asked, { profile: listed })).toEqual({ written: 'Yes', yours: false, asksAi: false });
    expect(outcome(asked, { profile: naming({ otherNames: [] }) }))
      .toEqual({ written: undefined, yours: true, asksAi: false });
  });

  it('WhatsApp, Not set: a box only about WhatsApp stays unticked; one also about texts stays unticked after a No to texts', () => {
    expect(WORDS.whatsappMessagesHelp).toBe('Not set: a box only about WhatsApp stays unticked, as before this choice '
      + 'existed; one also about texts stays unticked after a No to texts.');
    // The old "?" said the Consent boxes setting decides: under All it would tick these.
    expect(WORDS.whatsappMessagesHelp).not.toMatch(/Consent boxes|follows the text message choice/);
    for (const settings of [ALL, REQUIRED_ONLY]) {
      for (const label of ['I consent to receiving WhatsApp messages', 'WhatsApp Opt-in']) {
        const box = specOf(label, 'checkbox');
        expect(outcome(box, { settings }).written, label).toBeUndefined();
        // Read as WhatsApp: the person's own yes ticks it.
        expect(outcome(box, { settings, profile: choosing({ whatsappMessages: true }) }).written, label).toBe('check');
      }
      const both = specOf('I consent to receive text messages about my application and WhatsApp messages', 'checkbox');
      expect(outcome(both, { settings, profile: choosing({ textMessages: false }) }).written).toBeUndefined();
      expect(outcome(both, { settings, profile: choosing({ textMessages: true, whatsappMessages: true }) }).written)
        .toBe('check');
    }
  });

  // 2026-12-14 (the text fixer's second pass): a Yes/No the old reading took for another consent follows Consent boxes
  // as a box does, so the "?" no longer says every Yes/No is the person's (nor does TailorIT's Profile page).
  // 2026-12-17 (§74; the owner, asked what a box of TailorIT's "I agree to" row left unselected means: "Leave it
  // unanswered"): every question about other jobs not chosen is the person's now, that one too (it was Yes under All,
  // unanswered under Required only); a box is read as before. The setting by the name Options shows, "Tick every
  // agreement box" (TailorIT's Profile page says it so), never "Consent boxes".
  it('other jobs, Not set: a question is yours, "Consider me" stays unticked, one read before as another consent follows Tick every agreement box', () => {
    expect(WORDS.otherJobsHelp).toBe('Not set: a question is yours; "Consider me" stays unticked; a box read before as '
      + 'another consent follows Tick every agreement box.');
    expect(WORDS.otherJobsHelp).not.toMatch(/Consent boxes/);
    const consider = specOf('Consider me for other positions', 'checkbox');
    const another = specOf('Contact me about future opportunities', 'checkbox');
    expect(outcome(consider, { settings: ALL }).written).toBeUndefined();
    expect(outcome(consider, { settings: REQUIRED_ONLY }).written).toBeUndefined();
    expect(outcome(consider, { settings: REQUIRED_ONLY, profile: choosing({ otherJobs: true }) }).written).toBe('check');
    expect(outcome(another, { settings: ALL }).written).toBe('check');
    expect(outcome(another, { settings: REQUIRED_ONLY }).written).toBeUndefined();
    // A question is the person's under either setting, the one read before as another consent too; chosen, Yes.
    const contact = specOf('May we contact you about future job opportunities?', 'radio', { optionLabels: YES_NO });
    const question = specOf('Would you like to be considered for other positions now or in the future?', 'radio',
      { optionLabels: YES_NO });
    for (const settings of [ALL, REQUIRED_ONLY]) {
      for (const asked of [contact, question]) {
        expect(outcome(asked, { settings }), asked.label).toEqual({ written: undefined, yours: true, asksAi: false });
        expect(outcome(asked, { settings, profile: choosing({ otherJobs: true }) }).written, asked.label).toBe('Yes');
      }
    }
  });

  // 2026-12-16 (the owner: "If these value is empty, you should leave them for the user(don't make it)"): a Yes/No the
  // profile does not decide is left for the person under every AI setting; the AI no longer guesses it under All.
  it('"Were you referred by an employee?", Not set: No from a job board; else left for you, never the AI’s guess', () => {
    expect(WORDS.referredByEmployeeHelp).toBe('Not set: No when your usual source is a job board, site or event; '
      + 'else it is left for you, never answered by AI.');
    const question = specOf('Were you referred by a current employee?', 'radio', { optionLabels: YES_NO });
    const name = specOf('Referrer Name', 'text', { required: true });
    // The golden profile heard of the job on LinkedIn, a job board.
    expect(outcome(question).written).toBe('No');
    const person: Profile = { ...golden, referralSource: { id: 'employee-referral' } };
    expect(outcome(name, { profile: person })).toEqual({ written: undefined, yours: true, asksAi: false });
    for (const settings of [ALL, REQUIRED_ONLY, PROFILE_ONLY]) {
      const left = outcome(question, { profile: person, settings });
      expect(left.asksAi).toBe(false);
      expect(left.written).toBeUndefined();
    }
  });

  // 2026-12-17 (§74; the owner: "Leave it unanswered"): a question about texts not chosen is the person's, under either
  // setting (it was Yes under All); a box as before, by the setting's own name, "Tick every agreement box".
  it('text messages, Not set: a question is yours; a text-message box is ticked while Tick every agreement box is on', () => {
    expect(WORDS.textMessagesHelp).toBe('Not set: a question about texts is yours; a text message box is ticked while '
      + 'Tick every agreement box is on.');
    expect(COPY.settingsView.checks.consents).toBe('Tick every agreement box');
    const box = specOf('I would like to receive text messages to this number about my job application', 'checkbox');
    expect(outcome(box, { settings: ALL }).written).toBe('check');
    expect(outcome(box, { settings: REQUIRED_ONLY }).written).toBeUndefined();
    const question = specOf('May we send you text messages about your application?', 'radio', { optionLabels: YES_NO });
    for (const settings of [ALL, REQUIRED_ONLY]) {
      expect(outcome(question, { settings })).toEqual({ written: undefined, yours: true, asksAi: false });
      expect(outcome(question, { settings, profile: choosing({ textMessages: true }) }).written).toBe('Yes');
    }
  });
});

describe('the docs, as the cross-check of 2026-12-14 corrected them', () => {
  const doc = (name: string) => readFileSync(new URL(`../docs/${name}`, import.meta.url), 'utf8');

  it('never says the Consent boxes setting alone decides a WhatsApp or other-jobs box left Not set', () => {
    expect(doc('SPEC-AMENDMENTS.md')).not.toContain('With no choice, the Consent boxes setting decides, as before.');
    expect(doc('SPEC-AMENDMENTS.md')).toContain('a WhatsApp or other-jobs box is read as before those choices existed, '
      + 'never by that setting alone');
    expect(doc('PRIVACY.md')).not.toContain('With no choice, the Consent boxes setting decides as before (a WhatsApp');
    expect(doc('PRIVACY.md')).toContain('a WhatsApp or other-jobs box is read as it was before those kinds existed, '
      + 'never by that setting alone');
    // 2026-12-14 (the text fixer's second pass): nor that every other-jobs Yes/No is the person's.
    expect(doc('ARCHITECTURE.md')).toContain('The other-jobs "?" (since the second pass of 2026-12-14) says a Yes/No is '
      + 'the person\'s only where no consent was read in it before');
  });

  // 2026-12-14: 1 MiB and 112 KiB since the owner's form reports, with the owner's yes; 96 KiB stays in its history.
  it('says the content script’s budget was 1 MiB and 96 KiB, now 112 KiB, and that the e2e spec expects basicInfo', () => {
    const architecture = doc('ARCHITECTURE.md');
    expect(architecture).not.toContain('is exceeded (above) until the core\'s new rule tables');
    expect(architecture).not.toMatch(/still expects a classify body without `?basicInfo/);
    expect(architecture).toContain('since 2026-12-13, 1 MiB and 96 KiB for the basic information\'s label rules, which '
      + 'the content script holds through `plan/attestation.ts`\'s `classifyField`');
    expect(architecture).toContain('`e2e/specs/29-ai-steps.spec.ts` expects the classify body\'s `basicInfo: true`');
    expect(architecture).toContain('since 2026-12-14, 1 MiB and 112 KiB for the owner\'s form reports and the screening '
      + 'categories, with the owner\'s yes');
    expect(architecture).toContain('`e2e/specs/29-ai-steps.spec.ts` expects the classify body\'s `screening: true`');
  });

  it('says a known question\'s category is any well-formed name, and asks the owner about the cross-check', () => {
    const contract = doc('CONTRACT.md');
    expect(contract).not.toContain('`z.enum(AUTOFILL_FIELD_CATEGORIES).nullable().optional()`): the category');
    expect(contract).toContain('`z.string().regex(CATEGORY_NAME).nullable().optional()`');
    const owner = doc('OWNER-QUESTIONS.md');
    expect(owner).toContain('## 25. The cross-check of the basic information (2026-12-14;');
  });

  // 2026-12-14 (the owner: "Tick them all (Recommended)"): the docs said a group the person's choices cover whole is
  // left for them; the plan now ticks it for days, shifts and kinds of work alone, and still stops every other group.
  it('says a group of the person’s own days, shifts or kinds of work is ticked whole, and every other group still stopped', () => {
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const group = specOf('Which days are you available to work?', 'checkbox-group', { optionLabels: days });
    const everyDay = choosing({ availableDays: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] });
    expect(outcome(group, { profile: everyDay })).toEqual({ written: days.join(', '), yours: false, asksAi: false });
    const skills = specOf('Which of these skills apply to you?', 'checkbox-group', {
      optionLabels: ['TypeScript', 'PostgreSQL', 'Kubernetes'] });
    expect(fieldOf(planOf([skills]), skills)).toMatchObject({ write: undefined,
      row: { status: 'blocked', reason: 'mark-all-aborted' } });

    const architecture = doc('ARCHITECTURE.md');
    expect(architecture).not.toContain('finding 4, left as it was');
    expect(architecture).not.toContain('finding 4; not changed in this build');
    expect(architecture).toContain('The one exception (the owner\'s "Tick them all (Recommended)" of 2026-12-14: only '
      + 'for days, shifts and kinds of work, and only when every box matches a choice in the profile');
    expect(architecture).toContain('any other group the profile would tick whole (three languages of three, every '
      + 'skill a list offers) is still left for them by the mark-all check');
    const amendments = doc('SPEC-AMENDMENTS.md');
    expect(amendments).not.toContain('found this and left it as it was');
    expect(amendments).toContain('\n## 44. A group of the person\'s own days, shifts or kinds of work ticked whole '
      + '(the owner, 2026-12-14)\n\nAmends SPEC SECURITY RULES 4');
    expect(amendments).toContain('Since §44 the Guard\'s mark-all check lets a group of the person\'s own days, '
      + 'shifts or kinds of work be ticked whole');
    const design = doc('design/core.md');
    expect(design).toContain('- **The owner\'s one exception** (2026-12-14, "Tick them all (Recommended)"');
    expect(design).toContain('   - **Amended (the owner, 2026-12-14: "Tick them all (Recommended)"; '
      + 'docs/SPEC-AMENDMENTS.md §44):**');
    const item = doc('OWNER-QUESTIONS.md').split('\n').find((line) => line.startsWith('500. '));
    expect(item).toMatch(/^500\. \*\*Ask \(a list where every option is yours\)\.\*\*/);
    expect(item).toContain('**Answered (your decision of 2026-12-14, "Tick them all (Recommended)"; SPEC-AMENDMENTS '
      + '§44):** a group of days, shifts or kinds of work is ticked whole');
  });
});
