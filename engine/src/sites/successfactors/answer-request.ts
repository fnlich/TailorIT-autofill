import { FIELD_TYPE } from "../../constants/core-enums";
import { getSuccessFactorsControlForm, getSuccessFactorsControlOwner } from "./control-owner";
const requestVisibleControls = new WeakMap();
function collectVisibleControls(request) {
  const visibleControls = new Set();
  const forms = new Set(request.controls.map(control => control.form).filter(Boolean));
  for (const form of forms) {
    const roots = [form];
    for (let i = 0; i < roots.length; i++) for (const element of Array.from(roots[i].querySelectorAll?.("*") || [])) {
      if (element.shadowRoot) roots.push(element.shadowRoot);
      if (!["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName) || ["hidden", "password", "file", "submit", "button", "reset"].includes(element.type) || element.isConnected !== true || getSuccessFactorsControlForm(element) !== form || element.getClientRects && element.getClientRects().length === 0) continue;
      const style = element.ownerDocument.defaultView?.getComputedStyle?.(element);
      if (style?.visibility !== "hidden" && style?.display !== "none") visibleControls.add(element);
    }
  }
  return visibleControls;
}
export function captureSuccessFactorsAnswerRequest(rules) {
  const controls = [];
  for (const rule of rules) {
    if ([FIELD_TYPE.EDUCATION, FIELD_TYPE.EMPLOYMENT, FIELD_TYPE.SECTION].includes(rule.type)) continue;
    const input = rule.$input || rule.$radioParent;
    if (!input || Array.isArray(input) || typeof input.closest !== "function") continue;
    const form = getSuccessFactorsControlForm(input);
    controls.push({
      input,
      document: input.ownerDocument,
      form,
      owner: getSuccessFactorsControlOwner(input),
      connected: input.isConnected === true
    });
  }
  const requestDocument = controls[0]?.document || (typeof document === "undefined" ? null : document);
  const request = {
    rules: Object.freeze(rules.map(rule => Object.freeze({
      ...rule,
      ...(Array.isArray(rule.options) ? {
        options: Object.freeze([...rule.options])
      } : {})
    }))),
    document: requestDocument,
    href: requestDocument?.location?.href || (typeof window === "undefined" ? "" : window.location?.href || ""),
    controls
  };
  requestVisibleControls.set(request, collectVisibleControls(request));
  return request;
}
export function isSuccessFactorsAnswerRequestPageCurrent(request) {
  const currentDocument = typeof document === "undefined" ? request.document : document;
  const currentHref = currentDocument?.location?.href || (typeof window === "undefined" ? "" : window.location?.href || "");
  return currentDocument === request.document && currentHref === request.href;
}
export function isSuccessFactorsAnswerRequestCurrent(request) {
  return isSuccessFactorsAnswerRequestPageCurrent(request) && request.controls.every(control => {
    const {
      input,
      form,
      owner,
      document: controlDocument
    } = control;
    return control.connected && input.isConnected === true && input.ownerDocument === controlDocument && getSuccessFactorsControlForm(input) === form && getSuccessFactorsControlOwner(input) === owner && (!form || form.isConnected === true && form.ownerDocument === controlDocument) && (!owner || owner.isConnected === true && owner.ownerDocument === controlDocument);
  });
}
export function hasSuccessFactorsUnrequestedControls(request, rules) {
  const requestedInputs = new Set(request.controls.map(control => control.input));
  const requestedForms = new Set(request.controls.map(control => control.form).filter(Boolean));
  const answerableRules = rules.filter(rule => [FIELD_TYPE.TEXT, FIELD_TYPE.NUMBER, FIELD_TYPE.SELECT, FIELD_TYPE.SELECT_ORIGINAL, FIELD_TYPE.CHECKBOX, FIELD_TYPE.RADIO, FIELD_TYPE.RADIOGROUP, FIELD_TYPE.DATE].includes(rule.type));
  return captureSuccessFactorsAnswerRequest(answerableRules).controls.some(control => control.connected && control.document === request.document && !!control.form && requestedForms.has(control.form) && !requestedInputs.has(control.input));
}
export function hasSuccessFactorsNewVisibleControls(request, currentRules) {
  const knownControls = requestVisibleControls.get(request);
  if (!knownControls) return false;
  const requestedForms = new Set(request.controls.map(control => control.form).filter(Boolean));
  const sectionInputs = [];
  const collectSectionInputs = (ruleList, insideSection = false) => {
    for (const rule of ruleList) {
      const isSection = insideSection || rule.type === FIELD_TYPE.EDUCATION || rule.type === FIELD_TYPE.EMPLOYMENT;
      if (isSection) {
        const input = rule.$input || rule.$radioParent;
        if (input && !Array.isArray(input) && input.isConnected === true && input.ownerDocument === request.document && requestedForms.has(getSuccessFactorsControlForm(input))) sectionInputs.push(input);
      }
      const children = rule.children;
      if (Array.isArray(children)) collectSectionInputs(children, isSection);
    }
  };
  collectSectionInputs(currentRules || []);
  const containsAcrossShadow = (container, node) => {
    for (let current = node; current;) {
      if (current === container || container.contains?.(current)) return true;
      current = current.getRootNode?.()?.host || null;
    }
    return false;
  };
  let hasNewControls = false;
  for (const element of collectVisibleControls(request)) if (!knownControls.has(element)) if (sectionInputs.some(sectionInput => containsAcrossShadow(sectionInput, element))) knownControls.add(element);else hasNewControls = true;
  return hasNewControls;
}
