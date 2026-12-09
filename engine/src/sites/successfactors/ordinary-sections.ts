import { FIELD_TYPE } from "../../constants/core-enums";
export function flattenSuccessFactorsOrdinarySections(fields, shouldKeepSection) {
  return fields.flatMap(field => {
    const children = field.children;
    return field.type !== FIELD_TYPE.SECTION || !children?.length || shouldKeepSection(field) ? [field] : flattenSuccessFactorsOrdinarySections(children, shouldKeepSection).map(child => ({
      ...child,
      description: [field.label && `Form section: ${field.label}`, child.description].filter(Boolean).join(". ")
    }));
  });
}
export function getSuccessFactorsTableQuestionLabel(row, label) {
  if (!/^(?:yes\s+or\s+no|select(?:\s+one)?|answer)[\s*:]*$/i.test(label.trim())) return label;
  const previousRow = row.previousElementSibling;
  if (!previousRow || previousRow.tagName !== "TR" || previousRow.querySelector("input, textarea, select, button")) return label;
  const previousText = (previousRow.textContent || "").replace(/\s+/g, " ").trim();
  return previousText.length > 10 && previousText.includes("?") ? previousText : label;
}
