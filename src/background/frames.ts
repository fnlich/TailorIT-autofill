/*
 * The frames that announced themselves, per tab, in storage.session (memory only, gone when the browser restarts).
 * The panel's Fill starts every registered frame that has a form. An entry keeps the frame's origin and platform,
 * never its full address: page URLs stay out of storage.
 *
 * Frames come and go without a word: when a top frame loads another page, the subframes of the old one vanish. So
 * whenever a frame says hello from a document the registry has not seen, the worker asks each of the tab's other
 * frames, at its own {frameId, documentId}, whether that document is still there (`frame/ping`), and forgets only those
 * in which nothing receives, twice, a grace period apart. It never goes by arrival order: a subframe of the new page
 * can say hello, and report, before its top frame does, and it answers, so it stays. A panel that reads or starts to
 * follow a tab asks the same of all its frames, because a page with none of our frames says no hello at all.
 * The snapshot build of 2026-11-06 (core-x; docs/ARCHITECTURE.md, the snapshot build of 2026-11-06): an entry also says whether the top frame is a
 * company's wrapper (`wraps`) and a subframe claims its application (`claimed`: claimFrameOf), and, for a document whose
 * address names no job, the application the tab's chain gave it (`chained`, background/chain.ts) with that application's
 * canonical posting address (`chainUrl`, the one TailorIT is asked with for it), never the page's own address.
 */
import { applicationOf } from '../adapters';
import { matchesSiteUrl } from '../adapters/site'; // v3.9 X2
import { boardPostingAddress } from '../adapters/site/board-posting'; // v3.9 X2
import { ownPostingAddress, patternPostingAddress } from '../adapters/site/own-posting'; // 2026-12-10
import { parseAtsUrl } from '../contract/tailorit';
import type { Platform } from '../core/enums';
import { sha256Hex } from '../core/text/sha256'; // v3.9 FIX-EXT (ext-M1)
import type { EntryRefusal, PageState, SignInWall, WallWaits } from '../messaging/schemas';
import type { StorageArea, WorkerPlatform } from '../platform/types';
import { platformOfUrl } from '../shared/hosts';
import { log } from '../shared/log';
import type { Timers } from './timers';

