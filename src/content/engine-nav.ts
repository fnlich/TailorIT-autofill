/*
 * The reference build's navigation in the extension's own run (engine/README.md "Next, Submit and the confirmation").
 * Where the autofill engine owns a frame (its driver, engine/src/entries/content.ts, injected there and claiming it), the
 * run's adapter is read through this wrapper, so every part of the run that asks the adapter asks the reference's rules
 * (engine/src/driver/navigation.ts) first:
 * - the step's Next and Submit, and whether the step is the last: the reference helper button's target
 *   (NextPageButton getNavigationTarget: 'continue' is the step's Next on a step that is not the last, 'submit' the
 *   application's Submit on the last), else the site's submission rule's Submit (ATS_SUBMISSION_RULES[site].button);
 * - the press of that Next or Submit (pressOwn): the reference's per-site click and its page-change checks, made only
 *   once the press's own door allowed it (dom/fillers/not-submit.ts) under the run's checks (required fields left,
 *   CAPTCHA, Submit mode, auto-advance), which stay the extension's;
 * - the page after a Submit: the reference's success rules (findCompletionMatches, new since the press) as success
 *   signs, its address-only rules as the page after submitting, and its submission errors as the step's errors;
 * - a page change the reference's own watch sees (OBSERVER_LIST): a turn the wait for the next step hears, and the
 *   step's signature on a site whose adapter tells no steps apart itself. 2026-12-07 (the owner: "autofill is applied
 *   twice or more ... ultipro, sometimes workday, sometimes smartrecruiter"): an adapter that reads its own steps keeps
 *   its signature as it reads it. A turn counted beside it was one page change seen twice: the reference's watch and
 *   the adapter see it at different moments (Workday's watch waits for the new step's body to draw, SmartRecruiters'
 *   polls every 800 ms and counts a page whose errors showed after Next as a turn), so one Next read as two steps and
 *   the step was filled again.
 * - 2026-12-10 (the audit's S2-01): the name its submission rules give the site (engineSubmissionSite), which the
 *   extension's arm of a Submit carries, so the tab's next document after it is read by those rules too; and (S2-02 (b))
 *   whether those rules read the site's success in its pages at all (engineReadsSuccess).
 * Where the reference names nothing (no target, no rule), the adapter's own hook answers as before. The driver shares
 * the content script's isolated world, so it is read synchronously; nothing here crosses to the page or the worker. A
 * frame the engine does not own reads the adapter untouched.
 */
import type { Adapter, ChainStepFacts } from '../adapters/types';

/** Where the engine's driver keeps itself in the frame's isolated world (engine/src/entries/content.ts DRIVER_KEY). */
const DRIVER_KEY = Symbol.for('tailorit-autofill.engine');
/** The driver's interface this file reads (its `version`). */
const DRIVER_VERSION = 1;

type NavType = 'continue' | 'submit';

interface NavTarget {
  type: NavType;
  element: HTMLElement;
}

/** The reference's navigation, as the driver offers it (engine/src/driver/navigation.ts createNavigation). */
interface EngineNav {
  target(): unknown;
  press(type: NavType, element: HTMLElement): unknown;
  signs(): unknown;
  routeConfirms(armedHref: string): unknown;
  errors(): unknown;
  paginated(): unknown;
  turns(): unknown;
  onTurn(listener: () => void): unknown;
  /** 2026-12-10 (S2-01, S2-02 (b)): optional, so a driver without them still offers the rest. */
  site?(): unknown;
  readsSuccess?(): unknown;
}

const NAV_METHODS = ['target', 'press', 'signs', 'routeConfirms', 'errors', 'paginated', 'turns', 'onTurn'] as const;

/** The driver and the frame's address its claim was last read at, and that claim (it reads the address alone). */
let claimRead: { driver: object; href: string; fills: boolean } | null = null;

/** The engine's navigation in this frame, or null where no driver runs here, it does not own the frame, or it offers
 *  another interface. */
