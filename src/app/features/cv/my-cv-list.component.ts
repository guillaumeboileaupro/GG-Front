import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule } from "@angular/forms";
import { CvDto, OrcidPublicWorkDto, UpdateCvRequestDto } from "personal-cloud-shared";
import { ApiService } from "../../core/api/api.service";
import { copyToClipboard } from "../../core/utils/clipboard.util";
import { I18nService } from "../../core/utils/i18n.service";
import {
  parseLinkedinGuidedImport,
  parseResearchGateGuidedImport,
  readGuidedImportFiles
} from "./cv-guided-import.parsers";

@Component({
  selector: "app-my-cv-list",
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule],
  templateUrl: "./my-cv-list.component.html",
  styleUrls: ["./my-cv-list.component.css"]
})
export class MyCvListComponent implements OnInit {
  loading = true;
  saving = false;
  error: string | null = null;
  status: string | null = null;
  profileImageUrl = "";
  cvPdfUrl = "/assets/cv/Guillaume-Boileau-CV.pdf";
  cvPdfAvailable = false;
  cvPdfSizeLabel = "";
  orcidWorksLoading = false;
  orcidWorksError: string | null = null;
  orcidWorks: OrcidPublicWorkDto[] = [];
  publicationQuery = "";
  selectedPublicationType: "all" | "journal" | "conference" | "preprint" | "other" = "all";
  selectedPublicationYear = "all";
  linkedinProbeLoading = false;
  researchGateProbeLoading = false;
  linkedinZipLoading = false;
  linkedinGuidedLoading = false;
  researchGateGuidedLoading = false;
  linkedinGuidedText = "";
  researchGateGuidedText = "";
  linkedinGuidedSources: Array<{ name: string; text: string }> = [];
  researchGateGuidedSources: Array<{ name: string; text: string }> = [];
  linkedinGuidedWarnings: string[] = [];
  researchGateGuidedWarnings: string[] = [];
  readonly quickSections: Array<{ id: string; labelKey: string; icon: string }> = [
    { id: "section-identity", labelKey: "cv.private.identityTitle", icon: "badge" },
    { id: "section-sources", labelKey: "cv.private.sourcesTitle", icon: "hub" },
    { id: "section-orcid", labelKey: "cv.public.publications", icon: "article" },
    { id: "section-experience", labelKey: "cv.public.experience", icon: "work_history" },
    { id: "section-education", labelKey: "cv.public.education", icon: "school" },
    { id: "section-skills", labelKey: "cv.public.skills", icon: "neurology" },
    { id: "section-visibility", labelKey: "cv.private.visibilityTitle", icon: "visibility" }
  ];
  readonly skillLevelOptions: Array<{ value: string; labelKey: string; rank: number }> = [
    { value: "beginner", labelKey: "cv.private.skill.level.beginner", rank: 1 },
    { value: "intermediate", labelKey: "cv.private.skill.level.intermediate", rank: 2 },
    { value: "advanced", labelKey: "cv.private.skill.level.advanced", rank: 3 },
    { value: "expert", labelKey: "cv.private.skill.level.expert", rank: 4 }
  ];
  readonly skillLevelSteps = [1, 2, 3, 4];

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

  constructor(
    private fb: FormBuilder,
    private api: ApiService,
    public i18n: I18nService
  ) {}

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

