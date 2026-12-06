var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatPersonioSalary", () => formatPersonioSalary);
let ALLOWED_SALARY_KEYS = new Set(["Currency", "Amount", "Amount (Numbers only)", "Time Frame"]);
function formatPersonioSalary(answer) {
  let parsedAnswer = answer;
  if ("string" == typeof answer) {
    if (!/^[\s]*[\[{]/.test(answer)) return answer;
    try {
      parsedAnswer = JSON.parse(answer)
    } catch {
      return null
    }
  }
  if (!parsedAnswer || "object" != typeof parsedAnswer || Array.isArray(parsedAnswer)) return null;
  let salaryData = parsedAnswer;
  if (Object.keys(salaryData).some(key => !ALLOWED_SALARY_KEYS.has(key))) return null;
  let amounts = ["Amount", "Amount (Numbers only)"].filter(key => Object.prototype.hasOwnProperty.call(salaryData, key))
    .map(key => salaryData[key]);
  if (!amounts.length
    || amounts.some(amountValue => "string" != typeof amountValue && "number" != typeof amountValue
      || !/^\d+(?:\.\d+)?$/.test(String(amountValue).trim())))
    return null;
  let amount = String(amounts[0]).trim();
  if (amounts.some(amountValue => String(amountValue).trim() !== amount)) return null;
  for (let key of ["Currency", "Time Frame"])
    if (Object.prototype.hasOwnProperty.call(salaryData, key)
      && ("string" != typeof salaryData[key] || !salaryData[key].trim()))
      return null;
  let currency = "string" == typeof salaryData.Currency ? salaryData.Currency.trim() : "",
    timeFrame = "string" == typeof salaryData["Time Frame"] ? salaryData["Time Frame"].trim() : "";
  return`${currency ? `${currency} ` : ""}${amount}${timeFrame ? ` / ${timeFrame}` : ""}`
}
