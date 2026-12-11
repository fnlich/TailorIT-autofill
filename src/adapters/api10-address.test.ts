/*
 * 2026-12-06 SYNC (TailorIT's API 10): a company page on one of the eleven platforms TailorIT reads by their keyless
 * APIs, which the extension matches no host of (core/enums.ts), is named to TailorIT by the contract's first canonical
 * address of its posting (tailorit-address.ts companyPageAddressOf): every lookup, Add, applied and closed report, and
 * the job card's lookup (background/job-cards.ts lookupAddressOf). Its query's tokens never go; RippleHire's job in
 * the fragment and JobScore's form's job_id do. Any other company page keeps the company-page rule (origin and path, a
 * gh_jid or ashby_jid). The addresses are the shapes TailorIT's own api10 test reads (made-up or public postings).
 */
import { describe, expect, it } from 'vitest';
import { lookupAddressOf } from '../background/job-cards';
import { parseAtsUrl } from '../contract/tailorit/lookup';
import { PLATFORMS } from '../core/enums';
import { platformOfUrl } from '../shared/hosts';
import { applicationOf } from './index';
import { companyPageAddressOf, READ_AS_COMPANY_PAGES, tailoritAddressOf } from './tailorit-address';

const JOBSCORE_ID = 'cgP6rkzEnoPlXQA8YFCva7';

/** Each platform: a page and the address TailorIT is asked with (its contract's canonical[0]). */
const PAGES: Array<[string, string, string]> = [
  ['trakstar', 'https://stax.recruiterbox.com/jobs/FK0Z2V5/?apply=true', 'https://stax.hire.trakstar.com/jobs/fk0z2v5'],
  ['polymer', 'https://jobs.polymer.co/motive/34034/', 'https://jobs.polymer.co/motive/34034'],
  ['kula', 'https://careers.kula.ai/Motion/1530-account-executive', 'https://careers.kula.ai/motion/1530'],
  ['gohire', 'https://jobs.gohire.io/real-hires-b0mqN9Dn/it-manager-227001/?utm_source=x', 'https://jobs.gohire.io/b0mqn9dn/227001'],
  ['jobscore', `https://careers.jobscore.com/careers/allogene/jobs/medical-director-${JOBSCORE_ID}?ref=rss`,
    `https://careers.jobscore.com/careers/allogene/jobs/${JOBSCORE_ID}`],
  ['manatal', 'https://careers-page.com/hype-hr/job/V64RWVR6/apply', 'https://www.careers-page.com/hype-hr/job/V64RWVR6'],
  ['freshteam', 'https://acmeco.freshteam.com/jobs/ItkATvXBT5-D/applications/new', ''],
  ['catsone', 'https://fusionhcr.catsone.com/careers/43293-General/jobs/16878853-Recruiter',
    'https://fusionhcr.catsone.com/careers/43293/jobs/16878853'],
  ['hiringthing', 'https://syndeojobs.prismhr-hire.com/job/1027151/manufacturing-engineer?src=x', 'https://syndeojobs.prismhr-hire.com/job/1027151'],
  ['comeet', 'https://www.comeet.com/jobs/port/59.004/account-executive---mid-market/aa.57a/?coref=1.10.r6',
    'https://www.comeet.com/jobs/port/59.004/account-executive---mid-market/AA.57A'],
  ['ripplehire', 'https://mphasis.ripplehire.com/candidate?token=ty4DfyWddnOrtpclQeia#apply/job/928870',
    'https://mphasis.ripplehire.com/candidate/#detail/job/928870'],
];

describe("TailorIT's API 10 platforms on company pages (2026-12-06 SYNC)", () => {
  it('are the platforms after Jibe, each a company page to the extension (no static match)', () => {
    expect([...READ_AS_COMPANY_PAGES]).toEqual(PLATFORMS.slice(PLATFORMS.indexOf('jibe') + 1));
    // 2026-12-10: TailorIT's API 11 platforms follow them (api11-address.test.ts).
    expect(PAGES.map(([platform]) => platform)).toEqual([...READ_AS_COMPANY_PAGES].slice(0, PAGES.length));
    for (const [platform, page] of PAGES) {
      expect(platformOfUrl(page), platform).toBeNull();
      expect(applicationOf(new URL(page))?.platform ?? 'site', platform).toBe('site');
    }
  });

  it.each(PAGES)('names a %s posting by the contract\'s canonical address, never its query or token', (platform, page, expected) => {
    const read = parseAtsUrl(page);
    expect(read?.kind).toBe(platform);
    const named = expected === '' ? read!.canonical[0]! : expected;
    expect(read!.canonical[0]).toBe(named);
    expect(companyPageAddressOf(page)).toBe(named);
    expect(tailoritAddressOf(page)).toBe(named);
    expect(lookupAddressOf(page)).toBe(named);
    for (const token of ['token=', 'utm_source', 'coref', 'src=', 'ref=', 'apply=true']) expect(named).not.toContain(token);
  });

  it("keeps JobScore's application form by its job_id, and RippleHire's job in its fragment", () => {
    const form = `https://careers.jobscore.com/apply_flow/applications/go?job_id=${JOBSCORE_ID}`;
    expect(tailoritAddressOf(form)).toBe(parseAtsUrl(form)!.canonical[0]);
    expect(tailoritAddressOf(form)).toContain(JOBSCORE_ID);
    expect(tailoritAddressOf('https://usource.ripplehire.com/candidate/#apply/job/69463/commid/12')).toContain('#detail/job/69463');
  });

  it('keeps the company-page rule for a page the contract reads as no posting, and for any other company page', () => {
    // A board's list, RippleHire's job list and a Comeet company page name no posting: origin and path.
    expect(tailoritAddressOf('https://jobs.polymer.co/motive?x=1')).toBe('https://jobs.polymer.co/motive');
    expect(tailoritAddressOf('https://mphasis.ripplehire.com/candidate/?token=abc#list')).toBe('https://mphasis.ripplehire.com/candidate/');
    expect(tailoritAddressOf('https://www.comeet.com/jobs/port/59.004')).toBe('https://www.comeet.com/jobs/port/59.004');
    // A company's own page: its gh_jid stays, nothing else (the review's P3).
    expect(tailoritAddressOf('https://careers.acme.example/jobs?gh_jid=4012345&utm_source=x'))
      .toBe('https://careers.acme.example/jobs?gh_jid=4012345');
    expect(lookupAddressOf('https://careers.acme.example/jobs/1?token=abc')).toBe('https://careers.acme.example/jobs/1');
  });

  it("2026-12-10 (S1-09): names Walmart's posting by its R-<n>, and its gate never by its query (the chain names both)", () => {
    const posting = 'https://careers.walmart.com/us/en/jobs/R-1075582';
    expect(applicationOf(new URL(posting))?.platform).toBe('site');
    expect(lookupAddressOf(`${posting}?utm_source=x`)).toBe(posting);
    // The gate and the application are named by the tab's chain (background/chain-jr7.test.ts); by themselves, origin
    // and path, never the gate's ti_id.
    expect(lookupAddressOf('https://careers.walmart.com/us/en/jobs/contact-details?from=%2Fus%2Fen%2Fjobs%2Fapply&ti_id=T1'))
      .toBe('https://careers.walmart.com/us/en/jobs/contact-details');
  });
});
