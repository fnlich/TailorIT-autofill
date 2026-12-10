import { getCountryByIso2 } from "../../core/phone-country-code/index";
import { FIELD_TYPE } from "../../constants/core-enums";
import { SALARY_CURRENCY_LABEL_REGEX } from "../../constants/sites/adp-workforcenow";
/** A salary block's currency list, "<title> - Select currency type" (salary.ts getAdpSalaryControls; "[<id>]" after it
 *  where two blocks share a title). */
function isAdpSalaryCurrencyRule(rule) {
  return rule.type === FIELD_TYPE.SELECT && SALARY_CURRENCY_LABEL_REGEX.test(String(rule.label ?? "").trim());
}
// 2026-12-09 (TailorIT, engine/README.md "Changes since v4.0"; the owner: "currency type is not applied automatically on
// adp ... fix it too"): a salary block's currency is told the requisition's posted country too, as the work
// authorization questions are, so the worker chooses its currency where TailorIT knows none of the posting's.
export function needsAdpJobCountry(rule) {
  return isAdpSalaryCurrencyRule(rule) || /\b(?:work|employment)\b/i.test(rule.label) && /\b(?:authorized|authorised|eligible|permitted|authorization|authorisation)\b/i.test(rule.label) && /\b(?:this country|country where|country in which|country to which|country (?:that )?you are applying|job country)\b/i.test(rule.label);
}
function normalizeIso2CountryCode(countryCode) {
  return typeof countryCode === "string" && /^[a-z]{2}$/i.test(countryCode.trim()) && getCountryByIso2(countryCode)?.iso2.toUpperCase() || "";
}
export function readAdpJobCountry(requisition) {
  const requisitionLocations = requisition?.requisitionLocations;
  if (!Array.isArray(requisitionLocations) || !requisitionLocations.length) return null;
  const countryCodes = [];
  for (const requisitionLocation of requisitionLocations) {
    const rawCountryCode = requisitionLocation?.address?.countryCode;
    const addressCountryCode = normalizeIso2CountryCode(typeof rawCountryCode === "object" ? rawCountryCode?.codeValue : rawCountryCode);
    const shortName = requisitionLocation?.nameCode?.shortName;
    const shortNameParts = typeof shortName === "string" ? shortName.split(",").map(part => part.trim()) : [];
    const cityName = requisitionLocation?.address?.cityName;
    const subdivisionCode = requisitionLocation?.address?.countrySubdivisionLevel1?.codeValue;
    const shortNameCountryCode = shortNameParts.length === 3 && typeof cityName === "string" && typeof subdivisionCode === "string" && shortNameParts[0].toLowerCase() === cityName.trim().toLowerCase() && shortNameParts[1].toLowerCase() === subdivisionCode.trim().toLowerCase() ? normalizeIso2CountryCode(shortNameParts[2]) : "";
    if (rawCountryCode && !addressCountryCode || addressCountryCode && shortNameCountryCode && addressCountryCode !== shortNameCountryCode) return null;
    const locationCountryCode = addressCountryCode || shortNameCountryCode;
    if (!locationCountryCode) return null;
    countryCodes.push(locationCountryCode);
  }
  if (new Set(countryCodes).size !== 1) return null;
  const country = getCountryByIso2(countryCodes[0]);
  return {
    code: countryCodes[0],
    name: country.name
  };
}
function buildAdpJobRequisitionRequest(pageUrl) {
  try {
    const parsedUrl = new URL(pageUrl);
    if (parsedUrl.protocol !== "https:" || parsedUrl.hostname !== "workforcenow.adp.com" || parsedUrl.username || parsedUrl.password || !/^\/mascsr\/(?:default|applicant)\/mdf\/recruitment\/(?:recruitment|postLogin)\.html$/.test(parsedUrl.pathname)) return null;
    const getUniqueParams = paramName => [...new Set(parsedUrl.searchParams.getAll(paramName))];
    const jobIds = getUniqueParams("jobId");
    const clientIds = getUniqueParams("cid");
    const careerCenterIds = getUniqueParams("ccId");
    if (jobIds.length !== 1 || !/^\d+$/.test(jobIds[0]) || clientIds.length !== 1 || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(clientIds[0]) || careerCenterIds.length > 1) return null;
    const requisitionUrl = new URL(`/mascsr/default/careercenter/public/events/staffing/v1/job-requisitions/${jobIds[0]}`, parsedUrl.origin);
    requisitionUrl.searchParams.set("cid", clientIds[0]);
    if (careerCenterIds[0]) requisitionUrl.searchParams.set("ccId", careerCenterIds[0]);
    const lang = parsedUrl.searchParams.get("lang");
    if (lang && /^[a-z]{2}_[A-Z]{2}$/.test(lang)) requisitionUrl.searchParams.set("lang", lang);
    const requisitionIds = getUniqueParams("requisitionId");
    if (requisitionIds.length > 1) return null;
    return {
      url: requisitionUrl,
      itemId: requisitionIds[0] || null
    };
  } catch {
    return null;
  }
}
export async function loadAdpJobCountry(pageUrl, fetchImpl = fetch) {
  const requisitionRequest = buildAdpJobRequisitionRequest(pageUrl);
  if (!requisitionRequest) return null;
  const abortController = new AbortController();
  const timeoutId = setTimeout(() => abortController.abort(), 3000);
  try {
    const response = await fetchImpl(requisitionRequest.url.href, {
      credentials: "include",
      redirect: "error",
      signal: abortController.signal
    });
    if (!response.ok) return null;
    const requisition = await response.json();
    if (requisitionRequest.itemId && requisition?.itemID !== requisitionRequest.itemId) return null;
    return readAdpJobCountry(requisition);
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}
export function addAdpJobCountryContext(rules, jobCountry) {
  return jobCountry ? rules.map(rule => {
    if (!needsAdpJobCountry(rule)) return rule;
    const description = rule.description?.trim();
    return {
      ...rule,
      description: [description, `Target job country: ${jobCountry.name} (${jobCountry.code}), from this ADP requisition's posted location.`].filter(Boolean).join("\n")
    };
  }) : rules;
}
