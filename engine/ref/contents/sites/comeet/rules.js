var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "COMEET_PHONE_WITH_COUNTRY_CODE_DESCRIPTION",
    () => COMEET_PHONE_WITH_COUNTRY_CODE_DESCRIPTION
  ),
  parcelHelpers.export(exports, "isRunningInIframe", () => isRunningInIframe),
  parcelHelpers.export(exports, "isRunningInComeetIframe", () => isRunningInComeetIframe),
  parcelHelpers.export(exports, "hasCrossOriginComeetIframe", () => hasCrossOriginComeetIframe),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot),
  parcelHelpers.export(
    exports,
    "getEduAndEmploymentSnapshot",
    () => getEduAndEmploymentSnapshot
  );
var _enums = require("~core/enums"),
  _phoneCountryCode = require("~core/phone-country-code"),
  _answer = require("./answer"),
  _phoneCountryCode2 = require("./phone-country-code");
let COMEET_PHONE_WITH_COUNTRY_CODE_DESCRIPTION = _phoneCountryCode.LOCAL_PHONE_DESCRIPTION;
function getComeetIframeDocuments() {
  let documents = [],
    iframe = document.querySelector('iframe[title="Job Application form"]');
  if (!iframe) return documents;
  try {
    let iframeDocument = iframe.contentDocument || iframe.contentWindow?.document;
    iframeDocument && documents.push(iframeDocument)
  } catch (error) {}
  return documents
}
function findApplyForm(doc) {
  let applyForm = doc.querySelector("form#applyForm");
  return applyForm || (applyForm = doc.querySelector('form[name="applyForm"]'))
}
function isRunningInIframe() {
  return window.top !== window.self
}
function isRunningInComeetIframe() {
  let href = window.location.href;
  if ("about:blank" === href || href.startsWith("about:")) return false;
  let hasApplyForm = !!findApplyForm(document);
  if (hasApplyForm) return true;
  if (!isRunningInIframe()) return false;
  let isComeetApplyUrl = (href.includes("comeet.co") || href.includes("comeet.com")) && href.includes("/apply");
  return isComeetApplyUrl
}
function hasCrossOriginComeetIframe() {
  if (isRunningInIframe()) return false;
  let iframe = document.querySelector('iframe[title="Job Application form"]');
  if (!iframe) return false;
  try {
    let iframeDocument = iframe.contentDocument;
    if (!iframeDocument) return true
  } catch (error) {
    return true
  }
  return false
}
async function extractRules() {
  let rules = [];
  if (isRunningInComeetIframe()) {
    let applyForm = findApplyForm(document);
    if (applyForm) {
      let formRules = await extractFormRules(applyForm, document);
      rules.push(...formRules)
    }
    return rules
  }
}
async function extractFormRules(form, doc) {
  let rules = [],
    seenGroupKeys = new Set,
    fields = form.querySelectorAll("input, select, textarea");
  for (let fieldNode of fields) {
    let field = fieldNode;
    if ("radio" === field.type || "checkbox" === field.type) {
      let fieldset = field.closest("fieldset");
      if (fieldset) {
        let legend = fieldset.querySelector("legend.question-title");
        if (legend) {
          let legendText = legend.textContent?.trim() || "";
          if (legendText && seenGroupKeys.has(legendText)) continue;
          legendText && seenGroupKeys.add(legendText)
        }
      } else {
        if (field.name && seenGroupKeys.has(field.name)) continue;
        field.name && seenGroupKeys.add(field.name)
      }
    }
    let rule = await extractFieldRule(field, doc);
    if (rule) {
      rules.push(rule);
      let countryCodeRule = buildPhoneCountryCodeRule(rule, field);
      countryCodeRule && rules.push(countryCodeRule)
    }
  }
  let dropdowns = form.querySelectorAll("div.dropdown");
  for (let dropdownNode of dropdowns) {
    let dropdown = dropdownNode,
      dropdownFieldset = dropdown.closest("fieldset"),
      dropdownKey = "";
    if (dropdownFieldset) {
      let dropdownLegend = dropdownFieldset.querySelector("legend.question-title");
      if (dropdownLegend) {
        let dropdownLegendText = dropdownLegend.textContent?.trim() || "";
        if (dropdownKey = "dropdown:" + dropdownLegendText,
          seenGroupKeys.has(dropdownKey)) continue;
        dropdownKey && seenGroupKeys.add(dropdownKey)
      }
    }
    let dropdownRule = await extractDropdownRule(dropdown, doc);
    dropdownRule && rules.push(dropdownRule)
  }
  return rules
}
function buildPhoneCountryCodeRule(phoneRule, phoneInput) {
  if ("phone" !== phoneRule.label.trim().toLowerCase()) return null;
  let itiContainer = phoneInput.closest(".iti"),
    selectedCountryButton = itiContainer?.querySelector("button.iti__selected-country");
  if (!itiContainer || !selectedCountryButton) return null;
  let countryOptions = Array
    .from(itiContainer.querySelectorAll("li.iti__country"))
    .map(_phoneCountryCode2.parseComeetPhoneCountryOption)
    .map(_phoneCountryCode2.formatComeetPhoneCountryOption)
    .filter(Boolean);
  return {
    label: "Phone Country Code",
    type: _enums.FIELD_TYPE.SELECT,
    required: phoneRule.required,
    options: countryOptions,
    $input: phoneInput
  }
}
async function extractDropdownRule(dropdown, doc = document) {
  let fieldset = dropdown.closest("fieldset");
  if (!fieldset) return null;
  let legend = fieldset.querySelector("legend.question-title");
  if (!legend) return null;
  let label = (0, _answer.normalizeComeetLabelText)(legend.textContent);
  if (!label) return null;
  let type = _enums.FIELD_TYPE.SELECT,
    required = (0, _answer.isComeetRequiredField)(dropdown, legend),
    options = [],
    menu = dropdown.querySelector("ul.dropdown-menu");
  if (menu) {
    let optionTitles = menu.querySelectorAll("li .option-title");
    for (let optionTitle of optionTitles) {
      let optionText = optionTitle.textContent?.trim();
      optionText && options.push(optionText)
    }
  }
  let toggle = dropdown.querySelector("a.dropdown-toggle");
  return toggle ? { label: label, type: type, required: required, options: options, $input: toggle } : null
}
function getPhoneDescription(element) {
  if ("INPUT" !== element.tagName) return;
  let input = element,
    isPhoneInput = "tel" === input.type || input.classList.contains("iti__tel-input");
  if (!isPhoneInput) return;
  let selectedCountryButton = input.closest(".iti")?.querySelector("button.iti__selected-country");
  return selectedCountryButton ? COMEET_PHONE_WITH_COUNTRY_CODE_DESCRIPTION : undefined
}
async function extractFieldRule(element, doc = document) {
  let type;
  let labelElement = findFieldLabel(element, doc);
  if (!labelElement) return null;
  let label = (0, _answer.normalizeComeetLabelText)(labelElement.textContent),
    input = null;
  if ("INPUT" === element.tagName) {
    let inputElement = element;
    if ("file" === inputElement.type) return null;
    type = "checkbox" === inputElement.type
      ? _enums.FIELD_TYPE.CHECKBOX
      : "radio" === inputElement.type ? _enums.FIELD_TYPE.RADIOGROUP : _enums.FIELD_TYPE.TEXT,
      input = inputElement
  } else if ("SELECT" === element.tagName) type = _enums.FIELD_TYPE.SELECT, input = element;
  else {
    if ("TEXTAREA" !== element.tagName) return null;
    type = _enums.FIELD_TYPE.TEXT, input = element
  }
  let required = (0, _answer.isComeetRequiredField)(element, labelElement),
    options = [];
  if (type === _enums.FIELD_TYPE.SELECT && (options = await getSelectOptions(input)),
    type === _enums.FIELD_TYPE.RADIOGROUP && (options = getRadioOptions(element, doc)),
    type === _enums.FIELD_TYPE.CHECKBOX) {
    let fieldset = element.closest("fieldset");
    fieldset && (options = getCheckboxOptions(element, fieldset, doc))
  }
  let description = getPhoneDescription(element);
  return {
    label: label,
    type: type,
    required: required,
    options: options,
    ...description ? { description: description } : {},
    $input: input
  }
}
function findFieldLabel(element, doc = document) {
  let input = element;
  if ("radio" === input.type || "checkbox" === input.type) {
    let groupFieldset = element.closest("fieldset");
    if (groupFieldset) {
      let groupLegend = groupFieldset.querySelector("legend.question-title");
      if (groupLegend) return groupLegend
    }
  }
  let elementId = element.id;
  if (elementId) {
    let escapedId = CSS.escape(elementId),
      labelForId = doc.querySelector(`label[for="${escapedId}"]`);
    if (labelForId) return labelForId
  }
  let fieldset = element.closest("fieldset");
  if (fieldset) {
    let legend = fieldset.querySelector("legend.question-title");
    if (legend) return legend
  }
  let container = element.closest("div, fieldset, form");
  if (container) {
    let containerLabel = container.querySelector("label");
    if (containerLabel) return containerLabel
  }
  let sibling = element.previousElementSibling;
  for (; sibling;) {
    if ("LABEL" === sibling.tagName) return sibling;
    sibling = sibling.previousElementSibling
  }
  return null
}
async function getSelectOptions(select) {
  let options = [];
  return "SELECT" === select.tagName
    && Array.from(select.options)
      .forEach(option => {
        option.value && "" !== option.value && options.push(option.textContent?.trim() || option.value)
      }),
    options
}
function getCheckboxOptions(_checkbox, fieldset, doc = document) {
  let options = [],
    checkboxes = fieldset.querySelectorAll('input[type="checkbox"]');
  for (let checkbox of checkboxes)
    if (checkbox.id) {
      let escapedId = CSS.escape(checkbox.id),
        label = doc.querySelector(`label[for="${escapedId}"]`);
      if (label) {
        let optionTitle = label.querySelector(".option-title");
        if (optionTitle) {
          let titleText = optionTitle.textContent?.trim();
          if (titleText) {
            options.push(titleText);
            continue
          }
        }
        let labelText = label.textContent?.trim();
        if (labelText) {
          options.push(labelText);
          continue
        }
      }
    }
  return options
}
function getRadioOptions(radioInput, doc = document) {
  let options = [], groupName = radioInput.name;
  if (!groupName) return options;
  let radios = doc.querySelectorAll(`input[type="radio"][name=${CSS.escape(groupName)}]`);
  for (let radio of radios) {
    if (radio.id) {
      let escapedId = CSS.escape(radio.id),
        label = doc.querySelector(`label[for="${escapedId}"]`);
      if (label) {
        let optionTitle = label.querySelector(".option-title");
        if (optionTitle) {
          let titleText = optionTitle.textContent?.trim();
          if (titleText) {
            options.push(titleText);
            continue
          }
        }
        let labelText = label.textContent?.trim();
        if (labelText) {
          options.push(labelText);
          continue
        }
      }
    }
    if (radio.value && "[object Object]" !== radio.value) {
      options.push(radio.value);
      continue
    }
    let nextSibling = radio.nextElementSibling;
    if (nextSibling && "LABEL" === nextSibling.tagName) {
      let siblingOptionTitle = nextSibling.querySelector(".option-title");
      if (siblingOptionTitle) {
        let siblingTitleText = siblingOptionTitle.textContent?.trim();
        if (siblingTitleText) {
          options.push(siblingTitleText);
          continue
        }
      }
      let siblingLabelText = nextSibling.textContent?.trim();
      siblingLabelText && options.push(siblingLabelText)
    }
  }
  return options
}
async function getFormSnapshot(_doc) {
  let snapshot = {},
    documents = [document],
    iframeDocuments = getComeetIframeDocuments();
  for (let doc of (documents.push(...iframeDocuments), documents)) {
    let fields = doc.querySelectorAll("input, select, textarea");
    for (let field of fields) {
      let labelElement = findFieldLabel(field, doc);
      if (!labelElement) continue;
      let label = labelElement.textContent?.trim() || "", value = "";
      if ("INPUT" === field.tagName) {
        let input = field;
        if ("checkbox" === input.type) value = input.checked ? "Yes" : "No";
        else if ("radio" === input.type) {
          let checkedRadio = doc.querySelector(`input[type="radio"][name="${CSS.escape(input.name)}"]:checked`);
          if (checkedRadio) {
            let radioValue = checkedRadio.value;
            if ((!radioValue || "[object Object]" === radioValue || "on" === radioValue) && checkedRadio.id) {
              let radioLabel = doc.querySelector(`label[for="${CSS.escape(checkedRadio.id)}"]`);
              if (radioLabel) {
                let optionTitle = radioLabel.querySelector(".option-title");
                radioValue = optionTitle?.textContent?.trim() || radioLabel.textContent?.trim() || ""
              }
            }
            value = radioValue || ""
          }
        } else value = input.value || ""
      } else if ("SELECT" === field.tagName) {
        let select = field;
        if (select.selectedIndex >= 0 && select.selectedIndex < select.options.length) {
          let selectedOption = select.options[select.selectedIndex];
          value = selectedOption.textContent?.trim() || selectedOption.value || ""
        }
      } else "TEXTAREA" === field.tagName && (value = field.value || "");
      (!snapshot[label] || value) && (snapshot[label] = value)
    }
  }
  return snapshot
}
function getEduAndEmploymentSnapshot() {
  let education = getEducationSnapshot(),
    employment = getEmploymentSnapshot(),
    snapshot = {};
  return education && education.length > 0 && (snapshot.education = education),
    employment && employment.length > 0 && (snapshot.employment = employment),
    snapshot
}
function getEducationSnapshot() {
  let educationEntries = [];
  try {
    let doc = document,
      matchedElements = [
        ...Array.from(doc.querySelectorAll('[id*="education"], [class*="education"], [name*="education"]')),
        ...Array.from(doc.querySelectorAll('[id*="school"], [class*="school"], [name*="school"]')),
        ...Array.from(doc.querySelectorAll('[id*="degree"], [class*="degree"], [name*="degree"]'))
      ],
      uniqueElements = Array.from(new Set(matchedElements)),
      containers = new Set;
    uniqueElements.forEach(element => {
      let ancestor = element;
      for (; ancestor && ancestor !== doc.body;) {
        let fields = ancestor.querySelectorAll("input, select, textarea");
        if (fields.length >= 2) {
          containers.add(ancestor);
          break
        }
        ancestor = ancestor.parentElement
      }
    });
    let sectionContainers = [];
    containers.forEach(container => {
      let isNested = false;
      if (containers.forEach(otherContainer => {
        container !== otherContainer && otherContainer.contains(container) && (isNested = true)
      }),
        !isNested) {
        let hasNestedContainer = false;
        containers.forEach(otherContainer => {
          container !== otherContainer && container.contains(otherContainer) && (hasNestedContainer = true)
        }),
          hasNestedContainer || sectionContainers.push(container)
      }
    }),
      sectionContainers.forEach(sectionContainer => {
        let entry = {},
          fields = sectionContainer.querySelectorAll("input, select, textarea");
        fields.forEach(fieldNode => {
          let field = fieldNode;
          if ("hidden" === field.type || "button" === field.type || "submit" === field.type) return;
          let fieldId = field.id || field.name, label = "";
          if (fieldId) {
            let labelElement = sectionContainer.querySelector(`label[for="${fieldId}"]`);
            label = labelElement?.textContent?.trim() || ""
          }
          label || (label = field.getAttribute("placeholder") || field.getAttribute("aria-label") || field.name || fieldId || ""),
            label = label.replace(/[*:\uff1a]/g, "").trim();  // \uff1a = full-width :
          let value = "";
          if ("SELECT" === field.tagName) {
            let select = field;
            if (select.selectedIndex >= 0 && select.selectedIndex < select.options.length) {
              let selectedOption = select.options[select.selectedIndex];
              value = (selectedOption.textContent?.trim() || selectedOption.value || "").toString()
            }
          } else field.tagName, value = field.value || "";
          label && value && (entry[label] = value)
        }),
          Object.keys(entry).length > 0 && educationEntries.push(entry)
      })
  } catch (error) {}
  return educationEntries
}
function getEmploymentSnapshot() {
  let employmentEntries = [];
  try {
    let doc = document,
      matchedElements = [
        ...Array.from(doc.querySelectorAll('[id*="employment"], [class*="employment"], [name*="employment"]')),
        ...Array.from(doc.querySelectorAll('[id*="employer"], [class*="employer"], [name*="employer"]')),
        ...Array.from(doc.querySelectorAll('[id*="job"], [class*="job"], [name*="job"]'))
      ],
      uniqueElements = Array.from(new Set(matchedElements)),
      containers = new Set;
    uniqueElements.forEach(element => {
      let ancestor = element;
      for (; ancestor && ancestor !== doc.body;) {
        let fields = ancestor.querySelectorAll("input, select, textarea");
        if (fields.length >= 2) {
          containers.add(ancestor);
          break
        }
        ancestor = ancestor.parentElement
      }
    });
    let sectionContainers = [];
    containers.forEach(container => {
      let isNested = false;
      if (containers.forEach(otherContainer => {
        container !== otherContainer && otherContainer.contains(container) && (isNested = true)
      }),
        !isNested) {
        let hasNestedContainer = false;
        containers.forEach(otherContainer => {
          container !== otherContainer && container.contains(otherContainer) && (hasNestedContainer = true)
        }),
          hasNestedContainer || sectionContainers.push(container)
      }
    }),
      sectionContainers.forEach(sectionContainer => {
        let entry = {},
          fields = sectionContainer.querySelectorAll("input, select, textarea");
        fields.forEach(fieldNode => {
          let field = fieldNode;
          if ("hidden" === field.type || "button" === field.type || "submit" === field.type) return;
          let fieldId = field.id || field.name, label = "";
          if (fieldId) {
            let labelElement = sectionContainer.querySelector(`label[for="${fieldId}"]`);
            label = labelElement?.textContent?.trim() || ""
          }
          label || (label = field.getAttribute("placeholder") || field.getAttribute("aria-label") || field.name || fieldId || ""),
            label = label.replace(/[*:\uff1a]/g, "").trim();  // \uff1a = full-width :
          let value = "";
          if ("SELECT" === field.tagName) {
            let select = field;
            if (select.selectedIndex >= 0 && select.selectedIndex < select.options.length) {
              let selectedOption = select.options[select.selectedIndex];
              value = (selectedOption.textContent?.trim() || selectedOption.value || "").toString()
            }
          } else field.tagName, value = field.value || "";
          label && value && (entry[label] = value)
        }),
          Object.keys(entry).length > 0 && employmentEntries.push(entry)
      })
  } catch (error) {}
  return employmentEntries
}
