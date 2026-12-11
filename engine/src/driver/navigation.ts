// The reference's own navigation, for the extension's run in a frame the engine fills (engine/README.md "Next, Submit
// and the confirmation"): which control moves an application on and how it is pressed, as the reference's
// "Continue To The Next Page" / "Submit Application" button found and pressed it (components/NextPageButton/index.js),
// when its step changed (core/pagenation.ts OBSERVER_LIST, as hooks/usePaginationObserver.js registered it), and whether
// a Submit went through (sites/ats-submission-rules.ts, as sites/ats-job-applied-click.ts watched it).
//
// The helpers between the two "verbatim" marks below are the component module's own, copied as the reference wrote
// them; getNavigationTarget and clickNavigationTarget are the component's getNavigationTarget and the per-site click
// of its handleClick, with the component's state read from the page instead (its icimsAuthPageMode from the address,
// its URL store's tab address being this frame's). Nothing here decides whether to press: the extension's run does
// (src/content/engine-nav.ts), under its own checks, and then asks this module to press what it found.
//
// Left out, as in the rest of the engine: the reference's click telemetry, its iCIMS final submit through its
// background (requestIcimsSidebarSubmit: the target's own click instead), its job-tracking messages (markAtsJobApplied),
// and the targets that sign in or create an account (the extension's own Sign-in handles those pages).
import * as _rules from "../sites/walton/rules";
import * as _rules2 from "../sites/taxcreditco/rules";
import * as _rules3 from "../sites/adp-taxcredits/rules";
import * as _rules4 from "../sites/jobcredits/rules";
import * as _assessmentNavigation from "../sites/icims/assessment-navigation";
import * as _icimsAuth from "../core/icims-auth";
import * as _auth from "../sites/icims/auth";
import * as _navigation from "../sites/recruitee/navigation";
import * as _navigation2 from "../sites/successfactors/navigation";
import * as _signinContinuation from "../sites/successfactors/signin-continuation";
import * as _navigation3 from "../sites/zohorecruit/navigation";
import * as _navigation4 from "../sites/recruiterflow/navigation";
import * as _navigation5 from "../sites/pinpointhq/navigation";
import * as _navigation6 from "../sites/avature/navigation";
import * as _navigation7 from "../sites/jobscore/navigation";
import * as _navigation8 from "../sites/freshteam/navigation";
import * as _submitTracking from "../sites/rippling/submit-tracking";
import * as _atsSubmissionRules from "../sites/ats-submission-rules";
import * as _navigation9 from "../sites/tiktok/navigation";
import * as _registrationForm from "../sites/taleo/registration-form";
import * as _target from "../fill/crawler/target";
import * as _finalSubmission from "../sites/icims/final-submission";
import * as _auth2 from "../sites/dayforce/auth";
import * as _navigation10 from "../sites/dayforce/navigation";
import * as _google from "../sites/google/index";
import * as _walmart from "../sites/walmart/index";
import * as _pagenation from "../core/pagenation";
import * as _navigationState from "../navigation/navigation-state";
import * as _isolvedNavigation from "../navigation/isolved-navigation";
import * as _icimsNavigation from "../navigation/icims-navigation";
import * as _inlineAuth from "../sites/isolved/inline-auth";
import { MPHASIS_THANK_YOU_ROUTE_RULE } from "../constants/core";

