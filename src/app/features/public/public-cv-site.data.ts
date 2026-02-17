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
  professionalTitle: "Ingénieur de recherche - Données et systèmes logiciels",
  subtitle: "Observatoire de la Cote d'Azur - Nice, France",
  orcidId: "0000-0002-3576-6968",
  pdfUrl: "/assets/cv/Guillaume-Boileau-CV.pdf",
  contacts: [],
  education: [
    {
      dateLabel: "2018 - 2021",
      title: "Doctorat en informatique",
      institution: "Universite Cote d'Azur",
      location: "Nice, France",
      summary: "Recherche doctorale sur les systèmes distribués assistés par l'IA.",
      logoKey: "uca"
    },
    {
      dateLabel: "2016 - 2018",
      title: "Master en ingénierie des données",
      institution: "Universite Cote d'Azur",
      location: "Nice, France",
      summary: "Parcours avancé en modélisation des données, apprentissage automatique et architecture logicielle.",
      logoKey: "uca"
    }
  ],
  experience: [
    {
      dateLabel: "2022 - Présent",
      title: "Ingénieur de recherche",
      institution: "Observatoire de la Cote d'Azur",
      location: "Nice, France",
      summary: "Conception et exploitation de services de données scientifiques en production.",
      bullets: [
        "Développement de plateformes web sécurisées pour la collaboration scientifique.",
        "Maintenance de pipelines de données pour l'analyse et la publication.",
        "Contribution à l'observabilité, à la qualité et aux processus de livraison."
      ],
      logoKey: "oca"
    },
    {
      dateLabel: "2021 - 2022",
      title: "Ingénieur logiciel",
      institution: "Collaborations R&D académiques et privées",
      location: "France",
      bullets: [
        "Développement d'API backend et de tableaux de bord frontend orientés données.",
        "Migration d'outils legacy vers des architectures web modernes."
      ],
      logoKey: "rnd"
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
  professionalTitle: "Research Engineer - Data and Software Systems",
  subtitle: "Observatoire de la Cote d'Azur - Nice, France",
  orcidId: "0000-0002-3576-6968",
  pdfUrl: "/assets/cv/Guillaume-Boileau-CV.pdf",
  contacts: [],
  education: [
    {
      dateLabel: "2018 - 2021",
      title: "PhD in Computer Science",
      institution: "Universite Cote d'Azur",
      location: "Nice, France",
      summary: "Doctoral research on AI-assisted systems and distributed processing.",
      logoKey: "uca"
    },
    {
      dateLabel: "2016 - 2018",
      title: "MSc in Data Engineering",
      institution: "Universite Cote d'Azur",
      location: "Nice, France",
      summary: "Advanced coursework in data modeling, machine learning, and software architecture.",
      logoKey: "uca"
    }
  ],
  experience: [
    {
      dateLabel: "2022 - Present",
      title: "Research Engineer",
      institution: "Observatoire de la Cote d'Azur",
      location: "Nice, France",
      summary: "Design and delivery of scientific data services in production.",
      bullets: [
        "Developed secure web platforms for research collaboration.",
        "Maintained data pipelines for analysis and publication workflows.",
        "Contributed to system observability, quality, and release processes."
      ],
      logoKey: "oca"
    },
    {
      dateLabel: "2021 - 2022",
      title: "Software Engineer",
      institution: "Academic and private R&D collaborations",
      location: "France",
      bullets: [
        "Built backend APIs and frontend dashboards for data-driven products.",
        "Supported migration of legacy tools to modern web architectures."
      ],
      logoKey: "rnd"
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
