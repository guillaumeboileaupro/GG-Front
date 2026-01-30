import { PhotoDto } from "personal-cloud-shared";

const RAW_EXTENSIONS = [
  ".dng",
  ".cr2",
  ".cr3",
  ".nef",
  ".arw",
  ".raf",
  ".orf",
  ".rw2",
  ".pef",
  ".srw",
  ".3fr",
  ".iiq"
];

export function isRawPhoto(photo: PhotoDto | null | undefined): boolean {
  if (!photo) return false;
  const name = (photo.originalName || photo.filename || "").toLowerCase();
  if (name) {
    const dot = name.lastIndexOf(".");
    const ext = dot >= 0 ? name.slice(dot) : "";
    if (RAW_EXTENSIONS.includes(ext)) return true;
  }
  const mime = (photo.mimeType || "").toLowerCase();
  if (mime.includes("raw")) return true;
  const exif = (photo as unknown as { exif?: Record<string, unknown> }).exif || {};
  const format = typeof exif["format"] === "string" ? (exif["format"] as string) : "";
  const exifMime = typeof exif["mimeType"] === "string" ? (exif["mimeType"] as string) : "";
  if (format.toLowerCase().includes("raw")) return true;
  if (exifMime.toLowerCase().includes("raw")) return true;
  return false;
}
