/// <reference types="jasmine" />
import { of, throwError } from "rxjs";
import { DriveTreeComponent } from "./drive-tree.component";
import { ApiService } from "../../../core/api/api.service";
import { SnackbarService } from "../../../core/ui/snackbar.service";
import { DialogService } from "../../../core/ui/dialog.service";
import { I18nService } from "../../../core/utils/i18n.service";

describe("DriveTreeComponent", () => {
  let api: jasmine.SpyObj<ApiService>;
  let snack: jasmine.SpyObj<SnackbarService>;
  let dialog: jasmine.SpyObj<DialogService>;
  let i18n: jasmine.SpyObj<I18nService>;

  const createComponent = () => new DriveTreeComponent(api, snack, dialog, i18n);

  beforeEach(() => {
    localStorage.clear();
    api = jasmine.createSpyObj<ApiService>("ApiService", [
      "listFolders",
      "listDriveVolumes",
      "createFolder",
      "uploadFile",
      "updateFolder",
      "deleteFile"
    ]);
    snack = jasmine.createSpyObj<SnackbarService>("SnackbarService", ["show"]);
    dialog = jasmine.createSpyObj<DialogService>("DialogService", ["prompt", "confirm"]);
    i18n = jasmine.createSpyObj<I18nService>("I18nService", ["t"]);
    i18n.t.and.callFake((key: string) => key);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it("loads root folders and drive volumes on init", () => {
    api.listFolders.and.returnValue(
      of({ items: [{ id: "root-a", name: "Docs", parentId: null }] }) as unknown as ReturnType<ApiService["listFolders"]>
    );
    api.listDriveVolumes.and.returnValue(
      of({ items: [{ id: "vol-1", label: "Main", isDefault: true }] }) as unknown as ReturnType<
        ApiService["listDriveVolumes"]
      >
    );

    const component = createComponent();
    component.ngOnInit();

    expect(api.listFolders).toHaveBeenCalledWith({ parentId: undefined });
    expect(api.listDriveVolumes).toHaveBeenCalled();
    expect(component.nodes.length).toBe(1);
    expect(component.nodes[0].name).toBe("Docs");
    expect(component.selectedVolumeId).toBe("vol-1");
  });

  it("opens nodes lazily and loads children only once", () => {
    const component = createComponent();
    const node = component.toNode({ id: "folder-1", name: "Docs", parentId: null } as never);
    api.listFolders.and.returnValue(
      of({ items: [{ id: "child-1", name: "Child", parentId: "folder-1" }] }) as unknown as ReturnType<
        ApiService["listFolders"]
      >
    );

    component.openNode(node);
    expect(node.expanded).toBeTrue();
    expect(component.activeId).toBe("folder-1");
    expect(api.listFolders).toHaveBeenCalledWith({ parentId: "folder-1" });
    expect(node.children?.[0].id).toBe("child-1");

    api.listFolders.calls.reset();
    component.openNode(node);
    expect(api.listFolders).not.toHaveBeenCalled();
  });

  it("toggles root and document menu state", () => {
    const component = createComponent();
    const event = jasmine.createSpyObj<MouseEvent>("MouseEvent", ["stopPropagation"]);

    component.openMenu("node-1");
    expect(component.menuOpenId).toBe("node-1");
    component.openMenu("node-1");
    expect(component.menuOpenId).toBeNull();

    component.menuOpenId = "node-2";
    component.onDocumentClick();
    expect(component.menuOpenId).toBeNull();

    component.toggleRoot(event);
    expect(event.stopPropagation).toHaveBeenCalled();
    expect(component.rootExpanded).toBeFalse();
  });

  it("creates folders, uploads files, renames and deletes with refresh behavior", async () => {
    const component = createComponent();
    spyOn(component, "refreshParent");
    const clickSpy = jasmine.createSpy("click");
    component.fileInput = { nativeElement: { click: clickSpy } } as never;

    dialog.prompt.and.resolveTo("Invoices");
    api.createFolder.and.returnValue(of({ id: "created", name: "Invoices" }) as unknown as ReturnType<ApiService["createFolder"]>);
    await component.createFolder("parent-1");
    expect(api.createFolder).toHaveBeenCalledWith({ name: "Invoices", parentId: "parent-1" });
    expect(component.refreshParent).toHaveBeenCalledWith("parent-1");

    component.createFile("parent-2");
    expect(component.uploadTargetId).toBe("parent-2");
    expect(clickSpy).toHaveBeenCalled();

    const file = new File(["hello"], "hello.txt", { type: "text/plain" });
    api.uploadFile.and.returnValue(of({ type: 4 } as never) as unknown as ReturnType<ApiService["uploadFile"]>);
    component.onFilePicked({ target: { files: [file], value: "x" } } as never);
    expect(api.uploadFile).toHaveBeenCalledWith("parent-2", file, null);
    expect(snack.show).toHaveBeenCalledWith("drive.status.uploadDone", "success");

    const node = component.toNode({ id: "folder-1", name: "Docs", parentId: "parent-1" } as never);
    dialog.prompt.and.resolveTo("Docs 2");
    api.updateFolder.and.returnValue(
      of({ id: "folder-1", name: "Docs 2" }) as unknown as ReturnType<ApiService["updateFolder"]>
    );
    await component.renameFolder(node);
    expect(node.name).toBe("Docs 2");

    dialog.confirm.and.resolveTo(true);
    api.deleteFile.and.returnValue(of(void 0) as unknown as ReturnType<ApiService["deleteFile"]>);
    await component.deleteFolder(node);
    expect(api.deleteFile).toHaveBeenCalledWith("folder-1");
    expect(component.refreshParent).toHaveBeenCalledWith("parent-1");
  });

  it("handles load and mutation failures gracefully", async () => {
    const component = createComponent();
    const node = component.toNode({ id: "folder-1", name: "Docs", parentId: null } as never);

    api.listFolders.and.returnValue(throwError(() => new Error("boom")) as unknown as ReturnType<ApiService["listFolders"]>);
    component.loadRoot();
    expect(component.nodes).toEqual([]);

    api.listFolders.and.returnValue(throwError(() => new Error("boom")) as unknown as ReturnType<ApiService["listFolders"]>);
    component.loadChildren(node);
    expect(node.loaded).toBeTrue();
    expect(node.loading).toBeFalse();

    dialog.prompt.and.resolveTo("Renamed");
    api.updateFolder.and.returnValue(throwError(() => new Error("boom")) as unknown as ReturnType<ApiService["updateFolder"]>);
    await component.renameFolder(node);
    expect(snack.show).toHaveBeenCalledWith("drive.error.renameFailed", "error");

    dialog.confirm.and.resolveTo(true);
    api.deleteFile.and.returnValue(throwError(() => new Error("boom")) as unknown as ReturnType<ApiService["deleteFile"]>);
    await component.deleteFolder(node);
    expect(snack.show).toHaveBeenCalledWith("drive.error.deleteFailed", "error");
  });

  it("refreshes parents recursively and persists volume selection", () => {
    const component = createComponent();
    component.nodes = [
      {
        id: "parent-1",
        name: "Docs",
        expanded: false,
        loaded: true,
        children: [{ id: "child-1", name: "Child", parentId: "parent-1", children: [] }]
      }
    ] as never;
    spyOn(component, "loadRoot");
    spyOn(component, "loadChildren");

    component.refreshParent(null);
    expect(component.loadRoot).toHaveBeenCalled();

    component.refreshParent("parent-1");
    expect(component.loadChildren).toHaveBeenCalled();
    expect(component.nodes[0].expanded).toBeTrue();
    expect(component.nodes[0].loaded).toBeFalse();

    component.volumes = [{ id: "vol-1" }, { id: "vol-2" }] as never;
    component.selectedVolumeId = "vol-1";
    component.onVolumeChange({ target: { value: "vol-2" } } as never);
    expect(component.selectedVolumeId).toBe("vol-2");
    expect(localStorage.getItem("driveVolume")).toBe("vol-2");

    localStorage.setItem("driveVolume", "vol-1");
    component.selectedVolumeId = null;
    (component as unknown as { restoreVolumeSelection: () => void }).restoreVolumeSelection();
    expect(component.selectedVolumeId as string | null).toBe("vol-1");
  });

  it("covers tree action guards and cancel flows", async () => {
    const component = createComponent();
    const event = jasmine.createSpyObj<MouseEvent>("MouseEvent", ["stopPropagation"]);
    const parent = component.toNode({ id: "parent", name: "Parent", parentId: null } as never);
    const child = component.toNode({ id: "child", name: "Child", parentId: "parent" } as never);
    parent.children = [child];
    component.nodes = [parent] as never;
    spyOn(component, "loadChildren").and.stub();
    spyOn(component, "loadRoot").and.stub();

    component.select(child);
    expect(component.activeId).toBe("child");
    component.selectRoot();
    expect(component.activeId).toBeNull();

    component.toggle(parent, event);
    expect(event.stopPropagation).toHaveBeenCalled();
    expect(parent.expanded).toBeTrue();
    expect(component.loadChildren).toHaveBeenCalledWith(parent);
    component.toggle(parent, event);
    expect(parent.expanded).toBeFalse();

    component.menuOpenId = "open";
    component.onEscape();
    expect(component.menuOpenId).toBeNull();
    component.menuOpenId = "open";
    component.closeMenus();
    expect(component.menuOpenId).toBeNull();

    dialog.prompt.and.resolveTo("");
    await component.createFolder("parent");
    expect(api.createFolder).not.toHaveBeenCalled();

    dialog.prompt.and.resolveTo("Root folder");
    api.createFolder.and.returnValue(throwError(() => new Error("create failed")) as unknown as ReturnType<ApiService["createFolder"]>);
    await component.createFolder(null);
    expect(api.createFolder).toHaveBeenCalledWith({ name: "Root folder", parentId: undefined });
    expect(snack.show).toHaveBeenCalledWith("drive.error.createFolderFailed", "error");

    component.createFile("upload-parent");
    expect(component.uploadTargetId).toBe("upload-parent");
    component.onFilePicked({ target: {} } as never);
    expect(api.uploadFile).not.toHaveBeenCalled();

    const input = { files: [new File(["x"], "bad.txt", { type: "text/plain" })], value: "set" };
    api.uploadFile.and.returnValue(throwError(() => new Error("upload failed")) as unknown as ReturnType<ApiService["uploadFile"]>);
    component.onFilePicked({ target: input } as never);
    expect(snack.show).toHaveBeenCalledWith("drive.error.uploadFailed", "error");
    expect(input.value).toBe("");

    dialog.prompt.and.resolveTo(child.name);
    await component.renameFolder(child);
    expect(api.updateFolder).not.toHaveBeenCalled();

    dialog.confirm.and.resolveTo(false);
    await component.deleteFolder(child);
    expect(api.deleteFile).not.toHaveBeenCalled();

    dialog.confirm.and.resolveTo(true);
    api.deleteFile.and.returnValue(of(void 0) as unknown as ReturnType<ApiService["deleteFile"]>);
    await component.deleteFolder(parent);
    expect(component.loadRoot).toHaveBeenCalled();

    component.refreshParent("missing");
    expect(component.loadChildren).toHaveBeenCalledTimes(1);

    expect(component.displayName()).toBe("");
  });

  it("covers empty folder and volume response fallbacks", () => {
    const component = createComponent();
    const node = component.toNode({ id: "folder", name: "Folder", parentId: null } as never);
    const internals = component as unknown as {
      loadVolumes: () => void;
      restoreVolumeSelection: () => void;
      findNode: (id: string, nodes: typeof component.nodes) => unknown;
    };

    api.listFolders.and.returnValue(of({} as unknown as { items: never[] }) as unknown as ReturnType<ApiService["listFolders"]>);
    component.loadRoot();
    expect(component.nodes).toEqual([]);
    component.loadChildren(node);
    expect(node.children).toEqual([]);
    expect(node.loaded).toBeTrue();
    expect(node.loading).toBeFalse();

    component.nodes = [{ id: "top", name: "Top", children: [{ id: "deep", name: "Deep", children: [] }] }] as never;
    expect(internals.findNode("deep", component.nodes)).toEqual(component.nodes[0].children?.[0]);
    expect(internals.findNode("absent", component.nodes)).toBeNull();

    api.listDriveVolumes.and.returnValue(of({ items: [{ id: "first", label: "First", isDefault: false }] }) as unknown as ReturnType<
      ApiService["listDriveVolumes"]
    >);
    internals.loadVolumes();
    expect(component.selectedVolumeId).toBe("first");

    api.listDriveVolumes.and.returnValue(of({} as unknown as { items: never[] }) as unknown as ReturnType<ApiService["listDriveVolumes"]>);
    internals.loadVolumes();
    expect(component.volumes).toEqual([]);
    expect(component.selectedVolumeId).toBeNull();

    component.volumes = [];
    component.selectedVolumeId = "kept";
    internals.restoreVolumeSelection();
    expect(component.selectedVolumeId).toBe("kept");

    component.onVolumeChange({ target: null } as never);
    expect(component.selectedVolumeId).toBeNull();
    expect(localStorage.getItem("driveVolume")).toBeNull();

    api.listDriveVolumes.and.returnValue(throwError(() => new Error("volumes failed")) as unknown as ReturnType<ApiService["listDriveVolumes"]>);
    component.selectedVolumeId = "before-error";
    internals.loadVolumes();
    expect(component.volumes).toEqual([]);
    expect(component.selectedVolumeId).toBeNull();
  });
});
