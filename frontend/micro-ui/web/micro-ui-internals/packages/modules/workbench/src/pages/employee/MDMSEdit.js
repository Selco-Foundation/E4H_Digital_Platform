import React, { useEffect, useMemo, useState } from "react";
import MDMSAdd from "./MDMSAddV2";
import { Toast } from "@egovernments/digit-ui-components";
import { useTranslation } from "react-i18next";
import { useHistory } from "react-router-dom";
import { buildLocalizationMessages } from "./localizationUtility";
import _ from "lodash";
import { Loader } from "@egovernments/digit-ui-components";


const MDMSEdit = ({ ...props }) => {
  const history = useHistory();
  const { t } = useTranslation();
  const { moduleName, masterName, tenantId, uniqueIdentifier, from } = Digit.Hooks.useQueryParams();
  const stateId = Digit.ULBService.getCurrentTenantId();

  const [showToast, setShowToast] = useState(false);
  const [renderLoader, setRenderLoader] = useState(false);

  const closeToast = () => {
    setTimeout(() => setShowToast(null), 5000);
  };
  

  const gotoView = () => {
    setRenderLoader(true);
    history.push(
      `/${window?.contextPath}/employee/workbench/mdms-view?moduleName=${moduleName}&masterName=${masterName}&uniqueIdentifier=${uniqueIdentifier}${
        from ? `&from=${from}` : ""
      }`
    );

  };

  // Fetch MDMS Data
  const reqCriteria = {
    url: `/${Digit.Hooks.workbench.getMDMSContextPath()}/v2/_search`,
    params: {},
    body: {
      MdmsCriteria: {
        tenantId: stateId,
        uniqueIdentifiers: [uniqueIdentifier],
        schemaCode: `${moduleName}.${masterName}`,
      },
    },
    config: {
      enabled: !!moduleName && !!masterName,
      select: (data) => data?.mdms?.[0],
    },
  };

  const { isLoading, data, isFetching } = Digit.Hooks.useCustomAPIHook(reqCriteria);

  // Fetch Schema Definitions
  const reqCriteriaSchema = {
    url: `/${Digit.Hooks.workbench.getMDMSContextPath()}/schema/v1/_search`,
    params: {},
    body: {
      SchemaDefCriteria: {
        tenantId: stateId,
        codes: [`${moduleName}.${masterName}`],
      },
    },
    config: {
      enabled: !!moduleName && !!masterName,
      select: (data) => {
        const uniqueFields = data?.SchemaDefinitions?.[0]?.definition?.["x-unique"] || [];
        const updatesToUiSchema = {};
        uniqueFields.forEach((field) => {
          updatesToUiSchema[field] = { "ui:readonly": true };
        });
        return { schema: data?.SchemaDefinitions?.[0], updatesToUiSchema };
      },
    },
  };

  const { isLoading: isSchemaLoading, data: schemaData } = Digit.Hooks.useCustomAPIHook(reqCriteriaSchema);

  const tranformLocModuleName = (localModuleName) => {
    if (!localModuleName) return null;
      return localModuleName.replace(/[^a-zA-Z0-9]/g, "-").toUpperCase();
  };

  // Localization Search
  const localizationModule = tranformLocModuleName(`DIGIT_MDMS_${data?.schemaCode}`).toLowerCase();
  let locale=Digit.StoreData.getCurrentLanguage();

  const localizationReqCriteria = {
    url: `/localization/messages/v1/_search?locale=${locale}&tenantId=${stateId}&module=${localizationModule}`,
    params: {},
    body: {},
    config: {
      enabled: !!data,
      select: (respData) => {
        const messageMap = {};
        if (Array.isArray(respData?.messages)) {
          respData.messages.forEach((msg) => {
            messageMap[msg.code] = msg.message;
          });
        }
        return messageMap;
      },
    },
  };

  const { data: localizationMap, isLoading: isLocalizationLoading } = Digit.Hooks.useCustomAPIHook(localizationReqCriteria);

  // Replace values with localized messages. Built once per record and its messages: a new object on every render made
  // the form take it as new defaults and drop the user's edits (e.g. when an error toast appeared).
  const finalData = useMemo(() => {
    if (!data?.data || !localizationMap) return data;
    const updatedData = _.cloneDeep(data);
    Object.keys(updatedData.data).forEach((field) => {
      const localizationKey = tranformLocModuleName(`${data.schemaCode}_${field}_${updatedData.data[field]}`);
      if (localizationMap[localizationKey]) {
        updatedData.data[field] = localizationMap[localizationKey];
      }
    });
    return updatedData;
  }, [data, localizationMap]);

  const localizationUpsertMutation = Digit.Hooks.useCustomAPIMutationHook({
    url: `/localization/messages/v1/_upsert`,
    params: {},
    body: {},
    config: { enabled: false },
  });

  const reqCriteriaUpdate = {
    url: Digit.Utils.workbench.getMDMSActionURL(moduleName, masterName, "update"),
    params: {},
    body: {},
    config: { enabled: true },
  };

  const mutation = Digit.Hooks.useCustomAPIMutationHook(reqCriteriaUpdate);
  // Selco: when the record's texts could not be loaded, the form shows the stored codes. Saving then would write each
  // code as its own translation (e.g. "PUMP" over "Pump"), so saving waits for a reload of the page.
  const textsNotLoaded = !!data && !isLocalizationLoading && !localizationMap;
  const textsNotLoadedLabel = t("WBH_LOC_TEXTS_NOT_LOADED", "The texts of this record could not be loaded. Reload the page and try again.");
  useEffect(() => {
    if (textsNotLoaded) setShowToast({ label: textsNotLoadedLabel, type: "error" });
  }, [textsNotLoaded]);

  const handleUpdate = async (formData, additionalProperties) => {
    if (textsNotLoaded) {
      setShowToast({ label: textsNotLoadedLabel, type: "error" });
      return;
    }
    const schemaCodeToValidate = `${moduleName}.${masterName}`;
    // both hooks are optional (e.g. WORKS-SOR.Composition has getTransformedData but no validateForm)
    const customConfig = Digit?.Customizations?.["commonUiConfig"]?.["AddMdmsConfig"]?.[schemaCodeToValidate];
    let transformedData = await customConfig?.getTransformedData?.(formData, data);
    transformedData = transformedData && transformedData !== "undefined" ? transformedData : formData;
    const validation = await customConfig?.validateForm?.(transformedData, { tenantId: stateId });

    if (validation && !validation?.isValid) {
      setShowToast({
        label: t(validation?.message),
        type: "error"
      });
      return;
    }

    const transformedFormData = { ...transformedData };
    const locale = Digit.StoreData.getCurrentLanguage();
  
    // Prepare Localization Messages using the utility function
    const messages = buildLocalizationMessages(additionalProperties, localizationModule, locale);
  
    try {
      if (messages.length > 0) {
        await localizationUpsertMutation.mutateAsync({
          body: { tenantId: stateId, messages },
        });
      }
    } catch (err) {
      console.error("Localization Upsert Failed:", err);
      setShowToast({ label: t("WBH_ERROR_LOCALIZATION"), type:"error" });
      closeToast();
      return;
    }
  
    // Perform MDMS Update
    mutation.mutate(
      {
        url: reqCriteriaUpdate?.url,
        params: {},
        body: { Mdms: { ...data, data: transformedFormData } },
      },
      {
        onError: (resp) => {
          setShowToast({ label: t("WBH_ERROR_MDMS_DATA"), type:"error" });
          closeToast();
        },
        onSuccess: () => {
          setShowToast({ label: t("WBH_SUCCESS_UPD_MDMS_MSG") });
          setTimeout(() => {
             gotoView();
          }, 1000);
        },
      }
    );
  };

  // a background refetch (e.g. when the window gets focus again) keeps the form on screen, so unsaved edits stay
  if (isLoading || (isFetching && !data) || isSchemaLoading || isLocalizationLoading || renderLoader) return  <Loader page={true} variant={"PageLoader"} />;
  

  return (
    <React.Fragment>
      <MDMSAdd
        defaultFormData={finalData?.data}
        storedData={data?.data}
        screenType={"edit"}
        onSubmitEditAction={handleUpdate}
        updatesToUISchema={schemaData?.updatesToUiSchema}
      />
      {showToast && <Toast label={t(showToast?.label)} type={showToast?.type} onClose={() => setShowToast(null)} />}
    </React.Fragment>
  );
};

export default MDMSEdit;
