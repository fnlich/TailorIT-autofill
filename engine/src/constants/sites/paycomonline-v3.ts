// Constant values of sites/paycomonline-v3: each defined here once and imported where it is used.
import { FIELD_TYPE } from "../core-enums";
// sites/paycomonline-v3/agreement
export const PAYCOM_AGREEMENT_SELECTOR = '[id*="CheckboxOuterID-authorization-acknowledge-disclosure-field"]';
// sites/paycomonline-v3/agreement (in readPaycomAgreementState)
export const BLOCKED_ANCESTOR_SELECTOR = '[inert], [hidden], [aria-disabled="true"], [aria-readonly="true"], fieldset[disabled]';
// sites/paycomonline-v3/file-upload
export const MAX_ANCESTOR_DEPTH = 8;
export const FILE_FIELD_IDS = {
  resume: "personal-information-resume-field",
  coverLetter: "personal-information-cover-letter-field"
};
// sites/paycomonline-v3/geographic-country
export const COUNTRY_FIELD_SELECTOR = '[data-testid="personal-information-country-field-CountryList"]';
// sites/paycomonline-v3/index
export const SITE_NAME = "paycomonline";
// sites/paycomonline-v3/operations
export const SEARCH_INPUT_TIMEOUT_MS = 2000;
export const SEARCH_INPUT_POLL_INTERVAL_MS = 50;
// sites/paycomonline-v3/operations (in waitForDOMStable)
export const INTERVAL_MS = 200;
// sites/paycomonline-v3/phone-country-options
export const RAW_PAYCOM_PHONE_COUNTRY_OPTIONS = ["United States of America (USA)+1", "Canada+1", "Afghanistan+93", "Aland Islands+358", "Albania+355", "Algeria+213", "American Samoa+1", "Andorra+376", "Angola+244", "Anguilla+1", "Antarctica+672", "Antigua and Barbuda+1", "Argentina+54", "Armenia+374", "Aruba+297", "Australia+61", "Austria+43", "Azerbaijan+994", "Bahamas+1", "Bahrain+973", "Bangladesh+880", "Barbados+1", "Belarus+375", "Belgium+32", "Belize+501", "Benin+229", "Bermuda+1", "Bhutan+975", "Bolivia+591", "Bonaire, Sint Eustatius and Saba+599", "Bosnia and Herzegovina+387", "Botswana+267", "Bouvet Island+47", "Brazil+55", "British Indian Ocean Territory+246", "British Virgin Islands+1", "Brunei+673", "Bulgaria+359", "Burkina Faso+226", "Burundi+257", "Cambodia+855", "Cameroon+237", "Cape Verde+238", "Cayman Islands+1", "Central Africa+236", "Chad+235", "Chile+56", "China+86", "Christmas Island+61", "Cocos (Keeling) Islands+61", "Colombia+57", "Comoros+269", "Congo+242", "Cook Islands+682", "Costa Rica+506", "Croatia+385", "Cuba+53", "Curaçao+599", "Cyprus+357", "Czechia+420", "Côte d'Ivoire+225", "Democratic People's Republic of Korea+850", "Denmark+45", "Djibouti+253", "Dominica+1", "Dominican Republic+1", "DR Congo+243", "East Timor+670", "Ecuador+593", "Egypt+20", "El Salvador+503", "Equatorial Guinea+240", "Eritrea+291", "Estonia+372", "Eswatini (formerly Swaziland)+268", "Ethiopia+251", "Falkland Islands+500", "Faroe Islands+298", "Fiji+679", "Finland+358", "France+33", "French Guiana+594", "French Polynesia+689", "French Southern Territories+262", "Gabon+241", "Gambia+220", "Georgia+995", "Germany+49", "Ghana+233", "Gibraltar+350", "Greece+30", "Greenland+299", "Grenada+1", "Guadeloupe+590", "Guam+1", "Guatemala+502", "Guernsey+44", "Guinea+224", "Guinea-Bissau+245", "Guyana+592", "Haiti+509", "Heard Island and McDonald Islands+672", "Holy See (Vatican City)+39", "Honduras+504", "Hong Kong+852", "Hungary+36", "Iceland+354", "India+91", "Indonesia+62", "International", "Iran+98", "Iraq+964", "Ireland+353", "Isle of Man+44", "Israel+972", "Italy+39", "Jamaica+1", "Japan+81", "Jersey+44", "Jordan+962", "Kazakhstan+7", "Kenya+254", "Kiribati+686", "Kosovo+383", "Kuwait+965", "Kyrgyzstan+996", "Laos+856", "Latvia+371", "Lebanon+961", "Lesotho+266", "Liberia+231", "Libya+218", "Liechtenstein+423", "Lithuania+370", "Luxembourg+352", "Macau+853", "Madagascar+261", "Malawi+265", "Malaysia+60", "Maldives+960", "Mali+223", "Malta+356", "Marshall Islands+692", "Martinique+596", "Mauritania+222", "Mauritius+230", "Mayotte+262", "Mexico+52", "Micronesia+691", "Moldova+373", "Monaco+377", "Mongolia+976", "Montenegro+382", "Montserrat+1", "Morocco+212", "Mozambique+258", "Myanmar+95", "Namibia+264", "Nauru+674", "Nepal+977", "Netherlands+31", "New Caledonia+687", "New Zealand+64", "Nicaragua+505", "Niger+227", "Nigeria+234", "Niue+683", "Norfolk Island+672", "North Macedonia+389", "Northern Mariana Islands+1", "Norway+47", "Oman+968", "Pakistan+92", "Palau+680", "Palestinian Territory+970", "Panama+507", "Papua New Guinea+675", "Paraguay+595", "Peru+51", "Philippines+63", "Pitcairn+64", "Poland+48", "Portugal+351", "Puerto Rico+1", "Qatar+974", "Reunion+262", "Romania+40", "Russia+7", "Rwanda+250", "Saint Barthelemy+590", "Saint Helena, Ascension and Tristan da Cunha+290", "Saint Kitts and Nevis+1", "Saint Lucia+1", "Saint Martin+590", "Saint Pierre and Miquelon+508", "Saint Vincent and the Grenadines+1", "Samoa+685", "San Marino+378", "Sao Tome and Principe+239", "Saudi Arabia+966", "Senegal+221", "Serbia+381", "Seychelles+248", "Sierra Leone+232", "Singapore+65", "Sint Maarten+1", "Slovakia+421", "Slovenia+386", "Solomon Islands+677", "Somalia+252", "South Africa+27", "South Georgia and the South Sandwich Islands+500", "South Korea+82", "South Sudan+211", "Spain+34", "Sri Lanka+94", "Sudan+249", "Suriname+597", "Svalbard and Jan Mayen+47", "Sweden+46", "Switzerland+41", "Syria+963", "Taiwan+886", "Tajikistan+992", "Tanzania+255", "Thailand+66", "Togo+228", "Tokelau+690", "Tonga+676", "Trinidad and Tobago+1", "Tunisia+216", "Turkey+90", "Turkmenistan+993", "Turks and Caicos Islands+1", "Tuvalu+688", "Uganda+256", "Ukraine+380", "United Arab Emirates (UAE)+971", "United Kingdom (UK)+44", "United States Minor Outlying Islands+1", "Uruguay+598", "US Virgin Islands+1", "Uzbekistan+998", "Vanuatu+678", "Venezuela+58", "Vietnam+84", "Wallis and Futuna+681", "Western Sahara+212", "Yemen+967", "Zambia+260", "Zimbabwe+263"];
// sites/paycomonline-v3/phone-country
export const DEFAULT_TIMEOUT_MS = 2000;
export const DEFAULT_INTERVAL_MS = 50;
// sites/paycomonline-v3/rules
export const SECTION_CONFIGS = [{
  id: "personal-information-section",
  type: "normal"
}, {
  id: "education-section",
  type: "complex",
  label: "Education",
  wrapType: FIELD_TYPE.EDUCATION,
  entryHeaderPattern: /Institution #\d+/,
  addButtonText: "Add Institution"
}, {
  id: "employment-section",
  type: "complex",
  label: "Employment",
  wrapType: FIELD_TYPE.EMPLOYMENT,
  entryHeaderPattern: /Employer #\d+/,
  addButtonText: "Add Employer"
}, {
  id: "reference-section",
  type: "complex",
  label: "Professional References",
  wrapType: FIELD_TYPE.SECTION,
  entryHeaderPattern: /Professional Reference #\d+/,
  addButtonText: "Add Professional Reference"
}, {
  id: "questions-section",
  type: "normal"
}, {
  id: "voluntaryInformation-section",
  type: "normal"
}, {
  id: "taxCredit-section",
  type: "normal"
}, {
  id: "authorization-section",
  type: "normal"
}];
// sites/paycomonline-v3/rules (in getFormSnapshot)
export const GROUP_TYPES = new Set([FIELD_TYPE.EDUCATION, FIELD_TYPE.EMPLOYMENT, FIELD_TYPE.SECTION]);
// sites/paycomonline-v3/rules (in findPrecedingLabelElement)
export const MAX_DEPTH = 20;
// sites/paycomonline-v3/start-application-dialog
export const MODAL_DIALOG_SELECTOR = '[role="dialog"][aria-modal="true"]';
export const START_APPLICATION_TITLE = "start application";
export const APPLY_MANUALLY_TEXT = "apply manually";
export const AUTOFILL_WITH_RESUME_TEXT = "autofill with resume/cv";
export const RESUME_UPLOADED_TITLE = "new resume/cv uploaded";
export const ONLY_ATTACH_RESUME_TEXT = "no, only attach the new resume/cv.";
export const REPLACE_ALL_ENTRIES_TEXT = "yes, replace all existing entries with the new resume/cv information.";
