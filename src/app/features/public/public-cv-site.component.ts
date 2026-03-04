import { CommonModule } from "@angular/common";
import { AfterViewInit, Component, OnDestroy, OnInit } from "@angular/core";
import { RouterLink } from "@angular/router";
import { CvDto, PublicCvContactLinkDto } from "personal-cloud-shared";
import {
  ApiService,
  CvProfileDto,
  CvGithubResponseDto,
  CvHalPublicationDto,
  CvHalResponseDto,
  CvThesisResponseDto,
  PublicContactInfoDto
} from "../../core/api/api.service";
import { copyToClipboard } from "../../core/utils/clipboard.util";
import { I18nService } from "../../core/utils/i18n.service";
import { Subscription } from "rxjs";
import { CvPdfDocument, CvPdfSection, downloadCvPdfDocument } from "./cv-pdf.util";
import { getPublicCvProfileFallback, PublicCvProfileWithLogos, PublicCvTimelineEntryWithLogo } from "./public-cv-site.data";

type NavSectionId =
  | "section-header"
  | "section-education"
  | "section-experience"
  | "section-github"
  | "section-projects"
  | "section-publications"
  | "section-thesis"
  | "section-skills"
  | "section-activities"
  | "section-contact";

type CvPublicContactConfig = {
  email?: string;
  emailHref?: string;
  linkedinUrl?: string;
  researchGateUrl?: string;
  orcidUrl?: string;
  githubUrl?: string;
  halUrl?: string;
  thesesUrl?: string;
  wikidataUrl?: string;
  universityProfileUrl?: string;
  lisaThesisUrl?: string;
  nasaAdsUrl?: string;
  inspireHepUrl?: string;
  googleScholarUrl?: string;
  arxivUrl?: string;
};

type ProjectItem = {
  name: string;
  description?: string;
  language?: string;
  stars?: number;
  url?: string;
};

@Component({
  selector: "app-public-cv-site",
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: "./public-cv-site.component.html",
  styleUrls: ["./public-cv-site.component.css"]
})
export class PublicCvSiteComponent implements OnInit, AfterViewInit, OnDestroy {
  profile: PublicCvProfileWithLogos = getPublicCvProfileFallback("fr");
  helperProfile: CvProfileDto | null = null;
  latestCv: CvDto | null = null;
  activeSection: NavSectionId = "section-header";
  cvPublicContactConfig: CvPublicContactConfig = {};

  githubLoading = false;
  githubData: CvGithubResponseDto | null = null;

  publicationsLoading = false;
  publicationsError: string | null = null;
  halData: CvHalResponseDto | null = null;

  thesisLoading = false;
  thesisData: CvThesisResponseDto | null = null;

  contactInfo: PublicContactInfoDto | null = null;

  feedback: string | null = null;
  publicationQuery = "";
  selectedPublicationType: "all" | "journal" | "conference" | "preprint" | "other" = "all";
  selectedPublicationYear = "all";

  private readonly sectionIds: NavSectionId[] = [
    "section-header",
    "section-education",
    "section-experience",
    "section-github",
    "section-projects",
    "section-publications",
    "section-thesis",
    "section-skills",
    "section-activities",
    "section-contact"
  ];
  private sectionObserver?: IntersectionObserver;
  private sectionRatios = new Map<NavSectionId, number>();
  private localeSubscription?: Subscription;

  constructor(private api: ApiService, public i18n: I18nService) {}

  ngOnInit(): void {
    this.profile = getPublicCvProfileFallback(this.i18n.getLocale());
    this.localeSubscription = this.i18n.locale$.subscribe((locale) => {
      if (this.helperProfile) {
        return;
      }
      this.profile = getPublicCvProfileFallback(locale);
      this.updateCvPublicContactConfig();
      this.refreshSectionObserver();
    });
    this.loadPublicHelperProfile();
    this.loadLatestPublicCv();
    this.updateCvPublicContactConfig();
    this.loadPublicContact();
    this.loadGithub();
    this.loadPublications();
    this.loadThesis();
  }

