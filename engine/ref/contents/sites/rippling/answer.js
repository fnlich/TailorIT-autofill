var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "createOperationHandlerFactory",
    () => createOperationHandlerFactory
  ),
  parcelHelpers.export(exports, "getEducationOperations", () => getEducationOperations),
  parcelHelpers.export(exports, "getEmploymentOperations", () => getEmploymentOperations);
var _filler = require("~contents/shared/filler"),
  _answer = require("~contents/methods/answer"),
  _cancellation = require("~contents/methods/cancellation"),
  _dom = require("~core/dom"),
  _enums = require("~core/enums");
function createOperationHandlerFactory(onFilled, onMissed) {
  return function (fillMethod, handlerOptions = { expectArray: false }) {
    return async(rule, record, shouldReport = true) => {
      try {
        let recordValue = (0, _answer.findValueInRecord)(rule.label, record),
          fillValue = handlerOptions.expectArray ? (0, _answer.ensureArray)(recordValue) : recordValue;
        await fillMethod(rule, fillValue),
          shouldReport && onFilled(rule.label)
      } catch (error) {
        _filler.ValueError, shouldReport && onMissed(rule.label)
      }
    }
  }
}
function createSectionOperationsBuilder(sectionType, sectionRule, operationHandlers, onSectionResult) {
  let reporter = (0, _answer.createSectionResultReporter)(sectionType, onSectionResult);
  reporter.setLabel(sectionRule.label);
  let sectionRules = [];
  return (childRules, entryRecord, entryIndex) => (sectionRules[entryIndex] = { ...sectionRule, children: childRules },
    (0, _dom.setSectionResultFocusRules)(sectionType, sectionRules.slice()),
    childRules.map(childRule => async() => {
      let displayValue;
      let row = reporter.ensureRow(entryIndex, entryRecord);
      try {
        let recordValue = (0, _answer.findValueInRecord)(childRule.label, entryRecord);
        displayValue = Array.isArray(recordValue) ? recordValue.join(", ") : recordValue
      } catch {}
      reporter.updateField(row, childRule.label, displayValue, "pending"),
        reporter.emit();
      try {
        let handler = operationHandlers[childRule.type],
          handlerResult = await handler?.(childRule, entryRecord, false);
        reporter.updateField(
          row,
          childRule.label,
          displayValue,
          handler && false !== handlerResult && undefined !== displayValue ? "filled" : "missed"
        ),
          reporter.emit()
      } catch (error) {
        throw reporter.updateField(
          row,
          childRule.label,
          displayValue,
          error instanceof _cancellation.SkippedError ? "skipped" : "missed"
        ),
          reporter.emit(),
          error
      }
    }))
}
function getEducationOperations(rules, educationRecords, operationHandlers, onSectionResult) {
  let operations = [],
    educationRules = rules.filter(rule => rule.type === _enums.FIELD_TYPE.EDUCATION);
  if (0 === educationRules.length) return operations;
  let educationRule = educationRules[0],
    buildEntryOperations = createSectionOperationsBuilder(
      "education",
      educationRule,
      operationHandlers,
      onSectionResult
    ),
    childRules = educationRule.children || [],
    childRulesByIndex = new Map,
    unindexedRules = [];
  for (let childRule of childRules) {
    let input = childRule.$input;
    if (!input) {
      unindexedRules.push(childRule);
      continue
    }
    let inputId = input.id || "",
      inputName = input.name || "",
      indexMatch = (inputId + inputName).match(/\.response\.(\d+)\./)
        || (inputId + inputName).match(/response\.(\d+)\./)
        || (inputId + inputName).match(/\[(\d+)\]/)
        || (inputId + inputName).match(/--(\d+)/)
        || (inputId + inputName).match(/-(\d+)-/);
    if (indexMatch) {
      let parsedIndex = parseInt(indexMatch[1], 10);
      childRulesByIndex.has(parsedIndex) || childRulesByIndex.set(parsedIndex, []),
        childRulesByIndex.get(parsedIndex).push(childRule)
    } else unindexedRules.push(childRule)
  }
  if (1 === educationRecords.length
    && 1 === childRulesByIndex.size
    && childRulesByIndex.has(0)
    && childRulesByIndex.set(0, childRules),
    0 === childRulesByIndex.size && unindexedRules.length > 0) {
    let labelCounts = new Map;
    for (let countedRule of childRules) {
      let ruleLabel = countedRule.label;
      labelCounts.set(ruleLabel, (labelCounts.get(ruleLabel) || 0) + 1)
    }
    let maxLabelCount = Math.max(...Array.from(labelCounts.values()), 1),
      fieldsPerEntry = Math.ceil(childRules.length / maxLabelCount);
    for (let entryIndex = 0; entryIndex < educationRecords.length; entryIndex++) {
      let sliceStart = entryIndex * fieldsPerEntry,
        sliceEnd = Math.min(sliceStart + fieldsPerEntry, childRules.length),
        entryRules = childRules.slice(sliceStart, sliceEnd),
        entryRecord = educationRecords[entryIndex];
      entryRecord && entryRules.length > 0 && operations.push(...buildEntryOperations(entryRules, entryRecord, entryIndex))
    }
  } else if (Array.from(childRulesByIndex.keys()).sort((indexA, indexB) => indexA - indexB),
    1 === childRulesByIndex.size && educationRecords.length > 1) {
    let entryCount = educationRecords.length,
      rulesPerEntry = Math.floor(childRules.length / entryCount);
    for (let recordIndex = 0; recordIndex < educationRecords.length; recordIndex++) {
      let record = educationRecords[recordIndex];
      if (!record) continue;
      let matchedRules = [],
        applicationForm = document.querySelector("form#job-application-form");
      if (applicationForm) {
        let headings = Array.from(document.querySelectorAll("h3")),
          educationHeading = headings.find(heading => heading.textContent?.trim() === "Education"),
          addEducationButton = Array.from(document.querySelectorAll("button"))
            .find(button => {
              let buttonText = button.textContent?.trim() || "",
                ariaLabel = button.getAttribute("aria-label") || "";
              return buttonText.includes("Add More Education History") || ariaLabel.includes("Add More Education History")
            });
        if (educationHeading && addEducationButton) {
          let formControls = Array.from(applicationForm.querySelectorAll("input, textarea, select"));
          for (let control of formControls) {
            let headingPosition = educationHeading.compareDocumentPosition(control),
              isAfterHeading = (headingPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0,
              buttonPosition = control.compareDocumentPosition(addEducationButton),
              isBeforeButton = (buttonPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
            if (isAfterHeading && isBeforeButton) {
              let controlId = control.id || "",
                controlName = control.name || "",
                controlIndexMatch = (controlId + controlName).match(/\.response\.(\d+)\./)
                  || (controlId + controlName).match(/response\.(\d+)\./)
                  || (controlId + controlName).match(/\[(\d+)\]/)
                  || (controlId + controlName).match(/--(\d+)/)
                  || (controlId + controlName).match(/-(\d+)-/);
              if (controlIndexMatch) {
                let controlIndex = parseInt(controlIndexMatch[1], 10);
                if (controlIndex === recordIndex) {
                  let controlLabel = control.getAttribute("aria-labelledby") && document.getElementById(control.getAttribute("aria-labelledby") || "")
                    || control.id && document.querySelector(`label[for="${control.id}"]`)
                    || control.closest("label");
                  if (controlLabel) {
                    let labelText = (controlLabel.textContent || "").trim().replace(/\s*\(required\)\s*/gi, "").trim(),
                      matchingRule = childRules.find(candidateRule => candidateRule.label === labelText);
                    if (matchingRule) {
                      let boundRule = { ...matchingRule, $input: control, $label: controlLabel };
                      matchedRules.push(boundRule)
                    }
                  }
                }
              }
            }
          }
        }
      }
      if (0 === matchedRules.length) {
        let fallbackStart = recordIndex * rulesPerEntry,
          fallbackEnd = recordIndex === educationRecords.length - 1 ? childRules.length : fallbackStart + rulesPerEntry;
        matchedRules.push(...childRules.slice(fallbackStart, fallbackEnd))
      }
      matchedRules.length > 0 && operations.push(...buildEntryOperations(matchedRules, record, recordIndex))
    }
  } else
    for (let groupIndex = 0; groupIndex < educationRecords.length; groupIndex++) {
      let groupRecord = educationRecords[groupIndex],
        groupRules = childRulesByIndex.get(groupIndex) || [];
      groupRecord && groupRules.length > 0 && operations.push(...buildEntryOperations(groupRules, groupRecord, groupIndex))
    }
  return operations
}
function getEmploymentOperations(rules, employmentRecords, operationHandlers, onSectionResult) {
  let operations = [],
    employmentRules = rules.filter(rule => rule.type === _enums.FIELD_TYPE.EMPLOYMENT);
  if (0 === employmentRules.length) return operations;
  let employmentRule = employmentRules[0],
    buildEntryOperations = createSectionOperationsBuilder(
      "employment",
      employmentRule,
      operationHandlers,
      onSectionResult
    ),
    childRules = employmentRule.children || [],
    childRulesByIndex = new Map,
    unindexedRules = [];
  for (let childRule of childRules) {
    let input = childRule.$input;
    if (!input) {
      unindexedRules.push(childRule);
      continue
    }
    let inputId = input.id || "",
      inputName = input.name || "",
      indexMatch = (inputId + inputName).match(/\.response\.(\d+)\./)
        || (inputId + inputName).match(/response\.(\d+)\./)
        || (inputId + inputName).match(/\[(\d+)\]/)
        || (inputId + inputName).match(/--(\d+)/)
        || (inputId + inputName).match(/-(\d+)-/);
    if (indexMatch) {
      let parsedIndex = parseInt(indexMatch[1], 10);
      childRulesByIndex.has(parsedIndex) || childRulesByIndex.set(parsedIndex, []),
        childRulesByIndex.get(parsedIndex).push(childRule)
    } else unindexedRules.push(childRule)
  }
  if (1 === employmentRecords.length
    && 1 === childRulesByIndex.size
    && childRulesByIndex.has(0)
    && childRulesByIndex.set(0, childRules),
    0 === childRulesByIndex.size && unindexedRules.length > 0) {
    let labelCounts = new Map;
    for (let countedRule of childRules) {
      let ruleLabel = countedRule.label;
      labelCounts.set(ruleLabel, (labelCounts.get(ruleLabel) || 0) + 1)
    }
    let maxLabelCount = Math.max(...Array.from(labelCounts.values()), 1),
      fieldsPerEntry = Math.ceil(childRules.length / maxLabelCount);
    for (let entryIndex = 0; entryIndex < employmentRecords.length; entryIndex++) {
      let sliceStart = entryIndex * fieldsPerEntry,
        sliceEnd = Math.min(sliceStart + fieldsPerEntry, childRules.length),
        entryRules = childRules.slice(sliceStart, sliceEnd),
        entryRecord = employmentRecords[entryIndex];
      entryRecord && entryRules.length > 0 && operations.push(...buildEntryOperations(entryRules, entryRecord, entryIndex))
    }
  } else if (Array.from(childRulesByIndex.keys()).sort((indexA, indexB) => indexA - indexB),
    1 === childRulesByIndex.size && employmentRecords.length > 1) {
    let entryCount = employmentRecords.length,
      rulesPerEntry = Math.floor(childRules.length / entryCount);
    for (let recordIndex = 0; recordIndex < employmentRecords.length; recordIndex++) {
      let record = employmentRecords[recordIndex];
      if (!record) continue;
      let matchedRules = [],
        applicationForm = document.querySelector("form#job-application-form");
      if (applicationForm) {
        let headings = Array.from(document.querySelectorAll("h3")),
          employmentHeading = headings.find(heading => heading.textContent?.trim() === "Employment History"),
          addPositionButton = Array.from(document.querySelectorAll("button"))
            .find(button => {
              let buttonText = button.textContent?.trim() || "",
                ariaLabel = button.getAttribute("aria-label") || "";
              return buttonText.includes("Add Another Position") || ariaLabel.includes("Add Another Position")
            });
        if (employmentHeading && addPositionButton) {
          let formControls = Array.from(applicationForm.querySelectorAll("input, textarea, select"));
          for (let control of formControls) {
            let headingPosition = employmentHeading.compareDocumentPosition(control),
              isAfterHeading = (headingPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0,
              buttonPosition = control.compareDocumentPosition(addPositionButton),
              isBeforeButton = (buttonPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
            if (isAfterHeading && isBeforeButton) {
              let controlId = control.id || "",
                controlName = control.name || "",
                controlIndexMatch = (controlId + controlName).match(/\.response\.(\d+)\./)
                  || (controlId + controlName).match(/response\.(\d+)\./)
                  || (controlId + controlName).match(/\[(\d+)\]/)
                  || (controlId + controlName).match(/--(\d+)/)
                  || (controlId + controlName).match(/-(\d+)-/);
              if (controlIndexMatch) {
                let controlIndex = parseInt(controlIndexMatch[1], 10);
                if (controlIndex === recordIndex) {
                  let controlLabel = control.getAttribute("aria-labelledby") && document.getElementById(control.getAttribute("aria-labelledby") || "")
                    || control.id && document.querySelector(`label[for="${control.id}"]`)
                    || control.closest("label");
                  if (controlLabel) {
                    let labelText = (controlLabel.textContent || "").trim().replace(/\s*\(required\)\s*/gi, "").trim(),
                      matchingRule = childRules.find(candidateRule => candidateRule.label === labelText);
                    if (matchingRule) {
                      let boundRule = { ...matchingRule, $input: control, $label: controlLabel };
                      matchedRules.push(boundRule)
                    }
                  }
                }
              }
            }
          }
        }
      }
      if (0 === matchedRules.length) {
        let fallbackStart = recordIndex * rulesPerEntry,
          fallbackEnd = recordIndex === employmentRecords.length - 1 ? childRules.length : fallbackStart + rulesPerEntry,
          fallbackRules = childRules.slice(fallbackStart, fallbackEnd),
          fallbackForm = document.querySelector("form#job-application-form");
        if (fallbackForm) {
          let fallbackHeadings = Array.from(document.querySelectorAll("h3")),
            fallbackHeading = fallbackHeadings.find(heading => heading.textContent?.trim() === "Employment History"),
            fallbackAddButton = Array.from(document.querySelectorAll("button"))
              .find(button => {
                let buttonText = button.textContent?.trim() || "",
                  ariaLabel = button.getAttribute("aria-label") || "";
                return buttonText.includes("Add Another Position") || ariaLabel.includes("Add Another Position")
              });
          if (fallbackHeading && fallbackAddButton) {
            let fallbackControls = Array.from(fallbackForm.querySelectorAll("input, textarea, select"));
            for (let fallbackRule of fallbackRules) {
              let targetLabel = fallbackRule.label,
                matchedControl = null,
                occurrenceCount = 0;
              for (let candidateControl of fallbackControls) {
                let candidateHeadingPosition = fallbackHeading.compareDocumentPosition(candidateControl),
                  isCandidateAfterHeading = (candidateHeadingPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0,
                  candidateButtonPosition = candidateControl.compareDocumentPosition(fallbackAddButton),
                  isCandidateBeforeButton = (candidateButtonPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
                if (isCandidateAfterHeading && isCandidateBeforeButton) {
                  let candidateLabel = candidateControl.getAttribute("aria-labelledby")
                      && document.getElementById(candidateControl.getAttribute("aria-labelledby") || "")
                    || candidateControl.id && document.querySelector(`label[for="${candidateControl.id}"]`)
                    || candidateControl.closest("label");
                  if (candidateLabel) {
                    let candidateLabelText = (candidateLabel.textContent || "").trim().replace(/\s*\(required\)\s*/gi, "").trim();
                    if (candidateLabelText === targetLabel && ++occurrenceCount === recordIndex + 1) {
                      matchedControl = candidateControl;
                      break
                    }
                  }
                }
              }
              if (matchedControl) {
                let matchedLabel = matchedControl.getAttribute("aria-labelledby")
                      && document.getElementById(matchedControl.getAttribute("aria-labelledby") || "")
                    || matchedControl.id && document.querySelector(`label[for="${matchedControl.id}"]`)
                    || matchedControl.closest("label"),
                  reboundRule = { ...fallbackRule, $input: matchedControl, $label: matchedLabel };
                matchedRules.push(reboundRule)
              } else matchedRules.push(fallbackRule)
            }
          } else matchedRules.push(...fallbackRules)
        } else matchedRules.push(...fallbackRules)
      }
      matchedRules.length > 0 && operations.push(...buildEntryOperations(matchedRules, record, recordIndex))
    }
  } else
    for (let groupIndex = 0; groupIndex < employmentRecords.length; groupIndex++) {
      let groupRecord = employmentRecords[groupIndex],
        groupRules = childRulesByIndex.get(groupIndex) || [];
      groupRecord && groupRules.length > 0 && operations.push(...buildEntryOperations(groupRules, groupRecord, groupIndex))
    }
  return operations
}
