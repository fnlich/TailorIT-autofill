/*
 * The modes (v3 Phase 3, docs/SPEC-AMENDMENTS.md §12), as the person chooses them: one group of choices per mode. The
 * options page's Modes card saves each choice at once; the side panel's Settings view (v4 ui) gathers them and saves
 * with its Save. Both draw this, so the two always read the same.
 *
 * v4 ui (the owner, 2026-11-07, Jobright's Settings view: screenshot 5): each group is a title with a "?" (HelpTip)
 * holding its explanation, then its choices as radio cards, one per line on a grey card, the chosen one's dot filled
 * with TailorIT's teal. In the side panel's order: Autofill after page turn (Automatically / Manually), Default view
 * (Expanded / Minimized), Next page, Submit, Sign-in (Manual / Auto, since v3 Phase 5), Consent boxes (All agreements /
 * Required only), AI answers (All / Profile only), Résumé already on the page (Keep it / Upload mine again), Record
 * applications I submit myself (On / Off), (v1.3, settings version 9) Keep my submitted answers in TailorIT (On / Off),
 * (snapshot round 2, settings version 7) When a list has no match (Choose its
 * Other / Leave it empty) and TailorIT notifications on the page (Until I close them / 30, 10 or 5 seconds / Never
 * show them), and (v3 Phase 5) the skip rules Submit mode Auto and the auto-apply agent read, each a box. Sign-in's Auto can be chosen only while it may act (signInAvailability: connected, and,
 * jr6, a job-site password saved in this browser's Sign-up Information (the connection's credentials:read before), the
 * disclosure acknowledged); otherwise its card is disabled and the group's "?" says why, and the worker refuses a save
 * of it and holds it Manual anyway.
 * v5 p1-shell (settings version 8): "Where the panel shows" (On the page / Chrome's side panel) is drawn right after
 * Default view, whose choices now say whether the sidebar opens by itself; the options page shows it here too.
 * v5 p1-shell (the review's S7): in the sidebar on the page (ui/panel/on-page.tsx), a choice that lets the extension act
 * more on its own than the settings as stored (`stored`) cannot be made: Submit's and Sign-in's Auto, and turning a
 * skip rule off; the group's "?" says where it is made, and the worker refuses such a save from the sidebar anyway.
 * v1.5 QX (PLAN decision 10; the owner, 2026-11-10: "radio buttons should be located as horizontal(not vertical). if
 * the number is bigger than 2, 2 by 2"): each radio group's cards side by side, two to a row (page/styles.ts), the skip
 * rules' boxes one per line. And (settings version 11) QueueFields: the sequential auto-apply's settings, the seconds
 * between tabs and added each time (with the waits they make), Autofill when a queued tab opens, and how many queued
 * tabs may be open at once; drawn in the panel's Settings view before the modes, and in Options' Queue card.
 * 2026-12-06 (the owner: "I recommend attached image style and checkbox for settings"; "all settings will be on
 * settings"): the radio cards go. Each Manual/Auto choice is a row of its name, its "?", a hand, a switch and a robot
 * (setting-rows.tsx ModeSwitch: on is Auto); every other two-way choice is a box named for what it does when ticked
 * (Open the panel by itself, Tick every agreement box...); Notifications is a list. The options page's AI help, the
 * agreement kinds, Ask before editing an uploaded resume, Auto-apply and the job postings' switches join them, in groups
 * (Filling, The Panel, Answers And AI, Agreement Boxes, Auto-Apply, TailorIT, Saved Runs), all in the panel's Settings.
 * 2026-12-09 (the owner's D8: "Every hold of Auto becomes visible (why Submit or Sign-in act as Manual, and how to fix
 * it); the on-page sidebar still cannot raise autonomy but says so and opens the Options page"): under Submit's and
 * Sign-in's rows a line says why Auto acts as Manual (AuthStatus.holds: holds.tsx) or why Sign-in's Auto cannot be
 * chosen now, and in the sidebar on the page that Auto (or a skip rule off) is chosen on the settings page, each with the
 * link that opens the settings page at what fixes it. AutoFields draws those rows alone, for the options page's card
 * (`#settings-modes`), where Auto can be chosen. And (settings version 13, the owner's D1) "Keep within the job's
 * posted salary range", beside the AI answer settings.
 * 2026-12-16 (settings version 14, docs/SPEC-AMENDMENTS.md §64; the owner: "user can set on extension advanced settings:
 * 1. workday - workday apply method: manually, autofill on workday - when skills input is filled ... - when each job
 * description is filled ... 2. ultipro/oraclecloud - ..."): AdvancedFields, the Advanced Settings group after TailorIT:
 * how a Workday application starts (Apply Manually / Autofill with Resume), then for Workday, and for UltiPro and Oracle
 * Cloud together as the owner listed them, when the skills box and each job's description are filled (Always / Only
 * when empty / Only when empty and required / Never). The two UltiPro-and-Oracle lists set both platforms' choices.
 */
