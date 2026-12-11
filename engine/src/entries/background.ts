// The reference's own background handlers that the engine's site fillers ask for and that need nothing but the browser
// (a script run in the page's own world, a frame read): each is the reference's, unchanged, and answers as it did, but
// one: no tab is opened (2026-12-10, the audit's review, D-1: openDayforcePolicyTab refuses every open, and nothing in
// the page bundle asks for JobScore's import tab). Everything that reached the reference's backend is answered instead
// by the extension's worker against TailorIT (src/background/engine/handlers.ts), and nothing here talks to any server
// but the page's own. One answers in the worker what the reference's backend answered (engine/README.md "Changes since
// v4.0"): Meta Careers' current location (resolveCapturedMetaCareersLocation), whose city search the asking frame
// makes again itself.
//
// Left out on purpose: the reference's final-submit helpers (iCIMS' submitIcimsPacketLeaf: the extension submits only
// through its own gates), its in-page app (injectHelperAppBundle), and its telemetry, credits and attribution.
import atsEntryHandoff from "../background/handlers/atsEntryHandoff";
import clearSuccessFactorsDatePicker from "../background/handlers/clearSuccessFactorsDatePicker";
import consumeOracleEducationLovCapture from "../background/handlers/consumeOracleEducationLovCapture";
import countExternalJobIds from "../background/handlers/countExternalJobIds";
import getCurrentTabUrl from "../background/handlers/getCurrentTabUrl";
import getGreenhouseCustomJob from "../background/handlers/getGreenhouseCustomJob";
import getIcimsAutofillApplication from "../background/handlers/getIcimsAutofillApplication";
import getOracleQuickRecordIndex from "../background/handlers/getOracleQuickRecordIndex";
import getTabJobId from "../background/handlers/getTabJobId";
import icimsAuthContinuation from "../background/handlers/icimsAuthContinuation";
import icimsTabContinuation from "../background/handlers/icimsTabContinuation";
import injectAshbyFieldMetadata from "../background/handlers/injectAshbyFieldMetadata";
import injectAshbySaveCommit from "../background/handlers/injectAshbySaveCommit";
import injectReactSelectFiber from "../background/handlers/injectReactSelectFiber";
import injectRecruiteeFiber from "../background/handlers/injectRecruiteeFiber";
import injectWorkableCheckbox from "../background/handlers/injectWorkableCheckbox";
import injectWorkdayFiber from "../background/handlers/injectWorkdayFiber";
import installMainWorldAlertSuppressor from "../background/handlers/installMainWorldAlertSuppressor";
import interceptFileInputClick from "../background/handlers/interceptFileInputClick";
import jobscoreResumeFlow from "../background/handlers/jobscoreResumeFlow";
import kulaCompanyDom from "../background/handlers/kulaCompanyDom";
import openBrassringFullPageAutocomplete from "../background/handlers/openBrassringFullPageAutocomplete";
import openDayforcePolicyTab from "../background/handlers/openDayforcePolicyTab";
import prepareMetaCareersLocationCapture from "../background/handlers/prepareMetaCareersLocationCapture";
import prepareOracleEducationLovCapture from "../background/handlers/prepareOracleEducationLovCapture";
import preparePhenomSchoolCapture from "../background/handlers/preparePhenomSchoolCapture";
import readAshbyDomSelection from "../background/handlers/readAshbyDomSelection";
import readEightfoldDependentContext from "../background/handlers/readEightfoldDependentContext";
import readOracleCommittedDate from "../background/handlers/readOracleCommittedDate";
import readOracleCommittedText from "../background/handlers/readOracleCommittedText";
import readOracleConditionalQuestion from "../background/handlers/readOracleConditionalQuestion";
import readOracleSavedEducation from "../background/handlers/readOracleSavedEducation";
import readOracleSavedEmployment from "../background/handlers/readOracleSavedEmployment";
import readOracleSkillOptions from "../background/handlers/readOracleSkillOptions";
import readOracleStaticSelectOptions from "../background/handlers/readOracleStaticSelectOptions";
import readRipplingGooglePlacesReadiness from "../background/handlers/readRipplingGooglePlacesReadiness";
import recoverOracleEmptyInlineTimeline from "../background/handlers/recoverOracleEmptyInlineTimeline";
import repairOracleConfirmedDiscipline from "../background/handlers/repairOracleConfirmedDiscipline";
import resolveCapturedMetaCareersLocation from "../background/handlers/resolveCapturedMetaCareersLocation";
import saveExternalJobId from "../background/handlers/saveExternalJobId";
import searchIcimsProfileOptions from "../background/handlers/searchIcimsProfileOptions";
import selectIcimsProfileOption from "../background/handlers/selectIcimsProfileOption";
import setAdpSdfValue from "../background/handlers/setAdpSdfValue";
import setTabJobId from "../background/handlers/setTabJobId";
import uploadBrassringProfileBuilderFile from "../background/handlers/uploadBrassringProfileBuilderFile";
import waitForOracleProfileItemReady from "../background/handlers/waitForOracleProfileItemReady";
import waitForPhenomSchoolCapture from "../background/handlers/waitForPhenomSchoolCapture";
import workdayDelay from "../background/handlers/workdayDelay";
import { isWayfairAvatureApplicationUrl } from "../core/avature-route";
import { getIcimsAuthPageMode } from "../core/icims-auth";
import { isPaycorJobUrl, PAYCOR_HOST } from "../core/paycor-route";
import { CONSTRAINED_SITE_RULES, IFRAME_ONLY_DOMAINS, SUPPORT_DOMAINS, SUPPORT_PATTERNS } from "../core/supported-sites";
import { checkSupportIframeSrc, isDomainMatch, isExcludedPage, shouldSkipAutofillIframeSrc } from "../core/utils";
const IMPORTED = {
  atsEntryHandoff,
  clearSuccessFactorsDatePicker,
  consumeOracleEducationLovCapture,
  countExternalJobIds,
  getCurrentTabUrl,
  getGreenhouseCustomJob,
  getIcimsAutofillApplication,
  getOracleQuickRecordIndex,
  getTabJobId,
  icimsAuthContinuation,
  icimsTabContinuation,
  injectAshbyFieldMetadata,
  injectAshbySaveCommit,
  injectReactSelectFiber,
  injectRecruiteeFiber,
  injectWorkableCheckbox,
  injectWorkdayFiber,
  installMainWorldAlertSuppressor,
  interceptFileInputClick,
  jobscoreResumeFlow,
  kulaCompanyDom,
  openBrassringFullPageAutocomplete,
  openDayforcePolicyTab,
  prepareMetaCareersLocationCapture,
  prepareOracleEducationLovCapture,
  preparePhenomSchoolCapture,
  readAshbyDomSelection,
  readEightfoldDependentContext,
  readOracleCommittedDate,
  readOracleCommittedText,
  readOracleConditionalQuestion,
  readOracleSavedEducation,
  readOracleSavedEmployment,
  readOracleSkillOptions,
  readOracleStaticSelectOptions,
  readRipplingGooglePlacesReadiness,
  recoverOracleEmptyInlineTimeline,
  repairOracleConfirmedDiscipline,
  resolveCapturedMetaCareersLocation,
  saveExternalJobId,
  searchIcimsProfileOptions,
  selectIcimsProfileOption,
  setAdpSdfValue,
  setTabJobId,
  uploadBrassringProfileBuilderFile,
  waitForOracleProfileItemReady,
  waitForPhenomSchoolCapture,
  workdayDelay
};

