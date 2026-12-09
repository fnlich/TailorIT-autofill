import { isExactChoiceMatch, findExactChoice } from "../../fill/methods/choice-match";
import { ValueError } from "../../fill/shared/filler";
import { resolveAutofillCountry } from "../../fill/shared/autofill-country";
import { isMatched, fetchPdfAsBlob } from "../../fill/methods/answer";
import { uploadFiles } from "../../fill/methods/dom";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe, getOrderedNodesSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import getTargetOrTimeout from "../../utils/get-target-or-timeout";
import { resolveJobdivaCountryOption, normalizeJobdivaPhoneValue } from "./answer";
import { findJobdivaStartWithResumeCard } from "./registration-card";
import { resolveJobdivaSurface } from "./surface";
import { LOG_TAG } from "../../constants/sites/jobdiva";
const hasClassXPath = className => `contains(concat(" ", normalize-space(@class), " "), " ${className} ")`;
function normalizeLabelText(value) {
  return String(value ?? "").replace(/[*\u2731]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
}
export function findJobdivaDetailApplyButton(buttons, isVisible) {
  const applyButtons = Array.from(buttons).filter(button => {
    const buttonText = (button.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
    return !button.disabled && isVisible(button) && buttonText === "apply now";
  });
  return applyButtons.length === 1 ? applyButtons[0] : null;
}
function isElementVisible(element) {
  const computedStyle = window.getComputedStyle(element);
  return computedStyle.display !== "none" && computedStyle.visibility !== "hidden" && element.getClientRects().length > 0;
}
export async function preFillForm(root = document) {
  const applyButton = findJobdivaDetailApplyButton(root.querySelectorAll("button"), isElementVisible);
  if (applyButton) {
    console.debug("[jobdiva preFill] entering detail-page application", {
      text: applyButton.textContent?.trim()
    });
    clickTarget(applyButton, {
      tag: "[jobdiva preFill]",
      actionLabel: "[detail-apply-now]"
    });
    await getTargetOrTimeout(() => resolveJobdivaSurface()?.root || null, () => false, 40);
    await delay(300);
    return;
  }
  await delay(300);
  const introCards = root.querySelectorAll(".jd-actioncard.jd-reg-introcard");
  const startWithResumeCard = findJobdivaStartWithResumeCard(introCards, isElementVisible);
  console.debug("[jobdiva preFill] registration resume choice", {
    cardCount: introCards.length,
    foundStartWithResumeCard: !!startWithResumeCard
  });
  if (startWithResumeCard) {
    clickTarget(startWithResumeCard, {
      tag: "[jobdiva preFill]",
      actionLabel: "[start-with-resume]"
    });
    await getTargetOrTimeout(() => document.querySelector('.jd-form-layout input[type="file"], .jd-form-layout .jd-dropzone') || null, () => false, 40);
    await delay(300);
    return;
  }
  await expandCollapsedRegCards(root);
}
export async function fillInputTextField(input, value) {
  if (!isTextInput(input) || typeof value !== "string" || !value.trim() || input instanceof HTMLInputElement && input.type === "password") return false;
  const isEditable = () => input.isConnected && !input.matches(":disabled") && !input.readOnly && input.getAttribute("aria-disabled") !== "true";
  if (!isEditable()) return false;
  const probeInput = input.cloneNode() as HTMLInputElement;
  probeInput.value = value;
  if (probeInput.value !== value || !probeInput.checkValidity() || (input.focus(), await delay(80), !isEditable())) return false;
  const nativeValueSetter = Object.getOwnPropertyDescriptor(input instanceof HTMLInputElement ? window.HTMLInputElement.prototype : window.HTMLTextAreaElement.prototype, "value")?.set;
  if (nativeValueSetter) nativeValueSetter.call(input, "");else input.value = "";
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  await delay(50);
  return !!isEditable() && (nativeValueSetter ? nativeValueSetter.call(input, value) : input.value = value, input.dispatchEvent(new Event("input", {
    bubbles: true
  })), input.dispatchEvent(new Event("change", {
    bubbles: true
  })), await delay(80), input.blur(), await delay(50), isEditable() && input.value === value && input.checkValidity() && input.getAttribute("aria-invalid") !== "true");
}
function isTextInput(element) {
  return element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement;
}
function isDropdownSelectionCommitted(container, expectedValue) {
  const isInteractive = element => element.isConnected && !element.matches(":disabled") && !element.closest('[inert], [aria-disabled="true"]');
  const toggleButton = container.querySelector('button[data-bs-toggle="dropdown"]');
  if (!toggleButton || !isInteractive(toggleButton)) return false;
  const selectedItems = Array.from(container.querySelectorAll(".dropdown-item.selected"));
  const hasMatchingSelection = selectedItems.length === 1 && isInteractive(selectedItems[0]) && isExactChoiceMatch(selectedItems[0].textContent, expectedValue);
  const displayButton = container.querySelector("button.jd-form");
  return displayButton ? isInteractive(displayButton) && isExactChoiceMatch(displayButton.textContent, expectedValue) && (selectedItems.length === 0 || hasMatchingSelection) : !!hasMatchingSelection;
}
async function selectDropdownOption(container, value) {
  const isInteractive = element => element.isConnected && !element.matches(":disabled") && !element.closest('[inert], [aria-disabled="true"]');
  const toggleButton = getFirstOrderedNodeSafe('.//button[@data-bs-toggle="dropdown"]', container) as HTMLButtonElement;
  if (!toggleButton || !isInteractive(toggleButton) || (toggleButton.getAttribute("aria-expanded") !== "true" && (toggleButton.click(), await delay(120)), !isInteractive(toggleButton))) return false;
  const dropdownItems = getOrderedNodesSafe(`.//div[${hasClassXPath("dropdown-menu")}]//*[${hasClassXPath("dropdown-item")}]`, container);
  const matchedItem = findExactChoice(dropdownItems, value, item => item.textContent);
  return matchedItem && isInteractive(matchedItem) ? (matchedItem.click(), await delay(120), !!isInteractive(toggleButton) && isDropdownSelectionCommitted(container, value)) : (toggleButton.getAttribute("aria-expanded") === "true" && toggleButton.click(), false);
}
export async function fillSelectField(rule, answer) {
  const input = rule.$input;
  if (!input || Array.isArray(answer) && answer.length !== 1) return false;
  const rawValue = Array.isArray(answer) ? answer[0] : answer;
  const targetValue = String(rawValue ?? "").trim();
  if (!targetValue) return false;
  if (input instanceof HTMLSelectElement) {
    const isSelectUsable = () => input.isConnected && !input.matches(":disabled");
    if (!isSelectUsable()) return false;
    const matchedOption = findExactChoice(Array.from(input.options), targetValue, option => option.textContent, option => option.value);
    if (!matchedOption || matchedOption.disabled || matchedOption.parentElement?.matches("optgroup:disabled")) return false;
    const sameValueOptions = Array.from(input.options).filter(option => option.value === matchedOption.value);
    return sameValueOptions.length === 1 && (input.selectedIndex = Array.from(input.options).indexOf(matchedOption), input.dispatchEvent(new Event("input", {
      bubbles: true
    })), input.dispatchEvent(new Event("change", {
      bubbles: true
    })), await delay(100), isSelectUsable() && matchedOption.isConnected && matchedOption.selected && !matchedOption.disabled && !matchedOption.parentElement?.matches("optgroup:disabled") && input.value === matchedOption.value && input.checkValidity());
  }
  return input instanceof HTMLElement && (input.classList.contains("jd-form-select") || input.querySelector?.(".jd-form-select, .dropdown-menu")) ? selectDropdownOption(input, targetValue) : input instanceof HTMLInputElement ? fillInputTextField(input, targetValue) : undefined;
}
export async function prefillCountry(root, country) {
  const autofillCountry = resolveAutofillCountry(country);
  const countryLayout = Array.from(root.querySelectorAll(".jd-form-layout")).find(layout => {
    const layoutLabel = layout.querySelector(":scope > label.jd-label");
    return normalizeLabelText(layoutLabel?.textContent) === "country";
  });
  const countryDropdown = countryLayout?.querySelector(".dropdown.jd-form-select");
  if (!countryDropdown) return false;
  const countryOptions = Array.from(countryDropdown.querySelectorAll(".dropdown-menu .dropdown-item")).map(item => String(item.textContent ?? "").trim()).filter(Boolean);
  const countryOption = resolveJobdivaCountryOption(autofillCountry, countryOptions);
  if (!countryOption) return false;
  await fillSelectField({
    label: "Country",
    type: FIELD_TYPE.SELECT,
    required: false,
    options: [],
    $input: countryDropdown
  }, countryOption);
  const selectedCountryText = normalizeLabelText(countryDropdown.querySelector("button.jd-form")?.textContent);
  return selectedCountryText === normalizeLabelText(countryOption) && (await delay(300), true);
}
export async function fillPhoneCountryField(rule, countryValue) {
  if (!countryValue) return;
  const countryOption = /^\d+$/.test(countryValue) && Array.isArray(rule.options) && rule.options[Number(countryValue)] || countryValue;
  await fillSelectField(rule, countryOption);
}
function resolvePhoneAnswer(label, answers) {
  let rawValue;
  for (const key in answers) if (isMatched(label, key)) {
    rawValue = answers[key];
    break;
  }
  if (rawValue == null || rawValue === "") throw new ValueError(`No matching field for label: ${label}`);
  const phoneValue = normalizeJobdivaPhoneValue(rawValue);
  if (!phoneValue) throw new ValueError(`Invalid phone value for label: ${label}`);
  return phoneValue;
}
export async function fillPhoneSectionField(rule, answers, onSuccess, onFailure, shouldReport = true) {
  try {
    const phoneValue = resolvePhoneAnswer(rule.label, answers);
    if (!phoneValue.text) throw new ValueError(`Missing phone text for label: ${rule.label}`);
    const children = rule.children || [];
    const typeRule = children.find(child => child.label.toLowerCase() === "type");
    const countryRule = children.find(child => child.label.toLowerCase() === "country");
    const textRule = children.find(child => child.label.toLowerCase() === "text");
    const textInput = textRule?.$input;
    if (!isTextInput(textInput) || !textInput.isConnected || textInput.disabled || textInput.readOnly || textInput.matches(":disabled")) throw new ValueError(`Invalid phone text input for label: ${rule.label}`);
    const phoneType = typeRule && /^\d+$/.test(phoneValue.type) && Array.isArray(typeRule.options) && typeRule.options[Number(phoneValue.type)] || phoneValue.type;
    if (typeRule && phoneType) await fillSelectField(typeRule, phoneType);
    if (countryRule && phoneValue.country) await fillPhoneCountryField(countryRule, phoneValue.country);
    if (textRule && phoneValue.text) {
      if (!isTextInput(textRule.$input)) throw new ValueError(`Invalid phone text input for label: ${rule.label}`);
      await fillInputTextField(textRule.$input, phoneValue.text);
    }
    await delay(100);
    const isChildCommitted = (childRule, expectedValue) => {
      if (!childRule) return true;
      if (!expectedValue) return false;
      const childInput = childRule.$input;
      if (!childInput?.isConnected || childInput.matches(":disabled") || childInput.getAttribute("aria-disabled") === "true") return false;
      if (childInput instanceof HTMLSelectElement) {
        const selectedOption = childInput.selectedOptions[0];
        return !!(selectedOption && !selectedOption.disabled && !selectedOption.closest("optgroup")?.disabled && (isExactChoiceMatch(selectedOption.textContent, expectedValue) || isExactChoiceMatch(selectedOption.value, expectedValue)) && childInput.checkValidity());
      }
      return childInput instanceof HTMLInputElement ? !childInput.readOnly && isExactChoiceMatch(childInput.value, expectedValue) && childInput.checkValidity() : isDropdownSelectionCommitted(childInput, expectedValue);
    };
    const committedTextInput = textRule?.$input;
    const phoneCountry = countryRule && /^\d+$/.test(phoneValue.country) && Array.isArray(countryRule.options) && countryRule.options[Number(phoneValue.country)] || phoneValue.country;
    if (!isChildCommitted(typeRule, phoneType || "") || !isChildCommitted(countryRule, phoneCountry) || !isTextInput(committedTextInput) || !committedTextInput.isConnected || committedTextInput.disabled || committedTextInput.readOnly || committedTextInput.matches(":disabled") || committedTextInput.value !== phoneValue.text || !committedTextInput.checkValidity()) throw new ValueError(`Phone section did not commit for label: ${rule.label}`);
    if (shouldReport) onSuccess(rule.label);
  } catch (error) {
    if (!(error instanceof ValueError)) console.error("[jobdiva][phone section]", error);
    if (shouldReport) onFailure(rule.label);
  }
}
export async function fillCheckboxField(rule, answer) {
  const answers = Array.isArray(answer) ? answer : [answer];
  const checkboxes = rule.$checkboxs || (rule.$input ? [rule.$input] : []);
  const isTruthyAnswer = value => value === true || value === 1 || String(value ?? "").toLowerCase() === "yes" || String(value ?? "").toLowerCase() === "true";
  const normalizeText = value => String(value ?? "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
  const normalizedAnswers = answers.map(answerItem => normalizeText(answerItem)).filter(Boolean);
  const getCheckboxLabel = checkbox => {
    const forLabelText = checkbox.id ? normalizeText(document.querySelector(`label[for="${checkbox.id}"]`)?.textContent || "") : "";
    const wrappingLabelText = normalizeText(checkbox.closest("label")?.textContent || "");
    const ruleLabelText = normalizeText(rule.label || "");
    return forLabelText || wrappingLabelText || ruleLabelText || normalizeText(checkbox.value);
  };
  const matchesAnswer = labelText => normalizedAnswers.some(answerItem => !isTruthyAnswer(answerItem) && isExactChoiceMatch(labelText, answerItem));
  if (checkboxes.length === 1) {
    const checkbox = checkboxes[0];
    if (!checkbox.isConnected || checkbox.disabled) return false;
    const checkboxLabel = getCheckboxLabel(checkbox);
    if (normalizedAnswers.length !== 1) return false;
    const [singleAnswer] = normalizedAnswers;
    const isNegative = ["no", "false", "0"].includes(singleAnswer);
    const isPositive = isTruthyAnswer(singleAnswer) || singleAnswer === "1";
    if (!isNegative && !isPositive && !matchesAnswer(checkboxLabel)) return false;
    const shouldCheck = !isNegative && (isPositive || matchesAnswer(checkboxLabel));
    if (checkbox.checked !== shouldCheck) {
      checkbox.click();
      await delay(100);
    }
    return checkbox.isConnected && !checkbox.disabled && checkbox.checked === shouldCheck;
  }
  for (const checkbox of checkboxes) {
    const checkboxLabel = getCheckboxLabel(checkbox);
    const isMatch = matchesAnswer(checkboxLabel);
    if (isMatch && !checkbox.checked) {
      checkbox.click();
      await delay(80);
    }
  }
}
export async function fillRadioGroupFiled(rule, answer) {
  const targetValue = String((Array.isArray(answer) ? answer[0] : answer) ?? "").trim();
  if (!targetValue) return false;
  const ruleRadios = rule.$radios;
  const radioParent = rule.$radioParent || rule.$input?.parentElement || document;
  const radios = ruleRadios && ruleRadios.length > 0 ? ruleRadios : Array.from(radioParent.querySelectorAll('input[type="radio"]'));
  const referenceRadio = rule.$input;
  if (!referenceRadio?.isConnected || referenceRadio.matches(":disabled")) return false;
  const matchedRadio = findExactChoice(radios.filter(radio => radio.isConnected && !radio.matches(":disabled") && (!referenceRadio.name || radio.name === referenceRadio.name) && radio.form === referenceRadio.form), targetValue, radio => getRadioLabel(radio), radio => radio.value);
  return !!matchedRadio && (matchedRadio.checked || matchedRadio.click(), await delay(100), matchedRadio.isConnected && !matchedRadio.matches(":disabled") && matchedRadio.checked);
}
function cleanLabelText(text) {
  return text.replace(/[*\u2731]/g, "").replace(/\s+/g, " ").trim();
}
function getRadioLabel(radio) {
  const forLabelText = radio.id ? cleanLabelText(document.querySelector(`label[for="${radio.id}"]`)?.textContent || "") : "";
  const wrappingLabelText = cleanLabelText(radio.closest("label")?.textContent || "");
  const siblingText = cleanLabelText(radio.nextElementSibling?.textContent || "");
  const radioButtonText = cleanLabelText(radio.closest(".radio-button")?.textContent || "");
  return forLabelText || wrappingLabelText || siblingText || radioButtonText || cleanLabelText(radio.value);
}
export async function uploadResume(root = document, resumeInfo, updateProgress, updateFilledProgress) {
  const fileInput = root.querySelector('input[type="file"][accept*=".pdf"], input[type="file"][accept*="pdf"], input[type="file"]');
  if (!fileInput) return;
  const resumeBlob = await fetchPdfAsBlob(resumeInfo);
  await uploadFiles(fileInput, resumeBlob, updateProgress, updateFilledProgress, "Resume/CV");
  await getTargetOrTimeout(() => root.querySelector('[class*="uploaded" i], [class*="file-name" i], [class*="resume-name" i]') || null, () => false, 50);
}
function queryAllElements(root, selector) {
  return Array.from(root.querySelectorAll(selector));
}
function getExpandedCards(root, selector) {
  return queryAllElements(root, selector).filter(card => card.querySelector(".jd-form-layout"));
}
function countExpandedCards(root, selector) {
  return getExpandedCards(root, selector).length;
}
function countWorkExperienceCards(root = document) {
  return countExpandedCards(root, ".jd-reg-card.id-reg-workexperience");
}
async function getSectionCount(root, selector, getCurrentCount) {
  return getCurrentCount ? await getCurrentCount() : countExpandedCards(root, selector);
}
export async function expandCollapsedRegCards(root = document) {
  const cards = Array.from(root.querySelectorAll(".jd-reg-card"));
  const collapsedCards = cards.filter(card => !card.querySelector(".jd-form-layout"));
  for (const card of collapsedCards) {
    const trigger = resolveCollapsedCardTrigger(card);
    if (!trigger || trigger === card) {
      console.warn(`${LOG_TAG} no trigger resolved for card`, card.className);
      continue;
    }
    clickTarget(trigger, {
      tag: LOG_TAG,
      actionLabel: "[expand-collapsed]"
    });
    await delay(400);
  }
}
function findAddEntryButton(root, keywords) {
  const entryButtons = Array.from(root.querySelectorAll(".jd-reg-entrybtn")).filter(button => {
    const buttonText = (button.textContent || "").trim().toLowerCase();
    return !buttonText.includes("remove");
  });
  const matchesKeyword = text => keywords.some(keyword => text.includes(keyword));
  const addAnotherButton = entryButtons.find(button => {
    const buttonText = (button.textContent || "").trim().toLowerCase();
    return buttonText.includes("add") && buttonText.includes("another") && matchesKeyword(buttonText);
  });
  return addAnotherButton || entryButtons.find(button => {
    const buttonText = (button.textContent || "").trim().toLowerCase();
    return buttonText.includes("add") && matchesKeyword(buttonText);
  }) || null;
}
function findRemoveEntryButton(card) {
  const removeButton = Array.from(card.querySelectorAll(".jd-reg-entrybtn")).find(button => (button.textContent || "").trim().toLowerCase().includes("remove"));
  return removeButton || getFirstOrderedNodeSafe(".//span[contains(normalize-space(text()), 'Remove Entry')]", card) || null;
}
function findFirstByXPaths(root, xpaths) {
  for (const xpath of xpaths) {
    const node = getFirstOrderedNodeSafe(xpath, root);
    if (node) return node;
  }
  return null;
}
function dispatchClick(element) {
  element.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true,
    view: window
  }));
}
function isReferenceTrigger(element) {
  const normalizeText = text => (text || "").replace(/\s+/g, " ").trim().toLowerCase();
  const nearbyTexts = [normalizeText(element.textContent), normalizeText(element.previousElementSibling?.textContent), normalizeText(element.parentElement?.textContent), normalizeText(element.parentElement?.previousElementSibling?.textContent)];
  return nearbyTexts.some(text => text.includes("add a reference"));
}
function clickTarget(target, options) {
  if (!target) {
    console.warn(`${options.tag} ${options.actionLabel} target is null`);
    return null;
  }
  const resolvedTarget = options.resolveClickTarget ? options.resolveClickTarget(target) : target;
  return isReferenceTrigger(resolvedTarget) ? (console.warn(`${options.tag} ${options.actionLabel} skip unsupported reference trigger`, {
    tag: resolvedTarget.tagName,
    className: resolvedTarget.className,
    outerHTMLShort: resolvedTarget.outerHTML?.slice(0, 200)
  }), null) : (dispatchClick(resolvedTarget), resolvedTarget);
}
function resolveCollapsedCardTrigger(card) {
  const trigger = getFirstOrderedNodeSafe(".//span[contains(normalize-space(text()), 'Add a')]/following-sibling::span[1]", card);
  return trigger || card.querySelector('span[style*="cursor: pointer"], span[style*="margin-left: auto"]') || card.querySelector("svg")?.parentElement || card;
}
async function addRegCardSections(root, count, selector, keywords, options?) {
  const logTag = `[jobdiva addRegCardSections ${keywords.join("/")}]`;
  let current = await getSectionCount(root, selector, options?.getCurrentCount);
  while (current > count) {
    const cards = getExpandedCards(root, selector);
    const removeTarget = findRemoveEntryButton(cards[cards.length - 1]);
    if (!removeTarget) {
      console.warn(`${logTag} removeTarget is null, stop trimming`);
      break;
    }
    clickTarget(removeTarget, {
      tag: logTag,
      actionLabel: "[trim-extra]"
    });
    await delay(250);
    current = await getSectionCount(root, selector, options?.getCurrentCount);
  }
  if (count <= 0) return;
  let attempts = 0;
  while (current < count) {
    attempts += 1;
    const isFirstEducation = current === 0 && keywords.includes("education");
    const isFirstEmployment = current === 0 && (keywords.includes("employment") || keywords.includes("experience"));
    let addTarget = null;
    if (isFirstEducation) addTarget = findFirstByXPaths(root, [".//span[contains(text(), 'Add a Education')]/following-sibling::span"]);else if (isFirstEmployment) {
      if (!(addTarget = findFirstByXPaths(root, [".//span[contains(text(), 'Add a Work Experience')]/following-sibling::span"]))) addTarget = findAddEntryButton(root, keywords);
    } else if (current === 0) addTarget = queryAllElements(root, selector).find(card => {
      if (card.querySelector(".jd-form-layout")) return false;
      const cardText = (card.textContent || "").trim().toLowerCase();
      return cardText.includes("add") && keywords.some(keyword => cardText.includes(keyword));
    }) || null;else {
      const isEmployment = keywords.includes("employment") || keywords.includes("experience");
      addTarget = isEmployment && findFirstByXPaths(root, [".//span[contains(normalize-space(text()), 'Add another work experience')]"]) || findAddEntryButton(root, keywords);
    }
    if (!addTarget) {
      console.warn(`${logTag} addTarget is null, break`);
      break;
    }
    const clickedTarget = clickTarget(addTarget, {
      tag: logTag,
      actionLabel: "[add-section]",
      resolveClickTarget: isFirstEducation || current !== 0 ? undefined : resolveCollapsedCardTrigger
    });
    if (!clickedTarget) break;
    let waitTicks = 0;
    let didIncrease = false;
    while (waitTicks < 20) {
      const latestCount = await getSectionCount(root, selector, options?.getCurrentCount);
      if (latestCount > current) {
        didIncrease = true;
        break;
      }
      await delay(100);
      waitTicks += 1;
    }
    const nextCurrent = await getSectionCount(root, selector, options?.getCurrentCount);
    if (nextCurrent <= current) {
      console.warn(`${logTag} section count did not increase after add click`, {
        current,
        nextCurrent,
        count
      });
      break;
    }
    current = nextCurrent;
  }
  await delay(200);
}
export async function addEducationSection(count) {
  await addEducationSectionForRoot(document, count);
}
export async function addEducationSectionForRoot(root = document, count) {
  await addRegCardSections(root, count, ".jd-reg-card.id-reg-education", ["education"]);
}
export async function addEmploymentSection(count) {
  await addEmploymentSectionForRoot(document, count);
}
export async function addEmploymentSectionForRoot(root = document, count) {
  await addRegCardSections(root, count, ".jd-reg-card.id-reg-workexperience", ["employment", "experience", "work", "job"], {
    getCurrentCount: () => countWorkExperienceCards(root)
  });
}
