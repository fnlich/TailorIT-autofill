/*
 * v4 ui: the side panel's Settings view (the owner, 2026-11-07: "If setting is clicked, only show setting. so back
 * button will be needed to back to main. setting includes Autofill information"; Jobright's screenshot 5, in TailorIT's
 * words and teal). It replaces everything under the panel's head: a round ✕ and "Settings" (back to the main view),
 * then the modes as radio-card groups, each title with a "?" holding its explanation (src/ui/page/modes.tsx, the same
 * groups the options page draws), then "Autofill information" (the profile editor; its Back returns here), the account
 * ("Connected as …") and "All settings" (the options page), and a full-width Save pinned at the bottom.
 *
 * The choices are a draft until Save: Save is grey until something changed, and saves with settings/save {settings,
 * base}, `base` being the settings this view last read (the audit's M4: the worker applies only the change, so a change
 * made meanwhile elsewhere is kept). What the worker stored is shown after. ✕ discards an unsaved change. Settings the
 * worker says changed elsewhere while nothing here is changed are shown at once.
 * v1.4 F (PLAN decision 18): "Documents" after the modes, the templates a tailored resume and its letter are written on
 * (ui/page/documents.tsx), with a Save of their own: they are the TailorIT profile's, not this browser's settings.
 * v1.5 QX (PLAN decision 10; the owner, 2026-11-10: "settings order: all settings(top right), connected status,
 * Autofill Information, Documents templates, queue settings, autofill settings"): "All Settings" at the head's right;
 * then the connection ("Connected as …", or not connected); "Autofill Information"; Documents; Queue Settings (the
 * sequential auto-apply's, ui/page/modes.tsx QueueFields); Autofill Settings (the modes). The queue's and the modes'
 * choices are one draft, saved together with Save; each radio group's cards side by side, two to a row.
 * jr6 (the owner, 2026-11-10: "user can set and manage the password on extension settings"): "Sign-up Information"
 * right after Autofill Information. In Chrome's side panel its fields (ui/page/signup.tsx, given by the page through
 * ui/page/signup-slot.ts), saved on their own; in the sidebar on the page, which no password box may reach, whether a
 * password is saved (AuthStatus.signUp) and a link to the settings page's card alone.
 * 2026-12-06 (the owner: "there is only `Connect with ...`, Autofill Information, Autofill Settings, Queue Settings";
 * "all settings page is useless. all settings will be on settings"): no "All Settings" link. The connection ("Connected
 * with …", Disconnect), Autofill Information (its dialog over this view: ui/panel/Profile.tsx, which now holds Sign-up
 * Information and the documents' templates as two of its categories), Autofill Settings (every setting, the options
 * page's included, as rows: ui/page/modes.tsx, setting-rows.tsx, settings-extras.tsx), then Queue Settings. The
 * settings are still one draft saved with Save; Auto-apply's, the job postings' and the saved runs' controls act at once.
 *
 * 2026-12-07 (docs/SPEC-AMENDMENTS.md §32): "How TailorIT Autofill Works" under Autofill Information, a row that opens
 * the practice page (shared/tutorial.ts TUTORIAL_PAGE) in a new tab, whether or not the settings have been read.
 * 2026-12-09 (the owner's D8): under Submit and Sign-in, why a mode chosen Auto acts as Manual (AuthStatus.holds) or
 * why Sign-in's Auto cannot be chosen, with a link to the settings page's card that fixes it (ui/page/modes.tsx).
 */
import { useId, useState } from 'react';
import type { Settings } from '../../core/types/settings';
import type { AuthStatus } from '../../messaging/schemas';
import type { PagePlatform } from '../../platform/types';
import { COPY } from '../../shared/copy';
import { TUTORIAL_PAGE } from '../../shared/tutorial'; // 2026-12-07 (§32)
import { Icon } from '../brand/Icon';
import { ModesFields, QueueFields, signInAvailability } from '../page/modes';
import { request } from '../page/request';
import { AutoApplyRows, ConnectionRow, SavedRunsRow, TailorItRows } from '../page/settings-extras';

const WORDS = COPY.settingsView;

/** Whether two settings say the same. */
const same = (a: Settings, b: Settings) => JSON.stringify(a) === JSON.stringify(b);

export interface SettingsViewProps {
  platform: PagePlatform;
  /** The settings as the panel last read them (null: not read yet). */
  settings: Settings | null;
  status: AuthStatus | null;
  /** ✕: back to the main view, an unsaved change dropped. */
  onClose(): void;
  /** What the worker stored after a Save. */
  onSaved(settings: Settings): void;
  /** "Autofill Information": its dialog, over this view. */
  onAutofillInfo(): void;
  /** 2026-12-06: what Disconnect (or I understand) answered, for the panel. */
  onStatus?(status: AuthStatus): void;
}