// Each handler is its module's default export. (When the handlers were Parcel's CommonJS, a default import was the
// module's whole `exports`, the handler under its `default`; both are read the same way.)
const HANDLERS = Object.fromEntries(Object.entries(IMPORTED).map(([name, imported]) => [name, typeof imported === 'function' ? imported : (imported as any)?.default]).filter(([, handler]) => typeof handler === 'function'));

/** The names this bundle answers. */
export const REFERENCE_HANDLER_NAMES = Object.freeze(Object.keys(HANDLERS));

/**
 * Answers one of the reference's background messages the way its Plasmo handler did (`handler(req, res)`, the answer
 * through `res.send`). `sender` is the port's sender (tab, frameId, documentId, url). Its `id` is this extension's,
 * as Chrome's MessageSender carried it to the reference's handlers (the engine's port is accepted only from documents
 * the worker injected): getGreenhouseCustomJob and readEightfoldDependentContext answer nothing without it. Resolves
 * `{ handled: false }` for a name this bundle does not hold.
 */
export function handleReferenceMessage(name, body, sender) {
  const handler = HANDLERS[name];
  if (typeof handler !== 'function') return Promise.resolve({
    handled: false
  });
  const from = {
    ...(sender && typeof sender === 'object' ? sender : {}),
    id: globalThis.chrome?.runtime?.id
  };
  return new Promise((resolve, reject) => {
    let answered = false;
    const res = {
      send(data) {
        if (answered) return;
        answered = true;
        resolve({
          handled: true,
          data
        });
      }
    };
    Promise.resolve().then(() => handler({
      name,
      body: body ?? undefined,
      sender: from
    }, res)).then(() => {
      if (!answered) resolve({
        handled: true,
        data: undefined
      });
    }, error => {
      if (answered) return;
      answered = true;
      reject(error);
    });
  });
}

