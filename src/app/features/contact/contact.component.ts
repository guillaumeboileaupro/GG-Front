import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { MenuComponent, MenuItemComponent } from "../../core/ui/menu.component";
import { ContactApiService, ContactRecord } from "./contact-api.service";
import { AuthService } from "../../core/auth/auth.service";
import { I18nPipe } from "../../core/utils/i18n.pipe";
import { I18nService } from "../../core/utils/i18n.service";
import { DialogService } from "../../core/ui/dialog.service";

@Component({
  selector: "app-contact",
  standalone: true,
  imports: [CommonModule, FormsModule, MenuComponent, MenuItemComponent, I18nPipe],
  templateUrl: "./contact.component.html",
  styleUrls: ["./contact.component.css"]
})
export class ContactComponent implements OnInit {
  activeTab: "support" | "contacts" = "support";

  supportSubject = "bug";
  supportEmail = "";
  supportMessage = "";
  supportStatus: "idle" | "loading" | "success" | "error" = "idle";

  contacts: ContactRecord[] = [];
  contactsLoading = false;
  contactsError = false;
  searchTerm = "";

  formOpen = false;
  formMode: "create" | "edit" = "create";
  formId: string | null = null;
  formName = "";
  formEmail = "";
  formPhone = "";
  formNotes = "";
  formError = "";

  openMenuId: string | null = null;

  constructor(
    private api: ContactApiService,
    private auth: AuthService,
    private i18n: I18nService,
    private dialog: DialogService
  ) {}

  ngOnInit(): void {
    const user = this.auth.user();
    this.supportEmail = user?.email || "";
    this.loadContacts();
  }

  selectTab(tab: "support" | "contacts") {
    this.activeTab = tab;
  }

  get emailReadonly(): boolean {
    return !!this.auth.user()?.email;
  }

  submitSupport() {
    if (!this.supportMessage.trim()) {
      this.supportStatus = "error";
      return;
    }
    if (!this.emailReadonly && !this.isEmailValid(this.supportEmail)) {
      this.supportStatus = "error";
      return;
    }
    this.supportStatus = "loading";
    this.api
      .sendSupport({
        subject: this.supportSubject,
        email: this.supportEmail,
        message: this.supportMessage.trim()
      })
      .subscribe({
        next: () => {
          this.supportStatus = "success";
          this.supportMessage = "";
        },
        error: () => {
          this.supportStatus = "error";
        }
      });
  }

  loadContacts() {
    this.contactsLoading = true;
    this.contactsError = false;
    this.api.listContacts().subscribe({
      next: (items) => {
        this.contacts = items;
        this.contactsLoading = false;
      },
      error: () => {
        this.contactsLoading = false;
        this.contactsError = true;
      }
    });
  }

  filteredContacts(): ContactRecord[] {
    if (!this.searchTerm.trim()) return this.contacts;
    const q = this.searchTerm.trim().toLowerCase();
    return this.contacts.filter((c) =>
      [c.name, c.email, c.phone].filter(Boolean).some((v) => String(v).toLowerCase().includes(q))
    );
  }

  openCreate() {
    this.formOpen = true;
    this.formMode = "create";
    this.formId = null;
    this.formName = "";
    this.formEmail = "";
    this.formPhone = "";
    this.formNotes = "";
    this.formError = "";
  }

  openEdit(contact: ContactRecord) {
    this.formOpen = true;
    this.formMode = "edit";
    this.formId = contact.id;
    this.formName = contact.name;
    this.formEmail = contact.email;
    this.formPhone = contact.phone || "";
    this.formNotes = contact.notes || "";
    this.formError = "";
  }

  closeForm() {
    this.formOpen = false;
  }

  saveForm() {
    if (!this.formName.trim() || !this.isEmailValid(this.formEmail)) {
      this.formError = this.i18n.t("contact.contacts.validationError");
      return;
    }
    const payload = {
      name: this.formName.trim(),
      email: this.formEmail.trim(),
      phone: this.formPhone.trim() || undefined,
      notes: this.formNotes.trim() || undefined
    };
    if (this.formMode === "create") {
      this.api.createContact(payload).subscribe({
        next: (created) => {
          this.contacts = [created, ...this.contacts];
          this.formOpen = false;
        },
        error: () => {
          this.formError = this.i18n.t("contact.contacts.saveError");
        }
      });
      return;
    }
    if (!this.formId) return;
    this.api.updateContact(this.formId, payload).subscribe({
      next: (updated) => {
        this.contacts = this.contacts.map((item) => (item.id === updated.id ? updated : item));
        this.formOpen = false;
      },
      error: () => {
        this.formError = this.i18n.t("contact.contacts.saveError");
      }
    });
  }

  async deleteContact(contact: ContactRecord) {
    const ok = await this.dialog.confirm({
      title: this.i18n.t("contact.contacts.deleteTitle"),
      message: this.i18n.t("contact.contacts.deleteMessage", { name: contact.name }),
      confirmText: this.i18n.t("common.delete"),
      cancelText: this.i18n.t("common.cancel")
    });
    if (!ok) return;
    this.api.deleteContact(contact.id).subscribe({
      next: () => {
        this.contacts = this.contacts.filter((item) => item.id !== contact.id);
      }
    });
  }

  supportStatusLabel(): string {
    if (this.supportStatus === "loading") return this.i18n.t("contact.support.status.loading");
    if (this.supportStatus === "success") return this.i18n.t("contact.support.status.success");
    if (this.supportStatus === "error") return this.i18n.t("contact.support.status.error");
    return "";
  }

  private isEmailValid(value: string): boolean {
    const email = value.trim();
    if (!email) return false;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }
}
