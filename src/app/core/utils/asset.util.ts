import { DriveFileDto, PhotoDto } from "personal-cloud-shared";
import { Asset, AssetExif } from "../models/asset.model";

export function assetIdFromPhoto(photo: PhotoDto): string {
  return photo.fileId || photo.id;
}

export function assetIdFromDrive(file: DriveFileDto): string {
  return file.id;
}

export function photoToAsset(photo: PhotoDto): Asset {
  return {
    id: assetIdFromPhoto(photo),
    filename: photo.filename || photo.originalName || "",
    mimeType: photo.mimeType || "application/octet-stream",
    size: photo.size ?? 0,
    createdAt: photo.createdAt,
    updatedAt: photo.createdAt,
    previewUrl: photo.thumbnailUrl,
    downloadUrl: photo.fileUrl,
    folderId: null,
    exif: mapPhotoExif(photo.exif),
    type: "photo",
    isDeleted: false
  };
}

export function driveToAsset(file: DriveFileDto): Asset {
  return {
    id: file.id,
    filename: file.name,
    mimeType: file.type || "application/octet-stream",
    size: file.size ?? 0,
    createdAt: file.createdAt,
    updatedAt: file.updatedAt,
    previewUrl: undefined,
    downloadUrl: file.downloadUrl,
    folderId: file.parentId || null,
    exif: undefined,
    type: file.isFolder ? "file" : file.type?.startsWith("image/") ? "photo" : "file",
    isDeleted: false
  };
}

function mapPhotoExif(exif?: Record<string, JsonValue>): AssetExif | undefined {
  if (!exif) return undefined;
  const gps = exif["gps"];
  const lat =
    typeof (gps as { lat?: JsonValue } | undefined)?.["lat"] === "number"
      ? ((gps as { lat: number })["lat"] as number)
      : undefined;
  const lon =
    typeof (gps as { lon?: JsonValue } | undefined)?.["lon"] === "number"
      ? ((gps as { lon: number })["lon"] as number)
      : undefined;
  return {
    takenAt: typeof exif["takenAt"] === "string" ? (exif["takenAt"] as string) : undefined,
    gps: lat !== undefined && lon !== undefined ? { lat, lon } : undefined,
    cameraMake: typeof exif["cameraMake"] === "string" ? (exif["cameraMake"] as string) : undefined,
    cameraModel: typeof exif["cameraModel"] === "string" ? (exif["cameraModel"] as string) : undefined,
    lens: typeof exif["lens"] === "string" ? (exif["lens"] as string) : undefined,
    focalLength: typeof exif["focalLength"] === "number" ? (exif["focalLength"] as number) : undefined,
    iso: typeof exif["iso"] === "number" ? (exif["iso"] as number) : undefined,
    aperture: typeof exif["aperture"] === "number" ? (exif["aperture"] as number) : undefined,
    shutter: typeof exif["shutter"] === "string" ? (exif["shutter"] as string) : undefined
  };
}
