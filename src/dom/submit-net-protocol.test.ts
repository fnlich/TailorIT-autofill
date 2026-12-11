/*
 * v5 p2-detect: the network signs' protocol (dom/submit-net-protocol.ts), shared by the page-world submit watcher and the
 * isolated world: which request is which platform's sign (its method and address alone, on the page's own origin),
 * which answer makes it one, and the event's detail, read strictly.
 */
import { describe, expect, it } from 'vitest';
import {
  bodyJson, encodeNetSign, isNetPlatform, NET_BODY_MAX, NET_DETAIL_MAX, NET_SEQUENCES, NET_SIGNS, netRequestOf,
  netSignOf, oracleActionOf, oraclePostingOf, parseNetSign, readsAnswerBody, readsRequestBody, successFactorsApplied,
  successFactorsApplyOf, successFactorsJobOf,
  // 2026-12-10 (the audit's S2-02 (a))
  BRASSRING_BODY_MAX, BRASSRING_WATCH_MATCHES, brassringJobOf, brassringReceived, brassringSubmitOf, brassringWatchAt,
  isNetWatched, requestFactOf,
  // 2026-12-10 (the audit's review, C-8)
  BRASSRING_REQUEST_MAX, signFollows,
} from './submit-net-protocol';

const WORKDAY_PAGE = 'https://acme.wd5.myworkdayjobs.com/en-US/External/job/Remote/Engineer_JR-1/apply/applyManually';
const FINALIZE = '/wday/cxs/acme/jobapplication/JA-0000001_abc/finalize';
const CC_PAGE = 'https://vafb.clearcompany.com/careers/jobs/9485c936-3d5f-0a3b-27a4-708fe87203d8/apply';
const FORM = '11111111-2222-3333-4444-555555555555';
const JOB = '9485c936-3d5f-0a3b-27a4-708fe87203d8';
const CANDIDATE = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
const RESPONSES = `/api/v1/careers/apply/form/${FORM}/${JOB}/responses/${CANDIDATE}`;
const COMPLETED = `/api/v1/careers/apply/form/${FORM}/message/completedMessage/en-US`;
const ORACLE_PAGE = 'https://elhr.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1001/job/12946/apply/section/1';
const APPLICATIONS = '/hcmRestApi/resources/11.13.18.05/recruitingCEJobApplications';

