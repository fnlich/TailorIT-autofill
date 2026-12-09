// Constant values of sites/pinpointhq: each defined here once and imported where it is used.
// sites/pinpointhq/address-search
export const ADDRESS_LINE1_INPUT_NAME = "application_form[application][address1]";
// one value for sites/pinpointhq/address-search, sites/pinpointhq/country
export const PINPOINT_COUNTRY_FIELD_NAME = "application_form[application][country]";
// sites/pinpointhq/address-search
export const FIND_ADDRESS_TRIGGER_SELECTOR = "#google-places-autocomplete button.bp3-select-button";
export const SELECT_POPOVER_SELECTOR = ".bp3-portal .bp3-select-popover";
export const POPOVER_SEARCH_INPUT_SELECTOR = `${SELECT_POPOVER_SELECTOR} input.bp3-input`;
export const POPOVER_MENU_SELECTOR = `${SELECT_POPOVER_SELECTOR} ul.bp3-menu`;
export const CANDIDATE_WAIT_ATTEMPTS = 100;
// sites/pinpointhq/country
export const PINPOINT_COUNTRY_VISIBLE_VALUE_SELECTOR = ".react-select__single-value";
export const PINPOINT_ADDRESS_COMPONENT_SELECTOR = '[id^="Shared::Form::Address-react-component-"]';
export const PINPOINT_COUNTRY_NATIVE_SELECT = "select#application_form\\[application\\]\\[country\\]";
// sites/pinpointhq/custom-multiselect
export const MULTISELECT_COMPONENT_NAME = "Shared::Form::Questions::Multiselect";
// sites/pinpointhq/history
export const STRUCTURED_SECTION_SCRIPT_SELECTOR = 'script[data-component-name="Shared::Form::Structuredsectionresponses"]';
export const STRUCTURED_ATTRIBUTE_NAME_PATTERN = /^(.*\[structured_section_responses\]\[\d+\])\[structured_section_attributes\]\[(\d+)\]\[(.+)\]$/;
// sites/pinpointhq/navigation
export const PINPOINT_SUBMIT_BUTTON_XPATH = '//form[@id="application-form"]//button[@type="submit"] | //form[@id="application-form"]//input[@type="submit"]';
// sites/pinpointhq/operations
export const COUNTRY_COMMIT_MAX_POLLS = 100;
// sites/pinpointhq/operations (in resolvePinpointCountryIso2)
export const COUNTRY_NAME_TO_ISO2 = {
  "united states": "US",
  "united states of america": "US",
  usa: "US",
  canada: "CA",
  "united kingdom": "GB",
  uk: "GB",
  "great britain": "GB",
  "new zealand": "NZ",
  australia: "AU",
  china: "CN",
  india: "IN"
};
