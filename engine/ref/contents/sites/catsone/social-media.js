var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isCatsoneSocialMediaLabel", () => isCatsoneSocialMediaLabel),
  parcelHelpers.export(
    exports,
    "getCatsoneProfileSocialMedia",
    () => getCatsoneProfileSocialMedia
  ),
  parcelHelpers.export(
    exports,
    "fillCatsoneSocialMediaFromProfile",
    () => fillCatsoneSocialMediaFromProfile
  );
var _cancellation = require("~contents/methods/cancellation");
function isCatsoneSocialMediaLabel(label) {
  return /^social media\s*[:*]?$/i.test(label.trim())
}
function getCatsoneProfileSocialMedia(autofillInfo) {
  let personalInfo = autofillInfo?.personalInfo;
  if (personalInfo && "object" == typeof personalInfo)
    return [
      ...new Set([
          personalInfo.linkedin_link || personalInfo.linkedin,
          personalInfo.github_link || personalInfo.github_url,
          personalInfo.personal_site_link || personalInfo.personal_site
        ].filter(link => "string" == typeof link && !!link.trim())
        .map(link => link.trim()))
    ].join(", ")
}
async function fillCatsoneSocialMediaFromProfile(rules, autofillInfo, fillInputTextField, progressTracker) {
  let socialMedia = getCatsoneProfileSocialMedia(autofillInfo);
  for (let rule of rules.filter(rule => isCatsoneSocialMediaLabel(rule.label))) {
    if (undefined === socialMedia) {
      progressTracker.updateMissedProgress(rule.label);
      continue
    }
    try {
      let isFilled = await (0, _cancellation.withSkip)(async() => {
        (0, _cancellation.checkpoint)(),
          (0, _cancellation.updateCurrentField)(rule.label);
        let input = rule.$input,
          isInputEnabled = () => !!(input?.isConnected && !input.disabled && !input.matches(":disabled") && "true" !== input.getAttribute("aria-disabled"));
        if (!isInputEnabled()) return false;
        if (input.value !== socialMedia) {
          if (input.readOnly) return false;
          if ("" === socialMedia) {
            if (input.focus(),
              (0, _cancellation.checkpoint)(),
              !isInputEnabled() || input.readOnly) return false;
            let prototype = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
            Object.getOwnPropertyDescriptor(prototype, "value").set.call(input, ""),
              input.dispatchEvent(new Event("input", { bubbles: true })),
              input.dispatchEvent(new Event("change", { bubbles: true })),
              input.blur(),
              await (0, _cancellation.cancellableDelay)(100)
          } else if (await fillInputTextField(input, socialMedia) === false) return false
        }
        return (0, _cancellation.checkpoint)(),
          isInputEnabled() && input.value === socialMedia && input.validity.valid && "true" !== input.getAttribute("aria-invalid")
      });
      isFilled && socialMedia
        ? progressTracker.updateFilledProgress(rule.label)
        : progressTracker.updateMissedProgress(rule.label)
    } catch (error) {
      if (error instanceof _cancellation.CancelledError) throw error;
      progressTracker.updateMissedProgress(rule.label)
    } finally {
      (0, _cancellation.updateCurrentField)(null)
    }
  }
}
