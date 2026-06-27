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
    })
      .overrideComponent(FileTableComponent, { set: { template: "" } })
      .compileComponents();

    fixture = TestBed.createComponent(FileTableComponent);
    component = fixture.componentInstance;
  });

  it("formats dates, sizes and file labels", () => {
    expect(component.formatDate(null)).toBe("—");
    expect(component.formatSize(undefined)).toBe("—");
    expect(component.formatSize(1024 * 1024)).toBe("1.0 MB");
    expect(component.fileType({ id: "1", name: "archive.zip", isFolder: false, type: "" } as any)).toBe("ZIP");
    expect(component.volumeLabel({ id: "1", name: "docs", isFolder: true } as any)).toBe("—");
  });

  it("detects images and selected rows", () => {
    const image = { id: "1", name: "photo.heic", isFolder: false, type: "" } as any;
    component.selectedIds = new Set(["1"]);

    expect(component.isImage(image)).toBeTrue();
    expect(component.isSelected(image)).toBeTrue();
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

    component.onDragStart({ dataTransfer } as unknown as DragEvent, folder);
    expect(dragStartSpy).toHaveBeenCalledTimes(1);

    component.onDragEnd();
    expect(dragEndSpy).toHaveBeenCalled();
  });
});
