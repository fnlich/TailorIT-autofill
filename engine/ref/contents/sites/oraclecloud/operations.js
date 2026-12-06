var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "cleanEduAndExp", () => cleanEduAndExp),
  parcelHelpers.export(exports, "ensureOracleLinkRows", () => ensureOracleLinkRows),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillOracleProtectedStreet", () => fillOracleProtectedStreet),
  parcelHelpers.export(exports, "fillCheckBoxesField", () => fillCheckBoxesField),
  parcelHelpers.export(exports, "fillListboxField", () => fillListboxField),
  parcelHelpers.export(exports, "fillRadioGroupField", () => fillRadioGroupField),
  parcelHelpers.export(exports, "fillDateField", () => fillDateField),
  parcelHelpers.export(
    exports,
    "openOracleTimelineEducationCard",
    () => openOracleTimelineEducationCard
  ),
  parcelHelpers.export(exports, "saveEducation", () => saveEducation),
  parcelHelpers.export(exports, "cancelEducation", () => cancelEducation),
  parcelHelpers.export(exports, "saveExperience", () => saveExperience),
  parcelHelpers.export(exports, "cancelExperience", () => cancelExperience),
  parcelHelpers.export(exports, "addEducation", () => addEducation),
  parcelHelpers.export(exports, "addExperience", () => addExperience),
  parcelHelpers.export(exports, "fillSkills", () => fillSkills),
  parcelHelpers.export(exports, "fillLanguages", () => fillLanguages),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(
    exports,
    "getOracleResumeAttachmentProgress",
    () => getOracleResumeAttachmentProgress
  ),
  parcelHelpers.export(exports, "hasOracleCoverLetterSlot", () => hasOracleCoverLetterSlot),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter),
  parcelHelpers.export(exports, "findOracleCoverLetterInput", () => findOracleCoverLetterInput),
  parcelHelpers.export(exports, "fillCountry", () => fillCountry),
  parcelHelpers.export(
    exports,
    "proceedOracleJobDetailToApply",
    () => proceedOracleJobDetailToApply
  ),
  parcelHelpers.export(
    exports,
    "waitForOracleEmailGateReady",
    () => waitForOracleEmailGateReady
  ),
  parcelHelpers.export(exports, "proceedOracleEmailGateStep", () => proceedOracleEmailGateStep);
var _messaging = require("@plasmohq/messaging"),
  _constants = require("~constants"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _observer = require("~contents/methods/observer"),
  _answer2 = require("~contents/sites/oraclecloud/answer"),
  _addressOperation = require("./address-operation"),
  _fieldProgress = require("./field-progress"),
  _quickResumeImport = require("~contents/sites/oraclecloud/quick-resume-import"),
  _url = require("~contents/sites/oraclecloud/url"),
  _educationClientSearch = require("~contents/sites/oraclecloud/education-client-search"),
  _educationLovCandidates = require("~contents/sites/oraclecloud/education-lov-candidates"),
  _schoolCatalogAlias = require("./school-catalog-alias"),
  _timelineForm = require("~contents/sites/oraclecloud/timeline-form"),
  _xpath = require("~core/xpath"),
  _date = require("~utils/date"),
  _delay = require("~utils/delay"),
  _checkboxState = require("./checkbox-state"),
  _canadianProvince = require("./canadian-province"),
  _usAddressGeography = require("./us-address-geography"),
  _profileItemCleanup = require("./profile-item-cleanup"),
  _profileItemReady = require("./profile-item-ready"),
  _multiSelect = require("./multi-select");
async function cleanEduAndExp(options = { education: true, experience: true }) {
  let result = { education: true, experience: true },
    emptyEducationDraftClasses = options.emptyEducationDraftClasses,
    getEducationTimelineItems = () => Array.from(document.getElementsByClassName("beautiful-timeline-item"))
      .filter(item => isElementVisible2(item)
        && Array.from(item.classList)
          .some(className => /^beautiful-timeline-item--educations__\d+$/.test(className))),
    isEmptyEducationDraft = item => "true" === item.getAttribute("data-profile-item-invalid")
      && 1 === Array.from(item.classList).filter(className => /^beautiful-timeline-item--educations__\d+$/.test(className)).length
      && emptyEducationDraftClasses?.some(draftClass => item.classList.contains(draftClass)) === true;
  if (emptyEducationDraftClasses
    && (!options.education
      || !emptyEducationDraftClasses.length
      || getEducationTimelineItems().length !== emptyEducationDraftClasses.length
      || !getEducationTimelineItems().every(isEmptyEducationDraft)))
    return { education: false, experience: false };
  let deadline = Date.now() + 6e4,
    dialogSelector = "[role='dialog'], app-dialog, oj-dialog, .app-dialog, .oj-dialog",
    getVisibleDialogs = () => Array.from(document.querySelectorAll(dialogSelector)).filter(isElementVisible2);
  for (let kind of ["experience", "education"]) {
    if (!options[kind]) continue;
    let regionXPath = "education" === kind
        ? "//div[@role='region' and (contains(@aria-label, 'Education') or normalize-space(@aria-label)='College / University' or normalize-space(@aria-label)='College / University Required')]"
        : "//div[@role='region' and (contains(@aria-label, 'Experience') or contains(@aria-label, 'Employment') or normalize-space(@aria-label)='Work History' or normalize-space(@aria-label)='Work History Required')]",
      timelineBlockXPath = "//div[contains(@class, 'apply-flow-block--work-and-education-timeline')]",
      findSectionRegion = () => {
        let regions = (0, _xpath.getOrderedNodes)(regionXPath, document);
        return regions.find(isElementVisible2)
          || (options.education && options.experience
            ? (0, _xpath.getOrderedNodes)(timelineBlockXPath, document).find(isElementVisible2)
            : null)
          || null
      },
      existingDialogs = new Set,
      clickedConfirmButtons = new Set;
    !findSectionRegion()
        && Array.from(document.getElementsByClassName("beautiful-timeline-item"))
          .some(item => isElementVisible2(item))
      || (result[kind] = await (0, _profileItemCleanup.clearOracleProfileItems)({
        readItems: () => {
          let region = findSectionRegion();
          return region ? (0, _xpath.getOrderedNodes)(
            ".//article[contains(@class, 'apply-flow-profile-item-tile')]",
            region
          ) : null
        },
        confirmEmpty: async() => {
          await (0, _delay.delay)(200);
          let region = findSectionRegion();
          return !!region
            && 0 === (0, _xpath.getOrderedNodes)(
              ".//article[contains(@class, 'apply-flow-profile-item-tile')]",
              region
            ).length
        },
        deleteItem: item => {
          if (Date.now() >= deadline) return false;
          let deleteButton = (0, _xpath.getFirstOrderedNode)(
            ".//button[contains(@class, 'apply-flow-profile-item-tile__delete-icon')]",
            item
          );
          return !!deleteButton
            && !deleteButton.disabled
            && (existingDialogs = new Set(getVisibleDialogs()),
              clickedConfirmButtons.clear(),
              item.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, cancelable: true })),
              deleteButton.click(),
              true)
        },
        confirmDelete: () => {
          for (let dialog of getVisibleDialogs()) {
            if (existingDialogs.has(dialog)) continue;
            let confirmButton = Array.from(dialog.querySelectorAll("button"))
              .find(button => isElementVisible2(button)
                && !button.disabled
                && (/^delete$/i.test(button.textContent?.trim() || "")
                  || /^(confirmDelete|confirmDeleteButton)$/.test(button.getAttribute("data-qa") || "")));
            confirmButton
              && !clickedConfirmButtons.has(confirmButton)
              && (clickedConfirmButtons.add(confirmButton),
                confirmButton.click())
          }
        },
        waitForRemoval: checkRemoved => (0, _observer.waitForCondition)(checkRemoved, {
          timeout: Math.max(0, Math.min(5e3, deadline - Date.now())),
          interval: 100,
          observeTarget: document.body
        })
      }),
        result[kind] || console.warn("[OracleCloud][Timeline] cleanup incomplete", { kind: kind }))
  }
  let getVisibleTimelineItems = () => Array.from(document.getElementsByClassName("beautiful-timeline-item"))
      .filter(item => isElementVisible2(item)),
    getTargetTimelineItems = () => getVisibleTimelineItems()
      .filter(item => {
        if (options.education && options.experience) return true;
        let classNames = Array.from(item.classList),
          isEducationItem = classNames.some(className => /^beautiful-timeline-item--educations__\d+$/.test(className)),
          isExperienceItem = classNames.some(className => /^beautiful-timeline-item--experiences__\d+$/.test(className));
        return isEducationItem !== isExperienceItem && (isEducationItem ? options.education : options.experience)
      });
  if (getVisibleTimelineItems().length > 0 && (options.education || options.experience)) {
    let hasSingleKindClasses = getVisibleTimelineItems()
      .every(item => 1 === Array.from(item.classList).filter(className => /^beautiful-timeline-item--(?:educations|experiences)__\d+$/.test(className)).length);
    if (options.education && options.experience || hasSingleKindClasses) {
      let timelineBlockSelector = ".apply-flow-block--work-and-education-timeline",
        timelineBlock = getVisibleTimelineItems()[0]?.closest(timelineBlockSelector),
        isInteractable = element => element.isConnected
          && !element.closest('[hidden], [aria-hidden="true"], [inert]')
          && element.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) !== false
          && isElementVisible(element),
        isTimelineBlockIntact = () => !!timelineBlock
          && isInteractable(timelineBlock)
          && getVisibleTimelineItems().every(item => item.closest(timelineBlockSelector) === timelineBlock)
          && (!emptyEducationDraftClasses || getEducationTimelineItems().every(isEmptyEducationDraft)),
        pendingDelete = null,
        isAborted = false,
        isCleared = isTimelineBlockIntact()
          && await (0, _profileItemCleanup.clearOracleProfileItems)({
            readItems: () => isTimelineBlockIntact() ? getTargetTimelineItems() : null,
            confirmEmpty: async() => (await (0, _delay.delay)(200),
              isTimelineBlockIntact() && 0 === getTargetTimelineItems().length),
            deleteItem: item => !!(!(Date.now() >= deadline) && isTimelineBlockIntact() && isInteractable(item))
              && item.closest(timelineBlockSelector) === timelineBlock
              && (pendingDelete = { item: item, parent: item.parentElement, clicked: false },
                isAborted = false,
                item.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, cancelable: true })),
                true),
            confirmDelete: () => {
              if (!pendingDelete || pendingDelete.clicked || isAborted) return;
              let{ item: item, parent: parent } = pendingDelete;
              if (Date.now() >= deadline
                || !isTimelineBlockIntact()
                || !isInteractable(item)
                || item.parentElement !== parent
                || item.closest(timelineBlockSelector) !== timelineBlock) {
                isAborted = true;
                return
              }
              let deleteIcons = Array.from(item.getElementsByClassName("beautiful-timeline-item__delete-icon"))
                .filter(icon => icon.closest(".beautiful-timeline-item") === item);
              if (!deleteIcons.length) return;
              let deleteIcon = deleteIcons[0];
              if (1 !== deleteIcons.length
                || "BUTTON" !== deleteIcon.tagName
                || "button" !== deleteIcon.type
                || !/\bclick\s*:\s*onDelete\b/.test(deleteIcon.getAttribute("data-bind") || "")
                || deleteIcon.matches(":disabled")
                || deleteIcon.closest('[aria-disabled="true"], [inert]')
                || !isInteractable(deleteIcon)
                || "none" === window.getComputedStyle(deleteIcon).pointerEvents) {
                isAborted = true;
                return
              }
              pendingDelete.clicked = true, deleteIcon.click()
            },
            waitForRemoval: async checkRemoved => {
              let conditionMet = await (0, _observer.waitForCondition)(
                () => {
                  if (!isTimelineBlockIntact()) return isAborted = true, true;
                  let isRemoved = checkRemoved();
                  return isAborted || isRemoved && !!pendingDelete?.clicked && !timelineBlock.contains(pendingDelete.item)
                },
                {
                  timeout: Math.max(0, Math.min(5e3, deadline - Date.now())),
                  interval: 100,
                  observeTarget: document.body
                }
              );
              return conditionMet && !isAborted
            }
          });
      result.education = result.education && isCleared,
        result.experience = result.experience && isCleared
    } else
      options.education && (result.education = false),
        options.experience && (result.experience = false)
  }
  return result
}
function getComboboxDebugState(input, extra = {}) {
  let toggleButton = "undefined" != typeof document && "function" == typeof document.getElementById && input.id
      ? document.getElementById(`${input.id}-toggle-button`)
      : null,
    listboxId = input.getAttribute("aria-controls")
      || toggleButton?.getAttribute("aria-controls")
      || (input.id ? `${input.id}-listbox` : ""),
    listbox = "undefined" != typeof document && "function" == typeof document.getElementById && listboxId
      ? document.getElementById(listboxId)
      : null,
    selectedOptions = listbox
      ? Array
        .from(listbox.querySelectorAll('[aria-selected="true"], .cx-select__list-item--selected'))
        .map(option => option.textContent?.replace(/\s+/g, " ").trim())
        .filter(Boolean)
        .slice(
          0,
          5
        )
      : [];
  return {
    fieldName: input.getAttribute("name"),
    id: input.id,
    role: input.role,
    value: input.value,
    ariaExpanded: input.getAttribute("aria-expanded"),
    ariaControls: input.getAttribute("aria-controls"),
    ariaInvalid: input.getAttribute("aria-invalid"),
    toggleExists: !!toggleButton,
    toggleAriaExpanded: toggleButton?.getAttribute("aria-expanded"),
    toggleAriaLabel: toggleButton?.getAttribute("aria-label"),
    listboxExists: !!listbox,
    listboxAriaBusy: listbox?.getAttribute("aria-busy"),
    selectedOptions: selectedOptions,
    className: "string" == typeof input.className ? input.className : undefined,
    activeElementId: "undefined" != typeof document && "undefined" != typeof Element && document.activeElement instanceof Element
      ? document.activeElement.id
      : undefined,
    ...extra
  }
}
function logComboboxDebug(event, input, extra = {}) {
  if (!isComboboxDebugEnabled()) return;
  let debugState = getComboboxDebugState(input, extra);
  if ((0, _answer2.isOraclePhoneCountryCodeField)(input.id || input.getAttribute("name"))) {
    console.warn(`[OracleCloud][PhoneCountryDebug] ${event} ${JSON.stringify(debugState)}`);
    return
  }
  console.debug(`[OracleCloud][Combobox] ${event} ${JSON.stringify(debugState)}`)
}
function logOracleFlow(event, details = {}) {
  let isEducationSearchEvent = event.startsWith("education-client-search:") || event.startsWith("education-major-text:"),
    isEmploymentCancelWait = "employment:cancel-wait" === event;
  if (isComboboxDebugEnabled() || isEducationSearchEvent || event.startsWith("profile-item:") || isEmploymentCancelWait)
    try {
      console.info(`[OracleCloud][Flow] ${event} ${JSON.stringify({ t: Date.now(), ...details })}`)
    } catch {}
}
function isComboboxDebugEnabled() {
  if ("undefined" == typeof window) return false;
  try {
    let searchParams = new URLSearchParams(window.location?.search ?? "");
    return "1" === searchParams.get("tailorit_oraclecloud_combobox_debug")
      || window.localStorage?.getItem("tailorit_oraclecloud_combobox_debug") === "1"
  } catch {
    return false
  }
}
function isTimelineDateFieldName(fieldName) {
  return ["startdate", "enddate", "dateacquired"].includes(String(fieldName ?? "").replace(/[^a-zA-Z]/g, "").toLowerCase())
}
function isTimelineDateField(input, fieldName) {
  return !!isTimelineDateFieldName(fieldName) && isInTimelineSection(input)
}
function isInTimelineSection(input) {
  if (input.closest?.("quick-apply-flow-block")) return false;
  if (input.closest?.("timeline-form-builder, .apply-flow-block--work-and-education-timeline"))
    return true;
  let region = input.closest?.("[role='region']"),
    regionLabel = region?.getAttribute?.("aria-label") || "";
  return /\b(education|experience|employment)\b/i.test(regionLabel)
    || /^work\s+history(?:\s+required)?$/i.test(regionLabel.trim())
}
async function fillTimelineDateSelects(rule, value) {
  let dateValue = "string" == typeof value ? value.trim() : String(value ?? "");
  if (!dateValue) return false;
  let dateInputs = (0, _xpath.getOrderedNodes)(".//input[contains(@class,'cx-select-input')]", rule.$input),
    dateLabels = (0, _xpath.getOrderedNodes)(".//span[contains(@class,'input-field__label')]", rule.$input),
    dateParts = ["month", "day", "year"],
    hasFilled = false;
  for (let i = 0; i < dateInputs.length && i < dateParts.length; i++) {
    let currentInputs = (0, _xpath.getOrderedNodes)(".//input[contains(@class,'cx-select-input')]", rule.$input),
      originalInput = dateInputs[i],
      dateInput = originalInput.id ? currentInputs.find(currentInput => currentInput.id === originalInput.id) : currentInputs[i];
    if (!dateInput || false === dateInput.isConnected) return false;
    let partLabel = dateLabels[i]?.textContent?.trim() || dateParts[i],
      partValue = (0, _date.transFormDateNumberToEg)(dateValue, partLabel.toLowerCase());
    if (!partValue || "NaN" === partValue) return false;
    let isFilled = await fillSelectField(dateInput, partValue);
    if (!isFilled) return false;
    hasFilled = true, await (0, _delay.delay)(300)
  }
  return hasFilled
}
function logTimelineDateDebug(event, fieldName, details = {}) {
  if (isComboboxDebugEnabled() && isTimelineDateFieldName(fieldName))
    try {
      console.warn(`[OracleCloud][TimelineDate] ${event} ${JSON.stringify({ t: Date.now(), fieldName: fieldName, ...details })}`)
    } catch {}
}
function getOptionTexts(options) {
  return options.map(option => option.textContent?.trim())
}
function dedupeOptionElements(elements) {
  let elementsByOption = new Map;
  for (let element of elements) {
    let optionRoot = element.closest?.("[role='option']") || element.closest?.("[role='row']") || element,
      existingElement = elementsByOption.get(optionRoot);
    (!existingElement || getOptionElementPriority(element) > getOptionElementPriority(existingElement))
      && elementsByOption.set(optionRoot, element)
  }
  return [...elementsByOption.values()]
}
function getOptionElementPriority(element) {
  let className = "string" == typeof element.className ? element.className : "";
  return element.classList?.contains("cx-select__list-item--content")
    || className.split(/\s+/).includes("cx-select__list-item--content")
    ? 3
    : element.closest?.("[role='gridcell']") === element ? 2 : 1
}
let LINK_INPUT_XPATH = `//apply-flow-block[
  .//*[contains(translate(normalize-space(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'supporting documents and urls')]
]//div[contains(@class, 'input-row')][
  .//label[contains(translate(normalize-space(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'link')]
]//input[not(@type='hidden') and not(@type='file')]`,
  ADD_LINK_BUTTON_XPATH = `//apply-flow-block[
  .//*[contains(translate(normalize-space(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'supporting documents and urls')]
]//button[
  contains(translate(normalize-space(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'add another link')
]`;
function getVisibleLinkInputs() {
  return (0, _xpath.getOrderedNodes)(LINK_INPUT_XPATH)
    .filter(input => "function" != typeof input.checkVisibility || input.checkVisibility())
}
function getAddLinkButton() {
  return (0, _xpath.getFirstOrderedNode)(ADD_LINK_BUTTON_XPATH)
}
async function ensureOracleLinkRows(requiredCount) {
  if (!(requiredCount <= 1))
    for (; getVisibleLinkInputs().length < requiredCount;) {
      let previousCount = getVisibleLinkInputs().length,
        addButton = getAddLinkButton();
      if (!addButton
        || ((0, _dom.triggerEvents)(addButton, ["click"]),
          await (0, _observer.waitForCondition)(
            () => getVisibleLinkInputs().length > previousCount,
            { timeout: 3e3, interval: 100, observeTarget: document.body }
          ),
          getVisibleLinkInputs().length <= previousCount))
        return
    }
}
function normalizeFieldKey(fieldName) {
  return String(fieldName ?? "").replace(/[^a-zA-Z0-9]/g, "").toLowerCase()
}
function isSchoolField(fieldName) {
  let normalizedName = normalizeFieldKey(fieldName);
  return "school" === normalizedName
    || "schoolname" === normalizedName
    || "educator" === normalizedName
    || normalizedName.includes("educationalestablishment")
}
function isMajorField(fieldName) {
  return "major" === normalizeFieldKey(fieldName)
}
function isDegreeField(fieldName) {
  let normalizedName = normalizeFieldKey(fieldName);
  return "degree" === normalizedName || normalizedName.includes("degree")
}
function isNoResultsOption(option) {
  let optionText = normalizeText(option.textContent).replace(/[.!]+$/g, "");
  return "no results" === optionText || "no results found" === optionText || "no results were found" === optionText
}
function listboxShowsNoResults(listbox) {
  let listboxText = normalizeText(listbox.textContent).replace(/[.!]+$/g, "");
  return "no results" === listboxText || /^no results(?: were)? found\b/.test(listboxText)
}
function getEducationSearchFieldType(fieldName) {
  return isMajorField(fieldName) ? "major" : isSchoolField(fieldName) ? "school" : null
}
let CANDIDATE_OPTION_XPATH = `.//div[@role='row']//div[@role='gridcell']//span[contains(@class,'cx-select__list-item--content')]
  | .//div[@role='row']//div[@role='gridcell'][normalize-space()]
  | .//*[@role='option'][normalize-space()]`;
