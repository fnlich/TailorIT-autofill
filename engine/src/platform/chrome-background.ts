// The `chrome` the reference's background handlers see (engine/build.mjs injects it into engine/dist/background.js
// only). Some of them read a tab's frames with chrome.webNavigation, a permission the extension does not hold (its
// manifest is the narrowest that works: docs/PRIVACY.md); here a frame list is read the way the extension's own worker
// reads one (chrome.scripting.executeScript in every frame, each answering its own address), and the navigation event
// one of them listens to is never fired: what it clears is cleared when its tab goes. Every other API is Chrome's own.
//
// 2026-12-10 (TailorIT, engine/README.md "Changes since v4.0"; the audit's S4-03): each frame also answers the origins of
// its ancestors (location.ancestorOrigins: its parent's first, as many as it is deep), and its parent is the one frame
// one level up whose own ancestors are the rest and whose origin is the first: an iCIMS packet's parent is the iCIMS job
// frame an employer's page embeds, not the employer's page. Where no frame or more than one is (a frame Chrome would not
// run the probe in, two alike), the parent is frame 0, as every child frame's was before.
const real = globalThis.chrome;
function originOf(url) {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}
function parentOf(frame, frames) {
  const ancestors = frame.ancestors;
  if (!ancestors || ancestors.length === 0) return 0;
  const parents = frames.filter(candidate => candidate.frameId !== frame.frameId && candidate.ancestors !== null && candidate.ancestors.length === ancestors.length - 1 && candidate.ancestors.every((origin, index) => origin === ancestors[index + 1]) && originOf(candidate.url) === ancestors[0]);
  return parents.length === 1 ? parents[0].frameId : 0;
}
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
      func: () => ({
        href: location.href,
        ancestors: Array.from(location.ancestorOrigins ?? [])
      })
    });
    const frames = results.map(result => {
      const answer = result.result;
      return {
        frameId: result.frameId,
        documentId: result.documentId,
        url: typeof answer?.href === 'string' ? answer.href : '',
        ancestors: Array.isArray(answer?.ancestors) && answer.ancestors.every(origin => typeof origin === 'string') ? answer.ancestors : null
      };
    });
    return frames.map(frame => ({
      frameId: frame.frameId,
      documentId: frame.documentId,
      url: frame.url,
      parentFrameId: frame.frameId === 0 ? -1 : parentOf(frame, frames),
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
