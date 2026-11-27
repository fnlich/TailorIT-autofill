/*
 * v3.9 X1-X2 (TailorIT's v3.9 plan, the owner's request of 2026-11-27: "extension should report embedded link (not full
 * career link) to server"): the one form of an embedded job board's posting address a company's own page may name
 * TailorIT by, read without the DOM: the worker checks the address the content script built (./embedded-board.ts, which
 * does not bundle the contract's parser; its tests hold every address it writes to this) against it again
 * (background/frames.ts checkedTailoritAddress): a Greenhouse or Ashby posting that the contract's parseAtsUrl reads with
 * its board, written exactly as its first canonical address
 * (https://job-boards[.eu].greenhouse.io/<board>/jobs/<id>, https://jobs.ashbyhq.com/<board>/<uuid>): https on the
 * default port, no user name or password, no query (an embed's token, validityToken or jr_id) and no fragment. It is the
 * address adapters/ats-address.ts atsAddressOf names the board's own frame by, so TailorIT finds one job either way.
 */
import { parseAtsUrl } from '../../contract/tailorit/lookup';

/** The address itself when it is an embedded board's posting in its canonical form (module header), else null. */
export function boardPostingAddress(address: string): string | null {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.port !== '' || url.username !== '' || url.password !== '' || url.search !== ''
    || url.hash !== '') return null;
  const parsed = parseAtsUrl(url.href);
  if (parsed === null || (parsed.kind !== 'greenhouse' && parsed.kind !== 'ashby') || parsed.board === null) return null;
  const first = parsed.canonical[0];
  if (first === undefined) return null;
  try {
    return new URL(first).href === url.href ? url.href : null;
  } catch {
    return null;
  }
}
