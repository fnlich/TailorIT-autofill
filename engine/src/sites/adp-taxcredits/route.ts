import { ADP_TAX_CREDITS_PATH } from "../../constants/sites/adp-taxcredits";
export { ADP_TAX_CREDITS_PATH };
export function isAdpTaxCreditsUrl(url) {
  try {
    const parsedUrl = new URL(url);
    return parsedUrl.protocol === "https:" && parsedUrl.hostname === "tcs.adp.com" && new RegExp(ADP_TAX_CREDITS_PATH).test(parsedUrl.pathname);
  } catch {
    return false;
  }
}
