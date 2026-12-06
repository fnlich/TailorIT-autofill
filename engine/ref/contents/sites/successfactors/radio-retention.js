var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isExplicitlyEmptySuccessFactorsRadioAnswer",
    () => isExplicitlyEmptySuccessFactorsRadioAnswer
  ),
  parcelHelpers.export(
    exports,
    "captureSuccessFactorsRadioSelection",
    () => captureSuccessFactorsRadioSelection
  ),
  parcelHelpers.export(
    exports,
    "isSameSuccessFactorsRadioSelection",
    () => isSameSuccessFactorsRadioSelection
  );
var _controlOwner = require("./control-owner"),
  _fieldValidation = require("./field-validation");
function isExplicitlyEmptySuccessFactorsRadioAnswer(answer) {
  let isBlankString = value => "string" == typeof value && !value.trim();
  return null === answer || isBlankString(answer) || Array.isArray(answer) && answer.every(isBlankString)
}
function captureSuccessFactorsRadioSelection(rule, requestRule) {
  let group = rule.$radioParent,
    ownerDocument = group?.ownerDocument,
    form = group && (0, _controlOwner.getSuccessFactorsControlForm)(group),
    owner = group && (0, _controlOwner.getSuccessFactorsControlOwner)(group),
    expectedLabels = requestRule.options;
  if (!group?.isConnected
    || group !== requestRule.$radioParent
    || !group.querySelectorAll
    || !form?.isConnected
    || !owner?.isConnected
    || rule.label !== requestRule.label
    || !expectedLabels?.length
    || new Set(expectedLabels).size !== expectedLabels.length
    || group.closest('[hidden], [aria-hidden="true"], [aria-disabled="true"], fieldset[disabled]')
    || !group.getClientRects().length)
    return null;
  let radios = Array.from(group.querySelectorAll('input[type="radio"]'));
  if (radios.length !== expectedLabels.length) return null;
  let isCheckboxColumns = group.matches(".checkbox_column_wrapper"),
    groupName = radios[0].name;
  if (!groupName || "fbclc_searPref" === groupName) return null;
  let domain = radios.map(radio => {
    let column = isCheckboxColumns ? radio.closest(".checkbox_column") : null,
      radioLabels = Array.from(radio.labels || []),
      label = isCheckboxColumns
        ? column?.querySelector("label")?.textContent?.trim()
        : 1 === radioLabels.length ? radioLabels[0].textContent?.trim() : radio.getAttribute("aria-label")?.trim(),
      isOwned = isCheckboxColumns
        ? column?.closest(".checkbox_column_wrapper") === group
        : radio.closest('[role="radiogroup"]') === group,
      style = ownerDocument?.defaultView?.getComputedStyle(radio),
      isAvailable = radio.isConnected
        && !radio.disabled
        && !radio.matches(":disabled")
        && !radio.closest('[hidden], [aria-hidden="true"], [aria-disabled="true"], fieldset[disabled]')
        && style?.visibility !== "hidden"
        && style?.visibility !== "collapse"
        && style?.display !== "none";
    return {
      input: radio,
      label: label,
      value: radio.value,
      owned: isOwned,
      available: isAvailable
    }
  });
  if (!domain.every((entry, index) => entry.owned && entry.input.name === groupName && entry.label === expectedLabels[index])) return null;
  let checkedEntries = domain.filter(entry => entry.input.checked);
  return 1 !== checkedEntries.length
    || !checkedEntries[0].available
    || !checkedEntries[0].input.checkValidity()
    || (0, _fieldValidation.hasSuccessFactorsFieldValidationError)(checkedEntries[0].input)
    || (0, _fieldValidation.hasSuccessFactorsFieldValidationError)(group)
    ? null
    : {
      group: group,
      document: ownerDocument,
      form: form,
      owner: owner,
      href: ownerDocument?.location?.href,
      label: requestRule.label,
      name: groupName,
      domain: domain,
      selected: checkedEntries[0].input
    }
}
function isSameSuccessFactorsRadioSelection(previous, current) {
  return previous.group === current.group
    && previous.document === current.document
    && previous.form === current.form
    && previous.owner === current.owner
    && previous.href === current.href
    && previous.label === current.label
    && previous.name === current.name
    && previous.selected === current.selected
    && previous.domain.length === current.domain.length
    && previous.domain.every((entry, index) => {
      let currentEntry = current.domain[index];
      return entry.input === currentEntry.input
        && entry.value === currentEntry.value
        && entry.label === currentEntry.label
        && entry.available === currentEntry.available
    })
}
