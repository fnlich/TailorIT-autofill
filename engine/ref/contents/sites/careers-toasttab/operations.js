var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField2),
  parcelHelpers.export(exports, "fillCheckBoxesField", () => _dom.fillCheckBoxesField),
  parcelHelpers.export(exports, "fillPhoneField", () => fillPhoneField),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "removeResume", () => removeResume),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm);
var _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _delay = require("~utils/delay"),
  _answer2 = require("./answer");
async function fillSelectField2(rule, value) {
  let values = Array.isArray(value) ? value : [value],
    answers = values.map(item => String(item ?? "")).filter(Boolean);
  if (0 === answers.length) return false;
  if ("Phone Country Code" === rule.label) return await fillPhoneCountryCodeField(rule, answers[0]);
  let selectElement = rule.$input;
  return !!selectElement && "SELECT" === selectElement.tagName && (0, _dom.fillSelectField)(selectElement, answers)
}
async function fillPhoneField(phoneInput, phoneNumber) {
  if (!phoneInput || "string" != typeof phoneNumber || !phoneNumber) return false;
  let isInputUsable = () => phoneInput.isConnected
    && !phoneInput.matches(":disabled")
    && !phoneInput.readOnly
    && "true" !== phoneInput.getAttribute("aria-disabled")
    && !phoneInput.closest("[inert]");
  if (!isInputUsable()) return false;
  let probeInput = phoneInput.cloneNode();
  if (probeInput.value = phoneNumber,
    probeInput.value !== phoneNumber
      || !probeInput.validity.valid
      || probeInput.maxLength >= 0 && phoneNumber.length > probeInput.maxLength)
    return false;
  let originalForm = phoneInput.form,
    originalName = phoneInput.name;
  if (phoneInput.focus(),
    !isInputUsable() || phoneInput.form !== originalForm || phoneInput.name !== originalName) return false;
  let nativeValueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  return nativeValueSetter ? nativeValueSetter.call(phoneInput, phoneNumber) : phoneInput.value = phoneNumber,
    phoneInput.dispatchEvent(new Event("input", { bubbles: true })),
    phoneInput.dispatchEvent(new Event("change", { bubbles: true })),
    await (0, _delay.delay)(100),
    phoneInput.blur(),
    await (0, _delay.delay)(100),
    isInputUsable()
      && phoneInput.form === originalForm
      && phoneInput.name === originalName
      && phoneInput.value === phoneNumber
      && phoneInput.validity.valid
      && "true" !== phoneInput.getAttribute("aria-invalid")
}
async function fillPhoneCountryCodeField(rule, answer) {
  let selectedCountryButton = rule.$input,
    itiContainer = selectedCountryButton?.closest(".iti"),
    isButtonUsable = () => selectedCountryButton?.isConnected
      && !selectedCountryButton.matches(":disabled")
      && "true" !== selectedCountryButton.getAttribute("aria-disabled")
      && !selectedCountryButton.closest("[inert]");
  if (!itiContainer || !isButtonUsable()) return false;
  let countryItems = Array.from(itiContainer.querySelectorAll("li.iti__country")),
    countryOptions = countryItems.map(countryItem => {
      let countryName = countryItem.querySelector(".iti__country-name")?.textContent?.replace(
          /\s*\(\+\d+\)\s*$/,
          ""
        ).trim() || "",
        dialCodeText = countryItem.querySelector(".iti__dial-code")?.textContent || countryItem.getAttribute("data-dial-code") || "",
        dialCode = `+${dialCodeText.replace(/\D/g, "")}`;
      return {
        label: `${countryName} ${dialCode}`.trim(),
        countryCode: countryItem.getAttribute("data-country-code") || "",
        dialCode: dialCode
      }
    }),
    targetCountryCode = (0, _answer2.findCountryCodeForAnswer)(answer, countryOptions);
  if (!targetCountryCode) return false;
  let isTargetCountrySelected = () => {
    let flagElement = selectedCountryButton.querySelector(".iti__flag"),
      expectedCountryName = countryOptions.find(option => option.countryCode === targetCountryCode)?.label
        .replace(
          /\s*\+\d+\s*$/,
          ""
        )
        .trim()
        .toLowerCase(),
      selectedTitle = selectedCountryButton.getAttribute("title")?.replace(/\s*:\s*\+\d+\s*$/, "").trim().toLowerCase();
    return isButtonUsable()
      && !!flagElement?.classList.contains(`iti__${targetCountryCode}`)
      && (!selectedTitle || selectedTitle === expectedCountryName)
  };
  if (isTargetCountrySelected()) return true;
  simulateClick(selectedCountryButton),
    await (0, _delay.delay)(300);
  let dropdownContent = itiContainer.querySelector(".iti__dropdown-content"),
    attempts = 0;
  for (; (!dropdownContent || dropdownContent.classList.contains("iti__hide")) && attempts < 15;)
    await (0, _delay.delay)(100),
      dropdownContent = itiContainer.querySelector(".iti__dropdown-content"),
      attempts++;
  if (!dropdownContent || dropdownContent.classList.contains("iti__hide")) return false;
  let countryList = dropdownContent.querySelector("ul.iti__country-list");
  if (!countryList) return simulateClick(selectedCountryButton), false;
  let targetCountryItem = countryList.querySelector(`li.iti__country[data-country-code="${targetCountryCode}"]`);
  return targetCountryItem
    ? !(!isButtonUsable()
        || "true" === targetCountryItem.getAttribute("aria-disabled")
        || targetCountryItem.closest("[inert]"))
      && (targetCountryItem.scrollIntoView({ block: "center" }),
        await (0, _delay.delay)(100),
        simulateClick(targetCountryItem),
        await (0, _delay.delay)(200),
        isTargetCountrySelected())
    : (simulateClick(selectedCountryButton), false)
}
function simulateClick(element) {
  element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, view: window })),
    element.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true, view: window })),
    element.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window }))
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let resumeInput = document.querySelector('.form-template-field-job-questions input[type="file"], form input[type="file"]');
  if (!resumeInput) {
    console.warn("[CareersToasttab] No resume input found");
    return
  }
  await (0, _dom.uploadFiles)(
    resumeInput,
    await (0, _answer.fetchPdfAsBlob)(resumeInfo),
    updateFieldRequiredStatus,
    updateFilledProgress,
    "Resume/CV"
  )
}
async function removeResume() {
  let removeButton = document.querySelector('button[aria-label="Delete"], button[aria-label="Remove"], button[aria-label="Remove file"], [class*="remove-file"], [class*="delete-file"]');
  removeButton && (removeButton.click(), await (0, _delay.delay)(500))
}
async function preFillForm() {
  let applyNowLink = document.querySelector('a.button[href="#applynow"], a[href="#applynow"]');
  applyNowLink && (applyNowLink.click(), await (0, _delay.delay)(800))
}
