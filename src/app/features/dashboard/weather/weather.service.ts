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
  pressure?: number;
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

type OpenMeteoGeocodeResult = {
  name?: string;
  country?: string;
  admin1?: string;
  latitude?: number;
  longitude?: number;
  timezone?: string;
};

type OpenMeteoGeocodeResponse = {
  results?: OpenMeteoGeocodeResult[];
};

type OpenMeteoForecastResponse = {
  latitude?: number;
  longitude?: number;
  timezone?: string;
  current?: {
    temperature_2m?: number;
    apparent_temperature?: number;
    weathercode?: number;
    is_day?: number;
    wind_speed_10m?: number;
    wind_direction_10m?: number;
    relative_humidity_2m?: number;
    surface_pressure?: number;
    time?: string;
  };
  hourly?: {
    time?: string[];
    temperature_2m?: number[];
    weathercode?: number[];
    surface_pressure?: number[];
  };
  daily?: {
    time?: string[];
    weathercode?: number[];
    temperature_2m_min?: number[];
    temperature_2m_max?: number[];
    precipitation_probability_max?: number[];
    sunrise?: string[];
    sunset?: string[];
  };
};

type NominatimSearchItem = {
  name?: string;
  lat?: string;
  lon?: string;
  latitude?: string;
  longitude?: string;
  address?: {
    city?: string;
    town?: string;
    village?: string;
    state?: string;
    region?: string;
    county?: string;
    country?: string;
  };
};

@Injectable({ providedIn: "root" })
export class WeatherService {
  private readonly cacheTtlMs = 10 * 60 * 1000;
  private readonly cachePrefix = "gg_weather_cache_v1_";

  constructor(private http: HttpClient) {}

  searchCity(query: string, language: "fr" | "en" = "fr"): Observable<WeatherCity[]> {
    const params = new HttpParams()
      .set("name", query)
      .set("count", "6")
      .set("language", language)
      .set("format", "json");
    return this.http
      .get<OpenMeteoGeocodeResponse>("https://geocoding-api.open-meteo.com/v1/search", { params })
      .pipe(
        map((resp) => (resp?.results || []).map(this.mapCity)),
        switchMap((items) => (items.length ? of(items) : this.searchCityOsm(query))),
        catchError(() => this.searchCityOsm(query))
      );
  }

  reverseGeocode(lat: number, lon: number, language: "fr" | "en" = "fr"): Observable<WeatherCity | null> {
    const params = new HttpParams()
      .set("latitude", String(lat))
      .set("longitude", String(lon))
      .set("language", language)
      .set("format", "json");
    return this.http
      .get<OpenMeteoGeocodeResponse>("https://geocoding-api.open-meteo.com/v1/reverse", { params })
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
      .set("hourly", "temperature_2m,weathercode,surface_pressure")
      .set("daily", "weathercode,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset")
      .set("timezone", "auto");

    return this.http.get<OpenMeteoForecastResponse>("https://api.open-meteo.com/v1/forecast", { params }).pipe(
      map((resp) => this.mapForecast(resp)),
      tap((value) => this.writeCache(cacheKey, value)),
      catchError(() => of({}))
    );
  }

  private mapCity = (item: OpenMeteoGeocodeResult): WeatherCity => ({
    name: item?.name ?? "",
    country: item?.country,
    admin1: item?.admin1,
    lat: Number(item?.latitude ?? 0),
    lon: Number(item?.longitude ?? 0),
    timezone: item?.timezone
  });

  private mapForecast(resp: OpenMeteoForecastResponse): WeatherForecast {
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

    const hourlyTimes = resp?.hourly?.time ?? [];
    const hourly: WeatherHourlyItem[] = hourlyTimes.map((time: string, idx: number) => ({
      time,
      temperature: resp?.hourly?.temperature_2m?.[idx] ?? 0,
      weatherCode: resp?.hourly?.weathercode?.[idx] ?? 0,
      pressure: resp?.hourly?.surface_pressure?.[idx]
    }));

    const dailyTimes = resp?.daily?.time ?? [];
    const daily: WeatherDailyItem[] = dailyTimes.map((time: string, idx: number) => ({
      time,
      weatherCode: resp?.daily?.weathercode?.[idx] ?? 0,
      tempMin: resp?.daily?.temperature_2m_min?.[idx] ?? 0,
      tempMax: resp?.daily?.temperature_2m_max?.[idx] ?? 0,
      rainChance: resp?.daily?.precipitation_probability_max?.[idx] ?? 0,
      sunrise: resp?.daily?.sunrise?.[idx],
      sunset: resp?.daily?.sunset?.[idx]
    }));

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
    return this.http.get<NominatimSearchItem[]>("https://nominatim.openstreetmap.org/search", { params }).pipe(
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
    return this.http.get<NominatimSearchItem>("https://nominatim.openstreetmap.org/reverse", { params }).pipe(
      map((item) => (item ? this.mapOsmCity(item) : null)),
      catchError(() => of(null))
    );
  }

  private mapOsmCity = (item: NominatimSearchItem): WeatherCity => {
    const address = item?.address || {};
    const name = address.city || address.town || address.village || address.state || item?.name || "";
    const admin1 = address.state || address.region || address.county;
    return {
      name,
      country: address.country,
      admin1,
      lat: Number(item?.lat ?? item?.latitude ?? 0),
      lon: Number(item?.lon ?? item?.longitude ?? 0)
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
