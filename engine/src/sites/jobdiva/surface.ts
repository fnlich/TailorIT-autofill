import { REGISTRATION_SELECTOR } from "../../constants/sites/jobdiva";
export function isJobdivaVisible(element) {
  if (element.closest('[hidden], [aria-hidden="true"], [inert]')) return false;
  const style = window.getComputedStyle(element);
  return style.display !== "none" && style.visibility !== "hidden" && element.getClientRects().length > 0;
}
export function isJobdivaFieldWrapper(element) {
  return isJobdivaVisible(element) && !element.closest('.dropdown-menu, [role="listbox"], [role="menu"]');
}
function queryVisible(root, selector) {
  return Array.from(root.querySelectorAll(selector)).filter(isJobdivaVisible);
}
export function resolveJobdivaSurface() {
  const modalContents = queryVisible(document, ".modal-content").filter(modalContent => {
    const modal = modalContent.closest(".modal");
    return !modal || modal.classList.contains("show");
  });
  const activeModal = modalContents[modalContents.length - 1];
  if (activeModal) return queryVisible(activeModal, `.job-app-main, ${REGISTRATION_SELECTOR}`).length ? {
    mode: "modal",
    root: activeModal
  } : null;
  const jobAppMains = queryVisible(document, ".job-app-main").filter(main => !main.closest(".modal-content"));
  if (jobAppMains.length === 1) return {
    mode: "regular",
    root: jobAppMains[0]
  };
  const registrationNodes = queryVisible(document, REGISTRATION_SELECTOR).filter(node => !node.closest(".modal-content"));
  if (!registrationNodes.length && /^#\/signup(?:[/?]|$)/i.test(location.hash)) registrationNodes.push(...queryVisible(document, ".jd-dropzone"));
  if (!registrationNodes.length) return null;
  let commonAncestor = registrationNodes[0];
  while (commonAncestor && !registrationNodes.every(node => commonAncestor.contains(node))) commonAncestor = commonAncestor.parentElement;
  return (commonAncestor && registrationNodes.includes(commonAncestor) && (commonAncestor = commonAncestor.closest(".row, form") || commonAncestor.parentElement), commonAncestor && commonAncestor !== document.body && commonAncestor !== document.documentElement) ? {
    mode: "regular",
    root: commonAncestor
  } : null;
}
