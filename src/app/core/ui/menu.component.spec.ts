import { CommonModule } from "@angular/common";
import { Component, ViewChild } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { MenuComponent } from "./menu.component";

@Component({
  standalone: true,
  imports: [CommonModule, MenuComponent],
  template: `
    <div id="outside"></div>
    <ui-menu [open]="open" (dismiss)="dismissed = true">
      <span>Menu content</span>
    </ui-menu>
  `
})
class HostComponent {
  @ViewChild(MenuComponent) menuComponent!: MenuComponent;
  open = false;
  dismissed = false;
}

function rect(partial: Partial<DOMRect>): DOMRect {
  return {
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: 0,
    height: 0,
    x: 0,
    y: 0,
    toJSON: () => ({}),
    ...partial
  } as DOMRect;
}

describe("MenuComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let component: HostComponent;
  let originalRaf: typeof window.requestAnimationFrame;
  let originalCancelRaf: typeof window.cancelAnimationFrame;

  beforeEach(async () => {
    originalRaf = window.requestAnimationFrame;
    originalCancelRaf = window.cancelAnimationFrame;

    spyOn(window, "requestAnimationFrame").and.callFake((callback: FrameRequestCallback) => {
      callback(0);
      return 1;
    });
    spyOn(window, "cancelAnimationFrame");

    await TestBed.configureTestingModule({
      imports: [HostComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(HostComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    window.requestAnimationFrame = originalRaf;
    window.cancelAnimationFrame = originalCancelRaf;
  });

  it("renders and positions the menu when opened", () => {
    component.open = true;
    fixture.detectChanges();

    const menuInstance = component.menuComponent;
    const hostElement = fixture.debugElement.children[1].nativeElement as HTMLElement;
    const menuElement = hostElement.querySelector(".menu") as HTMLElement;

    spyOn(hostElement, "getBoundingClientRect").and.returnValue(
      rect({ top: 120, right: 240, bottom: 160, left: 180, width: 60, height: 40, x: 180, y: 120 })
    );
    spyOn(menuElement, "getBoundingClientRect").and.returnValue(rect({ width: 120, height: 80 }));

    menuInstance.ngAfterViewInit();

    expect(window.requestAnimationFrame).toHaveBeenCalled();
    expect(menuInstance.menuStyle["left"]).toBe("120px");
    expect(menuInstance.menuStyle["top"]).toBe("166px");
  });

  it("emits dismiss when clicking outside while open", () => {
    component.open = true;
    fixture.detectChanges();

    const outside = fixture.nativeElement.querySelector("#outside") as HTMLElement;

    component.menuComponent.onDocumentMouseDown({ target: outside } as unknown as MouseEvent);

    expect(component.dismissed).toBeTrue();
  });

  it("ignores document clicks when closed, without target or inside host", () => {
    component.open = true;
    fixture.detectChanges();

    component.menuComponent.onDocumentMouseDown({ target: null } as unknown as MouseEvent);
    component.menuComponent.onDocumentMouseDown({
      target: fixture.debugElement.children[1].nativeElement
    } as unknown as MouseEvent);
    component.menuComponent.open = false;
    component.menuComponent.onDocumentMouseDown({
      target: fixture.nativeElement.querySelector("#outside")
    } as unknown as MouseEvent);

    expect(component.dismissed).toBeFalse();
  });

  it("does not dismiss when closed", () => {
    component.open = false;
    fixture.detectChanges();

    component.menuComponent.onDocumentKeyDown(new KeyboardEvent("keydown", { key: "Escape" }));

    expect(component.dismissed).toBeFalse();
  });

  it("dismisses on Escape while open", () => {
    component.open = true;
    fixture.detectChanges();

    component.menuComponent.onDocumentKeyDown(new KeyboardEvent("keydown", { key: "Escape" }));

    expect(component.dismissed).toBeTrue();
  });

  it("clears style and cancels pending frame when closed", () => {
    component.open = true;
    fixture.detectChanges();

    component.menuComponent["rafId"] = 123;
    component.menuComponent.open = false;
    component.open = false;
    component.menuComponent.ngOnChanges({
      open: {
        currentValue: false,
        previousValue: true,
        firstChange: false,
        isFirstChange: () => false
      }
    });

    expect(component.menuComponent.menuStyle).toEqual({});
    expect(window.cancelAnimationFrame).toHaveBeenCalledWith(123);
  });

  it("ignores changes unrelated to open", () => {
    component.open = true;
    fixture.detectChanges();
    (window.requestAnimationFrame as jasmine.Spy).calls.reset();

    component.menuComponent.ngOnChanges({
      disabled: {
        currentValue: true,
        previousValue: false,
        firstChange: false,
        isFirstChange: () => false
      }
    });

    expect(window.requestAnimationFrame).not.toHaveBeenCalled();
  });

  it("updates position on resize and scroll only while open", () => {
    component.open = true;
    fixture.detectChanges();
    (window.requestAnimationFrame as jasmine.Spy).calls.reset();

    component.menuComponent.onWindowResize();
    component.menuComponent.onWindowScroll();
    expect(window.requestAnimationFrame).toHaveBeenCalledTimes(2);

    component.menuComponent.open = false;
    (window.requestAnimationFrame as jasmine.Spy).calls.reset();
    component.menuComponent.onWindowResize();
    component.menuComponent.onWindowScroll();
    expect(window.requestAnimationFrame).not.toHaveBeenCalled();
  });

  it("keeps the menu inside the viewport", () => {
    component.open = true;
    fixture.detectChanges();

    const hostElement = fixture.debugElement.children[1].nativeElement as HTMLElement;
    const menuElement = hostElement.querySelector(".menu") as HTMLElement;
    spyOnProperty(window, "innerWidth", "get").and.returnValue(180);
    spyOnProperty(window, "innerHeight", "get").and.returnValue(160);
    spyOn(hostElement, "getBoundingClientRect").and.returnValue(
      rect({ top: 20, right: 40, bottom: 150, left: 20, width: 20, height: 130 })
    );
    spyOn(menuElement, "getBoundingClientRect").and.returnValue(rect({ width: 220, height: 180 }));

    component.menuComponent.ngAfterViewInit();

    expect(component.menuComponent.menuStyle["left"]).toBe("8px");
    expect(component.menuComponent.menuStyle["top"]).toBe("8px");
  });
});
