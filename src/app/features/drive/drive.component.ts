import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { HttpEventType } from "@angular/common/http";
import { ApiService } from "../../core/api/api.service";
import { DriveFileDto } from "personal-cloud-shared";
import { FolderTreeComponent } from "./components/folder-tree.component";
import { FileTableComponent } from "./components/file-table.component";
import { UploadDropzoneComponent } from "./components/upload-dropzone.component";

@Component({
  selector: "app-drive",
  standalone: true,
  imports: [CommonModule, FormsModule, FolderTreeComponent, FileTableComponent, UploadDropzoneComponent],
  templateUrl: "./drive.component.html",
  styleUrls: ["./drive.component.css"]
})
export class DriveComponent implements OnInit {
  files: DriveFileDto[] = [];
  folders: DriveFileDto[] = [];
  selectedFolderId: string | null = null;
  loading = false;
  error: string | null = null;
  searchTerm = "";

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    this.loadFiles();
  }

  loadFiles() {
    this.loading = true;
    this.error = null;
    this.api
      .listFiles({
        folderId: this.selectedFolderId || undefined,
        search: this.searchTerm || undefined
      })
      .subscribe({
        next: (resp) => {
          this.loading = false;
          this.files = resp.items || [];
          this.folders = this.files.filter((f) => f.isFolder);
        },
        error: (err) => {
          this.loading = false;
          this.error = err.message || "Erreur de chargement";
        }
      });
  }

  createFolder() {
    const name = prompt("Nom du dossier ?");
    if (!name) return;
    this.api.createFolder({ name, parentId: this.selectedFolderId || undefined }).subscribe({
      next: () => this.loadFiles(),
      error: (err) => alert(err.message || "Impossible de créer le dossier")
    });
  }

  onFolderSelected(folderId: string | null) {
    this.selectedFolderId = folderId;
    this.loadFiles();
  }

  onUpload(files: FileList | File[]) {
    Array.from(files).forEach((file) => {
      this.api.uploadFile(this.selectedFolderId, file).subscribe({
        next: (event) => {
          if (event.type === HttpEventType.Response) {
            this.loadFiles();
          }
        },
        error: (err) => alert(err.message || "Upload échoué")
      });
    });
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
      error: (err) => alert(err.message || "Download échoué")
    });
  }

  deleteFile(file: DriveFileDto) {
    if (!confirm(`Supprimer ${file.name} ?`)) return;
    this.api.deleteFile(file.id).subscribe({
      next: () => this.loadFiles(),
      error: (err) => alert(err.message || "Suppression échouée")
    });
  }

  restoreFile(file: DriveFileDto) {
    this.api.restoreFile(file.id).subscribe({
      next: () => this.loadFiles(),
      error: (err) => alert(err.message || "Restauration échouée")
    });
  }
}
