import { getFirstOrderedNodeSafe } from "../../core/xpath";
import { race } from "./rules-contract";
const getRaceLabelKeyword = race.labelKeyword;
const getRaceContainerXpath = () => race.containerByKeywordXp(getRaceLabelKeyword());
export function isGreenhouseRaceLabel(label) {
  return typeof label === "string" && label.toLowerCase().includes(getRaceLabelKeyword());
}
export function findGreenhouseRaceContainer() {
  return getFirstOrderedNodeSafe(getRaceContainerXpath(), document);
}
export function isGreenhouseConditionalRaceRule(rule) {
  return isGreenhouseRaceLabel(rule?.label) && !rule?.$input;
}
export function excludeGreenhouseConditionalRaceRules(rules) {
  return rules.filter(rule => !isGreenhouseConditionalRaceRule(rule));
}
