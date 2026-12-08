/*
 * The options page (it opens in a tab). 2026-12-06 (the owner: "all settings page is useless. all settings will be on
 * settings"): every setting moved to the panel's Settings (ui/panel/SettingsView.tsx, ui/page/modes.tsx,
 * ui/page/settings-extras.tsx), and the person's information to its Autofill Information dialog (ui/panel/Profile.tsx).
 * What stays is what the panel cannot hold:
 *
 * - Connection: the first-run disclosure, always above Connect while not connected (its summary in view, the full
 *   notice one click away, then the consent line, which covers Connect and the typed code's Connect with this code
 *   alike: v392 FIX-EXT2 put back what v3.9.2's E-2 had folded under one line); Connect (auth/startPairing) and
 *   the pairing's countdown; the typed code (auth/redeemCode), which the set-up view's "type a code" opens
 *   (#settings-connection); "Connected as …" and Disconnect (auth/disconnect); expired, revoked, a version mismatch
 *   and refused storage access, each said in plain words.
 * - jr6 (the owner, 2026-11-10): Sign-up Information (ui/page/signup.tsx), right after the connection: the job-site email
 *   and password kept in this browser, the rules' checklist, Generate strong password, Save, Delete and the one-time
 *   Import from TailorIT. Its card is `#settings-signup`, which the sidebar's link and the no-sign-in toast open: the
 *   sidebar on a job site's page draws no password box (ui/page/signup-slot.ts), so its Autofill Information dialog
 *   links here.
 * Gone from this page with the move: the modes, Queue, Documents (the dialog's Cover Letter & Resume), Auto-apply, Job
 * postings and Company career sites (the Settings' TailorIT group: the first-run notice says each can be turned off),
 * Consent boxes, AI help and Saved runs (the Settings' rows); and, as the owner asked, Interpretations and Anonymous
 * counters, whose stored settings stay as they are (off for the counters unless turned on before).
 * v4 ui (the owner, 2026-11-07: "all explanation will be tooltip"): each card's explanation is a "?" (HelpTip) beside
 * its title; the first-run disclosure stays as text (v3.2 EXT, E5: its summary, the full notice one click away).
 * 2026-12-07 (docs/SPEC-AMENDMENTS.md §32): after the note, a link to the practice page (shared/tutorial.ts).
 */
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { formatConnectCode, normalizeConnectCode } from '../../contract/tailorit/connect';
import type { ErrorCode } from '../../messaging/envelope';
import type { PagePlatform } from '../../platform/types';
import { COPY } from '../../shared/copy';
import { TUTORIAL_PAGE } from '../../shared/tutorial'; // 2026-12-07 (§32)
import { LogoMark, Wordmark } from '../brand/Logo';
import { DisclosureChanged, DisclosureText } from '../page/disclosure';
import { HelpTip } from '../page/HelpTip';
import { request } from '../page/request';
import { SignUpFields } from '../page/signup';
import { SIGNUP_COPY } from '../page/signup-copy';
import { useAuthStatus, type AuthState } from '../page/use-auth';
import { animationFrames, clockText, useSecondsLeft, type FrameScheduler } from './countdown';

const TEXT = COPY.options;

export interface OptionsProps {
  platform: PagePlatform;
  /** The clock (ms), for the pairing countdown. */
  now?: () => number;
  /** When the countdown repaints: the browser's animation frames by default. */
  frames?: FrameScheduler;
}

