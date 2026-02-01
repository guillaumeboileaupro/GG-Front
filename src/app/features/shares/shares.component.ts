import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { SharesApiService } from "../../core/api/shares-api.service";
import { ApiService } from "../../core/api/api.service";
import { NotesApiService } from "../notes/notes-api.service";
import { ShareLinkDto, ShareListResponseDto } from "personal-cloud-shared";
import { copyToClipboard } from "../../core/utils/clipboard.util";
import { DialogService } from "../../core/ui/dialog.service";
import { SnackbarService } from "../../core/ui/snackbar.service";

@Component({
  selector: "app-shares",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "./shares.component.html",
  styleUrls: ["./shares.component.css"]
})
export class SharesComponent implements OnInit {
  shares: ShareLinkDto[] = [];
  loading = false;
  errorMessage = "";
  origin = typeof window !== "undefined" ? window.location.origin : "";
  tab: "active" | "expired" | "revoked" = "active";
  query = "";
  page = 1;
  pageSize = 50;
  total = 0;
  modalOpen = false;
  targetLoading = false;
  targetError = "";
  targetType: "asset" | "album" | "note_page" = "asset";
  selectedTargetId = "";
  selectedTargetLabel = "";
  assets: { id: string; name: string }[] = [];
  albums: { id: string; title: string }[] = [];
  notes: { id: string; title: string }[] = [];

  constructor(
    private api: SharesApiService,
    private coreApi: ApiService,
    private notesApi: NotesApiService,
    private dialog: DialogService,
    private snack: SnackbarService
  ) {}

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.loading = true;
    this.errorMessage = "";
    this.api
      .listShares({ state: this.tab, q: this.query || undefined, page: this.page, pageSize: this.pageSize })
      .subscribe({
        next: (resp: ShareListResponseDto) => {
          this.shares = resp.items;
          this.total = resp.total;
          this.loading = false;
        },
        error: () => {
          this.loading = false;
          this.errorMessage = "Chargement impossible. Réessayez.";
        }
      });
  }

  setTab(tab: "active" | "expired" | "revoked") {
    this.tab = tab;
    this.page = 1;
    this.load();
  }

  openModal() {
    this.modalOpen = true;
    this.selectedTargetId = "";
    this.selectedTargetLabel = "";
    this.targetError = "";
    this.loadTargets();
  }

  closeModal() {
    this.modalOpen = false;
  }

  setTargetType(type: "asset" | "album" | "note_page") {
    this.targetType = type;
    this.selectedTargetId = "";
    this.selectedTargetLabel = "";
    this.loadTargets();
  }

  private loadTargets() {
    this.targetLoading = true;
    this.targetError = "";
    if (this.targetType === "asset") {
      this.coreApi.listFiles({ page: 1, pageSize: 50 }).subscribe({
        next: (resp) => {
          this.assets = (resp.items || []).map((f) => ({ id: f.id, name: f.name || "Fichier" }));
          this.targetLoading = false;
        },
        error: () => {
          this.targetError = "Chargement impossible";
          this.targetLoading = false;
        }
      });
      return;
    }
    if (this.targetType === "album") {
      this.coreApi.listAlbums().subscribe({
        next: (items) => {
          this.albums = (items || []).map((a) => ({ id: a.id, title: a.title || "Album" }));
          this.targetLoading = false;
        },
        error: () => {
          this.targetError = "Chargement impossible";
          this.targetLoading = false;
        }
      });
      return;
    }
    this.notesApi.listPages({ state: "active", page: 1, pageSize: 50 }).subscribe({
      next: (resp) => {
        this.notes = (resp.items || []).map((p) => ({ id: p.id, title: p.title || "Sans titre" }));
        this.targetLoading = false;
      },
      error: () => {
        this.targetError = "Chargement impossible";
        this.targetLoading = false;
      }
    });
  }

  selectTarget(id: string, label: string) {
    this.selectedTargetId = id;
    this.selectedTargetLabel = label;
  }

  create() {
    if (!this.selectedTargetId) {
      this.snack.show("Selectionnez un element", "error");
      return;
    }
    this.api
      .createShare({
        targetType: this.targetType,
        targetId: this.selectedTargetId,
        allowDownload: true,
        allowPreview: true
      })
      .subscribe({
        next: (share) => {
          this.modalOpen = false;
          this.shares = [share, ...this.shares];
          this.copyUrl(share);
        },
        error: () => {
          this.snack.show("Creation impossible", "error");
        }
      });
  }


  async revoke(share: ShareLinkDto) {
    const ok = await this.dialog.confirm({ title: "Désactiver", message: "Désactiver ce lien ?" });
    if (!ok) return;
    this.api.revokeShare(share.id).subscribe({
      next: () => this.load(),
      error: () => this.snack.show("Révocation impossible", "error")
    });
  }

  async updateExpiration(share: ShareLinkDto) {
    const value = await this.dialog.prompt({
      title: "Expiration",
      message: "Date ISO (YYYY-MM-DD) ou vide pour supprimer",
      placeholder: "2026-12-31",
      defaultValue: share.expiresAt ? share.expiresAt.split("T")[0] : ""
    });
    if (value === null) return;
    const expiresAt = value.trim() ? value.trim() : null;
    this.api.patchShare(share.id, { expiresAt }).subscribe({
      next: () => this.load(),
      error: () => this.snack.show("Modification impossible", "error")
    });
  }

  copyUrl(share: ShareLinkDto) {
    const url = `${this.origin}${share.publicUrl || `/s/${share.token}`}`;
    copyToClipboard(url);
    this.snack.show("Lien copié", "success");
  }

  openViewer(share: ShareLinkDto) {
    const url = `${this.origin}${share.publicUrl || `/s/${share.token}`}`;
    window.open(url, "_blank");
  }

  download(share: ShareLinkDto) {
    if (!share.allowDownload || share.targetType !== "asset") return;
    const url = `${this.origin}/public/shares/${share.token}/asset/${share.targetId}/download`;
    window.open(url, "_blank");
  }
}
