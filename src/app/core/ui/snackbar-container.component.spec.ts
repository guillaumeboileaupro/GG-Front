import { fakeAsync, tick } from "@angular/core/testing";
import { SnackbarContainerComponent } from "./snackbar-container.component";
import { SnackbarService } from "./snackbar.service";

describe("SnackbarContainerComponent", () => {
  let component: SnackbarContainerComponent;
  let service: SnackbarService;

  beforeEach(() => {
    service = new SnackbarService();
    component = new SnackbarContainerComponent(service);
  });

  afterEach(() => {
    component.ngOnDestroy();
  });

  it("queues messages and removes them after their duration", fakeAsync(() => {
    service.show("Saved", "success", 50);
    service.show("Failed", "error", 100);

    expect(component.messages.map((message) => message.text)).toEqual(["Saved", "Failed"]);

    tick(50);
    expect(component.messages.map((message) => message.text)).toEqual(["Failed"]);

    tick(50);
    expect(component.messages).toEqual([]);
  }));

  it("uses the fallback duration when message duration is missing", fakeAsync(() => {
    service.messages$.subscribe();
    service.show("Info", "info", undefined as unknown as number);

    expect(component.messages.length).toBe(1);

    tick(2999);
    expect(component.messages.length).toBe(1);

    tick(1);
    expect(component.messages).toEqual([]);
  }));
});
