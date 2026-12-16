/*
 * 2026-12-16 (the owner, with a screenshot of Regions' Workday sign-in at .../apply/applyManually and no job card:
 * "currently job summary is not appeared during the applying. when the page is moving during the applying(like
 * .../apply, .../login, ....), extension can recognize this, so job summary is not appeared. You should consider that
 * user can reload the page, so you should recognize the link, not progress"; then "You should check all supported ats
 * platform"): a tab's top frame with no form at an address its platform's parser reads as one application's own page,
 * which TailorIT reads (frames.ts applicationAddress), is the tab's card frame (FrameEntry.application, cardFrameOf),
 * and its page state says so (PageState.application): the side panel shows the job's card on a sign-in or account step
 * and every step between, read off the address alone, so a reload of the same address shows it again.
 * - STEPS: one or more application steps of every supported ATS whose application's address names its job (the
 *   addresses the owner's captures show, fixtures/<platform>/*.html, and each parser's documented shapes), each under
 *   the key of its posting where the posting has an address of its own, so the card carries over;
 * - NO_JOB: the pages of the apply flow whose address names no job (a platform's own sign-in host, Workday's bare
 *   /login and userHome, iCIMS's "Log back in", UKG Ready's session, Paycom's application route, Taleo's flow.jsf with
 *   no job=, SuccessFactors' /portalcareer): none, as before (a chain page among them shows its card once its form
 *   shows, through its chain).
 * Undo proofs: drop registerFrame's `application` and STEPS fails; drop cardFrameOf's last branch, or pageOfTab's
 * `application`, and the page-state case fails; drop the worker's `entry.application` in the hello's lookup and the
 * worker cases fail.
 */
import { describe, expect, it } from 'vitest';
import { applicationOf } from '../adapters';
import { parseAtsUrl } from '../contract/tailorit';
import type { StorageArea } from '../platform/types';
import { applicationAddress, cardFrameOf, pageOfTab, postingAddress, registerFrame, setWall } from './frames';
import { lookupAddressOf } from './job-cards';
import { contentSender, pageSender, sentToFrames, startTestWorker, tokenRecord, typeOfSent, type TestWorker,
} from './worker.testkit';

/** A storage area in memory, as storage.session keeps the registry. */
function memoryArea(): StorageArea {
  const data = new Map<string, unknown>();
  return {
    get: async (key) => data.get(key),
    getMany: async (prefix) => Object.fromEntries([...data].filter(([key]) => key.startsWith(prefix))),
    set: async (entries) => {
      for (const [key, value] of Object.entries(entries)) data.set(key, value);
    },
    remove: async (keys) => {
      for (const key of keys) data.delete(key);
    },
    restrictToTrustedContexts: async () => undefined,
  };
}

/** A frame's hello as the worker registers it (no form, the top frame unless said). */
const hello = (session: StorageArea, url: string, more: { frameId?: number; hasForm?: boolean; documentId?: string } = {}) =>
  registerFrame(session, { tabId: 7, frameId: more.frameId ?? 0, documentId: more.documentId ?? 'doc-1', url,
    isTop: (more.frameId ?? 0) === 0, hasForm: more.hasForm ?? false }, 0);

const keyOf = (url: string) => applicationOf(new URL(url))?.applicationKey;

const U1 = '1b2c3d4e-0000-4000-8000-000000000001';
const U2 = '2b2c3d4e-0000-4000-8000-000000000002';
/** The owner's screenshot: Regions' posting, and its application behind Workday's sign-in. */
const REGIONS = 'https://regions.wd5.myworkdayjobs.com/en-US/Regions_Careers/job/'
  + 'Hoover%2C-AL---Riverchase-Operations-Center-(Birmingham%2C-AL)/Cloud-DevSecOps-Engineer_R108197';
const REGIONS_APPLY = `${REGIONS}/apply/applyManually`;
/** jr7-workday2: Workday's sign-in with the application it returns to (its redirect), and that posting. */
const REPUBLIC = 'https://republic.wd5.myworkdayjobs.com/en-US/republic/job/Remote---USA/Supervisor-Digital-Solutions_R-188238';
const REPUBLIC_LOGIN = 'https://republic.wd5.myworkdayjobs.com/en-US/republic/login?redirect=%2Fen-US%2Frepublic%2Fjob%2F'
  + 'Remote---USA%2FSupervisor-Digital-Solutions_R-188238%2Fapply%2FautofillWithResume';
