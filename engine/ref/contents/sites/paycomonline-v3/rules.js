var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getRules", () => getRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot),
  parcelHelpers.export(exports, "isIgnoredPaycomCandidate", () => isIgnoredPaycomCandidate),
  parcelHelpers.export(exports, "isPaycomPhoneCountryButton", () => isPaycomPhoneCountryButton),
  parcelHelpers.export(
    exports,
    "getPaycomPhoneCountryCodeOptions",
    () => getPaycomPhoneCountryCodeOptions
  ),
  parcelHelpers.export(
    exports,
    "getPaycomPhoneCountryCodeOptionsForTests",
    () => getPaycomPhoneCountryCodeOptionsForTests
  ),
  parcelHelpers.export(
    exports,
    "getPaycomInternationalPhoneNumberLabel",
    () => getPaycomInternationalPhoneNumberLabel
  ),
  parcelHelpers.export(
    exports,
    "getPaycomInternationalPhoneNumberLabelForTests",
    () => getPaycomInternationalPhoneNumberLabelForTests
  );
var _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _phoneCountryOptions = require("./phone-country-options"),
  _contactDialog = require("./contact-dialog"),
  _agreement = require("./agreement"),
  _signinCredentials = require("./signin-credentials");
let SECTION_CONFIGS = [
  { id: "personal-information-section", type: "normal" },
  {
    id: "education-section",
    type: "complex",
    label: "Education",
    wrapType: _enums.FIELD_TYPE.EDUCATION,
    entryHeaderPattern: /Institution #\d+/,
    addButtonText: "Add Institution"
  },
  {
    id: "employment-section",
    type: "complex",
    label: "Employment",
    wrapType: _enums.FIELD_TYPE.EMPLOYMENT,
    entryHeaderPattern: /Employer #\d+/,
    addButtonText: "Add Employer"
  },
  {
    id: "reference-section",
    type: "complex",
    label: "Professional References",
    wrapType: _enums.FIELD_TYPE.SECTION,
    entryHeaderPattern: /Professional Reference #\d+/,
    addButtonText: "Add Professional Reference"
  },
  { id: "questions-section", type: "normal" },
  { id: "voluntaryInformation-section", type: "normal" },
  { id: "taxCredit-section", type: "normal" },
  { id: "authorization-section", type: "normal" }
];
async function getRules() {
  if ((0, _signinCredentials.hasPaycomSignInDialog)()) return [];
  let rules = [],
    processedElements = new Set,
    contactDialog = (0, _contactDialog.getPaycomContactDialog)();
  if (contactDialog) return await collectRules(contactDialog, rules, processedElements),
    rules;
  for (let sectionConfig of SECTION_CONFIGS) {
    let sectionElement = document.getElementById(sectionConfig.id);
    sectionElement
      && ("normal" === sectionConfig.type
        ? await collectRules(sectionElement, rules, processedElements)
        : (await ensureSectionEntry(sectionElement, sectionConfig),
          await collectComplexSectionRules(sectionElement, sectionConfig, rules, processedElements)))
  }
  return 0 === rules.length && await collectRules(document.body, rules, processedElements),
    rules
}
async function getFormSnapshot() {
  let rules = await getRules(),
    snapshot = {},
    groupTypes = new Set([_enums.FIELD_TYPE.EDUCATION, _enums.FIELD_TYPE.EMPLOYMENT, _enums.FIELD_TYPE.SECTION]),
    getRuleValue = rule => {
      if (rule.type === _enums.FIELD_TYPE.TEXT) return rule.$input?.value ?? null;
      if (rule.type === _enums.FIELD_TYPE.SELECT) {
        let select = rule.$input;
        if (!select) return null;
        let selectedOption = select.options?.[select.selectedIndex];
        return selectedOption?.text?.trim() || null
      }
      if (rule.type === _enums.FIELD_TYPE.LISTBOX) return rule.$input?.textContent?.trim() || null;
      if (rule.type === _enums.FIELD_TYPE.CHECKBOX) {
        let checkboxes = rule.$checkboxs;
        return Array.isArray(checkboxes)
          ? 1 === checkboxes.length && (0, _agreement.isPaycomAgreementCheckbox)(checkboxes[0])
            ? _agreement.readPaycomAgreementState()?.checked ? [rule.label] : []
            : checkboxes.filter(checkbox => checkbox.checked).map(checkbox => checkbox.value || "on")
          : rule.$input?.checked ?? null
      }
      if (rule.type === _enums.FIELD_TYPE.RADIOGROUP) {
        let radioParent = rule.$radioParent;
        if (!radioParent) return null;
        let radios = (0, _xpath.getOrderedNodesSafe)(".//input[@type='radio']", radioParent),
          checkedRadio = radios.find(radio => radio.checked) ?? null;
        if (!checkedRadio) return null;
        let radioValue = checkedRadio.value;
        if (checkedRadio.id) {
          let radioLabel = (0, _xpath.getFirstOrderedNodeSafe)(`//label[@for='${checkedRadio.id}']`);
          radioLabel && (radioValue = radioLabel.textContent?.trim() || radioValue)
        }
        return radioValue
      }
      if (rule.type === _enums.FIELD_TYPE.DATE) {
        let dateContainer = rule.$input;
        if (!dateContainer) return null;
        let dateInputs = (0, _xpath.getOrderedNodesSafe)(".//input", dateContainer),
          dateParts = dateInputs.map(dateInput => dateInput.value || "").filter(Boolean);
        return dateParts.length ? dateParts.join("/") : null
      }
      return null
    },
    isEmptyValue = value => null == value || "" === value || Array.isArray(value) && 0 === value.length,
    collectValues = (rules, target) => {
      for (let rule of rules) {
        let children = rule.children;
        if (Array.isArray(children) && children.length > 0) {
          if (groupTypes.has(rule.type)) {
            let entries = [];
            for (let entry of children) {
              let entryChildren = entry.children, entrySnapshot = {};
              Array.isArray(entryChildren) && entryChildren.length > 0
                ? collectValues(entryChildren, entrySnapshot)
                : collectValues([entry], entrySnapshot),
                Object.keys(entrySnapshot).length > 0 && entries.push(entrySnapshot)
            }
            entries.length > 0 && (target[rule.label] = entries)
          } else collectValues(children, target);
          continue
        }
        let label = rule.label;
        if (!label) continue;
        let value = getRuleValue(rule);
        isEmptyValue(value) || (target[label] = value)
      }
    };
  return collectValues(rules, snapshot), snapshot
}
async function ensureSectionEntry(section, sectionConfig) {
  if (!sectionConfig.entryHeaderPattern || !sectionConfig.addButtonText) return;
  let hasEntry = (0, _xpath.getOrderedNodesSafe)(".//h3[contains(text(), '#')]", section)
    .some(heading => sectionConfig.entryHeaderPattern.test(heading.textContent || ""));
  if (hasEntry) return;
  let addButton = findButtonByText(section, sectionConfig.addButtonText);
  if (addButton) {
    addButton.click();
    for (let attempt = 0; attempt < 15; attempt++) {
      await (0, _delay.delay)(150);
      let hasEntryNow = (0, _xpath.getOrderedNodesSafe)(".//h3[contains(text(), '#')]", section)
        .some(heading => sectionConfig.entryHeaderPattern.test(heading.textContent || ""));
      if (hasEntryNow) return
    }
  }
}
function findButtonByText(container, buttonText) {
  let buttons = (0, _xpath.getOrderedNodesSafe)(".//button", container);
  for (let button of buttons) {
    let text = button.textContent?.trim() || "";
    if (text.includes(buttonText)) return button
  }
  return null
}
async function collectRules(container, rules, processedElements) {
  let candidates = (0, _xpath.getOrderedNodesSafe)(
    `
        .//*[contains(@id, '-field')] |
        .//*[@data-floating-error-notice-type='date'] |
        .//input[not(@type='hidden')] |
        .//button[@data-testid='international-phone-button'] |
        .//select |
        .//textarea |
        .//*[@role='radiogroup'] |
        .//*[@role='listbox'] |
        .//iframe
        `,
    container
  );
  for (let candidate of candidates)
    !processedElements.has(candidate)
      && (isInsideProcessed(candidate, processedElements) || await processCandidate(candidate, rules, processedElements))
}
async function collectComplexSectionRules(section, sectionConfig, rules, processedElements) {
  let headings = (0, _xpath.getOrderedNodesSafe)(".//h3[contains(text(), '#')]", section),
    entryHeaders = headings.filter(heading => !sectionConfig.entryHeaderPattern || sectionConfig.entryHeaderPattern.test(heading.textContent || ""));
  if (0 === entryHeaders.length) {
    await collectRules(section, rules, processedElements);
    return
  }
  let entries = [],
    wrapType = sectionConfig.wrapType ?? _enums.FIELD_TYPE.SECTION,
    sectionLabel = sectionConfig.label ?? (wrapType === _enums.FIELD_TYPE.EDUCATION ? "Education" : "Employment");
  for (let i = 0; i < entryHeaders.length; i++) {
    let entryHeader = entryHeaders[i],
      nextEntryHeader = entryHeaders[i + 1],
      entryRules = [],
      candidates = (0, _xpath.getOrderedNodesSafe)(
        `
        .//*[contains(@id, '-field')] |
        .//*[@data-floating-error-notice-type='date'] |
        .//input[not(@type='hidden')] |
        .//button[@data-testid='international-phone-button'] |
        .//select |
        .//textarea |
        .//*[@role='radiogroup'] |
        .//*[@role='listbox'] |
        .//iframe
      `,
        section
      ),
      entryCandidates = candidates.filter(candidate => {
        if (processedElements.has(candidate) || isInsideProcessed(candidate, processedElements)) return false;
        let isAfterHeader = entryHeader.compareDocumentPosition(candidate) & Node.DOCUMENT_POSITION_FOLLOWING,
          isBeforeNextHeader = !nextEntryHeader || candidate.compareDocumentPosition(nextEntryHeader) & Node.DOCUMENT_POSITION_FOLLOWING;
        return isAfterHeader && isBeforeNextHeader
      });
    for (let candidate of entryCandidates)
      processedElements.has(candidate) || await processCandidate(candidate, entryRules, processedElements);
    entryRules.length > 0
      && entries.push({
        label: `${sectionLabel} ${i + 1}`,
        required: true,
        type: wrapType,
        children: entryRules,
        options: entryRules.map(rule => ({
          label: rule.label,
          type: rule.type,
          options: "options" in rule ? rule.options : undefined
        }))
      })
  }
  if (entries.length > 0) {
    let shouldDedupeOptions = wrapType === _enums.FIELD_TYPE.EDUCATION || wrapType === _enums.FIELD_TYPE.EMPLOYMENT,
      seenOptionKeys = new Set,
      sectionOptions = shouldDedupeOptions
        ? entries.flatMap(entry => entry.options)
          .filter(option => {
            let optionKey = JSON.stringify(option);
            return !seenOptionKeys.has(optionKey) && (seenOptionKeys.add(optionKey), true)
          })
        : entries.map(entry => ({
          label: entry.label,
          type: entry.type,
          options: "options" in entry ? entry.options : undefined
        }));
    rules.push({
      label: sectionLabel,
      required: true,
      type: wrapType,
      children: entries,
      options: sectionOptions
    })
  }
}
async function processCandidate(element, rules, processedElements) {
  if (isInsideProcessed(element, processedElements)
    || (0, _signinCredentials.isPaycomSignInCredential)(element)
    || isIgnoredPaycomCandidate(element)) return;
  let rule = null;
  if (isPaycomPhoneCountryButton(element)) {
    rule = buildPhoneCountryRule(element),
      rules.push(rule),
      processedElements.add(element);
    return
  }
  if ("radiogroup" === element.getAttribute("role")
    || element.id && element.id.includes("-field") && (0, _xpath.getFirstOrderedNodeSafe)(".//fieldset", element)) {
    if ("authorization-acknowledge-disclosure-field" === element.id
      && ("BUTTON" === element.tagName || "INPUT" === element.tagName))
      return;
    let radioGroup = "radiogroup" === element.getAttribute("role")
      ? element
      : (0, _xpath.getFirstOrderedNodeSafe)(".//*[@role='radiogroup']", element);
    if (radioGroup && (rule = await buildRadioGroupRule(radioGroup, element))) {
      rules.push(rule),
        processedElements.add(element),
        processedElements.add(radioGroup),
        (0, _xpath.getOrderedNodesSafe)(".//input", element).forEach(input => processedElements.add(input));
      return
    }
  }
  if ("INPUT" === element.tagName && "radio" === element.type) {
    let radioContainer = element.closest("fieldset") || element.closest('[id$="-field"]') || element.parentElement?.parentElement;
    if (radioContainer && !processedElements.has(radioContainer)) {
      let radioGroup = (0, _xpath.getFirstOrderedNodeSafe)(".//*[@role='radiogroup']", radioContainer) || radioContainer;
      if (rule = await buildRadioGroupRule(radioGroup, radioContainer)) {
        rules.push(rule),
          processedElements.add(radioContainer),
          (0, _xpath.getOrderedNodesSafe)(".//input", radioContainer)
            .forEach(input => processedElements.add(input));
        return
      }
    }
  }
  if ("date" === element.getAttribute("data-floating-error-notice-type") && (rule = await buildDateRule(element))) {
    rules.push(rule),
      processedElements.add(element),
      (0, _xpath.getOrderedNodesSafe)(".//input", element).forEach(input => processedElements.add(input));
    return
  }
  if ("listbox" === element.getAttribute("role") && !element.querySelector("ul")) {
    let innerField = (0, _xpath.getFirstOrderedNodeSafe)(".//input | .//select", element);
    if (innerField && !processedElements.has(innerField) && (rule = await buildInputRule(innerField, element))) {
      rules.push(rule),
        processedElements.add(element),
        processedElements.add(innerField);
      return
    }
  }
  if ("IFRAME" === element.tagName) {
    let iframeRule = await buildIframeRule(element);
    if (iframeRule) {
      rules.push(iframeRule), processedElements.add(element);
      return
    }
  }
  if (["INPUT", "SELECT", "TEXTAREA", "BUTTON"].includes(element.tagName)) {
    if ("TEXTAREA" === element.tagName && !element.hasAttribute("aria-label")
      || "BUTTON" === element.tagName && (!element.id || !element.id.startsWith("CheckboxOuterID-")))
      return;
    let inputType = element.getAttribute("type")?.toLowerCase();
    if ("radio" === inputType) return;
    (rule = await buildInputRule(element)) && (rules.push(rule), processedElements.add(element))
  }
}
function isIgnoredPaycomCandidate(element) {
  let tagName = element.tagName.toUpperCase(),
    id = element.getAttribute("id") || "",
    name = element.getAttribute("name") || "";
  if ("TEXTAREA" === tagName) return isCaptchaResponseTextarea(id, name);
  if ("IFRAME" !== tagName) return false;
  let src = element.getAttribute("src") || "",
    title = element.getAttribute("title") || "";
  return !!(isCaptchaIframe(src, title) || isHiddenIframe(element))
}
function isPaycomPhoneCountryButton(element) {
  return "BUTTON" === element.tagName && "international-phone-button" === element.getAttribute("data-testid")
}
function getPaycomPhoneCountryCodeOptions() {
  return [..._phoneCountryOptions.PAYCOM_PHONE_COUNTRY_CODE_OPTIONS]
}
function buildPhoneCountryRule(countryButton) {
  let phoneInput = document.querySelector('input[data-testid*="internationalphonenumbers"], input[name*="phone" i][type="text"]'),
    phoneContainer = countryButton.closest(".uiLibIntPhone") || countryButton.closest('[aria-label*="Phone" i]');
  return {
    label: "Phone Country Code",
    required: !!(phoneInput?.required || String(phoneContainer?.className || "").includes("required")),
    type: _enums.FIELD_TYPE.LISTBOX,
    $input: countryButton,
    options: getPaycomPhoneCountryCodeOptions()
  }
}
let getPaycomPhoneCountryCodeOptionsForTests = getPaycomPhoneCountryCodeOptions;
function isCaptchaResponseTextarea(id, name) {
  let identifier = `${id} ${name}`.toLowerCase();
  return /(?:^|[-_])(?:g-)?recaptcha-response|(?:^|[-_])h-captcha-response|(?:^|[-_])captcha-response/.test(identifier)
}
function isCaptchaIframe(src, title) {
  let descriptor = `${src} ${title}`.toLowerCase();
  return /hcaptcha|recaptcha|captcha/.test(descriptor)
}
function isHiddenIframe(iframe) {
  let inlineStyle = iframe.getAttribute("style") || "",
    ariaHidden = iframe.getAttribute("aria-hidden");
  if ("true" === ariaHidden || /display\s*:\s*none|visibility\s*:\s*hidden/i.test(inlineStyle)) return true;
  let rect = iframe.getBoundingClientRect?.();
  return !!(rect && (0 === rect.width || 0 === rect.height))
}
async function buildRadioGroupRule(radioGroup, container) {
  let labelElement = findRadioGroupLabel(container) || findRadioGroupLabel(radioGroup),
    label = labelElement
      ? cleanLabel(labelElement.textContent || "")
      : getAssociatedLabelText(container) || getFallbackLabel(container) || "";
  if (!label || /^(yes|no)$/i.test(label)) return null;
  let radios = (0, _xpath.getOrderedNodesSafe)(".//input[@type='radio']", radioGroup),
    optionLabels = radios.map(radio => {
        let optionText = radio.closest("label")?.textContent?.trim() || radio.value;
        return optionText.replace(/^Yes|^No/, "").trim() || optionText
      })
      .filter(optionLabel => optionLabel),
    options = optionLabels.length > 0 ? optionLabels : ["Yes", "No"];
  return {
    label: label,
    required: isRequiredField(container, labelElement),
    type: _enums.FIELD_TYPE.RADIOGROUP,
    $input: radios[0],
    $radioParent: radioGroup,
    options: options
  }
}
async function buildDateRule(dateContainer) {
  let labelElement = null,
    dateLabelDiv = (0, _xpath.getFirstOrderedNodeSafe)(".//div[text()[contains(., 'Date')]]", dateContainer),
    label = "";
  return (dateLabelDiv && dateLabelDiv.textContent && (label = cleanLabel(dateLabelDiv.textContent)),
    label || (label = getAssociatedLabelText(dateContainer)),
    !label
      && (labelElement = findPrecedingLabelElement(dateContainer))
      && (label = cleanLabel(labelElement.textContent || "")),
    label || (label = getFallbackLabel(dateContainer)),
    label)
    ? {
      label: label,
      required: isRequiredField(dateContainer, labelElement),
      type: _enums.FIELD_TYPE.DATE,
      $input: dateContainer,
      $label: dateContainer
    }
    : null
}
async function buildIframeRule(iframe) {
  let labelElement = null, ancestor = iframe.parentElement;
  for (let depth = 0; depth < 5 && ancestor; depth++) {
    let innerTypography = ancestor.querySelector('p[data-testid="typography"]'),
      previousSibling = ancestor.previousElementSibling,
      siblingTypography = null;
    if (previousSibling
      && (siblingTypography = "P" === previousSibling.tagName && "typography" === previousSibling.getAttribute("data-testid")
        ? previousSibling
        : previousSibling.querySelector('p[data-testid="typography"]')),
      innerTypography && hasMeaningfulText(innerTypography)) {
      labelElement = innerTypography;
      break
    }
    if (siblingTypography && hasMeaningfulText(siblingTypography)) {
      labelElement = siblingTypography;
      break
    }
    ancestor = ancestor.parentElement
  }
  if (labelElement || (labelElement = findPrecedingLabelElement(iframe)),
    !labelElement) return null;
  let label = cleanLabel(labelElement.textContent || "");
  return label
    ? {
      label: label,
      required: isRequiredField(iframe, labelElement),
      type: _enums.FIELD_TYPE.TEXT,
      $input: iframe,
      $label: labelElement
    }
    : null
}
async function buildInputRule(input, container) {
  if ("authorization-acknowledge-disclosure-field" === input.id && "INPUT" === input.tagName) return null;
  let phoneLabel = getPaycomInternationalPhoneNumberLabel(input),
    labelText = phoneLabel || getAssociatedLabelText(input),
    labelElement = null,
    isCheckbox = "checkbox" === input.getAttribute("type");
  if (phoneLabel
    && console.info(
      "[Paycom-v3][rules] international phone label resolved",
      { inputId: input.id, labelSource: "aria-label" }
    ),
    input.id && input.id.startsWith("CheckboxOuterID-") && (isCheckbox = true),
    input.id && (labelElement = document.querySelector(`label[for="${input.id}"]`)),
    labelElement || (labelElement = input.closest("label")),
    labelElement) {
    let labelFor = labelElement.getAttribute("for");
    labelFor && labelFor !== input.id && (labelElement = null)
  }
  if (container && !labelText) {
    let containerLabel = findPrecedingLabelElement(container);
    containerLabel && (labelText = cleanLabel((labelElement = containerLabel).textContent || ""))
  }
  if (labelText && /^(text question|.*-field.*)$/i.test(labelText)) {
    let precedingLabel = findPrecedingLabelElement(input);
    precedingLabel
      && (precedingLabel.textContent?.trim().length || 0) > labelText.length
      && (labelText = cleanLabel((labelElement = precedingLabel).textContent || ""))
  }
  if (!labelText
    && !isCheckbox
    && (labelElement = findPrecedingLabelElement(container || input))
    && (labelText = cleanLabel(labelElement.textContent || "")),
    labelText || isCheckbox || (labelText = getFallbackLabel(input)),
    !labelText && !isCheckbox) return null;
  let label = labelText;
  if (isCheckbox
    && !label
    && (label = input.closest("label")?.textContent?.trim()
      || _xpath.getFirstOrderedNodeSafe("./following-sibling::div//p", input.parentElement)?.textContent?.trim()
      || ""),
    !label && !isCheckbox)
    return null;
  if ("SELECT" === input.tagName) {
    let options = Array.from(input.options).map(option => option.text).filter(text => text),
      lowerOptions = options.map(text => text.toLowerCase());
    return lowerOptions.includes("hour")
      && lowerOptions.includes("year")
      && (lowerOptions.includes("week") || lowerOptions.includes("month"))
      && (label = "Pay period"),
      ("Institution Type" === label || lowerOptions.includes("university") && lowerOptions.includes("high school"))
        && (label = "Institution Type"),
      {
        label: label,
        required: isRequiredField(input, labelElement),
        type: _enums.FIELD_TYPE.SELECT,
        $input: input,
        options: options
      }
  }
  if (isCheckbox) return {
    label: label,
    required: isRequiredField(input, labelElement),
    type: _enums.FIELD_TYPE.CHECKBOX,
    $checkboxs: [input],
    options: []
  };
  if ("file" === input.getAttribute("type")) return null;
  if ("BUTTON" === input.tagName && input.hasAttribute("aria-label")) {
    let ariaLabel = cleanLabel(input.getAttribute("aria-label") || ""),
      normalizedLabel = cleanLabel(label);
    if (!ariaLabel.includes(normalizedLabel) && !normalizedLabel.includes(ariaLabel)) return null
  }
  return {
    label: label,
    required: isRequiredField(input, labelElement),
    type: _enums.FIELD_TYPE.TEXT,
    $input: input
  }
}
function findRadioGroupLabel(container) {
  let precedingLabel = findPrecedingLabelElement(container);
  if (precedingLabel) return precedingLabel;
  let labelElement = (0, _xpath.getFirstOrderedNodeSafe)(".//label | .//span[@label]", container);
  return labelElement
}
function findPrecedingLabelElement(element) {
  let current = element, depth = 0, maxDepth = 20;
  for (; current && depth < maxDepth;) {
    let sibling = current.previousElementSibling;
    for (; sibling;) {
      let typographyNodes = sibling.querySelectorAll('p[data-testid="typography"]');
      for (let typography of Array.from(typographyNodes))
        if (hasMeaningfulText(typography)) return typography;
      if ("P" === sibling.tagName && "typography" === sibling.getAttribute("data-testid") && hasMeaningfulText(sibling)) return sibling;
      let paragraphs = sibling.querySelectorAll("p");
      for (let paragraph of Array.from(paragraphs))
        if (hasMeaningfulText(paragraph, 5)) return paragraph;
      if ("P" === sibling.tagName && hasMeaningfulText(sibling, 5)
        || /^H[1-6]$/.test(sibling.tagName) && hasMeaningfulText(sibling)
        || "LABEL" === sibling.tagName && hasMeaningfulText(sibling))
        return sibling;
      if (("SPAN" === sibling.tagName || "DIV" === sibling.tagName) && hasMeaningfulText(sibling, 2, 100)) {
        let nestedField = sibling.querySelector("input, select, textarea");
        if (!nestedField) return sibling
      }
      sibling = sibling.previousElementSibling
    }
    current = current.parentElement, depth++
  }
  return null
}
function hasMeaningfulText(element, minLength = 2, maxLength = 1e3) {
  let text = element.textContent?.trim();
  return !(!text || text.length <= minLength || maxLength < 1e3 && text.length > maxLength || /^\d+\.?$/.test(text))
}
function getSelectLabelContainer(select) {
  if ("SELECT" !== select.tagName) return null;
  let labelContainer = select.closest("[label]"),
    fields = labelContainer?.querySelectorAll("input, select, textarea");
  return fields?.length === 1 && fields[0] === select ? labelContainer : null
}
function getAssociatedLabelText(element) {
  if (element.id) {
    let forLabel = document.querySelector(`label[for="${element.id}"]`);
    if (forLabel) return cleanLabel(forLabel.textContent || "")
  }
  let wrappingLabel = element.closest("label");
  if (wrappingLabel) {
    let labelClone = wrappingLabel.cloneNode(true),
      nestedFields = labelClone.querySelectorAll("input, select, textarea");
    return nestedFields.forEach(field => field.remove()),
      cleanLabel(labelClone.textContent || "")
  }
  let labelContainer = getSelectLabelContainer(element);
  return labelContainer ? cleanLabel(labelContainer.getAttribute("label") || "") : ""
}
function getPaycomInternationalPhoneNumberLabel(input) {
  if ("INPUT" !== input.tagName || !input.closest(".uiLibIntPhone")) return "";
  let testId = input.getAttribute("data-testid") || "";
  return testId.endsWith("internationalphonenumbers")
    ? cleanLabel(input.getAttribute("aria-label") || "") || "Phone Number"
    : ""
}
let getPaycomInternationalPhoneNumberLabelForTests = getPaycomInternationalPhoneNumberLabel;
function getFallbackLabel(element) {
  let labelContainer = "SELECT" === element.tagName ? getSelectLabelContainer(element) : element.closest("[label]");
  if (labelContainer) {
    let labelAttribute = cleanLabel(labelContainer.getAttribute("label") || "");
    if (labelAttribute || "SELECT" !== element.tagName) return labelAttribute
  }
  if (element.getAttribute("aria-label")) {
    let ariaLabel = element.getAttribute("aria-label") || "";
    if (!/field|question/i.test(ariaLabel) || ariaLabel.length > 30) return cleanLabel(ariaLabel)
  }
  return ""
}
function cleanLabel(text) {
  return text.replace(/\*/g, "").trim()
}
function isRequiredField(element, labelElement) {
  if (element.hasAttribute("required") || "true" === element.getAttribute("aria-required")) return true;
  if (labelElement) {
    if (labelElement.textContent?.includes("*")) return true;
    let nextSibling = labelElement.nextElementSibling;
    if (nextSibling && "SPAN" === nextSibling.tagName && nextSibling.textContent?.includes("*")) return true
  }
  let parentDiv = element.closest("div");
  return !!(parentDiv && parentDiv.textContent?.includes("*")) && parentDiv.children.length < 5
}
function isInsideProcessed(element, processedElements) {
  let ancestor = element.parentElement;
  for (; ancestor;) {
    if (processedElements.has(ancestor)) return true;
    ancestor = ancestor.parentElement
  }
  return false
}
