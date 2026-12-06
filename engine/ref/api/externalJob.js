var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "pollingExternalJob", () => pollingExternalJob),
  parcelHelpers.export(
    exports,
    "fetchImportExternalJobStatus",
    () => fetchImportExternalJobStatus
  ),
  parcelHelpers.export(exports, "parsePageMarkdown", () => parsePageMarkdown),
  parcelHelpers.export(exports, "importExternalJob", () => importExternalJob);
var _envResolver = require("./env-resolver");
let pollingExternalJob = ({
    api: api,
    checkSuccess: checkSuccess,
    checkFailed: checkFailed,
    onSuccess: onSuccess,
    onError: onError
  }) => {
    let isFinished = false,
      isRequesting = false,
      finish = isSuccess => {
        isFinished
          || (isFinished = true,
            clearInterval(intervalId),
            clearTimeout(timeoutId),
            isSuccess ? onSuccess() : onError())
      },
      intervalId = setInterval(
        async() => {
          if (!isFinished && !isRequesting) {
            isRequesting = true;
            try {
              let status = await api();
              if (isFinished || undefined === status) return;
              checkSuccess(status) ? finish(true) : checkFailed(status) && finish(false)
            } catch {} finally {
              isRequesting = false
            }
          }
        },
        5e3
      ),
      timeoutId = setTimeout(() => finish(false), 12e4)
  },
  fetchImportExternalJobStatus = async jobId => {
    let response = await fetch(`${_envResolver.API_DOMAIN}/dd/import/status?jobId=${jobId}`, { method: "GET" });
    if (!response.ok) return;
    let responseBody = await response.json();
    return responseBody?.success === false ? undefined : responseBody?.result
  },
  parsePageMarkdown = async pageRequest => {
    let response = await fetch(`${_envResolver.API_DOMAIN}/dd/autofill/external-job`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(pageRequest)
    });
    if (!response.ok) throw Error(`Failed to parse page: ${response.statusText}`);
    let responseBody = await response.json();
    return responseBody?.success === false ? null : responseBody?.result ?? null
  },
  importExternalJob = async importRequest => {
    let response = await fetch(`${_envResolver.API_DOMAIN}/dd/import/job`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(importRequest)
    });
    if (!response.ok) throw Error(`Failed to import job: ${response.statusText}`);
    let responseBody = await response.json(),
      jobId = responseBody?.result;
    if (responseBody?.success !== true || "string" != typeof jobId || !jobId.trim()) throw Error("Failed to import job");
    return jobId
  }
