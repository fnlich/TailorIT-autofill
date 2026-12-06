var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "flattenSuccessFactorsOrdinarySections",
    () => flattenSuccessFactorsOrdinarySections
  ),
  parcelHelpers.export(
    exports,
    "getSuccessFactorsTableQuestionLabel",
    () => getSuccessFactorsTableQuestionLabel
  );
var _enums = require("~core/enums");
function flattenSuccessFactorsOrdinarySections(fields, shouldKeepSection) {
  return fields.flatMap(field => {
    let children = field.children;
    return field.type !== _enums.FIELD_TYPE.SECTION || !children?.length || shouldKeepSection(field)
      ? [field]
      : flattenSuccessFactorsOrdinarySections(children, shouldKeepSection)
        .map(child => ({
          ...child,
          description: [field.label && `Form section: ${field.label}`, child.description].filter(Boolean).join(". ")
        }))
  })
}
function getSuccessFactorsTableQuestionLabel(row, label) {
  if (!/^(?:yes\s+or\s+no|select(?:\s+one)?|answer)[\s*:]*$/i.test(label.trim())) return label;
  let previousRow = row.previousElementSibling;
  if (!previousRow || "TR" !== previousRow.tagName || previousRow.querySelector("input, textarea, select, button")) return label;
  let previousText = (previousRow.textContent || "").replace(/\s+/g, " ").trim();
  return previousText.length > 10 && previousText.includes("?") ? previousText : label
}