export interface FrameEntry {
  tabId: number;
  frameId: number;
  documentId: string | null;
  origin: string;
  platform: Platform | null;
  isTop: boolean;
  hasForm: boolean;
  registeredAt: number;
  /** How many times a single-page application changed the frame's address within this document, as its hello said
   *  (v2; absent: none). A count, never an address. */
  nav?: number;
  /** v3 Phase 3: the frame's form asks for a cover letter (its hello said so; absent: it does not). */
  letter?: true;
  /** v3 Phase 3b: the tab's top frame shows, with no form, a posting a platform's parser reads (the worker's own reading
   *  of the frame's address at its hello, never the frame's word): its card shows in the side panel. */
  posting?: true;
  /** 2026-12-16 (the owner: "currently job summary is not appeared during the applying ... You should consider that
   *  user can reload the page, so you should recognize the link, not progress"): the tab's top frame shows, with no
   *  form, an address its platform's parser reads as one application's own page (a sign-in or account step, a step
   *  between: Workday's /apply/applyManually behind its sign-in, its /login?redirect=, iCIMS's /login, Taleo's login),
   *  which TailorIT reads (applicationAddress: the worker's own reading of the address at the hello, never the frame's
   *  word or the steps the tab went through): its card shows as a posting page's does. A page whose address names no
   *  job (Workday's bare /login) has none. */
  application?: true;
  /** The v3 Phase 4 review: the tab's top frame shows, with no form, the platform's page after submitting (Lever's
   *  /thanks, Greenhouse's /confirmation): its card is the one POST /applied answered, never looked up. */
  confirmation?: true;
  /** The review (M2): the application the frame's address belongs to, as the worker's parser reads it at the hello (a
   *  hash, never the address): the job chosen and "Apply without resume" follow it. */
  applicationKey?: string;
  // ── snapshot build 2026-11-06 (core-x, items 3, 7 and 14) ──
  /** The top frame is a company's wrapper that draws the application in a frame of its own (its hello said so). */
  wraps?: true;
  /** A subframe whose adapter claims the tab's application (its hello said so; claimFrameOf checks it). */
  claimed?: true;
  /** 2026-12-10 (password FX4): the claim is of an application embedded on another origin's page (a company's own
   *  site framing its iCIMS portal), which the worker takes only where the top frame holds no ATS application. */
  embedded?: true;
  /** The frame's document took its application from the tab's chain (background/chain.ts): its key is that one, and
   *  `chainUrl` the application's canonical address, the one TailorIT is asked with for it (never the page's own); a
   *  subframe's names the frame that framed it (`chainedFrom`). */
  chained?: true;
  chainUrl?: string;
  chainedFrom?: number;
  // ── v4 run (docs/SPEC-AMENDMENTS.md §13) ──
  /** The account wall the frame shows now, as its frame/wall said (a top or claim frame's; absent: none). Kept while
   *  the same document says hello again. */
  wall?: SignInWall;
  /** The frame shows a choice of how to apply its adapter answers with a declared entry (frame/wall's `choice`). */
  choice?: true;
  /** s2 profile (P1): what the frame's page waits for while no run holds it (frame/wall's `waits`). */
  waits?: WallWaits;
  /** v5 p2-fill: the frame shows a posting with no form whose adapter offers its own Apply (frame/wall's `entry`). */
  entry?: true;
  /** v5 p2-fill review (L5): the frame's last Autofill could not press that Apply (frame/wall's `entryRefused`), while
   *  no wall or choice shows. Not kept by a hello. */
  entryRefused?: true;
  // ── jr6 apply F3a (APPLYPLAN §5 F3a item 4) ──
  /** The frame is pressing the site's own Apply or waiting for what the press brings (frame/wall's `entering`), a wall
   *  or a choice its press drew in this document included (the line P review, revA-3 and P-B3: its sign-in step, the
   *  choice it waits past, so the panel's Cancel reaches it there too). Kept while the same document says hello again
   *  with no form, as `entry` is. */
  entering?: true;
  /** Why its last entry was refused (frame/wall's `refusal`), beside `entryRefused` alone. Not kept by a hello. */
  refusal?: EntryRefusal;
  /** The frame's document said `entry` once (apply-b-new-2: ADP's job details, an application address with no form):
   *  its top frame is the tab's card frame while it shows no form, through the consent and the guest view drawn in
   *  place at the same address. Kept by setWall, and by a hello of the same document at the same address. */
  entrySaid?: true;
  // ── jr7 AUTO-7 (ICIMS7-11, FIX7PLAN D-6 and §6.4 item 20) ──
  /** The top frame's posting address its adapter gives TailorIT in place of the page's own (a Jibe page's iCIMS
   *  posting), as the worker's own check took it (checkedTailoritAddress): TailorIT is asked with it (lookup, Add job).
   *  Kept for the document it was said in. */
  tailoritUrl?: string;
  // ── end jr7 AUTO-7 ──
}

const keyOf = (tabId: number, frameId: number) => `frames:${tabId}:${frameId}`;

// ── jr7 AUTO-7 (ICIMS7-11, D-6; FIX7PLAN §6.4 item 20) ──
/** The address a Jibe page's adapter names for TailorIT (`candidate`, frame/hello's tailoritAddress), checked again
 *  here against the page's own address as Chrome gives it (`pageUrl`): only on a Jibe posting page, an https iCIMS
 *  posting or application page of the same numeric job id, with no credentials, no query and no fragment (built from
 *  parts, never a link's query). v3.9 X2 (TailorIT's v3.9 plan): on a company's own page (the site's: no ATS host), the
 *  posting of the Greenhouse or Ashby board it embeds, in the one form adapters/site/board-posting.ts allows (the
 *  contract's first canonical address of a posting that names its board: no query, so never an embed's token or
 *  validityToken), as the site adapter read it from the page's frame or loader (adapters/site/embedded-board.ts).
 *  Anything else: null (the page's own address is given). */
export function checkedTailoritAddress(pageUrl: string, candidate: string): string | null {
  let page: URL;
  let named: URL;
  try {
    page = new URL(pageUrl);
    named = new URL(candidate);
  } catch {
    return null;
  }
  // v3.9 X2: a company's own page names its embedded board's posting (its own posting is read here, ownPostingOfPage).
  if (platformOfUrl(page.href) === null && matchesSiteUrl(page)) return boardPostingAddress(named.href);
  if (platformOfUrl(page.href) !== 'jibe') return null;
  if (named.protocol !== 'https:' || named.username !== '' || named.password !== '' || named.search !== ''
    || named.hash !== '') return null;
  const ref = applicationOf(named);
  if (ref === null || ref.platform !== 'icims' || (ref.page !== 'posting' && ref.page !== 'application')) return null;
  const jobOf = (url: URL) => /^\/jobs\/(\d{1,12})(?:\/|$)/.exec(url.pathname)?.[1] ?? null;
  const id = jobOf(page);
  return id !== null && id === jobOf(named) ? named.href : null;
}
// ── end jr7 AUTO-7 ──

