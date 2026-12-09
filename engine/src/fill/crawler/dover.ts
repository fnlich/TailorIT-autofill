import { FIELD_TYPE } from "../../constants/core-enums";
import { getOrderedNodes, getFirstOrderedNode, getXpathContainsText } from "../../core/xpath";
import { useAutofillInfoStore } from "../../store/autofill-info";
import { isEmpty } from "../../utils/index";
import { applyDoverCountryFromAutofillInfo } from "./dover-country";
import { applyDoverPhoneNormalization } from "./dover-phone";
import { AutoFillBase } from "./new-base";
export class DoverAutoFill extends AutoFillBase {
  constructor() {
    super();
    this.source = "dover";
    this.executeMap = {
      [FIELD_TYPE.TEXT]: "fillInputTextField",
      [FIELD_TYPE.CHECKBOX]: "fillRadioCheckField",
      [FIELD_TYPE.SELECT]: "fillOriginSelectField"
    };
  }
  getSiteName() {
    return "dover";
  }
  shouldSkipElement(_element, _rule) {
    return false;
  }
  formatUserInfo(_userInfo) {
    applyDoverCountryFromAutofillInfo(this.userInfo, this.formRules, useAutofillInfoStore.getState().country);
    applyDoverPhoneNormalization(this.userInfo);
  }
  async executeAdditionalTasks() {
    await this.uploadFiles();
    return Promise.resolve();
  }
  async beforeFillForm() {
    await useAutofillInfoStore.getState().fetchAutofillInfo();
    const [formRules, submitButtonText] = this.extractRules();
    if (formRules.length > 0) this.formRules = formRules;
    this.submitButtonText = "Apply";
    return {
      form: {
        elements: formRules,
        submit_button: submitButtonText
      }
    };
  }
  getAllFormRoot(form) {
    const formRoots = getOrderedNodes("//div[contains(@class, 'MuiBox-root') and .//div[contains(@class, 'MuiFormControl-root')]]", form);
    this.resumeInput = getFirstOrderedNode(`//div[contains(@class, "MuiBox-root")]/div[${getXpathContainsText("Resume")}]/following-sibling::div//input[@type="file"]`, form);
    return formRoots;
  }
  extractRules() {
    const form = document.querySelector("form");
    if (!form) return null;
    const formRoots = this.getAllFormRoot(form);
    const rules = [];
    formRoots.forEach(formRoot => {
      const rule = this.extractInput(formRoot);
      if (rule) rules.push(rule);
    });
    const submitButton = this.getSubmitButton(form);
    const submitButtonText = submitButton ? submitButton.textContent?.trim() : "";
    return [rules, submitButtonText];
  }
  extractInput(formRoot) {
    let options;
    let checkboxes;
    const labelElement = formRoot.querySelector('[class*="FormLabel-"], .MuiFormLabel-root') || formRoot.querySelector("div");
    if (!labelElement) return null;
    let labelText = (labelElement.textContent || "").replace(/[\u200b-\u200d\ufeff]/g, "").trim();
    if (!labelText) return null;
    let isRequired = /[*\uff0a]$/.test(labelText); // \uff0a = full-width *
    labelText = labelText.replace(/[*\uff0a]$/, "").trim(); // \uff0a = full-width *
    const input = formRoot.querySelector(".MuiFormControl-root input:not([type='file']):not([type='hidden']), .MuiFormControl-root textarea, .MuiFormControl-root select");
    if (!input || input.getAttribute("type") === "file") return null;
    switch (isRequired = isRequired || input.required || input.getAttribute("aria-required") === "true", input.tagName) {
      case "INPUT":
      case "TEXTAREA":
        if ((["checkbox", "radio"].includes(input.getAttribute("type")) ? FIELD_TYPE.CHECKBOX : FIELD_TYPE.TEXT) === FIELD_TYPE.CHECKBOX) {
          const inputName = input.getAttribute("name");
          options = (checkboxes = Array.from(document.querySelectorAll(`input[name="${inputName}"]`))).reduce((optionLabels, checkbox) => {
            const optionText = checkbox.parentElement.parentElement.textContent?.trim();
            if (!isEmpty(optionText) && checkbox.getAttribute("value")) optionLabels.push(optionText);
            return optionLabels;
          }, []);
          if (checkboxes.indexOf(input) >= 1) return null;
          return {
            type: FIELD_TYPE.CHECKBOX,
            label: labelText,
            required: !!isRequired,
            $label: labelElement,
            options,
            $checkboxs: checkboxes
          };
        }
        return {
          type: FIELD_TYPE.TEXT,
          label: labelText,
          required: !!isRequired,
          $label: labelElement,
          $input: input
        };
      default:
        return null;
    }
  }
  getSubmitButton(form) {
    const submitButton = form.querySelector('button[type="submit"], input[type="submit"]');
    return submitButton;
  }
}
