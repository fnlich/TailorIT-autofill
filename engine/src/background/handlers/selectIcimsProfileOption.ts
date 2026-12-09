export function selectIcimsProfileOptionInMainWorld(request) {
  const fail = reason => ({
    status: "failure",
    reason
  });
  const normalizeText = text => typeof text === "string" ? text.replace(/\s+/g, " ").trim() : "";
  const selectId = normalizeText(request?.selectId);
  const candidateValue = normalizeText(request?.candidate?.value);
  const candidateText = normalizeText(request?.candidate?.text);
  if (!selectId || selectId.length > 256 || !candidateValue || candidateValue.length > 256 || !candidateText || candidateText.length > 512) return fail("invalid-request");
  const pageLocation = globalThis.location;
  const hostname = pageLocation?.hostname?.toLowerCase() ?? "";
  if (pageLocation?.protocol !== "https:" || hostname !== "icims.com" && !hostname.endsWith(".icims.com")) return fail("invalid-context");
  const selectElement = globalThis.document?.getElementById(selectId) as any;
  if (!selectElement || !selectElement.isConnected || !selectId.endsWith("CandProfileFields.School") && !selectId.endsWith("CandProfileFields.Major") || selectElement.getAttribute("icimsdropdown-enabled") !== "1") return fail("invalid-control");
  const icimsGlobal = globalThis.ICIMS ?? globalThis.icimsUtils;
  const dropdown = icimsGlobal?.dropdowns?.[selectId];
  if (typeof dropdown?.findWordFromValue !== "function" || typeof dropdown.optionSelected !== "function") return fail("missing-dropdown");
  const matchedOption = dropdown.findWordFromValue(candidateValue);
  if (!matchedOption || typeof matchedOption !== "object" || normalizeText(matchedOption.value) !== candidateValue || normalizeText(matchedOption.text) !== candidateText) return fail("missing-option");
  dropdown.optionSelected(matchedOption);
  const selectedOption = selectElement.selectedOptions?.[0];
  const displayedText = normalizeText(globalThis.document?.getElementById(`${selectId}_fakeSelected_icimsDropdown`)?.textContent);
  return normalizeText(selectedOption?.value) !== candidateValue || normalizeText(selectedOption?.text) !== candidateText || displayedText !== candidateText ? fail("uncommitted") : {
    status: "selected"
  };
}
const _default = async (req, res) => {
  const tabId = req.sender?.tab?.id;
  const frameId = req.sender?.frameId ?? 0;
  const body = req.body;
  if (typeof tabId !== "number" || !body || typeof body.selectId !== "string" || !body.candidate || typeof body.candidate.value !== "string" || typeof body.candidate.text !== "string") {
    res.send({
      status: "failure",
      reason: "invalid-request"
    });
    return;
  }
  try {
    const injectionResults = await chrome.scripting.executeScript({
      target: {
        tabId,
        frameIds: [frameId]
      },
      func: selectIcimsProfileOptionInMainWorld,
      args: [body],
      world: "MAIN"
    });
    res.send(injectionResults[0]?.result ?? {
      status: "failure",
      reason: "uncommitted"
    });
  } catch {
    console.warn("[IcimsProfileOptions] MAIN-world selection failed");
    res.send({
      status: "failure",
      reason: "uncommitted"
    });
  }
};
export default _default;
