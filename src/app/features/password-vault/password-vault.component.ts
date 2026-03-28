import { CommonModule } from "@angular/common";
import { Component, ElementRef, OnDestroy, OnInit, ViewChild, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { firstValueFrom } from "rxjs";
import { AppConfigService } from "../../core/config/app-config.service";
import { I18nService } from "../../core/utils/i18n.service";
import { copyToClipboard } from "../../core/utils/clipboard.util";
import { ApiService } from "../../core/api/api.service";
import {
  CreateVaultEntryRequestDto,
  UpdateVaultEntryRequestDto,
  VaultEntryDto,
  VaultwardenSyncPullDto,
  VaultwardenSyncStatusDto,
  VaultwardenSyncRunDto
} from "personal-cloud-shared";

type PasswordSetupTaskKey =
  | "entriesCreated"
  | "ownerCollectionChecked"
  | "accessTest1"
  | "accessTest2"
  | "autofillLocal"
  | "syncTwoBrowsers"
  | "extensionBrowserA"
  | "extensionBrowserB";

type PasswordSetupState = Record<PasswordSetupTaskKey, boolean>;

type PasswordSetupTask = {
  key: PasswordSetupTaskKey;
  labelKey: string;
};

type VaultCsvRow = {
  folder: string;
  name: string;
  notes: string;
  loginUri: string;
  loginUsername: string;
  loginPassword: string;
};

type VaultFormState = {
  id: string;
  title: string;
  username: string;
  password: string;
  uri: string;
  notes: string;
};

type VaultSortKey = "title" | "username" | "uri" | "updatedAt";
type VaultSortDirection = "asc" | "desc";
type VaultExportRow = {
  title: string;
  username: string;
  password: string;
  uri: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
};

type VaultImportPrimitive = string | number | boolean | null;
type VaultImportValue = VaultImportPrimitive | VaultImportRecord | VaultImportValue[];
type VaultImportRecord = { [key: string]: VaultImportValue };
type VaultImportParseResult = {
  entries: CreateVaultEntryRequestDto[];
  skippedRows: number;
};
type VaultCheckLevel = "weak" | "medium" | "strong" | "very-strong" | "unknown";
type VaultPasswordCheck = {
  available: boolean;
  score: number;
  level: VaultCheckLevel;
  reused: number;
};
type VaultImportHeaderKeys = {
  title: string[];
  username: string[];
  password: string[];
  uri: string[];
  notes: string[];
};
type VaultImportSource = "firefox" | "chrome" | "bitwarden" | "generic";

const PASSWORD_SETUP_STORAGE_KEY = "gg.passwordManager.rollout.v1";
const PASSWORD_ROTATION_DAYS_STORAGE_KEY = "gg.passwordManager.rotationDays.v1";
const VAULT_IMPORT_KEYS: VaultImportHeaderKeys = {
  title: ["name", "title", "label", "item", "site", "origin", "url", "website", "service", "hostname", "domain"],
  username: [
    "login_username",
    "username",
    "user",
    "user_name",
    "user_login",
    "login_name",
    "login",
    "account",
    "account_name",
    "userid",
    "user_id",
    "email",
    "identifiant",
    "nom_d_utilisateur"
  ],
  password: [
    "login_password",
    "password",
    "pass",
    "pwd",
    "mot_de_passe",
    "motdepasse",
    "secret",
    "password_value",
    "login_password_value",
    "passcode"
  ],
  uri: [
    "login_uri",
    "uri",
    "url",
    "login_url",
    "origin_url",
    "action_url",
    "website_url",
    "origin",
    "hostname",
    "host",
    "domain",
    "website",
    "site",
    "signon_realm",
    "formactionorigin",
    "form_action_origin",
    "httprealm",
    "http_realm"
  ],
  notes: ["notes", "note", "description", "comment", "comments", "memo", "details"]
};

const PASSWORD_SETUP_TASKS: PasswordSetupTask[] = [
  { key: "entriesCreated", labelKey: "passwordManager.rollout.task.entriesCreated" },
  { key: "ownerCollectionChecked", labelKey: "passwordManager.rollout.task.ownerCollectionChecked" },
  { key: "accessTest1", labelKey: "passwordManager.rollout.task.accessTest1" },
  { key: "accessTest2", labelKey: "passwordManager.rollout.task.accessTest2" },
  { key: "autofillLocal", labelKey: "passwordManager.rollout.task.autofillLocal" },
  { key: "syncTwoBrowsers", labelKey: "passwordManager.rollout.task.syncTwoBrowsers" },
  { key: "extensionBrowserA", labelKey: "passwordManager.rollout.task.extensionBrowserA" },
  { key: "extensionBrowserB", labelKey: "passwordManager.rollout.task.extensionBrowserB" }
];

@Component({
  selector: "app-password-vault",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "./password-vault.component.html",
  styleUrls: ["./password-vault.component.css"]
})
export class PasswordVaultComponent implements OnInit, OnDestroy {
  @ViewChild("vaultImportInput")
  vaultImportInput?: ElementRef<HTMLInputElement>;
  @ViewChild("vaultSyncPullInput")
  vaultSyncPullInput?: ElementRef<HTMLInputElement>;

  copying = signal(false);
  copied = signal(false);
  templateDownloaded = signal(false);
  setupState = signal<PasswordSetupState>(this.defaultSetupState());
  setupTasks = PASSWORD_SETUP_TASKS;
  vaultEntries: VaultEntryDto[] = [];
  vaultLoading = false;
  vaultSaving = false;
  vaultError = "";
  vaultStatus = "";
  vaultSecretLoadingId = "";
  vaultRevealLoadingId = "";
  selectedVaultEntryId = "";
  showVaultEditor = true;
  showFormPassword = false;
  vaultImportBusy = false;
  vaultExportBusy = false;
  vaultSearchQuery = "";
  vaultSortKey: VaultSortKey = "updatedAt";
  vaultSortDirection: VaultSortDirection = "desc";
  readonly vaultPageSizeOptions = [10, 25, 50, 100];
  vaultPageSize = 25;
  vaultPage = 1;
  vaultRotationDays = 90;
  readonly vaultRotationMinDays = 7;
  readonly vaultRotationMaxDays = 3650;
  vaultChecksBusy = false;
  vaultPasswordChecks: Record<string, VaultPasswordCheck> = {};
  visibleVaultPasswords: Record<string, string> = {};
  vaultSyncLoading = false;
  vaultSyncBusy = false;
  vaultSyncPullMode: "all" | "pending" = "pending";
  vaultSyncStatusState: VaultwardenSyncStatusDto | null = null;
  vaultSyncError = "";
  vaultSyncStatusMessage = "";
  vaultForm: VaultFormState = this.emptyVaultForm();
  private readonly firefoxAddonUrl = "https://addons.mozilla.org/firefox/addon/bitwarden-password-manager/";
  private readonly chromiumExtensionUrl = "https://chromewebstore.google.com/detail/bitwarden-free-password-m/nngceckbapebfimnlniiiahkandclblb";
  private vaultCheckRunId = 0;

  constructor(private cfg: AppConfigService, private api: ApiService, public i18n: I18nService) {
    this.restoreSetupState();
    this.restoreVaultRotationDays();
  }

  ngOnInit(): void {
    this.loadVaultEntries();
    this.loadVaultSyncStatus();
  }

  ngOnDestroy(): void {
    this.clearAllVisiblePasswords();
  }

  get vaultUrl(): string {
    return this.cfg.passwordManagerUrl;
  }

  get doneCount(): number {
    return this.setupTasks.reduce((count, task) => count + (this.setupState()[task.key] ? 1 : 0), 0);
  }

  get totalCount(): number {
    return this.setupTasks.length;
  }

  get progressPercent(): number {
    if (!this.totalCount) return 0;
    return Math.round((this.doneCount / this.totalCount) * 100);
  }

  get vaultTableEntries(): VaultEntryDto[] {
    const query = this.normalizeText(this.vaultSearchQuery);
    const filtered = query
      ? this.vaultEntries.filter((entry) => this.matchesVaultQuery(entry, query))
      : [...this.vaultEntries];
    return filtered.sort((left, right) => this.compareVaultEntries(left, right));
  }

  get vaultPageCount(): number {
    const total = this.vaultTableEntries.length;
    return total ? Math.ceil(total / this.vaultPageSize) : 1;
  }

  get vaultCurrentPage(): number {
    return Math.min(Math.max(1, this.vaultPage), this.vaultPageCount);
  }

  get vaultPageEntries(): VaultEntryDto[] {
    const start = (this.vaultCurrentPage - 1) * this.vaultPageSize;
    return this.vaultTableEntries.slice(start, start + this.vaultPageSize);
  }

  get vaultPageStart(): number {
    if (!this.vaultTableEntries.length) {
      return 0;
    }
    return (this.vaultCurrentPage - 1) * this.vaultPageSize + 1;
  }

  get vaultPageEnd(): number {
    if (!this.vaultTableEntries.length) {
      return 0;
    }
    return Math.min(this.vaultCurrentPage * this.vaultPageSize, this.vaultTableEntries.length);
  }

  get vaultRotationDueCount(): number {
    return this.vaultEntries.reduce((count, entry) => count + (this.isVaultRotationDue(entry) ? 1 : 0), 0);
  }

  get vaultWeakCount(): number {
    let count = 0;
    for (const entry of this.vaultEntries) {
      const check = this.vaultPasswordChecks[entry.id];
      if (!check || !check.available) {
        continue;
      }
      if (check.score <= 1) {
        count += 1;
      }
    }
    return count;
  }

  get vaultReusedCount(): number {
    let count = 0;
    for (const entry of this.vaultEntries) {
      const check = this.vaultPasswordChecks[entry.id];
      if (!check || !check.available) {
        continue;
      }
      if (check.reused > 0) {
        count += 1;
      }
    }
    return count;
  }

  openVaultInCurrentTab(): void {
    if (typeof window === "undefined") return;
    window.location.href = this.vaultUrl;
  }

  openVaultInNewTab(): void {
    if (typeof window === "undefined") return;
    window.open(this.vaultUrl, "_blank", "noopener,noreferrer");
  }

  async copyVaultUrl(): Promise<void> {
    if (this.copying()) return;
    this.copying.set(true);
    this.copied.set(false);
    try {
      await copyToClipboard(this.vaultUrl);
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2200);
    } finally {
      this.copying.set(false);
    }
  }

  openFirefoxExtension(): void {
    if (typeof window === "undefined") return;
    window.open(this.firefoxAddonUrl, "_blank", "noopener,noreferrer");
  }

  openChromiumExtension(): void {
    if (typeof window === "undefined") return;
    window.open(this.chromiumExtensionUrl, "_blank", "noopener,noreferrer");
  }

  onTaskToggle(taskKey: PasswordSetupTaskKey, event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    const next: PasswordSetupState = { ...this.setupState(), [taskKey]: target.checked };
    this.setupState.set(next);
    this.persistSetupState(next);
  }

  resetChecklist(): void {
    const next = this.defaultSetupState();
    this.setupState.set(next);
    this.persistSetupState(next);
  }

  downloadImportTemplate(): void {
    if (typeof window === "undefined") return;
    const csv = this.buildVaultwardenCsvTemplate();
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const objectUrl = window.URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = "vaultwarden-import-template.csv";
    anchor.click();
    window.URL.revokeObjectURL(objectUrl);
    this.templateDownloaded.set(true);
    setTimeout(() => this.templateDownloaded.set(false), 2200);
  }

  async exportVaultEntriesJson(): Promise<void> {
    if (this.vaultExportBusy) {
      return;
    }
    this.vaultExportBusy = true;
    this.vaultError = "";
    this.vaultStatus = "";
    try {
      const rows = await this.buildVaultExportRows();
      if (!rows.length) {
        this.vaultError = this.i18n.t("passwordManager.internal.error.exportEmpty");
        return;
      }
      const payload = {
        exportedAt: new Date().toISOString(),
        count: rows.length,
        items: rows
      };
      this.downloadTextFile(
        `gg-project-vault-export-${this.exportFileStamp()}.json`,
        JSON.stringify(payload, null, 2),
        "application/json;charset=utf-8"
      );
      this.vaultStatus = this.i18n.t("passwordManager.internal.status.exportedJson", undefined, { count: rows.length });
    } catch {
      this.vaultError = this.i18n.t("passwordManager.internal.error.exportFailed");
    } finally {
      this.vaultExportBusy = false;
    }
  }

  async exportVaultEntriesCsv(): Promise<void> {
    if (this.vaultExportBusy) {
      return;
    }
    this.vaultExportBusy = true;
    this.vaultError = "";
    this.vaultStatus = "";
    try {
      const rows = await this.buildVaultExportRows();
      if (!rows.length) {
        this.vaultError = this.i18n.t("passwordManager.internal.error.exportEmpty");
        return;
      }
      const header = ["title", "username", "password", "uri", "notes", "created_at", "updated_at"];
      const csvRows = [header.join(",")];
      for (const row of rows) {
        const values = [row.title, row.username, row.password, row.uri, row.notes, row.createdAt, row.updatedAt];
        csvRows.push(values.map((value) => this.csvCell(value)).join(","));
      }
      this.downloadTextFile(
        `gg-project-vault-export-${this.exportFileStamp()}.csv`,
        `${csvRows.join("\n")}\n`,
        "text/csv;charset=utf-8"
      );
      this.vaultStatus = this.i18n.t("passwordManager.internal.status.exportedCsv", undefined, { count: rows.length });
    } catch {
      this.vaultError = this.i18n.t("passwordManager.internal.error.exportFailed");
    } finally {
      this.vaultExportBusy = false;
    }
  }

  isEditingVaultEntry(): boolean {
    return !!this.vaultForm.id;
  }

  loadVaultEntries(): void {
    this.vaultLoading = true;
    this.vaultError = "";
    this.api.listVaultEntries().subscribe({
      next: (items) => {
        this.vaultEntries = items;
        this.syncSelectedEntry(items);
        this.pruneVisiblePasswords();
        this.vaultLoading = false;
        void this.refreshVaultPasswordChecks(items);
      },
      error: (err: Error) => {
        this.vaultLoading = false;
        this.vaultChecksBusy = false;
        this.vaultPasswordChecks = {};
        this.vaultError = this.resolveErrorMessage(err, "passwordManager.internal.error.load");
      }
    });
  }

  loadVaultSyncStatus(): void {
    this.vaultSyncLoading = true;
    this.vaultSyncError = "";
    this.api.getVaultwardenSyncStatus().subscribe({
      next: (status) => {
        this.vaultSyncStatusState = status;
        this.vaultSyncLoading = false;
      },
      error: (err: Error) => {
        this.vaultSyncLoading = false;
        this.vaultSyncError = this.resolveErrorMessage(err, "passwordManager.sync.error.status");
      }
    });
  }

  provisionVaultwardenUser(): void {
    if (this.vaultSyncBusy) {
      return;
    }
    this.vaultSyncBusy = true;
    this.vaultSyncError = "";
    this.vaultSyncStatusMessage = "";
    this.api.provisionVaultwardenUser().subscribe({
      next: (status) => {
        this.vaultSyncStatusState = status;
        this.vaultSyncBusy = false;
        this.vaultSyncStatusMessage = this.i18n.t("passwordManager.sync.status.provisionTriggered");
      },
      error: (err: Error) => {
        this.vaultSyncBusy = false;
        this.vaultSyncError = this.resolveErrorMessage(err, "passwordManager.sync.error.provision");
      }
    });
  }

  exportVaultwardenSyncCsv(mode: "all" | "pending"): void {
    if (this.vaultSyncBusy) {
      return;
    }
    this.vaultSyncBusy = true;
    this.vaultSyncError = "";
    this.vaultSyncStatusMessage = "";
    this.api.prepareVaultwardenSync({ mode }).subscribe({
      next: (prepared) => {
        this.downloadTextFile(prepared.filename, prepared.csv, "text/csv;charset=utf-8");
        this.vaultSyncBusy = false;
        this.vaultSyncStatusMessage = this.i18n.t("passwordManager.sync.status.csvReady", undefined, {
          count: prepared.count
        });
        this.loadVaultSyncStatus();
      },
      error: (err: Error) => {
        this.vaultSyncBusy = false;
        this.vaultSyncError = this.resolveErrorMessage(err, "passwordManager.sync.error.prepare");
      }
    });
  }

  runVaultwardenSync(mode: "all" | "pending"): void {
    if (this.vaultSyncBusy) {
      return;
    }
    const importTab = this.preOpenVaultImportTab();
    this.vaultSyncBusy = true;
    this.vaultSyncError = "";
    this.vaultSyncStatusMessage = "";
    this.api.runVaultwardenSync({ mode }).subscribe({
      next: (result: VaultwardenSyncRunDto) => {
        this.downloadTextFile(result.prepared.filename, result.prepared.csv, "text/csv;charset=utf-8");
        this.vaultSyncStatusState = result.status;
        this.vaultSyncBusy = false;
        const baseMessage = this.i18n.t("passwordManager.sync.status.runDone", undefined, {
          count: result.prepared.count
        });
        const pullMessage = this.pullSummaryLabel(result.pull);
        this.vaultSyncStatusMessage = pullMessage ? `${baseMessage} ${pullMessage}` : baseMessage;
        this.navigateToVaultImport(importTab);
      },
      error: (err: Error) => {
        this.vaultSyncBusy = false;
        this.closeVaultImportTab(importTab);
        this.vaultSyncError = this.resolveErrorMessage(err, "passwordManager.sync.error.run");
      }
    });
  }

  triggerVaultwardenBidirectionalSync(mode: "all" | "pending"): void {
    if (this.vaultSyncBusy) {
      return;
    }
    const input = this.vaultSyncPullInput?.nativeElement;
    if (!input) {
      return;
    }
    this.vaultSyncPullMode = mode;
    input.value = "";
    input.click();
  }

  async onVaultSyncPullFile(event: Event): Promise<void> {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) {
      return;
    }
    const file = target.files?.[0];
    if (!file) {
      return;
    }

    try {
      const text = await file.text();
      if (!text.trim()) {
        this.vaultSyncError = this.i18n.t("passwordManager.sync.error.pullEmpty");
        return;
      }
      if (this.vaultSyncBusy) {
        return;
      }
      const importTab = this.preOpenVaultImportTab();
      this.vaultSyncBusy = true;
      this.vaultSyncError = "";
      this.vaultSyncStatusMessage = "";
      const mode = this.vaultSyncPullMode;
      this.api
        .runVaultwardenSync({
          mode,
          pullCsv: text,
          pullFilename: file.name
        })
        .subscribe({
          next: (result: VaultwardenSyncRunDto) => {
            this.downloadTextFile(result.prepared.filename, result.prepared.csv, "text/csv;charset=utf-8");
            this.vaultSyncStatusState = result.status;
            this.vaultSyncBusy = false;
            const baseMessage = this.i18n.t("passwordManager.sync.status.runDone", undefined, {
              count: result.prepared.count
            });
            const pullMessage = this.pullSummaryLabel(result.pull);
            this.vaultSyncStatusMessage = pullMessage ? `${baseMessage} ${pullMessage}` : baseMessage;
            this.navigateToVaultImport(importTab);
          },
          error: (err: Error) => {
            this.vaultSyncBusy = false;
            this.closeVaultImportTab(importTab);
            this.vaultSyncError = this.resolveErrorMessage(err, "passwordManager.sync.error.run");
          }
        });
    } catch {
      this.vaultSyncError = this.i18n.t("passwordManager.sync.error.pullRead");
    } finally {
      target.value = "";
    }
  }

  openVaultImportPage(): void {
    if (typeof window === "undefined") return;
    window.open(this.vaultImportUrl(), "_blank", "noopener,noreferrer");
  }

  vaultSyncProvisionClass(): string {
    const status = this.vaultSyncStatusState?.provisionStatus || "never";
    if (status === "success") return "sync-pill--ok";
    if (status === "error") return "sync-pill--danger";
    if (status === "disabled") return "sync-pill--disabled";
    return "sync-pill--neutral";
  }

  vaultSyncProvisionLabel(): string {
    const state = this.vaultSyncStatusState;
    if (!state) {
      return this.i18n.t("passwordManager.sync.status.unknown");
    }
    if (state.provisionStatus === "success") {
      return this.i18n.t("passwordManager.sync.status.provisioned");
    }
    if (state.provisionStatus === "error") {
      return this.i18n.t("passwordManager.sync.status.provisionError");
    }
    if (state.provisionStatus === "disabled" || !state.enabled) {
      return this.i18n.t("passwordManager.sync.status.disabled");
    }
    return this.i18n.t("passwordManager.sync.status.notProvisioned");
  }

  private pullSummaryLabel(pull: VaultwardenSyncPullDto | undefined): string {
    if (!pull) {
      return "";
    }
    return this.i18n.t("passwordManager.sync.status.pullSummary", undefined, {
      imported: pull.imported,
      updated: pull.updated,
      unchanged: pull.unchanged,
      skipped: pull.skipped
    });
  }

  saveVaultEntry(): void {
    const title = this.vaultForm.title.trim();
    if (!title) {
      this.vaultError = this.i18n.t("passwordManager.internal.error.titleRequired");
      return;
    }

    if (!this.isEditingVaultEntry() && !this.vaultForm.password) {
      this.vaultError = this.i18n.t("passwordManager.internal.error.passwordRequired");
      return;
    }

    this.vaultSaving = true;
    this.vaultError = "";
    this.vaultStatus = "";

    if (this.isEditingVaultEntry()) {
      this.updateVaultEntry(title);
      return;
    }
    this.createVaultEntry(title);
  }

  editVaultEntry(entry: VaultEntryDto): void {
    this.vaultError = "";
    this.vaultStatus = "";
    this.selectedVaultEntryId = entry.id;
    this.showVaultEditor = true;
    this.showFormPassword = false;
    this.vaultForm = {
      id: entry.id,
      title: entry.title || "",
      username: entry.username || "",
      password: "",
      uri: entry.uri || "",
      notes: entry.notes || ""
    };
  }

  resetVaultForm(): void {
    this.vaultForm = this.emptyVaultForm();
    this.showFormPassword = false;
    this.vaultError = "";
    this.vaultStatus = "";
  }

  createVaultDraft(): void {
    this.selectedVaultEntryId = "";
    this.showVaultEditor = true;
    this.resetVaultForm();
  }

  selectVaultEntry(entry: VaultEntryDto): void {
    this.editVaultEntry(entry);
  }

  closeVaultEditor(): void {
    this.showVaultEditor = false;
    this.resetVaultForm();
  }

  setVaultSort(nextKey: VaultSortKey): void {
    if (this.vaultSortKey === nextKey) {
      this.toggleVaultSortDirection();
      return;
    }
    this.vaultSortKey = nextKey;
    this.vaultSortDirection = nextKey === "updatedAt" ? "desc" : "asc";
    this.vaultPage = 1;
  }

  toggleVaultSortDirection(): void {
    this.vaultSortDirection = this.vaultSortDirection === "asc" ? "desc" : "asc";
    this.vaultPage = 1;
  }

  isVaultSortActive(key: VaultSortKey): boolean {
    return this.vaultSortKey === key;
  }

  onVaultSearchQueryChange(): void {
    this.vaultPage = 1;
  }

  onVaultSortKeyChange(next: VaultSortKey): void {
    this.vaultSortKey = next;
    this.vaultPage = 1;
  }

  onVaultPageSizeChange(next: number | string): void {
    const parsed = Number(next);
    if (!Number.isFinite(parsed)) {
      return;
    }
    const normalized = this.vaultPageSizeOptions.includes(parsed) ? parsed : this.vaultPageSizeOptions[1];
    this.vaultPageSize = normalized;
    this.vaultPage = 1;
  }

  prevVaultPage(): void {
    this.goToVaultPage(this.vaultCurrentPage - 1);
  }

  nextVaultPage(): void {
    this.goToVaultPage(this.vaultCurrentPage + 1);
  }

  goToVaultPage(nextPage: number): void {
    const rounded = Math.round(nextPage);
    this.vaultPage = Math.min(Math.max(1, rounded), this.vaultPageCount);
  }

  onVaultRotationDaysChange(next: number | string): void {
    const parsed = typeof next === "number" ? next : Number(next);
    if (!Number.isFinite(parsed)) {
      return;
    }
    this.vaultRotationDays = this.normalizeRotationDays(parsed);
    this.persistVaultRotationDays();
  }

  triggerVaultImport(): void {
    this.vaultImportInput?.nativeElement.click();
  }

  async onVaultImportFile(event: Event): Promise<void> {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) {
      return;
    }
    const file = target.files?.[0];
    if (!file) {
      return;
    }

    this.vaultImportBusy = true;
    this.vaultError = "";
    this.vaultStatus = "";

    try {
      const text = await file.text();
      const parsedImport = this.parseVaultImport(file.name, text);
      const entries = parsedImport.entries;
      if (!entries.length) {
        if (parsedImport.skippedRows > 0) {
          this.vaultError = this.i18n.t("passwordManager.internal.error.importFailedRows", undefined, {
            failed: parsedImport.skippedRows,
            reason: this.i18n.t("passwordManager.internal.error.importReasonMissingPassword")
          });
        } else {
          this.vaultError = this.i18n.t("passwordManager.internal.error.importEmpty");
        }
        return;
      }

      let imported = 0;
      let failed = parsedImport.skippedRows;
      const failureReasons: Record<string, number> = parsedImport.skippedRows
        ? { [this.i18n.t("passwordManager.internal.error.importReasonMissingPassword")]: parsedImport.skippedRows }
        : {};
      const importedIds: string[] = [];
      for (const payload of entries) {
        try {
          const created = await firstValueFrom(this.api.createVaultEntry(payload));
          this.vaultEntries = [created, ...this.vaultEntries.filter((item) => item.id !== created.id)];
          importedIds.push(created.id);
          imported += 1;
        } catch (error) {
          failed += 1;
          let reason = this.i18n.t("passwordManager.internal.error.importReasonUnknown");
          if (error instanceof Error) {
            reason = this.importErrorReason(error);
          } else if (typeof error === "object" && error !== null) {
            const maybeMessage = Reflect.get(error, "message");
            if (typeof maybeMessage === "string" && maybeMessage.trim()) {
              reason = this.importErrorReason({ message: maybeMessage });
            }
          }
          failureReasons[reason] = (failureReasons[reason] || 0) + 1;
        }
      }
      this.syncSelectedEntry(this.vaultEntries);
      await this.refreshVaultPasswordChecks(this.vaultEntries);
      const importedWeak = importedIds.reduce((count, id) => {
        const check = this.vaultPasswordChecks[id];
        if (!check || !check.available) {
          return count;
        }
        return count + (check.score <= 1 ? 1 : 0);
      }, 0);
      const importedReused = importedIds.reduce((count, id) => {
        const check = this.vaultPasswordChecks[id];
        if (!check || !check.available) {
          return count;
        }
        return count + (check.reused > 0 ? 1 : 0);
      }, 0);
      this.vaultStatus = this.i18n.t("passwordManager.internal.status.importedChecked", undefined, {
        count: imported,
        weak: importedWeak,
        reused: importedReused
      });
      const topFailureReason = this.topFailureReason(failureReasons);
      if (!imported && failed > 0) {
        this.vaultError = this.i18n.t("passwordManager.internal.error.importFailedRows", undefined, {
          failed,
          reason: topFailureReason
        });
      } else if (failed > 0) {
        this.vaultStatus = `${this.vaultStatus} ${this.i18n.t("passwordManager.internal.status.importPartial", undefined, {
          failed,
          reason: topFailureReason
        })}`;
      }
    } catch {
      this.vaultError = this.i18n.t("passwordManager.internal.error.importFailed");
    } finally {
      this.vaultImportBusy = false;
      target.value = "";
    }
  }

  deleteVaultEntry(entry: VaultEntryDto): void {
    const confirmed = window.confirm(
      this.i18n.t("passwordManager.internal.confirmDelete", undefined, { title: entry.title })
    );
    if (!confirmed) {
      return;
    }

    this.vaultError = "";
    this.vaultStatus = "";
    this.api.deleteVaultEntry(entry.id).subscribe({
      next: () => {
        this.vaultEntries = this.vaultEntries.filter((item) => item.id !== entry.id);
        this.hideVaultPassword(entry.id);
        if (this.selectedVaultEntryId === entry.id) {
          this.selectedVaultEntryId = this.vaultEntries[0]?.id || "";
        }
        if (this.vaultForm.id === entry.id) {
          this.resetVaultForm();
        }
        void this.refreshVaultPasswordChecks(this.vaultEntries);
        this.vaultStatus = this.i18n.t("passwordManager.internal.status.deleted");
      },
      error: (err: Error) => {
        this.vaultError = this.resolveErrorMessage(err, "passwordManager.internal.error.delete");
      }
    });
  }

  copyVaultUsername(entry: VaultEntryDto): void {
    const username = (entry.username || "").trim();
    if (!username) {
      this.vaultError = this.i18n.t("passwordManager.internal.error.usernameMissing");
      return;
    }
    copyToClipboard(username)
      .then(() => {
        this.vaultError = "";
        this.vaultStatus = this.i18n.t("passwordManager.internal.status.usernameCopied");
      })
      .catch(() => {
        this.vaultError = this.i18n.t("passwordManager.internal.error.copy");
      });
  }

  copyVaultPassword(entry: VaultEntryDto): void {
    if (this.vaultSecretLoadingId) {
      return;
    }
    this.vaultSecretLoadingId = entry.id;
    this.vaultError = "";
    this.vaultStatus = "";
    this.api.getVaultEntrySecret(entry.id).subscribe({
      next: (secret) => {
        copyToClipboard(secret.password)
          .then(() => {
            this.vaultStatus = this.i18n.t("passwordManager.internal.status.passwordCopied");
            this.vaultSecretLoadingId = "";
          })
          .catch(() => {
            this.vaultError = this.i18n.t("passwordManager.internal.error.copy");
            this.vaultSecretLoadingId = "";
          });
      },
      error: (err: Error) => {
        this.vaultSecretLoadingId = "";
        this.vaultError = this.resolveErrorMessage(err, "passwordManager.internal.error.secret");
      }
    });
  }

  copyVaultFormPassword(): void {
    const value = this.vaultForm.password.trim();
    if (!value) {
      this.vaultError = this.i18n.t("passwordManager.internal.error.passwordMissing");
      return;
    }
    copyToClipboard(value)
      .then(() => {
        this.vaultError = "";
        this.vaultStatus = this.i18n.t("passwordManager.internal.status.formPasswordCopied");
      })
      .catch(() => {
        this.vaultError = this.i18n.t("passwordManager.internal.error.copy");
      });
  }

  toggleFormPasswordVisibility(): void {
    this.showFormPassword = !this.showFormPassword;
  }

  generateVaultPassword(length = 24): void {
    const normalizedLength = Math.max(16, Math.min(64, length));
    const lower = "abcdefghijklmnopqrstuvwxyz";
    const upper = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const digits = "0123456789";
    const symbols = "!@#$%^&*()-_=+[]{}:;,.?/|";
    const all = `${lower}${upper}${digits}${symbols}`;

    const chars: string[] = [
      lower[this.randomInt(lower.length)],
      upper[this.randomInt(upper.length)],
      digits[this.randomInt(digits.length)],
      symbols[this.randomInt(symbols.length)]
    ];

    while (chars.length < normalizedLength) {
      chars.push(all[this.randomInt(all.length)]);
    }

    for (let index = chars.length - 1; index > 0; index -= 1) {
      const swapIndex = this.randomInt(index + 1);
      const current = chars[index];
      chars[index] = chars[swapIndex];
      chars[swapIndex] = current;
    }

    this.vaultForm.password = chars.join("");
    this.showFormPassword = false;
    this.vaultError = "";
    this.vaultStatus = this.i18n.t("passwordManager.internal.status.generated");
  }

  revealVaultPassword(entry: VaultEntryDto): void {
    if (this.visibleVaultPasswords[entry.id]) {
      this.hideVaultPassword(entry.id);
      return;
    }
    if (this.vaultRevealLoadingId) {
      return;
    }
    this.vaultRevealLoadingId = entry.id;
    this.vaultError = "";
    this.vaultStatus = "";
    this.api.getVaultEntrySecret(entry.id).subscribe({
      next: (secret) => {
        this.setVisibleVaultPassword(entry.id, secret.password);
        this.vaultRevealLoadingId = "";
        this.vaultStatus = this.i18n.t("passwordManager.internal.status.revealed");
      },
      error: (err: Error) => {
        this.vaultRevealLoadingId = "";
        this.vaultError = this.resolveErrorMessage(err, "passwordManager.internal.error.secret");
      }
    });
  }

  isVaultPasswordVisible(entryId: string): boolean {
    return Object.prototype.hasOwnProperty.call(this.visibleVaultPasswords, entryId);
  }

  vaultPasswordDisplay(entryId: string): string {
    const value = this.visibleVaultPasswords[entryId];
    if (value) {
      return value;
    }
    return "••••••••••••";
  }

  vaultPasswordAgeDays(entry: VaultEntryDto): number {
    const epoch = this.dateToEpoch(entry.updatedAt || entry.createdAt);
    if (!epoch) {
      return this.vaultRotationDays + 1;
    }
    const delta = Date.now() - epoch;
    if (delta <= 0) {
      return 0;
    }
    return Math.floor(delta / 86400000);
  }

  vaultRotationRemainingDays(entry: VaultEntryDto): number {
    return this.vaultRotationDays - this.vaultPasswordAgeDays(entry);
  }

  isVaultRotationDue(entry: VaultEntryDto): boolean {
    return this.vaultRotationRemainingDays(entry) <= 0;
  }

  isVaultRotationSoon(entry: VaultEntryDto): boolean {
    const remaining = this.vaultRotationRemainingDays(entry);
    return remaining > 0 && remaining <= 14;
  }

  vaultRotationClass(entry: VaultEntryDto): string {
    if (this.isVaultRotationDue(entry)) {
      return "due";
    }
    if (this.isVaultRotationSoon(entry)) {
      return "soon";
    }
    return "ok";
  }

  vaultRotationLabel(entry: VaultEntryDto): string {
    const remaining = this.vaultRotationRemainingDays(entry);
    if (remaining <= 0) {
      return this.i18n.t("passwordManager.internal.rotation.due", undefined, { days: Math.abs(remaining) });
    }
    if (remaining <= 14) {
      return this.i18n.t("passwordManager.internal.rotation.soon", undefined, { days: remaining });
    }
    return this.i18n.t("passwordManager.internal.rotation.ok", undefined, { days: remaining });
  }

  vaultFormStrengthScore(): number {
    return this.scorePassword(this.vaultForm.password || "");
  }

  vaultFormStrengthPercent(): number {
    return (this.vaultFormStrengthScore() / 4) * 100;
  }

  vaultFormStrengthClass(): string {
    return this.levelFromScore(this.vaultFormStrengthScore());
  }

  vaultFormStrengthLabel(): string {
    return this.strengthLabelFromLevel(this.levelFromScore(this.vaultFormStrengthScore()));
  }

  vaultEntryStrengthClass(entry: VaultEntryDto): string {
    const check = this.vaultPasswordChecks[entry.id];
    if (!check || !check.available) {
      return "unknown";
    }
    return check.level;
  }

  vaultEntryStrengthLabel(entry: VaultEntryDto): string {
    const check = this.vaultPasswordChecks[entry.id];
    if (!check || !check.available) {
      return this.i18n.t("passwordManager.internal.check.unknown");
    }
    return this.strengthLabelFromLevel(check.level);
  }

  vaultEntryReuseCount(entry: VaultEntryDto): number {
    const check = this.vaultPasswordChecks[entry.id];
    if (!check || !check.available) {
      return 0;
    }
    return check.reused;
  }

  formatVaultDate(value?: string): string {
    if (!value) {
      return "—";
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return "—";
    }
    return date.toLocaleString();
  }

  private scorePassword(password: string): number {
    if (!password) {
      return 0;
    }
    const hasLower = /[a-z]/.test(password);
    const hasUpper = /[A-Z]/.test(password);
    const hasDigit = /[0-9]/.test(password);
    const hasSymbol = /[^a-zA-Z0-9]/.test(password);
    const categories = [hasLower, hasUpper, hasDigit, hasSymbol].filter(Boolean).length;

    let score = 0;
    if (password.length >= 10) score += 1;
    if (password.length >= 14) score += 1;
    if (categories >= 3) score += 1;
    if (password.length >= 20 && categories === 4) score += 1;
    return Math.max(0, Math.min(4, score));
  }

  private levelFromScore(score: number): VaultCheckLevel {
    if (score <= 1) return "weak";
    if (score === 2) return "medium";
    if (score === 3) return "strong";
    return "very-strong";
  }

  private strengthLabelFromLevel(level: VaultCheckLevel): string {
    if (level === "weak") return this.i18n.t("passwordManager.internal.strength.weak");
    if (level === "medium") return this.i18n.t("passwordManager.internal.strength.medium");
    if (level === "strong") return this.i18n.t("passwordManager.internal.strength.strong");
    if (level === "very-strong") return this.i18n.t("passwordManager.internal.strength.veryStrong");
    return this.i18n.t("passwordManager.internal.check.unknown");
  }

  private async refreshVaultPasswordChecks(entries: VaultEntryDto[]): Promise<void> {
    const runId = this.vaultCheckRunId + 1;
    this.vaultCheckRunId = runId;

    if (!entries.length) {
      this.vaultChecksBusy = false;
      this.vaultPasswordChecks = {};
      return;
    }

    this.vaultChecksBusy = true;
    try {
      const response = await firstValueFrom(this.api.getVaultPasswordChecks());
      if (runId !== this.vaultCheckRunId) {
        return;
      }
      const nextChecks: Record<string, VaultPasswordCheck> = {};
      for (const entry of entries) {
        nextChecks[entry.id] = {
          available: false,
          score: 0,
          level: "unknown",
          reused: 0
        };
      }
      for (const item of response.items || []) {
        if (!nextChecks[item.entryId]) {
          continue;
        }
        nextChecks[item.entryId] = {
          available: item.available === true,
          score: Number.isFinite(item.score) ? item.score : 0,
          level: item.level || "unknown",
          reused: Number.isFinite(item.reused) ? item.reused : 0
        };
      }
      this.vaultPasswordChecks = nextChecks;
    } catch {
      if (runId !== this.vaultCheckRunId) {
        return;
      }
      const fallbackChecks: Record<string, VaultPasswordCheck> = {};
      for (const entry of entries) {
        fallbackChecks[entry.id] = {
          available: false,
          score: 0,
          level: "unknown",
          reused: 0
        };
      }
      this.vaultPasswordChecks = fallbackChecks;
    } finally {
      if (runId === this.vaultCheckRunId) {
        this.vaultChecksBusy = false;
      }
    }
  }

  private vaultImportUrl(): string {
    const base = (this.vaultUrl || "").trim().replace(/\/+$/g, "");
    if (!base) {
      return "http://localhost:8222/#/tools/import-export";
    }
    return `${base}/#/tools/import-export`;
  }

  private preOpenVaultImportTab(): Window | null {
    if (typeof window === "undefined") {
      return null;
    }
    try {
      return window.open("about:blank", "_blank", "noopener,noreferrer");
    } catch {
      return null;
    }
  }

  private closeVaultImportTab(tab: Window | null): void {
    if (!tab) return;
    try {
      tab.close();
    } catch {
      // Ignore browser restrictions.
    }
  }

  private navigateToVaultImport(tab: Window | null): void {
    if (typeof window === "undefined") {
      return;
    }
    const url = this.vaultImportUrl();
    if (tab) {
      try {
        tab.location.href = url;
        return;
      } catch {
        // Continue to fallback.
      }
    }
    window.open(url, "_blank", "noopener,noreferrer");
  }

  private restoreSetupState(): void {
    if (typeof window === "undefined") return;
    const raw = window.localStorage.getItem(PASSWORD_SETUP_STORAGE_KEY);
    if (!raw) return;
    const next = this.defaultSetupState();
    const entries = raw.split(",").map((entry) => entry.trim()).filter(Boolean);
    for (const entry of entries) {
      const pair = entry.split(":");
      if (pair.length !== 2) continue;
      const key = pair[0];
      const value = pair[1];
      if (!this.isSetupTaskKey(key)) continue;
      next[key] = value === "1";
    }
    this.setupState.set(next);
  }

  private restoreVaultRotationDays(): void {
    if (typeof window === "undefined") return;
    const raw = window.localStorage.getItem(PASSWORD_ROTATION_DAYS_STORAGE_KEY);
    if (!raw) return;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    this.vaultRotationDays = this.normalizeRotationDays(parsed);
  }

  private persistVaultRotationDays(): void {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(PASSWORD_ROTATION_DAYS_STORAGE_KEY, String(this.vaultRotationDays));
  }

  private persistSetupState(state: PasswordSetupState): void {
    if (typeof window === "undefined") return;
    const payload = this.setupTasks
      .map((task) => `${task.key}:${state[task.key] ? "1" : "0"}`)
      .join(",");
    window.localStorage.setItem(PASSWORD_SETUP_STORAGE_KEY, payload);
  }

  private defaultSetupState(): PasswordSetupState {
    return {
      entriesCreated: false,
      ownerCollectionChecked: false,
      accessTest1: false,
      accessTest2: false,
      autofillLocal: false,
      syncTwoBrowsers: false,
      extensionBrowserA: false,
      extensionBrowserB: false
    };
  }

  private isSetupTaskKey(value: string): value is PasswordSetupTaskKey {
    return this.setupTasks.some((task) => task.key === value);
  }

  private buildVaultwardenCsvTemplate(): string {
    const rows: VaultCsvRow[] = [
      {
        folder: "infra",
        name: "INFRA - Mongo local",
        notes: "Owner: GG-Project / Collection: infra",
        loginUri: "http://localhost:27017",
        loginUsername: "root",
        loginPassword: "CHANGE_ME_24PLUS"
      },
      {
        folder: "api",
        name: "API - JWT local",
        notes: "Owner: GG-Project / Collection: api",
        loginUri: "http://localhost:6000",
        loginUsername: "api-service",
        loginPassword: "CHANGE_ME_24PLUS"
      },
      {
        folder: "front",
        name: "FRONT - GG login local",
        notes: "Owner: GG-Project / Collection: front",
        loginUri: "http://localhost:4200/login",
        loginUsername: "guillaume.boileaupro@gmail.com",
        loginPassword: "CHANGE_ME_24PLUS"
      },
      {
        folder: "share",
        name: "SHARED - GitHub GG-Project",
        notes: "Owner: GG-Project / Collection: share",
        loginUri: "https://github.com",
        loginUsername: "guillaumeboileaupro",
        loginPassword: "CHANGE_ME_24PLUS"
      },
      {
        folder: "share",
        name: "SHARED - Sync Test 5",
        notes: "Owner: GG-Project / Collection: share",
        loginUri: "http://localhost:4200/login",
        loginUsername: "test1@gg-project.fr",
        loginPassword: "CHANGE_ME_24PLUS"
      }
    ];
    const header = [
      "folder",
      "favorite",
      "type",
      "name",
      "notes",
      "fields",
      "reprompt",
      "login_uri",
      "login_username",
      "login_password",
      "login_totp"
    ];
    const csvRows = [header.join(",")];
    for (const row of rows) {
      const values = [
        row.folder,
        "0",
        "login",
        row.name,
        row.notes,
        "",
        "0",
        row.loginUri,
        row.loginUsername,
        row.loginPassword,
        ""
      ];
      csvRows.push(values.map((value) => this.csvCell(value)).join(","));
    }
    return `${csvRows.join("\n")}\n`;
  }

  private csvCell(value: string): string {
    const escaped = value.replace(/"/g, "\"\"");
    return `"${escaped}"`;
  }

  private async buildVaultExportRows(): Promise<VaultExportRow[]> {
    const rows: VaultExportRow[] = [];
    const source = [...this.vaultEntries];
    for (const entry of source) {
      const secret = await firstValueFrom(this.api.getVaultEntrySecret(entry.id));
      rows.push({
        title: entry.title || "",
        username: entry.username || "",
        password: secret.password || "",
        uri: entry.uri || "",
        notes: entry.notes || "",
        createdAt: entry.createdAt || "",
        updatedAt: entry.updatedAt || ""
      });
    }
    return rows;
  }

  private downloadTextFile(filename: string, content: string, mimeType: string): void {
    if (typeof window === "undefined") return;
    const blob = new Blob([content], { type: mimeType });
    const objectUrl = window.URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = filename;
    anchor.click();
    window.URL.revokeObjectURL(objectUrl);
  }

  private exportFileStamp(): string {
    return new Date().toISOString().replace(/[:.]/g, "-");
  }

  private createVaultEntry(title: string): void {
    const payload: CreateVaultEntryRequestDto = {
      title,
      username: this.vaultForm.username.trim(),
      uri: this.vaultForm.uri.trim(),
      password: this.vaultForm.password,
      notes: this.vaultForm.notes.trim()
    };

    this.api.createVaultEntry(payload).subscribe({
      next: (entry) => {
        this.vaultEntries = [entry, ...this.vaultEntries.filter((item) => item.id !== entry.id)];
        this.selectedVaultEntryId = entry.id;
        this.vaultSaving = false;
        this.vaultForm = this.emptyVaultForm();
        this.showFormPassword = false;
        void this.refreshVaultPasswordChecks(this.vaultEntries);
        this.vaultStatus = this.i18n.t("passwordManager.internal.status.created");
      },
      error: (err: Error) => {
        this.vaultSaving = false;
        this.vaultError = this.resolveErrorMessage(err, "passwordManager.internal.error.create");
      }
    });
  }

  private updateVaultEntry(title: string): void {
    const id = this.vaultForm.id;
    if (!id) {
      this.vaultSaving = false;
      return;
    }

    const payload: UpdateVaultEntryRequestDto = {
      title,
      username: this.vaultForm.username.trim(),
      uri: this.vaultForm.uri.trim(),
      notes: this.vaultForm.notes.trim()
    };
    if (this.vaultForm.password) {
      payload.password = this.vaultForm.password;
    }

    this.api.updateVaultEntry(id, payload).subscribe({
      next: (entry) => {
        this.vaultEntries = this.vaultEntries.map((item) => (item.id === entry.id ? entry : item));
        this.hideVaultPassword(entry.id);
        this.selectedVaultEntryId = entry.id;
        this.vaultSaving = false;
        this.vaultForm = this.emptyVaultForm();
        this.showFormPassword = false;
        void this.refreshVaultPasswordChecks(this.vaultEntries);
        this.vaultStatus = this.i18n.t("passwordManager.internal.status.updated");
      },
      error: (err: Error) => {
        this.vaultSaving = false;
        this.vaultError = this.resolveErrorMessage(err, "passwordManager.internal.error.update");
      }
    });
  }

  private emptyVaultForm(): VaultFormState {
    return {
      id: "",
      title: "",
      username: "",
      password: "",
      uri: "",
      notes: ""
    };
  }

  private resolveErrorMessage(error: { message?: string } | null | undefined, fallbackKey: string): string {
    const message = (error?.message || "").trim();
    if (!message) {
      return this.i18n.t(fallbackKey);
    }
    if (message.toLowerCase() === "ok") {
      return this.i18n.t(fallbackKey);
    }
    return message;
  }

  private syncSelectedEntry(entries: VaultEntryDto[]): void {
    if (!entries.length) {
      this.selectedVaultEntryId = "";
      return;
    }
    if (!this.selectedVaultEntryId || !entries.some((entry) => entry.id === this.selectedVaultEntryId)) {
      this.selectedVaultEntryId = entries[0].id;
    }
  }

  private matchesVaultQuery(entry: VaultEntryDto, query: string): boolean {
    const haystack = [
      entry.title || "",
      entry.username || "",
      entry.uri || "",
      entry.notes || ""
    ]
      .map((value) => this.normalizeText(value))
      .join(" ");
    return haystack.includes(query);
  }

  private compareVaultEntries(left: VaultEntryDto, right: VaultEntryDto): number {
    const factor = this.vaultSortDirection === "asc" ? 1 : -1;
    if (this.vaultSortKey === "updatedAt") {
      const leftTime = this.dateToEpoch(left.updatedAt);
      const rightTime = this.dateToEpoch(right.updatedAt);
      return (leftTime - rightTime) * factor;
    }
    const leftValue = this.textForSort(left, this.vaultSortKey);
    const rightValue = this.textForSort(right, this.vaultSortKey);
    return leftValue.localeCompare(rightValue, undefined, { sensitivity: "base" }) * factor;
  }

  private textForSort(entry: VaultEntryDto, key: Exclude<VaultSortKey, "updatedAt">): string {
    if (key === "title") {
      return this.normalizeText(entry.title || "");
    }
    if (key === "username") {
      return this.normalizeText(entry.username || "");
    }
    return this.normalizeText(entry.uri || "");
  }

  private dateToEpoch(value?: string): number {
    if (!value) {
      return 0;
    }
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? 0 : date.getTime();
  }

  private normalizeRotationDays(value: number): number {
    const rounded = Math.round(value);
    if (rounded < this.vaultRotationMinDays) {
      return this.vaultRotationMinDays;
    }
    if (rounded > this.vaultRotationMaxDays) {
      return this.vaultRotationMaxDays;
    }
    return rounded;
  }

  private normalizeText(value: string): string {
    return value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  }

  private parseVaultImport(fileName: string, text: string): VaultImportParseResult {
    const normalized = text.replace(/^\uFEFF/, "").trim();
    const lower = fileName.toLowerCase();
    if (lower.endsWith(".json") || normalized.startsWith("{") || normalized.startsWith("[")) {
      return this.parseVaultJson(normalized);
    }
    return this.parseVaultCsv(normalized);
  }

  private parseVaultJson(text: string): VaultImportParseResult {
    const root = JSON.parse(text) as VaultImportValue;
    const list: VaultImportRecord[] = [];
    let skippedRows = 0;

    if (Array.isArray(root)) {
      for (const item of root) {
        if (this.isVaultImportRecord(item)) {
          list.push(item);
        }
      }
    } else if (this.isVaultImportRecord(root)) {
      if (Array.isArray(root["items"])) {
        for (const item of root["items"]) {
          if (this.isVaultImportRecord(item)) {
            list.push(item);
          }
        }
      } else {
        list.push(root);
      }
    }

    const entries: CreateVaultEntryRequestDto[] = [];
    for (let index = 0; index < list.length; index += 1) {
      const mapped = this.mapImportRecord(list[index], index);
      if (mapped) {
        entries.push(mapped);
      } else {
        skippedRows += 1;
      }
    }
    return { entries, skippedRows };
  }

  private parseVaultCsv(text: string): VaultImportParseResult {
    const normalized = text.replace(/^\uFEFF/, "").trim();
    if (!normalized) {
      return { entries: [], skippedRows: 0 };
    }
    const delimiter = this.detectCsvDelimiter(normalized);
    const matrix = this.parseCsvMatrix(normalized, delimiter);
    if (!matrix.length) {
      return { entries: [], skippedRows: 0 };
    }
    const headerIndex = this.findHeaderRowIndex(matrix);
    const headers = headerIndex >= 0
      ? matrix[headerIndex].map((header) => this.normalizeImportKey(header))
      : this.buildGenericHeaders(matrix[0].length);
    const entries: CreateVaultEntryRequestDto[] = [];
    let skippedRows = 0;
    const startIndex = headerIndex >= 0 ? headerIndex + 1 : 0;

    for (let index = startIndex; index < matrix.length; index += 1) {
      const cells = this.normalizeCsvCellsByHeaders(matrix[index], headers, delimiter);
      if (!cells.length || cells.every((cell) => !cell.trim())) {
        continue;
      }
      const record: VaultImportRecord = {};
      for (let cellIndex = 0; cellIndex < headers.length; cellIndex += 1) {
        const key = headers[cellIndex];
        if (!key) {
          continue;
        }
        record[key] = (cells[cellIndex] || "").trim();
      }
      const mapped = this.mapImportRecord(record, index - startIndex, cells, headers);
      if (mapped) {
        entries.push(mapped);
      } else {
        skippedRows += 1;
      }
    }
    return { entries, skippedRows };
  }

  private mapImportRecord(
    record: VaultImportRecord,
    index: number,
    rawCells: string[] = [],
    normalizedHeaders: string[] = []
  ): CreateVaultEntryRequestDto | null {
    const effectiveHeaders = normalizedHeaders.length
      ? normalizedHeaders.map((header) => this.normalizeImportKey(header))
      : Object.keys(record).map((key) => this.normalizeImportKey(key));
    const importSource = this.detectImportSource(effectiveHeaders);
    const loginRecord = this.readImportRecord(record["login"]);

    const uriFromKeys = this.firstImportValue(record, VAULT_IMPORT_KEYS.uri);
    const uriFromLogin = this.firstImportValue(loginRecord || {}, VAULT_IMPORT_KEYS.uri);
    const uriFromLoginUris = this.firstImportUriFromLoginUris(loginRecord);
    const uriFallback = this.pickCellByHeaderHints(rawCells, normalizedHeaders, ["url", "uri", "host", "site"]);
    const uri = uriFromKeys || uriFromLogin || uriFromLoginUris || uriFallback;

    const titleFromRecord = this.firstImportValue(record, VAULT_IMPORT_KEYS.title);
    const titleFromUri = this.titleFromUri(uri);
    const title = titleFromRecord || titleFromUri || `Import ${index + 1}`;

    const usernameFromKeys = this.firstImportValue(record, VAULT_IMPORT_KEYS.username);
    const usernameFromLogin = this.firstImportValue(loginRecord || {}, VAULT_IMPORT_KEYS.username);
    const usernameFallback = this.pickCellByHeaderHints(rawCells, normalizedHeaders, [
      "username",
      "user",
      "login",
      "email",
      "identifiant"
    ]);
    const username = usernameFromKeys || usernameFromLogin || usernameFallback;

    const passwordFromKeys = this.firstImportValue(record, VAULT_IMPORT_KEYS.password);
    const passwordFromLogin = this.firstImportValue(loginRecord || {}, VAULT_IMPORT_KEYS.password);
    const passwordFromHeaderHint = this.pickCellByHeaderHints(rawCells, normalizedHeaders, [
      "password",
      "pass",
      "pwd",
      "mot",
      "secret"
    ]);
    const positionalPassword = this.pickPositionalPassword(rawCells, uri, username);
    let password = passwordFromKeys || passwordFromLogin || passwordFromHeaderHint || positionalPassword;
    const notesFromRecord = this.firstImportValue(record, VAULT_IMPORT_KEYS.notes);
    const notesFromLogin = this.firstImportValue(loginRecord || {}, VAULT_IMPORT_KEYS.notes);
    const metadataNotes = this.buildImportMetadataNotes(record, effectiveHeaders, importSource);
    let notes = this.mergeImportNotes(notesFromRecord || notesFromLogin, metadataNotes);
    const hasVisibleValue = [title, username, uri, notes].some((value) => value.trim().length > 0);

    if (!password) {
      if (this.looksLikeImportHeaderRow(title, username, uri)) {
        return null;
      }
      if (!hasVisibleValue) {
        return null;
      }
      password = this.generateImportFallbackPassword(24);
      notes = this.mergeImportNotes(
        notes,
        "[import] password_absent_dans_source=true ; password_genere_pour_import=true"
      );
    }

    return {
      title: title.slice(0, 160),
      username: username.slice(0, 160),
      password: password.slice(0, 4096),
      uri: uri.slice(0, 2048),
      notes: notes.slice(0, 8000)
    };
  }

  private detectImportSource(headers: string[]): VaultImportSource {
    const keys = new Set(headers.map((header) => this.normalizeImportKey(header)).filter(Boolean));
    const hasFirefoxSignature =
      keys.has("guid") &&
      keys.has("timecreated") &&
      (keys.has("formactionorigin") || keys.has("httprealm") || keys.has("timepasswordchanged"));
    if (hasFirefoxSignature) {
      return "firefox";
    }
    const hasChromeSignature =
      keys.has("origin_url") ||
      keys.has("action_url") ||
      keys.has("signon_realm") ||
      keys.has("date_created");
    if (hasChromeSignature) {
      return "chrome";
    }
    const hasBitwardenSignature =
      keys.has("folder") ||
      keys.has("favorite") ||
      keys.has("reprompt") ||
      keys.has("totp") ||
      keys.has("collectionids");
    if (hasBitwardenSignature) {
      return "bitwarden";
    }
    return "generic";
  }

  private buildImportMetadataNotes(
    record: VaultImportRecord,
    headers: string[],
    source: VaultImportSource
  ): string {
    const orderedKeys: string[] = [];
    for (const header of headers) {
      const normalized = this.normalizeImportKey(header);
      if (normalized && !orderedKeys.includes(normalized)) {
        orderedKeys.push(normalized);
      }
    }
    for (const key of Object.keys(record)) {
      const normalized = this.normalizeImportKey(key);
      if (normalized && !orderedKeys.includes(normalized)) {
        orderedKeys.push(normalized);
      }
    }

    const lines: string[] = [`import_source: ${source}`];
    const uniqueLines = new Set(lines);
    const maxLines = 120;
    for (const key of orderedKeys) {
      if (lines.length >= maxLines) {
        break;
      }
      this.appendImportMetadata(lines, uniqueLines, key, record[key], 0, maxLines);
    }
    if (lines.length >= maxLines) {
      lines.push("import_metadata_truncated: true");
    }
    return lines.join("\n");
  }

  private appendImportMetadata(
    lines: string[],
    uniqueLines: Set<string>,
    path: string,
    value: VaultImportValue | undefined,
    depth: number,
    maxLines: number
  ): void {
    if (lines.length >= maxLines || depth > 4) {
      return;
    }
    const normalizedPath = this.normalizeImportKey(path);
    if (!normalizedPath || this.isImportPasswordPath(normalizedPath) || value === null || value === undefined) {
      return;
    }

    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      const raw = typeof value === "string" ? value.trim() : String(value);
      if (!raw) {
        return;
      }
      const normalizedValue = this.normalizeImportMetadataValue(normalizedPath, raw);
      const line = `${this.importMetadataLabel(normalizedPath)}: ${normalizedValue}`;
      if (!uniqueLines.has(line)) {
        uniqueLines.add(line);
        lines.push(line);
      }
      return;
    }

    if (Array.isArray(value)) {
      for (let index = 0; index < value.length; index += 1) {
        if (lines.length >= maxLines) {
          return;
        }
        this.appendImportMetadata(
          lines,
          uniqueLines,
          `${normalizedPath}_${index + 1}`,
          value[index],
          depth + 1,
          maxLines
        );
      }
      return;
    }

    if (this.isVaultImportRecord(value)) {
      for (const [childKey, childValue] of Object.entries(value)) {
        if (lines.length >= maxLines) {
          return;
        }
        const normalizedChild = this.normalizeImportKey(childKey);
        if (!normalizedChild) {
          continue;
        }
        this.appendImportMetadata(
          lines,
          uniqueLines,
          `${normalizedPath}_${normalizedChild}`,
          childValue,
          depth + 1,
          maxLines
        );
      }
    }
  }

  private importMetadataLabel(path: string): string {
    const cleaned = this.normalizeImportKey(path).replace(/_[0-9]+$/g, "");
    return cleaned.replace(/_/g, " ");
  }

  private normalizeImportMetadataValue(path: string, value: string): string {
    const compactPath = path.replace(/[^a-z0-9]/g, "");
    const hasEpochValue = /^[0-9]{9,16}$/.test(value);
    const looksLikeTimestamp =
      compactPath.includes("timecreated") ||
      compactPath.includes("timelastused") ||
      compactPath.includes("timepasswordchanged") ||
      compactPath.includes("datecreated") ||
      compactPath.includes("lastused") ||
      compactPath.includes("updatedat");
    if (hasEpochValue && looksLikeTimestamp) {
      const numeric = Number(value);
      if (Number.isFinite(numeric) && numeric > 0) {
        const milliseconds = numeric > 1_000_000_000_000 ? numeric : numeric * 1000;
        const date = new Date(milliseconds);
        if (!Number.isNaN(date.getTime())) {
          return `${value} (${date.toISOString()})`;
        }
      }
    }
    return value.length > 600 ? `${value.slice(0, 597)}...` : value;
  }

  private mergeImportNotes(baseNotes: string, metadataNotes: string): string {
    const base = baseNotes.trim();
    const meta = metadataNotes.trim();
    if (!base) {
      return meta;
    }
    if (!meta) {
      return base;
    }
    if (base.includes(meta)) {
      return base;
    }
    return `${base}\n${meta}`;
  }

  private looksLikeImportHeaderRow(title: string, username: string, uri: string): boolean {
    const tokens = [
      this.normalizeImportKey(title),
      this.normalizeImportKey(username),
      this.normalizeImportKey(uri)
    ].filter(Boolean);
    if (tokens.length < 2) {
      return false;
    }
    const headerTokens = new Set(["name", "title", "username", "login", "user", "uri", "url", "site", "host"]);
    let score = 0;
    for (const token of tokens) {
      if (headerTokens.has(token)) {
        score += 1;
      }
    }
    return score >= 2;
  }

  private isImportPasswordPath(path: string): boolean {
    const normalized = this.normalizeImportKey(path);
    if (!normalized) {
      return false;
    }
    if (VAULT_IMPORT_KEYS.password.includes(normalized)) {
      return true;
    }
    return (
      normalized.includes("password") ||
      normalized.includes("passcode") ||
      normalized.includes("mot_de_passe") ||
      normalized.endsWith("_pwd")
    );
  }

  private readImportRecord(value: VaultImportValue | undefined): VaultImportRecord | null {
    if (!value || Array.isArray(value) || typeof value !== "object") {
      return null;
    }
    return value;
  }

  private firstImportUriFromLoginUris(loginRecord: VaultImportRecord | null): string {
    if (!loginRecord) {
      return "";
    }
    const rawUris = loginRecord["uris"];
    if (!Array.isArray(rawUris)) {
      return "";
    }
    for (const item of rawUris) {
      if (!this.isVaultImportRecord(item)) {
        continue;
      }
      const value = this.importValueToString(item["uri"]);
      if (value) {
        return value;
      }
    }
    return "";
  }

  private generateImportFallbackPassword(length: number): string {
    const safeLength = Math.max(24, Math.min(64, Math.round(length)));
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*()_-+=[]{}";
    const result: string[] = [];
    for (let index = 0; index < safeLength; index += 1) {
      result.push(alphabet[this.randomInt(alphabet.length)]);
    }
    return result.join("");
  }

  private firstImportValue(record: VaultImportRecord, keys: string[]): string {
    for (const key of keys) {
      const normalizedKey = this.normalizeImportKey(key);
      const raw = record[normalizedKey];
      const value = this.importValueToString(raw);
      if (value) {
        return value;
      }
    }
    return "";
  }

  private findHeaderRowIndex(rows: string[][]): number {
    const maxRowsToInspect = Math.min(rows.length, 5);
    for (let rowIndex = 0; rowIndex < maxRowsToInspect; rowIndex += 1) {
      const normalized = rows[rowIndex].map((cell) => this.normalizeImportKey(cell));
      if (!normalized.length) {
        continue;
      }
      const hasPassword = normalized.some((cell) => VAULT_IMPORT_KEYS.password.includes(cell));
      const hasIdentity = normalized.some(
        (cell) =>
          VAULT_IMPORT_KEYS.title.includes(cell) ||
          VAULT_IMPORT_KEYS.username.includes(cell) ||
          VAULT_IMPORT_KEYS.uri.includes(cell)
      );
      if (hasPassword && hasIdentity) {
        return rowIndex;
      }
    }
    return -1;
  }

  private buildGenericHeaders(columnCount: number): string[] {
    if (columnCount <= 1) {
      return ["password"];
    }
    if (columnCount === 2) {
      return ["username", "password"];
    }
    return ["url", "username", "password", ...Array.from({ length: Math.max(0, columnCount - 3) }, (_, idx) => `col_${idx + 4}`)];
  }

  private parseCsvMatrix(text: string, delimiter: string): string[][] {
    const rows: string[][] = [];
    let currentRow: string[] = [];
    let current = "";
    let inQuotes = false;

    const pushCell = () => {
      currentRow.push(current);
      current = "";
    };

    const pushRow = () => {
      if (!currentRow.length) {
        return;
      }
      const hasValue = currentRow.some((cell) => cell.trim().length > 0);
      if (hasValue) {
        rows.push(currentRow);
      }
      currentRow = [];
    };

    for (let index = 0; index < text.length; index += 1) {
      const char = text[index];
      if (char === "\"") {
        const next = text[index + 1];
        if (inQuotes && next === "\"") {
          current += "\"";
          index += 1;
        } else {
          inQuotes = !inQuotes;
        }
        continue;
      }
      if (char === delimiter && !inQuotes) {
        pushCell();
        continue;
      }
      if ((char === "\n" || char === "\r") && !inQuotes) {
        pushCell();
        pushRow();
        if (char === "\r" && text[index + 1] === "\n") {
          index += 1;
        }
        continue;
      }
      current += char;
    }
    pushCell();
    pushRow();
    return rows;
  }

  private detectCsvDelimiter(text: string): string {
    const lines = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 8);
    if (!lines.length) {
      return ",";
    }

    const firstLine = lines[0].toLowerCase();
    if (firstLine.includes("url,username,password")) {
      return ",";
    }
    if (firstLine.includes("url;username;password")) {
      return ";";
    }
    if (firstLine.includes("url\tusername\tpassword")) {
      return "\t";
    }

    const candidates = [",", ";", "\t"];
    let best = ",";
    let bestScore = Number.NEGATIVE_INFINITY;

    for (const delimiter of candidates) {
      const counts = lines.map((line) => this.countDelimiterOutsideQuotes(line, delimiter)).filter((count) => count > 0);
      if (!counts.length) {
        continue;
      }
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
      if (!inQuotes && char === delimiter) {
        count += 1;
      }
    }
    return count;
  }

  private normalizeCsvCellsByHeaders(cells: string[], headers: string[], delimiter: string): string[] {
    if (!headers.length) {
      return cells;
    }
    if (cells.length === headers.length) {
      return cells;
    }
    if (cells.length < headers.length) {
      return [...cells, ...Array.from({ length: headers.length - cells.length }, () => "")];
    }

    const passwordIndex = this.findHeaderIndex(headers, VAULT_IMPORT_KEYS.password);
    if (passwordIndex >= 0 && passwordIndex < headers.length) {
      const trailingCount = headers.length - passwordIndex - 1;
      const head = cells.slice(0, passwordIndex);
      const tail = trailingCount > 0 ? cells.slice(cells.length - trailingCount) : [];
      const bodyEnd = trailingCount > 0 ? cells.length - trailingCount : cells.length;
      const password = cells.slice(passwordIndex, bodyEnd).join(delimiter).trim();
      const merged = [...head, password, ...tail];
      if (merged.length === headers.length) {
        return merged;
      }
    }

    return cells.slice(0, headers.length);
  }

  private findHeaderIndex(headers: string[], keys: string[]): number {
    for (let index = 0; index < headers.length; index += 1) {
      const header = headers[index];
      if (keys.includes(header)) {
        return index;
      }
      if (keys.some((key) => header.includes(key))) {
        return index;
      }
    }
    return -1;
  }

  private pickCellByHeaderHints(rawCells: string[], headers: string[], hints: string[]): string {
    if (!rawCells.length || !headers.length) {
      return "";
    }
    const min = Math.min(rawCells.length, headers.length);
    for (let index = 0; index < min; index += 1) {
      const key = headers[index] || "";
      const value = (rawCells[index] || "").trim();
      if (!value) {
        continue;
      }
      if (hints.some((hint) => key.includes(hint))) {
        return value;
      }
    }
    return "";
  }

  private pickPositionalPassword(rawCells: string[], uri: string, username: string): string {
    if (!rawCells.length) {
      return "";
    }
    const candidates = rawCells.map((cell) => cell.trim()).filter(Boolean);
    if (!candidates.length) {
      return "";
    }
    const normalizedUri = uri.trim().toLowerCase();
    const normalizedUsername = username.trim().toLowerCase();
    const filtered = candidates.filter((candidate) => {
      const lower = candidate.toLowerCase();
      if (lower === normalizedUri || lower === normalizedUsername) {
        return false;
      }
      if (this.looksLikeUrl(candidate)) {
        return false;
      }
      return true;
    });
    const source = filtered.length ? filtered : candidates;
    if (source.length >= 3) {
      return source[2];
    }
    return source[source.length - 1] || "";
  }

  private looksLikeUrl(value: string): boolean {
    const lower = value.trim().toLowerCase();
    return (
      lower.startsWith("http://") ||
      lower.startsWith("https://") ||
      lower.startsWith("ftp://") ||
      lower.startsWith("chrome://") ||
      lower.startsWith("chrome-extension://") ||
      lower.startsWith("file://") ||
      lower.startsWith("about:") ||
      lower.startsWith("moz-extension://")
    );
  }

  private normalizeImportKey(value: string): string {
    return value.trim().toLowerCase().replace(/[^a-z0-9_]/g, "_");
  }

  private importValueToString(value: VaultImportValue | undefined): string {
    if (typeof value === "string") {
      return value.trim();
    }
    if (typeof value === "number") {
      return String(value);
    }
    if (typeof value === "boolean") {
      return value ? "true" : "false";
    }
    return "";
  }

  private importErrorReason(error: { message?: string } | null | undefined): string {
    const raw = this.resolveErrorMessage(error, "passwordManager.internal.error.importFailed");
    const message = raw.trim();
    if (!message) {
      return this.i18n.t("passwordManager.internal.error.importReasonUnknown");
    }
    return message.length > 120 ? `${message.slice(0, 117)}...` : message;
  }

  private topFailureReason(reasons: Record<string, number>): string {
    const pairs = Object.entries(reasons);
    if (!pairs.length) {
      return this.i18n.t("passwordManager.internal.error.importReasonUnknown");
    }
    pairs.sort((left, right) => right[1] - left[1]);
    return pairs[0][0];
  }

  private isVaultImportRecord(value: VaultImportValue): value is VaultImportRecord {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
  }

  private titleFromUri(uri: string): string {
    const clean = uri.trim();
    if (!clean) {
      return "";
    }
    try {
      const url = new URL(clean.includes("://") ? clean : `https://${clean}`);
      const hostname = url.hostname.replace(/^www\./, "");
      return hostname || clean;
    } catch {
      return clean.slice(0, 160);
    }
  }

  private setVisibleVaultPassword(entryId: string, password: string): void {
    this.hideVaultPassword(entryId);
    this.visibleVaultPasswords = { ...this.visibleVaultPasswords, [entryId]: password };
    const timer = setTimeout(() => this.hideVaultPassword(entryId), 15000);
    this.visibleVaultPasswordTimers[entryId] = timer;
  }

  private hideVaultPassword(entryId: string): void {
    const timer = this.visibleVaultPasswordTimers[entryId];
    if (timer) {
      clearTimeout(timer);
      delete this.visibleVaultPasswordTimers[entryId];
    }
    if (!Object.prototype.hasOwnProperty.call(this.visibleVaultPasswords, entryId)) {
      return;
    }
    const next = { ...this.visibleVaultPasswords };
    delete next[entryId];
    this.visibleVaultPasswords = next;
  }

  private pruneVisiblePasswords(): void {
    const validIds = new Set(this.vaultEntries.map((entry) => entry.id));
    for (const entryId of Object.keys(this.visibleVaultPasswords)) {
      if (!validIds.has(entryId)) {
        this.hideVaultPassword(entryId);
      }
    }
  }

  private clearAllVisiblePasswords(): void {
    for (const entryId of Object.keys(this.visibleVaultPasswords)) {
      this.hideVaultPassword(entryId);
    }
  }

  private randomInt(maxExclusive: number): number {
    if (maxExclusive <= 0) {
      return 0;
    }
    if (typeof globalThis.crypto !== "undefined" && typeof globalThis.crypto.getRandomValues === "function") {
      const buffer = new Uint32Array(1);
      globalThis.crypto.getRandomValues(buffer);
      return buffer[0] % maxExclusive;
    }
    return Math.floor(Math.random() * maxExclusive);
  }

  private readonly visibleVaultPasswordTimers: Record<string, ReturnType<typeof setTimeout>> = {};
}
