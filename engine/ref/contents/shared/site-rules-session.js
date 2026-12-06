// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "buildSnapshot", () => buildSnapshot),
  parcelHelpers.export(exports, "onSiteRulesSnapshot", () => onSiteRulesSnapshot),
  parcelHelpers.export(exports, "beginSiteRulesSession", () => beginSiteRulesSession),
  parcelHelpers.export(exports, "onSiteRulesPageSnapshot", () => onSiteRulesPageSnapshot),
  parcelHelpers.export(exports, "primeSiteRulesPageSnapshot", () => primeSiteRulesPageSnapshot),
  parcelHelpers.export(
    exports,
    "refreshSiteRulesPageSnapshot",
    () => refreshSiteRulesPageSnapshot
  ),
  parcelHelpers.export(exports, "getSiteRulesPageSnapshot", () => getSiteRulesPageSnapshot),
  parcelHelpers.export(
    exports,
    "resetSiteRulesPageSnapshotsForTests",
    () => resetSiteRulesPageSnapshotsForTests
  ),
  parcelHelpers.export(
    exports,
    "getCurrentSiteRulesSnapshot",
    () => getCurrentSiteRulesSnapshot
  );
var _messaging = require("@plasmohq/messaging"),
  _siteRulesEnabled = require("~contents/shared/site-rules-enabled"),
  _siteRulesFillMode = require("~contents/shared/site-rules-fill-mode"),
  _abGate = require("~core/site-rules/ab-gate"),
  _enabled = require("~core/site-rules/enabled"),
  _killswitch = require("~core/site-rules/killswitch"),
  _fillMode = require("~core/site-rules/fill-mode"),
  _resolve = require("~core/site-rules/resolve"),
  _profile = require("~store/profile");
function buildSnapshot(siteKey, remotePayload, extensionVersion, overrideMode = null, killSwitch = {}, gate = { enabled: false, ab: "unloaded" }) {
  let killswitchMode = (0, _killswitch.killswitchModeFor)(killSwitch, siteKey),
    effectivePayload = "builtin" === overrideMode ? null : remotePayload,
    rules = (0, _resolve.resolveSiteRules)(
      siteKey,
      "off" === killswitchMode ? null : effectivePayload,
      extensionVersion
    );
  return {
    siteKey: siteKey,
    killswitchMode: killswitchMode,
    rules: rules,
    overrideMode: overrideMode,
    suppressedRemoteVersion: "builtin" === overrideMode && remotePayload ? remotePayload.ruleVersion || "unpublished" : null,
    trackingParams: {
      rule_version: effectivePayload ? effectivePayload.ruleVersion || "unpublished" : "builtin",
      rule_schema: effectivePayload?.schemaVersion ?? "builtin",
      rule_source: rules.source,
      killswitch_mode: killswitchMode
    },
    gate: gate
  }
}
let currentSnapshot = null,
  DEFAULT_FETCH_BUDGET_MS = 300,
  PAGE_SNAPSHOT_FETCH_BUDGET_MS = _fillMode.FORCED_REMOTE_FETCH_BUDGET_MS,
  DEFAULT_GATE_WAIT_MS = 1e4,
  snapshotListeners = new Set;
