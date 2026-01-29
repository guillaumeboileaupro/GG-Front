import { HttpClient, HttpParams } from "@angular/common/http";
import { Injectable } from "@angular/core";
import { Observable, of, map, catchError, tap, switchMap } from "rxjs";

export type WeatherCurrent = {
  temperature?: number;
  feelsLike?: number;
  weatherCode?: number;
  isDay?: boolean;
  windSpeed?: number;
  windDirection?: number;
  humidity?: number;
  pressure?: number;
  time?: string;
};

export type WeatherHourlyItem = {
  time: string;
  temperature: number;
  weatherCode: number;
};

export type WeatherDailyItem = {
  time: string;
  weatherCode: number;
  tempMin: number;
  tempMax: number;
  rainChance: number;
  sunrise?: string;
  sunset?: string;
};

export type WeatherForecast = {
  latitude?: number;
  longitude?: number;
  timezone?: string;
  current?: WeatherCurrent;
  hourly?: WeatherHourlyItem[];
  daily?: WeatherDailyItem[];
};

export type WeatherCity = {
  name: string;
  country?: string;
  admin1?: string;
  lat: number;
  lon: number;
  timezone?: string;
};

type CacheEntry<T> = { ts: number; value: T };

@Injectable({ providedIn: "root" })
export class WeatherService {
  private readonly cacheTtlMs = 10 * 60 * 1000;
  private readonly cachePrefix = "gg_weather_cache_v1_";

  constructor(private http: HttpClient) {}

  searchCity(query: string): Observable<WeatherCity[]> {
    const params = new HttpParams()
      .set("name", query)
      .set("count", "6")
      .set("language", "fr")
      .set("format", "json");
    return this.http
      .get<any>("https://geocoding-api.open-meteo.com/v1/search", { params })
      .pipe(
        map((resp) => (resp?.results || []).map(this.mapCity)),
        switchMap((items) => (items.length ? of(items) : this.searchCityOsm(query))),
        catchError(() => this.searchCityOsm(query))
      );
  }

  reverseGeocode(lat: number, lon: number): Observable<WeatherCity | null> {
    const params = new HttpParams()
      .set("latitude", String(lat))
      .set("longitude", String(lon))
      .set("language", "fr")
      .set("format", "json");
    return this.http
      .get<any>("https://geocoding-api.open-meteo.com/v1/reverse", { params })
      .pipe(
        map((resp) => {
          const item = resp?.results?.[0];
          return item ? this.mapCity(item) : null;
        }),
        switchMap((item) => (item ? of(item) : this.reverseGeocodeOsm(lat, lon))),
        catchError(() => this.reverseGeocodeOsm(lat, lon))
      );
  }

  getForecast(lat: number, lon: number): Observable<WeatherForecast> {
    const cacheKey = `${this.cachePrefix}${lat.toFixed(3)}_${lon.toFixed(3)}`;
    const cached = this.readCache<WeatherForecast>(cacheKey);
    if (cached) return of(cached);

    const params = new HttpParams()
      .set("latitude", String(lat))
      .set("longitude", String(lon))
      .set(
        "current",
        "temperature_2m,apparent_temperature,weathercode,is_day,wind_speed_10m,wind_direction_10m,relative_humidity_2m,surface_pressure"
      )
      .set("hourly", "temperature_2m,weathercode")
      .set("daily", "weathercode,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset")
      .set("timezone", "auto");

    return this.http.get<any>("https://api.open-meteo.com/v1/forecast", { params }).pipe(
      map((resp) => this.mapForecast(resp)),
      tap((value) => this.writeCache(cacheKey, value)),
      catchError(() => of({}))
    );
  }

  private mapCity = (item: any): WeatherCity => ({
    name: item?.name ?? "",
    country: item?.country,
    admin1: item?.admin1,
    lat: item?.latitude,
    lon: item?.longitude,
    timezone: item?.timezone
  });

  private mapForecast(resp: any): WeatherForecast {
    const current = resp?.current
      ? {
          temperature: resp.current.temperature_2m,
          feelsLike: resp.current.apparent_temperature,
          weatherCode: resp.current.weathercode,
          isDay: resp.current.is_day === 1,
          windSpeed: resp.current.wind_speed_10m,
          windDirection: resp.current.wind_direction_10m,
          humidity: resp.current.relative_humidity_2m,
          pressure: resp.current.surface_pressure,
          time: resp.current.time
        }
      : undefined;

    const hourly: WeatherHourlyItem[] =
      resp?.hourly?.time?.map((time: string, idx: number) => ({
        time,
        temperature: resp.hourly.temperature_2m?.[idx],
        weatherCode: resp.hourly.weathercode?.[idx]
      })) ?? [];

    const daily: WeatherDailyItem[] =
      resp?.daily?.time?.map((time: string, idx: number) => ({
        time,
        weatherCode: resp.daily.weathercode?.[idx],
        tempMin: resp.daily.temperature_2m_min?.[idx],
        tempMax: resp.daily.temperature_2m_max?.[idx],
        rainChance: resp.daily.precipitation_probability_max?.[idx] ?? 0,
        sunrise: resp.daily.sunrise?.[idx],
        sunset: resp.daily.sunset?.[idx]
      })) ?? [];

    return {
      latitude: resp?.latitude,
      longitude: resp?.longitude,
      timezone: resp?.timezone,
      current,
      hourly,
      daily
    };
  }

  private searchCityOsm(query: string): Observable<WeatherCity[]> {
    const params = new HttpParams()
      .set("q", query)
      .set("format", "jsonv2")
      .set("addressdetails", "1")
      .set("limit", "6");
    return this.http.get<any[]>("https://nominatim.openstreetmap.org/search", { params }).pipe(
      map((items) => (items || []).map(this.mapOsmCity)),
      catchError(() => of([]))
    );
  }

  private reverseGeocodeOsm(lat: number, lon: number): Observable<WeatherCity | null> {
    const params = new HttpParams()
      .set("lat", String(lat))
      .set("lon", String(lon))
      .set("format", "jsonv2")
      .set("addressdetails", "1");
    return this.http.get<any>("https://nominatim.openstreetmap.org/reverse", { params }).pipe(
      map((item) => (item ? this.mapOsmCity(item) : null)),
      catchError(() => of(null))
    );
  }

  private mapOsmCity = (item: any): WeatherCity => {
    const address = item?.address || {};
    const name = address.city || address.town || address.village || address.state || item?.name || "";
    const admin1 = address.state || address.region || address.county;
    return {
      name,
      country: address.country,
      admin1,
      lat: parseFloat(item?.lat ?? item?.latitude ?? 0),
      lon: parseFloat(item?.lon ?? item?.longitude ?? 0)
    };
  };

  private readCache<T>(key: string): T | null {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as CacheEntry<T>;
      if (!parsed?.ts || Date.now() - parsed.ts > this.cacheTtlMs) return null;
      return parsed.value;
    } catch {
      return null;
    }
  }

  private writeCache<T>(key: string, value: T) {
    try {
      const entry: CacheEntry<T> = { ts: Date.now(), value };
      localStorage.setItem(key, JSON.stringify(entry));
    } catch {
      // ignore cache errors
    }
  }
}
