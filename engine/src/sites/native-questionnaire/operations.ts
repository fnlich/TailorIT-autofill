import { FIELD_TYPE } from "../../constants/core-enums";
import { visible, hasValue } from "./rules";
export async function fillField(rule, answer, onBeforePostBack?) {
  const input = rule.$input;
  if (!input?.isConnected || !visible(input) || input.disabled) return false;
  if (hasValue(rule)) return true;
  if (rule.manualOnly) return false;
  const answers = (Array.isArray(answer) ? answer : [answer]).filter(candidate => typeof candidate === "string" || typeof candidate === "number").map(candidate => String(candidate).trim()).filter(Boolean);
  if (answers.length !== 1 || /^(?:unknown|n\/a|not provided|null|undefined)$/i.test(answers[0])) return false;
  const answerText = answers[0];
  if (rule.type === FIELD_TYPE.RADIOGROUP || rule.type === FIELD_TYPE.CHECKBOX) {
    const checkboxes = rule.$checkboxs || [];
    const matchingCheckboxes = checkboxes.filter(checkbox => checkbox.labels?.[0]?.textContent?.trim().toLowerCase() === answerText.toLowerCase());
    return matchingCheckboxes.length === 1 && !matchingCheckboxes[0].disabled && (matchingCheckboxes[0].getAttribute("onclick")?.includes("__doPostBack") && onBeforePostBack?.(), matchingCheckboxes[0].click(), matchingCheckboxes[0].checked);
  }
  let expectedValue = answerText;
  if (input.tagName === "SELECT") {
    const select = input;
    const matchingOptions = Array.from(select.options).filter(option => !option.disabled && (option.textContent?.trim().toLowerCase() === answerText.toLowerCase() || option.value === answerText));
    if (matchingOptions.length !== 1) return false;
    expectedValue = matchingOptions[0].value;
    select.value = expectedValue;
  } else {
    if (input.maxLength >= 0 && answerText.length > input.maxLength) return false;
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")?.set?.call(input, answerText);
  }
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  input.dispatchEvent(new Event("blur"));
  return input.value.trim() === expectedValue;
}
