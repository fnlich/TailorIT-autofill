var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getRipplingRuleForTests", () => getRipplingRuleForTests),
  parcelHelpers.export(
    exports,
    "buildRipplingPhoneRulesForTests",
    () => buildRipplingPhoneRulesForTests
  ),
  parcelHelpers.export(
    exports,
    "getRipplingPhoneCountryCodeValueForTests",
    () => getRipplingPhoneCountryCodeValueForTests
  ),
  parcelHelpers.export(
    exports,
    "getRipplingPhoneSnapshotForTests",
    () => getRipplingPhoneSnapshotForTests
  ),
  parcelHelpers.export(
    exports,
    "buildRipplingPhoneSnapshotForTests",
    () => buildRipplingPhoneSnapshotForTests
  ),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot),
  parcelHelpers.export(
    exports,
    "resolveRipplingRadioSnapshotLabel",
    () => resolveRipplingRadioSnapshotLabel
  ),
  parcelHelpers.export(exports, "getEduSnapshot", () => getEduSnapshot),
  parcelHelpers.export(exports, "getEmploymentSnapshot", () => getEmploymentSnapshot),
  parcelHelpers.export(
    exports,
    "getEduAndEmploymentSnapshot",
    () => getEduAndEmploymentSnapshot
  );
var _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay");
async function extractRules() {
  let hostname = window.location.hostname;
  return hostname.includes("rippling-ats") ? extractRipplingAtsRules() : extractRipplingRules()
}
async function extractRipplingRules() {
  let rules = [],
    fieldNodes = (0, _xpath.getOrderedNodesSafe)('//*[@data-testid="field"]');
  for (let fieldNode of fieldNodes) {
    let ruleOrRules = await getRuleForRippling(fieldNode);
    ruleOrRules && (Array.isArray(ruleOrRules) ? rules.push(...ruleOrRules) : rules.push(ruleOrRules))
  }
  return rules
}
function isInEmploymentSection(element) {
  let headings = Array.from(document.querySelectorAll("h3")),
    employmentHeading = headings.find(heading => heading.textContent?.trim() === "Employment History"),
    addPositionButton = Array.from(document.querySelectorAll("button"))
      .find(button => {
        let buttonText = button.textContent?.trim() || "";
        return buttonText.includes("Add Another Position")
      });
  if (!employmentHeading || !addPositionButton) return false;
  let headingPosition = employmentHeading.compareDocumentPosition(element),
    isAfterHeading = (headingPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
  if (!isAfterHeading) return false;
  let buttonPosition = element.compareDocumentPosition(addPositionButton),
    isBeforeButton = (buttonPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
  return !!isBeforeButton
}
function isInEducationSection(element) {
  let headings = Array.from(document.querySelectorAll("h3")),
    educationHeading = headings.find(heading => heading.textContent?.trim() === "Education"),
    addEducationButton = Array.from(document.querySelectorAll("button"))
      .find(button => {
        let buttonText = button.textContent?.trim() || "";
        return buttonText.includes("Add More Education History")
      });
  if (!educationHeading || !addEducationButton) return false;
  let headingPosition = educationHeading.compareDocumentPosition(element),
    isAfterHeading = (headingPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
  if (!isAfterHeading) return false;
  let buttonPosition = element.compareDocumentPosition(addEducationButton),
    isBeforeButton = (buttonPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
  return !!isBeforeButton
}
async function extractRipplingAtsRules() {
  let rules = [],
    seenKeys = new Set,
    educationRules = [],
    employmentRules = [],
    form = document.querySelector("form#job-application-form");
  if (!form) return rules;
  let labels = Array.from(form.querySelectorAll("label[for]"));
  for (let label of labels) {
    let forId = label.getAttribute("for");
    if (!forId) continue;
    let targetElement = document.getElementById(forId);
    if (!targetElement) continue;
    label.textContent?.trim();
    let isEmploymentLabel = isInEmploymentSection(targetElement),
      isEducationLabel = isInEducationSection(targetElement);
    if (isEmploymentLabel) {
      let employmentLabelRule = await getRuleForRipplingAts(label, targetElement);
      if (employmentLabelRule) {
        let employmentLabelKey = `${employmentLabelRule.type}:${employmentLabelRule.label}`;
        seenKeys.has(employmentLabelKey) || (seenKeys.add(employmentLabelKey),
          employmentRules.push(employmentLabelRule))
      }
      continue
    }
    if (isEducationLabel) {
      let educationLabelRule = await getRuleForRipplingAts(label, targetElement);
      if (educationLabelRule) {
        let educationLabelKey = `${educationLabelRule.type}:${educationLabelRule.label}`;
        seenKeys.has(educationLabelKey) || (seenKeys.add(educationLabelKey),
          educationRules.push(educationLabelRule))
      }
      continue
    }
    let labelRule = await getRuleForRipplingAts(label, targetElement);
    if (labelRule) {
      let labelRuleKey = `${labelRule.type}:${labelRule.label}`;
      seenKeys.has(labelRuleKey) || (seenKeys.add(labelRuleKey), rules.push(labelRule))
    }
  }
  let radioContainers = Array.from(form.querySelectorAll(".yesno-field-container, .form-field-container"));
  for (let container of radioContainers) {
    let questionLabel = container.querySelector(".form-field-label, .yesno-field-label");
    if (!questionLabel) continue;
    let radioGroup = container.querySelector(".yesno-radios, .multi-option-container");
    if (!radioGroup) continue;
    let radios = Array.from(radioGroup.querySelectorAll('input[type="radio"]'));
    if (0 === radios.length) continue;
    questionLabel.textContent?.trim();
    let isEmploymentContainer = isInEmploymentSection(container),
      isEducationContainer = isInEducationSection(container);
    if (isEmploymentContainer) {
      let employmentRadioRule = await getRadioGroupRuleForRipplingAts(questionLabel, radioGroup, radios);
      if (employmentRadioRule) {
        let employmentRadioKey = `${employmentRadioRule.type}:${employmentRadioRule.label}`;
        seenKeys.has(employmentRadioKey) || (seenKeys.add(employmentRadioKey),
          employmentRules.push(employmentRadioRule))
      }
      continue
    }
    if (isEducationContainer) {
      let educationRadioRule = await getRadioGroupRuleForRipplingAts(questionLabel, radioGroup, radios);
      if (educationRadioRule) {
        let educationRadioKey = `${educationRadioRule.type}:${educationRadioRule.label}`;
        seenKeys.has(educationRadioKey) || (seenKeys.add(educationRadioKey),
          educationRules.push(educationRadioRule))
      }
      continue
    }
    let radioRule = await getRadioGroupRuleForRipplingAts(questionLabel, radioGroup, radios);
    if (radioRule) {
      let radioRuleKey = `${radioRule.type}:${radioRule.label}`;
      seenKeys.has(radioRuleKey) || (seenKeys.add(radioRuleKey), rules.push(radioRule))
    }
  }
  if (employmentRules.length > 0) {
    let employmentGroupRule = {
      type: _enums.FIELD_TYPE.EMPLOYMENT,
      label: "employment",
      children: employmentRules,
      options: [
        ...employmentRules.map(employmentChild => ({
          type: employmentChild.type,
          label: employmentChild.label,
          options: employmentChild.options
        }))
      ],
      required: false
    };
    rules.push(employmentGroupRule)
  }
  if (educationRules.length > 0) {
    let educationGroupRule = {
      type: _enums.FIELD_TYPE.EDUCATION,
      label: "Education",
      children: educationRules,
      options: [
        ...educationRules.map(educationChild => ({
          type: educationChild.type,
          label: educationChild.label,
          options: educationChild.options
        }))
      ],
      required: false
    };
    rules.push(educationGroupRule)
  }
  return rules
}
async function getRuleForRipplingAts(label, element) {
  let labelText = (label.textContent || "").trim();
  if (!(labelText = labelText.replace(/\s*\(required\)\s*/gi, "").trim())) return null;
  labelText = labelText.replace(/[\u2731*]\s*$/, "").trim();
  let isRequired = label.textContent?.toLowerCase().includes("required") || false,
    tagName = element.tagName.toLowerCase();
  if (/phone|mobile/i.test(labelText)) {
    let isSelectControl = !!element.closest(".Select")
      || element.classList.contains("Select-control")
      || "combobox" === element.getAttribute("role");
    if (isSelectControl) return null;
    if ("input" === tagName) {
      let phoneInput = element,
        phoneInputType = (phoneInput.type || "").toLowerCase();
      if ("hidden" !== phoneInputType && ("tel" === phoneInputType || "text" === phoneInputType || "number" === phoneInputType))
        return {
          type: _enums.FIELD_TYPE.TEXT,
          label: labelText,
          required: isRequired,
          $input: phoneInput,
          $label: label
        }
    }
  }
  if (element.classList.contains("Select-control")
    || "combobox" === element.getAttribute("role")
    || element.closest(".Select")) {
    let selectContainer = element.closest(".Select") || element.parentElement;
    if (!selectContainer) return console.warn("[getRuleForRipplingAts] No selectContainer found"),
      null;
    let options = [],
      selectMenu = document.querySelector(".Select-menu");
    if (selectMenu) {
      let optionNodes = selectMenu.querySelectorAll(".Select-option");
      options = Array
        .from(optionNodes)
        .map(optionNode => {
          let ariaLabel = optionNode.getAttribute("aria-label");
          return ariaLabel || (optionNode.textContent || "").trim()
        })
        .filter(optionText => optionText && "Select" !== optionText)
    } else
      try {
        let combobox = "combobox" === element.getAttribute("role") ? element : selectContainer.querySelector('input[role="combobox"]');
        if (combobox) {
          let wasExpanded = "true" === combobox.getAttribute("aria-expanded");
          if (!wasExpanded) {
            let arrowZone = selectContainer.querySelector(".Select-arrow-zone"),
              arrow = selectContainer.querySelector(".Select-arrow"),
              selectControl = selectContainer.querySelector(".Select-control");
            if (selectControl) {
              selectControl.focus(),
                await new Promise(resolve => setTimeout(resolve, 50));
              let mouseDownEvent = new MouseEvent("mousedown", { bubbles: true, cancelable: true, view: window, button: 0 }),
                mouseUpEvent = new MouseEvent("mouseup", { bubbles: true, cancelable: true, view: window, button: 0 }),
                clickEvent = new MouseEvent("click", { bubbles: true, cancelable: true, view: window, button: 0 });
              selectControl.dispatchEvent(mouseDownEvent),
                await new Promise(resolve => setTimeout(resolve, 50)),
                selectControl.dispatchEvent(mouseUpEvent),
                await new Promise(resolve => setTimeout(resolve, 50)),
                selectControl.dispatchEvent(clickEvent),
                selectControl.click()
            } else if (arrowZone) {
              arrowZone.focus(),
                await new Promise(resolve => setTimeout(resolve, 50));
              let arrowMouseDownEvent = new MouseEvent("mousedown", { bubbles: true, cancelable: true, view: window, button: 0 }),
                arrowMouseUpEvent = new MouseEvent("mouseup", { bubbles: true, cancelable: true, view: window, button: 0 }),
                arrowClickEvent = new MouseEvent("click", { bubbles: true, cancelable: true, view: window, button: 0 });
              arrowZone.dispatchEvent(arrowMouseDownEvent),
                await new Promise(resolve => setTimeout(resolve, 50)),
                arrowZone.dispatchEvent(arrowMouseUpEvent),
                await new Promise(resolve => setTimeout(resolve, 50)),
                arrowZone.dispatchEvent(arrowClickEvent),
                arrowZone.click()
            } else
              arrow ? arrow.click() : (combobox.focus(),
                await new Promise(resolve => setTimeout(resolve, 50)),
                combobox.click());
            for (let attempt = 0; attempt < 15; attempt++) {
              await new Promise(resolve => setTimeout(resolve, 100));
              let isExpanded = "true" === combobox.getAttribute("aria-expanded");
              if (isExpanded) break
            }
          }
          let comboboxId = combobox.id || "",
            ariaOwns = combobox.getAttribute("aria-owns") || "",
            menu = null;
          ariaOwns && (menu = document.getElementById(ariaOwns));
          let activeDescendant = combobox.getAttribute("aria-activedescendant") || "";
          if (!menu && activeDescendant) {
            let activeDescendantListId = activeDescendant.replace("--value", "--list");
            menu = document.getElementById(activeDescendantListId)
          }
          if (!menu && comboboxId && comboboxId.includes("--value")) {
            let comboboxListId = comboboxId.replace("--value", "--list");
            menu = document.getElementById(comboboxListId)
          }
          if (!menu) {
            let menus = document.querySelectorAll(".Select-menu");
            for (let menuCandidate of Array.from(menus)) {
              let menuElement = menuCandidate,
                menuStyle = window.getComputedStyle(menuElement);
              if ("none" !== menuStyle.display && "hidden" !== menuStyle.visibility) {
                menu = menuElement;
                break
              }
            }
          }
          if (menu || (menu = document.querySelector(".Select-menu")), menu) {
            let menuOptionNodes = menu.querySelectorAll(".Select-option");
            options = Array
              .from(menuOptionNodes)
              .map(menuOption => {
                let menuOptionLabel = menuOption.getAttribute("aria-label");
                return menuOptionLabel || (menuOption.textContent || "").trim()
              })
              .filter(menuOptionText => menuOptionText && "Select" !== menuOptionText),
              wasExpanded || (document.body.click(),
                await new Promise(resolve => setTimeout(resolve, 100)))
          } else console.warn("[getRuleForRipplingAts] Menu not found after opening")
        } else console.warn("[getRuleForRipplingAts] Combobox not found")
      } catch (error) {
        console.error("[getRuleForRipplingAts] Error opening select to get options:", error)
      }
    return {
      type: _enums.FIELD_TYPE.SELECT,
      label: labelText,
      required: isRequired,
      options: options,
      $input: selectContainer,
      $label: label
    }
  }
  if ("input" === tagName || "textarea" === tagName) {
    let textInput = element,
      textInputType = textInput.type?.toLowerCase() || "text";
    return "file" === textInputType
      ? null
      : {
        type: _enums.FIELD_TYPE.TEXT,
        label: labelText,
        required: isRequired,
        $input: textInput,
        $label: label
      }
  }
  if ("input" === tagName && "checkbox" === element.type) {
    let checkbox = element,
      checkboxLabel = checkbox.closest("label"),
      checkboxLabelText = (checkboxLabel?.textContent || labelText).trim();
    return {
      type: _enums.FIELD_TYPE.CHECKBOX,
      label: checkboxLabelText,
      required: isRequired,
      options: [checkboxLabelText],
      $checkboxs: [checkbox],
      $radioParent: checkboxLabel || label.parentElement || label,
      $input: checkbox,
      $label: label
    }
  }
  return null
}
async function getRuleForRippling(field) {
  let labelNode = (0, _xpath.getFirstOrderedNodeSafe)(
      './/span[@id and contains(@id, "-label")] | .//label',
      field
    ),
    labelText = "";
  if (labelNode && (labelText = (labelText = (labelNode.textContent || "").trim()).replace(/[\u2731*]$/, "").trim()),
    !labelText) {
    let labelledInput = (0, _xpath.getFirstOrderedNodeSafe)(
      './/input[@aria-labelledby] | .//*[@role="combobox"][@aria-labelledby]',
      field
    );
    if (labelledInput) {
      let labelledBy = labelledInput.getAttribute("aria-labelledby");
      if (labelledBy) {
        let labelIds = labelledBy.split(" ");
        for (let labelId of labelIds) {
          let labelElement = document.getElementById(labelId);
          if (labelElement && (labelText = (labelText = (labelElement.textContent || "").trim()).replace(/[\u2731*]$/, "").trim())) break
        }
      }
    }
  }
  if (!labelText) {
    let questionParagraph = null,
      fieldContainer = field.closest('[data-testid="field"]') || field,
      parentContainer = fieldContainer.parentElement;
    if (parentContainer) {
      let siblings = Array.from(parentContainer.children),
        fieldIndex = siblings.indexOf(fieldContainer);
      for (let i = fieldIndex - 1; i >= Math.max(0, fieldIndex - 3); i--) {
        let sibling = siblings[i];
        if (!sibling) continue;
        let paragraph = sibling.querySelector("p");
        if (paragraph) {
          let selectAncestor = paragraph.closest('[data-testid="select-controller"]')
            || paragraph.closest('[role="combobox"]')
            || paragraph.closest('[role="listbox"]');
          if (selectAncestor) continue;
          let paragraphText = (paragraph.textContent || "").trim();
          if (paragraphText.length > 3) {
            questionParagraph = paragraph;
            break
          }
        }
      }
    }
    if (!questionParagraph) {
      let ancestor = parentContainer;
      for (let ancestorDepth = 0; ancestorDepth < 2 && ancestor; ancestorDepth++) {
        let ancestorParent = ancestor.parentElement;
        if (!ancestorParent) break;
        let ancestorSiblings = Array.from(ancestorParent.children),
          ancestorIndex = ancestorSiblings.indexOf(ancestor);
        for (let j = ancestorIndex - 1; j >= Math.max(0, ancestorIndex - 2); j--) {
          let ancestorSibling = ancestorSiblings[j];
          if (!ancestorSibling) continue;
          let ancestorParagraph = ancestorSibling.querySelector("p");
          if (ancestorParagraph) {
            let paragraphSelectAncestor = ancestorParagraph.closest('[data-testid="select-controller"]')
              || ancestorParagraph.closest('[role="combobox"]')
              || ancestorParagraph.closest('[role="listbox"]');
            if (paragraphSelectAncestor) continue;
            let ancestorParagraphText = (ancestorParagraph.textContent || "").trim();
            if (ancestorParagraphText.length > 3) {
              questionParagraph = ancestorParagraph;
              break
            }
          }
        }
        if (questionParagraph) break;
        ancestor = ancestorParent
      }
    }
    questionParagraph
      && (labelText = (labelText = (labelText = (questionParagraph.textContent || "").trim()).replace(/<[^>]*>/g, "").trim()).replace(
          /\s*$/,
          ""
        )
        .trim())
  }
  if (!labelText) return null;
  let isRequired = !!(0, _xpath.getFirstOrderedNodeSafe)(
      './/*[@aria-required="true"] | .//span[contains(text(), "*")] | .//span[contains(text(), "✱")]',
      field
    ),
    checkboxGroup = (0, _xpath.getFirstOrderedNodeSafe)('.//*[@role="group"]', field);
  if (checkboxGroup) {
    let checkboxes = (0, _xpath.getOrderedNodesSafe)('.//*[@role="checkbox"]', checkboxGroup);
    if (checkboxes.length > 0) {
      let groupLabel = labelText,
        groupRequired = isRequired,
        groupQuestion = null,
        currentNode = field;
      for (let groupDepth = 0; groupDepth < 5 && currentNode; groupDepth++) {
        let groupParent = currentNode.parentElement;
        if (!groupParent) break;
        let groupParagraphs = Array.from(groupParent.querySelectorAll("p"));
        for (let groupParagraph of groupParagraphs) {
          let groupParagraphText = (groupParagraph.textContent || "").trim();
          if (groupParagraphText.length > 10) {
            let paragraphIndex = Array.from(groupParent.children).indexOf(groupParagraph),
              groupFieldIndex = Array.from(groupParent.children).indexOf(currentNode.closest('[data-testid="field"]') || currentNode);
            if (paragraphIndex < groupFieldIndex) {
              groupQuestion = groupParagraph;
              break
            }
          }
        }
        if (groupQuestion) break;
        currentNode = groupParent
      }
      if (groupQuestion) {
        groupLabel = (groupLabel = (groupQuestion.textContent || "").trim()).replace(/<[^>]*>/g, "").trim();
        let markerDiv = groupQuestion.querySelector("div");
        groupRequired = null !== markerDiv
      }
      let checkboxOptions = checkboxes.map(checkboxNode => {
            let checkboxLabelNode = (0, _xpath.getFirstOrderedNodeSafe)(
              './/*[@id and contains(@id, "label-")] | .//p',
              checkboxNode
            );
            return checkboxLabelNode?.textContent?.trim() || checkboxNode.textContent?.trim() || ""
          })
          .filter(checkboxOptionText => checkboxOptionText),
        checkboxInputs = (0, _xpath.getOrderedNodesSafe)('.//input[@type="checkbox"]', checkboxGroup);
      return {
        type: _enums.FIELD_TYPE.CHECKBOX,
        label: groupLabel,
        required: groupRequired,
        options: checkboxOptions,
        $radioParent: field,
        $checkboxs: checkboxInputs,
        $input: checkboxInputs[0],
        $label: groupQuestion || labelNode
      }
    }
  }
  let singleCheckbox = (0, _xpath.getFirstOrderedNodeSafe)('.//input[@type="checkbox"][@data-testid]', field);
  if (singleCheckbox) {
    let singleCheckboxLabelNode = (0, _xpath.getFirstOrderedNodeSafe)(
        './/*[@id and contains(@id, "label-")] | .//p | .//label',
        field
      ),
      singleCheckboxLabel = singleCheckboxLabelNode?.textContent?.trim() || labelText;
    return {
      type: _enums.FIELD_TYPE.CHECKBOX,
      label: singleCheckboxLabel,
      required: isRequired,
      options: [singleCheckboxLabel],
      $radioParent: field,
      $checkboxs: [singleCheckbox],
      $input: singleCheckbox,
      $label: labelNode || singleCheckboxLabelNode
    }
  }
  if (/phone|mobile/i.test(labelText)) {
    let phoneInput = (0, _xpath.getFirstOrderedNodeSafe)(
      './/*[@data-testid="phone_number"]//input[@data-input="phone_number"]',
      field
    );
    if (phoneInput) return buildPhoneRules(
      labelText,
      isRequired,
      phoneInput,
      getPhoneCountryCodeControl(field),
      labelNode
    )
  }
  if (/location/i.test(labelText)) {
    let locationInput = (0, _xpath.getFirstOrderedNodeSafe)(
      './/*[@data-testid="location"]//input[not(@type="hidden") and not(@type="file")]',
      field
    );
    if (locationInput) return {
      type: _enums.FIELD_TYPE.TEXT,
      label: labelText,
      required: isRequired,
      $input: locationInput,
      $label: labelNode
    }
  }
  let selectController = (0, _xpath.getFirstOrderedNodeSafe)(
    './/*[@data-testid="select-controller"] | .//*[@role="combobox"][@aria-haspopup="listbox"]',
    field
  );
  if (selectController) {
    let selectOptions = [],
      listbox = (0, _xpath.getFirstOrderedNodeSafe)(
        './/ul[@role="listbox"] | .//*[@data-testid="popper"]//ul[@role="listbox"]',
        field
      );
    if (listbox) {
      let listboxOptionNodes = (0, _xpath.getOrderedNodesSafe)('.//li[@role="option"]', listbox);
      selectOptions = listboxOptionNodes.map(listboxOptionNode => {
          let listboxOptionLabelNode = (0, _xpath.getFirstOrderedNodeSafe)(
            './/*[@data-testid="menuListLabel"] | .//p | .//span',
            listboxOptionNode
          );
          return listboxOptionLabelNode?.textContent?.trim() || listboxOptionNode.textContent?.trim() || ""
        })
        .filter(listboxOptionText => listboxOptionText && "Select" !== listboxOptionText)
    } else
      try {
        let combobox = selectController.querySelector('[role="combobox"]');
        if (combobox && "false" === combobox.getAttribute("aria-expanded")) {
          let comboboxId = combobox.id,
            ariaControls = combobox.getAttribute("aria-controls");
          combobox.click(), await (0, _delay.delay)(300);
          let popupListbox = null;
          if (ariaControls) popupListbox = document.getElementById(ariaControls);
          else if (comboboxId) {
            let listId = `${comboboxId}-list`;
            popupListbox = document.getElementById(listId)
          }
          if (!popupListbox) {
            let popper = (0, _xpath.getFirstOrderedNodeSafe)(
              './/*[@data-testid="popper"][contains(@style, "position: fixed")]',
              field.parentElement || document.body
            );
            popper && (popupListbox = (0, _xpath.getFirstOrderedNodeSafe)('.//ul[@role="listbox"]', popper))
          }
          if (popupListbox) {
            let popupOptionNodes = (0, _xpath.getOrderedNodesSafe)('.//li[@role="option"]', popupListbox);
            selectOptions = popupOptionNodes.map(popupOptionNode => {
                let popupOptionLabelNode = (0, _xpath.getFirstOrderedNodeSafe)(
                  './/*[@data-testid="menuListLabel"] | .//p | .//span',
                  popupOptionNode
                );
                return popupOptionLabelNode?.textContent?.trim() || popupOptionNode.textContent?.trim() || ""
              })
              .filter(popupOptionText => popupOptionText && "Select" !== popupOptionText),
              document.body.click(),
              await (0, _delay.delay)(100)
          }
        }
      } catch (error) {
        console.warn("Failed to extract select options:", error)
      }
    return {
      type: _enums.FIELD_TYPE.SELECT,
      label: labelText,
      required: isRequired,
      options: selectOptions,
      $input: selectController,
      $label: labelNode
    }
  }
  let nativeSelect = (0, _xpath.getFirstOrderedNodeSafe)(".//select", field);
  if (nativeSelect) {
    let optionElements = (0, _xpath.getOrderedNodesSafe)(".//option", nativeSelect),
      nativeOptions = optionElements.map(optionElement => optionElement.textContent.trim())
        .filter(nativeOptionText => nativeOptionText && "Select ..." !== nativeOptionText && "Select..." !== nativeOptionText);
    return {
      type: _enums.FIELD_TYPE.SELECT,
      label: labelText,
      required: isRequired,
      options: nativeOptions,
      $input: nativeSelect,
      $label: labelNode
    }
  }
  let radioInputs = (0, _xpath.getOrderedNodesSafe)('.//input[@type="radio"]', field),
    roleRadios = (0, _xpath.getOrderedNodesSafe)('.//*[@role="radio"]', field);
  if (radioInputs.length > 0 || roleRadios.length > 0) {
    let radioLabel = labelText,
      radioRequired = isRequired,
      radioQuestion = findRadioQuestionParagraph(field);
    radioQuestion
      && (radioLabel = (radioLabel = (radioQuestion.textContent || "").trim()).replace(/<[^>]*>/g, "").trim(),
        radioRequired = isRequired || hasRequiredMarker(radioQuestion));
    let radios = roleRadios.length > 0 ? roleRadios : radioInputs,
      radioOptions = radios.map(radio => getRadioOptionLabel(radio)).filter(radioOptionLabel => radioOptionLabel);
    return {
      type: _enums.FIELD_TYPE.RADIOGROUP,
      label: radioLabel,
      required: radioRequired,
      options: radioOptions,
      $input: radioInputs[0] || roleRadios[0],
      $radioParent: field,
      $label: radioQuestion || labelNode
    }
  }
  let textInput = (0, _xpath.getFirstOrderedNodeSafe)(
    './/input[@data-input][not(@type="hidden")] | .//input[@type="text"] | .//input[@type="email"] | .//input[@type="tel"] | .//input[@type="url"] | .//textarea',
    field
  );
  return textInput
    ? "file" === textInput.type || "input-resume" === textInput.getAttribute("data-testid")
      ? null
      : {
        type: _enums.FIELD_TYPE.TEXT,
        label: labelText,
        required: isRequired || textInput.required,
        $input: textInput,
        $label: labelNode
      }
    : null
}
function getPhoneCountryCodeControl(field) {
  return (0, _xpath.getFirstOrderedNodeSafe)(
    './/*[@data-testid="phone_number-code"]//input | .//*[@data-testid="phone_number-code"]//*[@role="combobox"]',
    field
  )
}
function getPhoneCountryCodeContainer(codeControl) {
  return codeControl.closest(".Select") || codeControl.closest('[data-testid="phone_number-code"]') || codeControl
}
function getPhoneCountryCodeValue(codeControl) {
  return codeControl
    ? codeControl instanceof HTMLInputElement ? codeControl.value || "" : codeControl.textContent?.trim() || ""
    : ""
}
function buildPhoneRules(label, required, phoneInput, countryCodeControl, labelNode) {
  let phoneRule = {
    type: _enums.FIELD_TYPE.TEXT,
    label: label,
    required: required,
    $input: phoneInput,
    $label: labelNode
  };
  return countryCodeControl
    ? [
      {
        type: _enums.FIELD_TYPE.SELECT,
        label: "Phone Country Code",
        required: required,
        options: [],
        $input: getPhoneCountryCodeContainer(countryCodeControl),
        $label: labelNode
      },
      phoneRule
    ]
    : phoneRule
}
function hasRequiredMarker(element) {
  if (element.closest('[aria-required="true"]') || element.querySelector('[aria-required="true"]'))
    return true;
  let nodes = [element, ...Array.from(element.querySelectorAll("*"))];
  for (let node of nodes) {
    if (node !== element && /^[*\u2731]$/.test(node.textContent?.trim() || "")) return true;
    if ("undefined" != typeof window && "function" == typeof window.getComputedStyle)
      try {
        let style = window.getComputedStyle(node);
        if ("none" === style.display || "hidden" === style.visibility || "0" === style.opacity) continue;
        for (let pseudoElement of ["::before", "::after"]) {
          let pseudoContent = window.getComputedStyle(node, pseudoElement).content;
          if (/^["']?[*\u2731]["']?$/.test(pseudoContent?.trim() || "")) return true
        }
      } catch {}
  }
  return false
}
let getRipplingRuleForTests = getRuleForRippling,
  buildRipplingPhoneRulesForTests = buildPhoneRules,
  getRipplingPhoneCountryCodeValueForTests = getPhoneCountryCodeValue;
function buildPhoneSnapshot(label, countryCodeControl, phoneInput) {
  let snapshot = {};
  return countryCodeControl && (snapshot["Phone Country Code"] = getPhoneCountryCodeValue(countryCodeControl)),
    phoneInput && (snapshot[label] = phoneInput.value || ""),
    Object.keys(snapshot).length > 0 ? snapshot : null
}
function getPhoneSnapshot(field, label) {
  return buildPhoneSnapshot(
    label,
    getPhoneCountryCodeControl(field),
    (0, _xpath.getFirstOrderedNodeSafe)(
      './/*[@data-testid="phone_number"]//input[@data-input="phone_number"]',
      field
    )
  )
}
let getRipplingPhoneSnapshotForTests = getPhoneSnapshot,
  buildRipplingPhoneSnapshotForTests = buildPhoneSnapshot;
function getRadioOptionLabel(radio) {
  let ariaLabel = radio.getAttribute("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;
  let labelNode = (0, _xpath.getFirstOrderedNodeSafe)(
    './/*[@id and contains(@id, "label-")] | .//p | .//span',
    radio
  );
  return labelNode?.textContent?.trim() || radio.textContent?.trim() || ""
}
async function getRadioGroupRuleForRipplingAts(questionLabel, radioGroup, radios) {
  let labelText = (questionLabel.textContent || "").trim();
  if (!(labelText = labelText.replace(/\s*\(required\)\s*/gi, "").trim())) return null;
  let isRequired = questionLabel.textContent?.toLowerCase().includes("required") || false,
    options = radios.map(radio => {
        let optionLabel = radio.closest("label.multi-option");
        if (optionLabel) {
          let optionText = Array
            .from(optionLabel.childNodes)
            .filter(childNode => childNode.nodeType === Node.TEXT_NODE)
            .map(textNode => textNode.textContent?.trim())
            .join(" ")
            .trim();
          return optionText || radio.value || radio.getAttribute("aria-label") || ""
        }
        return radio.value || radio.getAttribute("aria-label") || ""
      })
      .filter(option => option);
  return 0 === options.length
    ? null
    : {
      type: _enums.FIELD_TYPE.RADIOGROUP,
      label: labelText,
      required: isRequired,
      options: options,
      $input: radios[0],
      $radioParent: radioGroup,
      $label: questionLabel
    }
}
function getFormSnapshot() {
  let hostname = window.location.hostname;
  return hostname.includes("rippling-ats") ? getRipplingAtsFormSnapshot() : getRipplingFormSnapshot()
}
function getQuestionParagraph(element) {
  let paragraph = element.tagName?.toLowerCase() === "p" ? element : element.querySelector("p");
  if (!paragraph) return null;
  let selectAncestor = paragraph.closest('[data-testid="select-controller"]')
    || paragraph.closest('[role="combobox"]')
    || paragraph.closest('[role="listbox"]');
  if (selectAncestor) return null;
  let paragraphText = (paragraph.textContent || "").trim();
  return paragraphText.length > 3 ? paragraph : null
}
function findRadioQuestionParagraph(field) {
  let current = field.closest('[data-testid="field"]') || field;
  for (let depth = 0; depth < 3 && current; depth++) {
    let parent = current.parentElement;
    if (!parent) break;
    let siblings = Array.from(parent.children),
      currentIndex = siblings.indexOf(current);
    if (currentIndex < 0) break;
    for (let i = currentIndex - 1; i >= 0; i--) {
      let paragraph = getQuestionParagraph(siblings[i]);
      if (paragraph) return paragraph
    }
    current = parent
  }
  return null
}
function resolveRipplingRadioSnapshotLabel(field, fallbackLabel) {
  let questionParagraph = findRadioQuestionParagraph(field);
  return questionParagraph ? (questionParagraph.textContent || "").trim().replace(/<[^>]*>/g, "").trim() : fallbackLabel
}
function getRipplingFormSnapshot() {
  let snapshot = {},
    fieldNodes = (0, _xpath.getOrderedNodesSafe)('//*[@data-testid="field"]');
  for (let fieldNode of fieldNodes) {
    let labelNode = (0, _xpath.getFirstOrderedNodeSafe)(
        './/span[@id and contains(@id, "-label")] | .//span[@aria-describedby]',
        fieldNode
      ),
      label = "";
    if (labelNode && (label = (labelNode.textContent || "").trim().replace(/[\u2731*]$/, "").trim()),
      !label) {
      let labelledInput = (0, _xpath.getFirstOrderedNodeSafe)(
        './/input[@aria-labelledby] | .//*[@role="combobox"][@aria-labelledby]',
        fieldNode
      );
      if (labelledInput) {
        let labelledBy = labelledInput.getAttribute("aria-labelledby");
        if (labelledBy) {
          let labelIds = labelledBy.split(" ");
          for (let labelId of labelIds) {
            let labelElement = document.getElementById(labelId);
            if (labelElement && (label = (labelElement.textContent || "").trim().replace(/[\u2731*]$/, "").trim())) break
          }
        }
      }
    }
    if (!label) {
      let questionParagraph = null, current = fieldNode;
      for (let depth = 0; depth < 5 && current; depth++) {
        let parent = current.parentElement;
        if (!parent) break;
        let paragraphs = Array.from(parent.querySelectorAll("p"));
        for (let paragraph of paragraphs) {
          let paragraphText = (paragraph.textContent || "").trim();
          if (paragraphText.length > 10) {
            let paragraphIndex = Array.from(parent.children).indexOf(paragraph),
              fieldIndex = Array.from(parent.children).indexOf(current.closest('[data-testid="field"]') || current);
            if (paragraphIndex < fieldIndex) {
              questionParagraph = paragraph;
              break
            }
          }
        }
        if (questionParagraph) break;
        current = parent
      }
      questionParagraph && (label = (questionParagraph.textContent || "").trim())
    }
    if (!label) continue;
    if (label.toLowerCase().includes("phone")) {
      let phoneSnapshot = getPhoneSnapshot(fieldNode, label);
      if (phoneSnapshot) {
        Object.assign(snapshot, phoneSnapshot);
        continue
      }
    }
    let checkbox = (0, _xpath.getFirstOrderedNodeSafe)('.//input[@type="checkbox"][@data-testid]', fieldNode);
    if (checkbox) {
      snapshot[label] = checkbox.checked ? "true" : "false";
      continue
    }
    let selectController = (0, _xpath.getFirstOrderedNodeSafe)(
      './/*[@data-testid="select-controller"] | .//*[@role="combobox"][@aria-haspopup="listbox"]',
      fieldNode
    );
    if (selectController) {
      let comboboxInput = selectController.querySelector('input[role="combobox"], input[data-input="select-search-input"]'),
        selectedValue = comboboxInput?.value || "";
      if (!selectedValue) {
        let combobox = selectController.querySelector('[role="combobox"]');
        selectedValue = combobox?.textContent?.trim() || ""
      }
      if (!selectedValue) {
        let singleValue = selectController.querySelector(".select__single-value, p, span");
        selectedValue = singleValue?.textContent?.trim() || ""
      }
      snapshot[label] = selectedValue;
      continue
    }
    let nativeSelect = (0, _xpath.getFirstOrderedNodeSafe)(".//select", fieldNode);
    if (nativeSelect) {
      let selectedOption = nativeSelect.options[nativeSelect.selectedIndex];
      snapshot[label] = selectedOption?.text || "";
      continue
    }
    let radios = (0, _xpath.getOrderedNodesSafe)('.//input[@type="radio"] | .//*[@role="radio"]', fieldNode);
    if (radios.length > 0) {
      label = resolveRipplingRadioSnapshotLabel(fieldNode, label);
      let checkedRadio = radios.find(radio => "INPUT" === radio.tagName && "radio" === radio.type ? radio.checked : "true" === radio.getAttribute("aria-checked"));
      if (checkedRadio) {
        let ariaLabel = checkedRadio.getAttribute("aria-label");
        if (ariaLabel) snapshot[label] = ariaLabel.trim();
        else {
          let radioLabel = checkedRadio.closest("label")
            || checkedRadio.closest('[data-testid*="checkbox-label"]')
            || checkedRadio.parentElement;
          if (radioLabel) {
            let radioLabelText = Array
              .from(radioLabel.childNodes)
              .filter(childNode => childNode.nodeType === Node.TEXT_NODE
                || childNode.nodeType === Node.ELEMENT_NODE
                  && !childNode.querySelector('input[type="radio"], input[type="checkbox"]'))
              .map(labelChild => labelChild.textContent?.trim())
              .filter(Boolean)
              .join(" ");
            snapshot[label] = radioLabelText || checkedRadio.value || ""
          } else snapshot[label] = checkedRadio.value || ""
        }
      } else snapshot[label] = "";
      continue
    }
    let textInput = (0, _xpath.getFirstOrderedNodeSafe)(
      './/input[@data-input][not(@type="hidden")] | .//input[@type="text"] | .//input[@type="email"] | .//input[@type="tel"] | .//input[@type="url"] | .//input[not(@type) and not(@role="combobox")] | .//textarea',
      fieldNode
    );
    textInput && "file" !== textInput.type && (snapshot[label] = textInput.value)
  }
  return snapshot
}
function getRipplingAtsFormSnapshot() {
  let snapshot = {},
    form = document.querySelector("form#job-application-form");
  if (!form) return snapshot;
  let formLabels = Array.from(form.querySelectorAll("label[for]")),
    labelSet = new Set(formLabels),
    allLabels = Array.from(document.querySelectorAll("label[for]"));
  for (let label of allLabels) {
    let forId = label.getAttribute("for");
    if (!forId) continue;
    let target = document.getElementById(forId);
    if (target) {
      let labelText = (label.textContent || "").trim().replace(/\s*\(required\)\s*/gi, "").trim();
      if (labelText) {
        let isEmployment = isInEmploymentSection(target),
          isEducation = isInEducationSection(target);
        isEmployment || isEducation || labelSet.add(label)
      }
    }
  }
  for (let formLabel of formLabels = Array.from(labelSet)) {
    let targetId = formLabel.getAttribute("for");
    if (!targetId) continue;
    let targetElement = document.getElementById(targetId);
    if (!targetElement) continue;
    let questionLabel = (formLabel.textContent || "").trim().replace(/\s*\(required\)\s*/gi, "").trim(),
      isEmploymentField = isInEmploymentSection(targetElement),
      isEducationField = isInEducationSection(targetElement);
    if (isEmploymentField || isEducationField || !questionLabel) continue;
    let value = "";
    if ("SELECT" === targetElement.tagName) {
      let select = targetElement;
      value = select.options[select.selectedIndex]?.text?.trim() || ""
    } else if ("INPUT" === targetElement.tagName) {
      let input = targetElement;
      if ("checkbox" === input.type) value = input.checked ? "true" : "false";
      else if ("radio" === input.type) {
        let radios = form.querySelectorAll(`input[type="radio"][name="${input.name}"]`);
        for (let radio of Array.from(radios))
          if (radio.checked) {
            let radioLabel = form.querySelector(`label[for="${radio.id}"]`);
            value = radioLabel?.textContent?.trim() || radio.value;
            break
          }
      } else if ("combobox" === input.getAttribute("role") || input.closest(".Select")) {
        let selectContainer = input.closest(".Select") || input.closest(".Select-control") || input.parentElement;
        if (selectContainer) {
          let selectedValueNode = selectContainer.querySelector(".Select-value-label, .Select-value, .select__single-value");
          selectedValueNode && (value = selectedValueNode.textContent?.trim() || "")
        }
      } else value = input.value || ""
    } else if ("TEXTAREA" === targetElement.tagName) value = targetElement.value || "";
    else {
      let valueNode = targetElement.querySelector(".Select-value-label, .Select-value, .select__single-value");
      if (valueNode) value = valueNode.textContent?.trim() || "";
      else {
        let selectWrapper = targetElement.closest(".Select");
        if (selectWrapper) {
          let wrapperValueNode = selectWrapper.querySelector(".Select-value-label, .Select-value, .select__single-value");
          wrapperValueNode && (value = wrapperValueNode.textContent?.trim() || "")
        }
      }
    }
    value && (snapshot[questionLabel] = value)
  }
  return snapshot
}
function getEduSnapshot() {
  let educations = [],
    headings = Array.from(document.querySelectorAll("h3")),
    educationHeading = headings.find(heading => heading.textContent?.trim() === "Education"),
    addEducationButton = Array.from(document.querySelectorAll("button"))
      .find(button => {
        let buttonText = button.textContent?.trim() || "",
          ariaLabel = button.getAttribute("aria-label") || "";
        return buttonText.includes("Add More Education History") || ariaLabel.includes("Add More Education History")
      });
  if (!educationHeading || !addEducationButton) return educations;
  let form = document.querySelector("form#job-application-form");
  if (!form) return educations;
  let formControls = Array.from(form.querySelectorAll("input, textarea, select")),
    entriesByIndex = new Map;
  for (let control of formControls) {
    let headingPosition = educationHeading.compareDocumentPosition(control),
      isAfterHeading = (headingPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0,
      buttonPosition = control.compareDocumentPosition(addEducationButton),
      isBeforeButton = (buttonPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
    if (isAfterHeading && isBeforeButton) {
      let controlId = control.id || "",
        controlName = control.name || "",
        indexMatch = (controlId + controlName).match(/\.response\.(\d+)\./)
          || (controlId + controlName).match(/response\.(\d+)\./)
          || (controlId + controlName).match(/\[(\d+)\]/)
          || (controlId + controlName).match(/--(\d+)/)
          || (controlId + controlName).match(/-(\d+)-/);
      if (indexMatch) {
        let entryIndex = parseInt(indexMatch[1], 10);
        entriesByIndex.has(entryIndex) || entriesByIndex.set(entryIndex, new Map);
        let labelElement = control.getAttribute("aria-labelledby") && document.getElementById(control.getAttribute("aria-labelledby") || "")
          || control.id && document.querySelector(`label[for="${control.id}"]`)
          || control.closest("label");
        if (labelElement) {
          let labelText = (labelElement.textContent || "").trim().replace(/\s*\(required\)\s*/gi, "").trim(),
            value = "";
          if ("SELECT" === control.tagName) {
            let select = control;
            value = select.options[select.selectedIndex]?.text?.trim() || ""
          } else if ("INPUT" === control.tagName) {
            let input = control;
            value = "checkbox" === input.type ? input.checked ? "true" : "false" : input.value || ""
          } else "TEXTAREA" === control.tagName && (value = control.value || "");
          labelText && value && entriesByIndex.get(entryIndex).set(labelText, value)
        }
      }
    }
  }
  let sortedIndexes = Array.from(entriesByIndex.keys()).sort((indexA, indexB) => indexA - indexB);
  for (let sortedIndex of sortedIndexes) {
    let entryFields = entriesByIndex.get(sortedIndex);
    if (entryFields.size > 0) {
      let entry = {};
      for (let[fieldLabel, fieldValue]of entryFields.entries()) entry[fieldLabel] = fieldValue;
      educations.push(entry)
    }
  }
  return educations
}
function getEmploymentSnapshot() {
  let employments = [],
    headings = Array.from(document.querySelectorAll("h3")),
    employmentHeading = headings.find(heading => heading.textContent?.trim() === "Employment History"),
    addPositionButton = Array.from(document.querySelectorAll("button"))
      .find(button => {
        let buttonText = button.textContent?.trim() || "";
        return buttonText.includes("Add Another Position")
      });
  if (!employmentHeading || !addPositionButton) return employments;
  let form = document.querySelector("form#job-application-form");
  if (!form) return employments;
  let formControls = Array.from(form.querySelectorAll("input, textarea, select")),
    entriesByIndex = new Map;
  for (let control of formControls) {
    let headingPosition = employmentHeading.compareDocumentPosition(control),
      isAfterHeading = (headingPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0,
      buttonPosition = control.compareDocumentPosition(addPositionButton),
      isBeforeButton = (buttonPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
    if (isAfterHeading && isBeforeButton) {
      let controlId = control.id || "",
        controlName = control.name || "",
        indexMatch = (controlId + controlName).match(/\.response\.(\d+)\./)
          || (controlId + controlName).match(/response\.(\d+)\./)
          || (controlId + controlName).match(/\[(\d+)\]/)
          || (controlId + controlName).match(/--(\d+)/)
          || (controlId + controlName).match(/-(\d+)-/);
      if (indexMatch) {
        let entryIndex = parseInt(indexMatch[1], 10);
        entriesByIndex.has(entryIndex) || entriesByIndex.set(entryIndex, new Map);
        let labelElement = control.getAttribute("aria-labelledby") && document.getElementById(control.getAttribute("aria-labelledby") || "")
          || control.id && document.querySelector(`label[for="${control.id}"]`)
          || control.closest("label");
        if (labelElement) {
          let labelText = (labelElement.textContent || "").trim().replace(/\s*\(required\)\s*/gi, "").trim(),
            value = "";
          if ("SELECT" === control.tagName) {
            let select = control;
            value = select.options[select.selectedIndex]?.text?.trim() || ""
          } else if ("INPUT" === control.tagName) {
            let input = control;
            value = "checkbox" === input.type ? input.checked ? "true" : "false" : input.value || ""
          } else "TEXTAREA" === control.tagName && (value = control.value || "");
          labelText && value && entriesByIndex.get(entryIndex).set(labelText, value)
        }
      }
    }
  }
  let sortedIndexes = Array.from(entriesByIndex.keys()).sort((indexA, indexB) => indexA - indexB);
  for (let sortedIndex of sortedIndexes) {
    let entryFields = entriesByIndex.get(sortedIndex);
    if (entryFields.size > 0) {
      let entry = {};
      for (let[fieldLabel, fieldValue]of entryFields.entries()) entry[fieldLabel] = fieldValue;
      employments.push(entry)
    }
  }
  return employments
}
function getEduAndEmploymentSnapshot() {
  let educations = getEduSnapshot(),
    employments = getEmploymentSnapshot(),
    snapshot = {};
  return educations && educations.length > 0 && (snapshot.education = educations),
    employments && employments.length > 0 && (snapshot.employment = employments),
    snapshot
}
