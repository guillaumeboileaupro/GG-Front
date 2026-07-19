import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { I18nService } from "../../core/utils/i18n.service";
import { CvAgentTextKey, cvAgentText } from "./cv-agent.i18n";
import {
  CvAgentAnswerRequest,
  CvAgentKnowledgeDto,
  CvAgentLanguage,
  CvAgentModelOption,
  CvAgentService,
  CvAgentSessionDto,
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

type DownloadKind = "cv" | "letter" | "cv-source" | "letter-source";

@Component({
  selector: "app-admin-cv-agent-page",
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: "./admin-cv-agent-page.component.html",
  styleUrls: ["./admin-cv-agent-page.component.css"]
})
export class AdminCvAgentPageComponent implements OnInit {
  readonly statuses: CvApplicationStatus[] = ["draft", "generated", "reviewed", "sent", "archived"];

  applications: CvApplicationDto[] = [];
  models: CvAgentModelOption[] = [];
  session: CvAgentSessionDto = this.emptySession();
  knowledge: CvAgentKnowledgeDto = this.emptyKnowledge();
  selectedId = "";
  selectedSelector = "";
  questionAnswers: Record<string, string> = {};
  reviseInstruction = "";
  loading = false;
  knowledgeBusy = false;
  analyzing = false;
  answering = false;
  generating = false;
  revising = false;
  saving = false;
  chatBusy = false;
  publicBusy = false;
  downloading: DownloadKind | "" = "";
  error = "";
  status = "";
  chatInput = "";
  publicInstruction = "";
  form: CvApplicationForm = this.emptyForm();

  constructor(private readonly cvAgent: CvAgentService, public readonly i18n: I18nService) {}

  ngOnInit(): void {
    this.loadModels();
    this.loadKnowledge();
    this.load();
    this.loadSession();
  }

  get selected(): CvApplicationDto | undefined {
    return this.applications.find((application) => application.id === this.selectedId);
  }

  get selectedModel(): CvAgentModelOption | undefined {
    return this.models.find((model) => model.selector === this.selectedSelector);
  }

  get canAnalyze(): boolean {
    const knowledgeReady = !this.knowledge.sourceRoot || this.knowledge.sourceAvailable;
    return Boolean(
      this.form.company.trim() &&
        this.form.role.trim() &&
        this.form.offerText.trim().length >= 50 &&
        this.selectedSelector &&
        this.selectedModel?.configured &&
        knowledgeReady &&
        !this.analyzing
    );
  }

  get hasAnsweredQuestions(): boolean {
    return Object.values(this.questionAnswers).some((answer) => answer.trim());
  }

  get activityText(): string {
    if (this.knowledgeBusy) return this.t("activityImport");
    if (this.analyzing) return this.t("activityAnalyze");
    if (this.answering) return this.t("activityRecalculate");
    if (this.generating) return this.t("activityGenerate");
    if (this.revising) return this.t("activityRevise");
    if (this.chatBusy) return this.t("activityChat");
    return this.t("activityReady");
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

  loadKnowledge(): void {
    const knowledgeLoader = (this.cvAgent as unknown as { knowledge?: CvAgentService["knowledge"] }).knowledge;
    if (typeof knowledgeLoader !== "function") {
      this.knowledge = { ...this.knowledge, sourceAvailable: true };
      return;
    }
    this.knowledgeBusy = true;
    knowledgeLoader.call(this.cvAgent).subscribe({
      next: (knowledge) => {
        this.knowledge = knowledge;
        this.knowledgeBusy = false;
      },
      error: (error: unknown) => {
        this.error = this.errorMessage(error, "knowledgeError");
        this.knowledgeBusy = false;
      }
    });
  }

  reimportKnowledge(): void {
    if (this.knowledgeBusy) return;
    this.knowledgeBusy = true;
    this.clearFeedback();
    this.cvAgent.reimportKnowledge().subscribe({
      next: (knowledge) => {
        this.knowledge = knowledge;
        this.knowledgeBusy = false;
        this.status = this.t("knowledgeImported");
      },
      error: (error: unknown) => {
        this.error = this.errorMessage(error, "knowledgeError");
        this.knowledgeBusy = false;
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
      next: (session) => (this.session = session),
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
        this.chatBusy = false;
        this.status = this.t("chatClearedSuccess");
      },
      error: (error: unknown) => {
        this.error = this.errorMessage(error, "chatError");
        this.chatBusy = false;
      }
    });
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
    this.questionAnswers = {};
    this.reviseInstruction = "";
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

  download(application: CvApplicationDto, kind: DownloadKind): void {
    if (this.downloading) return;
    this.downloading = kind;
    this.clearFeedback();
    const request =
      kind === "cv"
        ? this.cvAgent.downloadCv(application.id)
        : kind === "letter"
          ? this.cvAgent.downloadLetter(application.id)
          : kind === "cv-source"
            ? this.cvAgent.downloadCvSource(application.id)
            : this.cvAgent.downloadLetterSource(application.id);
    request.subscribe({
      next: (blob) => {
        const source = kind.endsWith("source");
        const letter = kind.startsWith("letter");
        const suffix = letter ? "lettre" : "CV";
        const extension = source ? "tex" : "pdf";
        this.downloadBlob(blob, `${this.slug(application.company)}-${this.slug(application.role)}-${suffix}.${extension}`);
        this.downloading = "";
      },
      error: (error: unknown) => {
        this.error = this.errorMessage(error, "downloadError");
        this.downloading = "";
      }
    });
  }

  previewCv(application: CvApplicationDto): void {
    if (this.downloading || !application.cvDownloadReady) return;
    this.downloading = "cv";
    this.cvAgent.downloadCv(application.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        window.open(url, "_blank", "noopener,noreferrer");
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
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

  private emptySession(): CvAgentSessionDto {
    return { messages: [], pendingPublicProfileSummary: "", pendingPublicProfile: null };
  }

  private emptyKnowledge(): CvAgentKnowledgeDto {
    return {
      ownerOnly: true,
      ownerEmail: "",
      sourceRoot: "",
      sourceAvailable: false,
      schemaVersion: 0,
      sourceDigest: "",
      competencies: 0,
      experiences: 0,
      education: 0,
      projects: 0,
      researchOutputs: 0,
      memoryFacts: 0,
      historicalCvs: 0,
      sourceDocuments: 0,
      initializedAt: "",
      updatedAt: ""
    };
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
    return error instanceof Error && error.message ? error.message : this.t(fallback);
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
