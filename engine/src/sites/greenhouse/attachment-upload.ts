import { checkpoint, cancellableDelay } from "../../fill/methods/cancellation";
import { UPLOAD_ROOT_SELECTORS, BUSY_SELECTOR, ALL_ROOTS_SELECTOR } from "../../constants/sites/greenhouse";
function isVisible(element) {
  return !element.closest('[hidden], [aria-hidden="true"]') && element.getClientRects().length > 0;
}
function findUploadRoot(kind, form) {
  const candidates = Array.from(document.querySelectorAll(UPLOAD_ROOT_SELECTORS[kind])).filter(candidate => form === undefined || candidate.closest("form") === form);
  const innermostCandidates = candidates.filter(outer => !candidates.some(inner => outer !== inner && outer.contains(inner)));
  return innermostCandidates.length === 1 ? innermostCandidates[0] : null;
}
function readUploadState(kind, form) {
  const root = findUploadRoot(kind, form);
  const input = root?.querySelector('input[type="file"]') ?? null;
  const isModern = root?.getAttribute("aria-labelledby") === `upload-label-${kind}`;
  const isPending = !!root && (root.getAttribute("aria-busy") === "true" || !!root.querySelector('[aria-busy="true"]') || Array.from(root.querySelectorAll('[role="progressbar"]')).some(isVisible));
  const isRejected = !!root && (root.getAttribute("aria-invalid") === "true" || !!root.querySelector('[aria-invalid="true"]') || Array.from(root.querySelectorAll('[role="alert"], .file-upload__error, .helper-text--error')).some(errorElement => isVisible(errorElement) && !!errorElement.textContent?.trim()));
  const filename = root?.querySelector(".file-upload__filename p")?.textContent?.trim() ?? "";
  const isAccepted = !!root && isVisible(root) && !isPending && !isRejected && (isModern ? !!filename && !!root.querySelector('button[aria-label="Remove file"]') : !!input?.isConnected && !input.disabled && !input.matches(":disabled") && input.getAttribute("aria-disabled") !== "true" && input.checkValidity() && !!input.files?.length);
  return {
    root,
    input,
    modern: isModern,
    pending: isPending,
    rejected: isRejected,
    filename,
    accepted: isAccepted
  };
}
export async function uploadGreenhouseAttachment({
  kind,
  input,
  files,
  performUpload,
  timeoutMs = 15000,
  intervalMs = 50
}) {
  checkpoint();
  const expectedFiles = Array.from(files.files);
  if (expectedFiles.length !== 1) return {
    status: "rejected",
    reason: "file-count"
  };
  const form = input.form;
  const inputName = input.name;
  const initialState = readUploadState(kind, form);
  let sawPending = initialState.pending;
  const observerRoot = form ?? initialState.root?.parentElement ?? input.parentElement;
  const observer = observerRoot ? new MutationObserver(mutations => {
    for (const mutation of mutations) for (const node of Array.from(mutation.addedNodes)) {
      if (!(node instanceof Element)) continue;
      const busyElements = [...(node.matches(BUSY_SELECTOR) ? [node] : []), ...Array.from(node.querySelectorAll(BUSY_SELECTOR))];
      for (const busyElement of busyElements) {
        const uploadRoot = busyElement.closest(ALL_ROOTS_SELECTOR) ?? (mutation.target instanceof Element ? mutation.target.closest(ALL_ROOTS_SELECTOR) : null);
        if (uploadRoot?.matches(UPLOAD_ROOT_SELECTORS[kind])) sawPending = true;
      }
    }
  }) : null;
  if (observerRoot) observer?.observe(observerRoot, {
    childList: true,
    subtree: true
  });
  try {
    const uploadResult = await performUpload();
    checkpoint();
    if (uploadResult.status === "rejected" || !uploadResult.dispatched) return {
      status: "rejected",
      reason: uploadResult.reason ?? "not-dispatched"
    };
    const deadline = Date.now() + Math.max(0, timeoutMs);
    do {
      await cancellableDelay(Math.min(intervalMs, Math.max(0, deadline - Date.now())));
      checkpoint();
      const state = readUploadState(kind, form);
      sawPending ||= state.pending;
      if (state.rejected) return {
        status: "rejected",
        reason: "component-rejected"
      };
      if (state.accepted) {
        if (state.modern) {
          if (state.filename === expectedFiles[0].name && (initialState.filename !== expectedFiles[0].name || sawPending)) return {
            status: "accepted"
          };
        } else if (state.input === input && input.isConnected && input.form === form && input.name === inputName && uploadResult.status === "assigned") {
          const assignedFiles = Array.from(input.files ?? []);
          if (assignedFiles.length === expectedFiles.length && assignedFiles.every((assignedFile, fileIndex) => assignedFile.name === expectedFiles[fileIndex].name && assignedFile.size === expectedFiles[fileIndex].size && assignedFile.type === expectedFiles[fileIndex].type)) {
            let isContentEqual = true;
            for (let i = 0; i < assignedFiles.length; i++) {
              if (assignedFiles[i] === expectedFiles[i]) continue;
              const [assignedBuffer, expectedBuffer] = await Promise.all([assignedFiles[i].arrayBuffer(), expectedFiles[i].arrayBuffer()]);
              checkpoint();
              const assignedBytes = new Uint8Array(assignedBuffer);
              const expectedBytes = new Uint8Array(expectedBuffer);
              if (assignedBytes.length !== expectedBytes.length || assignedBytes.some((byte, byteIndex) => byte !== expectedBytes[byteIndex])) isContentEqual = false;
            }
            const finalState = readUploadState(kind, form);
            if (isContentEqual && finalState.accepted && finalState.input === input && input.form === form && input.name === inputName && Array.from(input.files ?? []).every((file, index) => file === assignedFiles[index]) && input.files?.length === assignedFiles.length) return {
              status: "accepted"
            };
          }
        }
      }
    } while (Date.now() < deadline);
    return {
      status: "unconfirmed",
      reason: "component-timeout"
    };
  } finally {
    observer?.disconnect();
  }
}
