var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "TALEO_HARDCODE_CONFIG", () => TALEO_HARDCODE_CONFIG),
  parcelHelpers.export(
    exports,
    "startTaleoSaveTimeResumeUpload",
    () => startTaleoSaveTimeResumeUpload
  ),
  parcelHelpers.export(exports, "fillTaleoClassicDateField", () => fillTaleoClassicDateField),
  parcelHelpers.export(exports, "fillTaleoTextField", () => fillTaleoTextField),
  parcelHelpers.export(exports, "fillTaleoSelectField", () => fillTaleoSelectField),
  parcelHelpers.export(
    exports,
    "fillTaleoHardCodeSelectField",
    () => fillTaleoHardCodeSelectField
  ),
  parcelHelpers.export(exports, "fillTaleoCheckboxField", () => fillTaleoCheckboxField),
  parcelHelpers.export(exports, "fillTaleoRadioCheckField", () => fillTaleoRadioCheckField),
  parcelHelpers.export(exports, "fillTaleoDropdownField", () => fillTaleoDropdownField),
  parcelHelpers.export(exports, "clickSuggestInputSpan", () => clickSuggestInputSpan),
  parcelHelpers.export(exports, "uploadTaleoFiles", () => uploadTaleoFiles),
  parcelHelpers.export(exports, "getTaleoFieldsForTemplate", () => getTaleoFieldsForTemplate),
  parcelHelpers.export(exports, "fillTaleoHardCodeItem", () => fillTaleoHardCodeItem),
  parcelHelpers.export(exports, "fillTaleoHardCodeSection", () => fillTaleoHardCodeSection);
