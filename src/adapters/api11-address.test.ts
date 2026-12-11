/*
 * 2026-12-10 (TailorIT's API 11; the owner: "some ats platform is like non-auto-apply support platform on server (like
 * dover), even if extension support this ats platform. plz fix"; "job summary of teamtailor platform is not working
 * currently (even if server allow this ats platform)"): the nine platforms TailorIT's API 11 reads, which the extension
 * matches no host of (core/enums.ts, the API 11 block of PLATFORMS): each page is a company page to the extension, and
 * since the contract's pull (2026-12-11, TailorIT 07f1ad2) each posting is named to TailorIT by its first canonical address
 * (tailorit-address.ts companyPageAddressOf; adapters/site/own-posting.ts ownPostingAddress, which the worker reads off
 * the top frame's address, background/frames.ts ownPostingOfPage, and which makes its form-less hello a posting's and
 * so gives it the side panel's job card), never its query. The addresses are the shapes TailorIT's
 * own api11 test reads (made-up postings).
 */
import { describe, expect, it } from 'vitest';
import { ownPostingOfPage, postingAddress } from '../background/frames';
import { lookupAddressOf } from '../background/job-cards';
import { addablePosting, parseAtsUrl } from '../contract/tailorit/lookup';
import { PLATFORMS } from '../core/enums';
import { platformOfUrl } from '../shared/hosts';
import { applicationOf } from './index';
import { READ_AS_COMPANY_PAGES } from './site/own-posting';
import { companyPageAddressOf, tailoritAddressOf } from './tailorit-address';

const DOVER_JOB = '2f8e3c1a-5b7d-4e21-9a08-6c4d2e1f7b35';

/** Each platform: a page and the address TailorIT is asked with (its contract's canonical[0]). */
const PAGES: Array<[string, string, string]> = [
  ['dover', `https://app.dover.com/apply/acme-robotics/${DOVER_JOB}?src=x`, `https://jobs.dover.com/acme-robotics/${DOVER_JOB}`],
  ['gem', 'https://jobs.gem.com/acme-robotics-inc-/am9icG9zdDoxMjM0NTY?jr_id=6ab13a57d43e', 'https://jobs.gem.com/acme-robotics-inc-/am9icG9zdDoxMjM0NTY'],
  ['recruitee', 'https://acme-robotics.recruitee.com/o/senior-robotics-engineer/c/new', 'https://acme-robotics.recruitee.com/o/senior-robotics-engineer'],
  ['recruiterflow', 'https://www.recruiterflow.com/acmetalent/jobs/4321?ref=board', 'https://recruiterflow.com/acmetalent/jobs/4321'],
  ['teamtailor', 'https://logicmanager.na.teamtailor.com/jobs/725539-in-house-litigation-counsel?jr_id=6aabf89c',
    'https://logicmanager.na.teamtailor.com/jobs/725539-in-house-litigation-counsel'],
  ['personio', 'https://acme-robotics.jobs.personio.de/job/1234567?language=en', 'https://acme-robotics.jobs.personio.de/job/1234567'],
  ['zohorecruit', 'https://acme-robotics.zohorecruit.com/jobs/Careers/700000000001234567/Robotics%20Engineer?source=CareerSite',
    'https://acme-robotics.zohorecruit.com/jobs/Careers/700000000001234567'],
  ['isolvedhire', 'https://acme-robotics.isolvedhire.com/jobs/1000001.html?source=LinkedIn', 'https://acme-robotics.isolvedhire.com/jobs/1000001'],
  ['avature', 'https://acmeworks.avature.net/en_US/careers/JobDetail/Engineer/204417?utm_source=x',
    'https://acmeworks.avature.net/en_US/careers/JobDetail/Engineer/204417'],
];

describe("TailorIT's API 11 platforms on company pages (2026-12-10)", () => {
  it('follow the API 10 platforms in PLATFORMS, each a company page to the extension (no static match)', () => {
    expect(PAGES.map(([platform]) => platform)).toEqual(PLATFORMS.slice(PLATFORMS.indexOf('ripplehire') + 1));
    expect([...READ_AS_COMPANY_PAGES].slice(-PAGES.length)).toEqual(PAGES.map(([platform]) => platform));
    for (const [platform, page, named] of PAGES) {
      for (const address of [page, named]) {
        expect(platformOfUrl(address), `${platform} ${address}`).toBeNull();
        expect(applicationOf(new URL(address))?.platform, `${platform} ${address}`).toBe('site');
      }
    }
  });

  it.each(PAGES)('names a %s posting by the contract\'s canonical address, and its hello is a posting\'s',
    (platform, page, named) => {
      expect(parseAtsUrl(page)?.kind).toBe(platform);
      expect(companyPageAddressOf(page)).toBe(named);
      expect(tailoritAddressOf(page)).toBe(named);
      expect(lookupAddressOf(page)).toBe(named);
      expect(ownPostingOfPage(page)).toBe(named);
      expect(postingAddress(page, named)).toBe(true);
      // None has a posting API TailorIT adds from: the card's Add sends the page (/jobs/from-page).
      expect(addablePosting(parseAtsUrl(named))).toBeNull();
    });
});
