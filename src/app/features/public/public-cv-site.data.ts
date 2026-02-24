import { PublicCvProfileDto, PublicCvTimelineEntryDto } from "personal-cloud-shared";
import { CvPublicLogoKey } from "./public-cv-logos.registry";

export type PublicCvTimelineEntryWithLogo = PublicCvTimelineEntryDto & {
  logoKey?: CvPublicLogoKey;
};

export type PublicCvProfileWithLogos = Omit<PublicCvProfileDto, "education" | "experience"> & {
  education: PublicCvTimelineEntryWithLogo[];
  experience: PublicCvTimelineEntryWithLogo[];
};

export const PUBLIC_CV_PROFILE_FR: PublicCvProfileWithLogos = {
  fullName: "Guillaume Boileau",
  professionalTitle: "Astrophysicien et developpeur logiciel",
  subtitle: "France",
  orcidId: "0000-0002-3576-6968",
  pdfUrl: "/assets/cv/Guillaume-Boileau-CV.pdf",
  contacts: [
    { label: "ORCID", href: "https://orcid.org/0000-0002-3576-6968", icon: "badge" },
    { label: "GitHub", href: "https://github.com/GuillaumeBoileau", icon: "code" },
    { label: "theses.fr", href: "https://www.theses.fr/258446889", icon: "school" },
    { label: "Wikidata", href: "https://www.wikidata.org/wiki/Q121600235", icon: "public" },
    { label: "Universite Cote d'Azur", href: "https://univ-cotedazur.fr/guillaume-boileau", icon: "school" },
    { label: "NASA ADS", href: "https://ui.adsabs.harvard.edu/search/q=author:%22Boileau%2C%20Guillaume%22", icon: "science" },
    { label: "InspireHEP", href: "https://inspirehep.net/authors?q=Guillaume%20Boileau", icon: "science" },
    { label: "arXiv", href: "https://arxiv.org/search/?query=Guillaume+Boileau&searchtype=author", icon: "article" },
    { label: "LISA Mission", href: "https://www.lisamission.org/guillaume-boileau-2021-observations-cosmologiques-par-lisa-limitations-dues-au-bruit-et-aux-signaux-astrophysiques/", icon: "satellite_alt" }
  ],
  education: [
    {
      dateLabel: "2019 - 2021",
      title: "Doctorat en Astrophysique",
      institution: "Universite Cote d'Azur – Artemis UMR 7250",
      location: "Nice, France",
      summary: "Observations cosmologiques par LISA : limitations dues au bruit et aux signaux astrophysiques. Soutenu le 28 septembre 2021.",
      logoKey: "uca"
    }
  ],
  experience: [
    {
      dateLabel: "2023 - Present",
      title: "Postdoctoral Researcher",
      institution: "Observatoire de la Cote d'Azur",
      location: "Nice, France",
      summary: "Research on gravitational waves, stochastic background detection, and cosmological constraints.",
      bullets: ["LISA mission data analysis", "Astrophysical noise modelling", "MCMC methods for cosmology"],
      logoKey: "oca"
    },
    {
      dateLabel: "2021 - 2023",
      title: "Postdoctoral Researcher",
      institution: "Universiteit Antwerpen",
      location: "Antwerp, Belgium",
      bullets: ["Gravitational-wave cosmology", "Data modelling and inference pipelines"],
      logoKey: "rnd"
    },
    {
      dateLabel: "2019 - 2021",
      title: "PhD Candidate",
      institution: "Observatoire de la Cote d'Azur (Artemis UMR 7250)",
      location: "Nice, France",
      bullets: ["Primordial stochastic background studies", "LISA mission methods and limitations"],
      logoKey: "oca"
    }
  ],
  skillGroups: [
    {
      title: "Langues",
      items: ["Français (natif)", "Anglais (professionnel)"]
    },
    {
      title: "Programmation",
      items: ["TypeScript", "Python", "Node.js", "SQL"]
    },
    {
      title: "Outils",
      items: ["Angular", "NestJS", "Docker", "Git", "MongoDB"]
    },
    {
      title: "Sujets de recherche",
      items: [
        "Ondes gravitationnelles",
        "Mission LISA",
        "Fond stochastique d'ondes gravitationnelles (SGWB)",
        "Cordes cosmiques",
        "Transitions de phase cosmologiques",
        "Einstein Telescope",
        "Corrélations de bruit",
        "Inférence bayésienne",
        "MCMC"
      ]
    }
  ],
  activities: [
    {
      title: "Médiation scientifique et mentorat",
      details: "Mentorat technique et contributions open-source collaboratives."
    },
    {
      title: "Développement open-source",
      details: "Amélioration continue des outils et des pratiques de documentation."
    }
  ]
};

