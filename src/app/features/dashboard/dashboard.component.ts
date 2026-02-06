import { CommonModule } from "@angular/common";
import { Component, HostListener, OnInit, computed } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Router } from "@angular/router";
import { DriveFileDto } from "personal-cloud-shared";
import { ApiService, type StorageVolumeUsageDto } from "../../core/api/api.service";
import { AuthService } from "../../core/auth/auth.service";
import { MenuComponent } from "../../core/ui/menu.component";
import { MenuItemComponent } from "../../core/ui/menu-item.component";
import { ProgressBarComponent } from "../../core/ui/progress-bar.component";
import { SnackbarService } from "../../core/ui/snackbar.service";
import { DialogService } from "../../core/ui/dialog.service";
import { formatDateTime } from "../../core/utils/date.util";
import { normalizeFilenameForDisplay } from "../../core/utils/filename.util";
import { buildUserFullName, buildUserInitial, UserNameLike } from "../../core/utils/user-name.util";
import { I18nService } from "../../core/utils/i18n.service";
import { DriveTreeComponent } from "../drive/components/drive-tree.component";
import { WeatherComponent } from "./weather/weather.component";

type FilterOption = { labelKey: string; value: string };

@Component({
  selector: "app-dashboard",
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DriveTreeComponent,
    MenuComponent,
    MenuItemComponent,
    ProgressBarComponent,
    WeatherComponent
  ],
  templateUrl: "./dashboard.component.html",
  styleUrls: ["./dashboard.component.css"]
})
export class DashboardComponent implements OnInit {
  user = computed(() => this.auth.user());
  suggestedAll: DriveFileDto[] = [];
  suggested: DriveFileDto[] = [];
  loading = false;
  errorFriendly: string | null = null;
  searchTerm = "";
  menuOpen: string | null = null;
  rowMenuOpen: string | null = null;
  typeOptions: FilterOption[] = [
    { labelKey: "dashboard.filter.type.all", value: "all" },
    { labelKey: "dashboard.filter.type.docs", value: "docs" },
    { labelKey: "dashboard.filter.type.sheets", value: "sheets" },
    { labelKey: "dashboard.filter.type.images", value: "images" },
    { labelKey: "dashboard.filter.type.pdf", value: "pdf" }
  ];
  contactOptions: FilterOption[] = [
    { labelKey: "dashboard.filter.contacts.all", value: "all" },
    { labelKey: "dashboard.filter.contacts.me", value: "me" }
  ];
  dateOptions: FilterOption[] = [
    { labelKey: "dashboard.filter.date.all", value: "all_time" },
    { labelKey: "dashboard.filter.date.7d", value: "7d" },
    { labelKey: "dashboard.filter.date.30d", value: "30d" }
  ];
  locationOptions: FilterOption[] = [
    { labelKey: "dashboard.filter.location.drive", value: "drive" },
    { labelKey: "dashboard.filter.location.trash", value: "trash" }
  ];

  selectedType = this.typeOptions[0];
  selectedContact = this.contactOptions[0];
  selectedDate = this.dateOptions[0];
  selectedLocation = this.locationOptions[0];
  volumes: StorageVolumeUsageDto[] = [];
  volumesLoading = false;
  volumesError: string | null = null;

  constructor(
    private api: ApiService,
    private auth: AuthService,
    private snack: SnackbarService,
    private dialog: DialogService,
    private router: Router,
    public i18n: I18nService
  ) {}

  ngOnInit(): void {
    this.loadSuggested();
    this.loadVolumesUsage();
  }

  loadSuggested() {
    this.loading = true;
    this.errorFriendly = null;
    this.api.listFiles({ page: 1, pageSize: 50 }).subscribe({
      next: (resp) => {
        this.loading = false;
        const items = (resp.items || []).filter((item) => !item.isFolder);
        this.suggestedAll = items
          .slice()
          .sort((a, b) => this.sortByDate(b) - this.sortByDate(a))
          .slice(0, 20);
        this.applyFilters();
      },
      error: () => {
        this.loading = false;
        this.errorFriendly = this.i18n.t("dashboard.error.loadFailed");
      }
    });
  }

  sortByDate(item: DriveFileDto) {
    const date = item.updatedAt || item.createdAt;
    return date ? new Date(date).getTime() : 0;
  }

  applyFilters() {
    const term = this.searchTerm.trim().toLowerCase();
    const now = Date.now();
    const filtered = this.suggestedAll.filter((item) => {
      if (term && !item.name.toLowerCase().includes(term)) return false;

      if (this.selectedType.value !== "all") {
        const ext = this.getExt(item.name);
        const group = this.selectedType.value;
        if (group === "docs" && !["doc", "docx", "txt", "md"].includes(ext)) return false;
        if (group === "sheets" && !["xls", "xlsx", "csv"].includes(ext)) return false;
        if (group === "images" && !["png", "jpg", "jpeg", "gif", "webp"].includes(ext)) return false;
        if (group === "pdf" && ext !== "pdf") return false;
      }

      if (this.selectedDate.value !== "all_time") {
        const date = item.updatedAt || item.createdAt;
        if (!date) return false;
        const diff = now - new Date(date).getTime();
        if (this.selectedDate.value === "7d" && diff > 7 * 24 * 60 * 60 * 1000) return false;
        if (this.selectedDate.value === "30d" && diff > 30 * 24 * 60 * 60 * 1000) return false;
      }

      if (this.selectedLocation.value === "trash") return false;

      return true;
    });
    this.suggested = filtered;
  }

