/// <reference types="jasmine" />
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { BreadcrumbsComponent, Crumb } from "./breadcrumbs.component";

describe("BreadcrumbsComponent", () => {
  let fixture: ComponentFixture<BreadcrumbsComponent>;
  let component: BreadcrumbsComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BreadcrumbsComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(BreadcrumbsComponent);
    component = fixture.componentInstance;
  });

  it("renders separators and marks the last item as active", () => {
    component.items = [
      { label: "Drive", clickable: true },
      { label: "Photos" },
      { label: "Album" }
    ];

    fixture.detectChanges();

    const labels = Array.from(fixture.nativeElement.querySelectorAll(".crumb")).map((el) =>
      (el as HTMLElement).textContent?.trim()
    );
    const separators = fixture.nativeElement.querySelectorAll(".sep");
    const active = fixture.nativeElement.querySelector(".crumb.active") as HTMLElement;

    expect(labels).toEqual(["Drive", "Photos", "Album"]);
    expect(separators.length).toBe(2);
    expect(active.textContent?.trim()).toBe("Album");
  });

  it("emits navigate only for clickable non-last items", () => {
    const item: Crumb = { label: "Drive", id: "root", clickable: true };
    spyOn(component.navigate, "emit");
    component.items = [item, { label: "Album" }];
    fixture.detectChanges();

    const button = fixture.nativeElement.querySelector("button.crumb") as HTMLButtonElement;
    button.click();

    expect(component.navigate.emit).toHaveBeenCalledOnceWith(item);
  });

  it("renders non-clickable and active items as text", () => {
    component.items = [
      { label: "Root", clickable: false },
      { label: "Current", active: true },
      { label: "Leaf" }
    ];
    fixture.detectChanges();

    const buttons = fixture.nativeElement.querySelectorAll("button.crumb");
    const textCrumbs = Array.from(fixture.nativeElement.querySelectorAll("span.crumb")).map((el) =>
      (el as HTMLElement).textContent?.trim()
    );

    expect(buttons.length).toBe(0);
    expect(textCrumbs).toEqual(["Root", "Current", "Leaf"]);
  });

  it("identifies clickable items from flags and active state", () => {
    expect(component.isClickable({ label: "Open" })).toBeTrue();
    expect(component.isClickable({ label: "Disabled", clickable: false })).toBeFalse();
    expect(component.isClickable({ label: "Active", active: true })).toBeFalse();
  });
});
