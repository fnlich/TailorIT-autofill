import { getPaycomContactDialog } from "./contact-dialog";
import { MAX_ANCESTOR_DEPTH, FILE_FIELD_IDS } from "../../constants/sites/paycomonline-v3";
import { FILE_INPUT_SELECTOR } from "../../constants/sites/shared";
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase();
}
function matchesFileLabel(text, fileType) {
  return fileType === "coverLetter" ? /\bcover\s+letter\b/.test(text) : /\bresume(?:\s*\/\s*cv)?\b|\bcv\b/.test(text);
}
export function getPaycomFileUploadInput(fileType, root = document) {
  const contactDialog = getPaycomContactDialog(root);
  if (contactDialog) {
    if (fileType !== "resume") return null;
    const dialogInputs = contactDialog.querySelectorAll('#resume input[type="file"]');
    return dialogInputs.length === 1 ? dialogInputs[0] : null;
  }
  const rootNode = root;
  const fieldInput = rootNode.getElementById?.(FILE_FIELD_IDS[fileType])?.querySelector(FILE_INPUT_SELECTOR);
  if (fieldInput) return fieldInput;
  const fileInputs = Array.from(root.querySelectorAll(FILE_INPUT_SELECTOR));
  for (const fileInput of fileInputs) {
    let ancestor = fileInput.parentElement;
    for (let depth = 0; ancestor && depth < MAX_ANCESTOR_DEPTH; depth += 1, ancestor = ancestor.parentElement) {
      const ancestorInputs = ancestor.querySelectorAll(FILE_INPUT_SELECTOR);
      if (ancestorInputs.length === 1 && matchesFileLabel(normalizeText(ancestor.textContent), fileType)) return fileInput;
    }
  }
  return null;
}
