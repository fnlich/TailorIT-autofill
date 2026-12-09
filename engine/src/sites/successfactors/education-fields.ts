import { getAutofillClientSearchQuestion } from "../../api/autofill-client-search";
import { checkpoint, CancelledError, SkippedError } from "../../fill/methods/cancellation";
import { FIELD_TYPE } from "../../constants/core-enums";
import { isSuccessFactorsInstitutionRule } from "./institution-rule";
import { executionRequest } from "../client-search-execution";
import { ADDITIONAL_DEGREE_PATTERN } from "../../constants/sites/successfactors";
const getSingleText = value => {
  const singleValue = Array.isArray(value) && value.length === 1 ? value[0] : value;
  return typeof singleValue === "string" ? singleValue.trim() : "";
};
const normalizeText = text => text.normalize("NFKC").replace(/[\u2019\u2018]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
export function resolveSuccessFactorsDegree(education, options, labelKey) {
  const stringOptions = options.filter(option => typeof option === "string");
  const degreeAnswer = labelKey !== undefined ? getSingleText(education[labelKey]) : getSingleText(education["Degree/Certificate"]) || getSingleText(education.Degree);
  const rawDegree = getSingleText(education.rawDegree) || degreeAnswer;
  const exactMatches = stringOptions.filter(option => normalizeText(option) === normalizeText(rawDegree));
  if (exactMatches.length === 1) return exactMatches[0];
  const primaryDegree = normalizeText(rawDegree.split(",")[0]);
  if (rawDegree.includes(",") && degreeAnswer && normalizeText(degreeAnswer) === primaryDegree && !/\b(?:dual|double|joint)\b/.test(primaryDegree) && !ADDITIONAL_DEGREE_PATTERN.test(rawDegree.slice(rawDegree.indexOf(",") + 1))) {
    const primaryMatches = stringOptions.filter(option => normalizeText(option) === normalizeText(degreeAnswer));
    if (primaryMatches.length === 1) return primaryMatches[0];
  }
  const doctoralCatalog = ["Associates/Diploma", "Bachelors", "JD", "Masters", "No Final Certificate/Degree", "PHD - Doctoral"];
  const gedCatalog = ["Associates", "Bachelors", "Doctorate", "GED", "High School Diploma", "Masters", "Other", "Trade School"];
  const certificationCatalog = ["Associates", "Bachelors", "Certification", "College Attended Not Completed", "Doctorate", "High School Diploma", "Masters", "N/A", "Other", "Trade School"];
  const matchedCatalog = [doctoralCatalog, gedCatalog, certificationCatalog].find(catalog => catalog.length === stringOptions.length && catalog.every(catalogOption => stringOptions.some(option => normalizeText(option) === normalizeText(catalogOption))));
  if (!matchedCatalog || stringOptions.length !== matchedCatalog.length || new Set(stringOptions.map(normalizeText)).size !== matchedCatalog.length || !matchedCatalog.every(catalogOption => stringOptions.some(option => normalizeText(catalogOption) === normalizeText(option))) || /\b(?:dual|double|joint)\b/.test(primaryDegree)) return;
  const degreeLevels = [{
    pattern: /\bbachelor(?:'s|s)?\b/g,
    start: /^bachelor(?:'s|s)?\b/,
    target: "Bachelors"
  }, {
    pattern: /\bmaster(?:'s|s)?\b/g,
    start: /^master(?:'s|s)?\b/,
    target: "Masters"
  }, {
    pattern: /\b(?:ph\.?d\.?|doctor of philosophy)\b/g,
    start: /^(?:ph\.?d\.?|doctor of philosophy)\b/,
    target: matchedCatalog === doctoralCatalog ? "PHD - Doctoral" : "Doctorate"
  }];
  const levelMatches = degreeLevels.map(level => ({
    level,
    count: [...primaryDegree.matchAll(level.pattern)].length
  }));
  if (levelMatches.reduce((total, levelMatch) => total + levelMatch.count, 0) === 1) return levelMatches.find(levelMatch => levelMatch.count === 1 && levelMatch.level.start.test(primaryDegree))?.level.target;
}
export function normalizeSuccessFactorsNumericGpa(gpa) {
  const gpaText = typeof gpa === "number" ? String(gpa) : getSingleText(gpa);
  const gpaMatch = gpaText.match(/^(\d+(?:\.\d+)?)(?:\s*(?:\/|out\s+of)\s*(\d+(?:\.\d+)?))?$/i);
  if (gpaMatch && Number.isFinite(Number(gpaMatch[1])) && !(gpaMatch[2] && (Number(gpaMatch[2]) <= 0 || Number(gpaMatch[1]) > Number(gpaMatch[2])))) return gpaMatch[1];
}
export async function resolveSuccessFactorsPagedInstitutionOriginal(education, widget) {
  const originalSchool = getSingleText(education.rawSchool) || getSingleText(education["School original answer"]);
  if (!originalSchool) return {
    success: false,
    failureReason: "missing-original-answer"
  };
  try {
    const originalCapture = await widget.captureCandidates(originalSchool);
    checkpoint();
    if (originalCapture.status !== "ready" && originalCapture.status !== "no-results") return {
      success: false,
      failureReason: "search-not-settled"
    };
    const exactCandidates = originalCapture.candidates.filter(candidate => normalizeText(candidate.text) === normalizeText(originalSchool));
    if (exactCandidates.length > 1) return {
      success: false,
      failureReason: "ambiguous-candidates"
    };
    if (exactCandidates.length === 1) {
      const isCommitted = await widget.commitCandidate(exactCandidates[0], originalSchool);
      checkpoint();
      return isCommitted ? {
        success: true,
        selected: exactCandidates[0]
      } : {
        success: false,
        failureReason: "commit-failed"
      };
    }
    if (!widget.fillOtherName) return {
      success: false,
      failureReason: "missing-original-name-field"
    };
    const otherCapture = await widget.captureCandidates("Other");
    checkpoint();
    if (otherCapture.status !== "ready" && otherCapture.status !== "no-results") return {
      success: false,
      failureReason: "search-not-settled"
    };
    const otherCandidates = otherCapture.candidates.filter(candidate => normalizeText(candidate.text) === "other");
    if (otherCandidates.length !== 1) return null;
    const otherCandidate = otherCandidates[0];
    if (!(await widget.commitCandidate(otherCandidate, "Other"))) {
      checkpoint();
      return {
        success: false,
        failureReason: "commit-failed"
      };
    }
    checkpoint();
    const isOtherNameFilled = await widget.fillOtherName(originalSchool);
    checkpoint();
    return isOtherNameFilled ? {
      success: true,
      selected: otherCandidate
    } : {
      success: false,
      failureReason: "original-name-commit-failed"
    };
  } catch (error) {
    if (error instanceof CancelledError || error instanceof SkippedError) throw error;
    checkpoint();
    return {
      success: false,
      failureReason: "widget-failed"
    };
  }
}
function isPlaceholderSchoolOption(text) {
  const normalizedText = normalizeText(text).replace(/^[\s\-\u2013\u2014]+|[\s\-\u2013\u2014]+$/g, "").trim();
  return !normalizedText || /^(?:others?|0thers?)(?:\s*(?:\(\s*(?:(?:please\s+)?specify|not\s+(?:listed|found))\s*\)|[-\u2013\u2014]\s*(?:(?:please\s+)?specify|not\s+(?:listed|found))))?$/.test(normalizedText) || /^(?:not (?:found|listed)|none(?: of the above)?|no selection|n\/a)$/.test(normalizedText) || /^(?:please select(?: (?:a|an|one))?(?: (?:school|college|university|institution))?|select(?: one| (?:(?:a|an) )?(?:school|college|university|institution))?)$/.test(normalizedText);
}
export async function resolveSuccessFactorsUnpairedSchoolCatalog(education, widget) {
  const pagedResult = await resolveSuccessFactorsPagedInstitutionOriginal(education, widget);
  return pagedResult?.failureReason !== "missing-original-name-field" ? pagedResult || {
    success: false,
    failureReason: "no-original-school-choice"
  } : resolveSuccessFactorsInstitution(education, {
    ...widget,
    preferExactOriginal: false,
    captureCandidates: async query => {
      const capture = await widget.captureCandidates(query);
      if (capture.status !== "ready") return capture;
      const realCandidates = capture.candidates.filter(candidate => !isPlaceholderSchoolOption(candidate.text));
      return {
        ...capture,
        candidates: realCandidates,
        status: realCandidates.length ? "ready" : "no-results"
      };
    }
  });
}
export async function resolveSuccessFactorsInstitution(education, widget) {
  const originalSchool = getSingleText(education.rawSchool) || getSingleText(education["School original answer"]);
  if (!originalSchool) return {
    success: false,
    failureReason: "missing-original-answer"
  };
  if (widget.preferExactOriginal) {
    const exactCapture = await widget.captureCandidates(originalSchool);
    checkpoint();
    const exactCandidates = exactCapture.status === "ready" ? exactCapture.candidates.filter(candidate => normalizeText(candidate.text) === normalizeText(originalSchool)) : [];
    if (exactCandidates.length > 1) return {
      success: false,
      failureReason: "ambiguous-candidates"
    };
    if (exactCandidates.length === 1) {
      const isExactCommitted = await widget.commitCandidate(exactCandidates[0], originalSchool);
      checkpoint();
      return isExactCommitted ? {
        success: true,
        selected: exactCandidates[0]
      } : {
        success: false,
        failureReason: "commit-failed"
      };
    }
  }
  const searchRounds = [];
  let sessionId = "";
  let stepRequest: any = {
    source: "successfactors",
    field_type: "school",
    question: getAutofillClientSearchQuestion("school"),
    original_answer: originalSchool
  };
  for (let step = 0; step <= 5; step++) {
    let stepResponse;
    checkpoint();
    try {
      stepResponse = await widget.requestStep(stepRequest);
    } catch {
      checkpoint();
      return {
        success: false,
        failureReason: "transport-error"
      };
    }
    checkpoint();
    if (stepResponse.action === "REQUEST_SEARCH") {
      const searchInput = stepResponse.search_input?.trim();
      const roundId = stepResponse.round_id?.trim();
      const resolveSessionId = stepResponse.resolve_session_id?.trim();
      if (searchRounds.length === 5 || !searchInput || !roundId || !resolveSessionId || sessionId && sessionId !== resolveSessionId || searchRounds.some(round => round.id === roundId || normalizeText(round.query) === normalizeText(searchInput))) return {
        success: false,
        failureReason: "invalid-search-round"
      };
      const capture = await widget.captureCandidates(searchInput);
      checkpoint();
      if (capture.status !== "ready" && capture.status !== "no-results") return {
        success: false,
        failureReason: "search-not-settled"
      };
      const roundCandidates = capture.candidates.slice(0, 25);
      if (new Set(roundCandidates.map(candidate => candidate.candidate_key)).size !== roundCandidates.length) return {
        success: false,
        failureReason: "ambiguous-candidates"
      };
      searchRounds.push({
        id: roundId,
        query: searchInput,
        options: roundCandidates
      });
      sessionId = resolveSessionId;
      stepRequest = executionRequest(sessionId, roundId, {
        ...capture,
        candidates: roundCandidates
      });
      continue;
    }
    if (stepResponse.action === "SELECT_OPTIONS") {
      const selections = searchRounds.flatMap(searchRound => stepResponse.round_id && stepResponse.round_id !== searchRound.id ? [] : searchRound.options.filter(option => stepResponse.selected_values?.length === 1 && option.text === stepResponse.selected_values[0] && (!stepResponse.selected_candidate_key || stepResponse.selected_candidate_key === option.candidate_key)).map(matchedOption => ({
        candidate: matchedOption,
        query: searchRound.query
      })));
      if (selections.length !== 1) return {
        success: false,
        failureReason: "invalid-selection"
      };
      const selection = selections[0];
      const isCommitted = await widget.commitCandidate(selection.candidate, selection.query);
      checkpoint();
      return {
        success: isCommitted,
        ...(isCommitted ? {
          selected: selection.candidate
        } : {
          failureReason: "commit-failed"
        })
      };
    }
    return {
      success: false,
      failureReason: stepResponse.action === "RETURN_EMPTY" ? "return-empty" : "resolver-failed"
    };
  }
  return {
    success: false,
    failureReason: "round-limit"
  };
}
export function createSuccessFactorsEducationConfig(fieldConfig, educationHooks) {
  return Object.fromEntries(Object.keys(fieldConfig).map(fieldType => [fieldType, async (rule, answer, fillContext) => {
    try {
      const refreshedRule = await educationHooks.refreshRule(rule);
      checkpoint();
      if (!refreshedRule) return false;
      Object.assign(rule, refreshedRule);
      if (isSuccessFactorsInstitutionRule(refreshedRule) && refreshedRule.type === FIELD_TYPE.SELECT && refreshedRule.$input?.tagName !== "SELECT") {
        const institutionResult = await educationHooks.resolveInstitution(refreshedRule, answer);
        if (institutionResult.success && institutionResult.selected) answer[refreshedRule.label] = institutionResult.selected.text;
        return institutionResult.success;
      }
      if (/^(?:gpa|grade\s+point\s+average)\s*:?$/i.test(refreshedRule.label.trim()) && refreshedRule.type === FIELD_TYPE.TEXT) {
        const gpaValue = getSingleText(answer[refreshedRule.label]) || answer.gpa;
        if (gpaValue !== undefined && gpaValue !== "") {
          const normalizedGpa = normalizeSuccessFactorsNumericGpa(gpaValue);
          if (normalizedGpa === undefined) return false;
          answer[refreshedRule.label] = normalizedGpa;
        }
      }
      if (/^(?:degree|degree\s*\/\s*certificat(?:e|ion))$/i.test(refreshedRule.label.trim()) && refreshedRule.type === FIELD_TYPE.SELECT) {
        const degree = resolveSuccessFactorsDegree(answer, refreshedRule.options || [], refreshedRule.label);
        if (degree) answer[refreshedRule.label] = degree;else if (!/^degree$/i.test(refreshedRule.label.trim())) return false;
      }
      const fillResult = await fieldConfig[refreshedRule.type]?.(refreshedRule, answer, fillContext);
      if (fillResult === false || !fieldConfig[refreshedRule.type]) return false;
      return !educationHooks.verifyCommit || (await educationHooks.verifyCommit(refreshedRule));
    } catch (error) {
      if (error instanceof CancelledError || error instanceof SkippedError) throw error;
      return false;
    }
  }]));
}
export function isSuccessFactorsEducationComplete(snapshot, expectedRowCount) {
  return !!snapshot && expectedRowCount > 0 && snapshot.rows.length === expectedRowCount && snapshot.rows.every(row => row.fields.length > 0 && row.fields.every(field => field.required !== true || field.status === "filled"));
}
