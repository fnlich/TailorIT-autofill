/*
 * The content runtime on a company's own page (v3 Phase 8), where the worker injected it once the sentinel recognised
 * the page: the site adapter claims a form by the application-form score alone, nothing is said to the worker until it
 * does (but a job page's form-less hello, the review's B10), an embedded ATS form is left to its own frame's script, a
 * sign-in is never claimed, a form drawn however late is claimed (B5), and the worker's site/stop ends it (P1/B8).
 * v3.9 X2 (TailorIT's v3.9 plan): a page embedding one Greenhouse or Ashby board's posting says a form-less hello naming
 * that posting's own link (tailoritAddress), draws nothing, relays its card through it, and says hello again when the
 * board it embeds is drawn or changes after it loaded; a page naming two boards says nothing, as before.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { loadFixture, removeFixtures } from '../dom/fixture.testkit';
import { createFakeWorker, testVocab } from './content.testkit';
import { EMBED_LOOKS_MAX, startContentRuntime, type ContentRuntime } from './runtime';

const AT = 'https://careers.acme-fixture.example/positions/1/apply';
const FORM = `<form><label for="fn">First name</label><input id="fn" name="first_name" autocomplete="given-name">
  <label for="ln">Last name</label><input id="ln" name="last_name" autocomplete="family-name">
  <label for="em">Email</label><input id="em" type="email" name="email">
  <label for="ph">Phone</label><input id="ph" type="tel" name="phone">
  <button type="submit">Submit application</button></form>`;
const APPLICATION = `<!doctype html><html><head><title>Platform Engineer | Acme Careers</title></head><body>
  <h1>Careers: Platform Engineer</h1>${FORM}</body></html>`;
const POSTING = '<script type="application/ld+json">{"@type":"JobPosting","title":"Platform Engineer"}</script>';

beforeAll(() => {
  testVocab();
});

const runtimes: ContentRuntime[] = [];
afterEach(() => {
  vi.useRealTimers();
  for (const runtime of runtimes.splice(0)) runtime.stop();
  removeFixtures(document);
});

async function startOn(html: string, options: Parameters<typeof createFakeWorker>[0] = {}) {
  const fixture = await loadFixture(document, html);
  const fake = createFakeWorker(options);
  const runtime = await startContentRuntime(fake.platform, fixture.doc, { href: () => AT, isTop: true, settle: { quietMs: 60 } });
  runtimes.push(runtime);
  return { fake, runtime, ...fixture };
}

const hellos = (fake: ReturnType<typeof createFakeWorker>) => fake.messages.filter((message) => message.type === 'frame/hello');
/** Two of the fixture frame's own frames. */
const frames = (view: Window) => new Promise<void>((resolve) => view.requestAnimationFrame(() => view.requestAnimationFrame(() => resolve())));

