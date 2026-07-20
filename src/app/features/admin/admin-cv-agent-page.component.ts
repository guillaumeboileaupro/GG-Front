import { CommonModule } from "@angular/common";
import { Component, Inject, OnDestroy, OnInit, Optional } from "@angular/core";
import { DomSanitizer, SafeResourceUrl } from "@angular/platform-browser";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { I18nService } from "../../core/utils/i18n.service";
import { CvAgentTextKey, cvAgentText } from "./cv-agent.i18n";
import {
  CvAgentAnswerRequest,
  CvAgentLanguage,
  CvAgentModelOption,
  CvAgentService,
  CvAgentSessionDto,
  CvAgentSourceStatus,
  CvApplicationDto,
  CvApplicationStatus
} from "./cv-agent.service";

type CvApplicationForm = {
  company: string;
  role: string;
  offerUrl: string;
  offerText: string;
  cvLang: CvAgentLanguage;
  letterLang: CvAgentLanguage;
  includeLetter: boolean;
  variant: string;
};

type DownloadKind = "cv" | "letter" | "cv-tex" | "letter-tex";

@Component({
  selector: "app-admin-cv-agent-page",
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: "./admin-cv-agent-page.component.html",
  styleUrls: ["./admin-cv-agent-page.component.css"]
})
export class AdminCvAgentPageComponent implements OnInit, OnDestroy {
  readonly statuses: CvApplicationStatus[] = ["draft", "generated", "reviewed", "sent", "archived"];

  applications: CvApplicationDto[] = [];
  models: CvAgentModelOption[] = [];
  session: CvAgentSessionDto = this.emptySession();
  sourceStatus: CvAgentSourceStatus = this.emptySourceStatus();
  sourceArchiveFile: File | null = null;
  sourceImportDryRun = true;
  selectedId = "";
  selectedSelector = "";
  questionAnswers: Record<string, string> = {};
  reviseInstruction = "";
  loading = false;
  analyzing = false;
  answering = false;
  generating = false;
  revising = false;
  saving = false;
  chatBusy = false;
  publicBusy = false;
  importingSources = false;
  previewBusy = false;
  privateDetailsVisible = false;
  downloading: DownloadKind | "" = "";
  previewKind: "cv" | "letter" = "cv";
  previewUrl: SafeResourceUrl | null = null;
  error = "";
  status = "";
  chatInput = "";
  publicInstruction = "";
  form: CvApplicationForm = this.emptyForm();
  private previewObjectUrl = "";
  private readonly sanitizer: DomSanitizer | null;
  public readonly i18n: I18nService;

  constructor(
    private readonly cvAgent: CvAgentService,
    @Inject(DomSanitizer) sanitizerOrI18n: DomSanitizer | I18nService,
    @Optional() @Inject(I18nService) i18n?: I18nService
  ) {
    this.sanitizer = i18n ? (sanitizerOrI18n as DomSanitizer) : null;
    this.i18n = i18n || (sanitizerOrI18n as I18nService);
  }

  ngOnInit(): void {
    this.loadModels();
    this.load();
    this.loadSession();
  }

  ngOnDestroy(): void {
    this.clearPreview();
  }

  get selected(): CvApplicationDto | undefined {
    return this.applications.find((application) => application.id === this.selectedId);
  }

  get selectedModel(): CvAgentModelOption | undefined {
    return this.models.find((model) => model.selector === this.selectedSelector);
  }

  get canAnalyze(): boolean {
    return Boolean(
      this.form.company.trim() &&
        this.form.role.trim() &&
        this.form.offerText.trim().length >= 50 &&
        this.selectedSelector &&
        this.selectedModel?.configured &&
        !this.analyzing
    );
  }

  get hasAnsweredQuestions(): boolean {
    return Object.values(this.questionAnswers).some((answer) => answer.trim());
  }

  t(key: CvAgentTextKey, params?: Record<string, string>): string {
    return cvAgentText(this.i18n.getLocale(), key, params);
  }

  statusText(status: CvApplicationStatus): string {
    const keys: Record<CvApplicationStatus, CvAgentTextKey> = {
      draft: "statusDraft",
      generated: "statusGenerated",
      reviewed: "statusReviewed",
      sent: "statusSent",
      archived: "statusArchived"
    };
    return this.t(keys[status]);
  }

  sourceCount(kind: string): number {
    return this.sourceStatus.counts[kind] || 0;
  }

  selectSourceArchive(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.sourceArchiveFile = input.files?.[0] || null;
  }

