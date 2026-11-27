/*
 * v3.9 X1-X2 (the owner's request of 2026-11-27: "extension should report embedded link (not full career link) to
 * server"): the embedded board's posting a company page names TailorIT (embedded-board.ts), the site adapter's
 * tailoritAddress, read from the live document: the Greenhouse or Ashby frame the loader draws (its for= and token=,
 * validityToken and jr_id dropped; the EU host kept), else the loader script with the page's ?gh_jid= or ?ashby_jid=;
 * only one board and one posting of it, a frame's winning over the page's query. Made-up companies, boards and ids
 * (the shapes of TailorIT's v3.9 EVIDENCE §A and v3.8.1's live embeds), and the owner's captures of 2026-11-06 already in
 * fixtures/sites. Loader scripts are read in an inert document (DOMParser: nothing loads or runs), frames in a live one
 * (dom/fixture.testkit.ts keeps them off the network).
 */
import { afterEach, describe, expect, it } from 'vitest';
import abclegalHtml from '../../../fixtures/sites/abclegal-greenhouse-embed.html?raw';
import abclegalRoutes from '../../../fixtures/sites/abclegal-greenhouse-embed.routes.json';
import seatgeekHtml from '../../../fixtures/sites/seatgeek-greenhouse-embed.html?raw';
import seatgeekRoutes from '../../../fixtures/sites/seatgeek-greenhouse-embed.routes.json';
import wekaHtml from '../../../fixtures/sites/weka-greenhouse-board.html?raw';
import wekaRoutes from '../../../fixtures/sites/weka-greenhouse-board.routes.json';
import { parseAtsUrl } from '../../contract/tailorit';
import { loadFixture, removeFixtures } from '../../dom/fixture.testkit';
import { boardPostingAddress } from './board-posting';
import { embeddedBoardPostingOf as readPosting } from './embedded-board';
import { siteAdapter } from './index';

const PAGE = 'https://www.brindlewood-labs.example/job/4100000001/';
const GH_LINK = 'https://job-boards.greenhouse.io/brindlewood/jobs/4100000001';
const GH_FRAME = 'https://job-boards.greenhouse.io/embed/job_app?for=brindlewood&token=4100000001';
const GH_LOADER = 'https://boards.greenhouse.io/embed/job_board/js?for=brindlewood';
const UUID = '3f2a9c10-5b7d-4e21-9a08-6c4d2e1f7b35';
const ASHBY_LINK = `https://jobs.ashbyhq.com/orchardvale/${UUID}`;
const ASHBY_LOADER = 'https://jobs.ashbyhq.com/orchardvale/embed?version=2';

/** An inert document of `body` (nothing in it loads or runs). */
const inert = (body: string) => new DOMParser().parseFromString(`<!doctype html><html><body><h1>Careers at Brindlewood Labs</h1>${body}</body></html>`, 'text/html');
const frame = (src: string) => `<iframe id="grnhse_iframe" title="Application" src="${src.replace(/&/g, '&amp;')}"></iframe>`;
const script = (src: string) => `<script src="${src.replace(/&/g, '&amp;')}"></script>`;
const at = (query = '') => new URL(`${PAGE}${query}`);
/** The reader, every address it writes held to the one form the worker takes (board-posting.ts): the contract's first
 *  canonical address of the posting (the reader builds it without the contract's parser). */
function embeddedBoardPostingOf(doc: Document, here: URL): string | null {
  const link = readPosting(doc, here);
  if (link !== null) {
    expect(boardPostingAddress(link), link).toBe(link);
    expect(new URL(parseAtsUrl(link)!.canonical[0]!).href, link).toBe(link);
  }
  return link;
}
const named = (body: string, query = '') => embeddedBoardPostingOf(inert(body), at(query));

afterEach(() => removeFixtures(document));

