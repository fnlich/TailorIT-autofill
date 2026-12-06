var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "shouldPreserveCurrentTabUrlWithJobId",
    () => shouldPreserveCurrentTabUrlWithJobId
  ),
  parcelHelpers.export(exports, "useUrlStore", () => useUrlStore);
var _careerplugValidation = require("~core/careerplug-validation"),
  _zustand = require("zustand"),
  _messaging = require("@plasmohq/messaging"),
  _checkLinkedin = require("~utils/checkLinkedin");
function normalizeUrlWithoutJobId(url) {
  let normalizedUrl = new URL(url.toString());
  return normalizedUrl.searchParams.delete("ti_id"),
    normalizedUrl.searchParams.sort(),
    normalizedUrl.toString()
}
function shouldPreserveCurrentTabUrlWithJobId({ currentTabUrl: currentTabUrl, nextUrl: nextUrl }) {
  if (!currentTabUrl || !nextUrl) return false;
  try {
    let parsedCurrentUrl = new URL(currentTabUrl),
      parsedNextUrl = new URL(nextUrl);
    if (!parsedCurrentUrl.searchParams.get("ti_id") || parsedNextUrl.searchParams.get("ti_id")) return false;
    return normalizeUrlWithoutJobId(parsedCurrentUrl) === normalizeUrlWithoutJobId(parsedNextUrl)
  } catch {
    return false
  }
}
let resolveCurrentTabUrl = async() => {
    if ((0, _checkLinkedin.isLinkedinPreloadIframe)())
      try {
        let topUrl = window.top?.location?.href;
        if (topUrl && "about:blank" !== topUrl) return topUrl
      } catch {}
    if (window.location.href && "about:blank" !== window.location.href)
      try {
        return (0, _careerplugValidation.resolveCareerplugApplicationUrl)(
          window.location.href,
          document,
          window.sessionStorage
        )
      } catch {
        return window.location.href
      }
    return await (0, _messaging.sendToBackground)({ name: "getCurrentTabUrl" })
  },
  urlRequestId = 0,
  useUrlStore = (0, _zustand.create)(setState => ({
    currentTabUrl: undefined,
    setCurrentTabUrl: currentTabUrl => {
      ++urlRequestId, setState({ currentTabUrl: currentTabUrl })
    },
    initCurrentTabUrl: async() => {
      let requestId = ++urlRequestId,
        currentTabUrl = await resolveCurrentTabUrl();
      requestId === urlRequestId && setState({ currentTabUrl: currentTabUrl })
    },
    updateCurrentTabUrl: async() => {
      let requestId = ++urlRequestId,
        nextUrl = await resolveCurrentTabUrl();
      requestId === urlRequestId
        && setState(state => shouldPreserveCurrentTabUrlWithJobId({ currentTabUrl: state.currentTabUrl, nextUrl: nextUrl })
          ? state
          : { currentTabUrl: nextUrl })
    }
  }))
