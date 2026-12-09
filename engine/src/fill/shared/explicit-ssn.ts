export function readExplicitSsn(profile) {
  const additionalApplicationInfo = profile?.additionalApplicationInfo;
  if (typeof additionalApplicationInfo !== "string") return null;
  const ssnMatches = [...additionalApplicationInfo.matchAll(/\b(?:SSN|Social Security Number)\s*[:=]\s*(\d{3}-?\d{2}-?\d{4})(?![\d-])/gi)];
  const uniqueSsns = [...new Set(ssnMatches.map(match => match[1].replace(/-/g, "")))];
  return uniqueSsns.length === 1 ? uniqueSsns[0] : null;
}
