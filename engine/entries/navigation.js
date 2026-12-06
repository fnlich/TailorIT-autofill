// The reference's own navigation, for the extension's run in a frame the engine fills (engine/README.md "Next, Submit
// and the confirmation"): which control moves an application on and how it is pressed, as the reference's
// "Continue To The Next Page" / "Submit Application" button found and pressed it (components/NextPageButton/index.js),
// when its step changed (core/pagenation.js OBSERVER_LIST, as hooks/usePaginationObserver.js registered it), and whether
// a Submit went through (contents/sites/ats-submission-rules.js, as contents/sites/ats-job-applied-click.js watched it).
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
import * as _rules from '~contents/sites/walton/rules';
import * as _rules2 from '~contents/sites/taxcreditco/rules';
import * as _rules3 from '~contents/sites/adp-taxcredits/rules';
import * as _rules4 from '~contents/sites/jobcredits/rules';
import * as _assessmentNavigation from '~contents/sites/icims/assessment-navigation';
import * as _icimsAuth from '~core/icims-auth';
import * as _auth from '~contents/sites/icims/auth';
import * as _navigation from '~contents/sites/recruitee/navigation';
import * as _navigation2 from '~contents/sites/successfactors/navigation';
import * as _signinContinuation from '~contents/sites/successfactors/signin-continuation';
import * as _navigation3 from '~contents/sites/zohorecruit/navigation';
import * as _navigation4 from '~contents/sites/recruiterflow/navigation';
import * as _navigation5 from '~contents/sites/pinpointhq/navigation';
import * as _navigation6 from '~contents/sites/avature/navigation';
import * as _navigation7 from '~contents/sites/JobScore/navigation';
import * as _navigation8 from '~contents/sites/freshteam/navigation';
import * as _submitTracking from '~contents/sites/rippling/submit-tracking';
import * as _atsSubmissionRules from '~contents/sites/ats-submission-rules';
import * as _navigation9 from '~contents/sites/tiktok/navigation';
import * as _registrationForm from '~contents/sites/taleo/registration-form';
import * as _target from '~contents/crawler/target';
import * as _finalSubmission from '~contents/sites/icims/final-submission';
import * as _auth2 from '~contents/sites/dayforce/auth';
import * as _navigation10 from '~contents/sites/dayforce/navigation';
import * as _google from '~contents/sites/google';
import * as _walmart from '~contents/sites/walmart';
import * as _pagenation from '~core/pagenation';
import * as _navigationState from '~components/NextPageButton/navigation-state';
import * as _isolvedNavigation from '~components/NextPageButton/isolved-navigation';
import * as _icimsNavigation from '~components/NextPageButton/icims-navigation';
import * as _inlineAuth from '~contents/sites/isolved/inline-auth';

// -- verbatim: components/NextPageButton/index.js, its module-level helpers (its click telemetry and button text left out) --
let SUCCESSFACTORS_NEXT_BUTTON_SELECTOR = 'button[title="Next"][name="Next"][type="button"]',
  SUCCESSFACTORS_SUBMIT_BUTTON_SELECTOR = 'button[type="submit"][value="apply"], span[role="button"][id*="_submitBtn"], span[role="button"].rcmSaveButton',
  SUCCESSFACTORS_NAV_BUTTON_SELECTOR = `${SUCCESSFACTORS_NEXT_BUTTON_SELECTOR}, ${SUCCESSFACTORS_SUBMIT_BUTTON_SELECTOR}`,
  AMAZON_NAV_BUTTON_SELECTOR = "button[data-direct-call-identifier], a#save-and-continue-form-button, a.btn.btn-primary.mt-5, button.btn.btn-primary, div.form-group.submit-button button, div.form-group.submit-button a",
  AMAZON_ACTIVE_FORM_SELECTOR = ".application-content .question-form.active, .question-form.active";
