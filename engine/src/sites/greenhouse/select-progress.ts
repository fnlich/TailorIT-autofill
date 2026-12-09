import { FIELD_TYPE } from "../../constants/core-enums";
import { getOrderedNodesSafe } from "../../core/xpath";
import { reactSelect, select2 } from "./rules-contract";
export function hasGreenhouseCommittedSelectValue(rule) {
  if (rule.type !== FIELD_TYPE.SELECT && rule.type !== FIELD_TYPE.SEARCH) return false;
  const input = rule.$input;
  if (!input?.isConnected || input.tagName === "SELECT") return false;
  const singleValueNodes = Array.from(input.querySelectorAll(`${reactSelect.singleValue()}, ${select2.chosen()}`));
  const multiValueLabelNodes = getOrderedNodesSafe(reactSelect.multiValueLabelXp(), input);
  return [...singleValueNodes, ...multiValueLabelNodes].some(node => !!node.textContent?.trim());
}