import { useId, useState, type ReactNode } from 'react';
import { useOnPage } from '../panel/on-page';
import { CONSENT_CATEGORIES } from '../../core/enums';
import {
  FILL_WHEN_CHOICES, MODE_CHOICES, QUEUE_LIMITS, WORKDAY_APPLY_CHOICES, type FillWhen, type Modes, type PanelPlace,
  type PanelView, type PlatformFillChoices, type QueueAutofill, type QueueSettings, type SalaryDecider, type Settings,
  type WorkdayApply,
} from '../../core/types/settings';
import type { AuthStatus } from '../../messaging/schemas';
import { COPY } from '../../shared/copy';
import { HelpTip } from './HelpTip';
import { HeldLine, SETTINGS_SECTIONS, SettingsLink, type SettingsSection } from './holds'; // 2026-12-09 (D8)
import { ModeSwitch, SettingCheck, SettingGroup, SettingSelect } from './setting-rows';

const WORDS = COPY.options.modes;

/** The modes shown now, in the order they are drawn (the view is drawn second, after Autofill after page turn). */
export const SHOWN_MODES = ['afterPageTurn', 'next', 'submit', 'signIn', 'consents', 'ai', 'resumeOnPage', 'recordOwn',
  // v1.3 B (settings version 9): beside Record applications I submit myself, which it follows.
  'keepAnswers', 'noMatch', 'notifications'] as const satisfies ReadonlyArray<keyof Modes>;
type ShownMode = (typeof SHOWN_MODES)[number];

/** The skip rules, in the order they are drawn. */
export const SKIP_RULES = ['requiredEmpty', 'noAi', 'legalGuess'] as const satisfies
  ReadonlyArray<keyof Modes['agentSkip']>;

/** Why Sign-in's Auto cannot be chosen now, or null when it can (v3 Phase 5; jr6: 'password' for 'scope'). */
export type SignInBlock = 'connection' | 'password' | 'disclosure';

/** Sign-in's Auto may be chosen while connected, a job-site password is saved in this browser (jr6: the coordinator's
 *  reading of the owner's "if password is setted, user can't set signup auto", an owner question) and the disclosure
 *  was acknowledged. 2026-12-09 (the owner's D1b): the notice Sign-in reads (AuthStatus.holds), so a notice changed
 *  about pay alone never blocks it; an older worker's status, holding no holds, reads the notice changed as before. */
export function signInAvailability(status: AuthStatus | null): SignInBlock | null {
  if (status === null || status.connection !== 'connected') return 'connection';
  if (status.signUp !== 'set') return 'password';
  if (status.holds !== undefined ? status.holds.signIn.includes('disclosure') : status.disclosure === 'changed') {
    return 'disclosure';
  }
  return null;
}

/** What a Sign-in block says. */
const SIGN_IN_BLOCKS: Record<SignInBlock, string> = {
  connection: WORDS.signIn.needsConnection,
  password: WORDS.signIn.needsPassword,
  disclosure: WORDS.signIn.needsDisclosure,
};

/** 2026-12-09 (D8): where a Sign-in block is fixed on the settings page. */
const SIGN_IN_FIX: Record<SignInBlock, SettingsSection> = {
  connection: SETTINGS_SECTIONS.connection,
  password: SETTINGS_SECTIONS.signup,
  disclosure: SETTINGS_SECTIONS.notice,
};

/** A mode's words: its name, its help, and each choice's name. */
function wordsOf(mode: ShownMode): { name: string; help: string; choices: Record<string, string> } {
  const { name, help, ...rest } = WORDS[mode];
  const choices: Record<string, string> = {};
  for (const choice of MODE_CHOICES[mode]) choices[choice] = (rest as Record<string, string>)[choice] ?? choice;
  return { name, help, choices };
}

