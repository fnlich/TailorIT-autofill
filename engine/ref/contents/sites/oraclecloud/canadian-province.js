var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getOracleCanadianProvinceCode",
    () => getOracleCanadianProvinceCode
  ),
  parcelHelpers.export(
    exports,
    "findOracleCanadianProvinceOption",
    () => findOracleCanadianProvinceOption
  ),
  parcelHelpers.export(exports, "fillOracleCanadianProvince", () => fillOracleCanadianProvince);
var _constants = require("~constants"),
  _cancellation = require("~contents/methods/cancellation");
let CANADIAN_PROVINCE_CODES = new Set(["AB", "BC", "MB", "NB", "NL", "NS", "NT", "NU", "ON", "PE", "QC", "SK", "YT"]),
  normalizeText = text => text.replace(/\s+/g, " ").trim().toLowerCase();
function getOracleCanadianProvinceCode(value) {
  let upperValue = value.trim().toUpperCase();
  return CANADIAN_PROVINCE_CODES.has(upperValue)
    ? upperValue
    : Object.entries(_constants.STATE_MAP).find(([code, provinceName]) => CANADIAN_PROVINCE_CODES.has(code) && normalizeText(provinceName) === normalizeText(value))?.[0]
}
function findOracleCanadianProvinceOption(answer, options) {
  let provinceCode = getOracleCanadianProvinceCode(answer);
  if (!provinceCode) return -1;
  let matchingIndexes = options.flatMap((option, index) => getOracleCanadianProvinceCode(option) === provinceCode ? [index] : []);
  return 1 === matchingIndexes.length ? matchingIndexes[0] : -1
}
function isVisibleElement(element) {
  if (!element.isConnected
    || element.closest('[hidden], [aria-hidden="true"], [inert], .input-row--invisible')
    || element.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) !== true)
    return false;
  let rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0
}
function getProvinceFieldContext(input) {
  if ("region3" !== input.name || "combobox" !== input.getAttribute("role") || !isVisibleElement(input)) return;
  let inputRow = input.closest(".input-row"),
    labels = inputRow?.querySelectorAll(".input-row__label");
  if (labels?.length !== 1 || "province" !== normalizeText(labels[0].textContent?.replace(/\*/g, "") || "")) return;
  let addressForm = input.closest("address-form-v2"),
    addressFieldset = addressForm?.closest("fieldset.address-form__group"),
    legendHeading = addressFieldset?.querySelector(":scope > legend h2, :scope > legend h3");
  if (!addressForm
    || !addressFieldset
    || !isVisibleElement(addressForm)
    || !isVisibleElement(addressFieldset)
    || "address" !== normalizeText(legendHeading?.textContent || "")
    || 1 !== Array.from(addressFieldset.querySelectorAll("address-form-v2")).filter(isVisibleElement).length)
    return;
  let countryInputs = Array.from(addressForm.querySelectorAll('input[name="country"]')).filter(isVisibleElement),
    provinceInputs = Array.from(addressForm.querySelectorAll('input[name="region3"]')).filter(isVisibleElement);
  if (1 === countryInputs.length
    && 1 === provinceInputs.length
    && provinceInputs[0] === input
    && "canada" === normalizeText(countryInputs[0].value)
    && "true" !== countryInputs[0].getAttribute("aria-invalid")
    && "true" !== countryInputs[0].getAttribute("aria-expanded")
    && countryInputs[0].checkValidity())
    return { owner: addressForm, country: countryInputs[0] }
}
async function fillOracleCanadianProvince(input, answer, driver) {
  let fieldContext = getProvinceFieldContext(input);
  if (!fieldContext) return;
  let provinceCode = getOracleCanadianProvinceCode(answer);
  if (!provinceCode) return false;
  let{ owner: addressForm, country: countryInput } = fieldContext,
    initialParent = input.parentElement,
    initialForm = input.form,
    inputId = input.id,
    countryParent = countryInput.parentElement,
    countryId = countryInput.id,
    isFieldStable = () => {
      let currentContext = getProvinceFieldContext(input);
      return currentContext?.owner === addressForm
        && currentContext.country === countryInput
        && input.parentElement === initialParent
        && input.form === initialForm
        && input.id === inputId
        && countryInput.parentElement === countryParent
        && countryInput.id === countryId
        && !input.disabled
        && !input.readOnly
        && !input.matches(":disabled")
        && !input.closest('[aria-disabled="true"]')
        && !!inputId
        && 1 === Array.from(input.ownerDocument.querySelectorAll("input")).filter(candidateInput => candidateInput.id === inputId).length
    },
    findToggleButton = () => {
      let toggleButtons = Array.from(input.ownerDocument.querySelectorAll("button"))
        .filter(button => button.id === `${inputId}-toggle-button`);
      return 1 === toggleButtons.length && addressForm.contains(toggleButtons[0]) && isVisibleElement(toggleButtons[0])
        ? toggleButtons[0]
        : null
    },
    findListbox = () => {
      if (!isFieldStable()) return null;
      let toggleButton = findToggleButton(),
        listboxId = input.getAttribute("aria-controls")?.trim(),
        buttonControlsId = toggleButton?.getAttribute("aria-controls")?.trim();
      if (!toggleButton || !listboxId || buttonControlsId && buttonControlsId !== listboxId) return null;
      let listboxes = Array.from(input.ownerDocument.querySelectorAll("[id]")).filter(element => element.id === listboxId);
      return 1 === listboxes.length && isVisibleElement(listboxes[0]) ? listboxes[0] : null
    },
    isProvinceCommitted = () => {
      let toggleButton = findToggleButton(),
        listboxId = input.getAttribute("aria-controls")?.trim();
      return isFieldStable()
        && !!toggleButton
        && !!listboxId
        && (!toggleButton.getAttribute("aria-controls") || toggleButton.getAttribute("aria-controls") === listboxId)
        && getOracleCanadianProvinceCode(input.value) === provinceCode
        && "true" !== input.getAttribute("aria-invalid")
        && input.checkValidity()
        && !input.closest('.input-row--invalid, [aria-invalid="true"]')
        && "false" === input.getAttribute("aria-expanded")
        && "true" !== toggleButton.getAttribute("aria-expanded")
        && !Array.from(input.ownerDocument.querySelectorAll("[id]"))
          .some(element => element.id === listboxId && isVisibleElement(element))
    };
  if ((0, _cancellation.checkpoint)(),
    !isFieldStable()
      || (await driver.open(input),
        (0, _cancellation.checkpoint)(),
        !isFieldStable() || !findToggleButton())) return false;
  driver.search(input, provinceCode);
  let searchDeadline = Date.now() + 4e3;
  for (; Date.now() < searchDeadline && ((0, _cancellation.checkpoint)(), isFieldStable());) {
    let listbox = findListbox();
    if (listbox && "true" !== listbox.getAttribute("aria-busy")) {
      let optionElements = Array.from(listbox.querySelectorAll('[role="gridcell"], [role="option"]'))
          .filter(optionElement => isVisibleElement(optionElement)
            && !optionElement.closest('[aria-disabled="true"], [disabled]')
            && !optionElement.matches(":disabled")
            && !optionElement.parentElement?.closest('[role="gridcell"], [role="option"]')),
        optionIndex = findOracleCanadianProvinceOption(
          provinceCode,
          optionElements.map(optionElement => optionElement.textContent || "")
        );
      if (optionIndex >= 0) {
        let committedSince;
        if (!isFieldStable() || findListbox() !== listbox || !listbox.contains(optionElements[optionIndex])) return false;
        await driver.activate(optionElements[optionIndex]),
          (0, _cancellation.checkpoint)();
        let commitDeadline = Date.now() + 2e3;
        for (; Date.now() < commitDeadline && ((0, _cancellation.checkpoint)(), isFieldStable());) {
          if (isProvinceCommitted()) {
            if (committedSince ??= Date.now(), Date.now() - committedSince >= 300) return true
          } else committedSince = undefined;
          await driver.wait(50)
        }
        break
      }
    }
    await driver.wait(50)
  }
  return false
}
