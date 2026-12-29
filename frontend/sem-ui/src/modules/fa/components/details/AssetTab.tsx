import { translateOr, useTranslate } from "@/shared";
import {
  Button,
  CheckboxDropdown,
  DIALOG_CONTENT,
  DIALOG_TITLE,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  InfoItem,
  LoadingCard,
  MessageCard,
  RecordList,
  cn,
  type RecordColumn,
} from "@/ui";
import { useState } from "react";
import { useAssets, useAssetTypes } from "../../hooks/use-assets";
import type { Asset } from "../../utils/assets";
import { TabFilters } from "./TabFilters";

const OPERATIONAL = "OPERATIONAL";
const NOT_OPERATIONAL = "NOT_OPERATIONAL";

const NO_FILTERS = { types: [] as string[], status: [] as string[], serialNumbers: [] as string[] };

/** The panels, batteries and inverters at a facility. */
export function AssetTab({ facilityId }: { facilityId: string }) {
  const { t } = useTranslate();
  const [filters, setFilters] = useState(NO_FILTERS);
  const [shownAsset, setShownAsset] = useState<Asset | null>(null);
  const { data: types = [] } = useAssetTypes();
  const { types: assetType, status, serialNumbers } = filters;
  const {
    data: assets = [],
    isLoading,
    isError,
  } = useAssets({
    facilityID: facilityId,
    ...(assetType.length ? { assetType } : {}),
    ...(serialNumbers.length ? { serialNumber: serialNumbers } : {}),
    ...(status.length ? { isOperational: status[0] === OPERATIONAL } : {}),
  });

  const statusLabels: Record<string, string> = {
    [OPERATIONAL]: translateOr(t, "OPERATIONAL", "Operational"),
    [NOT_OPERATIONAL]: translateOr(t, "NOT_OPERATIONAL", "Not Operational"),
  };
  const statusLabel = (asset: Asset) => statusLabels[asset.isOperational ? OPERATIONAL : NOT_OPERATIONAL];
  const typeHeader = translateOr(t, "ASSET_TYPE", "Asset Type");
  const serialHeader = translateOr(t, "ASSET_SERIAL_NO", "Serial Number");
  const statusHeader = translateOr(t, "ASSET_STATUS", "Status");
  const noOptions = translateOr(t, "ES_COMMON_NO_OPTIONS", "No options found");
  const listedSerials = [...new Set(assets.flatMap((asset) => asset.serialNumber || []))];

  const columns: RecordColumn<Asset>[] = [
    { key: "type", header: typeHeader, width: "18%", text: (row) => row.name },
    { key: "serial", header: serialHeader, width: "26%", text: (row) => row.serialNumber },
    {
      key: "installed",
      header: translateOr(t, "ASSET_INSTALLATION_DATE", "Installation Date"),
      width: "20%",
      text: (row) => row.warrantyStartDate,
    },
    { key: "status", header: statusHeader, width: "18%", text: statusLabel },
  ];

  let list;
  if (isLoading) {
    list = <LoadingCard />;
  } else if (isError) {
    list = <MessageCard>{translateOr(t, "CS_COMMON_ERROR_LOADING_RESULTS", "Unable to load results")}</MessageCard>;
  } else if (!assets.length) {
    list = <MessageCard>{translateOr(t, "CS_NO_ASSETS_FOUND", "No assets found")}</MessageCard>;
  } else {
    list = (
      <RecordList
        rows={assets}
        columns={columns}
        rowKey={(row) => row.id}
        actions={{
          header: translateOr(t, "ASSET_SPECS", "Specifications"),
          width: "18%",
          render: (row) => (
            <Button type="button" variant="link" size="sm" className="px-0" onClick={() => setShownAsset(row)}>
              {translateOr(t, "VIEW_SPECS", "View Specs")}
            </Button>
          ),
        }}
      />
    );
  }

  return (
    <div className="space-y-4">
      <TabFilters
        canClear={[assetType, status, serialNumbers].some((codes) => codes.length)}
        onClear={() => setFilters(NO_FILTERS)}
      >
        <CheckboxDropdown
          label={typeHeader}
          fitOptions
          options={types.map(({ code, name }) => ({ value: code, label: name || code }))}
          selected={assetType}
          onChange={(codes) => setFilters({ ...filters, types: codes })}
          emptyText={noOptions}
        />
        <CheckboxDropdown
          label={statusHeader}
          single
          fitOptions
          options={Object.entries(statusLabels).map(([value, label]) => ({ value, label }))}
          selected={status}
          onChange={(codes) => setFilters({ ...filters, status: codes })}
        />
        <CheckboxDropdown
          label={serialHeader}
          // A picked number stays listed, so it can be cleared when the other filters leave no assets.
          options={[...new Set([...serialNumbers, ...listedSerials])].map((serial) => ({
            value: serial,
            label: serial,
          }))}
          selected={serialNumbers}
          onChange={(codes) => setFilters({ ...filters, serialNumbers: codes })}
          emptyText={noOptions}
        />
      </TabFilters>
      {list}
      {shownAsset ? <AssetSpecsDialog asset={shownAsset} onClose={() => setShownAsset(null)} /> : null}
    </div>
  );
}

function AssetSpecsDialog({ asset, onClose }: { asset: Asset; onClose: () => void }) {
  const { t } = useTranslate();
  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent aria-describedby={undefined} className={cn(DIALOG_CONTENT, "sm:max-w-lg")}>
        <DialogHeader className="text-left">
          <DialogTitle className={DIALOG_TITLE}>{translateOr(t, "ASSET_SPECS", "Specifications")}</DialogTitle>
        </DialogHeader>
        <dl className="grid gap-4 sm:grid-cols-2">
          <InfoItem label={translateOr(t, "BRAND", "Brand")} value={asset.brand} />
          <InfoItem label={translateOr(t, "MODEL_NUMBER", "Model Number")} value={asset.modelNumber} />
          <InfoItem label={translateOr(t, "CAPACITY", "Capacity")} value={asset.capacity} />
          {asset.type === "BATTERY" ? (
            <InfoItem label={translateOr(t, "VOLTAGE", "Voltage")} value={asset.voltage} />
          ) : null}
        </dl>
      </DialogContent>
    </Dialog>
  );
}
