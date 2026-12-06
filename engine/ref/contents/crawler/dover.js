var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "DoverAutoFill", () => DoverAutoFill);
var _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _autofillInfo = require("~store/autofillInfo"),
  _utils = require("~utils"),
  _doverCountry = require("./dover-country"),
  _doverPhone = require("./dover-phone"),
  _newBase = require("./newBase");
class DoverAutoFill extends _newBase.AutoFillBase {
  constructor() {
    super(),
      this.source = "dover",
      this.executeMap = {
        [_enums.FIELD_TYPE.TEXT]: "fillInputTextField",
        [_enums.FIELD_TYPE.CHECKBOX]: "fillRadioCheckField",
        [_enums.FIELD_TYPE.SELECT]: "fillOriginSelectField"
      }
  }
  getSiteName() {
    return "dover"
  }
  shouldSkipElement(_element, _rule) {
    return false
  }
  formatUserInfo(_userInfo) {
    (0, _doverCountry.applyDoverCountryFromAutofillInfo)(
      this.userInfo,
      this.formRules,
      (0, _autofillInfo.useAutofillInfoStore).getState().country
    ),
      (0, _doverPhone.applyDoverPhoneNormalization)(this.userInfo)
  }
  async executeAdditionalTasks() {
    return await this.uploadFiles(), Promise.resolve()
  }
  async beforeFillForm() {
    await (0, _autofillInfo.useAutofillInfoStore).getState().fetchAutofillInfo();
    let[formRules, submitButtonText] = this.extractRules();
    return formRules.length > 0 && (this.formRules = formRules),
      this.submitButtonText = "Apply",
      { form: { elements: formRules, submit_button: submitButtonText } }
  }
  getAllFormRoot(form) {
    let formRoots = (0, _xpath.getOrderedNodes)(
      "//div[contains(@class, 'MuiBox-root') and .//div[contains(@class, 'MuiFormControl-root')]]",
      form
    );
    return this.resumeInput = (0, _xpath.getFirstOrderedNode)(
      `//div[contains(@class, "MuiBox-root")]/div[${(0, _xpath.getXpathContainsText)("Resume")}]/following-sibling::div//input[@type="file"]`,
      form
    ),
      formRoots
  }
  extractRules() {
    let form = document.querySelector("form");
    if (!form) return null;
    let formRoots = this.getAllFormRoot(form), rules = [];
    formRoots.forEach(formRoot => {
      let rule = this.extractInput(formRoot);
      rule && rules.push(rule)
    });
    let submitButton = this.getSubmitButton(form),
      submitButtonText = submitButton ? submitButton.textContent?.trim() : "";
    return [rules, submitButtonText]
  }
  extractInput(formRoot) {
    let options, checkboxes;
    let labelElement = formRoot.querySelector('[class*="FormLabel-"], .MuiFormLabel-root') || formRoot.querySelector("div");
    if (!labelElement) return null;
    let labelText = (labelElement.textContent || "").replace(/[\u200b-\u200d\ufeff]/g, "").trim();
    if (!labelText) return null;
    let isRequired = /[*\uff0a]$/.test(labelText);  // \uff0a = full-width *
    labelText = labelText.replace(/[*\uff0a]$/, "").trim();  // \uff0a = full-width *
    let input = formRoot.querySelector(".MuiFormControl-root input:not([type='file']):not([type='hidden']), .MuiFormControl-root textarea, .MuiFormControl-root select");
    if (!input || "file" === input.getAttribute("type")) return null;
    switch (isRequired = isRequired || input.required || "true" === input.getAttribute("aria-required"),
      input.tagName) {
      case "INPUT":
      case "TEXTAREA":
        if ((["checkbox", "radio"].includes(input.getAttribute("type")) ? _enums.FIELD_TYPE.CHECKBOX : _enums.FIELD_TYPE.TEXT) === _enums.FIELD_TYPE.CHECKBOX) {
          let inputName = input.getAttribute("name");
          if (options = (checkboxes = Array.from(document.querySelectorAll(`input[name="${inputName}"]`))).reduce(
            (optionLabels, checkbox) => {
              let optionText = checkbox.parentElement.parentElement.textContent?.trim();
              return !(0, _utils.isEmpty)(optionText) && checkbox.getAttribute("value") && optionLabels.push(optionText),
                optionLabels
            },
            []
          ),
            checkboxes.indexOf(input) >= 1)
            return null;
          return {
            type: _enums.FIELD_TYPE.CHECKBOX,
            label: labelText,
            required: !!isRequired,
            $label: labelElement,
            options: options,
            $checkboxs: checkboxes
          }
        }
        return {
          type: _enums.FIELD_TYPE.TEXT,
          label: labelText,
          required: !!isRequired,
          $label: labelElement,
          $input: input
        };
      default:
        return null
    }
  }
  getSubmitButton(form) {
    let submitButton = form.querySelector('button[type="submit"], input[type="submit"]');
    return submitButton
  }
}
