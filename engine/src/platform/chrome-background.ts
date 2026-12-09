// The `chrome` the reference's background handlers see (engine/build.mjs injects it into engine/dist/background.js
// only). Some of them read a tab's frames with chrome.webNavigation, a permission the extension does not hold (its
// manifest is the narrowest that works: docs/PRIVACY.md); here a frame list is read the way the extension's own worker
// reads one (chrome.scripting.executeScript in every frame, each answering its own address), and the navigation event
// one of them listens to is never fired: what it clears is cleared when its tab goes. Every other API is Chrome's own.
const real = globalThis.chrome;
async function framesOf(tabId, frameIds?) {
  try {
    const results = await real.scripting.executeScript({
      target: frameIds ? {
        tabId,
        frameIds
      } : {
        tabId,
        allFrames: true
      },
      func: () => location.href
    });
    return results.map(result => ({
      frameId: result.frameId,
      documentId: result.documentId,
      url: typeof result.result === 'string' ? result.result : '',
      parentFrameId: result.frameId === 0 ? -1 : 0,
      errorOccurred: false
    }));
  } catch {
    return null;
  }
}
const noEvent = {
  addListener() {},
  removeListener() {},
  hasListener: () => false
};
const webNavigation = {
  getAllFrames: async ({
    tabId
  }) => (await framesOf(tabId)) ?? [],
  getFrame: async ({
    tabId,
    frameId
  }) => ((await framesOf(tabId, [frameId])) ?? [])[0] ?? null,
  onCommitted: noEvent,
  onCompleted: noEvent,
  onHistoryStateUpdated: noEvent
};
export const chrome = new Proxy(real ?? {}, {
  get(target: Record<string, any>, key) {
    if (key === 'webNavigation') return target.webNavigation ?? webNavigation;
    return target[(key as any)];
  }
});
