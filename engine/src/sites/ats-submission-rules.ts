import { isAtsSubmissionConfirmationUrl, matchesTaleoCwsV2Submission, HUBSPOT_SUBMISSION_RECEIPT_PATH } from "../core/ats-submission";
import { BRASSRING_FINAL_SUBMIT_SELECTOR } from "../core/brassring-submission-network";
import { MPHASIS_SUBMIT_SELECTOR, MPHASIS_RECEIPT_RULE, MPHASIS_THANK_YOU_ROUTE_RULE, matchesMphasisThankYouRoute } from "../core/mphasis-ripplehire-submission";
import { ICIMS_FINAL_SUBMIT_SELECTOR, ICIMS_APPLICATION_SUBMIT_TEXT, ICIMS_KIMLEY_HORN_RECEIPT_RULE, ICIMS_KIMLEY_HORN_RECEIPT_SELECTOR, ICIMS_KIMLEY_HORN_RECEIPT_TEXT, isIcimsKimleyHornReceiptUrl } from "../core/icims-submission-attribution";
import { SUCCESSFACTORS_FINAL_SUBMIT_SELECTOR } from "../core/successfactors-submission-network";
import { SITE_ALIASES } from "../constants/sites/shared";
const isSameOriginAndPath = (currentUrl, submitUrl) => currentUrl.origin === submitUrl.origin && currentUrl.pathname.replace(/\/$/, "") === submitUrl.pathname.replace(/\/$/, "");
const hasNewSearchParamValue = (currentUrl, submitUrl, paramName, expectedValue) => isSameOriginAndPath(currentUrl, submitUrl) && currentUrl.searchParams.getAll(paramName).length === 1 && currentUrl.searchParams.get(paramName) === expectedValue && submitUrl.searchParams.get(paramName) !== expectedValue;
const isPaycomPortalSubmittedRoute = (currentUrl, submitUrl) => /^\/v4\/ats\/web\.php\/portal\/[a-f0-9]{32}\/applications\/?$/i.test(currentUrl.pathname) && isAtsSubmissionConfirmationUrl("paycomonline", submitUrl.href, currentUrl.href);
const isWalmartConfirmationRoute = (currentUrl, submitUrl) => isAtsSubmissionConfirmationUrl("walmart", submitUrl.href, currentUrl.href);
export const ATS_SUBMISSION_RULES = {
  paycor: {
    button: 'form#gnewtonForm[action$="/career/ApplyJob.action"] button.gnewtonSubmitBtn[type="submit"]',
    buttonText: /^Submit$/,
    success: [{
      id: "paycor-information-uploaded",
      selector: "#gnewtonCareerBody #gnewtonConfirmation > tbody > tr:first-child > td",
      text: /^Your information has been uploaded successfully\. Thank you for applying\.$/,
      exclude: "form#gnewtonForm",
      route: (currentUrl, submitUrl) => currentUrl.pathname === "/career/ShowConfirmation.action" && isAtsSubmissionConfirmationUrl("paycor", submitUrl.href, currentUrl.href)
    }]
  },
  okta: {
    button: '#okta-careers-job-form input#edit-submit-button[type="submit"][value="Submit Application"]',
    success: [{
      id: "okta-native-application-received",
      selector: "main .BasicContent__text",
      text: /^We are thrilled and humbled that you are interested in working at Okta! We will review your application and get back to you, but in the meantime, let\u2019s connect\.$/,
      exclude: "#okta-careers-job-form",
      route: (currentUrl, submitUrl) => currentUrl.pathname === "/company/careers/thankyou/" && isAtsSubmissionConfirmationUrl("okta", submitUrl.href, currentUrl.href)
    }],
    errors: ["#okta-careers-job-form .messages--error"]
  },
  taleo: {
    button: '#TBE_theForm:has(.oracletaleocwsv2-step.oracletaleocwsv2-active input#candESignature) button[type="submit"][onclick*="checkForm"]',
    buttonText: /^Submit$/,
    success: [{
      id: "taleo-cws-v2-application-complete",
      selector: '#oracletaleocwsv2-wrapper h2[role="heading"]:has(.oracletaleocwsv2-approval-icon)',
      text: /^Thank You for Your Submission$/,
      companion: {
        selector: '.oracletaleocwsv2-step-title[aria-label="Application Complete"]',
        text: /^Application Complete$/
      },
      route: (currentUrl, submitUrl) => matchesTaleoCwsV2Submission(submitUrl, currentUrl, "thankYou")
    }],
    errors: ["#TBE_theForm label.error", "#TBE_theForm .alert-danger"]
  },
  icims: {
    button: ICIMS_FINAL_SUBMIT_SELECTOR,
    buttonText: ICIMS_APPLICATION_SUBMIT_TEXT,
    success: [{
      id: "icims-application-submitted",
      selector: ".iCIMS_JobContent > .iCIMS_Message.iCIMS_SuccessMessage.iCIMS_GenericMessage",
      text: /^(?:Your (?:application|resume) was submitted successfully\.(?:\s|$)|Thank you for submitting your application to [^.!?\n]+[.!](?:\s|$))/,
      companion: {
        selector: ".iCIMS_SystemMessage",
        text: /^You (?:are currently submitted to|have already applied to) this job\./
      },
      route: (currentUrl, submitUrl) => currentUrl.pathname.endsWith("/job") && isAtsSubmissionConfirmationUrl("icims", submitUrl.href, currentUrl.href)
    }, {
      id: ICIMS_KIMLEY_HORN_RECEIPT_RULE,
      selector: ICIMS_KIMLEY_HORN_RECEIPT_SELECTOR,
      text: ICIMS_KIMLEY_HORN_RECEIPT_TEXT,
      route: (currentUrl, submitUrl) => isIcimsKimleyHornReceiptUrl(currentUrl.href) && isAtsSubmissionConfirmationUrl("icims", submitUrl.href, currentUrl.href)
    }],
    errors: [".iCIMS_ErrorMessage"]
  },
  successfactors: {
    button: SUCCESSFACTORS_FINAL_SUBMIT_SELECTOR,
    success: [{
      id: "successfactors-initial-apply-received",
      networkOnly: true
    }, {
      id: "successfactors-application-sent",
      selector: "#jobAppPageTitle > #success_message",
      text: /^Your application has been sent\. Thank you!$/,
      companion: {
        selector: "button#fbja_jobsApplied",
        text: /^Return to Jobs applied$/
      }
    }]
  },
  brassring: {
    button: BRASSRING_FINAL_SUBMIT_SELECTOR,
    success: [{
      id: "brassring-final-review-received",
      networkOnly: true
    }]
  },
  oraclecloud: {
    button: 'apply-flow-pagination button.apply-flow-pagination__submit-button[type="button"]',
    success: [{
      id: "oraclecloud-confirmed-application",
      networkOnly: true
    }]
  },
  "adp-myjobs": {
    button: "cx-job-application-wizard-footer sdf-button#submit-button",
    buttonText: /^Submit$/i,
    success: [{
      id: "adp-myjobs-cx-application-submitted",
      selector: "cx-completion-page #completion-page h1",
      text: /^Application submitted!$/,
      companion: {
        selector: "cx-completion-page #completion-page .content-desc",
        text: /^Stay tuned to hear more! Go to "My Profile" to view the status of this application, or access your account any time to view the latest updates\.$/
      },
      route: (currentUrl, submitUrl) => isAtsSubmissionConfirmationUrl("adp-myjobs", submitUrl.href, currentUrl.href)
    }]
  },
  "zohorecruit-v2": {
    button: 'portal-manual-apply #cw-submit-btn button[type="submit"]',
    buttonText: /^Submit Application$/,
    success: [{
      id: "zoho-v2-application-received",
      selector: "p#thanks-message.sus-heading.disIB",
      exclude: "candidate-register-form, .cnl-account-confirm",
      route: (currentUrl, submitUrl) => isAtsSubmissionConfirmationUrl("zohorecruit-v2", submitUrl.href, currentUrl.href)
    }]
  },
  dover: {
    button: '[class*="InboundApplication__FormWrapper-"] form button[type="submit"]',
    buttonText: /^Apply$/,
    success: [{
      id: "dover-application-received",
      selector: '[class*="InboundApplication__FormWrapper-"] > div > [class*="styles__SectionHeader-"]',
      text: /^Thanks for applying!$/,
      companion: {
        selector: '[class*="typography__Body-"]',
        text: /^(?:Check out similar jobs at more companies|Track your application status anytime)$/
      },
      route: (currentUrl, submitUrl) => isAtsSubmissionConfirmationUrl("dover", submitUrl.href, currentUrl.href)
    }]
  },
  "adp-workforcenow": {
    button: "button#submitApplication.wizard-submit-button",
    buttonText: /^Submit$/,
    success: [{
      id: "adp-workforcenow-application-received",
      selector: '#vdlContainerFluid.success-card .success-message-container[role="alert"] > p.message',
      text: /^(?:Thank You! )?We have received your application\.$/,
      companion: {
        selector: '#vdlContainerFluid.success-card .success-message-container[role="alert"] > span.message-header',
        text: /^Thank You!?$/i
      },
      route: (currentUrl, submitUrl) => isAtsSubmissionConfirmationUrl("adp-workforcenow", submitUrl.href, currentUrl.href)
    }, {
      id: "adp-workforcenow-brightjump-application-submitted",
      selector: "#brj_opt_in_slidein #app-submitted",
      text: /^Application Submitted ?!$/,
      companion: {
        scope: "#brj_opt_in_slidein",
        selector: "#modal-headline",
        text: /^ADP BrightJump$/
      }
    }]
  },
  jobdiva: {
    button: ".modal .job-app-btns .job-app-btn button.jd-btn-mobile",
    buttonText: /^Submit Application$/,
    success: [{
      id: "jobdiva-application-completed",
      selector: ".modal .modal-body-main .container-fluid > .row > .col-12.text-center.font-weight-bold",
      text: /^You've applied! Good luck!$/,
      route: (currentUrl, submitUrl) => isAtsSubmissionConfirmationUrl("jobdiva", submitUrl.href, currentUrl.href)
    }]
  },
  jobvite: {
    button: '.jv-apply-form-actions button[type="submit"][aria-label="Send Application"]',
    buttonText: /^Send Application(?: Sending Application)?$/,
    success: [{
      id: "jobvite-application-sent",
      selector: 'article.jv-page-body[role="main"] .jv-page-message:has(i.jv-icon-success) > h2.jv-page-message-header',
      text: /^Application Sent!$/,
      route: (currentUrl, submitUrl) => currentUrl.pathname.replace(/\/$/, "").endsWith("/applyConfirmation") && isAtsSubmissionConfirmationUrl("jobvite", submitUrl.href, currentUrl.href)
    }]
  },
  avature: {
    button: 'form button.saveButton[id="176-save"][name="save"][type="submit"][data-buttonid="12"], form button.saveButton[id="1691-save"][name="save"][type="submit"][data-buttonid="70"], form.form--step5 button.saveButton[id="1392-save"][name="save"][type="submit"][data-buttonid="67"], form.form--step5 button.saveButton[id="1341-save"][name="save"][type="submit"][data-buttonid="54"]',
    buttonText: /^Submit$/,
    success: [{
      id: "avature-intuit-application-submitted",
      selector: "main article.article--success > .article__header",
      text: /^Thank you for applying$/,
      companion: {
        selector: "main article.article--success > .article__content > p.paragraph",
        text: /^You have applied for\s+\S/
      },
      route: (currentUrl, submitUrl) => currentUrl.hostname === "intuit.avature.net" && currentUrl.pathname === "/en_US/externalCareers/Success" && isAtsSubmissionConfirmationUrl("avature", submitUrl.href, currentUrl.href)
    }, {
      id: "avature-insperity-application-submitted",
      selector: "article.article > .article__header",
      text: /^Thank you for applying! You have successfully applied to:$/,
      companion: {
        selector: ".article__content h4 > a.link",
        text: /\S/
      },
      route: (currentUrl, submitUrl) => currentUrl.pathname === "/en_US/careers/Success" && isAtsSubmissionConfirmationUrl("avature", submitUrl.href, currentUrl.href)
    }]
  },
  careerplug: {
    button: 'form#new_app input[type="submit"][name="commit"]',
    buttonText: /^Submit Application$/,
    success: [{
      id: "careerplug-application-received",
      selector: ".thank-you-message > h2",
      text: /^Thank You, .+!$/,
      companion: {
        selector: "p",
        text: /^We have received your information for the .+ role at .+\. Our team will review and be in touch soon\.$/
      },
      route: (currentUrl, submitUrl) => /^\/jobs\/\d+\/apps\/\d+\/?$/.test(currentUrl.pathname) && isAtsSubmissionConfirmationUrl("careerplug", submitUrl.href, currentUrl.href)
    }]
  },
  phenom: {
    button: 'form.rjsf button[type="submit"]',
    buttonText: /^Submit(?: application)?$/i,
    success: [{
      id: "pentair-already-applied",
      selector: '[widget="phw-apply-thank-you-default-default-v1"] [data-ph-at-id="apply-thank-you"] h1[data-ph-at-id="alreadyApplied"]',
      text: /^(?:[^,\n]+,\s*)?you have already applied for:?$/i,
      companion: {
        selector: '[data-ph-at-id="job-title"]',
        text: /\S/
      },
      route: (currentUrl, submitUrl) => submitUrl.hostname === "careers.pentair.com" && /^\/[^/]+\/[^/]+\/applythankyou\/?$/.test(currentUrl.pathname) && currentUrl.searchParams.getAll("status").length === 1 && currentUrl.searchParams.get("status") === "alreadyApplied" && isAtsSubmissionConfirmationUrl("phenom", submitUrl.href, currentUrl.href)
    }, {
      id: "phenom-application-submitted",
      selector: '[widget="phw-apply-thank-you-default-default-v1"] [data-ph-at-id="apply-thank-you"] h1[data-ph-at-id="apply-success"]',
      text: /^(?:[^,\n]+,\s*)?you have successfully applied for:$/i,
      companion: {
        selector: '[data-ph-at-id="job-title"]',
        text: /\S/
      },
      route: (currentUrl, submitUrl) => /^\/[^/]+\/[^/]+\/applythankyou\/?$/.test(currentUrl.pathname) && currentUrl.searchParams.getAll("status").length === 1 && currentUrl.searchParams.get("status") === "success" && isAtsSubmissionConfirmationUrl("phenom", submitUrl.href, currentUrl.href)
    }, {
      id: "phenom-completion-redirect",
      route: (currentUrl, submitUrl) => ["careers.justeattakeaway.com", "opportunities.ledfaststart.com"].includes(submitUrl.hostname) && /^\/[^/]+\/[^/]+\/applythankyou\/?$/.test(currentUrl.pathname) && currentUrl.searchParams.getAll("status").length === 1 && (currentUrl.searchParams.get("status") === "success" || submitUrl.hostname === "careers.justeattakeaway.com" && currentUrl.searchParams.get("status") === "thankyou") && isAtsSubmissionConfirmationUrl("phenom", submitUrl.href, currentUrl.href)
    }]
  },
  gem: {
    button: 'button[type="submit"]',
    buttonText: /^(?:Apply|Apply and save|Apply without saving)$/,
    success: [{
      id: "gem-application-received",
      selector: '[class*="appSuccessContainer"] h2, [class*="appSuccessContainer"] [class*="h2-"]',
      text: /^Congratulations!$/,
      companion: {
        selector: '[class*="primaryBackgroundContainer"] div',
        text: /^Your application for .+ has been received!$/
      },
      route: (currentUrl, submitUrl) => isAtsSubmissionConfirmationUrl("gem", submitUrl.href, currentUrl.href)
    }]
  },
  dayforce: {
    button: 'button[test-id="application-submit"]',
    success: [{
      id: "dayforce-application-submitted",
      selector: '[test-id="application-successfullsubmission-message"], [test-id="application-successfullsubmission-message-with-confirmation-number"]',
      text: /\S/,
      route: (currentUrl, submitUrl) => /\/apply\/success\/?$/.test(currentUrl.pathname) && isAtsSubmissionConfirmationUrl("dayforce", submitUrl.href, currentUrl.href)
    }]
  },
  eightfold: {
    button: 'button[type="submit"][data-test-id="submitApplicationButton"]',
    success: [{
      id: "eightfold-application-received",
      text: /^Thank you for your application(?:,|!|\.|\s|$)/,
      selector: '[class*="emptyCardContainer-"] [class*="emptyCard-"]:has([data-test-id="success-page-svg"])',
      companion: {
        selector: '[data-test-id="browse-more-jobs-button"]',
        text: /\S/
      },
      route: currentUrl => currentUrl.pathname.replace(/\/$/, "") === "/careers/apply/success"
    }, {
      id: "eightfold-vizient-application-received",
      selector: '[role="dialog"][class*="formSubmissionModalWrapper-"] h2',
      text: /^If your experience is a fit, you will be contacted by one of our Talent Acquisition Partners\.$/,
      companion: {
        selector: 'button[data-test-id="modal-submit"][aria-label="Continue past the application submission success modal"]',
        scope: '[role="dialog"][class*="formSubmissionModalWrapper-"]',
        text: /\S/
      },
      route: (currentUrl, submitUrl) => currentUrl.hostname === "careers.vizientinc.com" && currentUrl.pathname.replace(/\/$/, "") === "/careers/apply/success" && isAtsSubmissionConfirmationUrl("eightfold", submitUrl.href, currentUrl.href)
    }]
  },
  paylocity: {
    button: 'button#btn-submit[data-automation-id="btnSubmit"]',
    success: [{
      id: "paylocity-application-received",
      selector: "span.success-text",
      text: /^Your application has been received!$/,
      route: currentUrl => /^\/recruiting\/jobs\/success\/\d+\/?$/i.test(currentUrl.pathname)
    }]
  },
  ycombinator: {
    button: '[role="dialog"][aria-modal="true"] form button[type="submit"]',
    buttonText: /^(?:Send Message|Submit)$/,
    matchesButton: (button, buttonText) => {
      if (buttonText === "Send Message") return true;
      const form = button.form;
      const pageUrl = button.ownerDocument.URL;
      return form === button.closest("form") && isAtsSubmissionConfirmationUrl("ycombinator", pageUrl, pageUrl) && ["first_name", "last_name", "email"].every(fieldId => {
        const input = form?.querySelector(`input#${fieldId}`);
        return input?.form === form;
      });
    },
    success: [{
      id: "yc-application-received",
      selector: '[role="dialog"][aria-modal="true"] h3',
      text: /^Thank you for applying\.$/,
      companion: {
        selector: "p",
        text: /^Your application to .+ has been received\.$/
      }
    }],
    errors: ['[role="dialog"] form .bg-red-500 p', '[role="dialog"] .bg-red-500 p']
  },
  careerstoasttab: {
    button: '.apply_url-call-to-action form.form-template button[type="submit"][name="next_step"][data-call-to-action--form-target="submitButton"]',
    success: [{
      id: "toast-application-received",
      selector: ".apply_url-call-to-action .call-to-action-get > p",
      text: /^Thank you$/,
      exclude: ".apply_url-call-to-action .call-to-action-create, .apply_url-call-to-action .call-to-action-verify"
    }]
  },
  jacobs: {
    button: 'form.tpt_wizard button.saveButton[id="1525-save"][data-buttonid="91"][type="submit"]',
    buttonText: /^Submit$/,
    success: [{
      id: "jacobs-application-complete",
      selector: ".article > .article__header",
      text: /^Application complete!$/,
      companion: {
        selector: ".article__content > h4.article__header__text__subtitle",
        text: /^Thank you for your interest in joining our Jacobs team\.\s+We[\u2019']ve received your application and will review your experience and qualifications\./
      },
      route: currentUrl => currentUrl.pathname === "/en_US/careers/Success"
    }]
  },
  hrmdirect: {
    button: 'form.section-form button.submit-button[type="submit"][data-localized-key="forms.application.submit"]',
    success: [{
      id: "hrmdirect-workflow-completed",
      networkOnly: true
    }]
  },
  paycomonline: {
    button: '[role="dialog"] button[data-testid="submitApplication-loadingbutton"], #ats-portal button',
    buttonText: /^(?:Submit|Submit Application|Sign and Submit)$/,
    success: [{
      id: "paycom-portal-native-submitted-heading",
      selector: '#ats-portal [id^="section_"][id$="_top"] h1',
      text: /^Application Submitted!$/,
      route: isPaycomPortalSubmittedRoute
    }, {
      id: "paycom-portal-application-submitted",
      selector: "#ats-portal h1",
      text: /^Application Submitted!$/,
      companion: {
        scope: "#ats-portal",
        selector: "#ats-portal p",
        text: /\bWe have received your application, and it is currently under review\.|^Once you complete your application, we will review it and contact you regarding the next steps in our hiring process\.$/
      },
      route: isPaycomPortalSubmittedRoute
    }, {
      id: "paycom-quick-application-submitted",
      selector: '[role="dialog"] h2',
      text: /^Application Submitted$/,
      route: (currentUrl, submitUrl) => isSameOriginAndPath(currentUrl, submitUrl) && currentUrl.protocol === "https:" && /^www\.paycomonline\.(net|com)$/.test(currentUrl.hostname) && /^\/v4\/ats\/web\.php\/portal\/[a-f0-9]{32}\/jobs\/\d+\/?$/i.test(currentUrl.pathname)
    }]
  },
  isolved: {
    button: '.do-not-remove-this-div button, .do-not-remove-this-div [role="button"], .do-not-remove-this-div .w-button, .application-footer > button#next',
    buttonText: /^Submit Application$/,
    success: [{
      id: "isolved-traditional-application-complete",
      selector: ".col-sm-12 > h1.accent",
      text: /^Application Complete$/,
      companion: {
        selector: "p",
        text: /^Thank you for completing the additional information for your application\. We appreciate your interest in working with our company and we will contact you if any other information is needed\.$/
      },
      route: (currentUrl, submitUrl) => currentUrl.pathname === "/apply/thanks.php" && isAtsSubmissionConfirmationUrl("isolved", submitUrl.href, currentUrl.href)
    }, {
      id: "isolved-traditional-application-submitted",
      selector: ".row.text-left > .col-sm-12",
      directTextOnly: true,
      text: /^Thank you for applying with our company\. Your application has been forwarded to our HR Department, and they will contact you if they need further information or to schedule an interview\.(?:\s|$)/,
      companion: {
        selector: ":scope > h1.accent",
        scope: ".col-sm-12",
        text: /^Application Complete$/
      },
      route: (currentUrl, submitUrl) => currentUrl.pathname === "/apply/thanks.php" && isAtsSubmissionConfirmationUrl("isolved", submitUrl.href, currentUrl.href)
    }, {
      id: "isolved-chat-application-received",
      selector: ".do-not-remove-this-div > .w-100.mt2.py4 > h2",
      text: /^Success!$/,
      companion: {
        selector: "p",
        text: /^We've received your application\. HR will review it and reach out if they need any additional information\.$/
      },
      route: (currentUrl, submitUrl) => isSameOriginAndPath(currentUrl, submitUrl) && currentUrl.protocol === "https:" && /(^|\.)isolvedhire\.com$/.test(currentUrl.hostname) && /^\/jobs\/\d+\/?$/.test(currentUrl.pathname)
    }]
  },
  bytedance: {
    button: 'button[data-test="applyResumeBtn"]',
    success: [{
      id: "bytedance-application-received",
      selector: '[class*="applySuccess__"] > .text > .received',
      companion: {
        selector: 'button[data-test="viewApplication"]',
        text: /\S/
      },
      route: (currentUrl, submitUrl) => !isSameOriginAndPath(currentUrl, submitUrl) && isAtsSubmissionConfirmationUrl("bytedance", submitUrl.href, currentUrl.href)
    }]
  },
  tiktok: {
    button: 'button[data-test="applyResumeBtn"]',
    success: [{
      id: "tiktok-application-received",
      selector: '[class*="applySuccess__"] > .text > .received',
      companion: {
        selector: 'button[data-test="viewApplication"]',
        text: /\S/
      },
      route: (currentUrl, submitUrl) => !isSameOriginAndPath(currentUrl, submitUrl) && isAtsSubmissionConfirmationUrl("tiktok", submitUrl.href, currentUrl.href)
    }]
  },
  jobscore: {
    button: 'form#newApplication button#apply-button, .js-page-standard_applications-apply:has(form#newApplication:is([action="/apply_flow/applications"], [action="https://careers.jobscore.com/apply_flow/applications"])[method="post"]) #navButtons button#apply-button[type="submit"].js-btn-apply, form#eeoOfccpForm:is([action="https://careers.jobscore.com/apply_flow/applications"], [action="/apply_flow/applications"])[method="post"] button[type="submit"][data-context="submit-button"]',
    success: [{
      id: "jobscore-application-complete",
      selector: ".js-section-application-complete > .js-area-heading",
      text: /^Application Complete$/,
      route: (currentUrl, submitUrl) => !isSameOriginAndPath(currentUrl, submitUrl) && isAtsSubmissionConfirmationUrl("jobscore", submitUrl.href, currentUrl.href)
    }]
  },
  teamtailor: {
    button: '#job-application-form input[type="submit"][data-careersite--form-target="submitButton"]',
    success: []
  },
  trinethire: {
    button: 'form#new_applicant input#apply_candidate[type="submit"]',
    success: [{
      id: "trinethire-application-submitted",
      selector: "#container .content.centered > h3",
      text: /^Thanks for applying!$/,
      companion: {
        selector: "h4",
        text: /^Your application has been successfully submitted/
      },
      route: (currentUrl, submitUrl) => !isSameOriginAndPath(currentUrl, submitUrl) && isAtsSubmissionConfirmationUrl("trinethire", submitUrl.href, currentUrl.href)
    }],
    errors: ["#error_explanation"]
  },
  jazzhr: {
    button: "#resumator-submit-resume, #resumator-submit-resume-button",
    success: [{
      id: "jazzhr-application-received",
      selector: "h1.text-center, h2.page-title",
      text: /^Your application has been received\.$/,
      route: (currentUrl, submitUrl) => !isSameOriginAndPath(currentUrl, submitUrl) && !currentUrl.searchParams.has("c") && isAtsSubmissionConfirmationUrl("jazzhr", submitUrl.href, currentUrl.href)
    }],
    errors: [".resumator_label_error", "#recaptcha-required-error.dv_error"]
  },
  tesla: {
    button: 'button[name="submit"], button[type="submit"][data-action-type="submit"]',
    success: [{
      id: "tesla-application-received",
      selector: '[class*="style_Confirmation__"] h2[class*="style_ConfirmationHeading__"]',
      route: currentUrl => currentUrl.protocol === "https:" && /(^|\.)tesla\.com$/.test(currentUrl.hostname) && /^\/careers\/search\/job\/apply\/[^/]+\/?$/.test(currentUrl.pathname)
    }]
  },
  recruitee: {
    button: '#offer-application-form button[data-testid="submit-application-form-button"][type="submit"]',
    success: [{
      id: "recruitee-application-submitted",
      selector: '[role="tabpanel"] [aria-live="assertive"]',
      text: /^All done!\s*Your application has (?:successfully been|been successfully) submitted!/,
      route: (currentUrl, submitUrl) => /\/o\/[^/]+\/applied\/?$/.test(currentUrl.pathname) && !isSameOriginAndPath(currentUrl, submitUrl)
    }]
  },
  gohire: {
    button: "app-widget .gh-widget-03-right .btn.primary-btn.gh-widget-btn",
    success: [{
      id: "gohire-application-sent",
      selector: "app-widget .gh-widget-02-success-wrapper .gh-widget-02-success-main-text",
      route: currentUrl => currentUrl.protocol === "https:" && currentUrl.hostname === "app.gohire.io" && currentUrl.pathname.startsWith("/widget/")
    }],
    errors: ["app-widget .banner-wrapper-active .widget-banner.error-banner"]
  },
  smartrecruiters: {
    button: 'oc-nav-first-page oc-button[data-test="footer-submit"], oc-nav-screening-questions oc-button[data-test="footer-submit"]',
    success: [{
      id: "smartrecruiters-application-success",
      selector: 'oc-success-page [data-test="success-page"] h2[data-test="success-page-confirmation"]',
      route: (currentUrl, submitUrl) => !isSameOriginAndPath(currentUrl, submitUrl) && isAtsSubmissionConfirmationUrl("smartrecruiters", submitUrl.href, currentUrl.href)
    }]
  },
  catsone: {
    button: '#application button[type="submit"], #application .form-submit-btn[type="button"]',
    success: [{
      id: "catsone-application-received",
      selector: "main#success h1",
      route: (currentUrl, submitUrl) => !isSameOriginAndPath(currentUrl, submitUrl) && isAtsSubmissionConfirmationUrl("catsone", submitUrl.href, currentUrl.href)
    }]
  },
  pinpointhq: {
    button: '#application-form button[type="submit"]',
    success: [{
      id: "pinpointhq-application-thanks",
      selector: "h1.external-panel__title",
      route: (currentUrl, submitUrl) => !isSameOriginAndPath(currentUrl, submitUrl) && isAtsSubmissionConfirmationUrl("pinpointhq", submitUrl.href, currentUrl.href)
    }]
  },
  workable: {
    button: 'button[data-ui="apply-button"][type="submit"]',
    success: [{
      id: "workable-successful-submit",
      selector: '[data-ui="successful-submit"]'
    }]
  },
  polymer: {
    button: 'button[class*="ApplicationForm_Button"]',
    buttonText: /^Submit application$/i,
    success: [{
      id: "polymer-application-sent",
      selector: 'div[class*="EmptyState"] h2',
      text: /^Your application has been sent!$/,
      companion: {
        selector: "p",
        text: /^You can expect to receive a confirmation email shortly\.$/
      }
    }]
  },
  freshteam: {
    button: 'form[name="applicant_form"] #submit-button[type="submit"]',
    success: [{
      id: "freshteam-applicant-success",
      selector: "#applicant-success:not(.hide)"
    }]
  },
  myworkday: {
    button: 'button[data-automation-id="pageFooterNextButton"], button[data-automation-id="bottom-navigation-next-button"]',
    buttonText: /^Submit(?: Application)?$/i,
    errors: ['[data-automation-id="errorMessage"]', '[data-automation-id="errorBanner"]'],
    success: [{
      id: "myworkday-task-submitted-title",
      selector: '[data-automation-id="candidateHomeTaskModal"][role="dialog"]:has(button[data-automation-id="returnToHome"]) h2',
      text: /^Application Submitted$/,
      route: (currentUrl, submitUrl) => /\/jobTasks\/completed\/application\/?$/.test(currentUrl.pathname) && currentUrl.pathname !== submitUrl.pathname && isAtsSubmissionConfirmationUrl("myworkday", submitUrl.href, currentUrl.href)
    }, {
      id: "myworkday-task-application-submitted",
      selector: '[data-automation-id="candidateHomeTaskModal"][role="dialog"]',
      text: /^(?:Application Submitted|Congratulations!?)\s*Your application has (?:been submitted successfully|successfully been submitted)\./,
      route: (currentUrl, submitUrl) => /\/jobTasks\/completed\/application\/?$/.test(currentUrl.pathname) && currentUrl.pathname !== submitUrl.pathname && isAtsSubmissionConfirmationUrl("myworkday", submitUrl.href, currentUrl.href)
    }, {
      id: "myworkday-submitted",
      selector: '[data-automation-id="signInContent"] h1 + div',
      text: /^Your application has successfully been submitted\.$/,
      companion: {
        selector: "h1",
        text: /^Congratulations!?$/
      },
      route: (currentUrl, submitUrl) => currentUrl.pathname !== submitUrl.pathname && isAtsSubmissionConfirmationUrl("myworkday", submitUrl.href, currentUrl.href)
    }]
  },
  greenhouse: {
    button: '#submit_app, .application--submit button[type="submit"]',
    success: [{
      id: "greenhouse-confirmation",
      selector: ".confirmation > .confirmation__content"
    }, {
      id: "greenhouse-new-confirmation",
      selector: "h2.rich-text__title",
      text: /^We got your application[.!]?$/i
    }]
  },
  lever: {
    button: 'button[id*="btn-submit"]',
    success: [{
      id: "lever-confirmation",
      selector: 'h3[data-qa="msg-submit-success"]',
      text: /application/i
    }]
  },
  ashby: {
    button: "button.ashby-application-form-submit-button",
    errors: [".ashby-application-form-failure-container [role=alert]"],
    success: [{
      id: "ashby-confirmation",
      selector: '[class*="application-form-success-container"]',
      text: /success/i
    }]
  },
  bamboohr: {
    button: 'button[type="submit"][form="job-application-form"], #job-application-form button[type="submit"]',
    buttonText: /^Submit Application$/i,
    success: [{
      id: "bamboohr-confirmation",
      selector: "p",
      text: /^Your application was submitted successfully[.!]?$/,
      companion: {
        selector: "h3",
        text: /^Thank You$/
      }
    }, {
      id: "bamboohr-fabric-confirmation",
      selector: 'main#micro-container2 section[data-fabric-component="Section"] p[data-fabric-component="BodyText"]',
      text: /^Your application was submitted successfully$/,
      companion: {
        selector: ':scope > h2[data-fabric-component="Headline"]',
        text: /^Thank You$/
      },
      exclude: "#job-application-form"
    }]
  },
  breezy: {
    button: '.application-form button[type="submit"], form button[type="submit"], button[ng-click*="apply"]',
    success: [{
      id: "breezy-confirmation",
      selector: '.confirmation-container[ng-show="applied"] .application-confirmed'
    }, {
      id: "breezy-submitted-confirmation",
      selector: ".confirmation-container .application-confirmed",
      route: (currentUrl, submitUrl) => /^\/p\/[^/]+\/apply$/.test(submitUrl.pathname.replace(/\/$/, "")) && currentUrl.pathname.replace(/\/$/, "") === `${submitUrl.pathname.replace(/\/$/, "")}/submitted`
    }],
    errors: [".error-container .error"]
  },
  "careers-page": {
    button: '#app button#submit-id-submit[type="submit"]',
    success: [{
      id: "careers-page-confirmation",
      selector: "#app .text-center p.font-weight-bold",
      text: /^Your application was successfully submitted\.$/
    }]
  },
  "careers-withwaymo": {
    button: '.block-call-to-action[data-call-to-action--form-kind-value="apply_url"] .call-to-action.apply_url-call-to-action form.form-template[data-dd="true"][data-call-to-action--form-target="form"] button[type="submit"][name="next_step"][data-action="call-to-action--form#sendFormSubmission"][id^="form_submit_"]',
    success: [{
      id: "waymo-application-submitted",
      selector: '.block-call-to-action[data-call-to-action--form-kind-value="apply_url"] .call-to-action.apply_url-call-to-action > .call-to-action-get > p',
      text: /^Thank you$/
    }]
  },
  comeet: {
    button: 'button.applyButton[ng-click="apply()"]',
    success: [{
      id: "comeet-confirmation",
      selector: '[ng-if*="state.isSubmitted"] [role="alert"] p[ng-show="!state.currentError.displayMessage"]',
      text: /^Your application has been submitted\. Good luck!$/
    }],
    errors: ['[role="alert"] [ng-show="state.currentError.displayMessage"]']
  },
  gusto: {
    button: '#job-applicant-form input[type="submit"], #job-applicant-form button[type="submit"]',
    success: [{
      id: "gusto-application-submitted",
      selector: "p.mt-2.block.text-2xl.text-center",
      text: /^Your application was submitted$/,
      companion: {
        selector: ":scope > p.block.text-base.text-center.uppercase",
        text: /^Success!$/
      },
      route: (currentUrl, submitUrl) => submitUrl.hostname === "jobs.gusto.com" && submitUrl.origin === currentUrl.origin && /^\/postings\/[^/]+\/applicants\/new\/?$/.test(submitUrl.pathname) && currentUrl.pathname.replace(/\/$/, "") === submitUrl.pathname.replace(/\/new\/?$/, "")
    }]
  },
  hiringthing: {
    button: 'button[type="submit"].submit-app-button',
    buttonText: /^Submit Application$/i,
    success: [{
      id: "hiringthing-application-received",
      selector: ".jobs-content > .eop_survey > .user-content > p",
      text: /(?:^|[.!?]\s+)We(?: have|['\u2019]ve) received your application\b/i,
      route: (currentUrl, submitUrl) => /^\/job\/\d+\/[^/]+\/?$/.test(submitUrl.pathname) && /^\/jobs\/eop_survey\/\d+\/?$/.test(currentUrl.pathname) && isAtsSubmissionConfirmationUrl("hiringthing", submitUrl.href, currentUrl.href)
    }]
  },
  hubspot: {
    button: 'button[type="submit"]',
    buttonText: /^Submit Your Application$/i,
    success: [{
      id: "hubspot-success-route",
      selector: ".csol-section-header .csol-section-wrapper > .csol-section-description",
      text: /^Thanks for submitting your application\./,
      companion: {
        selector: ":scope > h2.csol-section-header-heading",
        text: /^Success!$/
      },
      route: (currentUrl, submitUrl) => HUBSPOT_SUBMISSION_RECEIPT_PATH.test(currentUrl.pathname) && isAtsSubmissionConfirmationUrl("hubspot", submitUrl.href, currentUrl.href)
    }]
  },
  kula: {
    button: '#application-form button[type="submit"], #application-form button[data-testid="apply-button"]',
    success: [{
      id: "kula-apply-success",
      route: (currentUrl, submitUrl) => !submitUrl.pathname.includes("preview") && hasNewSearchParamValue(currentUrl, submitUrl, "applySuccess", "true")
    }]
  },
  metacareers: {
    button: 'div[role="button"]',
    buttonText: /^Submit$/,
    success: [{
      id: "meta-application-received",
      selector: "h2",
      text: /^Thanks for applying, \S(?:.*\S)?\.$/,
      companion: {
        selector: ":scope > div",
        text: /^Your application for the (?:.* )?role has been received\. You will get a confirmation email\. Track the status of your application on Career Profile by completing the step below\.$/
      },
      route: (currentUrl, submitUrl) => submitUrl.hostname === "www.metacareers.com" && /^\/profile\/create_application\/\d+\/?$/.test(submitUrl.pathname) && currentUrl.pathname.replace(/\/$/, "") === "/resume/response" && isAtsSubmissionConfirmationUrl("metacareers", submitUrl.href, currentUrl.href)
    }]
  },
  personio: {
    button: 'button.career-submit-application-btn[type="submit"]',
    success: [{
      id: "personio-confirmation",
      selector: ".apply-form-container:not(.application-form) > .application-form > .application-content"
    }],
    errors: ['.application-form-error-container[role="alert"]']
  },
  recruiterflow: {
    button: "button#submit-application-button, button.submit-application-button",
    success: [{
      id: "recruiterflow-confirmation",
      selector: ".rf-careers-application-form-success-wrapper .application-form-success-title",
      text: /^Thank you for applying\. We will contact you shortly\.$/
    }]
  },
  ripplehire: {
    button: MPHASIS_SUBMIT_SELECTOR,
    success: [{
      id: MPHASIS_RECEIPT_RULE,
      networkOnly: true
    }, {
      // 2026-12-10 (the audit's S2-03): Mphasis's thank-you route after the press, the address alone
      // (core/mphasis-ripplehire-submission.ts matchesMphasisThankYouRoute).
      id: MPHASIS_THANK_YOU_ROUTE_RULE,
      route: (currentUrl, submitUrl) => matchesMphasisThankYouRoute(submitUrl.href, currentUrl.href)
    }, {
      id: "ripplehire-confirmation",
      selector: "#features .msg-text-1.g-color.text-center",
      text: /^You have successfully applied for\s+\S/
    }]
  },
  rippling: {
    button: 'button[type="submit"][data-testid="apply" i], button[type="submit"].submit-app-button',
    success: [{
      id: "rippling-confirmation",
      selector: "p, h1, h2, h3, h5, div, span",
      text: /^You have successfully applied to\s+\S[^]*$/,
      route: (currentUrl, submitUrl) => hasNewSearchParamValue(currentUrl, submitUrl, "step", "confirmation")
    }]
  },
  trakstar: {
    button: '#job_application_form input[type="submit"], #job_application_form button[type="submit"]',
    success: [{
      id: "trakstar-application-submitted",
      selector: ".alert.alert-success > p.meta-app-success-message:not(#eeoc_cancel_message, #eeoc_cancel_message *)",
      text: /^Your application has been submitted successfully!(?:\s+Please check your email for further details\.)?$/
    }]
  },
  walmart: {
    button: 'main button[type="button"], main button[type="submit"]',
    matchesButton: (button, buttonText) => /^Submit Application$/i.test(buttonText) || /^Continue(?: To The Next Page)?$/i.test(buttonText) && !button.closest('dialog, [role="dialog"], [aria-modal="true"]') && Array.from(button.closest("main")?.querySelectorAll("h1, h2, h3") || []).some(heading => isSubmissionElementVisible(heading) && /^Review your application$/i.test(submissionText(heading))),
    success: [{
      id: "walmart-application-submitted",
      selector: '[data-testid="cms-img-div"] h2',
      text: /^Application Submitted!?$/i,
      companion: {
        selector: ".mvk-carousel #job-title",
        text: /\S/,
        scope: '[data-testid="cms-img-div"]'
      },
      route: isWalmartConfirmationRoute
    }, {
      id: "walmart-application-submitted",
      selector: 'main h2:not([data-testid="cms-img-div"] h2)',
      text: /^Application Submitted!?$/i,
      companion: {
        selector: ".mvk-carousel #job-title",
        text: /\S/
      },
      route: isWalmartConfirmationRoute
    }]
  },
  ultipro: {
    button: '#OpportunityApply ukg-button[data-automation="btn-submit"]',
    success: []
  },
  xcompany: {
    button: '#main x-island[component="JobApplyWidget"] form button[type="submit"]',
    success: [{
      id: "xcompany-application-received",
      selector: '#main x-island[component="JobApplyWidget"] form div[class*="_success_"] > h3',
      text: /^Thank you for applying to X, the moonshot factory!$/
    }],
    errors: ['#main x-island[component="JobApplyWidget"] form div[class*="_error_"]']
  },
  zohorecruit: {
    button: '#cw-submit-btn button[type="submit"]',
    success: [{
      id: "zoho-final-thanks",
      selector: "p#thanks-message.sus-heading.disIB",
      exclude: "candidate-register-form, .cnl-account-confirm"
    }]
  }
};
export function submissionSiteForTarget(target) {
  const site = SITE_ALIASES[target] || target;
  return Object.prototype.hasOwnProperty.call(ATS_SUBMISSION_RULES, site) ? site : null;
}
export function isSubmissionElementVisible(element, allowedHiddenAncestor = null) {
  if (element.closest("[hidden], [inert], .ng-hide")) return false;
  const ariaHiddenAncestor = element.closest('[aria-hidden="true"]');
  if (ariaHiddenAncestor && (ariaHiddenAncestor !== allowedHiddenAncestor || ariaHiddenAncestor.parentElement?.closest('[aria-hidden="true"]')) || element.getClientRects().length === 0) return false;
  const computedStyle = element.ownerDocument.defaultView?.getComputedStyle(element);
  return computedStyle?.visibility !== "hidden" && computedStyle?.visibility !== "collapse" && computedStyle?.display !== "none";
}
export function submissionText(element) {
  let textSource = element;
  if (element.querySelector?.("script, style, noscript")) (textSource = element.cloneNode(true)).querySelectorAll("script, style, noscript").forEach(node => node.remove());
  return (textSource.textContent || element.getAttribute("value") || "").replace(/\s+/g, " ").trim();
}
export function findCompletionMatches(doc, site, submitHref, options: Record<string, any> = {}) {
  const matches = [];
  const currentUrl = new URL(doc.defaultView.location.href);
  const submitUrl = new URL(submitHref);
  if (!isAtsSubmissionConfirmationUrl(site, submitHref, currentUrl.href)) return matches;
  const jobIds = currentUrl.searchParams.getAll("ti_id");
  if (jobIds.length > 1 || jobIds.length === 1 && jobIds[0] !== (options.jobId ?? submitUrl.searchParams.get("ti_id"))) return matches;
  for (const rule of ATS_SUBMISSION_RULES[site].success) if (!rule.networkOnly && (!rule.route || options.domBaseline && rule.selector || rule.route(currentUrl, submitUrl)) && !(rule.exclude && Array.from(doc.querySelectorAll(rule.exclude)).some(excludedElement => isSubmissionElementVisible(excludedElement)))) {
    if (!rule.selector) {
      matches.push({
        ruleId: rule.id,
        node: null,
        signature: currentUrl.href
      });
      continue;
    }
    for (const node of doc.querySelectorAll(rule.selector)) {
      if (!isSubmissionElementVisible(node)) continue;
      const text = rule.directTextOnly ? Array.from(node.childNodes).filter(childNode => childNode.nodeType === 3).map(textNode => textNode.textContent || "").join(" ").replace(/\s+/g, " ").trim() : submissionText(node);
      if (!(!text || rule.text && !rule.text.test(text) || site === "rippling" && Array.from(node.children).some(child => submissionText(child) === text)) && (!rule.companion || Array.from((rule.companion.scope ? node.closest(rule.companion.scope) : node.parentElement)?.querySelectorAll(rule.companion.selector) || []).some(companionNode => isSubmissionElementVisible(companionNode) && rule.companion.text.test(submissionText(companionNode))))) matches.push({
        ruleId: rule.id,
        node,
        signature: text
      });
    }
  }
  return matches;
}
