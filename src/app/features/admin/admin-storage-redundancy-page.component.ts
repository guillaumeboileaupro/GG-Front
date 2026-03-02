import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Observable, forkJoin } from "rxjs";
import {
  AdminStorageRedundancyActionResultDto,
  AdminStorageRedundancyRunDto,
  AdminStorageRedundancyStateDto,
  AdminStorageRedundancyStatusDto,
  ApiService
} from "../../core/api/api.service";
import { I18nService } from "../../core/utils/i18n.service";

type OperationType = "sync" | "verify" | "repair";

@Component({
  selector: "admin-storage-redundancy-page",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "./admin-storage-redundancy-page.component.html",
  styleUrls: ["./admin-storage-redundancy-page.component.css"]
})
export class AdminStorageRedundancyPageComponent implements OnInit {
  status: AdminStorageRedundancyStatusDto | null = null;
  loading = false;
  runningAction: "" | OperationType = "";
  error = "";
  message = "";
  repairTarget = "disk2";
  repairSource = "disk1";
  lastAction: AdminStorageRedundancyActionResultDto | null = null;
  runs: AdminStorageRedundancyRunDto[] = [];

  constructor(private api: ApiService, public i18n: I18nService) {}

  ngOnInit(): void {
    this.refresh();
  }

  refresh() {
    this.loading = true;
    this.error = "";
    forkJoin({
      status: this.api.getAdminStorageRedundancyStatus(),
      runs: this.api.listAdminStorageRedundancyRuns(20)
    }).subscribe({
      next: ({ status, runs }) => {
        this.status = status;
        this.runs = runs || [];
        this.loading = false;
      },
      error: (err: Error) => {
        this.error = err.message;
        this.loading = false;
      }
    });
  }

  runSync() {
    this.runAction("sync");
  }

  runVerify() {
    this.runAction("verify");
  }

  runRepair() {
    const target = (this.repairTarget || "").trim();
    if (!target) {
      this.error = this.i18n.t("admin.storageRedundancy.targetRequired");
      return;
    }
    const source = (this.repairSource || "").trim();
    this.runAction("repair", { target, source: source || undefined });
  }

  stateStatusLabel(state: AdminStorageRedundancyStateDto | null): string {
    if (!state) {
      return this.i18n.t("admin.storageRedundancy.state.none");
    }
    if (state.status === "ok") {
      return this.i18n.t("admin.storageRedundancy.status.ok");
    }
    return state.status || this.i18n.t("admin.storageRedundancy.status.unknown");
  }

  reasonLabel(reason?: string): string {
    const normalized = (reason || "").trim();
    if (!normalized) {
      return this.i18n.t("common.na");
    }
    if (normalized === "active") {
      return this.i18n.t("admin.storageRedundancy.reason.active");
    }
    if (normalized === "disabled_by_config") {
      return this.i18n.t("admin.storageRedundancy.reason.disabledByConfig");
    }
    if (normalized.startsWith("not_enough_disks")) {
      return this.i18n.t("admin.storageRedundancy.reason.notEnoughDisks", undefined, {
        detail: normalized.replace("not_enough_disks", "").replace(/[()]/g, "")
      });
    }
    return normalized;
  }

  list(value: string[] | undefined): string {
    if (!value?.length) {
      return this.i18n.t("common.na");
    }
    return value.join(", ");
  }

  hasRealDiskRedundancyWarning(): boolean {
    if (!this.status || this.status.hostDiskCount === null) {
      return false;
    }
    return this.status.hostDiskCount < 2;
  }

  hasMongoHistory(): boolean {
    return this.runs.length > 0;
  }

  operationLabel(operation: "sync" | "verify" | "repair"): string {
    if (operation === "sync") {
      return this.i18n.t("admin.storageRedundancy.sync");
    }
    if (operation === "verify") {
      return this.i18n.t("admin.storageRedundancy.verify");
    }
    return this.i18n.t("admin.storageRedundancy.repair");
  }

  private runAction(type: OperationType, payload?: { target: string; source?: string }) {
    this.runningAction = type;
    this.error = "";
    this.message = "";

    let request$: Observable<AdminStorageRedundancyActionResultDto>;
    if (type === "sync") {
      request$ = this.api.runAdminStorageRedundancySync();
    } else if (type === "verify") {
      request$ = this.api.runAdminStorageRedundancyVerify();
    } else {
      if (!payload?.target?.trim()) {
        this.error = this.i18n.t("admin.storageRedundancy.targetRequired");
        this.runningAction = "";
        return;
      }
      request$ = this.api.runAdminStorageRedundancyRepair({
        target: payload.target.trim(),
        source: payload.source?.trim() || undefined
      });
    }

    request$.subscribe({
      next: (result) => {
        this.lastAction = result;
        this.status = result.status;
        this.api.listAdminStorageRedundancyRuns(20).subscribe({
          next: (runs) => {
            this.runs = runs || [];
          },
          error: () => {
            this.runs = [this.toRunFromAction(type, result, payload), ...this.runs].slice(0, 20);
          }
        });
        this.message = result.ok
          ? this.i18n.t("admin.storageRedundancy.runSuccess")
          : this.i18n.t("admin.storageRedundancy.runFailure");
        this.runningAction = "";
      },
      error: (err: Error) => {
        this.error = err.message;
        this.runningAction = "";
      }
    });
  }

  private toRunFromAction(
    operation: OperationType,
    result: AdminStorageRedundancyActionResultDto,
    payload?: { target: string; source?: string }
  ): AdminStorageRedundancyRunDto {
    return {
      id: `local-${result.ranAt}-${operation}`,
      operation,
      ok: result.ok,
      exitCode: result.exitCode,
      durationMs: result.durationMs,
      command: result.command,
      output: result.output,
      ranAt: result.ranAt,
      target: payload?.target,
      source: payload?.source,
      status: {
        project: result.status.project,
        redundancyActive: result.status.redundancyActive,
        redundancyReason: result.status.redundancyReason,
        primaryVolume: result.status.primaryVolume,
        mirrorVolumes: result.status.mirrorVolumes,
        detectedVolumeCount: result.status.detectedVolumeCount
      },
      statusError: result.status.error
    };
  }
}