describe('v3.9 X1: Greenhouse', () => {
  it('names the posting the embed’s frame shows, from its for= and token=, as the board’s own posting link', async () => {
    expect(named(`<div id="grnhse_app">${frame(GH_FRAME)}</div>`)).toBe(GH_LINK);
    // In a live document too (the frame kept off the network), and the site adapter gives it.
    const { doc } = await loadFixture(document, `<!doctype html><div id="grnhse_app">${frame(GH_FRAME)}</div>`);
    expect(embeddedBoardPostingOf(doc, at())).toBe(GH_LINK);
    expect(siteAdapter.tailoritAddress?.(doc, at('?gh_jid=4100000001'))).toBe(GH_LINK);
    // Board names as Greenhouse's for= writes them (any case, _ and -) and Ashby's with a dot or a space.
    expect(named(frame('https://job-boards.greenhouse.io/embed/job_app?for=Brindle_Wood-2&token=4100000001')))
      .toBe('https://job-boards.greenhouse.io/Brindle_Wood-2/jobs/4100000001');
    expect(named(frame('https://job-boards.greenhouse.io/brindlewood/jobs/4100000001'))).toBe(GH_LINK);
    expect(named(frame(`https://jobs.ashbyhq.com/Orchard%20Vale.co/${UUID}?embed=js`)))
      .toBe(`https://jobs.ashbyhq.com/orchard%20vale.co/${UUID}`);
  });

  it('drops the frame’s validityToken, jr_id and every other parameter (the owner’s screenshot’s shape)', () => {
    for (const src of [
      'https://job-boards.greenhouse.io/embed/job_app?for=brindlewood&validityToken=Zm9vYmFyLW1hZGUtdXAtdG9rZW4&token=4100000001',
      'https://job-boards.greenhouse.io/embed/job_app?for=brindlewood&token=4100000001&jr_id=6ae0000000000000000000a1',
      'https://job-boards.greenhouse.io/embed/job_app?for=brindlewood&token=4100000001&t=gh_jid%3D4100000001',
      'https://boards.greenhouse.io/embed/job_app?FOR=brindlewood&Token=4100000001&b=https%3A%2F%2Fwww.brindlewood-labs.example',
    ]) {
      const link = named(frame(src), '?gh_jid=4100000001&gh_src=abc');
      expect(link, src).toBe(GH_LINK);
      expect(link, src).not.toMatch(/token|jr_id|validity|gh_src|\?/i);
    }
  });

  it('keeps the EU host: its frame, and its loader with the page’s gh_jid', () => {
    expect(named(frame('https://job-boards.eu.greenhouse.io/embed/job_app?for=brindlewood&validityToken=x&token=4100000001')))
      .toBe('https://job-boards.eu.greenhouse.io/brindlewood/jobs/4100000001');
    expect(named(script('https://boards.eu.greenhouse.io/embed/job_board/js?for=brindlewood'), '?gh_jid=4100000001'))
      .toBe('https://job-boards.eu.greenhouse.io/brindlewood/jobs/4100000001');
  });

  it('names a loader-only page by the loader’s board and the page’s own gh_jid (the raw company page’s shape)', () => {
    const body = `<div id="grnhse_app"></div>${script(GH_LOADER)}`;
    expect(named(body, '?gh_jid=4100000001')).toBe(GH_LINK);
    // The parameter's name in any case, beside others; the job-boards host's loader too.
    expect(named(body, '?utm_source=x&GH_JID=4100000001')).toBe(GH_LINK);
    expect(named(`<div id="grnhse_app"></div>${script('https://job-boards.greenhouse.io/embed/job_board/js?for=brindlewood')}`,
      '?gh_jid=4100000001')).toBe(GH_LINK);
    // No posting known: none (today's address goes); a gh_jid that is no Greenhouse id: none.
    expect(named(body)).toBeNull();
    expect(named(body, '?gh_jid=abc')).toBeNull();
    // A number in the path names no posting by itself.
    expect(embeddedBoardPostingOf(inert(body), new URL('https://www.brindlewood-labs.example/job/4100000001/'))).toBeNull();
    // #grnhse_app alone names no board.
    expect(named('<div id="grnhse_app"></div>', '?gh_jid=4100000001')).toBeNull();
  });

  it('reads a frame drawn after the page loaded: the page’s gh_jid first, the frame’s token once it is there', async () => {
    // Inert: the loader with the page's gh_jid, then the frame the loader draws, whose token wins.
    const doc = inert(`<div id="grnhse_app"></div>${script(GH_LOADER)}`);
    const here = at('?gh_jid=4100000001');
    expect(embeddedBoardPostingOf(doc, here)).toBe(GH_LINK);
    const later = doc.createElement('iframe');
    later.setAttribute('src', 'https://job-boards.greenhouse.io/embed/job_app?for=brindlewood&token=4100000077');
    doc.getElementById('grnhse_app')!.append(later);
    expect(embeddedBoardPostingOf(doc, here)).toBe('https://job-boards.greenhouse.io/brindlewood/jobs/4100000077');
    // Live: a page that holds no embed yet names none, and names the frame once it is added.
    const live = await loadFixture(document, '<!doctype html><h1>Careers</h1><div id="grnhse_app"></div>');
    expect(embeddedBoardPostingOf(live.doc, at())).toBeNull();
    const added = live.doc.createElement('iframe');
    added.srcdoc = '<!doctype html><title>offline</title>';
    added.src = GH_FRAME;
    live.doc.getElementById('grnhse_app')!.append(added);
    expect(embeddedBoardPostingOf(live.doc, at())).toBe(GH_LINK);
  });

  it('takes the frame’s token over a page gh_jid that disagrees, and a board-list frame’s board with the page’s gh_jid', () => {
    expect(named(`${script(GH_LOADER)}${frame(GH_FRAME)}`, '?gh_jid=4100000999')).toBe(GH_LINK);
    expect(named(frame('https://job-boards.greenhouse.io/embed/job_board?for=brindlewood&b=x'), '?gh_jid=4100000001')).toBe(GH_LINK);
    // A frame naming its posting and no board takes the loader's board.
    expect(named(`${script(GH_LOADER)}${frame('https://job-boards.greenhouse.io/embed/job_app?token=4100000001')}`)).toBe(GH_LINK);
    expect(named(frame('https://job-boards.greenhouse.io/embed/job_app?token=4100000001'))).toBeNull();
  });
});