/** What Settings places in a group beside the settings' own rows (2026-12-06): controls of the worker's own switches,
 *  saved at once (Auto-apply's, the job postings', the saved runs'). */
export interface ModesExtras {
  autoApply?: ReactNode;
  tailorit?: ReactNode;
  data?: ReactNode;
}

/** The consent kinds' and the AI's words (the options page's, which the panel's Settings took over on 2026-12-06). */
const OPTION_WORDS = COPY.options;
const ROWS = COPY.settingsView;

/** The choices of a mode as a list's (Notifications). */
const choicesOf = (mode: ShownMode) => {
  const words = wordsOf(mode);
  return MODE_CHOICES[mode].map((choice) => [choice, words.choices[choice] ?? choice] as const);
};

/** 2026-12-09 (the owner's D8): what Submit's and Sign-in's rows read beside the settings: why Sign-in's Auto cannot
 *  be chosen now (`signIn`, null: it can), why a mode acts as Manual whatever is chosen (`holds`: AuthStatus.holds), the
 *  settings as stored (`stored`, which in the sidebar on the page no choice may go beyond in what the extension does on
 *  its own), and the settings page's address for the lines' links (`optionsUrl`: '' on that page itself; none, the
 *  sidebar's own link, else no link). */
interface AutonomyProps {
  settings: Settings;
  disabled: boolean;
  onChange(next: Settings): void;
  signIn: SignInBlock | null;
  holds?: AuthStatus['holds'] | undefined;
  stored?: Settings | null | undefined;
  optionsUrl?: string | undefined;
}

/** Submit's or Sign-in's row, with the line under it (2026-12-09, D8): while it is chosen Auto and acts as Manual, why
 *  and what fixes it; while Sign-in's Auto cannot be chosen, why and what fixes it; in the sidebar on the page (S7),
 *  that Auto is chosen on the settings page. */
function AutonomySwitch({ mode, settings, disabled, onChange, signIn, holds, stored, optionsUrl }: AutonomyProps & {
  mode: 'submit' | 'signIn' }) {
  const onPage = useOnPage();
  const auto = settings.modes[mode] === 'auto';
  // S7: in the sidebar, Auto stays out of reach where the stored settings do not hold it.
  const elsewhere = onPage !== null && stored != null && stored.modes[mode] !== 'auto';
  const block = mode === 'signIn' ? signIn : null;
  const url = optionsUrl ?? onPage?.settingsUrl;
  const reasons = holds?.[mode] ?? [];
  const link = (section: SettingsSection, words: string) => (url === undefined ? null : (
    <>{' '}<SettingsLink optionsUrl={url} section={section}>{words}</SettingsLink></>
  ));
  let line: ReactNode = null;
  if (auto && reasons.length > 0) {
    line = <HeldLine held={{ mode, reasons }} optionsUrl={url} className="tia-setrow__line" />;
  } else if (!auto && block !== null) {
    line = (
      <p className="tia-setrow__line" data-blocked={block}>
        {SIGN_IN_BLOCKS[block]}{link(SIGN_IN_FIX[block], WORDS.held.blockedFix[block])}
      </p>
    );
  } else if (!auto && elsewhere) {
    line = (
      <p className="tia-setrow__line" data-held-elsewhere={mode}>
        {COPY.onPage.raise}{link(SETTINGS_SECTIONS.modes, COPY.onPage.openSettings)}
      </p>
    );
  }
  return (
    <ModeSwitch setting={`modes.${mode}`} name={WORDS[mode].name} help={WORDS[mode].help} auto={auto} disabled={disabled}
      blockedWhy={block !== null ? SIGN_IN_BLOCKS[block] : elsewhere ? COPY.onPage.raise : null}
      onChange={(on) => onChange({ ...settings, modes: { ...settings.modes, [mode]: on ? 'auto' : 'manual' } })}>
      {line}
    </ModeSwitch>
  );
}

/** 2026-12-09 (the owner's D8: "Unattended sign-in and account creation follow Sign-in Auto"): the auto-apply agent's
 *  and the queue's own limit, said while Sign-in acts as Manual (chosen, or held): nobody is there to sign in. */