/** 2026-12-11 (the content script's budget): a company page's own posting (adapters/site/own-posting.ts
 *  ownPostingAddress: one of a platform TailorIT reads whose pages are company pages to the extension), read here off
 *  the top frame's own address as Chrome gives it, for a hello that names TailorIT nothing (frame/hello's
 *  tailoritAddress): only on a page no applicant-tracking adapter matches and the site adapter does. Before, the site
 *  adapter named it in the hello, which put TailorIT's whole address reader (contract parseAtsUrl, about 25 KB) in every
 *  content script. The hello's answer says so (`named`), so the content script relays the page's job card. */
export function ownPostingOfPage(pageUrl: string): string | null {
  let page: URL;
  try {
    page = new URL(pageUrl);
  } catch {
    return null;
  }
  return platformOfUrl(page.href) === null && matchesSiteUrl(page) ? ownPostingAddress(page.href) : null;
}

/** The application a chain gave a frame's document (background/chain.ts): its key, its canonical address and the frame
 *  that framed it (a subframe's). */
export interface FrameChain {
  applicationKey: string;
  url: string;
  parentFrameId?: number;
}

/** Records a frame. One key per frame, so frames of one tab registering at once never overwrite each other. */
export async function registerFrame(
  session: StorageArea,
  frame: { tabId: number; frameId: number; documentId: string | undefined; url: string; isTop: boolean; hasForm: boolean;
    nav?: number; letter?: true; keepKey?: string; wraps?: true; claimed?: true; embedded?: true; chain?: FrameChain;
    /** jr7 AUTO-7 (ICIMS7-11): the checked address TailorIT is asked with for a top frame's posting. */
    tailoritUrl?: string;
    /** v4: the same document's wall and choice, kept from its entry (frame/wall); s2 profile, what it waits for;
     *  v5 p2-fill, its posting's own Apply; jr6 apply F3a, its press under way and the entry it said. */
    wall?: SignInWall; choice?: true; waits?: WallWaits; entry?: true; entering?: true; entrySaid?: true },
  now: number,
): Promise<FrameEntry> {
  const entry: FrameEntry = {
    tabId: frame.tabId,
    frameId: frame.frameId,
    documentId: frame.documentId ?? null,
    origin: new URL(frame.url).origin,
    // v3 Phase 8: a company's own page the worker injected is the site's.
    platform: platformOfUrl(frame.url) ?? siteOf(frame.url),
    isTop: frame.isTop,
    hasForm: frame.hasForm,
    registeredAt: now,
    ...(frame.nav === undefined || frame.nav === 0 ? {} : { nav: frame.nav }),
    ...(frame.letter === true && frame.hasForm ? { letter: true as const } : {}),
    ...(!frame.hasForm && frame.frameId === 0 && postingAddress(frame.url, frame.tailoritUrl) // jr7 AUTO-7
      ? { posting: true as const } : {}),
    // 2026-12-16: an application's own page with no form, by its address alone (so a reload reads it again).
    ...(!frame.hasForm && frame.frameId === 0 && applicationAddress(frame.url, frame.tailoritUrl)
      ? { application: true as const } : {}),
    // core-x, item 3: the frame that claims a wrapper's application shows its page after submitting as a top frame does.
    ...(!frame.hasForm && (frame.frameId === 0 || frame.claimed === true) && confirmationAddress(frame.url)
      ? { confirmation: true as const } : {}),
    ...applicationKeyOf(frame.url, frame.keepKey),
    ...(frame.wraps === true && frame.frameId === 0 ? { wraps: true as const } : {}),
    ...(frame.claimed === true && frame.frameId !== 0 ? { claimed: true as const } : {}),
    ...(frame.claimed === true && frame.embedded === true && frame.frameId !== 0 ? { embedded: true as const } : {}),
    // core-x, items 7 and 14: a chain's application, in place of the address's own.
    ...(frame.chain === undefined ? {} : { applicationKey: frame.chain.applicationKey, chained: true as const,
      chainUrl: frame.chain.url, ...(frame.chain.parentFrameId === undefined ? {}
        : { chainedFrom: frame.chain.parentFrameId }) }),
    ...(frame.wall === undefined ? {} : { wall: frame.wall }),
    ...(frame.choice === true ? { choice: true as const } : {}),
    ...(frame.waits === undefined ? {} : { waits: frame.waits }),
    ...(frame.entry === true ? { entry: true as const } : {}),
    // jr6 apply F3a.
    ...(frame.entering === true ? { entering: true as const } : {}),
    ...(frame.entrySaid === true ? { entrySaid: true as const } : {}),
    // jr7 AUTO-7 (ICIMS7-11): a top frame's alone.
    ...(frame.tailoritUrl !== undefined && frame.frameId === 0 ? { tailoritUrl: frame.tailoritUrl } : {}),
  };
  await session.set({ [keyOf(frame.tabId, frame.frameId)]: entry });
  return entry;
}

