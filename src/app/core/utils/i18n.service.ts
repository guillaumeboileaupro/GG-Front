import { Injectable } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { BehaviorSubject } from "rxjs";
import frMessagesImport from "../../../assets/i18n/fr.json";
import enMessagesImport from "../../../assets/i18n/en.json";

export type Locale = "fr" | "en";

export const normalizeMessages = (messages: JsonValue) => {
  if (!messages) return {};
  if (typeof messages === "object" && "default" in (messages as Record<string, JsonValue>)) {
    const record = messages as Record<string, Record<string, string>>;
    return record["default"] ?? {};
  }
  return messages as Record<string, string>;
};

@Injectable({ providedIn: "root" })
export class I18nService {
  private locale: Locale = "fr";
  private messages: Record<Locale, Record<string, string>> = {
    fr: normalizeMessages(frMessagesImport),
    en: normalizeMessages(enMessagesImport)
  };
  private loading = new Set<Locale>();
  private localeSubject = new BehaviorSubject<Locale>(this.locale);
  locale$ = this.localeSubject.asObservable();

  constructor(private http: HttpClient) {
    this.loadLocale(this.locale);
  }

  getLocale() {
    return this.locale;
  }

  setLocale(locale: Locale) {
    const next = locale === "en" ? "en" : "fr";
    if (this.locale === next) return;
    this.locale = next;
    this.localeSubject.next(next);
    this.loadLocale(next);
  }

  t(key: string, fallback?: string, params?: Record<string, string | number>) {
    const value =
      this.messages[this.locale]?.[key] ??
      this.messages.fr?.[key] ??
      this.messages.en?.[key] ??
      fallback ??
      key;
    if (!params) return value;
    return value.replace(/\{(\w+)\}/g, (_match, token: string) => {
      const replacement = params[token];
      return replacement === undefined || replacement === null ? "" : String(replacement);
    });
  }

  private loadLocale(locale: Locale) {
    if (this.loading.has(locale)) return;
    this.loading.add(locale);
    this.http.get<Record<string, string>>(`/assets/i18n/${locale}.json`).subscribe({
      next: (data) => {
        this.messages[locale] = { ...this.messages[locale], ...(data || {}) };
        this.loading.delete(locale);
      },
      error: () => {
        this.loading.delete(locale);
      }
    });
  }
}
