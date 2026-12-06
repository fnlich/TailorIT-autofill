var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "ORACLE_PROFILE_SNAPSHOT_REQUEST",
    () => ORACLE_PROFILE_SNAPSHOT_REQUEST
  ),
  parcelHelpers.export(
    exports,
    "ORACLE_PROFILE_SNAPSHOT_RESPONSE",
    () => ORACLE_PROFILE_SNAPSHOT_RESPONSE
  ),
  parcelHelpers.export(exports, "readOracleProfileSnapshot", () => readOracleProfileSnapshot),
  parcelHelpers.export(
    exports,
    "installOracleProfileSnapshotBridge",
    () => installOracleProfileSnapshotBridge
  ),
  parcelHelpers.export(
    exports,
    "requestOracleProfileSnapshot",
    () => requestOracleProfileSnapshot
  );
let ORACLE_PROFILE_SNAPSHOT_REQUEST = "tailorit:oracle-profile-snapshot-request",
  ORACLE_PROFILE_SNAPSHOT_RESPONSE = "tailorit:oracle-profile-snapshot-response";
function parseOracleApplySectionUrl(url) {
  try {
    let parsedUrl = new URL(url),
      sectionMatch = /^\/hcmUI\/CandidateExperience\/[^/]+\/sites\/[^/]+\/(?:job\/[^/]+|jobs\/preview\/[^/]+)\/apply\/section\/(\d+)\/?$/.exec(parsedUrl.pathname);
    if ("https:" !== parsedUrl.protocol
      || parsedUrl.username
      || parsedUrl.password
      || !/\.(?:oraclecloud|oraclegovcloud)\.com$/.test(parsedUrl.hostname)
      || !sectionMatch)
      return null;
    return {
      key: `${parsedUrl.origin}${parsedUrl.pathname.replace(/\/+$/, "")}`,
      section: sectionMatch[1]
    }
  } catch {
    return null
  }
}
function unwrapObservable(value) {
  return "function" == typeof value ? "function" == typeof value.peek ? value.peek() : undefined : value
}
function isElementVisible(element, ownerWindow) {
  if (!element.isConnected || 0 === element.getClientRects().length || element.closest('[hidden], [aria-hidden="true"]'))
    return false;
  let computedStyle = ownerWindow.getComputedStyle(element);
  return "none" !== computedStyle.display && "hidden" !== computedStyle.visibility && "0" !== computedStyle.opacity
}
function getKnockoutViewModels(element) {
  let viewModels = new Set,
    knockoutKeys = Object.keys(element).filter(key => key.startsWith("__ko__"));
  if (knockoutKeys.length > 4) return [];
  for (let knockoutKey of knockoutKeys) {
    let knockoutData = Object.getOwnPropertyDescriptor(element, knockoutKey)?.value;
    if (!knockoutData || "object" != typeof knockoutData) continue;
    let descriptors = Object.values(Object.getOwnPropertyDescriptors(knockoutData));
    if (descriptors.length > 32) return [];
    for (let descriptor of descriptors) {
      let bindingContext = descriptor.value?.context;
      bindingContext?.$data && viewModels.add(bindingContext.$data),
        bindingContext?.$component && viewModels.add(bindingContext.$component)
    }
  }
  return [...viewModels]
}
function formatFieldValue(value) {
  if (null == value) return "";
  if ("string" == typeof value) return value.length <= 1e4 ? value : undefined;
  if ("boolean" == typeof value) return value ? "Yes" : "No";
  if ("number" == typeof value && Number.isFinite(value)) return String(value);
  if (Array.isArray(value) && value.length <= 64 && value.every(item => "string" == typeof item)) {
    let joined = value.join(", ");
    return joined.length <= 1e4 ? joined : undefined
  }
}
function readFieldValue(field) {
  let rawValue = unwrapObservable(field.value);
  if ("currentJobFlag" === unwrapObservable(field.name) && ("Y" === rawValue || "N" === rawValue)) return "Y" === rawValue ? "Yes" : "No";
  let valueLabel = unwrapObservable(field.valueLabel);
  if (undefined !== valueLabel) {
    let formattedLabel = formatFieldValue(valueLabel);
    return formattedLabel ?? (null == rawValue ? "" : undefined)
  }
  return formatFieldValue(rawValue)
}
function extractSectionEntries(viewModel, expectedType, sectionNumber) {
  if (!viewModel
    || unwrapObservable(viewModel.type) !== expectedType
    || String(unwrapObservable(viewModel.sectionNumber)) !== sectionNumber) return null;
  let forms = unwrapObservable(viewModel.forms);
  if (!Array.isArray(forms) || forms.length > 64) return null;
  let entries = [];
  for (let formObservable of forms) {
    let form = unwrapObservable(formObservable),
      fields = unwrapObservable(form?.elements);
    if (!Array.isArray(fields) || fields.length > 256) return null;
    let entry = {};
    for (let field of fields) {
      if (!field || false !== unwrapObservable(field.isHidden)) continue;
      let label = unwrapObservable(field.label);
      if ("string" != typeof label
        || !label.trim()
        || label.length > 500
        || "__proto__" === label
        || "constructor" === label
        || "prototype" === label)
        continue;
      let fieldValue = readFieldValue(field);
      undefined !== fieldValue && (entry[label] = fieldValue)
    }
    Object.keys(entry).length > 0 && entries.push(entry)
  }
  return entries
}
function readOracleProfileSnapshot(targetDocument = document) {
  try {
    let sectionRoute = parseOracleApplySectionUrl(targetDocument.location.href),
      ownerWindow = targetDocument.defaultView;
    if (!sectionRoute || !ownerWindow) return null;
    let containers = Array.from(targetDocument.querySelectorAll(".timeline-container, .profile-item-container"))
      .filter(candidate => isElementVisible(candidate, ownerWindow)
        && candidate.closest("apply-flow-section")?.id === `section-${sectionRoute.section}`);
    if (0 === containers.length || containers.length > 16) return null;
    let snapshot = { education: [], employment: [] },
      seenViewModels = new Set,
      hasEntries = false;
    for (let container of containers) {
      if (Array.from(container.querySelectorAll("timeline-form-builder, .timeline-form-content"))
        .some(formBuilder => isElementVisible(formBuilder, ownerWindow)))
        return null;
      let viewModels = getKnockoutViewModels(container)
        .filter(candidateViewModel => candidateViewModel.educationViewModel || candidateViewModel.experienceViewModel || candidateViewModel.forms);
      if (1 !== viewModels.length) return null;
      let viewModel = viewModels[0];
      if (!seenViewModels.has(viewModel)) {
        if (seenViewModels.add(viewModel),
          viewModel.educationViewModel || viewModel.experienceViewModel) {
          if (true !== unwrapObservable(viewModel.showTimeline)) return null;
          for (let[snapshotKey, timelineType, timelineViewModel]of [
            ["education", "educations", viewModel.educationViewModel],
            ["employment", "experiences", viewModel.experienceViewModel]
          ]) {
            if (!timelineViewModel) continue;
            let timelineEntries = extractSectionEntries(timelineViewModel, timelineType, sectionRoute.section);
            if (!timelineEntries) return null;
            snapshot[snapshotKey].push(...timelineEntries),
              hasEntries = true
          }
        } else {
          if (true !== unwrapObservable(viewModel.isReady) || false !== unwrapObservable(viewModel.hasActiveForm)) return null;
          let formType = unwrapObservable(viewModel.type);
          if ("educations" !== formType && "experiences" !== formType) return null;
          let formEntries = extractSectionEntries(viewModel, formType, sectionRoute.section);
          if (!formEntries) return null;
          snapshot["educations" === formType ? "education" : "employment"].push(...formEntries),
            hasEntries = true
        }
      }
    }
    return hasEntries ? snapshot : null
  } catch {
    return null
  }
}
let BRIDGED_WINDOWS = new WeakSet;
function installOracleProfileSnapshotBridge(targetWindow) {
  BRIDGED_WINDOWS.has(targetWindow)
    || (BRIDGED_WINDOWS.add(targetWindow),
      targetWindow.addEventListener(ORACLE_PROFILE_SNAPSHOT_REQUEST, event => {
        try {
          let detail = event.detail;
          if ("string" != typeof detail || detail.length > 2048) return;
          let request = JSON.parse(detail),
            sectionRoute = parseOracleApplySectionUrl(targetWindow.location.href);
          if (!sectionRoute
            || request.scope !== sectionRoute.key
            || "string" != typeof request.requestId
            || request.requestId.length > 128) return;
          targetWindow.dispatchEvent(new targetWindow.CustomEvent(ORACLE_PROFILE_SNAPSHOT_RESPONSE, {
            detail: JSON.stringify({
              requestId: request.requestId,
              scope: sectionRoute.key,
              snapshot: readOracleProfileSnapshot(targetWindow.document)
            })
          }))
        } catch {}
      }))
}
function requestOracleProfileSnapshot(targetWindow = window) {
  let sectionRoute = parseOracleApplySectionUrl(targetWindow.location.href);
  if (!sectionRoute) return null;
  let requestId = targetWindow.crypto?.randomUUID?.();
  if (!requestId || "function" != typeof targetWindow.addEventListener) return null;
  let snapshotResult = null,
    handleResponse = event => {
      try {
        let detail = event.detail;
        if ("string" != typeof detail || detail.length > 1e6) return;
        let response = JSON.parse(detail);
        if (response.requestId !== requestId
          || response.scope !== sectionRoute.key
          || parseOracleApplySectionUrl(targetWindow.location.href)?.key !== sectionRoute.key) return;
        let snapshot = response.snapshot;
        if (!snapshot || !Array.isArray(snapshot.education) || !Array.isArray(snapshot.employment)) return;
        let isValid = [snapshot.education, snapshot.employment].every(entries => entries.length <= 64
          && entries.every(entry => !!entry
            && "object" == typeof entry
            && !Array.isArray(entry)
            && Object.keys(entry).length <= 256
            && Object.entries(entry)
              .every(([label, value]) => label.length <= 500 && "string" == typeof value && value.length <= 1e4)));
        isValid && (snapshotResult = { education: snapshot.education, employment: snapshot.employment })
      } catch {}
    };
  targetWindow.addEventListener(ORACLE_PROFILE_SNAPSHOT_RESPONSE, handleResponse);
  try {
    targetWindow.dispatchEvent(new targetWindow.CustomEvent(
      ORACLE_PROFILE_SNAPSHOT_REQUEST,
      { detail: JSON.stringify({ requestId: requestId, scope: sectionRoute.key }) }
    ))
  } catch {
    return null
  } finally {
    targetWindow.removeEventListener(ORACLE_PROFILE_SNAPSHOT_RESPONSE, handleResponse)
  }
  return snapshotResult
}