  ngAfterViewInit(): void {
    this.setupSectionObserver();
    this.scrollToHashSection();
  }

  ngOnDestroy(): void {
    this.localeSubscription?.unsubscribe();
    this.sectionObserver?.disconnect();
    this.sectionRatios.clear();
  }

  get contactLinks(): PublicCvContactLinkDto[] {
    const links: PublicCvContactLinkDto[] = [];
    const seen = new Set<string>();

    const pushLink = (label: string, href?: string, icon?: string) => {
      const normalizedHref = (href || "").trim();
      if (!label || !normalizedHref) return;
      const key = normalizedHref.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      links.push({ label, href: normalizedHref, icon });
    };

    const pushRawLink = (link?: PublicCvContactLinkDto) => {
      if (!link?.label) return;
      const href = link.href?.trim();
      if (!href) return;
      const key = href.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      links.push({ ...link, href });
    };

    const cfg = this.cvPublicContactConfig;
    pushLink(cfg.email || this.i18n.t("cv.site.link.email"), cfg.emailHref, "mail");
    pushLink(this.i18n.t("cv.site.link.github"), cfg.githubUrl, "code");
    pushLink(this.i18n.t("cv.site.link.linkedin"), cfg.linkedinUrl, "business_center");
    pushLink(this.i18n.t("cv.site.link.researchGate"), cfg.researchGateUrl, "hub");
    pushLink(this.i18n.t("cv.site.link.orcid"), cfg.orcidUrl, "badge");
    pushLink(this.i18n.t("cv.site.link.hal"), cfg.halUrl, "science");
    pushLink(this.i18n.t("cv.site.link.theses"), cfg.thesesUrl, "school");
    pushLink("Wikidata", cfg.wikidataUrl, "public");
    pushLink("Universite Cote d'Azur", cfg.universityProfileUrl, "school");
    pushLink("LISA Mission", cfg.lisaThesisUrl, "satellite_alt");
    pushLink("NASA ADS", cfg.nasaAdsUrl, "science");
    pushLink("InspireHEP", cfg.inspireHepUrl, "science");
    pushLink("Google Scholar", cfg.googleScholarUrl, "article");
    pushLink("arXiv", cfg.arxivUrl, "article");

    for (const link of this.profile.contacts) {
      pushRawLink(link);
    }

    return links;
  }

  get linkedInContact(): PublicCvContactLinkDto | undefined {
    return this.contactLinks.find((item) => item.label.toLowerCase().includes("linkedin"));
  }

  get researchGateContact(): PublicCvContactLinkDto | undefined {
    return this.contactLinks.find((item) => item.label.toLowerCase().includes("researchgate"));
  }

  get githubContact(): PublicCvContactLinkDto | undefined {
    return this.contactLinks.find((item) => item.label.toLowerCase().includes("github"));
  }

  get orcidContact(): PublicCvContactLinkDto | undefined {
    return this.contactLinks.find((item) => item.label.toLowerCase().includes("orcid"));
  }

  get githubSectionVisible(): boolean {
    return Boolean(this.githubLoading || this.githubData?.enabled || this.githubData?.profile);
  }

  get showProjectsSection(): boolean {
    return true;
  }

  get showPublicationsSection(): boolean {
    return true;
  }

  get showThesisSection(): boolean {
    return true;
  }

  get projects(): ProjectItem[] {
    const helperProjects = (this.helperProfile?.projects || []).map((project) => ({
      name: project.name,
      description: project.description || undefined,
      language: project.technologies?.[0] || undefined,
      stars: undefined,
      url: project.url || undefined
    }));

    const repos = (this.githubData?.repositories || [])
      .map((repo) => ({
        name: repo.name,
        description: repo.description || undefined,
        language: repo.language || undefined,
        stars: repo.stars,
        url: repo.htmlUrl || undefined
      }))
      .slice(0, 12);

    const all = [...helperProjects, ...repos];
    const dedupe = new Map<string, ProjectItem>();
    for (const item of all) {
      const key = `${item.name}|${item.url || ""}`.toLowerCase();
      if (!dedupe.has(key)) {
        dedupe.set(key, item);
      }
    }
    return [...dedupe.values()].slice(0, 12);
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
    const helperPublications = (this.helperProfile?.publications || []).map((item) => ({
      title: item.title,
      year: item.year,
      journal: item.venue,
      doi: item.doi,
      authors: item.authors || [],
      url: item.url,
      type: "manual"
    }));
    const halPublications = this.halData?.publications || [];
    const merged = new Map<string, CvHalPublicationDto>();
    for (const item of [...helperPublications, ...halPublications]) {
      const key = `${item.title}|${item.year || ""}|${item.doi || ""}`.toLowerCase();
      if (!merged.has(key)) {
        merged.set(key, item);
      }
    }
    return [...merged.values()];
  }

