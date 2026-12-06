var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "fillField", () => fillField),
  parcelHelpers.export(exports, "writeTextValue", () => writeTextValue);
var _radioOptions = require("~contents/sites/adp-myjobs/radio-options"),
  _enums = require("~core/enums"),
  _date = require("./date"),
  _rules = require("./rules");
let sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function fillField(rule, answer) {
  if (!(0, _rules.enabled)(rule.$fieldRow)) return false;
  if ((0, _rules.hasValue)(rule)) return true;
  if (rule.manualOnly) return false;
  let answerValues = (Array.isArray(answer) ? answer : [answer])
    .filter(item => "string" == typeof item || "number" == typeof item)
    .map(item => String(item).trim())
    .filter(Boolean);
  if (1 !== answerValues.length
    || /^(?:unknown|n\s*\/\s*a|not applicable|not provided|null|undefined)$/i.test(answerValues[0]))
    return false;
  let value = rule.type === _enums.FIELD_TYPE.DATE ? (0, _date.normalizeDate)(answerValues[0]) : answerValues[0];
  if (!value) return false;
  if (rule.type === _enums.FIELD_TYPE.RADIOGROUP) {
    if (rule.$radios?.some(radio => _rules.isChoiceSelected(radio))) return false;
    let matchingRadios = rule.$radios?.filter(radio => _rules.enabled(radio) && _radioOptions.getSdfRadioButtonText(radio).toLowerCase() === value.toLowerCase())
      || [];
    if (1 !== matchingRadios.length) return false;
    matchingRadios[0].click();
    for (let attempt = 0; attempt < 20; attempt++)
      if (await sleep(50),
        (0, _rules.hasValue)(rule) && (0, _rules.isChoiceSelected)(matchingRadios[0])) return true;
    return false
  }
  let input = rule.$input;
  return !(!input?.isConnected || input.disabled || input.readOnly || input.value.trim())
    && (!(input.maxLength >= 0) || !(value.length > input.maxLength))
    && await writeTextValue(rule, value)
    && input.value === value
    && (0, _rules.hasValue)(rule)
}
async function writeTextValue(rule, value) {
  let input = rule.$input;
  if (!(0, _rules.enabled)(rule.$fieldRow) || !input?.isConnected || input.disabled || input.readOnly) return false;
  let view = input.ownerDocument.defaultView,
    prototype = "TEXTAREA" === input.tagName ? view.HTMLTextAreaElement.prototype : view.HTMLInputElement.prototype;
  return Object.getOwnPropertyDescriptor(prototype, "value").set.call(input, value),
    input.dispatchEvent(new view.Event("input", { bubbles: true, composed: true })),
    input.dispatchEvent(new view.Event("change", { bubbles: true, composed: true })),
    input.dispatchEvent(new view.FocusEvent("blur", { composed: true })),
    await sleep(100),
    !!(0, _rules.isObfuscatedSsn)(rule)
      || (rule.screening
        ? input.value === value && (0, _rules.hasValue)(rule)
        : rule.type === _enums.FIELD_TYPE.DATE
          ? (0, _date.normalizeDate)(input.value) === value && (0, _rules.hasValue)(rule)
          : input.value.replace(/[\s-]/g, "") === value.replace(/[\s-]/g, "")
            && String(rule.$fieldRow.value ?? "").replace(/[\s-]/g, "") === value.replace(/[\s-]/g, "")
            && input.validity.valid
            && !rule.$fieldRow.classList.contains("ng-invalid"))
}
