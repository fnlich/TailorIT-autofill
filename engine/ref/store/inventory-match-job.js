var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "useInventoryMatchJobStore", () => useInventoryMatchJobStore);
var _zustand = require("zustand");
let normalizeJobId = rawJobId => {
    if (null == rawJobId) return null;
    let trimmedJobId = String(rawJobId).trim();
    return trimmedJobId || null
  },
  initialState = { jobInfo: null },
  useInventoryMatchJobStore = (0, _zustand.create)(setState => ({
    ...initialState,
    setInventoryMatchJob: ({ jobInfo: jobInfo = null }) => {
      normalizeJobId(jobInfo?.jobResult?.jobId) && setState({ jobInfo: jobInfo })
    },
    clearInventoryMatchJob: () => {
      setState({ ...initialState })
    },
    resetInventoryMatchJob: () => {
      setState(initialState)
    }
  }))
