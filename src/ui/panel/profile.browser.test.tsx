/*
 * The side panel's "Your autofill information" editor (v3 Phase 3b, Profile.tsx), over the scripted worker: it reads
 * the profile with panel/profile and shows it; an edit saves with panel/saveProfile from the revision it read, the
 * sensitive part only when it was shared; the contract's save checks stop a save and say why, next to the field and
 * above Save; a connection without profile:write sees it read-only; a conflict offers Load the latest, which keeps the
 * person's edits on the latest; the note's flagged lines are named; Back closes it. The review of v3 Phase 3b: an email
 * that is the account's sign-in address stays '' ("follow the account"); countries are chosen from the ISO list; dates
 * are month pickers; an expected pay of 0 is said in a person's words. 2026-12-15 (the owner: "For autofill, It won't
 * use Skills and description on each role on work experience on profiles. They will be fetched from resume."): no
 * skills or role description is shown, edited or filled from a resume; both are saved exactly as read; Resume to attach
 * lists the resumes alone (panel/resumeFacts `facts: false`), with its own Try Again (2026-12-15, review: usable on a
 * read-only connection too), read again when Load the latest names a resume it lacks, and a full list never calls the
 * profile's resume gone.
 */
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  blankEmployerDetails, EMPTY_AUTOFILL_PROFILE, EMPTY_AUTOFILL_SENSITIVE, type AutofillProfile,
  type AutofillSensitive,
} from '../../contract/tailorit';
import type { ProfileView } from '../../messaging/schemas';
import { COPY } from '../../shared/copy';
import { adoptPageStyles } from '../page/styles';
import { SignUpSlot } from '../page/signup-slot';
import { authStatus, button, click, createFakeWorker, mount, settle, typeInto, unmountAll, type FakeWorker } from '../ui.testkit';
import { ProfileEditor } from './Profile';

const WORDS = COPY.profile;
const TAILORIT = 'http://localhost:3190/settings/autofill';

const PROFILE: AutofillProfile = {
  ...EMPTY_AUTOFILL_PROFILE,
  name: { ...EMPTY_AUTOFILL_PROFILE.name, first: 'Morgan', last: 'Lee' },
  contact: { ...EMPTY_AUTOFILL_PROFILE.contact, email: 'morgan@example.test',
    address: { ...EMPTY_AUTOFILL_PROFILE.contact.address, city: 'Austin', country: 'US' } },
  experience: [{ id: 'job1', company: 'Northwind', title: 'Engineer', location: { city: '', region: '', country: null },
    startDate: '2021-09', endDate: null, current: true, description: '', ...blankEmployerDetails() }],
  skills: ['TypeScript', 'PostgreSQL'],
  anythingElse: 'I prefer remote roles.\nI hold a work visa.\nI like small teams.\nMy salary is 150k.',
};

// 2026-12-17 (§75): the row's own answer to "Are you a citizen of …?", which the panel shows nowhere, saved as read.
const SENSITIVE: AutofillSensitive = {
  ...EMPTY_AUTOFILL_SENSITIVE,
  workAuthorization: [{ country: 'US', citizen: { state: 'value', value: true },
    authorized: { state: 'value', value: true },
    sponsorshipNow: { state: 'value', value: false }, sponsorshipFuture: { state: 'declined' },
    status: { state: 'value', value: 'citizen' } }],
};

function view(overrides: Partial<ProfileView> = {}): ProfileView {
  return { revision: 7, profile: PROFILE, flaggedLines: [], canWrite: true,
    sensitive: { state: 'shared', value: SENSITIVE }, ...overrides };
}

/** A worker that answers panel/profile with `answer`, and panel/saveProfile with `saved` (saved, revision 8, by
 *  default). */
function worker(answer: ProfileView | null = view(), saved: Record<string, unknown> = { outcome: 'saved', revision: 8,
  flaggedLines: [] }): FakeWorker {
  const fake = createFakeWorker();
  fake.on('panel/profile', () => (answer === null ? { ok: false, error: 'unavailable' } : { ok: true, data: answer }));
  fake.on('panel/saveProfile', () => ({ ok: true, data: saved }));
  return fake;
}

async function open(fake: FakeWorker, onClose: () => void = () => undefined): Promise<HTMLElement> {
  adoptPageStyles(document);
  const root = await mount(<ProfileEditor platform={fake.platform} onClose={onClose} tailoritUrl={TAILORIT} />);
  await settle();
  return root;
}

/** The control a visible or hidden label names, exactly (the first, where several share it). */
function control<T extends HTMLElement = HTMLInputElement>(root: ParentNode, label: string): T {
  const named = [...root.querySelectorAll('label')]
    .find((each) => each.textContent?.trim() === label && each.htmlFor !== '');
  const found = named === undefined ? null : document.getElementById(named.htmlFor);
  if (found === null) throw new Error(`no control labelled ${label}`);
  return found as T;
}