describe('the network signs (v5 p2-detect)', () => {
  it("reads Workday's finalize, POST on the page's own origin, with no query or the agency one, and nothing else", () => {
    expect(netRequestOf('workday', WORKDAY_PAGE, 'POST', FINALIZE)).toBe('workday-finalize');
    expect(netRequestOf('workday', WORKDAY_PAGE, 'post', `https://acme.wd5.myworkdayjobs.com${FINALIZE}`))
      .toBe('workday-finalize');
    expect(netRequestOf('workday', WORKDAY_PAGE, 'POST', `${FINALIZE}?type=completeAgencySubmission`))
      .toBe('workday-finalize');
    for (const [method, address] of [['GET', FINALIZE], ['PUT', FINALIZE], ['POST', `${FINALIZE}?type=draft`],
      ['POST', `${FINALIZE}?x=1`], ['POST', `${FINALIZE}?type=completeAgencySubmission&type=completeAgencySubmission`],
      ['POST', `${FINALIZE}#top`], ['POST', `https://evil.example${FINALIZE}`],
      ['POST', `https://other.wd5.myworkdayjobs.com${FINALIZE}`], ['POST', `http://acme.wd5.myworkdayjobs.com${FINALIZE}`],
      ['POST', `https://user:pw@acme.wd5.myworkdayjobs.com${FINALIZE}`],
      ['POST', '/wday/cxs/acme/jobapplication/JA-1/finalize/x'], ['POST', '/wday/cxs/acme/jobapplication/JA-1'],
      ['POST', '/wday/cxs/acme/External/jobs'], ['POST', '/wday/cxs/a b/jobapplication/JA-1/finalize'],
      ['POST', 'not a url with spaces://'], ['POST', RESPONSES]] as const) {
      expect(netRequestOf('workday', WORKDAY_PAGE, method, address), `${method} ${address}`).toBeNull();
    }
    expect(netRequestOf('workday', 'not an address', 'POST', FINALIZE)).toBeNull();
  });

  it("reads ClearCompany's last answers and its completed message, each in its own shape, and nothing else", () => {
    expect(netRequestOf('clearcompany', CC_PAGE, 'POST', `${RESPONSES}?isInternalEdit=false&advanceToEnd=false`))
      .toBe('clearcompany-responses');
    expect(netRequestOf('clearcompany', CC_PAGE, 'POST', `${RESPONSES}?advanceToEnd=false&isInternalEdit=false&pageNumber=3`))
      .toBe('clearcompany-responses');
    expect(netRequestOf('clearcompany', CC_PAGE, 'GET', COMPLETED)).toBe('clearcompany-completed');
    expect(netRequestOf('clearcompany', CC_PAGE, 'GET', `${COMPLETED}?reqId=${JOB}&candidateId=${CANDIDATE}&_=1730000000000`))
      .toBe('clearcompany-completed');
    expect(netRequestOf('clearcompany', CC_PAGE, 'GET', `/api/v1/careers/apply/form/${FORM}/message/completedMessage/fr`))
      .toBe('clearcompany-completed');
    for (const [method, address] of [['POST', RESPONSES], ['POST', `${RESPONSES}?isInternalEdit=true&advanceToEnd=false`],
      ['POST', `${RESPONSES}?isInternalEdit=false&advanceToEnd=true`],
      ['POST', `${RESPONSES}?isInternalEdit=false&advanceToEnd=false&pageNumber=x`],
      ['POST', `${RESPONSES}?isInternalEdit=false&advanceToEnd=false&other=1`],
      ['GET', `${RESPONSES}?isInternalEdit=false&advanceToEnd=false`], ['POST', COMPLETED],
      ['GET', `${COMPLETED}?_=abc`], ['GET', `${COMPLETED}?reqId=1&reqId=2`], ['GET', `${COMPLETED}?other=1`],
      ['GET', `/api/v1/careers/apply/form/${FORM}/message/startMessage/en-US`],
      ['GET', `/api/v1/careers/apply/form/not-a-uuid/message/completedMessage/en-US`],
      ['GET', `https://atlas-tech.clearcompany.com${COMPLETED}`], ['POST', FINALIZE]] as const) {
      expect(netRequestOf('clearcompany', CC_PAGE, method, address), `${method} ${address}`).toBeNull();
    }
  });

  it("makes ClearCompany's sign of an answer of 200 alone, never a redirected one, its body unread", () => {
    for (const request of ['clearcompany-responses', 'clearcompany-completed'] as const) {
      expect(readsAnswerBody(request)).toBe(false);
      expect(readsRequestBody(request)).toBe(false);
      expect(netSignOf(request, { status: 200, redirected: false })).toBe(request);
      for (const [status, redirected] of [[200, true], [201, false], [204, false], [302, false], [400, false], [500, false],
        [0, false]] as const) {
        expect(netSignOf(request, { status, redirected }), `${status} ${redirected}`).toBeNull();
      }
    }
  });

  it("makes Workday's sign of an answer of 200 naming the application and holding no error (Jobright's reading)", () => {
    expect(readsAnswerBody('workday-finalize')).toBe(true);
    expect(readsRequestBody('workday-finalize')).toBe(false);
    expect(netSignOf('workday-finalize', { status: 200, redirected: false, answer: '{"id":"JA-1","name":"A Person"}' }))
      .toBe('workday-finalize');
    expect(netSignOf('workday-finalize', { status: 200, redirected: false, answer: { id: 'JA-1' } })).toBe('workday-finalize');
    for (const [status, redirected, answer] of [[200, false, '{}'], [200, false, '{"id":" "}'], [200, false, '{"id":7}'],
      [200, false, '{"id":"JA-1","errors":[]}'], [200, false, '{"id":"JA-1","error":null}'], [200, false, undefined],
      [200, false, 'not json'], [200, false, '["JA-1"]'], [201, false, '{"id":"JA-1"}'], [200, true, '{"id":"JA-1"}'],
      [400, false, '{"id":"JA-1"}']] as const) {
      expect(netSignOf('workday-finalize', { status, redirected, answer }), `${status} ${String(answer)}`).toBeNull();
    }
  });

  it("reads Oracle's action from its request's body, for the page's posting alone, and its answers' flags", () => {
    expect(oraclePostingOf(ORACLE_PAGE)).toBe('12946');
    expect(oraclePostingOf('https://acme.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX/jobs/preview/77/apply'))
      .toBe('77');
    expect(oraclePostingOf('https://acme.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX/my-profile')).toBeNull();
    expect(netRequestOf('oracle', ORACLE_PAGE, 'POST', APPLICATIONS)).toBe('oracle-application');
    expect(netRequestOf('oracle', ORACLE_PAGE, 'POST', '/hcmRestApi/resources/latest/recruitingCEJobApplications/'))
      .toBe('oracle-application');
    for (const [method, address] of [['GET', APPLICATIONS], ['POST', `${APPLICATIONS}?onlyData=true`],
      ['POST', '/hcmRestApi/resources/latest/recruitingCEJobApplicationDrafts'],
      ['POST', `https://other.fa.us2.oraclecloud.com${APPLICATIONS}`]] as const) {
      expect(netRequestOf('oracle', ORACLE_PAGE, method, address), `${method} ${address}`).toBeNull();
    }
    expect(readsRequestBody('oracle-application')).toBe(true);
    expect(readsAnswerBody('oracle-application')).toBe(true);
    expect(oracleActionOf(ORACLE_PAGE, '{"action":"CREATE","requisitionNumber":"12946","candidateNumber":300100}'))
      .toBe('CREATE');
    expect(oracleActionOf(ORACLE_PAGE, '{"Action":"CONFIRM","RequisitionNumber":12946,"CandidateNumber":"300100"}'))
      .toBe('CONFIRM');
    for (const body of ['{"action":"UPDATE","requisitionNumber":12946,"candidateNumber":1}',
      '{"action":"CREATE","requisitionNumber":12947,"candidateNumber":1}', '{"action":"CREATE","requisitionNumber":12946}',
      '{"action":"CREATE","requisitionNumber":12946,"candidateNumber":-1}', 'action=CREATE', undefined, 12946,
      `{"action":"CREATE","requisitionNumber":12946,"candidateNumber":1,"x":"${'a'.repeat(NET_BODY_MAX)}"}`]) {
      expect(oracleActionOf(ORACLE_PAGE, body), String(body).slice(0, 60)).toBeNull();
    }
    expect(oracleActionOf('https://acme.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX/my-profile',
      '{"action":"CREATE","requisitionNumber":12946,"candidateNumber":1}')).toBeNull();
    const answered = (status: number, action: 'CREATE' | 'CONFIRM' | null, answer: string) =>
      netSignOf('oracle-application', { status, redirected: false, action, answer, pageHref: ORACLE_PAGE });
    expect(answered(201, 'CREATE', '{"submissionId":98765,"email":"a@example.com"}')).toBe('oracle-created');
    expect(answered(200, 'CREATE', '{"SubmissionId":"S-1"}')).toBe('oracle-created');
    expect(answered(200, 'CONFIRM', '{"confirmedFlag":true,"activeFlag":true,"requisitionNumber":12946}'))
      .toBe('oracle-confirmed');
    for (const [status, action, answer] of [[201, 'CREATE', '{}'], [201, 'CREATE', '{"submissionId":0}'],
      [400, 'CREATE', '{"submissionId":1}'], [201, null, '{"submissionId":1}'],
      [200, 'CONFIRM', '{"confirmedFlag":true,"activeFlag":false,"requisitionNumber":12946}'],
      [200, 'CONFIRM', '{"confirmedFlag":"true","activeFlag":true,"requisitionNumber":12946}'],
      [200, 'CONFIRM', '{"confirmedFlag":true,"activeFlag":true,"requisitionNumber":1}'],
      [200, 'CREATE', '{"confirmedFlag":true,"activeFlag":true,"requisitionNumber":12946}']] as const) {
      expect(answered(status, action, answer), `${status} ${action} ${answer}`).toBeNull();
    }
  });

  it("reads SuccessFactors' new application of the page's posting, and its callback's result, yes or no", () => {
    expect(successFactorsJobOf('https://career2.successfactors.eu/career?company=x&career_job_req_id=48659')).toBe('48659');
    expect(successFactorsJobOf('https://career2.successfactors.eu/career?company=x&jobReqId=48659')).toBe('48659');
    expect(successFactorsJobOf('https://career2.successfactors.eu/portalcareer?_s.crb=x')).toBeNull();
    expect(successFactorsJobOf('https://career2.successfactors.eu/career?career_job_req_id=0x1')).toBeNull();
    expect(successFactorsApplyOf('48659', { jobReqId: '48659', appId: -1, viewApplicationMode: false })).toBe(true);
    expect(successFactorsApplyOf('48659', { jobReqId: 48659, appId: '-1', viewApplicationMode: false })).toBe(true);
    for (const request of [{ jobReqId: '1', appId: -1, viewApplicationMode: false },
      { jobReqId: '48659', appId: 3, viewApplicationMode: false }, { jobReqId: '48659', appId: -1, viewApplicationMode: true },
      { jobReqId: '48659', appId: -1 }, null, 'x']) {
      expect(successFactorsApplyOf('48659', request), JSON.stringify(request)).toBe(false);
    }
    expect(successFactorsApplyOf(null, { jobReqId: '48659', appId: -1, viewApplicationMode: false })).toBe(false);
    expect(successFactorsApplied({ success: true, jobApplicationActionResponse: {} })).toBe(true);
    for (const result of [{ success: true }, { success: 'true', jobApplicationActionResponse: {} },
      { success: true, jobApplicationActionResponse: null }, { success: true, jobApplicationActionResponse: [] }, null,
      { success: false, jobApplicationActionResponse: {} }]) {
      expect(successFactorsApplied(result), JSON.stringify(result)).toBe(false);
    }
  });

  it('reads a body only up to NET_BODY_MAX characters, as JSON', () => {
    expect(bodyJson('{"a":1}')).toEqual({ a: 1 });
    expect(bodyJson(`"${'a'.repeat(NET_BODY_MAX)}"`)).toBeUndefined();
    expect(bodyJson('{')).toBeUndefined();
    expect(bodyJson(1)).toBeUndefined();
  });

  it('writes each sign as {v: 1, sign} and reads exactly that back, nothing else', () => {
    for (const sign of NET_SIGNS) expect(parseNetSign(encodeNetSign(sign))).toBe(sign);
    for (const detail of [undefined, null, 1, {}, { v: 1, sign: 'workday-finalize' }, '', 'workday-finalize', '{',
      '{"v":2,"sign":"workday-finalize"}', '{"v":1,"sign":"greenhouse-confirmation"}', '{"v":1}',
      '{"v":1,"sign":"workday-finalize","x":1}', '[1,"workday-finalize"]', '{"sign":"workday-finalize","v":"1"}',
      `{"v":1,"sign":"workday-finalize"${' '.repeat(NET_DETAIL_MAX)}}`]) {
      expect(parseNetSign(detail), JSON.stringify(detail)).toBeNull();
    }
    expect(parseNetSign('{"sign":"clearcompany-completed","v":1}')).toBe('clearcompany-completed');
  });

  it("orders each platform's signs, and names only Workday, ClearCompany, Oracle and SuccessFactors", () => {
    expect(NET_SEQUENCES).toEqual({ workday: ['workday-finalize'],
      clearcompany: ['clearcompany-responses', 'clearcompany-completed'], oracle: ['oracle-created', 'oracle-confirmed'],
      successfactors: ['successfactors-applied'], brassring: ['brassring-submitted'] }); // 2026-12-10 (S2-02 (a))
    expect([...new Set(Object.values(NET_SEQUENCES).flat())].sort()).toEqual([...NET_SIGNS].sort());
    expect(['workday', 'clearcompany', 'oracle', 'successfactors'].every(isNetPlatform)).toBe(true);
    for (const platform of ['taleo', 'greenhouse', 'site', '', 'brassring']) expect(isNetPlatform(platform)).toBe(false);
    // 2026-12-10 (S2-02 (a)): BrassRing's Talent Gateway, a site's network sign, no platform of the extension's.
    expect(['workday', 'oracle', 'brassring'].every(isNetWatched)).toBe(true);
    for (const name of ['site', 'taleo', '']) expect(isNetWatched(name)).toBe(false);
  });
});

