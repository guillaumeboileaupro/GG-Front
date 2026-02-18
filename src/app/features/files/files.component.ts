import { CommonModule } from "@angular/common";
import { Component, ElementRef, OnInit, ViewChild } from "@angular/core";
import { HttpEventType } from "@angular/common/http";
import { FormsModule } from "@angular/forms";
import { UserFileItemDto } from "personal-cloud-shared";
import { ApiService } from "../../core/api/api.service";
import { DialogService } from "../../core/ui/dialog.service";
import { I18nService } from "../../core/utils/i18n.service";

type ZipEntrySelection = {
  path: string;
  size: number;
  selected: boolean;
};

@Component({
  selector: "app-files",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "./files.component.html",
  styleUrls: ["./files.component.css"]
})
export class FilesComponent implements OnInit {
  currentPath = "";
  items: UserFileItemDto[] = [];
  loading = false;
  uploading = false;
  uploadProgress = 0;
  dragOver = false;
  error: string | null = null;
  status: string | null = null;
  zipModalOpen = false;
  zipLoading = false;
  zipExtracting = false;
  zipTargetPath = "";
  zipDestinationPath = "";
  zipEntries: ZipEntrySelection[] = [];
  zipError: string | null = null;

  @ViewChild("fileInput") fileInput?: ElementRef<HTMLInputElement>;

  constructor(private api: ApiService, private dialog: DialogService, public i18n: I18nService) {}

  ngOnInit(): void {
    this.load("");
  }

  get breadcrumbs() {
    const segments = this.currentPath ? this.currentPath.split("/").filter(Boolean) : [];
    const crumbs = [{ label: this.i18n.t("files.root"), path: "" }];
    let cursor = "";
    for (const segment of segments) {
      cursor = cursor ? `${cursor}/${segment}` : segment;
      crumbs.push({ label: segment, path: cursor });
    }
    return crumbs;
  }

  get canGoUp() {
    return Boolean(this.currentPath);
  }

  load(path: string) {
    this.loading = true;
    this.error = null;
    this.status = null;

    this.api.listUserFiles(path).subscribe({
      next: (resp) => {
        this.currentPath = resp.path || "";
        this.items = resp.items || [];
        this.loading = false;
      },
      error: (err) => {
        this.error = err.message || this.i18n.t("files.error.load");
        this.loading = false;
      }
    });
  }

  refresh() {
    this.load(this.currentPath);
  }

  goUp() {
    if (!this.currentPath) return;
    const segments = this.currentPath.split("/").filter(Boolean);
    segments.pop();
    this.load(segments.join("/"));
  }

  open(item: UserFileItemDto) {
    if (item.type !== "folder") return;
    this.load(item.path);
  }

  goTo(path: string) {
    this.load(path);
  }

  async createFolder() {
    const name = await this.dialog.prompt({
      title: this.i18n.t("files.action.newFolder"),
      message: this.i18n.t("files.prompt.folderName"),
      placeholder: this.i18n.t("files.prompt.folderPlaceholder")
    });
    if (!name) return;

    const cleanName = name.trim();
    if (!cleanName) return;

    const fullPath = this.currentPath ? `${this.currentPath}/${cleanName}` : cleanName;
    this.api.createUserFolder({ path: fullPath }).subscribe({
      next: () => {
        this.status = this.i18n.t("files.status.folderCreated");
        this.refresh();
      },
      error: (err) => {
        this.error = err.message || this.i18n.t("files.error.createFolder");
      }
    });
  }

  openUploadDialog() {
    this.fileInput?.nativeElement.click();
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const files = input?.files ? Array.from(input.files) : [];
    this.uploadFiles(files);

    if (this.fileInput?.nativeElement) {
      this.fileInput.nativeElement.value = "";
    }
  }

  onDragOver(event: DragEvent) {
    event.preventDefault();
    this.dragOver = true;
  }

  onDragLeave(event: DragEvent) {
    event.preventDefault();
    this.dragOver = false;
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    this.dragOver = false;
    const files = event.dataTransfer?.files ? Array.from(event.dataTransfer.files) : [];
    this.uploadFiles(files);
  }

  async move(item: UserFileItemDto) {
    const targetPath = await this.dialog.prompt({
      title: this.i18n.t("files.action.move"),
      message: this.i18n.t("files.prompt.movePath"),
      placeholder: this.i18n.t("files.prompt.movePlaceholder"),
      defaultValue: item.path
    });
    if (!targetPath) return;

    const cleanPath = targetPath.trim();
    if (!cleanPath) return;
    const destinationPath = cleanPath.includes("/")
      ? cleanPath
      : this.currentPath
        ? `${this.currentPath}/${cleanPath}`
        : cleanPath;
    if (destinationPath === item.path) return;

    this.api.moveUserFile({ from: item.path, to: destinationPath }).subscribe({
      next: () => {
        this.status = this.i18n.t("files.status.moved");
        this.refresh();
      },
      error: (err) => {
        this.error = err.message || this.i18n.t("files.error.move");
      }
    });
  }

