import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ContactDto } from "personal-cloud-shared";
import { ApiService, GooglePeopleContactDto } from "../../core/api/api.service";
import { I18nService } from "../../core/utils/i18n.service";

type ContactDraft = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company: string;
  address: string;
  notes: string;
  tags: string;
};

@Component({
  selector: "app-contacts",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "./contacts.component.html",
  styleUrls: ["./contacts.component.css"]
})
export class ContactsComponent implements OnInit {
  loading = false;
  saving = false;
  syncing = false;
  error = "";
  status = "";

  items: ContactDto[] = [];
  filter = "";
  editingId: string | null = null;

  googleConnected = false;
  googleEmail = "";
  googleLastSyncedAt = "";
  googlePeopleLoading = false;
  googlePeopleError = "";
  googlePeopleContacts: GooglePeopleContactDto[] = [];

  draft: ContactDraft = this.emptyDraft();

  constructor(private api: ApiService, public i18n: I18nService) {}

  ngOnInit(): void {
    this.refresh();
    this.loadGoogleStatus();
    this.loadGooglePeopleContacts();
    window.addEventListener("message", this.onOauthMessage);
  }

  ngOnDestroy(): void {
    window.removeEventListener("message", this.onOauthMessage);
  }

  get filteredItems() {
    const query = this.filter.trim().toLowerCase();
    if (!query) return this.items;
    return this.items.filter((item) => {
      const values = [
        item.displayName,
        item.firstName,
        item.lastName,
        item.company,
        item.emails?.map((entry) => entry.value).join(" "),
        item.phones?.map((entry) => entry.value).join(" "),
        item.tags?.join(" ")
      ].filter(Boolean).join(" ").toLowerCase();
      return values.includes(query);
    });
  }

  refresh() {
    this.loading = true;
    this.error = "";
    this.api.listContacts().subscribe({
      next: (items) => {
        this.items = items || [];
        this.loading = false;
      },
      error: (err: Error) => {
        this.loading = false;
        this.error = this.resolveErrorMessage(err, "contacts.error.load");
      }
    });
  }

  save() {
    if (this.saving) return;
    const payload = this.toPayload(this.draft);
    if (!payload.lastName.trim()) {
      this.error = this.i18n.t("contacts.error.lastNameRequired");
      return;
    }

    this.saving = true;
    this.error = "";
    this.status = "";

    const request$ = this.editingId
      ? this.api.updateContact(this.editingId, payload)
      : this.api.createContact(payload);

    request$.subscribe({
      next: () => {
        this.saving = false;
        this.status = this.editingId
          ? this.i18n.t("contacts.status.updated")
          : this.i18n.t("contacts.status.created");
        this.cancelEdit();
        this.refresh();
      },
      error: (err: Error) => {
        this.saving = false;
        this.error = this.resolveErrorMessage(err, "contacts.error.save");
      }
    });
  }

  edit(item: ContactDto) {
    this.editingId = item.id;
    this.draft = {
      firstName: item.firstName || "",
      lastName: item.lastName || "",
      email: item.emails?.[0]?.value || "",
      phone: item.phones?.[0]?.value || "",
      company: item.company || "",
      address: item.address || "",
      notes: item.notes || "",
      tags: (item.tags || []).join(", ")
    };
  }

  cancelEdit() {
    this.editingId = null;
    this.draft = this.emptyDraft();
  }

  remove(item: ContactDto) {
    const confirmed = window.confirm(this.i18n.t("contacts.confirm.delete", undefined, { name: item.displayName }));
    if (!confirmed) return;

    this.error = "";
    this.status = "";
    this.api.deleteContact(item.id).subscribe({
      next: () => {
        this.status = this.i18n.t("contacts.status.deleted");
        if (this.editingId === item.id) {
          this.cancelEdit();
        }
        this.refresh();
      },
      error: (err: Error) => {
        this.error = this.resolveErrorMessage(err, "contacts.error.delete");
      }
    });
  }

