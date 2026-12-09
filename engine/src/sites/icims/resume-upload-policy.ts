export function shouldUploadIcimsResume(options) {
  return !options.disableUploadResume && !!options.hasResumeSection && (!options.automaticContinuation || !options.uploadedResume && !options.uploadQueryFlag);
}
