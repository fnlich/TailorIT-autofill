var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getPaycomFileUploadInput", () => getPaycomFileUploadInput);
var _contactDialog = require("./contact-dialog");
let FILE_INPUT_SELECTOR = 'input[type="file"]',
  MAX_ANCESTOR_DEPTH = 8,
  FILE_FIELD_IDS = {
    resume: "personal-information-resume-field",
    coverLetter: "personal-information-cover-letter-field"
  };
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase()
}
function matchesFileLabel(text, fileType) {
  return "coverLetter" === fileType ? /\bcover\s+letter\b/.test(text) : /\bresume(?:\s*\/\s*cv)?\b|\bcv\b/.test(text)
}
function getPaycomFileUploadInput(fileType, root = document) {
  let contactDialog = (0, _contactDialog.getPaycomContactDialog)(root);
  if (contactDialog) {
    if ("resume" !== fileType) return null;
    let dialogInputs = contactDialog.querySelectorAll('#resume input[type="file"]');
    return 1 === dialogInputs.length ? dialogInputs[0] : null
  }
  let rootNode = root,
    fieldInput = rootNode.getElementById?.(FILE_FIELD_IDS[fileType])?.querySelector(FILE_INPUT_SELECTOR);
  if (fieldInput) return fieldInput;
  let fileInputs = Array.from(root.querySelectorAll(FILE_INPUT_SELECTOR));
  for (let fileInput of fileInputs) {
    let ancestor = fileInput.parentElement;
    for (let depth = 0; ancestor && depth < MAX_ANCESTOR_DEPTH; depth += 1, ancestor = ancestor.parentElement) {
      let ancestorInputs = ancestor.querySelectorAll(FILE_INPUT_SELECTOR);
      if (1 === ancestorInputs.length && matchesFileLabel(normalizeText(ancestor.textContent), fileType)) return fileInput
    }
  }
  return null
}
