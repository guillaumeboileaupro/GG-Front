import { CommonModule } from "@angular/common";
import { Component, OnDestroy, OnInit } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { FormsModule } from "@angular/forms";
import { ApiService, type MonitoringFilesystemDto, type MonitoringProcessDto } from "../../core/api/api.service";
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
    cores?: number;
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
  runtime?: {
    processRssMb: number;
    processHeapUsedMb: number;
    containerUsedMb: number | null;
    containerLimitMb: number | null;
    containerUsedPercent: number | null;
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
type MonitoringView = "resources" | "processes" | "filesystems";
type ProcessColumnKey = "command" | "user" | "pid" | "cpu" | "mem" | "rss" | "vsz" | "elapsed";
type FilesystemColumnKey = "mount" | "device" | "type" | "total" | "used" | "free" | "usage";
type StorageTotals = Pick<MonitoringSummary["storage"], "usedGb" | "totalGb" | "iops" | "history">;
type RuntimeSnapshot = {
  processRssMb: number | null;
  processHeapUsedMb: number | null;
  containerUsedMb: number | null;
  containerLimitMb: number | null;
  containerUsedPercent: number | null;
};

type MonitoringProcessesResponse = {
  generatedAt: string;
  total: number;
  items: MonitoringProcessDto[];
};

type MonitoringFilesystemsResponse = {
  generatedAt: string;
  items: MonitoringFilesystemDto[];
  specialMounts: string[];
};

type MonitoringPreferences = {
  resourcesRefreshSeconds: number;
  processesRefreshSeconds: number;
  filesystemsRefreshSeconds: number;
  graphPoints: number;
  smoothCharts: boolean;
  compactCpuChart: boolean;
  memoryIecUnits: boolean;
  networkSpeedInBits: boolean;
  networkTotalsInBits: boolean;
  warnBeforeKill: boolean;
  divideCpuByCores: boolean;
  showAllFilesystems: boolean;
  processColumns: Record<ProcessColumnKey, boolean>;
  filesystemColumns: Record<FilesystemColumnKey, boolean>;
};

type ChartPoint = {
  x: number;
  y: number;
};

type ChartTick = {
  x: number;
  y: number;
  label: string;
  anchor?: "start" | "middle" | "end";
};

type ChartModel = {
  unit: string;
  path: string;
  yTicks: ChartTick[];
  xTicks: ChartTick[];
};

const DEFAULT_MONITORING_PREFERENCES: MonitoringPreferences = {
  resourcesRefreshSeconds: 0.5,
  processesRefreshSeconds: 3,
  filesystemsRefreshSeconds: 5,
  graphPoints: 60,
  smoothCharts: true,
  compactCpuChart: false,
  memoryIecUnits: false,
  networkSpeedInBits: true,
  networkTotalsInBits: true,
  warnBeforeKill: true,
  divideCpuByCores: false,
  showAllFilesystems: false,
  processColumns: {
    command: true,
    user: true,
    pid: true,
    cpu: true,
    mem: true,
    rss: false,
    vsz: false,
    elapsed: false
  },
  filesystemColumns: {
    mount: true,
    device: true,
    type: true,
    total: true,
    used: true,
    free: false,
    usage: true
  }
};

@Component({
  selector: "app-monitoring",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "./monitoring.component.html",
  styleUrls: ["./monitoring.component.css"]
})
export class MonitoringComponent implements OnInit, OnDestroy {
  readonly chartWidth = 960;
  readonly chartHeight = 260;
  private readonly yTickCount = 6;
  private readonly xTickRatios = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1];

  lastUpdated: Date | null = null;
  loading = false;
  error: string | null = null;
  debugOpen = false;
  missingMetrics: string[] = [];
  lastSummary: MonitoringSummary | null = null;
  hasSummary = false;

  source: MonitoringSource = this.readSource();
  activeView: MonitoringView = this.readView();
  preferences: MonitoringPreferences = this.defaultPreferences();
  settingsOpen = false;
  dockerBaseUrl = this.readDockerUrl();
  cpuCores = 0;

  readonly processColumnOptions: Array<{ key: ProcessColumnKey; label: string }> = [
    { key: "command", label: "monitoring.processes.columns.command" },
    { key: "user", label: "monitoring.processes.columns.user" },
    { key: "pid", label: "monitoring.processes.columns.pid" },
    { key: "cpu", label: "monitoring.processes.columns.cpu" },
    { key: "mem", label: "monitoring.processes.columns.mem" },
    { key: "rss", label: "monitoring.processes.columns.rss" },
    { key: "vsz", label: "monitoring.processes.columns.vsz" },
    { key: "elapsed", label: "monitoring.processes.columns.uptime" }
  ];

  readonly filesystemColumnOptions: Array<{ key: FilesystemColumnKey; label: string }> = [
    { key: "mount", label: "monitoring.filesystems.columns.mount" },
    { key: "device", label: "monitoring.filesystems.columns.device" },
    { key: "type", label: "monitoring.filesystems.columns.type" },
    { key: "total", label: "monitoring.filesystems.columns.total" },
    { key: "used", label: "monitoring.filesystems.columns.used" },
    { key: "free", label: "monitoring.filesystems.columns.free" },
    { key: "usage", label: "monitoring.filesystems.columns.usage" }
  ];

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
  runtime: RuntimeSnapshot = {
    processRssMb: null,
    processHeapUsedMb: null,
    containerUsedMb: null,
    containerLimitMb: null,
    containerUsedPercent: null
  };

  disk: StorageTotals = {
    usedGb: 0,
    totalGb: 0,
    iops: null,
    history: []
  };

  disks: DiskInfo[] = [];

  ports: PortConfig[] = [];
  processes: MonitoringProcessDto[] = [];
  processTotal = 0;
  filesystems: MonitoringFilesystemDto[] = [];
  specialMounts: string[] = [];

  connectionChart: ChartModel = this.buildChartModel([], "%");
  downloadChart: ChartModel = this.buildChartModel([], "Mb/s");
  uploadChart: ChartModel = this.buildChartModel([], "Mb/s");
  cpuChart: ChartModel = this.buildChartModel([], "%");
  storageChart: ChartModel = this.buildChartModel([], "GB");

  private dirtyPorts = new Set<string>();

  private savingPorts = new Set<string>();
  private autoRefreshTimer: number | null = null;
  private refreshInFlight = false;
  private refreshIntervalMs = 500;
  private lastProcessesRefreshAt = 0;
  private lastFilesystemsRefreshAt = 0;

  constructor(
    private api: ApiService,
    private http: HttpClient,
    private snack: SnackbarService,
    public i18n: I18nService
  ) {}

  ngOnInit(): void {
    if (this.source === "docker" && this.shouldUseLocalApiFallback()) {
      this.source = "local";
      this.saveSource();
    }
    this.preferences = this.readPreferences();
    this.refreshIntervalMs = this.currentRefreshMs();
    this.loadSummary();
    this.startAutoRefresh();
  }

  ngOnDestroy(): void {
    if (this.autoRefreshTimer !== null) {
      window.clearInterval(this.autoRefreshTimer);
      this.autoRefreshTimer = null;
    }
  }

  refresh() {
    this.loadSummary(true);
  }

  toggleSettings() {
    this.settingsOpen = !this.settingsOpen;
  }

  setView(view: MonitoringView) {
    if (this.activeView === view) return;
    this.activeView = view;
    this.saveView();
    this.restartAutoRefresh();
    this.loadAuxiliaryViewData(true, true);
  }

  decreaseRefreshSeconds() {
    this.setRefreshSeconds(this.currentRefreshSeconds() - 0.1);
  }

  increaseRefreshSeconds() {
    this.setRefreshSeconds(this.currentRefreshSeconds() + 0.1);
  }

  onRefreshSecondsChange(value: number | string | null | undefined) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return;
    this.setRefreshSeconds(parsed);
  }

  onGraphPointsChange(value: number | string | null | undefined) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.max(30, Math.min(200, Math.round(parsed)));
    this.preferences.graphPoints = clamped;
    this.savePreferences();
    this.rebuildCharts();
  }

  onSmoothChartsChange(value: boolean) {
    this.preferences.smoothCharts = !!value;
    this.savePreferences();
    this.rebuildCharts();
  }

  onCompactCpuChartChange(value: boolean) {
    this.preferences.compactCpuChart = !!value;
    this.savePreferences();
  }

  onMemoryUnitToggle(value: boolean) {
    this.preferences.memoryIecUnits = !!value;
    this.savePreferences();
  }

  onNetworkSpeedUnitToggle(value: boolean) {
    this.preferences.networkSpeedInBits = !!value;
    this.savePreferences();
    this.rebuildCharts();
  }

  onNetworkTotalUnitToggle(value: boolean) {
    this.preferences.networkTotalsInBits = !!value;
    this.savePreferences();
  }

  onWarnBeforeKillChange(value: boolean) {
    this.preferences.warnBeforeKill = !!value;
    this.savePreferences();
  }

  onDivideCpuByCoresChange(value: boolean) {
    this.preferences.divideCpuByCores = !!value;
    this.savePreferences();
  }

  onShowAllFilesystemsChange(value: boolean) {
    this.preferences.showAllFilesystems = !!value;
    this.savePreferences();
  }

  onProcessColumnToggle(key: ProcessColumnKey, value: boolean) {
    this.preferences.processColumns[key] = !!value;
    this.savePreferences();
  }

  onFilesystemColumnToggle(key: FilesystemColumnKey, value: boolean) {
    this.preferences.filesystemColumns[key] = !!value;
    this.savePreferences();
  }

  onSourceChange() {
    this.saveSource();
    this.lastProcessesRefreshAt = 0;
    this.lastFilesystemsRefreshAt = 0;
    this.restartAutoRefresh();
    this.loadSummary(true);
  }

  onDockerUrlBlur() {
    this.saveDockerUrl();
    if (this.source === "docker") {
      this.loadSummary(true);
    }
  }

  private loadSummary(showToast = false, silent = false) {
    if (this.refreshInFlight) return;
    this.refreshInFlight = true;
    if (!silent) this.loading = true;
    this.error = null;
    this.getSummaryRequest().subscribe({
      next: (summary) => {
        this.loading = false;
        this.refreshInFlight = false;
        this.applySummary(summary);
        this.loadAuxiliaryViewData(showToast, silent);
        this.dirtyPorts.clear();
        this.savingPorts.clear();
        if (showToast) this.snack.show(this.i18n.t("monitoring.status.refreshed"), "success");
      },
      error: (err: Error) => {
        this.loading = false;
        this.refreshInFlight = false;
        this.resetData();
        const message = err?.message || this.i18n.t("monitoring.error.loadFailed");
        this.error = message;
        if (!silent) {
          this.snack.show(message, "error");
          // Surface error details for debugging in console
          // eslint-disable-next-line no-console
          console.error("[monitoring] load failed", err);
        }
      }
    });
  }

  private startAutoRefresh() {
    if (this.autoRefreshTimer !== null) return;
    this.refreshIntervalMs = this.currentRefreshMs();
    this.autoRefreshTimer = window.setInterval(() => {
      this.loadSummary(false, true);
    }, this.refreshIntervalMs);
  }

  private restartAutoRefresh() {
    if (this.autoRefreshTimer !== null) {
      window.clearInterval(this.autoRefreshTimer);
      this.autoRefreshTimer = null;
    }
    this.startAutoRefresh();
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
    this.cpuCores = summary.cpu?.cores ?? 0;
    this.cpu = summary.cpu;
    this.ram = summary.ram;
    this.runtime = {
      processRssMb: summary.runtime?.processRssMb ?? null,
      processHeapUsedMb: summary.runtime?.processHeapUsedMb ?? null,
      containerUsedMb: summary.runtime?.containerUsedMb ?? null,
      containerLimitMb: summary.runtime?.containerLimitMb ?? null,
      containerUsedPercent: summary.runtime?.containerUsedPercent ?? null
    };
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
    this.rebuildCharts();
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
    this.runtime = {
      processRssMb: null,
      processHeapUsedMb: null,
      containerUsedMb: null,
      containerLimitMb: null,
      containerUsedPercent: null
    };
    this.disk = { usedGb: 0, totalGb: 0, iops: null, history: [] };
    this.disks = [];
    this.ports = [];
    this.cpuCores = 0;
    this.processes = [];
    this.processTotal = 0;
    this.filesystems = [];
    this.specialMounts = [];
    this.connectionChart = this.buildChartModel([], "%");
    this.downloadChart = this.buildChartModel([], "Mb/s");
    this.uploadChart = this.buildChartModel([], "Mb/s");
    this.cpuChart = this.buildChartModel([], "%");
    this.storageChart = this.buildChartModel([], "GB");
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

  formatProcessPercent(value: number | null | undefined) {
    if (value === null || value === undefined || Number.isNaN(value)) return "—";
    return `${value.toFixed(1)}%`;
  }

  formatProcessCpuPercent(value: number | null | undefined) {
    if (value === null || value === undefined || Number.isNaN(value)) return "—";
    if (this.preferences.divideCpuByCores && this.cpuCores > 0) {
      return `${(value / this.cpuCores).toFixed(1)}%`;
    }
    return `${value.toFixed(1)}%`;
  }

  formatProcessMemory(valueMb: number | null | undefined) {
    if (valueMb === null || valueMb === undefined || Number.isNaN(valueMb)) return "—";
    if (valueMb >= 1024) return `${(valueMb / 1024).toFixed(1)} ${this.preferences.memoryIecUnits ? "GiB" : "GB"}`;
    return `${Math.round(valueMb)} ${this.preferences.memoryIecUnits ? "MiB" : "MB"}`;
  }

  formatProcessElapsed(valueSec: number | null | undefined) {
    if (valueSec === null || valueSec === undefined || Number.isNaN(valueSec)) return "—";
    const days = Math.floor(valueSec / 86400);
    const hours = Math.floor((valueSec % 86400) / 3600);
    const minutes = Math.floor((valueSec % 3600) / 60);
    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  }

  isSpecialMount(mount: string) {
    return this.specialMounts.includes(mount);
  }

  monitoringSeriesColor(): string {
    return this.isLightTheme() ? "#f672a5" : "#5aa9f2";
  }

  monitoringIconBackground(): string {
    return this.isLightTheme()
      ? "linear-gradient(135deg, #f672a5, #fb7185)"
      : "linear-gradient(135deg, #3b82f6, #5aa9f2)";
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
    return this.formatNetworkRate(value, this.preferences.networkSpeedInBits);
  }

  formatNetworkTotalSpeed(value: number) {
    if (!this.hasSummary) return "—";
    return this.formatNetworkRate(value, this.preferences.networkTotalsInBits);
  }

  formatSize(valueGb: number) {
    if (!this.hasSummary) return "—";
    if (valueGb >= 1024) return `${(valueGb / 1024).toFixed(1)} ${this.preferences.memoryIecUnits ? "TiB" : "TB"}`;
    return `${Math.round(valueGb)} ${this.preferences.memoryIecUnits ? "GiB" : "GB"}`;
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

  formatRuntimeMb(valueMb: number | null | undefined) {
    if (!this.hasSummary || valueMb === null || valueMb === undefined || Number.isNaN(valueMb)) return "—";
    if (valueMb >= 1024) return `${(valueMb / 1024).toFixed(2)} ${this.preferences.memoryIecUnits ? "GiB" : "GB"}`;
    return `${Math.round(valueMb)} ${this.preferences.memoryIecUnits ? "MiB" : "MB"}`;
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

  visibleFilesystems() {
    if (this.preferences.showAllFilesystems) return this.filesystems;
    return this.filesystems.filter((item) => this.isSpecialMount(item.mount));
  }

  processVisibleColumnsCount() {
    return Math.max(1, Object.values(this.preferences.processColumns).filter(Boolean).length);
  }

  filesystemVisibleColumnsCount() {
    return Math.max(1, Object.values(this.preferences.filesystemColumns).filter(Boolean).length);
  }

  currentRefreshSeconds() {
    switch (this.activeView) {
      case "processes":
        return this.preferences.processesRefreshSeconds;
      case "filesystems":
        return this.preferences.filesystemsRefreshSeconds;
      case "resources":
      default:
        return this.preferences.resourcesRefreshSeconds;
    }
  }

  private currentRefreshMs() {
    return Math.max(100, Math.round(this.currentRefreshSeconds() * 1000));
  }

  private setRefreshSeconds(value: number) {
    const clamped = Math.max(0.1, Math.min(10, Number(value.toFixed(2))));
    if (this.activeView === "processes") {
      this.preferences.processesRefreshSeconds = clamped;
    } else if (this.activeView === "filesystems") {
      this.preferences.filesystemsRefreshSeconds = clamped;
    } else {
      this.preferences.resourcesRefreshSeconds = clamped;
    }
    this.savePreferences();
    this.lastProcessesRefreshAt = 0;
    this.lastFilesystemsRefreshAt = 0;
    this.restartAutoRefresh();
    this.loadAuxiliaryViewData(true, true);
  }

  private formatNetworkRate(valueMbps: number, inBits: boolean) {
    const normalized = inBits ? valueMbps : valueMbps / 8;
    const highUnit = inBits ? "Gb/s" : "GB/s";
    const lowUnit = inBits ? "Mb/s" : "MB/s";
    if (normalized >= 1000) return `${(normalized / 1000).toFixed(1)} ${highUnit}`;
    return `${normalized.toFixed(1)} ${lowUnit}`;
  }

  private rebuildCharts() {
    const summary = this.lastSummary;
    const networkUnit = this.preferences.networkSpeedInBits ? "Mb/s" : "MB/s";
    if (!summary) {
      this.connectionChart = this.buildChartModel([], "%");
      this.downloadChart = this.buildChartModel([], networkUnit);
      this.uploadChart = this.buildChartModel([], networkUnit);
      this.cpuChart = this.buildChartModel([], "%");
      this.storageChart = this.buildChartModel([], "GB");
      return;
    }
    const downloadData = this.preferences.networkSpeedInBits
      ? summary.network.download?.data ?? []
      : (summary.network.download?.data ?? []).map((value) => value / 8);
    const uploadData = this.preferences.networkSpeedInBits
      ? summary.network.upload?.data ?? []
      : (summary.network.upload?.data ?? []).map((value) => value / 8);
    this.connectionChart = this.buildChartModel(summary.connection.history ?? [], "%");
    this.downloadChart = this.buildChartModel(downloadData, networkUnit);
    this.uploadChart = this.buildChartModel(uploadData, networkUnit);
    this.cpuChart = this.buildChartModel(summary.cpu.history ?? [], "%");
    this.storageChart = this.buildChartModel(summary.storage.history ?? [], "GB");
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

  private isLightTheme(): boolean {
    return document?.documentElement?.getAttribute("data-theme") === "light";
  }

  private readView(): MonitoringView {
    try {
      const raw = localStorage.getItem("pc_monitoring_view");
      if (raw === "processes" || raw === "filesystems" || raw === "resources") return raw;
      return "resources";
    } catch {
      return "resources";
    }
  }

  private readPreferences(): MonitoringPreferences {
    try {
      const raw = localStorage.getItem("pc_monitoring_preferences");
      if (!raw) return this.defaultPreferences();
      const parsed = JSON.parse(raw) as Partial<MonitoringPreferences>;
      return {
        ...this.defaultPreferences(),
        ...parsed,
        processColumns: {
          ...DEFAULT_MONITORING_PREFERENCES.processColumns,
          ...(parsed.processColumns || {})
        },
        filesystemColumns: {
          ...DEFAULT_MONITORING_PREFERENCES.filesystemColumns,
          ...(parsed.filesystemColumns || {})
        }
      };
    } catch {
      return this.defaultPreferences();
    }
  }

  private defaultPreferences(): MonitoringPreferences {
    return {
      ...DEFAULT_MONITORING_PREFERENCES,
      processColumns: { ...DEFAULT_MONITORING_PREFERENCES.processColumns },
      filesystemColumns: { ...DEFAULT_MONITORING_PREFERENCES.filesystemColumns }
    };
  }

  private saveSource() {
    try {
      localStorage.setItem("pc_monitoring_source", this.source);
    } catch {
      // ignore
    }
  }

  private saveView() {
    try {
      localStorage.setItem("pc_monitoring_view", this.activeView);
    } catch {
      // ignore
    }
  }

  private savePreferences() {
    try {
      localStorage.setItem("pc_monitoring_preferences", JSON.stringify(this.preferences));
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
    if (this.source === "docker" && !this.shouldUseLocalApiFallback()) {
      return this.http.get<MonitoringSummary>(this.buildUrl("/monitoring/summary"));
    }
    return this.api.getMonitoringSummary() as Observable<MonitoringSummary>;
  }

  private getProcessesRequest(): Observable<MonitoringProcessesResponse> {
    if (this.source === "docker" && !this.shouldUseLocalApiFallback()) {
      return this.http.get<MonitoringProcessesResponse>(this.buildUrl("/monitoring/processes"));
    }
    return this.api.getMonitoringProcesses() as Observable<MonitoringProcessesResponse>;
  }

  private getFilesystemsRequest(): Observable<MonitoringFilesystemsResponse> {
    if (this.source === "docker" && !this.shouldUseLocalApiFallback()) {
      return this.http.get<MonitoringFilesystemsResponse>(this.buildUrl("/monitoring/filesystems"));
    }
    return this.api.getMonitoringFilesystems() as Observable<MonitoringFilesystemsResponse>;
  }

  private updatePortRequest(port: PortConfig): Observable<PortConfig> {
    const payload = {
      port: port.port,
      protocol: port.protocol,
      open: port.open,
      scope: port.scope
    };
    if (this.source === "docker" && !this.shouldUseLocalApiFallback()) {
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

  private shouldUseLocalApiFallback() {
    const base = this.normalizeBaseUrl(this.dockerBaseUrl);
    if (!base) return true;
    try {
      const parsed = new URL(base, window.location.origin);
      const current = new URL(window.location.origin);
      const sameHost = parsed.hostname === current.hostname;
      const isAngularDevPort = parsed.port === "4200";
      return sameHost && isAngularDevPort;
    } catch {
      return true;
    }
  }

  private loadAuxiliaryViewData(force = false, silent = true) {
    const now = Date.now();

    if (this.activeView === "processes") {
      const minInterval = Math.max(1000, this.currentRefreshMs());
      if (!force && now - this.lastProcessesRefreshAt < minInterval) return;
      this.lastProcessesRefreshAt = now;
      this.getProcessesRequest().subscribe({
        next: (response) => {
          this.processes = [...(response.items ?? [])];
          this.processTotal = response.total ?? this.processes.length;
        },
        error: (err: Error) => {
          if (!silent) {
            const message = err?.message || this.i18n.t("monitoring.error.loadProcessesFailed");
            this.snack.show(message, "error");
            // eslint-disable-next-line no-console
            console.error("[monitoring] processes load failed", err);
          }
        }
      });
      return;
    }

    if (this.activeView === "filesystems") {
      const minInterval = Math.max(1500, this.currentRefreshMs());
      if (!force && now - this.lastFilesystemsRefreshAt < minInterval) return;
      this.lastFilesystemsRefreshAt = now;
      this.getFilesystemsRequest().subscribe({
        next: (response) => {
          this.filesystems = [...(response.items ?? [])];
          this.specialMounts = [...(response.specialMounts ?? [])];
        },
        error: (err: Error) => {
          if (!silent) {
            const message = err?.message || this.i18n.t("monitoring.error.loadFilesystemsFailed");
            this.snack.show(message, "error");
            // eslint-disable-next-line no-console
            console.error("[monitoring] filesystems load failed", err);
          }
        }
      });
    }
  }

  private buildChartModel(data: number[], unit: string): ChartModel {
    const limited = this.limitChartData(data);
    const values = limited.length ? limited : [0, 0];
    const minRaw = Math.min(...values);
    const maxRaw = Math.max(...values);
    const spread = maxRaw - minRaw;
    const basePadding = spread > 0 ? spread * 0.12 : Math.max(Math.abs(maxRaw) * 0.08, 1);
    const min = minRaw - basePadding;
    const max = maxRaw + basePadding;
    const range = max - min || 1;

    const points: ChartPoint[] = values.map((value, index) => ({
      x: values.length === 1 ? this.chartWidth / 2 : (index / (values.length - 1)) * this.chartWidth,
      y: this.chartHeight - ((value - min) / range) * this.chartHeight
    }));

    const yTicks = this.buildYTicks(min, max, unit);
    const xTicks = this.buildXTicks(values.length);
    const path = this.preferences.smoothCharts ? this.buildSmoothPath(points) : this.buildLinearPath(points);

    return { unit, path, yTicks, xTicks };
  }

  private limitChartData(data: number[]) {
    const limit = Math.max(30, Math.min(200, this.preferences.graphPoints || 60));
    if (data.length <= limit) return [...data];
    return data.slice(data.length - limit);
  }

  private buildYTicks(min: number, max: number, unit: string): ChartTick[] {
    const total = this.yTickCount;
    const ticks: ChartTick[] = [];
    for (let index = 0; index < total; index += 1) {
      const ratio = index / (total - 1);
      const value = max - (max - min) * ratio;
      const yRaw = this.chartHeight * ratio;
      const y = Math.min(this.chartHeight - 4, Math.max(12, yRaw));
      ticks.push({
        x: 0,
        y,
        label: this.formatChartValue(value, unit)
      });
    }
    return ticks;
  }

  private buildXTicks(totalPoints: number): ChartTick[] {
    const count = Math.max(totalPoints, 2);
    const indexes = this.xTickRatios.map((ratio) => Math.round((count - 1) * ratio));
    const unique = [...new Set(indexes)];
    return unique.map((index, position, array) => {
      const x = count === 1 ? this.chartWidth / 2 : (index / (count - 1)) * this.chartWidth;
      const remaining = Math.max(0, count - 1 - index);
      const label = remaining === 0 ? "now" : `-${remaining}s`;
      const anchor: "start" | "middle" | "end" =
        position === 0 ? "start" : position === array.length - 1 ? "end" : "middle";
      return {
        x,
        y: this.chartHeight - 6,
        label,
        anchor
      };
    });
  }

  private buildSmoothPath(points: ChartPoint[]): string {
    if (!points.length) return "";
    if (points.length === 1) {
      const point = points[0];
      return `M ${point.x.toFixed(2)} ${point.y.toFixed(2)}`;
    }

    let path = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
    for (let index = 0; index < points.length - 1; index += 1) {
      const p0 = points[index - 1] ?? points[index];
      const p1 = points[index];
      const p2 = points[index + 1];
      const p3 = points[index + 2] ?? p2;
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      path += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(
        2
      )} ${p2.y.toFixed(2)}`;
    }
    return path;
  }

  private buildLinearPath(points: ChartPoint[]): string {
    if (!points.length) return "";
    let path = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
    for (let index = 1; index < points.length; index += 1) {
      path += ` L ${points[index].x.toFixed(2)} ${points[index].y.toFixed(2)}`;
    }
    return path;
  }

  private formatChartValue(value: number, unit: string): string {
    if (unit === "%") return `${value.toFixed(0)}%`;
    if (unit === "Mb/s") return value >= 1000 ? `${(value / 1000).toFixed(1)}G` : `${value.toFixed(0)}M`;
    if (unit === "MB/s") return value >= 1000 ? `${(value / 1000).toFixed(1)}G` : `${value.toFixed(1)}M`;
    if (unit === "GB") return `${value.toFixed(0)}G`;
    return `${value.toFixed(1)} ${unit}`.trim();
  }
}
