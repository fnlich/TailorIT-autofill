var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(
    exports,
    "getAshbyEducationHistoryContainer",
    () => getAshbyEducationHistoryContainer
  ),
  parcelHelpers.export(exports, "getAshbyEducationRows", () => getAshbyEducationRows),
  parcelHelpers.export(exports, "getEducationRules", () => getEducationRules),
  parcelHelpers.export(exports, "getAshbyEducationSnapshot", () => getAshbyEducationSnapshot),
  parcelHelpers.export(exports, "getSelectedSelectValue", () => getSelectedSelectValue),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _fieldMetadata = require("~contents/sites/ashby/field-metadata"),
  _locationOperation = require("~contents/sites/ashby/location-operation"),
  _rulesContract = require("~contents/sites/ashby/rules-contract"),
  _delay = require("~utils/delay");
async function extractRules() {
  let rules = [],
    helpTextCache = createHelpTextCache(),
    extractEntryRules = async fieldEntries => {
      let helpTextsByEntry = fieldEntries.map(helpTextCache.read);
      for (let i = 0; i < fieldEntries.length; i++) {
        let rule = await extractFieldRuleWithHelp(fieldEntries[i], helpTextsByEntry[i]);
        rule && rules.push(rule)
      }
    };
  if ((0, _xpath.getFirstOrderedNodeSafe)((0, _rulesContract.skeleton).sectionHeaderProbeXp())) {
    let sectionContainers = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.skeleton).sectionContainerXp());
    for (let sectionContainer of sectionContainers)
      helpTextCache.capture((0, _xpath.getOrderedNodesSafe)(
        (0, _rulesContract.skeleton).fieldEntryScopedXp(),
        sectionContainer
      ));
    for (let sectionNode of sectionContainers) {
      let sectionTitleNodes = (0, _xpath.getOrderedNodesSafe)(
        (0, _rulesContract.skeleton).sectionTitleTextXp(),
        sectionNode
      );
      if (sectionTitleNodes) {
        sectionTitleNodes[0]?.textContent?.trim();
        let sectionFieldEntries = (0, _xpath.getOrderedNodesSafe)(
          (0, _rulesContract.skeleton).fieldEntryScopedXp(),
          sectionNode
        );
        await extractEntryRules(sectionFieldEntries)
      }
    }
  } else {
    let globalFieldEntries = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.skeleton).fieldEntryGlobalXp());
    helpTextCache.capture(globalFieldEntries),
      await extractEntryRules(globalFieldEntries)
  }
  let consentRule = extractCommunicationConsentRule();
  return consentRule
    && (console.info(
      "[Ashby][CommunicationConsent] extracted",
      { optionCount: consentRule.options.length, required: consentRule.required }
    ),
      rules.push(consentRule)),
    rules.push(...getEducationRules()),
    rules
}
function extractCommunicationConsentRule() {
  if ("undefined" == typeof document || "function" != typeof document.querySelector) return null;
  let consentContainer = document.querySelector(".ashby-application-form-texting-consent-description");
  if (!consentContainer) return null;
  let radioInputs = Array.from(consentContainer.querySelectorAll('input[type="radio"][name="communicationConsent"]'));
  if (radioInputs.length < 2)
    return console.warn(
      "[Ashby][CommunicationConsent] extraction skipped",
      { reason: "radio-options-missing", optionCount: radioInputs.length }
    ),
      null;
  let questionParagraph = consentContainer.querySelector("p"),
    questionLabel = normalizeWhitespace(questionParagraph?.textContent),
    optionLabels = radioInputs.map(getRadioOptionLabel);
  if (!questionLabel || optionLabels.some(optionLabel => !optionLabel))
    return console.warn("[Ashby][CommunicationConsent] extraction skipped", {
      reason: questionLabel ? "option-label-missing" : "question-label-missing",
      optionCount: radioInputs.length
    }),
      null;
  let isRequired = radioInputs.some(radio => radio.required || "true" === radio.getAttribute("aria-required"));
  return {
    type: _enums.FIELD_TYPE.SELECT,
    label: questionLabel,
    required: isRequired,
    options: optionLabels,
    $input: radioInputs[0],
    $label: questionParagraph ?? consentContainer,
    $radioParent: consentContainer
  }
}
function getRadioOptionLabel(radioInput) {
  return normalizeWhitespace(radioInput.closest("label")?.textContent)
}
function normalizeWhitespace(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim()
}
function resolveLabelText(labelElement, helpTexts) {
  let labelText = (labelElement?.textContent ?? "").trim().split("\n")[0].replace(
      (0, _rulesContract.classTokens).requiredMarkChar(),
      ""
    )
    .trim();
  return labelText || normalizeWhitespace(helpTexts.join(" "))
}
function getFieldLabelText(labelElement, fieldContainer = labelElement?.parentElement) {
  return resolveLabelText(labelElement, fieldContainer ? getVisibleHelpTexts(fieldContainer) : [])
}
function createHelpTextCache() {
  let helpByNode = new WeakMap,
    helpByKey = new Map,
    getEntryKey = node => {
      let fieldEntryId = node.closest?.("[data-field-entry-id]")?.getAttribute("data-field-entry-id");
      if (fieldEntryId) return`entry:${fieldEntryId}`;
      let fieldPath = node.closest?.("[data-field-path]")?.getAttribute("data-field-path");
      return fieldPath ? `path:${fieldPath}` : null
    };
  return {
    capture(fieldEntries) {
      for (let fieldEntry of fieldEntries) {
        if (helpByNode.has(fieldEntry)) continue;
        let helpTexts = getVisibleHelpTexts(fieldEntry);
        helpByNode.set(fieldEntry, helpTexts);
        let entryKey = getEntryKey(fieldEntry);
        entryKey && helpByKey.set(entryKey, helpByKey.has(entryKey) ? null : { node: fieldEntry, help: helpTexts })
      }
    },
    read(entryNode) {
      let cachedHelp = helpByNode.get(entryNode);
      if (cachedHelp) return cachedHelp;
      let lookupKey = getEntryKey(entryNode);
      return lookupKey && helpByKey.get(lookupKey)?.help || getVisibleHelpTexts(entryNode)
    }
  }
}
function getVisibleHelpTexts(fieldEntry) {
  return (0, _xpath.getOrderedNodesSafe)(
      (0, _rulesContract.skeleton).questionDescriptionXp(),
      fieldEntry
    )
    .filter(descriptionNode => descriptionNode.getClientRects().length > 0)
    .filter(visibleNode => {
      let computedStyle = getComputedStyle(visibleNode);
      return "hidden" !== computedStyle.visibility
        && "collapse" !== computedStyle.visibility
        && !visibleNode.closest('[hidden], [aria-hidden="true"]')
    })
    .map(helpNode => normalizeWhitespace(helpNode.innerText))
    .filter(Boolean)
}
async function extractFieldRuleWithHelp(fieldEntry, helpTexts) {
  let rule = await extractFieldRule(fieldEntry, helpTexts);
  if (!rule) return null;
  let description = [...new Set([rule.description, ...helpTexts].filter(Boolean))].join("\n");
  return description ? { ...rule, description: description } : rule
}
async function extractFieldRule(fieldEntry, helpTexts) {
  let labelElement = (0, _xpath.getFirstOrderedNodeSafe)(
    (0, _rulesContract.skeleton).questionTitleLabelXp(),
    fieldEntry
  );
  labelElement
    || (labelElement = (0, _xpath.getFirstOrderedNodeSafe)(
      (0, _rulesContract.skeleton).genericLabelXp(),
      fieldEntry
    ));
  let label = resolveLabelText(labelElement, helpTexts);
  if (!label || isEducationHistoryLabel(label)) return null;
  let labelClassAttr = (0, _xpath.getFirstOrderedNodeSafe)(
      (0, _rulesContract.skeleton).labelClassAttrXp(),
      fieldEntry
    ),
    isRequired = false;
  labelClassAttr
    && labelClassAttr.textContent.includes((0, _rulesContract.classTokens).required())
    && (isRequired = true);
  let comboboxInput = (0, _xpath.getFirstOrderedNodeSafe)(
    (0, _rulesContract.skeleton).comboboxInputXp(),
    fieldEntry
  );
  if (comboboxInput) {
    await (0, _fieldMetadata.annotateAshbyFieldType)(comboboxInput);
    let isGeoLocation = (0, _locationOperation.isAshbyGeoLocationRule)({ type: _enums.FIELD_TYPE.ASHBY_SEARCH, $input: comboboxInput }),
      comboboxOptions = await collectComboboxOptions(comboboxInput, fieldEntry, label, isGeoLocation),
      isLocation = isLocationLabel(label),
      isSchool = isSchoolLabel(label),
      exampleDescription = isLocation && comboboxOptions.length > 0 ? buildFormatExample(comboboxOptions) : "",
      ruleOptions = isLocation || isSchool ? [] : comboboxOptions;
    return {
      type: _enums.FIELD_TYPE.ASHBY_SEARCH,
      label: label,
      required: isRequired,
      options: ruleOptions,
      ...exampleDescription ? { description: exampleDescription } : {},
      $input: comboboxInput,
      $label: labelElement
    }
  }
  let textInput = null;
  for (let textInputXpath of (0, _rulesContract.skeleton).textInputXpChain())
    if (textInput = (0, _xpath.getFirstOrderedNodeSafe)(textInputXpath, fieldEntry)) break;
  if (textInput) {
    let inputDescription = getInputTypeDescription(textInput);
    return {
      type: _enums.FIELD_TYPE.TEXT,
      label: label,
      required: isRequired,
      ...inputDescription ? { description: inputDescription } : {},
      $input: textInput,
      $label: labelElement
    }
  }
  let locationInputContainer = (0, _xpath.getFirstOrderedNodeSafe)(
    (0, _rulesContract.skeleton).locationInputContainerXp(),
    fieldEntry
  );
  if (locationInputContainer) {
    let locationInput = (0, _xpath.getFirstOrderedNodeSafe)(
      (0, _rulesContract.skeleton).anyInputXp(),
      locationInputContainer
    );
    if (textInput && "list" == textInput.getAttribute("aria-autocomplete"))
      return {
        type: _enums.FIELD_TYPE.TEXT,
        label: label,
        required: isRequired,
        $input: locationInput,
        $label: labelElement
      }
  }
  let yesNoContainers = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.skeleton).yesnoContainerXp(), fieldEntry);
  if (yesNoContainers.length > 0) {
    let optionButtons = (0, _xpath.getOrderedNodesSafe)(
      (0, _rulesContract.skeleton).optionButtonTextXp(),
      fieldEntry
    );
    return {
      type: _enums.FIELD_TYPE.CHECKBOX,
      label: label,
      required: isRequired,
      $checkboxs: yesNoContainers,
      options: optionButtons.map(optionButton => optionButton.textContent.trim()),
      $input: yesNoContainers[0],
      $label: labelElement
    }
  }
  let optionContainer = (0, _xpath.getFirstOrderedNodeSafe)((0, _rulesContract.skeleton).fieldsetXp(), fieldEntry)
    || (0, _xpath.getFirstOrderedNodeSafe)(
      (0, _rulesContract.skeleton).optionContainerXp(),
      fieldEntry
    );
  if (optionContainer) {
    let optionLabelNodes = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.skeleton).optionLabelTextXp(), fieldEntry),
      checkboxInput = (0, _xpath.getFirstOrderedNodeSafe)(
        (0, _rulesContract.skeleton).checkboxInputXp(),
        fieldEntry
      );
    if (checkboxInput)
      return {
        label: label,
        $label: labelElement,
        required: isRequired,
        type: _enums.FIELD_TYPE.MULTI_SELECT,
        $input: checkboxInput,
        options: optionLabelNodes.map(checkboxLabelNode => checkboxLabelNode.textContent.trim())
      };
    {
      let radioInput = (0, _xpath.getFirstOrderedNodeSafe)(
        (0, _rulesContract.snapshotRead).radioInputXp(),
        optionContainer
      );
      return {
        type: _enums.FIELD_TYPE.SELECT,
        label: label,
        $label: labelElement,
        ...radioInput ? { $input: radioInput } : {},
        required: isRequired,
        options: optionLabelNodes.map(radioLabelNode => radioLabelNode.textContent.trim())
      }
    }
  }
  return null
}
function getAshbyEducationHistoryContainer(root = document) {
  let labels = Array.from(root.querySelectorAll("label")),
    historyLabel = labels.find(label => isEducationHistoryLabel(getLabelFirstLine(label)));
  return historyLabel?.closest(_rulesContract.educationSection.fieldEntryClosestCss()) || historyLabel?.parentElement
}
function getAshbyEducationRows(rootOrContainer = document) {
  let container = "undefined" != typeof Document && rootOrContainer instanceof Document
    ? getAshbyEducationHistoryContainer(rootOrContainer)
    : rootOrContainer;
  return container ? Array.from(container.querySelectorAll((0, _rulesContract.educationSection).rowCss())) : []
}
function getEducationRules() {
  let container = getAshbyEducationHistoryContainer();
  if (!container) return [];
  let rows = getAshbyEducationRows(container),
    rowContainers = rows.length > 0 ? rows : [container],
    isRequired = !!findLabelByText(container, _rulesContract.educationSection.historyLabel())?.className.includes(_rulesContract.classTokens.required());
  return rowContainers.map(row => {
      let children = getEducationRowRules(row);
      return 0 === children.length
        ? null
        : {
          type: _enums.FIELD_TYPE.EDUCATION,
          label: (0, _rulesContract.educationSection).historyLabel(),
          children: children,
          options: toEducationChildOptions(children),
          required: isRequired
        }
    })
    .filter(rule => null !== rule)
}
function getAshbyEducationSnapshot() {
  let container = getAshbyEducationHistoryContainer();
  if (!container) return [];
  let rows = getAshbyEducationRows(container),
    rowContainers = rows.length > 0 ? rows : [container];
  return rowContainers.map(row => {
      let rowValues = {};
      for (let childRule of getEducationRowRules(row)) {
        let input = childRule.$input;
        input
          && (input instanceof HTMLSelectElement
            ? rowValues[childRule.label] = getSelectedSelectValue(input)
            : rowValues[childRule.label] = input.value ?? "")
      }
      return rowValues
    })
    .filter(rowSnapshot => Object.keys(rowSnapshot).length > 0)
}
function getEducationRowRules(row) {
  let children = [],
    schoolRule = getEducationSchoolRule(row, (0, _rulesContract.educationSection).schoolLabel());
  schoolRule && children.push(schoolRule);
  let degreeRule = getEducationTextRule(row, (0, _rulesContract.educationSection).degreeLabel());
  degreeRule && children.push(degreeRule);
  let fieldOfStudyRule = null;
  for (let fieldOfStudyLabel of (0, _rulesContract.educationSection).fieldOfStudyLabels())
    if (fieldOfStudyRule = getEducationTextRule(row, fieldOfStudyLabel)) break;
  return fieldOfStudyRule && children.push(fieldOfStudyRule),
    children.push(...getEducationDateRules(row, (0, _rulesContract.educationSection).startDateLabel())),
    children.push(...getEducationDateRules(row, (0, _rulesContract.educationSection).endDateLabel())),
    children
}
function getEducationSchoolRule(row, labelText) {
  let labelElement = findLabelByText(row, labelText),
    fieldContainer = labelElement ? findLabelFieldContainer(labelElement, row) : null,
    comboboxInput = fieldContainer?.querySelector(_rulesContract.educationSection.comboboxInputCss());
  return labelElement && comboboxInput
    ? {
      type: _enums.FIELD_TYPE.ASHBY_SEARCH,
      label: labelText,
      required: isLabelRequired(labelElement),
      options: [],
      $input: comboboxInput,
      $label: labelElement
    }
    : null
}
function getEducationTextRule(row, labelText) {
  let labelElement = findLabelByText(row, labelText),
    fieldContainer = labelElement ? findLabelFieldContainer(labelElement, row) : null,
    textInput = fieldContainer?.querySelector(_rulesContract.educationSection.textInputCss());
  if (!labelElement || !textInput) return null;
  let inputDescription = getInputTypeDescription(textInput);
  return {
    type: _enums.FIELD_TYPE.TEXT,
    label: labelText,
    required: isLabelRequired(labelElement),
    ...inputDescription ? { description: inputDescription } : {},
    $input: textInput,
    $label: labelElement
  }
}
function getEducationDateRules(row, labelText) {
  let labelElement = findLabelByText(row, labelText);
  if (!labelElement) return [];
  let dateRules = [],
    controls = getControlsAfterLabel(row, labelElement),
    monthSelect = controls.find(monthCandidate => monthCandidate instanceof HTMLSelectElement && isMonthSelect(monthCandidate))
      ?? null,
    yearSelect = controls.find(yearCandidate => yearCandidate instanceof HTMLSelectElement && yearCandidate !== monthSelect && isYearSelect(yearCandidate))
      ?? null,
    yearInput = controls.find(inputCandidate => (inputCandidate instanceof HTMLInputElement || inputCandidate instanceof HTMLTextAreaElement)
        && !isMonthInput(inputCandidate))
      ?? null;
  if (yearSelect)
    dateRules.push({
      type: _enums.FIELD_TYPE.SELECT,
      label: `${labelText}${(0, _rulesContract.educationSection).yearLabelSuffix()}`,
      required: yearSelect.required,
      $input: yearSelect,
      $label: labelElement,
      options: getSelectOptionTexts(yearSelect)
    });
  else if (yearInput) {
    let inputDescription = getInputTypeDescription(yearInput);
    dateRules.push({
      type: _enums.FIELD_TYPE.TEXT,
      label: `${labelText}${(0, _rulesContract.educationSection).yearLabelSuffix()}`,
      required: yearInput.required,
      ...inputDescription ? { description: inputDescription } : {},
      $input: yearInput,
      $label: labelElement
    })
  }
  return monthSelect
    && dateRules.push({
      type: _enums.FIELD_TYPE.SELECT,
      label: `${labelText}${(0, _rulesContract.educationSection).monthLabelSuffix()}`,
      required: monthSelect.required,
      $input: monthSelect,
      $label: labelElement,
      options: getSelectOptionTexts(monthSelect)
    }),
    dateRules
}
function getControlsAfterLabel(row, labelElement) {
  let labels = Array.from(row.querySelectorAll("label")),
    labelIndex = labels.indexOf(labelElement),
    nextLabel = labelIndex >= 0
      ? labels.slice(labelIndex + 1)
          .find(candidateLabel => {
            let candidateText = getLabelFirstLine(candidateLabel);
            return candidateText && candidateText !== getLabelFirstLine(labelElement)
          })
        ?? null
      : null;
  return Array.from(row.querySelectorAll((0, _rulesContract.educationSection).controlCss()))
    .filter(control => {
      let isAfterLabel = !!(labelElement.compareDocumentPosition(control) & Node.DOCUMENT_POSITION_FOLLOWING);
      return !!isAfterLabel && (!nextLabel || !!(control.compareDocumentPosition(nextLabel) & Node.DOCUMENT_POSITION_FOLLOWING))
    })
}
function isMonthSelect(select) {
  let optionTexts = getSelectOptionTexts(select).map(optionText => normalizeLabelText(optionText)),
    monthNamePattern = (0, _rulesContract.educationSection).monthOptionNamePattern();
  return optionTexts.some(normalizedOption => normalizedOption.includes((0, _rulesContract.educationSection).monthKeyword())
    || monthNamePattern.test(normalizedOption))
}
function isYearSelect(select) {
  let optionTexts = getSelectOptionTexts(select).map(optionText => normalizeLabelText(optionText)),
    yearPattern = (0, _rulesContract.educationSection).yearOptionPattern();
  return optionTexts.some(normalizedOption => yearPattern.test(normalizedOption))
}
function isMonthInput(input) {
  let placeholder = normalizeLabelText(input.getAttribute("placeholder") || ""),
    inputName = normalizeLabelText(input.getAttribute("name") || ""),
    monthKeyword = (0, _rulesContract.educationSection).monthKeyword();
  return placeholder.includes(monthKeyword) || inputName.includes(monthKeyword)
}
function getInputTypeDescription(input) {
  return input.getAttribute("type")?.toLowerCase() === "number" ? "number" : undefined
}
function toEducationChildOptions(children) {
  return children.map(child => {
    let childOption = { label: child.label, type: child.type },
      childOptions = child.options;
    Array.isArray(childOptions) && (childOption.options = childOptions);
    let description = child.description;
    return description && (childOption.description = description),
      childOption
  })
}
function getSelectedSelectValue(select) {
  let selectedOption = select.selectedOptions?.[0];
  if (!selectedOption || selectedOption.disabled || selectedOption.hidden) return "";
  let selectedText = selectedOption.textContent?.trim() || select.value || "";
  return (0, _rulesContract.educationSection).monthPlaceholderPattern().test(selectedText) ? "" : selectedText
}
function getSelectOptionTexts(select) {
  let placeholderPattern = (0, _rulesContract.educationSection).monthPlaceholderPattern();
  return Array
    .from(select.options)
    .filter(option => !option.disabled && !option.hidden)
    .map(optionElement => optionElement.textContent?.trim() || optionElement.value)
    .filter(optionText => optionText && !placeholderPattern.test(optionText))
}
function findLabelByText(container, labelText) {
  let normalizedLabel = normalizeLabelText(labelText),
    labels = Array.from(container.querySelectorAll("label"));
  return labels.find(label => normalizeLabelText(getLabelFirstLine(label)) === normalizedLabel) ?? null
}
function findLabelFieldContainer(labelElement, row) {
  let ancestor = labelElement.parentElement;
  for (; ancestor;) {
    if (ancestor.querySelector((0, _rulesContract.educationSection).containerProbeCss())) return ancestor;
    if (ancestor === row) break;
    ancestor = ancestor.parentElement
  }
  return labelElement.parentElement ?? row
}
function getLabelFirstLine(labelElement) {
  return String(labelElement.textContent ?? "").split("\n")[0].replace(
      (0, _rulesContract.classTokens).requiredMarkChar(),
      ""
    )
    .trim()
}
function normalizeLabelText(text) {
  return String(text ?? "")
    .replace((0, _rulesContract.classTokens).requiredMarkChar(), "")
    .replace(
      /\s+/g,
      " "
    )
    .trim()
    .toLowerCase()
}
function isEducationHistoryLabel(label) {
  return normalizeLabelText(label) === normalizeLabelText((0, _rulesContract.educationSection).historyLabel())
}
function isLabelRequired(labelElement) {
  return labelElement.className.includes((0, _rulesContract.classTokens).required())
}
function getFormSnapshot() {
  let snapshot = {},
    educationContainer = getAshbyEducationHistoryContainer(),
    isInEducationSection = node => !!educationContainer?.contains(node),
    textInputs = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.snapshotRead).textInputXp());
  for (let textInput of textInputs) {
    if (isInEducationSection(textInput)) continue;
    let textLabel = getFieldLabelText(textInput.parentElement.querySelector("label")
      || (0, _xpath.getFirstOrderedNodeSafe)(
        (0, _rulesContract.snapshotRead).precedingLabelXp(),
        textInput
      ));
    !textLabel
      || textInput.className.includes((0, _rulesContract.classTokens).recaptcha())
      || (snapshot[textLabel] = textInput.value)
  }
  let comboboxInputs = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.skeleton).comboboxInputXp());
  for (let comboboxInput of comboboxInputs) {
    if (isInEducationSection(comboboxInput)) continue;
    let comboboxLabel = getComboboxLabel(comboboxInput);
    comboboxLabel && (snapshot[comboboxLabel] = comboboxInput.value)
  }
  let fieldsets = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.snapshotRead).fieldsetXp());
  for (let fieldset of fieldsets) {
    let fieldsetLabel = getFieldLabelText(fieldset.querySelector("label"), fieldset);
    if (fieldsetLabel) {
      if ((0, _xpath.getFirstOrderedNodeSafe)(
        (0, _rulesContract.snapshotRead).radioInputXp(),
        fieldset
      )) {
        let checkedRadio = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.snapshotRead).radioInputXp(), fieldset)
            .find(radio => radio.checked),
          checkedRadioLabel = checkedRadio
            ? Array.from(fieldset.querySelectorAll("label"))
              .find(labelElement => labelElement.htmlFor === checkedRadio.id)
            : null;
        snapshot[fieldsetLabel] = checkedRadioLabel ? checkedRadioLabel.textContent.trim() : ""
      } else if ((0, _xpath.getFirstOrderedNodeSafe)(
        (0, _rulesContract.snapshotRead).checkboxInputXp(),
        fieldset
      )) {
        let checkedLabels = [],
          checkedSpans = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.snapshotRead).checkedSpanXp(), fieldset);
        for (let checkedSpan of checkedSpans) {
          let siblingLabel = (0, _xpath.getFirstOrderedNodeSafe)(
            (0, _rulesContract.snapshotRead).followingSiblingLabelXp(),
            checkedSpan
          );
          siblingLabel && checkedLabels.push(siblingLabel.textContent.trim())
        }
        snapshot[fieldsetLabel] = checkedLabels
      }
    }
  }
  let yesNoContainers = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.skeleton).yesnoContainerXp());
  for (let yesNoContainer of yesNoContainers) {
    let yesNoLabel = getFieldLabelText(yesNoContainer.parentElement.querySelector("label")
      || (0, _xpath.getFirstOrderedNodeSafe)(
        (0, _rulesContract.snapshotRead).precedingLabelXp(),
        yesNoContainer
      ));
    if (!yesNoLabel) continue;
    let buttons = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.snapshotRead).buttonXp(), yesNoContainer);
    for (let button of buttons)
      button.className.includes((0, _rulesContract.classTokens).active())
        && (snapshot[yesNoLabel] = button.textContent.trim());
    snapshot[yesNoLabel] || (snapshot[yesNoLabel] = "")
  }
  let consentRule = extractCommunicationConsentRule();
  if (consentRule) {
    let checkedConsentRadio = Array.from(consentRule.$radioParent.querySelectorAll('input[type="radio"][name="communicationConsent"]'))
      .find(consentRadio => consentRadio.checked);
    snapshot[consentRule.label] = checkedConsentRadio ? getRadioOptionLabel(checkedConsentRadio) : ""
  }
  return snapshot
}
function getComboboxLabel(comboboxInput) {
  let labelElement = comboboxInput.parentElement.querySelector("label")
    || (0, _xpath.getFirstOrderedNodeSafe)(
      (0, _rulesContract.snapshotRead).precedingLabelXp(),
      comboboxInput
    );
  if (labelElement) return getFieldLabelText(labelElement) || null;
  let container = comboboxInput.closest((0, _rulesContract.snapshotRead).containerClosestCss());
  if (container) {
    let precedingSibling = (0, _xpath.getFirstOrderedNodeSafe)(
      (0, _rulesContract.snapshotRead).precedingSiblingAnyXp(),
      container
    );
    if (precedingSibling && precedingSibling.textContent) return getFieldLabelText(precedingSibling) || null
  }
  if (comboboxInput.id) {
    let labelForInput = document.querySelector((0, _rulesContract.snapshotRead).labelForCss(comboboxInput.id));
    if (labelForInput) return getFieldLabelText(labelForInput) || null
  }
  return null
}
async function collectComboboxOptions(input, fieldEntry, label, isGeoLocation) {
  let options = isGeoLocation ? [] : await probeComboboxOptionsBySearch(input, label),
    toggleButton = fieldEntry.querySelector((0, _rulesContract.optionsProbe).toggleButtonCss()),
    isExpanded = () => (input.getAttribute("aria-expanded") ?? toggleButton?.getAttribute("aria-expanded")) === "true";
  if (0 === options.length && (toggleButton || isExpanded())) {
    let shouldAutoClick = !isExpanded() && !!toggleButton,
      originalValue = input.value,
      hasUserInteracted = false,
      handleUserInteraction = event => {
        hasUserInteracted ||= event.isTrusted
      };
    shouldAutoClick
      && (input.addEventListener("input", handleUserInteraction),
        toggleButton.addEventListener("click", handleUserInteraction));
    try {
      shouldAutoClick && toggleButton.click(),
        options = await waitForControlledListboxOptions(input)
    } catch (error) {
      console.warn("Auto-click extraction failed", error)
    } finally {
      shouldAutoClick
        && (input.removeEventListener("input", handleUserInteraction),
          toggleButton.removeEventListener("click", handleUserInteraction),
          !hasUserInteracted
            && input.isConnected
            && toggleButton.isConnected
            && input.value === originalValue
            && isExpanded()
            && toggleButton.click())
    }
  }
  return options && options.length > 0
    ? options.map(option => "string" == typeof option ? option : option.text || option.label || option.value || JSON.stringify(option))
      .filter(optionText => optionText && optionText !== (0, _rulesContract.optionsProbe).selectPlaceholderText())
    : []
}
function shouldExpandBySearch(label) {
  let lowerLabel = label.toLowerCase();
  return (0, _rulesContract.optionsProbe).expandKeywords().some(keyword => lowerLabel.includes(keyword))
}
async function probeComboboxOptionsBySearch(input, label) {
  if (!(input instanceof HTMLInputElement) || !shouldExpandBySearch(label)) return [];
  let originalValue = input.value,
    collectedOptions = [],
    probeQueries = getProbeQueries(label);
  try {
    for (let query of probeQueries) {
      simulateInputClick(input),
        setNativeInputValue(input, query),
        dispatchInputEvents(input);
      let foundOptions = await waitForListboxOptions();
      if (mergeUniqueOptions(collectedOptions, foundOptions),
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })),
        await (0, _delay.delay)((0, _rulesContract.optionsProbe).escapeDelayMs()),
        isLocationLabel(label) && collectedOptions.length >= (0, _rulesContract.optionsProbe).locationCollectLimit())
        break
    }
  } catch (error) {
    console.warn("Ashby combobox search expansion failed", error)
  } finally {
    setNativeInputValue(input, originalValue),
      dispatchInputEvents(input),
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })),
      input.blur(),
      await (0, _delay.delay)((0, _rulesContract.optionsProbe).escapeDelayMs())
  }
  return collectedOptions
}
function getProbeQueries(label) {
  return isSchoolLabel(label)
    ? [...(0, _rulesContract.optionsProbe).schoolProbeQueries()]
    : isLocationLabel(label)
      ? [...(0, _rulesContract.optionsProbe).locationProbeQueries()]
      : [...(0, _rulesContract.optionsProbe).defaultProbeQueries()]
}
function mergeUniqueOptions(collectedOptions, newOptions) {
  for (let option of newOptions) {
    let optionKey = normalizeOptionKey(option);
    optionKey
      && !collectedOptions.some(existingOption => normalizeOptionKey(existingOption) === optionKey)
      && collectedOptions.push(option)
  }
}
function normalizeOptionKey(optionText) {
  return String(optionText ?? "").replace(/\s+/g, " ").trim().toLowerCase()
}
function isSchoolLabel(label) {
  let lowerLabel = label.toLowerCase();
  return (0, _rulesContract.optionsProbe).schoolKeywords().some(keyword => lowerLabel.includes(keyword))
}
function isLocationLabel(label) {
  let lowerLabel = label.toLowerCase();
  return (0, _rulesContract.optionsProbe).locationKeywords().some(keyword => lowerLabel.includes(keyword))
}
function buildFormatExample(options) {
  let firstOption = options.find(option => option?.trim());
  return firstOption ? (0, _rulesContract.optionsProbe).formatExample(firstOption) : ""
}
function simulateInputClick(input) {
  input.focus(),
    input.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
    input.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
    input.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }))
}
function setNativeInputValue(input, value) {
  let nativeValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set,
    previousValue = input.value;
  nativeValueSetter ? nativeValueSetter.call(input, value) : input.value = value;
  try {
    let valueTracker = input?._valueTracker;
    valueTracker?.setValue && valueTracker.setValue(previousValue)
  } catch (error) {
    console.warn("Ashby search input tracker update failed", error)
  }
}
function dispatchInputEvents(input) {
  input.dispatchEvent(new InputEvent("input", { bubbles: true, cancelable: true, composed: true })),
    input.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true })),
    input.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true, cancelable: true }))
}
async function pollForOptions(readOptions) {
  let maxRetry = (0, _rulesContract.optionsProbe).pollMaxRetry();
  for (let attempt = 0; attempt < maxRetry; attempt++) {
    let options = readOptions();
    if (options.length > 0) return options;
    await (0, _delay.delay)((0, _rulesContract.optionsProbe).pollIntervalMs())
  }
  return []
}
function waitForListboxOptions() {
  return pollForOptions(readListboxOptions)
}
function waitForControlledListboxOptions(input) {
  return pollForOptions(() => {
    if ("true" !== input.getAttribute("aria-expanded")) return [];
    let listboxId = input.getAttribute("aria-controls");
    if (!listboxId) return [];
    let listbox = document.getElementById(listboxId);
    return listbox
      ? Array
        .from(listbox.querySelectorAll((0, _rulesContract.optionsProbe).listboxScopedOptionCss()))
        .map(optionNode => optionNode.textContent?.trim())
        .filter(optionText => !!optionText)
      : []
  })
}
function readListboxOptions() {
  let optionNodes = document.querySelectorAll((0, _rulesContract.optionsProbe).listboxOptionsCss());
  return Array
    .from(optionNodes)
    .map(optionNode => optionNode.textContent?.trim())
    .filter(optionText => !!optionText)
}
function validateOptionList(options, _depth = 0, visited = new Set) {
  if (!options || !Array.isArray(options) || 0 === options.length || visited.has(options)) return null;
  visited.add(options);
  let isAllStrings = options.every(item => "string" == typeof item);
  if (isAllStrings) return options;
  let isAllOptionObjects = options.every(entry => "object" == typeof entry && null !== entry && ("label" in entry || "value" in entry || "text" in entry || "id" in entry));
  return isAllOptionObjects ? options : null
}