let isElementVisible = element => {
    if (!element) return false;
    let hasCheckVisibility = "function" == typeof element.checkVisibility;
    return hasCheckVisibility ? element.checkVisibility() ?? false : !!element.offsetParent
  },
  getButtonLabel = button => (button.innerText?.trim()
    || button.textContent?.trim()
    || button.getAttribute("value")?.trim()
    || button.getAttribute("aria-label")?.trim()
    || "").toLowerCase(),
  getDefaultButtonType = button => {
    let buttonText = getButtonLabel(button),
      ariaLabel = button.getAttribute("aria-label")?.trim().toLowerCase() ?? "",
      isSubmit = "submit" === buttonText
        || "apply" === buttonText
        || buttonText.includes("submit")
        || "submit" === ariaLabel
        || ariaLabel.includes("submit");
    return isSubmit ? "submit" : "continue"
  },
  getIcimsButtonType = button => "submit" === (0, _finalSubmission.classifyIcimsFinalSubmission)(button.ownerDocument) ? "submit" : "continue",
  getGoogleButtonType = button => {
    let buttonText = (button.innerText ?? button.textContent ?? "").trim().toLowerCase(),
      ariaLabel = (button.getAttribute("aria-label") ?? "").trim().toLowerCase(),
      isContinue = buttonText.includes("continue") || ariaLabel.includes("continue");
    if (isContinue) return "continue";
    let isApply = "apply" === buttonText || "apply" === ariaLabel;
    if (isApply) return "submit";
    let isSubmit = "submit" === buttonText
      || buttonText.includes("submit")
      || "submit" === buttonText.toLowerCase()
      || "submit" === ariaLabel
      || ariaLabel.includes("submit");
    return isSubmit ? "submit" : "continue"
  },
  getJobdivaButtonType = button => {
    let buttonText = getButtonLabel(button);
    if ("next" === buttonText || buttonText.includes("continue")) return "continue";
    if (buttonText.includes("submit")
      || buttonText.includes("application")
      || "save" === buttonText
      || button.closest(".job-app-btns"))
      return "submit";
    let stepTitle = document.querySelector(".jd-reg-title span"),
      stepMatch = stepTitle?.textContent?.match(/Step\s+(\d+)\s+of\s+(\d+)/i);
    if (stepMatch) {
      let currentStep = Number(stepMatch[1]),
        totalSteps = Number(stepMatch[2]);
      if (Number.isFinite(currentStep) && Number.isFinite(totalSteps) && currentStep >= totalSteps) return "submit"
    }
    return "continue"
  },
  getIsolvedButtonType = button => {
    let buttonId = button.getAttribute("id")?.trim().toLowerCase();
    if ("apply" === buttonId || "apply_button" === buttonId) return "continue";
    let buttonText = getButtonLabel(button),
      ariaLabel = (button.getAttribute("aria-label") ?? "").trim().toLowerCase(),
      buttonLabel = buttonText || ariaLabel;
    if ("submit" === buttonLabel || "apply" === buttonLabel || buttonLabel.includes("submit") || buttonLabel.includes("apply")) return "submit";
    if (buttonLabel.includes("proceed to next step")
      || buttonLabel.includes("continue")
      || "next" === buttonLabel
      || buttonLabel.includes("next step"))
      return "continue";
    let nextStep = document.querySelector("#steps .step.current + .step");
    return nextStep?.getAttribute("data-file") === "submit" ? "submit" : "continue"
  },
  getJacobsButtonType = button => {
    let stepState = (0, _pagenation.getJacobsStepState)();
    return stepState
      ? "submit" === stepState.title || stepState.title.includes("submit") ? "submit" : "continue"
      : getDefaultButtonType(button)
  },
  getJobviteButtonType = button => {
    if ((0, _pagenation.isJobviteConsentAcceptButton)(button)) return "continue";
    if (button instanceof HTMLButtonElement) {
      let typeAttribute = (button.type || button.getAttribute("type") || "").trim().toLowerCase();
      return "submit" === typeAttribute ? "submit" : "continue"
    }
    return getDefaultButtonType(button)
  },
  getSuccessFactorsButtonType = button => {
    let buttonId = button.getAttribute("id") ?? "",
      buttonText = getButtonLabel(button),
      buttonValue = button.getAttribute("value")?.trim().toLowerCase() ?? "";
    return buttonId.includes("_submitBtn") || "apply" === buttonValue || buttonText.includes("apply")
      ? "submit"
      : getDefaultButtonType(button)
  },
  getIcimsDocuments = () => {
    let documents = [document];
    if (window.self !== window.top) return documents;
    let iframes = Array.from(document.querySelectorAll("iframe"));
    for (let iframe of iframes)
      if ((0, _icimsNavigation.isVisibleIcimsNavigationFrame)(iframe))
        try {
          let frameDocument = iframe.contentDocument ?? iframe.contentWindow?.document;
          if (!frameDocument) continue;
          documents.push(frameDocument)
        } catch {}
    return documents
  },
  collectNestedIcimsDocuments = rootDocuments => {
    let documents = [...rootDocuments];
    for (let i = 0; i < documents.length && i < 20; i++)
      for (let iframe of Array.from(documents[i].querySelectorAll("iframe")))
        if ((0, _icimsNavigation.isVisibleIcimsNavigationFrame)(iframe))
          try {
            let frameDocument = iframe.contentDocument;
            frameDocument && !documents.includes(frameDocument) && documents.push(frameDocument)
          } catch {}
    return documents
  },
  getIcimsPacketStep = doc => {
    let stepBadge = doc.querySelector(".iCIMS_PageStepText .iCIMS_Badge"),
      stepText = stepBadge?.textContent?.replace(/\s/g, "") || "";
    return stepBadge && isElementVisible(stepBadge) && /^\d+\/\d+$/.test(stepText) ? stepText : ""
  },
  getIcimsNavigationType = (forDisplay = false) => {
    for (let doc of getIcimsDocuments()) {
      if ((0, _assessmentNavigation.isIcimsAssessmentPage)(doc.URL)) {
        let assessmentContinueButton = (0, _assessmentNavigation.getIcimsAssessmentContinueButton)(doc);
        if (assessmentContinueButton) return "continue";
        continue
      }
      let actionType = (forDisplay
        ? _finalSubmission.getIcimsNavigationDisplayAction(doc)
        : _finalSubmission.getIcimsNavigationAction(doc))?.type;
      if ("submitted" === actionType) break;
      if ("continue" === actionType || "submit" === actionType) return actionType;
      if (_finalSubmission.getIcimsJobRoute(doc.defaultView?.location.href || "")?.step === "login"
        && doc.querySelector("form#enterEmailForm"))
        return "continue"
    }
    return null
  },
  getElementText = element => (element.textContent || element.getAttribute("value") || element.getAttribute("aria-label") || "").trim()
    .toLowerCase(),
  findFirstVisibleElement = elements => elements.find(element => !(!isElementVisible(element) || element.closest("#tailorit-helper-id"))) ?? null,
  filterVisibleElements = elements => elements.filter(element => !(!isElementVisible(element) || element.closest("#tailorit-helper-id"))),
  isClickableElement = element => {
    if (element.closest("#tailorit-helper-id")) return false;
    let control = element;
    if (control.disabled
      || null != element.getAttribute("disabled")
      || "true" === element.getAttribute("aria-disabled")
      || "true" === element.getAttribute("aria-hidden")
      || element.hidden)
      return false;
    let computedStyle = element.ownerDocument?.defaultView?.getComputedStyle?.(element);
    if (computedStyle?.display === "none" || computedStyle?.visibility === "hidden") return false;
    let rect = element.getBoundingClientRect?.();
    return !!(rect && rect.width > 0 && rect.height > 0)
  },
  getAmazonNavigationCandidates = () => {
    let candidates = new Set,
      activeForms = Array.from(document.querySelectorAll(AMAZON_ACTIVE_FORM_SELECTOR));
    for (let activeForm of activeForms)
      for (let formButton of Array.from(activeForm.querySelectorAll(AMAZON_NAV_BUTTON_SELECTOR)))
        candidates.add(formButton);
    if (0 === candidates.size) for (let pageButton of Array.from(document.querySelectorAll(AMAZON_NAV_BUTTON_SELECTOR)))
      candidates.add(pageButton);
    return Array.from(candidates)
  },
  getAmazonNavigationButton = () => {
    let candidates = getAmazonNavigationCandidates(),
      clickableCandidates = candidates.filter(isClickableElement),
      isAdvanceButton = button => {
        let buttonText = getButtonLabel(button);
        return "save-and-continue-form-button" === button.getAttribute("id")
          || "continue" === buttonText
          || buttonText.includes("continue")
          || "submit" === buttonText
          || buttonText.includes("submit")
          || "apply" === buttonText
          || buttonText.includes("apply")
      };
    return clickableCandidates.find(candidate => !!candidate.closest("div.form-group.submit-button") && isAdvanceButton(candidate))
      || clickableCandidates.find(isAdvanceButton)
      || clickableCandidates[0]
      || null
  },
  scrollIntoViewAndClick = button => {
    button.scrollIntoView?.({ block: "center", inline: "nearest" }),
      button.focus?.({ preventScroll: true }),
      button.click()
  },
  findLastVisibleElement = elements => {
    let visibleElements = filterVisibleElements(elements);
    return visibleElements.length > 0 ? visibleElements[visibleElements.length - 1] : null
  },
  simulateMouseClick = element => {
    let mouseEventInit = { bubbles: true, cancelable: true, composed: true, view: window };
    element.focus?.(),
      element.dispatchEvent(new MouseEvent("pointerdown", mouseEventInit)),
      element.dispatchEvent(new MouseEvent("mousedown", mouseEventInit)),
      element.dispatchEvent(new MouseEvent("pointerup", mouseEventInit)),
      element.dispatchEvent(new MouseEvent("mouseup", mouseEventInit)),
      element.click()
  },
  resolveSmartRecruitersButton = hostElement => {
    let shadowButton = hostElement.shadowRoot?.querySelector("button.c-spl-button");
    return shadowButton ?? hostElement
  },
  getAdpRecruitingButtonType = button => {
    let buttonText = getElementText(button);
    return buttonText.includes("submit application") || "submit" === buttonText ? "submit" : "continue"
  },
  getAdpRecruitingNavigationButton = () => {
    let pagerNextButton = findLastVisibleElement(Array.from(document.querySelectorAll('[data-dojo-attach-point="thePagerDualNext"], [data-dojo-attach-point="thePagerNext"]')));
    if (pagerNextButton) return { element: pagerNextButton, type: "continue" };
    let goButtons = filterVisibleElements(Array.from(document.querySelectorAll("div.appGo.center"))
      .filter(goElement => !goElement.classList.contains("appBack")
        && "thePagerDualPrev" !== goElement.getAttribute("data-dojo-attach-point")));
    if (goButtons.length > 0) {
      let lastGoButton = goButtons[goButtons.length - 1],
        goButton = lastGoButton;
      return { element: goButton, type: getAdpRecruitingButtonType(goButton) }
    }
    let submitButton = findFirstVisibleElement(Array.from(document.querySelectorAll('button, input[type="submit"], input[type="button"], [role="button"]'))
      .filter(candidate => {
        let candidateText = getElementText(candidate);
        return candidateText.includes("submit application") || "submit" === candidateText
      }));
    return submitButton ? { element: submitButton, type: "submit" } : null
  },
  getAdpWorkforceNowNavigationButton = () => {
    let nextFooterButton = document.getElementById("ja_sv_cw_next_footer_btn");
    if (nextFooterButton && isElementVisible(nextFooterButton)) return { element: nextFooterButton, type: getDefaultButtonType(nextFooterButton) };
    let recaptchaContinueButton = document.querySelector(_pagenation.ADP_WORKFORCENOW_RECAPTCHA_CONTINUE_BUTTON_SELECTOR);
    if (recaptchaContinueButton && isElementVisible(recaptchaContinueButton)) return { element: recaptchaContinueButton, type: "continue" };
    let submitButton = findFirstVisibleElement(Array.from(document.querySelectorAll('button, input[type="submit"], input[type="button"], [role="button"]'))
      .filter(candidate => getElementText(candidate).includes("submit")));
    return submitButton ? { element: submitButton, type: "submit" } : null
  },
  getAdpMyJobsNavigationButton = () => {
    let visibleButtons = filterVisibleElements(Array.from(document.querySelectorAll(_pagenation.ADP_MYJOBS_ADVANCE_BUTTON_SELECTOR))),
      advanceButton = visibleButtons.find(button => (0, _pagenation.isAdpMyJobsAdvanceButton)(button)) || null;
    return advanceButton ? { element: advanceButton, type: getDefaultButtonType(advanceButton) } : null
  },
  getPaycomOnlineNavigationButton = buttonConfig => {
    let visibleButtons = filterVisibleElements(Array.from(document.querySelectorAll(buttonConfig.selector))),
      advanceButton = visibleButtons.find(button => (0, _pagenation.isPaycomOnlineAdvanceButton)(button)) || null;
    return advanceButton ? { element: advanceButton, type: buttonConfig.getButtonType(advanceButton) } : null
  },
  getCiscoNavigationButton = buttonConfig => {
    let visibleButtons = filterVisibleElements(Array.from(document.querySelectorAll(buttonConfig.selector))),
      submitButton = visibleButtons.find(button => "submit" === buttonConfig.getButtonType(button)),
      targetButton = submitButton
        || visibleButtons[0]
        || findFirstVisibleElement(Array.from(document.querySelectorAll(buttonConfig.selector)));
    return targetButton ? { element: targetButton, type: buttonConfig.getButtonType(targetButton) } : null
  },
  getIcimsNavigationButton = () => {
    for (let doc of getIcimsDocuments()) {
      let navigationAction = (0, _finalSubmission.getIcimsNavigationAction)(doc);
      if (navigationAction?.element && "submitted" !== navigationAction.type)
        return {
          element: navigationAction.element,
          type: navigationAction.type,
          buttonText: navigationAction.label
        };
      let assessmentContinueButton = (0, _assessmentNavigation.getIcimsAssessmentContinueButton)(doc);
      if (assessmentContinueButton) return { element: assessmentContinueButton, type: "continue" }
    }
    return null
  },
  getSuccessFactorsNavigationButton = () => {
    let signInButton = (0, _navigation2.getSuccessFactorsSignInButton)();
    if (signInButton) return { element: signInButton, type: "continue", buttonText: "Sign In" };
    let nextButton = findFirstVisibleElement(Array.from(document.querySelectorAll(SUCCESSFACTORS_NEXT_BUTTON_SELECTOR)));
    if (nextButton) return { element: nextButton, type: "continue" };
    let submitButton = filterVisibleElements(Array.from(document.querySelectorAll(SUCCESSFACTORS_SUBMIT_BUTTON_SELECTOR)))
      .find(button => "submit" === getSuccessFactorsButtonType(button));
    return submitButton ? { element: submitButton, type: "submit" } : null
  },
  getTaleoNavigationButton = currentTabUrl => {
    if ((0, _registrationForm.isTaleoCandidateLoginPage)(document.location)) {
      let loginButton = (0, _registrationForm.getTaleoLoginButton)(document, currentTabUrl);
      return loginButton ? { element: loginButton, type: "continue", buttonText: "Login" } : null
    }
    let submitButton = Array.from(document.querySelectorAll('form#TBE_theForm button[type="submit"], form#TBE_theForm input[type="submit"][value="Submit"]'))
      .find(submitCandidate => isElementVisible(submitCandidate)
        && !submitCandidate.closest("#tailorit-helper-id")
        && /^submit(?: application)?$/i.test((submitCandidate.textContent || submitCandidate.getAttribute("value") || "").trim()));
    if (submitButton)
      return submitButton.disabled
        || submitButton.matches?.(":disabled")
        || "true" === submitButton.getAttribute("aria-disabled")
        ? null
        : { element: submitButton, type: "submit" };
    let nextButton = Array.from(document.querySelectorAll(_pagenation.TALEO_CWS_V2_NEXT_BUTTON_SELECTOR))
      .find(nextCandidate => isElementVisible(nextCandidate)
        && !nextCandidate.closest("#tailorit-helper-id")
        && "true" !== nextCandidate.getAttribute("aria-disabled"));
    if (nextButton) return { element: nextButton, type: "continue" };
    let saveAndContinueButton = Array.from(document.querySelectorAll(_pagenation.TALEO_CLASSIC_SAVE_AND_CONTINUE_SELECTOR))
      .find(saveCandidate => isElementVisible(saveCandidate)
        && !saveCandidate.closest("#tailorit-helper-id")
        && !saveCandidate.disabled
        && !saveCandidate.matches?.(":disabled")
        && "true" !== saveCandidate.getAttribute("aria-disabled"));
    return saveAndContinueButton ? { element: saveAndContinueButton, type: "continue" } : null
  },
  NAVIGATION_BUTTON_CONFIGS = {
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
    oraclecloud: { selector: 'button, [role="button"]', getButtonType: getDefaultButtonType },
    tesla: {
      selector: 'button[name="next"], button[type="submit"]',
      getButtonType: getDefaultButtonType
    },
    adobe: {
      selector: 'button[type="submit"], button#next.btn-next, button[aria-label="Next"], button[aria-label="Submit"]',
      getButtonType: getDefaultButtonType
    },
    amazon: { selector: AMAZON_NAV_BUTTON_SELECTOR, getButtonType: getDefaultButtonType },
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
    hrmdirect: { selector: 'button[type="submit"]', getButtonType: getDefaultButtonType },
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
  };
