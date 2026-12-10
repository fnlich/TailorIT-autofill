/*
 * 2026-12-09 (the owner's D8: "Every hold of Auto becomes visible (why Submit or Sign-in act as Manual, and how to fix
 * it); the on-page sidebar still cannot raise autonomy but says so and opens the Options page"): the lines the panel's
 * main view, its Settings and the options page show while a mode the person chose Auto acts as Manual (AuthStatus.holds,
 * the worker's own rule: the notice not acknowledged, no job-site password saved), each with the link that opens the
 * settings page at what fixes it: the updated notice (#settings-notice) or Sign-up Information (#settings-signup). The
 * agent's window and a queued tab hold nothing else that the person could fix there.
 * A link is an ordinary one to the extension's settings page, in a new tab: from Chrome's side panel the browser opens
 * it; in the sidebar on the page its click gate (content/ui/sidebar.ts) has the worker open it (sidebar/options), on the
 * person's trusted, seen click alone; on the settings page itself it is the card's own fragment.
 */
import type { ReactNode } from 'react';
import type { Settings } from '../../core/types/settings';
import type { AuthStatus, HoldReason } from '../../messaging/page-schemas';
import { COPY } from '../../shared/copy';

/** The settings page's cards a line opens (options/Options.tsx gives each its id). */
export const SETTINGS_SECTIONS = {
  /** The updated notice, first on the page while it waits for I understand. */
  notice: 'settings-notice',
  connection: 'settings-connection',
  signup: 'settings-signup',
  /** Submit, Sign-in and the rules that leave a job for the person: what the sidebar on the page cannot turn on. */
  modes: 'settings-modes',
} as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[keyof typeof SETTINGS_SECTIONS];

/** Where each hold is fixed. */
export const HOLD_FIX: Record<HoldReason, SettingsSection> = {
  disclosure: SETTINGS_SECTIONS.notice,
  password: SETTINGS_SECTIONS.signup,
};

/** A mode the person chose Auto that acts as Manual now, and why (the reasons in the order they are fixed). */
export interface HeldMode {
  mode: 'submit' | 'signIn';
  reasons: readonly HoldReason[];
}

/** The modes chosen Auto (in `settings`) that act as Manual now (by `status`, while connected). */
export function heldModes(settings: Pick<Settings, 'modes'> | null, status: AuthStatus | null): HeldMode[] {
  const holds = status?.connection === 'connected' ? status.holds : undefined;
  if (settings === null || holds === undefined) return [];
  return (['submit', 'signIn'] as const).filter((mode) => settings.modes[mode] === 'auto' && holds[mode].length > 0)
    .map((mode) => ({ mode, reasons: holds[mode] }));
}

/** A link to the settings page at `section`. `optionsUrl`: the page's own address (options.html); '' on the settings
 *  page itself, where the link is the card's fragment. */
export function SettingsLink({ optionsUrl, section, children }: { optionsUrl: string; section: SettingsSection;
  children: ReactNode }) {
  const own = optionsUrl === '';
  return (
    <a className="tia-linkbutton" href={`${optionsUrl}#${section}`} data-settings-card={section}
      {...(own ? {} : { target: '_blank', rel: 'noreferrer' })}>{children}</a>
  );
}

/** One held mode's line: why it acts as Manual, and the link to its first fix (none without `optionsUrl`). */
export function HeldLine({ held, optionsUrl, className = 'tia-held' }: { held: HeldMode; optionsUrl?: string | undefined;
  className?: string }) {
  const [first] = held.reasons;
  return (
    <p className={className} data-held={held.mode} data-held-reasons={held.reasons.join(' ')}>
      {COPY.options.modes.held.line(held.mode, held.reasons)}
      {first !== undefined && optionsUrl !== undefined && (
        <>
          {' '}
          <SettingsLink optionsUrl={optionsUrl} section={HOLD_FIX[first]}>{COPY.options.modes.held.fix[first]}</SettingsLink>
        </>
      )}
    </p>
  );
}

/** The panel's main view: every held mode's line, as one strip (nothing when none is held). */
export function HeldStrip({ held, optionsUrl }: { held: readonly HeldMode[]; optionsUrl: string }) {
  if (held.length === 0) return null;
  return (
    <div className="tia-strip tia-held-strip" data-strip="auto-held" data-tone="warning" role="status">
      {held.map((each) => <HeldLine key={each.mode} held={each} optionsUrl={optionsUrl} />)}
    </div>
  );
}
