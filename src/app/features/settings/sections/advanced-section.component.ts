import { Component } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { HttpClient } from "@angular/common/http";
import { SettingsService } from "../services/settings.service";
import { DateFormat } from "../settings.model";
import { formatDateTime } from "../../../core/utils/date.util";
import { I18nService } from "../../../core/utils/i18n.service";

@Component({
  selector: "app-settings-advanced",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "./advanced-section.component.html",
  styleUrls: ["./advanced-section.component.css"]
})
export class AdvancedSectionComponent {
  navItems = [
    { id: "general", labelKey: "settings.advanced.nav.general" },
    { id: "storage", labelKey: "settings.advanced.nav.storage" },
    { id: "security", labelKey: "settings.advanced.nav.security" },
    { id: "monitoring", labelKey: "settings.advanced.nav.monitoring" },
    { id: "notifications", labelKey: "settings.advanced.nav.notifications" },
    { id: "integrations", labelKey: "settings.advanced.nav.integrations" },
    { id: "developer", labelKey: "settings.advanced.nav.developer" },
    { id: "danger", labelKey: "settings.advanced.nav.danger" }
  ] as const;
  activeNavId: (typeof this.navItems)[number]["id"] = "general";
  mobileNavId: (typeof this.navItems)[number]["id"] = "general";
  language = this.settings.snapshot.advanced.language;
  timezone = this.settings.snapshot.advanced.timezone;
  dateFormat: DateFormat = this.settings.snapshot.advanced.dateFormat;
  resetOpen = false;
  preview = formatDateTime(new Date());
  reportOpen = false;
  reportRaw = "";
  reportSections: Array<{ title: string; body: string }> = [];
  status = "";
  healthLoading = false;
  health: { status: string; timestamp: string } | null = null;
  healthError = "";
  doctorLoading = false;
  doctorError = "";
  preferencesSaving = false;
  private savingTimer: ReturnType<typeof setTimeout> | null = null;
  doctorMeta: { ok: boolean; exitCode: number; durationMs: number } | null = null;

  constructor(private settings: SettingsService, private http: HttpClient, public i18n: I18nService) {}

  get preferencesDirty() {
    const advanced = this.settings.snapshot.advanced;
    return (
      this.language !== advanced.language ||
      this.timezone !== advanced.timezone ||
      this.dateFormat !== advanced.dateFormat
    );
  }

  selectNav(navId: (typeof this.navItems)[number]["id"]) {
    this.activeNavId = navId;
    this.mobileNavId = navId;
    this.scrollToSection(navId);
  }

  onMobileNavChange(navId: string) {
    const entry = this.navItems.find((item) => item.id === navId);
    if (!entry) return;
    this.selectNav(entry.id);
  }

  saveAllPreferences() {
    const changedLanguage = this.language !== this.settings.snapshot.advanced.language;
    const changedTimezone = this.timezone !== this.settings.snapshot.advanced.timezone;
    const changedDateFormat = this.dateFormat !== this.settings.snapshot.advanced.dateFormat;

    if (changedLanguage) this.settings.setLanguage(this.language);
    if (changedTimezone) this.settings.setTimezone(this.timezone);
    if (changedDateFormat) this.settings.setDateFormat(this.dateFormat);

    if (changedLanguage || changedTimezone || changedDateFormat) {
      this.refreshPreview();
      this.showSaveFeedback(this.i18n.t("settings.status.updated"));
      return;
    }
    this.setStatus(this.i18n.t("settings.advanced.status.noChanges"));
  }

  saveLanguage() {
    if (this.language !== this.settings.snapshot.advanced.language) {
      this.settings.setLanguage(this.language);
      this.showSaveFeedback(this.i18n.t("settings.status.updated"));
    }
    this.refreshPreview();
  }

  saveTimezone() {
    if (this.timezone !== this.settings.snapshot.advanced.timezone) {
      this.settings.setTimezone(this.timezone);
      this.showSaveFeedback(this.i18n.t("settings.status.updated"));
    }
    this.refreshPreview();
  }

  saveDateFormat() {
    if (this.dateFormat !== this.settings.snapshot.advanced.dateFormat) {
      this.settings.setDateFormat(this.dateFormat);
      this.showSaveFeedback(this.i18n.t("settings.status.updated"));
    }
    this.refreshPreview();
  }

