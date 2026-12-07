// The reference's own background handlers that the engine's site fillers ask for and that need nothing but the browser
// (a script run in the page's own world, a frame read, a tab opened): each is the reference's, unchanged, and answers
// as it did. Everything that reached the reference's backend is answered instead by the extension's worker against
// TailorIT (src/background/engine/handlers.ts), and nothing here talks to any server but the page's own.
//
// Left out on purpose: the reference's final-submit helpers (iCIMS' submitIcimsPacketLeaf: the extension submits only
// through its own gates), its in-page app (injectHelperAppBundle), and its telemetry, credits and attribution.
import atsEntryHandoff from '~background/messages/atsEntryHandoff';
import clearSuccessFactorsDatePicker from '~background/messages/clearSuccessFactorsDatePicker';
import consumeOracleEducationLovCapture from '~background/messages/consumeOracleEducationLovCapture';
import countExternalJobIds from '~background/messages/countExternalJobIds';
import getCurrentTabUrl from '~background/messages/getCurrentTabUrl';
import getGreenhouseCustomJob from '~background/messages/getGreenhouseCustomJob';
import getIcimsAutofillApplication from '~background/messages/getIcimsAutofillApplication';
import getOracleQuickRecordIndex from '~background/messages/getOracleQuickRecordIndex';
import getTabJobId from '~background/messages/getTabJobId';
import icimsAuthContinuation from '~background/messages/icimsAuthContinuation';
import icimsTabContinuation from '~background/messages/icimsTabContinuation';
import injectAshbyFieldMetadata from '~background/messages/injectAshbyFieldMetadata';
import injectAshbySaveCommit from '~background/messages/injectAshbySaveCommit';
import injectReactSelectFiber from '~background/messages/injectReactSelectFiber';
import injectRecruiteeFiber from '~background/messages/injectRecruiteeFiber';
import injectWorkableCheckbox from '~background/messages/injectWorkableCheckbox';
import injectWorkdayFiber from '~background/messages/injectWorkdayFiber';
import installMainWorldAlertSuppressor from '~background/messages/installMainWorldAlertSuppressor';
import interceptFileInputClick from '~background/messages/interceptFileInputClick';
import jobscoreResumeFlow from '~background/messages/jobscoreResumeFlow';
import kulaCompanyDom from '~background/messages/kulaCompanyDom';
import openBrassringFullPageAutocomplete from '~background/messages/openBrassringFullPageAutocomplete';
import openDayforcePolicyTab from '~background/messages/openDayforcePolicyTab';
import prepareMetaCareersLocationCapture from '~background/messages/prepareMetaCareersLocationCapture';
import prepareOracleEducationLovCapture from '~background/messages/prepareOracleEducationLovCapture';
import preparePhenomSchoolCapture from '~background/messages/preparePhenomSchoolCapture';
import readAshbyDomSelection from '~background/messages/readAshbyDomSelection';
import readEightfoldDependentContext from '~background/messages/readEightfoldDependentContext';
import readOracleCommittedDate from '~background/messages/readOracleCommittedDate';
import readOracleCommittedText from '~background/messages/readOracleCommittedText';
import readOracleConditionalQuestion from '~background/messages/readOracleConditionalQuestion';
import readOracleSavedEducation from '~background/messages/readOracleSavedEducation';
import readOracleSavedEmployment from '~background/messages/readOracleSavedEmployment';
import readOracleSkillOptions from '~background/messages/readOracleSkillOptions';
import readOracleStaticSelectOptions from '~background/messages/readOracleStaticSelectOptions';
import readRipplingGooglePlacesReadiness from '~background/messages/readRipplingGooglePlacesReadiness';
import recoverOracleEmptyInlineTimeline from '~background/messages/recoverOracleEmptyInlineTimeline';
import repairOracleConfirmedDiscipline from '~background/messages/repairOracleConfirmedDiscipline';
import saveExternalJobId from '~background/messages/saveExternalJobId';
import searchIcimsProfileOptions from '~background/messages/searchIcimsProfileOptions';
import selectIcimsProfileOption from '~background/messages/selectIcimsProfileOption';
import setAdpSdfValue from '~background/messages/setAdpSdfValue';
import setTabJobId from '~background/messages/setTabJobId';
import uploadBrassringProfileBuilderFile from '~background/messages/uploadBrassringProfileBuilderFile';
import waitForOracleProfileItemReady from '~background/messages/waitForOracleProfileItemReady';
import waitForPhenomSchoolCapture from '~background/messages/waitForPhenomSchoolCapture';
import workdayDelay from '~background/messages/workdayDelay';
import { isWayfairAvatureApplicationUrl } from '~core/avature-route';
import { getIcimsAuthPageMode } from '~core/icims-auth';
import { isPaycorJobUrl, PAYCOR_HOST } from '~core/paycor-route';
import {
  CONSTRAINED_SITE_RULES, IFRAME_ONLY_DOMAINS, SUPPORT_DOMAINS, SUPPORT_PATTERNS,
} from '~core/supported-sites';
import { isDomainMatch, isExcludedPage } from '~core/utils';

