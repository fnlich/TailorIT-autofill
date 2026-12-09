import { PRESERVED_KEYS } from "../constants/utils";
export const formatStorageKey = key => `TI_${key}`;
export const localStorageUtil = {
  set(key, value) {
    try {
      if (typeof window !== "undefined" && window.localStorage) localStorage.setItem(`TI_${key}`, value);
    } catch (error) {
      console.error("** [JR] error of localStorageUtil **", error);
    }
  },
  get: key => typeof window !== "undefined" && window.localStorage ? localStorage.getItem(`TI_${key}`) : null,
  remove(key) {
    if (typeof window !== "undefined" && window.localStorage) localStorage.removeItem(`TI_${key}`);
  }
};
export const sessionStorageUtil = {
  set(key, value) {
    try {
      if (typeof window !== "undefined" && window.sessionStorage) sessionStorage.setItem(`TI_${key}`, value);
    } catch (error) {
      console.error("** [JR] error of sessionStorageUtil **", error);
    }
  },
  get: key => typeof window !== "undefined" && window.sessionStorage ? sessionStorage.getItem(`TI_${key}`) : null,
  clear() {
    if (typeof window !== "undefined" && window.sessionStorage) {
      const sessionKeys = Object.keys(sessionStorage);
      for (let i = 0; i < sessionKeys.length; i++) {
        const sessionKey = sessionKeys[i];
        if (sessionKey && !PRESERVED_KEYS.includes(sessionKey)) window.sessionStorage.removeItem(sessionKey);
      }
    }
  }
};
