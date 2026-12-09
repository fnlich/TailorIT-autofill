import { ALLOWED_SALARY_KEYS } from "../../constants/sites/personio";
export function formatPersonioSalary(answer) {
  let parsedAnswer = answer;
  if (typeof answer === "string") {
    if (!/^[\s]*[\[{]/.test(answer)) return answer;
    try {
      parsedAnswer = JSON.parse(answer);
    } catch {
      return null;
    }
  }
  if (!parsedAnswer || typeof parsedAnswer !== "object" || Array.isArray(parsedAnswer)) return null;
  const salaryData = parsedAnswer;
  if (Object.keys(salaryData).some(key => !ALLOWED_SALARY_KEYS.has(key))) return null;
  const amounts = ["Amount", "Amount (Numbers only)"].filter(key => Object.prototype.hasOwnProperty.call(salaryData, key)).map(key => salaryData[key]);
  if (!amounts.length || amounts.some(amountValue => typeof amountValue !== "string" && typeof amountValue !== "number" || !/^\d+(?:\.\d+)?$/.test(String(amountValue).trim()))) return null;
  const amount = String(amounts[0]).trim();
  if (amounts.some(amountValue => String(amountValue).trim() !== amount)) return null;
  for (const key of ["Currency", "Time Frame"]) if (Object.prototype.hasOwnProperty.call(salaryData, key) && (typeof salaryData[key] !== "string" || !salaryData[key].trim())) return null;
  const currency = typeof salaryData.Currency === "string" ? salaryData.Currency.trim() : "";
  const timeFrame = typeof salaryData["Time Frame"] === "string" ? salaryData["Time Frame"].trim() : "";
  return `${currency ? `${currency} ` : ""}${amount}${timeFrame ? ` / ${timeFrame}` : ""}`;
}