function normalizeWhitespace(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim()
}
function isOptionVisible(element) {
  if ("true" === element.getAttribute("aria-hidden")) return false;
  if ("function" != typeof element.checkVisibility) return true;
  try {
    return element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
  } catch {
    return element.checkVisibility()
  }
}
function readListboxCandidates(listbox, shouldDedupe = true) {
  let seenTexts = new Set,
    candidates = [],
    optionElements = dedupeOptionElements((0, _xpath.getOrderedNodes)(CANDIDATE_OPTION_XPATH, listbox)),
    hiddenCount = 0,
    noResultCount = 0,
    invalidCount = 0;
  for (let optionElement of optionElements) {
    if (!isOptionVisible(optionElement)) {
      hiddenCount += 1;
      continue
    }
    if (isNoResultsOption(optionElement)) {
      noResultCount += 1;
      continue
    }
    let text = normalizeWhitespace(optionElement.textContent);
    if (!text) {
      invalidCount += 1;
      continue
    }
    let normalizedText = text.normalize("NFKC").toLowerCase();
    shouldDedupe && seenTexts.has(normalizedText)
      || (seenTexts.add(normalizedText),
        candidates.push({ element: optionElement, text: text }))
  }
  return {
    candidates: candidates,
    rawOptionCount: optionElements.length,
    hiddenOptionCount: hiddenCount,
    noResultOptionCount: noResultCount,
    invalidOptionCount: invalidCount
  }
}
function getCandidatesSignature(candidates) {
  return candidates.map(candidate => candidate.text).join("\x01")
}
function getAriaBusy(element) {
  return "function" == typeof element.getAttribute ? element.getAttribute("aria-busy") : null
}
function getRoleAttribute(element) {
  return "function" == typeof element.getAttribute ? element.getAttribute("role") : null
}
async function findComboboxListbox(input) {
  let toggleButton = "undefined" != typeof document && "function" == typeof document.getElementById && input.id
      ? document.getElementById(`${input.id}-toggle-button`)
      : null,
    listboxId = input.getAttribute("aria-controls")
      || toggleButton?.getAttribute("aria-controls")
      || (input.id ? `${input.id}-listbox` : "");
  return listboxId ? await waitForXPathNode(`//*[@id="${listboxId}"]`, 100, 6) : null
}
async function prepareEducationLovCapture(fieldType, searchInput, inputId) {
  try {
    let response = await (0, _messaging.sendToBackground)({
        name: "prepareOracleEducationLovCapture",
        body: {
          fieldType: fieldType,
          searchInput: searchInput,
          ...inputId ? { inputId: inputId } : {}
        }
      }),
      captureId = String(response?.captureId ?? "").trim();
    if (captureId) return captureId
  } catch (error) {
    logOracleFlow("education-client-search:lov-capture-prepare-error", {
      fieldType: fieldType,
      searchInputLength: searchInput.length,
      errorType: error instanceof Error ? error.name : typeof error
    })
  }
  return logOracleFlow("education-client-search:lov-capture-prepare", {
    fieldType: fieldType,
    prepared: false,
    searchInputLength: searchInput.length
  }),
    null
}
async function consumeEducationLovCapture(captureId, fieldType, searchInput) {
  try {
    let response = await (0, _messaging.sendToBackground)({ name: "consumeOracleEducationLovCapture", body: { captureId: captureId } }),
      capturedItems = Array.isArray(response?.items) ? response.items : [],
      isMatchingFieldType = response?.fieldType === fieldType,
      captureStatus = "string" == typeof response?.captureStatus ? response.captureStatus : "unknown";
    return logOracleFlow("education-client-search:lov-capture-consume", {
      fieldType: fieldType,
      searchInputLength: searchInput.length,
      capturedItemCount: capturedItems.length,
      captureStatus: captureStatus,
      captureDiagnostic: response?.captureDiagnostic,
      matchedFieldType: isMatchingFieldType
    }),
      isMatchingFieldType ? capturedItems : []
  } catch (error) {
    return logOracleFlow("education-client-search:lov-capture-consume-error", {
      fieldType: fieldType,
      searchInputLength: searchInput.length,
      errorType: error instanceof Error ? error.name : typeof error
    }),
      []
  }
}
function mapEducationLovCandidates(fieldType, lovItems, visibleCandidates) {
  let candidateTexts = visibleCandidates.map(({ text: text }) => ({ text: text })),
    mappingResult = (0, _educationLovCandidates.mapOracleEducationLovCandidates)({ fieldType: fieldType, lovItems: lovItems, visibleCandidates: candidateTexts });
  return logOracleFlow(
    "education-client-search:lov-candidate-map",
    { fieldType: fieldType, ...mappingResult.diagnostics }
  ),
    mappingResult
}
async function captureEducationCandidates(input, fieldType, searchInput, searchState, isStillActive) {
  let lastNonEmptySnapshot;
  let searchIdentity = normalizeWhitespace(searchInput).toLowerCase(),
    previousSearchIdentity = searchState.lastSearchIdentity,
    captureId = await prepareEducationLovCapture(fieldType, searchInput, input.id);
  if (logOracleFlow("education-client-search:lov-capture-prepare", {
    fieldType: fieldType,
    prepared: !!captureId,
    searchInputLength: searchInput.length
  }),
    isStillActive && !isStillActive())
    return [];
  await openSelectDropdown(input);
  let listbox = await findComboboxListbox(input);
  if (isStillActive && !isStillActive()) return [];
  if (!listbox)
    throw searchState.lastSearchIdentity = searchIdentity,
      searchState.lastSearchInput = searchInput,
      searchState.lastCandidates = [],
      searchState.candidatesBySearchIdentity.set(searchIdentity, []),
      logOracleFlow("education-client-search:candidate-capture", {
        fieldType: fieldType,
        fieldName: input.getAttribute("name") || input.id || "unknown",
        searchInputLength: searchInput.length,
        modalFound: false
      }),
      Error("Oracle education candidate listbox was not available");
  let initialRead = readListboxCandidates(listbox),
    initialCandidates = initialRead.candidates,
    initialSignature = getCandidatesSignature(initialCandidates);
  logOracleFlow("education-client-search:candidate-capture", {
    fieldType: fieldType,
    fieldName: input.getAttribute("name") || input.id || "unknown",
    searchInputLength: searchInput.length,
    modalFound: true,
    initialCandidateCount: initialCandidates.length,
    initialRawOptionCount: initialRead.rawOptionCount,
    listboxId: listbox.id || null,
    initialListboxRole: getRoleAttribute(listbox),
    initialListboxAriaBusy: getAriaBusy(listbox)
  }),
    simulateTextInput(input, searchInput);
  let lovItemsPromise = captureId ? consumeEducationLovCapture(captureId, fieldType, searchInput) : Promise.resolve([]),
    mapCandidates = async visibleCandidates => {
      let lovItems = await lovItemsPromise;
      return mapEducationLovCandidates(fieldType, lovItems, visibleCandidates)
    },
    storeCandidates = candidates => (searchState.lastSearchInput = searchInput,
      searchState.lastCandidates = candidates,
      searchState.candidatesBySearchIdentity.set(searchIdentity, candidates),
      candidates),
    hasMappingMismatch = mapping => mapping.diagnostics.unmatchedVisibleCandidateCount > 0
      || 0 === mapping.candidates.length && mapping.diagnostics.lovItemCount > 0,
    logMappingMismatch = ({
      readIndex: readIndex,
      snapshotRecovery: snapshotRecovery,
      visibleCandidateCount: visibleCandidateCount,
      diagnostics: diagnostics
    }) => {
      logOracleFlow("education-client-search:candidate-map-mismatch", {
        fieldType: fieldType,
        searchInputLength: searchInput.length,
        readIndex: readIndex,
        snapshotRecovery: snapshotRecovery,
        visibleCandidateCount: visibleCandidateCount,
        ...diagnostics
      })
    },
    previousSignature = "",
    lastPollKey = "";
  for (let readIndex = 0; readIndex < 14; readIndex += 1) {
    readIndex > 0 && await (0, _delay.delay)(250);
    let currentListbox = await findComboboxListbox(input);
    currentListbox
      && currentListbox !== listbox
      && (logOracleFlow("education-client-search:listbox-replaced", {
        fieldType: fieldType,
        searchInputLength: searchInput.length,
        readIndex: readIndex,
        sameListboxId: currentListbox.id === listbox.id,
        previousListboxRole: getRoleAttribute(listbox),
        currentListboxRole: getRoleAttribute(currentListbox),
        previousListboxConnected: listbox.isConnected
      }),
        listbox = currentListbox);
    let pollRead = readListboxCandidates(listbox),
      pollCandidates = pollRead.candidates,
      pollKey = [
        pollCandidates.length,
        pollRead.rawOptionCount,
        pollRead.hiddenOptionCount,
        pollRead.noResultOptionCount,
        pollRead.invalidOptionCount,
        getAriaBusy(listbox) || "none"
      ].join(":");
    (0 === readIndex || pollKey !== lastPollKey)
      && (logOracleFlow("education-client-search:candidate-poll", {
        fieldType: fieldType,
        searchInputLength: searchInput.length,
        readIndex: readIndex,
        candidateCount: pollCandidates.length,
        rawOptionCount: pollRead.rawOptionCount,
        hiddenOptionCount: pollRead.hiddenOptionCount,
        noResultOptionCount: pollRead.noResultOptionCount,
        invalidOptionCount: pollRead.invalidOptionCount,
        listboxId: listbox.id || null,
        listboxRole: getRoleAttribute(listbox),
        listboxAriaBusy: getAriaBusy(listbox)
      }),
        lastPollKey = pollKey);
    let signature = getCandidatesSignature(pollCandidates),
      isNewSearch = searchIdentity !== previousSearchIdentity;
    if (!isNewSearch || !initialSignature || signature !== initialSignature) {
      if (pollCandidates.length > 0
        && (lastNonEmptySnapshot = {
          candidates: pollCandidates.map(candidate => ({ ...candidate })),
          readIndex: readIndex
        }),
        0 === pollCandidates.length && lastNonEmptySnapshot && !listboxShowsNoResults(listbox)) {
        searchState.lastSearchIdentity = searchIdentity;
        let snapshotMapping = await mapCandidates(lastNonEmptySnapshot.candidates);
        if (hasMappingMismatch(snapshotMapping)) {
          logMappingMismatch({
            readIndex: readIndex,
            snapshotRecovery: true,
            visibleCandidateCount: lastNonEmptySnapshot.candidates.length,
            diagnostics: snapshotMapping.diagnostics
          }),
            previousSignature = signature;
          continue
        }
        let recoveredCandidates = storeCandidates(snapshotMapping.candidates);
        return logOracleFlow("education-client-search:candidate-read", {
          fieldType: fieldType,
          searchInputLength: searchInput.length,
          readIndex: readIndex,
          candidateCount: recoveredCandidates.length,
          visibleCandidateCount: lastNonEmptySnapshot.candidates.length,
          noResults: false,
          snapshotRecovery: true,
          snapshotReadIndex: lastNonEmptySnapshot.readIndex
        }),
          recoveredCandidates
      }
      if (0 === pollCandidates.length && listboxShowsNoResults(listbox)) {
        searchState.lastSearchIdentity = searchIdentity;
        let emptyMapping = await mapCandidates([]);
        if (hasMappingMismatch(emptyMapping)) {
          logMappingMismatch({
            readIndex: readIndex,
            snapshotRecovery: false,
            visibleCandidateCount: 0,
            diagnostics: emptyMapping.diagnostics
          }),
            previousSignature = signature;
          continue
        }
        let noResultCandidates = storeCandidates(emptyMapping.candidates);
        return logOracleFlow("education-client-search:candidate-read", {
          fieldType: fieldType,
          searchInputLength: searchInput.length,
          readIndex: readIndex,
          candidateCount: noResultCandidates.length,
          visibleCandidateCount: 0,
          noResults: true
        }),
          noResultCandidates
      }
      if (signature && signature === previousSignature) {
        searchState.lastSearchIdentity = searchIdentity;
        let settledMapping = await mapCandidates(pollCandidates);
        if (hasMappingMismatch(settledMapping)) {
          logMappingMismatch({
            readIndex: readIndex,
            snapshotRecovery: false,
            visibleCandidateCount: pollCandidates.length,
            diagnostics: settledMapping.diagnostics
          });
          continue
        }
        let settledCandidates = storeCandidates(settledMapping.candidates);
        return logOracleFlow("education-client-search:candidate-read", {
          fieldType: fieldType,
          searchInputLength: searchInput.length,
          readIndex: readIndex,
          candidateCount: settledCandidates.length,
          visibleCandidateCount: pollCandidates.length,
          noResults: false,
          settled: true
        }),
          settledCandidates
      }
      previousSignature = signature
    }
  }
  throw searchState.lastSearchIdentity = searchIdentity,
    searchState.lastSearchInput = searchInput,
    searchState.lastCandidates = [],
    searchState.candidatesBySearchIdentity.set(searchIdentity, []),
    logOracleFlow("education-client-search:candidate-read", {
      fieldType: fieldType,
      searchInputLength: searchInput.length,
      readIndex: 14,
      candidateCount: 0,
      rawOptionCount: readListboxCandidates(listbox).rawOptionCount,
      listboxId: listbox.id || null,
      listboxRole: getRoleAttribute(listbox),
      listboxAriaBusy: getAriaBusy(listbox),
      noResults: false,
      settled: false
    }),
    Error("Oracle education candidate capture did not settle")
}
async function commitEducationCandidate(input, candidate, selectedRound, searchState) {
  let searchIdentity = normalizeWhitespace(selectedRound.searchInput).toLowerCase(),
    mappedCandidates = (searchState.candidatesBySearchIdentity.get(searchIdentity) || []).filter(mappedCandidate => mappedCandidate.value === candidate.value && mappedCandidate.text === candidate.text);
  if (1 !== mappedCandidates.length)
    return logOracleFlow("education-client-search:commit", {
      candidateTextLength: candidate.text.length,
      candidateValueLength: candidate.value.length,
      mappedCandidateCount: mappedCandidates.length,
      selectedSearchInputLength: selectedRound.searchInput.length,
      reason: "candidate-not-in-selected-round"
    }),
      false;
  let readVisibleCandidates = listboxElement => readListboxCandidates(listboxElement, !selectedRound.sameControl).candidates,
    listbox = await findComboboxListbox(input),
    matchingCandidates = listbox ? readVisibleCandidates(listbox).filter(visibleCandidate => visibleCandidate.text === candidate.text) : [],
    shouldReopen = !listbox || 1 !== matchingCandidates.length || searchState.lastSearchIdentity !== searchIdentity,
    reopened = false;
  if (shouldReopen) {
    if (selectedRound.sameControl) return false;
    reopened = true,
      logOracleFlow("education-client-search:commit-reopen", {
        candidateTextLength: candidate.text.length,
        candidateValueLength: candidate.value.length,
        selectedSearchInputLength: selectedRound.searchInput.length,
        modalFound: !!listbox,
        visibleMatchingCandidateCount: matchingCandidates.length,
        lastSearchMatchesSelectedRound: searchState.lastSearchIdentity === searchIdentity
      }),
      await openSelectDropdown(input),
      simulateTextInput(input, selectedRound.searchInput);
    let previousSignature = "";
    for (let readIndex = 0; readIndex < 14; readIndex += 1) {
      if (readIndex > 0 && await (0, _delay.delay)(250),
        !(listbox = await findComboboxListbox(input))) continue;
      let visibleCandidates = readVisibleCandidates(listbox);
      matchingCandidates = visibleCandidates.filter(visibleCandidate => visibleCandidate.text === candidate.text);
      let signature = getCandidatesSignature(visibleCandidates);
      if (signature && signature === previousSignature && 1 === matchingCandidates.length) {
        logOracleFlow("education-client-search:commit-reopen-ready", {
          candidateTextLength: candidate.text.length,
          selectedSearchInputLength: selectedRound.searchInput.length,
          readIndex: readIndex,
          visibleCandidateCount: visibleCandidates.length
        });
        break
      }
      previousSignature = signature
    }
  }
  if (!listbox
    || 1 !== matchingCandidates.length
    || selectedRound.sameControl
      && (!selectedRound.sameControl() || normalizeWhitespace(input.value) !== selectedRound.searchInput))
    return logOracleFlow("education-client-search:commit", {
      candidateTextLength: candidate.text.length,
      candidateValueLength: candidate.value.length,
      selectedSearchInputLength: selectedRound.searchInput.length,
      modalFound: !!listbox,
      mappedCandidateCount: mappedCandidates.length,
      visibleMatchingCandidateCount: matchingCandidates.length,
      reopened: reopened
    }),
      false;
  await activateOption(matchingCandidates[0].element);
  let selectionApplied = await (0, _observer.waitForCondition)(
    () => normalizeText(input.value) === normalizeText(candidate.text)
      && !isSelectInvalid(input)
      && "true" !== input.getAttribute("aria-expanded"),
    {
      timeout: 1e3,
      interval: 100,
      observeTarget: "undefined" != typeof document ? document.body : undefined
    }
  );
  if (!selectionApplied)
    return logOracleFlow("education-client-search:commit", {
      candidateTextLength: candidate.text.length,
      candidateValueLength: candidate.value.length,
      modalFound: true,
      matchingCandidateCount: 1,
      reopened: reopened,
      committed: false
    }),
      false;
  await (0, _delay.delay)(350);
  let committed = (!selectedRound.sameControl || selectedRound.sameControl())
    && normalizeText(input.value) === normalizeText(candidate.text)
    && !isSelectInvalid(input)
    && "true" !== input.getAttribute("aria-expanded");
  return logOracleFlow("education-client-search:commit", {
    candidateTextLength: candidate.text.length,
    candidateValueLength: candidate.value.length,
    modalFound: true,
    matchingCandidateCount: 1,
    reopened: reopened,
    committed: committed
  }),
    committed
}
async function requestEducationSearchStep(fieldType, request) {
  let hasSessionId = "options" in request,
    requestKind = hasSessionId ? "step" : "start",
    currentOptionCount = hasSessionId ? request.options.length : 0;
  logOracleFlow("education-client-search:request", {
    fieldType: fieldType,
    requestKind: requestKind,
    currentOptionCount: currentOptionCount,
    hasSessionId: hasSessionId,
    originalAnswerLength: "original_answer" in request ? request.original_answer.length : 0
  });
  let startedAt = Date.now();
  try {
    let response = await (0, _messaging.sendToBackground)({ name: "resolveAutofillClientSearchStep", body: request });
    return logOracleFlow("education-client-search:response", {
      fieldType: fieldType,
      requestKind: requestKind,
      currentOptionCount: currentOptionCount,
      action: response?.action || "missing",
      responseLatencyMs: Date.now() - startedAt
    }),
      response
  } catch (error) {
    throw logOracleFlow("education-client-search:request-error", {
      fieldType: fieldType,
      requestKind: requestKind,
      currentOptionCount: currentOptionCount,
      errorType: error instanceof Error ? error.name : typeof error
    }),
      error
  }
}
async function clearUncommittedEducationSearch(input, fieldType, searchState, failureReason) {
  let currentValue = normalizeWhitespace(input.value),
    lastSearchInput = normalizeWhitespace(searchState.lastSearchInput),
    isCurrentSearch = !!lastSearchInput && currentValue === lastSearchInput;
  if (!isCurrentSearch) {
    logOracleFlow("education-client-search:uncommitted-clear", {
      fieldType: fieldType,
      failureReason: failureReason,
      cleared: false,
      reason: "input-not-current-search"
    });
    return
  }
  input.focus(),
    simulateTextInput(input, ""),
    input.dispatchEvent(new Event("change", { bubbles: true })),
    input.blur(),
    await (0, _delay.delay)(100),
    logOracleFlow("education-client-search:uncommitted-clear", {
      fieldType: fieldType,
      failureReason: failureReason,
      cleared: !normalizeWhitespace(input.value)
    })
}
async function fillEducationRawFallback(input, fieldType, rawValue, source) {
  let trimmedValue = rawValue.trim();
  if (!trimmedValue)
    return logOracleFlow(
      "education-client-search:return-empty-raw-fallback",
      { fieldType: fieldType, source: source, rawValueLength: 0, filled: false }
    ),
      false;
  let normalizedName = String(input.getAttribute("name") || input.id || "").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  if ("school" === fieldType && normalizedName.includes("educationalestablishmentid"))
    return logOracleFlow("education-client-search:return-empty-raw-fallback", {
      fieldType: fieldType,
      source: source,
      rawValueLength: trimmedValue.length,
      filled: false,
      reason: "selected-id-required"
    }),
      false;
  input.focus(),
    simulateTextInput(input, trimmedValue),
    input.dispatchEvent(new Event("change", { bubbles: true })),
    "undefined" != typeof document
      && document.body
      && (0, _dom.triggerEvents)(document.body, ["mousedown", "mouseup", "click"]),
    input.blur(),
    await (0, _delay.delay)(100);
  let isFilled = input.value === trimmedValue;
  return logOracleFlow("education-client-search:return-empty-raw-fallback", {
    fieldType: fieldType,
    source: source,
    rawValueLength: trimmedValue.length,
    filled: isFilled
  }),
    isFilled
}
async function fillEducationClientSearch(input, fieldType, originalAnswer, rawFallbackValue, returnEmptyFallbackSource = "raw", catalogAlias) {
  let trimmedAnswer = originalAnswer.trim();
  if (!trimmedAnswer)
    return logOracleFlow("education-client-search:skip", {
      fieldType: fieldType,
      reason: "empty-original-answer",
      rawFallbackValueLength: rawFallbackValue?.trim().length || 0,
      returnEmptyFallbackSource: returnEmptyFallbackSource
    }),
      false;
  let initialId = input.id,
    initialParent = input.parentElement,
    initialName = input.getAttribute("name"),
    initialRole = input.role,
    isSameControl = () => false !== input.isConnected
      && input.id === initialId
      && input.parentElement === initialParent
      && input.getAttribute("name") === initialName
      && input.role === initialRole
      && !input.disabled
      && !input.readOnly,
    currentValue = normalizeWhitespace(input.value);
  if (catalogAlias && currentValue && !isSelectInvalid(input) && "true" !== input.getAttribute("aria-expanded")) return currentValue === catalogAlias.label;
  let searchState = {
    lastSearchIdentity: "",
    lastSearchInput: "",
    lastCandidates: [],
    candidatesBySearchIdentity: new Map
  };
  logOracleFlow("education-client-search:start", {
    fieldType: fieldType,
    originalAnswerLength: trimmedAnswer.length,
    rawFallbackValueLength: rawFallbackValue?.trim().length || 0,
    returnEmptyFallbackSource: returnEmptyFallbackSource
  });
  let searchResult = await (0, _educationClientSearch.runOracleEducationClientSearch)({
    fieldType: fieldType,
    originalAnswer: originalAnswer,
    deps: {
      requestStep: request => requestEducationSearchStep(fieldType, request),
      captureCandidates: searchInput => captureEducationCandidates(input, fieldType, searchInput, searchState),
      commitCandidate: (candidate, selectedRound) => commitEducationCandidate(input, candidate, selectedRound, searchState)
    }
  });
  if (logOracleFlow("education-client-search:done", {
    fieldType: fieldType,
    success: searchResult.success,
    actions: searchResult.actions,
    actionCount: searchResult.actions.length,
    roundCount: searchResult.rounds.length,
    roundCandidateCounts: searchResult.rounds.map(round => round.candidateCount),
    failureReason: searchResult.failureReason
  }),
    searchResult.success)
    return true;
  let hadOnlyEmptyRounds = "retryable_failure" === searchResult.failureReason
    && searchResult.rounds.length > 0
    && searchResult.rounds.every(round => 0 === round.candidateCount);
  if (catalogAlias && ("return_empty" === searchResult.failureReason || hadOnlyEmptyRounds)) {
    let canSearchAlias = () => {
      let inputValue = normalizeWhitespace(input.value);
      return isSameControl() && (!inputValue || inputValue === normalizeWhitespace(searchState.lastSearchInput))
    };
    if (canSearchAlias()
      && searchResult.rounds.every(round => 0 === round.candidateCount)
      && !searchResult.rounds.some(round => normalizeText(round.searchInput) === normalizeText(catalogAlias.search)))
      try {
        let aliasCandidates = await captureEducationCandidates(input, fieldType, catalogAlias.search, searchState, canSearchAlias),
          matchingCandidates = aliasCandidates.filter(candidate => candidate.text === catalogAlias.label);
        if (isSameControl()
          && 1 === matchingCandidates.length
          && await commitEducationCandidate(
            input,
            matchingCandidates[0],
            { searchInput: catalogAlias.search, sameControl: isSameControl },
            searchState
          )) return true
      } catch {}
    return isSameControl() && await clearUncommittedEducationSearch(input, fieldType, searchState, searchResult.failureReason),
      false
  }
  return "return_empty" !== searchResult.failureReason
    ? (await clearUncommittedEducationSearch(input, fieldType, searchState, searchResult.failureReason),
      false)
    : await fillEducationRawFallback(input, fieldType, rawFallbackValue || "", returnEmptyFallbackSource)
}
async function fillSelectField(input, value, label, educationRawValues = {}, independentAddressLocation, regularAddressLocation) {
  let nationalityFieldName = [label, input.getAttribute("name"), input.id].find(_answer2.isOracleNationalityField),
    isSalarySelect = (0, _answer2.isOracleSalarySelectField)(label);
  if ((nationalityFieldName || isSalarySelect) && "combobox" !== input.role) return false;
  if ("combobox" === input.role) {
    let profileItemKind;
    let closeOpenListbox = async() => {
      if (!input.isConnected || !input.id || "true" !== input.getAttribute("aria-expanded")) return;
      let toggleButton = input.ownerDocument.getElementById(`${input.id}-toggle-button`);
      toggleButton?.getAttribute("aria-controls") === input.getAttribute("aria-controls")
        && toggleButton
        && (pressButton(toggleButton), await (0, _delay.delay)(200))
    };
    if ("INPUT" === input.tagName && "region3" === input.getAttribute("name")) {
      let provinceFilled = await (0, _canadianProvince.fillOracleCanadianProvince)(input, value, {
        open: openSelectDropdown,
        search: simulateTextInput,
        activate: activateOption,
        wait: _delay.delay
      });
      if (undefined !== provinceFilled) return provinceFilled
    }
    if ((0, _multiSelect.isOracleMultiSelectInput)(input) && false === input.isConnected) return false;
    let fieldName = (0, _answer2.isOraclePhoneCountryCodeField)(label)
        || (0, _answer2.isOracleNationalityField)(label)
        || isCountryLabel(label)
        || isTimelineDateFieldName(label)
        || isSalarySelect
        ? label
        : nationalityFieldName || input.getAttribute("name") || input.id || input.getAttribute("id"),
      isAddressSelect = (0, _answer2.isOracleAddressSelectField)(fieldName),
      isEducationSchoolSelect = isSchoolField(fieldName),
      isEducationMajorSelect = isMajorField(fieldName),
      educationSearchFieldType = getEducationSearchFieldType(fieldName),
      isEducationDegreeSelect = isDegreeField(fieldName),
      startedAt = Date.now(),
      isTimelineDate = isTimelineDateField(input, fieldName);
    if (isTimelineDate) return await selectTimelineDateOption(input, value, fieldName);
    let verifyCommittedSelections = async elements => {
        let timeoutId;
        try {
          return await Promise.race([
            Promise.all(elements.map(async element => {
                let response = await (0, _messaging.sendToBackground)({
                  name: "readOracleStaticSelectOptions",
                  body: { id: element.id, name: element.name, readSelection: true }
                });
                return response?.committed === true
              }))
              .then(results => results.every(Boolean)),
            new Promise(resolve => {
              timeoutId = setTimeout(() => resolve(false), 2e3)
            })
          ])
        } catch {
          return false
        } finally {
          undefined !== timeoutId && clearTimeout(timeoutId)
        }
      },
      ownedInputValue = input.value,
      ownsSearch = () => undefined === ownedInputValue || normalizeText(input.value) === normalizeText(ownedInputValue),
      stateSearchContext = "region2" === fieldName ? (0, _usAddressGeography.getOracleUsStateSearchContext)(input, value) : undefined;
    if (stateSearchContext
      && (!await verifyCommittedSelections([stateSearchContext.country]) || !stateSearchContext.current() || !ownsSearch())) return false;
    let isCityOrPostal = "city" === fieldName || "postalCode" === fieldName,
      requireCompositePostal = "postalCode" === fieldName && regularAddressLocation?.requireCompositePostal === true,
      requireExactCounty = "region1" === fieldName && regularAddressLocation?.requireExactCounty === true,
      isDirectorySearch = requireCompositePostal || requireExactCounty,
      isGuardedSearch = !!stateSearchContext || isDirectorySearch,
      addressLocation = independentAddressLocation ?? regularAddressLocation,
      geographyContext = addressLocation && (isCityOrPostal || requireExactCounty)
        ? (0, _usAddressGeography.getOracleUsAddressGeographyContext)(
          input,
          value,
          addressLocation,
          !independentAddressLocation
        )
        : undefined,
      hasParentProof = geographyContext
        && await verifyCommittedSelections([geographyContext.country, geographyContext.state])
        && geographyContext.current()
        && ownsSearch(),
      hasWriteGuard = isDirectorySearch && regularAddressLocation?.canWrite !== undefined,
      isCompositePostalSearch = requireCompositePostal && hasWriteGuard;
    if (hasWriteGuard
      && logOracleFlow("search-address:directory-preflight", {
        county: requireExactCounty,
        hasContext: !!geographyContext,
        parentProof: !!hasParentProof,
        ownsSearch: ownsSearch()
      }),
      (independentAddressLocation && isCityOrPostal || isDirectorySearch) && !hasParentProof
        || geographyContext && (!geographyContext.current() || !ownsSearch()))
      return false;
    let verifiedGeographyContext = hasParentProof ? geographyContext : undefined,
      normalizedName = normalizeFieldKey(input.getAttribute("name"));
    "INPUT" === input.tagName
      && (isProfileItemNameInput(input, "skill")
        ? profileItemKind = "skill"
        : "contentitemid" === normalizedName && (profileItemKind = "language"));
    let profileItemBlock = profileItemKind ? input.closest("apply-flow-block") : null,
      profileItemContent = profileItemBlock ? getEditorContent(input, profileItemBlock) : null,
      profileItemParent = profileItemContent?.parentElement,
      profileItemContainer = profileItemContent?.closest(".profile-item-container"),
      isProfileItemInput = !!profileItemKind
        && !!profileItemBlock
        && !!profileItemContent
        && ("skill" === profileItemKind ? findSkillsBlock() : findLanguagesBlock()) === profileItemBlock
        && findProfileItemNameInput(profileItemBlock, profileItemKind) === input,
      initialId = input.id,
      initialForm = input.form,
      initialParent = input.parentElement,
      isProfileItemCurrent = () => isProfileItemInput
        && input.isConnected
        && input.id === initialId
        && input.form === initialForm
        && input.parentElement === initialParent
        && "combobox" === input.role
        && normalizeFieldKey(input.getAttribute("name")) === normalizedName
        && !input.matches(":disabled")
        && !input.readOnly
        && !input.closest('[aria-disabled="true"], [inert]')
        && profileItemContent?.parentElement === profileItemParent
        && profileItemContent?.closest(".profile-item-container") === profileItemContainer
        && getEditorContent(input, profileItemBlock) === profileItemContent
        && findProfileItemNameInput(profileItemBlock, profileItemKind) === input,
      profileItemDeadline = 0,
      findProfileItemOptionIndex = (optionTexts, expectedValue) => {
        let exactMatches = optionTexts.flatMap((optionText, index) => normalizeText2(optionText) === normalizeText2(expectedValue) ? [index] : []);
        if (exactMatches.length) return 1 === exactMatches.length ? exactMatches[0] : -1;
        let aliasMatches = optionTexts.flatMap((optionText, index) => normalizeProfileItemValue(optionText, profileItemKind) === normalizeProfileItemValue(expectedValue, profileItemKind)
          ? [index]
          : []);
        return 1 === aliasMatches.length ? aliasMatches[0] : -1
      },
      hasGeographyOptions = optionTexts => undefined !== regularAddressLocation
        && isCityOrPostal
        && (0, _usAddressGeography.hasOracleUsAddressGeographyOptions)(fieldName, optionTexts),
      findOptionIndex = (optionTexts, searchValue = value) => isDirectorySearch || independentAddressLocation && verifiedGeographyContext || hasGeographyOptions(optionTexts)
        ? verifiedGeographyContext?.match(optionTexts) ?? -1
        : (0, _answer2.findOracleSelectOptionIndex)(
          verifiedGeographyContext?.searchValue ?? searchValue,
          optionTexts,
          fieldName
        );
    if (educationSearchFieldType) {
      let rawValue = "school" === educationSearchFieldType
          ? educationRawValues.rawSchool
          : educationRawValues.rawMajor || educationRawValues.rawDegree,
        originalAnswer = rawValue || ("school" === educationSearchFieldType ? String(value ?? "") : ""),
        rawFallbackValue = rawValue || "",
        fallbackSource = rawValue ? "raw" : "answer";
      return logOracleFlow("education-client-search:source", {
        fieldType: educationSearchFieldType,
        answerLength: String(value ?? "").trim().length,
        rawSchoolLength: educationRawValues.rawSchool?.trim().length || 0,
        rawMajorLength: educationRawValues.rawMajor?.trim().length || 0,
        rawDegreeLength: educationRawValues.rawDegree?.trim().length || 0,
        originalAnswerSource: rawValue
          ? "major" !== educationSearchFieldType || educationRawValues.rawMajor ? "raw" : "raw-degree"
          : "major" === educationSearchFieldType ? "missing-raw-major-and-degree" : "answer",
        returnEmptyFallbackSource: fallbackSource,
        returnEmptyFallbackValueLength: rawFallbackValue.trim().length
      }),
        await fillEducationClientSearch(
          input,
          educationSearchFieldType,
          originalAnswer,
          rawFallbackValue,
          fallbackSource,
          "School" === label
            && "educationalEstablishment" === input.getAttribute("name")
            && "true" === input.getAttribute("aria-required")
            ? (0, _schoolCatalogAlias.getOracleSchoolCatalogAlias)(educationRawValues.rawSchool)
            : undefined
        )
    }
    let isPhoneCountryCode = (0, _answer2.isOraclePhoneCountryCodeField)(fieldName) && isDialCodeOnly(value);
    if ((isCountryFieldName(fieldName) || isPhoneCountryCode || (0, _multiSelect.isOracleMultiSelectInput)(input))
      && isSelectValueCommitted(input, value, fieldName))
      return logComboboxDebug("already-committed", input, { expectedValue: value }),
        true;
    await openSelectDropdown(input),
      await (0, _delay.delay)(150),
      await (0, _delay.delay)(50),
      logTimelineDateDebug("opened", fieldName, {
        ariaControlsPresent: !!getComboboxListboxId(input),
        ariaExpanded: "true" === input.getAttribute("aria-expanded")
      });
    let isAddressLine1 = isAddressLine1Field(fieldName),
      listboxWaitAttempts = 14;
    isProfileItemInput ? listboxWaitAttempts = 7 : isAddressLine1 && (listboxWaitAttempts = 6);
    let optionXPath = `.//div[@role='row']//div[@role='gridcell']//span[contains(@class,'cx-select__list-item--content')]
      | .//div[@role='row']//div[@role='gridcell'][normalize-space()]
      | .//*[@role='option'][normalize-space()]`,
      retryLimit = isDirectorySearch ? 1 : isAddressLine1 ? 2 : isAddressSelect ? 5 : isEducationDegreeSelect || isEducationMajorSelect ? 2 : 1;
    logComboboxDebug("start", input, {
      expectedValue: value,
      isAddressSelect: isAddressSelect,
      isEducationSchoolSelect: isEducationSchoolSelect,
      isEducationMajorSelect: isEducationMajorSelect,
      isEducationDegreeSelect: isEducationDegreeSelect,
      modalId: getComboboxListboxId(input),
      retryLimit: retryLimit
    });
    let searchOptions = async(searchValue, matchValue = value, isExtendedWait = false) => {
        let stableSnapshot;
        if (verifiedGeographyContext && !verifiedGeographyContext.current()
          || stateSearchContext && !stateSearchContext.current()
          || (verifiedGeographyContext || stateSearchContext) && !ownsSearch())
          return { modalElement: null, optionElements: [], hasNoResults: true };
        let initialListboxId = getComboboxListboxId(input),
          searchesBeforeWait = isAddressLine1;
        searchesBeforeWait
          && (logComboboxDebug(
            "set-search-value:before",
            input,
            { expectedValue: value, searchValue: searchValue }
          ),
            simulateTextInput(input, searchValue),
            verifiedGeographyContext && (ownedInputValue = searchValue),
            logComboboxDebug(
              "set-search-value:after",
              input,
              { expectedValue: value, searchValue: searchValue }
            ));
        let listboxId = getComboboxListboxId(input),
          listboxXPath = `//*[@id="${listboxId}"]`;
        searchesBeforeWait
          && logOracleFlow("address:listbox-after-search", {
            searchValueLength: searchValue.trim().length,
            listboxIdChanged: initialListboxId !== listboxId
          }),
          logComboboxDebug(
            "wait-listbox:start",
            input,
            { expectedValue: value, searchValue: searchValue, modalId: listboxId }
          );
        let waitStartedAt = Date.now(),
          listbox = await waitForXPathNode(listboxXPath, 500, listboxWaitAttempts);
        if (!listbox
          && isProfileItemInput
          && isProfileItemCurrent()
          && (await openSelectDropdown(input),
            listbox = await waitForXPathNode(listboxXPath, 100, 20)),
          isProfileItemInput && !isProfileItemCurrent())
          return { modalElement: null, optionElements: [], hasNoResults: false };
        if (logOracleFlow("select:modal-wait", {
          name: fieldName,
          searchValue: searchValue,
          found: !!listbox,
          ms: Date.now() - waitStartedAt
        }),
          searchesBeforeWait
            && logOracleFlow("address:listbox-wait", {
              searchValueLength: searchValue.trim().length,
              listboxIdChanged: initialListboxId !== listboxId,
              found: !!listbox,
              ms: Date.now() - waitStartedAt
            }),
          !listbox)
          return logComboboxDebug(
            "wait-listbox:missing",
            input,
            { expectedValue: value, searchValue: searchValue, modalId: listboxId }
          ),
            { modalElement: null, optionElements: [], hasNoResults: isProfileItemInput };
        if ((verifiedGeographyContext || stateSearchContext)
          && (!ownsSearch()
            || verifiedGeographyContext && !verifiedGeographyContext.current()
            || stateSearchContext && !stateSearchContext.current()))
          return { modalElement: null, optionElements: [], hasNoResults: true };
        isProfileItemInput && (profileItemDeadline = Date.now() + 4e3);
        let readOptionElements = () => dedupeOptionElements((0, _xpath.getOrderedNodes)(optionXPath, listbox)),
          initialOptionTexts = isGuardedSearch
            ? new Map(readOptionElements()
              .filter(element => !isNoResultsOption(element))
              .map(element => [element, element.textContent]))
            : undefined,
          isStaleOption = element => initialOptionTexts?.get(element) === element.textContent,
          searchStartedAt = Date.now();
        searchesBeforeWait
          || isSalarySelect
          || (logComboboxDebug(
            "set-search-value:before",
            input,
            { expectedValue: value, searchValue: searchValue }
          ),
            simulateTextInput(input, searchValue),
            (verifiedGeographyContext || stateSearchContext) && (ownedInputValue = searchValue),
            logComboboxDebug(
              "set-search-value:after",
              input,
              { expectedValue: value, searchValue: searchValue }
            ));
        let isCountry = isCountryFieldName(fieldName),
          isDegreeOrMajor = isEducationDegreeSelect || isEducationMajorSelect,
          maxReads = 2,
          firstReadDelay = 250,
          readDelay = 150;
        isCountry
          ? (maxReads = 14, firstReadDelay = 300, readDelay = 250)
          : isDegreeOrMajor ? (maxReads = 8, readDelay = 250) : isAddressSelect && (maxReads = 8),
          isProfileItemInput && (maxReads = 40, firstReadDelay = 100, readDelay = 100),
          isExtendedWait && (maxReads = 30, firstReadDelay = 100, readDelay = 100);
        let resultOptions = [], hasNoResults = false;
        for (let readIndex = 0; readIndex < maxReads; readIndex++) {
          if (isProfileItemInput && !isProfileItemCurrent()
            || readIndex > 0
              && (await (0, _delay.delay)(1 === readIndex ? firstReadDelay : readDelay),
                isProfileItemInput && !isProfileItemCurrent()))
            return { modalElement: null, optionElements: [], hasNoResults: false };
          if (stateSearchContext && (!stateSearchContext.current() || !ownsSearch())
            || isGuardedSearch && (!listbox.isConnected || listbox.id !== getComboboxListboxId(input))
            || verifiedGeographyContext && (!verifiedGeographyContext.current() || !ownsSearch()))
            return { modalElement: null, optionElements: [], hasNoResults: true };
          let rawOptionElements = readOptionElements();
          if ((resultOptions = rawOptionElements.filter(element => !isNoResultsOption(element))).length > 0
            && resultOptions.length === initialOptionTexts?.size
            && resultOptions.every(isStaleOption)) {
            resultOptions = [], stableSnapshot = undefined;
            continue
          }
          hasNoResults = 0 === resultOptions.length && (rawOptionElements.some(isNoResultsOption) || listboxShowsNoResults(listbox));
          let resultTexts = getOptionTexts(resultOptions);
          if (isCompositePostalSearch) {
            let allMatchPostal = resultTexts.length > 0
              && resultTexts.every(optionText => {
                let postalPart = optionText.normalize("NFKC").split(",", 1)[0].trim();
                return postalPart === searchValue
                  || /^\d{5}$/.test(searchValue) && postalPart.startsWith(`${searchValue}-`) && /^\d{5}-\d{4}$/.test(postalPart)
              });
            if (!allMatchPostal) {
              stableSnapshot = undefined;
              continue
            }
            let now = Date.now(), signature = JSON.stringify(resultTexts);
            if (stableSnapshot?.signature !== signature && (stableSnapshot = { signature: signature, since: now }),
              now - searchStartedAt < 750 || now - stableSnapshot.since < 300 || "true" !== input.getAttribute("aria-expanded"))
              continue;
            return { modalElement: listbox, optionElements: resultOptions, hasNoResults: false }
          }
          let resultMatchIndex = -1;
          if (resultMatchIndex = isProfileItemInput ? findProfileItemOptionIndex(resultTexts, matchValue) : findOptionIndex(resultTexts, matchValue),
            logComboboxDebug("read-options", input, {
              expectedValue: value,
              searchValue: searchValue,
              readIndex: readIndex,
              optionCount: resultTexts.length,
              optionTexts: resultTexts.slice(0, 12),
              matchedIndex: resultMatchIndex
            }),
            -1 !== resultMatchIndex || hasNoResults && !isProfileItemInput && !isExtendedWait)
            return {
              modalElement: listbox,
              optionElements: resultOptions,
              hasNoResults: hasNoResults
            };
          if (isProfileItemInput && Date.now() >= profileItemDeadline) return { modalElement: listbox, optionElements: [], hasNoResults: true }
        }
        return isCompositePostalSearch
          ? { modalElement: listbox, optionElements: [], hasNoResults: hasNoResults }
          : isProfileItemInput
            ? { modalElement: listbox, optionElements: [], hasNoResults: true }
            : isCompositePostalSearch
              ? { modalElement: listbox, optionElements: [], hasNoResults: hasNoResults }
              : {
                modalElement: listbox,
                optionElements: resultOptions,
                hasNoResults: hasNoResults
              }
      },
      isSelectableOption = (option, listbox) => isElementVisible(option)
        && listbox.contains(option)
        && !option.closest('[aria-disabled="true"], [disabled], [inert]');
    if (stateSearchContext) {
      let{
          code: stateCode,
          country: countryInput,
          current: isContextCurrent,
          matchesCurrentValue: matchesCurrentValue
        } = stateSearchContext,
        stateName = _constants.STATE_MAP[stateCode],
        isStillCurrent = () => isContextCurrent() && ownsSearch();
      for (let searchTerm of [stateCode, stateName]) {
        let{ modalElement: stateListbox, optionElements: stateOptionElements } = await searchOptions(searchTerm, value, true);
        if (!stateListbox || !isStillCurrent()) return false;
        let matchingOptions = stateOptionElements.filter(option => (0, _answer2.getOracleStateSearchCode)("region2", getOptionTexts([option])[0]) === stateCode);
        if (matchingOptions.length > 1) break;
        if (0 === matchingOptions.length) continue;
        if (!isSelectableOption(matchingOptions[0], stateListbox)) return false;
        await activateOption(matchingOptions[0]);
        let isStateCommitted = () => isContextCurrent()
          && matchesCurrentValue()
          && "false" === input.getAttribute("aria-expanded")
          && !isSelectInvalid(input)
          && input.checkValidity();
        return await (0, _delay.delay)(800),
          isStateCommitted() && await verifyCommittedSelections([countryInput, input]) && isStateCommitted()
      }
      return isStillCurrent() && await dismissDropdown(input), false
    }
    for (let attempt = 0; attempt < retryLimit; attempt++) {
      logOracleFlow("select:attempt", {
        name: fieldName,
        attempt: attempt,
        retryLimit: retryLimit,
        elapsedMs: Date.now() - startedAt
      }),
        logComboboxDebug(
          "attempt:start",
          input,
          { expectedValue: value, attempt: attempt, retryLimit: retryLimit }
        ),
        attempt > 0
          && (await (0, _delay.delay)(600 + 300 * attempt),
            logComboboxDebug("attempt:reopen-before", input, { expectedValue: value, attempt: attempt }),
            await openSelectDropdown(input),
            await (0, _delay.delay)(150),
            logComboboxDebug("attempt:reopen-after", input, { expectedValue: value, attempt: attempt }));
      let searchResult = await searchOptions(
        verifiedGeographyContext?.searchValue ?? value,
        value,
        !!verifiedGeographyContext
      );
      if (isProfileItemInput && !isProfileItemCurrent()
        || isDirectorySearch && (!verifiedGeographyContext?.current() || !ownsSearch())) return false;
      let optionElements = searchResult.optionElements,
        optionTexts = getOptionTexts(optionElements),
        matchedIndex = isProfileItemInput ? findProfileItemOptionIndex(optionTexts, value) : findOptionIndex(optionTexts);
      if (hasWriteGuard
        && logOracleFlow("search-address:directory-options", {
          county: requireExactCounty,
          hasListbox: !!searchResult.modalElement,
          noResults: searchResult.hasNoResults,
          optionCount: optionTexts.length,
          uniqueMatch: -1 !== matchedIndex
        }),
        isProfileItemInput
          && "skill" === profileItemKind
          && -1 === matchedIndex
          && "sql alchemy" === normalizeProfileItemValue(value, "skill")) {
        if (searchResult = await searchOptions("SQL", value),
          !isProfileItemCurrent()) return false;
        matchedIndex = findProfileItemOptionIndex(
          optionTexts = getOptionTexts(optionElements = searchResult.optionElements),
          value
        )
      }
      let postalPrefix = requireCompositePostal ? null : getPostalCodeSearchPrefix(fieldName, value);
      if (-1 === matchedIndex
        && postalPrefix
        && (logOracleFlow("postal-prefix-search:start", {
          name: fieldName,
          attempt: attempt,
          expectedLength: value.length,
          prefixLength: postalPrefix.length,
          priorNoResults: searchResult.hasNoResults
        }),
          matchedIndex = findOptionIndex(optionTexts = getOptionTexts(optionElements = (searchResult = await searchOptions(postalPrefix, value)).optionElements)),
          logOracleFlow("postal-prefix-search:done", {
            name: fieldName,
            attempt: attempt,
            optionCount: optionTexts.length,
            matched: matchedIndex,
            noResults: searchResult.hasNoResults
          })),
        searchResult.hasNoResults)
        return logComboboxDebug("no-results:close", input, { expectedValue: value, attempt: attempt }),
          isSalarySelect
            ? await closeOpenListbox()
            : (!isDirectorySearch || verifiedGeographyContext?.current() && ownsSearch()) && await dismissDropdown(input),
          false;
      if (0 === optionElements.length
        && !input.value?.trim()
        && !isSalarySelect
        && !isDirectorySearch
        && !isAddressLine1Field(fieldName)) {
        let fallbackValue = isCountryFieldName(fieldName) ? value : value.substring(0, Math.ceil(value.length / 2));
        logComboboxDebug(
          "fallback-search:start",
          input,
          { expectedValue: value, attempt: attempt, fallbackValue: fallbackValue }
        ),
          simulateTextInput(input, fallbackValue),
          await (0, _delay.delay)(1100),
          matchedIndex = findOptionIndex(optionTexts = getOptionTexts(optionElements = (searchResult = await searchOptions(fallbackValue)).optionElements))
      }
      if (logOracleFlow("select:options", {
        name: fieldName,
        attempt: attempt,
        optionCount: optionTexts.length,
        matched: matchedIndex,
        elapsedMs: Date.now() - startedAt
      }),
        logComboboxDebug("match-options", input, {
          expectedValue: value,
          attempt: attempt,
          matchedIndex: matchedIndex,
          optionCount: optionTexts.length,
          optionTexts: optionTexts.slice(0, 12)
        }),
        isSalarySelect && -1 === matchedIndex)
        return await closeOpenListbox(), false;
      if (-1 === matchedIndex
        && isAddressLine1Field(fieldName)
        && 1 === optionTexts.length
        && logComboboxDebug("address-line:sole-option", input, {
          expectedValue: value,
          attempt: attempt,
          optionText: optionTexts[matchedIndex = 0]
        }),
        -1 === matchedIndex && isCountryFieldName(fieldName) && searchResult.modalElement) {
        let alternateMatch = await searchCountryByScrolling({
          element: input,
          expectedValue: value,
          fieldName: fieldName,
          modalElement: searchResult.modalElement,
          optionXPath: optionXPath
        });
        alternateMatch && (optionElements = alternateMatch.optionElements,
          matchedIndex = alternateMatch.matchedIndex)
      }
      if (-1 !== matchedIndex) {
        let optionText = getOptionTexts(optionElements)[matchedIndex],
          requiresGeographyProof = verifiedGeographyContext && (independentAddressLocation || hasGeographyOptions([optionText])),
          commitValue = ((0, _answer2.isOraclePhoneCountryCodeField)(fieldName) || isAddressLine1Field(fieldName)) && optionText
            ? optionText
            : value;
        if (logComboboxDebug("select-option:before", input, {
          expectedValue: value,
          attempt: attempt,
          matchedIndex: matchedIndex,
          optionText: optionText
        }),
          isProfileItemInput && !isProfileItemCurrent()
            || verifiedGeographyContext && (!verifiedGeographyContext.current() || !ownsSearch()))
          return false;
        if (isDirectorySearch
          && (!searchResult.modalElement || !isSelectableOption(optionElements[matchedIndex], searchResult.modalElement)))
          return hasWriteGuard && logOracleFlow("search-address:directory-rejected", { county: requireExactCounty }),
            false;
        if (await activateOption(optionElements[matchedIndex]),
          isDirectorySearch && verifiedGeographyContext) {
          let isGeographyCommitted = () => verifiedGeographyContext.current()
            && verifiedGeographyContext.matchesCurrentValue()
            && "false" === input.getAttribute("aria-expanded")
            && !isSelectInvalid(input)
            && input.checkValidity();
          await (0, _delay.delay)(800);
          let isDirectoryCommitted = isGeographyCommitted() && await verifyCommittedSelections([input]) && isGeographyCommitted();
          return hasWriteGuard
            && logOracleFlow(
              "search-address:directory-proof",
              { county: requireExactCounty, committed: isDirectoryCommitted }
            ),
            isDirectoryCommitted
        }
        if (isProfileItemInput) {
          let stableSince;
          if (!isProfileItemCurrent()) return false;
          input.blur();
          let isProfileItemCommitted = () => isProfileItemCurrent()
              && isElementRendered(input)
              && normalizeProfileItemValue(input.value, profileItemKind) === normalizeProfileItemValue(value, profileItemKind)
              && "true" !== input.getAttribute("aria-expanded")
              && !isSelectInvalid(input)
              && input.checkValidity()
              && !hasVisibleValidation(profileItemBlock),
            settled = await (0, _observer.waitForCondition)(
              () => !isProfileItemCurrent()
                || (isProfileItemCommitted() ? (stableSince ??= Date.now(), Date.now() - stableSince >= 600) : (stableSince = undefined, false)),
              { timeout: 4e3, interval: 50, observeTarget: profileItemBlock }
            );
          return settled
            && isProfileItemCurrent()
            && isProfileItemCommitted()
            && undefined !== stableSince
            && Date.now() - stableSince >= 600
        }
        logComboboxDebug("select-option:after", input, {
          expectedValue: value,
          attempt: attempt,
          matchedIndex: matchedIndex,
          optionText: optionText
        });
        let committed = await waitForSelectCommit(input, commitValue, fieldName);
        if (!committed && (requiresGeographyProof || isAddressLine1Field(fieldName))) return false;
        if (logComboboxDebug(
          "commit-check:after-click",
          input,
          { expectedValue: value, attempt: attempt, committed: committed }
        ),
          !committed
            && isCountryFieldName(fieldName)
            && (committed = await tryAlternateClickTargets({
              optionElement: optionElements[matchedIndex],
              inputElement: input,
              expectedValue: commitValue,
              fieldName: fieldName,
              attempt: attempt
            }),
              logComboboxDebug(
                "commit-check:after-alternate-targets",
                input,
                { expectedValue: value, attempt: attempt, committed: committed }
              )),
          !committed
            && isCountryFieldName(fieldName)
            && (logComboboxDebug(
              "keyboard-confirm-current:before",
              input,
              { expectedValue: value, attempt: attempt }
            ),
              await selectViaKeyboard(input, "confirm-current"),
              logComboboxDebug(
                "keyboard-confirm-current:after",
                input,
                { expectedValue: value, attempt: attempt }
              ),
              committed = await waitForSelectCommit(input, commitValue, fieldName),
              logComboboxDebug(
                "commit-check:after-confirm-current",
                input,
                { expectedValue: value, attempt: attempt, committed: committed }
              )),
          committed
            || isSalarySelect
            || (0, _answer2.isOracleNationalityField)(fieldName)
            || (logComboboxDebug("keyboard-select:before", input, { expectedValue: value, attempt: attempt }),
              await selectViaKeyboard(input),
              logComboboxDebug("keyboard-select:after", input, { expectedValue: value, attempt: attempt }),
              committed = await waitForSelectCommit(input, commitValue, fieldName),
              logComboboxDebug(
                "commit-check:after-keyboard-select",
                input,
                { expectedValue: value, attempt: attempt, committed: committed }
              )),
          committed
            && isEducationMajorSelect
            && (await (0, _delay.delay)(350),
              committed = isSelectValueCommitted(input, value, fieldName),
              logComboboxDebug(
                "commit-check:major-stable",
                input,
                { expectedValue: value, attempt: attempt, committed: committed }
              )),
          !committed) {
          if (logComboboxDebug("attempt:not-committed", input, { expectedValue: value, attempt: attempt }),
            isSalarySelect) return await closeOpenListbox(), false;
          continue
        }
        if (isCountryFieldName(fieldName)) logComboboxDebug(
          "close-committed:skipped-country",
          input,
          { expectedValue: value, attempt: attempt }
        );
        else {
          if (isSalarySelect) return true;
          isEducationMajorSelect
            ? logComboboxDebug(
              "close-committed:skipped-major",
              input,
              { expectedValue: value, attempt: attempt }
            )
            : (0, _multiSelect.isOracleMultiSelectInput)(input)
              ? await clickCloseDropdownButton(input)
              : (logComboboxDebug("close-committed:before", input, { expectedValue: value, attempt: attempt }),
                await dispatchChangeAndClose(input),
                logComboboxDebug("close-committed:after", input, { expectedValue: value, attempt: attempt }))
        }
        if (isAddressSelect
          && (await (0, _delay.delay)(isCountryFieldName(fieldName) ? 1200 : 800),
            logComboboxDebug(
              "address-dependent-delay:after",
              input,
              { expectedValue: value, attempt: attempt }
            )),
          isCountryFieldName(fieldName)
            && isSelectValueCommitted(input, commitValue, fieldName)
            && (logComboboxDebug(
              "country-close-after-dependent:before",
              input,
              { expectedValue: value, attempt: attempt }
            ),
              await clickCloseDropdownButton(input),
              logComboboxDebug(
                "country-close-after-dependent:after",
                input,
                { expectedValue: value, attempt: attempt }
              )),
          isSelectValueCommitted(input, commitValue, fieldName)) {
          if (requiresGeographyProof
            && verifiedGeographyContext
            && (!verifiedGeographyContext.current()
              || !verifiedGeographyContext.matchesCurrentValue()
              || !await verifyCommittedSelections([input])
              || !verifiedGeographyContext.current()
              || !verifiedGeographyContext.matchesCurrentValue()))
            return false;
          return logComboboxDebug("success", input, { expectedValue: value, attempt: attempt }),
            true
        }
        logComboboxDebug("post-close:not-committed", input, { expectedValue: value, attempt: attempt })
      }
    }
    return isDirectorySearch && verifiedGeographyContext?.current() && ownsSearch()
      ? await dismissDropdown(input)
      : logComboboxDebug("failed:no-cleanup", input, { expectedValue: value }),
      false
  }
  let dropdownButton = (0, _xpath.getFirstOrderedNode)(
    "./ancestor::div[contains(@class, 'input-field-container__left')]/following-sibling::div[contains(@class, 'input-field-container__right')]//button[contains(@class, 'icon-dropdown-arrow icon-dropdown-arrow__open')]",
    input
  );
  return dropdownButton
    ? ((0, _dom.triggerEvents)(dropdownButton, ["click", "mousedown", "mouseup"]),
      await (0, _delay.delay)(200),
      true)
    : (input.blur(), false)
}
function getPostalCodeSearchPrefix(fieldName, value) {
  let normalizedName = String(fieldName ?? "").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  if (!new Set(["postalcode", "zipcode", "zip"]).has(normalizedName)) return null;
  let alphanumericValue = value.replace(/[^a-zA-Z0-9]/g, "");
  return alphanumericValue.length <= 3 ? null : alphanumericValue.slice(0, 3)
}
function simulateTextInput(input, text) {
  setNativeInputValue(input, text);
  let inputEvent = "function" == typeof InputEvent
    ? new InputEvent("input", { bubbles: true, cancelable: true, data: text, inputType: "insertText" })
    : new Event("input", { bubbles: true, cancelable: true });
  input.dispatchEvent(inputEvent)
}
function getComboboxListboxId(input) {
  let ariaControls = input.getAttribute("aria-controls")?.trim();
  if (ariaControls) return ariaControls;
  let toggleButton = "undefined" != typeof document && "function" == typeof document.getElementById && input.id
      ? document.getElementById(`${input.id}-toggle-button`)
      : null,
    toggleAriaControls = toggleButton?.getAttribute("aria-controls")?.trim();
  return toggleAriaControls || `${input.id}-listbox`
}
let COMBOBOX_OPTION_XPATH = `.//div[@role='row']//div[@role='gridcell']//span[contains(@class,'cx-select__list-item--content')]
  | .//div[@role='row']//div[@role='gridcell'][normalize-space()]
  | .//*[@role='option'][normalize-space()]`;
