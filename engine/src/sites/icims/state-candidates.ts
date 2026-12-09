import { applyUSStateCandidates } from "../us-state-candidates";
import { US_STATE_CANDIDATES } from "../../constants/sites/shared";
export { US_STATE_CANDIDATES as ICIMS_US_STATE_CANDIDATES };
export function applyIcimsUSStateCandidates(rules) {
  return applyUSStateCandidates(rules, US_STATE_CANDIDATES, input => input.tagName === "SELECT" && input.getAttribute("icimsdropdown-enabled") === "1" && input.getAttribute("icimsdropdown-search") === "1");
}
