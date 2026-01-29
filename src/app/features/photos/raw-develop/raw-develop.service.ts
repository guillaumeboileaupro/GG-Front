import { Injectable } from "@angular/core";
import { Observable, catchError, map, of, tap } from "rxjs";
import { ApiService } from "../../../core/api/api.service";
import { RawDevelopSettings, RawProfile } from "./raw-develop.model";

const STORAGE_PREFIX = "gg_raw_settings_";
const PRESET_KEY = "gg_raw_preset";

export type RawPreset = {
  id: string;
  name: string;
  settings: RawDevelopSettings;
};

@Injectable({ providedIn: "root" })
export class RawDevelopService {
  constructor(private api: ApiService) {}

  loadSettings(photoId: string): Observable<RawDevelopSettings> {
    return this.api.getRawSettings(photoId).pipe(
      map((resp) => this.normalize(resp)),
      tap((settings) => this.write(`${STORAGE_PREFIX}${photoId}`, settings)),
      catchError(() => of(this.getLocal(photoId)))
    );
  }

  saveSettings(photoId: string, settings: RawDevelopSettings): Observable<RawDevelopSettings> {
    const normalized = this.normalize(settings);
    return this.api.saveRawSettings(photoId, normalized).pipe(
      map((resp) => this.normalize(resp)),
      tap((saved) => this.write(`${STORAGE_PREFIX}${photoId}`, saved)),
      catchError(() => {
        this.write(`${STORAGE_PREFIX}${photoId}`, normalized);
        return of(normalized);
      })
    );
  }

  resetSettings(photoId: string): RawDevelopSettings {
    localStorage.removeItem(`${STORAGE_PREFIX}${photoId}`);
    return this.defaults();
  }

  // Backward compat for existing calls in Photos component
  getSettings(photoId: string): RawDevelopSettings {
    return this.getLocal(photoId);
  }

  renderPreview(photoId: string, settings?: RawDevelopSettings): Observable<Blob> {
    const payload = settings ? { settings: this.normalize(settings) } : {};
    return this.api.renderRawPreview(photoId, payload).pipe(catchError(() => of(new Blob())));
  }

  exportJpeg(photoId: string, settings?: RawDevelopSettings, quality = 90): Observable<Blob> {
    const payload = { settings: settings ? this.normalize(settings) : undefined, quality };
    return this.api.exportRawJpeg(photoId, payload).pipe(catchError(() => of(new Blob())));
  }

  listPresets(): Observable<RawPreset[]> {
    return this.api.listRawPresets().pipe(
      map((items) => (items || []).map((p) => ({ id: p.id, name: p.name, settings: this.normalize(p.settings) }))),
      catchError(() => of([]))
    );
  }

  createPreset(name: string, settings: RawDevelopSettings): Observable<RawPreset | null> {
    if (!name.trim()) return of(null);
    return this.api.createRawPreset({ name: name.trim(), settings: this.normalize(settings) }).pipe(
      map((p) => ({ id: p.id, name: p.name, settings: this.normalize(p.settings) })),
      catchError(() => of(null))
    );
  }

  deletePreset(presetId: string): Observable<void> {
    return this.api.deleteRawPreset(presetId).pipe(catchError(() => of(void 0)));
  }

  applyPreset(photoId: string, presetId: string): Observable<RawDevelopSettings> {
    return this.api.applyRawPreset(photoId, presetId).pipe(
      map((resp) => this.normalize(resp)),
      tap((settings) => this.write(`${STORAGE_PREFIX}${photoId}`, settings)),
      catchError(() => of(this.getLocal(photoId)))
    );
  }

  setPreset(settings: RawDevelopSettings) {
    this.write(PRESET_KEY, this.normalize(settings));
  }

  getPreset(): RawDevelopSettings | null {
    return this.read<RawDevelopSettings>(PRESET_KEY);
  }

  hasPreset(): boolean {
    return Boolean(localStorage.getItem(PRESET_KEY));
  }

  defaults(): RawDevelopSettings {
    return {
      exposure: 0,
      contrast: 0,
      highlights: 0,
      shadows: 0,
      whites: 0,
      blacks: 0,
      temperature: 0,
      tint: 0,
      vibrance: 0,
      saturation: 0,
      sharpening: 0,
      noiseReduction: 0,
      lensCorrection: false,
      profile: "standard"
    };
  }

  private getLocal(photoId: string): RawDevelopSettings {
    const stored = this.read<RawDevelopSettings>(`${STORAGE_PREFIX}${photoId}`);
    return stored ?? this.defaults();
  }

  private normalize(settings: Partial<RawDevelopSettings> | null | undefined): RawDevelopSettings {
    const base = this.defaults();
    const next = { ...base, ...(settings || {}) } as RawDevelopSettings;
    next.profile = this.normalizeProfile(next.profile);
    return next;
  }

  private normalizeProfile(profile?: RawProfile | string): RawProfile {
    const value = String(profile || "standard").toLowerCase();
    if (value === "portrait") return "portrait";
    if (value === "landscape") return "landscape";
    return "standard";
  }

  private read<T>(key: string): T | null {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }

  private write<T>(key: string, value: T) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // ignore storage errors
    }
  }
}
