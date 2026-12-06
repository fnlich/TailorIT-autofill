var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "captureSuccessFactorsAnswerRequest",
    () => captureSuccessFactorsAnswerRequest
  ),
  parcelHelpers.export(
    exports,
    "isSuccessFactorsAnswerRequestPageCurrent",
    () => isSuccessFactorsAnswerRequestPageCurrent
  ),
  parcelHelpers.export(
    exports,
    "isSuccessFactorsAnswerRequestCurrent",
    () => isSuccessFactorsAnswerRequestCurrent
  ),
  parcelHelpers.export(
    exports,
    "hasSuccessFactorsUnrequestedControls",
    () => hasSuccessFactorsUnrequestedControls
  ),
  parcelHelpers.export(
    exports,
    "hasSuccessFactorsNewVisibleControls",
    () => hasSuccessFactorsNewVisibleControls
  );
var _enums = require("~core/enums"),
  _controlOwner = require("./control-owner");
let requestVisibleControls = new WeakMap;
function collectVisibleControls(request) {
  let visibleControls = new Set,
    forms = new Set(request.controls.map(control => control.form).filter(Boolean));
  for (let form of forms) {
    let roots = [form];
    for (let i = 0; i < roots.length; i++)
      for (let element of Array.from(roots[i].querySelectorAll?.("*") || [])) {
        if (element.shadowRoot && roots.push(element.shadowRoot),
          !["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName)
            || ["hidden", "password", "file", "submit", "button", "reset"].includes(element.type)
            || true !== element.isConnected
            || (0, _controlOwner.getSuccessFactorsControlForm)(element) !== form
            || element.getClientRects && 0 === element.getClientRects().length)
          continue;
        let style = element.ownerDocument.defaultView?.getComputedStyle?.(element);
        style?.visibility !== "hidden" && style?.display !== "none" && visibleControls.add(element)
      }
  }
  return visibleControls
}
function captureSuccessFactorsAnswerRequest(rules) {
  let controls = [];
  for (let rule of rules) {
    if ([(0, _enums.FIELD_TYPE).EDUCATION, (0, _enums.FIELD_TYPE).EMPLOYMENT, (0, _enums.FIELD_TYPE).SECTION].includes(rule.type))
      continue;
    let input = rule.$input || rule.$radioParent;
    if (!input || Array.isArray(input) || "function" != typeof input.closest) continue;
    let form = (0, _controlOwner.getSuccessFactorsControlForm)(input);
    controls.push({
      input: input,
      document: input.ownerDocument,
      form: form,
      owner: (0, _controlOwner.getSuccessFactorsControlOwner)(input),
      connected: true === input.isConnected
    })
  }
  let requestDocument = controls[0]?.document || ("undefined" == typeof document ? null : document),
    request = {
      rules: Object.freeze(rules.map(rule => Object.freeze({
        ...rule,
        ...Array.isArray(rule.options) ? { options: Object.freeze([...rule.options]) } : {}
      }))),
      document: requestDocument,
      href: requestDocument?.location?.href || ("undefined" == typeof window ? "" : window.location?.href || ""),
      controls: controls
    };
  return requestVisibleControls.set(request, collectVisibleControls(request)),
    request
}
function isSuccessFactorsAnswerRequestPageCurrent(request) {
  let currentDocument = "undefined" == typeof document ? request.document : document,
    currentHref = currentDocument?.location?.href || ("undefined" == typeof window ? "" : window.location?.href || "");
  return currentDocument === request.document && currentHref === request.href
}
function isSuccessFactorsAnswerRequestCurrent(request) {
  return isSuccessFactorsAnswerRequestPageCurrent(request)
    && request.controls.every(control => {
      let{ input: input, form: form, owner: owner, document: controlDocument } = control;
      return control.connected
        && true === input.isConnected
        && input.ownerDocument === controlDocument
        && (0, _controlOwner.getSuccessFactorsControlForm)(input) === form
        && (0, _controlOwner.getSuccessFactorsControlOwner)(input) === owner
        && (!form || true === form.isConnected && form.ownerDocument === controlDocument)
        && (!owner || true === owner.isConnected && owner.ownerDocument === controlDocument)
    })
}
function hasSuccessFactorsUnrequestedControls(request, rules) {
  let requestedInputs = new Set(request.controls.map(control => control.input)),
    requestedForms = new Set(request.controls.map(control => control.form).filter(Boolean)),
    answerableRules = rules.filter(rule => [
      (0, _enums.FIELD_TYPE).TEXT,
      (0, _enums.FIELD_TYPE).NUMBER,
      (0, _enums.FIELD_TYPE).SELECT,
      (0, _enums.FIELD_TYPE).SELECT_ORIGINAL,
      (0, _enums.FIELD_TYPE).CHECKBOX,
      (0, _enums.FIELD_TYPE).RADIO,
      (0, _enums.FIELD_TYPE).RADIOGROUP,
      (0, _enums.FIELD_TYPE).DATE
    ].includes(rule.type));
  return captureSuccessFactorsAnswerRequest(answerableRules).controls.some(control => control.connected
    && control.document === request.document
    && !!control.form
    && requestedForms.has(control.form)
    && !requestedInputs.has(control.input))
}
function hasSuccessFactorsNewVisibleControls(request, currentRules) {
  let knownControls = requestVisibleControls.get(request);
  if (!knownControls) return false;
  let requestedForms = new Set(request.controls.map(control => control.form).filter(Boolean)),
    sectionInputs = [],
    collectSectionInputs = (ruleList, insideSection = false) => {
      for (let rule of ruleList) {
        let isSection = insideSection || rule.type === _enums.FIELD_TYPE.EDUCATION || rule.type === _enums.FIELD_TYPE.EMPLOYMENT;
        if (isSection) {
          let input = rule.$input || rule.$radioParent;
          input
            && !Array.isArray(input)
            && true === input.isConnected
            && input.ownerDocument === request.document
            && requestedForms.has((0, _controlOwner.getSuccessFactorsControlForm)(input))
            && sectionInputs.push(input)
        }
        let children = rule.children;
        Array.isArray(children) && collectSectionInputs(children, isSection)
      }
    };
  collectSectionInputs(currentRules || []);
  let containsAcrossShadow = (container, node) => {
      for (let current = node; current;) {
        if (current === container || container.contains?.(current)) return true;
        current = current.getRootNode?.()?.host || null
      }
      return false
    },
    hasNewControls = false;
  for (let element of collectVisibleControls(request))
    knownControls.has(element)
      || (sectionInputs.some(sectionInput => containsAcrossShadow(sectionInput, element))
        ? knownControls.add(element)
        : hasNewControls = true);
  return hasNewControls
}
