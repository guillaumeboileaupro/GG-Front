import { PublicCvProfileDto } from "personal-cloud-shared";

const INSTITUTION_LOGO = "/assets/logo-gg-project.svg";

export const PUBLIC_CV_PROFILE: PublicCvProfileDto = {
  fullName: "Guillaume Boileau",
  professionalTitle: "Research Engineer - Data and Software Systems",
  subtitle: "Observatoire de la Cote d'Azur - Nice, France",
  orcidId: "0000-0002-3576-6968",
  pdfUrl: "/assets/cv/Guillaume-Boileau-CV.pdf",
  contacts: [
    { label: "Email", href: "mailto:guillaume@example.com", icon: "mail" },
    { label: "GitHub", href: "https://github.com/", icon: "code" },
    { label: "LinkedIn", href: "https://www.linkedin.com/", icon: "business_center" },
    { label: "ResearchGate", href: "https://www.researchgate.net/", icon: "hub" },
    { label: "ORCID", href: "https://orcid.org/0000-0002-3576-6968", icon: "badge" }
  ],
  education: [
    {
      dateLabel: "2018 - 2021",
      title: "PhD in Computer Science",
      institution: "Universite Cote d'Azur",
      location: "Nice, France",
      summary: "Doctoral research on AI-assisted systems and distributed processing.",
      logoUrl: INSTITUTION_LOGO
    },
    {
      dateLabel: "2016 - 2018",
      title: "MSc in Data Engineering",
      institution: "Universite Cote d'Azur",
      location: "Nice, France",
      summary: "Advanced coursework in data modeling, machine learning, and software architecture.",
      logoUrl: INSTITUTION_LOGO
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
      logoUrl: INSTITUTION_LOGO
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
      logoUrl: INSTITUTION_LOGO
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
