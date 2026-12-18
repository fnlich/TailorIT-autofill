/**
 * 2026-12-16 (docs/SPEC-AMENDMENTS.md §65, the owner: "My goal is that almost qustion on job application should be
 * answered without AI. Implement for it"; then "Please find the possible issues and fix"): the questions the snapshots
 * sent to TailorIT's AI although the profile or the resume already answers them. Each is now read by a rule and answered
 * from the profile, or left for the person where the profile holds no answer: in either AI setting, never a
 * classification, an answer or a draft asked of TailorIT's AI. What stays with the AI by the owner's choice (an essay no
 * written answer covers, a skill the resume does not name, a yes or no no profile answer covers, and matching) is not
 * here. The expected salary is the person's choice (settings version 15: TailorIT's AI decides it, or the profile).
 */
import { describe, expect, it } from 'vitest';
import type { FieldKind } from '../enums';
import { namesListedCompany } from '../resolver/values';
import type { FieldSpec } from '../types/field';
import type { Profile } from '../types/profile';
import { DEFAULT_SETTINGS } from '../types/settings';
import { fieldOf, goldenProfile, planOf, settingsWith, specOf } from './plan.testkit';

const YES_NO = ['Yes', 'No'];
const PROFILE_ONLY = settingsWith({ modes: { ...DEFAULT_SETTINGS.modes, ai: 'profile' } });
const POSTING = { company: 'Acme', title: 'Software Engineer' };

type Where = { section: string; block?: number };
const field = (label: string, kind: FieldKind, options?: readonly string[], where?: Where) =>
  specOf(label, kind, { ...(options ? { optionLabels: options } : {}), required: true,
    ...(where ? { section: { id: where.section, ...(where.block !== undefined ? { block: where.block } : {}) } } : {}) });

/** The golden profile with `edit` made to a copy. */
function profileWith(edit: (profile: Profile) => void): Profile {
  const profile = structuredClone(goldenProfile());
  edit(profile);
  return profile;
}

/** Plans `spec` under both AI settings: its plan, and that TailorIT's AI was asked nothing (no classification, no
 *  answer, no draft, no tiebreak). */
function planned(spec: FieldSpec, profile: Profile = goldenProfile(), posting = POSTING) {
  return [DEFAULT_SETTINGS, PROFILE_ONLY].map((settings) => {
    const out = planOf([spec], { profile, settings, posting });
    const asked = { classify: out.ask?.classify ?? [], answers: out.ask?.answers ?? [], drafts: out.ask?.drafts ?? [],
      tiebreaks: out.ask?.tiebreaks ?? [] };
    expect(asked, `${spec.label} (${settings.modes.ai})`).toEqual({ classify: [], answers: [], drafts: [], tiebreaks: [] });
    return fieldOf(out, spec);
  });
}

/** What the plan writes, the same under both settings: an option's label, a text, the labels of several, or the kind
 *  of a write that has neither ('check', 'date', 'query'); undefined for none. */
function written(spec: FieldSpec, profile?: Profile, posting?: typeof POSTING): string | string[] | undefined {
  const shown = planned(spec, profile, posting).map((plan) => {
    const value = plan.write?.value as { kind: string; cleanLabel?: string; text?: string; cleanLabels?: string[] }
      | undefined;
    return value === undefined ? undefined : value.cleanLabel ?? value.cleanLabels ?? value.text ?? value.kind;
  });
  expect(shown[0], spec.label).toEqual(shown[1]);
  return shown[0];
}

/** The category the plan read `spec` as, the same under both settings. */
function readAs(spec: FieldSpec, profile?: Profile): string {
  const [all, own] = planned(spec, profile);
  expect(all!.row.category, spec.label).toBe(own!.row.category);
  return all!.row.category;
}

/** The field is the person's: nothing written, flagged for them, and TailorIT's AI asked nothing. */
function leftToThem(spec: FieldSpec, profile?: Profile, posting?: typeof POSTING): void {
  for (const plan of planned(spec, profile, posting)) {
    expect(plan.write, spec.label).toBeUndefined();
    expect(plan.row.status, spec.label).toBe('flagged');
  }
}