export function Options({ platform, now = Date.now, frames = animationFrames }: OptionsProps) {
  const root = useRef<HTMLElement>(null);
  const auth = useAuthStatus(platform, root);
  // jr6: opened at a card (the sidebar's link and the no-sign-in toast: #settings-signup), that card is brought into
  // view once drawn (the page draws after the browser looked for the fragment).
  useEffect(() => {
    const doc = root.current?.ownerDocument;
    const hash = doc?.defaultView?.location.hash.slice(1) ?? '';
    if (/^settings-[a-z-]{1,40}$/.test(hash)) doc?.getElementById(hash)?.scrollIntoView?.({ block: 'start' });
  }, []);
  return (
    <main className="tia-page tia-options" ref={root}>
      <header className="tia-options__head">
        <LogoMark size={36} />
        {/* Reads exactly COPY.optionsTitle: the wordmark, then "Autofill settings". */}
        <h1 className="tia-options__title tia-brand__name">
          <Wordmark large />
          {' '}
          <span className="tia-brand__product">{COPY.brand.settings}</span>
        </h1>
      </header>
      <Connection platform={platform} auth={auth} now={now} frames={frames} />
      {/* jr6: Sign-up Information, after the connection. */}
      <Card title={SIGNUP_COPY.heading} name="signup" help={SIGNUP_COPY.help}>
        <SignUpFields platform={platform} onChanged={auth.refresh} accountEmail={auth.status?.account?.email ?? null} />
      </Card>
      <p className="tia-note" data-options-moved="">{TEXT.moved}</p>
      {/* 2026-12-07 (§32): the practice page (ui/tutorial), in a new tab. */}
      <p className="tia-note">
        <a href={platform.runtime.getURL(TUTORIAL_PAGE)} target="_blank" rel="noreferrer" data-open-tutorial="">
          {COPY.settingsView.tutorial}
        </a>
      </p>
    </main>
  );
}

/** One titled card of the page, with its explanation in a "?" beside the title (v4 ui). */
function Card({ title, children, name, help }: { title: string; children: ReactNode; name: string; help?: string }) {
  const id = useId();
  return (
    <section className="tia-card" aria-labelledby={id} data-card={name} id={`settings-${name}`}>
      <div className="tia-card__head">
        <h2 className="tia-card__title" id={id}>{title}</h2>
        {help !== undefined && <HelpTip text={help} topic={title} />}
      </div>
      {children}
    </section>
  );
}

/** What a refused auth/redeemCode means to the person. */
function redeemRefusal(error: ErrorCode, retryAfterSeconds?: number): string {
  if (error === 'bad_message') return TEXT.connection.codeInvalid;
  if (error === 'expired') return TEXT.connection.codeRefused;
  if (error === 'rate_limited') return TEXT.connection.rateLimited(retryAfterSeconds);
  return TEXT.connection.unreachable;
}

