export function isSmartRecruitersOptionAvailable(option) {
  return option.isConnected !== false && option.disabled !== true && option.getAttribute?.("disabled") == null && option.getAttribute?.("aria-disabled") !== "true" && !option.matches?.(":disabled");
}
