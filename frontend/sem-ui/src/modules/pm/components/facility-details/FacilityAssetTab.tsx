import { translateOr, useTranslate } from "@/shared";
import { Button, Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, Skeleton } from "@/ui";
import { useState } from "react";
import { useAssetTypes, useFacilityRegistryAssets } from "../../hooks/use-facility-details";
import type { FacilityAssetFilterKey, FacilityAssetFilters, FacilityAssetItem } from "../../types/facility-details";
import { ASSET_STATUS_FILTER_CODES, filterFacilityAssets, hasAssetFilters } from "../../utils/facility-details";
import { AssessmentFilterPopover } from "../assessment-details/AssessmentFilterPopover";
import { DetailsEmpty, DetailsFilterBar, DetailsList, type DetailsColumn } from "./DetailsTable";

type Translate = (key: string) => string;

const NO_FILTERS: FacilityAssetFilters = { assetType: [], status: [], serialNumber: [] };

// installation-ui's names for the asset types, while MDMS doesn't name one.
const ASSET_TYPE_FALLBACKS: Record<string, string> = { PANEL: "Panel", BATTERY: "Battery", INVERTER: "Inverter" };

function assetStatusLabel(t: Translate, code: string) {
  return code === "OPERATIONAL"
    ? translateOr(t, "OPERATIONAL", "Operational")
    : translateOr(t, "NOT_OPERATIONAL", "Not Operational");
}

/** An asset's brand, model, capacity and (for a battery) voltage, as installation-ui's specs pop-up. */
function AssetSpecsDialog({ asset, onClose }: Readonly<{ asset: FacilityAssetItem | null; onClose: () => void }>) {
  const { t } = useTranslate();
  const specs = asset
    ? [
        { key: "BRAND", label: "Brand", value: asset.brand },
        { key: "MODEL_NUMBER", label: "Model Number", value: asset.modelNumber },
        { key: "CAPACITY", label: "Capacity", value: asset.capacity },
        ...(asset.assetType === "BATTERY" ? [{ key: "VOLTAGE", label: "Voltage", value: asset.voltage || "-" }] : []),
      ]
    : [];

  return (
    <Dialog open={asset !== null} onOpenChange={(open) => !open && onClose()}>
      {/* The style guide's modal: 24px corners and 20px 24px padding. */}
      <DialogContent className="gap-6 rounded-3xl px-6 py-5 sm:max-w-md">
        <DialogHeader className="pr-6">
          <DialogTitle className="text-body-4 text-neutral-950">
            {translateOr(t, "ASSET_SPECS", "Asset Specs")}
          </DialogTitle>
        </DialogHeader>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
          {specs.map((spec) => (
            <div key={spec.key} className="min-w-0 space-y-1">
              <dt className="text-body-9 text-neutral-700">{translateOr(t, spec.key, spec.label)}</dt>
              <dd className="text-body-10 text-neutral-950 wrap-anywhere">{spec.value}</dd>
            </div>
          ))}
        </dl>
        <DialogFooter>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            {translateOr(t, "CORE_COMMON_CLOSE", "Close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The assets installed at the facility, as installation-ui's Asset tab: filtered by type, status and
 * serial number, each with its specs. The whole list comes in one call, so the filters apply here and
 * the serial number options stay the facility's every asset.
 */
export function FacilityAssetTab({ facilityId }: Readonly<{ facilityId: string }>) {
  const { t } = useTranslate();
  const [filters, setFilters] = useState<FacilityAssetFilters>(NO_FILTERS);
  const [specsAsset, setSpecsAsset] = useState<FacilityAssetItem | null>(null);

  const assetsQuery = useFacilityRegistryAssets(facilityId);
  const assetTypesQuery = useAssetTypes();

  const assetTypeName = (code: string) =>
    assetTypesQuery.data?.find((type) => type.code === code)?.name ?? ASSET_TYPE_FALLBACKS[code] ?? (code || "-");

  const allAssets = assetsQuery.data ?? [];
  const assets = filterFacilityAssets(allAssets, filters);
  const serialNumbers = [...new Set(allAssets.map((asset) => asset.serialNumber).filter((serial) => serial !== "-"))];

  const categories = [
    {
      key: "assetType" as const,
      label: translateOr(t, "ASSET_TYPE", "Asset Type"),
      options: (assetTypesQuery.data ?? []).map((type) => ({ code: type.code, label: type.name })),
    },
    {
      key: "status" as const,
      label: translateOr(t, "ASSET_STATUS", "Asset Status"),
      options: ASSET_STATUS_FILTER_CODES.map((code) => ({ code, label: assetStatusLabel(t, code) })),
    },
    {
      key: "serialNumber" as const,
      label: translateOr(t, "ASSET_SERIAL_NO", "Serial No."),
      options: serialNumbers.map((serial) => ({ code: serial, label: serial })),
    },
  ];

  const viewSpecs = translateOr(t, "VIEW_SPECS", "View Specs");
  const columns: DetailsColumn<FacilityAssetItem>[] = [
    {
      key: "assetType",
      label: translateOr(t, "ASSET_TYPE", "Asset Type"),
      value: (asset) => assetTypeName(asset.assetType),
    },
    { key: "serialNumber", label: translateOr(t, "ASSET_SERIAL_NO", "Serial No."), value: (asset) => asset.serialNumber },
    {
      key: "installationDate",
      label: translateOr(t, "ASSET_INSTALLATION_DATE", "Installation Date"),
      value: (asset) => asset.installationDate,
    },
    {
      key: "status",
      label: translateOr(t, "ASSET_STATUS", "Asset Status"),
      value: (asset) => assetStatusLabel(t, asset.isOperational ? "OPERATIONAL" : "NON_OPERATIONAL"),
    },
    {
      key: "specs",
      label: translateOr(t, "ASSET_SPECS", "Asset Specs"),
      value: (asset) => (
        <Button type="button" variant="outline" size="sm" onClick={() => setSpecsAsset(asset)}>
          {viewSpecs}
        </Button>
      ),
    },
  ];

  let list;
  if (assetsQuery.isError) {
    list = <DetailsEmpty text={translateOr(t, "CS_COMMON_ERROR_LOADING_RESULTS", "Unable to load results")} />;
  } else if (assetsQuery.isPending) {
    list = (
      <div className="rounded-xl bg-neutral-25 px-4 py-6 shadow-default">
        <Skeleton className="h-48 w-full" />
      </div>
    );
  } else if (assets.length === 0) {
    list = <DetailsEmpty text={translateOr(t, "CS_NO_ASSETS_FOUND", "No assets found")} />;
  } else {
    list = (
      <DetailsList
        rows={assets}
        columns={columns}
        rowKey={(asset) => asset.assetId}
        cardTitle={(asset) => assetTypeName(asset.assetType)}
      />
    );
  }

  return (
    <div className="space-y-4">
      <DetailsFilterBar
        filters={
          <AssessmentFilterPopover
            categories={categories}
            filters={filters}
            onChange={(key: FacilityAssetFilterKey, codes) => setFilters((prev) => ({ ...prev, [key]: codes }))}
          />
        }
        canClear={hasAssetFilters(filters)}
        onClearAll={() => setFilters(NO_FILTERS)}
      />

      {list}

      <AssetSpecsDialog asset={specsAsset} onClose={() => setSpecsAsset(null)} />
    </div>
  );
}
