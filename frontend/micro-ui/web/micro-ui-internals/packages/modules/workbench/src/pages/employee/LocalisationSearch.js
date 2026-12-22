import { AddFilled, Button, Header, InboxSearchComposer, ActionBar,SubmitBar, InfoBanner } from "@egovernments/digit-ui-react-components";
import { Toast } from "@egovernments/digit-ui-components";
import React, { useState, useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useHistory, useParams } from "react-router-dom";
import _, { drop } from "lodash";
import { Config } from "../../configs/LocalisationSearchConfig";
import LocalisationEditModal from "../../components/LocalisationEditModal";
import { useQueryClient } from "react-query";
import { AlertCard } from "@egovernments/digit-ui-components";
import DomPortal from "../../components/DomPortal";
import { orderLanguages } from "../../utils/localisationTranslate";

// where the library draws the Keycode label and the results' filter box (they have no props for extra content)
const findKeycodeLabel = (root) => root.querySelector("input[name=codes]")?.closest(".label-field-pair")?.querySelector(".card-label, label, h2");
const findFilterBox = (root) => root.querySelector(".global-search-results-table .input-container");

// (i) icon with a tooltip, shown on hover and on keyboard focus
const Hint = ({ text }) => (
  <span className="wbh-hint" tabIndex={0} role="img" aria-label={text}>
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path fill="currentColor" d="M11 7h2v2h-2zm0 4h2v6h-2zm1-9C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z" />
    </svg>
    <span className="wbh-hint-text" role="tooltip">{text}</span>
  </span>
);

// Placeholder and a clear button for the library's filter box. The box keeps its text in the library's own state, so
// clearing sets the input's value and sends the input event React listens to.
const FilterBoxExtras = ({ placeholder, clearLabel }) => {
  const ref = useRef(null);
  const [hasText, setHasText] = useState(false);
  const input = () => ref.current?.parentElement?.querySelector("input");
  useEffect(() => {
    const box = input();
    if (!box) return undefined;
    box.placeholder = placeholder;
    box.setAttribute("aria-label", placeholder);
    const update = () => setHasText(Boolean(box.value));
    update();
    box.addEventListener("input", update);
    return () => box.removeEventListener("input", update);
  }, [placeholder]);
  const clear = () => {
    const box = input();
    if (!box) return;
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(box, "");
    box.dispatchEvent(new Event("input", { bubbles: true }));
    box.focus();
  };
  return (
    <button ref={ref} type="button" className="wbh-filter-clear" hidden={!hasText} title={clearLabel} aria-label={clearLabel} onClick={clear}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path fill="currentColor" d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
      </svg>
    </button>
  );
};