function onSiteRulesSnapshot(listener) {
  return snapshotListeners.add(listener),
    () => {
      snapshotListeners.delete(listener)
    }
}
let enabledReader = (0, _siteRulesEnabled.getDefaultSiteRulesEnabledReader)(),
  enabledReaderReady = enabledReader.prime().catch(() => {}),
  getExtensionVersion = () => {
    try {
      if ("undefined" == typeof chrome) return "unknown";
      return chrome.runtime?.getManifest?.().version ?? "unknown"
    } catch {
      return "unknown"
    }
  },
  readAbConfig = () => {
    try {
      let profileState = (0, _profile.useProfileStore).getState();
      return profileState.abConfigLoaded ? profileState.abConfig : null
    } catch {
      return null
    }
  },
  waitForAbConfig = () => new Promise(resolve => {
    try {
      if ((0, _profile.useProfileStore).getState().abConfigLoaded) {
        resolve();
        return
      }
      let unsubscribe = (0, _profile.useProfileStore).subscribe(state => {
        state.abConfigLoaded && (unsubscribe(), resolve())
      })
    } catch {
      resolve()
    }
  }),
  createDefaultSessionDeps = () => ({
    isEnabled: () => enabledReader.isEnabled(),
    getKillSwitch: () => enabledReader.getKillSwitch(),
    readAbConfig: readAbConfig,
    readOverride: _siteRulesFillMode.readSiteRulesFillModeOverride,
    getSiteRules: () => (0, _messaging.sendToBackground)({ name: "getSiteRules" }),
    extensionVersion: getExtensionVersion(),
    waitForGate: () => Promise.all([enabledReaderReady, waitForAbConfig()]).then(() => undefined)
  });
async function resolveSnapshot(siteKey, deps, fetchBudgetMs = DEFAULT_FETCH_BUDGET_MS) {
  let overrideMode = await deps.readOverride(),
    isEnabled = deps.isEnabled(),
    abConfig = deps.readAbConfig(),
    isAbOn = (0, _abGate.isSiteRulesAbOn)(abConfig, siteKey),
    killSwitch = (0, _enabled.shouldRunSiteRulesSession)(isEnabled, overrideMode) ? deps.getKillSwitch() : {},
    budgetMs = "remote" === overrideMode ? _fillMode.FORCED_REMOTE_FETCH_BUDGET_MS : fetchBudgetMs,
    remotePayload = null;
  if ((0, _enabled.shouldRunSiteRulesSession)(isEnabled && isAbOn, overrideMode))
    try {
      remotePayload = await Promise.race([deps.getSiteRules(), new Promise(resolve => setTimeout(() => resolve(null), budgetMs))])
    } catch {
      remotePayload = null
    }
  let abLabel = null === abConfig ? "unloaded" : isAbOn ? "on" : "off",
    snapshot = buildSnapshot(
      siteKey,
      remotePayload,
      deps.extensionVersion,
      overrideMode,
      killSwitch,
      { enabled: isEnabled, ab: abLabel }
    );
  return {
    snapshot: snapshot,
    abLabel: abLabel,
    budgetMs: budgetMs,
    payloadArrived: null !== remotePayload
  }
}
async function beginSiteRulesSession(siteKey, deps = createDefaultSessionDeps()) {
  let{ snapshot: snapshot, abLabel: abLabel, budgetMs: budgetMs, payloadArrived: payloadArrived } = await resolveSnapshot(siteKey, deps),
    overrideMode = snapshot.overrideMode,
    isEnabled = snapshot.gate.enabled;
  for (let listener of (currentSnapshot = snapshot,
    pageSnapshotPromises.has(siteKey) && publishPageSnapshot(siteKey, snapshot),
    "remote" === overrideMode
      && "remote" !== currentSnapshot.rules.source
      && console.warn(
        `[site-rules] "New scheme" was forced but remote rules were still not used this time site=${siteKey}` /*zh*/,
        {
          source: currentSnapshot.rules.source,
          budgetMs: budgetMs,
          payloadArrived: payloadArrived
        }
      ),
    console.info(
      `[site-rules] Config in effect for this fill site=${siteKey} source=${currentSnapshot.rules.source} version=${currentSnapshot.rules.ruleVersion} enabled=${isEnabled} ab=${abLabel} override=${overrideMode ?? "none"} killswitch=${currentSnapshot.trackingParams.killswitch_mode ?? "?"}` /*zh*/,
      {
        ...currentSnapshot.trackingParams,
        override_mode: overrideMode ?? "none",
        site_rules_enabled: isEnabled,
        ab_site_rules: abLabel
      }
    ),
    snapshotListeners))
    try {
      listener(currentSnapshot)
    } catch (error) {
      console.warn("[site-rules] Snapshot subscription callback error" /*zh*/, error)
    }
  return currentSnapshot
}
let pageSnapshots = new Map,
  pageSnapshotPromises = new Map,
  pageSnapshotListeners = new Set;
