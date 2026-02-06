import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { FormsModule } from "@angular/forms";
import { ApiService } from "../../core/api/api.service";
import { SnackbarService } from "../../core/ui/snackbar.service";
import { I18nService } from "../../core/utils/i18n.service";
import { formatDateTime } from "../../core/utils/date.util";
import { Observable } from "rxjs";

type ConnectionStatus = "online" | "degraded" | "offline";
type HealthStatus = "ok" | "warning" | "critical";
type PortProtocol = "TCP" | "UDP";
type PortScope = "LAN" | "WAN";
type DiskHealth = HealthStatus;

type PortConfig = {
  id: string;
  name: string;
  description?: string;
  port: number;
  protocol: PortProtocol;
  open: boolean;
  scope: PortScope;
};

type TrendSeries = {
  current: number;
  peak: number;
  data: number[];
};

type DiskInfo = {
  id: string;
  name: string;
  model: string;
  serial: string;
  mount: string;
  fs: string;
  sizeGb: number;
  usedGb: number;
  temp?: number | null;
  health: DiskHealth;
};

type MonitoringSummary = {
  generatedAt: string;
  connection: {
    status: ConnectionStatus;
    pingMs: number | null;
    latencyMs: number | null;
    jitterMs: number | null;
    availability: number | null;
    uptimeHours: number;
    history: number[];
  };
  network: {
    download: TrendSeries;
    upload: TrendSeries;
    sessions: number;
    loss: number | null;
  };
  cpu: {
    usage: number;
    temp: number | null;
    load: string;
    history: number[];
  };
  ram: {
    usedGb: number;
    totalGb: number;
    cachedGb: number;
  };
  storage: {
    usedGb: number;
    totalGb: number;
    iops: number | null;
    history: number[];
    disks: DiskInfo[];
  };
  ports: PortConfig[];
};

type MonitoringSource = "local" | "docker";
type StorageTotals = Pick<MonitoringSummary["storage"], "usedGb" | "totalGb" | "iops" | "history">;

@Component({
  selector: "app-monitoring",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "./monitoring.component.html",
  styleUrls: ["./monitoring.component.css"]
})
export class MonitoringComponent implements OnInit {
  lastUpdated: Date | null = null;
  loading = false;
  error: string | null = null;
  debugOpen = false;
  missingMetrics: string[] = [];
  lastSummary: MonitoringSummary | null = null;
  hasSummary = false;

  source: MonitoringSource = this.readSource();
  dockerBaseUrl = this.readDockerUrl();

  connection: MonitoringSummary["connection"] = {
    status: "offline" as ConnectionStatus,
    pingMs: null,
    latencyMs: null,
    jitterMs: null,
    availability: null,
    uptimeHours: 0,
    history: []
  };

  download: TrendSeries = {
    current: 0,
    peak: 0,
    data: []
  };

  upload: TrendSeries = {
    current: 0,
    peak: 0,
    data: []
  };

  networkLoss: number | null = null;
  activeSessions = 0;

  cpu: MonitoringSummary["cpu"] = {
    usage: 0,
    temp: null,
    load: "—",
    history: []
  };

  ram: MonitoringSummary["ram"] = {
    usedGb: 0,
    totalGb: 0,
    cachedGb: 0
  };

  disk: StorageTotals = {
    usedGb: 0,
    totalGb: 0,
    iops: null,
    history: []
  };

  disks: DiskInfo[] = [];

  ports: PortConfig[] = [];

  private dirtyPorts = new Set<string>();

  private savingPorts = new Set<string>();

  constructor(
    private api: ApiService,
    private http: HttpClient,
    private snack: SnackbarService,
    public i18n: I18nService
  ) {}

  ngOnInit(): void {
    this.loadSummary();
  }

  refresh() {
    this.loadSummary(true);
  }

  onSourceChange() {
    this.saveSource();
    this.loadSummary(true);
  }

  onDockerUrlBlur() {
    this.saveDockerUrl();
    if (this.source === "docker") {
      this.loadSummary(true);
    }
  }

  private loadSummary(showToast = false) {
    this.loading = true;
    this.error = null;
    this.getSummaryRequest().subscribe({
      next: (summary) => {
        this.loading = false;
        this.applySummary(summary);
        this.dirtyPorts.clear();
        this.savingPorts.clear();
        if (showToast) this.snack.show(this.i18n.t("monitoring.status.refreshed"), "success");
      },
      error: (err: Error) => {
        this.loading = false;
        this.resetData();
        const message = err?.message || this.i18n.t("monitoring.error.loadFailed");
        this.error = message;
        this.snack.show(message, "error");
        // Surface error details for debugging in console
        // eslint-disable-next-line no-console
        console.error("[monitoring] load failed", err);
      }
    });
  }

