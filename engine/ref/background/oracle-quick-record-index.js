var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function getOracleQuickRecordRequestIdentity(url) {
  try {
    let parsedUrl = new URL(url),
      pathMatch = /^(\/hcmUI\/CandidateExperience\/[^/]+\/sites\/[^/]+)\/(?:job\/([^/]+)|jobs\/preview\/([^/]+))(?:\/easy-apply(?:\/.*)?|\/?)$/.exec(parsedUrl.pathname);
    if ("https:" !== parsedUrl.protocol
      || parsedUrl.username
      || parsedUrl.password
      || !/\.oraclecloud\.com$/.test(parsedUrl.hostname)
      || !pathMatch)
      return null;
    return`${parsedUrl.origin}${pathMatch[1]}/job/${pathMatch[2] || pathMatch[3]}/easy-apply`
  } catch {
    return null
  }
}
function isOracleQuickRecordRequestUrl(url, request) {
  try {
    let parsedUrl = new URL(url),
      pathMatch = /^\/hcmUI\/CandidateExperience\/[^/]+\/sites\/[^/]+\/(?:job\/[^/]+|jobs\/preview\/[^/]+)\/easy-apply\/section\/(\d+)\/block\/(\d+)\/?$/.exec(parsedUrl.pathname);
    return "https:" === parsedUrl.protocol
      && !parsedUrl.username
      && !parsedUrl.password
      && /\.oraclecloud\.com$/.test(parsedUrl.hostname)
      && !!pathMatch
      && Number.isSafeInteger(request.sectionNumber)
      && request.sectionNumber > 0
      && Number.isSafeInteger(request.blockNumber)
      && request.blockNumber > 0
      && Number(pathMatch[1]) === request.sectionNumber
      && Number(pathMatch[2]) === request.blockNumber
      && ("education" === request.type || "employment" === request.type)
  } catch {
    return false
  }
}
function getOracleQuickRecordIndexInMainWorld(request) {
  try {
    let currentUrl = new URL(window.location.href),
      expectedUrl = new URL(request.expectedUrl),
      pathMatch = /^\/hcmUI\/CandidateExperience\/[^/]+\/sites\/[^/]+\/(?:job\/[^/]+|jobs\/preview\/[^/]+)\/easy-apply\/section\/(\d+)\/block\/(\d+)\/?$/.exec(currentUrl.pathname);
    if ("https:" !== currentUrl.protocol
      || currentUrl.username
      || currentUrl.password
      || !/\.oraclecloud\.com$/.test(currentUrl.hostname)
      || !pathMatch
      || currentUrl.origin !== expectedUrl.origin
      || currentUrl.pathname !== expectedUrl.pathname
      || !Number.isSafeInteger(request.sectionNumber)
      || request.sectionNumber < 1
      || !Number.isSafeInteger(request.blockNumber)
      || request.blockNumber < 1
      || Number(pathMatch[1]) !== request.sectionNumber
      || Number(pathMatch[2]) !== request.blockNumber
      || "education" !== request.type && "employment" !== request.type)
      return null;
    let quickApplyBlocks = Array.from(document.querySelectorAll("quick-apply-flow-block"));
    if (quickApplyBlocks.length > 64) return null;
    let matchingBlocks = quickApplyBlocks.filter(block => {
      let blockContent = block.querySelector(":scope > .apply-flow-block");
      if (!block.isConnected
        || !blockContent?.isConnected
        || blockContent.getAttribute("data-block-number-index") !== String(request.blockNumber))
        return false;
      let rect = blockContent.getBoundingClientRect(),
        style = window.getComputedStyle(blockContent);
      return rect.width > 0 && rect.height > 0 && "none" !== style.display && "hidden" !== style.visibility && "0" !== style.opacity
    });
    if (1 !== matchingBlocks.length) return null;
    let targetBlock = matchingBlocks[0],
      titleHeading = targetBlock.querySelector("quick-apply-flow-block-title h2, quick-apply-flow-block-title h3"),
      expectedTitle = "education" === request.type ? "education" : "experience";
    if (titleHeading?.closest("quick-apply-flow-block") !== targetBlock
      || titleHeading.textContent?.replace(/\s+/g, " ").trim().toLowerCase() !== expectedTitle)
      return null;
    let matchingContexts = new Set,
      koKeys = Object.keys(targetBlock).filter(key => key.startsWith("__ko__"));
    if (koKeys.length > 4) return null;
    for (let koKey of koKeys) {
      let koData = Object.getOwnPropertyDescriptor(targetBlock, koKey)?.value;
      if (!koData || "object" != typeof koData) continue;
      let descriptors = Object.values(Object.getOwnPropertyDescriptors(koData));
      if (descriptors.length > 32) return null;
      for (let descriptor of descriptors) {
        let bindingContext = descriptor.value?.context,
          blockData = bindingContext?.$data,
          profileItemType = blockData?.profileItemViewModel?.type,
          expectedProfileItemType = "education" === request.type ? "educations" : "experiences",
          isProfileItemBlock = blockData?.code === ("education" === request.type ? "ORA_EDUCATION" : "ORA_EXPERIENCE")
            && (undefined === profileItemType || profileItemType === expectedProfileItemType),
          isEducationTimelineBlock = "education" === request.type && blockData?.code === "ORA_TIMELINE" && "educations" === profileItemType;
        (isProfileItemBlock || isEducationTimelineBlock)
          && String(blockData.sectionNumber) === String(request.sectionNumber)
          && String(blockData.blockNumber) === String(request.blockNumber)
          && matchingContexts.add(bindingContext)
      }
    }
    if (1 !== matchingContexts.size) return null;
    let blockViewModel = Array.from(matchingContexts)[0].$data,
      formsObservable = blockViewModel.profileItemViewModel.forms,
      forms = "function" == typeof formsObservable
        ? "function" == typeof formsObservable.peek ? formsObservable.peek() : formsObservable()
        : formsObservable,
      currentFormsObservable = blockViewModel.form,
      currentForms = "function" == typeof currentFormsObservable
        ? "function" == typeof currentFormsObservable.peek ? currentFormsObservable.peek() : currentFormsObservable()
        : currentFormsObservable;
    if (!Array.isArray(forms) || forms.length < 1 || forms.length > 32 || !Array.isArray(currentForms) || 1 !== currentForms.length)
      return null;
    let currentFormObservable = currentForms[0],
      currentForm = "function" == typeof currentFormObservable
        ? "function" == typeof currentFormObservable.peek ? currentFormObservable.peek() : currentFormObservable()
        : currentFormObservable;
    if (!currentForm || "object" != typeof currentForm) return null;
    let matchingIndexes = [];
    for (let i = 0; i < forms.length; i++) {
      let formObservable = forms[i],
        form = "function" == typeof formObservable
          ? "function" == typeof formObservable.peek ? formObservable.peek() : formObservable()
          : formObservable;
      form === currentForm && matchingIndexes.push(i)
    }
    return 1 === matchingIndexes.length ? { index: matchingIndexes[0], count: forms.length } : null
  } catch {
    return null
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getOracleQuickRecordRequestIdentity",
    () => getOracleQuickRecordRequestIdentity
  ),
  parcelHelpers.export(
    exports,
    "isOracleQuickRecordRequestUrl",
    () => isOracleQuickRecordRequestUrl
  ),
  parcelHelpers.export(
    exports,
    "getOracleQuickRecordIndexInMainWorld",
    () => getOracleQuickRecordIndexInMainWorld
  )
