import { CommonModule } from "@angular/common";
import { Component, EventEmitter, Input, Output } from "@angular/core";
import { DriveFileDto } from "personal-cloud-shared";
import { formatDateTime } from "../../../core/utils/date.util";
import { MenuComponent, MenuItemComponent } from "../../../core/ui/menu.component";

@Component({
  selector: "file-table",
  standalone: true,
  imports: [CommonModule, MenuComponent, MenuItemComponent],
  template: `
    <table class="file-table">
      <thead>
        <tr>
          <th class="checkbox-col">
            <span class="sr-only">Selection</span>
          </th>
          <th>Nom</th>
          <th>Type</th>
          <th>Taille</th>
          <th>Modifie</th>
          <th class="menu-col"></th>
        </tr>
      </thead>
      <tbody *ngIf="files?.length">
        <tr
          *ngFor="let file of files"
          class="file-row"
          [class.selected]="isSelected(file)"
          [class.highlight]="highlightId === file.id"
          [attr.draggable]="file.isFolder ? null : true"
          (dragstart)="onDragStart($event, file)"
          (dragend)="onDragEnd()"
          (dblclick)="open.emit(file)"
          (click)="toggleSelect.emit(file)"
        >
          <td class="checkbox-col">
            <input
              type="checkbox"
              [checked]="isSelected(file)"
              (click)="$event.stopPropagation()"
              (change)="toggleSelect.emit(file)"
            />
          </td>
          <td class="name-cell">
            <span class="file-icon material-symbols-rounded" [attr.aria-label]="file.isFolder ? 'Dossier' : 'Fichier'">
              {{ file.isFolder ? "folder" : "description" }}
            </span>
            <span class="file-name">{{ file.name }}</span>
          </td>
          <td class="type-cell">{{ file.isFolder ? "Dossier" : fileType(file) }}</td>
          <td class="size-cell">{{ file.isFolder ? "—" : formatSize(file.size) }}</td>
          <td class="date-cell">{{ formatDate(file.updatedAt || file.createdAt) }}</td>
          <td class="menu-col">
            <ui-menu [open]="openMenu === file.id" class="row-menu">
              <ui-menu-item (select)="download.emit(file); openMenu = null">Telecharger</ui-menu-item>
              <ui-menu-item (select)="share.emit(file); openMenu = null">Partager</ui-menu-item>
              <ui-menu-item *ngIf="isImage(file)" (select)="openInPhotos.emit(file); openMenu = null">
                Ouvrir dans Photos
              </ui-menu-item>
              <ui-menu-item (select)="rename.emit(file); openMenu = null">Renommer</ui-menu-item>
              <ui-menu-item (select)="delete.emit(file); openMenu = null">Supprimer</ui-menu-item>
              <ui-menu-item *ngIf="showTrash" (select)="restore.emit(file); openMenu = null">Restaurer</ui-menu-item>
            </ui-menu>
            <button
              class="btn row-menu-trigger"
              (click)="openMenu = openMenu === file.id ? null : file.id; $event.stopPropagation()"
              aria-label="Menu"
            >
              ⋮
            </button>
          </td>
        </tr>
      </tbody>
      <tbody *ngIf="!files?.length">
        <tr class="empty-row">
          <td colspan="6">
            <div class="loading-state" *ngIf="loading">Chargement...</div>
            <div class="empty-state" *ngIf="!loading">
              <div class="empty-title">Ce dossier est vide</div>
              <div class="empty-sub" *ngIf="!showEmptyCta">Aucun fichier a afficher.</div>
              <div class="empty-actions" *ngIf="showEmptyCta">
                <button class="btn ghost" (click)="emptyUpload.emit()">Importer un fichier</button>
                <button class="btn ghost" (click)="emptyCreateFolder.emit()">Nouveau dossier</button>
              </div>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  `,
  styles: [
    `
      .file-table {
        width: 100%;
        border-collapse: collapse;
        background: var(--surface);
        border: 1px solid var(--border);
        font-size: 12px;
        color: var(--text);
      }
      thead th {
        text-align: left;
        color: var(--muted);
        font-weight: 600;
        font-size: 11px;
        padding: 6px 8px;
        border-bottom: 1px solid var(--border);
      }
      td {
        padding: 4px 8px;
        border-bottom: 1px solid var(--border);
      }
      .file-row {
        transition: background 0.1s ease;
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
        width: 28px;
      }
      .menu-col {
        width: 32px;
        text-align: right;
      }
      .name-cell {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .file-name {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 340px;
        display: inline-block;
      }
      .file-icon {
        font-size: 14px;
      }
      .row-menu {
        right: 0;
      }
      .row-menu-trigger {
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
      .file-row:hover .row-menu-trigger,
      .file-row.selected .row-menu-trigger {
        opacity: 1;
        pointer-events: auto;
      }
      .file-row input[type="checkbox"] {
        opacity: 0;
        pointer-events: none;
      }
      .file-row:hover input[type="checkbox"],
      .file-row.selected input[type="checkbox"] {
        opacity: 1;
        pointer-events: auto;
      }
      .empty-row td {
        padding: 18px 10px;
        text-align: center;
        border-bottom: none;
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
          max-width: 200px;
        }
      }
    `
  ]
})
export class FileTableComponent {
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
