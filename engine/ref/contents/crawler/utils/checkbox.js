var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "fillCheckbox", () => fillCheckbox);
var _xpath = require("~core/xpath");
async function fillCheckbox(checkbox, shouldClick = true) {
  if (!checkbox.checked) {
    if (checkbox.focus(),
      checkbox.dispatchEvent(new Event("focus", { bubbles: true, cancelable: false })),
      shouldClick) checkbox.click();
    else {
      checkbox.checked = true,
        checkbox.dispatchEvent(new Event("change", { bubbles: true, cancelable: false }));
      let checkboxWrapper = (0, _xpath.getFirstOrderedNode)('./ancestor::div[@role="checkbox"]', checkbox);
      checkboxWrapper && checkboxWrapper.dispatchEvent(new Event("click", { bubbles: true, cancelable: false }))
    }
    checkbox.blur(),
      checkbox.dispatchEvent(new Event("blur", { bubbles: true, cancelable: false }))
  }
}
