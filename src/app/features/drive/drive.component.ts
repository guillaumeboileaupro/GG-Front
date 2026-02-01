import { CommonModule } from "@angular/common";
import { Component, ElementRef, OnInit, ViewChild } from "@angular/core";
import { HttpEventType } from "@angular/common/http";
import { forkJoin, of, catchError } from "rxjs";
import { ActivatedRoute, Router } from "@angular/router";
import { ApiService } from "../../core/api/api.service";
import { CreateShareRequestDto, DriveFileDto, ShareLinkDto } from "personal-cloud-shared";
import { FileTableComponent } from "./components/file-table.component";
import { ButtonComponent } from "../../core/ui/button.component";
import { BreadcrumbsComponent, Crumb } from "../../core/ui/breadcrumbs.component";
import { ProgressBarComponent } from "../../core/ui/progress-bar.component";
import { MenuComponent, MenuItemComponent } from "../../core/ui/menu.component";
import { SnackbarService } from "../../core/ui/snackbar.service";
import { DialogService } from "../../core/ui/dialog.service";
import { copyToClipboard } from "../../core/utils/clipboard.util";

@Component({
  selector: "app-drive",
  standalone: true,
  imports: [
    CommonModule,
    FileTableComponent,
    ButtonComponent,
    BreadcrumbsComponent,
    ProgressBarComponent,
    MenuComponent,
    MenuItemComponent
  ],
  templateUrl: "./drive.component.html",
  styleUrls: ["./drive.component.css"]
})
export class DriveComponent implements OnInit {
  files: DriveFileDto[] = [];
  folders: DriveFileDto[] = [];
  selectedFolderId: string | null = null;
  currentFolderLabel = "";
  loading = false;
  errorFriendly: string | null = null;
  searchTerm = "";
  showTrash = false;
  uploading = false;
  uploadProgress = 0;
  crumbs: Crumb[] = [{ label: "Drive", active: true }];
  selectedIds = new Set<string>();
  fabOpen = false;
  shareLink: string | null = null;
  shareTargetName: string | null = null;
  origin = typeof window !== "undefined" ? window.location.origin : "";
  draggingFile: DriveFileDto | null = null;
  dragOverFolderId: string | null = null;
  dragOverRoot = false;
  highlightId: string | null = null;

  @ViewChild("fileInput") fileInput?: ElementRef<HTMLInputElement>;

  constructor(
    private api: ApiService,
    private snack: SnackbarService,
    private dialog: DialogService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.route.queryParams.subscribe((params) => {
      this.searchTerm = (params["search"] || "").toString();
      this.highlightId = params["select"] ? params["select"].toString() : null;
      this.loadFiles();
    });
  }

  loadFiles() {
    this.loading = true;
    this.errorFriendly = null;
    this.selectedIds.clear();

    const folders$ = this.api.listFolders({ parentId: this.selectedFolderId || undefined }).pipe(
      catchError(() => {
        this.errorFriendly = "Chargement impossible. Reessayez.";
        return of({ items: [] as DriveFileDto[] });
      })
    );

    const files$ = this.api
      .listFiles({
        folderId: this.selectedFolderId || undefined,
        search: this.searchTerm || undefined,
        trashed: this.showTrash || undefined
      })
      .pipe(
        catchError(() => {
          this.errorFriendly = "Chargement impossible. Reessayez.";
          return of({ items: [] as DriveFileDto[] });
        })
      );

    forkJoin({ folders: folders$, files: files$ }).subscribe({
      next: ({ folders, files }) => {
        this.loading = false;
        this.folders = folders.items || [];
        this.files = (files.items || []).filter((item) => !item.isFolder);
        this.updateCrumbs();
      },
      error: () => {
        this.loading = false;
        this.errorFriendly = "Chargement impossible. Reessayez.";
      }
    });
  }

  async createFolder() {
    const name = await this.dialog.prompt({
      title: "Nouveau dossier",
      message: "Nom du dossier ?",
      placeholder: "Nom du dossier"
    });
    if (!name) return;
    this.api.createFolder({ name, parentId: this.selectedFolderId || undefined }).subscribe({
      next: () => this.loadFiles(),
      error: () => this.snack.show("Creation impossible", "error")
    });
  }

  onFolderSelected(folder: DriveFileDto | null) {
    this.selectedFolderId = folder ? folder.id : null;
    this.currentFolderLabel = folder?.name || "";
    this.updateCrumbs();
    this.loadFiles();
  }

  onUpload(files: FileList | File[]) {
    Array.from(files).forEach((file) => {
      this.uploading = true;
      this.api.uploadFile(this.selectedFolderId, file).subscribe({
        next: (event) => {
          if (event.type === HttpEventType.UploadProgress && event.total) {
            this.uploadProgress = Math.round((100 * event.loaded) / event.total);
          }
          if (event.type === HttpEventType.Response) {
            this.uploadProgress = 0;
            this.uploading = false;
            this.loadFiles();
            this.snack.show(`Upload termine : ${file.name}`, "success");
          }
        },
        error: () => {
          this.uploading = false;
          this.uploadProgress = 0;
          this.snack.show("Upload echoue", "error");
        }
      });
    });
  }

