var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getFillingLabels", () => getFillingLabels),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getAllExpOrEduRulesInFill", () => getAllExpOrEduRulesInFill),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _executor = require("~contents/crawler/utils/executor"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout);
let IGNORED_LABELS = ["Password", "Confirm password"],
  SECTION_HEADINGS = ["Education", "Experience"],
  STANDALONE_SECTION_LABELS = ["High school name", "Are you applying for your first job?", "Skills (optional)"],
  PHONE_NUMBER_LABEL_XPATH = 'span[translate(normalize-space(text()), "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz") = "phone number" and following-sibling::*//input[(@inputmode="numeric" or @type="tel") and not(@type="hidden")]]',
  TEXT_INPUT_SELECTOR = 'input[type="text"], textarea',
  PHONE_INPUT_SELECTOR = 'input[inputmode="numeric"]:not([type="hidden"]), input[type="tel"]:not([type="hidden"]), input[type="text"]:not([type="hidden"]), textarea',
  PHONE_CODE_BUTTON_SELECTOR = 'button[aria-label="Code"][aria-controls*="popover"], button[role="combobox"][aria-label="Code"]',
  NAME_FIELD_DESCRIPTIONS = {
    "first name": "First name can't be in all lowercase letters.",
    "last name": "Last name can't be in all lowercase letters."
  },
  getFillingLabels = container => {
    let labels = [], nodes = [];
    for (let node of nodes = container
      ? (0, _xpath.getOrderedNodesSafe)(
        `.//span[contains(text(), "Please select one or more locations")] 
    | .//*[(self::div or self::label) and contains(@class, "x1e56ztr") and normalize-space(text())] 
    | .//div[contains(@role, "radiogroup")]/div[1]//span[normalize-space(text())]
    | .//${PHONE_NUMBER_LABEL_XPATH}`,
        container
      )
      : (0, _xpath.getOrderedNodesSafe)(`//span[contains(text(), "Please select one or more locations")] | //*[(self::div or self::label) and contains(@class, "x1e56ztr") and normalize-space(text())] | //div[contains(@role, "radiogroup")]/div[1]//span[normalize-space(text())] | //${PHONE_NUMBER_LABEL_XPATH}`)) {
      let text = node.textContent?.trim() || "";
      text && (IGNORED_LABELS.some(ignoredLabel => text.includes(ignoredLabel)) || labels.push(node))
    }
    return labels
  },
  extractRules = async() => {
    let headings = (0, _xpath.getOrderedNodes)("//h1"),
      hasSection = false,
      sectionHeading = null,
      sectionTitle = "";
    for (let heading of headings) {
      let headingText = heading.textContent?.trim() || "";
      if (SECTION_HEADINGS.includes(headingText)) {
        hasSection = true,
          sectionHeading = heading,
          sectionTitle = headingText;
        break
      }
    }
    let rules = await collectRules().then(result => result);
    if (hasSection && rules) {
      let sectionRule = buildSectionRule(rules, "Education" === sectionTitle),
        standaloneRules = getStandaloneRules(rules);
      rules = [sectionRule, ...standaloneRules].filter(Boolean)
    }
    return rules
  },
  collectRules = async container => {
    let labels = [];
    labels = container ? getFillingLabels(container) : getFillingLabels();
    let rules = [];
    for (let label of labels) {
      let extracted = await extractRuleFromLabel(label).then(result => result);
      Array.isArray(extracted) && rules.push(...extracted),
        extracted && !Array.isArray(extracted) && rules.push(extracted)
    }
    return dedupeRadioRules(rules)
  },
  dedupeRadioRules = rules => {
    let normalizeText = text => text.replace(/\s+/g, " ").trim().toLowerCase(),
      hasLabelAsOption = candidateRule => (candidateRule.options ?? []).some(option => option && normalizeText(option) === normalizeText(candidateRule.label)),
      radioRuleByParent = new Map;
    for (let rule of rules) {
      if (rule.type !== _enums.FIELD_TYPE.RADIO) continue;
      let radioRule = rule,
        radioParent = radioRule.$radioParent,
        existingRule = radioRuleByParent.get(radioParent);
      if (!existingRule) {
        radioRuleByParent.set(radioParent, radioRule);
        continue
      }
      hasLabelAsOption(existingRule) && !hasLabelAsOption(radioRule) && radioRuleByParent.set(radioParent, radioRule)
    }
    return rules.filter(rule => {
      if (rule.type !== _enums.FIELD_TYPE.RADIO) return true;
      let radioRule = rule;
      return radioRuleByParent.get(radioRule.$radioParent) === radioRule
    })
  },
  extractRuleFromLabel = async label => {
    let phoneRules = extractPhoneRules(label);
    if (phoneRules) return phoneRules;
    let radioRule = extractRadioRule(label);
    if (radioRule) return radioRule;
    let checkboxRule = extractCheckboxRule(label);
    if (checkboxRule) return checkboxRule;
    let selectRule = await extractSelectRule(label).then(result => result);
    if (selectRule) return selectRule;
    let multiSelectRule = extractMultiSelectRule(label);
    if (multiSelectRule) return multiSelectRule;
    let textRule = extractTextRule(label);
    return textRule || null
  },
  extractPhoneRules = label => {
    let labelText = getLabelText(label);
    if (!labelText || !/^phone\s*number$/i.test(labelText)) return null;
    let container = label.nextElementSibling || label.parentElement;
    if (!container) return null;
    let codeButton = container.querySelector(PHONE_CODE_BUTTON_SELECTOR),
      phoneInput = container.querySelector(PHONE_INPUT_SELECTOR),
      rules = [];
    return codeButton
      && rules.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: "Phone code",
        required: isRequired(label),
        $input: codeButton,
        $label: label
      }),
      phoneInput
        && rules.push({
          type: _enums.FIELD_TYPE.TEXT,
          label: "Phone number",
          required: isRequired(label),
          $input: phoneInput,
          $label: label
        }),
      rules.length > 0 ? rules : null
  },
  getAllExpOrEduRulesInFill = async isEducation => {
    let sectionAnchor = null, sectionNodes = null, sectionRules = [];
    if (isEducation) sectionAnchor = (0, _xpath.getFirstOrderedNodeSafe)('//span[contains(text(), "Higher education")]');
    else {
      let applyingSpan = (0, _xpath.getFirstOrderedNodeSafe)('//span[contains(text(), "Are you applying")]');
      sectionAnchor = applyingSpan?.parentElement
    }
    if (sectionAnchor
      && (sectionNodes = isEducation
        ? sectionAnchor.parentElement?.querySelectorAll(":scope > div:not([role='button'])")
        : sectionAnchor.parentElement?.querySelectorAll(":scope > div[class~='xbjudin']")),
      sectionNodes)
      for (let sectionNode of sectionNodes) {
        let rules = await collectRules(sectionNode).then(result => result),
          sectionRule = buildSectionRule(rules, isEducation);
        sectionRule && sectionRules.push(sectionRule)
      }
    return sectionRules
  },
  buildSectionRule = (rules, isEducation) => {
    let children = rules.map(rule => {
        if (!STANDALONE_SECTION_LABELS.includes(rule.label)) return rule
      }).filter(Boolean),
      options = children.map(child => ({ label: child.label, type: child.type }));
    return {
      type: isEducation ? _enums.FIELD_TYPE.EDUCATION : _enums.FIELD_TYPE.EMPLOYMENT,
      label: isEducation ? "Education" : "workExperience",
      required: true,
      children: children,
      options: options
    }
  },
  getStandaloneRules = rules => rules.map(rule => {
    if (STANDALONE_SECTION_LABELS.includes(rule.label)) return rule
  }).filter(Boolean),
  extractTextRule = label => {
    let labelText = getLabelText(label);
    if (labelText.toLowerCase().includes("date") || !labelText) return null;
    let required = isRequired(label),
      input = findInputForLabel(label);
    if (labelText && input) {
      let description = getFieldDescription(labelText);
      return {
        type: _enums.FIELD_TYPE.TEXT,
        label: labelText,
        required: required,
        $input: input,
        $label: label,
        ...description ? { description: description } : {}
      }
    }
    return null
  },
  getFieldDescription = labelText => NAME_FIELD_DESCRIPTIONS[labelText.trim().toLowerCase()],
  extractRadioRule = label => {
    let labelText = getLabelText(label);
    if (!labelText) return null;
    let required = isRequired(label), radioGroup = null, options = [];
    radioGroup = label.closest('[role="radiogroup"]');
    let radios = Array.from((0, _xpath.getOrderedNodesSafe)(".//input[@type='radio']", radioGroup));
    return 0 === radios.length
      ? null
      : (options = radios.map(radio => {
        let optionLabel = radio.parentElement?.nextElementSibling;
        return getLabelText(optionLabel)
      }),
        radioGroup && options.length > 0)
        ? {
          type: _enums.FIELD_TYPE.RADIO,
          label: labelText,
          required: required,
          options: options,
          $input: radios,
          $label: label,
          $radioParent: radioGroup
        }
        : null
  },
  extractCheckboxRule = label => {
    let labelText = getLabelText(label);
    if (!labelText) return null;
    let required = isRequired(label),
      container = label.nextElementSibling,
      checkboxes = Array.from((0, _xpath.getOrderedNodesSafe)('.//input[@type="checkbox"]', container));
    if (0 === checkboxes.length
      && (checkboxes = Array.from((0, _xpath.getOrderedNodesSafe)('.//input[@type="checkbox"]', label))).length >= 0
      && (container = label),
      0 === checkboxes.length)
      return null;
    let options = checkboxes.map(checkbox => {
      let optionSpan = (0, _xpath.getFirstOrderedNodeSafe)(
        "./ancestor::label//span[normalize-space(text())]",
        checkbox
      );
      return getLabelText(optionSpan)
    });
    return (1 === options.length && null === options[0] && (options = ["yes", "no"]),
      container)
      ? {
        type: _enums.FIELD_TYPE.CHECKBOX,
        label: labelText,
        required: required,
        options: options,
        $label: label,
        $checkboxs: checkboxes
      }
      : null
  },
  extractSelectRule = async label => {
    let labelText = getLabelText(label);
    if (!labelText) return null;
    let required = isRequired(label),
      input = null,
      combobox = label.parentElement.nextElementSibling;
    if (combobox) {
      combobox.click();
      let listbox = await (0, _getTargetOrTimeoutDefault.default)(
        () => (0, _xpath.getFirstOrderedNodeSafe)("//div[contains(@role, 'listbox') and contains(@aria-label, Degree)]"),
        () => false,
        10
      );
      if (listbox) {
        let optionNodes = (0, _xpath.getOrderedNodesSafe)('.//div[@role="option"]', listbox),
          options = optionNodes.map(optionNode => optionNode.textContent?.trim() || "").filter(text => "" !== text);
        return combobox.click(),
          await (0, _executor.delay)(100),
          {
            type: _enums.FIELD_TYPE.SELECT,
            label: labelText,
            required: required,
            options: options,
            $input: input,
            $label: label
          }
      }
    }
    return null
  },
  extractMultiSelectRule = label => {
    let labelText = getLabelText(label);
    if (!labelText) return null;
    let required = isRequired(label), select = null;
    if (label instanceof HTMLLabelElement && label.htmlFor) {
      let labeledElement = document.getElementById(label.htmlFor);
      labeledElement && "SELECT" === labeledElement.tagName && labeledElement.multiple && (select = labeledElement)
    }
    if (!select) {
      let sibling = label.nextElementSibling;
      sibling && "SELECT" === sibling.tagName && sibling.multiple && (select = sibling)
    }
    if (!select) {
      let parent = label.parentElement;
      parent && (select = parent.querySelector("select[multiple]"))
    }
    if (select) {
      let options = Array.from(select.options).map(option => option.textContent?.trim() || "").filter(text => "" !== text);
      return {
        type: _enums.FIELD_TYPE.MULTI_SELECT,
        label: labelText,
        required: required,
        options: options,
        $input: select,
        $label: label
      }
    }
    return null
  },
  isRequired = _label => true,
  getLabelText = element => {
    let text = element.textContent?.replace(/\s*\*\s*/g, "").trim() || "";
    return (text = (text = (text = text.replace(/\s*\*\s*$/, "").trim()).replace(/\s*\(required\)\s*$/i, "").trim()).replace(
          /\s*\(mandatory\)\s*$/i,
          ""
        )
        .trim())
      || null
  },
  findInputForLabel = label => {
    let input = null, labelText = getLabelText(label) || "";
    return /phone/i.test(labelText)
        && (input = label.querySelector(PHONE_INPUT_SELECTOR)
          || label.nextElementSibling?.querySelector(PHONE_INPUT_SELECTOR)
          || label.parentElement?.querySelector(PHONE_INPUT_SELECTOR))
      || (input = label.parentElement?.nextElementSibling?.querySelector(TEXT_INPUT_SELECTOR))
      ? input
      : input = (0, _xpath.getFirstOrderedNodeSafe)(
        './following-sibling::div//button[contains(@aria-controls, "popover")]',
        label
      )
  };
