import { Injectable } from "@angular/core";
import { BehaviorSubject, Observable } from "rxjs";
import { DateFormat, SettingsState, ThemeMode } from "../settings.model";
import { ThemeService } from "../../../core/theme/theme.service";
import { I18nService } from "../../../core/utils/i18n.service";

const STORAGE_KEY = "pc_settings";
const REDUCED_MOTION_KEY = "pc_reduced_motion";
const DENSE_KEY = "pc_dense";

const defaultState: SettingsState = {
  theme: "dark",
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
  private stateSubject: BehaviorSubject<SettingsState>;
  state$!: Observable<SettingsState>;

  constructor(private theme: ThemeService, private i18n: I18nService) {
    const initial = this.loadState();
    this.stateSubject = new BehaviorSubject<SettingsState>(initial);
    this.state$ = this.stateSubject.asObservable();
    this.theme.setTheme(initial.theme);
    this.applyMotion(initial.reducedMotion);
    this.applyDensity(initial.denseMode);
    this.applyAdvanced(initial.advanced);
  }

  get snapshot(): SettingsState {
    return this.stateSubject.value;
  }

  update(patch: Partial<SettingsState>) {
    const next = { ...this.stateSubject.value, ...patch };
    this.persist(next);
    this.stateSubject.next(next);
    this.theme.setTheme(next.theme);
    this.applyMotion(next.reducedMotion);
    this.applyDensity(next.denseMode);
    this.applyAdvanced(next.advanced);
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
    this.applyAdvanced(next.advanced);
  }

  resetApp(options: { reload?: boolean } = {}) {
    try {
      const keys = Object.keys(localStorage);
      for (const key of keys) {
        if (
          key.startsWith("pc_") ||
          key.startsWith("gg_") ||
          key.startsWith("calendar:") ||
          key === "theme" ||
          key === "driveView"
        ) {
          localStorage.removeItem(key);
        }
      }
    } catch {
      // ignore
    }
    try {
      if (options.reload !== false) {
        this.reloadPage();
      }
    } catch {
      // ignore
    }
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

  /* istanbul ignore next -- browser navigation side effect isolated for resetApp tests. */
  private reloadPage() {
    window.location.reload();
  }

  private loadState(): SettingsState {
    const theme = this.theme.getTheme();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...defaultState, theme };
      const parsed = JSON.parse(raw) as SettingsState;
      return { ...defaultState, ...parsed, theme };
    } catch {
      return { ...defaultState, theme };
    }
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

  private applyAdvanced(advanced: SettingsState["advanced"]) {
    try {
      const root = document.documentElement;
      const language = advanced.language === "en" ? "en" : "fr";
      root.lang = language;
      root.dataset["timezone"] = advanced.timezone;
      root.dataset["dateFormat"] = advanced.dateFormat;
      this.i18n.setLocale(language);
    } catch {
      // ignore
    }
  }
}