  loadModels(): void {
    this.cvAgent.models().subscribe({
      next: (result) => {
        this.models = result.options;
        const preferred =
          this.models.find((model) => model.selector === result.active_selector && model.configured) ||
          this.models.find((model) => model.recommended && model.configured) ||
          this.models.find((model) => model.configured) ||
          this.models.find((model) => model.selector === result.active_selector) ||
          this.models[0];
        this.selectedSelector = preferred?.selector || "";
      },
      error: (error: unknown) => (this.error = this.errorMessage(error, "loadError"))
    });
  }

  loadSourceStatus(): void {
    this.cvAgent.sourceStatus().subscribe({
      next: (sourceStatus) => (this.sourceStatus = sourceStatus),
      error: (error: unknown) => (this.error = this.errorMessage(error, "loadError"))
    });
  }

  importSourceArchive(): void {
    if (!this.sourceArchiveFile || this.importingSources) return;
    if (!this.sourceImportDryRun && this.sourceStatus.total > 0) {
      const confirmed = window.confirm(`Remplacer le snapshot MongoDB actuel (${this.sourceStatus.total} fichiers) par l'archive "${this.sourceArchiveFile.name}" ?`);
      if (!confirmed) return;
    }
    this.importingSources = true;
    this.clearFeedback();
    this.cvAgent.importSourcesZip(this.sourceArchiveFile, this.sourceImportDryRun).subscribe({
      next: (result) => {
        if (result.status) this.sourceStatus = result.status;
        this.status = result.dryRun
          ? `Dry-run ZIP : ${result.imported} fichiers importables, ${result.facts} faits, ${result.competencies} compétences, ${result.skipped} ignorés.`
          : `Archive importée : ${result.imported} fichiers, ${result.facts} faits, ${result.competencies} compétences, ${result.skipped} ignorés.`;
        this.importingSources = false;
      },
      error: (error: unknown) => {
        this.error = this.errorMessage(error, "sourcesImportError");
        this.importingSources = false;
      }
    });
  }

  load(): void {
    this.loading = true;
    this.error = "";
    this.cvAgent.list().subscribe({
      next: (applications) => {
        this.applications = applications;
        if (!this.selectedId && applications.length) this.select(applications[0]);
        this.loading = false;
      },
      error: (error: unknown) => {
        this.error = this.errorMessage(error, "loadError");
        this.loading = false;
      }
    });
  }

  loadSession(): void {
    this.cvAgent.session().subscribe({
      next: (session) => {
        this.session = session;
        if (session.sourceStatus) this.sourceStatus = session.sourceStatus;
      },
      error: (error: unknown) => (this.error = this.errorMessage(error, "loadError"))
    });
  }

  sendChat(): void {
    const message = this.chatInput.trim();
    if (!message || this.chatBusy) return;
    this.chatBusy = true;
    this.clearFeedback();
    this.cvAgent.chat(message, this.selectedSelector || undefined, this.selected?.agentRunId).subscribe({
      next: (session) => {
        this.session = session;
        if (session.sourceStatus) this.sourceStatus = session.sourceStatus;
        this.chatInput = "";
        this.chatBusy = false;
      },
      error: (error: unknown) => {
        this.error = this.errorMessage(error, "chatError");
        this.chatBusy = false;
      }
    });
  }

  clearChat(): void {
    if (!window.confirm(this.t("clearChatConfirm"))) return;
    this.chatBusy = true;
    this.clearFeedback();
    this.cvAgent.clearSession().subscribe({
      next: (session) => {
        this.session = session;
        if (session.sourceStatus) this.sourceStatus = session.sourceStatus;
        this.chatBusy = false;
        this.status = this.t("chatClearedSuccess");
      },
      error: (error: unknown) => {
        this.error = this.errorMessage(error, "chatError");
        this.chatBusy = false;
      }
    });
  }

  previewText(value: string, maxLength = 320): string {
    const text = value.trim();
    if (this.privateDetailsVisible || text.length <= maxLength) return text;
    return `${text.slice(0, maxLength).trim()}...`;
  }

  analyze(): void {
    if (!this.canAnalyze) return;
    this.analyzing = true;
    this.clearFeedback();
    this.cvAgent
      .analyze({
        company: this.form.company.trim(),
        role: this.form.role.trim(),
        offerUrl: this.form.offerUrl.trim() || undefined,
        offerText: this.form.offerText.trim(),
        selector: this.selectedSelector,
        variant: this.form.variant,
        cvLang: this.form.cvLang,
        includeLetter: this.form.includeLetter,
        letterLang: this.form.letterLang
      })
      .subscribe({
        next: (application) => {
          this.upsert(application);
          this.select(application);
          if (application.sourceStatus) this.sourceStatus = application.sourceStatus;
          this.form = this.emptyForm();
          this.analyzing = false;
          this.status = this.t("analysisSuccess");
        },
        error: (error: unknown) => {
          this.error = this.errorMessage(error, "analysisError");
          this.analyzing = false;
        }
      });
  }

