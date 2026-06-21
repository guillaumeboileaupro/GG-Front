/// <reference types="jasmine" />
import { copyToClipboard } from "./clipboard.util";

describe("copyToClipboard", () => {
  it("uses navigator.clipboard.writeText when available", async () => {
    const clipboardSpy = jasmine.createSpy().and.resolveTo();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: clipboardSpy }
    });

    await expectAsync(copyToClipboard("hello")).toBeResolvedTo(true);
    expect(clipboardSpy).toHaveBeenCalledWith("hello");
  });

  it("falls back to document.execCommand when clipboard api is unavailable", async () => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: undefined
    });
    const execSpy = spyOn(document, "execCommand").and.returnValue(true);

    await expectAsync(copyToClipboard("fallback")).toBeResolvedTo(true);

    expect(execSpy).toHaveBeenCalledWith("copy");
    expect(document.body.querySelector("textarea")).toBeNull();
  });
});