  get completionPercent(): number {
    const checks = [
      this.hasValue("fullName"),
      this.hasValue("headline"),
      this.hasValue("bio"),
      this.hasValue("links.email"),
      this.hasValue("links.orcidId") || this.hasValue("links.linkedinUrl") || this.hasValue("links.researchGateUrl"),
      this.experiencesArray.length > 0,
      this.educationArray.length > 0,
      this.publicationsArray.length > 0,
      this.skillsArray.length > 0
    ];
    const done = checks.filter(Boolean).length;
    return Math.round((done / checks.length) * 100);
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
        this.error = this.resolveErrorMessage(err, "cv.error.loadFailed");
        this.loading = false;
      }
    });
  }

  save() {
    this.saving = true;
    this.error = null;
    this.status = null;
    const payload = this.toPayload();
    const avatarUrl = this.normalizePhotoUrl(this.profileImageUrl);
    this.api.updateUserMe({ avatarUrl }).subscribe({
      next: () => this.saveCvPayload(payload),
      error: () => this.saveCvPayload(payload)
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
        this.error = this.resolveErrorMessage(err, "cv.private.refreshFailed");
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
        this.error = this.resolveErrorMessage(err, "cv.private.orcidImportFailed");
      }
    });
  }

  importLinkedin() {
    this.error = null;
    const linkedinUrl = this.normalizeSocialUrl((this.form.get("links.linkedinUrl")?.value || "").trim(), "linkedin");
    if (!linkedinUrl) {
      this.error = this.i18n.t("cv.private.linkedinUrlRequired");
      return;
    }
    this.form.get("links.linkedinUrl")?.setValue(linkedinUrl, { emitEvent: false });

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
          this.error = this.resolveErrorMessage(err, "cv.private.linkedinImportFailed");
        }
      });
  }

  analyzeLinkedin() {
    this.error = null;
    this.status = null;
    const linkedinUrl = this.normalizeSocialUrl((this.form.get("links.linkedinUrl")?.value || "").trim(), "linkedin");
    if (!linkedinUrl) {
      this.error = this.i18n.t("cv.private.linkedinUrlRequired");
      return;
    }
    this.form.get("links.linkedinUrl")?.setValue(linkedinUrl, { emitEvent: false });

    this.linkedinProbeLoading = true;
    this.api.importCvLinkedin({ linkedinUrl }).subscribe({
      next: (cv) => {
        this.applyCv(cv);
        this.status = this.i18n.t("cv.private.linkedinAnalyzed");
        this.linkedinProbeLoading = false;
      },
      error: (err) => {
        this.error = this.resolveErrorMessage(err, "cv.private.linkedinImportFailed");
        this.linkedinProbeLoading = false;
      }
    });
  }

  importResearchGate() {
    this.error = null;
    const researchGateUrl = this.normalizeSocialUrl(
      (this.form.get("links.researchGateUrl")?.value || "").trim(),
      "researchgate"
    );
    if (!researchGateUrl) {
      this.error = this.i18n.t("cv.private.rgUrlRequired");
      return;
    }
    this.form.get("links.researchGateUrl")?.setValue(researchGateUrl, { emitEvent: false });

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
          this.error = this.resolveErrorMessage(err, "cv.private.rgImportFailed");
        }
      });
  }

  analyzeResearchGate() {
    this.error = null;
    this.status = null;
    const researchGateUrl = this.normalizeSocialUrl(
      (this.form.get("links.researchGateUrl")?.value || "").trim(),
      "researchgate"
    );
    if (!researchGateUrl) {
      this.error = this.i18n.t("cv.private.rgUrlRequired");
      return;
    }
    this.form.get("links.researchGateUrl")?.setValue(researchGateUrl, { emitEvent: false });

    this.researchGateProbeLoading = true;
    this.api.importCvResearchGate({ researchGateUrl }).subscribe({
      next: (cv) => {
        this.applyCv(cv);
        this.status = this.i18n.t("cv.private.rgAnalyzed");
        this.researchGateProbeLoading = false;
      },
      error: (err) => {
        this.error = this.resolveErrorMessage(err, "cv.private.rgImportFailed");
        this.researchGateProbeLoading = false;
      }
    });
  }

  pickLinkedinZip(input: HTMLInputElement): void {
    if (this.linkedinZipLoading) return;
    input.click();
  }

  onLinkedinZipSelected(event: Event): void {
    const input = event.target as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (input) input.value = "";
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".zip")) {
      this.error = this.i18n.t("cv.private.linkedinZipInvalid");
      return;
    }

    this.error = null;
    this.status = null;
    this.linkedinZipLoading = true;
    this.api.parseCvHelperLinkedinZip(file).subscribe({
      next: (parsed) => {
        const patch = parsed?.profilePatch;
        const linkedinUrl = this.normalizeSocialUrl(
          patch?.linkedinUrl || (this.form.get("links.linkedinUrl")?.value || "").trim(),
          "linkedin"
        );
        const experiences = patch?.experiences || [];
        const education = patch?.education || [];
        const skills = patch?.skills || [];

        if (!linkedinUrl && !experiences.length && !education.length && !skills.length) {
          this.linkedinZipLoading = false;
          this.error = this.i18n.t("cv.private.linkedinZipEmpty");
          return;
        }

        this.api
          .importCvLinkedin({
            linkedinUrl,
            headline: (this.form.get("headline")?.value || "").trim(),
            affiliation: (this.form.get("affiliation")?.value || "").trim(),
            experiences,
            education,
            skills
          })
          .subscribe({
            next: (cv) => {
              this.applyCv(cv);
              this.loadOrcidWorks();
              const warningCount = Array.isArray(parsed?.warnings) ? parsed.warnings.length : 0;
              this.status =
                warningCount > 0
                  ? `${this.i18n.t("cv.private.linkedinZipImported")} (${warningCount} ${this.i18n.t("cv.private.warnings")})`
                  : this.i18n.t("cv.private.linkedinZipImported");
              this.linkedinZipLoading = false;
            },
            error: (err) => {
              this.error = this.resolveErrorMessage(err, "cv.private.linkedinImportFailed");
              this.linkedinZipLoading = false;
            }
          });
      },
      error: (err) => {
        this.error = this.resolveErrorMessage(err, "cv.private.linkedinImportFailed");
        this.linkedinZipLoading = false;
      }
    });
  }

  pickGuidedFiles(input: HTMLInputElement): void {
    if (!input) return;
    input.click();
  }

  async onLinkedinGuidedFilesSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement | null;
    const { sources, warnings } = await readGuidedImportFiles(input?.files);
    if (input) input.value = "";
    this.linkedinGuidedSources = sources;
    this.linkedinGuidedWarnings = warnings;
    if (sources.length || warnings.length) {
      const warningCount = warnings.length;
      this.status =
        warningCount > 0
          ? `${this.i18n.t("cv.private.guidedFilesSelected")} (${warningCount} ${this.i18n.t("cv.private.warnings")})`
          : this.i18n.t("cv.private.guidedFilesSelected");
    }
  }

  async onResearchGateGuidedFilesSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement | null;
    const { sources, warnings } = await readGuidedImportFiles(input?.files);
    if (input) input.value = "";
    this.researchGateGuidedSources = sources;
    this.researchGateGuidedWarnings = warnings;
    if (sources.length || warnings.length) {
      const warningCount = warnings.length;
      this.status =
        warningCount > 0
          ? `${this.i18n.t("cv.private.guidedFilesSelected")} (${warningCount} ${this.i18n.t("cv.private.warnings")})`
          : this.i18n.t("cv.private.guidedFilesSelected");
    }
  }

  importLinkedinGuided(): void {
    if (this.linkedinGuidedLoading) return;

    this.error = null;
    this.status = null;
    const normalizedFormUrl = this.normalizeSocialUrl((this.form.get("links.linkedinUrl")?.value || "").trim(), "linkedin");
    const preview = parseLinkedinGuidedImport({
      linkedinUrl: normalizedFormUrl || undefined,
      pastedText: this.linkedinGuidedText,
      sources: this.linkedinGuidedSources
    });
    const linkedinUrl = this.normalizeSocialUrl(preview.linkedinUrl || normalizedFormUrl, "linkedin");
    const experiences = this.mergeExperienceImports(this.collectExperiences(), preview.experiences || []);
    const education = this.mergeEducationImports(this.collectEducation(), preview.education || []);
    const skills = this.mergeSkillImports(this.collectSkills(), preview.skills || []);
    const guidedWarnings = [...(preview.warnings || []), ...this.linkedinGuidedWarnings];

    if (!linkedinUrl && !experiences.length && !education.length && !skills.length) {
      this.error = this.i18n.t("cv.private.guidedNoData");
      return;
    }

    if (linkedinUrl) {
      this.form.get("links.linkedinUrl")?.setValue(linkedinUrl, { emitEvent: false });
    }

    this.linkedinGuidedLoading = true;
    this.api
      .importCvLinkedin({
        linkedinUrl: linkedinUrl || undefined,
        headline: (preview.headline || (this.form.get("headline")?.value || "")).trim(),
        affiliation: (preview.affiliation || (this.form.get("affiliation")?.value || "")).trim(),
        experiences,
        education,
        skills
      })
      .subscribe({
        next: (cv) => {
          this.applyCv(cv);
          this.loadOrcidWorks();
          const warningCount = guidedWarnings.length;
          this.status =
            warningCount > 0
              ? `${this.i18n.t("cv.private.guidedImported")} (${warningCount} ${this.i18n.t("cv.private.warnings")})`
              : this.i18n.t("cv.private.guidedImported");
          this.linkedinGuidedLoading = false;
        },
        error: (err) => {
          this.error = this.resolveErrorMessage(err, "cv.private.linkedinImportFailed");
          this.linkedinGuidedLoading = false;
        }
      });
  }

  importResearchGateGuided(): void {
    if (this.researchGateGuidedLoading) return;

    this.error = null;
    this.status = null;
    const normalizedFormUrl = this.normalizeSocialUrl(
      (this.form.get("links.researchGateUrl")?.value || "").trim(),
      "researchgate"
    );
    const preview = parseResearchGateGuidedImport({
      researchGateUrl: normalizedFormUrl || undefined,
      pastedText: this.researchGateGuidedText,
      sources: this.researchGateGuidedSources
    });
    const researchGateUrl = this.normalizeSocialUrl(preview.researchGateUrl || normalizedFormUrl, "researchgate");
    const publications = this.mergePublicationImports(
      this.collectPublications(),
      [...(preview.publications || []), ...(preview.projects || [])]
    );
    const guidedWarnings = [...(preview.warnings || []), ...this.researchGateGuidedWarnings];

    if (!researchGateUrl && !publications.length) {
      this.error = this.i18n.t("cv.private.guidedNoData");
      return;
    }

    if (researchGateUrl) {
      this.form.get("links.researchGateUrl")?.setValue(researchGateUrl, { emitEvent: false });
    }

    this.researchGateGuidedLoading = true;
    this.api
      .importCvResearchGate({
        researchGateUrl: researchGateUrl || undefined,
        publications
      })
      .subscribe({
        next: (cv) => {
          this.applyCv(cv);
          this.loadOrcidWorks();
          const warningCount = guidedWarnings.length;
          this.status =
            warningCount > 0
              ? `${this.i18n.t("cv.private.guidedImported")} (${warningCount} ${this.i18n.t("cv.private.warnings")})`
              : this.i18n.t("cv.private.guidedImported");
          this.researchGateGuidedLoading = false;
        },
        error: (err) => {
          this.error = this.resolveErrorMessage(err, "cv.private.rgImportFailed");
          this.researchGateGuidedLoading = false;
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

  skillLevelRank(rawLevel: string): number {
    const normalized = this.normalizeSkillLevel(rawLevel);
    const option = this.skillLevelOptions.find((item) => item.value === normalized);
    return option?.rank || 0;
  }

  scrollToSection(sectionId: string): void {
    if (typeof document === "undefined") return;
    const target = document.getElementById(sectionId);
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "start" });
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
      level: [this.normalizeSkillLevel(item?.level || "")]
    });
  }

  private applyCv(cv: CvDto) {
    this.profileImageUrl = (cv.profileImageUrl || "").trim();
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
    const text = this.ensureExternalUrl((value || "").trim());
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
    const url = this.ensureExternalUrl((value || "").trim());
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
        level: this.normalizeSkillLevel(item?.["level"] || ""),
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
        linkedinUrl: this.normalizeSocialUrl((raw.links?.linkedinUrl || "").trim(), "linkedin"),
        researchGateUrl: this.normalizeSocialUrl((raw.links?.researchGateUrl || "").trim(), "researchgate"),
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

  private saveCvPayload(payload: UpdateCvRequestDto): void {
    this.api.updateCvMe(payload).subscribe({
      next: (cv) => {
        this.applyCv(cv);
        this.loadOrcidWorks();
        this.saving = false;
        this.status = this.i18n.t("cv.private.saved");
      },
      error: (err) => {
        this.error = this.resolveErrorMessage(err, "cv.error.saveFailed");
        this.saving = false;
      }
    });
  }

  private normalizePhotoUrl(value: string): string {
    const trimmed = (value || "").trim();
    if (!trimmed) return "";
    if (/^data:image\//i.test(trimmed)) return trimmed;
    if (/^\/[^\s]*$/.test(trimmed)) return trimmed;
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    if (/^[a-zA-Z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(trimmed)) return `https://${trimmed}`;
    return "";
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
        level: this.normalizeSkillLevel(group.get("level")?.value || "")
      }))
      .filter((item) => item.name);
  }

  private mergeExperienceImports(
    existing: Array<{
      title: string;
      organization: string;
      startDate: string;
      endDate: string;
      description: string;
    }>,
    incoming: Array<{
      title?: string;
      organization?: string;
      company?: string;
      startDate?: string;
      endDate?: string;
      description?: string;
    }>
  ) {
    const merged = [...existing];
    const seen = new Set(
      merged.map((item) =>
        [item.title, item.organization, item.startDate, item.endDate].map((part) => (part || "").toLowerCase()).join("|")
      )
    );
    for (const raw of incoming) {
      const item = {
        title: (raw.title || "").trim(),
        organization: (raw.organization || raw.company || "").trim(),
        startDate: (raw.startDate || "").trim(),
        endDate: (raw.endDate || "").trim(),
        description: (raw.description || "").trim()
      };
      if (!item.title) continue;
      const key = [item.title, item.organization, item.startDate, item.endDate].map((part) => part.toLowerCase()).join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(item);
    }
    return merged;
  }

  private mergeEducationImports(
    existing: Array<{ degree: string; institution: string; year: string }>,
    incoming: Array<{ degree?: string; institution?: string; year?: string }>
  ) {
    const merged = [...existing];
    const seen = new Set(
      merged.map((item) => [item.degree, item.institution, item.year].map((part) => (part || "").toLowerCase()).join("|"))
    );
    for (const raw of incoming) {
      const item = {
        degree: (raw.degree || "").trim(),
        institution: (raw.institution || "").trim(),
        year: (raw.year || "").trim()
      };
      if (!item.degree) continue;
      const key = [item.degree, item.institution, item.year].map((part) => part.toLowerCase()).join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(item);
    }
    return merged;
  }

  private mergeSkillImports(
    existing: Array<{ name: string; level: string }>,
    incoming: Array<{ name?: string; level?: string }>
  ) {
    const merged = [...existing];
    const seen = new Set(merged.map((item) => [item.name, item.level].map((part) => (part || "").toLowerCase()).join("|")));
    for (const raw of incoming) {
      const item = {
        name: (raw.name || "").trim(),
        level: this.normalizeSkillLevel(raw.level || "")
      };
      if (!item.name) continue;
      const key = [item.name, item.level].map((part) => part.toLowerCase()).join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(item);
    }
    return merged;
  }

  private normalizeSkillLevel(rawLevel: string): string {
    const value = (rawLevel || "").trim().toLowerCase();
    if (!value) return "";

    if (value === "beginner" || value === "intermediate" || value === "advanced" || value === "expert") {
      return value;
    }

    const normalized = value.normalize("NFKD").replace(/[^a-z0-9.%★]+/g, " ").trim();
    if (!normalized) return "";

    const stars = [...normalized].filter((char) => char === "★").length;
    if (stars >= 4) return "expert";
    if (stars === 3) return "advanced";
    if (stars === 2) return "intermediate";
    if (stars === 1) return "beginner";

    if (/^\d+(\.\d+)?$/.test(normalized)) {
      const score = Number(normalized);
      if (score >= 4) return "expert";
      if (score >= 3) return "advanced";
      if (score >= 2) return "intermediate";
      if (score > 0) return "beginner";
      return "";
    }

    const percentMatch = normalized.match(/^(\d{1,3})\s*%$/);
    if (percentMatch) {
      const score = Number(percentMatch[1]);
      if (score >= 85) return "expert";
      if (score >= 65) return "advanced";
      if (score >= 40) return "intermediate";
      if (score > 0) return "beginner";
      return "";
    }

    const beginnerTokens = ["debutant", "debut", "novice", "junior", "basic", "foundation", "entry"];
    if (beginnerTokens.some((token) => normalized.includes(token))) return "beginner";

    const intermediateTokens = ["intermediaire", "intermediate", "middle", "mid", "moyen", "medium"];
    if (intermediateTokens.some((token) => normalized.includes(token))) return "intermediate";

    const advancedTokens = ["avance", "advanced", "confirme", "confirmed", "senior", "proficient"];
    if (advancedTokens.some((token) => normalized.includes(token))) return "advanced";

    const expertTokens = ["expert", "lead", "architect", "master", "guru", "principal"];
    if (expertTokens.some((token) => normalized.includes(token))) return "expert";

    return "";
  }

  private mergePublicationImports(
    existing: Array<{ title: string; venue: string; year: string; doi: string; url: string }>,
    incoming: Array<{ title?: string; venue?: string; year?: string; doi?: string; url?: string }>
  ) {
    const merged = [...existing];
    const seen = new Set(
      merged.map((item) => [item.title, item.year, item.doi, item.url].map((part) => (part || "").toLowerCase()).join("|"))
    );
    for (const raw of incoming) {
      const item = {
        title: (raw.title || "").trim(),
        venue: (raw.venue || "").trim(),
        year: (raw.year || "").trim(),
        doi: (raw.doi || "").trim(),
        url: (raw.url || "").trim()
      };
      if (!item.title) continue;
      const key = [item.title, item.year, item.doi, item.url].map((part) => part.toLowerCase()).join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(item);
    }
    return merged;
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
        this.orcidWorksError = this.resolveErrorMessage(err, "cv.public.orcidLoadFailed");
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

  private hasValue(path: string): boolean {
    const raw = this.form.get(path)?.value;
    return typeof raw === "string" ? raw.trim().length > 0 : Boolean(raw);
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

  private normalizeSocialUrl(raw: string, network: "linkedin" | "researchgate"): string {
    const source = (raw || "").trim();
    if (!source) return "";
    const patterns =
      network === "linkedin"
        ? [
            /https?:\/\/(?:[a-z0-9-]+\.)?linkedin\.com\/[^\s<>"')]+/i,
            /https?:\/\/(?:[a-z0-9-]+\.)?lnkd\.in\/[^\s<>"')]+/i,
            /(?:[a-z0-9-]+\.)?linkedin\.com\/[^\s<>"')]+/i,
            /(?:[a-z0-9-]+\.)?lnkd\.in\/[^\s<>"')]+/i
          ]
        : [
            /https?:\/\/(?:[a-z0-9-]+\.)?researchgate\.net\/[^\s<>"')]+/i,
            /(?:[a-z0-9-]+\.)?researchgate\.net\/[^\s<>"')]+/i
          ];

    let candidate = source;
    for (const pattern of patterns) {
      const match = source.match(pattern);
      if (match?.[0]) {
        candidate = match[0];
        break;
      }
    }
    return this.ensureExternalUrl(candidate);
  }

  private ensureExternalUrl(value: string): string {
    const trimmed = (value || "").trim().replace(/[),.;!?]+$/g, "");
    if (!trimmed) return "";
    return /^[a-z]+:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  }

  private resolveErrorMessage(error: JsonValue, fallbackKey: string): string {
    const candidates = this.collectErrorCandidates(error);
    for (const candidate of candidates) {
      const key = this.normalizeApiErrorKey(candidate);
      if (!key) continue;
      return this.i18n.t(key, key);
    }
    return this.i18n.t(fallbackKey);
  }

  private collectErrorCandidates(error: JsonValue): string[] {
    const values: string[] = [];
    const push = (value: JsonValue) => {
      if (Array.isArray(value)) {
        for (const item of value) push(item);
        return;
      }
      if (typeof value !== "string") return;
      const normalized = value.trim();
      if (!normalized || values.includes(normalized)) return;
      values.push(normalized);
    };

    const err = error as {
      message?: JsonValue;
      statusText?: JsonValue;
      error?: {
        code?: JsonValue;
        message?: JsonValue;
        reason?: JsonValue;
        description?: JsonValue;
        error?: JsonValue;
      };
    };

    push(err?.error?.code);
    push(err?.error?.message);
    push(err?.error?.reason);
    push(err?.error?.description);
    push(err?.error?.error);
    push(err?.message);
    push(err?.statusText);
    return values;
  }

  private normalizeApiErrorKey(raw: string): string {
    const value = (raw || "").trim();
    if (!value) return "";
    if (/^Http failure response for /i.test(value)) return "";
    if (/^Unable to fetch profile URL\b/i.test(value)) {
      return "Unable to fetch profile URL";
    }
    return value;
  }
}
