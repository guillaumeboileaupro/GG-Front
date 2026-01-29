import { CommonModule } from "@angular/common";
import { Component, ElementRef, HostListener, OnInit, ViewChild } from "@angular/core";
import { ApiService } from "../../../core/api/api.service";
import { DriveFileDto } from "personal-cloud-shared";
import { MenuComponent, MenuItemComponent } from "../../../core/ui/menu.component";
import { SnackbarService } from "../../../core/ui/snackbar.service";
import { DialogService } from "../../../core/ui/dialog.service";

type TreeNode = {
  id: string;
  name: string;
  parentId?: string | null;
  expanded?: boolean;
  loading?: boolean;
  loaded?: boolean;
  children?: TreeNode[];
};

@Component({
  selector: "drive-tree",
  standalone: true,
  imports: [CommonModule, MenuComponent, MenuItemComponent],
  template: `
      <div class="tree" (click)="closeMenus()">
        <div class="tree-header">
          <div class="title">Arborescence</div>
        <div class="root-actions" (click)="$event.stopPropagation()">
          <button class="btn ghost" (click)="openMenu('root'); $event.stopPropagation()">+</button>
          <ui-menu [open]="menuOpenId === 'root'" class="row-menu">
            <ui-menu-item (select)="createFolder(null)">Nouveau dossier</ui-menu-item>
            <ui-menu-item (select)="createFile(null)">Creer un fichier</ui-menu-item>
          </ui-menu>
        </div>
      </div>

      <div class="node root" [class.active]="activeId === null" (click)="selectRoot(); $event.stopPropagation()">
        <span class="chev" (click)="toggleRoot($event)">{{ rootExpanded ? "▾" : "▸" }}</span>
        <span class="name">Drive</span>
      </div>

      <div class="children" *ngIf="rootExpanded">
        <ng-container *ngFor="let node of nodes">
          <ng-container *ngTemplateOutlet="nodeTpl; context: { node: node, level: 0 }"></ng-container>
        </ng-container>
        <div class="empty" *ngIf="!nodes.length">Aucun dossier</div>
      </div>

      <input #fileInput type="file" class="hidden" (change)="onFilePicked($event)" />
    </div>

    <ng-template #nodeTpl let-node="node" let-level="level">
      <div class="node" [style.paddingLeft.px]="8 + level * 16" [class.active]="activeId === node.id" (click)="$event.stopPropagation()">
        <span class="chev" (click)="toggle(node, $event)">{{ node.expanded ? "▾" : "▸" }}</span>
        <span class="name" (click)="openNode(node)"><span class="material-symbols-rounded">folder</span> {{ node.name }}</span>
        <button class="btn menu-btn" (click)="openMenu(node.id); $event.stopPropagation()">⋮</button>
        <ui-menu [open]="menuOpenId === node.id" class="row-menu">
          <ui-menu-item (select)="createFile(node.id)">Creer un fichier</ui-menu-item>
          <ui-menu-item (select)="createFolder(node.id)">Nouveau dossier</ui-menu-item>
          <ui-menu-item (select)="renameFolder(node)">Renommer</ui-menu-item>
          <ui-menu-item (select)="deleteFolder(node)">Supprimer</ui-menu-item>
        </ui-menu>
      </div>
      <div class="children" *ngIf="node.expanded">
        <div class="loading" *ngIf="node.loading">Chargement...</div>
        <ng-container *ngFor="let child of node.children || []">
          <ng-container *ngTemplateOutlet="nodeTpl; context: { node: child, level: level + 1 }"></ng-container>
        </ng-container>
        <div class="empty" *ngIf="node.loaded && !(node.children?.length)">Aucun dossier</div>
      </div>
    </ng-template>
  `,
  styles: [
    `
      .tree {
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-height: 520px;
        max-height: calc(100vh - 220px);
        overflow: auto;
      }
      .tree-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .title {
        font-weight: 600;
        font-size: 13px;
      }
      .root-actions {
        position: relative;
        z-index: 5;
      }
      .node {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 4px 6px;
        border-radius: 6px;
        cursor: pointer;
      }
      .node.root {
        padding-left: 6px;
      }
      .node.active {
        background: var(--surface-2);
      }
      .chev {
        width: 16px;
        text-align: center;
        cursor: pointer;
      }
      .name {
        flex: 1;
        font-size: 12px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .menu-btn {
        border: none;
        background: transparent;
        cursor: pointer;
        opacity: 0;
        font-size: 14px;
      }
      .node:hover .menu-btn,
      .node.active .menu-btn {
        opacity: 1;
      }
      .children {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .empty,
      .loading {
        padding: 4px 6px 4px 22px;
        color: var(--muted);
        font-size: 12px;
      }
      .ghost {
        border: 1px solid var(--border);
        background: var(--card);
        border-radius: 6px;
        padding: 2px 6px;
        cursor: pointer;
        font-size: 12px;
        color: var(--text);
      }
      .row-menu {
        right: 0;
        z-index: 10;
      }
      .hidden {
        display: none;
      }
    `
  ]
})
export class DriveTreeComponent implements OnInit {
  nodes: TreeNode[] = [];
  activeId: string | null = null;
  rootExpanded = true;
  menuOpenId: string | null = null;
  uploadTargetId: string | null = null;

