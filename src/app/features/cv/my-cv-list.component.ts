import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule } from "@angular/forms";
import { CvDto, OrcidPublicWorkDto, UpdateCvRequestDto } from "personal-cloud-shared";
import { ApiService } from "../../core/api/api.service";
import { copyToClipboard } from "../../core/utils/clipboard.util";
import { I18nService } from "../../core/utils/i18n.service";

@Component({
  selector: "app-my-cv-list",
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: "./my-cv-list.component.html",
  styleUrls: ["./my-cv-list.component.css"]
})
export class MyCvListComponent implements OnInit {
  loading = true;
  saving = false;
  error: string | null = null;
  status: string | null = null;
  cvPdfUrl = "/assets/cv/Guillaume-Boileau-CV.pdf";
  cvPdfAvailable = false;
  cvPdfSizeLabel = "";
  orcidWorksLoading = false;
  orcidWorksError: string | null = null;
  orcidWorks: OrcidPublicWorkDto[] = [];
  publicationQuery = "";
  selectedPublicationType: "all" | "journal" | "conference" | "preprint" | "other" = "all";
  selectedPublicationYear = "all";

  form = this.fb.group({
    slug: [""],
    isPublic: [false],
    fullName: [""],
    headline: [""],
    affiliation: [""],
    bio: [""],
    language: ["en"],
    links: this.fb.group({
      orcidId: [""],
      linkedinUrl: [""],
      researchGateUrl: [""],
      email: [""]
    }),
    sourceSettings: this.fb.group({
      orcid: [true],
      linkedin: [false],
      researchgate: [false]
    }),
    sectionsVisibility: this.fb.group({
      about: [true],
      experience: [true],
      publications: [true],
      education: [true],
      skills: [true],
      contact: [false]
    }),
    experiences: this.fb.array<FormGroup>([]),
    education: this.fb.array<FormGroup>([]),
    publications: this.fb.array<FormGroup>([]),
    skills: this.fb.array<FormGroup>([])
  });

  constructor(private fb: FormBuilder, private api: ApiService, public i18n: I18nService) {}

  ngOnInit(): void {
    this.load();
  }

  get experiencesArray() {
    return this.form.get("experiences") as FormArray<FormGroup>;
  }

  get educationArray() {
    return this.form.get("education") as FormArray<FormGroup>;
  }

  get publicationsArray() {
    return this.form.get("publications") as FormArray<FormGroup>;
  }

  get skillsArray() {
    return this.form.get("skills") as FormArray<FormGroup>;
  }

  get publicUrl() {
    const slug = (this.form.get("slug")?.value || "").trim();
    return slug ? `${window.location.origin}/u/${slug}` : "";
  }

  get publicAltUrl() {
    const slug = (this.form.get("slug")?.value || "").trim();
    return slug ? `${window.location.origin}/cv/${slug}` : "";
  }

  get profileName(): string {
    return (this.form.get("fullName")?.value || "").trim() || this.i18n.t("cv.title");
  }

  get profileHeadline(): string {
    return (this.form.get("headline")?.value || "").trim();
  }

  get profileAffiliation(): string {
    return (this.form.get("affiliation")?.value || "").trim();
  }

  get profileEmail(): string {
    return (this.form.get("links.email")?.value || "").trim();
  }

