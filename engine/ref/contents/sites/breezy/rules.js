var HARDCODE_KEY,
  parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "HARDCODE_KEY", () => HARDCODE_KEY),
  parcelHelpers.export(exports, "getBreezySalaryFieldType", () => getBreezySalaryFieldType),
  parcelHelpers.export(exports, "hardCodeConfig", () => hardCodeConfig),
  parcelHelpers.export(exports, "getFillingLabels", () => getFillingLabels),
  parcelHelpers.export(exports, "getRules", () => getRules),
  parcelHelpers.export(exports, "findCoverLetterTextarea", () => findCoverLetterTextarea),
  parcelHelpers.export(exports, "processEduOrWorkExpRules", () => processEduOrWorkExpRules),
  parcelHelpers.export(exports, "findAndRemoveRule", () => findAndRemoveRule),
  parcelHelpers.export(exports, "getSubmitButtonText", () => getSubmitButtonText),
  parcelHelpers.export(exports, "getBreezySubmitButtonXpath", () => getBreezySubmitButtonXpath);
var _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _polyglot = require("./polyglot");
function getBreezySalaryFieldType(label) {
  return /\b(salary|compensation|pay)\b/i.test(label)
    ? /\b(range|minimum and maximum|min and max)\b/i.test(label) ? _enums.FIELD_TYPE.TEXT : _enums.FIELD_TYPE.NUMBER
    : _enums.FIELD_TYPE.TEXT
}
!function (HARDCODE_KEY) {
  HARDCODE_KEY.education = "education",
    HARDCODE_KEY.workExperience = "workExperience"
}(HARDCODE_KEY || (HARDCODE_KEY = {}));
let buildAddButtonXpath = buttonLabel => `.//div[@class="section-footer"]//a[child::span[${(0, _polyglot.buildBreezyPolyglotXpathTextCondition)(
    buttonLabel,
    phrase => `contains(text(), "${phrase}")`
  )}]]`,
  hardCodeConfig = {
    [HARDCODE_KEY.education]: {
      key: HARDCODE_KEY.education,
      container: './/li[@ng-repeat="candidateSchool in candidate.education"]',
      snapshot: '//li[@ng-repeat="candidateSchool in candidate.education"]',
      addButton: buildAddButtonXpath("Add Education"),
      fields: [
        { key: "School", xpath: './/input[@ng-model="candidateSchool.school_name"]' },
        {
          key: "Study",
          xpath: './/input[@ng-model="candidateSchool.field_of_study"]'
        },
        { key: "Start", xpath: './/input[@ng-model="candidateSchool.date_start"]' },
        { key: "End", xpath: './/input[@ng-model="candidateSchool.date_end"]' }
      ]
    },
    [HARDCODE_KEY.workExperience]: {
      key: HARDCODE_KEY.workExperience,
      container: './/li[@ng-repeat="candidatePosition in candidate.work_history"]',
      snapshot: '//li[@ng-repeat="candidatePosition in candidate.work_history"]',
      addButton: buildAddButtonXpath("Add Position"),
      fields: [
        { key: "Title", xpath: './/input[@ng-model="candidatePosition.title"]' },
        {
          key: "Organization",
          alternateKey: "Company",
          xpath: './/input[@ng-model="candidatePosition.company_name"]'
        },
        { key: "Start", xpath: './/input[@ng-model="candidatePosition.date_start"]' },
        { key: "End", xpath: './/input[@ng-model="candidatePosition.date_end"]' },
        {
          key: "jobDescriptions",
          xpath: './/textarea[@ng-model="candidatePosition.summary"]'
        }
      ]
    }
  },
  getFillingLabels = () => (0, _xpath.getOrderedNodes)(`//h3[contains(@class, "polygot") or child::span[@class="polygot" or contains(@class,"ng-binding")] or @class="polygot" or contains(@class, "ng-binding")]
     | //li[contains(concat(' ', normalize-space(@class), ' '), ' question ')]/descendant::h3[1]`),
  getRules = async() => {
    let labelNodes = getFillingLabels(), rules = [];
    for (let labelNode of labelNodes) {
      let rule = getRuleFromLabel(labelNode);
      Array.isArray(rule) && rules.push(...rule),
        rule && !Array.isArray(rule) && rules.push(rule)
    }
    return rules
  };
