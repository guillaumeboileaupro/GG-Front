/// <reference types="jasmine" />
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FolderTreeComponent } from "./folder-tree.component";
import { I18nService } from "../../../core/utils/i18n.service";

class MockI18nService {
  t(key: string) {
    return key;
  }
}

describe("FolderTreeComponent", () => {
  let fixture: ComponentFixture<FolderTreeComponent>;
  let component: FolderTreeComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FolderTreeComponent],
      providers: [{ provide: I18nService, useClass: MockI18nService }]
    }).compileComponents();

    fixture = TestBed.createComponent(FolderTreeComponent);
    component = fixture.componentInstance;
  });

  it("exposes select as an alias of selectFolder", () => {
    expect(component.select).toBe(component.selectFolder);
  });

  it("renders an empty state when no folders are provided", () => {
    component.folders = [];
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector(".empty")?.textContent).toContain("drive.folderTree.empty");
  });

  it("renders folders and highlights the active one", () => {
    component.folders = [
      { id: "f1", name: "Docs" },
      { id: "f2", name: "Photos" }
    ] as any;
    component.activeFolderId = "f2";
    fixture.detectChanges();

    const items = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll(".item"));
    expect(items).toHaveSize(2);
    expect(items[1].classList.contains("active")).toBeTrue();
  });
});
