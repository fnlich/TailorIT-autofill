var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function readOracleSavedEmploymentInMainWorld() {
  let notReady = () => ({ ready: false, rows: [] }),
    unwrap = maybeObservable => "function" == typeof maybeObservable ? maybeObservable.peek?.() : maybeObservable,
    isVisible = element => element.isConnected
      && element.getClientRects().length > 0
      && !element.closest('[hidden], [inert], [aria-hidden="true"]')
      && "hidden" !== getComputedStyle(element).visibility,
    getKnockoutContexts = node => Object
      .keys(node)
      .filter(key => key.startsWith("__ko__"))
      .flatMap(koKey => Object
        .values(Object.getOwnPropertyDescriptors(Object.getOwnPropertyDescriptor(node, koKey)?.value || {}))
        .map(descriptor => descriptor.value?.context)
        .filter(Boolean));
  try {
    let employmentBlocks = [...document.querySelectorAll("apply-flow-block")].filter(block => isVisible(block)
      && /^(?:work and education history|work history|work experience|experience|employment(?: history)?)(?:\s+(?:required|\(optional\)))?$/i.test(block.querySelector(".apply-flow-block__header h2, .apply-flow-block__header h3")?.textContent?.trim() || ""));
    if (1 !== employmentBlocks.length) return notReady();
    let employmentBlock = employmentBlocks[0],
      experienceItems = [...employmentBlock.querySelectorAll(".beautiful-timeline-item")].filter(item => isVisible(item)
        && [...item.classList].some(className => /^beautiful-timeline-item--experiences__\d+$/.test(className))),
      forms = [];
    if (experienceItems.length) {
      let timelines = [...employmentBlock.querySelectorAll("beautiful-timeline")];
      if (1 !== timelines.length || experienceItems.some(item => "true" === item.getAttribute("data-profile-item-invalid")))
        return notReady();
      let timelineViewModels = getKnockoutContexts(timelines[0])
        .map(context => context.$component || context.$data)
        .filter(viewModel => viewModel?.experienceViewModel);
      if (1 !== timelineViewModels.length
        || (forms = unwrap(unwrap(timelineViewModels[0].experienceViewModel)?.forms),
          !Array.isArray(forms) || forms.length !== experienceItems.length))
        return notReady()
    } else {
      let tiles = [...employmentBlock.querySelectorAll(".apply-flow-profile-item-tile")].filter(isVisible);
      if (!tiles.length) return notReady();
      for (let tile of tiles) {
        let tileViewModels = getKnockoutContexts(tile)
          .map(context => context.$data)
          .filter(bindingData => bindingData && "elements" in bindingData && "isTileInvalid" in bindingData);
        if (1 !== tileViewModels.length) return notReady();
        forms.push(tileViewModels[0])
      }
    }
    if (!forms.length || forms.length > 50) return notReady();
    let rows = [];
    for (let formObservable of forms) {
      let form = unwrap(formObservable),
        elements = unwrap(form?.elements);
      if (!form
        || false !== unwrap(form.isActive)
        || false !== unwrap(form.isTileInvalid)
        || !Array.isArray(elements)
        || elements.length > 200)
        return notReady();
      let fields = {}, unresolvedOptionalDictionaries = [];
      for (let element of elements) {
        let name = unwrap(element.name),
          label = unwrap(element.label),
          value = unwrap(element.value);
        if (["sectionId", "experienceId", "employmentId"].includes(name) || true === unwrap(element.isHidden)) continue;
        if (true !== unwrap(element.isValid) || true === unwrap(element.isRequired) && (null == value || "" === String(value).trim())) return notReady();
        if ("string" != typeof label || !label || null == value || "" === value) continue;
        let valueLabel = unwrap(element.valueLabel),
          optionsKeys = unwrap(element.optionsKeys);
        if (optionsKeys
          && !("string" == typeof valueLabel && valueLabel.trim())
          && !(optionsKeys.value === optionsKeys.label && "string" == typeof value && value.trim())) {
          if ("jobFamilyId" === name
            && "Job Family" === label
            && true !== unwrap(element.isRequired)
            && "jobFamilyId" === optionsKeys.value
            && "jobFamilyName" === optionsKeys.label
            && "number" == typeof value
            && Number.isSafeInteger(value)
            && value > 0
            && 1 === elements.filter(jobFamilyElement => "jobFamilyId" === unwrap(jobFamilyElement.name) || "Job Family" === unwrap(jobFamilyElement.label)).length) {
            unresolvedOptionalDictionaries.push({ name: "jobFamilyId", label: "Job Family", value: value });
            continue
          }
          return notReady()
        }
        let displayValue = "string" == typeof valueLabel && valueLabel.trim() ? valueLabel : String(value);
        if (label.length > 200 || displayValue.length > 4e3 || fields[label] && fields[label] !== displayValue) return notReady();
        fields[label] = displayValue
      }
      let currentJobElements = elements.filter(element => "currentJobFlag" === unwrap(element.name));
      if (1 !== currentJobElements.length) return notReady();
      let currentJobValue = unwrap(currentJobElements[0].value),
        isCurrentWithEndDate = "Please check if this is your current or most recent job" === unwrap(currentJobElements[0].label)
          && [true, "Y", "true", 1].includes(currentJobValue)
          && true !== unwrap(currentJobElements[0].isHidden)
          && 1 === elements.filter(endDateElement => "endDate" === unwrap(endDateElement.name)
            && "End Date" === unwrap(endDateElement.label)
            && true !== unwrap(endDateElement.isHidden)
            && true === unwrap(endDateElement.isValid)
            && /^\d{4}-\d{2}-\d{2}$/.test(String(unwrap(endDateElement.value) || ""))).length
          && /^\d{4}-\d{2}-\d{2}$/.test(fields["End Date"] || ""),
        isCurrentFlagHiddenWithEndDate = (null == currentJobValue || "" === currentJobValue)
          && true === unwrap(currentJobElements[0].isHidden)
          && true !== unwrap(currentJobElements[0].isRequired)
          && 1 === elements.filter(endDateElement => "endDate" === unwrap(endDateElement.name)
            && true !== unwrap(endDateElement.isHidden)
            && true === unwrap(endDateElement.isValid)
            && "End Date" === unwrap(endDateElement.label)
            && /^\d{4}-\d{2}-\d{2}$/.test(String(unwrap(endDateElement.value) || ""))).length
          && /^\d{4}-\d{2}-\d{2}$/.test(fields["End Date"] || "");
      if (!isCurrentFlagHiddenWithEndDate && ![true, false, "Y", "N", "true", "false", 0, 1].includes(currentJobValue)) return notReady();
      let startDateElements = elements.filter(element => "startDate" === unwrap(element.name)),
        isMissingStartDate = 1 === startDateElements.length
          && "Start Date" === unwrap(startDateElements[0].label)
          && true !== unwrap(startDateElements[0].isHidden)
          && true !== unwrap(startDateElements[0].isRequired)
          && true === unwrap(startDateElements[0].isValid)
          && (null == unwrap(startDateElements[0].value) || "" === unwrap(startDateElements[0].value));
      rows.push({
        fields: fields,
        current: !isCurrentWithEndDate && [true, "Y", "true", 1].includes(currentJobValue),
        ...isMissingStartDate ? { missingStartDate: true } : {},
        ...unresolvedOptionalDictionaries.length ? { unresolvedOptionalDictionaries: unresolvedOptionalDictionaries } : {}
      })
    }
    return { ready: true, rows: rows }
  } catch {
    return notReady()
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "readOracleSavedEmploymentInMainWorld",
    () => readOracleSavedEmploymentInMainWorld
  )
