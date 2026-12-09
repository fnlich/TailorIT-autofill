export function readOracleCommittedDateInMainWorld(field) {
  const notCommitted = {
    committed: false
  };
  try {
    const monthInput = document.getElementById(field.id) as HTMLInputElement;
    const datepickerRow = monthInput?.closest(".input-row.datepicker-row, .input-row.quick-apply-flow-datepicker-row");
    const isVisible = element => element.isConnected && !element.closest('[hidden], [inert], [aria-hidden="true"], .input-row--invisible, .input-row--invalid, [aria-invalid="true"]') && element.checkVisibility({
      checkVisibilityCSS: true,
      checkOpacity: true
    }) && element.getBoundingClientRect().width > 0;
    if (!monthInput || !datepickerRow || !isVisible(datepickerRow) || monthInput.name !== field.name) return notCommitted;
    const rowLabels = [...datepickerRow.querySelectorAll<any>(".input-row__label")].filter(label => label.closest(".input-row") === datepickerRow);
    if (rowLabels.length !== 1 || !rowLabels[0].htmlFor || !isVisible(rowLabels[0])) return notCommitted;
    const labelFor = rowLabels[0].htmlFor;
    const inputs = [...datepickerRow.querySelectorAll("input")];
    if (inputs.length !== 3 || !inputs.every(input => input.name === field.name && isVisible(input) && input.validity.valid && input.getAttribute("role") === "combobox" && input.getAttribute("aria-expanded") !== "true" && [...document.querySelectorAll("[id]")].filter(node => node.id === input.id).length === 1)) return notCommitted;
    const datePartInputs = ["month", "day", "year"].map(datePart => inputs.filter(partInput => partInput.id === `${datePart}-${labelFor}`));
    if (datePartInputs.some(partInputs => partInputs.length !== 1) || datePartInputs[0][0] !== monthInput) return notCommitted;
    const unwrapObservable = observable => typeof observable?.peek === "function" ? observable.peek() : typeof observable === "function" ? undefined : observable;
    const committedDates = [];
    for (const dateInput of inputs) {
      const boundElement = dateInput.closest("[data-bind]");
      const dataBind = boundElement?.getAttribute("data-bind") || "";
      if (!boundElement || !/component:\s*['"]cx-select['"]/.test(dataBind) || !/valueObserver:\s*field\.value/.test(dataBind)) return notCommitted;
      let hasMatchingModel = false;
      for (const koKey of Object.keys(boundElement).filter(key => key.startsWith("__ko__"))) for (const bindingEntry of Object.values(boundElement[koKey] || {})) {
        const fieldModel = bindingEntry?.context?.$data?.element ?? bindingEntry?.context?.element;
        const modelName = unwrapObservable(fieldModel?.name);
        const normalizedName = typeof modelName === "number" && Number.isSafeInteger(modelName) ? String(modelName) : modelName;
        if (!fieldModel || unwrapObservable(fieldModel.id) !== labelFor || normalizedName !== field.name) continue;
        const isoDate = unwrapObservable(fieldModel.value);
        if (typeof isoDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return notCommitted;
        committedDates.push(isoDate);
        hasMatchingModel = true;
      }
      if (!hasMatchingModel) return notCommitted;
    }
    if (new Set(committedDates).size !== 1) return notCommitted;
    const [year, month, day] = committedDates[0].split("-").map(Number);
    const utcDate = new Date(0);
    utcDate.setUTCFullYear(year, month - 1, day);
    utcDate.setUTCHours(0, 0, 0, 0);
    if (utcDate.getUTCFullYear() !== year || utcDate.getUTCMonth() !== month - 1 || utcDate.getUTCDate() !== day) return notCommitted;
    const monthName = utcDate.toLocaleString("en-US", {
      month: "long",
      timeZone: "UTC"
    });
    return {
      committed: datePartInputs[0][0].value === monthName && datePartInputs[1][0].value === String(day) && datePartInputs[2][0].value === String(year)
    };
  } catch {
    return notCommitted;
  }
}
