// PROFILE_CURRENT_STAGE is defined once, in ./enums (the same value).
export { PROFILE_CURRENT_STAGE } from "./enums";
export const RENDER_STEP = {
  INITIAL: 0,
  0: "INITIAL",
  FILLING: 1,
  1: "FILLING",
  FILLED: 2,
  2: "FILLED",
  FAILED: 3,
  3: "FAILED"
};
export const MESSAGE_EVENTS = {
  autoFillStartFromIframe: "autoFillStartFromIframe",
  autoFillResultFromIframe: "autoFillResultFromIframe",
  autoFillCompleteFromIframe: "autoFillCompleteFromIframe",
  autoFillReloadIframe: "autoFillReloadIframe",
  updateResultFromIframe: "updateResultFromIframe",
  sendHttpStatusIframe: "sendHttpStatusIframe",
  complateAgent: "complateAgent",
  agentStartFillingFields: "agentStartFillingFields",
  agentGetResumeInfo: "agentGetResumeInfo",
  agentSubmitClicked: "agentSubmitClicked",
  agentCheckCoverLetter: "agentCheckCoverLetter"
};
export const FIELD_TYPE = {
  TEXT: "text",
  NUMBER: "number",
  COVER_LETTER: "cover-letter",
  CHECKBOX: "checkbox",
  SELECT: "select",
  RADIO: "radio",
  SEARCH: "search",
  SELECT_ORIGINAL: "select-original",
  MULTI_SELECT: "multi-select",
  LISTBOX: "listbox",
  EMPLOYMENT: "employment",
  EDUCATION: "education",
  DROPDOWN: "dropdown",
  DATE: "date",
  RADIOGROUP: "radio-group",
  BAMBOOHR_SPECIAL: "bamboohr-special",
  SECTION: "section",
  ASHBY_SEARCH: "ashby-search"
};
export const APPLICATION_STATUS = {
  RUNNING: 0,
  0: "RUNNING",
  SUCCESS: 1,
  1: "SUCCESS",
  FAILED: 2,
  2: "FAILED"
};
export const MIME_TYPE = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
};