/** v4: a frame's frame/wall: its entry, for the same document, takes the wall and the choice it shows now (none:
 *  gone). Answers the entry as stored, or null when the frame is not registered for that document. */
export async function setWall(session: StorageArea, tabId: number, frameId: number, documentId: string | null,
  shown: { wall: SignInWall | null; choice: boolean; waits?: WallWaits; entry?: boolean; entryRefused?: boolean;
    entering?: boolean; refusal?: EntryRefusal }):
  Promise<FrameEntry | null> {
  const held = await frameEntry(session, tabId, frameId);
  if (held === null || held.documentId !== documentId) return null;
  const { wall: _wall, choice: _choice, waits: _waits, entry: _entry, entryRefused: _refused, entering: _entering,
    refusal: _refusal, ...rest } = held;
  const open = shown.wall === null && !shown.choice;
  const refused = shown.entryRefused === true && open;
  const entry: FrameEntry = { ...rest, ...(shown.wall === null ? {} : { wall: shown.wall }),
    ...(shown.choice ? { choice: true as const } : {}), ...(shown.waits === undefined ? {} : { waits: shown.waits }),
    // v5 p2-fill: a posting's own Apply, offered while no wall or choice shows.
    ...(shown.entry === true && open ? { entry: true as const } : {}),
    // v5 p2-fill review (L5): its refusal, likewise.
    ...(refused ? { entryRefused: true as const } : {}),
    // jr6 apply F3a: its press under way, whatever shows (the line P review, revA-3 and P-B3: a wall or a choice its
    // press drew in this document is still its entry, and the panel's Cancel must reach it); why it was refused, beside
    // the refusal alone; the entry it said, kept for the document's life (the card frame, apply-b-new-2).
    ...(shown.entering === true ? { entering: true as const } : {}),
    ...(refused && shown.refusal !== undefined ? { refusal: shown.refusal } : {}),
    ...(shown.entry === true && open ? { entrySaid: true as const } : {}) };
  await session.set({ [keyOf(tabId, frameId)]: entry });
  return entry;
}

/** v4: the frame whose wall the tab's page state shows (PageState.wall), and whose wall or choice Sign up & Autofill
 *  acts at: the tab's claim frame (claimFrameOf), else its top frame. */
export function wallFrameOf(frames: readonly FrameEntry[]): FrameEntry | null {
  return claimFrameOf(frames) ?? frames.find((frame) => frame.frameId === 0) ?? null;
}

/** v4: the wall the tab's application frame shows now (wallFrameOf), for PageState.wall; and (the v4 review, behaviour
 *  M4) on a page with no form, the choice of how to apply it shows (its frame/wall's `choice`), for PageState.choice:
 *  the side panel then offers Autofill there, a posting page included (Workday's /apply, which its parser reads as a
 *  posting). Each goes with the frame/wall that cleared it, or with its document. */
function wallOf(frames: readonly FrameEntry[], noForm: boolean): { wall?: SignInWall; choice?: true;
  waits?: WallWaits; entry?: true; entryRefused?: true; entering?: true; refusal?: EntryRefusal } {
  const frame = wallFrameOf(frames);
  return { ...(frame?.wall === undefined ? {} : { wall: frame.wall }),
    ...(noForm && frame?.choice === true ? { choice: true as const } : {}),
    // v5 p2-fill: a posting with no form whose adapter offers its own Apply: the panel's Autofill presses it.
    ...(noForm && frame?.entry === true ? { entry: true as const } : {}),
    // v5 p2-fill review (L5): its last press refused: the panel says why (jr6 apply F3a: with its reason).
    ...(noForm && frame?.entryRefused === true ? { entryRefused: true as const,
      ...(frame.refusal === undefined ? {} : { refusal: frame.refusal }) } : {}),
    // jr6 apply F3a: its press under way: the panel's Autofill shows its spinner, and its Cancel; the line P review
    // (revA-3, P-B3): beside a wall or a choice its press drew too (the wall's Sign Up & Autofill spins meanwhile).
    ...(noForm && frame?.entering === true ? { entering: true as const } : {}),
    // s2 profile (P1): a page with no form whose wall's toast stands.
    ...(noForm && frame?.waits !== undefined ? { waits: frame.waits } : {}) };
}