  @ViewChild("fileInput") fileInput?: ElementRef<HTMLInputElement>;

  constructor(private api: ApiService, private snack: SnackbarService, private dialog: DialogService) {}

  ngOnInit() {
    this.loadRoot();
  }

  loadRoot() {
    this.api.listFolders({ parentId: undefined }).subscribe({
      next: (resp) => {
        this.nodes = (resp.items || []).map((f) => this.toNode(f));
      },
      error: () => {
        this.nodes = [];
      }
    });
  }

  toNode(item: DriveFileDto): TreeNode {
    return {
      id: item.id,
      name: item.name,
      parentId: item.parentId || null,
      expanded: false,
      loaded: false,
      loading: false,
      children: []
    };
  }

  selectRoot() {
    this.activeId = null;
  }

  toggleRoot(event: MouseEvent) {
    event.stopPropagation();
    this.rootExpanded = !this.rootExpanded;
  }

  select(node: TreeNode) {
    this.activeId = node.id;
  }

  openNode(node: TreeNode) {
    this.select(node);
    if (!node.expanded) {
      node.expanded = true;
      if (!node.loaded) this.loadChildren(node);
    }
  }

  toggle(node: TreeNode, event: MouseEvent) {
    event.stopPropagation();
    node.expanded = !node.expanded;
    if (node.expanded && !node.loaded) {
      this.loadChildren(node);
    }
  }

  loadChildren(node: TreeNode) {
    node.loading = true;
    this.api.listFolders({ parentId: node.id }).subscribe({
      next: (resp) => {
        node.children = (resp.items || []).map((f) => this.toNode(f));
        node.loaded = true;
        node.loading = false;
      },
      error: () => {
        node.loaded = true;
        node.loading = false;
      }
    });
  }

  openMenu(id: string) {
    this.menuOpenId = this.menuOpenId === id ? null : id;
  }

  @HostListener("document:click")
  onDocumentClick() {
    this.menuOpenId = null;
  }

  @HostListener("document:keydown.escape")
  onEscape() {
    this.menuOpenId = null;
  }

  closeMenus() {
    this.menuOpenId = null;
  }

  async createFolder(parentId: string | null) {
    this.menuOpenId = null;
    const name = await this.dialog.prompt({
      title: "Nouveau dossier",
      message: "Nom du dossier ?",
      placeholder: "Nom du dossier"
    });
    if (!name) return;
    this.api.createFolder({ name, parentId: parentId || undefined }).subscribe({
      next: () => this.refreshParent(parentId),
      error: () => this.snack.show("Creation impossible", "error")
    });
  }

  createFile(parentId: string | null) {
    this.menuOpenId = null;
    this.uploadTargetId = parentId;
    this.fileInput?.nativeElement.click();
  }

  onFilePicked(event: Event) {
    const input = event.target as HTMLInputElement;
    const files = input.files ? Array.from(input.files) : [];
    if (!files.length) return;
    files.forEach((file) => {
      this.api.uploadFile(this.uploadTargetId, file).subscribe({
        next: () => {
          this.snack.show(`Upload termine : ${file.name}`, "success");
          this.refreshParent(this.uploadTargetId);
        },
        error: () => this.snack.show("Upload echoue", "error")
      });
    });
    input.value = "";
  }

  async renameFolder(node: TreeNode) {
    this.menuOpenId = null;
    const name = await this.dialog.prompt({
      title: "Renommer",
      message: "Nouveau nom ?",
      defaultValue: node.name
    });
    if (!name || name === node.name) return;
    this.api.updateFolder(node.id, { name }).subscribe({
      next: () => {
        node.name = name;
      },
      error: () => this.snack.show("Renommage impossible", "error")
    });
  }

  async deleteFolder(node: TreeNode) {
    this.menuOpenId = null;
    const ok = await this.dialog.confirm({ title: "Supprimer", message: `Supprimer ${node.name} ?` });
    if (!ok) return;
    this.api.deleteFile(node.id).subscribe({
      next: () => this.refreshParent(node.parentId || null),
      error: () => this.snack.show("Suppression echouee", "error")
    });
  }

  refreshParent(parentId: string | null) {
    if (!parentId) {
      this.loadRoot();
      return;
    }
    const parent = this.findNode(parentId, this.nodes);
    if (!parent) return;
    parent.loaded = false;
    parent.expanded = true;
    this.loadChildren(parent);
  }

  private findNode(id: string, nodes: TreeNode[]): TreeNode | null {
    for (const node of nodes) {
      if (node.id === id) return node;
      if (node.children?.length) {
        const found = this.findNode(id, node.children);
        if (found) return found;
      }
    }
    return null;
  }
}
