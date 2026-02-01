import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { Component, OnDestroy, OnInit } from "@angular/core";
import { ApiService } from "../../core/api/api.service";
import {
  GmailDraftDto,
  GmailLabelDto,
  GmailMessageDto,
  GmailMessageListItemDto,
  GmailThreadDto,
  MailUploadDto
} from "personal-cloud-shared";
 

@Component({
  selector: "app-mail",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "./mail.component.html",
  styleUrls: ["./mail.component.css"]
})
export class MailComponent implements OnInit, OnDestroy {
  labels: GmailLabelDto[] = [];
  messages: GmailMessageListItemDto[] = [];
  thread?: GmailThreadDto;
  drafts: GmailDraftDto[] = [];
  selectedLabel = "INBOX";
  nextPageToken = "";
  loading = false;
  error = "";
  connected = false;
  view: "inbox" | "drafts" = "inbox";

  searchQuery = "";

  composeOpen = false;
  composeMode: "new" | "reply" | "replyAll" | "forward" | "draft" = "new";
  composeTo = "";
  composeCc = "";
  composeBcc = "";
  composeSubject = "";
  composeBody = "";
  composeDraftId: string | null = null;
  attachments: MailUploadDto[] = [];
  labelDraft = "";
  activeLabelIds = new Set<string>();

