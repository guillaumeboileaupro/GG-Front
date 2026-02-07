import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { RouterLink } from "@angular/router";
import { CvGithubResponseDto, CvHalPublicationDto, CvHalResponseDto, CvThesisResponseDto, ApiService } from "../../core/api/api.service";
import { copyToClipboard } from "../../core/utils/clipboard.util";
import { I18nService } from "../../core/utils/i18n.service";
import { PUBLIC_CV_PROFILE } from "./public-cv-site.data";
import { PublicCvContactLinkDto, PublicCvTimelineEntryDto } from "personal-cloud-shared";

@Component({
  selector: "app-public-cv-site",
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: "./public-cv-site.component.html",
  styleUrls: ["./public-cv-site.component.css"]
})
export class PublicCvSiteComponent implements OnInit {
  profile = PUBLIC_CV_PROFILE;

  githubLoading = false;
  githubData: CvGithubResponseDto | null = null;

  publicationsLoading = false;
  publicationsError: string | null = null;
  halData: CvHalResponseDto | null = null;

  thesisLoading = false;
  thesisData: CvThesisResponseDto | null = null;

  feedback: string | null = null;
  publicationQuery = "";
  selectedPublicationType: "all" | "journal" | "conference" | "preprint" | "other" = "all";
  selectedPublicationYear = "all";
  pdfAvailable = false;
  pdfSizeLabel = "";

  constructor(private api: ApiService, public i18n: I18nService) {}

  ngOnInit(): void {
    void this.updatePdfAvailability();
    this.loadGithub();
    this.loadPublications();
    this.loadThesis();
  }

  get initials(): string {
    return this.profile.fullName
      .split(" ")
      .map((part) => part.trim()[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase();
  }

  get contactLinks(): PublicCvContactLinkDto[] {
    const links: PublicCvContactLinkDto[] = [];
    const email = this.profile.contacts.find((item) => item.href.toLowerCase().startsWith("mailto:"));
    if (email) links.push(email);

    const githubUrl = this.resolveExternalLink("githubUrl");
    const linkedinUrl = this.resolveExternalLink("linkedinUrl");
    const rgUrl = this.resolveExternalLink("researchGateUrl");
    const orcidUrl = this.resolveExternalLink("orcidUrl");

    if (githubUrl) links.push({ label: "GitHub", href: githubUrl, icon: "code" });
    if (linkedinUrl) links.push({ label: "LinkedIn", href: linkedinUrl, icon: "business_center" });
    if (rgUrl) links.push({ label: "ResearchGate", href: rgUrl, icon: "hub" });
    if (orcidUrl) links.push({ label: "ORCID", href: orcidUrl, icon: "badge" });

    return links;
  }

  get linkedInContact(): PublicCvContactLinkDto | undefined {
    return this.contactLinks.find((item) => item.label.toLowerCase().includes("linkedin"));
  }

  get researchGateContact(): PublicCvContactLinkDto | undefined {
    return this.contactLinks.find((item) => item.label.toLowerCase().includes("researchgate"));
  }

  get emailContact(): PublicCvContactLinkDto | undefined {
    return this.contactLinks.find((item) => item.href.toLowerCase().startsWith("mailto:"));
  }

  get githubSectionVisible(): boolean {
    return Boolean(this.githubData?.enabled && (this.githubData?.profile || this.githubData?.repositories?.length));
  }

  get thesisSectionVisible(): boolean {
    return Boolean(this.thesisData?.enabled && this.thesisData?.theses?.length);
  }

  get showPublicationsSection(): boolean {
    return Boolean(this.publicationsLoading || this.publications.length || this.halData?.enabled);
  }

  get publicationYears(): string[] {
    const years = new Set(
      this.publications
        .map((item) => this.extractYear(item.year))
        .filter((value): value is string => Boolean(value))
    );
    return [...years].sort((a, b) => b.localeCompare(a));
  }

  get publications(): CvHalPublicationDto[] {
    return this.halData?.publications || [];
  }

  get filteredPublications(): CvHalPublicationDto[] {
    const query = this.publicationQuery.trim().toLowerCase();
    return this.publications.filter((item) => {
      const type = this.normalizePublicationKind(item.type);
      const year = this.extractYear(item.year) || "Unknown";
      const typeOk = this.selectedPublicationType === "all" || type === this.selectedPublicationType;
      const yearOk = this.selectedPublicationYear === "all" || year === this.selectedPublicationYear;
      const queryOk =
        !query ||
        item.title.toLowerCase().includes(query) ||
        (item.journal || "").toLowerCase().includes(query) ||
        (item.doi || "").toLowerCase().includes(query);
      return typeOk && yearOk && queryOk;
    });
  }

  get groupedPublications(): Array<{ year: string; items: CvHalPublicationDto[] }> {
    const groups = new Map<string, CvHalPublicationDto[]>();
    for (const item of this.filteredPublications) {
      const year = this.extractYear(item.year) || "Unknown";
      const current = groups.get(year) || [];
      current.push(item);
      groups.set(year, current);
    }

    return [...groups.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([year, items]) => ({ year, items }));
  }

  trackByTimeline(_index: number, item: PublicCvTimelineEntryDto): string {
    return `${item.dateLabel}-${item.title}-${item.institution}`;
  }

  trackGithubRepo = (_: number, repo: { fullName: string; name: string }) => repo.fullName || repo.name;

  trackThesis = (_: number, thesis: { title: string; year?: string }) => `${thesis.title}-${thesis.year || ""}`;

  async copyLink(url: string): Promise<void> {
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

  publicationTypeLabel(kind: "all" | "journal" | "conference" | "preprint" | "other"): string {
    if (kind === "all") return this.i18n.t("cv.public.filter.all");
    return this.i18n.t(`cv.public.type.${kind}`);
  }

  setPublicationType(kind: "all" | "journal" | "conference" | "preprint" | "other"): void {
    this.selectedPublicationType = kind;
  }

  retryPublications(): void {
    this.loadPublications();
  }

  publicationKind(item: CvHalPublicationDto): "journal" | "conference" | "preprint" | "other" {
    return this.normalizePublicationKind(item.type);
  }

  resolveExternalLink(key: "linkedinUrl" | "researchGateUrl" | "orcidUrl" | "githubUrl"): string {
    const fromHal = this.halData?.links?.[key];
    const fromGithub = this.githubData?.links?.[key];
    const fromThesis = this.thesisData?.links?.[key];
    return (fromHal || fromGithub || fromThesis || "").trim();
  }

  private loadGithub(): void {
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

  private loadPublications(): void {
    this.publicationsLoading = true;
    this.publicationsError = null;
    this.api.getCvHalData().subscribe({
      next: (response) => {
        this.halData = response;
        this.publicationsLoading = false;
      },
      error: () => {
        this.halData = null;
        this.publicationsError = null;
        this.publicationsLoading = false;
      }
    });
  }

  private loadThesis(): void {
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

  private async updatePdfAvailability(): Promise<void> {
    this.pdfAvailable = false;
    this.pdfSizeLabel = "";
    const url = this.profile.pdfUrl?.trim();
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
