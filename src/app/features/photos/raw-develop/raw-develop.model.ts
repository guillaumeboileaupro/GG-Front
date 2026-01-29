export type RawProfile = "standard" | "portrait" | "landscape";

export type RawDevelopSettings = {
  exposure: number;
  contrast: number;
  highlights: number;
  shadows: number;
  whites: number;
  blacks: number;
  temperature: number;
  tint: number;
  vibrance: number;
  saturation: number;
  sharpening: number;
  noiseReduction: number;
  lensCorrection: boolean;
  profile: RawProfile;
};
