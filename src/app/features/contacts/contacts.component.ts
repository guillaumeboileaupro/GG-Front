import { CommonModule } from "@angular/common";
import { Component, OnDestroy, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { firstValueFrom } from "rxjs";
import { ContactDto, CreateContactRequestDto } from "personal-cloud-shared";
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

type GroupFilterValue = "__all" | "__none" | string;
type CsvRecord = Record<string, string>;

@Component({
  selector: "app-contacts",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "./contacts.component.html",
  styleUrls: ["./contacts.component.css"]
})
export class ContactsComponent implements OnInit, OnDestroy {
  loading = false;
  saving = false;
  syncing = false;
  error = "";
  status = "";
  tableOnly = false;

  items: ContactDto[] = [];
  filter = "";
  groupFilter: GroupFilterValue = "__all";
  groupDraft = "";
  customGroups: string[] = [];
  editingId: string | null = null;
  importing = false;
  exportBusy = false;

  googleConnected = false;
  googleEmail = "";
  googleLastSyncedAt = "";
  googlePeopleLoading = false;
  googlePeopleError = "";
  googlePeopleContacts: GooglePeopleContactDto[] = [];

  draft: ContactDraft = this.emptyDraft();
  private readonly customGroupsStorageKey = "contacts:custom-groups:v1";

  constructor(
    private api: ApiService,
    private route: ActivatedRoute,
    private router: Router,
    public i18n: I18nService
  ) {}

  ngOnInit(): void {
    this.tableOnly = this.route.snapshot.data["tableOnly"] === true;
    this.restoreCustomGroups();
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
    return this.items.filter((item) => {
      if (!this.matchGroupFilter(item)) {
        return false;
      }
      if (!query) {
        return true;
      }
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

  get availableGroups(): string[] {
    const fromContacts = this.items
      .flatMap((item) => item.tags || [])
      .map((tag) => this.normalizeGroupName(tag))
      .filter(Boolean);
    const merged = [...this.customGroups, ...fromContacts];
    const unique: string[] = [];
    const seen = new Set<string>();
    for (const group of merged) {
      const key = group.toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      unique.push(group);
    }
    return unique.sort((a, b) => a.localeCompare(b, this.i18n.getLocale()));
  }

  get draftGroups(): string[] {
    return this.parseTags(this.draft.tags);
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

  applyGroupFilter(value: string) {
    const normalized = (value || "__all").trim();
    this.groupFilter = normalized || "__all";
  }

  createGroup() {
    const group = this.normalizeGroupName(this.groupDraft);
    if (!group) return;
    const exists = this.availableGroups.some((entry) => entry.toLowerCase() === group.toLowerCase());
    if (!exists) {
      this.customGroups = [...this.customGroups, group].sort((a, b) => a.localeCompare(b, this.i18n.getLocale()));
      this.persistCustomGroups();
    }
    this.addGroupToDraft(group);
    this.groupFilter = group;
    this.groupDraft = "";
    this.status = exists
      ? this.i18n.t("contacts.group.exists", undefined, { name: group })
      : this.i18n.t("contacts.group.created", undefined, { name: group });
    this.error = "";
  }

  addGroupToDraft(group: string) {
    const normalized = this.normalizeGroupName(group);
    if (!normalized) return;
    const next = this.parseTags(this.draft.tags);
    const exists = next.some((entry) => entry.toLowerCase() === normalized.toLowerCase());
    if (exists) return;
    next.push(normalized);
    this.draft.tags = next.join(", ");
  }

  removeGroupFromDraft(group: string) {
    const key = this.normalizeGroupName(group).toLowerCase();
    const next = this.parseTags(this.draft.tags).filter((entry) => entry.toLowerCase() !== key);
    this.draft.tags = next.join(", ");
  }

  mailContact(item: ContactDto) {
    const email = (item.emails?.[0]?.value || "").trim();
    if (!email) {
      this.error = this.i18n.t("contacts.error.emailRequired");
      this.status = "";
      return;
    }
    this.router.navigate(["/mail"], {
      queryParams: {
        compose: "1",
        to: email,
        subject: this.i18n.t("contacts.mail.subject", undefined, { name: item.displayName || email })
      }
    });
  }

  calendarContact(item: ContactDto) {
    const email = (item.emails?.[0]?.value || "").trim();
    const phone = (item.phones?.[0]?.value || "").trim();
    this.router.navigate(["/calendar"], {
      queryParams: {
        prefill: "contact",
        name: (item.displayName || "").trim(),
        email: email || null,
        phone: phone || null,
        company: (item.company || "").trim() || null,
        location: (item.address || "").trim() || null,
        notes: (item.notes || "").trim() || null
      }
    });
  }

  trackByContact(_index: number, item: ContactDto): string {
    return item.id;
  }

  openTablePage() {
    this.router.navigate(["/contacts/table"]);
  }

  openFullPage() {
    this.router.navigate(["/contacts"]);
  }

  async onImportFileChange(event: Event) {
    const input = event.target as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (!file) return;

    this.importing = true;
    this.error = "";
    this.status = "";
    try {
      const payloads = await this.parseImportFile(file);
      if (!payloads.length) {
        this.error = this.i18n.t("contacts.import.empty");
        return;
      }

      let imported = 0;
      let rejected = 0;
      const batchSize = 8;
      for (let index = 0; index < payloads.length; index += batchSize) {
        const batch = payloads.slice(index, index + batchSize);
        const settled = await Promise.allSettled(batch.map((payload) => firstValueFrom(this.api.createContact(payload))));
        for (const result of settled) {
          if (result.status === "fulfilled") imported += 1;
          else rejected += 1;
        }
      }

      if (imported > 0) {
        await this.refreshAfterImport();
      }
      this.status = this.i18n.t("contacts.import.done", undefined, { imported, rejected });
      if (imported === 0) {
        this.error = this.i18n.t("contacts.import.noneImported");
      }
    } catch {
      this.error = this.i18n.t("contacts.import.failed");
    } finally {
      this.importing = false;
      if (input) input.value = "";
    }
  }

  exportContactsJson() {
    this.exportBusy = true;
    this.error = "";
    try {
      const rows = this.filteredItems.map((item) => this.toExportRow(item));
      const filename = `contacts-export-${this.exportStamp()}.json`;
      this.downloadText(filename, `${JSON.stringify(rows, null, 2)}\n`, "application/json;charset=utf-8");
      this.status = this.i18n.t("contacts.export.done", undefined, { count: rows.length });
    } catch {
      this.error = this.i18n.t("contacts.export.failed");
    } finally {
      this.exportBusy = false;
    }
  }

  exportContactsCsv() {
    this.exportBusy = true;
    this.error = "";
    try {
      const rows = this.filteredItems.map((item) => this.toExportRow(item));
      const header = [
        "firstName",
        "lastName",
        "displayName",
        "email",
        "phone",
        "company",
        "address",
        "notes",
        "tags",
        "source",
        "createdAt",
        "updatedAt"
      ];
      const csvRows = [header.join(",")];
      for (const row of rows) {
        const values = header.map((key) => this.csvCell(row[key] || ""));
        csvRows.push(values.join(","));
      }
      const filename = `contacts-export-${this.exportStamp()}.csv`;
      this.downloadText(filename, `${csvRows.join("\n")}\n`, "text/csv;charset=utf-8");
      this.status = this.i18n.t("contacts.export.done", undefined, { count: rows.length });
    } catch {
      this.error = this.i18n.t("contacts.export.failed");
    } finally {
      this.exportBusy = false;
    }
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
    const tags = this.parseTags(draft.tags);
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

  private matchGroupFilter(item: ContactDto): boolean {
    if (this.groupFilter === "__all") return true;
    const tags = (item.tags || []).map((tag) => this.normalizeGroupName(tag).toLowerCase()).filter(Boolean);
    if (this.groupFilter === "__none") {
      return tags.length === 0;
    }
    const target = this.normalizeGroupName(this.groupFilter).toLowerCase();
    if (!target) return true;
    return tags.includes(target);
  }

  private parseTags(raw: string): string[] {
    const source = (raw || "").split(",");
    const values: string[] = [];
    const seen = new Set<string>();
    for (const part of source) {
      const normalized = this.normalizeGroupName(part);
      const key = normalized.toLowerCase();
      if (!normalized || seen.has(key)) continue;
      seen.add(key);
      values.push(normalized);
    }
    return values;
  }

  private normalizeGroupName(value: string): string {
    return (value || "").trim().replace(/\s+/g, " ").slice(0, 48);
  }

  private restoreCustomGroups() {
    try {
      const raw = localStorage.getItem(this.customGroupsStorageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      const normalized = parsed
        .map((item) => this.normalizeGroupName(typeof item === "string" ? item : ""))
        .filter(Boolean);
      this.customGroups = Array.from(new Set(normalized.map((group) => group.toLowerCase())))
        .map((key) => normalized.find((group) => group.toLowerCase() === key) || "")
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b, this.i18n.getLocale()));
    } catch {
      this.customGroups = [];
    }
  }

  private persistCustomGroups() {
    try {
      localStorage.setItem(this.customGroupsStorageKey, JSON.stringify(this.customGroups));
    } catch {
      // ignore
    }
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

  private resolveErrorMessage(
    err: Error | { message?: string | null } | string | null | undefined,
    fallbackKey: string
  ): string {
    let raw = "";
    if (typeof err === "string") {
      raw = err.trim();
    } else if (err instanceof Error) {
      raw = err.message.trim();
    } else if (err && typeof err.message === "string") {
      raw = err.message.trim();
    }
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

  private async refreshAfterImport() {
    this.items = await firstValueFrom(this.api.listContacts());
  }

  private async parseImportFile(file: File): Promise<CreateContactRequestDto[]> {
    const text = await file.text();
    const name = (file.name || "").toLowerCase();
    if (name.endsWith(".json")) {
      return this.parseJsonContacts(text);
    }
    if (name.endsWith(".csv") || name.endsWith(".txt")) {
      return this.parseCsvContacts(text);
    }
    throw new Error(this.i18n.t("contacts.import.unsupported"));
  }

  private parseJsonContacts(text: string): CreateContactRequestDto[] {
    const raw = JSON.parse(text);
    const nestedContacts = raw && typeof raw === "object"
      ? (raw as { contacts?: Array<Record<string, string | number | null | undefined>> }).contacts
      : undefined;
    const items: Array<Record<string, string | number | null | undefined>> = Array.isArray(raw)
      ? (raw as Array<Record<string, string | number | null | undefined>>)
      : Array.isArray(nestedContacts)
        ? nestedContacts
        : [];
    const payloads: CreateContactRequestDto[] = [];
    for (const item of items) {
      const payload = this.mapGenericRecordToPayload({
        firstName: this.safeString(item["firstName"] ?? item["givenName"] ?? item["prenom"]),
        lastName: this.safeString(item["lastName"] ?? item["familyName"] ?? item["nom"]),
        displayName: this.safeString(item["displayName"] ?? item["name"]),
        email: this.safeString(item["email"]),
        phone: this.safeString(item["phone"] ?? item["mobile"]),
        company: this.safeString(item["company"] ?? item["organization"] ?? item["organisation"]),
        address: this.safeString(item["address"]),
        notes: this.safeString(item["notes"] ?? item["note"]),
        tags: this.safeString(item["tags"] ?? item["groups"])
      });
      if (payload) payloads.push(payload);
    }
    return payloads;
  }

  private parseCsvContacts(text: string): CreateContactRequestDto[] {
    const normalized = text.replace(/\uFEFF/g, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    const delimiter = this.detectCsvDelimiter(normalized);
    const matrix = this.parseCsvMatrix(normalized, delimiter);
    if (!matrix.length) return [];

    const headerRowIndex = this.findHeaderRowIndex(matrix);
    const headers = (headerRowIndex >= 0 ? matrix[headerRowIndex] : matrix[0]).map((cell, idx) =>
      this.normalizeHeader(cell) || `col_${idx + 1}`
    );
    const startIndex = headerRowIndex >= 0 ? headerRowIndex + 1 : 1;
    const payloads: CreateContactRequestDto[] = [];

    for (let rowIndex = startIndex; rowIndex < matrix.length; rowIndex += 1) {
      const cells = this.normalizeCellsByHeaders(matrix[rowIndex], headers, delimiter);
      const record: CsvRecord = {};
      headers.forEach((key, idx) => {
        record[key] = (cells[idx] || "").trim();
      });
      const payload = this.mapCsvRecordToPayload(record);
      if (payload) payloads.push(payload);
    }
    return payloads;
  }

  private mapCsvRecordToPayload(record: CsvRecord): CreateContactRequestDto | null {
    const payload = this.mapGenericRecordToPayload({
      firstName: this.pickCsv(record, ["firstname", "first_name", "givenname", "given_name", "prenom"]),
      lastName: this.pickCsv(record, ["lastname", "last_name", "familyname", "surname", "nom"]),
      displayName: this.pickCsv(record, ["displayname", "name", "full_name", "fullname"]),
      email: this.pickCsv(record, [
        "email",
        "e_mail",
        "e_mail_1_value",
        "email_1_value",
        "mail",
        "username",
        "login"
      ]),
      phone: this.pickCsv(record, ["phone", "phone_1_value", "mobile", "telephone", "tel"]),
      company: this.pickCsv(record, ["company", "organization", "organisation"]),
      address: this.pickCsv(record, ["address", "street", "streetaddress", "location"]),
      notes: this.pickCsv(record, ["notes", "note", "comments", "comment"]),
      tags: this.pickCsv(record, ["tags", "groups", "group"])
    });
    if (payload) return payload;

    const fallbackName = this.pickCsv(record, ["url", "website", "site"]);
    if (!fallbackName) return null;
    return {
      lastName: fallbackName.slice(0, 120),
      notes: this.pickCsv(record, ["notes", "note", "comments", "comment", "password"]),
      email: this.pickCsv(record, ["email", "username", "login"])
    };
  }

  private mapGenericRecordToPayload(value: {
    firstName: string;
    lastName: string;
    displayName: string;
    email: string;
    phone: string;
    company: string;
    address: string;
    notes: string;
    tags: string;
  }): CreateContactRequestDto | null {
    const firstName = value.firstName.trim();
    let lastName = value.lastName.trim();
    const displayName = value.displayName.trim();
    const email = value.email.trim();
    const phone = value.phone.trim();
    if (!lastName) {
      if (displayName) {
        const parts = displayName.split(/\s+/).filter(Boolean);
        if (parts.length > 1 && !firstName) {
          const resolvedFirst = parts.shift() || "";
          lastName = parts.join(" ");
          return {
            firstName: resolvedFirst,
            lastName: lastName || displayName,
            email: email || undefined,
            phone: phone || undefined,
            company: value.company.trim() || undefined,
            address: value.address.trim() || undefined,
            notes: value.notes.trim() || undefined,
            tags: this.normalizeTagsCsv(value.tags)
          };
        }
        lastName = displayName;
      } else if (email) {
        lastName = email;
      } else if (phone) {
        lastName = phone;
      }
    }
    if (!lastName) return null;
    return {
      firstName: firstName || undefined,
      lastName,
      email: email || undefined,
      phone: phone || undefined,
      company: value.company.trim() || undefined,
      address: value.address.trim() || undefined,
      notes: value.notes.trim() || undefined,
      tags: this.normalizeTagsCsv(value.tags)
    };
  }

  private normalizeTagsCsv(raw: string): string[] | undefined {
    const tags = raw
      .split(/[;,|]/g)
      .map((item) => item.trim())
      .filter(Boolean);
    if (!tags.length) return undefined;
    return Array.from(new Set(tags.map((tag) => this.normalizeGroupName(tag).toLowerCase())))
      .map((key) => tags.find((tag) => this.normalizeGroupName(tag).toLowerCase() === key) || "")
      .filter(Boolean);
  }

  private pickCsv(record: CsvRecord, keys: string[]): string {
    for (const key of keys) {
      const value = record[this.normalizeHeader(key)];
      if (!value) continue;
      const text = value.trim();
      if (text) return text;
    }
    return "";
  }

  private normalizeHeader(value: string): string {
    return (value || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "");
  }

  private safeString(value: string | number | null | undefined): string {
    if (typeof value === "string") return value;
    if (typeof value === "number") return String(value);
    return "";
  }

  private toExportRow(item: ContactDto): Record<string, string> {
    return {
      firstName: item.firstName || "",
      lastName: item.lastName || "",
      displayName: item.displayName || "",
      email: item.emails?.[0]?.value || "",
      phone: item.phones?.[0]?.value || "",
      company: item.company || "",
      address: item.address || "",
      notes: item.notes || "",
      tags: (item.tags || []).join(","),
      source: item.source || "",
      createdAt: item.createdAt || "",
      updatedAt: item.updatedAt || ""
    };
  }

  private downloadText(filename: string, content: string, mime: string) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  private exportStamp(): string {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    const hh = String(now.getHours()).padStart(2, "0");
    const min = String(now.getMinutes()).padStart(2, "0");
    const ss = String(now.getSeconds()).padStart(2, "0");
    return `${yyyy}${mm}${dd}-${hh}${min}${ss}`;
  }

  private csvCell(value: string): string {
    const text = value || "";
    if (text.includes(",") || text.includes("\"") || text.includes("\n")) {
      return `"${text.replace(/"/g, "\"\"")}"`;
    }
    return text;
  }

  private parseCsvMatrix(text: string, delimiter: string): string[][] {
    const rows: string[][] = [];
    let row: string[] = [];
    let cell = "";
    let inQuotes = false;

    const pushCell = () => {
      row.push(cell);
      cell = "";
    };

    const pushRow = () => {
      if (!row.length) return;
      const hasValue = row.some((value) => value.trim().length > 0);
      if (hasValue) rows.push(row);
      row = [];
    };

    for (let index = 0; index < text.length; index += 1) {
      const char = text[index];
      if (char === "\"") {
        const next = text[index + 1];
        if (inQuotes && next === "\"") {
          cell += "\"";
          index += 1;
        } else {
          inQuotes = !inQuotes;
        }
        continue;
      }
      if (!inQuotes && char === delimiter) {
        pushCell();
        continue;
      }
      if (!inQuotes && (char === "\n" || char === "\r")) {
        pushCell();
        pushRow();
        if (char === "\r" && text[index + 1] === "\n") index += 1;
        continue;
      }
      cell += char;
    }
    pushCell();
    pushRow();
    return rows;
  }

  private detectCsvDelimiter(text: string): string {
    const lines = text
      .split(/\n/g)
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 8);
    if (!lines.length) return ",";
    const candidates = [",", ";", "\t"];
    let best = ",";
    let bestScore = Number.NEGATIVE_INFINITY;
    for (const delimiter of candidates) {
      const counts = lines.map((line) => this.countDelimiterOutsideQuotes(line, delimiter)).filter((count) => count > 0);
      if (!counts.length) continue;
      const mean = counts.reduce((sum, count) => sum + count, 0) / counts.length;
      const variance = counts.reduce((sum, count) => sum + (count - mean) * (count - mean), 0) / counts.length;
      const score = mean - variance;
      if (score > bestScore) {
        bestScore = score;
        best = delimiter;
      }
    }
    return best;
  }

  private countDelimiterOutsideQuotes(line: string, delimiter: string): number {
    let inQuotes = false;
    let count = 0;
    for (let index = 0; index < line.length; index += 1) {
      const char = line[index];
      if (char === "\"") {
        const next = line[index + 1];
        if (inQuotes && next === "\"") {
          index += 1;
          continue;
        }
        inQuotes = !inQuotes;
        continue;
      }
      if (!inQuotes && char === delimiter) count += 1;
    }
    return count;
  }

  private findHeaderRowIndex(rows: string[][]): number {
    const max = Math.min(rows.length, 5);
    for (let rowIndex = 0; rowIndex < max; rowIndex += 1) {
      const header = rows[rowIndex].map((cell) => this.normalizeHeader(cell));
      const hasIdentity = header.some((cell) =>
        [
          "firstname",
          "lastname",
          "name",
          "displayname",
          "email",
          "e_mail",
          "phone",
          "organization",
          "company"
        ].includes(cell)
      );
      if (hasIdentity) return rowIndex;
    }
    return 0;
  }

  private normalizeCellsByHeaders(cells: string[], headers: string[], delimiter: string): string[] {
    if (cells.length === headers.length) return cells;
    if (cells.length < headers.length) {
      return [...cells, ...Array.from({ length: headers.length - cells.length }, () => "")];
    }
    const head = cells.slice(0, headers.length - 1);
    const tail = cells.slice(headers.length - 1).join(delimiter);
    return [...head, tail];
  }
}
