import { FIELD_TYPE } from "../../constants/core-enums";
import { isOracleMultiSelectInput, getOracleMultiSelectValues } from "./multi-select";
import { RECORD_EDITOR_SELECTOR } from "../../constants/sites/oraclecloud";
const preservedProgressByEditor = new WeakMap();
function isHiddenOrDisabled(element) {
  return element.isConnected !== false && (element.disabled === true || !!element.closest?.("[hidden], [inert], .input-row--invisible") || element.checkVisibility?.() === false);
}
export function hasOracleSavedTimelineRecords(sectionType?) {
  return typeof document !== "undefined" && Array.from(document.querySelectorAll(".apply-flow-profile-item-tile, .beautiful-timeline-item")).some(tile => {
    if (isHiddenOrDisabled(tile)) return false;
    if (sectionType && tile.classList.contains("beautiful-timeline-item")) {
      const classNames = Array.from(tile.classList);
      const isEducationTile = classNames.some(className => /^beautiful-timeline-item--educations__\d+$/.test(className));
      const isExperienceTile = classNames.some(className => /^beautiful-timeline-item--experiences__\d+$/.test(className));
      if (isEducationTile !== isExperienceTile) return sectionType === "education" ? isEducationTile : isExperienceTile;
    }
    const sectionBlock = tile.closest("apply-flow-block, .apply-flow-block--work-and-education-timeline, [role='region']");
    const sectionTitle = sectionBlock?.querySelector("apply-flow-block-title h3, apply-flow-block-title h2")?.textContent || sectionBlock?.getAttribute("aria-label") || "";
    const isEducationSection = /education/i.test(sectionTitle) || /^college\s*\/\s*university(?:\s+required)?$/i.test(sectionTitle.trim());
    const isEmploymentSection = /experience|employment|work.*history/i.test(sectionTitle);
    return sectionType === "education" ? isEducationSection : sectionType === "employment" ? isEmploymentSection : isEducationSection || isEmploymentSection;
  });
}
export function getOracleRecordAnswerBlockers(recordRule, record, getAnswerValue) {
  return (recordRule.children || []).filter(childRule => {
    if (!childRule.required) return false;
    const currentValue = record.isCurrent ?? record["Current Job"];
    const isCurrentJob = [true, 1, "true", "1", "yes"].includes(Array.isArray(currentValue) ? currentValue[0] : currentValue);
    if (recordRule.type === FIELD_TYPE.EMPLOYMENT && isCurrentJob && childRule.type === FIELD_TYPE.DATE && /^(enddate|to|completiondate)$/.test(childRule.label.replace(/[^a-z]/gi, "").toLowerCase())) return false;
    try {
      const answer = getAnswerValue(childRule.label, record);
      const answerValues = Array.isArray(answer) ? answer : [answer];
      return !answerValues.length || answerValues.every(answerValue => answerValue == null || !String(answerValue).trim());
    } catch {
      return true;
    }
  }).map(blockerRule => blockerRule.label);
}
export function getOracleRecordSaveBlockers(recordRule, progress) {
  return (recordRule.children || []).filter(childRule => {
    if (!childRule.required) return false;
    const input = childRule.$input;
    if (input && isHiddenOrDisabled(input)) return false;
    if (progress?.fields.find(field => field.label === childRule.label)?.status !== "filled" || !input || input.isConnected === false || input.getAttribute?.("aria-invalid") === "true" || input.closest?.(".input-row--invalid") || input.validity?.valid === false) return true;
    if (childRule.type === FIELD_TYPE.TEXT || childRule.type === FIELD_TYPE.SELECT) {
      if (childRule.type === FIELD_TYPE.SELECT && isOracleMultiSelectInput(input)) return getOracleMultiSelectValues(input).length === 0;
      if (typeof input.value === "string" && !input.value.trim()) return true;
    }
    if (childRule.type === FIELD_TYPE.DATE) {
      const dateInputs = Array.from(input.querySelectorAll?.("input,select") || []);
      if (dateInputs.some(dateInput => !isHiddenOrDisabled(dateInput) && !dateInput.value.trim())) return true;
    }
    return false;
  }).map(blockerRule => blockerRule.label);
}
export function preserveOracleRecordEditor(recordRule, progress) {
  let editor = recordRule?.children?.map(childRule => childRule.$input?.closest?.(RECORD_EDITOR_SELECTOR)).find(Boolean);
  if (!editor && typeof document !== "undefined") {
    const openEditors = Array.from(document.querySelectorAll(RECORD_EDITOR_SELECTOR)).filter(candidate => !isHiddenOrDisabled(candidate) && candidate.querySelector("input,textarea,select,.save-btn,.cancel-btn"));
    const innermostEditors = openEditors.filter(outerCandidate => !openEditors.some(nestedCandidate => nestedCandidate !== outerCandidate && outerCandidate.contains(nestedCandidate)));
    if (innermostEditors.length === 1) editor = innermostEditors[0];
  }
  if (editor) preservedProgressByEditor.set(editor, progress);
}
export function getPreservedOracleRecordProgress() {
  if (typeof document === "undefined") return null;
  for (const editor of Array.from(document.querySelectorAll?.(RECORD_EDITOR_SELECTOR) || [])) if (editor.isConnected && !isHiddenOrDisabled(editor) && editor.querySelector("input,textarea,select,.save-btn,.cancel-btn") && preservedProgressByEditor.has(editor)) return preservedProgressByEditor.get(editor);
  return null;
}