  get filteredPublications(): CvHalPublicationDto[] {
    const query = this.publicationQuery.trim().toLowerCase();
    return this.publications.filter((item) => {
      const type = this.normalizePublicationKind(item.type);
      const year = this.extractYear(item.year) || this.i18n.t("cv.site.unknownYear");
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
      const year = this.extractYear(item.year) || this.i18n.t("cv.site.unknownYear");
      const current = groups.get(year) || [];
      current.push(item);
      groups.set(year, current);
    }

    return [...groups.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([year, items]) => ({ year, items }));
  }

  trackByTimeline(_index: number, item: PublicCvTimelineEntryWithLogo): string {
    return `${item.dateLabel}-${item.title}-${item.institution}`;
  }

  trackGithubRepo = (_: number, repo: { fullName: string; name: string }) => repo.fullName || repo.name;

  trackThesis = (_: number, thesis: { title: string; year?: string }) => `${thesis.title}-${thesis.year || ""}`;

  trackProject = (_: number, item: ProjectItem) => `${item.name}-${item.url || ""}`;

  onNavClick(event: Event, sectionId: NavSectionId): void {
    event.preventDefault();
    this.scrollToSection(sectionId);
  }

  isSectionActive(sectionId: NavSectionId): boolean {
    return this.activeSection === sectionId;
  }

  isExternalLink(href?: string): boolean {
    return /^https?:\/\//i.test((href || "").trim());
  }

  resolveTimelineLogoUrl(item: PublicCvTimelineEntryWithLogo): string {
    const logoUrl = (item.logoUrl || "").trim();
    if (logoUrl) return logoUrl;
    return "";
  }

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

  async downloadPdf(event: Event): Promise<void> {
    event.preventDefault();
    downloadCvPdfDocument(this.buildPdfDocument());
  }

  onContactAction(): void {
    this.scrollToSection("section-contact");
    const emailHref = this.cvPublicContactConfig.emailHref;
    if (!emailHref) return;
    if (typeof window !== "undefined") {
      window.location.href = emailHref;
    }
  }

  private scrollToSection(sectionId: NavSectionId, behavior: ScrollBehavior = "smooth"): void {
    if (typeof document === "undefined") return;
    const target = document.getElementById(sectionId);
    if (!target) return;
    this.activeSection = sectionId;
    target.scrollIntoView({ behavior, block: "start" });
    if (typeof history !== "undefined" && history.replaceState) {
      history.replaceState(null, "", `#${sectionId}`);
    }
  }

  private setupSectionObserver(): void {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    if (!("IntersectionObserver" in window)) return;

    this.sectionObserver?.disconnect();
    this.sectionRatios.clear();

    this.sectionObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = entry.target.id as NavSectionId;
          if (!this.sectionIds.includes(id)) continue;
          this.sectionRatios.set(id, entry.isIntersecting ? entry.intersectionRatio : 0);
        }

        const nextActive = this.findMostVisibleSection();
        if (nextActive) this.activeSection = nextActive;
      },
      {
        root: null,
        rootMargin: "-22% 0px -58% 0px",
        threshold: [0, 0.1, 0.2, 0.4, 0.6, 0.8]
      }
    );

    for (const sectionId of this.sectionIds) {
      const section = document.getElementById(sectionId);
      if (section) this.sectionObserver.observe(section);
    }
  }

  private findMostVisibleSection(): NavSectionId | null {
    let best: NavSectionId | null = null;
    let ratio = 0;
    for (const sectionId of this.sectionIds) {
      const current = this.sectionRatios.get(sectionId) || 0;
      if (current > ratio) {
        ratio = current;
        best = sectionId;
      }
    }
    return best;
  }

  private scrollToHashSection(): void {
    if (typeof window === "undefined") return;
    const hash = window.location.hash.replace(/^#/, "");
    if (!hash) return;
    if (!this.sectionIds.includes(hash as NavSectionId)) return;
    this.scrollToSection(hash as NavSectionId, "auto");
  }

  private loadPublicHelperProfile(): void {
    this.api.getPublicCvProfileJson().subscribe({
      next: (response) => {
        if (!response?.configured || !response.profile) {
          return;
        }
        this.helperProfile = response.profile;
        this.profile = this.mapHelperProfileToSiteProfile(response.profile);
        this.applyLatestCvOverlay();
        this.updateCvPublicContactConfig();
        this.refreshSectionObserver();
      },
      error: () => {
        this.helperProfile = null;
      }
    });
  }

  private loadLatestPublicCv(): void {
    this.api.getLatestPublicCv().subscribe({
      next: (cv) => {
        this.latestCv = cv;
        this.applyLatestCvOverlay();
        this.updateCvPublicContactConfig();
        this.refreshSectionObserver();
      },
      error: () => {
        this.latestCv = null;
      }
    });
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

  private loadGithub(): void {
    this.githubLoading = true;
    this.api.getCvGithubData().subscribe({
      next: (response) => {
        this.githubData = response;
        const githubAvatar = (response.profile?.avatarUrl || "").trim();
        if (githubAvatar && !this.profile.profileImageUrl) {
          this.profile = { ...this.profile, profileImageUrl: githubAvatar };
        }
        this.githubLoading = false;
        this.updateCvPublicContactConfig();
        this.refreshSectionObserver();
      },
      error: () => {
        this.githubData = null;
        this.githubLoading = false;
        this.updateCvPublicContactConfig();
        this.refreshSectionObserver();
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
        this.updateCvPublicContactConfig();
        this.refreshSectionObserver();
      },
      error: () => {
        this.halData = null;
        this.publicationsError = null;
        this.publicationsLoading = false;
        this.updateCvPublicContactConfig();
        this.refreshSectionObserver();
      }
    });
  }

  private loadThesis(): void {
    this.thesisLoading = true;
    this.api.getCvThesisData().subscribe({
      next: (response) => {
        this.thesisData = response;
        this.thesisLoading = false;
        this.updateCvPublicContactConfig();
        this.refreshSectionObserver();
      },
      error: () => {
        this.thesisData = null;
        this.thesisLoading = false;
        this.updateCvPublicContactConfig();
        this.refreshSectionObserver();
      }
    });
  }

  private refreshSectionObserver(): void {
    if (typeof window === "undefined") return;
    setTimeout(() => {
      this.setupSectionObserver();
    }, 0);
  }

  private updateCvPublicContactConfig(): void {
    const helperLinks = this.helperProfile?.identity?.links || {};
    const helperContactEmail = this.helperProfile?.contact?.publicEmail || this.helperProfile?.identity?.email || "";
    const cv = this.contactInfo?.cv;
    const liveCvLinks = (this.latestCv?.links || {}) as Record<string, string | undefined>;
    const email = this.normalizeEmail(
      helperContactEmail || liveCvLinks["email"] || cv?.email || this.contactInfo?.email || ""
    );
    const linkedinUrl = this.normalizeUrl(
      liveCvLinks["linkedinUrl"] ||
      cv?.linkedinUrl ||
        this.contactInfo?.linkedin ||
        this.halData?.links?.linkedinUrl ||
        this.githubData?.links?.linkedinUrl ||
        this.thesisData?.links?.linkedinUrl ||
        helperLinks.linkedin ||
        ""
    );
    const researchGateUrl = this.normalizeUrl(
      liveCvLinks["researchGateUrl"] ||
      cv?.researchGateUrl ||
        this.contactInfo?.researchGate ||
        this.halData?.links?.researchGateUrl ||
        this.githubData?.links?.researchGateUrl ||
        this.thesisData?.links?.researchGateUrl ||
        helperLinks.researchgate ||
        ""
    );
    const orcidUrl = this.normalizeOrcidUrl(
      liveCvLinks["orcidUrl"] ||
      liveCvLinks["orcidId"] ||
      cv?.orcidUrl ||
        cv?.orcidId ||
        this.contactInfo?.orcidUrl ||
        this.contactInfo?.orcidId ||
        this.halData?.links?.orcidUrl ||
        this.githubData?.links?.orcidUrl ||
        this.thesisData?.links?.orcidUrl ||
        helperLinks.orcid ||
        ""
    );
    const githubUrl = this.normalizeGithubUrl(
      liveCvLinks["githubUrl"] ||
      cv?.githubUrl ||
        this.contactInfo?.github ||
        this.halData?.links?.githubUrl ||
        this.githubData?.links?.githubUrl ||
        this.thesisData?.links?.githubUrl ||
        helperLinks.github ||
        ""
    );
    const halUrl = this.normalizeUrl(
      this.halData?.links?.halUrl ||
      this.githubData?.links?.halUrl ||
      this.thesisData?.links?.halUrl ||
      ""
    );
    const thesesUrl = this.normalizeUrl(
      this.thesisData?.links?.thesesUrl ||
      this.halData?.links?.thesesUrl ||
      this.githubData?.links?.thesesUrl ||
      ""
    );
    const wikidataUrl = this.normalizeUrl(
      this.halData?.links?.wikidataUrl ||
      this.githubData?.links?.wikidataUrl ||
      this.thesisData?.links?.wikidataUrl ||
      ""
    );
    const universityProfileUrl = this.normalizeUrl(
      this.halData?.links?.universityProfileUrl ||
      this.githubData?.links?.universityProfileUrl ||
      this.thesisData?.links?.universityProfileUrl ||
      ""
    );
    const lisaThesisUrl = this.normalizeUrl(
      this.halData?.links?.lisaThesisUrl ||
      this.githubData?.links?.lisaThesisUrl ||
      this.thesisData?.links?.lisaThesisUrl ||
      ""
    );
    const nasaAdsUrl = this.normalizeUrl(
      this.halData?.links?.nasaAdsUrl ||
      this.githubData?.links?.nasaAdsUrl ||
      this.thesisData?.links?.nasaAdsUrl ||
      ""
    );
    const inspireHepUrl = this.normalizeUrl(
      this.halData?.links?.inspireHepUrl ||
      this.githubData?.links?.inspireHepUrl ||
      this.thesisData?.links?.inspireHepUrl ||
      ""
    );
    const googleScholarUrl = this.normalizeUrl(
      this.halData?.links?.googleScholarUrl ||
      this.githubData?.links?.googleScholarUrl ||
      this.thesisData?.links?.googleScholarUrl ||
      ""
    );
    const arxivUrl = this.normalizeUrl(
      this.halData?.links?.arxivUrl ||
      this.githubData?.links?.arxivUrl ||
      this.thesisData?.links?.arxivUrl ||
      ""
    );

    this.cvPublicContactConfig = {
      email: email || undefined,
      emailHref: email ? `mailto:${email}` : undefined,
      linkedinUrl: linkedinUrl || undefined,
      researchGateUrl: researchGateUrl || undefined,
      orcidUrl: orcidUrl || undefined,
      githubUrl: githubUrl || undefined,
      halUrl: halUrl || undefined,
      thesesUrl: thesesUrl || undefined,
      wikidataUrl: wikidataUrl || undefined,
      universityProfileUrl: universityProfileUrl || undefined,
      lisaThesisUrl: lisaThesisUrl || undefined,
      nasaAdsUrl: nasaAdsUrl || undefined,
      inspireHepUrl: inspireHepUrl || undefined,
      googleScholarUrl: googleScholarUrl || undefined,
      arxivUrl: arxivUrl || undefined
    };
  }

  private applyLatestCvOverlay(): void {
    if (!this.latestCv) return;
    const cv = this.latestCv;
    const professionalTitle = (cv.headline || "").trim();
    const location =
      cv && typeof cv === "object" && "location" in cv
        ? String((cv as { location?: string }).location || "").trim()
        : "";
    const subtitle = (location || cv.affiliation || "").trim();
    const profileImageUrl = (cv.profileImageUrl || "").trim();

    const education = (cv.education || []).map((item) => ({
      dateLabel: (item.year || "").trim() || "—",
      title: (item.degree || "").trim() || this.i18n.t("cv.public.education"),
      institution: (item.institution || "").trim() || "—",
      location: undefined,
      summary: undefined,
      logoKey: undefined
    }));

    const experience = (cv.experiences || []).map((item) => {
      const start = (item.startDate || "").trim();
      const end = (item.endDate || "").trim();
      const dateLabel = start || end ? `${start || "?"}${end ? ` - ${end}` : ` - ${this.i18n.t("cv.site.present")}`}` : "—";
      return {
        dateLabel,
        title: (item.title || "").trim() || this.i18n.t("cv.public.experience"),
        institution: (item.organization || item.company || "").trim() || "—",
        location: undefined,
        summary: (item.description || "").trim() || undefined,
        bullets: [],
        logoKey: undefined
      };
    });

    const skillItems = (cv.skills || []).map((item) => (item.name || "").trim()).filter(Boolean);
    const skillGroups = skillItems.length
      ? [{ title: this.i18n.t("cv.public.skills"), items: skillItems }]
      : this.profile.skillGroups;

    this.profile = {
      ...this.profile,
      fullName: (cv.fullName || cv.title || "").trim() || this.profile.fullName,
      professionalTitle: professionalTitle || this.profile.professionalTitle,
      subtitle: subtitle || this.profile.subtitle,
      profileImageUrl: profileImageUrl || this.profile.profileImageUrl,
      education: education.length ? education : this.profile.education,
      experience: experience.length ? experience : this.profile.experience,
      skillGroups
    };
  }

  private mapHelperProfileToSiteProfile(profile: CvProfileDto): PublicCvProfileWithLogos {
    const fallbackProfile = getPublicCvProfileFallback(this.i18n.getLocale());
    const toDateLabel = (start?: string, end?: string | null): string => {
      const left = (start || "").trim();
      const right = (end || "").trim();
      if (!left && !right) return "—";
      if (!left) return right;
      if (!right) return `${left} - ${this.i18n.t("cv.site.present")}`;
      return `${left} - ${right}`;
    };

    const education = (profile.education || []).map((item) => ({
      dateLabel: toDateLabel(item.startDate, item.endDate),
      title: item.degree,
      institution: item.school,
      location: item.location || undefined,
      summary: item.description || undefined,
      logoKey: undefined
    }));

    const experience = (profile.experience || []).map((item) => ({
      dateLabel: toDateLabel(item.startDate, item.endDate),
      title: item.role,
      institution: item.company,
      location: item.location || undefined,
      summary: item.description || undefined,
      bullets: item.bullets || [],
      logoKey: undefined
    }));

    const skillGroups = [
      { title: this.i18n.t("cv.helper.field.languages"), items: profile.skills?.languages || [] },
      { title: this.i18n.t("cv.helper.field.programming"), items: profile.skills?.programming || [] },
      { title: this.i18n.t("cv.helper.field.tools"), items: profile.skills?.tools || [] }
    ].filter((group) => group.items.length);

    const activities = (profile.interests || []).map((interest) => ({ title: interest }));
    const profileImageUrl = (profile.identity.photoUrl || "").trim();

    return {
      ...fallbackProfile,
      fullName: profile.identity.fullName || fallbackProfile.fullName,
      professionalTitle: profile.identity.title || fallbackProfile.professionalTitle,
      subtitle: profile.identity.location || fallbackProfile.subtitle,
      profileImageUrl: profileImageUrl || fallbackProfile.profileImageUrl,
      contacts: [],
      education: education.length ? education : fallbackProfile.education,
      experience: experience.length ? experience : fallbackProfile.experience,
      skillGroups: skillGroups.length ? skillGroups : fallbackProfile.skillGroups,
      activities: activities.length ? activities : fallbackProfile.activities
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

  private normalizeOrcidUrl(orcidId?: string): string {
    const value = (orcidId || "").trim();
    if (!value) return "";
    if (/^https?:\/\//i.test(value)) return value;
    if (/^\d{4}-\d{4}-\d{4}-[\dX]{3,4}$/i.test(value)) {
      return `https://orcid.org/${value}`;
    }
    return "";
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

  private buildPdfFileName(): string {
    const name = (this.profile.fullName || "cv").trim().replace(/\s+/g, "-");
    return `${name}-CV.pdf`;
  }

  private buildPdfDocument(): CvPdfDocument {
    const sections: CvPdfSection[] = [];

    const contactLines = this.contactLinks.map((item) => ({
      text: `${item.label}: ${item.href}`,
      href: item.href
    }));
    if (contactLines.length) {
      sections.push({
        title: this.i18n.t("cv.public.contact"),
        lines: contactLines
      });
    }

    const educationLines = this.profile.education.flatMap((item) => {
      const lines: Array<string> = [`${item.dateLabel} - ${item.title} (${item.institution})`];
      if (item.location) lines.push(item.location);
      if (item.summary) lines.push(item.summary);
      return lines;
    });
    sections.push({ title: this.i18n.t("cv.public.education"), lines: educationLines });

    const experienceLines = this.profile.experience.flatMap((item) => {
      const lines: Array<string> = [`${item.dateLabel} - ${item.title} (${item.institution})`];
      if (item.location) lines.push(item.location);
      if (item.summary) lines.push(item.summary);
      for (const bullet of item.bullets || []) {
        lines.push(`- ${bullet}`);
      }
      return lines;
    });
    sections.push({ title: this.i18n.t("cv.public.experience"), lines: experienceLines });

    const projectLines = this.projects.map((item) => ({
      text: `${item.name}${item.language ? ` - ${item.language}` : ""}${item.stars ? ` (${item.stars} ${this.i18n.t("cv.site.stars")})` : ""}`,
      href: item.url
    }));
    sections.push({ title: this.i18n.t("cv.public.projects"), lines: projectLines });

    const publicationsLines = this.publications.map((item) => {
      const details = [item.journal, item.year].filter(Boolean).join(", ");
      const href = item.doi ? `https://doi.org/${item.doi}` : item.url;
      return {
        text: `${item.title}${details ? ` - ${details}` : ""}${item.doi ? ` DOI: ${item.doi}` : ""}`,
        href
      };
    });
    sections.push({ title: this.i18n.t("cv.public.publications"), lines: publicationsLines });

    const thesisLines = (this.thesisData?.theses || []).map((item) => {
      const details = [item.year, item.institution].filter(Boolean).join(", ");
      return {
        text: `${item.title}${details ? ` - ${details}` : ""}`,
        href: item.url
      };
    });
    sections.push({ title: this.i18n.t("cv.public.thesis"), lines: thesisLines });

    const skillLines = this.profile.skillGroups.flatMap((group) => [`${group.title}: ${group.items.join(", ")}`]);
    sections.push({ title: this.i18n.t("cv.public.skills"), lines: skillLines });

    const activityLines = this.profile.activities.map((item) =>
      item.details ? `${item.title} - ${item.details}` : item.title
    );
    sections.push({ title: this.i18n.t("cv.site.activities"), lines: activityLines });

    return {
      fileName: this.buildPdfFileName(),
      title: this.profile.fullName,
      subtitle: [this.profile.professionalTitle, this.profile.subtitle].filter(Boolean).join(" - "),
      sections
    };
  }

  private buildHalSearchUrl(rawQuery: string): string {
    const query = (rawQuery || "").trim();
    if (!query) return "";
    return `https://hal.science/search/index/?q=${encodeURIComponent(query)}`;
  }

}