const SNAP = 'https://wd1.myworkdaysite.com/en-US/recruiting/snapchat/snap/job/Los-Angeles/Ad-Product-Quality-Analyst-I_R0047453-1';
const ICIMS = 'https://careers-acme.icims.com/jobs/17204/platform-engineer';
const ORACLE = 'https://eeho.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/job/12345';
const ULTIPRO = `https://recruiting.ultipro.com/ACM1000ACME/JobBoard/${U1}`;
const CSII = 'https://recruiting.ultipro.com/cam1010csii/JobBoard/54a25c3a-e399-42b0-a553-16ed056e0517';
const PAYCOR = 'clientId=8a7883c69d4ae9f9019d747e31cf11ee&id=8a7885aca18473fa01a1ad2e0f2f6720';
const ADP_GUEST = 'https://workforcenow.adp.com/mascsr/default/mdf/recruitment/recruitment.html?'
  + 'cid=267cfc8f-e6d3-499b-8a38-c6abe8ee3d82&jobId=590196&ccId=19000101_000001';
const JOBDIVA_KEY = 's0jdnwluj5kqka3jt5ueib7ip7gk7d067evx0nco7t5e36ok1b35n1z2d19qv8ob';

/** Each platform's application steps (module header), and the posting whose key each shares (null: none of its own). */
const STEPS: ReadonlyArray<readonly [platform: string, step: string, posting: string | null]> = [
  // Workday: the choice's three ways (the owner's case first), and its sign-in naming the application it returns to.
  ['workday', REGIONS_APPLY, REGIONS],
  ['workday', `${REGIONS}/apply/autofillWithResume`, REGIONS],
  ['workday', `${REGIONS}/apply/useMyLastApplication?source=LinkedIn`, REGIONS],
  ['workday', REPUBLIC_LOGIN, REPUBLIC],
  ['workday', 'https://wd1.myworkdaysite.com/en-US/recruiting/snapchat/snap/login?redirect=%2Fen-US%2Frecruiting%2F'
    + 'snapchat%2Fsnap%2Fjob%2FLos-Angeles%2FAd-Product-Quality-Analyst-I_R0047453-1%2Fapply%2FapplyManually', SNAP],
  // iCIMS: the email gate (in the wrapper and in its frame's address) and every step after it.
  ['icims', `${ICIMS}/login`, `${ICIMS}/job`],
  ['icims', `${ICIMS}/login?step=email`, `${ICIMS}/job`],
  ['icims', `${ICIMS}/candidate?from=login&eem=x&code=y`, `${ICIMS}/job`],
  ['icims', `${ICIMS}/questions?global=1`, `${ICIMS}/job`],
  ['icims', `${ICIMS}/eeo`, `${ICIMS}/job`],
  ['icims', `${ICIMS}/form?form=Self_ID&step=6`, `${ICIMS}/job`],
  ['icims', `${ICIMS}/assessment`, `${ICIMS}/job`],
  // Taleo: its apply address, and its account pages naming the job they return to.
  ['taleo', 'https://acme.taleo.net/careersection/2/jobapply.ftl?job=12345&lang=en',
    'https://acme.taleo.net/careersection/2/jobdetail.ftl?job=12345&lang=en'],
  ['taleo', 'https://hdr.taleo.net/careersection/iam/accessmanagement/login.jsf?lang=en&redirectionURI=https%3A%2F%2F'
    + 'hdr.taleo.net%2Fcareersection%2Fex%2Fjobapply.ftl%3Fjob%3D197675%26lang%3Den',
  'https://hdr.taleo.net/careersection/ex/jobdetail.ftl?job=197675&lang=en'],
  ['taleo', 'https://hdr.taleo.net/careersection/iam/accessmanagement/forgotPasswordAccessCode.jsf?redirectionURI='
    + 'https%3A%2F%2Fhdr.taleo.net%2Fcareersection%2Fex%2Fjobapply.ftl%3Fjob%3D197675%26lang%3Den',
  'https://hdr.taleo.net/careersection/ex/jobdetail.ftl?job=197675&lang=en'],
  // SuccessFactors (danfoss-sign-in, -create-account, -forgot-password): each names the requisition.
  ['successfactors', 'https://career2.successfactors.eu/career?career_company=danfossas&lang=en_GB&company=danfossas&site=&'
    + 'loginFlowRequired=true&career_job_req_id=48659&_s.crb=x',
  'https://career2.successfactors.eu/career?career_job_req_id=48659&career_ns=job_listing&company=danfossas'],
  ['successfactors', 'https://career2.successfactors.eu/career?company=danfossas&site=&lang=en_GB&login_ns=register&'
    + 'career_job_req_id=48659&_s.crb=x',
  'https://career2.successfactors.eu/career?career_job_req_id=48659&career_ns=job_listing&company=danfossas'],
  // Oracle: the email gate and the sections, from the posting and from its preview.
  ['oracle', `${ORACLE}/apply/email`, ORACLE],
  ['oracle', `${ORACLE}/apply/section/1`, ORACLE],
  ['oracle', 'https://eeho.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/jobs/preview/12345/apply/email',
    ORACLE],
  // UltiPro: the application, and its account step naming it (ultipro-2, register.html).
  ['ultipro', `${ULTIPRO}/OpportunityApply?opportunityId=${U2}`, `${ULTIPRO}/OpportunityDetail?opportunityId=${U2}`],
  ['ultipro', 'https://recruiting.ultipro.com/CAM1010CSII/AuthCode/Register?state=returnUrl%3D%2Fcam1010csii%2FJobBoard'
    + '%2F54a25c3a-e399-42b0-a553-16ed056e0517%2FOpportunityApply%3FopportunityId%3D772ddf9d-79f1-4752-bf3b-688ded6980c7'
    + '%7Cta%3DCAM1010CSII', `${CSII}/OpportunityDetail?opportunityId=772ddf9d-79f1-4752-bf3b-688ded6980c7`],
  ['lever', `https://jobs.lever.co/acme/${U1}/apply`, `https://jobs.lever.co/acme/${U1}`],
  ['ashby', `https://jobs.ashbyhq.com/acme/${U1}/application`, `https://jobs.ashbyhq.com/acme/${U1}`],
  ['greenhouse', 'https://job-boards.greenhouse.io/acme/jobs/4000000001', null],
  ['greenhouse', 'https://job-boards.greenhouse.io/embed/job_app?for=acme&token=4000000001', null],
  ['workable', 'https://apply.workable.com/raydar/j/2F8F576E57/apply/', 'https://apply.workable.com/raydar/j/2F8F576E57/'],
  ['smartrecruiters', `https://jobs.smartrecruiters.com/oneclick-ui/company/Acme/publication/${U1}?dcr_ci=Acme`, null],
  ['jobvite', 'https://jobs.jobvite.com/acme/job/oABC123/apply', 'https://jobs.jobvite.com/acme/job/oABC123'],
  ['rippling', 'https://ats.rippling.com/qu-careers/jobs/73bf0c96-e3e8-42ca-820c-01f2360ed78d/apply?step=application',
    'https://ats.rippling.com/qu-careers/jobs/73bf0c96-e3e8-42ca-820c-01f2360ed78d'],
  ['dayforce', 'https://jobs.dayforcehcm.com/en-US/acme/CANDIDATEPORTAL/jobs/12345/apply/manualApplication'
    + '?applicationSource=Manual', null],
  ['paylocity', 'https://recruiting.paylocity.com/Recruiting/Jobs/Apply/12345',
    'https://recruiting.paylocity.com/Recruiting/Jobs/Details/12345'],
  ['paycor', `https://recruitingbypaycor.com/career/SubmitResume.action?${PAYCOR}&specialization=`,
    `https://recruitingbypaycor.com/career/JobIntroduction.action?${PAYCOR}`],
  ['paycor', `https://recruitingbypaycor.com/career/SubmitQuestionnaire.action?${PAYCOR}`,
    `https://recruitingbypaycor.com/career/JobIntroduction.action?${PAYCOR}`],
  ['pinpoint', 'https://acme-robotics.pinpointhq.com/postings/0b9a5f7e-1c2d-4e3f-8a9b-0c1d2e3f4a5b/applications/new', null],
  ['breezy', 'https://acme.breezy.hr/p/abc123def456-software-engineer/apply',
    'https://acme.breezy.hr/p/abc123def456-software-engineer'],
  ['careerplug', 'https://acme.careerplug.com/jobs/1234567/apps/new', null],
  ['jazzhr', 'https://acme.applytojob.com/apply/bopFMbElHx/Software-Engineer', null],
  ['bamboohr', 'https://acme.bamboohr.com/careers/123', null],
  ['hibob', 'https://mplc.careers.hibob.com/jobs/fb07659b-6853-478f-bc06-ecff991a09c5/apply',
    'https://mplc.careers.hibob.com/jobs/fb07659b-6853-478f-bc06-ecff991a09c5'],
  ['clearcompany', 'https://vafb.clearcompany.com/careers/jobs/9485c936-3d5f-0a3b-27a4-708fe87203d8/apply',
    'https://vafb.clearcompany.com/careers/jobs/9485c936-3d5f-0a3b-27a4-708fe87203d8'],
  ['dice', `https://www.dice.com/job-applications/${U1}/wizard`, null],
  // ADP: the guest page and every step behind its emailed code, one application.
  ['adp', ADP_GUEST, null],
  ['adp', 'https://workforcenow.adp.com/mascsr/applicant/mdf/recruitment/postLogin.html?cid=267cfc8f-e6d3-499b-8a38-'
    + 'c6abe8ee3d82&jobId=590196&ccId=19000101_000001&jobId=590196&requisitionId=92073&lang=en_US&params=jobId&OTP_login=true',
  ADP_GUEST],
  ['jobdiva', `https://www2.jobdiva.com/portal/?a=${JOBDIVA_KEY}#/jobs/29605593`, null],
  ['eightfold', 'https://acme.eightfold.ai/careers/apply?pid=1099552857643&domain=acme.com',
    'https://acme.eightfold.ai/careers?pid=1099552857643&domain=acme.com'],
];

