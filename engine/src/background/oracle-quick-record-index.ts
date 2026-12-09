export function getOracleQuickRecordRequestIdentity(url) {
  try {
    const parsedUrl = new URL(url);
    const pathMatch = /^(\/hcmUI\/CandidateExperience\/[^/]+\/sites\/[^/]+)\/(?:job\/([^/]+)|jobs\/preview\/([^/]+))(?:\/easy-apply(?:\/.*)?|\/?)$/.exec(parsedUrl.pathname);
    if (parsedUrl.protocol !== "https:" || parsedUrl.username || parsedUrl.password || !/\.oraclecloud\.com$/.test(parsedUrl.hostname) || !pathMatch) return null;
    return `${parsedUrl.origin}${pathMatch[1]}/job/${pathMatch[2] || pathMatch[3]}/easy-apply`;
  } catch {
    return null;
  }
}
export function isOracleQuickRecordRequestUrl(url, request) {
  try {
    const parsedUrl = new URL(url);
    const pathMatch = /^\/hcmUI\/CandidateExperience\/[^/]+\/sites\/[^/]+\/(?:job\/[^/]+|jobs\/preview\/[^/]+)\/easy-apply\/section\/(\d+)\/block\/(\d+)\/?$/.exec(parsedUrl.pathname);
    return parsedUrl.protocol === "https:" && !parsedUrl.username && !parsedUrl.password && /\.oraclecloud\.com$/.test(parsedUrl.hostname) && !!pathMatch && Number.isSafeInteger(request.sectionNumber) && request.sectionNumber > 0 && Number.isSafeInteger(request.blockNumber) && request.blockNumber > 0 && Number(pathMatch[1]) === request.sectionNumber && Number(pathMatch[2]) === request.blockNumber && (request.type === "education" || request.type === "employment");
  } catch {
    return false;
  }
}
export function getOracleQuickRecordIndexInMainWorld(request) {
  try {
    const currentUrl = new URL(window.location.href);
    const expectedUrl = new URL(request.expectedUrl);
    const pathMatch = /^\/hcmUI\/CandidateExperience\/[^/]+\/sites\/[^/]+\/(?:job\/[^/]+|jobs\/preview\/[^/]+)\/easy-apply\/section\/(\d+)\/block\/(\d+)\/?$/.exec(currentUrl.pathname);
    if (currentUrl.protocol !== "https:" || currentUrl.username || currentUrl.password || !/\.oraclecloud\.com$/.test(currentUrl.hostname) || !pathMatch || currentUrl.origin !== expectedUrl.origin || currentUrl.pathname !== expectedUrl.pathname || !Number.isSafeInteger(request.sectionNumber) || request.sectionNumber < 1 || !Number.isSafeInteger(request.blockNumber) || request.blockNumber < 1 || Number(pathMatch[1]) !== request.sectionNumber || Number(pathMatch[2]) !== request.blockNumber || request.type !== "education" && request.type !== "employment") return null;
    const quickApplyBlocks = Array.from(document.querySelectorAll("quick-apply-flow-block"));
    if (quickApplyBlocks.length > 64) return null;
    const matchingBlocks = quickApplyBlocks.filter(block => {
      const blockContent = block.querySelector(":scope > .apply-flow-block");
      if (!block.isConnected || !blockContent?.isConnected || blockContent.getAttribute("data-block-number-index") !== String(request.blockNumber)) return false;
      const rect = blockContent.getBoundingClientRect();
      const style = window.getComputedStyle(blockContent);
      return rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0";
    });
    if (matchingBlocks.length !== 1) return null;
    const targetBlock = matchingBlocks[0];
    const titleHeading = targetBlock.querySelector("quick-apply-flow-block-title h2, quick-apply-flow-block-title h3");
    const expectedTitle = request.type === "education" ? "education" : "experience";
    if (titleHeading?.closest("quick-apply-flow-block") !== targetBlock || titleHeading.textContent?.replace(/\s+/g, " ").trim().toLowerCase() !== expectedTitle) return null;
    const matchingContexts = new Set();
    const koKeys = Object.keys(targetBlock).filter(key => key.startsWith("__ko__"));
    if (koKeys.length > 4) return null;
    for (const koKey of koKeys) {
      const koData = Object.getOwnPropertyDescriptor(targetBlock, koKey)?.value;
      if (!koData || typeof koData !== "object") continue;
      const descriptors = Object.values(Object.getOwnPropertyDescriptors(koData));
      if (descriptors.length > 32) return null;
      for (const descriptor of descriptors) {
        const bindingContext = descriptor.value?.context;
        const blockData = bindingContext?.$data;
        const profileItemType = blockData?.profileItemViewModel?.type;
        const expectedProfileItemType = request.type === "education" ? "educations" : "experiences";
        const isProfileItemBlock = blockData?.code === (request.type === "education" ? "ORA_EDUCATION" : "ORA_EXPERIENCE") && (profileItemType === undefined || profileItemType === expectedProfileItemType);
        const isEducationTimelineBlock = request.type === "education" && blockData?.code === "ORA_TIMELINE" && profileItemType === "educations";
        if ((isProfileItemBlock || isEducationTimelineBlock) && String(blockData.sectionNumber) === String(request.sectionNumber) && String(blockData.blockNumber) === String(request.blockNumber)) matchingContexts.add(bindingContext);
      }
    }
    if (matchingContexts.size !== 1) return null;
    const blockViewModel = Array.from(matchingContexts)[0].$data;
    const formsObservable = blockViewModel.profileItemViewModel.forms;
    const forms = typeof formsObservable === "function" ? typeof formsObservable.peek === "function" ? formsObservable.peek() : formsObservable() : formsObservable;
    const currentFormsObservable = blockViewModel.form;
    const currentForms = typeof currentFormsObservable === "function" ? typeof currentFormsObservable.peek === "function" ? currentFormsObservable.peek() : currentFormsObservable() : currentFormsObservable;
    if (!Array.isArray(forms) || forms.length < 1 || forms.length > 32 || !Array.isArray(currentForms) || currentForms.length !== 1) return null;
    const currentFormObservable = currentForms[0];
    const currentForm = typeof currentFormObservable === "function" ? typeof currentFormObservable.peek === "function" ? currentFormObservable.peek() : currentFormObservable() : currentFormObservable;
    if (!currentForm || typeof currentForm !== "object") return null;
    const matchingIndexes = [];
    for (let i = 0; i < forms.length; i++) {
      const formObservable = forms[i];
      const form = typeof formObservable === "function" ? typeof formObservable.peek === "function" ? formObservable.peek() : formObservable() : formObservable;
      if (form === currentForm) matchingIndexes.push(i);
    }
    return matchingIndexes.length === 1 ? {
      index: matchingIndexes[0],
      count: forms.length
    } : null;
  } catch {
    return null;
  }
}
