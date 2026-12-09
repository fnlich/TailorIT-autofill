import { isIcimsNonForwardControl, hasIcimsForwardControlIntent } from "./navigation-controls";
import { isIcimsPacketLeaf, isIcimsPacketDocumentUrl } from "../../core/icims-submit-request";
import { ICIMS_APPLICATION_SUBMIT_TEXT } from "../../core/icims-submission-attribution";
import { ICIMS_SUBMIT_REQUEST_EVENT, OVERRIDE_ATTRIBUTES } from "../../constants/sites/icims";
export { ICIMS_SUBMIT_REQUEST_EVENT };
export function getIcimsJobRoute(href) {
  try {
    const url = new URL(href);
    if (url.protocol !== "https:" || url.port || url.username || url.password || !/^[a-z0-9-]+\.icims\.com$/.test(url.hostname)) return null;
    const pathMatch = url.pathname.match(/^(\/jobs\/([1-9]\d*)\/[^/]+)\/([a-z-]+)$/);
    return pathMatch ? {
      url,
      base: pathMatch[1],
      jobId: pathMatch[2],
      step: pathMatch[3]
    } : null;
  } catch {
    return null;
  }
}
function isElementVisible(element) {
  if (!element.isConnected || element.closest("[hidden], [inert], .iCIMS_NoDisplay")) return false;
  const view = element.ownerDocument.defaultView;
  if (!view) return false;
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) {
    const style = view.getComputedStyle(ancestor);
    if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse" || style.opacity === "0") return false;
  }
  return element.getClientRects().length > 0;
}
function findSubmitControls(doc, allowContinueLabel = false, includeDisabled = false) {
  const route = getIcimsJobRoute(doc.defaultView?.location.href || "");
  return Array.from(doc.querySelectorAll('form#profileForm input#eeop_form_submit_i[type="submit"], form#questions input#quesp_form_submit_i[type="submit"], form.iCIMS_FormMainStyle input[type="submit"], form.iCIMS_FormMainStyle button[type="submit"]')).filter(control => {
    const form = control.closest("form");
    const controlText = (control.tagName === "INPUT" ? control.value : control.textContent)?.replace(/\s+/g, " ").trim() ?? "";
    return !isIcimsNonForwardControl(control) && (ICIMS_APPLICATION_SUBMIT_TEXT.test(controlText) || allowContinueLabel && control.getAttribute("name") === "icims_submit" && /^(?:Next|Continue)$/i.test(controlText)) && isElementVisible(control) && (includeDisabled || !control.matches(':disabled, [aria-disabled="true"]')) && !!form && (route?.step === "eeo" ? form.id === "profileForm" : route?.step === "questions" ? form.id === "questions" : form.matches(".iCIMS_FormMainStyle"));
  });
}
function resolveUniqueSubmitControl(controls) {
  if (controls.length === 1) return controls[0];
  if (!controls.length) return null;
  const firstControl = controls[0];
  return firstControl.tagName === "INPUT" && firstControl.type === "submit" && firstControl.form && firstControl.name.trim() && controls.every(control => {
    const input = control;
    return input.tagName === "INPUT" && input.type === "submit" && input.ownerDocument === firstControl.ownerDocument && input.form === firstControl.form && input.closest("form") === firstControl.form && input.name === firstControl.name && input.value === firstControl.value && input.onclick === null && !OVERRIDE_ATTRIBUTES.some(attribute => input.hasAttribute(attribute));
  }) ? firstControl : null;
}
function getWizardSteps(doc) {
  const steps = Array.from(doc.querySelectorAll('li[id^="Step_"]'));
  const currentSteps = steps.filter(step => step.classList.contains("iCIMS_Steps_Current") || /current step/i.test(step.getAttribute("title") || "") || /current step/i.test(step.querySelector(".iCIMS_Steps_Content")?.getAttribute("title") || ""));
  return {
    steps,
    current: currentSteps.length === 1 ? steps.indexOf(currentSteps[0]) : -1
  };
}
function parseStepText(step) {
  const stepText = step.textContent?.replace(/\s+/g, " ").trim() || "";
  const stepMatch = stepText.match(/^Step (\d+) of (\d+)\. (.+?)\s*\((?:Current|Completed|Incomplete) Step\)$/i);
  return stepMatch ? {
    position: Number(stepMatch[1]),
    total: Number(stepMatch[2]),
    label: stepMatch[3].trim()
  } : null;
}
function isAssessmentStep(step) {
  return step.id === "Step_assessmentsStep" || /\bAssessments\b/i.test(step.textContent || "");
}
function areStepsSequential(steps) {
  return steps.every((step, index) => {
    const parsedStep = parseStepText(step);
    return parsedStep?.position === index + 1 && parsedStep.total === steps.length;
  });
}
function stepMatchesRoute(step, routeStep?) {
  const routeStepsByStepId = {
    Step_basicProfileStep: ["candidate", "profile"],
    Step_profileStep: ["candidate", "profile"],
    Step_personQuestionsStep: ["questions"],
    Step_jobQuestionsStep: ["questions"],
    Step_eeoStep: ["eeo"],
    Step_personFormsStep: ["form"],
    Step_perJobSubmittalFormsStep: ["form"],
    Step_perPortalSubmittalFormsStep: ["form"]
  };
  return !!routeStepsByStepId[step.id] && (!routeStep || routeStepsByStepId[step.id].includes(routeStep));
}
export function hasIcimsAssessmentTail(doc) {
  const {
    steps,
    current: currentIndex
  } = getWizardSteps(doc);
  const route = getIcimsJobRoute(doc.defaultView?.location.href || "");
  return !!route && currentIndex >= 0 && currentIndex < steps.length - 1 && stepMatchesRoute(steps[currentIndex], route.step) && areStepsSequential(steps) && steps.slice(currentIndex + 1).every(step => step.id === "Step_assessmentsStep" && /^(?:assessments|digital interview|questionnaire)$/i.test(parseStepText(step)?.label || ""));
}
export function getIcimsWizardNavigationState(doc) {
  const {
    steps,
    current: currentIndex
  } = getWizardSteps(doc);
  if (!steps.length || currentIndex < 0 || isAssessmentStep(steps[currentIndex])) return null;
  if (currentIndex < steps.length - 1 && !hasIcimsAssessmentTail(doc)) {
    const remainingSteps = steps.slice(currentIndex + 1);
    return !remainingSteps.some(isAssessmentStep) || areStepsSequential(steps) && remainingSteps.some(step => stepMatchesRoute(step)) ? "continue" : null;
  }
  const pageStepText = doc.querySelector(".iCIMS_PageStepText")?.textContent?.replace(/\s+/g, " ").trim() ?? "";
  const progressMatches = Array.from(pageStepText.matchAll(/\(\s*(\d+)\s*\/\s*(\d+)\s*\)/g));
  if (progressMatches.length > 1) return null;
  if (progressMatches.length === 1) {
    const position = Number(progressMatches[0][1]);
    const total = Number(progressMatches[0][2]);
    return !Number.isSafeInteger(position) || !Number.isSafeInteger(total) || position < 1 || total < 1 || position > total ? null : position < total ? "continue" : "final";
  }
  const route = getIcimsJobRoute(doc.defaultView?.location.href || "");
  if (route?.step === "form" && (currentIndex === steps.length - 1 || hasIcimsAssessmentTail(doc)) && stepMatchesRoute(steps[currentIndex], "form") && areStepsSequential(steps) && pageStepText === parseStepText(steps[currentIndex])?.label && route.url.searchParams.getAll("form").length === 1 && route.url.searchParams.get("form") && route.url.searchParams.getAll("step").length === 1 && /^[1-9]\d*$/.test(route.url.searchParams.get("step") || "") && route.url.searchParams.getAll("isPacket").length <= 1 && (!route.url.searchParams.has("isPacket") || /^(1|true)$/.test(route.url.searchParams.get("isPacket") || ""))) {
    const leafFrames = Array.from(doc.querySelectorAll("iframe[src]")).filter(frame => isElementVisible(frame) && isIcimsPacketLeaf(route.url.href, frame.src));
    if (leafFrames.length === 1 && leafFrames[0].id === "icims_formFrame") {
      const frameUrl = new URL(leafFrames[0].src);
      if (frameUrl.searchParams.getAll("form").length === 1 && frameUrl.searchParams.get("form") === route.url.searchParams.get("form") && frameUrl.searchParams.getAll("step").length === 1 && frameUrl.searchParams.get("step") === route.url.searchParams.get("step") && frameUrl.searchParams.getAll("isPacket").length <= 1 && frameUrl.searchParams.get("isPacket") === route.url.searchParams.get("isPacket")) return "final";
    }
  }
  return getIcimsJobRoute(doc.defaultView?.location.href || "")?.step === "form" || /\bforms?\b|\bpacket\b|\([^)]*\/[^)]*\)/i.test(pageStepText) ? null : "final";
}
export function isIcimsFormsUrl(url, parentUrl) {
  try {
    return isIcimsPacketLeaf(parentUrl, url) && new URL(url).origin === new URL(parentUrl).origin;
  } catch {
    return false;
  }
}
export function findIcimsStandaloneFormFrame(doc) {
  const route = getIcimsJobRoute(doc.defaultView?.location.href || "");
  if (route?.step !== "form" || doc.querySelector('li[id^="Step_"]')) return null;
  const routeParams = route.url.searchParams;
  if (routeParams.getAll("form").length !== 1 || !routeParams.get("form") || routeParams.getAll("step").length !== 1 || !/^[1-9]\d*$/.test(routeParams.get("step") || "") || routeParams.getAll("isPacket").length > 1 || routeParams.has("isPacket") && !/^(1|true)$/.test(routeParams.get("isPacket") || "")) return null;
  const leafFrames = Array.from(doc.querySelectorAll("iframe[src]")).filter(frame => isElementVisible(frame) && isIcimsPacketLeaf(route.url.href, frame.src));
  if (leafFrames.length !== 1 || leafFrames[0].id !== "icims_formFrame" || findSubmitControls(doc).length) return null;
  const frameParams = new URL(leafFrames[0].src).searchParams;
  return ["form", "step"].some(paramName => frameParams.getAll(paramName).length !== 1 || frameParams.get(paramName) !== routeParams.get(paramName)) || frameParams.getAll("isPacket").length > 1 || frameParams.get("isPacket") !== routeParams.get("isPacket") ? null : leafFrames[0];
}
export function findIcimsPacketLeafFrame(doc) {
  const standaloneFrame = findIcimsStandaloneFormFrame(doc);
  if (standaloneFrame) return standaloneFrame;
  const href = doc.defaultView?.location.href || "";
  if (getIcimsJobRoute(href)?.step !== "form" || getIcimsWizardNavigationState(doc) !== "final" || findSubmitControls(doc).length !== 0) return null;
  const leafFrames = Array.from(doc.querySelectorAll("iframe[src]")).filter(frame => isElementVisible(frame) && isIcimsPacketLeaf(href, frame.src));
  return leafFrames.length === 1 ? leafFrames[0] : null;
}
export function findIcimsLeafSubmitButton(doc) {
  try {
    const url = new URL(doc.defaultView?.location.href || "");
    if (!isIcimsPacketDocumentUrl(url.href)) return null;
    const stepItems = doc.querySelectorAll('li[id^="Step_"]');
    if (stepItems.length && getIcimsWizardNavigationState(doc) !== "final") return null;
    const controls = findSubmitControls(doc, true);
    return resolveUniqueSubmitControl(controls);
  } catch {
    return null;
  }
}
export function findIcimsFinalSubmitButton(doc) {
  return findFinalSubmitControl(doc, false);
}
function findFinalSubmitControl(doc, includeDisabled) {
  const route = getIcimsJobRoute(doc.defaultView?.location.href || "");
  if (!route || !["eeo", "questions", "form"].includes(route.step) || getIcimsWizardNavigationState(doc) !== "final") return null;
  const controls = findSubmitControls(doc, false, includeDisabled);
  if (route.step === "form") {
    const leafFrames = Array.from(doc.querySelectorAll("iframe[src]")).filter(frame => isElementVisible(frame) && isIcimsPacketLeaf(route.url.href, frame.src));
    if (leafFrames.length > 1 || controls.length > 0 && leafFrames.length > 0) return null;
    for (const leafFrame of leafFrames) if (isIcimsFormsUrl(leafFrame.src, route.url.href)) try {
      const frameDocument = leafFrame.contentDocument;
      if (!frameDocument || !leafFrame.contentWindow || frameDocument.defaultView !== leafFrame.contentWindow || frameDocument.URL !== leafFrame.src || frameDocument.querySelectorAll('li[id^="Step_"]').length > 0 && getIcimsWizardNavigationState(frameDocument) !== "final") continue;
      controls.push(...findSubmitControls(frameDocument, false, includeDisabled));
    } catch {}
  }
  return resolveUniqueSubmitControl(controls);
}
function hasSubmittedConfirmation(doc) {
  const hasSuccessMessage = Array.from(doc.querySelectorAll(".iCIMS_JobContent > .iCIMS_Message.iCIMS_SuccessMessage.iCIMS_GenericMessage")).some(message => isElementVisible(message) && /^(?:Your (?:application|resume) was submitted successfully\.(?:\s|$)|Thank you for submitting your application to [^.!?\n]+[.!](?:\s|$))/.test(message.innerText?.trim() || ""));
  const hasAlreadyAppliedMessage = Array.from(doc.querySelectorAll(".iCIMS_SystemMessage")).some(message => isElementVisible(message) && /^You (?:are currently submitted to|have already applied to) this job\./.test(message.innerText?.trim() || ""));
  return hasSuccessMessage && hasAlreadyAppliedMessage;
}
export function getIcimsStandaloneProfileButton(doc) {
  return findStandaloneProfileButton(doc, false);
}
function findStandaloneProfileButton(doc, includeDisabled) {
  const route = getIcimsJobRoute(doc.defaultView?.location.href || "");
  return !route || !["candidate", "profile"].includes(route.step) || doc.querySelector('li[id^="Step_"]') ? null : findProfileSubmitButton(doc, includeDisabled);
}
function findProfileSubmitButton(doc, includeDisabled = false) {
  const buttons = Array.from(doc.querySelectorAll('form#profileForm input#cp_form_submit_i[type="submit"]')).filter(button => !isIcimsNonForwardControl(button) && button.value.trim() === "Submit Profile" && isElementVisible(button) && (includeDisabled || !button.matches(':disabled, [aria-disabled="true"]')));
  return buttons.length === 1 ? buttons[0] : null;
}
function findWizardProfileSubmitButton(doc, includeDisabled = false) {
  const route = getIcimsJobRoute(doc.defaultView?.location.href || "");
  if (!route || !["candidate", "profile"].includes(route.step)) return null;
  const {
    steps,
    current: currentIndex
  } = getWizardSteps(doc);
  const isSingleProfileStep = steps.length === 1 && currentIndex === 0 && stepMatchesRoute(steps[0], route.step) && areStepsSequential(steps) && doc.querySelector(".iCIMS_PageStepText")?.textContent?.trim() === parseStepText(steps[0])?.label;
  return (isSingleProfileStep || hasIcimsAssessmentTail(doc)) && getIcimsWizardNavigationState(doc) === "final" ? findProfileSubmitButton(doc, includeDisabled) : null;
}
export function classifyIcimsFinalSubmission(doc, href = doc.defaultView?.location.href || "") {
  return classifySubmission(doc, href, false);
}
function classifySubmission(doc, href, includeDisabled) {
  const route = getIcimsJobRoute(href);
  if (!route) return null;
  if (route.step === "job") return hasSubmittedConfirmation(doc) ? "submitted" : null;
  if (findStandaloneProfileButton(doc, includeDisabled)) return "continue";
  if (findWizardProfileSubmitButton(doc, includeDisabled) || findIcimsStandaloneFormFrame(doc)) return "submit";
  const navigationState = getIcimsWizardNavigationState(doc);
  return navigationState === "continue" ? "continue" : navigationState === "final" && (findFinalSubmitControl(doc, includeDisabled) || findIcimsPacketLeafFrame(doc)) ? "submit" : null;
}
export function getIcimsNavigationAction(doc) {
  return resolveNavigationAction(doc, false);
}
export function getIcimsNavigationDisplayAction(doc) {
  return resolveNavigationAction(doc, true);
}
function resolveNavigationAction(doc, includeDisabled) {
  const route = getIcimsJobRoute(doc.defaultView?.location.href || "");
  if (!route) return null;
  if (route.step === "login") {
    const emailSubmitButtons = Array.from(doc.querySelectorAll('form#enterEmailForm input#enterEmailSubmitButton[type="submit"], form#enterEmailForm button#enterEmailSubmitButton[type="submit"]')).filter(button => isElementVisible(button) && (includeDisabled || !button.matches(':disabled, [aria-disabled="true"]')));
    return emailSubmitButtons.length === 1 ? {
      type: "continue",
      element: emailSubmitButtons[0],
      final: false
    } : null;
  }
  const profileSubmitButton = findWizardProfileSubmitButton(doc, includeDisabled);
  if (profileSubmitButton) return {
    type: "submit",
    label: profileSubmitButton.value,
    element: profileSubmitButton,
    final: false
  };
  if (!doc.querySelector('li[id^="Step_"]')) {
    const standaloneProfileButton = findStandaloneProfileButton(doc, includeDisabled);
    if (standaloneProfileButton) return {
      type: "continue",
      label: standaloneProfileButton.value,
      element: standaloneProfileButton,
      final: false
    };
    const standaloneFrame = findIcimsStandaloneFormFrame(doc);
    if (standaloneFrame) return {
      type: "submit",
      label: "Submit",
      frame: standaloneFrame,
      final: false
    };
    if (["questions", "eeo", "form"].includes(route.step)) {
      const controls = findSubmitControls(doc, false, includeDisabled);
      const hasLeafFrame = route.step === "form" && Array.from(doc.querySelectorAll("iframe[src]")).some(frame => isElementVisible(frame) && isIcimsPacketLeaf(route.url.href, frame.src));
      const submitControl = hasLeafFrame ? null : resolveUniqueSubmitControl(controls);
      if (submitControl) return {
        type: "submit",
        label: "Submit",
        element: submitControl,
        final: false
      };
    }
  }
  const actionType = classifySubmission(doc, doc.defaultView?.location.href || "", includeDisabled);
  if (!actionType) return null;
  const actionElement = actionType === "continue" ? resolveUniqueSubmitControl(Array.from(doc.querySelectorAll('form#profileForm input[type="submit"], form#profileForm button[type="submit"], form#questions input[type="submit"], form#questions button[type="submit"], form#iCIMS_MainForm input[type="submit"], form#iCIMS_MainForm button[type="submit"], form.iCIMS_FormMainStyle input[type="submit"], form.iCIMS_FormMainStyle button[type="submit"]')).filter(control => isElementVisible(control) && hasIcimsForwardControlIntent(control) && (includeDisabled || !control.matches(':disabled, [aria-disabled="true"]')))) : actionType === "submit" ? findFinalSubmitControl(doc, includeDisabled) : null;
  return {
    type: actionType,
    ...(actionElement ? {
      element: actionElement
    } : {}),
    final: actionType === "submit" && getIcimsWizardNavigationState(doc) === "final"
  };
}
export function hasIcimsFormNavigation(doc) {
  return hasNavigationForSteps(doc, ["form"]);
}
export function hasIcimsProfileNavigation(doc) {
  return hasNavigationForSteps(doc, ["candidate", "profile"]);
}
function hasNavigationForSteps(doc, routeSteps) {
  const docs = [doc];
  for (const frame of Array.from(doc.querySelectorAll("iframe"))) try {
    if (frame.contentDocument) docs.push(frame.contentDocument);
  } catch {}
  return docs.some(frameDoc => {
    const step = getIcimsJobRoute(frameDoc.defaultView?.location.href || "")?.step;
    if (!step || !routeSteps.includes(step)) return false;
    const classification = classifyIcimsFinalSubmission(frameDoc);
    return classification === "submit" || classification === "continue";
  });
}
