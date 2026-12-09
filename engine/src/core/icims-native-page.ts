import { isIcimsPacketLeaf } from "./icims-submit-request";
export function isIcimsNativeApplicationPage(pageUrl, pageDocument) {
  try {
    const parsedUrl = new URL(pageUrl);
    if (parsedUrl.protocol !== "https:" || parsedUrl.port || parsedUrl.username || parsedUrl.password || !/^[a-z0-9-]+\.icims\.com$/.test(parsedUrl.hostname) || !/^\/jobs\/[1-9]\d*\/(?:[^/]+\/)?(?:job|login|candidate|profile|questions|eeo|form|resume)\/?$/.test(parsedUrl.pathname) || pageDocument.querySelector("iframe#icims_content_iframe")) return false;
    const formFrame = pageDocument.querySelector("iframe#icims_formFrame");
    if (formFrame) {
      const frameSrc = formFrame.getAttribute("src");
      return !!frameSrc && isIcimsPacketLeaf(parsedUrl.href, new URL(frameSrc, parsedUrl).href);
    }
    const jobPageMatch = parsedUrl.pathname.match(/^\/jobs\/([1-9]\d*)\/(?:[^/]+\/)?job\/?$/);
    if (jobPageMatch) {
      const applyButton = pageDocument.querySelector("a.iCIMS_ApplyOnlineButton[href]");
      if (!applyButton) return false;
      const applyUrl = new URL(applyButton.getAttribute("href") || "", parsedUrl);
      return applyUrl.origin === parsedUrl.origin && applyUrl.pathname.match(/^\/jobs\/([1-9]\d*)\/(?:[^/]+\/)?job\/?$/)?.[1] === jobPageMatch[1] && applyUrl.searchParams.get("mode") === "apply" && applyUrl.searchParams.get("apply") === "yes";
    }
    return !!pageDocument.querySelector("form#enterEmailForm, form#profileForm, form#questions, form.iCIMS_FormMainStyle");
  } catch {
    return false;
  }
}