  searchHints = ["from:", "subject:", "has:attachment", "label:"];

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    window.addEventListener("message", this.oauthListener);
    this.bootstrapMail();
  }

  ngOnDestroy(): void {
    window.removeEventListener("message", this.oauthListener);
  }

  bootstrapMail() {
    this.api.issueMailCsrfToken().subscribe({
      next: (resp) => {
        this.api.setMailCsrfToken(resp.token);
        this.connected = true;
        this.loadLabels();
        this.loadMessages();
      },
      error: () => {
        this.connected = false;
      }
    });
  }

  connectGoogle() {
    this.error = "";
    const popup = window.open("about:blank", "gmail_oauth", "width=520,height=640");
    this.api.startGoogleOAuth().subscribe({
      next: ({ url }) => {
        if (!popup) {
          window.location.href = url;
          return;
        }
        popup.location.href = url;
        const timer = window.setInterval(() => {
          if (popup.closed) {
            window.clearInterval(timer);
            this.bootstrapMail();
          }
        }, 500);
      },
      error: () => {
        try {
          popup?.close();
        } catch {
          // noop
        }
        this.connected = false;
        this.error = "Connexion Google requise.";
      }
    });
  }

  loadLabels() {
    this.api.listGmailLabels().subscribe({
      next: (labels) => (this.labels = labels || []),
      error: () => {
        this.connected = false;
        this.error = "Connexion Google requise.";
      }
    });
  }

  loadMessages(pageToken = "") {
    this.loading = true;
    this.error = "";
    this.api.listGmailMessages({ label: this.selectedLabel, pageToken, q: this.searchQuery }).subscribe({
      next: (resp) => {
        this.messages = resp.items || [];
        this.nextPageToken = resp.nextPageToken || "";
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.connected = false;
        this.error = "Impossible de charger les messages.";
      }
    });
  }

  openThread(item: GmailMessageListItemDto) {
    this.api.getGmailThread(item.threadId).subscribe({
      next: (thread) => {
        this.thread = thread;
        const last = thread.messages[thread.messages.length - 1];
        this.activeLabelIds = new Set(last?.labelIds || []);
      },
      error: () => (this.error = "Impossible de charger la conversation.")
    });
  }

  search() {
    this.loadMessages();
  }

  nextPage() {
    if (!this.nextPageToken) return;
    this.loadMessages(this.nextPageToken);
  }

  openCompose(mode: "new" | "reply" | "replyAll" | "forward" | "draft" = "new", message?: GmailMessageDto) {
    this.composeOpen = true;
    this.composeMode = mode;
    this.composeDraftId = null;
    this.attachments = [];
    this.composeBody = "";
    this.composeSubject = "";
    this.composeTo = "";
    this.composeCc = "";
    this.composeBcc = "";

    if (message) {
      if (mode === "reply") {
        this.composeTo = message.from || "";
        this.composeSubject = `Re: ${message.subject || ""}`.trim();
      }
      if (mode === "replyAll") {
        this.composeTo = message.from || "";
        this.composeCc = message.cc || "";
        this.composeSubject = `Re: ${message.subject || ""}`.trim();
      }
      if (mode === "forward") {
        this.composeSubject = `Fwd: ${message.subject || ""}`.trim();
        this.composeBody = message.bodyText || "";
      }
    }
  }

  closeCompose() {
    this.composeOpen = false;
  }

  sendCompose() {
    const payload = this.composePayload();
    if (this.composeMode === "draft" && this.composeDraftId) {
      this.api.sendDraft(this.composeDraftId).subscribe({
        next: () => {
          this.composeOpen = false;
          this.loadMessages();
        },
        error: () => (this.error = "Envoi du brouillon impossible.")
      });
      return;
    }
    if (this.composeMode === "reply" || this.composeMode === "replyAll") {
      const threadId = this.thread?.id;
      const messageId = this.thread?.messages?.[this.thread.messages.length - 1]?.id;
      this.api
        .replyGmail({
          threadId,
          messageId,
          replyAll: this.composeMode === "replyAll",
          ...payload
        })
        .subscribe({
          next: () => {
            this.composeOpen = false;
            this.loadMessages();
          },
          error: () => (this.error = "Reponse impossible.")
        });
      return;
    }
    if (this.composeMode === "forward") {
      const messageId = this.thread?.messages?.[this.thread.messages.length - 1]?.id;
      this.api.forwardGmail({ messageId, ...payload }).subscribe({
        next: () => {
          this.composeOpen = false;
          this.loadMessages();
        },
        error: () => (this.error = "Transfert impossible.")
      });
      return;
    }
    this.api.sendGmail(payload).subscribe({
      next: () => {
        this.composeOpen = false;
        this.loadMessages();
      },
      error: () => (this.error = "Envoi impossible.")
    });
  }

  saveDraft() {
    const payload = this.composePayload();
    if (this.composeDraftId) {
      this.api.updateDraft(this.composeDraftId, payload).subscribe({
        next: () => this.loadDrafts(),
        error: () => (this.error = "Mise a jour du brouillon impossible.")
      });
      return;
    }
    this.api.createDraft(payload).subscribe({
      next: () => this.loadDrafts(),
      error: () => (this.error = "Creation du brouillon impossible.")
    });
  }

  loadDrafts() {
    this.view = "drafts";
    this.api.listDrafts().subscribe({
      next: (drafts) => (this.drafts = drafts || []),
      error: () => (this.error = "Impossible de charger les brouillons.")
    });
  }

  openDraft(draft: GmailDraftDto) {
    this.api.getDraft(draft.id).subscribe({
      next: (full) => {
        this.composeOpen = true;
        this.composeMode = "draft";
        this.composeDraftId = full.id;
        this.composeSubject = full.message.subject || "";
        this.composeBody = full.message.bodyText || "";
        this.composeTo = full.message.to || "";
        this.composeCc = full.message.cc || "";
        this.composeBcc = full.message.bcc || "";
        this.attachments = [];
      },
      error: () => (this.error = "Impossible d'ouvrir le brouillon.")
    });
  }

  deleteDraft(draft: GmailDraftDto) {
    this.api.deleteDraft(draft.id).subscribe({
      next: () => this.loadDrafts(),
      error: () => (this.error = "Suppression du brouillon impossible.")
    });
  }

  selectLabel(label: GmailLabelDto) {
    this.view = "inbox";
    this.selectedLabel = label.id;
    this.loadMessages();
  }

  toggleLabelOnThread(label: GmailLabelDto) {
    const messageId = this.thread?.messages?.[this.thread.messages.length - 1]?.id;
    if (!messageId) return;
    const has = this.activeLabelIds.has(label.id);
    const action = has ? "removeLabels" : "applyLabels";
    this.api.modifyGmail({ action, messageIds: [messageId], labelIds: [label.id] }).subscribe({
      next: () => {
        if (has) this.activeLabelIds.delete(label.id);
        else this.activeLabelIds.add(label.id);
      },
      error: () => (this.error = "Label impossible.")
    });
  }

  createLabel() {
    const name = this.labelDraft.trim();
    if (!name) return;
    this.api.createGmailLabel({ name }).subscribe({
      next: (label) => {
        this.labels = [...this.labels, label];
        this.labelDraft = "";
      },
      error: () => (this.error = "Creation label impossible.")
    });
  }

  applyAction(action: string, messageId?: string) {
    const id = messageId || this.thread?.messages?.[this.thread.messages.length - 1]?.id;
    if (!id) return;
    this.api.modifyGmail({ action, messageIds: [id] }).subscribe({
      next: () => this.loadMessages(),
      error: () => (this.error = "Action impossible.")
    });
  }

  toggleStar(item: GmailMessageListItemDto) {
    const action = item.starred ? "unstar" : "star";
    this.applyAction(action, item.id);
  }

  toggleRead(item: GmailMessageListItemDto) {
    const action = item.unread ? "markRead" : "markUnread";
    this.applyAction(action, item.id);
  }

  onUpload(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) return;
    const files = Array.from(input.files);
    files.forEach((file) => {
      this.api.uploadMailAttachment(file).subscribe({
        next: (resp) => {
          this.attachments = [...this.attachments, resp];
        },
        error: () => (this.error = "Upload impossible.")
      });
    });
    input.value = "";
  }

  downloadAttachment(messageId: string, attachmentId: string, filename: string) {
    this.api.downloadMailAttachment(messageId, attachmentId).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename || "attachment";
        a.click();
        URL.revokeObjectURL(url);
      },
      error: () => (this.error = "Telechargement impossible.")
    });
  }

  private composePayload() {
    return {
      to: this.splitEmails(this.composeTo),
      cc: this.splitEmails(this.composeCc),
      bcc: this.splitEmails(this.composeBcc),
      subject: this.composeSubject,
      bodyText: this.composeBody,
      attachmentIds: this.attachments.map((att) => att.id)
    };
  }

  private splitEmails(value: string) {
    return value
      .split(/[;,]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  addSearchToken(token: string) {
    if (!this.searchQuery.includes(token)) {
      this.searchQuery = `${this.searchQuery} ${token}`.trim();
    }
  }

  private oauthListener = (event: MessageEvent) => {
    if (event.origin !== window.location.origin) return;
    const data = event.data as { type?: string; status?: string };
    if (data?.type !== "google-oauth") return;
    if (data.status === "ok") {
      this.connected = true;
      this.bootstrapMail();
      return;
    }
    this.connected = false;
    this.error = "Connexion Google requise.";
  };
}
