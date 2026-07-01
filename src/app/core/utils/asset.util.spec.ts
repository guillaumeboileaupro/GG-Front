import { DriveFileDto, PhotoDto } from "personal-cloud-shared";
import { assetIdFromDrive, assetIdFromPhoto, driveToAsset, photoToAsset } from "./asset.util";

describe("asset.util", () => {
  it("resolves stable ids from photos and drive files", () => {
    expect(assetIdFromPhoto({ id: "photo-1", fileId: "file-1" } as PhotoDto)).toBe("file-1");
    expect(assetIdFromPhoto({ id: "photo-1" } as PhotoDto)).toBe("photo-1");
    expect(assetIdFromDrive({ id: "drive-1" } as DriveFileDto)).toBe("drive-1");
  });

  it("maps photos to assets with defaults and exif metadata", () => {
    const asset = photoToAsset({
      id: "photo-1",
      filename: "",
      originalName: "camera.jpg",
      mimeType: "",
      createdAt: "2026-07-01T10:00:00.000Z",
      thumbnailUrl: "/thumb.jpg",
      fileUrl: "/file.jpg",
      exif: {
        gps: { lat: 48.85, lon: 2.35 },
        takenAt: "2026-07-01T09:00:00.000Z",
        cameraMake: "Canon",
        cameraModel: "R5",
        lens: "50mm",
        focalLength: 50,
        iso: 400,
        aperture: 1.8,
        shutter: "1/125"
      }
    } as unknown as PhotoDto);

    expect(asset).toEqual(jasmine.objectContaining({
      id: "photo-1",
      filename: "camera.jpg",
      mimeType: "application/octet-stream",
      size: 0,
      type: "photo",
      folderId: null,
      previewUrl: "/thumb.jpg",
      downloadUrl: "/file.jpg",
      isDeleted: false
    }));
    expect(asset.exif).toEqual(jasmine.objectContaining({
      gps: { lat: 48.85, lon: 2.35 },
      cameraMake: "Canon",
      focalLength: 50
    }));
  });

  it("ignores malformed photo exif values", () => {
    const asset = photoToAsset({
      id: "photo-1",
      filename: "photo.jpg",
      createdAt: "2026-07-01T10:00:00.000Z",
      exif: {
        gps: { lat: "48.85", lon: 2.35 },
        takenAt: 123,
        cameraMake: 456,
        iso: "400"
      }
    } as unknown as PhotoDto);

    expect(asset.exif).toEqual({
      takenAt: undefined,
      gps: undefined,
      cameraMake: undefined,
      cameraModel: undefined,
      lens: undefined,
      focalLength: undefined,
      iso: undefined,
      aperture: undefined,
      shutter: undefined
    });
  });

  it("maps drive files, images and folders to assets", () => {
    expect(driveToAsset({
      id: "image-1",
      name: "image.jpg",
      type: "image/jpeg",
      size: 42,
      createdAt: "2026-07-01T10:00:00.000Z",
      updatedAt: "2026-07-01T11:00:00.000Z",
      downloadUrl: "/download",
      parentId: "folder-1",
      isFolder: false
    } as DriveFileDto)).toEqual(jasmine.objectContaining({
      id: "image-1",
      filename: "image.jpg",
      mimeType: "image/jpeg",
      size: 42,
      folderId: "folder-1",
      type: "photo"
    }));

    expect(driveToAsset({
      id: "folder-1",
      name: "Folder",
      createdAt: "2026-07-01T10:00:00.000Z",
      updatedAt: "2026-07-01T11:00:00.000Z",
      isFolder: true
    } as DriveFileDto)).toEqual(jasmine.objectContaining({
      mimeType: "application/octet-stream",
      size: 0,
      folderId: null,
      type: "file"
    }));
  });
});
