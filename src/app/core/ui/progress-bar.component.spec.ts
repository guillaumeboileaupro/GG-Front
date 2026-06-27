import { ComponentFixture, TestBed } from "@angular/core/testing";
import { ProgressBarComponent } from "./progress-bar.component";

describe("ProgressBarComponent", () => {
  let fixture: ComponentFixture<ProgressBarComponent>;
  let component: ProgressBarComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProgressBarComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(ProgressBarComponent);
    component = fixture.componentInstance;
  });

  it("binds the bar width to the provided value", () => {
    component.value = 42;
    fixture.detectChanges();

    const bar = (fixture.nativeElement as HTMLElement).querySelector(".bar") as HTMLElement;

    expect(bar.style.width).toBe("42%");
  });
});