export const PUBLIC_CV_PROFILE_EN: PublicCvProfileWithLogos = {
  fullName: "Guillaume Boileau",
  professionalTitle: "Astrophysicist and Software Developer",
  subtitle: "France",
  orcidId: "0000-0002-3576-6968",
  pdfUrl: "/assets/cv/Guillaume-Boileau-CV.pdf",
  contacts: [
    { label: "ORCID", href: "https://orcid.org/0000-0002-3576-6968", icon: "badge" },
    { label: "GitHub", href: "https://github.com/GuillaumeBoileau", icon: "code" },
    { label: "theses.fr", href: "https://www.theses.fr/258446889", icon: "school" },
    { label: "Wikidata", href: "https://www.wikidata.org/wiki/Q121600235", icon: "public" },
    { label: "Universite Cote d'Azur", href: "https://univ-cotedazur.fr/guillaume-boileau", icon: "school" },
    { label: "NASA ADS", href: "https://ui.adsabs.harvard.edu/search/q=author:%22Boileau%2C%20Guillaume%22", icon: "science" },
    { label: "InspireHEP", href: "https://inspirehep.net/authors?q=Guillaume%20Boileau", icon: "science" },
    { label: "arXiv", href: "https://arxiv.org/search/?query=Guillaume+Boileau&searchtype=author", icon: "article" },
    { label: "LISA Mission", href: "https://www.lisamission.org/guillaume-boileau-2021-observations-cosmologiques-par-lisa-limitations-dues-au-bruit-et-aux-signaux-astrophysiques/", icon: "satellite_alt" }
  ],
  education: [
    {
      dateLabel: "2019 - 2021",
      title: "PhD in Astrophysics",
      institution: "Universite Cote d'Azur – Artemis UMR 7250",
      location: "Nice, France",
      summary: "Cosmological observations with LISA: limitations from noise and astrophysical signals. Defended September 28, 2021.",
      logoKey: "uca"
    }
  ],
  experience: [
    {
      dateLabel: "2023 - Present",
      title: "Postdoctoral Researcher",
      institution: "Observatoire de la Cote d'Azur",
      location: "Nice, France",
      summary: "Research on gravitational waves, stochastic background detection, and cosmological constraints.",
      bullets: ["LISA mission data analysis", "Astrophysical noise modelling", "MCMC methods for cosmology"],
      logoKey: "oca"
    },
    {
      dateLabel: "2021 - 2023",
      title: "Postdoctoral Researcher",
      institution: "Universiteit Antwerpen",
      location: "Antwerp, Belgium",
      bullets: ["Gravitational-wave cosmology", "Data modelling and inference pipelines"],
      logoKey: "rnd"
    },
    {
      dateLabel: "2019 - 2021",
      title: "PhD Candidate",
      institution: "Observatoire de la Cote d'Azur (Artemis UMR 7250)",
      location: "Nice, France",
      bullets: ["Primordial stochastic background studies", "LISA mission methods and limitations"],
      logoKey: "oca"
    }
  ],
  skillGroups: [
    {
      title: "Languages",
      items: ["French (native)", "English (professional)"]
    },
    {
      title: "Programming",
      items: ["TypeScript", "Python", "Node.js", "SQL"]
    },
    {
      title: "Tools",
      items: ["Angular", "NestJS", "Docker", "Git", "MongoDB"]
    },
    {
      title: "Research topics",
      items: [
        "Gravitational Waves",
        "LISA Mission",
        "Stochastic Gravitational Wave Background (SGWB)",
        "Cosmic Strings",
        "Cosmological Phase Transitions",
        "Einstein Telescope",
        "Noise Correlations",
        "Bayesian Inference",
        "MCMC"
      ]
    }
  ],
  activities: [
    {
      title: "Science outreach and mentoring",
      details: "Technical mentoring and collaborative open-source contributions."
    },
    {
      title: "Open-source development",
      details: "Continuous improvement of tooling and documentation practices."
    }
  ]
};

export function getPublicCvProfileFallback(locale: "fr" | "en"): PublicCvProfileWithLogos {
  return locale === "en" ? PUBLIC_CV_PROFILE_EN : PUBLIC_CV_PROFILE_FR;
}