export function SettingsView({ platform, settings, status, onClose, onSaved, onAutofillInfo, onStatus }: SettingsViewProps) {
  const headingId = useId();
  /** What this view last read or saved (the save's base), and the person's draft over it. */
  const [base, setBase] = useState<Settings | null>(settings);
  const [draft, setDraft] = useState<Settings | null>(settings);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const dirty = base !== null && draft !== null && !same(base, draft);

  // The panel read the settings (first, or again after a change elsewhere): shown at once while nothing is changed
  // here; a draft in progress keeps its base, so its Save applies only its own change. (React's pattern for state that
  // follows a prop: adjusted while rendering, once per new read.)
  const [seen, setSeen] = useState(settings);
  if (settings !== seen) {
    setSeen(settings);
    if (settings !== null && (base === null || draft === null || same(base, draft))) {
      setBase(settings);
      setDraft(settings);
    }
  }

  const save = async () => {
    if (draft === null || base === null || !dirty) return;
    setSaving(true);
    setNote(null);
    const answer = await request(platform, { v: 1, type: 'settings/save', settings: draft, base });
    setSaving(false);
    if (answer.ok) {
      setBase(answer.data.settings);
      setDraft(answer.data.settings);
      setNote(WORDS.saved);
      onSaved(answer.data.settings);
    } else {
      setNote(WORDS.notSaved);
    }
  };

  const change = (next: Settings) => {
    setNote(null);
    setDraft(next);
  };

  return (
    <section className="tia-settings" aria-labelledby={headingId} data-settings-view="">
      <div className="tia-settings__head">
        <button type="button" className="tia-roundbutton" aria-label={WORDS.close} title={WORDS.close}
          data-action="close-settings" onClick={onClose}>
          <Icon name="close" size={16} />
        </button>
        <h2 className="tia-settings__heading" id={headingId}>{WORDS.heading}</h2>
      </div>
      <div className="tia-settings__body">
        {/* 2026-12-06 (the owner's order): 1. the connection. */}
        <ConnectionRow platform={platform} status={status} onChanged={(next) => onStatus?.(next)} />
        {/* 2. Autofill Information: its dialog (Personal, Work Experience & Education, Language & Certification,
            Preference, Sign-up Information, Cover Letter & Resume). */}
        <div className="tia-settings__links" data-settings-section="autofill-info">
          <button type="button" className="tia-linkrow" data-open-profile="" aria-haspopup="dialog" onClick={onAutofillInfo}>
            <Icon name="person" size={18} className="tia-icon tia-linkrow__icon" />
            <span className="tia-linkrow__label">{WORDS.autofillInfo}</span>
            <Icon name="chevron-right" size={16} className="tia-icon tia-linkrow__chevron" />
          </button>
          {/* 2026-12-07 (§32): the practice page, in a new tab. */}
          <a className="tia-linkrow" href={platform.runtime.getURL(TUTORIAL_PAGE)} target="_blank" rel="noreferrer"
            data-open-tutorial="">
            <Icon name="play" size={18} className="tia-icon tia-linkrow__icon" />
            <span className="tia-linkrow__label">{WORDS.tutorial}</span>
            <Icon name="chevron-right" size={16} className="tia-icon tia-linkrow__chevron" />
          </a>
        </div>
        {draft === null ? <p className="tia-note" role="status">{WORDS.loading}</p> : (
          <>
            {/* 3. Autofill Settings: every setting, in groups. */}
            <section className="tia-settings__section" data-settings-section="autofill"
              aria-labelledby={`${headingId}-autofill`}>
              <h3 className="tia-card__title" id={`${headingId}-autofill`}>{WORDS.autofill}</h3>
              {/* 2026-12-09 (the owner's D8): the holds and the settings page's address, for the lines under Submit
                  and Sign-in (the sidebar's links go through its click gate). */}
              <ModesFields settings={draft} disabled={saving} signIn={signInAvailability(status)} stored={base}
                holds={status?.connection === 'connected' ? status.holds : undefined}
                optionsUrl={platform.runtime.getURL('/options.html')} onChange={change} extras={{
                  autoApply: <AutoApplyRows platform={platform} status={status} />,
                  tailorit: <TailorItRows platform={platform} />,
                  data: <SavedRunsRow platform={platform} />,
                }} />
            </section>
            {/* 4. Queue Settings. */}
            <section className="tia-settings__section" data-settings-section="queue" aria-labelledby={`${headingId}-queue`}>
              <h3 className="tia-card__title" id={`${headingId}-queue`}>{WORDS.queue}</h3>
              <QueueFields settings={draft} disabled={saving} onChange={change} />
            </section>
          </>
        )}
      </div>
      <div className="tia-settings__foot">
        {note !== null && <p className="tia-settings__note" role="status">{note}</p>}
        <button type="button" className="tia-cta tia-settings__save" disabled={!dirty || saving} data-action="save-settings"
          onClick={() => void save()}>
          {saving && <Icon name="spinner" size={18} className="tia-icon tia-spin" />}
          {saving ? WORDS.saving : WORDS.save}
        </button>
      </div>
    </section>
  );
}
