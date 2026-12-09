import { create } from "zustand";
import { sendToBackground } from "../platform/messaging";
import { Storage } from "../platform/storage";
import { STORAGE_KEY } from "../constants/storage";
import { normalizeAbConfig } from "../utils/ab-test";
let lastAbConfigUserId;
const storage = new Storage();
let abConfigRequestId = 0;
let userStageRequestId = 0;
let paymentDataRequestId = 0;
let creditFeedRequestId = 0;
let creditsLeftRequestId = 0;
export const useProfileStore = create<any>((setState, getState) => ({
  userStage: {},
  userProfile: null,
  abConfig: {},
  abConfigLoaded: false,
  showOutofCredit: false,
  showOutofCreditFrom: "",
  setShowOutofCredit: (showOutofCredit, from) => {
    setState({
      showOutofCredit,
      showOutofCreditFrom: from || ""
    });
  },
  showResumeMissingKeyPopup: false,
  setShowResumeMissingKeyPopup: showResumeMissingKeyPopup => {
    setState({
      showResumeMissingKeyPopup
    });
  },
  showErrorPopup: false,
  autofillErrorReason: null,
  setShowErrorPopup: (showErrorPopup, autofillErrorReason = null) => {
    setState({
      showErrorPopup,
      autofillErrorReason: showErrorPopup ? autofillErrorReason : null
    });
  },
  doubleConfirmPopupVisible: false,
  setDoubleConfirmPopupVisible: doubleConfirmPopupVisible => {
    setState({
      doubleConfirmPopupVisible
    });
  },
  autofillDoNotAskAgain: false,
  setAutofillDoNotAskAgain: async doNotAskAgain => {
    if (doNotAskAgain) {
      setState({
        autofillDoNotAskAgain: true
      });
      await storage.setItem(STORAGE_KEY.DONT_ASK_AGAIN_AUTOFILL, "true");
    } else {
      setState({
        autofillDoNotAskAgain: false
      });
      await storage.removeItem(STORAGE_KEY.DONT_ASK_AGAIN_AUTOFILL);
    }
  },
  syncAutofillDoNotAskAgainWithStorage: async () => {
    const storedValue = await storage.getItem(STORAGE_KEY.DONT_ASK_AGAIN_AUTOFILL);
    if (storedValue === "true") setState({
      autofillDoNotAskAgain: true
    });else setState({
      autofillDoNotAskAgain: false
    });
  },
  setUserStage: userStage => {
    setState({
      userStage
    });
  },
  setUserProfile: userProfile => {
    setState({
      userProfile
    });
  },
  initAbConfig: async userId => {
    const requestId = ++abConfigRequestId;
    if (lastAbConfigUserId !== userId) {
      lastAbConfigUserId = userId;
      setState({
        abConfig: {},
        abConfigLoaded: false
      });
    }
    if (!userId) {
      setState({
        abConfig: {},
        abConfigLoaded: true
      });
      return;
    }
    try {
      const abUserResponse = await sendToBackground({
        name: "getAbUser",
        body: {
          user: userId
        }
      });
      if (requestId !== abConfigRequestId) return;
      const normalizedAbConfig = normalizeAbConfig(abUserResponse);
      setState({
        abConfig: normalizedAbConfig,
        abConfigLoaded: true
      });
    } catch {
      if (requestId !== abConfigRequestId) return;
      setState({
        abConfig: {},
        abConfigLoaded: true
      });
    }
  },
  initUserStage: async () => {
    if (window.top !== window.self) return;
    const requestId = ++userStageRequestId;
    const profileResponse = await sendToBackground({
      name: "getUserProfile"
    });
    if (requestId !== userStageRequestId) return;
    const userStage = profileResponse?.data?.userStage;
    const userProfile = profileResponse?.data?.userProfile;
    getState().setUserStage(userStage);
    getState().setUserProfile(userProfile);
    if (userStage?.logined) await getState().initAbConfig(userStage?.userId);else await getState().initAbConfig(undefined);
  },
  creditFeed: null,
  initCreditFeed: async () => {
    if (window.top !== window.self) return;
    const requestId = ++creditFeedRequestId;
    const {
      userStage
    } = getState();
    if (!userStage?.logined) {
      setState({
        creditFeed: null
      });
      return;
    }
    const creditFeedResponse = await sendToBackground({
      name: "getCreditFeed"
    });
    const latestUserStage = getState().userStage;
    if (requestId === creditFeedRequestId && latestUserStage?.logined && latestUserStage.userId === userStage.userId) setState({
      creditFeed: creditFeedResponse?.data
    });
  },
  creditsLeft: null,
  creditSwitchStatus: null,
  priceRecord: null,
  autofillConfig: null,
  paymentDataLoaded: false,
  initPaymentData: async () => {
    if (window.top !== window.self) return;
    const {
      userProfile,
      paymentDataLoaded,
      userStage
    } = getState();
    if (paymentDataLoaded) return;
    const requestId = ++paymentDataRequestId;
    const isRequestCurrent = () => {
      const latestUserStage = getState().userStage;
      return requestId === paymentDataRequestId && latestUserStage?.userId === userStage?.userId && latestUserStage?.logined === userStage?.logined;
    };
    if (userProfile?.step !== 5) {
      setState({
        paymentDataLoaded: true
      });
      return;
    }
    try {
      const {
        abConfigLoaded
      } = getState();
      const userId = userStage?.userId;
      if (!abConfigLoaded) await getState().initAbConfig(userId);
      if (!isRequestCurrent()) return;
      const creditsRequestId = ++creditsLeftRequestId;
      const [creditsLeft, creditSwitchStatus, priceRecord, autofillConfigResponse] = await Promise.all([sendToBackground({
        name: "getCreditsLeft"
      }), sendToBackground({
        name: "getCreditSwitchStatus"
      }), sendToBackground({
        name: "getPaymentPrice"
      }), sendToBackground({
        name: "getAutofillConfig"
      })]);
      if (!isRequestCurrent()) return;
      const normalizedConfig = autofillConfigResponse instanceof Map ? Object.fromEntries(autofillConfigResponse) : autofillConfigResponse;
      const abConfig = getState().abConfig;
      const stuBannerCopyVariant = abConfig.autofill_banner_stu_copy_exp ?? "off";
      const bannerCopyVariant = abConfig.autofill_banner_copy_exp ?? "off";
      const creditsCopyVariant = abConfig.autofill_credits_copy_exp ?? "off";
      const autofillConfig = normalizedConfig;
      const stuBannerCopyMap = autofillConfig?.autofillStuBannerCopy;
      const bannerCopyMap = autofillConfig?.autofillBannerCopy;
      const creditsCopyMap = autofillConfig?.autofillCreditsCopy;
      const resolvedAutofillConfig = {
        ...normalizedConfig,
        autofillCreditsDDCopy: creditsCopyMap?.[creditsCopyVariant] ?? creditsCopyMap?.off ?? "Get Unlimited Credits Now",
        autofillBannerCopyResolved: bannerCopyMap?.[bannerCopyVariant] ?? bannerCopyMap?.off ?? "Upgrade to DD: Get Hired Faster",
        autofillStuBannerCopyResolved: stuBannerCopyMap?.[stuBannerCopyVariant] ?? stuBannerCopyMap?.off ?? "DD for Students: Get Hired Faster!"
      };
      setState({
        ...(creditsRequestId === creditsLeftRequestId ? {
          creditsLeft: creditsLeft ?? null
        } : {}),
        creditSwitchStatus: creditSwitchStatus ?? null,
        priceRecord: priceRecord ?? null,
        autofillConfig: resolvedAutofillConfig,
        paymentDataLoaded: true
      });
    } catch {
      if (!isRequestCurrent()) return;
      setState({
        paymentDataLoaded: true
      });
    }
  },
  resetPaymentData: () => {
    paymentDataRequestId += 1;
    creditsLeftRequestId += 1;
    setState({
      creditsLeft: null,
      creditSwitchStatus: null,
      priceRecord: null,
      autofillConfig: null,
      paymentDataLoaded: false
    });
  },
  refreshCreditsLeft: async () => {
    if (window.top !== window.self) return;
    const {
      userProfile,
      userStage
    } = getState();
    if (userProfile?.step !== 5) return;
    const paymentRequestId = paymentDataRequestId;
    const creditsRequestId = ++creditsLeftRequestId;
    try {
      const creditsLeft = await sendToBackground({
        name: "getCreditsLeft",
        body: {
          bypass: true
        }
      });
      const latestUserStage = getState().userStage;
      if (paymentRequestId !== paymentDataRequestId || creditsRequestId !== creditsLeftRequestId || latestUserStage?.userId !== userStage?.userId || latestUserStage?.logined !== userStage?.logined) return;
      setState({
        creditsLeft: creditsLeft ?? null
      });
    } catch {}
  },
  ensureCreditsLeft: async () => {
    if (getState().creditsLeft != null) return;
    const {
      userStage
    } = getState();
    if (!userStage?.logined) return;
    const paymentRequestId = paymentDataRequestId;
    const creditsRequestId = ++creditsLeftRequestId;
    try {
      const creditsLeft = await sendToBackground({
        name: "getCreditsLeft"
      });
      const latestUserStage = getState().userStage;
      if (paymentRequestId !== paymentDataRequestId || creditsRequestId !== creditsLeftRequestId || latestUserStage?.userId !== userStage.userId || !latestUserStage?.logined) return;
      if (creditsLeft) setState({
        creditsLeft
      });
    } catch {}
  }
}));
