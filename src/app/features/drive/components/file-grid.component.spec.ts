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
    })
      .overrideComponent(FileGridComponent, { set: { template: "" } })
      .compileComponents();

    fixture = TestBed.createComponent(FileGridComponent);
    component = fixture.componentInstance;
  });

  it("formats names, sizes and dates for display", () => {
    expect(component.displayName("report.txt")).toContain("report");
    expect(component.formatSize(512)).toBe("512 B");
    expect(component.formatSize(2048)).toBe("2.0 KB");
    expect(component.formatDate(null)).toBe("-");
  });

  it("detects images, icons, types and volumes", () => {
    expect(component.isImage({ id: "1", name: "photo.CR3", isFolder: false, type: "" } as any)).toBeTrue();
    expect(component.fileIcon({ id: "1", name: "movie.mp4", isFolder: false, type: "video/mp4" } as any)).toBe("movie");
    expect(component.fileType({ id: "1", name: "report.pdf", isFolder: false, type: "application/pdf" } as any)).toBe("PDF");
    expect(component.volumeLabel({ id: "1", name: "report.pdf", isFolder: false, volumeLabel: "NAS" } as any)).toBe("NAS");
    expect(component.volumeLabel({ id: "1", name: "docs", isFolder: true } as any)).toBe("");
  });

  it("tracks selected state and emits drag events for files only", () => {
    const file = { id: "1", name: "report.txt", isFolder: false } as any;
    const folder = { id: "2", name: "docs", isFolder: true } as any;
    const dragStartSpy = spyOn(component.dragStart, "emit");
    const dragEndSpy = spyOn(component.dragEnd, "emit");

    component.selectedIds = new Set(["1"]);
    expect(component.isSelected(file)).toBeTrue();

    const dataTransfer = {
      setData: jasmine.createSpy("setData"),
      setDragImage: jasmine.createSpy("setDragImage"),
      effectAllowed: ""
    };

    component.onDragStart({ dataTransfer, target: document.createElement("div") } as unknown as DragEvent, file);
    expect(dataTransfer.setData).toHaveBeenCalledWith("text/plain", "1");
    expect(dragStartSpy).toHaveBeenCalledWith(file);

    component.onDragStart({ dataTransfer } as unknown as DragEvent, folder);
    expect(dragStartSpy).toHaveBeenCalledTimes(1);

    component.onDragEnd();
    expect(dragEndSpy).toHaveBeenCalled();
  });
});
