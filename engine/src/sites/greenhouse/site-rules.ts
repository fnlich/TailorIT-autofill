import { getCurrentSiteRulesSnapshot } from "../../fill/shared/site-rules-session";
import { createSiteRuleAccessors } from "../../core/site-rules/site-accessors";
import greenhouseJson from "../../constants/site-rules/greenhouse.json";
import { SITE_KEY } from "../../constants/sites/greenhouse";
const siteRuleAccessors = createSiteRuleAccessors({
  siteKey: SITE_KEY,
  builtin: greenhouseJson,
  getSnapshotRules: () => {
    const snapshot = getCurrentSiteRulesSnapshot();
    return snapshot && snapshot.siteKey === SITE_KEY ? snapshot.rules : null;
  }
});
export const ghActiveRules = siteRuleAccessors.activeRules;
export const ghSelectorList = siteRuleAccessors.selectorList;
export const ghCss = siteRuleAccessors.css;
export const ghCssList = siteRuleAccessors.cssList;
export const ghAnswerList = siteRuleAccessors.answerList;
export const ghAnswerRecord = siteRuleAccessors.answerRecord;
export const ghLabelList = siteRuleAccessors.labelList;
export const ghParam = siteRuleAccessors.param;
export const ghLabelRegExp = siteRuleAccessors.labelRegExp;
export const ghAnswerRegExp = siteRuleAccessors.answerRegExp;
export const ghAnswerRegExpList = siteRuleAccessors.answerRegExpList;
export const ghSelectorTemplate = siteRuleAccessors.selectorTemplate;
export const ghAnswerTemplate = siteRuleAccessors.answerTemplate;
export const __ghSelectorListFrom = siteRuleAccessors.selectorListFrom;
export const __ghAnswerListFrom = siteRuleAccessors.answerListFrom;
export const __ghAnswerRecordFrom = siteRuleAccessors.answerRecordFrom;
export const __ghLabelListFrom = siteRuleAccessors.labelListFrom;
export const __ghParamFrom = siteRuleAccessors.paramFrom;
