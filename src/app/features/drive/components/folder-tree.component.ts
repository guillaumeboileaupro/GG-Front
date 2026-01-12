import { CommonModule } from "@angular/common";
import { Component, EventEmitter, Input, Output } from "@angular/core";
import { DriveFileDto } from "personal-cloud-shared";

@Component({
  selector: "folder-tree",
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="tree">
      <div class="tree-header">Dossiers</div>
      <button class="root" [class.active]="!activeFolderId" (click)="select.emit(null)">Racine</button>
      <div class="item" *ngFor="let folder of folders" (click)="select.emit(folder.id)" [class.active]="activeFolderId === folder.id">
        📁 {{ folder.name }}
      </div>
      <div class="empty" *ngIf="!folders?.length">Aucun dossier</div>
    </div>
  `,
  styles: [
    `
      .tree {
        background: #0f172a;
        border: 1px solid #1f2937;
        border-radius: 14px;
        padding: 12px;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .tree-header {
        font-weight: 600;
        margin-bottom: 4px;
      }
      .item,
      .root {
        padding: 8px 10px;
        border-radius: 10px;
        cursor: pointer;
        border: 1px solid transparent;
        background: var(--surface-2);
        color: var(--text);
        text-align: left;
      }
      .item.active,
      .root.active {
        border-color: var(--border-strong);
        background: var(--border);
      }
      .empty {
        color: var(--muted);
        font-size: 14px;
      }
    `
  ]
})
export class FolderTreeComponent {
  @Input() folders: DriveFileDto[] = [];
  @Input() activeFolderId: string | null = null;
  @Output() selectFolder = new EventEmitter<string | null>();

  get select() {
    return this.selectFolder;
  }
}
