/*
 * v3.9 EXT (the start-up's address race, found by e2e 61-submit-network's Workday shared host): a single-page
 * application that moves to another address while the content runtime's start-up awaits the worker (its first hello,
 * the e2e build's probe) moved before the address watch began, which takes the address it finds as its last. That move
 * is read as any move is: the page is resolved again at the new address, and its form is told to the worker. Before,
 * the form was never claimed and the worker never heard of it. A synthetic posting and its form (made-up board).
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { loadFixture, removeFixtures } from '../dom/fixture.testkit';
import { createFakeWorker, testVocab } from './content.testkit';
import { startContentRuntime, type ContentRuntime } from './runtime';

const POSTING = 'https://jobs.lever.co/brindlewood/3f2a9c10-5b7d-4e21-9a08-6c4d2e1f7b35';
const FORM = `<!doctype html><html><head><title>Brindlewood Labs - Platform Engineer</title></head><body>
  <h1>Platform Engineer</h1><form><label for="fn">First name</label><input id="fn" name="first_name" autocomplete="given-name">
  <label for="em">Email</label><input id="em" type="email" name="email" autocomplete="email">
  <button type="submit">Submit application</button></form></body></html>`;

beforeAll(() => {
  testVocab();
});

const runtimes: ContentRuntime[] = [];
afterEach(() => {
  for (const runtime of runtimes.splice(0)) runtime.stop();
  removeFixtures(document);
});

describe('a single-page move during the start-up (v3.9 EXT)', () => {
  it('reads a move the page made while its first hello was on its way, and tells the worker the form it shows', async () => {
    let href = POSTING;
    const fixture = await loadFixture(document, FORM);
    // The page's own route to its form lands while the worker has the start-up's hello (its pushState: no event the
    // address watch could hear, since the watch has not begun).
    const fake = createFakeWorker({ onMessage: (message) => {
      if (message.type === 'frame/hello' && href === POSTING) href = `${POSTING}/apply`;
    } });
    const runtime = await startContentRuntime(fake.platform, fixture.doc, { href: () => href, isTop: true,
      settle: { quietMs: 60 } });
    runtimes.push(runtime);
    const hellos = () => fake.messages.filter((message) => message.type === 'frame/hello') as Array<{ hasForm?: boolean }>;
    expect(hellos()[0]).toMatchObject({ hasForm: false });
    await vi.waitFor(() => expect(runtime.page?.app.applicationUrl).toBe(`${POSTING}/apply`));
    await vi.waitFor(() => expect(hellos().at(-1)).toMatchObject({ hasForm: true, nav: 1 }));
  });

  it('reads nothing again when the page did not move', async () => {
    const fixture = await loadFixture(document, FORM);
    const fake = createFakeWorker();
    const runtime = await startContentRuntime(fake.platform, fixture.doc, { href: () => `${POSTING}/apply`, isTop: true,
      settle: { quietMs: 60 } });
    runtimes.push(runtime);
    expect(fake.messages.filter((message) => message.type === 'frame/hello')).toEqual([
      expect.objectContaining({ hasForm: true })]);
    expect(fake.messages.filter((message) => message.type === 'frame/hello')[0]).not.toHaveProperty('nav');
  });
});
