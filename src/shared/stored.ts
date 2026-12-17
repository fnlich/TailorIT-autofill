/*
 * The shapes of what the worker keeps between messages, outside RunState and reports: the token record in IndexedDB,
 * and its value-free records in storage.session (the pending pairing, the runs, the posting pages' policy hits). The
 * worker checks each one with these schemas on the way out, because storage can hold anything an older build wrote.
 * None of them holds a profile value, a page URL or page text.
 */
import { z } from 'zod';
import { EXTENSION_SCOPES } from '../contract/tailorit/connect';
import { PLATFORMS } from '../core/enums';

/** The token's IndexedDB record: the token, its id, expiry and scopes. The account's name and email are never stored:
 *  the worker reads them from TailorIT's session into memory. */
export const TokenRecordSchema = z.strictObject({
  token: z.string().regex(/^tia_[A-Za-z0-9_-]{43}$/),
  tokenId: z.string().min(1).max(100),
  /** ms since the epoch. */
  expiresAt: z.number().int().nonnegative(),
  scopes: z.array(z.enum(EXTENSION_SCOPES)).max(EXTENSION_SCOPES.length),
});
/** A checked token record. */
export type TokenRecord = z.infer<typeof TokenRecordSchema>;

/** storage.local `disclosure` (the v3 Phase 4 review): the version of the first-run disclosure the person last
 *  acknowledged, by connecting (pairing shows it) or by choosing I understand when it changed. */
