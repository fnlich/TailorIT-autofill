/*
 * 2026-12-06 SYNC (TailorIT's API 10) and 2026-12-10 (its API 11): the platforms whose pages are company pages to the
 * extension (no host of theirs in the manifest's script: core/enums.ts, the SYNC and API 11 blocks of PLATFORMS) and
 * whose postings TailorIT reads (the contract's parseAtsUrl), and a company page's own posting on one of them.
 * 2026-12-10 (the owner: "job summary of teamtailor platform is not working currently (even if server allow this ats
 * platform)"; "some ats platform like gem, adp, ukg is same"): such a page names TailorIT by the contract's first
 * canonical address of its posting (ownPostingAddress), read off the page's own address alone by the worker
 * (background/frames.ts ownPostingOfPage: 2026-12-11, no longer by the site adapter, so the content script's bundle
 * holds no reader of TailorIT's addresses), so its form-less hello is a posting's and the side panel's card reads its
 * job (postingAddress, cardFrameOf).
 * Its own module, so the worker and tailorit-address.ts (which imports the site adapter) both read it.
 * 2026-12-10 (the audit's G-DICE-SITE-ADDRESS): and a posting page of a platform with a static match that lies outside
 * that match (POSTINGS_OFF_MATCH: Dice's job-detail page), by the contract's canonical address that is the page's own.
 * 2026-12-10 (the audit's D7-zoho-in-applicantpro): and, for the worker alone, a posting on the hosts of these
 * platforms TailorIT's posting patterns name but its parseAtsUrl does not read (patternPostingAddress).
 */
import { parseAtsUrl } from '../../contract/tailorit/lookup';
import { postingPatternAddress, postingPatternOf } from '../../contract/tailorit-extension/postings';
import type { Platform } from '../../core/enums';
import { staticPlatformOfUrl } from '../../shared/hosts';

/** The platforms whose pages are company pages to the extension (no static match) and whose postings TailorIT reads. */
export const READ_AS_COMPANY_PAGES: ReadonlySet<Platform> = new Set<Platform>(['trakstar', 'polymer', 'kula', 'gohire',
  'jobscore', 'manatal', 'freshteam', 'catsone', 'hiringthing', 'comeet', 'ripplehire',
  // 2026-12-10 (TailorIT's API 11): core/enums.ts, its block of PLATFORMS.
  'dover', 'gem', 'recruitee', 'recruiterflow', 'teamtailor', 'personio', 'zohorecruit', 'isolvedhire', 'avature']);

// ── 2026-12-10 (the audit's G-DICE-SITE-ADDRESS) ──
/** The platforms with a static match whose posting page lies outside it, so the page is a company page (the sentinel
 *  injects the site's script there, by the page's JSON-LD JobPosting): Dice's www.dice.com/job-detail/<uuid>, its match
 *  /job-applications/ alone (shared/hosts.ts). Never READ_AS_COMPANY_PAGES, the platforms with no static match at all,
 *  which companyPageAddressOf and the agent's company queue read. */
export const POSTINGS_OFF_MATCH: ReadonlySet<Platform> = new Set<Platform>(['dice']);

/** Of a posting's canonical addresses, the one at the page's own origin and path (one trailing '/' set aside, the
 *  path's case aside), or undefined. */
function canonicalAt(canonical: readonly string[], url: string): string | undefined {
  try {
    const page = new URL(url);
    const path = page.pathname.replace(/\/$/, '').toLowerCase();
    return canonical.find((each) => {
      const address = new URL(each);
      return address.origin === page.origin && address.pathname.toLowerCase() === path;
    });
  } catch {
    return undefined;
  }
}
// ── end G-DICE-SITE-ADDRESS ──

/** The contract's first canonical address of the posting `url` shows, where the contract reads it as a posting of one
 *  of READ_AS_COMPANY_PAGES (https, as a URL writes it); 2026-12-10 (G-DICE-SITE-ADDRESS), where it reads one of
 *  POSTINGS_OFF_MATCH at an address no static match takes, its canonical address at the page's own origin and path
 *  (Dice's job-detail, the address companyPageAddressOf names the page by; never its wizard, a static match's page);
 *  null otherwise. */
export function ownPostingAddress(url: string): string | null {
  const read = parseAtsUrl(url);
  if (read === null) return null;
  const first = READ_AS_COMPANY_PAGES.has(read.kind) ? read.canonical[0]
    : POSTINGS_OFF_MATCH.has(read.kind) && staticPlatformOfUrl(url) === null ? canonicalAt(read.canonical, url)
      : undefined;
  if (first === undefined) return null;
  try {
    const address = new URL(first);
    return address.protocol === 'https:' ? address.href : null;
  } catch {
    return null;
  }
}

// ── 2026-12-10 (the audit's D7-zoho-in-applicantpro) ──
/** The board kinds of READ_AS_COMPANY_PAGES platforms whose posting patterns name hosts TailorIT's parseAtsUrl leaves
 *  unread by design (Zoho Recruit's zohorecruit.in and .com.au, iSolved Hire's applicantpro.com: TailorIT's API 11
 *  keeps them out of its Queue, whose engine fills none of them), each posting named by its origin and path
 *  alone. */
const PATTERN_POSTING_KINDS: ReadonlySet<string> = new Set(['zoho_recruit', 'isolvedhire']);

/**
 * A company page's own posting as TailorIT's posting patterns name it (contract/tailorit-extension/postings.ts
 * postingPatternAddress: https, its host in lower case and its path, no query, no fragment), for the kinds of
 * PATTERN_POSTING_KINDS; null otherwise. The worker's alone (background/frames.ts postingAddress: the form-less hello
 * of such a page, which names TailorIT nothing, is a posting's), so the content script's bundle never holds the
 * patterns. Its card is then looked up by the address tailoritAddressOf names the page by (companyPageAddressOf: its
 * origin and path, the same posting), and its Add sends the pattern's (background/posting-address.ts).
 */
export function patternPostingAddress(url: string): string | null {
  const pattern = postingPatternOf(url);
  return pattern !== null && PATTERN_POSTING_KINDS.has(pattern.kind) ? postingPatternAddress(url, pattern) : null;
}
// ── end D7-zoho-in-applicantpro ──
