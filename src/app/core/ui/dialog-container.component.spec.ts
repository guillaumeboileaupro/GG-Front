import { DialogContainerComponent } from "./dialog-container.component";
import { DialogService } from "./dialog.service";

describe("DialogContainerComponent", () => {
  let component: DialogContainerComponent;
  let service: DialogService;

  beforeEach(() => {
    service = new DialogService();
    component = new DialogContainerComponent(service);
  });

  afterEach(() => {
    component.ngOnDestroy();
  });

  it("confirms confirm dialogs and clears the current request", async () => {
    const resultPromise = service.confirm({ title: "Delete", message: "Continue?" });

    expect(component.current?.type).toBe("confirm");
    component.confirm();

    await expectAsync(resultPromise).toBeResolvedTo(true);
    expect(component.current).toBeNull();
  });

  it("cancels confirm dialogs from escape", async () => {
    const resultPromise = service.confirm({ message: "Continue?" });

    component.onEscape();

    await expectAsync(resultPromise).toBeResolvedTo(false);
    expect(component.current).toBeNull();
  });

  it("resolves prompt dialogs with a trimmed value", async () => {
    const resultPromise = service.prompt({ message: "Name?", defaultValue: " old " });

    expect(component.current?.type).toBe("prompt");
    expect(component.promptValue).toBe(" old ");
    component.promptValue = "  new name  ";
    component.confirm();

    await expectAsync(resultPromise).toBeResolvedTo("new name");
    expect(component.current).toBeNull();
  });

  it("resolves prompt dialogs with null for blank confirmation or cancellation", async () => {
    const blankPromise = service.prompt({ message: "Name?" });
    component.promptValue = "   ";
    component.confirm();

    await expectAsync(blankPromise).toBeResolvedTo(null);

    const cancelPromise = service.prompt({ message: "Name?", defaultValue: "draft" });
    component.cancel();

    await expectAsync(cancelPromise).toBeResolvedTo(null);
    expect(component.current).toBeNull();
  });

  it("ignores actions when no request is open", () => {
    component.confirm();
    component.cancel();
    component.onEscape();

    expect(component.current).toBeNull();
  });
});