export const DISCLOSURE_KEY = 'disclosure';
/** The disclosure's version (shared/copy.ts COPY.options.connection.disclosure): 1, the wording up to v3 Phase 3 (an
 *  install connected before it was kept holds none, read as 1); 2, v3 Phases 3b and 4 (Submit pressed for the person,
 *  Applied recorded, a posting's address told as it loads, the profile editor, the resume's preview); 3, v3 Phase 5 (the
 *  auto-apply agent, which submits unattended, and Sign-in mode Auto, which reads the job-site password); 4, v3 Phase 7a
 *  (Workable's application pages read and filled, what Ashby and Workable keep before Submit, and the accepted list
 *  options kept sealed: its review); 5, v3 Phases 6 and 7b (Workday's, iCIMS's, Taleo's, SuccessFactors' and Oracle's
 *  pages read, the postings on platforms TailorIT reads told to it as they load, and Sign-in Auto at an email-first
 *  step: the email typed there alone); 6, v3 Phase 8 (Company career sites: every https page read, LinkedIn and the
 *  employee HR systems never, to recognise an application form on an employer's own site, filled as on the other sites,
 *  its origin and path (and the posting's id) told to TailorIT when its side panel opens or Autofill starts); 7, the
 *  snapshot build of 2026-11-06 (SmartRecruiters, fifteen more applicant-tracking sites, Oracle's government cloud and
 *  Workable's job-search site read and filled, only their job pages on sites that also hold an employer's staff pages;
 *  Workday's, iCIMS's and Oracle's application forms filled by their own rules; the page's path told to TailorIT for
 *  the sign-in on ADP Workforce Now's and ClearCompany's job pages; a page that names no job taken as the job of the
 *  tab's page before it, kept per tab in session storage; a form filled beside an unticked checkbox CAPTCHA, every press
 *  waiting for the person); 8, v4 (the owner's request of 2026-11-07: every field it can answer filled without asking
 *  and the rest listed as left empty, the AI's best guess no longer marked, Sign up & Autofill using the saved job-site
 *  sign-in for one run, a run carrying on by itself once the person ticks a checkbox CAPTCHA, and no Dry run to choose);
 *  9, snapshot round 2 (2026-11-07 evening: the options of some sites' dropdown lists kept in this browser to choose at
 *  once next time; government service among the questions the AI may guess; the new sensitive answers, sexual
 *  orientation, citizenship, clearance, non-compete, government service, relatives and essential functions, named
 *  among those that never go to the AI); 10, v5 Phase 1 (2026-11-08, the owner's "Implement like jobright": the panel
 *  on the page itself, opening by itself and moving the page aside, its contents out of the site's scripts' reach though
 *  the site can tell it shows and hears what is typed into it, its closed notes kept, the toolbar icon opening it on any
 *  https page it may run on, the side panel a choice; every https and http page granted at install, Company career sites on unless turned off, never
 *  in a CAPTCHA vendor's frame; an unticked checkbox CAPTCHA holding no press, the site deciding, a site's request for
 *  the check waited out, a refused sign-in left typed for the person); 11, v5 Phase 2 (2026-11-08: a small script in
 *  the page's own context on Workday's, ClearCompany's, Oracle Recruiting Cloud's and SuccessFactors' candidate pages
 *  telling the extension only whether the site took the application, read on three of them from the request or its
 *  answer (on an employer's own domain once Oracle's application form shows there); a second one, once a fill starts,
 *  holding back the alerts the writes or an upload's wait bring and the confirms the run's own typing or choosing
 *  brings (never one asked during a wait), the person shown how many, and answering the site's own file picker with
 *  the chosen resume, only to that button's own file input or the picker its press opens; either visible to the site's
 *  scripts; rich-text boxes typed with the browser's own editing; Open Application; the AI's answers streamed back;
 *  the Phase 2 review reworded the dialogs and the picker, still 11, as it had reached no one); 12, v1.3 and v1.4
 *  (2026-11-09: once a site confirms an application the person submitted, its questions, and its answers unless "Keep
 *  my submitted answers in TailorIT" is off, sent to their TailorIT, the questions kept for everyone on it and the
 *  answers for them alone, never given to the AI; the auto-apply agent's submitted jobs too; the job's known questions
 *  and earlier answers asked for as a page loads and at a fill, the open questions named by their wording and a
 *  fingerprint of their options; a job TailorIT lacks added for everyone, on some sites with the posting's text; never a
 *  password, a human check, a hidden field or a file's content; the known open questions asked of the AI together at a
 *  fill's start; tailoring a resume and a cover letter on the person's click, on their templates; the previews in a
 *  full window of the extension's own, Edit in TailorIT); 13, v1.5 (2026-11-09: the resume and letter previews over
 *  the page the person is on, inside a frame of the extension's own that the page's scripts cannot read, from Chrome's
 *  side panel too, a full window when they choose Open In A New Tab or the page cannot show it; the extension's one page
 *  web pages could load, at an address that changes each browser session, showing no other page their files; Edit of an
 *  uploaded resume opening an editable copy TailorIT's AI makes from the file, asked first unless they chose "Don't show
 *  this again"; the answers TailorIT prepared for a job ahead of time with Prebuild, fetched with its questions, filling
 *  a question the profile and their earlier answer to that job leave open, before other jobs' answers and any AI, never
 *  a sensitive, consent or attention-check question or a file); 14, v1.5 part 2 (2026-11-10: Start in the panel's
 *  Queue tab opening the jobs queued in TailorIT one by one in new tabs of this browser, on the person's timer, no more
 *  unfinished queued tabs open at once than they allow; each filled by itself unless Autofill when a queued tab opens
 *  is Manually, and submitted only with Submit on Auto and the rules under Modes; the list read from TailorIT, which is
 *  told of each opening and how each went; a submitted job's tab closed a few seconds after the site confirms it unless
 *  its window shows it; Run auto-apply and the queue never at once); 15, jr6 (the owner's words of 2026-11-10: the
 *  job-site email and password set under Sign-up Information kept in this browser, the password encrypted and never
 *  sent to TailorIT, what the encryption does not keep it from; typed only into job sites' own sign-in and new-account
 *  forms, pressed only on Auto or with Sign Up & Autofill, on Manual typed for the person's press in a tab they see and
 *  never in the auto-apply window; Import from TailorIT; an email-first step's email typed in either Sign-in mode, on
 *  iCIMS with the phone and country code, its Next Auto's or Sign Up & Autofill's alone; ADP's and ClearCompany's path
 *  no longer sent; on a page with no form Autofill pressing the site's Apply and the steps on the way, consents among
 *  them, filling in the same tab and site, refusing a new tab, another site or a download; military training, a
 *  non-compete and relatives among the AI's guesses; its words refined before it reached anyone, by the jr6 integration
 *  fixes: the button named as it reads, a download Apply told there is no Apply to press); 16, jr7 (the owner's words
 *  of 2026-11-11 on auto-apply everywhere: UKG Ready, Paycom, JobDiva and Eightfold among the sites, their staff pages
 *  never; Run auto-apply taking only the sites whose application it walks to the end and whose confirmation it reads,
 *  the others Queue tab only; a site joining it only when none of its tested applications showed a human check or a
 *  code, the sites already in staying (Greenhouse's and iCIMS's emailed code or link); a tab with a code or a check
 *  after its Submit, or a step after it that is the person's (an assessment), left open and TailorIT told the job needs
 *  the person; Workday's jobs taken whatever the tenant asks, its sign-in or new account done with the job-site sign-in
 *  on Sign-in Auto, the job left to the person there on Manual; the Queue tab opening every site it fills, pressing a
 *  job page's Apply first and leaving Submit to the person where it cannot read the confirmation; a privacy notice
 *  before a resume upload agreed under Consent boxes; a Jibe job page's iCIMS address told to TailorIT; its words
 *  corrected before it reached anyone, by the jr7 review fixes, C-1 and A-6, and a typed national identity number named
 *  among what is never sent, A-7); 17, v3.0 X1-EXT (autofill API 9, TailorIT docs/design/part2/14-extension-reports.md
 *  §3.1 and owner question 26: a line after the second paragraph, ui/options/copy-api9.ts DISCLOSURE_PARAGRAPHS, outside
 *  copy.ts, which the content script reads: a closed job page the person opens, or an auto-apply job whose posting is
 *  gone, told to TailorIT with the job, its address and the sign seen, never the page's text, unless Report closed jobs
 *  to TailorIT automatically is off; Report as closed on the card; only pages open anyway, never a fetch, never a
 *  private window; who reported kept for TailorIT's admins; a job added from a board TailorIT does not list yet visible
 *  to the person alone until approved); 18, v3.9.1 (TailorIT's v391 AUTO, its SP PLAN X-i: the automatic job adds: a
 *  line after the reports', ui/options/copy-v391.ts, and paragraph 2's sentence on the address TailorIT keeps: unless
 *  Add new jobs I open to TailorIT automatically is off, every address a normal window's tab shows is checked in this
 *  browser, without keeping it, against TailorIT's posting patterns, and a match's address alone goes to TailorIT, once a
 *  day per posting, never from a private window; TailorIT reads the posting and adds it to the jobs it shares, not to
 *  the person's tracker, keeping no note of who opened it; a fingerprint of each posting sent kept for a day at most;
 *  the summary's line on what it tells TailorIT too); 19, v392 FIX-EXT2 (TailorIT's SP v392 FIXES DX2; the ext
 *  review's MEDIUM-1: one clause on the automatic adds' line, every word of 18 kept: on an employer's careers page
 *  that shows a Greenhouse or Ashby job board's posting, with Company career sites on, that posting's address on its
 *  board goes the same way as soon as the page shows it, never the careers page's; background/index.ts frame/hello's
 *  X-add sends nothing until 19 is acknowledged); 20, 2026-12-09 (the owner's D1 and D1b: "TailorIT's published notice
 *  says pay answers never go to the AI. It changes to say what is sent now": for a question about the pay the person
 *  expects, TailorIT's AI is given their target pay range from the profile (minimum, maximum, period, currency), their
 *  years of experience from the work history and their job level, the job's posted pay range and required years of
 *  experience where known, and whether "Keep within the job's posted salary range" is on; the extension then keeps the
 *  figure within the posted or the target range, and without the AI answers the profile's minimum the same way; the
 *  summary's AI line and a new summary line, the submitted answers' sentence and the AI paragraph's never-list say
 *  so); 21, 2026-12-16 (docs/SPEC-AMENDMENTS.md §63, the owner: "you should answer them without AI ... AI will be used
 *  for only matching"): the AI paragraph's sentence on what the AI answers mode All guesses names attention checks
 *  alone, and a new one says questions about work authorization, sponsorship, a visa, citizenship, a clearance,
 *  government service, military training, age, criminal history, a non-compete, relatives, a health care program
 *  exclusion or working for the company before are answered from the profile alone, or left for the person: less is
 *  sent, so no feature waits for it. Raise it whenever the disclosure's substance changes; copy.test.ts pins each
 *  version's words (DISCLOSURE_HASHES). Since 20 each feature waits for the version that first told it
 *  (DISCLOSURE_FEATURES), not for the newest. */
