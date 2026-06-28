import { PhotoDto } from "personal-cloud-shared";
import {
  getRawExtensionDescription,
  isRawExtension,
  isRawPhoto,
  RAW_EXTENSIONS
} from "./raw-develop.util";

describe("raw-develop.util", () => {
  const photo = (overrides: Partial<PhotoDto>): PhotoDto => ({
    id: "photo-1",
    ownerId: "owner-1",
    fileId: "file-1",
    ...overrides
  });

  it("detects supported RAW extensions with normalization", () => {
    expect(RAW_EXTENSIONS.length).toBeGreaterThan(0);
    expect(isRawExtension(".DNG")).toBeTrue();
    expect(isRawExtension(" cr3 ")).toBeTrue();
    expect(isRawExtension("nef")).toBeTrue();
    expect(isRawExtension("jpg")).toBeFalse();
    expect(isRawExtension("   ")).toBeFalse();
  });

  it("returns extension description keys with a stable unknown fallback", () => {
    expect(getRawExtensionDescription("dng")).toBe("raw.desc.dng");
    expect(getRawExtensionDescription(".RAF")).toBe("raw.desc.raf");
    expect(getRawExtensionDescription("")).toBe("raw.desc.unknown");
    expect(getRawExtensionDescription("jpeg")).toBe("raw.desc.unknown");
  });

  it("detects RAW photos from filenames, mime types and exif metadata", () => {
    expect(isRawPhoto(null)).toBeFalse();
    expect(isRawPhoto(undefined)).toBeFalse();
    expect(isRawPhoto(photo({ originalName: "IMG_0001.CR2" }))).toBeTrue();
    expect(isRawPhoto(photo({ filename: "capture.nef" }))).toBeTrue();
    expect(isRawPhoto(photo({ mimeType: "image/x-raw" }))).toBeTrue();
    expect(isRawPhoto(photo({ exif: { format: "Camera RAW" } }))).toBeTrue();
    expect(isRawPhoto(photo({ exif: { mimeType: "application/raw" } }))).toBeTrue();
    expect(isRawPhoto(photo({ originalName: "family.jpg", mimeType: "image/jpeg" }))).toBeFalse();
  });
});
