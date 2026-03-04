import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import {
  ApiService,
  CvHelperValidationErrorDto,
  CvLinkedinZipParseResponseDto,
  CvProfileDto
} from "../../core/api/api.service";
import { I18nService } from "../../core/utils/i18n.service";
import {
  GuidedLinkedinPreview,
  GuidedResearchGatePreview,
  MAX_GUIDED_IMPORT_FILE_BYTES,
  parseLinkedinGuidedImport,
  parseResearchGateGuidedImport,
  readGuidedImportFiles
} from "../cv/cv-guided-import.parsers";

type SourceKind = "linkedin_zip" | "linkedin_paste" | "researchgate_paste" | "orcid_hal" | "manual";

type ExtractedPreview = {
  experiences: CvProfileDto["experience"];
  education: CvProfileDto["education"];
  publications: NonNullable<CvProfileDto["publications"]>;
  projects: NonNullable<CvProfileDto["projects"]>;
  warnings: string[];
};

const createEmptyProfile = (): CvProfileDto => ({
  identity: {
    fullName: "",
    title: "",
    location: "",
    summary: "",
    photoUrl: undefined,
    email: undefined,
    phone: undefined,
    links: {}
  },
  education: [],
  experience: [],
  skills: {
    languages: [],
    programming: [],
    tools: []
  },
  projects: [],
  publications: [],
  theses: [],
  interests: [],
  contact: {
    publicEmail: undefined,
    contactFormEnabled: true
  }
});

const createExampleProfile = (locale: "fr" | "en"): CvProfileDto => {
  const isEn = locale === "en";
  return {
    identity: {
      fullName: "Guillaume Boileau",
      title: isEn ? "Research Engineer" : "Ingénieur de recherche",
      location: "Nice, France",
      summary: isEn
        ? "Research engineer focused on data systems and software delivery."
        : "Ingénieur de recherche orienté systèmes de données et qualité logicielle.",
      photoUrl: undefined,
      links: {
        github: "https://github.com/GuillaumeBoileau",
        linkedin: "https://www.linkedin.com/in/guillaume-boileau"
      }
    },
    education: [
      {
        school: "Universite Cote d'Azur",
        degree: isEn ? "PhD" : "Doctorat",
        field: isEn ? "Computer Science" : "Informatique",
        startDate: "2018",
        endDate: "2021",
        location: "Nice, France",
        description: isEn ? "Doctoral research." : "Recherche doctorale.",
        logoKey: "uca"
      }
    ],
    experience: [
      {
        company: "Observatoire de la Cote d'Azur",
        role: isEn ? "Research Engineer" : "Ingénieur de recherche",
        startDate: "2022",
        endDate: null,
        location: "Nice, France",
        bullets: isEn
          ? ["Developed data services", "Improved observability"]
          : ["Développement de services de données", "Amélioration de l'observabilité"],
        description: isEn ? "Production-grade engineering support." : "Support d'ingénierie en environnement de production.",
        logoKey: "oca"
      }
    ],
    skills: {
      languages: isEn ? ["French", "English"] : ["Français", "Anglais"],
      programming: ["TypeScript", "Python"],
      tools: ["Angular", "NestJS", "Docker"]
    },
    projects: [
      {
        name: "GG-Project",
        description: isEn ? "Monorepo platform for cloud features." : "Plateforme monorepo pour des fonctionnalités cloud.",
        url: "https://github.com/GuillaumeBoileau/gg-project",
        technologies: ["Angular", "NestJS", "MongoDB"]
      }
    ],
    publications: [],
    theses: [],
    interests: isEn ? ["Open-source", "Scientific communication"] : ["Open source", "Médiation scientifique"],
    contact: {
      publicEmail: "contact@example.com",
      contactFormEnabled: true
    }
  };
};

@Component({
  selector: "admin-cv-import-page",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "./admin-cv-import-page.component.html",
  styleUrls: ["./admin-cv-import-page.component.css"]
})
export class AdminCvImportPageComponent implements OnInit {
  step = 1;
  source: SourceKind = "linkedin_zip";

  profile: CvProfileDto = createEmptyProfile();
  profileJson = "";

  extractedPreview: ExtractedPreview = {
    experiences: [],
    education: [],
    publications: [],
    projects: [],
    warnings: []
  };

  validationErrors: CvHelperValidationErrorDto[] = [];