describe('the work history and the education the profile holds', () => {
  it('answers a years-of-experience question from the work history where its total settles it', () => {
    const years = (label: string) => field(label, 'radio', YES_NO);
    expect(readAs(years('Do you have at least 12 years of software engineering experience?'))).toBe('experience.yearsIn');
    expect(written(years('Do you have at least 12 years of software engineering experience?'))).toBe('No');
    expect(written(years('Do you have 5+ years of professional experience?'))).toBe('Yes');
    expect(written(years('Do you have at least 10 years of experience?'))).toBe('No');
  });

  it('writes the current or most recent employer and job title, and the headline, from the latest role', () => {
    for (const label of ['Who is your current or most recent employer?', 'Current or most recent employer',
      'Most recent employer', 'Who is your current employer?']) {
      expect(written(field(label, 'text')), label).toBe('Quillfeather Labs');
    }
    for (const label of ['What is your current or most recent job title?', 'Current or most recent job title']) {
      expect(written(field(label, 'text')), label).toBe('Senior Software Engineer');
    }
    expect(written(field('Headline', 'text', undefined, { section: 'profile' }))).toBe('Senior Software Engineer');
  });

  it('answers a role’s own questions from its entry: still there, what was done, whether it may be contacted', () => {
    const role = { section: 'experience', block: 0 };
    expect(written(field('Current Employer', 'radio', YES_NO, role))).toBe('Yes');
    expect(written(field('Description, Duties, and Responsibilities', 'text', undefined, role)))
      .toContain('QUILLFEATHER-DESC-F7Q2');
    expect(written(field('Description', 'textarea', undefined, { section: 'work-experience' })))
      .toContain('QUILLFEATHER-DESC-F7Q2');
    const contact = field('Can Contact', 'radio', YES_NO, role);
    leftToThem(contact);
    expect(written(contact, profileWith((profile) => { profile.experience[0]!.mayContact = true; }))).toBe('Yes');
  });

  it('answers "worked here before" as an employee or as a contractor from the work history', () => {
    expect(written(field('Have you previously been employed as a Full-Time Employee or Intern at GitHub?', 'select',
      ['- Make a Selection -', 'Yes', 'No']))).toBe('No');
    expect(written(field('Are you now or have you ever been a contractor at AEP?', 'combobox', YES_NO))).toBe('No');
  });

  it('answers the degree held and the highest level from the education', () => {
    expect(written(field('What is your highest level of education?', 'checkbox-group',
      ['Bachelor\'s', 'Master\'s', 'PHD', 'Other']))).toEqual(['Bachelor\'s']);
    const held = (label: string) => written(field(label, 'radio', YES_NO));
    expect(held('Do you have a bachelor\'s degree?')).toBe('Yes');
    expect(held('Have you completed a Master\'s degree?')).toBe('No');
    expect(held('Do you have a bachelor\'s degree in Computer Science or a related field?')).toBe('Yes');
    expect(held('Do you have a bachelor\'s degree in Electrical or Computer Engineering?')).toBe('No');
  });

  it('answers a school’s own questions from its entry, and leaves its notes alone', () => {
    const school = { section: 'education', block: 0 };
    expect(written(field('Institution Type', 'select', ['High School', 'University', 'Graduate School', 'Other'],
      school))).toBe('University');
    expect(written(field('Currently Enrolled', 'radio', YES_NO, school))).toBe('No');
    expect(written(field('Type', 'select', ['Other', 'High School', 'Technical/Trade School', 'College/University',
      'Continuing Education'], school))).toBe('College/University');
    expect(written(field('Status', 'select', ['Graduated', 'In Process', 'Did Not Complete'], school))).toBe('Graduated');
    expect(readAs(field('Search schools...', 'typeahead-remote', undefined, school))).toBe('education.school');
    const notes = field('Description', 'textarea', undefined, { section: 'education' });
    expect(readAs(notes)).toBe('unknown');
    leftToThem(notes);
  });
});