function findCoverLetterTextarea() {
  let textareas = (0, _xpath.getOrderedNodes)('//textarea[@name="cCoverLetter" or @ng-model="candidate.cover_letter"]');
  if (0 === textareas.length) return null;
  let coverLetterTextarea = textareas.find(textarea => {
    let sectionHeading = textarea.closest?.('div[class*="section"]')?.querySelector("h3");
    return !!sectionHeading && (0, _polyglot.matchesBreezyLabel)(getLabelText(sectionHeading), "Cover Letter")
  });
  return coverLetterTextarea ?? textareas[0]
}
let getRuleFromLabel = labelNode => {
    let workHistoryRule = getWorkHistoryRule(labelNode);
    if (workHistoryRule) return workHistoryRule;
    let educationRule = getEducationRule(labelNode);
    if (educationRule) return educationRule;
    let salaryRules = getDesiredSalaryRules(labelNode);
    if (salaryRules) return salaryRules;
    let dateRule = getDateRule(labelNode);
    if (dateRule) return dateRule;
    let inputRule = getInputRule(labelNode);
    if (inputRule) return inputRule;
    let textareaRule = getTextareaRule(labelNode);
    if (textareaRule) return textareaRule;
    let selectRule = getSelectRule(labelNode);
    if (selectRule) return selectRule;
    let radioRule = getRadioRule(labelNode);
    if (radioRule) return radioRule;
    let checkboxRule = getCheckboxRule(labelNode);
    return checkboxRule || null
  },
  getEducationRule = labelNode => {
    let label = getLabelText(labelNode);
    if ("Education" !== label) return null;
    let educationItem = (0, _xpath.getFirstOrderedNode)("//h3/parent::div/following-sibling::ul/li", labelNode);
    if (educationItem) {
      let children = [],
        schoolInput = (0, _xpath.getFirstOrderedNode)('//input[@placeholder="School"]', educationItem),
        studyInput = (0, _xpath.getFirstOrderedNode)('//input[@placeholder="Study"]', educationItem),
        summaryTextarea = (0, _xpath.getFirstOrderedNode)('//textarea[@placeholder="Summary"]', educationItem),
        startDateInput = (0, _xpath.getFirstOrderedNode)(
          '//input[@ng-model="candidateSchool.date_start"]',
          educationItem
        ),
        endDateInput = (0, _xpath.getFirstOrderedNode)(
          '//input[@ng-model="candidateSchool.date_end"]',
          educationItem
        );
      children.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: "School",
        required: true,
        $input: schoolInput,
        $label: labelNode
      }),
        children.push({
          type: _enums.FIELD_TYPE.TEXT,
          label: "Study",
          required: false,
          $input: studyInput,
          $label: labelNode
        }),
        children.push({
          type: _enums.FIELD_TYPE.TEXT,
          label: "Summary",
          required: false,
          $input: summaryTextarea,
          $label: labelNode
        }),
        children.push({
          type: _enums.FIELD_TYPE.DATE,
          label: "Start date",
          required: false,
          $input: startDateInput,
          $label: labelNode
        }),
        children.push({
          type: _enums.FIELD_TYPE.DATE,
          label: "End date",
          required: false,
          $input: endDateInput,
          $label: labelNode
        });
      let options = children.map(child => ({ type: child.type, label: child.label }));
      return {
        label: label,
        required: false,
        type: _enums.FIELD_TYPE.EDUCATION,
        $input: educationItem,
        options: options,
        children: children
      }
    }
    return null
  },
  getEduOrWorkExpContainers = isEducation => {
    let containerXpath = "";
    containerXpath = isEducation
      ? '//li[@ng-repeat="candidateSchool in candidate.education"]'
      : '//li[@ng-repeat="candidatePosition in candidate.work_history"]';
    let containers = (0, _xpath.getOrderedNodes)(containerXpath, document);
    return containers
  },
  processEduOrWorkExpRules = isEducation => {
    let containers = getEduOrWorkExpContainers(isEducation),
      fieldTypes = [],
      fieldLabels = [];
    if (isEducation
      ? (fieldTypes = [
        _enums.FIELD_TYPE.TEXT,
        _enums.FIELD_TYPE.TEXT,
        _enums.FIELD_TYPE.TEXT,
        _enums.FIELD_TYPE.DATE,
        _enums.FIELD_TYPE.DATE
      ],
        fieldLabels = ["School", "Study", "Summary", "Start date", "End date"])
      : (fieldTypes = [
        _enums.FIELD_TYPE.TEXT,
        _enums.FIELD_TYPE.TEXT,
        _enums.FIELD_TYPE.TEXT,
        _enums.FIELD_TYPE.DATE,
        _enums.FIELD_TYPE.DATE
      ],
        fieldLabels = ["Company", "Title", "Summary", "Start date", "End date"]),
      containers.length > 0) {
      let sectionRules = [];
      for (let i = 0; i < containers.length; i++) {
        let children = [],
          options = [],
          container = containers[i],
          inputs = (0, _xpath.getOrderedNodes)(".//input | .//textarea", container);
        for (let j = 0; j < fieldTypes.length; j++) {
          if (!inputs[j]) continue;
          let fieldType = fieldTypes[j];
          if (fieldType === _enums.FIELD_TYPE.TEXT)
            children.push({
              type: _enums.FIELD_TYPE.TEXT,
              label: fieldLabels[j],
              required: false,
              $input: inputs[j],
              $label: container
            }),
              options.push({ type: _enums.FIELD_TYPE.TEXT, label: fieldLabels[j], option: [] });
          else if (fieldType === _enums.FIELD_TYPE.DATE)
            children.push({
              type: _enums.FIELD_TYPE.DATE,
              label: fieldLabels[j],
              required: false,
              $input: inputs[j],
              $label: container
            }),
              options.push({ type: _enums.FIELD_TYPE.DATE, label: fieldLabels[j], option: [] });
          else throw Error(`Unsupported field type: ${fieldType} in Edu/Work Exp processing`)
        }
        sectionRules.push({
          children: children,
          label: isEducation ? "Education" : "Work History",
          options: options,
          required: false,
          type: isEducation ? _enums.FIELD_TYPE.EDUCATION : _enums.FIELD_TYPE.EMPLOYMENT
        })
      }
      return sectionRules
    }
    return null
  },
  getWorkHistoryRule = labelNode => {
    let label = getLabelText(labelNode);
    if ("Work History" !== label) return null;
    let workHistoryItem = (0, _xpath.getFirstOrderedNode)("//h3/parent::div/following-sibling::ul/li", labelNode);
    if (workHistoryItem) {
      let children = [],
        companyInput = (0, _xpath.getFirstOrderedNode)('//input[@placeholder="School"]', workHistoryItem),
        titleInput = (0, _xpath.getFirstOrderedNode)('//input[@placeholder="Study"]', workHistoryItem),
        summaryTextarea = (0, _xpath.getFirstOrderedNode)('//textarea[@placeholder="Summary"]', workHistoryItem),
        startDateInput = (0, _xpath.getFirstOrderedNode)(
          '//input[@ng-model="candidateSchool.date_start"]',
          workHistoryItem
        ),
        endDateInput = (0, _xpath.getFirstOrderedNode)(
          '//input[@ng-model="candidateSchool.date_end"]',
          workHistoryItem
        );
      children.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: "Company",
        required: true,
        $input: companyInput,
        $label: labelNode
      }),
        children.push({
          type: _enums.FIELD_TYPE.TEXT,
          label: "Title",
          required: false,
          $input: titleInput,
          $label: labelNode
        }),
        children.push({
          type: _enums.FIELD_TYPE.TEXT,
          label: "Summary",
          required: false,
          $input: summaryTextarea,
          $label: labelNode
        }),
        children.push({
          type: _enums.FIELD_TYPE.DATE,
          label: "Start date",
          required: false,
          $input: startDateInput,
          $label: labelNode
        }),
        children.push({
          type: _enums.FIELD_TYPE.DATE,
          label: "End date",
          required: false,
          $input: endDateInput,
          $label: labelNode
        });
      let options = children.map(child => ({ type: child.type, label: child.label }));
      return {
        label: label,
        required: false,
        type: _enums.FIELD_TYPE.EMPLOYMENT,
        $input: workHistoryItem,
        options: options,
        children: children
      }
    }
    return null
  },
  getInputRule = labelNode => {
    let label = getLabelText(labelNode),
      input = (0, _xpath.getFirstOrderedNode)(
        './following-sibling::input[@type="text" or @type="email"]',
        labelNode
      );
    return input
      ? {
        type: getBreezySalaryFieldType(label),
        label: label,
        required: isRequired(labelNode),
        $input: input,
        $label: labelNode
      }
      : null
  },
  getTextareaRule = labelNode => {
    let label = getLabelText(labelNode),
      textarea = (0, _xpath.getFirstOrderedNode)("../following-sibling::textarea", labelNode);
    return (textarea || (textarea = (0, _xpath.getFirstOrderedNode)("./following-sibling::textarea", labelNode)),
      textarea)
      ? {
        type: getBreezySalaryFieldType(label),
        label: label,
        required: isRequired(labelNode),
        $input: textarea,
        $label: labelNode
      }
      : null
  },
  getSelectRule = labelNode => {
    let label = getLabelText(labelNode),
      selectNode = (0, _xpath.getFirstOrderedNode)(
        "./following-sibling::div[@class='dropdown-container']//select | ./following-sibling::select",
        labelNode
      );
    if (selectNode) {
      let select = selectNode, options = getSelectOptions(select);
      return {
        type: _enums.FIELD_TYPE.SELECT,
        label: label,
        required: isRequired(labelNode),
        options: options,
        $input: select,
        $label: labelNode
      }
    }
    return null
  },
  getRadioRule = labelNode => {
    let label = getLabelText(labelNode),
      radioXpath = './/ancestor::li[contains(@class, "question") or contains(@class, "multiplechoice")]//input[@type="radio"]';
    "Veteran status" === label
      && (radioXpath = './following-sibling::ul//input[@type="radio" and contains(@id, "vet")]'),
      "Voluntary Self-Identification of Disability" === label
        && (radioXpath = './following-sibling::ul//input[@type="radio" and contains(@id, "disability")]');
    let radios = (0, _xpath.getOrderedNodes)(radioXpath, labelNode);
    if (radios.length > 0) {
      let options = radios.map(radioNode => {
        let radio = radioNode,
          radioLabel = radio.closest("label") || radio.nextElementSibling;
        return radioLabel?.textContent?.trim() || ""
      });
      return {
        type: _enums.FIELD_TYPE.RADIO,
        label: label,
        required: isRequired(labelNode),
        options: options,
        $input: radios,
        $label: labelNode,
        $radioParent: labelNode
      }
    }
    return null
  },
  getCheckboxRule = labelNode => {
    let label = getLabelText(labelNode),
      checkboxes = (0, _xpath.getOrderedNodes)(
        './/ancestor::li[contains(@class, "question") or contains(@class, "multiplechoice") or contains(@class, "option")]//input[@type="checkbox"]',
        labelNode
      );
    if (checkboxes.length > 0) {
      let options = checkboxes.map(checkboxNode => {
        let checkbox = checkboxNode,
          checkboxLabel = checkbox.closest("label") || checkbox.nextElementSibling;
        return checkboxLabel?.textContent?.trim() || ""
      });
      return {
        type: _enums.FIELD_TYPE.CHECKBOX,
        label: label,
        required: isRequired(labelNode),
        $label: labelNode,
        options: options,
        $checkboxs: checkboxes
      }
    }
    return null
  },
  getDateRule = labelNode => {
    let label = getLabelText(labelNode),
      dateInput = (0, _xpath.getFirstOrderedNode)('./following-sibling::input[@type="date"]', labelNode);
    return dateInput
      ? {
        type: _enums.FIELD_TYPE.DATE,
        label: label,
        required: isRequired(labelNode),
        $input: dateInput,
        $label: labelNode
      }
      : null
  },
  getDesiredSalaryRules = labelNode => {
    let label = getLabelText(labelNode);
    if (!label.includes("Desired Salary")) return null;
    let rules = [],
      currencySelect = (0, _xpath.getFirstOrderedNode)(
        "./following::select[@ng-model='candidate.salary.currency']",
        labelNode
      ),
      salaryInput = (0, _xpath.getFirstOrderedNode)(
        "./following-sibling::input[@ng-model='candidate.salary.salary']",
        labelNode
      ),
      periodSelect = (0, _xpath.getFirstOrderedNode)(
        "./following::select[@ng-model='candidate.salary.period']",
        labelNode
      );
    if (currencySelect && salaryInput && periodSelect) {
      let currencyOptions = getSelectOptions(currencySelect),
        periodOptions = getSelectOptions(periodSelect);
      return rules.push({
        type: _enums.FIELD_TYPE.SELECT,
        label: "Currency of Desired Salary",
        options: currencyOptions,
        required: isRequired(labelNode),
        $input: currencySelect,
        $label: labelNode
      }),
        rules.push({
          type: getBreezySalaryFieldType(label),
          label: /\brange\b/i.test(label) ? "Desired Salary Range" : "Desired Salary Monthly, you must provide a number",
          required: isRequired(labelNode),
          $input: salaryInput,
          $label: labelNode
        }),
        rules.push({
          type: _enums.FIELD_TYPE.SELECT,
          label: "Period of Desired Salary, must select one, default to Monthly",
          options: periodOptions,
          required: isRequired(labelNode),
          $input: periodSelect,
          $label: labelNode
        }),
        rules
    }
    return null
  },
  getSelectOptions = select => Array
    .from(select.options)
    .filter(option => "" !== option.value.trim() && !option.value.trim().startsWith("?"))
    .map(option => option.text.trim()),
  getLabelText = labelNode => {
    let labelText = labelNode?.textContent?.replaceAll("*", "").trim() || "";
    return (0, _polyglot.canonicalizeBreezyLabel)(labelText)
  },
  isRequired = labelNode => {
    let requiredMarker = labelNode.querySelector(".required:not(.ng-hide)");
    return null !== requiredMarker
  },
  findAndRemoveRule = (rules, label) => {
    let ruleIndex = rules.findIndex(rule => (0, _polyglot.matchesBreezyLabel)(rule.label, label));
    return -1 !== ruleIndex ? rules.splice(ruleIndex, 1)[0] : null
  },
  getSubmitButtonText = () => "Submit",
  getBreezySubmitButtonXpath = () => `//button[.//span[${(0, _polyglot.buildBreezyPolyglotXpathTextCondition)(
    "Submit Application",
    phrase => `text()="${phrase}"`
  )}]]`