  async remove(item: UserFileItemDto) {
    const confirmed = await this.dialog.confirm({
      title: this.i18n.t("files.action.delete"),
      message: this.i18n.t("files.confirm.delete", undefined, { name: item.name })
    });
    if (!confirmed) return;

    this.api.deleteUserFilePath({ path: item.path }).subscribe({
      next: () => {
        this.status = this.i18n.t("files.status.deleted");
        this.refresh();
      },
      error: (err) => {
        this.error = err.message || this.i18n.t("files.error.delete");
      }
    });
  }

  download(item: UserFileItemDto) {
    if (item.type !== "file") return;

    this.api.downloadUserFile(item.path).subscribe({
      next: (response) => {
        const blob = response.body;
        if (!blob) return;

        const fallbackName = item.name;
        const header = response.headers.get("content-disposition") || "";
        const filenameMatch = header.match(/filename="?([^";]+)"?/i);
        const filename = filenameMatch?.[1] || fallbackName;

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        link.click();
        URL.revokeObjectURL(url);
      },
      error: (err) => {
        this.error = err.message || this.i18n.t("files.error.download");
      }
    });
  }

  isZip(item: UserFileItemDto) {
    return item.type === "file" && item.name.toLowerCase().endsWith(".zip");
  }

  openZipModal(item: UserFileItemDto) {
    if (!this.isZip(item)) return;

    this.zipLoading = true;
    this.zipError = null;
    this.zipTargetPath = item.path;
    this.zipDestinationPath = this.currentPath;
    this.zipEntries = [];

    this.api.inspectUserZip(item.path).subscribe({
      next: (resp) => {
        this.zipEntries = (resp.entries || []).map((entry) => ({
          path: entry.path,
          size: entry.size,
          selected: true
        }));
        this.zipLoading = false;
        this.zipModalOpen = true;
      },
      error: (err) => {
        this.zipError = err.message || this.i18n.t("files.zip.error.inspect");
        this.zipLoading = false;
      }
    });
  }

  closeZipModal() {
    if (this.zipExtracting) return;
    this.zipModalOpen = false;
    this.zipLoading = false;
    this.zipTargetPath = "";
    this.zipDestinationPath = "";
    this.zipEntries = [];
    this.zipError = null;
  }

  zipAllSelected() {
    return this.zipEntries.length > 0 && this.zipEntries.every((entry) => entry.selected);
  }

  toggleZipAll(value: boolean) {
    this.zipEntries = this.zipEntries.map((entry) => ({ ...entry, selected: value }));
  }

  selectedZipCount() {
    return this.zipEntries.filter((entry) => entry.selected).length;
  }

  confirmZipExtract() {
    if (!this.zipTargetPath) return;
    const selectedEntries = this.zipEntries.filter((entry) => entry.selected).map((entry) => entry.path);
    if (!selectedEntries.length) {
      this.zipError = this.i18n.t("files.zip.error.noSelection");
      return;
    }

    this.zipExtracting = true;
    this.zipError = null;
    this.api.extractUserZip({
      zipPath: this.zipTargetPath,
      destinationPath: this.zipDestinationPath || "",
      entries: selectedEntries
    }).subscribe({
      next: (resp) => {
        this.status = this.i18n.t("files.zip.status.extracted", undefined, {
          count: String(resp.extracted),
          path: resp.destinationPath || "/"
        });
        this.zipExtracting = false;
        this.closeZipModal();
        this.refresh();
      },
      error: (err) => {
        this.zipError = err.message || this.i18n.t("files.zip.error.extract");
        this.zipExtracting = false;
      }
    });
  }

  formatSize(size?: number) {
    if (size === undefined || size === null) return "-";
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
    if (size < 1024 * 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`;
    return `${(size / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }

  private uploadFiles(files: File[]) {
    const file = files[0];
    if (!file) return;

    this.uploading = true;
    this.uploadProgress = 0;
    this.error = null;
    this.status = this.i18n.t("files.status.uploading", undefined, {
      name: file.name,
      progress: "0"
    });

    this.api.uploadUserFile(file, this.currentPath || undefined).subscribe({
      next: (event) => {
        if (event.type === HttpEventType.UploadProgress) {
          const total = event.total ?? 0;
          this.uploadProgress = total > 0 ? Math.round((event.loaded / total) * 100) : 0;
          this.status = this.i18n.t("files.status.uploading", undefined, {
            name: file.name,
            progress: String(this.uploadProgress)
          });
          return;
        }

        if (event.type === HttpEventType.Response) {
          this.status = this.i18n.t("files.status.uploaded");
          this.uploading = false;
          this.uploadProgress = 0;
          this.refresh();
        }
      },
      error: (err) => {
        this.error = err.message || this.i18n.t("files.error.upload");
        this.uploading = false;
        this.uploadProgress = 0;
      }
    });
  }
}
