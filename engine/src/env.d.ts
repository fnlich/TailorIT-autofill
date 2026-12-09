// Names the engine reads that no module of its own declares.

// The extension APIs. engine/build.mjs puts platform/chrome-content.ts (the content bundle) or
// platform/chrome-background.ts (the background bundle) in place of every free `chrome`; both answer as Chrome does.
declare var chrome: typeof import('@wxt-dev/browser').Browser;

// What the engine reads and writes on window beyond the DOM's own properties: its own markers, and globals of
// the pages it fills.
interface Window {
  $: any;
  __tailoritGoHireTextareaLabelObserverInstalled: any;
  __ti_ashby_field_metadata_injected: any;
  __ti_ashby_save_commit: any;
  __ti_meta_location_capture_v1: any;
  __ti_oracle_education_lov_capture_v1: any;
  __ti_phenom_school_capture_v1: any;
  __ti_react_select_injected: any;
  __ti_recruitee_fiber_injected: any;
  __ti_workable_checkbox_injected: any;
  __ti_workday_fiber_injected: any;
  angular: any;
  iframeLoaded: any;
  jQuery: any;
  navigation: any;
  pageSize: any;
  phApp: any;
  showOpenFilePicker: any;
  tinymce: any;
  uberScrollToField: any;
  workday: any;
}
