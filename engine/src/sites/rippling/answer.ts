import { ValueError } from "../../fill/shared/filler";
import { findValueInRecord, ensureArray, createSectionResultReporter } from "../../fill/methods/answer";
import { SkippedError } from "../../fill/methods/cancellation";
import { setSectionResultFocusRules } from "../../core/dom";
import { FIELD_TYPE } from "../../constants/core-enums";
export function createOperationHandlerFactory(onFilled, onMissed) {
  return function (fillMethod, handlerOptions = {
    expectArray: false
  }) {
    return async (rule, record, shouldReport = true) => {
      try {
        const recordValue = findValueInRecord(rule.label, record);
        const fillValue = handlerOptions.expectArray ? ensureArray(recordValue) : recordValue;
        await fillMethod(rule, fillValue);
        if (shouldReport) onFilled(rule.label);
      } catch (error) {
        ValueError;
        if (shouldReport) onMissed(rule.label);
      }
    };
  };
}
function createSectionOperationsBuilder(sectionType, sectionRule, operationHandlers, onSectionResult) {
  const reporter = createSectionResultReporter(sectionType, onSectionResult);
  reporter.setLabel(sectionRule.label);
  const sectionRules = [];
  return (childRules, entryRecord, entryIndex) => {
    sectionRules[entryIndex] = {
      ...sectionRule,
      children: childRules
    };
    setSectionResultFocusRules(sectionType, sectionRules.slice());
    return childRules.map(childRule => async () => {
      let displayValue;
      const row = reporter.ensureRow(entryIndex, entryRecord);
      try {
        const recordValue = findValueInRecord(childRule.label, entryRecord);
        displayValue = Array.isArray(recordValue) ? recordValue.join(", ") : recordValue;
      } catch {}
      reporter.updateField(row, childRule.label, displayValue, "pending");
      reporter.emit();
      try {
        const handler = operationHandlers[childRule.type];
        const handlerResult = await handler?.(childRule, entryRecord, false);
        reporter.updateField(row, childRule.label, displayValue, handler && handlerResult !== false && displayValue !== undefined ? "filled" : "missed");
        reporter.emit();
      } catch (error) {
        reporter.updateField(row, childRule.label, displayValue, error instanceof SkippedError ? "skipped" : "missed");
        reporter.emit();
        throw error;
      }
    });
  };
}
export function getEducationOperations(rules, educationRecords, operationHandlers, onSectionResult) {
  const operations = [];
  const educationRules = rules.filter(rule => rule.type === FIELD_TYPE.EDUCATION);
  if (educationRules.length === 0) return operations;
  const educationRule = educationRules[0];
  const buildEntryOperations = createSectionOperationsBuilder("education", educationRule, operationHandlers, onSectionResult);
  const childRules = educationRule.children || [];
  const childRulesByIndex = new Map();
  const unindexedRules = [];
  for (const childRule of childRules) {
    const input = childRule.$input;
    if (!input) {
      unindexedRules.push(childRule);
      continue;
    }
    const inputId = input.id || "";
    const inputName = input.name || "";
    const indexMatch = (inputId + inputName).match(/\.response\.(\d+)\./) || (inputId + inputName).match(/response\.(\d+)\./) || (inputId + inputName).match(/\[(\d+)\]/) || (inputId + inputName).match(/--(\d+)/) || (inputId + inputName).match(/-(\d+)-/);
    if (indexMatch) {
      const parsedIndex = parseInt(indexMatch[1], 10);
      if (!childRulesByIndex.has(parsedIndex)) childRulesByIndex.set(parsedIndex, []);
      childRulesByIndex.get(parsedIndex).push(childRule);
    } else unindexedRules.push(childRule);
  }
  if (educationRecords.length === 1 && childRulesByIndex.size === 1 && childRulesByIndex.has(0)) childRulesByIndex.set(0, childRules);
  if (childRulesByIndex.size === 0 && unindexedRules.length > 0) {
    const labelCounts = new Map();
    for (const countedRule of childRules) {
      const ruleLabel = countedRule.label;
      labelCounts.set(ruleLabel, (labelCounts.get(ruleLabel) || 0) + 1);
    }
    const maxLabelCount = Math.max(...Array.from(labelCounts.values()), 1);
    const fieldsPerEntry = Math.ceil(childRules.length / maxLabelCount);
    for (let entryIndex = 0; entryIndex < educationRecords.length; entryIndex++) {
      const sliceStart = entryIndex * fieldsPerEntry;
      const sliceEnd = Math.min(sliceStart + fieldsPerEntry, childRules.length);
      const entryRules = childRules.slice(sliceStart, sliceEnd);
      const entryRecord = educationRecords[entryIndex];
      if (entryRecord && entryRules.length > 0) operations.push(...buildEntryOperations(entryRules, entryRecord, entryIndex));
    }
  } else {
    Array.from(childRulesByIndex.keys()).sort((indexA, indexB) => indexA - indexB);
    if (childRulesByIndex.size === 1 && educationRecords.length > 1) {
      const entryCount = educationRecords.length;
      const rulesPerEntry = Math.floor(childRules.length / entryCount);
      for (let recordIndex = 0; recordIndex < educationRecords.length; recordIndex++) {
        const record = educationRecords[recordIndex];
        if (!record) continue;
        const matchedRules = [];
        const applicationForm = document.querySelector("form#job-application-form");
        if (applicationForm) {
          const headings = Array.from(document.querySelectorAll("h3"));
          const educationHeading = headings.find(heading => heading.textContent?.trim() === "Education");
          const addEducationButton = Array.from(document.querySelectorAll("button")).find(button => {
            const buttonText = button.textContent?.trim() || "";
            const ariaLabel = button.getAttribute("aria-label") || "";
            return buttonText.includes("Add More Education History") || ariaLabel.includes("Add More Education History");
          });
          if (educationHeading && addEducationButton) {
            const formControls = Array.from(applicationForm.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select"));
            for (const control of formControls) {
              const headingPosition = educationHeading.compareDocumentPosition(control);
              const isAfterHeading = (headingPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
              const buttonPosition = control.compareDocumentPosition(addEducationButton);
              const isBeforeButton = (buttonPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
              if (isAfterHeading && isBeforeButton) {
                const controlId = control.id || "";
                const controlName = control.name || "";
                const controlIndexMatch = (controlId + controlName).match(/\.response\.(\d+)\./) || (controlId + controlName).match(/response\.(\d+)\./) || (controlId + controlName).match(/\[(\d+)\]/) || (controlId + controlName).match(/--(\d+)/) || (controlId + controlName).match(/-(\d+)-/);
                if (controlIndexMatch) {
                  const controlIndex = parseInt(controlIndexMatch[1], 10);
                  if (controlIndex === recordIndex) {
                    const controlLabel = control.getAttribute("aria-labelledby") && document.getElementById(control.getAttribute("aria-labelledby") || "") || control.id && document.querySelector(`label[for="${control.id}"]`) || control.closest("label");
                    if (controlLabel) {
                      const labelText = (controlLabel.textContent || "").trim().replace(/\s*\(required\)\s*/gi, "").trim();
                      const matchingRule = childRules.find(candidateRule => candidateRule.label === labelText);
                      if (matchingRule) {
                        const boundRule = {
                          ...matchingRule,
                          $input: control,
                          $label: controlLabel
                        };
                        matchedRules.push(boundRule);
                      }
                    }
                  }
                }
              }
            }
          }
        }
        if (matchedRules.length === 0) {
          const fallbackStart = recordIndex * rulesPerEntry;
          const fallbackEnd = recordIndex === educationRecords.length - 1 ? childRules.length : fallbackStart + rulesPerEntry;
          matchedRules.push(...childRules.slice(fallbackStart, fallbackEnd));
        }
        if (matchedRules.length > 0) operations.push(...buildEntryOperations(matchedRules, record, recordIndex));
      }
    } else for (let groupIndex = 0; groupIndex < educationRecords.length; groupIndex++) {
      const groupRecord = educationRecords[groupIndex];
      const groupRules = childRulesByIndex.get(groupIndex) || [];
      if (groupRecord && groupRules.length > 0) operations.push(...buildEntryOperations(groupRules, groupRecord, groupIndex));
    }
  }
  return operations;
}
export function getEmploymentOperations(rules, employmentRecords, operationHandlers, onSectionResult) {
  const operations = [];
  const employmentRules = rules.filter(rule => rule.type === FIELD_TYPE.EMPLOYMENT);
  if (employmentRules.length === 0) return operations;
  const employmentRule = employmentRules[0];
  const buildEntryOperations = createSectionOperationsBuilder("employment", employmentRule, operationHandlers, onSectionResult);
  const childRules = employmentRule.children || [];
  const childRulesByIndex = new Map();
  const unindexedRules = [];
  for (const childRule of childRules) {
    const input = childRule.$input;
    if (!input) {
      unindexedRules.push(childRule);
      continue;
    }
    const inputId = input.id || "";
    const inputName = input.name || "";
    const indexMatch = (inputId + inputName).match(/\.response\.(\d+)\./) || (inputId + inputName).match(/response\.(\d+)\./) || (inputId + inputName).match(/\[(\d+)\]/) || (inputId + inputName).match(/--(\d+)/) || (inputId + inputName).match(/-(\d+)-/);
    if (indexMatch) {
      const parsedIndex = parseInt(indexMatch[1], 10);
      if (!childRulesByIndex.has(parsedIndex)) childRulesByIndex.set(parsedIndex, []);
      childRulesByIndex.get(parsedIndex).push(childRule);
    } else unindexedRules.push(childRule);
  }
  if (employmentRecords.length === 1 && childRulesByIndex.size === 1 && childRulesByIndex.has(0)) childRulesByIndex.set(0, childRules);
  if (childRulesByIndex.size === 0 && unindexedRules.length > 0) {
    const labelCounts = new Map();
    for (const countedRule of childRules) {
      const ruleLabel = countedRule.label;
      labelCounts.set(ruleLabel, (labelCounts.get(ruleLabel) || 0) + 1);
    }
    const maxLabelCount = Math.max(...Array.from(labelCounts.values()), 1);
    const fieldsPerEntry = Math.ceil(childRules.length / maxLabelCount);
    for (let entryIndex = 0; entryIndex < employmentRecords.length; entryIndex++) {
      const sliceStart = entryIndex * fieldsPerEntry;
      const sliceEnd = Math.min(sliceStart + fieldsPerEntry, childRules.length);
      const entryRules = childRules.slice(sliceStart, sliceEnd);
      const entryRecord = employmentRecords[entryIndex];
      if (entryRecord && entryRules.length > 0) operations.push(...buildEntryOperations(entryRules, entryRecord, entryIndex));
    }
  } else {
    Array.from(childRulesByIndex.keys()).sort((indexA, indexB) => indexA - indexB);
    if (childRulesByIndex.size === 1 && employmentRecords.length > 1) {
      const entryCount = employmentRecords.length;
      const rulesPerEntry = Math.floor(childRules.length / entryCount);
      for (let recordIndex = 0; recordIndex < employmentRecords.length; recordIndex++) {
        const record = employmentRecords[recordIndex];
        if (!record) continue;
        const matchedRules = [];
        const applicationForm = document.querySelector("form#job-application-form");
        if (applicationForm) {
          const headings = Array.from(document.querySelectorAll("h3"));
          const employmentHeading = headings.find(heading => heading.textContent?.trim() === "Employment History");
          const addPositionButton = Array.from(document.querySelectorAll("button")).find(button => {
            const buttonText = button.textContent?.trim() || "";
            const ariaLabel = button.getAttribute("aria-label") || "";
            return buttonText.includes("Add Another Position") || ariaLabel.includes("Add Another Position");
          });
          if (employmentHeading && addPositionButton) {
            const formControls = Array.from(applicationForm.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select"));
            for (const control of formControls) {
              const headingPosition = employmentHeading.compareDocumentPosition(control);
              const isAfterHeading = (headingPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
              const buttonPosition = control.compareDocumentPosition(addPositionButton);
              const isBeforeButton = (buttonPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
              if (isAfterHeading && isBeforeButton) {
                const controlId = control.id || "";
                const controlName = control.name || "";
                const controlIndexMatch = (controlId + controlName).match(/\.response\.(\d+)\./) || (controlId + controlName).match(/response\.(\d+)\./) || (controlId + controlName).match(/\[(\d+)\]/) || (controlId + controlName).match(/--(\d+)/) || (controlId + controlName).match(/-(\d+)-/);
                if (controlIndexMatch) {
                  const controlIndex = parseInt(controlIndexMatch[1], 10);
                  if (controlIndex === recordIndex) {
                    const controlLabel = control.getAttribute("aria-labelledby") && document.getElementById(control.getAttribute("aria-labelledby") || "") || control.id && document.querySelector(`label[for="${control.id}"]`) || control.closest("label");
                    if (controlLabel) {
                      const labelText = (controlLabel.textContent || "").trim().replace(/\s*\(required\)\s*/gi, "").trim();
                      const matchingRule = childRules.find(candidateRule => candidateRule.label === labelText);
                      if (matchingRule) {
                        const boundRule = {
                          ...matchingRule,
                          $input: control,
                          $label: controlLabel
                        };
                        matchedRules.push(boundRule);
                      }
                    }
                  }
                }
              }
            }
          }
        }
        if (matchedRules.length === 0) {
          const fallbackStart = recordIndex * rulesPerEntry;
          const fallbackEnd = recordIndex === employmentRecords.length - 1 ? childRules.length : fallbackStart + rulesPerEntry;
          const fallbackRules = childRules.slice(fallbackStart, fallbackEnd);
          const fallbackForm = document.querySelector("form#job-application-form");
          if (fallbackForm) {
            const fallbackHeadings = Array.from(document.querySelectorAll("h3"));
            const fallbackHeading = fallbackHeadings.find(heading => heading.textContent?.trim() === "Employment History");
            const fallbackAddButton = Array.from(document.querySelectorAll("button")).find(button => {
              const buttonText = button.textContent?.trim() || "";
              const ariaLabel = button.getAttribute("aria-label") || "";
              return buttonText.includes("Add Another Position") || ariaLabel.includes("Add Another Position");
            });
            if (fallbackHeading && fallbackAddButton) {
              const fallbackControls = Array.from(fallbackForm.querySelectorAll("input, textarea, select"));
              for (const fallbackRule of fallbackRules) {
                const targetLabel = fallbackRule.label;
                let matchedControl = null;
                let occurrenceCount = 0;
                for (const candidateControl of fallbackControls) {
                  const candidateHeadingPosition = fallbackHeading.compareDocumentPosition(candidateControl);
                  const isCandidateAfterHeading = (candidateHeadingPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
                  const candidateButtonPosition = candidateControl.compareDocumentPosition(fallbackAddButton);
                  const isCandidateBeforeButton = (candidateButtonPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
                  if (isCandidateAfterHeading && isCandidateBeforeButton) {
                    const candidateLabel = candidateControl.getAttribute("aria-labelledby") && document.getElementById(candidateControl.getAttribute("aria-labelledby") || "") || candidateControl.id && document.querySelector(`label[for="${candidateControl.id}"]`) || candidateControl.closest("label");
                    if (candidateLabel) {
                      const candidateLabelText = (candidateLabel.textContent || "").trim().replace(/\s*\(required\)\s*/gi, "").trim();
                      if (candidateLabelText === targetLabel && ++occurrenceCount === recordIndex + 1) {
                        matchedControl = candidateControl;
                        break;
                      }
                    }
                  }
                }
                if (matchedControl) {
                  const matchedLabel = matchedControl.getAttribute("aria-labelledby") && document.getElementById(matchedControl.getAttribute("aria-labelledby") || "") || matchedControl.id && document.querySelector(`label[for="${matchedControl.id}"]`) || matchedControl.closest("label");
                  const reboundRule = {
                    ...fallbackRule,
                    $input: matchedControl,
                    $label: matchedLabel
                  };
                  matchedRules.push(reboundRule);
                } else matchedRules.push(fallbackRule);
              }
            } else matchedRules.push(...fallbackRules);
          } else matchedRules.push(...fallbackRules);
        }
        if (matchedRules.length > 0) operations.push(...buildEntryOperations(matchedRules, record, recordIndex));
      }
    } else for (let groupIndex = 0; groupIndex < employmentRecords.length; groupIndex++) {
      const groupRecord = employmentRecords[groupIndex];
      const groupRules = childRulesByIndex.get(groupIndex) || [];
      if (groupRecord && groupRules.length > 0) operations.push(...buildEntryOperations(groupRules, groupRecord, groupIndex));
    }
  }
  return operations;
}
