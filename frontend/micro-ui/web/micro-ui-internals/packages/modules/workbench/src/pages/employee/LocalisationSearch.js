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

  // Selco: every language in common-masters.Languages gets its own result column (English first), instead of a
  // language filter on the search form
  const { data: languages } = Digit.Hooks.useCustomMDMS(Digit.ULBService.getStateId(), "common-masters", [{ name: "Languages" }], {
    select: (data) => {
      const list = (data?.["common-masters"]?.Languages || []).filter((language) => language?.code);
      return [...list.filter((language) => language.code === "en_IN"), ...list.filter((language) => language.code !== "en_IN")];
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
    const languageColumns = languages.map((language) => ({ label: language.label, jsonPath: `messagesByLocale.${language.code}` }));
    // after Keycode and Module Name, so the language columns are the part that scrolls sideways
    columns.splice(2, 0, ...languageColumns);
    config.additionalDetails = { ...config.additionalDetails, languages: languages.map((language) => language.code), onIncompleteSearch };
    return config;
  }, [languages]);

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
        zIndex:"10000"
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
      setShowToast({ label, type:"error", style:{ zIndex:"10000" } });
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

  const onClickSvg = (row) => {
    setEditRow(row.original)
    setShowModal(true)
  }

  return (
    <React.Fragment>
      <div className="jk-header-btn-wrapper">
      <Header className="works-header-search">{t(Config?.label)}</Header>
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
      <AlertCard additionalElements={[]} label={t("WBH_INFO")} text={t("WBH_INFO_MESSAGE")} variant="default" style={{marginBottom:"1.5rem",maxWidth:"100%"}}/>
      {searchConfig && <div className="inbox-search-wrapper">
        <InboxSearchComposer onFormValueChange={formUpdate} configs={searchConfig} additionalConfig = {{
          resultsTable:{
            onClickSvg
          },
          search:{
            callRefetch,
            setCallRefetch
          }
        }}></InboxSearchComposer>
      </div>}
      {showModal && editRow && languages && <LocalisationEditModal row={editRow} languages={languages} isSaving={isSaving} closeModal={() => setShowModal(false)} onSubmit={onModalSubmit} />}
      {showToast && <Toast label={showToast?.label} type={showToast?.type} isDleteBtn={true} onClose={() => setShowToast(null)} style={showToast?.style}></Toast>}
    </React.Fragment>
  );
};

export default LocalisationSearch;
