import { sendToBackground } from "../../platform/messaging";
import { generateSubmitStatus } from "../../fill/methods/track";
export async function reportOracleFillingProgress(fieldProgress, progressTracker, timing, stopReason = "completed") {
  const startUrl = window.location.href;
  const verificationResult = fieldProgress ? await fieldProgress.flush() : {
    verificationStatus: "unconfirmed",
    pendingVerificationCount: 0
  };
  if (verificationResult.verificationStatus === "cancelled" || fieldProgress && !fieldProgress.isCurrent() || window.location.href !== startUrl) return {
    ...verificationResult,
    verificationStatus: "cancelled"
  };
  const submitStatus = {
    ...generateSubmitStatus("filling", progressTracker, timing),
    oracleProgress: {
      stopReason,
      ...verificationResult
    }
  };
  sendToBackground({
    name: "saveSubmitStatus",
    body: {
      status: "filling",
      submitStatus
    }
  }).catch(() => console.warn("[OracleCloud] progress report upload failed"));
  return verificationResult;
}
