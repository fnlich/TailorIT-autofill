var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "fillField", () => fillField);
var _enums = require("~core/enums"), _rules = require("./rules");
async function fillField(rule, answer, onBeforePostBack) {
  let input = rule.$input;
  if (!input?.isConnected || !(0, _rules.visible)(input) || input.disabled) return false;
  if ((0, _rules.hasValue)(rule)) return true;
  if (rule.manualOnly) return false;
  let answers = (Array.isArray(answer) ? answer : [answer])
    .filter(candidate => "string" == typeof candidate || "number" == typeof candidate)
    .map(candidate => String(candidate).trim())
    .filter(Boolean);
  if (1 !== answers.length || /^(?:unknown|n\/a|not provided|null|undefined)$/i.test(answers[0])) return false;
  let answerText = answers[0];
  if (rule.type === _enums.FIELD_TYPE.RADIOGROUP || rule.type === _enums.FIELD_TYPE.CHECKBOX) {
    let checkboxes = rule.$checkboxs || [],
      matchingCheckboxes = checkboxes.filter(checkbox => checkbox.labels?.[0]?.textContent?.trim().toLowerCase() === answerText.toLowerCase());
    return 1 === matchingCheckboxes.length
      && !matchingCheckboxes[0].disabled
      && (matchingCheckboxes[0].getAttribute("onclick")?.includes("__doPostBack") && onBeforePostBack?.(),
        matchingCheckboxes[0].click(),
        matchingCheckboxes[0].checked)
  }
  let expectedValue = answerText;
  if ("SELECT" === input.tagName) {
    let select = input,
      matchingOptions = Array.from(select.options)
        .filter(option => !option.disabled
          && (option.textContent?.trim().toLowerCase() === answerText.toLowerCase() || option.value === answerText));
    if (1 !== matchingOptions.length) return false;
    expectedValue = matchingOptions[0].value,
      select.value = expectedValue
  } else {
    if (input.maxLength >= 0 && answerText.length > input.maxLength) return false;
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")?.set?.call(
      input,
      answerText
    )
  }
  return input.dispatchEvent(new Event("input", { bubbles: true })),
    input.dispatchEvent(new Event("change", { bubbles: true })),
    input.dispatchEvent(new Event("blur")),
    input.value.trim() === expectedValue
}