/** The chain an entry holds, as registerFrame takes it again (the same document's next hello keeps it). */
export function chainOf(entry: FrameEntry): FrameChain | undefined {
  if (entry.chained !== true || entry.applicationKey === undefined || entry.chainUrl === undefined) return undefined;
  return { applicationKey: entry.applicationKey, url: entry.chainUrl,
    ...(entry.chainedFrom === undefined ? {} : { parentFrameId: entry.chainedFrom }) };
}

/**
 * The snapshot build of 2026-11-06 (core-x, item 3): the frame whose adapter claims the tab's application, where the
 * agent's presses, Next and Submit, the success read and Sign-in Auto act. The tab's top frame, when it holds an
 * application and draws it itself; when it is a company's wrapper drawing it in a frame of its own (its hello's `wraps`:
 * iCIMS's iframe#icims_content_iframe), the one subframe whose hello says it claims it (`claimed`: directly below the
 * wrapper, on its origin), on the wrapper's origin and at the wrapper's application. Null when there is none, or more
 * than one (if unsure, none).
 * jr6 SHELL-B (F3a.md's open issue; the apply audit's AP-2 race, SP\jr6\audit\apply-a.md): a wrapper that reloads (iCIMS's
 * top moving to /login after Apply, with a fresh frame below it) leaves its old claimed frame registered until the
 * sweep forgets it (FRAME_PROBE_GRACE_MS); a new claimed frame that says hello before then made two, and the claim none,
 * so the gate's run never started. Of several claimed frames, the one that holds a form wins where it is the only one
 * (the old frame showed the posting, which holds none); each is still on the wrapper's origin (so of its family), at its
 * application and no chain page. Several holding a form, or none: unsure, none, as before.
 */
export function claimFrameOf(frames: readonly FrameEntry[]): FrameEntry | null {
  const top = frames.find((frame) => frame.frameId === 0) ?? null;
  // 2026-12-10 (password FX4): a top frame that holds no ATS application of its own (none of ours, or a company's own
  // page): the one application frame embedded in it (embeddedClaimOf).
  if (top === null || top.applicationKey === undefined || (top.platform === 'site' && !top.hasForm)) {
    return embeddedClaimOf(frames);
  }
  if (top.wraps !== true) return top;
  const claimed = frames.filter((frame) => frame.frameId !== 0 && frame.claimed === true && frame.origin === top.origin
    && frame.applicationKey === top.applicationKey && frame.chained !== true);
  if (claimed.length === 1) return claimed[0]!;
  const holding = claimed.filter((frame) => frame.hasForm); // jr6 SHELL-B
  return holding.length === 1 ? holding[0]! : null; // jr6 SHELL-B
}

/**
 * 2026-12-10 (password FX4, iCIMS RC9): the frame that draws an application embedded on a company's own page of another
 * origin (its hello said `claimed` and `embedded`: content/chain-frame.ts claimsEmbeddedApplication), where the tab's top
 * frame holds no ATS application (claimFrameOf decides that): the one such frame, of an ATS platform (never a
 * company's own page), at an application of its own, no chain page, showing a form or a wall. None, or two or more:
 * unsure, none. Every guard of what it may do stays its own: Sign-in Auto's https, its covered host and path, its form
 * posting to its own origin (background/sign-in.ts, content/sign-in.ts).
 */
function embeddedClaimOf(frames: readonly FrameEntry[]): FrameEntry | null {
  const embedded = frames.filter((frame) => frame.frameId !== 0 && frame.claimed === true && frame.embedded === true
    && frame.platform !== null && frame.platform !== 'site' && frame.applicationKey !== undefined
    && frame.chained !== true && (frame.hasForm || frame.wall !== undefined));
  return embedded.length === 1 ? embedded[0]! : null;
}

/** core-x, items 3 and 7: the frames the agent may act in for the tab's application: its claim frame, and a chain
 *  subframe the claim frame framed (iCIMS's IForm frame) at the same application. */