// -- verbatim: components/NextPageButton/index.js, its module-level helpers (its click telemetry and button text left out) --
import { AMAZON_ACTIVE_FORM_SELECTOR, AMAZON_NAV_BUTTON_SELECTOR, SUCCESSFACTORS_NEXT_BUTTON_SELECTOR, SUCCESSFACTORS_SUBMIT_BUTTON_SELECTOR, SUCCESSFACTORS_NAV_BUTTON_SELECTOR } from "../constants/driver";
const isElementVisible = element => {
  if (!element) return false;
  const hasCheckVisibility = typeof element.checkVisibility === "function";
  return hasCheckVisibility ? element.checkVisibility() ?? false : !!element.offsetParent;
};
const getButtonLabel = button => (button.innerText?.trim() || button.textContent?.trim() || button.getAttribute("value")?.trim() || button.getAttribute("aria-label")?.trim() || "").toLowerCase();
const getDefaultButtonType = button => {
  const buttonText = getButtonLabel(button);
  const ariaLabel = button.getAttribute("aria-label")?.trim().toLowerCase() ?? "";
  const isSubmit = buttonText === "submit" || buttonText === "apply" || buttonText.includes("submit") || ariaLabel === "submit" || ariaLabel.includes("submit");
  return isSubmit ? "submit" : "continue";
};
const getIcimsButtonType = button => (0, _finalSubmission.classifyIcimsFinalSubmission)(button.ownerDocument) === "submit" ? "submit" : "continue";
const getGoogleButtonType = button => {
  const buttonText = (button.innerText ?? button.textContent ?? "").trim().toLowerCase();
  const ariaLabel = (button.getAttribute("aria-label") ?? "").trim().toLowerCase();
  const isContinue = buttonText.includes("continue") || ariaLabel.includes("continue");
  if (isContinue) return "continue";
  const isApply = buttonText === "apply" || ariaLabel === "apply";
  if (isApply) return "submit";
  const isSubmit = buttonText === "submit" || buttonText.includes("submit") || buttonText.toLowerCase() === "submit" || ariaLabel === "submit" || ariaLabel.includes("submit");
  return isSubmit ? "submit" : "continue";
};
const getJobdivaButtonType = button => {
  const buttonText = getButtonLabel(button);
  if (buttonText === "next" || buttonText.includes("continue")) return "continue";
  if (buttonText.includes("submit") || buttonText.includes("application") || buttonText === "save" || button.closest(".job-app-btns")) return "submit";
  const stepTitle = document.querySelector(".jd-reg-title span");
  const stepMatch = stepTitle?.textContent?.match(/Step\s+(\d+)\s+of\s+(\d+)/i);
  if (stepMatch) {
    const currentStep = Number(stepMatch[1]);
    const totalSteps = Number(stepMatch[2]);
    if (Number.isFinite(currentStep) && Number.isFinite(totalSteps) && currentStep >= totalSteps) return "submit";
  }
  return "continue";
};
const getIsolvedButtonType = button => {
  const buttonId = button.getAttribute("id")?.trim().toLowerCase();
  if (buttonId === "apply" || buttonId === "apply_button") return "continue";
  const buttonText = getButtonLabel(button);
  const ariaLabel = (button.getAttribute("aria-label") ?? "").trim().toLowerCase();
  const buttonLabel = buttonText || ariaLabel;
  if (buttonLabel === "submit" || buttonLabel === "apply" || buttonLabel.includes("submit") || buttonLabel.includes("apply")) return "submit";
  if (buttonLabel.includes("proceed to next step") || buttonLabel.includes("continue") || buttonLabel === "next" || buttonLabel.includes("next step")) return "continue";
  const nextStep = document.querySelector("#steps .step.current + .step");
  return nextStep?.getAttribute("data-file") === "submit" ? "submit" : "continue";
};
const getJacobsButtonType = button => {
  const stepState = (0, _pagenation.getJacobsStepState)();
  return stepState ? stepState.title === "submit" || stepState.title.includes("submit") ? "submit" : "continue" : getDefaultButtonType(button);
};
const getJobviteButtonType = button => {
  if ((0, _pagenation.isJobviteConsentAcceptButton)(button)) return "continue";
  if (button instanceof HTMLButtonElement) {
    const typeAttribute = (button.type || button.getAttribute("type") || "").trim().toLowerCase();
    return typeAttribute === "submit" ? "submit" : "continue";
  }
  return getDefaultButtonType(button);
};
const getSuccessFactorsButtonType = button => {
  const buttonId = button.getAttribute("id") ?? "";
  const buttonText = getButtonLabel(button);
  const buttonValue = button.getAttribute("value")?.trim().toLowerCase() ?? "";
  return buttonId.includes("_submitBtn") || buttonValue === "apply" || buttonText.includes("apply") ? "submit" : getDefaultButtonType(button);
};
const getIcimsDocuments = () => {
  const documents = [document];
  if (window.self !== window.top) return documents;
  const iframes = Array.from(document.querySelectorAll("iframe"));
  for (const iframe of iframes) if ((0, _icimsNavigation.isVisibleIcimsNavigationFrame)(iframe)) try {
    const frameDocument = iframe.contentDocument ?? iframe.contentWindow?.document;
    if (!frameDocument) continue;
    documents.push(frameDocument);
  } catch {}
  return documents;
};
const collectNestedIcimsDocuments = rootDocuments => {
  const documents = [...rootDocuments];
  for (let i = 0; i < documents.length && i < 20; i++) for (const iframe of Array.from(documents[i].querySelectorAll("iframe"))) if ((0, _icimsNavigation.isVisibleIcimsNavigationFrame)(iframe)) try {
    const frameDocument = iframe.contentDocument;
    if (frameDocument && !documents.includes(frameDocument)) documents.push(frameDocument);
  } catch {}
  return documents;
};
const getIcimsPacketStep = doc => {
  const stepBadge = doc.querySelector(".iCIMS_PageStepText .iCIMS_Badge");
  const stepText = stepBadge?.textContent?.replace(/\s/g, "") || "";
  return stepBadge && isElementVisible(stepBadge) && /^\d+\/\d+$/.test(stepText) ? stepText : "";
};
const getIcimsNavigationType = (forDisplay = false) => {
  for (const doc of getIcimsDocuments()) {
    if ((0, _assessmentNavigation.isIcimsAssessmentPage)(doc.URL)) {
      const assessmentContinueButton = (0, _assessmentNavigation.getIcimsAssessmentContinueButton)(doc);
      if (assessmentContinueButton) return "continue";
      continue;
    }
    const actionType = (forDisplay ? _finalSubmission.getIcimsNavigationDisplayAction(doc) : _finalSubmission.getIcimsNavigationAction(doc))?.type;
    if (actionType === "submitted") break;
    if (actionType === "continue" || actionType === "submit") return actionType;
    if (_finalSubmission.getIcimsJobRoute(doc.defaultView?.location.href || "")?.step === "login" && doc.querySelector("form#enterEmailForm")) return "continue";
  }
  return null;
};
const getElementText = element => (element.textContent || element.getAttribute("value") || element.getAttribute("aria-label") || "").trim().toLowerCase();
const findFirstVisibleElement = elements => elements.find(element => !(!isElementVisible(element) || element.closest("#tailorit-helper-id"))) ?? null;
const filterVisibleElements = elements => elements.filter(element => !(!isElementVisible(element) || element.closest("#tailorit-helper-id")));
const isClickableElement = element => {
  if (element.closest("#tailorit-helper-id")) return false;
  const control = element;
  if (control.disabled || element.getAttribute("disabled") != null || element.getAttribute("aria-disabled") === "true" || element.getAttribute("aria-hidden") === "true" || element.hidden) return false;
  const computedStyle = element.ownerDocument?.defaultView?.getComputedStyle?.(element);
  if (computedStyle?.display === "none" || computedStyle?.visibility === "hidden") return false;
  const rect = element.getBoundingClientRect?.();
  return !!(rect && rect.width > 0 && rect.height > 0);
};
const getAmazonNavigationCandidates = () => {
  const candidates = new Set();
  const activeForms = Array.from(document.querySelectorAll(AMAZON_ACTIVE_FORM_SELECTOR));
  for (const activeForm of activeForms) for (const formButton of Array.from(activeForm.querySelectorAll(AMAZON_NAV_BUTTON_SELECTOR))) candidates.add(formButton);
  if (candidates.size === 0) for (const pageButton of Array.from(document.querySelectorAll(AMAZON_NAV_BUTTON_SELECTOR))) candidates.add(pageButton);
  return Array.from(candidates);
};
const getAmazonNavigationButton = () => {
  const candidates = getAmazonNavigationCandidates();
  const clickableCandidates = candidates.filter(isClickableElement);
  const isAdvanceButton = button => {
    const buttonText = getButtonLabel(button);
    return button.getAttribute("id") === "save-and-continue-form-button" || buttonText === "continue" || buttonText.includes("continue") || buttonText === "submit" || buttonText.includes("submit") || buttonText === "apply" || buttonText.includes("apply");
  };
  return clickableCandidates.find(candidate => !!candidate.closest("div.form-group.submit-button") && isAdvanceButton(candidate)) || clickableCandidates.find(isAdvanceButton) || clickableCandidates[0] || null;
};
const scrollIntoViewAndClick = button => {
  button.scrollIntoView?.({
    block: "center",
    inline: "nearest"
  });
  button.focus?.({
    preventScroll: true
  });
  button.click();
};
const findLastVisibleElement = elements => {
  const visibleElements = filterVisibleElements(elements);
  return visibleElements.length > 0 ? visibleElements[visibleElements.length - 1] : null;
};
const simulateMouseClick = element => {
  const mouseEventInit = {
    bubbles: true,
    cancelable: true,
    composed: true,
    view: window
  };
  element.focus?.();
  element.dispatchEvent(new MouseEvent("pointerdown", mouseEventInit));
  element.dispatchEvent(new MouseEvent("mousedown", mouseEventInit));
  element.dispatchEvent(new MouseEvent("pointerup", mouseEventInit));
  element.dispatchEvent(new MouseEvent("mouseup", mouseEventInit));
  element.click();
};
const resolveSmartRecruitersButton = hostElement => {
  const shadowButton = hostElement.shadowRoot?.querySelector("button.c-spl-button");
  return shadowButton ?? hostElement;
};
const getAdpRecruitingButtonType = button => {
  const buttonText = getElementText(button);
  return buttonText.includes("submit application") || buttonText === "submit" ? "submit" : "continue";
};
const getAdpRecruitingNavigationButton = () => {
  const pagerNextButton = findLastVisibleElement(Array.from(document.querySelectorAll('[data-dojo-attach-point="thePagerDualNext"], [data-dojo-attach-point="thePagerNext"]')));
  if (pagerNextButton) return {
    element: pagerNextButton,
    type: "continue"
  };
  const goButtons = filterVisibleElements(Array.from(document.querySelectorAll("div.appGo.center")).filter(goElement => !goElement.classList.contains("appBack") && goElement.getAttribute("data-dojo-attach-point") !== "thePagerDualPrev"));
  if (goButtons.length > 0) {
    const lastGoButton = goButtons[goButtons.length - 1];
    const goButton = lastGoButton;
    return {
      element: goButton,
      type: getAdpRecruitingButtonType(goButton)
    };
  }
  const submitButton = findFirstVisibleElement(Array.from(document.querySelectorAll('button, input[type="submit"], input[type="button"], [role="button"]')).filter(candidate => {
    const candidateText = getElementText(candidate);
    return candidateText.includes("submit application") || candidateText === "submit";
  }));
  return submitButton ? {
    element: submitButton,
    type: "submit"
  } : null;
};
const getAdpWorkforceNowNavigationButton = () => {
  const nextFooterButton = document.getElementById("ja_sv_cw_next_footer_btn");
  if (nextFooterButton && isElementVisible(nextFooterButton)) return {
    element: nextFooterButton,
    type: getDefaultButtonType(nextFooterButton)
  };
  const recaptchaContinueButton = document.querySelector(_pagenation.ADP_WORKFORCENOW_RECAPTCHA_CONTINUE_BUTTON_SELECTOR);
  if (recaptchaContinueButton && isElementVisible(recaptchaContinueButton)) return {
    element: recaptchaContinueButton,
    type: "continue"
  };
  const submitButton = findFirstVisibleElement(Array.from(document.querySelectorAll('button, input[type="submit"], input[type="button"], [role="button"]')).filter(candidate => getElementText(candidate).includes("submit")));
  return submitButton ? {
    element: submitButton,
    type: "submit"
  } : null;
};
const getAdpMyJobsNavigationButton = () => {
  const visibleButtons = filterVisibleElements(Array.from(document.querySelectorAll(_pagenation.ADP_MYJOBS_ADVANCE_BUTTON_SELECTOR)));
  const advanceButton = visibleButtons.find(button => (0, _pagenation.isAdpMyJobsAdvanceButton)(button)) || null;
  return advanceButton ? {
    element: advanceButton,
    type: getDefaultButtonType(advanceButton)
  } : null;
};
const getPaycomOnlineNavigationButton = buttonConfig => {
  const visibleButtons = filterVisibleElements(Array.from(document.querySelectorAll(buttonConfig.selector)));
  const advanceButton = visibleButtons.find(button => (0, _pagenation.isPaycomOnlineAdvanceButton)(button)) || null;
  return advanceButton ? {
    element: advanceButton,
    type: buttonConfig.getButtonType(advanceButton)
  } : null;
};
const getCiscoNavigationButton = buttonConfig => {
  const visibleButtons = filterVisibleElements(Array.from(document.querySelectorAll(buttonConfig.selector)));
  const submitButton = visibleButtons.find(button => buttonConfig.getButtonType(button) === "submit");
  const targetButton = submitButton || visibleButtons[0] || findFirstVisibleElement(Array.from(document.querySelectorAll(buttonConfig.selector)));
  return targetButton ? {
    element: targetButton,
    type: buttonConfig.getButtonType(targetButton)
  } : null;
};
const getIcimsNavigationButton = () => {
  for (const doc of getIcimsDocuments()) {
    const navigationAction = (0, _finalSubmission.getIcimsNavigationAction)(doc);
    if (navigationAction?.element && navigationAction.type !== "submitted") return {
      element: navigationAction.element,
      type: navigationAction.type,
      buttonText: navigationAction.label
    };
    const assessmentContinueButton = (0, _assessmentNavigation.getIcimsAssessmentContinueButton)(doc);
    if (assessmentContinueButton) return {
      element: assessmentContinueButton,
      type: "continue"
    };
  }
  return null;
};
const getSuccessFactorsNavigationButton = () => {
  const signInButton = (0, _navigation2.getSuccessFactorsSignInButton)();
  if (signInButton) return {
    element: signInButton,
    type: "continue",
    buttonText: "Sign In"
  };
  const nextButton = findFirstVisibleElement(Array.from(document.querySelectorAll(SUCCESSFACTORS_NEXT_BUTTON_SELECTOR)));
  if (nextButton) return {
    element: nextButton,
    type: "continue"
  };
  const submitButton = filterVisibleElements(Array.from(document.querySelectorAll(SUCCESSFACTORS_SUBMIT_BUTTON_SELECTOR))).find(button => getSuccessFactorsButtonType(button) === "submit");
  return submitButton ? {
    element: submitButton,
    type: "submit"
  } : null;
};
const getTaleoNavigationButton = currentTabUrl => {
  if ((0, _registrationForm.isTaleoCandidateLoginPage)(document.location)) {
    const loginButton = (0, _registrationForm.getTaleoLoginButton)(document, currentTabUrl);
    return loginButton ? {
      element: loginButton,
      type: "continue",
      buttonText: "Login"
    } : null;
  }
  const submitButton = Array.from(document.querySelectorAll<HTMLButtonElement | HTMLInputElement>('form#TBE_theForm button[type="submit"], form#TBE_theForm input[type="submit"][value="Submit"]')).find(submitCandidate => isElementVisible(submitCandidate) && !submitCandidate.closest("#tailorit-helper-id") && /^submit(?: application)?$/i.test((submitCandidate.textContent || submitCandidate.getAttribute("value") || "").trim()));
  if (submitButton) return submitButton.disabled || submitButton.matches?.(":disabled") || submitButton.getAttribute("aria-disabled") === "true" ? null : {
    element: submitButton,
    type: "submit"
  };
  const nextButton = Array.from(document.querySelectorAll(_pagenation.TALEO_CWS_V2_NEXT_BUTTON_SELECTOR)).find(nextCandidate => isElementVisible(nextCandidate) && !nextCandidate.closest("#tailorit-helper-id") && nextCandidate.getAttribute("aria-disabled") !== "true");
  if (nextButton) return {
    element: nextButton,
    type: "continue"
  };
  const saveAndContinueButton = Array.from(document.querySelectorAll<any>(_pagenation.TALEO_CLASSIC_SAVE_AND_CONTINUE_SELECTOR)).find(saveCandidate => isElementVisible(saveCandidate) && !saveCandidate.closest("#tailorit-helper-id") && !saveCandidate.disabled && !saveCandidate.matches?.(":disabled") && saveCandidate.getAttribute("aria-disabled") !== "true");
  return saveAndContinueButton ? {
    element: saveAndContinueButton,
    type: "continue"
  } : null;
};
const NAVIGATION_BUTTON_CONFIGS = {
  myworkday: {
    selector: _navigationState.WORKDAY_NAVIGATION_BUTTON_SELECTOR,
    getButtonType: getDefaultButtonType
  },
  jacobs: {
    selector: _pagenation.JACOBS_NAV_BUTTON_SELECTOR,
    getButtonType: getJacobsButtonType
  },
  jobvite: {
    selector: _pagenation.JOBVITE_ADVANCE_BUTTON_SELECTOR,
    getButtonType: getJobviteButtonType
  },
  phenom: {
    selector: 'form.rjsf #next, form.rjsf button#next, form.rjsf button[aria-label="Continue"], form.rjsf button[type="submit"], form.rjsf input[type="submit"]',
    getButtonType: getDefaultButtonType
  },
  oraclecloud: {
    selector: 'button, [role="button"]',
    getButtonType: getDefaultButtonType
  },
  tesla: {
    selector: 'button[name="next"], button[type="submit"]',
    getButtonType: getDefaultButtonType
  },
  adobe: {
    selector: 'button[type="submit"], button#next.btn-next, button[aria-label="Next"], button[aria-label="Submit"]',
    getButtonType: getDefaultButtonType
  },
  amazon: {
    selector: AMAZON_NAV_BUTTON_SELECTOR,
    getButtonType: getDefaultButtonType
  },
  adpMyJobs: {
    selector: _pagenation.ADP_MYJOBS_ADVANCE_BUTTON_SELECTOR,
    getButtonType: getDefaultButtonType
  },
  brassring: {
    selector: "button#showstart:not([disabled]), button#shownext:not([disabled]), button[ng-click*='goStart']:not([disabled]), button[ng-click*='goNext']:not([disabled]), button[id*='submit'], button[ng-click*='submit'], button[type='submit'], input[type='submit']",
    getButtonType: getDefaultButtonType
  },
  apple: {
    selector: "#apply-step-continue-button",
    getButtonType: getDefaultButtonType
  },
  successfactors: {
    selector: SUCCESSFACTORS_NAV_BUTTON_SELECTOR,
    getButtonType: getSuccessFactorsButtonType
  },
  cisco: {
    selector: 'button#next, button[atm-id="submit-button"]',
    getButtonType: getDefaultButtonType
  },
  hrmdirect: {
    selector: 'button[type="submit"]',
    getButtonType: getDefaultButtonType
  },
  paylocity: {
    selector: 'button#btn-submit[data-automation-id="btnNext"]',
    getButtonType: getDefaultButtonType
  },
  paycomonline: {
    selector: _pagenation.PAYCOMONLINE_ADVANCE_BUTTON_SELECTOR,
    getButtonType: getDefaultButtonType
  },
  icims: {
    selector: '#cp_form_submit_i, input[type="submit"], button[type="submit"]',
    getButtonType: getIcimsButtonType
  },
  google: {
    selector: 'button[jsname="M2UYVd"], button[aria-label*="Submit profile"], button[aria-label="Next"], .Rwgx2d button[aria-label="Next"], div[role="button"][jsname="OCpkoe"], div[role="button"][jsname="M2UYVd"]',
    getButtonType: getGoogleButtonType
  },
  dayforce: {
    selector: 'button[test-id="application-next-step"], button[test-id="application-submit"]',
    getButtonType: getDefaultButtonType
  },
  smartrecruiters: {
    selector: _pagenation.SMARTRECRUITERS_ADVANCE_BUTTON_SELECTOR,
    getButtonType: getDefaultButtonType
  },
  ripplehire: {
    selector: _pagenation.RIPPLEHIRE_ADVANCE_BUTTON_SELECTOR,
    getButtonType: getDefaultButtonType
  },
  isolved: {
    selector: "input#apply, button#apply_button, #save_contact_info_button, #verify_contact_info_button, #new_upload_button, #next",
    getButtonType: getIsolvedButtonType
  },
  jobdiva: {
    selector: _pagenation.JOBDIVA_ADVANCE_BUTTON_SELECTOR,
    getButtonType: getJobdivaButtonType
  }
}; // -- end verbatim --
/** components/NextPageButton/index.js getNavigationTarget, as the component defined it (its icimsAuthPageMode read
 *  from the address, its URL store's current tab address being this frame's). */
