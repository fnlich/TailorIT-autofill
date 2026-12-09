import { Storage } from "../platform/storage";
import { validateWorkdayPassword, shouldValidateWorkdayPasswordOnUpdate } from "../utils/workday-signup-password";
import { WORKDAY_SIGNUP_INFORMATION_STORAGE_KEY, WORKDAY_SIGNUP_PASSWORD_REQUIREMENTS_ERROR } from "../constants/store";
export { WORKDAY_SIGNUP_INFORMATION_STORAGE_KEY };
export { WORKDAY_SIGNUP_PASSWORD_REQUIREMENTS_ERROR };
const signupStorage = new Storage({
  area: "local"
});
const isWorkdaySignupInformation = value => {
  if (!value || typeof value !== "object") return false;
  const candidate = value;
  return typeof candidate.password === "string" && typeof candidate.updatedAt === "number" && Object.keys(candidate).every(key => key === "password" || key === "updatedAt");
};
export const getWorkdaySignupInformation = async (storage = signupStorage) => {
  const storedInfo = await storage.get(WORKDAY_SIGNUP_INFORMATION_STORAGE_KEY);
  return isWorkdaySignupInformation(storedInfo) ? storedInfo : null;
};
export const saveWorkdaySignupInformation = async ({
  password
}, options: Record<string, any> = {}) => {
  if (!validateWorkdayPassword(password).isValid) throw Error(WORKDAY_SIGNUP_PASSWORD_REQUIREMENTS_ERROR);
  const storage = options.storage ?? signupStorage;
  const now = options.now ?? Date.now;
  await storage.set(WORKDAY_SIGNUP_INFORMATION_STORAGE_KEY, {
    password,
    updatedAt: now()
  });
};
export const clearWorkdaySignupInformation = async (storage = signupStorage) => {
  await storage.remove(WORKDAY_SIGNUP_INFORMATION_STORAGE_KEY);
};
export const getWorkdaySignupPasswordLocalUpdateAction = ({
  password,
  isLoaded,
  isTouched
}) => shouldValidateWorkdayPasswordOnUpdate(password) ? "save" : isLoaded && isTouched && password.trim().length === 0 ? "clear" : "skip";
export const hasValidWorkdaySignupInformation = async (email, storage = signupStorage) => {
  if (!email.trim()) return false;
  const signupInfo = await getWorkdaySignupInformation(storage);
  return !!signupInfo && validateWorkdayPassword(signupInfo.password).isValid;
};
