function normalizeText(text) {
  return text.toLowerCase().replace(/[()]/g, "").replace(/\s+/g, " ").trim();
}
function normalizeCountryName(text) {
  return normalizeText(text).replace(/\+\d+/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}
export function findCountryCodeForAnswer(answer, countryOptions) {
  const normalizedAnswer = normalizeText(answer);
  if (!normalizedAnswer) return null;
  const exactMatches = countryOptions.filter(option => normalizeText(option.label) === normalizedAnswer);
  if (exactMatches.length === 1) return exactMatches[0].countryCode;
  const answerDialCode = normalizedAnswer.match(/\+\d+/)?.[0];
  const answerCountryName = normalizeCountryName(normalizedAnswer);
  if (answerCountryName) {
    const nameMatches = countryOptions.filter(option => {
      const optionCountryName = normalizeCountryName(option.label);
      const isNameMatch = optionCountryName === answerCountryName;
      return isNameMatch && (!answerDialCode || option.dialCode === answerDialCode);
    });
    return nameMatches.length === 1 ? nameMatches[0].countryCode : null;
  }
  const dialCodeMatches = countryOptions.filter(option => option.dialCode === answerDialCode);
  return dialCodeMatches.length === 1 ? dialCodeMatches[0].countryCode : null;
}
