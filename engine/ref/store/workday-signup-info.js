var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "WORKDAY_SIGNUP_INFORMATION_STORAGE_KEY",
    () => WORKDAY_SIGNUP_INFORMATION_STORAGE_KEY
  ),
  parcelHelpers.export(
    exports,
    "WORKDAY_SIGNUP_PASSWORD_REQUIREMENTS_ERROR",
    () => WORKDAY_SIGNUP_PASSWORD_REQUIREMENTS_ERROR
  ),
  parcelHelpers.export(
    exports,
    "getWorkdaySignupInformation",
    () => getWorkdaySignupInformation
  ),
  parcelHelpers.export(
    exports,
    "saveWorkdaySignupInformation",
    () => saveWorkdaySignupInformation
  ),
  parcelHelpers.export(
    exports,
    "clearWorkdaySignupInformation",
    () => clearWorkdaySignupInformation
  ),
  parcelHelpers.export(
    exports,
    "getWorkdaySignupPasswordLocalUpdateAction",
    () => getWorkdaySignupPasswordLocalUpdateAction
  ),
  parcelHelpers.export(
    exports,
    "hasValidWorkdaySignupInformation",
    () => hasValidWorkdaySignupInformation
  );
var _storage = require("@plasmohq/storage"),
  _workdaySignupPassword = require("~utils/workday-signup-password");
let WORKDAY_SIGNUP_INFORMATION_STORAGE_KEY = "WORKDAY_SIGNUP_INFORMATION",
  WORKDAY_SIGNUP_PASSWORD_REQUIREMENTS_ERROR = "Password does not meet Workday requirements.",
  signupStorage = new _storage.Storage({ area: "local" }),
  isWorkdaySignupInformation = value => {
    if (!value || "object" != typeof value) return false;
    let candidate = value;
    return "string" == typeof candidate.password
      && "number" == typeof candidate.updatedAt
      && Object.keys(candidate).every(key => "password" === key || "updatedAt" === key)
  },
  getWorkdaySignupInformation = async(storage = signupStorage) => {
    let storedInfo = await storage.get(WORKDAY_SIGNUP_INFORMATION_STORAGE_KEY);
    return isWorkdaySignupInformation(storedInfo) ? storedInfo : null
  },
  saveWorkdaySignupInformation = async({ password: password }, options = {}) => {
    if (!(0, _workdaySignupPassword.validateWorkdayPassword)(password).isValid) throw Error(WORKDAY_SIGNUP_PASSWORD_REQUIREMENTS_ERROR);
    let storage = options.storage ?? signupStorage,
      now = options.now ?? Date.now;
    await storage.set(WORKDAY_SIGNUP_INFORMATION_STORAGE_KEY, { password: password, updatedAt: now() })
  },
  clearWorkdaySignupInformation = async(storage = signupStorage) => {
    await storage.remove(WORKDAY_SIGNUP_INFORMATION_STORAGE_KEY)
  },
  getWorkdaySignupPasswordLocalUpdateAction = ({ password: password, isLoaded: isLoaded, isTouched: isTouched }) => (0,
    _workdaySignupPassword.shouldValidateWorkdayPasswordOnUpdate)(password)
    ? "save"
    : isLoaded && isTouched && 0 === password.trim().length ? "clear" : "skip",
  hasValidWorkdaySignupInformation = async(email, storage = signupStorage) => {
    if (!email.trim()) return false;
    let signupInfo = await getWorkdaySignupInformation(storage);
    return !!signupInfo && (0, _workdaySignupPassword.validateWorkdayPassword)(signupInfo.password).isValid
  }
