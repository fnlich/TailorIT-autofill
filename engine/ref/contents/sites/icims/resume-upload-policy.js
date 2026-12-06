var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function shouldUploadIcimsResume(options) {
  return !options.disableUploadResume
    && !!options.hasResumeSection
    && (!options.automaticContinuation || !options.uploadedResume && !options.uploadQueryFlag)
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "shouldUploadIcimsResume", () => shouldUploadIcimsResume)