  linkedinZipFile: File | null = null;
  linkedinUrl = "";
  linkedinPastedText = "";
  linkedinSources: Array<{ name: string; text: string }> = [];

  researchGateUrl = "";
  researchGatePastedText = "";
  researchGateSources: Array<{ name: string; text: string }> = [];

  orcidId = "";

  status = "";
  error = "";
  busy = false;

  constructor(private api: ApiService, public i18n: I18nService) {}

  ngOnInit(): void {
    this.loadProfile();
  }

  get canRunParse(): boolean {
    if (this.source === "linkedin_zip") return Boolean(this.linkedinZipFile);
    if (this.source === "linkedin_paste") {
      return Boolean(this.linkedinPastedText.trim() || this.linkedinSources.length);
    }
    if (this.source === "researchgate_paste") {
      return Boolean(this.researchGatePastedText.trim() || this.researchGateSources.length);
    }
    if (this.source === "orcid_hal") return Boolean(this.orcidId.trim());
    return true;
  }

  get hasValidationErrors(): boolean {
    return this.validationErrors.length > 0;
  }

  setStep(step: number): void {
    this.step = Math.min(4, Math.max(1, step));
  }

  async onLinkedinFilesSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = input?.files;
    if (!files?.length) {
      this.linkedinSources = [];
      return;
    }

    this.clearFeedback();
    const first = files[0];
    if (first && first.name.toLowerCase().endsWith(".zip")) {
      if (first.size > MAX_GUIDED_IMPORT_FILE_BYTES) {
        this.error = this.i18n.t("cv.helper.status.zipTooLarge", undefined, {
          sizeMb: (MAX_GUIDED_IMPORT_FILE_BYTES / 1024 / 1024).toFixed(0)
        });
        this.linkedinZipFile = null;
        return;
      }
      this.linkedinZipFile = first;
      this.linkedinSources = [];
      return;
    }

