// Constant values of sites/adobe: each defined here once and imported where it is used.
// sites/adobe/index
export const SITE_NAME = "adobe";
// sites/adobe/operations (in fillDateField)
export const MAX_NAVIGATIONS = 5;
// sites/adobe/operations (in fillAgreementCheckbox)
export const AGREEMENT_IDS = ["emailAgreement", "smsOptIn", "agreementCheck"];
// sites/adobe/style
export const ADOBE_APPLY_PAGE_LAYOUT_FIX_STYLE_ID = "tailorit-adobe-apply-page-layout-fix";
// sites/adobe/tracking-snapshot
export const ACTION_BUTTON_SELECTOR = 'button, input[type="submit"], input[type="button"], a[role="button"], [role="button"]';
export const SUBMIT_ACTION_PATTERN = /\b(submit|continue|next|apply)\b/i;
export const NON_SUBMIT_ACTION_PATTERN = /\b(back|previous|cancel|delete|remove|upload|add|linkedin)\b/i;
