export function readOracleSavedEducationInMainWorld() {
  const notReady = () => ({
    ready: false,
    rows: []
  });
  const unwrap = maybeObservable => typeof maybeObservable === "function" ? maybeObservable.peek?.() : maybeObservable;
  const isVisible = element => element.isConnected && element.getClientRects().length > 0 && getComputedStyle(element).visibility !== "hidden";
  const hasDegreeStudyElements = formElements => {
    if (!Array.isArray(formElements) || formElements.length < 12 || formElements.length > 200) return false;
    const elementNames = formElements.map(formElement => unwrap(formElement.name));
    return !elementNames.some(elementName => typeof elementName !== "string" || !elementName) && new Set(elementNames).size === elementNames.length && !![["contentItemId", "Degree", "cx-select-form-element"], ["areaOfStudy", "Area of Study", "text-form-element"]].every(([name, label, component]) => formElements.some(formElement => unwrap(formElement.name) === name && unwrap(formElement.label) === label && unwrap(formElement.component) === component && unwrap(formElement.isHidden) === false)) && !!["major", "educationalEstablishmentId", "educationalEstablishment", "startDate", "endDate", "educationLevel", "countryCode", "city", "dateAcquired", "yearAcquired"].every(requiredName => elementNames.includes(requiredName)) && formElements.every(formElement => {
      if (["sectionId", "educationId", "contentItemId", "areaOfStudy"].includes(unwrap(formElement.name))) return true;
      if (!("value" in formElement) || typeof formElement.value === "function" && typeof formElement.value.peek !== "function") return false;
      const elementValue = unwrap(formElement.value);
      return unwrap(formElement.isHidden) === true && (elementValue == null || elementValue === "" || Array.isArray(elementValue) && elementValue.length === 0);
    });
  };
  const getKnockoutContexts = node => Object.keys(node).filter(key => key.startsWith("__ko__")).flatMap(koKey => Object.values(Object.getOwnPropertyDescriptors(Object.getOwnPropertyDescriptor(node, koKey)?.value || {})).map(descriptor => descriptor.value?.context).filter(Boolean));
  try {
    let repairMajor;
    const educationBlocks = Array.from(document.querySelectorAll("apply-flow-block")).filter(block => {
      const headerText = block.querySelector(".apply-flow-block__header h2, .apply-flow-block__header h3")?.textContent?.trim() || "";
      return isVisible(block) && (/\beducation\b/i.test(headerText) || /^college\s*\/\s*university$/i.test(headerText));
    });
    if (educationBlocks.length !== 1) return notReady();
    const activeFormNodes = Array.from(educationBlocks[0].querySelectorAll(".profile-item-content--form")).filter(formNode => formNode.matches?.(".profile-item-content--form") && isVisible(formNode));
    if (activeFormNodes.length) {
      if (activeFormNodes.length !== 1) return notReady();
      const activeFormNode = activeFormNodes[0];
      const itemContainer = activeFormNode.closest(".profile-item-container");
      const visibleContainers = Array.from(educationBlocks[0].querySelectorAll(".profile-item-container")).filter(isVisible);
      if (!itemContainer || visibleContainers.length !== 1 || visibleContainers[0] !== itemContainer || !activeFormNode.closest(".standard-apply-flow-profile-item") || activeFormNode.closest('[hidden], [inert], [aria-hidden="true"], [aria-disabled="true"]')) return notReady();
      const profileItemViewModels = [...new Set(getKnockoutContexts(itemContainer).map(context => context.$component || context.$data).filter(viewModel => viewModel && "forms" in viewModel && "activeForm" in viewModel && "hasActiveForm" in viewModel))];
      if (profileItemViewModels.length !== 1) return notReady();
      const profileItemViewModel = profileItemViewModels[0];
      const activeForm = unwrap(profileItemViewModel.activeForm);
      const activeFormElements = unwrap(activeForm?.elements);
      if (unwrap(profileItemViewModel.isReady) !== true || unwrap(profileItemViewModel.hasActiveForm) !== true || !Array.isArray(unwrap(profileItemViewModel.forms)) || !hasDegreeStudyElements(activeFormElements)) return notReady();
      const degreeElement = activeFormElements.find(formElement => unwrap(formElement.name) === "contentItemId");
      const areaOfStudyElement = activeFormElements.find(formElement => unwrap(formElement.name) === "areaOfStudy");
      const visibleControls = Array.from(activeFormNode.querySelectorAll<any>("input, select, textarea, ul.cx-select-pills-container")).filter(isVisible);
      const areaOfStudyInputs = visibleControls.filter(control => control.matches('input[name="areaOfStudy"]') && control.type === "text");
      const degreePillLists = visibleControls.filter(control => control.matches('ul.cx-select-pills-container[role="list"], ul.cx-select-pills-container[role="radiogroup"]'));
      if (visibleControls.length !== 2 || areaOfStudyInputs.length !== 1 || degreePillLists.length !== 1 || areaOfStudyInputs[0].disabled || areaOfStudyInputs[0].readOnly || areaOfStudyInputs[0].id !== unwrap(areaOfStudyElement.id) || Array.from(document.querySelectorAll("[id]")).filter(node => node.id === areaOfStudyInputs[0].id).length !== 1) return notReady();
      const isBoundToFormElement = (startNode, formElement) => {
        for (let currentNode = startNode; currentNode && activeFormNode.contains(currentNode); currentNode = currentNode.parentElement) if (getKnockoutContexts(currentNode).some(context => [context.element, context.$data, context.$data?.element, context.$parent?.element, context.$component?.element].some(candidate => candidate === formElement))) return true;
        return false;
      };
      const getRowLabel = control => control.closest(".input-row")?.querySelector(".input-row__label")?.textContent?.replace(/\*/g, "").replace(/\s+/g, " ").trim();
      const degreeOptions = unwrap(degreeElement.options);
      const degreeOptionsKeys = unwrap(degreeElement.optionsKeys);
      const degreeOptionLabels = Array.isArray(degreeOptions) && typeof degreeOptionsKeys?.label === "string" ? degreeOptions.map(option => unwrap(option[degreeOptionsKeys.label])) : [];
      const pillLabels = Array.from(degreePillLists[0].querySelectorAll(".cx-select-pill-name")).filter(isVisible).map(pillName => pillName.textContent?.replace(/\s+/g, " ").trim());
      if (!isBoundToFormElement(areaOfStudyInputs[0], areaOfStudyElement) || !isBoundToFormElement(degreePillLists[0], degreeElement) || getRowLabel(areaOfStudyInputs[0]) !== "Area of Study" || getRowLabel(degreePillLists[0]) !== "Degree" || degreeOptionLabels.length === 0 || degreeOptionLabels.length > 200 || degreeOptionLabels.some(optionLabel => typeof optionLabel !== "string" || !optionLabel.trim()) || new Set(degreeOptionLabels).size !== degreeOptionLabels.length || pillLabels.length !== degreeOptionLabels.length || new Set(pillLabels).size !== pillLabels.length || degreeOptionLabels.some(optionLabel => !pillLabels.includes(optionLabel.replace(/\s+/g, " ").trim()))) return notReady();
      return {
        ready: false,
        rows: [],
        activeDegreeStudySchema: true
      };
    }
    const timelineItems = Array.from(educationBlocks[0].querySelectorAll(".beautiful-timeline-item")).filter(isVisible);
    if (timelineItems.length) {
      var timelineElement;
      const educationItems = timelineItems.filter(item => Array.from(item.classList).some(className => /^beautiful-timeline-item--educations__\d+$/.test(className)));
      if (!educationItems.length || educationItems.length > 50) return notReady();
      const timelines = Array.from(educationBlocks[0].querySelectorAll("beautiful-timeline"));
      if (timelines.length !== 1) return notReady();
      const timelineViewModels = (timelineElement = timelines[0], Object.keys(timelineElement).filter(key => key.startsWith("__ko__")).flatMap(koKey => Object.values(Object.getOwnPropertyDescriptors(Object.getOwnPropertyDescriptor(timelineElement, koKey)?.value || {})).map(descriptor => descriptor.value?.context).filter(Boolean))).map(context => context.$component || context.$data).filter(viewModel => viewModel?.educationViewModel);
      if (timelineViewModels.length !== 1) return notReady();
      const forms = unwrap(unwrap(timelineViewModels[0].educationViewModel)?.forms);
      if (!Array.isArray(forms) || forms.length !== educationItems.length) return notReady();
      const isBlank = value => value == null || value === "";
      const itemCardClasses = educationItems.map(item => Array.from(item.classList).filter(className => /^beautiful-timeline-item--educations__\d+$/.test(className)));
      if (educationItems.every(item => item.getAttribute("data-profile-item-invalid") === "true") && itemCardClasses.every(cardClasses => cardClasses.length === 1) && new Set(itemCardClasses.flat()).size === educationItems.length && forms.every(formObservable => {
        const form = unwrap(formObservable);
        const elements = unwrap(form?.elements);
        return form && unwrap(form.isActive) === false && unwrap(form.isValid) === false && unwrap(form.isTileInvalid) === true && unwrap(form.isValidationInProgress) === false && Array.isArray(elements) && elements.length > 0 && elements.length <= 200 && elements.every(element => (unwrap(element.name) === "sectionId" || isBlank(unwrap(element.value))) && isBlank(unwrap(element.valueLabel)));
      })) return {
        ...notReady(),
        emptyDraftClasses: itemCardClasses.flat()
      };
      if (educationItems.every(item => item.getAttribute("data-profile-item-invalid") !== "true")) {
        const rows = [];
        for (const formObservable of forms) {
          const form = unwrap(formObservable);
          const elements = unwrap(form?.elements);
          if (!form || unwrap(form.isActive) !== false || unwrap(form.isTileInvalid) !== false || unwrap(form.isValid) !== true || !Array.isArray(elements)) return notReady();
          const fields = {};
          for (const element of elements) {
            if (unwrap(element.isValid) !== true) return notReady();
            if (unwrap(element.isHidden) === true) continue;
            const label = unwrap(element.label);
            const value = unwrap(element.value);
            const optionsKeys = unwrap(element.optionsKeys);
            let valueLabel = unwrap(element.valueLabel);
            if (!(typeof valueLabel === "string" && valueLabel.trim()) && unwrap(element.name) === "educationLevel" && label === "Education Level" && unwrap(element.component) === "cx-search-form-element" && typeof value === "string" && optionsKeys?.value === "lookupCode" && optionsKeys?.label === "meaning") {
              const levelOptions = unwrap(element.options);
              const matchingOptions = Array.isArray(levelOptions) && levelOptions.length <= 2000 ? levelOptions.filter(option => unwrap(option?.lookupCode) === value) : [];
              if (matchingOptions.length === 1) {
                const meaning = unwrap(matchingOptions[0].meaning);
                if (typeof meaning === "string" && meaning.trim()) valueLabel = meaning;
              }
            }
            if (typeof label !== "string" || !label || value == null || value === "") continue;
            if (optionsKeys && !(typeof valueLabel === "string" && valueLabel.trim()) && !(optionsKeys.value === optionsKeys.label && typeof value === "string" && value.trim())) return notReady();
            const displayValue = typeof valueLabel === "string" && valueLabel.trim() ? valueLabel : String(value);
            if (displayValue.length > 4000 || label.length > 200 || fields[label] && fields[label] !== displayValue) return notReady();
            fields[label] = displayValue;
          }
          const hasVisibleField = (name, allowedLabels) => {
            const matches = elements.filter(element => unwrap(element.name) === name && unwrap(element.isHidden) !== true);
            return matches.length === 1 && allowedLabels.includes(unwrap(matches[0].label)) && unwrap(matches[0].isValid) === true && !!fields[unwrap(matches[0].label)]?.trim();
          };
          const isHiddenAndEmpty = name => {
            const matches = elements.filter(element => unwrap(element.name) === name);
            return matches.length === 1 && unwrap(matches[0].isHidden) === true && (unwrap(matches[0].value) == null || unwrap(matches[0].value) === "");
          };
          const datedEducatorSpecs = [["contentItemId", "Degree", "cx-select-form-element"], ["major", "Major", "text-form-element"], ["startDate", "Start Date", "cx-datepicker-form-element"], ["endDate", "End Date", "cx-datepicker-form-element"], ["educator", "Educator", "text-form-element"], ["completedAmount", "Completed Amount", "text-form-element"]];
          const isDatedEducatorSchema = elements.length <= 200 && new Set(elements.map(element => unwrap(element.name))).size === elements.length && datedEducatorSpecs.every(([specName, specLabel, specComponent]) => elements.some(element => unwrap(element.name) === specName && unwrap(element.label) === specLabel && unwrap(element.component) === specComponent && unwrap(element.isHidden) === false && (specName === "contentItemId" ? unwrap(element.isRequired) === true : unwrap(element.isRequired) !== true))) && ["Educator", "Degree", "Major"].every(fieldLabel => !!fields[fieldLabel]?.trim()) && ["Start Date", "End Date"].every(dateLabel => /^\d{4}-\d{2}-\d{2}$/.test(fields[dateLabel] || "")) && elements.every(element => {
            const elementName = unwrap(element.name);
            return !!(["sectionId", "educationId"].includes(elementName) || datedEducatorSpecs.some(([specName]) => specName === elementName)) || typeof elementName === "string" && !!elementName && unwrap(element.isHidden) === true && isBlank(unwrap(element.value)) && isBlank(unwrap(element.valueLabel));
          });
          const isUndatedSchema = hasVisibleField("educationalEstablishment", ["School", "School Name"]) && hasVisibleField("contentItemId", ["Degree"]) && hasVisibleField("major", ["Major"]) && ["startDate", "endDate", "countryCode", "city"].every(isHiddenAndEmpty) && elements.filter(element => /date|year/i.test(`${unwrap(element.name) || ""} ${unwrap(element.label) || ""} ${unwrap(element.type) || ""}`)).every(dateElement => unwrap(dateElement.isHidden) === true && (unwrap(dateElement.value) == null || unwrap(dateElement.value) === ""));
          const dateAcquiredElements = elements.filter(element => unwrap(element.name) === "dateAcquired");
          const isYearAcquiredSchema = hasVisibleField("educationalEstablishment", ["School"]) && hasVisibleField("contentItemId", ["Degree"]) && hasVisibleField("major", ["Major"]) && hasVisibleField("countryCode", ["Country"]) && hasVisibleField("yearAcquired", ["Year Acquired"]) && /^\d{4}$/.test(fields["Year Acquired"]) && ["startDate", "endDate", "city"].every(isHiddenAndEmpty) && dateAcquiredElements.length === 1 && isBlank(unwrap(dateAcquiredElements[0].value)) && unwrap(dateAcquiredElements[0].isRequired) !== true && unwrap(dateAcquiredElements[0].isValid) === true && elements.filter(element => /date|year/i.test(`${unwrap(element.name) || ""} ${unwrap(element.label) || ""}`)).every(dateElement => ["yearAcquired", "dateAcquired"].includes(unwrap(dateElement.name)) || unwrap(dateElement.isHidden) === true && isBlank(unwrap(dateElement.value))) && Object.keys(fields).every(fieldLabel => ["School", "Degree", "Major", "Country", "Year Acquired", "GPA", "Graduated"].includes(fieldLabel));
          const isSchoolOmittedDated = ["educationalEstablishmentId", "educationalEstablishment"].every(isHiddenAndEmpty) && elements.filter(element => /school|educator/i.test(`${unwrap(element.name) || ""} ${unwrap(element.label) || ""}`)).every(schoolElement => unwrap(schoolElement.isHidden) === true && isBlank(unwrap(schoolElement.value))) && hasVisibleField("contentItemId", ["Degree"]) && [["startDate", "Start Date"], ["endDate", "End Date"]].every(([dateName, dateLabel]) => hasVisibleField(dateName, [dateLabel]) && /^\d{4}-\d{2}-\d{2}$/.test(fields[dateLabel]));
          const schoolElements = elements.filter(element => unwrap(element.name) === "educationalEstablishment");
          const schoolIdElements = elements.filter(element => unwrap(element.name) === "educationalEstablishmentId");
          const modelId = unwrap(unwrap(form.model)?.id);
          const timelineCardClass = `beautiful-timeline-item--educations__${modelId}`;
          const isProgramStudySchema = hasVisibleField("contentItemId", ["Degree Type"]) && hasVisibleField("major", ["Program of Study"]) && schoolElements.length === 1 && schoolIdElements.length === 1 && unwrap(schoolElements[0].label) === "School" && unwrap(schoolElements[0].isHidden) !== true && unwrap(schoolElements[0].component) === "cx-autosuggest-form-element" && unwrap(schoolElements[0].isValid) === true && unwrap(schoolElements[0].isRequired) !== true && unwrap(schoolIdElements[0].isHidden) === true && ["startDate", "endDate", "countryCode", "city", "dateAcquired", "yearAcquired"].every(isHiddenAndEmpty) && elements.filter(element => /date|year/i.test(`${unwrap(element.name) || ""} ${unwrap(element.label) || ""}`)).every(dateElement => unwrap(dateElement.isHidden) === true && isBlank(unwrap(dateElement.value))) && Object.keys(fields).every(fieldLabel => ["Degree Type", "Program of Study", "School"].includes(fieldLabel));
          const isProgramStudyMissingSchool = isProgramStudySchema && isBlank(unwrap(schoolElements[0].value)) && isBlank(unwrap(schoolIdElements[0].value)) && unwrap(schoolElements[0].isDisabled) === false && unwrap(form.isDirty) === false && Number.isSafeInteger(modelId) && modelId >= 0 && educationItems.filter(item => Array.from(item.classList).includes(timelineCardClass)).length === 1;
          const isDatedMissingSchool = schoolElements.length === 1 && schoolIdElements.length === 1 && unwrap(schoolElements[0].component) === "cx-autosuggest-form-element" && unwrap(schoolElements[0].label) === "School" && unwrap(schoolElements[0].isHidden) !== true && unwrap(schoolElements[0].isDisabled) === false && isBlank(unwrap(schoolElements[0].value)) && unwrap(schoolIdElements[0].isHidden) === true && isBlank(unwrap(schoolIdElements[0].value)) && unwrap(form.isDirty) === false && Number.isSafeInteger(modelId) && modelId >= 0 && educationItems.filter(item => Array.from(item.classList).includes(timelineCardClass)).length === 1 && hasVisibleField("contentItemId", ["Degree"]) && hasVisibleField("major", ["Major"]) && ["Start Date", "End Date"].every(dateLabel => /^\d{4}-\d{2}-\d{2}$/.test(fields[dateLabel] || ""));
          rows.push({
            fields,
            ...(isDatedEducatorSchema ? {
              datedEducatorSchema: true
            } : {}),
            ...(isYearAcquiredSchema ? {
              yearAcquiredSchema: true
            } : {}),
            ...(isProgramStudySchema ? {
              programStudySchema: true
            } : {}),
            ...(isDatedMissingSchool || isProgramStudyMissingSchool ? {
              missingSchoolCardClass: timelineCardClass
            } : {}),
            ...(isUndatedSchema ? {
              undatedSchema: true,
              undatedIdentity: {
                majorLabel: "Major",
                cityOmitted: true,
                countryOmitted: true
              }
            } : {}),
            ...(isSchoolOmittedDated ? {
              datedIdentity: {
                schoolOmitted: true
              }
            } : {})
          });
        }
        return {
          ready: true,
          rows
        };
      }
      if (educationItems.length !== 1 || educationItems[0].getAttribute("data-profile-item-invalid") !== "true") return notReady();
      const invalidForm = unwrap(forms[0]);
      const invalidFormElements = unwrap(invalidForm?.elements);
      if (!invalidForm || unwrap(invalidForm.isActive) !== false || unwrap(invalidForm.isTileInvalid) !== true || unwrap(invalidForm.isValidationInProgress) !== false || !Array.isArray(invalidFormElements)) return notReady();
      const invalidElements = invalidFormElements.filter(element => unwrap(element.isValid) !== true);
      if (invalidElements.length !== 1 || unwrap(invalidElements[0].name) !== "contentItemId" || unwrap(invalidElements[0].label) !== "Degree" || unwrap(invalidElements[0].isRequired) !== true || unwrap(invalidElements[0].value)) return notReady();
      const getStringValue = name => {
        const matches = invalidFormElements.filter(element => unwrap(element.name) === name);
        const value = matches.length === 1 && unwrap(matches[0].value);
        return typeof value === "string" ? value : "";
      };
      const school = getStringValue("educationalEstablishment");
      const startDate = getStringValue("startDate");
      const endDate = getStringValue("endDate");
      const cardClass = Array.from(educationItems[0].classList).find(className => /^beautiful-timeline-item--educations__\d+$/.test(className));
      if (!school || !/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) return notReady();
      return {
        ...notReady(),
        repairDegree: {
          cardClass,
          school,
          start: startDate,
          end: endDate
        }
      };
    }
    const tiles = Array.from(educationBlocks[0].querySelectorAll(".apply-flow-profile-item-tile")).filter(isVisible);
    if (!tiles.length || tiles.length > 50) return notReady();
    const tileRows = [];
    for (const tile of tiles) {
      let tileViewModel;
      for (const koKey of Object.keys(tile).filter(key => key.startsWith("__ko__"))) {
        const koData = Object.getOwnPropertyDescriptor(tile, koKey)?.value;
        for (const descriptor of Object.values(Object.getOwnPropertyDescriptors(koData || {}))) {
          const bindingData = descriptor.value?.context?.$data;
          if (bindingData && "elements" in bindingData && "isTileInvalid" in bindingData) tileViewModel = bindingData;
        }
      }
      if (!tileViewModel || unwrap(tileViewModel.isActive) !== false) return notReady();
      const elements = unwrap(tileViewModel.elements);
      if (!Array.isArray(elements) || elements.length > 200) return notReady();
      const majorElements = elements.filter(element => unwrap(element.name) === "major");
      const isMajorRepairTile = unwrap(tileViewModel.isTileInvalid) === true && /^tile-\d+$/.test(tile.id || "") && majorElements.length === 1 && unwrap(majorElements[0].label) === "Major" && unwrap(majorElements[0].isHidden) === false && unwrap(majorElements[0].isRequired) === true && unwrap(majorElements[0].isValid) === false && !unwrap(majorElements[0].value) && !unwrap(majorElements[0].valueLabel) && elements.every(element => element === majorElements[0] || unwrap(element.isValid) === true);
      if (unwrap(tileViewModel.isTileInvalid) !== false && !isMajorRepairTile) return notReady();
      const fields: Record<string, any> = {};
      for (const element of elements) {
        if (["sectionId", "educationId"].includes(unwrap(element.name)) || isMajorRepairTile && element === majorElements[0]) continue;
        const label = unwrap(element.label);
        const value = unwrap(element.value);
        if (unwrap(element.isRequired) === true && (unwrap(element.isValid) !== true || value == null || String(value).trim() === "")) return notReady();
        if (unwrap(element.isHidden) === true || typeof label !== "string" || !label || value == null || value === "") continue;
        const valueLabel = unwrap(element.valueLabel);
        const optionsKeys = unwrap(element.optionsKeys);
        if (optionsKeys && !(typeof valueLabel === "string" && valueLabel.trim()) && !(optionsKeys.value === optionsKeys.label && typeof value === "string" && value.trim())) return notReady();
        const displayValue = typeof valueLabel === "string" && valueLabel.trim() ? valueLabel : String(value);
        if (displayValue.length > 4000 || label.length > 200 || fields[label] && fields[label] !== displayValue) return notReady();
        fields[label] = displayValue;
      }
      const hasValidField = label => {
        const matches = elements.filter(element => unwrap(element.isHidden) !== true && unwrap(element.label) === label);
        return matches.length === 1 && unwrap(matches[0].isValid) === true && !!fields[label]?.trim();
      };
      const majorLabels = ["Major", "Area of Study"].filter(label => !!fields[label]?.trim());
      const majorLabel = majorLabels.length === 1 && hasValidField(majorLabels[0]) ? majorLabels[0] : null;
      const cityElements = elements.filter(element => unwrap(element.label) === "City");
      const isCityOmitted = !fields.City && cityElements.every(cityElement => unwrap(cityElement.isHidden) === true && (unwrap(cityElement.value) == null || unwrap(cityElement.value) === ""));
      const countryElements = elements.filter(element => unwrap(element.label) === "Country");
      const isCountryOmitted = isCityOmitted && !fields.Country && countryElements.length > 0 && countryElements.every(countryElement => unwrap(countryElement.isHidden) === true && (unwrap(countryElement.value) == null || unwrap(countryElement.value) === ""));
      const schoolLabels = ["School", "School Name"].filter(label => !!fields[label]?.trim());
      const hasInstitutionLabels = [["educationalEstablishment", "Educational Institution"], ["contentItemId", "Education Level"], ["countryCode", "Country/Region"], ["major", "Area of Study"], ["city", "City"]].every(([name, label]) => {
        const matches = elements.filter(element => unwrap(element.name) === name);
        return matches.length === 1 && unwrap(matches[0].isHidden) !== true && unwrap(matches[0].label) === label && hasValidField(label);
      }) && !["School", "School Name", "Degree", "Country", "Major"].some(label => fields[label]?.trim());
      const hasIdentityFields = hasInstitutionLabels || schoolLabels.length === 1 && hasValidField(schoolLabels[0]) && hasValidField("Degree") && (hasValidField("Country") || isCountryOmitted) && !!majorLabel && (hasValidField("City") || isCityOmitted);
      const dateElements = elements.filter(element => /date|year/i.test(`${unwrap(element.name) || ""} ${unwrap(element.label) || ""} ${unwrap(element.type) || ""}`));
      if (isMajorRepairTile) {
        const expectedLabels = ["School", "Degree", "Country", "City", "Graduated"];
        if (repairMajor || Object.keys(fields).length !== expectedLabels.length || !expectedLabels.every(hasValidField) || fields.Graduated !== "Y" || !dateElements.length || !dateElements.every(dateElement => (unwrap(dateElement.isHidden) === true || unwrap(dateElement.name) === "projectedCompletionDate" && unwrap(dateElement.isRequired) === false && unwrap(dateElement.isValid) === true) && !unwrap(dateElement.value))) return notReady();
        repairMajor = {
          cardId: tile.id,
          fields
        };
        continue;
      }
      const hasEndDateOnlyFields = [["educationalEstablishment", "School"], ["contentItemId", "Degree"], ["areaOfStudy", "Area of Study"], ["endDate", "End Date"]].every(([name, label]) => {
        const matches = elements.filter(element => unwrap(element.name) === name);
        return matches.length === 1 && unwrap(matches[0].isHidden) !== true && unwrap(matches[0].label) === label && hasValidField(label);
      });
      const startDateElements = elements.filter(element => unwrap(element.name) === "startDate");
      const isEndDateOnlySchema = hasEndDateOnlyFields && startDateElements.length === 1 && unwrap(startDateElements[0].label) === "Start Date" && /^\d{4}-\d{2}-\d{2}$/.test(fields["End Date"] || "") && dateElements.every(dateElement => unwrap(dateElement.name) === "endDate" || unwrap(dateElement.isHidden) === true && (unwrap(dateElement.value) == null || unwrap(dateElement.value) === ""));
      const graduatedFlagElements = elements.filter(element => unwrap(element.name) === "graduatedFlag");
      const isOptionalProjectedCompletion = element => unwrap(element.name) === "projectedCompletionDate" && unwrap(element.label) === "Projected Completion Date" && unwrap(element.isRequired) !== true && unwrap(element.isValid) === true && graduatedFlagElements.length === 1 && unwrap(graduatedFlagElements[0].isHidden) !== true && unwrap(graduatedFlagElements[0].isValid) === true && unwrap(graduatedFlagElements[0].value) === "Y";
      const isUndatedSchema = hasIdentityFields && dateElements.every(dateElement => (unwrap(dateElement.isHidden) === true || isOptionalProjectedCompletion(dateElement)) && (unwrap(dateElement.value) == null || unwrap(dateElement.value) === ""));
      const majorMatches = elements.filter(element => unwrap(element.name) === "major");
      const majorElement = majorMatches.length === 1 ? majorMatches[0] : undefined;
      const majorOptionsKeys = unwrap(majorElement?.optionsKeys);
      const majorOptions = unwrap(majorElement?.options);
      const matchingMajorOptions = Array.isArray(majorOptions) && majorOptions.length <= 10000 ? majorOptions.filter(option => unwrap(option?.lookupCode) === unwrap(majorElement?.value)) : [];
      const isMajorNotInList = isUndatedSchema && fields.Major === "NOT IN LIST" && unwrap(majorElement?.label) === "Major" && unwrap(majorElement?.isHidden) === false && unwrap(majorElement?.isValid) === true && unwrap(majorElement?.component) === "cx-search-form-element" && majorOptionsKeys?.value === "lookupCode" && majorOptionsKeys?.label === "meaning" && typeof unwrap(majorElement?.value) === "string" && !!unwrap(majorElement?.value) && matchingMajorOptions.length === 1 && unwrap(matchingMajorOptions[0].meaning) === "NOT IN LIST";
      const dateAcquiredElements = dateElements.filter(dateElement => unwrap(dateElement.name) === "dateAcquired" && unwrap(dateElement.label) === "Date Acquired" && unwrap(dateElement.isHidden) !== true);
      const isAcquiredDateSchema = ["School", "Degree", "Major", "Country", "City", "Date Acquired"].every(hasValidField) && majorLabel === "Major" && dateAcquiredElements.length === 1 && /^\d{4}-\d{2}-\d{2}$/.test(fields["Date Acquired"] || "") && dateElements.every(dateElement => dateElement === dateAcquiredElements[0] || unwrap(dateElement.isHidden) === true && (unwrap(dateElement.value) == null || unwrap(dateElement.value) === ""));
      const qualificationSubjectSpecs = [["degreeName", "Qualification"], ["major", "Subject"]];
      const isQualificationSubjectSchema = qualificationSubjectSpecs.every(([name, label]) => {
        const matches = elements.filter(element => unwrap(element.name) === name);
        return matches.length === 1 && unwrap(matches[0].isHidden) !== true && unwrap(matches[0].label) === label && hasValidField(label);
      }) && Object.keys(fields).length === 2 && elements.every(element => ["sectionId", "educationId", "degreeName", "major"].includes(unwrap(element.name)) || unwrap(element.isHidden) === true && (unwrap(element.value) == null || unwrap(element.value) === ""));
      const isSchoolDisciplineLevelSchema = Object.keys(fields).length === 3 && [["contentItemId", "Degree"], ["educationalEstablishmentId", "School"], ["educationLevel", "Education Level"]].every(([name, label]) => {
        const matches = elements.filter(element => unwrap(element.name) === name);
        return matches.length === 1 && unwrap(matches[0].label) === label && unwrap(matches[0].isHidden) !== true && hasValidField(label);
      }) && elements.every(element => {
        const elementName = unwrap(element.name);
        const elementValue = unwrap(element.value);
        return !!["sectionId", "educationId", "contentItemId", "educationalEstablishmentId", "educationLevel"].includes(elementName) || unwrap(element.isHidden) === true && (elementName === "educationalEstablishment" ? unwrap(element.label) === "School" && unwrap(element.isValid) === true && elementValue === fields.School : elementValue == null || elementValue === "");
      });
      const isDegreeStudySchema = hasDegreeStudyElements(elements) && Object.keys(fields).length === 2 && hasValidField("Degree") && hasValidField("Area of Study");
      const degreeElement = isDegreeStudySchema ? elements.find(element => unwrap(element.name) === "contentItemId") : undefined;
      const degreeOptions = unwrap(degreeElement?.options);
      const degreeOptionsKeys = unwrap(degreeElement?.optionsKeys);
      const degreeOptionLabels = Array.isArray(degreeOptions) && typeof degreeOptionsKeys?.label === "string" ? degreeOptions.map(option => unwrap(option[degreeOptionsKeys.label])) : [];
      const degreeStudyOptions = degreeOptionLabels.length > 0 && degreeOptionLabels.length <= 200 && degreeOptionLabels.every(optionLabel => typeof optionLabel === "string" && !!optionLabel.trim()) && new Set(degreeOptionLabels).size === degreeOptionLabels.length ? degreeOptionLabels : undefined;
      const schoolElements = elements.filter(element => unwrap(element.name) === "educationalEstablishment");
      const isMissingSchoolFlatCard = /^tile-\d+$/.test(tile.id || "") && schoolElements.length === 1 && unwrap(schoolElements[0].label) === "School" && unwrap(schoolElements[0].isHidden) !== true && unwrap(schoolElements[0].isValid) === true && unwrap(schoolElements[0].isRequired) !== true && !unwrap(schoolElements[0].value) && !fields.School && !fields["School Name"] && ["Degree", "Country", "City"].every(hasValidField) && dateElements.length > 0 && dateElements.every(dateElement => unwrap(dateElement.isHidden) === true && (unwrap(dateElement.value) == null || unwrap(dateElement.value) === "")) && elements.filter(element => unwrap(element.name) === "educationalEstablishmentId").every(schoolIdElement => unwrap(schoolIdElement.isHidden) === true && (unwrap(schoolIdElement.value) == null || unwrap(schoolIdElement.value) === ""));
      const isInstitutionOnlyCard = /^tile-\d+$/.test(tile.id || "") && [["contentItemId", "Degree", "cx-select-form-element"], ["major", "Major", "cx-select-form-element"], ["educationalEstablishment", "Education Institution", "cx-autosuggest-form-element"]].every(([name, label, component]) => {
        const matches = elements.filter(element => unwrap(element.name) === name);
        return matches.length === 1 && unwrap(matches[0].label) === label && unwrap(matches[0].component) === component && unwrap(matches[0].isHidden) !== true && unwrap(matches[0].isValid) === true && (name === "contentItemId" ? hasValidField(label) : unwrap(matches[0].isRequired) !== true);
      }) && ["startDate", "endDate", "countryCode", "city", "educationalEstablishmentId"].every(requiredName => elements.filter(element => unwrap(element.name) === requiredName).length === 1) && new Set(elements.map(element => unwrap(element.name))).size === elements.length && elements.every(element => {
        const elementName = unwrap(element.name);
        const elementValue = unwrap(element.value);
        return !!["sectionId", "educationId", "contentItemId", "major", "educationalEstablishment"].includes(elementName) || unwrap(element.isHidden) === true && (elementName === "educationalEstablishmentId" && elementValue != null && elementValue !== "" ? !!fields["Education Institution"] : elementValue == null || elementValue === "");
      });
      tileRows.push({
        fields,
        ...(isInstitutionOnlyCard ? {
          institutionOnlyCardId: tile.id
        } : {}),
        ...(isMissingSchoolFlatCard ? {
          missingSchoolFlatCardId: tile.id
        } : {}),
        ...(isQualificationSubjectSchema ? {
          qualificationSubjectSchema: true
        } : {}),
        ...(isMajorNotInList ? {
          majorNotInList: true
        } : {}),
        ...(isEndDateOnlySchema ? {
          endDateOnlySchema: true
        } : {}),
        ...(isSchoolDisciplineLevelSchema ? {
          schoolDisciplineLevelSchema: true
        } : {}),
        ...(isDegreeStudySchema ? {
          degreeStudySchema: true
        } : {}),
        ...(degreeStudyOptions ? {
          degreeStudyOptions
        } : {}),
        ...(isAcquiredDateSchema ? {
          acquiredDateSchema: true
        } : {}),
        ...(isUndatedSchema ? {
          undatedSchema: true,
          ...(majorLabel !== "Major" || isCityOmitted || isCountryOmitted ? {
            undatedIdentity: {
              majorLabel,
              ...(hasInstitutionLabels ? {
                institutionLabels: true
              } : {}),
              ...(isCityOmitted ? {
                cityOmitted: true
              } : {}),
              ...(isCountryOmitted ? {
                countryOmitted: true
              } : {})
            }
          } : {})
        } : {})
      });
    }
    return repairMajor ? {
      ready: false,
      rows: tileRows,
      repairMajor
    } : {
      ready: true,
      rows: tileRows
    };
  } catch {
    return notReady();
  }
}