  connectGoogle() {
    const popup = window.open("about:blank", "google_contacts_oauth", "width=520,height=680");
    this.api.startGoogleContactsOAuth().subscribe({
      next: ({ url }) => {
        if (!popup) {
          window.location.href = url;
          return;
        }
        popup.location.href = url;
      },
      error: (err: Error) => {
        this.error = this.resolveErrorMessage(err, "contacts.google.error.connect");
        try {
          popup?.close();
        } catch {
          // noop
        }
      }
    });
  }

  syncGoogle() {
    if (this.syncing) return;
    this.syncing = true;
    this.error = "";
    this.status = "";
    this.api.syncGoogleContacts().subscribe({
      next: (response) => {
        this.syncing = false;
        this.status = this.i18n.t("contacts.google.status.synced", undefined, {
          imported: response.imported,
          updated: response.updated
        });
        this.loadGoogleStatus();
        this.refresh();
      },
      error: (err: Error) => {
        this.syncing = false;
        this.error = this.resolveErrorMessage(err, "contacts.google.error.sync");
      }
    });
  }

  disconnectGoogle() {
    this.error = "";
    this.status = "";
    this.api.disconnectGoogleContacts().subscribe({
      next: () => {
        this.googleConnected = false;
        this.googleEmail = "";
        this.googleLastSyncedAt = "";
        this.status = this.i18n.t("contacts.google.status.disconnected");
      },
      error: (err: Error) => {
        this.error = this.resolveErrorMessage(err, "contacts.google.error.disconnect");
      }
    });
  }

  private loadGoogleStatus() {
    this.api.getGoogleContactsStatus().subscribe({
      next: (status) => {
        this.googleConnected = status.connected === true;
        this.googleEmail = status.email || "";
        this.googleLastSyncedAt = status.lastSyncedAt || "";
      },
      error: () => {
        this.googleConnected = false;
        this.googleEmail = "";
        this.googleLastSyncedAt = "";
      }
    });
  }

  connectGoogleApi() {
    this.googlePeopleError = "";
    window.location.href = this.api.googleAuthStartPath();
  }

  loadGooglePeopleContacts() {
    this.googlePeopleLoading = true;
    this.googlePeopleError = "";
    this.api.listGooglePeopleContacts(50).subscribe({
      next: (contacts) => {
        this.googlePeopleContacts = contacts || [];
        this.googlePeopleLoading = false;
      },
      error: (err: Error) => {
        this.googlePeopleContacts = [];
        this.googlePeopleLoading = false;
        this.googlePeopleError = this.resolveErrorMessage(err, "contacts.google.error.loadRemote");
      }
    });
  }

  private toPayload(draft: ContactDraft) {
    const tags = draft.tags
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);
    return {
      firstName: draft.firstName.trim() || undefined,
      lastName: draft.lastName.trim(),
      email: draft.email.trim() || undefined,
      phone: draft.phone.trim() || undefined,
      company: draft.company.trim() || undefined,
      address: draft.address.trim() || undefined,
      notes: draft.notes.trim() || undefined,
      tags
    };
  }

  private emptyDraft(): ContactDraft {
    return {
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      company: "",
      address: "",
      notes: "",
      tags: ""
    };
  }

  private onOauthMessage = (event: MessageEvent) => {
    if (event?.data?.type !== "google-oauth") return;
    if (event?.data?.status !== "ok") {
      this.error = this.i18n.t("contacts.google.error.connect");
      return;
    }
    this.loadGoogleStatus();
    this.loadGooglePeopleContacts();
    this.status = this.i18n.t("contacts.google.status.connected");
  };

  private resolveErrorMessage(err: JsonValue, fallbackKey: string): string {
    const raw = (err as Error | undefined)?.message?.trim();
    if (!raw) return this.i18n.t(fallbackKey);
    return this.mapErrorCode(raw) || raw;
  }

  private mapErrorCode(code: string): string {
    switch (code) {
      case "google_not_connected":
        return this.i18n.t("contacts.google.error.notConnected");
      default:
        return "";
    }
  }
}