// -- end verbatim --

/** components/NextPageButton/index.js getNavigationTarget, as the component defined it (its icimsAuthPageMode read
 *  from the address, its URL store's current tab address being this frame's). */
function getNavigationTarget() {
  const icimsAuthPageMode = (0, _icimsAuth.getIcimsAuthPageMode)(window.location.href);
        let currentTargetName = (0, _target.getTargetName)();
        if ("adpTaxCredits" === currentTargetName) {
          let adpTaxCreditsButton = (0, _rules3.getNavigationButton)();
          return adpTaxCreditsButton ? { ...adpTaxCreditsButton, suppressClickTracking: true } : null
        }
        if ("taxcreditco" === currentTargetName) {
          let taxCreditCoButton = (0, _rules2.getNavigationButton)();
          return taxCreditCoButton ? { ...taxCreditCoButton, suppressClickTracking: true } : null
        }
        if ("walton" === currentTargetName) {
          let waltonButton = (0, _rules.getNavigationButton)();
          return waltonButton ? { ...waltonButton, suppressClickTracking: true } : null
        }
        if ("jobcredits" === currentTargetName) {
          let jobCreditsContinueButton = (0, _rules4.getContinueButton)();
          return jobCreditsContinueButton ? {
            element: jobCreditsContinueButton,
            type: "continue",
            suppressClickTracking: true
          } : null
        }
        if ("zohorecruit" === currentTargetName) return (0, _navigation3.getZohoNavigationButton)();
        if ("recruitee" === currentTargetName) {
          let recruiteeSubmitButton = (0, _navigation.getRecruiteeSubmitButton)();
          return recruiteeSubmitButton ? { element: recruiteeSubmitButton, type: "submit" } : null
        }
        if ("recruiterflow" === currentTargetName) {
          let recruiterflowSubmitButton = (0, _navigation4.getRecruiterflowSubmitButton)();
          return recruiterflowSubmitButton ? { element: recruiterflowSubmitButton, type: "submit" } : null
        }
        if ("pinpointhq" === currentTargetName) {
          let pinpointSubmitButton = (0, _navigation5.getPinpointSubmitButton)();
          return pinpointSubmitButton ? { element: pinpointSubmitButton, type: "submit" } : null
        }
        if ("tiktok" === currentTargetName) {
          let tiktokSubmitButton = (0, _navigation9.getTikTokSubmitButton)();
          return tiktokSubmitButton ? { element: tiktokSubmitButton, type: "submit" } : null
        }
        if ("avature" === currentTargetName) {
          let avatureContinueButton = (0, _navigation6.getAvatureContinueButton)();
          return avatureContinueButton ? { element: avatureContinueButton, type: "continue" } : null
        }
        if ("jobscore" === currentTargetName) return (0, _navigation7.getJobScoreNavigationButton)();
        if ("rippling" === currentTargetName) {
          let ripplingSubmitControl = (0, _submitTracking.getRipplingSubmitControl)();
          return ripplingSubmitControl
            && (0, _submitTracking.resolveRipplingSubmitButton)(ripplingSubmitControl) === ripplingSubmitControl
            ? { element: ripplingSubmitControl, type: "submit" }
            : null
        }
        if ("freshteam" === currentTargetName) {
          let freshteamSubmitButton = (0, _navigation8.getFreshteamSubmitButton)();
          return freshteamSubmitButton && isElementVisible(freshteamSubmitButton)
            ? { element: freshteamSubmitButton, type: "submit" }
            : null
        }
        if ("adpRecruiting" === currentTargetName) return getAdpRecruitingNavigationButton();
        if ("adpWorkforceNow" === currentTargetName) return getAdpWorkforceNowNavigationButton();
        if ("adpMyJobs" === currentTargetName) return getAdpMyJobsNavigationButton();
        if ("walmart" === currentTargetName) {
          let walmartAdvanceButton = (0, _walmart.getCurrentAdvanceButton)();
          return walmartAdvanceButton ? { element: walmartAdvanceButton.element, type: walmartAdvanceButton.type } : null
        }
        if ("myworkday" === currentTargetName) return (0, _navigationState.getWorkdayNextPageButtonTarget)(document);
        if ("taleo" === currentTargetName) return getTaleoNavigationButton(window.location.href);
        let buttonConfig = NAVIGATION_BUTTON_CONFIGS[currentTargetName];
        if (!buttonConfig) return null;
        if ("icims" === currentTargetName && icimsAuthPageMode) {
          let authNavigationTarget = (0, _auth.getIcimsAuthNavigationTarget)(document, window.location.href);
          return authNavigationTarget
            ? {
              element: authNavigationTarget.element,
              type: "continue",
              buttonText: authNavigationTarget.buttonText,
              suppressClickTracking: true
            }
            : null
        }
        if ("icims" === currentTargetName) return getIcimsNavigationButton();
        if ("jobvite" === currentTargetName) {
          let jobviteButtons = Array.from(document.querySelectorAll(buttonConfig.selector)),
            visibleJobviteButtons = filterVisibleElements(jobviteButtons),
            jobviteButton = visibleJobviteButtons[0] || jobviteButtons[0] || null;
          return jobviteButton ? { element: jobviteButton, type: buttonConfig.getButtonType(jobviteButton) } : null
        }
        if ("google" === currentTargetName) {
          let googleAdvanceButton = (0, _google.getCurrentAdvanceButton)();
          if (googleAdvanceButton) return { element: googleAdvanceButton.element, type: googleAdvanceButton.type }
        }
        if ("successfactors" === currentTargetName) return getSuccessFactorsNavigationButton();
        let targetButton = null;
        if ("oraclecloud" === currentTargetName) {
          let oracleButtons = Array.from(document.querySelectorAll(buttonConfig.selector)),
            oracleCandidates = oracleButtons.filter(button => {
              if (!isElementVisible(button) || button.closest("#tailorit-helper-id")) return false;
              let buttonText = button.innerText?.trim().toLowerCase() ?? "",
                ariaLabel = button.getAttribute("aria-label")?.trim().toLowerCase() ?? "",
                isAdvanceButton = "submit" === buttonText
                  || "next" === buttonText
                  || "apply" === buttonText
                  || buttonText.includes("submit")
                  || buttonText.includes("next")
                  || "submit" === ariaLabel
                  || "next" === ariaLabel
                  || ariaLabel.includes("submit")
                  || ariaLabel.includes("next")
                  || "pageFooterNextButton" === button.getAttribute("data-automation-id")
                  || "bottom-navigation-next-button" === button.getAttribute("data-automation-id");
              return isAdvanceButton
            }),
            oracleSubmitButton = oracleCandidates.find(candidate => "submit" === buttonConfig.getButtonType(candidate));
          targetButton = oracleSubmitButton
            || oracleCandidates[0]
            || oracleButtons.find(oracleButton => "submit" === buttonConfig.getButtonType(oracleButton))
            || oracleButtons[0]
            || null
        } else if ("cisco" === currentTargetName) return getCiscoNavigationButton(buttonConfig);
        else if ("isolved" === currentTargetName) {
          if ((0, _inlineAuth.hasInlineAuthUI)()) {
            let emailContinueButton = (0, _inlineAuth.getInlineAuthEmailContinueButton)();
            return emailContinueButton ? { element: emailContinueButton, type: "continue" } : null
          }
          let verifyContactInfoButton = document.querySelector(".modal-content #verify_contact_info_button");
          if (verifyContactInfoButton && isElementVisible(verifyContactInfoButton)) targetButton = verifyContactInfoButton;
          else {
            let isolvedButtons = Array.from(document.querySelectorAll(buttonConfig.selector));
            targetButton = isolvedButtons.find(isolvedButton => isElementVisible(isolvedButton)) || null
          }
        } else if ("brassring" === currentTargetName) {
          let brassringButtons = Array.from(document.querySelectorAll(buttonConfig.selector));
          targetButton = brassringButtons.find(brassringButton => isElementVisible(brassringButton)) || null
        } else if ("amazon" === currentTargetName) targetButton = getAmazonNavigationButton();
        else if ("dayforce" === currentTargetName) {
          if ((0, _auth2.getDayforceAuthPageMode)()) return (0, _navigation10.getDayforceRegistrationNextTarget)();
          let dayforceButtons = Array.from(document.querySelectorAll(buttonConfig.selector));
          targetButton = findFirstVisibleElement(dayforceButtons)
        } else if ("jobdiva" === currentTargetName) {
          let jobdivaButtons = Array.from(document.querySelectorAll(buttonConfig.selector));
          targetButton = filterVisibleElements(jobdivaButtons)
              .find(jobdivaButton => (0, _pagenation.isJobdivaAdvanceButton)(jobdivaButton))
            || null
        } else if ("smartrecruiters" === currentTargetName) {
          let smartRecruitersButtons = Array.from(document.querySelectorAll(buttonConfig.selector));
          targetButton = filterVisibleElements(smartRecruitersButtons)
              .find(smartRecruitersButton => (0, _pagenation.isSmartRecruitersAdvanceButton)(smartRecruitersButton))
            || null
        } else {
          if ("paycomonline" === currentTargetName) return getPaycomOnlineNavigationButton(buttonConfig);
          targetButton = document.querySelector(buttonConfig.selector)
        }
        if (!targetButton && "amazon" === currentTargetName) {
          let submitButtonGroup = document.querySelector('div[class="form-group submit-button mt-5"], div.form-group.submit-button');
          submitButtonGroup && (targetButton = submitButtonGroup.querySelector("button, a"))
        }
        return targetButton
          ? {
            element: targetButton,
            type: buttonConfig.getButtonType(targetButton),
            buttonText: "isolved" === currentTargetName ? (0, _isolvedNavigation.getIsolvedQuickApplyButtonText)(targetButton) : undefined
          }
          : null
}