/**
 * Whether the reference supported a page by its address alone: its top-frame rule (core/utils.ts checkSupportDomain and
 * isSupportedUrl), read without a page: not a confirmation or thank-you page, not a domain it fills only inside another
 * page's frame, and its site registry's domains, match patterns, or a constrained site's domain or pattern on one of its
 * routes (core/supported-sites.ts), or iCIMS's sign-in and Wayfair's Avature application by their addresses. What the
 * reference also read off a page (its scripts naming an ATS, iCIMS's branded posting, an Avature portal) needs the page,
 * whose own content script says so. The worker reads it for a tab no frame of the extension is on yet.
 */
export function engineSupportsAddress(href) {
  let url;
  try {
    url = new URL(href);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:') return false;
  try {
    if (getIcimsAuthPageMode(url.href) || isWayfairAvatureApplicationUrl(url)) return true;
    if (isExcludedPage(url)) return false;
    const host = url.hostname;
    if (IFRAME_ONLY_DOMAINS.some(domain => isDomainMatch(host, domain))) return false;
    const onSite = rule => rule.domains.some(domain => isDomainMatch(host, domain)) || rule.patterns.some(pattern => pattern.includes(url.href));
    const onRoute = rule => {
      if (rule.domains.includes(PAYCOR_HOST)) return isPaycorJobUrl(url);
      return (rule.pathRegex?.test(url.pathname) ?? false) || (rule.urlRegex?.test(`${url.pathname}${url.search}${url.hash}`) ?? false);
    };
    return SUPPORT_DOMAINS.some(domain => isDomainMatch(host, domain)) || SUPPORT_PATTERNS.some(pattern => pattern.includes(url.href)) || CONSTRAINED_SITE_RULES.some(rule => onSite(rule) && onRoute(rule));
  } catch {
    return false;
  }
}

/**
 * 2026-12-10 (the audit's S6-03): whether the reference filled a frame at `href` inside another page by its address
 * alone: its frame rule (core/utils.ts checkSupportIframeSrc, which matches the whole address as text, and not
 * shouldSkipAutofillIframeSrc: BrassRing's résumé and cover-letter uploads), as its top frame read its iframes'
 * addresses to offer Autofill (checkSupportStatus) and as the driver reads a frame's (entries/content.ts `support`).
 * The worker reads it for the iframes a company's page names, each one the engine may enter too
 * (src/background/engine/bridge.ts engineMayEnter: never a CAPTCHA vendor's, LinkedIn's or an employee HR system's).
 */
export function engineSupportsFrameAddress(href) {
  if (typeof href !== 'string' || href === '') return false;
  try {
    return !!checkSupportIframeSrc(href) && !shouldSkipAutofillIframeSrc(href);
  } catch {
    return false;
  }
}