  private applySummary(summary: MonitoringSummary) {
    this.lastSummary = summary;
    this.hasSummary = true;
    this.lastUpdated = new Date(summary.generatedAt);
    this.connection = summary.connection;
    this.download = summary.network.download;
    this.upload = summary.network.upload;
    this.networkLoss = summary.network.loss;
    this.activeSessions = summary.network.sessions ?? 0;
    this.cpu = summary.cpu;
    this.ram = summary.ram;
    this.disk = {
      usedGb: summary.storage.usedGb,
      totalGb: summary.storage.totalGb,
      iops: summary.storage.iops,
      history: summary.storage.history
    };
    this.disks = summary.storage.disks ?? [];
    this.ports = (summary.ports ?? []).map((port) => ({
      ...port,
      description: port.description ?? ""
    }));
    this.missingMetrics = this.collectMissingMetrics(summary);
  }

  private resetData() {
    this.lastSummary = null;
    this.hasSummary = false;
    this.lastUpdated = null;
    this.connection = {
      status: "offline",
      pingMs: null,
      latencyMs: null,
      jitterMs: null,
      availability: null,
      uptimeHours: 0,
      history: []
    };
    this.download = { current: 0, peak: 0, data: [] };
    this.upload = { current: 0, peak: 0, data: [] };
    this.networkLoss = null;
    this.activeSessions = 0;
    this.cpu = { usage: 0, temp: null, load: "—", history: [] };
    this.ram = { usedGb: 0, totalGb: 0, cachedGb: 0 };
    this.disk = { usedGb: 0, totalGb: 0, iops: null, history: [] };
    this.disks = [];
    this.ports = [];
    this.missingMetrics = [];
  }

  markDirty(port: PortConfig) {
    this.dirtyPorts.add(port.id);
  }

  isDirty(port: PortConfig) {
    return this.dirtyPorts.has(port.id);
  }

  applyPort(port: PortConfig) {
    if (this.savingPorts.has(port.id)) return;
    this.savingPorts.add(port.id);
    this.updatePortRequest(port).subscribe({
      next: () => {
        this.savingPorts.delete(port.id);
        this.dirtyPorts.delete(port.id);
        this.snack.show(this.i18n.t("monitoring.ports.saved", undefined, { name: port.name }), "success");
      },
      error: () => {
        this.savingPorts.delete(port.id);
        this.snack.show(this.i18n.t("monitoring.ports.saveError"), "error");
      }
    });
  }

  isSaving(port: PortConfig) {
    return this.savingPorts.has(port.id);
  }

  statusLabel() {
    switch (this.connection.status) {
      case "degraded":
        return this.i18n.t("monitoring.connection.status.degraded");
      case "offline":
        return this.i18n.t("monitoring.connection.status.offline");
      case "online":
      default:
        return this.i18n.t("monitoring.connection.status.online");
    }
  }

  formatLastUpdate() {
    if (!this.lastUpdated) return "—";
    return formatDateTime(this.lastUpdated);
  }

  formatUptime(hours: number) {
    if (!this.hasSummary) return "—";
    const days = Math.floor(hours / 24);
    const hrs = Math.floor(hours % 24);
    return this.i18n.t("monitoring.connection.uptimeValue", undefined, { days, hours: hrs });
  }

  diskCount() {
    return this.disks.length;
  }

  diskCountLabel() {
    return this.hasSummary ? String(this.disks.length) : "—";
  }

  formatSessions(value: number) {
    return this.hasSummary ? String(value) : "—";
  }

  formatMbps(value: number) {
    if (!this.hasSummary) return "—";
    if (value >= 1000) return `${(value / 1000).toFixed(1)} Gb/s`;
    return `${value.toFixed(0)} Mb/s`;
  }

  formatSize(valueGb: number) {
    if (!this.hasSummary) return "—";
    if (valueGb >= 1024) return `${(valueGb / 1024).toFixed(1)} TB`;
    return `${Math.round(valueGb)} GB`;
  }

  formatTemp(temp: number | null | undefined) {
    if (!this.hasSummary) return "—";
    if (temp === null || temp === undefined || Number.isNaN(temp)) return "—";
    return `${temp}°C`;
  }

  formatMs(value: number | null | undefined) {
    if (!this.hasSummary) return "—";
    if (value === null || value === undefined || Number.isNaN(value)) return "—";
    return `${value} ms`;
  }

  formatPercent(value: number | null | undefined) {
    if (!this.hasSummary) return "—";
    if (value === null || value === undefined || Number.isNaN(value)) return "—";
    return `${value.toFixed(1)}%`;
  }

  formatAvailability(value: number | null | undefined) {
    if (!this.hasSummary) return "—";
    if (value === null || value === undefined || Number.isNaN(value)) return "—";
    return `${value.toFixed(2)}%`;
  }

  usagePercent(used: number, total: number) {
    if (!total) return 0;
    return Math.round((used / total) * 100);
  }

  formatUsagePercent(used: number, total: number) {
    if (!this.hasSummary) return "—";
    return `${this.usagePercent(used, total)}%`;
  }

  progressPercent(used: number, total: number) {
    return this.hasSummary ? this.usagePercent(used, total) : 0;
  }

  diskFreeGb(disk: DiskInfo) {
    return Math.max(0, disk.sizeGb - disk.usedGb);
  }

