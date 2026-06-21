/// <reference types="jasmine" />
import { TestBed } from "@angular/core/testing";
import { ThemeService } from "./theme.service";

type MockMediaQueryList = MediaQueryList & {
  dispatchChange: (matches: boolean) => void;
};

const createMediaQueryList = (initialMatches: boolean): MockMediaQueryList => {
  let matches = initialMatches;
  const listeners = new Set<(event: MediaQueryListEvent) => void>();

  return {
    matches,
    media: "(prefers-color-scheme: dark)",
    onchange: null,
    addEventListener: (_type: string, listener: EventListenerOrEventListenerObject) => {
      if (typeof listener === "function") {
        listeners.add(listener as (event: MediaQueryListEvent) => void);
      }
    },
    removeEventListener: (_type: string, listener: EventListenerOrEventListenerObject) => {
      if (typeof listener === "function") {
        listeners.delete(listener as (event: MediaQueryListEvent) => void);
      }
    },
    addListener: (listener: (event: MediaQueryListEvent) => void) => {
      listeners.add(listener);
    },
    removeListener: (listener: (event: MediaQueryListEvent) => void) => {
      listeners.delete(listener);
    },
    dispatchEvent: () => true,
    dispatchChange(nextMatches: boolean) {
      matches = nextMatches;
      Object.defineProperty(this, "matches", { configurable: true, value: matches });
      const event = { matches } as MediaQueryListEvent;
      listeners.forEach((listener) => listener(event));
    }
  } as MockMediaQueryList;
};

describe("ThemeService", () => {
  let originalMatchMedia: typeof window.matchMedia | undefined;
  let mediaQueryList: MockMediaQueryList;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.dataset["theme"] = "";
    document.head.innerHTML = `
      <link id="apple-touch-icon" href="" />
      <link id="favicon-ico" href="" />
      <link id="shortcut-ico" href="" />
      <link id="favicon-32" href="" />
      <link id="favicon-16" href="" />
    `;

    originalMatchMedia = window.matchMedia;
    mediaQueryList = createMediaQueryList(true);
    window.matchMedia = jasmine.createSpy().and.returnValue(mediaQueryList);

    TestBed.configureTestingModule({
      providers: [ThemeService]
    });
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia as typeof window.matchMedia;
    localStorage.clear();
    document.head.innerHTML = "";
    document.documentElement.dataset["theme"] = "";
  });

  it("initializes from localStorage and applies the stored theme", () => {
    localStorage.setItem("theme", "light");
    const service = TestBed.inject(ThemeService);

    service.init();

    expect(service.getTheme()).toBe("light");
    expect(document.documentElement.dataset["theme"]).toBe("light");
  });

  it("falls back to dark when localStorage contains an unknown theme", () => {
    localStorage.setItem("theme", "blue");
    const service = TestBed.inject(ThemeService);

    service.init();

    expect(service.getTheme()).toBe("dark");
    expect(document.documentElement.dataset["theme"]).toBe("dark");
  });

  it("persists and applies a light theme with matching favicon assets", () => {
    const service = TestBed.inject(ThemeService);

    service.setTheme("light");

    expect(localStorage.getItem("theme")).toBe("light");
    expect(document.documentElement.dataset["theme"]).toBe("light");
    expect((document.querySelector("#favicon-ico") as HTMLLinkElement).href).toContain("/favicon-light.ico");
    expect((document.querySelector("#favicon-32") as HTMLLinkElement).href).toContain("favicon-32x32-light.png");
  });

  it("resolves system theme from matchMedia and reacts to changes", () => {
    const service = TestBed.inject(ThemeService);

    service.setTheme("system");
    expect(document.documentElement.dataset["theme"]).toBe("dark");

    mediaQueryList.dispatchChange(false);

    expect(document.documentElement.dataset["theme"]).toBe("light");
  });

  it("stops reacting to system changes after switching to a fixed theme", () => {
    const service = TestBed.inject(ThemeService);

    service.setTheme("system");
    service.setTheme("dark");
    mediaQueryList.dispatchChange(false);

    expect(document.documentElement.dataset["theme"]).toBe("dark");
  });
});
