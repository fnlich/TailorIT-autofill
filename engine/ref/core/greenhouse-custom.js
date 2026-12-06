var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isGreenhouseCustomFieldCurrent",
    () => isGreenhouseCustomFieldCurrent
  ),
  parcelHelpers.export(
    exports,
    "resolveGreenhouseCustomSource",
    () => resolveGreenhouseCustomSource
  ),
  parcelHelpers.export(
    exports,
    "validateGreenhouseCustomJob",
    () => validateGreenhouseCustomJob
  ),
  parcelHelpers.export(
    exports,
    "discoverGreenhouseCustomFields",
    () => discoverGreenhouseCustomFields
  );
let fieldSnapshots = new WeakMap;
function getFieldSignature(field, form) {
  return JSON.stringify(field.inputs.map(input => ({
    name: input.name,
    kind: getControlKind(input),
    type: input.getAttribute("type"),
    label: getControlLabel(input, form),
    legend: normalizeText(input.closest("fieldset")?.querySelector(":scope > legend")?.textContent),
    required: input.required,
    ariaRequired: input.getAttribute("aria-required"),
    multiple: "SELECT" === input.tagName && input.multiple,
    options: "SELECT" === input.tagName
      ? Array.from(input.options)
        .map(option => [
          option.value,
          normalizeText(option.textContent),
          option.disabled,
          option.parentElement?.getAttribute("disabled")
        ])
      : "radio" === input.type || "checkbox" === input.type ? input.getAttribute("value") : null
  })))
}
function isGreenhouseCustomFieldCurrent(field) {
  let snapshot = fieldSnapshots.get(field);
  if (!snapshot || !snapshot.form.isConnected) return false;
  let currentControls = Array.from(snapshot.form.querySelectorAll("input,select,textarea"))
    .filter(control => control.form === snapshot.form && control.name === field.name && !control.matches(":disabled"));
  return currentControls.length === field.inputs.length
    && currentControls.every((currentControl, index) => currentControl === field.inputs[index])
    && field.inputs.every(input => input.isConnected
      && snapshot.form.contains(input)
      && input.form === snapshot.form
      && input.name === field.name
      && isFillableControl(input, snapshot.form))
    && getFieldSignature(field, snapshot.form) === snapshot.signature
}
let GREENHOUSE_CUSTOM_SITES = [
  {
    siteId: "kaseya",
    origin: "https://www.kaseya.com",
    path: /^\/careers\/jobs\/id\/(\d+)\/?$/,
    boardToken: "kaseya"
  }
];
function resolveGreenhouseCustomSource(pageUrl) {
  try {
    let url = new URL(pageUrl);
    if (url.username || url.password) return null;
    for (let site of GREENHOUSE_CUSTOM_SITES) {
      let pathMatch = url.origin === site.origin && url.pathname.match(site.path);
      if (!pathMatch) continue;
      let jobId = pathMatch[1],
        ghJobIds = url.searchParams.getAll("gh_jid");
      if (ghJobIds.some(ghJobId => ghJobId !== jobId)) break;
      return {
        siteId: site.siteId,
        boardToken: site.boardToken,
        jobId: jobId,
        pageUrl: url.href,
        apiUrl: `https://boards-api.greenhouse.io/v1/boards/${site.boardToken}/jobs/${jobId}?questions=true`
      }
    }
  } catch {}
  return null
}
function validateGreenhouseCustomJob(source, job) {
  if (!job || "object" != typeof job) return false;
  let jobData = job,
    pageSource = resolveGreenhouseCustomSource(source.pageUrl),
    absoluteUrlSource = "string" == typeof jobData.absolute_url && resolveGreenhouseCustomSource(jobData.absolute_url);
  return !!pageSource
    && !!absoluteUrlSource
    && pageSource.siteId === source.siteId
    && pageSource.boardToken === source.boardToken
    && pageSource.jobId === source.jobId
    && pageSource.apiUrl === source.apiUrl
    && absoluteUrlSource.siteId === source.siteId
    && absoluteUrlSource.boardToken === source.boardToken
    && absoluteUrlSource.jobId === source.jobId
    && String(jobData.id) === source.jobId
    && Array.isArray(jobData.questions)
    && jobData.questions.length > 0
    && jobData.questions.every(question => "string" == typeof question?.label
      && "boolean" == typeof question.required
      && Array.isArray(question.fields)
      && question.fields.every(apiField => "string" == typeof apiField?.name
        && !!apiField.name
        && "string" == typeof apiField.type
        && (undefined === apiField.values
          || Array.isArray(apiField.values)
            && apiField.values.every(apiValue => "string" == typeof apiValue?.label && ["string", "number"].includes(typeof apiValue.value)))))
}
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").replace(/[\s*]+$/, "").trim()
}
function isElementVisible(element) {
  if (element.closest('[hidden], [inert], [aria-hidden="true"]')) return false;
  let style = element.ownerDocument.defaultView?.getComputedStyle(element);
  return !!style
    && "none" !== style.display
    && "hidden" !== style.visibility
    && "collapse" !== style.visibility
    && element.getClientRects().length > 0
}
function getFormLabelTexts(control, form) {
  return Array
    .from(control.labels || [])
    .filter(label => label.closest("form") === form)
    .map(labelElement => normalizeText(labelElement.textContent))
    .filter(Boolean)
}
function getControlLabel(control, form) {
  let labelTexts = getFormLabelTexts(control, form),
    labelledByIds = (control.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean),
    labelledByElements = labelledByIds.map(id => control.ownerDocument.getElementById(id)),
    labelledByText = labelledByElements.length && labelledByElements.every(labelElement => labelElement && form.contains(labelElement))
      ? normalizeText(labelledByElements.map(labelElement => labelElement.textContent).join(" "))
      : "";
  return labelTexts.join(" ") || labelledByText || normalizeText(control.getAttribute("aria-label"))
}
function isFillableControl(control, form) {
  return !(control.form !== form
      || control.matches(":disabled")
      || control.hasAttribute("readonly")
      || control.closest('[inert], [aria-disabled="true"], [aria-readonly="true"]')
      || "INPUT" === control.tagName && ["hidden", "password", "submit", "button", "reset", "image"].includes(control.type))
    && (!!isElementVisible(control)
      || "INPUT" === control.tagName
        && "file" === control.type
        && Array.from(control.labels || []).some(label => label.closest("form") === form && isElementVisible(label)))
}
function getControlKind(control) {
  if (control.matches('[role="combobox"], [role="listbox"]') || control.getAttribute("aria-autocomplete"))
    return null;
  if ("TEXTAREA" === control.tagName) return "textarea";
  if ("SELECT" === control.tagName) return "select";
  let inputType = control.type;
  return ["radio", "checkbox", "file"].includes(inputType)
    ? inputType
    : ["text", "email", "tel", "url", "number", "date", "month"].includes(inputType) ? "text" : null
}
function isApiTypeCompatible(apiType, kind, control) {
  return "input_text" === apiType
    ? "text" === kind
    : "textarea" === apiType
      ? "textarea" === kind
      : "input_file" === apiType
        ? "file" === kind
        : "multi_value_single_select" === apiType
          ? "radio" === kind || "select" === kind && !control.multiple
          : "multi_value_multi_select" === apiType && ("checkbox" === kind || "select" === kind && control.multiple)
}
function discoverGreenhouseCustomFields(pageDocument, source, job) {
  let result = { form: null, fields: [], skipped: [] };
  if (!validateGreenhouseCustomJob(source, job)) return { ...result, reason: "source-mismatch" };
  let apiFields = job.questions.flatMap(question => question.fields.map(field => ({ question: question, field: field }))),
    apiFieldNames = new Set(apiFields.map(({ field: field }) => field.name)),
    getFillableControls = formElement => Array.from(formElement.querySelectorAll("input,select,textarea"))
      .filter(control => isFillableControl(control, formElement)),
    candidateForms = Array.from(pageDocument.forms)
      .filter(candidate => new Set(getFillableControls(candidate).map(control => control.name).filter(name => apiFieldNames.has(name))).size >= 2);
  if (1 !== candidateForms.length) return { ...result, reason: candidateForms.length ? "ambiguous-form" : "missing-form" };
  let form = candidateForms[0];
  result.form = form;
  let controlsByName = new Map;
  for (let control of getFillableControls(form))
    control.name && controlsByName.set(control.name, [...controlsByName.get(control.name) || [], control]);
  for (let[name, controls]of controlsByName) {
    let matchingApiFields = apiFields.filter(({ field: candidateField }) => candidateField.name === name),
      skip = reason => result.skipped.push({ name: name, reason: reason });
    if (matchingApiFields.length > 1) {
      skip("ambiguous-api-field");
      continue
    }
    let namedControls = Array.from(form.querySelectorAll("input,select,textarea"))
      .filter(control => control.form === form && control.name === name && !control.matches(":disabled"));
    if (namedControls.length !== controls.length) {
      skip("ambiguous-control");
      continue
    }
    let apiField = matchingApiFields[0],
      primaryControl = controls[0],
      kind = getControlKind(primaryControl);
    if (!kind || controls.some(control => getControlKind(control) !== kind)) {
      skip("unsupported-control");
      continue
    }
    if (controls.length > 1 && "radio" !== kind && "checkbox" !== kind) {
      skip("ambiguous-control");
      continue
    }
    if (apiField && !isApiTypeCompatible(apiField.field.type, kind, primaryControl)) {
      skip("type-mismatch");
      continue
    }
    let controlLabel = getControlLabel(primaryControl, form),
      fieldset = primaryControl.closest("fieldset"),
      legendText = fieldset && form.contains(fieldset) ? normalizeText(fieldset.querySelector(":scope > legend")?.textContent) : "",
      isGroup = "radio" === kind || "checkbox" === kind && controls.length > 1,
      label = isGroup ? legendText : controlLabel;
    if (!label) {
      skip("missing-label");
      continue
    }
    if (apiField && normalizeText(apiField.question.label) !== label) {
      skip("label-mismatch");
      continue
    }
    let options = "select" === kind
      ? Array
        .from(primaryControl.options)
        .filter(option => "" !== option.value
          && !option.disabled
          && !(option.parentElement?.tagName === "OPTGROUP" && option.parentElement.disabled))
        .map(option => ({ label: normalizeText(option.textContent), value: option.value }))
      : "radio" === kind || "checkbox" === kind
        ? controls.map(input => ({
          label: getControlLabel(input, form),
          value: input.getAttribute("value") ?? "on",
          input: input
        }))
        : [];
    if (options.some(option => !option.label) || new Set(options.map(option => option.value)).size !== options.length) {
      skip("ambiguous-options");
      continue
    }
    if (["select", "radio"].includes(kind) && !options.length) {
      skip("missing-options");
      continue
    }
    let apiValues = apiField?.field.values || [];
    if (apiField
      && ["select", "radio", "checkbox"].includes(kind)
      && (options.length !== apiValues.length
        || options.some(option => !apiValues.some(apiValue => String(apiValue.value) === option.value && normalizeText(apiValue.label) === option.label)))) {
      skip("options-mismatch");
      continue
    }
    let discoveredField = {
      name: name,
      label: label,
      required: controls.some(control => control.required || "true" === control.getAttribute("aria-required"))
        || !!apiField?.question.required,
      kind: kind,
      input: primaryControl,
      inputs: controls,
      options: options,
      source: apiField ? "api" : "dom"
    };
    fieldSnapshots.set(
      discoveredField,
      { form: form, signature: getFieldSignature(discoveredField, form) }
    ),
      result.fields.push(discoveredField)
  }
  for (let apiFieldName of apiFieldNames)
    controlsByName.has(apiFieldName) || result.skipped.push({ name: apiFieldName, reason: "not-rendered" });
  let labelCounts = new Map;
  for (let field of result.fields) {
    let labelKey = normalizeText(field.label).toLowerCase();
    labelCounts.set(labelKey, (labelCounts.get(labelKey) || 0) + 1)
  }
  return result.fields = result.fields.filter(field => 1 === labelCounts.get(normalizeText(field.label).toLowerCase())
    || (result.skipped.push({ name: field.name, reason: "ambiguous-label" }),
      false)),
    result
}
