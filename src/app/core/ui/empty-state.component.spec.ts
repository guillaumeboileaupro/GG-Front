import { ComponentFixture, TestBed } from "@angular/core/testing";
import { EmptyStateComponent } from "./empty-state.component";

describe("EmptyStateComponent", () => {
  let fixture: ComponentFixture<EmptyStateComponent>;
  let component: EmptyStateComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EmptyStateComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(EmptyStateComponent);
    component = fixture.componentInstance;
  });

  it("renders the title and description when provided", () => {
    component.title = "No files";
    component.description = "Upload your first file.";
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector(".title")?.textContent).toContain("No files");
    expect(element.querySelector(".desc")?.textContent).toContain("Upload your first file.");
  });

  it("hides the description block when absent", () => {
    component.title = "No files";
    component.description = undefined;
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector(".desc")).toBeNull();
  });
});
