var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function buildGoHireIframeAutofillData({
  resumeInfo: resumeInfo,
  disableUploadResume: disableUploadResume,
  coverLetter: coverLetter,
  token: token,
  currentJobId: currentJobId
}) {
  return {
    resumeInfo: resumeInfo,
    disableUploadResume: disableUploadResume,
    coverLetter: coverLetter,
    token: token,
    currentJobId: currentJobId?.trim() || null
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "buildGoHireIframeAutofillData",
    () => buildGoHireIframeAutofillData
  )
