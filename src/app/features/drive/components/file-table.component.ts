import { CommonModule } from "@angular/common";
import { Component, EventEmitter, Input, Output } from "@angular/core";
import { DriveFileDto } from "personal-cloud-shared";
import { formatDateTime } from "../../../core/utils/date.util";
import { normalizeFilenameForDisplay } from "../../../core/utils/filename.util";
import { MenuComponent } from "../../../core/ui/menu.component";
import { MenuItemComponent } from "../../../core/ui/menu-item.component";
import { I18nService } from "../../../core/utils/i18n.service";

@Component({
  selector: "file-table",
  standalone: true,
  imports: [CommonModule, MenuComponent, MenuItemComponent],
  templateUrl: './file-table.component.html',
  styles: [
    `
      .file-table-shell {
        width: 100%;
        overflow: visible;
        border: 1px solid var(--border);
        border-radius: 12px;
        background: var(--surface);
        position: relative;
      }
      .file-table {
        width: 100%;
        table-layout: fixed;
        border-collapse: separate;
        border-spacing: 0;
        background: transparent;
        font-size: 12px;
        color: var(--text);
      }
      thead th {
        text-align: left;
        color: var(--muted);
        font-weight: 600;
        font-size: 11px;
        padding: 9px 10px;
        border-bottom: 1px solid var(--border);
        background: var(--surface-2);
        box-sizing: border-box;
      }
      td {
        padding: 9px 10px;
        vertical-align: middle;
        box-sizing: border-box;
      }
      .file-row {
        transition: background 0.1s ease;
        box-shadow: inset 0 -1px 0 var(--border);
      }
      .file-row:hover {
        background: var(--hover);
      }
      .file-row.selected {
        background: var(--surface-2);
      }
      .file-row.highlight {
        outline: 2px solid var(--accent-blue);
        outline-offset: -2px;
      }
      .checkbox-col {
        width: 34px;
      }
      .checkbox-col input[type="checkbox"] {
        accent-color: var(--accent);
        width: 15px;
        height: 15px;
        cursor: pointer;
      }
      .name-col {
        width: 46%;
      }
      .type-col {
        width: 10%;
      }
      .volume-col {
        width: 12%;
      }
      .size-col {
        width: 12%;
      }
      .date-col {
        width: 16%;
      }
      .menu-col {
        width: 54px;
        text-align: right;
        position: relative;
        overflow: visible;
        padding-right: 8px;
      }
      .name-cell {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
      }
      .file-name {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        display: inline-block;
        max-width: 100%;
        line-height: 1.35;
        text-decoration: none;
      }
      .file-icon {
        font-size: 16px;
        color: var(--muted);
      }
      .row-menu {
        right: 6px;
        top: auto;
        bottom: calc(100% + 6px);
        z-index: 240;
      }
      .row-menu .menu {
        right: 0;
        z-index: 240;
      }
      .row-menu-trigger {
        border: 1px solid var(--border);
        background: var(--card);
        color: var(--menu-icon, var(--text));
        cursor: pointer;
        font-size: 16px;
        line-height: 1;
        width: 28px;
        height: 28px;
        padding: 0;
        border-radius: 8px;
        opacity: 1;
      }
      .volume-cell {
        color: var(--muted);
        font-size: 11px;
        white-space: nowrap;
      }
      .type-cell,
      .size-cell,
      .date-cell {
        white-space: nowrap;
      }
      .date-cell {
        color: var(--muted);
      }
      .empty-row td {
        padding: 18px 10px;
        text-align: center;
        box-shadow: none;
      }
      .empty-state {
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
      .loading-state {
        color: var(--muted);
        font-size: 12px;
      }
      .sr-only {
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        margin: -1px;
        overflow: hidden;
        clip: rect(0, 0, 0, 0);
        border: 0;
      }
      @media (max-width: 900px) {
        .file-name {
          max-width: 260px;
        }
      }
    `
  ]
})
export class FileTableComponent {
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
    return date ? formatDateTime(date) : "—";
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

  formatSize(size?: number) {
    if (!size) return "—";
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
    if (file.isFolder) return "—";
    return file.volumeLabel || file.volumeId || "—";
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
