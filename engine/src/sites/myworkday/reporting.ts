import { normalizeFieldLabel } from "../../utils/field-label";
export function shouldReportWorkdayPreferredNameField(fieldLabel) {
  return normalizeFieldLabel(fieldLabel).replace(/[:\uff1a]\s*$/, "").trim() !== "i have a preferred name"; // \uff1a = full-width :
}
export function filterWorkdayReportingSnapshot(snapshot) {
  return Object.fromEntries(Object.entries(snapshot).filter(([fieldLabel]) => shouldReportWorkdayPreferredNameField(fieldLabel)));
}
