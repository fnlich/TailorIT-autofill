var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(
    exports,
    "scrollTeslaEeoDisclosurePanel",
    () => scrollTeslaEeoDisclosurePanel
  ),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupFiled", () => fillRadioGroupFiled),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(exports, "submitHandler", () => submitHandler);
var _answer = require("~contents/methods/answer"),
  _autofillAnswerPairTracking = require("~contents/sites/autofill-answer-pair-tracking"),
  _phoneCountryCode = require("~core/phone-country-code"),
  _url = require("~store/url"),
  _delay = require("~utils/delay"),
  _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout),
  _date = require("./date"),
  _phoneValue = require("./phone-value"),
  _rules = require("./rules");
let EEO_DISCLOSURE_LABEL = "equal employee opportunities",
  EEO_DISCLOSURE_PANEL_PHRASES = ["pre-offer invitation to self-identify", "voluntary self-identification of disability"];
async function fillInputTextField(rule, value, country, phoneCountryCodeAnswer) {
  let labelText = rule.$label.textContent?.trim() || "",
    input = rule.$input,
    isDateInput = input.className.includes("tds-form-input-date");
  if (isDateInput) return (0, _date.fillTeslaDateField)(rule, value);
  let isPhoneField = labelText.toLowerCase().includes("phone") || "tel" === input.type;
  if (isPhoneField) {
    let phoneCountrySource = (0, _phoneValue.resolveTeslaPhoneCountrySource)(value, phoneCountryCodeAnswer, country),
      phoneValue = (0, _phoneValue.resolveTeslaPhoneValue)(value, phoneCountrySource);
    try {
      let areaCodeContainer = input.previousElementSibling;
      if (!areaCodeContainer)
        return console.warn("[fillInputTextField] Previous element not found, falling back to regular input"),
          setTextInputValue(input, phoneValue || value, true);
      let areaCodeButton = areaCodeContainer.querySelector('button[type="button"]'),
        listbox = areaCodeContainer.querySelector('ul[role="listbox"]');
      if (!areaCodeButton)
        return console.warn("[fillInputTextField] Area code button not found, falling back to regular input"),
          setTextInputValue(input, phoneValue || value, true);
      if (areaCodeButton.click(), await (0, _delay.delay)(300), listbox) {
        let waitAttempts = 0, maxWaitAttempts = 10;
        for (; "none" === listbox.style.display && waitAttempts < maxWaitAttempts;)
          await (0, _delay.delay)(100), waitAttempts++
      }
      if (!listbox) return console.warn("[fillInputTextField] Listbox not found"),
        setTextInputValue(input, phoneValue || value, true);
      {
        let optionItems = listbox.querySelectorAll("li"),
          countryOptions = Array.from(optionItems).map(_phoneValue.parseTeslaPhoneCountryOption),
          matchedOption = (0, _phoneCountryCode.findPhoneCountryOption)(phoneCountrySource, countryOptions),
          isCountrySelected = !!matchedOption?.element;
        if (matchedOption?.element && (matchedOption.element.click(), await (0, _delay.delay)(200)),
          !isCountrySelected)
          return console.warn(`[fillInputTextField] Phone country "${phoneCountrySource}" not found in dropdown, falling back to regular input`),
            areaCodeButton.click(),
            await (0, _delay.delay)(200),
            setTextInputValue(input, phoneValue || value, true)
      }
      input.focus(),
        await (0, _delay.delay)(100),
        input.value = phoneValue,
        input.dispatchEvent(new Event("input", { bubbles: true })),
        input.dispatchEvent(new Event("change", { bubbles: true })),
        input.blur(),
        await (0, _delay.delay)(100);
      return
    } catch (error) {
      return console.error("[fillInputTextField] Error filling phone number:", error),
        setTextInputValue(input, phoneValue || value, true)
    }
  }
  return setTextInputValue(input, value)
}
async function setTextInputValue(input, value, compareDigitsOnly = false) {
  let isEditable = () => input.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled");
  if (!value
    || !isEditable()
    || (input.focus(), await (0, _delay.delay)(100), !isEditable())
    || (input.value = "",
      input.dispatchEvent(new Event("input", { bubbles: true })),
      await (0, _delay.delay)(100),
      !isEditable()))
    return false;
  input.value = value,
    input.dispatchEvent(new Event("input", { bubbles: true })),
    input.dispatchEvent(new Event("change", { bubbles: true })),
    input.blur(),
    await (0, _delay.delay)(100);
  let isValueApplied = compareDigitsOnly ? input.value.replace(/\D/g, "") === value.replace(/\D/g, "") : input.value === value;
  return !!isEditable() && !!isValueApplied
}
function isEeoDisclosureRule(rule) {
  let labelText = `${rule.label || ""} ${rule.$label?.textContent || ""}`.toLowerCase();
  return labelText.includes(EEO_DISCLOSURE_LABEL)
}
function normalizeText(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim()
}
function getCheckboxLabelText(checkbox) {
  return normalizeText(checkbox.nextSibling?.textContent || checkbox.nextElementSibling?.textContent || checkbox.value)
}
function findEeoDisclosurePanel() {
  let scrollContainers = Array.from(document.querySelectorAll("form div, form section, form article, main div, main section, main article"));
  return scrollContainers.find(container => {
      if (container.scrollHeight <= container.clientHeight) return false;
      let containerText = container.textContent?.trim().toLowerCase() || "";
      return EEO_DISCLOSURE_PANEL_PHRASES.every(phrase => containerText.includes(phrase))
    })
    || null
}
async function scrollTeslaEeoDisclosurePanel() {
  let disclosurePanel = findEeoDisclosurePanel();
  if (!disclosurePanel) return false;
  let scrollBottom = disclosurePanel.scrollHeight;
  return "function" == typeof disclosurePanel.scrollTo && disclosurePanel.scrollTo({ top: scrollBottom, behavior: "auto" }),
    disclosurePanel.scrollTop = scrollBottom,
    disclosurePanel.dispatchEvent(new Event("scroll", { bubbles: true })),
    await (0, _delay.delay)(1e3),
    true
}
async function fillSelectField(rule, values) {
  let select = rule.$input;
  if ("SELECT" === select.tagName) {
    let targetValue = Array.isArray(values) ? values[0] : values;
    for (let i = 0; i < select.options.length; i++) {
      let option = select.options[i],
        optionText = option.textContent?.trim() || option.value;
      if (optionText === targetValue || option.value === targetValue) {
        select.selectedIndex = i,
          select.dispatchEvent(new Event("change", { bubbles: true })),
          await (0, _delay.delay)(100);
        return
      }
    }
  }
}
async function fillCheckboxField(rule, values) {
  if (isEeoDisclosureRule(rule)) return await scrollTeslaEeoDisclosurePanel(), false;
  let answers = Array.isArray(values) ? values : [values],
    checkboxes = rule.$checkboxs || [];
  if (!checkboxes.length
    || !answers.length
    || checkboxes.some(checkbox => !checkbox.isConnected || checkbox.disabled || checkbox.matches(":disabled")))
    return false;
  let checkboxesToCheck = new Set;
  if (1 === checkboxes.length
    && 1 === answers.length
    && ("boolean" == typeof answers[0] || /^(yes|no)$/i.test(String(answers[0]))))
    (true === answers[0] || /^yes$/i.test(String(answers[0]))) && checkboxesToCheck.add(checkboxes[0]);
  else
    for (let answer of answers) {
      if ("string" != typeof answer || !answer.trim()) return false;
      let normalizedAnswer = normalizeText(answer),
        matchingCheckboxes = checkboxes.filter(candidate => normalizedAnswer === getCheckboxLabelText(candidate) || normalizedAnswer === normalizeText(candidate.value));
      if (1 !== matchingCheckboxes.length) return false;
      checkboxesToCheck.add(matchingCheckboxes[0])
    }
  let allApplied = true;
  for (let checkboxItem of checkboxes) {
    let checkboxInput = checkboxItem,
      shouldBeChecked = checkboxesToCheck.has(checkboxInput);
    checkboxInput.checked !== shouldBeChecked
      && (checkboxInput.click(),
        await (0, _delay.delay)(100),
        allApplied = allApplied && checkboxInput.checked === shouldBeChecked)
  }
  return allApplied
    && checkboxes.every(finalCheckbox => finalCheckbox.isConnected
      && !finalCheckbox.disabled
      && !finalCheckbox.matches(":disabled")
      && finalCheckbox.checked === checkboxesToCheck.has(finalCheckbox))
}
async function fillRadioGroupFiled(rule, values) {
  let targetValue = Array.isArray(values) ? values[0] : values,
    radioParent = rule.$radioParent,
    radios = radioParent
      ? Array.from(radioParent.querySelectorAll("input[type=radio]"))
        .filter(_rules.isTeslaActiveFormControl)
      : [];
  for (let radio of radios) {
    let radioValue = radio.value || radio.getAttribute("value"),
      radioLabel = radio.nextElementSibling?.querySelector("label"),
      radioLabelText = radioLabel?.textContent?.trim() || radio.nextElementSibling?.textContent?.trim() || "";
    if (radioValue === targetValue || radioLabelText === targetValue || radio.id === targetValue) {
      radio.click(), await (0, _delay.delay)(100);
      return
    }
  }
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let resumeInput = null;
  if (resumeInput = document.querySelector('input[type="file"][name="personal.resume"]'))
    try {
      let dataTransfer = await (0, _answer.fetchPdfAsBlob)(resumeInfo);
      if (resumeInput?.files) {
        resumeInput.files = dataTransfer.files,
          resumeInput.dispatchEvent(new Event("change", { bubbles: true, cancelable: false }));
        let fileName = dataTransfer.files[0]?.name || "resume.pdf",
          isUploadVerified = await (0, _getTargetOrTimeoutDefault.default)(
            () => {
              let fileListLabel = document.querySelector(".tds-form-label-files");
              if (fileListLabel) {
                let fileItems = Array.from(fileListLabel.querySelectorAll("li"));
                for (let fileItem of fileItems) {
                  let fileNameSpan = fileItem.querySelector("span");
                  if (fileNameSpan) {
                    let displayedName = fileNameSpan.textContent?.trim() || "",
                      baseFileName = fileName.replace(/\.[^/.]+$/, "");
                    if (displayedName.includes(baseFileName)) return true
                  }
                }
              }
              return false
            },
            () => false,
            100
          );
        isUploadVerified
          ? await (0, _delay.delay)(200)
          : console.warn(`[uploadResume] ⚠\ufe0f File upload verification failed (waited 10s), but continuing...`),
          updateFieldRequiredStatus({ label: "Resume/CV", required: false }),
          updateFilledProgress("Resume/CV")
      }
    } catch (error) {
      console.error("[uploadResume] Error uploading resume:", error)
    }
  else console.warn(`[uploadResume] ⚠\ufe0f No resume input found`)
}
async function preFillForm() {
  await (0, _delay.delay)(500)
}
function submitHandler(autofillSnapshot, fields) {
  let submitSnapshot = (0, _rules.getFormSnapshot)();
  (0, _autofillAnswerPairTracking.sendAutofillAnswerPairEvent)({
    ...fields ? { fields: fields } : {},
    formUrl: (0, _url.useUrlStore).getState().currentTabUrl,
    autofillSnapshot: autofillSnapshot,
    submitSnapshot: submitSnapshot,
    source: "tesla"
  })
}
