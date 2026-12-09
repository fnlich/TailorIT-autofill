import { createSectionResultReporter, findValueInRecord } from "../../fill/methods/answer";
import { SkippedError } from "../../fill/methods/cancellation";
export function createZohoRecordResult(sectionType, recordIndex, rule, record, sequentialReporter) {
  const sectionReporter = createSectionResultReporter(sectionType, sequentialReporter.forRecord(recordIndex, [rule]));
  const row = sectionReporter.ensureRow(0, record);
  const childRules = "children" in rule && Array.isArray(rule.children) ? rule.children : [];
  for (const childRule of childRules) sectionReporter.updateField(row, childRule.label, undefined, "missed");
  sectionReporter.emit();
  const formatDisplayValue = value => {
    if (value == null) return;
    const text = (Array.isArray(value) ? value.join(", ") : String(value)).trim();
    return text || undefined;
  };
  async function runField(fieldRule, rawValue, fillField) {
    const displayValue = formatDisplayValue(rawValue);
    sectionReporter.updateField(row, fieldRule.label, displayValue, "pending");
    sectionReporter.emit();
    try {
      const result = await fillField();
      const status = result !== false && displayValue ? "filled" : "missed";
      sectionReporter.updateField(row, fieldRule.label, displayValue, status);
      sectionReporter.emit();
      console.info("[ZohoRecruit][section-result] field", {
        type: sectionType,
        index: recordIndex,
        label: fieldRule.label,
        status
      });
      return result;
    } catch (error) {
      sectionReporter.updateField(row, fieldRule.label, displayValue, error instanceof SkippedError ? "skipped" : "missed");
      sectionReporter.emit();
      console.info("[ZohoRecruit][section-result] field-error", {
        type: sectionType,
        index: recordIndex,
        label: fieldRule.label,
        reason: error instanceof SkippedError ? "skipped" : "operation-error"
      });
      throw error;
    }
  }
  return {
    run: runField,
    operationConfig: operationConfig => Object.fromEntries(Object.entries(operationConfig).map(([fieldType, baseOperation]) => [fieldType, (fieldRule, answerRecord, options) => {
      let recordValue;
      try {
        recordValue = findValueInRecord(fieldRule.label, answerRecord);
      } catch {}
      return runField(fieldRule, recordValue, () => baseOperation?.(fieldRule, answerRecord, options));
    }]))
  };
}