function getNavigationTarget() {
  const icimsAuthPageMode = (0, _icimsAuth.getIcimsAuthPageMode)(window.location.href);
  const currentTargetName: any = (0, _target.getTargetName)();
  if (currentTargetName === "adpTaxCredits") {
    const adpTaxCreditsButton = (0, _rules3.getNavigationButton)();
    return adpTaxCreditsButton ? {
      ...adpTaxCreditsButton,
      suppressClickTracking: true
    } : null;
  }
  if (currentTargetName === "taxcreditco") {
    const taxCreditCoButton = (0, _rules2.getNavigationButton)();
    return taxCreditCoButton ? {
      ...taxCreditCoButton,
      suppressClickTracking: true
    } : null;
  }
  if (currentTargetName === "walton") {
    const waltonButton = (0, _rules.getNavigationButton)();
    return waltonButton ? {
      ...waltonButton,
      suppressClickTracking: true
    } : null;
  }
  if (currentTargetName === "jobcredits") {
    const jobCreditsContinueButton = (0, _rules4.getContinueButton)();
    return jobCreditsContinueButton ? {
      element: jobCreditsContinueButton,
      type: "continue",
      suppressClickTracking: true
    } : null;
  }
  if (currentTargetName === "zohorecruit") return (0, _navigation3.getZohoNavigationButton)();
  if (currentTargetName === "recruitee") {
    const recruiteeSubmitButton = (0, _navigation.getRecruiteeSubmitButton)();
    return recruiteeSubmitButton ? {
      element: recruiteeSubmitButton,
      type: "submit"
    } : null;
  }
  if (currentTargetName === "recruiterflow") {
    const recruiterflowSubmitButton = (0, _navigation4.getRecruiterflowSubmitButton)();
    return recruiterflowSubmitButton ? {
      element: recruiterflowSubmitButton,
      type: "submit"
    } : null;
  }
  if (currentTargetName === "pinpointhq") {
    const pinpointSubmitButton = (0, _navigation5.getPinpointSubmitButton)();
    return pinpointSubmitButton ? {
      element: pinpointSubmitButton,
      type: "submit"
    } : null;
  }
  if (currentTargetName === "tiktok") {
    const tiktokSubmitButton = (0, _navigation9.getTikTokSubmitButton)();
    return tiktokSubmitButton ? {
      element: tiktokSubmitButton,
      type: "submit"
    } : null;
  }
  if (currentTargetName === "avature") {
    const avatureContinueButton = (0, _navigation6.getAvatureContinueButton)();
    return avatureContinueButton ? {
      element: avatureContinueButton,
      type: "continue"
    } : null;
  }
  if (currentTargetName === "jobscore") return (0, _navigation7.getJobScoreNavigationButton)();
  if (currentTargetName === "rippling") {
    const ripplingSubmitControl = (0, _submitTracking.getRipplingSubmitControl)();
    return ripplingSubmitControl && (0, _submitTracking.resolveRipplingSubmitButton)(ripplingSubmitControl) === ripplingSubmitControl ? {
      element: ripplingSubmitControl,
      type: "submit"
    } : null;
  }
  if (currentTargetName === "freshteam") {
    const freshteamSubmitButton = (0, _navigation8.getFreshteamSubmitButton)();
    return freshteamSubmitButton && isElementVisible(freshteamSubmitButton) ? {
      element: freshteamSubmitButton,
      type: "submit"
    } : null;
  }
  if (currentTargetName === "adpRecruiting") return getAdpRecruitingNavigationButton();
  if (currentTargetName === "adpWorkforceNow") return getAdpWorkforceNowNavigationButton();
  if (currentTargetName === "adpMyJobs") return getAdpMyJobsNavigationButton();
  if (currentTargetName === "walmart") {
    const walmartAdvanceButton = (0, _walmart.getCurrentAdvanceButton)();
    return walmartAdvanceButton ? {
      element: walmartAdvanceButton.element,
      type: walmartAdvanceButton.type
    } : null;
  }
  if (currentTargetName === "myworkday") return (0, _navigationState.getWorkdayNextPageButtonTarget)(document);
  if (currentTargetName === "taleo") return getTaleoNavigationButton(window.location.href);
  const buttonConfig = NAVIGATION_BUTTON_CONFIGS[currentTargetName];
  if (!buttonConfig) return null;
  if (currentTargetName === "icims" && icimsAuthPageMode) {
    const authNavigationTarget = (0, _auth.getIcimsAuthNavigationTarget)(document, window.location.href);
    return authNavigationTarget ? {
      element: authNavigationTarget.element,
      type: "continue",
      buttonText: authNavigationTarget.buttonText,
      suppressClickTracking: true
    } : null;
  }
  if (currentTargetName === "icims") return getIcimsNavigationButton();
  if (currentTargetName === "jobvite") {
    const jobviteButtons = Array.from(document.querySelectorAll(buttonConfig.selector));
    const visibleJobviteButtons = filterVisibleElements(jobviteButtons);
    const jobviteButton = visibleJobviteButtons[0] || jobviteButtons[0] || null;
    return jobviteButton ? {
      element: jobviteButton,
      type: buttonConfig.getButtonType(jobviteButton)
    } : null;
  }
  if (currentTargetName === "google") {
    const googleAdvanceButton = (0, _google.getCurrentAdvanceButton)();
    if (googleAdvanceButton) return {
      element: googleAdvanceButton.element,
      type: googleAdvanceButton.type
    };
  }
  if (currentTargetName === "successfactors") return getSuccessFactorsNavigationButton();
  let targetButton = null;
  if (currentTargetName === "oraclecloud") {
    const oracleButtons = Array.from(document.querySelectorAll(buttonConfig.selector));
    const oracleCandidates = oracleButtons.filter(button => {
      if (!isElementVisible(button) || button.closest("#tailorit-helper-id")) return false;
      const buttonText = button.innerText?.trim().toLowerCase() ?? "";
      const ariaLabel = button.getAttribute("aria-label")?.trim().toLowerCase() ?? "";
      const isAdvanceButton = buttonText === "submit" || buttonText === "next" || buttonText === "apply" || buttonText.includes("submit") || buttonText.includes("next") || ariaLabel === "submit" || ariaLabel === "next" || ariaLabel.includes("submit") || ariaLabel.includes("next") || button.getAttribute("data-automation-id") === "pageFooterNextButton" || button.getAttribute("data-automation-id") === "bottom-navigation-next-button";
      return isAdvanceButton;
    });
    const oracleSubmitButton = oracleCandidates.find(candidate => buttonConfig.getButtonType(candidate) === "submit");
    targetButton = oracleSubmitButton || oracleCandidates[0] || oracleButtons.find(oracleButton => buttonConfig.getButtonType(oracleButton) === "submit") || oracleButtons[0] || null;
  } else if (currentTargetName === "cisco") return getCiscoNavigationButton(buttonConfig);else if (currentTargetName === "isolved") {
    if ((0, _inlineAuth.hasInlineAuthUI)()) {
      const emailContinueButton = (0, _inlineAuth.getInlineAuthEmailContinueButton)();
      return emailContinueButton ? {
        element: emailContinueButton,
        type: "continue"
      } : null;
    }
    const verifyContactInfoButton = document.querySelector(".modal-content #verify_contact_info_button");
    if (verifyContactInfoButton && isElementVisible(verifyContactInfoButton)) targetButton = verifyContactInfoButton;else {
      const isolvedButtons = Array.from(document.querySelectorAll(buttonConfig.selector));
      targetButton = isolvedButtons.find(isolvedButton => isElementVisible(isolvedButton)) || null;
    }
  } else if (currentTargetName === "brassring") {
    const brassringButtons = Array.from(document.querySelectorAll(buttonConfig.selector));
    targetButton = brassringButtons.find(brassringButton => isElementVisible(brassringButton)) || null;
  } else if (currentTargetName === "amazon") targetButton = getAmazonNavigationButton();else if (currentTargetName === "dayforce") {
    if ((0, _auth2.getDayforceAuthPageMode)()) return (0, _navigation10.getDayforceRegistrationNextTarget)();
    const dayforceButtons = Array.from(document.querySelectorAll(buttonConfig.selector));
    targetButton = findFirstVisibleElement(dayforceButtons);
  } else if (currentTargetName === "jobdiva") {
    const jobdivaButtons = Array.from(document.querySelectorAll(buttonConfig.selector));
    targetButton = filterVisibleElements(jobdivaButtons).find(jobdivaButton => (0, _pagenation.isJobdivaAdvanceButton)(jobdivaButton)) || null;
  } else if (currentTargetName === "smartrecruiters") {
    const smartRecruitersButtons = Array.from(document.querySelectorAll(buttonConfig.selector));
    targetButton = filterVisibleElements(smartRecruitersButtons).find(smartRecruitersButton => (0, _pagenation.isSmartRecruitersAdvanceButton)(smartRecruitersButton)) || null;
  } else {
    if (currentTargetName === "paycomonline") return getPaycomOnlineNavigationButton(buttonConfig);
    targetButton = document.querySelector(buttonConfig.selector);
  }
  if (!targetButton && currentTargetName === "amazon") {
    const submitButtonGroup = document.querySelector('div[class="form-group submit-button mt-5"], div.form-group.submit-button');
    if (submitButtonGroup) targetButton = submitButtonGroup.querySelector("button, a");
  }
  return targetButton ? {
    element: targetButton,
    type: buttonConfig.getButtonType(targetButton),
    buttonText: currentTargetName === "isolved" ? (0, _isolvedNavigation.getIsolvedQuickApplyButtonText)(targetButton) : undefined
  } : null;
}

