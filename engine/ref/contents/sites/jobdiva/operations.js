var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "findJobdivaDetailApplyButton",
    () => findJobdivaDetailApplyButton
  ),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "prefillCountry", () => prefillCountry),
  parcelHelpers.export(exports, "fillPhoneCountryField", () => fillPhoneCountryField),
  parcelHelpers.export(exports, "fillPhoneSectionField", () => fillPhoneSectionField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupFiled", () => fillRadioGroupFiled),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "expandCollapsedRegCards", () => expandCollapsedRegCards),
  parcelHelpers.export(exports, "addEducationSection", () => addEducationSection),
  parcelHelpers.export(exports, "addEducationSectionForRoot", () => addEducationSectionForRoot),
  parcelHelpers.export(exports, "addEmploymentSection", () => addEmploymentSection),
  parcelHelpers.export(
    exports,
    "addEmploymentSectionForRoot",
    () => addEmploymentSectionForRoot
  );
var _choiceMatch = require("~contents/methods/choice-match"),
  _filler = require("~contents/shared/filler"),
  _autofillCountry = require("~contents/shared/autofill-country"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout),
  _answer2 = require("./answer"),
  _registrationCard = require("./registration-card"),
  _surface = require("./surface");
let hasClassXPath = className => `contains(concat(" ", normalize-space(@class), " "), " ${className} ")`;
function normalizeLabelText(value) {
  return String(value ?? "").replace(/[*\u2731]/g, "").replace(/\s+/g, " ").trim().toLowerCase()
}
function findJobdivaDetailApplyButton(buttons, isVisible) {
  let applyButtons = Array.from(buttons)
    .filter(button => {
      let buttonText = (button.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
      return !button.disabled && isVisible(button) && "apply now" === buttonText
    });
  return 1 === applyButtons.length ? applyButtons[0] : null
}
function isElementVisible(element) {
  let computedStyle = window.getComputedStyle(element);
  return "none" !== computedStyle.display && "hidden" !== computedStyle.visibility && element.getClientRects().length > 0
}
async function preFillForm(root = document) {
  let applyButton = findJobdivaDetailApplyButton(root.querySelectorAll("button"), isElementVisible);
  if (applyButton) {
    console.debug(
      "[jobdiva preFill] entering detail-page application",
      { text: applyButton.textContent?.trim() }
    ),
      clickTarget(applyButton, { tag: "[jobdiva preFill]", actionLabel: "[detail-apply-now]" }),
      await (0, _getTargetOrTimeoutDefault.default)(
        () => _surface.resolveJobdivaSurface()?.root || null,
        () => false,
        40
      ),
      await (0, _delay.delay)(300);
    return
  }
  await (0, _delay.delay)(300);
  let introCards = root.querySelectorAll(".jd-actioncard.jd-reg-introcard"),
    startWithResumeCard = (0, _registrationCard.findJobdivaStartWithResumeCard)(introCards, isElementVisible);
  if (console.debug("[jobdiva preFill] registration resume choice", {
    cardCount: introCards.length,
    foundStartWithResumeCard: !!startWithResumeCard
  }),
    startWithResumeCard) {
    clickTarget(
      startWithResumeCard,
      { tag: "[jobdiva preFill]", actionLabel: "[start-with-resume]" }
    ),
      await (0, _getTargetOrTimeoutDefault.default)(
        () => document.querySelector('.jd-form-layout input[type="file"], .jd-form-layout .jd-dropzone') || null,
        () => false,
        40
      ),
      await (0, _delay.delay)(300);
    return
  }
  await expandCollapsedRegCards(root)
}
async function fillInputTextField(input, value) {
  if (!isTextInput(input)
    || "string" != typeof value
    || !value.trim()
    || input instanceof HTMLInputElement && "password" === input.type)
    return false;
  let isEditable = () => input.isConnected && !input.matches(":disabled") && !input.readOnly && "true" !== input.getAttribute("aria-disabled");
  if (!isEditable()) return false;
  let probeInput = input.cloneNode();
  if (probeInput.value = value,
    probeInput.value !== value
      || !probeInput.checkValidity()
      || (input.focus(), await (0, _delay.delay)(80), !isEditable()))
    return false;
  let nativeValueSetter = Object.getOwnPropertyDescriptor(
    input instanceof HTMLInputElement ? window.HTMLInputElement.prototype : window.HTMLTextAreaElement.prototype,
    "value"
  )?.set;
  return nativeValueSetter ? nativeValueSetter.call(input, "") : input.value = "",
    input.dispatchEvent(new Event("input", { bubbles: true })),
    await (0, _delay.delay)(50),
    !!isEditable()
      && (nativeValueSetter ? nativeValueSetter.call(input, value) : input.value = value,
        input.dispatchEvent(new Event("input", { bubbles: true })),
        input.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(80),
        input.blur(),
        await (0, _delay.delay)(50),
        isEditable() && input.value === value && input.checkValidity() && "true" !== input.getAttribute("aria-invalid"))
}
function isTextInput(element) {
  return element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement
}
function isDropdownSelectionCommitted(container, expectedValue) {
  let isInteractive = element => element.isConnected && !element.matches(":disabled") && !element.closest('[inert], [aria-disabled="true"]'),
    toggleButton = container.querySelector('button[data-bs-toggle="dropdown"]');
  if (!toggleButton || !isInteractive(toggleButton)) return false;
  let selectedItems = Array.from(container.querySelectorAll(".dropdown-item.selected")),
    hasMatchingSelection = 1 === selectedItems.length
      && isInteractive(selectedItems[0])
      && (0, _choiceMatch.isExactChoiceMatch)(selectedItems[0].textContent, expectedValue),
    displayButton = container.querySelector("button.jd-form");
  return displayButton
    ? isInteractive(displayButton)
      && (0, _choiceMatch.isExactChoiceMatch)(displayButton.textContent, expectedValue)
      && (0 === selectedItems.length || hasMatchingSelection)
    : !!hasMatchingSelection
}
async function selectDropdownOption(container, value) {
  let isInteractive = element => element.isConnected && !element.matches(":disabled") && !element.closest('[inert], [aria-disabled="true"]'),
    toggleButton = (0, _xpath.getFirstOrderedNodeSafe)('.//button[@data-bs-toggle="dropdown"]', container);
  if (!toggleButton
    || !isInteractive(toggleButton)
    || ("true" !== toggleButton.getAttribute("aria-expanded") && (toggleButton.click(), await (0, _delay.delay)(120)),
      !isInteractive(toggleButton)))
    return false;
  let dropdownItems = (0, _xpath.getOrderedNodesSafe)(
      `.//div[${hasClassXPath("dropdown-menu")}]//*[${hasClassXPath("dropdown-item")}]`,
      container
    ),
    matchedItem = (0, _choiceMatch.findExactChoice)(dropdownItems, value, item => item.textContent);
  return matchedItem && isInteractive(matchedItem)
    ? (matchedItem.click(),
      await (0, _delay.delay)(120),
      !!isInteractive(toggleButton) && isDropdownSelectionCommitted(container, value))
    : ("true" === toggleButton.getAttribute("aria-expanded") && toggleButton.click(),
      false)
}
async function fillSelectField(rule, answer) {
  let input = rule.$input;
  if (!input || Array.isArray(answer) && 1 !== answer.length) return false;
  let rawValue = Array.isArray(answer) ? answer[0] : answer,
    targetValue = String(rawValue ?? "").trim();
  if (!targetValue) return false;
  if (input instanceof HTMLSelectElement) {
    let isSelectUsable = () => input.isConnected && !input.matches(":disabled");
    if (!isSelectUsable()) return false;
    let matchedOption = (0, _choiceMatch.findExactChoice)(
      Array.from(input.options),
      targetValue,
      option => option.textContent,
      option => option.value
    );
    if (!matchedOption || matchedOption.disabled || matchedOption.parentElement?.matches("optgroup:disabled")) return false;
    let sameValueOptions = Array.from(input.options).filter(option => option.value === matchedOption.value);
    return 1 === sameValueOptions.length
      && (input.selectedIndex = Array.from(input.options).indexOf(matchedOption),
        input.dispatchEvent(new Event("input", { bubbles: true })),
        input.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(100),
        isSelectUsable()
          && matchedOption.isConnected
          && matchedOption.selected
          && !matchedOption.disabled
          && !matchedOption.parentElement?.matches("optgroup:disabled")
          && input.value === matchedOption.value
          && input.checkValidity())
  }
  return input instanceof HTMLElement
    && (input.classList.contains("jd-form-select") || input.querySelector?.(".jd-form-select, .dropdown-menu"))
    ? selectDropdownOption(input, targetValue)
    : input instanceof HTMLInputElement ? fillInputTextField(input, targetValue) : undefined
}
async function prefillCountry(root, country) {
  let autofillCountry = (0, _autofillCountry.resolveAutofillCountry)(country),
    countryLayout = Array.from(root.querySelectorAll(".jd-form-layout"))
      .find(layout => {
        let layoutLabel = layout.querySelector(":scope > label.jd-label");
        return "country" === normalizeLabelText(layoutLabel?.textContent)
      }),
    countryDropdown = countryLayout?.querySelector(".dropdown.jd-form-select");
  if (!countryDropdown) return false;
  let countryOptions = Array
      .from(countryDropdown.querySelectorAll(".dropdown-menu .dropdown-item"))
      .map(item => String(item.textContent ?? "").trim())
      .filter(Boolean),
    countryOption = (0, _answer2.resolveJobdivaCountryOption)(autofillCountry, countryOptions);
  if (!countryOption) return false;
  await fillSelectField(
    {
      label: "Country",
      type: _enums.FIELD_TYPE.SELECT,
      required: false,
      options: [],
      $input: countryDropdown
    },
    countryOption
  );
  let selectedCountryText = normalizeLabelText(countryDropdown.querySelector("button.jd-form")?.textContent);
  return selectedCountryText === normalizeLabelText(countryOption) && (await (0, _delay.delay)(300), true)
}
async function fillPhoneCountryField(rule, countryValue) {
  if (!countryValue) return;
  let countryOption = /^\d+$/.test(countryValue) && Array.isArray(rule.options) && rule.options[Number(countryValue)] || countryValue;
  await fillSelectField(rule, countryOption)
}
function resolvePhoneAnswer(label, answers) {
  let rawValue;
  for (let key in answers) if ((0, _answer.isMatched)(label, key)) {
    rawValue = answers[key];
    break
  }
  if (null == rawValue || "" === rawValue) throw new _filler.ValueError(`No matching field for label: ${label}`);
  let phoneValue = (0, _answer2.normalizeJobdivaPhoneValue)(rawValue);
  if (!phoneValue) throw new _filler.ValueError(`Invalid phone value for label: ${label}`);
  return phoneValue
}
async function fillPhoneSectionField(rule, answers, onSuccess, onFailure, shouldReport = true) {
  try {
    let phoneValue = resolvePhoneAnswer(rule.label, answers);
    if (!phoneValue.text) throw new _filler.ValueError(`Missing phone text for label: ${rule.label}`);
    let children = rule.children || [],
      typeRule = children.find(child => "type" === child.label.toLowerCase()),
      countryRule = children.find(child => "country" === child.label.toLowerCase()),
      textRule = children.find(child => "text" === child.label.toLowerCase()),
      textInput = textRule?.$input;
    if (!isTextInput(textInput)
      || !textInput.isConnected
      || textInput.disabled
      || textInput.readOnly
      || textInput.matches(":disabled"))
      throw new _filler.ValueError(`Invalid phone text input for label: ${rule.label}`);
    let phoneType = typeRule
        && /^\d+$/.test(phoneValue.type)
        && Array.isArray(typeRule.options)
        && typeRule.options[Number(phoneValue.type)]
      || phoneValue.type;
    if (typeRule && phoneType && await fillSelectField(typeRule, phoneType),
      countryRule && phoneValue.country && await fillPhoneCountryField(countryRule, phoneValue.country),
      textRule && phoneValue.text) {
      if (!isTextInput(textRule.$input)) throw new _filler.ValueError(`Invalid phone text input for label: ${rule.label}`);
      await fillInputTextField(textRule.$input, phoneValue.text)
    }
    await (0, _delay.delay)(100);
    let isChildCommitted = (childRule, expectedValue) => {
        if (!childRule) return true;
        if (!expectedValue) return false;
        let childInput = childRule.$input;
        if (!childInput?.isConnected || childInput.matches(":disabled") || "true" === childInput.getAttribute("aria-disabled"))
          return false;
        if (childInput instanceof HTMLSelectElement) {
          let selectedOption = childInput.selectedOptions[0];
          return !!(selectedOption
            && !selectedOption.disabled
            && !selectedOption.closest("optgroup")?.disabled
            && ((0, _choiceMatch.isExactChoiceMatch)(selectedOption.textContent, expectedValue)
              || (0, _choiceMatch.isExactChoiceMatch)(selectedOption.value, expectedValue))
            && childInput.checkValidity())
        }
        return childInput instanceof HTMLInputElement
          ? !childInput.readOnly
            && (0, _choiceMatch.isExactChoiceMatch)(childInput.value, expectedValue)
            && childInput.checkValidity()
          : isDropdownSelectionCommitted(childInput, expectedValue)
      },
      committedTextInput = textRule?.$input,
      phoneCountry = countryRule
          && /^\d+$/.test(phoneValue.country)
          && Array.isArray(countryRule.options)
          && countryRule.options[Number(phoneValue.country)]
        || phoneValue.country;
    if (!isChildCommitted(typeRule, phoneType || "")
      || !isChildCommitted(countryRule, phoneCountry)
      || !isTextInput(committedTextInput)
      || !committedTextInput.isConnected
      || committedTextInput.disabled
      || committedTextInput.readOnly
      || committedTextInput.matches(":disabled")
      || committedTextInput.value !== phoneValue.text
      || !committedTextInput.checkValidity())
      throw new _filler.ValueError(`Phone section did not commit for label: ${rule.label}`);
    shouldReport && onSuccess(rule.label)
  } catch (error) {
    error instanceof _filler.ValueError || console.error("[jobdiva][phone section]", error),
      shouldReport && onFailure(rule.label)
  }
}
async function fillCheckboxField(rule, answer) {
  let answers = Array.isArray(answer) ? answer : [answer],
    checkboxes = rule.$checkboxs || (rule.$input ? [rule.$input] : []),
    isTruthyAnswer = value => true === value || 1 === value || "yes" === String(value ?? "").toLowerCase() || "true" === String(value ?? "").toLowerCase(),
    normalizeText = value => String(value ?? "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim().toLowerCase(),
    normalizedAnswers = answers.map(answerItem => normalizeText(answerItem)).filter(Boolean),
    getCheckboxLabel = checkbox => {
      let forLabelText = checkbox.id ? normalizeText(document.querySelector(`label[for="${checkbox.id}"]`)?.textContent || "") : "",
        wrappingLabelText = normalizeText(checkbox.closest("label")?.textContent || ""),
        ruleLabelText = normalizeText(rule.label || "");
      return forLabelText || wrappingLabelText || ruleLabelText || normalizeText(checkbox.value)
    },
    matchesAnswer = labelText => normalizedAnswers.some(answerItem => !isTruthyAnswer(answerItem) && (0, _choiceMatch.isExactChoiceMatch)(labelText, answerItem));
  if (1 === checkboxes.length) {
    let checkbox = checkboxes[0];
    if (!checkbox.isConnected || checkbox.disabled) return false;
    let checkboxLabel = getCheckboxLabel(checkbox);
    if (1 !== normalizedAnswers.length) return false;
    let[singleAnswer] = normalizedAnswers,
      isNegative = ["no", "false", "0"].includes(singleAnswer),
      isPositive = isTruthyAnswer(singleAnswer) || "1" === singleAnswer;
    if (!isNegative && !isPositive && !matchesAnswer(checkboxLabel)) return false;
    let shouldCheck = !isNegative && (isPositive || matchesAnswer(checkboxLabel));
    return checkbox.checked !== shouldCheck && (checkbox.click(), await (0, _delay.delay)(100)),
      checkbox.isConnected && !checkbox.disabled && checkbox.checked === shouldCheck
  }
  for (let checkbox of checkboxes) {
    let checkboxLabel = getCheckboxLabel(checkbox),
      isMatch = matchesAnswer(checkboxLabel);
    isMatch && !checkbox.checked && (checkbox.click(), await (0, _delay.delay)(80))
  }
}
async function fillRadioGroupFiled(rule, answer) {
  let targetValue = String((Array.isArray(answer) ? answer[0] : answer) ?? "").trim();
  if (!targetValue) return false;
  let ruleRadios = rule.$radios,
    radioParent = rule.$radioParent || rule.$input?.parentElement || document,
    radios = ruleRadios && ruleRadios.length > 0 ? ruleRadios : Array.from(radioParent.querySelectorAll('input[type="radio"]')),
    referenceRadio = rule.$input;
  if (!referenceRadio?.isConnected || referenceRadio.matches(":disabled")) return false;
  let matchedRadio = (0, _choiceMatch.findExactChoice)(
    radios.filter(radio => radio.isConnected
      && !radio.matches(":disabled")
      && (!referenceRadio.name || radio.name === referenceRadio.name)
      && radio.form === referenceRadio.form),
    targetValue,
    radio => getRadioLabel(radio),
    radio => radio.value
  );
  return !!matchedRadio
    && (matchedRadio.checked || matchedRadio.click(),
      await (0, _delay.delay)(100),
      matchedRadio.isConnected && !matchedRadio.matches(":disabled") && matchedRadio.checked)
}
function cleanLabelText(text) {
  return text.replace(/[*\u2731]/g, "").replace(/\s+/g, " ").trim()
}
function getRadioLabel(radio) {
  let forLabelText = radio.id ? cleanLabelText(document.querySelector(`label[for="${radio.id}"]`)?.textContent || "") : "",
    wrappingLabelText = cleanLabelText(radio.closest("label")?.textContent || ""),
    siblingText = cleanLabelText(radio.nextElementSibling?.textContent || ""),
    radioButtonText = cleanLabelText(radio.closest(".radio-button")?.textContent || "");
  return forLabelText || wrappingLabelText || siblingText || radioButtonText || cleanLabelText(radio.value)
}
async function uploadResume(root = document, resumeInfo, updateProgress, updateFilledProgress) {
  let fileInput = root.querySelector('input[type="file"][accept*=".pdf"], input[type="file"][accept*="pdf"], input[type="file"]');
  if (!fileInput) return;
  let resumeBlob = await (0, _answer.fetchPdfAsBlob)(resumeInfo);
  await (0, _dom.uploadFiles)(fileInput, resumeBlob, updateProgress, updateFilledProgress, "Resume/CV"),
    await (0, _getTargetOrTimeoutDefault.default)(
      () => root.querySelector('[class*="uploaded" i], [class*="file-name" i], [class*="resume-name" i]') || null,
      () => false,
      50
    )
}
function queryAllElements(root, selector) {
  return Array.from(root.querySelectorAll(selector))
}
function getExpandedCards(root, selector) {
  return queryAllElements(root, selector).filter(card => card.querySelector(".jd-form-layout"))
}
function countExpandedCards(root, selector) {
  return getExpandedCards(root, selector).length
}
function countWorkExperienceCards(root = document) {
  return countExpandedCards(root, ".jd-reg-card.id-reg-workexperience")
}
async function getSectionCount(root, selector, getCurrentCount) {
  return getCurrentCount ? await getCurrentCount() : countExpandedCards(root, selector)
}
async function expandCollapsedRegCards(root = document) {
  let logTag = "[jobdiva expandCollapsed]",
    cards = Array.from(root.querySelectorAll(".jd-reg-card")),
    collapsedCards = cards.filter(card => !card.querySelector(".jd-form-layout"));
  for (let card of collapsedCards) {
    let trigger = resolveCollapsedCardTrigger(card);
    if (!trigger || trigger === card) {
      console.warn(`${logTag} no trigger resolved for card`, card.className);
      continue
    }
    clickTarget(trigger, { tag: logTag, actionLabel: "[expand-collapsed]" }),
      await (0, _delay.delay)(400)
  }
}
function findAddEntryButton(root, keywords) {
  let entryButtons = Array.from(root.querySelectorAll(".jd-reg-entrybtn"))
      .filter(button => {
        let buttonText = (button.textContent || "").trim().toLowerCase();
        return !buttonText.includes("remove")
      }),
    matchesKeyword = text => keywords.some(keyword => text.includes(keyword)),
    addAnotherButton = entryButtons.find(button => {
      let buttonText = (button.textContent || "").trim().toLowerCase();
      return buttonText.includes("add") && buttonText.includes("another") && matchesKeyword(buttonText)
    });
  return addAnotherButton
    || entryButtons.find(button => {
      let buttonText = (button.textContent || "").trim().toLowerCase();
      return buttonText.includes("add") && matchesKeyword(buttonText)
    })
    || null
}
function findRemoveEntryButton(card) {
  let removeButton = Array.from(card.querySelectorAll(".jd-reg-entrybtn"))
    .find(button => (button.textContent || "").trim().toLowerCase().includes("remove"));
  return removeButton
    || (0, _xpath.getFirstOrderedNodeSafe)(
      ".//span[contains(normalize-space(text()), 'Remove Entry')]",
      card
    )
    || null
}
function findFirstByXPaths(root, xpaths) {
  for (let xpath of xpaths) {
    let node = (0, _xpath.getFirstOrderedNodeSafe)(xpath, root);
    if (node) return node
  }
  return null
}
function dispatchClick(element) {
  element.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window }))
}
function isReferenceTrigger(element) {
  let normalizeText = text => (text || "").replace(/\s+/g, " ").trim().toLowerCase(),
    nearbyTexts = [
      normalizeText(element.textContent),
      normalizeText(element.previousElementSibling?.textContent),
      normalizeText(element.parentElement?.textContent),
      normalizeText(element.parentElement?.previousElementSibling?.textContent)
    ];
  return nearbyTexts.some(text => text.includes("add a reference"))
}
function clickTarget(target, options) {
  if (!target) return console.warn(`${options.tag} ${options.actionLabel} target is null`),
    null;
  let resolvedTarget = options.resolveClickTarget ? options.resolveClickTarget(target) : target;
  return isReferenceTrigger(resolvedTarget)
    ? (console.warn(`${options.tag} ${options.actionLabel} skip unsupported reference trigger`, {
      tag: resolvedTarget.tagName,
      className: resolvedTarget.className,
      outerHTMLShort: resolvedTarget.outerHTML?.slice(0, 200)
    }),
      null)
    : (dispatchClick(resolvedTarget), resolvedTarget)
}
function resolveCollapsedCardTrigger(card) {
  let trigger = (0, _xpath.getFirstOrderedNodeSafe)(
    ".//span[contains(normalize-space(text()), 'Add a')]/following-sibling::span[1]",
    card
  );
  return trigger
    || card.querySelector('span[style*="cursor: pointer"], span[style*="margin-left: auto"]')
    || card.querySelector("svg")?.parentElement
    || card
}
async function addRegCardSections(root, count, selector, keywords, options) {
  let logTag = `[jobdiva addRegCardSections ${keywords.join("/")}]`,
    current = await getSectionCount(root, selector, options?.getCurrentCount);
  for (; current > count;) {
    let cards = getExpandedCards(root, selector),
      removeTarget = findRemoveEntryButton(cards[cards.length - 1]);
    if (!removeTarget) {
      console.warn(`${logTag} removeTarget is null, stop trimming`);
      break
    }
    clickTarget(removeTarget, { tag: logTag, actionLabel: "[trim-extra]" }),
      await (0, _delay.delay)(250),
      current = await getSectionCount(root, selector, options?.getCurrentCount)
  }
  if (count <= 0) return;
  let attempts = 0;
  for (; current < count;) {
    attempts += 1;
    let isFirstEducation = 0 === current && keywords.includes("education"),
      isFirstEmployment = 0 === current && (keywords.includes("employment") || keywords.includes("experience")),
      addTarget = null;
    if (isFirstEducation) addTarget = findFirstByXPaths(
      root,
      [".//span[contains(text(), 'Add a Education')]/following-sibling::span"]
    );
    else if (isFirstEmployment)
      (addTarget = findFirstByXPaths(
          root,
          [".//span[contains(text(), 'Add a Work Experience')]/following-sibling::span"]
        ))
        || (addTarget = findAddEntryButton(root, keywords));
    else if (0 === current)
      addTarget = queryAllElements(root, selector)
          .find(card => {
            if (card.querySelector(".jd-form-layout")) return false;
            let cardText = (card.textContent || "").trim().toLowerCase();
            return cardText.includes("add") && keywords.some(keyword => cardText.includes(keyword))
          })
        || null;
    else {
      let isEmployment = keywords.includes("employment") || keywords.includes("experience");
      addTarget = isEmployment
          && findFirstByXPaths(
            root,
            [".//span[contains(normalize-space(text()), 'Add another work experience')]"]
          )
        || findAddEntryButton(root, keywords)
    }
    if (!addTarget) {
      console.warn(`${logTag} addTarget is null, break`);
      break
    }
    let clickedTarget = clickTarget(addTarget, {
      tag: logTag,
      actionLabel: "[add-section]",
      resolveClickTarget: isFirstEducation || 0 !== current ? undefined : resolveCollapsedCardTrigger
    });
    if (!clickedTarget) break;
    let waitTicks = 0, didIncrease = false;
    for (; waitTicks < 20;) {
      let latestCount = await getSectionCount(root, selector, options?.getCurrentCount);
      if (latestCount > current) {
        didIncrease = true;
        break
      }
      await (0, _delay.delay)(100), waitTicks += 1
    }
    let nextCurrent = await getSectionCount(root, selector, options?.getCurrentCount);
    if (nextCurrent <= current) {
      console.warn(
        `${logTag} section count did not increase after add click`,
        { current: current, nextCurrent: nextCurrent, count: count }
      );
      break
    }
    current = nextCurrent
  }
  await (0, _delay.delay)(200)
}
async function addEducationSection(count) {
  await addEducationSectionForRoot(document, count)
}
async function addEducationSectionForRoot(root = document, count) {
  await addRegCardSections(root, count, ".jd-reg-card.id-reg-education", ["education"])
}
async function addEmploymentSection(count) {
  await addEmploymentSectionForRoot(document, count)
}
async function addEmploymentSectionForRoot(root = document, count) {
  await addRegCardSections(
    root,
    count,
    ".jd-reg-card.id-reg-workexperience",
    ["employment", "experience", "work", "job"],
    { getCurrentCount: () => countWorkExperienceCards(root) }
  )
}
