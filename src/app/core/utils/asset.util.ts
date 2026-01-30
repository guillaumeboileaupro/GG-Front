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

function mapPhotoExif(exif?: Record<string, unknown>): AssetExif | undefined {
  if (!exif) return undefined;
  const gps = exif.gps;
  const lat = typeof (gps as { lat?: unknown } | undefined)?.lat === "number" ? (gps as { lat: number }).lat : undefined;
  const lon = typeof (gps as { lon?: unknown } | undefined)?.lon === "number" ? (gps as { lon: number }).lon : undefined;
  return {
    takenAt: typeof exif.takenAt === "string" ? exif.takenAt : undefined,
    gps: lat !== undefined && lon !== undefined ? { lat, lon } : undefined,
    cameraMake: typeof exif.cameraMake === "string" ? exif.cameraMake : undefined,
    cameraModel: typeof exif.cameraModel === "string" ? exif.cameraModel : undefined,
    lens: typeof exif.lens === "string" ? exif.lens : undefined,
    focalLength: typeof exif.focalLength === "number" ? exif.focalLength : undefined,
    iso: typeof exif.iso === "number" ? exif.iso : undefined,
    aperture: typeof exif.aperture === "number" ? exif.aperture : undefined,
    shutter: typeof exif.shutter === "string" ? exif.shutter : undefined
  };
}
