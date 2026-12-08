/*
 * v4 ui: the side panel's set-up view (the owner, 2026-11-07: "If extension is not logged in, show (1. Setup TailorIT
 * account, 2. Complete the profile details). If profile is not completed, only show Complete the profile details";
 * Jobright's screenshot 1, in TailorIT's words and teal). Centred: a bolt, "Autofill with TailorIT", one line, then the
 * steps as cards, each with a teal tick pill when done or a dark GO pill, and a "?" holding its explanation:
 *
 * 1. "Set up your TailorIT account" (only while the view was entered not connected): GO starts pairing
 *    (auth/startPairing, as the options page's Connect does: TailorIT's connect page opens, where a person without an
 *    account signs up); until v3.9.2 it first unfolded the first-run disclosure with a Connect of its own (below). While
 *    the pairing waits, the pill reads "Waiting…" and a link opens the options page's connect section for the typed
 *    code. An expired or revoked connection shows GO again, the reason in the step's "?".
 * 2. "Complete your profile details": GO (until v3.9.2 the panel's profile editor, Profile.tsx) opens TailorIT's
 *    Settings › Autofill; its "?" lists what is missing. GO waits for step 1.
 *
 * Then "Start applying", grey until both are done (or, once connected, the profile could not be read: the v4 review,
 * M-L6, nothing locks the person out); it opens the main view. The panel decides when this view shows
 * (Panel.tsx). No gear here (Jobright has none). It shows no value: the account's name only, in the done step's "?".
 * v3.2 EXT (E5, the owner: "all description should be ?tooltip"): the line under the heading is the heading's "?"; a
 * step's "?" says only why it shows GO again, or what is still missing, where it can; the disclosure is its summary
 * with the full notice one click away (ui/page/disclosure.tsx DisclosureText).
 * v3.9.2 (the owner: "if user click `Go` in SetUp Your TailorIT Account, turn on `connect with extension` on new tab (not
 * showing description) ... if user click `Go` in `Complete Your Profile`, turn on `Autofill` page (like `Open in
 * TailorIT`) directly on new tab"; DECISIONS E-1, E-4):
 * - Step 1's GO pairs at once (auth/startPairing: TailorIT's Settings › Autofill › Extension opens in a new tab, ready
 *   for its Connect the extension). The first-run disclosure stays before it as one visible line under the step, "By
 *   pressing GO you agree to TailorIT Autofill's notice.", the notice folded under that line (ConsentFold: the
 *   summary, then the full notice); pressing GO is the agreement, as Connect's was. Nothing unfolds first. v392
 *   FIX-EXT2 (TailorIT's SP v392 FIXES DX1): that line goes on to name what is read and sent, with the summary's own
 *   line ("…: it tells your TailorIT which job page you are on, which postings look closed, and new job postings you
 *   open for it to add (unless you turn those off)."); the typed code's link opens the options page, whose summary and
 *   consent line show before its Connect with this code.
 * - Step 2's GO, once connected, is a link: TailorIT's Settings › Autofill (the profile) in a new tab, as the editor's
 *   Open In TailorIT. The panel reads the profile check again when the person comes back (profile-check.ts).
 *
 * 2026-12-07 (the owner: "make the tutorial page so that a new user can see and know how to work it";
 * docs/SPEC-AMENDMENTS.md §32): "See How It Works" under the steps, whether or not they are done: the practice page
 * (shared/tutorial.ts TUTORIAL_PAGE) in a new tab, a plain link as the typed code's is (the sidebar on the page sends
 * it to the worker: content/ui/sidebar.ts).
 */
import { useId, useState } from 'react';
import type { AuthStatus } from '../../messaging/schemas';
import type { PagePlatform } from '../../platform/types';
import { COPY } from '../../shared/copy';
import { TUTORIAL_PAGE } from '../../shared/tutorial'; // 2026-12-07 (§32)
import { Icon } from '../brand/Icon';
import { clockText, useSecondsLeft } from '../options/countdown';
import { ConsentFold } from '../page/disclosure';
import { animationFrames, type FrameScheduler } from '../page/frames';
import { HelpTip } from '../page/HelpTip';
import { request } from '../page/request';
import type { ProfileCheck } from './profile-check';

const WORDS = COPY.setup;

export interface SetupViewProps {
  platform: PagePlatform;
  status: AuthStatus;
  /** auth/status read again (after Connect). */
  refresh(): void;
  profile: ProfileCheck;
  /** Whether step 1 shows: the set-up view was entered not connected (the panel keeps it across the editor), so both
   *  steps stay, ticked, once done. */
  withAccount: boolean;
  /** v3.9.2 (E-4): GO on step 2: TailorIT's Settings › Autofill (the profile), opened in a new tab. */
  autofillUrl: string;
  /** Start applying: the main view. */
  onStart(): void;
  /** The options page, for the typed code. */
  settingsUrl: string;
  now: () => number;
  frames?: FrameScheduler;
}

