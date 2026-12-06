var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "resolveCurrentJobId", () => resolveCurrentJobId);
var _externalJob = require("~store/externalJob"),
  _inventoryMatchJob = require("~store/inventory-match-job"),
  _url = require("~store/url"),
  _jobId = require("~utils/job-id");
let normalizeJobId = jobId => {
    if (null == jobId) return null;
    let trimmedJobId = String(jobId).trim();
    return trimmedJobId || null
  },
  getCurrentPageUrl = () => "undefined" == typeof window ? null : window.location.href || null,
  resolveCurrentJobId = ({ explicitJobId: explicitJobId, pageUrl: pageUrl } = {}) => {
    let resolvedPageUrl = pageUrl || getCurrentPageUrl(),
      currentTabUrl = (0, _url.useUrlStore).getState().currentTabUrl,
      externalJobState = (0, _externalJob.useExternalJobStore).getState(),
      inventoryMatchJobState = (0, _inventoryMatchJob.useInventoryMatchJobStore).getState();
    return (0, _jobId.extractJobIdFromUrl)(resolvedPageUrl)
      || (0, _jobId.extractJobIdFromUrl)(currentTabUrl)
      || normalizeJobId(explicitJobId)
      || normalizeJobId(inventoryMatchJobState.jobInfo?.jobResult?.jobId)
      || normalizeJobId(externalJobState.jobInfo?.jobResult?.jobId)
      || normalizeJobId(externalJobState.jobId)
  }
