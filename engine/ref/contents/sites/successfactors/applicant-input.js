var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isSuccessFactorsApplicantInput",
    () => isSuccessFactorsApplicantInput
  ),
  parcelHelpers.export(
    exports,
    "hasSuccessFactorsApplicantInput",
    () => hasSuccessFactorsApplicantInput
  );
var _enums = require("~core/enums"),
  _fieldValidation = require("./field-validation");
function isSuccessFactorsApplicantInput(rule) {
  let input = rule.$input;
  if (input?.tagName !== "INPUT"
    || "text" !== input.type
    || input.form?.id !== "careerform"
    || input.closest("#fieldsContainer")?.closest("form#careerform") !== input.form)
    return false;
  let normalizedLabel = rule.label.trim().replace(/^[\s*]+|[\s:*]+$/g, "").replace(/\s+/g, " ").toLowerCase();
  return rule.type === _enums.FIELD_TYPE.SELECT
    ? "combobox" === input.getAttribute("role")
      && !!input.closest("#picklist_cust_textOptIn")
      && "would you like to opt in to text messages?" === normalizedLabel
    : rule.type === _enums.FIELD_TYPE.TEXT
      && "tor__fdisclaimerAcknowledge" === input.id
      && input.name === input.id
      && !input.getAttribute("role")
      && "typed signature" === normalizedLabel
}
function hasSuccessFactorsApplicantInput(rule) {
  if (!isSuccessFactorsApplicantInput(rule)) return false;
  let input = rule.$input, inputValue = input.value;
  if (!inputValue.trim()
    || !input.getClientRects().length
    || "true" === input.getAttribute("aria-disabled")
    || !(0, _fieldValidation.isSuccessFactorsTextCommitted)(input, inputValue))
    return false;
  if (rule.type !== _enums.FIELD_TYPE.SELECT) return true;
  if ("Yes" !== inputValue && "No" !== inputValue || inputValue !== input.title) return false;
  let picklistCell = input.closest("#picklist_cust_textOptIn")?.parentElement;
  if (picklistCell?.tagName !== "TD") return false;
  let hiddenInputs = picklistCell.querySelectorAll(':scope > input[type="hidden"][id="tor__fcust_textOptIn"][name="tor__fcust_textOptIn"]');
  return 1 === hiddenInputs.length
    && hiddenInputs[0].isConnected
    && !hiddenInputs[0].matches(":disabled")
    && hiddenInputs[0].form === input.form
    && !!hiddenInputs[0].value.trim()
}
