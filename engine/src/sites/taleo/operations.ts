import { createSequentialSectionResultReporter } from "../../fill/methods/section-results";
import { checkpoint, SkippedError } from "../../fill/methods/cancellation";
import dayjs from "dayjs";
import { fillCheckbox } from "../../fill/crawler/utils/checkbox";
import { delay, executeSequentially } from "../../fill/crawler/utils/executor";
import { fetchPdfAsBlob, isMatched, createSectionResultReporter } from "../../fill/methods/answer";
import { waitForCondition } from "../../fill/methods/observer";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNode, getOrderedNodes, getFirstVisibleNode } from "../../core/xpath";
import { parseTaleoDateValue, formatClassicTaleoDateValue, formatTaleoDatepickerInputValue } from "./answer";
import { getDisabilityOptionText } from "./disability";
import { LOWERCASE_MONTH_NAMES } from "../../constants/sites/shared";
import { RESUME_SECTION_ROOT_SELECTORS, CWS_V2_RESUME_INPUT_SELECTOR, CWS_V2_RESUME_LAUNCHER_SELECTOR, ATTACHED_FILES_INPUT_SELECTOR, RESUME_PARSING_INPUT_SELECTOR, RESUME_UPLOAD_INPUT_SELECTOR, RESUME_FILE_INPUT_SELECTOR, SAVE_TIME_LOCAL_FORM_SELECTOR, ALLOWED_RESUME_EXTENSIONS, CALENDAR_SELECTORS, DATE_FIELD_ORDER, EDIT_BUTTON_XPATHS } from "../../constants/sites/taleo";
export const TALEO_HARDCODE_CONFIG = {
  education: {
    key: "education",
    container: ["//div[contains(@test-id, 'education-history')]", "//span[@class=\"blockpanel\" and .//span[contains(., 'Education')]]", "//div[contains(@aria-label, 'Education History') and not(@aria-label='Work and Education History')]"],
    snapshot: [".//form[contains(@id, 'educationHistory')]", "//fieldset[.//span[contains(., 'Education')] and .//table[contains(@class , 'custom-form-grid')]]", "//div[contains(@class, 'education-template')]"],
    addButton: [".//button[contains(@test-id, 'add-educationhistory-record')]", '//span[contains(@id, "AddEducation")]', '//a[contains(@class, "add-education-trigger")]'],
    saveButton: ['//a[contains(@class, "save-edit-trigger")]', '//a[contains(@class, "save-edit-trigger")]', './/following-sibling::div[contains(@class, "oracletaleocwsv2-btn-grouped")]//a[contains(@class, "save-edit-trigger") and @aria-label="Save"]'],
    fields: [{
      key: "Education Level",
      templateIndexes: [0, 1],
      xpath: [".//select[contains(@id, 'education_StudyLevel')]", ".//select[contains(@id, 'education_StudyLevel')]"],
      type: FIELD_TYPE.SELECT,
      delay: 2
    }, {
      key: "Education Level",
      templateIndexes: [2],
      xpath: ".//select[contains(@id, 'EDUCATION_CUSTOM_728')]",
      type: FIELD_TYPE.SELECT,
      delay: 2
    }, {
      key: "Education Status",
      xpath: [".//select[contains(@name, 'EDUCATION_STATUS')]", ".//select[contains(@name, 'EDUCATION_STATUS')]"],
      type: FIELD_TYPE.SELECT,
      delay: 2
    }, {
      key: "Type of School",
      templateIndexes: [1],
      xpath: ["", ".//select[contains(@id, 'education_UDFEducation_txtypeschool') or contains(@name, 'education_UDFEducation_txtypeschool')]", ""],
      type: FIELD_TYPE.SELECT,
      delay: 2
    }, {
      key: "Graduated",
      templateIndexes: [1],
      xpath: ["", ".//select[contains(@id, 'education_UDFEducation_Graduated')]"],
      type: FIELD_TYPE.SELECT,
      delay: 2
    }, {
      key: "Graduated",
      templateIndexes: [2],
      xpath: ".//select[contains(@id, 'EDUCATION_CUSTOM_1036')]",
      type: FIELD_TYPE.SELECT,
      delay: 2
    }, {
      key: "Is this a Career Technical Education (CTE/JVS) school.",
      templateIndexes: [0, 1],
      xpath: [".//select[contains(@name, 'Education_OH_CTE')]", ".//select[contains(@name, 'Education_OH_CTE')]"],
      type: FIELD_TYPE.SELECT,
      delay: 2
    }, {
      key: "isCurrent",
      alternateKey: "isCurrent",
      xpath: [".//input[contains(@id, 'notCompleted')]", ".//input[contains(@id, 'notCompleted')]"],
      isCheckbox: true,
      type: FIELD_TYPE.CHECKBOX,
      delay: 2
    }, {
      key: "Study",
      templateIndexes: [0, 1],
      alternateKey: "Program",
      xpath: [".//input[contains(@id, 'majorName')]", ".//input[contains(@id, 'education_Program')]"],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Major Field of Study",
      templateIndexes: [1],
      alternateKey: "Study",
      xpath: ["", ".//input[contains(@id, 'education_Program')]", ""],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Field of Study/Major",
      templateIndexes: [2],
      alternateKey: "Study",
      xpath: ["", "", ".//input[contains(@id, 'EDUCATION_fieldOfStudy')]"],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "What Was Your Major?",
      alternateKey: "Program",
      xpath: [".//input[contains(@id, 'majorName')]", ".//input[contains(@id, 'education_Program')]", ".//input[contains(@id, 'EDUCATION_CUSTOM_1197')]"],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Has this degree been completed",
      xpath: ".//select[contains(@id, 'education_UDFEducation_Degree_32_Completion_32_Status')]",
      type: FIELD_TYPE.SELECT,
      delay: 2
    }, {
      key: "Minor",
      xpath: ".//input[contains(@id, 'Minor') or contains(@name, 'Minor')]",
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "StartDate Month",
      alternateKey: "Date From Month",
      xpath: ["", ".//select[contains(@name, 'education_startDate.month')]", ".//select[contains(@name, 'dateFrom_month')]"],
      type: FIELD_TYPE.SELECT,
      delay: 2
    }, {
      key: "StartDate Year",
      alternateKey: "Date From Year",
      xpath: ["", ".//select[contains(@name, 'education_startDate.year')]", ".//select[contains(@name, 'dateFrom_year')]"],
      type: FIELD_TYPE.SELECT,
      delay: 2
    }, {
      key: "EndDate Month",
      alternateKey: "Date To Month",
      xpath: ["", ".//select[contains(@name, 'education_endDate.month')]", ".//select[contains(@name, 'dateTo_month')]"],
      type: FIELD_TYPE.SELECT,
      delay: 2
    }, {
      key: "EndDate Year",
      alternateKey: "Date To Year",
      xpath: ["", ".//select[contains(@name, 'education_endDate.year')]", ".//select[contains(@name, 'dateTo_year')]"],
      type: FIELD_TYPE.SELECT,
      delay: 2
    }, {
      key: "Graduation Date Month",
      alternateKey: "Date To Month",
      xpath: ["", ".//select[contains(@name, 'education_graduationDate.month')]", ".//select[contains(@name, 'dateTo_month')]"],
      type: FIELD_TYPE.SELECT,
      delay: 2
    }, {
      key: "Graduation Date Year",
      alternateKey: "Date To Year",
      xpath: ["", ".//select[contains(@name, 'education_graduationDate.year')]", ".//select[contains(@name, 'dateTo_year')]"],
      type: FIELD_TYPE.SELECT,
      delay: 2
    }, {
      key: "Graduation Date Projected",
      xpath: ["", ".//input[contains(@id, 'education_graduationDateProjected')]"],
      isCheckbox: true,
      delay: 2,
      type: FIELD_TYPE.CHECKBOX
    }, {
      key: "Start",
      xpath: [".//input[contains(@id, 'effectiveStart')]", ".//input[contains(@id, 'education_startDate')]"],
      format: startDate => startDate ? dayjs(startDate).format("YYYY-MM-DD") : "",
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "End",
      xpath: [".//input[contains(@id, 'effectiveEnd')]", ".//input[contains(@id, 'education_UDFEducation')]"],
      format: endDate => endDate ? dayjs(endDate).format("YYYY-MM-DD") : "",
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "School",
      alternateKey: "Institution",
      xpath: [".//input[contains(@id, 'schoolName')]", ".//input[contains(@id, 'education_Institution')]", ".//input[contains(@id, 'EDUCATION_schoolName')]"],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Degree Achieved",
      alternateKey: "Highest Degree Achieved",
      xpath: [".//input[contains(@id, 'degreeAchieved')]", ".//input[contains(@id, 'education_DegreeAchieved')]", ".//input[contains(@id, 'EDUCATION_degreeAchieved')]"],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Highest Degree Achieved",
      xpath: [".//select[contains(@id, 'degreeAchieved')]", ".//select[contains(@id, 'education_DegreeAchieved')]", ".//select[contains(@id, 'EDUCATION_CUSTOM_728')]"],
      type: FIELD_TYPE.SELECT,
      delay: 2
    }, {
      key: "I have obtained this degree",
      xpath: [".//select[contains(@id, 'UDFEducation_LP_EDU_GRAD1')]", ".//select[contains(@id, 'UDFEducation_LP_EDU_GRAD1')]", ".//select[contains(@id, 'UDFEducation_LP_EDU_GRAD1')]"],
      type: FIELD_TYPE.DROPDOWN,
      delay: 2
    }, {
      key: "Country",
      xpath: ".//input[contains(@id, 'countryCode') or contains(@name, 'Country')]",
      type: FIELD_TYPE.DROPDOWN,
      delay: 2
    }, {
      key: "City",
      xpath: ".//input[contains(@id, 'education_OtherInstitutionCity')]",
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Country",
      xpath: [".//input[contains(@id, 'countryCode') or contains(@name, 'Country')]", ".//select[contains(@id, 'education_OtherInstitutionLocation-0')]"],
      type: FIELD_TYPE.DROPDOWN,
      delay: 2
    }, {
      key: "State / Province",
      xpath: ".//input[contains(@id, 'StateProvince') or contains(@name, 'StateProvince')]",
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "State/Territory",
      templateIndexes: [2],
      xpath: ".//select[contains(@id, 'EDUCATION_state')]",
      type: FIELD_TYPE.SELECT,
      delay: 2
    }, {
      key: "Did You Graduate?",
      xpath: [".//select[contains(@id, 'EDUCATION_didYouGraduate')]", ".//select[contains(@name, 'EDUCATION_CUSTOM_1196')]", ".//select[contains(@id, 'EDUCATION_CUSTOM_1196')]"],
      type: FIELD_TYPE.SELECT,
      delay: 2
    }, {
      key: "City",
      xpath: ["", ".//input[contains(@id, 'City') or contains(@name, 'City')]", ".//input[contains(@id, 'EDUCATION_city')]", ".//input[contains(@id, 'EDUCATION_city')]"],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Years Completed",
      templateIndexes: [2],
      xpath: ["", "", ".//input[contains(@id, 'EDUCATION_CUSTOM_1035')]"],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "G.P.A",
      alternateKey: "gpa",
      xpath: ".//input[contains(@id, 'GPA') or contains(@name, 'GPA')]",
      type: FIELD_TYPE.TEXT,
      delay: 2
    }]
  },
  workExperience: {
    key: "workExperience",
    container: ["//div[contains(@test-id, 'work-history')]", "//span[@class=\"blockpanel\" and .//span[contains(., 'Work Experience')]]", "//div[contains(@aria-label, 'Work History')]"],
    snapshot: [".//div[contains(@class, 'employment-template')]", "//fieldset[.//span[contains(., 'Work Experience')]]", "//div[contains(@class, 'employment-template')]"],
    addButton: ['//a[@aria-label="Add Work History" and not(@disabled="disabled")]', '//span[contains(@id, "AddWorkExperience")]', '//a[contains(@class, "add-work-trigger")]'],
    saveButton: ['//a[contains(@class, "save-edit-trigger")]', '//a[contains(@class, "save-edit-trigger")]', './/following-sibling::div[contains(@class, "oracletaleocwsv2-btn-grouped")]//a[contains(@class, "save-edit-trigger") and @aria-label="Save"]'],
    fields: [{
      key: "Title",
      alternateKey: "jobTitle",
      xpath: [".//input[contains(@id, 'WORK_HISTORY_jobTitle')]", ".//input[contains(@id, 'experience_JobFunction')]", ".//input[contains(@id, 'WORK_HISTORY_jobTitle')]"],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Job Title",
      templateIndexes: [0, 1],
      alternateKey: "jobTitle",
      xpath: [".//input[contains(@id, 'WORK_HISTORY_jobTitle')]", ".//input[contains(@id, 'JOB_TITLE')]", ".//input[contains(@id, 'WORK_HISTORY_jobTitle')]"],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Job Title",
      alternateKey: "jobTitle",
      xpath: [".//input[contains(@id, 'ES2_BGC_UDF04')]", ".//input[contains(@id, 'ES2_BGC_UDF04')]", ".//input[contains(@id, 'ES2_BGC_UDF04')]"],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Position Title",
      templateIndexes: [1],
      alternateKey: "Title",
      xpath: ["", ".//input[contains(@id, 'experience_JobFunction') or contains(@id, 'experience_UDFExperience_Position_32_Title')]", ""],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Job Function",
      alternateKey: "Job Function / Title",
      xpath: [".//input[contains(@id, 'WORK_HISTORY_jobTitle')]", ".//input[contains(@name, 'experience_JobFunction')]", ".//input[contains(@id, 'experience_JobFunction')]"],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "okToContact",
      alternateKey: "Ok To Contact",
      xpath: [".//input[contains(@id, 'WORK_HISTORY_okToContact')]", ".//input[contains(@name, 'okToContact')]", ".//input[contains(@id, 'okToContact')]"],
      isCheckbox: true,
      delay: 2,
      type: FIELD_TYPE.CHECKBOX
    }, {
      key: "isCurrent",
      alternateKey: "Current Job",
      xpath: [".//input[contains(@id, 'isCurrent')]", ".//input[contains(@id, 'experience_CurrentEmployer')]", ""],
      isCheckbox: true,
      delay: 2,
      type: FIELD_TYPE.CHECKBOX
    }, {
      key: "Job Schedule",
      xpath: [".//input[contains(@id, 'UDFExperience_Job_32_Schedule')]", ".//input[contains(@id, 'UDFExperience_Job_32_Schedule')]", ".//input[contains(@id, 'UDFExperience_Job_32_Schedule')]"],
      isCheckbox: true,
      delay: 2,
      type: FIELD_TYPE.RADIOGROUP
    }, {
      key: "The supervisor may be contacted",
      xpath: [".//input[contains(@id, 'experience_PermissionToContact')]"],
      isCheckbox: true,
      delay: 2,
      type: FIELD_TYPE.CHECKBOX
    }, {
      key: "The supervisor may be contacted",
      xpath: [".//input[contains(@id, 'experience_PermissionToContact')]", ".//select[contains(@name, 'UDFExperience_tgh_contact_supervisor')]"],
      isCheckbox: false,
      delay: 2,
      type: FIELD_TYPE.SELECT
    }, {
      key: "Employer Name",
      templateIndexes: [0, 1],
      alternateKey: "Employer",
      xpath: [".//input[contains(@id, 'companyName')]", ".//input[contains(@id, 'experience_Employer')]", ".//input[contains(@id, 'WORK_EMPLOYER') or contains(@id, 'companyName')]"],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Company Name",
      alternateKey: "Company",
      xpath: [".//input[contains(@id, 'companyName')]", ".//input[contains(@id, 'experience_Employer')]", ".//input[contains(@id, 'WORK_EMPLOYER') or contains(@id, 'companyName')]"],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Current or Final Wage",
      alternateKey: "Final Wage",
      xpath: [".//input[contains(@id, 'WORK_HISTORY_finalRateOfPay')]", ".//input[contains(@id, 'finalRateOfPay')]", ""],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Wage Type",
      xpath: [".//select[contains(@id, 'WORK_HISTORY_CUSTOM_775')]", "", ""],
      type: FIELD_TYPE.SELECT,
      delay: 2
    }, {
      key: "Job Type",
      xpath: ["", ".//select[contains(@id, 'experience_UDFExperience_txjobtype')]", ""],
      type: FIELD_TYPE.SELECT,
      delay: 2
    }, {
      key: "If supervisory, number of employees you supervised?",
      xpath: ["", ".//input[contains(@id, 'experience_UDFExperience_txsupervnum')]", ""],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "BeginDate Month",
      alternateKey: "Date From Month",
      xpath: [".//input[contains(@name, 'workDateFrom_month')]", ".//select[contains(@name, 'experience_BeginDate.month')]", ".//select[contains(@name, 'workDateFrom_month')]"],
      type: FIELD_TYPE.SELECT,
      delay: 2
    }, {
      key: "BeginDate Year",
      alternateKey: "Date From Year",
      xpath: [".//input[contains(@name, 'workDateFrom_year')]", ".//select[contains(@name, 'experience_BeginDate.year')]", ".//select[contains(@name, 'workDateFrom_year')]"],
      type: FIELD_TYPE.SELECT,
      delay: 2
    }, {
      key: "EndDate Month",
      alternateKey: "Date To Month",
      xpath: [".//input[contains(@name, 'workDateTo_month')]", ".//select[contains(@name, 'experience_EndDate.month')]", ".//select[contains(@name, 'workDateTo_month')]"],
      type: FIELD_TYPE.SELECT,
      delay: 2
    }, {
      key: "EndDate Year",
      alternateKey: "Date To Year",
      xpath: [".//input[contains(@name, 'workDateTo_year')]", ".//select[contains(@name, 'experience_EndDate.year')]", ".//select[contains(@name, 'workDateTo_year')]"],
      type: FIELD_TYPE.SELECT,
      delay: 2
    }, {
      key: "Hours Worked per Week",
      xpath: ["", ".//input[contains(@id, 'experience_UDFExperience_txnumhours')]", ""],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Start",
      xpath: ".//input[contains(@id, 'effectiveStart')]",
      format: startDate => startDate ? (startDate.split("-").length === 2 && (startDate += "-01"), dayjs(startDate).format("YYYY-MM-DD")) : "",
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "End",
      xpath: ".//input[contains(@id, 'effectiveEnd')]",
      format: endDate => endDate ? (endDate.split("-").length === 2 && (endDate += "-01"), dayjs(endDate).format("YYYY-MM-DD")) : "",
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Company City State",
      templateIndexes: [2],
      xpath: ".//input[contains(@id, 'WORK_HISTORY_companyCityState')]",
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Company Phone",
      templateIndexes: [2],
      xpath: ".//input[contains(@id, 'WORK_HISTORY_companyPhone')]",
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "State/Province",
      alternateKey: "State",
      xpath: [".//input[contains(@id, 'stateCode')]", ".//input[contains(@id, 'State')]", ".//input[contains(@id, 'State')]"],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Address Line 1",
      alternateKey: "location",
      xpath: ".//input[contains(@name, 'Address1')]",
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "City",
      templateIndexes: [1],
      alternateKey: "City",
      xpath: ["", ".//input[contains(@id, 'experience_UDFExperience_txcity') or contains(@id, 'City')]", ""],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "City",
      alternateKey: "City",
      xpath: [".//input[contains(@name, 'City')]", "", ".//input[contains(@id, 'City')]"],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "State",
      templateIndexes: [1],
      alternateKey: "State/Province",
      xpath: ["", ".//input[contains(@id, 'experience_UDFExperience_txstate') or contains(@name, 'experience_UDFExperience_txstate') or contains(@id, 'UDFExperience_txstate')]", ""],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "State/Province",
      templateIndexes: [1],
      alternateKey: "State",
      xpath: ["", ".//input[contains(@id, 'experience_UDFExperience_txstate') or contains(@name, 'experience_UDFExperience_txstate') or contains(@id, 'UDFExperience_txstate')]", ""],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Division / Dept.",
      alternateKey: "Division",
      xpath: ".//input[contains(@name, 'DivisionDept')]",
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Supervisor",
      alternateKey: "Direct Supervisor",
      xpath: [".//input[contains(@name, 'SupervisorName')]", ".//input[contains(@name, 'SUPERVISOR')]", ".//input[contains(@name, 'directSupervisor')]"],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Supervisor's Name",
      alternateKey: "Supervisor",
      xpath: [".//input[contains(@name, 'SupervisorName')]", ".//input[contains(@name, 'experience_Supervisor')]", ".//input[contains(@name, 'directSupervisor')]"],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Reason for Leaving",
      alternateKey: "Reason For Leaving",
      xpath: [".//input[contains(@name, 'WORK_HISTORY_reasonForLeaving')]", ".//input[contains(@name, 'UDFExperience_tgh_reason')]", ".//input[contains(@name, 'Reason_Leaving')]"],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Specific reason for leaving (If current job, type NA)",
      alternateKey: "Reason For Leaving",
      xpath: ["", ".//textarea[contains(@id, 'experience_UDFExperience_txleavereasn')]", ""],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Summary of experience including special training/skills/qualifications you have used in the performance of this job",
      templateIndexes: [1],
      alternateKey: "jobDescriptions",
      xpath: ["", ".//textarea[contains(@id, 'experience_UDFExperience_SUM_EXP') or contains(@id, 'experience_Responsibility')]", ""],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Supervisor's Title",
      templateIndexes: [1],
      xpath: ["", ".//input[contains(@id, 'experience_supervisorTitle')]", ""],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Supervisor Title",
      templateIndexes: [2],
      alternateKey: "Supervisor's Title",
      xpath: ".//input[contains(@id, 'WORK_HISTORY_supervisorTitle')]",
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Supervisor's Phone",
      templateIndexes: [1],
      xpath: ["", ".//input[contains(@id, 'experience_SupervisorPhone')]", ""],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Supervisor's Email Address",
      templateIndexes: [1],
      xpath: ["", ".//input[contains(@id, 'experience_SupervisorEmail')]", ""],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Reason for Leaving",
      alternateKey: "Specific reason for leaving (If current job, type NA)",
      xpath: [".//select[contains(@name, 'WORK_HISTORY_reasonForLeaving')]", ".//input[contains(@name, 'UDFExperience_tgh_reason')]", ".//select[contains(@name, 'reasonForLeaving')]"],
      type: FIELD_TYPE.SELECT,
      delay: 2
    }, {
      key: "Reason for Leaving",
      alternateKey: "Reason For Leaving",
      xpath: [".//input[contains(@name, 'WORK_HISTORY_reasonForLeaving')]", ".//input[contains(@name, 'UDFExperience_tgh_reason')]", ".//input[contains(@name, 'Reason_Leaving')]"],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Name During Employment",
      xpath: [".//input[contains(@name, 'NameWhileEmployed')]", ".//input[contains(@name, 'NameWhileEmployed')]", ".//input[contains(@name, 'NameWhileEmployed')]"],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Duties and Responsibilities",
      alternateKey: "Achievements",
      xpath: [".//textarea[contains(@name, 'WORK_HISTORY_jobDescription')]", ".//textarea[contains(@id, 'experience_Responsibility')]"],
      xpath2: ".//textarea[contains(@name, 'WORK_HISTORY_jobDescription')]",
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Achievements",
      alternateKey: "Duties/Responsibilities",
      xpath: [".//textarea[contains(@name, 'WORK_HISTORY_jobDescription')]", ".//textarea[contains(@id, 'experience_Responsibility')]"],
      xpath2: ".//textarea[contains(@name, 'WORK_HISTORY_jobDescription')]",
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Job Duties",
      alternateKey: "Duties and Responsibilities",
      xpath: [".//textarea[contains(@name, 'WORK_HISTORY_jobDescription')]", ".//textarea[contains(@name, 'experience_Responsibility')]"],
      type: FIELD_TYPE.TEXT,
      delay: 2
    }, {
      key: "Description",
      templateIndexes: [2],
      alternateKey: "jobDescriptions",
      xpath: ".//textarea[contains(@name, 'WORK_HISTORY_jobDescription') or contains(@id, 'WORK_HISTORY_jobDescription')]",
      type: FIELD_TYPE.TEXT,
      delay: 2
    }]
  }
};
function isTaleoDisplayNone(element) {
  if (!(element instanceof HTMLElement)) return false;
  const hasHiddenClass = element.classList.contains("oracletaleocwsv2-snapshot-display-none") || element.classList.contains("oracletaleocwsv2-display-none");
  if (!hasHiddenClass) return false;
  const computedStyle = window.getComputedStyle(element);
  return computedStyle.display === "none" || computedStyle.visibility === "hidden";
}
function isElementVisible(element) {
  if (!(element instanceof HTMLElement)) return false;
  let currentElement = element;
  while (currentElement) {
    if (currentElement.hidden || currentElement.getAttribute("aria-hidden") === "true" || isTaleoDisplayNone(currentElement)) return false;
    const computedStyle = window.getComputedStyle(currentElement);
    if (computedStyle.display === "none" || computedStyle.visibility === "hidden") return false;
    currentElement = currentElement.parentElement;
  }
  return true;
}
function findVisibleInput(selector, root: ParentNode = document) {
  const inputs = Array.from(root.querySelectorAll(selector)).filter(element => element instanceof HTMLInputElement);
  return inputs.find(input => isElementVisible(input)) || inputs.find(input => isElementVisible(input.parentElement)) || null;
}
function findActiveResumeStep() {
  const activeSteps = Array.from(document.querySelectorAll('.oracletaleocwsv2-step.oracletaleocwsv2-active[id^="step-"]')).filter(element => element instanceof HTMLElement);
  for (const step of activeSteps) {
    const stepTitleElement = step.querySelector(".oracletaleocwsv2-step-title .title");
    const embeddedTitleInput = step.querySelector<HTMLInputElement>('input[name="embeddedPageStepTitle"]');
    const stepTitle = stepTitleElement?.textContent?.trim() || embeddedTitleInput?.value?.trim() || "";
    const resumeContent = step.querySelector("div.oracletaleocwsv2-dynamic-content.oracletaleocwsv2-dynamic-content-resume");
    const hasResumeInput = !!resumeContent?.querySelector([CWS_V2_RESUME_INPUT_SELECTOR, CWS_V2_RESUME_LAUNCHER_SELECTOR].join(", "));
    if (resumeContent && (/resume and questions/i.test(stepTitle) || hasResumeInput)) return step;
  }
  return null;
}
function findActiveResumeContent() {
  const resumeStep = findActiveResumeStep();
  return resumeStep ? resumeStep.querySelector("div.oracletaleocwsv2-dynamic-content.oracletaleocwsv2-dynamic-content-resume") : null;
}
function findResumeLauncher() {
  const resumeContent = findActiveResumeContent();
  const addResumeButton = resumeContent?.querySelector('a[aria-label="Add Resume"]');
  return resumeContent && addResumeButton && isElementVisible(addResumeButton) ? {
    root: resumeContent,
    addResumeButton
  } : null;
}
async function waitForResumeLauncher() {
  let launcher = null;
  const isReady = await waitForCondition(() => !!(launcher = findResumeLauncher()), {
    timeout: 4000,
    interval: 100,
    observeTarget: document.body
  });
  return isReady ? launcher : null;
}
function isInputEnabled(input) {
  return !!input && !input.disabled;
}
function isUsableFileInput(input) {
  const parentElement = input?.parentElement ?? null;
  return !!input && !input.disabled && (isElementVisible(input) || isElementVisible(parentElement));
}
function findResumeSectionRoot(input) {
  let currentElement = input;
  while (currentElement) {
    if (RESUME_SECTION_ROOT_SELECTORS.some(selector => currentElement.matches(selector))) return currentElement;
    currentElement = currentElement.parentElement;
  }
  return input.parentElement;
}
function findResumeUploadTarget() {
  const resumeContent = findActiveResumeContent();
  const cwsV2Input = resumeContent ? findVisibleInput(CWS_V2_RESUME_INPUT_SELECTOR, resumeContent) : null;
  if (isInputEnabled(cwsV2Input)) return {
    input: cwsV2Input,
    template: "cwsv2",
    root: findResumeSectionRoot(cwsV2Input)
  };
  const attachedFilesInput = findVisibleInput(ATTACHED_FILES_INPUT_SELECTOR);
  if (isUsableFileInput(attachedFilesInput)) return {
    input: attachedFilesInput,
    template: "attached-files",
    root: findResumeSectionRoot(attachedFilesInput)
  };
  const resumeParsingInput = findVisibleInput(RESUME_PARSING_INPUT_SELECTOR);
  if (isUsableFileInput(resumeParsingInput)) return {
    input: resumeParsingInput,
    template: "resume-parsing",
    root: findResumeSectionRoot(resumeParsingInput)
  };
  const resumeUploadInput = findVisibleInput(RESUME_UPLOAD_INPUT_SELECTOR);
  return isUsableFileInput(resumeUploadInput) ? {
    input: resumeUploadInput,
    template: "resume-upload",
    root: findResumeSectionRoot(resumeUploadInput)
  } : null;
}
async function expandCwsV2ResumeUploadTarget() {
  const launcher = await waitForResumeLauncher();
  if (!launcher) {
    console.warn("[TaleoResumeUpload] failed", {
      reason: "cws-v2-resume-launcher-not-ready"
    });
    return null;
  }
  const {
    root,
    addResumeButton
  } = launcher;
  console.info("[TaleoResumeUpload] cws-v2-expand", {
    action: "add-resume"
  });
  triggerClick(addResumeButton);
  const isInputReady = await waitForCondition(() => isInputEnabled(findVisibleInput(CWS_V2_RESUME_INPUT_SELECTOR, root)), {
    timeout: 2000,
    interval: 100,
    observeTarget: root
  });
  if (!isInputReady) {
    console.warn("[TaleoResumeUpload] failed", {
      reason: "cws-v2-resume-input-not-ready"
    });
    return null;
  }
  const resumeInput = findVisibleInput(CWS_V2_RESUME_INPUT_SELECTOR, root);
  return isInputEnabled(resumeInput) ? {
    input: resumeInput,
    template: "cwsv2",
    root: findResumeSectionRoot(resumeInput)
  } : null;
}
function findResumeCommitButton(uploadTarget) {
  const root = uploadTarget.root || document;
  return uploadTarget.template === "attached-files" ? root.querySelector('input[type="button"][id*="AttachedFilesBlock-attachFileCommand"], input[type="button"][name*="AttachedFilesBlock-attachFileCommand"], input[type="button"][title*="Attach the file"], input[type="button"][value="Attach"]') || getFirstOrderedNode("//input[@type=\"button\" and (contains(@id, 'AttachedFilesBlock-attachFileCommand') or contains(@name, 'AttachedFilesBlock-attachFileCommand') or @title='Attach the file' or @value='Attach')]", root) : uploadTarget.template === "cwsv2" || uploadTarget.template === "resume-upload" ? root.querySelector('a[aria-label="Save"]') || getFirstOrderedNode('//a[@aria-label="Save" and not(@disabled="disabled")]', root) : null;
}
function assignInputFiles(input, files) {
  const filesSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "files")?.set;
  if (filesSetter) filesSetter.call(input, files);else input.files = files;
  return !!input.files?.length;
}
const CWS_V2_RESUME_CONTENT_SELECTOR = RESUME_SECTION_ROOT_SELECTORS[0];
function getTaleoApplyRequisitionUrl() {
  const url = new URL(location.href);
  const hostPrefix = /^(ph[a-z])\.tbe\.taleo\.net$/.exec(url.hostname)?.[1];
  const pathPrefix = /^\/(ph[a-z]\d{2})\/ats\/careers\/v2\/applyRequisition$/.exec(url.pathname)?.[1];
  return url.protocol === "https:" && !url.port && !url.username && !url.password && hostPrefix && pathPrefix?.startsWith(hostPrefix) ? url : null;
}
function findSaveTimeUploadButton() {
  const activeSteps = document.querySelectorAll('form#TBE_theForm .oracletaleocwsv2-step.oracletaleocwsv2-active[id^="step-"]');
  if (activeSteps.length !== 1) return null;
  const activeStep = activeSteps[0];
  const uploadButton = activeStep.querySelector('.uploadProfileFormGroup button#uploadButtonProfile[type="button"][aria-label="Upload resume"]');
  return !uploadButton || uploadButton.matches(":disabled, [aria-disabled='true']") || !isElementVisible(uploadButton) || document.querySelector(`${CWS_V2_RESUME_CONTENT_SELECTOR} .oracletaleocwsv2-instance[data-type="resume"], #uploadButtonProfile ~ .resumeSavedMessage`) || Array.from(activeStep.querySelectorAll("input:not([type=hidden]), select, textarea")).some(isFieldDirty) ? null : uploadButton;
}
function isFieldDirty(field) {
  if (field instanceof HTMLSelectElement) {
    const options = Array.from(field.options);
    const defaultSelectedOptions = options.filter(option => option.defaultSelected);
    if (field.multiple) return options.some(option => option.selected !== option.defaultSelected);
    const defaultOption = defaultSelectedOptions[defaultSelectedOptions.length - 1] ?? (field.size <= 1 ? options.find(option => !option.matches(":disabled")) : undefined);
    return field.selectedIndex !== (defaultOption?.index ?? -1);
  }
  return field instanceof HTMLInputElement && /^(checkbox|radio)$/.test(field.type) ? field.checked !== field.defaultChecked : field.value !== field.defaultValue;
}
function isExpectedAttachResumeForm(form, applyUrl) {
  let actionUrl;
  try {
    actionUrl = new URL(form.action);
  } catch {
    return false;
  }
  return actionUrl.origin === applyUrl.origin && !actionUrl.username && !actionUrl.password && actionUrl.pathname === applyUrl.pathname.replace(/applyRequisition$/, "attachResume") && form.method === "post" && form.enctype === "multipart/form-data" && (!form.target || form.target === "_self") && actionUrl.searchParams.getAll("fileAttaching").join() === "true" && ["org", "cws", "rid"].every(paramName => {
    const expectedValues = applyUrl.searchParams.getAll(paramName);
    const actualValues = actionUrl.searchParams.getAll(paramName);
    return expectedValues.length === 1 && !!expectedValues[0] && actualValues.length === 1 && actualValues[0] === expectedValues[0];
  });
}
export async function startTaleoSaveTimeResumeUpload(resumeInfo) {
  let resumeData;
  const applyUrl = getTaleoApplyRequisitionUrl();
  if (!applyUrl || !findSaveTimeUploadButton() || document.querySelector(SAVE_TIME_LOCAL_FORM_SELECTOR)) return false;
  try {
    resumeData = await fetchPdfAsBlob(resumeInfo);
  } catch {
    checkpoint();
    return false;
  }
  checkpoint();
  const resumeFile = resumeData?.files?.[0];
  const fileExtension = resumeFile && /\.[^.]+$/.exec(resumeFile.name)?.[0];
  if (!resumeFile || resumeFile.size === 0 || resumeFile.size > 10485760 || !fileExtension || !ALLOWED_RESUME_EXTENSIONS.includes(fileExtension)) return false;
  const uploadButton = findSaveTimeUploadButton() as HTMLButtonElement;
  if (!uploadButton || applyUrl.href !== location.href || document.querySelector(SAVE_TIME_LOCAL_FORM_SELECTOR)) return false;
  const preventFileDialogClick = event => {
    if (event.target instanceof HTMLInputElement && event.target.matches(`${SAVE_TIME_LOCAL_FORM_SELECTOR} ${CWS_V2_RESUME_INPUT_SELECTOR}`)) event.preventDefault();
  };
  document.addEventListener("click", preventFileDialogClick, true);
  try {
    uploadButton.click();
  } finally {
    document.removeEventListener("click", preventFileDialogClick, true);
  }
  const saveTimeForm = document.querySelector(SAVE_TIME_LOCAL_FORM_SELECTOR);
  const fileInput = saveTimeForm?.querySelector<HTMLInputElement>(CWS_V2_RESUME_INPUT_SELECTOR);
  return !(!saveTimeForm || !fileInput || fileInput.form !== saveTimeForm || fileInput.matches(":disabled") || fileInput.files?.length) && !!isExpectedAttachResumeForm(saveTimeForm, applyUrl) && !!fileInput.accept.split(",").map(acceptType => acceptType.trim()).includes(fileExtension) && !!assignInputFiles(fileInput, resumeData.files) && (fileInput.dispatchEvent(new Event("change", {
    bubbles: true
  })), true);
}
function getUploadedResumeName(root) {
  const accordionTitle = root.querySelector(".oracletaleocwsv2-accordion-head .oracletaleocwsv2-head-title");
  const uploadedResumeInput = root.querySelector('input[name="uploaded_resume"], #uploaded_resume');
  return accordionTitle?.textContent?.trim() || uploadedResumeInput?.value?.trim() || "";
}
function isButtonEnabled(button) {
  return !!button && button.getAttribute("disabled") !== "disabled" && !button.hasAttribute("disabled") && button.getAttribute("aria-disabled") !== "true";
}
async function waitForResumeUploadReady(uploadTarget, fileName) {
  if (uploadTarget.template === "cwsv2") {
    const root = uploadTarget.root || document;
    return waitForCondition(() => {
      const currentFileName = uploadTarget.input.files?.[0]?.name?.trim() || getUploadedResumeName(root);
      const commitButton = findResumeCommitButton(uploadTarget);
      return !!currentFileName && (currentFileName === fileName || currentFileName.includes(fileName) || fileName.includes(currentFileName)) && isButtonEnabled(commitButton);
    }, {
      timeout: 3000,
      interval: 100,
      observeTarget: root
    });
  }
  return waitForCondition(() => uploadTarget.input.files?.[0]?.name === fileName, {
    timeout: 1500,
    interval: 100
  });
}
async function waitForResumeCommitted(uploadTarget, fileName) {
  if (uploadTarget.template !== "cwsv2") return true;
  const root = uploadTarget.root || document;
  return waitForCondition(() => {
    const uploadedName = getUploadedResumeName(root);
    return !!uploadedName && (uploadedName === fileName || uploadedName.includes(fileName) || fileName.includes(uploadedName));
  }, {
    timeout: 4000,
    interval: 150,
    observeTarget: root
  });
}
function isResumeFileInput(element) {
  return element instanceof HTMLInputElement && element.type === "file" && element.matches(RESUME_FILE_INPUT_SELECTOR);
}
function normalizeValues(value) {
  return (Array.isArray(value) ? value : [value]).map(item => String(item ?? "").trim()).filter(Boolean);
}
function getMonthVariants(value) {
  const text = String(value ?? "").trim();
  if (!text) return [];
  const variants = new Set([text]);
  const parsedMonth = dayjs(text, ["MMMM", "MMM"], true);
  if (parsedMonth.isValid()) {
    variants.add(String(parsedMonth.month() + 1));
    variants.add(String(parsedMonth.month() + 1).padStart(2, "0"));
  }
  return Array.from(variants);
}
function isBooleanCheckboxMatch(value, checkboxLabel, fieldLabel) {
  return value.toLowerCase() === "true" && checkboxLabel.toLowerCase() === "yes" || value.toLowerCase() === "false" && checkboxLabel.toLowerCase() === "no" || checkboxLabel.includes("have read") && value.toLowerCase() === "true" || isMatched(checkboxLabel, fieldLabel) && value.toLowerCase() === "true";
}
function isDropdownOptionMatch(optionText, value) {
  return optionText.toLowerCase() === value.toLowerCase() || optionText.toLowerCase() === "yes" && (value.toLowerCase() === "true" || value === "1") || optionText.toLowerCase() === "no" && (value.toLowerCase() === "false" || value === "0");
}
function getCheckboxLabelText(checkbox) {
  let labelElement = null;
  const antLabel = getFirstOrderedNode("./ancestor::label[contains(@class, 'ant-')]", checkbox);
  const forLabel = document.querySelector(`[for="${checkbox.id}"]`);
  labelElement = antLabel || forLabel;
  if (checkbox.id === "agreeCheckbox") labelElement = document.querySelector(`#${checkbox.id}Label`);
  return labelElement?.innerText?.toLowerCase().trim() || "";
}
function isDatepickerInput(element) {
  return element.tagName === "INPUT" && (element.classList.contains("oracletaleocwsv2-datepicker-trigger") || /M\/D\/Y/i.test(element.getAttribute("placeholder") || ""));
}
function getClassicDateFieldName(fieldKey) {
  return fieldKey === "BeginDate Month" || fieldKey === "BeginDate Year" ? "BeginDate" : fieldKey === "EndDate Month" || fieldKey === "EndDate Year" ? "EndDate" : null;
}
function getEntryDateValue(dateFieldName, entry) {
  return dateFieldName === "BeginDate" ? String(entry.Start || entry["Start Date"] || "").trim() : String(entry.End || entry["End Date"] || "").trim();
}
function findHiddenDateInput(recordNode, dateFieldName) {
  return Array.from(recordNode.querySelectorAll(`input[type="hidden"][id*="${dateFieldName}"], input[type="hidden"][name*="${dateFieldName}"]`)).find(input => {
    if (!(input instanceof HTMLInputElement)) return false;
    const inputId = input.id || "";
    const inputName = input.getAttribute("name") || "";
    return inputId.includes(dateFieldName) || inputName.includes(dateFieldName);
  }) || null;
}
function setNativeValue(input, value) {
  const prototype = Object.getPrototypeOf(input);
  const valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  if (valueSetter) valueSetter.call(input, value);else input.value = value;
}
function clickVisibleElement(element) {
  if (element && isElementVisible(element)) {
    element.focus?.();
    element.dispatchEvent(new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true
    }));
    element.dispatchEvent(new MouseEvent("mouseup", {
      bubbles: true,
      cancelable: true
    }));
    element.dispatchEvent(new MouseEvent("click", {
      bubbles: true,
      cancelable: true
    }));
  }
}
function findDateTimeWrapper(input) {
  return input.closest("span.input-date-time") || input.parentElement?.querySelector("span.input-date-time");
}
function findDateDisplayElement(wrapper) {
  return wrapper?.querySelector(".input-date-time-text") || wrapper?.querySelector('[id$=".display"]');
}
function findCalendarPopup(displayId) {
  const candidateIds = [displayId, displayId?.replace(/\.display$/, "-table")].filter(Boolean);
  for (const candidateId of candidateIds) {
    const calendarElement = document.getElementById(candidateId);
    if (calendarElement && isElementVisible(calendarElement)) return calendarElement;
  }
  return Array.from(document.querySelectorAll(CALENDAR_SELECTORS.join(", "))).find(element => element instanceof HTMLElement && isElementVisible(element) && !!element.querySelector("a, button, td, select"));
}
function getCalendarCaption(calendar) {
  return calendar.querySelector("caption")?.textContent?.trim() || calendar.querySelector("th.title")?.textContent?.trim() || "";
}
function parseCalendarCaption(caption) {
  const match = caption.trim().match(/^(January|February|March|April|May|June|July|August|September|October|November|December),\s*(\d{4})$/i);
  if (!match) return null;
  const monthIndex = LOWERCASE_MONTH_NAMES.indexOf(match[1].toLowerCase());
  return monthIndex < 0 ? null : {
    month: monthIndex,
    year: Number(match[2])
  };
}
function isDisabledDayCell(cell) {
  const className = typeof cell.className === "string" ? cell.className.toLowerCase() : "";
  const ariaDisabled = cell.getAttribute("aria-disabled");
  return className.includes("disabled") || className.includes("othermonth") || className.includes("outside") || ariaDisabled === "true" || cell.hasAttribute("disabled");
}
function findDayCell(calendar, day) {
  const dayText = String(day);
  return Array.from(calendar.querySelectorAll("td.day, td.day.weekend")).find(cell => {
    if (!(cell instanceof HTMLElement) || !isElementVisible(cell) || isDisabledDayCell(cell)) return false;
    const cellText = cell.textContent?.trim() || "";
    return cellText === dayText && cell.tagName === "TD";
  });
}
function findCalendarControl(calendar, controlSuffix) {
  return calendar.querySelector(`[id$="${controlSuffix}"]`) || Array.from(calendar.querySelectorAll("a, th, td")).filter(element => element instanceof HTMLElement && isElementVisible(element)).find(candidate => {
    const candidateId = candidate.id || "";
    const candidateText = candidate.textContent?.trim().toLowerCase() || "";
    return !!candidateId.endsWith(controlSuffix) || controlSuffix === "done" && candidateText === "done";
  });
}
async function navigateCalendarToMonth(calendar, targetDate) {
  if (!targetDate) return false;
  for (let attempt = 0; attempt < 240; attempt++) {
    const displayedMonth = parseCalendarCaption(getCalendarCaption(calendar));
    if (!displayedMonth) break;
    if (displayedMonth.year === targetDate.year() && displayedMonth.month === targetDate.month()) return true;
    const isDifferentYear = displayedMonth.year !== targetDate.year();
    const navigationDirection = isDifferentYear && displayedMonth.year > targetDate.year() ? "prev-year" : isDifferentYear && displayedMonth.year < targetDate.year() ? "next-year" : displayedMonth.month > targetDate.month() ? "prev-month" : "next-month";
    const navigationButton = findCalendarControl(calendar, navigationDirection);
    if (!navigationButton) break;
    clickVisibleElement(navigationButton);
    await delay(180);
  }
  return false;
}
async function selectCalendarDate(calendar, value) {
  const targetDate = parseTaleoDateValue(value);
  if (!targetDate) return false;
  const isMonthReached = await navigateCalendarToMonth(calendar, targetDate);
  if (!isMonthReached) return false;
  const calendarRoot = findCalendarPopup(calendar.id) || calendar;
  const dayCell = findDayCell(calendarRoot, targetDate.date());
  if (!dayCell) return false;
  clickVisibleElement(dayCell);
  await delay(250);
  const doneButton = findCalendarControl(calendarRoot, "done");
  if (doneButton) {
    clickVisibleElement(doneButton);
    await delay(250);
  }
  return true;
}
export async function fillTaleoClassicDateField(hiddenInput, value) {
  if (!hiddenInput || !value || !parseTaleoDateValue(value)) return false;
  const dateTimeWrapper = findDateTimeWrapper(hiddenInput);
  const displayElement = findDateDisplayElement(dateTimeWrapper);
  const displayId = displayElement?.id || hiddenInput.id || null;
  clickVisibleElement(displayElement);
  await delay(150);
  const calendar = findCalendarPopup(displayId);
  if (calendar) {
    const isDateSelected = await selectCalendarDate(calendar, value);
    if (isDateSelected) return true;
  }
  const formattedValue = formatClassicTaleoDateValue(value);
  return !!formattedValue && (setNativeValue(hiddenInput, formattedValue), hiddenInput.setAttribute("value", formattedValue), displayElement && (displayElement.textContent = formattedValue), hiddenInput.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  })), hiddenInput.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  })), displayElement?.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  })), displayElement?.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  })), dateTimeWrapper?.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  })), dateTimeWrapper?.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  })), await delay(100), document.body?.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  })), document.body?.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true
  })), document.body?.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true
  })), true);
}
function isEditable(element) {
  return element.isConnected && !element.matches(":disabled") && !("readOnly" in element && element.readOnly) && !element.closest('[aria-disabled="true"], [aria-readonly="true"]');
}
function isFieldValid(field) {
  return field.checkValidity() && !field.closest('[aria-invalid="true"]');
}
export async function fillTaleoTextField(field, value) {
  if (!field || !isEditable(field)) return false;
  const textValue = isDatepickerInput(field) ? formatTaleoDatepickerInputValue(String(value ?? "")) : String(value ?? "");
  if (!textValue) return false;
  const prototype = Object.getPrototypeOf(field);
  const valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  field.focus();
  if (!isEditable(field)) return false;
  const validationClone = field.cloneNode(true);
  validationClone.value = textValue;
  return !!validationClone.checkValidity() && (valueSetter ? valueSetter.call(field, textValue) : field.value = textValue, field.tagName === "INPUT" && field.setAttribute("value", textValue), field.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  })), field.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  })), field.dispatchEvent(new FocusEvent("blur", {
    bubbles: true,
    cancelable: true
  })), field.blur(), isDatepickerInput(field) && (await delay(100), document.body?.focus?.(), document.body?.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  })), document.body?.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true
  })), document.body?.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true
  }))), await delay(100), isEditable(field) && isFieldValid(field) && field.value === textValue);
}
export async function fillTaleoSelectField(select, value) {
  if (!select || !isEditable(select)) return false;
  const values = normalizeValues(value);
  const candidateValues = values.flatMap(answer => getMonthVariants(answer));
  const focusEvent = new FocusEvent("focus", {
    bubbles: true,
    cancelable: true,
    view: window
  });
  select.dispatchEvent(focusEvent);
  select.focus();
  if (!isEditable(select)) return false;
  const selectedIndexSetter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "selectedIndex")?.set;
  const valueSetter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value")?.set;
  if (select.options && select.options.length > 0) for (let optionIndex = 0; optionIndex < select.options.length; optionIndex++) {
    const option = select.options[optionIndex];
    const optionText = option?.text?.trim() || "";
    const optionValue = option?.value?.trim() || "";
    if (!(!optionText && !optionValue || option.disabled || option.closest("optgroup")?.disabled) && candidateValues.some(candidate => isMatched(candidate, optionText) || isMatched(candidate, optionValue))) {
      select.selectedIndex = optionIndex;
      selectedIndexSetter?.call(select, optionIndex);
      valueSetter?.call(select, option.value);
      option.selected = true;
      select.dispatchEvent(new Event("input", {
        bubbles: true,
        cancelable: true
      }));
      select.dispatchEvent(new Event("change", {
        bubbles: true,
        cancelable: true
      }));
      await delay(100);
      select.blur();
      await delay(100);
      const selectedText = select.selectedOptions?.[0]?.textContent?.trim() || select.options[select.selectedIndex]?.text?.trim() || "";
      const selectedValue = select.value?.trim() || "";
      const isSelectionMatched = candidateValues.some(candidate => isMatched(selectedText, candidate) || isMatched(selectedValue, candidate));
      return isSelectionMatched && isEditable(select) && isFieldValid(select) && select.selectedOptions[0] === option;
    }
  }
  select.blur();
  return false;
}
export async function fillTaleoHardCodeSelectField(select, value) {
  const isFilled = await fillTaleoSelectField(select, normalizeValues(value));
  if (!isFilled) return false;
  const suggestionSpan = document.querySelector("span.sugInput-sug-span");
  if (suggestionSpan) {
    suggestionSpan.dispatchEvent(new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true
    }));
    await delay(200);
  }
  return true;
}
function isCheckboxOptionMatched(checkbox, value, fieldLabel) {
  if (checkbox.ownerDocument && checkbox.ownerDocument !== document) {
    const optionText = getDisabilityOptionText(checkbox).toLowerCase();
    return !!optionText && optionText === value.toLowerCase().trim();
  }
  const labelText = getCheckboxLabelText(checkbox);
  return !!labelText && (labelText === value.toLowerCase().trim() || isBooleanCheckboxMatch(value, labelText, fieldLabel));
}
export async function fillTaleoCheckboxField(field, value) {
  const values = normalizeValues(value);
  const checkboxes = field.$checkboxs;
  const isCrossDocumentDisability = field.label === "Disability" && checkboxes.some(checkbox => checkbox.ownerDocument && checkbox.ownerDocument !== document);
  if (!values.length || isCrossDocumentDisability && values.length !== 1 || values.some(expectedValue => !checkboxes.some(checkbox => isCheckboxOptionMatched(checkbox, expectedValue, field.label)))) return false;
  const targetCheckboxes = checkboxes.filter(checkbox => values.some(expectedValue => isCheckboxOptionMatched(checkbox, expectedValue, field.label)));
  if (targetCheckboxes.some(checkbox => !isEditable(checkbox)) || checkboxes.some(checkbox => checkbox.checked && !targetCheckboxes.includes(checkbox))) return false;
  for (const targetCheckbox of targetCheckboxes) if (!(await fillTaleoRadioCheckField(targetCheckbox, values, field.label))) return false;
  return checkboxes.every(checkbox => checkbox.checked === targetCheckboxes.includes(checkbox)) && targetCheckboxes.every(checkbox => isEditable(checkbox) && isFieldValid(checkbox));
}
export async function fillTaleoRadioCheckField(input, value, fieldLabel) {
  const values = normalizeValues(value);
  return !!(input && isEditable(input) && values.some(expectedValue => isCheckboxOptionMatched(input, expectedValue, fieldLabel))) && (await fillCheckbox(input, true), await delay(200), isEditable(input) && input.checked && isFieldValid(input));
}
export async function fillTaleoDropdownField(dropdown, value, fieldLabel, overrideValue?) {
  if (!dropdown) return false;
  let values = normalizeValues(value);
  if (fieldLabel.includes("Phone Number") && overrideValue) values = [String(overrideValue).trim()];
  if (values.length === 0) return false;
  const focusEvent = new FocusEvent("focus", {
    bubbles: true,
    cancelable: true,
    view: window
  });
  dropdown.dispatchEvent(focusEvent);
  dropdown.focus?.();
  dropdown.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true
  }));
  await delay(200);
  const mouseDownEvent = document.createEvent("MouseEvents");
  mouseDownEvent.initEvent("mousedown", true, true);
  dropdown.dispatchEvent(mouseDownEvent);
  await delay(200);
  const listId = dropdown.id + "_list";
  const listElement = document.querySelector(`#${listId}`);
  const listItems = Array.from(listElement?.children || []);
  for (const listItem of listItems) {
    let itemText = listItem.textContent?.trim() || "";
    if (fieldLabel.includes("Phone Number")) {
      const textParts = itemText.split("[");
      itemText = textParts[textParts.length - 1].trim();
    }
    if (values.some(expectedValue => isDropdownOptionMatch(itemText, expectedValue))) {
      listItem.dispatchEvent(new MouseEvent("click", {
        bubbles: true,
        cancelable: true
      }));
      await delay(200);
      dropdown.blur?.();
      return true;
    }
  }
  dropdown.blur?.();
  return false;
}
export async function clickSuggestInputSpan() {
  const suggestionSpans = Array.from(document.querySelectorAll("span.sugInput-sug-span"));
  for (const suggestionSpan of suggestionSpans) suggestionSpan.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  }));
}
async function clickVisibleSuggestSpans(root) {
  const suggestionSpans = Array.from(root.querySelectorAll("span.sugInput-sug-span")).filter(span => span instanceof HTMLSpanElement && isElementVisible(span));
  for (const suggestionSpan of suggestionSpans) {
    suggestionSpan.dispatchEvent(new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true
    }));
    suggestionSpan.dispatchEvent(new MouseEvent("mouseup", {
      bubbles: true,
      cancelable: true
    }));
    suggestionSpan.dispatchEvent(new MouseEvent("click", {
      bubbles: true,
      cancelable: true
    }));
    await delay(150);
  }
}
export async function uploadTaleoFiles({
  disableUploadResume,
  progressTracker,
  resumeInfo
}) {
  if (disableUploadResume) {
    console.info("[TaleoResumeUpload] skipped", {
      reason: "disabled"
    });
    return false;
  }
  if (progressTracker.fieldStatus.filledFields.includes("Resume/CV")) {
    console.info("[TaleoResumeUpload] skipped", {
      reason: "already-tracked"
    });
    return true;
  }
  let uploadTarget = findResumeUploadTarget();
  if (!uploadTarget) uploadTarget = await expandCwsV2ResumeUploadTarget();
  if (!uploadTarget || !isResumeFileInput(uploadTarget.input)) {
    console.warn("[TaleoResumeUpload] failed", {
      reason: "no-supported-resume-input"
    });
    return false;
  }
  console.info("[TaleoResumeUpload] target-selected", {
    template: uploadTarget.template,
    inputId: uploadTarget.input.id || "(none)",
    inputName: uploadTarget.input.name || "(none)"
  });
  try {
    const fileInput = uploadTarget.input;
    if (!fileInput.files || !isUsableFileInput(fileInput)) {
      console.warn("[TaleoResumeUpload] failed", {
        reason: "resume-input-not-usable",
        template: uploadTarget.template
      });
      return false;
    }
    const resumeData = await fetchPdfAsBlob(resumeInfo);
    const resumeFile = resumeData.files?.[0];
    if (!resumeFile) {
      console.warn("[TaleoResumeUpload] failed", {
        reason: "resume-file-unavailable",
        template: uploadTarget.template
      });
      return false;
    }
    fileInput.focus();
    const isAssigned = assignInputFiles(fileInput, resumeData.files);
    if (!isAssigned) {
      console.warn("[TaleoResumeUpload] failed", {
        reason: "file-assignment-failed",
        template: uploadTarget.template
      });
      return false;
    }
    fileInput.dispatchEvent(new Event("input", {
      bubbles: true,
      cancelable: false,
      composed: true
    }));
    fileInput.dispatchEvent(new Event("change", {
      bubbles: true,
      cancelable: false,
      composed: true
    }));
    fileInput.dispatchEvent(new Event("blur", {
      bubbles: true,
      cancelable: false
    }));
    const isUploadReady = await waitForResumeUploadReady(uploadTarget, resumeFile.name);
    if (!isUploadReady) {
      console.warn("[TaleoResumeUpload] failed", {
        reason: "upload-not-ready",
        template: uploadTarget.template
      });
      return false;
    }
    const commitButton = findResumeCommitButton(uploadTarget);
    if (commitButton && isButtonEnabled(commitButton)) {
      triggerClick(commitButton);
      const isCommitted = await waitForResumeCommitted(uploadTarget, resumeFile.name);
      if (!isCommitted) {
        console.warn("[TaleoResumeUpload] failed", {
          reason: "upload-not-committed",
          template: uploadTarget.template
        });
        return false;
      }
    }
    progressTracker.updateFieldRequiredStatus({
      label: "Resume/CV",
      required: false
    });
    progressTracker.updateFilledProgress("Resume/CV");
    const pressEscape = () => {
      document.dispatchEvent(new KeyboardEvent("keydown", {
        key: "Escape",
        keyCode: 27,
        which: 27,
        bubbles: true,
        cancelable: true
      }));
    };
    await delay(200);
    pressEscape();
    await delay(200);
    pressEscape();
    console.info("[TaleoResumeUpload] completed", {
      template: uploadTarget.template
    });
    return true;
  } catch (error) {
    console.error("[TaleoResumeUpload] failed", {
      reason: "unexpected-error",
      errorName: error instanceof Error ? error.name : "unknown",
      template: uploadTarget.template
    });
    return false;
  }
}
function getDateFieldOrder(fieldKey) {
  return fieldKey in DATE_FIELD_ORDER ? DATE_FIELD_ORDER[fieldKey] : null;
}
function sortDateFieldsForTemplate(fields, templateIndex) {
  return templateIndex !== 2 ? fields : [...fields].map((field, index) => ({
    field,
    index
  })).sort((first, second) => {
    const firstOrder = getDateFieldOrder(first.field.key);
    const secondOrder = getDateFieldOrder(second.field.key);
    return firstOrder === null && secondOrder === null || firstOrder === null || secondOrder === null ? first.index - second.index : firstOrder !== secondOrder ? firstOrder - secondOrder : first.index - second.index;
  }).map(({
    field
  }) => field);
}
export function getTaleoFieldsForTemplate(fields, templateIndex) {
  return fields.filter(field => !Array.isArray(field.templateIndexes) || field.templateIndexes.length === 0 || field.templateIndexes.includes(templateIndex));
}
function getDateFieldValue(fieldKey, entry, _templateIndex, sectionKey) {
  const startDate = entry.Start || entry["Start Date"] || "";
  const endDate = entry.End || entry["End Date"] || "";
  const isCurrentWork = sectionKey === "workExperience" && isCurrentJob(entry);
  if ((fieldKey === "Date From Month" || fieldKey === "StartDate Month" || fieldKey === "BeginDate Month") && startDate) return [dayjs(startDate).format("MMMM")];
  if ((fieldKey === "Date From Year" || fieldKey === "StartDate Year" || fieldKey === "BeginDate Year") && startDate) return [dayjs(startDate).format("YYYY")];
  if (fieldKey === "Date To Month" || fieldKey === "EndDate Month" || fieldKey === "Graduation Date Month") return isCurrentWork && !endDate ? null : endDate ? [dayjs(endDate).format("MMMM")] : null;
  if (fieldKey === "Date To Year" || fieldKey === "EndDate Year" || fieldKey === "Graduation Date Year") {
    if (isCurrentWork && !endDate) return null;
    if (endDate) return [dayjs(endDate).format("YYYY")];
  }
  return null;
}
function isCurrentJob(entry) {
  if (entry.isCurrent === true) return true;
  const currentJobValue = entry["Current Job"];
  return Array.isArray(currentJobValue) ? currentJobValue.some(item => String(item).trim().toLowerCase() === "true") : String(currentJobValue ?? "").trim().toLowerCase() === "true";
}
function hasEndDate(entry) {
  return !!String(entry.End ?? entry["End Date"] ?? "").trim();
}
function isTruthyValue(value) {
  return normalizeValues(value).some(item => {
    const normalized = item.trim().toLowerCase();
    return !!normalized && !["false", "no", "0", "off", "null", "undefined"].includes(normalized);
  });
}
function isEndDateField(fieldKey, alternateKey, classicDateField) {
  if (classicDateField === "EndDate") return true;
  const keys = [fieldKey, alternateKey || ""].map(keyName => String(keyName).trim().toLowerCase());
  return keys.some(normalizedKey => ["end", "end date", "date to month", "date to year", "enddate month", "enddate year"].includes(normalizedKey));
}
export function fillTaleoHardCodeItem(fields, entry, recordNode, templateIndex, sectionKey, resultContext) {
  const sectionType = sectionKey === "workExperience" ? "employment" : "education";
  const reportedFields = [];
  const recordReporter = resultContext?.reporter.forRecord(resultContext.index, [{
    type: sectionType === "education" ? FIELD_TYPE.EDUCATION : FIELD_TYPE.EMPLOYMENT,
    label: sectionType === "education" ? "Education" : "Employment",
    children: reportedFields
  }]);
  const sectionReporter = recordReporter ? createSectionResultReporter(sectionType, recordReporter) : undefined;
  const resultRow = sectionReporter?.ensureRow(0, entry);
  sectionReporter?.emit();
  const createFieldTask = (label, fieldType, input, value, fill, taskDelay) => {
    reportedFields.push({
      type: fieldType,
      label,
      $input: input
    });
    const displayValue = (Array.isArray(value) ? value.join(", ") : String(value ?? "")).trim();
    return {
      delay: taskDelay,
      func: async () => {
        try {
          const result = await fill();
          if (resultRow) sectionReporter?.updateField(resultRow, label, displayValue || undefined, result !== false && displayValue ? "filled" : "missed");
        } catch (error) {
          if (resultRow) sectionReporter?.updateField(resultRow, label, displayValue || undefined, error instanceof SkippedError ? "skipped" : "missed");
          throw error;
        } finally {
          sectionReporter?.emit();
        }
      }
    };
  };
  const reportMissingField = (label, fieldType, input) => {
    reportedFields.push({
      type: fieldType,
      label,
      $input: input
    });
    if (resultRow) sectionReporter?.updateField(resultRow, label, undefined, "missed");
    sectionReporter?.emit();
  };
  const tasks = sortDateFieldsForTemplate(getTaleoFieldsForTemplate(fields, templateIndex), templateIndex).map(({
    key,
    alternateKey,
    format,
    isCheckbox,
    type,
    xpath,
    delay: fieldDelay = 2
  }) => {
    const classicDateField = templateIndex === 1 ? getClassicDateFieldName(key) : null;
    const shouldSkipEndDate = sectionKey === "workExperience" && isCurrentJob(entry) && !hasEndDate(entry) && isEndDateField(key, alternateKey, classicDateField);
    if (shouldSkipEndDate) return null;
    if (classicDateField) {
      const hiddenDateInput = findHiddenDateInput(recordNode, classicDateField);
      if (hiddenDateInput) {
        if (key.endsWith("Year")) return null;
        const dateValue = getEntryDateValue(classicDateField, entry);
        return dateValue ? createFieldTask(classicDateField, FIELD_TYPE.DATE, hiddenDateInput, dateValue, () => fillTaleoClassicDateField(hiddenDateInput, dateValue), fieldDelay) : (reportMissingField(classicDateField, FIELD_TYPE.DATE, hiddenDateInput), null);
      }
    }
    const xpathNode = typeof xpath === "string" ? getFirstOrderedNode(xpath, recordNode) : null;
    const templateNode = Array.isArray(xpath) && xpath[templateIndex] ? getFirstOrderedNode(xpath[templateIndex], recordNode) : xpathNode;
    const input = (xpathNode || templateNode) as HTMLInputElement;
    if (!input) return null;
    const derivedDateValue = getDateFieldValue(key, entry, templateIndex, sectionKey);
    let answerValue = derivedDateValue ?? entry[key] ?? entry[alternateKey || ""];
    return (format && (answerValue = format(answerValue, entry)), answerValue) ? isCheckbox ? isTruthyValue(answerValue) ? createFieldTask(key, FIELD_TYPE.CHECKBOX, input, answerValue, async () => {
      await fillCheckbox(input, true);
      return input.checked;
    }, fieldDelay) : (reportMissingField(key, FIELD_TYPE.CHECKBOX, input), null) : type === FIELD_TYPE.RADIOGROUP ? createFieldTask(key, type, input, answerValue, () => fillTaleoRadioCheckField(input, normalizeValues(answerValue), key), fieldDelay) : type === FIELD_TYPE.SELECT ? createFieldTask(key, type, input, answerValue, () => fillTaleoHardCodeSelectField(input, answerValue), fieldDelay) : type === FIELD_TYPE.DROPDOWN ? createFieldTask(key, type, input, answerValue, () => fillTaleoDropdownField(input, normalizeValues(answerValue), key), fieldDelay) : createFieldTask(key, type, input, answerValue, () => fillTaleoTextField(input, answerValue), fieldDelay) : (reportMissingField(key, type, input), null);
  }).filter(Boolean);
  resultContext?.reporter.forRecord(resultContext.index, [{
    label: sectionType,
    children: reportedFields
  }]);
  return tasks;
}
function getRecordNodes(sectionConfig, sectionRoot, templateIndex) {
  if (templateIndex === 2) {
    const dataType = sectionConfig.key === "workExperience" ? "work" : "education";
    const hasFormControls = node => !!node.querySelector('input:not([type="hidden"]), textarea, select, a[aria-label="Save"], button[aria-label="Save"], a[aria-label="Edit"], button[aria-label="Edit"], a.save-edit-trigger, button.save-edit-trigger');
    const hasVisibleControls = node => Array.from(node.querySelectorAll('input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled]), a[aria-label="Save"], button[aria-label="Save"], a[aria-label="Edit"], button[aria-label="Edit"], a.save-edit-trigger, button.save-edit-trigger')).some(control => control instanceof HTMLElement && isElementVisible(control));
    const wellXpath = sectionConfig.key === "workExperience" ? ".//div[contains(@class, 'well') and .//input[contains(@name, 'WORK_HISTORY_')] and .//a[contains(@class, 'save-edit-trigger') and @aria-label='Save']]" : ".//div[contains(@class, 'well') and (.//input[contains(@name, 'EDUCATION_')] or .//input[contains(@name, 'education_')] or .//select[contains(@name, 'education_')]) and .//a[contains(@class, 'save-edit-trigger') and @aria-label='Save']]";
    const candidates = getOrderedNodes(`${sectionConfig.snapshot[templateIndex]} | ${wellXpath} | .//div[@data-type='${dataType}']`, sectionRoot).filter(node => node instanceof HTMLElement && hasFormControls(node));
    const recordNodes = [];
    const seenNodes = new Set();
    for (const candidate of candidates) {
      const recordNode = candidate.closest(`div[data-type="${dataType}"]`) || candidate;
      if (!seenNodes.has(recordNode)) {
        seenNodes.add(recordNode);
        recordNodes.push(recordNode);
      }
    }
    return recordNodes.filter(recordNode => !!isElementVisible(recordNode) || hasVisibleControls(recordNode));
  }
  return getOrderedNodes(sectionConfig.snapshot[templateIndex], sectionRoot).filter(snapshot => !!snapshot.querySelector("input, textarea, select") && (!!isElementVisible(snapshot) || Array.from(snapshot.querySelectorAll('input:not([type="hidden"]), textarea, select, a[aria-label="Save"]')).some(control => control instanceof HTMLElement && isElementVisible(control))));
}
function triggerClick(element) {
  if (element) {
    element.focus?.();
    element.dispatchEvent(new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true
    }));
    element.dispatchEvent(new MouseEvent("mouseup", {
      bubbles: true,
      cancelable: true
    }));
    element.click?.();
  }
}
function findTemplateNode(xpath, sectionRoot, templateIndex) {
  const visibleNode = getFirstVisibleNode(xpath, sectionRoot);
  const orderedNode = getFirstOrderedNode(xpath, sectionRoot);
  const node = templateIndex === 2 ? orderedNode : visibleNode || orderedNode;
  return node;
}
function getVisibleEditableControls(recordNode) {
  return Array.from(recordNode.querySelectorAll('input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled])')).filter(control => control instanceof HTMLElement && isElementVisible(control));
}
function findVisibleSaveButton(recordNode) {
  return Array.from(recordNode.querySelectorAll('a[aria-label="Save"]:not([disabled="disabled"]), button[aria-label="Save"]:not([disabled])')).find(button => button instanceof HTMLElement && isElementVisible(button));
}
function isEditableRecordSection(sectionConfig, templateIndex) {
  return templateIndex >= 1 && (sectionConfig.key === "education" || sectionConfig.key === "workExperience");
}
function hasFillableControls(recordNode, templateIndex) {
  return !!(templateIndex !== 2 || recordNode.querySelector('input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled])')) || !!recordNode.querySelector('a[aria-label="Save"]:not([disabled="disabled"])');
}
function findEditButton(recordNode) {
  for (const xpath of EDIT_BUTTON_XPATHS) {
    const editButton = getFirstVisibleNode(xpath, recordNode);
    if (editButton) return editButton;
  }
  return Array.from(recordNode.querySelectorAll('a, button, [role="button"], span')).find(element => {
    if (!(element instanceof HTMLElement) || !isElementVisible(element) || element.getAttribute("disabled") === "disabled" || element.hasAttribute("disabled")) return false;
    const ariaLabel = (element.getAttribute("aria-label") || "").toLowerCase();
    const text = (element.textContent || "").trim().toLowerCase();
    const elementId = (element.id || "").toLowerCase();
    const className = typeof element.className === "string" ? element.className.toLowerCase() : "";
    return ariaLabel.includes("edit") || /\bedit\b/.test(text) || className.includes("edit-trigger") || className.includes("save-edit-trigger") || elementId.includes("edit");
  });
}
function isRecordReady(sectionConfig, recordNode, templateIndex) {
  if (!isEditableRecordSection(sectionConfig, templateIndex)) return !!(templateIndex !== 2 || recordNode.querySelector('input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled])')) || !!recordNode.querySelector('a[aria-label="Save"]:not([disabled="disabled"])');
  if (getVisibleEditableControls(recordNode).length > 0) return true;
  const saveButton = findVisibleSaveButton(recordNode);
  return templateIndex !== 2 && isElementVisible(recordNode) || !!saveButton;
}
async function openRecordForEdit(sectionConfig, sectionRoot, templateIndex, recordIndex, recordNode) {
  const editButton = findEditButton(recordNode);
  if (!editButton) return null;
  triggerClick(editButton);
  for (let attempt = 0; attempt < 10; attempt++) {
    await delay(300);
    const recordNodes = getRecordNodes(sectionConfig, sectionRoot, templateIndex);
    const editedRecord = recordNodes[recordIndex];
    if (editedRecord && isRecordReady(sectionConfig, editedRecord, templateIndex)) return editedRecord;
  }
  return null;
}
async function addRecordAndWait(sectionConfig, sectionRoot, templateIndex, recordIndex) {
  const addButton = findTemplateNode(sectionConfig.addButton[templateIndex], sectionRoot, templateIndex);
  if (!addButton || addButton.getAttribute("disabled") === "disabled") return null;
  triggerClick(addButton);
  for (let attempt = 0; attempt < 10; attempt++) {
    await delay(300);
    const recordNodes = getRecordNodes(sectionConfig, sectionRoot, templateIndex);
    const addedRecord = recordNodes[recordIndex];
    if (addedRecord && isRecordReady(sectionConfig, addedRecord, templateIndex)) return addedRecord;
  }
  return null;
}
async function resolveRecordNode(sectionConfig, sectionRoot, templateIndex, recordIndex, options = {}) {
  const {
    allowAdd = true
  } = (options as any);
  let recordNodes = getRecordNodes(sectionConfig, sectionRoot, templateIndex);
  let recordNode = recordNodes[recordIndex];
  if (recordNode && isRecordReady(sectionConfig, recordNode, templateIndex)) return recordNode;
  if (recordNode && isEditableRecordSection(sectionConfig, templateIndex)) {
    const editedRecord = await openRecordForEdit(sectionConfig, sectionRoot, templateIndex, recordIndex, recordNode);
    if (editedRecord) return editedRecord;
    const addedRecord = await addRecordAndWait(sectionConfig, sectionRoot, templateIndex, recordIndex);
    if (addedRecord) return addedRecord;
  }
  if (!allowAdd) return recordNode && hasFillableControls(recordNode, templateIndex) ? recordNode : null;
  const addButton = findTemplateNode(sectionConfig.addButton[templateIndex], sectionRoot, templateIndex);
  if (!addButton || addButton.getAttribute("disabled") === "disabled") return recordNode && isRecordReady(sectionConfig, recordNode, templateIndex) ? recordNode : null;
  triggerClick(addButton);
  for (let attempt = 0; attempt < 10; attempt++) {
    await delay(300);
    if ((recordNode = (recordNodes = getRecordNodes(sectionConfig, sectionRoot, templateIndex))[recordIndex]) && isRecordReady(sectionConfig, recordNode, templateIndex)) return recordNode;
  }
  return recordNode && isRecordReady(sectionConfig, recordNode, templateIndex) ? recordNode : null;
}
async function saveRecord(sectionConfig, recordNode, sectionRoot, templateIndex) {
  if (!sectionConfig.saveButton?.length) return;
  await clickVisibleSuggestSpans(recordNode);
  const recordSaveButton = findTemplateNode(sectionConfig.saveButton[templateIndex], recordNode, templateIndex);
  const saveButton = recordSaveButton || findTemplateNode(sectionConfig.saveButton[templateIndex], sectionRoot, templateIndex);
  const resolvedSaveButton = saveButton;
  if (resolvedSaveButton && resolvedSaveButton.getAttribute("disabled") !== "disabled") {
    triggerClick(resolvedSaveButton);
    await delay(1000);
  }
}
async function removeExcessRecords(sectionConfig, sectionRoot, templateIndex, targetCount) {
  let recordNodes = getRecordNodes(sectionConfig, sectionRoot, templateIndex);
  while (recordNodes.length > targetCount) {
    const lastRecord = recordNodes[recordNodes.length - 1];
    const removeButton = lastRecord.querySelector('a[id*="cmdRemove"], a[id*="Remove"][id*="Work"], a[id*="Remove"][id*="Education"], a:has(span[id*="lblRemove"]), a.command-link-visited:has(span[id*="Remove"])');
    if (!removeButton) {
      console.warn("[Taleo] No remove button found in excess section", {
        section: sectionConfig.key,
        typeIndex: templateIndex,
        currentCount: recordNodes.length,
        targetCount
      });
      break;
    }
    const previousCount = recordNodes.length;
    triggerClick(removeButton);
    await delay(800);
    if ((recordNodes = getRecordNodes(sectionConfig, sectionRoot, templateIndex)).length >= previousCount) break;
  }
}
async function clickAddButton(sectionConfig, sectionRoot, templateIndex) {
  const addButton = findTemplateNode(sectionConfig.addButton[templateIndex], sectionRoot, templateIndex);
  return !!addButton && addButton.getAttribute("disabled") !== "disabled" && (triggerClick(addButton), await delay(1000), true);
}
async function addMissingRecords(sectionConfig, sectionRoot, templateIndex, targetCount) {
  let recordNodes = getRecordNodes(sectionConfig, sectionRoot, templateIndex);
  while (recordNodes.length < targetCount) {
    const previousCount = recordNodes.length;
    const isAdded = await clickAddButton(sectionConfig, sectionRoot, templateIndex);
    if (!isAdded) break;
    for (let attempt = 0; attempt < 10 && (await delay(300), !((recordNodes = getRecordNodes(sectionConfig, sectionRoot, templateIndex)).length > previousCount)); attempt++);
    if (recordNodes.length <= previousCount) break;
  }
  return getRecordNodes(sectionConfig, sectionRoot, templateIndex);
}
function shouldPrecreateRecords(sectionConfig, templateIndex, existingCount) {
  return templateIndex === 2 || (templateIndex === 1 && existingCount > 0 ? sectionConfig.key === "workExperience" || sectionConfig.key === "education" : existingCount > 1);
}
export async function fillTaleoHardCodeSection(sectionConfig, entries, templateIndex, reporterOptions = {}) {
  const sectionRoot = getFirstOrderedNode(sectionConfig.container[templateIndex]);
  if (!sectionRoot || entries.length === 0) return [];
  const sectionReporter = createSequentialSectionResultReporter(sectionConfig.key === "education" ? "education" : "employment", reporterOptions);
  return [{
    func: async () => {
      let recordNodes = getRecordNodes(sectionConfig, sectionRoot, templateIndex);
      const existingCount = recordNodes.length;
      const shouldPrecreate = shouldPrecreateRecords(sectionConfig, templateIndex, existingCount);
      if (shouldPrecreate) {
        recordNodes = await addMissingRecords(sectionConfig, sectionRoot, templateIndex, entries.length);
        for (let entryIndex = 0; entryIndex < entries.length; entryIndex++) {
          const entry = entries[entryIndex];
          const recordNode = await resolveRecordNode(sectionConfig, sectionRoot, templateIndex, entryIndex, {
            allowAdd: false
          });
          if (!recordNode) continue;
          const tasks = fillTaleoHardCodeItem(sectionConfig.fields, entry, recordNode, templateIndex, sectionConfig.key, {
            index: entryIndex,
            reporter: sectionReporter
          });
          if (tasks.length > 0) await executeSequentially(...tasks);
          await saveRecord(sectionConfig, recordNode, sectionRoot, templateIndex);
          if (sectionConfig.saveButton?.[templateIndex]) sectionReporter.clearRecordFocus(entryIndex);
        }
        await removeExcessRecords(sectionConfig, sectionRoot, templateIndex, entries.length);
      } else {
        await removeExcessRecords(sectionConfig, sectionRoot, templateIndex, entries.length);
        recordNodes = getRecordNodes(sectionConfig, sectionRoot, templateIndex);
        for (let entryIndex = 0; entryIndex < entries.length; entryIndex++) {
          const entry = entries[entryIndex];
          const recordNode = await resolveRecordNode(sectionConfig, sectionRoot, templateIndex, entryIndex);
          if (!recordNode) continue;
          const tasks = fillTaleoHardCodeItem(sectionConfig.fields, entry, recordNode, templateIndex, sectionConfig.key, {
            index: entryIndex,
            reporter: sectionReporter
          });
          if (tasks.length > 0) await executeSequentially(...tasks);
          await saveRecord(sectionConfig, recordNode, sectionRoot, templateIndex);
          if (sectionConfig.saveButton?.[templateIndex]) sectionReporter.clearRecordFocus(entryIndex);
          const hasNextEntry = entryIndex < entries.length - 1;
          if (!hasNextEntry) continue;
          const addButton = findTemplateNode(sectionConfig.addButton[templateIndex], sectionRoot, templateIndex);
          if (addButton && addButton.getAttribute("disabled") !== "disabled") {
            triggerClick(addButton);
            await delay(1000);
          }
        }
      }
    },
    delay: 0
  }];
}