function UnattendedSignIn({ settings, holds }: Pick<AutonomyProps, 'settings' | 'holds'>) {
  const manual = settings.modes.signIn !== 'auto' || (holds?.signIn.length ?? 0) > 0;
  return manual ? <p className="tia-note tia-setgroup__note" data-unattended-sign-in="">{WORDS.held.unattended}</p> : null;
}

/** 2026-12-09 (the owner's D8): the options page's card (`#settings-modes`): Submit, Sign-in and the rules that leave a
 *  job for the person, the choices that let the extension act on its own, which the sidebar on a job page cannot make. */
export function AutoFields(props: AutonomyProps) {
  const kept = useOnPage() !== null && props.stored != null ? props.stored.modes.agentSkip : null;
  return (
    <div className="tia-modes tia-setrows" data-modes="" data-auto-fields="">
      <AutonomySwitch mode="submit" {...props} />
      <AutonomySwitch mode="signIn" {...props} />
      <SkipRules settings={props.settings} disabled={props.disabled} onChange={props.onChange} kept={kept}
        optionsUrl={props.optionsUrl} />
      <UnattendedSignIn settings={props.settings} holds={props.holds} />
    </div>
  );
}

/** Every setting of Autofill Settings in its groups (2026-12-06; module header): each Manual/Auto choice a hand, a
 *  switch and a robot, every other a box, Notifications a list. `onChange` gets the whole settings with the one choice
 *  changed. `signIn`: why Sign-in's Auto cannot be chosen now (null: it can). `stored`: the settings as stored, which (in
 *  the sidebar on the page alone) no choice here may go beyond in what the extension does on its own (the header).
 *  2026-12-09 (D8): `holds` and `optionsUrl`, for the lines under Submit and Sign-in (AutonomyProps). */
