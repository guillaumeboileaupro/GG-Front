import { CommonModule } from "@angular/common";
import { Component, computed } from "@angular/core";
import { RouterLink, RouterLinkActive } from "@angular/router";
import { AuthService } from "../auth/auth.service";
import { LayoutService } from "./layout.service";
import { I18nService } from "../utils/i18n.service";
import { ApiService, StorageVolumeDto, StorageEntryDto } from "../api/api.service";
import { AppConfigService } from "../config/app-config.service";
import { UserFeatureKey } from "../auth/auth.service";

type NavItem = {
  labelKey: string;
  path: string;
  icon?: string;
  adminOnly?: boolean;
  queryParams?: Record<string, string>;
  featureKey?: UserFeatureKey;
  requiresPasswordManager?: boolean;
};
type NavSection = { titleKey: string; items?: NavItem[]; type?: "storage" };
type StorageType = "nas" | "ftp" | "local";
type StorageNode = {
  id: string;
  label: string;
  labelKey?: string;
  type: "root" | "volume" | "folder";
  storageType: StorageType;
  volumeId?: string;
  path?: string;
  expanded?: boolean;
  loading?: boolean;
  children?: StorageNode[];
};

@Component({
  selector: "sidebar",
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  templateUrl: "./sidebar.component.html",
  styleUrls: ["./sidebar.component.css"]
})
export class SidebarComponent {
  sidebarOpen = this.layout.sidebarOpen;
  isAdmin = computed(() => this.auth.hasAdminRole());
  isMobile = typeof window !== "undefined" && window.matchMedia("(max-width: 900px)").matches;

  homeItem: NavItem = { labelKey: "sidebar.home", path: "/accueil", icon: "home" };

  storageRoots: StorageNode[] = [
    { id: "nas", label: "", labelKey: "sidebar.storage.nas", type: "root", storageType: "nas", expanded: false, children: [] },
    { id: "ftp", label: "", labelKey: "sidebar.storage.ftp", type: "root", storageType: "ftp", expanded: false, children: [] },
    { id: "local", label: "", labelKey: "sidebar.storage.local", type: "root", storageType: "local", expanded: false, children: [] }
  ];
  storageVolumes: StorageVolumeDto[] = [];
  storageLoading = false;
  storageError = "";

  sections: NavSection[] = [
    {
      titleKey: "sidebar.section.cloud",
      items: [
        { labelKey: "sidebar.item.drive", path: "/drive", icon: "folder", featureKey: "drive" },
        { labelKey: "sidebar.item.trash", path: "/drive", icon: "delete", queryParams: { trash: "1" }, featureKey: "drive" },
        { labelKey: "sidebar.item.files", path: "/files", icon: "folder_open", featureKey: "files" },
        { labelKey: "sidebar.item.photos", path: "/photos", icon: "image", featureKey: "photos" },
        { labelKey: "sidebar.item.media", path: "/media", icon: "perm_media", featureKey: "media" },
        { labelKey: "sidebar.item.albums", path: "/albums", icon: "photo_library", featureKey: "albums" },
        { labelKey: "sidebar.item.shares", path: "/shared", icon: "share", featureKey: "shares" }
      ]
    },
    {
      titleKey: "sidebar.section.storage",
      type: "storage"
    },
    {
      titleKey: "sidebar.section.infrastructure",
      items: [{ labelKey: "sidebar.item.monitoring", path: "/monitoring", icon: "dns", featureKey: "monitoring" }]
    },
    {
      titleKey: "sidebar.section.productivity",
      items: [
        { labelKey: "sidebar.item.contacts", path: "/contacts", icon: "contacts", featureKey: "contacts" },
        { labelKey: "sidebar.item.calendar", path: "/calendar", icon: "calendar_month", featureKey: "calendar" },
        { labelKey: "sidebar.item.weather", path: "/weather", icon: "partly_cloudy_day", featureKey: "weather" },
        {
          labelKey: "sidebar.item.passwordManager",
          path: "/password-manager",
          icon: "password",
          requiresPasswordManager: true,
          featureKey: "passwordManager"
        },
        {
          labelKey: "sidebar.item.passwordVault",
          path: "/password-vault",
          icon: "key",
          requiresPasswordManager: true,
          featureKey: "passwordManager"
        },
        { labelKey: "sidebar.item.notes", path: "/notes", icon: "sticky_note_2", featureKey: "notes" },
        { labelKey: "sidebar.item.mail", path: "/mail", icon: "mail", featureKey: "mail" }
      ]
    },
    {
      titleKey: "sidebar.section.profile",
      items: [
        { labelKey: "sidebar.item.account", path: "/user", icon: "account_circle" },
        { labelKey: "sidebar.item.settings", path: "/settings", icon: "settings" },
        { labelKey: "sidebar.item.contactPublic", path: "/contact", icon: "alternate_email" },
        { labelKey: "sidebar.item.about", path: "/about", icon: "info" },
        { labelKey: "sidebar.item.cv", path: "/cv", icon: "person", featureKey: "cv" },
        { labelKey: "sidebar.item.cvPublic", path: "/public/cv", icon: "public", featureKey: "cv" }
      ]
    },
    {
      titleKey: "sidebar.section.help",
      items: [{ labelKey: "sidebar.item.help", path: "/help", icon: "help" }]
    },
    {
      titleKey: "sidebar.section.admin",
      items: [
        { labelKey: "sidebar.item.admin", path: "/admin", icon: "security", adminOnly: true },
        { labelKey: "sidebar.item.cvImport", path: "/admin/cv-import", icon: "upload_file", adminOnly: true },
        {
          labelKey: "sidebar.item.storageRedundancy",
          path: "/admin/storage-redundancy",
          icon: "hard_drive_2",
          adminOnly: true
        },
        { labelKey: "sidebar.item.makeLogs", path: "/admin/make-logs", icon: "list_alt", adminOnly: true },
        { labelKey: "sidebar.item.errorLogs", path: "/admin/error-logs", icon: "error", adminOnly: true }
      ]
    }
  ];