describe('where, when and how the person works', () => {
  it('answers where the person would work from with the home address', () => {
    expect(readAs(field('Which country do you intend to work from?', 'typeahead-remote'))).toBe('address.country');
    expect(written(field('From where do you intend to work?', 'text'))).toBe('Austin, TX');
    expect(written(field('State or Province', 'select', ['Alabama', 'Alaska', 'Arizona', 'Texas'],
      { section: 'contact-information' }))).toBe('Texas');
  });

  it('answers the office days asked from the days the person can work from an office', () => {
    const anchor = field('We work from our offices on Mondays, Tuesdays, and Thursdays (Anchor Days). If you need an '
      + 'accommodation, we\'ll partner with you and explore reasonable options consistent with applicable law. Are you '
      + 'able to commit to working from one of our offices on Anchor Days each week?', 'radio', YES_NO);
    leftToThem(anchor);
    expect(written(anchor, profileWith((profile) => { profile.preferences.officeDays = 3; }))).toBe('Yes');
    expect(written(anchor, profileWith((profile) => { profile.preferences.officeDays = 2; }))).toBe('No');
  });

  it('types the relocation answer, with the places, into a box of text', () => {
    const box = field('Are you looking and/or willing to relocate? If so, please include detail here', 'textarea');
    leftToThem(box);
    expect(written(box, profileWith((profile) => {
      profile.preferences.relocation = { kind: 'value', value: true };
      profile.preferences.relocationPlaces = ['Denver, CO', 'Seattle, WA'];
    }))).toBe('Yes (Denver, CO; Seattle, WA)');
    expect(written(box, profileWith((profile) => {
      profile.preferences.relocation = { kind: 'value', value: false };
    }))).toBe('No');
  });

  it('answers the notice period or earliest start from the start the person gave', () => {
    const notice = field('What is your notice period or earliest availability?', 'text');
    leftToThem(notice);
    expect(written(notice, profileWith((profile) => {
      profile.preferences.startDate = { kind: 'weeks', weeks: 2 };
    }))).toBe('2 weeks');
    expect(written(notice, profileWith((profile) => {
      profile.preferences.startDate = { kind: 'date', date: { y: 2027, m: 1, d: 4 } };
    }))).toBe('01/04/2027');
  });

  it('answers "interviewed with us before" as the person answers "applied before"', () => {
    const before = field('Have you previously interviewed with Citrin Cooperman? If so, include details here.',
      'textarea');
    leftToThem(before);
    expect(written(before, profileWith((profile) => { profile.preferences.previouslyApplied = 'no'; }))).toBe('No');
  });
});

describe('links, names, the phone and the languages', () => {
  it('writes the links asked by what they show', () => {
    const { links } = goldenProfile();
    expect(written(field('Where can we find samples of your code?', 'text'))).toBe(links.github);
    expect(written(field('Where can we learn more about you?', 'text'))).toBe(links.portfolio);
    leftToThem(field('Other Links', 'textarea'));
  });

  it('writes the preferred name, the phone’s country code and kind, and the pay basis', () => {
    expect(written(field('[Optional] Preferred Full Name (The name that you would like to be referred to as. Please '
      + 'input your legal name in the first and last name fields above.)', 'text'))).toBe('Alex Rivera');
    expect(written(field('Country/Region Code', 'select', ['- Select -', 'Albania (+355)', 'United States (+1)',
      'Canada (+1)']))).toBe('United States (+1)');
    expect(written(field('Type', 'radio', ['Mobile', 'Home', 'Work', 'Other']))).toBe('Mobile');
    expect(written(field('Per', 'select', ['year', 'month', 'week', 'hour', 'PP']))).toBe('year');
  });

  it('names the languages the person speaks, and a level only for a language they list', () => {
    expect(written(field('Please type in a language that you speak', 'text', undefined,
      { section: 'preliminary-questions' }))).toBe('English, Spanish');
    const cefr = ['A1 Beginner', 'A2 Elementary', 'B1 Intermediate', 'B2 Upper-Intermediate', 'C1 Advanced',
      'C2 Native, Near-Native'];
    const german = field('What\'s your level of German language?', 'radio', cefr, { section: 'application' });
    expect(readAs(german)).toBe('languages.proficiency');
    leftToThem(german);
    // The only language listed is never the one a question names that the person does not speak.
    leftToThem(german, profileWith((profile) => {
      profile.languages = [{ name: 'English', code: 'en', proficiency: 'native' }];
    }));
    expect(written(field('Spanish proficiency', 'select', ['Elementary', 'Limited working', 'Professional working',
      'Full professional', 'Native']))).toBe('Professional working');
  });

  it('writes N/A for a referrer’s name where nobody referred the person', () => {
    expect(written(field('If you were referred to BeyondTrust please enter their name below', 'text', undefined,
      { section: 'apply-for-this-job' }))).toBe('N/A');
  });
});