export function agentFramesOf(frames: readonly FrameEntry[]): FrameEntry[] {
  const claim = claimFrameOf(frames);
  if (claim === null) return [];
  return [claim, ...frames.filter((frame) => frame.chained === true && frame.chainedFrom === claim.frameId
    && frame.applicationKey === claim.applicationKey)];
}

/** The site platform of a company's own page (v3 Phase 8: applicationOf's `site` application), else null. */
function siteOf(url: string): Platform | null {
  try {
    return applicationOf(new URL(url))?.platform === 'site' ? 'site' : null;
  } catch {
    return null;
  }
}

/** Every registered frame of a tab. */
export async function framesOfTab(session: StorageArea, tabId: number): Promise<FrameEntry[]> {
  return Object.values(await session.getMany(`frames:${tabId}:`)) as FrameEntry[];
}

/** Whether an address shows a posting with no form that a platform's own parser reads (v3 Phase 3b): Lever's and
 *  Ashby's overviews, as the adapter's parser and TailorIT's parseAtsUrl both read them (the lookup on load's own rule,
 *  job-cards.ts recognisedPosting), and since TailorIT's API 5 Workday's, iCIMS's, Taleo's, SuccessFactors' and
 *  Oracle's; since its API 6 (contract6) those of the new ATSs that have one, and SmartRecruiters' (Jobvite's,
 *  Rippling's, Breezy's, Pinpoint's, UltiPro's and SmartRecruiters' postings). A posting TailorIT's parseAtsUrl does
 *  not read (a platform ahead of its contract) is no card frame here: the card reads through its form frame. v3.9 X2:
 *  and a company's own page naming the posting of the board it embeds (`tailoritUrl`, as checkedTailoritAddress took
 *  it), so its card and Add read that posting until the board's own frame shows its form (formFrameOf comes first).
 *  2026-12-10 (the audit's G-POSTING-FLAG, G-POST-OVERVIEW and D2): a posting whose own address TailorIT's parseAtsUrl
 *  does not read is one too where it reads the posting's application (its parser's applicationUrl, the address the
 *  card's lookup names it by: tailoritAddressOf): Paycor's JobIntroduction, Pinpoint's postings in another locale or
 *  none, HiBob's and ClearCompany's own posting pages, Workday's view of a posting from a search's list. 2026-12-10
 *  (the audit's D7-zoho-in-applicantpro): and a company page naming nothing whose own address TailorIT's posting
 *  patterns name as Zoho Recruit's or iSolved Hire's (adapters/site/own-posting.ts patternPostingAddress): its
 *  parseAtsUrl reads none on zohorecruit.in, .com.au and applicantpro.com. */
export function postingAddress(url: string, tailoritUrl?: string): boolean {
  try {
    const ref = applicationOf(new URL(url));
    // v3.9 X2: a company page's embedded board posting; 2026-12-10 (D7), or, naming none, its own by the patterns.
    if (ref?.platform === 'site') {
      return tailoritUrl === undefined ? patternPostingAddress(url) !== null : parseAtsUrl(tailoritUrl) !== null;
    }
    // jr7 AUTO-7 (ICIMS7-11, D-6): a Jibe posting is TailorIT's by the iCIMS address the worker checked for it.
    // 2026-12-10 (G-POSTING-FLAG): naming none, by its application where TailorIT reads not the page's own address.
    return ref !== null && ref.page === 'posting' && (parseAtsUrl(tailoritUrl ?? url) !== null
      || (tailoritUrl === undefined && parseAtsUrl(ref.applicationUrl) !== null));
  } catch {
    return false;
  }
}

/** 2026-12-16 (the owner: "you should recognize the link, not progress"): whether a top frame's address, with no form,
 *  is one application's own page TailorIT reads, so its card shows (FrameEntry.application): its platform's parser
 *  reads it as an application's (adapters/index.ts applicationOf, page 'application': a sign-in or account step, a step
 *  between), never a company's own page (a posting it names is postingAddress's), and TailorIT's parseAtsUrl reads the
 *  address, or the address the card's lookup names the application by (its parser's applicationUrl, tailoritAddressOf:
 *  Workday's /login?redirect= carries the posting's own /apply address). An address that names no job (Workday's bare
 *  /login, UKG Pro's sign-in host, Oracle's my-profile sign-in) is none: its parser reads no application there. Read
 *  off the address alone, so a reload of the page shows the same card. */
