import { CommonModule } from "@angular/common";
import { Component, EventEmitter, Input, Output } from "@angular/core";
import { DriveFileDto } from "personal-cloud-shared";
import { formatDateTime } from "../../../core/utils/date.util";

@Component({
  selector: "file-table",
  standalone: true,
  imports: [CommonModule],
  template: `
    <table class="file-table" *ngIf="files?.length; else empty">
      <thead>
        <tr>
          <th>Nom</th>
          <th>Type</th>
          <th>Taille</th>
          <th>Modifié</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        <tr *ngFor="let file of files">
          <td>{{ file.name }}</td>
          <td>{{ file.isFolder ? "Dossier" : "Fichier" }}</td>
          <td>{{ file.size ? (file.size / 1024 | number: "1.0-2") + " KB" : "—" }}</td>
          <td>{{ formatDate(file.updatedAt || file.createdAt) }}</td>
          <td class="actions">
            <button (click)="download.emit(file)" [disabled]="file.isFolder">Télécharger</button>
            <button (click)="delete.emit(file)">Supprimer</button>
            <button (click)="restore.emit(file)">Restaurer</button>
          </td>
        </tr>
      </tbody>
    </table>
    <ng-template #empty>
      <div class="empty">Aucun fichier</div>
    </ng-template>
  `,
  styles: [
    `
      .file-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 14px;
      }
      th,
      td {
        text-align: left;
        padding: 10px 8px;
      }
      thead {
        background: var(--bg);
      }
      tbody tr {
        border-bottom: 1px solid var(--border);
      }
      .actions {
        display: flex;
        gap: 6px;
        justify-content: flex-end;
      }
      button {
        background: var(--border);
        color: var(--text);
        border: 1px solid var(--border-strong);
        padding: 6px 8px;
        border-radius: 8px;
        cursor: pointer;
      }
      .empty {
        padding: 12px;
        color: var(--muted);
        border: 1px dashed var(--border);
        border-radius: 10px;
      }
    `
  ]
})
export class FileTableComponent {
  @Input() files: DriveFileDto[] = [];
  @Output() download = new EventEmitter<DriveFileDto>();
  @Output() delete = new EventEmitter<DriveFileDto>();
  @Output() restore = new EventEmitter<DriveFileDto>();

  formatDate(date?: string | Date | null) {
    return date ? formatDateTime(date) : "—";
  }
}
