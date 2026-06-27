import { ComponentFixture, TestBed } from "@angular/core/testing";
import { IconButtonComponent } from "./icon-button.component";

describe("IconButtonComponent", () => {
  let fixture: ComponentFixture<IconButtonComponent>;
  let component: IconButtonComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IconButtonComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(IconButtonComponent);
    component = fixture.componentInstance;
  });

  it("exposes the aria label through the host binding", () => {
    component.ariaLabel = "Open menu";
    fixture.detectChanges();

    expect(component.label).toBe("Open menu");
    expect(fixture.nativeElement.getAttribute("aria-label")).toBe("Open menu");
  });
});
