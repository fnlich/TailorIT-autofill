var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "fillOracleQuickTextField", () => fillOracleQuickTextField);
var _dom = require("~contents/methods/dom"),
  _observer = require("~contents/methods/observer"),
  _url = require("~contents/sites/oraclecloud/url");
function isEditableInput(input) {
  if (!input.isConnected
    || input.disabled
    || input.readOnly
    || input.matches(":disabled")
    || input.closest(".input-row--invisible"))
    return false;
  for (let ancestor = input; ancestor; ancestor = ancestor.parentElement)
    if (null !== ancestor.getAttribute("inert") || "true" === ancestor.getAttribute("aria-disabled")) return false;
  return true
}
function isElementVisible(element) {
  if (!element.isConnected) return false;
  let rect = element.getBoundingClientRect(),
    style = window.getComputedStyle(element);
  return rect.width > 0 && rect.height > 0 && "none" !== style.display && "hidden" !== style.visibility && "0" !== style.opacity
}
function acceptsValue(input, value) {
  if (input.minLength >= 0 && value.length > 0 && value.length < input.minLength
    || input.maxLength >= 0 && value.length > input.maxLength)
    return false;
  let probeInput = input.cloneNode(false);
  return probeInput.value = value,
    probeInput.value === value && false !== probeInput.checkValidity()
}
async function fillOracleQuickTextField(input, value) {
  let flowBlock = input?.closest("quick-apply-flow-block");
  if (!flowBlock || !(0, _url.isOracleQuickApplySectionPath)(window.location.pathname))
    return (0, _dom.fillInputTextField)(input, value);
  let applyFlowBlock = flowBlock.querySelector(":scope > .apply-flow-block"),
    isTextLikeInput = "TEXTAREA" === input.tagName || /^(text|search|url|tel|email|password)$/.test(input.type),
    text = String(value ?? "");
  if (!isTextLikeInput
    || !applyFlowBlock
    || !applyFlowBlock.contains(input)
    || !isElementVisible(applyFlowBlock)
    || !isEditableInput(input)
    || !acceptsValue(input, text)) return false;
  let originalName = input.name,
    originalType = input.type,
    originalForm = input.form,
    isSameField = () => input.name === originalName
      && input.type === originalType
      && input.form === originalForm
      && input.closest("quick-apply-flow-block") === flowBlock
      && flowBlock.querySelector(":scope > .apply-flow-block") === applyFlowBlock
      && applyFlowBlock.contains(input),
    isMarkedInvalid = () => "true" === input.getAttribute("aria-invalid") || false === input.checkValidity(),
    wasInvalidBefore = isMarkedInvalid(),
    fillResult = await (0, _dom.fillInputTextField)(input, text),
    isValueApplied = () => isSameField()
      && isEditableInput(input)
      && isElementVisible(applyFlowBlock)
      && input.value === text
      && acceptsValue(input, text);
  if (!isValueApplied()) return false;
  let isInvalidAfterFill = isMarkedInvalid();
  if (false !== fillResult && !isInvalidAfterFill) return true;
  if (false === fillResult && !wasInvalidBefore && !isInvalidAfterFill) return false;
  let isFieldLost = false,
    isValidationSettled = await (0, _observer.waitForCondition)(
      () => isValueApplied() ? !isMarkedInvalid() : (isFieldLost = true, true),
      { timeout: 1e3, interval: 50, observeTarget: document.body }
    );
  return isValidationSettled && !isFieldLost && isValueApplied() && !isMarkedInvalid()
}
