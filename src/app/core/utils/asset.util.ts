import { DriveFileDto, PhotoDto } from "personal-cloud-shared";
import { Asset } from "../models/asset.model";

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
    exif: photo.exif as any,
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
