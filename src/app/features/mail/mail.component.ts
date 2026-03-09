import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { Component, OnDestroy, OnInit } from "@angular/core";
import { ActivatedRoute, Router } from "@angular/router";
import { Subscription } from "rxjs";
import { ApiService } from "../../core/api/api.service";
import { I18nService } from "../../core/utils/i18n.service";
import {
  GmailDraftDto,
  GmailLabelDto,
  GmailMessageDto,
  GmailMessageListItemDto,
  GmailThreadDto,
  MailUploadDto,
  MailAccountDto,
  CreateImapAccountDto
} from "personal-cloud-shared";

type ImapTestStatus = "idle" | "testing" | "ok" | "error";
type ComposeQueryPayload = { to: string; subject: string; body: string };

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
  accounts: MailAccountDto[] = [];
  selectedAccountId = "";
  selectedAccount?: MailAccountDto;
  showImapForm = false;
  imapForm: CreateImapAccountDto = {
    label: "",
    email: "",
    username: "",
    password: "",
    imapHost: "",
    imapPort: 993,
    imapSecure: true,
    smtpHost: "",
    smtpPort: 587,
    smtpSecure: false,
    smtpUsername: "",
    smtpPassword: ""
  };
  imapTestStatus: ImapTestStatus = "idle";
  imapTestMessage = "";
  sending = false;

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
  composeStatus = "";

  searchHints: string[] = [];
  private composeQueryPending: ComposeQueryPayload | null = null;
  private localeSub?: Subscription;

  constructor(
    private api: ApiService,
    private route: ActivatedRoute,
    private router: Router,
    public i18n: I18nService
  ) {}

  ngOnInit(): void {
    this.captureComposeQueryParams();
    this.refreshSearchHints();
    this.localeSub = this.i18n.locale$.subscribe(() => this.refreshSearchHints());
    window.addEventListener("message", this.oauthListener);
    this.bootstrapMail();
  }

  ngOnDestroy(): void {
    window.removeEventListener("message", this.oauthListener);
    this.localeSub?.unsubscribe();
  }

  bootstrapMail() {
    this.api.issueMailCsrfToken().subscribe({
      next: (resp) => {
        this.api.setMailCsrfToken(resp.token);
        this.loadAccounts();
      },
      error: () => {
        this.connected = false;
      }
    });
  }

  connectGoogle() {
    this.error = "";
    window.location.href = this.api.googleAuthStartPath();
  }

  loadAccounts() {
    this.api.listMailAccounts().subscribe({
      next: (accounts) => {
        this.accounts = accounts || [];
        this.connected = this.accounts.length > 0;
        const stored = this.restoreSelectedAccountId();
        const defaultAccount = this.accounts.find((acc) => acc.isDefault) ?? this.accounts[0];
        const target = this.accounts.find((acc) => acc.id === stored) ?? defaultAccount;
        if (target) {
          this.selectAccount(target);
          this.tryApplyComposeQuery();
        } else {
          this.selectedAccount = undefined;
          this.selectedAccountId = "";
          this.labels = [];
          this.messages = [];
          this.thread = undefined;
        }
      },
      error: () => {
        this.connected = false;
      }
    });
  }

  selectAccount(account: MailAccountDto) {
    this.selectedAccount = account;
    this.selectedAccountId = account.id;
    this.persistSelectedAccountId(account.id);
    this.error = "";
    this.selectedLabel = "INBOX";
    this.view = "inbox";
    this.thread = undefined;
    this.drafts = [];
    this.loadLabels();
    this.loadMessages();
  }

  toggleImapForm() {
    if (this.showImapForm) {
      this.closeImapForm();
    } else {
      this.openImapForm();
    }
  }

  openImapForm() {
    this.showImapForm = true;
    this.resetImapTest();
  }

  closeImapForm() {
    this.showImapForm = false;
    this.resetImapTest();
  }

  resetImapTest() {
    this.imapTestStatus = "idle";
    this.imapTestMessage = "";
  }

  imapFormValid() {
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.imapForm.email || "");
    const imapHostOk = Boolean(this.imapForm.imapHost?.trim());
    const smtpHostOk = Boolean(this.imapForm.smtpHost?.trim());
    const imapPortOk = Number.isFinite(Number(this.imapForm.imapPort)) && Number(this.imapForm.imapPort) > 0;
    const smtpPortOk = Number.isFinite(Number(this.imapForm.smtpPort)) && Number(this.imapForm.smtpPort) > 0;
    return emailOk && imapHostOk && smtpHostOk && imapPortOk && smtpPortOk;
  }

  testImapSmtp() {
    this.error = "";
    if (!this.imapFormValid()) {
      this.imapTestStatus = "error";
      this.imapTestMessage = this.i18n.t("mail.imap.invalid");
      return;
    }
    this.imapTestStatus = "testing";
    this.imapTestMessage = this.i18n.t("mail.imap.testing");
    const payload = {
      imap: {
        host: this.imapForm.imapHost,
        port: Number(this.imapForm.imapPort || 0),
        secure: Boolean(this.imapForm.imapSecure),
        username: this.imapForm.username,
        password: this.imapForm.password
      },
      smtp: {
        host: this.imapForm.smtpHost,
        port: Number(this.imapForm.smtpPort || 0),
        secure: Boolean(this.imapForm.smtpSecure),
        username: this.imapForm.smtpUsername || this.imapForm.username,
        password: this.imapForm.smtpPassword || this.imapForm.password
      }
    };
    this.api.testImapSmtpAccount(payload).subscribe({
      next: (resp) => {
        if (resp.ok) {
          this.imapTestStatus = "ok";
          this.imapTestMessage = this.i18n.t("mail.imap.testOk");
        } else {
          this.imapTestStatus = "error";
          this.imapTestMessage = this.i18n.t("mail.imap.testFailed");
        }
      },
      error: () => {
        this.imapTestStatus = "error";
        this.imapTestMessage = this.i18n.t("mail.imap.testFailed");
      }
    });
  }

  createImapAccount() {
    this.error = "";
    if (!this.imapFormValid()) {
      this.error = this.i18n.t("mail.imap.invalid");
      return;
    }
    if (this.imapTestStatus !== "ok") {
      this.error = this.i18n.t("mail.imap.testRequired");
      return;
    }
    const payload = {
      label: this.imapForm.label,
      email: this.imapForm.email,
      imap: {
        host: this.imapForm.imapHost,
        port: Number(this.imapForm.imapPort || 0),
        secure: Boolean(this.imapForm.imapSecure),
        username: this.imapForm.username,
        password: this.imapForm.password
      },
      smtp: {
        host: this.imapForm.smtpHost,
        port: Number(this.imapForm.smtpPort || 0),
        secure: Boolean(this.imapForm.smtpSecure),
        username: this.imapForm.smtpUsername || this.imapForm.username,
        password: this.imapForm.smtpPassword || this.imapForm.password
      }
    };
    this.api.createImapSmtpAccount(payload).subscribe({
      next: (account) => {
        this.closeImapForm();
        this.imapForm = {
          label: "",
          email: "",
          username: "",
          password: "",
          imapHost: "",
          imapPort: 993,
          imapSecure: true,
          smtpHost: "",
          smtpPort: 587,
          smtpSecure: false,
          smtpUsername: "",
          smtpPassword: ""
        };
        this.resetImapTest();
        this.accounts = [account, ...this.accounts];
        this.selectAccount(account);
      },
      error: () => {
        this.error = this.i18n.t("mail.error.accountCreateFailed");
      }
    });
  }

  setDefaultAccount(account: MailAccountDto) {
    this.api.setDefaultMailAccount(account.id).subscribe({
      next: () => this.loadAccounts(),
      error: () => (this.error = this.i18n.t("mail.error.accountDefaultFailed"))
    });
  }

  private persistSelectedAccountId(id: string) {
    try {
      localStorage.setItem("mailAccount", id);
    } catch {
      // ignore
    }
  }

  private restoreSelectedAccountId() {
    try {
      return localStorage.getItem("mailAccount") || "";
    } catch {
      return "";
    }
  }

  loadLabels() {
    if (!this.selectedAccountId) {
      this.labels = [];
      return;
    }
    this.api.listMailLabels(this.selectedAccountId).subscribe({
      next: (labels) => (this.labels = labels || []),
      error: () => {
        this.error = this.i18n.t("mail.error.loadLabels");
      }
    });
  }

  loadMessages(pageToken = "") {
    this.loading = true;
    this.error = "";
    if (!this.selectedAccountId) {
      this.loading = false;
      return;
    }
    const request$ = this.selectedAccount?.provider === "gmail"
      ? this.api.listGoogleGmailMessages({ label: this.selectedLabel, pageToken, q: this.searchQuery, max: 20 })
      : this.api.listMailMessages({ accountId: this.selectedAccountId, label: this.selectedLabel, pageToken, q: this.searchQuery });

    request$.subscribe({
      next: (resp) => {
        this.messages = resp.items || [];
        this.nextPageToken = resp.nextPageToken || "";
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.error = this.i18n.t("mail.error.loadMessages");
      }
    });
  }

  openThread(item: GmailMessageListItemDto) {
    if (!this.selectedAccountId) return;
    if (this.selectedAccount?.provider === "gmail") {
      this.api.getGoogleGmailMessage(item.id).subscribe({
        next: (message) => {
          const normalized: GmailThreadDto = {
            id: message.threadId || item.threadId,
            messages: [message]
          };
          this.thread = normalized;
          const last = normalized.messages[normalized.messages.length - 1];
          this.activeLabelIds = new Set(last?.labelIds || []);
        },
        error: () => (this.error = this.i18n.t("mail.error.loadThread"))
      });
      return;
    }

    this.api.getMailThread(item.threadId, this.selectedAccountId).subscribe({
      next: (thread) => {
        this.thread = thread;
        const last = thread.messages[thread.messages.length - 1];
        this.activeLabelIds = new Set(last?.labelIds || []);
      },
      error: () => (this.error = this.i18n.t("mail.error.loadThread"))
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
    this.composeStatus = "";
    this.sending = false;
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
        this.composeSubject = `${this.i18n.t("mail.prefix.reply")} ${message.subject || ""}`.trim();
      }
      if (mode === "replyAll") {
        this.composeTo = message.from || "";
        this.composeCc = message.cc || "";
        this.composeSubject = `${this.i18n.t("mail.prefix.reply")} ${message.subject || ""}`.trim();
      }
      if (mode === "forward") {
        this.composeSubject = `${this.i18n.t("mail.prefix.forward")} ${message.subject || ""}`.trim();
        this.composeBody = message.bodyText || "";
      }
    }
  }

  closeCompose() {
    this.composeOpen = false;
    this.composeStatus = "";
    this.sending = false;
  }

  sendCompose() {
    const payload = this.composePayload();
    if (!this.selectedAccountId) {
      this.error = this.i18n.t("mail.error.accountRequired");
      return;
    }
    this.sending = true;
    this.composeStatus = this.i18n.t("mail.status.sending");
    if (this.composeMode === "draft" && this.composeDraftId) {
      this.api.sendMailDraft(this.composeDraftId, this.selectedAccountId).subscribe({
        next: () => {
          this.sending = false;
          this.composeStatus = this.i18n.t("mail.status.sent");
          this.composeOpen = false;
          this.loadMessages();
        },
        error: () => {
          this.sending = false;
          this.composeStatus = "";
          this.error = this.i18n.t("mail.error.sendDraftFailed");
        }
      });
      return;
    }
    if (this.composeMode === "reply" || this.composeMode === "replyAll") {
      const threadId = this.thread?.id;
      const messageId = this.thread?.messages?.[this.thread.messages.length - 1]?.id;
      this.api
        .replyMail(
          {
          threadId,
          messageId,
          replyAll: this.composeMode === "replyAll",
          ...payload
          },
          this.selectedAccountId
        )
        .subscribe({
          next: () => {
            this.sending = false;
            this.composeStatus = this.i18n.t("mail.status.sent");
            this.composeOpen = false;
            this.loadMessages();
          },
          error: () => {
            this.sending = false;
            this.composeStatus = "";
            this.error = this.i18n.t("mail.error.replyFailed");
          }
        });
      return;
    }
    if (this.composeMode === "forward") {
      const messageId = this.thread?.messages?.[this.thread.messages.length - 1]?.id;
      this.api.forwardMail({ messageId, ...payload }, this.selectedAccountId).subscribe({
        next: () => {
          this.sending = false;
          this.composeStatus = this.i18n.t("mail.status.sent");
          this.composeOpen = false;
          this.loadMessages();
        },
        error: () => {
          this.sending = false;
          this.composeStatus = "";
          this.error = this.i18n.t("mail.error.forwardFailed");
        }
      });
      return;
    }
    if (this.selectedAccount?.provider === "gmail") {
      this.api.sendGoogleGmail({
        to: this.composeTo,
        subject: this.composeSubject,
        text: this.composeBody || undefined
      }).subscribe({
        next: () => {
          this.sending = false;
          this.composeStatus = this.i18n.t("mail.status.sent");
          this.composeOpen = false;
          this.loadMessages();
        },
        error: () => {
          this.sending = false;
          this.composeStatus = "";
          this.error = this.i18n.t("mail.error.sendFailed");
        }
      });
      return;
    }
    this.api.sendMail(payload, this.selectedAccountId).subscribe({
      next: () => {
        this.sending = false;
        this.composeStatus = this.i18n.t("mail.status.sent");
        this.composeOpen = false;
        this.loadMessages();
      },
      error: () => {
        this.sending = false;
        this.composeStatus = "";
        this.error = this.i18n.t("mail.error.sendFailed");
      }
    });
  }

  saveDraft() {
    const payload = this.composePayload();
    if (!this.selectedAccountId) {
      this.error = this.i18n.t("mail.error.accountRequired");
      return;
    }
    if (this.selectedAccount?.provider !== "gmail") {
      this.error = this.i18n.t("mail.error.draftsUnsupported");
      return;
    }
    if (this.composeDraftId) {
      this.api.updateMailDraft(this.composeDraftId, payload, this.selectedAccountId).subscribe({
        next: () => this.loadDrafts(),
        error: () => (this.error = this.i18n.t("mail.error.updateDraftFailed"))
      });
      return;
    }
    this.api.createMailDraft(payload, this.selectedAccountId).subscribe({
      next: () => this.loadDrafts(),
      error: () => (this.error = this.i18n.t("mail.error.createDraftFailed"))
    });
  }

  loadDrafts() {
    if (!this.selectedAccountId) {
      this.error = this.i18n.t("mail.error.accountRequired");
      return;
    }
    if (this.selectedAccount?.provider !== "gmail") {
      this.error = this.i18n.t("mail.error.draftsUnsupported");
      return;
    }
    this.view = "drafts";
    this.api.listMailDrafts(this.selectedAccountId).subscribe({
      next: (drafts) => (this.drafts = drafts || []),
      error: () => (this.error = this.i18n.t("mail.error.loadDraftsFailed"))
    });
  }

  openDraft(draft: GmailDraftDto) {
    if (!this.selectedAccountId) return;
    this.api.getMailDraft(draft.id, this.selectedAccountId).subscribe({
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
      error: () => (this.error = this.i18n.t("mail.error.openDraftFailed"))
    });
  }

  deleteDraft(draft: GmailDraftDto) {
    if (!this.selectedAccountId) return;
    this.api.deleteMailDraft(draft.id, this.selectedAccountId).subscribe({
      next: () => this.loadDrafts(),
      error: () => (this.error = this.i18n.t("mail.error.deleteDraftFailed"))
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
    if (!this.selectedAccountId) {
      this.error = this.i18n.t("mail.error.accountRequired");
      return;
    }
    if (this.selectedAccount?.provider !== "gmail") {
      this.error = this.i18n.t("mail.error.labelsUnsupported");
      return;
    }
    const has = this.activeLabelIds.has(label.id);
    const action = has ? "removeLabels" : "applyLabels";
    this.api.modifyMail({ action, messageIds: [messageId], labelIds: [label.id] }, this.selectedAccountId).subscribe({
      next: () => {
        if (has) this.activeLabelIds.delete(label.id);
        else this.activeLabelIds.add(label.id);
      },
      error: () => (this.error = this.i18n.t("mail.error.labelFailed"))
    });
  }

  createLabel() {
    const name = this.labelDraft.trim();
    if (!name) return;
    if (!this.selectedAccountId) {
      this.error = this.i18n.t("mail.error.accountRequired");
      return;
    }
    if (this.selectedAccount?.provider !== "gmail") {
      this.error = this.i18n.t("mail.error.labelsUnsupported");
      return;
    }
    this.api.createMailLabel({ name }, this.selectedAccountId).subscribe({
      next: (label) => {
        this.labels = [...this.labels, label];
        this.labelDraft = "";
      },
      error: () => (this.error = this.i18n.t("mail.error.createLabelFailed"))
    });
  }

  applyAction(action: string, messageId?: string) {
    const id = messageId || this.thread?.messages?.[this.thread.messages.length - 1]?.id;
    if (!id) return;
    if (!this.selectedAccountId) {
      this.error = this.i18n.t("mail.error.accountRequired");
      return;
    }
    this.api.modifyMail({ action, messageIds: [id] }, this.selectedAccountId).subscribe({
      next: () => this.loadMessages(),
      error: () => (this.error = this.i18n.t("mail.error.actionFailed"))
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
        error: () => (this.error = this.i18n.t("mail.error.uploadFailed"))
      });
    });
    input.value = "";
  }

  downloadAttachment(messageId: string, attachmentId: string, filename: string) {
    if (this.selectedAccount?.provider !== "gmail") {
      this.error = this.i18n.t("mail.error.attachmentsUnsupported");
      return;
    }
    this.api.downloadMailAttachmentUnified(messageId, attachmentId, this.selectedAccountId).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename || this.i18n.t("mail.attachment");
        a.click();
        URL.revokeObjectURL(url);
      },
      error: () => (this.error = this.i18n.t("mail.error.downloadFailed"))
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

  providerLabel(provider?: string) {
    if (provider === "gmail") return this.i18n.t("mail.provider.gmail");
    if (provider === "imap") return this.i18n.t("mail.provider.imap");
    return provider || "";
  }

  accountOptionLabel(account: MailAccountDto) {
    const provider = this.providerLabel(account.provider);
    const email = account.email || account.label || "";
    return `${provider} - ${email}`.trim();
  }

  onAccountSelectorChange(event: Event) {
    const value = (event.target as HTMLSelectElement | null)?.value || "";
    if (!value) return;
    if (value === "__add_imap__") {
      this.openImapForm();
      const select = event.target as HTMLSelectElement | null;
      if (select) select.value = this.selectedAccountId;
      return;
    }
    if (value === "__disconnect__") {
      if (!this.selectedAccountId) return;
      this.api.deleteMailAccount(this.selectedAccountId).subscribe({
        next: () => this.loadAccounts(),
        error: () => {
          this.error = this.i18n.t("mail.error.accountDeleteFailed");
        }
      });
      const select = event.target as HTMLSelectElement | null;
      if (select) select.value = this.selectedAccountId;
      return;
    }
    const account = this.accounts.find((acc) => acc.id === value);
    if (account) {
      this.selectAccount(account);
    }
  }

  private oauthListener = (event: MessageEvent) => {
    if (event.origin !== window.location.origin) return;
    const data = event.data as { type?: string; status?: string };
    if (data?.type !== "google-oauth") return;
    if (data.status === "ok") {
      this.connected = true;
      this.loadAccounts();
      return;
    }
    this.connected = false;
    this.error = this.i18n.t("mail.error.googleRequired");
  };

  private refreshSearchHints() {
    this.searchHints = this.i18n
      .t("mail.searchHints")
      .split(",")
      .map((token) => token.trim())
      .filter(Boolean);
  }

  private captureComposeQueryParams() {
    const compose = (this.route.snapshot.queryParamMap.get("compose") || "").trim();
    if (compose !== "1") {
      this.composeQueryPending = null;
      return;
    }
    this.composeQueryPending = {
      to: (this.route.snapshot.queryParamMap.get("to") || "").trim(),
      subject: (this.route.snapshot.queryParamMap.get("subject") || "").trim(),
      body: (this.route.snapshot.queryParamMap.get("body") || "").trim()
    };
  }

  private tryApplyComposeQuery() {
    if (!this.composeQueryPending || !this.selectedAccountId) return;
    const payload = this.composeQueryPending;
    this.openCompose("new");
    this.composeTo = payload.to;
    this.composeSubject = payload.subject;
    this.composeBody = payload.body;
    this.composeQueryPending = null;
    this.clearComposeQueryParams();
  }

  private clearComposeQueryParams() {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { compose: null, to: null, subject: null, body: null },
      queryParamsHandling: "merge",
      replaceUrl: true
    });
  }
}
