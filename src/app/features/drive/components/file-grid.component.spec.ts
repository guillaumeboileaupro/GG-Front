/// <reference types="jasmine" />
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FileGridComponent } from "./file-grid.component";
import { I18nService } from "../../../core/utils/i18n.service";

class MockI18nService {
  t(key: string) {
    return key;
  }
}

describe("FileGridComponent", () => {
  let fixture: ComponentFixture<FileGridComponent>;
  let component: FileGridComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FileGridComponent],
      providers: [{ provide: I18nService, useClass: MockI18nService }]
    }).compileComponents();

    fixture = TestBed.createComponent(FileGridComponent);
    component = fixture.componentInstance;
  });

  it("formats names, sizes and dates for display", () => {
    expect(component.displayName("report.txt")).toContain("report");
    expect(component.displayName(undefined)).toBe("");
    expect(component.formatSize(0)).toBe("-");
    expect(component.formatSize(512)).toBe("512 B");
    expect(component.formatSize(2048)).toBe("2.0 KB");
    expect(component.formatSize(3 * 1024 * 1024)).toBe("3.0 MB");
    expect(component.formatSize(4 * 1024 * 1024 * 1024)).toBe("4.0 GB");
    expect(component.formatDate(null)).toBe("-");
    expect(component.formatDate("2024-01-01T10:00:00Z")).not.toBe("-");
  });

  it("detects images, icons, types and volumes", () => {
    expect(component.isImage({ id: "1", name: "", isFolder: false, type: "image/png" } as any)).toBeTrue();
    expect(component.isImage({ id: "1", name: "photo.CR3", isFolder: false, type: "" } as any)).toBeTrue();
    expect(component.isImage({ id: "1", name: undefined, isFolder: false, type: "" } as any)).toBeFalse();
    expect(component.fileIcon({ id: "1", name: "docs", isFolder: true } as any)).toBe("folder");
    expect(component.fileIcon({ id: "1", name: "photo.png", isFolder: false, type: "image/png" } as any)).toBe("image");
    expect(component.fileIcon({ id: "1", name: "movie.mp4", isFolder: false, type: "video/mp4" } as any)).toBe("movie");
    expect(component.fileIcon({ id: "1", name: "song.mp3", isFolder: false, type: "audio/mpeg" } as any)).toBe("audio_file");
    expect(component.fileIcon({ id: "1", name: "report.pdf", isFolder: false, type: "" } as any)).toBe("picture_as_pdf");
    expect(component.fileIcon({ id: "1", name: "archive.zip", isFolder: false, type: "" } as any)).toBe("folder_zip");
    expect(component.fileIcon({ id: "1", name: undefined, isFolder: false, type: "" } as any)).toBe("description");
    expect(component.fileType({ id: "1", name: "report.pdf", isFolder: false, type: "application/pdf" } as any)).toBe("PDF");
    expect(component.fileType({ id: "1", name: "README", isFolder: false, type: "text/plain" } as any)).toBe("text/plain");
    expect(component.fileType({ id: "1", name: undefined, isFolder: false, type: "" } as any)).toBe("Fichier");
    expect(component.volumeLabel({ id: "1", name: "report.pdf", isFolder: false, volumeLabel: "NAS" } as any)).toBe("NAS");
    expect(component.volumeLabel({ id: "1", name: "report.pdf", isFolder: false, volumeId: "local" } as any)).toBe("local");
    expect(component.volumeLabel({ id: "1", name: "report.pdf", isFolder: false } as any)).toBe("");
    expect(component.volumeLabel({ id: "1", name: "docs", isFolder: true } as any)).toBe("");
  });

  it("tracks selected state and emits drag events for files only", () => {
    const file = { id: "1", name: "report.txt", isFolder: false } as any;
    const folder = { id: "2", name: "docs", isFolder: true } as any;
    const dragStartSpy = spyOn(component.dragStart, "emit");
    const dragEndSpy = spyOn(component.dragEnd, "emit");

    component.selectedIds = new Set(["1"]);
    expect(component.isSelected(file)).toBeTrue();
    expect(component.isSelected(folder)).toBeFalse();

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

  it("renders file tiles and emits tile actions", () => {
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

    const tiles = fixture.nativeElement.querySelectorAll(".tile");
    expect(tiles.length).toBe(2);
    expect(tiles[0].classList).toContain("selected");
    expect(tiles[1].classList).toContain("highlight");
    expect(fixture.nativeElement.textContent).toContain("photo");
    expect(fixture.nativeElement.textContent).toContain("NAS");

    tiles[0].dispatchEvent(new MouseEvent("click", { bubbles: true }));
    tiles[0].dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(toggleSpy).toHaveBeenCalledWith(file);
    expect(openSpy).toHaveBeenCalledWith(file);

    const menuButton = fixture.nativeElement.querySelector(".tile-menu-trigger") as HTMLButtonElement;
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
