var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function readAshbyDomSelectionInMainWorld(marker) {
  let markedInputs = Array.from(document.querySelectorAll("[data-ti-ashby-dom-readback]"))
    .filter(markedElement => markedElement.getAttribute("data-ti-ashby-dom-readback") === marker);
  if (1 !== markedInputs.length) return false;
  let input = markedInputs[0];
  if (!input.isConnected || !input.value.trim() || "true" === input.getAttribute("aria-expanded")) return false;
  let fiberKey = Object.keys(input).find(key => key.startsWith("__reactFiber$")),
    hostRootFiber = input[fiberKey ?? ""];
  for (; hostRootFiber?.return;) hostRootFiber = hostRootFiber.return;
  let fiberRoot = hostRootFiber?.stateNode,
    rootFiber = fiberRoot?.current,
    stack = [{ fiber: rootFiber, ancestors: [] }];
  for (; stack.length;) {
    let{ fiber: fiber, ancestors: ancestors } = stack.pop();
    if (!fiber) continue;
    let fiberPath = [...ancestors, fiber];
    if (fiber.stateNode === input) {
      let selectionFiber = fiberPath.reverse()
          .find(ancestorFiber => Object.prototype.hasOwnProperty.call(ancestorFiber.memoizedProps ?? {}, "selectedItemText")),
        selectedItemText = selectionFiber?.memoizedProps.selectedItemText;
      return fiberRoot.current === rootFiber
        && "string" == typeof selectedItemText
        && selectedItemText.trim().length > 0
        && selectedItemText.trim() === input.value.trim()
    }
    for (let childFiber = fiber.child; childFiber; childFiber = childFiber.sibling)
      stack.push({ fiber: childFiber, ancestors: fiberPath })
  }
  return false
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "readAshbyDomSelectionInMainWorld",
    () => readAshbyDomSelectionInMainWorld
  );
let _default = async(req, res) => {
  try {
    let tabId = req.sender?.tab?.id,
      senderUrl = new URL(req.sender?.url ?? req.sender?.tab?.url ?? ""),
      readbackMarker = req.body?.marker;
    if ("number" != typeof tabId
      || "https:" !== senderUrl.protocol
      || !("ashbyhq.com" === senderUrl.hostname || senderUrl.hostname.endsWith(".ashbyhq.com"))
      || "string" != typeof readbackMarker
      || !/^ti-dom-[\d-]+$/.test(readbackMarker)) {
      res.send({ committed: false });
      return
    }
    let injectionResults = await chrome.scripting.executeScript({
      target: { tabId: tabId, frameIds: [req.sender?.frameId ?? 0] },
      func: readAshbyDomSelectionInMainWorld,
      args: [readbackMarker],
      world: "MAIN"
    });
    res.send({ committed: injectionResults[0]?.result === true })
  } catch {
    res.send({ committed: false })
  }
};
exports.default = _default