/** components/NextPageButton/index.js handleClick's per-site click of the target it found, as written there (with
 *  the helper's proxy click below in place of its trusted-click check). Answers false where the reference made no
 *  click. */
function clickNavigationTarget(currentTargetName, navigationTarget) {
  if (currentTargetName === "rippling") {
    const ripplingSubmitButton = (0, _submitTracking.resolveRipplingSubmitButton)(navigationTarget.element);
    if (!ripplingSubmitButton || ripplingSubmitButton !== navigationTarget.element || !clickRipplingSubmitFromHelper(ripplingSubmitButton)) return false;
  } else if (currentTargetName === "adpWorkforceNow" && navigationTarget.type === "submit" && navigationTarget.element.matches(_atsSubmissionRules.ATS_SUBMISSION_RULES["adp-workforcenow"].button)) {
    if (!clickAtsSubmitFromHelper("adp-workforcenow", navigationTarget.element)) return false;
  } else if (currentTargetName === "google") (0, _google.clickAdvanceButton)(navigationTarget.element);else if (currentTargetName === "walmart") {
    const walmartButton = navigationTarget.element;
    if (!(navigationTarget.type === "submit" && clickAtsSubmitFromHelper("walmart", walmartButton))) (0, _walmart.clickAdvanceButton)(walmartButton);
    setTimeout(() => {
      _pagenation.getPaginationAdvanceCheck("walmart")?.("next-button-800");
      window.dispatchEvent(new CustomEvent(_pagenation.WALMART_STEP_CHANGE_EVENT));
    }, 800);
    setTimeout(() => {
      _pagenation.getPaginationAdvanceCheck("walmart")?.("next-button-1600");
      window.dispatchEvent(new CustomEvent(_pagenation.WALMART_STEP_CHANGE_EVENT));
    }, 1600);
  } else if (currentTargetName === "adpRecruiting") {
    const innerButton = navigationTarget.element.querySelector('button, input[type="submit"], input[type="button"], a, [role="button"]');
    simulateMouseClick(innerButton ?? navigationTarget.element);
  } else if (currentTargetName === "adpMyJobs") {
    navigationTarget.element.click();
    setTimeout(() => {
      _pagenation.getPaginationAdvanceCheck("adpMyJobs")?.("next-button-800");
    }, 800);
    setTimeout(() => {
      _pagenation.getPaginationAdvanceCheck("adpMyJobs")?.("next-button-1600");
    }, 1600);
  } else if (currentTargetName === "paycomonline") {
    navigationTarget.element.click();
    setTimeout(() => {
      _pagenation.getPaginationAdvanceCheck("paycomonline")?.("next-button-800");
    }, 800);
    setTimeout(() => {
      _pagenation.getPaginationAdvanceCheck("paycomonline")?.("next-button-1600");
    }, 1600);
  } else if (currentTargetName === "cisco") {
    navigationTarget.element.click();
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent(_pagenation.CISCO_STEP_CHANGE_EVENT));
    }, 400);
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent(_pagenation.CISCO_STEP_CHANGE_EVENT));
    }, 1000);
  } else if (currentTargetName === "myworkday") {
    navigationTarget.element.click();
    setTimeout(() => {
      _pagenation.getPaginationAdvanceCheck("myworkday")?.("next-button-800");
    }, 800);
    setTimeout(() => {
      _pagenation.getPaginationAdvanceCheck("myworkday")?.("next-button-1600");
    }, 1600);
  } else if (currentTargetName === "oraclecloud") {
    const pendingAutofillStep = (0, _pagenation.saveOracleCloudPendingAutofillForCurrentStep)();
    navigationTarget.element.click();
    setTimeout(() => {
      _pagenation.getPaginationAdvanceCheck("oraclecloud")?.("next-button-800");
    }, 800);
    setTimeout(() => {
      _pagenation.getPaginationAdvanceCheck("oraclecloud")?.("next-button-1600");
      window.dispatchEvent(new CustomEvent(_pagenation.ORACLE_CLOUD_CONTINUE_EVENT, {
        detail: {
          previousIndex: pendingAutofillStep.index
        }
      }));
    }, 1600);
  } else if (currentTargetName === "jacobs") {
    navigationTarget.element.click();
    setTimeout(() => {
      _pagenation.getPaginationAdvanceCheck("jacobs")?.("next-button-800");
    }, 800);
    setTimeout(() => {
      _pagenation.getPaginationAdvanceCheck("jacobs")?.("next-button-1600");
    }, 1600);
  } else if (currentTargetName === "amazon") scrollIntoViewAndClick(navigationTarget.element);else if (currentTargetName === "smartrecruiters") {
    _pagenation.getPaginationAdvanceCheck("smartrecruiters")?.(_pagenation.SMARTRECRUITERS_PREPARE_ADVANCE_SOURCE);
    resolveSmartRecruitersButton(navigationTarget.element).click();
    setTimeout(() => {
      _pagenation.getPaginationAdvanceCheck("smartrecruiters")?.("next-button-800");
    }, 800);
    setTimeout(() => {
      _pagenation.getPaginationAdvanceCheck("smartrecruiters")?.("next-button-1600");
    }, 1600);
  } else if (currentTargetName === "jobdiva") {
    navigationTarget.element.click();
    setTimeout(() => {
      _pagenation.getPaginationAdvanceCheck("jobdiva")?.("next-button-800");
    }, 800);
    setTimeout(() => {
      _pagenation.getPaginationAdvanceCheck("jobdiva")?.("next-button-1600");
    }, 1600);
  } else if (currentTargetName === "successfactors") {
    if (navigationTarget.element === (0, _navigation2.getSuccessFactorsSignInButton)()) (0, _signinContinuation.markSuccessFactorsSignInAutofillPending)();else if (navigationTarget.type === "continue") (0, _pagenation.markSuccessFactorsContinueAutofillPending)();
    navigationTarget.element.click();
    setTimeout(() => {
      _pagenation.getPaginationAdvanceCheck("successfactors")?.("next-button-800");
    }, 800);
    setTimeout(() => {
      _pagenation.getPaginationAdvanceCheck("successfactors")?.("next-button-1600");
    }, 1600);
  } else if (currentTargetName === "taleo") {
    console.info("[Taleo][navigation] proxy click", {
      target: navigationTarget.element.matches(_pagenation.TALEO_CLASSIC_SAVE_AND_CONTINUE_SELECTOR) ? "classic-save-and-continue" : "cws-v2-next"
    });
    navigationTarget.element.click();
    setTimeout(() => {
      _pagenation.getPaginationAdvanceCheck("taleo")?.("next-button-800");
    }, 800);
    setTimeout(() => {
      _pagenation.getPaginationAdvanceCheck("taleo")?.("next-button-1600");
    }, 1600);
  } else navigationTarget.element.click();
  return true;
}

