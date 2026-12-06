var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "findCatsoneApplyEntry", () => findCatsoneApplyEntry),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm);
var _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout);
let getNormalizedText = element => element.textContent?.replace(/\s+/g, " ").trim().toLowerCase();
function findCatsoneApplyEntry() {
  return Array.from(document.querySelectorAll("a[href], button"))
    .find(element => {
      if ("apply now" !== getNormalizedText(element) || element.closest("form")) return false;
      if ("BUTTON" === element.tagName) return !element.hasAttribute("disabled");
      let url = new URL(element.getAttribute("href"), location.href);
      return url.origin === location.origin
        && url.pathname === `${location.pathname.replace(/\/$/, "")}/apply`
        && (!url.searchParams.has("ti_id")
          || url.searchParams.get("ti_id") === new URL(location.href).searchParams.get("ti_id"))
    })
}
function findApplicationFormField() {
  return document.querySelector('form#application input:not([type="hidden"]), form#application textarea, .form-group input:not([type="hidden"]), .form-group textarea')
}
function findFillManuallyButton() {
  return Array.from(document.querySelectorAll("a, button"))
    .find(element => "fill manually" === getNormalizedText(element))
}
async function preFillForm() {
  if (findApplicationFormField()) return;
  let applyEntry = findCatsoneApplyEntry();
  if (!applyEntry && !findFillManuallyButton()) return;
  if (applyEntry) {
    if ("A" === applyEntry.tagName) {
      let applyUrl = new URL(applyEntry.getAttribute("href"), location.href),
        jrId = new URL(location.href).searchParams.get("ti_id");
      jrId
        && !applyUrl.searchParams.has("ti_id")
        && (applyUrl.searchParams.set("ti_id", jrId),
          applyEntry.setAttribute("href", applyUrl.href))
    }
    applyEntry.click()
  }
  let target = await (0, _getTargetOrTimeoutDefault.default)(
    () => findApplicationFormField() || findFillManuallyButton(),
    () => false,
    100
  );
  if (!target) throw Error("CatsOne application form did not open");
  if (!findApplicationFormField()
    && (target.click(),
      !await (0, _getTargetOrTimeoutDefault.default)(findApplicationFormField, () => false, 100)))
    throw Error("CatsOne manual application form did not open")
}
