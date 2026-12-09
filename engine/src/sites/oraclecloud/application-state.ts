function isElementVisible(element) {
  try {
    if (element.isConnected === false || element.closest?.('plasmo-csui, [hidden], [inert], [aria-hidden="true"]')) return false;
    if (typeof element.checkVisibility === "function") return element.checkVisibility({
      checkOpacity: true,
      checkVisibilityCSS: true
    });
    const rect = element.getBoundingClientRect();
    const computedStyle = window.getComputedStyle(element);
    return rect.width > 0 && rect.height > 0 && computedStyle.display !== "none" && computedStyle.visibility !== "hidden" && computedStyle.opacity !== "0";
  } catch {
    return false;
  }
}
export function isOracleAlreadyAppliedPage(root = document, href = typeof window === "undefined" ? "" : window.location.href) {
  let pathname;
  try {
    pathname = new URL(href).pathname;
  } catch {
    return false;
  }
  return !(!pathname.includes("/hcmUI/CandidateExperience/") || !/\/(?:job\/[^/]+|jobs\/preview\/[^/]+)\/(?:apply|easy-apply)(?:\/|$)/.test(pathname) || Array.from(root.querySelectorAll("apply-flow-block, quick-apply-flow-block")).some(isElementVisible)) && Array.from(root.querySelectorAll(".apply-flow-already-applied")).some(alreadyAppliedBlock => {
    if (!isElementVisible(alreadyAppliedBlock)) return false;
    const heading = alreadyAppliedBlock.querySelector("h1, h2, h3");
    const headingText = heading?.textContent?.replace(/\s+/g, " ").trim().toLowerCase() || "";
    return !!heading && isElementVisible(heading) && /^you (?:have )?already applied for this job[.!]?$/.test(headingText);
  });
}
