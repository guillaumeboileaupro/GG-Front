import { Injectable } from "@angular/core";
import { BehaviorSubject } from "rxjs";
import { DateFormat, SettingsState, ThemeMode } from "../settings.model";

const STORAGE_KEY = "pc_settings";
const THEME_KEY = "pc_theme";
const REDUCED_MOTION_KEY = "pc_reduced_motion";
const DENSE_KEY = "pc_dense";

const defaultState: SettingsState = {
  theme: "system",
  reducedMotion: false,
  denseMode: false,
  notifications: {
    email: true,
    system: true,
    calendar: true,
    shares: true
  },
  privacy: {
    isPrivate: true,
    allowLinkShare: true,
    allowIndexing: false
  },
  advanced: {
    language: "fr",
    timezone: "local",
    dateFormat: "dd/mm/yyyy"
  }
};

@Injectable({ providedIn: "root" })
export class SettingsService {
  private stateSubject = new BehaviorSubject<SettingsState>(this.loadState());
  state$ = this.stateSubject.asObservable();

  constructor() {
    this.applyTheme(this.stateSubject.value.theme);
    this.applyMotion(this.stateSubject.value.reducedMotion);
    this.applyDensity(this.stateSubject.value.denseMode);
  }

  get snapshot(): SettingsState {
    return this.stateSubject.value;
  }

  update(patch: Partial<SettingsState>) {
    const next = { ...this.stateSubject.value, ...patch };
    this.persist(next);
    this.stateSubject.next(next);
    this.applyTheme(next.theme);
    this.applyMotion(next.reducedMotion);
    this.applyDensity(next.denseMode);
  }

  setTheme(theme: ThemeMode) {
    this.update({ theme });
  }

  setReducedMotion(enabled: boolean) {
    this.update({ reducedMotion: enabled });
  }

  setDenseMode(enabled: boolean) {
    this.update({ denseMode: enabled });
  }

  setLanguage(language: string) {
    this.update({ advanced: { ...this.snapshot.advanced, language } });
  }

  setTimezone(timezone: string) {
    this.update({ advanced: { ...this.snapshot.advanced, timezone } });
  }

  setDateFormat(format: DateFormat) {
    this.update({ advanced: { ...this.snapshot.advanced, dateFormat: format } });
  }

  resetUi() {
    const next = { ...defaultState, theme: this.snapshot.theme };
    this.persist(next);
    this.stateSubject.next(next);
    this.applyMotion(next.reducedMotion);
    this.applyDensity(next.denseMode);
  }

  exportSettings(): Blob {
    const payload = {
      exportedAt: new Date().toISOString(),
      settings: this.snapshot
    };
    return new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  }

  private persist(state: SettingsState) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }

  private loadState(): SettingsState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState;
      const parsed = JSON.parse(raw) as SettingsState;
      return { ...defaultState, ...parsed };
    } catch {
      return defaultState;
    }
  }

  private applyTheme(theme: ThemeMode) {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
    const root = document.documentElement;
    root.classList.remove("theme-light", "theme-dark");
    if (theme === "system") {
      const prefersLight = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches;
      root.classList.add(prefersLight ? "theme-light" : "theme-dark");
      return;
    }
    root.classList.add(theme === "light" ? "theme-light" : "theme-dark");
  }

  private applyMotion(reduced: boolean) {
    try {
      localStorage.setItem(REDUCED_MOTION_KEY, reduced ? "1" : "0");
    } catch {
      // ignore
    }
    const root = document.documentElement;
    root.classList.toggle("pref-reduced-motion", reduced);
  }

  private applyDensity(dense: boolean) {
    try {
      localStorage.setItem(DENSE_KEY, dense ? "1" : "0");
    } catch {
      // ignore
    }
    const root = document.documentElement;
    root.classList.toggle("pref-dense", dense);
  }
}
