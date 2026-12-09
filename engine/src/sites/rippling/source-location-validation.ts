export function isRipplingCountyOnlyLocationSource(locationSource) {
  if (typeof locationSource !== "string") return false;
  const firstSegment = locationSource.split(",", 1)[0].trim();
  return /(?:^|\s)county$/i.test(firstSegment);
}