export function engineNav(): EngineNav | null {
  const driver: unknown = (globalThis as Record<symbol, unknown>)[DRIVER_KEY];
  if (typeof driver !== 'object' || driver === null) return null;
  const { version, fills, nav } = driver as { version?: unknown; fills?: unknown; nav?: unknown };
  if (version !== DRIVER_VERSION || typeof fills !== 'function' || typeof nav !== 'object' || nav === null) return null;
  if (!NAV_METHODS.every((name) => typeof (nav as Record<string, unknown>)[name] === 'function')) return null;
  const href = globalThis.location?.href ?? '';
  if (claimRead === null || claimRead.driver !== driver || claimRead.href !== href) {
    let owned = false;
    try {
      owned = (fills as () => unknown)() === true;
    } catch {
      owned = false;
    }
    claimRead = { driver, href, fills: owned };
  }
  return claimRead.fills ? nav as EngineNav : null;
}

/** 2026-12-10 (the audit's S2-01): the name the engine's submission rules give the site of the frame its driver owns
 *  (engine/src/driver/navigation.ts submissionSiteNow), or null: no driver owns the frame, or its rules name none. */
export function engineSubmissionSite(): string | null {
  const nav = engineNav();
  if (nav === null || typeof nav.site !== 'function') return null;
  const site = call(() => nav.site!(), null as unknown);
  return typeof site === 'string' && /^[a-z0-9-]{1,40}$/.test(site) ? site : null;
}

/** 2026-12-10 (the audit's S2-02 (b)): whether the engine's rules read the site's success in the frame's pages (a rule
 *  with an element or an address: engine/src/driver/navigation.ts submissionReadsSuccess); null where no driver owns
 *  the frame or it does not say. */
export function engineReadsSuccess(): boolean | null {
  const nav = engineNav();
  if (nav === null || typeof nav.readsSuccess !== 'function') return null;
  const reads = call(() => nav.readsSuccess!(), null as unknown);
  return typeof reads === 'boolean' ? reads : null;
}

/** The reference's target now: undefined where it names none (the adapter's own hooks answer). */
function targetOf(nav: EngineNav): NavTarget | undefined {
  let read: unknown;
  try {
    read = nav.target();
  } catch {
    return undefined;
  }
  if (typeof read !== 'object' || read === null) return undefined;
  const { type, element } = read as { type?: unknown; element?: unknown };
  if ((type !== 'continue' && type !== 'submit') || !(element instanceof HTMLElement) || !element.isConnected) {
    return undefined;
  }
  return { type, element };
}

function elementsOf(read: unknown): Element[] {
  return Array.isArray(read) ? read.filter((item): item is Element => item instanceof Element) : [];
}

function call<T>(read: () => T, fallback: T): T {
  try {
    return read();
  } catch {
    return fallback;
  }
}

/** What a wrapped adapter answers with the adapter it wraps (adapterBehind). */
const BEHIND = Symbol('engine-nav.behind');

/** The adapter a run's page was found with, behind this file's wrapper (the same object where it is not wrapped). */
export function adapterBehind<T extends Adapter | null | undefined>(adapter: T): T {
  if (adapter === null || adapter === undefined) return adapter;
  return ((adapter as unknown as Record<symbol, unknown>)[BEHIND] as T | undefined) ?? adapter;
}

/** The hooks this file answers in place of the adapter's own (module header). */
const OWN_HOOKS = new Set<PropertyKey>(['nextButton', 'submitButton', 'isFinalStep', 'successSigns',
  'confirmationAfter', 'errors', 'stepSignature', 'pressOwn', 'onPageTurn']);

/** `base` read through the engine's navigation wherever the engine owns the frame (module header); untouched
 *  elsewhere. The wrapper asks at each read whether the engine owns the frame now, so a driver injected after the page
 *  was found (the run's first engine step) is read from then on. */