var _sectionResults = require("~contents/methods/section-results"),
  _cancellation = require("~contents/methods/cancellation"),
  _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs),
  _checkbox = require("~contents/crawler/utils/checkbox"),
  _executor = require("~contents/crawler/utils/executor"),
  _answer = require("~contents/methods/answer"),
  _observer = require("~contents/methods/observer"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _answer2 = require("./answer"),
  _disability = require("./disability");
let TALEO_HARDCODE_CONFIG = {
    education: {
      key: "education",
      container: [
        "//div[contains(@test-id, 'education-history')]",
        "//span[@class=\"blockpanel\" and .//span[contains(., 'Education')]]",
        "//div[contains(@aria-label, 'Education History') and not(@aria-label='Work and Education History')]"
      ],
      snapshot: [
        ".//form[contains(@id, 'educationHistory')]",
        "//fieldset[.//span[contains(., 'Education')] and .//table[contains(@class , 'custom-form-grid')]]",
        "//div[contains(@class, 'education-template')]"
      ],
      addButton: [
        ".//button[contains(@test-id, 'add-educationhistory-record')]",
        '//span[contains(@id, "AddEducation")]', '//a[contains(@class, "add-education-trigger")]'
      ],
      saveButton: [
        '//a[contains(@class, "save-edit-trigger")]', '//a[contains(@class, "save-edit-trigger")]',
        './/following-sibling::div[contains(@class, "oracletaleocwsv2-btn-grouped")]//a[contains(@class, "save-edit-trigger") and @aria-label="Save"]'
      ],
      fields: [
        {
          key: "Education Level",
          templateIndexes: [0, 1],
          xpath: [
            ".//select[contains(@id, 'education_StudyLevel')]",
            ".//select[contains(@id, 'education_StudyLevel')]"
          ],
          type: _enums.FIELD_TYPE.SELECT,
          delay: 2
        },
        {
          key: "Education Level",
          templateIndexes: [2],
          xpath: ".//select[contains(@id, 'EDUCATION_CUSTOM_728')]",
          type: _enums.FIELD_TYPE.SELECT,
          delay: 2
        },
        {
          key: "Education Status",
          xpath: [".//select[contains(@name, 'EDUCATION_STATUS')]", ".//select[contains(@name, 'EDUCATION_STATUS')]"],
          type: _enums.FIELD_TYPE.SELECT,
          delay: 2
        },
        {
          key: "Type of School",
          templateIndexes: [1],
          xpath: [
            "",
            ".//select[contains(@id, 'education_UDFEducation_txtypeschool') or contains(@name, 'education_UDFEducation_txtypeschool')]",
            ""
          ],
          type: _enums.FIELD_TYPE.SELECT,
          delay: 2
        },
        {
          key: "Graduated",
          templateIndexes: [1],
          xpath: ["", ".//select[contains(@id, 'education_UDFEducation_Graduated')]"],
          type: _enums.FIELD_TYPE.SELECT,
          delay: 2
        },
        {
          key: "Graduated",
          templateIndexes: [2],
          xpath: ".//select[contains(@id, 'EDUCATION_CUSTOM_1036')]",
          type: _enums.FIELD_TYPE.SELECT,
          delay: 2
        },
        {
          key: "Is this a Career Technical Education (CTE/JVS) school.",
          templateIndexes: [0, 1],
          xpath: [".//select[contains(@name, 'Education_OH_CTE')]", ".//select[contains(@name, 'Education_OH_CTE')]"],
          type: _enums.FIELD_TYPE.SELECT,
          delay: 2
        },
        {
          key: "isCurrent",
          alternateKey: "isCurrent",
          xpath: [".//input[contains(@id, 'notCompleted')]", ".//input[contains(@id, 'notCompleted')]"],
          isCheckbox: true,
          type: _enums.FIELD_TYPE.CHECKBOX,
          delay: 2
        },
        {
          key: "Study",
          templateIndexes: [0, 1],
          alternateKey: "Program",
          xpath: [".//input[contains(@id, 'majorName')]", ".//input[contains(@id, 'education_Program')]"],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Major Field of Study",
          templateIndexes: [1],
          alternateKey: "Study",
          xpath: ["", ".//input[contains(@id, 'education_Program')]", ""],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Field of Study/Major",
          templateIndexes: [2],
          alternateKey: "Study",
          xpath: ["", "", ".//input[contains(@id, 'EDUCATION_fieldOfStudy')]"],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "What Was Your Major?",
          alternateKey: "Program",
          xpath: [
            ".//input[contains(@id, 'majorName')]", ".//input[contains(@id, 'education_Program')]",
            ".//input[contains(@id, 'EDUCATION_CUSTOM_1197')]"
          ],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Has this degree been completed",
          xpath: ".//select[contains(@id, 'education_UDFEducation_Degree_32_Completion_32_Status')]",
          type: _enums.FIELD_TYPE.SELECT,
          delay: 2
        },
        {
          key: "Minor",
          xpath: ".//input[contains(@id, 'Minor') or contains(@name, 'Minor')]",
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "StartDate Month",
          alternateKey: "Date From Month",
          xpath: [
            "", ".//select[contains(@name, 'education_startDate.month')]",
            ".//select[contains(@name, 'dateFrom_month')]"
          ],
          type: _enums.FIELD_TYPE.SELECT,
          delay: 2
        },
        {
          key: "StartDate Year",
          alternateKey: "Date From Year",
          xpath: [
            "", ".//select[contains(@name, 'education_startDate.year')]",
            ".//select[contains(@name, 'dateFrom_year')]"
          ],
          type: _enums.FIELD_TYPE.SELECT,
          delay: 2
        },
        {
          key: "EndDate Month",
          alternateKey: "Date To Month",
          xpath: [
            "", ".//select[contains(@name, 'education_endDate.month')]",
            ".//select[contains(@name, 'dateTo_month')]"
          ],
          type: _enums.FIELD_TYPE.SELECT,
          delay: 2
        },
        {
          key: "EndDate Year",
          alternateKey: "Date To Year",
          xpath: [
            "", ".//select[contains(@name, 'education_endDate.year')]",
            ".//select[contains(@name, 'dateTo_year')]"
          ],
          type: _enums.FIELD_TYPE.SELECT,
          delay: 2
        },
        {
          key: "Graduation Date Month",
          alternateKey: "Date To Month",
          xpath: [
            "", ".//select[contains(@name, 'education_graduationDate.month')]",
            ".//select[contains(@name, 'dateTo_month')]"
          ],
          type: _enums.FIELD_TYPE.SELECT,
          delay: 2
        },
        {
          key: "Graduation Date Year",
          alternateKey: "Date To Year",
          xpath: [
            "", ".//select[contains(@name, 'education_graduationDate.year')]",
            ".//select[contains(@name, 'dateTo_year')]"
          ],
          type: _enums.FIELD_TYPE.SELECT,
          delay: 2
        },
        {
          key: "Graduation Date Projected",
          xpath: ["", ".//input[contains(@id, 'education_graduationDateProjected')]"],
          isCheckbox: true,
          delay: 2,
          type: _enums.FIELD_TYPE.CHECKBOX
        },
        {
          key: "Start",
          xpath: [".//input[contains(@id, 'effectiveStart')]", ".//input[contains(@id, 'education_startDate')]"],
          format: startDate => startDate ? (0, _dayjsDefault.default)(startDate).format("YYYY-MM-DD") : "",
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "End",
          xpath: [".//input[contains(@id, 'effectiveEnd')]", ".//input[contains(@id, 'education_UDFEducation')]"],
          format: endDate => endDate ? (0, _dayjsDefault.default)(endDate).format("YYYY-MM-DD") : "",
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "School",
          alternateKey: "Institution",
          xpath: [
            ".//input[contains(@id, 'schoolName')]", ".//input[contains(@id, 'education_Institution')]",
            ".//input[contains(@id, 'EDUCATION_schoolName')]"
          ],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Degree Achieved",
          alternateKey: "Highest Degree Achieved",
          xpath: [
            ".//input[contains(@id, 'degreeAchieved')]", ".//input[contains(@id, 'education_DegreeAchieved')]",
            ".//input[contains(@id, 'EDUCATION_degreeAchieved')]"
          ],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Highest Degree Achieved",
          xpath: [
            ".//select[contains(@id, 'degreeAchieved')]",
            ".//select[contains(@id, 'education_DegreeAchieved')]",
            ".//select[contains(@id, 'EDUCATION_CUSTOM_728')]"
          ],
          type: _enums.FIELD_TYPE.SELECT,
          delay: 2
        },
        {
          key: "I have obtained this degree",
          xpath: [
            ".//select[contains(@id, 'UDFEducation_LP_EDU_GRAD1')]",
            ".//select[contains(@id, 'UDFEducation_LP_EDU_GRAD1')]",
            ".//select[contains(@id, 'UDFEducation_LP_EDU_GRAD1')]"
          ],
          type: _enums.FIELD_TYPE.DROPDOWN,
          delay: 2
        },
        {
          key: "Country",
          xpath: ".//input[contains(@id, 'countryCode') or contains(@name, 'Country')]",
          type: _enums.FIELD_TYPE.DROPDOWN,
          delay: 2
        },
        {
          key: "City",
          xpath: ".//input[contains(@id, 'education_OtherInstitutionCity')]",
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Country",
          xpath: [
            ".//input[contains(@id, 'countryCode') or contains(@name, 'Country')]",
            ".//select[contains(@id, 'education_OtherInstitutionLocation-0')]"
          ],
          type: _enums.FIELD_TYPE.DROPDOWN,
          delay: 2
        },
        {
          key: "State / Province",
          xpath: ".//input[contains(@id, 'StateProvince') or contains(@name, 'StateProvince')]",
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "State/Territory",
          templateIndexes: [2],
          xpath: ".//select[contains(@id, 'EDUCATION_state')]",
          type: _enums.FIELD_TYPE.SELECT,
          delay: 2
        },
        {
          key: "Did You Graduate?",
          xpath: [
            ".//select[contains(@id, 'EDUCATION_didYouGraduate')]",
            ".//select[contains(@name, 'EDUCATION_CUSTOM_1196')]",
            ".//select[contains(@id, 'EDUCATION_CUSTOM_1196')]"
          ],
          type: _enums.FIELD_TYPE.SELECT,
          delay: 2
        },
        {
          key: "City",
          xpath: [
            "", ".//input[contains(@id, 'City') or contains(@name, 'City')]",
            ".//input[contains(@id, 'EDUCATION_city')]", ".//input[contains(@id, 'EDUCATION_city')]"
          ],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Years Completed",
          templateIndexes: [2],
          xpath: ["", "", ".//input[contains(@id, 'EDUCATION_CUSTOM_1035')]"],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "G.P.A",
          alternateKey: "gpa",
          xpath: ".//input[contains(@id, 'GPA') or contains(@name, 'GPA')]",
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        }
      ]
    },
    workExperience: {
      key: "workExperience",
      container: [
        "//div[contains(@test-id, 'work-history')]",
        "//span[@class=\"blockpanel\" and .//span[contains(., 'Work Experience')]]",
        "//div[contains(@aria-label, 'Work History')]"
      ],
      snapshot: [
        ".//div[contains(@class, 'employment-template')]",
        "//fieldset[.//span[contains(., 'Work Experience')]]",
        "//div[contains(@class, 'employment-template')]"
      ],
      addButton: [
        '//a[@aria-label="Add Work History" and not(@disabled="disabled")]',
        '//span[contains(@id, "AddWorkExperience")]', '//a[contains(@class, "add-work-trigger")]'
      ],
      saveButton: [
        '//a[contains(@class, "save-edit-trigger")]', '//a[contains(@class, "save-edit-trigger")]',
        './/following-sibling::div[contains(@class, "oracletaleocwsv2-btn-grouped")]//a[contains(@class, "save-edit-trigger") and @aria-label="Save"]'
      ],
      fields: [
        {
          key: "Title",
          alternateKey: "jobTitle",
          xpath: [
            ".//input[contains(@id, 'WORK_HISTORY_jobTitle')]",
            ".//input[contains(@id, 'experience_JobFunction')]",
            ".//input[contains(@id, 'WORK_HISTORY_jobTitle')]"
          ],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Job Title",
          templateIndexes: [0, 1],
          alternateKey: "jobTitle",
          xpath: [
            ".//input[contains(@id, 'WORK_HISTORY_jobTitle')]", ".//input[contains(@id, 'JOB_TITLE')]",
            ".//input[contains(@id, 'WORK_HISTORY_jobTitle')]"
          ],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Job Title",
          alternateKey: "jobTitle",
          xpath: [
            ".//input[contains(@id, 'ES2_BGC_UDF04')]", ".//input[contains(@id, 'ES2_BGC_UDF04')]",
            ".//input[contains(@id, 'ES2_BGC_UDF04')]"
          ],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Position Title",
          templateIndexes: [1],
          alternateKey: "Title",
          xpath: [
            "",
            ".//input[contains(@id, 'experience_JobFunction') or contains(@id, 'experience_UDFExperience_Position_32_Title')]",
            ""
          ],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Job Function",
          alternateKey: "Job Function / Title",
          xpath: [
            ".//input[contains(@id, 'WORK_HISTORY_jobTitle')]",
            ".//input[contains(@name, 'experience_JobFunction')]",
            ".//input[contains(@id, 'experience_JobFunction')]"
          ],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "okToContact",
          alternateKey: "Ok To Contact",
          xpath: [
            ".//input[contains(@id, 'WORK_HISTORY_okToContact')]", ".//input[contains(@name, 'okToContact')]",
            ".//input[contains(@id, 'okToContact')]"
          ],
          isCheckbox: true,
          delay: 2,
          type: _enums.FIELD_TYPE.CHECKBOX
        },
        {
          key: "isCurrent",
          alternateKey: "Current Job",
          xpath: [".//input[contains(@id, 'isCurrent')]", ".//input[contains(@id, 'experience_CurrentEmployer')]", ""],
          isCheckbox: true,
          delay: 2,
          type: _enums.FIELD_TYPE.CHECKBOX
        },
        {
          key: "Job Schedule",
          xpath: [
            ".//input[contains(@id, 'UDFExperience_Job_32_Schedule')]",
            ".//input[contains(@id, 'UDFExperience_Job_32_Schedule')]",
            ".//input[contains(@id, 'UDFExperience_Job_32_Schedule')]"
          ],
          isCheckbox: true,
          delay: 2,
          type: _enums.FIELD_TYPE.RADIOGROUP
        },
        {
          key: "The supervisor may be contacted",
          xpath: [".//input[contains(@id, 'experience_PermissionToContact')]"],
          isCheckbox: true,
          delay: 2,
          type: _enums.FIELD_TYPE.CHECKBOX
        },
        {
          key: "The supervisor may be contacted",
          xpath: [
            ".//input[contains(@id, 'experience_PermissionToContact')]",
            ".//select[contains(@name, 'UDFExperience_tgh_contact_supervisor')]"
          ],
          isCheckbox: false,
          delay: 2,
          type: _enums.FIELD_TYPE.SELECT
        },
        {
          key: "Employer Name",
          templateIndexes: [0, 1],
          alternateKey: "Employer",
          xpath: [
            ".//input[contains(@id, 'companyName')]", ".//input[contains(@id, 'experience_Employer')]",
            ".//input[contains(@id, 'WORK_EMPLOYER') or contains(@id, 'companyName')]"
          ],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Company Name",
          alternateKey: "Company",
          xpath: [
            ".//input[contains(@id, 'companyName')]", ".//input[contains(@id, 'experience_Employer')]",
            ".//input[contains(@id, 'WORK_EMPLOYER') or contains(@id, 'companyName')]"
          ],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Current or Final Wage",
          alternateKey: "Final Wage",
          xpath: [
            ".//input[contains(@id, 'WORK_HISTORY_finalRateOfPay')]",
            ".//input[contains(@id, 'finalRateOfPay')]", ""
          ],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Wage Type",
          xpath: [".//select[contains(@id, 'WORK_HISTORY_CUSTOM_775')]", "", ""],
          type: _enums.FIELD_TYPE.SELECT,
          delay: 2
        },
        {
          key: "Job Type",
          xpath: ["", ".//select[contains(@id, 'experience_UDFExperience_txjobtype')]", ""],
          type: _enums.FIELD_TYPE.SELECT,
          delay: 2
        },
        {
          key: "If supervisory, number of employees you supervised?",
          xpath: ["", ".//input[contains(@id, 'experience_UDFExperience_txsupervnum')]", ""],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "BeginDate Month",
          alternateKey: "Date From Month",
          xpath: [
            ".//input[contains(@name, 'workDateFrom_month')]",
            ".//select[contains(@name, 'experience_BeginDate.month')]",
            ".//select[contains(@name, 'workDateFrom_month')]"
          ],
          type: _enums.FIELD_TYPE.SELECT,
          delay: 2
        },
        {
          key: "BeginDate Year",
          alternateKey: "Date From Year",
          xpath: [
            ".//input[contains(@name, 'workDateFrom_year')]",
            ".//select[contains(@name, 'experience_BeginDate.year')]",
            ".//select[contains(@name, 'workDateFrom_year')]"
          ],
          type: _enums.FIELD_TYPE.SELECT,
          delay: 2
        },
        {
          key: "EndDate Month",
          alternateKey: "Date To Month",
          xpath: [
            ".//input[contains(@name, 'workDateTo_month')]",
            ".//select[contains(@name, 'experience_EndDate.month')]",
            ".//select[contains(@name, 'workDateTo_month')]"
          ],
          type: _enums.FIELD_TYPE.SELECT,
          delay: 2
        },
        {
          key: "EndDate Year",
          alternateKey: "Date To Year",
          xpath: [
            ".//input[contains(@name, 'workDateTo_year')]",
            ".//select[contains(@name, 'experience_EndDate.year')]",
            ".//select[contains(@name, 'workDateTo_year')]"
          ],
          type: _enums.FIELD_TYPE.SELECT,
          delay: 2
        },
        {
          key: "Hours Worked per Week",
          xpath: ["", ".//input[contains(@id, 'experience_UDFExperience_txnumhours')]", ""],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Start",
          xpath: ".//input[contains(@id, 'effectiveStart')]",
          format: startDate => startDate
            ? (2 === startDate.split("-").length && (startDate += "-01"),
              (0, _dayjsDefault.default)(startDate).format("YYYY-MM-DD"))
            : "",
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "End",
          xpath: ".//input[contains(@id, 'effectiveEnd')]",
          format: endDate => endDate
            ? (2 === endDate.split("-").length && (endDate += "-01"),
              (0, _dayjsDefault.default)(endDate).format("YYYY-MM-DD"))
            : "",
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Company City State",
          templateIndexes: [2],
          xpath: ".//input[contains(@id, 'WORK_HISTORY_companyCityState')]",
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Company Phone",
          templateIndexes: [2],
          xpath: ".//input[contains(@id, 'WORK_HISTORY_companyPhone')]",
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "State/Province",
          alternateKey: "State",
          xpath: [
            ".//input[contains(@id, 'stateCode')]", ".//input[contains(@id, 'State')]",
            ".//input[contains(@id, 'State')]"
          ],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Address Line 1",
          alternateKey: "location",
          xpath: ".//input[contains(@name, 'Address1')]",
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "City",
          templateIndexes: [1],
          alternateKey: "City",
          xpath: ["", ".//input[contains(@id, 'experience_UDFExperience_txcity') or contains(@id, 'City')]", ""],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "City",
          alternateKey: "City",
          xpath: [".//input[contains(@name, 'City')]", "", ".//input[contains(@id, 'City')]"],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "State",
          templateIndexes: [1],
          alternateKey: "State/Province",
          xpath: [
            "",
            ".//input[contains(@id, 'experience_UDFExperience_txstate') or contains(@name, 'experience_UDFExperience_txstate') or contains(@id, 'UDFExperience_txstate')]",
            ""
          ],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "State/Province",
          templateIndexes: [1],
          alternateKey: "State",
          xpath: [
            "",
            ".//input[contains(@id, 'experience_UDFExperience_txstate') or contains(@name, 'experience_UDFExperience_txstate') or contains(@id, 'UDFExperience_txstate')]",
            ""
          ],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Division / Dept.",
          alternateKey: "Division",
          xpath: ".//input[contains(@name, 'DivisionDept')]",
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Supervisor",
          alternateKey: "Direct Supervisor",
          xpath: [
            ".//input[contains(@name, 'SupervisorName')]", ".//input[contains(@name, 'SUPERVISOR')]",
            ".//input[contains(@name, 'directSupervisor')]"
          ],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Supervisor's Name",
          alternateKey: "Supervisor",
          xpath: [
            ".//input[contains(@name, 'SupervisorName')]",
            ".//input[contains(@name, 'experience_Supervisor')]",
            ".//input[contains(@name, 'directSupervisor')]"
          ],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Reason for Leaving",
          alternateKey: "Reason For Leaving",
          xpath: [
            ".//input[contains(@name, 'WORK_HISTORY_reasonForLeaving')]",
            ".//input[contains(@name, 'UDFExperience_tgh_reason')]",
            ".//input[contains(@name, 'Reason_Leaving')]"
          ],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Specific reason for leaving (If current job, type NA)",
          alternateKey: "Reason For Leaving",
          xpath: ["", ".//textarea[contains(@id, 'experience_UDFExperience_txleavereasn')]", ""],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Summary of experience including special training/skills/qualifications you have used in the performance of this job",
          templateIndexes: [1],
          alternateKey: "jobDescriptions",
          xpath: [
            "",
            ".//textarea[contains(@id, 'experience_UDFExperience_SUM_EXP') or contains(@id, 'experience_Responsibility')]",
            ""
          ],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Supervisor's Title",
          templateIndexes: [1],
          xpath: ["", ".//input[contains(@id, 'experience_supervisorTitle')]", ""],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Supervisor Title",
          templateIndexes: [2],
          alternateKey: "Supervisor's Title",
          xpath: ".//input[contains(@id, 'WORK_HISTORY_supervisorTitle')]",
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Supervisor's Phone",
          templateIndexes: [1],
          xpath: ["", ".//input[contains(@id, 'experience_SupervisorPhone')]", ""],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Supervisor's Email Address",
          templateIndexes: [1],
          xpath: ["", ".//input[contains(@id, 'experience_SupervisorEmail')]", ""],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Reason for Leaving",
          alternateKey: "Specific reason for leaving (If current job, type NA)",
          xpath: [
            ".//select[contains(@name, 'WORK_HISTORY_reasonForLeaving')]",
            ".//input[contains(@name, 'UDFExperience_tgh_reason')]",
            ".//select[contains(@name, 'reasonForLeaving')]"
          ],
          type: _enums.FIELD_TYPE.SELECT,
          delay: 2
        },
        {
          key: "Reason for Leaving",
          alternateKey: "Reason For Leaving",
          xpath: [
            ".//input[contains(@name, 'WORK_HISTORY_reasonForLeaving')]",
            ".//input[contains(@name, 'UDFExperience_tgh_reason')]",
            ".//input[contains(@name, 'Reason_Leaving')]"
          ],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Name During Employment",
          xpath: [
            ".//input[contains(@name, 'NameWhileEmployed')]", ".//input[contains(@name, 'NameWhileEmployed')]",
            ".//input[contains(@name, 'NameWhileEmployed')]"
          ],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Duties and Responsibilities",
          alternateKey: "Achievements",
          xpath: [
            ".//textarea[contains(@name, 'WORK_HISTORY_jobDescription')]",
            ".//textarea[contains(@id, 'experience_Responsibility')]"
          ],
          xpath2: ".//textarea[contains(@name, 'WORK_HISTORY_jobDescription')]",
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Achievements",
          alternateKey: "Duties/Responsibilities",
          xpath: [
            ".//textarea[contains(@name, 'WORK_HISTORY_jobDescription')]",
            ".//textarea[contains(@id, 'experience_Responsibility')]"
          ],
          xpath2: ".//textarea[contains(@name, 'WORK_HISTORY_jobDescription')]",
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Job Duties",
          alternateKey: "Duties and Responsibilities",
          xpath: [
            ".//textarea[contains(@name, 'WORK_HISTORY_jobDescription')]",
            ".//textarea[contains(@name, 'experience_Responsibility')]"
          ],
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        },
        {
          key: "Description",
          templateIndexes: [2],
          alternateKey: "jobDescriptions",
          xpath: ".//textarea[contains(@name, 'WORK_HISTORY_jobDescription') or contains(@id, 'WORK_HISTORY_jobDescription')]",
          type: _enums.FIELD_TYPE.TEXT,
          delay: 2
        }
      ]
    }
  },
  RESUME_SECTION_ROOT_SELECTORS = [
    "div.oracletaleocwsv2-dynamic-content.oracletaleocwsv2-dynamic-content-resume",
    'div[id*="AttachedFilesBlock"]', "span.textindentpanel"
  ],
  CWS_V2_RESUME_INPUT_SELECTOR = 'input[type="file"]#resume[name="resume"]',
  CWS_V2_RESUME_LAUNCHER_SELECTOR = 'input[type="file"][name="resume_template"], a[aria-label="Add Resume"]',
  ATTACHED_FILES_INPUT_SELECTOR = 'input[type="file"][id*="AttachedFilesBlock-uploadedFile"], input[type="file"][name*="AttachedFilesBlock-uploadedFile"]',
  RESUME_PARSING_INPUT_SELECTOR = 'input[type="file"][id*="ResumeParsingBlock-UploadResumeBlock-ResumeUploadInputFile"], input[type="file"][name*="ResumeParsingBlock-UploadResumeBlock-ResumeUploadInputFile"]',
  RESUME_UPLOAD_INPUT_SELECTOR = 'input[type="file"][id*="ResumeUploadInputFile"], input[type="file"][name*="ResumeUploadInputFile"]',
  RESUME_FILE_INPUT_SELECTOR = [
    CWS_V2_RESUME_INPUT_SELECTOR, ATTACHED_FILES_INPUT_SELECTOR, RESUME_PARSING_INPUT_SELECTOR,
    RESUME_UPLOAD_INPUT_SELECTOR
  ].join(", ");
function isTaleoDisplayNone(element) {
  if (!(element instanceof HTMLElement)) return false;
  let hasHiddenClass = element.classList.contains("oracletaleocwsv2-snapshot-display-none")
    || element.classList.contains("oracletaleocwsv2-display-none");
  if (!hasHiddenClass) return false;
  let computedStyle = window.getComputedStyle(element);
  return "none" === computedStyle.display || "hidden" === computedStyle.visibility
}
function isElementVisible(element) {
  if (!(element instanceof HTMLElement)) return false;
  let currentElement = element;
  for (; currentElement;) {
    if (currentElement.hidden || "true" === currentElement.getAttribute("aria-hidden") || isTaleoDisplayNone(currentElement)) return false;
    let computedStyle = window.getComputedStyle(currentElement);
    if ("none" === computedStyle.display || "hidden" === computedStyle.visibility) return false;
    currentElement = currentElement.parentElement
  }
  return true
}
function findVisibleInput(selector, root = document) {
  let inputs = Array.from(root.querySelectorAll(selector)).filter(element => element instanceof HTMLInputElement);
  return inputs.find(input => isElementVisible(input)) || inputs.find(input => isElementVisible(input.parentElement)) || null
}
function findActiveResumeStep() {
  let activeSteps = Array.from(document.querySelectorAll('.oracletaleocwsv2-step.oracletaleocwsv2-active[id^="step-"]'))
    .filter(element => element instanceof HTMLElement);
  for (let step of activeSteps) {
    let stepTitleElement = step.querySelector(".oracletaleocwsv2-step-title .title"),
      embeddedTitleInput = step.querySelector('input[name="embeddedPageStepTitle"]'),
      stepTitle = stepTitleElement?.textContent?.trim() || embeddedTitleInput?.value?.trim() || "",
      resumeContent = step.querySelector("div.oracletaleocwsv2-dynamic-content.oracletaleocwsv2-dynamic-content-resume"),
      hasResumeInput = !!resumeContent?.querySelector([CWS_V2_RESUME_INPUT_SELECTOR, CWS_V2_RESUME_LAUNCHER_SELECTOR].join(", "));
    if (resumeContent && (/resume and questions/i.test(stepTitle) || hasResumeInput)) return step
  }
  return null
}
function findActiveResumeContent() {
  let resumeStep = findActiveResumeStep();
  return resumeStep
    ? resumeStep.querySelector("div.oracletaleocwsv2-dynamic-content.oracletaleocwsv2-dynamic-content-resume")
    : null
}
function findResumeLauncher() {
  let resumeContent = findActiveResumeContent(),
    addResumeButton = resumeContent?.querySelector('a[aria-label="Add Resume"]');
  return resumeContent && addResumeButton && isElementVisible(addResumeButton)
    ? { root: resumeContent, addResumeButton: addResumeButton }
    : null
}
async function waitForResumeLauncher() {
  let launcher = null,
    isReady = await (0, _observer.waitForCondition)(
      () => !!(launcher = findResumeLauncher()),
      { timeout: 4e3, interval: 100, observeTarget: document.body }
    );
  return isReady ? launcher : null
}
function isInputEnabled(input) {
  return !!input && !input.disabled
}
function isUsableFileInput(input) {
  let parentElement = input?.parentElement ?? null;
  return !!input && !input.disabled && (isElementVisible(input) || isElementVisible(parentElement))
}
function findResumeSectionRoot(input) {
  let currentElement = input;
  for (; currentElement;) {
    if (RESUME_SECTION_ROOT_SELECTORS.some(selector => currentElement.matches(selector))) return currentElement;
    currentElement = currentElement.parentElement
  }
  return input.parentElement
}
function findResumeUploadTarget() {
  let resumeContent = findActiveResumeContent(),
    cwsV2Input = resumeContent ? findVisibleInput(CWS_V2_RESUME_INPUT_SELECTOR, resumeContent) : null;
  if (isInputEnabled(cwsV2Input)) return {
    input: cwsV2Input,
    template: "cwsv2",
    root: findResumeSectionRoot(cwsV2Input)
  };
  let attachedFilesInput = findVisibleInput(ATTACHED_FILES_INPUT_SELECTOR);
  if (isUsableFileInput(attachedFilesInput)) return {
    input: attachedFilesInput,
    template: "attached-files",
    root: findResumeSectionRoot(attachedFilesInput)
  };
  let resumeParsingInput = findVisibleInput(RESUME_PARSING_INPUT_SELECTOR);
  if (isUsableFileInput(resumeParsingInput)) return {
    input: resumeParsingInput,
    template: "resume-parsing",
    root: findResumeSectionRoot(resumeParsingInput)
  };
  let resumeUploadInput = findVisibleInput(RESUME_UPLOAD_INPUT_SELECTOR);
  return isUsableFileInput(resumeUploadInput)
    ? {
      input: resumeUploadInput,
      template: "resume-upload",
      root: findResumeSectionRoot(resumeUploadInput)
    }
    : null
}
async function expandCwsV2ResumeUploadTarget() {
  let launcher = await waitForResumeLauncher();
  if (!launcher)
    return console.warn("[TaleoResumeUpload] failed", { reason: "cws-v2-resume-launcher-not-ready" }),
      null;
  let{ root: root, addResumeButton: addResumeButton } = launcher;
  console.info("[TaleoResumeUpload] cws-v2-expand", { action: "add-resume" }),
    triggerClick(addResumeButton);
  let isInputReady = await (0, _observer.waitForCondition)(
    () => isInputEnabled(findVisibleInput(CWS_V2_RESUME_INPUT_SELECTOR, root)),
    { timeout: 2e3, interval: 100, observeTarget: root }
  );
  if (!isInputReady)
    return console.warn("[TaleoResumeUpload] failed", { reason: "cws-v2-resume-input-not-ready" }),
      null;
  let resumeInput = findVisibleInput(CWS_V2_RESUME_INPUT_SELECTOR, root);
  return isInputEnabled(resumeInput) ? {
    input: resumeInput,
    template: "cwsv2",
    root: findResumeSectionRoot(resumeInput)
  } : null
}
function findResumeCommitButton(uploadTarget) {
  let root = uploadTarget.root || document;
  return "attached-files" === uploadTarget.template
    ? root.querySelector('input[type="button"][id*="AttachedFilesBlock-attachFileCommand"], input[type="button"][name*="AttachedFilesBlock-attachFileCommand"], input[type="button"][title*="Attach the file"], input[type="button"][value="Attach"]')
      || (0, _xpath.getFirstOrderedNode)(
        "//input[@type=\"button\" and (contains(@id, 'AttachedFilesBlock-attachFileCommand') or contains(@name, 'AttachedFilesBlock-attachFileCommand') or @title='Attach the file' or @value='Attach')]",
        root
      )
    : "cwsv2" === uploadTarget.template || "resume-upload" === uploadTarget.template
      ? root.querySelector('a[aria-label="Save"]')
        || (0, _xpath.getFirstOrderedNode)(
          '//a[@aria-label="Save" and not(@disabled="disabled")]',
          root
        )
      : null
}
function assignInputFiles(input, files) {
  let filesSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "files")?.set;
  return filesSetter ? filesSetter.call(input, files) : input.files = files,
    !!input.files?.length
}
let SAVE_TIME_LOCAL_FORM_SELECTOR = "body > form#saveTimeLocalForm",
  CWS_V2_RESUME_CONTENT_SELECTOR = RESUME_SECTION_ROOT_SELECTORS[0],
  ALLOWED_RESUME_EXTENSIONS = [".pdf", ".doc", ".docx", ".rtf", ".txt"];
