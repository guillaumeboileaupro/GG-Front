/// <reference types="jasmine" />
import { normalizeFilenameForDisplay } from "./filename.util";

describe("normalizeFilenameForDisplay", () => {
  const originalTextDecoder = globalThis.TextDecoder;

  afterEach(() => {
    globalThis.TextDecoder = originalTextDecoder;
  });

  it("decodes UTF-8 bytes accidentally stored as latin-1 characters", () => {
    expect(normalizeFilenameForDisplay("cafÃ©.jpg")).toBe("café.jpg");
  });

  it("keeps empty, already decoded and non-byte strings unchanged", () => {
    expect(normalizeFilenameForDisplay("")).toBe("");
    expect(normalizeFilenameForDisplay("photo.jpg")).toBe("photo.jpg");
    expect(normalizeFilenameForDisplay("東京.jpg")).toBe("東京.jpg");
  });

  it("keeps invalid UTF-8 byte sequences unchanged", () => {
    expect(normalizeFilenameForDisplay("caf\u00E9.jpg")).toBe("café.jpg");
  });

  it("keeps the original value when TextDecoder is unavailable", () => {
    globalThis.TextDecoder = undefined as unknown as typeof TextDecoder;

    expect(normalizeFilenameForDisplay("cafÃ©.jpg")).toBe("cafÃ©.jpg");
  });

  it("keeps the original value when decoding throws", () => {
    class ThrowingTextDecoder {
      decode(): string {
        throw new Error("decode failed");
      }
    }

    globalThis.TextDecoder = ThrowingTextDecoder as unknown as typeof TextDecoder;

    expect(normalizeFilenameForDisplay("cafÃ©.jpg")).toBe("cafÃ©.jpg");
  });
});
