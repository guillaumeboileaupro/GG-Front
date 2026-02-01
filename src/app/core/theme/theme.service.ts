import { Injectable } from "@angular/core";

export type ThemeMode = "light" | "dark" | "system";

const THEME_KEY = "theme";

@Injectable({ providedIn: "root" })
export class ThemeService {
  private mode: ThemeMode = "dark";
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
    root.dataset["theme"] = resolved;
    try {
      const isLight = resolved === "light";

      const apple = document.querySelector<HTMLLinkElement>("link#apple-touch-icon");
      const favIco = document.querySelector<HTMLLinkElement>("link#favicon-ico");
      const shortcut = document.querySelector<HTMLLinkElement>("link#shortcut-ico");
      const fav32 = document.querySelector<HTMLLinkElement>("link#favicon-32");
      const fav16 = document.querySelector<HTMLLinkElement>("link#favicon-16");

      if (apple) apple.href = isLight ? "/assets/favicon/apple-touch-icon-light.png" : "/assets/favicon/apple-touch-icon.png";
      if (favIco) favIco.href = isLight ? "/favicon-light.ico" : "/favicon.ico";
      if (shortcut) shortcut.href = isLight ? "/favicon-light.ico" : "/favicon.ico";
      if (fav32) fav32.href = isLight ? "/assets/favicon/favicon-32x32-light.png" : "/assets/favicon/favicon-32x32.png";
      if (fav16) fav16.href = isLight ? "/assets/favicon/favicon-16x16-light.png" : "/assets/favicon/favicon-16x16.png";
    } catch {
      // ignore
    }

  }

  private toggleSystemListener(enable: boolean) {
    const mq = this.mediaQuery;
    if (!mq) return;
    if (enable && !this.listenerAttached) {
      if (typeof mq.addEventListener === "function") {
        mq.addEventListener("change", this.systemListener);
      } else if (typeof mq.addListener === "function") {
        mq.addListener(this.systemListener);
      }
      this.listenerAttached = true;
      return;
    }
    if (!enable && this.listenerAttached) {
      if (typeof mq.removeEventListener === "function") {
        mq.removeEventListener("change", this.systemListener);
      } else if (typeof mq.removeListener === "function") {
        mq.removeListener(this.systemListener);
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
    return "dark";
  }

  private persist(theme: ThemeMode) {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }
}