  resetUi() {
    this.settings.resetUi();
    this.language = this.settings.snapshot.advanced.language;
    this.timezone = this.settings.snapshot.advanced.timezone;
    this.dateFormat = this.settings.snapshot.advanced.dateFormat;
    this.refreshPreview();
    this.setStatus(this.i18n.t("settings.advanced.status.resetUi"));
  }

  openReset() {
    this.resetOpen = true;
  }

  closeReset() {
    this.resetOpen = false;
  }

  confirmReset() {
    this.settings.resetApp();
    this.resetOpen = false;
    this.setStatus(this.i18n.t("settings.advanced.status.resetApp"));
  }

  private refreshPreview() {
    this.preview = formatDateTime(new Date());
  }

  copyDoctor() {
    const command = "make doctor";
    navigator.clipboard?.writeText(command);
    this.setStatus(this.i18n.t("settings.advanced.status.commandCopied"));
  }

  toggleReport() {
    this.reportOpen = !this.reportOpen;
    if (this.reportOpen && !this.reportRaw) {
      this.reportSections = [];
    }
  }

  parseReport() {
    const text = this.reportRaw || "";
    const lines = text.split(/\r?\n/);
    const sections: Array<{ title: string; body: string[] }> = [];
    let current: { title: string; body: string[] } | null = null;

    const pushCurrent = () => {
      if (current) sections.push(current);
      current = null;
    };

    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith("==")) {
        pushCurrent();
        const title = trimmed.replace(/^==\s*/, "").replace(/\s*==$/, "");
        current = { title, body: [] };
        continue;
      }
      if (trimmed.toLowerCase() === "actions recommandees:" || trimmed.toLowerCase() === "actions recommandées:") {
        pushCurrent();
        current = { title: this.i18n.t("settings.advanced.actionsRecommended"), body: [] };
        continue;
      }
      if (!current) {
        current = { title: this.i18n.t("settings.advanced.report"), body: [] };
      }
      current.body.push(line);
    }
    pushCurrent();
    this.reportSections = sections
      .filter((section) => section.body.some((row) => row.trim().length))
      .map((section) => {
        const body = section.body.join("\n");
        const cleaned = body.replace(/^\n+|\n+$/g, "");
        return { title: section.title, body: cleaned };
      });
  }

  runDoctor() {
    this.doctorLoading = true;
    this.doctorError = "";
    this.http.get<{ ok: boolean; exitCode: number; durationMs: number; output: string }>("/settings/doctor").subscribe({
      next: (resp) => {
        this.doctorLoading = false;
        this.doctorMeta = { ok: resp.ok, exitCode: resp.exitCode, durationMs: resp.durationMs };
        this.reportRaw = resp.output || "";
        this.parseReport();
        this.reportOpen = true;
      },
      error: (err) => {
        this.doctorLoading = false;
        this.reportOpen = true;
        const output = typeof err?.error === "string" ? err.error : err?.error?.output;
        if (typeof output === "string" && output.trim()) {
          this.reportRaw = output;
          this.parseReport();
        }
        if (err?.status === 403) {
          this.doctorError = this.i18n.t("settings.advanced.error.adminRequired");
          return;
        }
        if (err?.status === 0) {
          this.doctorError = this.i18n.t("settings.advanced.error.diagnosticOffline");
          return;
        }
        this.doctorError = this.i18n.t("settings.advanced.error.diagnosticFailed");
      }
    });
  }

  checkApi() {
    this.healthLoading = true;
    this.healthError = "";
    this.http.get<{ status: string; timestamp: string }>("/health").subscribe({
      next: (resp) => {
        this.health = resp;
        this.healthLoading = false;
      },
      error: () => {
        this.healthLoading = false;
        this.healthError = this.i18n.t("settings.advanced.error.apiUnavailable");
      }
    });
  }

  private scrollToSection(sectionId: string) {
    if (typeof document === "undefined") return;
    const target = document.getElementById(`advanced-${sectionId}`);
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  private showSaveFeedback(message: string) {
    this.preferencesSaving = true;
    if (this.savingTimer) {
      clearTimeout(this.savingTimer);
      this.savingTimer = null;
    }
    this.setStatus(message);
    this.savingTimer = setTimeout(() => {
      this.preferencesSaving = false;
    }, 650);
  }

  private setStatus(message: string) {
    this.status = message;
    setTimeout(() => (this.status = ""), 2000);
  }
}