/** components/NextPageButton/index.js handleClick's per-site click of the target it found, as written there (with
 *  the helper's proxy click below in place of its trusted-click check). Answers false where the reference made no
 *  click. */
function clickNavigationTarget(currentTargetName, navigationTarget) {
          if ("rippling" === currentTargetName) {
            let ripplingSubmitButton = (0, _submitTracking.resolveRipplingSubmitButton)(navigationTarget.element);
            if (!ripplingSubmitButton
              || ripplingSubmitButton !== navigationTarget.element
              || !clickRipplingSubmitFromHelper(
                ripplingSubmitButton
              )) return false
          } else if ("adpWorkforceNow" === currentTargetName
            && "submit" === navigationTarget.type
            && navigationTarget.element.matches(_atsSubmissionRules.ATS_SUBMISSION_RULES["adp-workforcenow"].button)) {
            if (!clickAtsSubmitFromHelper(
              "adp-workforcenow",
              navigationTarget.element
            )) return false
          } else if ("google" === currentTargetName) (0, _google.clickAdvanceButton)(navigationTarget.element);
          else if ("walmart" === currentTargetName) {
            let walmartButton = navigationTarget.element;
            "submit" === navigationTarget.type
                && clickAtsSubmitFromHelper(
                  "walmart",
                  walmartButton
                )
              || (0, _walmart.clickAdvanceButton)(walmartButton),
              setTimeout(
                () => {
                  _pagenation.getPaginationAdvanceCheck("walmart")?.("next-button-800"),
                    window.dispatchEvent(new CustomEvent(_pagenation.WALMART_STEP_CHANGE_EVENT))
                },
                800
              ),
              setTimeout(
                () => {
                  _pagenation.getPaginationAdvanceCheck("walmart")?.("next-button-1600"),
                    window.dispatchEvent(new CustomEvent(_pagenation.WALMART_STEP_CHANGE_EVENT))
                },
                1600
              )
          } else if ("adpRecruiting" === currentTargetName) {
            let innerButton = navigationTarget.element.querySelector('button, input[type="submit"], input[type="button"], a, [role="button"]');
            simulateMouseClick(innerButton ?? navigationTarget.element)
          } else if ("adpMyJobs" === currentTargetName)
            navigationTarget.element.click(),
              setTimeout(
                () => {
                  _pagenation.getPaginationAdvanceCheck("adpMyJobs")?.("next-button-800")
                },
                800
              ),
              setTimeout(
                () => {
                  _pagenation.getPaginationAdvanceCheck("adpMyJobs")?.("next-button-1600")
                },
                1600
              );
          else if ("paycomonline" === currentTargetName)
            navigationTarget.element.click(),
              setTimeout(
                () => {
                  _pagenation.getPaginationAdvanceCheck("paycomonline")?.("next-button-800")
                },
                800
              ),
              setTimeout(
                () => {
                  _pagenation.getPaginationAdvanceCheck("paycomonline")?.("next-button-1600")
                },
                1600
              );
          else if ("cisco" === currentTargetName)
            navigationTarget.element.click(),
              setTimeout(
                () => {
                  window.dispatchEvent(new CustomEvent(_pagenation.CISCO_STEP_CHANGE_EVENT))
                },
                400
              ),
              setTimeout(
                () => {
                  window.dispatchEvent(new CustomEvent(_pagenation.CISCO_STEP_CHANGE_EVENT))
                },
                1e3
              );
          else if ("myworkday" === currentTargetName)
            navigationTarget.element.click(),
              setTimeout(
                () => {
                  _pagenation.getPaginationAdvanceCheck("myworkday")?.("next-button-800")
                },
                800
              ),
              setTimeout(
                () => {
                  _pagenation.getPaginationAdvanceCheck("myworkday")?.("next-button-1600")
                },
                1600
              );
          else if ("oraclecloud" === currentTargetName) {
            let pendingAutofillStep = (0, _pagenation.saveOracleCloudPendingAutofillForCurrentStep)();
            navigationTarget.element.click(),
              setTimeout(
                () => {
                  _pagenation.getPaginationAdvanceCheck("oraclecloud")?.("next-button-800")
                },
                800
              ),
              setTimeout(
                () => {
                  _pagenation.getPaginationAdvanceCheck("oraclecloud")?.("next-button-1600"),
                    window.dispatchEvent(new CustomEvent(
                      _pagenation.ORACLE_CLOUD_CONTINUE_EVENT,
                      { detail: { previousIndex: pendingAutofillStep.index } }
                    ))
                },
                1600
              )
          } else
            "jacobs" === currentTargetName
              ? (navigationTarget.element.click(),
                setTimeout(() => {
                  _pagenation.getPaginationAdvanceCheck("jacobs")?.("next-button-800")
                }, 800),
                setTimeout(
                  () => {
                    _pagenation.getPaginationAdvanceCheck("jacobs")?.("next-button-1600")
                  },
                  1600
                ))
              : "amazon" === currentTargetName
                ? scrollIntoViewAndClick(navigationTarget.element)
                : "smartrecruiters" === currentTargetName
                  ? (_pagenation.getPaginationAdvanceCheck("smartrecruiters")?.(_pagenation.SMARTRECRUITERS_PREPARE_ADVANCE_SOURCE),
                    resolveSmartRecruitersButton(navigationTarget.element).click(),
                    setTimeout(
                      () => {
                        _pagenation.getPaginationAdvanceCheck("smartrecruiters")?.("next-button-800")
                      },
                      800
                    ),
                    setTimeout(
                      () => {
                        _pagenation.getPaginationAdvanceCheck("smartrecruiters")?.("next-button-1600")
                      },
                      1600
                    ))
                  : "jobdiva" === currentTargetName
                    ? (navigationTarget.element.click(),
                      setTimeout(
                        () => {
                          _pagenation.getPaginationAdvanceCheck("jobdiva")?.("next-button-800")
                        },
                        800
                      ),
                      setTimeout(
                        () => {
                          _pagenation.getPaginationAdvanceCheck("jobdiva")?.("next-button-1600")
                        },
                        1600
                      ))
                    : "successfactors" === currentTargetName
                      ? (navigationTarget.element === (0, _navigation2.getSuccessFactorsSignInButton)()
                        ? (0,
                          _signinContinuation.markSuccessFactorsSignInAutofillPending)()
                        : "continue" === navigationTarget.type && (0, _pagenation.markSuccessFactorsContinueAutofillPending)(),
                        navigationTarget.element.click(),
                        setTimeout(
                          () => {
                            _pagenation.getPaginationAdvanceCheck("successfactors")?.("next-button-800")
                          },
                          800
                        ),
                        setTimeout(
                          () => {
                            _pagenation.getPaginationAdvanceCheck("successfactors")?.("next-button-1600")
                          },
                          1600
                        ))
                      : "taleo" === currentTargetName
                        ? (console.info("[Taleo][navigation] proxy click", {
                          target: navigationTarget.element.matches(_pagenation.TALEO_CLASSIC_SAVE_AND_CONTINUE_SELECTOR)
                            ? "classic-save-and-continue"
                            : "cws-v2-next"
                        }),
                          navigationTarget.element.click(),
                          setTimeout(() => {
                            _pagenation.getPaginationAdvanceCheck("taleo")?.("next-button-800")
                          }, 800),
                          setTimeout(
                            () => {
                              _pagenation.getPaginationAdvanceCheck("taleo")?.("next-button-1600")
                            },
                            1600
                          ))
                        : navigationTarget.element.click();
  return true;
}