  answerSelected(): void {
    const application = this.selected;
    if (!application || this.answering) return;
    const answers: CvAgentAnswerRequest[] = application.questions
      .map((question) => ({
        questionId: question.questionId,
        question: question.question,
        answer: (this.questionAnswers[this.questionKey(question)] || "").trim()
      }))
      .filter((item) => item.answer);
    if (!answers.length) return;
    this.answering = true;
    this.clearFeedback();
    this.cvAgent.answer(application.id, answers, this.selectedSelector || application.selector).subscribe({
      next: (updated) => {
        this.upsert(updated);
        this.select(updated);
        this.answering = false;
        this.status = this.t("answersSuccess");
      },
      error: (error: unknown) => {
        this.error = this.errorMessage(error, "answersError");
        this.answering = false;
      }
    });
  }

  generateSelected(): void {
    const application = this.selected;
    if (!application || this.generating) return;
    if (!window.confirm(this.t("generateConfirm"))) return;
    this.generating = true;
    this.clearFeedback();
    this.cvAgent
      .generate(application.id, {
        selector: this.selectedSelector || application.selector,
        cvLang: application.cvLang,
        includeLetter: application.includeLetter,
        letterLang: application.letterLang
      })
      .subscribe({
        next: (updated) => {
          this.upsert(updated);
          this.select(updated);
          this.generating = false;
          this.status = this.t("generatedSuccess");
          this.previewGeneratedDocument(updated);
        },
        error: (error: unknown) => {
          this.error = this.errorMessage(error, "generationError");
          this.generating = false;
        }
      });
  }

  reviseSelected(): void {
    const application = this.selected;
    const instruction = this.reviseInstruction.trim();
    if (!application || !instruction || this.revising) return;
    this.revising = true;
    this.clearFeedback();
    this.cvAgent
      .revise(application.id, {
        instruction,
        selector: this.selectedSelector || application.selector,
        cvLang: application.cvLang,
        includeLetter: application.includeLetter,
        letterLang: application.letterLang
      })
      .subscribe({
        next: (updated) => {
          this.upsert(updated);
          this.select(updated);
          this.reviseInstruction = "";
          this.revising = false;
          this.status = this.t("revisedSuccess");
          this.previewGeneratedDocument(updated);
        },
        error: (error: unknown) => {
          this.error = this.errorMessage(error, "revisionError");
          this.revising = false;
        }
      });
  }

  select(application: CvApplicationDto): void {
    this.selectedId = application.id;
    if (application.selector) this.selectedSelector = application.selector;
    if (application.sourceStatus) this.sourceStatus = application.sourceStatus;
    this.questionAnswers = {};
    this.reviseInstruction = "";
    this.clearPreview();
    this.clearFeedback();
  }

  updateSelected(): void {
    const application = this.selected;
    if (!application || this.saving) return;
    this.saving = true;
    this.clearFeedback();
    this.cvAgent.update(application.id, { status: application.status, notes: application.notes }).subscribe({
      next: (updated) => {
        this.upsert(updated);
        this.saving = false;
        this.status = this.t("savedSuccess");
      },
      error: (error: unknown) => {
        this.error = this.errorMessage(error, "updateError");
        this.saving = false;
      }
    });
  }

  previewCv(application: CvApplicationDto): void {
    this.previewPdf(application, "cv");
  }

  previewLetter(application: CvApplicationDto): void {
    this.previewPdf(application, "letter");
  }

  previewGeneratedDocument(application: CvApplicationDto): void {
    if (application.includeLetter && application.letterDownloadReady) {
      this.previewLetter(application);
      return;
    }
    this.previewCv(application);
  }

  previewPdf(application: CvApplicationDto, kind: "cv" | "letter"): void {
    if (this.previewBusy) return;
    if (kind === "cv" && !application.cvDownloadReady) return;
    if (kind === "letter" && !application.letterDownloadReady) return;
    this.previewBusy = true;
    this.previewKind = kind;
    const request = kind === "cv" ? this.cvAgent.downloadCv(application.id) : this.cvAgent.downloadLetter(application.id);
    request.subscribe({
      next: (blob) => {
        this.clearPreview();
        this.previewObjectUrl = URL.createObjectURL(blob);
        this.previewUrl = this.sanitizer
          ? this.sanitizer.bypassSecurityTrustResourceUrl(this.previewObjectUrl)
          : (this.previewObjectUrl as unknown as SafeResourceUrl);
        this.previewBusy = false;
      },
      error: (error: unknown) => {
        this.error = this.errorMessage(error, "downloadError");
        this.previewBusy = false;
      }
    });
  }