export function ModesFields({ settings, disabled, onChange, signIn, stored, extras = {}, holds, optionsUrl }: {
  settings: Settings;
  disabled: boolean;
  onChange(next: Settings): void;
  /** Kept for the callers that named their controls apart; the rows need no group names. */
  idPrefix?: string;
  signIn: SignInBlock | null;
  stored?: Settings | null;
  extras?: ModesExtras;
  holds?: AuthStatus['holds'] | undefined;
  optionsUrl?: string | undefined;
}) {
  const onPage = useOnPage();
  const { modes, llm } = settings;
  const setModes = (patch: Partial<Modes>) => onChange({ ...settings, modes: { ...modes, ...patch } });
  const setLlm = (patch: Partial<Settings['llm']>) => onChange({ ...settings, llm: { ...llm, ...patch } });
  const autoSwitch = (mode: 'afterPageTurn' | 'next') => (
    <ModeSwitch setting={`modes.${mode}`} name={WORDS[mode].name} help={WORDS[mode].help} auto={modes[mode] === 'auto'}
      disabled={disabled} onChange={(auto) => setModes({ [mode]: auto ? 'auto' : 'manual' })} />
  );
  const box = <M extends 'consents' | 'ai' | 'resumeOnPage' | 'recordOwn' | 'keepAnswers' | 'noMatch'>(mode: M,
    on: Modes[M], off: Modes[M]) => (
    <SettingCheck setting={`modes.${mode}`} name={ROWS.checks[mode]} help={WORDS[mode].help} checked={modes[mode] === on}
      disabled={disabled} onChange={(checked) => setModes({ [mode]: checked ? on : off } as Partial<Modes>)} />
  );
  const autonomy: AutonomyProps = { settings, disabled, onChange, signIn, holds, stored, optionsUrl };
  const kept = onPage !== null && stored != null ? stored.modes.agentSkip : null;
  return (
    <div className="tia-modes" data-modes="">
      <SettingGroup title={ROWS.groups.filling} name="filling">
        {autoSwitch('afterPageTurn')}
        {autoSwitch('next')}
        <AutonomySwitch mode="submit" {...autonomy} />
        <AutonomySwitch mode="signIn" {...autonomy} />
        {box('resumeOnPage', 'upload', 'keep')}
        {box('noMatch', 'other', 'leave')}
        {/* v1.5 X: settings version 10's ui.skipUploadEditConfirm, the other way round. */}
        <SettingCheck setting="ui.askBeforeUploadEdit" name={COPY.documents.askBeforeUploadEdit}
          help={COPY.documents.askBeforeUploadEditHelp} checked={!settings.ui.skipUploadEditConfirm} disabled={disabled}
          onChange={(ask) => onChange({ ...settings, ui: { ...settings.ui, skipUploadEditConfirm: !ask } })} />
      </SettingGroup>
      <SettingGroup title={ROWS.groups.panel} name="panel">
        <SettingCheck setting="view" name={ROWS.checks.view} help={WORDS.view.help} checked={settings.view === 'expanded'}
          disabled={disabled} onChange={(on) => onChange({ ...settings, view: (on ? 'expanded' : 'minimized') as PanelView })} />
        <SettingCheck setting="panel" name={ROWS.checks.panel} help={WORDS.panel.help} checked={settings.panel === 'side'}
          disabled={disabled} onChange={(on) => onChange({ ...settings, panel: (on ? 'side' : 'page') as PanelPlace })} />
        <SettingSelect setting="modes.notifications" name={WORDS.notifications.name} help={WORDS.notifications.help}
          value={modes.notifications} choices={choicesOf('notifications')} disabled={disabled}
          onChange={(choice) => setModes({ notifications: choice as Modes['notifications'] })} />
      </SettingGroup>
      <SettingGroup title={ROWS.groups.answers} name="answers">
        {box('ai', 'all', 'profile')}
        <SettingCheck setting="llm.tiebreak" name={OPTION_WORDS.ai.tiebreak} help={OPTION_WORDS.ai.tiebreakHelp}
          checked={llm.tiebreak} disabled={disabled} onChange={(tiebreak) => setLlm({ tiebreak })} />
        <SettingCheck setting="llm.classify" name={OPTION_WORDS.ai.classify} help={OPTION_WORDS.ai.classifyHelp}
          checked={llm.classify} disabled={disabled} onChange={(classify) => setLlm({ classify })} />
        <SettingCheck setting="llm.drafts" name={OPTION_WORDS.ai.drafts} help={OPTION_WORDS.ai.draftsHelp}
          checked={llm.drafts} disabled={disabled} onChange={(drafts) => setLlm({ drafts })} />
        <SettingCheck setting="llm.answers" name={OPTION_WORDS.ai.answers} help={OPTION_WORDS.ai.answersHelp}
          checked={llm.answers} disabled={disabled} onChange={(answers) => setLlm({ answers })} />
        {/* 2026-12-09 (the owner's D1, settings version 13): beside the AI answer settings, off by default. */}
        <SettingCheck setting="salary.withinPostedRange" name={OPTION_WORDS.ai.withinPostedRange}
          help={OPTION_WORDS.ai.withinPostedRangeHelp} checked={settings.salary.withinPostedRange} disabled={disabled}
          onChange={(withinPostedRange) => onChange({ ...settings, salary: { ...settings.salary, withinPostedRange } })} />
        {/* 2026-12-16 (docs/SPEC-AMENDMENTS.md §65, settings version 15): who decides an expected salary, on (TailorIT's
            AI, as before) by default. */}
        <SettingCheck setting="salary.decidedBy" name={OPTION_WORDS.ai.salaryByAi} help={OPTION_WORDS.ai.salaryByAiHelp}
          checked={settings.salary.decidedBy !== 'profile'} disabled={disabled}
          onChange={(byAi) => onChange({ ...settings, salary: { ...settings.salary,
            decidedBy: (byAi ? 'ai' : 'profile') as SalaryDecider } })} />
        <SettingCheck setting="llm.whenForbidden" name={ROWS.checks.whenForbidden}
          help={OPTION_WORDS.ai.whenForbidden['use-aiHelp']} checked={llm.whenForbidden === 'use-ai'} disabled={disabled}
          onChange={(on) => setLlm({ whenForbidden: on ? 'use-ai' : 'profile-only' })} />
        <p className="tia-note tia-setgroup__note" data-ai-never="">{OPTION_WORDS.ai.never}</p>
      </SettingGroup>
      <SettingGroup title={ROWS.groups.consents} name="consents">
        {box('consents', 'all', 'required')}
        {/* Under Required only, the kinds pre-approved beside the required ones; under All every kind is ticked. */}
        {modes.consents === 'required' && CONSENT_CATEGORIES.map((category) => (
          <SettingCheck key={category} setting={`consent.${category}`} name={OPTION_WORDS.consent.categories[category].name}
            help={OPTION_WORDS.consent.categories[category].help} checked={settings.preapprovedConsent.includes(category)}
            disabled={disabled} onChange={(checked) => onChange({ ...settings, preapprovedConsent: CONSENT_CATEGORIES
              .filter((each) => (each === category ? checked : settings.preapprovedConsent.includes(each))) })}>
            {category === 'certify' && <p className="tia-warning" data-warning="certify">{OPTION_WORDS.consent.certifyWarning}</p>}
          </SettingCheck>
        ))}
      </SettingGroup>
      <SettingGroup title={ROWS.groups.autoApply} name="auto-apply">
        {extras.autoApply}
        <SkipRules settings={settings} disabled={disabled} onChange={onChange} kept={kept} optionsUrl={optionsUrl} />
        <UnattendedSignIn settings={settings} holds={holds} />
      </SettingGroup>
      <SettingGroup title={ROWS.groups.tailorit} name="tailorit">
        {box('recordOwn', 'on', 'off')}
        {box('keepAnswers', 'on', 'off')}
        {extras.tailorit}
      </SettingGroup>
      <AdvancedFields settings={settings} disabled={disabled} onChange={onChange} />
      {extras.data !== undefined && (
        <SettingGroup title={ROWS.groups.data} name="data">{extras.data}</SettingGroup>
      )}
    </div>
  );
}

