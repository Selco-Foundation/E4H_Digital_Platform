package org.egov.activity.service;

import org.egov.activity.web.models.Asset;
import org.egov.activity.web.models.BillOfMaterial;

import java.util.List;

/** A generated installation report, with the data that was read to build it. */
public record InstallationReportPdf(String fileStoreId, BillOfMaterial bom, List<Asset> assets) {
}