describe('relatives, conflicts of interest and outside activities', () => {
  const MILLIMAN = 'Are you related to any current Milliman employee or married to any current Milliman employee?';

  it('reads a company the person lists where the question names it itself, whatever the posting calls itself', () => {
    expect(namesListedCompany(MILLIMAN, 'Milliman')).toBe(true);
    expect(namesListedCompany(MILLIMAN, 'Milliman, Inc.')).toBe(true);
    expect(namesListedCompany('Have you ever worked at AEP?', 'American Electric Power')).toBe(true);
    // Never a common word written small, a company set aside, or "here".
    expect(namesListedCompany('Do you have relatives at any of our target companies?', 'Target')).toBe(false);
    expect(namesListedCompany('Other than Milliman, do you have relatives at a client of ours?', 'Milliman'))
      .toBe(false);
    expect(namesListedCompany('Do you have relatives working here?', 'Milliman')).toBe(false);
  });

  it('answers a relatives question that names its company, the posting under another name (a staffing agency)', () => {
    const related = field(MILLIMAN, 'radio', YES_NO);
    const agency = { company: 'Robert Half', title: 'Actuarial Analyst' };
    expect(readAs(related)).toBe('screening.relatives');
    leftToThem(related, goldenProfile(), agency);
    // Undo proof: drop namesListedCompany from policy.ts relativesValue and this writes No.
    expect(written(related, profileWith((profile) => {
      profile.screening.relativesAt = { kind: 'value', value: ['Milliman'] };
    }), agency)).toBe('Yes');
    expect(written(related, profileWith((profile) => {
      profile.screening.relativesAt = { kind: 'value', value: [] };
    }), agency)).toBe('No');
  });

  it('gives a relatives question that asks of friends or other ties besides only the Yes the list entails', () => {
    const friends = field('Do you have any relatives or friends employed by this company?', 'radio', YES_NO,
      { section: 'additional-information' });
    const ties = field('Do you have any family members, close personal relationships, or business relationships with '
      + 'someone who is employed by HJF or applicable programs/affiliates?', 'radio', YES_NO,
    { section: 'application-questions' });
    for (const spec of [friends, ties]) {
      expect(readAs(spec), spec.label).toBe('screening.relatives');
      leftToThem(spec);
      leftToThem(spec, profileWith((profile) => { profile.screening.relativesAt = { kind: 'value', value: [] }; }));
    }
    expect(written(friends, profileWith((profile) => {
      profile.screening.relativesAt = { kind: 'value', value: ['Acme'] };
    }))).toBe('Yes');
    expect(written(ties, profileWith((profile) => {
      profile.screening.relativesAt = { kind: 'value', value: ['HJF'] };
    }))).toBe('Yes');
  });

  it('answers Xplor’s conflict questions from the conflict-of-interest answer, ties to family only with the relatives',
    () => {
      const xplor = { section: 'preliminary-questions' };
      const personal = field('Personal Relationships: Do you have any personal relationships, such as friendships, '
        + 'family connections, or other close associations, with vendors, contractors, or competitors of Xplor?',
      'radio', YES_NO, xplor);
      const board = field('Board Memberships: Are you involved or serve on the board of directors or advisory board '
        + 'for any vendors, suppliers, or competitor companies that may have any current or potential business '
        + 'dealings with Xplor?', 'radio', YES_NO, xplor);
      const outside = field('Outside Employment: Do you have any outside employment or consulting arrangements with any '
        + 'potential competitors or companies that may be perceived to conflict with your responsibilities at Xplor?',
      'radio', YES_NO, xplor);
      const none = profileWith((profile) => {
        profile.screening.conflictOfInterest = { kind: 'value', value: false };
      });
      const some = profileWith((profile) => {
        profile.screening.conflictOfInterest = { kind: 'value', value: true };
      });
      for (const spec of [personal, board, outside]) {
        expect(readAs(spec), spec.label).toBe('screening.conflictOfInterest');
        leftToThem(spec);
        // A Yes may be of another kind than the one asked: the person's.
        leftToThem(spec, some);
      }
      expect(written(board, none)).toBe('No');
      expect(written(outside, none)).toBe('No');
      // Family connections are asked too: a No needs the relatives answer's No besides.
      leftToThem(personal, none);
      expect(written(personal, profileWith((profile) => {
        profile.screening.conflictOfInterest = { kind: 'value', value: false };
        profile.screening.relativesAt = { kind: 'value', value: [] };
      }))).toBe('No');
      // A parent company, a family of companies or work related to a duty is no family tie: the No stands.
      for (const label of ['Outside Employment: Do you have any outside employment or consulting arrangements with our '
        + 'parent company\'s competitors or companies that may be perceived to conflict with your responsibilities at '
        + 'Xplor?', 'Board Memberships: Are you involved or serve on the board of directors or advisory board for any '
        + 'vendors, suppliers, or competitor companies of the Xplor family of companies?']) {
        const spec = field(label, 'radio', YES_NO, xplor);
        expect(readAs(spec), label).toBe('screening.conflictOfInterest');
        expect(written(spec, none), label).toBe('No');
      }
    });
});

