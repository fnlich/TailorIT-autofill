import { setSectionResultFocusRules } from "../../core/dom";
import { normalizeFieldLabel } from "../../utils/field-label";
function collectRuleElements(rules) {
  const elements = new Set();
  for (const rule of rules) if ("children" in rule && Array.isArray(rule.children)) for (const childElement of collectRuleElements(rule.children)) elements.add(childElement);else for (const [key, value] of Object.entries(rule)) if (key.startsWith("$") && key !== "$label") for (const element of Array.isArray(value) ? value : [value]) if (element && typeof element === "object") elements.add(element);
  return elements;
}
export function createSequentialSectionResultReporter(sectionType, progressTracker, customLabel?) {
  const rowsByIndex = new Map();
  const focusRules = [];
  let sectionLabel = customLabel ?? (sectionType === "education" ? "Education" : "Employment");
  const publishSectionResult = () => progressTracker.updateSectionResult?.({
    type: sectionType,
    label: sectionLabel,
    rows: [...rowsByIndex.values()].sort((rowA, rowB) => rowA.index - rowB.index).map(row => ({
      ...row,
      fields: row.fields.map(field => ({
        ...field
      }))
    }))
  });
  return {
    setRecordFocus(recordIndex, rule) {
      if (Number.isInteger(recordIndex) && !(recordIndex < 0)) {
        focusRules[recordIndex] = rule;
        setSectionResultFocusRules(sectionType, focusRules.slice());
      }
    },
    clearRecordFocus(recordIndex) {
      if (Number.isInteger(recordIndex) && !(recordIndex < 0)) {
        delete focusRules[recordIndex];
        setSectionResultFocusRules(sectionType, focusRules.slice());
      }
    },
    markRecordMissed(recordIndex) {
      const row = rowsByIndex.get(recordIndex);
      if (row) {
        rowsByIndex.set(recordIndex, {
          ...row,
          status: row.status === "skipped" ? "skipped" : "missed",
          fields: row.fields.map(field => ({
            ...field,
            status: field.status === "skipped" ? "skipped" : "missed"
          }))
        });
        publishSectionResult();
      }
    },
    forRecord(startIndex, rules) {
      if (!Number.isInteger(startIndex) || startIndex < 0) return {};
      const requiredByLabel = new Map();
      for (const rule of rules) for (const fieldRule of "children" in rule && Array.isArray(rule.children) ? rule.children : [rule]) if (typeof fieldRule.required === "boolean") requiredByLabel.set(normalizeFieldLabel(fieldRule.label), fieldRule.required);
      const ruleElements = collectRuleElements(rules);
      focusRules.forEach((focusRule, focusIndex) => {
        if ((!(focusIndex >= startIndex) || !(focusIndex < startIndex + rules.length)) && [...collectRuleElements([focusRule])].some(element => ruleElements.has(element))) delete focusRules[focusIndex];
      });
      rules.forEach((rule, offset) => {
        focusRules[startIndex + offset] = rule;
      });
      setSectionResultFocusRules(sectionType, focusRules.slice());
      return {
        onSectionResultChanged(sectionResult) {
          if (sectionResult.type === sectionType) {
            for (const row of sectionResult.rows) {
              if (!Number.isInteger(row.index) || row.index < 0) continue;
              const absoluteIndex = startIndex + row.index;
              rowsByIndex.set(absoluteIndex, {
                ...row,
                index: absoluteIndex,
                fields: row.fields.map(field => ({
                  ...field,
                  ...(typeof field.required === "boolean" ? {} : requiredByLabel.has(normalizeFieldLabel(field.label)) ? {
                    required: requiredByLabel.get(normalizeFieldLabel(field.label))
                  } : {})
                }))
              });
            }
            sectionLabel = customLabel ?? sectionResult.label;
            publishSectionResult();
          }
        }
      };
    }
  };
}