// -- What the reference's helper did around that click --

/** sites/ats-job-applied-click.ts clickAtsSubmitFromHelper, the helper button's proxy click of a site's Submit:
 *  its checks of the button, then the button's click. Its trusted-event check (the person's own click on the helper)
 *  and the proxy mark its submit tracking read are left out: the extension's run presses under its own checks, and the
 *  engine binds no tracking. */
function clickAtsSubmitFromHelper(site, button) {
  if (!button.isConnected || !(0, _atsSubmissionRules.isSubmissionElementVisible)(button)) return false;
  const rule = _atsSubmissionRules.ATS_SUBMISSION_RULES[site];
  if ((site === "adp-workforcenow" || site === "walmart") && !button.matches(rule.button) || site === "walmart" && !rule.matchesButton?.(button, (0, _atsSubmissionRules.submissionText)(button))) return false;
  button.click();
  return true;
}

/** sites/ats-job-applied-click.ts clickRipplingSubmitFromHelper. */
function clickRipplingSubmitFromHelper(button) {
  return clickAtsSubmitFromHelper("rippling", button);
}

// -- The engine's own reading of those rules, for the extension's run --

function siteNow() {
  try {
    const site = (0, _target.getTargetName)();
    return typeof site === 'string' && site ? site : null;
  } catch {
    return null;
  }
}

