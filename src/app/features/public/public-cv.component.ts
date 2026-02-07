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
  CvThesisResponseDto
} from "../../core/api/api.service";
import { copyToClipboard } from "../../core/utils/clipboard.util";
import { I18nService } from "../../core/utils/i18n.service";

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

  feedback: string | null = null;
  publicationQuery = "";
  selectedPublicationType: "all" | "journal" | "conference" | "preprint" | "other" = "all";
  selectedPublicationYear = "all";
  pdfAvailable = false;
  pdfSizeLabel = "";
  private readonly fallbackPdfUrl = "/assets/cv/Guillaume-Boileau-CV.pdf";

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
        void this.updatePdfAvailability();
        this.loadExternalSources();
      },
      error: (err) => {
        this.error = err.message || this.i18n.t("cv.public.notFound");
        this.loading = false;
      }
    });
  }

  get pdfUrl(): string {
    return this.cv?.pdfUrl || this.fallbackPdfUrl;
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
    return this.resolveExternalLink("linkedinUrl");
  }

  get resolvedResearchGateUrl(): string {
    return this.resolveExternalLink("researchGateUrl");
  }

  get resolvedGithubUrl(): string {
    return this.resolveExternalLink("githubUrl");
  }

  get resolvedOrcidUrl(): string {
    return this.resolveExternalLink("orcidUrl");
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
      const yearLabel = this.extractYear(item.year) || "Unknown";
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
      const year = this.extractYear(item.year) || "Unknown";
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

    return Boolean(this.halLoading || this.halData?.enabled || this.publications.length);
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

  private loadGithubData(): void {
    this.githubLoading = true;
    this.api.getCvGithubData().subscribe({
      next: (response) => {
        this.githubData = response;
        this.githubLoading = false;
      },
      error: () => {
        this.githubData = null;
        this.githubLoading = false;
      }
    });
  }

  private loadHalData(): void {
    this.halLoading = true;
    this.api.getCvHalData().subscribe({
      next: (response) => {
        this.halData = response;
        this.halLoading = false;
      },
      error: () => {
        this.halData = null;
        this.halLoading = false;
      }
    });
  }

  private loadThesisData(): void {
    this.thesisLoading = true;
    this.api.getCvThesisData().subscribe({
      next: (response) => {
        this.thesisData = response;
        this.thesisLoading = false;
      },
      error: () => {
        this.thesisData = null;
        this.thesisLoading = false;
      }
    });
  }

  resolveExternalLink(
    key: "linkedinUrl" | "researchGateUrl" | "orcidUrl" | "githubUrl"
  ): string {
    const fromCv =
      key === "linkedinUrl"
        ? this.cv?.links?.linkedinUrl
        : key === "researchGateUrl"
          ? this.cv?.links?.researchGateUrl
          : key === "orcidUrl"
            ? this.cv?.links?.orcidUrl
            : "";

    const fromHal = this.halData?.links?.[key];
    const fromGithub = this.githubData?.links?.[key];
    const fromThesis = this.thesisData?.links?.[key];
    return (fromCv || fromHal || fromGithub || fromThesis || "").trim();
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

  private async updatePdfAvailability(): Promise<void> {
    this.pdfAvailable = false;
    this.pdfSizeLabel = "";
    const url = this.pdfUrl?.trim();
    if (!url) return;

    try {
      const response = await fetch(url, { method: "HEAD" });
      if (!response.ok) return;
      this.pdfAvailable = true;
      const size = Number(response.headers.get("content-length") || "0");
      this.pdfSizeLabel = size > 0 ? this.formatBytes(size) : "";
    } catch {
      this.pdfAvailable = false;
      this.pdfSizeLabel = "";
    }
  }

  private formatBytes(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes <= 0) return "";
    const units = ["B", "KB", "MB", "GB"];
    let value = bytes;
    let unit = 0;
    while (value >= 1024 && unit < units.length - 1) {
      value /= 1024;
      unit += 1;
    }
    const precision = value >= 10 || unit === 0 ? 0 : 1;
    return `${value.toFixed(precision)} ${units[unit]}`;
  }
}
