/*
 * 2026-12-10 (the owner: "job summary of teamtailor platform is not working currently (even if server allow this ats
 * platform)"; "some ats platform like gem, adp, ukg is same"): a company page that is itself a posting of a platform
 * TailorIT reads there (own-posting.ts READ_AS_COMPANY_PAGES) is named to TailorIT by the contract's first canonical
 * address of it, which the worker reads off the top frame's own address (background/frames.ts ownPostingOfPage;
 * 2026-12-11, no longer named by the page's content script), so its form-less hello is a posting's (postingAddress) and
 * the side panel's card reads its job (cardFrameOf). Comeet's addresses (TailorIT's API 10, in the pulled contract);
 * the API 11 platforms (Teamtailor, Gem, Dover, ...) read the same way since its pull (2026-12-11). Undo proof: make
 * ownPostingOfPage answer null and the page's hello names nothing.
 */
import { describe, expect, it } from 'vitest';
import { checkedTailoritAddress, ownPostingOfPage, postingAddress } from '../../background/frames';
import { canAdd } from '../../background/job-cards'; // 2026-12-10 (G-DICE-SITE-ADDRESS)
import { PLATFORMS } from '../../core/enums';
import { companyPageAddressOf, READ_AS_COMPANY_PAGES as REEXPORTED, tailoritAddressOf } from '../tailorit-address';
import { ownPostingAddress, patternPostingAddress, POSTINGS_OFF_MATCH, READ_AS_COMPANY_PAGES } from './own-posting';

const PAGE = 'https://www.comeet.com/jobs/port/59.004/account-executive---mid-market/aa.57a/?coref=1.10.r6';
const OWN = 'https://www.comeet.com/jobs/port/59.004/account-executive---mid-market/AA.57A';

describe('2026-12-10: a company page that is itself a posting TailorIT reads', () => {
  it('is named by the contract’s first canonical address of its posting, as companyPageAddressOf names it', () => {
    expect(ownPostingAddress(PAGE)).toBe(OWN);
    expect(companyPageAddressOf(PAGE)).toBe(OWN);
    // No posting TailorIT reads there: none.
    expect(ownPostingAddress('https://www.example.com/careers/engineer-123')).toBeNull();
    expect(ownPostingAddress('https://www.comeet.com/jobs/port/59.004')).toBeNull();
    // An applicant-tracking host's posting is its own platform's, never a company page's.
    expect(ownPostingAddress('https://job-boards.greenhouse.io/brindlewood/jobs/4100000001')).toBeNull();
  });

  it('is read by the worker off the frame’s own address alone, and makes its form-less hello a posting’s', () => {
    expect(ownPostingOfPage(PAGE)).toBe(OWN);
    expect(postingAddress(PAGE, OWN)).toBe(true);
    // 2026-12-11: a posting a page names itself is refused (the content script names none of its own); a page whose
    // own address names none, or an applicant-tracking host's, has none; a form-less hello naming nothing is no
    // posting's.
    expect(checkedTailoritAddress(PAGE, OWN)).toBeNull();
    expect(checkedTailoritAddress(PAGE, 'https://www.comeet.com/jobs/port/59.004/sales-lead/BB.11B')).toBeNull();
    expect(ownPostingOfPage('https://www.example.com/careers/engineer-123')).toBeNull();
    expect(ownPostingOfPage('https://job-boards.greenhouse.io/brindlewood/jobs/4100000001')).toBeNull();
    expect(ownPostingOfPage('not an address')).toBeNull();
    expect(postingAddress(PAGE)).toBe(false);
  });

  it('lists every platform of PLATFORMS after jibe (the SYNC and API 11 blocks), one list for both readers', () => {
    expect([...READ_AS_COMPANY_PAGES]).toEqual(PLATFORMS.slice(PLATFORMS.indexOf('jibe') + 1));
    expect(REEXPORTED).toBe(READ_AS_COMPANY_PAGES);
  });
});

// ── 2026-12-10 (the audit's G-DICE-SITE-ADDRESS) ──
// Dice's posting page, www.dice.com/job-detail/<uuid>, lies outside Dice's static match (/job-applications/ alone): a
// company page, which the sentinel injects into by its JSON-LD JobPosting. Undo proof: drop the POSTINGS_OFF_MATCH
// branch of ownPostingAddress and the page names nothing, so its form-less hello is no posting's.
const DICE_ID = 'f34e4c57-874a-4946-ae9f-2afe3a4ad988';
const DICE_DETAIL = `https://www.dice.com/job-detail/${DICE_ID}`;
const DICE_WIZARD = `https://www.dice.com/job-applications/${DICE_ID}/wizard`;

