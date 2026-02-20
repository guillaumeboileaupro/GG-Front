import { Component, OnDestroy, OnInit } from "@angular/core";
import { DomSanitizer, SafeHtml } from "@angular/platform-browser";
import { Subscription } from "rxjs";
import { WEATHER_ICON_SVG, WeatherIconKey } from "./weather-icons";
import {
  WeatherCity,
  WeatherDailyItem,
  WeatherForecast,
  WeatherHourlyItem,
  WeatherService
} from "./weather.service";

import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { SnackbarService } from "../../../core/ui/snackbar.service";
import { I18nService } from "../../../core/utils/i18n.service";

@Component({
  selector: "app-weather-card",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "./weather.component.html",
  styleUrls: ["./weather.component.css"]
})
export class WeatherComponent implements OnInit, OnDestroy {
  loading = false;
  error = "";
  current: WeatherForecast["current"] | null = null;
  hourly: WeatherHourlyItem[] = [];
  daily: WeatherDailyItem[] = [];
  locationLabel = "";
  timezone = "UTC";
  localTimeLabel = "";
  iconKey: WeatherIconKey = "cloudy";
  iconLabel = "";
  readonly WEATHER_ICON_SVG = WEATHER_ICON_SVG;
  sunriseLabel = "";
  sunsetLabel = "";
  highAccuracy = false;
  usingDeviceLocation = true;
  resolvingLocation = false;
  locationAccuracyMeters: number | null = null;
  currentCoords: { lat: number; lon: number } | null = null;

  pickerOpen = false;
  query = "";
  suggestions: WeatherCity[] = [];
  searchLoading = false;
  searchError = "";
  recent: WeatherCity[] = [];
  favorites: WeatherCity[] = [];
  selected?: WeatherCity;
  private clockTimer?: number;
  private searchTimer?: number;
  private localeSub?: Subscription;


  private iconCache: Record<string, SafeHtml> = {};

  constructor(
    private weather: WeatherService,
    private snack: SnackbarService,
    private sanitizer: DomSanitizer,
    public i18n: I18nService
  ) {}

  ngOnInit(): void {
    this.loadStorage();
    this.updateLocale();
    if (this.selected) {
      this.loadForCity(this.selected);
    } else {
      this.useCurrentLocation();
    }
    this.localeSub = this.i18n.locale$.subscribe(() => this.updateLocale());
  }

  ngOnDestroy(): void {
    if (this.clockTimer) window.clearInterval(this.clockTimer);
    if (this.searchTimer) window.clearTimeout(this.searchTimer);
    this.localeSub?.unsubscribe();
  }

  openPicker() {
    this.pickerOpen = true;
    this.searchError = "";
    this.suggestions = [];
  }

  closePicker() {
    this.pickerOpen = false;
    this.query = "";
    this.suggestions = [];
  }

