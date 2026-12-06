var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function selectIcimsProfileOptionInMainWorld(request) {
  let fail = reason => ({ status: "failure", reason: reason }),
    normalizeText = text => "string" == typeof text ? text.replace(/\s+/g, " ").trim() : "",
    selectId = normalizeText(request?.selectId),
    candidateValue = normalizeText(request?.candidate?.value),
    candidateText = normalizeText(request?.candidate?.text);
  if (!selectId
    || selectId.length > 256
    || !candidateValue
    || candidateValue.length > 256
    || !candidateText
    || candidateText.length > 512) return fail("invalid-request");
  let pageLocation = globalThis.location,
    hostname = pageLocation?.hostname?.toLowerCase() ?? "";
  if (pageLocation?.protocol !== "https:" || "icims.com" !== hostname && !hostname.endsWith(".icims.com"))
    return fail("invalid-context");
  let selectElement = globalThis.document?.getElementById(selectId);
  if (!selectElement
    || !selectElement.isConnected
    || !selectId.endsWith("CandProfileFields.School") && !selectId.endsWith("CandProfileFields.Major")
    || "1" !== selectElement.getAttribute("icimsdropdown-enabled"))
    return fail("invalid-control");
  let icimsGlobal = globalThis.ICIMS ?? globalThis.icimsUtils,
    dropdown = icimsGlobal?.dropdowns?.[selectId];
  if ("function" != typeof dropdown?.findWordFromValue || "function" != typeof dropdown.optionSelected)
    return fail("missing-dropdown");
  let matchedOption = dropdown.findWordFromValue(candidateValue);
  if (!matchedOption
    || "object" != typeof matchedOption
    || normalizeText(matchedOption.value) !== candidateValue
    || normalizeText(matchedOption.text) !== candidateText) return fail("missing-option");
  dropdown.optionSelected(matchedOption);
  let selectedOption = selectElement.selectedOptions?.[0],
    displayedText = normalizeText(globalThis.document?.getElementById(`${selectId}_fakeSelected_icimsDropdown`)?.textContent);
  return normalizeText(selectedOption?.value) !== candidateValue
    || normalizeText(selectedOption?.text) !== candidateText
    || displayedText !== candidateText
    ? fail("uncommitted")
    : { status: "selected" }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "selectIcimsProfileOptionInMainWorld",
    () => selectIcimsProfileOptionInMainWorld
  );
let _default = async(req, res) => {
  let tabId = req.sender?.tab?.id,
    frameId = req.sender?.frameId ?? 0,
    body = req.body;
  if ("number" != typeof tabId
    || !body
    || "string" != typeof body.selectId
    || !body.candidate
    || "string" != typeof body.candidate.value
    || "string" != typeof body.candidate.text) {
    res.send({ status: "failure", reason: "invalid-request" });
    return
  }
  try {
    let injectionResults = await chrome.scripting.executeScript({
      target: { tabId: tabId, frameIds: [frameId] },
      func: selectIcimsProfileOptionInMainWorld,
      args: [body],
      world: "MAIN"
    });
    res.send(injectionResults[0]?.result ?? { status: "failure", reason: "uncommitted" })
  } catch {
    console.warn("[IcimsProfileOptions] MAIN-world selection failed"),
      res.send({ status: "failure", reason: "uncommitted" })
  }
};
exports.default = _default
