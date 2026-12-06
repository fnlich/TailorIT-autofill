var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "createZohoRecordResult", () => createZohoRecordResult);
var _answer = require("~contents/methods/answer"),
  _cancellation = require("~contents/methods/cancellation");
function createZohoRecordResult(sectionType, recordIndex, rule, record, sequentialReporter) {
  let sectionReporter = (0, _answer.createSectionResultReporter)(
      sectionType,
      sequentialReporter.forRecord(recordIndex, [rule])
    ),
    row = sectionReporter.ensureRow(0, record),
    childRules = "children" in rule && Array.isArray(rule.children) ? rule.children : [];
  for (let childRule of childRules)
    sectionReporter.updateField(row, childRule.label, undefined, "missed");
  sectionReporter.emit();
  let formatDisplayValue = value => {
    if (null == value) return;
    let text = (Array.isArray(value) ? value.join(", ") : String(value)).trim();
    return text || undefined
  };
  async function runField(fieldRule, rawValue, fillField) {
    let displayValue = formatDisplayValue(rawValue);
    sectionReporter.updateField(row, fieldRule.label, displayValue, "pending"),
      sectionReporter.emit();
    try {
      let result = await fillField(),
        status = false !== result && displayValue ? "filled" : "missed";
      return sectionReporter.updateField(row, fieldRule.label, displayValue, status),
        sectionReporter.emit(),
        console.info(
          "[ZohoRecruit][section-result] field",
          { type: sectionType, index: recordIndex, label: fieldRule.label, status: status }
        ),
        result
    } catch (error) {
      throw sectionReporter.updateField(
        row,
        fieldRule.label,
        displayValue,
        error instanceof _cancellation.SkippedError ? "skipped" : "missed"
      ),
        sectionReporter.emit(),
        console.info("[ZohoRecruit][section-result] field-error", {
          type: sectionType,
          index: recordIndex,
          label: fieldRule.label,
          reason: error instanceof _cancellation.SkippedError ? "skipped" : "operation-error"
        }),
        error
    }
  }
  return {
    run: runField,
    operationConfig: operationConfig => Object.fromEntries(Object.entries(operationConfig)
      .map(([fieldType, baseOperation]) => [
        fieldType,
        (fieldRule, answerRecord, options) => {
          let recordValue;
          try {
            recordValue = (0, _answer.findValueInRecord)(fieldRule.label, answerRecord)
          } catch {}
          return runField(fieldRule, recordValue, () => baseOperation?.(fieldRule, answerRecord, options))
        }
      ]))
  }
}
