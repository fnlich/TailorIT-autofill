export function readOracleStaticSelectOptionsInMainWorld(request) {
  const emptyResult = request.readSelection ? {
    options: [],
    committed: false
  } : {
    options: []
  };
  try {
    const input = document.getElementById(request.id) as HTMLInputElement;
    if (!input || input.tagName !== "INPUT" || input.name !== request.name || request.readSelection && Array.from(document.querySelectorAll("input")).filter(candidateInput => candidateInput.id === request.id).length !== 1 || input.getAttribute("role") !== "combobox" || input.getAttribute("aria-expanded") === "true" || request.readSelection && input.getAttribute("aria-invalid") === "true" || /oj-searchselect-input/.test(input.className)) return emptyResult;
    const bindingHost = input.closest("[data-bind]");
    const dataBind = bindingHost?.getAttribute("data-bind") || "";
    if (request.blankInvalidCatalog) {
      const toggleButton = document.getElementById(`${request.id}-toggle-button`);
      if (request.readSelection || !bindingHost || input.value !== "" || input.getAttribute("aria-invalid") !== "true" || input.getAttribute("aria-expanded") !== "false" || toggleButton?.getAttribute("aria-expanded") !== "false" || [input, bindingHost, toggleButton].some(busyCandidate => busyCandidate.getAttribute("aria-busy") === "true") || Array.from(document.querySelectorAll("input")).filter(duplicateInput => duplicateInput.id === request.id).length !== 1) return emptyResult;
    }
    const isAddressGeoSelect = /^(addressLine1|postalCode|city|region1|region2)$/.test(request.name) && /component:\s*['"]cx-select['"]/.test(dataBind) && /valueObserver:\s*element\.value/.test(dataBind) && /getOptions:\s*getOptions/.test(dataBind) && (request.name === "addressLine1" ? /callback:\s*addressPopulateCallback\.bind/.test(dataBind) : /selectedOptionModel:\s*element\.selectedOption\(\)/.test(dataBind));
    if (request.readSelection && isAddressGeoSelect && bindingHost) {
      const peekGeoObservable = geoObservable => typeof geoObservable?.peek === "function" ? geoObservable.peek() : typeof geoObservable === "function" ? undefined : geoObservable;
      const geoCommitChecks = [];
      for (const geoKoKey of Object.keys(bindingHost).filter(geoPropertyKey => geoPropertyKey.startsWith("__ko__"))) for (const geoKoBinding of Object.values(bindingHost[geoKoKey] || {})) {
        const geoElementModel = geoKoBinding?.context?.$data?.element ?? geoKoBinding?.context?.element;
        if (!geoElementModel || peekGeoObservable(geoElementModel.id) !== request.id || peekGeoObservable(geoElementModel.name) !== request.name) continue;
        const geoModelValue = peekGeoObservable(geoElementModel.value);
        const selectedOption = peekGeoObservable(geoElementModel.selectedOption);
        const isPreValueLoading = peekGeoObservable(geoElementModel.isPreValueLoading);
        const isPreValueSettled = typeof geoElementModel.isPreValueLoading?.peek === "function" && (isPreValueLoading === false || isPreValueLoading === undefined);
        const isGeoValueCommitted = typeof geoModelValue === "string" && !!geoModelValue.trim() && geoModelValue.trim() === input.value.trim() && peekGeoObservable(geoElementModel.isValid) === true && peekGeoObservable(geoElementModel.isValidElement) === true && peekGeoObservable(geoElementModel.isHidden) !== true && peekGeoObservable(geoElementModel.isLoading) === false;
        geoCommitChecks.push(isGeoValueCommitted && (request.name === "addressLine1" ? "geoHierarchyElements" in geoElementModel && /isAutoSuggest:\s*true/.test(dataBind) : isPreValueSettled && Number.isSafeInteger(selectedOption?.geographyId) && selectedOption.geographyId > 0 && selectedOption.lookupCode === geoModelValue && selectedOption.meaning === input.value.trim()));
      }
      return {
        options: [],
        committed: geoCommitChecks.length > 0 && geoCommitChecks.every(Boolean)
      };
    }
    if (request.readSelection && request.name === "country" && bindingHost && /component:\s*['"]cx-select['"]/.test(dataBind) && /\boptions:\s*element\.options\(\)/.test(dataBind) && /\boptionsKeys:\s*element\.optionsKeys\(\)/.test(dataBind) && /\bsearchCriteria:\s*searchCriteria\b/.test(dataBind) && !/\b(?:getOptions|isAutoSuggest)\b/.test(dataBind)) {
      const isVisible = element => {
        const rect = element.getBoundingClientRect();
        return element.isConnected && !element.closest('[hidden], [aria-hidden="true"], [inert], .input-row--invisible') && element.checkVisibility?.({
          checkOpacity: true,
          checkVisibilityCSS: true
        }) === true && rect.width > 0 && rect.height > 0;
      };
      const addressForm = input.closest("address-form-v2");
      const inputRow = input.closest(".input-row");
      const rowLabels = inputRow?.querySelectorAll<HTMLLabelElement>("label.input-row__label");
      if (!addressForm || !isVisible(input) || !isVisible(addressForm) || Array.from(document.querySelectorAll("address-form-v2")).filter(isVisible).length !== 1 || addressForm.querySelectorAll('input[name="country"]').length !== 1 || rowLabels?.length !== 1 || rowLabels[0].control !== input || rowLabels[0].textContent?.replace(/\*/g, "").trim().toLowerCase() !== "country" || input.getAttribute("aria-expanded") !== "false" || !input.checkValidity()) return emptyResult;
      const peekCountryObservable = countryObservable => typeof countryObservable?.peek === "function" ? countryObservable.peek() : typeof countryObservable === "function" ? undefined : countryObservable;
      const countryCommitChecks = [];
      const optionSignatures = [];
      for (const countryKoKey of Object.keys(bindingHost).filter(countryPropertyKey => countryPropertyKey.startsWith("__ko__"))) for (const countryKoBinding of Object.values(bindingHost[countryKoKey] || {})) {
        const countryElementModel = countryKoBinding?.context?.$data?.element ?? countryKoBinding?.context?.element;
        if (!countryElementModel || peekCountryObservable(countryElementModel.id) !== request.id || peekCountryObservable(countryElementModel.name) !== "country") continue;
        const countryOptions = peekCountryObservable(countryElementModel.options);
        const countryOptionsKeys = peekCountryObservable(countryElementModel.optionsKeys);
        const countryCode = peekCountryObservable(countryElementModel.value);
        const inputText = input.value.replace(/\s+/g, " ").trim();
        const hasValidCountryOptions = Array.isArray(countryOptions) && countryOptions.length > 0 && countryOptions.length <= 1000 && countryOptionsKeys?.value === "lookupCode" && countryOptionsKeys?.label === "meaning" && countryOptions.every(countryOption => countryOption && /^[A-Z]{2}$/.test(countryOption.lookupCode) && typeof countryOption.meaning === "string" && !!countryOption.meaning.trim());
        const matchingCountries = hasValidCountryOptions ? countryOptions.filter(countryCandidate => countryCandidate.lookupCode === countryCode) : [];
        const selectedMeaning = matchingCountries.length === 1 ? matchingCountries[0].meaning.replace(/\s+/g, " ").trim() : "";
        countryCommitChecks.push(hasValidCountryOptions && !!inputText && selectedMeaning === inputText && typeof peekCountryObservable(countryElementModel.valueLabel) === "string" && peekCountryObservable(countryElementModel.valueLabel).replace(/\s+/g, " ").trim() === inputText && peekCountryObservable(countryElementModel.isValid) === true && peekCountryObservable(countryElementModel.isValidElement) === true && peekCountryObservable(countryElementModel.isLoading) === false && peekCountryObservable(countryElementModel.isHidden) !== true);
        if (hasValidCountryOptions) optionSignatures.push(JSON.stringify(countryOptions.map(countryEntry => [countryEntry.lookupCode, countryEntry.meaning])));
      }
      return {
        options: [],
        committed: countryCommitChecks.length > 0 && countryCommitChecks.every(Boolean) && optionSignatures.length === countryCommitChecks.length && optionSignatures.every(signature => signature === optionSignatures[0])
      };
    }
    if (/cx-select-input--auto-suggest/.test(input.className) || !/component:\s*['"]cx-select['"]/.test(dataBind) || !/\boptions:\s*element\.options\(\)/.test(dataBind) || /\b(?:searchCriteria|isAutoSuggest|getOptions)\b/.test(dataBind)) return emptyResult;
    const peekObservable = observable => typeof observable?.peek === "function" ? observable.peek() : typeof observable === "function" ? undefined : observable;
    const normalizeNumericKey = rawKey => {
      if (typeof rawKey === "number") return Number.isSafeInteger(rawKey) && rawKey >= 0 && !Object.is(rawKey, -0) ? String(rawKey) : undefined;
      if (typeof rawKey !== "string" || rawKey.length > 16) return;
      const parsedNumber = Number(rawKey);
      return Number.isSafeInteger(parsedNumber) && parsedNumber >= 0 && String(parsedNumber) === rawKey ? rawKey : undefined;
    };
    const hasValueObserver = /\bvalueObserver\s*:\s*element\.value\s*(?=[,}])/.test(dataBind);
    const optionLists = [];
    const commitChecks = [];
    for (const koKey of Object.keys(bindingHost).filter(propertyKey => propertyKey.startsWith("__ko__"))) {
      const koData = bindingHost[koKey];
      if (koData && typeof koData === "object") for (const koBinding of Object.values(koData)) {
        const bindingContext = koBinding?.context;
        const elementModel = bindingContext?.$data?.element ?? bindingContext?.element;
        if (!elementModel || peekObservable(elementModel.id) !== request.id) continue;
        const modelName = peekObservable(elementModel.name);
        const normalizedName = typeof modelName === "string" ? modelName : typeof modelName === "number" && Number.isSafeInteger(modelName) && modelName >= 0 ? String(modelName) : undefined;
        if (normalizedName !== request.name) continue;
        if (request.blankInvalidCatalog) {
          const blankModelValue = peekObservable(elementModel.value);
          if ("isLoading" in elementModel && peekObservable(elementModel.isLoading) !== false || typeof elementModel.value?.peek !== "function" || blankModelValue !== "" && blankModelValue != null) return emptyResult;
        }
        const options = peekObservable(elementModel.options);
        const optionsKeys = peekObservable(elementModel.optionsKeys);
        if (!Array.isArray(options) || !options.length || options.length > 1000 || typeof optionsKeys?.label !== "string" || !optionsKeys.label || ["__proto__", "constructor", "prototype"].includes(optionsKeys.label)) {
          if (request.blankInvalidCatalog) return emptyResult;
          continue;
        }
        const optionLabels = options.map(option => typeof option === "string" ? option : option?.[optionsKeys.label]);
        if (optionLabels.some(rawLabel => typeof rawLabel !== "string" || !rawLabel.trim() || rawLabel.length > 2000)) {
          if (request.blankInvalidCatalog) return emptyResult;
          continue;
        }
        const normalizedLabels = Array.from(new Set(optionLabels.map(label => label.replace(/\s+/g, " ").trim()))).filter(normalizedLabel => normalizedLabel !== "— Make a Selection —");
        if (normalizedLabels.length && (optionLists.push(normalizedLabels), request.readSelection)) {
          const modelValue = peekObservable(elementModel.value);
          const valueKey = optionsKeys.value;
          const hasSafeValueKey = typeof valueKey === "string" && valueKey && !["__proto__", "constructor", "prototype"].includes(valueKey);
          const isNumericValueModel = hasValueObserver && typeof elementModel.value?.peek === "function" && normalizeNumericKey(modelName) === request.name;
          const numericValue = isNumericValueModel ? normalizeNumericKey(modelValue) : undefined;
          const hasComparableValue = typeof modelValue === "string" && modelValue !== "" || typeof modelValue === "number" && (!isNumericValueModel || numericValue !== undefined);
          const matchingOptions = hasSafeValueKey && hasComparableValue ? options.filter(candidateOption => {
            const optionValue = typeof candidateOption === "string" ? candidateOption : candidateOption?.[valueKey];
            return numericValue === undefined ? optionValue === modelValue : normalizeNumericKey(optionValue) === numericValue;
          }) : [];
          const selectedLabel = matchingOptions.length === 1 ? typeof matchingOptions[0] === "string" ? matchingOptions[0] : matchingOptions[0]?.[optionsKeys.label] : undefined;
          const isInputSettled = numericValue === undefined || input.getAttribute("aria-expanded") === "false" && input.validity.valid && !input.closest('[aria-invalid="true"], .input-row--invalid');
          commitChecks.push(isInputSettled && typeof selectedLabel === "string" && normalizedLabels.includes(selectedLabel.replace(/\s+/g, " ").trim()) && selectedLabel.replace(/\s+/g, " ").trim() === input.value.replace(/\s+/g, " ").trim());
        }
      }
    }
    if (!optionLists.length || optionLists.some(optionList => JSON.stringify(optionList) !== JSON.stringify(optionLists[0]))) return emptyResult;
    return request.readSelection ? {
      options: optionLists[0],
      committed: commitChecks.length === optionLists.length && commitChecks.every(Boolean)
    } : {
      options: optionLists[0]
    };
  } catch {
    return emptyResult;
  }
}
