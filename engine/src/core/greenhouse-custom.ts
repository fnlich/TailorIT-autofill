import { GREENHOUSE_CUSTOM_SITES } from "../constants/core";
const fieldSnapshots = new WeakMap();
function getFieldSignature(field, form) {
  return JSON.stringify(field.inputs.map(input => ({
    name: input.name,
    kind: getControlKind(input),
    type: input.getAttribute("type"),
    label: getControlLabel(input, form),
    legend: normalizeText(input.closest("fieldset")?.querySelector(":scope > legend")?.textContent),
    required: input.required,
    ariaRequired: input.getAttribute("aria-required"),
    multiple: input.tagName === "SELECT" && input.multiple,
    options: input.tagName === "SELECT" ? Array.from(input.options).map(option => [option.value, normalizeText(option.textContent), option.disabled, option.parentElement?.getAttribute("disabled")]) : input.type === "radio" || input.type === "checkbox" ? input.getAttribute("value") : null
  })));
}
export function isGreenhouseCustomFieldCurrent(field) {
  const snapshot = fieldSnapshots.get(field);
  if (!snapshot || !snapshot.form.isConnected) return false;
  const currentControls = Array.from(snapshot.form.querySelectorAll("input,select,textarea")).filter(control => control.form === snapshot.form && control.name === field.name && !control.matches(":disabled"));
  return currentControls.length === field.inputs.length && currentControls.every((currentControl, index) => currentControl === field.inputs[index]) && field.inputs.every(input => input.isConnected && snapshot.form.contains(input) && input.form === snapshot.form && input.name === field.name && isFillableControl(input, snapshot.form)) && getFieldSignature(field, snapshot.form) === snapshot.signature;
}
export function resolveGreenhouseCustomSource(pageUrl) {
  try {
    const url = new URL(pageUrl);
    if (url.username || url.password) return null;
    for (const site of GREENHOUSE_CUSTOM_SITES) {
      const pathMatch = url.origin === site.origin && url.pathname.match(site.path);
      if (!pathMatch) continue;
      const jobId = pathMatch[1];
      const ghJobIds = url.searchParams.getAll("gh_jid");
      if (ghJobIds.some(ghJobId => ghJobId !== jobId)) break;
      return {
        siteId: site.siteId,
        boardToken: site.boardToken,
        jobId,
        pageUrl: url.href,
        apiUrl: `https://boards-api.greenhouse.io/v1/boards/${site.boardToken}/jobs/${jobId}?questions=true`
      };
    }
  } catch {}
  return null;
}
export function validateGreenhouseCustomJob(source, job) {
  if (!job || typeof job !== "object") return false;
  const jobData = job;
  const pageSource = resolveGreenhouseCustomSource(source.pageUrl);
  const absoluteUrlSource = typeof jobData.absolute_url === "string" && resolveGreenhouseCustomSource(jobData.absolute_url);
  return !!pageSource && !!absoluteUrlSource && pageSource.siteId === source.siteId && pageSource.boardToken === source.boardToken && pageSource.jobId === source.jobId && pageSource.apiUrl === source.apiUrl && absoluteUrlSource.siteId === source.siteId && absoluteUrlSource.boardToken === source.boardToken && absoluteUrlSource.jobId === source.jobId && String(jobData.id) === source.jobId && Array.isArray(jobData.questions) && jobData.questions.length > 0 && jobData.questions.every(question => typeof question?.label === "string" && typeof question.required === "boolean" && Array.isArray(question.fields) && question.fields.every(apiField => typeof apiField?.name === "string" && !!apiField.name && typeof apiField.type === "string" && (apiField.values === undefined || Array.isArray(apiField.values) && apiField.values.every(apiValue => typeof apiValue?.label === "string" && ["string", "number"].includes(typeof apiValue.value)))));
}
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").replace(/[\s*]+$/, "").trim();
}
function isElementVisible(element) {
  if (element.closest('[hidden], [inert], [aria-hidden="true"]')) return false;
  const style = element.ownerDocument.defaultView?.getComputedStyle(element);
  return !!style && style.display !== "none" && style.visibility !== "hidden" && style.visibility !== "collapse" && element.getClientRects().length > 0;
}
function getFormLabelTexts(control, form) {
  return Array.from(control.labels || []).filter(label => label.closest("form") === form).map(labelElement => normalizeText(labelElement.textContent)).filter(Boolean);
}
function getControlLabel(control, form) {
  const labelTexts = getFormLabelTexts(control, form);
  const labelledByIds = (control.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean);
  const labelledByElements = labelledByIds.map(id => control.ownerDocument.getElementById(id));
  const labelledByText = labelledByElements.length && labelledByElements.every(labelElement => labelElement && form.contains(labelElement)) ? normalizeText(labelledByElements.map(labelElement => labelElement.textContent).join(" ")) : "";
  return labelTexts.join(" ") || labelledByText || normalizeText(control.getAttribute("aria-label"));
}
function isFillableControl(control, form) {
  return !(control.form !== form || control.matches(":disabled") || control.hasAttribute("readonly") || control.closest('[inert], [aria-disabled="true"], [aria-readonly="true"]') || control.tagName === "INPUT" && ["hidden", "password", "submit", "button", "reset", "image"].includes(control.type)) && (!!isElementVisible(control) || control.tagName === "INPUT" && control.type === "file" && Array.from(control.labels || []).some(label => label.closest("form") === form && isElementVisible(label)));
}
function getControlKind(control) {
  if (control.matches('[role="combobox"], [role="listbox"]') || control.getAttribute("aria-autocomplete")) return null;
  if (control.tagName === "TEXTAREA") return "textarea";
  if (control.tagName === "SELECT") return "select";
  const inputType = control.type;
  return ["radio", "checkbox", "file"].includes(inputType) ? inputType : ["text", "email", "tel", "url", "number", "date", "month"].includes(inputType) ? "text" : null;
}
function isApiTypeCompatible(apiType, kind, control) {
  return apiType === "input_text" ? kind === "text" : apiType === "textarea" ? kind === "textarea" : apiType === "input_file" ? kind === "file" : apiType === "multi_value_single_select" ? kind === "radio" || kind === "select" && !control.multiple : apiType === "multi_value_multi_select" && (kind === "checkbox" || kind === "select" && control.multiple);
}
export function discoverGreenhouseCustomFields(pageDocument, source, job) {
  const result = {
    form: null,
    fields: [],
    skipped: []
  };
  if (!validateGreenhouseCustomJob(source, job)) return {
    ...result,
    reason: "source-mismatch"
  };
  const apiFields = job.questions.flatMap(question => question.fields.map(field => ({
    question,
    field
  })));
  const apiFieldNames = new Set(apiFields.map(({
    field
  }) => field.name));
  const getFillableControls = formElement => Array.from(formElement.querySelectorAll("input,select,textarea")).filter(control => isFillableControl(control, formElement));
  const candidateForms = Array.from(pageDocument.forms).filter(candidate => new Set(getFillableControls(candidate).map(control => control.name).filter(name => apiFieldNames.has(name))).size >= 2);
  if (candidateForms.length !== 1) return {
    ...result,
    reason: candidateForms.length ? "ambiguous-form" : "missing-form"
  };
  const form = candidateForms[0];
  result.form = form;
  const controlsByName = new Map();
  for (const control of getFillableControls(form)) if (control.name) controlsByName.set(control.name, [...(controlsByName.get(control.name) || []), control]);
  for (const [name, controls] of controlsByName) {
    const matchingApiFields = apiFields.filter(({
      field: candidateField
    }) => candidateField.name === name);
    const skip = reason => result.skipped.push({
      name,
      reason
    });
    if (matchingApiFields.length > 1) {
      skip("ambiguous-api-field");
      continue;
    }
    const namedControls = Array.from(form.querySelectorAll("input,select,textarea")).filter(control => control.form === form && control.name === name && !control.matches(":disabled"));
    if (namedControls.length !== controls.length) {
      skip("ambiguous-control");
      continue;
    }
    const apiField = matchingApiFields[0];
    const primaryControl = controls[0];
    const kind = getControlKind(primaryControl);
    if (!kind || controls.some(control => getControlKind(control) !== kind)) {
      skip("unsupported-control");
      continue;
    }
    if (controls.length > 1 && kind !== "radio" && kind !== "checkbox") {
      skip("ambiguous-control");
      continue;
    }
    if (apiField && !isApiTypeCompatible(apiField.field.type, kind, primaryControl)) {
      skip("type-mismatch");
      continue;
    }
    const controlLabel = getControlLabel(primaryControl, form);
    const fieldset = primaryControl.closest("fieldset");
    const legendText = fieldset && form.contains(fieldset) ? normalizeText(fieldset.querySelector(":scope > legend")?.textContent) : "";
    const isGroup = kind === "radio" || kind === "checkbox" && controls.length > 1;
    const label = isGroup ? legendText : controlLabel;
    if (!label) {
      skip("missing-label");
      continue;
    }
    if (apiField && normalizeText(apiField.question.label) !== label) {
      skip("label-mismatch");
      continue;
    }
    const options = kind === "select" ? Array.from(primaryControl.options).filter(option => option.value !== "" && !option.disabled && !(option.parentElement?.tagName === "OPTGROUP" && option.parentElement.disabled)).map(option => ({
      label: normalizeText(option.textContent),
      value: option.value
    })) : kind === "radio" || kind === "checkbox" ? controls.map(input => ({
      label: getControlLabel(input, form),
      value: input.getAttribute("value") ?? "on",
      input
    })) : [];
    if (options.some(option => !option.label) || new Set(options.map(option => option.value)).size !== options.length) {
      skip("ambiguous-options");
      continue;
    }
    if (["select", "radio"].includes(kind) && !options.length) {
      skip("missing-options");
      continue;
    }
    const apiValues = apiField?.field.values || [];
    if (apiField && ["select", "radio", "checkbox"].includes(kind) && (options.length !== apiValues.length || options.some(option => !apiValues.some(apiValue => String(apiValue.value) === option.value && normalizeText(apiValue.label) === option.label)))) {
      skip("options-mismatch");
      continue;
    }
    const discoveredField = {
      name,
      label,
      required: controls.some(control => control.required || control.getAttribute("aria-required") === "true") || !!apiField?.question.required,
      kind,
      input: primaryControl,
      inputs: controls,
      options,
      source: apiField ? "api" : "dom"
    };
    fieldSnapshots.set(discoveredField, {
      form,
      signature: getFieldSignature(discoveredField, form)
    });
    result.fields.push(discoveredField);
  }
  for (const apiFieldName of apiFieldNames) if (!controlsByName.has(apiFieldName)) result.skipped.push({
    name: apiFieldName,
    reason: "not-rendered"
  });
  const labelCounts = new Map();
  for (const field of result.fields) {
    const labelKey = normalizeText(field.label).toLowerCase();
    labelCounts.set(labelKey, (labelCounts.get(labelKey) || 0) + 1);
  }
  result.fields = result.fields.filter(field => labelCounts.get(normalizeText(field.label).toLowerCase()) === 1 || (result.skipped.push({
    name: field.name,
    reason: "ambiguous-label"
  }), false));
  return result;
}