/** 2026-12-16 (docs/SPEC-AMENDMENTS.md §64): the Advanced settings' words. */
const ADVANCED = ROWS.advanced;

/** The fill choices as a list's, in their order. */
const FILL_WHEN_LIST = FILL_WHEN_CHOICES.map((choice) => [choice, ADVANCED.when[choice]] as const);

/**
 * 2026-12-16 (docs/SPEC-AMENDMENTS.md §64, the owner's two groups: "1. workday - workday apply method ... - when skills
 * input is filled ... - when each job description is filled ...; 2. ultipro/oraclecloud - when skills input ... - when
 * each job description ..."): how a Workday application starts, and when TailorIT Autofill fills the skills box and
 * each job's description there, then on UltiPro and Oracle Cloud together (the rows of that group set both).
 */
function AdvancedFields({ settings, disabled, onChange }: { settings: Settings; disabled: boolean;
  onChange(next: Settings): void }) {
  const { advanced } = settings;
  const setFill = (platforms: ReadonlyArray<keyof Settings['advanced']['fill']>, part: keyof PlatformFillChoices,
    when: FillWhen) => {
    const fill = { ...advanced.fill };
    for (const platform of platforms) fill[platform] = { ...fill[platform], [part]: when };
    onChange({ ...settings, advanced: { ...advanced, fill } });
  };
  const rows = (platforms: ReadonlyArray<keyof Settings['advanced']['fill']>, label: string, setting: string) => (
    (['skills', 'descriptions'] as const).map((part) => (
      <SettingSelect key={part} setting={`advanced.${setting}.${part}`} name={ADVANCED[part].name(label)}
        help={ADVANCED[part].help} value={advanced.fill[platforms[0]!][part]} choices={FILL_WHEN_LIST}
        disabled={disabled} onChange={(when) => setFill(platforms, part, when as FillWhen)} />
    ))
  );
  return (
    <SettingGroup title={ROWS.groups.advanced} name="advanced">
      <SettingSelect setting="advanced.workdayApply" name={ADVANCED.workdayApply.name} help={ADVANCED.workdayApply.help}
        value={advanced.workdayApply} choices={WORKDAY_APPLY_CHOICES.map((choice) => [choice, ADVANCED.workdayApply[choice]] as const)}
        disabled={disabled}
        onChange={(choice) => onChange({ ...settings, advanced: { ...advanced, workdayApply: choice as WorkdayApply } })} />
      {rows(['workday'], ADVANCED.platforms.workday, 'workday')}
      {rows(['ultipro', 'oracle'], ADVANCED.platforms.ultiproOracle, 'ultiproOracle')}
    </SettingGroup>
  );
}

/** The skip rules (v3 Phase 5): one box each, under their line. `kept` (S7, the sidebar on the page): the rules as
 *  stored, none of which may be turned off here; 2026-12-09 (the owner's D8): a line then says where they are, with
 *  the link that opens the settings page there (`optionsUrl`, else the sidebar's own). */
