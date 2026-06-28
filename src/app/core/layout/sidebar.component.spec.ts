import { signal } from "@angular/core";
import { of, throwError } from "rxjs";
import { ApiService, StorageEntryDto, StorageVolumeDto } from "../api/api.service";
import { AuthService, UserFeatureKey } from "../auth/auth.service";
import { AppConfigService } from "../config/app-config.service";
import { I18nService } from "../utils/i18n.service";
import { LayoutService } from "./layout.service";
import { SidebarComponent } from "./sidebar.component";

type NavItemLike = Parameters<SidebarComponent["shouldShow"]>[0];
type NavGroupLike = Parameters<SidebarComponent["shouldShowGroup"]>[0];
type NavSectionLike = Parameters<SidebarComponent["shouldShowSection"]>[0];
type StorageNodeLike = Parameters<SidebarComponent["storageLink"]>[0];

describe("SidebarComponent", () => {
  let component: SidebarComponent;
  let auth: jasmine.SpyObj<AuthService>;
  let layout: LayoutService & { closeSidebar: jasmine.Spy };
  let api: jasmine.SpyObj<ApiService>;
  let i18n: jasmine.SpyObj<I18nService>;
  let cfg: AppConfigService;

  const volumes: StorageVolumeDto[] = [
    { id: "nas-1", label: "NAS", isDefault: true, storageType: "nas" },
    { id: "ftp-1", label: "FTP", isDefault: false, storageType: "ftp" },
    { id: "local-1", label: "Local", isDefault: false, storageType: "local" }
  ];

  const entries: StorageEntryDto[] = [
    { name: "Documents", path: "/Documents", type: "folder" },
    { name: "photo.jpg", path: "/photo.jpg", type: "file" },
    { name: "Nested", path: "/Documents/Nested", type: "folder" }
  ];

  const createComponent = (config: Partial<{ ftpEnabled: boolean; passwordManagerEnabled: boolean }> = {}) => {
    cfg = {
      ftpEnabled: config.ftpEnabled ?? true,
      passwordManagerEnabled: config.passwordManagerEnabled ?? true
    } as AppConfigService;
    component = new SidebarComponent(auth, layout, i18n, api, cfg);
    return component;
  };

  beforeEach(() => {
    auth = jasmine.createSpyObj<AuthService>("AuthService", ["hasAdminRole", "hasFeature"]);
    auth.hasAdminRole.and.returnValue(false);
    auth.hasFeature.and.returnValue(true);
    layout = {
      sidebarOpen: signal(true),
      closeSidebar: jasmine.createSpy("closeSidebar")
    } as unknown as LayoutService & { closeSidebar: jasmine.Spy };
    api = jasmine.createSpyObj<ApiService>("ApiService", ["listStorageVolumes", "listStorageEntries"]);
    api.listStorageVolumes.and.returnValue(of({ items: volumes }));
    api.listStorageEntries.and.returnValue(of({ diskId: "nas-1", path: "", items: entries }));
    i18n = jasmine.createSpyObj<I18nService>("I18nService", ["t"]);
    i18n.t.and.callFake((key: string) => key);
  });

  it("initializes group state and removes ftp storage when disabled", () => {
    createComponent({ ftpEnabled: false });

    expect(component.storageRoots.map((root) => root.storageType)).toEqual(["nas", "local"]);
    expect(component.isGroupExpanded({ id: "cloud-files", labelKey: "", items: [] })).toBeTrue();
    expect(component.isGroupExpanded({ id: "cloud-media", labelKey: "", items: [] })).toBeFalse();
    expect(component.isGroupExpanded({ id: "unknown", labelKey: "", expandedByDefault: true, items: [] })).toBeTrue();
  });

  it("closes the sidebar only on mobile", () => {
    createComponent();

    component.isMobile = false;
    component.closeSidebar();
    component.isMobile = true;
    component.closeSidebar();

    expect(layout.closeSidebar).toHaveBeenCalledTimes(1);
  });

  it("filters nav items by admin role, feature flags and password manager config", () => {
    createComponent({ passwordManagerEnabled: false });
    const adminItem = { labelKey: "admin", path: "/admin", adminOnly: true } as NavItemLike;
    const featureItem = { labelKey: "photos", path: "/photos", featureKey: "photos" as UserFeatureKey } as NavItemLike;
    const passwordItem = {
      labelKey: "vault",
      path: "/password-vault",
      featureKey: "passwordManager" as UserFeatureKey,
      requiresPasswordManager: true
    } as NavItemLike;

    auth.hasAdminRole.and.returnValue(false);
    expect(component.shouldShow(adminItem)).toBeFalse();

    auth.hasAdminRole.and.returnValue(true);
    createComponent({ passwordManagerEnabled: false });
    expect(component.shouldShow(adminItem)).toBeTrue();

    auth.hasFeature.and.callFake((feature) => feature !== "photos");
    expect(component.shouldShow(featureItem)).toBeFalse();

    auth.hasFeature.and.returnValue(true);
    expect(component.shouldShow(passwordItem)).toBeFalse();
    expect(component.shouldShow({ labelKey: "home", path: "/accueil" })).toBeTrue();
  });

  it("evaluates sections and groups from visible children", () => {
    createComponent();
    const storageSection = { titleKey: "storage", type: "storage" } as NavSectionLike;
    const emptySection = { titleKey: "empty" } as NavSectionLike;
    const hiddenGroup = {
      id: "hidden",
      labelKey: "hidden",
      items: [{ labelKey: "photos", path: "/photos", featureKey: "photos" as UserFeatureKey }]
    } as NavGroupLike;
    const groupedSection = { titleKey: "grouped", groups: [hiddenGroup] } as NavSectionLike;
    const itemSection = { titleKey: "items", items: [{ labelKey: "home", path: "/accueil" }] } as NavSectionLike;

    auth.hasFeature.and.callFake((feature) => feature !== "storage" && feature !== "photos");
    expect(component.shouldShowStorageSection()).toBeFalse();
    expect(component.shouldShowSection(storageSection)).toBeFalse();
    expect(component.shouldShowGroup(hiddenGroup)).toBeFalse();
    expect(component.shouldShowSection(groupedSection)).toBeFalse();
    expect(component.shouldShowSection(emptySection)).toBeTrue();
    expect(component.shouldShowSection(itemSection)).toBeTrue();
  });

  it("toggles groups and builds storage links, query params and icons", () => {
    createComponent();
    const group = { id: "cloud-media", labelKey: "media", items: [] } as NavGroupLike;
    const root = { id: "nas", label: "", type: "root", storageType: "nas" } as StorageNodeLike;
    const volume = { id: "nas-1", label: "NAS", type: "volume", storageType: "nas", volumeId: "nas-1" } as StorageNodeLike;
    const folder = {
      id: "/Documents",
      label: "Documents",
      type: "folder",
      storageType: "nas",
      volumeId: "nas-1",
      path: "/Documents"
    } as StorageNodeLike;

    component.toggleGroup(group);

    expect(component.isGroupExpanded(group)).toBeTrue();
    expect(component.storageLink(root)).toEqual(["/storage", "nas"]);
    expect(component.storageLink(volume)).toEqual(["/storage", "nas", "nas-1"]);
    expect(component.storageQueryParams(folder)).toEqual({ path: "/Documents" });
    expect(component.storageQueryParams(volume)).toEqual({});
    expect(component.storageIcon(folder)).toBe("folder");
    expect(component.storageIcon(volume)).toBe("hard_drive");
    expect(component.storageIcon({ ...root, storageType: "ftp" })).toBe("cloud_download");
    expect(component.storageIcon({ ...root, storageType: "local" })).toBe("computer");
    expect(component.storageIcon(root)).toBe("storage");
  });

  it("loads storage volumes once and attaches them to matching roots", () => {
    createComponent();
    const nasRoot = component.storageRoots.find((root) => root.storageType === "nas")!;
    const ftpRoot = component.storageRoots.find((root) => root.storageType === "ftp")!;

    component.toggleStorageRoot(nasRoot);
    component.toggleStorageRoot(ftpRoot);

    expect(api.listStorageVolumes).toHaveBeenCalledTimes(1);
    expect(component.storageLoading).toBeFalse();
    expect(nasRoot.children?.map((child) => child.id)).toEqual(["nas-1"]);
    expect(ftpRoot.children?.map((child) => child.id)).toEqual(["ftp-1"]);
  });

  it("reports storage volume loading errors and avoids duplicate in-flight loads", () => {
    api.listStorageVolumes.and.returnValue(throwError(() => new Error("offline")));
    createComponent();
    const root = component.storageRoots[0];

    component.toggleStorageRoot(root);
    component.storageLoading = true;
    component.toggleStorageRoot(root);
    component.toggleStorageRoot(root);

    expect(component.storageLoading).toBeTrue();
    expect(component.storageError).toBe("errors.storage.loadFailed");
    expect(api.listStorageVolumes).toHaveBeenCalledTimes(1);
  });

  it("loads folder children and ignores files", () => {
    createComponent();
    const node = {
      id: "nas-1",
      label: "NAS",
      type: "volume",
      storageType: "nas",
      volumeId: "nas-1",
      path: "",
      expanded: false,
      children: []
    } as StorageNodeLike;

    component.toggleStorageNode(node);

    expect(api.listStorageEntries).toHaveBeenCalledWith("nas-1", "");
    expect(node.loading).toBeFalse();
    expect(node.children?.map((child) => child.label)).toEqual(["Documents", "Nested"]);
    expect(node.children?.[0]).toEqual({
      id: "/Documents",
      label: "Documents",
      type: "folder",
      storageType: "nas",
      volumeId: "nas-1",
      path: "/Documents",
      expanded: false,
      children: []
    } as StorageNodeLike);
  });

  it("skips folder child loading when impossible, loaded or already loading", () => {
    createComponent();
    const withoutVolume = { id: "folder", label: "Folder", type: "folder", storageType: "nas" } as StorageNodeLike;
    const withChildren = {
      id: "folder",
      label: "Folder",
      type: "folder",
      storageType: "nas",
      volumeId: "nas-1",
      children: [{ id: "child", label: "Child", type: "folder", storageType: "nas" }]
    } as StorageNodeLike;
    const loading = {
      id: "folder",
      label: "Folder",
      type: "folder",
      storageType: "nas",
      volumeId: "nas-1",
      loading: true
    } as StorageNodeLike;

    component.toggleStorageNode(withoutVolume);
    component.toggleStorageNode(withChildren);
    component.toggleStorageNode(loading);

    expect(api.listStorageEntries).not.toHaveBeenCalled();
  });

  it("clears folder loading on entry load errors", () => {
    api.listStorageEntries.and.returnValue(throwError(() => new Error("offline")));
    createComponent();
    const node = {
      id: "nas-1",
      label: "NAS",
      type: "volume",
      storageType: "nas",
      volumeId: "nas-1",
      path: "/",
      children: []
    } as StorageNodeLike;

    component.toggleStorageNode(node);

    expect(node.loading).toBeFalse();
    expect(node.children).toEqual([]);
  });
});
