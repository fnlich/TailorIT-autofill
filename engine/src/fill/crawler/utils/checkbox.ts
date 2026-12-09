import { getFirstOrderedNode } from "../../../core/xpath";
export async function fillCheckbox(checkbox, shouldClick = true) {
  if (!checkbox.checked) {
    checkbox.focus();
    checkbox.dispatchEvent(new Event("focus", {
      bubbles: true,
      cancelable: false
    }));
    if (shouldClick) checkbox.click();else {
      checkbox.checked = true;
      checkbox.dispatchEvent(new Event("change", {
        bubbles: true,
        cancelable: false
      }));
      const checkboxWrapper = getFirstOrderedNode('./ancestor::div[@role="checkbox"]', checkbox);
      if (checkboxWrapper) checkboxWrapper.dispatchEvent(new Event("click", {
        bubbles: true,
        cancelable: false
      }));
    }
    checkbox.blur();
    checkbox.dispatchEvent(new Event("blur", {
      bubbles: true,
      cancelable: false
    }));
  }
}
