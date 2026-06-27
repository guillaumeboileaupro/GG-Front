import { TestBed } from "@angular/core/testing";
import { firstValueFrom } from "rxjs";
import { DialogService } from "./dialog.service";

describe("DialogService", () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [DialogService]
    });
  });

  it("emits a confirm request and resolves the returned promise", async () => {
    const service = TestBed.inject(DialogService);

    const requestPromise = firstValueFrom(service.requests$);
    const resultPromise = service.confirm({ title: "Delete", message: "Continue?", confirmText: "Yes", cancelText: "No" });
    const request = await requestPromise;

    expect(request.type).toBe("confirm");
    expect(request.title).toBe("Delete");
    expect(request.message).toBe("Continue?");
    if (request.type !== "confirm") {
      fail("Expected a confirm request");
      return;
    }

    request.resolve(true);

    await expectAsync(resultPromise).toBeResolvedTo(true);
  });

  it("emits a prompt request and resolves the returned promise", async () => {
    const service = TestBed.inject(DialogService);

    const requestPromise = firstValueFrom(service.requests$);
    const resultPromise = service.prompt({
      title: "Rename",
      message: "New name",
      placeholder: "File name",
      defaultValue: "notes.txt",
      confirmText: "Save",
      cancelText: "Cancel"
    });
    const request = await requestPromise;

    expect(request.type).toBe("prompt");
    if (request.type !== "prompt") {
      fail("Expected a prompt request");
      return;
    }
    expect(request.placeholder).toBe("File name");
    expect(request.defaultValue).toBe("notes.txt");

    request.resolve("renamed.txt");

    await expectAsync(resultPromise).toBeResolvedTo("renamed.txt");
  });
});
