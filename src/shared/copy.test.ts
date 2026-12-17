import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { platformAdapter } from '../adapters'; // the jr7 review's C-2: read only
import { ATS_CONFIGS } from '../adapters/configured/registry'; // the jr7 review's C-2: read only
import { CONSENT_CATEGORIES, FIELD_KINDS, FILL_STATUSES, MATCHER_STAGES, PLATFORMS, PROVENANCES, type Platform } from '../core/enums';
import { isNetPlatform } from '../dom/submit-net-protocol'; // the jr7 review's C-2: read only
import { AI_OPENED_CATEGORIES } from '../core/resolver/categories';
import { REASON_CODES } from '../core/types/fill';
import { PAUSE_REASONS, RUN_STATUSES } from '../core/types/run';
import { SAVE_ANSWER_OUTCOMES } from '../messaging/schemas';
import { SIGNUP_COPY } from '../ui/page/signup-copy';
import { API8_COPY } from '../ui/options/copy-api8'; // v3.2 EXT
import { API9_COPY, DISCLOSURE_PARAGRAPHS } from '../ui/options/copy-api9'; // v3.0 X1-EXT
import { V391_COPY } from '../ui/options/copy-v391'; // v3.9.1 (TailorIT's v391 AUTO)
import { CAPTURE_COPY, COPY, PAGE_COPY } from './copy';
import { QUEUE_SUBMIT_PLATFORMS, RECORDED_SUBMIT_PLATFORMS } from './queue-submit';
import { NOTICE_CODES } from './report';
import { DISCLOSURE_FEATURES, DISCLOSURE_VERSION, disclosureCovers } from './stored';

