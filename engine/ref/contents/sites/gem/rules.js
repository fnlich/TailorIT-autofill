var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "normalizeGemFileUploadLabel",
    () => normalizeGemFileUploadLabel
  ),
  parcelHelpers.export(
    exports,
    "shouldSkipGemFileUploadRule",
    () => shouldSkipGemFileUploadRule
  ),
  parcelHelpers.export(exports, "isGemResumeUploadLabel", () => isGemResumeUploadLabel),
  parcelHelpers.export(
    exports,
    "isGemCoverLetterUploadLabel",
    () => isGemCoverLetterUploadLabel
  ),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay");
let RESUME_LABEL = "Resume/CV";
function stripRequiredAsterisk(label) {
  return label.replace(/\s*\*\s*$/, "").trim()
}
function normalizeGemFileUploadLabel(label) {
  let trimmedLabel = label.trim();
  return isGemResumeUploadLabel(trimmedLabel)
    ? RESUME_LABEL
    : isGemCoverLetterUploadLabel(trimmedLabel) ? "Cover Letter" : label
}
function shouldSkipGemFileUploadRule(label) {
  return isGemResumeUploadLabel(label.trim()) || isGemCoverLetterUploadLabel(label.trim())
}
function isGemResumeUploadLabel(label) {
  return /^resume(?:\/cv)?$/i.test(label.trim())
}
function isGemCoverLetterUploadLabel(label) {
  return /^cover\s*letter$/i.test(label.trim())
}
function findTextInput(container) {
  return (0, _xpath.getFirstOrderedNodeSafe)(
    './/textarea | .//input[@type="text" or not(@type)]',
    container
  )
}
async function extractRules() {
  let rules = [],
    formElement = Array.from(document.querySelectorAll('[class*="form-"]'))
      .find(element => !element.className.includes("formLayout-")),
    formLayout = document.querySelector('[class*="formLayout-"]');
  if (!formElement && !formLayout) return rules;
  let containerSet = new Set;
  if (formElement) {
    let columnContainers = (0, _xpath.getOrderedNodesSafe)(
        './/div[contains(@class, "flex-")][contains(@style, "flex-direction: column")][not(ancestor::div[contains(@class, "formLayout-")])]',
        formElement
      ),
      inputContainers = (0, _xpath.getOrderedNodesSafe)(
        './/div[contains(@class, "input-")][not(ancestor::div[contains(@class, "formLayout-")])]',
        formElement
      );
    columnContainers.forEach(container => containerSet.add(container)),
      inputContainers.forEach(container => containerSet.add(container))
  }
  if (formLayout) {
    let layoutColumnContainers = (0, _xpath.getOrderedNodesSafe)(
        './/div[contains(@class, "flex-")][contains(@style, "flex-direction: column")]',
        formLayout
      ),
      layoutInputContainers = (0, _xpath.getOrderedNodesSafe)('.//div[contains(@class, "input-")]', formLayout);
    layoutColumnContainers.forEach(container => containerSet.add(container)),
      layoutInputContainers.forEach(container => containerSet.add(container))
  }
  let containers = Array.from(containerSet);
  for (let container of containers) {
    let rule = await extractRuleFromContainer(container);
    rule && rules.push(rule)
  }
  return rules
}
function getFieldDescription(container, labelNode, input) {
  let describedByNodes = (input.getAttribute?.("aria-describedby") || "")
      .split(/\s+/)
      .filter(Boolean)
      .map(id => document.getElementById(id))
      .filter(node => !!node && container.contains(node)),
    secondaryTextNode = labelNode.parentElement?.querySelector('[class*="body-"][class*="secondary-"]'),
    descriptionNodes = describedByNodes.length ? describedByNodes : secondaryTextNode ? [secondaryTextNode] : [],
    descriptionTexts = descriptionNodes
      .filter(node => {
        if (node.contains(input)
          || node.contains(labelNode)
          || node.matches('[role="alert"], [role="status"]')
          || /error|invalid|validation/i.test(node.className))
          return false;
        for (let ancestor = node; ancestor; ancestor = ancestor.parentElement) {
          if (ancestor.hidden || "true" === ancestor.getAttribute("aria-hidden")) return false;
          let style = getComputedStyle(ancestor);
          if ("none" === style.display || "hidden" === style.visibility) return false;
          if (ancestor === container) break
        }
        return true
      })
      .map(node => node.textContent?.replace(/\s+/g, " ").trim() || "")
      .filter(Boolean);
  return [...new Set(descriptionTexts)].join("\n") || undefined
}
async function extractRuleFromContainer(container) {
  let labelNode = (0, _xpath.getFirstOrderedNodeSafe)('.//*[contains(@class, "bodyImportant-")]', container);
  if (!labelNode) return null;
  let label = (labelNode.textContent || "").trim();
  if (!(label = stripRequiredAsterisk(label))) return null;
  let hasRequiredAsterisk = !!(0, _xpath.getFirstOrderedNodeSafe)(
      './/*[contains(@class, "requiredAsterisk-")]',
      container
    ),
    hasAsteriskInLabel = label.includes("*") || (labelNode.textContent || "").includes("*"),
    isRequired = hasRequiredAsterisk || hasAsteriskInLabel,
    fileInput = (0, _xpath.getFirstOrderedNodeSafe)('.//input[@type="file"]', container);
  if (fileInput && shouldSkipGemFileUploadRule(label)) return null;
  let checkboxes = (0, _xpath.getOrderedNodesSafe)('.//input[@type="checkbox"]', container);
  if (checkboxes.length > 0) {
    let checkboxOptions = checkboxes.map(checkbox => {
        let checkboxLabel = checkbox.id ? document.querySelector(`label[for="${checkbox.id}"]`) : null;
        if (!checkboxLabel) return checkbox.value || "";
        let checkboxLabelBody = checkboxLabel.querySelector('div[class*="body-"]');
        return checkboxLabelBody?.textContent?.trim() || checkboxLabel.textContent?.trim() || checkbox.value || ""
      })
      .filter(option => option);
    return {
      type: _enums.FIELD_TYPE.CHECKBOX,
      label: label,
      required: isRequired,
      options: checkboxOptions,
      $input: checkboxes[0],
      $label: labelNode,
      $checkboxs: checkboxes,
      $radioParent: container
    }
  }
  let radios = (0, _xpath.getOrderedNodesSafe)('.//input[@type="radio"]', container);
  if (radios.length > 0) {
    let radioOptions = radios.map(radio => {
        let radioLabel = document.querySelector(`label[for="${radio.id}"]`);
        if (!radioLabel) return radio.value || "";
        let radioLabelBody = radioLabel.querySelector('div[class*="body-"]');
        return radioLabelBody?.textContent?.trim() || radioLabel.textContent?.trim() || radio.value || ""
      }),
      radioParent = radios[0]?.closest('div[class*="flex-"]');
    return {
      type: _enums.FIELD_TYPE.RADIOGROUP,
      label: label,
      required: isRequired,
      options: radioOptions.filter(option => option),
      $input: radios[0],
      $label: labelNode,
      $radioParent: radioParent || container
    }
  }
  let selectButton = (0, _xpath.getFirstOrderedNodeSafe)(
    './/button[contains(@class, "button-")][contains(@class, "inputGroupEligible-")]',
    container
  );
  if (selectButton) {
    let selectOptions = [], menu = null;
    try {
      document.body.click(),
        await (0, _delay.delay)(200),
        selectButton.focus(),
        await (0, _delay.delay)(100),
        selectButton.click();
      let attempts = 0, maxAttempts = 20;
      for (; attempts < maxAttempts && !menu;) {
        await (0, _delay.delay)(50), attempts++;
        let ariaControls = selectButton.getAttribute("aria-controls"),
          ariaOwns = selectButton.getAttribute("aria-owns");
        if (ariaControls ? menu = document.getElementById(ariaControls) : ariaOwns && (menu = document.getElementById(ariaOwns)),
          !menu) {
          let gemMenus = Array.from(document.querySelectorAll('menu[class*="menu-"], menu[role="menu"]')),
            visibleGemMenus = gemMenus.filter(menuElement => null !== menuElement.offsetParent && "none" !== menuElement.style.display);
          visibleGemMenus.length > 0 && (menu = visibleGemMenus[visibleGemMenus.length - 1])
        }
        if (!menu) {
          let fieldContainer = selectButton.closest('div[class*="input-"], div[class*="flex-"]');
          fieldContainer
            && (menu = fieldContainer.querySelector('menu, [role="listbox"], [role="menu"], ul[role="listbox"], ul[role="menu"]'))
        }
        if (!menu) {
          let allMenus = Array.from(document.querySelectorAll('menu, [role="listbox"], [role="menu"]')),
            visibleMenus = allMenus.filter(menuElement => null !== menuElement.offsetParent && "none" !== menuElement.style.display);
          visibleMenus.length > 0 && (menu = visibleMenus[visibleMenus.length - 1])
        }
        if (!menu) {
          let menuItems = Array.from(document.querySelectorAll('li[role="menuitem"], div[role="option"], li[role="option"], button[role="option"]')),
            visibleMenuItems = menuItems.filter(menuItem => null !== menuItem.offsetParent);
          if (visibleMenuItems.length > 0) {
            let firstMenuItem = visibleMenuItems[0];
            menu = firstMenuItem.closest('menu, [role="listbox"], [role="menu"], ul') || null
          }
        }
      }
      if (menu) {
        let optionNodes = menu.querySelectorAll('li[role="menuitem"], li[role="option"], [role="option"], button[role="option"]');
        optionNodes.forEach(optionNode => {
          let optionElement = optionNode;
          if (null !== optionElement.offsetParent) {
            let optionTextNode = optionElement.querySelector('div[class*="text-"], div[class*="mainContent-"]') || optionElement,
              optionText = optionTextNode.textContent?.trim() || "";
            optionText && "Please select" !== optionText && "Select an option" !== optionText && selectOptions.push(optionText)
          }
        })
      }
      selectButton.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
        await (0, _delay.delay)(150),
        document.body.click(),
        await (0, _delay.delay)(150),
        menu && null !== menu.offsetParent && (selectButton.click(), await (0, _delay.delay)(150))
    } catch (error) {
      try {
        document.body.click(),
          selectButton.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
          await (0, _delay.delay)(100)
      } catch {}
    }
    return {
      type: _enums.FIELD_TYPE.SELECT,
      label: label,
      required: isRequired,
      $input: selectButton,
      $label: labelNode,
      options: selectOptions
    }
  }
  let textInput = findTextInput(container);
  if (textInput) {
    let description = getFieldDescription(container, labelNode, textInput);
    return {
      type: _enums.FIELD_TYPE.TEXT,
      ...description ? { description: description } : {},
      label: label,
      required: isRequired,
      $input: textInput,
      $label: labelNode
    }
  }
  return null
}
async function getFormSnapshot() {
  let snapshot = {},
    formElement = Array.from(document.querySelectorAll('[class*="form-"]'))
      .find(element => !element.className.includes("formLayout-")),
    formLayout = document.querySelector('[class*="formLayout-"]');
  if (!formElement && !formLayout) return snapshot;
  let containerSet = new Set;
  if (formElement) {
    let columnContainers = (0, _xpath.getOrderedNodesSafe)(
        './/div[contains(@class, "flex-")][contains(@style, "flex-direction: column")][not(ancestor::div[contains(@class, "formLayout-")])]',
        formElement
      ),
      inputContainers = (0, _xpath.getOrderedNodesSafe)(
        './/div[contains(@class, "input-")][not(ancestor::div[contains(@class, "formLayout-")])]',
        formElement
      );
    columnContainers.forEach(container => containerSet.add(container)),
      inputContainers.forEach(container => containerSet.add(container))
  }
  if (formLayout) {
    let layoutColumnContainers = (0, _xpath.getOrderedNodesSafe)(
        './/div[contains(@class, "flex-")][contains(@style, "flex-direction: column")]',
        formLayout
      ),
      layoutInputContainers = (0, _xpath.getOrderedNodesSafe)('.//div[contains(@class, "input-")]', formLayout);
    layoutColumnContainers.forEach(container => containerSet.add(container)),
      layoutInputContainers.forEach(container => containerSet.add(container))
  }
  let containers = Array.from(containerSet), seenLabels = new Set;
  for (let container of containers) {
    let labelNode = (0, _xpath.getFirstOrderedNodeSafe)('.//*[contains(@class, "bodyImportant-")]', container);
    if (!labelNode) continue;
    let label = (labelNode.textContent || "").trim();
    if (!(label = stripRequiredAsterisk(label))) continue;
    let textInput = findTextInput(container);
    if (textInput) {
      if (seenLabels.has(label)) continue;
      seenLabels.add(label), snapshot[label] = textInput.value || "";
      continue
    }
    let checkboxes = (0, _xpath.getOrderedNodesSafe)('.//input[@type="checkbox"]', container);
    if (checkboxes.length > 0) {
      if (seenLabels.has(label)) continue;
      seenLabels.add(label),
        snapshot[label] = checkboxes
          .filter(checkbox => checkbox.checked)
          .map(checkbox => {
            let checkboxLabel = checkbox.id ? document.querySelector(`label[for="${checkbox.id}"]`) : null,
              checkboxLabelBody = checkboxLabel?.querySelector('div[class*="body-"]');
            return checkboxLabelBody?.textContent?.trim() || checkboxLabel?.textContent?.trim() || checkbox.value || ""
          })
          .filter(option => option);
      continue
    }
    let checkedRadio = (0, _xpath.getOrderedNodesSafe)('.//input[@type="radio"]', container).find(radio => radio.checked),
      radioLabel = checkedRadio ? checkedRadio.labels?.[0] || checkedRadio.closest("label") : null,
      hasCheckedRadio = !!checkedRadio;
    if (hasCheckedRadio) {
      let selectedText = "";
      if (radioLabel) {
        let radioLabelBody = radioLabel.querySelector('div[class*="body-"]');
        if (radioLabelBody && (selectedText = radioLabelBody.textContent?.trim() || ""),
          !selectedText) {
          let childDivs = Array.from(radioLabel.children).filter(child => "DIV" === child.tagName);
          for (let childDiv of childDivs) {
            let childText = childDiv.textContent?.trim() || "";
            if (childText && "" !== childText) {
              selectedText = childText;
              break
            }
          }
        }
        selectedText || (selectedText = radioLabel.textContent?.trim() || "")
      }
      if (!selectedText && checkedRadio && (selectedText = checkedRadio.value || ""),
        seenLabels.has(label)) continue;
      seenLabels.add(label), snapshot[label] = selectedText;
      continue
    }
    {
      let anyRadio = container.querySelector('input[type="radio"]');
      if (anyRadio) {
        if (seenLabels.has(label)) continue;
        seenLabels.add(label), snapshot[label] = "";
        continue
      }
    }
    let fileInput = (0, _xpath.getFirstOrderedNodeSafe)('.//input[@type="file"]', container);
    if (fileInput) {
      let fileLabel = normalizeGemFileUploadLabel(label);
      if (seenLabels.has(fileLabel)) continue;
      seenLabels.add(fileLabel),
        fileInput.files && fileInput.files.length > 0 ? snapshot[fileLabel] = fileInput.files[0].name : snapshot[fileLabel] = "";
      continue
    }
    let selectButton = (0, _xpath.getFirstOrderedNodeSafe)(
      './/button[contains(@class, "button-")][contains(@class, "inputGroupEligible-")]',
      container
    );
    if (selectButton) {
      if (seenLabels.has(label)) continue;
      seenLabels.add(label);
      let buttonContent = selectButton.querySelector('[class*="buttonContentContainer-"]');
      if (buttonContent) {
        let buttonText = buttonContent.textContent?.trim();
        buttonText && "Please select" !== buttonText && "Select an option" !== buttonText
          ? snapshot[label] = buttonText
          : snapshot[label] = ""
      } else snapshot[label] = ""
    }
  }
  return snapshot
}
