/*
 * The engine's quiet validity reads (engine/src/driver/validity.ts). 2026-12-08, the owner, from Chrome's Errors page:
 * "Pattern attribute value [a-zA-Z0-9.#$%&'*+\/=?^_`{|}~-]+@... is not a valid regular expression: Uncaught
 * SyntaxError: Failed to execute 'checkValidity' on 'HTMLInputElement' ... Invalid character in character class"
 * (engine.js fillInputTextField, on Lever's application). Each test installs the reads in a fixture frame's own world,
 * so the runner's prototypes are never touched. That Chrome then says nothing is e2e/specs/96-engine.spec.ts's (a
 * page's console is out of a browser test's reach); here, that every read answers as Chrome does, and the page's
 * attribute is as it was.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { loadFixture, removeFixtures } from '../dom/fixture.testkit';

/** Lever's email box, as fixtures/lever/location-open.html holds it. */
const LEVER_PATTERN = "[a-zA-Z0-9.#$%&'*+\\/=?^_`{|}~][a-zA-Z0-9.!#$%&'*+\\/=?^_`{|}~-]*@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}"
  + '[a-zA-Z0-9])?(?:\\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*';

interface ValidityModule {
  quietPatternChecks(win: Window): boolean;
  createPatternCheck(flag?: string): (pattern: string) => boolean;
}

/** A page script the tools' typecheck does not read. */
const MODULE = '../../engine/src/driver/validity.ts';
const validity = async () => await import(/* @vite-ignore */ MODULE) as ValidityModule;

const attr = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const PAGE = `<!doctype html><html><body><form>
  <input id="email" name="email" type="email" required pattern="${attr(LEVER_PATTERN)}">
  <input id="zip" name="zip" required pattern="[0-9]{5}">
  <input id="plain" name="plain" required>
</form></body></html>`;

async function page(install = true) {
  const fixture = await loadFixture(document, PAGE);
  const installed = install ? (await validity()).quietPatternChecks(fixture.view) : false;
  const box = (id: string) => fixture.doc.getElementById(id) as HTMLInputElement;
  return { fixture, installed, box };
}

afterEach(() => removeFixtures(document));

describe('the engine’s validity reads and a pattern Chrome cannot compile', () => {
  it('knows the patterns Chrome compiles from those it cannot', async () => {
    const check = (await validity()).createPatternCheck();
    expect(check(LEVER_PATTERN)).toBe(false);
    expect(check('[0-9]{5}')).toBe(true);
    // Under `u`, Lever's pattern was a regular expression.
    expect((await validity()).createPatternCheck('u')(LEVER_PATTERN)).toBe(true);
  });

  it('answers for Lever’s email box what Chrome answers, and leaves its pattern as it was', async () => {
    const { fixture, installed, box } = await page();
    expect(installed).toBe(true);
    const email = box('email');
    email.value = 'alex@example.com';
    const changes: MutationRecord[] = [];
    const watch = new fixture.view.MutationObserver((records) => changes.push(...records));
    watch.observe(email, { attributes: true });
    expect(email.checkValidity()).toBe(true);
    const state = email.validity;
    expect(state).toBeInstanceOf(fixture.view.ValidityState);
    expect([state.valid, state.patternMismatch, state.valueMissing, state.typeMismatch]).toEqual([true, false, false, false]);
    expect(email.validationMessage).toBe('');
    expect(email.getAttribute('pattern')).toBe(LEVER_PATTERN);
    // What the box still says wrong is said: not an address.
    email.value = 'not an address';
    expect(email.checkValidity()).toBe(false);
    expect(email.validity.typeMismatch).toBe(true);
    await Promise.resolve();
    watch.disconnect();
    // The pattern went and came back for each read, nothing else.
    expect(changes.every((record) => record.attributeName === 'pattern')).toBe(true);
    expect(email.getAttribute('pattern')).toBe(LEVER_PATTERN);
  });

  it('reads a pattern Chrome compiles, an empty box and a box with none as they are, never touching them', async () => {
    const { fixture, box } = await page();
    const zip = box('zip');
    zip.value = 'abc';
    const changes: MutationRecord[] = [];
    const watch = new fixture.view.MutationObserver((records) => changes.push(...records));
    for (const id of ['zip', 'email', 'plain']) watch.observe(box(id), { attributes: true });
    expect(zip.checkValidity()).toBe(false);
    expect(zip.validity.patternMismatch).toBe(true);
    // Its live ValidityState, the same object each time.
    expect(zip.validity).toBe(zip.validity);
    // Lever's box while empty: nothing compiles its pattern; its required says it.
    expect(box('email').checkValidity()).toBe(false);
    expect(box('email').validity.valueMissing).toBe(true);
    expect(box('plain').checkValidity()).toBe(false);
    await Promise.resolve();
    watch.disconnect();
    expect(changes).toEqual([]);
  });

  it('installs once a world', async () => {
    const { fixture, installed } = await page();
    expect(installed).toBe(true);
    expect((await validity()).quietPatternChecks(fixture.view)).toBe(false);
  });
});
