var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "canFillGreenhouseFollowUp", () => canFillGreenhouseFollowUp),
  parcelHelpers.export(exports, "getRules", () => getRules),
  parcelHelpers.export(exports, "getEducationRules", () => getEducationRules),
  parcelHelpers.export(exports, "getExperienceRules", () => getExperienceRules),
  parcelHelpers.export(exports, "getAutocompleteRule", () => getAutocompleteRule),
  parcelHelpers.export(exports, "getEduRule", () => getEduRule),
  parcelHelpers.export(exports, "getEmploymentRule", () => getEmploymentRule),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot),
  parcelHelpers.export(exports, "getEduSnapshot", () => getEduSnapshot),
  parcelHelpers.export(exports, "getEmploymentSnapshot", () => getEmploymentSnapshot),
  parcelHelpers.export(
    exports,
    "getEduAndEmploymentSnapshot",
    () => getEduAndEmploymentSnapshot
  );
var _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _educationItemTrace = require("../education-item-trace"),
  _fieldLabels = require("./field-labels"),
  _race = require("./race"),
  _ruleOptions = require("./rule-options"),
  _selectLabels = require("./select-labels"),
  _selectOptions = require("./select-options"),
  _rulesContract = require("./rules-contract"),
  _snapshotAlignment = require("./snapshot-alignment");