function getTaleoApplyRequisitionUrl() {
  let url = new URL(location.href),
    hostPrefix = /^(ph[a-z])\.tbe\.taleo\.net$/.exec(url.hostname)?.[1],
    pathPrefix = /^\/(ph[a-z]\d{2})\/ats\/careers\/v2\/applyRequisition$/.exec(url.pathname)?.[1];
  return "https:" === url.protocol
    && !url.port
    && !url.username
    && !url.password
    && hostPrefix
    && pathPrefix?.startsWith(hostPrefix)
    ? url
    : null
}
function findSaveTimeUploadButton() {
  let activeSteps = document.querySelectorAll('form#TBE_theForm .oracletaleocwsv2-step.oracletaleocwsv2-active[id^="step-"]');
  if (1 !== activeSteps.length) return null;
  let activeStep = activeSteps[0],
    uploadButton = activeStep.querySelector('.uploadProfileFormGroup button#uploadButtonProfile[type="button"][aria-label="Upload resume"]');
  return !uploadButton
    || uploadButton.matches(":disabled, [aria-disabled='true']")
    || !isElementVisible(uploadButton)
    || document.querySelector(`${CWS_V2_RESUME_CONTENT_SELECTOR} .oracletaleocwsv2-instance[data-type="resume"], #uploadButtonProfile ~ .resumeSavedMessage`)
    || Array.from(activeStep.querySelectorAll("input:not([type=hidden]), select, textarea"))
      .some(isFieldDirty)
    ? null
    : uploadButton
}
function isFieldDirty(field) {
  if (field instanceof HTMLSelectElement) {
    let options = Array.from(field.options),
      defaultSelectedOptions = options.filter(option => option.defaultSelected);
    if (field.multiple) return options.some(option => option.selected !== option.defaultSelected);
    let defaultOption = defaultSelectedOptions[defaultSelectedOptions.length - 1]
      ?? (field.size <= 1 ? options.find(option => !option.matches(":disabled")) : undefined);
    return field.selectedIndex !== (defaultOption?.index ?? -1)
  }
  return field instanceof HTMLInputElement && /^(checkbox|radio)$/.test(field.type)
    ? field.checked !== field.defaultChecked
    : field.value !== field.defaultValue
}
function isExpectedAttachResumeForm(form, applyUrl) {
  let actionUrl;
  try {
    actionUrl = new URL(form.action)
  } catch {
    return false
  }
  return actionUrl.origin === applyUrl.origin
    && !actionUrl.username
    && !actionUrl.password
    && actionUrl.pathname === applyUrl.pathname.replace(/applyRequisition$/, "attachResume")
    && "post" === form.method
    && "multipart/form-data" === form.enctype
    && (!form.target || "_self" === form.target)
    && "true" === actionUrl.searchParams.getAll("fileAttaching").join()
    && ["org", "cws", "rid"].every(paramName => {
      let expectedValues = applyUrl.searchParams.getAll(paramName),
        actualValues = actionUrl.searchParams.getAll(paramName);
      return 1 === expectedValues.length && !!expectedValues[0] && 1 === actualValues.length && actualValues[0] === expectedValues[0]
    })
}
async function startTaleoSaveTimeResumeUpload(resumeInfo) {
  let resumeData;
  let applyUrl = getTaleoApplyRequisitionUrl();
  if (!applyUrl || !findSaveTimeUploadButton() || document.querySelector(SAVE_TIME_LOCAL_FORM_SELECTOR)) return false;
  try {
    resumeData = await (0, _answer.fetchPdfAsBlob)(resumeInfo)
  } catch {
    return (0, _cancellation.checkpoint)(), false
  }
  (0, _cancellation.checkpoint)();
  let resumeFile = resumeData?.files?.[0],
    fileExtension = resumeFile && /\.[^.]+$/.exec(resumeFile.name)?.[0];
  if (!resumeFile
    || 0 === resumeFile.size
    || resumeFile.size > 10485760
    || !fileExtension
    || !ALLOWED_RESUME_EXTENSIONS.includes(fileExtension)) return false;
  let uploadButton = findSaveTimeUploadButton();
  if (!uploadButton || applyUrl.href !== location.href || document.querySelector(SAVE_TIME_LOCAL_FORM_SELECTOR)) return false;
  let preventFileDialogClick = event => {
    event.target instanceof HTMLInputElement
      && event.target.matches(`${SAVE_TIME_LOCAL_FORM_SELECTOR} ${CWS_V2_RESUME_INPUT_SELECTOR}`)
      && event.preventDefault()
  };
  document.addEventListener("click", preventFileDialogClick, true);
  try {
    uploadButton.click()
  } finally {
    document.removeEventListener("click", preventFileDialogClick, true)
  }
  let saveTimeForm = document.querySelector(SAVE_TIME_LOCAL_FORM_SELECTOR),
    fileInput = saveTimeForm?.querySelector(CWS_V2_RESUME_INPUT_SELECTOR);
  return !(!saveTimeForm
      || !fileInput
      || fileInput.form !== saveTimeForm
      || fileInput.matches(":disabled")
      || fileInput.files?.length)
    && !!isExpectedAttachResumeForm(saveTimeForm, applyUrl)
    && !!fileInput.accept.split(",").map(acceptType => acceptType.trim()).includes(fileExtension)
    && !!assignInputFiles(fileInput, resumeData.files)
    && (fileInput.dispatchEvent(new Event("change", { bubbles: true })),
      true)
}
function getUploadedResumeName(root) {
  let accordionTitle = root.querySelector(".oracletaleocwsv2-accordion-head .oracletaleocwsv2-head-title"),
    uploadedResumeInput = root.querySelector('input[name="uploaded_resume"], #uploaded_resume');
  return accordionTitle?.textContent?.trim() || uploadedResumeInput?.value?.trim() || ""
}
function isButtonEnabled(button) {
  return !!button
    && "disabled" !== button.getAttribute("disabled")
    && !button.hasAttribute("disabled")
    && "true" !== button.getAttribute("aria-disabled")
}
async function waitForResumeUploadReady(uploadTarget, fileName) {
  if ("cwsv2" === uploadTarget.template) {
    let root = uploadTarget.root || document;
    return (0, _observer.waitForCondition)(
      () => {
        let currentFileName = uploadTarget.input.files?.[0]?.name?.trim() || getUploadedResumeName(root),
          commitButton = findResumeCommitButton(uploadTarget);
        return !!currentFileName
          && (currentFileName === fileName || currentFileName.includes(fileName) || fileName.includes(currentFileName))
          && isButtonEnabled(commitButton)
      },
      { timeout: 3e3, interval: 100, observeTarget: root }
    )
  }
  return (0, _observer.waitForCondition)(
    () => uploadTarget.input.files?.[0]?.name === fileName,
    { timeout: 1500, interval: 100 }
  )
}
async function waitForResumeCommitted(uploadTarget, fileName) {
  if ("cwsv2" !== uploadTarget.template) return true;
  let root = uploadTarget.root || document;
  return (0, _observer.waitForCondition)(
    () => {
      let uploadedName = getUploadedResumeName(root);
      return !!uploadedName && (uploadedName === fileName || uploadedName.includes(fileName) || fileName.includes(uploadedName))
    },
    { timeout: 4e3, interval: 150, observeTarget: root }
  )
}
function isResumeFileInput(element) {
  return element instanceof HTMLInputElement && "file" === element.type && element.matches(RESUME_FILE_INPUT_SELECTOR)
}
function normalizeValues(value) {
  return (Array.isArray(value) ? value : [value]).map(item => String(item ?? "").trim()).filter(Boolean)
}
function getMonthVariants(value) {
  let text = String(value ?? "").trim();
  if (!text) return [];
  let variants = new Set([text]),
    parsedMonth = (0, _dayjsDefault.default)(text, ["MMMM", "MMM"], true);
  return parsedMonth.isValid()
    && (variants.add(String(parsedMonth.month() + 1)),
      variants.add(String(parsedMonth.month() + 1).padStart(2, "0"))),
    Array.from(variants)
}
function isBooleanCheckboxMatch(value, checkboxLabel, fieldLabel) {
  return "true" === value.toLowerCase() && "yes" === checkboxLabel.toLowerCase()
    || "false" === value.toLowerCase() && "no" === checkboxLabel.toLowerCase()
    || checkboxLabel.includes("have read") && "true" === value.toLowerCase()
    || (0, _answer.isMatched)(checkboxLabel, fieldLabel) && "true" === value.toLowerCase()
}
function isDropdownOptionMatch(optionText, value) {
  return optionText.toLowerCase() === value.toLowerCase()
    || "yes" === optionText.toLowerCase() && ("true" === value.toLowerCase() || "1" === value)
    || "no" === optionText.toLowerCase() && ("false" === value.toLowerCase() || "0" === value)
}
function getCheckboxLabelText(checkbox) {
  let labelElement = null,
    antLabel = (0, _xpath.getFirstOrderedNode)("./ancestor::label[contains(@class, 'ant-')]", checkbox),
    forLabel = document.querySelector(`[for="${checkbox.id}"]`);
  return labelElement = antLabel || forLabel,
    "agreeCheckbox" === checkbox.id && (labelElement = document.querySelector(`#${checkbox.id}Label`)),
    labelElement?.innerText?.toLowerCase().trim() || ""
}
function isDatepickerInput(element) {
  return "INPUT" === element.tagName
    && (element.classList.contains("oracletaleocwsv2-datepicker-trigger")
      || /M\/D\/Y/i.test(element.getAttribute("placeholder") || ""))
}
function getClassicDateFieldName(fieldKey) {
  return "BeginDate Month" === fieldKey || "BeginDate Year" === fieldKey
    ? "BeginDate"
    : "EndDate Month" === fieldKey || "EndDate Year" === fieldKey ? "EndDate" : null
}
function getEntryDateValue(dateFieldName, entry) {
  return "BeginDate" === dateFieldName
    ? String(entry.Start || entry["Start Date"] || "").trim()
    : String(entry.End || entry["End Date"] || "").trim()
}
function findHiddenDateInput(recordNode, dateFieldName) {
  return Array.from(recordNode.querySelectorAll(`input[type="hidden"][id*="${dateFieldName}"], input[type="hidden"][name*="${dateFieldName}"]`))
      .find(input => {
        if (!(input instanceof HTMLInputElement)) return false;
        let inputId = input.id || "",
          inputName = input.getAttribute("name") || "";
        return inputId.includes(dateFieldName) || inputName.includes(dateFieldName)
      })
    || null
}
function setNativeValue(input, value) {
  let prototype = Object.getPrototypeOf(input),
    valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  valueSetter ? valueSetter.call(input, value) : input.value = value
}
function clickVisibleElement(element) {
  element
    && isElementVisible(element)
    && (element.focus?.(),
      element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
      element.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
      element.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })))
}
function findDateTimeWrapper(input) {
  return input.closest("span.input-date-time") || input.parentElement?.querySelector("span.input-date-time")
}
function findDateDisplayElement(wrapper) {
  return wrapper?.querySelector(".input-date-time-text") || wrapper?.querySelector('[id$=".display"]')
}
function findCalendarPopup(displayId) {
  let candidateIds = [displayId, displayId?.replace(/\.display$/, "-table")].filter(Boolean);
  for (let candidateId of candidateIds) {
    let calendarElement = document.getElementById(candidateId);
    if (calendarElement && isElementVisible(calendarElement)) return calendarElement
  }
  let calendarSelectors = [
    'table[id$="-table"]', '[id*="calendar"]', '[id*="Calendar"]', '[class*="calendar"]',
    '[class*="Calendar"]', '[class*="datepicker"]', '[class*="date-picker"]', '[class*="DatePicker"]',
    '[class*="datePopup"]', '[class*="popup"][class*="date"]'
  ];
  return Array.from(document.querySelectorAll(calendarSelectors.join(", ")))
    .find(element => element instanceof HTMLElement && isElementVisible(element) && !!element.querySelector("a, button, td, select"))
}
function getCalendarCaption(calendar) {
  return calendar.querySelector("caption")?.textContent?.trim()
    || calendar.querySelector("th.title")?.textContent?.trim()
    || ""
}
function parseCalendarCaption(caption) {
  let match = caption.trim()
    .match(/^(January|February|March|April|May|June|July|August|September|October|November|December),\s*(\d{4})$/i);
  if (!match) return null;
  let monthNames = [
      "january", "february", "march", "april", "may", "june", "july", "august", "september", "october",
      "november", "december"
    ],
    monthIndex = monthNames.indexOf(match[1].toLowerCase());
  return monthIndex < 0 ? null : { month: monthIndex, year: Number(match[2]) }
}
function isDisabledDayCell(cell) {
  let className = "string" == typeof cell.className ? cell.className.toLowerCase() : "",
    ariaDisabled = cell.getAttribute("aria-disabled");
  return className.includes("disabled")
    || className.includes("othermonth")
    || className.includes("outside")
    || "true" === ariaDisabled
    || cell.hasAttribute("disabled")
}
function findDayCell(calendar, day) {
  let dayText = String(day);
  return Array.from(calendar.querySelectorAll("td.day, td.day.weekend"))
    .find(cell => {
      if (!(cell instanceof HTMLElement) || !isElementVisible(cell) || isDisabledDayCell(cell)) return false;
      let cellText = cell.textContent?.trim() || "";
      return cellText === dayText && "TD" === cell.tagName
    })
}
function findCalendarControl(calendar, controlSuffix) {
  return calendar.querySelector(`[id$="${controlSuffix}"]`)
    || Array
      .from(calendar.querySelectorAll("a, th, td"))
      .filter(element => element instanceof HTMLElement && isElementVisible(element))
      .find(candidate => {
        let candidateId = candidate.id || "",
          candidateText = candidate.textContent?.trim().toLowerCase() || "";
        return !!candidateId.endsWith(controlSuffix) || "done" === controlSuffix && "done" === candidateText
      })
}
async function navigateCalendarToMonth(calendar, targetDate) {
  if (!targetDate) return false;
  for (let attempt = 0; attempt < 240; attempt++) {
    let displayedMonth = parseCalendarCaption(getCalendarCaption(calendar));
    if (!displayedMonth) break;
    if (displayedMonth.year === targetDate.year() && displayedMonth.month === targetDate.month()) return true;
    let isDifferentYear = displayedMonth.year !== targetDate.year(),
      navigationDirection = isDifferentYear && displayedMonth.year > targetDate.year()
        ? "prev-year"
        : isDifferentYear && displayedMonth.year < targetDate.year()
          ? "next-year"
          : displayedMonth.month > targetDate.month() ? "prev-month" : "next-month",
      navigationButton = findCalendarControl(calendar, navigationDirection);
    if (!navigationButton) break;
    clickVisibleElement(navigationButton),
      await (0, _executor.delay)(180)
  }
  return false
}
async function selectCalendarDate(calendar, value) {
  let targetDate = (0, _answer2.parseTaleoDateValue)(value);
  if (!targetDate) return false;
  let isMonthReached = await navigateCalendarToMonth(calendar, targetDate);
  if (!isMonthReached) return false;
  let calendarRoot = findCalendarPopup(calendar.id) || calendar,
    dayCell = findDayCell(calendarRoot, targetDate.date());
  if (!dayCell) return false;
  clickVisibleElement(dayCell), await (0, _executor.delay)(250);
  let doneButton = findCalendarControl(calendarRoot, "done");
  return doneButton && (clickVisibleElement(doneButton),
    await (0, _executor.delay)(250)),
    true
}
async function fillTaleoClassicDateField(hiddenInput, value) {
  if (!hiddenInput || !value || !(0, _answer2.parseTaleoDateValue)(value)) return false;
  let dateTimeWrapper = findDateTimeWrapper(hiddenInput),
    displayElement = findDateDisplayElement(dateTimeWrapper),
    displayId = displayElement?.id || hiddenInput.id || null;
  clickVisibleElement(displayElement),
    await (0, _executor.delay)(150);
  let calendar = findCalendarPopup(displayId);
  if (calendar) {
    let isDateSelected = await selectCalendarDate(calendar, value);
    if (isDateSelected) return true
  }
  let formattedValue = (0, _answer2.formatClassicTaleoDateValue)(value);
  return !!formattedValue
    && (setNativeValue(hiddenInput, formattedValue),
      hiddenInput.setAttribute("value", formattedValue),
      displayElement && (displayElement.textContent = formattedValue),
      hiddenInput.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
      hiddenInput.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
      displayElement?.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
      displayElement?.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
      dateTimeWrapper?.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
      dateTimeWrapper?.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
      await (0, _executor.delay)(100),
      document.body?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
      document.body?.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
      document.body?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })),
      true)
}
function isEditable(element) {
  return element.isConnected
    && !element.matches(":disabled")
    && !("readOnly" in element && element.readOnly)
    && !element.closest('[aria-disabled="true"], [aria-readonly="true"]')
}
function isFieldValid(field) {
  return field.checkValidity() && !field.closest('[aria-invalid="true"]')
}
async function fillTaleoTextField(field, value) {
  if (!field || !isEditable(field)) return false;
  let textValue = isDatepickerInput(field) ? (0, _answer2.formatTaleoDatepickerInputValue)(String(value ?? "")) : String(value ?? "");
  if (!textValue) return false;
  let prototype = Object.getPrototypeOf(field),
    valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  if (field.focus(), !isEditable(field)) return false;
  let validationClone = field.cloneNode(true);
  return validationClone.value = textValue,
    !!validationClone.checkValidity()
      && (valueSetter ? valueSetter.call(field, textValue) : field.value = textValue,
        "INPUT" === field.tagName && field.setAttribute("value", textValue),
        field.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
        field.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
        field.dispatchEvent(new FocusEvent("blur", { bubbles: true, cancelable: true })),
        field.blur(),
        isDatepickerInput(field)
          && (await (0, _executor.delay)(100),
            document.body?.focus?.(),
            document.body?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
            document.body?.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
            document.body?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }))),
        await (0, _executor.delay)(100),
        isEditable(field) && isFieldValid(field) && field.value === textValue)
}
async function fillTaleoSelectField(select, value) {
  if (!select || !isEditable(select)) return false;
  let values = normalizeValues(value),
    candidateValues = values.flatMap(answer => getMonthVariants(answer)),
    focusEvent = new FocusEvent("focus", { bubbles: true, cancelable: true, view: window });
  if (select.dispatchEvent(focusEvent),
    select.focus(),
    !isEditable(select)) return false;
  let selectedIndexSetter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "selectedIndex")?.set,
    valueSetter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value")?.set;
  if (select.options && select.options.length > 0)
    for (let optionIndex = 0; optionIndex < select.options.length; optionIndex++) {
      let option = select.options[optionIndex],
        optionText = option?.text?.trim() || "",
        optionValue = option?.value?.trim() || "";
      if (!(!optionText && !optionValue || option.disabled || option.closest("optgroup")?.disabled)
        && candidateValues.some(candidate => (0, _answer.isMatched)(candidate, optionText) || (0, _answer.isMatched)(candidate, optionValue))) {
        select.selectedIndex = optionIndex,
          selectedIndexSetter?.call(select, optionIndex),
          valueSetter?.call(select, option.value),
          option.selected = true,
          select.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
          select.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
          await (0, _executor.delay)(100),
          select.blur(),
          await (0, _executor.delay)(100);
        let selectedText = select.selectedOptions?.[0]?.textContent?.trim() || select.options[select.selectedIndex]?.text?.trim() || "",
          selectedValue = select.value?.trim() || "",
          isSelectionMatched = candidateValues.some(candidate => (0, _answer.isMatched)(selectedText, candidate) || (0, _answer.isMatched)(selectedValue, candidate));
        return isSelectionMatched && isEditable(select) && isFieldValid(select) && select.selectedOptions[0] === option
      }
    }
  return select.blur(), false
}
async function fillTaleoHardCodeSelectField(select, value) {
  let isFilled = await fillTaleoSelectField(select, normalizeValues(value));
  if (!isFilled) return false;
  let suggestionSpan = document.querySelector("span.sugInput-sug-span");
  return suggestionSpan
    && (suggestionSpan.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
      await (0, _executor.delay)(200)),
    true
}
function isCheckboxOptionMatched(checkbox, value, fieldLabel) {
  if (checkbox.ownerDocument && checkbox.ownerDocument !== document) {
    let optionText = (0, _disability.getDisabilityOptionText)(checkbox).toLowerCase();
    return !!optionText && optionText === value.toLowerCase().trim()
  }
  let labelText = getCheckboxLabelText(checkbox);
  return !!labelText && (labelText === value.toLowerCase().trim() || isBooleanCheckboxMatch(value, labelText, fieldLabel))
}
async function fillTaleoCheckboxField(field, value) {
  let values = normalizeValues(value),
    checkboxes = field.$checkboxs,
    isCrossDocumentDisability = "Disability" === field.label
      && checkboxes.some(checkbox => checkbox.ownerDocument && checkbox.ownerDocument !== document);
  if (!values.length
    || isCrossDocumentDisability && 1 !== values.length
    || values.some(expectedValue => !checkboxes.some(checkbox => isCheckboxOptionMatched(checkbox, expectedValue, field.label)))) return false;
  let targetCheckboxes = checkboxes.filter(checkbox => values.some(expectedValue => isCheckboxOptionMatched(checkbox, expectedValue, field.label)));
  if (targetCheckboxes.some(checkbox => !isEditable(checkbox))
    || checkboxes.some(checkbox => checkbox.checked && !targetCheckboxes.includes(checkbox))) return false;
  for (let targetCheckbox of targetCheckboxes)
    if (!await fillTaleoRadioCheckField(targetCheckbox, values, field.label)) return false;
  return checkboxes.every(checkbox => checkbox.checked === targetCheckboxes.includes(checkbox))
    && targetCheckboxes.every(checkbox => isEditable(checkbox) && isFieldValid(checkbox))
}
async function fillTaleoRadioCheckField(input, value, fieldLabel) {
  let values = normalizeValues(value);
  return !!(input && isEditable(input) && values.some(expectedValue => isCheckboxOptionMatched(input, expectedValue, fieldLabel)))
    && (await (0, _checkbox.fillCheckbox)(input, true),
      await (0, _executor.delay)(200),
      isEditable(input) && input.checked && isFieldValid(input))
}
async function fillTaleoDropdownField(dropdown, value, fieldLabel, overrideValue) {
  if (!dropdown) return false;
  let values = normalizeValues(value);
  if (fieldLabel.includes("Phone Number") && overrideValue && (values = [String(overrideValue).trim()]),
    0 === values.length) return false;
  let focusEvent = new FocusEvent("focus", { bubbles: true, cancelable: true, view: window });
  dropdown.dispatchEvent(focusEvent),
    dropdown.focus?.(),
    dropdown.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })),
    await (0, _executor.delay)(200);
  let mouseDownEvent = document.createEvent("MouseEvents");
  mouseDownEvent.initEvent("mousedown", true, true),
    dropdown.dispatchEvent(mouseDownEvent),
    await (0, _executor.delay)(200);
  let listId = dropdown.id + "_list",
    listElement = document.querySelector(`#${listId}`),
    listItems = Array.from(listElement?.children || []);
  for (let listItem of listItems) {
    let itemText = listItem.textContent?.trim() || "";
    if (fieldLabel.includes("Phone Number")) {
      let textParts = itemText.split("[");
      itemText = textParts[textParts.length - 1].trim()
    }
    if (values.some(expectedValue => isDropdownOptionMatch(itemText, expectedValue)))
      return listItem.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })),
        await (0, _executor.delay)(200),
        dropdown.blur?.(),
        true
  }
  return dropdown.blur?.(), false
}
async function clickSuggestInputSpan() {
  let suggestionSpans = Array.from(document.querySelectorAll("span.sugInput-sug-span"));
  for (let suggestionSpan of suggestionSpans)
    suggestionSpan.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }))
}
async function clickVisibleSuggestSpans(root) {
  let suggestionSpans = Array.from(root.querySelectorAll("span.sugInput-sug-span"))
    .filter(span => span instanceof HTMLSpanElement && isElementVisible(span));
  for (let suggestionSpan of suggestionSpans)
    suggestionSpan.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
      suggestionSpan.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
      suggestionSpan.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })),
      await (0, _executor.delay)(150)
}
async function uploadTaleoFiles({
  disableUploadResume: disableUploadResume,
  progressTracker: progressTracker,
  resumeInfo: resumeInfo
}) {
  if (disableUploadResume) return console.info("[TaleoResumeUpload] skipped", { reason: "disabled" }),
    false;
  if (progressTracker.fieldStatus.filledFields.includes("Resume/CV"))
    return console.info("[TaleoResumeUpload] skipped", { reason: "already-tracked" }),
      true;
  let uploadTarget = findResumeUploadTarget();
  if (uploadTarget || (uploadTarget = await expandCwsV2ResumeUploadTarget()),
    !uploadTarget || !isResumeFileInput(uploadTarget.input))
    return console.warn("[TaleoResumeUpload] failed", { reason: "no-supported-resume-input" }),
      false;
  console.info("[TaleoResumeUpload] target-selected", {
    template: uploadTarget.template,
    inputId: uploadTarget.input.id || "(none)",
    inputName: uploadTarget.input.name || "(none)"
  });
  try {
    let fileInput = uploadTarget.input;
    if (!fileInput.files || !isUsableFileInput(fileInput))
      return console.warn(
        "[TaleoResumeUpload] failed",
        { reason: "resume-input-not-usable", template: uploadTarget.template }
      ),
        false;
    let resumeData = await (0, _answer.fetchPdfAsBlob)(resumeInfo),
      resumeFile = resumeData.files?.[0];
    if (!resumeFile)
      return console.warn(
        "[TaleoResumeUpload] failed",
        { reason: "resume-file-unavailable", template: uploadTarget.template }
      ),
        false;
    fileInput.focus();
    let isAssigned = assignInputFiles(fileInput, resumeData.files);
    if (!isAssigned)
      return console.warn(
        "[TaleoResumeUpload] failed",
        { reason: "file-assignment-failed", template: uploadTarget.template }
      ),
        false;
    fileInput.dispatchEvent(new Event("input", { bubbles: true, cancelable: false, composed: true })),
      fileInput.dispatchEvent(new Event("change", { bubbles: true, cancelable: false, composed: true })),
      fileInput.dispatchEvent(new Event("blur", { bubbles: true, cancelable: false }));
    let isUploadReady = await waitForResumeUploadReady(uploadTarget, resumeFile.name);
    if (!isUploadReady)
      return console.warn(
        "[TaleoResumeUpload] failed",
        { reason: "upload-not-ready", template: uploadTarget.template }
      ),
        false;
    let commitButton = findResumeCommitButton(uploadTarget);
    if (commitButton && isButtonEnabled(commitButton)) {
      triggerClick(commitButton);
      let isCommitted = await waitForResumeCommitted(uploadTarget, resumeFile.name);
      if (!isCommitted)
        return console.warn(
          "[TaleoResumeUpload] failed",
          { reason: "upload-not-committed", template: uploadTarget.template }
        ),
          false
    }
    progressTracker.updateFieldRequiredStatus({ label: "Resume/CV", required: false }),
      progressTracker.updateFilledProgress("Resume/CV");
    let pressEscape = () => {
      document.dispatchEvent(new KeyboardEvent(
        "keydown",
        { key: "Escape", keyCode: 27, which: 27, bubbles: true, cancelable: true }
      ))
    };
    return await (0, _executor.delay)(200),
      pressEscape(),
      await (0, _executor.delay)(200),
      pressEscape(),
      console.info("[TaleoResumeUpload] completed", { template: uploadTarget.template }),
      true
  } catch (error) {
    return console.error("[TaleoResumeUpload] failed", {
      reason: "unexpected-error",
      errorName: error instanceof Error ? error.name : "unknown",
      template: uploadTarget.template
    }),
      false
  }
}
function getDateFieldOrder(fieldKey) {
  let dateFieldOrder = {
    "BeginDate Year": 0,
    "BeginDate Month": 1,
    "StartDate Year": 0,
    "StartDate Month": 1,
    "Date From Year": 0,
    "Date From Month": 1,
    "EndDate Year": 2,
    "EndDate Month": 3,
    "Date To Year": 2,
    "Date To Month": 3,
    "Graduation Date Year": 4,
    "Graduation Date Month": 5
  };
  return fieldKey in dateFieldOrder ? dateFieldOrder[fieldKey] : null
}
function sortDateFieldsForTemplate(fields, templateIndex) {
  return 2 !== templateIndex
    ? fields
    : [...fields]
      .map((field, index) => ({ field: field, index: index }))
      .sort((first, second) => {
        let firstOrder = getDateFieldOrder(first.field.key),
          secondOrder = getDateFieldOrder(second.field.key);
        return null === firstOrder && null === secondOrder || null === firstOrder || null === secondOrder
          ? first.index - second.index
          : firstOrder !== secondOrder ? firstOrder - secondOrder : first.index - second.index
      })
      .map(({ field: field }) => field)
}
function getTaleoFieldsForTemplate(fields, templateIndex) {
  return fields.filter(field => !Array.isArray(field.templateIndexes)
    || 0 === field.templateIndexes.length
    || field.templateIndexes.includes(templateIndex))
}
function getDateFieldValue(fieldKey, entry, _templateIndex, sectionKey) {
  let startDate = entry.Start || entry["Start Date"] || "",
    endDate = entry.End || entry["End Date"] || "",
    isCurrentWork = "workExperience" === sectionKey && isCurrentJob(entry);
  if (("Date From Month" === fieldKey || "StartDate Month" === fieldKey || "BeginDate Month" === fieldKey) && startDate)
    return [(0, _dayjsDefault.default)(startDate).format("MMMM")];
  if (("Date From Year" === fieldKey || "StartDate Year" === fieldKey || "BeginDate Year" === fieldKey) && startDate)
    return [(0, _dayjsDefault.default)(startDate).format("YYYY")];
  if ("Date To Month" === fieldKey || "EndDate Month" === fieldKey || "Graduation Date Month" === fieldKey)
    return isCurrentWork && !endDate ? null : endDate ? [(0, _dayjsDefault.default)(endDate).format("MMMM")] : null;
  if ("Date To Year" === fieldKey || "EndDate Year" === fieldKey || "Graduation Date Year" === fieldKey) {
    if (isCurrentWork && !endDate) return null;
    if (endDate) return [(0, _dayjsDefault.default)(endDate).format("YYYY")]
  }
  return null
}
function isCurrentJob(entry) {
  if (true === entry.isCurrent) return true;
  let currentJobValue = entry["Current Job"];
  return Array.isArray(currentJobValue)
    ? currentJobValue.some(item => "true" === String(item).trim().toLowerCase())
    : "true" === String(currentJobValue ?? "").trim().toLowerCase()
}
function hasEndDate(entry) {
  return !!String(entry.End ?? entry["End Date"] ?? "").trim()
}
function isTruthyValue(value) {
  return normalizeValues(value)
    .some(item => {
      let normalized = item.trim().toLowerCase();
      return !!normalized && !["false", "no", "0", "off", "null", "undefined"].includes(normalized)
    })
}
function isEndDateField(fieldKey, alternateKey, classicDateField) {
  if ("EndDate" === classicDateField) return true;
  let keys = [fieldKey, alternateKey || ""].map(keyName => String(keyName).trim().toLowerCase());
  return keys.some(normalizedKey => ["end", "end date", "date to month", "date to year", "enddate month", "enddate year"].includes(normalizedKey))
}
function fillTaleoHardCodeItem(fields, entry, recordNode, templateIndex, sectionKey, resultContext) {
  let sectionType = "workExperience" === sectionKey ? "employment" : "education",
    reportedFields = [],
    recordReporter = resultContext?.reporter.forRecord(resultContext.index, [
      {
        type: "education" === sectionType ? _enums.FIELD_TYPE.EDUCATION : _enums.FIELD_TYPE.EMPLOYMENT,
        label: "education" === sectionType ? "Education" : "Employment",
        children: reportedFields
      }
    ]),
    sectionReporter = recordReporter ? (0, _answer.createSectionResultReporter)(sectionType, recordReporter) : undefined,
    resultRow = sectionReporter?.ensureRow(0, entry);
  sectionReporter?.emit();
  let createFieldTask = (label, fieldType, input, value, fill, taskDelay) => {
      reportedFields.push({ type: fieldType, label: label, $input: input });
      let displayValue = (Array.isArray(value) ? value.join(", ") : String(value ?? "")).trim();
      return {
        delay: taskDelay,
        func: async() => {
          try {
            let result = await fill();
            resultRow
              && sectionReporter?.updateField(
                resultRow,
                label,
                displayValue || undefined,
                false !== result && displayValue ? "filled" : "missed"
              )
          } catch (error) {
            throw resultRow
              && sectionReporter?.updateField(
                resultRow,
                label,
                displayValue || undefined,
                error instanceof _cancellation.SkippedError ? "skipped" : "missed"
              ),
              error
          } finally {
            sectionReporter?.emit()
          }
        }
      }
    },
    reportMissingField = (label, fieldType, input) => {
      reportedFields.push({ type: fieldType, label: label, $input: input }),
        resultRow && sectionReporter?.updateField(resultRow, label, undefined, "missed"),
        sectionReporter?.emit()
    },
    tasks = sortDateFieldsForTemplate(getTaleoFieldsForTemplate(fields, templateIndex), templateIndex)
      .map(({
        key: key,
        alternateKey: alternateKey,
        format: format,
        isCheckbox: isCheckbox,
        type: type,
        xpath: xpath,
        delay: fieldDelay = 2
      }) => {
        let classicDateField = 1 === templateIndex ? getClassicDateFieldName(key) : null,
          shouldSkipEndDate = "workExperience" === sectionKey
            && isCurrentJob(entry)
            && !hasEndDate(entry)
            && isEndDateField(key, alternateKey, classicDateField);
        if (shouldSkipEndDate) return null;
        if (classicDateField) {
          let hiddenDateInput = findHiddenDateInput(recordNode, classicDateField);
          if (hiddenDateInput) {
            if (key.endsWith("Year")) return null;
            let dateValue = getEntryDateValue(classicDateField, entry);
            return dateValue
              ? createFieldTask(
                classicDateField,
                _enums.FIELD_TYPE.DATE,
                hiddenDateInput,
                dateValue,
                () => fillTaleoClassicDateField(hiddenDateInput, dateValue),
                fieldDelay
              )
              : (reportMissingField(classicDateField, _enums.FIELD_TYPE.DATE, hiddenDateInput),
                null)
          }
        }
        let xpathNode = "string" == typeof xpath ? (0, _xpath.getFirstOrderedNode)(xpath, recordNode) : null,
          templateNode = Array.isArray(xpath) && xpath[templateIndex]
            ? (0, _xpath.getFirstOrderedNode)(xpath[templateIndex], recordNode)
            : xpathNode,
          input = xpathNode || templateNode;
        if (!input) return null;
        let derivedDateValue = getDateFieldValue(key, entry, templateIndex, sectionKey),
          answerValue = derivedDateValue ?? entry[key] ?? entry[alternateKey || ""];
        return (format && (answerValue = format(answerValue, entry)), answerValue)
          ? isCheckbox
            ? isTruthyValue(answerValue)
              ? createFieldTask(
                key,
                _enums.FIELD_TYPE.CHECKBOX,
                input,
                answerValue,
                async() => (await (0, _checkbox.fillCheckbox)(input, true), input.checked),
                fieldDelay
              )
              : (reportMissingField(key, _enums.FIELD_TYPE.CHECKBOX, input),
                null)
            : type === _enums.FIELD_TYPE.RADIOGROUP
              ? createFieldTask(
                key,
                type,
                input,
                answerValue,
                () => fillTaleoRadioCheckField(input, normalizeValues(answerValue), key),
                fieldDelay
              )
              : type === _enums.FIELD_TYPE.SELECT
                ? createFieldTask(
                  key,
                  type,
                  input,
                  answerValue,
                  () => fillTaleoHardCodeSelectField(input, answerValue),
                  fieldDelay
                )
                : type === _enums.FIELD_TYPE.DROPDOWN
                  ? createFieldTask(
                    key,
                    type,
                    input,
                    answerValue,
                    () => fillTaleoDropdownField(input, normalizeValues(answerValue), key),
                    fieldDelay
                  )
                  : createFieldTask(
                    key,
                    type,
                    input,
                    answerValue,
                    () => fillTaleoTextField(input, answerValue),
                    fieldDelay
                  )
          : (reportMissingField(key, type, input), null)
      })
      .filter(Boolean);
  return resultContext?.reporter.forRecord(
    resultContext.index,
    [{ label: sectionType, children: reportedFields }]
  ),
    tasks
}
function getRecordNodes(sectionConfig, sectionRoot, templateIndex) {
  if (2 === templateIndex) {
    let dataType = "workExperience" === sectionConfig.key ? "work" : "education",
      hasFormControls = node => !!node.querySelector('input:not([type="hidden"]), textarea, select, a[aria-label="Save"], button[aria-label="Save"], a[aria-label="Edit"], button[aria-label="Edit"], a.save-edit-trigger, button.save-edit-trigger'),
      hasVisibleControls = node => Array.from(node.querySelectorAll('input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled]), a[aria-label="Save"], button[aria-label="Save"], a[aria-label="Edit"], button[aria-label="Edit"], a.save-edit-trigger, button.save-edit-trigger'))
        .some(control => control instanceof HTMLElement && isElementVisible(control)),
      wellXpath = "workExperience" === sectionConfig.key
        ? ".//div[contains(@class, 'well') and .//input[contains(@name, 'WORK_HISTORY_')] and .//a[contains(@class, 'save-edit-trigger') and @aria-label='Save']]"
        : ".//div[contains(@class, 'well') and (.//input[contains(@name, 'EDUCATION_')] or .//input[contains(@name, 'education_')] or .//select[contains(@name, 'education_')]) and .//a[contains(@class, 'save-edit-trigger') and @aria-label='Save']]",
      candidates = (0, _xpath.getOrderedNodes)(
          `${sectionConfig.snapshot[templateIndex]} | ${wellXpath} | .//div[@data-type='${dataType}']`,
          sectionRoot
        )
        .filter(node => node instanceof HTMLElement && hasFormControls(node)),
      recordNodes = [],
      seenNodes = new Set;
    for (let candidate of candidates) {
      let recordNode = candidate.closest(`div[data-type="${dataType}"]`) || candidate;
      seenNodes.has(recordNode) || (seenNodes.add(recordNode), recordNodes.push(recordNode))
    }
    return recordNodes.filter(recordNode => !!isElementVisible(recordNode) || hasVisibleControls(recordNode))
  }
  return (0, _xpath.getOrderedNodes)(sectionConfig.snapshot[templateIndex], sectionRoot)
    .filter(snapshot => !!snapshot.querySelector("input, textarea, select")
      && (!!isElementVisible(snapshot)
        || Array.from(snapshot.querySelectorAll('input:not([type="hidden"]), textarea, select, a[aria-label="Save"]'))
          .some(control => control instanceof HTMLElement && isElementVisible(control))))
}
function triggerClick(element) {
  element
    && (element.focus?.(),
      element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
      element.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
      element.click?.())
}
function findTemplateNode(xpath, sectionRoot, templateIndex) {
  let visibleNode = (0, _xpath.getFirstVisibleNode)(xpath, sectionRoot),
    orderedNode = (0, _xpath.getFirstOrderedNode)(xpath, sectionRoot),
    node = 2 === templateIndex ? orderedNode : visibleNode || orderedNode;
  return node
}
function getVisibleEditableControls(recordNode) {
  return Array.from(recordNode.querySelectorAll('input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled])'))
    .filter(control => control instanceof HTMLElement && isElementVisible(control))
}
function findVisibleSaveButton(recordNode) {
  return Array.from(recordNode.querySelectorAll('a[aria-label="Save"]:not([disabled="disabled"]), button[aria-label="Save"]:not([disabled])'))
    .find(button => button instanceof HTMLElement && isElementVisible(button))
}
function isEditableRecordSection(sectionConfig, templateIndex) {
  return templateIndex >= 1 && ("education" === sectionConfig.key || "workExperience" === sectionConfig.key)
}
function hasFillableControls(recordNode, templateIndex) {
  return !!(2 !== templateIndex
      || recordNode.querySelector('input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled])'))
    || !!recordNode.querySelector('a[aria-label="Save"]:not([disabled="disabled"])')
}
function findEditButton(recordNode) {
  let editButtonXpaths = [
    './/a[contains(@class, "save-edit-trigger") and @aria-label="Edit"]',
    './/button[contains(@class, "save-edit-trigger") and @aria-label="Edit"]',
    './/a[contains(@class, "save-edit-trigger") and not(@aria-label="Save")]',
    './/button[contains(@class, "save-edit-trigger") and not(@aria-label="Save")]',
    './/following-sibling::div[contains(@class, "oracletaleocwsv2-btn-grouped")]//a[contains(@class, "save-edit-trigger") and @aria-label="Edit"]',
    './/following-sibling::div[contains(@class, "oracletaleocwsv2-btn-grouped")]//button[contains(@class, "save-edit-trigger") and @aria-label="Edit"]',
    './/*[contains(@id, "cmdEdit")]', './/*[contains(@id, "EditEducation")]',
    './/*[contains(@id, "EditWork")]'
  ];
  for (let xpath of editButtonXpaths) {
    let editButton = (0, _xpath.getFirstVisibleNode)(xpath, recordNode);
    if (editButton) return editButton
  }
  return Array.from(recordNode.querySelectorAll('a, button, [role="button"], span'))
    .find(element => {
      if (!(element instanceof HTMLElement)
        || !isElementVisible(element)
        || "disabled" === element.getAttribute("disabled")
        || element.hasAttribute("disabled"))
        return false;
      let ariaLabel = (element.getAttribute("aria-label") || "").toLowerCase(),
        text = (element.textContent || "").trim().toLowerCase(),
        elementId = (element.id || "").toLowerCase(),
        className = "string" == typeof element.className ? element.className.toLowerCase() : "";
      return ariaLabel.includes("edit")
        || /\bedit\b/.test(text)
        || className.includes("edit-trigger")
        || className.includes("save-edit-trigger")
        || elementId.includes("edit")
    })
}
function isRecordReady(sectionConfig, recordNode, templateIndex) {
  if (!isEditableRecordSection(sectionConfig, templateIndex))
    return !!(2 !== templateIndex
        || recordNode.querySelector('input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled])'))
      || !!recordNode.querySelector('a[aria-label="Save"]:not([disabled="disabled"])');
  if (getVisibleEditableControls(recordNode).length > 0) return true;
  let saveButton = findVisibleSaveButton(recordNode);
  return 2 !== templateIndex && isElementVisible(recordNode) || !!saveButton
}
async function openRecordForEdit(sectionConfig, sectionRoot, templateIndex, recordIndex, recordNode) {
  let editButton = findEditButton(recordNode);
  if (!editButton) return null;
  triggerClick(editButton);
  for (let attempt = 0; attempt < 10; attempt++) {
    await (0, _executor.delay)(300);
    let recordNodes = getRecordNodes(sectionConfig, sectionRoot, templateIndex),
      editedRecord = recordNodes[recordIndex];
    if (editedRecord && isRecordReady(sectionConfig, editedRecord, templateIndex)) return editedRecord
  }
  return null
}
async function addRecordAndWait(sectionConfig, sectionRoot, templateIndex, recordIndex) {
  let addButton = findTemplateNode(sectionConfig.addButton[templateIndex], sectionRoot, templateIndex);
  if (!addButton || "disabled" === addButton.getAttribute("disabled")) return null;
  triggerClick(addButton);
  for (let attempt = 0; attempt < 10; attempt++) {
    await (0, _executor.delay)(300);
    let recordNodes = getRecordNodes(sectionConfig, sectionRoot, templateIndex),
      addedRecord = recordNodes[recordIndex];
    if (addedRecord && isRecordReady(sectionConfig, addedRecord, templateIndex)) return addedRecord
  }
  return null
}
async function resolveRecordNode(sectionConfig, sectionRoot, templateIndex, recordIndex, options = {}) {
  let{ allowAdd: allowAdd = true } = options,
    recordNodes = getRecordNodes(sectionConfig, sectionRoot, templateIndex),
    recordNode = recordNodes[recordIndex];
  if (recordNode && isRecordReady(sectionConfig, recordNode, templateIndex)) return recordNode;
  if (recordNode && isEditableRecordSection(sectionConfig, templateIndex)) {
    let editedRecord = await openRecordForEdit(sectionConfig, sectionRoot, templateIndex, recordIndex, recordNode);
    if (editedRecord) return editedRecord;
    let addedRecord = await addRecordAndWait(sectionConfig, sectionRoot, templateIndex, recordIndex);
    if (addedRecord) return addedRecord
  }
  if (!allowAdd) return recordNode && hasFillableControls(recordNode, templateIndex) ? recordNode : null;
  let addButton = findTemplateNode(sectionConfig.addButton[templateIndex], sectionRoot, templateIndex);
  if (!addButton || "disabled" === addButton.getAttribute("disabled")) return recordNode && isRecordReady(sectionConfig, recordNode, templateIndex) ? recordNode : null;
  triggerClick(addButton);
  for (let attempt = 0; attempt < 10; attempt++)
    if (await (0, _executor.delay)(300),
      (recordNode = (recordNodes = getRecordNodes(sectionConfig, sectionRoot, templateIndex))[recordIndex])
        && isRecordReady(sectionConfig, recordNode, templateIndex)) return recordNode;
  return recordNode && isRecordReady(sectionConfig, recordNode, templateIndex) ? recordNode : null
}
async function saveRecord(sectionConfig, recordNode, sectionRoot, templateIndex) {
  if (!sectionConfig.saveButton?.length) return;
  await clickVisibleSuggestSpans(recordNode);
  let recordSaveButton = findTemplateNode(sectionConfig.saveButton[templateIndex], recordNode, templateIndex),
    saveButton = recordSaveButton || findTemplateNode(sectionConfig.saveButton[templateIndex], sectionRoot, templateIndex),
    resolvedSaveButton = saveButton;
  resolvedSaveButton
    && "disabled" !== resolvedSaveButton.getAttribute("disabled")
    && (triggerClick(resolvedSaveButton),
      await (0, _executor.delay)(1e3))
}
async function removeExcessRecords(sectionConfig, sectionRoot, templateIndex, targetCount) {
  let recordNodes = getRecordNodes(sectionConfig, sectionRoot, templateIndex);
  for (; recordNodes.length > targetCount;) {
    let lastRecord = recordNodes[recordNodes.length - 1],
      removeButton = lastRecord.querySelector('a[id*="cmdRemove"], a[id*="Remove"][id*="Work"], a[id*="Remove"][id*="Education"], a:has(span[id*="lblRemove"]), a.command-link-visited:has(span[id*="Remove"])');
    if (!removeButton) {
      console.warn("[Taleo] No remove button found in excess section", {
        section: sectionConfig.key,
        typeIndex: templateIndex,
        currentCount: recordNodes.length,
        targetCount: targetCount
      });
      break
    }
    let previousCount = recordNodes.length;
    if (triggerClick(removeButton),
      await (0, _executor.delay)(800),
      (recordNodes = getRecordNodes(sectionConfig, sectionRoot, templateIndex)).length >= previousCount) break
  }
}
async function clickAddButton(sectionConfig, sectionRoot, templateIndex) {
  let addButton = findTemplateNode(sectionConfig.addButton[templateIndex], sectionRoot, templateIndex);
  return !!addButton
    && "disabled" !== addButton.getAttribute("disabled")
    && (triggerClick(addButton), await (0, _executor.delay)(1e3), true)
}
async function addMissingRecords(sectionConfig, sectionRoot, templateIndex, targetCount) {
  let recordNodes = getRecordNodes(sectionConfig, sectionRoot, templateIndex);
  for (; recordNodes.length < targetCount;) {
    let previousCount = recordNodes.length,
      isAdded = await clickAddButton(sectionConfig, sectionRoot, templateIndex);
    if (!isAdded) break;
    for (let attempt = 0; attempt < 10
      && (await (0, _executor.delay)(300),
        !((recordNodes = getRecordNodes(sectionConfig, sectionRoot, templateIndex)).length > previousCount)); attempt++)
      ;
    if (recordNodes.length <= previousCount) break
  }
  return getRecordNodes(sectionConfig, sectionRoot, templateIndex)
}
function shouldPrecreateRecords(sectionConfig, templateIndex, existingCount) {
  return 2 === templateIndex
    || (1 === templateIndex && existingCount > 0
      ? "workExperience" === sectionConfig.key || "education" === sectionConfig.key
      : existingCount > 1)
}
async function fillTaleoHardCodeSection(sectionConfig, entries, templateIndex, reporterOptions = {}) {
  let sectionRoot = (0, _xpath.getFirstOrderedNode)(sectionConfig.container[templateIndex]);
  if (!sectionRoot || 0 === entries.length) return [];
  let sectionReporter = (0, _sectionResults.createSequentialSectionResultReporter)(
    "education" === sectionConfig.key ? "education" : "employment",
    reporterOptions
  );
  return [
    {
      func: async() => {
        let recordNodes = getRecordNodes(sectionConfig, sectionRoot, templateIndex),
          existingCount = recordNodes.length,
          shouldPrecreate = shouldPrecreateRecords(sectionConfig, templateIndex, existingCount);
        if (shouldPrecreate) {
          recordNodes = await addMissingRecords(sectionConfig, sectionRoot, templateIndex, entries.length);
          for (let entryIndex = 0; entryIndex < entries.length; entryIndex++) {
            let entry = entries[entryIndex],
              recordNode = await resolveRecordNode(sectionConfig, sectionRoot, templateIndex, entryIndex, { allowAdd: false });
            if (!recordNode) continue;
            let tasks = fillTaleoHardCodeItem(
              sectionConfig.fields,
              entry,
              recordNode,
              templateIndex,
              sectionConfig.key,
              { index: entryIndex, reporter: sectionReporter }
            );
            tasks.length > 0 && await (0, _executor.executeSequentially)(...tasks),
              await saveRecord(sectionConfig, recordNode, sectionRoot, templateIndex),
              sectionConfig.saveButton?.[templateIndex] && sectionReporter.clearRecordFocus(entryIndex)
          }
          await removeExcessRecords(sectionConfig, sectionRoot, templateIndex, entries.length)
        } else {
          await removeExcessRecords(sectionConfig, sectionRoot, templateIndex, entries.length),
            recordNodes = getRecordNodes(sectionConfig, sectionRoot, templateIndex);
          for (let entryIndex = 0; entryIndex < entries.length; entryIndex++) {
            let entry = entries[entryIndex],
              recordNode = await resolveRecordNode(sectionConfig, sectionRoot, templateIndex, entryIndex);
            if (!recordNode) continue;
            let tasks = fillTaleoHardCodeItem(
              sectionConfig.fields,
              entry,
              recordNode,
              templateIndex,
              sectionConfig.key,
              { index: entryIndex, reporter: sectionReporter }
            );
            tasks.length > 0 && await (0, _executor.executeSequentially)(...tasks),
              await saveRecord(sectionConfig, recordNode, sectionRoot, templateIndex),
              sectionConfig.saveButton?.[templateIndex] && sectionReporter.clearRecordFocus(entryIndex);
            let hasNextEntry = entryIndex < entries.length - 1;
            if (!hasNextEntry) continue;
            let addButton = findTemplateNode(sectionConfig.addButton[templateIndex], sectionRoot, templateIndex);
            addButton
              && "disabled" !== addButton.getAttribute("disabled")
              && (triggerClick(addButton), await (0, _executor.delay)(1e3))
          }
        }
      },
      delay: 0
    }
  ]
}