  openFilePicker() {
    if (this.fileInput?.nativeElement) {
      this.fileInput.nativeElement.click();
    }
  }

  downloadFile(file: DriveFileDto) {
    this.api.downloadFile(file.id).subscribe({
      next: (resp) => {
        const blob = resp.body as Blob;
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = file.name;
        a.click();
        URL.revokeObjectURL(url);
      },
      error: () => this.snack.show("Telechargement echoue", "error")
    });
  }

  async deleteFile(file: DriveFileDto) {
    const ok = await this.dialog.confirm({ title: "Supprimer", message: `Supprimer ${file.name} ?` });
    if (!ok) return;
    this.api.deleteFile(file.id).subscribe({
      next: () => this.loadFiles(),
      error: () => this.snack.show("Suppression echouee", "error")
    });
  }

  restoreFile(file: DriveFileDto) {
    this.api.restoreFile(file.id).subscribe({
      next: () => this.loadFiles(),
      error: () => this.snack.show("Restauration echouee", "error")
    });
  }

  toggleTrash() {
    this.showTrash = !this.showTrash;
    this.loadFiles();
  }

  clearSearch() {
    this.searchTerm = "";
    this.loadFiles();
  }

  onToggleSelection(file: DriveFileDto) {
    if (this.selectedIds.has(file.id)) {
      this.selectedIds.delete(file.id);
    } else {
      this.selectedIds.add(file.id);
    }
  }

  onOpen(file: DriveFileDto) {
    if (file.isFolder) {
      this.onFolderSelected(file);
    } else {
      this.downloadFile(file);
    }
  }

  openInPhotos(file: DriveFileDto) {
    this.router.navigate(["/photos"], { queryParams: { fileId: file.id } });
  }

  onFileDragStart(file: DriveFileDto) {
    if (file.isFolder) return;
    this.draggingFile = file;
  }

  onFileDragEnd() {
    this.draggingFile = null;
    this.dragOverFolderId = null;
    this.dragOverRoot = false;
  }

  onFolderDragOver(event: DragEvent, folder: DriveFileDto) {
    if (!this.draggingFile) return;
    event.preventDefault();
    this.dragOverFolderId = folder.id;
  }

  onFolderDragLeave(folder: DriveFileDto) {
    if (this.dragOverFolderId === folder.id) {
      this.dragOverFolderId = null;
    }
  }

  onFolderDrop(event: DragEvent, folder: DriveFileDto) {
    if (!this.draggingFile) return;
    event.preventDefault();
    this.dragOverFolderId = null;
    this.dragOverRoot = false;
    this.moveFileToFolder(this.draggingFile, folder.id);
  }

  onRootDragOver(event: DragEvent) {
    if (!this.draggingFile) return;
    event.preventDefault();
    this.dragOverRoot = true;
  }

  onRootDrop(event: DragEvent) {
    if (!this.draggingFile) return;
    event.preventDefault();
    this.dragOverRoot = false;
    this.dragOverFolderId = null;
    this.moveFileToFolder(this.draggingFile, null);
  }

  private moveFileToFolder(file: DriveFileDto, folderId: string | null) {
    if (file.parentId === folderId) return;
    this.api.moveFile(file.id, folderId).subscribe({
      next: () => {
        this.snack.show("Fichier deplace", "success");
        this.loadFiles();
      },
      error: () => this.snack.show("Deplacement impossible", "error")
    });
  }

  hasSelection() {
    return this.selectedIds.size > 0;
  }

  clearSelection() {
    this.selectedIds.clear();
  }

  selectedFiles(): DriveFileDto[] {
    return this.files.filter((f) => this.selectedIds.has(f.id));
  }

  shareSelected() {
    const files = this.selectedFiles();
    if (!files.length) return;
    this.shareFile(files[0]);
  }

  private updateCrumbs() {
    if (!this.selectedFolderId) {
      this.crumbs = [{ label: "Drive", active: true }];
      return;
    }
    this.crumbs = [
      { label: "Drive", id: null, clickable: true },
      { label: this.currentFolderLabel || "Dossier", active: true }
    ];
  }

  onCrumbNavigate(crumb: Crumb) {
    if (crumb.id === null) {
      this.onFolderSelected(null);
    }
  }

  toggleFab() {
    this.fabOpen = !this.fabOpen;
  }

  closeFab() {
    this.fabOpen = false;
  }

  shareFile(file: DriveFileDto) {
    const payload: CreateShareRequestDto = { targetType: "asset", targetId: file.id };
    this.api.createShare(payload).subscribe({
      next: (share: ShareLinkDto) => {
        const path = share.publicUrl || `/s/${share?.token || ""}`;
        this.shareLink = `${this.origin}${path}`;
        this.shareTargetName = file.name;
      },
      error: () => this.snack.show("Partage impossible", "error")
    });
  }

  copyShareLink() {
    if (!this.shareLink) return;
    copyToClipboard(this.shareLink);
    this.snack.show("Lien copie", "success");
  }

  closeShare() {
    this.shareLink = null;
    this.shareTargetName = null;
  }

  renameFile(file: DriveFileDto) {
    this.snack.show("Renommage bientot disponible", "info");
  }

  isEmptyState() {
    return !this.loading && this.files.length === 0 && this.folders.length === 0;
  }
}
