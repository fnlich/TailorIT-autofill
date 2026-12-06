var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "removeResume", () => removeResume),
  parcelHelpers.export(
    exports,
    "triggerMetaCurrentLocationSearch",
    () => triggerMetaCurrentLocationSearch
  ),
  parcelHelpers.export(
    exports,
    "fillResolvedCurrentLocation",
    () => fillResolvedCurrentLocation
  ),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillRadioFiled", () => fillRadioFiled),
  parcelHelpers.export(exports, "findMetaDegreeOption", () => findMetaDegreeOption),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillMultiSelectField", () => fillMultiSelectField),
  parcelHelpers.export(exports, "findRemoveButton", () => findRemoveButton),
  parcelHelpers.export(exports, "findAddButton", () => findAddButton),
  parcelHelpers.export(exports, "addExpOrEduSection", () => addExpOrEduSection),
  parcelHelpers.export(exports, "fillWorkExperience", () => fillWorkExperience),
  parcelHelpers.export(exports, "fillSkills", () => fillSkills);
var _choiceMatch = require("~contents/methods/choice-match"),
  _filler = require("~contents/shared/filler"),
  _answer = require("~contents/methods/answer"),
  _cancellation = require("~contents/methods/cancellation"),
  _dom = require("~core/dom"),
  _dom2 = require("~contents/methods/dom"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout),
  _autocomplete = require("./autocomplete");
let findResumeInput = () => {
    let resumeInput = document.querySelector('input[type="file"]');
    return resumeInput
      || (resumeInput = (0, _xpath.getFirstOrderedNode)('//div[@role="button" and contains(@aria-label, "Remove")]'))
  },
  hasExperienceHeading = () => {
    let headings = (0, _xpath.getOrderedNodes)("//h1");
    for (let heading of headings) {
      let headingText = heading.textContent?.trim() || "";
      if ("experience" === headingText.toLowerCase()) return true
    }
    return false
  },
  preFillForm = async() => {
    for (;;) {
      let removeButton = findRemoveButton();
      if (removeButton)
        removeButton.focus(),
          await (0, _delay.delay)(50),
          removeButton.click(),
          await (0, _delay.delay)(500),
          removeButton.blur(),
          await (0, _delay.delay)(50);
      else break
    }
    let addButton = findAddButton();
    addButton
      && !hasExperienceHeading()
      && (addButton.focus(),
        await (0, _delay.delay)(50),
        addButton.click(),
        await (0, _delay.delay)(500),
        addButton.blur(),
        await (0, _delay.delay)(50))
  },
  uploadResume = async(resumeUrl, updateProgress, updateFilledProgress) => {
    let resumeInput = findResumeInput();
    resumeInput
      ? await (0, _dom2.uploadFiles)(
          resumeInput,
          await (0, _answer.fetchPdfAsBlob)(resumeUrl),
          updateProgress,
          updateFilledProgress,
          "Resume/CV"
        )
        .then(() => {})
      : console.warn(`[uploadResume] ⚠\ufe0f No resume input found`)
  };
