import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mutate = vi.fn();
let isPending = false;

vi.mock("../hooks/use-profile-photo-upload", () => ({
  PROFILE_PHOTO_UPLOAD_EMPTY: "FILE_UPLOAD_FAILED",
  useProfilePhotoUpload: () => ({ mutate, isPending }),
}));

// jsdom can neither lay out the cropper nor draw on a canvas.
vi.mock("react-easy-crop", async () => {
  const { useEffect } = await import("react");
  return {
    default: function Cropper({ onCropComplete, mediaProps }: any) {
      useEffect(() => onCropComplete({}, { x: 0, y: 0, width: 10, height: 10 }), []);
      return <img alt="crop-source" onError={mediaProps.onError} />;
    },
  };
});

const cropPhoto = vi.fn();
vi.mock("../utils/photo-crop", () => ({ cropPhoto: (...args: unknown[]) => cropPhoto(...args) }));

vi.mock("@/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/ui")>();
  return {
    ...actual,
    toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() },
  };
});

import { toast } from "@/ui";
import { ProfilePhotoField } from "./ProfilePhotoField";

const onUploaded = vi.fn();
const onDelete = vi.fn();

function renderField(imageUrl?: string) {
  return render(
    <ProfilePhotoField
      imageUrl={imageUrl}
      onUploaded={onUploaded}
      onDelete={onDelete}
    />,
  );
}

function pickFile(file: File) {
  fireEvent.change(screen.getByTestId("profile-photo-input"), { target: { files: [file] } });
}

/** Picks a file and applies the crop, which exports `cropped`. */
async function pickAndApply(cropped = new File(["c"], "me.jpg", { type: "image/jpeg" })) {
  cropPhoto.mockResolvedValue(cropped);
  pickFile(new File(["x"], "me.png", { type: "image/png" }));
  await userEvent.setup().click(screen.getByRole("button", { name: "Apply" }));
  return cropped;
}

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => "blob:picked");
  URL.revokeObjectURL = vi.fn();
  cropPhoto.mockReset();
  mutate.mockReset();
  onUploaded.mockReset();
  onDelete.mockReset();
  vi.mocked(toast.error).mockReset();
  isPending = false;
});

describe("ProfilePhotoField", () => {
  it("disables Delete when there is no photo", () => {
    renderField();

    expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Update" })).toBeEnabled();
  });

  it("calls onDelete when Delete is pressed on an existing photo", async () => {
    const user = userEvent.setup();
    renderField("https://fs/me.png");

    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(onDelete).toHaveBeenCalledOnce();
  });

  it("opens the picked image for cropping and uploads nothing until Apply", () => {
    renderField();

    pickFile(new File(["x"], "me.png", { type: "image/png" }));

    expect(screen.getByRole("dialog", { name: "Crop photo" })).toBeInTheDocument();
    expect(mutate).not.toHaveBeenCalled();
  });

  it("uploads the cropped photo on Apply and reports the new fileStoreId", async () => {
    mutate.mockImplementation((_vars, options) => options.onSuccess("fs-1"));
    renderField();

    const cropped = await pickAndApply();

    expect(cropPhoto).toHaveBeenCalledWith("blob:picked", { x: 0, y: 0, width: 10, height: 10 }, "me.png");
    expect(mutate).toHaveBeenCalledWith(cropped, expect.any(Object));
    expect(onUploaded).toHaveBeenCalledWith("fs-1", cropped);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("uploads nothing when cropping is cancelled", async () => {
    renderField();
    pickFile(new File(["x"], "me.png", { type: "image/png" }));

    await userEvent.setup().click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mutate).not.toHaveBeenCalled();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:picked");
  });

  it("rejects a file the browser can't show as an image", () => {
    renderField();
    pickFile(new File(["x"], "me.png", { type: "image/png" }));

    fireEvent.error(screen.getByAltText("crop-source"));

    expect(toast.error).toHaveBeenCalledWith("Invalid file input");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("limits the picker to images, like micro-ui", () => {
    renderField();

    expect(screen.getByTestId("profile-photo-input")).toHaveAttribute(
      "accept",
      "image/*, .png, .jpeg, .jpg",
    );
  });

  it("rejects a cropped photo of 1 MB or more, without uploading", async () => {
    renderField();
    const big = new File(["x"], "big.jpg", { type: "image/jpeg" });
    Object.defineProperty(big, "size", { value: 1_000_000 });

    await pickAndApply(big);

    expect(toast.error).toHaveBeenCalledWith("Image must be smaller than 1 MB");
    expect(screen.getByText("Image must be smaller than 1 MB")).toBeInTheDocument();
    expect(mutate).not.toHaveBeenCalled();
  });

  it("shows the file-upload error as a toast and inline when the upload returns no file", async () => {
    mutate.mockImplementation((_vars, options) => options.onError(new Error("FILE_UPLOAD_FAILED")));
    renderField();

    await pickAndApply();

    expect(toast.error).toHaveBeenCalledWith("Could not upload the photo");
    expect(screen.getByText("Could not upload the photo")).toBeInTheDocument();
    expect(onUploaded).not.toHaveBeenCalled();
  });

  it("shows the invalid-file toast when the upload request throws", async () => {
    mutate.mockImplementation((_vars, options) => options.onError(new Error("Network Error")));
    renderField();

    await pickAndApply();

    expect(toast.error).toHaveBeenCalledWith("Invalid file input");
    expect(onUploaded).not.toHaveBeenCalled();
  });

  it("shows an uploading label and disables both buttons while uploading", () => {
    isPending = true;
    renderField("https://fs/me.png");

    expect(screen.getByRole("button", { name: "Uploading..." })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();
  });
});