describe("the content runtime on a company's own page", () => {
  it('claims an application form by the score, as the site, and says hello with it', async () => {
    const { fake, runtime } = await startOn(APPLICATION);
    expect(runtime.page?.adapter.id).toBe('site');
    expect(runtime.page?.app).toMatchObject({ platform: 'site', page: 'application',
      applicationUrl: 'https://careers.acme-fixture.example/positions/1/apply' });
    expect(hellos(fake)).toEqual([expect.objectContaining({ hasForm: true, isTop: true })]);
  });

  it("says nothing on a page whose form the score does not claim: a sign-in, a newsletter, a page naming two boards' forms", async () => {
    for (const html of [
      // A sign-in on a careers site (a password beside an email alone: B9).
      '<!doctype html><title>Acme Careers</title><form><label for="e">Email</label><input id="e" type="email"><label for="pw">Password</label>'
        + '<input id="pw" type="password"><button>Sign in</button></form>',
      '<!doctype html><form><label for="e">Email for job alerts</label><input id="e" type="email"><button>Subscribe</button></form>',
      // v3.9 X2: an embedded ATS form's page names its posting (below), unless it names two boards.
      '<!doctype html><h1>Careers</h1><iframe src="https://job-boards.greenhouse.io/embed/job_app?for=acme&token=1"></iframe>'
        + '<iframe src="https://job-boards.greenhouse.io/embed/job_app?for=brindlewood&token=2"></iframe>',
    ]) {
      const { fake, runtime } = await startOn(html);
      expect(runtime.page, html).toBeNull();
      expect(runtime.ui, html).toBeNull();
      expect(fake.messages.map((message) => message.type), html).not.toContain('frame/hello');
      runtime.stop();
      removeFixtures(document);
    }
  });

  it('says a form-less hello on a job page a job signal shows, so the side panel says it has no form (B10)', async () => {
    const posting = await startOn(`<!doctype html><title>Platform Engineer</title>${POSTING}<h1>Platform Engineer</h1><p>About the role</p>`);
    expect(posting.runtime.page).toBeNull();
    expect(hellos(posting.fake)).toEqual([expect.objectContaining({ hasForm: false, isTop: true })]);
    posting.runtime.stop();
    removeFixtures(document);
    // Beside an embedded ATS, whose own frame says hello: nothing.
    const embed = await startOn(`<!doctype html>${POSTING}<div id="grnhse_app"></div>${FORM}`);
    expect(embed.runtime.page).toBeNull();
    expect(hellos(embed.fake)).toEqual([]);
  });

  it("claims a form the page draws long after it loaded: the watch lasts the document's life (B5)", async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'], shouldAdvanceTime: true });
    const { fake, runtime, doc, view } = await startOn('<!doctype html><title>Acme Careers</title><h1>Acme Careers</h1><main></main>');
    expect(runtime.page).toBeNull();
    // Past the 30 seconds the first build watched for.
    await vi.advanceTimersByTimeAsync(31_000);
    const main = doc.querySelector('main')!;
    main.append(...Array.from(new DOMParser().parseFromString(FORM, 'text/html').body.childNodes).map((node) => doc.adoptNode(node)));
    await vi.advanceTimersByTimeAsync(10);
    await frames(view);
    await vi.waitFor(() => expect(runtime.page?.adapter.id).toBe('site'));
    expect(hellos(fake).at(-1)).toMatchObject({ hasForm: true });
  });

  // ── v3.9 X2 ──
  const BOARD_FRAME = 'https://job-boards.greenhouse.io/embed/job_app?for=brindlewood&validityToken=bWFkZS11cA&token=4100000001';
  const BOARD_LINK = 'https://job-boards.greenhouse.io/brindlewood/jobs/4100000001';
  /** An iframe of the fixture's own document at `src`, kept off the network (its srcdoc loads in its place). */
  const offlineFrame = (doc: Document, src: string) => {
    const added = doc.createElement('iframe');
    added.srcdoc = '<!doctype html><title>offline</title>';
    added.src = src;
    return added;
  };

  it('v3.9 X2: names its embedded board’s posting in a form-less hello, draws nothing, and relays its card through it', async () => {
    const { fake, runtime } = await startOn(`<!doctype html><h1>Careers</h1><div id="grnhse_app"><iframe src="${BOARD_FRAME}"></iframe></div>`,
      { script: { 'job/add': [{ ok: true, data: {} }] } });
    expect(runtime.page).toBeNull();
    expect(runtime.ui).toBeNull();
    expect(hellos(fake)).toEqual([expect.objectContaining({ hasForm: false, isTop: true, tailoritAddress: BOARD_LINK })]);
    // The side panel's card: the worker's job/refresh is relayed (the worker asks TailorIT with the named posting).
    expect(await fake.platform.deliver({ v: 1, type: 'job/refresh', action: 'add' })).toEqual({ ok: true, data: {} });
    expect(fake.messages.map((message) => message.type)).toContain('job/add');
    runtime.stop();
    removeFixtures(document);
    // A job page beside an embed naming no posting (B10's): no hello, and no card relayed.
    const none = await startOn(`<!doctype html>${POSTING}<div id="grnhse_app"></div>${FORM}`);
    expect(await none.fake.platform.deliver({ v: 1, type: 'job/refresh', action: 'lookup' })).toMatchObject({ ok: false });
    expect(none.fake.messages.map((message) => message.type)).not.toContain('job/lookup');
  });

  it('v3.9 X2: says hello again as the board it embeds is drawn after the page loaded, changes, or goes', async () => {
    // A job page whose embed is drawn later (its Apply adds the loader, which draws the frame): B10's hello first.
    const { fake, doc, view } = await startOn(`<!doctype html><title>Platform Engineer</title>${POSTING}<h1>Platform Engineer</h1>`);
    expect(hellos(fake)).toEqual([expect.objectContaining({ hasForm: false })]);
    expect(hellos(fake)[0]).not.toHaveProperty('tailoritAddress');
    const holder = doc.createElement('div');
    holder.id = 'grnhse_app';
    doc.body.append(holder);
    const drawn = offlineFrame(doc, BOARD_FRAME);
    holder.append(drawn);
    await frames(view);
    await vi.waitFor(() => expect(hellos(fake).at(-1)).toMatchObject({ hasForm: false, tailoritAddress: BOARD_LINK }));
    const said = hellos(fake).length;
    // Its frame moves to another posting of the board.
    drawn.src = 'https://job-boards.greenhouse.io/embed/job_app?for=brindlewood&token=4100000002';
    await frames(view);
    await vi.waitFor(() => expect(hellos(fake).at(-1)).toMatchObject({
      tailoritAddress: 'https://job-boards.greenhouse.io/brindlewood/jobs/4100000002' }));
    expect(hellos(fake)).toHaveLength(said + 1);
    // A change that draws no board's frame or script (a paragraph, an ad's frame, an analytics script) says nothing more.
    doc.body.append(doc.createElement('p'), offlineFrame(doc, 'https://ads.example/slot?id=1'));
    const analytics = doc.createElement('script');
    analytics.type = 'text/plain';
    analytics.setAttribute('src', 'https://analytics.example/tag.js');
    doc.body.append(analytics);
    await frames(view);
    await frames(view);
    expect(hellos(fake)).toHaveLength(said + 1);
    // The frame goes: the page is named by its own address again.
    drawn.remove();
    await frames(view);
    await vi.waitFor(() => expect(hellos(fake)).toHaveLength(said + 2));
    expect(hellos(fake).at(-1)).not.toHaveProperty('tailoritAddress');
    // A frame drawn inside an element the page adds counts too.
    const wrapper = doc.createElement('div');
    wrapper.append(offlineFrame(doc, BOARD_FRAME));
    holder.append(wrapper);
    await frames(view);
    await vi.waitFor(() => expect(hellos(fake).at(-1)).toMatchObject({ tailoritAddress: BOARD_LINK }));
  });

  it('v3.9 X2: a page that claims a form of its own is named by its own address, whatever frame it also holds', async () => {
    // A frame on Greenhouse's EU host is no ATS match (embedsAts reads none), so the page's own form is claimed.
    const eu = 'https://job-boards.eu.greenhouse.io/embed/job_app?for=brindlewood&token=4100000001';
    const { fake, runtime } = await startOn(APPLICATION.replace('</body>', `<iframe src="${eu}"></iframe></body>`));
    expect(runtime.page?.adapter.id).toBe('site');
    expect(hellos(fake)).toEqual([expect.objectContaining({ hasForm: true })]);
    expect(hellos(fake)[0]).not.toHaveProperty('tailoritAddress');
  });

  it('v3.9 X2: a page embedding a board and naming no posting yet says its first hello once the frame names one', async () => {
    const { fake, doc, view } = await startOn('<!doctype html><h1>Careers</h1><div id="grnhse_app"></div>');
    expect(hellos(fake)).toEqual([]);
    doc.getElementById('grnhse_app')!.append(offlineFrame(doc, BOARD_FRAME));
    await frames(view);
    await vi.waitFor(() => expect(hellos(fake)).toEqual([expect.objectContaining({ hasForm: false, tailoritAddress: BOARD_LINK })]));
  });

  // ── v3.9 FIX-EXT (the v3.9 ext review's M1 (b), L2 and L3) ──
  const OTHER_FRAME = 'https://job-boards.greenhouse.io/embed/job_app?for=brindlewood&token=4100000002';
  const OTHER_LINK = 'https://job-boards.greenhouse.io/brindlewood/jobs/4100000002';

  it('v3.9 FIX-EXT (L2): a board drawn while the first hello was on its way is looked at as the watch starts', async () => {
    const fixture = await loadFixture(document, `<!doctype html><title>Platform Engineer</title>${POSTING}<h1>Platform Engineer</h1>`
      + '<div id="apply"></div>');
    // The loader draws its frame while the worker has the start-up's hello (before the embed watch began).
    const fake = createFakeWorker({ onMessage: (message) => {
      const holder = fixture.doc.getElementById('apply')!;
      if (message.type === 'frame/hello' && holder.childElementCount === 0) holder.append(offlineFrame(fixture.doc, BOARD_FRAME));
    } });
    const runtime = await startContentRuntime(fake.platform, fixture.doc, { href: () => AT, isTop: true, settle: { quietMs: 60 } });
    runtimes.push(runtime);
    expect(hellos(fake)[0]).toMatchObject({ hasForm: false });
    expect(hellos(fake)[0]).not.toHaveProperty('tailoritAddress');
    await vi.waitFor(() => expect(hellos(fake).at(-1)).toMatchObject({ hasForm: false, tailoritAddress: BOARD_LINK }));
    expect(hellos(fake)).toHaveLength(2);
  });

  it('v3.9 FIX-EXT (M1 (b)): the page’s own move to another ?gh_jid= says hello naming that posting', async () => {
    let href = `${AT}?gh_jid=4100000001`;
    const fixture = await loadFixture(document, `<!doctype html><title>Platform Engineer</title>${POSTING}<h1>Platform Engineer</h1>`);
    const fake = createFakeWorker();
    const runtime = await startContentRuntime(fake.platform, fixture.doc, { href: () => href, isTop: true, settle: { quietMs: 60 } });
    runtimes.push(runtime);
    // A loader-only board (its script kept inert: text/plain never loads), the posting named by the page's own query.
    const loader = fixture.doc.createElement('script');
    loader.type = 'text/plain';
    loader.setAttribute('src', 'https://boards.greenhouse.io/embed/job_board/js?for=brindlewood');
    fixture.doc.body.append(loader);
    await frames(fixture.view);
    await vi.waitFor(() => expect(hellos(fake).at(-1)).toMatchObject({ hasForm: false, tailoritAddress: BOARD_LINK }));
    expect(hellos(fake)).toHaveLength(2);
    href = `${AT}?gh_jid=4100000002`;
    fixture.view.dispatchEvent(new PopStateEvent('popstate'));
    await vi.waitFor(() => expect(hellos(fake).at(-1)).toMatchObject({ hasForm: false, nav: 1, tailoritAddress: OTHER_LINK }));
    await frames(fixture.view); // its answer taken
    // A move that names the same posting says nothing more.
    href = `${AT}?gh_jid=4100000002&utm_source=mail`;
    fixture.view.dispatchEvent(new PopStateEvent('popstate'));
    await frames(fixture.view);
    expect(hellos(fake)).toHaveLength(3);
  });

  // 2026-12-11 (the content script's budget): a company page that is itself a posting TailorIT reads names nothing in its
  // hello; the worker reads its own posting off the page's address and its answer says so (`named`). Undo proof: drop
  // ownNamed from the job/refresh relay and the card is refused; drop the address rule from siteNamedMoved and the moves
  // say nothing.
  it('2026-12-11: relays the card of a page whose own posting the worker named, and says hello at its next address', async () => {
    let href = 'https://www.comeet.com/jobs/port/59.004/account-executive/AA.57A';
    const fixture = await loadFixture(document, `<!doctype html><title>Account Executive</title>${POSTING}<h1>Account Executive</h1>`);
    const fake = createFakeWorker({ named: () => true, script: { 'job/add': [{ ok: true, data: {} }] } });
    const runtime = await startContentRuntime(fake.platform, fixture.doc, { href: () => href, isTop: true, settle: { quietMs: 60 } });
    runtimes.push(runtime);
    expect(hellos(fake)).toEqual([expect.objectContaining({ hasForm: false, isTop: true })]);
    expect(hellos(fake)[0]).not.toHaveProperty('tailoritAddress');
    expect(await fake.platform.deliver({ v: 1, type: 'job/refresh', action: 'add' })).toEqual({ ok: true, data: {} });
    expect(fake.messages.map((message) => message.type)).toContain('job/add');
    // Another address of its own: said again, so the worker reads that posting; its fragment too (the review of
    // 2026-12-11, A-1: RippleHire names its posting there, #detail/job/<n>); the same address again: nothing more.
    href = 'https://www.comeet.com/jobs/port/59.004/sales-lead/BB.11B';
    fixture.view.dispatchEvent(new PopStateEvent('popstate'));
    await vi.waitFor(() => expect(hellos(fake)).toHaveLength(2));
    expect(hellos(fake).at(-1)).toMatchObject({ hasForm: false, nav: 1 });
    await frames(fixture.view); // its answer taken
    href = `${href}#apply`;
    fixture.view.dispatchEvent(new PopStateEvent('popstate'));
    await vi.waitFor(() => expect(hellos(fake)).toHaveLength(3));
    expect(hellos(fake).at(-1)).toMatchObject({ hasForm: false, nav: 2 });
    await frames(fixture.view);
    fixture.view.dispatchEvent(new PopStateEvent('popstate'));
    await frames(fixture.view);
    expect(hellos(fake)).toHaveLength(3);
  });

  // The review of 2026-12-11 (A-2): a page whose own posting the worker did not name (a list of jobs between two
  // postings) relays no card, yet says hello at its next address, where the worker may read one. Undo proof: keep the
  // address rule of siteNamedMoved to pages the worker named and the move back to a posting says nothing.
  it('2026-12-11: relays no card where the worker named no posting, and says hello at its next address', async () => {
    let href = 'https://www.comeet.com/jobs/port/59.004/account-executive/AA.57A';
    const list = 'https://www.comeet.com/jobs/port/59.004';
    const fixture = await loadFixture(document, `<!doctype html><title>Account Executive</title>${POSTING}<h1>Account Executive</h1>`);
    const fake = createFakeWorker({ named: () => href !== list, script: { 'job/add': [{ ok: true, data: {} }] } });
    const runtime = await startContentRuntime(fake.platform, fixture.doc, { href: () => href, isTop: true, settle: { quietMs: 60 } });
    runtimes.push(runtime);
    expect(hellos(fake)).toHaveLength(1);
    href = list;
    fixture.view.dispatchEvent(new PopStateEvent('popstate'));
    await vi.waitFor(() => expect(hellos(fake)).toHaveLength(2));
    await frames(fixture.view); // its answer taken: nothing named
    expect(await fake.platform.deliver({ v: 1, type: 'job/refresh', action: 'add' }))
      .toEqual({ ok: false, error: 'expired' });
    href = 'https://www.comeet.com/jobs/port/59.004/sales-lead/BB.11B';
    fixture.view.dispatchEvent(new PopStateEvent('popstate'));
    await vi.waitFor(() => expect(hellos(fake)).toHaveLength(3));
    expect(hellos(fake).at(-1)).toMatchObject({ hasForm: false, nav: 2 });
    await frames(fixture.view); // its answer taken: named
    expect(await fake.platform.deliver({ v: 1, type: 'job/refresh', action: 'add' })).toEqual({ ok: true, data: {} });
    expect(fake.messages.map((message) => message.type)).toContain('job/add');
  });

  it('v3.9 FIX-EXT (L3): once its looks are spent, the next board change names no posting, and the watch ends', async () => {
    const { fake, doc, view, runtime } = await startOn('<!doctype html><h1>Careers</h1><div id="grnhse_app"></div>');
    // The watch's first look (its start) found nothing; the frame drawn is its second, said in the first hello.
    const drawn = offlineFrame(doc, BOARD_FRAME);
    doc.getElementById('grnhse_app')!.append(drawn);
    await frames(view);
    await vi.waitFor(() => expect(hellos(fake)).toHaveLength(1));
    // Each move to the other posting and back is a look and a hello, up to EMBED_LOOKS_MAX looks.
    for (let look = 3; look <= EMBED_LOOKS_MAX; look += 1) {
      drawn.src = look % 2 === 1 ? OTHER_FRAME : BOARD_FRAME;
      await frames(view);
      await vi.waitFor(() => expect(hellos(fake)).toHaveLength(look - 1));
    }
    expect(hellos(fake).at(-1)).toHaveProperty('tailoritAddress');
    // The next change is one it cannot follow: one hello naming none, and the page relays no card any more.
    drawn.src = OTHER_FRAME.replace('4100000002', '4100000003');
    await frames(view);
    await vi.waitFor(() => expect(hellos(fake)).toHaveLength(EMBED_LOOKS_MAX));
    expect(hellos(fake).at(-1)).toMatchObject({ hasForm: false });
    expect(hellos(fake).at(-1)).not.toHaveProperty('tailoritAddress');
    expect(await fake.platform.deliver({ v: 1, type: 'job/refresh', action: 'lookup' })).toMatchObject({ ok: false });
    // Nothing after it: the board's changes and goings are not looked at.
    drawn.src = BOARD_FRAME;
    await frames(view);
    drawn.remove();
    await frames(view);
    await frames(view);
    expect(hellos(fake)).toHaveLength(EMBED_LOOKS_MAX);
    expect(runtime.page).toBeNull();
  });

  it("ends its run and removes its UI on the worker's site/stop, and only on the worker's (P1/B8)", async () => {
    const { fake, runtime } = await startOn(APPLICATION);
    expect(runtime.ui).not.toBeNull();
    // From a page of the extension's: refused.
    expect(await fake.platform.deliverFrom({ v: 1, type: 'site/stop' },
      { id: fake.platform.runtime.id, url: `chrome-extension://${fake.platform.runtime.id}/sidepanel.html` }))
      .toMatchObject({ ok: false, error: 'bad_sender' });
    expect(runtime.stopped).toBe(false);
    expect(await fake.platform.deliver({ v: 1, type: 'site/stop' })).toEqual({ ok: true, data: {} });
    expect(runtime.stopped).toBe(true);
    expect(runtime.ui).toBeNull();
  });

  it("ends a page the cache brings back once the worker no longer knows it, and nothing else (round 2, M3)", async () => {
    // The career sites stopped while the page was in the back/forward cache: the worker refuses its hello.
    const hellos: unknown[] = [];
    const refused = await startOn(APPLICATION, { script: { 'frame/hello': hellos } });
    expect(refused.runtime.ui).not.toBeNull();
    hellos.push({ ok: false, error: 'bad_sender' });
    await refused.runtime.restored();
    expect(refused.runtime.stopped).toBe(true);
    expect(refused.runtime.ui).toBeNull();
    refused.runtime.stop();
    removeFixtures(document);
    // Still known: it carries on.
    const known = await startOn(APPLICATION);
    await known.runtime.restored();
    expect(known.runtime.stopped).toBe(false);
    expect(known.runtime.ui).not.toBeNull();
    expect(hellos.length).toBe(0);
  });
});
