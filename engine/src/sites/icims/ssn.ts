import { readExplicitSsn } from "../../fill/shared/explicit-ssn";
import { ICIMS_SSN_PART_LENGTHS, ICIMS_SSN_LABEL } from "../../constants/sites/icims";
export { ICIMS_SSN_LABEL };
export function getIcimsSsnGroups(root = document) {
  return Array.from(root.querySelectorAll(".iCIMS_TableRow")).map(row => ICIMS_SSN_PART_LENGTHS.map((_length, partIndex) => Array.from(row.querySelectorAll(`.iCIMS_SSN${partIndex + 1} input`)).filter(input => input.closest(".iCIMS_TableRow") === row))).filter(partInputs => partInputs.every((inputs, partIndex) => inputs.length === 1 && (inputs[0] as any).maxLength === ICIMS_SSN_PART_LENGTHS[partIndex])).map(partInputs => partInputs.map(inputs => inputs[0])).filter(group => group.every((input: HTMLInputElement) => input.isConnected && input.getClientRects().length > 0 && !input.disabled && getComputedStyle(input).visibility !== "hidden"));
}
export function excludeIcimsSsnRules(rules) {
  return rules.flatMap(rule => {
    if (rule.$input instanceof HTMLElement && rule.$input.closest(".iCIMS_SSN1, .iCIMS_SSN2, .iCIMS_SSN3")) return [];
    if ("children" in rule && Array.isArray(rule.children)) {
      const children = excludeIcimsSsnRules(rule.children);
      return children.length ? [{
        ...rule,
        children
      }] : [];
    }
    return [rule];
  });
}
export function hasIcimsSsnValue(group) {
  return group.length === 3 && group.every((input, partIndex) => input.isConnected && input.validity.valid && RegExp(`^\\d{${ICIMS_SSN_PART_LENGTHS[partIndex]}}$`).test(input.value));
}
export function fillIcimsSsn(group, answer) {
  const ssn = readExplicitSsn(answer);
  if (!ssn || group.length !== 3) return hasIcimsSsnValue(group);
  const ssnParts = [ssn.slice(0, 3), ssn.slice(3, 5), ssn.slice(5)];
  if (group.some((input, partIndex) => input.readOnly || input.disabled || input.value && input.value !== ssnParts[partIndex])) return hasIcimsSsnValue(group);
  for (const [partIndex, input] of group.entries()) if (!input.value) for (const eventName of (Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")?.set?.call(input, ssnParts[partIndex]), ["input", "change", "keyup", "blur"])) input.dispatchEvent(new Event(eventName, {
    bubbles: true
  }));
  return hasIcimsSsnValue(group);
}
export function watchIcimsSsnProgress(groups, onProgress) {
  const abortController = new AbortController();
  groups.forEach((group, groupIndex) => {
    const label = groupIndex ? `${ICIMS_SSN_LABEL} (${groupIndex + 1})` : ICIMS_SSN_LABEL;
    const reportProgress = () => onProgress(label, hasIcimsSsnValue(group));
    group.forEach(input => {
      input.addEventListener("input", reportProgress, {
        signal: abortController.signal
      });
      input.addEventListener("change", reportProgress, {
        signal: abortController.signal
      });
    });
    reportProgress();
  });
  return () => abortController.abort();
}