export const DISCLOSURE_VERSION = 21;
export const DisclosureRecordSchema = z.strictObject({ version: z.number().int().positive() });

/** 2026-12-09 (the owner's D1b: "DISCLOSURE_VERSION becomes 20, gated per feature: Submit and Sign-in holds keep
 *  needing only v19 (a notice change about pay must not switch Auto off); pay goes to the AI only once v20 is
 *  accepted"): the version of the notice each feature waits for. `base`, every feature the notice governed through 19
 *  (Submit and Sign-in acting as chosen, a saved password typed, recording Applied, the lookups as a page loads, the
 *  automatic adds, the closed-link reports, Run auto-apply and the Queue tab): 19. `payToAi`, a pay question's target
 *  range, experience and posted pay given to TailorIT's AI: 20. A browser shows the notice again with I understand
 *  whenever it acknowledged less than DISCLOSURE_VERSION, whatever waits for it. */
export const DISCLOSURE_FEATURES = { base: 19, payToAi: 20 } as const;
/** A feature the notice gates. */
export type DisclosureFeature = keyof typeof DISCLOSURE_FEATURES;

/** Whether the notice version a browser acknowledged (`acknowledged`; an install that kept none reads 1) covers
 *  `feature`. */
export function disclosureCovers(acknowledged: number, feature: DisclosureFeature): boolean {
  return acknowledged >= DISCLOSURE_FEATURES[feature];
}