/** Pages of the apply flow whose address names no job (module header). */
const NO_JOB: readonly string[] = [
  'https://unitytech.wd1.myworkdayjobs.com/en-US/Unity/login',
  'https://aristocrat.wd3.myworkdayjobs.com/aristocratexternalcareerssite/login/ok',
  'https://unitytech.wd1.myworkdayjobs.com/en-US/Unity/userHome',
  'https://wd1.myworkdaysite.com/en-US/recruiting/snapchat/snap/login?redirect=%2Fen-US%2Frecruiting%2Fsnapchat%2Fsnap',
  `${ICIMS}/login?loginOnly=1&redirect=job`,
  'https://login.icims.com/u/login/identifier?state=x',
  'https://eeho.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/my-profile/sign-in',
  'https://signin-us.ultipro.com/u/login?state=x',
  'https://recruiting.ultipro.com/cam1010csii/AuthCode/Register?code=x',
  'https://dfid.dayforcehcm.com/globalidentity/account/login',
  'https://acme.taleo.net/careersection/2/flow.jsf?lang=en',
  'https://hdr.taleo.net/careersection/iam/accessmanagement/login.jsf?lang=en',
  'https://career8.successfactors.com/portalcareer?_s.crb=x',
  'https://secure7.saashr.com/ta/1234567.careers?rnd=ABC&Ext=careers&sft=XYZ&ActiveSessionId=3#applicant/profile',
  'https://www.paycomonline.net/v4/ats/web.php/portal/FEDCBA9876543210FEDCBA9876543210/applications#/applications/98765',
  `https://www1.jobdiva.com/portal/?a=${JOBDIVA_KEY}#/login`,
  'https://twilio.eightfold.ai/careers/login?domain=twilio.com',
  'https://jobs.workable.com/login',
  // A company's own page is never one: a posting it names is postingAddress's.
  'https://example.com/careers/engineer/apply',
];

