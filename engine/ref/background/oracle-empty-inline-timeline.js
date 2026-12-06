var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
async function recoverOracleEmptyInlineTimelineInMainWorld(expectedUrl, mode = "cancel", expectedCardClass) {
  let notAttemptedResult = { attempted: false, recovered: false },
    unwrap = value => {
      for (let i = 0; i < 5 && "function" == typeof value?.peek; i++) value = value.peek();
      return "function" == typeof value ? undefined : value
    },
    isVisible = element => {
      let rect = element.getBoundingClientRect();
      return element.isConnected
        && rect.width > 0
        && rect.height > 0
        && element.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) !== false
        && !element.closest('[hidden], [inert], [aria-hidden="true"], [aria-disabled="true"]')
        && "hidden" !== getComputedStyle(element).visibility
        && "none" !== getComputedStyle(element).display
    },
    getKoContexts = node => Object
      .keys(node)
      .filter(key => key.startsWith("__ko__"))
      .flatMap(koKey => Object
        .values(Object.getOwnPropertyDescriptors(Object.getOwnPropertyDescriptor(node, koKey)?.value || {}))
        .map(descriptor => descriptor.value?.context)
        .filter(Boolean)),
    isBlank = fieldValue => null == fieldValue || "" === fieldValue || Array.isArray(fieldValue) && 0 === fieldValue.length,
    hasDefaultGraduatedFlag = graduatedForm => {
      let graduatedFormElements = unwrap(graduatedForm?.elements),
        graduatedElements = Array.isArray(graduatedFormElements)
          ? graduatedFormElements.filter(formElement => "graduatedFlag" === unwrap(formElement.name))
          : [];
      return 1 === graduatedElements.length
        && "Graduated" === unwrap(graduatedElements[0].label)
        && "checkbox-string-value-form-element" === unwrap(graduatedElements[0].component)
        && "N" === unwrap(graduatedElements[0].value)
    },
    isEmptyCreateModel = createForm => {
      let model = unwrap(createForm?.model),
        allowedModelKeys = new Set(["id", "action", "flowVersionId", "sectionId", "contentTypeId", "__ko_mapping__"]);
      return model
        && "object" == typeof model
        && "CREATE" === unwrap(model.action)
        && !!unwrap(model.sectionId)
        && !!unwrap(model.contentTypeId)
        && "educationId" in model
        && Object.keys(model)
          .every(modelKey => allowedModelKeys.has(modelKey)
            || !("function" == typeof model[modelKey] && "function" != typeof model[modelKey].peek)
              && (isBlank(unwrap(model[modelKey]))
                || "graduatedFlag" === modelKey && "N" === unwrap(model[modelKey]) && hasDefaultGraduatedFlag(createForm)))
    },
    isEmptyEducationForm = educationForm => {
      let educationElements = unwrap(educationForm?.elements),
        educationModel = unwrap(educationForm?.model);
      if (!isEmptyCreateModel(educationForm)
        || !Array.isArray(educationElements)
        || educationElements.length < 12
        || educationElements.length > 200) return false;
      let elementNames = educationElements.map(namedElement => unwrap(namedElement.name));
      return elementNames.every(elementName => "string" == typeof elementName && !!elementName)
        && new Set(elementNames).size === elementNames.length
        && ["sectionId", "educationId", "major", "educationalEstablishment", "startDate", "endDate"].every(requiredName => elementNames.includes(requiredName))
        && (elementNames.includes("degreeName")
          || educationElements.some(degreeElement => "contentItemId" === unwrap(degreeElement.name) && "Degree" === unwrap(degreeElement.label)))
        && educationElements.every(educationElement => "value" in educationElement
          && !("function" == typeof educationElement.value && "function" != typeof educationElement.value.peek)
          && ("sectionId" === unwrap(educationElement.name)
            ? unwrap(educationElement.value) === unwrap(educationModel.sectionId)
            : isBlank(unwrap(educationElement.value))
              || "graduatedFlag" === unwrap(educationElement.name)
                && "N" === unwrap(educationModel.graduatedFlag)
                && hasDefaultGraduatedFlag(educationForm))
          && isBlank(unwrap(educationElement.valueLabel)))
    },
    getFormSnapshot = (form, allowInvalidTile = false) => {
      let formElements = unwrap(form?.elements),
        isEmptyEducation = isEmptyEducationForm(form),
        isInvalidTileAllowed = true === allowInvalidTile
          && false === unwrap(form.isEmpty)
          && false === unwrap(form.isValid)
          && true === unwrap(form.isTileInvalid);
      if (!Array.isArray(formElements)
        || !formElements.length
        || false !== unwrap(form.isActive)
        || false !== unwrap(form.isDirty)
        || !isEmptyEducation
          && !isInvalidTileAllowed
          && (false !== unwrap(form.isEmpty) || true !== unwrap(form.isValid) || false !== unwrap(form.isTileInvalid)))
        return null;
      let snapshotNames = formElements.map(snapshotElement => unwrap(snapshotElement.name));
      return snapshotNames.some(snapshotName => "string" != typeof snapshotName || !snapshotName)
        || new Set(snapshotNames).size !== snapshotNames.length
        || formElements.some(valueElement => !("value" in valueElement) || "function" == typeof valueElement.value && "function" != typeof valueElement.value.peek)
        ? null
        : JSON.stringify([
          unwrap(form.isEmpty),
          unwrap(form.isValid),
          unwrap(form.isTileInvalid),
          formElements.map(serializedElement => [
            unwrap(serializedElement.name),
            unwrap(serializedElement.value),
            unwrap(serializedElement.isHidden),
            unwrap(serializedElement.isValid)
          ])
        ])
    },
    hasClicked = false;
  try {
    if (location.href !== expectedUrl) return notAttemptedResult;
    let inlineForms = Array.from(document.querySelectorAll("timeline-form-inline")).filter(isVisible);
    if ("inspect" === mode || "remove-empty" === mode) {
      let deleteButton;
      if (inlineForms.length
        || Array.from(document.querySelectorAll(".profile-item-content--form, .timeline-edit-form, timeline-form-builder.timeline-form-dialog__content"))
          .some(isVisible))
        return notAttemptedResult;
      let timelines = Array.from(document.querySelectorAll("beautiful-timeline")).filter(isVisible);
      if (1 !== timelines.length) return notAttemptedResult;
      let timeline = timelines[0],
        timelineBlock = timeline.closest("apply-flow-block");
      if (!timelineBlock
        || !isVisible(timelineBlock)
        || !timelineBlock.querySelector(".apply-flow-block--work-and-education-timeline")) return notAttemptedResult;
      let timelineViewModels = [
        ...new Set(getKoContexts(timeline)
          .flatMap(context => [context.$component, context.$data])
          .filter(viewModel => viewModel?.educationViewModel && viewModel?.experienceViewModel && "showTimeline" in viewModel))
      ];
      if (1 !== timelineViewModels.length
        || true !== unwrap(timelineViewModels[0].showTimeline)
        || true !== unwrap(timelineViewModels[0].isStandardApplyFlowEnabled))
        return notAttemptedResult;
      let educationViewModel = unwrap(timelineViewModels[0].educationViewModel),
        experienceViewModel = unwrap(timelineViewModels[0].experienceViewModel),
        rawEducationForms = unwrap(educationViewModel?.forms),
        rawExperienceForms = unwrap(experienceViewModel?.forms);
      if (!Array.isArray(rawEducationForms)
        || rawEducationForms.length < 2
        || rawEducationForms.length > 50
        || !Array.isArray(rawExperienceForms)
        || rawExperienceForms.length > 50) return notAttemptedResult;
      let educationForms = rawEducationForms.map(unwrap),
        emptyEducationForms = educationForms.filter(isEmptyEducationForm);
      if (!emptyEducationForms.length) return notAttemptedResult;
      let emptyEducationIds = emptyEducationForms.map(emptyForm => unwrap(unwrap(emptyForm.model)?.id));
      if (new Set(emptyEducationIds).size !== emptyEducationIds.length
        || emptyEducationIds.some(educationId => !Number.isSafeInteger(educationId) || educationId < 0)
        || emptyEducationForms.some((emptyEducationForm, emptyFormIndex) => {
          let emptyEducationId = emptyEducationIds[emptyFormIndex],
            educationCards = Array.from(timeline.querySelectorAll(`.beautiful-timeline-item--educations__${emptyEducationId}`))
              .filter(isVisible);
          return false !== unwrap(emptyEducationForm.isDirty)
            || false !== unwrap(emptyEducationForm.isActive)
            || false !== unwrap(emptyEducationForm.isValidationInProgress)
            || 1 !== educationCards.length
            || !getKoContexts(educationCards[0])
              .some(cardContext => [cardContext.$component, cardContext.$data].some(cardViewModel => unwrap(unwrap(cardViewModel?.item)?.id) === emptyEducationId))
        }))
        return notAttemptedResult;
      let targetForm = emptyEducationForms[0],
        targetModel = unwrap(targetForm?.model),
        targetId = unwrap(targetModel?.id);
      if (!isEmptyEducationForm(targetForm)
        || false !== unwrap(targetForm.isDirty)
        || false !== unwrap(targetForm.isActive)
        || false !== unwrap(targetForm.isValidationInProgress)
        || !Number.isSafeInteger(targetId)
        || targetId < 0
        || [...educationForms.filter(siblingForm => siblingForm !== targetForm), ...rawExperienceForms.map(unwrap)].some(otherForm => null === getFormSnapshot(otherForm)))
        return notAttemptedResult;
      let cardClass = `beautiful-timeline-item--educations__${targetId}`,
        matchingCards = Array.from(timeline.querySelectorAll(`.${cardClass}`)).filter(isVisible);
      if (1 !== matchingCards.length
        || !matchingCards[0].classList.contains("beautiful-timeline-item")
        || !getKoContexts(matchingCards[0])
          .some(targetContext => [targetContext.$component, targetContext.$data].some(targetViewModel => unwrap(unwrap(targetViewModel?.item)?.id) === targetId)))
        return notAttemptedResult;
      if ("inspect" === mode) return { ...notAttemptedResult, cardClass: cardClass };
      if (expectedCardClass !== cardClass) return notAttemptedResult;
      let card = matchingCards[0],
        cardParent = card.parentElement,
        otherForms = [...educationForms.filter(keptForm => keptForm !== targetForm), ...rawExperienceForms.map(unwrap)],
        otherFormSnapshots = otherForms.map(snapshotForm => getFormSnapshot(snapshotForm)),
        isSafeToDelete = () => {
          let currentEducationForms = unwrap(educationViewModel.forms),
            currentExperienceForms = unwrap(experienceViewModel.forms);
          return location.href === expectedUrl
            && isVisible(card)
            && card.parentElement === cardParent
            && timeline.contains(card)
            && true === unwrap(timelineViewModels[0].showTimeline)
            && isEmptyEducationForm(targetForm)
            && false === unwrap(targetForm.isDirty)
            && false === unwrap(targetForm.isActive)
            && Array.isArray(currentEducationForms)
            && 1 === currentEducationForms.filter(currentForm => unwrap(currentForm) === targetForm).length
            && Array.isArray(currentExperienceForms)
            && otherForms.every((unchangedForm, unchangedIndex) => [...currentEducationForms, ...currentExperienceForms].map(unwrap).includes(unchangedForm)
              && getFormSnapshot(unchangedForm) === otherFormSnapshots[unchangedIndex])
            && !card.querySelector("input, textarea, select, [contenteditable='true']")
        };
      if (!isSafeToDelete()) return notAttemptedResult;
      card.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, cancelable: true }));
      let deleteButtonDeadline = Date.now() + 3e3;
      do {
        if (!isSafeToDelete()) return notAttemptedResult;
        let deleteButtons = Array.from(card.querySelectorAll("button.beautiful-timeline-item__delete-icon"))
          .filter(button => button.closest(".beautiful-timeline-item") === card);
        if (deleteButtons.length > 1
          || (deleteButton = deleteButtons[0])
            && ("button" !== deleteButton.type || !/\bclick\s*:\s*onDelete\b/.test(deleteButton.getAttribute("data-bind") || "")))
          return notAttemptedResult;
        if (deleteButton
          && isVisible(deleteButton)
          && !deleteButton.disabled
          && "none" !== getComputedStyle(deleteButton).pointerEvents) break;
        await new Promise(resolve => setTimeout(resolve, 50))
      } while (Date.now() < deleteButtonDeadline)
      if (!deleteButton
        || !isVisible(deleteButton)
        || deleteButton.disabled
        || "none" === getComputedStyle(deleteButton).pointerEvents
        || !isSafeToDelete()) return notAttemptedResult;
      hasClicked = true, deleteButton.click();
      let removalDeadline = Date.now() + 4e3;
      do {
        let educationFormsNow = unwrap(educationViewModel.forms),
          experienceFormsNow = unwrap(experienceViewModel.forms),
          allFormsNow = Array.isArray(educationFormsNow) && Array.isArray(experienceFormsNow)
            ? [...educationFormsNow, ...experienceFormsNow].map(unwrap)
            : [];
        if (location.href !== expectedUrl
          || otherForms.some((expectedForm, expectedIndex) => !allFormsNow.includes(expectedForm) || getFormSnapshot(expectedForm) !== otherFormSnapshots[expectedIndex])) break;
        if (!card.isConnected
          && allFormsNow.length === otherForms.length
          && allFormsNow.every((remainingForm, remainingIndex) => remainingForm === otherForms[remainingIndex]))
          return { attempted: true, recovered: true };
        await new Promise(resolveDelay => setTimeout(resolveDelay, 50))
      } while (Date.now() < removalDeadline)
      return { attempted: true, recovered: false }
    }
    if ("cancel" !== mode || undefined !== expectedCardClass || 1 !== inlineForms.length) return notAttemptedResult;
    let inlineForm = inlineForms[0],
      inlineFormBlock = inlineForm.closest("apply-flow-block");
    if (!inlineFormBlock
      || !isVisible(inlineFormBlock)
      || !inlineFormBlock.querySelector(".apply-flow-block--work-and-education-timeline")
      || inlineForm.querySelector("input, textarea, select, [aria-busy='true'], [contenteditable='true']")
      || inlineFormBlock.querySelector("beautiful-timeline")
      || Array.from(document.querySelectorAll(".profile-item-content--form, .timeline-edit-form, timeline-form-builder.timeline-form-dialog__content"))
        .some(editForm => isVisible(editForm) && !inlineForm.contains(editForm)))
      return notAttemptedResult;
    let formBuilders = Array.from(inlineForm.querySelectorAll("timeline-form-builder")),
      cancelButtons = Array.from(inlineForm.querySelectorAll("button.cancel-btn")).filter(isVisible),
      saveButtons = Array.from(inlineForm.querySelectorAll("button.save-btn")).filter(isVisible);
    if (1 !== formBuilders.length
      || 1 !== cancelButtons.length
      || 1 !== saveButtons.length
      || cancelButtons[0].disabled
      || saveButtons[0].disabled
      || cancelButtons[0].textContent?.trim() !== "Cancel"
      || saveButtons[0].textContent?.trim() !== "Add Education"
      || !/\bclick:\s*cancel\b/.test(cancelButtons[0].getAttribute("data-bind") || ""))
      return notAttemptedResult;
    let inlineViewModels = [
        ...new Set(getKoContexts(inlineForm)
          .flatMap(inlineContext => [inlineContext.$component, inlineContext.$data])
          .filter(inlineViewModel => inlineViewModel?.educationViewModel && inlineViewModel?.experienceViewModel && "showTimeline" in inlineViewModel))
      ],
      formBuilderViewModels = [
        ...new Set(getKoContexts(formBuilders[0])
          .flatMap(builderContext => [builderContext.$component, builderContext.$data])
          .filter(builderViewModel => builderViewModel && "form" in builderViewModel && "function" == typeof builderViewModel.cancel))
      ];
    if (1 !== inlineViewModels.length
      || 1 !== formBuilderViewModels.length
      || !getKoContexts(cancelButtons[0])
        .some(cancelContext => [cancelContext.$component, cancelContext.$data, cancelContext.$parent].includes(formBuilderViewModels[0])))
      return notAttemptedResult;
    let timelineViewModel = inlineViewModels[0],
      inlineFormModel = unwrap(formBuilderViewModels[0].form),
      inlineFormElements = unwrap(inlineFormModel?.elements),
      inlineEducationViewModel = unwrap(timelineViewModel.educationViewModel),
      inlineExperienceViewModel = unwrap(timelineViewModel.experienceViewModel),
      inlineEducationForms = unwrap(inlineEducationViewModel?.forms),
      inlineExperienceForms = unwrap(inlineExperienceViewModel?.forms);
    if (false !== unwrap(timelineViewModel.showTimeline)
      || true !== unwrap(timelineViewModel.isStandardApplyFlowEnabled)
      || !Array.isArray(inlineEducationForms)
      || inlineEducationForms.length < 2
      || inlineEducationForms.length > 50
      || !Array.isArray(inlineExperienceForms)
      || inlineExperienceForms.length > 50
      || 1 !== inlineEducationForms.filter(educationFormEntry => unwrap(educationFormEntry) === inlineFormModel).length
      || unwrap(inlineEducationForms[0]) !== inlineFormModel
      || !Array.isArray(inlineFormElements)
      || 0 !== inlineFormElements.length
      || true !== unwrap(inlineFormModel?.isEmpty)
      || false !== unwrap(inlineFormModel?.isDirty)
      || false !== unwrap(inlineFormModel?.isValidationInProgress)
      || false !== unwrap(inlineFormModel?.isActive)
      || true !== unwrap(inlineFormModel?.isValid)
      || false !== unwrap(inlineFormModel?.isTileInvalid)
      || !isEmptyCreateModel(inlineFormModel))
      return notAttemptedResult;
    let preservedForms = [
        ...inlineEducationForms.filter(candidateForm => unwrap(candidateForm) !== inlineFormModel),
        ...inlineExperienceForms
      ].map(unwrap),
      experienceFormSet = new Set(inlineExperienceForms.map(unwrap)),
      snapshotPreservedForm = preservedForm => getFormSnapshot(preservedForm, experienceFormSet.has(preservedForm)),
      preservedSnapshots = preservedForms.map(snapshotPreservedForm);
    if (preservedSnapshots.some(snapshot => null === snapshot) || location.href !== expectedUrl || !isVisible(cancelButtons[0])) return notAttemptedResult;
    hasClicked = true, cancelButtons[0].click();
    let cancelDeadline = Date.now() + 4e3;
    do {
      let latestEducationForms = unwrap(inlineEducationViewModel.forms),
        latestExperienceForms = unwrap(inlineExperienceViewModel.forms),
        latestForms = Array.isArray(latestEducationForms) && Array.isArray(latestExperienceForms)
          ? [...latestEducationForms, ...latestExperienceForms].map(unwrap)
          : [];
      if (location.href !== expectedUrl
        || preservedForms.some((trackedForm, trackedIndex) => !latestForms.includes(trackedForm) || snapshotPreservedForm(trackedForm) !== preservedSnapshots[trackedIndex])) break;
      if (true === unwrap(timelineViewModel.showTimeline)
        && latestForms.length === preservedForms.length
        && latestForms.every((latestForm, latestIndex) => latestForm === preservedForms[latestIndex])
        && Array.from(inlineFormBlock.querySelectorAll("beautiful-timeline")).some(isVisible)
        && !isVisible(inlineForm))
        return { attempted: true, recovered: true };
      await new Promise(resolveWait => setTimeout(resolveWait, 50))
    } while (Date.now() < cancelDeadline)
    return { attempted: true, recovered: false }
  } catch {
    return { attempted: hasClicked, recovered: false }
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "recoverOracleEmptyInlineTimelineInMainWorld",
    () => recoverOracleEmptyInlineTimelineInMainWorld
  )
