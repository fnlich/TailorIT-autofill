/*
 * The reference build's navigation in the extension's run (engine-nav.ts), with a stand-in for the engine's driver in
 * the frame's world (engine/src/entries/content.ts keeps itself under Symbol.for('tailorit-autofill.engine')):
 * - no driver, or one that does not own the frame, or one of another interface: the adapter reads untouched;
 * - the reference's target is the step's Next ('continue') or Submit ('submit'), and says whether the step is the last;
 *   where it names none, the adapter's own hooks answer;
 * - the step machine's Next and the Submit exception press through the reference (pressOwn) only for the element it
 *   names, after the door's own checks; anything else takes the door's plain click;
 * - the reference's success signs, address rule and submission errors join the adapter's own;
 * - a page change the reference's watch saw is a step only where the adapter tells no steps apart itself, on a site
 *   whose pages it watches (2026-12-07: never beside the adapter's own signature); the wait for the next step hears it.
 */
import { afterEach, describe, expect, it } from 'vitest';
import type { Adapter } from '../adapters/types';
import { clickIfAllowed } from '../dom/fillers';
import { adapterBehind, engineNav, withEngineNav } from './engine-nav';

const DRIVER_KEY = Symbol.for('tailorit-autofill.engine');

interface FakeNav {
  target: { type: 'continue' | 'submit'; element: HTMLElement } | null;
  pressed: Array<{ type: string; element: HTMLElement }>;
  signs: Element[];
  errors: Element[];
  routeConfirms: boolean;
  paginated: boolean;
  turns: number;
  listeners: Set<() => void>;
}

function install(nav: FakeNav, options: { fills?: boolean; version?: number } = {}): void {
  (globalThis as Record<symbol, unknown>)[DRIVER_KEY] = {
    version: options.version ?? 1,
    fills: () => options.fills ?? true,
    nav: {
      target: () => nav.target,
      press: (type: string, element: HTMLElement) => {
        nav.pressed.push({ type, element });
        element.click();
        return true;
      },
      signs: () => nav.signs,
      routeConfirms: () => nav.routeConfirms,
      errors: () => nav.errors,
      paginated: () => nav.paginated,
      turns: () => nav.turns,
      onTurn: (listener: () => void) => {
        nav.listeners.add(listener);
        return () => nav.listeners.delete(listener);
      },
    },
  };
}

function fakeNav(): FakeNav {
  return { target: null, pressed: [], signs: [], errors: [], routeConfirms: false, paginated: false, turns: 0,
    listeners: new Set() };
}

function form(): { root: HTMLElement; next: HTMLButtonElement; submit: HTMLButtonElement; other: HTMLButtonElement } {
  const root = document.createElement('form');
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.name = 'name';
  label.append('Name ', input);
  const button = (id: string, text: string) => {
    const made = document.createElement('button');
    made.type = 'button';
    made.id = id;
    made.textContent = text;
    return made;
  };
  root.append(label, button('own-next', 'Continue'), button('ref-next', 'Save and continue'),
    button('ref-submit', 'Send it'));
  document.body.append(root);
  return { root, next: root.querySelector('#own-next')!, submit: root.querySelector('#ref-submit')!,
    other: root.querySelector('#ref-next')! };
}

function adapterOf(page: ReturnType<typeof form>): Adapter {
  return {
    id: 'generic',
    matchesUrl: () => true,
    canonicalApplicationUrl: () => null,
    detect: () => ({ formRoot: page.root }),
    nextButton: () => page.next,
    submitButton: () => null,
    isFinalStep: () => 'not-final',
    errors: () => [],
  } as unknown as Adapter;
}

afterEach(() => {
  delete (globalThis as Record<symbol, unknown>)[DRIVER_KEY];
  document.body.replaceChildren();
});

