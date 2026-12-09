export async function repairOracleConfirmedDisciplineInMainWorld(pageUrl, repairPlan, phase, rowIndex) {
  const unverifiedResult = {
    applicable: true,
    verified: false
  };
  const unwrapObservable = observable => {
    for (let depth = 0; depth < 5 && typeof observable?.peek === "function"; depth++) observable = observable.peek();
    return typeof observable === "function" ? undefined : observable;
  };
  const isVisible = element => element.isConnected && element.getBoundingClientRect().width > 0 && element.getBoundingClientRect().height > 0 && element.checkVisibility?.({
    checkOpacity: true,
    checkVisibilityCSS: true
  }) !== false && !element.closest('[hidden], [inert], [aria-hidden="true"], [aria-disabled="true"]');
  const getKoContexts = node => Object.keys(node).filter(key => key.startsWith("__ko__")).flatMap(koKey => Object.values(Object.getOwnPropertyDescriptors(Object.getOwnPropertyDescriptor(node, koKey)?.value || {})).map(descriptor => descriptor.value?.context).filter(Boolean));
  const hashJson = async data => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(data))))).map(byte => byte.toString(16).padStart(2, "0")).join("");
  const getFormEntries = (form, excludeEducationLevel = false) => {
    const elements = unwrapObservable(form?.elements);
    if (!Array.isArray(elements) || elements.length < 12 || elements.length > 200) return null;
    const entries = [];
    for (const formElement of elements) {
      const name = unwrapObservable(formElement.name);
      const value = unwrapObservable(formElement.value);
      if (typeof name !== "string" || !name || !("value" in formElement) || value === undefined || value !== null && !["string", "number", "boolean"].includes(typeof value)) return null;
      if (!(excludeEducationLevel && name === "educationLevel")) entries.push([name, value]);
    }
    return new Set(entries.map(([entryName]) => entryName)).size !== entries.length ? null : entries.sort(([nameA], [nameB]) => nameA.localeCompare(nameB));
  };
  const waitUntil = async predicate => {
    for (let attempt = 0; attempt < 40 && location.href === pageUrl; attempt++) {
      if (predicate()) return true;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    return false;
  };
  try {
    let editButton;
    if (location.href !== pageUrl || Date.now() >= repairPlan.expiresAt || !["prepare", "verify"].includes(phase) || !Array.isArray(repairPlan.rows) || new Set(repairPlan.rows.map(planRow => planRow.fingerprint)).size !== repairPlan.rows.length) return unverifiedResult;
    const timelineBlocks = Array.from(document.querySelectorAll("apply-flow-block")).filter(block => isVisible(block) && block.querySelector(".apply-flow-block--work-and-education-timeline"));
    if (timelineBlocks.length !== 1) return unverifiedResult;
    const timelineBlock = timelineBlocks[0];
    const timelineViewModels = [...new Set(Array.from(timelineBlock.querySelectorAll("beautiful-timeline,timeline-form-inline")).flatMap(timelineElement => getKoContexts(timelineElement).flatMap(koContext => [koContext.$component, koContext.$data])).filter(viewModel => viewModel?.educationViewModel && viewModel?.experienceViewModel && "showTimeline" in viewModel))];
    if (timelineViewModels.length !== 1 || unwrapObservable(timelineViewModels[0].isStandardApplyFlowEnabled) !== true) return unverifiedResult;
    const timelineViewModel = timelineViewModels[0];
    const educationViewModel = unwrapObservable(timelineViewModel.educationViewModel);
    const experienceViewModel = unwrapObservable(timelineViewModel.experienceViewModel);
    const rawEducationForms = unwrapObservable(educationViewModel?.forms);
    const rawExperienceForms = unwrapObservable(experienceViewModel?.forms);
    if (!Array.isArray(rawEducationForms) || rawEducationForms.length !== repairPlan.rows.length || !Array.isArray(rawExperienceForms) || rawExperienceForms.length > 50) return unverifiedResult;
    const educationForms = rawEducationForms.map(unwrapObservable);
    const experienceForms = rawExperienceForms.map(unwrapObservable);
    const experienceEntries = experienceForms.map(experienceForm => getFormEntries(experienceForm));
    if (experienceEntries.some(formEntries => !formEntries) || (await hashJson(experienceEntries)) !== repairPlan.workHash || experienceForms.some(workForm => unwrapObservable(workForm.isActive) !== false || unwrapObservable(workForm.isDirty) !== false || unwrapObservable(workForm.isValid) !== true)) return unverifiedResult;
    const educationFingerprints = await Promise.all(educationForms.map(async educationForm => {
      const educationEntries = getFormEntries(educationForm, true);
      return educationEntries ? hashJson(educationEntries) : "";
    }));
    if (new Set(educationFingerprints).size !== educationFingerprints.length || repairPlan.rows.some(expectedRow => educationFingerprints.filter(fingerprint => fingerprint === expectedRow.fingerprint).length !== 1)) return unverifiedResult;
    const repairTargets = repairPlan.rows.map(row => {
      const rowForm = educationForms[educationFingerprints.indexOf(row.fingerprint)];
      const formElements = unwrapObservable(rowForm.elements);
      const levelFields = formElements.filter(rowElement => unwrapObservable(rowElement.name) === "educationLevel");
      if (levelFields.length !== 1) return null;
      const levelField = levelFields[0];
      const levelOptions = unwrapObservable(levelField.options);
      const optionsKeys = unwrapObservable(levelField.optionsKeys);
      if (unwrapObservable(levelField.label) !== "Education Level" || unwrapObservable(levelField.component) !== "cx-search-form-element" || unwrapObservable(levelField.isHidden) === true || !Array.isArray(levelOptions) || !levelOptions.length || levelOptions.length > 2000 || optionsKeys?.value !== "lookupCode" || optionsKeys?.label !== "meaning") return null;
      const matchingOptions = levelOptions.filter(levelOption => unwrapObservable(levelOption[optionsKeys.label]) === row.category);
      return matchingOptions.length === 1 && typeof unwrapObservable(matchingOptions[0][optionsKeys.value]) === "string" && unwrapObservable(matchingOptions[0][optionsKeys.value]) ? {
        form: rowForm,
        field: levelField,
        code: unwrapObservable(matchingOptions[0][optionsKeys.value]),
        category: row.category
      } : null;
    });
    if (repairTargets.some(repairTarget => !repairTarget)) return unverifiedResult;
    const getVisibleInlineForms = () => Array.from(timelineBlock.querySelectorAll("timeline-form-inline")).filter(isVisible);
    const getOpenFormModels = () => [...new Set(getVisibleInlineForms().flatMap(inlineForm => Array.from(inlineForm.querySelectorAll("timeline-form-builder")).filter(isVisible).flatMap(formBuilder => getKoContexts(formBuilder).flatMap(builderContext => [unwrapObservable(builderContext.$component?.form), unwrapObservable(builderContext.$data?.form)]).filter(Boolean))))];
    if (phase === "verify") {
      if (!Number.isInteger(rowIndex) || !repairTargets[rowIndex]) return unverifiedResult;
      const verifyTarget = repairTargets[rowIndex];
      const inlineForms = getVisibleInlineForms();
      if (inlineForms.length !== 1 || unwrapObservable(timelineViewModel.showTimeline) !== false) return unverifiedResult;
      const openForms = getOpenFormModels();
      if (openForms.length !== 1 || !getFormEntries(openForms[0], true) || (await hashJson(getFormEntries(openForms[0], true))) !== repairPlan.rows[rowIndex].fingerprint) return unverifiedResult;
      const openLevelFields = unwrapObservable(openForms[0].elements).filter(openElement => unwrapObservable(openElement.name) === "educationLevel");
      return {
        ...unverifiedResult,
        verified: openLevelFields.length === 1 && unwrapObservable(openLevelFields[0].value) === verifyTarget.code && unwrapObservable(openLevelFields[0].isValid) === true
      };
    }
    if (getVisibleInlineForms().length || unwrapObservable(timelineViewModel.showTimeline) !== true || educationForms.some(savedForm => unwrapObservable(savedForm.isActive) !== false || unwrapObservable(savedForm.isDirty) !== false || unwrapObservable(savedForm.isValid) !== true || unwrapObservable(savedForm.isTileInvalid) !== false)) return unverifiedResult;
    const mismatchIndex = repairTargets.findIndex(target => unwrapObservable(target.field.value) !== target.code);
    if (mismatchIndex < 0) return {
      applicable: true,
      verified: true,
      complete: true
    };
    const mismatchTarget = repairTargets[mismatchIndex];
    const educationId = unwrapObservable(unwrapObservable(mismatchTarget.form.model)?.id);
    if (!Number.isSafeInteger(educationId) || educationId < 0) return unverifiedResult;
    const timelineItems = Array.from(timelineBlock.querySelectorAll(`.beautiful-timeline-item--educations__${educationId}`)).filter(isVisible);
    if (timelineItems.length !== 1 || !getKoContexts(timelineItems[0]).some(itemContext => [itemContext.$component, itemContext.$data].some(itemViewModel => unwrapObservable(unwrapObservable(itemViewModel?.item)?.id) === educationId))) return unverifiedResult;
    const timelineItem = timelineItems[0];
    const timelineItemParent = timelineItem.parentElement;
    timelineItem.dispatchEvent(new MouseEvent("mouseover", {
      bubbles: true,
      cancelable: true
    }));
    if (!(await waitUntil(() => {
      const editButtons = Array.from(timelineItem.querySelectorAll("button.beautiful-timeline-item__edit-icon")).filter(button => button.closest(".beautiful-timeline-item") === timelineItem);
      return !!(editButton = editButtons.length === 1 ? editButtons[0] : undefined) && isVisible(editButton) && !editButton.disabled && editButton.type === "button" && getComputedStyle(editButton).pointerEvents !== "none" && /\bclick\s*:\s*onEdit\b/.test(editButton.getAttribute("data-bind") || "");
    })) || location.href !== pageUrl || !isVisible(timelineItem) || timelineItem.parentElement !== timelineItemParent || !editButton || !isVisible(editButton) || editButton.disabled || getComputedStyle(editButton).pointerEvents === "none" || (await hashJson(getFormEntries(mismatchTarget.form, true))) !== repairPlan.rows[mismatchIndex].fingerprint || (await hashJson(experienceForms.map(workExperienceForm => getFormEntries(workExperienceForm)))) !== repairPlan.workHash || (editButton.click(), !(await waitUntil(() => getVisibleInlineForms().length === 1 && unwrapObservable(timelineViewModel.showTimeline) === false && getOpenFormModels().length === 1)) || (await hashJson(getFormEntries(getOpenFormModels()[0], true))) !== repairPlan.rows[mismatchIndex].fingerprint)) return unverifiedResult;
    return {
      applicable: true,
      verified: true,
      row: mismatchIndex,
      category: mismatchTarget.category
    };
  } catch {
    return unverifiedResult;
  }
}
