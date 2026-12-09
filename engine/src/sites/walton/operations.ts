import { normalizeDate } from "../adp-taxcredits/date";
import { fillField } from "../native-questionnaire/operations";
async function fillField2(rule, value) {
  const input = rule.$input;
  if (input?.type === "date" && !input.value) {
    const values = Array.isArray(value) ? value : [value];
    if (values.length !== 1 || typeof values[0] !== "string") return false;
    const normalizedDate = normalizeDate(values[0]);
    if (!normalizedDate) return false;
    const [month, day, year] = normalizedDate.split("/");
    return fillField(rule, `${year}-${month}-${day}`);
  }
  return fillField(rule, value);
}
export { fillField2 as fillField };
