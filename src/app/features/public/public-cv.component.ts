import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { ActivatedRoute } from "@angular/router";
import { CvDto } from "personal-cloud-shared";
import {
  ApiService,
  CvGithubResponseDto,
  CvHalPublicationDto,
  CvHalResponseDto,
  CvThesisItemDto,
  CvThesisResponseDto,
  PublicContactInfoDto
} from "../../core/api/api.service";
import { copyToClipboard } from "../../core/utils/clipboard.util";
import { I18nService } from "../../core/utils/i18n.service";
import { CvPdfDocument, CvPdfSection, downloadCvPdfDocument } from "./cv-pdf.util";
import { CV_PUBLIC_LOGO_REGISTRY, CvPublicLogoKey } from "./public-cv-logos.registry";

type DisplayPublication = {
  title: string;
  venue?: string;
  year?: string;
  doi?: string;
  url?: string;
  type?: string;
  authors?: string[];
  kind: "journal" | "conference" | "preprint" | "other";
};

type PublicationGroup = {
  year: string;
  items: DisplayPublication[];
};

type CvPublicContactConfig = {
  email?: string;
  emailHref?: string;
  linkedinUrl?: string;
  researchGateUrl?: string;
  orcidUrl?: string;
  githubUrl?: string;
  halUrl?: string;
  thesesUrl?: string;
};

type ProjectItem = {
  name: string;
  description?: string;
  language?: string;
  stars?: number;
  url?: string;
};

@Component({
  selector: "app-public-cv",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./public-cv.component.html",
  styleUrls: ["./public-cv.component.css"]
})
export class PublicCvComponent implements OnInit {
  cv?: CvDto;
  loading = true;
  error: string | null = null;

  githubLoading = false;
  githubData: CvGithubResponseDto | null = null;

  halLoading = false;
  halData: CvHalResponseDto | null = null;

  thesisLoading = false;
  thesisData: CvThesisResponseDto | null = null;

  contactInfo: PublicContactInfoDto | null = null;
  cvPublicContactConfig: CvPublicContactConfig = {};

  feedback: string | null = null;
  publicationQuery = "";
  selectedPublicationType: "all" | "journal" | "conference" | "preprint" | "other" = "all";
  selectedPublicationYear = "all";

  constructor(private route: ActivatedRoute, private api: ApiService, public i18n: I18nService) {}

  ngOnInit(): void {
    const slug = this.route.snapshot.paramMap.get("username") || this.route.snapshot.paramMap.get("id") || "";
    const isLegacyRoute = this.route.snapshot.routeConfig?.path === "public/cv/:id";
    const request$ = isLegacyRoute ? this.api.getLegacyPublicCv(slug) : this.api.getPublicCv(slug);

    this.loading = true;
    this.error = null;
    request$.subscribe({
      next: (cv) => {
        this.cv = cv;
        this.error = null;
        this.loading = false;
        this.i18n.setLocale(cv.language === "fr" ? "fr" : "en");
        this.updateCvPublicContactConfig();
        this.loadPublicContact();
        this.loadExternalSources();
      },
      error: (err) => {
        this.error = err.message || this.i18n.t("cv.public.notFound");
        this.loading = false;
      }
    });
  }