function getComboboxToggleButton(input) {
  return "undefined" != typeof document && "function" == typeof document.getElementById && input.id
    ? document.getElementById(`${input.id}-toggle-button`)
    : null
}
function getControlledListboxes(input) {
  if ("undefined" == typeof document || "function" != typeof document.getElementById) return [];
  let toggleButton = getComboboxToggleButton(input),
    listboxIds = [input.getAttribute("aria-controls")?.trim(), toggleButton?.getAttribute("aria-controls")?.trim()].filter((id, index, ids) => !!id && ids.indexOf(id) === index);
  return listboxIds.flatMap(listboxId => {
    let listbox = document.getElementById(listboxId);
    return listbox ? [listbox] : []
  })
}
function getVisibleControlledListboxes(input) {
  return getControlledListboxes(input).filter(isElementVisible)
}
function hasVisibleListbox(input) {
  return getVisibleControlledListboxes(input).length > 0
}
function isComboboxExpanded(input) {
  return "true" === input.getAttribute("aria-expanded")
    || getComboboxToggleButton(input)?.getAttribute("aria-expanded") === "true"
}
function readComboboxOptions(input, expectedValue, fieldName, isOptionMatch = (expected, optionText) => normalizeText(expected) === normalizeText(optionText)) {
  let listboxes = getVisibleControlledListboxes(input);
  if (1 !== listboxes.length)
    return {
      listbox: null,
      optionElements: [],
      matchedIndex: -1,
      hasNoResults: false,
      ambiguous: listboxes.length > 1
    };
  let listbox = listboxes[0],
    candidateNodes = dedupeOptionElements((0, _xpath.getOrderedNodes)(COMBOBOX_OPTION_XPATH, listbox)),
    optionElements = candidateNodes.filter(node => !isNoResultsOption(node) && isElementVisible(node)),
    optionTexts = getOptionTexts(optionElements),
    matchedIndexes = optionTexts.flatMap((text, optionIndex) => text && isOptionMatch(expectedValue, text) ? [optionIndex] : []),
    hasSingleMatch = 1 === matchedIndexes.length,
    confirmedIndex = hasSingleMatch
      ? (0, _answer2.findOracleSelectOptionIndex)(
        expectedValue,
        [optionTexts[matchedIndexes[0]]],
        fieldName
      )
      : -1;
  return {
    listbox: listbox,
    optionElements: optionElements,
    matchedIndex: -1 === confirmedIndex ? -1 : matchedIndexes[0],
    hasNoResults: 0 === optionElements.length && (candidateNodes.some(isNoResultsOption) || listboxShowsNoResults(listbox)),
    ambiguous: matchedIndexes.length > 1
  }
}
async function fillOracleProtectedStreet(input, streetAddress, isStillCurrent, fallbackSearchText, readCommit = _fieldProgress.readOracleSelectCommit) {
  let selectedOption;
  if (!isStillCurrent() || input.value.trim()) return false;
  let searchTexts = new Set([streetAddress, fallbackSearchText].map(searchValue => searchValue.trim()).filter(Boolean)),
    matchesStreet = (expected, candidate) => (0, _addressOperation.normalizeOracleStreetAddress)(expected) === (0, _addressOperation.normalizeOracleStreetAddress)(candidate)
      || (0, _answer2.matchesOracleResolvedAddress)(expected, candidate),
    readStreetOptions = () => readComboboxOptions(input, streetAddress, "addressLine1", matchesStreet);
  for (let searchText of searchTexts) {
    if (!isStillCurrent()
      || input.value.trim()
      || (await openSelectDropdown(input),
        await (0, _delay.delay)(200),
        !isStillCurrent() || input.value.trim()))
      return false;
    let isPrimarySearch = searchText === streetAddress.trim(),
      initialOptions = readStreetOptions(),
      initialSoleOptionText = 1 === initialOptions.optionElements.length ? initialOptions.optionElements[0].textContent?.trim() : undefined,
      readSelectableOption = () => {
        let currentOptions = readStreetOptions(),
          isBusy = currentOptions.listbox?.getAttribute("aria-busy") === "true",
          hasNewSoleOption = 1 === currentOptions.optionElements.length
            && (currentOptions.listbox !== initialOptions.listbox
              || currentOptions.optionElements[0].textContent?.trim() !== initialSoleOptionText),
          targetIndex = isPrimarySearch && hasNewSoleOption ? 0 : currentOptions.matchedIndex;
        return {
          options: currentOptions,
          busy: isBusy,
          option: isBusy ? undefined : currentOptions.optionElements[targetIndex]
        }
      };
    if (simulateTextInput(input, searchText),
      await (0, _observer.waitForCondition)(
        () => !isStillCurrent() || !!readSelectableOption().option,
        { timeout: 4500, interval: 100, observeTarget: input.ownerDocument.body }
      ),
      !isStillCurrent() || normalizeText(input.value) !== normalizeText(searchText))
      return false;
    let{ options: optionState, busy: busy, option: readyOption } = readSelectableOption();
    if (logOracleFlow("protected-street:options", {
      optionCount: optionState.optionElements.length,
      matched: optionState.matchedIndex >= 0,
      hasListbox: !!optionState.listbox,
      hasNoResults: optionState.hasNoResults,
      ambiguous: optionState.ambiguous,
      busy: busy,
      readyToSelect: !!readyOption
    }),
      readyOption) {
      selectedOption = readyOption;
      break
    }
    simulateTextInput(input, ""), input.blur();
    let menuClosed = await (0, _observer.waitForCondition)(
      () => !hasVisibleListbox(input),
      { timeout: 1e3, interval: 100, observeTarget: input.ownerDocument.body }
    );
    if (!menuClosed) return false
  }
  if (!selectedOption) return false;
  let selectedText = selectedOption.textContent?.trim() ?? "";
  if (await activateOption(selectedOption), !isStillCurrent()) return false;
  input.blur();
  let normalizedExpected = (0, _addressOperation.normalizeOracleStreetAddress)(streetAddress),
    normalizedSelected = (0, _addressOperation.normalizeOracleStreetAddress)(selectedText),
    selectedStreetLine = normalizedSelected.split(",")[0],
    isReadbackMatched = () => {
      let normalizedValue = (0, _addressOperation.normalizeOracleStreetAddress)(input.value);
      return !!normalizedValue
        && (normalizedValue === normalizedSelected
          || normalizedValue === selectedStreetLine
          || normalizedValue === normalizedExpected.split(",")[0]
          || matchesStreet(streetAddress, input.value))
        && !isComboboxExpanded(input)
        && !hasVisibleListbox(input)
        && !isSelectInvalid(input)
        && input.checkValidity()
    },
    readbackMatched = await (0, _observer.waitForCondition)(
      () => !isStillCurrent() || isReadbackMatched(),
      { timeout: 2500, interval: 100, observeTarget: input.ownerDocument.body }
    );
  if (!readbackMatched) return logOracleFlow("protected-street:readback", { matched: false }),
    false;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (!isStillCurrent() || !isReadbackMatched()) return false;
    let valueBeforeCommit = input.value;
    if (await readCommit(input) === true) {
      let isCommitted = isStillCurrent() && input.value === valueBeforeCommit && isReadbackMatched();
      return logOracleFlow("protected-street:readback", { matched: true, committed: isCommitted }),
        isCommitted
    }
    attempt < 2 && await (0, _delay.delay)(150)
  }
  return logOracleFlow("protected-street:readback", { matched: true, committed: false }),
    false
}
function openComboboxMenu(input) {
  if (input.focus(),
    isComboboxExpanded(input) || hasVisibleListbox(input)) return;
  let toggleButton = getComboboxToggleButton(input);
  if (toggleButton) {
    let isOpen = () => isComboboxExpanded(input) || hasVisibleListbox(input);
    for (let eventType of [
      "pointerover", "mouseover", "pointerenter", "mouseenter", "pointerdown", "mousedown", "pointerup",
      "mouseup"
    ])
      if (dispatchPointerEvent(toggleButton, eventType), isOpen()) return;
    toggleButton.click?.();
    return
  }
  input.click()
}
function clickOptionElement(optionElement) {
  let clickTarget = getOptionClickTargets(optionElement)[0];
  return !!(clickTarget && isElementVisible(clickTarget))
    && (clickTarget.scrollIntoView?.({ block: "nearest", inline: "nearest" }),
      clickTarget.click?.(),
      true)
}
async function selectTimelineDateOption(input, expectedValue, fieldName, resolveInput = () => false === input.isConnected ? null : input) {
  let initialInput = resolveInput();
  if (!initialInput) return false;
  openComboboxMenu(initialInput);
  let observeTarget = "undefined" != typeof document ? document.body : undefined,
    waitForMatchingOption = () => (0, _observer.waitForCondition)(
      () => {
        let currentInput = resolveInput();
        if (!currentInput) return false;
        let currentOptions = readComboboxOptions(currentInput, expectedValue, fieldName);
        return -1 !== currentOptions.matchedIndex
      },
      {
        timeout: 4e3,
        interval: 150,
        observeTarget: observeTarget,
        onDiagnostic: diagnostic => logTimelineDateDebug("options-wait", fieldName, diagnostic)
      }
    ),
    hasMatch = await waitForMatchingOption();
  if (hasMatch
    || resolveInput() !== initialInput
    || false === initialInput.isConnected
    || initialInput.disabled
    || isComboboxExpanded(initialInput)
    || hasVisibleListbox(initialInput)
    || (logTimelineDateDebug("reopen-closed-menu", fieldName),
      openComboboxMenu(initialInput),
      hasMatch = await waitForMatchingOption()),
    !hasMatch)
    return false;
  let liveInput = resolveInput();
  if (!liveInput) return false;
  let optionState = readComboboxOptions(liveInput, expectedValue, fieldName);
  if (optionState.hasNoResults || -1 === optionState.matchedIndex) return false;
  let matchedOption = optionState.optionElements[optionState.matchedIndex];
  return !!(matchedOption && clickOptionElement(matchedOption))
    && await (0, _observer.waitForCondition)(() => {
      let latestInput = resolveInput();
      return !!latestInput && isSelectValueCommitted(latestInput, expectedValue, fieldName)
    }, {
      timeout: 4e3,
      interval: 150,
      observeTarget: observeTarget,
      onDiagnostic: commitDiagnostic => logTimelineDateDebug("commit-wait", fieldName, commitDiagnostic)
    })
}
async function openSelectDropdown(input) {
  input.focus();
  let toggleButton = "undefined" != typeof document && "function" == typeof document.getElementById && input.id
    ? document.getElementById(`${input.id}-toggle-button`)
    : null;
  if (toggleButton) {
    let isExpanded = "true" === input.getAttribute("aria-expanded") || "true" === toggleButton.getAttribute("aria-expanded");
    if (!isExpanded) {
      input.dispatchEvent(createKeyboardEvent("keydown", "ArrowDown")),
        input.dispatchEvent(createKeyboardEvent("keyup", "ArrowDown")),
        await (0, _delay.delay)(100);
      let isOpened = "true" === input.getAttribute("aria-expanded")
        || "true" === toggleButton.getAttribute("aria-expanded")
        || !!document.getElementById(getComboboxListboxId(input));
      isOpened || openViaToggleButton(input, toggleButton)
    }
    return
  }
  input.click()
}
function openViaToggleButton(input, toggleButton) {
  let isOpen = () => "true" === input.getAttribute("aria-expanded")
    || "true" === toggleButton.getAttribute("aria-expanded")
    || !!("undefined" != typeof document
      && "function" == typeof document.getElementById
      && input.id
      && document.getElementById(getComboboxListboxId(input)));
  for (let eventType of [
    "pointerover", "mouseover", "pointerenter", "mouseenter", "pointerdown", "mousedown", "pointerup",
    "mouseup"
  ])
    if (dispatchPointerEvent(toggleButton, eventType), isOpen()) return;
  toggleButton.click?.()
}
function setNativeInputValue(input, value) {
  let prototype = Object.getPrototypeOf(input),
    valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  valueSetter ? valueSetter.call(input, value) : input.value = value
}
function createKeyboardEvent(eventType, key) {
  return "function" == typeof KeyboardEvent
    ? new KeyboardEvent(eventType, { key: key, code: key, bubbles: true, cancelable: true })
    : new Event(eventType, { bubbles: true, cancelable: true })
}
async function dismissDropdown(input) {
  input.dispatchEvent(createKeyboardEvent("keydown", "Escape")),
    input.dispatchEvent(createKeyboardEvent("keyup", "Escape")),
    input.blur(),
    "undefined" != typeof document
      && document.body
      && (0, _dom.triggerEvents)(document.body, ["mousedown", "mouseup", "click"]),
    await (0, _delay.delay)(50)
}
async function dispatchChangeAndClose(input) {
  if ("false" === input.getAttribute("aria-expanded")) {
    await (0, _delay.delay)(50);
    return
  }
  input.dispatchEvent(new Event("change", { bubbles: true })),
    await dismissDropdown(input)
}
async function clickCloseDropdownButton(input) {
  let closeButton = (0, _multiSelect.isOracleMultiSelectInput)(input)
    ? Array.from(_multiSelect.getOracleMultiSelectContainer(input)?.querySelectorAll("button") ?? [])
      .find(button => button.id === `${input.id}-toggle-button`
        && (button.getAttribute("aria-label") || "").toLowerCase().startsWith("close the drop-down list"))
    : findDropdownToggleButton(input, "close");
  if (!closeButton) {
    await (0, _delay.delay)(100);
    return
  }
  pressButton(closeButton), await (0, _delay.delay)(200)
}
function findDropdownToggleButton(input, action) {
  let labelPrefix = "close" === action ? "close the drop-down list" : "open the drop-down list",
    ancestor = input.parentElement;
  for (let depth = 0; ancestor && depth < 8; depth++) {
    let buttons = "function" == typeof ancestor.querySelectorAll ? Array.from(ancestor.querySelectorAll("button")) : [],
      matchedButton = buttons.find(button => {
        let label = button.getAttribute("aria-label") || button.getAttribute("title") || button.textContent || "";
        return label.trim().toLowerCase().startsWith(labelPrefix)
      });
    if (matchedButton) return matchedButton;
    ancestor = ancestor.parentElement
  }
  return null
}
function pressButton(button) {
  for (let eventType of [
    "pointerover", "mouseover", "pointerenter", "mouseenter", "pointerdown", "mousedown", "pointerup",
    "mouseup"
  ])
    dispatchPointerEvent(button, eventType);
  button.click?.()
}
async function activateOption(optionElement) {
  let clickTarget = getOptionClickTargets(optionElement)[0];
  clickTarget
    && (clickTarget.scrollIntoView?.({ block: "nearest", inline: "nearest" }),
      clickTarget.click?.(),
      await (0, _delay.delay)(200))
}
async function tryAlternateClickTargets({
  optionElement: optionElement,
  inputElement: inputElement,
  expectedValue: expectedValue,
  fieldName: fieldName,
  attempt: attempt
}) {
  let clickTargets = getOptionClickTargets(optionElement);
  for (let targetIndex = 1; targetIndex < clickTargets.length; targetIndex++) {
    let target = clickTargets[targetIndex];
    logComboboxDebug("alternate-target:before", inputElement, {
      expectedValue: expectedValue,
      attempt: attempt,
      targetIndex: targetIndex,
      targetText: target.textContent?.trim()
    }),
      clickAlternateTarget(target),
      await (0, _delay.delay)(250);
    let committed = await waitForSelectCommit(inputElement, expectedValue, fieldName);
    if (logComboboxDebug("alternate-target:after", inputElement, {
      expectedValue: expectedValue,
      attempt: attempt,
      targetIndex: targetIndex,
      committed: committed
    }),
      committed)
      return true
  }
  return false
}
function getOptionClickTargets(optionElement) {
  let targets = [],
    addTarget = candidate => {
      let target = candidate;
      !target || "isConnected" in target && false === target.isConnected || targets.includes(target) || targets.push(target)
    };
  return addTarget(optionElement.closest?.("[role='gridcell']")),
    addTarget(optionElement.closest?.("[role='option']")),
    addTarget(optionElement),
    addTarget(optionElement.closest?.("[role='row']")),
    targets
}
function clickAlternateTarget(target) {
  target.scrollIntoView?.({ block: "nearest", inline: "nearest" }),
    simulateFullClick(target)
}
async function searchCountryByScrolling({
  element: element,
  expectedValue: expectedValue,
  fieldName: fieldName,
  modalElement: modalElement,
  optionXPath: optionXPath
}) {
  let scrollers = findScrollableElements(modalElement);
  if (!scrollers.length) return logComboboxDebug(
    "country-scroll-search:no-scroller",
    element,
    { expectedValue: expectedValue }
  ),
    null;
  for (let scroller of scrollers) {
    let maxScrollTop = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
    for (let scrollTop of getScrollPositions(maxScrollTop)) {
      scroller.scrollTop = scrollTop,
        scroller.dispatchEvent?.(new Event("scroll", { bubbles: true })),
        await (0, _delay.delay)(180);
      let optionElements = dedupeOptionElements((0, _xpath.getOrderedNodes)(optionXPath, modalElement).filter(node => !isNoResultsOption(node))),
        optionTexts = getOptionTexts(optionElements),
        matchedIndex = (0, _answer2.findOracleSelectOptionIndex)(expectedValue, optionTexts, fieldName);
      if (logComboboxDebug("country-scroll-search:read-options", element, {
        expectedValue: expectedValue,
        matchedIndex: matchedIndex,
        optionCount: optionTexts.length,
        optionTexts: optionTexts.slice(0, 12),
        scrollTop: scrollTop
      }),
        -1 !== matchedIndex)
        return { optionElements: optionElements, matchedIndex: matchedIndex }
    }
  }
  return null
}
function findScrollableElements(root) {
  let scrollables = [],
    addIfScrollable = candidate => {
      isScrollable(candidate) && (scrollables.includes(candidate) || scrollables.push(candidate))
    };
  if (addIfScrollable(root),
    "function" == typeof root.querySelectorAll)
    for (let descendant of Array.from(root.querySelectorAll("*"))) addIfScrollable(descendant);
  return scrollables
}
function isScrollable(node) {
  let element = node;
  return !!element
    && "number" == typeof element.scrollTop
    && "number" == typeof element.scrollHeight
    && "number" == typeof element.clientHeight
    && element.scrollHeight > element.clientHeight + 20
}
function getScrollPositions(maxScrollTop) {
  if (maxScrollTop <= 0) return [0];
  let positions = new Set;
  for (let ratio of [0, .15, .3, .45, .6, .75, .88, 1]) positions.add(Math.round(maxScrollTop * ratio));
  let step = 400;
  for (let position = 0; position <= maxScrollTop; position += step) positions.add(position);
  return positions.add(maxScrollTop),
    [...positions].sort((lhs, rhs) => lhs - rhs)
}
function simulateFullClick(target) {
  for (let eventType of [
    "pointerover", "mouseover", "pointerenter", "mouseenter", "pointerdown", "mousedown", "pointerup",
    "mouseup", "click"
  ])
    dispatchPointerEvent(target, eventType);
  target.click?.()
}
function dispatchPointerEvent(target, eventType) {
  let rect = "function" == typeof target.getBoundingClientRect ? target.getBoundingClientRect() : null,
    clientX = rect ? rect.left + rect.width / 2 : 0,
    clientY = rect ? rect.top + rect.height / 2 : 0,
    isPressed = "pointerdown" === eventType || "mousedown" === eventType,
    eventInit = {
      bubbles: true,
      cancelable: true,
      button: 0,
      buttons: isPressed ? 1 : 0,
      clientX: clientX,
      clientY: clientY,
      ..."undefined" != typeof window ? { view: window } : {}
    },
    event = eventType.startsWith("pointer") && "function" == typeof PointerEvent
      ? new PointerEvent(eventType, { ...eventInit, pointerType: "mouse", isPrimary: true })
      : "function" == typeof MouseEvent
        ? new MouseEvent(eventType, eventInit)
        : new Event(eventType, { bubbles: true, cancelable: true });
  target.dispatchEvent(event)
}
async function selectViaKeyboard(input, mode = "default") {
  if ("confirm-current" === mode) {
    input.dispatchEvent(createKeyboardEvent("keydown", "Enter")),
      input.dispatchEvent(createKeyboardEvent("keyup", "Enter")),
      await (0, _delay.delay)(250);
    return
  }
  input.dispatchEvent(createKeyboardEvent("keydown", "ArrowDown")),
    input.dispatchEvent(createKeyboardEvent("keyup", "ArrowDown")),
    input.dispatchEvent(createKeyboardEvent("keydown", "Enter")),
    input.dispatchEvent(createKeyboardEvent("keyup", "Enter")),
    await (0, _delay.delay)(200)
}
function normalizeText(text) {
  return "string" == typeof text ? text.replace(/\s+/g, " ").trim().toLowerCase() : ""
}
function normalizeOptionLabel(text) {
  return String(text ?? "")
    .replace(/[\u2019']/g, "")
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(
      /[./_-]+/g,
      " "
    )
    .replace(
      /\s+/g,
      " "
    )
    .trim()
    .toLowerCase()
}
function isDegreeListbox(element) {
  let ariaLabel = normalizeOptionLabel(element.getAttribute?.("aria-label"));
  if ("degree" === ariaLabel) return true;
  let flowBlock = element.closest("apply-flow-block");
  if (element.closest('[data-qa="contentItemId"]')
    && flowBlock?.querySelector('[name="educationalEstablishment"]')
    && flowBlock.querySelector('[name="major"]')
    && !flowBlock.querySelector('[name="employerName"]'))
    return true;
  let rowText = normalizeOptionLabel(element.closest?.(".input-row")?.textContent);
  return rowText.startsWith("degree ")
}
function getDegreeKey(text) {
  let normalized = normalizeOptionLabel(text);
  return normalized
    ? /\bmba\b/.test(normalized)
      ? "mba"
      : /\bhigh school\b/.test(normalized)
        ? "highschool"
        : /\bged\b/.test(normalized)
          ? "ged"
          : /\b(?:associate|associates)\b/.test(normalized)
            ? "associate"
            : /\b(?:bachelor|bachelors|bs|ba|bsc)\b/.test(normalized)
              ? "bachelor"
              : /\b(?:master|masters|ms|ma|msc)\b/.test(normalized)
                ? "master"
                : /\b(?:doctor|doctorate|phd|ph d)\b/.test(normalized)
                  ? "doctor"
                  : /\b(?:jd|j d|juris doctor)\b/.test(normalized)
                    ? "jd"
                    : /\bpost\s*graduate\b.*\bdiploma\b/.test(normalized)
                      ? "postgraduatediploma"
                      : /\bcollege\b.*\bdiploma\b/.test(normalized)
                        ? "collegediploma"
                        : /\btrade\b/.test(normalized)
                          ? "trade"
                          : /\bother\b/.test(normalized) ? "other" : /\bnone|no degree\b/.test(normalized) ? "none" : normalized
    : ""
}
function matchesListboxOption(optionText, answers, isDegree) {
  if (isDegree) {
    let optionKey = getDegreeKey(optionText);
    return answers.some(answer => {
      let answerKey = getDegreeKey(answer);
      return !!answerKey && answerKey === optionKey
    })
  }
  let normalizedOption = normalizeOptionLabel(optionText);
  return answers.some(candidateAnswer => normalizeOptionLabel(candidateAnswer) === normalizedOption)
}
function isCountryFieldName(fieldName) {
  return fieldName?.replace(/[^a-zA-Z0-9]/g, "").toLowerCase() === "country"
}
function isCountryLabel(label) {
  return label?.trim().toLowerCase() === "country"
}
function isAddressLine1Field(fieldName) {
  let normalizedName = fieldName?.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  return "address1" === normalizedName || "addressline1" === normalizedName
}
function isSelectInvalid(input) {
  return input.classList?.contains("cx-select-input--invalid") || "true" === input.getAttribute("aria-invalid")
}
function extractDialCode(text) {
  return String(text ?? "").match(/\+(\d{1,4})\b/)?.[1] ?? ""
}
function isDialCodeOnly(value) {
  return /^\s*\(?\+\d{1,4}\)?\s*$/.test(String(value ?? ""))
}
function hasDependentAddressFields() {
  return "undefined" != typeof document
    && !!document.querySelector('input[name="addressLine1"], input[name="city"], input[name="region2"], input[name="postalCode"], input[name="region1"]')
}
function hasDependentDropdownHint(element) {
  let ancestor = element;
  for (let depth = 0; ancestor && depth < 12; depth++) {
    if (ancestor.textContent?.replace(/\s+/g, " ").includes("dependent drop-down lists")) return true;
    ancestor = ancestor.parentElement
  }
  return false
}
function findCountryClearButton(input) {
  let ancestor = input.parentElement;
  for (let depth = 0; ancestor && depth < 8; depth++) {
    let clearButtons = Array.from(ancestor.querySelectorAll("button"))
      .filter(button => "Remove value for the Country field." === button.getAttribute("aria-label"));
    if (1 === clearButtons.length) return clearButtons[0];
    if (clearButtons.length > 1) break;
    ancestor = ancestor.parentElement
  }
  return null
}
function isInteractive(element) {
  return false !== element.isConnected
    && !element.disabled
    && !element.matches?.(":disabled")
    && !element.closest?.('[aria-disabled="true"]')
}
async function resetDependentAddress(countryInput) {
  let clearButton = findCountryClearButton(countryInput);
  if (logOracleFlow("country:dependent-reset:prepare", {
    hasExistingCountry: !!normalizeText(countryInput.value),
    hasClearButton: !!clearButton,
    dependentFieldsPresent: hasDependentAddressFields()
  }),
    !clearButton || !isInteractive(countryInput) || !isInteractive(clearButton))
    return console.warn("[oraclecloud][country] native dependent-address clear button unavailable"),
      false;
  clearButton.click();
  let resetConfirmed = await (0, _observer.waitForCondition)(
    () => "" === normalizeText(countryInput.value) && !hasDependentAddressFields(),
    { timeout: 3e3, interval: 50, observeTarget: document.body }
  );
  return logOracleFlow("country:dependent-reset:result", {
    resetConfirmed: resetConfirmed,
    countryCleared: "" === normalizeText(countryInput.value),
    dependentFieldsPresent: hasDependentAddressFields()
  }),
    resetConfirmed || console.warn("[oraclecloud][country] native dependent-address reset was not confirmed"),
    resetConfirmed
}
function isSelectValueCommitted(input, expectedValue, fieldName) {
  if ((0, _multiSelect.isOracleMultiSelectInput)(input)) {
    if (isSelectInvalid(input)) return false;
    let normalizedExpected = normalizeText(expectedValue);
    return !!normalizedExpected
      && (0, _multiSelect.getOracleMultiSelectValues)(input)
        .some(selectedValue => normalizeText(selectedValue) === normalizedExpected)
  }
  let rawValue = "string" == typeof input.value ? input.value : "",
    normalizedValue = normalizeText(input.value);
  if (!normalizedValue || isSelectInvalid(input)) return false;
  if ((0, _answer2.isOracleNationalityField)(fieldName) || (0, _answer2.isOracleSalarySelectField)(fieldName))
    return false !== input.isConnected
      && input.checkValidity()
      && !isComboboxExpanded(input)
      && !hasVisibleListbox(input)
      && 0 === (0, _answer2.findOracleSelectOptionIndex)(expectedValue, [rawValue], fieldName);
  if (isTimelineDateField(input, fieldName)) return false !== input.isConnected
    && normalizedValue === normalizeText(expectedValue)
    && !isComboboxExpanded(input)
    && !hasVisibleListbox(input);
  if ((0, _answer2.isOraclePhoneCountryCodeField)(fieldName)) {
    let expectedDialCode = extractDialCode(expectedValue),
      actualDialCode = extractDialCode(rawValue);
    return !!expectedDialCode && expectedDialCode === actualDialCode
  }
  if (isCountryFieldName(fieldName)) return normalizedValue === normalizeText(expectedValue)
    && (!hasDependentDropdownHint(input) || hasDependentAddressFields());
  if (isMajorField(fieldName)) return normalizedValue === normalizeText(expectedValue) && "true" !== input.getAttribute("aria-expanded");
  if (isAddressLine1Field(fieldName)) {
    let getStreetLine = address => normalizeText(address).split(",")[0].trim();
    return false !== input.isConnected
      && "true" !== input.getAttribute("aria-expanded")
      && !input.closest?.(".input-row--invalid")
      && input.validity?.valid !== false
      && (normalizedValue === normalizeText(expectedValue) || normalizedValue === getStreetLine(expectedValue))
  }
  return true
}
async function waitForSelectCommit(input, expectedValue, fieldName) {
  return await (0, _observer.waitForCondition)(() => isSelectValueCommitted(input, expectedValue, fieldName), {
    timeout: isCountryFieldName(fieldName) ? 8e3 : 1e3,
    interval: 100,
    observeTarget: "undefined" != typeof document ? document.body : undefined
  })
}
async function waitForXPathNode(xpath, interval = 500, maxAttempts = 10) {
  let attempt = 0, node = null;
  for (; !node && attempt < maxAttempts;)
    !(node = (0, _xpath.getFirstOrderedNode)(xpath)) && (await (0, _delay.delay)(interval), attempt++);
  return node
}
function normalizeCheckboxValue(value) {
  return String(value ?? "").replace(/[./_-]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase()
}
function isAffirmativeValue(value) {
  let normalized = normalizeCheckboxValue(value);
  return ["true", "1", "yes"].includes(normalized)
}
function isNegativeValue(value) {
  let normalized = normalizeCheckboxValue(value);
  return ["false", "0", "no", "decline to state"].includes(normalized)
}
function resolveLiveCheckbox(input) {
  if (false !== input.isConnected) return input;
  if (!input.id || !input.ownerDocument) return null;
  let candidates = Array.from(input.ownerDocument.querySelectorAll("input")).filter(candidate => candidate.id === input.id);
  if (1 !== candidates.length) return null;
  let liveInput = candidates[0];
  return liveInput.isConnected && liveInput.type === input.type && liveInput.name === input.name ? liveInput : null
}
function getCheckboxVisualButton(input) {
  let labels = Array.from(input.labels || [])
    .filter(label => label.htmlFor === input.id && label.classList.contains("apply-flow-input-checkbox"));
  return 1 !== labels.length ? null : labels[0].querySelector(".apply-flow-input-checkbox__button")
}
function isCheckboxChecked(input) {
  let liveInput = resolveLiveCheckbox(input);
  if (!liveInput?.checked) return false;
  let visualButton = getCheckboxVisualButton(liveInput);
  if (!visualButton || visualButton.classList.contains("apply-flow-input-checkbox__button--checked")) return true;
  let label = liveInput.labels?.[0];
  return !(!label
      || "checkbox" !== liveInput.type
      || 1 !== liveInput.labels.length
      || liveInput.parentElement !== label.parentElement
      || liveInput.nextElementSibling !== label
      || 1 !== label.querySelectorAll(".apply-flow-input-checkbox__button").length
      || visualButton.getAttribute?.("data-bind"))
    && !!/\bchecked\s*:/.test(liveInput.getAttribute("data-bind") || "")
    && true === (0, _checkboxState.readNativeCheckboxStroke)(visualButton, "::before")
    && true === (0, _checkboxState.readNativeCheckboxStroke)(visualButton, "::after")
}
async function fillSingleCheckbox(checkbox, answers, optionLabel) {
  let liveCheckbox = resolveLiveCheckbox(checkbox);
  if (!liveCheckbox || liveCheckbox.matches(":disabled") || liveCheckbox.closest('[aria-disabled="true"]')) return false;
  let normalizedOption = normalizeCheckboxValue(optionLabel),
    shouldCheck = answers.some(answer => {
      if (isAffirmativeValue(answer)) return true;
      let normalizedAnswer = normalizeCheckboxValue(answer);
      return !!normalizedOption && normalizedAnswer === normalizedOption
    });
  if (!shouldCheck && answers.some(isNegativeValue)) return !liveCheckbox.checked;
  if (shouldCheck && !liveCheckbox.checked) {
    let visualButton = getCheckboxVisualButton(liveCheckbox);
    (visualButton || liveCheckbox).click(),
      await (0, _delay.delay)(50)
  }
  if (!shouldCheck) return false;
  let isChecked = await (0, _observer.waitForCondition)(
    () => isCheckboxChecked(liveCheckbox),
    { timeout: 1e3, interval: 50, observeTarget: liveCheckbox.ownerDocument?.body }
  );
  return isChecked && isCheckboxChecked(liveCheckbox)
}
async function fillCheckBoxesField(field, answer) {
  let answers = Array.isArray(answer) ? answer : [answer];
  if (!answers.length || !field.$checkboxs.length) return false;
  let matchesOption = (answerValue, optionIndex) => !!normalizeCheckboxValue(field.options?.[optionIndex])
    && normalizeCheckboxValue(answerValue) === normalizeCheckboxValue(field.options?.[optionIndex]);
  if (answers.some(answer => !isAffirmativeValue(answer)
    && !isNegativeValue(answer)
    && !field.$checkboxs.some((_checkbox, checkboxIndex) => matchesOption(answer, checkboxIndex)))) return false;
  let expectedChecked = field.$checkboxs.map((_checkbox, index) => answers.some(candidateAnswer => isAffirmativeValue(candidateAnswer) || matchesOption(candidateAnswer, index))),
    hasNegativeAnswer = answers.some(isNegativeValue),
    anyChecked = false,
    allSucceeded = true;
  for (let i = 0; i < field.$checkboxs.length; i++) {
    let checkbox = field.$checkboxs[i],
      optionLabel = field.options?.[i],
      isChecked = await fillSingleCheckbox(checkbox, answers, optionLabel),
      liveCheckbox = resolveLiveCheckbox(checkbox);
    if (liveCheckbox && (field.$checkboxs[i] = liveCheckbox,
      field.$input === checkbox && (field.$input = liveCheckbox)),
      "Current Job" === field.label && isComboboxDebugEnabled()) {
      let inputRow = liveCheckbox?.closest?.(".input-row"),
        formBuilder = inputRow?.closest("form-builder");
      logOracleFlow("employment:current-job-state", {
        originalConnected: checkbox.isConnected,
        liveConnected: liveCheckbox?.isConnected,
        checked: liveCheckbox?.checked,
        visualChecked: !!inputRow?.querySelector(".apply-flow-input-checkbox__button--checked"),
        endFields: Array.from(formBuilder?.querySelectorAll('input[name="endDate"]') || [])
          .map(endInput => ({
            readOnly: endInput.readOnly,
            disabled: endInput.disabled,
            required: !!endInput.closest(".input-row")?.querySelector(".input-row__label--required-star")
          }))
      })
    }
    (expectedChecked[i] || hasNegativeAnswer) && !isChecked && (allSucceeded = false),
      isChecked && (anyChecked = true)
  }
  return allSucceeded && anyChecked
}
function isWritable(element) {
  return element.isConnected && !element.matches(":disabled") && !element.closest('[aria-disabled="true"]')
}
async function fillListboxField(listbox, answer) {
  let answers = Array.isArray(answer) ? answer : [answer],
    isDegreeField = !!listbox && isDegreeListbox(listbox),
    reportFailure = (reason, details = {}) => {
      if (isDegreeField) {
        let knownDegreeKeys = new Set([
          "mba", "highschool", "ged", "associate", "bachelor", "master", "doctor", "jd",
          "postgraduatediploma", "collegediploma", "trade", "other", "none"
        ]);
        console.warn("[OracleCloud][Degree] pill-fill-failed "
          + JSON.stringify({
            reason: reason,
            role: listbox.getAttribute("role"),
            connected: listbox.isConnected,
            writable: isWritable(listbox),
            answerCount: answers.length,
            matchKeys: answers.map(answerValue => {
              let degreeKey = getDegreeKey(answerValue);
              return knownDegreeKeys.has(degreeKey) ? degreeKey : "unrecognized"
            }),
            ...details
          }))
      }
      return false
    };
  if (!listbox
    || !isWritable(listbox)
    || !answers.length
    || answers.some(answerItem => "string" != typeof answerItem || !answerItem.trim()))
    return reportFailure("unwritable-or-empty-answer");
  if ("radiogroup" === listbox.getAttribute("role") && 1 !== answers.length)
    return reportFailure("ambiguous-single-choice");
  let originalParent = listbox.parentElement,
    isListboxStable = () => isWritable(listbox) && listbox.parentElement === originalParent,
    getPillNames = () => (0, _xpath.getOrderedNodes)('.//span[contains(@class, "cx-select-pill-name")]', listbox),
    pillNames = getPillNames();
  if (isDegreeField && 0 === pillNames.length) {
    let deadline = Date.now() + 4e3;
    for (; isListboxStable() && 0 === pillNames.length && Date.now() < deadline && (await (0, _delay.delay)(100), isListboxStable());)
      pillNames = getPillNames();
    if (!isListboxStable()) return reportFailure("options-owner-changed");
    if (0 === pillNames.length) return reportFailure("options-timeout", { optionCount: 0 })
  }
  let targets = [];
  for (let expectedAnswer of answers) {
    let exactMatches = pillNames.filter(pillName => normalizeOptionLabel(pillName.textContent) === normalizeOptionLabel(expectedAnswer)),
      matchedPills = exactMatches.length
        ? exactMatches
        : pillNames.filter(pillSpan => matchesListboxOption(pillSpan.textContent?.trim(), [expectedAnswer], isDegreeField));
    if (1 !== matchedPills.length) return reportFailure(
      "option-match",
      { optionCount: pillNames.length, matchCount: matchedPills.length }
    );
    let pillButton = (0, _xpath.getFirstOrderedNode)("./ancestor::button", matchedPills[0]);
    if (!pillButton || !listbox.contains(pillButton) || !isWritable(pillButton))
      return reportFailure("target-unavailable", {
        optionCount: pillNames.length,
        matchCount: matchedPills.length,
        targetFound: !!pillButton,
        targetOwned: !!pillButton && listbox.contains(pillButton),
        targetWritable: !!pillButton && isWritable(pillButton)
      });
    targets.push(pillButton)
  }
  let pillsRow = "list" === listbox.getAttribute("role") && listbox.classList.contains("cx-select-pills-container")
      ? listbox.closest(".input-row--multiselect.cx-multi-select-pills")
      : null,
    pillButtons = pillsRow ? pillNames.map(pillSpan => (0, _xpath.getFirstOrderedNode)("./ancestor::button", pillSpan)) : [],
    targetSet = new Set(targets),
    isPillStateConsistent = () => isListboxStable()
      && listbox.closest(".input-row--multiselect.cx-multi-select-pills") === pillsRow
      && pillButtons.length > 0
      && new Set(pillButtons).size === pillButtons.length
      && new Set(pillNames.map(pillSpan => normalizeOptionLabel(pillSpan.textContent))).size === pillNames.length
      && getPillNames().length === pillNames.length
      && getPillNames().every((pillSpan, index) => pillSpan === pillNames[index])
      && pillButtons.every(button => !!button
        && listbox.contains(button)
        && button.closest("ul") === listbox
        && isWritable(button)
        && "true" !== button.getAttribute("aria-disabled")
        && ["true", "false"].includes(button.getAttribute("aria-pressed") || "")
        && "true" === button.getAttribute("aria-pressed") === button.classList.contains("cx-select-pill-section--selected"));
  if (pillsRow) {
    if (targetSet.size !== targets.length || !isPillStateConsistent()) return false;
    for (let button of pillButtons)
      if (!isPillStateConsistent()
        || !targetSet.has(button)
          && "true" === button.getAttribute("aria-pressed")
          && (button.click(),
            await (0, _delay.delay)(1e3),
            !isPillStateConsistent() || "false" !== button.getAttribute("aria-pressed")))
        return false
  }
  for (let target of targets) {
    if (!isListboxStable() || !listbox.contains(target) || !isWritable(target)) return reportFailure("target-changed");
    target.classList.contains("cx-select-pill-section--selected") || (target.click(), await (0, _delay.delay)(1e3))
  }
  let isSelected = isListboxStable()
    && (!pillsRow
      || isPillStateConsistent()
        && pillButtons.every(button => "true" === button.getAttribute("aria-pressed") === targetSet.has(button)))
    && targets.every(target => listbox.contains(target) && isWritable(target) && target.classList.contains("cx-select-pill-section--selected"));
  return isSelected
    || reportFailure("selected-state-readback", {
      optionCount: pillNames.length,
      targetCount: targets.length,
      selectedClassCount: targets.filter(target => target.classList.contains("cx-select-pill-section--selected")).length,
      ariaCheckedCount: targets.filter(target => "true" === target.getAttribute("aria-checked")).length
    })
}
async function fillRadioGroupField(radioGroup, values) {
  if (!radioGroup || !isWritable(radioGroup) || values?.length !== 1 || !values[0]?.trim()) return false;
  let optionLabels = (0, _xpath.getOrderedNodes)(
      ".//label[contains(@class, 'apply-flow-input-checkbox') or contains(@class, 'apply-flow-input-radio')]",
      radioGroup
    ),
    matchingLabels = optionLabels.filter(label => label.textContent?.trim() === values[0]);
  if (1 !== matchingLabels.length) return false;
  let radioId = matchingLabels[0].getAttribute("for");
  if (!radioId) return false;
  let radioInput = document.getElementById(radioId);
  return !!(radioInput && "radio" === radioInput.type && radioGroup.contains(radioInput) && isWritable(radioInput))
    && (radioInput.checked || radioInput.click(),
      await (0, _delay.delay)(200),
      isWritable(radioGroup) && radioGroup.contains(radioInput) && isWritable(radioInput) && radioInput.checked)
}
function getTimelineDateSectionKind(input) {
  if ("combined" === getRegionSectionKind(input)) {
    let dialogContent = input.closest("timeline-form-builder.timeline-form-dialog__content");
    if (!dialogContent) return null;
    let matchingKinds = ["education", "experience"].filter(kind => matchesCombinedTimelineEditor(dialogContent, kind, false));
    return 1 === matchingKinds.length ? matchingKinds[0] : null
  }
  let region = input.closest?.("[role='region']"),
    regionLabel = region?.getAttribute?.("aria-label") || "";
  return /\beducation\b/i.test(regionLabel) || /^college\s*\/\s*university(?:\s+required)?$/i.test(regionLabel.trim())
    ? "education"
    : /\b(experience|employment)\b/i.test(regionLabel) || /^work\s+history(?:\s+required)?$/i.test(regionLabel.trim())
      ? "experience"
      : null
}
function getDatepickerRows(root) {
  return (0, _xpath.getOrderedNodes)(
    `descendant-or-self::*[
      contains(@class, 'quick-apply-flow-datepicker-row')
      or contains(@class, 'datepicker-row')
    ]`,
    root
  )
}
function isMatchingDatepickerRow(row, normalizedLabel) {
  if (false === row.isConnected || !isInTimelineSection(row)) return false;
  let rowText = normalizeText(row.textContent);
  return !normalizedLabel || rowText.includes(normalizedLabel)
}
function findTimelineDateRow(kind, label) {
  let normalizedLabel = normalizeText(label),
    kinds = kind ? [kind] : ["education", "experience"],
    matchingRows = [];
  for (let sectionKind of kinds) {
    let sectionState = getTimelineSectionState(sectionKind),
      sectionElement = sectionState.sectionElement;
    if (!sectionState.closed && sectionElement && false !== sectionElement.isConnected) for (let row of getDatepickerRows(sectionElement))
      isMatchingDatepickerRow(row, normalizedLabel) && !matchingRows.includes(row) && matchingRows.push(row)
  }
  return 1 === matchingRows.length ? matchingRows[0] : null
}
function getDatePartFromLabel(labelText) {
  let normalizedLabel = normalizeText(labelText);
  return /\bmonth\b/.test(normalizedLabel)
    ? "month"
    : /\bday\b/.test(normalizedLabel) ? "day" : /\byear\b/.test(normalizedLabel) ? "year" : null
}
function getDateRowInputs(row, expectedParts) {
  if (false === row.isConnected) return null;
  let selectInputs = (0, _xpath.getOrderedNodes)(".//input[contains(@class,'cx-select-input')]", row);
  if (2 !== selectInputs.length && 3 !== selectInputs.length || selectInputs.some(input => false === input.isConnected)) return null;
  let partOrder = 2 === selectInputs.length ? ["month", "year"] : ["month", "day", "year"];
  if (expectedParts && (expectedParts.length !== partOrder.length || expectedParts.some(part => !partOrder.includes(part)))) return null;
  let partLabels = (0, _xpath.getOrderedNodes)(".//span[contains(@class,'input-field__label')]", row),
    labeledParts = selectInputs.map((_input, index) => getDatePartFromLabel(partLabels[index]?.textContent)),
    hasLabeledParts = labeledParts.some(Boolean),
    resolvedParts = hasLabeledParts ? labeledParts.every(Boolean) ? labeledParts : null : partOrder;
  if (!resolvedParts
    || new Set(resolvedParts).size !== resolvedParts.length
    || partOrder.some(part => !resolvedParts.includes(part))) return null;
  let inputsByPart = { month: null, day: null, year: null };
  return resolvedParts.forEach((part, index) => {
    inputsByPart[part] = selectInputs[index] || null
  }),
    { parts: partOrder, inputsByPart: inputsByPart }
}
async function fillDateField(field, value) {
  let dateValue = "string" == typeof value ? value.trim() : String(value ?? "");
  if (!dateValue) return false;
  if (!isInTimelineSection(field.$input)) return await fillTimelineDateSelects(field, dateValue);
  let sectionKind = getTimelineDateSectionKind(field.$input);
  if ("combined" === getRegionSectionKind(field.$input) && !sectionKind) return false;
  let findDateRow = () => findTimelineDateRow(sectionKind, field.label || field.$label?.textContent || ""),
    isStructureReady = await (0, _observer.waitForCondition)(() => {
      let row = findDateRow();
      return !!row && null !== getDateRowInputs(row)
    }, {
      timeout: 4e3,
      interval: 150,
      observeTarget: "undefined" != typeof document ? document.body : undefined,
      onDiagnostic: diagnostic => logTimelineDateDebug("structure-wait", "date", diagnostic)
    });
  if (!isStructureReady) return false;
  let dateRow = findDateRow(),
    rowInputs = dateRow ? getDateRowInputs(dateRow) : null;
  if (!rowInputs) return false;
  let parts = rowInputs.parts, expectedValues = new Map;
  for (let part of parts) {
    let partValue = (0, _date.transFormDateNumberToEg)(dateValue, part);
    if (!partValue || "NaN" === partValue) return false;
    expectedValues.set(part, partValue);
    let getPartInput = () => {
        let currentRow = findDateRow();
        return currentRow && getDateRowInputs(currentRow, parts)?.inputsByPart[part] || null
      },
      partInput = getPartInput();
    if (!partInput) return false;
    let fieldName = partInput.getAttribute("name") || partInput.id;
    if (!isTimelineDateFieldName(fieldName)) return false;
    let isFilled = await selectTimelineDateOption(partInput, partValue, fieldName, getPartInput);
    if (!isFilled) return false
  }
  let finalRow = findDateRow(),
    finalRowInputs = finalRow ? getDateRowInputs(finalRow, parts) : null;
  return !!finalRowInputs
    && parts.every(part => {
      let partInput = finalRowInputs.inputsByPart[part],
        expectedValue = expectedValues.get(part),
        fieldName = partInput?.getAttribute("name") || partInput?.id;
      return !!(partInput
        && expectedValue
        && isTimelineDateFieldName(fieldName)
        && isSelectValueCommitted(partInput, expectedValue, fieldName))
    })
}
function isVisibleButton(button) {
  return isElementVisible(button)
}
let CLOSED_STABLE_MS = 200, pendingSaveButtons = new WeakSet;
function isSavePending(saveButton) {
  return !!saveButton
    && pendingSaveButtons.has(saveButton)
    && saveButton.isConnected
    && (saveButton.disabled || "true" === saveButton.getAttribute("aria-disabled"))
}
function getTimelineSectionXPath(kind) {
  return "education" === kind
    ? "//div[@role='region' and (contains(@aria-label, 'Education') or normalize-space(@aria-label)='College / University' or normalize-space(@aria-label)='College / University Required')] | .//timeline-form-builder[@class=\"timeline-form-dialog__content\"] | //div[contains(@class, 'apply-flow-block--work-and-education-timeline')]"
    : "//div[@role='region' and (contains(@aria-label, 'Experience') or contains(@aria-label, 'Employment') or normalize-space(@aria-label)='Work History' or normalize-space(@aria-label)='Work History Required')] | .//timeline-form-builder[@class=\"timeline-form-dialog__content\"] | //div[contains(@class, 'apply-flow-block--work-and-education-timeline')]"
}
function getRegionSectionKind(element) {
  let region = element.matches?.("[role='region']") ? element : element.closest?.("[role='region']"),
    regionLabel = region?.getAttribute?.("aria-label") || "";
  return /\beducation\b/i.test(regionLabel) && /\b(work|experience|employment)\b/i.test(regionLabel)
    ? "combined"
    : /\beducation\b/i.test(regionLabel) || /^college\s*\/\s*university(?:\s+required)?$/i.test(regionLabel.trim())
      ? "education"
      : /\b(experience|employment)\b/i.test(regionLabel) || /^work\s+history(?:\s+required)?$/i.test(regionLabel.trim())
        ? "experience"
        : null
}
function matchesCombinedTimelineEditor(container, kind, expectClosed) {
  let editorSelector = "timeline-form-builder.timeline-form-dialog__content",
    editors = container.matches(editorSelector) ? [container] : Array.from(container.querySelectorAll(editorSelector));
  if (expectClosed) return 0 === editors.length;
  if (1 !== editors.length || !isElementVisible(editors[0])) return false;
  let editor = editors[0],
    namedFields = Array.from(editor.querySelectorAll("input[name], select[name], textarea[name]"))
      .filter(field => field.closest(editorSelector) === editor && isElementVisible(field)),
    fieldNames = namedFields.map(field => field.getAttribute("name")),
    employerNames = fieldNames.filter(name => "employername" === normalizeFieldKey(name)),
    jobTitleNames = fieldNames.filter(name => "jobtitle" === normalizeFieldKey(name)),
    schoolNames = fieldNames.filter(name => isSchoolField(name) || "awardingbody" === normalizeFieldKey(name)),
    degreeMajorNames = fieldNames.filter(name => isDegreeField(name) || isMajorField(name));
  return (!employerNames.length && !jobTitleNames.length || !schoolNames.length && !degreeMajorNames.length)
    && ("experience" === kind
      ? 1 === employerNames.length && 1 === jobTitleNames.length
      : 1 === schoolNames.length
        && degreeMajorNames.length > 0
        && new Set(degreeMajorNames.map(normalizeFieldKey)).size === degreeMajorNames.length)
}
function isCompatibleTimelineSection(section, kind, expectClosed = false) {
  let sectionKind = getRegionSectionKind(section);
  if ("combined" === sectionKind) return matchesCombinedTimelineEditor(section, kind, expectClosed);
  if (sectionKind) return sectionKind === kind;
  let otherKind = "education" === kind ? "experience" : "education",
    regions = (0, _xpath.getOrderedNodes)(".//*[@role='region']", section),
    combinedRegions = regions.filter(region => "combined" === getRegionSectionKind(region));
  return combinedRegions.length
    ? 1 === combinedRegions.length
      && !regions.some(region => getRegionSectionKind(region) === otherKind)
      && matchesCombinedTimelineEditor(combinedRegions[0], kind, expectClosed)
    : !regions.some(region => getRegionSectionKind(region) === otherKind)
}
function keepInnermostSections(sections) {
  return sections.filter((section, _index, allSections) => !allSections.some(otherSection => otherSection !== section
    && "function" == typeof section.sectionElement.contains
    && section.sectionElement.contains(otherSection.sectionElement)))
}
function getTimelineSectionState(kind) {
  if (document.querySelector?.("timeline-form-inline input, timeline-form-inline textarea, timeline-form-inline select")) {
    let activeEditor = (0, _timelineForm.getOracleActiveTimelineEditor)(kind);
    if (activeEditor.present) {
      let editorScope = activeEditor.scope,
        editorSaveButtons = editorScope ? Array.from(editorScope.querySelectorAll("button.save-btn")).filter(isVisibleButton) : [],
        editorCancelButtons = editorScope ? Array.from(editorScope.querySelectorAll("button.cancel-btn")).filter(isVisibleButton) : [],
        hasSingleEditorButtons = editorSaveButtons.length <= 1 && editorCancelButtons.length <= 1;
      return {
        sectionElement: editorScope,
        saveButton: hasSingleEditorButtons && editorSaveButtons[0] || null,
        cancelButton: hasSingleEditorButtons && editorCancelButtons[0] || null,
        hasVisibleValidation: !!editorScope
          && Array.from(editorScope.querySelectorAll("p.input-row__validation"))
            .some(validationElement => isElementVisible(validationElement) && !!validationElement.textContent?.trim()),
        closed: false
      }
    }
  }
  let sectionNodes = (0, _xpath.getOrderedNodes)(getTimelineSectionXPath(kind))
      .filter((node, index, allNodes) => node?.isConnected !== false && allNodes.indexOf(node) === index),
    sectionCandidates = sectionNodes.map(candidateSection => {
      let allSaveButtons = (0, _xpath.getOrderedNodes)(
          ".//button[contains(@class, 'button app-dialog__footer-button save-btn')]",
          candidateSection
        ),
        allCancelButtons = (0, _xpath.getOrderedNodes)(
          ".//button[contains(@class, 'button app-dialog__footer-button cancel-btn')]",
          candidateSection
        ),
        visibleSaveButtons = allSaveButtons.filter(isVisibleButton),
        visibleCancelButtons = allCancelButtons.filter(isVisibleButton),
        isCombinedSection = "combined" === getRegionSectionKind(candidateSection)
          || !!candidateSection.closest?.(".apply-flow-block--work-and-education-timeline"),
        visibleValidationRows = (0, _xpath.getOrderedNodes)(
            ".//p[contains(@class, 'input-row__validation')]",
            candidateSection
          )
          .filter(validationRow => isElementVisible(validationRow)
            && !!validationRow.textContent?.trim()
            && (!isCombinedSection
              || !!validationRow.closest?.("timeline-form-builder.timeline-form-dialog__content, .timeline-form-content")));
      return {
        sectionElement: candidateSection,
        allSaveButtons: allSaveButtons,
        allCancelButtons: allCancelButtons,
        saveButtons: visibleSaveButtons,
        cancelButtons: visibleCancelButtons,
        validationRows: visibleValidationRows
      }
    }),
    activeCandidates = keepInnermostSections(sectionCandidates.filter(({
      saveButtons: candidateSaveButtons,
      cancelButtons: candidateCancelButtons,
      validationRows: candidateValidationRows
    }) => candidateSaveButtons.length > 0 || candidateCancelButtons.length > 0 || candidateValidationRows.length > 0));
  if (0 === activeCandidates.length) {
    if (0 === sectionCandidates.length)
      return {
        sectionElement: null,
        saveButton: null,
        cancelButton: null,
        hasVisibleValidation: false,
        closed: true
      };
    let innermostCandidates = keepInnermostSections(sectionCandidates);
    if (1 !== innermostCandidates.length)
      return {
        sectionElement: null,
        saveButton: null,
        cancelButton: null,
        hasVisibleValidation: false,
        closed: true
      };
    if (!isCompatibleTimelineSection(innermostCandidates[0].sectionElement, kind, true))
      return {
        sectionElement: null,
        saveButton: null,
        cancelButton: null,
        hasVisibleValidation: false,
        closed: false
      };
    let{
      sectionElement: closedSection,
      allSaveButtons: closedSaveButtons,
      allCancelButtons: closedCancelButtons
    } = innermostCandidates[0];
    return {
      sectionElement: closedSection,
      saveButton: closedSaveButtons[0] || null,
      cancelButton: closedCancelButtons[0] || null,
      hasVisibleValidation: false,
      closed: true
    }
  }
  if (1 !== activeCandidates.length)
    return {
      sectionElement: null,
      saveButton: null,
      cancelButton: null,
      hasVisibleValidation: false,
      closed: false
    };
  let{
    sectionElement: sectionElement,
    saveButtons: saveButtons,
    cancelButtons: cancelButtons,
    validationRows: validationRows
  } = activeCandidates[0];
  if (!isCompatibleTimelineSection(sectionElement, kind))
    return {
      sectionElement: null,
      saveButton: null,
      cancelButton: null,
      hasVisibleValidation: false,
      closed: false
    };
  let hasUniqueButtons = saveButtons.length <= 1 && cancelButtons.length <= 1;
  return hasUniqueButtons
    ? {
      sectionElement: sectionElement,
      saveButton: saveButtons[0] || null,
      cancelButton: cancelButtons[0] || null,
      hasVisibleValidation: validationRows.length > 0,
      closed: false
    }
    : {
      sectionElement: null,
      saveButton: null,
      cancelButton: null,
      hasVisibleValidation: false,
      closed: false
    }
}
async function waitForTimelineSectionClosed(kind, onDiagnostic, hadProfileItem = false) {
  let isClosedStable = createClosedStableCheck(kind),
    isClosed = await (0, _observer.waitForCondition)(isClosedStable, {
      timeout: 5e3,
      interval: 100,
      observeTarget: "undefined" != typeof document ? document.body : undefined,
      onDiagnostic: onDiagnostic
    });
  return isClosed && await waitForProfileItemClosed(kind, hadProfileItem)
}
async function waitForProfileItemClosed(kind, hadProfileItem = false) {
  let sections = (0, _xpath.getOrderedNodes)(getTimelineSectionXPath(kind));
  return !(hadProfileItem || sections.some(section => section.querySelector?.(".profile-item-container")))
    || (0, _profileItemReady.waitForOracleProfileItemReady)(kind, "closed")
}
function createClosedStableCheck(kind) {
  let closedSince = null, closedSection = null;
  return () => {
    let state = getTimelineSectionState(kind);
    if (!state.closed) return closedSince = null, closedSection = null, false;
    let now = Date.now();
    return null === closedSince || state.sectionElement !== closedSection
      ? (closedSince = now, closedSection = state.sectionElement, false)
      : now - closedSince >= CLOSED_STABLE_MS
  }
}
async function waitForTimelineSaveSettled(kind, hadProfileItem, saveButton) {
  let isClosedStable = createClosedStableCheck(kind),
    isSettled = await (0, _observer.waitForCondition)(() => {
      let state = getTimelineSectionState(kind);
      return state.hasVisibleValidation || isClosedStable()
    }, {
      timeout: 15e3,
      interval: 100,
      observeTarget: "undefined" != typeof document ? document.body : undefined
    }),
    finalState = getTimelineSectionState(kind),
    isSaved = isSettled
      && !finalState.hasVisibleValidation
      && isClosedStable()
      && await waitForProfileItemClosed(kind, hadProfileItem);
  if ((isSaved || finalState.hasVisibleValidation || !isSavePending(saveButton)) && pendingSaveButtons.delete(saveButton),
    !isSaved) {
    let candidateSections = [...new Set((0, _xpath.getOrderedNodes)(getTimelineSectionXPath(kind)))].filter(node => node.isConnected),
      collectMatches = selector => [
        ...new Set(candidateSections.flatMap(candidate => [...candidate.matches(selector) ? [candidate] : [], ...Array.from(candidate.querySelectorAll(selector))]))
      ],
      editors = collectMatches("timeline-form-builder.timeline-form-dialog__content"),
      saveButtons = collectMatches("button.save-btn"),
      cancelButtons = collectMatches("button.cancel-btn");
    console.warn("[OracleCloud][Timeline] save-not-settled "
      + JSON.stringify({
        kind: kind,
        settled: isSettled,
        closed: finalState.closed,
        candidateCount: candidateSections.length,
        openCompatibleCount: candidateSections.filter(candidate => isCompatibleTimelineSection(candidate, kind)).length,
        closedCompatibleCount: candidateSections.filter(candidate => isCompatibleTimelineSection(candidate, kind, true)).length,
        editorCount: editors.length,
        visibleEditorCount: editors.filter(isElementVisible).length,
        saveButtonCount: saveButtons.length,
        visibleSaveButtonCount: saveButtons.filter(isVisibleButton).length,
        disabledSaveButtonCount: saveButtons.filter(button => button.disabled || "true" === button.getAttribute("aria-disabled")).length,
        cancelButtonCount: cancelButtons.length,
        visibleCancelButtonCount: cancelButtons.filter(isVisibleButton).length,
        disabledCancelButtonCount: cancelButtons.filter(button => button.disabled || "true" === button.getAttribute("aria-disabled")).length,
        hasVisibleValidation: finalState.hasVisibleValidation,
        originalSaveConnected: saveButton.isConnected,
        originalSavePending: isSavePending(saveButton),
        visibilityState: document.visibilityState
      })),
      logOracleFlow("timeline:save-validation", {
        saveDisabled: finalState.saveButton?.disabled,
        fields: finalState.sectionElement
          ? (0, _xpath.getOrderedNodes)(
              ".//p[contains(@class, 'input-row__validation')]",
              finalState.sectionElement
            )
            .map(validationRow => {
              let inputRow = validationRow.closest?.(".input-row"),
                message = validationRow.textContent || "";
              return {
                label: inputRow?.querySelector("form-element-label")?.textContent?.replace(/\s+/g, " ").trim(),
                visible: isElementVisible(validationRow),
                messageLength: message.trim().length,
                requiredMessage: /required|must enter/i.test(message),
                incompleteDateMessage: /whole date/i.test(message),
                inputs: Array.from(inputRow?.querySelectorAll("input") || [])
                  .map(input => ({
                    name: input.name,
                    valueLength: input.value.length,
                    readOnly: input.readOnly,
                    invalid: input.getAttribute("aria-invalid")
                  }))
              }
            })
          : []
      })
  }
  return isSaved
}
async function openOracleTimelineEducationCard(card) {
  let editButton;
  let originalParent = card.parentElement,
    isProfileItemTile = card.matches("article.apply-flow-profile-item-tile")
      && /^tile-\d+$/.test(card.id)
      && card.closest("apply-flow-block")?.querySelector("h2,h3")?.textContent?.trim() === "Education",
    isCardStillValid = () => card.isConnected
      && card.parentElement === originalParent
      && card.checkVisibility?.() !== false
      && (isProfileItemTile
        || Array.from(card.classList)
          .some(className => /^beautiful-timeline-item--educations__\d+$/.test(className)));
  if (!isCardStillValid()) return false;
  card.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, cancelable: true }));
  let isEditReady = await (0, _observer.waitForCondition)(
    () => {
      if (!isCardStillValid()) return false;
      let editButtons = Array.from(card.querySelectorAll(isProfileItemTile
          ? "button.apply-flow-profile-item-tile__edit-item-icon"
          : "button.beautiful-timeline-item__edit-icon"))
        .filter(button => button.closest(isProfileItemTile ? ".apply-flow-profile-item-tile" : ".beautiful-timeline-item") === card);
      return !!(editButton = 1 === editButtons.length ? editButtons[0] : undefined)
        && ("button" === editButton.type || isProfileItemTile && null === editButton.getAttribute("type"))
        && (isProfileItemTile
          ? /editProfileItem/.test(editButton.getAttribute("data-bind") || "")
          : /\bclick\s*:\s*onEdit\b/.test(editButton.getAttribute("data-bind") || ""))
        && !editButton.disabled
        && "true" !== editButton.getAttribute("aria-disabled")
        && isElementVisible(editButton)
    },
    { timeout: 3e3, interval: 100, observeTarget: document.body }
  );
  return !!(isEditReady && isCardStillValid() && editButton?.isConnected && card.contains(editButton))
    && (editButton.click(), true)
}
async function saveEducation() {
  let sectionState = getTimelineSectionState("education"),
    hadProfileItem = !!sectionState.sectionElement?.querySelector?.(".profile-item-container");
  return !!sectionState.sectionElement
    && !!sectionState.saveButton
    && !pendingSaveButtons.has(sectionState.saveButton)
    && !sectionState.saveButton.disabled
    && "true" !== sectionState.saveButton.getAttribute("aria-disabled")
    && (pendingSaveButtons.add(sectionState.saveButton),
      (0, _dom.triggerEvents)(sectionState.saveButton, ["click"]),
      await waitForTimelineSaveSettled("education", hadProfileItem, sectionState.saveButton))
}
async function cancelEducation() {
  let sectionState = getTimelineSectionState("education");
  if (isSavePending(sectionState.saveButton)) return false;
  let hadProfileItem = !!sectionState.sectionElement?.querySelector?.(".profile-item-container");
  return sectionState.cancelButton
    && isVisibleButton(sectionState.cancelButton)
    && (0, _dom.triggerEvents)(sectionState.cancelButton, ["click"]),
    await waitForTimelineSectionClosed("education", undefined, hadProfileItem)
}
async function saveExperience() {
  let sectionState = getTimelineSectionState("experience"),
    hadProfileItem = !!sectionState.sectionElement?.querySelector?.(".profile-item-container");
  return !!sectionState.sectionElement
    && !!sectionState.saveButton
    && !pendingSaveButtons.has(sectionState.saveButton)
    && !sectionState.saveButton.disabled
    && "true" !== sectionState.saveButton.getAttribute("aria-disabled")
    && (pendingSaveButtons.add(sectionState.saveButton),
      (0, _dom.triggerEvents)(sectionState.saveButton, ["click"]),
      await waitForTimelineSaveSettled("experience", hadProfileItem, sectionState.saveButton))
}
async function cancelExperience() {
  let sectionState = getTimelineSectionState("experience");
  if (isSavePending(sectionState.saveButton)) return false;
  let hadProfileItem = !!sectionState.sectionElement?.querySelector?.(".profile-item-container");
  return sectionState.cancelButton
    && isVisibleButton(sectionState.cancelButton)
    && (0, _dom.triggerEvents)(sectionState.cancelButton, ["click"]),
    await waitForTimelineSectionClosed(
      "experience",
      diagnostic => logOracleFlow("employment:cancel-wait", diagnostic),
      hadProfileItem
    )
}
function findTimelineAddButton(kind) {
  let addButtonClass = "education" === kind ? "timeline-education-add-button" : "timeline-work-add-button",
    addButtonId = `timeline-add-${kind}-button`;
  if ("undefined" == typeof document) return null;
  let section = (0, _xpath.getFirstOrderedNode)("education" === kind
      ? "//div[@role='region' and (contains(@aria-label, 'Education') or normalize-space(@aria-label)='College / University' or normalize-space(@aria-label)='College / University Required')] | .//timeline-form-builder[@class=\"timeline-form-dialog__content\"] | //div[contains(@class, 'apply-flow-block--work-and-education-timeline')]"
      : "//div[@role='region' and (contains(@aria-label, 'Experience') or contains(@aria-label, 'Employment') or normalize-space(@aria-label)='Work History' or normalize-space(@aria-label)='Work History Required')] | .//timeline-form-builder[@class=\"timeline-form-dialog__content\"] | //div[contains(@class, 'apply-flow-block--work-and-education-timeline')]"),
    profileAddButtons = section ? (0, _xpath.getOrderedNodes)(".//div[contains(@class, 'profile-add-item')]/button", section) : [],
    visibleAddButton = profileAddButtons.find(button => isElementVisible(button));
  if (visibleAddButton) return visibleAddButton;
  let fallbackButtons = (0, _xpath.getOrderedNodes)(
    `//button[
      contains(@class, '${addButtonClass}')
      or contains(@id, '${addButtonId}')
    ]`,
    document
  );
  return fallbackButtons.find(button => isElementVisible(button)) || null
}
async function addEducation() {
  return clickTimelineAddButton("education")
}
async function addExperience() {
  return clickTimelineAddButton("experience")
}
async function clickTimelineAddButton(kind) {
  let addButton = findTimelineAddButton(kind);
  return !(!addButton
      || addButton.disabled
      || addButton.closest?.(".profile-item-container")
        && !await (0, _profileItemReady.waitForOracleProfileItemReady)(kind, "add", addButton.id))
    && false !== addButton.isConnected
    && findTimelineAddButton(kind) === addButton
    && !addButton.disabled
    && (addButton.click(), true)
}
function normalizeText2(text) {
  return "string" == typeof text ? text.replace(/\s+/g, " ").trim().toLowerCase() : ""
}
function normalizeProfileItemValue(value, kind) {
  let normalized = normalizeText2(value);
  if ("skill" === kind) {
    if ("sqlalchemy" === normalized) return "sql alchemy";
    if ("python programming language" === normalized) return "python"
  }
  return normalized
}
function splitSkillValues(rawSkills) {
  let rawValues = Array.isArray(rawSkills) ? rawSkills : rawSkills ? [rawSkills] : [],
    skills = [];
  for (let rawValue of rawValues) {
    let segments = [],
      text = "string" == typeof rawValue ? rawValue : `${rawValue ?? ""}`,
      parenDepth = 0,
      segmentStart = 0;
    for (let i = 0; i < text.length; i++) {
      let character = text[i];
      "(" === character
        ? parenDepth++
        : ")" === character
          ? parenDepth = Math.max(0, parenDepth - 1)
          : 0 === parenDepth && /[,;\n]/.test(character) && (segments.push(text.slice(segmentStart, i)), segmentStart = i + 1)
    }
    for (let segment of (segments.push(text.slice(segmentStart)), segments)) {
      let skill = segment.replace(/\s+/g, " ").trim();
      skill && !skills.includes(skill) && skills.push(skill)
    }
  }
  return skills
}
function isElementVisible(element) {
  if (!element || "isConnected" in element && false === element.isConnected) return false;
  let rect = "function" == typeof element.getBoundingClientRect ? element.getBoundingClientRect() : null;
  if (rect && (rect.width <= 0 || rect.height <= 0)) return false;
  if ("undefined" != typeof window && "function" == typeof window.getComputedStyle) {
    let computedStyle = window.getComputedStyle(element);
    if ("none" === computedStyle.display || "hidden" === computedStyle.visibility || "0" === computedStyle.opacity) return false
  }
  return true
}
function findProfileItemBlock(title) {
  let titles = "Languages" === title ? ["Languages", "Language Skills", "Language"] : [title, "Technical Skills"],
    titleConditions = titles.map(titleText => {
        let lowerTitle = titleText.toLowerCase();
        return`
          normalize-space()='${titleText}'
          or translate(normalize-space(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz')='${lowerTitle}'
        `
      })
      .join(" or ");
  return (0, _xpath.getFirstOrderedNode)(`//apply-flow-block[
        .//*[contains(@class, 'apply-flow-block__header')]//*[
          ${titleConditions}
        ]
        or .//apply-flow-block-title//*[
          ${titleConditions}
        ]
      ]`)
    || null
}
function findSkillsBlock() {
  return findProfileItemBlock("Skills")
}
function findLanguagesBlock() {
  return findProfileItemBlock("Languages")
}
function findAddSkillButton(block) {
  let tileButton = (0, _xpath.getFirstOrderedNode)(
      `.//button[
        contains(@class, 'apply-flow-profile-item-tile__new-tile')
        and contains(
          translate(normalize-space(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'),
          'add'
        )
        and contains(
          translate(normalize-space(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'),
          'skill'
        )
      ]`,
      block
    )
    || null;
  return tileButton && isElementVisible(tileButton)
    ? tileButton
    : (0, _xpath.getFirstOrderedNode)(
        `.//button[
        not(ancestor::form)
        and not(ancestor::*[@role='dialog'])
        and not(ancestor::*[contains(@class, 'app-dialog')])
        and not(ancestor::*[contains(@class, 'timeline-form-dialog')])
        and contains(
          translate(normalize-space(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'),
          'add'
        )
        and contains(
          translate(normalize-space(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'),
          'skill'
        )
      ]`,
        block
      )
      || null
}
async function fillSkills(skills) {
  let skillNames = splitSkillValues(skills).slice(0, 10);
  if (logOracleFlow("profile-item:skills-start", { requestedCount: skillNames.length }),
    0 === skillNames.length) return false;
  let skillsBlock = findSkillsBlock();
  if (!skillsBlock) return logOracleFlow("profile-item:stopped", { kind: "skill", reason: "section-unavailable" }),
    false;
  let addedCount = 0;
  for (let skill of skillNames) {
    if (await addProfileItem(skillsBlock, skill, "skill")) {
      addedCount += 1, await (0, _delay.delay)(200);
      continue
    }
    break
  }
  if (addedCount !== skillNames.length
    || 0 !== getOpenEditorContents(skillsBlock).length
    || hasVisibleValidation(skillsBlock)) return false;
  for (let expectedSkill of skillNames)
    if (!await isProfileItemSaved(skillsBlock, expectedSkill, "skill")) return false;
  return true
}
function splitLanguageValues(rawLanguages) {
  let rawValues = Array.isArray(rawLanguages) ? rawLanguages : rawLanguages ? [rawLanguages] : [],
    languages = [];
  for (let rawValue of rawValues) {
    let parts = "string" == typeof rawValue ? rawValue.split(/[,;\n]+/) : [`${rawValue ?? ""}`];
    for (let part of parts) {
      let language = part.replace(/\s+/g, " ").trim();
      language && !languages.includes(language) && languages.push(language)
    }
  }
  return languages
}
function isProfileItemNameInput(input, kind) {
  let fieldName = normalizeFieldKey(input.getAttribute("name"));
  if ("language" === kind) return "contentitemid" === fieldName;
  let rowLabel = normalizeText2(input.closest(".input-row")?.querySelector(".input-row__label")?.textContent)
    .replace(
      /\*/g,
      ""
    )
    .trim();
  return "skill type" !== rowLabel
    && ("speciality" === fieldName
      ? "skill" === rowLabel && "combobox" === input.role
      : ["skill", "skills", "skillname"].includes(fieldName))
}
function isElementRendered(element) {
  return !element.closest('[hidden], [aria-hidden="true"], [inert]')
    && element.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) !== false
    && isElementVisible(element)
}
function getEditorContent(input, block) {
  let content = input.closest(".profile-item-content"),
    container = content?.closest(".profile-item-container");
  return input.isConnected
    && block.isConnected
    && content
    && container
    && block.contains(container)
    && content.closest("apply-flow-block") === block
    && input.closest(".profile-item-content--form")?.closest(".profile-item-content") === content
    && isElementRendered(content)
    ? content
    : null
}
function getOpenEditorContents(block) {
  return Array.from(block.querySelectorAll(".profile-item-content"))
    .filter(content => content.closest("apply-flow-block") === block
      && !!content.querySelector(".profile-item-content--form")
      && isElementRendered(content))
}
function hasSavedProfileItemTile(block, value) {
  let kind = findSkillsBlock() === block ? "skill" : "language",
    normalizedValue = normalizeProfileItemValue(value, kind);
  return !!block.isConnected
    && !!normalizedValue
    && Array.from(block.querySelectorAll("article.apply-flow-profile-item-tile"))
      .some(tile => {
        if (tile.closest("apply-flow-block") !== block
          || tile.closest(".profile-item-content--form")
          || !isElementRendered(tile)
          || tile.classList.contains("apply-flow-profile-item-tile--invalid")
          || tile.matches('[data-profile-item-invalid="true"], [aria-invalid="true"]')
          || tile.querySelector('[data-profile-item-invalid="true"], [aria-invalid="true"]'))
          return false;
        let summaryTitles = Array.from(tile.querySelectorAll(".apply-flow-profile-item-tile__summary-title"))
          .filter(summaryTitle => summaryTitle.closest("article.apply-flow-profile-item-tile") === tile && isElementRendered(summaryTitle));
        return 1 === summaryTitles.length && normalizeProfileItemValue(summaryTitles[0].textContent, kind) === normalizedValue
      })
}
function hasVisibleValidation(block) {
  return Array.from(block.querySelectorAll('.input-row__validation, .input-row--invalid, [aria-invalid="true"], [data-profile-item-invalid="true"], .apply-flow-profile-item-tile--invalid'))
    .some(indicator => isElementRendered(indicator)
      && (!indicator.classList.contains("input-row__validation") || !!indicator.textContent?.trim()))
}
function findAddLanguageButton(block) {
  let tileButton = (0, _xpath.getFirstOrderedNode)(
      ".//button[contains(@class, 'apply-flow-profile-item-tile__new-tile') and contains(translate(normalize-space(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'add language')]",
      block
    )
    || null;
  return tileButton && isElementVisible(tileButton)
    ? tileButton
    : (0, _xpath.getFirstOrderedNode)(
        `.//button[
        not(ancestor::form)
        and not(ancestor::*[@role='dialog'])
        and not(ancestor::*[contains(@class, 'app-dialog')])
        and not(ancestor::*[contains(@class, 'timeline-form-dialog')])
        and not(contains(@class, 'app-dialog__footer-button'))
        and not(contains(@class, 'save-btn'))
        and not(contains(@class, 'cancel-btn'))
        and contains(
          translate(normalize-space(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'),
          'add language'
        )
      ]`,
        block
      )
      || null
}
function findProfileItemNameInput(section, kind) {
  let inputs = (0, _xpath.getOrderedNodes)(".//input[not(@type='hidden') and not(@type='file')]", section),
    nameInputs = inputs.filter(input => section.contains(input)
      && isElementRendered(input)
      && isProfileItemNameInput(input, kind)
      && !!getEditorContent(input, section));
  return 1 === nameInputs.length ? nameInputs[0] : null
}
function findEditorFooterButton(nameInput, section, kind, buttonType = "save") {
  let editorContent = getEditorContent(nameInput, section);
  if (!editorContent || findProfileItemNameInput(section, kind) !== nameInput) return null;
  let profileItem = editorContent.closest(".standard-apply-flow-profile-item"),
    itemContainer = profileItem?.closest(".profile-item-container");
  if (!profileItem
    || !itemContainer
    || editorContent.parentElement !== profileItem
    || profileItem.closest("apply-flow-block") !== section
    || !section.contains(itemContainer)
    || nameInput.closest(".profile-item-container") !== itemContainer)
    return null;
  let profileItems = Array.from(itemContainer.querySelectorAll(".standard-apply-flow-profile-item"))
    .filter(item => item.closest(".profile-item-container") === itemContainer && isElementRendered(item));
  if (1 !== profileItems.length || profileItems[0] !== profileItem) return null;
  let editorContents = Array.from(profileItem.querySelectorAll(":scope > .profile-item-content"))
      .filter(content => !!content.querySelector(".profile-item-content--form") && isElementRendered(content)),
    footers = Array.from(profileItem.querySelectorAll(":scope > .profile-item-footer")).filter(isElementRendered);
  if (1 !== editorContents.length || editorContents[0] !== editorContent || 1 !== footers.length) return null;
  let footer = footers[0],
    footerButtons = Array.from(footer.querySelectorAll(`button.${buttonType}-btn`))
      .filter(button => button.closest(".profile-item-footer") === footer
        && button.closest(".standard-apply-flow-profile-item") === profileItem
        && isElementRendered(button)
        && !button.matches(":disabled")
        && !button.closest('[aria-disabled="true"]'));
  return 1 === footerButtons.length ? footerButtons[0] : null
}
async function waitForProfileItemSaved(section, value, kind) {
  let startedAt = Date.now(),
    normalizedValue = normalizeText2(value),
    isSaveSettled = () => section.isConnected
      && !!normalizedValue
      && 0 === getOpenEditorContents(section).length
      && !hasVisibleValidation(section)
      && (hasSavedProfileItemTile(section, value)
        || "skill" === kind && !!section.querySelector(".apply-flow-profile-item-tile")),
    isComplete = false;
  for (; section.isConnected && Date.now() - startedAt < 6e3;) {
    let isSettled = await (0, _observer.waitForCondition)(isSaveSettled, {
      timeout: Math.max(0, 6e3 - (Date.now() - startedAt)),
      interval: 200,
      observeTarget: section
    });
    if (!isSettled) break;
    if (await isProfileItemSaved(section, value, kind) && isSaveSettled()) {
      isComplete = true;
      break
    }
    let remainingMs = 6e3 - (Date.now() - startedAt);
    if (remainingMs <= 0) break;
    await (0, _delay.delay)(Math.min(200, remainingMs))
  }
  return logOracleFlow("profile-item:save-readback", {
    kind: kind,
    complete: isComplete,
    elapsedMs: Date.now() - startedAt,
    sectionConnected: section.isConnected,
    openEditors: getOpenEditorContents(section).length,
    validation: hasVisibleValidation(section),
    matchingCard: hasSavedProfileItemTile(section, value)
  }),
    isComplete
}
async function isProfileItemSaved(section, value, kind) {
  if (hasSavedProfileItemTile(section, value)) return true;
  if ("skill" !== kind || !section.isConnected || getOpenEditorContents(section).length) return false;
  try {
    let skillOptions = await (0, _messaging.sendToBackground)({ name: "readOracleSkillOptions" });
    if (!section.isConnected || getOpenEditorContents(section).length || hasVisibleValidation(section)) return false;
    let matchingSavedSkills = skillOptions?.saved?.filter(savedSkill => normalizeProfileItemValue(savedSkill.value, kind) === normalizeProfileItemValue(value, kind))
      || [];
    if (1 !== matchingSavedSkills.length) return false;
    let matchingTiles = Array.from(section.querySelectorAll(".apply-flow-profile-item-tile"))
      .filter(tile => tile.id === matchingSavedSkills[0].id && isElementRendered(tile));
    return 1 === matchingTiles.length
  } catch {
    return false
  }
}
async function addProfileItem(section, value, kind) {
  let stopWithReason = reason => (logOracleFlow(
    "profile-item:stopped",
    { kind: kind, reason: reason, sectionConnected: section.isConnected }
  ),
    false);
  if (await isProfileItemSaved(section, value, kind)) return true;
  let nameInput = findProfileItemNameInput(section, kind),
    clickedRecommendation = false;
  if (!nameInput) {
    if (getOpenEditorContents(section).length > 0) return stopWithReason("existing-editor");
    if ("skill" === kind) {
      let recommendationButtons = Array.from(section.querySelectorAll("button.skill-desired__button, button.skill__recommendation-button"))
        .filter(button => button.closest("apply-flow-block") === section
          && isElementRendered(button)
          && !button.disabled
          && !button.closest('[aria-disabled="true"]')
          && normalizeText2(button.textContent) === normalizeText2(value));
      if (recommendationButtons.length > 1) return stopWithReason("ambiguous-recommendation");
      if (1 === recommendationButtons.length
        && (clickedRecommendation = true,
          (0, _dom.triggerEvents)(recommendationButtons[0], ["click"]),
          await (0, _observer.waitForCondition)(
            () => {
              let recommendedInput = findProfileItemNameInput(section, kind);
              return !!recommendedInput
                && !recommendedInput.disabled
                && !recommendedInput.closest('[aria-disabled="true"]')
                && 1 === getOpenEditorContents(section).length
                && (!recommendedInput.readOnly || normalizeText2(recommendedInput.value) === normalizeText2(value))
            },
            { timeout: 4e3, interval: 100, observeTarget: section }
          ),
          !(nameInput = findProfileItemNameInput(section, kind))))
        return await waitForProfileItemSaved(section, value, kind)
    }
    if (!nameInput) {
      let addButton = "language" === kind ? findAddLanguageButton(section) : findAddSkillButton(section);
      if (!addButton || !section.contains(addButton) || !isElementRendered(addButton)) return stopWithReason("add-button-unavailable");
      (0, _dom.triggerEvents)(addButton, ["click"]),
        await (0, _observer.waitForCondition)(
          () => !!findProfileItemNameInput(section, kind),
          { timeout: 4e3, interval: 100, observeTarget: section }
        ),
        nameInput = findProfileItemNameInput(section, kind)
    }
  }
  if (!nameInput) return stopWithReason("name-input-unavailable");
  let editorContent = getEditorContent(nameInput, section),
    isPrefilledByRecommendation = clickedRecommendation && nameInput.readOnly && normalizeText2(nameInput.value) === normalizeText2(value);
  if (!editorContent
    || 1 !== getOpenEditorContents(section).length
    || nameInput.matches(":disabled")
    || nameInput.readOnly && !isPrefilledByRecommendation
    || nameInput.closest('[aria-disabled="true"]'))
    return stopWithReason("editor-unavailable");
  let editorParent = editorContent.parentElement,
    itemContainer = editorContent.closest(".profile-item-container"),
    isEditorStable = () => getEditorContent(nameInput, section) === editorContent
      && editorContent.parentElement === editorParent
      && editorContent.closest(".profile-item-container") === itemContainer,
    isSaved = false;
  try {
    if (isPrefilledByRecommendation) ;
    else if ("language" === kind || "combobox" === nameInput.role) {
      if (!await fillSelectField(nameInput, value)) return stopWithReason("selection-unconfirmed")
    } else {
      if (!["text", "search"].includes(nameInput.type)) return stopWithReason("unsupported-name-input");
      nameInput.focus(),
        setNativeInputValue(nameInput, value),
        nameInput.dispatchEvent(new Event("input", { bubbles: true })),
        nameInput.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(100)
    }
    if (!isEditorStable()
      || normalizeProfileItemValue(nameInput.value, kind) !== normalizeProfileItemValue(value, kind)
      || "true" === nameInput.getAttribute("aria-invalid")
      || !nameInput.checkValidity())
      return stopWithReason("name-commit-unconfirmed");
    let saveButton = findEditorFooterButton(nameInput, section, kind);
    if (!saveButton) return stopWithReason("save-button-unavailable");
    return (0, _dom.triggerEvents)(saveButton, ["click"]),
      isSaved = await waitForProfileItemSaved(section, value, kind)
  } finally {
    if (!isSaved && isEditorStable()) {
      let cancelButton = findEditorFooterButton(nameInput, section, kind, "cancel");
      cancelButton
        && ((0, _dom.triggerEvents)(cancelButton, ["click"]),
          await (0, _observer.waitForCondition)(
            () => !isElementRendered(editorContent),
            { timeout: 2e3, interval: 100, observeTarget: section }
          ))
    }
  }
}
async function fillLanguages(languages) {
  let languageNames = splitLanguageValues(languages).slice(0, 10);
  if (0 === languageNames.length) return false;
  let languagesSection = findLanguagesBlock();
  if (!languagesSection) return false;
  let addedCount = 0;
  for (let language of languageNames)
    if (await addProfileItem(languagesSection, language, "language")) addedCount += 1, await (0, _delay.delay)(200);
    else break;
  return addedCount === languageNames.length
    && 0 === getOpenEditorContents(languagesSection).length
    && !hasVisibleValidation(languagesSection)
    && languageNames.every(expectedLanguage => hasSavedProfileItemTile(languagesSection, expectedLanguage))
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  return (0, _quickResumeImport.hasOracleQuickResumeImportSlot)()
    ? (0, _quickResumeImport.uploadOracleQuickResumeImport)(
      await (0, _answer.fetchPdfAsBlob)(resumeInfo),
      updateFieldRequiredStatus,
      updateFilledProgress
    )
    : hasAttachmentSlot("resume")
      ? await replaceAttachment(
        "resume",
        await (0, _answer.fetchPdfAsBlob)(resumeInfo),
        updateFieldRequiredStatus,
        updateFilledProgress
      )
      : (console.warn("[oraclecloud][resume] visible attachment slot unavailable"),
        false)
}
let ATTACHMENT_SLOTS = {
  resume: {
    rootSelector: "resume-upload-button",
    fieldLabel: "Resume/CV",
    logKey: "resume"
  },
  coverLetter: {
    rootSelector: "cover-letter-upload-button",
    fieldLabel: "Cover Letter",
    logKey: "cover-letter"
  }
};
function getAttachmentRoot(slotKey) {
  let root = document.querySelector(ATTACHMENT_SLOTS[slotKey].rootSelector),
    visibleRoot = root instanceof HTMLElement && isElementVisible2(root) ? root : null;
  return visibleRoot
}
function getAttachmentFileInput(slotKey) {
  let root = getAttachmentRoot(slotKey);
  if (!root) return null;
  let fileInput = root.querySelector('input[type="file"]') || (0, _xpath.getFirstOrderedNode)(".//input[@type='file']", root);
  return fileInput
}
function getFilledAttachment(slotKey) {
  let root = getAttachmentRoot(slotKey);
  if (!root) return null;
  let filledElement = root.querySelector(".attachment-upload-button__filled")
      || (0, _xpath.getFirstOrderedNode)(
        ".//div[contains(@class,'attachment-upload-button__filled')]",
        root
      ),
    visibleFilled = isElementVisible2(filledElement) ? filledElement : null;
  return visibleFilled
}
function getAttachmentUploadButton(slotKey) {
  let root = getAttachmentRoot(slotKey);
  if (!root) return null;
  let uploadButton = root.querySelector(".attachment-upload-button")
    || (0, _xpath.getFirstOrderedNode)(".//div[contains(@class,'attachment-upload-button')]", root);
  return isElementVisible2(uploadButton) ? uploadButton : null
}
function getAttachmentLabel(slotKey) {
  let root = getAttachmentRoot(slotKey);
  if (!root) return null;
  let label = root.querySelector(".attachment-upload-button__label, .file-form-element__label, .attachment-upload-button-mobile__label")
    || (0, _xpath.getFirstOrderedNode)(
      `.//label[
          contains(@class,'attachment-upload-button__label')
          or contains(@class,'file-form-element__label')
          or contains(@class,'attachment-upload-button-mobile__label')
        ]`,
      root
    );
  return isElementVisible2(label) ? label : null
}
function getAttachmentRemoveButton(slotKey) {
  let filledAttachment = getFilledAttachment(slotKey);
  if (!filledAttachment) return null;
  let removeLabel = "resume" === slotKey ? "Remove Resume" : "Remove Cover Letter",
    removeButtons = Array.from(filledAttachment.querySelectorAll("button.attachment-upload-button__bottom-button"))
      .filter(button => {
        if (button.disabled || button.closest('[inert], [aria-disabled="true"]') || !isElementVisible2(button)) return false;
        let buttonText = button.textContent?.replace(/\s+/g, " ").trim();
        return "Remove" === buttonText
          || button.getAttribute("aria-label")?.includes("Remove attachment")
          || buttonText === removeLabel && /\bclick\s*:\s*removeFile\b/.test(button.getAttribute("data-bind") || "")
      });
  return 1 === removeButtons.length ? removeButtons[0] : null
}
function hasAttachmentSlot(slotKey) {
  let uploadButton = getAttachmentUploadButton(slotKey);
  return !!(uploadButton && getAttachmentFileInput(slotKey)) || !!getFilledAttachment(slotKey)
}
function getOracleResumeAttachmentProgress() {
  let resumeRoot = getAttachmentRoot("resume");
  if (!resumeRoot || !hasAttachmentSlot("resume")) return null;
  let fileInput = getAttachmentFileInput("resume"),
    hasRequiredStar = Array.from(resumeRoot.querySelectorAll(".attachment-upload-button__drag-and-drop-label--required, .attachment-upload-button__drag-and-drop-label--required-star, .attachment-upload-button-mobile__label--required-star"))
      .some(isElementVisible2),
    label = getAttachmentLabel("resume");
  return fileInput?.required
    || fileInput?.getAttribute("aria-required") === "true"
    || hasRequiredStar
    || label?.textContent?.trim().endsWith("*")
    ? {
      field: { label: ATTACHMENT_SLOTS.resume.fieldLabel, required: true, type: "file" },
      filled: !!getFilledAttachment("resume")
    }
    : null
}
function hasOracleCoverLetterSlot() {
  return hasAttachmentSlot("coverLetter")
}
async function confirmDeleteDialog() {
  let deleteButton = (0, _xpath.getFirstOrderedNode)(`//div[@role='dialog' or contains(@class,'app-dialog') or contains(@class,'oj-dialog')]
        //button[
          normalize-space()='Delete'
          or normalize-space()='DELETE'
          or @data-qa='confirmDelete'
          or @data-qa='confirmDeleteButton'
        ]`)
    || null;
  deleteButton
    && ((0, _dom.triggerEvents)(deleteButton, ["click", "mousedown", "mouseup"]),
      await (0, _delay.delay)(200))
}
async function removeExistingAttachment(slotKey) {
  let filledAttachment = getFilledAttachment(slotKey);
  if (!filledAttachment) return true;
  let removeButton = getAttachmentRemoveButton(slotKey);
  if (!removeButton) return false;
  (0, _dom.triggerEvents)(removeButton, ["click", "mousedown", "mouseup"]),
    removeButton.click?.(),
    await (0, _delay.delay)(150),
    await confirmDeleteDialog();
  let isRemoved = await (0, _observer.waitForCondition)(
    () => !!getAttachmentLabel(slotKey),
    { timeout: 1e4, interval: 200, observeTarget: document.body }
  );
  return isRemoved
}
async function replaceAttachment(slotKey, dataTransfer, updateFieldRequiredStatus, updateFilledProgress) {
  let isDeleted = await removeExistingAttachment(slotKey);
  if (!isDeleted) return console.warn(`[oraclecloud][${ATTACHMENT_SLOTS[slotKey].logKey}] delete failed, skip upload`),
    false;
  await (0, _observer.waitForCondition)(
    () => !!getAttachmentLabel(slotKey) && !!getAttachmentFileInput(slotKey),
    { timeout: 5e3, interval: 100, observeTarget: document.body }
  );
  let fileInput = getAttachmentFileInput(slotKey);
  if (!fileInput?.files)
    return console.warn(`[oraclecloud][${ATTACHMENT_SLOTS[slotKey].logKey}] input unavailable after delete`),
      false;
  fileInput.files = dataTransfer.files,
    fileInput.dispatchEvent(new Event("change", { bubbles: true, cancelable: false }));
  let isUploaded = await (0, _observer.waitForCondition)(
    () => !!getFilledAttachment(slotKey),
    { timeout: 1e4, interval: 200, observeTarget: document.body }
  );
  return !!isUploaded
    && (updateFieldRequiredStatus({ label: ATTACHMENT_SLOTS[slotKey].fieldLabel, required: true, type: "file" }),
      updateFilledProgress(ATTACHMENT_SLOTS[slotKey].fieldLabel),
      true)
}
async function uploadCoverLetter(coverLetterInfo, updateFieldRequiredStatus, updateFilledProgress) {
  return hasAttachmentSlot("coverLetter")
    ? await replaceAttachment(
      "coverLetter",
      await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetterInfo),
      updateFieldRequiredStatus,
      updateFilledProgress
    )
    : (console.warn("[oraclecloud][cover-letter] visible attachment slot unavailable"),
      false)
}
function findOracleCoverLetterInput() {
  return getAttachmentFileInput("coverLetter")
}
async function fillCountry(country, providedInput, options = {}) {
  let countryValue = (0, _answer2.resolveOracleCountryValue)(country);
  if (!countryValue) return false;
  let countryInput = providedInput || (0, _xpath.getFirstOrderedNode)('.//input[@name="country" or @id="country-12"]');
  if (!countryInput || !isElementVisible2(countryInput) || !isInteractive(countryInput)) return false;
  let previousValue = countryInput.value,
    hasDependentDropdowns = hasDependentDropdownHint(countryInput),
    shouldRefreshDependents = options.refreshDependentAddress && !!normalizeText(previousValue) && hasDependentDropdowns;
  if (logOracleFlow("country:dependent-reset:decision", {
    refreshRequested: !!options.refreshDependentAddress,
    hasExistingCountry: !!normalizeText(previousValue),
    hasDependentDropdownHint: hasDependentDropdowns,
    willRefresh: shouldRefreshDependents
  }),
    shouldRefreshDependents) {
    let isReset = await resetDependentAddress(countryInput);
    if (!isReset) return false;
    if (!providedInput) {
      let refreshedInput = (0, _xpath.getFirstOrderedNode)('.//input[@name="country" or @id="country-12"]');
      if (!refreshedInput || !isElementVisible2(refreshedInput)) return logOracleFlow("country:dependent-reset:country-input-missing"),
        false;
      countryInput = refreshedInput
    }
  }
  if (!isInteractive(countryInput)) return false;
  let isSelected = await fillSelectField(countryInput, countryValue, "country");
  return !!isInteractive(countryInput)
    && (!!isSelected
      || (shouldRefreshDependents
        ? logOracleFlow("country:dependent-reset:selection-failed")
        : await restoreCountryValue(countryInput, previousValue),
        false))
}
async function restoreCountryValue(input, previousValue) {
  let trimmedValue = previousValue.trim();
  if (trimmedValue) {
    if (await dismissDropdown(input),
      isSelectValueCommitted(input, trimmedValue, "country")) return true;
    let isReselected = await fillSelectField(input, trimmedValue, "country");
    if (isReselected) return true;
    let isPreserved = await restoreRawInputValue(input, previousValue);
    return console.warn("[oraclecloud][country] failed to verify semantic restore; preserved the original value conservatively"),
      isPreserved
  }
  simulateTextInput(input, ""), await dismissDropdown(input);
  let isCleared = "" === normalizeText(input.value);
  return !trimmedValue && !!isCleared
    || (console.warn("[oraclecloud][country] failed to clear the failed query"),
      isCleared)
}
async function restoreRawInputValue(input, value) {
  return simulateTextInput(input, value),
    input.dispatchEvent(new Event("change", { bubbles: true })),
    input.dispatchEvent(createKeyboardEvent("keydown", "Escape")),
    input.dispatchEvent(createKeyboardEvent("keyup", "Escape")),
    input.blur(),
    await (0, _delay.delay)(50),
    normalizeText(input.value) === normalizeText(value)
}
function isElementVisible2(element) {
  if (!element) return false;
  let supportsCheckVisibility = "function" == typeof element.checkVisibility;
  return supportsCheckVisibility ? element.checkVisibility() ?? false : !!element.offsetParent
}
async function proceedOracleJobDetailToApply() {
  let startUrl = new URL(window.location.href);
  if ((0, _url.isOracleApplyPath)(startUrl.pathname)) return true;
  if (!(0, _url.isOracleJobDetailPath)(startUrl.pathname)) return false;
  let findApplyNowButton = () => (0, _xpath.getFirstOrderedNode)("//button[normalize-space()='APPLY NOW' or normalize-space()='Apply Now']")
      || (0, _xpath.getFirstOrderedNode)("//a[normalize-space()='APPLY NOW' or normalize-space()='Apply Now']")
      || (0, _xpath.getFirstOrderedNode)("//*[@role='button' and (normalize-space()='APPLY NOW' or normalize-space()='Apply Now')]"),
    applyNowButton = null;
  for (let attempt = 0; attempt <= 40; attempt++) {
    let currentUrl = new URL(window.location.href);
    if (currentUrl.origin !== startUrl.origin || currentUrl.pathname !== startUrl.pathname) return false;
    let candidate = findApplyNowButton();
    if (candidate
      && false !== candidate.isConnected
      && isElementVisible2(candidate)
      && !candidate.disabled
      && candidate.getAttribute?.("aria-disabled") !== "true") {
      applyNowButton = candidate;
      break
    }
    attempt < 40 && await (0, _delay.delay)(200)
  }
  if (!applyNowButton) return console.warn("[oraclecloud] job-detail: apply-now button unavailable"),
    false;
  try {
    applyNowButton.scrollIntoView({ block: "center", inline: "center" })
  } catch {}
  applyNowButton instanceof HTMLAnchorElement
    && applyNowButton.href
    && (0, _url.isOracleApplyPath)(new URL(applyNowButton.href, window.location.origin).pathname)
    ? (console.info("[oraclecloud] job-detail: apply-now dispatch", { route: "anchor-navigation" }),
      window.location.href = applyNowButton.href)
    : (console.info("[oraclecloud] job-detail: apply-now dispatch", { route: "native-click" }),
      applyNowButton.click?.());
  for (let pollIndex = 0; pollIndex < 80; pollIndex++) {
    await (0, _delay.delay)(200);
    let pathname = new URL(window.location.href).pathname,
      isApplyPath = (0, _url.isOracleApplyPath)(pathname),
      hasApplyFlow = !!(0, _xpath.getFirstOrderedNode)("//apply-flow-block | //section[contains(@class, 'email-verification')] | //quick-email-verification-form")
        || !!(0, _xpath.getFirstOrderedNode)("//button[@data-automation-id='pageFooterNextButton']");
    if (isApplyPath && hasApplyFlow) return await (0, _delay.delay)(500), true
  }
  return console.warn("[oraclecloud] job-detail: clicked apply-now but did not enter apply flow"),
    false
}
function getEmailGateIdentityInputs() {
  return (0, _xpath.getOrderedNodes)(`//quick-email-verification-form//input[@type='email' or @name='primary-email' or @name='email' or @aria-label='Email Address' or (@type='tel' and contains(@class, 'phone-row__input'))]
     | //section[contains(@class, 'email-verification')]//input[@type='email' or @name='primary-email' or @name='email' or @aria-label='Email Address' or (@type='tel' and contains(@class, 'phone-row__input'))]`)
    .filter(input => false !== input.isConnected
      && !input.disabled
      && !input.readOnly
      && !input.closest?.(".input-row--invisible")
      && input.checkVisibility())
}
function getPhoneCountryCodeDropdown(phoneInput) {
  return phoneInput.closest(".input-row")?.querySelector("#country-codes-dropdownphone-number") || null
}
async function waitForOracleEmailGateReady() {
  return !!(0, _url.isOracleEmailGatePath)(new URL(window.location.href).pathname)
    && (0, _observer.waitForCondition)(
      () => {
        let identityInputs = getEmailGateIdentityInputs();
        if (1 !== identityInputs.length) return false;
        let identityInput = identityInputs[0];
        if ("tel" === identityInput.type) {
          let countryCodeDropdown = getPhoneCountryCodeDropdown(identityInput);
          if (!identityInput.getAttribute("aria-label")?.trim()
            || !countryCodeDropdown?.isConnected
            || countryCodeDropdown.disabled
            || countryCodeDropdown.readOnly
            || !countryCodeDropdown.checkVisibility()
            || !countryCodeDropdown.labels?.[0]?.textContent?.trim())
            return false
        } else if (!identityInput.labels?.[0]?.textContent?.trim()) return false;
        let verificationForm = identityInput.closest("quick-email-verification-form"),
          legalDisclaimer = verificationForm?.querySelector("legal-disclaimer");
        if (legalDisclaimer) {
          let consentCheckbox = legalDisclaimer.querySelector('input[type="checkbox"]');
          if (!consentCheckbox?.isConnected || !consentCheckbox.labels?.[0]?.textContent?.trim()) return false
        }
        return true
      },
      { timeout: 8e3, interval: 100, observeTarget: document.body }
    )
}
async function proceedOracleEmailGateStep(answers) {
  let currentUrl = new URL(window.location.href);
  if (!(0, _url.isOracleEmailGatePath)(currentUrl.pathname)) return false;
  let identityInputs = getEmailGateIdentityInputs(),
    identityInput = 1 === identityInputs.length ? identityInputs[0] : null,
    identityValue = identityInput?.value?.trim() || "";
  if (!identityValue
    || identityInput?.checkValidity?.() === false
    || identityInput?.getAttribute?.("aria-invalid") === "true")
    return console.warn("[oraclecloud] email-gate: identity not ready, skip next-step"),
      false;
  if ("tel" === identityInput.type) {
    let countryCodeDropdown = getPhoneCountryCodeDropdown(identityInput),
      legalDisclaimer = identityInput.closest("quick-email-verification-form")?.querySelector("legal-disclaimer"),
      consentCheckbox = legalDisclaimer?.querySelector('input[type="checkbox"]');
    if (!countryCodeDropdown?.isConnected
      || countryCodeDropdown.disabled
      || countryCodeDropdown.readOnly
      || !countryCodeDropdown.checkVisibility()
      || !countryCodeDropdown.value.trim()
      || "true" === countryCodeDropdown.getAttribute("aria-invalid")
      || "true" === countryCodeDropdown.getAttribute("aria-expanded")
      || legalDisclaimer && (!consentCheckbox?.checked || "true" === consentCheckbox.getAttribute("aria-invalid")))
      return false;
    if (answers) {
      let phoneNumber = answers["Phone Number"],
        phoneCountryCode = answers["Phone Country Code"];
      if ("string" != typeof phoneNumber
        || !phoneNumber.replace(/\D/g, "")
        || phoneNumber.replace(/\D/g, "") !== identityValue.replace(/\D/g, "")
        || 0 !== (0, _answer2.findOracleSelectOptionIndex)(
          phoneCountryCode,
          [countryCodeDropdown.value],
          "Phone Country Code"
        ))
        return false
    }
  }
  let findNextButton = () => {
      let nextButtons = (0, _xpath.getOrderedNodes)(`//button[@data-automation-id='pageFooterNextButton' or @data-automation-id='bottom-navigation-next-button'
        or translate(normalize-space(@aria-label), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz')='next'
        or translate(normalize-space(@aria-label), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz')='continue'
        or translate(normalize-space(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz')='next'
        or translate(normalize-space(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz')='continue']`)
        .filter(button => false !== button.isConnected
          && !button.disabled
          && ("function" == typeof button.checkVisibility ? button.checkVisibility() : !!button.offsetParent));
      return 1 === nextButtons.length ? nextButtons[0] : null
    },
    nextButton = null;
  for (let attempt = 0; attempt < 15; attempt++) {
    let candidate = findNextButton();
    if (candidate) {
      let isVisible = "function" == typeof candidate.checkVisibility ? candidate.checkVisibility() : !!candidate.offsetParent;
      if (isVisible && !candidate.disabled) {
        nextButton = candidate;
        break
      }
    }
    await (0, _delay.delay)(200)
  }
  if (!nextButton) return console.warn("[oraclecloud] email-gate: next button unavailable"),
    false;
  try {
    nextButton.scrollIntoView({ block: "center", inline: "center" })
  } catch {}
  return nextButton.click(), true
}