/** Chooses an option of a list as the person would. */
async function choose(select: HTMLSelectElement, value: string): Promise<void> {
  await act(async () => {
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

const saves = (fake: FakeWorker) => fake.sentOfType('panel/saveProfile');

afterEach(() => unmountAll());

describe('Your autofill information (v3 Phase 3b)', () => {
  it('reads the profile once and shows it, section by section', async () => {
    const fake = worker();
    const root = await open(fake);
    expect(fake.sentOfType('panel/profile')).toHaveLength(1);
    expect(root.querySelector('h2')?.textContent).toBe(WORDS.heading);
    expect(control(root, WORDS.fields.first).value).toBe('Morgan');
    // The account's own sign-in address (auth/status names it): shown empty, and named under the box.
    const email = control(root, WORDS.fields.email);
    expect(email.value).toBe('');
    expect(document.getElementById(email.getAttribute('aria-describedby')!)?.textContent)
      .toBe(WORDS.emailHelp('morgan@example.test'));
    expect(control<HTMLSelectElement>(root, WORDS.fields.country).value).toBe('US');
    expect(control(root, WORDS.fields.company).value).toBe('Northwind');
    expect(control<HTMLTextAreaElement>(root, WORDS.fields.anythingElse).value).toBe(PROFILE.anythingElse);
    // 2026-12-06: the sections by category, each category's panel in the dialog's order. 2026-12-13: Contact
    // Preferences and Work And Availability after Preferences. 2026-12-15: no Skills.
    expect([...root.querySelectorAll('[data-profile-section] h3')].map((heading) => heading.textContent)).toEqual([
      WORDS.sections.personal, WORDS.sections.links, WORDS.infoSections.workAuthorization, WORDS.infoSections.eeo,
      WORDS.infoSections.legal, WORDS.sections.experience, WORDS.sections.education,
      WORDS.infoSections.languages, WORDS.sections.certifications, WORDS.sections.preferences,
      WORDS.sections.contactPreferences, WORDS.sections.workAvailability,
      WORDS.infoSections.compensation, WORDS.sections.anythingElse, WORDS.infoSections.defaultResume,
      WORDS.infoSections.resumeTemplates, WORDS.infoSections.letterTemplates, WORDS.categories.signup]);
    // 2026-12-15 (header): a role is its company, title and dates; Work Experience's "?" says where the rest comes
    // from, and no visible line does.
    const experience = root.querySelector('[data-profile-section="experience"]')!;
    expect(experience.querySelector(':scope > .tia-profile__headrow [role="tooltip"]')?.textContent)
      .toBe(WORDS.experienceHelp);
    expect(experience.querySelector('textarea')).toBeNull();
    // The shared sensitive part: a yes, a no and a decline, as each answer's three states.
    expect(control<HTMLSelectElement>(root, WORDS.fields.authorized).value).toBe('yes');
    expect(control<HTMLSelectElement>(root, WORDS.fields.sponsorshipNow).value).toBe('no');
    expect(control<HTMLSelectElement>(root, WORDS.fields.sponsorshipFuture).value).toBe('declined');
    expect(control<HTMLSelectElement>(root, WORDS.fields.workStatus).value).toBe('v:citizen');
    // No value is put in an attribute: only inputs' own values hold it.
    const attributes = [...root.querySelectorAll('*')].flatMap((el) => [...el.attributes]
      .filter((attribute) => attribute.name !== 'value').map((attribute) => attribute.value));
    for (const text of ['Morgan', 'Northwind', 'Austin', 'morgan@example.test', '2021-09']) {
      expect(attributes.some((value) => value.includes(text))).toBe(false);
    }
    expect(root.querySelector<HTMLAnchorElement>('a[data-tailorit-link="autofill"]')?.href).toBe(TAILORIT);
  });

  it('saves an edit with the revision it read, the profile and the shared sensitive part, then Saved', async () => {
    const fake = worker();
    const root = await open(fake);
    const save = () => button(root, WORDS.save)!;
    expect(save().disabled).toBe(true);
    await typeInto(control(root, WORDS.fields.first), 'Morgana');
    await choose(control<HTMLSelectElement>(root, WORDS.fields.sponsorshipFuture), 'yes');
    expect(save().disabled).toBe(false);
    await click(save());
    expect(saves(fake)).toHaveLength(1);
    const body = saves(fake)[0]!;
    expect(body.revision).toBe(7);
    const profile = body.profile as AutofillProfile;
    expect(profile.name.first).toBe('Morgana');
    // 2026-12-15: the skills as read (none edited here).
    expect(profile.skills).toEqual(['TypeScript', 'PostgreSQL']);
    expect(profile.experience[0]!.company).toBe('Northwind');
    expect((body.sensitive as AutofillSensitive).workAuthorization[0]!.sponsorshipFuture).toEqual({ state: 'value',
      value: true });
    expect(root.querySelector('[data-profile-outcome="saved"]')?.textContent).toBe(WORDS.saved);
    expect(save().disabled).toBe(true);
    // The next save names the revision TailorIT answered.
    await typeInto(control(root, WORDS.fields.last), 'Leigh');
    await click(save());
    expect(saves(fake)[1]!.revision).toBe(8);
  });

  // 2026-12-17 (§75): the panel shows no citizen answer, and TailorIT refuses one that disagrees with the status, so a
  // status chosen here takes it along where they would disagree, and leaves it as read where they agree.
  it('saves a status chosen against the row’s citizen answer with that answer following it (2026-12-17)', async () => {
    const fake = worker();
    const root = await open(fake);
    const status = () => control<HTMLSelectElement>(root, WORDS.fields.workStatus);
    await choose(status(), 'v:work-visa');
    await click(button(root, WORDS.save)!);
    const first = (saves(fake)[0]!.sensitive as AutofillSensitive).workAuthorization[0]!;
    expect(first.status).toEqual({ state: 'value', value: 'work-visa' });
    expect(first.citizen).toEqual({ state: 'value', value: false });
    // Prefer not to say beside the No: nothing disagrees, the No stays.
    await choose(status(), 'declined');
    await click(button(root, WORDS.save)!);
    expect((saves(fake)[1]!.sensitive as AutofillSensitive).workAuthorization[0]!.citizen)
      .toEqual({ state: 'value', value: false });
    // Citizen again: the answer follows to Yes.
    await choose(status(), 'v:citizen');
    await click(button(root, WORDS.save)!);
    expect((saves(fake)[2]!.sensitive as AutofillSensitive).workAuthorization[0]!.citizen)
      .toEqual({ state: 'value', value: true });
  });

  // s2 profile (snapshot round 2, 2026-11-07): TailorIT's new profile values, edited here too (decision 16).
  it('edits the values snapshot round 2 added: a handle saved as its link, the phone type, places, a certification and the new sensitive answers', async () => {
    const fake = worker();
    const root = await open(fake);
    await typeInto(control(root, WORDS.fields.x), '@morgan_lee');
    await typeInto(control(root, WORDS.fields.telegram), 't.me/morgan_lee');
    await choose(control<HTMLSelectElement>(root, WORDS.fields.phoneType), 'work');
    await choose(control<HTMLSelectElement>(root, WORDS.fields.referralSourceCategory), 'event');
    // Two places, one left empty: the empty one is not sent.
    await click(button(root, WORDS.add.place)!);
    await click(button(root, WORDS.add.place)!);
    await typeInto(control(root, `${WORDS.fields.place} 1`), 'Denver, CO');
    await click(button(root, WORDS.add.certification)!);
    await typeInto(control(root, WORDS.fields.name), 'Certified Kubernetes Administrator');
    await typeInto(control(root, WORDS.fields.year), '2024');
    // The sensitive part: a clearance, a citizenship, a relative nowhere, transgender declined.
    await choose(control<HTMLSelectElement>(root, WORDS.fields.clearance), 'value');
    await choose(control<HTMLSelectElement>(root, WORDS.fields.clearanceLevel), 'ts-sci');
    await choose(control<HTMLSelectElement>(root, WORDS.fields.clearanceActive), 'yes');
    await choose(control<HTMLSelectElement>(root, WORDS.fields.citizenships), 'value');
    await choose(control<HTMLSelectElement>(root, WORDS.citizenship(1)), 'CA');
    await choose(control<HTMLSelectElement>(root, WORDS.fields.relativesAt), 'value');
    await choose(control<HTMLSelectElement>(root, WORDS.fields.transgender), 'declined');
    await choose(control<HTMLSelectElement>(root, WORDS.fields.restrictiveAgreement), 'no');
    // 2026-12-16 (the owner: "Profile should include following so that can answer for this kind of questions").
    await choose(control<HTMLSelectElement>(root, WORDS.fields.terminated), 'no');
    await choose(control<HTMLSelectElement>(root, WORDS.fields.conflictOfInterest), 'yes');
    // The Asian subgroups show beside Asian alone.
    const box = (words: string) => [...root.querySelectorAll<HTMLLabelElement>('label.tia-profile__check')]
      .find((label) => label.textContent === words)?.querySelector('input') ?? null;
    await choose(control<HTMLSelectElement>(root, WORDS.fields.races), 'value');
    expect(box(WORDS.asianSubgroups['east-asian'])).toBeNull();
    await click(box(WORDS.races.asian)!);
    await click(box(WORDS.asianSubgroups['east-asian'])!);
    await click(button(root, WORDS.save)!);
    expect(root.querySelector('[data-profile-problems]')).toBeNull();
    expect(saves(fake)).toHaveLength(1);
    const body = saves(fake)[0]!;
    const profile = body.profile as AutofillProfile;
    expect(profile.links).toMatchObject({ x: 'https://x.com/morgan_lee', telegram: 'https://t.me/morgan_lee' });
    expect(profile.contact.phone.type).toBe('work');
    expect(profile.preferences).toMatchObject({ referralSourceCategory: 'event', relocationPlaces: ['Denver, CO'] });
    expect(profile.certifications).toEqual([{ name: 'Certified Kubernetes Administrator', issuer: '', year: 2024 }]);
    const sensitive = body.sensitive as AutofillSensitive;
    expect(sensitive.legal).toMatchObject({
      clearance: { state: 'value', value: { level: 'ts-sci', active: true, polygraph: null } },
      citizenships: { state: 'value', value: ['CA'] },
      relativesAt: { state: 'value', value: [] },
      restrictiveAgreement: { state: 'value', value: false },
      terminated: { state: 'value', value: false },
      conflictOfInterest: { state: 'value', value: true },
    });
    expect(sensitive.eeo).toMatchObject({ transgender: { state: 'declined' }, races: { state: 'value', value: ['asian'] },
      raceSubgroups: ['east-asian'] });
    // 2026-12-17 (§75): the row's citizen answer goes back as TailorIT holds it.
    expect(sensitive.workAuthorization[0]?.citizen).toEqual({ state: 'value', value: true });
    // Asian unticked: its subgroups go with it.
    await click(box(WORDS.races.asian)!);
    expect(box(WORDS.asianSubgroups['east-asian'])).toBeNull();
  });

  // 2026-12-13 (the owner: "Country, City, County, I have a preferred or chosen name, `I would like to receive text
  // message to this number about my job application`, `Were you referred by a current employee? If yes, enter their
  // name.`, .... should be in profile info"; "Profile should include all possible choice"): the basic information,
  // shown as TailorIT holds it, each value edited here and saved; Not set is saved as null.
  it('edits and saves the basic information: the names, a second phone and email, the address, contact and work (2026-12-13)', async () => {
    const held: AutofillProfile = { ...PROFILE, name: { ...PROFILE.name, prefix: 'dr', otherNames: ['Morgan Smith'] },
      contact: { ...PROFILE.contact, address: { ...PROFILE.contact.address, county: 'Travis County' } },
      preferences: { ...PROFILE.preferences, textMessages: 'no', availableDays: ['mon', 'tue'], hoursPerWeek: 30 } };
    const fake = worker(view({ profile: held }));
    const root = await open(fake);
    const box = (words: string) => [...root.querySelectorAll<HTMLLabelElement>('label.tia-profile__check')]
      .find((label) => label.textContent === words)!.querySelector('input')!;
    expect(control<HTMLSelectElement>(root, WORDS.fields.prefix).value).toBe('dr');
    expect(control(root, `${WORDS.fields.otherName} 1`).value).toBe('Morgan Smith');
    expect(control(root, WORDS.fields.county).value).toBe('Travis County');
    expect(control<HTMLSelectElement>(root, WORDS.fields.textMessages).value).toBe('no');
    expect([box(WORDS.weekdays.mon).checked, box(WORDS.weekdays.sat).checked]).toEqual([true, false]);
    expect(control(root, WORDS.fields.hoursPerWeek).value).toBe('30');
    // Personal: two more names, one left empty (not sent), and the rest.
    await choose(control<HTMLSelectElement>(root, WORDS.fields.prefix), 'mx');
    await typeInto(control(root, WORDS.fields.preferredLast), 'Leigh');
    await typeInto(control(root, WORDS.fields.pronunciation), 'MOR-gan LEE');
    await click(button(root, WORDS.add.otherName)!);
    await click(button(root, WORDS.add.otherName)!);
    await typeInto(control(root, `${WORDS.fields.otherName} 2`), ' Morgan Lee-Smith ');
    await typeInto(control(root, WORDS.fields.altPhone), '+1 512 555 0101');
    await typeInto(control(root, WORDS.fields.altEmail), 'morgan.alt@example.test');
    await typeInto(control(root, WORDS.fields.line3), 'Building 4');
    await typeInto(control(root, WORDS.fields.county), 'Williamson');
    // Preference: the referral, the contact choices, and the work ticked out of order, saved in the lists' own.
    await choose(control<HTMLSelectElement>(root, WORDS.fields.referredByEmployee), 'leave');
    // 2026-12-15: applied to the employer before, answered No on every form.
    await choose(control<HTMLSelectElement>(root, WORDS.fields.previouslyApplied), 'no');
    await choose(control<HTMLSelectElement>(root, WORDS.fields.textMessages), 'yes');
    await choose(control<HTMLSelectElement>(root, WORDS.fields.whatsappMessages), 'no');
    await choose(control<HTMLSelectElement>(root, WORDS.fields.contactMethod), 'whatsapp');
    await choose(control<HTMLSelectElement>(root, WORDS.fields.otherJobs), 'yes');
    await click(box(WORDS.employmentTypes.contract));
    await click(box(WORDS.employmentTypes['full-time']));
    await click(box(WORDS.weekdays.sat));
    await click(box(WORDS.weekdays.mon));
    await click(box(WORDS.workShifts.night));
    await click(box(WORDS.workShifts.day));
    await typeInto(control(root, WORDS.fields.hoursPerWeek), '40');
    await typeInto(control(root, WORDS.fields.officeDays), '0');
    for (const [key, answer] of [['onCall', 'no'], ['overtime', 'yes'], ['driversLicense', 'yes'],
      ['transportation', 'yes']] as const) await choose(control<HTMLSelectElement>(root, WORDS.fields[key]), answer);
    await click(button(root, WORDS.save)!);
    expect(root.querySelector('[data-profile-problems]')).toBeNull();
    const profile = saves(fake)[0]!.profile as AutofillProfile;
    expect(profile.name).toEqual({ ...held.name, prefix: 'mx', preferredLast: 'Leigh', pronunciation: 'MOR-gan LEE',
      otherNames: ['Morgan Smith', 'Morgan Lee-Smith'] });
    expect(profile.contact).toEqual({ ...held.contact, altPhone: '+1 512 555 0101', altEmail: 'morgan.alt@example.test',
      email: '', address: { ...held.contact.address, line3: 'Building 4', county: 'Williamson' } });
    expect(profile.preferences).toEqual({ ...held.preferences, referredByEmployee: 'leave', previouslyApplied: 'no',
      textMessages: 'yes',
      whatsappMessages: 'no', contactMethod: 'whatsapp', otherJobs: 'yes', employmentTypes: ['full-time', 'contract'],
      availableDays: ['tue', 'sat'], shifts: ['day', 'night'], hoursPerWeek: 40, officeDays: 0, onCall: 'no',
      overtime: 'yes', driversLicense: 'yes', transportation: 'yes' });
    // Not set again: null, as TailorIT keeps "not said".
    await choose(control<HTMLSelectElement>(root, WORDS.fields.prefix), '');
    await choose(control<HTMLSelectElement>(root, WORDS.fields.textMessages), '');
    await choose(control<HTMLSelectElement>(root, WORDS.fields.previouslyApplied), '');
    await typeInto(control(root, WORDS.fields.hoursPerWeek), '');
    await click(button(root, WORDS.save)!);
    expect(saves(fake)[1]!.profile).toMatchObject({ name: { prefix: null },
      preferences: { textMessages: null, previouslyApplied: null, hoursPerWeek: null } });
  });

  it('checks the basic information as TailorIT does, naming each field and opening its category (2026-12-13)', async () => {
    const fake = worker();
    const root = await open(fake);
    await typeInto(control(root, WORDS.fields.altEmail), 'not an email');
    await typeInto(control(root, WORDS.fields.altPhone), 'call me');
    await typeInto(control(root, WORDS.fields.hoursPerWeek), '81');
    await typeInto(control(root, WORDS.fields.officeDays), '6');
    await click(button(root, WORDS.save));
    expect(saves(fake)).toHaveLength(0);
    const problems = root.querySelector('[data-profile-problems]')?.textContent ?? '';
    for (const field of [WORDS.fields.altEmail, WORDS.fields.altPhone, WORDS.fields.hoursPerWeek,
      WORDS.fields.officeDays]) expect(problems).toContain(`${field}: `);
    expect(control(root, WORDS.fields.altEmail).getAttribute('aria-invalid')).toBe('true');
    expect([...root.querySelectorAll<HTMLElement>('[role="tab"][data-troubled]')].map((tab) => tab.dataset.infoTab))
      .toEqual(['personal', 'preference']);
    // The work's lists' "?"s beside their legends, describing their groups.
    const group = [...root.querySelectorAll<HTMLFieldSetElement>('fieldset')]
      .find((each) => each.querySelector(':scope > legend span')?.textContent === WORDS.fields.employmentTypes)!;
    expect(document.getElementById(group.getAttribute('aria-labelledby')!)?.textContent)
      .toBe(WORDS.fields.employmentTypes);
    expect(group.querySelector(':scope > legend [role="tooltip"]')?.textContent).toBe(WORDS.employmentTypesHelp);
  });

  it('never sends the sensitive part it could not read, and says so', async () => {
    const fake = worker(view({ sensitive: { state: 'not-shared' } }));
    const root = await open(fake);
    expect(root.querySelector('[data-profile-sensitive="not-shared"]')?.textContent).toBe(WORDS.sensitiveNotShared);
    expect(root.querySelector('[data-profile-section="sensitive"] select')).toBeNull();
    await typeInto(control(root, WORDS.fields.first), 'Sam');
    await click(button(root, WORDS.save));
    expect(saves(fake)).toHaveLength(1);
    expect('sensitive' in saves(fake)[0]!).toBe(false);
  });

  it('checks a save as TailorIT does: nothing sent, each problem said by its field and above Save', async () => {
    const fake = worker();
    const root = await open(fake);
    await typeInto(control(root, WORDS.fields.last), '');
    await typeInto(control(root, WORDS.fields.email), 'not an email');
    await click(button(root, WORDS.save));
    expect(saves(fake)).toHaveLength(0);
    const problems = root.querySelector('[data-profile-problems]');
    expect(problems?.getAttribute('role')).toBe('alert');
    expect(problems?.textContent).toContain(`${WORDS.fields.last}: Required`);
    expect(problems?.textContent).toContain(WORDS.fields.email);
    const last = control(root, WORDS.fields.last);
    expect(last.getAttribute('aria-invalid')).toBe('true');
    const said = document.getElementById(last.getAttribute('aria-describedby')!);
    expect(said?.textContent).toBe('Required');
    // Fixed, the problems go as the person types, and the save goes out.
    await typeInto(last, 'Leigh');
    await typeInto(control(root, WORDS.fields.email), 'morgan.leigh@example.test');
    expect(root.querySelector('[data-profile-problems]')).toBeNull();
    await click(button(root, WORDS.save));
    expect(saves(fake)).toHaveLength(1);
  });

  it('adds and removes entries, each with its own id', async () => {
    const fake = worker();
    const root = await open(fake);
    await click(root.querySelector('[data-profile-add="education"]'));
    await typeInto(control(root, WORDS.fields.school), 'University of Texas at Austin');
    await click(root.querySelector('[data-profile-add="experience"]'));
    expect(root.querySelectorAll('[data-profile-section="experience"] fieldset')).toHaveLength(2);
    await click(root.querySelector(`button[aria-label="${WORDS.remove(WORDS.entry.experience(2))}"]`));
    await typeInto(control(root, WORDS.fields.first), 'Morgan A');
    await click(button(root, WORDS.save));
    const profile = saves(fake)[0]!.profile as AutofillProfile;
    expect(profile.education).toHaveLength(1);
    expect(profile.education[0]!.institution.canonicalName).toBe('University of Texas at Austin');
    expect(profile.education[0]!.id).toMatch(/^[A-Za-z0-9_-]{1,40}$/);
    expect(profile.experience.map((entry) => entry.id)).toEqual(['job1']);
  });

  // 2026-12-15 (header): the skills and each role's description are neither shown nor written; a save carries them as
  // read (a skill with a comma whole), and a role added here has none.
  it('saves the skills and each role’s description exactly as read, and a new role with none (2026-12-15)', async () => {
    const stored: AutofillProfile = { ...PROFILE, skills: ['Microsoft Office (Word, Excel)', 'TypeScript'],
      experience: [{ ...PROFILE.experience[0]!, description: 'Built the billing service.\nLed a team of four.' }] };
    const fake = worker(view({ profile: stored }));
    const root = await open(fake);
    const labels = [...root.querySelectorAll('label, legend')].map((each) => each.textContent?.trim());
    expect(labels).not.toContain('Skills');
    expect(labels).not.toContain('Description');
    expect(root.textContent).not.toContain('Built the billing service.');
    expect(root.textContent).not.toContain('Microsoft Office');
    await click(root.querySelector('[data-profile-add="experience"]'));
    const added = root.querySelectorAll('[data-profile-section="experience"] fieldset')[1]!;
    await typeInto(control(added, WORDS.fields.company), 'Contoso');
    await typeInto(control(added, WORDS.fields.title), 'Analyst');
    await click(button(root, WORDS.save));
    expect(saves(fake)).toHaveLength(1);
    const profile = saves(fake)[0]!.profile as AutofillProfile;
    expect(profile.skills).toEqual(['Microsoft Office (Word, Excel)', 'TypeScript']);
    expect(profile.experience.map((entry) => [entry.company, entry.title, entry.description])).toEqual([
      ['Northwind', 'Engineer', 'Built the billing service.\nLed a team of four.'], ['Contoso', 'Analyst', '']]);
    expect(profile.experience[1]!.id).toMatch(/^[0-9a-f]{32}$/);
  });

  it('is read-only for a connection that may not change it, and says how to edit it', async () => {
    const fake = worker(view({ canWrite: false }));
    const root = await open(fake);
    expect(root.querySelector('[data-profile-read-only]')?.textContent).toBe(WORDS.readOnly);
    // Every control sits in a disabled fieldset: none can be used or focused.
    expect(control(root, WORDS.fields.first).matches(':disabled')).toBe(true);
    expect(control<HTMLSelectElement>(root, WORDS.fields.authorized).matches(':disabled')).toBe(true);
    expect(root.querySelector('[data-profile-add="education"]')?.matches(':disabled')).toBe(true);
    expect(root.querySelector('button[data-profile-action="close"]')?.matches(':disabled')).toBe(false);
    expect(button(root, WORDS.save)).toBeNull();
    expect(root.querySelector('a[data-tailorit-link="autofill"]')?.textContent).toBe(WORDS.openInTailorit);
  });

  it('offers Load the latest after a conflict, and keeps the person’s edits on the latest', async () => {
    const fake = worker(view(), { outcome: 'conflict' });
    const root = await open(fake);
    await typeInto(control(root, WORDS.fields.first), 'Morgana');
    await choose(control<HTMLSelectElement>(root, WORDS.fields.sponsorshipFuture), 'yes');
    await click(button(root, WORDS.save));
    const prompt = root.querySelector('[data-profile-outcome="conflict"]');
    expect(prompt?.textContent).toContain(WORDS.conflict);
    expect(control(root, WORDS.fields.first).value).toBe('Morgana');
    expect(fake.sentOfType('panel/profile')).toHaveLength(1);
    // Elsewhere, the last name and the city changed (revision 9); the person changed the first name and an answer.
    const latest = { ...PROFILE, name: { ...PROFILE.name, last: 'Leigh' },
      contact: { ...PROFILE.contact, address: { ...PROFILE.contact.address, city: 'Dallas' } } };
    fake.on('panel/profile', () => ({ ok: true, data: view({ revision: 9, profile: latest }) }));
    fake.on('panel/saveProfile', () => ({ ok: true, data: { outcome: 'saved', revision: 10, flaggedLines: [] } }));
    await click(button(root, WORDS.loadLatest));
    expect(fake.sentOfType('panel/profile')).toHaveLength(2);
    // Theirs and the latest, together: nothing of either lost.
    expect(control(root, WORDS.fields.first).value).toBe('Morgana');
    expect(control(root, WORDS.fields.last).value).toBe('Leigh');
    expect(control(root, WORDS.fields.city).value).toBe('Dallas');
    expect(control<HTMLSelectElement>(root, WORDS.fields.sponsorshipFuture).value).toBe('yes');
    expect(root.querySelector('[data-profile-merged]')?.textContent).toContain(WORDS.merged);
    expect(root.querySelector('[data-profile-merged-both]')).toBeNull();
    expect(root.querySelector('[data-profile-outcome]')).toBeNull();
    // The save goes from the latest revision, with both.
    await click(button(root, WORDS.save));
    const body = saves(fake).at(-1)!;
    expect(body.revision).toBe(9);
    expect((body.profile as AutofillProfile).name).toMatchObject({ first: 'Morgana', last: 'Leigh' });
    expect((body.sensitive as AutofillSensitive).workAuthorization[0]!.sponsorshipFuture).toEqual({ state: 'value',
      value: true });
  });

  it('names a field changed both here and elsewhere, keeping the person’s version for them to check', async () => {
    const fake = worker(view(), { outcome: 'conflict' });
    const root = await open(fake);
    await typeInto(control(root, WORDS.fields.first), 'Morgana');
    await click(button(root, WORDS.save));
    fake.on('panel/profile', () => ({ ok: true, data: view({ revision: 9,
      profile: { ...PROFILE, name: { ...PROFILE.name, first: 'Mo' } } }) }));
    await click(button(root, WORDS.loadLatest));
    expect(control(root, WORDS.fields.first).value).toBe('Morgana');
    expect(root.querySelector('[data-profile-merged-both]')?.textContent)
      .toBe(WORDS.mergedBoth(WORDS.fields.first));
  });

  it('keeps an email that follows the account as \'\', and saves a typed one as typed', async () => {
    const fake = worker();
    const root = await open(fake);
    await typeInto(control(root, WORDS.fields.first), 'Morgana');
    await click(button(root, WORDS.save));
    expect((saves(fake)[0]!.profile as AutofillProfile).contact.email).toBe('');
    await typeInto(control(root, WORDS.fields.email), 'morgan.lee@work.example');
    await click(button(root, WORDS.save));
    expect((saves(fake)[1]!.profile as AutofillProfile).contact.email).toBe('morgan.lee@work.example');
    // Another address than the account's is shown, and saved, as it is.
    const own = worker(view({ profile: { ...PROFILE, contact: { ...PROFILE.contact, email: 'me@elsewhere.example' } } }));
    const ownRoot = await open(own);
    expect(control(ownRoot, WORDS.fields.email).value).toBe('me@elsewhere.example');
    await typeInto(control(ownRoot, WORDS.fields.first), 'Mo');
    await click(button(ownRoot, WORDS.save));
    expect((saves(own)[0]!.profile as AutofillProfile).contact.email).toBe('me@elsewhere.example');
  });

  it('chooses countries from the ISO list, and dates from month pickers', async () => {
    const fake = worker();
    const root = await open(fake);
    const country = control<HTMLSelectElement>(root, WORDS.fields.country);
    expect(country.tagName).toBe('SELECT');
    expect([...country.options].some((option) => option.value === 'GB')).toBe(true);
    expect([...country.options].every((option) => option.value === '' || /^[A-Z]{2}$/.test(option.value))).toBe(true);
    await choose(country, 'GB');
    const start = control(root, WORDS.fields.startDate);
    expect(start.type).toBe('month');
    expect(start.value).toBe('2021-09');
    await typeInto(start, '2020-03');
    await click(button(root, WORDS.save));
    const profile = saves(fake)[0]!.profile as AutofillProfile;
    expect(profile.contact.address.country).toBe('GB');
    expect(profile.experience[0]!.startDate).toBe('2020-03');
    // A year alone is kept, and said under the picker.
    const yearly = worker(view({ profile: { ...PROFILE, experience: [{ ...PROFILE.experience[0]!, startDate: '2019' }] } }));
    const yearRoot = await open(yearly);
    expect(yearRoot.textContent).toContain(WORDS.yearOnly('2019'));
    await typeInto(control(yearRoot, WORDS.fields.first), 'Mo');
    await click(button(yearRoot, WORDS.save));
    expect((saves(yearly)[0]!.profile as AutofillProfile).experience[0]!.startDate).toBe('2019');
  });

  it('says an expected pay of 0 in a person’s words', async () => {
    const fake = worker();
    const root = await open(fake);
    await choose(control<HTMLSelectElement>(root, WORDS.fields.expectedSalary), 'value');
    expect(control(root, WORDS.fields.salaryMin).value).toBe('');
    await click(button(root, WORDS.save));
    expect(saves(fake)).toHaveLength(0);
    expect(root.querySelector('[data-profile-problems]')?.textContent).toContain(WORDS.salaryAboveZero.min);
    await typeInto(control(root, WORDS.fields.salaryMin), '120000');
    await click(button(root, WORDS.save));
    expect(saves(fake)).toHaveLength(1);
  });

  it('says why another refusal kept the save', async () => {
    const fake = worker(view(), { outcome: 'not-allowed' });
    const root = await open(fake);
    await typeInto(control(root, WORDS.fields.first), 'Morgana');
    await click(button(root, WORDS.save));
    expect(root.querySelector('[data-profile-outcome="not-allowed"]')?.textContent).toBe(WORDS.outcomes['not-allowed']);
  });

  it("names the note's lines TailorIT keeps from the AI", async () => {
    const root = await open(worker(view({ flaggedLines: [1, 3] })));
    const flagged = root.querySelector('[data-profile-flagged]');
    expect(flagged?.textContent).toBe(WORDS.flagged([1, 3]));
    expect(flagged?.textContent).toContain('Lines 2 and 4');
    expect((await open(worker())).querySelector('[data-profile-flagged]')).toBeNull();
  });

  it('says why it could not read the profile, and Try again reads it again', async () => {
    const fake = worker(null);
    const root = await open(fake);
    expect(root.querySelector('.tia-feedback')?.textContent).toBe(WORDS.loadFailed.unavailable);
    fake.on('panel/profile', () => ({ ok: true, data: view() }));
    await click(button(root, WORDS.retry));
    expect(fake.sentOfType('panel/profile')).toHaveLength(2);
    expect(control(root, WORDS.fields.first).value).toBe('Morgan');
  });

  it('closes on its ✕, on Escape, and on a click outside it (2026-12-06)', async () => {
    const onClose = vi.fn();
    const root = await open(worker(), onClose);
    // Focus starts on ✕.
    const close = root.querySelector<HTMLButtonElement>('button[data-profile-action="close"]')!;
    expect(document.activeElement).toBe(close);
    await click(close);
    expect(onClose).toHaveBeenCalledTimes(1);
    await act(async () => {
      root.querySelector('[data-dialog-box]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(onClose).toHaveBeenCalledTimes(2);
    await click(root.querySelector('[data-modal-scrim]'));
    expect(onClose).toHaveBeenCalledTimes(3);
    // A click inside the dialog closes nothing.
    await click(root.querySelector('[data-info-tab="languages"]'));
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  // v3.2 EXT (E5, the owner: "all description should be ?tooltip"): a list's explanation is the "?" beside its legend,
  // still describing the group, which the legend's words alone name; Load the latest's is a "?" beside the conflict.
  it('puts a list’s explanation in a "?" beside its legend, and Load the latest’s in a "?" (v3.2 EXT)', async () => {
    const fake = worker(view(), { outcome: 'conflict' });
    const root = await open(fake);
    const group = [...root.querySelectorAll<HTMLFieldSetElement>('fieldset')]
      .find((each) => each.querySelector(':scope > legend span')?.textContent === WORDS.fields.relocationPlaces)!;
    expect(document.getElementById(group.getAttribute('aria-labelledby')!)?.textContent).toBe(WORDS.fields.relocationPlaces);
    const tip = group.querySelector(':scope > legend [role="tooltip"]')!;
    expect(tip.textContent).toBe(WORDS.relocationHelp);
    expect(group.getAttribute('aria-describedby')?.split(' ')).toContain(tip.id);
    expect(group.querySelector(':scope > legend .tia-helptip__button')?.getAttribute('aria-label'))
      .toBe(COPY.help.about(WORDS.fields.relocationPlaces));
    expect(root.querySelectorAll('.tia-help:not([role="status"])')).toHaveLength(0);
    await typeInto(control(root, WORDS.fields.first), 'Morgana');
    await click(button(root, WORDS.save));
    const prompt = root.querySelector('[data-profile-outcome="conflict"]')!;
    expect(prompt.querySelector('[role="tooltip"]')?.textContent).toBe(WORDS.conflictHelp);
    // Named after the line, so Load The Latest stays the one button of that name.
    expect(prompt.querySelector('.tia-helptip__button')?.getAttribute('aria-label')).toBe(COPY.help.about(WORDS.conflict));
    expect([...prompt.querySelectorAll('button')].filter((each) => (each.getAttribute('aria-label') ?? each.textContent)
      ?.includes(WORDS.loadLatest))).toHaveLength(1);
    expect(prompt.querySelector('.tia-help')).toBeNull();
  });
});

// ── 2026-12-06 (the owner: "Autofill information dialog ... Category: Personal, Work Experience&Education,
// `Language,Certification`, Preference, Sign-up Information, Coverletter&Resume", "Summary of each Work Experience and
// skills will be fetched from selected resume"); 2026-12-15 (the owner: "For autofill, It won't use Skills and
// description on each role on work experience on profiles. They will be fetched from resume."): nothing of a resume is
// read into the dialog; Resume to attach lists the resumes alone ──
describe('the Autofill Information dialog (2026-12-06)', () => {
  const tabs = (root: ParentNode) => [...root.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const chosen = (root: ParentNode) => root.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.dataset.infoTab;
  const shownPanels = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>('[data-info-panel]')]
    .filter((panel) => !panel.hidden).map((panel) => panel.dataset.infoPanel);
  const keyOn = async (element: Element, key: string) => {
    await act(async () => {
      element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    });
  };
  const RESUMES = [{ id: 'r1', label: 'Morgan Lee, Backend', isDefault: true },
    { id: 'r2', label: 'Morgan Lee, Platform', isDefault: false }];
  /** 2026-12-15: the one read Resume to attach makes: the list alone. */
  const LIST_ALONE = { v: 1, type: 'panel/resumeFacts', facts: false };
  /** panel/resumeFacts answered with RESUMES, as the worker answers a list alone. */
  const withResumes = (fake: FakeWorker) => {
    fake.on('panel/resumeFacts', () => ({ ok: true, data: { outcome: 'ready', resumes: RESUMES } }));
    return fake;
  };
  /** The profile with `resumeId` as its resume to attach. */
  const naming = (resumeId: string) => view({ profile: { ...PROFILE, documents: { ...PROFILE.documents, resumeId } } });
  /** A select's choices, each its value and words. */
  const choices = (select: HTMLSelectElement) => [...select.options]
    .map((option) => [option.value, option.textContent]);

  it('shows its six categories as tabs, one panel at a time, the arrows, Home and End moving between them', async () => {
    const root = await open(worker());
    expect(tabs(root).map((tab) => [tab.dataset.infoTab, tab.textContent])).toEqual([
      ['personal', WORDS.categories.personal], ['experience', WORDS.categories.experience],
      ['languages', WORDS.categories.languages], ['preference', WORDS.categories.preference],
      ['signup', WORDS.categories.signup], ['documents', WORDS.categories.documents]]);
    expect(root.querySelector('[role="tablist"]')?.getAttribute('aria-label')).toBe(WORDS.categoriesLabel);
    expect([chosen(root), shownPanels(root)]).toEqual(['personal', ['personal']]);
    // Each tab names its panel, and only the chosen one takes Tab.
    for (const tab of tabs(root)) {
      expect(document.getElementById(tab.getAttribute('aria-controls')!)?.getAttribute('aria-labelledby')).toBe(tab.id);
      expect(tab.tabIndex).toBe(tab.dataset.infoTab === 'personal' ? 0 : -1);
    }
    await click(root.querySelector('[data-info-tab="experience"]'));
    expect([chosen(root), shownPanels(root)]).toEqual(['experience', ['experience']]);
    await keyOn(root.querySelector('[data-info-tab="experience"]')!, 'ArrowRight');
    expect(chosen(root)).toBe('languages');
    expect(document.activeElement).toBe(root.querySelector('[data-info-tab="languages"]'));
    await keyOn(root.querySelector('[data-info-tab="languages"]')!, 'End');
    expect(chosen(root)).toBe('documents');
    await keyOn(root.querySelector('[data-info-tab="documents"]')!, 'ArrowDown');
    expect(chosen(root)).toBe('personal');
    await keyOn(root.querySelector('[data-info-tab="personal"]')!, 'ArrowLeft');
    expect(chosen(root)).toBe('documents');
    await keyOn(root.querySelector('[data-info-tab="documents"]')!, 'Home');
    expect(chosen(root)).toBe('personal');
  });

  it('keeps an edit in one category while another is open, and saves them all with Update (a blank language left out)', async () => {
    const fake = worker();
    const root = await open(fake);
    await typeInto(control(root, WORDS.fields.first), 'Morgana');
    await click(root.querySelector('[data-info-tab="languages"]'));
    await click(root.querySelector('[data-profile-add="language"]'));
    await click(root.querySelector('[data-profile-add="language"]'));
    await typeInto(control(root, WORDS.languageField), 'Spanish');
    await choose(control<HTMLSelectElement>(root, WORDS.proficiencyField), 'native');
    expect(control(root, WORDS.fields.first).value).toBe('Morgana');
    expect(button(root, WORDS.save)?.textContent).toBe(WORDS.save);
    await click(button(root, WORDS.save));
    const sent = saves(fake)[0]!.profile as AutofillProfile;
    expect(sent.name.first).toBe('Morgana');
    expect(sent.languages).toEqual([{ language: 'Spanish', proficiency: 'native' }]);
  });

  it('opens the first problem’s category on a save with problems, and marks each category that has one', async () => {
    const fake = worker();
    const root = await open(fake);
    await typeInto(control(root, WORDS.fields.company), '');
    await typeInto(control(root, WORDS.fields.email), 'not an email');
    await click(root.querySelector('[data-info-tab="preference"]'));
    await click(button(root, WORDS.save));
    expect(saves(fake)).toEqual([]);
    expect(chosen(root)).toBe('personal');
    expect(tabs(root).filter((tab) => tab.hasAttribute('data-troubled')).map((tab) => tab.dataset.infoTab))
      .toEqual(['personal', 'experience']);
    expect(root.querySelector('[data-info-tab="experience"] .tia-info__dot')?.getAttribute('aria-label'))
      .toBe(WORDS.problemsIn);
  });

  // 2026-12-15 (header): no fill as it opens and no Fill From Resume; the list is the one read, and it changes nothing.
  it('reads the resumes alone as it opens, putting nothing of a resume on the profile (2026-12-15)', async () => {
    const fake = withResumes(worker());
    const root = await open(fake);
    expect(fake.sentOfType('panel/resumeFacts')).toEqual([LIST_ALONE]);
    expect(root.querySelector('[data-resume-facts]')).toBeNull();
    expect(root.querySelector('[data-profile-action="fill-from-resume"]')).toBeNull();
    expect(root.querySelectorAll('[data-profile-section="experience"] fieldset')).toHaveLength(1);
    // Nothing to Update.
    expect(button(root, WORDS.save)?.disabled).toBe(true);
    expect(saves(fake)).toEqual([]);
  });

  it('says the resumes are being read, the profile’s own one a choice meanwhile, then offers them (2026-12-15)', async () => {
    let answer: (value: unknown) => void = () => undefined;
    const fake = worker(naming('r2'));
    fake.on('panel/resumeFacts', () => new Promise((resolve) => {
      answer = resolve;
    }));
    const root = await open(fake);
    await click(root.querySelector('[data-info-tab="documents"]'));
    const resume = control<HTMLSelectElement>(root, WORDS.defaultResumeField);
    expect(root.querySelector('[data-resumes="loading"]')?.textContent).toBe(WORDS.resumesLoading);
    expect(choices(resume)).toEqual([['', WORDS.bestMatch], ['r2', WORDS.resumeChosen]]);
    expect(resume.value).toBe('r2');
    await act(async () => answer({ ok: true, data: { outcome: 'ready', resumes: RESUMES } }));
    await settle();
    expect(root.querySelector('[data-resumes]')).toBeNull();
    expect(choices(resume))
      .toEqual([['', WORDS.bestMatch], ['r1', 'Morgan Lee, Backend'], ['r2', 'Morgan Lee, Platform']]);
    expect(resume.value).toBe('r2');
  });

  it('says why the resumes could not be read, keeping the profile’s own one; Try Again reads them again (2026-12-15)', async () => {
    let refused = true;
    const fake = worker(naming('r2'));
    fake.on('panel/resumeFacts', () => ({ ok: true, data: refused ? { outcome: 'unavailable' }
      : { outcome: 'ready', resumes: RESUMES.slice(0, 1) } }));
    const root = await open(fake);
    await click(root.querySelector('[data-info-tab="documents"]'));
    const resume = control<HTMLSelectElement>(root, WORDS.defaultResumeField);
    expect(root.querySelector('[data-resumes="failed"]')?.textContent).toContain(WORDS.resumesRefusals.unavailable);
    expect(choices(resume)).toEqual([['', WORDS.bestMatch], ['r2', WORDS.resumeChosen]]);
    expect(resume.value).toBe('r2');
    refused = false;
    await click(root.querySelector('[data-resumes-retry]'));
    expect(fake.sentOfType('panel/resumeFacts')).toEqual([LIST_ALONE, LIST_ALONE]);
    // The profile read once; the list read again lacks the profile's resume: still chosen, said to be gone.
    expect(fake.sentOfType('panel/profile')).toHaveLength(1);
    expect(root.querySelector('[data-resumes]')).toBeNull();
    expect(choices(resume)).toEqual([['', WORDS.bestMatch], ['r1', 'Morgan Lee, Backend'], ['r2', WORDS.resumeGone]]);
    expect(resume.value).toBe('r2');
    expect(button(root, WORDS.save)?.disabled).toBe(true);
  });

  it('asks to connect first, with no Try Again, when the resumes could not be read for that (2026-12-15)', async () => {
    const fake = worker();
    fake.on('panel/resumeFacts', () => ({ ok: true, data: { outcome: 'not-connected' } }));
    const root = await open(fake);
    expect(root.querySelector('[data-resumes="failed"]')?.textContent)
      .toContain(WORDS.resumesRefusals['not-connected']);
    expect(root.querySelector('[data-resumes-retry]')).toBeNull();
  });

  // 2026-12-15 (review): Load the latest may bring a resume chosen in TailorIT since the list was read (one uploaded
  // there, say): the list is read again, so that resume is offered by its name, never called gone; a latest naming a
  // listed resume reads nothing more. Undo proof: drop loadLatest's readListAgain and the list is read once, r3 called
  // gone.
  it('reads the resumes again when Load the latest names one the list lacks (2026-12-15)', async () => {
    let listed = RESUMES;
    const fake = worker(naming('r1'), { outcome: 'conflict' });
    fake.on('panel/resumeFacts', () => ({ ok: true, data: { outcome: 'ready', resumes: listed } }));
    const root = await open(fake);
    await typeInto(control(root, WORDS.fields.phone), '+1 512 555 0199');
    await click(button(root, WORDS.save));
    // Elsewhere, r3 was uploaded and made the resume to attach (revision 9).
    listed = [{ id: 'r3', label: 'Morgan Lee, Data', isDefault: false }, ...RESUMES];
    const latest = (revision: number, resumeId: string) => fake.on('panel/profile', () => ({ ok: true,
      data: view({ revision, profile: { ...PROFILE, documents: { ...PROFILE.documents, resumeId } } }) }));
    latest(9, 'r3');
    await click(button(root, WORDS.loadLatest));
    await click(root.querySelector('[data-info-tab="documents"]'));
    expect(fake.sentOfType('panel/resumeFacts')).toEqual([LIST_ALONE, LIST_ALONE]);
    const resume = control<HTMLSelectElement>(root, WORDS.defaultResumeField);
    expect(resume.value).toBe('r3');
    expect(choices(resume)).toEqual([['', WORDS.bestMatch], ['r3', 'Morgan Lee, Data'], ['r1', 'Morgan Lee, Backend'],
      ['r2', 'Morgan Lee, Platform']]);
    expect(control(root, WORDS.fields.phone).value).toBe('+1 512 555 0199');
    // Another conflict, the latest naming a listed resume: the list is not read again.
    latest(10, 'r2');
    await click(button(root, WORDS.save));
    await click(button(root, WORDS.loadLatest));
    expect(fake.sentOfType('panel/resumeFacts')).toHaveLength(2);
    expect(resume.value).toBe('r2');
  });

  // 2026-12-15 (review): the worker lists at most 200 resumes (Profile.tsx RESUMES_LISTED_MAX), the newest, tailored
  // ones too: a resume a full list lacks may be an older one TailorIT still has, so it stays the person's choice; one a
  // shorter list lacks is gone. Undo proof: call it gone whenever a read list lacks it (drop Profile.tsx's `whole`) and
  // the full list calls it gone.
  it('calls the profile’s resume gone only where the list read is whole, never a full list (2026-12-15)', async () => {
    const tailored = (count: number) => Array.from({ length: count }, (_, at) => ({ id: `t${at}`,
      label: `Morgan Lee, Tailored ${at}`, isDefault: false }));
    for (const [count, words] of [[200, WORDS.resumeChosen], [199, WORDS.resumeGone]] as const) {
      const fake = worker(naming('r-old'));
      fake.on('panel/resumeFacts', () => ({ ok: true, data: { outcome: 'ready', resumes: tailored(count) } }));
      const root = await open(fake);
      await click(root.querySelector('[data-info-tab="documents"]'));
      const resume = control<HTMLSelectElement>(root, WORDS.defaultResumeField);
      expect([resume.options.length, resume.value], `${count} listed`).toEqual([count + 2, 'r-old']);
      expect(choices(resume).at(-1), `${count} listed`).toEqual(['r-old', words]);
      unmountAll();
    }
  });

  // 2026-12-15 (review): on a connection without profile:write every choice stays read-only, but the list's status and
  // Try Again sit outside the read-only fieldset, so a list that could not be read can be read again. Undo proof: put
  // Cover Letter & Resume back inside one read-only fieldset with the rest and Try Again cannot be pressed.
  it('lets a read-only connection read the resumes again, its choices still read-only (2026-12-15)', async () => {
    let refused = true;
    const fake = worker({ ...naming('r2'), canWrite: false });
    fake.on('panel/resumeFacts', () => ({ ok: true, data: refused ? { outcome: 'unavailable' }
      : { outcome: 'ready', resumes: RESUMES } }));
    const root = await open(fake);
    await click(root.querySelector('[data-info-tab="documents"]'));
    const resume = control<HTMLSelectElement>(root, WORDS.defaultResumeField);
    const retry = root.querySelector<HTMLButtonElement>('[data-resumes-retry]')!;
    expect([resume.matches(':disabled'), retry.matches(':disabled')]).toEqual([true, false]);
    refused = false;
    await click(retry);
    expect(fake.sentOfType('panel/resumeFacts')).toEqual([LIST_ALONE, LIST_ALONE]);
    expect(choices(resume))
      .toEqual([['', WORDS.bestMatch], ['r1', 'Morgan Lee, Backend'], ['r2', 'Morgan Lee, Platform']]);
    expect(resume.matches(':disabled')).toBe(true);
    // The templates, too, stay read-only.
    const templates = [...root.querySelectorAll('[data-template-gallery] input')];
    expect(templates.length).toBeGreaterThan(0);
    expect(templates.filter((input) => !input.matches(':disabled'))).toEqual([]);
    expect(button(root, WORDS.save)).toBeNull();
  });

  it('chooses the resume to attach and the default templates, each a picture, saved with Update', async () => {
    const fake = withResumes(worker());
    const root = await open(fake);
    await click(root.querySelector('[data-info-tab="documents"]'));
    const resume = control<HTMLSelectElement>(root, WORDS.defaultResumeField);
    expect([...resume.options].map((option) => option.textContent))
      .toEqual([WORDS.bestMatch, 'Morgan Lee, Backend', 'Morgan Lee, Platform']);
    await choose(resume, 'r2');
    // 2026-12-15 (header): the choice alone; nothing of that resume is read.
    expect(fake.sentOfType('panel/resumeFacts')).toEqual([LIST_ALONE]);
    const resumes = root.querySelector('[data-template-gallery="resume"]')!;
    // 2026-12-06: each picture the image TailorIT's own code drew (panel/templatePicture), drawn on its canvas.
    expect([...resumes.querySelectorAll<HTMLElement>('[data-template-choice]')].map((item) => [item.dataset.templateChoice,
      item.querySelector('.tia-gallery__name')?.textContent, item.querySelector<HTMLElement>('canvas.tia-thumb')?.dataset.thumb]))
      .toEqual([['', WORDS.templateOwn, 'resume-own'], ['one-column-slate', 'Slate', 'resume-one-column-slate'],
        ['double-column', 'Double Column', 'resume-double-column']]);
    await vi.waitFor(() => expect(resumes.querySelectorAll('canvas.tia-thumb[data-thumb-drawn]')).toHaveLength(3));
    expect(fake.sentOfType('panel/templatePicture').map((message) => message.name)).toEqual(expect.arrayContaining(
      ['resume-own', 'resume-one-column-slate', 'resume-double-column']));
    // The current template (none: the resume's own) is chosen.
    expect(resumes.querySelector('[data-chosen]')?.getAttribute('data-template-choice')).toBe('');
    await click(resumes.querySelector('[data-template-choice="double-column"] input'));
    const letters = root.querySelector('[data-template-gallery="coverLetter"]')!;
    expect([...letters.querySelectorAll('.tia-gallery__meta')].map((meta) => meta.textContent))
      .toEqual([WORDS.templateSystem, WORDS.templateYours]);
    await click(letters.querySelector('[data-template-choice="9b2e4f61-7c3a-4d8e-b1f0-5a6c2d9e8f47"] input'));
    await click(button(root, WORDS.save));
    const sent = saves(fake)[0]!.profile as AutofillProfile;
    expect(sent.documents).toMatchObject({ resumeId: 'r2',
      resumeTemplateId: 'double-column', coverLetterTemplateId: '9b2e4f61-7c3a-4d8e-b1f0-5a6c2d9e8f47' });
    expect([sent.skills, sent.experience]).toEqual([PROFILE.skills, PROFILE.experience]);
  });

  it('shows Sign-up Information’s fields where the page gives them, outside the profile’s form, with no Update', async () => {
    const fake = worker();
    adoptPageStyles(document);
    const root = await mount(
      <SignUpSlot.Provider value={() => <p data-stub-signup="">fields</p>}>
        <ProfileEditor platform={fake.platform} onClose={() => undefined} tailoritUrl={TAILORIT} />
      </SignUpSlot.Provider>);
    await settle();
    await click(root.querySelector('[data-info-tab="signup"]'));
    const stub = root.querySelector('[data-info-panel="signup"] [data-stub-signup]');
    expect(stub).not.toBeNull();
    expect(stub!.closest('form')).toBeNull();
    expect(root.querySelector('[data-profile-save]')).toBeNull();
  });

  it('in the sidebar’s way (no fields given), says whether a password is saved and links to the settings page’s card', async () => {
    const fake = worker();
    adoptPageStyles(document);
    const root = await mount(<ProfileEditor platform={fake.platform} onClose={() => undefined} tailoritUrl={TAILORIT}
      settingsUrl="chrome-extension://memory-extension/options.html" status={authStatus({ signUp: 'set' })}
      category="signup" />);
    await settle();
    const note = root.querySelector<HTMLElement>('[data-info-panel="signup"] [data-signup-state]')!;
    expect(note.dataset.signupState).toBe('set');
    expect(note.textContent).toContain(COPY.settingsView.signUpSet);
    expect(note.querySelector('a[data-open-signup]')?.getAttribute('href'))
      .toBe('chrome-extension://memory-extension/options.html#settings-signup');
  });
});