describe("an application's own page with no form shows its job's card, read off its address (2026-12-16)", () => {
  it('flags one or more application steps of every supported ATS whose application names its job, under its key', async () => {
    const platforms = new Set<string>();
    for (const [platform, step, posting] of STEPS) {
      expect(applicationOf(new URL(step))?.platform, step).toBe(platform);
      expect(applicationAddress(step), step).toBe(true);
      expect(postingAddress(step), step).toBe(false);
      const entry = await hello(memoryArea(), step);
      expect([entry.application, entry.posting], step).toEqual([true, undefined]);
      // TailorIT reads the address the card is looked up by: the page's own, or its application's.
      expect(parseAtsUrl(lookupAddressOf(step)), step).not.toBeNull();
      if (posting !== null) expect(entry.applicationKey, step).toBe(keyOf(posting));
      platforms.add(platform);
    }
    // Every ATS of the extension whose application's address names its job: each one checked.
    expect([...platforms].sort()).toEqual(['adp', 'ashby', 'bamboohr', 'breezy', 'careerplug', 'clearcompany', 'dayforce',
      'dice', 'eightfold', 'greenhouse', 'hibob', 'icims', 'jazzhr', 'jobdiva', 'jobvite', 'lever', 'oracle', 'paycor',
      'paylocity', 'pinpoint', 'rippling', 'smartrecruiters', 'successfactors', 'taleo', 'ultipro', 'workable', 'workday']);
  });

  it('flags none where the address names no job, nor a form frame, a subframe or a posting', async () => {
    for (const address of NO_JOB) {
      expect(applicationAddress(address), address).toBe(false);
      const entry = await hello(memoryArea(), address);
      expect([entry.application, entry.posting], address).toEqual([undefined, undefined]);
    }
    // The application's own form frame is the card frame as a form (formFrameOf); a subframe is never one.
    expect((await hello(memoryArea(), REGIONS_APPLY, { hasForm: true })).application).toBeUndefined();
    expect((await hello(memoryArea(), REGIONS_APPLY, { frameId: 2 })).application).toBeUndefined();
    // A posting stays a posting (its strip says Autofill presses its Apply first).
    const posting = await hello(memoryArea(), REGIONS);
    expect([posting.application, posting.posting]).toEqual([undefined, true]);
    // Workday's choice step (.../apply, its "Start Your Application" open) is the posting's page, whose card showed
    // before (v3 Phase 3b); the sign-in step after it is the application's.
    const choice = await hello(memoryArea(), `${REGIONS}/apply`);
    expect([choice.application, choice.posting]).toEqual([undefined, true]);
    expect(choice.applicationKey).toBe(keyOf(REGIONS_APPLY));
  });

  it('makes it the card frame and says so in the page state, for a reload of the same address too', async () => {
    const session = memoryArea();
    await hello(session, REGIONS_APPLY);
    const first = await pageOfTab(session, 7);
    expect(first).toMatchObject({ support: 'no-form', platform: 'workday', application: true });
    expect(first).not.toHaveProperty('posting');
    expect(first.formKey).not.toBeNull();
    // The sign-in Workday draws there: the wall is said beside the card (Sign Up & Autofill).
    await setWall(session, 7, 0, 'doc-1', { wall: 'sign-in', choice: false });
    expect(await pageOfTab(session, 7)).toMatchObject({ application: true, wall: 'sign-in' });
    // A reload: a new document at the same address, read the same (the link, not the steps before it).
    await hello(session, REGIONS_APPLY, { documentId: 'doc-2' });
    const reloaded = await pageOfTab(session, 7);
    expect(reloaded).toMatchObject({ support: 'no-form', application: true });
    expect(reloaded.formKey).not.toBe(first.formKey);
    const { framesOfTab } = await import('./frames');
    expect(cardFrameOf(await framesOfTab(session, 7))).toMatchObject({ frameId: 0, documentId: 'doc-2', application: true });
    // Its form drawn: the form frame, a form's page state.
    await hello(session, REGIONS_APPLY, { documentId: 'doc-2', hasForm: true });
    expect(await pageOfTab(session, 7)).toMatchObject({ support: 'form' });
  });

  it("keeps ADP's job details, which say they offer the site's own Apply, a posting's page state", async () => {
    const session = memoryArea();
    await hello(session, ADP_GUEST);
    expect(await pageOfTab(session, 7)).toMatchObject({ application: true });
    await setWall(session, 7, 0, 'doc-1', { wall: null, choice: false, entry: true });
    const page = await pageOfTab(session, 7);
    expect(page).toMatchObject({ support: 'no-form', posting: true, entry: true });
    expect(page).not.toHaveProperty('application');
  });
});

