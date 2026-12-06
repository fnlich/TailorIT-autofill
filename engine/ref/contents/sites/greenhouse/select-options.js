var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "collectGreenhouseSelectOptions",
    () => collectGreenhouseSelectOptions
  );
var _cancellation = require("~contents/methods/cancellation"),
  _dom = require("~contents/methods/dom"),
  _observer = require("~contents/methods/observer"),
  _delay = require("~utils/delay"),
  _rulesContract = require("./rules-contract");
async function collectGreenhouseSelectOptions({
  container: container,
  input: input,
  label: label,
  listboxId: listboxId,
  isLoading: isLoading,
  retryEmpty: retryEmpty
}) {
  let initialControlState = {
      id: input.id,
      name: input.name,
      form: input.form,
      parent: input.parentElement,
      labelFor: label?.getAttribute("for"),
      labelText: label?.textContent
    },
    isControlCurrent = () => container.isConnected
      && input.isConnected
      && container.contains(input)
      && input.id === initialControlState.id
      && input.name === initialControlState.name
      && input.form === initialControlState.form
      && input.parentElement === initialControlState.parent
      && !input.matches(":disabled")
      && !input.closest('[inert], [aria-disabled="true"]')
      && (!label
        || label.isConnected
          && container.contains(label)
          && label.getAttribute("for") === initialControlState.labelFor
          && label.textContent === initialControlState.labelText),
    isVisible = element => element.isConnected && !element.closest('[hidden], [aria-hidden="true"]') && element.getClientRects().length > 0,
    findMenu = () => {
      if (!isControlCurrent() || "false" === input.getAttribute("aria-expanded")) return null;
      let referencedIds = [input.getAttribute("aria-controls"), input.getAttribute("aria-owns")].flatMap(idList => (idList || "").split(/\s+/))
          .filter(Boolean),
        listboxIds = [...new Set(referencedIds.length ? referencedIds : listboxId ? [listboxId] : [])],
        visibleMenus = listboxIds.map(id => document.getElementById(id)).filter(menu => !!menu && isVisible(menu));
      if (!listboxIds.length) {
        let listboxes = container.querySelectorAll('[role="listbox"]');
        visibleMenus = Array.from(listboxes.length ? listboxes : container.querySelectorAll((0, _rulesContract.reactSelect).menu()))
          .filter(isVisible)
      }
      return 1 !== visibleMenus.length || visibleMenus[0].contains(input) ? null : visibleMenus[0]
    },
    readOptionTexts = () => Array
      .from(findMenu()?.querySelectorAll(_rulesContract.reactSelect.option()) || [])
      .filter(isVisible)
      .map(option => option.textContent?.trim() || "")
      .filter(Boolean),
    dispatchEvents = (target, eventNames) => {
      for (let eventName of eventNames) {
        if ((0, _cancellation.checkpoint)(),
          !isControlCurrent() || !target.isConnected || !container.contains(target)) return;
        (0, _dom.triggerEvents)(target, [eventName])
      }
    },
    closeMenu = async() => {
      if (findMenu()) {
        if (input.dispatchEvent(new KeyboardEvent(
          "keydown",
          { key: "Escape", code: "Escape", keyCode: 27, bubbles: true, cancelable: true }
        )),
          await (0, _delay.delay)((0, _rulesContract.timing).planbMenuCloseStepDelayMs()),
          findMenu()) {
          let indicators = container.querySelector((0, _rulesContract.reactSelect).indicators());
          indicators && dispatchEvents(indicators, ["mousedown", "click"]),
            await (0, _delay.delay)((0, _rulesContract.timing).planbMenuCloseStepDelayMs())
        }
        findMenu() && (input.blur(),
          await (0, _delay.delay)((0, _rulesContract.timing).planbMenuCloseStepDelayMs()))
      }
    },
    waitForOptions = async() => (isLoading
      ? await (0, _delay.delay)((0, _rulesContract.timing).planbLoadingDelayMs())
      : (await (0, _observer.waitForCondition)(() => !isControlCurrent() || !!findMenu(), {
        timeout: (0, _rulesContract.timing).planbMenuAppearTimeoutMs(),
        interval: (0, _rulesContract.timing).planbMenuAppearIntervalMs(),
        observeTarget: document.body
      }),
        isControlCurrent() && !findMenu() && await (0, _delay.delay)((0, _rulesContract.timing).planbMenuRetryDelayMs())),
      isControlCurrent() && findMenu())
      ? (await (0, _observer.waitForCondition)(() => !isControlCurrent() || readOptionTexts().length > 0, {
        timeout: (0, _rulesContract.timing).planbOptionsTimeoutMs(),
        interval: (0, _rulesContract.timing).planbOptionsIntervalMs(),
        observeTarget: document.body
      }),
        isControlCurrent() ? readOptionTexts() : [])
      : [];
  if ((0, _cancellation.checkpoint)(), !isControlCurrent()) return [];
  dispatchEvents(input, ["focus", "mousedown", "mouseup"]);
  let optionTexts = await waitForOptions();
  if (!optionTexts.length && retryEmpty && isControlCurrent()) {
    if (console.debug(
      "[Greenhouse][SelectOptions] retry",
      { menuPresent: !!findMenu(), visibilityState: document.visibilityState }
    ),
      await closeMenu(),
      (0, _cancellation.checkpoint)(),
      isControlCurrent() && !findMenu()) {
      if (input.blur(),
        isControlCurrent() && input.focus({ preventScroll: true }),
        isControlCurrent() && !findMenu()) {
        let control = input.closest((0, _rulesContract.reactSelect).control()) || input;
        dispatchEvents(control, ["mousedown", "mouseup", "click"])
      }
      isControlCurrent() && (optionTexts = await waitForOptions())
    }
    console.debug("[Greenhouse][SelectOptions] retry result", {
      optionCount: optionTexts.length,
      controlCurrent: isControlCurrent(),
      visibilityState: document.visibilityState
    })
  }
  return isControlCurrent() && await closeMenu(),
    isControlCurrent() ? optionTexts : []
}