function SkipRules({ settings, disabled, onChange, kept, optionsUrl }: { settings: Settings; disabled: boolean;
  onChange(next: Settings): void; kept: Modes['agentSkip'] | null; optionsUrl?: string | undefined }) {
  const nameId = useId();
  const tipId = useId();
  const onPage = useOnPage();
  const url = optionsUrl ?? onPage?.settingsUrl;
  const words = WORDS.agentSkip;
  const anyKept = kept !== null && SKIP_RULES.some((rule) => kept[rule]);
  return (
    <div className="tia-setrow tia-setrow--rules" role="group" aria-labelledby={nameId} aria-describedby={tipId}
      data-setting-group="modes.agentSkip">
      <span className="tia-setrow__head">
        <span className="tia-setrow__name" id={nameId}>{words.name}</span>
        <HelpTip text={kept === null ? words.help : `${words.help} ${COPY.onPage.raise}`} topic={words.name} id={tipId} />
      </span>
      {SKIP_RULES.map((rule) => (
        <label key={rule} className="tia-setrow__rule">
          <input type="checkbox" className="tia-setrow__box" data-setting={`modes.agentSkip.${rule}`}
            checked={settings.modes.agentSkip[rule]}
            disabled={disabled || (kept !== null && kept[rule] && settings.modes.agentSkip[rule])}
            onChange={(event) => onChange({ ...settings, modes: { ...settings.modes,
              agentSkip: { ...settings.modes.agentSkip, [rule]: event.target.checked } } })} />
          <span>{words[rule]}</span>
        </label>
      ))}
      {anyKept && (
        <p className="tia-setrow__line" data-held-elsewhere="agentSkip">
          {COPY.onPage.rulesOff}
          {url !== undefined && (
            <>{' '}<SettingsLink optionsUrl={url} section={SETTINGS_SECTIONS.modes}>{COPY.onPage.openSettings}</SettingsLink></>
          )}
        </p>
      )}
    </div>
  );
}

// ── v1.5 QX (settings version 11): the sequential auto-apply's settings ──

const QUEUE_WORDS = COPY.options.queue;

/** A number of seconds as the settings keep it: tenths at most, within `bounds`; null otherwise. */
export function secondsValue(raw: string, bounds: { min: number; max: number }): number | null {
  const text = raw.trim().replace(',', '.');
  if (!/^\d{1,3}(\.\d)?$/.test(text)) return null;
  const value = Number(text);
  return value >= bounds.min && value <= bounds.max ? value : null;
}

/** "8", "8.5": seconds as the waits' line says them. */
const secondsText = (value: number) => String(Math.round(value * 10) / 10);

/** The first waits the settings make: duration + k × acceleration, k from 0. */
export function queueWaits(queue: Pick<QueueSettings, 'durationSec' | 'accelerationSec'>, count = 4): string[] {
  return Array.from({ length: count }, (_, k) => secondsText(queue.durationSec + k * queue.accelerationSec));
}

/** The queue's settings: the seconds between tabs and added each time, with the waits they make; Autofill when a queued
 *  tab opens (radio cards, side by side); how many queued tabs may be open at once. `onChange` gets the whole settings
 *  with the one choice changed. */
