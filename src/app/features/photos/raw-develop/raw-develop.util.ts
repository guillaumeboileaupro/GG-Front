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
  const exif = (photo as any).exif || {} as { format?: string; mimeType?: string };
  if ((exif.format || "").toLowerCase().includes("raw")) return true;
  if ((exif.mimeType || "").toLowerCase().includes("raw")) return true;
  return false;
}

