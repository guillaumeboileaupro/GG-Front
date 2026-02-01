import { CommonModule } from "@angular/common";
import { Component, HostListener, OnInit, computed } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Router } from "@angular/router";
import { CreateShareRequestDto, DriveFileDto } from "personal-cloud-shared";
import { ApiService } from "../../core/api/api.service";
import { AuthService } from "../../core/auth/auth.service";
import { MenuComponent, MenuItemComponent } from "../../core/ui/menu.component";
import { SnackbarService } from "../../core/ui/snackbar.service";
import { DialogService } from "../../core/ui/dialog.service";
import { formatDateTime } from "../../core/utils/date.util";
import { copyToClipboard } from "../../core/utils/clipboard.util";
import { DriveTreeComponent } from "../drive/components/drive-tree.component";
import { WeatherComponent } from "./weather/weather.component";

type FilterOption = { label: string; value: string };

@Component({
  selector: "app-dashboard",
  standalone: true,
  imports: [CommonModule, FormsModule, DriveTreeComponent, MenuComponent, MenuItemComponent, WeatherComponent],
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
    { label: "Tous", value: "all" },
    { label: "Docs", value: "docs" },
    { label: "Sheets", value: "sheets" },
    { label: "Images", value: "images" },
    { label: "PDF", value: "pdf" }
  ];
  contactOptions: FilterOption[] = [
    { label: "Tous", value: "all" },
    { label: "Vous", value: "me" }
  ];
  dateOptions: FilterOption[] = [
    { label: "A tout moment", value: "all_time" },
    { label: "7 jours", value: "7d" },
    { label: "30 jours", value: "30d" }
  ];
  locationOptions: FilterOption[] = [
    { label: "Mon Drive", value: "drive" },
    { label: "Corbeille", value: "trash" }
  ];

  selectedType = this.typeOptions[0];
  selectedContact = this.contactOptions[0];
  selectedDate = this.dateOptions[0];
  selectedLocation = this.locationOptions[0];

  constructor(
    private api: ApiService,
    private auth: AuthService,
    private snack: SnackbarService,
    private dialog: DialogService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadSuggested();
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
        this.errorFriendly = "Chargement impossible. Reessayez.";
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
        a.download = item.name;
        a.click();
        URL.revokeObjectURL(url);
      },
      error: () => this.snack.show("Telechargement echoue", "error")
    });
  }

  share(item: DriveFileDto) {
    this.rowMenuOpen = null;
    const payload: CreateShareRequestDto = { targetType: "asset", targetId: item.id };
    this.api.createShare(payload).subscribe({
      next: (share) => {
        const url = `${window.location.origin}${share.publicUrl || `/s/${share.token}`}`;
        copyToClipboard(url);
        this.snack.show("Lien copié", "success");
      },
      error: () => this.snack.show("Partage impossible", "error")
    });
  }

  rename(item: DriveFileDto) {
    this.rowMenuOpen = null;
    this.snack.show("Renommage bientot disponible", "info");
  }

  async delete(item: DriveFileDto) {
    this.rowMenuOpen = null;
    const ok = await this.dialog.confirm({ title: "Supprimer", message: `Supprimer ${item.name} ?` });
    if (!ok) return;
    this.api.deleteFile(item.id).subscribe({
      next: () => this.loadSuggested(),
      error: () => this.snack.show("Suppression echouee", "error")
    });
  }

  reason(item: DriveFileDto) {
    const date = item.updatedAt || item.createdAt;
    const when = date ? formatDateTime(date) : "recent";
    return `Ouvert par vous · ${when}`;
  }

  ownerLabel() {
    const u = this.user();
    return u?.displayName || u?.email || "Vous";
  }

  ownerInitial() {
    const label = this.ownerLabel();
    return label ? label[0].toUpperCase() : "?";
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
