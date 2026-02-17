import { Injectable } from "@angular/core";
import { Observable, of, tap } from "rxjs";
import { ApiService, WeatherResponseDto } from "../../core/api/api.service";

export type WeatherSearchQuery = {
  city?: string;
  country?: string;
  q?: string;
};

export type WeatherHistoryEntry = {
  label: string;
  city?: string;
  country?: string;
  q?: string;
  ts: number;
};

type WeatherCacheEntry = {
  expiresAtMs: number;
  payload: WeatherResponseDto;
};

@Injectable({ providedIn: "root" })
export class WeatherPageService {
  private readonly cacheTtlMs = 60 * 1000;
  private readonly cache = new Map<string, WeatherCacheEntry>();
  private readonly historyKey = "pc_weather_history_v1";
  private readonly historyLimit = 10;

  constructor(private api: ApiService) {}

  load(query: WeatherSearchQuery = {}): Observable<WeatherResponseDto> {
    const normalized = this.normalizeQuery(query);
    const key = this.cacheKey(normalized);
    const now = Date.now();

    const cached = this.cache.get(key);
    if (cached && cached.expiresAtMs > now) {
      return of(cached.payload);
    }

    return this.api.getWeather(normalized).pipe(
      tap((payload) => {
        this.cache.set(key, {
          expiresAtMs: Date.now() + this.cacheTtlMs,
          payload
        });
        this.pushHistory(normalized, payload);
      })
    );
  }

  getHistory(): WeatherHistoryEntry[] {
    try {
      const raw = localStorage.getItem(this.historyKey);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as WeatherHistoryEntry[];
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((item) => item && typeof item.label === "string")
        .slice(0, this.historyLimit);
    } catch {
      return [];
    }
  }

  removeHistoryItem(ts: number) {
    const next = this.getHistory().filter((entry) => entry.ts !== ts);
    this.saveHistory(next);
  }

  clearHistory() {
    this.saveHistory([]);
  }

  private normalizeQuery(query: WeatherSearchQuery): WeatherSearchQuery {
    const city = (query.city || "").trim();
    const country = (query.country || "").trim();
    const q = (query.q || "").trim();

    if (q) {
      return { q };
    }
    if (city && country) {
      return { city, country };
    }
    if (city) {
      return { city };
    }
    return {};
  }

  private cacheKey(query: WeatherSearchQuery): string {
    return `${query.q || ""}|${query.city || ""}|${query.country || ""}`.toLowerCase();
  }

  private pushHistory(query: WeatherSearchQuery, payload: WeatherResponseDto) {
    const city = payload.location?.name || query.city || "";
    const country = payload.location?.country || query.country || "";
    const q = query.q;
    const label = city ? `${city}${country ? `, ${country}` : ""}` : (q || "Unknown");
    const entry: WeatherHistoryEntry = {
      label,
      city: city || undefined,
      country: country || undefined,
      q: q || undefined,
      ts: Date.now()
    };
    const history = this.getHistory().filter((item) => item.label.toLowerCase() !== label.toLowerCase());
    history.unshift(entry);
    this.saveHistory(history.slice(0, this.historyLimit));
  }

  private saveHistory(history: WeatherHistoryEntry[]) {
    try {
      localStorage.setItem(this.historyKey, JSON.stringify(history.slice(0, this.historyLimit)));
    } catch {
      // ignore
    }
  }
}
