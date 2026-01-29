export type AssetType = "photo" | "video" | "file";

export type AssetExif = {
  takenAt?: string;
  gps?: { lat: number; lon: number };
  cameraMake?: string;
  cameraModel?: string;
  lens?: string;
  focalLength?: number;
  iso?: number;
  aperture?: number;
  shutter?: string;
};

export interface Asset {
  id: string;
  filename: string;
  mimeType: string;
  size: number;
  createdAt?: string;
  updatedAt?: string;
  folderId?: string | null;
  previewUrl?: string;
  downloadUrl?: string;
  exif?: AssetExif;
  type: AssetType;
  isDeleted?: boolean;
  assetId?: string; // shared id between Drive and Photos (fileId for photos)
}
