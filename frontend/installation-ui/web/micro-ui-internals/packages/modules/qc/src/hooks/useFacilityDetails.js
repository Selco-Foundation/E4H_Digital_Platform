import {useQuery, useQueryClient} from "react-query";
import { REVIEWER_ROLE } from "../constants/Roles";
import { QCService } from "../services/QC";
import { ActivityService } from "../services/Activity";
import { isRectificationSite } from "../components/Custom/RectificationBadge";
import { FilestoreService } from "../services/Filestore";

const generateAuditTrail = (workflow, transactions) => {
  const auditTrail = [];

  const transactionsMap = new Map();
  transactions?.forEach((row) => {
    transactionsMap.set(row.processInstanceId, row);
  })

  workflow?.forEach((row) => {

    const date = new Date(row.auditDetails?.lastModifiedTime);
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();
    const formattedDate = `${day}/${month}/${year}`;

    const transaction = transactionsMap.get(row.id);
    const comments = [];
    if (transaction) {
      const assetTypeReasonsMap = new Map();
      transaction.comments?.forEach(comment => {
        const assetType = comment.assetType.toUpperCase();
        let reason = comment.commentMessage;
        try {
          reason = JSON.parse(comment.commentMessage);
        } catch (err) {
          console.error("Error parsing comment:", err);
        }

        if (assetTypeReasonsMap.has(assetType)) {
          assetTypeReasonsMap.set(assetType, [...assetTypeReasonsMap.get(assetType), reason]);
        } else {
          assetTypeReasonsMap.set(assetType, [reason]);
        }
      })

      assetTypeReasonsMap.forEach((value, key) => {
        comments.push({
          name: key,
          sectionLabel: value.find((reason) => reason?.sectionLabel)?.sectionLabel,
          reasons: value
        });
      })
    }

    auditTrail.push({
      status: row.state.state,
      date: formattedDate,
      reasons: comments
    })
  })

  return auditTrail;
}

const emptyDocumentAggregation = {
  images: {},
  videos: {},
  installationReportDocuments: [],
  installationCompletionCertificate: [],
  assetHandoverDocument: [],
  warrantyCard: [],
};

const isReportDocument = (documentType) => {
  const type = documentType?.toUpperCase();

  return (
    type === "INSTALLATION_REPORT" ||
    type === "INSTALLATION_REPORT_BOM" ||
    type === "INSTALLATION_COMPLETION_CERTIFICATE" ||
    type === "ASSET_HANDOVER_DOCUMENT"
  );
};

const shouldLoadDocument = (documentType, section) => {
  const type = documentType?.toUpperCase();
  const selectedSection = section?.toUpperCase();

  if (!selectedSection) return true;
  if (!type) return false;

  if (selectedSection === "INSTALLATION_COMPLETION_REPORT") {
    return isReportDocument(type);
  }

  if (selectedSection === "WARRANTY_CARD") {
    return type === "WARRANTY_CARD";
  }

  if (selectedSection.includes("INSTALLATION_IMAGE")) {
    return type.includes("INSTALLATION_IMAGE") && selectedSection === `INSTALLATION_IMAGE_${type.split("-")[1]}`;
  }

  return type.split("-")[0] === selectedSection && (type.includes("IMAGE") || type.includes("VIDEO"));
};

const getCustomAwareValue = (value, customValue) => (
  value?.toUpperCase() === "CUSTOM" ? customValue || value : value
);

