import { TestBed } from "@angular/core/testing";
import { firstValueFrom } from "rxjs";
import { SnackbarService } from "./snackbar.service";

describe("SnackbarService", () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [SnackbarService]
    });
  });

  it("emits the provided snackbar payload", async () => {
    const service = TestBed.inject(SnackbarService);

    const messagePromise = firstValueFrom(service.messages$);
    service.show("Saved", "success", 5000);

    await expectAsync(messagePromise).toBeResolvedTo({
      text: "Saved",
      variant: "success",
      duration: 5000
    });
  });

  it("uses default variant and duration when omitted", async () => {
    const service = TestBed.inject(SnackbarService);

    const messagePromise = firstValueFrom(service.messages$);
    service.show("Queued");

    await expectAsync(messagePromise).toBeResolvedTo({
      text: "Queued",
      variant: "info",
      duration: 3000
    });
  });
});
