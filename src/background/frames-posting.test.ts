/*
 * 2026-12-10 (the audit's G-POSTING-FLAG, G-POST-OVERVIEW, D2 and D7-zoho-in-applicantpro): a posting page's top
 * frame, with no form, is the tab's card frame (frames.ts postingAddress, registerFrame's `posting`, cardFrameOf), so the
 * side panel shows its job's card, where TailorIT reads the posting by the address the card's lookup names it by
 * (tailoritAddressOf), though not by the page's own:
 * - G-POSTING-FLAG: Paycor's JobIntroduction (TailorIT reads its SubmitResume form), Pinpoint's postings in another
 *   locale or none (it reads /en/ alone);
 * - G-POST-OVERVIEW: HiBob's and ClearCompany's own posting pages, the links TailorIT's boards store (it reads their
 *   /apply);
 * - D2: Workday's view of a posting from a search's list, /details/<slug>_<reqId> (it reads the /job/ pages);
 * - D7: a company page on Zoho Recruit's .in or .com.au, or applicantpro.com, which TailorIT's posting patterns name.
 * Each under its application's key, the posting's own. Undo proof: drop the parseAtsUrl(ref.applicationUrl) clause of
 * postingAddress and every ATS page here is no posting's (D7's: drop its patternPostingAddress branch).
 */
import { describe, expect, it } from 'vitest';
import { applicationOf } from '../adapters';
import { tailoritAddressOf } from '../adapters/tailorit-address';
import { parseAtsUrl } from '../contract/tailorit';
import type { StorageArea } from '../platform/types';
import { cardFrameOf, postingAddress, registerFrame } from './frames';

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
const hello = (url: string, more: { frameId?: number; hasForm?: boolean; tailoritUrl?: string } = {}) =>
  registerFrame(memoryArea(), { tabId: 7, frameId: more.frameId ?? 0, documentId: 'doc-1', url,
    isTop: (more.frameId ?? 0) === 0, hasForm: more.hasForm ?? false,
    ...(more.tailoritUrl === undefined ? {} : { tailoritUrl: more.tailoritUrl }) }, 0);

const keyOf = (url: string) => applicationOf(new URL(url))?.applicationKey;

const PAYCOR_QUERY = 'clientId=8a7883c69d4ae9f9019d747e31cf11ee&id=8a7885aca18473fa01a1ad2e0f2f6720';
const PIN = 'https://prophetexchange.pinpointhq.com';
const PIN_ID = 'c0dae85d-514e-490a-be0e-133196663338';
const BOB = 'https://mplc.careers.hibob.com/jobs/fb07659b-6853-478f-bc06-ecff991a09c5';
const CC = 'https://vafb.clearcompany.com/careers/jobs/9485c936-3d5f-0a3b-27a4-708fe87203d8';
const AEP = 'https://aep.wd1.myworkdayjobs.com';
const AEP_SLUG = 'Infrastructure-Engineer-Lead---Cloud-AI_R19366';
const SNAP = 'https://wd1.myworkdaysite.com/en-US/recruiting/snapchat/snap';
const SNAP_SLUG = 'Ad-Product-Quality-Analyst-I_R0047453-1';

/** Each posting page, and an address of the same application TailorIT reads (the card's key is the same). */
const POSTINGS: ReadonlyArray<readonly [page: string, same: string]> = [
  // G-POSTING-FLAG
  [`https://recruitingbypaycor.com/career/JobIntroduction.action?${PAYCOR_QUERY}`,
    `https://recruitingbypaycor.com/career/SubmitResume.action?${PAYCOR_QUERY}&specialization=`],
  [`${PIN}/de/postings/${PIN_ID}`, `${PIN}/en/postings/${PIN_ID}/applications/new`],
  [`${PIN}/postings/${PIN_ID}`, `${PIN}/en/postings/${PIN_ID}`],
  // G-POST-OVERVIEW
  [BOB, `${BOB}/apply`],
  [`${BOB}/?utm_source=LinkedIn`, `${BOB}/apply`],
  [CC, `${CC}/apply`],
  // D2
  [`${AEP}/en-US/aepcareersite/details/${AEP_SLUG}`, `${AEP}/en-US/aepcareersite/job/Columbus-OH/${AEP_SLUG}`],
  [`${SNAP}/details/${SNAP_SLUG}`, `${SNAP}/job/Los-Angeles-California/${SNAP_SLUG}`],
];

