/*
 * 2026-12-10 (wave 2, F1: password FX6; the lead's L2, "Returning iCIMS accounts: iCIMS's own sign-in page is signed in
 * with the saved job-site password under Sign-in Auto, like the other sign-in pages (D8)"): login.icims.com, iCIMS's
 * own sign-in. A portal's "Log back in" leaves there (url.ts), and a returning candidate's account is signed in there:
 * an Auth0 Universal Login of two pages, each a document of its own, the identifier (the email, then Continue) and the
 * password (then Continue), after which iCIMS sends the tab back to the portal's application. Neither page names a
 * portal or a job: no application, no form root, no run. The content runtime reads it as an identity page
 * (runtime.ts identityAdapterOf), whose walls Sign-in Auto signs in to through content/sign-in.ts, every guard held (https,
 * the host the every-site sign-in covers, login.icims.com, the form posting to its own origin, a press once per tab,
 * wall and host); Sign-in Manual leaves them to the person. A code or a link iCIMS sends then is the person's (the
 * owner's D4).
 * No capture of these pages is in the repo (password.json's open question): the hooks follow Auth0's Universal Login
 * markup, the identifier's input#username name=username and the password page's input#password type=password, each in
 * the page's one form whose primary button is button[type=submit][name=action][value=default] ("Continue"), every
 * element held to a person seeing it. The adapter is the runtime's only on that host (matchesUrl): no hook here reads
 * the address again. Nothing here reads, logs or sends a value.
 */
import { newScanCache, type ScanCache } from '../../dom/scan-cache';
import { isUserVisible } from '../../dom/visibility';
import type { AccountErrorKind, Adapter, SignInForm, SignInWall } from '../types';

/** iCIMS's own sign-in host (src/contract/tailorit/credentials.ts covers it for the every-site sign-in). */
const IDENTITY_HOST = /^login\.icims\.com$/;

/** Auth0's primary button: the form's Continue (its identifier's and its password's alike). */
const PRIMARY = 'button[type="submit" i][name="action"][value="default"]';

/** The first of `elements` a person can see. */
function shown<T extends Element>(elements: readonly T[], cache: ScanCache): T | null {
  return elements.find((el) => isUserVisible(el, cache)) ?? null;
}

/** The page's one shown form holding a shown primary Continue, with that button; null with none, or with two. */
function primaryForm(doc: Document, cache: ScanCache): { form: HTMLFormElement; button: HTMLElement } | null {
  const forms = Array.from(doc.querySelectorAll<HTMLFormElement>('form')).flatMap((form) => {
    if (!isUserVisible(form, cache)) return [];
    const button = shown(Array.from(form.querySelectorAll<HTMLElement>(PRIMARY)), cache);
    return button === null ? [] : [{ form, button }];
  });
  return forms.length === 1 ? forms[0]! : null;
}

/** The identifier page's form (the email first): its shown input#username name=username, and no password box shown. */
function identifierOf(doc: Document): SignInForm | null {
  const cache = newScanCache();
  const primary = primaryForm(doc, cache);
  if (primary === null) return null;
  const { form, button } = primary;
  if (shown(Array.from(form.querySelectorAll('input[type="password" i]')), cache) !== null) return null;
  const email = shown(Array.from(form.querySelectorAll<HTMLInputElement>(
    'input[name="username"]:not([type="hidden" i])')), cache);
  return email === null ? null : { email, password: null, confirm: null, terms: [], button, form };
}

/** The password page's form: its shown input#password type=password name=password; the username shown there as an
 *  editable box when the page draws one (Auth0 draws it as text with a hidden input: none then). */
function passwordOf(doc: Document): SignInForm | null {
  const cache = newScanCache();
  const primary = primaryForm(doc, cache);
  if (primary === null) return null;
  const { form, button } = primary;
  const passwords = Array.from(form.querySelectorAll<HTMLInputElement>('input[type="password" i]'))
    .filter((box) => isUserVisible(box, cache));
  if (passwords.length !== 1 || passwords[0]!.name !== 'password') return null;
  const email = shown(Array.from(form.querySelectorAll<HTMLInputElement>(
    'input[name="username"]:not([type="hidden" i])')), cache);
  return { email: email !== null && !email.readOnly && !email.disabled ? email : null, password: passwords[0]!,
    confirm: null, terms: [], button, form };
}

/** 2026-12-10 (FIX-1, the privacy review's finding 4): the account the password page's form signs in to: the email the
 *  identifier page took, which Auth0 keeps in the form as its input[name=username] (hidden, or shown read-only), or
 *  null where the form holds none. Read for the worker's comparison with the saved email alone (Adapter.signInAccount). */
function signInAccount(form: SignInForm): string | null {
  const box = form.form?.querySelector<HTMLInputElement>('input[name="username"]') ?? null;
  const value = box?.value.trim() ?? '';
  return value === '' ? null : value;
}

/** The wall the page shows: its password page a sign-in, its identifier an email gate (the email first). */
function authState(doc: Document): ReturnType<NonNullable<Adapter['authState']>> {
  if (passwordOf(doc) !== null) return 'sign-in';
  return identifierOf(doc) !== null ? 'email-gate' : null;
}

/** Sign-in Auto's form for each wall (module header). */
function signInForm(doc: Document, wall: SignInWall): SignInForm | null {
  if (wall === 'sign-in') return passwordOf(doc);
  return wall === 'email-gate' ? identifierOf(doc) : null;
}

/** What is never pressed: the social sign-ins, "Sign up", "Forgot password?", "Edit" (the identifier again) and every
 *  link of the page. */
function neverPress(root: Element): Element[] {
  const doc = root.ownerDocument;
  return Array.from(doc.querySelectorAll('a[href], button[data-provider], button[name="connection"], '
    + 'form[data-provider] button'));
}

/** Auth0's errors a person sees: the field's message (#error-element-username, #error-element-password) and the
 *  form's alert. */
function errors(root: Element): Array<{ el: Element }> {
  const cache = newScanCache();
  return Array.from(root.ownerDocument.querySelectorAll('[id^="error-element-"], .ulp-input-error-message, '
    + '[role="alert" i]')).filter((el) => isUserVisible(el, cache) && (el.textContent ?? '').trim() !== '')
    .map((el) => ({ el }));
}

/** The kind of an Auth0 error a person sees: "Wrong email or password", "Incorrect password", or a block that asks for a
 *  reset; null for any other. */
function accountErrorKind(el: Element): AccountErrorKind | null {
  const words = (el.textContent ?? '').replace(/\s+/g, ' ');
  if (/\b(?:wrong (?:email|username) or password|incorrect (?:email|username|password))\b/i.test(words)) {
    return 'wrong-credentials';
  }
  if (/\breset your password\b/i.test(words)) return 'reset-password';
  return /\bverify your email\b/i.test(words) ? 'verify-email' : null;
}

/** iCIMS's own sign-in, an identity page (module header). */
export const icimsIdentityAdapter: Adapter = {
  id: 'icims',
  matchesUrl: (url) => url.protocol === 'https:' && url.port === '' && url.username === '' && url.password === ''
    && IDENTITY_HOST.test(url.hostname),
  canonicalApplicationUrl: () => null,
  detect: () => null,
  authState,
  signInForm,
  signInAccount,
  neverPress,
  errors,
  accountErrorKind,
};
