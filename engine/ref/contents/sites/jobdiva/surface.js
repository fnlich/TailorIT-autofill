var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isJobdivaVisible", () => isJobdivaVisible),
  parcelHelpers.export(exports, "isJobdivaFieldWrapper", () => isJobdivaFieldWrapper),
  parcelHelpers.export(exports, "resolveJobdivaSurface", () => resolveJobdivaSurface);
let REGISTRATION_SELECTOR = ".jd-reg-title, .jd-reg-card, .jd-actioncard.jd-reg-introcard";
function isJobdivaVisible(element) {
  if (element.closest('[hidden], [aria-hidden="true"], [inert]')) return false;
  let style = window.getComputedStyle(element);
  return "none" !== style.display && "hidden" !== style.visibility && element.getClientRects().length > 0
}
function isJobdivaFieldWrapper(element) {
  return isJobdivaVisible(element) && !element.closest('.dropdown-menu, [role="listbox"], [role="menu"]')
}
function queryVisible(root, selector) {
  return Array.from(root.querySelectorAll(selector)).filter(isJobdivaVisible)
}
function resolveJobdivaSurface() {
  let modalContents = queryVisible(document, ".modal-content")
      .filter(modalContent => {
        let modal = modalContent.closest(".modal");
        return !modal || modal.classList.contains("show")
      }),
    activeModal = modalContents[modalContents.length - 1];
  if (activeModal) return queryVisible(activeModal,`.job-app-main, ${REGISTRATION_SELECTOR}`).length
    ? { mode: "modal", root: activeModal }
    : null;
  let jobAppMains = queryVisible(document, ".job-app-main").filter(main => !main.closest(".modal-content"));
  if (1 === jobAppMains.length) return { mode: "regular", root: jobAppMains[0] };
  let registrationNodes = queryVisible(document, REGISTRATION_SELECTOR).filter(node => !node.closest(".modal-content"));
  if (!registrationNodes.length
    && /^#\/signup(?:[/?]|$)/i.test(location.hash)
    && registrationNodes.push(...queryVisible(document, ".jd-dropzone")),
    !registrationNodes.length)
    return null;
  let commonAncestor = registrationNodes[0];
  for (; commonAncestor && !registrationNodes.every(node => commonAncestor.contains(node));)
    commonAncestor = commonAncestor.parentElement;
  return (commonAncestor
    && registrationNodes.includes(commonAncestor)
    && (commonAncestor = commonAncestor.closest(".row, form") || commonAncestor.parentElement),
    commonAncestor && commonAncestor !== document.body && commonAncestor !== document.documentElement)
    ? { mode: "regular", root: commonAncestor }
    : null
}
