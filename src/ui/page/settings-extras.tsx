/*
 * 2026-12-06 (the owner: "all settings page is useless. all settings will be on settings"): the controls the options
 * page held that act at once, through the worker's own switches, drawn in the panel's Settings as rows
 * (setting-rows.tsx) and, for the connection and Disconnect, at its head:
 * - AutoApplyRows: Run auto-apply (its one-time confirmation that applications go out unattended with AI-guessed
 *   answers, agent/set {on, confirmed}; on only while connected with agent:run and the disclosure acknowledged, saying
 *   why not otherwise), "Close the application tab when it's submitted" (autoApply/closeTab) and the agent's status line.
 * - TailorItRows: "Add new jobs I open to TailorIT automatically" (reports/newAuto) and "Report closed jobs to TailorIT
 *   automatically" (reports/closedAuto), and Company career sites (sites/get, sites/set; turning it on asks Chrome
 *   inside the click, before anything is awaited). The first-run notice says each can be turned off, so each stays here.
 * - SavedRunsRow: Clear saved runs (runs/clear).
 * - ConnectionRow: "Connected with …" and Disconnect (auth/disconnect), I understand on a changed notice
 *   (auth/acknowledgeDisclosure); not connected, Connect With TailorIT (auth/startPairing) with the first-run notice's
 *   consent line under it (disclosure.tsx ConsentFold, as the set-up view's GO has), since pressing it agrees.
 * In the sidebar on the page, which may send none of agent/set, sites/*, runs/clear, auth/disconnect or
 * auth/acknowledgeDisclosure (background/senders.ts SIDEBAR_PAGE_MESSAGES), those controls say they are changed in
 * Chrome's side panel (on-page.tsx InSidePanel) instead.
 */
import { useEffect, useRef, useState } from 'react';
import type { AuthStatus, SitesState } from '../../messaging/schemas';
import type { PagePlatform } from '../../platform/types';
import { COPY } from '../../shared/copy';
import { SITES_MATCH } from '../../shared/hosts';
import { API8_COPY } from '../options/copy-api8';
import { API9_COPY } from '../options/copy-api9';
import { V391_COPY } from '../options/copy-v391';
import { InSidePanel, useOnPage } from '../panel/on-page';
import { AgentStatusLine, useAgentStatus, type AgentState } from './agent';
import { ConsentFold, DisclosureChanged } from './disclosure';
import { request } from './request';
import { SettingCheck } from './setting-rows';

const OPTIONS = COPY.options;
const WORDS = COPY.settingsView;

/** A switch the worker keeps, read when drawn: null until read; a refused change shows it as it was. */
function useWorkerSwitch(platform: PagePlatform, type: 'reports/closedAuto' | 'reports/newAuto' | 'autoApply/closeTab') {
  const [on, setOn] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let live = true;
    void request(platform, { v: 1, type }).then((answer) => {
      if (live && answer.ok) setOn(answer.data.on);
    });
    return () => {
      live = false;
    };
  }, [platform, type]);
  const change = (next: boolean) => {
    const before = on;
    setSaving(true);
    setOn(next);
    void request(platform, { v: 1, type, on: next }).then((answer) => {
      setSaving(false);
      setOn(answer.ok ? answer.data.on : before);
    });
  };
  return { on, saving, change };
}

