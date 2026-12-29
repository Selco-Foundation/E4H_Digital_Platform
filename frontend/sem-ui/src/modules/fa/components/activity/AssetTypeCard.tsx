import { translateOr, useTranslate } from "@/shared";
import { INFO_GRID, InfoItem, PackageIcon } from "@/ui";
import type { ReactNode } from "react";
import type { ReportFile } from "../../hooks/use-activity-report";
import type { StoredFile } from "../../hooks/load-files";
import type { Asset } from "../../utils/assets";
import { codeLabel } from "../../utils/labels";
import { CollapsibleCard } from "../CollapsibleCard";
import { FileLink } from "../FileLink";
import { ImageTiles } from "./ImageTiles";

interface AssetTypeCardProps {
  /** The assets of one type, at least one. The first gives the shared details. */
  assets: Asset[];
  /** The assets' own photos, by file store id. */
  photos: Map<string, StoredFile> | undefined;
  /** The report's photos and videos of this type. */
  files: ReportFile[];
}

/** The panels, batteries or inverters installed: what they are, each one, and the report's photos and videos. */
export function AssetTypeCard({ assets, photos, files }: AssetTypeCardProps) {
  const { t } = useTranslate();
  const [first] = assets;
  const { type, name } = first;
  const images = files.filter((file) => file.kind === "image");
  const videos = files.filter((file) => file.kind === "video");
  const countLabel = translateOr(t, "QC_INSTALLATION_ASSET_COUNT", "Count");
  const capacityLabel = translateOr(t, "QC_INSTALLATION_ASSET_CAPACITY", "Capacity");
  /** `QC_INSTALLATION_PANEL_IMAGES` as "Panel Images". */
  const title = (suffix: string, fallback: string) =>
    translateOr(t, `QC_INSTALLATION_${type}${suffix}`, `${name} ${fallback}`.trim());

  return (
    <CollapsibleCard icon={PackageIcon} title={translateOr(t, `QC_${type}_SUMMARY`, `${name} Summary`)}>
      <div className="space-y-6">
        <Part title={title("_SPECIFICATIONS", "Specifications")}>
          <dl className={INFO_GRID}>
            <InfoItem
              label={translateOr(t, "QC_INSTALLATION_ASSET_SYSTEM", "System")}
              value={first.system && codeLabel(t, "QC_INSTALLATION_SYSTEM_", first.system)}
            />
            <InfoItem label={capacityLabel} value={first.capacity} />
            {type === "BATTERY" ? (
              <InfoItem
                label={translateOr(t, "QC_INSTALLATION_ASSET_VOLTAGE", "Voltage")}
                value={first.voltage}
              />
            ) : null}
          </dl>
        </Part>

        <Part title={title("_DETAILS", "Details")}>
          <dl className={INFO_GRID}>
            <InfoItem label={countLabel} value={assets.length} />
            <InfoItem
              label={translateOr(t, "QC_INSTALLATION_ASSET_WARRANTY_START_DATE", "Warranty Start Date")}
              value={first.warrantyStartDate}
            />
            <InfoItem
              label={translateOr(t, "QC_INSTALLATION_ASSET_WARRANTY_DURATION", "Warranty Duration")}
              value={first.warrantyDuration}
            />
            <InfoItem
              label={translateOr(t, "QC_INSTALLATION_ASSET_BRAND", "Brand")}
              value={first.brand && translateOr(t, `QC_INSTALLATION_BRAND_${first.brand}`, first.brand)}
            />
            <InfoItem
              label={translateOr(t, "QC_INSTALLATION_ASSET_MODEL_NUMBER", "Model Number")}
              value={first.modelNumber}
            />
          </dl>
        </Part>

        {assets.map((asset, index) => {
          const itemTitle = `${title("", "")} ${index + 1}`;
          const urls = asset.photoIds.flatMap((id) => photos?.get(id)?.url ?? []);
          return (
            <Part key={asset.id} title={itemTitle}>
              <dl className={INFO_GRID}>
                <InfoItem
                  label={translateOr(t, "QC_INSTALLATION_ASSET_SERIAL_NUMBER", "Serial Number")}
                  value={asset.serialNumber}
                />
                <InfoItem label={capacityLabel} value={asset.capacity} />
                {urls.length ? (
                  <InfoItem
                    label={translateOr(t, "QC_INSTALLATION_ASSET_IMAGE", "Image")}
                    value={<ImageTiles urls={urls} label={itemTitle} />}
                  />
                ) : null}
              </dl>
            </Part>
          );
        })}

        {images.length ? (
          <Part title={title("_IMAGES", "Images")}>
            <ImageTiles urls={images.map((image) => image.url)} label={title("", "")} />
          </Part>
        ) : null}

        {videos.length ? (
          <Part title={title("_VIDEOS", "Videos")}>
            <ul className="flex flex-wrap gap-4">
              {videos.map((video, index) => (
                <li key={video.fileStoreId} className="w-full max-w-md space-y-2">
                  <video
                    src={video.url}
                    controls
                    preload="metadata"
                    aria-label={`Video ${index + 1}`}
                    className="aspect-video w-full rounded-lg bg-neutral-950"
                  />
                  <FileLink url={video.url} name={`Video ${index + 1}.mp4`} size={video.size} />
                </li>
              ))}
            </ul>
          </Part>
        ) : null}
      </div>
    </CollapsibleCard>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-3 text-body-10 text-primary-600">{title}</h3>
      {children}
    </section>
  );
}
