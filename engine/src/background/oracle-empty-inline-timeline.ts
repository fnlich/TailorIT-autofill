export async function recoverOracleEmptyInlineTimelineInMainWorld(expectedUrl, mode = "cancel", expectedCardClass) {
  const notAttemptedResult = {
    attempted: false,
    recovered: false
  };
  const unwrap = value => {
    for (let i = 0; i < 5 && typeof value?.peek === "function"; i++) value = value.peek();
    return typeof value === "function" ? undefined : value;
  };
  const isVisible = element => {
    const rect = element.getBoundingClientRect();
    return element.isConnected && rect.width > 0 && rect.height > 0 && element.checkVisibility?.({
      checkOpacity: true,
      checkVisibilityCSS: true
    }) !== false && !element.closest('[hidden], [inert], [aria-hidden="true"], [aria-disabled="true"]') && getComputedStyle(element).visibility !== "hidden" && getComputedStyle(element).display !== "none";
  };
  const getKoContexts = node => Object.keys(node).filter(key => key.startsWith("__ko__")).flatMap(koKey => Object.values(Object.getOwnPropertyDescriptors(Object.getOwnPropertyDescriptor(node, koKey)?.value || {})).map(descriptor => descriptor.value?.context).filter(Boolean));
  const isBlank = fieldValue => fieldValue == null || fieldValue === "" || Array.isArray(fieldValue) && fieldValue.length === 0;
  const hasDefaultGraduatedFlag = graduatedForm => {
    const graduatedFormElements = unwrap(graduatedForm?.elements);
    const graduatedElements = Array.isArray(graduatedFormElements) ? graduatedFormElements.filter(formElement => unwrap(formElement.name) === "graduatedFlag") : [];
    return graduatedElements.length === 1 && unwrap(graduatedElements[0].label) === "Graduated" && unwrap(graduatedElements[0].component) === "checkbox-string-value-form-element" && unwrap(graduatedElements[0].value) === "N";
  };
  const isEmptyCreateModel = createForm => {
    const model = unwrap(createForm?.model);
    const allowedModelKeys = new Set(["id", "action", "flowVersionId", "sectionId", "contentTypeId", "__ko_mapping__"]);
    return model && typeof model === "object" && unwrap(model.action) === "CREATE" && !!unwrap(model.sectionId) && !!unwrap(model.contentTypeId) && "educationId" in model && Object.keys(model).every(modelKey => allowedModelKeys.has(modelKey) || !(typeof model[modelKey] === "function" && typeof model[modelKey].peek !== "function") && (isBlank(unwrap(model[modelKey])) || modelKey === "graduatedFlag" && unwrap(model[modelKey]) === "N" && hasDefaultGraduatedFlag(createForm)));
  };
  const isEmptyEducationForm = educationForm => {
    const educationElements = unwrap(educationForm?.elements);
    const educationModel = unwrap(educationForm?.model);
    if (!isEmptyCreateModel(educationForm) || !Array.isArray(educationElements) || educationElements.length < 12 || educationElements.length > 200) return false;
    const elementNames = educationElements.map(namedElement => unwrap(namedElement.name));
    return elementNames.every(elementName => typeof elementName === "string" && !!elementName) && new Set(elementNames).size === elementNames.length && ["sectionId", "educationId", "major", "educationalEstablishment", "startDate", "endDate"].every(requiredName => elementNames.includes(requiredName)) && (elementNames.includes("degreeName") || educationElements.some(degreeElement => unwrap(degreeElement.name) === "contentItemId" && unwrap(degreeElement.label) === "Degree")) && educationElements.every(educationElement => "value" in educationElement && !(typeof educationElement.value === "function" && typeof educationElement.value.peek !== "function") && (unwrap(educationElement.name) === "sectionId" ? unwrap(educationElement.value) === unwrap(educationModel.sectionId) : isBlank(unwrap(educationElement.value)) || unwrap(educationElement.name) === "graduatedFlag" && unwrap(educationModel.graduatedFlag) === "N" && hasDefaultGraduatedFlag(educationForm)) && isBlank(unwrap(educationElement.valueLabel)));
  };
  const getFormSnapshot = (form, allowInvalidTile = false) => {
    const formElements = unwrap(form?.elements);
    const isEmptyEducation = isEmptyEducationForm(form);
    const isInvalidTileAllowed = allowInvalidTile === true && unwrap(form.isEmpty) === false && unwrap(form.isValid) === false && unwrap(form.isTileInvalid) === true;
    if (!Array.isArray(formElements) || !formElements.length || unwrap(form.isActive) !== false || unwrap(form.isDirty) !== false || !isEmptyEducation && !isInvalidTileAllowed && (unwrap(form.isEmpty) !== false || unwrap(form.isValid) !== true || unwrap(form.isTileInvalid) !== false)) return null;
    const snapshotNames = formElements.map(snapshotElement => unwrap(snapshotElement.name));
    return snapshotNames.some(snapshotName => typeof snapshotName !== "string" || !snapshotName) || new Set(snapshotNames).size !== snapshotNames.length || formElements.some(valueElement => !("value" in valueElement) || typeof valueElement.value === "function" && typeof valueElement.value.peek !== "function") ? null : JSON.stringify([unwrap(form.isEmpty), unwrap(form.isValid), unwrap(form.isTileInvalid), formElements.map(serializedElement => [unwrap(serializedElement.name), unwrap(serializedElement.value), unwrap(serializedElement.isHidden), unwrap(serializedElement.isValid)])]);
  };
  let hasClicked = false;
  try {
    if (location.href !== expectedUrl) return notAttemptedResult;
    const inlineForms = Array.from(document.querySelectorAll("timeline-form-inline")).filter(isVisible);
    if (mode === "inspect" || mode === "remove-empty") {
      let deleteButton;
      if (inlineForms.length || Array.from(document.querySelectorAll(".profile-item-content--form, .timeline-edit-form, timeline-form-builder.timeline-form-dialog__content")).some(isVisible)) return notAttemptedResult;
      const timelines = Array.from(document.querySelectorAll("beautiful-timeline")).filter(isVisible);
      if (timelines.length !== 1) return notAttemptedResult;
      const timeline = timelines[0];
      const timelineBlock = timeline.closest("apply-flow-block");
      if (!timelineBlock || !isVisible(timelineBlock) || !timelineBlock.querySelector(".apply-flow-block--work-and-education-timeline")) return notAttemptedResult;
      const timelineViewModels = [...new Set(getKoContexts(timeline).flatMap(context => [context.$component, context.$data]).filter(viewModel => viewModel?.educationViewModel && viewModel?.experienceViewModel && "showTimeline" in viewModel))];
      if (timelineViewModels.length !== 1 || unwrap(timelineViewModels[0].showTimeline) !== true || unwrap(timelineViewModels[0].isStandardApplyFlowEnabled) !== true) return notAttemptedResult;
      const educationViewModel = unwrap(timelineViewModels[0].educationViewModel);
      const experienceViewModel = unwrap(timelineViewModels[0].experienceViewModel);
      const rawEducationForms = unwrap(educationViewModel?.forms);
      const rawExperienceForms = unwrap(experienceViewModel?.forms);
      if (!Array.isArray(rawEducationForms) || rawEducationForms.length < 2 || rawEducationForms.length > 50 || !Array.isArray(rawExperienceForms) || rawExperienceForms.length > 50) return notAttemptedResult;
      const educationForms = rawEducationForms.map(unwrap);
      const emptyEducationForms = educationForms.filter(isEmptyEducationForm);
      if (!emptyEducationForms.length) return notAttemptedResult;
      const emptyEducationIds = emptyEducationForms.map(emptyForm => unwrap(unwrap(emptyForm.model)?.id));
      if (new Set(emptyEducationIds).size !== emptyEducationIds.length || emptyEducationIds.some(educationId => !Number.isSafeInteger(educationId) || educationId < 0) || emptyEducationForms.some((emptyEducationForm, emptyFormIndex) => {
        const emptyEducationId = emptyEducationIds[emptyFormIndex];
        const educationCards = Array.from(timeline.querySelectorAll(`.beautiful-timeline-item--educations__${emptyEducationId}`)).filter(isVisible);
        return unwrap(emptyEducationForm.isDirty) !== false || unwrap(emptyEducationForm.isActive) !== false || unwrap(emptyEducationForm.isValidationInProgress) !== false || educationCards.length !== 1 || !getKoContexts(educationCards[0]).some(cardContext => [cardContext.$component, cardContext.$data].some(cardViewModel => unwrap(unwrap(cardViewModel?.item)?.id) === emptyEducationId));
      })) return notAttemptedResult;
      const targetForm = emptyEducationForms[0];
      const targetModel = unwrap(targetForm?.model);
      const targetId = unwrap(targetModel?.id);
      if (!isEmptyEducationForm(targetForm) || unwrap(targetForm.isDirty) !== false || unwrap(targetForm.isActive) !== false || unwrap(targetForm.isValidationInProgress) !== false || !Number.isSafeInteger(targetId) || targetId < 0 || [...educationForms.filter(siblingForm => siblingForm !== targetForm), ...rawExperienceForms.map(unwrap)].some(otherForm => getFormSnapshot(otherForm) === null)) return notAttemptedResult;
      const cardClass = `beautiful-timeline-item--educations__${targetId}`;
      const matchingCards = Array.from(timeline.querySelectorAll(`.${cardClass}`)).filter(isVisible);
      if (matchingCards.length !== 1 || !matchingCards[0].classList.contains("beautiful-timeline-item") || !getKoContexts(matchingCards[0]).some(targetContext => [targetContext.$component, targetContext.$data].some(targetViewModel => unwrap(unwrap(targetViewModel?.item)?.id) === targetId))) return notAttemptedResult;
      if (mode === "inspect") return {
        ...notAttemptedResult,
        cardClass
      };
      if (expectedCardClass !== cardClass) return notAttemptedResult;
      const card = matchingCards[0];
      const cardParent = card.parentElement;
      const otherForms = [...educationForms.filter(keptForm => keptForm !== targetForm), ...rawExperienceForms.map(unwrap)];
      const otherFormSnapshots = otherForms.map(snapshotForm => getFormSnapshot(snapshotForm));
      const isSafeToDelete = () => {
        const currentEducationForms = unwrap(educationViewModel.forms);
        const currentExperienceForms = unwrap(experienceViewModel.forms);
        return location.href === expectedUrl && isVisible(card) && card.parentElement === cardParent && timeline.contains(card) && unwrap(timelineViewModels[0].showTimeline) === true && isEmptyEducationForm(targetForm) && unwrap(targetForm.isDirty) === false && unwrap(targetForm.isActive) === false && Array.isArray(currentEducationForms) && currentEducationForms.filter(currentForm => unwrap(currentForm) === targetForm).length === 1 && Array.isArray(currentExperienceForms) && otherForms.every((unchangedForm, unchangedIndex) => [...currentEducationForms, ...currentExperienceForms].map(unwrap).includes(unchangedForm) && getFormSnapshot(unchangedForm) === otherFormSnapshots[unchangedIndex]) && !card.querySelector("input, textarea, select, [contenteditable='true']");
      };
      if (!isSafeToDelete()) return notAttemptedResult;
      card.dispatchEvent(new MouseEvent("mouseover", {
        bubbles: true,
        cancelable: true
      }));
      const deleteButtonDeadline = Date.now() + 3000;
      do {
        if (!isSafeToDelete()) return notAttemptedResult;
        const deleteButtons = Array.from(card.querySelectorAll("button.beautiful-timeline-item__delete-icon")).filter(button => button.closest(".beautiful-timeline-item") === card);
        if (deleteButtons.length > 1 || (deleteButton = deleteButtons[0]) && (deleteButton.type !== "button" || !/\bclick\s*:\s*onDelete\b/.test(deleteButton.getAttribute("data-bind") || ""))) return notAttemptedResult;
        if (deleteButton && isVisible(deleteButton) && !deleteButton.disabled && getComputedStyle(deleteButton).pointerEvents !== "none") break;
        await new Promise(resolve => setTimeout(resolve, 50));
      } while (Date.now() < deleteButtonDeadline);
      if (!deleteButton || !isVisible(deleteButton) || deleteButton.disabled || getComputedStyle(deleteButton).pointerEvents === "none" || !isSafeToDelete()) return notAttemptedResult;
      hasClicked = true;
      deleteButton.click();
      const removalDeadline = Date.now() + 4000;
      do {
        const educationFormsNow = unwrap(educationViewModel.forms);
        const experienceFormsNow = unwrap(experienceViewModel.forms);
        const allFormsNow = Array.isArray(educationFormsNow) && Array.isArray(experienceFormsNow) ? [...educationFormsNow, ...experienceFormsNow].map(unwrap) : [];
        if (location.href !== expectedUrl || otherForms.some((expectedForm, expectedIndex) => !allFormsNow.includes(expectedForm) || getFormSnapshot(expectedForm) !== otherFormSnapshots[expectedIndex])) break;
        if (!card.isConnected && allFormsNow.length === otherForms.length && allFormsNow.every((remainingForm, remainingIndex) => remainingForm === otherForms[remainingIndex])) return {
          attempted: true,
          recovered: true
        };
        await new Promise(resolveDelay => setTimeout(resolveDelay, 50));
      } while (Date.now() < removalDeadline);
      return {
        attempted: true,
        recovered: false
      };
    }
    if (mode !== "cancel" || expectedCardClass !== undefined || inlineForms.length !== 1) return notAttemptedResult;
    const inlineForm = inlineForms[0];
    const inlineFormBlock = inlineForm.closest("apply-flow-block");
    if (!inlineFormBlock || !isVisible(inlineFormBlock) || !inlineFormBlock.querySelector(".apply-flow-block--work-and-education-timeline") || inlineForm.querySelector("input, textarea, select, [aria-busy='true'], [contenteditable='true']") || inlineFormBlock.querySelector("beautiful-timeline") || Array.from(document.querySelectorAll(".profile-item-content--form, .timeline-edit-form, timeline-form-builder.timeline-form-dialog__content")).some(editForm => isVisible(editForm) && !inlineForm.contains(editForm))) return notAttemptedResult;
    const formBuilders = Array.from(inlineForm.querySelectorAll("timeline-form-builder"));
    const cancelButtons = Array.from(inlineForm.querySelectorAll<HTMLButtonElement>("button.cancel-btn")).filter(isVisible);
    const saveButtons = Array.from(inlineForm.querySelectorAll<HTMLButtonElement>("button.save-btn")).filter(isVisible);
    if (formBuilders.length !== 1 || cancelButtons.length !== 1 || saveButtons.length !== 1 || cancelButtons[0].disabled || saveButtons[0].disabled || cancelButtons[0].textContent?.trim() !== "Cancel" || saveButtons[0].textContent?.trim() !== "Add Education" || !/\bclick:\s*cancel\b/.test(cancelButtons[0].getAttribute("data-bind") || "")) return notAttemptedResult;
    const inlineViewModels = [...new Set(getKoContexts(inlineForm).flatMap(inlineContext => [inlineContext.$component, inlineContext.$data]).filter(inlineViewModel => inlineViewModel?.educationViewModel && inlineViewModel?.experienceViewModel && "showTimeline" in inlineViewModel))];
    const formBuilderViewModels = [...new Set(getKoContexts(formBuilders[0]).flatMap(builderContext => [builderContext.$component, builderContext.$data]).filter(builderViewModel => builderViewModel && "form" in builderViewModel && typeof builderViewModel.cancel === "function"))];
    if (inlineViewModels.length !== 1 || formBuilderViewModels.length !== 1 || !getKoContexts(cancelButtons[0]).some(cancelContext => [cancelContext.$component, cancelContext.$data, cancelContext.$parent].includes(formBuilderViewModels[0]))) return notAttemptedResult;
    const timelineViewModel = inlineViewModels[0];
    const inlineFormModel = unwrap(formBuilderViewModels[0].form);
    const inlineFormElements = unwrap(inlineFormModel?.elements);
    const inlineEducationViewModel = unwrap(timelineViewModel.educationViewModel);
    const inlineExperienceViewModel = unwrap(timelineViewModel.experienceViewModel);
    const inlineEducationForms = unwrap(inlineEducationViewModel?.forms);
    const inlineExperienceForms = unwrap(inlineExperienceViewModel?.forms);
    if (unwrap(timelineViewModel.showTimeline) !== false || unwrap(timelineViewModel.isStandardApplyFlowEnabled) !== true || !Array.isArray(inlineEducationForms) || inlineEducationForms.length < 2 || inlineEducationForms.length > 50 || !Array.isArray(inlineExperienceForms) || inlineExperienceForms.length > 50 || inlineEducationForms.filter(educationFormEntry => unwrap(educationFormEntry) === inlineFormModel).length !== 1 || unwrap(inlineEducationForms[0]) !== inlineFormModel || !Array.isArray(inlineFormElements) || inlineFormElements.length !== 0 || unwrap(inlineFormModel?.isEmpty) !== true || unwrap(inlineFormModel?.isDirty) !== false || unwrap(inlineFormModel?.isValidationInProgress) !== false || unwrap(inlineFormModel?.isActive) !== false || unwrap(inlineFormModel?.isValid) !== true || unwrap(inlineFormModel?.isTileInvalid) !== false || !isEmptyCreateModel(inlineFormModel)) return notAttemptedResult;
    const preservedForms = [...inlineEducationForms.filter(candidateForm => unwrap(candidateForm) !== inlineFormModel), ...inlineExperienceForms].map(unwrap);
    const experienceFormSet = new Set(inlineExperienceForms.map(unwrap));
    const snapshotPreservedForm = preservedForm => getFormSnapshot(preservedForm, experienceFormSet.has(preservedForm));
    const preservedSnapshots = preservedForms.map(snapshotPreservedForm);
    if (preservedSnapshots.some(snapshot => snapshot === null) || location.href !== expectedUrl || !isVisible(cancelButtons[0])) return notAttemptedResult;
    hasClicked = true;
    cancelButtons[0].click();
    const cancelDeadline = Date.now() + 4000;
    do {
      const latestEducationForms = unwrap(inlineEducationViewModel.forms);
      const latestExperienceForms = unwrap(inlineExperienceViewModel.forms);
      const latestForms = Array.isArray(latestEducationForms) && Array.isArray(latestExperienceForms) ? [...latestEducationForms, ...latestExperienceForms].map(unwrap) : [];
      if (location.href !== expectedUrl || preservedForms.some((trackedForm, trackedIndex) => !latestForms.includes(trackedForm) || snapshotPreservedForm(trackedForm) !== preservedSnapshots[trackedIndex])) break;
      if (unwrap(timelineViewModel.showTimeline) === true && latestForms.length === preservedForms.length && latestForms.every((latestForm, latestIndex) => latestForm === preservedForms[latestIndex]) && Array.from(inlineFormBlock.querySelectorAll("beautiful-timeline")).some(isVisible) && !isVisible(inlineForm)) return {
        attempted: true,
        recovered: true
      };
      await new Promise(resolveWait => setTimeout(resolveWait, 50));
    } while (Date.now() < cancelDeadline);
    return {
      attempted: true,
      recovered: false
    };
  } catch {
    return {
      attempted: hasClicked,
      recovered: false
    };
  }
}
