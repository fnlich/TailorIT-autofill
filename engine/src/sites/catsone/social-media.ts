import { withSkip, checkpoint, updateCurrentField, cancellableDelay, CancelledError } from "../../fill/methods/cancellation";
export function isCatsoneSocialMediaLabel(label) {
  return /^social media\s*[:*]?$/i.test(label.trim());
}
export function getCatsoneProfileSocialMedia(autofillInfo) {
  const personalInfo = autofillInfo?.personalInfo;
  if (personalInfo && typeof personalInfo === "object") return [...new Set([personalInfo.linkedin_link || personalInfo.linkedin, personalInfo.github_link || personalInfo.github_url, personalInfo.personal_site_link || personalInfo.personal_site].filter(link => typeof link === "string" && !!link.trim()).map(link => link.trim()))].join(", ");
}
export async function fillCatsoneSocialMediaFromProfile(rules, autofillInfo, fillInputTextField, progressTracker) {
  const socialMedia = getCatsoneProfileSocialMedia(autofillInfo);
  for (const rule of rules.filter(rule => isCatsoneSocialMediaLabel(rule.label))) {
    if (socialMedia === undefined) {
      progressTracker.updateMissedProgress(rule.label);
      continue;
    }
    try {
      const isFilled = await withSkip(async () => {
        checkpoint();
        updateCurrentField(rule.label);
        const input = rule.$input;
        const isInputEnabled = () => !!(input?.isConnected && !input.disabled && !input.matches(":disabled") && input.getAttribute("aria-disabled") !== "true");
        if (!isInputEnabled()) return false;
        if (input.value !== socialMedia) {
          if (input.readOnly) return false;
          if (socialMedia === "") {
            input.focus();
            checkpoint();
            if (!isInputEnabled() || input.readOnly) return false;
            const prototype = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
            Object.getOwnPropertyDescriptor(prototype, "value").set.call(input, "");
            input.dispatchEvent(new Event("input", {
              bubbles: true
            }));
            input.dispatchEvent(new Event("change", {
              bubbles: true
            }));
            input.blur();
            await cancellableDelay(100);
          } else if ((await fillInputTextField(input, socialMedia)) === false) return false;
        }
        checkpoint();
        return isInputEnabled() && input.value === socialMedia && input.validity.valid && input.getAttribute("aria-invalid") !== "true";
      });
      if (isFilled && socialMedia) progressTracker.updateFilledProgress(rule.label);else progressTracker.updateMissedProgress(rule.label);
    } catch (error) {
      if (error instanceof CancelledError) throw error;
      progressTracker.updateMissedProgress(rule.label);
    } finally {
      updateCurrentField(null);
    }
  }
}
