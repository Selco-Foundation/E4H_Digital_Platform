const manageLocParams = ({searchForm,params}) => {
  
  const updatedParams = {
    ...params,
    codes:searchForm?.codes,
    module:searchForm?.module?.value,
  }
  for (const key in updatedParams) {
    if (updatedParams.hasOwnProperty(key) && !updatedParams[key]) {
      delete updatedParams[key];
    }
  }
  return updatedParams
}

// Selco: search every language (one result column each) instead of one selected locale. "default" is searched too,
// only so that keys uploaded with just a default text (bulk upload "Message" column) still get a row. When every
// search fails the error is passed on; a language whose search fails on its own shows an empty column, and the edit
// dialog loads empty languages again before editing.
const LocalisationSearchUtil = async ({ url, params, body, plainAccessRequest,state,languages = [] } ) => {
  const CustomService = Digit.CustomService
  const updatedParams = manageLocParams({...state,params})
  const locales = [...languages.filter((locale) => locale !== "default"), "default"]
  const responses = await Promise.all(
    locales.map((locale) =>
      CustomService.getResponse({ url, params: { ...updatedParams, locale }, body, plainAccessRequest })
        .then((data) => ({ locale, messages: data?.messages || [] }))
        .catch((error) => ({ locale, messages: [], error }))
    )
  )
  const failed = responses.filter(({ error }) => error)
  if (failed.length === responses.length && failed.length) throw failed[0].error

  return Digit?.Customizations?.['commonUiConfig']?.['SearchLocalisationConfig']?.combineData({ responses })
}

export const LocalisationSearch = {
  fetchResults : async ({ url, params, body, plainAccessRequest,state,languages }) => {

    try {
      const response = await LocalisationSearchUtil({ url, params, body, plainAccessRequest,state,languages })
      return response
    } catch (error) {
      throw new Error(error?.response?.data?.Errors?.[0]?.message || error?.message);
    }
  }
}