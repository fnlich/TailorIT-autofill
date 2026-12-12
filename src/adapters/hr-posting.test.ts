/*
 * 2026-12-11 (the review of 2026-12-11, A-3): a posting page the engine fills with no frame of ours is named to TailorIT
 * by what names its posting alone: an employee HR system's (hr-posting.ts hrPostingAddressOf) by its origin, its path
 * and the parameters that name the posting, and Taleo Business Edition's by its posting pattern's address
 * (tailorit-address.ts): never a session, a source or any other parameter of the page. Every other address is named as
 * before.
 */
import { describe, expect, it } from 'vitest';
import { HR_POSTING_ROUTES, hrPostingAddressOf, hrPostingRouteOf } from './hr-posting';
import { tailoritAddressOf } from './tailorit-address';

/** Each route's posting page, with a session and a source, and the address it is named to TailorIT by. */
const NAMED: readonly (readonly [string, string])[] = [
  ['https://myjobs.adp.com/acme/cx/job-details?reqId=123&token=SECRET',
    'https://myjobs.adp.com/acme/cx/job-details?reqId=123'],
  ['https://recruiting.adp.com/srccar/public/RTI.home?rb=INDEED&c=1234&d=ExternalCareerSite&r=5000&sessionid=SECRET',
    'https://recruiting.adp.com/srccar/public/RTI.home?c=1234&d=ExternalCareerSite&r=5000'],
  ['https://acme.ultipro.com/ACM1000/JobBoard/abc-123/OpportunityDetail?opportunityId=xyz-1&token=SECRET',
    'https://acme.ultipro.com/ACM1000/JobBoard/abc-123/OpportunityDetail?opportunityId=xyz-1'],
  ['https://app.eightfold.ai/careers?query=x&domain=acme.com&pid=123&session=SECRET',
    'https://app.eightfold.ai/careers?domain=acme.com&pid=123'],
  ['https://acme.bamboohr.com/jobs/view.php?id=12&source=x&sess=SECRET', 'https://acme.bamboohr.com/jobs/view.php?id=12'],
  ['https://career4.sapsf.com/career?career_job_req_id=12345&company=ACME&_s.crb=SECRET&career_ns=job_listing'
    + '&navBarLevel=JOB_SEARCH',
  'https://career4.sapsf.com/career?career_ns=job_listing&company=ACME&career_job_req_id=12345'],
  ['https://career4.sapsf.com./career?career_job_req_id=12345&company=ACME',
    'https://career4.sapsf.com/career?company=ACME&career_job_req_id=12345'],
];

describe("an employee HR system's posting page, named to TailorIT (the review of 2026-12-11, A-3)", () => {
  it('keeps the parameter that names the posting on every route', () => {
    for (const route of HR_POSTING_ROUTES) expect(route.keep.map((kept) => kept.name)).toContain(route.id);
  });

  it('names each route by its origin, its path and what names its posting alone', () => {
    for (const [shown, named] of NAMED) {
      expect(hrPostingAddressOf(new URL(shown)), shown).toBe(named);
      expect(tailoritAddressOf(shown), shown).toBe(named);
    }
  });

  it('leaves out a parameter that is not of its form, or that the page carries twice', () => {
    expect(hrPostingAddressOf(new URL('https://career4.sapsf.com/career?career_job_req_id=1&company=a%20b')))
      .toBe('https://career4.sapsf.com/career?career_job_req_id=1');
    expect(hrPostingAddressOf(new URL('https://recruiting.adp.com/srccar/public/RTI.home?c=1&c=2&d=Site&r=5')))
      .toBe('https://recruiting.adp.com/srccar/public/RTI.home?d=Site&r=5');
  });

  it('names no route off a posting: a list, a sign-in, two postings, plain http or a port', () => {
    for (const shown of ['https://myjobs.adp.com/acme/cx', 'https://acme.bamboohr.com/careers',
      'https://career4.sapsf.com/career?career_job_req_id=1&career_job_req_id=2',
      'http://myjobs.adp.com/acme/cx/job-details?reqId=1', 'https://myjobs.adp.com:8443/acme/cx/job-details?reqId=1',
      'https://myjobs.adp.com/acme/cx/job-details?reqId=x1']) {
      expect(hrPostingAddressOf(new URL(shown)), shown).toBeNull();
    }
    expect(hrPostingRouteOf(new URL('https://acme.bamboohr.com/jobs/view.php?id=12'))?.id).toBe('id');
  });

  it("names Taleo Business Edition's requisition by its pattern's address, and every other page as before", () => {
    expect(tailoritAddressOf('https://chp.tbe.taleo.net/chp04/ats/careers/v2/viewRequisition?org=ACME&cws=39&rid=123'
      + '&sid=SECRET')).toBe('https://chp.tbe.taleo.net/chp04/ats/careers/v2/viewRequisition?org=ACME&cws=39&rid=123');
    // A company's own page: its origin and path (and a gh_jid), as before.
    expect(tailoritAddressOf('https://careers.acme.com/job?id=123&session=SECRET')).toBe('https://careers.acme.com/job');
    expect(tailoritAddressOf('https://careers.acme.com/jobs/1?gh_jid=4100000001&token=SECRET'))
      .toBe('https://careers.acme.com/jobs/1?gh_jid=4100000001');
    // A page on an ATS host: its posting's canonical address, as before (2026-12-11, TailorIT's API 11, pulled: a
    // Workday /job/ page without its location is TailorIT's reading too, named by its /details/ address).
    expect(tailoritAddressOf('https://acme.wd5.myworkdayjobs.com/en-US/careers/job/X_R1?source=SECRET'))
      .toBe('https://acme.wd5.myworkdayjobs.com/careers/details/X_R1');
    expect(tailoritAddressOf('https://secure.saashr.com/ta/6123.careers?ShowJob=123&ActiveSessionId=SECRET'))
      .toBe('https://secure.saashr.com/ta/6123.careers?ShowJob=123');
  });
});
