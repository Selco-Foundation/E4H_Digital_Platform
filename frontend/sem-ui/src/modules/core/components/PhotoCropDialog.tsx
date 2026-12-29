import { translateOr, useTranslate } from "@/shared";
import { Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui";
import { useState } from "react";
import Cropper from "react-easy-crop";
import type { CropArea } from "../utils/photo-crop";

const MAX_ZOOM = 3;

interface PhotoCropDialogProps {
  /** Object URL of the picked image. */
  readonly imageUrl: string;
  readonly isApplying: boolean;
  readonly onApply: (area: CropArea) => void;
  readonly onCancel: () => void;
  /** The browser couldn't show the picked file as an image. */
  readonly onImageError: () => void;
}

/** Drag, pinch or zoom to choose which part of the picked image becomes the profile photo. */
export function PhotoCropDialog({ imageUrl, isApplying, onApply, onCancel, onImageError }: PhotoCropDialogProps) {
  const { t } = useTranslate();
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<CropArea | null>(null);
  const zoomLabel = translateOr(t, "CORE_PROFILE_PHOTO_CROP_ZOOM", "Zoom");

  return (
    <Dialog open onOpenChange={(open) => (!open && !isApplying ? onCancel() : undefined)}>
      <DialogContent showCloseButton={false} className="gap-5 rounded-[24px] bg-neutral-25 p-6 sm:max-w-[499px]">
        <DialogHeader>
          <DialogTitle className="text-h7 text-neutral-950">
            {translateOr(t, "CORE_PROFILE_PHOTO_CROP_TITLE", "Crop photo")}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {translateOr(t, "CORE_PROFILE_PHOTO_CROP_DESC", "Drag to move the photo and zoom to fit")}
          </DialogDescription>
        </DialogHeader>

        <div className="relative h-72 overflow-hidden rounded-lg bg-neutral-950">
          <Cropper
            image={imageUrl}
            crop={crop}
            zoom={zoom}
            maxZoom={MAX_ZOOM}
            aspect={1}
            cropShape="round"
            showGrid={false}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={(_percentages, pixels) => setArea(pixels)}
            mediaProps={{ onError: onImageError }}
          />
        </div>

        <label className="flex items-center gap-3 text-body-10 text-neutral-950">
          {zoomLabel}
          <input
            type="range"
            min={1}
            max={MAX_ZOOM}
            step={0.01}
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
            className="flex-1 cursor-pointer accent-primary-500"
          />
        </label>

        <div className="flex justify-center gap-3">
          <Button type="button" variant="outline" disabled={isApplying} onClick={onCancel}>
            {translateOr(t, "CORE_COMMON_CANCEL", "Cancel")}
          </Button>
          <Button type="button" disabled={!area || isApplying} onClick={() => area && onApply(area)}>
            {translateOr(t, "CORE_PROFILE_PHOTO_CROP_APPLY", "Apply")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
