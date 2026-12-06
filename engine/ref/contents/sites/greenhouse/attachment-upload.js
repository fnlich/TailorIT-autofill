var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "uploadGreenhouseAttachment", () => uploadGreenhouseAttachment);
var _cancellation = require("../../methods/cancellation");
let UPLOAD_ROOT_SELECTORS = {
  resume: '[aria-labelledby="upload-label-resume"], #resume_fieldset, #s3_upload_for_resume',
  cover_letter: '[aria-labelledby="upload-label-cover_letter"], #cover_letter_fieldset, #s3_upload_for_cover_letter'
};
function isVisible(element) {
  return !element.closest('[hidden], [aria-hidden="true"]') && element.getClientRects().length > 0
}
function findUploadRoot(kind, form) {
  let candidates = Array.from(document.querySelectorAll(UPLOAD_ROOT_SELECTORS[kind]))
      .filter(candidate => undefined === form || candidate.closest("form") === form),
    innermostCandidates = candidates.filter(outer => !candidates.some(inner => outer !== inner && outer.contains(inner)));
  return 1 === innermostCandidates.length ? innermostCandidates[0] : null
}
function readUploadState(kind, form) {
  let root = findUploadRoot(kind, form),
    input = root?.querySelector('input[type="file"]') ?? null,
    isModern = root?.getAttribute("aria-labelledby") === `upload-label-${kind}`,
    isPending = !!root
      && ("true" === root.getAttribute("aria-busy")
        || !!root.querySelector('[aria-busy="true"]')
        || Array.from(root.querySelectorAll('[role="progressbar"]')).some(isVisible)),
    isRejected = !!root
      && ("true" === root.getAttribute("aria-invalid")
        || !!root.querySelector('[aria-invalid="true"]')
        || Array.from(root.querySelectorAll('[role="alert"], .file-upload__error, .helper-text--error'))
          .some(errorElement => isVisible(errorElement) && !!errorElement.textContent?.trim())),
    filename = root?.querySelector(".file-upload__filename p")?.textContent?.trim() ?? "",
    isAccepted = !!root
      && isVisible(root)
      && !isPending
      && !isRejected
      && (isModern
        ? !!filename && !!root.querySelector('button[aria-label="Remove file"]')
        : !!input?.isConnected
          && !input.disabled
          && !input.matches(":disabled")
          && "true" !== input.getAttribute("aria-disabled")
          && input.checkValidity()
          && !!input.files?.length);
  return {
    root: root,
    input: input,
    modern: isModern,
    pending: isPending,
    rejected: isRejected,
    filename: filename,
    accepted: isAccepted
  }
}
async function uploadGreenhouseAttachment({
  kind: kind,
  input: input,
  files: files,
  performUpload: performUpload,
  timeoutMs: timeoutMs = 15e3,
  intervalMs: intervalMs = 50
}) {
  (0, _cancellation.checkpoint)();
  let expectedFiles = Array.from(files.files);
  if (1 !== expectedFiles.length) return { status: "rejected", reason: "file-count" };
  let form = input.form,
    inputName = input.name,
    initialState = readUploadState(kind, form),
    sawPending = initialState.pending,
    observerRoot = form ?? initialState.root?.parentElement ?? input.parentElement,
    observer = observerRoot
      ? new MutationObserver(mutations => {
        for (let mutation of mutations)
          for (let node of Array.from(mutation.addedNodes)) {
            if (!(node instanceof Element)) continue;
            let busySelector = '[role="progressbar"], [aria-busy="true"]',
              busyElements = [...node.matches(busySelector) ? [node] : [], ...Array.from(node.querySelectorAll(busySelector))];
            for (let busyElement of busyElements) {
              let allRootsSelector = Object.values(UPLOAD_ROOT_SELECTORS).join(", "),
                uploadRoot = busyElement.closest(allRootsSelector)
                  ?? (mutation.target instanceof Element ? mutation.target.closest(allRootsSelector) : null);
              uploadRoot?.matches(UPLOAD_ROOT_SELECTORS[kind]) && (sawPending = true)
            }
          }
      })
      : null;
  observerRoot && observer?.observe(observerRoot, { childList: true, subtree: true });
  try {
    let uploadResult = await performUpload();
    if ((0, _cancellation.checkpoint)(),
      "rejected" === uploadResult.status || !uploadResult.dispatched)
      return { status: "rejected", reason: uploadResult.reason ?? "not-dispatched" };
    let deadline = Date.now() + Math.max(0, timeoutMs);
    do {
      await (0, _cancellation.cancellableDelay)(Math.min(intervalMs, Math.max(0, deadline - Date.now()))),
        (0, _cancellation.checkpoint)();
      let state = readUploadState(kind, form);
      if (sawPending ||= state.pending, state.rejected) return { status: "rejected", reason: "component-rejected" };
      if (state.accepted) {
        if (state.modern) {
          if (state.filename === expectedFiles[0].name && (initialState.filename !== expectedFiles[0].name || sawPending)) return { status: "accepted" }
        } else if (state.input === input
          && input.isConnected
          && input.form === form
          && input.name === inputName
          && "assigned" === uploadResult.status) {
          let assignedFiles = Array.from(input.files ?? []);
          if (assignedFiles.length === expectedFiles.length
            && assignedFiles.every((assignedFile, fileIndex) => assignedFile.name === expectedFiles[fileIndex].name
              && assignedFile.size === expectedFiles[fileIndex].size
              && assignedFile.type === expectedFiles[fileIndex].type)) {
            let isContentEqual = true;
            for (let i = 0; i < assignedFiles.length; i++) {
              if (assignedFiles[i] === expectedFiles[i]) continue;
              let[assignedBuffer, expectedBuffer] = await Promise.all([assignedFiles[i].arrayBuffer(), expectedFiles[i].arrayBuffer()]);
              (0, _cancellation.checkpoint)();
              let assignedBytes = new Uint8Array(assignedBuffer),
                expectedBytes = new Uint8Array(expectedBuffer);
              (assignedBytes.length !== expectedBytes.length
                  || assignedBytes.some((byte, byteIndex) => byte !== expectedBytes[byteIndex]))
                && (isContentEqual = false)
            }
            let finalState = readUploadState(kind, form);
            if (isContentEqual
              && finalState.accepted
              && finalState.input === input
              && input.form === form
              && input.name === inputName
              && Array.from(input.files ?? []).every((file, index) => file === assignedFiles[index])
              && input.files?.length === assignedFiles.length)
              return { status: "accepted" }
          }
        }
      }
    } while (Date.now() < deadline)
    return { status: "unconfirmed", reason: "component-timeout" }
  } finally {
    observer?.disconnect()
  }
}
