var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getOracleEmptyEducationDraftClasses",
    () => getOracleEmptyEducationDraftClasses
  ),
  parcelHelpers.export(exports, "matchOracleDegreeRepair", () => matchOracleDegreeRepair),
  parcelHelpers.export(exports, "matchOracleMissingSchool", () => matchOracleMissingSchool),
  parcelHelpers.export(exports, "matchOracleMissingMajor", () => matchOracleMissingMajor),
  parcelHelpers.export(
    exports,
    "matchOraclePartialInstitution",
    () => matchOraclePartialInstitution
  ),
  parcelHelpers.export(exports, "planOracleEducationResume", () => planOracleEducationResume);
var _date = require("../../../utils/date"),
  _degreeStudy = require("./degree-study"),
  _schoolCatalogAlias = require("./school-catalog-alias");
let toText = value => Array.isArray(value) ? value.map(toText).filter(Boolean).join(" ") : null == value ? "" : String(value).trim(),
  normalize = value => toText(value).toLowerCase().replace(/\s+/g, " "),
  normalizeSchoolName = value => normalize(value).replace(/\s*[:,]\s*/g, ", ");
function getOracleEmptyEducationDraftClasses(snapshot) {
  let emptyDraftClasses = snapshot?.emptyDraftClasses;
  return snapshot?.ready === false
    && Array.isArray(snapshot.rows)
    && 0 === snapshot.rows.length
    && !snapshot.repairDegree
    && Array.isArray(emptyDraftClasses)
    && emptyDraftClasses.length > 0
    && emptyDraftClasses.length <= 50
    && emptyDraftClasses.every(className => "string" == typeof className && /^beautiful-timeline-item--educations__\d+$/.test(className))
    && new Set(emptyDraftClasses).size === emptyDraftClasses.length
    ? [...emptyDraftClasses].sort()
    : null
}
let toYearMonth = value => {
    let monthYearMatch = toText(value).match(/^(\d{2})\/(\d{4})$/),
      isoDate = monthYearMatch ? `${monthYearMatch[2]}-${monthYearMatch[1]}` : toText(value),
      isoMatch = isoDate.match(/^(\d{4})-(\d{2})(?:-\d{2})?$/);
    return isoMatch && +isoMatch[2] >= 1 && 12 >= +isoMatch[2] ? `${isoMatch[1]}-${isoMatch[2]}` : ""
  },
  resumeDateToYearMonth = value => {
    let text = toText(value),
      usDateMatch = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (!usDateMatch) return toYearMonth(value);
    let year = (0, _date.transFormDateNumberToEg)(text, "year");
    return year ? `${year}-${usDateMatch[1].padStart(2, "0")}` : ""
  };
