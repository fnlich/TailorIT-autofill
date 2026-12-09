export function normalizeGpaValue(gpa) {
  const rawValue = Array.isArray(gpa) ? gpa.find(Boolean) : gpa;
  const trimmedValue = String(rawValue ?? "").trim();
  if (!trimmedValue) return "";
  const ratioMatch = trimmedValue.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
  if (ratioMatch) {
    const gpaScore = Number(ratioMatch[1]);
    const gpaScale = Number(ratioMatch[2]);
    return Number.isFinite(gpaScore) && Number.isFinite(gpaScale) && gpaScale > 0 && gpaScore <= gpaScale ? ratioMatch[1] : "";
  }
  const numberMatch = trimmedValue.match(/^(\d+(?:\.\d+)?)$/);
  return numberMatch ? numberMatch[1] : trimmedValue;
}
