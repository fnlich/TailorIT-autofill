import { readIcimsCommittedValue } from "./committed-progress";
import { FIELD_TYPE } from "../../constants/core-enums";
import { normalizeFieldLabel, formatFieldLabelForDisplay } from "../../utils/field-label";
function getCommittedFieldStatus(rule) {
  const committedValue = readIcimsCommittedValue(rule);
  return committedValue === undefined ? undefined : committedValue ? "filled" : "missed";
}
export function getIcimsSectionProgress(sectionResult, rules, expectedRows, visibleRows) {
  const areAllRowsCommitted = rules.length > 0 && rules.every(rowRule => "children" in rowRule && rowRule.children.length > 0 && rowRule.children.every(childRule => getCommittedFieldStatus(childRule) !== undefined));
  const rows = (areAllRowsCommitted ? rules : rules.slice(0, expectedRows)).map((rowRule, rowIndex) => {
    const existingRow = sectionResult?.rows.find(row => row.index === rowIndex);
    const childRules = "children" in rowRule ? [...rowRule.children] : [];
    const getFieldOrder = label => {
      const fieldIndex = existingRow?.fields.findIndex(field => normalizeFieldLabel(field.label) === normalizeFieldLabel(label)) ?? -1;
      return fieldIndex < 0 ? Number.MAX_SAFE_INTEGER : fieldIndex;
    };
    childRules.sort((leftChild, rightChild) => getFieldOrder(leftChild.label) - getFieldOrder(rightChild.label));
    const fields = childRules.map(childRule => {
      const matchingFields = existingRow?.fields.filter(field => normalizeFieldLabel(field.label) === normalizeFieldLabel(childRule.label)) ?? [];
      const existingField = matchingFields.length === 1 ? matchingFields[0] : undefined;
      return {
        ...existingField,
        label: formatFieldLabelForDisplay(childRule.label),
        status: getCommittedFieldStatus(childRule) ?? existingField?.status ?? "missed",
        ...(typeof childRule.required === "boolean" ? {
          required: childRule.required
        } : {})
      };
    });
    const rowRequiredFields = fields.filter(field => field.required !== false);
    const isRowFilled = rowRequiredFields.length > 0 ? rowRequiredFields.every(field => field.status === "filled") : fields.some(field => field.status === "filled");
    const rowStatus = isRowFilled ? "filled" : (rowRequiredFields.length > 0 ? rowRequiredFields : fields).some(field => field.status === "skipped") ? "skipped" : "missed";
    return {
      ...existingRow,
      index: rowIndex,
      status: rowStatus,
      fields
    };
  });
  const allFields = rows.flatMap(row => row.fields);
  const requiredFields = allFields.filter(field => field.required !== false);
  const required = !!allFields.some(field => field.required === true) || (!!allFields.some(field => field.required === undefined) || allFields.length === 0) && null;
  const filled = expectedRows > 0 && !!sectionResult && (areAllRowsCommitted || rules.length >= expectedRows && visibleRows >= expectedRows) && rows.every(row => row.fields.length > 0) && (requiredFields.length > 0 ? requiredFields.every(field => field.status === "filled") : rows.every(row => row.status === "filled"));
  return {
    filled,
    required,
    result: sectionResult ? {
      ...sectionResult,
      rows
    } : undefined
  };
}
export function syncIcimsSectionProgress(progress, getSectionRowState) {
  let hasChanges = false;
  for (const sectionResult of progress.fieldStatus.sectionResults ?? []) {
    const {
      rules,
      expectedRows,
      visibleRows
    } = getSectionRowState(sectionResult);
    const sectionProgress = getIcimsSectionProgress(sectionResult, rules, expectedRows, visibleRows);
    if (!sectionProgress.result) continue;
    const wasFilled = progress.fieldStatus.filledFields.includes(sectionResult.label);
    const previousRequired = progress.fieldStatus.fieldRequiredStatus.find(entry => entry.label === sectionResult.label)?.required;
    if (JSON.stringify(sectionResult) !== JSON.stringify(sectionProgress.result) || wasFilled !== sectionProgress.filled || previousRequired !== sectionProgress.required) {
      progress.replaceSectionResult(sectionProgress.result);
      progress.replaceFieldRequiredStatus({
        label: sectionResult.label,
        required: sectionProgress.required
      });
      if (sectionProgress.filled) progress.updateFilledProgress(sectionResult.label);else progress.updateMissedProgress(sectionResult.label);
      hasChanges = true;
    }
  }
  if (hasChanges) progress.syncProgress();
}
export function reconcileIcimsSectionOwnedProgress(progress, rules) {
  const sectionOwnedLabels = new Set();
  const standaloneLabels = new Set();
  const collectLabels = (ruleList, isInsideSection = false) => {
    for (const rule of ruleList) {
      const isRepeatableSection = rule.type === FIELD_TYPE.EDUCATION || rule.type === FIELD_TYPE.EMPLOYMENT;
      const children = "children" in rule && Array.isArray(rule.children) ? rule.children : [];
      if (isRepeatableSection) {
        standaloneLabels.add(normalizeFieldLabel(rule.label));
        collectLabels(children, true);
      } else if (children.length) collectLabels(children, isInsideSection);else (isInsideSection ? sectionOwnedLabels : standaloneLabels).add(normalizeFieldLabel(rule.label));
    }
  };
  collectLabels(rules);
  const isSectionOwnedLabel = label => sectionOwnedLabels.has(normalizeFieldLabel(label)) && !standaloneLabels.has(normalizeFieldLabel(label));
  const remainingRequiredStatus = progress.fieldStatus.fieldRequiredStatus.filter(entry => !isSectionOwnedLabel(entry.label));
  if (remainingRequiredStatus.length !== progress.fieldStatus.fieldRequiredStatus.length) {
    progress.fieldStatus.fieldRequiredStatus = remainingRequiredStatus;
    progress.fieldStatus.missingFields = progress.fieldStatus.missingFields.filter(label => !isSectionOwnedLabel(label));
    progress.fieldStatus.filledFields = progress.fieldStatus.filledFields.filter(label => !isSectionOwnedLabel(label));
    progress.syncProgress();
  }
}