async function removeResume() {
  let resumeElement = findResumeInput();
  resumeElement
    && "div" === resumeElement.tagName.toLowerCase()
    && (resumeElement.click(), await (0, _delay.delay)(500))
}
let setNativeValue = (inputElement, value) => {
    let elementPrototype = inputElement instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,
      valueSetter = Object.getOwnPropertyDescriptor(elementPrototype, "value")?.set;
    valueSetter ? valueSetter.call(inputElement, value) : inputElement.value = value
  },
  getPopover = (button, allowFallback = true) => {
    let popoverId = button.getAttribute("aria-controls");
    if (popoverId) {
      let popover = document.getElementById(popoverId);
      if (popover) return popover
    }
    return allowFallback ? (0, _xpath.getFirstOrderedNodeSafe)("//div[contains(@id, '__popover')]") : null
  },
  getOpenPopover = button => {
    if ("false" === button.getAttribute("aria-expanded")) return null;
    let popover = getPopover(button, false);
    return !popover || popover.hidden || popover.getAttribute?.("aria-hidden") === "true" ? null : popover
  },
  getPopoverSearchInput = popover => popover.querySelector('input:not([type="hidden"]), textarea'),
  getPopoverOptions = popover => {
    let options = Array.from(popover.querySelectorAll('[role="option"], li'))
      .filter(option => (0, _autocomplete.normalizeAutocompleteText)(option.textContent || ""));
    return options.length > 0
      ? options
      : Array.from(popover.querySelectorAll('[role="listbox"] span'))
        .filter(optionSpan => (0, _autocomplete.normalizeAutocompleteText)(optionSpan.textContent || ""))
  },
  getReactTrackedValue = input => {
    if (!input) return null;
    let valueTracker = input._valueTracker;
    try {
      return valueTracker?.getValue?.() ?? null
    } catch {
      return null
    }
  },
  getLiveLocationButton = button => {
    let liveButton = button.id ? document.getElementById(button.id) : null;
    return liveButton instanceof HTMLButtonElement
      ? liveButton
      : button.isConnected
        ? button
        : Array.from(document.querySelectorAll('button[role="combobox"][aria-label]'))
            .find(candidateButton => "current location" === (0, _autocomplete.normalizeAutocompleteText)(candidateButton.getAttribute("aria-label") || ""))
          ?? button
  },
  logCurrentLocationState = (stage, button, resolvedValue, providedPopover, providedInput, option, searchValue = resolvedValue) => {
    let liveButton = getLiveLocationButton(button),
      popover = providedPopover ?? getPopover(button, false),
      searchInput = providedInput ?? (popover ? getPopoverSearchInput(popover) : null);
    console.info(`[MetaCurrentLocation] ${JSON.stringify({
      stage: stage,
      resolvedValue: resolvedValue,
      searchValue: searchValue,
      searchValueDiffersFromResolved: (0, _autocomplete.normalizeAutocompleteText)(searchValue) !== (0, _autocomplete.normalizeAutocompleteText)(resolvedValue),
      buttonText: (0, _autocomplete.normalizeAutocompleteText)(button.innerText || button.textContent || ""),
      buttonConnected: button.isConnected,
      liveButtonSame: liveButton === button,
      liveButtonConnected: liveButton.isConnected,
      liveButtonText: (0, _autocomplete.normalizeAutocompleteText)(liveButton.innerText || liveButton.textContent || ""),
      expanded: button.getAttribute("aria-expanded"),
      controls: button.getAttribute("aria-controls"),
      popoverId: popover?.id ?? null,
      popoverConnected: popover?.isConnected ?? false,
      popoverHidden: popover?.hidden ?? null,
      inputConnected: searchInput?.isConnected ?? false,
      inputValue: searchInput?.value ?? null,
      reactTrackedValue: getReactTrackedValue(searchInput ?? undefined),
      optionTag: option?.tagName ?? null,
      optionRole: option?.getAttribute?.("role") ?? null,
      optionId: option?.id ?? null,
      optionConnected: option?.isConnected ?? null,
      optionFocusSkipped: !!option || null,
      activationOrder: option ? "synthetic-mousedown>synthetic-mouseup>native-click" : null,
      optionTexts: popover
        ? getPopoverOptions(popover)
          .slice(0, 10)
          .map(optionNode => (0, _autocomplete.normalizeAutocompleteText)(optionNode.textContent || ""))
        : []
    })}`)
  },
  activatePopoverOption = async option => {
    option.scrollIntoView?.({ block: "center" }),
      option.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })),
      option.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })),
      option.click(),
      await (0, _delay.delay)(80)
  },
  closeLocationPopover = (button, searchInput) => {
    if (searchInput) {
      try {
        setNativeValue(searchInput, "")
      } catch {}
      try {
        searchInput.dispatchEvent(new Event("input", { bubbles: true }))
      } catch {}
      try {
        searchInput.blur()
      } catch {}
      try {
        searchInput.dispatchEvent(new FocusEvent("focusout", { bubbles: true }))
      } catch {}
    }
    try {
      getOpenPopover(button) && button.click()
    } catch {}
    try {
      button.blur()
    } catch {}
    return false
  },
  triggerMetaCurrentLocationSearch = async(button, searchValue) => {
    let searchInput;
    if (!searchValue.trim()) return null;
    try {
      button.focus(),
        getOpenPopover(button) || (await (0, _delay.delay)(50), button.click());
      let popover = await (0, _getTargetOrTimeoutDefault.default)(() => getOpenPopover(button), () => false, 20);
      if (!popover
        || !(searchInput = await (0, _getTargetOrTimeoutDefault.default)(() => getPopoverSearchInput(popover), () => false, 20) ?? undefined)) return closeLocationPopover(button), null;
      return searchInput.focus(),
        searchInput.dispatchEvent(new FocusEvent("focusin", { bubbles: true })),
        setNativeValue(searchInput, ""),
        searchInput.dispatchEvent(new Event("input", { bubbles: true })),
        setNativeValue(searchInput, searchValue),
        searchInput.dispatchEvent(new Event("input", { bubbles: true })),
        searchInput.dispatchEvent(new Event("change", { bubbles: true })),
        {
          cleanup: async() => {
            closeLocationPopover(button, searchInput)
          }
        }
    } catch (error) {
      throw closeLocationPopover(button, searchInput), error
    }
  },
  fillResolvedCurrentLocation = async(button, resolvedValue, searchValue = resolvedValue) => {
    let searchInput;
    if (!resolvedValue.trim()) return false;
    let searchText = searchValue.trim() || resolvedValue;
    try {
      logCurrentLocationState(
        "resolved-fill-start",
        button,
        resolvedValue,
        undefined,
        undefined,
        undefined,
        searchText
      ),
        getOpenPopover(button) || (button.focus(), await (0, _delay.delay)(50), button.click());
      let popover = await (0, _getTargetOrTimeoutDefault.default)(() => getOpenPopover(button), () => false, 20);
      if (!popover)
        return console.warn("[MetaCurrentLocation] resolved fill could not open popover", {
          buttonConnected: button.isConnected,
          expanded: button.getAttribute("aria-expanded"),
          hasControls: !!button.getAttribute("aria-controls")
        }),
          closeLocationPopover(button);
      if (logCurrentLocationState(
        "resolved-popover-open",
        button,
        resolvedValue,
        popover,
        undefined,
        undefined,
        searchText
      ),
        !(searchInput = await (0, _getTargetOrTimeoutDefault.default)(() => getPopoverSearchInput(popover), () => false, 20) ?? undefined))
        return console.warn("[MetaCurrentLocation] resolved fill found no search input"),
          closeLocationPopover(button);
      let commitOption = async(option, input) => {
        logCurrentLocationState(
          "exact-option-found",
          button,
          resolvedValue,
          getOpenPopover(button),
          input,
          option,
          searchText
        ),
          await activatePopoverOption(option),
          logCurrentLocationState(
            "option-activation-complete",
            button,
            resolvedValue,
            getPopover(button, false),
            input,
            option,
            searchText
          ),
          input.blur(),
          input.dispatchEvent(new FocusEvent("focusout", { bubbles: true })),
          input.dispatchEvent(new Event("change", { bubbles: true })),
          await (0, _delay.delay)(80);
        let confirmedButton = await (0, _getTargetOrTimeoutDefault.default)(
          () => {
            let liveButton = getLiveLocationButton(button);
            return (0, _autocomplete.findExactMetaPopoverOption)([liveButton], resolvedValue) === liveButton ? liveButton : null
          },
          () => false,
          20
        );
        return logCurrentLocationState(
          confirmedButton ? "commit-confirmed" : "commit-readback-failed",
          confirmedButton ?? button,
          resolvedValue,
          getPopover(confirmedButton ?? button, false),
          input,
          undefined,
          searchText
        ),
          !!confirmedButton
      };
      searchInput.focus(),
        searchInput.dispatchEvent(new FocusEvent("focusin", { bubbles: true })),
        await (0, _delay.delay)(50),
        setNativeValue(searchInput, ""),
        searchInput.dispatchEvent(new Event("input", { bubbles: true })),
        logCurrentLocationState(
          "resolved-search-cleared",
          button,
          resolvedValue,
          popover,
          searchInput,
          undefined,
          searchText
        ),
        await (0, _delay.delay)(50),
        setNativeValue(searchInput, searchText),
        searchInput.dispatchEvent(new Event("input", { bubbles: true })),
        searchInput.dispatchEvent(new Event("change", { bubbles: true })),
        logCurrentLocationState(
          "resolved-search-dispatched",
          button,
          resolvedValue,
          popover,
          searchInput,
          undefined,
          searchText
        ),
        await (0, _delay.delay)(120);
      let exactMatch = await (0, _getTargetOrTimeoutDefault.default)(
        () => {
          let openPopover = getOpenPopover(button);
          if (!openPopover) return null;
          let popoverInput = getPopoverSearchInput(openPopover),
            exactOption = (0, _autocomplete.findExactMetaPopoverOption)(getPopoverOptions(openPopover), resolvedValue);
          return popoverInput && exactOption ? { option: exactOption, input: popoverInput } : null
        },
        () => false,
        30
      );
      if (exactMatch) {
        if (searchInput = exactMatch.input,
          await commitOption(exactMatch.option, exactMatch.input)) return true;
        console.warn("[MetaCurrentLocation] exact option click did not commit")
      } else
        logCurrentLocationState(
          "exact-option-timeout",
          button,
          resolvedValue,
          getPopover(button, false),
          searchInput,
          undefined,
          searchText
        ),
          console.warn("[MetaCurrentLocation] resolved search found no exact option", {
            buttonConnected: button.isConnected,
            expanded: button.getAttribute("aria-expanded")
          });
      return closeLocationPopover(button, searchInput)
    } catch (error) {
      return console.warn(
        "[MetaCurrentLocation] resolved fill threw",
        { message: error instanceof Error ? error.message : String(error) }
      ),
        closeLocationPopover(button, searchInput)
    }
  },
  fillPopoverAutocomplete = async(button, value, label) => {
    button.focus(), await (0, _delay.delay)(50), button.click();
    let popover = await (0, _getTargetOrTimeoutDefault.default)(() => getPopover(button), () => false, 20);
    if (!popover) return false;
    let searchInput = await (0, _getTargetOrTimeoutDefault.default)(() => getPopoverSearchInput(popover), () => false, 20);
    if (!searchInput) return false;
    let candidates = (0, _autocomplete.buildMetaAutocompleteCandidates)(label, value);
    for (let candidate of candidates) {
      searchInput.focus(),
        searchInput.dispatchEvent(new FocusEvent("focusin", { bubbles: true })),
        await (0, _delay.delay)(50),
        setNativeValue(searchInput, ""),
        searchInput.dispatchEvent(new Event("input", { bubbles: true })),
        await (0, _delay.delay)(50),
        setNativeValue(searchInput, candidate),
        searchInput.dispatchEvent(new Event("input", { bubbles: true })),
        searchInput.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(120);
      let bestOption = await (0, _getTargetOrTimeoutDefault.default)(
        () => {
          let popoverOptions = getPopoverOptions(popover);
          return (0, _autocomplete.findBestPopoverOption)(
            popoverOptions,
            candidates,
            /location/i.test(label || "")
          )
        },
        () => false,
        30
      );
      if (bestOption)
        return await activatePopoverOption(bestOption),
          searchInput.blur(),
          searchInput.dispatchEvent(new FocusEvent("focusout", { bubbles: true })),
          searchInput.dispatchEvent(new Event("change", { bubbles: true })),
          await (0, _delay.delay)(80),
          true
    }
    return searchInput.blur(),
      searchInput.dispatchEvent(new FocusEvent("focusout", { bubbles: true })),
      false
  },
  fillInputTextField = async(inputElement, value, label) => {
    if (inputElement instanceof HTMLButtonElement) return fillPopoverAutocomplete(inputElement, value, label);
    if (inputElement instanceof HTMLInputElement
      && "combobox" === inputElement.getAttribute("role")
      && !inputElement.textContent.trim().toLowerCase().includes("skill")) {
      inputElement.focus(),
        inputElement.dispatchEvent(new FocusEvent("focusin", { bubbles: true })),
        await (0, _delay.delay)(50),
        setNativeValue(inputElement, ""),
        inputElement.dispatchEvent(new Event("input", { bubbles: true })),
        await (0, _delay.delay)(50),
        setNativeValue(inputElement, value),
        inputElement.dispatchEvent(new Event("input", { bubbles: true })),
        inputElement.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(50);
      let listbox = await (0, _getTargetOrTimeoutDefault.default)(
        () => (0, _xpath.getFirstOrderedNodeSafe)('.//div[contains(@role, "listbox")]'),
        () => false,
        20
      );
      if (listbox) {
        let firstOption = listbox.querySelector("span");
        firstOption
          && (firstOption.focus(),
            firstOption.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })),
            firstOption.click(),
            firstOption.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })),
            await (0, _delay.delay)(50)),
          await (0, _delay.delay)(50)
      }
      return
    }
    inputElement.focus(),
      inputElement.dispatchEvent(new FocusEvent("focusin", { bubbles: true })),
      await (0, _delay.delay)(50),
      setNativeValue(inputElement, ""),
      inputElement.dispatchEvent(new Event("input", { bubbles: true })),
      await (0, _delay.delay)(50),
      setNativeValue(inputElement, value),
      inputElement.dispatchEvent(new Event("input", { bubbles: true })),
      inputElement.dispatchEvent(new Event("change", { bubbles: true })),
      await (0, _delay.delay)(50),
      inputElement.textContent.trim().toLowerCase().includes("skill")
        || (inputElement.blur(),
          inputElement.dispatchEvent(new FocusEvent("focusout", { bubbles: true })),
          inputElement.dispatchEvent(new Event("change", { bubbles: true })),
          await (0, _delay.delay)(50))
  },
  normalizeChoiceText = text => String(text)
    .normalize("NFKC")
    .replace(/[\u2018\u2019\u201a\u2032\u2035]/g, "'")
    .replace(
      /[\u201c\u201d\u2033]/g,
      '"'
    )
    .replace(
      /\s*\*\s*/g,
      ""
    )
    .replace(
      /\s+/g,
      " "
    )
    .trim()
    .toLowerCase(),
  isNormalizedChoiceMatch = (actualText, expectedText) => (0, _choiceMatch.isExactChoiceMatch)(
    normalizeChoiceText(actualText),
    normalizeChoiceText(expectedText)
  ),
  fillRadioFiled = async(rule, values) => {
    let label = rule.label, value = values?.[0];
    if (!value) {
      console.warn("[fillRadioGroupFiled] No value provided");
      return
    }
    let radios = rule.$input;
    if (!radios || 0 === radios.length)
      throw new _filler.FillError(`(Radio) No radio buttons found for label: "${label}"`);
    let targetRadio = null,
      lowerValue = String(value).trim().toLowerCase(),
      normalizedValue = normalizeChoiceText(String(value)),
      options = rule.options ?? [];
    if (options.length === radios.length)
      for (let i = 0; i < options.length; i++) {
        let option = options[i];
        if (!option) continue;
        let normalizedOption = normalizeChoiceText(option);
        if ((0, _choiceMatch.isExactChoiceMatch)(normalizedOption, normalizedValue)) {
          targetRadio = radios[i];
          break
        }
      }
    if (!targetRadio)
      for (let radio of radios) {
        let radioValue = (radio.value || "").trim().toLowerCase();
        if (radioValue && radioValue === lowerValue) {
          targetRadio = radio;
          break
        }
        let radioLabelText = radio.parentElement?.nextElementSibling?.textContent?.trim() || "";
        if (isNormalizedChoiceMatch(radioLabelText, String(value))) {
          targetRadio = radio;
          break
        }
      }
    if (targetRadio && !targetRadio.checked) {
      targetRadio.focus(), await (0, _delay.delay)(50);
      let labelElement = targetRadio.closest("label");
      labelElement ? labelElement.click() : targetRadio.click(),
        await (0, _delay.delay)(80),
        targetRadio.checked || targetRadio.click(),
        await (0, _delay.delay)(50),
        targetRadio.blur(),
        await (0, _delay.delay)(50)
    } else if (!targetRadio)
      throw console.error(`[fillRadioGroupFiled] ❌ No radio found for: "${value}"`),
        new _filler.FillError(`(Radio) No option "${value}" found for label: "${label}"`)
  };