  download(application: CvApplicationDto, kind: DownloadKind): void {
    if (this.downloading) return;
    this.downloading = kind;
    this.clearFeedback();
    const request = kind === "cv"
      ? this.cvAgent.downloadCv(application.id)
      : kind === "letter"
        ? this.cvAgent.downloadLetter(application.id)
        : kind === "cv-tex"
          ? this.cvAgent.downloadCvTex(application.id)
          : this.cvAgent.downloadLetterTex(application.id);
    request.subscribe({
      next: (blob) => {
        const isTex = kind.endsWith("-tex");
        const isCv = kind.startsWith("cv");
        const suffix = isCv ? "CV" : "lettre";
        this.downloadBlob(
          blob,
          `${this.slug(application.company)}-${this.slug(application.role)}-${suffix}.${isTex ? "tex" : "pdf"}`
        );
        this.downloading = "";
      },
      error: (error: unknown) => {
        this.error = this.errorMessage(error, "downloadError");
        this.downloading = "";
      }
    });
  }

  proposePublicProfile(): void {
    if (this.publicBusy || (!this.publicInstruction.trim() && !this.session.messages.length)) return;
    this.publicBusy = true;
    this.clearFeedback();
    this.cvAgent.proposePublicProfile(this.publicInstruction.trim(), this.selectedSelector || undefined).subscribe({
      next: (session) => {
        this.session = {
          ...session,
          messages: session.messages.length ? session.messages : this.session.messages
        };
        if (session.sourceStatus) this.sourceStatus = session.sourceStatus;
        this.publicBusy = false;
        this.status = this.t("publicProposalSuccess");
      },
      error: (error: unknown) => {
        this.error = this.errorMessage(error, "publicProposalError");
        this.publicBusy = false;
      }
    });
  }

  applyPublicProfile(): void {
    if (!this.session.pendingPublicProfile || this.publicBusy) return;
    if (!window.confirm(this.t("applyPublicConfirm"))) return;
    this.publicBusy = true;
    this.clearFeedback();
    this.cvAgent.applyPublicProfile().subscribe({
      next: () => {
        this.session = { ...this.session, pendingPublicProfile: null, pendingPublicProfileSummary: "" };
        this.publicInstruction = "";
        this.publicBusy = false;
        this.status = this.t("publicAppliedSuccess");
      },
      error: (error: unknown) => {
        this.error = this.errorMessage(error, "publicApplyError");
        this.publicBusy = false;
      }
    });
  }

  remove(application: CvApplicationDto): void {
    const confirmation = this.t("deleteConfirm", { role: application.role, company: application.company });
    if (!window.confirm(confirmation)) return;
    this.cvAgent.remove(application.id).subscribe({
      next: () => {
        this.applications = this.applications.filter((item) => item.id !== application.id);
        this.selectedId = this.applications[0]?.id || "";
        this.clearPreview();
        this.status = this.t("deletedSuccess");
      },
      error: (error: unknown) => (this.error = this.errorMessage(error, "deleteError"))
    });
  }

  questionKey(question: { source: string; questionId?: number; question: string }): string {
    return `${question.source}:${question.questionId ?? question.question}`;
  }

  trackByApplicationId(_index: number, application: CvApplicationDto): string {
    return application.id;
  }

  trackByMessage(index: number): number {
    return index;
  }

  private upsert(application: CvApplicationDto): void {
    this.applications = [application, ...this.applications.filter((item) => item.id !== application.id)];
  }

  private clearFeedback(): void {
    this.error = "";
    this.status = "";
  }

  private clearPreview(): void {
    if (this.previewObjectUrl) URL.revokeObjectURL(this.previewObjectUrl);
    this.previewObjectUrl = "";
    this.previewUrl = null;
  }

  private emptySourceStatus(): CvAgentSourceStatus {
    return { total: 0, counts: {}, repository: "", branch: "", commitSha: "", importedAt: "" };
  }

  private emptySession(): CvAgentSessionDto {
    return { messages: [], pendingPublicProfileSummary: "", pendingPublicProfile: null };
  }

  private emptyForm(): CvApplicationForm {
    return {
      company: "",
      role: "",
      offerUrl: "",
      offerText: "",
      cvLang: "fr",
      letterLang: "fr",
      includeLetter: true,
      variant: "auto"
    };
  }

  private errorMessage(error: unknown, fallback: CvAgentTextKey): string {
    const value = error as { message?: string; error?: { message?: string } };
    return value?.error?.message || value?.message || this.t(fallback);
  }

  private downloadBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  private slug(value: string): string {
    return value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "document";
  }
}
