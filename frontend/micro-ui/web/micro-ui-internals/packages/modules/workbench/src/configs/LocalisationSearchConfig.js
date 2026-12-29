export const Config = {
  label: "WBH_LOCALISATION_SEARCH_HEADER",
  type: "search",
  actionLabel: "WBH_ADD_LOCALISATION",
  // Selco: MDMS_ADMIN (the workbench admin) also gets the Add Localisation button
  actionRoles: ["LOC_ADMIN", "MDMS_ADMIN"],
  actionLink: "workbench/localisation-add",
  apiDetails: {
    serviceName: "/localization/messages/v1/_search",
    requestParam: {},
    requestBody: {
      
    },
    minParametersForSearchForm: 1,
    masterName: "commonUiConfig",
    moduleName: "SearchLocalisationConfig",
    tableFormJsonPath: "requestBody.custom",
    filterFormJsonPath: "requestBody.custom",
    searchFormJsonPath: "requestParam"
  },
  sections: {
    search: {
      uiConfig: {
        // Selco: Search and Clear search sit in the fields' row, at its right end (row-reverse: the library renders
        // Clear search first, so it ends up rightmost)
        searchWrapperClassName: "wbh-loc-search-buttons",
        searchWrapperStyles:{
          flexDirection:"row-reverse",
          alignItems:"center",
          justifyContent:"flex-start",
          gridColumn:"3 / span 2"
        },
        headerStyle: null,
        formClassName: "", //"custom-both-clear-search",
        primaryLabel: "ES_COMMON_SEARCH",
        secondaryLabel: "ES_COMMON_CLEAR_SEARCH",
        minReqFields: 1,
        // Selco: no language filter; every language is shown as its own result column (see LocalisationSearch.js)
        defaultValues: {
          module: "",
          codes: ""
        },
        fields: [
          {
            label: "WBH_LOC_MODULE",
            type: "dropdown",
            isMandatory: false,
            disable: false,
            populators: {
              name: "module",
              optionsKey: "label",
              optionsCustomStyle: { top: "2.3rem" },
              mdmsConfig: {
                masterName: "LocalizationModules",
                moduleName: "common-masters",
                // Selco: StateInfo in the Selco tenants has no localizationModules; use the LocalizationModules master
                select:
                    "(data)=>{ return data['common-masters'].LocalizationModules }"
                } 
            },
          },
          {
            label: "WBH_LOC_CODE",
            type: "text",
            isMandatory: false,
            disable: false,
            populators: { 
                name: "codes",
            }
          },
          // {
          //   label: "WBH_LOC_MESSAGE",
          //   type: "text",
          //   isMandatory: false,
          //   disable: false,
          //   populators: { 
          //       name: "message",
          //   }
          // },
        ],
      },
      label: "",
      children: {},
      show: true,
    },
    searchResult: {
      label: "",
      uiConfig: {
        tableClassName:"table-fixed-last-column table",
        resultsWrapperClassName:"localization-search-table",
        // Selco: LocalisationSearch.js inserts one column per language (common-masters.Languages) after the keycode.
        // No module column: every row is of the module searched. The edit column is drawn by
        // UICustomizations.SearchLocalisationConfig (a labelled button instead of a bare icon).
        columns: [
          {
            label: "WBH_LOC_HEADER_CODE",
            jsonPath: "code",
            additionalCustomization: true,
            wbhKeycode: true,
          },
          {
            label: "CS_COMMON_ACTION",
            // any field other than "code" (the table needs one id per column); the button only uses the row
            jsonPath: "module",
            additionalCustomization: true,
            disableSortBy: true,
            wbhEdit: true,
          },
        ],
        enableGlobalSearch: true,
        enableColumnSort: true,
        resultsJsonPath: "messages",
        manualPagination:false
      },
      children: {},
      show: true,
    },
  },
  additionalSections: {},
  customHookName:"workbench.useLocalisationSearch"
};
