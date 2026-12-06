var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "AVATURE_NUMERIC_SALARY_DESCRIPTION",
    () => AVATURE_NUMERIC_SALARY_DESCRIPTION
  ),
  parcelHelpers.export(
    exports,
    "isAvatureNumericSalaryField",
    () => isAvatureNumericSalaryField
  ),
  parcelHelpers.export(
    exports,
    "normalizeAvatureSalaryValue",
    () => normalizeAvatureSalaryValue
  );
let AVATURE_NUMERIC_SALARY_DESCRIPTION = "Return a single non-negative number for salary. Do not include currency symbols, grouping commas, a range, units, or explanatory text.";
function isAvatureNumericSalaryField(label, input, description = "") {
  return !!/\b(salary|compensation|pay expectation)\b/i.test(label)
    && ("number" === input.type
      || /^(numeric|decimal)$/i.test(input.getAttribute("inputmode") || "")
      || /\b(numeric|numbers? only|numerals? only|digits? only)\b/i.test(description))
}
function normalizeAvatureSalaryValue(rule, value) {
  if (rule.description !== AVATURE_NUMERIC_SALARY_DESCRIPTION
    && !isAvatureNumericSalaryField(rule.label, rule.$input, rule.description || "")) return String(value ?? "");
  let trimmedValue = String(value ?? "").trim(),
    amountText = trimmedValue.replace(/^[$\u20ac\u00a3\u00a5]\s*/, "");
  if (/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(amountText)) return amountText.replace(/,/g, "")
}