function matchesDegreeLevel(record, degreeLabel) {
  let normalizeApostrophes = value => normalize(value).replace(/[\u2019\u2018]/g, "'"),
    expectedLevel = normalizeApostrophes(degreeLabel).match(/^(bachelor|master)(?:'s|s)?(?: degree)?$/)?.[1],
    getDegreeLevel = value => normalizeApostrophes(value).match(/^(bachelor|master)(?:'s|s)?(?: degree| of [a-z ]+)?$/)?.[1];
  return !!expectedLevel
    && getDegreeLevel(record.Degree) === expectedLevel
    && getDegreeLevel(toText(record.rawDegree).split(",")[0]) === expectedLevel
}
function matchesMasterOfScience(record, degreeLabel) {
  let isMasterOfScienceLabel = value => ["master of science", "ms", "msc"].includes(normalize(value).replace(/\./g, ""));
  return "master of science" === normalize(toText(record.rawDegree).split(",")[0])
    && isMasterOfScienceLabel(record.Degree)
    && isMasterOfScienceLabel(degreeLabel)
}
function matchesSchoolCatalogAliasRow(record, row) {
  let fields = row.fields, undatedIdentity = row.undatedIdentity;
  if (!undatedIdentity?.cityOmitted
    || !undatedIdentity.countryOmitted
    || "Major" !== undatedIdentity.majorLabel
    || undatedIdentity.institutionLabels
    || "Y" !== fields.Graduated
    || !["Yes", "No"].includes(fields["Most recent or current education"]))
    return false;
  let allowedLabels = ["School", "Degree", "Major", "Graduated", "Most recent or current education", "GPA"];
  if (Object.keys(fields).some(label => !allowedLabels.includes(label))) return false;
  let schoolAlias = (0, _schoolCatalogAlias.getOracleSchoolCatalogAlias)(toText(record.rawSchool));
  if (!schoolAlias || normalize(fields.School) !== normalize(schoolAlias.label)) return false;
  let aliasNames = [schoolAlias.source, schoolAlias.label].map(normalize);
  if ([record.School, record["School Name"], record["School or University"]].map(normalize)
    .some(schoolName => schoolName && !aliasNames.includes(schoolName)))
    return false;
  let[degreeTitle, ...majorParts] = toText(record.rawDegree).split(","),
    normalizedDegreeTitle = normalize(degreeTitle),
    expectedDegree = {
      "master of science": "ms - master of science",
      "bachelor of science": "bs - bachelor of science"
    }[normalizedDegreeTitle],
    recordDegree = normalize(record.Degree),
    major = normalize(record.rawMajor || majorParts.join(","));
  return !!expectedDegree
    && normalize(fields.Degree) === expectedDegree
    && (!recordDegree || [expectedDegree, normalizedDegreeTitle, normalize(record.rawDegree)].includes(recordDegree))
    && !!major
    && normalize(fields.Major) === major
    && [record.Major, record.Study].map(normalize).every(recordMajor => !recordMajor || recordMajor === major)
}
function matchesProgramStudyFields(record, fields) {
  let degreeTitle = normalize(toText(record.rawDegree).split(",")[0]),
    degreeLevel = "Master's Degree (±18 years)" === fields["Degree Type"]
      ? "master"
      : "Bachelor's Degree (±16 years)" === fields["Degree Type"] ? "bachelor" : "";
  return !!degreeLevel
    && RegExp(`^${degreeLevel}(?:'s|s)?(?: of | degree|$)`).test(degreeTitle)
    && !!normalize(record.rawSchool)
    && normalize(record["Degree Type"]) === normalize(fields["Degree Type"])
    && !!normalize(fields["Program of Study"])
    && normalize(record["Program of Study"]) === normalize(fields["Program of Study"])
    && normalize(record.rawMajor || toText(record.rawDegree).split(",").slice(1).join(",")) === normalize(fields["Program of Study"])
}
function matchOracleDegreeRepair(records, snapshot) {
  let repairDegree = snapshot?.repairDegree;
  if (!repairDegree || !/^beautiful-timeline-item--educations__\d+$/.test(repairDegree.cardClass)) return -1;
  let matchIndexes = records.flatMap((record, index) => normalize(record.School || record["School or University"] || record.rawSchool) === normalize(repairDegree.school)
    && normalize(record.Degree)
    && toYearMonth(repairDegree.start)
    && toYearMonth(repairDegree.end)
    && toYearMonth(record["Start Date"] || record.Start) === toYearMonth(repairDegree.start)
    && toYearMonth(record["End Date"] || record.End) === toYearMonth(repairDegree.end)
    ? [index]
    : []);
  return 1 === matchIndexes.length ? matchIndexes[0] : -1
}
function matchOracleMissingSchool(records, snapshot) {
  if (!snapshot?.ready) return null;
  let missingSchoolRows = snapshot.rows.filter(candidateRow => candidateRow.missingSchoolCardClass || candidateRow.missingSchoolFlatCardId);
  if (!missingSchoolRows.length) return null;
  let row = missingSchoolRows[0];
  if (row.programStudySchema) {
    if (!/^beautiful-timeline-item--educations__\d+$/.test(row.missingSchoolCardClass || "")
      || Object.keys(row.fields).some(label => !["Degree Type", "Program of Study"].includes(label)))
      return null;
    let programMatchIndexes = records.flatMap((record, index) => matchesProgramStudyFields(record, row.fields) ? [index] : []);
    return 1 !== programMatchIndexes.length
      || 1 !== snapshot.rows.filter(otherRow => ["Degree Type", "Program of Study"].every(label => otherRow.fields[label] === row.fields[label])).length
      ? null
      : {
        index: programMatchIndexes[0],
        cardClass: row.missingSchoolCardClass,
        school: toText(records[programMatchIndexes[0]].rawSchool)
      }
  }
  if (row.missingSchoolFlatCardId) {
    if (!/^tile-\d+$/.test(row.missingSchoolFlatCardId)
      || row.fields.School
      || row.fields["School Name"]
      || row.fields["Start Date"]
      || row.fields["End Date"]
      || row.datedIdentity)
      return null;
    let matchesFlatDegree = record => {
        let fields = row.fields,
          requiredLabels = ["Degree", "Major", "Country", "City"],
          degreeTitle = normalize(toText(record.rawDegree).split(",")[0]);
        return Object.keys(fields).length === requiredLabels.length
          && requiredLabels.every(label => normalize(fields[label]))
          && normalize(record.Degree) === normalize(fields.Degree)
          && normalize(record.Major) === normalize(fields.Major)
          && normalize(record.rawMajor || toText(record.rawDegree).split(",").slice(1).join(",")) === normalize(fields.Major)
          && ("MS - Master of Science" === fields.Degree && "master of science" === degreeTitle
            || "Bachelor's Degree (±16 years)" === fields.Degree && /^bachelor of [a-z ]+$/.test(degreeTitle))
      },
      flatMatchIndexes = records.flatMap((record, index) => normalize(record.rawSchool)
        && (matchesDegreeLevel(record, row.fields.Degree) || matchesFlatDegree(record))
        && normalize(row.fields.Country)
        && normalize(record.Country) === normalize(row.fields.Country)
        && normalize(row.fields.City)
        && normalize(record.City) === normalize(row.fields.City)
        && (!row.fields.Major
          || normalize(record.rawMajor || toText(record.rawDegree).split(",").slice(1).join(",").trim()) === normalize(row.fields.Major))
        ? [index]
        : []);
    return 1 !== flatMatchIndexes.length
      || 1 !== snapshot.rows.filter(otherRow => ["Degree", "Country", "City"].every(label => otherRow.fields[label] === row.fields[label])).length
      ? null
      : {
        index: flatMatchIndexes[0],
        cardId: row.missingSchoolFlatCardId,
        school: toText(records[flatMatchIndexes[0]].rawSchool)
      }
  }
  if (!/^beautiful-timeline-item--educations__\d+$/.test(row.missingSchoolCardClass)
    || row.fields.School
    || row.fields["School Name"]
    || row.datedIdentity
    || !toYearMonth(row.fields["Start Date"])
    || !toYearMonth(row.fields["End Date"]))
    return null;
  let datedMatchIndexes = records.flatMap((record, index) => {
    let degreeTitle = toText(record.rawDegree).split(",")[0],
      major = record.rawMajor || toText(record.rawDegree).split(",").slice(1).join(",").trim();
    return normalize(record.rawSchool)
      && normalize(degreeTitle) === normalize(row.fields.Degree)
      && normalize(major)
      && normalize(major) === normalize(row.fields.Major)
      && toYearMonth(record["Start Date"] || record.Start) === toYearMonth(row.fields["Start Date"])
      && toYearMonth(record["End Date"] || record.End) === toYearMonth(row.fields["End Date"])
      ? [index]
      : []
  });
  return 1 !== datedMatchIndexes.length
    || 1 !== snapshot.rows.filter(otherRow => ["Degree", "Major", "Start Date", "End Date"].every(label => otherRow.fields[label] === row.fields[label])).length
    ? null
    : {
      index: datedMatchIndexes[0],
      cardClass: row.missingSchoolCardClass,
      school: toText(records[datedMatchIndexes[0]].rawSchool)
    }
}
function matchOracleMissingMajor(records, snapshot) {
  let repairMajor = snapshot?.repairMajor;
  if (!repairMajor || snapshot?.ready !== false || !/^tile-\d+$/.test(repairMajor.cardId)) return null;
  let fields = repairMajor.fields,
    requiredLabels = ["School", "Degree", "Country", "City", "Graduated"];
  if (Object.keys(fields).length !== requiredLabels.length
    || !requiredLabels.every(label => normalize(fields[label]))
    || "Y" !== fields.Graduated) return null;
  let matches = records.flatMap((record, index) => {
    let major = toText(record.Major),
      degreeParts = toText(record.rawDegree).split(","),
      degreeMatch = fields.Degree.match(/^(Bachelor|Master)'s Degree \(\u00b1(16|18) years\)$/);
    return major
      && normalize(record.rawSchool) === normalize(fields.School)
      && normalize(record.School) === normalize(fields.School)
      && normalize(record.Degree) === normalize(fields.Degree)
      && normalize(record.Country) === normalize(fields.Country)
      && normalize(record.City) === normalize(fields.City)
      && ["graduated", "y"].includes(normalize(record.Graduated))
      && degreeMatch
      && ("Bachelor" === degreeMatch[1] ? "16" === degreeMatch[2] : "18" === degreeMatch[2])
      && RegExp(`^${degreeMatch[1]} of [a-z ]+$`, "i").test(degreeParts[0].trim())
      && normalize(record.rawMajor || degreeParts.slice(1).join(",")) === normalize(major)
      ? [{ index: index, major: major }]
      : []
  });
  if (1 !== matches.length) return null;
  let match = matches[0],
    plan = planOracleEducationResume(records, {
      ready: true,
      rows: [...snapshot.rows, { undatedSchema: true, fields: { ...fields, Major: match.major } }]
    });
  return plan.ready ? { ...match, cardId: repairMajor.cardId } : null
}
function matchesInstitutionOnlyFields(record, fields, allowMissing = false) {
  let school = toText(record.rawSchool),
    major = toText(record.rawMajor || toText(record.rawDegree).split(",").slice(1).join(","));
  return !!school
    && !!major
    && normalize(record.Major) === normalize(major)
    && (!toText(record["Education Institution"]) || normalize(record["Education Institution"]) === normalize(school))
    && matchesDegreeLevel(record, fields.Degree)
    && Object.keys(fields).every(label => ["Degree", "Major", "Education Institution"].includes(label))
    && (allowMissing && !fields.Major || normalize(fields.Major) === normalize(major))
    && (allowMissing && !fields["Education Institution"] || normalize(fields["Education Institution"]) === normalize(school))
}
function matchOraclePartialInstitution(records, snapshot) {
  if (!snapshot?.ready
    || records.length < 2
    || records.length !== snapshot.rows.length
    || !snapshot.rows.every(row => /^tile-\d+$/.test(row.institutionOnlyCardId || ""))
    || new Set(snapshot.rows.map(row => row.institutionOnlyCardId)).size !== snapshot.rows.length)
    return null;
  let partialRows = snapshot.rows.filter(row => !row.fields.Major || !row.fields["Education Institution"]);
  if (1 !== partialRows.length) return null;
  let partialRow = partialRows[0], usedIndexes = new Set;
  for (let completeRow of snapshot.rows.filter(row => row !== partialRow)) {
    let matchIndexes = records.flatMap((record, index) => matchesInstitutionOnlyFields(record, completeRow.fields) ? [index] : []);
    if (1 !== matchIndexes.length || usedIndexes.has(matchIndexes[0])) return null;
    usedIndexes.add(matchIndexes[0])
  }
  let partialMatchIndexes = records.flatMap((record, index) => matchesInstitutionOnlyFields(record, partialRow.fields, true) ? [index] : []);
  if (1 !== partialMatchIndexes.length || usedIndexes.has(partialMatchIndexes[0])) return null;
  let matchIndex = partialMatchIndexes[0],
    matchedRecord = records[matchIndex];
  return {
    index: matchIndex,
    cardId: partialRow.institutionOnlyCardId,
    school: toText(matchedRecord.rawSchool),
    major: toText(matchedRecord.rawMajor || toText(matchedRecord.rawDegree).split(",").slice(1).join(","))
  }
}
function planOracleEducationResume(records, snapshot) {
  let matched = [], notReady = () => ({ ready: false, matched: [] });
  if (!snapshot?.ready || !Array.isArray(snapshot.rows) || !snapshot.rows.length) return notReady();
  for (let row of snapshot.rows) {
    if (row.institutionOnlyCardId) {
      if (!/^tile-\d+$/.test(row.institutionOnlyCardId)) return notReady();
      let institutionOnlyMatches = records.flatMap((record, index) => matchesInstitutionOnlyFields(record, row.fields) ? [index] : []);
      if (1 !== institutionOnlyMatches.length || matched.some(entry => entry.index === institutionOnlyMatches[0])) return notReady();
      matched.push({ index: institutionOnlyMatches[0], fields: row.fields });
      continue
    }
    if (true === row.datedEducatorSchema) {
      let educatorFields = row.fields,
        educator = normalize(educatorFields.Educator),
        educatorLabels = ["Educator", "Degree", "Major", "Start Date", "End Date"];
      if (row.undatedSchema
        || row.acquiredDateSchema
        || row.yearAcquiredSchema
        || row.endDateOnlySchema
        || row.programStudySchema
        || row.qualificationSubjectSchema
        || row.schoolDisciplineLevelSchema
        || row.degreeStudySchema
        || row.datedIdentity
        || row.undatedIdentity
        || Object.keys(educatorFields).some(label => ![...educatorLabels, "Completed Amount"].includes(label))
        || !educatorLabels.every(label => normalize(educatorFields[label])))
        return notReady();
      let{ Educator: educatorName, ...otherFields } = educatorFields,
        educatorMatches = records.flatMap((record, index) => {
          let recordSchoolNames = [
              record.School,
              record["School Name"],
              record["School or University"],
              record.Educator,
              record.rawSchool
            ].map(normalize)
            .filter(Boolean);
          if (!normalize(record.rawSchool) || recordSchoolNames.some(name => name !== educator)) return [];
          let plan = planOracleEducationResume(
            [record],
            { ready: true, rows: [{ fields: { ...otherFields, School: educatorName } }] }
          );
          return plan.ready ? [index] : []
        });
      if (1 !== educatorMatches.length || matched.some(entry => entry.index === educatorMatches[0])) return notReady();
      matched.push({ index: educatorMatches[0], fields: educatorFields });
      continue
    }
    if (row.fields.Educator) {
      let educatorDegreeFields = row.fields,
        educatorDegreeLabels = [
          "Educator", "Degree", "Major", "Start Date", "End Date", "Country", "Year Acquired", "GPA",
          "Graduated", "Terminal Degree for Discipline"
        ];
      if (Object.keys(educatorDegreeFields).length !== educatorDegreeLabels.length
        || !educatorDegreeLabels.every(label => normalize(educatorDegreeFields[label]))
        || !toYearMonth(educatorDegreeFields["Start Date"])
        || !toYearMonth(educatorDegreeFields["End Date"])
        || educatorDegreeFields["Year Acquired"] !== toYearMonth(educatorDegreeFields["End Date"]).slice(0, 4)
        || "Y" !== educatorDegreeFields.Graduated
        || "No" !== educatorDegreeFields["Terminal Degree for Discipline"])
        return notReady();
      let educatorDegreeMatches = records.flatMap((record, index) => {
        let degreeTitle = normalize(toText(record.rawDegree).split(",")[0]),
          isDegreeLevelMatch = "Graduate Program" === educatorDegreeFields.Degree
            ? /^master(?: of |'s| degree)/.test(degreeTitle)
            : "Bachelor's" === educatorDegreeFields.Degree && /^bachelor(?: of |'s| degree)/.test(degreeTitle);
        return isDegreeLevelMatch
          && normalize(record.Degree) === normalize(educatorDegreeFields.Degree)
          && normalize(record.School) === normalize(educatorDegreeFields.Educator)
          && normalize(record.rawSchool) === normalize(educatorDegreeFields.Educator)
          && (!normalize(record.Educator) || normalize(record.Educator) === normalize(educatorDegreeFields.Educator))
          && normalize(record.Major) === normalize(educatorDegreeFields.Major)
          && normalize(record.rawMajor || toText(record.rawDegree).split(",").slice(1).join(",")) === normalize(educatorDegreeFields.Major)
          && normalize(record.Country) === normalize(educatorDegreeFields.Country)
          && toText(record.GPA) === educatorDegreeFields.GPA
          && toText(record["Year Acquired"]) === educatorDegreeFields["Year Acquired"]
          && resumeDateToYearMonth(record["Start Date"]) === toYearMonth(educatorDegreeFields["Start Date"])
          && resumeDateToYearMonth(record["End Date"]) === toYearMonth(educatorDegreeFields["End Date"])
          && (!toText(record["Date Acquired"])
            || resumeDateToYearMonth(record["Date Acquired"]) === toYearMonth(educatorDegreeFields["End Date"]))
          && ["graduated", "y"].includes(normalize(record.Graduated))
          && ["", "no"].includes(normalize(record["Terminal Degree for Discipline"]))
          ? [index]
          : []
      });
      if (1 !== educatorDegreeMatches.length || matched.some(entry => entry.index === educatorDegreeMatches[0])) return notReady();
      matched.push({ index: educatorDegreeMatches[0], fields: educatorDegreeFields });
      continue
    }
    if (row.yearAcquiredSchema) {
      let yearAcquiredFields = row.fields,
        yearAcquired = yearAcquiredFields["Year Acquired"],
        degreeLevel = "Master's Degree (±18 years)" === yearAcquiredFields.Degree
          ? "master"
          : "Bachelor's Degree (±16 years)" === yearAcquiredFields.Degree ? "bachelor" : "";
      if (!degreeLevel
        || !/^\d{4}$/.test(yearAcquired || "")
        || Object.keys(yearAcquiredFields)
          .some(label => !["School", "Degree", "Major", "Country", "Year Acquired", "GPA", "Graduated"].includes(label)))
        return notReady();
      let yearAcquiredMatches = records.flatMap((record, index) => {
        let dateAcquired = toText(record["Date Acquired"]),
          acquiredYear = dateAcquired ? resumeDateToYearMonth(dateAcquired).slice(0, 4) : yearAcquired;
        return normalize(yearAcquiredFields.School)
          && normalize(yearAcquiredFields.Major)
          && normalize(record.School) === normalize(yearAcquiredFields.School)
          && normalize(record.rawSchool) === normalize(yearAcquiredFields.School)
          && normalize(record.Degree) === normalize(yearAcquiredFields.Degree)
          && RegExp(`^${degreeLevel}(?:'s|s)?(?: of | degree|$)`)
            .test(normalize(toText(record.rawDegree).split(",")[0]))
          && normalize(record.Major) === normalize(yearAcquiredFields.Major)
          && normalize(record.rawMajor || toText(record.rawDegree).split(",").slice(1).join(",")) === normalize(yearAcquiredFields.Major)
          && toText(record["Year Acquired"]) === yearAcquired
          && acquiredYear === yearAcquired
          ? [index]
          : []
      });
      if (1 !== yearAcquiredMatches.length || matched.some(entry => entry.index === yearAcquiredMatches[0])) return notReady();
      matched.push({ index: yearAcquiredMatches[0], fields: yearAcquiredFields });
      continue
    }
    if (row.fields.Institution) {
      let institutionFields = row.fields;
      if (Object.keys(institutionFields)
          .some(label => !["Institution", "Education Level", "Program", "Start Date", "End Date", "Country", "City", "Graduated"].includes(label))
        || !["Institution", "Education Level", "Program", "Country", "City"].every(label => normalize(institutionFields[label]))
        || !toYearMonth(institutionFields["Start Date"])
        || !toYearMonth(institutionFields["End Date"])
        || institutionFields.Graduated && "Y" !== institutionFields.Graduated)
        return notReady();
      let institutionMatches = records.flatMap((record, index) => {
        let major = record.rawMajor || toText(record.rawDegree).split(",").slice(1).join(","),
          levelRecord = { ...record, Degree: record["Education Level"] };
        return normalize(record.Institution) === normalize(institutionFields.Institution)
          && normalize(record.rawSchool) === normalize(institutionFields.Institution)
          && (!normalize(record.School) || normalize(record.School) === normalize(institutionFields.Institution))
          && (normalize(record.Degree) === normalize(record.rawDegree)
            || normalize(record.Degree) === normalize(record["Education Level"]))
          && matchesDegreeLevel(levelRecord, institutionFields["Education Level"])
          && normalize(record.Program) === normalize(institutionFields.Program)
          && normalize(major) === normalize(institutionFields.Program)
          && normalize(record.Country) === normalize(institutionFields.Country)
          && normalize(record.City) === normalize(institutionFields.City)
          && resumeDateToYearMonth(record["Start Date"]) === toYearMonth(institutionFields["Start Date"])
          && resumeDateToYearMonth(record["End Date"]) === toYearMonth(institutionFields["End Date"])
          ? [index]
          : []
      });
      if (1 !== institutionMatches.length || matched.some(entry => entry.index === institutionMatches[0])) return notReady();
      matched.push({ index: institutionMatches[0], fields: institutionFields });
      continue
    }
    if (row.fields["School / College / University"]) {
      let collegeFields = row.fields,
        schoolLabel = "School / College / University",
        levelLabel = "Please select your highest level of education",
        levelDetailLabel = "Please tell us more about your highest level of education",
        subjectLabel = "Please list the name of your subject(s) in full based on the highest level of education you have selected in the above section",
        collegeLabels = [schoolLabel, levelLabel, levelDetailLabel, subjectLabel, "Start Date", "End Date", "Country", "City"];
      if (Object.keys(collegeFields).length !== collegeLabels.length
        || !collegeLabels.every(label => normalize(collegeFields[label]))
        || !toYearMonth(collegeFields["Start Date"])
        || !toYearMonth(collegeFields["End Date"])
        || normalize(collegeFields[levelLabel]) !== normalize(collegeFields[levelDetailLabel]))
        return notReady();
      let collegeMatches = records.flatMap((record, index) => normalize(record[schoolLabel]) === normalize(collegeFields[schoolLabel])
        && normalize(record.rawSchool) === normalize(collegeFields[schoolLabel])
        && normalize(record[levelLabel]) === normalize(collegeFields[levelLabel])
        && normalize(record[levelDetailLabel]) === normalize(collegeFields[levelDetailLabel])
        && matchesDegreeLevel({ ...record, Degree: record[levelLabel] }, collegeFields[levelLabel])
        && normalize(record[subjectLabel]) === normalize(collegeFields[subjectLabel])
        && normalize(record.rawMajor || toText(record.rawDegree).split(",").slice(1).join(",")) === normalize(collegeFields[subjectLabel])
        && normalize(record.Country) === normalize(collegeFields.Country)
        && normalize(record.City) === normalize(collegeFields.City)
        && resumeDateToYearMonth(record["Start Date"]) === toYearMonth(collegeFields["Start Date"])
        && resumeDateToYearMonth(record["End Date"]) === toYearMonth(collegeFields["End Date"])
        ? [index]
        : []);
      if (1 !== collegeMatches.length || matched.some(entry => entry.index === collegeMatches[0])) return notReady();
      matched.push({ index: collegeMatches[0], fields: collegeFields });
      continue
    }
    if (true === row.schoolDisciplineLevelSchema) {
      let disciplineFields = row.fields;
      if (3 !== Object.keys(disciplineFields).length
        || !["School", "Degree", "Education Level"].every(label => normalize(disciplineFields[label])))
        return notReady();
      let disciplineMatches = records.flatMap((record, index) => normalize(record.School) === normalize(disciplineFields.School)
        && normalize(record.rawSchool) === normalize(disciplineFields.School)
        && normalize(record.Degree) === normalize(disciplineFields.Degree)
        && matchesDegreeLevel(
          { ...record, Degree: record["Education Level"] },
          disciplineFields["Education Level"]
        )
        ? [index]
        : []);
      if (1 !== disciplineMatches.length || matched.some(entry => entry.index === disciplineMatches[0])) return notReady();
      matched.push({ index: disciplineMatches[0], fields: disciplineFields });
      continue
    }
    let hasInstitutionLabels = true === row.undatedSchema && row.undatedIdentity?.institutionLabels === true;
    if (hasInstitutionLabels
      && (row.undatedIdentity?.majorLabel !== "Area of Study"
        || row.undatedIdentity.cityOmitted
        || row.undatedIdentity.countryOmitted
        || ["School", "School Name", "Degree", "Country", "Major"].some(label => row.fields[label]?.trim())))
      return notReady();
    let fields = hasInstitutionLabels
      ? {
        ...row.fields,
        School: row.fields["Educational Institution"],
        Degree: row.fields["Education Level"],
        Country: row.fields["Country/Region"]
      }
      : row.fields;
    if (row.programStudySchema) {
      if (Object.keys(fields).some(label => !["Degree Type", "Program of Study", "School"].includes(label))
        || !normalize(fields.School))
        return notReady();
      let programMatches = records.flatMap((record, index) => matchesProgramStudyFields(record, fields)
        && normalizeSchoolName(record.rawSchool) === normalizeSchoolName(fields.School)
        ? [index]
        : []);
      if (1 !== programMatches.length || matched.some(entry => entry.index === programMatches[0])) return notReady();
      matched.push({ index: programMatches[0], fields: fields });
      continue
    }
    if (true === row.endDateOnlySchema) {
      if (row.undatedSchema
        || row.acquiredDateSchema
        || row.degreeStudySchema
        || row.qualificationSubjectSchema
        || row.datedIdentity
        || Object.keys(fields).some(label => /date|year/i.test(label) && "End Date" !== label)
        || !["School", "Degree", "Area of Study"].every(label => normalize(fields[label]))
        || !toYearMonth(fields["End Date"]))
        return notReady();
      let endDateMatches = records.flatMap((record, index) => normalizeSchoolName(record.School || record.rawSchool) === normalizeSchoolName(fields.School)
        && (normalize(record.Degree) === normalize(fields.Degree) || matchesDegreeLevel(record, fields.Degree))
        && normalize(record["Area of Study"] || record.rawMajor || record.Major || record.Study) === normalize(fields["Area of Study"])
        && resumeDateToYearMonth(record["End Date"] || record.End || record.To) === toYearMonth(fields["End Date"])
        ? [index]
        : []);
      if (1 !== endDateMatches.length || matched.some(entry => entry.index === endDateMatches[0])) return notReady();
      matched.push({ index: endDateMatches[0], fields: fields });
      continue
    }
    if (true === row.degreeStudySchema) {
      if (row.qualificationSubjectSchema
        || row.undatedSchema
        || row.acquiredDateSchema
        || row.datedIdentity
        || 2 !== Object.keys(fields).length
        || !normalize(fields.Degree)
        || !normalize(fields["Area of Study"]))
        return notReady();
      let degreeStudyMatches = records.flatMap((record, index) => {
        let major = record.rawMajor || toText(record.rawDegree).split(",").slice(1).join(","),
          degree = (0, _degreeStudy.getOracleDegreeStudyDegree)(record, row.degreeStudyOptions) || record.Degree;
        return normalize(record.rawSchool || record.School)
          && normalize(record.rawDegree)
          && normalize(degree) === normalize(fields.Degree)
          && normalize(major) === normalize(fields["Area of Study"])
          ? [index]
          : []
      });
      if (1 !== degreeStudyMatches.length || matched.some(entry => entry.index === degreeStudyMatches[0])) return notReady();
      matched.push({ index: degreeStudyMatches[0], fields: fields });
      continue
    }
    if (true === row.qualificationSubjectSchema) {
      if (row.undatedSchema
        || row.acquiredDateSchema
        || row.datedIdentity
        || 2 !== Object.keys(fields).length
        || !normalize(fields.Qualification)
        || !normalize(fields.Subject))
        return notReady();
      let qualificationMatches = records.flatMap((record, index) => normalize(record.Qualification || record.rawDegree || record.Degree) === normalize(fields.Qualification)
        && normalize(record.Subject || record.rawMajor || record.Major || record.Study) === normalize(fields.Subject)
        ? [index]
        : []);
      if (1 !== qualificationMatches.length || matched.some(entry => entry.index === qualificationMatches[0])) return notReady();
      matched.push({ index: qualificationMatches[0], fields: fields });
      continue
    }
    let schoolNames = [fields.School, fields["School Name"]].map(normalize).filter(Boolean),
      isSchoolOmitted = row.datedIdentity?.schoolOmitted === true;
    if (isSchoolOmitted ? schoolNames.length > 0 || row.undatedSchema || row.acquiredDateSchema : 1 !== new Set(schoolNames).size) return notReady();
    let schoolName = schoolNames[0] || "",
      matchIndexes = records.flatMap((record, index) => {
        let recordSchool = record.School || record["School or University"] || record.rawSchool;
        if (true === row.acquiredDateSchema) {
          if (row.undatedSchema
            || !toYearMonth(fields["Date Acquired"])
            || Object.keys(fields).some(label => /date|year/i.test(label) && "Date Acquired" !== label)
            || toText(record["Date Acquired"])
              && resumeDateToYearMonth(record["Date Acquired"]) !== toYearMonth(fields["Date Acquired"]))
            return [];
          let rawDegreeTitle = normalize(toText(record.rawDegree).split(",")[0]),
            expectedDegree = normalize(fields.Degree),
            canUseRowCountry = !normalize(record.Country)
              && !!normalize(fields.Country)
              && normalize(record.rawSchool) === schoolName
              && !!schoolName
              && !!toText(record["Date Acquired"])
              && resumeDateToYearMonth(record["Date Acquired"]) === toYearMonth(fields["Date Acquired"])
              && normalize(record.Degree) === expectedDegree
              && !!rawDegreeTitle
              && (expectedDegree === rawDegreeTitle || expectedDegree.endsWith(` - ${rawDegreeTitle}`))
              && normalize(record.rawMajor || toText(record.rawDegree).split(",").slice(1).join(",")) === normalize(fields.Major),
            comparedFields = {
              School: recordSchool,
              Degree: record.Degree,
              Major: record.rawMajor || record.Major || record.Study,
              Country: canUseRowCountry ? fields.Country : record.Country,
              City: record.City
            };
          return Object.entries(comparedFields)
            .some(([key, value]) => !normalize(value)
              || ("Degree" === key
                ? normalize(value) !== normalize(fields.Degree) && !matchesDegreeLevel(record, fields.Degree)
                : normalize(value) !== ("School" === key ? schoolName : normalize(fields[key]))))
            ? []
            : [index]
        }
        if (true === row.undatedSchema) {
          if (Object.keys(fields).some(label => /date|year/i.test(label))) return [];
          if (matchesSchoolCatalogAliasRow(record, row)) return [index];
          let majorLabel = row.undatedIdentity?.majorLabel || "Major",
            isCityOmitted = row.undatedIdentity?.cityOmitted === true,
            isCountryOmitted = row.undatedIdentity?.countryOmitted === true;
          if (isCountryOmitted && (!isCityOmitted || fields.Country?.trim())
            || isCityOmitted && fields.City?.trim()
            || fields.Major?.trim() && fields["Area of Study"]?.trim())
            return [];
          let recordMajor = record.rawMajor || ("Area of Study" === majorLabel ? record[majorLabel] : undefined) || record.Major || record.Study,
            rawDegreeParts = toText(record.rawDegree).split(","),
            rawMajor = normalize(record.rawMajor || rawDegreeParts.slice(1).join(",")),
            undatedLabels = ["School", "Degree", "Major", "Country", "City", "Graduated"],
            degreeMatch = toText(fields.Degree).match(/^(Bachelor|Master)'s Degree \(\u00b1(16|18) years\)$/),
            isMajorNotInList = true === row.majorNotInList
              && !row.undatedIdentity
              && Object.keys(fields).length === undatedLabels.length
              && undatedLabels.every(label => normalize(fields[label]))
              && "NOT IN LIST" === fields.Major
              && "Y" === fields.Graduated
              && !!degreeMatch
              && ("Master" === degreeMatch[1] ? "18" === degreeMatch[2] : "16" === degreeMatch[2])
              && RegExp(`^${degreeMatch[1]} of [a-z ]+$`, "i").test(rawDegreeParts[0].trim())
              && !!rawMajor
              && rawMajor === normalize(record.Major)
              && normalize(record.rawSchool) === normalize(fields.School)
              && normalize(record.Degree) === normalize(fields.Degree)
              && ["graduated", "y"].includes(normalize(record.Graduated)),
            isEceAlias = !row.undatedIdentity
              && Object.keys(fields).length === undatedLabels.length
              && undatedLabels.every(label => normalize(fields[label]))
              && "Electronics and Communications Engineering (ECE)" === fields.Major
              && "electronics and communication engineering" === normalize(record.rawMajor || rawDegreeParts.slice(1).join(","))
              && "electronics and communication engineering" === normalize(record.Major)
              && normalize(record.rawSchool) === normalize(fields.School)
              && normalize(record.Degree) === normalize(fields.Degree)
              && "Y" === fields.Graduated
              && ["graduated", "y"].includes(normalize(record.Graduated)),
            countryRegion = hasInstitutionLabels ? normalize(record["Country/Region"]) : "";
          if (countryRegion && normalize(record.Country) && countryRegion !== normalize(record.Country)) return [];
          let recordCountry = normalize(record.Country) || countryRegion,
            recordCity = normalize(record.City),
            isEducationLevelMatch = hasInstitutionLabels
              && !!normalize(record.rawDegree)
              && normalize(record.Degree) === normalize(record.rawDegree)
              && matchesDegreeLevel({ ...record, Degree: record["Education Level"] }, fields.Degree);
          return normalize(recordSchool)
            && normalize(record.Degree)
            && normalize(recordMajor)
            && (isCountryOmitted || recordCountry)
            && (normalize(record.Degree) === normalize(fields.Degree)
              || matchesDegreeLevel(record, fields.Degree)
              || isEducationLevelMatch)
            && (isMajorNotInList || isEceAlias || normalize(recordMajor) === normalize(fields[majorLabel]))
            && (isCountryOmitted || recordCountry === normalize(fields.Country))
            && (isCityOmitted || recordCity && recordCity === normalize(fields.City))
            && (normalize(recordSchool) === schoolName
              || !isCityOmitted && normalize(`${toText(recordSchool)} ${toText(record.City)}`) === schoolName)
            ? [index]
            : []
        }
        let startDate = toYearMonth(record["Start Date"] || record.Start || record.From),
          endDate = toYearMonth(record["End Date"] || record.End || record.To),
          awardingBody = normalize(fields["Awarding Body"]);
        if (isSchoolOmitted && awardingBody && awardingBody !== normalize(record["Awarding Body"] || recordSchool)) return [];
        let recordDegree = normalize(record.Degree),
          rowDegree = normalize(fields.Degree),
          rowMajor = normalize(fields.Major),
          isUmdAlias = "university of maryland" === normalize(recordSchool)
            && "university of maryland" === normalize(record.rawSchool)
            && "university of maryland (umd)" === schoolName
            && !!rowMajor
            && normalize(record.Major || record.Study) === rowMajor
            && normalize(record.rawMajor || toText(record.rawDegree).split(",").slice(1).join(",")) === rowMajor
            && matchesDegreeLevel(record, fields.Degree),
          isCombinedRecordDegree = !!rowDegree
            && !!rowMajor
            && recordDegree === normalize(record.rawDegree)
            && normalize(record.rawMajor || record.Major || record.Study) === rowMajor
            && recordDegree === `${rowDegree}, ${rowMajor}`,
          isCombinedRowDegree = !!recordDegree
            && !!rowMajor
            && rowDegree === normalize(record.rawDegree)
            && normalize(record.rawMajor || record.Major || record.Study) === rowMajor
            && rowDegree === `${recordDegree}, ${rowMajor}`;
        return normalize(recordSchool)
          && normalize(record.Degree)
          && startDate
          && endDate
          && (isSchoolOmitted || normalizeSchoolName(recordSchool) === normalizeSchoolName(schoolName) || isUmdAlias)
          && (recordDegree === rowDegree
            || isCombinedRecordDegree
            || isCombinedRowDegree
            || matchesDegreeLevel(record, fields.Degree)
            || matchesMasterOfScience(record, fields.Degree))
          && startDate === toYearMonth(fields["Start Date"])
          && endDate === toYearMonth(fields["End Date"])
          ? [index]
          : []
      });
    if (1 !== matchIndexes.length || matched.some(entry => entry.index === matchIndexes[0])) return notReady();
    matched.push({ index: matchIndexes[0], fields: row.fields })
  }
  return { ready: true, matched: matched }
}
