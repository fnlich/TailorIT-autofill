var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function readOracleSkillOptionsInMainWorld() {
  let emptyResult = { options: [] },
    unwrap = maybeObservable => "function" == typeof maybeObservable ? maybeObservable.peek?.() : maybeObservable;
  try {
    let skillViewModel;
    let skillBlocks = Array.from(document.querySelectorAll("apply-flow-block"))
      .filter(block => {
        let headerText = block.querySelector(".apply-flow-block__header h2, .apply-flow-block__header h3")?.textContent?.trim() || "";
        return /^(?:technical\s+)?skills$/i.test(headerText) && block.isConnected && block.getClientRects().length > 0
      });
    if (1 !== skillBlocks.length) return emptyResult;
    let itemContainers = skillBlocks[0].querySelectorAll(".profile-item-container");
    if (1 !== itemContainers.length) return emptyResult;
    for (let koKey of Object.keys(itemContainers[0]).filter(key => key.startsWith("__ko__"))) {
      let koData = Object.getOwnPropertyDescriptor(itemContainers[0], koKey)?.value;
      for (let descriptor of Object.values(Object.getOwnPropertyDescriptors(koData || {}))) {
        let context = descriptor.value?.context,
          viewModel = context?.$component || context?.$data;
        viewModel && "isReady" in viewModel && "_formElements" in viewModel && (skillViewModel = viewModel)
      }
    }
    if (!skillViewModel || true !== unwrap(skillViewModel.isReady)) return emptyResult;
    let formElements = unwrap(skillViewModel._formElements);
    if (!Array.isArray(formElements)) return emptyResult;
    let skillElements = formElements.filter(formElement => "speciality" === unwrap(formElement.name)
      && /^skill$/i.test(String(unwrap(formElement.label)).trim())
      && "select" === unwrap(formElement.type));
    if (1 !== skillElements.length) return emptyResult;
    let skillOptions = unwrap(skillElements[0].options);
    if (!Array.isArray(skillOptions) || !skillOptions.length || skillOptions.length > 200) return emptyResult;
    let optionLabels = skillOptions.map(option => unwrap(option.meaning));
    if (optionLabels.some(optionLabel => "string" != typeof optionLabel || !optionLabel.trim() || optionLabel.length > 200)
      || new Set(optionLabels).size !== optionLabels.length)
      return emptyResult;
    let savedSkills = [];
    for (let tile of Array.from(skillBlocks[0].querySelectorAll(".apply-flow-profile-item-tile"))) {
      let tileViewModel;
      if (!tile.id || !tile.isConnected || !tile.getClientRects().length) continue;
      for (let koKey of Object.keys(tile).filter(key => key.startsWith("__ko__"))) {
        let koData = Object.getOwnPropertyDescriptor(tile, koKey)?.value;
        for (let descriptor of Object.values(Object.getOwnPropertyDescriptors(koData || {}))) {
          let bindingData = descriptor.value?.context?.$data;
          bindingData && "elements" in bindingData && "isTileInvalid" in bindingData && (tileViewModel = bindingData)
        }
      }
      if (!tileViewModel || false !== unwrap(tileViewModel.isActive) || false !== unwrap(tileViewModel.isTileInvalid)) continue;
      let elements = unwrap(tileViewModel.elements);
      if (!Array.isArray(elements)) continue;
      let specialityElements = elements.filter(element => "speciality" === unwrap(element.name));
      if (1 !== specialityElements.length || true !== unwrap(specialityElements[0].isValid)) continue;
      let skillValue = unwrap(specialityElements[0].value),
        matchingOptions = skillOptions.filter(option => unwrap(option.lookupCode) === skillValue);
      1 === matchingOptions.length
        && unwrap(specialityElements[0].valueLabel) === unwrap(matchingOptions[0].meaning)
        && savedSkills.push({ id: tile.id, value: unwrap(matchingOptions[0].meaning) })
    }
    return { options: optionLabels, saved: savedSkills }
  } catch {
    return emptyResult
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "readOracleSkillOptionsInMainWorld",
    () => readOracleSkillOptionsInMainWorld
  )
