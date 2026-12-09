import { isExactChoiceMatch } from "../../fill/methods/choice-match";
export function matchesWalmartOption(option, target) {
  return isExactChoiceMatch(option, target);
}
