export function isPaylocitySalaryEndpoint(rule) {
  return ["info.minimumDesiredSalary", "info.maximumDesiredSalary"].includes(rule.$input?.id || "") || /^(?:Minimum|Maximum) Desired Salary$/i.test(rule.label);
}
export function getPaylocitySalaryAmount(value) {
  if (Array.isArray(value)) {
    if (value.length !== 1) return null;
    value = value[0];
  }
  if (typeof value !== "string" && typeof value !== "number") return null;
  const amount = String(value).trim();
  return /^\d+(?:\.\d+)?$/.test(amount) && Number.isFinite(Number(amount)) ? amount : null;
}
