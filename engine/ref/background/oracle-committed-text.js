var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function readOracleCommittedTextInMainWorld(field) {
  let notCommitted = { committed: false };
  try {
    let input = document.getElementById(field.id),
      isVisible = element => element.isConnected
        && !element.closest('[hidden], [inert], [aria-hidden="true"], [aria-disabled="true"], .input-row--invisible, .input-row--invalid')
        && element.checkVisibility({ checkVisibilityCSS: true, checkOpacity: true })
        && element.getBoundingClientRect().width > 0
        && element.getBoundingClientRect().height > 0;
    if (!input
      || !field.value
      || !isVisible(input)
      || input.name !== field.name
      || "TEXTAREA" !== input.tagName && ("INPUT" !== input.tagName || !/^(text|search|url)$/.test(input.type))
      || "combobox" === input.getAttribute("role")
      || input.disabled
      || input.readOnly
      || input.matches(":disabled")
      || "true" === input.getAttribute("aria-invalid")
      || !input.validity.valid
      || !input.checkValidity()
      || input.value !== field.value
      || input.minLength >= 0 && field.value.length < input.minLength
      || input.maxLength >= 0 && field.value.length > input.maxLength
      || 1 !== [...document.querySelectorAll("[id]")].filter(node => node.id === field.id).length)
      return notCommitted;
    let formContainer = input.closest("timeline-form-builder.timeline-form-dialog__content, .profile-item-content--form"),
      region = formContainer?.closest('[role="region"]');
    if (!formContainer
      || !isVisible(formContainer)
      || input.closest("quick-apply-flow-block")
      || !region
      || !/^(?:education|college\s*\/\s*university|experience|employment(?: history)?|work history|work and education history)(?:\s+(?:required|\(optional\)))?$/i.test(region.getAttribute("aria-label")?.trim() || "")
      || formContainer.matches(".profile-item-content--form")
        && input.closest("form-builder")?.parentElement !== formContainer)
      return notCommitted;
    let inputRow = input.closest(".input-row"),
      labels = [...input.labels || []].filter(label => label.closest(".input-row") === inputRow && label.htmlFor === field.id);
    if (!inputRow || 1 !== labels.length || !isVisible(labels[0])) return notCommitted;
    let unwrapObservable = observable => "function" == typeof observable?.peek ? observable.peek() : "function" == typeof observable ? undefined : observable,
      matchingModels = new Set;
    for (let ancestor = input; ancestor && formContainer.contains(ancestor); ancestor = ancestor.parentElement)
      for (let koKey of Object.keys(ancestor).filter(key => key.startsWith("__ko__"))) {
        let koData = Object.getOwnPropertyDescriptor(ancestor, koKey)?.value;
        for (let descriptor of Object.values(Object.getOwnPropertyDescriptors(koData || {}))) {
          let bindingContext = descriptor.value?.context;
          for (let fieldModel of [
            bindingContext?.$data?.element,
            bindingContext?.element,
            bindingContext?.$component?.element,
            bindingContext?.$data
          ])
            if (fieldModel && unwrapObservable(fieldModel.id) === field.id && unwrapObservable(fieldModel.name) === field.name) {
              if (unwrapObservable(fieldModel.value) !== field.value
                || true !== unwrapObservable(fieldModel.isValid)
                || false !== unwrapObservable(fieldModel.isHidden)) return notCommitted;
              matchingModels.add(fieldModel)
            }
        }
      }
    return { committed: 1 === matchingModels.size }
  } catch {
    return notCommitted
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "readOracleCommittedTextInMainWorld",
    () => readOracleCommittedTextInMainWorld
  )