  get initials(): string {
    return this.profileName
      .split(" ")
      .map((part) => part.trim()[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase();
  }

  get publicationYears(): string[] {
    const years = new Set(
      this.orcidWorks
        .map((item) => this.extractYear(item.year))
        .filter((value): value is string => Boolean(value))
    );
    return [...years].sort((a, b) => b.localeCompare(a));
  }

  get filteredOrcidWorks(): Array<OrcidPublicWorkDto & { kind: "journal" | "conference" | "preprint" | "other" }> {
    const query = this.publicationQuery.trim().toLowerCase();
    return this.orcidWorks
      .map((item) => ({ ...item, kind: this.normalizePublicationKind(item.type) }))
      .filter((item) => {
        const year = this.extractYear(item.year) || "Unknown";
        const typeOk = this.selectedPublicationType === "all" || item.kind === this.selectedPublicationType;
        const yearOk = this.selectedPublicationYear === "all" || year === this.selectedPublicationYear;
        const queryOk =
          !query ||
          item.title.toLowerCase().includes(query) ||
          (item.journal || "").toLowerCase().includes(query) ||
          (item.doi || "").toLowerCase().includes(query);
        return typeOk && yearOk && queryOk;
      });
  }

  get groupedOrcidWorks(): Array<{ year: string; items: Array<OrcidPublicWorkDto & { kind: "journal" | "conference" | "preprint" | "other" }> }> {
    const groups = new Map<string, Array<OrcidPublicWorkDto & { kind: "journal" | "conference" | "preprint" | "other" }>>();
    for (const item of this.filteredOrcidWorks) {
      const year = this.extractYear(item.year) || "Unknown";
      const current = groups.get(year) || [];
      current.push(item);
      groups.set(year, current);
    }

    return [...groups.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([year, items]) => ({ year, items }));
  }

  load() {
    this.loading = true;
    this.error = null;
    this.api.getCvMe().subscribe({
      next: (cv) => {
        this.applyCv(cv);
        this.loadOrcidWorks();
        this.loading = false;
      },
      error: (err) => {
        this.error = err.message || this.i18n.t("cv.error.loadFailed");
        this.loading = false;
      }
    });
  }

  save() {
    this.saving = true;
    this.error = null;
    this.status = null;
    const payload = this.toPayload();
    this.api.updateCvMe(payload).subscribe({
      next: (cv) => {
        this.applyCv(cv);
        this.loadOrcidWorks();
        this.saving = false;
        this.status = this.i18n.t("cv.private.saved");
      },
      error: (err) => {
        this.error = err.message || this.i18n.t("cv.error.saveFailed");
        this.saving = false;
      }
    });
  }

  refresh() {
    this.error = null;
    this.status = null;
    this.api.refreshCv().subscribe({
      next: (cv) => {
        this.applyCv(cv);
        this.loadOrcidWorks();
        this.status = this.i18n.t("cv.private.refreshed");
      },
      error: (err) => {
        this.error = err.message || this.i18n.t("cv.private.refreshFailed");
      }
    });
  }

  importOrcid() {
    this.error = null;
    const orcidId = (this.form.get("links.orcidId")?.value || "").trim();
    this.api.importCvOrcid({ orcidId }).subscribe({
      next: (cv) => {
        this.applyCv(cv);
        this.loadOrcidWorks();
        this.status = this.i18n.t("cv.private.orcidImported");
      },
      error: (err) => {
        this.error = err.message || this.i18n.t("cv.private.orcidImportFailed");
      }
    });
  }

  importLinkedin() {
    this.error = null;
    const linkedinUrl = (this.form.get("links.linkedinUrl")?.value || "").trim();
    if (!linkedinUrl) {
      this.error = this.i18n.t("cv.private.linkedinUrlRequired");
      return;
    }

    this.api
      .importCvLinkedin({
        linkedinUrl,
        headline: (this.form.get("headline")?.value || "").trim(),
        affiliation: (this.form.get("affiliation")?.value || "").trim(),
        experiences: this.collectExperiences(),
        education: this.collectEducation(),
        skills: this.collectSkills()
      })
      .subscribe({
        next: (cv) => {
          this.applyCv(cv);
          this.loadOrcidWorks();
          this.status = this.i18n.t("cv.private.linkedinImported");
        },
        error: (err) => {
          this.error = err.message || this.i18n.t("cv.private.linkedinImportFailed");
        }
      });
  }

  importResearchGate() {
    this.error = null;
    const researchGateUrl = (this.form.get("links.researchGateUrl")?.value || "").trim();
    if (!researchGateUrl) {
      this.error = this.i18n.t("cv.private.rgUrlRequired");
      return;
    }

    this.api
      .importCvResearchGate({
        researchGateUrl,
        publications: this.collectPublications()
      })
      .subscribe({
        next: (cv) => {
          this.applyCv(cv);
          this.loadOrcidWorks();
          this.status = this.i18n.t("cv.private.rgImported");
        },
        error: (err) => {
          this.error = err.message || this.i18n.t("cv.private.rgImportFailed");
        }
      });
  }

  addExperience() {
    this.experiencesArray.push(this.createExperienceGroup());
  }

  removeExperience(index: number) {
    this.experiencesArray.removeAt(index);
  }

  addEducation() {
    this.educationArray.push(this.createEducationGroup());
  }

  removeEducation(index: number) {
    this.educationArray.removeAt(index);
  }

  addPublication() {
    this.publicationsArray.push(this.createPublicationGroup());
  }

  removePublication(index: number) {
    this.publicationsArray.removeAt(index);
  }

  addSkill() {
    this.skillsArray.push(this.createSkillGroup());
  }

  removeSkill(index: number) {
    this.skillsArray.removeAt(index);
  }

  private createExperienceGroup(item?: {
    title?: string;
    organization?: string;
    startDate?: string;
    endDate?: string;
    description?: string;
  }) {
    return this.fb.group({
      title: [item?.title || ""],
      organization: [item?.organization || ""],
      startDate: [item?.startDate || ""],
      endDate: [item?.endDate || ""],
      description: [item?.description || ""]
    });
  }

  private createEducationGroup(item?: {
    degree?: string;
    institution?: string;
    year?: string;
  }) {
    return this.fb.group({
      degree: [item?.degree || ""],
      institution: [item?.institution || ""],
      year: [item?.year || ""]
    });
  }

  private createPublicationGroup(item?: {
    title?: string;
    venue?: string;
    year?: string;
    doi?: string;
    url?: string;
  }) {
    return this.fb.group({
      title: [item?.title || ""],
      venue: [item?.venue || ""],
      year: [item?.year || ""],
      doi: [item?.doi || ""],
      url: [item?.url || ""]
    });
  }

  private createSkillGroup(item?: { name?: string; level?: string }) {
    return this.fb.group({
      name: [item?.name || ""],
      level: [item?.level || ""]
    });
  }

  private applyCv(cv: CvDto) {
    this.cvPdfUrl = cv.pdfUrl || this.cvPdfUrl;
    void this.updatePdfAvailability();
    this.form.patchValue({
      slug: cv.slug || "",
      isPublic: cv.isPublic,
      fullName: cv.fullName || cv.title || "",
      headline: cv.headline || "",
      affiliation: cv.affiliation || "",
      bio: cv.bio || cv.summary || "",
      language: cv.language || "en",
      links: {
        orcidId: cv.links?.orcidId || "",
        linkedinUrl: cv.links?.linkedinUrl || "",
        researchGateUrl: cv.links?.researchGateUrl || "",
        email: cv.links?.email || ""
      },
      sourceSettings: {
        orcid: cv.sourceSettings?.orcid ?? true,
        linkedin: cv.sourceSettings?.linkedin ?? false,
        researchgate: cv.sourceSettings?.researchgate ?? false
      },
      sectionsVisibility: {
        about: cv.sectionsVisibility?.about ?? true,
        experience: cv.sectionsVisibility?.experience ?? true,
        publications: cv.sectionsVisibility?.publications ?? true,
        education: cv.sectionsVisibility?.education ?? true,
        skills: cv.sectionsVisibility?.skills ?? true,
        contact: cv.sectionsVisibility?.contact ?? false
      }
    });

    this.resetArray(this.experiencesArray, (cv.experiences || []).map((item) => this.createExperienceGroup(item)));
    this.resetArray(this.educationArray, (cv.education || []).map((item) => this.createEducationGroup(item)));
    this.resetArray(this.publicationsArray, (cv.publications || []).map((item) => this.createPublicationGroup(item)));
    this.resetArray(this.skillsArray, (cv.skills || []).map((item) => this.createSkillGroup(item)));
  }

  async copyProfileLink(value?: string): Promise<void> {
    const text = (value || "").trim();
    if (!text) return;
    try {
      await copyToClipboard(text);
      this.status = this.i18n.t("cv.public.linkCopied");
    } catch {
      this.status = this.i18n.t("cv.public.copyFailed");
    }
  }

  async copyEmail(): Promise<void> {
    if (!this.profileEmail) return;
    try {
      await copyToClipboard(this.profileEmail);
      this.status = this.i18n.t("cv.public.linkCopied");
    } catch {
      this.status = this.i18n.t("cv.public.copyFailed");
    }
  }

  openProfileLink(value?: string): void {
    const url = (value || "").trim();
    if (!url) return;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  refreshOrcidWorks(): void {
    this.loadOrcidWorks(true);
  }

  setPublicationType(kind: "all" | "journal" | "conference" | "preprint" | "other"): void {
    this.selectedPublicationType = kind;
  }

  publicationTypeLabel(kind: "all" | "journal" | "conference" | "preprint" | "other"): string {
    if (kind === "all") return this.i18n.t("cv.public.filter.all");
    return this.i18n.t(`cv.public.type.${kind}`);
  }

  private resetArray(array: FormArray<FormGroup>, next: FormGroup[]) {
    while (array.length) {
      array.removeAt(0);
    }
    for (const item of next) {
      array.push(item);
    }
  }

  private toPayload(): UpdateCvRequestDto {
    const raw = this.form.getRawValue();

    const experiences = (raw.experiences || [])
      .map((item) => ({
        title: (item?.["title"] || "").trim(),
        organization: (item?.["organization"] || "").trim(),
        startDate: (item?.["startDate"] || "").trim(),
        endDate: (item?.["endDate"] || "").trim(),
        description: (item?.["description"] || "").trim(),
        source: "manual" as const
      }))
      .filter((item) => item.title);

    const education = (raw.education || [])
      .map((item) => ({
        degree: (item?.["degree"] || "").trim(),
        institution: (item?.["institution"] || "").trim(),
        year: (item?.["year"] || "").trim(),
        source: "manual" as const
      }))
      .filter((item) => item.degree);

    const publications = (raw.publications || [])
      .map((item) => ({
        title: (item?.["title"] || "").trim(),
        venue: (item?.["venue"] || "").trim(),
        year: (item?.["year"] || "").trim(),
        doi: (item?.["doi"] || "").trim(),
        url: (item?.["url"] || "").trim(),
        source: "manual" as const
      }))
      .filter((item) => item.title);

    const skills = (raw.skills || [])
      .map((item) => ({
        name: (item?.["name"] || "").trim(),
        level: (item?.["level"] || "").trim(),
        source: "manual" as const
      }))
      .filter((item) => item.name);

    return {
      slug: (raw.slug || "").trim(),
      isPublic: Boolean(raw.isPublic),
      fullName: (raw.fullName || "").trim(),
      headline: (raw.headline || "").trim(),
      affiliation: (raw.affiliation || "").trim(),
      bio: (raw.bio || "").trim(),
      language: (raw.language || "en").trim(),
      links: {
        orcidId: (raw.links?.orcidId || "").trim(),
        linkedinUrl: (raw.links?.linkedinUrl || "").trim(),
        researchGateUrl: (raw.links?.researchGateUrl || "").trim(),
        email: (raw.links?.email || "").trim()
      },
      sourceSettings: {
        orcid: Boolean(raw.sourceSettings?.orcid),
        linkedin: Boolean(raw.sourceSettings?.linkedin),
        researchgate: Boolean(raw.sourceSettings?.researchgate)
      },
      sectionsVisibility: {
        about: Boolean(raw.sectionsVisibility?.about),
        experience: Boolean(raw.sectionsVisibility?.experience),
        publications: Boolean(raw.sectionsVisibility?.publications),
        education: Boolean(raw.sectionsVisibility?.education),
        skills: Boolean(raw.sectionsVisibility?.skills),
        contact: Boolean(raw.sectionsVisibility?.contact)
      },
      experiences,
      education,
      publications,
      skills
    };
  }

  private collectExperiences() {
    return this.experiencesArray.controls
      .map((group) => ({
        title: (group.get("title")?.value || "").trim(),
        organization: (group.get("organization")?.value || "").trim(),
        startDate: (group.get("startDate")?.value || "").trim(),
        endDate: (group.get("endDate")?.value || "").trim(),
        description: (group.get("description")?.value || "").trim()
      }))
      .filter((item) => item.title);
  }

  private collectEducation() {
    return this.educationArray.controls
      .map((group) => ({
        degree: (group.get("degree")?.value || "").trim(),
        institution: (group.get("institution")?.value || "").trim(),
        year: (group.get("year")?.value || "").trim()
      }))
      .filter((item) => item.degree);
  }

  private collectPublications() {
    return this.publicationsArray.controls
      .map((group) => ({
        title: (group.get("title")?.value || "").trim(),
        venue: (group.get("venue")?.value || "").trim(),
        year: (group.get("year")?.value || "").trim(),
        doi: (group.get("doi")?.value || "").trim(),
        url: (group.get("url")?.value || "").trim()
      }))
      .filter((item) => item.title);
  }

  private collectSkills() {
    return this.skillsArray.controls
      .map((group) => ({
        name: (group.get("name")?.value || "").trim(),
        level: (group.get("level")?.value || "").trim()
      }))
      .filter((item) => item.name);
  }

  private loadOrcidWorks(force = false): void {
    const orcidId = (this.form.get("links.orcidId")?.value || "").trim();
    if (!orcidId) {
      this.orcidWorks = [];
      this.orcidWorksError = null;
      return;
    }

    if (!force && this.orcidWorksLoading) {
      return;
    }

    this.orcidWorksLoading = true;
    this.orcidWorksError = null;
    this.api.getPublicOrcidWorks(orcidId).subscribe({
      next: (response) => {
        this.orcidWorks = response.works || [];
        this.orcidWorksLoading = false;
      },
      error: (err) => {
        this.orcidWorksError = err.message || this.i18n.t("cv.public.orcidLoadFailed");
        this.orcidWorksLoading = false;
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
    this.cvPdfAvailable = false;
    this.cvPdfSizeLabel = "";
    const url = this.cvPdfUrl?.trim();
    if (!url) return;

    try {
      const response = await fetch(url, { method: "HEAD" });
      if (!response.ok) return;
      this.cvPdfAvailable = true;
      const size = Number(response.headers.get("content-length") || "0");
      this.cvPdfSizeLabel = size > 0 ? this.formatBytes(size) : "";
    } catch {
      this.cvPdfAvailable = false;
      this.cvPdfSizeLabel = "";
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
