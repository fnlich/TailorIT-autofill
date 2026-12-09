export function readAshbyDomSelectionInMainWorld(marker) {
  const markedInputs = Array.from(document.querySelectorAll<HTMLInputElement>("[data-ti-ashby-dom-readback]")).filter(markedElement => markedElement.getAttribute("data-ti-ashby-dom-readback") === marker);
  if (markedInputs.length !== 1) return false;
  const input = markedInputs[0];
  if (!input.isConnected || !input.value.trim() || input.getAttribute("aria-expanded") === "true") return false;
  const fiberKey = Object.keys(input).find(key => key.startsWith("__reactFiber$"));
  let hostRootFiber = input[fiberKey ?? ""];
  while (hostRootFiber?.return) hostRootFiber = hostRootFiber.return;
  const fiberRoot = hostRootFiber?.stateNode;
  const rootFiber = fiberRoot?.current;
  const stack = [{
    fiber: rootFiber,
    ancestors: []
  }];
  while (stack.length) {
    const {
      fiber,
      ancestors
    } = stack.pop();
    if (!fiber) continue;
    const fiberPath = [...ancestors, fiber];
    if (fiber.stateNode === input) {
      const selectionFiber = fiberPath.reverse().find(ancestorFiber => Object.prototype.hasOwnProperty.call(ancestorFiber.memoizedProps ?? {}, "selectedItemText"));
      const selectedItemText = selectionFiber?.memoizedProps.selectedItemText;
      return fiberRoot.current === rootFiber && typeof selectedItemText === "string" && selectedItemText.trim().length > 0 && selectedItemText.trim() === input.value.trim();
    }
    for (let childFiber = fiber.child; childFiber; childFiber = childFiber.sibling) stack.push({
      fiber: childFiber,
      ancestors: fiberPath
    });
  }
  return false;
}
const _default = async (req, res) => {
  try {
    const tabId = req.sender?.tab?.id;
    const senderUrl = new URL(req.sender?.url ?? req.sender?.tab?.url ?? "");
    const readbackMarker = req.body?.marker;
    if (typeof tabId !== "number" || senderUrl.protocol !== "https:" || !(senderUrl.hostname === "ashbyhq.com" || senderUrl.hostname.endsWith(".ashbyhq.com")) || typeof readbackMarker !== "string" || !/^ti-dom-[\d-]+$/.test(readbackMarker)) {
      res.send({
        committed: false
      });
      return;
    }
    const injectionResults = await chrome.scripting.executeScript({
      target: {
        tabId,
        frameIds: [req.sender?.frameId ?? 0]
      },
      func: readAshbyDomSelectionInMainWorld,
      args: [readbackMarker],
      world: "MAIN"
    });
    res.send({
      committed: injectionResults[0]?.result === true
    });
  } catch {
    res.send({
      committed: false
    });
  }
};
export default _default;
