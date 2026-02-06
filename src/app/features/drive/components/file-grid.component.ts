import { CommonModule } from "@angular/common";
import { Component, EventEmitter, Input, Output } from "@angular/core";
import { DriveFileDto } from "personal-cloud-shared";
import { formatDateTime } from "../../../core/utils/date.util";
import { normalizeFilenameForDisplay } from "../../../core/utils/filename.util";
import { MenuComponent } from "../../../core/ui/menu.component";
import { MenuItemComponent } from "../../../core/ui/menu-item.component";
import { I18nService } from "../../../core/utils/i18n.service";

@Component({
  selector: "file-grid",
  standalone: true,
  imports: [CommonModule, MenuComponent, MenuItemComponent],
  templateUrl: './file-grid.component.html',
  styles: [
    `
      .file-grid {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
        gap: 10px;
      }
      .tile {
        position: relative;
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 10px;
        border: 1px solid var(--border);
        border-radius: 12px;
        background: var(--surface);
        cursor: pointer;
        min-height: 140px;
        transition: background 0.1s ease, border-color 0.1s ease;
      }
      .tile:hover {
        background: var(--hover);
      }
      .tile.selected {
        background: var(--surface-2);
        border-color: var(--border-strong);
      }
      .tile.highlight {
        outline: 2px solid var(--accent-blue);
        outline-offset: -2px;
      }
      .tile-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
      }
      .tile-top input[type="checkbox"] {
        opacity: 0;
        pointer-events: none;
      }
      .tile:hover input[type="checkbox"],
      .tile.selected input[type="checkbox"] {
        opacity: 1;
        pointer-events: auto;
      }
      .tile-menu-shell {
        position: relative;
      }
      .tile-menu-trigger {
        border: none;
        background: transparent;
        color: var(--text);
        cursor: pointer;
        font-size: 16px;
        line-height: 1;
        padding: 2px 4px;
        border-radius: 8px;
        opacity: 0;
        pointer-events: none;
      }
      .tile:hover .tile-menu-trigger,
      .tile.selected .tile-menu-trigger {
        opacity: 1;
        pointer-events: auto;
      }
      .tile-menu {
        right: 0;
      }
      .tile-icon {
        font-size: 34px;
        color: var(--accent);
      }
      .tile-name {
        font-weight: 600;
        font-size: 12px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .tile-meta {
        color: var(--muted);
        font-size: 11px;
        display: flex;
        gap: 4px;
        align-items: center;
        flex-wrap: wrap;
      }
      .volume-chip {
        border: 1px solid var(--border);
        border-radius: 10px;
        padding: 1px 6px;
        font-size: 10px;
        color: var(--text);
        background: var(--surface);
      }
      .tile-date {
        color: var(--muted);
        font-size: 10px;
      }
      .empty-state {
        border: 1px solid var(--border);
        border-radius: 12px;
        padding: 18px 10px;
        text-align: center;
        background: var(--surface);
      }
      .loading-state {
        color: var(--muted);
        font-size: 12px;
      }
      .empty-content {
        display: flex;
        flex-direction: column;
        gap: 10px;
        align-items: center;
        color: var(--text);
      }
      .empty-title {
        font-weight: 600;
      }
      .empty-sub {
        color: var(--muted);
        font-size: 12px;
      }
      .empty-actions {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
        justify-content: center;
      }
      .ghost {
        border: 1px solid var(--border);
        background: var(--card);
        color: var(--text);
        border-radius: 8px;
        padding: 5px 10px;
        cursor: pointer;
        font-size: 12px;
      }
      @media (max-width: 900px) {
        .grid {
          grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
        }
      }
    `
  ]
})
export class FileGridComponent {
  constructor(public i18n: I18nService) {}
  @Input() files: DriveFileDto[] = [];
  @Input() selectedIds = new Set<string>();
  @Input() showTrash = false;
  @Input() loading = false;
  @Input() showEmptyCta = false;
  @Input() highlightId: string | null = null;
  @Output() download = new EventEmitter<DriveFileDto>();
  @Output() delete = new EventEmitter<DriveFileDto>();
  @Output() restore = new EventEmitter<DriveFileDto>();
  @Output() share = new EventEmitter<DriveFileDto>();
  @Output() rename = new EventEmitter<DriveFileDto>();
  @Output() toggleSelect = new EventEmitter<DriveFileDto>();
  @Output() open = new EventEmitter<DriveFileDto>();
  @Output() openInPhotos = new EventEmitter<DriveFileDto>();
  @Output() dragStart = new EventEmitter<DriveFileDto>();
  @Output() dragEnd = new EventEmitter<void>();
  @Output() emptyCreateFolder = new EventEmitter<void>();
  @Output() emptyUpload = new EventEmitter<void>();
  openMenu: string | null = null;

  formatDate(date?: string | Date | null) {
    return date ? formatDateTime(date) : "-";
  }

  displayName(name?: string) {
    return normalizeFilenameForDisplay(name || "");
  }

  isSelected(file: DriveFileDto) {
    return this.selectedIds.has(file.id);
  }

  isImage(file: DriveFileDto): boolean {
    const type = (file.type || "").toLowerCase();
    if (type.startsWith("image/")) return true;
    const name = (file.name || "").toLowerCase();
    return /\.(jpg|jpeg|png|webp|gif|bmp|tiff|heic|heif|dng|cr2|cr3|nef|arw|raf|orf|rw2|pef|srw|3fr|iiq)$/i.test(
      name
    );
  }

  fileIcon(file: DriveFileDto) {
    if (file.isFolder) return "folder";
    const type = (file.type || "").toLowerCase();
    if (type.startsWith("image/")) return "image";
    if (type.startsWith("video/")) return "movie";
    if (type.startsWith("audio/")) return "audio_file";
    const name = (file.name || "").toLowerCase();
    if (name.endsWith(".pdf")) return "picture_as_pdf";
    if (/\.(zip|rar|7z|tar|gz)$/i.test(name)) return "folder_zip";
    return "description";
  }

  formatSize(size?: number) {
    if (!size) return "-";
    if (size < 1024) return `${size} B`;
    const kb = size / 1024;
    if (kb < 1024) return `${kb.toFixed(1)} KB`;
    const mb = kb / 1024;
    if (mb < 1024) return `${mb.toFixed(1)} MB`;
    const gb = mb / 1024;
    return `${gb.toFixed(1)} GB`;
  }

  fileType(file: DriveFileDto) {
    const name = file.name || "";
    const dotIndex = name.lastIndexOf(".");
    if (dotIndex > 0 && dotIndex < name.length - 1) {
      return name.slice(dotIndex + 1).toUpperCase();
    }
    return file.type || "Fichier";
  }

  volumeLabel(file: DriveFileDto) {
    if (file.isFolder) return "";
    return file.volumeLabel || file.volumeId || "";
  }


  onDragStart(event: DragEvent, file: DriveFileDto) {
    if (file.isFolder) return;
    event.dataTransfer?.setData("text/plain", file.id);
    event.dataTransfer?.setData("application/x-drive-file", JSON.stringify({ id: file.id }));
    event.dataTransfer?.setDragImage(event.target as Element, 12, 12);
    event.dataTransfer && (event.dataTransfer.effectAllowed = "move");
    this.dragStart.emit(file);
  }

  onDragEnd() {
    this.dragEnd.emit();
  }
}