    const { sources, warnings } = await readGuidedImportFiles(files);
    this.linkedinSources = sources;
    this.extractedPreview.warnings = warnings;
    this.linkedinZipFile = null;
  }

  async onResearchGateFilesSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const { sources, warnings } = await readGuidedImportFiles(input?.files);
    this.researchGateSources = sources;
    this.extractedPreview.warnings = warnings;
  }

  runParse(): void {
    this.clearFeedback();
    this.validationErrors = [];

    if (this.source === "linkedin_zip") {
      this.parseLinkedinZip();
      return;
    }
    if (this.source === "linkedin_paste") {
      this.parseLinkedinPaste();
      return;
    }
    if (this.source === "researchgate_paste") {
      this.parseResearchGatePaste();
      return;
    }
    if (this.source === "orcid_hal") {
      this.runOrcidHalEnrichment();
      return;
    }

    this.status = this.i18n.t("cv.helper.status.manualMode");
    this.setStep(2);
  }

  validateProfile(): void {
    this.clearFeedback();
    this.ensureIdentityDefaults();
    this.syncJsonFromProfile();
    this.busy = true;
    this.api.validateCvHelperProfile(this.profile).subscribe({
      next: (resp) => {
        this.busy = false;
        this.profile = resp.profile;
        this.profileJson = JSON.stringify(this.profile, null, 2);
        this.validationErrors = resp.errors || [];
        if (!this.validationErrors.length) {
          this.status = this.i18n.t("cv.helper.status.validationSuccess");
          this.setStep(4);
          return;
        }
        this.error = this.i18n.t("cv.helper.status.validationFailed");
        this.setStep(3);
      },
      error: (err) => {
        this.busy = false;
        this.error = err?.message || this.i18n.t("cv.helper.status.validationFailedGeneric");
      }
    });
  }

  saveProfile(): void {
    this.clearFeedback();
    this.ensureIdentityDefaults();
    this.syncJsonFromProfile();
    this.busy = true;
    this.api.validateCvHelperProfile(this.profile).subscribe({
      next: (validation) => {
        this.validationErrors = validation.errors || [];
        if (this.validationErrors.length) {
          this.busy = false;
          this.error = this.i18n.t("cv.helper.status.cannotSaveInvalid");
          this.setStep(3);
          return;
        }

        this.profile = validation.profile;
        this.api.saveCvHelperProfile(this.profile).subscribe({
          next: () => {
            this.busy = false;
            this.status = this.i18n.t("cv.helper.status.saveSuccess");
            this.profileJson = JSON.stringify(this.profile, null, 2);
            this.setStep(4);
          },
          error: (err) => {
            this.busy = false;
            this.error = err?.message || this.i18n.t("cv.helper.status.saveFailed");
          }
        });
      },
      error: (err) => {
        this.busy = false;
        this.error = err?.message || this.i18n.t("cv.helper.status.validationBeforeSaveFailed");
      }
    });
  }

  exportJson(): void {
    const blob = new Blob([JSON.stringify(this.profile, null, 2)], { type: "application/json" });
    this.downloadBlob(blob, "cv-profile.json");
  }

  exportExampleJson(): void {
    const locale = this.i18n.getLocale() === "en" ? "en" : "fr";
    const blob = new Blob([JSON.stringify(createExampleProfile(locale), null, 2)], { type: "application/json" });
    this.downloadBlob(blob, "cv-profile.example.json");
  }

  async importJsonFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0];
    if (!file) return;
    this.clearFeedback();
    try {
      const text = await file.text();
      this.applyJsonText(text);
      this.status = this.i18n.t("cv.helper.status.importedFromFile", undefined, { fileName: file.name });
    } catch {
      this.error = this.i18n.t("cv.helper.status.readJsonFailed");
    }
  }

  applyProfileJson(): void {
    this.applyJsonText(this.profileJson);
  }

  addEducation(): void {
    this.profile.education.push({
      school: "",
      degree: "",
      field: "",
      startDate: "",
      endDate: null,
      location: "",
      description: "",
      logoKey: ""
    });
    this.syncJsonFromProfile();
  }

  removeEducation(index: number): void {
    this.profile.education.splice(index, 1);
    this.syncJsonFromProfile();
  }

  addExperience(): void {
    this.profile.experience.push({
      company: "",
      role: "",
      startDate: "",
      endDate: null,
      location: "",
      bullets: [],
      description: "",
      logoKey: ""
    });
    this.syncJsonFromProfile();
  }

  removeExperience(index: number): void {
    this.profile.experience.splice(index, 1);
    this.syncJsonFromProfile();
  }

  addPublication(): void {
    const publications = this.profile.publications || [];
    publications.push({ title: "", authors: [], venue: "", year: "", url: "", doi: "" });
    this.profile.publications = publications;
    this.syncJsonFromProfile();
  }

  removePublication(index: number): void {
    const publications = this.profile.publications || [];
    publications.splice(index, 1);
    this.profile.publications = publications;
    this.syncJsonFromProfile();
  }

  onBulletInput(index: number, value: string): void {
    this.profile.experience[index].bullets = value
      .split(/\n+/)
      .map((item) => item.trim())
      .filter(Boolean);
    this.syncJsonFromProfile();
  }

  bulletsAsText(index: number): string {
    return (this.profile.experience[index]?.bullets || []).join("\n");
  }

  onSkillsInput(group: "languages" | "programming" | "tools", value: string): void {
    this.profile.skills[group] = value
      .split(/[\n,;]+/)
      .map((item) => item.trim())
      .filter(Boolean);
    this.syncJsonFromProfile();
  }

  skillsAsText(group: "languages" | "programming" | "tools"): string {
    return (this.profile.skills[group] || []).join(", ");
  }

  private loadProfile(): void {
    this.busy = true;
    this.api.getCvHelperProfile().subscribe({
      next: (resp) => {
        this.busy = false;
        this.profile = resp.profile;
        this.validationErrors = resp.validationErrors || [];
        this.syncJsonFromProfile();
      },
      error: () => {
        this.busy = false;
        this.profile = createEmptyProfile();
        this.syncJsonFromProfile();
      }
    });
  }

  private parseLinkedinZip(): void {
    if (!this.linkedinZipFile) {
      this.error = this.i18n.t("cv.helper.status.selectLinkedinZip");
      return;
    }

    this.busy = true;
    this.api.parseCvHelperLinkedinZip(this.linkedinZipFile).subscribe({
      next: (resp: CvLinkedinZipParseResponseDto) => {
        this.busy = false;
        this.applyLinkedinZipPatch(resp);
        this.status = this.i18n.t("cv.helper.status.linkedinZipParsed");
        this.setStep(2);
      },
      error: (err) => {
        this.busy = false;
        this.error = err?.message || this.i18n.t("cv.helper.status.linkedinZipParseFailed");
      }
    });
  }

  private parseLinkedinPaste(): void {
    const preview = parseLinkedinGuidedImport({
      linkedinUrl: this.linkedinUrl,
      pastedText: this.linkedinPastedText,
      sources: this.linkedinSources
    });

    this.applyLinkedinPreview(preview);
    this.status = this.i18n.t("cv.helper.status.linkedinParsed");
    this.setStep(2);
  }

  private parseResearchGatePaste(): void {
    const preview = parseResearchGateGuidedImport({
      researchGateUrl: this.researchGateUrl,
      pastedText: this.researchGatePastedText,
      sources: this.researchGateSources
    });

    this.applyResearchGatePreview(preview);
    this.status = this.i18n.t("cv.helper.status.researchGateParsed");
    this.setStep(2);
  }

  private runOrcidHalEnrichment(): void {
    this.busy = true;
    this.api.importCvOrcid({ orcidId: this.orcidId.trim() || undefined }).subscribe({
      next: () => {
        this.busy = false;
        this.status = this.i18n.t("cv.helper.status.orcidImported");
        this.loadProfile();
        this.setStep(2);
      },
      error: (err) => {
        this.busy = false;
        this.error = err?.message || this.i18n.t("cv.helper.status.orcidImportFailed");
      }
    });
  }

  private applyLinkedinZipPatch(resp: CvLinkedinZipParseResponseDto): void {
    const patch = resp.profilePatch;

    const experiences = patch.experiences.map((item) => ({
      company: (item.organization || "").trim(),
      role: (item.title || "").trim(),
      startDate: (item.startDate || "").trim(),
      endDate: (item.endDate || "").trim() || null,
      location: "",
      bullets: [],
      description: (item.description || "").trim(),
      logoKey: this.inferLogoKey(item.organization || "")
    }));

    const education = patch.education.map((item) => ({
      school: (item.institution || "").trim(),
      degree: (item.degree || "").trim(),
      field: "",
      startDate: (item.year || "").trim(),
      endDate: (item.year || "").trim() || null,
      location: "",
      description: "",
      logoKey: this.inferLogoKey(item.institution || "")
    }));

    this.profile.experience = this.mergeExperienceItems(this.profile.experience, experiences);
    this.profile.education = this.mergeEducationItems(this.profile.education, education);

    const skills = (patch.skills || [])
      .map((item) => (item.name || "").trim())
      .filter(Boolean);
    this.profile.skills.tools = this.mergeStrings(this.profile.skills.tools, skills);

    if (patch.linkedinUrl) {
      this.profile.identity.links.linkedin = patch.linkedinUrl;
    }

    this.extractedPreview = {
      experiences,
      education,
      publications: [],
      projects: [],
      warnings: resp.warnings || []
    };

    this.ensureIdentityDefaults();
    this.syncJsonFromProfile();
  }

  private applyLinkedinPreview(preview: GuidedLinkedinPreview): void {
    const experiences = preview.experiences.map((item) => ({
      company: (item.organization || item.company || "").trim(),
      role: (item.title || "").trim(),
      startDate: (item.startDate || "").trim(),
      endDate: (item.endDate || "").trim() || null,
      location: "",
      bullets: [],
      description: (item.description || "").trim(),
      logoKey: this.inferLogoKey(item.organization || item.company || "")
    }));

    const education = preview.education.map((item) => ({
      school: (item.institution || "").trim(),
      degree: (item.degree || "").trim(),
      field: "",
      startDate: (item.year || "").trim(),
      endDate: (item.year || "").trim() || null,
      location: "",
      description: "",
      logoKey: this.inferLogoKey(item.institution || "")
    }));

    this.profile.experience = this.mergeExperienceItems(this.profile.experience, experiences);
    this.profile.education = this.mergeEducationItems(this.profile.education, education);

    const skillNames = preview.skills.map((item) => (item.name || "").trim()).filter(Boolean);
    this.profile.skills.tools = this.mergeStrings(this.profile.skills.tools, skillNames);

    if (preview.linkedinUrl || this.linkedinUrl.trim()) {
      this.profile.identity.links.linkedin = (this.linkedinUrl.trim() || preview.linkedinUrl || "").trim();
    }

    this.extractedPreview = {
      experiences,
      education,
      publications: [],
      projects: [],
      warnings: preview.warnings || []
    };

    this.ensureIdentityDefaults();
    this.syncJsonFromProfile();
  }

  private applyResearchGatePreview(preview: GuidedResearchGatePreview): void {
    const publications = (preview.publications || []).map((item) => ({
      title: (item.title || "").trim(),
      authors: [],
      venue: (item.venue || "").trim() || undefined,
      year: (item.year || "").trim() || undefined,
      url: (item.url || "").trim() || undefined,
      doi: (item.doi || "").trim() || undefined
    }));

    const projects = (preview.projects || []).map((item) => ({
      name: (item.title || "").trim(),
      description: (item.venue || "").trim() || undefined,
      url: (item.url || "").trim() || undefined,
      technologies: [],
      startDate: (item.year || "").trim() || undefined,
      endDate: null
    }));

    this.profile.publications = this.mergePublications(this.profile.publications || [], publications);
    this.profile.projects = this.mergeProjects(this.profile.projects || [], projects);

    if (preview.researchGateUrl || this.researchGateUrl.trim()) {
      this.profile.identity.links.researchgate = (this.researchGateUrl.trim() || preview.researchGateUrl || "").trim();
    }

    this.extractedPreview = {
      experiences: [],
      education: [],
      publications,
      projects,
      warnings: preview.warnings || []
    };

    this.ensureIdentityDefaults();
    this.syncJsonFromProfile();
  }

  private mergeExperienceItems(
    current: CvProfileDto["experience"],
    incoming: CvProfileDto["experience"]
  ): CvProfileDto["experience"] {
    const merged = [...current];
    for (const item of incoming) {
      const key = `${item.role}|${item.company}|${item.startDate}|${item.endDate || ""}`.toLowerCase();
      const exists = merged.some(
        (entry) => `${entry.role}|${entry.company}|${entry.startDate}|${entry.endDate || ""}`.toLowerCase() === key
      );
      if (!exists) {
        merged.push(item);
      }
    }
    return merged;
  }

  private mergeEducationItems(
    current: CvProfileDto["education"],
    incoming: CvProfileDto["education"]
  ): CvProfileDto["education"] {
    const merged = [...current];
    for (const item of incoming) {
      const key = `${item.degree}|${item.school}|${item.endDate || ""}`.toLowerCase();
      const exists = merged.some((entry) => `${entry.degree}|${entry.school}|${entry.endDate || ""}`.toLowerCase() === key);
      if (!exists) {
        merged.push(item);
      }
    }
    return merged;
  }

  private mergePublications(
    current: NonNullable<CvProfileDto["publications"]>,
    incoming: NonNullable<CvProfileDto["publications"]>
  ): NonNullable<CvProfileDto["publications"]> {
    const merged = [...current];
    for (const item of incoming) {
      const key = `${item.title}|${item.year || ""}|${item.doi || ""}`.toLowerCase();
      const exists = merged.some(
        (entry) => `${entry.title}|${entry.year || ""}|${entry.doi || ""}`.toLowerCase() === key
      );
      if (!exists) {
        merged.push(item);
      }
    }
    return merged;
  }

  private mergeProjects(
    current: NonNullable<CvProfileDto["projects"]>,
    incoming: NonNullable<CvProfileDto["projects"]>
  ): NonNullable<CvProfileDto["projects"]> {
    const merged = [...current];
    for (const item of incoming) {
      const key = `${item.name}|${item.startDate || ""}|${item.url || ""}`.toLowerCase();
      const exists = merged.some(
        (entry) => `${entry.name}|${entry.startDate || ""}|${entry.url || ""}`.toLowerCase() === key
      );
      if (!exists) {
        merged.push(item);
      }
    }
    return merged;
  }

  private mergeStrings(current: string[], incoming: string[]): string[] {
    const seen = new Set(current.map((item) => item.toLowerCase()));
    const out = [...current];
    for (const item of incoming) {
      const key = item.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
    return out;
  }

  private applyJsonText(text: string): void {
    this.clearFeedback();
    try {
      const parsed = JSON.parse(text) as JsonValue;
      this.busy = true;
      this.api.validateCvHelperProfile(parsed as CvProfileDto).subscribe({
        next: (resp) => {
          this.busy = false;
          this.profile = resp.profile;
          this.validationErrors = resp.errors || [];
          this.profileJson = JSON.stringify(this.profile, null, 2);
          if (this.validationErrors.length) {
            this.error = this.i18n.t("cv.helper.status.importedJsonSchemaInvalid");
            this.setStep(3);
            return;
          }
          this.status = this.i18n.t("cv.helper.status.importedJsonValidated");
          this.setStep(2);
        },
        error: (err) => {
          this.busy = false;
          this.error = err?.message || this.i18n.t("cv.helper.status.invalidCvJsonPayload");
        }
      });
    } catch {
      this.error = this.i18n.t("cv.helper.status.invalidJsonFormat");
    }
  }

  syncJsonFromProfile(): void {
    this.profileJson = JSON.stringify(this.profile, null, 2);
  }

  private ensureIdentityDefaults(): void {
    const identity = this.profile.identity;

    if (!identity.fullName?.trim()) {
      identity.fullName = this.inferNameFromLinks();
    }
    if (!identity.title?.trim()) {
      identity.title = this.inferTitleFromData();
    }
    if (!identity.summary?.trim()) {
      identity.summary = this.inferSummaryFromData();
    }
  }

  private inferNameFromLinks(): string {
    const linkedin = this.extractNameFromProfileUrl(this.profile.identity.links?.linkedin);
    if (linkedin) return linkedin;
    const researchGate = this.extractNameFromProfileUrl(this.profile.identity.links?.researchgate);
    if (researchGate) return researchGate;
    return this.i18n.getLocale() === "en" ? "CV profile" : "Profil CV";
  }

  private inferTitleFromData(): string {
    const firstRole = (this.profile.experience?.[0]?.role || "").trim();
    if (firstRole) return firstRole;
    const firstDegree = (this.profile.education?.[0]?.degree || "").trim();
    if (firstDegree) return firstDegree;
    return this.i18n.getLocale() === "en" ? "Professional profile" : "Profil professionnel";
  }

  private inferSummaryFromData(): string {
    const parts: string[] = [];
    const title = (this.profile.identity.title || "").trim();
    const location = (this.profile.identity.location || "").trim();
    const firstExperience = this.profile.experience?.[0];
    const firstPublication = (this.profile.publications || [])[0];

    if (title) parts.push(title);
    if (location) parts.push(location);

    if (firstExperience) {
      const role = (firstExperience.role || "").trim();
      const company = (firstExperience.company || "").trim();
      if (role && company) parts.push(`${role} @ ${company}`);
      else if (role) parts.push(role);
    }

    if (firstPublication?.title?.trim()) {
      parts.push(firstPublication.title.trim());
    }

    const summary = parts.filter(Boolean).join(" - ").trim();
    if (summary) return summary;
    return this.i18n.getLocale() === "en"
      ? "Imported profile data from selected sources."
      : "Donnees de profil importees depuis les sources selectionnees.";
  }

  private extractNameFromProfileUrl(url?: string): string {
    const raw = (url || "").trim();
    if (!raw) return "";
    try {
      const parsed = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
      const segments = parsed.pathname
        .split("/")
        .map((segment) => segment.trim())
        .filter(Boolean);
      if (!segments.length) return "";

      let slug = segments[segments.length - 1];
      const inIndex = segments.findIndex((segment) => segment.toLowerCase() === "in");
      if (inIndex >= 0 && segments[inIndex + 1]) slug = segments[inIndex + 1];
      const profileIndex = segments.findIndex((segment) => segment.toLowerCase() === "profile");
      if (profileIndex >= 0 && segments[profileIndex + 1]) slug = segments[profileIndex + 1];

      slug = decodeURIComponent(slug)
        .replace(/\.[a-z0-9]+$/i, "")
        .replace(/[_-]+/g, " ")
        .replace(/\d+/g, " ")
        .replace(/\s+/g, " ")
        .trim();

      if (!slug) return "";
      const words = slug
        .split(" ")
        .map((word) => word.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ'.-]/g, ""))
        .filter((word) => word.length > 1)
        .slice(0, 3);

      if (words.length < 2) return "";
      return words.map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(" ");
    } catch {
      return "";
    }
  }

  private downloadBlob(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.rel = "noopener noreferrer";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  private inferLogoKey(value: string): string {
    const normalized = value
      .normalize("NFKD")
      .replace(/[^a-zA-Z0-9]+/g, " ")
      .toLowerCase();
    if (normalized.includes("universite cote d azur") || normalized.includes("universite d azur")) return "uca";
    if (normalized.includes("observatoire cote d azur") || normalized.includes("oca")) return "oca";
    if (normalized.includes("cnrs")) return "cnrs";
    if (normalized.includes("research") || normalized.includes("r d")) return "rnd";
    return "";
  }

  private clearFeedback(): void {
    this.status = "";
    this.error = "";
  }
}
