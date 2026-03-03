import { CommonModule } from "@angular/common";
import { Component, ElementRef, HostListener, OnInit, ViewChild } from "@angular/core";
import { ApiService, type StorageVolumeDto } from "../../../core/api/api.service";
import { DriveFileDto } from "personal-cloud-shared";
import { MenuComponent } from "../../../core/ui/menu.component";
import { MenuItemComponent } from "../../../core/ui/menu-item.component";
import { SnackbarService } from "../../../core/ui/snackbar.service";
import { DialogService } from "../../../core/ui/dialog.service";
import { normalizeFilenameForDisplay } from "../../../core/utils/filename.util";
import { I18nService } from "../../../core/utils/i18n.service";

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
  templateUrl: './drive-tree.component.html',
  styles: [
    `
      .tree {
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-height: 240px;
        max-height: 420px;
        overflow: auto;
      }
      .tree-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .tree-controls {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
        justify-content: flex-end;
      }
      .volume-picker {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 11px;
        color: var(--muted);
        white-space: nowrap;
      }
      .volume-picker select {
        border: 1px solid var(--border);
        background: var(--card);
        color: var(--text);
        border-radius: 8px;
        padding: 2px 6px;
        font-size: 11px;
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
        border: 1px solid var(--border);
        background: var(--surface);
        cursor: pointer;
        opacity: 0;
        font-size: 14px;
        color: var(--text);
        border-radius: 8px;
        padding: 0;
        width: 24px;
        height: 24px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .node:hover .menu-btn,
      .node.active .menu-btn {
        opacity: 1;
        background: var(--surface-2);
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
  volumes: StorageVolumeDto[] = [];
  selectedVolumeId: string | null = null;

  @ViewChild("fileInput") fileInput?: ElementRef<HTMLInputElement>;

  constructor(
    private api: ApiService,
    private snack: SnackbarService,
    private dialog: DialogService,
    public i18n: I18nService
  ) {}

  ngOnInit() {
    this.loadVolumes();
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
      title: this.i18n.t("drive.dialog.newFolder.title"),
      message: this.i18n.t("drive.dialog.newFolder.message"),
      placeholder: this.i18n.t("drive.dialog.newFolder.placeholder")
    });
    if (!name) return;
    this.api.createFolder({ name, parentId: parentId || undefined }).subscribe({
      next: () => this.refreshParent(parentId),
      error: () => this.snack.show(this.i18n.t("drive.error.createFolderFailed"), "error")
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
      this.api.uploadFile(this.uploadTargetId, file, this.selectedVolumeId).subscribe({
        next: () => {
          this.snack.show(this.i18n.t("drive.status.uploadDone", undefined, { name: file.name }), "success");
          this.refreshParent(this.uploadTargetId);
        },
        error: () => this.snack.show(this.i18n.t("drive.error.uploadFailed"), "error")
      });
    });
    input.value = "";
  }

  async renameFolder(node: TreeNode) {
    this.menuOpenId = null;
    const name = await this.dialog.prompt({
      title: this.i18n.t("drive.dialog.rename.title"),
      message: this.i18n.t("drive.dialog.rename.message"),
      defaultValue: node.name
    });
    if (!name || name === node.name) return;
    this.api.updateFolder(node.id, { name }).subscribe({
      next: () => {
        node.name = name;
      },
      error: () => this.snack.show(this.i18n.t("drive.error.renameFailed"), "error")
    });
  }

  async deleteFolder(node: TreeNode) {
    this.menuOpenId = null;
    const ok = await this.dialog.confirm({
      title: this.i18n.t("common.delete"),
      message: this.i18n.t("drive.dialog.delete.message", undefined, { name: this.displayName(node.name) })
    });
    if (!ok) return;
    this.api.deleteFile(node.id).subscribe({
      next: () => this.refreshParent(node.parentId || null),
      error: () => this.snack.show(this.i18n.t("drive.error.deleteFailed"), "error")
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

  displayName(name?: string) {
    return normalizeFilenameForDisplay(name || "");
  }

  private loadVolumes() {
    this.api.listDriveVolumes().subscribe({
      next: (resp) => {
        this.volumes = resp.items || [];
        const defaultVolume = this.volumes.find((volume) => volume.isDefault) ?? this.volumes[0];
        this.selectedVolumeId = defaultVolume?.id ?? null;
        this.restoreVolumeSelection();
      },
      error: () => {
        this.volumes = [];
        this.selectedVolumeId = null;
      }
    });
  }

  onVolumeChange(event: Event) {
    const value = (event.target as HTMLSelectElement | null)?.value || "";
    this.selectedVolumeId = value || null;
    if (typeof window === "undefined") return;
    try {
      if (this.selectedVolumeId) {
        localStorage.setItem("driveVolume", this.selectedVolumeId);
      } else {
        localStorage.removeItem("driveVolume");
      }
    } catch {
      // ignore
    }
  }

  private restoreVolumeSelection() {
    if (typeof window === "undefined") return;
    if (!this.volumes.length) return;
    try {
      const stored = localStorage.getItem("driveVolume");
      if (!stored) return;
      const exists = this.volumes.some((volume) => volume.id === stored);
      if (exists) {
        this.selectedVolumeId = stored;
      }
    } catch {
      // ignore
    }
  }
}