/** The reference's submission rules' name for the site (submissionSiteForTarget), or null where it has none. */
function submissionSiteNow() {
  const site = siteNow();
  if (!site) return null;
  try {
    return (0, _atsSubmissionRules.submissionSiteForTarget)(site);
  } catch {
    return null;
  }
}

/** A target that signs in or creates an account: the extension's own Sign-in handles those pages, never this module. */
function signsIn(site, target) {
  try {
    if (target.source === 'workday_account_submit') return true;
    if (site === 'taleo' && (0, _registrationForm.isTaleoCandidateLoginPage)(document.location)) return true;
    if (site === 'icims' && (0, _icimsAuth.getIcimsAuthPageMode)(window.location.href)) return true;
    if (site === 'successfactors' && target.element === (0, _navigation2.getSuccessFactorsSignInButton)()) return true;
    if (site === 'dayforce' && (0, _auth2.getDayforceAuthPageMode)()) return true;
    if (site === 'isolved' && (0, _inlineAuth.hasInlineAuthUI)()) return true;
  } catch {
    return true;
  }
  return false;
}

/** The site's Submit as the reference's submission rules name it (ATS_SUBMISSION_RULES[site].button), accepted as
 *  bindAtsJobAppliedClick accepted a click on it: enabled, shown, its words matching the rule's. For the sites whose
 *  helper button found no target of its own (a one-page application: Greenhouse, Lever, Ashby and the rest). */