/** A sentence a person reads: it starts with a capital or a quote, ends with a full stop, and is not a placeholder. */
const SENTENCE = /^["A-Z(].*[.]$/s;

/**
 * The jr6 integration fixes (the completeness review's gap 2): each version of the first-run disclosure, with the
 * sha256 of its words (JSON of the four paragraphs and the consent line, as `disclosureHash` reads them). A connected
 * browser that acknowledged an older version is asked again (stored.ts DISCLOSURE_VERSION), so new words need a new
 * version: changing them without a row here fails, and so does a version with no row. Versions before 14 predate this
 * table. 15 (jr6) had reached no one when the jr6 integration fixes reworded it (the button's name as it reads, and what
 * a download Apply is told), so it kept its number. 16 (jr7) had reached no one (the extension's main is at 15) when
 * the jr7 review fixes reworded it (C-1, A-6: who joins Run auto-apply as built, the sites already in that may email a
 * code, the step that is the person's, Workday's jobs whatever the tenant asks; A-7: a national id never sent), so it
 * kept its number too. 17 (v3.0 X1-EXT, autofill API 9) adds the closed-link reports' line after the second paragraph,
 * outside copy.ts (ui/options/copy-api9.ts DISCLOSURE_PARAGRAPHS, the disclosure as every page shows it), so the hash
 * reads the shown paragraphs from 17 on.
 */
const DISCLOSURE_HASHES: readonly { version: number; sha256: string }[] = [
  { version: 14, sha256: 'ad97b204db52277072884bbc2168b5f85d7d2edad738e7a10885428ad03f0532' }, // v1.5 part 2
  { version: 15, sha256: '3383e740883fcc6c5fe8048c3c0d6df52db758235fbe6b33d69433fd14da3e1d' }, // jr6
  { version: 16, sha256: 'db3f71fc98b8c79f5449044fb2d4f6335c4002bab7b7be1f536d152506c08e88' }, // jr7 (its review fixes)
  { version: 17, sha256: '574ae5cf21149300f2ed23f424fb138d100c917c1ebe667f540abf2ca14934b6' }, // v3.0 X1-EXT (API 9)
  { version: 18, sha256: 'e4fb9eea14177cbdf3c8297a87ef37080343f1f2a67636d7b6e89e50732e47f8' }, // v3.9.1 (TailorIT's v391 AUTO: the automatic job adds)
  { version: 19, sha256: 'e44f8690268661301bc4280611b7c05a1c3421f47a7c3c567aeac974f632cc24' }, // v392 FIX-EXT2 (DX2: the posting a careers page shows from its job board)
  { version: 20, sha256: 'a2b5878369294d176416e4ff68abb16d574bb3096f672cfefaea45082eb5974a' }, // 2026-12-09 (the owner's D1b: what a pay question gives TailorIT's AI)
  { version: 21, sha256: 'b8bec7172e7ee791544a564313e92508e5e5f26222725d3660004785d06d68a8' }, // 2026-12-16 (§63: legal questions from the profile alone, never the AI's guess)
];

/** The disclosure's words as DISCLOSURE_HASHES pins them: the paragraphs every page shows (v3.0 X1-EXT: copy.ts's with
 *  the reports' line), and the consent line. */
function disclosureHash(): string {
  const { consentLine } = COPY.options.connection;
  return createHash('sha256').update(JSON.stringify([...DISCLOSURE_PARAGRAPHS, consentLine])).digest('hex');
}

/** 2026-12-09 (the owner's D1b): version 20's pay sentences, each beside the words of 19 it took the place of (its
 *  third paragraph's aside, its fourth's list, its two new sentences, its never-list). */
const PAY_SENTENCES_V20 = "A question about the pay you expect gets its figure from your TailorIT's AI, which is given your "
  + 'target pay range from your profile (its minimum, maximum, period and currency), your years of experience from '
  + "your work history and your job level, the job's posted pay range and the years of experience it asks for where "
  + "they are known, and whether Keep within the job's posted salary range is on in its settings; the extension then "
  + 'keeps the figure within the posted range when that is on and the job posts one, else within your target range. '
  + 'Without the AI (under Profile only for AI answers, with answering the questions your profile does not turned '
  + 'off, on a posting that says AI is not allowed unless you choose otherwise, or until you choose I understand on '
  + 'this notice) it answers your minimum, kept within the same range; a question about your current or past pay is '
  + 'left empty unless it asks what you expect. ';
const V20_SWAPS: ReadonlyArray<readonly [string, string]> = [
  [" (for a question about the pay you expect, its AI works from your profile's target pay range instead, as said "
    + 'below)', ''],
  ['a non-compete or relatives that your profile does not answer',
    'a non-compete, relatives or pay that your profile does not answer'],
  [PAY_SENTENCES_V20, ''],
  ['essential functions and consent answers never go to the AI, nor does any pay answer but what is said above.',
    'essential functions, pay and consent answers never go to the AI.'],
];

/** The paragraphs as version 19 read them: version 20's pay sentences put back as they were. */
const asV19 = (paragraphs: readonly string[]) => paragraphs.map((paragraph) => V20_SWAPS.reduce((text, [now, was]) =>
  text.replace(now, was), paragraph));

/** 2026-12-16 (docs/SPEC-AMENDMENTS.md §63, the owner: "you should answer them without AI ... AI will be used for only
 *  matching"): version 21's sentences on the AI answers mode, beside the words of 20 they took the place of. */
const V21_SWAPS: ReadonlyArray<readonly [string, string]> = [
  ["Unless you choose Profile only for AI answers under Modes, attention checks your profile does not answer get the "
    + "AI's best guess too, from the question and its options alone. Questions about work authorization, sponsorship, "
    + 'a visa, citizenship, a clearance, government service, military training, age, criminal history, a non-compete, '
    + 'relatives, a health care program exclusion or working for the company before are answered from your profile '
    + 'alone, or left for you.',
  'Unless you choose Profile only for AI answers under Modes, questions about work authorization, sponsorship, a visa, '
    + 'a clearance, government service, military training, age, criminal history, a non-compete or relatives that your '
    + "profile does not answer, and attention checks, get the AI's best guess too, from the question and its options "
    + 'alone.'],
];

/** The paragraphs as version 20 read them: version 21's sentences put back as they were. */
const asV20 = (paragraphs: readonly string[]) => paragraphs.map((paragraph) => V21_SWAPS.reduce((text, [now, was]) =>
  text.replace(now, was), paragraph));

/** Every string a COPY tree holds (a function's own source too, for the words it builds). */
function stringsOf(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (typeof value === 'function') return [String(value)];
  if (value !== null && typeof value === 'object') return Object.values(value).flatMap(stringsOf);
  return [];
}

/** The disclosure's sentences, as a person reads them. */
const disclosureSentences = () => COPY.options.connection.disclosure
  .flatMap((paragraph) => paragraph.split(/(?<=\.)\s+(?=["A-Z])/));

describe('the copy', () => {
  it('has a plain sentence for every reason code, and nothing for a code that does not exist', () => {
    expect(Object.keys(COPY.reasons).sort()).toEqual([...REASON_CODES].sort());
    for (const code of REASON_CODES) {
      expect(COPY.reasons[code], code).toMatch(SENTENCE);
      expect(COPY.reasons[code], code).not.toMatch(/TODO|TBD|\bcode\b|_/i);
    }
  });

  it('has a sentence for every notice', () => {
    expect(Object.keys(COPY.notices).sort()).toEqual([...NOTICE_CODES].sort());
    for (const code of NOTICE_CODES) expect(COPY.notices[code], code).toMatch(SENTENCE);
  });

  it("keeps the plan's exact words", () => {
    expect(COPY.tripwire).toBe('This page contains text addressed to AI tools. It was ignored.');
    expect(COPY.notices.tripwire).toBe(COPY.tripwire);
    expect(COPY.notices.policy).toBe('This posting says AI-assisted applications are not allowed. Filling is your decision.');
    expect(COPY.notices['policy-unreadable'])
      .toBe("I couldn't read this posting to check whether it allows AI tools. Check it before you submit.");
    expect(COPY.notices['final-unknown']).toBe("I can't tell whether this is the last step, so I won't press anything.");
    expect(COPY.notices['max-steps'])
      .toBe('This application has more steps than I can follow, so I stopped here. Please finish it yourself.');
    expect(COPY.reasons['sensitive-not-shared']).toBe("This browser may not read your work authorization and self-identification "
      + "answers. To allow it, connect the extension again from TailorIT's Settings › Autofill with that box ticked.");
    expect(COPY.reasons['resume-format-unsupported']).toBe('Your resume is an old Word file. Choose a PDF resume in TailorIT.');
    // The plan's sentence, as the owner's decision of 2026-11-01 left it: the answers never go, and since then the
    // legal, pay and attention-check questions the profile does not answer may (docs/SPEC-AMENDMENTS.md §11). 2026-12-09
    // (the owner's D1b: the notice "changes to say what is sent now"): for a pay question the AI gets the target range
    // and experience. 2026-12-11 (`normalize`, the owner: "server AI runs and then normalize the question"): a
    // self-identification question's words go, never an answer, so the AI says what it asks. 2026-12-13 (the owner:
    // "AI will match this"): a lone box no rule reads goes too, by its label alone (core/plan/frame.ts).
    expect(COPY.options.ai.never).toBe('Your EEO, authorization, sponsorship and criminal record answers never go to the '
      + 'AI; for a pay question it gets your target pay range and experience. A self-identification question, or a box '
      + 'the extension does not recognise, goes to it only by its words, never with your answer, so it can say what it '
      + 'asks; consent questions are never sent to it.');
    expect([COPY.policyFillAnyway, COPY.policyCancel]).toEqual(['Fill anyway', 'Cancel']);
    // Phase 6: the page's card and the panel's say the same line when only TailorIT's saved copy held the statement.
    expect(COPY.policyFromStoredCopy).toBe(COPY.notices['policy-stored-copy']);
  });

  it('names every field kind', () => {
    expect(Object.keys(COPY.fieldKinds).sort()).toEqual([...FIELD_KINDS].sort());
  });

  it("names the launcher's progress, never a count of fields that need the person (v4, D11), and draws nothing on the page (the owner's decision of 2026-11-01)", () => {
    expect([COPY.launcherReview(), COPY.launcherReview(100), COPY.launcherReview(40)]).toEqual(['Autofill is done. Open the review',
      'Autofill is done. Open the review', 'Autofill is done: 40% filled. Open the review']);
    expect(COPY.launcherNeedsYou).not.toMatch(/needs you/i);
    expect(Object.keys(COPY)).not.toContain('chips');
    expect(Object.keys(COPY)).not.toContain('removeSelection');
    expect([COPY.aiChip, COPY.aiGuessChip]).toEqual(['AI', 'AI guess']);
  });

  it('names every status, provenance, matcher stage, run status, pause, platform and consent category', () => {
    expect(Object.keys(COPY.statuses).sort()).toEqual([...FILL_STATUSES].sort());
    expect(Object.keys(COPY.provenances).sort()).toEqual([...PROVENANCES].sort());
    expect(Object.keys(COPY.stages).sort()).toEqual([...MATCHER_STAGES].sort());
    expect(Object.keys(COPY.runStatuses).sort()).toEqual([...RUN_STATUSES].sort());
    expect(Object.keys(COPY.pauseReasons).sort()).toEqual([...PAUSE_REASONS].sort());
    for (const reason of PAUSE_REASONS) expect(COPY.pauseReasons[reason], reason).toMatch(SENTENCE);
    expect(Object.keys(COPY.platforms).sort()).toEqual([...PLATFORMS].sort());
    expect(Object.keys(COPY.options.consent.categories)).toEqual([...CONSENT_CATEGORIES]);
    for (const category of CONSENT_CATEGORIES) expect(COPY.options.consent.categories[category].help, category).toMatch(SENTENCE);
  });

  it('says what came of every Save my answer, and why one was not saved (Phase 6)', () => {
    expect(Object.keys(COPY.panel.saveOutcomes).sort()).toEqual([...SAVE_ANSWER_OUTCOMES].sort());
    for (const outcome of SAVE_ANSWER_OUTCOMES) expect(COPY.panel.saveOutcomes[outcome], outcome).toMatch(SENTENCE);
    expect(COPY.panel.saveOutcomes.saved).toBe(COPY.panel.answerSaved);
  });

  it('counts in words that fit the count', () => {
    expect(COPY.panel.started(0)).toBe('No application form was found in this tab.');
    expect(COPY.panel.started(1)).toBe('Filling the form.');
    expect(COPY.panel.started(2)).toBe('Filling 2 forms.');
    expect(COPY.options.data.cleared(1)).toBe('Cleared 1 saved run.');
    expect(COPY.options.data.cleared(3)).toBe('Cleared 3 saved runs.');
    expect(COPY.report.step(0, 6)).toBe('Step 1 of 6');
    expect(COPY.report.step(2)).toBe('Step 3');
  });

  it('names the brand as the headers draw it, the main button Autofill, and the progress as a percent (v3 Phase 3)', () => {
    expect(`${COPY.brand.name.join('')} ${COPY.brand.product}`).toBe(COPY.appName);
    expect(`${COPY.brand.name.join('')} ${COPY.brand.settings}`).toBe(COPY.optionsTitle);
    expect([COPY.panel.fill, COPY.panel.dryRun, COPY.panel.continue, COPY.panel.cancel]).toEqual(['Autofill', 'Dry run', 'Continue',
      'Cancel']);
    // Jobright's progress line: "Autofilling… 78%", then (v4 ui, the owner's screenshot 4) "7/7 required fields filled
    // | 100%".
    // v5 p1-panel: the sheet's header in Title Case (PLAN decisions 3 and 4: "7/9 Required Fields Filled | 77%").
    expect(COPY.report.progressFilled(9, 12, true)).toBe('9/12 Required Fields Filled');
    expect(COPY.report.progressFilled(2, 3, false)).toBe('2/3 Fields Filled');
    expect(COPY.report.progressDryRun(3, 4, true)).toBe('3/4 Required Fields Would Be Filled');
    expect(COPY.report.percent(75)).toBe('75%');
    expect(COPY.report.progressText(9, 12, true, 75)).toBe('9 of 12 required fields filled, 75%');
    // While it fills, "required" only when the form has required fields (v3 Phase 3 review).
    expect(COPY.report.progressWorking(75, true)).toBe('Autofilling, 75% of the required fields filled');
    expect(COPY.report.progressWorking(66, false)).toBe('Autofilling, 66% of the fields filled');
    expect([COPY.report.scanning, COPY.report.autofilling, COPY.report.requiredGroup, COPY.report.optionalGroup])
      .toEqual(['Scanning The Page', 'Autofilling', 'Required', 'Optional']);
    expect(COPY.report.sectionAdded(COPY.report.repeatables.education, 2, 3)).toBe('Education · 2 of 3 added');
    expect(COPY.launcherFilling(78)).toBe('Autofilling, 78%');
    expect([COPY.report.needsYou(1), COPY.report.needsYou(3)]).toEqual(['1 field is left for you', '3 fields are left for you']);
    // Worded apart from the launcher's count, which also counts the Add buttons left.
    expect(COPY.report.needsYou(3)).not.toBe(COPY.launcherReview(3).replace('Review: ', ''));
    for (const sentence of [COPY.report.allClear, COPY.panelEmpty, COPY.notices['deferred-fields'], COPY.notices['form-hidden'],
      COPY.panel.focusFailed]) {
      expect(sentence).toMatch(SENTENCE);
      expect(sentence).not.toMatch(/\bFill again\b|choose Fill\b/);
    }
  });

  it('gives docs/PRIVACY.md the disclosure the options page shows, word for word', () => {
    const privacy = readFileSync(new URL('../../docs/PRIVACY.md', import.meta.url), 'utf8');
    // v3.0 X1-EXT: as the pages draw it, the closed-link reports' line among it (DISCLOSURE_PARAGRAPHS). v3.2 EXT (E5):
    // and the summary the pages show above it, each line a "- " item of PRIVACY.md's quote.
    for (const paragraph of [...DISCLOSURE_PARAGRAPHS, COPY.options.connection.consentLine]) {
      expect(privacy, paragraph.slice(0, 40)).toContain(paragraph);
    }
    for (const line of COPY.options.connection.summary) expect(privacy, line).toContain(`> - ${line}`);
  });

  // v3.2 EXT (E5, the owner: "All description including extension should be very brief"): the summary says, in short
  // lines, each thing the full notice asks consent for: what it reads, what it tells and sends TailorIT, what goes to
  // the AI and what never does, when it submits, the password kept here, and that it talks only to TailorIT.
  it('sums up the disclosure in short lines that keep its meaning', () => {
    const { summary } = COPY.options.connection;
    for (const line of summary) {
      expect(line, line).toMatch(SENTENCE);
      expect(line.length, line).toBeLessThanOrEqual(160);
    }
    const said = summary.join(' ');
    for (const words of ['all websites', 'which job page you are on', 'look closed', "TailorIT's AI (Claude)",
      'never go to it', 'questions of applications you submit', 'shared with everyone', 'can be turned off',
      'Submits only when you press Submit', 'Submit to Auto', 'auto-apply', 'encrypted in this browser',
      'never goes to TailorIT', 'in memory only', 'Talks only to your TailorIT']) expect(said, words).toContain(words);
    expect(COPY.options.connection.fullNotice).toBe('Read the full notice');
  });

  // v3.2 EXT (E5): every "?" the extension's pages show is one short sentence (the reason a choice is blocked, appended
  // to a mode's, is its own); the full notice holds the detail.
  it('keeps every "?" explanation to one short sentence', () => {
    const tips: Record<string, string> = {};
    const add = (name: string, text: string) => {
      tips[name] = text;
    };
    const modes = COPY.options.modes;
    for (const key of ['next', 'submit', 'signIn', 'agentSkip', 'recordOwn', 'keepAnswers', 'afterPageTurn', 'consents',
      'ai', 'resumeOnPage', 'view', 'panel', 'noMatch', 'notifications'] as const) add(`modes.${key}`, modes[key].help);
    for (const key of ['needsPassword', 'needsDisclosure', 'needsConnection'] as const) add(`signIn.${key}`, modes.signIn[key]);
    for (const category of CONSENT_CATEGORIES) add(`consent.${category}`, COPY.options.consent.categories[category].help);
    const { options } = COPY;
    for (const [name, text] of Object.entries({
      'modes.intro': options.modes.intro, 'agent.intro': options.agent.intro, 'agent.runHelp': options.agent.runHelp,
      'consent.intro': options.consent.intro, 'ai.intro': options.ai.intro, 'ai.tiebreak': options.ai.tiebreakHelp,
      'ai.classify': options.ai.classifyHelp, 'ai.drafts': options.ai.draftsHelp, 'ai.answers': options.ai.answersHelp,
      'ai.profile-only': options.ai.whenForbidden['profile-onlyHelp'], 'ai.use-ai': options.ai.whenForbidden['use-aiHelp'],
      'interpretations.intro': options.interpretations.intro,
      'interpretations.country': options.interpretations.postingCountryForLegalHelp,
      'interpretations.races': options.interpretations.twoOrMoreRacesHelp,
      'interpretations.decline': options.interpretations.eeoDeclineByDefaultHelp,
      'sites.intro': options.sites.intro, 'sites.hint': options.sites.hint, 'queue.intro': options.queue.intro,
      'queue.duration': options.queue.durationSec.help, 'queue.acceleration': options.queue.accelerationSec.help,
      'queue.autofill': options.queue.autofillOnOpen.help, 'queue.tabs': options.queue.maxOpenTabs.help,
      'data.intro': options.data.intro, 'connection.code': options.connection.codeHelp,
      'api8.closeTab': API8_COPY.closeTabHelp, 'v391.intro': V391_COPY.options.intro,
      'api9.toggle': API9_COPY.options.toggleHelp, 'v391.toggle': V391_COPY.options.toggleHelp, 'signup.help': SIGNUP_COPY.help, 'signup.import': SIGNUP_COPY.importOffer,
      'setup.intro': COPY.setup.intro, 'setup.account': COPY.setup.accountHelp,
      'setup.expired': COPY.setup.accountExpired, 'setup.revoked': COPY.setup.accountRevoked,
      'setup.profile': COPY.setup.profileHelp, 'setup.unreadable': COPY.setup.profileUnreadable,
      'main.signUp': COPY.mainView.signUpHelp, 'main.entry': COPY.mainView.entryHelp,
      'unsupported.reload': COPY.panel.unsupported.reloadIntro, 'unsupported.reloadSite': COPY.panel.unsupported.reloadSiteIntro,
      'disclosureChanged.held': COPY.panel.disclosureChanged.held,
      // 2026-12-09 (the owner's D1, D1b and D8)
      'disclosureChanged.heldPay': COPY.panel.disclosureChanged.heldPay,
      'ai.withinPostedRange': COPY.options.ai.withinPostedRangeHelp, 'options.auto': COPY.options.auto.help,
      'job.matchTip': COPY.job.matchTip(12, 20),
      'tailor.resume': COPY.tailor.help.resume, 'tailor.coverLetter': COPY.tailor.help.coverLetter,
      'documents.help': COPY.documents.help, 'documents.ask': COPY.documents.askBeforeUploadEditHelp,
      'profile.intro': COPY.profile.intro, 'profile.conflict': COPY.profile.conflictHelp,
      'profile.email': COPY.profile.emailHelp('morgan@example.test'), 'profile.anythingElse': COPY.profile.anythingElseHelp,
      'profile.sensitive': COPY.profile.sensitiveHelp, 'profile.relocation': COPY.profile.relocationHelp,
      'profile.relatives': COPY.profile.relativesHelp, 'profile.race': COPY.profile.raceSelfDescribedHelp,
      // 2026-12-13 (the owner: "Profile should include all possible choice"): the basic information's "?"s.
      'profile.preferred': COPY.profile.preferredHelp, 'profile.preferredLast': COPY.profile.preferredLastHelp,
      'profile.otherNames': COPY.profile.otherNamesHelp, 'profile.county': COPY.profile.countyHelp,
      'profile.contactPreferences': COPY.profile.contactPreferencesHelp,
      'profile.textMessages': COPY.profile.textMessagesHelp, 'profile.whatsapp': COPY.profile.whatsappMessagesHelp,
      'profile.contactMethod': COPY.profile.contactMethodHelp, 'profile.otherJobs': COPY.profile.otherJobsHelp,
      'profile.referred': COPY.profile.referredByEmployeeHelp, 'profile.work': COPY.profile.workAvailabilityHelp,
      'profile.previouslyApplied': COPY.profile.previouslyAppliedHelp,
      'profile.employmentTypes': COPY.profile.employmentTypesHelp, 'profile.days': COPY.profile.availableDaysHelp,
      'profile.hours': COPY.profile.hoursPerWeekHelp, 'profile.officeDays': COPY.profile.officeDaysHelp,
      // 2026-12-15: Work Experience's "?" (each role's description and the skills come from the job's chosen resume).
      'profile.experience': COPY.profile.experienceHelp,
      'queue.start.auto': COPY.queue.startHelp('auto', 'auto'), 'queue.start.manual': COPY.queue.startHelp('manual', 'manual'),
      // 2026-12-16 (docs/SPEC-AMENDMENTS.md §64): the Advanced settings' "?"s.
      'advanced.workdayApply': COPY.settingsView.advanced.workdayApply.help,
      'advanced.skills': COPY.settingsView.advanced.skills.help,
      'advanced.descriptions': COPY.settingsView.advanced.descriptions.help,
    })) add(name, text);
    for (const [name, text] of Object.entries(tips)) {
      expect(text.length, `${name}: ${text}`).toBeLessThanOrEqual(140);
      expect(text.split(/(?<=[.!?])\s+(?=["A-Z])/), `${name}: one sentence`).toHaveLength(1);
    }
  });

  // 2026-12-15 (review; the owner: "For autofill, It won't use Skills and description on each role on work experience
  // on profiles. They will be fetched from resume."; docs/SPEC-AMENDMENTS.md §52): a run fills each role's description
  // and the skills from the resume chosen for the job (the tab's Change, else TailorIT's suggestion, else the profile's
  // resume to attach), also under Apply Without Resume, which attaches no file: Work Experience's "?" says so, never
  // that they come from the resume attached. Undo proof: put back "from the resume it attaches for that job" and this
  // fails.
  it('says a role’s description and the skills come from the resume chosen for the job, attached or not', () => {
    expect(COPY.profile.experienceHelp).toBe("Each application fills a role's description and your skills from the "
      + 'resume chosen for that job, attached or not.');
  });

  // The jr6 integration fixes (the completeness review's gap 2; the password review's sec-4/R4): the disclosure's words
  // and its version change together.
  it('pins the disclosure to its version: new words need a new DISCLOSURE_VERSION and a row of their own', () => {
    const versions = DISCLOSURE_HASHES.map((row) => row.version);
    expect(versions, 'one row per version, in order').toEqual([...new Set(versions)].sort((a, b) => a - b));
    expect(new Set(DISCLOSURE_HASHES.map((row) => row.sha256)).size, 'each version its own words').toBe(versions.length);
    const last = DISCLOSURE_HASHES.at(-1)!;
    expect(DISCLOSURE_VERSION, 'DISCLOSURE_VERSION is the last row\'s').toBe(last.version);
    expect(disclosureHash(), `the words of version ${last.version} changed: raise DISCLOSURE_VERSION and add a row`)
      .toBe(last.sha256);
  });

  // v392 FIX-EXT2 (TailorIT's SP v392 FIXES DX2; the ext review's MEDIUM-1): version 19 is 18 with one clause on the
  // automatic adds' line, every word of 18 kept: take the clause out and the words hash to 18's row again. The clause
  // names the posting a careers page shows from its Greenhouse or Ashby job board, sent by the board's address as soon
  // as the page shows it, never the careers page's.
  it("keeps every word of disclosure 18 in 19, which adds one clause for a careers page's embedded board posting", () => {
    const clause = "; and on an employer's careers page that shows a Greenhouse or Ashby job board's posting (with Company "
      + "career sites on), it sends that posting's address on its board in the same way, as soon as the page shows it, "
      + "never the careers page's own.";
    expect(V391_COPY.disclosure.split(clause)).toHaveLength(2);
    // 2026-12-09: from 19's words (asV19: version 20 rewrote its pay sentences, never this line; 2026-12-16, asV20:
    // version 21 its sentences on the AI answers mode).
    const v18 = asV19(asV20(DISCLOSURE_PARAGRAPHS)).map((paragraph) => (paragraph === V391_COPY.disclosure
      ? paragraph.replace(clause, '.') : paragraph));
    const { consentLine } = COPY.options.connection;
    expect(createHash('sha256').update(JSON.stringify([...v18, consentLine])).digest('hex'))
      .toBe(DISCLOSURE_HASHES.find((row) => row.version === 18)!.sha256);
    expect(DISCLOSURE_HASHES.find((row) => row.version === 19)).toBeDefined();
  });

  // 2026-12-09 (the owner's D1 and D1b: "TailorIT's published notice says pay answers never go to the AI. It changes to
  // say what is sent now"): version 20 is 19 with its pay sentences rewritten, every other word of 19 kept: put 19's
  // words back and the paragraphs hash to 19's row again. The new words name what a question about the pay the person
  // expects gives TailorIT's AI (the target range, experience and job level, the posting's pay and required years, the
  // setting), the range the extension keeps the figure in, and the answer without the AI; current pay stays empty.
  it('keeps every word of disclosure 19 in 20 but its pay sentences, which say what a pay question gives the AI', () => {
    // Each of V20_SWAPS' version 20 words stands once in version 20's notice (2026-12-16: asV20, version 21 its words).
    const v20 = asV20(DISCLOSURE_PARAGRAPHS);
    const notice = v20.join('\n');
    for (const [now] of V20_SWAPS) expect(notice.split(now), now.slice(0, 60)).toHaveLength(2);
    expect(notice).toContain(PAY_SENTENCES_V20.trim());
    const { consentLine } = COPY.options.connection;
    expect(createHash('sha256').update(JSON.stringify([...asV19(v20), consentLine])).digest('hex'))
      .toBe(DISCLOSURE_HASHES.find((row) => row.version === 19)!.sha256);
    // The summary says it too, and no line says pay answers never go.
    const { summary } = COPY.options.connection;
    expect(summary).toContain("For a pay question, its AI also gets your target pay range, your experience and the job's "
      + 'posted pay.');
    expect(summary.join(' ')).not.toMatch(/\bpay and consent answers never go\b/);
    expect(DISCLOSURE_HASHES.find((row) => row.version === 20)).toBeDefined();
  });

  // 2026-12-16 (docs/SPEC-AMENDMENTS.md §63, the owner: "you should answer them without AI ... AI will be used for only
  // matching"): version 21 is 20 with its sentence on the AI answers mode rewritten, every other word of 20 kept: put
  // 20's words back and the paragraphs hash to 20's row again. The new words name attention checks alone as what All
  // guesses, and the legal questions as the profile's answer or the person's. Less is sent: no feature waits for it.
  it('keeps every word of disclosure 20 in 21 but its sentence on the AI answers mode, which no longer guesses legal questions', () => {
    const notice = DISCLOSURE_PARAGRAPHS.join('\n');
    for (const [now, was] of V21_SWAPS) {
      expect(notice.split(now), now.slice(0, 60)).toHaveLength(2);
      expect(notice, was.slice(0, 60)).not.toContain(was);
    }
    const { consentLine } = COPY.options.connection;
    expect(createHash('sha256').update(JSON.stringify([...asV20(DISCLOSURE_PARAGRAPHS), consentLine])).digest('hex'))
      .toBe(DISCLOSURE_HASHES.find((row) => row.version === 20)!.sha256);
    expect(DISCLOSURE_HASHES.at(-1)!.version).toBe(21);
    expect(Math.max(...Object.values(DISCLOSURE_FEATURES))).toBe(20);
  });

  // 2026-12-09 (the owner's D1b: "DISCLOSURE_VERSION becomes 20, gated per feature: Submit and Sign-in holds keep
  // needing only v19 (a notice change about pay must not switch Auto off); pay goes to the AI only once v20 is
  // accepted"). Undo proof: gate everything on DISCLOSURE_VERSION again and 19 no longer covers the base.
  it('gates each feature on the notice version that first told it: 19 for every feature but pay to the AI, 20 for it', () => {
    expect(DISCLOSURE_FEATURES).toEqual({ base: 19, payToAi: 20 });
    expect(Object.values(DISCLOSURE_FEATURES).every((version) => version <= DISCLOSURE_VERSION)).toBe(true);
    expect([disclosureCovers(1, 'base'), disclosureCovers(18, 'base'), disclosureCovers(19, 'base'),
      disclosureCovers(20, 'base')]).toEqual([false, false, true, true]);
    expect([disclosureCovers(18, 'payToAi'), disclosureCovers(19, 'payToAi'), disclosureCovers(20, 'payToAi'),
      disclosureCovers(21, 'payToAi')]).toEqual([false, false, true, true]);
  });

  // v392 FIX-EXT2 (TailorIT's SP v392 FIXES DX1; the ext review's HIGH-1): the set-up view's one visible consent line
  // names what is read and sent with the summary's own line on what it tells TailorIT (disclosure 18's, quoted in
  // docs/PRIVACY.md), word for word: no disclosure words of its own.
  it("names what is read and sent in GO's one consent line, in the summary's own words", () => {
    const { consentBy, summary } = COPY.options.connection;
    const tells = summary.find((line) => line.startsWith('Tells your TailorIT which job page you are on'))!;
    expect(consentBy('GO')).toBe(`By pressing GO you agree to TailorIT Autofill's notice: it t${tells.slice(1)}`);
    expect(consentBy('GO').split(/(?<=[.!?])\s+(?=["A-Z])/), 'one sentence').toHaveLength(1);
  });

  // The jr6 review (C3): where a site asks for the email first, Autofill goes on only on Sign-in Auto or with Sign up &
  // Autofill. Version 14 said it in the sentence that names Sign-in on Auto. Since jr6 SHELL-A (BUILD D-d) a declared
  // email gate's email is typed in either Sign-in mode (content/orchestrator.ts gateFilling, runtime.ts wallStep), its
  // Next pressed only on Auto or with Sign up & Autofill; ADP's guest page is filled like any step in every mode, and
  // its Continue is pressed on Auto alone (signInContainerNow). So version 15's clause stands in a sentence of its own,
  // naming its Next as Auto's alone and never saying it goes on: Manual never presses it.
  it('says what it does where a site asks for your email first for Sign-in on Auto alone, or names Next as Auto’s alone', () => {
    const clause = 'asks for your email first';
    const sentences = COPY.options.connection.disclosure.flatMap((paragraph) => paragraph.split(/(?<=\.)\s+(?=["A-Z])/));
    const holding = sentences.filter((sentence) => sentence.includes(clause));
    expect(holding, `one sentence says "${clause}" (reworded? update this test)`).toHaveLength(1);
    const sentence = holding[0]!;
    const lead = sentence.slice(0, sentence.indexOf(clause));
    const autoAlone = lead.includes('Sign-in on Auto') && !lead.includes('Manual');
    expect(autoAlone || /\bNext only\b[^.;]*\bAuto\b/.test(sentence), sentence).toBe(true);
    if (!autoAlone) expect(sentence, sentence).not.toMatch(/\bgoes on\b/);
  });

  // jr6 apply F1 (F1.md §7, C6; the jr6 integration, disclosure 15): Autofill on a page with no form presses the site's
  // own Apply and the steps on the way (a consent among them, never its Decline), fills in the same tab on that site, and
  // presses nothing where the Apply would open a new tab, lead to another site or download a file.
  it('says where Autofill presses on a page with no form: the next step, the same tab and site, and what it refuses', () => {
    const [first] = COPY.options.connection.disclosure;
    for (const words of ['Consent & Continue', 'never its Decline', 'Apply manually', 'same tab', 'new tab',
      'another site', 'presses nothing']) expect(first).toContain(words);
    expect(first).not.toMatch(/Open Application/);
  });

  // The jr6 integration fixes (SEC-5): the door refuses an Apply that downloads a file, and the runtime says it as the
  // refusal 'none' (content/runtime.ts: `result.refusal === 'download' ? 'none'`), whose words are the "no form" line's.
  // So the notice says that, never that it tells you why.
  it('says what a download Apply is told: that there is no Apply Autofill could press', () => {
    const holding = disclosureSentences().filter((sentence) => sentence.includes('download a file'));
    expect(holding, 'one sentence names the download (reworded? update this test)').toHaveLength(1);
    const clause = holding[0]!.split(';').find((part) => part.includes('download a file'))!;
    expect(clause, clause).not.toMatch(/tells you why/);
    expect(clause, clause).toContain('no Apply it could press');
    expect(COPY.mainView.entryRefused.none).toContain('no Apply that Autofill could press');
  });

  // The jr6 integration fixes (DOC-11): the panel's button reads Sign Up & Autofill (mainView.signUpFill). Every word of
  // ours that names it, the notice and docs/PRIVACY.md included, names it so, and the no-password toast never asks for
  // it "again": Sign-in Auto shows that toast too, where the person never chose the button.
  it('names Sign Up & Autofill as its button reads, wherever the copy, the notice or PRIVACY.md names it', () => {
    const button = COPY.mainView.signUpFill;
    const privacy = readFileSync(new URL('../../docs/PRIVACY.md', import.meta.url), 'utf8');
    const named = [...stringsOf(COPY), ...stringsOf(PAGE_COPY), ...stringsOf(SIGNUP_COPY), privacy]
      .flatMap((words) => words.match(/sign[ -]?up & autofill/gi) ?? []);
    expect(named.length).toBeGreaterThan(10);
    expect([...new Set(named)]).toEqual([button]);
    expect(disclosureSentences().filter((sentence) => sentence.includes(button))).toHaveLength(2);
    expect(COPY.toasts.noSignIn).toContain(button);
    expect(COPY.toasts.noSignIn).not.toMatch(/\bagain\b/);
  });

  // The jr6 integration (RULES revD-01 and revD-04, owner question 435): AI answers' All also guesses a non-compete,
  // relatives and military training where the profile does not answer, each always marked an AI guess
  // (GUESS_ONLY_CATEGORIES); a job's essential functions never go to the AI, so the help never names them.
  // v3.2 EXT (E5): in one short sentence; the full notice names the topics.
  // 2026-12-16 (docs/SPEC-AMENDMENTS.md §63): pay and attention checks, never a legal question.
  it('says what AI answers: All guesses pay and attention checks, never legal questions nor the essential functions', () => {
    const { help } = COPY.options.modes.ai;
    for (const words of ['All lets the AI guess', 'never legal', 'pay', 'attention-check', 'your profile skips',
      'Profile only leaves them empty']) expect(help).toContain(words);
    expect(help).not.toMatch(/essential function/i);
    expect(help).toMatch(SENTENCE);
  });

  // The jr6 integration fixes (DOC-1): while a job's essential functions stay out of AI_OPENED_CATEGORIES (RULES
  // revD-01), docs/PRIVACY.md, the store listing's source, never says they go to the AI: each clause naming them that
  // says something goes, or gets a guess, says "never".
  it.skipIf(AI_OPENED_CATEGORIES.has('screening.essentialFunctions'))(
    'never says in docs/PRIVACY.md that a job’s essential functions go to the AI', () => {
      const privacy = readFileSync(new URL('../../docs/PRIVACY.md', import.meta.url), 'utf8');
      const clauses = privacy.split(/[;:()\n]|(?<=\.)\s+/).filter((clause) => /essential function/i.test(clause));
      expect(clauses.length).toBeGreaterThan(2);
      const saysTheyGo = clauses.filter((clause) => /\b(?:do|does|now|also) go\b|\bgo(?:es)? to (?:the )?(?:AI|Claude)\b|\bbest guess\b/i
        .test(clause) && !/\bnever\b/i.test(clause));
      expect(saysTheyGo).toEqual([]);
    });

  // The jr6 integration fixes (SEC-3, the coordinator's choice (b): keep the fetch, fix the words): an email gate with no
  // Sign-up Information email takes the profile's (background/index.ts profileEmail: profileCache.get()), which fetches
  // the profile when the worker has dropped it. PRIVACY.md and ARCHITECTURE.md say so, never that nothing is fetched.
  it('says an email gate’s profile email is read as any Autofill run reads the profile, fetched when not held', () => {
    const privacy = readFileSync(new URL('../../docs/PRIVACY.md', import.meta.url), 'utf8');
    const gates = privacy.slice(privacy.indexOf('## Email gates'), privacy.indexOf('## What reaches an AI model'));
    expect(gates).toContain('as any Autofill run reads the profile');
    expect(gates).toMatch(/GET \/profile/);
    expect(gates).not.toMatch(/nothing new is fetched/);
    const architecture = readFileSync(new URL('../../docs/ARCHITECTURE.md', import.meta.url), 'utf8');
    expect(architecture).not.toMatch(/the profile cache the fill already read, no new request/);
  });

  // The jr6 review (R3, R10): the job-site sign-in is the one saved in Sign-up Information (this browser) since jr6:
  // no word about signing in sends the person to TailorIT's Settings › Autofill to fix it, or says TailorIT holds one.
  it('sends the person to Sign-up Information, never TailorIT’s settings, for the job-site sign-in', () => {
    const signInWords = [COPY.notices['sign-in-auto'], COPY.notices['sign-in-unavailable'], COPY.notices['sign-in-failed'],
      COPY.mainView.signUpHelp, COPY.mainView.signUpNeedsPassword, COPY.toasts.signIn, COPY.toasts.signInFailed,
      COPY.toasts.noSignIn, COPY.toasts.signInTyped, ...Object.values(COPY.options.modes.signIn)];
    for (const words of signInWords) {
      expect(words, words).not.toMatch(/Settings › Autofill|saved in TailorIT/);
    }
    for (const words of [COPY.notices['sign-in-auto'], COPY.notices['sign-in-unavailable'], COPY.notices['sign-in-failed'],
      COPY.mainView.signUpHelp, COPY.mainView.signUpNeedsPassword, COPY.toasts.noSignIn]) {
      expect(words, words).toContain('Sign-up Information');
    }
    // "Import from TailorIT" is offered without saying TailorIT holds a sign-in it may not hold.
    expect(SIGNUP_COPY.importOffer).not.toMatch(/TailorIT keeps/);
    expect(SIGNUP_COPY.importNone).toContain("sign-ins saved for one site aren't imported");
  });

  it('keeps the development capture tool out of COPY, so production bundles never carry its words', () => {
    const shared = JSON.stringify(COPY, (_key, value: unknown) => (typeof value === 'function' ? String(value) : value));
    for (const text of Object.values(CAPTURE_COPY)) {
      const words = typeof text === 'function' ? String(text) : text;
      expect(shared.includes(words), words).toBe(false);
    }
  });

  // ── jr6 SHELL-A (FIXPLAN §6.12 items 1, 4 and 5; BUILD D-d; the APPLY merge's open item 10): its new words only ──
  it('says the page’s own password rule in its toast, each rule its own, the page’s number for its minimum', () => {
    const kinds = ['length', 'upper', 'lower', 'digit', 'special', 'alpha', 'login'] as const;
    const said = kinds.map((kind) => COPY.toasts.passwordRule(kind, 20));
    for (const words of said) {
      expect(words, words).toMatch(SENTENCE);
      expect(words, words).toContain('Sign-up Information');
      expect(words, words).toContain('typed nothing');
    }
    expect(new Set(said).size).toBe(kinds.length);
    expect(COPY.toasts.passwordRule('length', 20)).toContain('at least 20 characters');
    // Only the length rule carries a number: the page's own.
    for (const kind of kinds.filter((each) => each !== 'length')) expect(COPY.toasts.passwordRule(kind, 20)).not.toMatch(/\d/);
  });

  it('says each kind of account error in its own words, and what the person does next', () => {
    const { account } = COPY.toasts;
    expect(Object.keys(account).sort()).toEqual(['reset-password', 'verify-email', 'wrong-credentials']);
    for (const words of Object.values(account)) expect(words, words).toMatch(SENTENCE);
    expect(new Set(Object.values(account)).size).toBe(3);
    expect(account['verify-email']).toMatch(/\bemail\b/);
    expect(account['reset-password']).toMatch(/Forgot password/);
    expect(account['reset-password']).toContain('Sign-up Information');
    expect(account['wrong-credentials']).toMatch(/didn't accept/);
  });

  // The jr6 integration fixes (DOC-12, owner question 436): Sign-up Information keeps one password for every job site
  // (owner question 384), so the toasts for a reset or a refused password never send the person to change it there
  // without saying that it is every job site's.
  it('says the saved password is every job site’s wherever an account error points at Sign-up Information', () => {
    const { account } = COPY.toasts;
    for (const kind of ['reset-password', 'wrong-credentials'] as const) {
      expect(account[kind], kind).toContain('Sign-up Information');
      expect(account[kind], kind).toMatch(/\bevery job site\b/);
      expect(account[kind], kind).toMatch(SENTENCE);
    }
    expect(account['reset-password']).not.toMatch(/then save the new one/);
  });

  it('says an email gate’s Next is the person’s, never asks for a password there, and that the run waits for one to be '
    + 'saved', () => {
    for (const words of [COPY.toasts.gateTyped, COPY.toasts.gate]) {
      expect(words, words).toMatch(SENTENCE);
      expect(words, words).toMatch(/\bNext\b/);
      expect(words, words).not.toMatch(/password/i);
      expect(words, words).toMatch(/code/);
    }
    expect(COPY.toasts.gate).toContain('Sign Up & Autofill');
    expect(COPY.toasts.noSignInWaiting).toMatch(SENTENCE);
    expect(COPY.toasts.noSignInWaiting).toContain('Sign-up Information');
    expect(COPY.toasts.noSignInWaiting).toContain('5 minutes');
    expect(COPY.toasts.noSignInWaiting).not.toBe(COPY.toasts.noSignIn);
  });

  it('says the sign-in step, not the Apply, in the panel’s status while the frame works at a wall', () => {
    expect(COPY.mainView.signingIn).toMatch(SENTENCE);
    expect(COPY.mainView.signingIn).toMatch(/sign-in/);
    expect(COPY.mainView.signingIn).not.toMatch(/Apply/);
    expect(COPY.mainView.signingIn).not.toBe(COPY.mainView.entering);
  });
  // ── end jr6 SHELL-A ──

  // ── jr7 INT-7: the words the packages left to the integration (INT7-NOTES) ──
  it('names the documents hand-over plainly, for any site, as the assessment\'s note reads', () => {
    const words = COPY.queue.notes.documents;
    expect(words).not.toMatch(/your answer|:/); // the placeholder's shape is gone
    expect(words).toMatch(/^This site asks whether to save your documents/);
    expect(words).not.toMatch(/UltiPro|UKG/); // any adapter's 'documents' hand-over
    expect(words).not.toMatch(/\.$/); // read inside "Needs you (…)", as the assessment's note is
    expect(COPY.queue.notes.assessment).not.toMatch(/\.$/);
    expect(COPY.agent.line({ phase: 'off', job: null, doneToday: 0,
      last: { state: 'needs-you', reason: 'other', note: 'documents' } }))
      .toContain('(this site asks whether to save your documents to your profile there)');
  });

  // jr7 review C-5: a note read inside the agent's "Needs you (…)" starts in lower case, as the reasons there do; the
  // Queue tab's row shows it alone, as written.
  it('lower-cases a hand-over note inside the agent’s status line, and keeps it as written on its own', () => {
    const line = (note: 'assessment' | 'documents') => COPY.agent.line({ phase: 'off', job: null, doneToday: 0,
      last: { state: 'needs-you', reason: 'other', note } });
    expect(line('assessment')).toContain('Needs you (this application continues with an assessment)');
    expect(line('documents')).toContain('Needs you (this site asks whether to save your documents');
    for (const note of ['assessment', 'documents'] as const) {
      expect(line(note), note).not.toContain(`(${COPY.queue.notes[note]})`);
      expect(COPY.queue.notes[note], note).toMatch(/^[A-Z]/);
    }
  });

  it('says a field the page kept locked was not filled, and what the person can do, never only that it is locked', () => {
    const words = COPY.reasons['disabled-or-readonly'];
    expect(words).toMatch(SENTENCE);
    expect(words).toMatch(/not filled/);
    expect(words).toMatch(/yourself/);
  });

  it('names a required block left empty in words that fit a list of entries and a signature pad alike', () => {
    expect(PAGE_COPY.requiredBlockLeft('Skills')).toBe('Skills: required, still empty');
    expect(PAGE_COPY.requiredBlockLeft('Signature')).toBe('Signature: required, still empty');
    expect(PAGE_COPY.requiredBlockLeft('Signature')).not.toMatch(/add at least one/);
  });

  // Round 2: disclosure 16 (FIX7PLAN §12 item 4, Q7-15's drafts in TailorIT's own words).
  it('says in disclosure 16 where Run auto-apply and the Queue tab go, in TailorIT’s words, and the Jibe address', () => {
    const [first, second] = COPY.options.connection.disclosure;
    // v3.2 EXT (E5): Where Autofill works no longer lists the sites; v3.9.2 (E-8): nor does the unsupported view.
    for (const name of ['UKG Ready', 'Paycom', 'JobDiva', 'Eightfold']) expect(first, name).toContain(name);
    expect(first).toContain("UKG Ready's saashr.com, Paycom, JobDiva, Eightfold and others), it runs only on the job pages");
    // Run auto-apply's rule (D-3) and the Queue tab (D-4), as TailorIT labels them. The jr7 review (C-1, A-6): as
    // built, a new site joins only when its tested applications showed no check and no code, the sites already in stay
    // (Greenhouse's and iCIMS's emailed code or link), and Workday's jobs are taken whatever the tenant asks.
    expect(first).not.toContain('never a site that shows a check that you are human or sends you a code');
    expect(first).toContain('A site joins Run auto-apply only when none of the applications it was tested on there '
      + 'showed a check that you are human or asked for a code, but a site it already took stays');
    expect(first).toContain('may still email you a code or a link (Greenhouse, iCIMS)');
    expect(first).toContain('or the application goes on to a step that is yours (an assessment, say), it leaves that tab open');
    expect(first).toContain('On Workday it takes any job TailorIT can add, also where the employer asks you to sign in or make an account there: with Sign-in on Auto it signs in, or makes the account Workday asks for, with your job-site email and password');
    expect(first).toContain('and on Manual it stops there and tells your TailorIT the job needs you');
    expect(first).not.toMatch(/guest tenant/);
    expect(first).toContain('Queue tab only');
    expect(first).toContain('waits for the Queue tab');
    expect(first).toContain('it leaves that tab open for you and tells your TailorIT the job needs you');
    expect(first).toContain('it leaves Submit to you in that tab, whatever Submit is set to');
    expect(second).toContain("On an iCIMS Jibe job page it tells your TailorIT the job's iCIMS address");
  });

  // The jr7 review (C-2): the person's own Submit is armed on any platform (content/runtime.ts personSubmitted) and
  // recorded wherever the extension reads a sign after it, so the help names every such platform, derived here from the
  // adapters (read only): a configured success rule, a drawn sign of the platform's own (content/submitted.ts
  // platformSignsOf), an adapter's successSigns or confirmationAfter, a network sign, or an address its url.ts reads as
  // the page after submitting.
  // The jr7 review fixes (A-7, the background fixer's): a national id the person typed is never sent with a submitted
  // application, question or answer (background/submitted-forms.ts NEVER_SENT), as passwords and codes are not; the
  // disclosure and Keep my submitted answers say so.
  it('says a national identity number is never sent with the submitted answers, in the disclosure and the setting', () => {
    const third = COPY.options.connection.disclosure[2]!;
    expect(third).toContain('Passwords, checks that you are human, a national identity number you type (a Social Security number, say), hidden fields and what your files contain are never sent');
    // v3.2 EXT (E5): the setting's "?" in one sentence, still naming it.
    expect(COPY.options.modes.keepAnswers.help).toContain('never passwords, a national ID number or file contents');
  });

  it('names in Record applications I submit myself every site where it reads that an application went through', () => {
    const help = COPY.options.modes.recordOwn.help;
    const source = (path: string) => {
      try {
        return readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');
      } catch {
        return '';
      }
    };
    const drawn = source('../content/submitted.ts').split('function platformSignsOf(')[1]!.split('\n}\n')[0]!;
    const readsSign = (platform: Platform) => {
      const adapter = platformAdapter(platform);
      return ATS_CONFIGS[platform]?.success !== undefined || isNetPlatform(platform)
        || adapter?.successSigns !== undefined || adapter?.confirmationAfter !== undefined
        || drawn.includes(`platform === '${platform}'`)
        || /\bpage: [^,;]*'confirmation'|\['[^']*', 'confirmation'\]|\? 'confirmation'/
          .test(source(`../adapters/${platform}/url.ts`));
    };
    const reading = PLATFORMS.filter(readsSign);
    expect(new Set(reading), 'the list is the platforms that read a sign').toEqual(new Set(RECORDED_SUBMIT_PLATFORMS));
    for (const platform of QUEUE_SUBMIT_PLATFORMS) expect(reading, platform).toContain(platform);
    // v3.2 EXT (E5): the help no longer names them (one short sentence); it says where, without a list that could drift.
    for (const platform of PLATFORMS) expect(help, platform).not.toContain(COPY.platforms[platform]);
    expect(help).toContain('on sites where Autofill sees it go through');
  });
  // ── end jr7 INT-7 ──
});
