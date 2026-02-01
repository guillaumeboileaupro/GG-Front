import { Injectable } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { BehaviorSubject, firstValueFrom } from "rxjs";

export type Locale = "fr" | "en";
type Messages = Record<string, unknown>;

@Injectable({ providedIn: "root" })
export class I18nService {
  private readonly locale$ = new BehaviorSubject<Locale>("fr");
  private readonly messages: Partial<Record<Locale, Messages>> = {};

  constructor(private http: HttpClient) {}

  async init(): Promise<void> {
    await Promise.all([this.loadLocale("en"), this.loadLocale("fr")]);
    this.setLocale(this.resolveLocale());
  }

  getLocale(): Locale {
    return this.locale$.value;
  }

  setLocale(locale: Locale) {
    this.locale$.next(locale);
    try {
      localStorage.setItem("lang", locale);
    } catch {
      // Ignore storage errors.
    }
    if (typeof document !== "undefined") {
      document.documentElement.lang = locale;
    }
  }

  t(key: string, params?: Record<string, string | number>, fallback?: string): string {
    const locale = this.locale$.value;
    const value =
      this.lookup(this.messages[locale], key) ??
      this.lookup(this.messages.en, key) ??
      fallback ??
      key;
    if (value === key) {
      // eslint-disable-next-line no-console
      console.warn(`[i18n] missing key: ${key}`);
    }
    if (typeof value !== "string") return key;
    return this.applyParams(value, params);
  }

  private async loadLocale(locale: Locale): Promise<void> {
    if (this.messages[locale]) return;
    try {
      const data = await firstValueFrom(this.http.get<Messages>(`assets/i18n/${locale}.json`));
      this.messages[locale] = data;
    } catch {
      this.messages[locale] = {};
    }
  }

  private resolveLocale(): Locale {
    try {
      const stored = localStorage.getItem("lang") as Locale | null;
      if (stored === "fr" || stored === "en") return stored;
    } catch {
      // Ignore storage errors.
    }
    if (typeof navigator !== "undefined" && navigator.language.toLowerCase().startsWith("fr")) return "fr";
    return "en";
  }

  private lookup(obj: Messages | undefined, key: string): string | undefined {
    if (!obj) return undefined;
    const parts = key.split(".");
    let current: unknown = obj;
    for (const part of parts) {
      if (typeof current !== "object" || current === null || !(part in current)) return undefined;
      current = (current as Record<string, unknown>)[part];
    }
    return typeof current === "string" ? current : undefined;
  }

  private applyParams(text: string, params?: Record<string, string | number>): string {
    if (!params) return text;
    return Object.entries(params).reduce((acc, [key, value]) => {
      return acc.replace(new RegExp(`\\{${key}\\}`, "g"), String(value));
    }, text);
  }
}
