import { CommonModule } from "@angular/common";
import { Component, EventEmitter, Input, Output } from "@angular/core";
import { DriveFileDto } from "personal-cloud-shared";

@Component({
  selector: "folder-tree",
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="tree card">
      <div class="tree-header">Dossiers</div>
      <button class="btn root" [class.active]="!activeFolderId" (click)="select.emit(null)">
        <span class="material-symbols-rounded">folder</span>
        Racine
      </button>
      <div class="item" *ngFor="let folder of folders" (click)="select.emit(folder.id)" [class.active]="activeFolderId === folder.id">
        <span class="material-symbols-rounded">folder</span>
        {{ folder.name }}
      </div>
      <div class="empty" *ngIf="!folders?.length">Aucun dossier</div>
    </div>
  `,
  styles: [
    `
      .tree {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .tree-header {
        font-weight: 700;
        margin-bottom: 4px;
      }
      .item,
      .root {
        padding: 10px 12px;
        border-radius: 10px;
        cursor: pointer;
        border: 1px solid var(--border);
        background: var(--surface);
        color: var(--text);
        text-align: left;
      }
      .item + .item {
        margin-top: 4px;
      }
      .item.active,
      .root.active {
        border-color: var(--border-strong);
        background: var(--surface-2);
      }
      .empty {
        color: var(--muted);
        font-size: 14px;
        padding: 6px 0;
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