function findMetaDegreeOption(options, degree) {
  let exactOption = (0, _choiceMatch.findExactChoice)(options, degree, option => option.textContent);
  if (exactOption) return exactOption;
  let degreeAliases = [
      ["Master of Science", "MSc", "M.S."],
      ["Master of Arts", "MA", "M.A."],
      ["Bachelor of Science", "BSc", "B.S."],
      ["Bachelor of Arts", "BA", "B.A."],
      ["Doctor of Philosophy", "PhD", "Ph.D."],
      ["Master", "Masters", "Master's degree"],
      ["Bachelor", "Bachelors", "Bachelor's degree"]
    ],
    aliasGroup = degreeAliases.find(group => group.some(alias => (0, _choiceMatch.isExactChoiceMatch)(alias, degree)));
  if (!aliasGroup) return;
  let matchedOptions = options.filter(option => aliasGroup.some(alias => (0, _choiceMatch.isExactChoiceMatch)(option.textContent, alias)));
  return 1 === matchedOptions.length ? matchedOptions[0] : undefined
}
let fillSelectField = async(rule, values) => {
    if (!values || 0 === values.length) return;
    let value = values[0],
      combobox = rule.$label.parentElement?.nextElementSibling.querySelector('div[role="combobox"]'),
      matchedOption = null;
    if (!combobox) throw new _filler.FillError(`(Select) Could not find field for label: "${rule.label}"`);
    combobox.focus(),
      await (0, _delay.delay)(50),
      combobox.click(),
      await (0, _delay.delay)(100);
    let listbox = await (0, _getTargetOrTimeoutDefault.default)(
      () => (0, _xpath.getFirstOrderedNodeSafe)("//div[contains(@role, 'listbox') and contains(@aria-label, Degree)]"),
      () => false,
      10
    );
    if (listbox) {
      let options = (0, _xpath.getOrderedNodesSafe)('.//div[@role="option"]', listbox);
      matchedOption = findMetaDegreeOption(options, value) || null
    }
    if (matchedOption) {
      matchedOption.focus(),
        await (0, _delay.delay)(50),
        matchedOption.click(),
        await (0, _delay.delay)(100),
        combobox.blur(),
        await (0, _delay.delay)(50);
      return
    }
    console.warn(`[fillSelectField] ⚠\ufe0f No matching option found for: "${value}"`)
  },
  fillCheckboxField = async(rule, values) => {
    if (1 === values.length && 1 === rule.$checkboxs.length && "yes" === values[0] && !rule.$checkboxs[0].checked) {
      let checkbox = rule.$checkboxs[0];
      checkbox.focus(),
        await (0, _delay.delay)(50),
        checkbox.click(),
        await (0, _delay.delay)(100),
        checkbox.blur(),
        await (0, _delay.delay)(50)
    }
    for (let value of values)
      for (let checkbox of rule.$checkboxs) {
        let checkboxLabel = _xpath.getFirstOrderedNodeSafe(
              "./ancestor::label//span[normalize-space(text())]",
              checkbox
            )?.textContent?.replace(
              /\s*\*\s*/g,
              ""
            )
            .trim()
          || "";
        value.toLowerCase() !== checkboxLabel.toLowerCase()
          || checkbox.checked
          || (checkbox.focus(),
            await (0, _delay.delay)(50),
            checkbox.click(),
            await (0, _delay.delay)(100),
            checkbox.blur(),
            await (0, _delay.delay)(50))
      }
    rule.label.toLowerCase().includes("location")
      && await (0, _getTargetOrTimeoutDefault.default)(
        () => (0, _xpath.getFirstOrderedNodeSafe)(
          "//span[contains(@class, 'x1motxo8') and contains(., 'disability')]",
          rule.$label
        ),
        () => false,
        20
      )
  },
  fillMultiSelectField = async(_rule, _values) => {},
  findRemoveButton = () => {
    let removeButton = (0, _xpath.getFirstOrderedNode)('//div[contains(@role, "button")]//div[contains(normalize-space(.), "Remove this") and contains(@class, "xt0psk2")]');
    return removeButton || null
  },
  findAddButton = () => {
    let addButton = (0, _xpath.getFirstOrderedNode)('//div[contains(@role, "button")]//div[contains(., "Add another")]');
    return addButton || null
  },
  addExpOrEduSection = async count => {
    let addButton = findAddButton();
    if (!addButton) {
      console.warn("[addExpOrEduSection] No add button found");
      return
    }
    for (let i = 0; i < count; i++)
      addButton.focus(),
        await (0, _delay.delay)(50),
        addButton.click(),
        await (0, _delay.delay)(500),
        addButton.blur(),
        await (0, _delay.delay)(50)
  },
  WORK_EXPERIENCE_XPATHS = {
    Position: ".//label[text()='Position']/following-sibling::div/button",
    Location: ".//div[text()='Location']/parent::div/following-sibling::div//input",
    "Start (MM/YYYY)": ".//div[text()='Start (MM/YYYY)']/following::input[1]",
    "End (MM/YYYY)": ".//div[text()='End (MM/YYYY)']/following::input[1]",
    Description: ".//div[text()='Description']/following::textarea[1]"
  },
  WORK_EXPERIENCE_FILL_METHODS = {
    Position: fillInputTextField,
    Location: fillInputTextField,
    "Start (MM/YYYY)": fillInputTextField,
    "End (MM/YYYY)": fillInputTextField,
    Description: fillInputTextField
  },
  fillWorkExperienceSection = async(experience, section, onFieldResult) => {
    for (let[key, value]of Object.entries(experience)) {
      if ("isCurrent" === key) {
        if (false === value) {
          onFieldResult?.(
            key,
            _xpath.getFirstOrderedNodeSafe(".//input[@type='checkbox']", section),
            value
          );
          continue
        }
        let checkboxXpath = ".//input[@type='checkbox']",
          checkbox = await (0, _getTargetOrTimeoutDefault.default)(
            () => (0, _xpath.getFirstOrderedNodeSafe)(checkboxXpath, section),
            () => false,
            10
          );
        if (checkbox) {
          let isChecked = checkbox.checked;
          true !== value || isChecked
            ? false === value
              && isChecked
              && (checkbox.focus(),
                await (0, _delay.delay)(50),
                checkbox.click(),
                await (0, _delay.delay)(100),
                checkbox.blur(),
                await (0, _delay.delay)(50))
            : (checkbox.focus(),
              await (0, _delay.delay)(50),
              checkbox.click(),
              await (0, _delay.delay)(100),
              checkbox.blur(),
              await (0, _delay.delay)(50))
        }
        onFieldResult?.(key, checkbox, value);
        continue
      }
      let xpath = WORK_EXPERIENCE_XPATHS[key];
      if (!xpath) {
        console.warn(`[fillWorkExperienceSection] No XPath mapping for key: ${key}`);
        continue
      }
      let element = await (0, _getTargetOrTimeoutDefault.default)(
        () => (0, _xpath.getFirstOrderedNodeSafe)(xpath, section),
        () => false,
        10
      );
      if (await (0, _delay.delay)(100), !element) {
        onFieldResult?.(key, null, value, false),
          console.warn(`[fillWorkExperienceSection] No element found for key: ${key} with XPath: ${xpath}`);
        continue
      }
      let fillMethod = WORK_EXPERIENCE_FILL_METHODS[key];
      if (!fillMethod) {
        onFieldResult?.(key, element, value, false),
          console.warn(`[fillWorkExperienceSection] No fill method mapping for key: ${key}`);
        continue
      }
      try {
        let fillResult = await fillMethod(element, value);
        onFieldResult?.(key, element, value, fillResult)
      } catch (error) {
        throw onFieldResult?.(key, element, value, false, error), error
      }
      section = await (0, _getTargetOrTimeoutDefault.default)(
        () => (0, _xpath.getFirstOrderedNodeSafe)(
          ".//ancestor::div[contains(@class, 'xbjudin')]",
          element
        ),
        () => false,
        10
      ),
        await (0, _delay.delay)(200)
    }
  },
  fillWorkExperience = async(experiences, callbacks) => {
    let sections = (0, _xpath.getOrderedNodes)("//h1[text()='Experience']/following-sibling::div//div[@class[contains(., 'xbjudin')]]"),
      reporter = callbacks ? (0, _answer.createSectionResultReporter)("employment", callbacks) : undefined;
    reporter?.setLabel("Employment");
    let sectionRules = [];
    for (let[index, experience]of experiences.entries()) {
      let section = sections.shift(),
        row = reporter?.ensureRow(index, experience),
        children = [];
      sectionRules[index] = { type: _enums.FIELD_TYPE.EMPLOYMENT, label: "Employment", children: children },
        reporter && (0, _dom.setSectionResultFocusRules)("employment", sectionRules);
      let reportField = (label, input, value, fillSucceeded, fillError) => {
        if (!reporter || !row) return;
        section || (input = null);
        let existingChild = children.find(child => child.label === label);
        existingChild ? existingChild.$input = input : children.push({ label: label, type: _enums.FIELD_TYPE.TEXT, $input: input });
        let expectedValue = String(value ?? "").trim(),
          actualValue = "boolean" == typeof value ? String(input?.checked ?? "") : String(input?.value ?? input?.textContent ?? "").trim(),
          isFilled = input
            && "" !== expectedValue
            && false !== fillSucceeded
            && (true === fillSucceeded || actualValue.toLowerCase() === expectedValue.toLowerCase());
        reporter.updateField(
          row,
          label,
          actualValue || undefined,
          fillError instanceof _cancellation.SkippedError ? "skipped" : isFilled ? "filled" : "missed"
        ),
          reporter.emit()
      };
      if (reporter?.emit(), section) await fillWorkExperienceSection(experience, section, reportField);
      else
        for (let[fieldKey, fieldValue]of Object.entries(experience))
          (fieldKey in WORK_EXPERIENCE_XPATHS || "isCurrent" === fieldKey) && reportField(fieldKey, null, fieldValue, false);
      let employerXpath = ".//label[text()='Employer name']/following-sibling::div/button",
        employerButton = await (0, _getTargetOrTimeoutDefault.default)(
          () => (0, _xpath.getFirstOrderedNodeSafe)(employerXpath, section),
          () => false,
          10
        );
      try {
        let fillResult = await fillInputTextField(employerButton, experience["Employer name"]);
        reportField("Employer name", employerButton, experience["Employer name"], fillResult)
      } catch (error) {
        throw reportField("Employer name", employerButton, experience["Employer name"], false, error),
          error
      }
    }
  },
  fillSkills = async skills => {
    let skillsContainer = (0, _xpath.getFirstOrderedNode)("//label[contains(text(), 'Skills')]/following-sibling::div[1]");
    if (!skillsContainer) {
      console.warn("[fillSkills] No skills input found");
      return
    }
    let deleteButtons = Array.from(skillsContainer.querySelectorAll("div[aria-label='Delete']"));
    if (deleteButtons.length > 0) {
      for (let deleteButton of deleteButtons) deleteButton.click(), await (0, _delay.delay)(50);
      await (0, _delay.delay)(500)
    }
    for (let skill of skills) {
      let skillInput = (0, _xpath.getFirstOrderedNodeSafe)(".//input", skillsContainer);
      if (skillsContainer.focus(),
        await (0, _delay.delay)(50),
        skillsContainer.click(),
        await (0, _delay.delay)(100),
        skillInput) {
        await fillInputTextField(skillInput, skill);
        let listbox = await (0, _getTargetOrTimeoutDefault.default)(
          () => (0, _xpath.getFirstOrderedNodeSafe)('.//ul[contains(@role, "listbox")]'),
          () => false,
          20
        );
        if (listbox) {
          let firstOption = listbox.querySelector("li");
          firstOption
            && (firstOption.focus(),
              firstOption.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })),
              firstOption.click(),
              firstOption.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })),
              await (0, _delay.delay)(50)),
            await (0, _delay.delay)(50)
        }
      }
    }
  }
