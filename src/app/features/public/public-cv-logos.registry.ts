/**
 * Public CV data-source policy:
 * LinkedIn and ResearchGate are links only (no scraping).
 * Use official/public APIs (GitHub, ORCID, HAL) for CV data enrichment.
 *
 * Expected logo keys:
 * - uca
 * - oca
 * - cnrs
 * - rnd
 */
export const CV_PUBLIC_LOGO_REGISTRY = {
  uca: "/assets/logos/uca.svg",
  oca: "/assets/logos/oca.svg",
  cnrs: "/assets/logos/cnrs.svg",
  rnd: "/assets/logos/rnd.svg"
} as const;

export type CvPublicLogoKey = keyof typeof CV_PUBLIC_LOGO_REGISTRY;
