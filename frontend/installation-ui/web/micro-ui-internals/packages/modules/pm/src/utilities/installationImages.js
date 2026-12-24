const normalizeCode = (value) => value?.toString().trim().toUpperCase();

const getSystemTypeConfig = (criterion = {}, systemType) => {
  const selectedSystemType = normalizeCode(systemType);
  if (!selectedSystemType) return null;

  return criterion.system_types?.find((systemTypeConfig) => (
    normalizeCode(systemTypeConfig?.code) === selectedSystemType
  ));
};

const hasSubmittedPhoto = (documents, code) => (
  documents?.some((document) => {
    const documentType = normalizeCode(document?.documentType);
    return documentType?.includes("INSTALLATION_IMAGE") && documentType.split("-")[1] === normalizeCode(code);
  })
);

// An inactive image is kept only when the report already has photos for it, so they stay visible.
export const getInstallationImageCriteriaBySystemType = (criteria = [], systemType, documents) => (
  criteria
    .filter((criterion) => criterion?.active !== false || hasSubmittedPhoto(documents, criterion.code))
    .map((criterion) => {
      const systemTypeConfig = getSystemTypeConfig(criterion, systemType);
      if (!systemTypeConfig) return null;

      return {
        ...criterion,
        order: Number(systemTypeConfig.order),
      };
    })
    .filter(Boolean)
    .sort((left, right) => left.order - right.order)
);
