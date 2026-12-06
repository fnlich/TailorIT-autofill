var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "createSequentialSectionResultReporter",
    () => createSequentialSectionResultReporter
  );
var _dom = require("~core/dom"),
  _fieldLabel = require("~utils/fieldLabel");
function collectRuleElements(rules) {
  let elements = new Set;
  for (let rule of rules)
    if ("children" in rule && Array.isArray(rule.children)) for (let childElement of collectRuleElements(rule.children)) elements.add(childElement);
    else
      for (let[key, value]of Object.entries(rule))
        if (key.startsWith("$") && "$label" !== key)
          for (let element of Array.isArray(value) ? value : [value])
            element && "object" == typeof element && elements.add(element);
  return elements
}
function createSequentialSectionResultReporter(sectionType, progressTracker, customLabel) {
  let rowsByIndex = new Map,
    focusRules = [],
    sectionLabel = customLabel ?? ("education" === sectionType ? "Education" : "Employment"),
    publishSectionResult = () => progressTracker.updateSectionResult?.({
      type: sectionType,
      label: sectionLabel,
      rows: [...rowsByIndex.values()].sort((rowA, rowB) => rowA.index - rowB.index)
        .map(row => ({ ...row, fields: row.fields.map(field => ({ ...field })) }))
    });
  return {
    setRecordFocus(recordIndex, rule) {
      Number.isInteger(recordIndex)
        && !(recordIndex < 0)
        && (focusRules[recordIndex] = rule,
          (0, _dom.setSectionResultFocusRules)(sectionType, focusRules.slice()))
    },
    clearRecordFocus(recordIndex) {
      Number.isInteger(recordIndex)
        && !(recordIndex < 0)
        && (delete focusRules[recordIndex],
          (0, _dom.setSectionResultFocusRules)(sectionType, focusRules.slice()))
    },
    markRecordMissed(recordIndex) {
      let row = rowsByIndex.get(recordIndex);
      row
        && (rowsByIndex.set(recordIndex, {
          ...row,
          status: "skipped" === row.status ? "skipped" : "missed",
          fields: row.fields.map(field => ({ ...field, status: "skipped" === field.status ? "skipped" : "missed" }))
        }),
          publishSectionResult())
    },
    forRecord(startIndex, rules) {
      if (!Number.isInteger(startIndex) || startIndex < 0) return {};
      let requiredByLabel = new Map;
      for (let rule of rules)
        for (let fieldRule of "children" in rule && Array.isArray(rule.children) ? rule.children : [rule])
          "boolean" == typeof fieldRule.required
            && requiredByLabel.set(
              (0, _fieldLabel.normalizeFieldLabel)(fieldRule.label),
              fieldRule.required
            );
      let ruleElements = collectRuleElements(rules);
      return focusRules.forEach((focusRule, focusIndex) => {
        (!(focusIndex >= startIndex) || !(focusIndex < startIndex + rules.length))
          && [...collectRuleElements([focusRule])].some(element => ruleElements.has(element))
          && delete focusRules[focusIndex]
      }),
        rules.forEach((rule, offset) => {
          focusRules[startIndex + offset] = rule
        }),
        (0, _dom.setSectionResultFocusRules)(sectionType, focusRules.slice()),
        {
          onSectionResultChanged(sectionResult) {
            if (sectionResult.type === sectionType) {
              for (let row of sectionResult.rows) {
                if (!Number.isInteger(row.index) || row.index < 0) continue;
                let absoluteIndex = startIndex + row.index;
                rowsByIndex.set(absoluteIndex, {
                  ...row,
                  index: absoluteIndex,
                  fields: row.fields.map(field => ({
                    ...field,
                    ..."boolean" == typeof field.required
                      ? {}
                      : requiredByLabel.has((0, _fieldLabel.normalizeFieldLabel)(field.label))
                        ? {
                          required: requiredByLabel.get((0, _fieldLabel.normalizeFieldLabel)(field.label))
                        }
                        : {}
                  }))
                })
              }
              sectionLabel = customLabel ?? sectionResult.label,
                publishSectionResult()
            }
          }
        }
    }
  }
}
