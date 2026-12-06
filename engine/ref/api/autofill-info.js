var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isAutofillInfoRevision", () => isAutofillInfoRevision),
  parcelHelpers.export(exports, "isAutofillInfoSaveSuccess", () => isAutofillInfoSaveSuccess),
  parcelHelpers.export(exports, "isAutofillInfoConflict", () => isAutofillInfoConflict),
  parcelHelpers.export(
    exports,
    "parseAutofillInfoSaveResponse",
    () => parseAutofillInfoSaveResponse
  ),
  parcelHelpers.export(
    exports,
    "parseAutofillInfoGetResponse",
    () => parseAutofillInfoGetResponse
  ),
  parcelHelpers.export(
    exports,
    "omitLegacyWorkAuthorizationFields",
    () => omitLegacyWorkAuthorizationFields
  ),
  parcelHelpers.export(
    exports,
    "normalizeAutofillInfoSaveBody",
    () => normalizeAutofillInfoSaveBody
  );
let isAutofillInfoRevision = revision => "number" == typeof revision && Number.isSafeInteger(revision) && revision >= 0,
  toPlainObject = candidate => null === candidate || "object" != typeof candidate || Array.isArray(candidate) ? null : candidate,
  isAutofillInfoSaveSuccess = response => {
    let responseBody = toPlainObject(response);
    return responseBody?.success === true
      && responseBody?.result === true
      && (undefined === responseBody.status || responseBody.status >= 200 && responseBody.status < 300)
  },
  isAutofillInfoConflict = response => {
    let responseBody = toPlainObject(response);
    return responseBody?.status === 409 || responseBody?.errorCode === 409
  },
  parseAutofillInfoSaveResponse = async response => {
    let responseBody = toPlainObject(await response.json().catch(() => null));
    if (response.ok && isAutofillInfoSaveSuccess(responseBody)) return responseBody;
    let failure = {
      success: false,
      status: response.status,
      ..."number" == typeof responseBody?.errorCode && Number.isFinite(responseBody.errorCode)
        ? { errorCode: responseBody.errorCode }
        : {}
    };
    return console.warn("[autofill-info] write rejected", failure),
      failure
  },
  parseAutofillInfoGetResponse = async response => {
    let responseBody = toPlainObject(await response.json().catch(() => null));
    if (!response.ok || responseBody?.success !== true || !toPlainObject(responseBody.result))
      throw console.warn(
        "[autofill-info] read rejected",
        { status: response.status, success: responseBody?.success === true }
      ),
        Error("Failed to fetch autofill information");
    return responseBody
  },
  omitLegacyWorkAuthorizationFields = employmentInfo => {
    if (!Array.isArray(employmentInfo.workAuthorizations)) return employmentInfo;
    let sanitizedEmploymentInfo = { ...employmentInfo };
    return delete sanitizedEmploymentInfo.workAuthorization,
      delete sanitizedEmploymentInfo.sponsorshipStatus,
      sanitizedEmploymentInfo
  },
  normalizeAutofillInfoSaveBody = saveBody => {
    let structuredData = toPlainObject(saveBody?.structuredData),
      employmentInfo = toPlainObject(structuredData?.employmentInfo);
    return structuredData && employmentInfo
      ? {
        ...saveBody,
        structuredData: {
          ...structuredData,
          employmentInfo: omitLegacyWorkAuthorizationFields(employmentInfo)
        }
      }
      : saveBody
  }
