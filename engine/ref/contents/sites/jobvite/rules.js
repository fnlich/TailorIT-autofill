var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getJobvitePrescreenSectionTitle",
    () => getJobvitePrescreenSectionTitle
  ),
  parcelHelpers.export(
    exports,
    "isInsideUnsupportedJobviteReferenceSection",
    () => isInsideUnsupportedJobviteReferenceSection
  ),
  parcelHelpers.export(exports, "groupWorkHistoryElements", () => groupWorkHistoryElements),
  parcelHelpers.export(
    exports,
    "groupJobviteEmploymentSections",
    () => groupJobviteEmploymentSections
  ),
  parcelHelpers.export(exports, "getRules", () => getRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums"),
  _xpath = require("~core/xpath");
let getFieldLabels = () => {
    let labelXpath = `//label[@class='jv-form-field-label ng-binding ng-scope'] |
  //label[@for='jv-country-select'] |
  //legend[@class='jv-form-field-legend ng-binding'] |
  //span[@class='ng-binding ng-scope']`,
      labels = (0, _xpath.getOrderedNodes)(labelXpath);
    return labels
  },
  WORK_HISTORY_TITLE = "work history",
  PREVIOUS_EMPLOYMENT_TITLE_REGEX = /^previous employment(?: \d+)?:?$/,
  EMPLOYER_LABEL_PREFIXES = ["company name", "name of company", "employer name", "most recent employer"],
  SECTION_TITLE_SELECTORS = [":scope > .jv-prescreen-element-sectiontitle", ":scope > .jv-prescreen-section-header"],
  UNSUPPORTED_REFERENCE_TITLES = new Set(["business/professional references", "business references", "professional references", "references"]),
  normalizeText = text => text?.replaceAll("*", "").replace(/\s+/g, " ").trim().toLowerCase() || "",
  getJobvitePrescreenSectionTitle = section => {
    for (let selector of SECTION_TITLE_SELECTORS) {
      let title = section.querySelector(selector)?.textContent;
      if (title) return title
    }
    return ""
  },
  isInsideUnsupportedJobviteReferenceSection = element => {
    let section = element.closest(".jv-prescreen-section");
    return UNSUPPORTED_REFERENCE_TITLES.has(normalizeText(section ? getJobvitePrescreenSectionTitle(section) : ""))
  },
  isHorizontalLine = element => element.classList.contains("jv-prescreen-element-horizontalline"),
  isEmployerHeading = element => element.classList.contains("jv-prescreen-element-rightcolumntext")
    && /\bemployer\b/.test(normalizeText(element.textContent)),
  hasEmployerField = elements => elements.some(element => EMPLOYER_LABEL_PREFIXES.some(prefix => normalizeText(element.textContent).startsWith(prefix))),
  groupWorkHistoryElements = elements => {
    let headingIndexes = elements.flatMap((element, index) => isEmployerHeading(element) ? [index] : []);
    if (headingIndexes.length > 0) {
      let groupSize = headingIndexes.length > 1 ? headingIndexes[1] - headingIndexes[0] : undefined;
      return headingIndexes.map((startIndex, position) => {
          let nextStartIndex = headingIndexes[position + 1],
            endIndex = nextStartIndex ?? (groupSize ? startIndex + groupSize : elements.length);
          return elements.slice(startIndex, endIndex)
        })
        .filter(hasEmployerField)
    }
    let groups = [],
      currentGroup = [],
      flushGroup = () => {
        hasEmployerField(currentGroup) && groups.push(currentGroup),
          currentGroup = []
      };
    for (let element of elements) {
      if (isHorizontalLine(element)) {
        flushGroup();
        continue
      }
      currentGroup.push(element)
    }
    return flushGroup(), groups
  },
  groupJobviteEmploymentSections = sections => sections.flatMap(({ title: title, elements: elements }) => {
    let normalizedTitle = normalizeText(title);
    return normalizedTitle === WORK_HISTORY_TITLE
      ? groupWorkHistoryElements(elements)
      : (PREVIOUS_EMPLOYMENT_TITLE_REGEX.test(normalizedTitle) || "employment" === normalizedTitle)
        && hasEmployerField(elements)
        ? [elements]
        : []
  }),
  getEmploymentElementGroups = () => {
    let sections = Array.from(document.querySelectorAll(".jv-prescreen-section"))
        .map(section => ({
          title: getJobvitePrescreenSectionTitle(section),
          elements: Array.from(section.children).filter(child => child.classList.contains("jv-prescreen-element"))
        })),
      employmentGroups = groupJobviteEmploymentSections(sections);
    return sections.length > 0
      && console.info("[Jobvite][Employment] inspected prescreen sections", {
        sectionCount: sections.length,
        recognizedRowCount: employmentGroups.length
      }),
      employmentGroups
  },
  getFromToRules = element => {
    if (!element.classList.contains("jv-prescreen-element-fromto")) return [];
    let labelText = element.querySelector("p .ng-binding")?.textContent || "",
      labels = labelText.split("/").map(label => label.trim()).filter(Boolean),
      inputs = Array.from(element.querySelectorAll('input[type="text"]'));
    return inputs.slice(0, labels.length)
      .map((input, index) => ({
        type: _enums.FIELD_TYPE.TEXT,
        label: labels[index],
        required: input.required,
        $input: input,
        $label: element
      }))
  },
  getEmploymentRules = () => {
    let employmentGroups = getEmploymentElementGroups(),
      employmentRules = employmentGroups.flatMap(group => {
        let childRules = [];
        for (let element of group) {
          let fromToRules = getFromToRules(element);
          if (fromToRules.length > 0) {
            childRules.push(...fromToRules);
            continue
          }
          let labels = Array.from(element.querySelectorAll("label.jv-form-field-label, legend.jv-form-field-legend"));
          for (let label of labels) {
            let rule = getRuleFromLabel(label);
            rule && childRules.push(rule)
          }
        }
        return 0 === childRules.length
          ? []
          : [
            {
              type: _enums.FIELD_TYPE.EMPLOYMENT,
              label: "Employment",
              required: childRules.some(childRule => childRule.required),
              $input: group[0],
              $label: group[0],
              children: childRules,
              options: childRules.map(childRule => ({
                type: childRule.type,
                label: childRule.label,
                options: childRule.options || []
              }))
            }
          ]
      });
    return employmentRules.length > 0
      && console.info("[Jobvite][Employment] extracted structured Work History", {
        rowCount: employmentRules.length,
        childCounts: employmentRules.map(rule => rule.children?.length ?? 0)
      }),
      employmentRules
  },
  getRuleFromLabel = label => {
    let textRule = getTextRule(label);
    if (textRule) return textRule;
    let selectRule = getSelectRule(label);
    if (selectRule) return selectRule;
    let checkboxRule = getCheckboxRule(label);
    if (checkboxRule) return checkboxRule;
    let radioRule = getRadioRule(label);
    if (radioRule) return radioRule;
    let dateRule = getDateRule(label);
    return dateRule || null
  },
  getRules = async() => {
    let labels = getFieldLabels(),
      employmentElements = new Set(getEmploymentElementGroups().flat()),
      rules = [];
    for (let label of labels) {
      if (isInsideUnsupportedJobviteReferenceSection(label)) continue;
      let prescreenElement = label.closest?.(".jv-prescreen-element");
      if (prescreenElement && employmentElements.has(prescreenElement)) continue;
      let rule = getRuleFromLabel(label);
      rule && rules.push(rule)
    }
    return rules.push(...getEmploymentRules()), rules
  },
  getTextRule = label => {
    let labelText = getLabelText(label),
      input = (0, _xpath.getFirstOrderedNode)(
        './following-sibling::div[1]//input[@type="text" or @type="email" or @type="tel" or @type="number"] | ./following-sibling::div[1]//textarea',
        label
      );
    return input ? {
      type: _enums.FIELD_TYPE.TEXT,
      label: labelText,
      required: isRequired(label),
      $input: input,
      $label: label
    } : null
  },
  getRadioRule = label => {
    let labelText = getLabelText(label),
      radios = (0, _xpath.getOrderedNodes)('./following-sibling::label//input[@type="radio"]', label);
    if (radios.length > 0) {
      let options = radios.map(node => {
        let radio = node,
          optionLabel = radio.closest("label") || radio.nextElementSibling;
        return optionLabel?.textContent?.trim() || ""
      });
      return {
        type: _enums.FIELD_TYPE.RADIO,
        label: labelText,
        required: isRequired(label),
        $label: label,
        options: options,
        $radioParent: label,
        $input: radios
      }
    }
    return null
  },
  getSelectRule = label => {
    let labelText = getLabelText(label),
      selectNode = (0, _xpath.getFirstOrderedNode)(
        "./following-sibling::div//select | ../following-sibling::select",
        label
      );
    if (selectNode) {
      let select = selectNode, options = getSelectOptions(select);
      return {
        type: _enums.FIELD_TYPE.SELECT,
        label: labelText,
        required: isRequired(label),
        $input: select,
        options: options,
        $label: label
      }
    }
    return null
  },
  getCheckboxRule = label => {
    let labelText = getLabelText(label),
      checkboxes = (0, _xpath.getOrderedNodes)('./following-sibling::label//input[@type="checkbox"]', label);
    if (checkboxes.length > 0) {
      let options = checkboxes.map(node => {
        let checkbox = node,
          optionLabel = checkbox.closest("label") || checkbox.nextElementSibling;
        return optionLabel?.textContent?.trim() || ""
      });
      return {
        type: _enums.FIELD_TYPE.CHECKBOX,
        label: labelText,
        required: isRequired(label),
        $label: label,
        options: options,
        $checkboxs: checkboxes
      }
    }
    return null
  },
  getDateRule = label => {
    let labelText = getLabelText(label),
      input = (0, _xpath.getFirstOrderedNode)('./following-sibling::div[1]//input[@type="date"]', label);
    return input ? {
      type: _enums.FIELD_TYPE.DATE,
      label: labelText,
      required: isRequired(label),
      $input: input,
      $label: label
    } : null
  },
  getLabelText = label => label?.textContent?.replaceAll("*", "").trim() || "",
  isRequired = label => {
    let requiredXpath = ".//span[contains(@class, 'jv-required-label')]",
      requiredMark = (0, _xpath.getFirstOrderedNode)(requiredXpath, label);
    return !!requiredMark
  },
  getSelectOptions = select => Array.from(select.options).map(option => option.text.trim()),
  getFormSnapshot = async() => {
    let labels = getFieldLabels(), snapshot = {};
    for (let node of labels) {
      let label = node;
      if (isInsideUnsupportedJobviteReferenceSection(label)) continue;
      let labelText = getLabelText(label);
      if (!labelText) continue;
      let textInput = (0, _xpath.getFirstOrderedNode)(
        './following-sibling::div[1]//input[@type="text" or @type="email" or @type="tel" or @type="number"] | ./following-sibling::div[1]//textarea',
        label
      );
      if (textInput) {
        snapshot[labelText] = textInput.value || "";
        continue
      }
      let select = (0, _xpath.getFirstOrderedNode)(
        "./following-sibling::div//select | ../following-sibling::select",
        label
      );
      if (select) {
        let selectedOption = select.options[select.selectedIndex];
        snapshot[labelText] = selectedOption?.text?.trim() || "";
        continue
      }
      let radios = (0, _xpath.getOrderedNodes)('./following-sibling::label//input[@type="radio"]', label);
      if (radios.length > 0) {
        let checkedRadio = radios.find(radio => radio.checked);
        if (checkedRadio) {
          let optionLabel = checkedRadio.closest("label") || checkedRadio.nextElementSibling;
          snapshot[labelText] = optionLabel?.textContent?.trim() || ""
        } else snapshot[labelText] = "";
        continue
      }
      let checkboxes = (0, _xpath.getOrderedNodes)('./following-sibling::label//input[@type="checkbox"]', label);
      if (checkboxes.length > 0) {
        let checkedLabels = checkboxes.filter(checkbox => checkbox.checked)
          .map(checkbox => {
            let optionLabel = checkbox.closest("label") || checkbox.nextElementSibling;
            return optionLabel?.textContent?.trim() || ""
          });
        snapshot[labelText] = checkedLabels.join(", ");
        continue
      }
      let dateInput = (0, _xpath.getFirstOrderedNode)('./following-sibling::div[1]//input[@type="date"]', label);
      if (dateInput) {
        snapshot[labelText] = dateInput.value || "";
        continue
      }
    }
    return Object.keys(snapshot).length > 0 ? snapshot : null
  }