describe("the reference's navigation in the run", () => {
  it('reads the adapter untouched with no driver, one that does not own the frame, or one of another interface', () => {
    const page = form();
    const base = adapterOf(page);
    const wrapped = withEngineNav(base);
    expect(engineNav()).toBeNull();
    expect(wrapped.nextButton?.(page.root)).toBe(page.next);
    expect(wrapped.pressOwn).toBeUndefined();
    expect(adapterBehind(wrapped)).toBe(base);
    expect(adapterBehind(base)).toBe(base);
    const nav = fakeNav();
    nav.target = { type: 'submit', element: page.submit };
    install(nav, { fills: false });
    expect(engineNav()).toBeNull();
    expect(wrapped.isFinalStep?.(document)).toBe('not-final');
    install(nav, { version: 2 });
    expect(engineNav()).toBeNull();
    expect(wrapped.nextButton?.(page.root)).toBe(page.next);
  });

  it("takes the reference's target as the step's Next or Submit, and the adapter's own where it names none", () => {
    const page = form();
    const wrapped = withEngineNav(adapterOf(page));
    const nav = fakeNav();
    install(nav);
    expect(wrapped.nextButton?.(page.root)).toBe(page.next);
    expect(wrapped.isFinalStep?.(document)).toBe('not-final');
    nav.target = { type: 'continue', element: page.other };
    expect(wrapped.nextButton?.(page.root)).toBe(page.other);
    expect(wrapped.isFinalStep?.(document)).toBe('not-final');
    nav.target = { type: 'submit', element: page.submit };
    expect(wrapped.nextButton?.(page.root)).toBeNull();
    expect(wrapped.submitButton?.(page.root)).toBe(page.submit);
    expect(wrapped.isFinalStep?.(document)).toBe('final');
    // Its id, its quirks and every other hook are the adapter's.
    expect(wrapped.id).toBe('generic');
  });

  it("presses the step's Next through the reference only for the element it names, after the door's checks", () => {
    const page = form();
    const wrapped = withEngineNav(adapterOf(page));
    const nav = fakeNav();
    nav.target = { type: 'continue', element: page.other };
    install(nav);
    const clicks: string[] = [];
    page.root.addEventListener('click', (event) => clicks.push((event.target as HTMLElement).id));
    expect(clickIfAllowed(page.other, { adapter: wrapped, root: page.root, allowNext: true })).toBe(true);
    expect(nav.pressed).toEqual([{ type: 'continue', element: page.other }]);
    expect(clicks).toEqual(['ref-next']);
    // The door still refuses what it refuses: a submit word, whatever the reference names.
    nav.target = { type: 'continue', element: page.submit };
    expect(clickIfAllowed(page.submit, { adapter: wrapped, root: page.root, allowNext: true })).toBe(false);
    nav.target = { type: 'continue', element: page.other };
    // Without the step machine's word, the reference's Next is never pressed.
    expect(clickIfAllowed(page.other, { adapter: wrapped, root: page.root })).toBe(false);
    expect(nav.pressed).toHaveLength(1);
    // An element the reference does not name takes the door's plain click.
    nav.target = null;
    expect(clickIfAllowed(page.next, { adapter: wrapped, root: page.root, allowNext: true })).toBe(true);
    expect(nav.pressed).toHaveLength(1);
    expect(clicks).toEqual(['ref-next', 'own-next']);
  });

  it("joins the reference's success signs, address rule and submission errors to the adapter's own", () => {
    const page = form();
    const wrapped = withEngineNav(adapterOf(page));
    const nav = fakeNav();
    install(nav);
    const sign = document.createElement('div');
    const error = document.createElement('p');
    document.body.append(sign, error);
    nav.signs = [sign];
    nav.errors = [error];
    expect(wrapped.successSigns?.(document, 'greenhouse:acme:1')).toEqual([sign]);
    expect(wrapped.errors?.(page.root)).toEqual([{ el: error }]);
    const here = new URL(location.href);
    expect(wrapped.confirmationAfter?.(new URL('/apply', here), here)).toBe(false);
    nav.routeConfirms = true;
    expect(wrapped.confirmationAfter?.(new URL('/apply', here), here)).toBe(true);
    expect(wrapped.confirmationAfter?.(new URL('/apply', here), new URL('/elsewhere', here))).toBe(false);
  });

  // 2026-12-07 (the owner: "autofill is applied twice or more ... sometimes workday, sometimes smartrecruiter"): a turn
  // counted beside the adapter's own signature was the same Next seen twice, at two moments, and its step filled twice.
  it("keeps an adapter's own step signature as it reads it, whatever the reference's watch saw", () => {
    const page = form();
    let heading = 'Step 1';
    const base = { ...adapterOf(page), stepSignature: () => ({ heading, anchors: [] as string[] }) } as Adapter;
    const wrapped = withEngineNav(base);
    const nav = fakeNav();
    nav.paginated = true;
    install(nav);
    expect(wrapped.stepSignature?.(document)).toEqual({ heading: 'Step 1', anchors: [] });
    // The adapter's step moved on first, the reference's watch after it (Workday's waits for the step's body): one step.
    heading = 'Step 2';
    expect(wrapped.stepSignature?.(document)).toEqual({ heading: 'Step 2', anchors: [] });
    nav.turns = 1;
    expect(wrapped.stepSignature?.(document)).toEqual({ heading: 'Step 2', anchors: [] });
    // A turn only the reference's watch saw (SmartRecruiters' page showing its errors after Next) is no step either.
    nav.turns = 2;
    expect(wrapped.stepSignature?.(document)).toEqual({ heading: 'Step 2', anchors: [] });
    // The wait for the next step still hears each change the reference saw, a reason to look again.
    let heard = 0;
    const off = wrapped.onPageTurn?.(() => (heard += 1));
    for (const listener of nav.listeners) listener();
    off?.();
    expect(heard).toBe(1);
    expect(nav.listeners.size).toBe(0);
  });

  it("gives an adapter with no step signature of its own the reference's page changes as its steps", () => {
    const page = form();
    const wrapped = withEngineNav(adapterOf(page));
    const nav = fakeNav();
    install(nav);
    // A one-page application: no signature unless the reference watches the site's pages.
    expect(wrapped.stepSignature).toBeUndefined();
    nav.paginated = true;
    expect(wrapped.stepSignature?.(document)).toEqual({ anchors: ['engine-turn:0'] });
    nav.turns = 1;
    expect(wrapped.stepSignature?.(document)).toEqual({ anchors: ['engine-turn:1'] });
    expect(wrapped.stepSignature?.(document)).toEqual({ anchors: ['engine-turn:1'] });
  });
});