export const getAssetAggregation = async (workflow, section) => {
  const documentAggregation = {
    ...emptyDocumentAggregation,
    images: {},
    videos: {},
    installationReportDocuments: [],
    installationCompletionCertificate: [],
    assetHandoverDocument: [],
    warrantyCard: [],
  };
  const installationImages = [];
  const workflowDocuments = [];

  if (
    ["SUBMIT_REPORT_A", "SUBMIT_REPORT_B", "APPROVE", "REJECT_AND_ASSIGN_FOR_FIELD_QC", "FLAG_FOR_QC"].includes(workflow?.[0]?.action)
    && Array.isArray(workflow[0].documents)
  ) {
    for (const document of workflow[0].documents) {
      if (!shouldLoadDocument(document.documentType, section)) {
        continue;
      }

      let fileUrl;
      try {
        const fileStoreResponse = await FilestoreService.fetchDocumentFromFilestore(document.fileStoreId);
        fileUrl = Digit.Utils.getFileUrl(fileStoreResponse[document.fileStoreId]);
      } catch (error) {
        console.error(`Failed to fetch document ${document.fileStoreId}:`, error);
        continue;
      }

      const documentType = document.documentType;
      const isMediaDocument = documentType.toUpperCase().includes("IMAGE") || documentType.toUpperCase().includes("VIDEO");
      let fileDetails = {};
      if (!isMediaDocument) {
        try {
          fileDetails = await QCService.fetchDocumentDetails(fileUrl);
        } catch (error) {
          console.error(`Failed to fetch document details ${document.fileStoreId}:`, error);
        }
      }

      let documentRequired = false;

      if (documentType.toUpperCase().includes("INSTALLATION_IMAGE")) {
        documentRequired = true;
        installationImages.push({
          imageCode: documentType.split("-")[1],
          fileUrl,
          ...fileDetails
        });
      } else if (documentType.toUpperCase().includes("IMAGE")) {
        documentRequired = true;
        const assetType = documentType.split("-")[0].toUpperCase();
        if (documentAggregation.images[assetType]) {
          documentAggregation.images[assetType].push(fileUrl);
        } else {
          documentAggregation.images[assetType] = [fileUrl];
        }
      } else if (documentType.toUpperCase().includes("VIDEO")) {
        documentRequired = true;
        const assetType = documentType.split("-")[0].toUpperCase();

        if (documentAggregation.videos[assetType]) {
          documentAggregation.videos[assetType].push({
            fileUrl,
            size: fileDetails.size,
          });
        } else {
          documentAggregation.videos[assetType] = [{
            fileUrl,
            size: fileDetails.size
          }];
        }
      } else if (documentType.toUpperCase() === "INSTALLATION_REPORT") {
        documentRequired = true;
        documentAggregation.installationReportDocuments = [
          ...documentAggregation.installationReportDocuments,
          {
            fileUrl,
            ...fileDetails
          }
        ];
      } else if (documentType.toUpperCase() === "INSTALLATION_REPORT_BOM") {
        documentRequired = true;
        documentAggregation.bomCompletionReport = {
          fileUrl,
          ...fileDetails
        };
      } else if (documentType.toUpperCase() === "INSTALLATION_COMPLETION_CERTIFICATE") {
        documentRequired = true;
        documentAggregation.installationCompletionCertificate = [
          ...documentAggregation.installationCompletionCertificate,
          {
            fileUrl,
            ...fileDetails,
          }
        ];
      } else if (documentType.toUpperCase() === "ASSET_HANDOVER_DOCUMENT") {
        documentRequired = true;
        documentAggregation.assetHandoverDocument = [
          ...documentAggregation.assetHandoverDocument,
          {
            fileUrl,
            ...fileDetails,
          }
        ];
      } else if (documentType.toUpperCase() === "WARRANTY_CARD") {
        documentRequired = true;
        documentAggregation.warrantyCard = [
          ...documentAggregation.warrantyCard,
          {
            fileUrl,
            ...fileDetails,
          }
        ];
      }

      if (documentRequired) workflowDocuments.push(document);
    }
  }

  return {
    documentAggregation,
    installationImages,
    workflowDocuments,
  };
}

const fetchFacilityDetails = async (filter, limit, offset) => {

  const activityFacilitiesResponse = await ActivityService.fetchActivityFacilities(filter, limit, offset);
  const activityFacilityData = activityFacilitiesResponse?.facility?.[0];

  const facility = activityFacilityData?.activityFacility?.facility || {};
  const additionalDetails = activityFacilityData?.activityFacility?.additionalDetails || {};
  const assigneeDetails = activityFacilityData?.activityFacility?.assignedEmployeeUser || {};
  const assignedVendorName =
    facility?.additionalDetails?.mappedVendorName ||
    activityFacilityData?.facility?.additionalDetails?.mappedVendorName;
  const auditTrail = generateAuditTrail(activityFacilityData?.workflow, activityFacilityData?.transactions);
  const solarSolutionDesignType = additionalDetails.solarSolutionDesignType;
  const totalSystemCapacity = additionalDetails.totalSystemCapacity;

  return {
    facilityDetails: {
      id: activityFacilityData?.activityFacility?.id,
      facilityName: activityFacilityData?.activityFacility?.facility?.facility_name,
      projectName: activityFacilityData?.activityFacility?.fieldPlan?.project?.name,
      facilityId: activityFacilityData?.activityFacility?.facilityId,
      fieldPlanName: activityFacilityData?.activityFacility?.fieldPlan?.name,
      facilityType: facility.facility_type,
      status: activityFacilityData?.activityFacility?.status,
      canAct: activityFacilityData?.activityFacility?.canAct === true,
      block: activityFacilityData?.activityFacility?.facility?.boundary?.block,
      district: activityFacilityData?.activityFacility?.facility?.boundary?.district,
      assigned: assignedVendorName || assigneeDetails.name,
      systemType: additionalDetails.systemType,
      isRectificationSite: isRectificationSite(additionalDetails),
      solarSolutionDesignType: getCustomAwareValue(
        solarSolutionDesignType,
        additionalDetails.customSolarSolutionDesignType
      ),
      totalSystemCapacity: getCustomAwareValue(
        totalSystemCapacity,
        additionalDetails.customTotalSystemCapacity
      ),
    },
    auditTrail,
    workflow: activityFacilityData?.workflow,
  }
}

const useFacilityDetails = (facilityAssignmentId) => {

  const filter = {
    ActivityFacility: {
      tenantId: Digit.ULBService.getCurrentTenantId(),
      ids: [facilityAssignmentId],
      assignedRoles: [REVIEWER_ROLE],
    }
  }

  const limit = 1;
  const offset = 0;

  const queryClient = useQueryClient();
  const { isLoading, isFetching, isError, error, data } = useQuery(
      ["FACILITY_DETAILS", filter, limit, offset],
      () => fetchFacilityDetails(filter, limit, offset)
  )

  return {
    isLoading, isFetching, isError, error, data,
    revalidate: () => {
      queryClient.invalidateQueries(["FACILITY_DETAILS"]);
    },
    revalidateFacilities: () => queryClient.invalidateQueries(["FACILITY"])
  }
}

export default useFacilityDetails;
