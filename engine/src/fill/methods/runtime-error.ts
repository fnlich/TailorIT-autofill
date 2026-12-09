import { CONTEXT_INVALIDATED_MESSAGES } from "../../constants/fill/methods";
function getErrorMessage(error) {
  return error instanceof Error ? error.message : typeof error === "string" ? error : error && typeof error === "object" && "message" in error && typeof error.message === "string" ? error.message : "";
}
export function isExtensionContextInvalidatedError(error) {
  const message = getErrorMessage(error).toLowerCase();
  return CONTEXT_INVALIDATED_MESSAGES.some(pattern => message.includes(pattern));
}
