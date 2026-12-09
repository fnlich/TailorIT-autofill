import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe, getOrderedNodesSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { RESUME_LABEL, EXTRACT_RULE_FROM_CONTAINER_MAX_ATTEMPTS } from "../../constants/sites/shared";
function stripRequiredAsterisk(label) {
  return label.replace(/\s*\*\s*$/, "").trim();
}
export function normalizeGemFileUploadLabel(label) {
  const trimmedLabel = label.trim();
  return isGemResumeUploadLabel(trimmedLabel) ? RESUME_LABEL : isGemCoverLetterUploadLabel(trimmedLabel) ? "Cover Letter" : label;
}
export function shouldSkipGemFileUploadRule(label) {
  return isGemResumeUploadLabel(label.trim()) || isGemCoverLetterUploadLabel(label.trim());
}
export function isGemResumeUploadLabel(label) {
  return /^resume(?:\/cv)?$/i.test(label.trim());
}
export function isGemCoverLetterUploadLabel(label) {
  return /^cover\s*letter$/i.test(label.trim());
}
function findTextInput(container) {
  return getFirstOrderedNodeSafe('.//textarea | .//input[@type="text" or not(@type)]', container);
}
export async function extractRules() {
  const rules = [];
  const formElement = Array.from(document.querySelectorAll('[class*="form-"]')).find(element => !element.className.includes("formLayout-"));
  const formLayout = document.querySelector('[class*="formLayout-"]');
  if (!formElement && !formLayout) return rules;
  const containerSet = new Set();
  if (formElement) {
    const columnContainers = getOrderedNodesSafe('.//div[contains(@class, "flex-")][contains(@style, "flex-direction: column")][not(ancestor::div[contains(@class, "formLayout-")])]', formElement);
    const inputContainers = getOrderedNodesSafe('.//div[contains(@class, "input-")][not(ancestor::div[contains(@class, "formLayout-")])]', formElement);
    columnContainers.forEach(container => containerSet.add(container));
    inputContainers.forEach(container => containerSet.add(container));
  }
  if (formLayout) {
    const layoutColumnContainers = getOrderedNodesSafe('.//div[contains(@class, "flex-")][contains(@style, "flex-direction: column")]', formLayout);
    const layoutInputContainers = getOrderedNodesSafe('.//div[contains(@class, "input-")]', formLayout);
    layoutColumnContainers.forEach(container => containerSet.add(container));
    layoutInputContainers.forEach(container => containerSet.add(container));
  }
  const containers = Array.from(containerSet);
  for (const container of containers) {
    const rule = await extractRuleFromContainer(container);
    if (rule) rules.push(rule);
  }
  return rules;
}
function getFieldDescription(container, labelNode, input) {
  const describedByNodes = (input.getAttribute?.("aria-describedby") || "").split(/\s+/).filter(Boolean).map(id => document.getElementById(id)).filter(node => !!node && container.contains(node));
  const secondaryTextNode = labelNode.parentElement?.querySelector('[class*="body-"][class*="secondary-"]');
  const descriptionNodes = describedByNodes.length ? describedByNodes : secondaryTextNode ? [secondaryTextNode] : [];
  const descriptionTexts = descriptionNodes.filter(node => {
    if (node.contains(input) || node.contains(labelNode) || node.matches('[role="alert"], [role="status"]') || /error|invalid|validation/i.test(node.className)) return false;
    for (let ancestor = node; ancestor; ancestor = ancestor.parentElement) {
      if (ancestor.hidden || ancestor.getAttribute("aria-hidden") === "true") return false;
      const style = getComputedStyle(ancestor);
      if (style.display === "none" || style.visibility === "hidden") return false;
      if (ancestor === container) break;
    }
    return true;
  }).map(node => node.textContent?.replace(/\s+/g, " ").trim() || "").filter(Boolean);
  return [...new Set(descriptionTexts)].join("\n") || undefined;
}
async function extractRuleFromContainer(container) {
  const labelNode = getFirstOrderedNodeSafe('.//*[contains(@class, "bodyImportant-")]', container);
  if (!labelNode) return null;
  let label = (labelNode.textContent || "").trim();
  if (!(label = stripRequiredAsterisk(label))) return null;
  const hasRequiredAsterisk = !!getFirstOrderedNodeSafe('.//*[contains(@class, "requiredAsterisk-")]', container);
  const hasAsteriskInLabel = label.includes("*") || (labelNode.textContent || "").includes("*");
  const isRequired = hasRequiredAsterisk || hasAsteriskInLabel;
  const fileInput = getFirstOrderedNodeSafe('.//input[@type="file"]', container);
  if (fileInput && shouldSkipGemFileUploadRule(label)) return null;
  const checkboxes = getOrderedNodesSafe('.//input[@type="checkbox"]', container);
  if (checkboxes.length > 0) {
    const checkboxOptions = checkboxes.map(checkbox => {
      const checkboxLabel = checkbox.id ? document.querySelector(`label[for="${checkbox.id}"]`) : null;
      if (!checkboxLabel) return checkbox.value || "";
      const checkboxLabelBody = checkboxLabel.querySelector('div[class*="body-"]');
      return checkboxLabelBody?.textContent?.trim() || checkboxLabel.textContent?.trim() || checkbox.value || "";
    }).filter(option => option);
    return {
      type: FIELD_TYPE.CHECKBOX,
      label,
      required: isRequired,
      options: checkboxOptions,
      $input: checkboxes[0],
      $label: labelNode,
      $checkboxs: checkboxes,
      $radioParent: container
    };
  }
  const radios = getOrderedNodesSafe('.//input[@type="radio"]', container);
  if (radios.length > 0) {
    const radioOptions = radios.map(radio => {
      const radioLabel = document.querySelector(`label[for="${radio.id}"]`);
      if (!radioLabel) return radio.value || "";
      const radioLabelBody = radioLabel.querySelector('div[class*="body-"]');
      return radioLabelBody?.textContent?.trim() || radioLabel.textContent?.trim() || radio.value || "";
    });
    const radioParent = radios[0]?.closest('div[class*="flex-"]');
    return {
      type: FIELD_TYPE.RADIOGROUP,
      label,
      required: isRequired,
      options: radioOptions.filter(option => option),
      $input: radios[0],
      $label: labelNode,
      $radioParent: radioParent || container
    };
  }
  const selectButton = getFirstOrderedNodeSafe('.//button[contains(@class, "button-")][contains(@class, "inputGroupEligible-")]', container) as HTMLButtonElement;
  if (selectButton) {
    const selectOptions = [];
    let menu = null;
    try {
      document.body.click();
      await delay(200);
      selectButton.focus();
      await delay(100);
      selectButton.click();
      let attempts = 0;
      while (attempts < EXTRACT_RULE_FROM_CONTAINER_MAX_ATTEMPTS && !menu) {
        await delay(50);
        attempts++;
        const ariaControls = selectButton.getAttribute("aria-controls");
        const ariaOwns = selectButton.getAttribute("aria-owns");
        if (ariaControls) menu = document.getElementById(ariaControls);else if (ariaOwns) menu = document.getElementById(ariaOwns);
        if (!menu) {
          const gemMenus = Array.from(document.querySelectorAll<HTMLElement>('menu[class*="menu-"], menu[role="menu"]'));
          const visibleGemMenus = gemMenus.filter(menuElement => menuElement.offsetParent !== null && menuElement.style.display !== "none");
          if (visibleGemMenus.length > 0) menu = visibleGemMenus[visibleGemMenus.length - 1];
        }
        if (!menu) {
          const fieldContainer = selectButton.closest('div[class*="input-"], div[class*="flex-"]');
          if (fieldContainer) menu = fieldContainer.querySelector('menu, [role="listbox"], [role="menu"], ul[role="listbox"], ul[role="menu"]');
        }
        if (!menu) {
          const allMenus = Array.from(document.querySelectorAll<HTMLElement>('menu, [role="listbox"], [role="menu"]'));
          const visibleMenus = allMenus.filter(menuElement => menuElement.offsetParent !== null && menuElement.style.display !== "none");
          if (visibleMenus.length > 0) menu = visibleMenus[visibleMenus.length - 1];
        }
        if (!menu) {
          const menuItems = Array.from(document.querySelectorAll<HTMLLIElement | HTMLElement | HTMLButtonElement>('li[role="menuitem"], div[role="option"], li[role="option"], button[role="option"]'));
          const visibleMenuItems = menuItems.filter(menuItem => menuItem.offsetParent !== null);
          if (visibleMenuItems.length > 0) {
            const firstMenuItem = visibleMenuItems[0];
            menu = firstMenuItem.closest('menu, [role="listbox"], [role="menu"], ul') || null;
          }
        }
      }
      if (menu) {
        const optionNodes = menu.querySelectorAll('li[role="menuitem"], li[role="option"], [role="option"], button[role="option"]');
        optionNodes.forEach(optionNode => {
          const optionElement = optionNode;
          if (optionElement.offsetParent !== null) {
            const optionTextNode = optionElement.querySelector('div[class*="text-"], div[class*="mainContent-"]') || optionElement;
            const optionText = optionTextNode.textContent?.trim() || "";
            if (optionText && optionText !== "Please select" && optionText !== "Select an option") selectOptions.push(optionText);
          }
        });
      }
      selectButton.dispatchEvent(new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true
      }));
      await delay(150);
      document.body.click();
      await delay(150);
      if (menu && menu.offsetParent !== null) {
        selectButton.click();
        await delay(150);
      }
    } catch (error) {
      try {
        document.body.click();
        selectButton.dispatchEvent(new KeyboardEvent("keydown", {
          key: "Escape",
          bubbles: true
        }));
        await delay(100);
      } catch {}
    }
    return {
      type: FIELD_TYPE.SELECT,
      label,
      required: isRequired,
      $input: selectButton,
      $label: labelNode,
      options: selectOptions
    };
  }
  const textInput = findTextInput(container);
  if (textInput) {
    const description = getFieldDescription(container, labelNode, textInput);
    return {
      type: FIELD_TYPE.TEXT,
      ...(description ? {
        description
      } : {}),
      label,
      required: isRequired,
      $input: textInput,
      $label: labelNode
    };
  }
  return null;
}
export async function getFormSnapshot() {
  const snapshot = {};
  const formElement = Array.from(document.querySelectorAll('[class*="form-"]')).find(element => !element.className.includes("formLayout-"));
  const formLayout = document.querySelector('[class*="formLayout-"]');
  if (!formElement && !formLayout) return snapshot;
  const containerSet = new Set();
  if (formElement) {
    const columnContainers = getOrderedNodesSafe('.//div[contains(@class, "flex-")][contains(@style, "flex-direction: column")][not(ancestor::div[contains(@class, "formLayout-")])]', formElement);
    const inputContainers = getOrderedNodesSafe('.//div[contains(@class, "input-")][not(ancestor::div[contains(@class, "formLayout-")])]', formElement);
    columnContainers.forEach(container => containerSet.add(container));
    inputContainers.forEach(container => containerSet.add(container));
  }
  if (formLayout) {
    const layoutColumnContainers = getOrderedNodesSafe('.//div[contains(@class, "flex-")][contains(@style, "flex-direction: column")]', formLayout);
    const layoutInputContainers = getOrderedNodesSafe('.//div[contains(@class, "input-")]', formLayout);
    layoutColumnContainers.forEach(container => containerSet.add(container));
    layoutInputContainers.forEach(container => containerSet.add(container));
  }
  const containers = Array.from(containerSet);
  const seenLabels = new Set();
  for (const container of containers) {
    const labelNode = getFirstOrderedNodeSafe('.//*[contains(@class, "bodyImportant-")]', container);
    if (!labelNode) continue;
    let label = (labelNode.textContent || "").trim();
    if (!(label = stripRequiredAsterisk(label))) continue;
    const textInput = findTextInput(container) as HTMLInputElement;
    if (textInput) {
      if (seenLabels.has(label)) continue;
      seenLabels.add(label);
      snapshot[label] = textInput.value || "";
      continue;
    }
    const checkboxes = getOrderedNodesSafe('.//input[@type="checkbox"]', container);
    if (checkboxes.length > 0) {
      if (seenLabels.has(label)) continue;
      seenLabels.add(label);
      snapshot[label] = checkboxes.filter(checkbox => checkbox.checked).map(checkbox => {
        const checkboxLabel = checkbox.id ? document.querySelector(`label[for="${checkbox.id}"]`) : null;
        const checkboxLabelBody = checkboxLabel?.querySelector('div[class*="body-"]');
        return checkboxLabelBody?.textContent?.trim() || checkboxLabel?.textContent?.trim() || checkbox.value || "";
      }).filter(option => option);
      continue;
    }
    const checkedRadio = getOrderedNodesSafe('.//input[@type="radio"]', container).find(radio => radio.checked);
    const radioLabel = checkedRadio ? checkedRadio.labels?.[0] || checkedRadio.closest("label") : null;
    const hasCheckedRadio = !!checkedRadio;
    if (hasCheckedRadio) {
      let selectedText = "";
      if (radioLabel) {
        const radioLabelBody = radioLabel.querySelector('div[class*="body-"]');
        if (radioLabelBody) selectedText = radioLabelBody.textContent?.trim() || "";
        if (!selectedText) {
          const childDivs = Array.from(radioLabel.children).filter(child => child.tagName === "DIV");
          for (const childDiv of childDivs) {
            const childText = childDiv.textContent?.trim() || "";
            if (childText && childText !== "") {
              selectedText = childText;
              break;
            }
          }
        }
        if (!selectedText) selectedText = radioLabel.textContent?.trim() || "";
      }
      if (!selectedText && checkedRadio) selectedText = checkedRadio.value || "";
      if (seenLabels.has(label)) continue;
      seenLabels.add(label);
      snapshot[label] = selectedText;
      continue;
    }
    {
      const anyRadio = container.querySelector('input[type="radio"]');
      if (anyRadio) {
        if (seenLabels.has(label)) continue;
        seenLabels.add(label);
        snapshot[label] = "";
        continue;
      }
    }
    const fileInput = getFirstOrderedNodeSafe('.//input[@type="file"]', container) as HTMLInputElement;
    if (fileInput) {
      const fileLabel = normalizeGemFileUploadLabel(label);
      if (seenLabels.has(fileLabel)) continue;
      seenLabels.add(fileLabel);
      if (fileInput.files && fileInput.files.length > 0) snapshot[fileLabel] = fileInput.files[0].name;else snapshot[fileLabel] = "";
      continue;
    }
    const selectButton = getFirstOrderedNodeSafe('.//button[contains(@class, "button-")][contains(@class, "inputGroupEligible-")]', container) as HTMLButtonElement;
    if (selectButton) {
      if (seenLabels.has(label)) continue;
      seenLabels.add(label);
      const buttonContent = selectButton.querySelector('[class*="buttonContentContainer-"]');
      if (buttonContent) {
        const buttonText = buttonContent.textContent?.trim();
        if (buttonText && buttonText !== "Please select" && buttonText !== "Select an option") snapshot[label] = buttonText;else snapshot[label] = "";
      } else snapshot[label] = "";
    }
  }
  return snapshot;
}
