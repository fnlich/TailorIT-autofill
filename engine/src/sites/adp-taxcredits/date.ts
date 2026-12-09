export function normalizeDate(value) {
  const trimmed = value.trim();
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const usMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!isoMatch && !usMatch) return null;
  const year = Number(isoMatch ? isoMatch[1] : usMatch[3]);
  const month = Number(isoMatch ? isoMatch[2] : usMatch[1]);
  const day = Number(isoMatch ? isoMatch[3] : usMatch[2]);
  const date = new Date(0);
  return (date.setUTCFullYear(year, month - 1, day), date.setUTCHours(0, 0, 0, 0), year < 1 || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) ? null : `${String(month).padStart(2, "0")}/${String(day).padStart(2, "0")}/${String(year).padStart(4, "0")}`;
}
