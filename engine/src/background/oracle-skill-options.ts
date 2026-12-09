export function readOracleSkillOptionsInMainWorld() {
  const emptyResult = {
    options: []
  };
  const unwrap = maybeObservable => typeof maybeObservable === "function" ? maybeObservable.peek?.() : maybeObservable;
  try {
    let skillViewModel;
    const skillBlocks = Array.from(document.querySelectorAll("apply-flow-block")).filter(block => {
      const headerText = block.querySelector(".apply-flow-block__header h2, .apply-flow-block__header h3")?.textContent?.trim() || "";
      return /^(?:technical\s+)?skills$/i.test(headerText) && block.isConnected && block.getClientRects().length > 0;
    });
    if (skillBlocks.length !== 1) return emptyResult;
    const itemContainers = skillBlocks[0].querySelectorAll(".profile-item-container");
    if (itemContainers.length !== 1) return emptyResult;
    for (const koKey of Object.keys(itemContainers[0]).filter(key => key.startsWith("__ko__"))) {
      const koData = Object.getOwnPropertyDescriptor(itemContainers[0], koKey)?.value;
      for (const descriptor of Object.values(Object.getOwnPropertyDescriptors(koData || {}))) {
        const context = descriptor.value?.context;
        const viewModel = context?.$component || context?.$data;
        if (viewModel && "isReady" in viewModel && "_formElements" in viewModel) skillViewModel = viewModel;
      }
    }
    if (!skillViewModel || unwrap(skillViewModel.isReady) !== true) return emptyResult;
    const formElements = unwrap(skillViewModel._formElements);
    if (!Array.isArray(formElements)) return emptyResult;
    const skillElements = formElements.filter(formElement => unwrap(formElement.name) === "speciality" && /^skill$/i.test(String(unwrap(formElement.label)).trim()) && unwrap(formElement.type) === "select");
    if (skillElements.length !== 1) return emptyResult;
    const skillOptions = unwrap(skillElements[0].options);
    if (!Array.isArray(skillOptions) || !skillOptions.length || skillOptions.length > 200) return emptyResult;
    const optionLabels = skillOptions.map(option => unwrap(option.meaning));
    if (optionLabels.some(optionLabel => typeof optionLabel !== "string" || !optionLabel.trim() || optionLabel.length > 200) || new Set(optionLabels).size !== optionLabels.length) return emptyResult;
    const savedSkills = [];
    for (const tile of Array.from(skillBlocks[0].querySelectorAll(".apply-flow-profile-item-tile"))) {
      let tileViewModel;
      if (!tile.id || !tile.isConnected || !tile.getClientRects().length) continue;
      for (const koKey of Object.keys(tile).filter(key => key.startsWith("__ko__"))) {
        const koData = Object.getOwnPropertyDescriptor(tile, koKey)?.value;
        for (const descriptor of Object.values(Object.getOwnPropertyDescriptors(koData || {}))) {
          const bindingData = descriptor.value?.context?.$data;
          if (bindingData && "elements" in bindingData && "isTileInvalid" in bindingData) tileViewModel = bindingData;
        }
      }
      if (!tileViewModel || unwrap(tileViewModel.isActive) !== false || unwrap(tileViewModel.isTileInvalid) !== false) continue;
      const elements = unwrap(tileViewModel.elements);
      if (!Array.isArray(elements)) continue;
      const specialityElements = elements.filter(element => unwrap(element.name) === "speciality");
      if (specialityElements.length !== 1 || unwrap(specialityElements[0].isValid) !== true) continue;
      const skillValue = unwrap(specialityElements[0].value);
      const matchingOptions = skillOptions.filter(option => unwrap(option.lookupCode) === skillValue);
      if (matchingOptions.length === 1 && unwrap(specialityElements[0].valueLabel) === unwrap(matchingOptions[0].meaning)) savedSkills.push({
        id: tile.id,
        value: unwrap(matchingOptions[0].meaning)
      });
    }
    return {
      options: optionLabels,
      saved: savedSkills
    };
  } catch {
    return emptyResult;
  }
}
