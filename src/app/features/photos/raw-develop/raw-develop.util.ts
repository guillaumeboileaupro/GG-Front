import { PhotoDto } from "personal-cloud-shared";

export const RAW_EXTENSIONS: Array<{ ext: string; key: string }> = [
  { ext: ".dng", key: "raw.desc.dng" },

  { ext: ".cr2", key: "raw.desc.cr2" },
  { ext: ".cr3", key: "raw.desc.cr3" },
  { ext: ".crw", key: "raw.desc.crw" },

  { ext: ".nef", key: "raw.desc.nef" },
  { ext: ".nrw", key: "raw.desc.nrw" },

  { ext: ".arw", key: "raw.desc.arw" },
  { ext: ".sr2", key: "raw.desc.sr2" },
  { ext: ".srf", key: "raw.desc.srf" },

  { ext: ".raf", key: "raw.desc.raf" },

  { ext: ".orf", key: "raw.desc.orf" },

  { ext: ".rw2", key: "raw.desc.rw2" },
  { ext: ".rwl", key: "raw.desc.rwl" },

  { ext: ".pef", key: "raw.desc.pef" },
  { ext: ".ptx", key: "raw.desc.ptx" },

  { ext: ".3fr", key: "raw.desc.3fr" },
  { ext: ".fff", key: "raw.desc.fff" },

  { ext: ".iiq", key: "raw.desc.iiq" },

  { ext: ".x3f", key: "raw.desc.x3f" },

  { ext: ".bay", key: "raw.desc.bay" },
  { ext: ".kdc", key: "raw.desc.kdc" },
  { ext: ".mdc", key: "raw.desc.mdc" },
  { ext: ".mos", key: "raw.desc.mos" },
  { ext: ".mef", key: "raw.desc.mef" },
  { ext: ".erf", key: "raw.desc.erf" }
];

const DEFAULT_RAW_DESCRIPTION_KEY = "raw.desc.unknown";

function normalizeExt(input: string): string {
  const trimmed = input.trim().toLowerCase();
  if (!trimmed) return "";
  return trimmed.startsWith(".") ? trimmed : `.${trimmed}`;
}

export function isRawExtension(ext: string): boolean {
  const normalized = normalizeExt(ext);
  if (!normalized) return false;
  return RAW_EXTENSIONS.some((entry) => entry.ext === normalized);
}

export function getRawExtensionDescription(ext: string): string {
  const normalized = normalizeExt(ext);
  if (!normalized) return DEFAULT_RAW_DESCRIPTION_KEY;
  const match = RAW_EXTENSIONS.find((entry) => entry.ext === normalized);
  return match?.key ?? DEFAULT_RAW_DESCRIPTION_KEY;
}

export function isRawPhoto(photo: PhotoDto | null | undefined): boolean {
  if (!photo) return false;
  const name = (photo.originalName || photo.filename || "").toLowerCase();
  if (name) {
    const dot = name.lastIndexOf(".");
    const ext = dot >= 0 ? name.slice(dot) : "";
    if (isRawExtension(ext)) return true;
  }
  const mime = (photo.mimeType || "").toLowerCase();
  if (mime.includes("raw")) return true;
  const exif = ((photo as PhotoDto & { exif?: Record<string, JsonValue> }).exif || {});
  const format = typeof exif["format"] === "string" ? (exif["format"] as string) : "";
  const exifMime = typeof exif["mimeType"] === "string" ? (exif["mimeType"] as string) : "";
  if (format.toLowerCase().includes("raw")) return true;
  if (exifMime.toLowerCase().includes("raw")) return true;
  return false;
}