// -- What the reference's helper did around that click --

/** contents/sites/ats-job-applied-click.js clickAtsSubmitFromHelper, the helper button's proxy click of a site's Submit:
 *  its checks of the button, then the button's click. Its trusted-event check (the person's own click on the helper)
 *  and the proxy mark its submit tracking read are left out: the extension's run presses under its own checks, and the
 *  engine binds no tracking. */
function clickAtsSubmitFromHelper(site, button) {
  if (!button.isConnected || !(0, _atsSubmissionRules.isSubmissionElementVisible)(button)) return false;
  let rule = _atsSubmissionRules.ATS_SUBMISSION_RULES[site];
  if (("adp-workforcenow" === site || "walmart" === site) && !button.matches(rule.button)
    || "walmart" === site && !rule.matchesButton?.(button, (0, _atsSubmissionRules.submissionText)(button)))
    return false;
  button.click();
  return true;
}

/** contents/sites/ats-job-applied-click.js clickRipplingSubmitFromHelper. */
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
    if (button.matches(':disabled') || button.hasAttribute('disabled') || button.disabled === true
      || button.closest('[aria-disabled="true"]')) continue;
    if (!(0, _atsSubmissionRules.isSubmissionElementVisible)(button)) continue;
    const text = rule.buttonText || rule.matchesButton ? (0, _atsSubmissionRules.submissionText)(button) : '';
    if (rule.buttonText && !rule.buttonText.test(text)) continue;
    if (rule.matchesButton && !rule.matchesButton(button, text)) continue;
    return { element: button, type: 'submit', source: 'ats-submission-rules' };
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
    return { site, type: target.type, element: target.element, source: target.source || 'navigation' };
  }
  const rule = submissionRuleButton();
  return rule ? { site, ...rule } : null;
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
    // iCIMS's Continue: the reference's request to its iCIMS filler in the frame (icims-navigation.js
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
    if (!(0, _navigationState.shouldClickNextPageButtonTarget)({ targetType: target.type, currentStation: type,
      source: target.source })) return false;
    return clickNavigationTarget(target.site, target) !== false;
  } catch (error) {
    console.warn('[tia-engine] navigation press failed', error);
    return false;
  }
}