/** Run auto-apply, its confirmation, Close the application tab, and the agent's status line (module header). */
export function AutoApplyRows({ platform, status: auth }: { platform: PagePlatform; status: AuthStatus | null }) {
  const onPage = useOnPage();
  const anchor = useRef<HTMLDivElement>(null);
  const agent: AgentState = useAgentStatus(platform, anchor, { listen: true });
  const { status, refresh } = agent;
  const closeTab = useWorkerSwitch(platform, 'autoApply/closeTab');
  const [asking, setAsking] = useState(false);
  const [working, setWorking] = useState(false);
  const [pending, setPending] = useState<boolean | null>(null);
  const words = OPTIONS.agent;
  const connection = auth?.connection;
  const disclosure = auth?.disclosure;
  useEffect(() => {
    refresh();
  }, [refresh, connection, disclosure]);
  const turn = async (on: boolean, confirmed: boolean) => {
    setWorking(true);
    setPending(on);
    const answer = await request(platform, { v: 1, type: 'agent/set', on, ...(confirmed ? { confirmed: true as const } : {}) });
    setWorking(false);
    setPending(null);
    setAsking(false);
    if (answer.ok) agent.accept(answer.data);
    else refresh();
  };
  const toggle = (on: boolean) => {
    if (on && status?.confirmed !== true) {
      setAsking(true);
      return;
    }
    void turn(on, false);
  };
  return (
    <div ref={anchor} className="tia-setrows" data-settings-auto-apply="">
      {onPage !== null ? <InSidePanel text={WORDS.sidePanelOnly} onPage={onPage} /> : status !== null && (
        <>
          <SettingCheck setting="agent.on" name={words.run} help={words.runHelp} checked={pending ?? (status.on || asking)}
            disabled={working || (!status.on && !status.allowed)} onChange={toggle} />
          {closeTab.on !== null && (
            <SettingCheck setting="autoApply.closeTab" name={API8_COPY.closeTab} help={API8_COPY.closeTabHelp}
              checked={closeTab.on} disabled={closeTab.saving} onChange={closeTab.change} />
          )}
          {status.blocked !== null && status.blocked !== 'daily-limit'
            && <p className="tia-note" data-agent-blocked={status.blocked}>{words.blocked[status.blocked]}</p>}
          {asking && (
            <div className="tia-confirm" role="alertdialog" aria-labelledby="agent-confirm-heading" data-agent-confirm="">
              <h3 className="tia-disclosure__title" id="agent-confirm-heading">{words.confirmHeading}</h3>
              <p>{words.confirm}</p>
              <div className="tia-row-of-buttons">
                <button type="button" className="tia-button tia-button--primary" data-action="agent-confirm" disabled={working}
                  onClick={() => void turn(true, true)}>{words.confirmYes}</button>
                <button type="button" className="tia-button" data-action="agent-cancel" disabled={working}
                  onClick={() => setAsking(false)}>{words.confirmNo}</button>
              </div>
            </div>
          )}
        </>
      )}
      <AgentStatusLine platform={platform} agent={agent} className="tia-agent tia-agent--settings" />
    </div>
  );
}

/** The job postings' two switches and Company career sites (module header). */
export function TailorItRows({ platform }: { platform: PagePlatform }) {
  const added = useWorkerSwitch(platform, 'reports/newAuto');
  const closed = useWorkerSwitch(platform, 'reports/closedAuto');
  return (
    <>
      {added.on !== null && (
        <SettingCheck setting="reports.newAuto" name={V391_COPY.options.toggle} help={V391_COPY.options.toggleHelp}
          checked={added.on} disabled={added.saving} onChange={added.change} />
      )}
      {closed.on !== null && (
        <SettingCheck setting="reports.closedAuto" name={API9_COPY.options.toggle} help={API9_COPY.options.toggleHelp}
          checked={closed.on} disabled={closed.saving} onChange={closed.change} />
      )}
      <CareerSites platform={platform} />
    </>
  );
}

/** Company career sites: on only while Chrome holds the permission, asked inside the person's click. */
function CareerSites({ platform }: { platform: PagePlatform }) {
  const onPage = useOnPage();
  const words = OPTIONS.sites;
  const [state, setState] = useState<SitesState | null>(null);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    if (onPage !== null) return undefined;
    let live = true;
    void request(platform, { v: 1, type: 'sites/get' }).then((answer) => {
      if (live && answer.ok) setState(answer.data);
    });
    return () => {
      live = false;
    };
  }, [platform, onPage]);
  if (onPage !== null || state === null) return null;
  const toggle = (on: boolean) => {
    // Chrome counts the click as the person's only while nothing has been awaited: ask first.
    const granted = on ? platform.requestHosts([SITES_MATCH]) : Promise.resolve(true);
    setWorking(true);
    setMessage(null);
    void (async () => {
      let held = false;
      try {
        held = await granted;
      } catch {
        held = false;
      }
      if (!held) {
        setWorking(false);
        setMessage(words.refused);
        return;
      }
      const answer = await request(platform, { v: 1, type: 'sites/set', on })
        .catch(() => ({ ok: false as const, error: 'unavailable' as const }));
      setWorking(false);
      if (answer.ok) setState(answer.data);
      else setMessage(words.failed);
    })();
  };
  return (
    <SettingCheck setting="sites.on" name={words.toggle} help={words.hint} checked={state.on && state.granted}
      disabled={working} onChange={toggle}>
      {state.on && !state.granted && <p className="tia-note" data-sites-permission="">{words.needsPermission}</p>}
      {message !== null && <p className="tia-error" role="status">{message}</p>}
    </SettingCheck>
  );
}

