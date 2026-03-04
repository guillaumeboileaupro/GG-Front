import { CommonModule } from "@angular/common";
import { Component } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { WeatherForecastDayDto, WeatherHourDto, WeatherResponseDto } from "../../core/api/api.service";
import { I18nService } from "../../core/utils/i18n.service";
import { WeatherHistoryEntry, WeatherPageService, WeatherSearchQuery } from "./weather-page.service";

type DayStats = {
  avgTempC: number;
  avgFeelslikeC: number;
  avgWindKph: number;
  maxWindKph: number;
  maxGustKph: number;
  avgHumidity: number;
  totalPrecipMm: number;
  avgPressureMb: number;
  maxUv: number;
  avgCloud: number;
  avgVisibilityKm: number;
  chanceOfRain: number;
};

type ChartBar = {
  x: number;
  y: number;
  width: number;
  height: number;
  value: number;
};

type AxisTick = {
  x: number;
  y: number;
  label: string;
  anchor?: "start" | "middle" | "end";
};

type ChartAxisModel = {
  unit: string;
  yTicks: AxisTick[];
  xTicks: AxisTick[];
};

type WindVectorMarker = {
  x: number;
  y: number;
  angle: number;
  label: string;
};

@Component({
  selector: "app-weather-page",
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: "./weather-page.component.html",
  styleUrls: ["./weather-page.component.css"]
})
export class WeatherPageComponent {
  city = "";
  country = "";

  loading = false;
  geolocating = false;
  hasLoaded = false;
  error = "";
  weather: WeatherResponseDto | null = null;
  selectedDay: WeatherForecastDayDto | null = null;
  selectedDayStats: DayStats | null = null;
  lastQuery: WeatherSearchQuery = {};
  history: WeatherHistoryEntry[] = [];

  readonly chartWidth = 860;
  readonly chartHeight = 220;
  readonly chartPaddingLeft = 32;
  readonly chartPaddingRight = 12;
  readonly chartPaddingTop = 16;
  readonly chartPaddingBottom = 28;
  readonly chartAxisLeft = this.chartPaddingLeft;
  readonly chartAxisRight = this.chartWidth - this.chartPaddingRight;
  readonly chartAxisTop = this.chartPaddingTop;
  readonly chartAxisBottom = this.chartHeight - this.chartPaddingBottom;

  temperaturePath = "";
  feelslikePath = "";
  windPath = "";
  gustPath = "";
  precipChancePath = "";
  precipitationBars: ChartBar[] = [];
  temperatureAxis: ChartAxisModel = this.emptyAxis("°C");
  precipitationAxis: ChartAxisModel = this.emptyAxis("mm");
  windAxis: ChartAxisModel = this.emptyAxis("km/h");
  windDirectionMarkers: WindVectorMarker[] = [];
  windCompassAngle = 0;
  windCompassLabel = "-";
  referenceHourLabel = "--:--";
  referenceTempC: number | null = null;
  referenceFeelslikeC: number | null = null;
  referencePrecipMm: number | null = null;
  referenceWindKph: number | null = null;
  referenceGustKph: number | null = null;
  referenceWindDir = "-";
  nowMarkerX: number | null = null;
  hoverMarkerX: number | null = null;

  temperatureMin = 0;
  temperatureMax = 0;
  windMax = 0;
  precipMax = 0;

  constructor(private weatherService: WeatherPageService, public i18n: I18nService) {}

  ngOnInit() {
    this.history = this.weatherService.getHistory();
    this.useDefaultLocation();
  }

  get forecastDays(): WeatherForecastDayDto[] {
    return this.weather?.forecast?.days || [];
  }

  search() {
    const city = this.city.trim();
    const country = this.country.trim();
    if (!city && !country) {
      this.error = "";
      this.useDefaultLocation();
      return;
    }
    if (!city) {
      this.error = this.i18n.t("weatherPage.error.missingQuery");
      return;
    }
    this.load({ city, country: country || undefined });
  }

  useDefaultLocation() {
    this.load({});
  }

