import { ORACLE_PROFILE_SNAPSHOT_REQUEST, ORACLE_PROFILE_SNAPSHOT_RESPONSE } from "../constants/core";
export { ORACLE_PROFILE_SNAPSHOT_REQUEST };
export { ORACLE_PROFILE_SNAPSHOT_RESPONSE };
function parseOracleApplySectionUrl(url) {
  try {
    const parsedUrl = new URL(url);
    const sectionMatch = /^\/hcmUI\/CandidateExperience\/[^/]+\/sites\/[^/]+\/(?:job\/[^/]+|jobs\/preview\/[^/]+)\/apply\/section\/(\d+)\/?$/.exec(parsedUrl.pathname);
    if (parsedUrl.protocol !== "https:" || parsedUrl.username || parsedUrl.password || !/\.(?:oraclecloud|oraclegovcloud)\.com$/.test(parsedUrl.hostname) || !sectionMatch) return null;
    return {
      key: `${parsedUrl.origin}${parsedUrl.pathname.replace(/\/+$/, "")}`,
      section: sectionMatch[1]
    };
  } catch {
    return null;
  }
}
function unwrapObservable(value) {
  return typeof value === "function" ? typeof value.peek === "function" ? value.peek() : undefined : value;
}
function isElementVisible(element, ownerWindow) {
  if (!element.isConnected || element.getClientRects().length === 0 || element.closest('[hidden], [aria-hidden="true"]')) return false;
  const computedStyle = ownerWindow.getComputedStyle(element);
  return computedStyle.display !== "none" && computedStyle.visibility !== "hidden" && computedStyle.opacity !== "0";
}
function getKnockoutViewModels(element) {
  const viewModels = new Set();
  const knockoutKeys = Object.keys(element).filter(key => key.startsWith("__ko__"));
  if (knockoutKeys.length > 4) return [];
  for (const knockoutKey of knockoutKeys) {
    const knockoutData = Object.getOwnPropertyDescriptor(element, knockoutKey)?.value;
    if (!knockoutData || typeof knockoutData !== "object") continue;
    const descriptors = Object.values(Object.getOwnPropertyDescriptors(knockoutData));
    if (descriptors.length > 32) return [];
    for (const descriptor of descriptors) {
      const bindingContext = descriptor.value?.context;
      if (bindingContext?.$data) viewModels.add(bindingContext.$data);
      if (bindingContext?.$component) viewModels.add(bindingContext.$component);
    }
  }
  return [...viewModels];
}
function formatFieldValue(value) {
  if (value == null) return "";
  if (typeof value === "string") return value.length <= 10000 ? value : undefined;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (Array.isArray(value) && value.length <= 64 && value.every(item => typeof item === "string")) {
    const joined = value.join(", ");
    return joined.length <= 10000 ? joined : undefined;
  }
}
function readFieldValue(field) {
  const rawValue = unwrapObservable(field.value);
  if (unwrapObservable(field.name) === "currentJobFlag" && (rawValue === "Y" || rawValue === "N")) return rawValue === "Y" ? "Yes" : "No";
  const valueLabel = unwrapObservable(field.valueLabel);
  if (valueLabel !== undefined) {
    const formattedLabel = formatFieldValue(valueLabel);
    return formattedLabel ?? (rawValue == null ? "" : undefined);
  }
  return formatFieldValue(rawValue);
}
function extractSectionEntries(viewModel, expectedType, sectionNumber) {
  if (!viewModel || unwrapObservable(viewModel.type) !== expectedType || String(unwrapObservable(viewModel.sectionNumber)) !== sectionNumber) return null;
  const forms = unwrapObservable(viewModel.forms);
  if (!Array.isArray(forms) || forms.length > 64) return null;
  const entries = [];
  for (const formObservable of forms) {
    const form = unwrapObservable(formObservable);
    const fields = unwrapObservable(form?.elements);
    if (!Array.isArray(fields) || fields.length > 256) return null;
    const entry = {};
    for (const field of fields) {
      if (!field || unwrapObservable(field.isHidden) !== false) continue;
      const label = unwrapObservable(field.label);
      if (typeof label !== "string" || !label.trim() || label.length > 500 || label === "__proto__" || label === "constructor" || label === "prototype") continue;
      const fieldValue = readFieldValue(field);
      if (fieldValue !== undefined) entry[label] = fieldValue;
    }
    if (Object.keys(entry).length > 0) entries.push(entry);
  }
  return entries;
}
export function readOracleProfileSnapshot(targetDocument = document) {
  try {
    const sectionRoute = parseOracleApplySectionUrl(targetDocument.location.href);
    const ownerWindow = targetDocument.defaultView;
    if (!sectionRoute || !ownerWindow) return null;
    const containers = Array.from(targetDocument.querySelectorAll(".timeline-container, .profile-item-container")).filter(candidate => isElementVisible(candidate, ownerWindow) && candidate.closest("apply-flow-section")?.id === `section-${sectionRoute.section}`);
    if (containers.length === 0 || containers.length > 16) return null;
    const snapshot = {
      education: [],
      employment: []
    };
    const seenViewModels = new Set();
    let hasEntries = false;
    for (const container of containers) {
      if (Array.from(container.querySelectorAll("timeline-form-builder, .timeline-form-content")).some(formBuilder => isElementVisible(formBuilder, ownerWindow))) return null;
      const viewModels = getKnockoutViewModels(container).filter(candidateViewModel => candidateViewModel.educationViewModel || candidateViewModel.experienceViewModel || candidateViewModel.forms);
      if (viewModels.length !== 1) return null;
      const viewModel = viewModels[0];
      if (!seenViewModels.has(viewModel)) {
        seenViewModels.add(viewModel);
        if (viewModel.educationViewModel || viewModel.experienceViewModel) {
          if (unwrapObservable(viewModel.showTimeline) !== true) return null;
          for (const [snapshotKey, timelineType, timelineViewModel] of [["education", "educations", viewModel.educationViewModel], ["employment", "experiences", viewModel.experienceViewModel]]) {
            if (!timelineViewModel) continue;
            const timelineEntries = extractSectionEntries(timelineViewModel, timelineType, sectionRoute.section);
            if (!timelineEntries) return null;
            snapshot[snapshotKey].push(...timelineEntries);
            hasEntries = true;
          }
        } else {
          if (unwrapObservable(viewModel.isReady) !== true || unwrapObservable(viewModel.hasActiveForm) !== false) return null;
          const formType = unwrapObservable(viewModel.type);
          if (formType !== "educations" && formType !== "experiences") return null;
          const formEntries = extractSectionEntries(viewModel, formType, sectionRoute.section);
          if (!formEntries) return null;
          snapshot[formType === "educations" ? "education" : "employment"].push(...formEntries);
          hasEntries = true;
        }
      }
    }
    return hasEntries ? snapshot : null;
  } catch {
    return null;
  }
}
const BRIDGED_WINDOWS = new WeakSet();
export function installOracleProfileSnapshotBridge(targetWindow) {
  if (!BRIDGED_WINDOWS.has(targetWindow)) {
    BRIDGED_WINDOWS.add(targetWindow);
    targetWindow.addEventListener(ORACLE_PROFILE_SNAPSHOT_REQUEST, event => {
      try {
        const detail = event.detail;
        if (typeof detail !== "string" || detail.length > 2048) return;
        const request = JSON.parse(detail);
        const sectionRoute = parseOracleApplySectionUrl(targetWindow.location.href);
        if (!sectionRoute || request.scope !== sectionRoute.key || typeof request.requestId !== "string" || request.requestId.length > 128) return;
        targetWindow.dispatchEvent(new targetWindow.CustomEvent(ORACLE_PROFILE_SNAPSHOT_RESPONSE, {
          detail: JSON.stringify({
            requestId: request.requestId,
            scope: sectionRoute.key,
            snapshot: readOracleProfileSnapshot(targetWindow.document)
          })
        }));
      } catch {}
    });
  }
}
export function requestOracleProfileSnapshot(targetWindow = window) {
  const sectionRoute = parseOracleApplySectionUrl(targetWindow.location.href);
  if (!sectionRoute) return null;
  const requestId = targetWindow.crypto?.randomUUID?.();
  if (!requestId || typeof targetWindow.addEventListener !== "function") return null;
  let snapshotResult = null;
  const handleResponse = event => {
    try {
      const detail = event.detail;
      if (typeof detail !== "string" || detail.length > 1000000) return;
      const response = JSON.parse(detail);
      if (response.requestId !== requestId || response.scope !== sectionRoute.key || parseOracleApplySectionUrl(targetWindow.location.href)?.key !== sectionRoute.key) return;
      const snapshot = response.snapshot;
      if (!snapshot || !Array.isArray(snapshot.education) || !Array.isArray(snapshot.employment)) return;
      const isValid = [snapshot.education, snapshot.employment].every(entries => entries.length <= 64 && entries.every(entry => !!entry && typeof entry === "object" && !Array.isArray(entry) && Object.keys(entry).length <= 256 && Object.entries(entry).every(([label, value]) => label.length <= 500 && typeof value === "string" && value.length <= 10000)));
      if (isValid) snapshotResult = {
        education: snapshot.education,
        employment: snapshot.employment
      };
    } catch {}
  };
  targetWindow.addEventListener(ORACLE_PROFILE_SNAPSHOT_RESPONSE, handleResponse);
  try {
    targetWindow.dispatchEvent(new targetWindow.CustomEvent(ORACLE_PROFILE_SNAPSHOT_REQUEST, {
      detail: JSON.stringify({
        requestId,
        scope: sectionRoute.key
      })
    }));
  } catch {
    return null;
  } finally {
    targetWindow.removeEventListener(ORACLE_PROFILE_SNAPSHOT_RESPONSE, handleResponse);
  }
  return snapshotResult;
}
