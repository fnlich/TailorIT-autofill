/** Whether iCIMS's résumé is uploaded before the page's fields are filled (`Icims.shouldUploadResumeFirst`).
 *  2026-12-14 (the owner: "autofill put the resume several on some platform(especially icims)"): never on the page an
 *  upload already returned to (`uploadedHere`: `Icims.isPageAfterUpload`). The reference ran its filler once for each
 *  press of its Autofill, and its own continuation filled the page the upload reloaded to (upload-refresh, automatic:
 *  nothing uploaded again there). Here the run goes on by itself on that page and asks the filler to fill it; a fill
 *  that was not the continuation uploaded again ("Replace Resume"), and the reload that followed brought the run back
 *  to upload once more, up to the run's limits on the step. */
export function shouldUploadIcimsResume(options) {
  return !options.disableUploadResume && !!options.hasResumeSection && !options.uploadedHere && (!options.automaticContinuation || !options.uploadedResume && !options.uploadQueryFlag);
}
