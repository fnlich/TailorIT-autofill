import { AVATURE_NUMERIC_SALARY_DESCRIPTION } from "../../constants/sites/avature";
export { AVATURE_NUMERIC_SALARY_DESCRIPTION };
export function isAvatureNumericSalaryField(label, input, description = "") {
  return !!/\b(salary|compensation|pay expectation)\b/i.test(label) && (input.type === "number" || /^(numeric|decimal)$/i.test(input.getAttribute("inputmode") || "") || /\b(numeric|numbers? only|numerals? only|digits? only)\b/i.test(description));
}
export function normalizeAvatureSalaryValue(rule, value) {
  if (rule.description !== AVATURE_NUMERIC_SALARY_DESCRIPTION && !isAvatureNumericSalaryField(rule.label, rule.$input, rule.description || "")) return String(value ?? "");
  const trimmedValue = String(value ?? "").trim();
  const amountText = trimmedValue.replace(/^[$\u20ac\u00a3\u00a5]\s*/, "");
  if (/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(amountText)) return amountText.replace(/,/g, "");
}
