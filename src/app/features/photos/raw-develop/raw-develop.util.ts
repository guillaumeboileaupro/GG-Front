import { PhotoDto } from "personal-cloud-shared";

export const RAW_EXTENSIONS: Array<{ ext: string; desc: string }> = [
  { ext: ".dng", desc: "Adobe Digital Negative (format RAW universel)" },

  { ext: ".cr2", desc: "Canon RAW (anciens modèles)" },
  { ext: ".cr3", desc: "Canon RAW moderne (ex: Canon R10)" },
  { ext: ".crw", desc: "Ancien format RAW Canon" },

  { ext: ".nef", desc: "Nikon Electronic Format (RAW Nikon)" },
  { ext: ".nrw", desc: "Nikon RAW compressé" },

  { ext: ".arw", desc: "Sony Alpha RAW" },
  { ext: ".sr2", desc: "Ancien RAW Sony" },
  { ext: ".srf", desc: "Ancien RAW Sony" },

  { ext: ".raf", desc: "Fujifilm RAW" },

  { ext: ".orf", desc: "Olympus / OM System RAW" },

  { ext: ".rw2", desc: "Panasonic / Leica RAW" },
  { ext: ".rwl", desc: "Leica RAW" },

  { ext: ".pef", desc: "Pentax RAW" },
  { ext: ".ptx", desc: "Pentax RAW alternatif" },

  { ext: ".3fr", desc: "Hasselblad RAW" },
  { ext: ".fff", desc: "Hasselblad RAW" },

  { ext: ".iiq", desc: "Phase One / Mamiya RAW" },

  { ext: ".x3f", desc: "Sigma Foveon RAW" },

  { ext: ".bay", desc: "Casio RAW" },
  { ext: ".kdc", desc: "Kodak RAW" },
  { ext: ".mdc", desc: "Minolta RAW" },
  { ext: ".mos", desc: "Leaf RAW" },
  { ext: ".mef", desc: "Mamiya RAW" },
  { ext: ".erf", desc: "Epson RAW" }
];

const DEFAULT_RAW_DESCRIPTION = "Format RAW inconnu";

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
  if (!normalized) return DEFAULT_RAW_DESCRIPTION;
  const match = RAW_EXTENSIONS.find((entry) => entry.ext === normalized);
  return match?.desc ?? DEFAULT_RAW_DESCRIPTION;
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
  const exif = (photo as unknown as { exif?: Record<string, unknown> }).exif || {};
  const format = typeof exif["format"] === "string" ? (exif["format"] as string) : "";
  const exifMime = typeof exif["mimeType"] === "string" ? (exif["mimeType"] as string) : "";
  if (format.toLowerCase().includes("raw")) return true;
  if (exifMime.toLowerCase().includes("raw")) return true;
  return false;
}