describe('v3.9 X1: Ashby', () => {
  it('names the posting the embed’s frame shows, its board in lower case, the query dropped', async () => {
    for (const src of [`https://jobs.ashbyhq.com/Orchardvale/${UUID}/application?embed=js`,
      `https://jobs.ashbyhq.com/orchardvale/${UUID.toUpperCase()}?embed=js&utm_source=careers`]) {
      expect(named(`<div id="ashby_embed">${frame(src)}</div>`), src).toBe(ASHBY_LINK);
    }
    const { doc } = await loadFixture(document,
      `<!doctype html><div id="ashby_embed">${frame(`https://jobs.ashbyhq.com/Orchardvale/${UUID}/application?embed=js`)}</div>`);
    expect(siteAdapter.tailoritAddress?.(doc, at(`?ashby_jid=${UUID}`))).toBe(ASHBY_LINK);
  });

  it('names a loader-only page by the loader’s board and the page’s own ashby_jid', () => {
    const body = `<div id="ashby_embed"></div>${script(ASHBY_LOADER)}`;
    expect(named(body, `?ashby_jid=${UUID}`)).toBe(ASHBY_LINK);
    expect(named(`<div id="ashby_embed"></div>${script('https://jobs.ashbyhq.com/orchardvale/embed')}`,
      `?ashby_jid=${UUID.toUpperCase()}`)).toBe(ASHBY_LINK);
    // The board's list in a frame names the board too.
    expect(named(frame('https://jobs.ashbyhq.com/orchardvale/embed?version=2'), `?ashby_jid=${UUID}`)).toBe(ASHBY_LINK);
    expect(named(body)).toBeNull();
    expect(named(body, '?ashby_jid=not-a-uuid')).toBeNull();
    // A Greenhouse id on an Ashby page names nothing.
    expect(named(body, '?gh_jid=4100000001')).toBeNull();
    // The frame's posting wins over the page's ashby_jid.
    expect(named(`${script(ASHBY_LOADER)}${frame(`https://jobs.ashbyhq.com/orchardvale/${UUID}?embed=js`)}`,
      '?ashby_jid=00000000-0000-4000-8000-000000000000')).toBe(ASHBY_LINK);
  });
});

describe('v3.9 X1: only one board and one posting, else today’s address', () => {
  it('names none on a page naming two boards', () => {
    for (const body of [
      `${script(GH_LOADER)}${script('https://boards.greenhouse.io/embed/job_board/js?for=quillmoor')}`,
      `${frame(GH_FRAME)}${script(ASHBY_LOADER)}`,
      `${script(GH_LOADER)}${script(ASHBY_LOADER)}`,
      `${frame(GH_FRAME)}${frame('https://job-boards.greenhouse.io/embed/job_app?for=quillmoor&token=4100000001')}`,
      // The same name on Greenhouse's two regions is two boards.
      `${frame(GH_FRAME)}${script('https://boards.eu.greenhouse.io/embed/job_board/js?for=brindlewood')}`,
    ]) {
      expect(named(body, `?gh_jid=4100000001&ashby_jid=${UUID}`), body).toBeNull();
    }
    // One board named twice (its loader and its frame, the board's case as either writes it) is one.
    expect(named(`${script('https://boards.greenhouse.io/embed/job_board/js?for=Brindlewood')}${frame(GH_FRAME)}`)).toBe(GH_LINK);
  });

  it('names none for two postings of the board, or a posting of the other platform', () => {
    expect(named(`${frame(GH_FRAME)}${frame('https://job-boards.greenhouse.io/embed/job_app?for=brindlewood&token=4100000002')}`))
      .toBeNull();
    // The same posting twice is one.
    expect(named(`${frame(GH_FRAME)}${frame(`${GH_FRAME}&validityToken=x`)}`)).toBe(GH_LINK);
    expect(named(`${script(ASHBY_LOADER)}${frame('https://job-boards.greenhouse.io/embed/job_app?token=4100000001')}`,
      `?ashby_jid=${UUID}`)).toBeNull();
  });

  it('reads no other platform, no http address and no address that does not parse', () => {
    expect(named(frame('https://jobs.lever.co/brindlewood/3f2a9c10-5b7d-4e21-9a08-6c4d2e1f7b35/apply'), '?gh_jid=4100000001')).toBeNull();
    expect(named(frame('http://job-boards.greenhouse.io/embed/job_app?for=brindlewood&token=4100000001'))).toBeNull();
    expect(named(script('http://boards.greenhouse.io/embed/job_board/js?for=brindlewood'), '?gh_jid=4100000001')).toBeNull();
    expect(named(frame('https://job-boards.greenhouse.io/embed/job_app?for=bad board&token=4100000001'))).toBeNull();
    expect(named(script('https://boards.greenhouse.io/embed/job_board/js'), '?gh_jid=4100000001')).toBeNull();
    expect(named('<iframe src="https://[bad"></iframe>', '?gh_jid=4100000001')).toBeNull();
    // A board's own page with ?gh_jid= in a frame names no posting of its own.
    expect(named(frame('https://job-boards.greenhouse.io/brindlewood?gh_jid=4100000001'))).toBeNull();
  });
});

describe('v3.9 X1: the owner’s captures of 2026-11-06 (fixtures/sites)', () => {
  const pageOf = (routes: Record<string, string>) => new URL(Object.keys(routes)[0]!);

  it('names the Greenhouse posting each frame shows (validityToken REDACTED in the capture), and a board’s list none', async () => {
    for (const [html, routes, link] of [
      [abclegalHtml, abclegalRoutes, 'https://job-boards.greenhouse.io/abclegalservices/jobs/8046763003'],
      [seatgeekHtml, seatgeekRoutes, 'https://job-boards.greenhouse.io/seatgeek/jobs/8357322'],
      [wekaHtml, wekaRoutes, null],
    ] as const) {
      const { doc } = await loadFixture(document, html);
      expect(siteAdapter.tailoritAddress?.(doc, pageOf(routes)) ?? null).toBe(link);
      removeFixtures(document);
    }
  });
});

describe('v3.9 FIX-EXT (the v3.9 ext review’s L1): the bound counts the boards’ frames and scripts alone', () => {
  /** A busy page's own scripts and frames (a tag manager, consent, analytics, a theme's plugins, ads), ahead of the board. */
  const busy = (count: number) => Array.from({ length: count }, (_, index) =>
    `${script(`https://cdn.brindlewood-labs.example/plugins/plugin-${index}.js`)}`
    + `<iframe src="https://ads.example/slot?id=${index}"></iframe>`).join('');

  it('reads the loader behind 60 other scripts and 60 other frames', () => {
    expect(named(`${busy(60)}${script(GH_LOADER)}`, '?gh_jid=4100000001')).toBe(GH_LINK);
    expect(named(`${busy(60)}${frame(GH_FRAME)}`)).toBe(GH_LINK);
    expect(named(`${busy(60)}${script(ASHBY_LOADER)}`, `?ashby_jid=${UUID}`)).toBe(ASHBY_LINK);
  });

  it('sees a second board behind them too, and names none', () => {
    expect(named(`${script(GH_LOADER)}${busy(60)}${script('https://boards.greenhouse.io/embed/job_board/js?for=quillmoor')}`,
      '?gh_jid=4100000001')).toBeNull();
    expect(named(`${frame(GH_FRAME)}${busy(60)}${script(ASHBY_LOADER)}`)).toBeNull();
  });
});
