var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function readOracleSavedEducationInMainWorld() {
  let notReady = () => ({ ready: false, rows: [] }),
    unwrap = maybeObservable => "function" == typeof maybeObservable ? maybeObservable.peek?.() : maybeObservable,
    isVisible = element => element.isConnected && element.getClientRects().length > 0 && "hidden" !== getComputedStyle(element).visibility,
    hasDegreeStudyElements = formElements => {
      if (!Array.isArray(formElements) || formElements.length < 12 || formElements.length > 200) return false;
      let elementNames = formElements.map(formElement => unwrap(formElement.name));
      return !elementNames.some(elementName => "string" != typeof elementName || !elementName)
        && new Set(elementNames).size === elementNames.length
        && !![
          ["contentItemId", "Degree", "cx-select-form-element"],
          ["areaOfStudy", "Area of Study", "text-form-element"]
        ].every(([name, label, component]) => formElements.some(formElement => unwrap(formElement.name) === name
          && unwrap(formElement.label) === label
          && unwrap(formElement.component) === component
          && false === unwrap(formElement.isHidden)))
        && !![
          "major", "educationalEstablishmentId", "educationalEstablishment", "startDate", "endDate",
          "educationLevel", "countryCode", "city", "dateAcquired", "yearAcquired"
        ].every(requiredName => elementNames.includes(requiredName))
        && formElements.every(formElement => {
          if (["sectionId", "educationId", "contentItemId", "areaOfStudy"].includes(unwrap(formElement.name))) return true;
          if (!("value" in formElement) || "function" == typeof formElement.value && "function" != typeof formElement.value.peek) return false;
          let elementValue = unwrap(formElement.value);
          return true === unwrap(formElement.isHidden)
            && (null == elementValue || "" === elementValue || Array.isArray(elementValue) && 0 === elementValue.length)
        })
    },
    getKnockoutContexts = node => Object
      .keys(node)
      .filter(key => key.startsWith("__ko__"))
      .flatMap(koKey => Object
        .values(Object.getOwnPropertyDescriptors(Object.getOwnPropertyDescriptor(node, koKey)?.value || {}))
        .map(descriptor => descriptor.value?.context)
        .filter(Boolean));
  try {
    let repairMajor;
    let educationBlocks = Array.from(document.querySelectorAll("apply-flow-block"))
      .filter(block => {
        let headerText = block.querySelector(".apply-flow-block__header h2, .apply-flow-block__header h3")?.textContent?.trim() || "";
        return isVisible(block) && (/\beducation\b/i.test(headerText) || /^college\s*\/\s*university$/i.test(headerText))
      });
    if (1 !== educationBlocks.length) return notReady();
    let activeFormNodes = Array.from(educationBlocks[0].querySelectorAll(".profile-item-content--form"))
      .filter(formNode => formNode.matches?.(".profile-item-content--form") && isVisible(formNode));
    if (activeFormNodes.length) {
      if (1 !== activeFormNodes.length) return notReady();
      let activeFormNode = activeFormNodes[0],
        itemContainer = activeFormNode.closest(".profile-item-container"),
        visibleContainers = Array.from(educationBlocks[0].querySelectorAll(".profile-item-container")).filter(isVisible);
      if (!itemContainer
        || 1 !== visibleContainers.length
        || visibleContainers[0] !== itemContainer
        || !activeFormNode.closest(".standard-apply-flow-profile-item")
        || activeFormNode.closest('[hidden], [inert], [aria-hidden="true"], [aria-disabled="true"]'))
        return notReady();
      let profileItemViewModels = [
        ...new Set(getKnockoutContexts(itemContainer)
          .map(context => context.$component || context.$data)
          .filter(viewModel => viewModel && "forms" in viewModel && "activeForm" in viewModel && "hasActiveForm" in viewModel))
      ];
      if (1 !== profileItemViewModels.length) return notReady();
      let profileItemViewModel = profileItemViewModels[0],
        activeForm = unwrap(profileItemViewModel.activeForm),
        activeFormElements = unwrap(activeForm?.elements);
      if (true !== unwrap(profileItemViewModel.isReady)
        || true !== unwrap(profileItemViewModel.hasActiveForm)
        || !Array.isArray(unwrap(profileItemViewModel.forms))
        || !hasDegreeStudyElements(activeFormElements))
        return notReady();
      let degreeElement = activeFormElements.find(formElement => "contentItemId" === unwrap(formElement.name)),
        areaOfStudyElement = activeFormElements.find(formElement => "areaOfStudy" === unwrap(formElement.name)),
        visibleControls = Array.from(activeFormNode.querySelectorAll("input, select, textarea, ul.cx-select-pills-container"))
          .filter(isVisible),
        areaOfStudyInputs = visibleControls.filter(control => control.matches('input[name="areaOfStudy"]') && "text" === control.type),
        degreePillLists = visibleControls.filter(control => control.matches('ul.cx-select-pills-container[role="list"], ul.cx-select-pills-container[role="radiogroup"]'));
      if (2 !== visibleControls.length
        || 1 !== areaOfStudyInputs.length
        || 1 !== degreePillLists.length
        || areaOfStudyInputs[0].disabled
        || areaOfStudyInputs[0].readOnly
        || areaOfStudyInputs[0].id !== unwrap(areaOfStudyElement.id)
        || 1 !== Array.from(document.querySelectorAll("[id]")).filter(node => node.id === areaOfStudyInputs[0].id).length)
        return notReady();
      let isBoundToFormElement = (startNode, formElement) => {
          for (let currentNode = startNode; currentNode && activeFormNode.contains(currentNode); currentNode = currentNode.parentElement)
            if (getKnockoutContexts(currentNode)
              .some(context => [
                context.element,
                context.$data,
                context.$data?.element,
                context.$parent?.element,
                context.$component?.element
              ].some(candidate => candidate === formElement)))
              return true;
          return false
        },
        getRowLabel = control => control.closest(".input-row")?.querySelector(".input-row__label")?.textContent
          ?.replace(
            /\*/g,
            ""
          )
          .replace(
            /\s+/g,
            " "
          )
          .trim(),
        degreeOptions = unwrap(degreeElement.options),
        degreeOptionsKeys = unwrap(degreeElement.optionsKeys),
        degreeOptionLabels = Array.isArray(degreeOptions) && "string" == typeof degreeOptionsKeys?.label
          ? degreeOptions.map(option => unwrap(option[degreeOptionsKeys.label]))
          : [],
        pillLabels = Array
          .from(degreePillLists[0].querySelectorAll(".cx-select-pill-name"))
          .filter(isVisible)
          .map(pillName => pillName.textContent?.replace(/\s+/g, " ").trim());
      if (!isBoundToFormElement(areaOfStudyInputs[0], areaOfStudyElement)
        || !isBoundToFormElement(degreePillLists[0], degreeElement)
        || "Area of Study" !== getRowLabel(areaOfStudyInputs[0])
        || "Degree" !== getRowLabel(degreePillLists[0])
        || 0 === degreeOptionLabels.length
        || degreeOptionLabels.length > 200
        || degreeOptionLabels.some(optionLabel => "string" != typeof optionLabel || !optionLabel.trim())
        || new Set(degreeOptionLabels).size !== degreeOptionLabels.length
        || pillLabels.length !== degreeOptionLabels.length
        || new Set(pillLabels).size !== pillLabels.length
        || degreeOptionLabels.some(optionLabel => !pillLabels.includes(optionLabel.replace(/\s+/g, " ").trim())))
        return notReady();
      return { ready: false, rows: [], activeDegreeStudySchema: true }
    }
    let timelineItems = Array.from(educationBlocks[0].querySelectorAll(".beautiful-timeline-item")).filter(isVisible);
    if (timelineItems.length) {
      var timelineElement;
      let educationItems = timelineItems.filter(item => Array.from(item.classList)
        .some(className => /^beautiful-timeline-item--educations__\d+$/.test(className)));
      if (!educationItems.length || educationItems.length > 50) return notReady();
      let timelines = Array.from(educationBlocks[0].querySelectorAll("beautiful-timeline"));
      if (1 !== timelines.length) return notReady();
      let timelineViewModels = (timelineElement = timelines[0],
          Object
            .keys(timelineElement)
            .filter(key => key.startsWith("__ko__"))
            .flatMap(koKey => Object
              .values(Object.getOwnPropertyDescriptors(Object.getOwnPropertyDescriptor(timelineElement, koKey)?.value || {}))
              .map(descriptor => descriptor.value?.context)
              .filter(Boolean))).map(context => context.$component || context.$data)
        .filter(viewModel => viewModel?.educationViewModel);
      if (1 !== timelineViewModels.length) return notReady();
      let forms = unwrap(unwrap(timelineViewModels[0].educationViewModel)?.forms);
      if (!Array.isArray(forms) || forms.length !== educationItems.length) return notReady();
      let isBlank = value => null == value || "" === value,
        itemCardClasses = educationItems.map(item => Array.from(item.classList)
          .filter(className => /^beautiful-timeline-item--educations__\d+$/.test(className)));
      if (educationItems.every(item => "true" === item.getAttribute("data-profile-item-invalid"))
        && itemCardClasses.every(cardClasses => 1 === cardClasses.length)
        && new Set(itemCardClasses.flat()).size === educationItems.length
        && forms.every(formObservable => {
          let form = unwrap(formObservable),
            elements = unwrap(form?.elements);
          return form
            && false === unwrap(form.isActive)
            && false === unwrap(form.isValid)
            && true === unwrap(form.isTileInvalid)
            && false === unwrap(form.isValidationInProgress)
            && Array.isArray(elements)
            && elements.length > 0
            && elements.length <= 200
            && elements.every(element => ("sectionId" === unwrap(element.name) || isBlank(unwrap(element.value))) && isBlank(unwrap(element.valueLabel)))
        }))
        return { ...notReady(), emptyDraftClasses: itemCardClasses.flat() };
      if (educationItems.every(item => "true" !== item.getAttribute("data-profile-item-invalid"))) {
        let rows = [];
        for (let formObservable of forms) {
          let form = unwrap(formObservable),
            elements = unwrap(form?.elements);
          if (!form
            || false !== unwrap(form.isActive)
            || false !== unwrap(form.isTileInvalid)
            || true !== unwrap(form.isValid)
            || !Array.isArray(elements))
            return notReady();
          let fields = {};
          for (let element of elements) {
            if (true !== unwrap(element.isValid)) return notReady();
            if (true === unwrap(element.isHidden)) continue;
            let label = unwrap(element.label),
              value = unwrap(element.value),
              optionsKeys = unwrap(element.optionsKeys),
              valueLabel = unwrap(element.valueLabel);
            if (!("string" == typeof valueLabel && valueLabel.trim())
              && "educationLevel" === unwrap(element.name)
              && "Education Level" === label
              && "cx-search-form-element" === unwrap(element.component)
              && "string" == typeof value
              && optionsKeys?.value === "lookupCode"
              && optionsKeys?.label === "meaning") {
              let levelOptions = unwrap(element.options),
                matchingOptions = Array.isArray(levelOptions) && levelOptions.length <= 2e3
                  ? levelOptions.filter(option => unwrap(option?.lookupCode) === value)
                  : [];
              if (1 === matchingOptions.length) {
                let meaning = unwrap(matchingOptions[0].meaning);
                "string" == typeof meaning && meaning.trim() && (valueLabel = meaning)
              }
            }
            if ("string" != typeof label || !label || null == value || "" === value) continue;
            if (optionsKeys
              && !("string" == typeof valueLabel && valueLabel.trim())
              && !(optionsKeys.value === optionsKeys.label && "string" == typeof value && value.trim()))
              return notReady();
            let displayValue = "string" == typeof valueLabel && valueLabel.trim() ? valueLabel : String(value);
            if (displayValue.length > 4e3 || label.length > 200 || fields[label] && fields[label] !== displayValue) return notReady();
            fields[label] = displayValue
          }
          let hasVisibleField = (name, allowedLabels) => {
              let matches = elements.filter(element => unwrap(element.name) === name && true !== unwrap(element.isHidden));
              return 1 === matches.length
                && allowedLabels.includes(unwrap(matches[0].label))
                && true === unwrap(matches[0].isValid)
                && !!fields[unwrap(matches[0].label)]?.trim()
            },
            isHiddenAndEmpty = name => {
              let matches = elements.filter(element => unwrap(element.name) === name);
              return 1 === matches.length
                && true === unwrap(matches[0].isHidden)
                && (null == unwrap(matches[0].value) || "" === unwrap(matches[0].value))
            },
            datedEducatorSpecs = [
              ["contentItemId", "Degree", "cx-select-form-element"],
              ["major", "Major", "text-form-element"],
              ["startDate", "Start Date", "cx-datepicker-form-element"],
              ["endDate", "End Date", "cx-datepicker-form-element"],
              ["educator", "Educator", "text-form-element"],
              ["completedAmount", "Completed Amount", "text-form-element"]
            ],
            isDatedEducatorSchema = elements.length <= 200
              && new Set(elements.map(element => unwrap(element.name))).size === elements.length
              && datedEducatorSpecs.every(([specName, specLabel, specComponent]) => elements.some(element => unwrap(element.name) === specName
                && unwrap(element.label) === specLabel
                && unwrap(element.component) === specComponent
                && false === unwrap(element.isHidden)
                && ("contentItemId" === specName ? true === unwrap(element.isRequired) : true !== unwrap(element.isRequired))))
              && ["Educator", "Degree", "Major"].every(fieldLabel => !!fields[fieldLabel]?.trim())
              && ["Start Date", "End Date"].every(dateLabel => /^\d{4}-\d{2}-\d{2}$/.test(fields[dateLabel] || ""))
              && elements.every(element => {
                let elementName = unwrap(element.name);
                return !!(["sectionId", "educationId"].includes(elementName)
                    || datedEducatorSpecs.some(([specName]) => specName === elementName))
                  || "string" == typeof elementName
                    && !!elementName
                    && true === unwrap(element.isHidden)
                    && isBlank(unwrap(element.value))
                    && isBlank(unwrap(element.valueLabel))
              }),
            isUndatedSchema = hasVisibleField("educationalEstablishment", ["School", "School Name"])
              && hasVisibleField("contentItemId", ["Degree"])
              && hasVisibleField("major", ["Major"])
              && ["startDate", "endDate", "countryCode", "city"].every(isHiddenAndEmpty)
              && elements.filter(element => /date|year/i.test(`${unwrap(element.name) || ""} ${unwrap(element.label) || ""} ${unwrap(element.type) || ""}`))
                .every(dateElement => true === unwrap(dateElement.isHidden) && (null == unwrap(dateElement.value) || "" === unwrap(dateElement.value))),
            dateAcquiredElements = elements.filter(element => "dateAcquired" === unwrap(element.name)),
            isYearAcquiredSchema = hasVisibleField("educationalEstablishment", ["School"])
              && hasVisibleField("contentItemId", ["Degree"])
              && hasVisibleField("major", ["Major"])
              && hasVisibleField("countryCode", ["Country"])
              && hasVisibleField("yearAcquired", ["Year Acquired"])
              && /^\d{4}$/.test(fields["Year Acquired"])
              && ["startDate", "endDate", "city"].every(isHiddenAndEmpty)
              && 1 === dateAcquiredElements.length
              && isBlank(unwrap(dateAcquiredElements[0].value))
              && true !== unwrap(dateAcquiredElements[0].isRequired)
              && true === unwrap(dateAcquiredElements[0].isValid)
              && elements.filter(element => /date|year/i.test(`${unwrap(element.name) || ""} ${unwrap(element.label) || ""}`))
                .every(dateElement => ["yearAcquired", "dateAcquired"].includes(unwrap(dateElement.name))
                  || true === unwrap(dateElement.isHidden) && isBlank(unwrap(dateElement.value)))
              && Object.keys(fields)
                .every(fieldLabel => ["School", "Degree", "Major", "Country", "Year Acquired", "GPA", "Graduated"].includes(fieldLabel)),
            isSchoolOmittedDated = ["educationalEstablishmentId", "educationalEstablishment"].every(isHiddenAndEmpty)
              && elements.filter(element => /school|educator/i.test(`${unwrap(element.name) || ""} ${unwrap(element.label) || ""}`))
                .every(schoolElement => true === unwrap(schoolElement.isHidden) && isBlank(unwrap(schoolElement.value)))
              && hasVisibleField("contentItemId", ["Degree"])
              && [["startDate", "Start Date"], ["endDate", "End Date"]].every(([dateName, dateLabel]) => hasVisibleField(dateName, [dateLabel]) && /^\d{4}-\d{2}-\d{2}$/.test(fields[dateLabel])),
            schoolElements = elements.filter(element => "educationalEstablishment" === unwrap(element.name)),
            schoolIdElements = elements.filter(element => "educationalEstablishmentId" === unwrap(element.name)),
            modelId = unwrap(unwrap(form.model)?.id),
            timelineCardClass = `beautiful-timeline-item--educations__${modelId}`,
            isProgramStudySchema = hasVisibleField("contentItemId", ["Degree Type"])
              && hasVisibleField("major", ["Program of Study"])
              && 1 === schoolElements.length
              && 1 === schoolIdElements.length
              && "School" === unwrap(schoolElements[0].label)
              && true !== unwrap(schoolElements[0].isHidden)
              && "cx-autosuggest-form-element" === unwrap(schoolElements[0].component)
              && true === unwrap(schoolElements[0].isValid)
              && true !== unwrap(schoolElements[0].isRequired)
              && true === unwrap(schoolIdElements[0].isHidden)
              && ["startDate", "endDate", "countryCode", "city", "dateAcquired", "yearAcquired"].every(isHiddenAndEmpty)
              && elements.filter(element => /date|year/i.test(`${unwrap(element.name) || ""} ${unwrap(element.label) || ""}`))
                .every(dateElement => true === unwrap(dateElement.isHidden) && isBlank(unwrap(dateElement.value)))
              && Object.keys(fields)
                .every(fieldLabel => ["Degree Type", "Program of Study", "School"].includes(fieldLabel)),
            isProgramStudyMissingSchool = isProgramStudySchema
              && isBlank(unwrap(schoolElements[0].value))
              && isBlank(unwrap(schoolIdElements[0].value))
              && false === unwrap(schoolElements[0].isDisabled)
              && false === unwrap(form.isDirty)
              && Number.isSafeInteger(modelId)
              && modelId >= 0
              && 1 === educationItems.filter(item => Array.from(item.classList).includes(timelineCardClass)).length,
            isDatedMissingSchool = 1 === schoolElements.length
              && 1 === schoolIdElements.length
              && "cx-autosuggest-form-element" === unwrap(schoolElements[0].component)
              && "School" === unwrap(schoolElements[0].label)
              && true !== unwrap(schoolElements[0].isHidden)
              && false === unwrap(schoolElements[0].isDisabled)
              && isBlank(unwrap(schoolElements[0].value))
              && true === unwrap(schoolIdElements[0].isHidden)
              && isBlank(unwrap(schoolIdElements[0].value))
              && false === unwrap(form.isDirty)
              && Number.isSafeInteger(modelId)
              && modelId >= 0
              && 1 === educationItems.filter(item => Array.from(item.classList).includes(timelineCardClass)).length
              && hasVisibleField("contentItemId", ["Degree"])
              && hasVisibleField("major", ["Major"])
              && ["Start Date", "End Date"].every(dateLabel => /^\d{4}-\d{2}-\d{2}$/.test(fields[dateLabel] || ""));
          rows.push({
            fields: fields,
            ...isDatedEducatorSchema ? { datedEducatorSchema: true } : {},
            ...isYearAcquiredSchema ? { yearAcquiredSchema: true } : {},
            ...isProgramStudySchema ? { programStudySchema: true } : {},
            ...isDatedMissingSchool || isProgramStudyMissingSchool ? { missingSchoolCardClass: timelineCardClass } : {},
            ...isUndatedSchema
              ? {
                undatedSchema: true,
                undatedIdentity: { majorLabel: "Major", cityOmitted: true, countryOmitted: true }
              }
              : {},
            ...isSchoolOmittedDated ? { datedIdentity: { schoolOmitted: true } } : {}
          })
        }
        return { ready: true, rows: rows }
      }
      if (1 !== educationItems.length || "true" !== educationItems[0].getAttribute("data-profile-item-invalid")) return notReady();
      let invalidForm = unwrap(forms[0]),
        invalidFormElements = unwrap(invalidForm?.elements);
      if (!invalidForm
        || false !== unwrap(invalidForm.isActive)
        || true !== unwrap(invalidForm.isTileInvalid)
        || false !== unwrap(invalidForm.isValidationInProgress)
        || !Array.isArray(invalidFormElements))
        return notReady();
      let invalidElements = invalidFormElements.filter(element => true !== unwrap(element.isValid));
      if (1 !== invalidElements.length
        || "contentItemId" !== unwrap(invalidElements[0].name)
        || "Degree" !== unwrap(invalidElements[0].label)
        || true !== unwrap(invalidElements[0].isRequired)
        || unwrap(invalidElements[0].value))
        return notReady();
      let getStringValue = name => {
          let matches = invalidFormElements.filter(element => unwrap(element.name) === name),
            value = 1 === matches.length && unwrap(matches[0].value);
          return "string" == typeof value ? value : ""
        },
        school = getStringValue("educationalEstablishment"),
        startDate = getStringValue("startDate"),
        endDate = getStringValue("endDate"),
        cardClass = Array.from(educationItems[0].classList)
          .find(className => /^beautiful-timeline-item--educations__\d+$/.test(className));
      if (!school || !/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) return notReady();
      return {
        ...notReady(),
        repairDegree: { cardClass: cardClass, school: school, start: startDate, end: endDate }
      }
    }
    let tiles = Array.from(educationBlocks[0].querySelectorAll(".apply-flow-profile-item-tile")).filter(isVisible);
    if (!tiles.length || tiles.length > 50) return notReady();
    let tileRows = [];
    for (let tile of tiles) {
      let tileViewModel;
      for (let koKey of Object.keys(tile).filter(key => key.startsWith("__ko__"))) {
        let koData = Object.getOwnPropertyDescriptor(tile, koKey)?.value;
        for (let descriptor of Object.values(Object.getOwnPropertyDescriptors(koData || {}))) {
          let bindingData = descriptor.value?.context?.$data;
          bindingData && "elements" in bindingData && "isTileInvalid" in bindingData && (tileViewModel = bindingData)
        }
      }
      if (!tileViewModel || false !== unwrap(tileViewModel.isActive)) return notReady();
      let elements = unwrap(tileViewModel.elements);
      if (!Array.isArray(elements) || elements.length > 200) return notReady();
      let majorElements = elements.filter(element => "major" === unwrap(element.name)),
        isMajorRepairTile = true === unwrap(tileViewModel.isTileInvalid)
          && /^tile-\d+$/.test(tile.id || "")
          && 1 === majorElements.length
          && "Major" === unwrap(majorElements[0].label)
          && false === unwrap(majorElements[0].isHidden)
          && true === unwrap(majorElements[0].isRequired)
          && false === unwrap(majorElements[0].isValid)
          && !unwrap(majorElements[0].value)
          && !unwrap(majorElements[0].valueLabel)
          && elements.every(element => element === majorElements[0] || true === unwrap(element.isValid));
      if (false !== unwrap(tileViewModel.isTileInvalid) && !isMajorRepairTile) return notReady();
      let fields = {};
      for (let element of elements) {
        if (["sectionId", "educationId"].includes(unwrap(element.name)) || isMajorRepairTile && element === majorElements[0]) continue;
        let label = unwrap(element.label), value = unwrap(element.value);
        if (true === unwrap(element.isRequired) && (true !== unwrap(element.isValid) || null == value || "" === String(value).trim())) return notReady();
        if (true === unwrap(element.isHidden) || "string" != typeof label || !label || null == value || "" === value) continue;
        let valueLabel = unwrap(element.valueLabel),
          optionsKeys = unwrap(element.optionsKeys);
        if (optionsKeys
          && !("string" == typeof valueLabel && valueLabel.trim())
          && !(optionsKeys.value === optionsKeys.label && "string" == typeof value && value.trim()))
          return notReady();
        let displayValue = "string" == typeof valueLabel && valueLabel.trim() ? valueLabel : String(value);
        if (displayValue.length > 4e3 || label.length > 200 || fields[label] && fields[label] !== displayValue) return notReady();
        fields[label] = displayValue
      }
      let hasValidField = label => {
          let matches = elements.filter(element => true !== unwrap(element.isHidden) && unwrap(element.label) === label);
          return 1 === matches.length && true === unwrap(matches[0].isValid) && !!fields[label]?.trim()
        },
        majorLabels = ["Major", "Area of Study"].filter(label => !!fields[label]?.trim()),
        majorLabel = 1 === majorLabels.length && hasValidField(majorLabels[0]) ? majorLabels[0] : null,
        cityElements = elements.filter(element => "City" === unwrap(element.label)),
        isCityOmitted = !fields.City
          && cityElements.every(cityElement => true === unwrap(cityElement.isHidden) && (null == unwrap(cityElement.value) || "" === unwrap(cityElement.value))),
        countryElements = elements.filter(element => "Country" === unwrap(element.label)),
        isCountryOmitted = isCityOmitted
          && !fields.Country
          && countryElements.length > 0
          && countryElements.every(countryElement => true === unwrap(countryElement.isHidden)
            && (null == unwrap(countryElement.value) || "" === unwrap(countryElement.value))),
        schoolLabels = ["School", "School Name"].filter(label => !!fields[label]?.trim()),
        hasInstitutionLabels = [
            ["educationalEstablishment", "Educational Institution"],
            ["contentItemId", "Education Level"],
            ["countryCode", "Country/Region"],
            ["major", "Area of Study"],
            ["city", "City"]
          ].every(([name, label]) => {
            let matches = elements.filter(element => unwrap(element.name) === name);
            return 1 === matches.length && true !== unwrap(matches[0].isHidden) && unwrap(matches[0].label) === label && hasValidField(label)
          })
          && !["School", "School Name", "Degree", "Country", "Major"].some(label => fields[label]?.trim()),
        hasIdentityFields = hasInstitutionLabels
          || 1 === schoolLabels.length
            && hasValidField(schoolLabels[0])
            && hasValidField("Degree")
            && (hasValidField("Country") || isCountryOmitted)
            && !!majorLabel
            && (hasValidField("City") || isCityOmitted),
        dateElements = elements.filter(element => /date|year/i.test(`${unwrap(element.name) || ""} ${unwrap(element.label) || ""} ${unwrap(element.type) || ""}`));
      if (isMajorRepairTile) {
        let expectedLabels = ["School", "Degree", "Country", "City", "Graduated"];
        if (repairMajor
          || Object.keys(fields).length !== expectedLabels.length
          || !expectedLabels.every(hasValidField)
          || "Y" !== fields.Graduated
          || !dateElements.length
          || !dateElements.every(dateElement => (true === unwrap(dateElement.isHidden)
              || "projectedCompletionDate" === unwrap(dateElement.name)
                && false === unwrap(dateElement.isRequired)
                && true === unwrap(dateElement.isValid))
            && !unwrap(dateElement.value)))
          return notReady();
        repairMajor = { cardId: tile.id, fields: fields };
        continue
      }
      let hasEndDateOnlyFields = [
          ["educationalEstablishment", "School"],
          ["contentItemId", "Degree"],
          ["areaOfStudy", "Area of Study"],
          ["endDate", "End Date"]
        ].every(([name, label]) => {
          let matches = elements.filter(element => unwrap(element.name) === name);
          return 1 === matches.length && true !== unwrap(matches[0].isHidden) && unwrap(matches[0].label) === label && hasValidField(label)
        }),
        startDateElements = elements.filter(element => "startDate" === unwrap(element.name)),
        isEndDateOnlySchema = hasEndDateOnlyFields
          && 1 === startDateElements.length
          && "Start Date" === unwrap(startDateElements[0].label)
          && /^\d{4}-\d{2}-\d{2}$/.test(fields["End Date"] || "")
          && dateElements.every(dateElement => "endDate" === unwrap(dateElement.name)
            || true === unwrap(dateElement.isHidden) && (null == unwrap(dateElement.value) || "" === unwrap(dateElement.value))),
        graduatedFlagElements = elements.filter(element => "graduatedFlag" === unwrap(element.name)),
        isOptionalProjectedCompletion = element => "projectedCompletionDate" === unwrap(element.name)
          && "Projected Completion Date" === unwrap(element.label)
          && true !== unwrap(element.isRequired)
          && true === unwrap(element.isValid)
          && 1 === graduatedFlagElements.length
          && true !== unwrap(graduatedFlagElements[0].isHidden)
          && true === unwrap(graduatedFlagElements[0].isValid)
          && "Y" === unwrap(graduatedFlagElements[0].value),
        isUndatedSchema = hasIdentityFields
          && dateElements.every(dateElement => (true === unwrap(dateElement.isHidden) || isOptionalProjectedCompletion(dateElement))
            && (null == unwrap(dateElement.value) || "" === unwrap(dateElement.value))),
        majorMatches = elements.filter(element => "major" === unwrap(element.name)),
        majorElement = 1 === majorMatches.length ? majorMatches[0] : undefined,
        majorOptionsKeys = unwrap(majorElement?.optionsKeys),
        majorOptions = unwrap(majorElement?.options),
        matchingMajorOptions = Array.isArray(majorOptions) && majorOptions.length <= 1e4
          ? majorOptions.filter(option => unwrap(option?.lookupCode) === unwrap(majorElement?.value))
          : [],
        isMajorNotInList = isUndatedSchema
          && "NOT IN LIST" === fields.Major
          && "Major" === unwrap(majorElement?.label)
          && false === unwrap(majorElement?.isHidden)
          && true === unwrap(majorElement?.isValid)
          && "cx-search-form-element" === unwrap(majorElement?.component)
          && majorOptionsKeys?.value === "lookupCode"
          && majorOptionsKeys?.label === "meaning"
          && "string" == typeof unwrap(majorElement?.value)
          && !!unwrap(majorElement?.value)
          && 1 === matchingMajorOptions.length
          && "NOT IN LIST" === unwrap(matchingMajorOptions[0].meaning),
        dateAcquiredElements = dateElements.filter(dateElement => "dateAcquired" === unwrap(dateElement.name)
          && "Date Acquired" === unwrap(dateElement.label)
          && true !== unwrap(dateElement.isHidden)),
        isAcquiredDateSchema = ["School", "Degree", "Major", "Country", "City", "Date Acquired"].every(hasValidField)
          && "Major" === majorLabel
          && 1 === dateAcquiredElements.length
          && /^\d{4}-\d{2}-\d{2}$/.test(fields["Date Acquired"] || "")
          && dateElements.every(dateElement => dateElement === dateAcquiredElements[0]
            || true === unwrap(dateElement.isHidden) && (null == unwrap(dateElement.value) || "" === unwrap(dateElement.value))),
        qualificationSubjectSpecs = [["degreeName", "Qualification"], ["major", "Subject"]],
        isQualificationSubjectSchema = qualificationSubjectSpecs.every(([name, label]) => {
            let matches = elements.filter(element => unwrap(element.name) === name);
            return 1 === matches.length && true !== unwrap(matches[0].isHidden) && unwrap(matches[0].label) === label && hasValidField(label)
          })
          && 2 === Object.keys(fields).length
          && elements.every(element => ["sectionId", "educationId", "degreeName", "major"].includes(unwrap(element.name))
            || true === unwrap(element.isHidden) && (null == unwrap(element.value) || "" === unwrap(element.value))),
        isSchoolDisciplineLevelSchema = 3 === Object.keys(fields).length
          && [
            ["contentItemId", "Degree"],
            ["educationalEstablishmentId", "School"],
            ["educationLevel", "Education Level"]
          ].every(([name, label]) => {
            let matches = elements.filter(element => unwrap(element.name) === name);
            return 1 === matches.length && unwrap(matches[0].label) === label && true !== unwrap(matches[0].isHidden) && hasValidField(label)
          })
          && elements.every(element => {
            let elementName = unwrap(element.name),
              elementValue = unwrap(element.value);
            return !!["sectionId", "educationId", "contentItemId", "educationalEstablishmentId", "educationLevel"].includes(elementName)
              || true === unwrap(element.isHidden)
                && ("educationalEstablishment" === elementName
                  ? "School" === unwrap(element.label) && true === unwrap(element.isValid) && elementValue === fields.School
                  : null == elementValue || "" === elementValue)
          }),
        isDegreeStudySchema = hasDegreeStudyElements(elements)
          && 2 === Object.keys(fields).length
          && hasValidField("Degree")
          && hasValidField("Area of Study"),
        degreeElement = isDegreeStudySchema ? elements.find(element => "contentItemId" === unwrap(element.name)) : undefined,
        degreeOptions = unwrap(degreeElement?.options),
        degreeOptionsKeys = unwrap(degreeElement?.optionsKeys),
        degreeOptionLabels = Array.isArray(degreeOptions) && "string" == typeof degreeOptionsKeys?.label
          ? degreeOptions.map(option => unwrap(option[degreeOptionsKeys.label]))
          : [],
        degreeStudyOptions = degreeOptionLabels.length > 0
          && degreeOptionLabels.length <= 200
          && degreeOptionLabels.every(optionLabel => "string" == typeof optionLabel && !!optionLabel.trim())
          && new Set(degreeOptionLabels).size === degreeOptionLabels.length
          ? degreeOptionLabels
          : undefined,
        schoolElements = elements.filter(element => "educationalEstablishment" === unwrap(element.name)),
        isMissingSchoolFlatCard = /^tile-\d+$/.test(tile.id || "")
          && 1 === schoolElements.length
          && "School" === unwrap(schoolElements[0].label)
          && true !== unwrap(schoolElements[0].isHidden)
          && true === unwrap(schoolElements[0].isValid)
          && true !== unwrap(schoolElements[0].isRequired)
          && !unwrap(schoolElements[0].value)
          && !fields.School
          && !fields["School Name"]
          && ["Degree", "Country", "City"].every(hasValidField)
          && dateElements.length > 0
          && dateElements.every(dateElement => true === unwrap(dateElement.isHidden) && (null == unwrap(dateElement.value) || "" === unwrap(dateElement.value)))
          && elements.filter(element => "educationalEstablishmentId" === unwrap(element.name))
            .every(schoolIdElement => true === unwrap(schoolIdElement.isHidden)
              && (null == unwrap(schoolIdElement.value) || "" === unwrap(schoolIdElement.value))),
        isInstitutionOnlyCard = /^tile-\d+$/.test(tile.id || "")
          && [
            ["contentItemId", "Degree", "cx-select-form-element"],
            ["major", "Major", "cx-select-form-element"],
            ["educationalEstablishment", "Education Institution", "cx-autosuggest-form-element"]
          ].every(([name, label, component]) => {
            let matches = elements.filter(element => unwrap(element.name) === name);
            return 1 === matches.length
              && unwrap(matches[0].label) === label
              && unwrap(matches[0].component) === component
              && true !== unwrap(matches[0].isHidden)
              && true === unwrap(matches[0].isValid)
              && ("contentItemId" === name ? hasValidField(label) : true !== unwrap(matches[0].isRequired))
          })
          && ["startDate", "endDate", "countryCode", "city", "educationalEstablishmentId"].every(requiredName => 1 === elements.filter(element => unwrap(element.name) === requiredName).length)
          && new Set(elements.map(element => unwrap(element.name))).size === elements.length
          && elements.every(element => {
            let elementName = unwrap(element.name),
              elementValue = unwrap(element.value);
            return !!["sectionId", "educationId", "contentItemId", "major", "educationalEstablishment"].includes(elementName)
              || true === unwrap(element.isHidden)
                && ("educationalEstablishmentId" === elementName && null != elementValue && "" !== elementValue
                  ? !!fields["Education Institution"]
                  : null == elementValue || "" === elementValue)
          });
      tileRows.push({
        fields: fields,
        ...isInstitutionOnlyCard ? { institutionOnlyCardId: tile.id } : {},
        ...isMissingSchoolFlatCard ? { missingSchoolFlatCardId: tile.id } : {},
        ...isQualificationSubjectSchema ? { qualificationSubjectSchema: true } : {},
        ...isMajorNotInList ? { majorNotInList: true } : {},
        ...isEndDateOnlySchema ? { endDateOnlySchema: true } : {},
        ...isSchoolDisciplineLevelSchema ? { schoolDisciplineLevelSchema: true } : {},
        ...isDegreeStudySchema ? { degreeStudySchema: true } : {},
        ...degreeStudyOptions ? { degreeStudyOptions: degreeStudyOptions } : {},
        ...isAcquiredDateSchema ? { acquiredDateSchema: true } : {},
        ...isUndatedSchema
          ? {
            undatedSchema: true,
            ..."Major" !== majorLabel || isCityOmitted || isCountryOmitted
              ? {
                undatedIdentity: {
                  majorLabel: majorLabel,
                  ...hasInstitutionLabels ? { institutionLabels: true } : {},
                  ...isCityOmitted ? { cityOmitted: true } : {},
                  ...isCountryOmitted ? { countryOmitted: true } : {}
                }
              }
              : {}
          }
          : {}
      })
    }
    return repairMajor ? { ready: false, rows: tileRows, repairMajor: repairMajor } : { ready: true, rows: tileRows }
  } catch {
    return notReady()
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "readOracleSavedEducationInMainWorld",
    () => readOracleSavedEducationInMainWorld
  )