const IMPORTED = {
  atsEntryHandoff, clearSuccessFactorsDatePicker, consumeOracleEducationLovCapture, countExternalJobIds,
  getCurrentTabUrl, getGreenhouseCustomJob, getIcimsAutofillApplication, getOracleQuickRecordIndex, getTabJobId,
  icimsAuthContinuation, icimsTabContinuation, injectAshbyFieldMetadata, injectAshbySaveCommit, injectReactSelectFiber,
  injectRecruiteeFiber, injectWorkableCheckbox, injectWorkdayFiber, installMainWorldAlertSuppressor,
  interceptFileInputClick, jobscoreResumeFlow, kulaCompanyDom, openBrassringFullPageAutocomplete, openDayforcePolicyTab,
  prepareMetaCareersLocationCapture, prepareOracleEducationLovCapture, preparePhenomSchoolCapture,
  readAshbyDomSelection, readEightfoldDependentContext, readOracleCommittedDate, readOracleCommittedText,
  readOracleConditionalQuestion, readOracleSavedEducation, readOracleSavedEmployment, readOracleSkillOptions,
  readOracleStaticSelectOptions, readRipplingGooglePlacesReadiness, recoverOracleEmptyInlineTimeline,
  repairOracleConfirmedDiscipline, saveExternalJobId, searchIcimsProfileOptions, selectIcimsProfileOption,
  setAdpSdfValue, setTabJobId, uploadBrassringProfileBuilderFile, waitForOracleProfileItemReady,
  waitForPhenomSchoolCapture, workdayDelay,
};

// Each module is Parcel's CommonJS, its handler under `exports.default`; this entry is an ES module, which esbuild
// imports CommonJS into the Node way (a default import is the whole `exports`), so the handler is read from under it.
const HANDLERS = Object.fromEntries(Object.entries(IMPORTED).map(([name, imported]) => [name,
  typeof imported === 'function' ? imported : imported?.default]).filter(([, handler]) => typeof handler === 'function'));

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
  if (typeof handler !== 'function') return Promise.resolve({ handled: false });
  const from = { ...(sender && typeof sender === 'object' ? sender : {}), id: globalThis.chrome?.runtime?.id };
  return new Promise((resolve, reject) => {
    let answered = false;
    const res = {
      send(data) {
        if (answered) return;
        answered = true;
        resolve({ handled: true, data });
      },
    };
    Promise.resolve()
      .then(() => handler({ name, body: body ?? undefined, sender: from }, res))
      .then(() => {
        if (!answered) resolve({ handled: true, data: undefined });
      }, (error) => {
        if (answered) return;
        answered = true;
        reject(error);
      });
  });
}

/**
 * Whether the reference supported a page by its address alone: its top-frame rule (core/utils.js checkSupportDomain and
 * isSupportedUrl), read without a page: not a confirmation or thank-you page, not a domain it fills only inside another
 * page's frame, and its site registry's domains, match patterns, or a constrained site's domain or pattern on one of its
 * routes (core/supported-sites.js), or iCIMS's sign-in and Wayfair's Avature application by their addresses. What the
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
    if (IFRAME_ONLY_DOMAINS.some((domain) => isDomainMatch(host, domain))) return false;
    const onSite = (rule) => rule.domains.some((domain) => isDomainMatch(host, domain))
      || rule.patterns.some((pattern) => pattern.includes(url.href));
    const onRoute = (rule) => {
      if (rule.domains.includes(PAYCOR_HOST)) return isPaycorJobUrl(url);
      return (rule.pathRegex?.test(url.pathname) ?? false)
        || (rule.urlRegex?.test(`${url.pathname}${url.search}${url.hash}`) ?? false);
    };
    return SUPPORT_DOMAINS.some((domain) => isDomainMatch(host, domain))
      || SUPPORT_PATTERNS.some((pattern) => pattern.includes(url.href))
      || CONSTRAINED_SITE_RULES.some((rule) => onSite(rule) && onRoute(rule));
  } catch {
    return false;
  }
}
