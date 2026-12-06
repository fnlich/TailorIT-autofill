var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "resolveSuccessFactorsDegree",
    () => resolveSuccessFactorsDegree
  ),
  parcelHelpers.export(
    exports,
    "normalizeSuccessFactorsNumericGpa",
    () => normalizeSuccessFactorsNumericGpa
  ),
  parcelHelpers.export(
    exports,
    "resolveSuccessFactorsPagedInstitutionOriginal",
    () => resolveSuccessFactorsPagedInstitutionOriginal
  ),
  parcelHelpers.export(
    exports,
    "resolveSuccessFactorsUnpairedSchoolCatalog",
    () => resolveSuccessFactorsUnpairedSchoolCatalog
  ),
  parcelHelpers.export(
    exports,
    "resolveSuccessFactorsInstitution",
    () => resolveSuccessFactorsInstitution
  ),
  parcelHelpers.export(
    exports,
    "createSuccessFactorsEducationConfig",
    () => createSuccessFactorsEducationConfig
  ),
  parcelHelpers.export(
    exports,
    "isSuccessFactorsEducationComplete",
    () => isSuccessFactorsEducationComplete
  );
var _autofillClientSearch = require("~api/autofill-client-search"),
  _cancellation = require("~contents/methods/cancellation"),
  _enums = require("~core/enums"),
  _institutionRule = require("./institution-rule"),
  _clientSearchExecution = require("../client-search-execution");
