import { ComponentFixture, TestBed } from "@angular/core/testing";
import { ButtonComponent } from "./button.component";

describe("ButtonComponent", () => {
  let fixture: ComponentFixture<ButtonComponent>;
  let component: ButtonComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ButtonComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(ButtonComponent);
    component = fixture.componentInstance;
  });

  it("uses the primary variant by default", () => {
    fixture.detectChanges();

    expect(component.variantClass).toBe("primary");
    expect(fixture.nativeElement.className).toContain("primary");
  });

  it("reflects the selected variant on the host class", () => {
    component.variant = "danger";
    fixture.detectChanges();

    expect(component.variantClass).toBe("danger");
    expect(fixture.nativeElement.className).toContain("danger");
  });
});