  useMyLocation() {
    if (this.loading || this.geolocating) return;
    if (!("geolocation" in navigator)) {
      this.error = this.i18n.t("weatherPage.error.geolocationUnsupported");
      return;
    }
    this.geolocating = true;
    this.error = "";
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(5));
        const lon = Number(position.coords.longitude.toFixed(5));
        this.geolocating = false;
        this.load({ q: `${lat},${lon}` });
      },
      (geoError) => {
        this.geolocating = false;
        if (geoError.code === 1) {
          this.error = this.i18n.t("weatherPage.error.geolocationDenied");
          return;
        }
        if (geoError.code === 3) {
          this.error = this.i18n.t("weatherPage.error.geolocationTimeout");
          return;
        }
        this.error = this.i18n.t("weatherPage.error.geolocationFailed");
      },
      { timeout: 10000, maximumAge: 300000, enableHighAccuracy: false }
    );
  }

  retry() {
    this.load(this.lastQuery);
  }

  applyHistory(entry: WeatherHistoryEntry) {
    this.city = entry.city || "";
    this.country = entry.country || "";
    this.load({
      city: entry.city,
      country: entry.country,
      q: entry.q
    });
  }

  removeHistory(entry: WeatherHistoryEntry) {
    this.weatherService.removeHistoryItem(entry.ts);
    this.history = this.weatherService.getHistory();
  }

  clearHistory() {
    this.weatherService.clearHistory();
    this.history = [];
  }

  trackForecast = (_: number, day: WeatherForecastDayDto) => day.date;
  trackHour = (_: number, hour: WeatherHourDto) => hour.time;

  get westCardinalLabel(): string {
    return this.i18n.getLocale().toLowerCase().startsWith("fr") ? "O" : "W";
  }

  locationLabel(name?: string | null): string {
    const value = (name || "").trim();
    if (!value) return "-";
    return this.isCurrentLocation(value) ? this.i18n.t("weather.location.current") : value;
  }

  historyLabel(entry: WeatherHistoryEntry): string {
    const label = (entry?.label || "").trim();
    if (label && this.isCurrentLocation(label)) {
      return this.i18n.t("weather.location.current");
    }
    if (!label && entry?.q && entry.q.includes(",")) {
      return this.i18n.t("weather.location.current");
    }
    return label || "-";
  }

  selectDay(day: WeatherForecastDayDto) {
    const days = this.forecastDays;
    const index = days.findIndex((item) => item.date === day.date);
    if (index >= 0) {
      this.selectDayByIndex(index);
    }
  }

  onChartMouseMove(event: MouseEvent, day: WeatherForecastDayDto) {
    const hours = day.hours || [];
    if (!hours.length) return;
    const index = this.resolveHoverIndex(event, hours.length);
    if (index === null) return;
    const hour = hours[index];
    if (!hour) return;
    this.hoverMarkerX = this.xAt(index, hours.length);
    this.setReferenceFromHour(hour);
  }

  onChartMouseLeave(day: WeatherForecastDayDto) {
    this.hoverMarkerX = null;
    this.updateReferenceValues(day, day.hours || []);
  }

  onForecastKeydown(event: KeyboardEvent) {
    if (!this.selectedDay || !this.forecastDays.length) return;
    const currentIndex = this.forecastDays.findIndex((item) => item.date === this.selectedDay?.date);
    if (currentIndex < 0) return;

    if (event.key === "ArrowRight") {
      event.preventDefault();
      this.selectDayByIndex(Math.min(this.forecastDays.length - 1, currentIndex + 1));
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      this.selectDayByIndex(Math.max(0, currentIndex - 1));
    }
  }

  isSelectedDay(day: WeatherForecastDayDto): boolean {
    return this.selectedDay?.date === day.date;
  }

  formatDay(date: string): string {
    if (!date) return "-";
    return new Intl.DateTimeFormat(this.i18n.getLocale(), {
      weekday: "short",
      day: "2-digit",
      month: "short"
    }).format(new Date(date));
  }

  formatDayLong(date: string): string {
    if (!date) return "-";
    return new Intl.DateTimeFormat(this.i18n.getLocale(), {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric"
    }).format(new Date(date));
  }

  formatHour(time: string): string {
    if (!time) return "--:--";
    const timePart = time.includes(" ") ? time.split(" ")[1] : time;
    return timePart.slice(0, 5);
  }

  iconForCondition(code: number): string {
    if ([1000].includes(code)) return "light_mode";
    if ([1003, 1006].includes(code)) return "partly_cloudy_day";
    if ([1009, 1030, 1135, 1147].includes(code)) return "cloud";
    if ([1063, 1150, 1153, 1180, 1183, 1186, 1189, 1192, 1195, 1240, 1243].includes(code)) return "rainy";
    if ([1066, 1069, 1072, 1114, 1117, 1210, 1213, 1216, 1219, 1222, 1225, 1255, 1258].includes(code)) return "ac_unit";
    if ([1087, 1273, 1276, 1279, 1282].includes(code)) return "thunderstorm";
    return "wb_cloudy";
  }

  private load(query: WeatherSearchQuery) {
    this.loading = true;
    this.error = "";
    this.lastQuery = query;

    this.weatherService.load(query).subscribe({
      next: (resp) => {
        this.loading = false;
        this.geolocating = false;
        this.hasLoaded = true;
        this.weather = resp;
        this.history = this.weatherService.getHistory();

        const days = resp.forecast?.days || [];
        if (days.length) {
          this.selectDayByIndex(0);
        } else {
          this.selectedDay = null;
          this.selectedDayStats = null;
          this.resetCharts();
        }

        this.city = resp.location?.name || query.city || "";
        this.country = resp.location?.country || query.country || "";
      },
      error: (err: Error) => {
        this.loading = false;
        this.geolocating = false;
        this.weather = null;
        this.selectedDay = null;
        this.selectedDayStats = null;
        this.resetCharts();
        if (this.isMissingLocationQueryError(err, query)) {
          this.error = "";
          this.hasLoaded = false;
          return;
        }
        this.hasLoaded = true;
        this.error = this.resolveErrorMessage(err);
      }
    });
  }

  private isMissingLocationQueryError(err: Error, query: WeatherSearchQuery): boolean {
    if (query.city || query.country || query.q) return false;
    const message = (err?.message || "").toLowerCase();
    return message.includes("missing location query") || message.includes("provide city/country or q");
  }

  private isCurrentLocation(value: string): boolean {
    const normalized = value.trim().toLowerCase();
    return normalized === "current location" || normalized === "position actuelle";
  }

  private selectDayByIndex(index: number) {
    const days = this.forecastDays;
    if (!days.length || index < 0 || index >= days.length) {
      this.selectedDay = null;
      this.selectedDayStats = null;
      this.resetCharts();
      return;
    }

    this.selectedDay = days[index];
    this.selectedDayStats = this.computeDayStats(days[index]);
    this.buildCharts(days[index]);
  }

  private computeDayStats(day: WeatherForecastDayDto): DayStats {
    const hours = day.hours || [];
    if (!hours.length) {
      return {
        avgTempC: day.day.avgC,
        avgFeelslikeC: day.day.avgC,
        avgWindKph: day.day.maxWindKph,
        maxWindKph: day.day.maxWindKph,
        maxGustKph: day.day.maxWindKph,
        avgHumidity: day.day.avgHumidity,
        totalPrecipMm: day.day.totalPrecipMm,
        avgPressureMb: 0,
        maxUv: day.day.uv,
        avgCloud: 0,
        avgVisibilityKm: 0,
        chanceOfRain: day.day.chanceOfRain
      };
    }

    return {
      avgTempC: this.average(hours.map((h) => h.tempC)),
      avgFeelslikeC: this.average(hours.map((h) => h.feelslikeC)),
      avgWindKph: this.average(hours.map((h) => h.windKph)),
      maxWindKph: this.max(hours.map((h) => h.windKph)),
      maxGustKph: this.max(hours.map((h) => h.gustKph)),
      avgHumidity: this.average(hours.map((h) => h.humidity)),
      totalPrecipMm: this.sum(hours.map((h) => h.precipMm)),
      avgPressureMb: this.average(hours.map((h) => h.pressureMb)),
      maxUv: this.max(hours.map((h) => h.uv)),
      avgCloud: this.average(hours.map((h) => h.cloud)),
      avgVisibilityKm: this.average(hours.map((h) => h.visKm)),
      chanceOfRain: day.day.chanceOfRain
    };
  }

  private buildCharts(day: WeatherForecastDayDto) {
    const hours = day.hours || [];
    if (!hours.length) {
      this.resetCharts();
      return;
    }

    const tempValues = hours.map((h) => h.tempC);
    const feelsValues = hours.map((h) => h.feelslikeC);
    const windValues = hours.map((h) => h.windKph);
    const gustValues = hours.map((h) => h.gustKph);
    const precipValues = hours.map((h) => h.precipMm);
    const rainChanceValues = hours.map((h) => h.chanceOfRain);

    const tempMin = Math.min(...tempValues, ...feelsValues);
    const tempMax = Math.max(...tempValues, ...feelsValues);
    const windMax = Math.max(...windValues, ...gustValues, 1);
    const precipMax = Math.max(...precipValues, 1);

    this.temperatureMin = Number(tempMin.toFixed(1));
    this.temperatureMax = Number(tempMax.toFixed(1));
    this.windMax = Number(windMax.toFixed(1));
    this.precipMax = Number(precipMax.toFixed(1));

    this.temperaturePath = this.buildLinePath(tempValues, tempMin, tempMax);
    this.feelslikePath = this.buildLinePath(feelsValues, tempMin, tempMax);
    this.windPath = this.buildLinePath(windValues, 0, windMax);
    this.gustPath = this.buildLinePath(gustValues, 0, windMax);
    this.precipitationBars = this.buildBarSeries(precipValues, precipMax);
    this.precipChancePath = this.buildLinePath(rainChanceValues, 0, 100);
    const xTicks = this.buildHourTicks(hours);
    this.temperatureAxis = this.buildAxis(tempMin, tempMax, "°C", xTicks);
    this.precipitationAxis = this.buildAxis(0, precipMax, "mm", xTicks);
    this.windAxis = this.buildAxis(0, windMax, "km/h", xTicks);
    this.windDirectionMarkers = this.buildWindDirectionMarkers(hours);
    this.updateWindCompass(hours);
    this.updateReferenceValues(day, hours);
    this.hoverMarkerX = null;
    this.nowMarkerX = this.buildNowMarkerX(day, hours);
  }

  private updateReferenceValues(day: WeatherForecastDayDto, hours: WeatherHourDto[]) {
    const reference = this.selectReferenceHour(day, hours);
    if (!reference) {
      this.referenceHourLabel = "--:--";
      this.referenceTempC = null;
      this.referenceFeelslikeC = null;
      this.referencePrecipMm = null;
      this.referenceWindKph = null;
      this.referenceGustKph = null;
      this.referenceWindDir = "-";
      return;
    }
    this.setReferenceFromHour(reference);
  }

  private selectReferenceHour(day: WeatherForecastDayDto, hours: WeatherHourDto[]): WeatherHourDto | null {
    if (!hours.length) return null;

    const now = this.weather?.location?.tz ? this.getCurrentTimeInTimezone(this.weather.location.tz) : null;
    if (now && now.date === day.date) {
      const target = now.hour + now.minute / 60;
      let selected = hours[0];
      let bestDelta = Number.POSITIVE_INFINITY;
      for (const hour of hours) {
        const hourValue = Number.isFinite(hour.hour) ? hour.hour : this.extractHourFromTime(hour.time);
        const delta = Math.abs(hourValue - target);
        if (delta < bestDelta) {
          bestDelta = delta;
          selected = hour;
        }
      }
      return selected;
    }

    const fallbackIndex = Math.min(hours.length - 1, 12);
    return hours[fallbackIndex];
  }

  private buildWindDirectionMarkers(hours: WeatherHourDto[]): WindVectorMarker[] {
    if (!hours.length) return [];
    if (hours.length === 1) {
      const only = hours[0];
      return [
        {
          x: this.xAt(0, 1),
          y: this.chartAxisBottom - 12,
          angle: this.directionToDegrees(only?.windDir),
          label: only?.windDir || "-"
        }
      ];
    }

    const desired = Math.min(8, hours.length);
    const step = Math.max(1, Math.floor((hours.length - 1) / (desired - 1)));
    const indexes: number[] = [];
    for (let index = 0; index < hours.length; index += step) {
      indexes.push(index);
    }
    const lastIndex = hours.length - 1;
    if (indexes[indexes.length - 1] !== lastIndex) {
      indexes.push(lastIndex);
    }

    return indexes.map((index) => {
      const hour = hours[index];
      return {
        x: this.xAt(index, hours.length),
        y: this.chartAxisBottom - 12,
        angle: this.directionToDegrees(hour?.windDir),
        label: hour?.windDir || "-"
      };
    });
  }

  private directionToDegrees(direction: string | undefined): number {
    const value = (direction || "").trim().toUpperCase();
    const map: Record<string, number> = {
      N: 0,
      NNE: 22.5,
      NE: 45,
      ENE: 67.5,
      E: 90,
      ESE: 112.5,
      SE: 135,
      SSE: 157.5,
      S: 180,
      SSW: 202.5,
      SW: 225,
      WSW: 247.5,
      W: 270,
      WNW: 292.5,
      NW: 315,
      NNW: 337.5
    };
    if (value in map) return map[value];
    const numeric = Number(value.replace(/[^0-9.+-]/g, ""));
    if (Number.isFinite(numeric)) {
      return ((numeric % 360) + 360) % 360;
    }
    return 0;
  }

  private updateWindCompass(hours: WeatherHourDto[]) {
    if (!hours.length) {
      this.windCompassAngle = 0;
      this.windCompassLabel = "-";
      return;
    }

    let x = 0;
    let y = 0;
    let weightTotal = 0;

    for (const hour of hours) {
      const degree = this.directionToDegrees(hour?.windDir);
      const radians = (degree * Math.PI) / 180;
      const weight = Math.max(0.2, Number.isFinite(hour?.windKph) ? hour.windKph : 0.2);
      x += Math.sin(radians) * weight;
      y += Math.cos(radians) * weight;
      weightTotal += weight;
    }

    if (!weightTotal || (Math.abs(x) < 0.0001 && Math.abs(y) < 0.0001)) {
      const fallback = this.directionToDegrees(hours[0]?.windDir);
      this.windCompassAngle = fallback;
      this.windCompassLabel = this.localizeDirection(this.degreesToDirection(fallback));
      return;
    }

    const angle = (((Math.atan2(x, y) * 180) / Math.PI) % 360 + 360) % 360;
    this.windCompassAngle = Number(angle.toFixed(1));
    this.windCompassLabel = this.localizeDirection(this.degreesToDirection(angle));
  }

  private degreesToDirection(angle: number): string {
    const directions = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
    const index = Math.round((((angle % 360) + 360) % 360) / 22.5) % 16;
    return directions[index];
  }

  private localizeDirection(direction: string): string {
    if (!this.i18n.getLocale().toLowerCase().startsWith("fr")) return direction;
    return direction.replaceAll("W", "O");
  }

  private buildNowMarkerX(day: WeatherForecastDayDto, hours: WeatherHourDto[]): number | null {
    if (!hours.length || !this.weather?.location?.tz) return null;
    const now = this.getCurrentTimeInTimezone(this.weather.location.tz);
    if (!now || now.date !== day.date) return null;

    const mappedHours = hours
      .map((hour, index) => ({
        value: Number.isFinite(hour.hour) ? hour.hour : this.extractHourFromTime(hour.time),
        index
      }))
      .filter((entry) => Number.isFinite(entry.value));
    if (!mappedHours.length) return null;

    const targetHour = now.hour + now.minute / 60;
    const first = mappedHours[0];
    const last = mappedHours[mappedHours.length - 1];
    if (targetHour <= first.value) return this.xAt(first.index, hours.length);
    if (targetHour >= last.value) return this.xAt(last.index, hours.length);

    for (let index = 0; index < mappedHours.length - 1; index += 1) {
      const current = mappedHours[index];
      const next = mappedHours[index + 1];
      if (targetHour < current.value || targetHour > next.value) continue;
      const span = next.value - current.value || 1;
      const ratio = (targetHour - current.value) / span;
      const x1 = this.xAt(current.index, hours.length);
      const x2 = this.xAt(next.index, hours.length);
      return x1 + (x2 - x1) * ratio;
    }

    return null;
  }

  private getCurrentTimeInTimezone(timeZone: string): { date: string; hour: number; minute: number } | null {
    try {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
      }).formatToParts(new Date());
      const partMap: Record<string, string> = {};
      for (const part of parts) {
        partMap[part.type] = part.value;
      }
      return {
        date: `${partMap["year"]}-${partMap["month"]}-${partMap["day"]}`,
        hour: Number(partMap["hour"] || "0"),
        minute: Number(partMap["minute"] || "0")
      };
    } catch {
      return null;
    }
  }

  private extractHourFromTime(time: string): number {
    if (!time) return Number.NaN;
    const match = time.match(/(\d{2}):(\d{2})/);
    if (!match) return Number.NaN;
    return Number(match[1]);
  }

  private buildLinePath(values: number[], min: number, max: number): string {
    if (!values.length) return "";
    return values
      .map((value, index) => {
        const x = this.xAt(index, values.length);
        const y = this.yAt(value, min, max);
        return `${x},${y}`;
      })
      .join(" ");
  }

  private buildBarSeries(values: number[], max: number): ChartBar[] {
    if (!values.length) return [];
    const areaWidth = this.chartWidth - this.chartPaddingLeft - this.chartPaddingRight;
    const areaHeight = this.chartHeight - this.chartPaddingTop - this.chartPaddingBottom;
    const step = areaWidth / values.length;
    const barWidth = Math.max(4, Math.min(18, step * 0.65));

    return values.map((value, index) => {
      const normalized = max <= 0 ? 0 : Math.max(0, value) / max;
      const height = Math.max(2, normalized * areaHeight);
      return {
        x: this.chartPaddingLeft + index * step + (step - barWidth) / 2,
        y: this.chartPaddingTop + areaHeight - height,
        width: barWidth,
        height,
        value
      };
    });
  }

  private buildHourTicks(hours: WeatherHourDto[]): AxisTick[] {
    if (!hours.length) return [];
    const ratios = [0, 0.17, 0.33, 0.5, 0.67, 0.83, 1];
    const indexes = ratios.map((ratio) => Math.round((hours.length - 1) * ratio));
    const unique = [...new Set(indexes)];
    return unique.map((index, position, array) => {
      const anchor: "start" | "middle" | "end" =
        position === 0 ? "start" : position === array.length - 1 ? "end" : "middle";
      return {
        x: this.xAt(index, hours.length),
        y: this.chartAxisBottom,
        label: this.formatHour(hours[index]?.time || ""),
        anchor
      };
    });
  }

  private buildAxis(minRaw: number, maxRaw: number, unit: string, xTicks: AxisTick[]): ChartAxisModel {
    const min = Number.isFinite(minRaw) ? minRaw : 0;
    const max = Number.isFinite(maxRaw) ? maxRaw : 1;
    const yTicks = this.buildYTicks(min, max, unit);
    return {
      unit,
      yTicks,
      xTicks
    };
  }

  private buildYTicks(min: number, max: number, unit: string): AxisTick[] {
    const total = 5;
    const safeMax = max <= min ? min + 1 : max;
    const ticks: AxisTick[] = [];
    for (let index = 0; index < total; index += 1) {
      const ratio = index / (total - 1);
      const value = safeMax - (safeMax - min) * ratio;
      ticks.push({
        x: this.chartAxisLeft,
        y: this.chartAxisTop + (this.chartAxisBottom - this.chartAxisTop) * ratio,
        label: this.formatAxisValue(value, unit)
      });
    }
    return ticks;
  }

  private formatAxisValue(value: number, unit: string): string {
    if (unit === "°C") {
      return `${value.toFixed(0)}°`;
    }
    if (unit === "km/h") {
      return `${value.toFixed(0)}`;
    }
    if (unit === "mm") {
      return value < 10 ? value.toFixed(1) : value.toFixed(0);
    }
    return value.toFixed(1);
  }

  private xAt(index: number, total: number): number {
    const areaWidth = this.chartWidth - this.chartPaddingLeft - this.chartPaddingRight;
    if (total <= 1) {
      return this.chartPaddingLeft + areaWidth / 2;
    }
    return this.chartPaddingLeft + (areaWidth * index) / (total - 1);
  }

  private yAt(value: number, min: number, max: number): number {
    const areaHeight = this.chartHeight - this.chartPaddingTop - this.chartPaddingBottom;
    const range = max - min;
    if (range <= 0.0001) {
      return this.chartPaddingTop + areaHeight / 2;
    }
    const ratio = (value - min) / range;
    return this.chartPaddingTop + areaHeight - ratio * areaHeight;
  }

  private setReferenceFromHour(hour: WeatherHourDto) {
    this.referenceHourLabel = this.formatHour(hour.time);
    this.referenceTempC = hour.tempC;
    this.referenceFeelslikeC = hour.feelslikeC;
    this.referencePrecipMm = hour.precipMm;
    this.referenceWindKph = hour.windKph;
    this.referenceGustKph = hour.gustKph;
    this.referenceWindDir = this.localizeDirection(hour.windDir || "-");
  }

  private resolveHoverIndex(event: MouseEvent, total: number): number | null {
    if (total <= 0) return null;
    const target = event.currentTarget as SVGElement | null;
    if (!target) return null;
    const rect = target.getBoundingClientRect();
    if (!rect.width) return null;

    const relativeX = ((event.clientX - rect.left) / rect.width) * this.chartWidth;
    const axisWidth = this.chartWidth - this.chartPaddingLeft - this.chartPaddingRight;
    const ratio = Math.min(1, Math.max(0, (relativeX - this.chartPaddingLeft) / axisWidth));
    if (total === 1) return 0;
    return Math.round(ratio * (total - 1));
  }

  private resetCharts() {
    this.temperaturePath = "";
    this.feelslikePath = "";
    this.windPath = "";
    this.gustPath = "";
    this.precipChancePath = "";
    this.precipitationBars = [];
    this.temperatureAxis = this.emptyAxis("°C");
    this.precipitationAxis = this.emptyAxis("mm");
    this.windAxis = this.emptyAxis("km/h");
    this.windDirectionMarkers = [];
    this.windCompassAngle = 0;
    this.windCompassLabel = "-";
    this.referenceHourLabel = "--:--";
    this.referenceTempC = null;
    this.referenceFeelslikeC = null;
    this.referencePrecipMm = null;
    this.referenceWindKph = null;
    this.referenceGustKph = null;
    this.referenceWindDir = "-";
    this.nowMarkerX = null;
    this.hoverMarkerX = null;
    this.temperatureMin = 0;
    this.temperatureMax = 0;
    this.windMax = 0;
    this.precipMax = 0;
  }

  private emptyAxis(unit: string): ChartAxisModel {
    return {
      unit,
      yTicks: [],
      xTicks: []
    };
  }

  private resolveErrorMessage(err: Error): string {
    const code = (err?.message || "").trim();
    const normalized = code.toLowerCase();
    if (code === "weather_not_configured") {
      return this.i18n.t("weatherPage.error.notConfigured");
    }
    if (code === "weather_location_not_found") {
      return this.i18n.t("weatherPage.error.notFound");
    }
    if (code === "weather_provider_error") {
      return this.i18n.t("weatherPage.error.provider");
    }
    if (normalized.includes("city is required when country is provided")) {
      return this.i18n.t("weatherPage.error.missingQuery");
    }
    return code || this.i18n.t("weatherPage.error.unavailable");
  }

  private average(values: number[]): number {
    if (!values.length) return 0;
    return Number((values.reduce((sum, value) => sum + (Number.isFinite(value) ? value : 0), 0) / values.length).toFixed(1));
  }

  private max(values: number[]): number {
    if (!values.length) return 0;
    return Number(Math.max(...values).toFixed(1));
  }

  private sum(values: number[]): number {
    return Number(values.reduce((sum, value) => sum + (Number.isFinite(value) ? value : 0), 0).toFixed(1));
  }
}