describe('the worker shows the card of an application step as it loads (2026-12-16)', () => {
  const LOOKUP = 'POST /api/autofill/lookup';
  const lookupBodies = (worker: TestWorker) => worker.tailorit.requests
    .filter((request) => `${request.method} ${request.path}` === LOOKUP)
    .map((request) => JSON.parse(request.body ?? '{}') as Record<string, unknown>);
  const page = (worker: TestWorker, message: Record<string, unknown>) => worker.deliver({ v: 1, ...message }, pageSender());

  /** The frame's relay of job/refresh, as job-relay.ts answers it: job/lookup from the frame `at` names, then {}. */
  function relaying(worker: TestWorker, at: () => ReturnType<typeof contentSender>): void {
    worker.fakes.frameAnswers = async (sent) => {
      const message = sent.message as { type?: string };
      if (message.type === 'frame/ping') return { ok: true, data: { pong: true } };
      if (message.type !== 'job/refresh') return { ok: true, data: {} };
      return (await worker.deliver({ v: 1, type: 'job/lookup' }, at())) as { ok: boolean };
    };
  }
  const helloOf = (worker: TestWorker, sender: ReturnType<typeof contentSender>, extra: Record<string, unknown> = {}) =>
    worker.deliver({ v: 1, type: 'frame/hello', isTop: sender.frameId === 0, hasForm: false, ...extra }, sender);

  it("the owner's case: Workday's sign-in at .../apply/applyManually shows Regions' card, and again after a reload",
    async () => {
      const worker = await startTestWorker({ token: tokenRecord(), lookupOnLoad: true });
      let sender = contentSender({ url: REGIONS_APPLY, tab: { id: 7, url: REGIONS_APPLY } });
      relaying(worker, () => sender);
      await helloOf(worker, sender);
      await expect.poll(() => worker.tailorit.count(LOOKUP)).toBe(1);
      // TailorIT is asked with the posting's own address, as on the posting's page.
      expect(lookupBodies(worker)).toEqual([{ url: parseAtsUrl(REGIONS)!.canonical[0], includePostingText: false }]);
      const state = await page(worker, { type: 'panel/reports', tabId: 7 }) as { data: { page: Record<string, unknown> } };
      expect(state.data.page).toMatchObject({ support: 'no-form', platform: 'workday', application: true });
      expect(state.data.page).not.toHaveProperty('posting');
      expect(await page(worker, { type: 'panel/job', tabId: 7 })).toMatchObject({ ok: true, data: { tabId: 7,
        card: { state: 'answered' } } });
      expect(worker.tailorit.count(LOOKUP)).toBe(1);
      // A reload: a new document at the same address, its card read again.
      sender = contentSender({ url: REGIONS_APPLY, tab: { id: 7, url: REGIONS_APPLY }, documentId: 'doc-2' });
      await helloOf(worker, sender);
      await expect.poll(() => worker.tailorit.count(LOOKUP)).toBe(2);
      expect(await page(worker, { type: 'panel/job', tabId: 7 })).toMatchObject({ ok: true, data: { tabId: 7,
        card: { state: 'answered' } } });
    });

  it("Workday's sign-in naming its application (?redirect=) is looked up by that application's address", async () => {
    const worker = await startTestWorker({ token: tokenRecord(), lookupOnLoad: true });
    const sender = contentSender({ url: REPUBLIC_LOGIN, tab: { id: 7, url: REPUBLIC_LOGIN } });
    relaying(worker, () => sender);
    await helloOf(worker, sender);
    await expect.poll(() => worker.tailorit.count(LOOKUP)).toBe(1);
    // The application its redirect names, by TailorIT's canonical address (the location written x): the posting's own
    // job for TailorIT, which matches a job by its platform, board and id (lookup.ts).
    const named = parseAtsUrl(lookupAddressOf(REPUBLIC_LOGIN))!;
    const { kind, board, externalId } = parseAtsUrl(REPUBLIC)!;
    expect(named).toMatchObject({ kind, board, externalId: 'R-188238' });
    expect(externalId).toBe('R-188238');
    expect(lookupBodies(worker)).toEqual([{ url: named.canonical[0], includePostingText: false }]);
    expect(await page(worker, { type: 'panel/job', tabId: 7 })).toMatchObject({ ok: true, data: {
      card: { state: 'answered' } } });
  });

  it('a move in the same document to an address that names no job leaves no card; one back to the application has it',
    async () => {
      const worker = await startTestWorker({ token: tokenRecord(), lookupOnLoad: true });
      let sender = contentSender({ url: REGIONS_APPLY, tab: { id: 7, url: REGIONS_APPLY } });
      relaying(worker, () => sender);
      await helloOf(worker, sender);
      await expect.poll(() => worker.tailorit.count(LOOKUP)).toBe(1);
      // Workday's bare sign-in (its email check), drawn by the same document: no job in the link, no card.
      const LOGIN = 'https://regions.wd5.myworkdayjobs.com/en-US/Regions_Careers/login';
      sender = contentSender({ url: LOGIN, tab: { id: 7, url: LOGIN } });
      await helloOf(worker, sender, { nav: 1 });
      const state = await page(worker, { type: 'panel/reports', tabId: 7 }) as { data: { page: Record<string, unknown> } };
      expect(state.data.page).not.toHaveProperty('application');
      expect(await page(worker, { type: 'panel/job', tabId: 7 })).toMatchObject({ ok: true, data: { card: null } });
      // Back at the application: its card, the same application's, kept for the document.
      sender = contentSender({ url: REGIONS_APPLY, tab: { id: 7, url: REGIONS_APPLY } });
      await helloOf(worker, sender, { nav: 2 });
      expect(await page(worker, { type: 'panel/job', tabId: 7 })).toMatchObject({ ok: true, data: {
        card: { state: 'answered' } } });
    });

  it("lets the last application's choices go at another application's sign-in step, as at its form (the review, M2)",
    async () => {
      const worker = await startTestWorker({ token: tokenRecord() });
      let sender = contentSender();
      relaying(worker, () => sender);
      await helloOf(worker, sender, { hasForm: true });
      expect(await page(worker, { type: 'panel/withoutResume', tabId: 7, without: true })).toEqual({ ok: true, data: {} });
      expect(await page(worker, { type: 'panel/job', tabId: 7 })).toMatchObject({ ok: true, data: {
        card: { state: 'answered', withoutResume: true } } });
      // Another application's sign-in step, with no form: its card, and the last one's "Apply without resume" gone.
      sender = contentSender({ url: REGIONS_APPLY, tab: { id: 7, url: REGIONS_APPLY }, documentId: 'doc-sign-in' });
      await helloOf(worker, sender);
      const there = await page(worker, { type: 'panel/job', tabId: 7 }) as { data: { card: Record<string, unknown> } };
      expect(there.data.card).toMatchObject({ state: 'answered' });
      expect(there.data.card).not.toHaveProperty('withoutResume');
      // Back at the first application's form: chosen for an application the tab left, it holds no more.
      sender = contentSender({ documentId: 'doc-again' });
      await helloOf(worker, sender, { hasForm: true });
      const back = await page(worker, { type: 'panel/job', tabId: 7 }) as { data: { card: Record<string, unknown> } };
      expect(back.data.card).toMatchObject({ state: 'answered' });
      expect(back.data.card).not.toHaveProperty('withoutResume');
    });

  it("asks nothing for an address that names no job (iCIMS's Log back in), nor for a subframe at an application's",
    async () => {
      const worker = await startTestWorker({ token: tokenRecord(), lookupOnLoad: true });
      const senders = [contentSender({ url: `${ICIMS}/login?loginOnly=1&redirect=job` }),
        contentSender({ tab: { id: 8 }, frameId: 2, documentId: 'doc-sub', url: REGIONS_APPLY })];
      worker.fakes.frameAnswers = async (sent) => {
        const message = sent.message as { type?: string };
        if (message.type === 'frame/ping') return { ok: true, data: { pong: true } };
        if (message.type !== 'job/refresh') return { ok: true, data: {} };
        return (await worker.deliver({ v: 1, type: 'job/lookup' }, senders.find((s) => s.tab!.id === sent.tabId)!)) as
          { ok: boolean };
      };
      for (const sender of senders) await helloOf(worker, sender);
      await Promise.resolve();
      expect(worker.tailorit.count(LOOKUP)).toBe(0);
      expect(sentToFrames(worker).filter((sent) => typeOfSent(sent) === 'job/refresh')).toEqual([]);
    });
});
