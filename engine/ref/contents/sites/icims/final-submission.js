var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "ICIMS_SUBMIT_REQUEST_EVENT", () => ICIMS_SUBMIT_REQUEST_EVENT),
  parcelHelpers.export(exports, "getIcimsJobRoute", () => getIcimsJobRoute),
  parcelHelpers.export(exports, "hasIcimsAssessmentTail", () => hasIcimsAssessmentTail),
  parcelHelpers.export(
    exports,
    "getIcimsWizardNavigationState",
    () => getIcimsWizardNavigationState
  ),
  parcelHelpers.export(exports, "isIcimsFormsUrl", () => isIcimsFormsUrl),
  parcelHelpers.export(
    exports,
    "findIcimsStandaloneFormFrame",
    () => findIcimsStandaloneFormFrame
  ),
  parcelHelpers.export(exports, "findIcimsPacketLeafFrame", () => findIcimsPacketLeafFrame),
  parcelHelpers.export(exports, "findIcimsLeafSubmitButton", () => findIcimsLeafSubmitButton),
  parcelHelpers.export(exports, "findIcimsFinalSubmitButton", () => findIcimsFinalSubmitButton),
  parcelHelpers.export(
    exports,
    "getIcimsStandaloneProfileButton",
    () => getIcimsStandaloneProfileButton
  ),
  parcelHelpers.export(
    exports,
    "classifyIcimsFinalSubmission",
    () => classifyIcimsFinalSubmission
  ),
  parcelHelpers.export(exports, "getIcimsNavigationAction", () => getIcimsNavigationAction),
  parcelHelpers.export(
    exports,
    "getIcimsNavigationDisplayAction",
    () => getIcimsNavigationDisplayAction
  ),
  parcelHelpers.export(exports, "hasIcimsFormNavigation", () => hasIcimsFormNavigation),
  parcelHelpers.export(exports, "hasIcimsProfileNavigation", () => hasIcimsProfileNavigation);
var _navigationControls = require("./navigation-controls"),
  _icimsSubmitRequest = require("~core/icims-submit-request"),
  _icimsSubmissionAttribution = require("~core/icims-submission-attribution");
