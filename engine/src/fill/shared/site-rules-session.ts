// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
import { sendToBackground } from "../../platform/messaging";
import { getDefaultSiteRulesEnabledReader } from "./site-rules-enabled";
import { readSiteRulesFillModeOverride } from "./site-rules-fill-mode";
import { isSiteRulesAbOn } from "../../core/site-rules/ab-gate";
import { shouldRunSiteRulesSession } from "../../core/site-rules/enabled";
import { killswitchModeFor } from "../../core/site-rules/killswitch";
import { FORCED_REMOTE_FETCH_BUDGET_MS } from "../../core/site-rules/fill-mode";
import { resolveSiteRules } from "../../core/site-rules/resolve";
import { useProfileStore } from "../../store/profile";
import { DEFAULT_FETCH_BUDGET_MS, DEFAULT_GATE_WAIT_MS } from "../../constants/fill/shared";
export function buildSnapshot(siteKey, remotePayload, extensionVersion, overrideMode = null, killSwitch = {}, gate = {
  enabled: false,
  ab: "unloaded"
}) {
  const killswitchMode = killswitchModeFor(killSwitch, siteKey);
  const effectivePayload = overrideMode === "builtin" ? null : remotePayload;
  const rules = resolveSiteRules(siteKey, killswitchMode === "off" ? null : effectivePayload, extensionVersion);
  return {
    siteKey,
    killswitchMode,
    rules,
    overrideMode,
    suppressedRemoteVersion: overrideMode === "builtin" && remotePayload ? remotePayload.ruleVersion || "unpublished" : null,
    trackingParams: {
      rule_version: effectivePayload ? effectivePayload.ruleVersion || "unpublished" : "builtin",
      rule_schema: effectivePayload?.schemaVersion ?? "builtin",
      rule_source: rules.source,
      killswitch_mode: killswitchMode
    },
    gate
  };
}
let currentSnapshot = null;
const PAGE_SNAPSHOT_FETCH_BUDGET_MS = FORCED_REMOTE_FETCH_BUDGET_MS;
const snapshotListeners = new Set();
export function onSiteRulesSnapshot(listener) {
  snapshotListeners.add(listener);
  return () => {
    snapshotListeners.delete(listener);
  };
}
const enabledReader = getDefaultSiteRulesEnabledReader();
const enabledReaderReady = enabledReader.prime().catch(() => {});
const getExtensionVersion = () => {
  try {
    if (typeof chrome === "undefined") return "unknown";
    return chrome.runtime?.getManifest?.().version ?? "unknown";
  } catch {
    return "unknown";
  }
};
const readAbConfig = () => {
  try {
    const profileState = useProfileStore.getState();
    return profileState.abConfigLoaded ? profileState.abConfig : null;
  } catch {
    return null;
  }
};
const waitForAbConfig = () => new Promise(resolve => {
  try {
    if (useProfileStore.getState().abConfigLoaded) {
      resolve();
      return;
    }
    const unsubscribe = useProfileStore.subscribe(state => {
      if (state.abConfigLoaded) {
        unsubscribe();
        resolve();
      }
    });
  } catch {
    resolve();
  }
});
const createDefaultSessionDeps = () => ({
  isEnabled: () => enabledReader.isEnabled(),
  getKillSwitch: () => enabledReader.getKillSwitch(),
  readAbConfig,
  readOverride: readSiteRulesFillModeOverride,
  getSiteRules: () => sendToBackground({
    name: "getSiteRules"
  }),
  extensionVersion: getExtensionVersion(),
  waitForGate: () => Promise.all([enabledReaderReady, waitForAbConfig()]).then(() => undefined)
});
async function resolveSnapshot(siteKey, deps, fetchBudgetMs = DEFAULT_FETCH_BUDGET_MS) {
  const overrideMode = await deps.readOverride();
  const isEnabled = deps.isEnabled();
  const abConfig = deps.readAbConfig();
  const isAbOn = isSiteRulesAbOn(abConfig, siteKey);
  const killSwitch = shouldRunSiteRulesSession(isEnabled, overrideMode) ? deps.getKillSwitch() : {};
  const budgetMs = overrideMode === "remote" ? FORCED_REMOTE_FETCH_BUDGET_MS : fetchBudgetMs;
  let remotePayload = null;
  if (shouldRunSiteRulesSession(isEnabled && isAbOn, overrideMode)) try {
    remotePayload = await Promise.race([deps.getSiteRules(), new Promise(resolve => setTimeout(() => resolve(null), budgetMs))]);
  } catch {
    remotePayload = null;
  }
  const abLabel = abConfig === null ? "unloaded" : isAbOn ? "on" : "off";
  const snapshot = buildSnapshot(siteKey, remotePayload, deps.extensionVersion, overrideMode, killSwitch, {
    enabled: isEnabled,
    ab: abLabel
  });
  return {
    snapshot,
    abLabel,
    budgetMs,
    payloadArrived: remotePayload !== null
  };
}
export async function beginSiteRulesSession(siteKey, deps = createDefaultSessionDeps()) {
  const {
    snapshot,
    abLabel,
    budgetMs,
    payloadArrived
  } = await resolveSnapshot(siteKey, deps);
  const overrideMode = snapshot.overrideMode;
  const isEnabled = snapshot.gate.enabled;
  for (const listener of (currentSnapshot = snapshot, pageSnapshotPromises.has(siteKey) && publishPageSnapshot(siteKey, snapshot), overrideMode === "remote" && currentSnapshot.rules.source !== "remote" && console.warn(`[site-rules] "New scheme" was forced but remote rules were still not used this time site=${siteKey}` /*zh*/, {
    source: currentSnapshot.rules.source,
    budgetMs,
    payloadArrived
  }), console.info(`[site-rules] Config in effect for this fill site=${siteKey} source=${currentSnapshot.rules.source} version=${currentSnapshot.rules.ruleVersion} enabled=${isEnabled} ab=${abLabel} override=${overrideMode ?? "none"} killswitch=${currentSnapshot.trackingParams.killswitch_mode ?? "?"}` /*zh*/, {
    ...currentSnapshot.trackingParams,
    override_mode: overrideMode ?? "none",
    site_rules_enabled: isEnabled,
    ab_site_rules: abLabel
  }), snapshotListeners)) try {
    listener(currentSnapshot);
  } catch (error) {
    console.warn("[site-rules] Snapshot subscription callback error" /*zh*/, error);
  }
  return currentSnapshot;
}
const pageSnapshots = new Map();
const pageSnapshotPromises = new Map();
const pageSnapshotListeners = new Set();
function publishPageSnapshot(siteKey, snapshot) {
  for (const listener of (pageSnapshots.set(siteKey, snapshot), pageSnapshotListeners)) try {
    listener(snapshot);
  } catch (error) {
    console.warn("[site-rules] Page-level snapshot subscription callback error" /*zh*/, error);
  }
}
export function onSiteRulesPageSnapshot(listener) {
  pageSnapshotListeners.add(listener);
  return () => {
    pageSnapshotListeners.delete(listener);
  };
}
async function awaitGateWithTimeout(deps, timeoutMs) {
  const waitForGate = deps.waitForGate;
  if (!waitForGate) return 0;
  let overrideMode = null;
  try {
    overrideMode = await deps.readOverride();
  } catch {
    overrideMode = null;
  }
  if (overrideMode !== null) return 0;
  const startedAt = Date.now();
  let timeoutId = null;
  try {
    await Promise.race([Promise.resolve().then(() => waitForGate()).catch(() => undefined), new Promise(resolve => {
      timeoutId = setTimeout(resolve, timeoutMs);
    })]);
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
  }
  return Date.now() - startedAt;
}
export function primeSiteRulesPageSnapshot(siteKey, deps = createDefaultSessionDeps(), options: Record<string, any> = {}) {
  const pendingSnapshot = pageSnapshotPromises.get(siteKey);
  if (pendingSnapshot) return pendingSnapshot;
  const gateWaitMs = options.gateWaitMs ?? DEFAULT_GATE_WAIT_MS;
  const snapshotPromise = (async () => {
    try {
      const gateWaitedMs = await awaitGateWithTimeout(deps, gateWaitMs);
      const {
        snapshot,
        abLabel
      } = await resolveSnapshot(siteKey, deps, PAGE_SNAPSHOT_FETCH_BUDGET_MS);
      publishPageSnapshot(siteKey, snapshot);
      console.info(`[site-rules] Page-level snapshot created site=${siteKey} source=${snapshot.rules.source} version=${snapshot.rules.ruleVersion} enabled=${snapshot.gate.enabled} ab=${abLabel} override=${snapshot.overrideMode ?? "none"} killswitch=${snapshot.killswitchMode} gateWaitMs=${gateWaitedMs}` /*zh*/);
      return snapshot;
    } catch (error) {
      console.warn(`[site-rules] Page-level snapshot creation failed, falling back to built-in values site=${siteKey}` /*zh*/, error);
      return null;
    }
  })();
  pageSnapshotPromises.set(siteKey, snapshotPromise);
  return snapshotPromise;
}
export async function refreshSiteRulesPageSnapshot(siteKey, deps = createDefaultSessionDeps(), options: Record<string, any> = {}) {
  if (!pageSnapshotPromises.has(siteKey)) return null;
  try {
    await awaitGateWithTimeout(deps, options.gateWaitMs ?? DEFAULT_GATE_WAIT_MS);
    const {
      snapshot
    } = await resolveSnapshot(siteKey, deps, PAGE_SNAPSHOT_FETCH_BUDGET_MS);
    publishPageSnapshot(siteKey, snapshot);
    return snapshot;
  } catch (error) {
    console.warn(`[site-rules] Page-level snapshot rebuild failed, keeping the previous snapshot site=${siteKey}` /*zh*/, error);
    return null;
  }
}
export function getSiteRulesPageSnapshot(siteKey) {
  return pageSnapshots.get(siteKey) ?? null;
}
export function resetSiteRulesPageSnapshotsForTests() {
  pageSnapshots.clear();
  pageSnapshotPromises.clear();
}
export function getCurrentSiteRulesSnapshot() {
  return currentSnapshot;
}
