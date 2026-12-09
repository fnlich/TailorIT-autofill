import { FIELD_TYPE } from "../../constants/core-enums";
import { getOrderedNodesSafe, getFirstOrderedNodeSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
export async function extractRules() {
  const hostname = window.location.hostname;
  return hostname.includes("rippling-ats") ? extractRipplingAtsRules() : extractRipplingRules();
}
async function extractRipplingRules() {
  const rules = [];
  const fieldNodes = getOrderedNodesSafe('//*[@data-testid="field"]');
  for (const fieldNode of fieldNodes) {
    const ruleOrRules = await getRuleForRippling(fieldNode);
    if (ruleOrRules) if (Array.isArray(ruleOrRules)) rules.push(...ruleOrRules);else rules.push(ruleOrRules);
  }
  return rules;
}
function isInEmploymentSection(element) {
  const headings = Array.from(document.querySelectorAll("h3"));
  const employmentHeading = headings.find(heading => heading.textContent?.trim() === "Employment History");
  const addPositionButton = Array.from(document.querySelectorAll("button")).find(button => {
    const buttonText = button.textContent?.trim() || "";
    return buttonText.includes("Add Another Position");
  });
  if (!employmentHeading || !addPositionButton) return false;
  const headingPosition = employmentHeading.compareDocumentPosition(element);
  const isAfterHeading = (headingPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
  if (!isAfterHeading) return false;
  const buttonPosition = element.compareDocumentPosition(addPositionButton);
  const isBeforeButton = (buttonPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
  return !!isBeforeButton;
}
function isInEducationSection(element) {
  const headings = Array.from(document.querySelectorAll("h3"));
  const educationHeading = headings.find(heading => heading.textContent?.trim() === "Education");
  const addEducationButton = Array.from(document.querySelectorAll("button")).find(button => {
    const buttonText = button.textContent?.trim() || "";
    return buttonText.includes("Add More Education History");
  });
  if (!educationHeading || !addEducationButton) return false;
  const headingPosition = educationHeading.compareDocumentPosition(element);
  const isAfterHeading = (headingPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
  if (!isAfterHeading) return false;
  const buttonPosition = element.compareDocumentPosition(addEducationButton);
  const isBeforeButton = (buttonPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
  return !!isBeforeButton;
}
async function extractRipplingAtsRules() {
  const rules = [];
  const seenKeys = new Set();
  const educationRules = [];
  const employmentRules = [];
  const form = document.querySelector("form#job-application-form");
  if (!form) return rules;
  const labels = Array.from(form.querySelectorAll("label[for]"));
  for (const label of labels) {
    const forId = label.getAttribute("for");
    if (!forId) continue;
    const targetElement = document.getElementById(forId);
    if (!targetElement) continue;
    label.textContent?.trim();
    const isEmploymentLabel = isInEmploymentSection(targetElement);
    const isEducationLabel = isInEducationSection(targetElement);
    if (isEmploymentLabel) {
      const employmentLabelRule = await getRuleForRipplingAts(label, targetElement);
      if (employmentLabelRule) {
        const employmentLabelKey = `${employmentLabelRule.type}:${employmentLabelRule.label}`;
        if (!seenKeys.has(employmentLabelKey)) {
          seenKeys.add(employmentLabelKey);
          employmentRules.push(employmentLabelRule);
        }
      }
      continue;
    }
    if (isEducationLabel) {
      const educationLabelRule = await getRuleForRipplingAts(label, targetElement);
      if (educationLabelRule) {
        const educationLabelKey = `${educationLabelRule.type}:${educationLabelRule.label}`;
        if (!seenKeys.has(educationLabelKey)) {
          seenKeys.add(educationLabelKey);
          educationRules.push(educationLabelRule);
        }
      }
      continue;
    }
    const labelRule = await getRuleForRipplingAts(label, targetElement);
    if (labelRule) {
      const labelRuleKey = `${labelRule.type}:${labelRule.label}`;
      if (!seenKeys.has(labelRuleKey)) {
        seenKeys.add(labelRuleKey);
        rules.push(labelRule);
      }
    }
  }
  const radioContainers = Array.from(form.querySelectorAll(".yesno-field-container, .form-field-container"));
  for (const container of radioContainers) {
    const questionLabel = container.querySelector(".form-field-label, .yesno-field-label");
    if (!questionLabel) continue;
    const radioGroup = container.querySelector(".yesno-radios, .multi-option-container");
    if (!radioGroup) continue;
    const radios = Array.from(radioGroup.querySelectorAll('input[type="radio"]'));
    if (radios.length === 0) continue;
    questionLabel.textContent?.trim();
    const isEmploymentContainer = isInEmploymentSection(container);
    const isEducationContainer = isInEducationSection(container);
    if (isEmploymentContainer) {
      const employmentRadioRule = await getRadioGroupRuleForRipplingAts(questionLabel, radioGroup, radios);
      if (employmentRadioRule) {
        const employmentRadioKey = `${employmentRadioRule.type}:${employmentRadioRule.label}`;
        if (!seenKeys.has(employmentRadioKey)) {
          seenKeys.add(employmentRadioKey);
          employmentRules.push(employmentRadioRule);
        }
      }
      continue;
    }
    if (isEducationContainer) {
      const educationRadioRule = await getRadioGroupRuleForRipplingAts(questionLabel, radioGroup, radios);
      if (educationRadioRule) {
        const educationRadioKey = `${educationRadioRule.type}:${educationRadioRule.label}`;
        if (!seenKeys.has(educationRadioKey)) {
          seenKeys.add(educationRadioKey);
          educationRules.push(educationRadioRule);
        }
      }
      continue;
    }
    const radioRule = await getRadioGroupRuleForRipplingAts(questionLabel, radioGroup, radios);
    if (radioRule) {
      const radioRuleKey = `${radioRule.type}:${radioRule.label}`;
      if (!seenKeys.has(radioRuleKey)) {
        seenKeys.add(radioRuleKey);
        rules.push(radioRule);
      }
    }
  }
  if (employmentRules.length > 0) {
    const employmentGroupRule = {
      type: FIELD_TYPE.EMPLOYMENT,
      label: "employment",
      children: employmentRules,
      options: [...employmentRules.map(employmentChild => ({
        type: employmentChild.type,
        label: employmentChild.label,
        options: employmentChild.options
      }))],
      required: false
    };
    rules.push(employmentGroupRule);
  }
  if (educationRules.length > 0) {
    const educationGroupRule = {
      type: FIELD_TYPE.EDUCATION,
      label: "Education",
      children: educationRules,
      options: [...educationRules.map(educationChild => ({
        type: educationChild.type,
        label: educationChild.label,
        options: educationChild.options
      }))],
      required: false
    };
    rules.push(educationGroupRule);
  }
  return rules;
}
async function getRuleForRipplingAts(label, element) {
  let labelText = (label.textContent || "").trim();
  if (!(labelText = labelText.replace(/\s*\(required\)\s*/gi, "").trim())) return null;
  labelText = labelText.replace(/[\u2731*]\s*$/, "").trim();
  const isRequired = label.textContent?.toLowerCase().includes("required") || false;
  const tagName = element.tagName.toLowerCase();
  if (/phone|mobile/i.test(labelText)) {
    const isSelectControl = !!element.closest(".Select") || element.classList.contains("Select-control") || element.getAttribute("role") === "combobox";
    if (isSelectControl) return null;
    if (tagName === "input") {
      const phoneInput = element;
      const phoneInputType = (phoneInput.type || "").toLowerCase();
      if (phoneInputType !== "hidden" && (phoneInputType === "tel" || phoneInputType === "text" || phoneInputType === "number")) return {
        type: FIELD_TYPE.TEXT,
        label: labelText,
        required: isRequired,
        $input: phoneInput,
        $label: label
      };
    }
  }
  if (element.classList.contains("Select-control") || element.getAttribute("role") === "combobox" || element.closest(".Select")) {
    const selectContainer = element.closest(".Select") || element.parentElement;
    if (!selectContainer) {
      console.warn("[getRuleForRipplingAts] No selectContainer found");
      return null;
    }
    let options = [];
    const selectMenu = document.querySelector(".Select-menu");
    if (selectMenu) {
      const optionNodes = selectMenu.querySelectorAll(".Select-option");
      options = Array.from(optionNodes).map(optionNode => {
        const ariaLabel = optionNode.getAttribute("aria-label");
        return ariaLabel || (optionNode.textContent || "").trim();
      }).filter(optionText => optionText && optionText !== "Select");
    } else try {
      const combobox = element.getAttribute("role") === "combobox" ? element : selectContainer.querySelector('input[role="combobox"]');
      if (combobox) {
        const wasExpanded = combobox.getAttribute("aria-expanded") === "true";
        if (!wasExpanded) {
          const arrowZone = selectContainer.querySelector(".Select-arrow-zone");
          const arrow = selectContainer.querySelector(".Select-arrow");
          const selectControl = selectContainer.querySelector(".Select-control");
          if (selectControl) {
            selectControl.focus();
            await new Promise(resolve => setTimeout(resolve, 50));
            const mouseDownEvent = new MouseEvent("mousedown", {
              bubbles: true,
              cancelable: true,
              view: window,
              button: 0
            });
            const mouseUpEvent = new MouseEvent("mouseup", {
              bubbles: true,
              cancelable: true,
              view: window,
              button: 0
            });
            const clickEvent = new MouseEvent("click", {
              bubbles: true,
              cancelable: true,
              view: window,
              button: 0
            });
            selectControl.dispatchEvent(mouseDownEvent);
            await new Promise(resolve => setTimeout(resolve, 50));
            selectControl.dispatchEvent(mouseUpEvent);
            await new Promise(resolve => setTimeout(resolve, 50));
            selectControl.dispatchEvent(clickEvent);
            selectControl.click();
          } else if (arrowZone) {
            arrowZone.focus();
            await new Promise(resolve => setTimeout(resolve, 50));
            const arrowMouseDownEvent = new MouseEvent("mousedown", {
              bubbles: true,
              cancelable: true,
              view: window,
              button: 0
            });
            const arrowMouseUpEvent = new MouseEvent("mouseup", {
              bubbles: true,
              cancelable: true,
              view: window,
              button: 0
            });
            const arrowClickEvent = new MouseEvent("click", {
              bubbles: true,
              cancelable: true,
              view: window,
              button: 0
            });
            arrowZone.dispatchEvent(arrowMouseDownEvent);
            await new Promise(resolve => setTimeout(resolve, 50));
            arrowZone.dispatchEvent(arrowMouseUpEvent);
            await new Promise(resolve => setTimeout(resolve, 50));
            arrowZone.dispatchEvent(arrowClickEvent);
            arrowZone.click();
          } else if (arrow) arrow.click();else {
            combobox.focus();
            await new Promise(resolve => setTimeout(resolve, 50));
            combobox.click();
          }
          for (let attempt = 0; attempt < 15; attempt++) {
            await new Promise(resolve => setTimeout(resolve, 100));
            const isExpanded = combobox.getAttribute("aria-expanded") === "true";
            if (isExpanded) break;
          }
        }
        const comboboxId = combobox.id || "";
        const ariaOwns = combobox.getAttribute("aria-owns") || "";
        let menu = null;
        if (ariaOwns) menu = document.getElementById(ariaOwns);
        const activeDescendant = combobox.getAttribute("aria-activedescendant") || "";
        if (!menu && activeDescendant) {
          const activeDescendantListId = activeDescendant.replace("--value", "--list");
          menu = document.getElementById(activeDescendantListId);
        }
        if (!menu && comboboxId && comboboxId.includes("--value")) {
          const comboboxListId = comboboxId.replace("--value", "--list");
          menu = document.getElementById(comboboxListId);
        }
        if (!menu) {
          const menus = document.querySelectorAll(".Select-menu");
          for (const menuCandidate of Array.from(menus)) {
            const menuElement = menuCandidate;
            const menuStyle = window.getComputedStyle(menuElement);
            if (menuStyle.display !== "none" && menuStyle.visibility !== "hidden") {
              menu = menuElement;
              break;
            }
          }
        }
        if (!menu) menu = document.querySelector(".Select-menu");
        if (menu) {
          const menuOptionNodes = menu.querySelectorAll(".Select-option");
          options = Array.from(menuOptionNodes).map(menuOption => {
            const menuOptionLabel = menuOption.getAttribute("aria-label");
            return menuOptionLabel || (menuOption.textContent || "").trim();
          }).filter(menuOptionText => menuOptionText && menuOptionText !== "Select");
          if (!wasExpanded) {
            document.body.click();
            await new Promise(resolve => setTimeout(resolve, 100));
          }
        } else console.warn("[getRuleForRipplingAts] Menu not found after opening");
      } else console.warn("[getRuleForRipplingAts] Combobox not found");
    } catch (error) {
      console.error("[getRuleForRipplingAts] Error opening select to get options:", error);
    }
    return {
      type: FIELD_TYPE.SELECT,
      label: labelText,
      required: isRequired,
      options,
      $input: selectContainer,
      $label: label
    };
  }
  if (tagName === "input" || tagName === "textarea") {
    const textInput = element;
    const textInputType = textInput.type?.toLowerCase() || "text";
    return textInputType === "file" ? null : {
      type: FIELD_TYPE.TEXT,
      label: labelText,
      required: isRequired,
      $input: textInput,
      $label: label
    };
  }
  if (tagName === "input" && element.type === "checkbox") {
    const checkbox = element;
    const checkboxLabel = checkbox.closest("label");
    const checkboxLabelText = (checkboxLabel?.textContent || labelText).trim();
    return {
      type: FIELD_TYPE.CHECKBOX,
      label: checkboxLabelText,
      required: isRequired,
      options: [checkboxLabelText],
      $checkboxs: [checkbox],
      $radioParent: checkboxLabel || label.parentElement || label,
      $input: checkbox,
      $label: label
    };
  }
  return null;
}
async function getRuleForRippling(field) {
  const labelNode = getFirstOrderedNodeSafe('.//span[@id and contains(@id, "-label")] | .//label', field);
  let labelText = "";
  if (labelNode) labelText = (labelText = (labelNode.textContent || "").trim()).replace(/[\u2731*]$/, "").trim();
  if (!labelText) {
    const labelledInput = getFirstOrderedNodeSafe('.//input[@aria-labelledby] | .//*[@role="combobox"][@aria-labelledby]', field) as HTMLInputElement;
    if (labelledInput) {
      const labelledBy = labelledInput.getAttribute("aria-labelledby");
      if (labelledBy) {
        const labelIds = labelledBy.split(" ");
        for (const labelId of labelIds) {
          const labelElement = document.getElementById(labelId);
          if (labelElement && (labelText = (labelText = (labelElement.textContent || "").trim()).replace(/[\u2731*]$/, "").trim())) break;
        }
      }
    }
  }
  if (!labelText) {
    let questionParagraph = null;
    const fieldContainer = field.closest('[data-testid="field"]') || field;
    const parentContainer = fieldContainer.parentElement;
    if (parentContainer) {
      const siblings = Array.from(parentContainer.children);
      const fieldIndex = siblings.indexOf(fieldContainer);
      for (let i = fieldIndex - 1; i >= Math.max(0, fieldIndex - 3); i--) {
        const sibling = siblings[i];
        if (!sibling) continue;
        const paragraph = sibling.querySelector("p");
        if (paragraph) {
          const selectAncestor = paragraph.closest('[data-testid="select-controller"]') || paragraph.closest('[role="combobox"]') || paragraph.closest('[role="listbox"]');
          if (selectAncestor) continue;
          const paragraphText = (paragraph.textContent || "").trim();
          if (paragraphText.length > 3) {
            questionParagraph = paragraph;
            break;
          }
        }
      }
    }
    if (!questionParagraph) {
      let ancestor = parentContainer;
      for (let ancestorDepth = 0; ancestorDepth < 2 && ancestor; ancestorDepth++) {
        const ancestorParent = ancestor.parentElement;
        if (!ancestorParent) break;
        const ancestorSiblings = Array.from(ancestorParent.children);
        const ancestorIndex = ancestorSiblings.indexOf(ancestor);
        for (let j = ancestorIndex - 1; j >= Math.max(0, ancestorIndex - 2); j--) {
          const ancestorSibling = ancestorSiblings[j];
          if (!ancestorSibling) continue;
          const ancestorParagraph = ancestorSibling.querySelector("p");
          if (ancestorParagraph) {
            const paragraphSelectAncestor = ancestorParagraph.closest('[data-testid="select-controller"]') || ancestorParagraph.closest('[role="combobox"]') || ancestorParagraph.closest('[role="listbox"]');
            if (paragraphSelectAncestor) continue;
            const ancestorParagraphText = (ancestorParagraph.textContent || "").trim();
            if (ancestorParagraphText.length > 3) {
              questionParagraph = ancestorParagraph;
              break;
            }
          }
        }
        if (questionParagraph) break;
        ancestor = ancestorParent;
      }
    }
    if (questionParagraph) labelText = (labelText = (labelText = (questionParagraph.textContent || "").trim()).replace(/<[^>]*>/g, "").trim()).replace(/\s*$/, "").trim();
  }
  if (!labelText) return null;
  const isRequired = !!getFirstOrderedNodeSafe('.//*[@aria-required="true"] | .//span[contains(text(), "*")] | .//span[contains(text(), "✱")]', field);
  const checkboxGroup = getFirstOrderedNodeSafe('.//*[@role="group"]', field);
  if (checkboxGroup) {
    const checkboxes = getOrderedNodesSafe('.//*[@role="checkbox"]', checkboxGroup);
    if (checkboxes.length > 0) {
      let groupLabel = labelText;
      let groupRequired = isRequired;
      let groupQuestion = null;
      let currentNode = field;
      for (let groupDepth = 0; groupDepth < 5 && currentNode; groupDepth++) {
        const groupParent = currentNode.parentElement;
        if (!groupParent) break;
        const groupParagraphs = Array.from(groupParent.querySelectorAll("p"));
        for (const groupParagraph of groupParagraphs) {
          const groupParagraphText = (groupParagraph.textContent || "").trim();
          if (groupParagraphText.length > 10) {
            const paragraphIndex = Array.from(groupParent.children).indexOf(groupParagraph);
            const groupFieldIndex = Array.from(groupParent.children).indexOf(currentNode.closest('[data-testid="field"]') || currentNode);
            if (paragraphIndex < groupFieldIndex) {
              groupQuestion = groupParagraph;
              break;
            }
          }
        }
        if (groupQuestion) break;
        currentNode = groupParent;
      }
      if (groupQuestion) {
        groupLabel = (groupLabel = (groupQuestion.textContent || "").trim()).replace(/<[^>]*>/g, "").trim();
        const markerDiv = groupQuestion.querySelector("div");
        groupRequired = markerDiv !== null;
      }
      const checkboxOptions = checkboxes.map(checkboxNode => {
        const checkboxLabelNode = getFirstOrderedNodeSafe('.//*[@id and contains(@id, "label-")] | .//p', checkboxNode);
        return checkboxLabelNode?.textContent?.trim() || checkboxNode.textContent?.trim() || "";
      }).filter(checkboxOptionText => checkboxOptionText);
      const checkboxInputs = getOrderedNodesSafe('.//input[@type="checkbox"]', checkboxGroup);
      return {
        type: FIELD_TYPE.CHECKBOX,
        label: groupLabel,
        required: groupRequired,
        options: checkboxOptions,
        $radioParent: field,
        $checkboxs: checkboxInputs,
        $input: checkboxInputs[0],
        $label: groupQuestion || labelNode
      };
    }
  }
  const singleCheckbox = getFirstOrderedNodeSafe('.//input[@type="checkbox"][@data-testid]', field);
  if (singleCheckbox) {
    const singleCheckboxLabelNode = getFirstOrderedNodeSafe('.//*[@id and contains(@id, "label-")] | .//p | .//label', field);
    const singleCheckboxLabel = singleCheckboxLabelNode?.textContent?.trim() || labelText;
    return {
      type: FIELD_TYPE.CHECKBOX,
      label: singleCheckboxLabel,
      required: isRequired,
      options: [singleCheckboxLabel],
      $radioParent: field,
      $checkboxs: [singleCheckbox],
      $input: singleCheckbox,
      $label: labelNode || singleCheckboxLabelNode
    };
  }
  if (/phone|mobile/i.test(labelText)) {
    const phoneInput = getFirstOrderedNodeSafe('.//*[@data-testid="phone_number"]//input[@data-input="phone_number"]', field);
    if (phoneInput) return buildPhoneRules(labelText, isRequired, phoneInput, getPhoneCountryCodeControl(field), labelNode);
  }
  if (/location/i.test(labelText)) {
    const locationInput = getFirstOrderedNodeSafe('.//*[@data-testid="location"]//input[not(@type="hidden") and not(@type="file")]', field);
    if (locationInput) return {
      type: FIELD_TYPE.TEXT,
      label: labelText,
      required: isRequired,
      $input: locationInput,
      $label: labelNode
    };
  }
  const selectController = getFirstOrderedNodeSafe('.//*[@data-testid="select-controller"] | .//*[@role="combobox"][@aria-haspopup="listbox"]', field) as HTMLElement;
  if (selectController) {
    let selectOptions = [];
    const listbox = getFirstOrderedNodeSafe('.//ul[@role="listbox"] | .//*[@data-testid="popper"]//ul[@role="listbox"]', field);
    if (listbox) {
      const listboxOptionNodes = getOrderedNodesSafe('.//li[@role="option"]', listbox);
      selectOptions = listboxOptionNodes.map(listboxOptionNode => {
        const listboxOptionLabelNode = getFirstOrderedNodeSafe('.//*[@data-testid="menuListLabel"] | .//p | .//span', listboxOptionNode);
        return listboxOptionLabelNode?.textContent?.trim() || listboxOptionNode.textContent?.trim() || "";
      }).filter(listboxOptionText => listboxOptionText && listboxOptionText !== "Select");
    } else try {
      const combobox = selectController.querySelector<HTMLElement>('[role="combobox"]');
      if (combobox && combobox.getAttribute("aria-expanded") === "false") {
        const comboboxId = combobox.id;
        const ariaControls = combobox.getAttribute("aria-controls");
        combobox.click();
        await delay(300);
        let popupListbox = null;
        if (ariaControls) popupListbox = document.getElementById(ariaControls);else if (comboboxId) {
          const listId = `${comboboxId}-list`;
          popupListbox = document.getElementById(listId);
        }
        if (!popupListbox) {
          const popper = getFirstOrderedNodeSafe('.//*[@data-testid="popper"][contains(@style, "position: fixed")]', field.parentElement || document.body);
          if (popper) popupListbox = getFirstOrderedNodeSafe('.//ul[@role="listbox"]', popper);
        }
        if (popupListbox) {
          const popupOptionNodes = getOrderedNodesSafe('.//li[@role="option"]', popupListbox);
          selectOptions = popupOptionNodes.map(popupOptionNode => {
            const popupOptionLabelNode = getFirstOrderedNodeSafe('.//*[@data-testid="menuListLabel"] | .//p | .//span', popupOptionNode);
            return popupOptionLabelNode?.textContent?.trim() || popupOptionNode.textContent?.trim() || "";
          }).filter(popupOptionText => popupOptionText && popupOptionText !== "Select");
          document.body.click();
          await delay(100);
        }
      }
    } catch (error) {
      console.warn("Failed to extract select options:", error);
    }
    return {
      type: FIELD_TYPE.SELECT,
      label: labelText,
      required: isRequired,
      options: selectOptions,
      $input: selectController,
      $label: labelNode
    };
  }
  const nativeSelect = getFirstOrderedNodeSafe(".//select", field);
  if (nativeSelect) {
    const optionElements = getOrderedNodesSafe(".//option", nativeSelect);
    const nativeOptions = optionElements.map(optionElement => optionElement.textContent.trim()).filter(nativeOptionText => nativeOptionText && nativeOptionText !== "Select ..." && nativeOptionText !== "Select...");
    return {
      type: FIELD_TYPE.SELECT,
      label: labelText,
      required: isRequired,
      options: nativeOptions,
      $input: nativeSelect,
      $label: labelNode
    };
  }
  const radioInputs = getOrderedNodesSafe('.//input[@type="radio"]', field);
  const roleRadios = getOrderedNodesSafe('.//*[@role="radio"]', field);
  if (radioInputs.length > 0 || roleRadios.length > 0) {
    let radioLabel = labelText;
    let radioRequired = isRequired;
    const radioQuestion = findRadioQuestionParagraph(field);
    if (radioQuestion) {
      radioLabel = (radioLabel = (radioQuestion.textContent || "").trim()).replace(/<[^>]*>/g, "").trim();
      radioRequired = isRequired || hasRequiredMarker(radioQuestion);
    }
    const radios = roleRadios.length > 0 ? roleRadios : radioInputs;
    const radioOptions = radios.map(radio => getRadioOptionLabel(radio)).filter(radioOptionLabel => radioOptionLabel);
    return {
      type: FIELD_TYPE.RADIOGROUP,
      label: radioLabel,
      required: radioRequired,
      options: radioOptions,
      $input: radioInputs[0] || roleRadios[0],
      $radioParent: field,
      $label: radioQuestion || labelNode
    };
  }
  const textInput = getFirstOrderedNodeSafe('.//input[@data-input][not(@type="hidden")] | .//input[@type="text"] | .//input[@type="email"] | .//input[@type="tel"] | .//input[@type="url"] | .//textarea', field) as HTMLInputElement | HTMLTextAreaElement;
  return textInput ? textInput.type === "file" || textInput.getAttribute("data-testid") === "input-resume" ? null : {
    type: FIELD_TYPE.TEXT,
    label: labelText,
    required: isRequired || textInput.required,
    $input: textInput,
    $label: labelNode
  } : null;
}
function getPhoneCountryCodeControl(field) {
  return getFirstOrderedNodeSafe('.//*[@data-testid="phone_number-code"]//input | .//*[@data-testid="phone_number-code"]//*[@role="combobox"]', field);
}
function getPhoneCountryCodeContainer(codeControl) {
  return codeControl.closest(".Select") || codeControl.closest('[data-testid="phone_number-code"]') || codeControl;
}
function getPhoneCountryCodeValue(codeControl) {
  return codeControl ? codeControl instanceof HTMLInputElement ? codeControl.value || "" : codeControl.textContent?.trim() || "" : "";
}
function buildPhoneRules(label, required, phoneInput, countryCodeControl, labelNode) {
  const phoneRule = {
    type: FIELD_TYPE.TEXT,
    label,
    required,
    $input: phoneInput,
    $label: labelNode
  };
  return countryCodeControl ? [{
    type: FIELD_TYPE.SELECT,
    label: "Phone Country Code",
    required,
    options: [],
    $input: getPhoneCountryCodeContainer(countryCodeControl),
    $label: labelNode
  }, phoneRule] : phoneRule;
}
function hasRequiredMarker(element) {
  if (element.closest('[aria-required="true"]') || element.querySelector('[aria-required="true"]')) return true;
  const nodes = [element, ...Array.from(element.querySelectorAll("*"))];
  for (const node of nodes) {
    if (node !== element && /^[*\u2731]$/.test(node.textContent?.trim() || "")) return true;
    if (typeof window !== "undefined" && typeof window.getComputedStyle === "function") try {
      const style = window.getComputedStyle(node);
      if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") continue;
      for (const pseudoElement of ["::before", "::after"]) {
        const pseudoContent = window.getComputedStyle(node, pseudoElement).content;
        if (/^["']?[*\u2731]["']?$/.test(pseudoContent?.trim() || "")) return true;
      }
    } catch {}
  }
  return false;
}
export const getRipplingRuleForTests = getRuleForRippling;
export const buildRipplingPhoneRulesForTests = buildPhoneRules;
export const getRipplingPhoneCountryCodeValueForTests = getPhoneCountryCodeValue;
function buildPhoneSnapshot(label, countryCodeControl, phoneInput) {
  const snapshot = {};
  if (countryCodeControl) snapshot["Phone Country Code"] = getPhoneCountryCodeValue(countryCodeControl);
  if (phoneInput) snapshot[label] = phoneInput.value || "";
  return Object.keys(snapshot).length > 0 ? snapshot : null;
}
function getPhoneSnapshot(field, label) {
  return buildPhoneSnapshot(label, getPhoneCountryCodeControl(field), getFirstOrderedNodeSafe('.//*[@data-testid="phone_number"]//input[@data-input="phone_number"]', field));
}
export const getRipplingPhoneSnapshotForTests = getPhoneSnapshot;
export const buildRipplingPhoneSnapshotForTests = buildPhoneSnapshot;
function getRadioOptionLabel(radio) {
  const ariaLabel = radio.getAttribute("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;
  const labelNode = getFirstOrderedNodeSafe('.//*[@id and contains(@id, "label-")] | .//p | .//span', radio);
  return labelNode?.textContent?.trim() || radio.textContent?.trim() || "";
}
async function getRadioGroupRuleForRipplingAts(questionLabel, radioGroup, radios) {
  let labelText = (questionLabel.textContent || "").trim();
  if (!(labelText = labelText.replace(/\s*\(required\)\s*/gi, "").trim())) return null;
  const isRequired = questionLabel.textContent?.toLowerCase().includes("required") || false;
  const options = radios.map(radio => {
    const optionLabel = radio.closest("label.multi-option");
    if (optionLabel) {
      const optionText = Array.from(optionLabel.childNodes).filter(childNode => childNode.nodeType === Node.TEXT_NODE).map(textNode => textNode.textContent?.trim()).join(" ").trim();
      return optionText || radio.value || radio.getAttribute("aria-label") || "";
    }
    return radio.value || radio.getAttribute("aria-label") || "";
  }).filter(option => option);
  return options.length === 0 ? null : {
    type: FIELD_TYPE.RADIOGROUP,
    label: labelText,
    required: isRequired,
    options,
    $input: radios[0],
    $radioParent: radioGroup,
    $label: questionLabel
  };
}
export function getFormSnapshot() {
  const hostname = window.location.hostname;
  return hostname.includes("rippling-ats") ? getRipplingAtsFormSnapshot() : getRipplingFormSnapshot();
}
function getQuestionParagraph(element) {
  const paragraph = element.tagName?.toLowerCase() === "p" ? element : element.querySelector("p");
  if (!paragraph) return null;
  const selectAncestor = paragraph.closest('[data-testid="select-controller"]') || paragraph.closest('[role="combobox"]') || paragraph.closest('[role="listbox"]');
  if (selectAncestor) return null;
  const paragraphText = (paragraph.textContent || "").trim();
  return paragraphText.length > 3 ? paragraph : null;
}
function findRadioQuestionParagraph(field) {
  let current = field.closest('[data-testid="field"]') || field;
  for (let depth = 0; depth < 3 && current; depth++) {
    const parent = current.parentElement;
    if (!parent) break;
    const siblings = Array.from(parent.children);
    const currentIndex = siblings.indexOf(current);
    if (currentIndex < 0) break;
    for (let i = currentIndex - 1; i >= 0; i--) {
      const paragraph = getQuestionParagraph(siblings[i]);
      if (paragraph) return paragraph;
    }
    current = parent;
  }
  return null;
}
export function resolveRipplingRadioSnapshotLabel(field, fallbackLabel) {
  const questionParagraph = findRadioQuestionParagraph(field);
  return questionParagraph ? (questionParagraph.textContent || "").trim().replace(/<[^>]*>/g, "").trim() : fallbackLabel;
}
function getRipplingFormSnapshot() {
  const snapshot = {};
  const fieldNodes = getOrderedNodesSafe('//*[@data-testid="field"]');
  for (const fieldNode of fieldNodes) {
    const labelNode = getFirstOrderedNodeSafe('.//span[@id and contains(@id, "-label")] | .//span[@aria-describedby]', fieldNode);
    let label = "";
    if (labelNode) label = (labelNode.textContent || "").trim().replace(/[\u2731*]$/, "").trim();
    if (!label) {
      const labelledInput = getFirstOrderedNodeSafe('.//input[@aria-labelledby] | .//*[@role="combobox"][@aria-labelledby]', fieldNode) as HTMLInputElement;
      if (labelledInput) {
        const labelledBy = labelledInput.getAttribute("aria-labelledby");
        if (labelledBy) {
          const labelIds = labelledBy.split(" ");
          for (const labelId of labelIds) {
            const labelElement = document.getElementById(labelId);
            if (labelElement && (label = (labelElement.textContent || "").trim().replace(/[\u2731*]$/, "").trim())) break;
          }
        }
      }
    }
    if (!label) {
      let questionParagraph = null;
      let current = fieldNode;
      for (let depth = 0; depth < 5 && current; depth++) {
        const parent = current.parentElement;
        if (!parent) break;
        const paragraphs = Array.from(parent.querySelectorAll("p"));
        for (const paragraph of paragraphs) {
          const paragraphText = (paragraph.textContent || "").trim();
          if (paragraphText.length > 10) {
            const paragraphIndex = Array.from(parent.children).indexOf(paragraph);
            const fieldIndex = Array.from(parent.children).indexOf(current.closest('[data-testid="field"]') || current);
            if (paragraphIndex < fieldIndex) {
              questionParagraph = paragraph;
              break;
            }
          }
        }
        if (questionParagraph) break;
        current = parent;
      }
      if (questionParagraph) label = (questionParagraph.textContent || "").trim();
    }
    if (!label) continue;
    if (label.toLowerCase().includes("phone")) {
      const phoneSnapshot = getPhoneSnapshot(fieldNode, label);
      if (phoneSnapshot) {
        Object.assign(snapshot, phoneSnapshot);
        continue;
      }
    }
    const checkbox = getFirstOrderedNodeSafe('.//input[@type="checkbox"][@data-testid]', fieldNode) as HTMLInputElement;
    if (checkbox) {
      snapshot[label] = checkbox.checked ? "true" : "false";
      continue;
    }
    const selectController = getFirstOrderedNodeSafe('.//*[@data-testid="select-controller"] | .//*[@role="combobox"][@aria-haspopup="listbox"]', fieldNode) as HTMLElement;
    if (selectController) {
      const comboboxInput = selectController.querySelector<HTMLInputElement>('input[role="combobox"], input[data-input="select-search-input"]');
      let selectedValue = comboboxInput?.value || "";
      if (!selectedValue) {
        const combobox = selectController.querySelector('[role="combobox"]');
        selectedValue = combobox?.textContent?.trim() || "";
      }
      if (!selectedValue) {
        const singleValue = selectController.querySelector(".select__single-value, p, span");
        selectedValue = singleValue?.textContent?.trim() || "";
      }
      snapshot[label] = selectedValue;
      continue;
    }
    const nativeSelect = getFirstOrderedNodeSafe(".//select", fieldNode) as HTMLSelectElement;
    if (nativeSelect) {
      const selectedOption = nativeSelect.options[nativeSelect.selectedIndex];
      snapshot[label] = selectedOption?.text || "";
      continue;
    }
    const radios = getOrderedNodesSafe('.//input[@type="radio"] | .//*[@role="radio"]', fieldNode);
    if (radios.length > 0) {
      label = resolveRipplingRadioSnapshotLabel(fieldNode, label);
      const checkedRadio = radios.find(radio => radio.tagName === "INPUT" && radio.type === "radio" ? radio.checked : radio.getAttribute("aria-checked") === "true");
      if (checkedRadio) {
        const ariaLabel = checkedRadio.getAttribute("aria-label");
        if (ariaLabel) snapshot[label] = ariaLabel.trim();else {
          const radioLabel = checkedRadio.closest("label") || checkedRadio.closest('[data-testid*="checkbox-label"]') || checkedRadio.parentElement;
          if (radioLabel) {
            const radioLabelText = Array.from(radioLabel.childNodes).filter(childNode => childNode.nodeType === Node.TEXT_NODE || childNode.nodeType === Node.ELEMENT_NODE && !childNode.querySelector('input[type="radio"], input[type="checkbox"]')).map(labelChild => labelChild.textContent?.trim()).filter(Boolean).join(" ");
            snapshot[label] = radioLabelText || checkedRadio.value || "";
          } else snapshot[label] = checkedRadio.value || "";
        }
      } else snapshot[label] = "";
      continue;
    }
    const textInput = getFirstOrderedNodeSafe('.//input[@data-input][not(@type="hidden")] | .//input[@type="text"] | .//input[@type="email"] | .//input[@type="tel"] | .//input[@type="url"] | .//input[not(@type) and not(@role="combobox")] | .//textarea', fieldNode) as HTMLInputElement | HTMLTextAreaElement;
    if (textInput && textInput.type !== "file") snapshot[label] = textInput.value;
  }
  return snapshot;
}
function getRipplingAtsFormSnapshot() {
  const snapshot = {};
  const form = document.querySelector("form#job-application-form");
  if (!form) return snapshot;
  let formLabels = Array.from(form.querySelectorAll("label[for]"));
  const labelSet = new Set(formLabels);
  const allLabels = Array.from(document.querySelectorAll("label[for]"));
  for (const label of allLabels) {
    const forId = label.getAttribute("for");
    if (!forId) continue;
    const target = document.getElementById(forId);
    if (target) {
      const labelText = (label.textContent || "").trim().replace(/\s*\(required\)\s*/gi, "").trim();
      if (labelText) {
        const isEmployment = isInEmploymentSection(target);
        const isEducation = isInEducationSection(target);
        if (!(isEmployment || isEducation)) labelSet.add(label);
      }
    }
  }
  for (const formLabel of formLabels = Array.from(labelSet)) {
    const targetId = formLabel.getAttribute("for");
    if (!targetId) continue;
    const targetElement = document.getElementById(targetId) as any;
    if (!targetElement) continue;
    const questionLabel = (formLabel.textContent || "").trim().replace(/\s*\(required\)\s*/gi, "").trim();
    const isEmploymentField = isInEmploymentSection(targetElement);
    const isEducationField = isInEducationSection(targetElement);
    if (isEmploymentField || isEducationField || !questionLabel) continue;
    let value = "";
    if (targetElement.tagName === "SELECT") {
      const select = targetElement as HTMLSelectElement;
      value = select.options[select.selectedIndex]?.text?.trim() || "";
    } else if (targetElement.tagName === "INPUT") {
      const input = targetElement as HTMLInputElement;
      if (input.type === "checkbox") value = input.checked ? "true" : "false";else if (input.type === "radio") {
        const radios = form.querySelectorAll<HTMLInputElement>(`input[type="radio"][name="${input.name}"]`);
        for (const radio of Array.from(radios)) if (radio.checked) {
          const radioLabel = form.querySelector(`label[for="${radio.id}"]`);
          value = radioLabel?.textContent?.trim() || radio.value;
          break;
        }
      } else if (input.getAttribute("role") === "combobox" || input.closest(".Select")) {
        const selectContainer = input.closest(".Select") || input.closest(".Select-control") || input.parentElement;
        if (selectContainer) {
          const selectedValueNode = selectContainer.querySelector(".Select-value-label, .Select-value, .select__single-value");
          if (selectedValueNode) value = selectedValueNode.textContent?.trim() || "";
        }
      } else value = input.value || "";
    } else if (targetElement.tagName === "TEXTAREA") value = targetElement.value || "";else {
      const valueNode = targetElement.querySelector(".Select-value-label, .Select-value, .select__single-value");
      if (valueNode) value = valueNode.textContent?.trim() || "";else {
        const selectWrapper = targetElement.closest(".Select");
        if (selectWrapper) {
          const wrapperValueNode = selectWrapper.querySelector(".Select-value-label, .Select-value, .select__single-value");
          if (wrapperValueNode) value = wrapperValueNode.textContent?.trim() || "";
        }
      }
    }
    if (value) snapshot[questionLabel] = value;
  }
  return snapshot;
}
export function getEduSnapshot() {
  const educations = [];
  const headings = Array.from(document.querySelectorAll("h3"));
  const educationHeading = headings.find(heading => heading.textContent?.trim() === "Education");
  const addEducationButton = Array.from(document.querySelectorAll("button")).find(button => {
    const buttonText = button.textContent?.trim() || "";
    const ariaLabel = button.getAttribute("aria-label") || "";
    return buttonText.includes("Add More Education History") || ariaLabel.includes("Add More Education History");
  });
  if (!educationHeading || !addEducationButton) return educations;
  const form = document.querySelector("form#job-application-form");
  if (!form) return educations;
  const formControls = Array.from(form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select"));
  const entriesByIndex = new Map();
  for (const control of formControls) {
    const headingPosition = educationHeading.compareDocumentPosition(control);
    const isAfterHeading = (headingPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
    const buttonPosition = control.compareDocumentPosition(addEducationButton);
    const isBeforeButton = (buttonPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
    if (isAfterHeading && isBeforeButton) {
      const controlId = control.id || "";
      const controlName = control.name || "";
      const indexMatch = (controlId + controlName).match(/\.response\.(\d+)\./) || (controlId + controlName).match(/response\.(\d+)\./) || (controlId + controlName).match(/\[(\d+)\]/) || (controlId + controlName).match(/--(\d+)/) || (controlId + controlName).match(/-(\d+)-/);
      if (indexMatch) {
        const entryIndex = parseInt(indexMatch[1], 10);
        if (!entriesByIndex.has(entryIndex)) entriesByIndex.set(entryIndex, new Map());
        const labelElement = control.getAttribute("aria-labelledby") && document.getElementById(control.getAttribute("aria-labelledby") || "") || control.id && document.querySelector(`label[for="${control.id}"]`) || control.closest("label");
        if (labelElement) {
          const labelText = (labelElement.textContent || "").trim().replace(/\s*\(required\)\s*/gi, "").trim();
          let value = "";
          if (control.tagName === "SELECT") {
            const select = control as HTMLSelectElement;
            value = select.options[select.selectedIndex]?.text?.trim() || "";
          } else if (control.tagName === "INPUT") {
            const input = control as HTMLInputElement;
            value = input.type === "checkbox" ? input.checked ? "true" : "false" : input.value || "";
          } else if (control.tagName === "TEXTAREA") value = control.value || "";
          if (labelText && value) entriesByIndex.get(entryIndex).set(labelText, value);
        }
      }
    }
  }
  const sortedIndexes = Array.from(entriesByIndex.keys()).sort((indexA, indexB) => indexA - indexB);
  for (const sortedIndex of sortedIndexes) {
    const entryFields = entriesByIndex.get(sortedIndex);
    if (entryFields.size > 0) {
      const entry = {};
      for (const [fieldLabel, fieldValue] of entryFields.entries()) entry[fieldLabel] = fieldValue;
      educations.push(entry);
    }
  }
  return educations;
}
export function getEmploymentSnapshot() {
  const employments = [];
  const headings = Array.from(document.querySelectorAll("h3"));
  const employmentHeading = headings.find(heading => heading.textContent?.trim() === "Employment History");
  const addPositionButton = Array.from(document.querySelectorAll("button")).find(button => {
    const buttonText = button.textContent?.trim() || "";
    return buttonText.includes("Add Another Position");
  });
  if (!employmentHeading || !addPositionButton) return employments;
  const form = document.querySelector("form#job-application-form");
  if (!form) return employments;
  const formControls = Array.from(form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select"));
  const entriesByIndex = new Map();
  for (const control of formControls) {
    const headingPosition = employmentHeading.compareDocumentPosition(control);
    const isAfterHeading = (headingPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
    const buttonPosition = control.compareDocumentPosition(addPositionButton);
    const isBeforeButton = (buttonPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
    if (isAfterHeading && isBeforeButton) {
      const controlId = control.id || "";
      const controlName = control.name || "";
      const indexMatch = (controlId + controlName).match(/\.response\.(\d+)\./) || (controlId + controlName).match(/response\.(\d+)\./) || (controlId + controlName).match(/\[(\d+)\]/) || (controlId + controlName).match(/--(\d+)/) || (controlId + controlName).match(/-(\d+)-/);
      if (indexMatch) {
        const entryIndex = parseInt(indexMatch[1], 10);
        if (!entriesByIndex.has(entryIndex)) entriesByIndex.set(entryIndex, new Map());
        const labelElement = control.getAttribute("aria-labelledby") && document.getElementById(control.getAttribute("aria-labelledby") || "") || control.id && document.querySelector(`label[for="${control.id}"]`) || control.closest("label");
        if (labelElement) {
          const labelText = (labelElement.textContent || "").trim().replace(/\s*\(required\)\s*/gi, "").trim();
          let value = "";
          if (control.tagName === "SELECT") {
            const select = control as HTMLSelectElement;
            value = select.options[select.selectedIndex]?.text?.trim() || "";
          } else if (control.tagName === "INPUT") {
            const input = control as HTMLInputElement;
            value = input.type === "checkbox" ? input.checked ? "true" : "false" : input.value || "";
          } else if (control.tagName === "TEXTAREA") value = control.value || "";
          if (labelText && value) entriesByIndex.get(entryIndex).set(labelText, value);
        }
      }
    }
  }
  const sortedIndexes = Array.from(entriesByIndex.keys()).sort((indexA, indexB) => indexA - indexB);
  for (const sortedIndex of sortedIndexes) {
    const entryFields = entriesByIndex.get(sortedIndex);
    if (entryFields.size > 0) {
      const entry = {};
      for (const [fieldLabel, fieldValue] of entryFields.entries()) entry[fieldLabel] = fieldValue;
      employments.push(entry);
    }
  }
  return employments;
}
export function getEduAndEmploymentSnapshot() {
  const educations = getEduSnapshot();
  const employments = getEmploymentSnapshot();
  const snapshot: Record<string, any> = {};
  if (educations && educations.length > 0) snapshot.education = educations;
  if (employments && employments.length > 0) snapshot.employment = employments;
  return snapshot;
}
