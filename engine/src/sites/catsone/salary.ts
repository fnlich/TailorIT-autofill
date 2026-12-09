export function isCatsoneSalaryLabel(label) {
  return /^(salary desired|desired salary|expected salary|salary expectation(?:s)?)$/i.test(label.replace(/\s+/g, " ").trim());
}
export function getCatsoneSalaryAmount(answer) {
  const value = Array.isArray(answer) ? answer[0] : answer;
  if (typeof value !== "string" && typeof value !== "number") return null;
  const amountText = String(value).trim().replace(/^(?:USD\s*|\$\s*)/i, "");
  return /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(amountText) ? amountText.replace(/,/g, "") : null;
}