function Connection({ platform, auth, now, frames }: {
  platform: PagePlatform;
  auth: AuthState;
  now: () => number;
  frames: FrameScheduler;
}) {
  const { status } = auth;
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [working, setWorking] = useState(false);
  const codeId = useId();
  const pairingUntil = status !== null && status.connection !== 'connected' ? status.pairingExpiresAt : null;
  const left = useSecondsLeft(pairingUntil, now, frames);

  const connect = async () => {
    setWorking(true);
    setMessage(null);
    const answer = await request(platform, { v: 1, type: 'auth/startPairing' });
    setWorking(false);
    if (!answer.ok) setMessage({ text: TEXT.connection.openFailed, error: true });
    // The status now holds the pending pairing, whose countdown shows.
    auth.refresh();
  };

  const redeem = async () => {
    const normalized = normalizeConnectCode(code);
    if (normalized === null) {
      setMessage({ text: TEXT.connection.codeInvalid, error: true });
      return;
    }
    setWorking(true);
    setMessage(null);
    const answer = await request(platform, { v: 1, type: 'auth/redeemCode', code: formatConnectCode(normalized) });
    setWorking(false);
    if (answer.ok) {
      setCode('');
      auth.accept(answer.data);
    } else {
      setMessage({ text: redeemRefusal(answer.error, answer.retryAfterSeconds), error: true });
    }
  };

  /** The review: I understand, on the disclosure that changed since the person connected. */
  const acknowledge = async () => {
    setWorking(true);
    const answer = await request(platform, { v: 1, type: 'auth/acknowledgeDisclosure' });
    setWorking(false);
    if (answer.ok) auth.accept(answer.data);
    else auth.refresh();
  };

  const disconnect = async () => {
    setWorking(true);
    setMessage(null);
    const answer = await request(platform, { v: 1, type: 'auth/disconnect' });
    setWorking(false);
    if (answer.ok) {
      auth.accept(answer.data);
      setMessage({ text: TEXT.connection.disconnected, error: false });
    } else {
      setMessage({ text: COPY.panel.failed, error: true });
    }
  };

  return (
    <Card title={TEXT.connection.heading} name="connection">
      {status === null ? (
        <p className={auth.failed ? 'tia-error' : 'tia-note'}>{auth.failed ? COPY.panel.noAnswer : TEXT.loading}</p>
      ) : (
        <div data-connection={status.connection}>
          {status.storageAccess === 'refused' && <p className="tia-warning" role="alert">{TEXT.connection.storageRefused}</p>}
          {status.versionMismatch && <p className="tia-warning" role="alert">{TEXT.connection.versionMismatch}</p>}
          {status.connection === 'connected' ? (
            <>
              <p>
                {status.account
                  ? TEXT.connection.connectedAs(status.account.name, status.account.email)
                  : TEXT.connection.connectedNoAccount}
              </p>
              <p className="tia-note">
                {status.scopes.includes('profile:sensitive') ? TEXT.connection.sensitiveShared : TEXT.connection.sensitiveNotShared}
              </p>
              {status.disclosure === 'changed' && <DisclosureChanged onUnderstand={() => void acknowledge()} />}
              {status.expiresAt !== null && (
                <p className="tia-note">
                  {TEXT.connection.lastsUntil(new Date(status.expiresAt).toLocaleDateString(undefined, { dateStyle: 'long' }))}
                </p>
              )}
              <div className="tia-row-of-buttons">
                <button type="button" className="tia-button" disabled={working} onClick={() => void disconnect()}>
                  {TEXT.connection.disconnect}
                </button>
              </div>
            </>
          ) : (
            <>
              {status.connection === 'expired' && <p className="tia-warning">{TEXT.connection.expired}</p>}
              {status.connection === 'revoked' && <p className="tia-warning">{TEXT.connection.revoked}</p>}
              <div className="tia-disclosure" data-disclosure="">
                {/* v3.2 EXT (E5): the summary, the full notice one click away. v392 FIX-EXT2 (TailorIT's SP v392 FIXES
                    DX1; the ext review's HIGH-1, MEDIUM-2): as before v3.9.2, the summary stays in view and the consent
                    line after it ("Choosing Connect means you agree to this.") covers both Connect to TailorIT and
                    Connect with this code, each of which pairs. */}
                <h3 className="tia-disclosure__title">{TEXT.connection.disclosureHeading}</h3>
                <DisclosureText />
                <p className="tia-disclosure__consent" data-consent-line="">{TEXT.connection.consentLine}</p>
              </div>
              <div className="tia-row-of-buttons">
                <button type="button" className="tia-button tia-button--primary" disabled={working} onClick={() => void connect()}>
                  {TEXT.connection.connect}
                </button>
              </div>
              {pairingUntil !== null && left !== null && (
                <p className="tia-note" role="status" data-pairing={left > 0 ? 'waiting' : 'lapsed'}>
                  {left > 0 ? `${TEXT.connection.waiting} ${TEXT.connection.endsIn(clockText(left))}` : TEXT.connection.lapsed}
                </p>
              )}
              <form className="tia-code" onSubmit={(event) => {
                event.preventDefault();
                void redeem();
              }}>
                <span className="tia-field__head">
                  <label htmlFor={codeId} className="tia-field__name">{TEXT.connection.codeLabel}</label>
                  <HelpTip text={TEXT.connection.codeHelp} topic={TEXT.connection.codeLabel} id={`${codeId}-help`} />
                </span>
                <input id={codeId} className="tia-code__input" value={code} maxLength={24} autoComplete="off" spellCheck={false}
                  aria-describedby={`${codeId}-help`} disabled={working} onChange={(event) => setCode(event.target.value)} />
                <div>
                  <button type="submit" className="tia-button" disabled={working || code.trim() === ''}>
                    {TEXT.connection.codeSubmit}
                  </button>
                </div>
              </form>
            </>
          )}
          {message !== null && (
            <p className={message.error ? 'tia-error' : 'tia-note'} role={message.error ? 'alert' : 'status'}>{message.text}</p>
          )}
        </div>
      )}
    </Card>
  );
}