  get initials(): string {
    const rawName = (this.cv?.fullName || this.cv?.title || "").trim();
    if (!rawName) return "CV";
    return rawName
      .split(" ")
      .map((part) => part[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase();
  }

  get githubSectionVisible(): boolean {
    return Boolean(this.githubData?.enabled && (this.githubData?.profile || this.githubData?.repositories?.length));
  }

  get thesisSectionVisible(): boolean {
    return Boolean(this.thesisData?.enabled && this.thesisData?.theses?.length);
  }

  get resolvedLinkedinUrl(): string {
    return this.cvPublicContactConfig.linkedinUrl || "";
  }

  get resolvedResearchGateUrl(): string {
    return this.cvPublicContactConfig.researchGateUrl || "";
  }

  get resolvedGithubUrl(): string {
    return this.cvPublicContactConfig.githubUrl || "";
  }

  get resolvedOrcidUrl(): string {
    return this.cvPublicContactConfig.orcidUrl || "";
  }

  get resolvedEmail(): string {
    return this.cvPublicContactConfig.email || "";
  }

  get showProjectsSection(): boolean {
    return true;
  }

  get projects(): ProjectItem[] {
    return (this.githubData?.repositories || [])
      .map((repo) => ({
        name: repo.name,
        description: repo.description || undefined,
        language: repo.language || undefined,
        stars: repo.stars,
        url: repo.htmlUrl || undefined
      }))
      .slice(0, 12);
  }

  get publications(): DisplayPublication[] {
    const local = (this.cv?.publications || []).map((item) => ({
      title: item.title,
      venue: item.venue,
      year: item.year,
      doi: item.doi,
      url: item.url,
      type: undefined,
      authors: [],
      kind: "other" as const
    }));

    const hal = (this.halData?.publications || []).map((item: CvHalPublicationDto) => ({
      title: item.title,
      venue: item.journal,
      year: item.year,
      doi: item.doi,
      url: item.url,
      type: item.type,
      authors: item.authors || [],
      kind: this.normalizePublicationKind(item.type)
    }));

    const merged = new Map<string, DisplayPublication>();
    for (const item of [...local, ...hal]) {
      const key = item.doi ? `doi:${item.doi}` : `${item.title.toLowerCase()}|${item.year || ""}`;
      if (!merged.has(key)) {
        merged.set(key, item);
      }
    }

    return [...merged.values()].sort((a, b) => (b.year || "").localeCompare(a.year || ""));
  }

  get publicationYears(): string[] {
    const years = new Set(
      this.publications
        .map((item) => this.extractYear(item.year))
        .filter((value): value is string => Boolean(value))
    );
    return [...years].sort((a, b) => b.localeCompare(a));
  }

  get filteredPublications(): DisplayPublication[] {
    const query = this.publicationQuery.trim().toLowerCase();
    return this.publications.filter((item) => {
      const matchesType = this.selectedPublicationType === "all" || item.kind === this.selectedPublicationType;
      const yearLabel = this.extractYear(item.year) || this.i18n.t("cv.site.unknownYear");
      const matchesYear = this.selectedPublicationYear === "all" || yearLabel === this.selectedPublicationYear;
      const matchesQuery =
        !query ||
        item.title.toLowerCase().includes(query) ||
        (item.venue || "").toLowerCase().includes(query) ||
        (item.doi || "").toLowerCase().includes(query);
      return matchesType && matchesYear && matchesQuery;
    });
  }

  get publicationGroups(): PublicationGroup[] {
    const grouped = new Map<string, DisplayPublication[]>();
    for (const item of this.filteredPublications) {
      const year = this.extractYear(item.year) || this.i18n.t("cv.site.unknownYear");
      const current = grouped.get(year) || [];
      current.push(item);
      grouped.set(year, current);
    }

    return [...grouped.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([year, items]) => ({ year, items }));
  }

  get showPublicationsSection(): boolean {
    if (!this.visible("publications")) {
      return false;
    }

    return true;
  }

  visible(section: keyof NonNullable<CvDto["sectionsVisibility"]>): boolean {
    return this.cv?.sectionsVisibility?.[section] !== false;
  }

  async copyExternalLink(url?: string): Promise<void> {
    if (!url) return;
    try {
      await copyToClipboard(url);
      this.feedback = this.i18n.t("cv.public.linkCopied");
    } catch {
      this.feedback = this.i18n.t("cv.public.copyFailed");
    }
    setTimeout(() => {
      this.feedback = null;
    }, 2000);
  }

  retryPublications(): void {
    this.loadHalData();
  }

  setPublicationType(kind: "all" | "journal" | "conference" | "preprint" | "other"): void {
    this.selectedPublicationType = kind;
  }

  publicationTypeLabel(kind: "all" | "journal" | "conference" | "preprint" | "other"): string {
    if (kind === "all") return this.i18n.t("cv.public.filter.all");
    return this.i18n.t(`cv.public.type.${kind}`);
  }

  private loadExternalSources(): void {
    this.loadGithubData();
    this.loadHalData();
    this.loadThesisData();
  }

  private loadPublicContact(): void {
    this.api.getPublicContactInfo().subscribe({
      next: (response) => {
        this.contactInfo = response;
        this.updateCvPublicContactConfig();
      },
      error: () => {
        this.contactInfo = null;
        this.updateCvPublicContactConfig();
      }
    });
  }

  private loadGithubData(): void {
    this.githubLoading = true;
    this.api.getCvGithubData().subscribe({
      next: (response) => {
        this.githubData = response;
        this.githubLoading = false;
        this.updateCvPublicContactConfig();
      },
      error: () => {
        this.githubData = null;
        this.githubLoading = false;
        this.updateCvPublicContactConfig();
      }
    });
  }

  private loadHalData(): void {
    this.halLoading = true;
    this.api.getCvHalData().subscribe({
      next: (response) => {
        this.halData = response;
        this.halLoading = false;
        this.updateCvPublicContactConfig();
      },
      error: () => {
        this.halData = null;
        this.halLoading = false;
        this.updateCvPublicContactConfig();
      }
    });
  }

  private loadThesisData(): void {
    this.thesisLoading = true;
    this.api.getCvThesisData().subscribe({
      next: (response) => {
        this.thesisData = response;
        this.thesisLoading = false;
        this.updateCvPublicContactConfig();
      },
      error: () => {
        this.thesisData = null;
        this.thesisLoading = false;
        this.updateCvPublicContactConfig();
      }
    });
  }

  private updateCvPublicContactConfig(): void {
    const cvLinks = this.cv?.links;
    const fromInfo = this.contactInfo;
    const githubFromCv = (cvLinks as Record<string, string | undefined> | undefined)?.["githubUrl"] || "";

    const email = this.normalizeEmail(cvLinks?.email || fromInfo?.cv?.email || fromInfo?.email || "");
    const linkedinUrl = this.normalizeUrl(
      cvLinks?.linkedinUrl ||
        fromInfo?.cv?.linkedinUrl ||
        fromInfo?.linkedin ||
        this.halData?.links?.linkedinUrl ||
        this.githubData?.links?.linkedinUrl ||
        this.thesisData?.links?.linkedinUrl ||
        ""
    );
    const researchGateUrl = this.normalizeUrl(
      cvLinks?.researchGateUrl ||
        fromInfo?.cv?.researchGateUrl ||
        fromInfo?.researchGate ||
        this.halData?.links?.researchGateUrl ||
        this.githubData?.links?.researchGateUrl ||
        this.thesisData?.links?.researchGateUrl ||
        ""
    );
    const orcidUrl = this.normalizeOrcidUrl(
      cvLinks?.orcidUrl ||
        cvLinks?.orcidId ||
        fromInfo?.cv?.orcidUrl ||
        fromInfo?.cv?.orcidId ||
        fromInfo?.orcidUrl ||
        fromInfo?.orcidId ||
        this.halData?.links?.orcidUrl ||
        this.githubData?.links?.orcidUrl ||
        this.thesisData?.links?.orcidUrl ||
        ""
    );
    const githubUrl = this.normalizeGithubUrl(
      githubFromCv ||
        fromInfo?.cv?.githubUrl ||
        fromInfo?.github ||
        this.halData?.links?.githubUrl ||
        this.githubData?.links?.githubUrl ||
        this.thesisData?.links?.githubUrl ||
        ""
    );

    this.cvPublicContactConfig = {
      email: email || undefined,
      emailHref: email ? `mailto:${email}` : undefined,
      linkedinUrl: linkedinUrl || undefined,
      researchGateUrl: researchGateUrl || undefined,
      orcidUrl: orcidUrl || undefined,
      githubUrl: githubUrl || undefined,
      halUrl: this.buildHalSearchUrl(this.halData?.query || "") || undefined,
      thesesUrl: this.resolveThesesUrl() || undefined
    };
  }

  private normalizePublicationKind(raw?: string): "journal" | "conference" | "preprint" | "other" {
    const value = (raw || "").toLowerCase();
    if (value.includes("journal")) return "journal";
    if (value.includes("conference") || value.includes("proceedings")) return "conference";
    if (value.includes("preprint") || value.includes("posted-content")) return "preprint";
    return "other";
  }

  private extractYear(raw?: string): string | null {
    const match = (raw || "").match(/\d{4}/);
    return match ? match[0] : null;
  }

  trackGithubRepo = (_: number, repo: { fullName: string; name: string }) => repo.fullName || repo.name;

  trackThesis = (_: number, thesis: CvThesisItemDto) => `${thesis.title}-${thesis.year || ""}`;

  trackProject = (_: number, item: ProjectItem) => `${item.name}-${item.url || ""}`;

  logoInitials(value?: string): string {
    const cleaned = (value || "").trim();
    if (!cleaned) return "CV";
    return cleaned
      .split(/[\s\-_]+/)
      .map((part) => part[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase();
  }

  resolveCvLogo(entry: { logoUrl?: string } & Record<string, unknown>): string {
    const logoUrl = String(entry.logoUrl || "").trim();
    if (logoUrl) return logoUrl;

    const rawKey = typeof entry["logoKey"] === "string" ? entry["logoKey"].trim() : "";
    if (rawKey) {
      const key = rawKey as CvPublicLogoKey;
      if (CV_PUBLIC_LOGO_REGISTRY[key]) {
        return CV_PUBLIC_LOGO_REGISTRY[key];
      }
    }

    const sourceLabel = String(entry["institution"] || entry["organization"] || entry["company"] || "");
    const inferredKey = this.inferLogoKey(sourceLabel);
    if (inferredKey) {
      return CV_PUBLIC_LOGO_REGISTRY[inferredKey] || "";
    }

    return "";
  }

  async downloadPdf(event: Event): Promise<void> {
    event.preventDefault();
    downloadCvPdfDocument(this.buildPdfDocument());
  }

  private buildPdfFileName(): string {
    const name = (this.cv?.fullName || this.cv?.title || "cv").trim().replace(/\s+/g, "-");
    return `${name}-CV.pdf`;
  }

  private buildPdfDocument(): CvPdfDocument {
    const cv = this.cv;
    const sections: CvPdfSection[] = [];

    if (cv?.bio) {
      sections.push({
        title: this.i18n.t("cv.public.about"),
        lines: [cv.bio]
      });
    }

    const educationLines = (cv?.education || []).flatMap((item) => {
      const details = [item.degree, item.institution, item.year].filter(Boolean).join(" - ");
      return details ? [details] : [];
    });
    sections.push({ title: this.i18n.t("cv.public.education"), lines: educationLines });

    const experienceLines = (cv?.experiences || []).flatMap((item) => {
      const header = [item.startDate, item.endDate].filter(Boolean).join(" - ");
      const title = [item.title, item.organization].filter(Boolean).join(" - ");
      const rows = [header, title, item.description].filter(Boolean);
      return rows as string[];
    });
    sections.push({ title: this.i18n.t("cv.public.experience"), lines: experienceLines });

    const projectLines = this.projects.map((item) => ({
      text: `${item.name}${item.language ? ` - ${item.language}` : ""}${item.stars ? ` (${item.stars} ${this.i18n.t("cv.site.stars")})` : ""}`,
      href: item.url
    }));
    sections.push({ title: this.i18n.t("cv.public.projects"), lines: projectLines });

    const publicationLines = this.publications.map((item) => {
      const details = [item.venue, item.year].filter(Boolean).join(", ");
      const href = item.doi ? `https://doi.org/${item.doi}` : item.url;
      return {
        text: `${item.title}${details ? ` - ${details}` : ""}${item.doi ? ` DOI: ${item.doi}` : ""}`,
        href
      };
    });
    sections.push({ title: this.i18n.t("cv.public.publications"), lines: publicationLines });

    const thesisLines = (this.thesisData?.theses || []).map((item) => {
      const details = [item.year, item.institution].filter(Boolean).join(", ");
      return {
        text: `${item.title}${details ? ` - ${details}` : ""}`,
        href: item.url
      };
    });
    sections.push({ title: this.i18n.t("cv.public.thesis"), lines: thesisLines });

    const skillLines = (cv?.skills || []).map((item) => `${item.name}${item.level ? ` (${item.level})` : ""}`);
    sections.push({ title: this.i18n.t("cv.public.skills"), lines: skillLines });

    const contactLines = [
      this.cvPublicContactConfig.emailHref
        ? { text: `${this.i18n.t("cv.site.link.email")}: ${this.cvPublicContactConfig.email}`, href: this.cvPublicContactConfig.emailHref }
        : null,
      this.resolvedGithubUrl ? { text: `${this.i18n.t("cv.site.link.github")}: ${this.resolvedGithubUrl}`, href: this.resolvedGithubUrl } : null,
      this.resolvedLinkedinUrl ? { text: `${this.i18n.t("cv.site.link.linkedin")}: ${this.resolvedLinkedinUrl}`, href: this.resolvedLinkedinUrl } : null,
      this.resolvedResearchGateUrl
        ? { text: `${this.i18n.t("cv.site.link.researchGate")}: ${this.resolvedResearchGateUrl}`, href: this.resolvedResearchGateUrl }
        : null,
      this.resolvedOrcidUrl ? { text: `${this.i18n.t("cv.site.link.orcid")}: ${this.resolvedOrcidUrl}`, href: this.resolvedOrcidUrl } : null,
      this.cvPublicContactConfig.halUrl ? { text: `HAL: ${this.cvPublicContactConfig.halUrl}`, href: this.cvPublicContactConfig.halUrl } : null,
      this.cvPublicContactConfig.thesesUrl
        ? { text: `theses.fr: ${this.cvPublicContactConfig.thesesUrl}`, href: this.cvPublicContactConfig.thesesUrl }
        : null
    ].filter((item): item is { text: string; href: string } => Boolean(item));
    sections.push({ title: this.i18n.t("cv.public.contact"), lines: contactLines });

    return {
      fileName: this.buildPdfFileName(),
      title: cv?.fullName || cv?.title || "Curriculum Vitae",
      subtitle: [cv?.headline].filter(Boolean).join(" - "),
      sections
    };
  }

  private normalizeUrl(url?: string): string {
    const value = (url || "").trim();
    if (!value) return "";
    if (/^https?:\/\//i.test(value)) return value;
    if (/^[A-Za-z0-9.-]+\.[A-Za-z]{2,}(\/.*)?$/i.test(value)) {
      return `https://${value}`;
    }
    return "";
  }

  private normalizeEmail(value?: string): string {
    const email = (value || "").trim();
    if (!email) return "";
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "";
  }

  private normalizeOrcidUrl(orcidId?: string): string {
    const value = (orcidId || "").trim();
    if (!value) return "";
    if (/^https?:\/\//i.test(value)) return value;
    if (/^\d{4}-\d{4}-\d{4}-[\dX]{3,4}$/i.test(value)) {
      return `https://orcid.org/${value}`;
    }
    return "";
  }

  private normalizeGithubUrl(value?: string): string {
    const raw = (value || "").trim();
    if (!raw) return "";
    const normalized = this.normalizeUrl(raw);
    if (normalized) return normalized;

    const username = raw.replace(/^@/, "");
    if (/^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/.test(username)) {
      return `https://github.com/${username}`;
    }
    return "";
  }

  private buildHalSearchUrl(rawQuery: string): string {
    const query = (rawQuery || "").trim();
    if (!query) return "";
    return `https://hal.science/search/index/?q=${encodeURIComponent(query)}`;
  }

  private resolveThesesUrl(): string {
    const firstThesisUrl = this.thesisData?.theses?.find((item) => this.normalizeUrl(item.url || ""))?.url;
    if (firstThesisUrl) {
      return this.normalizeUrl(firstThesisUrl);
    }
    const author = (this.thesisData?.author || "").trim();
    if (!author) return "";
    return `https://theses.fr/?q=${encodeURIComponent(author)}`;
  }

  private inferLogoKey(rawValue: string): CvPublicLogoKey | "" {
    const normalized = rawValue
      .normalize("NFKD")
      .replace(/[^a-zA-Z0-9]+/g, " ")
      .toLowerCase();

    if (normalized.includes("universite cote d azur") || normalized.includes("universite d azur")) return "uca";
    if (normalized.includes("observatoire cote d azur") || normalized.includes("oca")) return "oca";
    if (normalized.includes("cnrs")) return "cnrs";
    if (normalized.includes("r d") || normalized.includes("research and development") || normalized.includes("collaboration")) return "rnd";
    return "";
  }
}