  constructor(
    private auth: AuthService,
    private layout: LayoutService,
    public i18n: I18nService,
    private api: ApiService,
    private cfg: AppConfigService
  ) {
    if (!this.cfg.ftpEnabled) {
      this.storageRoots = this.storageRoots.filter((item) => item.storageType !== "ftp");
    }
  }

  closeSidebar() {
    if (this.isMobile) {
      this.layout.closeSidebar();
    }
  }

  shouldShow(item: NavItem) {
    if (item.adminOnly && !this.isAdmin()) return false;
    if (item.featureKey && !this.auth.hasFeature(item.featureKey)) return false;
    if (item.requiresPasswordManager && !this.cfg.passwordManagerEnabled) return false;
    return true;
  }

  shouldShowStorageSection(): boolean {
    return this.auth.hasFeature("storage");
  }

  shouldShowSection(section: NavSection): boolean {
    if (section.type === "storage") {
      return this.shouldShowStorageSection();
    }
    if (!section.items?.length) {
      return true;
    }
    return section.items.some((item) => this.shouldShow(item));
  }

  toggleStorageRoot(root: StorageNode) {
    root.expanded = !root.expanded;
    if (root.expanded) {
      this.ensureStorageVolumesLoaded(root);
    }
  }

  toggleStorageNode(node: StorageNode) {
    node.expanded = !node.expanded;
    if (node.expanded) {
      this.ensureStorageChildrenLoaded(node);
    }
  }

  storageLink(node: StorageNode) {
    if (node.type === "root") {
      return ["/storage", node.storageType];
    }
    return ["/storage", node.storageType, node.volumeId];
  }

  storageQueryParams(node: StorageNode) {
    if (node.type === "folder" && node.path) {
      return { path: node.path };
    }
    return {};
  }

  storageIcon(node: StorageNode) {
    if (node.type === "folder") return "folder";
    if (node.type === "volume") return "hard_drive";
    if (node.storageType === "ftp") return "cloud_download";
    if (node.storageType === "local") return "computer";
    return "storage";
  }

  private ensureStorageVolumesLoaded(root: StorageNode) {
    if (this.storageVolumes.length) {
      this.attachVolumesToRoot(root);
      return;
    }
    if (this.storageLoading) return;
    this.storageLoading = true;
    this.storageError = "";
    this.api.listStorageVolumes().subscribe({
      next: (resp) => {
        this.storageVolumes = resp.items || [];
        this.storageRoots.forEach((item) => this.attachVolumesToRoot(item));
        this.storageLoading = false;
      },
      error: () => {
        this.storageLoading = false;
        this.storageError = this.i18n.t("errors.storage.loadFailed");
      }
    });
  }

  private attachVolumesToRoot(root: StorageNode) {
    if (root.children && root.children.length) return;
    const volumes = this.storageVolumes.filter((volume) => volume.storageType === root.storageType);
    root.children = volumes.map((volume) => ({
      id: volume.id,
      label: volume.label,
      type: "volume",
      storageType: root.storageType,
      volumeId: volume.id,
      path: "",
      expanded: false,
      children: []
    }));
  }

  private ensureStorageChildrenLoaded(node: StorageNode) {
    if (!node.volumeId) return;
    if (node.children && node.children.length) return;
    if (node.loading) return;
    node.loading = true;
    this.api.listStorageEntries(node.volumeId, node.path || "").subscribe({
      next: (resp) => {
        const folders = (resp.items || []).filter((item) => item.type === "folder");
        node.children = folders.map((item) => this.toStorageNode(node, item));
        node.loading = false;
      },
      error: () => {
        node.loading = false;
      }
    });
  }

  private toStorageNode(parent: StorageNode, entry: StorageEntryDto): StorageNode {
    return {
      id: entry.path,
      label: entry.name,
      type: "folder",
      storageType: parent.storageType,
      volumeId: parent.volumeId,
      path: entry.path,
      expanded: false,
      children: []
    };
  }
}
