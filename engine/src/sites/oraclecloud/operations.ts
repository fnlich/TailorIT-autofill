import { sendToBackground } from "../../platform/messaging";
import { STATE_MAP } from "../../constants/general";
import { fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { fillChoicesNow, fillsWhen } from "../../fill/methods/fill-when";
import { triggerEvents } from "../../fill/methods/dom";
import { waitForCondition } from "../../fill/methods/observer";
import { isOraclePhoneCountryCodeField, isOracleNationalityField, isOracleSalarySelectField, isOracleAddressSelectField, findOracleSelectOptionIndex, getOracleStateSearchCode, matchesOracleResolvedAddress, resolveOracleCountryValue } from "./answer";
import { normalizeOracleStreetAddress } from "./address-operation";
import { readOracleSelectCommit } from "./field-progress";
import { hasOracleQuickResumeImportSlot, uploadOracleQuickResumeImport } from "./quick-resume-import";
import { isOracleApplyPath, isOracleJobDetailPath, isOracleEmailGatePath } from "./url";
import { runOracleEducationClientSearch } from "./education-client-search";
import { mapOracleEducationLovCandidates } from "./education-lov-candidates";
import { getOracleSchoolCatalogAlias } from "./school-catalog-alias";
import { getOracleActiveTimelineEditor } from "./timeline-form";
import { getOrderedNodes, getFirstOrderedNode } from "../../core/xpath";
import { transFormDateNumberToEg } from "../../utils/date";
import { delay } from "../../utils/delay";
import { readNativeCheckboxStroke } from "./checkbox-state";
import { fillOracleCanadianProvince } from "./canadian-province";
import { getOracleUsStateSearchContext, getOracleUsAddressGeographyContext, hasOracleUsAddressGeographyOptions } from "./us-address-geography";
import { clearOracleProfileItems } from "./profile-item-cleanup";
import { waitForOracleProfileItemReady } from "./profile-item-ready";
import { isOracleMultiSelectInput, getOracleMultiSelectContainer, getOracleMultiSelectValues } from "./multi-select";
import { COMBOBOX_OPTION_XPATH, LINK_INPUT_XPATH, ADD_LINK_BUTTON_XPATH, CLOSED_STABLE_MS, ATTACHMENT_SLOTS, DIALOG_SELECTOR, TIMELINE_BLOCK_X_PATH, TIMELINE_BLOCK_SELECTOR, DATE_PARTS, OPTION_X_PATH, STEP, KNOWN_DEGREE_KEYS, EDITOR_SELECTOR } from "../../constants/sites/oraclecloud";
export async function cleanEduAndExp(options: Record<string, any> = {
  education: true,
  experience: true
}) {
  const result = {
    education: true,
    experience: true
  };
  const emptyEducationDraftClasses = options.emptyEducationDraftClasses;
  const getEducationTimelineItems = () => Array.from(document.getElementsByClassName("beautiful-timeline-item")).filter(item => isElementVisible2(item) && Array.from(item.classList).some(className => /^beautiful-timeline-item--educations__\d+$/.test(className)));
  const isEmptyEducationDraft = item => item.getAttribute("data-profile-item-invalid") === "true" && Array.from(item.classList).filter(className => /^beautiful-timeline-item--educations__\d+$/.test(className)).length === 1 && emptyEducationDraftClasses?.some(draftClass => item.classList.contains(draftClass)) === true;
  if (emptyEducationDraftClasses && (!options.education || !emptyEducationDraftClasses.length || getEducationTimelineItems().length !== emptyEducationDraftClasses.length || !getEducationTimelineItems().every(isEmptyEducationDraft))) return {
    education: false,
    experience: false
  };
  const deadline = Date.now() + 60000;
  const getVisibleDialogs = () => Array.from(document.querySelectorAll(DIALOG_SELECTOR)).filter(isElementVisible2);
  for (const kind of ["experience", "education"]) {
    if (!options[kind]) continue;
    const regionXPath = kind === "education" ? "//div[@role='region' and (contains(@aria-label, 'Education') or normalize-space(@aria-label)='College / University' or normalize-space(@aria-label)='College / University Required')]" : "//div[@role='region' and (contains(@aria-label, 'Experience') or contains(@aria-label, 'Employment') or normalize-space(@aria-label)='Work History' or normalize-space(@aria-label)='Work History Required')]";
    const findSectionRegion = () => {
      const regions = getOrderedNodes(regionXPath, document);
      return regions.find(isElementVisible2) || (options.education && options.experience ? getOrderedNodes(TIMELINE_BLOCK_X_PATH, document).find(isElementVisible2) : null) || null;
    };
    let existingDialogs = new Set();
    const clickedConfirmButtons = new Set();
    if (!(!findSectionRegion() && Array.from(document.getElementsByClassName("beautiful-timeline-item")).some(item => isElementVisible2(item)))) {
      result[kind] = await clearOracleProfileItems({
        readItems: () => {
          const region = findSectionRegion();
          return region ? getOrderedNodes(".//article[contains(@class, 'apply-flow-profile-item-tile')]", region) : null;
        },
        confirmEmpty: async () => {
          await delay(200);
          const region = findSectionRegion();
          return !!region && getOrderedNodes(".//article[contains(@class, 'apply-flow-profile-item-tile')]", region).length === 0;
        },
        deleteItem: item => {
          if (Date.now() >= deadline) return false;
          const deleteButton = getFirstOrderedNode(".//button[contains(@class, 'apply-flow-profile-item-tile__delete-icon')]", item) as HTMLButtonElement;
          return !!deleteButton && !deleteButton.disabled && (existingDialogs = new Set(getVisibleDialogs()), clickedConfirmButtons.clear(), item.dispatchEvent(new MouseEvent("mouseover", {
            bubbles: true,
            cancelable: true
          })), deleteButton.click(), true);
        },
        confirmDelete: () => {
          for (const dialog of getVisibleDialogs()) {
            if (existingDialogs.has(dialog)) continue;
            const confirmButton = Array.from(dialog.querySelectorAll("button")).find(button => isElementVisible2(button) && !button.disabled && (/^delete$/i.test(button.textContent?.trim() || "") || /^(confirmDelete|confirmDeleteButton)$/.test(button.getAttribute("data-qa") || "")));
            if (confirmButton && !clickedConfirmButtons.has(confirmButton)) {
              clickedConfirmButtons.add(confirmButton);
              confirmButton.click();
            }
          }
        },
        waitForRemoval: checkRemoved => waitForCondition(checkRemoved, {
          timeout: Math.max(0, Math.min(5000, deadline - Date.now())),
          interval: 100,
          observeTarget: document.body
        })
      });
      if (!result[kind]) console.warn("[OracleCloud][Timeline] cleanup incomplete", {
        kind
      });
    }
  }
  const getVisibleTimelineItems = () => Array.from(document.getElementsByClassName("beautiful-timeline-item")).filter(item => isElementVisible2(item));
  const getTargetTimelineItems = () => getVisibleTimelineItems().filter(item => {
    if (options.education && options.experience) return true;
    const classNames = Array.from(item.classList);
    const isEducationItem = classNames.some(className => /^beautiful-timeline-item--educations__\d+$/.test(className));
    const isExperienceItem = classNames.some(className => /^beautiful-timeline-item--experiences__\d+$/.test(className));
    return isEducationItem !== isExperienceItem && (isEducationItem ? options.education : options.experience);
  });
  if (getVisibleTimelineItems().length > 0 && (options.education || options.experience)) {
    const hasSingleKindClasses = getVisibleTimelineItems().every(item => Array.from(item.classList).filter(className => /^beautiful-timeline-item--(?:educations|experiences)__\d+$/.test(className)).length === 1);
    if (options.education && options.experience || hasSingleKindClasses) {
      const timelineBlock = getVisibleTimelineItems()[0]?.closest(TIMELINE_BLOCK_SELECTOR);
      const isInteractable = element => element.isConnected && !element.closest('[hidden], [aria-hidden="true"], [inert]') && element.checkVisibility?.({
        checkOpacity: true,
        checkVisibilityCSS: true
      }) !== false && isElementVisible(element);
      const isTimelineBlockIntact = () => !!timelineBlock && isInteractable(timelineBlock) && getVisibleTimelineItems().every(item => item.closest(TIMELINE_BLOCK_SELECTOR) === timelineBlock) && (!emptyEducationDraftClasses || getEducationTimelineItems().every(isEmptyEducationDraft));
      let pendingDelete = null;
      let isAborted = false;
      const isCleared = isTimelineBlockIntact() && (await clearOracleProfileItems({
        readItems: () => isTimelineBlockIntact() ? getTargetTimelineItems() : null,
        confirmEmpty: async () => {
          await delay(200);
          return isTimelineBlockIntact() && getTargetTimelineItems().length === 0;
        },
        deleteItem: item => !!(!(Date.now() >= deadline) && isTimelineBlockIntact() && isInteractable(item)) && item.closest(TIMELINE_BLOCK_SELECTOR) === timelineBlock && (pendingDelete = {
          item,
          parent: item.parentElement,
          clicked: false
        }, isAborted = false, item.dispatchEvent(new MouseEvent("mouseover", {
          bubbles: true,
          cancelable: true
        })), true),
        confirmDelete: () => {
          if (!pendingDelete || pendingDelete.clicked || isAborted) return;
          const {
            item,
            parent
          } = pendingDelete;
          if (Date.now() >= deadline || !isTimelineBlockIntact() || !isInteractable(item) || item.parentElement !== parent || item.closest(TIMELINE_BLOCK_SELECTOR) !== timelineBlock) {
            isAborted = true;
            return;
          }
          const deleteIcons = Array.from(item.getElementsByClassName("beautiful-timeline-item__delete-icon")).filter(icon => icon.closest(".beautiful-timeline-item") === item);
          if (!deleteIcons.length) return;
          const deleteIcon = deleteIcons[0];
          if (deleteIcons.length !== 1 || deleteIcon.tagName !== "BUTTON" || deleteIcon.type !== "button" || !/\bclick\s*:\s*onDelete\b/.test(deleteIcon.getAttribute("data-bind") || "") || deleteIcon.matches(":disabled") || deleteIcon.closest('[aria-disabled="true"], [inert]') || !isInteractable(deleteIcon) || window.getComputedStyle(deleteIcon).pointerEvents === "none") {
            isAborted = true;
            return;
          }
          pendingDelete.clicked = true;
          deleteIcon.click();
        },
        waitForRemoval: async checkRemoved => {
          const conditionMet = await waitForCondition(() => {
            if (!isTimelineBlockIntact()) {
              isAborted = true;
              return true;
            }
            const isRemoved = checkRemoved();
            return isAborted || isRemoved && !!pendingDelete?.clicked && !timelineBlock.contains(pendingDelete.item);
          }, {
            timeout: Math.max(0, Math.min(5000, deadline - Date.now())),
            interval: 100,
            observeTarget: document.body
          });
          return conditionMet && !isAborted;
        }
      }));
      result.education = result.education && isCleared;
      result.experience = result.experience && isCleared;
    } else {
      if (options.education) result.education = false;
      if (options.experience) result.experience = false;
    }
  }
  return result;
}
function getComboboxDebugState(input, extra = {}) {
  const toggleButton = typeof document !== "undefined" && typeof document.getElementById === "function" && input.id ? document.getElementById(`${input.id}-toggle-button`) : null;
  const listboxId = input.getAttribute("aria-controls") || toggleButton?.getAttribute("aria-controls") || (input.id ? `${input.id}-listbox` : "");
  const listbox = typeof document !== "undefined" && typeof document.getElementById === "function" && listboxId ? document.getElementById(listboxId) : null;
  const selectedOptions = listbox ? Array.from(listbox.querySelectorAll('[aria-selected="true"], .cx-select__list-item--selected')).map(option => option.textContent?.replace(/\s+/g, " ").trim()).filter(Boolean).slice(0, 5) : [];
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
    selectedOptions,
    className: typeof input.className === "string" ? input.className : undefined,
    activeElementId: typeof document !== "undefined" && typeof Element !== "undefined" && document.activeElement instanceof Element ? document.activeElement.id : undefined,
    ...extra
  };
}
function logComboboxDebug(event, input, extra = {}) {
  if (!isComboboxDebugEnabled()) return;
  const debugState = getComboboxDebugState(input, extra);
  if (isOraclePhoneCountryCodeField(input.id || input.getAttribute("name"))) {
    console.warn(`[OracleCloud][PhoneCountryDebug] ${event} ${JSON.stringify(debugState)}`);
    return;
  }
  console.debug(`[OracleCloud][Combobox] ${event} ${JSON.stringify(debugState)}`);
}
function logOracleFlow(event, details = {}) {
  const isEducationSearchEvent = event.startsWith("education-client-search:") || event.startsWith("education-major-text:");
  const isEmploymentCancelWait = event === "employment:cancel-wait";
  if (isComboboxDebugEnabled() || isEducationSearchEvent || event.startsWith("profile-item:") || isEmploymentCancelWait) try {
    console.info(`[OracleCloud][Flow] ${event} ${JSON.stringify({
      t: Date.now(),
      ...details
    })}`);
  } catch {}
}
function isComboboxDebugEnabled() {
  if (typeof window === "undefined") return false;
  try {
    const searchParams = new URLSearchParams(window.location?.search ?? "");
    return searchParams.get("tailorit_oraclecloud_combobox_debug") === "1" || window.localStorage?.getItem("tailorit_oraclecloud_combobox_debug") === "1";
  } catch {
    return false;
  }
}
function isTimelineDateFieldName(fieldName) {
  return ["startdate", "enddate", "dateacquired"].includes(String(fieldName ?? "").replace(/[^a-zA-Z]/g, "").toLowerCase());
}
function isTimelineDateField(input, fieldName) {
  return !!isTimelineDateFieldName(fieldName) && isInTimelineSection(input);
}
function isInTimelineSection(input) {
  if (input.closest?.("quick-apply-flow-block")) return false;
  if (input.closest?.("timeline-form-builder, .apply-flow-block--work-and-education-timeline")) return true;
  const region = input.closest?.("[role='region']");
  const regionLabel = region?.getAttribute?.("aria-label") || "";
  return /\b(education|experience|employment)\b/i.test(regionLabel) || /^work\s+history(?:\s+required)?$/i.test(regionLabel.trim());
}
async function fillTimelineDateSelects(rule, value) {
  const dateValue = typeof value === "string" ? value.trim() : String(value ?? "");
  if (!dateValue) return false;
  const dateInputs = getOrderedNodes(".//input[contains(@class,'cx-select-input')]", rule.$input);
  const dateLabels = getOrderedNodes(".//span[contains(@class,'input-field__label')]", rule.$input);
  let hasFilled = false;
  for (let i = 0; i < dateInputs.length && i < DATE_PARTS.length; i++) {
    const currentInputs = getOrderedNodes(".//input[contains(@class,'cx-select-input')]", rule.$input);
    const originalInput = dateInputs[i];
    const dateInput = originalInput.id ? currentInputs.find(currentInput => currentInput.id === originalInput.id) : currentInputs[i];
    if (!dateInput || dateInput.isConnected === false) return false;
    const partLabel = dateLabels[i]?.textContent?.trim() || DATE_PARTS[i];
    const partValue = transFormDateNumberToEg(dateValue, partLabel.toLowerCase());
    if (!partValue || partValue === "NaN") return false;
    const isFilled = await fillSelectField(dateInput, partValue);
    if (!isFilled) return false;
    hasFilled = true;
    await delay(300);
  }
  return hasFilled;
}
function logTimelineDateDebug(event, fieldName, details = {}) {
  if (isComboboxDebugEnabled() && isTimelineDateFieldName(fieldName)) try {
    console.warn(`[OracleCloud][TimelineDate] ${event} ${JSON.stringify({
      t: Date.now(),
      fieldName,
      ...details
    })}`);
  } catch {}
}
function getOptionTexts(options) {
  return options.map(option => option.textContent?.trim());
}
function dedupeOptionElements(elements) {
  const elementsByOption = new Map();
  for (const element of elements) {
    const optionRoot = element.closest?.("[role='option']") || element.closest?.("[role='row']") || element;
    const existingElement = elementsByOption.get(optionRoot);
    if (!existingElement || getOptionElementPriority(element) > getOptionElementPriority(existingElement)) elementsByOption.set(optionRoot, element);
  }
  return [...elementsByOption.values()];
}
function getOptionElementPriority(element) {
  const className = typeof element.className === "string" ? element.className : "";
  return element.classList?.contains("cx-select__list-item--content") || className.split(/\s+/).includes("cx-select__list-item--content") ? 3 : element.closest?.("[role='gridcell']") === element ? 2 : 1;
}
function getVisibleLinkInputs() {
  return getOrderedNodes(LINK_INPUT_XPATH).filter(input => typeof input.checkVisibility !== "function" || input.checkVisibility());
}
function getAddLinkButton() {
  return getFirstOrderedNode(ADD_LINK_BUTTON_XPATH);
}
export async function ensureOracleLinkRows(requiredCount) {
  if (!(requiredCount <= 1)) while (getVisibleLinkInputs().length < requiredCount) {
    const previousCount = getVisibleLinkInputs().length;
    const addButton = getAddLinkButton();
    if (!addButton || (triggerEvents(addButton, ["click"]), await waitForCondition(() => getVisibleLinkInputs().length > previousCount, {
      timeout: 3000,
      interval: 100,
      observeTarget: document.body
    }), getVisibleLinkInputs().length <= previousCount)) return;
  }
}
function normalizeFieldKey(fieldName) {
  return String(fieldName ?? "").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
}
function isSchoolField(fieldName) {
  const normalizedName = normalizeFieldKey(fieldName);
  return normalizedName === "school" || normalizedName === "schoolname" || normalizedName === "educator" || normalizedName.includes("educationalestablishment");
}
function isMajorField(fieldName) {
  return normalizeFieldKey(fieldName) === "major";
}
function isDegreeField(fieldName) {
  const normalizedName = normalizeFieldKey(fieldName);
  return normalizedName === "degree" || normalizedName.includes("degree");
}
function isNoResultsOption(option) {
  const optionText = normalizeText(option.textContent).replace(/[.!]+$/g, "");
  return optionText === "no results" || optionText === "no results found" || optionText === "no results were found";
}
function listboxShowsNoResults(listbox) {
  const listboxText = normalizeText(listbox.textContent).replace(/[.!]+$/g, "");
  return listboxText === "no results" || /^no results(?: were)? found\b/.test(listboxText);
}
function getEducationSearchFieldType(fieldName) {
  return isMajorField(fieldName) ? "major" : isSchoolField(fieldName) ? "school" : null;
}
function normalizeWhitespace(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim();
}
function isOptionVisible(element) {
  if (element.getAttribute("aria-hidden") === "true") return false;
  if (typeof element.checkVisibility !== "function") return true;
  try {
    return element.checkVisibility({
      checkOpacity: true,
      checkVisibilityCSS: true
    });
  } catch {
    return element.checkVisibility();
  }
}
function readListboxCandidates(listbox, shouldDedupe = true) {
  const seenTexts = new Set();
  const candidates = [];
  const optionElements = dedupeOptionElements(getOrderedNodes(COMBOBOX_OPTION_XPATH, listbox));
  let hiddenCount = 0;
  let noResultCount = 0;
  let invalidCount = 0;
  for (const optionElement of optionElements) {
    if (!isOptionVisible(optionElement)) {
      hiddenCount += 1;
      continue;
    }
    if (isNoResultsOption(optionElement)) {
      noResultCount += 1;
      continue;
    }
    const text = normalizeWhitespace(optionElement.textContent);
    if (!text) {
      invalidCount += 1;
      continue;
    }
    const normalizedText = text.normalize("NFKC").toLowerCase();
    if (!(shouldDedupe && seenTexts.has(normalizedText))) {
      seenTexts.add(normalizedText);
      candidates.push({
        element: optionElement,
        text
      });
    }
  }
  return {
    candidates,
    rawOptionCount: optionElements.length,
    hiddenOptionCount: hiddenCount,
    noResultOptionCount: noResultCount,
    invalidOptionCount: invalidCount
  };
}
function getCandidatesSignature(candidates) {
  return candidates.map(candidate => candidate.text).join("\x01");
}
function getAriaBusy(element) {
  return typeof element.getAttribute === "function" ? element.getAttribute("aria-busy") : null;
}
function getRoleAttribute(element) {
  return typeof element.getAttribute === "function" ? element.getAttribute("role") : null;
}
async function findComboboxListbox(input) {
  const toggleButton = typeof document !== "undefined" && typeof document.getElementById === "function" && input.id ? document.getElementById(`${input.id}-toggle-button`) : null;
  const listboxId = input.getAttribute("aria-controls") || toggleButton?.getAttribute("aria-controls") || (input.id ? `${input.id}-listbox` : "");
  return listboxId ? await waitForXPathNode(`//*[@id="${listboxId}"]`, 100, 6) : null;
}
async function prepareEducationLovCapture(fieldType, searchInput, inputId) {
  try {
    const response = await sendToBackground({
      name: "prepareOracleEducationLovCapture",
      body: {
        fieldType,
        searchInput,
        ...(inputId ? {
          inputId
        } : {})
      }
    });
    const captureId = String(response?.captureId ?? "").trim();
    if (captureId) return captureId;
  } catch (error) {
    logOracleFlow("education-client-search:lov-capture-prepare-error", {
      fieldType,
      searchInputLength: searchInput.length,
      errorType: error instanceof Error ? error.name : typeof error
    });
  }
  logOracleFlow("education-client-search:lov-capture-prepare", {
    fieldType,
    prepared: false,
    searchInputLength: searchInput.length
  });
  return null;
}
async function consumeEducationLovCapture(captureId, fieldType, searchInput) {
  try {
    const response = await sendToBackground({
      name: "consumeOracleEducationLovCapture",
      body: {
        captureId
      }
    });
    const capturedItems = Array.isArray(response?.items) ? response.items : [];
    const isMatchingFieldType = response?.fieldType === fieldType;
    const captureStatus = typeof response?.captureStatus === "string" ? response.captureStatus : "unknown";
    logOracleFlow("education-client-search:lov-capture-consume", {
      fieldType,
      searchInputLength: searchInput.length,
      capturedItemCount: capturedItems.length,
      captureStatus,
      captureDiagnostic: response?.captureDiagnostic,
      matchedFieldType: isMatchingFieldType
    });
    return isMatchingFieldType ? capturedItems : [];
  } catch (error) {
    logOracleFlow("education-client-search:lov-capture-consume-error", {
      fieldType,
      searchInputLength: searchInput.length,
      errorType: error instanceof Error ? error.name : typeof error
    });
    return [];
  }
}
function mapEducationLovCandidates(fieldType, lovItems, visibleCandidates) {
  const candidateTexts = visibleCandidates.map(({
    text
  }) => ({
    text
  }));
  const mappingResult = mapOracleEducationLovCandidates({
    fieldType,
    lovItems,
    visibleCandidates: candidateTexts
  });
  logOracleFlow("education-client-search:lov-candidate-map", {
    fieldType,
    ...mappingResult.diagnostics
  });
  return mappingResult;
}
async function captureEducationCandidates(input, fieldType, searchInput, searchState, isStillActive?) {
  let lastNonEmptySnapshot;
  const searchIdentity = normalizeWhitespace(searchInput).toLowerCase();
  const previousSearchIdentity = searchState.lastSearchIdentity;
  const captureId = await prepareEducationLovCapture(fieldType, searchInput, input.id);
  logOracleFlow("education-client-search:lov-capture-prepare", {
    fieldType,
    prepared: !!captureId,
    searchInputLength: searchInput.length
  });
  if (isStillActive && !isStillActive()) return [];
  await openSelectDropdown(input);
  let listbox = await findComboboxListbox(input);
  if (isStillActive && !isStillActive()) return [];
  if (!listbox) {
    searchState.lastSearchIdentity = searchIdentity;
    searchState.lastSearchInput = searchInput;
    searchState.lastCandidates = [];
    searchState.candidatesBySearchIdentity.set(searchIdentity, []);
    logOracleFlow("education-client-search:candidate-capture", {
      fieldType,
      fieldName: input.getAttribute("name") || input.id || "unknown",
      searchInputLength: searchInput.length,
      modalFound: false
    });
    throw Error("Oracle education candidate listbox was not available");
  }
  const initialRead = readListboxCandidates(listbox);
  const initialCandidates = initialRead.candidates;
  const initialSignature = getCandidatesSignature(initialCandidates);
  logOracleFlow("education-client-search:candidate-capture", {
    fieldType,
    fieldName: input.getAttribute("name") || input.id || "unknown",
    searchInputLength: searchInput.length,
    modalFound: true,
    initialCandidateCount: initialCandidates.length,
    initialRawOptionCount: initialRead.rawOptionCount,
    listboxId: listbox.id || null,
    initialListboxRole: getRoleAttribute(listbox),
    initialListboxAriaBusy: getAriaBusy(listbox)
  });
  simulateTextInput(input, searchInput);
  const lovItemsPromise = captureId ? consumeEducationLovCapture(captureId, fieldType, searchInput) : Promise.resolve([]);
  const mapCandidates = async visibleCandidates => {
    const lovItems = await lovItemsPromise;
    return mapEducationLovCandidates(fieldType, lovItems, visibleCandidates);
  };
  const storeCandidates = candidates => {
    searchState.lastSearchInput = searchInput;
    searchState.lastCandidates = candidates;
    searchState.candidatesBySearchIdentity.set(searchIdentity, candidates);
    return candidates;
  };
  const hasMappingMismatch = mapping => mapping.diagnostics.unmatchedVisibleCandidateCount > 0 || mapping.candidates.length === 0 && mapping.diagnostics.lovItemCount > 0;
  const logMappingMismatch = ({
    readIndex,
    snapshotRecovery,
    visibleCandidateCount,
    diagnostics
  }) => {
    logOracleFlow("education-client-search:candidate-map-mismatch", {
      fieldType,
      searchInputLength: searchInput.length,
      readIndex,
      snapshotRecovery,
      visibleCandidateCount,
      ...diagnostics
    });
  };
  let previousSignature = "";
  let lastPollKey = "";
  for (let readIndex = 0; readIndex < 14; readIndex += 1) {
    if (readIndex > 0) await delay(250);
    const currentListbox = await findComboboxListbox(input);
    if (currentListbox && currentListbox !== listbox) {
      logOracleFlow("education-client-search:listbox-replaced", {
        fieldType,
        searchInputLength: searchInput.length,
        readIndex,
        sameListboxId: currentListbox.id === listbox.id,
        previousListboxRole: getRoleAttribute(listbox),
        currentListboxRole: getRoleAttribute(currentListbox),
        previousListboxConnected: listbox.isConnected
      });
      listbox = currentListbox;
    }
    const pollRead = readListboxCandidates(listbox);
    const pollCandidates = pollRead.candidates;
    const pollKey = [pollCandidates.length, pollRead.rawOptionCount, pollRead.hiddenOptionCount, pollRead.noResultOptionCount, pollRead.invalidOptionCount, getAriaBusy(listbox) || "none"].join(":");
    if (readIndex === 0 || pollKey !== lastPollKey) {
      logOracleFlow("education-client-search:candidate-poll", {
        fieldType,
        searchInputLength: searchInput.length,
        readIndex,
        candidateCount: pollCandidates.length,
        rawOptionCount: pollRead.rawOptionCount,
        hiddenOptionCount: pollRead.hiddenOptionCount,
        noResultOptionCount: pollRead.noResultOptionCount,
        invalidOptionCount: pollRead.invalidOptionCount,
        listboxId: listbox.id || null,
        listboxRole: getRoleAttribute(listbox),
        listboxAriaBusy: getAriaBusy(listbox)
      });
      lastPollKey = pollKey;
    }
    const signature = getCandidatesSignature(pollCandidates);
    const isNewSearch = searchIdentity !== previousSearchIdentity;
    if (!isNewSearch || !initialSignature || signature !== initialSignature) {
      if (pollCandidates.length > 0) lastNonEmptySnapshot = {
        candidates: pollCandidates.map(candidate => ({
          ...candidate
        })),
        readIndex
      };
      if (pollCandidates.length === 0 && lastNonEmptySnapshot && !listboxShowsNoResults(listbox)) {
        searchState.lastSearchIdentity = searchIdentity;
        const snapshotMapping = await mapCandidates(lastNonEmptySnapshot.candidates);
        if (hasMappingMismatch(snapshotMapping)) {
          logMappingMismatch({
            readIndex,
            snapshotRecovery: true,
            visibleCandidateCount: lastNonEmptySnapshot.candidates.length,
            diagnostics: snapshotMapping.diagnostics
          });
          previousSignature = signature;
          continue;
        }
        const recoveredCandidates = storeCandidates(snapshotMapping.candidates);
        logOracleFlow("education-client-search:candidate-read", {
          fieldType,
          searchInputLength: searchInput.length,
          readIndex,
          candidateCount: recoveredCandidates.length,
          visibleCandidateCount: lastNonEmptySnapshot.candidates.length,
          noResults: false,
          snapshotRecovery: true,
          snapshotReadIndex: lastNonEmptySnapshot.readIndex
        });
        return recoveredCandidates;
      }
      if (pollCandidates.length === 0 && listboxShowsNoResults(listbox)) {
        searchState.lastSearchIdentity = searchIdentity;
        const emptyMapping = await mapCandidates([]);
        if (hasMappingMismatch(emptyMapping)) {
          logMappingMismatch({
            readIndex,
            snapshotRecovery: false,
            visibleCandidateCount: 0,
            diagnostics: emptyMapping.diagnostics
          });
          previousSignature = signature;
          continue;
        }
        const noResultCandidates = storeCandidates(emptyMapping.candidates);
        logOracleFlow("education-client-search:candidate-read", {
          fieldType,
          searchInputLength: searchInput.length,
          readIndex,
          candidateCount: noResultCandidates.length,
          visibleCandidateCount: 0,
          noResults: true
        });
        return noResultCandidates;
      }
      if (signature && signature === previousSignature) {
        searchState.lastSearchIdentity = searchIdentity;
        const settledMapping = await mapCandidates(pollCandidates);
        if (hasMappingMismatch(settledMapping)) {
          logMappingMismatch({
            readIndex,
            snapshotRecovery: false,
            visibleCandidateCount: pollCandidates.length,
            diagnostics: settledMapping.diagnostics
          });
          continue;
        }
        const settledCandidates = storeCandidates(settledMapping.candidates);
        logOracleFlow("education-client-search:candidate-read", {
          fieldType,
          searchInputLength: searchInput.length,
          readIndex,
          candidateCount: settledCandidates.length,
          visibleCandidateCount: pollCandidates.length,
          noResults: false,
          settled: true
        });
        return settledCandidates;
      }
      previousSignature = signature;
    }
  }
  searchState.lastSearchIdentity = searchIdentity;
  searchState.lastSearchInput = searchInput;
  searchState.lastCandidates = [];
  searchState.candidatesBySearchIdentity.set(searchIdentity, []);
  logOracleFlow("education-client-search:candidate-read", {
    fieldType,
    searchInputLength: searchInput.length,
    readIndex: 14,
    candidateCount: 0,
    rawOptionCount: readListboxCandidates(listbox).rawOptionCount,
    listboxId: listbox.id || null,
    listboxRole: getRoleAttribute(listbox),
    listboxAriaBusy: getAriaBusy(listbox),
    noResults: false,
    settled: false
  });
  throw Error("Oracle education candidate capture did not settle");
}
async function commitEducationCandidate(input, candidate, selectedRound, searchState) {
  const searchIdentity = normalizeWhitespace(selectedRound.searchInput).toLowerCase();
  const mappedCandidates = (searchState.candidatesBySearchIdentity.get(searchIdentity) || []).filter(mappedCandidate => mappedCandidate.value === candidate.value && mappedCandidate.text === candidate.text);
  if (mappedCandidates.length !== 1) {
    logOracleFlow("education-client-search:commit", {
      candidateTextLength: candidate.text.length,
      candidateValueLength: candidate.value.length,
      mappedCandidateCount: mappedCandidates.length,
      selectedSearchInputLength: selectedRound.searchInput.length,
      reason: "candidate-not-in-selected-round"
    });
    return false;
  }
  const readVisibleCandidates = listboxElement => readListboxCandidates(listboxElement, !selectedRound.sameControl).candidates;
  let listbox = await findComboboxListbox(input);
  let matchingCandidates = listbox ? readVisibleCandidates(listbox).filter(visibleCandidate => visibleCandidate.text === candidate.text) : [];
  const shouldReopen = !listbox || matchingCandidates.length !== 1 || searchState.lastSearchIdentity !== searchIdentity;
  let reopened = false;
  if (shouldReopen) {
    if (selectedRound.sameControl) return false;
    reopened = true;
    logOracleFlow("education-client-search:commit-reopen", {
      candidateTextLength: candidate.text.length,
      candidateValueLength: candidate.value.length,
      selectedSearchInputLength: selectedRound.searchInput.length,
      modalFound: !!listbox,
      visibleMatchingCandidateCount: matchingCandidates.length,
      lastSearchMatchesSelectedRound: searchState.lastSearchIdentity === searchIdentity
    });
    await openSelectDropdown(input);
    simulateTextInput(input, selectedRound.searchInput);
    let previousSignature = "";
    for (let readIndex = 0; readIndex < 14; readIndex += 1) {
      if (readIndex > 0) await delay(250);
      if (!(listbox = await findComboboxListbox(input))) continue;
      const visibleCandidates = readVisibleCandidates(listbox);
      matchingCandidates = visibleCandidates.filter(visibleCandidate => visibleCandidate.text === candidate.text);
      const signature = getCandidatesSignature(visibleCandidates);
      if (signature && signature === previousSignature && matchingCandidates.length === 1) {
        logOracleFlow("education-client-search:commit-reopen-ready", {
          candidateTextLength: candidate.text.length,
          selectedSearchInputLength: selectedRound.searchInput.length,
          readIndex,
          visibleCandidateCount: visibleCandidates.length
        });
        break;
      }
      previousSignature = signature;
    }
  }
  if (!listbox || matchingCandidates.length !== 1 || selectedRound.sameControl && (!selectedRound.sameControl() || normalizeWhitespace(input.value) !== selectedRound.searchInput)) {
    logOracleFlow("education-client-search:commit", {
      candidateTextLength: candidate.text.length,
      candidateValueLength: candidate.value.length,
      selectedSearchInputLength: selectedRound.searchInput.length,
      modalFound: !!listbox,
      mappedCandidateCount: mappedCandidates.length,
      visibleMatchingCandidateCount: matchingCandidates.length,
      reopened
    });
    return false;
  }
  await activateOption(matchingCandidates[0].element);
  const selectionApplied = await waitForCondition(() => normalizeText(input.value) === normalizeText(candidate.text) && !isSelectInvalid(input) && input.getAttribute("aria-expanded") !== "true", {
    timeout: 1000,
    interval: 100,
    observeTarget: typeof document !== "undefined" ? document.body : undefined
  });
  if (!selectionApplied) {
    logOracleFlow("education-client-search:commit", {
      candidateTextLength: candidate.text.length,
      candidateValueLength: candidate.value.length,
      modalFound: true,
      matchingCandidateCount: 1,
      reopened,
      committed: false
    });
    return false;
  }
  await delay(350);
  const committed = (!selectedRound.sameControl || selectedRound.sameControl()) && normalizeText(input.value) === normalizeText(candidate.text) && !isSelectInvalid(input) && input.getAttribute("aria-expanded") !== "true";
  logOracleFlow("education-client-search:commit", {
    candidateTextLength: candidate.text.length,
    candidateValueLength: candidate.value.length,
    modalFound: true,
    matchingCandidateCount: 1,
    reopened,
    committed
  });
  return committed;
}
async function requestEducationSearchStep(fieldType, request) {
  const hasSessionId = "options" in request;
  const requestKind = hasSessionId ? "step" : "start";
  const currentOptionCount = hasSessionId ? request.options.length : 0;
  logOracleFlow("education-client-search:request", {
    fieldType,
    requestKind,
    currentOptionCount,
    hasSessionId,
    originalAnswerLength: "original_answer" in request ? request.original_answer.length : 0
  });
  const startedAt = Date.now();
  try {
    const response = await sendToBackground({
      name: "resolveAutofillClientSearchStep",
      body: request
    });
    logOracleFlow("education-client-search:response", {
      fieldType,
      requestKind,
      currentOptionCount,
      action: response?.action || "missing",
      responseLatencyMs: Date.now() - startedAt
    });
    return response;
  } catch (error) {
    logOracleFlow("education-client-search:request-error", {
      fieldType,
      requestKind,
      currentOptionCount,
      errorType: error instanceof Error ? error.name : typeof error
    });
    throw error;
  }
}
async function clearUncommittedEducationSearch(input, fieldType, searchState, failureReason) {
  const currentValue = normalizeWhitespace(input.value);
  const lastSearchInput = normalizeWhitespace(searchState.lastSearchInput);
  const isCurrentSearch = !!lastSearchInput && currentValue === lastSearchInput;
  if (!isCurrentSearch) {
    logOracleFlow("education-client-search:uncommitted-clear", {
      fieldType,
      failureReason,
      cleared: false,
      reason: "input-not-current-search"
    });
    return;
  }
  input.focus();
  simulateTextInput(input, "");
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  input.blur();
  await delay(100);
  logOracleFlow("education-client-search:uncommitted-clear", {
    fieldType,
    failureReason,
    cleared: !normalizeWhitespace(input.value)
  });
}
async function fillEducationRawFallback(input, fieldType, rawValue, source) {
  const trimmedValue = rawValue.trim();
  if (!trimmedValue) {
    logOracleFlow("education-client-search:return-empty-raw-fallback", {
      fieldType,
      source,
      rawValueLength: 0,
      filled: false
    });
    return false;
  }
  const normalizedName = String(input.getAttribute("name") || input.id || "").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  if (fieldType === "school" && normalizedName.includes("educationalestablishmentid")) {
    logOracleFlow("education-client-search:return-empty-raw-fallback", {
      fieldType,
      source,
      rawValueLength: trimmedValue.length,
      filled: false,
      reason: "selected-id-required"
    });
    return false;
  }
  input.focus();
  simulateTextInput(input, trimmedValue);
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  if (typeof document !== "undefined" && document.body) triggerEvents(document.body, ["mousedown", "mouseup", "click"]);
  input.blur();
  await delay(100);
  const isFilled = input.value === trimmedValue;
  logOracleFlow("education-client-search:return-empty-raw-fallback", {
    fieldType,
    source,
    rawValueLength: trimmedValue.length,
    filled: isFilled
  });
  return isFilled;
}
async function fillEducationClientSearch(input, fieldType, originalAnswer, rawFallbackValue, returnEmptyFallbackSource = "raw", catalogAlias) {
  const trimmedAnswer = originalAnswer.trim();
  if (!trimmedAnswer) {
    logOracleFlow("education-client-search:skip", {
      fieldType,
      reason: "empty-original-answer",
      rawFallbackValueLength: rawFallbackValue?.trim().length || 0,
      returnEmptyFallbackSource
    });
    return false;
  }
  const initialId = input.id;
  const initialParent = input.parentElement;
  const initialName = input.getAttribute("name");
  const initialRole = input.role;
  const isSameControl = () => input.isConnected !== false && input.id === initialId && input.parentElement === initialParent && input.getAttribute("name") === initialName && input.role === initialRole && !input.disabled && !input.readOnly;
  const currentValue = normalizeWhitespace(input.value);
  if (catalogAlias && currentValue && !isSelectInvalid(input) && input.getAttribute("aria-expanded") !== "true") return currentValue === catalogAlias.label;
  const searchState = {
    lastSearchIdentity: "",
    lastSearchInput: "",
    lastCandidates: [],
    candidatesBySearchIdentity: new Map()
  };
  logOracleFlow("education-client-search:start", {
    fieldType,
    originalAnswerLength: trimmedAnswer.length,
    rawFallbackValueLength: rawFallbackValue?.trim().length || 0,
    returnEmptyFallbackSource
  });
  const searchResult: Record<string, any> = await runOracleEducationClientSearch({
    fieldType,
    originalAnswer,
    deps: {
      requestStep: request => requestEducationSearchStep(fieldType, request),
      captureCandidates: searchInput => captureEducationCandidates(input, fieldType, searchInput, searchState),
      commitCandidate: (candidate, selectedRound) => commitEducationCandidate(input, candidate, selectedRound, searchState)
    }
  });
  logOracleFlow("education-client-search:done", {
    fieldType,
    success: searchResult.success,
    actions: searchResult.actions,
    actionCount: searchResult.actions.length,
    roundCount: searchResult.rounds.length,
    roundCandidateCounts: searchResult.rounds.map(round => round.candidateCount),
    failureReason: searchResult.failureReason
  });
  if (searchResult.success) return true;
  const hadOnlyEmptyRounds = searchResult.failureReason === "retryable_failure" && searchResult.rounds.length > 0 && searchResult.rounds.every(round => round.candidateCount === 0);
  if (catalogAlias && (searchResult.failureReason === "return_empty" || hadOnlyEmptyRounds)) {
    const canSearchAlias = () => {
      const inputValue = normalizeWhitespace(input.value);
      return isSameControl() && (!inputValue || inputValue === normalizeWhitespace(searchState.lastSearchInput));
    };
    if (canSearchAlias() && searchResult.rounds.every(round => round.candidateCount === 0) && !searchResult.rounds.some(round => normalizeText(round.searchInput) === normalizeText(catalogAlias.search))) try {
      const aliasCandidates = await captureEducationCandidates(input, fieldType, catalogAlias.search, searchState, canSearchAlias);
      const matchingCandidates = aliasCandidates.filter(candidate => candidate.text === catalogAlias.label);
      if (isSameControl() && matchingCandidates.length === 1 && (await commitEducationCandidate(input, matchingCandidates[0], {
        searchInput: catalogAlias.search,
        sameControl: isSameControl
      }, searchState))) return true;
    } catch {}
    if (isSameControl()) await clearUncommittedEducationSearch(input, fieldType, searchState, searchResult.failureReason);
    return false;
  }
  return searchResult.failureReason !== "return_empty" ? (await clearUncommittedEducationSearch(input, fieldType, searchState, searchResult.failureReason), false) : await fillEducationRawFallback(input, fieldType, rawFallbackValue || "", returnEmptyFallbackSource);
}
export async function fillSelectField(input, value, label?, educationRawValues: Record<string, any> = {}, independentAddressLocation?, regularAddressLocation?) {
  const nationalityFieldName = [label, input.getAttribute("name"), input.id].find(isOracleNationalityField);
  const isSalarySelect = isOracleSalarySelectField(label);
  if ((nationalityFieldName || isSalarySelect) && input.role !== "combobox") return false;
  if (input.role === "combobox") {
    let profileItemKind;
    const closeOpenListbox = async () => {
      if (!input.isConnected || !input.id || input.getAttribute("aria-expanded") !== "true") return;
      const toggleButton = input.ownerDocument.getElementById(`${input.id}-toggle-button`);
      if (toggleButton?.getAttribute("aria-controls") === input.getAttribute("aria-controls") && toggleButton) {
        pressButton(toggleButton);
        await delay(200);
      }
    };
    if (input.tagName === "INPUT" && input.getAttribute("name") === "region3") {
      const provinceFilled = await fillOracleCanadianProvince(input, value, {
        open: openSelectDropdown,
        search: simulateTextInput,
        activate: activateOption,
        wait: delay
      });
      if (provinceFilled !== undefined) return provinceFilled;
    }
    if (isOracleMultiSelectInput(input) && input.isConnected === false) return false;
    const fieldName = isOraclePhoneCountryCodeField(label) || isOracleNationalityField(label) || isCountryLabel(label) || isTimelineDateFieldName(label) || isSalarySelect ? label : nationalityFieldName || input.getAttribute("name") || input.id || input.getAttribute("id");
    const isAddressSelect = isOracleAddressSelectField(fieldName);
    const isEducationSchoolSelect = isSchoolField(fieldName);
    const isEducationMajorSelect = isMajorField(fieldName);
    const educationSearchFieldType = getEducationSearchFieldType(fieldName);
    const isEducationDegreeSelect = isDegreeField(fieldName);
    const startedAt = Date.now();
    const isTimelineDate = isTimelineDateField(input, fieldName);
    if (isTimelineDate) return await selectTimelineDateOption(input, value, fieldName);
    const verifyCommittedSelections = async elements => {
      let timeoutId;
      try {
        return await Promise.race([Promise.all(elements.map(async element => {
          const response = await sendToBackground({
            name: "readOracleStaticSelectOptions",
            body: {
              id: element.id,
              name: element.name,
              readSelection: true
            }
          });
          return response?.committed === true;
        })).then(results => results.every(Boolean)), new Promise(resolve => {
          timeoutId = setTimeout(() => resolve(false), 2000);
        })]);
      } catch {
        return false;
      } finally {
        if (timeoutId !== undefined) clearTimeout(timeoutId);
      }
    };
    let ownedInputValue = input.value;
    const ownsSearch = () => ownedInputValue === undefined || normalizeText(input.value) === normalizeText(ownedInputValue);
    const stateSearchContext = fieldName === "region2" ? getOracleUsStateSearchContext(input, value) : undefined;
    if (stateSearchContext && (!(await verifyCommittedSelections([stateSearchContext.country])) || !stateSearchContext.current() || !ownsSearch())) return false;
    const isCityOrPostal = fieldName === "city" || fieldName === "postalCode";
    const requireCompositePostal = fieldName === "postalCode" && regularAddressLocation?.requireCompositePostal === true;
    const requireExactCounty = fieldName === "region1" && regularAddressLocation?.requireExactCounty === true;
    const isDirectorySearch = requireCompositePostal || requireExactCounty;
    const isGuardedSearch = !!stateSearchContext || isDirectorySearch;
    const addressLocation = independentAddressLocation ?? regularAddressLocation;
    const geographyContext = addressLocation && (isCityOrPostal || requireExactCounty) ? getOracleUsAddressGeographyContext(input, value, addressLocation, !independentAddressLocation) : undefined;
    const hasParentProof = geographyContext && (await verifyCommittedSelections([geographyContext.country, geographyContext.state])) && geographyContext.current() && ownsSearch();
    const hasWriteGuard = isDirectorySearch && regularAddressLocation?.canWrite !== undefined;
    const isCompositePostalSearch = requireCompositePostal && hasWriteGuard;
    if (hasWriteGuard) logOracleFlow("search-address:directory-preflight", {
      county: requireExactCounty,
      hasContext: !!geographyContext,
      parentProof: !!hasParentProof,
      ownsSearch: ownsSearch()
    });
    if ((independentAddressLocation && isCityOrPostal || isDirectorySearch) && !hasParentProof || geographyContext && (!geographyContext.current() || !ownsSearch())) return false;
    const verifiedGeographyContext = hasParentProof ? geographyContext : undefined;
    const normalizedName = normalizeFieldKey(input.getAttribute("name"));
    if (input.tagName === "INPUT") if (isProfileItemNameInput(input, "skill")) profileItemKind = "skill";else if (normalizedName === "contentitemid") profileItemKind = "language";
    const profileItemBlock = profileItemKind ? input.closest("apply-flow-block") : null;
    const profileItemContent = profileItemBlock ? getEditorContent(input, profileItemBlock) : null;
    const profileItemParent = profileItemContent?.parentElement;
    const profileItemContainer = profileItemContent?.closest(".profile-item-container");
    const isProfileItemInput = !!profileItemKind && !!profileItemBlock && !!profileItemContent && (profileItemKind === "skill" ? findSkillsBlock() : findLanguagesBlock()) === profileItemBlock && findProfileItemNameInput(profileItemBlock, profileItemKind) === input;
    const initialId = input.id;
    const initialForm = input.form;
    const initialParent = input.parentElement;
    const isProfileItemCurrent = () => isProfileItemInput && input.isConnected && input.id === initialId && input.form === initialForm && input.parentElement === initialParent && input.role === "combobox" && normalizeFieldKey(input.getAttribute("name")) === normalizedName && !input.matches(":disabled") && !input.readOnly && !input.closest('[aria-disabled="true"], [inert]') && profileItemContent?.parentElement === profileItemParent && profileItemContent?.closest(".profile-item-container") === profileItemContainer && getEditorContent(input, profileItemBlock) === profileItemContent && findProfileItemNameInput(profileItemBlock, profileItemKind) === input;
    let profileItemDeadline = 0;
    const findProfileItemOptionIndex = (optionTexts, expectedValue) => {
      const exactMatches = optionTexts.flatMap((optionText, index) => normalizeText2(optionText) === normalizeText2(expectedValue) ? [index] : []);
      if (exactMatches.length) return exactMatches.length === 1 ? exactMatches[0] : -1;
      const aliasMatches = optionTexts.flatMap((optionText, index) => normalizeProfileItemValue(optionText, profileItemKind) === normalizeProfileItemValue(expectedValue, profileItemKind) ? [index] : []);
      return aliasMatches.length === 1 ? aliasMatches[0] : -1;
    };
    const hasGeographyOptions = optionTexts => regularAddressLocation !== undefined && isCityOrPostal && hasOracleUsAddressGeographyOptions(fieldName, optionTexts);
    const findOptionIndex = (optionTexts, searchValue = value) => isDirectorySearch || independentAddressLocation && verifiedGeographyContext || hasGeographyOptions(optionTexts) ? verifiedGeographyContext?.match(optionTexts) ?? -1 : findOracleSelectOptionIndex(verifiedGeographyContext?.searchValue ?? searchValue, optionTexts, fieldName);
    if (educationSearchFieldType) {
      const rawValue = educationSearchFieldType === "school" ? educationRawValues.rawSchool : educationRawValues.rawMajor || educationRawValues.rawDegree;
      const originalAnswer = rawValue || (educationSearchFieldType === "school" ? String(value ?? "") : "");
      const rawFallbackValue = rawValue || "";
      const fallbackSource = rawValue ? "raw" : "answer";
      logOracleFlow("education-client-search:source", {
        fieldType: educationSearchFieldType,
        answerLength: String(value ?? "").trim().length,
        rawSchoolLength: educationRawValues.rawSchool?.trim().length || 0,
        rawMajorLength: educationRawValues.rawMajor?.trim().length || 0,
        rawDegreeLength: educationRawValues.rawDegree?.trim().length || 0,
        originalAnswerSource: rawValue ? educationSearchFieldType !== "major" || educationRawValues.rawMajor ? "raw" : "raw-degree" : educationSearchFieldType === "major" ? "missing-raw-major-and-degree" : "answer",
        returnEmptyFallbackSource: fallbackSource,
        returnEmptyFallbackValueLength: rawFallbackValue.trim().length
      });
      return await fillEducationClientSearch(input, educationSearchFieldType, originalAnswer, rawFallbackValue, fallbackSource, label === "School" && input.getAttribute("name") === "educationalEstablishment" && input.getAttribute("aria-required") === "true" ? getOracleSchoolCatalogAlias(educationRawValues.rawSchool) : undefined);
    }
    const isPhoneCountryCode = isOraclePhoneCountryCodeField(fieldName) && isDialCodeOnly(value);
    if ((isCountryFieldName(fieldName) || isPhoneCountryCode || isOracleMultiSelectInput(input)) && isSelectValueCommitted(input, value, fieldName)) {
      logComboboxDebug("already-committed", input, {
        expectedValue: value
      });
      return true;
    }
    await openSelectDropdown(input);
    await delay(150);
    await delay(50);
    logTimelineDateDebug("opened", fieldName, {
      ariaControlsPresent: !!getComboboxListboxId(input),
      ariaExpanded: input.getAttribute("aria-expanded") === "true"
    });
    const isAddressLine1 = isAddressLine1Field(fieldName);
    let listboxWaitAttempts = 14;
    if (isProfileItemInput) listboxWaitAttempts = 7;else if (isAddressLine1) listboxWaitAttempts = 6;
    const retryLimit = isDirectorySearch ? 1 : isAddressLine1 ? 2 : isAddressSelect ? 5 : isEducationDegreeSelect || isEducationMajorSelect ? 2 : 1;
    logComboboxDebug("start", input, {
      expectedValue: value,
      isAddressSelect,
      isEducationSchoolSelect,
      isEducationMajorSelect,
      isEducationDegreeSelect,
      modalId: getComboboxListboxId(input),
      retryLimit
    });
    const searchOptions = async (searchValue, matchValue = value, isExtendedWait = false) => {
      let stableSnapshot;
      if (verifiedGeographyContext && !verifiedGeographyContext.current() || stateSearchContext && !stateSearchContext.current() || (verifiedGeographyContext || stateSearchContext) && !ownsSearch()) return {
        modalElement: null,
        optionElements: [],
        hasNoResults: true
      };
      const initialListboxId = getComboboxListboxId(input);
      const searchesBeforeWait = isAddressLine1;
      if (searchesBeforeWait) {
        logComboboxDebug("set-search-value:before", input, {
          expectedValue: value,
          searchValue
        });
        simulateTextInput(input, searchValue);
        if (verifiedGeographyContext) ownedInputValue = searchValue;
        logComboboxDebug("set-search-value:after", input, {
          expectedValue: value,
          searchValue
        });
      }
      const listboxId = getComboboxListboxId(input);
      const listboxXPath = `//*[@id="${listboxId}"]`;
      if (searchesBeforeWait) logOracleFlow("address:listbox-after-search", {
        searchValueLength: searchValue.trim().length,
        listboxIdChanged: initialListboxId !== listboxId
      });
      logComboboxDebug("wait-listbox:start", input, {
        expectedValue: value,
        searchValue,
        modalId: listboxId
      });
      const waitStartedAt = Date.now();
      let listbox = await waitForXPathNode(listboxXPath, 500, listboxWaitAttempts);
      if (!listbox && isProfileItemInput && isProfileItemCurrent()) {
        await openSelectDropdown(input);
        listbox = await waitForXPathNode(listboxXPath, 100, 20);
      }
      if (isProfileItemInput && !isProfileItemCurrent()) return {
        modalElement: null,
        optionElements: [],
        hasNoResults: false
      };
      logOracleFlow("select:modal-wait", {
        name: fieldName,
        searchValue,
        found: !!listbox,
        ms: Date.now() - waitStartedAt
      });
      if (searchesBeforeWait) logOracleFlow("address:listbox-wait", {
        searchValueLength: searchValue.trim().length,
        listboxIdChanged: initialListboxId !== listboxId,
        found: !!listbox,
        ms: Date.now() - waitStartedAt
      });
      if (!listbox) {
        logComboboxDebug("wait-listbox:missing", input, {
          expectedValue: value,
          searchValue,
          modalId: listboxId
        });
        return {
          modalElement: null,
          optionElements: [],
          hasNoResults: isProfileItemInput
        };
      }
      if ((verifiedGeographyContext || stateSearchContext) && (!ownsSearch() || verifiedGeographyContext && !verifiedGeographyContext.current() || stateSearchContext && !stateSearchContext.current())) return {
        modalElement: null,
        optionElements: [],
        hasNoResults: true
      };
      if (isProfileItemInput) profileItemDeadline = Date.now() + 4000;
      const readOptionElements = () => dedupeOptionElements(getOrderedNodes(OPTION_X_PATH, listbox));
      const initialOptionTexts = isGuardedSearch ? new Map(readOptionElements().filter(element => !isNoResultsOption(element)).map(element => [element, element.textContent])) : undefined;
      const isStaleOption = element => initialOptionTexts?.get(element) === element.textContent;
      const searchStartedAt = Date.now();
      if (!(searchesBeforeWait || isSalarySelect)) {
        logComboboxDebug("set-search-value:before", input, {
          expectedValue: value,
          searchValue
        });
        simulateTextInput(input, searchValue);
        if (verifiedGeographyContext || stateSearchContext) ownedInputValue = searchValue;
        logComboboxDebug("set-search-value:after", input, {
          expectedValue: value,
          searchValue
        });
      }
      const isCountry = isCountryFieldName(fieldName);
      const isDegreeOrMajor = isEducationDegreeSelect || isEducationMajorSelect;
      let maxReads = 2;
      let firstReadDelay = 250;
      let readDelay = 150;
      if (isCountry) {
        maxReads = 14;
        firstReadDelay = 300;
        readDelay = 250;
      } else if (isDegreeOrMajor) {
        maxReads = 8;
        readDelay = 250;
      } else if (isAddressSelect) maxReads = 8;
      if (isProfileItemInput) {
        maxReads = 40;
        firstReadDelay = 100;
        readDelay = 100;
      }
      if (isExtendedWait) {
        maxReads = 30;
        firstReadDelay = 100;
        readDelay = 100;
      }
      let resultOptions = [];
      let hasNoResults = false;
      for (let readIndex = 0; readIndex < maxReads; readIndex++) {
        if (isProfileItemInput && !isProfileItemCurrent() || readIndex > 0 && (await delay(readIndex === 1 ? firstReadDelay : readDelay), isProfileItemInput && !isProfileItemCurrent())) return {
          modalElement: null,
          optionElements: [],
          hasNoResults: false
        };
        if (stateSearchContext && (!stateSearchContext.current() || !ownsSearch()) || isGuardedSearch && (!listbox.isConnected || listbox.id !== getComboboxListboxId(input)) || verifiedGeographyContext && (!verifiedGeographyContext.current() || !ownsSearch())) return {
          modalElement: null,
          optionElements: [],
          hasNoResults: true
        };
        const rawOptionElements = readOptionElements();
        if ((resultOptions = rawOptionElements.filter(element => !isNoResultsOption(element))).length > 0 && resultOptions.length === initialOptionTexts?.size && resultOptions.every(isStaleOption)) {
          resultOptions = [];
          stableSnapshot = undefined;
          continue;
        }
        hasNoResults = resultOptions.length === 0 && (rawOptionElements.some(isNoResultsOption) || listboxShowsNoResults(listbox));
        const resultTexts = getOptionTexts(resultOptions);
        if (isCompositePostalSearch) {
          const allMatchPostal = resultTexts.length > 0 && resultTexts.every(optionText => {
            const postalPart = optionText.normalize("NFKC").split(",", 1)[0].trim();
            return postalPart === searchValue || /^\d{5}$/.test(searchValue) && postalPart.startsWith(`${searchValue}-`) && /^\d{5}-\d{4}$/.test(postalPart);
          });
          if (!allMatchPostal) {
            stableSnapshot = undefined;
            continue;
          }
          const now = Date.now();
          const signature = JSON.stringify(resultTexts);
          if (stableSnapshot?.signature !== signature) stableSnapshot = {
            signature,
            since: now
          };
          if (now - searchStartedAt < 750 || now - stableSnapshot.since < 300 || input.getAttribute("aria-expanded") !== "true") continue;
          return {
            modalElement: listbox,
            optionElements: resultOptions,
            hasNoResults: false
          };
        }
        let resultMatchIndex = -1;
        resultMatchIndex = isProfileItemInput ? findProfileItemOptionIndex(resultTexts, matchValue) : findOptionIndex(resultTexts, matchValue);
        logComboboxDebug("read-options", input, {
          expectedValue: value,
          searchValue,
          readIndex,
          optionCount: resultTexts.length,
          optionTexts: resultTexts.slice(0, 12),
          matchedIndex: resultMatchIndex
        });
        if (resultMatchIndex !== -1 || hasNoResults && !isProfileItemInput && !isExtendedWait) return {
          modalElement: listbox,
          optionElements: resultOptions,
          hasNoResults
        };
        if (isProfileItemInput && Date.now() >= profileItemDeadline) return {
          modalElement: listbox,
          optionElements: [],
          hasNoResults: true
        };
      }
      return isCompositePostalSearch ? {
        modalElement: listbox,
        optionElements: [],
        hasNoResults
      } : isProfileItemInput ? {
        modalElement: listbox,
        optionElements: [],
        hasNoResults: true
      } : isCompositePostalSearch ? {
        modalElement: listbox,
        optionElements: [],
        hasNoResults
      } : {
        modalElement: listbox,
        optionElements: resultOptions,
        hasNoResults
      };
    };
    const isSelectableOption = (option, listbox) => isElementVisible(option) && listbox.contains(option) && !option.closest('[aria-disabled="true"], [disabled], [inert]');
    if (stateSearchContext) {
      const {
        code: stateCode,
        country: countryInput,
        current: isContextCurrent,
        matchesCurrentValue
      } = stateSearchContext;
      const stateName = STATE_MAP[stateCode];
      const isStillCurrent = () => isContextCurrent() && ownsSearch();
      for (const searchTerm of [stateCode, stateName]) {
        const {
          modalElement: stateListbox,
          optionElements: stateOptionElements
        } = await searchOptions(searchTerm, value, true);
        if (!stateListbox || !isStillCurrent()) return false;
        const matchingOptions = stateOptionElements.filter(option => getOracleStateSearchCode("region2", getOptionTexts([option])[0]) === stateCode);
        if (matchingOptions.length > 1) break;
        if (matchingOptions.length === 0) continue;
        if (!isSelectableOption(matchingOptions[0], stateListbox)) return false;
        await activateOption(matchingOptions[0]);
        const isStateCommitted = () => isContextCurrent() && matchesCurrentValue() && input.getAttribute("aria-expanded") === "false" && !isSelectInvalid(input) && input.checkValidity();
        await delay(800);
        return isStateCommitted() && (await verifyCommittedSelections([countryInput, input])) && isStateCommitted();
      }
      if (isStillCurrent()) await dismissDropdown(input);
      return false;
    }
    for (let attempt = 0; attempt < retryLimit; attempt++) {
      logOracleFlow("select:attempt", {
        name: fieldName,
        attempt,
        retryLimit,
        elapsedMs: Date.now() - startedAt
      });
      logComboboxDebug("attempt:start", input, {
        expectedValue: value,
        attempt,
        retryLimit
      });
      if (attempt > 0) {
        await delay(600 + 300 * attempt);
        logComboboxDebug("attempt:reopen-before", input, {
          expectedValue: value,
          attempt
        });
        await openSelectDropdown(input);
        await delay(150);
        logComboboxDebug("attempt:reopen-after", input, {
          expectedValue: value,
          attempt
        });
      }
      let searchResult = await searchOptions(verifiedGeographyContext?.searchValue ?? value, value, !!verifiedGeographyContext);
      if (isProfileItemInput && !isProfileItemCurrent() || isDirectorySearch && (!verifiedGeographyContext?.current() || !ownsSearch())) return false;
      let optionElements = searchResult.optionElements;
      let optionTexts = getOptionTexts(optionElements);
      let matchedIndex = isProfileItemInput ? findProfileItemOptionIndex(optionTexts, value) : findOptionIndex(optionTexts);
      if (hasWriteGuard) logOracleFlow("search-address:directory-options", {
        county: requireExactCounty,
        hasListbox: !!searchResult.modalElement,
        noResults: searchResult.hasNoResults,
        optionCount: optionTexts.length,
        uniqueMatch: matchedIndex !== -1
      });
      if (isProfileItemInput && profileItemKind === "skill" && matchedIndex === -1 && normalizeProfileItemValue(value, "skill") === "sql alchemy") {
        searchResult = await searchOptions("SQL", value);
        if (!isProfileItemCurrent()) return false;
        matchedIndex = findProfileItemOptionIndex(optionTexts = getOptionTexts(optionElements = searchResult.optionElements), value);
      }
      const postalPrefix = requireCompositePostal ? null : getPostalCodeSearchPrefix(fieldName, value);
      if (matchedIndex === -1 && postalPrefix) {
        logOracleFlow("postal-prefix-search:start", {
          name: fieldName,
          attempt,
          expectedLength: value.length,
          prefixLength: postalPrefix.length,
          priorNoResults: searchResult.hasNoResults
        });
        matchedIndex = findOptionIndex(optionTexts = getOptionTexts(optionElements = (searchResult = await searchOptions(postalPrefix, value)).optionElements));
        logOracleFlow("postal-prefix-search:done", {
          name: fieldName,
          attempt,
          optionCount: optionTexts.length,
          matched: matchedIndex,
          noResults: searchResult.hasNoResults
        });
      }
      if (searchResult.hasNoResults) {
        logComboboxDebug("no-results:close", input, {
          expectedValue: value,
          attempt
        });
        if (isSalarySelect) await closeOpenListbox();else if (!isDirectorySearch || verifiedGeographyContext?.current() && ownsSearch()) await dismissDropdown(input);
        return false;
      }
      if (optionElements.length === 0 && !input.value?.trim() && !isSalarySelect && !isDirectorySearch && !isAddressLine1Field(fieldName)) {
        const fallbackValue = isCountryFieldName(fieldName) ? value : value.substring(0, Math.ceil(value.length / 2));
        logComboboxDebug("fallback-search:start", input, {
          expectedValue: value,
          attempt,
          fallbackValue
        });
        simulateTextInput(input, fallbackValue);
        await delay(1100);
        matchedIndex = findOptionIndex(optionTexts = getOptionTexts(optionElements = (searchResult = await searchOptions(fallbackValue)).optionElements));
      }
      logOracleFlow("select:options", {
        name: fieldName,
        attempt,
        optionCount: optionTexts.length,
        matched: matchedIndex,
        elapsedMs: Date.now() - startedAt
      });
      logComboboxDebug("match-options", input, {
        expectedValue: value,
        attempt,
        matchedIndex,
        optionCount: optionTexts.length,
        optionTexts: optionTexts.slice(0, 12)
      });
      if (isSalarySelect && matchedIndex === -1) {
        await closeOpenListbox();
        return false;
      }
      if (matchedIndex === -1 && isAddressLine1Field(fieldName) && optionTexts.length === 1) logComboboxDebug("address-line:sole-option", input, {
        expectedValue: value,
        attempt,
        optionText: optionTexts[matchedIndex = 0]
      });
      if (matchedIndex === -1 && isCountryFieldName(fieldName) && searchResult.modalElement) {
        const alternateMatch = await searchCountryByScrolling({
          element: input,
          expectedValue: value,
          fieldName,
          modalElement: searchResult.modalElement,
          optionXPath: OPTION_X_PATH
        });
        if (alternateMatch) {
          optionElements = alternateMatch.optionElements;
          matchedIndex = alternateMatch.matchedIndex;
        }
      }
      if (matchedIndex !== -1) {
        const optionText = getOptionTexts(optionElements)[matchedIndex];
        const requiresGeographyProof = verifiedGeographyContext && (independentAddressLocation || hasGeographyOptions([optionText]));
        const commitValue = (isOraclePhoneCountryCodeField(fieldName) || isAddressLine1Field(fieldName)) && optionText ? optionText : value;
        logComboboxDebug("select-option:before", input, {
          expectedValue: value,
          attempt,
          matchedIndex,
          optionText
        });
        if (isProfileItemInput && !isProfileItemCurrent() || verifiedGeographyContext && (!verifiedGeographyContext.current() || !ownsSearch())) return false;
        if (isDirectorySearch && (!searchResult.modalElement || !isSelectableOption(optionElements[matchedIndex], searchResult.modalElement))) {
          if (hasWriteGuard) logOracleFlow("search-address:directory-rejected", {
            county: requireExactCounty
          });
          return false;
        }
        await activateOption(optionElements[matchedIndex]);
        if (isDirectorySearch && verifiedGeographyContext) {
          const isGeographyCommitted = () => verifiedGeographyContext.current() && verifiedGeographyContext.matchesCurrentValue() && input.getAttribute("aria-expanded") === "false" && !isSelectInvalid(input) && input.checkValidity();
          await delay(800);
          const isDirectoryCommitted = isGeographyCommitted() && (await verifyCommittedSelections([input])) && isGeographyCommitted();
          if (hasWriteGuard) logOracleFlow("search-address:directory-proof", {
            county: requireExactCounty,
            committed: isDirectoryCommitted
          });
          return isDirectoryCommitted;
        }
        if (isProfileItemInput) {
          let stableSince;
          if (!isProfileItemCurrent()) return false;
          input.blur();
          const isProfileItemCommitted = () => isProfileItemCurrent() && isElementRendered(input) && normalizeProfileItemValue(input.value, profileItemKind) === normalizeProfileItemValue(value, profileItemKind) && input.getAttribute("aria-expanded") !== "true" && !isSelectInvalid(input) && input.checkValidity() && !hasVisibleValidation(profileItemBlock);
          const settled = await waitForCondition(() => !isProfileItemCurrent() || (isProfileItemCommitted() ? (stableSince ??= Date.now(), Date.now() - stableSince >= 600) : (stableSince = undefined, false)), {
            timeout: 4000,
            interval: 50,
            observeTarget: profileItemBlock
          });
          return settled && isProfileItemCurrent() && isProfileItemCommitted() && stableSince !== undefined && Date.now() - stableSince >= 600;
        }
        logComboboxDebug("select-option:after", input, {
          expectedValue: value,
          attempt,
          matchedIndex,
          optionText
        });
        let committed = await waitForSelectCommit(input, commitValue, fieldName);
        if (!committed && (requiresGeographyProof || isAddressLine1Field(fieldName))) return false;
        logComboboxDebug("commit-check:after-click", input, {
          expectedValue: value,
          attempt,
          committed
        });
        if (!committed && isCountryFieldName(fieldName)) {
          committed = await tryAlternateClickTargets({
            optionElement: optionElements[matchedIndex],
            inputElement: input,
            expectedValue: commitValue,
            fieldName,
            attempt
          });
          logComboboxDebug("commit-check:after-alternate-targets", input, {
            expectedValue: value,
            attempt,
            committed
          });
        }
        if (!committed && isCountryFieldName(fieldName)) {
          logComboboxDebug("keyboard-confirm-current:before", input, {
            expectedValue: value,
            attempt
          });
          await selectViaKeyboard(input, "confirm-current");
          logComboboxDebug("keyboard-confirm-current:after", input, {
            expectedValue: value,
            attempt
          });
          committed = await waitForSelectCommit(input, commitValue, fieldName);
          logComboboxDebug("commit-check:after-confirm-current", input, {
            expectedValue: value,
            attempt,
            committed
          });
        }
        if (!(committed || isSalarySelect || isOracleNationalityField(fieldName))) {
          logComboboxDebug("keyboard-select:before", input, {
            expectedValue: value,
            attempt
          });
          await selectViaKeyboard(input);
          logComboboxDebug("keyboard-select:after", input, {
            expectedValue: value,
            attempt
          });
          committed = await waitForSelectCommit(input, commitValue, fieldName);
          logComboboxDebug("commit-check:after-keyboard-select", input, {
            expectedValue: value,
            attempt,
            committed
          });
        }
        if (committed && isEducationMajorSelect) {
          await delay(350);
          committed = isSelectValueCommitted(input, value, fieldName);
          logComboboxDebug("commit-check:major-stable", input, {
            expectedValue: value,
            attempt,
            committed
          });
        }
        if (!committed) {
          logComboboxDebug("attempt:not-committed", input, {
            expectedValue: value,
            attempt
          });
          if (isSalarySelect) {
            await closeOpenListbox();
            return false;
          }
          continue;
        }
        if (isCountryFieldName(fieldName)) logComboboxDebug("close-committed:skipped-country", input, {
          expectedValue: value,
          attempt
        });else {
          if (isSalarySelect) return true;
          if (isEducationMajorSelect) logComboboxDebug("close-committed:skipped-major", input, {
            expectedValue: value,
            attempt
          });else if (isOracleMultiSelectInput(input)) await clickCloseDropdownButton(input);else {
            logComboboxDebug("close-committed:before", input, {
              expectedValue: value,
              attempt
            });
            await dispatchChangeAndClose(input);
            logComboboxDebug("close-committed:after", input, {
              expectedValue: value,
              attempt
            });
          }
        }
        if (isAddressSelect) {
          await delay(isCountryFieldName(fieldName) ? 1200 : 800);
          logComboboxDebug("address-dependent-delay:after", input, {
            expectedValue: value,
            attempt
          });
        }
        if (isCountryFieldName(fieldName) && isSelectValueCommitted(input, commitValue, fieldName)) {
          logComboboxDebug("country-close-after-dependent:before", input, {
            expectedValue: value,
            attempt
          });
          await clickCloseDropdownButton(input);
          logComboboxDebug("country-close-after-dependent:after", input, {
            expectedValue: value,
            attempt
          });
        }
        if (isSelectValueCommitted(input, commitValue, fieldName)) {
          if (requiresGeographyProof && verifiedGeographyContext && (!verifiedGeographyContext.current() || !verifiedGeographyContext.matchesCurrentValue() || !(await verifyCommittedSelections([input])) || !verifiedGeographyContext.current() || !verifiedGeographyContext.matchesCurrentValue())) return false;
          logComboboxDebug("success", input, {
            expectedValue: value,
            attempt
          });
          return true;
        }
        logComboboxDebug("post-close:not-committed", input, {
          expectedValue: value,
          attempt
        });
      }
    }
    if (isDirectorySearch && verifiedGeographyContext?.current() && ownsSearch()) await dismissDropdown(input);else logComboboxDebug("failed:no-cleanup", input, {
      expectedValue: value
    });
    return false;
  }
  const dropdownButton = getFirstOrderedNode("./ancestor::div[contains(@class, 'input-field-container__left')]/following-sibling::div[contains(@class, 'input-field-container__right')]//button[contains(@class, 'icon-dropdown-arrow icon-dropdown-arrow__open')]", input);
  return dropdownButton ? (triggerEvents(dropdownButton, ["click", "mousedown", "mouseup"]), await delay(200), true) : (input.blur(), false);
}
function getPostalCodeSearchPrefix(fieldName, value) {
  const normalizedName = String(fieldName ?? "").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  if (!new Set(["postalcode", "zipcode", "zip"]).has(normalizedName)) return null;
  const alphanumericValue = value.replace(/[^a-zA-Z0-9]/g, "");
  return alphanumericValue.length <= 3 ? null : alphanumericValue.slice(0, 3);
}
function simulateTextInput(input, text) {
  setNativeInputValue(input, text);
  const inputEvent = typeof InputEvent === "function" ? new InputEvent("input", {
    bubbles: true,
    cancelable: true,
    data: text,
    inputType: "insertText"
  }) : new Event("input", {
    bubbles: true,
    cancelable: true
  });
  input.dispatchEvent(inputEvent);
}
function getComboboxListboxId(input) {
  const ariaControls = input.getAttribute("aria-controls")?.trim();
  if (ariaControls) return ariaControls;
  const toggleButton = typeof document !== "undefined" && typeof document.getElementById === "function" && input.id ? document.getElementById(`${input.id}-toggle-button`) : null;
  const toggleAriaControls = toggleButton?.getAttribute("aria-controls")?.trim();
  return toggleAriaControls || `${input.id}-listbox`;
}
function getComboboxToggleButton(input) {
  return typeof document !== "undefined" && typeof document.getElementById === "function" && input.id ? document.getElementById(`${input.id}-toggle-button`) : null;
}
function getControlledListboxes(input) {
  if (typeof document === "undefined" || typeof document.getElementById !== "function") return [];
  const toggleButton = getComboboxToggleButton(input);
  const listboxIds = [input.getAttribute("aria-controls")?.trim(), toggleButton?.getAttribute("aria-controls")?.trim()].filter((id, index, ids) => !!id && ids.indexOf(id) === index);
  return listboxIds.flatMap(listboxId => {
    const listbox = document.getElementById(listboxId);
    return listbox ? [listbox] : [];
  });
}
function getVisibleControlledListboxes(input) {
  return getControlledListboxes(input).filter(isElementVisible);
}
function hasVisibleListbox(input) {
  return getVisibleControlledListboxes(input).length > 0;
}
function isComboboxExpanded(input) {
  return input.getAttribute("aria-expanded") === "true" || getComboboxToggleButton(input)?.getAttribute("aria-expanded") === "true";
}
function readComboboxOptions(input, expectedValue, fieldName, isOptionMatch = (expected, optionText) => normalizeText(expected) === normalizeText(optionText)) {
  const listboxes = getVisibleControlledListboxes(input);
  if (listboxes.length !== 1) return {
    listbox: null,
    optionElements: [],
    matchedIndex: -1,
    hasNoResults: false,
    ambiguous: listboxes.length > 1
  };
  const listbox = listboxes[0];
  const candidateNodes = dedupeOptionElements(getOrderedNodes(COMBOBOX_OPTION_XPATH, listbox));
  const optionElements = candidateNodes.filter(node => !isNoResultsOption(node) && isElementVisible(node));
  const optionTexts = getOptionTexts(optionElements);
  const matchedIndexes = optionTexts.flatMap((text, optionIndex) => text && isOptionMatch(expectedValue, text) ? [optionIndex] : []);
  const hasSingleMatch = matchedIndexes.length === 1;
  const confirmedIndex = hasSingleMatch ? findOracleSelectOptionIndex(expectedValue, [optionTexts[matchedIndexes[0]]], fieldName) : -1;
  return {
    listbox,
    optionElements,
    matchedIndex: confirmedIndex === -1 ? -1 : matchedIndexes[0],
    hasNoResults: optionElements.length === 0 && (candidateNodes.some(isNoResultsOption) || listboxShowsNoResults(listbox)),
    ambiguous: matchedIndexes.length > 1
  };
}
export async function fillOracleProtectedStreet(input, streetAddress, isStillCurrent, fallbackSearchText, readCommit = readOracleSelectCommit) {
  let selectedOption;
  if (!isStillCurrent() || input.value.trim()) return false;
  const searchTexts = new Set([streetAddress, fallbackSearchText].map(searchValue => searchValue.trim()).filter(Boolean));
  const matchesStreet = (expected, candidate) => normalizeOracleStreetAddress(expected) === normalizeOracleStreetAddress(candidate) || matchesOracleResolvedAddress(expected, candidate);
  const readStreetOptions = () => readComboboxOptions(input, streetAddress, "addressLine1", matchesStreet);
  for (const searchText of searchTexts) {
    if (!isStillCurrent() || input.value.trim() || (await openSelectDropdown(input), await delay(200), !isStillCurrent() || input.value.trim())) return false;
    const isPrimarySearch = searchText === streetAddress.trim();
    const initialOptions = readStreetOptions();
    const initialSoleOptionText = initialOptions.optionElements.length === 1 ? initialOptions.optionElements[0].textContent?.trim() : undefined;
    const readSelectableOption = () => {
      const currentOptions = readStreetOptions();
      const isBusy = currentOptions.listbox?.getAttribute("aria-busy") === "true";
      const hasNewSoleOption = currentOptions.optionElements.length === 1 && (currentOptions.listbox !== initialOptions.listbox || currentOptions.optionElements[0].textContent?.trim() !== initialSoleOptionText);
      const targetIndex = isPrimarySearch && hasNewSoleOption ? 0 : currentOptions.matchedIndex;
      return {
        options: currentOptions,
        busy: isBusy,
        option: isBusy ? undefined : currentOptions.optionElements[targetIndex]
      };
    };
    simulateTextInput(input, searchText);
    await waitForCondition(() => !isStillCurrent() || !!readSelectableOption().option, {
      timeout: 4500,
      interval: 100,
      observeTarget: input.ownerDocument.body
    });
    if (!isStillCurrent() || normalizeText(input.value) !== normalizeText(searchText)) return false;
    const {
      options: optionState,
      busy,
      option: readyOption
    } = readSelectableOption();
    logOracleFlow("protected-street:options", {
      optionCount: optionState.optionElements.length,
      matched: optionState.matchedIndex >= 0,
      hasListbox: !!optionState.listbox,
      hasNoResults: optionState.hasNoResults,
      ambiguous: optionState.ambiguous,
      busy,
      readyToSelect: !!readyOption
    });
    if (readyOption) {
      selectedOption = readyOption;
      break;
    }
    simulateTextInput(input, "");
    input.blur();
    const menuClosed = await waitForCondition(() => !hasVisibleListbox(input), {
      timeout: 1000,
      interval: 100,
      observeTarget: input.ownerDocument.body
    });
    if (!menuClosed) return false;
  }
  if (!selectedOption) return false;
  const selectedText = selectedOption.textContent?.trim() ?? "";
  await activateOption(selectedOption);
  if (!isStillCurrent()) return false;
  input.blur();
  const normalizedExpected = normalizeOracleStreetAddress(streetAddress);
  const normalizedSelected = normalizeOracleStreetAddress(selectedText);
  const selectedStreetLine = normalizedSelected.split(",")[0];
  const isReadbackMatched = () => {
    const normalizedValue = normalizeOracleStreetAddress(input.value);
    return !!normalizedValue && (normalizedValue === normalizedSelected || normalizedValue === selectedStreetLine || normalizedValue === normalizedExpected.split(",")[0] || matchesStreet(streetAddress, input.value)) && !isComboboxExpanded(input) && !hasVisibleListbox(input) && !isSelectInvalid(input) && input.checkValidity();
  };
  const readbackMatched = await waitForCondition(() => !isStillCurrent() || isReadbackMatched(), {
    timeout: 2500,
    interval: 100,
    observeTarget: input.ownerDocument.body
  });
  if (!readbackMatched) {
    logOracleFlow("protected-street:readback", {
      matched: false
    });
    return false;
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    if (!isStillCurrent() || !isReadbackMatched()) return false;
    const valueBeforeCommit = input.value;
    if ((await readCommit(input)) === true) {
      const isCommitted = isStillCurrent() && input.value === valueBeforeCommit && isReadbackMatched();
      logOracleFlow("protected-street:readback", {
        matched: true,
        committed: isCommitted
      });
      return isCommitted;
    }
    if (attempt < 2) await delay(150);
  }
  logOracleFlow("protected-street:readback", {
    matched: true,
    committed: false
  });
  return false;
}
function openComboboxMenu(input) {
  input.focus();
  if (isComboboxExpanded(input) || hasVisibleListbox(input)) return;
  const toggleButton = getComboboxToggleButton(input);
  if (toggleButton) {
    const isOpen = () => isComboboxExpanded(input) || hasVisibleListbox(input);
    for (const eventType of ["pointerover", "mouseover", "pointerenter", "mouseenter", "pointerdown", "mousedown", "pointerup", "mouseup"]) {
      dispatchPointerEvent(toggleButton, eventType);
      if (isOpen()) return;
    }
    toggleButton.click?.();
    return;
  }
  input.click();
}
function clickOptionElement(optionElement) {
  const clickTarget = getOptionClickTargets(optionElement)[0];
  return !!(clickTarget && isElementVisible(clickTarget)) && (clickTarget.scrollIntoView?.({
    block: "nearest",
    inline: "nearest"
  }), clickTarget.click?.(), true);
}
async function selectTimelineDateOption(input, expectedValue, fieldName, resolveInput = () => input.isConnected === false ? null : input) {
  const initialInput = resolveInput();
  if (!initialInput) return false;
  openComboboxMenu(initialInput);
  const observeTarget = typeof document !== "undefined" ? document.body : undefined;
  const waitForMatchingOption = () => waitForCondition(() => {
    const currentInput = resolveInput();
    if (!currentInput) return false;
    const currentOptions = readComboboxOptions(currentInput, expectedValue, fieldName);
    return currentOptions.matchedIndex !== -1;
  }, {
    timeout: 4000,
    interval: 150,
    observeTarget,
    onDiagnostic: diagnostic => logTimelineDateDebug("options-wait", fieldName, diagnostic)
  });
  let hasMatch = await waitForMatchingOption();
  if (!(hasMatch || resolveInput() !== initialInput || initialInput.isConnected === false || initialInput.disabled || isComboboxExpanded(initialInput) || hasVisibleListbox(initialInput))) {
    logTimelineDateDebug("reopen-closed-menu", fieldName);
    openComboboxMenu(initialInput);
    hasMatch = await waitForMatchingOption();
  }
  if (!hasMatch) return false;
  const liveInput = resolveInput();
  if (!liveInput) return false;
  const optionState = readComboboxOptions(liveInput, expectedValue, fieldName);
  if (optionState.hasNoResults || optionState.matchedIndex === -1) return false;
  const matchedOption = optionState.optionElements[optionState.matchedIndex];
  return !!(matchedOption && clickOptionElement(matchedOption)) && (await waitForCondition(() => {
    const latestInput = resolveInput();
    return !!latestInput && isSelectValueCommitted(latestInput, expectedValue, fieldName);
  }, {
    timeout: 4000,
    interval: 150,
    observeTarget,
    onDiagnostic: commitDiagnostic => logTimelineDateDebug("commit-wait", fieldName, commitDiagnostic)
  }));
}
async function openSelectDropdown(input) {
  input.focus();
  const toggleButton = typeof document !== "undefined" && typeof document.getElementById === "function" && input.id ? document.getElementById(`${input.id}-toggle-button`) : null;
  if (toggleButton) {
    const isExpanded = input.getAttribute("aria-expanded") === "true" || toggleButton.getAttribute("aria-expanded") === "true";
    if (!isExpanded) {
      input.dispatchEvent(createKeyboardEvent("keydown", "ArrowDown"));
      input.dispatchEvent(createKeyboardEvent("keyup", "ArrowDown"));
      await delay(100);
      const isOpened = input.getAttribute("aria-expanded") === "true" || toggleButton.getAttribute("aria-expanded") === "true" || !!document.getElementById(getComboboxListboxId(input));
      if (!isOpened) openViaToggleButton(input, toggleButton);
    }
    return;
  }
  input.click();
}
function openViaToggleButton(input, toggleButton) {
  const isOpen = () => input.getAttribute("aria-expanded") === "true" || toggleButton.getAttribute("aria-expanded") === "true" || !!(typeof document !== "undefined" && typeof document.getElementById === "function" && input.id && document.getElementById(getComboboxListboxId(input)));
  for (const eventType of ["pointerover", "mouseover", "pointerenter", "mouseenter", "pointerdown", "mousedown", "pointerup", "mouseup"]) {
    dispatchPointerEvent(toggleButton, eventType);
    if (isOpen()) return;
  }
  toggleButton.click?.();
}
function setNativeInputValue(input, value) {
  const prototype = Object.getPrototypeOf(input);
  const valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  if (valueSetter) valueSetter.call(input, value);else input.value = value;
}
function createKeyboardEvent(eventType, key) {
  return typeof KeyboardEvent === "function" ? new KeyboardEvent(eventType, {
    key,
    code: key,
    bubbles: true,
    cancelable: true
  }) : new Event(eventType, {
    bubbles: true,
    cancelable: true
  });
}
async function dismissDropdown(input) {
  input.dispatchEvent(createKeyboardEvent("keydown", "Escape"));
  input.dispatchEvent(createKeyboardEvent("keyup", "Escape"));
  input.blur();
  if (typeof document !== "undefined" && document.body) triggerEvents(document.body, ["mousedown", "mouseup", "click"]);
  await delay(50);
}
async function dispatchChangeAndClose(input) {
  if (input.getAttribute("aria-expanded") === "false") {
    await delay(50);
    return;
  }
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  await dismissDropdown(input);
}
async function clickCloseDropdownButton(input) {
  const closeButton = isOracleMultiSelectInput(input) ? Array.from(getOracleMultiSelectContainer(input)?.querySelectorAll("button") ?? []).find(button => button.id === `${input.id}-toggle-button` && (button.getAttribute("aria-label") || "").toLowerCase().startsWith("close the drop-down list")) : findDropdownToggleButton(input, "close");
  if (!closeButton) {
    await delay(100);
    return;
  }
  pressButton(closeButton);
  await delay(200);
}
function findDropdownToggleButton(input, action) {
  const labelPrefix = action === "close" ? "close the drop-down list" : "open the drop-down list";
  let ancestor = input.parentElement;
  for (let depth = 0; ancestor && depth < 8; depth++) {
    const buttons = typeof ancestor.querySelectorAll === "function" ? Array.from(ancestor.querySelectorAll("button")) : [];
    const matchedButton = buttons.find(button => {
      const label = button.getAttribute("aria-label") || button.getAttribute("title") || button.textContent || "";
      return label.trim().toLowerCase().startsWith(labelPrefix);
    });
    if (matchedButton) return matchedButton;
    ancestor = ancestor.parentElement;
  }
  return null;
}
function pressButton(button) {
  for (const eventType of ["pointerover", "mouseover", "pointerenter", "mouseenter", "pointerdown", "mousedown", "pointerup", "mouseup"]) dispatchPointerEvent(button, eventType);
  button.click?.();
}
async function activateOption(optionElement) {
  const clickTarget = getOptionClickTargets(optionElement)[0];
  if (clickTarget) {
    clickTarget.scrollIntoView?.({
      block: "nearest",
      inline: "nearest"
    });
    clickTarget.click?.();
    await delay(200);
  }
}
async function tryAlternateClickTargets({
  optionElement,
  inputElement,
  expectedValue,
  fieldName,
  attempt
}) {
  const clickTargets = getOptionClickTargets(optionElement);
  for (let targetIndex = 1; targetIndex < clickTargets.length; targetIndex++) {
    const target = clickTargets[targetIndex];
    logComboboxDebug("alternate-target:before", inputElement, {
      expectedValue,
      attempt,
      targetIndex,
      targetText: target.textContent?.trim()
    });
    clickAlternateTarget(target);
    await delay(250);
    const committed = await waitForSelectCommit(inputElement, expectedValue, fieldName);
    logComboboxDebug("alternate-target:after", inputElement, {
      expectedValue,
      attempt,
      targetIndex,
      committed
    });
    if (committed) return true;
  }
  return false;
}
function getOptionClickTargets(optionElement) {
  const targets = [];
  const addTarget = candidate => {
    const target = candidate;
    if (!(!target || "isConnected" in target && target.isConnected === false || targets.includes(target))) targets.push(target);
  };
  addTarget(optionElement.closest?.("[role='gridcell']"));
  addTarget(optionElement.closest?.("[role='option']"));
  addTarget(optionElement);
  addTarget(optionElement.closest?.("[role='row']"));
  return targets;
}
function clickAlternateTarget(target) {
  target.scrollIntoView?.({
    block: "nearest",
    inline: "nearest"
  });
  simulateFullClick(target);
}
async function searchCountryByScrolling({
  element,
  expectedValue,
  fieldName,
  modalElement,
  optionXPath
}) {
  const scrollers = findScrollableElements(modalElement);
  if (!scrollers.length) {
    logComboboxDebug("country-scroll-search:no-scroller", element, {
      expectedValue
    });
    return null;
  }
  for (const scroller of scrollers) {
    const maxScrollTop = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
    for (const scrollTop of getScrollPositions(maxScrollTop)) {
      scroller.scrollTop = scrollTop;
      scroller.dispatchEvent?.(new Event("scroll", {
        bubbles: true
      }));
      await delay(180);
      const optionElements = dedupeOptionElements(getOrderedNodes(optionXPath, modalElement).filter(node => !isNoResultsOption(node)));
      const optionTexts = getOptionTexts(optionElements);
      const matchedIndex = findOracleSelectOptionIndex(expectedValue, optionTexts, fieldName);
      logComboboxDebug("country-scroll-search:read-options", element, {
        expectedValue,
        matchedIndex,
        optionCount: optionTexts.length,
        optionTexts: optionTexts.slice(0, 12),
        scrollTop
      });
      if (matchedIndex !== -1) return {
        optionElements,
        matchedIndex
      };
    }
  }
  return null;
}
function findScrollableElements(root) {
  const scrollables = [];
  const addIfScrollable = candidate => {
    if (isScrollable(candidate)) if (!scrollables.includes(candidate)) scrollables.push(candidate);
  };
  addIfScrollable(root);
  if (typeof root.querySelectorAll === "function") for (const descendant of Array.from(root.querySelectorAll("*"))) addIfScrollable(descendant);
  return scrollables;
}
function isScrollable(node) {
  const element = node;
  return !!element && typeof element.scrollTop === "number" && typeof element.scrollHeight === "number" && typeof element.clientHeight === "number" && element.scrollHeight > element.clientHeight + 20;
}
function getScrollPositions(maxScrollTop) {
  if (maxScrollTop <= 0) return [0];
  const positions = new Set();
  for (const ratio of [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.88, 1]) positions.add(Math.round(maxScrollTop * ratio));
  for (let position = 0; position <= maxScrollTop; position += STEP) positions.add(position);
  positions.add(maxScrollTop);
  return [...positions].sort((lhs, rhs) => lhs - rhs);
}
function simulateFullClick(target) {
  for (const eventType of ["pointerover", "mouseover", "pointerenter", "mouseenter", "pointerdown", "mousedown", "pointerup", "mouseup", "click"]) dispatchPointerEvent(target, eventType);
  target.click?.();
}
function dispatchPointerEvent(target, eventType) {
  const rect = typeof target.getBoundingClientRect === "function" ? target.getBoundingClientRect() : null;
  const clientX = rect ? rect.left + rect.width / 2 : 0;
  const clientY = rect ? rect.top + rect.height / 2 : 0;
  const isPressed = eventType === "pointerdown" || eventType === "mousedown";
  const eventInit = {
    bubbles: true,
    cancelable: true,
    button: 0,
    buttons: isPressed ? 1 : 0,
    clientX,
    clientY,
    ...(typeof window !== "undefined" ? {
      view: window
    } : {})
  };
  const event = eventType.startsWith("pointer") && typeof PointerEvent === "function" ? new PointerEvent(eventType, {
    ...eventInit,
    pointerType: "mouse",
    isPrimary: true
  }) : typeof MouseEvent === "function" ? new MouseEvent(eventType, eventInit) : new Event(eventType, {
    bubbles: true,
    cancelable: true
  });
  target.dispatchEvent(event);
}
async function selectViaKeyboard(input, mode = "default") {
  if (mode === "confirm-current") {
    input.dispatchEvent(createKeyboardEvent("keydown", "Enter"));
    input.dispatchEvent(createKeyboardEvent("keyup", "Enter"));
    await delay(250);
    return;
  }
  input.dispatchEvent(createKeyboardEvent("keydown", "ArrowDown"));
  input.dispatchEvent(createKeyboardEvent("keyup", "ArrowDown"));
  input.dispatchEvent(createKeyboardEvent("keydown", "Enter"));
  input.dispatchEvent(createKeyboardEvent("keyup", "Enter"));
  await delay(200);
}
function normalizeText(text) {
  return typeof text === "string" ? text.replace(/\s+/g, " ").trim().toLowerCase() : "";
}
function normalizeOptionLabel(text) {
  return String(text ?? "").replace(/[\u2019']/g, "").replace(/[\u2010-\u2015]/g, "-").replace(/[./_-]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
}
function isDegreeListbox(element) {
  const ariaLabel = normalizeOptionLabel(element.getAttribute?.("aria-label"));
  if (ariaLabel === "degree") return true;
  const flowBlock = element.closest("apply-flow-block");
  if (element.closest('[data-qa="contentItemId"]') && flowBlock?.querySelector('[name="educationalEstablishment"]') && flowBlock.querySelector('[name="major"]') && !flowBlock.querySelector('[name="employerName"]')) return true;
  const rowText = normalizeOptionLabel(element.closest?.(".input-row")?.textContent);
  return rowText.startsWith("degree ");
}
function getDegreeKey(text) {
  const normalized = normalizeOptionLabel(text);
  return normalized ? /\bmba\b/.test(normalized) ? "mba" : /\bhigh school\b/.test(normalized) ? "highschool" : /\bged\b/.test(normalized) ? "ged" : /\b(?:associate|associates)\b/.test(normalized) ? "associate" : /\b(?:bachelor|bachelors|bs|ba|bsc)\b/.test(normalized) ? "bachelor" : /\b(?:master|masters|ms|ma|msc)\b/.test(normalized) ? "master" : /\b(?:doctor|doctorate|phd|ph d)\b/.test(normalized) ? "doctor" : /\b(?:jd|j d|juris doctor)\b/.test(normalized) ? "jd" : /\bpost\s*graduate\b.*\bdiploma\b/.test(normalized) ? "postgraduatediploma" : /\bcollege\b.*\bdiploma\b/.test(normalized) ? "collegediploma" : /\btrade\b/.test(normalized) ? "trade" : /\bother\b/.test(normalized) ? "other" : /\bnone|no degree\b/.test(normalized) ? "none" : normalized : "";
}
function matchesListboxOption(optionText, answers, isDegree) {
  if (isDegree) {
    const optionKey = getDegreeKey(optionText);
    return answers.some(answer => {
      const answerKey = getDegreeKey(answer);
      return !!answerKey && answerKey === optionKey;
    });
  }
  const normalizedOption = normalizeOptionLabel(optionText);
  return answers.some(candidateAnswer => normalizeOptionLabel(candidateAnswer) === normalizedOption);
}
function isCountryFieldName(fieldName) {
  return fieldName?.replace(/[^a-zA-Z0-9]/g, "").toLowerCase() === "country";
}
function isCountryLabel(label) {
  return label?.trim().toLowerCase() === "country";
}
function isAddressLine1Field(fieldName) {
  const normalizedName = fieldName?.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  return normalizedName === "address1" || normalizedName === "addressline1";
}
function isSelectInvalid(input) {
  return input.classList?.contains("cx-select-input--invalid") || input.getAttribute("aria-invalid") === "true";
}
function extractDialCode(text) {
  return String(text ?? "").match(/\+(\d{1,4})\b/)?.[1] ?? "";
}
function isDialCodeOnly(value) {
  return /^\s*\(?\+\d{1,4}\)?\s*$/.test(String(value ?? ""));
}
function hasDependentAddressFields() {
  return typeof document !== "undefined" && !!document.querySelector('input[name="addressLine1"], input[name="city"], input[name="region2"], input[name="postalCode"], input[name="region1"]');
}
function hasDependentDropdownHint(element) {
  let ancestor = element;
  for (let depth = 0; ancestor && depth < 12; depth++) {
    if (ancestor.textContent?.replace(/\s+/g, " ").includes("dependent drop-down lists")) return true;
    ancestor = ancestor.parentElement;
  }
  return false;
}
function findCountryClearButton(input) {
  let ancestor = input.parentElement;
  for (let depth = 0; ancestor && depth < 8; depth++) {
    const clearButtons = Array.from(ancestor.querySelectorAll("button")).filter(button => button.getAttribute("aria-label") === "Remove value for the Country field.");
    if (clearButtons.length === 1) return clearButtons[0];
    if (clearButtons.length > 1) break;
    ancestor = ancestor.parentElement;
  }
  return null;
}
function isInteractive(element) {
  return element.isConnected !== false && !element.disabled && !element.matches?.(":disabled") && !element.closest?.('[aria-disabled="true"]');
}
async function resetDependentAddress(countryInput) {
  const clearButton = findCountryClearButton(countryInput);
  logOracleFlow("country:dependent-reset:prepare", {
    hasExistingCountry: !!normalizeText(countryInput.value),
    hasClearButton: !!clearButton,
    dependentFieldsPresent: hasDependentAddressFields()
  });
  if (!clearButton || !isInteractive(countryInput) || !isInteractive(clearButton)) {
    console.warn("[oraclecloud][country] native dependent-address clear button unavailable");
    return false;
  }
  clearButton.click();
  const resetConfirmed = await waitForCondition(() => normalizeText(countryInput.value) === "" && !hasDependentAddressFields(), {
    timeout: 3000,
    interval: 50,
    observeTarget: document.body
  });
  logOracleFlow("country:dependent-reset:result", {
    resetConfirmed,
    countryCleared: normalizeText(countryInput.value) === "",
    dependentFieldsPresent: hasDependentAddressFields()
  });
  if (!resetConfirmed) console.warn("[oraclecloud][country] native dependent-address reset was not confirmed");
  return resetConfirmed;
}
function isSelectValueCommitted(input, expectedValue, fieldName) {
  if (isOracleMultiSelectInput(input)) {
    if (isSelectInvalid(input)) return false;
    const normalizedExpected = normalizeText(expectedValue);
    return !!normalizedExpected && getOracleMultiSelectValues(input).some(selectedValue => normalizeText(selectedValue) === normalizedExpected);
  }
  const rawValue = typeof input.value === "string" ? input.value : "";
  const normalizedValue = normalizeText(input.value);
  if (!normalizedValue || isSelectInvalid(input)) return false;
  if (isOracleNationalityField(fieldName) || isOracleSalarySelectField(fieldName)) return input.isConnected !== false && input.checkValidity() && !isComboboxExpanded(input) && !hasVisibleListbox(input) && findOracleSelectOptionIndex(expectedValue, [rawValue], fieldName) === 0;
  if (isTimelineDateField(input, fieldName)) return input.isConnected !== false && normalizedValue === normalizeText(expectedValue) && !isComboboxExpanded(input) && !hasVisibleListbox(input);
  if (isOraclePhoneCountryCodeField(fieldName)) {
    const expectedDialCode = extractDialCode(expectedValue);
    const actualDialCode = extractDialCode(rawValue);
    return !!expectedDialCode && expectedDialCode === actualDialCode;
  }
  if (isCountryFieldName(fieldName)) return normalizedValue === normalizeText(expectedValue) && (!hasDependentDropdownHint(input) || hasDependentAddressFields());
  if (isMajorField(fieldName)) return normalizedValue === normalizeText(expectedValue) && input.getAttribute("aria-expanded") !== "true";
  if (isAddressLine1Field(fieldName)) {
    const getStreetLine = address => normalizeText(address).split(",")[0].trim();
    return input.isConnected !== false && input.getAttribute("aria-expanded") !== "true" && !input.closest?.(".input-row--invalid") && input.validity?.valid !== false && (normalizedValue === normalizeText(expectedValue) || normalizedValue === getStreetLine(expectedValue));
  }
  return true;
}
async function waitForSelectCommit(input, expectedValue, fieldName) {
  return await waitForCondition(() => isSelectValueCommitted(input, expectedValue, fieldName), {
    timeout: isCountryFieldName(fieldName) ? 8000 : 1000,
    interval: 100,
    observeTarget: typeof document !== "undefined" ? document.body : undefined
  });
}
async function waitForXPathNode(xpath, interval = 500, maxAttempts = 10) {
  let attempt = 0;
  let node = null;
  while (!node && attempt < maxAttempts) if (!(node = getFirstOrderedNode(xpath))) {
    await delay(interval);
    attempt++;
  }
  return node;
}
function normalizeCheckboxValue(value) {
  return String(value ?? "").replace(/[./_-]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
}
function isAffirmativeValue(value) {
  const normalized = normalizeCheckboxValue(value);
  return ["true", "1", "yes"].includes(normalized);
}
function isNegativeValue(value) {
  const normalized = normalizeCheckboxValue(value);
  return ["false", "0", "no", "decline to state"].includes(normalized);
}
function resolveLiveCheckbox(input) {
  if (input.isConnected !== false) return input;
  if (!input.id || !input.ownerDocument) return null;
  const candidates = Array.from(input.ownerDocument.querySelectorAll("input")).filter(candidate => candidate.id === input.id);
  if (candidates.length !== 1) return null;
  const liveInput = candidates[0];
  return liveInput.isConnected && liveInput.type === input.type && liveInput.name === input.name ? liveInput : null;
}
function getCheckboxVisualButton(input) {
  const labels = Array.from(input.labels || []).filter(label => label.htmlFor === input.id && label.classList.contains("apply-flow-input-checkbox"));
  return labels.length !== 1 ? null : labels[0].querySelector(".apply-flow-input-checkbox__button");
}
function isCheckboxChecked(input) {
  const liveInput = resolveLiveCheckbox(input);
  if (!liveInput?.checked) return false;
  const visualButton = getCheckboxVisualButton(liveInput);
  if (!visualButton || visualButton.classList.contains("apply-flow-input-checkbox__button--checked")) return true;
  const label = liveInput.labels?.[0];
  return !(!label || liveInput.type !== "checkbox" || liveInput.labels.length !== 1 || liveInput.parentElement !== label.parentElement || liveInput.nextElementSibling !== label || label.querySelectorAll(".apply-flow-input-checkbox__button").length !== 1 || visualButton.getAttribute?.("data-bind")) && !!/\bchecked\s*:/.test(liveInput.getAttribute("data-bind") || "") && readNativeCheckboxStroke(visualButton, "::before") === true && readNativeCheckboxStroke(visualButton, "::after") === true;
}
async function fillSingleCheckbox(checkbox, answers, optionLabel) {
  const liveCheckbox = resolveLiveCheckbox(checkbox);
  if (!liveCheckbox || liveCheckbox.matches(":disabled") || liveCheckbox.closest('[aria-disabled="true"]')) return false;
  const normalizedOption = normalizeCheckboxValue(optionLabel);
  const shouldCheck = answers.some(answer => {
    if (isAffirmativeValue(answer)) return true;
    const normalizedAnswer = normalizeCheckboxValue(answer);
    return !!normalizedOption && normalizedAnswer === normalizedOption;
  });
  if (!shouldCheck && answers.some(isNegativeValue)) return !liveCheckbox.checked;
  if (shouldCheck && !liveCheckbox.checked) {
    const visualButton = getCheckboxVisualButton(liveCheckbox);
    (visualButton || liveCheckbox).click();
    await delay(50);
  }
  if (!shouldCheck) return false;
  const isChecked = await waitForCondition(() => isCheckboxChecked(liveCheckbox), {
    timeout: 1000,
    interval: 50,
    observeTarget: liveCheckbox.ownerDocument?.body
  });
  return isChecked && isCheckboxChecked(liveCheckbox);
}
export async function fillCheckBoxesField(field, answer) {
  const answers = Array.isArray(answer) ? answer : [answer];
  if (!answers.length || !field.$checkboxs.length) return false;
  const matchesOption = (answerValue, optionIndex) => !!normalizeCheckboxValue(field.options?.[optionIndex]) && normalizeCheckboxValue(answerValue) === normalizeCheckboxValue(field.options?.[optionIndex]);
  if (answers.some(answer => !isAffirmativeValue(answer) && !isNegativeValue(answer) && !field.$checkboxs.some((_checkbox, checkboxIndex) => matchesOption(answer, checkboxIndex)))) return false;
  const expectedChecked = field.$checkboxs.map((_checkbox, index) => answers.some(candidateAnswer => isAffirmativeValue(candidateAnswer) || matchesOption(candidateAnswer, index)));
  const hasNegativeAnswer = answers.some(isNegativeValue);
  let anyChecked = false;
  let allSucceeded = true;
  for (let i = 0; i < field.$checkboxs.length; i++) {
    const checkbox = field.$checkboxs[i];
    const optionLabel = field.options?.[i];
    const isChecked = await fillSingleCheckbox(checkbox, answers, optionLabel);
    const liveCheckbox = resolveLiveCheckbox(checkbox);
    if (liveCheckbox) {
      field.$checkboxs[i] = liveCheckbox;
      if (field.$input === checkbox) field.$input = liveCheckbox;
    }
    if (field.label === "Current Job" && isComboboxDebugEnabled()) {
      const inputRow = liveCheckbox?.closest?.(".input-row");
      const formBuilder = inputRow?.closest("form-builder");
      logOracleFlow("employment:current-job-state", {
        originalConnected: checkbox.isConnected,
        liveConnected: liveCheckbox?.isConnected,
        checked: liveCheckbox?.checked,
        visualChecked: !!inputRow?.querySelector(".apply-flow-input-checkbox__button--checked"),
        endFields: Array.from(formBuilder?.querySelectorAll('input[name="endDate"]') || []).map(endInput => ({
          readOnly: endInput.readOnly,
          disabled: endInput.disabled,
          required: !!endInput.closest(".input-row")?.querySelector(".input-row__label--required-star")
        }))
      });
    }
    if ((expectedChecked[i] || hasNegativeAnswer) && !isChecked) allSucceeded = false;
    if (isChecked) anyChecked = true;
  }
  return allSucceeded && anyChecked;
}
function isWritable(element) {
  return element.isConnected && !element.matches(":disabled") && !element.closest('[aria-disabled="true"]');
}
export async function fillListboxField(listbox, answer) {
  const answers = Array.isArray(answer) ? answer : [answer];
  const isDegreeField = !!listbox && isDegreeListbox(listbox);
  const reportFailure = (reason, details = {}) => {
    if (isDegreeField) {
      console.warn("[OracleCloud][Degree] pill-fill-failed " + JSON.stringify({
        reason,
        role: listbox.getAttribute("role"),
        connected: listbox.isConnected,
        writable: isWritable(listbox),
        answerCount: answers.length,
        matchKeys: answers.map(answerValue => {
          const degreeKey = getDegreeKey(answerValue);
          return KNOWN_DEGREE_KEYS.has(degreeKey) ? degreeKey : "unrecognized";
        }),
        ...details
      }));
    }
    return false;
  };
  if (!listbox || !isWritable(listbox) || !answers.length || answers.some(answerItem => typeof answerItem !== "string" || !answerItem.trim())) return reportFailure("unwritable-or-empty-answer");
  if (listbox.getAttribute("role") === "radiogroup" && answers.length !== 1) return reportFailure("ambiguous-single-choice");
  const originalParent = listbox.parentElement;
  const isListboxStable = () => isWritable(listbox) && listbox.parentElement === originalParent;
  const getPillNames = () => getOrderedNodes('.//span[contains(@class, "cx-select-pill-name")]', listbox);
  let pillNames = getPillNames();
  if (isDegreeField && pillNames.length === 0) {
    const deadline = Date.now() + 4000;
    while (isListboxStable() && pillNames.length === 0 && Date.now() < deadline && (await delay(100), isListboxStable())) pillNames = getPillNames();
    if (!isListboxStable()) return reportFailure("options-owner-changed");
    if (pillNames.length === 0) return reportFailure("options-timeout", {
      optionCount: 0
    });
  }
  const targets = [];
  for (const expectedAnswer of answers) {
    const exactMatches = pillNames.filter(pillName => normalizeOptionLabel(pillName.textContent) === normalizeOptionLabel(expectedAnswer));
    const matchedPills = exactMatches.length ? exactMatches : pillNames.filter(pillSpan => matchesListboxOption(pillSpan.textContent?.trim(), [expectedAnswer], isDegreeField));
    if (matchedPills.length !== 1) return reportFailure("option-match", {
      optionCount: pillNames.length,
      matchCount: matchedPills.length
    });
    const pillButton = getFirstOrderedNode("./ancestor::button", matchedPills[0]);
    if (!pillButton || !listbox.contains(pillButton) || !isWritable(pillButton)) return reportFailure("target-unavailable", {
      optionCount: pillNames.length,
      matchCount: matchedPills.length,
      targetFound: !!pillButton,
      targetOwned: !!pillButton && listbox.contains(pillButton),
      targetWritable: !!pillButton && isWritable(pillButton)
    });
    targets.push(pillButton);
  }
  const pillsRow = listbox.getAttribute("role") === "list" && listbox.classList.contains("cx-select-pills-container") ? listbox.closest(".input-row--multiselect.cx-multi-select-pills") : null;
  const pillButtons = pillsRow ? pillNames.map(pillSpan => getFirstOrderedNode("./ancestor::button", pillSpan)) : [];
  const targetSet = new Set(targets);
  const isPillStateConsistent = () => isListboxStable() && listbox.closest(".input-row--multiselect.cx-multi-select-pills") === pillsRow && pillButtons.length > 0 && new Set(pillButtons).size === pillButtons.length && new Set(pillNames.map(pillSpan => normalizeOptionLabel(pillSpan.textContent))).size === pillNames.length && getPillNames().length === pillNames.length && getPillNames().every((pillSpan, index) => pillSpan === pillNames[index]) && pillButtons.every((button: HTMLButtonElement) => !!button && listbox.contains(button) && button.closest("ul") === listbox && isWritable(button) && button.getAttribute("aria-disabled") !== "true" && ["true", "false"].includes(button.getAttribute("aria-pressed") || "") && button.getAttribute("aria-pressed") === "true" === button.classList.contains("cx-select-pill-section--selected"));
  if (pillsRow) {
    if (targetSet.size !== targets.length || !isPillStateConsistent()) return false;
    for (const button of (pillButtons as Iterable<HTMLButtonElement>)) if (!isPillStateConsistent() || !targetSet.has(button) && button.getAttribute("aria-pressed") === "true" && (button.click(), await delay(1000), !isPillStateConsistent() || button.getAttribute("aria-pressed") !== "false")) return false;
  }
  for (const target of targets) {
    if (!isListboxStable() || !listbox.contains(target) || !isWritable(target)) return reportFailure("target-changed");
    if (!target.classList.contains("cx-select-pill-section--selected")) {
      target.click();
      await delay(1000);
    }
  }
  const isSelected = isListboxStable() && (!pillsRow || isPillStateConsistent() && pillButtons.every((button: HTMLButtonElement) => button.getAttribute("aria-pressed") === "true" === targetSet.has(button))) && targets.every(target => listbox.contains(target) && isWritable(target) && target.classList.contains("cx-select-pill-section--selected"));
  return isSelected || reportFailure("selected-state-readback", {
    optionCount: pillNames.length,
    targetCount: targets.length,
    selectedClassCount: targets.filter(target => target.classList.contains("cx-select-pill-section--selected")).length,
    ariaCheckedCount: targets.filter(target => target.getAttribute("aria-checked") === "true").length
  });
}
export async function fillRadioGroupField(radioGroup, values) {
  if (!radioGroup || !isWritable(radioGroup) || values?.length !== 1 || !values[0]?.trim()) return false;
  const optionLabels = getOrderedNodes(".//label[contains(@class, 'apply-flow-input-checkbox') or contains(@class, 'apply-flow-input-radio')]", radioGroup);
  const matchingLabels = optionLabels.filter(label => label.textContent?.trim() === values[0]);
  if (matchingLabels.length !== 1) return false;
  const radioId = matchingLabels[0].getAttribute("for");
  if (!radioId) return false;
  const radioInput = document.getElementById(radioId) as HTMLInputElement;
  return !!(radioInput && radioInput.type === "radio" && radioGroup.contains(radioInput) && isWritable(radioInput)) && (radioInput.checked || radioInput.click(), await delay(200), isWritable(radioGroup) && radioGroup.contains(radioInput) && isWritable(radioInput) && radioInput.checked);
}
function getTimelineDateSectionKind(input) {
  if (getRegionSectionKind(input) === "combined") {
    const dialogContent = input.closest("timeline-form-builder.timeline-form-dialog__content");
    if (!dialogContent) return null;
    const matchingKinds = ["education", "experience"].filter(kind => matchesCombinedTimelineEditor(dialogContent, kind, false));
    return matchingKinds.length === 1 ? matchingKinds[0] : null;
  }
  const region = input.closest?.("[role='region']");
  const regionLabel = region?.getAttribute?.("aria-label") || "";
  return /\beducation\b/i.test(regionLabel) || /^college\s*\/\s*university(?:\s+required)?$/i.test(regionLabel.trim()) ? "education" : /\b(experience|employment)\b/i.test(regionLabel) || /^work\s+history(?:\s+required)?$/i.test(regionLabel.trim()) ? "experience" : null;
}
function getDatepickerRows(root) {
  return getOrderedNodes(`descendant-or-self::*[
      contains(@class, 'quick-apply-flow-datepicker-row')
      or contains(@class, 'datepicker-row')
    ]`, root);
}
function isMatchingDatepickerRow(row, normalizedLabel) {
  if (row.isConnected === false || !isInTimelineSection(row)) return false;
  const rowText = normalizeText(row.textContent);
  return !normalizedLabel || rowText.includes(normalizedLabel);
}
function findTimelineDateRow(kind, label) {
  const normalizedLabel = normalizeText(label);
  const kinds = kind ? [kind] : ["education", "experience"];
  const matchingRows = [];
  for (const sectionKind of kinds) {
    const sectionState = getTimelineSectionState(sectionKind);
    const sectionElement = sectionState.sectionElement;
    if (!sectionState.closed && sectionElement && sectionElement.isConnected !== false) for (const row of getDatepickerRows(sectionElement)) if (isMatchingDatepickerRow(row, normalizedLabel) && !matchingRows.includes(row)) matchingRows.push(row);
  }
  return matchingRows.length === 1 ? matchingRows[0] : null;
}
function getDatePartFromLabel(labelText) {
  const normalizedLabel = normalizeText(labelText);
  return /\bmonth\b/.test(normalizedLabel) ? "month" : /\bday\b/.test(normalizedLabel) ? "day" : /\byear\b/.test(normalizedLabel) ? "year" : null;
}
function getDateRowInputs(row, expectedParts?) {
  if (row.isConnected === false) return null;
  const selectInputs = getOrderedNodes(".//input[contains(@class,'cx-select-input')]", row);
  if (selectInputs.length !== 2 && selectInputs.length !== 3 || selectInputs.some(input => input.isConnected === false)) return null;
  const partOrder = selectInputs.length === 2 ? ["month", "year"] : ["month", "day", "year"];
  if (expectedParts && (expectedParts.length !== partOrder.length || expectedParts.some(part => !partOrder.includes(part)))) return null;
  const partLabels = getOrderedNodes(".//span[contains(@class,'input-field__label')]", row);
  const labeledParts = selectInputs.map((_input, index) => getDatePartFromLabel(partLabels[index]?.textContent));
  const hasLabeledParts = labeledParts.some(Boolean);
  const resolvedParts = hasLabeledParts ? labeledParts.every(Boolean) ? labeledParts : null : partOrder;
  if (!resolvedParts || new Set(resolvedParts).size !== resolvedParts.length || partOrder.some(part => !resolvedParts.includes(part))) return null;
  const inputsByPart = {
    month: null,
    day: null,
    year: null
  };
  resolvedParts.forEach((part, index) => {
    inputsByPart[part] = selectInputs[index] || null;
  });
  return {
    parts: partOrder,
    inputsByPart
  };
}
export async function fillDateField(field, value) {
  const dateValue = typeof value === "string" ? value.trim() : String(value ?? "");
  if (!dateValue) return false;
  if (!isInTimelineSection(field.$input)) return await fillTimelineDateSelects(field, dateValue);
  const sectionKind = getTimelineDateSectionKind(field.$input);
  if (getRegionSectionKind(field.$input) === "combined" && !sectionKind) return false;
  const findDateRow = () => findTimelineDateRow(sectionKind, field.label || field.$label?.textContent || "");
  const isStructureReady = await waitForCondition(() => {
    const row = findDateRow();
    return !!row && getDateRowInputs(row) !== null;
  }, {
    timeout: 4000,
    interval: 150,
    observeTarget: typeof document !== "undefined" ? document.body : undefined,
    onDiagnostic: diagnostic => logTimelineDateDebug("structure-wait", "date", diagnostic)
  });
  if (!isStructureReady) return false;
  const dateRow = findDateRow();
  const rowInputs = dateRow ? getDateRowInputs(dateRow) : null;
  if (!rowInputs) return false;
  const parts = rowInputs.parts;
  const expectedValues = new Map();
  for (const part of parts) {
    const partValue = transFormDateNumberToEg(dateValue, part);
    if (!partValue || partValue === "NaN") return false;
    expectedValues.set(part, partValue);
    const getPartInput = () => {
      const currentRow = findDateRow();
      return currentRow && getDateRowInputs(currentRow, parts)?.inputsByPart[part] || null;
    };
    const partInput = getPartInput();
    if (!partInput) return false;
    const fieldName = partInput.getAttribute("name") || partInput.id;
    if (!isTimelineDateFieldName(fieldName)) return false;
    const isFilled = await selectTimelineDateOption(partInput, partValue, fieldName, getPartInput);
    if (!isFilled) return false;
  }
  const finalRow = findDateRow();
  const finalRowInputs = finalRow ? getDateRowInputs(finalRow, parts) : null;
  return !!finalRowInputs && parts.every(part => {
    const partInput = finalRowInputs.inputsByPart[part];
    const expectedValue = expectedValues.get(part);
    const fieldName = partInput?.getAttribute("name") || partInput?.id;
    return !!(partInput && expectedValue && isTimelineDateFieldName(fieldName) && isSelectValueCommitted(partInput, expectedValue, fieldName));
  });
}
function isVisibleButton(button) {
  return isElementVisible(button);
}
const pendingSaveButtons = new WeakSet();
function isSavePending(saveButton) {
  return !!saveButton && pendingSaveButtons.has(saveButton) && saveButton.isConnected && (saveButton.disabled || saveButton.getAttribute("aria-disabled") === "true");
}
function getTimelineSectionXPath(kind) {
  return kind === "education" ? "//div[@role='region' and (contains(@aria-label, 'Education') or normalize-space(@aria-label)='College / University' or normalize-space(@aria-label)='College / University Required')] | .//timeline-form-builder[@class=\"timeline-form-dialog__content\"] | //div[contains(@class, 'apply-flow-block--work-and-education-timeline')]" : "//div[@role='region' and (contains(@aria-label, 'Experience') or contains(@aria-label, 'Employment') or normalize-space(@aria-label)='Work History' or normalize-space(@aria-label)='Work History Required')] | .//timeline-form-builder[@class=\"timeline-form-dialog__content\"] | //div[contains(@class, 'apply-flow-block--work-and-education-timeline')]";
}
function getRegionSectionKind(element) {
  const region = element.matches?.("[role='region']") ? element : element.closest?.("[role='region']");
  const regionLabel = region?.getAttribute?.("aria-label") || "";
  return /\beducation\b/i.test(regionLabel) && /\b(work|experience|employment)\b/i.test(regionLabel) ? "combined" : /\beducation\b/i.test(regionLabel) || /^college\s*\/\s*university(?:\s+required)?$/i.test(regionLabel.trim()) ? "education" : /\b(experience|employment)\b/i.test(regionLabel) || /^work\s+history(?:\s+required)?$/i.test(regionLabel.trim()) ? "experience" : null;
}
function matchesCombinedTimelineEditor(container, kind, expectClosed) {
  const editors = container.matches(EDITOR_SELECTOR) ? [container] : Array.from(container.querySelectorAll(EDITOR_SELECTOR));
  if (expectClosed) return editors.length === 0;
  if (editors.length !== 1 || !isElementVisible(editors[0])) return false;
  const editor = editors[0];
  const namedFields = Array.from(editor.querySelectorAll("input[name], select[name], textarea[name]")).filter(field => field.closest(EDITOR_SELECTOR) === editor && isElementVisible(field));
  const fieldNames = namedFields.map(field => field.getAttribute("name"));
  const employerNames = fieldNames.filter(name => normalizeFieldKey(name) === "employername");
  const jobTitleNames = fieldNames.filter(name => normalizeFieldKey(name) === "jobtitle");
  const schoolNames = fieldNames.filter(name => isSchoolField(name) || normalizeFieldKey(name) === "awardingbody");
  const degreeMajorNames = fieldNames.filter(name => isDegreeField(name) || isMajorField(name));
  return (!employerNames.length && !jobTitleNames.length || !schoolNames.length && !degreeMajorNames.length) && (kind === "experience" ? employerNames.length === 1 && jobTitleNames.length === 1 : schoolNames.length === 1 && degreeMajorNames.length > 0 && new Set(degreeMajorNames.map(normalizeFieldKey)).size === degreeMajorNames.length);
}
function isCompatibleTimelineSection(section, kind, expectClosed = false) {
  const sectionKind = getRegionSectionKind(section);
  if (sectionKind === "combined") return matchesCombinedTimelineEditor(section, kind, expectClosed);
  if (sectionKind) return sectionKind === kind;
  const otherKind = kind === "education" ? "experience" : "education";
  const regions = getOrderedNodes(".//*[@role='region']", section);
  const combinedRegions = regions.filter(region => getRegionSectionKind(region) === "combined");
  return combinedRegions.length ? combinedRegions.length === 1 && !regions.some(region => getRegionSectionKind(region) === otherKind) && matchesCombinedTimelineEditor(combinedRegions[0], kind, expectClosed) : !regions.some(region => getRegionSectionKind(region) === otherKind);
}
function keepInnermostSections(sections) {
  return sections.filter((section, _index, allSections) => !allSections.some(otherSection => otherSection !== section && typeof section.sectionElement.contains === "function" && section.sectionElement.contains(otherSection.sectionElement)));
}
function getTimelineSectionState(kind) {
  if (document.querySelector?.("timeline-form-inline input, timeline-form-inline textarea, timeline-form-inline select")) {
    const activeEditor = getOracleActiveTimelineEditor(kind);
    if (activeEditor.present) {
      const editorScope = activeEditor.scope;
      const editorSaveButtons = editorScope ? Array.from(editorScope.querySelectorAll("button.save-btn")).filter(isVisibleButton) : [];
      const editorCancelButtons = editorScope ? Array.from(editorScope.querySelectorAll("button.cancel-btn")).filter(isVisibleButton) : [];
      const hasSingleEditorButtons = editorSaveButtons.length <= 1 && editorCancelButtons.length <= 1;
      return {
        sectionElement: editorScope,
        saveButton: hasSingleEditorButtons && editorSaveButtons[0] || null,
        cancelButton: hasSingleEditorButtons && editorCancelButtons[0] || null,
        hasVisibleValidation: !!editorScope && Array.from(editorScope.querySelectorAll("p.input-row__validation")).some(validationElement => isElementVisible(validationElement) && !!validationElement.textContent?.trim()),
        closed: false
      };
    }
  }
  const sectionNodes = getOrderedNodes(getTimelineSectionXPath(kind)).filter((node, index, allNodes) => node?.isConnected !== false && allNodes.indexOf(node) === index);
  const sectionCandidates = sectionNodes.map(candidateSection => {
    const allSaveButtons = getOrderedNodes(".//button[contains(@class, 'button app-dialog__footer-button save-btn')]", candidateSection);
    const allCancelButtons = getOrderedNodes(".//button[contains(@class, 'button app-dialog__footer-button cancel-btn')]", candidateSection);
    const visibleSaveButtons = allSaveButtons.filter(isVisibleButton);
    const visibleCancelButtons = allCancelButtons.filter(isVisibleButton);
    const isCombinedSection = getRegionSectionKind(candidateSection) === "combined" || !!candidateSection.closest?.(".apply-flow-block--work-and-education-timeline");
    const visibleValidationRows = getOrderedNodes(".//p[contains(@class, 'input-row__validation')]", candidateSection).filter(validationRow => isElementVisible(validationRow) && !!validationRow.textContent?.trim() && (!isCombinedSection || !!validationRow.closest?.("timeline-form-builder.timeline-form-dialog__content, .timeline-form-content")));
    return {
      sectionElement: candidateSection,
      allSaveButtons,
      allCancelButtons,
      saveButtons: visibleSaveButtons,
      cancelButtons: visibleCancelButtons,
      validationRows: visibleValidationRows
    };
  });
  const activeCandidates = keepInnermostSections(sectionCandidates.filter(({
    saveButtons: candidateSaveButtons,
    cancelButtons: candidateCancelButtons,
    validationRows: candidateValidationRows
  }) => candidateSaveButtons.length > 0 || candidateCancelButtons.length > 0 || candidateValidationRows.length > 0));
  if (activeCandidates.length === 0) {
    if (sectionCandidates.length === 0) return {
      sectionElement: null,
      saveButton: null,
      cancelButton: null,
      hasVisibleValidation: false,
      closed: true
    };
    const innermostCandidates = keepInnermostSections(sectionCandidates);
    if (innermostCandidates.length !== 1) return {
      sectionElement: null,
      saveButton: null,
      cancelButton: null,
      hasVisibleValidation: false,
      closed: true
    };
    if (!isCompatibleTimelineSection(innermostCandidates[0].sectionElement, kind, true)) return {
      sectionElement: null,
      saveButton: null,
      cancelButton: null,
      hasVisibleValidation: false,
      closed: false
    };
    const {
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
    };
  }
  if (activeCandidates.length !== 1) return {
    sectionElement: null,
    saveButton: null,
    cancelButton: null,
    hasVisibleValidation: false,
    closed: false
  };
  const {
    sectionElement,
    saveButtons,
    cancelButtons,
    validationRows
  } = activeCandidates[0];
  if (!isCompatibleTimelineSection(sectionElement, kind)) return {
    sectionElement: null,
    saveButton: null,
    cancelButton: null,
    hasVisibleValidation: false,
    closed: false
  };
  const hasUniqueButtons = saveButtons.length <= 1 && cancelButtons.length <= 1;
  return hasUniqueButtons ? {
    sectionElement,
    saveButton: saveButtons[0] || null,
    cancelButton: cancelButtons[0] || null,
    hasVisibleValidation: validationRows.length > 0,
    closed: false
  } : {
    sectionElement: null,
    saveButton: null,
    cancelButton: null,
    hasVisibleValidation: false,
    closed: false
  };
}
async function waitForTimelineSectionClosed(kind, onDiagnostic, hadProfileItem = false) {
  const isClosedStable = createClosedStableCheck(kind);
  const isClosed = await waitForCondition(isClosedStable, {
    timeout: 5000,
    interval: 100,
    observeTarget: typeof document !== "undefined" ? document.body : undefined,
    onDiagnostic
  });
  return isClosed && (await waitForProfileItemClosed(kind, hadProfileItem));
}
async function waitForProfileItemClosed(kind, hadProfileItem = false) {
  const sections = getOrderedNodes(getTimelineSectionXPath(kind));
  return !(hadProfileItem || sections.some(section => section.querySelector?.(".profile-item-container"))) || waitForOracleProfileItemReady(kind, "closed");
}
function createClosedStableCheck(kind) {
  let closedSince = null;
  let closedSection = null;
  return () => {
    const state = getTimelineSectionState(kind);
    if (!state.closed) {
      closedSince = null;
      closedSection = null;
      return false;
    }
    const now = Date.now();
    return closedSince === null || state.sectionElement !== closedSection ? (closedSince = now, closedSection = state.sectionElement, false) : now - closedSince >= CLOSED_STABLE_MS;
  };
}
async function waitForTimelineSaveSettled(kind, hadProfileItem, saveButton) {
  const isClosedStable = createClosedStableCheck(kind);
  const isSettled = await waitForCondition(() => {
    const state = getTimelineSectionState(kind);
    return state.hasVisibleValidation || isClosedStable();
  }, {
    timeout: 15000,
    interval: 100,
    observeTarget: typeof document !== "undefined" ? document.body : undefined
  });
  const finalState = getTimelineSectionState(kind);
  const isSaved = isSettled && !finalState.hasVisibleValidation && isClosedStable() && (await waitForProfileItemClosed(kind, hadProfileItem));
  if (isSaved || finalState.hasVisibleValidation || !isSavePending(saveButton)) pendingSaveButtons.delete(saveButton);
  if (!isSaved) {
    const candidateSections = [...new Set(getOrderedNodes(getTimelineSectionXPath(kind)))].filter(node => node.isConnected);
    const collectMatches = selector => [...new Set(candidateSections.flatMap(candidate => [...(candidate.matches(selector) ? [candidate] : []), ...Array.from(candidate.querySelectorAll(selector))]))];
    const editors = collectMatches("timeline-form-builder.timeline-form-dialog__content");
    const saveButtons = collectMatches("button.save-btn");
    const cancelButtons = collectMatches("button.cancel-btn");
    console.warn("[OracleCloud][Timeline] save-not-settled " + JSON.stringify({
      kind,
      settled: isSettled,
      closed: finalState.closed,
      candidateCount: candidateSections.length,
      openCompatibleCount: candidateSections.filter(candidate => isCompatibleTimelineSection(candidate, kind)).length,
      closedCompatibleCount: candidateSections.filter(candidate => isCompatibleTimelineSection(candidate, kind, true)).length,
      editorCount: editors.length,
      visibleEditorCount: editors.filter(isElementVisible).length,
      saveButtonCount: saveButtons.length,
      visibleSaveButtonCount: saveButtons.filter(isVisibleButton).length,
      disabledSaveButtonCount: saveButtons.filter(button => button.disabled || button.getAttribute("aria-disabled") === "true").length,
      cancelButtonCount: cancelButtons.length,
      visibleCancelButtonCount: cancelButtons.filter(isVisibleButton).length,
      disabledCancelButtonCount: cancelButtons.filter(button => button.disabled || button.getAttribute("aria-disabled") === "true").length,
      hasVisibleValidation: finalState.hasVisibleValidation,
      originalSaveConnected: saveButton.isConnected,
      originalSavePending: isSavePending(saveButton),
      visibilityState: document.visibilityState
    }));
    logOracleFlow("timeline:save-validation", {
      saveDisabled: finalState.saveButton?.disabled,
      fields: finalState.sectionElement ? getOrderedNodes(".//p[contains(@class, 'input-row__validation')]", finalState.sectionElement).map(validationRow => {
        const inputRow = validationRow.closest?.(".input-row");
        const message = validationRow.textContent || "";
        return {
          label: inputRow?.querySelector("form-element-label")?.textContent?.replace(/\s+/g, " ").trim(),
          visible: isElementVisible(validationRow),
          messageLength: message.trim().length,
          requiredMessage: /required|must enter/i.test(message),
          incompleteDateMessage: /whole date/i.test(message),
          inputs: Array.from(inputRow?.querySelectorAll("input") || []).map(input => ({
            name: input.name,
            valueLength: input.value.length,
            readOnly: input.readOnly,
            invalid: input.getAttribute("aria-invalid")
          }))
        };
      }) : []
    });
  }
  return isSaved;
}
export async function openOracleTimelineEducationCard(card) {
  let editButton;
  const originalParent = card.parentElement;
  const isProfileItemTile = card.matches("article.apply-flow-profile-item-tile") && /^tile-\d+$/.test(card.id) && card.closest("apply-flow-block")?.querySelector("h2,h3")?.textContent?.trim() === "Education";
  const isCardStillValid = () => card.isConnected && card.parentElement === originalParent && card.checkVisibility?.() !== false && (isProfileItemTile || Array.from(card.classList).some(className => /^beautiful-timeline-item--educations__\d+$/.test(className)));
  if (!isCardStillValid()) return false;
  card.dispatchEvent(new MouseEvent("mouseover", {
    bubbles: true,
    cancelable: true
  }));
  const isEditReady = await waitForCondition(() => {
    if (!isCardStillValid()) return false;
    const editButtons = Array.from(card.querySelectorAll(isProfileItemTile ? "button.apply-flow-profile-item-tile__edit-item-icon" : "button.beautiful-timeline-item__edit-icon")).filter(button => button.closest(isProfileItemTile ? ".apply-flow-profile-item-tile" : ".beautiful-timeline-item") === card);
    return !!(editButton = editButtons.length === 1 ? editButtons[0] : undefined) && (editButton.type === "button" || isProfileItemTile && editButton.getAttribute("type") === null) && (isProfileItemTile ? /editProfileItem/.test(editButton.getAttribute("data-bind") || "") : /\bclick\s*:\s*onEdit\b/.test(editButton.getAttribute("data-bind") || "")) && !editButton.disabled && editButton.getAttribute("aria-disabled") !== "true" && isElementVisible(editButton);
  }, {
    timeout: 3000,
    interval: 100,
    observeTarget: document.body
  });
  return !!(isEditReady && isCardStillValid() && editButton?.isConnected && card.contains(editButton)) && (editButton.click(), true);
}
export async function saveEducation() {
  const sectionState = getTimelineSectionState("education");
  const hadProfileItem = !!sectionState.sectionElement?.querySelector?.(".profile-item-container");
  return !!sectionState.sectionElement && !!sectionState.saveButton && !pendingSaveButtons.has(sectionState.saveButton) && !sectionState.saveButton.disabled && sectionState.saveButton.getAttribute("aria-disabled") !== "true" && (pendingSaveButtons.add(sectionState.saveButton), triggerEvents(sectionState.saveButton, ["click"]), await waitForTimelineSaveSettled("education", hadProfileItem, sectionState.saveButton));
}
export async function cancelEducation() {
  const sectionState = getTimelineSectionState("education");
  if (isSavePending(sectionState.saveButton)) return false;
  const hadProfileItem = !!sectionState.sectionElement?.querySelector?.(".profile-item-container");
  if (sectionState.cancelButton && isVisibleButton(sectionState.cancelButton)) triggerEvents(sectionState.cancelButton, ["click"]);
  return await waitForTimelineSectionClosed("education", undefined, hadProfileItem);
}
export async function saveExperience() {
  const sectionState = getTimelineSectionState("experience");
  const hadProfileItem = !!sectionState.sectionElement?.querySelector?.(".profile-item-container");
  return !!sectionState.sectionElement && !!sectionState.saveButton && !pendingSaveButtons.has(sectionState.saveButton) && !sectionState.saveButton.disabled && sectionState.saveButton.getAttribute("aria-disabled") !== "true" && (pendingSaveButtons.add(sectionState.saveButton), triggerEvents(sectionState.saveButton, ["click"]), await waitForTimelineSaveSettled("experience", hadProfileItem, sectionState.saveButton));
}
export async function cancelExperience() {
  const sectionState = getTimelineSectionState("experience");
  if (isSavePending(sectionState.saveButton)) return false;
  const hadProfileItem = !!sectionState.sectionElement?.querySelector?.(".profile-item-container");
  if (sectionState.cancelButton && isVisibleButton(sectionState.cancelButton)) triggerEvents(sectionState.cancelButton, ["click"]);
  return await waitForTimelineSectionClosed("experience", diagnostic => logOracleFlow("employment:cancel-wait", diagnostic), hadProfileItem);
}
function findTimelineAddButton(kind) {
  const addButtonClass = kind === "education" ? "timeline-education-add-button" : "timeline-work-add-button";
  const addButtonId = `timeline-add-${kind}-button`;
  if (typeof document === "undefined") return null;
  const section = getFirstOrderedNode(kind === "education" ? "//div[@role='region' and (contains(@aria-label, 'Education') or normalize-space(@aria-label)='College / University' or normalize-space(@aria-label)='College / University Required')] | .//timeline-form-builder[@class=\"timeline-form-dialog__content\"] | //div[contains(@class, 'apply-flow-block--work-and-education-timeline')]" : "//div[@role='region' and (contains(@aria-label, 'Experience') or contains(@aria-label, 'Employment') or normalize-space(@aria-label)='Work History' or normalize-space(@aria-label)='Work History Required')] | .//timeline-form-builder[@class=\"timeline-form-dialog__content\"] | //div[contains(@class, 'apply-flow-block--work-and-education-timeline')]");
  const profileAddButtons = section ? getOrderedNodes(".//div[contains(@class, 'profile-add-item')]/button", section) : [];
  const visibleAddButton = profileAddButtons.find(button => isElementVisible(button));
  if (visibleAddButton) return visibleAddButton;
  const fallbackButtons = getOrderedNodes(`//button[
      contains(@class, '${addButtonClass}')
      or contains(@id, '${addButtonId}')
    ]`, document);
  return fallbackButtons.find(button => isElementVisible(button)) || null;
}
export async function addEducation() {
  return clickTimelineAddButton("education");
}
export async function addExperience() {
  return clickTimelineAddButton("experience");
}
async function clickTimelineAddButton(kind) {
  const addButton = findTimelineAddButton(kind);
  return !(!addButton || addButton.disabled || addButton.closest?.(".profile-item-container") && !(await waitForOracleProfileItemReady(kind, "add", addButton.id))) && addButton.isConnected !== false && findTimelineAddButton(kind) === addButton && !addButton.disabled && (addButton.click(), true);
}
function normalizeText2(text) {
  return typeof text === "string" ? text.replace(/\s+/g, " ").trim().toLowerCase() : "";
}
function normalizeProfileItemValue(value, kind) {
  const normalized = normalizeText2(value);
  if (kind === "skill") {
    if (normalized === "sqlalchemy") return "sql alchemy";
    if (normalized === "python programming language") return "python";
  }
  return normalized;
}
function splitSkillValues(rawSkills) {
  const rawValues = Array.isArray(rawSkills) ? rawSkills : rawSkills ? [rawSkills] : [];
  const skills = [];
  for (const rawValue of rawValues) {
    const segments = [];
    const text = typeof rawValue === "string" ? rawValue : `${rawValue ?? ""}`;
    let parenDepth = 0;
    let segmentStart = 0;
    for (let i = 0; i < text.length; i++) {
      const character = text[i];
      if (character === "(") parenDepth++;else if (character === ")") parenDepth = Math.max(0, parenDepth - 1);else if (parenDepth === 0 && /[,;\n]/.test(character)) {
        segments.push(text.slice(segmentStart, i));
        segmentStart = i + 1;
      }
    }
    for (const segment of (segments.push(text.slice(segmentStart)), segments)) {
      const skill = segment.replace(/\s+/g, " ").trim();
      if (skill && !skills.includes(skill)) skills.push(skill);
    }
  }
  return skills;
}
function isElementVisible(element) {
  if (!element || "isConnected" in element && element.isConnected === false) return false;
  const rect = typeof element.getBoundingClientRect === "function" ? element.getBoundingClientRect() : null;
  if (rect && (rect.width <= 0 || rect.height <= 0)) return false;
  if (typeof window !== "undefined" && typeof window.getComputedStyle === "function") {
    const computedStyle = window.getComputedStyle(element);
    if (computedStyle.display === "none" || computedStyle.visibility === "hidden" || computedStyle.opacity === "0") return false;
  }
  return true;
}
function findProfileItemBlock(title) {
  const titles = title === "Languages" ? ["Languages", "Language Skills", "Language"] : [title, "Technical Skills"];
  const titleConditions = titles.map(titleText => {
    const lowerTitle = titleText.toLowerCase();
    return `
          normalize-space()='${titleText}'
          or translate(normalize-space(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz')='${lowerTitle}'
        `;
  }).join(" or ");
  return getFirstOrderedNode(`//apply-flow-block[
        .//*[contains(@class, 'apply-flow-block__header')]//*[
          ${titleConditions}
        ]
        or .//apply-flow-block-title//*[
          ${titleConditions}
        ]
      ]`) || null;
}
function findSkillsBlock() {
  return findProfileItemBlock("Skills");
}
function findLanguagesBlock() {
  return findProfileItemBlock("Languages");
}
function findAddSkillButton(block) {
  const tileButton = getFirstOrderedNode(`.//button[
        contains(@class, 'apply-flow-profile-item-tile__new-tile')
        and contains(
          translate(normalize-space(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'),
          'add'
        )
        and contains(
          translate(normalize-space(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'),
          'skill'
        )
      ]`, block) || null;
  return tileButton && isElementVisible(tileButton) ? tileButton : getFirstOrderedNode(`.//button[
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
      ]`, block) || null;
}
/**
 * TailorIT (2026-12-16, docs/SPEC-AMENDMENTS.md §64; fill-when.ts): whether the Skills block takes skills now, under the
 * person's Advanced settings: by whether it shows a saved skill already (an article.apply-flow-profile-item-tile of
 * its own, outside an open editor) and whether the form requires it (`required`, its rule's).
 */
export function oracleSkillsWritable(required: boolean): boolean {
  const when = fillChoicesNow().skills;
  if (when === "always") return true;
  const block = findSkillsBlock() as Element | null;
  const holds = !!block && Array.from(block.querySelectorAll("article.apply-flow-profile-item-tile")).some(tile => tile.closest("apply-flow-block") === block && !tile.closest(".profile-item-content--form") && isElementRendered(tile));
  return fillsWhen(when, holds, required);
}
export async function fillSkills(skills) {
  const skillNames = splitSkillValues(skills).slice(0, 10);
  logOracleFlow("profile-item:skills-start", {
    requestedCount: skillNames.length
  });
  if (skillNames.length === 0) return false;
  const skillsBlock = findSkillsBlock();
  if (!skillsBlock) {
    logOracleFlow("profile-item:stopped", {
      kind: "skill",
      reason: "section-unavailable"
    });
    return false;
  }
  let addedCount = 0;
  for (const skill of skillNames) {
    if (await addProfileItem(skillsBlock, skill, "skill")) {
      addedCount += 1;
      await delay(200);
      continue;
    }
    break;
  }
  if (addedCount !== skillNames.length || getOpenEditorContents(skillsBlock).length !== 0 || hasVisibleValidation(skillsBlock)) return false;
  for (const expectedSkill of skillNames) if (!(await isProfileItemSaved(skillsBlock, expectedSkill, "skill"))) return false;
  return true;
}
function splitLanguageValues(rawLanguages) {
  const rawValues = Array.isArray(rawLanguages) ? rawLanguages : rawLanguages ? [rawLanguages] : [];
  const languages = [];
  for (const rawValue of rawValues) {
    const parts = typeof rawValue === "string" ? rawValue.split(/[,;\n]+/) : [`${rawValue ?? ""}`];
    for (const part of parts) {
      const language = part.replace(/\s+/g, " ").trim();
      if (language && !languages.includes(language)) languages.push(language);
    }
  }
  return languages;
}
function isProfileItemNameInput(input, kind) {
  const fieldName = normalizeFieldKey(input.getAttribute("name"));
  if (kind === "language") return fieldName === "contentitemid";
  const rowLabel = normalizeText2(input.closest(".input-row")?.querySelector(".input-row__label")?.textContent).replace(/\*/g, "").trim();
  return rowLabel !== "skill type" && (fieldName === "speciality" ? rowLabel === "skill" && input.role === "combobox" : ["skill", "skills", "skillname"].includes(fieldName));
}
function isElementRendered(element) {
  return !element.closest('[hidden], [aria-hidden="true"], [inert]') && element.checkVisibility?.({
    checkOpacity: true,
    checkVisibilityCSS: true
  }) !== false && isElementVisible(element);
}
function getEditorContent(input, block) {
  const content = input.closest(".profile-item-content");
  const container = content?.closest(".profile-item-container");
  return input.isConnected && block.isConnected && content && container && block.contains(container) && content.closest("apply-flow-block") === block && input.closest(".profile-item-content--form")?.closest(".profile-item-content") === content && isElementRendered(content) ? content : null;
}
function getOpenEditorContents(block) {
  return Array.from(block.querySelectorAll(".profile-item-content")).filter(content => content.closest("apply-flow-block") === block && !!content.querySelector(".profile-item-content--form") && isElementRendered(content));
}
function hasSavedProfileItemTile(block, value) {
  const kind = findSkillsBlock() === block ? "skill" : "language";
  const normalizedValue = normalizeProfileItemValue(value, kind);
  return !!block.isConnected && !!normalizedValue && Array.from(block.querySelectorAll("article.apply-flow-profile-item-tile")).some(tile => {
    if (tile.closest("apply-flow-block") !== block || tile.closest(".profile-item-content--form") || !isElementRendered(tile) || tile.classList.contains("apply-flow-profile-item-tile--invalid") || tile.matches('[data-profile-item-invalid="true"], [aria-invalid="true"]') || tile.querySelector('[data-profile-item-invalid="true"], [aria-invalid="true"]')) return false;
    const summaryTitles = Array.from(tile.querySelectorAll(".apply-flow-profile-item-tile__summary-title")).filter(summaryTitle => summaryTitle.closest("article.apply-flow-profile-item-tile") === tile && isElementRendered(summaryTitle));
    return summaryTitles.length === 1 && normalizeProfileItemValue(summaryTitles[0].textContent, kind) === normalizedValue;
  });
}
function hasVisibleValidation(block) {
  return Array.from(block.querySelectorAll('.input-row__validation, .input-row--invalid, [aria-invalid="true"], [data-profile-item-invalid="true"], .apply-flow-profile-item-tile--invalid')).some(indicator => isElementRendered(indicator) && (!indicator.classList.contains("input-row__validation") || !!indicator.textContent?.trim()));
}
function findAddLanguageButton(block) {
  const tileButton = getFirstOrderedNode(".//button[contains(@class, 'apply-flow-profile-item-tile__new-tile') and contains(translate(normalize-space(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'add language')]", block) || null;
  return tileButton && isElementVisible(tileButton) ? tileButton : getFirstOrderedNode(`.//button[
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
      ]`, block) || null;
}
function findProfileItemNameInput(section, kind) {
  const inputs = getOrderedNodes(".//input[not(@type='hidden') and not(@type='file')]", section);
  const nameInputs = inputs.filter(input => section.contains(input) && isElementRendered(input) && isProfileItemNameInput(input, kind) && !!getEditorContent(input, section));
  return nameInputs.length === 1 ? nameInputs[0] : null;
}
function findEditorFooterButton(nameInput, section, kind, buttonType = "save") {
  const editorContent = getEditorContent(nameInput, section);
  if (!editorContent || findProfileItemNameInput(section, kind) !== nameInput) return null;
  const profileItem = editorContent.closest(".standard-apply-flow-profile-item");
  const itemContainer = profileItem?.closest(".profile-item-container");
  if (!profileItem || !itemContainer || editorContent.parentElement !== profileItem || profileItem.closest("apply-flow-block") !== section || !section.contains(itemContainer) || nameInput.closest(".profile-item-container") !== itemContainer) return null;
  const profileItems = Array.from(itemContainer.querySelectorAll(".standard-apply-flow-profile-item")).filter(item => item.closest(".profile-item-container") === itemContainer && isElementRendered(item));
  if (profileItems.length !== 1 || profileItems[0] !== profileItem) return null;
  const editorContents = Array.from(profileItem.querySelectorAll(":scope > .profile-item-content")).filter(content => !!content.querySelector(".profile-item-content--form") && isElementRendered(content));
  const footers = Array.from(profileItem.querySelectorAll(":scope > .profile-item-footer")).filter(isElementRendered);
  if (editorContents.length !== 1 || editorContents[0] !== editorContent || footers.length !== 1) return null;
  const footer = footers[0];
  const footerButtons = Array.from(footer.querySelectorAll(`button.${buttonType}-btn`)).filter(button => button.closest(".profile-item-footer") === footer && button.closest(".standard-apply-flow-profile-item") === profileItem && isElementRendered(button) && !button.matches(":disabled") && !button.closest('[aria-disabled="true"]'));
  return footerButtons.length === 1 ? footerButtons[0] : null;
}
async function waitForProfileItemSaved(section, value, kind) {
  const startedAt = Date.now();
  const normalizedValue = normalizeText2(value);
  const isSaveSettled = () => section.isConnected && !!normalizedValue && getOpenEditorContents(section).length === 0 && !hasVisibleValidation(section) && (hasSavedProfileItemTile(section, value) || kind === "skill" && !!section.querySelector(".apply-flow-profile-item-tile"));
  let isComplete = false;
  while (section.isConnected && Date.now() - startedAt < 6000) {
    const isSettled = await waitForCondition(isSaveSettled, {
      timeout: Math.max(0, 6000 - (Date.now() - startedAt)),
      interval: 200,
      observeTarget: section
    });
    if (!isSettled) break;
    if ((await isProfileItemSaved(section, value, kind)) && isSaveSettled()) {
      isComplete = true;
      break;
    }
    const remainingMs = 6000 - (Date.now() - startedAt);
    if (remainingMs <= 0) break;
    await delay(Math.min(200, remainingMs));
  }
  logOracleFlow("profile-item:save-readback", {
    kind,
    complete: isComplete,
    elapsedMs: Date.now() - startedAt,
    sectionConnected: section.isConnected,
    openEditors: getOpenEditorContents(section).length,
    validation: hasVisibleValidation(section),
    matchingCard: hasSavedProfileItemTile(section, value)
  });
  return isComplete;
}
async function isProfileItemSaved(section, value, kind) {
  if (hasSavedProfileItemTile(section, value)) return true;
  if (kind !== "skill" || !section.isConnected || getOpenEditorContents(section).length) return false;
  try {
    const skillOptions = await sendToBackground({
      name: "readOracleSkillOptions"
    });
    if (!section.isConnected || getOpenEditorContents(section).length || hasVisibleValidation(section)) return false;
    const matchingSavedSkills = skillOptions?.saved?.filter(savedSkill => normalizeProfileItemValue(savedSkill.value, kind) === normalizeProfileItemValue(value, kind)) || [];
    if (matchingSavedSkills.length !== 1) return false;
    const matchingTiles = Array.from(section.querySelectorAll(".apply-flow-profile-item-tile")).filter(tile => tile.id === matchingSavedSkills[0].id && isElementRendered(tile));
    return matchingTiles.length === 1;
  } catch {
    return false;
  }
}
async function addProfileItem(section, value, kind) {
  const stopWithReason = reason => {
    logOracleFlow("profile-item:stopped", {
      kind,
      reason,
      sectionConnected: section.isConnected
    });
    return false;
  };
  if (await isProfileItemSaved(section, value, kind)) return true;
  let nameInput = findProfileItemNameInput(section, kind);
  let clickedRecommendation = false;
  if (!nameInput) {
    if (getOpenEditorContents(section).length > 0) return stopWithReason("existing-editor");
    if (kind === "skill") {
      const recommendationButtons = Array.from(section.querySelectorAll("button.skill-desired__button, button.skill__recommendation-button")).filter(button => button.closest("apply-flow-block") === section && isElementRendered(button) && !button.disabled && !button.closest('[aria-disabled="true"]') && normalizeText2(button.textContent) === normalizeText2(value));
      if (recommendationButtons.length > 1) return stopWithReason("ambiguous-recommendation");
      if (recommendationButtons.length === 1 && (clickedRecommendation = true, triggerEvents(recommendationButtons[0], ["click"]), await waitForCondition(() => {
        const recommendedInput = findProfileItemNameInput(section, kind);
        return !!recommendedInput && !recommendedInput.disabled && !recommendedInput.closest('[aria-disabled="true"]') && getOpenEditorContents(section).length === 1 && (!recommendedInput.readOnly || normalizeText2(recommendedInput.value) === normalizeText2(value));
      }, {
        timeout: 4000,
        interval: 100,
        observeTarget: section
      }), !(nameInput = findProfileItemNameInput(section, kind)))) return await waitForProfileItemSaved(section, value, kind);
    }
    if (!nameInput) {
      const addButton = kind === "language" ? findAddLanguageButton(section) : findAddSkillButton(section);
      if (!addButton || !section.contains(addButton) || !isElementRendered(addButton)) return stopWithReason("add-button-unavailable");
      triggerEvents(addButton, ["click"]);
      await waitForCondition(() => !!findProfileItemNameInput(section, kind), {
        timeout: 4000,
        interval: 100,
        observeTarget: section
      });
      nameInput = findProfileItemNameInput(section, kind);
    }
  }
  if (!nameInput) return stopWithReason("name-input-unavailable");
  const editorContent = getEditorContent(nameInput, section);
  const isPrefilledByRecommendation = clickedRecommendation && nameInput.readOnly && normalizeText2(nameInput.value) === normalizeText2(value);
  if (!editorContent || getOpenEditorContents(section).length !== 1 || nameInput.matches(":disabled") || nameInput.readOnly && !isPrefilledByRecommendation || nameInput.closest('[aria-disabled="true"]')) return stopWithReason("editor-unavailable");
  const editorParent = editorContent.parentElement;
  const itemContainer = editorContent.closest(".profile-item-container");
  const isEditorStable = () => getEditorContent(nameInput, section) === editorContent && editorContent.parentElement === editorParent && editorContent.closest(".profile-item-container") === itemContainer;
  let isSaved = false;
  try {
    if (isPrefilledByRecommendation)  { /* the reference's empty statement */ }else if (kind === "language" || nameInput.role === "combobox") {
      if (!(await fillSelectField(nameInput, value))) return stopWithReason("selection-unconfirmed");
    } else {
      if (!["text", "search"].includes(nameInput.type)) return stopWithReason("unsupported-name-input");
      nameInput.focus();
      setNativeInputValue(nameInput, value);
      nameInput.dispatchEvent(new Event("input", {
        bubbles: true
      }));
      nameInput.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      await delay(100);
    }
    if (!isEditorStable() || normalizeProfileItemValue(nameInput.value, kind) !== normalizeProfileItemValue(value, kind) || nameInput.getAttribute("aria-invalid") === "true" || !nameInput.checkValidity()) return stopWithReason("name-commit-unconfirmed");
    const saveButton = findEditorFooterButton(nameInput, section, kind);
    if (!saveButton) return stopWithReason("save-button-unavailable");
    triggerEvents(saveButton, ["click"]);
    return isSaved = await waitForProfileItemSaved(section, value, kind);
  } finally {
    if (!isSaved && isEditorStable()) {
      const cancelButton = findEditorFooterButton(nameInput, section, kind, "cancel");
      if (cancelButton) {
        triggerEvents(cancelButton, ["click"]);
        await waitForCondition(() => !isElementRendered(editorContent), {
          timeout: 2000,
          interval: 100,
          observeTarget: section
        });
      }
    }
  }
}
export async function fillLanguages(languages) {
  const languageNames = splitLanguageValues(languages).slice(0, 10);
  if (languageNames.length === 0) return false;
  const languagesSection = findLanguagesBlock();
  if (!languagesSection) return false;
  let addedCount = 0;
  for (const language of languageNames) if (await addProfileItem(languagesSection, language, "language")) {
    addedCount += 1;
    await delay(200);
  } else break;
  return addedCount === languageNames.length && getOpenEditorContents(languagesSection).length === 0 && !hasVisibleValidation(languagesSection) && languageNames.every(expectedLanguage => hasSavedProfileItemTile(languagesSection, expectedLanguage));
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  return hasOracleQuickResumeImportSlot() ? uploadOracleQuickResumeImport(await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress) : hasAttachmentSlot("resume") ? await replaceAttachment("resume", await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress) : (console.warn("[oraclecloud][resume] visible attachment slot unavailable"), false);
}
function getAttachmentRoot(slotKey) {
  const root = document.querySelector(ATTACHMENT_SLOTS[slotKey].rootSelector);
  const visibleRoot = root instanceof HTMLElement && isElementVisible2(root) ? root : null;
  return visibleRoot;
}
function getAttachmentFileInput(slotKey) {
  const root = getAttachmentRoot(slotKey);
  if (!root) return null;
  const fileInput = root.querySelector('input[type="file"]') || getFirstOrderedNode(".//input[@type='file']", root);
  return fileInput;
}
function getFilledAttachment(slotKey) {
  const root = getAttachmentRoot(slotKey);
  if (!root) return null;
  const filledElement = root.querySelector(".attachment-upload-button__filled") || getFirstOrderedNode(".//div[contains(@class,'attachment-upload-button__filled')]", root);
  const visibleFilled = isElementVisible2(filledElement) ? filledElement : null;
  return visibleFilled;
}
function getAttachmentUploadButton(slotKey) {
  const root = getAttachmentRoot(slotKey);
  if (!root) return null;
  const uploadButton = root.querySelector(".attachment-upload-button") || getFirstOrderedNode(".//div[contains(@class,'attachment-upload-button')]", root);
  return isElementVisible2(uploadButton) ? uploadButton : null;
}
function getAttachmentLabel(slotKey) {
  const root = getAttachmentRoot(slotKey);
  if (!root) return null;
  const label = root.querySelector(".attachment-upload-button__label, .file-form-element__label, .attachment-upload-button-mobile__label") || getFirstOrderedNode(`.//label[
          contains(@class,'attachment-upload-button__label')
          or contains(@class,'file-form-element__label')
          or contains(@class,'attachment-upload-button-mobile__label')
        ]`, root);
  return isElementVisible2(label) ? label : null;
}
function getAttachmentRemoveButton(slotKey) {
  const filledAttachment = getFilledAttachment(slotKey) as HTMLElement;
  if (!filledAttachment) return null;
  const removeLabel = slotKey === "resume" ? "Remove Resume" : "Remove Cover Letter";
  const removeButtons = Array.from(filledAttachment.querySelectorAll<HTMLButtonElement>("button.attachment-upload-button__bottom-button")).filter(button => {
    if (button.disabled || button.closest('[inert], [aria-disabled="true"]') || !isElementVisible2(button)) return false;
    const buttonText = button.textContent?.replace(/\s+/g, " ").trim();
    return buttonText === "Remove" || button.getAttribute("aria-label")?.includes("Remove attachment") || buttonText === removeLabel && /\bclick\s*:\s*removeFile\b/.test(button.getAttribute("data-bind") || "");
  });
  return removeButtons.length === 1 ? removeButtons[0] : null;
}
function hasAttachmentSlot(slotKey) {
  const uploadButton = getAttachmentUploadButton(slotKey);
  return !!(uploadButton && getAttachmentFileInput(slotKey)) || !!getFilledAttachment(slotKey);
}
export function getOracleResumeAttachmentProgress() {
  const resumeRoot = getAttachmentRoot("resume");
  if (!resumeRoot || !hasAttachmentSlot("resume")) return null;
  const fileInput = getAttachmentFileInput("resume") as HTMLInputElement;
  const hasRequiredStar = Array.from(resumeRoot.querySelectorAll(".attachment-upload-button__drag-and-drop-label--required, .attachment-upload-button__drag-and-drop-label--required-star, .attachment-upload-button-mobile__label--required-star")).some(isElementVisible2);
  const label = getAttachmentLabel("resume");
  return fileInput?.required || fileInput?.getAttribute("aria-required") === "true" || hasRequiredStar || label?.textContent?.trim().endsWith("*") ? {
    field: {
      label: ATTACHMENT_SLOTS.resume.fieldLabel,
      required: true,
      type: "file"
    },
    filled: !!getFilledAttachment("resume")
  } : null;
}
export function hasOracleCoverLetterSlot() {
  return hasAttachmentSlot("coverLetter");
}
async function confirmDeleteDialog() {
  const deleteButton = getFirstOrderedNode(`//div[@role='dialog' or contains(@class,'app-dialog') or contains(@class,'oj-dialog')]
        //button[
          normalize-space()='Delete'
          or normalize-space()='DELETE'
          or @data-qa='confirmDelete'
          or @data-qa='confirmDeleteButton'
        ]`) || null;
  if (deleteButton) {
    triggerEvents(deleteButton, ["click", "mousedown", "mouseup"]);
    await delay(200);
  }
}
async function removeExistingAttachment(slotKey) {
  const filledAttachment = getFilledAttachment(slotKey);
  if (!filledAttachment) return true;
  const removeButton = getAttachmentRemoveButton(slotKey) as HTMLButtonElement;
  if (!removeButton) return false;
  triggerEvents(removeButton, ["click", "mousedown", "mouseup"]);
  removeButton.click?.();
  await delay(150);
  await confirmDeleteDialog();
  const isRemoved = await waitForCondition(() => !!getAttachmentLabel(slotKey), {
    timeout: 10000,
    interval: 200,
    observeTarget: document.body
  });
  return isRemoved;
}
async function replaceAttachment(slotKey, dataTransfer, updateFieldRequiredStatus, updateFilledProgress) {
  const isDeleted = await removeExistingAttachment(slotKey);
  if (!isDeleted) {
    console.warn(`[oraclecloud][${ATTACHMENT_SLOTS[slotKey].logKey}] delete failed, skip upload`);
    return false;
  }
  await waitForCondition(() => !!getAttachmentLabel(slotKey) && !!getAttachmentFileInput(slotKey), {
    timeout: 5000,
    interval: 100,
    observeTarget: document.body
  });
  const fileInput = getAttachmentFileInput(slotKey) as HTMLInputElement;
  if (!fileInput?.files) {
    console.warn(`[oraclecloud][${ATTACHMENT_SLOTS[slotKey].logKey}] input unavailable after delete`);
    return false;
  }
  fileInput.files = dataTransfer.files;
  fileInput.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: false
  }));
  const isUploaded = await waitForCondition(() => !!getFilledAttachment(slotKey), {
    timeout: 10000,
    interval: 200,
    observeTarget: document.body
  });
  return !!isUploaded && (updateFieldRequiredStatus({
    label: ATTACHMENT_SLOTS[slotKey].fieldLabel,
    required: true,
    type: "file"
  }), updateFilledProgress(ATTACHMENT_SLOTS[slotKey].fieldLabel), true);
}
export async function uploadCoverLetter(coverLetterInfo, updateFieldRequiredStatus, updateFilledProgress) {
  return hasAttachmentSlot("coverLetter") ? await replaceAttachment("coverLetter", await fetchCoverLetterPdfAsBlob(coverLetterInfo), updateFieldRequiredStatus, updateFilledProgress) : (console.warn("[oraclecloud][cover-letter] visible attachment slot unavailable"), false);
}
export function findOracleCoverLetterInput() {
  return getAttachmentFileInput("coverLetter");
}
export async function fillCountry(country, providedInput, options: Record<string, any> = {}) {
  const countryValue = resolveOracleCountryValue(country);
  if (!countryValue) return false;
  let countryInput = providedInput || getFirstOrderedNode('.//input[@name="country" or @id="country-12"]');
  if (!countryInput || !isElementVisible2(countryInput) || !isInteractive(countryInput)) return false;
  const previousValue = countryInput.value;
  const hasDependentDropdowns = hasDependentDropdownHint(countryInput);
  const shouldRefreshDependents = options.refreshDependentAddress && !!normalizeText(previousValue) && hasDependentDropdowns;
  logOracleFlow("country:dependent-reset:decision", {
    refreshRequested: !!options.refreshDependentAddress,
    hasExistingCountry: !!normalizeText(previousValue),
    hasDependentDropdownHint: hasDependentDropdowns,
    willRefresh: shouldRefreshDependents
  });
  if (shouldRefreshDependents) {
    const isReset = await resetDependentAddress(countryInput);
    if (!isReset) return false;
    if (!providedInput) {
      const refreshedInput = getFirstOrderedNode('.//input[@name="country" or @id="country-12"]');
      if (!refreshedInput || !isElementVisible2(refreshedInput)) {
        logOracleFlow("country:dependent-reset:country-input-missing");
        return false;
      }
      countryInput = refreshedInput;
    }
  }
  if (!isInteractive(countryInput)) return false;
  const isSelected = await fillSelectField(countryInput, countryValue, "country");
  return !!isInteractive(countryInput) && (!!isSelected || (shouldRefreshDependents ? logOracleFlow("country:dependent-reset:selection-failed") : await restoreCountryValue(countryInput, previousValue), false));
}
async function restoreCountryValue(input, previousValue) {
  const trimmedValue = previousValue.trim();
  if (trimmedValue) {
    await dismissDropdown(input);
    if (isSelectValueCommitted(input, trimmedValue, "country")) return true;
    const isReselected = await fillSelectField(input, trimmedValue, "country");
    if (isReselected) return true;
    const isPreserved = await restoreRawInputValue(input, previousValue);
    console.warn("[oraclecloud][country] failed to verify semantic restore; preserved the original value conservatively");
    return isPreserved;
  }
  simulateTextInput(input, "");
  await dismissDropdown(input);
  const isCleared = normalizeText(input.value) === "";
  return !trimmedValue && !!isCleared || (console.warn("[oraclecloud][country] failed to clear the failed query"), isCleared);
}
async function restoreRawInputValue(input, value) {
  simulateTextInput(input, value);
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  input.dispatchEvent(createKeyboardEvent("keydown", "Escape"));
  input.dispatchEvent(createKeyboardEvent("keyup", "Escape"));
  input.blur();
  await delay(50);
  return normalizeText(input.value) === normalizeText(value);
}
function isElementVisible2(element) {
  if (!element) return false;
  const supportsCheckVisibility = typeof element.checkVisibility === "function";
  return supportsCheckVisibility ? element.checkVisibility() ?? false : !!element.offsetParent;
}
export async function proceedOracleJobDetailToApply() {
  const startUrl = new URL(window.location.href);
  if (isOracleApplyPath(startUrl.pathname)) return true;
  if (!isOracleJobDetailPath(startUrl.pathname)) return false;
  const findApplyNowButton = () => getFirstOrderedNode("//button[normalize-space()='APPLY NOW' or normalize-space()='Apply Now']") || getFirstOrderedNode("//a[normalize-space()='APPLY NOW' or normalize-space()='Apply Now']") || getFirstOrderedNode("//*[@role='button' and (normalize-space()='APPLY NOW' or normalize-space()='Apply Now')]");
  let applyNowButton = null;
  for (let attempt = 0; attempt <= 40; attempt++) {
    const currentUrl = new URL(window.location.href);
    if (currentUrl.origin !== startUrl.origin || currentUrl.pathname !== startUrl.pathname) return false;
    const candidate = findApplyNowButton() as HTMLButtonElement;
    if (candidate && candidate.isConnected !== false && isElementVisible2(candidate) && !candidate.disabled && candidate.getAttribute?.("aria-disabled") !== "true") {
      applyNowButton = candidate;
      break;
    }
    if (attempt < 40) await delay(200);
  }
  if (!applyNowButton) {
    console.warn("[oraclecloud] job-detail: apply-now button unavailable");
    return false;
  }
  try {
    applyNowButton.scrollIntoView({
      block: "center",
      inline: "center"
    });
  } catch {}
  if (applyNowButton instanceof HTMLAnchorElement && applyNowButton.href && isOracleApplyPath(new URL(applyNowButton.href, window.location.origin).pathname)) {
    console.info("[oraclecloud] job-detail: apply-now dispatch", {
      route: "anchor-navigation"
    });
    window.location.href = applyNowButton.href;
  } else {
    console.info("[oraclecloud] job-detail: apply-now dispatch", {
      route: "native-click"
    });
    applyNowButton.click?.();
  }
  for (let pollIndex = 0; pollIndex < 80; pollIndex++) {
    await delay(200);
    const pathname = new URL(window.location.href).pathname;
    const isApplyPath = isOracleApplyPath(pathname);
    const hasApplyFlow = !!getFirstOrderedNode("//apply-flow-block | //section[contains(@class, 'email-verification')] | //quick-email-verification-form") || !!getFirstOrderedNode("//button[@data-automation-id='pageFooterNextButton']");
    if (isApplyPath && hasApplyFlow) {
      await delay(500);
      return true;
    }
  }
  console.warn("[oraclecloud] job-detail: clicked apply-now but did not enter apply flow");
  return false;
}
function getEmailGateIdentityInputs() {
  return getOrderedNodes(`//quick-email-verification-form//input[@type='email' or @name='primary-email' or @name='email' or @aria-label='Email Address' or (@type='tel' and contains(@class, 'phone-row__input'))]
     | //section[contains(@class, 'email-verification')]//input[@type='email' or @name='primary-email' or @name='email' or @aria-label='Email Address' or (@type='tel' and contains(@class, 'phone-row__input'))]`).filter(input => input.isConnected !== false && !input.disabled && !input.readOnly && !input.closest?.(".input-row--invisible") && input.checkVisibility());
}
function getPhoneCountryCodeDropdown(phoneInput) {
  return phoneInput.closest(".input-row")?.querySelector("#country-codes-dropdownphone-number") || null;
}
export async function waitForOracleEmailGateReady() {
  return !!isOracleEmailGatePath(new URL(window.location.href).pathname) && waitForCondition(() => {
    const identityInputs = getEmailGateIdentityInputs();
    if (identityInputs.length !== 1) return false;
    const identityInput = identityInputs[0];
    if (identityInput.type === "tel") {
      const countryCodeDropdown = getPhoneCountryCodeDropdown(identityInput);
      if (!identityInput.getAttribute("aria-label")?.trim() || !countryCodeDropdown?.isConnected || countryCodeDropdown.disabled || countryCodeDropdown.readOnly || !countryCodeDropdown.checkVisibility() || !countryCodeDropdown.labels?.[0]?.textContent?.trim()) return false;
    } else if (!identityInput.labels?.[0]?.textContent?.trim()) return false;
    const verificationForm = identityInput.closest("quick-email-verification-form");
    const legalDisclaimer = verificationForm?.querySelector("legal-disclaimer");
    if (legalDisclaimer) {
      const consentCheckbox = legalDisclaimer.querySelector('input[type="checkbox"]');
      if (!consentCheckbox?.isConnected || !consentCheckbox.labels?.[0]?.textContent?.trim()) return false;
    }
    return true;
  }, {
    timeout: 8000,
    interval: 100,
    observeTarget: document.body
  });
}
export async function proceedOracleEmailGateStep(answers) {
  const currentUrl = new URL(window.location.href);
  if (!isOracleEmailGatePath(currentUrl.pathname)) return false;
  const identityInputs = getEmailGateIdentityInputs();
  const identityInput = identityInputs.length === 1 ? identityInputs[0] : null;
  const identityValue = identityInput?.value?.trim() || "";
  if (!identityValue || identityInput?.checkValidity?.() === false || identityInput?.getAttribute?.("aria-invalid") === "true") {
    console.warn("[oraclecloud] email-gate: identity not ready, skip next-step");
    return false;
  }
  if (identityInput.type === "tel") {
    const countryCodeDropdown = getPhoneCountryCodeDropdown(identityInput);
    const legalDisclaimer = identityInput.closest("quick-email-verification-form")?.querySelector("legal-disclaimer");
    const consentCheckbox = legalDisclaimer?.querySelector('input[type="checkbox"]');
    if (!countryCodeDropdown?.isConnected || countryCodeDropdown.disabled || countryCodeDropdown.readOnly || !countryCodeDropdown.checkVisibility() || !countryCodeDropdown.value.trim() || countryCodeDropdown.getAttribute("aria-invalid") === "true" || countryCodeDropdown.getAttribute("aria-expanded") === "true" || legalDisclaimer && (!consentCheckbox?.checked || consentCheckbox.getAttribute("aria-invalid") === "true")) return false;
    if (answers) {
      const phoneNumber = answers["Phone Number"];
      const phoneCountryCode = answers["Phone Country Code"];
      if (typeof phoneNumber !== "string" || !phoneNumber.replace(/\D/g, "") || phoneNumber.replace(/\D/g, "") !== identityValue.replace(/\D/g, "") || findOracleSelectOptionIndex(phoneCountryCode, [countryCodeDropdown.value], "Phone Country Code") !== 0) return false;
    }
  }
  const findNextButton = () => {
    const nextButtons = getOrderedNodes(`//button[@data-automation-id='pageFooterNextButton' or @data-automation-id='bottom-navigation-next-button'
        or translate(normalize-space(@aria-label), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz')='next'
        or translate(normalize-space(@aria-label), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz')='continue'
        or translate(normalize-space(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz')='next'
        or translate(normalize-space(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz')='continue']`).filter(button => button.isConnected !== false && !button.disabled && (typeof button.checkVisibility === "function" ? button.checkVisibility() : !!button.offsetParent));
    return nextButtons.length === 1 ? nextButtons[0] : null;
  };
  let nextButton = null;
  for (let attempt = 0; attempt < 15; attempt++) {
    const candidate = findNextButton();
    if (candidate) {
      const isVisible = typeof candidate.checkVisibility === "function" ? candidate.checkVisibility() : !!candidate.offsetParent;
      if (isVisible && !candidate.disabled) {
        nextButton = candidate;
        break;
      }
    }
    await delay(200);
  }
  if (!nextButton) {
    console.warn("[oraclecloud] email-gate: next button unavailable");
    return false;
  }
  try {
    nextButton.scrollIntoView({
      block: "center",
      inline: "center"
    });
  } catch {}
  nextButton.click();
  return true;
}
