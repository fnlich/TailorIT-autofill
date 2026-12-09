export function readOracleSavedEmploymentInMainWorld() {
  const notReady = () => ({
    ready: false,
    rows: []
  });
  const unwrap = maybeObservable => typeof maybeObservable === "function" ? maybeObservable.peek?.() : maybeObservable;
  const isVisible = element => element.isConnected && element.getClientRects().length > 0 && !element.closest('[hidden], [inert], [aria-hidden="true"]') && getComputedStyle(element).visibility !== "hidden";
  const getKnockoutContexts = node => Object.keys(node).filter(key => key.startsWith("__ko__")).flatMap(koKey => Object.values(Object.getOwnPropertyDescriptors(Object.getOwnPropertyDescriptor(node, koKey)?.value || {})).map(descriptor => descriptor.value?.context).filter(Boolean));
  try {
    const employmentBlocks = [...document.querySelectorAll("apply-flow-block")].filter(block => isVisible(block) && /^(?:work and education history|work history|work experience|experience|employment(?: history)?)(?:\s+(?:required|\(optional\)))?$/i.test(block.querySelector(".apply-flow-block__header h2, .apply-flow-block__header h3")?.textContent?.trim() || ""));
    if (employmentBlocks.length !== 1) return notReady();
    const employmentBlock = employmentBlocks[0];
    const experienceItems = [...employmentBlock.querySelectorAll(".beautiful-timeline-item")].filter(item => isVisible(item) && [...item.classList].some(className => /^beautiful-timeline-item--experiences__\d+$/.test(className)));
    let forms = [];
    if (experienceItems.length) {
      const timelines = [...employmentBlock.querySelectorAll("beautiful-timeline")];
      if (timelines.length !== 1 || experienceItems.some(item => item.getAttribute("data-profile-item-invalid") === "true")) return notReady();
      const timelineViewModels = getKnockoutContexts(timelines[0]).map(context => context.$component || context.$data).filter(viewModel => viewModel?.experienceViewModel);
      if (timelineViewModels.length !== 1 || (forms = unwrap(unwrap(timelineViewModels[0].experienceViewModel)?.forms), !Array.isArray(forms) || forms.length !== experienceItems.length)) return notReady();
    } else {
      const tiles = [...employmentBlock.querySelectorAll(".apply-flow-profile-item-tile")].filter(isVisible);
      if (!tiles.length) return notReady();
      for (const tile of tiles) {
        const tileViewModels = getKnockoutContexts(tile).map(context => context.$data).filter(bindingData => bindingData && "elements" in bindingData && "isTileInvalid" in bindingData);
        if (tileViewModels.length !== 1) return notReady();
        forms.push(tileViewModels[0]);
      }
    }
    if (!forms.length || forms.length > 50) return notReady();
    const rows = [];
    for (const formObservable of forms) {
      const form = unwrap(formObservable);
      const elements = unwrap(form?.elements);
      if (!form || unwrap(form.isActive) !== false || unwrap(form.isTileInvalid) !== false || !Array.isArray(elements) || elements.length > 200) return notReady();
      const fields = {};
      const unresolvedOptionalDictionaries = [];
      for (const element of elements) {
        const name = unwrap(element.name);
        const label = unwrap(element.label);
        const value = unwrap(element.value);
        if (["sectionId", "experienceId", "employmentId"].includes(name) || unwrap(element.isHidden) === true) continue;
        if (unwrap(element.isValid) !== true || unwrap(element.isRequired) === true && (value == null || String(value).trim() === "")) return notReady();
        if (typeof label !== "string" || !label || value == null || value === "") continue;
        const valueLabel = unwrap(element.valueLabel);
        const optionsKeys = unwrap(element.optionsKeys);
        if (optionsKeys && !(typeof valueLabel === "string" && valueLabel.trim()) && !(optionsKeys.value === optionsKeys.label && typeof value === "string" && value.trim())) {
          if (name === "jobFamilyId" && label === "Job Family" && unwrap(element.isRequired) !== true && optionsKeys.value === "jobFamilyId" && optionsKeys.label === "jobFamilyName" && typeof value === "number" && Number.isSafeInteger(value) && value > 0 && elements.filter(jobFamilyElement => unwrap(jobFamilyElement.name) === "jobFamilyId" || unwrap(jobFamilyElement.label) === "Job Family").length === 1) {
            unresolvedOptionalDictionaries.push({
              name: "jobFamilyId",
              label: "Job Family",
              value
            });
            continue;
          }
          return notReady();
        }
        const displayValue = typeof valueLabel === "string" && valueLabel.trim() ? valueLabel : String(value);
        if (label.length > 200 || displayValue.length > 4000 || fields[label] && fields[label] !== displayValue) return notReady();
        fields[label] = displayValue;
      }
      const currentJobElements = elements.filter(element => unwrap(element.name) === "currentJobFlag");
      if (currentJobElements.length !== 1) return notReady();
      const currentJobValue = unwrap(currentJobElements[0].value);
      const isCurrentWithEndDate = unwrap(currentJobElements[0].label) === "Please check if this is your current or most recent job" && [true, "Y", "true", 1].includes(currentJobValue) && unwrap(currentJobElements[0].isHidden) !== true && elements.filter(endDateElement => unwrap(endDateElement.name) === "endDate" && unwrap(endDateElement.label) === "End Date" && unwrap(endDateElement.isHidden) !== true && unwrap(endDateElement.isValid) === true && /^\d{4}-\d{2}-\d{2}$/.test(String(unwrap(endDateElement.value) || ""))).length === 1 && /^\d{4}-\d{2}-\d{2}$/.test(fields["End Date"] || "");
      const isCurrentFlagHiddenWithEndDate = (currentJobValue == null || currentJobValue === "") && unwrap(currentJobElements[0].isHidden) === true && unwrap(currentJobElements[0].isRequired) !== true && elements.filter(endDateElement => unwrap(endDateElement.name) === "endDate" && unwrap(endDateElement.isHidden) !== true && unwrap(endDateElement.isValid) === true && unwrap(endDateElement.label) === "End Date" && /^\d{4}-\d{2}-\d{2}$/.test(String(unwrap(endDateElement.value) || ""))).length === 1 && /^\d{4}-\d{2}-\d{2}$/.test(fields["End Date"] || "");
      if (!isCurrentFlagHiddenWithEndDate && ![true, false, "Y", "N", "true", "false", 0, 1].includes(currentJobValue)) return notReady();
      const startDateElements = elements.filter(element => unwrap(element.name) === "startDate");
      const isMissingStartDate = startDateElements.length === 1 && unwrap(startDateElements[0].label) === "Start Date" && unwrap(startDateElements[0].isHidden) !== true && unwrap(startDateElements[0].isRequired) !== true && unwrap(startDateElements[0].isValid) === true && (unwrap(startDateElements[0].value) == null || unwrap(startDateElements[0].value) === "");
      rows.push({
        fields,
        current: !isCurrentWithEndDate && [true, "Y", "true", 1].includes(currentJobValue),
        ...(isMissingStartDate ? {
          missingStartDate: true
        } : {}),
        ...(unresolvedOptionalDictionaries.length ? {
          unresolvedOptionalDictionaries
        } : {})
      });
    }
    return {
      ready: true,
      rows
    };
  } catch {
    return notReady();
  }
}