  onSearchChange() {
    this.applyFilters();
  }

  loadVolumesUsage() {
    this.volumesLoading = true;
    this.volumesError = null;
    this.api.listDriveVolumesUsage().subscribe({
      next: (resp) => {
        this.volumesLoading = false;
        this.volumes = resp.items || [];
      },
      error: () => {
        this.volumesLoading = false;
        this.volumesError = this.i18n.t("dashboard.volumes.error");
        this.volumes = [];
      }
    });
  }

  formatGb(value?: number | null) {
    if (value === null || value === undefined) return "—";
    return `${value.toFixed(2)} GB`;
  }

  formatPercent(value?: number | null) {
    if (value === null || value === undefined) return "—";
    return `${Math.round(value)}%`;
  }

  usageLine(volume: StorageVolumeUsageDto) {
    if (volume.usedGb === null || volume.totalGb === null) {
      return this.i18n.t("dashboard.volumes.noData");
    }
    return this.i18n.t("dashboard.volumes.usage", undefined, {
      used: this.formatGb(volume.usedGb),
      total: this.formatGb(volume.totalGb)
    });
  }

  freeLine(volume: StorageVolumeUsageDto) {
    if (volume.availableGb === null) return "—";
    return this.i18n.t("dashboard.volumes.free", undefined, { value: this.formatGb(volume.availableGb) });
  }

  openMenu(id: string) {
    this.rowMenuOpen = null;
    this.menuOpen = this.menuOpen === id ? null : id;
  }

  selectType(option: FilterOption) {
    this.selectedType = option;
    this.menuOpen = null;
    this.applyFilters();
  }

  selectContact(option: FilterOption) {
    this.selectedContact = option;
    this.menuOpen = null;
    this.applyFilters();
  }

  selectDate(option: FilterOption) {
    this.selectedDate = option;
    this.menuOpen = null;
    this.applyFilters();
  }

  selectDriveLocation(option: FilterOption) {
    this.selectedLocation = option;
    this.menuOpen = null;
    this.applyFilters();
  }

  openItem(item: DriveFileDto) {
    this.router.navigate(["/drive"], { queryParams: { search: item.name } });
  }

  openRowMenu(id: string, event: MouseEvent) {
    event.stopPropagation();
    this.menuOpen = null;
    this.rowMenuOpen = this.rowMenuOpen === id ? null : id;
  }

  @HostListener("document:click")
  onDocumentClick() {
    this.menuOpen = null;
    this.rowMenuOpen = null;
  }

  @HostListener("document:keydown.escape")
  onEscape() {
    this.menuOpen = null;
    this.rowMenuOpen = null;
  }

  download(item: DriveFileDto) {
    this.rowMenuOpen = null;
    this.api.downloadFile(item.id).subscribe({
      next: (resp) => {
        const blob = resp.body as Blob;
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = this.displayName(item.name);
        a.click();
        URL.revokeObjectURL(url);
      },
      error: () => this.snack.show(this.i18n.t("dashboard.error.downloadFailed"), "error")
    });
  }

  rename(item: DriveFileDto) {
    this.rowMenuOpen = null;
    this.snack.show(this.i18n.t("dashboard.status.renameSoon"), "info");
  }

  async delete(item: DriveFileDto) {
    this.rowMenuOpen = null;
    const ok = await this.dialog.confirm({
      title: this.i18n.t("common.delete"),
      message: this.i18n.t("dashboard.deleteConfirm", undefined, { name: this.displayName(item.name) })
    });
    if (!ok) return;
    this.api.deleteFile(item.id).subscribe({
      next: () => this.loadSuggested(),
      error: () => this.snack.show(this.i18n.t("dashboard.error.deleteFailed"), "error")
    });
  }

  reason(item: DriveFileDto) {
    const date = item.updatedAt || item.createdAt;
    const when = date ? formatDateTime(date) : this.i18n.t("dashboard.recent");
    return this.i18n.t("dashboard.reason.openedByYou", undefined, { date: when });
  }

  displayName(name?: string) {
    return normalizeFilenameForDisplay(name || "");
  }

  ownerLabel() {
    const u = this.user() as UserNameLike | null;
    return buildUserFullName(u, this.i18n.t("user.missingFirstName"));
  }

  ownerInitial() {
    const u = this.user() as UserNameLike | null;
    return buildUserInitial(u, this.i18n.t("user.missingFirstName"));
  }

  getExt(name: string) {
    const idx = name.lastIndexOf(".");
    if (idx <= 0 || idx === name.length - 1) return "";
    return name.slice(idx + 1).toLowerCase();
  }

  fileIcon(item: DriveFileDto) {
    const ext = this.getExt(item.name);
    if (["png", "jpg", "jpeg", "gif", "webp"].includes(ext)) return "image";
    if (["xls", "xlsx", "csv"].includes(ext)) return "bar_chart";
    if (["pdf"].includes(ext)) return "picture_as_pdf";
    if (["doc", "docx", "txt", "md"].includes(ext)) return "description";
    return "description";
  }

}