/** 2026-12-11 (TailorIT's API 11, pulled): the posting pages TailorIT's parseAtsUrl reads itself now, Paycor's
 *  JobIntroduction and Workday's view from a search's list; it still reads Pinpoint's other locales, HiBob's and
 *  ClearCompany's posting overviews by their application alone. */
const READ_BY_API11: ReadonlySet<string> = new Set([POSTINGS[0]![0], POSTINGS[6]![0], POSTINGS[7]![0]]);

describe('2026-12-10: a posting TailorIT reads by its application, not by the page’s own address', () => {
  it('is no address TailorIT reads itself (but API 11’s), and its application is', () => {
    expect([...READ_BY_API11].map((page) => new URL(page).hostname)).toEqual(['recruitingbypaycor.com',
      'aep.wd1.myworkdayjobs.com', 'wd1.myworkdaysite.com']);
    for (const [page] of POSTINGS) {
      expect(parseAtsUrl(page) !== null, page).toBe(READ_BY_API11.has(page));
      expect(applicationOf(new URL(page))?.page, page).toBe('posting');
      expect(parseAtsUrl(tailoritAddressOf(page)), page).not.toBeNull();
    }
  });

  it('makes a form-less top frame’s hello a posting’s, the tab’s card frame, under the application’s key', async () => {
    for (const [page, same] of POSTINGS) {
      expect(postingAddress(page), page).toBe(true);
      const entry = await hello(page);
      expect(entry.posting, page).toBe(true);
      expect(cardFrameOf([entry]), page).toBe(entry);
      expect(entry.applicationKey, page).toBe(keyOf(same));
    }
  });

  it('flags no frame with a form, no subframe, and no page read as no posting', async () => {
    const [page] = POSTINGS[0]!;
    expect((await hello(page, { hasForm: true })).posting).toBeUndefined();
    expect((await hello(page, { frameId: 3 })).posting).toBeUndefined();
    // The application's own page is no posting's; nor a page no parser reads (Workday's sign-in, a search).
    for (const other of [`${BOB}/apply`, `${CC}/apply`, `${AEP}/en-US/aepcareersite/login`,
      `${AEP}/en-US/aepcareersite?q=engineer`]) {
      expect(postingAddress(other), other).toBe(false);
      expect((await hello(other)).posting, other).toBeUndefined();
    }
  });

  it('keeps a page naming TailorIT another address to that address, and a Jibe posting naming none no posting’s', () => {
    // jr7 AUTO-7 (ICIMS7-11): a Jibe page is TailorIT's by the iCIMS posting the worker checked for it, never alone.
    expect(postingAddress('https://acme.jibeapply.com/jobs/12345')).toBe(false);
    expect(postingAddress('https://acme.jibeapply.com/jobs/12345', 'https://careers-acme.icims.com/jobs/12345/job'))
      .toBe(true);
    // A named address TailorIT does not read is no posting's, whatever the page's application.
    expect(postingAddress(BOB, 'https://www.example.com/careers/engineer-123')).toBe(false);
  });
});

describe('2026-12-10 (D7-zoho-in-applicantpro): a company page TailorIT’s posting patterns name', () => {
  it('makes its form-less hello, naming nothing, a posting’s: the tab’s card frame', async () => {
    for (const page of ['https://globex.zohorecruit.in/jobs/Careers/600000000000004242/Data-Analyst',
      'https://globex.zohorecruit.com.au/jobs/Careers/600000000000004242/Data-Analyst?source=LinkedIn',
      'https://northwind-schools.applicantpro.com/jobs/3456789.html']) {
      const entry = await hello(page);
      expect(entry.platform, page).toBe('site');
      expect(entry.posting, page).toBe(true);
      expect(cardFrameOf([entry]), page).toBe(entry);
    }
    // ApplicantPro's form, a company page no pattern of theirs names: none.
    for (const page of ['https://northwind-schools.applicantpro.com/apply/3456789-0.php',
      'https://www.example.com/careers/engineer-123']) {
      expect((await hello(page)).posting, page).toBeUndefined();
    }
  });
});
