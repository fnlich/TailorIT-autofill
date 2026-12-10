/*
 * 2026-12-06 (the owner's picture: "Autofill after page turn ? [hand] [switch] [robot]", and "checkbox for settings"):
 * the panel's settings as rows. A Manual/Auto choice is its name and "?", then a hand (Manual), a switch and a robot
 * (Auto): the switch on is Auto. Every other setting is a box named for what it does when ticked, its "?" beside it; a
 * choice of more than two is a list. Each control keeps its setting's name in `data-setting`.
 */
import { useId, type ReactNode } from 'react';
import { COPY } from '../../shared/copy';
import { Icon } from '../brand/Icon';
import { HelpTip } from './HelpTip';

const WORDS = COPY.settingsView;

/** A Manual/Auto choice: name, "?", hand, switch, robot. `blockedWhy`: Auto cannot be chosen now (said in the "?"), so
 *  the switch cannot be turned on; it can still be turned off. `children` (2026-12-09, the owner's D8: "Every hold of
 *  Auto becomes visible"): a line under the row, saying why Auto acts as Manual or cannot be chosen here, and its link. */
export function ModeSwitch({ setting, name, help, auto, disabled, blockedWhy, onChange, children }: {
  setting: string;
  name: string;
  help: string;
  auto: boolean;
  disabled: boolean;
  blockedWhy?: string | null;
  onChange(auto: boolean): void;
  children?: ReactNode;
}) {
  const nameId = useId();
  const tipId = useId();
  const blocked = blockedWhy !== undefined && blockedWhy !== null;
  return (
    <div className="tia-setrow tia-setrow--switch" data-setting-group={setting}
      data-mode-blocked={blocked ? 'auto' : undefined}>
      <span className="tia-setrow__head">
        <span className="tia-setrow__name" id={nameId}>{name}</span>
        <HelpTip text={blocked ? `${help} ${blockedWhy}` : help} topic={name} id={tipId} />
      </span>
      <span className="tia-modeswitch">
        <span className="tia-modeswitch__side" data-side="manual" data-tip={WORDS.manual} aria-hidden="true">
          <Icon name="hand" size={18} />
        </span>
        <input type="checkbox" role="switch" className="tia-switch" data-setting={setting} checked={auto}
          aria-labelledby={nameId} aria-describedby={tipId} disabled={disabled || (blocked && !auto)}
          onChange={(event) => onChange(event.currentTarget.checked)} />
        <span className="tia-modeswitch__side" data-side="auto" data-tip={WORDS.auto} aria-hidden="true">
          <Icon name="robot" size={18} />
        </span>
      </span>
      {children}
    </div>
  );
}

/** A box named for what it does when ticked, with its "?" (and anything that belongs under it). */
export function SettingCheck({ setting, name, help, checked, disabled, onChange, children }: {
  setting: string;
  name: string;
  help?: string | undefined;
  checked: boolean;
  disabled: boolean;
  onChange(checked: boolean): void;
  children?: ReactNode;
}) {
  const id = useId();
  const tipId = useId();
  return (
    <div className="tia-setrow tia-setrow--check" data-setting-group={setting}>
      <input type="checkbox" id={id} className="tia-setrow__box" data-setting={setting} checked={checked}
        disabled={disabled} aria-describedby={help === undefined ? undefined : tipId}
        onChange={(event) => onChange(event.currentTarget.checked)} />
      <span className="tia-setrow__body">
        <span className="tia-setrow__head">
          <label className="tia-setrow__name" htmlFor={id}>{name}</label>
          {help !== undefined && <HelpTip text={help} topic={name} id={tipId} />}
        </span>
        {children}
      </span>
    </div>
  );
}

/** A choice of more than two: its name and "?", then a list. */
export function SettingSelect({ setting, name, help, value, choices, disabled, onChange }: {
  setting: string;
  name: string;
  help: string;
  value: string;
  choices: ReadonlyArray<readonly [string, string]>;
  disabled: boolean;
  onChange(value: string): void;
}) {
  const id = useId();
  const tipId = useId();
  return (
    <div className="tia-setrow tia-setrow--select" data-setting-group={setting}>
      <span className="tia-setrow__head">
        <label className="tia-setrow__name" htmlFor={id}>{name}</label>
        <HelpTip text={help} topic={name} id={tipId} />
      </span>
      <select id={id} className="tia-setrow__select" data-setting={setting} value={value} disabled={disabled}
        aria-describedby={tipId} onChange={(event) => onChange(event.currentTarget.value)}>
        {choices.map(([choice, words]) => <option key={choice} value={choice}>{words}</option>)}
      </select>
    </div>
  );
}

/** A titled group of rows inside a settings section. */
export function SettingGroup({ title, name, children }: { title: string; name: string; children: ReactNode }) {
  const id = useId();
  return (
    <div className="tia-setgroup" role="group" aria-labelledby={id} data-setting-section={name}>
      <h4 className="tia-setgroup__title" id={id}>{title}</h4>
      {children}
    </div>
  );
}
