import {
  formatDate,
  formatDateTime,
  formatDateTimeFull,
  formatDateTimeFullWithZone,
  formatTime
} from "./date.util";

describe("date.util", () => {
  const date = new Date("2026-07-01T12:34:56.000Z");

  beforeEach(() => {
    localStorage.clear();
  });

  it("formats dates with default French preferences", () => {
    expect(formatDate(date)).toBe("01/07/2026");
    expect(formatDateTime(date)).toContain("01/07/2026");
    expect(formatDateTimeFull(date)).toContain("01/07/2026");
    expect(formatTime(date)).toMatch(/\d{2}:\d{2}/);
  });

  it("formats dates with English UTC preferences", () => {
    localStorage.setItem("pc_settings", JSON.stringify({
      advanced: {
        language: "en",
        timezone: "UTC",
        dateFormat: "mm/dd/yyyy"
      }
    }));

    expect(formatDate("2026-07-01T12:34:56.000Z")).toBe("07/01/2026");
    expect(formatDateTime(date)).toContain("07/01/2026");
    expect(formatDateTimeFull(date)).toContain("07/01/2026");
  });

  it("supports ISO-like date preferences and invalid preference fallbacks", () => {
    localStorage.setItem("pc_settings", JSON.stringify({
      advanced: {
        language: "de",
        timezone: "Europe/Paris",
        dateFormat: "yyyy-mm-dd"
      }
    }));

    expect(formatDate(date)).toBe("2026-07-01");

    localStorage.setItem("pc_settings", "{broken");
    expect(formatDate(date)).toBe("01/07/2026");
  });

  it("falls back when an explicit timezone is invalid", () => {
    localStorage.setItem("pc_settings", JSON.stringify({
      advanced: {
        language: "en",
        timezone: "UTC",
        dateFormat: "yyyy-mm-dd"
      }
    }));

    expect(formatDateTimeFullWithZone(date, "Invalid/Zone")).toBe(formatDateTimeFull(date));
  });
});
