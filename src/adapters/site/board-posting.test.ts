/*
 * v3.9 X1-X2: the one form of an embedded board's posting a company page may name TailorIT by (board-posting.ts), and
 * the worker's check of the address a company page's top frame names (background/frames.ts checkedTailoritAddress), which
 * holds it to that form: the contract's first canonical address of a Greenhouse or Ashby posting that names its board,
 * never an embed's own address with its token, validityToken or jr_id. Made-up boards and ids.
 */
import { describe, expect, it } from 'vitest';
import { checkedTailoritAddress, postingAddress } from '../../background/frames';
import { addablePosting, parseAtsUrl } from '../../contract/tailorit';
import { atsAddressOf } from '../ats-address';
import { tailoritAddressOf } from '../tailorit-address';
import { boardPostingAddress } from './board-posting';

const GREENHOUSE = 'https://job-boards.greenhouse.io/brindlewood/jobs/4100000001';
const GREENHOUSE_EU = 'https://job-boards.eu.greenhouse.io/brindlewood/jobs/4100000001';
const UUID = '3f2a9c10-5b7d-4e21-9a08-6c4d2e1f7b35';
const ASHBY = `https://jobs.ashbyhq.com/orchardvale/${UUID}`;
const COMPANY = 'https://www.brindlewood-labs.example/job/4100000001/?gh_jid=4100000001';

describe('v3.9 X1: an embedded board posting in its one form', () => {
  it('takes the contract’s first canonical address of a Greenhouse or Ashby posting naming its board', () => {
    for (const address of [GREENHOUSE, GREENHOUSE_EU, ASHBY, 'https://job-boards.greenhouse.io/Brindlewood/jobs/4100000001']) {
      expect(boardPostingAddress(address), address).toBe(address);
      // The form the board's own frame is named by (ats-address.ts), so TailorIT finds one job either way.
      expect(parseAtsUrl(address)?.canonical[0], address).toBe(address);
    }
    // Ashby's board with a space, as the URL writes it.
    expect(boardPostingAddress(`https://jobs.ashbyhq.com/orchard%20vale/${UUID}`)).toBe(`https://jobs.ashbyhq.com/orchard%20vale/${UUID}`);
  });

  it('refuses an embed’s own address, a query, a fragment, another host, http, credentials, a port and other platforms', () => {
    for (const address of [
      'https://job-boards.greenhouse.io/embed/job_app?for=brindlewood&token=4100000001',
      'https://job-boards.greenhouse.io/embed/job_app?for=brindlewood&validityToken=abc123&token=4100000001',
      `${GREENHOUSE}?jr_id=6ae0000000000000`, `${GREENHOUSE}?gh_jid=4100000001`, `${GREENHOUSE}#app`,
      'https://boards.greenhouse.io/brindlewood/jobs/4100000001', 'http://job-boards.greenhouse.io/brindlewood/jobs/4100000001',
      'https://user:pass@job-boards.greenhouse.io/brindlewood/jobs/4100000001',
      'https://job-boards.greenhouse.io:8443/brindlewood/jobs/4100000001',
      `https://jobs.ashbyhq.com/Orchardvale/${UUID}`, `${ASHBY}/application`, `${ASHBY}?embed=js`,
      `https://jobs.ashbyhq.com/orchardvale?ashby_jid=${UUID}`,
      'https://jobs.lever.co/brindlewood/3f2a9c10-5b7d-4e21-9a08-6c4d2e1f7b35', 'https://apply.workable.com/brindlewood/j/0A1B2C3D4E/',
      COMPANY, 'not an address', '']) {
      expect(boardPostingAddress(address), address).toBeNull();
    }
  });
});

describe('v3.9 X2: the worker’s check of a company page’s named address', () => {
  it('takes a company page’s board posting, in its one form, whatever posting the page’s own query names', () => {
    for (const named of [GREENHOUSE, GREENHOUSE_EU, ASHBY]) expect(checkedTailoritAddress(COMPANY, named), named).toBe(named);
    // The frame's token wins over the page's gh_jid (the reader decided): the worker does not hold it to the query.
    expect(checkedTailoritAddress(COMPANY, 'https://job-boards.greenhouse.io/brindlewood/jobs/4100000002'))
      .toBe('https://job-boards.greenhouse.io/brindlewood/jobs/4100000002');
    expect(checkedTailoritAddress('https://careers.orchardvale.example/open-roles', ASHBY)).toBe(ASHBY);
  });

  it('refuses the embed’s raw address, any other form or platform, and any page but a company’s own', () => {
    for (const named of ['https://job-boards.greenhouse.io/embed/job_app?for=brindlewood&validityToken=abc&token=4100000001',
      'https://boards.greenhouse.io/brindlewood/jobs/4100000001', `${GREENHOUSE}?jr_id=1`,
      'https://jobs.lever.co/brindlewood/3f2a9c10-5b7d-4e21-9a08-6c4d2e1f7b35', COMPANY]) {
      expect(checkedTailoritAddress(COMPANY, named), named).toBeNull();
    }
    // An ATS page names its own address (a Greenhouse page, a Lever page), and an http page or LinkedIn none.
    for (const page of [GREENHOUSE, 'https://jobs.lever.co/brindlewood/3f2a9c10-5b7d-4e21-9a08-6c4d2e1f7b35',
      'http://www.brindlewood-labs.example/job/4100000001/', 'https://www.linkedin.com/jobs/view/4012345678/']) {
      expect(checkedTailoritAddress(page, GREENHOUSE), page).toBeNull();
    }
  });

  it('makes the company page’s top frame a posting card frame by it, and nothing else of the page', () => {
    expect(postingAddress(COMPANY, GREENHOUSE)).toBe(true);
    expect(postingAddress(COMPANY, ASHBY)).toBe(true);
    expect(postingAddress(COMPANY, GREENHOUSE_EU)).toBe(true);
    // Its own address alone (today's: no named posting) is no posting page.
    expect(postingAddress(COMPANY)).toBe(false);
  });

  it('is what every report names TailorIT the page by, and Add takes it (Greenhouse’s global boards and Ashby)', () => {
    for (const named of [GREENHOUSE, ASHBY]) {
      expect(tailoritAddressOf(named)).toBe(named);
      expect(atsAddressOf(new URL(named))).toBe(named);
      expect(addablePosting(parseAtsUrl(tailoritAddressOf(named)))).not.toBeNull();
    }
    // The EU host is kept: TailorIT is asked with it, and (as on its own pages) Add is not offered for it.
    expect(tailoritAddressOf(GREENHOUSE_EU)).toBe(GREENHOUSE_EU);
    expect(addablePosting(parseAtsUrl(GREENHOUSE_EU))).toBeNull();
    // The embed's own address, as its frame names TailorIT, comes to the same posting (as today).
    expect(tailoritAddressOf('https://job-boards.greenhouse.io/embed/job_app?for=brindlewood&validityToken=abc&token=4100000001'))
      .toBe(GREENHOUSE);
  });
});