export function QueueFields({ settings, disabled, onChange }: {
  settings: Settings;
  disabled: boolean;
  onChange(next: Settings): void;
  /** Kept for the callers that named their controls apart; the rows need no group names. */
  idPrefix?: string;
}) {
  const queue = settings.queue;
  const set = (patch: Partial<QueueSettings>) => onChange({ ...settings, queue: { ...queue, ...patch } });
  const tabsId = useId();
  const tabsTip = useId();
  const words = QUEUE_WORDS.autofillOnOpen;
  return (
    <div className="tia-modes tia-queue-settings" data-queue-settings="">
      <SecondsField setting="queue.durationSec" name={QUEUE_WORDS.durationSec.name} help={QUEUE_WORDS.durationSec.help}
        value={queue.durationSec} bounds={QUEUE_LIMITS.durationSec} invalid={QUEUE_WORDS.invalid.durationSec}
        disabled={disabled} onCommit={(durationSec) => set({ durationSec })} />
      <SecondsField setting="queue.accelerationSec" name={QUEUE_WORDS.accelerationSec.name}
        help={QUEUE_WORDS.accelerationSec.help} value={queue.accelerationSec} bounds={QUEUE_LIMITS.accelerationSec}
        invalid={QUEUE_WORDS.invalid.accelerationSec} disabled={disabled}
        onCommit={(accelerationSec) => set({ accelerationSec })} />
      <p className="tia-note tia-queue-settings__waits" data-queue-waits="">{QUEUE_WORDS.preview(queueWaits(queue))}</p>
      {/* 2026-12-06: a hand, a switch and a robot, as every Manual/Auto choice. */}
      <ModeSwitch setting="queue.autofillOnOpen" name={words.name} help={words.help}
        auto={queue.autofillOnOpen === 'auto'} disabled={disabled}
        onChange={(auto) => set({ autofillOnOpen: (auto ? 'auto' : 'manual') as QueueAutofill })} />
      <div className="tia-mode tia-numberfield" data-setting-group="queue.maxOpenTabs">
        <p className="tia-mode__head">
          <label className="tia-mode__name" htmlFor={tabsId}>{QUEUE_WORDS.maxOpenTabs.name}</label>
          <HelpTip text={QUEUE_WORDS.maxOpenTabs.help} topic={QUEUE_WORDS.maxOpenTabs.name} id={tabsTip} />
        </p>
        <span className="tia-numberfield__row">
          <select id={tabsId} className="tia-numberfield__input" value={queue.maxOpenTabs} disabled={disabled}
            aria-describedby={tabsTip} data-setting="queue.maxOpenTabs"
            onChange={(event) => set({ maxOpenTabs: Number(event.target.value) })}>
            {Array.from({ length: QUEUE_LIMITS.maxOpenTabs.max - QUEUE_LIMITS.maxOpenTabs.min + 1 },
              (_, index) => QUEUE_LIMITS.maxOpenTabs.min + index).map((count) => (
              <option key={count} value={count}>{count}</option>
            ))}
          </select>
          <span className="tia-numberfield__unit">{QUEUE_WORDS.tabs}</span>
        </span>
      </div>
    </div>
  );
}

/** A number of seconds typed: what is typed stays as typed while the box has the focus; a value within its bounds goes
 *  to the settings as it is typed (or at Enter, or on leaving the box), anything else says what to enter. */
function SecondsField({ setting, name, help, value, bounds, invalid, disabled, onCommit }: {
  setting: string;
  name: string;
  help: string;
  value: number;
  bounds: { min: number; max: number };
  invalid: string;
  disabled: boolean;
  onCommit(value: number): void;
}) {
  const id = useId();
  const tipId = useId();
  const errorId = useId();
  const [text, setText] = useState(secondsText(value));
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState(false);
  // The stored value, shown again while the box is not being typed in (React's pattern for state that follows a prop).
  const [shown, setShown] = useState(value);
  if (shown !== value) {
    setShown(value);
    if (!editing) {
      setText(secondsText(value));
      setError(false);
    }
  }
  const commit = (raw: string) => {
    const parsed = secondsValue(raw, bounds);
    setError(parsed === null);
    if (parsed !== null && parsed !== value) onCommit(parsed);
  };
  return (
    <div className="tia-mode tia-numberfield" data-setting-group={setting}>
      <p className="tia-mode__head">
        <label className="tia-mode__name" htmlFor={id}>{name}</label>
        <HelpTip text={help} topic={name} id={tipId} />
      </p>
      <span className="tia-numberfield__row">
        <input id={id} type="text" inputMode="decimal" autoComplete="off" spellCheck={false} maxLength={5}
          className="tia-numberfield__input" value={text} disabled={disabled} data-setting={setting}
          aria-invalid={error ? true : undefined} aria-describedby={error ? `${tipId} ${errorId}` : tipId}
          onFocus={() => setEditing(true)}
          onChange={(event) => {
            const raw = event.target.value;
            setText(raw);
            const parsed = secondsValue(raw, bounds);
            if (parsed !== null) {
              setError(false);
              if (parsed !== value) onCommit(parsed);
            }
          }}
          onBlur={(event) => {
            setEditing(false);
            commit(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') commit(event.currentTarget.value);
          }} />
        <span className="tia-numberfield__unit">{QUEUE_WORDS.seconds}</span>
      </span>
      {error && <p className="tia-error tia-numberfield__error" id={errorId} role="alert">{invalid}</p>}
    </div>
  );
}
// ── end v1.5 QX ──
