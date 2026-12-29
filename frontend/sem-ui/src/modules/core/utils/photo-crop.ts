/** Side of the saved profile photo, in pixels. */
export const CROPPED_PHOTO_SIZE = 512;

/** The selected part of the picture, in the original image's pixels. */
export interface CropArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("IMAGE_DECODE_FAILED"));
    image.src = url;
  });
}

/** The selected area of the image at `url`, as a square JPEG named after the picked file. */
export async function cropPhoto(url: string, area: CropArea, fileName: string): Promise<File> {
  const image = await loadImage(url);
  const canvas = document.createElement("canvas");
  canvas.width = CROPPED_PHOTO_SIZE;
  canvas.height = CROPPED_PHOTO_SIZE;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("CANVAS_UNAVAILABLE");
  }
  // JPEG has no transparency: without this, a transparent PNG turns black.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, CROPPED_PHOTO_SIZE, CROPPED_PHOTO_SIZE);
  context.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, CROPPED_PHOTO_SIZE, CROPPED_PHOTO_SIZE);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  if (!blob) {
    throw new Error("CANVAS_EXPORT_FAILED");
  }
  return new File([blob], `${fileName.replace(/\.[^.]*$/, "")}.jpg`, { type: "image/jpeg" });
}
