/// <reference types="jasmine" />
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FileTableComponent } from "./file-table.component";
import { I18nService } from "../../../core/utils/i18n.service";

class MockI18nService {
  t(key: string) {
    return key;
  }
}

describe("FileTableComponent", () => {
  let fixture: ComponentFixture<FileTableComponent>;
  let component: FileTableComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FileTableComponent],
      providers: [{ provide: I18nService, useClass: MockI18nService }]
    }).compileComponents();

    fixture = TestBed.createComponent(FileTableComponent);
    component = fixture.componentInstance;
  });

  it("formats dates, sizes and file labels", () => {
    expect(component.formatDate(null)).toBe("—");
    expect(component.formatDate("2024-01-01T10:00:00Z")).not.toBe("—");
    expect(component.displayName("report.txt")).toContain("report");
    expect(component.displayName(undefined)).toBe("");
    expect(component.formatSize(0)).toBe("—");
    expect(component.formatSize(undefined)).toBe("—");
    expect(component.formatSize(512)).toBe("512 B");
    expect(component.formatSize(2048)).toBe("2.0 KB");
    expect(component.formatSize(1024 * 1024)).toBe("1.0 MB");
    expect(component.formatSize(3 * 1024 * 1024 * 1024)).toBe("3.0 GB");
    expect(component.fileType({ id: "1", name: "archive.zip", isFolder: false, type: "" } as any)).toBe("ZIP");
    expect(component.fileType({ id: "1", name: "README", isFolder: false, type: "text/plain" } as any)).toBe("text/plain");
    expect(component.fileType({ id: "1", name: undefined, isFolder: false, type: "" } as any)).toBe("Fichier");
    expect(component.volumeLabel({ id: "1", name: "docs", isFolder: true } as any)).toBe("—");
    expect(component.volumeLabel({ id: "1", name: "report.pdf", isFolder: false, volumeLabel: "NAS" } as any)).toBe("NAS");
    expect(component.volumeLabel({ id: "1", name: "report.pdf", isFolder: false, volumeId: "local" } as any)).toBe("local");
    expect(component.volumeLabel({ id: "1", name: "report.pdf", isFolder: false } as any)).toBe("—");
  });

  it("detects images and selected rows", () => {
    const image = { id: "1", name: "photo.heic", isFolder: false, type: "" } as any;
    const typedImage = { id: "2", name: "", isFolder: false, type: "image/png" } as any;
    const documentFile = { id: "3", name: undefined, isFolder: false, type: "" } as any;
    component.selectedIds = new Set(["1"]);

    expect(component.isImage(image)).toBeTrue();
    expect(component.isImage(typedImage)).toBeTrue();
    expect(component.isImage(documentFile)).toBeFalse();
    expect(component.isSelected(image)).toBeTrue();
    expect(component.isSelected(documentFile)).toBeFalse();
  });

  it("emits drag events for non-folder files only", () => {
    const file = { id: "1", name: "report.txt", isFolder: false } as any;
    const folder = { id: "2", name: "docs", isFolder: true } as any;
    const dragStartSpy = spyOn(component.dragStart, "emit");
    const dragEndSpy = spyOn(component.dragEnd, "emit");

    const dataTransfer = {
      setData: jasmine.createSpy("setData"),
      setDragImage: jasmine.createSpy("setDragImage"),
      effectAllowed: ""
    };

    component.onDragStart({ dataTransfer, target: document.createElement("div") } as unknown as DragEvent, file);
    expect(dataTransfer.setData).toHaveBeenCalledWith("text/plain", "1");
    expect(dragStartSpy).toHaveBeenCalledWith(file);

    component.onDragStart({ target: document.createElement("div") } as unknown as DragEvent, file);
    expect(dragStartSpy).toHaveBeenCalledTimes(2);

    component.onDragStart({ dataTransfer } as unknown as DragEvent, folder);
    expect(dragStartSpy).toHaveBeenCalledTimes(2);

    component.onDragEnd();
    expect(dragEndSpy).toHaveBeenCalled();
  });

  it("renders file rows and emits row actions", () => {
    const file = {
      id: "1",
      name: "photo.jpg",
      isFolder: false,
      type: "image/jpeg",
      size: 4096,
      updatedAt: "2024-01-01T10:00:00Z",
      volumeLabel: "NAS"
    } as any;
    const folder = { id: "2", name: "docs", isFolder: true, createdAt: "2024-01-02T10:00:00Z" } as any;
    const toggleSpy = spyOn(component.toggleSelect, "emit");
    const openSpy = spyOn(component.open, "emit");

    component.files = [file, folder];
    component.selectedIds = new Set(["1"]);
    component.highlightId = "2";
    component.showTrash = true;
    fixture.detectChanges();

    const rows = fixture.nativeElement.querySelectorAll(".file-row");
    expect(rows.length).toBe(2);
    expect(rows[0].classList).toContain("selected");
    expect(rows[1].classList).toContain("highlight");
    expect(fixture.nativeElement.textContent).toContain("photo");
    expect(fixture.nativeElement.textContent).toContain("NAS");
    expect(fixture.nativeElement.textContent).toContain("drive.file.folder");

    rows[0].dispatchEvent(new MouseEvent("click", { bubbles: true }));
    rows[0].dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(toggleSpy).toHaveBeenCalledWith(file);
    expect(openSpy).toHaveBeenCalledWith(file);
    toggleSpy.calls.reset();

    const checkbox = fixture.nativeElement.querySelector("input[type='checkbox']") as HTMLInputElement;
    checkbox.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    checkbox.dispatchEvent(new Event("change", { bubbles: true }));
    expect(toggleSpy).toHaveBeenCalledWith(file);

    const menuButton = fixture.nativeElement.querySelector(".row-menu-trigger") as HTMLButtonElement;
    menuButton.click();
    fixture.detectChanges();
    expect(component.openMenu).toBe("1");

    menuButton.click();
    fixture.detectChanges();
    expect(component.openMenu).toBeNull();
  });

  it("renders empty and loading states with empty actions", () => {
    const uploadSpy = spyOn(component.emptyUpload, "emit");
    const createFolderSpy = spyOn(component.emptyCreateFolder, "emit");

    component.files = [];
    component.loading = true;
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector(".loading-state")?.textContent).toContain("common.loading");

    component.loading = false;
    component.showEmptyCta = false;
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain("drive.empty.subtitle");

    component.showEmptyCta = true;
    fixture.detectChanges();
    const buttons = fixture.nativeElement.querySelectorAll(".empty-actions button");
    expect(buttons.length).toBe(2);

    buttons[0].click();
    buttons[1].click();
    expect(uploadSpy).toHaveBeenCalled();
    expect(createFolderSpy).toHaveBeenCalled();
  });
});
