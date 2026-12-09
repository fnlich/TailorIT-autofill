function normalizeCountry(country) {
  return typeof country === "string" ? country.trim() : "";
}
function isCountryKey(name) {
  return typeof name === "string" && name.replace(/[^a-zA-Z0-9\s]/g, "").replace(/\s+/g, " ").trim().toLowerCase() === "country";
}
function isCountryFillData(fillData) {
  return !!fillData && typeof fillData === "object" && isCountryKey(fillData.name);
}
function normalizePhoneCountryCode(phoneCountryCode) {
  return typeof phoneCountryCode === "string" ? phoneCountryCode.trim() : "";
}
function isPhoneCountryCodeKey(name) {
  return typeof name === "string" && name.replace(/[^a-zA-Z0-9\s]/g, "").replace(/\s+/g, " ").trim().toLowerCase() === "country phone code";
}
function isPhoneCountryCodeFillData(fillData) {
  return !!fillData && typeof fillData === "object" && isPhoneCountryCodeKey(fillData.name);
}
function applyPhoneCountryCode(answer, phoneCountryCode) {
  const normalizedPhoneCountryCode = normalizePhoneCountryCode(phoneCountryCode);
  if (!normalizedPhoneCountryCode) return answer;
  let hasRegularPhoneCountryCode = false;
  const regular = Object.fromEntries(Object.entries(answer.regular ?? {}).map(([key, value]) => isPhoneCountryCodeKey(key) ? (hasRegularPhoneCountryCode = true, [key, normalizedPhoneCountryCode]) : [key, value]));
  if (!hasRegularPhoneCountryCode) regular["Country Phone Code"] = normalizedPhoneCountryCode;
  const fillDataList = Array.isArray(answer.fillDataList) ? answer.fillDataList : [];
  let hasPhoneCountryCodeFillData = false;
  const updatedFillDataList = fillDataList.map(fillData => isPhoneCountryCodeFillData(fillData) ? (hasPhoneCountryCodeFillData = true, {
    ...fillData,
    value: normalizedPhoneCountryCode
  }) : fillData);
  if (!hasPhoneCountryCodeFillData) updatedFillDataList.push({
    name: "Country Phone Code",
    value: normalizedPhoneCountryCode
  });
  console.info("[HiringThing][PhoneCountry] fresh-autofill-info-override", {
    hasRegularPhoneCountryCode,
    hasPhoneCountryCodeFillData
  });
  return {
    ...answer,
    regular,
    fillDataList: updatedFillDataList
  };
}
export function formatHiringThingAnswer(answer, autofillCountry, autofillPhoneCountryCode = "") {
  const country = normalizeCountry(autofillCountry);
  const answerWithoutCountry = Object.fromEntries(Object.entries(answer).filter(([key]) => !isCountryKey(key)));
  const fillDataList = Array.isArray(answer.fillDataList) ? answer.fillDataList : undefined;
  const regular = {
    ...(answer.regular ?? {})
  };
  for (const fillData of fillDataList ?? []) {
    if (!fillData || typeof fillData !== "object") continue;
    const name = fillData.name;
    const value = fillData.value;
    if (!(typeof name !== "string" || isCountryKey(name) || !value || regular[name])) regular[name] = value;
  }
  const regularEntries = Object.entries(regular);
  if (!country) {
    const regularWithoutCountry = Object.fromEntries(regularEntries.filter(([key]) => !isCountryKey(key)));
    const fillDataWithoutCountry = fillDataList?.filter(fillData => !isCountryFillData(fillData));
    return applyPhoneCountryCode({
      ...answerWithoutCountry,
      regular: regularWithoutCountry,
      ...(fillDataWithoutCountry ? {
        fillDataList: fillDataWithoutCountry
      } : {})
    }, autofillPhoneCountryCode);
  }
  let hasRegularCountry = false;
  const regularWithCountry = Object.fromEntries(regularEntries.map(([key, value]) => isCountryKey(key) ? (hasRegularCountry = true, [key, country]) : [key, value]));
  if (!hasRegularCountry) regularWithCountry.Country = country;
  let hasCountryFillData = false;
  const updatedFillDataList = fillDataList?.map(fillData => isCountryFillData(fillData) ? (hasCountryFillData = true, {
    ...fillData,
    value: country
  }) : fillData);
  return applyPhoneCountryCode({
    ...answerWithoutCountry,
    country,
    regular: regularWithCountry,
    fillDataList: hasCountryFillData ? updatedFillDataList : [...(updatedFillDataList ?? []), {
      name: "Country",
      value: country
    }]
  }, autofillPhoneCountryCode);
}
