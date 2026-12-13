// Selco: the Help tour of each workbench page, keyed by the page's path after "/workbench/".
// Each step has a localisation key (title, content) with its English text as the fallback. A step whose target is
// not on the screen when Help is clicked is left out, and Help is hidden on pages without steps.
const step = (target, key, title, content, placement = "bottom") => ({
  target,
  title: { key: `${key}_TITLE`, text: title },
  content: { key, text: content },
  placement,
  disableBeacon: true,
});

const masterForm = (action) => [
  step(".workbench-create-form", `WBH_TOUR_MDMS_${action}_FORM`, "Master data form",
    action === "EDIT"
      ? "Change the values of this record. Fields marked * are required."
      : "Fill in the values of the new record. Fields marked * are required."),
  step(".workbench-create-form .action-bar", `WBH_TOUR_MDMS_${action}_SUBMIT`, "Save",
    action === "EDIT" ? "Click here to save your changes." : "Click here to save the new record.", "top"),
];

export const TourSteps = {
  "manage-master-data": [
    step(".mdms-search-bar-container", "WBH_TOUR_MANAGE_SEARCH", "Search", "Type part of a name to filter the cards below."),
    step(".module-cards-grid", "WBH_TOUR_MANAGE_MODULES", "Modules", "Each card is a group of master data. Click a card to see its masters.", "top"),
    step(".master-cards-grid", "WBH_TOUR_MANAGE_MASTERS", "Masters", "Each card is one master. Click a card to see and change its records.", "top"),
  ],
  "mdms-search-v2": [
    step(".search-wrapper", "WBH_TOUR_MDMS_SEARCH_FORM", "Search records", "Choose a field and type a value to find records of this master."),
    step(".search-button-wrapper", "WBH_TOUR_MDMS_SEARCH_BUTTON", "Search", "Click Search to filter the records, or Clear Search to show all of them again."),
    step(".global-search-results-table", "WBH_TOUR_MDMS_SEARCH_RESULTS", "Records", "Click a record to view it, and from there edit or disable it.", "top"),
    step(".mdms-add-btn", "WBH_TOUR_MDMS_SEARCH_ADD", "Add", "Click here to add a new record to this master.", "top"),
  ],
  "mdms-add-v2": masterForm("ADD"),
  "mdms-edit": masterForm("EDIT"),
  "mdms-view": [
    step(".workbench-create-form", "WBH_TOUR_MDMS_VIEW_FORM", "Record", "These are the values of the record. They can't be changed here."),
    step(".workbench-view-actions", "WBH_TOUR_MDMS_VIEW_ACTIONS", "Actions", "Click here to edit the record, or to disable or enable it.", "top"),
  ],
  "localisation-search": [
    step(".search-wrapper", "WBH_TOUR_LOC_SEARCH_FORM", "Search texts", "Choose a module and type a code or a text to find the texts shown in the apps."),
    step(".global-search-results-table", "WBH_TOUR_LOC_SEARCH_RESULTS", "Texts", "Each row is one text with its value in every language. Click the pencil to change it.", "top"),
    step(".mdms-add-btn", "WBH_TOUR_LOC_SEARCH_ADD", "Add", "Click here to add new texts.", "top"),
  ],
  "localisation-missing": [
    step("#missing-module", "WBH_TOUR_LOC_MISSING_MODULE", "Module", "Choose the module whose texts you want to check."),
    step("#missing-language", "WBH_TOUR_LOC_MISSING_LANGUAGE", "Language", "Choose the language. The page lists the texts that have English but no text in this language."),
    step(".wbh-missing-suggest", "WBH_TOUR_LOC_MISSING_SUGGEST", "Suggest", "Fills the empty boxes on this page with machine translations. Check each one before saving."),
    step(".wbh-missing-table", "WBH_TOUR_LOC_MISSING_TABLE", "Texts", "Type or correct the text in the last column. Only ticked rows are saved.", "top"),
    step(".wbh-missing-save", "WBH_TOUR_LOC_MISSING_SAVE", "Save", "Saves the ticked rows.", "top"),
  ],
  "localisation-add": [
    step(".wbh-loc-add-select", "WBH_TOUR_LOC_ADD_SELECT", "Language and module", "Choose the language and the module of the texts you want to add."),
    step(".wbh-loc-add-table", "WBH_TOUR_LOC_ADD_TABLE", "Texts", "Fill in a code and its text on each row.", "top"),
    step(".wbh-loc-add-rows", "WBH_TOUR_LOC_ADD_ROWS", "Rows", "Add more rows, or clear the table.", "top"),
    step(".wbh-loc-bulk-upload", "WBH_TOUR_LOC_ADD_BULK", "Bulk upload", "Upload many texts at once from an Excel file. You can download a template first."),
  ],
};