export function withEngineNav(base: Adapter): Adapter {
  const hooks = {
    nextButton(root: Element, facts?: ChainStepFacts | null): HTMLElement | null {
      const nav = engineNav();
      const target = nav === null ? undefined : targetOf(nav);
      if (target === undefined) return base.nextButton?.(root, facts) ?? null;
      return target.type === 'continue' ? target.element : null;
    },
    submitButton(root: Element, facts?: ChainStepFacts | null): HTMLElement | null {
      const nav = engineNav();
      const target = nav === null ? undefined : targetOf(nav);
      // On a step the reference moves on with its Continue, the adapter's own Submit is still never clicked by a fill.
      if (target === undefined || target.type === 'continue') return base.submitButton?.(root, facts) ?? null;
      return target.element;
    },
    isFinalStep(doc: Document, facts?: ChainStepFacts | null): 'final' | 'not-final' | 'unknown' {
      const nav = engineNav();
      const target = nav === null ? undefined : targetOf(nav);
      if (target === undefined) return base.isFinalStep?.(doc, facts) ?? 'unknown';
      return target.type === 'submit' ? 'final' : 'not-final';
    },
    successSigns(doc: Document, armedKey: string): Element[] {
      const nav = engineNav();
      const own = call(() => base.successSigns?.(doc, armedKey) ?? [], [] as Element[]);
      if (nav === null) return own;
      const signs = elementsOf(call(() => nav.signs(), [] as unknown));
      return own.length === 0 ? signs : [...new Set([...signs, ...own])];
    },
    confirmationAfter(armed: URL, here: URL): boolean {
      const nav = engineNav();
      if (nav !== null && here.href === globalThis.location?.href
        && call(() => nav.routeConfirms(armed.href), false as unknown) === true) return true;
      return base.confirmationAfter?.(armed, here) === true;
    },
    errors(root: Element): Array<{ el: Element; fieldKeyHint?: string }> {
      const own = base.errors?.(root) ?? [];
      const nav = engineNav();
      if (nav === null) return own;
      const seen = new Set(own.map((error) => error.el));
      const added = elementsOf(call(() => nav.errors(), [] as unknown)).filter((el) => !seen.has(el));
      return added.length === 0 ? own : [...own, ...added.map((el) => ({ el }))];
    },
    /** Only where the adapter has no signature of its own (the Proxy below): each page change the reference's watch
     *  saw in this document is a step. */
    stepSignature(doc: Document): ReturnType<NonNullable<Adapter['stepSignature']>> {
      const nav = engineNav();
      if (base.stepSignature !== undefined || nav === null) return base.stepSignature?.(doc) ?? { anchors: [] };
      const turns = call(() => nav.turns(), 0 as unknown);
      return { anchors: [`engine-turn:${typeof turns === 'number' && Number.isInteger(turns) ? turns : 0}`] };
    },
    pressOwn(el: HTMLElement, kind: 'next' | 'submit'): boolean {
      const nav = engineNav();
      const target = nav === null ? undefined : targetOf(nav);
      const type: NavType = kind === 'next' ? 'continue' : 'submit';
      if (nav === null || target === undefined || target.type !== type || target.element !== el) return false;
      return call(() => nav.press(type, el), false as unknown) === true;
    },
    onPageTurn(listener: () => void): () => void {
      const nav = engineNav();
      if (nav === null) return () => undefined;
      const off = call(() => nav.onTurn(listener), null as unknown);
      return typeof off === 'function' ? () => void call(() => (off as () => unknown)(), undefined) : () => undefined;
    },
  };
  return new Proxy(base, {
    get(target, prop, receiver) {
      if (prop === BEHIND) return base;
      if (OWN_HOOKS.has(prop)) {
        const nav = engineNav();
        // The step's signature is the reference's only where the adapter has none of its own, on a site whose pages
        // the reference watched change (module header); a one-page application has none (no watch for a next step).
        if (nav !== null && (prop !== 'stepSignature' || (base.stepSignature === undefined
          && call(() => nav.paginated(), false as unknown) === true))) {
          return hooks[prop as keyof typeof hooks];
        }
      }
      return Reflect.get(target, prop, receiver) as unknown;
    },
  });
}