async function getFormSnapshot() {
  let snapshot = {}, visitedInputs = new Set;
  if (await getWorkExperienceSnapshot()) return await getWorkExperienceSnapshot();
  if (await getEducationSnapshot()) return await getEducationSnapshot();
  let labels = (0, _xpath.getOrderedNodesSafe)(`//*[(self::div or self::label) and contains(@class, "x1e56ztr") and normalize-space(text())] | //${PHONE_NUMBER_LABEL_XPATH}`);
  for (let label of labels) {
    let labelText = getLabelText(label);
    if (!labelText || IGNORED_LABELS.some(ignoredLabel => labelText.includes(ignoredLabel))) continue;
    let input = findInputForLabel(label);
    if (input) {
      if ("INPUT" === input.tagName || "TEXTAREA" === input.tagName) {
        let textInput = input;
        if ("hidden" === textInput.type || "file" === textInput.type || "password" === textInput.type) continue;
        snapshot[labelText] = textInput.value || "",
          textInput instanceof HTMLInputElement && visitedInputs.add(textInput)
      } else if ("BUTTON" === input.tagName) {
        let buttonText = input.textContent?.trim() || "";
        buttonText && "Select" !== buttonText && "" !== buttonText && (snapshot[labelText] = buttonText)
      }
    }
  }
  let checkboxGroups = new Map,
    checkboxes = (0, _xpath.getOrderedNodesSafe)('//input[@type="checkbox"]');
  for (let checkbox of checkboxes) {
    if (visitedInputs.has(checkbox)) continue;
    let labelSpan = (0, _xpath.getFirstOrderedNodeSafe)(
        "./ancestor::label//span[normalize-space(text())][last()]",
        checkbox
      ),
      optionText = labelSpan?.textContent?.trim();
    if (!optionText) continue;
    let groupLabel = "Other checkboxes",
      checkboxLabel = checkbox.closest("label"),
      list = checkboxLabel?.closest('[role="list"]');
    if (list) {
      let listContainer = list.parentElement?.parentElement;
      if (listContainer) {
        let spans = listContainer.querySelectorAll("span");
        for (let span of spans) {
          let spanText = span.textContent?.trim();
          if (spanText
            && (spanText.length > 10 || spanText.includes("Please") || spanText.includes("select"))
            && span.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING) {
            groupLabel = getLabelText(span) || groupLabel;
            break
          }
        }
      }
    }
    if ("Other checkboxes" === groupLabel) {
      let ancestor = checkboxLabel?.parentElement;
      for (; ancestor && ancestor !== document.body;) {
        let previousSiblings = [],
          previousSibling = ancestor.previousElementSibling;
        for (; previousSibling && previousSiblings.length < 5;)
          previousSiblings.push(previousSibling),
            previousSibling = previousSibling.previousElementSibling;
        for (let sibling of previousSiblings) {
          let headingElement = sibling.querySelector
            ? sibling.querySelector('[class*="x1e56ztr"]')
            : sibling.matches && sibling.matches('[class*="x1e56ztr"]') ? sibling : null;
          if (headingElement && headingElement.textContent?.trim()) {
            groupLabel = getLabelText(headingElement) || groupLabel;
            break
          }
        }
        if ("Other checkboxes" !== groupLabel) break;
        ancestor = ancestor.parentElement
      }
    }
    checkbox.checked
      && (checkboxGroups.has(groupLabel) || checkboxGroups.set(groupLabel, []),
        checkboxGroups.get(groupLabel).push(optionText)),
      visitedInputs.add(checkbox)
  }
  checkboxGroups.forEach((values, groupName) => {
    snapshot[groupName] = values
  });
  let radioGroups = (0, _xpath.getOrderedNodesSafe)('//div[@role="radiogroup"]');
  for (let radioGroup of radioGroups) {
    let questionSpan = (0, _xpath.getFirstOrderedNodeSafe)(".//span[normalize-space(text())]", radioGroup),
      question = questionSpan ? getLabelText(questionSpan) : null;
    if (!question) continue;
    let radios = (0, _xpath.getOrderedNodesSafe)('.//input[@type="radio"]', radioGroup);
    for (let radio of radios)
      if (radio.checked) {
        let optionLabel = radio.parentElement?.nextElementSibling,
          answer = optionLabel ? getLabelText(optionLabel) : radio.value;
        snapshot[question] = answer || "", visitedInputs.add(radio);
        break
      }
  }
  let selects = (0, _xpath.getOrderedNodesSafe)("//select");
  for (let select of selects) {
    let selectLabel = "";
    if (select.id) {
      let forLabel = document.querySelector(`label[for="${select.id}"]`);
      forLabel && (selectLabel = getLabelText(forLabel) || "")
    }
    if (!selectLabel && select.name && (selectLabel = select.name),
      selectLabel) {
      if (select.multiple) {
        let selectedValues = Array.from(select.selectedOptions).map(option => option.textContent?.trim() || option.value);
        snapshot[selectLabel] = selectedValues
      } else {
        let selectedOption = select.selectedOptions[0];
        snapshot[selectLabel] = selectedOption ? selectedOption.textContent?.trim() || selectedOption.value : ""
      }
    }
  }
  return snapshot
}
let getWorkExperienceSnapshot = async() => {
    let fieldXpaths = {
        Position: ".//label[text()='Position']/following-sibling::div/button",
        Location: ".//div[text()='Location']/parent::div/following-sibling::div//input",
        "Start (MM/YYYY)": ".//div[text()='Start (MM/YYYY)']/following::input[1]",
        "End (MM/YYYY)": ".//div[text()='End (MM/YYYY)']/following::input[1]",
        Description: ".//div[text()='Description']/following::textarea[1]",
        "Employer name": ".//label[text()='Employer name']/following-sibling::div/button",
        "I currently work here": ".//input[@type='checkbox']"
      },
      snapshot = {},
      sections = (0, _xpath.getOrderedNodes)("//h1[text()='Experience']/following-sibling::div//div[@class[contains(., 'xbjudin')]]");
    if (0 === sections.length) return null;
    for (let section of sections) {
      let entry = {};
      for (let[field, xpath]of Object.entries(fieldXpaths)) {
        let element = (0, _xpath.getFirstOrderedNodeSafe)(xpath, section);
        if (element) {
          let value = "";
          "INPUT" === element.tagName || "TEXTAREA" === element.tagName
            ? ("checkbox" === element.type && (value = element.checked ? "Yes" : "No"),
              value = element.value)
            : "BUTTON" === element.tagName && (value = element.textContent?.trim() || ""),
            entry[field] = value
        }
      }
      snapshot[`WorkExperience_${Object.keys(snapshot).length + 1}`] = entry
    }
    return snapshot
  },
  getEducationSnapshot = async() => {
    let fieldXpaths = {
        "School name": ".//label[text()='School name']/following-sibling::div/button",
        Degree: ".//div[text()='Degree']/following::div[@role='combobox'][1]/div[1]",
        "Concentration 1": "(.//div[text()='Concentration'])[1]/ancestor::label//input",
        "Concentration 2": "(.//div[text()='Concentration'])[2]/ancestor::label//input"
      },
      snapshot = {},
      sections = (0, _xpath.getOrderedNodes)("//h1[text()='Education']/following-sibling::div//div[@class[contains(., 'xbjudin')]]");
    if (0 === sections.length) return null;
    for (let section of sections) {
      let entry = {};
      for (let[field, xpath]of Object.entries(fieldXpaths)) {
        let element = (0, _xpath.getFirstOrderedNodeSafe)(xpath, section);
        if (element) {
          let value = "";
          "INPUT" === element.tagName || "TEXTAREA" === element.tagName
            ? value = element.value
            : ("BUTTON" === element.tagName || "DIV" === element.tagName) && (value = element.textContent?.trim() || ""),
            entry[field] = value
        }
      }
      snapshot[`Education_${Object.keys(snapshot).length + 1}`] = entry
    }
    return snapshot
  }
