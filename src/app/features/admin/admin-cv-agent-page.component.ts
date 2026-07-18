import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { I18nService } from "../../core/utils/i18n.service";
import { CvAgentTextKey, cvAgentText } from "./cv-agent.i18n";
import {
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
  language: string;
};

type DownloadKind = "cv" | "letter";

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
  session: CvAgentSessionDto = this.emptySession();
  selectedId = "";
  loading = false;
  generating = false;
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
    this.load();
    this.loadSession();
  }

  get selected(): CvApplicationDto | undefined {
    return this.applications.find((application) => application.id === this.selectedId);
  }

  get canGenerate(): boolean {
    return Boolean(
      this.form.company.trim() &&
        this.form.role.trim() &&
        this.form.offerText.trim().length >= 50 &&
        !this.generating
    );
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

  load(): void {
    this.loading = true;
    this.error = "";
    this.cvAgent.list().subscribe({
      next: (applications) => {
        this.applications = applications;
        if (!this.selectedId && applications.length) this.selectedId = applications[0].id;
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
    this.cvAgent.chat(message).subscribe({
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

  generate(): void {
    if (!this.canGenerate) return;
    this.generating = true;
    this.clearFeedback();
    this.cvAgent
      .generate({
        company: this.form.company.trim(),
        role: this.form.role.trim(),
        offerUrl: this.form.offerUrl.trim() || undefined,
        offerText: this.form.offerText.trim(),
        language: this.form.language
      })
      .subscribe({
        next: (application) => {
          this.applications = [application, ...this.applications.filter((item) => item.id !== application.id)];
          this.selectedId = application.id;
          this.form = this.emptyForm();
          this.generating = false;
          this.status = this.t("generatedSuccess");
        },
        error: (error: unknown) => {
          this.error = this.errorMessage(error, "generationError");
          this.generating = false;
        }
      });
  }

  select(application: CvApplicationDto): void {
    this.selectedId = application.id;
    this.clearFeedback();
  }

  updateSelected(): void {
    const application = this.selected;
    if (!application || this.saving) return;
    this.saving = true;
    this.clearFeedback();
    this.cvAgent.update(application.id, { status: application.status, notes: application.notes }).subscribe({
      next: (updated) => {
        this.applications = this.applications.map((item) => (item.id === updated.id ? updated : item));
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
    const request = kind === "cv" ? this.cvAgent.downloadCv(application.id) : this.cvAgent.downloadLetter(application.id);
    request.subscribe({
      next: (blob) => {
        const suffix = kind === "cv" ? "CV" : "lettre";
        this.downloadBlob(blob, `${this.slug(application.company)}-${this.slug(application.role)}-${suffix}.pdf`);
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
    this.cvAgent.proposePublicProfile(this.publicInstruction.trim()).subscribe({
      next: (session) => {
        this.session = session;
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

  trackByApplicationId(_index: number, application: CvApplicationDto): string {
    return application.id;
  }

  trackByMessage(index: number): number {
    return index;
  }

  private clearFeedback(): void {
    this.error = "";
    this.status = "";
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
      language: "fr"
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
