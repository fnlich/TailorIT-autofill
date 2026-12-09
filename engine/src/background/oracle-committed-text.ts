export function readOracleCommittedTextInMainWorld(field) {
  const notCommitted = {
    committed: false
  };
  try {
    const input = document.getElementById(field.id) as HTMLInputElement;
    const isVisible = element => element.isConnected && !element.closest('[hidden], [inert], [aria-hidden="true"], [aria-disabled="true"], .input-row--invisible, .input-row--invalid') && element.checkVisibility({
      checkVisibilityCSS: true,
      checkOpacity: true
    }) && element.getBoundingClientRect().width > 0 && element.getBoundingClientRect().height > 0;
    if (!input || !field.value || !isVisible(input) || input.name !== field.name || input.tagName !== "TEXTAREA" && (input.tagName !== "INPUT" || !/^(text|search|url)$/.test(input.type)) || input.getAttribute("role") === "combobox" || input.disabled || input.readOnly || input.matches(":disabled") || input.getAttribute("aria-invalid") === "true" || !input.validity.valid || !input.checkValidity() || input.value !== field.value || input.minLength >= 0 && field.value.length < input.minLength || input.maxLength >= 0 && field.value.length > input.maxLength || [...document.querySelectorAll("[id]")].filter(node => node.id === field.id).length !== 1) return notCommitted;
    const formContainer = input.closest("timeline-form-builder.timeline-form-dialog__content, .profile-item-content--form");
    const region = formContainer?.closest('[role="region"]');
    if (!formContainer || !isVisible(formContainer) || input.closest("quick-apply-flow-block") || !region || !/^(?:education|college\s*\/\s*university|experience|employment(?: history)?|work history|work and education history)(?:\s+(?:required|\(optional\)))?$/i.test(region.getAttribute("aria-label")?.trim() || "") || formContainer.matches(".profile-item-content--form") && input.closest("form-builder")?.parentElement !== formContainer) return notCommitted;
    const inputRow = input.closest(".input-row");
    const labels = [...(input.labels || [])].filter(label => label.closest(".input-row") === inputRow && label.htmlFor === field.id);
    if (!inputRow || labels.length !== 1 || !isVisible(labels[0])) return notCommitted;
    const unwrapObservable = observable => typeof observable?.peek === "function" ? observable.peek() : typeof observable === "function" ? undefined : observable;
    const matchingModels = new Set();
    for (let ancestor: any = input; ancestor && formContainer.contains(ancestor); ancestor = ancestor.parentElement) for (const koKey of Object.keys(ancestor).filter(key => key.startsWith("__ko__"))) {
      const koData = Object.getOwnPropertyDescriptor(ancestor, koKey)?.value;
      for (const descriptor of Object.values(Object.getOwnPropertyDescriptors(koData || {}))) {
        const bindingContext = descriptor.value?.context;
        for (const fieldModel of [bindingContext?.$data?.element, bindingContext?.element, bindingContext?.$component?.element, bindingContext?.$data]) if (fieldModel && unwrapObservable(fieldModel.id) === field.id && unwrapObservable(fieldModel.name) === field.name) {
          if (unwrapObservable(fieldModel.value) !== field.value || unwrapObservable(fieldModel.isValid) !== true || unwrapObservable(fieldModel.isHidden) !== false) return notCommitted;
          matchingModels.add(fieldModel);
        }
      }
    }
    return {
      committed: matchingModels.size === 1
    };
  } catch {
    return notCommitted;
  }
}
