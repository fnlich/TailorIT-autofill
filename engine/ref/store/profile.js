let lastAbConfigUserId;
var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "useProfileStore", () => useProfileStore);
var _zustand = require("zustand"),
  _messaging = require("@plasmohq/messaging"),
  _storage = require("@plasmohq/storage"),
  _storage2 = require("~enums/storage"),
  _abTest = require("~utils/ab-test");
let storage = new _storage.Storage,
  abConfigRequestId = 0,
  userStageRequestId = 0,
  paymentDataRequestId = 0,
  creditFeedRequestId = 0,
  creditsLeftRequestId = 0,
  useProfileStore = (0, _zustand.create)((setState, getState) => ({
    userStage: {},
    userProfile: null,
    abConfig: {},
    abConfigLoaded: false,
    showOutofCredit: false,
    showOutofCreditFrom: "",
    setShowOutofCredit: (showOutofCredit, from) => {
      setState({ showOutofCredit: showOutofCredit, showOutofCreditFrom: from || "" })
    },
    showResumeMissingKeyPopup: false,
    setShowResumeMissingKeyPopup: showResumeMissingKeyPopup => {
      setState({ showResumeMissingKeyPopup: showResumeMissingKeyPopup })
    },
    showErrorPopup: false,
    autofillErrorReason: null,
    setShowErrorPopup: (showErrorPopup, autofillErrorReason = null) => {
      setState({
        showErrorPopup: showErrorPopup,
        autofillErrorReason: showErrorPopup ? autofillErrorReason : null
      })
    },
    doubleConfirmPopupVisible: false,
    setDoubleConfirmPopupVisible: doubleConfirmPopupVisible => {
      setState({ doubleConfirmPopupVisible: doubleConfirmPopupVisible })
    },
    autofillDoNotAskAgain: false,
    setAutofillDoNotAskAgain: async doNotAskAgain => {
      doNotAskAgain
        ? (setState({ autofillDoNotAskAgain: true }),
          await storage.setItem(_storage2.STORAGE_KEY.DONT_ASK_AGAIN_AUTOFILL, "true"))
        : (setState({ autofillDoNotAskAgain: false }),
          await storage.removeItem(_storage2.STORAGE_KEY.DONT_ASK_AGAIN_AUTOFILL))
    },
    syncAutofillDoNotAskAgainWithStorage: async() => {
      let storedValue = await storage.getItem(_storage2.STORAGE_KEY.DONT_ASK_AGAIN_AUTOFILL);
      "true" === storedValue ? setState({ autofillDoNotAskAgain: true }) : setState({ autofillDoNotAskAgain: false })
    },
    setUserStage: userStage => {
      setState({ userStage: userStage })
    },
    setUserProfile: userProfile => {
      setState({ userProfile: userProfile })
    },
    initAbConfig: async userId => {
      let requestId = ++abConfigRequestId;
      if (lastAbConfigUserId !== userId && (lastAbConfigUserId = userId,
        setState({ abConfig: {}, abConfigLoaded: false })),
        !userId) {
        setState({ abConfig: {}, abConfigLoaded: true });
        return
      }
      try {
        let abUserResponse = await (0, _messaging.sendToBackground)({ name: "getAbUser", body: { user: userId } });
        if (requestId !== abConfigRequestId) return;
        let normalizedAbConfig = (0, _abTest.normalizeAbConfig)(abUserResponse);
        setState({ abConfig: normalizedAbConfig, abConfigLoaded: true })
      } catch {
        if (requestId !== abConfigRequestId) return;
        setState({ abConfig: {}, abConfigLoaded: true })
      }
    },
    initUserStage: async() => {
      if (window.top !== window.self) return;
      let requestId = ++userStageRequestId,
        profileResponse = await (0, _messaging.sendToBackground)({ name: "getUserProfile" });
      if (requestId !== userStageRequestId) return;
      let userStage = profileResponse?.data?.userStage,
        userProfile = profileResponse?.data?.userProfile;
      getState().setUserStage(userStage),
        getState().setUserProfile(userProfile),
        userStage?.logined ? await getState().initAbConfig(userStage?.userId) : await getState().initAbConfig(undefined)
    },
    creditFeed: null,
    initCreditFeed: async() => {
      if (window.top !== window.self) return;
      let requestId = ++creditFeedRequestId,
        { userStage: userStage } = getState();
      if (!userStage?.logined) {
        setState({ creditFeed: null });
        return
      }
      let creditFeedResponse = await (0, _messaging.sendToBackground)({ name: "getCreditFeed" }),
        latestUserStage = getState().userStage;
      requestId === creditFeedRequestId
        && latestUserStage?.logined
        && latestUserStage.userId === userStage.userId
        && setState({ creditFeed: creditFeedResponse?.data })
    },
    creditsLeft: null,
    creditSwitchStatus: null,
    priceRecord: null,
    autofillConfig: null,
    paymentDataLoaded: false,
    initPaymentData: async() => {
      if (window.top !== window.self) return;
      let{ userProfile: userProfile, paymentDataLoaded: paymentDataLoaded, userStage: userStage } = getState();
      if (paymentDataLoaded) return;
      let requestId = ++paymentDataRequestId,
        isRequestCurrent = () => {
          let latestUserStage = getState().userStage;
          return requestId === paymentDataRequestId
            && latestUserStage?.userId === userStage?.userId
            && latestUserStage?.logined === userStage?.logined
        };
      if (userProfile?.step !== 5) {
        setState({ paymentDataLoaded: true });
        return
      }
      try {
        let{ abConfigLoaded: abConfigLoaded } = getState(),
          userId = userStage?.userId;
        if (abConfigLoaded || await getState().initAbConfig(userId),
          !isRequestCurrent()) return;
        let creditsRequestId = ++creditsLeftRequestId,
          [creditsLeft, creditSwitchStatus, priceRecord, autofillConfigResponse] = await Promise.all([
            (0, _messaging.sendToBackground)({ name: "getCreditsLeft" }),
            (0, _messaging.sendToBackground)({ name: "getCreditSwitchStatus" }),
            (0, _messaging.sendToBackground)({ name: "getPaymentPrice" }),
            (0, _messaging.sendToBackground)({ name: "getAutofillConfig" })
          ]);
        if (!isRequestCurrent()) return;
        let normalizedConfig = autofillConfigResponse instanceof Map ? Object.fromEntries(autofillConfigResponse) : autofillConfigResponse,
          abConfig = getState().abConfig,
          stuBannerCopyVariant = abConfig.autofill_banner_stu_copy_exp ?? "off",
          bannerCopyVariant = abConfig.autofill_banner_copy_exp ?? "off",
          creditsCopyVariant = abConfig.autofill_credits_copy_exp ?? "off",
          autofillConfig = normalizedConfig,
          stuBannerCopyMap = autofillConfig?.autofillStuBannerCopy,
          bannerCopyMap = autofillConfig?.autofillBannerCopy,
          creditsCopyMap = autofillConfig?.autofillCreditsCopy,
          resolvedAutofillConfig = {
            ...normalizedConfig,
            autofillCreditsDDCopy: creditsCopyMap?.[creditsCopyVariant] ?? creditsCopyMap?.off ?? "Get Unlimited Credits Now",
            autofillBannerCopyResolved: bannerCopyMap?.[bannerCopyVariant] ?? bannerCopyMap?.off ?? "Upgrade to DD: Get Hired Faster",
            autofillStuBannerCopyResolved: stuBannerCopyMap?.[stuBannerCopyVariant] ?? stuBannerCopyMap?.off ?? "DD for Students: Get Hired Faster!"
          };
        setState({
          ...creditsRequestId === creditsLeftRequestId ? { creditsLeft: creditsLeft ?? null } : {},
          creditSwitchStatus: creditSwitchStatus ?? null,
          priceRecord: priceRecord ?? null,
          autofillConfig: resolvedAutofillConfig,
          paymentDataLoaded: true
        })
      } catch {
        if (!isRequestCurrent()) return;
        setState({ paymentDataLoaded: true })
      }
    },
    resetPaymentData: () => {
      paymentDataRequestId += 1,
        creditsLeftRequestId += 1,
        setState({
          creditsLeft: null,
          creditSwitchStatus: null,
          priceRecord: null,
          autofillConfig: null,
          paymentDataLoaded: false
        })
    },
    refreshCreditsLeft: async() => {
      if (window.top !== window.self) return;
      let{ userProfile: userProfile, userStage: userStage } = getState();
      if (userProfile?.step !== 5) return;
      let paymentRequestId = paymentDataRequestId,
        creditsRequestId = ++creditsLeftRequestId;
      try {
        let creditsLeft = await (0, _messaging.sendToBackground)({ name: "getCreditsLeft", body: { bypass: true } }),
          latestUserStage = getState().userStage;
        if (paymentRequestId !== paymentDataRequestId
          || creditsRequestId !== creditsLeftRequestId
          || latestUserStage?.userId !== userStage?.userId
          || latestUserStage?.logined !== userStage?.logined) return;
        setState({ creditsLeft: creditsLeft ?? null })
      } catch {}
    },
    ensureCreditsLeft: async() => {
      if (null != getState().creditsLeft) return;
      let{ userStage: userStage } = getState();
      if (!userStage?.logined) return;
      let paymentRequestId = paymentDataRequestId,
        creditsRequestId = ++creditsLeftRequestId;
      try {
        let creditsLeft = await (0, _messaging.sendToBackground)({ name: "getCreditsLeft" }),
          latestUserStage = getState().userStage;
        if (paymentRequestId !== paymentDataRequestId
          || creditsRequestId !== creditsLeftRequestId
          || latestUserStage?.userId !== userStage.userId
          || !latestUserStage?.logined) return;
        creditsLeft && setState({ creditsLeft: creditsLeft })
      } catch {}
    }
  }))