/** storage.session `pairing`: the single-use state a pairing waits for, 32 random bytes in base64url. */
export const PAIRING_KEY = 'pairing';
/** The pending pairing's record. */
export const PairingRecordSchema = z.strictObject({
  state: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  expiresAt: z.number().int().nonnegative(),
});
/** A checked pairing record. */
export type PairingRecord = z.infer<typeof PairingRecordSchema>;

/** `${platform}:${hex16}`: the application's key, a hash of its canonical address (never the address itself). */
export const ApplicationKeySchema = z.string().regex(new RegExp(`^(?:${PLATFORMS.join('|')}):[a-f0-9]{16}$`));

/** storage.session `runs:<runId>`: a run's identity and the frame it belongs to, so a run survives the worker being
 *  stopped between messages. The run's lookup and profile stay in the worker's memory only. */
export const RUN_PREFIX = 'runs:';
/** A run's record. */
export const RunRecordSchema = z.strictObject({
  runId: z.string().regex(/^[A-Za-z0-9_-]{22}$/),
  tabId: z.number().int().nonnegative(),
  frameId: z.number().int().nonnegative(),
  documentId: z.string().max(100).nullable(),
  applicationKey: ApplicationKeySchema,
  dryRun: z.boolean(),
  /** What became of this run's one fetch of the sensitive part. */
  sensitive: z.enum(['untried', 'loaded', 'not-shared', 'unavailable']),
  startedAt: z.number().int().nonnegative(),
  /** Phase G: TailorIT's AI started writing this run's cover letter (a flag; the letter's id stays in memory). */
  letterWritten: z.literal(true).optional(),
  /** The audit of 2026-11-06 (M6): the job its lookup named and the resume it attaches, ids only (null: none), so a
   *  Submit after the worker was stopped still records them; absent until known, and gone with the token. */
  jobId: z.number().int().positive().nullable().optional(),
  resumeId: z.string().max(64).nullable().optional(),
});
/** A checked run record. */
export type RunRecord = z.infer<typeof RunRecordSchema>;