function publishPageSnapshot(siteKey, snapshot) {
  for (let listener of (pageSnapshots.set(siteKey, snapshot), pageSnapshotListeners))
    try {
      listener(snapshot)
    } catch (error) {
      console.warn(
        "[site-rules] Page-level snapshot subscription callback error" /*zh*/,
        error
      )
    }
}
function onSiteRulesPageSnapshot(listener) {
  return pageSnapshotListeners.add(listener),
    () => {
      pageSnapshotListeners.delete(listener)
    }
}
async function awaitGateWithTimeout(deps, timeoutMs) {
  let waitForGate = deps.waitForGate;
  if (!waitForGate) return 0;
  let overrideMode = null;
  try {
    overrideMode = await deps.readOverride()
  } catch {
    overrideMode = null
  }
  if (null !== overrideMode) return 0;
  let startedAt = Date.now(), timeoutId = null;
  try {
    await Promise.race([
      Promise.resolve().then(() => waitForGate()).catch(() => undefined),
      new Promise(resolve => {
        timeoutId = setTimeout(resolve, timeoutMs)
      })
    ])
  } finally {
    null !== timeoutId && clearTimeout(timeoutId)
  }
  return Date.now() - startedAt
}
function primeSiteRulesPageSnapshot(siteKey, deps = createDefaultSessionDeps(), options = {}) {
  let pendingSnapshot = pageSnapshotPromises.get(siteKey);
  if (pendingSnapshot) return pendingSnapshot;
  let gateWaitMs = options.gateWaitMs ?? DEFAULT_GATE_WAIT_MS,
    snapshotPromise = (async() => {
      try {
        let gateWaitedMs = await awaitGateWithTimeout(deps, gateWaitMs),
          { snapshot: snapshot, abLabel: abLabel } = await resolveSnapshot(siteKey, deps, PAGE_SNAPSHOT_FETCH_BUDGET_MS);
        return publishPageSnapshot(siteKey, snapshot),
          console.info(`[site-rules] Page-level snapshot created site=${siteKey} source=${snapshot.rules.source} version=${snapshot.rules.ruleVersion} enabled=${snapshot.gate.enabled} ab=${abLabel} override=${snapshot.overrideMode ?? "none"} killswitch=${snapshot.killswitchMode} gateWaitMs=${gateWaitedMs}` /*zh*/),
          snapshot
      } catch (error) {
        return console.warn(
          `[site-rules] Page-level snapshot creation failed, falling back to built-in values site=${siteKey}` /*zh*/,
          error
        ),
          null
      }
    })();
  return pageSnapshotPromises.set(siteKey, snapshotPromise),
    snapshotPromise
}
async function refreshSiteRulesPageSnapshot(siteKey, deps = createDefaultSessionDeps(), options = {}) {
  if (!pageSnapshotPromises.has(siteKey)) return null;
  try {
    await awaitGateWithTimeout(deps, options.gateWaitMs ?? DEFAULT_GATE_WAIT_MS);
    let{ snapshot: snapshot } = await resolveSnapshot(siteKey, deps, PAGE_SNAPSHOT_FETCH_BUDGET_MS);
    return publishPageSnapshot(siteKey, snapshot), snapshot
  } catch (error) {
    return console.warn(
      `[site-rules] Page-level snapshot rebuild failed, keeping the previous snapshot site=${siteKey}` /*zh*/,
      error
    ),
      null
  }
}
function getSiteRulesPageSnapshot(siteKey) {
  return pageSnapshots.get(siteKey) ?? null
}
function resetSiteRulesPageSnapshotsForTests() {
  pageSnapshots.clear(), pageSnapshotPromises.clear()
}
function getCurrentSiteRulesSnapshot() {
  return currentSnapshot
}
