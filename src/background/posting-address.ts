/*
 * v3.9.1 FIX-EXT (TailorIT's SP v391 FIXES D1; the review's ext-H1 (a), M1, M2, M3): the address a job posting TailorIT
 * reads from its platform is named to TailorIT by, in the automatic adds (auto-add.ts) and the card's Add
 * (server-client.ts addJob).
 * - On a match of TailorIT's posting patterns (src/contract/tailorit-extension, postingPatternOf): the posting as the
 *   person's link writes it, cut to the pattern's origin and path, the query parameters that name the posting (its
 *   `keep`, first value each, in that order) and the fragment's posting route (Bullhorn's #/jobs/<id>):
 *   postingPatternAddress, exactly each posting-links.json example's `address`, which TailorIT's own contract test
 *   proves it reads. Never another query parameter (a session crumb, an email, a tracking id), the rest of a fragment, a
 *   user name or a port, whatever the host.
 * - tailoritAddressOf (adapters/tailorit-address.ts: every other request's address) is not used for a match: it keeps
 *   the whole address on a host it has no parser for (SuccessFactors on sapsf.com, Taleo Business Edition, UKG Ready
 *   with a company code that is not a number), names a SmartRecruiters posting whose uuid's first group is all digits by
 *   that group, and names a Dayforce posting by its en-US guest application whatever its locale.
 * - A page no pattern names is named for Add as before v3.9.1 (tailoritAddressOf); none is reported by itself.
 * - 2026-12-10 (the audit's D7, D4): the card's Add also takes a page whose own address no pattern names but whose
 *   TailorIT address does (addPostingOf): Taleo's sign-in that carries the job's apply link, an iCIMS posting's
 *   /profile, an Oracle /jobs/preview/<id>, UKG Pro's account page that carries the opportunity, Avature's and isolved
 *   Hire's application steps once TailorIT's patterns name them, or whose TailorIT address the contract reads with a
 *   first canonical address a pattern names (SmartRecruiters' one-click /oneclick-ui/company/<co>/job/<id>, named
 *   /<co>/<id>). Add sends that cut address, never the page's own.
 */
import { tailoritAddressOf } from '../adapters/tailorit-address';
import { parseAtsUrl } from '../contract/tailorit';
import { postingPatternAddress, postingPatternOf, type PostingPattern } from '../contract/tailorit-extension';

/** A posting the patterns name: the pattern, and the page's address cut to it. */
export interface PatternPosting {
  readonly address: string;
  readonly pattern: PostingPattern;
}

/** The posting a page's address names by TailorIT's posting patterns (module header), or null when none names it. */
export function postingAddressOf(url: string): PatternPosting | null {
  const pattern = postingPatternOf(url);
  if (pattern === null) return null;
  const address = postingPatternAddress(url, pattern);
  return address === null ? null : { address, pattern };
}

/** 2026-12-10 (the audit's D7, D4): the posting the card's Add names a page by: the page's own address on a pattern's
 *  match (postingAddressOf), else its TailorIT address (tailoritAddressOf) on one, else the contract's first canonical
 *  address of that TailorIT address (parseAtsUrl) on one; null when none names a posting. */
export function addPostingOf(url: string): PatternPosting | null {
  const own = postingAddressOf(url);
  if (own !== null) return own;
  const named = tailoritAddressOf(url);
  const first = parseAtsUrl(named)?.canonical[0];
  return postingAddressOf(named) ?? (first === undefined ? null : postingAddressOf(first));
}

/** The address the card's Add names a page by: the posting addPostingOf names (2026-12-10, the audit's D7: before, the
 *  page's own address's alone, postingAddressOf), else tailoritAddressOf's, as before v3.9.1. */
export function addAddressOf(url: string): string {
  return addPostingOf(url)?.address ?? tailoritAddressOf(url);
}
