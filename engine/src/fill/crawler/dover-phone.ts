function normalizeLabel(label) {
  return String(label ?? "").replace(/[*\uff0a]\s*$/g, "").replace(/\s+/g, " ").trim().toLowerCase(); // \uff0a = full-width *
}
export function isDoverPhoneField(label) {
  const normalizedLabel = normalizeLabel(label);
  return normalizedLabel === "phone" || normalizedLabel === "phone number";
}
export function normalizeDoverPhoneValue(phoneValue) {
  if (typeof phoneValue !== "string") return phoneValue;
  const dialCodeMatch = phoneValue.match(/^\s*\(\+(\d{1,4})\)\s*(.+)$/);
  return dialCodeMatch ? `+${dialCodeMatch[1]} ${dialCodeMatch[2]}` : phoneValue;
}
export function applyDoverPhoneNormalization(userInfo) {
  for (const label of Object.keys(userInfo)) if (isDoverPhoneField(label)) userInfo[label] = normalizeDoverPhoneValue(userInfo[label]);
}