// Selco: the results stay a table at every width (it scrolls sideways on a phone); see the window.matchMedia wrapper in
// workbench/index.html.
const LocalisationSearch = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient()
  const history = useHistory();
  const tenantId = Digit.ULBService.getCurrentTenantId();
  const [showToast, setShowToast] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editRow,setEditRow] = useState(null)
  const [formData,setFormData] = useState(null)
  const [callRefetch,setCallRefetch] = useState(false)
  // the row open in the dialog now; a save that finishes after the dialog moved to another row leaves that row alone
  const editRowRef = useRef(null)
  editRowRef.current = editRow
  const pageRef = useRef(null)

  // Selco: every language in common-masters.Languages gets its own result column (English first), instead of a
  // language filter on the search form
  const { data: languages } = Digit.Hooks.useCustomMDMS(Digit.ULBService.getStateId(), "common-masters", [{ name: "Languages" }], {
    select: (data) => {
      // English first, then by name: the same order as the edit dialog
      return orderLanguages((data?.["common-masters"]?.Languages || []).filter((language) => language?.code));
    },
  });
  // a language whose search failed is named in a warning, so its empty column is not taken as "no translation"
  const languagesRef = useRef(languages)
  languagesRef.current = languages
  const onIncompleteSearch = useRef((failedLocales) => {
    const labels = failedLocales.map((code) => languagesRef.current?.find((language) => language.code === code)?.label || code)
    setShowToast({
      label: `${t("WBH_LOC_SEARCH_INCOMPLETE", "These languages could not be loaded; their columns may be missing texts")}: ${labels.join(", ")}`,
      type: "warning",
    })
    closeToast()
  }).current

  const searchConfig = useMemo(() => {
    if (!languages) return null;
    const config = _.cloneDeep(Config);
    const columns = config.sections.searchResult.uiConfig.columns;
    const languageColumns = languages.map((language) => ({
      label: language.label,
      jsonPath: `messagesByLocale.${language.code}`,
      additionalCustomization: true,
      wbhLanguage: true,
    }));
    // after Keycode, so on a narrow screen the language columns are the part that scrolls sideways
    columns.splice(1, 0, ...languageColumns);
    const editColumn = columns.find((column) => column.wbhEdit);
    if (editColumn) editColumn.onEdit = (row) => onEditRef.current(row);
    config.additionalDetails = { ...config.additionalDetails, languages: languages.map((language) => language.code), onIncompleteSearch };
    return config;
  }, [languages]);

  // the columns are built once; the edit button calls the current onEdit through this ref
  const onEditRef = useRef(null)
  onEditRef.current = (row) => onEdit(row)

  const reqCriteriaAdd = {
    url: `/localization/messages/v1/_upsert`,
    params: {},
    body: {
      tenantId,
    },
    config: {
      enabled: true,
    },
  };

  const mutation = Digit.Hooks.useCustomAPIMutationHook(reqCriteriaAdd);

  const closeToast = () => {
    setTimeout(() => {
      setShowToast(null);
    }, 5000);
  };

  const formUpdate = (form) => {
    setFormData(form)
  }

  const onModalSubmit = async (payload) => {
    // (the dialog already refused to empty a translation that had text)
    const row = editRow
    const isSameRow = (current) => current && current.code === row.code && current.module === row.module
    // Selco: the dialog has one text box per language; save every language whose text was filled in or changed
    const messages = (languages || [])
      .map((language) => ({ locale: language.code, message: payload?.[`message_${language.code}`]?.trim() }))
      .filter(({ locale, message }) => message && message !== row?.messagesByLocale?.[locale])
      .map(({ locale, message }) => ({ code: row.code, module: row.module, locale, message }));
    if(!messages.length){
      setShowToast({ label: `${t("WBH_LOC_ENTER_VALID_MESSAGE")}`,type:"error",style:{
        zIndex:"10000001"
      } });
      closeToast()
      return
    }
    const onSuccess = (resp) => {
      setShowToast({ label: `${t("WBH_LOC_UPDATE_SUCCESS")}` });
      if (isSameRow(editRowRef.current)) {
        setShowModal(null)
        setEditRow(null)
      }
      // const queryCache = queryClient.getQueryCache()
      // const queryKeys = queryCache.getAll().map(cache => cache.queryKey) // QueryKey[]
      // queryClient.invalidateQueries([`/localization/messages/v1/_upsert`,`Random`])
      // queryClient.invalidateQueries([`/localization/messages/v1/_upsert`,`Random`,`defaultLocale`])
      closeToast();
      setCallRefetch(true)
    };
    const onError = (resp) => {
      let label = `${t("WBH_LOC_UPDATE_FAIL")}: `
      resp?.response?.data?.Errors?.map((err,idx) => {
        if(idx===resp?.response?.data?.Errors?.length-1){
          label = label + t(Digit.Utils.locale.getTransformedLocale(err?.code)) + '.'
        }else{
        label = label + t(Digit.Utils.locale.getTransformedLocale(err?.code)) + ', '
        }
      })
      // Selco: the dialog stays open, so the typed and suggested texts are not lost
      setShowToast({ label, type:"error", style:{ zIndex:"10000001" } });
      closeToast();
    };


    // Selco: one call per language, because _upsert refuses the same keycode twice in one request (DUPLICATE_RECORDS)
    setIsSaving(true)
    let savedCount = 0
    try {
      for (const message of messages) {
        await mutation.mutateAsync({ params: {}, body: { tenantId, messages: [message] } })
        savedCount++
        // keep the row (and through it the dialog) in step with what is saved, in case a later language fails
        setEditRow((current) =>
          isSameRow(current) ? { ...current, messagesByLocale: { ...current.messagesByLocale, [message.locale]: message.message } } : current
        )
      }
      onSuccess()
    } catch (error) {
      onError(error)
      if (savedCount) setCallRefetch(true)
    }
    setIsSaving(false)
  }

  const onEdit = (row) => {
    setEditRow(row)
    setShowModal(true)
  }

  return (
    <React.Fragment>
      <div className="jk-header-btn-wrapper">
      <Header className="works-header-search">{t("LOCALISATION_SEARCH", "Manage Localisation")}</Header>
      {/* {Config && Digit.Utils.didEmployeeHasRole(Config?.actionRole) && (
          <Button
            label={t(Config?.actionLabel)}
            variation="secondary"
            icon={<AddFilled style={{ height: "20px", width: "20px" }} />}
            onButtonClick={() => {
              history.push(`/${window?.contextPath}/employee/${Config?.actionLink}`);
            }}
            type="button"
            className={'header-btn'}
          />
        )} */}
      {
        Config && Digit.Utils.didEmployeeHasAtleastOneRole(Config?.actionRoles) &&
        <ActionBar >
          <SubmitBar disabled={false} className="mdms-add-btn"  onSubmit={() => {
              history.push(`/${window?.contextPath}/employee/${Config?.actionLink}`);
            }} label={t("WBH_ADD_LOCALISATION")} />
        </ActionBar>
      }
      </div>
      <AlertCard additionalElements={[]} label={t("WBH_INFO")} text={t("WBH_LOC_INFO_MESSAGE", "Search a module to list its localisation texts in every language, then add or edit them as needed.")} variant="default" style={{marginBottom:"1.5rem",maxWidth:"100%"}}/>
      {searchConfig && <div className="inbox-search-wrapper wbh-loc-search" ref={pageRef}>
        <InboxSearchComposer onFormValueChange={formUpdate} configs={searchConfig} additionalConfig = {{
          search:{
            callRefetch,
            setCallRefetch
          }
        }}></InboxSearchComposer>
        <div className="wbh-loc-empty">
          {t("WBH_LOC_SEARCH_EMPTY", "Choose a module and click Search to see its texts in every language.")}
        </div>
        <DomPortal root={pageRef} find={findKeycodeLabel}>
          <Hint text={t("WBH_LOC_CODE_HINT", "Optional. Enter the exact keycode (capital letters, e.g. ES_COMMON_SAVE). Separate several keycodes with commas. Leave it empty to list every text of the module.")} />
        </DomPortal>
        <DomPortal root={pageRef} find={findFilterBox}>
          <FilterBoxExtras
            placeholder={t("WBH_LOC_FILTER_PLACEHOLDER", "Filter by keycode or text")}
            clearLabel={t("WBH_LOC_CLEAR_FILTER", "Clear filter")}
          />
        </DomPortal>
      </div>}
      {showModal && editRow && languages && <LocalisationEditModal row={editRow} languages={languages} isSaving={isSaving} closeModal={() => setShowModal(false)} onSubmit={onModalSubmit} />}
      {showToast && <Toast label={showToast?.label} type={showToast?.type} isDleteBtn={true} onClose={() => setShowToast(null)} style={showToast?.style}></Toast>}
    </React.Fragment>
  );
};

export default LocalisationSearch;