let ICIMS_SUBMIT_REQUEST_EVENT = "tailorit:icims:submit-request";
function getIcimsJobRoute(href) {
  try {
    let url = new URL(href);
    if ("https:" !== url.protocol || url.port || url.username || url.password || !/^[a-z0-9-]+\.icims\.com$/.test(url.hostname))
      return null;
    let pathMatch = url.pathname.match(/^(\/jobs\/([1-9]\d*)\/[^/]+)\/([a-z-]+)$/);
    return pathMatch ? { url: url, base: pathMatch[1], jobId: pathMatch[2], step: pathMatch[3] } : null
  } catch {
    return null
  }
}
function isElementVisible(element) {
  if (!element.isConnected || element.closest("[hidden], [inert], .iCIMS_NoDisplay")) return false;
  let view = element.ownerDocument.defaultView;
  if (!view) return false;
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) {
    let style = view.getComputedStyle(ancestor);
    if ("none" === style.display || "hidden" === style.visibility || "collapse" === style.visibility || "0" === style.opacity)
      return false
  }
  return element.getClientRects().length > 0
}
function findSubmitControls(doc, allowContinueLabel = false, includeDisabled = false) {
  let route = getIcimsJobRoute(doc.defaultView?.location.href || "");
  return Array.from(doc.querySelectorAll('form#profileForm input#eeop_form_submit_i[type="submit"], form#questions input#quesp_form_submit_i[type="submit"], form.iCIMS_FormMainStyle input[type="submit"], form.iCIMS_FormMainStyle button[type="submit"]'))
    .filter(control => {
      let form = control.closest("form"),
        controlText = ("INPUT" === control.tagName ? control.value : control.textContent)?.replace(/\s+/g, " ").trim() ?? "";
      return !(0, _navigationControls.isIcimsNonForwardControl)(control)
        && ((0, _icimsSubmissionAttribution.ICIMS_APPLICATION_SUBMIT_TEXT).test(controlText)
          || allowContinueLabel && "icims_submit" === control.getAttribute("name") && /^(?:Next|Continue)$/i.test(controlText))
        && isElementVisible(control)
        && (includeDisabled || !control.matches(':disabled, [aria-disabled="true"]'))
        && !!form
        && (route?.step === "eeo"
          ? "profileForm" === form.id
          : route?.step === "questions" ? "questions" === form.id : form.matches(".iCIMS_FormMainStyle"))
    })
}
function resolveUniqueSubmitControl(controls) {
  if (1 === controls.length) return controls[0];
  if (!controls.length) return null;
  let firstControl = controls[0],
    overrideAttributes = ["onclick", "form", "formaction", "formmethod", "formtarget", "formenctype", "formnovalidate"];
  return "INPUT" === firstControl.tagName
    && "submit" === firstControl.type
    && firstControl.form
    && firstControl.name.trim()
    && controls.every(control => {
      let input = control;
      return "INPUT" === input.tagName
        && "submit" === input.type
        && input.ownerDocument === firstControl.ownerDocument
        && input.form === firstControl.form
        && input.closest("form") === firstControl.form
        && input.name === firstControl.name
        && input.value === firstControl.value
        && null === input.onclick
        && !overrideAttributes.some(attribute => input.hasAttribute(attribute))
    })
    ? firstControl
    : null
}
function getWizardSteps(doc) {
  let steps = Array.from(doc.querySelectorAll('li[id^="Step_"]')),
    currentSteps = steps.filter(step => step.classList.contains("iCIMS_Steps_Current")
      || /current step/i.test(step.getAttribute("title") || "")
      || /current step/i.test(step.querySelector(".iCIMS_Steps_Content")?.getAttribute("title") || ""));
  return {
    steps: steps,
    current: 1 === currentSteps.length ? steps.indexOf(currentSteps[0]) : -1
  }
}
function parseStepText(step) {
  let stepText = step.textContent?.replace(/\s+/g, " ").trim() || "",
    stepMatch = stepText.match(/^Step (\d+) of (\d+)\. (.+?)\s*\((?:Current|Completed|Incomplete) Step\)$/i);
  return stepMatch ? {
    position: Number(stepMatch[1]),
    total: Number(stepMatch[2]),
    label: stepMatch[3].trim()
  } : null
}
function isAssessmentStep(step) {
  return "Step_assessmentsStep" === step.id || /\bAssessments\b/i.test(step.textContent || "")
}
function areStepsSequential(steps) {
  return steps.every((step, index) => {
    let parsedStep = parseStepText(step);
    return parsedStep?.position === index + 1 && parsedStep.total === steps.length
  })
}
function stepMatchesRoute(step, routeStep) {
  let routeStepsByStepId = {
    Step_basicProfileStep: ["candidate", "profile"],
    Step_profileStep: ["candidate", "profile"],
    Step_personQuestionsStep: ["questions"],
    Step_jobQuestionsStep: ["questions"],
    Step_eeoStep: ["eeo"],
    Step_personFormsStep: ["form"],
    Step_perJobSubmittalFormsStep: ["form"],
    Step_perPortalSubmittalFormsStep: ["form"]
  };
  return !!routeStepsByStepId[step.id] && (!routeStep || routeStepsByStepId[step.id].includes(routeStep))
}
function hasIcimsAssessmentTail(doc) {
  let{ steps: steps, current: currentIndex } = getWizardSteps(doc),
    route = getIcimsJobRoute(doc.defaultView?.location.href || "");
  return !!route
    && currentIndex >= 0
    && currentIndex < steps.length - 1
    && stepMatchesRoute(steps[currentIndex], route.step)
    && areStepsSequential(steps)
    && steps.slice(currentIndex + 1)
      .every(step => "Step_assessmentsStep" === step.id
        && /^(?:assessments|digital interview|questionnaire)$/i.test(parseStepText(step)?.label || ""))
}
function getIcimsWizardNavigationState(doc) {
  let{ steps: steps, current: currentIndex } = getWizardSteps(doc);
  if (!steps.length || currentIndex < 0 || isAssessmentStep(steps[currentIndex])) return null;
  if (currentIndex < steps.length - 1 && !hasIcimsAssessmentTail(doc)) {
    let remainingSteps = steps.slice(currentIndex + 1);
    return !remainingSteps.some(isAssessmentStep)
      || areStepsSequential(steps) && remainingSteps.some(step => stepMatchesRoute(step))
      ? "continue"
      : null
  }
  let pageStepText = doc.querySelector(".iCIMS_PageStepText")?.textContent?.replace(/\s+/g, " ").trim() ?? "",
    progressMatches = Array.from(pageStepText.matchAll(/\(\s*(\d+)\s*\/\s*(\d+)\s*\)/g));
  if (progressMatches.length > 1) return null;
  if (1 === progressMatches.length) {
    let position = Number(progressMatches[0][1]),
      total = Number(progressMatches[0][2]);
    return !Number.isSafeInteger(position) || !Number.isSafeInteger(total) || position < 1 || total < 1 || position > total
      ? null
      : position < total ? "continue" : "final"
  }
  let route = getIcimsJobRoute(doc.defaultView?.location.href || "");
  if (route?.step === "form"
    && (currentIndex === steps.length - 1 || hasIcimsAssessmentTail(doc))
    && stepMatchesRoute(steps[currentIndex], "form")
    && areStepsSequential(steps)
    && pageStepText === parseStepText(steps[currentIndex])?.label
    && 1 === route.url.searchParams.getAll("form").length
    && route.url.searchParams.get("form")
    && 1 === route.url.searchParams.getAll("step").length
    && /^[1-9]\d*$/.test(route.url.searchParams.get("step") || "")
    && route.url.searchParams.getAll("isPacket").length <= 1
    && (!route.url.searchParams.has("isPacket") || /^(1|true)$/.test(route.url.searchParams.get("isPacket") || ""))) {
    let leafFrames = Array.from(doc.querySelectorAll("iframe[src]"))
      .filter(frame => isElementVisible(frame) && (0, _icimsSubmitRequest.isIcimsPacketLeaf)(route.url.href, frame.src));
    if (1 === leafFrames.length && "icims_formFrame" === leafFrames[0].id) {
      let frameUrl = new URL(leafFrames[0].src);
      if (1 === frameUrl.searchParams.getAll("form").length
        && frameUrl.searchParams.get("form") === route.url.searchParams.get("form")
        && 1 === frameUrl.searchParams.getAll("step").length
        && frameUrl.searchParams.get("step") === route.url.searchParams.get("step")
        && frameUrl.searchParams.getAll("isPacket").length <= 1
        && frameUrl.searchParams.get("isPacket") === route.url.searchParams.get("isPacket"))
        return "final"
    }
  }
  return getIcimsJobRoute(doc.defaultView?.location.href || "")?.step === "form"
    || /\bforms?\b|\bpacket\b|\([^)]*\/[^)]*\)/i.test(pageStepText)
    ? null
    : "final"
}
function isIcimsFormsUrl(url, parentUrl) {
  try {
    return (0, _icimsSubmitRequest.isIcimsPacketLeaf)(parentUrl, url) && new URL(url).origin === new URL(parentUrl).origin
  } catch {
    return false
  }
}
function findIcimsStandaloneFormFrame(doc) {
  let route = getIcimsJobRoute(doc.defaultView?.location.href || "");
  if (route?.step !== "form" || doc.querySelector('li[id^="Step_"]')) return null;
  let routeParams = route.url.searchParams;
  if (1 !== routeParams.getAll("form").length
    || !routeParams.get("form")
    || 1 !== routeParams.getAll("step").length
    || !/^[1-9]\d*$/.test(routeParams.get("step") || "")
    || routeParams.getAll("isPacket").length > 1
    || routeParams.has("isPacket") && !/^(1|true)$/.test(routeParams.get("isPacket") || ""))
    return null;
  let leafFrames = Array.from(doc.querySelectorAll("iframe[src]"))
    .filter(frame => isElementVisible(frame) && (0, _icimsSubmitRequest.isIcimsPacketLeaf)(route.url.href, frame.src));
  if (1 !== leafFrames.length || "icims_formFrame" !== leafFrames[0].id || findSubmitControls(doc).length) return null;
  let frameParams = new URL(leafFrames[0].src).searchParams;
  return ["form", "step"].some(paramName => 1 !== frameParams.getAll(paramName).length || frameParams.get(paramName) !== routeParams.get(paramName))
    || frameParams.getAll("isPacket").length > 1
    || frameParams.get("isPacket") !== routeParams.get("isPacket")
    ? null
    : leafFrames[0]
}
function findIcimsPacketLeafFrame(doc) {
  let standaloneFrame = findIcimsStandaloneFormFrame(doc);
  if (standaloneFrame) return standaloneFrame;
  let href = doc.defaultView?.location.href || "";
  if (getIcimsJobRoute(href)?.step !== "form"
    || "final" !== getIcimsWizardNavigationState(doc)
    || 0 !== findSubmitControls(doc).length) return null;
  let leafFrames = Array.from(doc.querySelectorAll("iframe[src]"))
    .filter(frame => isElementVisible(frame) && (0, _icimsSubmitRequest.isIcimsPacketLeaf)(href, frame.src));
  return 1 === leafFrames.length ? leafFrames[0] : null
}
function findIcimsLeafSubmitButton(doc) {
  try {
    let url = new URL(doc.defaultView?.location.href || "");
    if (!(0, _icimsSubmitRequest.isIcimsPacketDocumentUrl)(url.href)) return null;
    let stepItems = doc.querySelectorAll('li[id^="Step_"]');
    if (stepItems.length && "final" !== getIcimsWizardNavigationState(doc)) return null;
    let controls = findSubmitControls(doc, true);
    return resolveUniqueSubmitControl(controls)
  } catch {
    return null
  }
}
function findIcimsFinalSubmitButton(doc) {
  return findFinalSubmitControl(doc, false)
}
function findFinalSubmitControl(doc, includeDisabled) {
  let route = getIcimsJobRoute(doc.defaultView?.location.href || "");
  if (!route || !["eeo", "questions", "form"].includes(route.step) || "final" !== getIcimsWizardNavigationState(doc)) return null;
  let controls = findSubmitControls(doc, false, includeDisabled);
  if ("form" === route.step) {
    let leafFrames = Array.from(doc.querySelectorAll("iframe[src]"))
      .filter(frame => isElementVisible(frame) && (0, _icimsSubmitRequest.isIcimsPacketLeaf)(route.url.href, frame.src));
    if (leafFrames.length > 1 || controls.length > 0 && leafFrames.length > 0) return null;
    for (let leafFrame of leafFrames)
      if (isIcimsFormsUrl(leafFrame.src, route.url.href))
        try {
          let frameDocument = leafFrame.contentDocument;
          if (!frameDocument
            || !leafFrame.contentWindow
            || frameDocument.defaultView !== leafFrame.contentWindow
            || frameDocument.URL !== leafFrame.src
            || frameDocument.querySelectorAll('li[id^="Step_"]').length > 0
              && "final" !== getIcimsWizardNavigationState(frameDocument))
            continue;
          controls.push(...findSubmitControls(frameDocument, false, includeDisabled))
        } catch {}
  }
  return resolveUniqueSubmitControl(controls)
}
function hasSubmittedConfirmation(doc) {
  let hasSuccessMessage = Array.from(doc.querySelectorAll(".iCIMS_JobContent > .iCIMS_Message.iCIMS_SuccessMessage.iCIMS_GenericMessage"))
      .some(message => isElementVisible(message)
        && /^(?:Your (?:application|resume) was submitted successfully\.(?:\s|$)|Thank you for submitting your application to [^.!?\n]+[.!](?:\s|$))/.test(message.innerText?.trim() || "")),
    hasAlreadyAppliedMessage = Array.from(doc.querySelectorAll(".iCIMS_SystemMessage"))
      .some(message => isElementVisible(message)
        && /^You (?:are currently submitted to|have already applied to) this job\./.test(message.innerText?.trim() || ""));
  return hasSuccessMessage && hasAlreadyAppliedMessage
}
function getIcimsStandaloneProfileButton(doc) {
  return findStandaloneProfileButton(doc, false)
}
function findStandaloneProfileButton(doc, includeDisabled) {
  let route = getIcimsJobRoute(doc.defaultView?.location.href || "");
  return !route || !["candidate", "profile"].includes(route.step) || doc.querySelector('li[id^="Step_"]')
    ? null
    : findProfileSubmitButton(doc, includeDisabled)
}
function findProfileSubmitButton(doc, includeDisabled = false) {
  let buttons = Array.from(doc.querySelectorAll('form#profileForm input#cp_form_submit_i[type="submit"]'))
    .filter(button => !(0, _navigationControls.isIcimsNonForwardControl)(button)
      && "Submit Profile" === button.value.trim()
      && isElementVisible(button)
      && (includeDisabled || !button.matches(':disabled, [aria-disabled="true"]')));
  return 1 === buttons.length ? buttons[0] : null
}
function findWizardProfileSubmitButton(doc, includeDisabled = false) {
  let route = getIcimsJobRoute(doc.defaultView?.location.href || "");
  if (!route || !["candidate", "profile"].includes(route.step)) return null;
  let{ steps: steps, current: currentIndex } = getWizardSteps(doc),
    isSingleProfileStep = 1 === steps.length
      && 0 === currentIndex
      && stepMatchesRoute(steps[0], route.step)
      && areStepsSequential(steps)
      && doc.querySelector(".iCIMS_PageStepText")?.textContent?.trim() === parseStepText(steps[0])?.label;
  return (isSingleProfileStep || hasIcimsAssessmentTail(doc)) && "final" === getIcimsWizardNavigationState(doc)
    ? findProfileSubmitButton(doc, includeDisabled)
    : null
}
function classifyIcimsFinalSubmission(doc, href = doc.defaultView?.location.href || "") {
  return classifySubmission(doc, href, false)
}
function classifySubmission(doc, href, includeDisabled) {
  let route = getIcimsJobRoute(href);
  if (!route) return null;
  if ("job" === route.step) return hasSubmittedConfirmation(doc) ? "submitted" : null;
  if (findStandaloneProfileButton(doc, includeDisabled)) return "continue";
  if (findWizardProfileSubmitButton(doc, includeDisabled) || findIcimsStandaloneFormFrame(doc)) return "submit";
  let navigationState = getIcimsWizardNavigationState(doc);
  return "continue" === navigationState
    ? "continue"
    : "final" === navigationState && (findFinalSubmitControl(doc, includeDisabled) || findIcimsPacketLeafFrame(doc))
      ? "submit"
      : null
}
function getIcimsNavigationAction(doc) {
  return resolveNavigationAction(doc, false)
}
function getIcimsNavigationDisplayAction(doc) {
  return resolveNavigationAction(doc, true)
}
function resolveNavigationAction(doc, includeDisabled) {
  let route = getIcimsJobRoute(doc.defaultView?.location.href || "");
  if (!route) return null;
  if ("login" === route.step) {
    let emailSubmitButtons = Array.from(doc.querySelectorAll('form#enterEmailForm input#enterEmailSubmitButton[type="submit"], form#enterEmailForm button#enterEmailSubmitButton[type="submit"]'))
      .filter(button => isElementVisible(button) && (includeDisabled || !button.matches(':disabled, [aria-disabled="true"]')));
    return 1 === emailSubmitButtons.length ? { type: "continue", element: emailSubmitButtons[0], final: false } : null
  }
  let profileSubmitButton = findWizardProfileSubmitButton(doc, includeDisabled);
  if (profileSubmitButton) return {
    type: "submit",
    label: profileSubmitButton.value,
    element: profileSubmitButton,
    final: false
  };
  if (!doc.querySelector('li[id^="Step_"]')) {
    let standaloneProfileButton = findStandaloneProfileButton(doc, includeDisabled);
    if (standaloneProfileButton) return {
      type: "continue",
      label: standaloneProfileButton.value,
      element: standaloneProfileButton,
      final: false
    };
    let standaloneFrame = findIcimsStandaloneFormFrame(doc);
    if (standaloneFrame) return { type: "submit", label: "Submit", frame: standaloneFrame, final: false };
    if (["questions", "eeo", "form"].includes(route.step)) {
      let controls = findSubmitControls(doc, false, includeDisabled),
        hasLeafFrame = "form" === route.step
          && Array.from(doc.querySelectorAll("iframe[src]"))
            .some(frame => isElementVisible(frame) && (0, _icimsSubmitRequest.isIcimsPacketLeaf)(route.url.href, frame.src)),
        submitControl = hasLeafFrame ? null : resolveUniqueSubmitControl(controls);
      if (submitControl) return { type: "submit", label: "Submit", element: submitControl, final: false }
    }
  }
  let actionType = classifySubmission(doc, doc.defaultView?.location.href || "", includeDisabled);
  if (!actionType) return null;
  let actionElement = "continue" === actionType
    ? resolveUniqueSubmitControl(Array.from(doc.querySelectorAll('form#profileForm input[type="submit"], form#profileForm button[type="submit"], form#questions input[type="submit"], form#questions button[type="submit"], form#iCIMS_MainForm input[type="submit"], form#iCIMS_MainForm button[type="submit"], form.iCIMS_FormMainStyle input[type="submit"], form.iCIMS_FormMainStyle button[type="submit"]'))
      .filter(control => isElementVisible(control)
        && (0, _navigationControls.hasIcimsForwardControlIntent)(control)
        && (includeDisabled || !control.matches(':disabled, [aria-disabled="true"]'))))
    : "submit" === actionType ? findFinalSubmitControl(doc, includeDisabled) : null;
  return {
    type: actionType,
    ...actionElement ? { element: actionElement } : {},
    final: "submit" === actionType && "final" === getIcimsWizardNavigationState(doc)
  }
}
function hasIcimsFormNavigation(doc) {
  return hasNavigationForSteps(doc, ["form"])
}
function hasIcimsProfileNavigation(doc) {
  return hasNavigationForSteps(doc, ["candidate", "profile"])
}
function hasNavigationForSteps(doc, routeSteps) {
  let docs = [doc];
  for (let frame of Array.from(doc.querySelectorAll("iframe")))
    try {
      frame.contentDocument && docs.push(frame.contentDocument)
    } catch {}
  return docs.some(frameDoc => {
    let step = getIcimsJobRoute(frameDoc.defaultView?.location.href || "")?.step;
    if (!step || !routeSteps.includes(step)) return false;
    let classification = classifyIcimsFinalSubmission(frameDoc);
    return "submit" === classification || "continue" === classification
  })
}
