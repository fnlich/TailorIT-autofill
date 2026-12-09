export async function waitForOracleProfileItemReadyInMainWorld(options) {
  const isVisible = element => element.isConnected && element.getClientRects().length > 0 && getComputedStyle(element).visibility !== "hidden";
  const unwrap = value => typeof value !== "function" ? value : typeof value.peek === "function" ? value.peek() : undefined;
  const deadline = Date.now() + Math.min(10000, Math.max(0, options.timeoutMs));
  const checkReady = () => {
    let profileItemViewModel;
    const matchingBlocks = Array.from(document.querySelectorAll("apply-flow-block")).filter(block => {
      const headerText = block.querySelector(".apply-flow-block__header h2, .apply-flow-block__header h3")?.textContent || "";
      return isVisible(block) && (options.kind === "education" ? /\beducation\b/i.test(headerText) || /^college\s*\/\s*university$/i.test(headerText.trim()) : /\b(experience|employment|work history)\b/i.test(headerText));
    });
    const containers = matchingBlocks.flatMap(matchingBlock => Array.from(matchingBlock.querySelectorAll(".profile-item-container")));
    if (containers.length === 0) return {
      ready: false,
      managed: false
    };
    if (containers.length !== 1) return {
      ready: false,
      managed: true
    };
    const container = containers[0];
    for (const koKey of Object.keys(container).filter(key => key.startsWith("__ko__"))) {
      const koData = Object.getOwnPropertyDescriptor(container, koKey)?.value;
      for (const descriptor of Object.values(Object.getOwnPropertyDescriptors(koData || {}))) {
        const bindingContext = descriptor.value?.context;
        const viewModel = bindingContext?.$component || bindingContext?.$data;
        if (viewModel && "isReady" in viewModel && "forms" in viewModel) profileItemViewModel = viewModel;
      }
    }
    if (!profileItemViewModel || unwrap(profileItemViewModel.isReady) !== true || unwrap(profileItemViewModel.hasActiveForm) !== false || unwrap(profileItemViewModel.inlineFormInfo?.showAddProfileItemButton) !== true) return {
      ready: false,
      managed: true
    };
    const addButtons = Array.from(container.querySelectorAll<HTMLButtonElement>("button.apply-flow-profile-item-tile__new-tile")).filter(button => isVisible(button) && (!options.buttonId || button.id === options.buttonId));
    return {
      managed: true,
      ready: addButtons.length === 1 && (options.phase === "closed" || !addButtons[0].disabled)
    };
  };
  try {
    for (;;) {
      const result = checkReady();
      if (result.ready || Date.now() >= deadline) return result;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  } catch {
    return {
      ready: false,
      managed: true
    };
  }
}