export function applicationAddress(url: string, tailoritUrl?: string): boolean {
  try {
    const ref = applicationOf(new URL(url));
    return ref !== null && ref.platform !== 'site' && ref.page === 'application'
      && (parseAtsUrl(tailoritUrl ?? url) !== null || (tailoritUrl === undefined && parseAtsUrl(ref.applicationUrl) !== null));
  } catch {
    return false;
  }
}

/** Whether an address is a platform's page after submitting (the review): Lever's /thanks, Greenhouse's
 *  /confirmation, as the adapters' parsers read them. */
export function confirmationAddress(url: string): boolean {
  try {
    return applicationOf(new URL(url))?.page === 'confirmation';
  } catch {
    return false;
  }
}

/** The application key of an address (a hash), when a parser reads it; else `kept` (the same document's last one). */
function applicationKeyOf(url: string, kept?: string): { applicationKey?: string } {
  try {
    const ref = applicationOf(new URL(url));
    if (ref !== null) return { applicationKey: ref.applicationKey };
  } catch {
    // Not an address: the key the document had stands.
  }
  return kept === undefined ? {} : { applicationKey: kept };
}

/** The frame a tab's job card reads through (v3 Phase 3b): its form frame, else its top frame on a recognised posting
 *  page with no form, else (the review) its top frame on the platform's page after submitting, else (jr6 apply F3a,
 *  apply-b-new-2) its top frame with no form whose document said its adapter offers the site's own Apply (ADP's job
 *  details, at an application address), else (2026-12-16) its top frame on an application's own page with no form (a
 *  sign-in or account step: FrameEntry.application). */
export function cardFrameOf(frames: readonly FrameEntry[]): FrameEntry | null {
  return formFrameOf(frames) ?? frames.find((frame) => frame.frameId === 0 && frame.posting === true)
    ?? frames.find((frame) => frame.frameId === 0 && frame.confirmation === true)
    ?? frames.find((frame) => frame.frameId === 0 && !frame.hasForm && frame.entrySaid === true
      && frame.applicationKey !== undefined)
    ?? frames.find((frame) => frame.frameId === 0 && frame.application === true) ?? null;
}

/** The frame a tab's form is in (v2): its lowest registered frame with a form, or null. */
export function formFrameOf(frames: readonly FrameEntry[]): FrameEntry | null {
  return frames.filter((frame) => frame.hasForm).sort((a, b) => a.frameId - b.frameId)[0] ?? null;
}

/** The navigation count a frame's hello gave (0: none). */
export const navOf = (frame: Pick<FrameEntry, 'nav'>): number => frame.nav ?? 0;

/** The page state's key of the frame a tab's card reads through (pageOfTab): its frame, its document and its moves
 *  within the document, and (v3.9 FIX-EXT, ext-M1) the posting it names TailorIT (its tailoritUrl, by the first 8 hex
 *  digits of its SHA-256: never the address), so the side panel reads the card again when the same document names
 *  another posting without moving (a company page's embedded board shown at another posting). */
function frameKeyOf(frame: FrameEntry): string {
  const document = (frame.documentId ?? `at-${frame.registeredAt}`).slice(0, 96);
  const nav = navOf(frame);
  const named = frame.tailoritUrl === undefined ? '' : `~${sha256Hex(frame.tailoritUrl).slice(0, 8)}`;
  return `${frame.frameId}:${document}${nav === 0 ? '' : `#${nav}`}${named}`.slice(0, 120);
}

/**
 * What a tab's page holds (v2), from the registry alone, never an address: 'form' with the form frame's platform and a
 * key that changes when that frame shows another document, or when a single-page application moved it to another
 * address within its document (its navigation count); else 'no-form' when a frame of ours is there (a posting page),
 * else 'none'.
 */
export async function pageOfTab(session: StorageArea, tabId: number): Promise<PageState> {
  const frames = await framesOfTab(session, tabId);
  const form = formFrameOf(frames);
  if (form === null) {
    // A recognised posting page (v3 Phase 3b): its card shows, read for its document. 2026-12-16: an application's own
    // page with no form too (a sign-in step), said as one, so the panel draws no posting's strip there; a page that
    // said its adapter offers the site's own Apply (ADP's job details at an application address) stays a posting's.
    const posting = cardFrameOf(frames);
    if (posting !== null) {
      return { support: 'no-form', platform: posting.platform,
        ...(posting.confirmation === true ? { confirmation: true as const }
          : posting.application === true && posting.entrySaid !== true ? { application: true as const }
          : { posting: true as const }),
        formKey: frameKeyOf(posting), ...wallOf(frames, true) };
    }
    return { support: frames.length > 0 ? 'no-form' : 'none', platform: null, formKey: null, ...wallOf(frames, true) };
  }
  return { support: 'form', platform: form.platform,
    formKey: frameKeyOf(form),
    ...(frames.some((frame) => frame.hasForm && frame.letter === true) ? { letter: true } : {}), ...wallOf(frames, false) };
}

