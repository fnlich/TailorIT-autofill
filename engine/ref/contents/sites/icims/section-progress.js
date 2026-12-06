var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getIcimsSectionProgress", () => getIcimsSectionProgress),
  parcelHelpers.export(exports, "syncIcimsSectionProgress", () => syncIcimsSectionProgress),
  parcelHelpers.export(
    exports,
    "reconcileIcimsSectionOwnedProgress",
    () => reconcileIcimsSectionOwnedProgress
  );
var _committedProgress = require("./committed-progress"),
  _enums = require("~core/enums"),
  _fieldLabel = require("~utils/fieldLabel");
function getCommittedFieldStatus(rule) {
  let committedValue = (0, _committedProgress.readIcimsCommittedValue)(rule);
  return undefined === committedValue ? undefined : committedValue ? "filled" : "missed"
}
function getIcimsSectionProgress(sectionResult, rules, expectedRows, visibleRows) {
  let areAllRowsCommitted = rules.length > 0
      && rules.every(rowRule => "children" in rowRule
        && rowRule.children.length > 0
        && rowRule.children.every(childRule => undefined !== getCommittedFieldStatus(childRule))),
    rows = (areAllRowsCommitted ? rules : rules.slice(0, expectedRows)).map((rowRule, rowIndex) => {
      let existingRow = sectionResult?.rows.find(row => row.index === rowIndex),
        childRules = "children" in rowRule ? [...rowRule.children] : [],
        getFieldOrder = label => {
          let fieldIndex = existingRow?.fields.findIndex(field => _fieldLabel.normalizeFieldLabel(field.label) === _fieldLabel.normalizeFieldLabel(label))
            ?? -1;
          return fieldIndex < 0 ? Number.MAX_SAFE_INTEGER : fieldIndex
        };
      childRules.sort((leftChild, rightChild) => getFieldOrder(leftChild.label) - getFieldOrder(rightChild.label));
      let fields = childRules.map(childRule => {
          let matchingFields = existingRow?.fields.filter(field => _fieldLabel.normalizeFieldLabel(field.label) === _fieldLabel.normalizeFieldLabel(childRule.label))
              ?? [],
            existingField = 1 === matchingFields.length ? matchingFields[0] : undefined;
          return {
            ...existingField,
            label: (0, _fieldLabel.formatFieldLabelForDisplay)(childRule.label),
            status: getCommittedFieldStatus(childRule) ?? existingField?.status ?? "missed",
            ..."boolean" == typeof childRule.required ? { required: childRule.required } : {}
          }
        }),
        rowRequiredFields = fields.filter(field => false !== field.required),
        isRowFilled = rowRequiredFields.length > 0
          ? rowRequiredFields.every(field => "filled" === field.status)
          : fields.some(field => "filled" === field.status),
        rowStatus = isRowFilled
          ? "filled"
          : (rowRequiredFields.length > 0 ? rowRequiredFields : fields).some(field => "skipped" === field.status) ? "skipped" : "missed";
      return { ...existingRow, index: rowIndex, status: rowStatus, fields: fields }
    }),
    allFields = rows.flatMap(row => row.fields),
    requiredFields = allFields.filter(field => false !== field.required),
    required = !!allFields.some(field => true === field.required)
      || (!!allFields.some(field => undefined === field.required) || 0 === allFields.length) && null,
    filled = expectedRows > 0
      && !!sectionResult
      && (areAllRowsCommitted || rules.length >= expectedRows && visibleRows >= expectedRows)
      && rows.every(row => row.fields.length > 0)
      && (requiredFields.length > 0
        ? requiredFields.every(field => "filled" === field.status)
        : rows.every(row => "filled" === row.status));
  return {
    filled: filled,
    required: required,
    result: sectionResult ? { ...sectionResult, rows: rows } : undefined
  }
}
function syncIcimsSectionProgress(progress, getSectionRowState) {
  let hasChanges = false;
  for (let sectionResult of progress.fieldStatus.sectionResults ?? []) {
    let{ rules: rules, expectedRows: expectedRows, visibleRows: visibleRows } = getSectionRowState(sectionResult),
      sectionProgress = getIcimsSectionProgress(sectionResult, rules, expectedRows, visibleRows);
    if (!sectionProgress.result) continue;
    let wasFilled = progress.fieldStatus.filledFields.includes(sectionResult.label),
      previousRequired = progress.fieldStatus.fieldRequiredStatus.find(entry => entry.label === sectionResult.label)?.required;
    (JSON.stringify(sectionResult) !== JSON.stringify(sectionProgress.result)
        || wasFilled !== sectionProgress.filled
        || previousRequired !== sectionProgress.required)
      && (progress.replaceSectionResult(sectionProgress.result),
        progress.replaceFieldRequiredStatus({ label: sectionResult.label, required: sectionProgress.required }),
        sectionProgress.filled
          ? progress.updateFilledProgress(sectionResult.label)
          : progress.updateMissedProgress(sectionResult.label),
        hasChanges = true)
  }
  hasChanges && progress.syncProgress()
}
function reconcileIcimsSectionOwnedProgress(progress, rules) {
  let sectionOwnedLabels = new Set,
    standaloneLabels = new Set,
    collectLabels = (ruleList, isInsideSection = false) => {
      for (let rule of ruleList) {
        let isRepeatableSection = rule.type === _enums.FIELD_TYPE.EDUCATION || rule.type === _enums.FIELD_TYPE.EMPLOYMENT,
          children = "children" in rule && Array.isArray(rule.children) ? rule.children : [];
        isRepeatableSection
          ? (standaloneLabels.add((0, _fieldLabel.normalizeFieldLabel)(rule.label)),
            collectLabels(children, true))
          : children.length
            ? collectLabels(children, isInsideSection)
            : (isInsideSection ? sectionOwnedLabels : standaloneLabels).add((0, _fieldLabel.normalizeFieldLabel)(rule.label))
      }
    };
  collectLabels(rules);
  let isSectionOwnedLabel = label => sectionOwnedLabels.has((0, _fieldLabel.normalizeFieldLabel)(label))
      && !standaloneLabels.has((0, _fieldLabel.normalizeFieldLabel)(label)),
    remainingRequiredStatus = progress.fieldStatus.fieldRequiredStatus.filter(entry => !isSectionOwnedLabel(entry.label));
  remainingRequiredStatus.length !== progress.fieldStatus.fieldRequiredStatus.length
    && (progress.fieldStatus.fieldRequiredStatus = remainingRequiredStatus,
      progress.fieldStatus.missingFields = progress.fieldStatus.missingFields.filter(label => !isSectionOwnedLabel(label)),
      progress.fieldStatus.filledFields = progress.fieldStatus.filledFields.filter(label => !isSectionOwnedLabel(label)),
      progress.syncProgress())
}
