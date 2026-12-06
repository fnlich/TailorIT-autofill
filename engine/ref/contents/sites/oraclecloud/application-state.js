var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function isElementVisible(element) {
  try {
    if (false === element.isConnected || element.closest?.('plasmo-csui, [hidden], [inert], [aria-hidden="true"]'))
      return false;
    if ("function" == typeof element.checkVisibility)
      return element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
    let rect = element.getBoundingClientRect(),
      computedStyle = window.getComputedStyle(element);
    return rect.width > 0
      && rect.height > 0
      && "none" !== computedStyle.display
      && "hidden" !== computedStyle.visibility
      && "0" !== computedStyle.opacity
  } catch {
    return false
  }
}
function isOracleAlreadyAppliedPage(root = document, href = "undefined" == typeof window ? "" : window.location.href) {
  let pathname;
  try {
    pathname = new URL(href).pathname
  } catch {
    return false
  }
  return !(!pathname.includes("/hcmUI/CandidateExperience/")
      || !/\/(?:job\/[^/]+|jobs\/preview\/[^/]+)\/(?:apply|easy-apply)(?:\/|$)/.test(pathname)
      || Array.from(root.querySelectorAll("apply-flow-block, quick-apply-flow-block")).some(isElementVisible))
    && Array.from(root.querySelectorAll(".apply-flow-already-applied"))
      .some(alreadyAppliedBlock => {
        if (!isElementVisible(alreadyAppliedBlock)) return false;
        let heading = alreadyAppliedBlock.querySelector("h1, h2, h3"),
          headingText = heading?.textContent?.replace(/\s+/g, " ").trim().toLowerCase() || "";
        return !!heading && isElementVisible(heading) && /^you (?:have )?already applied for this job[.!]?$/.test(headingText)
      })
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isOracleAlreadyAppliedPage", () => isOracleAlreadyAppliedPage)