let getSingleText = value => {
    let singleValue = Array.isArray(value) && 1 === value.length ? value[0] : value;
    return "string" == typeof singleValue ? singleValue.trim() : ""
  },
  normalizeText = text => text.normalize("NFKC").replace(/[\u2019\u2018]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
function resolveSuccessFactorsDegree(education, options, labelKey) {
  let stringOptions = options.filter(option => "string" == typeof option),
    degreeAnswer = undefined !== labelKey
      ? getSingleText(education[labelKey])
      : getSingleText(education["Degree/Certificate"]) || getSingleText(education.Degree),
    rawDegree = getSingleText(education.rawDegree) || degreeAnswer,
    exactMatches = stringOptions.filter(option => normalizeText(option) === normalizeText(rawDegree));
  if (1 === exactMatches.length) return exactMatches[0];
  let primaryDegree = normalizeText(rawDegree.split(",")[0]),
    additionalDegreePattern = /(?:^|[,;/&]|\band\b)\s*(?:bachelor(?:'s|s)?\b|master(?:'s|s)?\b|doctor(?:ate|\s+of)?\b|ph\.?d\.?\b|mba\b|m\.?sc\.?\b|b\.?sc\.?\b|j\.?d\.?\b)/i;
  if (rawDegree.includes(",")
    && degreeAnswer
    && normalizeText(degreeAnswer) === primaryDegree
    && !/\b(?:dual|double|joint)\b/.test(primaryDegree)
    && !additionalDegreePattern.test(rawDegree.slice(rawDegree.indexOf(",") + 1))) {
    let primaryMatches = stringOptions.filter(option => normalizeText(option) === normalizeText(degreeAnswer));
    if (1 === primaryMatches.length) return primaryMatches[0]
  }
  let doctoralCatalog = ["Associates/Diploma", "Bachelors", "JD", "Masters", "No Final Certificate/Degree", "PHD - Doctoral"],
    gedCatalog = ["Associates", "Bachelors", "Doctorate", "GED", "High School Diploma", "Masters", "Other", "Trade School"],
    certificationCatalog = [
      "Associates", "Bachelors", "Certification", "College Attended Not Completed", "Doctorate",
      "High School Diploma", "Masters", "N/A", "Other", "Trade School"
    ],
    matchedCatalog = [doctoralCatalog, gedCatalog, certificationCatalog].find(catalog => catalog.length === stringOptions.length
      && catalog.every(catalogOption => stringOptions.some(option => normalizeText(option) === normalizeText(catalogOption))));
  if (!matchedCatalog
    || stringOptions.length !== matchedCatalog.length
    || new Set(stringOptions.map(normalizeText)).size !== matchedCatalog.length
    || !matchedCatalog.every(catalogOption => stringOptions.some(option => normalizeText(catalogOption) === normalizeText(option)))
    || /\b(?:dual|double|joint)\b/.test(primaryDegree))
    return;
  let degreeLevels = [
      {
        pattern: /\bbachelor(?:'s|s)?\b/g,
        start: /^bachelor(?:'s|s)?\b/,
        target: "Bachelors"
      },
      {
        pattern: /\bmaster(?:'s|s)?\b/g,
        start: /^master(?:'s|s)?\b/,
        target: "Masters"
      },
      {
        pattern: /\b(?:ph\.?d\.?|doctor of philosophy)\b/g,
        start: /^(?:ph\.?d\.?|doctor of philosophy)\b/,
        target: matchedCatalog === doctoralCatalog ? "PHD - Doctoral" : "Doctorate"
      }
    ],
    levelMatches = degreeLevels.map(level => ({ level: level, count: [...primaryDegree.matchAll(level.pattern)].length }));
  if (1 === levelMatches.reduce((total, levelMatch) => total + levelMatch.count, 0))
    return levelMatches.find(levelMatch => 1 === levelMatch.count && levelMatch.level.start.test(primaryDegree))?.level.target
}
function normalizeSuccessFactorsNumericGpa(gpa) {
  let gpaText = "number" == typeof gpa ? String(gpa) : getSingleText(gpa),
    gpaMatch = gpaText.match(/^(\d+(?:\.\d+)?)(?:\s*(?:\/|out\s+of)\s*(\d+(?:\.\d+)?))?$/i);
  if (gpaMatch
    && Number.isFinite(Number(gpaMatch[1]))
    && !(gpaMatch[2] && (0 >= Number(gpaMatch[2]) || Number(gpaMatch[1]) > Number(gpaMatch[2]))))
    return gpaMatch[1]
}
async function resolveSuccessFactorsPagedInstitutionOriginal(education, widget) {
  let originalSchool = getSingleText(education.rawSchool) || getSingleText(education["School original answer"]);
  if (!originalSchool) return { success: false, failureReason: "missing-original-answer" };
  try {
    let originalCapture = await widget.captureCandidates(originalSchool);
    if ((0, _cancellation.checkpoint)(),
      "ready" !== originalCapture.status && "no-results" !== originalCapture.status)
      return { success: false, failureReason: "search-not-settled" };
    let exactCandidates = originalCapture.candidates.filter(candidate => normalizeText(candidate.text) === normalizeText(originalSchool));
    if (exactCandidates.length > 1) return { success: false, failureReason: "ambiguous-candidates" };
    if (1 === exactCandidates.length) {
      let isCommitted = await widget.commitCandidate(exactCandidates[0], originalSchool);
      return (0, _cancellation.checkpoint)(),
        isCommitted ? { success: true, selected: exactCandidates[0] } : { success: false, failureReason: "commit-failed" }
    }
    if (!widget.fillOtherName) return { success: false, failureReason: "missing-original-name-field" };
    let otherCapture = await widget.captureCandidates("Other");
    if ((0, _cancellation.checkpoint)(),
      "ready" !== otherCapture.status && "no-results" !== otherCapture.status)
      return { success: false, failureReason: "search-not-settled" };
    let otherCandidates = otherCapture.candidates.filter(candidate => "other" === normalizeText(candidate.text));
    if (1 !== otherCandidates.length) return null;
    let otherCandidate = otherCandidates[0];
    if (!await widget.commitCandidate(otherCandidate, "Other"))
      return (0, _cancellation.checkpoint)(),
        { success: false, failureReason: "commit-failed" };
    (0, _cancellation.checkpoint)();
    let isOtherNameFilled = await widget.fillOtherName(originalSchool);
    return (0, _cancellation.checkpoint)(),
      isOtherNameFilled
        ? { success: true, selected: otherCandidate }
        : { success: false, failureReason: "original-name-commit-failed" }
  } catch (error) {
    if (error instanceof _cancellation.CancelledError || error instanceof _cancellation.SkippedError) throw error;
    return (0, _cancellation.checkpoint)(),
      { success: false, failureReason: "widget-failed" }
  }
}
function isPlaceholderSchoolOption(text) {
  let normalizedText = normalizeText(text).replace(/^[\s\-\u2013\u2014]+|[\s\-\u2013\u2014]+$/g, "").trim();
  return !normalizedText
    || /^(?:others?|0thers?)(?:\s*(?:\(\s*(?:(?:please\s+)?specify|not\s+(?:listed|found))\s*\)|[-\u2013\u2014]\s*(?:(?:please\s+)?specify|not\s+(?:listed|found))))?$/.test(normalizedText)
    || /^(?:not (?:found|listed)|none(?: of the above)?|no selection|n\/a)$/.test(normalizedText)
    || /^(?:please select(?: (?:a|an|one))?(?: (?:school|college|university|institution))?|select(?: one| (?:(?:a|an) )?(?:school|college|university|institution))?)$/.test(normalizedText)
}
async function resolveSuccessFactorsUnpairedSchoolCatalog(education, widget) {
  let pagedResult = await resolveSuccessFactorsPagedInstitutionOriginal(education, widget);
  return pagedResult?.failureReason !== "missing-original-name-field"
    ? pagedResult || { success: false, failureReason: "no-original-school-choice" }
    : resolveSuccessFactorsInstitution(education, {
      ...widget,
      preferExactOriginal: false,
      captureCandidates: async query => {
        let capture = await widget.captureCandidates(query);
        if ("ready" !== capture.status) return capture;
        let realCandidates = capture.candidates.filter(candidate => !isPlaceholderSchoolOption(candidate.text));
        return {
          ...capture,
          candidates: realCandidates,
          status: realCandidates.length ? "ready" : "no-results"
        }
      }
    })
}
async function resolveSuccessFactorsInstitution(education, widget) {
  let originalSchool = getSingleText(education.rawSchool) || getSingleText(education["School original answer"]);
  if (!originalSchool) return { success: false, failureReason: "missing-original-answer" };
  if (widget.preferExactOriginal) {
    let exactCapture = await widget.captureCandidates(originalSchool);
    (0, _cancellation.checkpoint)();
    let exactCandidates = "ready" === exactCapture.status
      ? exactCapture.candidates.filter(candidate => normalizeText(candidate.text) === normalizeText(originalSchool))
      : [];
    if (exactCandidates.length > 1) return { success: false, failureReason: "ambiguous-candidates" };
    if (1 === exactCandidates.length) {
      let isExactCommitted = await widget.commitCandidate(exactCandidates[0], originalSchool);
      return (0, _cancellation.checkpoint)(),
        isExactCommitted ? { success: true, selected: exactCandidates[0] } : { success: false, failureReason: "commit-failed" }
    }
  }
  let searchRounds = [],
    sessionId = "",
    stepRequest = {
      source: "successfactors",
      field_type: "school",
      question: (0, _autofillClientSearch.getAutofillClientSearchQuestion)("school"),
      original_answer: originalSchool
    };
  for (let step = 0; step <= 5; step++) {
    let stepResponse;
    (0, _cancellation.checkpoint)();
    try {
      stepResponse = await widget.requestStep(stepRequest)
    } catch {
      return (0, _cancellation.checkpoint)(),
        { success: false, failureReason: "transport-error" }
    }
    if ((0, _cancellation.checkpoint)(),
      "REQUEST_SEARCH" === stepResponse.action) {
      let searchInput = stepResponse.search_input?.trim(),
        roundId = stepResponse.round_id?.trim(),
        resolveSessionId = stepResponse.resolve_session_id?.trim();
      if (5 === searchRounds.length
        || !searchInput
        || !roundId
        || !resolveSessionId
        || sessionId && sessionId !== resolveSessionId
        || searchRounds.some(round => round.id === roundId || normalizeText(round.query) === normalizeText(searchInput)))
        return { success: false, failureReason: "invalid-search-round" };
      let capture = await widget.captureCandidates(searchInput);
      if ((0, _cancellation.checkpoint)(),
        "ready" !== capture.status && "no-results" !== capture.status)
        return { success: false, failureReason: "search-not-settled" };
      let roundCandidates = capture.candidates.slice(0, 25);
      if (new Set(roundCandidates.map(candidate => candidate.candidate_key)).size !== roundCandidates.length)
        return { success: false, failureReason: "ambiguous-candidates" };
      searchRounds.push({ id: roundId, query: searchInput, options: roundCandidates }),
        sessionId = resolveSessionId,
        stepRequest = (0, _clientSearchExecution.executionRequest)(
          sessionId,
          roundId,
          { ...capture, candidates: roundCandidates }
        );
      continue
    }
    if ("SELECT_OPTIONS" === stepResponse.action) {
      let selections = searchRounds.flatMap(searchRound => stepResponse.round_id && stepResponse.round_id !== searchRound.id
        ? []
        : searchRound.options.filter(option => stepResponse.selected_values?.length === 1
            && option.text === stepResponse.selected_values[0]
            && (!stepResponse.selected_candidate_key || stepResponse.selected_candidate_key === option.candidate_key))
          .map(matchedOption => ({ candidate: matchedOption, query: searchRound.query })));
      if (1 !== selections.length) return { success: false, failureReason: "invalid-selection" };
      let selection = selections[0],
        isCommitted = await widget.commitCandidate(selection.candidate, selection.query);
      return (0, _cancellation.checkpoint)(),
        {
          success: isCommitted,
          ...isCommitted ? { selected: selection.candidate } : { failureReason: "commit-failed" }
        }
    }
    return {
      success: false,
      failureReason: "RETURN_EMPTY" === stepResponse.action ? "return-empty" : "resolver-failed"
    }
  }
  return { success: false, failureReason: "round-limit" }
}
function createSuccessFactorsEducationConfig(fieldConfig, educationHooks) {
  return Object.fromEntries(Object.keys(fieldConfig)
    .map(fieldType => [
      fieldType,
      async(rule, answer, fillContext) => {
        try {
          let refreshedRule = await educationHooks.refreshRule(rule);
          if ((0, _cancellation.checkpoint)(), !refreshedRule) return false;
          if (Object.assign(rule, refreshedRule),
            (0, _institutionRule.isSuccessFactorsInstitutionRule)(refreshedRule)
              && refreshedRule.type === _enums.FIELD_TYPE.SELECT
              && refreshedRule.$input?.tagName !== "SELECT") {
            let institutionResult = await educationHooks.resolveInstitution(refreshedRule, answer);
            return institutionResult.success
              && institutionResult.selected
              && (answer[refreshedRule.label] = institutionResult.selected.text),
              institutionResult.success
          }
          if (/^(?:gpa|grade\s+point\s+average)\s*:?$/i.test(refreshedRule.label.trim())
            && refreshedRule.type === _enums.FIELD_TYPE.TEXT) {
            let gpaValue = getSingleText(answer[refreshedRule.label]) || answer.gpa;
            if (undefined !== gpaValue && "" !== gpaValue) {
              let normalizedGpa = normalizeSuccessFactorsNumericGpa(gpaValue);
              if (undefined === normalizedGpa) return false;
              answer[refreshedRule.label] = normalizedGpa
            }
          }
          if (/^(?:degree|degree\s*\/\s*certificat(?:e|ion))$/i.test(refreshedRule.label.trim())
            && refreshedRule.type === _enums.FIELD_TYPE.SELECT) {
            let degree = resolveSuccessFactorsDegree(answer, refreshedRule.options || [], refreshedRule.label);
            if (degree) answer[refreshedRule.label] = degree;
            else if (!/^degree$/i.test(refreshedRule.label.trim())) return false
          }
          let fillResult = await fieldConfig[refreshedRule.type]?.(refreshedRule, answer, fillContext);
          if (false === fillResult || !fieldConfig[refreshedRule.type]) return false;
          return !educationHooks.verifyCommit || await educationHooks.verifyCommit(refreshedRule)
        } catch (error) {
          if (error instanceof _cancellation.CancelledError || error instanceof _cancellation.SkippedError) throw error;
          return false
        }
      }
    ]))
}
function isSuccessFactorsEducationComplete(snapshot, expectedRowCount) {
  return !!snapshot
    && expectedRowCount > 0
    && snapshot.rows.length === expectedRowCount
    && snapshot.rows.every(row => row.fields.length > 0 && row.fields.every(field => true !== field.required || "filled" === field.status))
}