/** Clear saved runs, and how many went (module header). */
export function SavedRunsRow({ platform }: { platform: PagePlatform }) {
  const onPage = useOnPage();
  const [working, setWorking] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  if (onPage !== null) return <InSidePanel text={WORDS.sidePanelOnly} onPage={onPage} />;
  const clear = async () => {
    setWorking(true);
    setResult(null);
    const answer = await request(platform, { v: 1, type: 'runs/clear' });
    setWorking(false);
    setResult(answer.ok ? OPTIONS.data.cleared(answer.data.cleared) : OPTIONS.data.failed);
  };
  return (
    <div className="tia-setrow tia-setrow--action" data-setting-group="runs">
      <button type="button" className="tia-button" data-action="clear-runs" disabled={working}
        onClick={() => void clear()}>{OPTIONS.data.clear}</button>
      {result !== null && <span className="tia-note" role="status">{result}</span>}
    </div>
  );
}

/** The connection at the head of Settings (module header). `onChanged`: what the worker answered, for the panel. */
export function ConnectionRow({ platform, status, onChanged }: { platform: PagePlatform; status: AuthStatus | null;
  onChanged(status: AuthStatus): void }) {
  const onPage = useOnPage();
  const [working, setWorking] = useState(false);
  const [note, setNote] = useState<{ text: string; error: boolean } | null>(null);
  const connected = status?.connection === 'connected';
  const run = async (type: 'auth/disconnect' | 'auth/acknowledgeDisclosure' | 'auth/startPairing') => {
    setWorking(true);
    setNote(null);
    const answer = await request(platform, { v: 1, type });
    setWorking(false);
    if (type === 'auth/startPairing') {
      if (!answer.ok) setNote({ text: OPTIONS.connection.openFailed, error: true });
      return;
    }
    if (answer.ok) {
      onChanged(answer.data as AuthStatus);
      if (type === 'auth/disconnect') setNote({ text: WORDS.disconnected, error: false });
    } else if (type === 'auth/disconnect') {
      setNote({ text: WORDS.disconnectFailed, error: true });
    }
  };
  const name = status?.connection === 'connected' && status.account !== null && status.account !== undefined
    ? status.account.name : null;
  return (
    <div className="tia-connrow" data-connection={connected ? 'connected' : 'not-connected'}
      data-settings-section="connection">
      <span className={connected ? 'tia-connection' : 'tia-connection tia-connection--off'}>
        {connected ? (name !== null ? WORDS.connectedWith(name) : WORDS.connectedPlain) : WORDS.notConnected}
      </span>
      {connected && onPage === null && (
        <button type="button" className="tia-button tia-button--quiet tia-connrow__action" data-action="disconnect"
          disabled={working} onClick={() => void run('auth/disconnect')}>{WORDS.disconnect}</button>
      )}
      {!connected && (
        <button type="button" className="tia-button tia-button--primary tia-connrow__action" data-action="connect"
          title={WORDS.connectHelp} disabled={working} onClick={() => void run('auth/startPairing')}>{WORDS.connect}</button>
      )}
      {!connected && <ConsentFold button={WORDS.connect} />}
      {connected && status?.disclosure === 'changed' && onPage === null && (
        <DisclosureChanged status={status} onUnderstand={() => void run('auth/acknowledgeDisclosure')} />
      )}
      {note !== null && (
        <p className={note.error ? 'tia-error' : 'tia-note'} role={note.error ? 'alert' : 'status'}>{note.text}</p>
      )}
    </div>
  );
}