/** One registered frame, or null. */
export async function frameEntry(session: StorageArea, tabId: number, frameId: number): Promise<FrameEntry | null> {
  return ((await session.get(keyOf(tabId, frameId))) as FrameEntry | undefined) ?? null;
}

/** Forgets some frames of a tab. */
export async function forgetFrames(session: StorageArea, tabId: number, frameIds: readonly number[]): Promise<void> {
  if (frameIds.length > 0) await session.remove(frameIds.map((frameId) => keyOf(tabId, frameId)));
}

/** Forgets a closed tab's frames. */
export async function forgetTab(session: StorageArea, tabId: number): Promise<void> {
  await session.remove(Object.keys(await session.getMany(`frames:${tabId}:`)));
}

/** How long a frame in which nothing received a probe has before it is asked again, and then forgotten: its content
 *  script may be a moment from listening. */
export const FRAME_PROBE_GRACE_MS = 1000;
/** How long one probe waits for an answer. A frame that neither answers nor is refused in time is kept. */
export const FRAME_PROBE_TIMEOUT_MS = 2000;

/** Where a message reaches one registered frame's own document. */
export const frameTarget = (frame: FrameEntry) =>
  frame.documentId === null ? { frameId: frame.frameId } : { frameId: frame.frameId, documentId: frame.documentId };

export interface FrameSweepDeps {
  session: StorageArea;
  tabs: Pick<WorkerPlatform['tabs'], 'sendToFrame'>;
  timers: Timers;
  /** Runs a task under the tab's lock, the one frame/hello registers under, so a frame that registers anew is never
   *  forgotten in its place. */
  lock<T>(tabId: number, task: () => Promise<T>): Promise<T>;
  /** Forgets a frame whose document is gone: its registry entry, and that document's report and runs (another of the
   *  frame's documents, one restored from the back/forward cache that said no hello, keeps its own). Called under the
   *  lock. */
  forget(tabId: number, frameId: number, documentId: string | null): Promise<void>;
}

/** Sweeps a tab: probes its frames (all of them, or all but `exceptFrameId`: the one that just said hello) and
 *  forgets those whose documents are gone. */
export function createFrameSweep(deps: FrameSweepDeps): (tabId: number, exceptFrameId?: number) => Promise<void> {
  /** Whether anything still receives in the frame's document. A frame that answers (an error answer included) or
   *  whose listener gave no answer is there; so is one that has not answered when the probe gives up. */
  function probe(tabId: number, frame: FrameEntry): Promise<'there' | 'gone'> {
    return new Promise((resolve) => {
      const cancel = deps.timers.after(FRAME_PROBE_TIMEOUT_MS, () => resolve('there'));
      deps.tabs.sendToFrame(tabId, { v: 1, type: 'frame/ping' }, frameTarget(frame)).then(
        () => {
          cancel();
          resolve('there');
        },
        (failure: unknown) => {
          cancel();
          resolve(failure === 'gone' ? 'gone' : 'there');
        },
      );
    });
  }

  async function goneOf(tabId: number, frames: FrameEntry[]): Promise<FrameEntry[]> {
    const answers = await Promise.all(frames.map(async (frame) => ({ frame, state: await probe(tabId, frame) })));
    return answers.filter((answer) => answer.state === 'gone').map((answer) => answer.frame);
  }

  return async (tabId, exceptFrameId) => {
    const others = (await framesOfTab(deps.session, tabId)).filter((frame) => frame.frameId !== exceptFrameId);
    const silent = await goneOf(tabId, others);
    if (silent.length === 0) return;
    await new Promise<void>((resolve) => deps.timers.after(FRAME_PROBE_GRACE_MS, resolve));
    const gone = await goneOf(tabId, silent);
    for (const frame of gone) {
      await deps.lock(tabId, async () => {
        // Only the document that was asked: a frame that has since said hello from another one stays.
        const current = await frameEntry(deps.session, tabId, frame.frameId);
        if (current === null || current.documentId !== frame.documentId) return;
        await deps.forget(tabId, frame.frameId, frame.documentId);
        log('frame.forgotten', { frameId: frame.frameId });
      });
    }
  };
}