// -- Whether a Submit went through: ats-job-applied-click.js watchSubmission's DOM reading --

let armed = null;

/** Arms the reference's watch of a Submit pressed now (watchSubmission): the page's address and the completion matches
 *  already shown (its baseline), which no later reading counts again. */
export function armSubmission() {
  const site = submissionSiteNow();
  if (!site) {
    armed = null;
    return false;
  }
  const href = window.location.href;
  let baseline = [];
  try {
    baseline = (0, _atsSubmissionRules.findCompletionMatches)(document, site, href, { domBaseline: true });
  } catch {
    baseline = [];
  }
  armed = { site, href, baseline };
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
  return matches.filter((match) => !armed.baseline.some((seen) => seen.ruleId === match.ruleId
    && seen.signature === match.signature));
}

/** The confirmation elements the reference's success rules find since the Submit was armed (findCompletionMatches,
 *  less its baseline): none while nothing is armed. */
export function submissionSigns() {
  return newMatches().map((match) => match.node).filter((node) => node && node.nodeType === 1);
}

/** Whether the document's own address, moved on from `armedHref` (the page that pressed Submit), is the page after
 *  submitting by one of the reference's success rules that read the address alone. */
export function submissionRouteConfirms(armedHref) {
  if (!armed || armed.href !== armedHref) return false;
  return newMatches().some((match) => !match.node);
}

