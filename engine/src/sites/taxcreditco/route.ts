import { TAXCREDITCO_PATH } from "../../constants/sites/taxcreditco";
export { TAXCREDITCO_PATH };
export function isTaxCreditCoUrl(url) {
  try {
    const parsedUrl = new URL(url);
    return parsedUrl.protocol === "https:" && parsedUrl.hostname === "surveyengine.taxcreditco.com" && RegExp(TAXCREDITCO_PATH, "i").test(parsedUrl.pathname);
  } catch {
    return false;
  }
}
export function surveyIdentity(url) {
  if (!isTaxCreditCoUrl(url)) return null;
  const parsedUrl = new URL(url);
  const encToken = parsedUrl.searchParams.get("enc");
  return encToken ? `${parsedUrl.origin}:${encToken}` : null;
}