// ── 2026-12-10 (the audit's S2-02 (a)): BrassRing's Talent Gateway ──
/** The reference's own reading (engine/src/core/brassring-submission-network.ts), which the bodies below are checked
 *  against: no live capture of BrassRing's requests exists. */
interface ReferenceBrassring {
  parseBrassringSubmissionRequest(requestUrl: string, method: string, pageUrl: string, body: unknown): unknown;
  validateBrassringSubmissionMetadata(metadata: unknown, request: unknown): boolean;
}
const REFERENCE_BRASSRING = '../../engine/src/core/brassring-submission-network.ts';
const reference = async () => await import(/* @vite-ignore */ REFERENCE_BRASSRING) as ReferenceBrassring;

describe("BrassRing's network sign, as the reference read it (S2-02 (a))", () => {
  const PAGE = 'https://sjobs.brassring.com/TGnewUI/Search/home/HomeWithPreLoad?PartnerId=25678&SiteId=5275&PageType=JobDetails&jobid=4321';
  const SUBMIT = '/GQWeb/SaveAndNextPage?partnerid=25678&siteid=5275';
  const SUBMIT_URL = `https://sjobs.brassring.com${SUBMIT}`;
  /** The final request's serializedRequest, as the reference's parseBrassringSubmissionRequest takes it, beside the
   *  person's answers a page sends with it. */
  const serialized = (over: Record<string, unknown> = {}) => ({ Submit: true, PreviousPageType: 3, DraftMode: 'False',
    WBMode: false, GoingBack: 'false', Knockedout: 0, ClientID: 25678, SiteId: '5275', ReqId: '4321',
    Answers: [{ Name: 'Alex Rivera', Email: 'alex@example.com' }], ...over });
  const body = (over: Record<string, unknown> = {}) => JSON.stringify({ serializedRequest: JSON.stringify(serialized(over)),
    other: 'field' });
  /** The confirmation page's metadata, as the reference's validateBrassringSubmissionMetadata takes it. */
  const metadata = (over: Record<string, unknown> = {}) => ({ pagetype: 4, partnerid: '25678', siteid: '5275',
    reqid: '4321', knockedout: '0', wbpreview: false, wbpagepreview: 'false', viewSubmittedApplication: 'False',
    SubmissionFailedDueToDuplicateCheck: false, PartiallySubmittedDueToDuplicateCheck: false, isErrorPage: false,
    IsGeneralJobSubmission: false, AllJobsExpired: '', ExpiredJobsAndJobTitles: null, wotcError: '', ...over });

  it('reads the job an application page names, and installs under the app of its two hosts alone', () => {
    expect(brassringJobOf(PAGE)).toEqual({ partnerId: '25678', siteId: '5275', reqId: '4321' });
    expect(brassringJobOf(PAGE.replace('/TGnewUI/Search/home/', '/tgnewui/search/Home/'))).not.toBeNull();
    expect(brassringJobOf(PAGE.replace('sjobs.', 'krb-sjobs.'))).not.toBeNull();
    for (const href of [PAGE.replace('https:', 'http:'), PAGE.replace('sjobs.brassring.com', 'sjobs.brassring.com:8443'),
      PAGE.replace('https://', 'https://u:p@'), PAGE.replace('sjobs.', 'www.'), PAGE.replace('jobid=4321', 'jobid=x'),
      `${PAGE}&jobid=5`, PAGE.replace('HomeWithPreLoad', 'Home'), 'not an address']) {
      expect(brassringJobOf(href), href).toBeNull();
    }
    expect(brassringWatchAt('https://krb-sjobs.brassring.com/TGnewUI/Search/Home/Home?partnerid=1&siteid=2')).toBe(true);
    expect(brassringWatchAt('https://sjobs.brassring.com/')).toBe(false);
    expect(brassringWatchAt('https://www.brassring.com/TGnewUI/')).toBe(false);
    expect([...BRASSRING_WATCH_MATCHES]).toEqual(['https://sjobs.brassring.com/*', 'https://krb-sjobs.brassring.com/*']);
  });

  it("takes the final request for the page's partner and site, its body's Submit for the page's job, as the reference does",
    async () => {
      const { parseBrassringSubmissionRequest } = await reference();
      expect(netRequestOf('brassring', PAGE, 'post', SUBMIT)).toBe('brassring-submit');
      expect(readsRequestBody('brassring-submit') && readsAnswerBody('brassring-submit')).toBe(true);
      expect(brassringSubmitOf(PAGE, body())).toBe(true);
      expect(requestFactOf('brassring-submit', PAGE, body())).toBe('SUBMIT');
      expect(parseBrassringSubmissionRequest(SUBMIT_URL, 'POST', PAGE, body())).not.toBeNull();
      for (const [method, request] of [['GET', SUBMIT], ['POST', '/GQWeb/SaveAndNextPage?partnerid=1&siteid=5275'],
        ['POST', '/GQWeb/SaveAndNextPage?partnerid=25678'], ['POST', '/GQWeb/SaveAndNext?partnerid=25678&siteid=5275'],
        ['POST', `${SUBMIT}#x`], ['POST', `https://krb-sjobs.brassring.com${SUBMIT}`]] as const) {
        expect(netRequestOf('brassring', PAGE, method, request), `${method} ${request}`).toBeNull();
      }
      expect(netRequestOf('brassring', 'https://sjobs.brassring.com/TGnewUI/Search/Home/Home?partnerid=25678&siteid=5275',
        'POST', SUBMIT)).toBeNull();
      // Each change the reference refuses, refused here too.
      for (const over of [{ Submit: 'true' }, { PreviousPageType: 2 }, { DraftMode: true }, { WBMode: 'True' },
        { GoingBack: true }, { Knockedout: 1 }, { ClientID: 1 }, { SiteId: 1 }, { ReqId: 4321 }, { ReqId: '1' }]) {
        expect(brassringSubmitOf(PAGE, body(over)), JSON.stringify(over)).toBe(false);
        expect(parseBrassringSubmissionRequest(SUBMIT_URL, 'POST', PAGE, body(over)), JSON.stringify(over)).toBeNull();
      }
      for (const odd of ['', '{', '[]', JSON.stringify({ serializedRequest: serialized() }), JSON.stringify({})]) {
        expect(brassringSubmitOf(PAGE, odd), odd).toBe(false);
      }
      // 2026-12-10 (the audit's review, C-8): a request body past BRASSRING_REQUEST_MAX, the request's own bound.
      expect(brassringSubmitOf(PAGE, `${body().slice(0, -1)}, "pad": "${'x'.repeat(BRASSRING_REQUEST_MAX + 1)}"}`))
        .toBe(false);
      expect(requestFactOf('workday-finalize', PAGE, body())).toBeNull();
    });

  it("takes the confirmation page's metadata for the same job, nothing failed, as the reference does", async () => {
    const { parseBrassringSubmissionRequest, validateBrassringSubmissionMetadata } = await reference();
    const request = parseBrassringSubmissionRequest(SUBMIT_URL, 'POST', PAGE, body());
    const job = brassringJobOf(PAGE);
    expect(brassringReceived(metadata(), job)).toBe(true);
    expect(validateBrassringSubmissionMetadata(metadata(), request)).toBe(true);
    for (const over of [{ pagetype: 3 }, { partnerid: 25678 }, { siteid: '1' }, { reqid: 4321 }, { knockedout: 1 },
      { wbpreview: true }, { wbpagepreview: 'true' }, { viewSubmittedApplication: 'True' },
      { SubmissionFailedDueToDuplicateCheck: true }, { PartiallySubmittedDueToDuplicateCheck: 'true' },
      { isErrorPage: true }, { IsGeneralJobSubmission: undefined }, { AllJobsExpired: 'yes' },
      { ExpiredJobsAndJobTitles: 'x' }, { wotcError: undefined }]) {
      expect(brassringReceived(metadata(over), job), JSON.stringify(over)).toBe(false);
      expect(validateBrassringSubmissionMetadata(metadata(over), request), JSON.stringify(over)).toBe(false);
    }
    expect(brassringReceived(metadata(), null)).toBe(false);
    expect(brassringReceived([], job)).toBe(false);
  });

  it('makes its sign of an answer 2xx, not redirected, to the Submit, whose page says so; never otherwise', () => {
    const value = JSON.stringify(metadata());
    const answered = { status: 200, redirected: false, answer: value, action: 'SUBMIT' as const, pageHref: PAGE };
    expect(netSignOf('brassring-submit', answered)).toBe('brassring-submitted');
    expect(netSignOf('brassring-submit', { ...answered, status: 204 })).toBe('brassring-submitted');
    for (const changed of [{ status: 302 }, { status: 500 }, { redirected: true }, { action: null },
      { answer: undefined }, { answer: '{' }, { answer: JSON.stringify(metadata({ pagetype: 3 })) },
      { pageHref: PAGE.replace('jobid=4321', 'jobid=1') }]) {
      expect(netSignOf('brassring-submit', { ...answered, ...changed }), JSON.stringify(changed)).toBeNull();
    }
  });

  // 2026-12-10 (the audit's review, C-8 and C-9).
  it("reads BrassRing's request body at most BRASSRING_REQUEST_MAX characters, and a step's answer never (C-8)", () => {
    const padded = (length: number) => {
      const bare = body();
      return `${bare.slice(0, -1)}, "pad": "${'x'.repeat(length - bare.length - ', "pad": ""'.length)}"}`;
    };
    expect(BRASSRING_REQUEST_MAX).toBeLessThan(BRASSRING_BODY_MAX);
    expect(padded(BRASSRING_REQUEST_MAX)).toHaveLength(BRASSRING_REQUEST_MAX);
    expect(brassringSubmitOf(PAGE, padded(BRASSRING_REQUEST_MAX))).toBe(true);
    expect(brassringSubmitOf(PAGE, padded(BRASSRING_REQUEST_MAX + 1))).toBe(false);
    // No sign can follow a request whose own body said nothing (a step of the questionnaire, an Oracle call neither
    // CREATE nor CONFIRM), so its answer is not read; a request whose body is not read is always waited on.
    expect(signFollows('brassring-submit', 'SUBMIT')).toBe(true);
    expect(signFollows('brassring-submit', requestFactOf('brassring-submit', PAGE, body({ Submit: false })))).toBe(false);
    expect(signFollows('oracle-application', 'CREATE') && signFollows('oracle-application', 'CONFIRM')).toBe(true);
    expect(signFollows('oracle-application', null)).toBe(false);
    for (const request of ['workday-finalize', 'clearcompany-responses', 'clearcompany-completed'] as const) {
      expect(signFollows(request, null), request).toBe(true);
    }
  });

  it("parses the confirmation page's metadata within the page's own bound, not NET_BODY_MAX (C-9)", () => {
    const answered = { status: 200, redirected: false, action: 'SUBMIT' as const, pageHref: PAGE };
    const long = JSON.stringify(metadata({ note: 'x'.repeat(NET_BODY_MAX) }));
    expect(long.length).toBeGreaterThan(NET_BODY_MAX);
    expect(netSignOf('brassring-submit', { ...answered, answer: long })).toBe('brassring-submitted');
    const over = JSON.stringify(metadata({ note: 'x'.repeat(BRASSRING_BODY_MAX) }));
    expect(netSignOf('brassring-submit', { ...answered, answer: over })).toBeNull();
    // Every other answer as before: at most NET_BODY_MAX.
    expect(netSignOf('workday-finalize', { status: 200, redirected: false,
      answer: `{"id":"JA-1","pad":"${'x'.repeat(NET_BODY_MAX)}"}` })).toBeNull();
    expect(netSignOf('workday-finalize', { status: 200, redirected: false, answer: '{"id":"JA-1"}' })).toBe('workday-finalize');
  });
});
// ── end S2-02 (a) ──
