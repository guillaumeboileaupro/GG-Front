import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ApiService, AdminErrorLogDto, AdminErrorLogSource } from "../../core/api/api.service";
import { I18nService } from "../../core/utils/i18n.service";

@Component({
  selector: "admin-error-logs-page",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "./admin-error-logs-page.component.html",
  styleUrls: ["./admin-error-logs-page.component.css"]
})
export class AdminErrorLogsPageComponent implements OnInit {
  logs: AdminErrorLogDto[] = [];
  total = 0;
  logFile = "";
  loading = false;
  exportLoading = false;
  error = "";
  exportStatus = "";
  lastUpdatedAt = "";
  search = "";
  source: "" | AdminErrorLogSource = "";
  statusCodeFilter = "";
  limit = 200;
  exportFrom = "";
  exportTo = "";

  constructor(private api: ApiService, public i18n: I18nService) {}

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.loading = true;
    this.error = "";
    const parsedStatusCode = this.parseStatusCode(this.statusCodeFilter);
    if (this.statusCodeFilter.trim() && parsedStatusCode === null) {
      this.error = this.i18n.t("admin.errorLogs.statusCodeInvalid");
      this.loading = false;
      return;
    }

    this.api
      .listAdminErrorLogs({
        limit: this.limit,
        source: this.source || undefined,
        statusCode: parsedStatusCode ?? undefined,
        q: this.search || undefined,
        from: this.exportFrom || undefined,
        to: this.exportTo || undefined
      })
      .subscribe({
        next: (resp) => {
          this.logs = resp.items || [];
          this.total = resp.total || 0;
          this.logFile = resp.logFile || "";
          this.lastUpdatedAt = new Date().toISOString();
          this.loading = false;
        },
        error: (err: Error) => {
          this.error = err.message;
          this.loading = false;
        }
      });
  }

  exportLogs() {
    this.error = "";
    this.exportStatus = "";

    const parsedStatusCode = this.parseStatusCode(this.statusCodeFilter);
    if (this.statusCodeFilter.trim() && parsedStatusCode === null) {
      this.error = this.i18n.t("admin.errorLogs.statusCodeInvalid");
      return;
    }

    const fromTs = this.parseDateInput(this.exportFrom, false);
    const toTs = this.parseDateInput(this.exportTo, true);
    if (fromTs !== null && toTs !== null && fromTs > toTs) {
      this.error = this.i18n.t("admin.errorLogs.export.periodError");
      return;
    }

    this.exportLoading = true;
    this.api
      .downloadAdminErrorLogsExport({
        source: this.source || undefined,
        statusCode: parsedStatusCode ?? undefined,
        q: this.search || undefined,
        from: this.exportFrom || undefined,
        to: this.exportTo || undefined
      })
      .subscribe({
        next: (response) => {
          const blob = response.body;
          if (!blob) {
            this.error = this.i18n.t("common.error");
            this.exportLoading = false;
            return;
          }

          const header = response.headers.get("content-disposition");
          const fileName = this.extractFilename(header) || "error-logs-all.json.gz";
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = fileName;
          link.style.display = "none";
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          setTimeout(() => URL.revokeObjectURL(url), 500);

          this.exportStatus = this.i18n.t("admin.errorLogs.export.done");
          this.exportLoading = false;
        },
        error: (err: Error) => {
          this.error = err.message;
          this.exportLoading = false;
        }
      });
  }

  resetFilters() {
    this.search = "";
    this.source = "";
    this.statusCodeFilter = "";
    this.limit = 200;
    this.exportFrom = "";
    this.exportTo = "";
    this.exportStatus = "";
    this.load();
  }

  private parseStatusCode(value: string): number | null {
    const trimmed = (value || "").trim();
    if (!trimmed) {
      return null;
    }
    const n = Number.parseInt(trimmed, 10);
    if (!Number.isFinite(n) || n < 100 || n > 599) {
      return null;
    }
    return n;
  }

  private extractFilename(contentDisposition: string | null): string | null {
    if (!contentDisposition) {
      return null;
    }

    const utf8Match = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
    if (utf8Match?.[1]) {
      try {
        return decodeURIComponent(utf8Match[1]);
      } catch {
        // Fall back to plain filename parsing below.
      }
    }

    const basicMatch = contentDisposition.match(/filename="?([^";]+)"?/i);
    return basicMatch?.[1] || null;
  }

  private parseDateInput(value: string, endOfDay: boolean): number | null {
    const normalized = (value || "").trim();
    if (!normalized) {
      return null;
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
      const iso = endOfDay ? `${normalized}T23:59:59.999Z` : `${normalized}T00:00:00.000Z`;
      const ts = Date.parse(iso);
      return Number.isFinite(ts) ? ts : null;
    }
    const ts = Date.parse(normalized);
    return Number.isFinite(ts) ? ts : null;
  }
}