function submissionRuleButton() {
  const site = submissionSiteNow();
  const rule = site ? _atsSubmissionRules.ATS_SUBMISSION_RULES[site] : null;
  if (!rule || !rule.button) return null;
  let buttons = [];
  try {
    buttons = Array.from(document.querySelectorAll(rule.button));
  } catch {
    return null;
  }
  for (const button of buttons) {
    if (button.closest('#tailorit-helper-id')) continue;
    if (button.matches(':disabled') || button.hasAttribute('disabled') || button.disabled === true || button.closest('[aria-disabled="true"]')) continue;
    if (!(0, _atsSubmissionRules.isSubmissionElementVisible)(button)) continue;
    const text = rule.buttonText || rule.matchesButton ? (0, _atsSubmissionRules.submissionText)(button) : '';
    if (rule.buttonText && !rule.buttonText.test(text)) continue;
    if (rule.matchesButton && !rule.matchesButton(button, text)) continue;
    return {
      element: button,
      type: 'submit',
      source: 'ats-submission-rules'
    };
  }
  return null;
}

/** What moves the application on in this frame now, by the reference's rules: the helper button's target
 *  (getNavigationTarget), else the site's submission rule's Submit; null where neither names one, or where the target
 *  signs in. `type` is the reference's own: 'continue' or 'submit'. */
export function navigationTarget() {
  const site = siteNow();
  if (!site) return null;
  let target = null;
  try {
    target = getNavigationTarget();
  } catch (error) {
    console.warn('[tia-engine] navigation target failed', error);
    target = null;
  }
  if (target) {
    if (!target.element || !(target.type === 'continue' || target.type === 'submit') || signsIn(site, target)) return null;
    return {
      site,
      type: target.type,
      element: target.element,
      source: target.source || 'navigation'
    };
  }
  const rule = submissionRuleButton();
  return rule ? {
    site,
    ...rule
  } : null;
}

/** Presses `element` as the reference pressed its target of `type` (handleClick): only while it is still the target the
 *  reference finds, of that type. A Submit is armed first (armSubmission). Answers whether a click was made. */
export function pressNavigationTarget(type, element) {
  const target = navigationTarget();
  if (!target || target.type !== type || target.element !== element) return false;
  if (type === 'submit') armSubmission();
  try {
    if (target.source === 'ats-submission-rules') {
      element.click();
      return true;
    }
    // iCIMS's Continue: the reference's request to its iCIMS filler in the frame (navigation/icims-navigation.ts
    // dispatchIcimsContinueRequest, which that filler answers by pressing its own Continue), with its advance checks.
    if (target.site === 'icims' && type === 'continue' && (0, _icimsNavigation.dispatchIcimsContinueRequest)()) {
      setTimeout(() => {
        _pagenation.getPaginationAdvanceCheck("icims")?.("next-button-800");
      }, 800);
      setTimeout(() => {
        _pagenation.getPaginationAdvanceCheck("icims")?.("next-button-1600");
      }, 1600);
      return true;
    }
    if (!(0, _navigationState.shouldClickNextPageButtonTarget)({
      targetType: target.type,
      currentStation: type,
      source: target.source
    })) return false;
    return clickNavigationTarget(target.site, target) !== false;
  } catch (error) {
    console.warn('[tia-engine] navigation press failed', error);
    return false;
  }
}

// -- Whether a Submit went through: sites/ats-job-applied-click.ts watchSubmission's DOM reading --

let armed = null;

/** 2026-12-10 (the audit's review, C-4): the document's history as the Navigation API lists it (`nav`: the frame's
 *  window.navigation): the ids of its entries, and the current one's; null where it offers none. */
export function historyOf(nav) {
  try {
    if (!nav || typeof nav.entries !== 'function' || !nav.currentEntry || typeof nav.currentEntry.id !== 'string') {
      return null;
    }
    return {
      ids: nav.entries().map(entry => entry && entry.id).filter(id => typeof id === 'string'),
      current: nav.currentEntry.id
    };
  } catch {
    return null;
  }
}

/** C-4: whether the success rule `ruleId`, read by the document's address alone, counts for the Submit pressed when the
 *  document's history was `atPress` (historyOf then), its history being `now`. Never once the document went Back or
 *  Forward to another of its pages there at the press: an older page's route (an earlier application's thank-you) is
 *  never this Submit's. Mphasis's thank-you route, which names no job of its own (the reference tied it to the
 *  network receipt's emplRefrlSeq, which the extension does not read), only on a page of the document made since the
 *  press (pushed or replaced then), which its history must say. */
export function routeCountsAfterPress(ruleId, atPress, now) {
  const known = !!atPress && !!now;
  if (known && now.current !== atPress.current && atPress.ids.includes(now.current)) return false;
  if (ruleId === MPHASIS_THANK_YOU_ROUTE_RULE) return known && !atPress.ids.includes(now.current);
  return true;
}

/** Arms the reference's watch of a Submit pressed now (watchSubmission): the page's address and the completion matches
 *  already shown (its baseline), which no later reading counts again. 2026-12-10 (the audit's review, C-4): and the
 *  document's history then (historyOf). */
