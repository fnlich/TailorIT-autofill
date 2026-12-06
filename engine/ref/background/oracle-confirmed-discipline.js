var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
async function repairOracleConfirmedDisciplineInMainWorld(pageUrl, repairPlan, phase, rowIndex) {
  let unverifiedResult = { applicable: true, verified: false },
    unwrapObservable = observable => {
      for (let depth = 0; depth < 5 && "function" == typeof observable?.peek; depth++)
        observable = observable.peek();
      return "function" == typeof observable ? undefined : observable
    },
    isVisible = element => element.isConnected
      && element.getBoundingClientRect().width > 0
      && element.getBoundingClientRect().height > 0
      && element.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) !== false
      && !element.closest('[hidden], [inert], [aria-hidden="true"], [aria-disabled="true"]'),
    getKoContexts = node => Object
      .keys(node)
      .filter(key => key.startsWith("__ko__"))
      .flatMap(koKey => Object
        .values(Object.getOwnPropertyDescriptors(Object.getOwnPropertyDescriptor(node, koKey)?.value || {}))
        .map(descriptor => descriptor.value?.context)
        .filter(Boolean)),
    hashJson = async data => Array
      .from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(data)))))
      .map(byte => byte.toString(16).padStart(2, "0"))
      .join(""),
    getFormEntries = (form, excludeEducationLevel = false) => {
      let elements = unwrapObservable(form?.elements);
      if (!Array.isArray(elements) || elements.length < 12 || elements.length > 200) return null;
      let entries = [];
      for (let formElement of elements) {
        let name = unwrapObservable(formElement.name),
          value = unwrapObservable(formElement.value);
        if ("string" != typeof name
          || !name
          || !("value" in formElement)
          || undefined === value
          || null !== value && !["string", "number", "boolean"].includes(typeof value))
          return null;
        excludeEducationLevel && "educationLevel" === name || entries.push([name, value])
      }
      return new Set(entries.map(([entryName]) => entryName)).size !== entries.length
        ? null
        : entries.sort(([nameA], [nameB]) => nameA.localeCompare(nameB))
    },
    waitUntil = async predicate => {
      for (let attempt = 0; attempt < 40 && location.href === pageUrl; attempt++) {
        if (predicate()) return true;
        await new Promise(resolve => setTimeout(resolve, 100))
      }
      return false
    };
  try {
    let editButton;
    if (location.href !== pageUrl
      || Date.now() >= repairPlan.expiresAt
      || !["prepare", "verify"].includes(phase)
      || !Array.isArray(repairPlan.rows)
      || new Set(repairPlan.rows.map(planRow => planRow.fingerprint)).size !== repairPlan.rows.length)
      return unverifiedResult;
    let timelineBlocks = Array.from(document.querySelectorAll("apply-flow-block"))
      .filter(block => isVisible(block) && block.querySelector(".apply-flow-block--work-and-education-timeline"));
    if (1 !== timelineBlocks.length) return unverifiedResult;
    let timelineBlock = timelineBlocks[0],
      timelineViewModels = [
        ...new Set(Array
          .from(timelineBlock.querySelectorAll("beautiful-timeline,timeline-form-inline"))
          .flatMap(timelineElement => getKoContexts(timelineElement).flatMap(koContext => [koContext.$component, koContext.$data]))
          .filter(viewModel => viewModel?.educationViewModel && viewModel?.experienceViewModel && "showTimeline" in viewModel))
      ];
    if (1 !== timelineViewModels.length || true !== unwrapObservable(timelineViewModels[0].isStandardApplyFlowEnabled)) return unverifiedResult;
    let timelineViewModel = timelineViewModels[0],
      educationViewModel = unwrapObservable(timelineViewModel.educationViewModel),
      experienceViewModel = unwrapObservable(timelineViewModel.experienceViewModel),
      rawEducationForms = unwrapObservable(educationViewModel?.forms),
      rawExperienceForms = unwrapObservable(experienceViewModel?.forms);
    if (!Array.isArray(rawEducationForms)
      || rawEducationForms.length !== repairPlan.rows.length
      || !Array.isArray(rawExperienceForms)
      || rawExperienceForms.length > 50) return unverifiedResult;
    let educationForms = rawEducationForms.map(unwrapObservable),
      experienceForms = rawExperienceForms.map(unwrapObservable),
      experienceEntries = experienceForms.map(experienceForm => getFormEntries(experienceForm));
    if (experienceEntries.some(formEntries => !formEntries)
      || await hashJson(experienceEntries) !== repairPlan.workHash
      || experienceForms.some(workForm => false !== unwrapObservable(workForm.isActive)
        || false !== unwrapObservable(workForm.isDirty)
        || true !== unwrapObservable(workForm.isValid)))
      return unverifiedResult;
    let educationFingerprints = await Promise.all(educationForms.map(async educationForm => {
      let educationEntries = getFormEntries(educationForm, true);
      return educationEntries ? hashJson(educationEntries) : ""
    }));
    if (new Set(educationFingerprints).size !== educationFingerprints.length
      || repairPlan.rows.some(expectedRow => 1 !== educationFingerprints.filter(fingerprint => fingerprint === expectedRow.fingerprint).length))
      return unverifiedResult;
    let repairTargets = repairPlan.rows.map(row => {
      let rowForm = educationForms[educationFingerprints.indexOf(row.fingerprint)],
        formElements = unwrapObservable(rowForm.elements),
        levelFields = formElements.filter(rowElement => "educationLevel" === unwrapObservable(rowElement.name));
      if (1 !== levelFields.length) return null;
      let levelField = levelFields[0],
        levelOptions = unwrapObservable(levelField.options),
        optionsKeys = unwrapObservable(levelField.optionsKeys);
      if ("Education Level" !== unwrapObservable(levelField.label)
        || "cx-search-form-element" !== unwrapObservable(levelField.component)
        || true === unwrapObservable(levelField.isHidden)
        || !Array.isArray(levelOptions)
        || !levelOptions.length
        || levelOptions.length > 2e3
        || optionsKeys?.value !== "lookupCode"
        || optionsKeys?.label !== "meaning")
        return null;
      let matchingOptions = levelOptions.filter(levelOption => unwrapObservable(levelOption[optionsKeys.label]) === row.category);
      return 1 === matchingOptions.length
        && "string" == typeof unwrapObservable(matchingOptions[0][optionsKeys.value])
        && unwrapObservable(matchingOptions[0][optionsKeys.value])
        ? {
          form: rowForm,
          field: levelField,
          code: unwrapObservable(matchingOptions[0][optionsKeys.value]),
          category: row.category
        }
        : null
    });
    if (repairTargets.some(repairTarget => !repairTarget)) return unverifiedResult;
    let getVisibleInlineForms = () => Array.from(timelineBlock.querySelectorAll("timeline-form-inline")).filter(isVisible),
      getOpenFormModels = () => [
        ...new Set(getVisibleInlineForms()
          .flatMap(inlineForm => Array
            .from(inlineForm.querySelectorAll("timeline-form-builder"))
            .filter(isVisible)
            .flatMap(formBuilder => getKoContexts(formBuilder)
              .flatMap(builderContext => [unwrapObservable(builderContext.$component?.form), unwrapObservable(builderContext.$data?.form)])
              .filter(Boolean))))
      ];
    if ("verify" === phase) {
      if (!Number.isInteger(rowIndex) || !repairTargets[rowIndex]) return unverifiedResult;
      let verifyTarget = repairTargets[rowIndex],
        inlineForms = getVisibleInlineForms();
      if (1 !== inlineForms.length || false !== unwrapObservable(timelineViewModel.showTimeline)) return unverifiedResult;
      let openForms = getOpenFormModels();
      if (1 !== openForms.length
        || !getFormEntries(openForms[0], true)
        || await hashJson(getFormEntries(openForms[0], true)) !== repairPlan.rows[rowIndex].fingerprint) return unverifiedResult;
      let openLevelFields = unwrapObservable(openForms[0].elements)
        .filter(openElement => "educationLevel" === unwrapObservable(openElement.name));
      return {
        ...unverifiedResult,
        verified: 1 === openLevelFields.length
          && unwrapObservable(openLevelFields[0].value) === verifyTarget.code
          && true === unwrapObservable(openLevelFields[0].isValid)
      }
    }
    if (getVisibleInlineForms().length
      || true !== unwrapObservable(timelineViewModel.showTimeline)
      || educationForms.some(savedForm => false !== unwrapObservable(savedForm.isActive)
        || false !== unwrapObservable(savedForm.isDirty)
        || true !== unwrapObservable(savedForm.isValid)
        || false !== unwrapObservable(savedForm.isTileInvalid)))
      return unverifiedResult;
    let mismatchIndex = repairTargets.findIndex(target => unwrapObservable(target.field.value) !== target.code);
    if (mismatchIndex < 0) return { applicable: true, verified: true, complete: true };
    let mismatchTarget = repairTargets[mismatchIndex],
      educationId = unwrapObservable(unwrapObservable(mismatchTarget.form.model)?.id);
    if (!Number.isSafeInteger(educationId) || educationId < 0) return unverifiedResult;
    let timelineItems = Array.from(timelineBlock.querySelectorAll(`.beautiful-timeline-item--educations__${educationId}`))
      .filter(isVisible);
    if (1 !== timelineItems.length
      || !getKoContexts(timelineItems[0])
        .some(itemContext => [itemContext.$component, itemContext.$data].some(itemViewModel => unwrapObservable(unwrapObservable(itemViewModel?.item)?.id) === educationId)))
      return unverifiedResult;
    let timelineItem = timelineItems[0],
      timelineItemParent = timelineItem.parentElement;
    if (timelineItem.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, cancelable: true })),
      !await waitUntil(() => {
          let editButtons = Array.from(timelineItem.querySelectorAll("button.beautiful-timeline-item__edit-icon"))
            .filter(button => button.closest(".beautiful-timeline-item") === timelineItem);
          return !!(editButton = 1 === editButtons.length ? editButtons[0] : undefined)
            && isVisible(editButton)
            && !editButton.disabled
            && "button" === editButton.type
            && "none" !== getComputedStyle(editButton).pointerEvents
            && /\bclick\s*:\s*onEdit\b/.test(editButton.getAttribute("data-bind") || "")
        })
        || location.href !== pageUrl
        || !isVisible(timelineItem)
        || timelineItem.parentElement !== timelineItemParent
        || !editButton
        || !isVisible(editButton)
        || editButton.disabled
        || "none" === getComputedStyle(editButton).pointerEvents
        || await hashJson(getFormEntries(mismatchTarget.form, true)) !== repairPlan.rows[mismatchIndex].fingerprint
        || await hashJson(experienceForms.map(workExperienceForm => getFormEntries(workExperienceForm))) !== repairPlan.workHash
        || (editButton.click(),
          !await waitUntil(() => 1 === getVisibleInlineForms().length
              && false === unwrapObservable(timelineViewModel.showTimeline)
              && 1 === getOpenFormModels().length)
            || await hashJson(getFormEntries(getOpenFormModels()[0], true)) !== repairPlan.rows[mismatchIndex].fingerprint))
      return unverifiedResult;
    return {
      applicable: true,
      verified: true,
      row: mismatchIndex,
      category: mismatchTarget.category
    }
  } catch {
    return unverifiedResult
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "repairOracleConfirmedDisciplineInMainWorld",
    () => repairOracleConfirmedDisciplineInMainWorld
  )