describe('2026-12-10 (G-DICE-SITE-ADDRESS): Dice’s posting page, a company page', () => {
  it('names its job-detail address, the contract’s canonical one at the page’s own path, as companyPageAddressOf does',
    () => {
      for (const page of [DICE_DETAIL, `${DICE_DETAIL}/`, `${DICE_DETAIL}?utm_source=LinkedIn#top`]) {
        expect(ownPostingAddress(page), page).toBe(DICE_DETAIL);
      }
      expect(companyPageAddressOf(DICE_DETAIL)).toBe(DICE_DETAIL);
      expect(tailoritAddressOf(DICE_DETAIL)).toBe(DICE_DETAIL);
      // Its wizard is the static match's page, Dice's own platform: never a company page's posting.
      expect(ownPostingAddress(DICE_WIZARD)).toBeNull();
      // Not a company page's platform list: READ_AS_COMPANY_PAGES stays the platforms with no static match.
      expect(READ_AS_COMPANY_PAGES.has('dice')).toBe(false);
      expect([...POSTINGS_OFF_MATCH]).toEqual(['dice']);
    });

  it('is read by the worker, makes its form-less hello a posting’s, and offers no Add (dice.com is refused)', () => {
    expect(ownPostingOfPage(DICE_DETAIL)).toBe(DICE_DETAIL);
    expect(ownPostingOfPage(DICE_WIZARD)).toBeNull();
    expect(postingAddress(DICE_DETAIL, DICE_DETAIL)).toBe(true);
    // A posting the page names itself is refused; naming none, the page is no posting's.
    expect(checkedTailoritAddress(DICE_DETAIL, 'https://www.dice.com/job-detail/00000000-0000-4000-8000-000000000001'))
      .toBeNull();
    expect(postingAddress(DICE_DETAIL)).toBe(false);
    expect(canAdd(DICE_DETAIL)).toBe(false);
  });
});
// ── end G-DICE-SITE-ADDRESS ──

// ── 2026-12-10 (the audit's D7-zoho-in-applicantpro) ──
// Zoho Recruit's .in and .com.au and iSolved Hire's applicantpro.com: TailorIT's posting patterns and boards read them,
// its parseAtsUrl does not (by API 11's choice). The page names
// TailorIT nothing (ownPostingAddress: none), and the worker reads its own address by the patterns. Undo proof: drop
// the patternPostingAddress branch of background/frames.ts postingAddress and the form-less hello is no posting's.
const ZOHO_IN = 'https://globex.zohorecruit.in/jobs/Careers/600000000000004242/Data-Analyst';
const ZOHO_AU = 'https://globex.zohorecruit.com.au/jobs/Careers/600000000000004242/Data-Analyst';
const APPLICANTPRO = 'https://northwind-schools.applicantpro.com/jobs/3456789.html';

describe('2026-12-10 (D7-zoho-in-applicantpro): a posting TailorIT’s patterns name, its parseAtsUrl not', () => {
  it('is named by the pattern’s address, the address tailoritAddressOf names the page by, and nothing else', () => {
    for (const page of [ZOHO_IN, ZOHO_AU, APPLICANTPRO]) {
      expect(patternPostingAddress(page), page).toBe(page);
      expect(tailoritAddressOf(page), page).toBe(page);
      expect(ownPostingAddress(page), page).toBeNull();
    }
    // Its query, a trailing slash kept as the pattern keeps it, another host's case.
    expect(patternPostingAddress(`${ZOHO_IN}?source=LinkedIn#apply`)).toBe(ZOHO_IN);
    expect(patternPostingAddress('https://Globex.ZohoRecruit.com.au/jobs/Careers/600000000000004242/Data-Analyst'))
      .toBe(ZOHO_AU);
    // ApplicantPro's form, any other page of the hosts, another kind's pattern (Bullhorn's portal, by its fragment;
    // Teamtailor, which TailorIT reads once its API 11 is pulled): none.
    for (const page of ['https://northwind-schools.applicantpro.com/apply/3456789-0.php',
      'https://globex.zohorecruit.in/jobs/Careers',
      'https://www.northwind-staffing.dev/wp-content/plugins/bullhorn-oscp/#/jobs/188',
      'https://acme.teamtailor.com/jobs/123-eng', ZOHO_IN.replace('https:', 'http:')]) {
      expect(patternPostingAddress(page), page).toBeNull();
    }
  });

  it('makes the page’s form-less hello a posting’s where it names nothing, and offers Add', () => {
    for (const page of [ZOHO_IN, ZOHO_AU, APPLICANTPRO]) {
      expect(postingAddress(page), page).toBe(true);
      expect(canAdd(page), page).toBe(true);
    }
    // A page naming another address is read by that address alone, as before; the other pages, none.
    expect(postingAddress(ZOHO_IN, 'https://www.example.com/careers/engineer-123')).toBe(false);
    expect(postingAddress('https://northwind-schools.applicantpro.com/apply/3456789-0.php')).toBe(false);
    expect(postingAddress('https://www.example.com/careers/engineer-123')).toBe(false);
  });
});
// ── end D7-zoho-in-applicantpro ──