/** The site's submission errors a person can see now, with words (ATS_SUBMISSION_RULES[site].errors). */
export function submissionErrors() {
  const site = submissionSiteNow();
  const rule = site ? _atsSubmissionRules.ATS_SUBMISSION_RULES[site] : null;
  if (!rule) return [];
  return (rule.errors || []).flatMap((selector) => {
    try {
      return Array.from(document.querySelectorAll(selector));
    } catch {
      return [];
    }
  }).filter((element) => (0, _atsSubmissionRules.isSubmissionElementVisible)(element)
    && (0, _atsSubmissionRules.submissionText)(element));
}

/** A person's own click on the site's Submit arms the watch too, as bindAtsJobAppliedClick bound it (a click whose path
 *  holds the rule's button). Bound once per document. */
let clicksBound = false;
function bindSubmitClicks() {
  if (clicksBound) return;
  clicksBound = true;
  document.addEventListener('click', (event) => {
    const site = submissionSiteNow();
    const rule = site ? _atsSubmissionRules.ATS_SUBMISSION_RULES[site] : null;
    if (!rule || !rule.button) return;
    try {
      const onButton = event.composedPath().some((node) => node && node.nodeType === 1 && node.ownerDocument === document
        && node.closest(rule.button));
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
      const controls = factory((pageInfo) => {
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
    const onContinue = (event) => {
      try {
        const previousIndex = Number(event instanceof CustomEvent && event.detail ? event.detail.previousIndex : NaN);
        const stepState = (0, _pagenation.getOracleCloudStepState)();
        if (!stepState.isApplySection || stepState.isTerminal
          || Number.isFinite(previousIndex) && stepState.index <= previousIndex) return;
        turned();
      } catch {
        // An unreadable step is no turn.
      }
    };
    window.addEventListener(_pagenation.ORACLE_CLOUD_CONTINUE_EVENT, onContinue);
    stops.push(() => window.removeEventListener(_pagenation.ORACLE_CLOUD_CONTINUE_EVENT, onContinue));
  }
  observing = { paginated: typeof factory === 'function', stop: () => stops.forEach((stop) => stop()) };
  return observing;
}

/** The navigation the driver offers the extension's run in this frame (engine/entries/content.js). */
export function createNavigation() {
  return {
    target: navigationTarget,
    press: pressNavigationTarget,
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
    },
  };
}
