import { translateOr, useTranslate } from "@/shared";
import { ImageThumbnailGrid, LabeledValueGroup, VideoTile } from "@/ui";
import type { ReviewAssetGroup, ReviewAssetItem, SectionDocuments } from "../../types/facility-review";
import { fillPlaceholders } from "../../utils/rejection-reasons";

interface AssetSectionBodyProps {
  asset: ReviewAssetGroup;
  /** The section's photos and videos, once loaded. */
  documents?: SectionDocuments;
}

/** One asset type: how many, their specifications and warranty, each asset, then photos and videos. */
export function AssetSectionBody({ asset, documents }: AssetSectionBodyProps) {
  const { t } = useTranslate();
  const type = asset.assetType;
  const notApplicable = translateOr(t, "CORE_COMMON_NOT_APPLICABLE", "NA");
  const typeLabel = translateOr(t, `QC_INSTALLATION_${type}`, type);
  const orNa = (value: string | undefined) => value || notApplicable;

  const serialValue = (item: ReviewAssetItem) => {
    const serial = orNa(item.serialNumber);
    if (!item.isPotentialDuplicate) {
      return serial;
    }
    const names = item.duplicateFacilityNames.map((name) => `"${name}"`).join(", ");
    const warning =
      item.duplicateFacilityNames.length > 1
        ? translateOr(
            t,
            "QC_INSTALLATION_ASSET_DUPLICATE_SERIAL_FACILITIES",
            "Serial number also used at facilities {{facilityName}}",
          )
        : translateOr(
            t,
            "QC_INSTALLATION_ASSET_DUPLICATE_SERIAL_FACILITY",
            "Serial number also used at facility {{facilityName}}",
          );
    return (
      <>
        <span className="text-neutral-950">{serial}</span> ({fillPlaceholders(warning, { facilityName: names })})
      </>
    );
  };

  return (
    <div className="space-y-4">
      <LabeledValueGroup
        title={translateOr(t, "QC_INSTALLATION_ASSET_COUNT", "Count")}
        items={[{ label: typeLabel, value: String(asset.count) }]}
      />

      <LabeledValueGroup
        title={translateOr(t, `QC_INSTALLATION_${type}_SPECIFICATIONS`, "Specifications")}
        items={[
          {
            label: translateOr(t, "QC_INSTALLATION_ASSET_SYSTEM", "System"),
            value: asset.system
              ? translateOr(t, `QC_INSTALLATION_SYSTEM_${asset.system}`, asset.system)
              : notApplicable,
          },
          { label: translateOr(t, "QC_INSTALLATION_ASSET_CAPACITY", "Capacity"), value: orNa(asset.capacity) },
        ]}
      />

      <LabeledValueGroup
        title={translateOr(t, `QC_INSTALLATION_${type}_DETAILS`, "Details")}
        items={[
          { label: translateOr(t, "QC_INSTALLATION_ASSET_COUNT", "Count"), value: String(asset.count) },
          {
            label: translateOr(t, "QC_INSTALLATION_ASSET_WARRANTY_START_DATE", "Warranty Start Date"),
            value: orNa(asset.warrantyStartDate),
          },
          {
            label: translateOr(t, "QC_INSTALLATION_ASSET_WARRANTY_DURATION", "Warranty Duration"),
            value: asset.warrantyDuration
              ? `${asset.warrantyDuration} ${translateOr(t, "QC_WARRANTY_YEARS", "Years")}`
              : notApplicable,
          },
          {
            label: translateOr(t, "QC_INSTALLATION_ASSET_BRAND", "Brand"),
            value: asset.brand ? translateOr(t, `QC_INSTALLATION_BRAND_${asset.brand}`, asset.brand) : notApplicable,
          },
        ]}
      />

      {asset.items.map((item, index) => (
        <LabeledValueGroup
          key={item.assetId ?? index}
          title={`${typeLabel} ${index + 1}`}
          items={[
            {
              label: translateOr(t, "QC_INSTALLATION_ASSET_SERIAL_NUMBER", "Serial Number"),
              value: serialValue(item),
              warning: item.isPotentialDuplicate,
            },
            { label: translateOr(t, "QC_INSTALLATION_ASSET_CAPACITY", "Capacity"), value: orNa(item.capacity) },
          ]}
        >
          {item.imageUrls.length ? (
            <div className="space-y-2">
              <p className="text-body-10 text-neutral-950">{translateOr(t, "QC_INSTALLATION_ASSET_IMAGE", "Image")}</p>
              <ImageThumbnailGrid
                label={`${typeLabel} ${index + 1}`}
                images={item.imageUrls.map((url) => ({
                  url,
                  caption: [
                    {
                      label: translateOr(t, "QC_INSTALLATION_ASSET_SERIAL_NUMBER", "Serial Number"),
                      value: orNa(item.serialNumber),
                    },
                    {
                      label: translateOr(t, "QC_INSTALLATION_ASSET_CAPACITY", "Capacity"),
                      value: orNa(item.capacity),
                    },
                  ],
                }))}
              />
            </div>
          ) : null}
        </LabeledValueGroup>
      ))}

      {documents?.images.length ? (
        <LabeledValueGroup title={translateOr(t, `QC_INSTALLATION_${type}_IMAGES`, "Images")}>
          <ImageThumbnailGrid
            label={translateOr(t, `QC_INSTALLATION_${type}_IMAGES`, "Images")}
            images={documents.images.map((url) => ({ url }))}
          />
        </LabeledValueGroup>
      ) : null}

      {documents?.videos.length ? (
        <LabeledValueGroup title={translateOr(t, `QC_INSTALLATION_${type}_VIDEOS`, "Videos")}>
          <div className="flex flex-wrap gap-3">
            {documents.videos.map((video, index) => (
              <VideoTile
                key={`${video.url}-${index}`}
                // Named by position, as installation-ui does: the stored names are opaque ids.
                video={{ url: video.url, name: `Video ${index + 1}.mp4`, size: video.size }}
                downloadLabel={translateOr(t, "CORE_COMMON_DOWNLOAD", "Download")}
              />
            ))}
          </div>
        </LabeledValueGroup>
      ) : null}
    </div>
  );
}