/** The audit of 2026-11-06 (M1, m9): storage.session `jobchoice:<tabId>`, what the person chose in the side panel for
 *  the tab's application, so a worker Chrome stopped while idle keeps it: the resume chosen with Change, "Apply
 *  without resume", the job chosen for "Autofill for another job" (TailorIT's id) and the tab's last search's job ids.
 *  Ids and keys only: an application's key (or, for an address no parser reads, its document's), a resume's id, job
 *  ids. Dropped with the tab and with the token. */
export const JOB_CHOICE_PREFIX = 'jobchoice:';
/** An application the choices are for: its key, or `doc:<tabId>:<frameId>:<documentId>` for an address no parser
 *  reads. */
const ChoiceAppSchema = z.union([ApplicationKeySchema, z.string().regex(/^doc:\d+:\d+:\S{0,100}$/)]);
/** A tab's choices. */
export const JobChoiceRecordSchema = z.strictObject({
  resume: z.strictObject({ app: ChoiceAppSchema.nullable(), id: z.string().min(1).max(64) }).optional(),
  without: ChoiceAppSchema.optional(),
  job: z.strictObject({ app: ChoiceAppSchema, jobId: z.number().int().positive() }).optional(),
  search: z.strictObject({ docKey: z.string().regex(/^\d+:\d+:\S{0,100}$/),
    ids: z.array(z.number().int().positive()).max(10) }).optional(),
});
/** A checked choices record. */
export type JobChoiceRecord = z.infer<typeof JobChoiceRecordSchema>;

/** storage.session `policy:<applicationKey>`: the policy pattern ids a posting page matched, and whether one was read
 *  and found clear. Ids only, never the posting's text. */
export const POLICY_PREFIX = 'policy:';
/** An application's policy record. */
export const PolicyRecordSchema = z.strictObject({
  hits: z.array(z.string().regex(/^[a-z0-9.-]{1,40}$/)).max(10),
  clear: z.boolean(),
});
/** A checked policy record. */
export type PolicyRecord = z.infer<typeof PolicyRecordSchema>;

/** storage.session `aitasks`: the AI tasks the worker submitted (Phase 4), by application and batch hash: ids and
 *  hashes only, never an item or an answer. A batch asked again after a worker restart or a reload is read by its id
 *  within TailorIT's hour (AUTOFILL_TASK_RETENTION_MS), and every runstate/put folds an application's entries into its
 *  RunState.aiTasks. At most MAX_AI_TASK_ENTRIES are kept, the oldest going first. */
export const AI_TASKS_KEY = 'aitasks';
/** The most entries the record holds: RunState.aiTasks' own cap (RUN_STATE_RECORD_CAPS.aiTasks). */
export const MAX_AI_TASK_ENTRIES = 720;
/** The record: one entry per application and batch. */
export const AiTaskRecordSchema = z.array(z.strictObject({
  applicationKey: ApplicationKeySchema,
  /** The batch's hash (ai-tasks.ts batchHash): `<kind>:<32 hex>`. */
  hash: z.string().regex(/^[a-z]+:[0-9a-f]{32}$/),
  taskId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/),
  /** When it was noted, by the worker's clock. */
  at: z.number().int().nonnegative(),
})).max(MAX_AI_TASK_ENTRIES);
/** A checked task record. */
export type AiTaskRecord = z.infer<typeof AiTaskRecordSchema>;
