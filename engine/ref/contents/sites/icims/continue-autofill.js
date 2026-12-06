var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isIcimsPacketContinuationParent",
    () => isIcimsPacketContinuationParent
  ),
  parcelHelpers.export(exports, "isIcimsAutofillContinue", () => isIcimsAutofillContinue),
  parcelHelpers.export(
    exports,
    "getIcimsContinuationSignature",
    () => getIcimsContinuationSignature
  ),
  parcelHelpers.export(exports, "hasIcimsForwardStep", () => hasIcimsForwardStep),
  parcelHelpers.export(exports, "bindIcimsContinueAutofill", () => bindIcimsContinueAutofill);
var _navigationControls = require("./navigation-controls"),
  _jobDetailContinuation = require("./job-detail-continuation"),
  _finalSubmission = require("./final-submission"),
  _icimsNativePage = require("~core/icims-native-page");
function isIcimsPacketContinuationParent(doc) {
  let formFrames = Array.from(doc.querySelectorAll("iframe#icims_formFrame"));
  return 1 === formFrames.length
    && formFrames[0].isConnected
    && !!formFrames[0].contentWindow
    && (0, _icimsNativePage.isIcimsNativeApplicationPage)(doc.URL, doc)
}
function isIcimsAutofillContinue(controlLabel, stepText) {
  return /^(continue|save (?:and|&) continue|next)$/.test(controlLabel.trim().replace(/\s+/g, " ").toLowerCase())
    && !/review|submit|complete|confirmation|finish/i.test(stepText)
}
function getIcimsContinuationSignature(doc) {
  let stepText = doc.querySelector(".iCIMS_PageStepText")?.textContent?.trim() || "";
  if (/review|submit|complete|confirmation|finish/i.test(stepText)) return null;
  let forms = Array.from(doc.querySelectorAll("form")),
    primaryForm = forms.find(form => "enterEmailForm" === form.id || "iCIMS_MainForm" === form.id || "profileForm" === form.id);
  return JSON.stringify([
    stepText,
    (primaryForm ? [primaryForm] : forms).map(form => [
      form.id,
      Array.from(form.querySelectorAll("input:not([type=hidden]),select,textarea"))
        .map(control => [
          control.tagName,
          control.getAttribute("id"),
          control.getAttribute("name"),
          control.getAttribute("type")
        ])
    ])
  ])
}
function hasIcimsForwardStep(doc) {
  let stepText = doc.querySelector(".iCIMS_PageStepText")?.textContent || "";
  if (/review|submit|complete|confirmation|finish/i.test(stepText)) return false;
  let stepCounterMatch = stepText.match(/\(\s*(\d+)\s*\/\s*(\d+)\s*\)/);
  if (stepCounterMatch && Number(stepCounterMatch[1]) < Number(stepCounterMatch[2])) return true;
  let stepItems = Array.from(doc.querySelectorAll('li[id^="Step_"]')),
    currentStepIndex = stepItems.findIndex(stepItem => stepItem.classList.contains("iCIMS_Steps_Current")
      || /current step/i.test(stepItem.getAttribute("title") || "")
      || /current step/i.test(stepItem.querySelector(".iCIMS_Steps_Content")?.getAttribute("title") || ""));
  return currentStepIndex >= 0 && currentStepIndex < stepItems.length - 1
}
function bindIcimsContinueAutofill(doc, isAutofillActive, onContinue, onPageChange) {
  let sawNonForwardClick = false,
    isArmed = false,
    baselineSignature = null,
    baselineStepText = "",
    baselineForms = [],
    baselinePathname = "",
    captureBaseline = () => {
      sawNonForwardClick = false,
        isArmed = true,
        baselineSignature = getIcimsContinuationSignature(doc),
        baselineStepText = doc.querySelector(".iCIMS_PageStepText")?.textContent || "",
        baselineForms = Array.from(doc.querySelectorAll("form")),
        baselinePathname = doc.defaultView?.location.pathname || ""
    },
    triggerContinue = () => {
      captureBaseline(), onContinue()
    },
    isForwardForm = form => !!form?.matches?.("form")
      && !!form.querySelector("input:not([type=hidden]):not([type=submit]):not([type=button]),select,textarea")
      && hasIcimsForwardStep(doc),
    handleNavigationIntent = (target, submittedForm) => {
      if (!isAutofillActive()) return;
      let control = target?.closest?.("button,input[type=submit],input[type=button],a[role=button]");
      if (!control) {
        isForwardForm(submittedForm || null) && triggerContinue();
        return
      }
      if (control.disabled || "true" === control.getAttribute("aria-disabled")) return;
      let controlLabel = ("INPUT" === control.tagName ? control.value : control.textContent || control.getAttribute("aria-label") || "").trim(),
        stepText = doc.querySelector(".iCIMS_PageStepText")?.textContent || "";
      if ((0, _navigationControls.isIcimsNonForwardControl)(control)
        || !(0, _navigationControls.hasIcimsForwardControlIntent)(control)) {
        sawNonForwardClick = true;
        return
      }
      sawNonForwardClick = false;
      let controlForm = control.form || control.closest("form"),
        isSubmitControl = "INPUT" === control.tagName ? "submit" === control.type : "BUTTON" === control.tagName && "submit" === control.type,
        isForwardSubmit = isSubmitControl && (0, _navigationControls.hasIcimsForwardControlIntent)(control) && isForwardForm(controlForm),
        submitStepPatterns = {
          eeop_form_submit_i: /^eeo\b/i,
          quesp_form_submit_i: /^(?:job specific|candidate) questions$/i,
          cp_form_submit_i: /^candidate profile$/i
        },
        isStepSubmit = !doc.querySelector('li[id^="Step_"]')
          && "submit" === controlLabel.toLowerCase()
          && !/review|submit|complete|confirmation|finish/i.test(stepText)
          && !!submitStepPatterns[control.id]?.test(stepText.trim()),
        navigationAction = !stepText.trim() && doc.defaultView?.location.href ? (0, _finalSubmission.getIcimsNavigationAction)(doc) : null,
        isNavigationSubmit = !!navigationAction
          && !navigationAction.final
          && !!navigationAction.element
          && isSubmitControl
          && (navigationAction.element === control
            || navigationAction.element.form === controlForm
              && navigationAction.element.name === control.name
              && navigationAction.element.value === control.value);
      (isIcimsAutofillContinue(controlLabel, stepText) || isForwardSubmit || isStepSubmit || isNavigationSubmit)
        && triggerContinue()
    };
  if (doc.addEventListener("click", event => handleNavigationIntent(event.target), true),
    doc.addEventListener(
      "submit",
      event => handleNavigationIntent(event.submitter, event.target),
      true
    ),
    doc.addEventListener(
      "formdata",
      event => {
        isArmed && !sawNonForwardClick && isAutofillActive() && isForwardForm(event.target) && triggerContinue()
      },
      true
    ),
    doc.addEventListener(
      "keydown",
      event => {
        let keyboardEvent = event, target = event.target;
        !("Enter" !== keyboardEvent.key
            || keyboardEvent.isComposing
            || target?.tagName === "TEXTAREA"
            || target?.isContentEditable)
          && isAutofillActive()
          && isForwardForm(target?.closest?.("form") || null)
          && triggerContinue()
      },
      true
    ),
    onPageChange && doc.defaultView) {
    let debounceTimer;
    new doc.defaultView.MutationObserver(() => {
        baselineSignature
          && isAutofillActive()
          && (clearTimeout(debounceTimer),
            debounceTimer = setTimeout(
              () => {
                let signature = getIcimsContinuationSignature(doc),
                  stepText = doc.querySelector(".iCIMS_PageStepText")?.textContent || "",
                  forms = Array.from(doc.querySelectorAll("form")),
                  hasPageChanged = stepText !== baselineStepText
                    || doc.defaultView?.location.pathname !== baselinePathname
                    || forms.some(form => !baselineForms.includes(form));
                hasPageChanged
                  && signature
                  && signature !== baselineSignature
                  && (doc.defaultView?.location.pathname !== baselinePathname
                    || !(0, _jobDetailContinuation.isIcimsSameContinuationStep)(baselineSignature, signature))
                  && (doc.querySelector("form input,form select,form textarea") || isIcimsPacketContinuationParent(doc))
                  && (baselineSignature = null, onPageChange())
              },
              150
            ))
      })
      .observe(
        doc.documentElement,
        { childList: true, subtree: true, characterData: true }
      )
  }
  return captureBaseline
}
