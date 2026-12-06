var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "needsAdpJobCountry", () => needsAdpJobCountry),
  parcelHelpers.export(exports, "readAdpJobCountry", () => readAdpJobCountry),
  parcelHelpers.export(exports, "loadAdpJobCountry", () => loadAdpJobCountry),
  parcelHelpers.export(exports, "addAdpJobCountryContext", () => addAdpJobCountryContext);
var _phoneCountryCode = require("~core/phone-country-code");
function needsAdpJobCountry(rule) {
  return /\b(?:work|employment)\b/i.test(rule.label)
    && /\b(?:authorized|authorised|eligible|permitted|authorization|authorisation)\b/i.test(rule.label)
    && /\b(?:this country|country where|country in which|country to which|country (?:that )?you are applying|job country)\b/i.test(rule.label)
}
function normalizeIso2CountryCode(countryCode) {
  return "string" == typeof countryCode
      && /^[a-z]{2}$/i.test(countryCode.trim())
      && _phoneCountryCode.getCountryByIso2(countryCode)?.iso2.toUpperCase()
    || ""
}
function readAdpJobCountry(requisition) {
  let requisitionLocations = requisition?.requisitionLocations;
  if (!Array.isArray(requisitionLocations) || !requisitionLocations.length) return null;
  let countryCodes = [];
  for (let requisitionLocation of requisitionLocations) {
    let rawCountryCode = requisitionLocation?.address?.countryCode,
      addressCountryCode = normalizeIso2CountryCode("object" == typeof rawCountryCode ? rawCountryCode?.codeValue : rawCountryCode),
      shortName = requisitionLocation?.nameCode?.shortName,
      shortNameParts = "string" == typeof shortName ? shortName.split(",").map(part => part.trim()) : [],
      cityName = requisitionLocation?.address?.cityName,
      subdivisionCode = requisitionLocation?.address?.countrySubdivisionLevel1?.codeValue,
      shortNameCountryCode = 3 === shortNameParts.length
        && "string" == typeof cityName
        && "string" == typeof subdivisionCode
        && shortNameParts[0].toLowerCase() === cityName.trim().toLowerCase()
        && shortNameParts[1].toLowerCase() === subdivisionCode.trim().toLowerCase()
        ? normalizeIso2CountryCode(shortNameParts[2])
        : "";
    if (rawCountryCode && !addressCountryCode
      || addressCountryCode && shortNameCountryCode && addressCountryCode !== shortNameCountryCode) return null;
    let locationCountryCode = addressCountryCode || shortNameCountryCode;
    if (!locationCountryCode) return null;
    countryCodes.push(locationCountryCode)
  }
  if (1 !== new Set(countryCodes).size) return null;
  let country = (0, _phoneCountryCode.getCountryByIso2)(countryCodes[0]);
  return { code: countryCodes[0], name: country.name }
}
function buildAdpJobRequisitionRequest(pageUrl) {
  try {
    let parsedUrl = new URL(pageUrl);
    if ("https:" !== parsedUrl.protocol
      || "workforcenow.adp.com" !== parsedUrl.hostname
      || parsedUrl.username
      || parsedUrl.password
      || !/^\/mascsr\/(?:default|applicant)\/mdf\/recruitment\/(?:recruitment|postLogin)\.html$/.test(parsedUrl.pathname))
      return null;
    let getUniqueParams = paramName => [...new Set(parsedUrl.searchParams.getAll(paramName))],
      jobIds = getUniqueParams("jobId"),
      clientIds = getUniqueParams("cid"),
      careerCenterIds = getUniqueParams("ccId");
    if (1 !== jobIds.length
      || !/^\d+$/.test(jobIds[0])
      || 1 !== clientIds.length
      || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(clientIds[0])
      || careerCenterIds.length > 1)
      return null;
    let requisitionUrl = new URL(
      `/mascsr/default/careercenter/public/events/staffing/v1/job-requisitions/${jobIds[0]}`,
      parsedUrl.origin
    );
    requisitionUrl.searchParams.set("cid", clientIds[0]),
      careerCenterIds[0] && requisitionUrl.searchParams.set("ccId", careerCenterIds[0]);
    let lang = parsedUrl.searchParams.get("lang");
    lang && /^[a-z]{2}_[A-Z]{2}$/.test(lang) && requisitionUrl.searchParams.set("lang", lang);
    let requisitionIds = getUniqueParams("requisitionId");
    if (requisitionIds.length > 1) return null;
    return { url: requisitionUrl, itemId: requisitionIds[0] || null }
  } catch {
    return null
  }
}
async function loadAdpJobCountry(pageUrl, fetchImpl = fetch) {
  let requisitionRequest = buildAdpJobRequisitionRequest(pageUrl);
  if (!requisitionRequest) return null;
  let abortController = new AbortController,
    timeoutId = setTimeout(() => abortController.abort(), 3e3);
  try {
    let response = await fetchImpl(
      requisitionRequest.url.href,
      { credentials: "include", redirect: "error", signal: abortController.signal }
    );
    if (!response.ok) return null;
    let requisition = await response.json();
    if (requisitionRequest.itemId && requisition?.itemID !== requisitionRequest.itemId) return null;
    return readAdpJobCountry(requisition)
  } catch {
    return null
  } finally {
    clearTimeout(timeoutId)
  }
}
function addAdpJobCountryContext(rules, jobCountry) {
  return jobCountry
    ? rules.map(rule => {
      if (!needsAdpJobCountry(rule)) return rule;
      let description = rule.description?.trim();
      return {
        ...rule,
        description: [
            description,
            `Target job country: ${jobCountry.name} (${jobCountry.code}), from this ADP requisition's posted location.`
          ].filter(Boolean)
          .join("\n")
      }
    })
    : rules
}
