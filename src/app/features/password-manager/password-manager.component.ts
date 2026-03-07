import { CommonModule } from "@angular/common";
import { Component, signal } from "@angular/core";
import { AppConfigService } from "../../core/config/app-config.service";
import { I18nService } from "../../core/utils/i18n.service";
import { copyToClipboard } from "../../core/utils/clipboard.util";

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

const PASSWORD_SETUP_STORAGE_KEY = "gg.passwordManager.rollout.v1";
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
  selector: "app-password-manager",
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./password-manager.component.html",
  styleUrls: ["./password-manager.component.css"]
})
export class PasswordManagerComponent {
  copying = signal(false);
  copied = signal(false);
  templateDownloaded = signal(false);
  setupState = signal<PasswordSetupState>(this.defaultSetupState());
  setupTasks = PASSWORD_SETUP_TASKS;
  private readonly firefoxAddonUrl = "https://addons.mozilla.org/firefox/addon/bitwarden-password-manager/";
  private readonly chromiumExtensionUrl = "https://chromewebstore.google.com/detail/bitwarden-free-password-m/nngceckbapebfimnlniiiahkandclblb";

  constructor(private cfg: AppConfigService, public i18n: I18nService) {
    this.restoreSetupState();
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
}
