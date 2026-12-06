var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function readOracleStaticSelectOptionsInMainWorld(request) {
  let emptyResult = request.readSelection ? { options: [], committed: false } : { options: [] };
  try {
    let input = document.getElementById(request.id);
    if (!input
      || "INPUT" !== input.tagName
      || input.name !== request.name
      || request.readSelection
        && 1 !== Array.from(document.querySelectorAll("input")).filter(candidateInput => candidateInput.id === request.id).length
      || "combobox" !== input.getAttribute("role")
      || "true" === input.getAttribute("aria-expanded")
      || request.readSelection && "true" === input.getAttribute("aria-invalid")
      || /oj-searchselect-input/.test(input.className))
      return emptyResult;
    let bindingHost = input.closest("[data-bind]"),
      dataBind = bindingHost?.getAttribute("data-bind") || "";
    if (request.blankInvalidCatalog) {
      let toggleButton = document.getElementById(`${request.id}-toggle-button`);
      if (request.readSelection
        || !bindingHost
        || "" !== input.value
        || "true" !== input.getAttribute("aria-invalid")
        || "false" !== input.getAttribute("aria-expanded")
        || toggleButton?.getAttribute("aria-expanded") !== "false"
        || [input, bindingHost, toggleButton].some(busyCandidate => "true" === busyCandidate.getAttribute("aria-busy"))
        || 1 !== Array.from(document.querySelectorAll("input")).filter(duplicateInput => duplicateInput.id === request.id).length)
        return emptyResult
    }
    let isAddressGeoSelect = /^(addressLine1|postalCode|city|region1|region2)$/.test(request.name)
      && /component:\s*['"]cx-select['"]/.test(dataBind)
      && /valueObserver:\s*element\.value/.test(dataBind)
      && /getOptions:\s*getOptions/.test(dataBind)
      && ("addressLine1" === request.name
        ? /callback:\s*addressPopulateCallback\.bind/.test(dataBind)
        : /selectedOptionModel:\s*element\.selectedOption\(\)/.test(dataBind));
    if (request.readSelection && isAddressGeoSelect && bindingHost) {
      let peekGeoObservable = geoObservable => "function" == typeof geoObservable?.peek
          ? geoObservable.peek()
          : "function" == typeof geoObservable ? undefined : geoObservable,
        geoCommitChecks = [];
      for (let geoKoKey of Object.keys(bindingHost).filter(geoPropertyKey => geoPropertyKey.startsWith("__ko__")))
        for (let geoKoBinding of Object.values(bindingHost[geoKoKey] || {})) {
          let geoElementModel = geoKoBinding?.context?.$data?.element ?? geoKoBinding?.context?.element;
          if (!geoElementModel
            || peekGeoObservable(geoElementModel.id) !== request.id
            || peekGeoObservable(geoElementModel.name) !== request.name) continue;
          let geoModelValue = peekGeoObservable(geoElementModel.value),
            selectedOption = peekGeoObservable(geoElementModel.selectedOption),
            isPreValueLoading = peekGeoObservable(geoElementModel.isPreValueLoading),
            isPreValueSettled = "function" == typeof geoElementModel.isPreValueLoading?.peek
              && (false === isPreValueLoading || undefined === isPreValueLoading),
            isGeoValueCommitted = "string" == typeof geoModelValue
              && !!geoModelValue.trim()
              && geoModelValue.trim() === input.value.trim()
              && true === peekGeoObservable(geoElementModel.isValid)
              && true === peekGeoObservable(geoElementModel.isValidElement)
              && true !== peekGeoObservable(geoElementModel.isHidden)
              && false === peekGeoObservable(geoElementModel.isLoading);
          geoCommitChecks.push(isGeoValueCommitted
            && ("addressLine1" === request.name
              ? "geoHierarchyElements" in geoElementModel && /isAutoSuggest:\s*true/.test(dataBind)
              : isPreValueSettled
                && Number.isSafeInteger(selectedOption?.geographyId)
                && selectedOption.geographyId > 0
                && selectedOption.lookupCode === geoModelValue
                && selectedOption.meaning === input.value.trim()))
        }
      return {
        options: [],
        committed: geoCommitChecks.length > 0 && geoCommitChecks.every(Boolean)
      }
    }
    if (request.readSelection
      && "country" === request.name
      && bindingHost
      && /component:\s*['"]cx-select['"]/.test(dataBind)
      && /\boptions:\s*element\.options\(\)/.test(dataBind)
      && /\boptionsKeys:\s*element\.optionsKeys\(\)/.test(dataBind)
      && /\bsearchCriteria:\s*searchCriteria\b/.test(dataBind)
      && !/\b(?:getOptions|isAutoSuggest)\b/.test(dataBind)) {
      let isVisible = element => {
          let rect = element.getBoundingClientRect();
          return element.isConnected
            && !element.closest('[hidden], [aria-hidden="true"], [inert], .input-row--invisible')
            && element.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) === true
            && rect.width > 0
            && rect.height > 0
        },
        addressForm = input.closest("address-form-v2"),
        inputRow = input.closest(".input-row"),
        rowLabels = inputRow?.querySelectorAll("label.input-row__label");
      if (!addressForm
        || !isVisible(input)
        || !isVisible(addressForm)
        || 1 !== Array.from(document.querySelectorAll("address-form-v2")).filter(isVisible).length
        || 1 !== addressForm.querySelectorAll('input[name="country"]').length
        || rowLabels?.length !== 1
        || rowLabels[0].control !== input
        || rowLabels[0].textContent?.replace(/\*/g, "").trim().toLowerCase() !== "country"
        || "false" !== input.getAttribute("aria-expanded")
        || !input.checkValidity())
        return emptyResult;
      let peekCountryObservable = countryObservable => "function" == typeof countryObservable?.peek
          ? countryObservable.peek()
          : "function" == typeof countryObservable ? undefined : countryObservable,
        countryCommitChecks = [],
        optionSignatures = [];
      for (let countryKoKey of Object.keys(bindingHost).filter(countryPropertyKey => countryPropertyKey.startsWith("__ko__")))
        for (let countryKoBinding of Object.values(bindingHost[countryKoKey] || {})) {
          let countryElementModel = countryKoBinding?.context?.$data?.element ?? countryKoBinding?.context?.element;
          if (!countryElementModel
            || peekCountryObservable(countryElementModel.id) !== request.id
            || "country" !== peekCountryObservable(countryElementModel.name)) continue;
          let countryOptions = peekCountryObservable(countryElementModel.options),
            countryOptionsKeys = peekCountryObservable(countryElementModel.optionsKeys),
            countryCode = peekCountryObservable(countryElementModel.value),
            inputText = input.value.replace(/\s+/g, " ").trim(),
            hasValidCountryOptions = Array.isArray(countryOptions)
              && countryOptions.length > 0
              && countryOptions.length <= 1e3
              && countryOptionsKeys?.value === "lookupCode"
              && countryOptionsKeys?.label === "meaning"
              && countryOptions.every(countryOption => countryOption
                && /^[A-Z]{2}$/.test(countryOption.lookupCode)
                && "string" == typeof countryOption.meaning
                && !!countryOption.meaning.trim()),
            matchingCountries = hasValidCountryOptions ? countryOptions.filter(countryCandidate => countryCandidate.lookupCode === countryCode) : [],
            selectedMeaning = 1 === matchingCountries.length ? matchingCountries[0].meaning.replace(/\s+/g, " ").trim() : "";
          countryCommitChecks.push(hasValidCountryOptions
            && !!inputText
            && selectedMeaning === inputText
            && "string" == typeof peekCountryObservable(countryElementModel.valueLabel)
            && peekCountryObservable(countryElementModel.valueLabel).replace(/\s+/g, " ").trim() === inputText
            && true === peekCountryObservable(countryElementModel.isValid)
            && true === peekCountryObservable(countryElementModel.isValidElement)
            && false === peekCountryObservable(countryElementModel.isLoading)
            && true !== peekCountryObservable(countryElementModel.isHidden)),
            hasValidCountryOptions
              && optionSignatures.push(JSON.stringify(countryOptions.map(countryEntry => [countryEntry.lookupCode, countryEntry.meaning])))
        }
      return {
        options: [],
        committed: countryCommitChecks.length > 0
          && countryCommitChecks.every(Boolean)
          && optionSignatures.length === countryCommitChecks.length
          && optionSignatures.every(signature => signature === optionSignatures[0])
      }
    }
    if (/cx-select-input--auto-suggest/.test(input.className)
      || !/component:\s*['"]cx-select['"]/.test(dataBind)
      || !/\boptions:\s*element\.options\(\)/.test(dataBind)
      || /\b(?:searchCriteria|isAutoSuggest|getOptions)\b/.test(dataBind))
      return emptyResult;
    let peekObservable = observable => "function" == typeof observable?.peek ? observable.peek() : "function" == typeof observable ? undefined : observable,
      normalizeNumericKey = rawKey => {
        if ("number" == typeof rawKey)
          return Number.isSafeInteger(rawKey) && rawKey >= 0 && !Object.is(rawKey, -0) ? String(rawKey) : undefined;
        if ("string" != typeof rawKey || rawKey.length > 16) return;
        let parsedNumber = Number(rawKey);
        return Number.isSafeInteger(parsedNumber) && parsedNumber >= 0 && String(parsedNumber) === rawKey ? rawKey : undefined
      },
      hasValueObserver = /\bvalueObserver\s*:\s*element\.value\s*(?=[,}])/.test(dataBind),
      optionLists = [],
      commitChecks = [];
    for (let koKey of Object.keys(bindingHost).filter(propertyKey => propertyKey.startsWith("__ko__"))) {
      let koData = bindingHost[koKey];
      if (koData && "object" == typeof koData)
        for (let koBinding of Object.values(koData)) {
          let bindingContext = koBinding?.context,
            elementModel = bindingContext?.$data?.element ?? bindingContext?.element;
          if (!elementModel || peekObservable(elementModel.id) !== request.id) continue;
          let modelName = peekObservable(elementModel.name),
            normalizedName = "string" == typeof modelName
              ? modelName
              : "number" == typeof modelName && Number.isSafeInteger(modelName) && modelName >= 0 ? String(modelName) : undefined;
          if (normalizedName !== request.name) continue;
          if (request.blankInvalidCatalog) {
            let blankModelValue = peekObservable(elementModel.value);
            if ("isLoading" in elementModel && false !== peekObservable(elementModel.isLoading)
              || "function" != typeof elementModel.value?.peek
              || "" !== blankModelValue && null != blankModelValue)
              return emptyResult
          }
          let options = peekObservable(elementModel.options),
            optionsKeys = peekObservable(elementModel.optionsKeys);
          if (!Array.isArray(options)
            || !options.length
            || options.length > 1e3
            || "string" != typeof optionsKeys?.label
            || !optionsKeys.label
            || ["__proto__", "constructor", "prototype"].includes(optionsKeys.label)) {
            if (request.blankInvalidCatalog) return emptyResult;
            continue
          }
          let optionLabels = options.map(option => "string" == typeof option ? option : option?.[optionsKeys.label]);
          if (optionLabels.some(rawLabel => "string" != typeof rawLabel || !rawLabel.trim() || rawLabel.length > 2e3)) {
            if (request.blankInvalidCatalog) return emptyResult;
            continue
          }
          let normalizedLabels = Array.from(new Set(optionLabels.map(label => label.replace(/\s+/g, " ").trim())))
            .filter(normalizedLabel => "— Make a Selection —" !== normalizedLabel);
          if (normalizedLabels.length && (optionLists.push(normalizedLabels), request.readSelection)) {
            let modelValue = peekObservable(elementModel.value),
              valueKey = optionsKeys.value,
              hasSafeValueKey = "string" == typeof valueKey && valueKey && !["__proto__", "constructor", "prototype"].includes(valueKey),
              isNumericValueModel = hasValueObserver && "function" == typeof elementModel.value?.peek && normalizeNumericKey(modelName) === request.name,
              numericValue = isNumericValueModel ? normalizeNumericKey(modelValue) : undefined,
              hasComparableValue = "string" == typeof modelValue && "" !== modelValue
                || "number" == typeof modelValue && (!isNumericValueModel || undefined !== numericValue),
              matchingOptions = hasSafeValueKey && hasComparableValue
                ? options.filter(candidateOption => {
                  let optionValue = "string" == typeof candidateOption ? candidateOption : candidateOption?.[valueKey];
                  return undefined === numericValue ? optionValue === modelValue : normalizeNumericKey(optionValue) === numericValue
                })
                : [],
              selectedLabel = 1 === matchingOptions.length
                ? "string" == typeof matchingOptions[0] ? matchingOptions[0] : matchingOptions[0]?.[optionsKeys.label]
                : undefined,
              isInputSettled = undefined === numericValue
                || "false" === input.getAttribute("aria-expanded")
                  && input.validity.valid
                  && !input.closest('[aria-invalid="true"], .input-row--invalid');
            commitChecks.push(isInputSettled
              && "string" == typeof selectedLabel
              && normalizedLabels.includes(selectedLabel.replace(/\s+/g, " ").trim())
              && selectedLabel.replace(/\s+/g, " ").trim() === input.value.replace(/\s+/g, " ").trim())
          }
        }
    }
    if (!optionLists.length || optionLists.some(optionList => JSON.stringify(optionList) !== JSON.stringify(optionLists[0]))) return emptyResult;
    return request.readSelection
      ? {
        options: optionLists[0],
        committed: commitChecks.length === optionLists.length && commitChecks.every(Boolean)
      }
      : { options: optionLists[0] }
  } catch {
    return emptyResult
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "readOracleStaticSelectOptionsInMainWorld",
    () => readOracleStaticSelectOptionsInMainWorld
  )