let followUpParentInputs = new WeakMap;
function canFillGreenhouseFollowUp(rule) {
  let parentInput = followUpParentInputs.get(rule);
  return !parentInput
    || parentInput.isConnected
      && parentInput.querySelector(_rulesContract.reactSelect.singleValue())?.textContent?.trim()
        .toLowerCase() === "yes"
}
function collectOktaFollowUpRules(textRules, selectRules) {
  let url = new URL(window.location.href);
  if ("/embed/job_app" !== url.pathname || "okta" !== url.searchParams.get("for")) return [];
  let yesNoRuleByWrapper = new Map;
  for (let selectRule of selectRules) {
    if (selectRule.type !== _enums.FIELD_TYPE.SEARCH || !selectRule.$label || !selectRule.$input) continue;
    let fieldWrapper = selectRule.$label.closest(".application--questions > .field-wrapper"),
      normalizedOptions = selectRule.options?.map(option => option.trim().toLowerCase());
    fieldWrapper
      && normalizedOptions?.length === 2
      && normalizedOptions.includes("yes")
      && normalizedOptions.includes("no")
      && yesNoRuleByWrapper.set(fieldWrapper, selectRule)
  }
  let followUpRules = [];
  for (let textRule of textRules) {
    if (textRule.type !== _enums.FIELD_TYPE.TEXT || !/^if yes\b/i.test(textRule.label)) continue;
    let previousWrapper = textRule.$label?.closest(".application--questions > .field-wrapper")?.previousElementSibling,
      parentRule = previousWrapper instanceof HTMLElement ? yesNoRuleByWrapper.get(previousWrapper) : undefined;
    parentRule
      && (textRule.description = `Follow-up to this Yes/No question: ${parentRule.label} Answer only if that question is answered Yes.`,
        followUpParentInputs.set(textRule, parentRule.$input),
        followUpRules.push(textRule))
  }
  return followUpRules
}
async function getRules() {
  let url = new URL(window.location.href), hostname = url.hostname;
  if (!(0, _rulesContract.isPlanBHost)(hostname)) return await getPlanARules();
  {
    let planBRules = await getPlanBRules(document.body);
    return planBRules
  }
}
async function getPlanARules() {
  let rules = [],
    labelNodes = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.extraction).planAFieldLabelXp());
  for (let labelNode of labelNodes) {
    let rule = getRuleFromLabel(labelNode);
    rule && rules.push(rule)
  }
  let demographicContainers = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.extraction).demographicContainerXp());
  for (let demographicContainer of demographicContainers) {
    let demographicRule = getDemographicRule(demographicContainer);
    demographicRule && rules.push(demographicRule)
  }
  let hasHispanicSelect = rules.some(rule => rule.type === _enums.FIELD_TYPE.SELECT
    && rule.label.toLowerCase().includes((0, _rulesContract.synth).hispanicKeyword()));
  if (hasHispanicSelect) {
    let hasRaceRule = rules.some(rule => (0, _race.isGreenhouseRaceLabel)(rule.label));
    if (!hasRaceRule) {
      let raceContainer = (0, _xpath.getFirstOrderedNodeSafe)(
        (0, _rulesContract.extraction).raceContainerFallbackXp(),
        document
      );
      if (raceContainer) {
        let raceLabel = (0, _xpath.getFirstOrderedNodeSafe)(
            (0, _rulesContract.extraction).visibleLabelXp(),
            raceContainer
          ),
          raceSelect = (0, _xpath.getFirstOrderedNodeSafe)(".//select", raceContainer);
        if (raceLabel && raceSelect) {
          let optionNodes = (0, _xpath.getOrderedNodesSafe)("./option", raceSelect),
            ignoredOptionTexts = (0, _rulesContract.optionLists).ignoredOptionTexts();
          rules.push({
            label: getLabelText(raceLabel),
            $label: raceLabel,
            required: "true" === raceSelect.getAttribute("aria-required"),
            type: _enums.FIELD_TYPE.SELECT,
            $input: raceSelect,
            options: optionNodes.map(optionNode => optionNode.textContent?.trim() ?? "")
              .filter(optionText => !ignoredOptionTexts.includes(optionText.toLowerCase()))
          })
        }
      }
    }
  }
  let educationRules = await getEducationRules();
  rules.push(...educationRules);
  let experienceRules = await getExperienceRules();
  return rules.push(...experienceRules), rules
}
function getEducationRules() {
  let educationSection = (0, _xpath.getFirstOrderedNodeSafe)(
      (0, _rulesContract.sections).educationScopedXp(),
      document
    ),
    educationRules = [];
  if (!educationSection) return educationRules;
  let nestedForms = (0, _xpath.getOrderedNodesSafe)(
      (0, _rulesContract.extraction).educationFormNestedXp(),
      educationSection
    ),
    educationForms = nestedForms && nestedForms.length > 0 ? nestedForms : [educationSection];
  for (let i = 0; i < educationForms.length; i++) {
    let educationForm = educationForms[i],
      labelNodes = (0, _xpath.getOrderedNodesSafe)(
        (0, _rulesContract.extraction).sectionLabelXp(),
        educationForm
      ),
      childRules = [];
    if (labelNodes.length > 0) for (let labelNode of labelNodes) {
      let childRule = getRuleFromLabel(labelNode);
      childRule && childRules.push(childRule)
    }
    let startMonthInput = (0, _xpath.getFirstOrderedNodeSafe)(
        (0, _rulesContract.extraction).dateInputStartMonthXp(),
        educationForm
      ),
      startMonthLabel = null;
    if (startMonthInput) {
      let startMonthFieldset = startMonthInput.closest("fieldset");
      startMonthFieldset
        && (startMonthLabel = (0, _xpath.getFirstOrderedNodeSafe)(
          (0, _rulesContract.extraction).legendLabelXp(),
          startMonthFieldset
        )),
        startMonthLabel
          || (startMonthLabel = (0, _xpath.getFirstOrderedNodeSafe)(
            (0, _rulesContract.extraction).dateLabelFallbackStartXp(),
            startMonthInput
          ))
    }
    if (startMonthInput
      && !childRules.some(child => child.label.toLowerCase().includes((0, _rulesContract.synth).dateLabel("start-month").toLowerCase()))) {
      let startMonthSelectContainer = startMonthInput.closest((0, _rulesContract.reactSelect).container());
      startMonthSelectContainer
        ? childRules.push({
          type: _enums.FIELD_TYPE.SEARCH,
          label: (0, _rulesContract.synth).dateLabel("start-month"),
          $label: startMonthLabel || startMonthInput,
          $input: startMonthSelectContainer,
          required: "true" === startMonthInput.getAttribute("aria-required")
        })
        : childRules.push({
          type: _enums.FIELD_TYPE.TEXT,
          label: (0, _rulesContract.synth).dateLabel("start-month"),
          $label: startMonthLabel || startMonthInput,
          $input: startMonthInput,
          required: "true" === startMonthInput.getAttribute("aria-required")
        })
    }
    let startYearInput = (0, _xpath.getFirstOrderedNodeSafe)(
        (0, _rulesContract.extraction).dateInputStartYearXp(),
        educationForm
      ),
      startYearLabel = null;
    if (startYearInput) {
      let startYearFieldset = startYearInput.closest("fieldset");
      startYearFieldset
        && (startYearLabel = (0, _xpath.getFirstOrderedNodeSafe)(
          (0, _rulesContract.extraction).legendLabelXp(),
          startYearFieldset
        )),
        startYearLabel
          || (startYearLabel = (0, _xpath.getFirstOrderedNodeSafe)(
            (0, _rulesContract.extraction).dateLabelFallbackStartXp(),
            startYearInput
          ))
    }
    startYearInput
      && !childRules.some(child => child.label.toLowerCase().includes((0, _rulesContract.synth).dateLabel("start-year").toLowerCase()))
      && childRules.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: (0, _rulesContract.synth).dateLabel("start-year"),
        $label: startYearLabel || startYearInput,
        $input: startYearInput,
        required: "true" === startYearInput.getAttribute("aria-required")
      });
    let endMonthInput = (0, _xpath.getFirstOrderedNodeSafe)(
        (0, _rulesContract.extraction).dateInputEndMonthXp(),
        educationForm
      ),
      endMonthLabel = null;
    if (endMonthInput) {
      let endMonthFieldset = endMonthInput.closest("fieldset");
      endMonthFieldset
        && (endMonthLabel = (0, _xpath.getFirstOrderedNodeSafe)(
          (0, _rulesContract.extraction).legendLabelXp(),
          endMonthFieldset
        )),
        endMonthLabel
          || (endMonthLabel = (0, _xpath.getFirstOrderedNodeSafe)(
            (0, _rulesContract.extraction).dateLabelFallbackEndXp(),
            endMonthInput
          ))
    }
    if (endMonthInput
      && !childRules.some(child => child.label.toLowerCase().includes((0, _rulesContract.synth).dateLabel("end-month").toLowerCase()))) {
      let endMonthSelectContainer = endMonthInput.closest((0, _rulesContract.reactSelect).container());
      endMonthSelectContainer
        ? childRules.push({
          type: _enums.FIELD_TYPE.SEARCH,
          label: (0, _rulesContract.synth).dateLabel("end-month"),
          $label: endMonthLabel || endMonthInput,
          $input: endMonthSelectContainer,
          required: "true" === endMonthInput.getAttribute("aria-required")
        })
        : childRules.push({
          type: _enums.FIELD_TYPE.TEXT,
          label: (0, _rulesContract.synth).dateLabel("end-month"),
          $label: endMonthLabel || endMonthInput,
          $input: endMonthInput,
          required: "true" === endMonthInput.getAttribute("aria-required")
        })
    }
    let endYearInput = (0, _xpath.getFirstOrderedNodeSafe)(
        (0, _rulesContract.extraction).dateInputEndYearXp(),
        educationForm
      ),
      endYearLabel = null;
    if (endYearInput) {
      let endYearFieldset = endYearInput.closest("fieldset");
      endYearFieldset
        && (endYearLabel = (0, _xpath.getFirstOrderedNodeSafe)(
          (0, _rulesContract.extraction).legendLabelXp(),
          endYearFieldset
        )),
        endYearLabel
          || (endYearLabel = (0, _xpath.getFirstOrderedNodeSafe)(
            (0, _rulesContract.extraction).dateLabelFallbackEndXp(),
            endYearInput
          ))
    }
    if (endYearInput
      && !childRules.some(child => child.label.toLowerCase().includes((0, _rulesContract.synth).dateLabel("end-year").toLowerCase()))
      && childRules.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: (0, _rulesContract.synth).dateLabel("end-year"),
        $label: endYearLabel || endYearInput,
        $input: endYearInput,
        required: "true" === endYearInput.getAttribute("aria-required")
      }),
      childRules.length > 0) {
      let educationRule = {
        type: _enums.FIELD_TYPE.EDUCATION,
        label: (0, _rulesContract.synth).educationAggregateLabel(),
        children: childRules,
        options: (0, _ruleOptions.buildGreenhouseEducationOptionDescriptors)(childRules),
        required: false
      };
      educationRules.push(educationRule)
    }
  }
  return educationRules
}
function getExperienceRules() {
  let employmentSection = (0, _xpath.getFirstOrderedNodeSafe)(
      (0, _rulesContract.sections).employmentScopedXp(),
      document
    ),
    experienceRules = [];
  if (!employmentSection) return experienceRules;
  let flatForms = (0, _xpath.getOrderedNodesSafe)(
      (0, _rulesContract.extraction).employmentFormFlatXp(),
      employmentSection
    ),
    employmentForms = flatForms && flatForms.length > 0 ? flatForms : [employmentSection];
  for (let employmentForm of employmentForms) {
    let labelNodes = (0, _xpath.getOrderedNodesSafe)(
        (0, _rulesContract.extraction).sectionLabelXp(),
        employmentForm
      ),
      childRules = [];
    if (labelNodes.length > 0) for (let labelNode of labelNodes) {
      let childRule = getRuleFromLabel(labelNode);
      childRule && childRules.push(childRule)
    }
    let startMonthInput = (0, _xpath.getFirstOrderedNodeSafe)(
        (0, _rulesContract.extraction).dateInputStartMonthXp(),
        employmentForm
      ),
      startMonthLabel = null;
    if (startMonthInput) {
      let startMonthFieldset = startMonthInput.closest("fieldset");
      startMonthFieldset
        && (startMonthLabel = (0, _xpath.getFirstOrderedNodeSafe)(
          (0, _rulesContract.extraction).legendLabelXp(),
          startMonthFieldset
        )),
        startMonthLabel
          || (startMonthLabel = (0, _xpath.getFirstOrderedNodeSafe)(
            (0, _rulesContract.extraction).dateLabelFallbackStartXp(),
            startMonthInput
          ))
    }
    startMonthInput
      && !childRules.some(child => child.label.toLowerCase().includes((0, _rulesContract.synth).dateLabel("start-month").toLowerCase()))
      && childRules.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: (0, _rulesContract.synth).dateLabel("start-month"),
        $label: startMonthLabel || startMonthInput,
        $input: startMonthInput,
        required: true
      });
    let startYearInput = (0, _xpath.getFirstOrderedNodeSafe)(
        (0, _rulesContract.extraction).dateInputStartYearXp(),
        employmentForm
      ),
      startYearLabel = null;
    if (startYearInput) {
      let startYearFieldset = startYearInput.closest("fieldset");
      startYearFieldset
        && (startYearLabel = (0, _xpath.getFirstOrderedNodeSafe)(
          (0, _rulesContract.extraction).legendLabelXp(),
          startYearFieldset
        )),
        startYearLabel
          || (startYearLabel = (0, _xpath.getFirstOrderedNodeSafe)(
            (0, _rulesContract.extraction).dateLabelFallbackStartXp(),
            startYearInput
          ))
    }
    startYearInput
      && !childRules.some(child => child.label.toLowerCase().includes((0, _rulesContract.synth).dateLabel("start-year").toLowerCase()))
      && childRules.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: (0, _rulesContract.synth).dateLabel("start-year"),
        $label: startYearLabel || startYearInput,
        $input: startYearInput,
        required: true
      });
    let endMonthInput = (0, _xpath.getFirstOrderedNodeSafe)(
        (0, _rulesContract.extraction).dateInputEndMonthXp(),
        employmentForm
      ),
      endMonthLabel = null;
    if (endMonthInput) {
      let endMonthFieldset = endMonthInput.closest("fieldset");
      endMonthFieldset
        && (endMonthLabel = (0, _xpath.getFirstOrderedNodeSafe)(
          (0, _rulesContract.extraction).legendLabelXp(),
          endMonthFieldset
        )),
        endMonthLabel
          || (endMonthLabel = (0, _xpath.getFirstOrderedNodeSafe)(
            (0, _rulesContract.extraction).dateLabelFallbackEndXp(),
            endMonthInput
          ))
    }
    endMonthInput
      && !childRules.some(child => child.label.toLowerCase().includes((0, _rulesContract.synth).dateLabel("end-month").toLowerCase()))
      && childRules.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: (0, _rulesContract.synth).dateLabel("end-month"),
        $label: endMonthLabel || endMonthInput,
        $input: endMonthInput,
        required: true
      });
    let endYearInput = (0, _xpath.getFirstOrderedNodeSafe)(
        (0, _rulesContract.extraction).dateInputEndYearXp(),
        employmentForm
      ),
      endYearLabel = null;
    if (endYearInput) {
      let endYearFieldset = endYearInput.closest("fieldset");
      endYearFieldset
        && (endYearLabel = (0, _xpath.getFirstOrderedNodeSafe)(
          (0, _rulesContract.extraction).legendLabelXp(),
          endYearFieldset
        )),
        endYearLabel
          || (endYearLabel = (0, _xpath.getFirstOrderedNodeSafe)(
            (0, _rulesContract.extraction).dateLabelFallbackEndXp(),
            endYearInput
          ))
    }
    endYearInput
      && !childRules.some(child => child.label.toLowerCase().includes((0, _rulesContract.synth).dateLabel("end-year").toLowerCase()))
      && childRules.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: (0, _rulesContract.synth).dateLabel("end-year"),
        $label: endYearLabel || endYearInput,
        $input: endYearInput,
        required: true
      });
    let currentRoleLabel = (0, _xpath.getFirstOrderedNodeSafe)(
        (0, _rulesContract.extraction).currentRoleLabelXp(),
        employmentForm
      ),
      currentRoleCheckbox = null;
    if (currentRoleLabel
      && (currentRoleCheckbox = (0, _xpath.getFirstOrderedNodeSafe)(".//input[@type='checkbox']", currentRoleLabel)),
      currentRoleCheckbox
        || (currentRoleCheckbox = (0, _xpath.getFirstOrderedNodeSafe)(
          (0, _rulesContract.extraction).currentRoleCheckboxFallbackXp(),
          employmentForm
        )),
      currentRoleCheckbox
        && !childRules.some(child => child.label.toLowerCase().includes((0, _rulesContract.synth).currentKeyword()))
        && childRules.push({
          type: _enums.FIELD_TYPE.CHECKBOX,
          label: (0, _rulesContract.answerRules).currentRoleAnswerLabel(),
          $label: currentRoleLabel || currentRoleCheckbox,
          $input: currentRoleCheckbox,
          $checkboxs: [currentRoleCheckbox],
          options: [...(0, _rulesContract.answerRules).booleanOptionTexts()],
          required: false
        }),
      childRules.length > 0) {
      let employmentRule = {
        type: _enums.FIELD_TYPE.EMPLOYMENT,
        label: (0, _rulesContract.synth).employmentAggregateLabelClassic(),
        children: childRules,
        options: [...childRules.map(child => ({ type: child.type, label: child.label, options: child.options || [] }))],
        required: false
      };
      experienceRules.push(employmentRule)
    }
  }
  return experienceRules
}
function getRuleFromLabel(labelNode) {
  let ruleBuilders = [getCheckboxRule, getSelectRule, getAutocompleteRule, getTextRule];
  for (let buildRule of ruleBuilders) {
    let rule = buildRule(labelNode);
    if (rule) return rule
  }
  return null
}
function hasRequiredAsterisk(labelNode) {
  return null != (0, _xpath.getFirstOrderedNodeSafe)(
    (0, _rulesContract.extraction).requiredAsteriskXp(),
    labelNode
  )
}
function getCheckboxRule(labelNode) {
  let groupContainer = "LEGEND" === labelNode.tagName
    ? labelNode.parentElement
    : labelNode.closest((0, _rulesContract.extraction).checkboxGroupContainerCss()) || labelNode.parentElement;
  if (!groupContainer) return null;
  let checkboxes = (0, _xpath.getOrderedNodesSafe)(".//input[@type='checkbox']", groupContainer),
    isFieldsetLegend = "LEGEND" === labelNode.tagName && "FIELDSET" === groupContainer.tagName,
    isCheckboxGroup = groupContainer.contains(labelNode) && (checkboxes.length > 1 || isFieldsetLegend && 1 === checkboxes.length),
    wrappedCheckbox = (0, _xpath.getFirstOrderedNodeSafe)(".//input[@type='checkbox']", labelNode);
  if (console.debug("[Greenhouse][Checkbox] candidate structure", {
    tag: labelNode.tagName,
    checkboxCount: checkboxes.length,
    branch: isCheckboxGroup ? "group" : wrappedCheckbox ? "label-wrapped" : "no-associated-checkbox"
  }),
    isCheckboxGroup) {
    let optionTexts = [], labeledCheckboxes = [];
    for (let checkbox of checkboxes) {
      let optionLabel = (0, _xpath.getFirstOrderedNodeSafe)(
        (0, _rulesContract.extraction).optionLabelByInputXp(checkbox.id),
        checkbox
      );
      optionLabel
        && optionLabel.textContent
        && (optionTexts.push(optionLabel.textContent.trim()),
          labeledCheckboxes.push(checkbox))
    }
    if (optionTexts.length > 0)
      return {
        label: getLabelText(labelNode),
        $label: labelNode,
        type: _enums.FIELD_TYPE.CHECKBOX,
        required: hasRequiredAsterisk(labelNode),
        $checkboxs: labeledCheckboxes,
        options: optionTexts,
        $input: labeledCheckboxes[0]
      }
  }
  if (wrappedCheckbox) {
    let wrappedOptionText = getLabelText(labelNode),
      wrappedOptionLabel = (0, _xpath.getFirstOrderedNodeSafe)(
        (0, _rulesContract.extraction).optionLabelByInputXp(wrappedCheckbox.id),
        wrappedCheckbox
      );
    return wrappedOptionLabel && wrappedOptionLabel.textContent && (wrappedOptionText = wrappedOptionLabel.textContent.trim()),
      {
        label: getLabelText(labelNode),
        $label: labelNode,
        type: _enums.FIELD_TYPE.CHECKBOX,
        required: hasRequiredAsterisk(labelNode),
        $checkboxs: [wrappedCheckbox],
        options: [wrappedOptionText],
        $input: wrappedCheckbox
      }
  }
  return null
}
function getSelectRule(labelNode) {
  let selectElement = (0, _xpath.getFirstOrderedNodeSafe)(
    (0, _rulesContract.extraction).selectLocatePrimaryXp(),
    labelNode
  );
  if (!selectElement) {
    let fieldContainer = labelNode.closest((0, _rulesContract.extraction).fieldContainerCss()) || labelNode.parentElement;
    fieldContainer
      && (selectElement = (0, _xpath.getFirstOrderedNodeSafe)(
        (0, _rulesContract.extraction).selectLocateScopedXp(),
        fieldContainer
      ))
  }
  if (selectElement
    || (selectElement = (0, _xpath.getFirstOrderedNodeSafe)(
      (0, _rulesContract.extraction).selectLocateWideXp(),
      labelNode
    )),
    selectElement) {
    let optionNodes = (0, _xpath.getOrderedNodesSafe)("./option", selectElement),
      ignoredOptionTexts = (0, _rulesContract.optionLists).ignoredOptionTexts();
    return {
      label: getLabelText(labelNode),
      $label: labelNode,
      required: hasRequiredAsterisk(labelNode),
      type: _enums.FIELD_TYPE.SELECT,
      $input: selectElement,
      options: optionNodes.map(optionNode => optionNode.textContent?.trim() ?? "")
        .filter(optionText => !ignoredOptionTexts.includes(optionText.toLowerCase()))
    }
  }
  let radioGroupContainer = labelNode.closest((0, _rulesContract.extraction).radioGroupContainerCss()) || labelNode.parentElement,
    radios = (0, _xpath.getOrderedNodesSafe)(".//input[@type='radio']", radioGroupContainer);
  if (radioGroupContainer.contains(labelNode) && radios.length > 1) {
    let radioOptionTexts = [], labeledRadios = [];
    for (let radio of radios) {
      let radioLabel = (0, _xpath.getFirstOrderedNodeSafe)(
        (0, _rulesContract.extraction).optionLabelByInputXp(radio.id),
        radio
      );
      radioLabel
        && radioLabel.textContent
        && (radioOptionTexts.push(radioLabel.textContent.trim()),
          labeledRadios.push(radio))
    }
    if (radioOptionTexts.length > 0)
      return {
        label: getLabelText(labelNode),
        $label: labelNode,
        required: hasRequiredAsterisk(labelNode),
        type: _enums.FIELD_TYPE.SELECT,
        $input: labeledRadios[0],
        $radios: labeledRadios,
        options: radioOptionTexts
      }
  }
  let select2Container = (0, _xpath.getFirstOrderedNodeSafe)((0, _rulesContract.select2).containerXp(), labelNode);
  if (select2Container) {
    let nativeSelect = (0, _xpath.getFirstOrderedNodeSafe)("following-sibling::select", select2Container);
    if (nativeSelect || (nativeSelect = (0, _xpath.getFirstOrderedNodeSafe)(".//select", labelNode)),
      !nativeSelect) {
      let select2FieldContainer = labelNode.closest((0, _rulesContract.extraction).fieldContainerCss()) || labelNode.parentElement;
      select2FieldContainer && (nativeSelect = (0, _xpath.getFirstOrderedNodeSafe)(".//select", select2FieldContainer))
    }
    if (nativeSelect) {
      let nativeOptionNodes = (0, _xpath.getOrderedNodesSafe)("./option", nativeSelect),
        ignoredNativeOptionTexts = (0, _rulesContract.optionLists).ignoredOptionTexts();
      return {
        label: getLabelText(labelNode),
        $label: labelNode,
        required: hasRequiredAsterisk(labelNode),
        type: _enums.FIELD_TYPE.SELECT,
        $input: nativeSelect,
        options: nativeOptionNodes.map(optionNode => optionNode.textContent?.trim() ?? "")
          .filter(optionText => !ignoredNativeOptionTexts.includes(optionText.toLowerCase()))
      }
    }
    return {
      label: getLabelText(labelNode),
      $label: labelNode,
      required: hasRequiredAsterisk(labelNode),
      type: _enums.FIELD_TYPE.SELECT,
      $input: select2Container,
      options: []
    }
  }
  return null
}
function getTextRule(labelNode) {
  let textInputXpath = (0, _rulesContract.extraction).textInputXp(),
    textInput = (0, _xpath.getFirstOrderedNodeSafe)(textInputXpath, labelNode);
  return textInput
    ? {
      label: getLabelText(labelNode),
      $label: labelNode,
      required: hasRequiredAsterisk(labelNode),
      type: _enums.FIELD_TYPE.TEXT,
      $input: textInput
    }
    : null
}
function getAutocompleteRule(labelNode) {
  let labelText = labelNode.innerText.trim().toLowerCase(),
    excludedLabelTexts = (0, _rulesContract.optionLists).autocompleteExcludeTexts();
  if (excludedLabelTexts.includes(getLabelText(labelNode).toLowerCase())) return null;
  let isLocationLabel = labelText.includes((0, _rulesContract.synth).locationKeyword());
  if (isLocationLabel) {
    let nextSibling = (0, _xpath.getFirstOrderedNodeSafe)("following-sibling::*", labelNode),
      isAutocomplete = nextSibling
        && (nextSibling.querySelector((0, _rulesContract.reactSelect).autocompleteProbe())
          || nextSibling.classList.contains((0, _rulesContract.reactSelect).containerClass())
          || nextSibling.classList.contains((0, _rulesContract.select2).containerClass())
          || "combobox" === nextSibling.getAttribute("role"));
    return isAutocomplete
      ? {
        label: getLabelText(labelNode),
        $label: labelNode,
        type: _enums.FIELD_TYPE.SEARCH,
        required: hasRequiredAsterisk(labelNode),
        $input: nextSibling
      }
      : null
  }
  return null
}
function getDemographicRule(container) {
  let questionText = Array
    .from(container.childNodes)
    .filter(childNode => childNode.nodeType === Node.TEXT_NODE && childNode.textContent?.trim())
    .map(textNode => textNode.textContent?.trim())
    .join(" ")
    .replace(
      /\*$/,
      ""
    )
    .trim();
  if (!questionText) return null;
  let optionLabels = (0, _xpath.getOrderedNodesSafe)(".//label", container),
    optionTexts = optionLabels.map(optionLabel => optionLabel.innerText.trim()).filter(Boolean);
  if (0 === optionTexts.length) return null;
  let firstInput = (0, _xpath.getFirstOrderedNodeSafe)(
    ".//input[@type='radio' or @type='checkbox']",
    container
  );
  if (!firstInput) return null;
  let fieldType = "radio" === firstInput.type ? _enums.FIELD_TYPE.SELECT : _enums.FIELD_TYPE.CHECKBOX;
  return {
    label: questionText,
    $label: container,
    type: fieldType,
    required: hasRequiredAsterisk(container),
    options: optionTexts,
    $checkboxs: optionLabels.map(optionLabel => (0, _xpath.getFirstOrderedNodeSafe)(".//input[@type='checkbox']", optionLabel))
      || [],
    $input: firstInput
  }
}
function getLabelText(labelNode) {
  let text = "";
  for (let childNode of labelNode.childNodes)
    childNode.nodeType === Node.TEXT_NODE && (text += childNode.textContent?.trim() ?? "");
  return text || labelNode.innerText.trim()
}
async function getPlanBRules(root) {
  let rules = [],
    textWrappers = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.extraction).v2TextWrapperScopedXp(), root),
    textRules = getTextRules(textWrappers),
    checkboxRules = getV2CheckboxRules(root),
    selectContainers = (0, _xpath.getOrderedNodesSafe)(
      (0, _rulesContract.extraction).v2SelectContainerScopedXp(),
      root
    ),
    selectRules = await getSelectRules(selectContainers, false, true),
    followUpRules = collectOktaFollowUpRules(textRules, selectRules);
  rules.push(
    ...textRules.filter(textRule => !followUpParentInputs.has(textRule)),
    ...checkboxRules,
    ...selectRules,
    ...followUpRules
  );
  let hispanicLabel = (0, _xpath.getFirstOrderedNodeSafe)((0, _rulesContract.extraction).hispanicLabelXp(), root);
  if (hispanicLabel) {
    let raceRule = rules.find(rule => (0, _race.isGreenhouseRaceLabel)(rule.label));
    if (raceRule) {
      let raceSearchRule = raceRule;
      raceSearchRule.options && 0 !== raceSearchRule.options.length
        || (raceRule.options = (0, _rulesContract.optionLists).raceFallbackOptions())
    } else
      rules.push({
        label: (0, _rulesContract.synth).raceLabel(),
        required: false,
        type: _enums.FIELD_TYPE.SEARCH,
        options: (0, _rulesContract.optionLists).raceFallbackOptions()
      })
  }
  let educationRules = await getEduRule(false, true);
  educationRules.length > 0 && rules.push(...educationRules);
  let employmentRules = await getEmploymentRule(false, true);
  return employmentRules.length > 0 && rules.push(...employmentRules),
    rules
}
function getV2CheckboxRules(root) {
  let checkboxRules = [],
    seenCheckboxIds = new Set,
    candidates = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.extraction).v2CheckboxCandidateXp(), root);
  for (let candidate of candidates) {
    let checkboxRule = getCheckboxRule(candidate);
    if (checkboxRule) {
      let checkboxIds = (checkboxRule.$checkboxs || []).map(checkbox => checkbox.id).filter(Boolean),
        hasSeenCheckbox = checkboxIds.some(checkboxId => seenCheckboxIds.has(checkboxId));
      hasSeenCheckbox
        || checkboxRules.some(existingRule => existingRule.label === checkboxRule.label)
        || (checkboxRules.push(checkboxRule),
          checkboxIds.forEach(checkboxId => seenCheckboxIds.add(checkboxId)))
    }
  }
  return checkboxRules
}
async function getEduRule(isLoading = false, needOptions = false) {
  let educationContainer = (0, _xpath.getFirstOrderedNodeSafe)(
    (0, _rulesContract.sections).educationContainerV2Xp(),
    document
  );
  if (educationContainer) {
    let educationForms = (0, _xpath.getOrderedNodesSafe)(
      (0, _rulesContract.sections).educationFormV2Xp(),
      educationContainer
    );
    needOptions && (educationForms = educationForms?.slice(0, 1) || []);
    let educationRules = [];
    for (let educationForm of educationForms) {
      let childRules = [],
        textWrappers = (0, _xpath.getOrderedNodesSafe)(
          (0, _rulesContract.sections).textInputWrapperXp(),
          educationForm
        ),
        textRules = getTextRules(textWrappers);
      textRules.length > 0 && childRules.push(...textRules);
      let selectContainers = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.reactSelect).containerXp(), educationForm),
        selectRules = await getSelectRules(selectContainers, isLoading, needOptions);
      if (selectRules.length > 0 && childRules.push(...selectRules),
        childRules.length > 0) {
        let educationRule = {
          type: _enums.FIELD_TYPE.EDUCATION,
          label: (0, _rulesContract.synth).educationAggregateLabel(),
          children: childRules,
          options: (0, _ruleOptions.buildGreenhouseEducationOptionDescriptors)(childRules),
          required: false
        };
        educationRules.push(educationRule)
      }
    }
    return educationRules
  }
  return []
}
async function getEmploymentRule(isLoading = false, needOptions = false) {
  let employmentContainer = (0, _xpath.getFirstOrderedNodeSafe)(
    (0, _rulesContract.sections).employmentContainerV2Xp(),
    document
  );
  if (employmentContainer) {
    let employmentForms = (0, _xpath.getOrderedNodesSafe)(
      (0, _rulesContract.sections).employmentFormV2Xp(),
      employmentContainer
    );
    needOptions && (employmentForms = employmentForms?.slice(0, 1) || []);
    let employmentRules = [];
    for (let employmentForm of employmentForms) {
      let childRules = [],
        textWrappers = (0, _xpath.getOrderedNodesSafe)(
          (0, _rulesContract.sections).textInputWrapperXp(),
          employmentForm
        ),
        textRules = getTextRules(textWrappers);
      textRules.length > 0 && childRules.push(...textRules);
      let selectContainers = (0, _xpath.getOrderedNodesSafe)(
          (0, _rulesContract.reactSelect).containerXp(),
          employmentForm
        ),
        selectRules = await getSelectRules(selectContainers, isLoading, needOptions);
      selectRules.length > 0 && childRules.push(...selectRules);
      let currentRoleLabel = (0, _xpath.getFirstOrderedNodeSafe)(
          (0, _rulesContract.extraction).currentRoleLabelXp(),
          employmentForm
        ),
        currentRoleCheckbox = null;
      currentRoleLabel
        && (currentRoleCheckbox = (0, _xpath.getFirstOrderedNodeSafe)(".//input[@type='checkbox']", currentRoleLabel)),
        currentRoleCheckbox
          || (currentRoleCheckbox = (0, _xpath.getFirstOrderedNodeSafe)(
            (0, _rulesContract.extraction).currentRoleCheckboxFallbackXp(),
            employmentForm
          )),
        currentRoleCheckbox
          && !childRules.some(child => child.label.toLowerCase().includes((0, _rulesContract.synth).currentKeyword()))
          && childRules.push({
            type: _enums.FIELD_TYPE.CHECKBOX,
            label: (0, _rulesContract.answerRules).currentRoleAnswerLabel(),
            $label: currentRoleLabel || currentRoleCheckbox,
            $input: currentRoleCheckbox,
            $checkboxs: [currentRoleCheckbox],
            options: [...(0, _rulesContract.answerRules).booleanOptionTexts()],
            required: false
          });
      let checkboxContainers = (0, _xpath.getOrderedNodesSafe)(
        (0, _rulesContract.sections).v2CheckboxContainerXp(),
        employmentForm
      );
      if (checkboxContainers && checkboxContainers.length > 0)
        for (let checkboxContainer of checkboxContainers) {
          let checkboxLabel = (0, _xpath.getFirstOrderedNodeSafe)(".//label", checkboxContainer);
          if (checkboxLabel) {
            let checkboxLabelText = checkboxLabel.textContent?.toLowerCase().trim() || "";
            if (checkboxLabelText.includes((0, _rulesContract.synth).currentKeyword())) continue;
            let checkboxRule = getCheckboxRule(checkboxLabel);
            checkboxRule && childRules.push(checkboxRule)
          }
        }
      if (childRules.length > 0) {
        let employmentRule = {
          type: _enums.FIELD_TYPE.EMPLOYMENT,
          label: (0, _rulesContract.synth).employmentAggregateLabelV2(),
          children: childRules,
          options: [...childRules.map(child => ({ type: child.type, label: child.label, options: child.options || [] }))],
          required: false
        };
        employmentRules.push(employmentRule)
      }
    }
    return employmentRules
  }
  return []
}
function getTextRules(wrappers) {
  let textRules = [];
  for (let wrapper of wrappers) {
    let labelElement = (0, _xpath.getFirstOrderedNodeSafe)(".//label", wrapper),
      rawLabel = labelElement?.textContent?.trim() ?? "",
      isRequired = /[*\uff0a]\s*$/.test(rawLabel);  // \uff0a = full-width *
    rawLabel.replace(/[*\uff0a]\s*$/, "").trim();  // \uff0a = full-width *
    let input = (0, _xpath.getFirstOrderedNodeSafe)(".//input | .//textarea", wrapper);
    if (input) {
      let normalizedLabel = (0, _fieldLabels.normalizeGreenhouseFieldLabel)({
        rawLabel: rawLabel,
        inputId: input.getAttribute("id"),
        inputAriaLabel: input.getAttribute("aria-label")
      });
      textRules.push({
        label: normalizedLabel || "",
        $label: labelElement,
        required: isRequired,
        type: _enums.FIELD_TYPE.TEXT,
        $input: input
      })
    }
  }
  return textRules
}
async function getSelectRules(containers, isLoading = false, needOptions = true) {
  let selectRules = [];
  for (let container of containers) {
    let labelElement = (0, _xpath.getFirstOrderedNodeSafe)(".//label", container),
      labelFor = labelElement?.getAttribute("for"),
      rawLabel = labelElement?.textContent?.trim() ?? "",
      isRequired = /[*\uff0a]\s*$/.test(rawLabel),  // \uff0a = full-width *
      cleanedLabel = rawLabel.replace(/[*\uff0a]\s*$/, "").trim(),  // \uff0a = full-width *
      ruleLabel = (0, _selectLabels.normalizeGreenhouseSelectRuleLabel)(cleanedLabel, container);
    if (null === ruleLabel) continue;
    if (!needOptions) {
      selectRules.push({
        label: ruleLabel || "",
        $label: labelElement,
        required: isRequired,
        type: _enums.FIELD_TYPE.SEARCH,
        $input: container,
        options: []
      });
      continue
    }
    let listboxId = labelFor ? `react-select-${labelFor}-listbox` : "",
      input = (0, _xpath.getFirstOrderedNodeSafe)((0, _rulesContract.reactSelect).inputXp(), container),
      isExactMatchField = (0, _rulesContract.optionLists).exactMatchFieldLabels().includes(ruleLabel.toLowerCase());
    if (input && !isExactMatchField) {
      let options = await (0, _selectOptions.collectGreenhouseSelectOptions)({
        container: container,
        input: input,
        label: labelElement,
        listboxId: listboxId,
        isLoading: isLoading,
        retryEmpty: !(0, _rulesContract.locationField).fieldLabels().includes(ruleLabel.toLowerCase())
      });
      selectRules.push({
        label: ruleLabel || "",
        $label: labelElement,
        required: isRequired,
        type: _enums.FIELD_TYPE.SEARCH,
        $input: container,
        options: options
      })
    } else
      input
        && selectRules.push({
          label: ruleLabel || "",
          $label: labelElement,
          required: isRequired,
          type: _enums.FIELD_TYPE.SEARCH,
          $input: container,
          options: []
        })
  }
  return selectRules
}
async function getFormSnapshot(rules, _options) {
  let snapshot = {};
  for (let rule of rules)
    if (rule && rule.type) {
      if (rule.type === _enums.FIELD_TYPE.TEXT) {
        let textInput = rule.$input;
        if (!textInput) continue;
        if (textInput.classList.contains((0, _rulesContract.phone).itiSearchInputClass())) {
          let itiContainer = textInput.closest((0, _rulesContract.phone).itiContainer()),
            realPhoneInput = itiContainer?.querySelector(_rulesContract.phone.itiRealInputStrict());
          realPhoneInput && (textInput = realPhoneInput)
        }
        snapshot[rule.label] = textInput.value.trim()
      }
      if (rule.type === _enums.FIELD_TYPE.SELECT) {
        let selectInput = rule.$input;
        if (!selectInput) continue;
        if ("SELECT" === selectInput.tagName) {
          let selectElement = selectInput;
          snapshot[rule.label] = selectElement.options[selectElement.selectedIndex]?.text?.trim() || ""
        } else {
          let reactSelectValue = selectInput.querySelector(_rulesContract.reactSelect.singleValue())?.textContent,
            select2Value = selectInput.querySelector(_rulesContract.select2.chosen())?.textContent;
          snapshot[rule.label] = (reactSelectValue || select2Value || "").trim()
        }
      }
      if (rule.type === _enums.FIELD_TYPE.CHECKBOX) {
        let checkboxRule = rule;
        if (!checkboxRule.$checkboxs || 0 === checkboxRule.$checkboxs.length) continue;
        let checkedLabels = [];
        for (let checkbox of checkboxRule.$checkboxs)
          if (checkbox.checked) {
            let optionLabel = (0, _xpath.getFirstOrderedNodeSafe)(
              (0, _rulesContract.extraction).optionLabelByInputXp(checkbox.id),
              checkbox
            );
            optionLabel && optionLabel.textContent && checkedLabels.push(optionLabel.textContent.trim())
          }
        snapshot[rule.label] = checkedLabels
      }
      if (rule.type === _enums.FIELD_TYPE.SEARCH) {
        let searchRule = rule;
        if (!searchRule.$input) continue;
        let singleValue = (0, _xpath.getFirstOrderedNodeSafe)(
          (0, _rulesContract.reactSelect).singleValueXp(),
          searchRule.$input
        );
        if (singleValue) {
          snapshot[rule.label] = (singleValue?.textContent?.trim() || "").replace(/\s+/g, " ");
          continue
        }
        let multiValueLabels = (0, _xpath.getOrderedNodesSafe)(
          (0, _rulesContract.reactSelect).multiValueLabelXp(),
          searchRule.$input
        );
        if (multiValueLabels && multiValueLabels.length > 0) {
          snapshot[rule.label] = multiValueLabels.map(valueLabel => valueLabel?.textContent?.trim()).filter(valueText => !!valueText);
          continue
        }
      }
    }
  return snapshot
}
function cleanLabelText(text) {
  return text ? text.replace(/\*/g, "").trim().replace(/\s+/g, " ") : ""
}
function resolveEducationSnapshotIndex(row, rowIndex, options) {
  if (!options.markEducationRows && !options.includeEducationSnapshotIndex) return null;
  let indexAttribute = row.getAttribute(_snapshotAlignment.GREENHOUSE_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE);
  if (options.markEducationRows
    && (indexAttribute = String(rowIndex),
      row.setAttribute(
        _snapshotAlignment.GREENHOUSE_EDUCATION_SNAPSHOT_INDEX_ATTRIBUTE,
        indexAttribute
      )),
    !options.includeEducationSnapshotIndex || !indexAttribute)
    return null;
  let snapshotIndex = Number(indexAttribute);
  return Number.isInteger(snapshotIndex) && snapshotIndex >= 0 ? snapshotIndex : null
}
function getEduSnapshot(options = {}) {
  let educationSnapshots = [],
    educationSection = document.querySelector((0, _rulesContract.sections).educationCss());
  if (educationSection) {
    let educationRows = educationSection.querySelectorAll((0, _rulesContract.sections).educationRowCss());
    educationRows.forEach((row, rowIndex) => {
      let rowSnapshot = {},
        snapshotIndex = resolveEducationSnapshotIndex(row, rowIndex, options),
        educationTrace = (0, _educationItemTrace.getEducationTraceForRow)(row, {
          attributes: _snapshotAlignment.GREENHOUSE_EDUCATION_TRACE_ATTRIBUTES,
          includeEducationTrace: options.includeEducationTrace,
          markEducationRows: options.markEducationRows,
          runId: options.educationTraceRunId,
          snapshotIndex: rowIndex
        }),
        readSelectField = selector => {
          let fieldElement = row.querySelector(selector);
          if (fieldElement) {
            let fieldId = fieldElement.getAttribute("id") || "";
            fieldId.startsWith((0, _rulesContract.snapshot).select2IdPrefix())
              && (fieldId = fieldId.slice((0, _rulesContract.snapshot).select2IdPrefix().length));
            let fieldLabel = row.querySelector(`label[for="${fieldId}"]`),
              labelText = cleanLabelText(fieldLabel?.textContent);
            if (labelText) {
              let chosenElement = fieldElement.querySelector((0, _rulesContract.select2).chosen()),
                fieldValue = "";
              chosenElement
                ? (fieldValue = chosenElement.textContent?.trim() || "",
                  (0, _rulesContract.synth).placeholderValuePrefixes().some(prefix => fieldValue.startsWith(prefix))
                    && (fieldValue = ""))
                : fieldElement instanceof HTMLInputElement && (fieldValue = fieldElement.value),
                rowSnapshot[labelText] = fieldValue
            }
          }
        };
      readSelectField((0, _rulesContract.snapshot).schoolCss()),
        readSelectField((0, _rulesContract.snapshot).degreeCss()),
        readSelectField((0, _rulesContract.snapshot).disciplineCss());
      let startLegend = row.querySelector((0, _rulesContract.snapshot).startLegendCss());
      if (startLegend) {
        let startLabel = cleanLabelText(startLegend.textContent);
        if (startLabel) {
          let startMonthInput = row.querySelector((0, _rulesContract.snapshot).dateStartMonthCss()),
            startYearInput = row.querySelector((0, _rulesContract.snapshot).dateStartYearCss()),
            startDate = "";
          (startMonthInput || startYearInput)
            && "/" == (startDate = `${startMonthInput?.value || ""}/${startYearInput?.value || ""}`)
            && (startDate = ""),
            rowSnapshot[startLabel] = startDate
        }
      }
      let endLegend = row.querySelector((0, _rulesContract.snapshot).endLegendCss());
      if (endLegend) {
        let endLabel = cleanLabelText(endLegend.textContent);
        if (endLabel) {
          let endMonthInput = row.querySelector((0, _rulesContract.snapshot).dateEndMonthCss()),
            endYearInput = row.querySelector((0, _rulesContract.snapshot).dateEndYearCss()),
            endDate = "";
          (endMonthInput || endYearInput)
            && "/" == (endDate = `${endMonthInput?.value || ""}/${endYearInput?.value || ""}`)
            && (endDate = ""),
            rowSnapshot[endLabel] = endDate
        }
      }
      Object.keys(rowSnapshot).length > 0
        && (null !== snapshotIndex && (rowSnapshot[_snapshotAlignment.GREENHOUSE_EDUCATION_SNAPSHOT_INDEX_KEY] = snapshotIndex),
          educationTrace && (rowSnapshot[_educationItemTrace.EDUCATION_TRACE_KEY] = educationTrace),
          educationSnapshots.push(rowSnapshot))
    })
  }
  let educationContainerV2 = document.querySelector((0, _rulesContract.sections).educationContainerV2Css());
  if (educationContainerV2) {
    let educationForms = educationContainerV2.querySelectorAll((0, _rulesContract.sections).educationFormV2Css());
    educationForms.forEach((form, formIndex) => {
      let formSnapshot = {},
        snapshotIndex = resolveEducationSnapshotIndex(form, formIndex, options),
        educationTrace = (0, _educationItemTrace.getEducationTraceForRow)(form, {
          attributes: _snapshotAlignment.GREENHOUSE_EDUCATION_TRACE_ATTRIBUTES,
          includeEducationTrace: options.includeEducationTrace,
          markEducationRows: options.markEducationRows,
          runId: options.educationTraceRunId,
          snapshotIndex: formIndex
        }),
        readFieldByIdPrefix = idPrefix => {
          let fieldLabel = form.querySelector((0, _rulesContract.snapshot).labelByIdPrefix(idPrefix));
          if (!fieldLabel) return;
          let labelText = cleanLabelText(fieldLabel?.textContent);
          if (!labelText) return;
          let fieldValue = "",
            selectContainer = fieldLabel.closest((0, _rulesContract.reactSelect).container());
          if (selectContainer) fieldValue = selectContainer.querySelector(_rulesContract.reactSelect.singleValue())?.textContent?.trim() || "";
          else {
            let inputId = fieldLabel.getAttribute("for");
            if (inputId) {
              let input = form.querySelector(`#${CSS.escape(inputId)}`);
              input && (fieldValue = input.value || "")
            }
          }
          labelText && (formSnapshot[labelText] = fieldValue)
        };
      for (let eduIdPrefix of (0, _rulesContract.snapshot).v2EduIdPrefixes())
        readFieldByIdPrefix(eduIdPrefix);
      Object.keys(formSnapshot).length > 0
        && (null !== snapshotIndex && (formSnapshot[_snapshotAlignment.GREENHOUSE_EDUCATION_SNAPSHOT_INDEX_KEY] = snapshotIndex),
          educationTrace && (formSnapshot[_educationItemTrace.EDUCATION_TRACE_KEY] = educationTrace),
          educationSnapshots.push(formSnapshot))
    })
  }
  return educationSnapshots
}
function getEmploymentSnapshot() {
  let employmentSnapshots = [],
    employmentSection = document.querySelector((0, _rulesContract.sections).employmentCss());
  if (employmentSection) {
    let employmentRows = employmentSection.querySelectorAll((0, _rulesContract.sections).employmentRowCss());
    employmentRows.forEach(row => {
      let rowSnapshot = {},
        readInputField = (idSubstring, fallbackLabel) => {
          let input = row.querySelector((0, _rulesContract.snapshot).inputByIdSubstr(idSubstring));
          if (input) {
            let inputId = input.id,
              inputLabel = row.querySelector(`label[for="${inputId}"]`),
              labelText = cleanLabelText(inputLabel?.textContent) || fallbackLabel;
            rowSnapshot[labelText] = input.value
          }
        };
      for (let[inputIdKey, defaultLabel]of Object.entries((0, _rulesContract.snapshot).employmentInputLabels()))
        readInputField(inputIdKey, defaultLabel);
      let startMonthInput = row.querySelector((0, _rulesContract.snapshot).dateStartMonthCss()),
        startYearInput = row.querySelector((0, _rulesContract.snapshot).dateStartYearCss());
      if (startMonthInput || startYearInput) {
        let startLabel = "Start Date",
          startLegendLabel = startMonthInput?.parentElement?.querySelector("legend label")
            || startYearInput?.parentElement?.querySelector("legend label");
        startLegendLabel && (startLabel = cleanLabelText(startLegendLabel.textContent) || startLabel),
          rowSnapshot[startLabel] = `${startMonthInput?.value || ""}/${startYearInput?.value || ""}`
      }
      let endMonthInput = row.querySelector((0, _rulesContract.snapshot).dateEndMonthCss()),
        endYearInput = row.querySelector((0, _rulesContract.snapshot).dateEndYearCss());
      if (endMonthInput || endYearInput) {
        let endLabel = "End Date",
          endLegendLabel = endMonthInput?.parentElement?.querySelector("legend label")
            || endYearInput?.parentElement?.querySelector("legend label");
        endLegendLabel && (endLabel = cleanLabelText(endLegendLabel.textContent) || endLabel),
          rowSnapshot[endLabel] = `${endMonthInput?.value || ""}/${endYearInput?.value || ""}`
      }
      let currentInput = row.querySelector((0, _rulesContract.snapshot).employmentCurrentInput());
      if (currentInput) {
        let currentInputId = currentInput.id,
          currentLabel = row.querySelector((0, _rulesContract.snapshot).labelCurrentFor(currentInputId))
            || row.querySelector(`label[for="${currentInputId}"]`),
          currentLabelText = cleanLabelText(currentLabel?.textContent) || "Current Role",
          currentKey = "End Date" === currentLabelText ? "Current Role" : currentLabelText;
        rowSnapshot[currentKey] = currentInput.checked
      }
      Object.keys(rowSnapshot).length > 0 && employmentSnapshots.push(rowSnapshot)
    })
  }
  let employmentContainerV2 = document.querySelector((0, _rulesContract.sections).employmentContainerV2Css());
  if (employmentContainerV2) {
    let employmentForms = employmentContainerV2.querySelectorAll((0, _rulesContract.sections).employmentFormV2Css());
    employmentForms.forEach(form => {
      let formSnapshot = {},
        readField = (idPrefix, fallbackLabel) => {
          let fieldLabel = form.querySelector((0, _rulesContract.snapshot).labelByIdPrefix(idPrefix)),
            labelText = cleanLabelText(fieldLabel?.textContent) || fallbackLabel;
          if (fieldLabel || fallbackLabel) {
            let fieldValue = "";
            if (idPrefix.includes((0, _rulesContract.snapshot).currentRoleIdToken())) {
              let currentCheckbox = form.querySelector((0, _rulesContract.snapshot).inputByIdPrefix(idPrefix));
              if (currentCheckbox && (fieldValue = currentCheckbox.checked, !fieldLabel)) {
                let checkboxLabel = form.querySelector(`label[for="${currentCheckbox.id}"]`);
                if (checkboxLabel) {
                  formSnapshot[cleanLabelText(checkboxLabel.textContent) || fallbackLabel] = fieldValue;
                  return
                }
              }
            } else if (fieldLabel) {
              let selectContainer = fieldLabel.closest((0, _rulesContract.reactSelect).container());
              if (selectContainer)
                fieldValue = selectContainer.querySelector(_rulesContract.reactSelect.singleValue())?.textContent?.trim() || "",
                  (0, _rulesContract.synth).placeholderValuePrefixes().some(prefix => fieldValue.startsWith(prefix))
                    && (fieldValue = "");
              else {
                let inputId = fieldLabel.getAttribute("for");
                if (inputId) {
                  let input = form.querySelector(`#${inputId}`);
                  fieldValue = input?.value || ""
                }
              }
            }
            formSnapshot[labelText] = fieldValue
          }
        };
      for (let[fieldIdPrefix, defaultLabel]of Object.entries((0, _rulesContract.snapshot).v2EmploymentInputLabels()))
        readField(fieldIdPrefix, defaultLabel);
      let startMonthLabel = form.querySelector((0, _rulesContract.snapshot).labelByIdPrefix("start-date-month")),
        startMonth = startMonthLabel?.closest(_rulesContract.reactSelect.container())?.querySelector(_rulesContract.reactSelect.singleValue())?.textContent?.trim()
          || "",
        startYearLabel = form.querySelector((0, _rulesContract.snapshot).labelByIdPrefix("start-date-year")),
        startYearInput = startYearLabel ? form.querySelector(`#${startYearLabel.getAttribute("for")}`) : null,
        startYear = startYearInput?.value || "";
      (startMonthLabel || startYearLabel) && (formSnapshot["Start Date"] = `${startMonth}/${startYear}`);
      let endMonthLabel = form.querySelector((0, _rulesContract.snapshot).labelByIdPrefix("end-date-month")),
        endMonth = endMonthLabel?.closest(_rulesContract.reactSelect.container())?.querySelector(_rulesContract.reactSelect.singleValue())?.textContent?.trim()
          || "",
        endYearLabel = form.querySelector((0, _rulesContract.snapshot).labelByIdPrefix("end-date-year")),
        endYearInput = endYearLabel ? form.querySelector(`#${endYearLabel.getAttribute("for")}`) : null,
        endYear = endYearInput?.value || "";
      (endMonthLabel || endYearLabel) && (formSnapshot["End Date"] = `${endMonth}/${endYear}`);
      let currentRoleCheckbox = form.querySelector((0, _rulesContract.snapshot).currentRoleCheckboxV2());
      if (currentRoleCheckbox) {
        let currentRoleLabel = cleanLabelText(form.querySelector(`label[for="${currentRoleCheckbox.id}"]`)?.textContent) || "Current Role";
        formSnapshot[currentRoleLabel] = currentRoleCheckbox.checked
      }
      Object.keys(formSnapshot).length > 0 && employmentSnapshots.push(formSnapshot)
    })
  }
  return employmentSnapshots
}
function getEduAndEmploymentSnapshot(options = {}) {
  let educationSnapshot = getEduSnapshot(options),
    employmentSnapshot = getEmploymentSnapshot(),
    snapshot = {};
  return (educationSnapshot && educationSnapshot.length > 0 && (snapshot.education = educationSnapshot),
    employmentSnapshot && employmentSnapshot.length > 0 && (snapshot.employment = employmentSnapshot),
    0 === Object.keys(snapshot).length)
    ? null
    : snapshot
}
