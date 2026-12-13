import React, { useEffect, useState } from "react";
import Select from "react-select";
import { useTranslation } from "react-i18next";
import _ from "lodash";
import { Loader } from "@egovernments/digit-ui-components";


const customStyles = {
  control: (provided, state) => ({
    ...provided,
    borderColor: state.isFocused ? "#7a2829" : "#505a5f",
    borderRadius: "unset",
    "&:hover": {
      borderColor: "#7a2829",
    },
  }),
};

/* Multiple support not added TODO jagan to fix this issue */
const CustomSelectWidget = (props) => {
  const { t } = useTranslation();
  const { moduleName, masterName } = Digit.Hooks.useQueryParams();
  const {
    options,
    value,
    disabled,
    readonly,
    onChange,
    onBlur,
    onFocus,
    placeholder,
    multiple = false,
    schema = { schemaCode: "", fieldPath: "" },
  } = props;
  const { schemaCode = `${moduleName}.${masterName}`, tenantId: schemaTenantId, fieldPath } = schema;
  // Selco: the schema usually has no tenantId; without one the gateway cannot authorise the search (401)
  const tenantId = schemaTenantId || Digit.ULBService.getStateId();
  const [prefix, setPrefix] = useState(schemaCode);
  const { configs, updateConfigs, updateSchema, schema: formSchema, formData } = Digit.Hooks.workbench.useWorkbenchFormContext();
useEffect(()=>{
  const customConfig = configs?.customUiConfigs?.custom?.filter((data) => data?.fieldPath == fieldPath)?.[0] || {};
  const newPrefix = customConfig?.prefix || prefix;
  const suffix = customConfig?.suffix;

  newPrefix != prefix && setPrefix(newPrefix);
},[configs]);
  // a multi-select passes an array of options; keep their values
  const handleChange = (selectedValue) =>
    onChange(multiple ? (selectedValue || []).map((option) => option?.value) : selectedValue?.value);
  /*
  logic added to fetch data of schemas in each component itself
  */
  const { isLoading, data } = Digit.Hooks.useCustomAPIHook(Digit.Utils.workbench.getCriteriaForSelectData(props) );
  const optionsList = data || options?.enumOptions || options || [];
  const formattedOptions = React.useMemo(
    () => optionsList.map((e) => ({ label: t(Digit.Utils.locale.getTransformedLocale(prefix?.trim?.()!=""?`${prefix}_${e?.label}`:e?.label)), value: e?.value })),
    [optionsList, prefix, data, t]
  );
  const selectedOption = formattedOptions?.filter((obj) => (multiple ? value?.includes(obj.value) : obj.value == value));
  if (isLoading) {
    return <Loader page={false} variant={"Basic"} />;
  }
  return (
    <Select
      className="form-control form-select"
      classNamePrefix="digit"
      options={formattedOptions}
      isDisabled={disabled || readonly}
      placeholder={placeholder}
      onBlur={onBlur}
      onFocus={onFocus}
      closeMenuOnScroll={true}
      value={selectedOption}
      onChange={handleChange}
      isSearchable={true}
      isMulti={multiple}
      styles={customStyles}
    />
  );
};
export default CustomSelectWidget;
