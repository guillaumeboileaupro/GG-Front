import { Injectable } from "@angular/core";

export type ThemeMode = "light" | "dark" | "system";

const THEME_KEY = "theme";

@Injectable({ providedIn: "root" })
export class ThemeService {
  private mode: ThemeMode = "system";
  private mediaQuery: MediaQueryList | null = null;
  private listenerAttached = false;
  private systemListener = (event: MediaQueryListEvent) => {
    if (this.mode !== "system") return;
    this.applyResolvedTheme(event.matches ? "dark" : "light");
  };

  constructor() {
    if (typeof window !== "undefined" && "matchMedia" in window) {
      this.mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    }
  }

  init() {
    const stored = this.readStoredTheme();
    this.mode = stored;
    this.applyTheme(stored);
  }

  getTheme(): ThemeMode {
    return this.mode;
  }

  setTheme(theme: ThemeMode) {
    this.mode = theme;
    this.persist(theme);
    this.applyTheme(theme);
  }

  applyTheme(theme: ThemeMode) {
    const resolved = theme === "system" ? this.resolveSystemTheme() : theme;
    this.applyResolvedTheme(resolved);
    this.toggleSystemListener(theme === "system");
  }

  private resolveSystemTheme(): "light" | "dark" {
    if (!this.mediaQuery) return "light";
    return this.mediaQuery.matches ? "dark" : "light";
  }

  private applyResolvedTheme(resolved: "light" | "dark") {
    const root = document.documentElement;
    root.dataset.theme = resolved;
  }

  private toggleSystemListener(enable: boolean) {
    if (!this.mediaQuery) return;
    if (enable && !this.listenerAttached) {
      if ("addEventListener" in this.mediaQuery) {
        this.mediaQuery.addEventListener("change", this.systemListener);
      } else {
        this.mediaQuery.addListener(this.systemListener);
      }
      this.listenerAttached = true;
      return;
    }
    if (!enable && this.listenerAttached) {
      if ("removeEventListener" in this.mediaQuery) {
        this.mediaQuery.removeEventListener("change", this.systemListener);
      } else {
        this.mediaQuery.removeListener(this.systemListener);
      }
      this.listenerAttached = false;
    }
  }

  private readStoredTheme(): ThemeMode {
    try {
      const raw = localStorage.getItem(THEME_KEY);
      if (raw === "light" || raw === "dark" || raw === "system") return raw;
    } catch {
      // ignore
    }
    return "system";
  }

  private persist(theme: ThemeMode) {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }
}