  diskHealthLabel(health: DiskHealth) {
    switch (health) {
      case "warning":
        return this.i18n.t("monitoring.storage.health.warning");
      case "critical":
        return this.i18n.t("monitoring.storage.health.critical");
      case "ok":
      default:
        return this.i18n.t("monitoring.storage.health.ok");
    }
  }

  healthLabel(health: HealthStatus) {
    if (!this.hasSummary) return "—";
    switch (health) {
      case "warning":
        return this.i18n.t("monitoring.health.status.warning");
      case "critical":
        return this.i18n.t("monitoring.health.status.critical");
      case "ok":
      default:
        return this.i18n.t("monitoring.health.status.ok");
    }
  }

  healthFromPercent(percent: number): HealthStatus {
    if (percent >= 90) return "critical";
    if (percent >= 75) return "warning";
    return "ok";
  }

  cpuHealth(): HealthStatus {
    return this.healthFromPercent(this.cpu.usage);
  }

  ramHealth(): HealthStatus {
    return this.healthFromPercent(this.usagePercent(this.ram.usedGb, this.ram.totalGb));
  }

  diskHealth(): HealthStatus {
    if (this.disks.some((disk) => disk.health === "critical")) return "critical";
    if (this.disks.some((disk) => disk.health === "warning")) return "warning";
    return "ok";
  }

  networkHealth(): HealthStatus {
    if (this.connection.status === "offline") return "critical";
    if (this.connection.status === "degraded") return "warning";
    return "ok";
  }

  totalSpeed() {
    return this.download.current + this.upload.current;
  }

  averageSpeed(values: number[]) {
    if (!values.length) return 0;
    const sum = values.reduce((acc, value) => acc + value, 0);
    return sum / values.length;
  }

  averageTotalSpeed() {
    return this.averageSpeed(this.download.data) + this.averageSpeed(this.upload.data);
  }

  private collectMissingMetrics(summary: MonitoringSummary) {
    const missing: string[] = [];
    if (summary.connection.pingMs === null) missing.push(this.i18n.t("monitoring.debug.missing.ping"));
    if (summary.connection.jitterMs === null) missing.push(this.i18n.t("monitoring.debug.missing.jitter"));
    if (summary.network.loss === null) missing.push(this.i18n.t("monitoring.debug.missing.loss"));
    if (summary.cpu.temp === null) missing.push(this.i18n.t("monitoring.debug.missing.cpuTemp"));
    if (summary.storage.iops === null) missing.push(this.i18n.t("monitoring.debug.missing.iops"));
    for (const disk of summary.storage.disks ?? []) {
      if (disk.temp === null || disk.temp === undefined) {
        missing.push(
          this.i18n.t("monitoring.debug.missing.diskTemp", undefined, { name: disk.name || disk.id })
        );
      }
    }
    return missing;
  }

  private readSource(): MonitoringSource {
    try {
      const raw = localStorage.getItem("pc_monitoring_source");
      return raw === "docker" ? "docker" : "local";
    } catch {
      return "local";
    }
  }

  private saveSource() {
    try {
      localStorage.setItem("pc_monitoring_source", this.source);
    } catch {
      // ignore
    }
  }

  private readDockerUrl() {
    try {
      return localStorage.getItem("pc_monitoring_docker_url") || "http://localhost:3001";
    } catch {
      return "http://localhost:3001";
    }
  }

  private saveDockerUrl() {
    try {
      localStorage.setItem("pc_monitoring_docker_url", this.dockerBaseUrl.trim());
    } catch {
      // ignore
    }
  }

  private getSummaryRequest(): Observable<MonitoringSummary> {
    if (this.source === "docker") {
      return this.http.get<MonitoringSummary>(this.buildUrl("/monitoring/summary"));
    }
    return this.api.getMonitoringSummary() as Observable<MonitoringSummary>;
  }

  private updatePortRequest(port: PortConfig): Observable<PortConfig> {
    const payload = {
      port: port.port,
      protocol: port.protocol,
      open: port.open,
      scope: port.scope
    };
    if (this.source === "docker") {
      return this.http.patch<PortConfig>(this.buildUrl(`/monitoring/ports/${port.id}`), payload);
    }
    return this.api.updateMonitoringPort(port.id, payload) as Observable<PortConfig>;
  }

  private buildUrl(path: string) {
    const base = this.normalizeBaseUrl(this.dockerBaseUrl);
    return `${base}${path}`;
  }

  private normalizeBaseUrl(value: string) {
    const trimmed = value.trim();
    if (!trimmed) return "";
    return trimmed.endsWith("/") ? trimmed.slice(0, -1) : trimmed;
  }

  sparklinePoints(data: number[], width = 120, height = 40) {
    if (!data.length) return "";
    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = max - min || 1;
    return data
      .map((value, index) => {
        const x = data.length === 1 ? width / 2 : (index / (data.length - 1)) * width;
        const y = height - ((value - min) / range) * height;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }
}
