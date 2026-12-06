var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
async function waitForOracleProfileItemReadyInMainWorld(options) {
  let isVisible = element => element.isConnected && element.getClientRects().length > 0 && "hidden" !== getComputedStyle(element).visibility,
    unwrap = value => "function" != typeof value ? value : "function" == typeof value.peek ? value.peek() : undefined,
    deadline = Date.now() + Math.min(1e4, Math.max(0, options.timeoutMs)),
    checkReady = () => {
      let profileItemViewModel;
      let matchingBlocks = Array.from(document.querySelectorAll("apply-flow-block"))
          .filter(block => {
            let headerText = block.querySelector(".apply-flow-block__header h2, .apply-flow-block__header h3")?.textContent || "";
            return isVisible(block)
              && ("education" === options.kind
                ? /\beducation\b/i.test(headerText) || /^college\s*\/\s*university$/i.test(headerText.trim())
                : /\b(experience|employment|work history)\b/i.test(headerText))
          }),
        containers = matchingBlocks.flatMap(matchingBlock => Array.from(matchingBlock.querySelectorAll(".profile-item-container")));
      if (0 === containers.length) return { ready: false, managed: false };
      if (1 !== containers.length) return { ready: false, managed: true };
      let container = containers[0];
      for (let koKey of Object.keys(container).filter(key => key.startsWith("__ko__"))) {
        let koData = Object.getOwnPropertyDescriptor(container, koKey)?.value;
        for (let descriptor of Object.values(Object.getOwnPropertyDescriptors(koData || {}))) {
          let bindingContext = descriptor.value?.context,
            viewModel = bindingContext?.$component || bindingContext?.$data;
          viewModel && "isReady" in viewModel && "forms" in viewModel && (profileItemViewModel = viewModel)
        }
      }
      if (!profileItemViewModel
        || true !== unwrap(profileItemViewModel.isReady)
        || false !== unwrap(profileItemViewModel.hasActiveForm)
        || true !== unwrap(profileItemViewModel.inlineFormInfo?.showAddProfileItemButton))
        return { ready: false, managed: true };
      let addButtons = Array.from(container.querySelectorAll("button.apply-flow-profile-item-tile__new-tile"))
        .filter(button => isVisible(button) && (!options.buttonId || button.id === options.buttonId));
      return {
        managed: true,
        ready: 1 === addButtons.length && ("closed" === options.phase || !addButtons[0].disabled)
      }
    };
  try {
    for (;;) {
      let result = checkReady();
      if (result.ready || Date.now() >= deadline) return result;
      await new Promise(resolve => setTimeout(resolve, 100))
    }
  } catch {
    return { ready: false, managed: true }
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "waitForOracleProfileItemReadyInMainWorld",
    () => waitForOracleProfileItemReadyInMainWorld
  )
