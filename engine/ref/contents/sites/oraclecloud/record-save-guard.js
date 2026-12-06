var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "hasOracleSavedTimelineRecords",
    () => hasOracleSavedTimelineRecords
  ),
  parcelHelpers.export(
    exports,
    "getOracleRecordAnswerBlockers",
    () => getOracleRecordAnswerBlockers
  ),
  parcelHelpers.export(
    exports,
    "getOracleRecordSaveBlockers",
    () => getOracleRecordSaveBlockers
  ),
  parcelHelpers.export(exports, "preserveOracleRecordEditor", () => preserveOracleRecordEditor),
  parcelHelpers.export(
    exports,
    "getPreservedOracleRecordProgress",
    () => getPreservedOracleRecordProgress
  );
var _enums = require("../../../core/enums"),
  _multiSelect = require("./multi-select");
let RECORD_EDITOR_SELECTOR = ".profile-item-content--form, timeline-form-inline, timeline-form-builder.timeline-form-dialog__content",
  preservedProgressByEditor = new WeakMap;
function isHiddenOrDisabled(element) {
  return false !== element.isConnected
    && (true === element.disabled
      || !!element.closest?.("[hidden], [inert], .input-row--invisible")
      || element.checkVisibility?.() === false)
}
function hasOracleSavedTimelineRecords(sectionType) {
  return "undefined" != typeof document
    && Array.from(document.querySelectorAll(".apply-flow-profile-item-tile, .beautiful-timeline-item"))
      .some(tile => {
        if (isHiddenOrDisabled(tile)) return false;
        if (sectionType && tile.classList.contains("beautiful-timeline-item")) {
          let classNames = Array.from(tile.classList),
            isEducationTile = classNames.some(className => /^beautiful-timeline-item--educations__\d+$/.test(className)),
            isExperienceTile = classNames.some(className => /^beautiful-timeline-item--experiences__\d+$/.test(className));
          if (isEducationTile !== isExperienceTile) return "education" === sectionType ? isEducationTile : isExperienceTile
        }
        let sectionBlock = tile.closest("apply-flow-block, .apply-flow-block--work-and-education-timeline, [role='region']"),
          sectionTitle = sectionBlock?.querySelector("apply-flow-block-title h3, apply-flow-block-title h2")?.textContent
            || sectionBlock?.getAttribute("aria-label")
            || "",
          isEducationSection = /education/i.test(sectionTitle) || /^college\s*\/\s*university(?:\s+required)?$/i.test(sectionTitle.trim()),
          isEmploymentSection = /experience|employment|work.*history/i.test(sectionTitle);
        return "education" === sectionType
          ? isEducationSection
          : "employment" === sectionType ? isEmploymentSection : isEducationSection || isEmploymentSection
      })
}
function getOracleRecordAnswerBlockers(recordRule, record, getAnswerValue) {
  return (recordRule.children || []).filter(childRule => {
      if (!childRule.required) return false;
      let currentValue = record.isCurrent ?? record["Current Job"],
        isCurrentJob = [true, 1, "true", "1", "yes"].includes(Array.isArray(currentValue) ? currentValue[0] : currentValue);
      if (recordRule.type === _enums.FIELD_TYPE.EMPLOYMENT
        && isCurrentJob
        && childRule.type === _enums.FIELD_TYPE.DATE
        && /^(enddate|to|completiondate)$/.test(childRule.label.replace(/[^a-z]/gi, "").toLowerCase()))
        return false;
      try {
        let answer = getAnswerValue(childRule.label, record),
          answerValues = Array.isArray(answer) ? answer : [answer];
        return !answerValues.length || answerValues.every(answerValue => null == answerValue || !String(answerValue).trim())
      } catch {
        return true
      }
    })
    .map(blockerRule => blockerRule.label)
}
function getOracleRecordSaveBlockers(recordRule, progress) {
  return (recordRule.children || []).filter(childRule => {
      if (!childRule.required) return false;
      let input = childRule.$input;
      if (input && isHiddenOrDisabled(input)) return false;
      if (progress?.fields.find(field => field.label === childRule.label)?.status !== "filled"
        || !input
        || false === input.isConnected
        || input.getAttribute?.("aria-invalid") === "true"
        || input.closest?.(".input-row--invalid")
        || input.validity?.valid === false)
        return true;
      if (childRule.type === _enums.FIELD_TYPE.TEXT || childRule.type === _enums.FIELD_TYPE.SELECT) {
        if (childRule.type === _enums.FIELD_TYPE.SELECT && (0, _multiSelect.isOracleMultiSelectInput)(input))
          return 0 === (0, _multiSelect.getOracleMultiSelectValues)(input).length;
        if ("string" == typeof input.value && !input.value.trim()) return true
      }
      if (childRule.type === _enums.FIELD_TYPE.DATE) {
        let dateInputs = Array.from(input.querySelectorAll?.("input,select") || []);
        if (dateInputs.some(dateInput => !isHiddenOrDisabled(dateInput) && !dateInput.value.trim())) return true
      }
      return false
    })
    .map(blockerRule => blockerRule.label)
}
function preserveOracleRecordEditor(recordRule, progress) {
  let editor = recordRule?.children?.map(childRule => childRule.$input?.closest?.(RECORD_EDITOR_SELECTOR))
    .find(Boolean);
  if (!editor && "undefined" != typeof document) {
    let openEditors = Array.from(document.querySelectorAll(RECORD_EDITOR_SELECTOR))
        .filter(candidate => !isHiddenOrDisabled(candidate) && candidate.querySelector("input,textarea,select,.save-btn,.cancel-btn")),
      innermostEditors = openEditors.filter(outerCandidate => !openEditors.some(nestedCandidate => nestedCandidate !== outerCandidate && outerCandidate.contains(nestedCandidate)));
    1 === innermostEditors.length && (editor = innermostEditors[0])
  }
  editor && preservedProgressByEditor.set(editor, progress)
}
function getPreservedOracleRecordProgress() {
  if ("undefined" == typeof document) return null;
  for (let editor of Array.from(document.querySelectorAll?.(RECORD_EDITOR_SELECTOR) || []))
    if (editor.isConnected
      && !isHiddenOrDisabled(editor)
      && editor.querySelector("input,textarea,select,.save-btn,.cancel-btn")
      && preservedProgressByEditor.has(editor))
      return preservedProgressByEditor.get(editor);
  return null
}
