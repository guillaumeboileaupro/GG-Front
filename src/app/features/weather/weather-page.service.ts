import { Injectable } from "@angular/core";
import { Observable, of, tap } from "rxjs";
import { ApiService, WeatherResponseDto } from "../../core/api/api.service";

export type WeatherSearchQuery = {
  city?: string;
  country?: string;
  q?: string;
};

type WeatherCacheEntry = {
  expiresAtMs: number;
  payload: WeatherResponseDto;
};

@Injectable({ providedIn: "root" })
export class WeatherPageService {
  private readonly cacheTtlMs = 60 * 1000;
  private readonly cache = new Map<string, WeatherCacheEntry>();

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
      })
    );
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
}
