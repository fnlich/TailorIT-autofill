export function isWaltonQuestionnaire(url) {
  try {
    const parsedUrl = new URL(url);
    return parsedUrl.protocol === "https:" && parsedUrl.hostname === "questionnaire.waltonmgt.com" && !parsedUrl.port && !parsedUrl.username && !parsedUrl.password && parsedUrl.pathname === "/mobile/questionnaire.php";
  } catch {
    return false;
  }
}
export function surveyIdentity(url) {
  if (!isWaltonQuestionnaire(url)) return null;
  const parsedUrl = new URL(url);
  const customerIds = parsedUrl.searchParams.getAll("customer");
  const applicantIds = parsedUrl.searchParams.getAll("applicant");
  return customerIds.length === 1 && applicantIds.length === 1 && customerIds[0] && applicantIds[0] ? `${parsedUrl.origin}:${customerIds[0]}:${applicantIds[0]}` : null;
}