  useCurrentLocation() {
    if (!navigator.geolocation) {
      this.error = this.i18n.t("weather.error.geoUnavailable");
      return;
    }
    this.loading = true;
    this.resolvingLocation = true;
    this.usingDeviceLocation = true;
    this.locationAccuracyMeters = null;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        this.locationAccuracyMeters = Number.isFinite(pos.coords.accuracy) ? Math.round(pos.coords.accuracy) : null;
        this.resolvingLocation = false;
        this.fetchWeather(latitude, longitude, true);
      },
      () => {
        this.loading = false;
        this.resolvingLocation = false;
        this.error = this.i18n.t("weather.error.geoDenied");
      },
      { enableHighAccuracy: this.highAccuracy, timeout: this.highAccuracy ? 15000 : 8000 }
    );
  }

  onHighAccuracyToggle() {
    this.snack.show(
      this.highAccuracy ? this.i18n.t("weather.status.precisionEnabled") : this.i18n.t("weather.status.precisionDisabled"),
      "info"
    );
    if (this.usingDeviceLocation) {
      this.useCurrentLocation();
    }
  }

  private loadForCity(city: WeatherCity) {
    this.locationLabel = this.formatCity(city);
    this.currentCoords = { lat: city.lat, lon: city.lon };
    this.fetchWeather(city.lat, city.lon, false, city.timezone);
  }

  onQueryChange() {
    const value = this.query.trim();
    if (this.searchTimer) window.clearTimeout(this.searchTimer);
    if (value.length < 2) {
      this.suggestions = [];
      return;
    }
    this.searchTimer = window.setTimeout(() => this.searchCity(value), 350);
  }

  searchCity(query: string) {
    this.searchLoading = true;
    this.searchError = "";
    this.weather.searchCity(query, this.i18n.getLocale()).subscribe({
      next: (items) => {
        this.suggestions = items || [];
        this.searchLoading = false;
        if (!items.length) this.searchError = this.i18n.t("weather.error.cityNotFound");
      },
      error: () => {
        this.searchLoading = false;
        this.searchError = this.i18n.t("weather.error.searchUnavailable");
      }
    });
  }

  selectCity(city: WeatherCity) {
    this.selected = city;
    this.locationLabel = this.formatCity(city);
    this.currentCoords = { lat: city.lat, lon: city.lon };
    this.persistRecent(city);
    this.closePicker();
    this.usingDeviceLocation = false;
    this.locationAccuracyMeters = null;
    this.fetchWeather(city.lat, city.lon, false, city.timezone);
  }

  toggleFavorite(city: WeatherCity) {
    const exists = this.favorites.find((item) => item.lat === city.lat && item.lon === city.lon);
    if (exists) {
      this.favorites = this.favorites.filter((item) => !(item.lat === city.lat && item.lon === city.lon));
      this.snack.show(this.i18n.t("weather.status.favoriteRemoved"), "info");
    } else {
      this.favorites = [...this.favorites, city];
      this.snack.show(this.i18n.t("weather.status.favoriteAdded"), "success");
    }
    this.saveStorage();
  }

  selectRecent(city: WeatherCity) {
    this.selected = city;
    this.locationLabel = this.formatCity(city);
    this.currentCoords = { lat: city.lat, lon: city.lon };
    this.usingDeviceLocation = false;
    this.locationAccuracyMeters = null;
    this.fetchWeather(city.lat, city.lon, false, city.timezone);
  }

  isFavorite(city: WeatherCity) {
    return this.favorites.some((item) => item.lat === city.lat && item.lon === city.lon);
  }


  private fetchWeather(lat: number, lon: number, resolveCity: boolean, tz?: string) {
    this.loading = true;
    this.error = "";
    this.currentCoords = { lat, lon };
    const load = () => {
      this.weather.getForecast(lat, lon).subscribe({
        next: (forecast) => {
          this.loading = false;
          this.applyForecast(forecast, tz);
        },
        error: () => {
          this.loading = false;
          this.error = this.i18n.t("weather.error.unavailable");
        }
      });
    };

    if (resolveCity) {
      this.weather.reverseGeocode(lat, lon, this.i18n.getLocale()).subscribe({
        next: (city) => {
          if (city) {
            this.selected = city;
            this.locationLabel = this.formatCity(city);
            this.persistRecent(city);
          } else {
            this.locationLabel = this.currentLocationLabel();
          }
          load();
        },
        error: () => {
          this.locationLabel = this.currentLocationLabel();
          load();
        }
      });
    } else {
      load();
    }
  }

  private applyForecast(forecast: WeatherForecast, tz?: string) {
    this.current = forecast.current ?? null;
    this.timezone = tz || forecast.timezone || "UTC";
    this.hourly = this.pickNextHours(forecast.hourly || []);
    this.daily = (forecast.daily || []).slice(0, 7);
    const mapped = this.mapWeatherCode(forecast.current?.weatherCode, forecast.current?.isDay);
    this.iconKey = mapped.icon;
    this.iconLabel = mapped.label;
    const today = this.daily[0];
    this.sunriseLabel = today?.sunrise ? this.formatTime(today.sunrise) : "";
    this.sunsetLabel = today?.sunset ? this.formatTime(today.sunset) : "";
    this.startClock(this.timezone);
  }

  private pickNextHours(items: WeatherHourlyItem[]) {
    const now = Date.now();
    return items.filter((item) => new Date(item.time).getTime() >= now).slice(0, 14);
  }

  mapWeatherCode(code?: number, isDay?: boolean): { icon: WeatherIconKey; label: string } {
    if (code === undefined || code === null) {
      return { icon: "cloudy" as WeatherIconKey, label: this.i18n.t("weather.condition.unknown") };
    }
    if ([0].includes(code)) {
      return {
        icon: isDay === false ? "clear-night" : "clear",
        label: this.i18n.t(isDay === false ? "weather.condition.clearNight" : "weather.condition.clearDay")
      };
    }
    if ([1, 2].includes(code)) {
      return {
        icon: isDay === false ? "partly-cloudy-night" : "partly-cloudy",
        label: this.i18n.t(isDay === false ? "weather.condition.partlyCloudyNight" : "weather.condition.partlyCloudy")
      };
    }
    if ([3].includes(code)) return { icon: "cloudy" as WeatherIconKey, label: this.i18n.t("weather.condition.cloudy") };
    if ([45, 48].includes(code)) return { icon: "fog" as WeatherIconKey, label: this.i18n.t("weather.condition.fog") };
    if ([51, 53, 55, 56, 57].includes(code)) {
      return { icon: "drizzle" as WeatherIconKey, label: this.i18n.t("weather.condition.drizzle") };
    }
    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) {
      return { icon: "rain" as WeatherIconKey, label: this.i18n.t("weather.condition.rain") };
    }
    if ([71, 73, 75, 77].includes(code)) {
      return { icon: "snow" as WeatherIconKey, label: this.i18n.t("weather.condition.snow") };
    }
    if ([95, 96, 99].includes(code)) {
      return { icon: "thunderstorm" as WeatherIconKey, label: this.i18n.t("weather.condition.thunderstorm") };
    }
    return { icon: "cloudy" as WeatherIconKey, label: this.i18n.t("weather.condition.unknown") };
  }

  iconSvg() {
    return this.iconSafe(this.iconKey);
  }

  iconSafe(icon: WeatherIconKey) {
    if (!this.iconCache[icon]) {
      // Safe source: local static icon map, not user-provided HTML.
      this.iconCache[icon] = this.sanitizer.bypassSecurityTrustHtml(WEATHER_ICON_SVG[icon]);
    }
    return this.iconCache[icon];
  }

  formatCity(city: WeatherCity) {
    if (!city) return this.currentLocationLabel();
    const parts = [city.name];
    if (city.admin1) parts.push(city.admin1);
    if (city.country) parts.push(city.country);
    return parts.join(", ");
  }

  formatHour(time: string) {
    return new Intl.DateTimeFormat(this.resolveLocale(), { hour: "2-digit", minute: "2-digit" }).format(new Date(time));
  }

  formatDay(time: string) {
    return new Intl.DateTimeFormat(this.resolveLocale(), { weekday: "short" }).format(new Date(time));
  }

  formatTime(time: string) {
    return new Intl.DateTimeFormat(this.resolveLocale(), {
      timeZone: this.timezone,
      hour: "2-digit",
      minute: "2-digit"
    }).format(new Date(time));
  }

  isDayForTime(time: string) {
    const dayKey = time.slice(0, 10);
    const match = this.daily.find((item) => item.time === dayKey);
    if (!match?.sunrise || !match?.sunset) return undefined;
    const value = new Date(time).getTime();
    const sunrise = new Date(match.sunrise).getTime();
    const sunset = new Date(match.sunset).getTime();
    return value >= sunrise && value <= sunset;
  }

  rainClass(p?: number | null): string {
    const v = Number(p ?? 0);
    if (v >= 70) return "rain-high";
    if (v >= 30) return "rain-mid";
    return "rain-low";
  }

  formatRainChance(value: number) {
    const rounded = Math.round(value);
    return this.i18n.t("weather.rainChance", undefined, { value: rounded });
  }

  precisionModeLabel() {
    return this.highAccuracy ? this.i18n.t("weather.precision.mode.high") : this.i18n.t("weather.precision.mode.low");
  }
  
  meteoblueUrl() {
    const query = this.currentCoords
      ? `${this.currentCoords.lat.toFixed(4)},${this.currentCoords.lon.toFixed(4)}`
      : this.locationLabel || "meteo";
    const locale = this.i18n.getLocale() === "en" ? "en" : "fr";
    return `https://www.meteoblue.com/${locale}/weather/search?query=${encodeURIComponent(query)}`;
  }

  private startClock(timezone: string) {
    if (this.clockTimer) window.clearInterval(this.clockTimer);
    const formatter = new Intl.DateTimeFormat(this.resolveLocale(), {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
      weekday: "long",
      day: "2-digit",
      month: "long"
    });
    const tick = () => (this.localTimeLabel = formatter.format(new Date()));
    tick();
    this.clockTimer = window.setInterval(tick, 60 * 1000);
  }

  private resolveLocale() {
    return this.i18n.getLocale() === "en" ? "en-US" : "fr-FR";
  }

  private currentLocationLabel() {
    return this.i18n.t("weather.location.current");
  }

  private updateLocale() {
    this.locationLabel = this.selected ? this.formatCity(this.selected) : this.currentLocationLabel();
    const mapped = this.mapWeatherCode(this.current?.weatherCode, this.current?.isDay);
    this.iconKey = mapped.icon;
    this.iconLabel = mapped.label;
    if (this.timezone) {
      this.startClock(this.timezone);
    }
  }

  private loadStorage() {
    this.recent = this.readList("gg_weather_recent");
    this.favorites = this.readList("gg_weather_favorites");
    const selected = this.readList("gg_weather_selected")[0];
    this.selected = selected;
    if (selected) this.locationLabel = this.formatCity(selected);
  }

  private saveStorage() {
    this.writeList("gg_weather_recent", this.recent);
    this.writeList("gg_weather_favorites", this.favorites);
    this.writeList("gg_weather_selected", this.selected ? [this.selected] : []);
  }

  private persistRecent(city: WeatherCity) {
    this.recent = [city, ...this.recent.filter((item) => item.lat !== city.lat || item.lon !== city.lon)].slice(0, 6);
    this.saveStorage();
  }

  private readList(key: string): WeatherCity[] {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as WeatherCity[]) : [];
    } catch {
      return [];
    }
  }

  private writeList(key: string, value: WeatherCity[]) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // ignore
    }
  }

}