export function SetupView({ platform, status, refresh, profile, withAccount, autofillUrl, onStart, settingsUrl, now,
  frames = animationFrames }: SetupViewProps) {
  const headingId = useId();
  const connected = status.connection === 'connected';
  const [connecting, setConnecting] = useState(false);
  const [failed, setFailed] = useState(false);
  const pairingUntil = connected ? null : status.pairingExpiresAt;
  const left = useSecondsLeft(pairingUntil, now, frames);
  const waiting = pairingUntil !== null && (left === null ? pairingUntil > now() : left > 0);
  const profileDone = connected && profile.state === 'read' && profile.gaps.length === 0;
  // The v4 review (M-L6): a profile that could not be read never locks the person out (the fill reads it itself), here
  // either: once connected, Start applying opens, step 2 still a GO whose "?" says it could not be read.
  const unreadable = connected && profile.state === 'unreadable';
  const ready = connected && (profileDone || unreadable);

  const connect = async () => {
    setConnecting(true);
    setFailed(false);
    const answer = await request(platform, { v: 1, type: 'auth/startPairing' });
    setConnecting(false);
    if (!answer.ok) setFailed(true);
    // The status now holds the pending pairing.
    refresh();
  };

  // v3.2 EXT (E5): one sentence each: the reason where there is one, else what the step does.
  const accountHelp = connected ? WORDS.accountDone(status.account?.name ?? null)
    : status.connection === 'expired' ? WORDS.accountExpired
      : status.connection === 'revoked' ? WORDS.accountRevoked : WORDS.accountHelp;
  const missing = profile.state === 'read' ? profile.gaps.map((gap) => WORDS.gaps[gap]) : [];
  const profileHelp = profileDone ? WORDS.profileDone : unreadable ? WORDS.profileUnreadable
    : missing.length > 0 ? WORDS.profileMissing(missing) : WORDS.profileHelp;

  return (
    <section className="tia-setup" aria-labelledby={headingId} data-setup="">
      <Icon name="bolt" size={44} className="tia-icon tia-setup__bolt" />
      <div className="tia-setup__head">
        <h2 className="tia-setup__heading" id={headingId}>{WORDS.heading}</h2>
        <HelpTip text={WORDS.intro} topic={WORDS.heading} />
      </div>
      <ol className="tia-setup__steps" aria-label={WORDS.steps}>
        {withAccount && (
          <li className="tia-step" data-step="account" data-step-state={connected ? 'done' : waiting ? 'waiting' : 'go'}>
            <div className="tia-step__row">
              <span className="tia-step__number" aria-hidden="true">1</span>
              <span className="tia-step__name">{WORDS.account}</span>
              <HelpTip text={accountHelp} topic={WORDS.account} />
              {connected ? <DonePill step={WORDS.account} /> : waiting ? (
                <span className="tia-step__pill tia-step__pill--waiting" role="status"
                  aria-label={WORDS.waitingLabel(WORDS.account)}>{WORDS.waiting}</span>
              ) : (
                // v3.9.2 (E-1): GO pairs at once; the consent line under the row says pressing it agrees.
                <button type="button" className="tia-step__pill tia-step__pill--go" aria-label={WORDS.goLabel(WORDS.account)}
                  data-step-action="account" disabled={connecting} onClick={() => void connect()}>{WORDS.go}</button>
              )}
            </div>
            {!connected && !waiting && <ConsentFold button={WORDS.go} scroll />}
            {!connected && waiting && (
              <p className="tia-step__more">
                {left !== null && left > 0 && <span>{COPY.options.connection.endsIn(clockText(left))}</span>}
                <a href={`${settingsUrl}#settings-connection`} target="_blank" rel="noreferrer" data-open-settings="connect">
                  {WORDS.typeCode}
                </a>
              </p>
            )}
          </li>
        )}
        <li className="tia-step" data-step="profile" data-step-state={profileDone ? 'done' : 'go'}>
          <div className="tia-step__row">
            <span className="tia-step__number" aria-hidden="true">{withAccount ? 2 : 1}</span>
            <span className="tia-step__name">{WORDS.profile}</span>
            <HelpTip text={profileHelp} topic={WORDS.profile} />
            {profileDone ? <DonePill step={WORDS.profile} /> : connected ? (
              // v3.9.2 (E-4): TailorIT's Settings › Autofill in a new tab (rel noreferrer: a fresh tab, on the person's own
              // profile, never a shared one TailorIT's tab had chosen).
              <a href={autofillUrl} target="_blank" rel="noreferrer" className="tia-step__pill tia-step__pill--go"
                aria-label={WORDS.goLabel(WORDS.profile)} data-step-action="profile" data-tailorit-link="autofill">
                {WORDS.go}
              </a>
            ) : (
              <button type="button" className="tia-step__pill tia-step__pill--go" aria-label={WORDS.goLabel(WORDS.profile)}
                data-step-action="profile" disabled>{WORDS.go}</button>
            )}
          </div>
        </li>
      </ol>
      {failed && <p className="tia-feedback" role="status">{COPY.options.connection.openFailed}</p>}
      {/* 2026-12-07 (§32): the practice page, before connecting too (it reads nothing it needs a connection for). */}
      <a className="tia-linkbutton tia-setup__tutorial" href={platform.runtime.getURL(TUTORIAL_PAGE)} target="_blank"
        rel="noreferrer" data-open-tutorial="">{WORDS.tutorial}</a>
      <button type="button" className="tia-cta tia-setup__start" disabled={!ready} data-action="start-applying"
        onClick={onStart}>{WORDS.start}</button>
    </section>
  );
}

/** A done step's teal pill with its tick. */
function DonePill({ step }: { step: string }) {
  return (
    <span className="tia-step__pill tia-step__pill--done" role="img" aria-label={WORDS.doneLabel(step)}>
      <Icon name="tick" size={16} className="tia-icon" />
    </span>
  );
}
