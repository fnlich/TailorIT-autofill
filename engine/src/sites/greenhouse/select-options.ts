import { checkpoint } from "../../fill/methods/cancellation";
import { triggerEvents } from "../../fill/methods/dom";
import { waitForCondition } from "../../fill/methods/observer";
import { delay } from "../../utils/delay";
import { reactSelect, timing } from "./rules-contract";
export async function collectGreenhouseSelectOptions({
  container,
  input,
  label,
  listboxId,
  isLoading,
  retryEmpty
}) {
  const initialControlState = {
    id: input.id,
    name: input.name,
    form: input.form,
    parent: input.parentElement,
    labelFor: label?.getAttribute("for"),
    labelText: label?.textContent
  };
  const isControlCurrent = () => container.isConnected && input.isConnected && container.contains(input) && input.id === initialControlState.id && input.name === initialControlState.name && input.form === initialControlState.form && input.parentElement === initialControlState.parent && !input.matches(":disabled") && !input.closest('[inert], [aria-disabled="true"]') && (!label || label.isConnected && container.contains(label) && label.getAttribute("for") === initialControlState.labelFor && label.textContent === initialControlState.labelText);
  const isVisible = element => element.isConnected && !element.closest('[hidden], [aria-hidden="true"]') && element.getClientRects().length > 0;
  const findMenu = () => {
    if (!isControlCurrent() || input.getAttribute("aria-expanded") === "false") return null;
    const referencedIds = [input.getAttribute("aria-controls"), input.getAttribute("aria-owns")].flatMap(idList => (idList || "").split(/\s+/)).filter(Boolean);
    const listboxIds = [...new Set(referencedIds.length ? referencedIds : listboxId ? [listboxId] : [])];
    let visibleMenus = listboxIds.map(id => document.getElementById(id)).filter(menu => !!menu && isVisible(menu));
    if (!listboxIds.length) {
      const listboxes = container.querySelectorAll('[role="listbox"]');
      visibleMenus = Array.from(listboxes.length ? listboxes : container.querySelectorAll(reactSelect.menu())).filter(isVisible);
    }
    return visibleMenus.length !== 1 || visibleMenus[0].contains(input) ? null : visibleMenus[0];
  };
  const readOptionTexts = () => Array.from(findMenu()?.querySelectorAll(reactSelect.option()) || []).filter(isVisible).map(option => option.textContent?.trim() || "").filter(Boolean);
  const dispatchEvents = (target, eventNames) => {
    for (const eventName of eventNames) {
      checkpoint();
      if (!isControlCurrent() || !target.isConnected || !container.contains(target)) return;
      triggerEvents(target, [eventName]);
    }
  };
  const closeMenu = async () => {
    if (findMenu()) {
      input.dispatchEvent(new KeyboardEvent("keydown", {
        key: "Escape",
        code: "Escape",
        keyCode: 27,
        bubbles: true,
        cancelable: true
      }));
      await delay(timing.planbMenuCloseStepDelayMs());
      if (findMenu()) {
        const indicators = container.querySelector(reactSelect.indicators());
        if (indicators) dispatchEvents(indicators, ["mousedown", "click"]);
        await delay(timing.planbMenuCloseStepDelayMs());
      }
      if (findMenu()) {
        input.blur();
        await delay(timing.planbMenuCloseStepDelayMs());
      }
    }
  };
  const waitForOptions = async () => (isLoading ? await delay(timing.planbLoadingDelayMs()) : (await waitForCondition(() => !isControlCurrent() || !!findMenu(), {
    timeout: timing.planbMenuAppearTimeoutMs(),
    interval: timing.planbMenuAppearIntervalMs(),
    observeTarget: document.body
  }), isControlCurrent() && !findMenu() && (await delay(timing.planbMenuRetryDelayMs()))), isControlCurrent() && findMenu()) ? (await waitForCondition(() => !isControlCurrent() || readOptionTexts().length > 0, {
    timeout: timing.planbOptionsTimeoutMs(),
    interval: timing.planbOptionsIntervalMs(),
    observeTarget: document.body
  }), isControlCurrent() ? readOptionTexts() : []) : [];
  checkpoint();
  if (!isControlCurrent()) return [];
  dispatchEvents(input, ["focus", "mousedown", "mouseup"]);
  let optionTexts = await waitForOptions();
  if (!optionTexts.length && retryEmpty && isControlCurrent()) {
    console.debug("[Greenhouse][SelectOptions] retry", {
      menuPresent: !!findMenu(),
      visibilityState: document.visibilityState
    });
    await closeMenu();
    checkpoint();
    if (isControlCurrent() && !findMenu()) {
      input.blur();
      if (isControlCurrent()) input.focus({
        preventScroll: true
      });
      if (isControlCurrent() && !findMenu()) {
        const control = input.closest(reactSelect.control()) || input;
        dispatchEvents(control, ["mousedown", "mouseup", "click"]);
      }
      if (isControlCurrent()) optionTexts = await waitForOptions();
    }
    console.debug("[Greenhouse][SelectOptions] retry result", {
      optionCount: optionTexts.length,
      controlCurrent: isControlCurrent(),
      visibilityState: document.visibilityState
    });
  }
  if (isControlCurrent()) await closeMenu();
  return isControlCurrent() ? optionTexts : [];
}