export function armSubmission() {
  const site = submissionSiteNow();
  if (!site) {
    armed = null;
    return false;
  }
  const href = window.location.href;
  let baseline = [];
  try {
    baseline = (0, _atsSubmissionRules.findCompletionMatches)(document, site, href, {
      domBaseline: true
    });
  } catch {
    baseline = [];
  }
  armed = {
    site,
    href,
    baseline,
    history: historyOf((window as any).navigation)
  };
  return true;
}
function newMatches() {
  if (!armed) return [];
  let matches = [];
  try {
    matches = (0, _atsSubmissionRules.findCompletionMatches)(document, armed.site, armed.href, {});
  } catch {
    return [];
  }
  return matches.filter(match => !armed.baseline.some(seen => seen.ruleId === match.ruleId && seen.signature === match.signature));
}

/** The confirmation elements the reference's success rules find since the Submit was armed (findCompletionMatches,
 *  less its baseline): none while nothing is armed. */
export function submissionSigns() {
  return newMatches().map(match => match.node).filter(node => node && node.nodeType === 1);
}

/** Whether the document's own address, moved on from `armedHref` (the page that pressed Submit), is the page after
 *  submitting by one of the reference's success rules that read the address alone. 2026-12-10 (the audit's review,
 *  C-4): on a page of the document's history the press led to (routeCountsAfterPress). */
export function submissionRouteConfirms(armedHref) {
  if (!armed || armed.href !== armedHref) return false;
  const now = historyOf((window as any).navigation);
  return newMatches().some(match => !match.node && routeCountsAfterPress(match.ruleId, armed.history, now));
}

/** 2026-12-10 (the audit's S2-02 (b)): whether the reference's rules read the site's success in its pages (a rule with
 *  an element or an address of its own), not only from its network (networkOnly: BrassRing's receipt), nor not at all
 *  (no rule of the site's). The extension's run then never tells the person to submit again when nothing it can read
 *  came (src/content/runtime.ts successUnread). `site`: the frame's (submissionSiteNow), unless named. */
export function submissionReadsSuccess(site = submissionSiteNow()) {
  const rules = _atsSubmissionRules.ATS_SUBMISSION_RULES;
  const rule = site && Object.prototype.hasOwnProperty.call(rules, site) ? rules[site] : null;
  return !!rule && (rule.success || []).some(success => !success.networkOnly);
}

/** The site's submission errors a person can see now, with words (ATS_SUBMISSION_RULES[site].errors). */
export function submissionErrors() {
  const site = submissionSiteNow();
  const rule = site ? _atsSubmissionRules.ATS_SUBMISSION_RULES[site] : null;
  if (!rule) return [];
  return (rule.errors || []).flatMap(selector => {
    try {
      return Array.from(document.querySelectorAll(selector));
    } catch {
      return [];
    }
  }).filter(element => (0, _atsSubmissionRules.isSubmissionElementVisible)(element) && (0, _atsSubmissionRules.submissionText)(element));
}

/** A person's own click on the site's Submit arms the watch too, as bindAtsJobAppliedClick bound it (a click whose path
 *  holds the rule's button). Bound once per document. */
let clicksBound = false;
function bindSubmitClicks() {
  if (clicksBound) return;
  clicksBound = true;
  document.addEventListener('click', event => {
    const site = submissionSiteNow();
    const rule = site ? _atsSubmissionRules.ATS_SUBMISSION_RULES[site] : null;
    if (!rule || !rule.button) return;
    try {
      const onButton = event.composedPath().some((node: HTMLElement) => node && node.nodeType === 1 && node.ownerDocument === document && node.closest(rule.button));
      if (onButton) armSubmission();
    } catch {
      // A path the rule cannot read arms nothing.
    }
  }, true);
}

// -- When the step changed: hooks/usePaginationObserver.js --

let turns = 0;
const turnListeners = new Set();
let observing = null;
function turned() {
  turns += 1;
  for (const listener of [...turnListeners]) {
    try {
      listener();
    } catch {
      // A listener that throws hears no more of this turn.
    }
  }
}

/** Starts the reference's page-change watch for the site, as usePaginationObserver registered it once Autofill was
 *  pressed (OBSERVER_LIST[site](handlePageChange, true), and Oracle's continue event): each page change it would have
 *  filled again is a turn. Once per document. */
function observe() {
  if (observing) return observing;
  const site = siteNow();
  const stops = [];
  const factory = site ? _pagenation.OBSERVER_LIST[site] : undefined;
  if (typeof factory === 'function') {
    try {
      const controls = factory(pageInfo => {
        if (pageInfo?.clearOnly) return false;
        turned();
        return true;
      }, true) || [];
      if (typeof controls[0] === 'function') controls[0]();
      if (typeof controls[1] === 'function') stops.push(controls[1]);
    } catch (error) {
      console.warn('[tia-engine] page-change watch failed', error);
    }
  }
  if (site === 'oraclecloud') {
    const onContinue = event => {
      try {
        const previousIndex = Number(event instanceof CustomEvent && event.detail ? event.detail.previousIndex : NaN);
        const stepState = (0, _pagenation.getOracleCloudStepState)();
        if (!stepState.isApplySection || stepState.isTerminal || Number.isFinite(previousIndex) && stepState.index <= previousIndex) return;
        turned();
      } catch {
        // An unreadable step is no turn.
      }
    };
    window.addEventListener(_pagenation.ORACLE_CLOUD_CONTINUE_EVENT, onContinue);
    stops.push(() => window.removeEventListener(_pagenation.ORACLE_CLOUD_CONTINUE_EVENT, onContinue));
  }
  observing = {
    paginated: typeof factory === 'function',
    stop: () => stops.forEach(stop => stop())
  };
  return observing;
}

/** The navigation the driver offers the extension's run in this frame (entries/content.ts). */
export function createNavigation() {
  return {
    target: navigationTarget,
    press: pressNavigationTarget,
    /** 2026-12-10 (the audit's S2-01): the reference's submission rules' name for the site (submissionSiteForTarget), or
     *  null: carried with the extension's arm of a Submit, so the page after it, a new document, is read by its rules
     *  (driver/confirm.ts). */
    site: submissionSiteNow,
    /** 2026-12-10 (S2-02 (b)): submissionReadsSuccess, for the frame's site alone. */
    readsSuccess: () => submissionReadsSuccess(),
    signs: submissionSigns,
    routeConfirms: submissionRouteConfirms,
    errors: submissionErrors,
    /** Whether the reference watched this site's pages change (it has an OBSERVER_LIST entry). */
    paginated() {
      return observe().paginated;
    },
    /** How many page changes the reference's watch saw in this document. */
    turns() {
      observe();
      bindSubmitClicks();
      return turns;
    },
    /** Hears each page change the reference's watch sees; answers the unsubscribe. */
    onTurn(listener) {
      observe();
      turnListeners.add(listener);
      return () => turnListeners.delete(listener);
    }
  };
}
