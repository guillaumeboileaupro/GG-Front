import { CommonModule } from "@angular/common";
import { Component, computed } from "@angular/core";
import { RouterLink, RouterLinkActive } from "@angular/router";
import { AuthService } from "../auth/auth.service";
import { LayoutService } from "./layout.service";
import { I18nService } from "../utils/i18n.service";
import { ApiService, StorageVolumeDto, StorageEntryDto } from "../api/api.service";
import { AppConfigService } from "../config/app-config.service";
import { UserFeatureKey } from "../auth/auth.service";
import { environment } from "../../../environments/environment";

type NavItem = {
  labelKey: string;
  path: string;
  icon?: string;
  adminOnly?: boolean;
  queryParams?: Record<string, string>;
  featureKey?: UserFeatureKey;
  requiresPasswordManager?: boolean;
};
type NavGroup = {
  id: string;
  labelKey: string;
  icon?: string;
  expandedByDefault?: boolean;
  items: NavItem[];
};
type NavSection = { titleKey: string; items?: NavItem[]; groups?: NavGroup[]; type?: "storage" };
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
  readonly appVersion = environment.appVersion;
  readonly appCommit = environment.appCommit;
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
  groupExpanded: Record<string, boolean> = {};

  sections: NavSection[] = [
    {
      titleKey: "sidebar.section.cloud",
      groups: [
        {
          id: "cloud-files",
          labelKey: "sidebar.group.cloudFiles",
          icon: "folder",
          expandedByDefault: true,
          items: [
            { labelKey: "sidebar.item.drive", path: "/drive", icon: "folder", featureKey: "drive" },
            { labelKey: "sidebar.item.trash", path: "/drive", icon: "delete", queryParams: { trash: "1" }, featureKey: "drive" },
            { labelKey: "sidebar.item.files", path: "/files", icon: "folder_open", featureKey: "files" }
          ]
        },
        {
          id: "cloud-media",
          labelKey: "sidebar.group.cloudMedia",
          icon: "perm_media",
          expandedByDefault: false,
          items: [
            { labelKey: "sidebar.item.photos", path: "/photos", icon: "image", featureKey: "photos" },
            { labelKey: "sidebar.item.media", path: "/media", icon: "perm_media", featureKey: "media" },
            { labelKey: "sidebar.item.albums", path: "/albums", icon: "photo_library", featureKey: "albums" },
            { labelKey: "sidebar.item.shares", path: "/shared", icon: "share", featureKey: "shares" }
          ]
        }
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
      groups: [
        {
          id: "prod-people",
          labelKey: "sidebar.group.productivityPeople",
          icon: "contacts",
          expandedByDefault: true,
          items: [
            { labelKey: "sidebar.item.contacts", path: "/contacts", icon: "contacts", featureKey: "contacts" },
            { labelKey: "sidebar.item.contactsTable", path: "/contacts/table", icon: "table_chart", featureKey: "contacts" }
          ]
        },
        {
          id: "prod-comm",
          labelKey: "sidebar.group.productivityPlanning",
          icon: "calendar_month",
          expandedByDefault: false,
          items: [
            { labelKey: "sidebar.item.calendar", path: "/calendar", icon: "calendar_month", featureKey: "calendar" },
            { labelKey: "sidebar.item.weather", path: "/weather", icon: "partly_cloudy_day", featureKey: "weather" },
            { labelKey: "sidebar.item.notes", path: "/notes", icon: "sticky_note_2", featureKey: "notes" },
            { labelKey: "sidebar.item.mail", path: "/mail", icon: "mail", featureKey: "mail" }
          ]
        },
        {
          id: "prod-passwords",
          labelKey: "sidebar.group.productivityPasswords",
          icon: "password",
          expandedByDefault: false,
          items: [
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
            }
          ]
        }
      ]
    },
    {
      titleKey: "sidebar.section.profile",
      groups: [
        {
          id: "profile-account",
          labelKey: "sidebar.group.profileAccount",
          icon: "account_circle",
          expandedByDefault: false,
          items: [
            { labelKey: "sidebar.item.account", path: "/user", icon: "account_circle" },
            { labelKey: "sidebar.item.settings", path: "/settings", icon: "settings" }
          ]
        },
        {
          id: "profile-public",
          labelKey: "sidebar.group.profilePublic",
          icon: "public",
          expandedByDefault: false,
          items: [
            { labelKey: "sidebar.item.contactPublic", path: "/contact", icon: "alternate_email" },
            { labelKey: "sidebar.item.about", path: "/about", icon: "info" },
            { labelKey: "sidebar.item.cv", path: "/cv", icon: "person", featureKey: "cv" },
            { labelKey: "sidebar.item.cvPublic", path: "/public/cv", icon: "public", featureKey: "cv" }
          ]
        }
      ]
    },
    {
      titleKey: "sidebar.section.help",
      items: [{ labelKey: "sidebar.item.help", path: "/help", icon: "help" }]
    },
    {
      titleKey: "sidebar.section.admin",
      groups: [
        {
          id: "admin-main",
          labelKey: "sidebar.group.adminTools",
          icon: "admin_panel_settings",
          expandedByDefault: false,
          items: [
            { labelKey: "sidebar.item.admin", path: "/admin", icon: "security", adminOnly: true },
            { labelKey: "sidebar.item.cvAgent", path: "/admin/cv-agent", icon: "psychology", adminOnly: true },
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
    this.initGroupState();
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
    if (section.groups?.length) {
      return section.groups.some((group) => this.shouldShowGroup(group));
    }
    if (!section.items?.length) {
      return true;
    }
    return section.items.some((item) => this.shouldShow(item));
  }

  shouldShowGroup(group: NavGroup): boolean {
    return group.items.some((item) => this.shouldShow(item));
  }

  isGroupExpanded(group: NavGroup): boolean {
    return this.groupExpanded[group.id] ?? Boolean(group.expandedByDefault);
  }

  toggleGroup(group: NavGroup) {
    this.groupExpanded[group.id] = !this.isGroupExpanded(group);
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

  private initGroupState() {
    const initial: Record<string, boolean> = {};
    for (const section of this.sections) {
      for (const group of section.groups || []) {
        initial[group.id] = Boolean(group.expandedByDefault);
      }
    }
    this.groupExpanded = initial;
  }
}
