import { resolveCareerplugApplicationUrl } from "../core/careerplug-validation";
import { create } from "zustand";
import { sendToBackground } from "../platform/messaging";
import { isLinkedinPreloadIframe } from "../utils/check-linkedin";
function normalizeUrlWithoutJobId(url) {
  const normalizedUrl = new URL(url.toString());
  normalizedUrl.searchParams.delete("ti_id");
  normalizedUrl.searchParams.sort();
  return normalizedUrl.toString();
}
export function shouldPreserveCurrentTabUrlWithJobId({
  currentTabUrl,
  nextUrl
}) {
  if (!currentTabUrl || !nextUrl) return false;
  try {
    const parsedCurrentUrl = new URL(currentTabUrl);
    const parsedNextUrl = new URL(nextUrl);
    if (!parsedCurrentUrl.searchParams.get("ti_id") || parsedNextUrl.searchParams.get("ti_id")) return false;
    return normalizeUrlWithoutJobId(parsedCurrentUrl) === normalizeUrlWithoutJobId(parsedNextUrl);
  } catch {
    return false;
  }
}
const resolveCurrentTabUrl = async () => {
  if (isLinkedinPreloadIframe()) try {
    const topUrl = window.top?.location?.href;
    if (topUrl && topUrl !== "about:blank") return topUrl;
  } catch {}
  if (window.location.href && window.location.href !== "about:blank") try {
    return resolveCareerplugApplicationUrl(window.location.href, document, window.sessionStorage);
  } catch {
    return window.location.href;
  }
  return await sendToBackground({
    name: "getCurrentTabUrl"
  });
};
let urlRequestId = 0;
export const useUrlStore = create<any>(setState => ({
  currentTabUrl: undefined,
  setCurrentTabUrl: currentTabUrl => {
    ++urlRequestId;
    setState({
      currentTabUrl
    });
  },
  initCurrentTabUrl: async () => {
    const requestId = ++urlRequestId;
    const currentTabUrl = await resolveCurrentTabUrl();
    if (requestId === urlRequestId) setState({
      currentTabUrl
    });
  },
  updateCurrentTabUrl: async () => {
    const requestId = ++urlRequestId;
    const nextUrl = await resolveCurrentTabUrl();
    if (requestId === urlRequestId) setState(state => shouldPreserveCurrentTabUrlWithJobId({
      currentTabUrl: state.currentTabUrl,
      nextUrl
    }) ? state : {
      currentTabUrl: nextUrl
    });
  }
}));
