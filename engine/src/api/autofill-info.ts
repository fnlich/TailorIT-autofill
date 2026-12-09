export const isAutofillInfoRevision = revision => typeof revision === "number" && Number.isSafeInteger(revision) && revision >= 0;
const toPlainObject = candidate => candidate === null || typeof candidate !== "object" || Array.isArray(candidate) ? null : candidate;
export const isAutofillInfoSaveSuccess = response => {
  const responseBody = toPlainObject(response);
  return responseBody?.success === true && responseBody?.result === true && (responseBody.status === undefined || responseBody.status >= 200 && responseBody.status < 300);
};
export const isAutofillInfoConflict = response => {
  const responseBody = toPlainObject(response);
  return responseBody?.status === 409 || responseBody?.errorCode === 409;
};
export const parseAutofillInfoSaveResponse = async response => {
  const responseBody = toPlainObject(await response.json().catch(() => null));
  if (response.ok && isAutofillInfoSaveSuccess(responseBody)) return responseBody;
  const failure = {
    success: false,
    status: response.status,
    ...(typeof responseBody?.errorCode === "number" && Number.isFinite(responseBody.errorCode) ? {
      errorCode: responseBody.errorCode
    } : {})
  };
  console.warn("[autofill-info] write rejected", failure);
  return failure;
};
export const parseAutofillInfoGetResponse = async response => {
  const responseBody = toPlainObject(await response.json().catch(() => null));
  if (!response.ok || responseBody?.success !== true || !toPlainObject(responseBody.result)) {
    console.warn("[autofill-info] read rejected", {
      status: response.status,
      success: responseBody?.success === true
    });
    throw Error("Failed to fetch autofill information");
  }
  return responseBody;
};
export const omitLegacyWorkAuthorizationFields = employmentInfo => {
  if (!Array.isArray(employmentInfo.workAuthorizations)) return employmentInfo;
  const sanitizedEmploymentInfo = {
    ...employmentInfo
  };
  delete sanitizedEmploymentInfo.workAuthorization;
  delete sanitizedEmploymentInfo.sponsorshipStatus;
  return sanitizedEmploymentInfo;
};
export const normalizeAutofillInfoSaveBody = saveBody => {
  const structuredData = toPlainObject(saveBody?.structuredData);
  const employmentInfo = toPlainObject(structuredData?.employmentInfo);
  return structuredData && employmentInfo ? {
    ...saveBody,
    structuredData: {
      ...structuredData,
      employmentInfo: omitLegacyWorkAuthorizationFields(employmentInfo)
    }
  } : saveBody;
};
