var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function normalizeCountry(country) {
  return "string" == typeof country ? country.trim() : ""
}
function isCountryKey(name) {
  return "string" == typeof name && "country" === name.replace(/[^a-zA-Z0-9\s]/g, "").replace(/\s+/g, " ").trim().toLowerCase()
}
function isCountryFillData(fillData) {
  return !!fillData && "object" == typeof fillData && isCountryKey(fillData.name)
}
function normalizePhoneCountryCode(phoneCountryCode) {
  return "string" == typeof phoneCountryCode ? phoneCountryCode.trim() : ""
}
function isPhoneCountryCodeKey(name) {
  return "string" == typeof name
    && "country phone code" === name.replace(/[^a-zA-Z0-9\s]/g, "").replace(/\s+/g, " ").trim().toLowerCase()
}
function isPhoneCountryCodeFillData(fillData) {
  return !!fillData && "object" == typeof fillData && isPhoneCountryCodeKey(fillData.name)
}
function applyPhoneCountryCode(answer, phoneCountryCode) {
  let normalizedPhoneCountryCode = normalizePhoneCountryCode(phoneCountryCode);
  if (!normalizedPhoneCountryCode) return answer;
  let hasRegularPhoneCountryCode = false,
    regular = Object.fromEntries(Object.entries(answer.regular ?? {})
      .map(([key, value]) => isPhoneCountryCodeKey(key) ? (hasRegularPhoneCountryCode = true,
        [key, normalizedPhoneCountryCode]) : [key, value]));
  hasRegularPhoneCountryCode || (regular["Country Phone Code"] = normalizedPhoneCountryCode);
  let fillDataList = Array.isArray(answer.fillDataList) ? answer.fillDataList : [],
    hasPhoneCountryCodeFillData = false,
    updatedFillDataList = fillDataList.map(fillData => isPhoneCountryCodeFillData(fillData)
      ? (hasPhoneCountryCodeFillData = true,
        { ...fillData, value: normalizedPhoneCountryCode })
      : fillData);
  return hasPhoneCountryCodeFillData
    || updatedFillDataList.push({ name: "Country Phone Code", value: normalizedPhoneCountryCode }),
    console.info("[HiringThing][PhoneCountry] fresh-autofill-info-override", {
      hasRegularPhoneCountryCode: hasRegularPhoneCountryCode,
      hasPhoneCountryCodeFillData: hasPhoneCountryCodeFillData
    }),
    { ...answer, regular: regular, fillDataList: updatedFillDataList }
}
function formatHiringThingAnswer(answer, autofillCountry, autofillPhoneCountryCode = "") {
  let country = normalizeCountry(autofillCountry),
    answerWithoutCountry = Object.fromEntries(Object.entries(answer).filter(([key]) => !isCountryKey(key))),
    fillDataList = Array.isArray(answer.fillDataList) ? answer.fillDataList : undefined,
    regular = { ...answer.regular ?? {} };
  for (let fillData of fillDataList ?? []) {
    if (!fillData || "object" != typeof fillData) continue;
    let name = fillData.name, value = fillData.value;
    "string" != typeof name || isCountryKey(name) || !value || regular[name] || (regular[name] = value)
  }
  let regularEntries = Object.entries(regular);
  if (!country) {
    let regularWithoutCountry = Object.fromEntries(regularEntries.filter(([key]) => !isCountryKey(key))),
      fillDataWithoutCountry = fillDataList?.filter(fillData => !isCountryFillData(fillData));
    return applyPhoneCountryCode(
      {
        ...answerWithoutCountry,
        regular: regularWithoutCountry,
        ...fillDataWithoutCountry ? { fillDataList: fillDataWithoutCountry } : {}
      },
      autofillPhoneCountryCode
    )
  }
  let hasRegularCountry = false,
    regularWithCountry = Object.fromEntries(regularEntries.map(([key, value]) => isCountryKey(key) ? (hasRegularCountry = true, [key, country]) : [key, value]));
  hasRegularCountry || (regularWithCountry.Country = country);
  let hasCountryFillData = false,
    updatedFillDataList = fillDataList?.map(fillData => isCountryFillData(fillData) ? (hasCountryFillData = true, { ...fillData, value: country }) : fillData);
  return applyPhoneCountryCode(
    {
      ...answerWithoutCountry,
      country: country,
      regular: regularWithCountry,
      fillDataList: hasCountryFillData ? updatedFillDataList : [...updatedFillDataList ?? [], { name: "Country", value: country }]
    },
    autofillPhoneCountryCode
  )
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatHiringThingAnswer", () => formatHiringThingAnswer)
