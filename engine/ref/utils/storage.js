var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatStorageKey", () => formatStorageKey),
  parcelHelpers.export(exports, "localStorageUtil", () => localStorageUtil),
  parcelHelpers.export(exports, "sessionStorageUtil", () => sessionStorageUtil);
let formatStorageKey = key => `TI_${key}`,
  localStorageUtil = {
    set(key, value) {
      try {
        "undefined" != typeof window && window.localStorage && localStorage.setItem(`TI_${key}`, value)
      } catch (error) {
        console.error("** [JR] error of localStorageUtil **", error)
      }
    },
    get: key => "undefined" != typeof window && window.localStorage ? localStorage.getItem(`TI_${key}`) : null,
    remove(key) {
      "undefined" != typeof window && window.localStorage && localStorage.removeItem(`TI_${key}`)
    }
  },
  sessionStorageUtil = {
    set(key, value) {
      try {
        "undefined" != typeof window && window.sessionStorage && sessionStorage.setItem(`TI_${key}`, value)
      } catch (error) {
        console.error("** [JR] error of sessionStorageUtil **", error)
      }
    },
    get: key => "undefined" != typeof window && window.sessionStorage ? sessionStorage.getItem(`TI_${key}`) : null,
    clear() {
      let preservedKeys = ["sentryReplaySession"];
      if ("undefined" != typeof window && window.sessionStorage) {
        let sessionKeys = Object.keys(sessionStorage);
        for (let i = 0; i < sessionKeys.length; i++) {
          let sessionKey = sessionKeys[i];
          sessionKey && !preservedKeys.includes(sessionKey) && window.sessionStorage.removeItem(sessionKey)
        }
      }
    }
  }