describe('consents and the self-identification page', () => {
  it('ticks what the Consents mode ticks, and reads the privacy notice and a read-and-understood box', () => {
    // 2026-12-17 (§74; the owner, asked what a box of TailorIT's "I agree to" row left unselected means: "Leave it
    // unanswered"): a question about text messages is the person's until they choose text messages (it was Yes under
    // Consents: All); chosen, Yes.
    const texts = field('Text me updates about my application', 'radio', YES_NO);
    expect(written(texts)).toBeUndefined();
    expect(planned(texts).every((plan) => plan.row.reason === 'consent-requires-user')).toBe(true);
    expect(written(texts, profileWith((profile) => { profile.preferences.textMessages = true; }))).toBe('Yes');
    expect(written(field('Please confirm you read and understand the above.', 'checkbox'))).toBe('check');
    const privacy = field('Please be informed that your application to this job offer will trigger some processing of '
      + 'your personal data by the recruiting company, the data controller.', 'checkbox', undefined,
    { section: 'preliminary-questions' });
    expect(readAs(privacy)).toBe('consent.privacy');
    expect(written(privacy)).toBe('check');
  });

  it('reads a bare "Date" and a list of races on the self-identification page', () => {
    const page = { section: 'voluntary-information' };
    expect(readAs(field('Date', 'date', undefined, page))).toBe('consent.signatureDate');
    const races = field('Make a Selection', 'select', ['White', 'Black or African American',
      'Native Hawaiian or Other Pacific Islander', 'Asian', 'American Indian or Alaskan Native', 'Two or more races'],
    page);
    expect(readAs(races)).toBe('eeo.race');
  });
});

describe('an expected salary the person has the profile decide (settings version 15)', () => {
  const SALARY = specOf('What is your desired salary?', 'text', { required: true });
  const POSTED = { min: 200_000, max: 250_000, period: 'year' as const, currency: 'USD' };
  const paid = profileWith((profile) => {
    profile.preferences.expectedSalary = { kind: 'value',
      value: { min: 120_000, max: 150_000, currency: 'USD', period: 'year' } };
  });
  const run = (profile: Profile, extra: { salaryFromProfile?: true; keepWithinPosted?: true }) => planOf([SALARY], {
    profile, payToAi: true, posting: { company: 'Acme', pay: POSTED }, ...extra });

  it('writes the profile’s figure, kept within the posted range where the person keeps it, and asks nothing', () => {
    for (const [extra, text] of [[{}, '120000'], [{ keepWithinPosted: true as const }, '200000']] as const) {
      const out = run(paid, { salaryFromProfile: true, ...extra });
      expect(out.ask?.answers ?? []).toEqual([]);
      expect(fieldOf(out, SALARY).write?.value).toMatchObject({ kind: 'text', text });
    }
    // None in the profile: the posted minimum where kept within it, else the person's.
    const kept = run(goldenProfile(), { salaryFromProfile: true, keepWithinPosted: true });
    expect(kept.ask?.answers ?? []).toEqual([]);
    expect(fieldOf(kept, SALARY).write?.value).toMatchObject({ kind: 'text', text: '200000' });
    const left = run(goldenProfile(), { salaryFromProfile: true });
    expect(left.ask?.answers ?? []).toEqual([]);
    expect(fieldOf(left, SALARY).write).toBeUndefined();
  });

  it('asks TailorIT’s AI, as before, where the person leaves it the deciding', () => {
    // Undo proof for the line above: without the early return in frame.ts, these are what the person's choice gives.
    expect(run(paid, {}).ask?.answers).toHaveLength(1);
    expect(run(goldenProfile(), {}).ask?.answers).toHaveLength(1);
  });
});
