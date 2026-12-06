var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function readOracleCommittedDateInMainWorld(field) {
  let notCommitted = { committed: false };
  try {
    let monthInput = document.getElementById(field.id),
      datepickerRow = monthInput?.closest(".input-row.datepicker-row, .input-row.quick-apply-flow-datepicker-row"),
      isVisible = element => element.isConnected
        && !element.closest('[hidden], [inert], [aria-hidden="true"], .input-row--invisible, .input-row--invalid, [aria-invalid="true"]')
        && element.checkVisibility({ checkVisibilityCSS: true, checkOpacity: true })
        && element.getBoundingClientRect().width > 0;
    if (!monthInput || !datepickerRow || !isVisible(datepickerRow) || monthInput.name !== field.name) return notCommitted;
    let rowLabels = [...datepickerRow.querySelectorAll(".input-row__label")].filter(label => label.closest(".input-row") === datepickerRow);
    if (1 !== rowLabels.length || !rowLabels[0].htmlFor || !isVisible(rowLabels[0])) return notCommitted;
    let labelFor = rowLabels[0].htmlFor,
      inputs = [...datepickerRow.querySelectorAll("input")];
    if (3 !== inputs.length
      || !inputs.every(input => input.name === field.name
        && isVisible(input)
        && input.validity.valid
        && "combobox" === input.getAttribute("role")
        && "true" !== input.getAttribute("aria-expanded")
        && 1 === [...document.querySelectorAll("[id]")].filter(node => node.id === input.id).length))
      return notCommitted;
    let datePartInputs = ["month", "day", "year"].map(datePart => inputs.filter(partInput => partInput.id === `${datePart}-${labelFor}`));
    if (datePartInputs.some(partInputs => 1 !== partInputs.length) || datePartInputs[0][0] !== monthInput) return notCommitted;
    let unwrapObservable = observable => "function" == typeof observable?.peek ? observable.peek() : "function" == typeof observable ? undefined : observable,
      committedDates = [];
    for (let dateInput of inputs) {
      let boundElement = dateInput.closest("[data-bind]"),
        dataBind = boundElement?.getAttribute("data-bind") || "";
      if (!boundElement
        || !/component:\s*['"]cx-select['"]/.test(dataBind)
        || !/valueObserver:\s*field\.value/.test(dataBind))
        return notCommitted;
      let hasMatchingModel = false;
      for (let koKey of Object.keys(boundElement).filter(key => key.startsWith("__ko__")))
        for (let bindingEntry of Object.values(boundElement[koKey] || {})) {
          let fieldModel = bindingEntry?.context?.$data?.element ?? bindingEntry?.context?.element,
            modelName = unwrapObservable(fieldModel?.name),
            normalizedName = "number" == typeof modelName && Number.isSafeInteger(modelName) ? String(modelName) : modelName;
          if (!fieldModel || unwrapObservable(fieldModel.id) !== labelFor || normalizedName !== field.name) continue;
          let isoDate = unwrapObservable(fieldModel.value);
          if ("string" != typeof isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return notCommitted;
          committedDates.push(isoDate), hasMatchingModel = true
        }
      if (!hasMatchingModel) return notCommitted
    }
    if (1 !== new Set(committedDates).size) return notCommitted;
    let[year, month, day] = committedDates[0].split("-").map(Number),
      utcDate = new Date(0);
    if (utcDate.setUTCFullYear(year, month - 1, day),
      utcDate.setUTCHours(0, 0, 0, 0),
      utcDate.getUTCFullYear() !== year || utcDate.getUTCMonth() !== month - 1 || utcDate.getUTCDate() !== day)
      return notCommitted;
    let monthName = utcDate.toLocaleString("en-US", { month: "long", timeZone: "UTC" });
    return {
      committed: datePartInputs[0][0].value === monthName
        && datePartInputs[1][0].value === String(day)
        && datePartInputs[2][0].value === String(year)
    }
  } catch {
    return notCommitted
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "readOracleCommittedDateInMainWorld",
    () => readOracleCommittedDateInMainWorld
  )
