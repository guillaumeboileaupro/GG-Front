/// <reference types="jasmine" />
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { UploadDropzoneComponent } from "./upload-dropzone.component";
import { I18nService } from "../../../core/utils/i18n.service";

class MockI18nService {
  t(key: string) {
    return key;
  }
}

describe("UploadDropzoneComponent", () => {
  let fixture: ComponentFixture<UploadDropzoneComponent>;
  let component: UploadDropzoneComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UploadDropzoneComponent],
      providers: [{ provide: I18nService, useClass: MockI18nService }]
    }).compileComponents();

    fixture = TestBed.createComponent(UploadDropzoneComponent);
    component = fixture.componentInstance;
  });

  it("toggles hover state on drag over and leave", () => {
    const overEvent = new DragEvent("dragover");
    const leaveEvent = new DragEvent("dragleave");
    spyOn(overEvent, "preventDefault");
    spyOn(leaveEvent, "preventDefault");

    component.onDragOver(overEvent);
    expect(component.hover).toBeTrue();
    expect(overEvent.preventDefault).toHaveBeenCalled();

    component.onDragLeave(leaveEvent);
    expect(component.hover).toBeFalse();
    expect(leaveEvent.preventDefault).toHaveBeenCalled();
  });

  it("emits dropped files and clears hover state", () => {
    const files = [{ name: "a.txt" }] as unknown as FileList;
    const emitSpy = spyOn(component.filesSelected, "emit");
    component.hover = true;

    component.onDrop({
      preventDefault: jasmine.createSpy("preventDefault"),
      dataTransfer: { files }
    } as unknown as DragEvent);

    expect(component.hover).toBeFalse();
    expect(emitSpy).toHaveBeenCalledWith(files);
  });

  it("emits selected files from the input element", () => {
    const files = [{ name: "a.txt" }] as unknown as FileList;
    const emitSpy = spyOn(component.filesSelected, "emit");

    component.onSelect({
      target: { files }
    } as unknown as Event);

    expect(emitSpy).toHaveBeenCalledWith(files);
  });
});
