/// <reference types="jasmine" />
import { TestBed } from "@angular/core/testing";
import { HttpClientTestingModule, HttpTestingController } from "@angular/common/http/testing";
import { firstValueFrom } from "rxjs";
import { I18nService, normalizeMessages } from "./i18n.service";

describe("normalizeMessages", () => {
  it("normalizes empty and default-wrapped message objects", () => {
    expect(normalizeMessages(null as unknown as JsonValue)).toEqual({});
    expect(normalizeMessages({ default: { "test.key": "Bonjour" } })).toEqual({ "test.key": "Bonjour" });
    expect(normalizeMessages({ default: undefined })).toEqual({});
  });
});

describe("I18nService", () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [I18nService]
    });
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
  });

  it("exposes the default locale and loads its messages", () => {
    const service = TestBed.inject(I18nService);
    const http = TestBed.inject(HttpTestingController);

    expect(service.getLocale()).toBe("fr");

    http.expectOne("/assets/i18n/fr.json").flush({ "test.key": "Bonjour" });
    expect(service.t("test.key")).toBe("Bonjour");
  });

  it("switches locale and loads translated messages", () => {
    const service = TestBed.inject(I18nService);
    const http = TestBed.inject(HttpTestingController);

    http.expectOne("/assets/i18n/fr.json").flush({});
    service.setLocale("en");
    http.expectOne("/assets/i18n/en.json").flush({ "test.key": "Hello" });

    expect(service.getLocale()).toBe("en");
    expect(service.t("test.key")).toBe("Hello");
  });

  it("does not reload the same locale twice", () => {
    const service = TestBed.inject(I18nService);
    const http = TestBed.inject(HttpTestingController);

    http.expectOne("/assets/i18n/fr.json").flush({});
    service.setLocale("fr");

    http.expectNone("/assets/i18n/fr.json");
    expect(service.getLocale()).toBe("fr");
  });

  it("does not duplicate a locale request already in flight", () => {
    const service = TestBed.inject(I18nService);
    const http = TestBed.inject(HttpTestingController);

    service.setLocale("en");
    service.setLocale("fr");

    const frRequests = http.match("/assets/i18n/fr.json");
    const enRequests = http.match("/assets/i18n/en.json");
    expect(frRequests.length).toBe(1);
    expect(enRequests.length).toBe(1);
    frRequests[0].flush({});
    enRequests[0].flush({});
    expect(service.getLocale()).toBe("fr");
  });

  it("keeps existing messages when a locale response is empty", () => {
    const service = TestBed.inject(I18nService);
    const http = TestBed.inject(HttpTestingController);

    http.expectOne("/assets/i18n/fr.json").flush(null as unknown as Record<string, string>);

    expect(service.t("settings.title")).toBe("Paramètres");
  });

  it("clears the loading state when loading messages fails", () => {
    const service = TestBed.inject(I18nService);
    const http = TestBed.inject(HttpTestingController);

    http.expectOne("/assets/i18n/fr.json").flush("failed", { status: 500, statusText: "Server Error" });
    service.setLocale("en");
    http.expectOne("/assets/i18n/en.json").flush({ "test.key": "Hello" });

    expect(service.t("test.key")).toBe("Hello");
  });

  it("falls back to explicit fallback or key and interpolates params", () => {
    const service = TestBed.inject(I18nService);
    const http = TestBed.inject(HttpTestingController);

    http.expectOne("/assets/i18n/fr.json").flush({
      "welcome.user": "Bonjour {name}",
      "empty.param": "Valeur {missing}"
    });

    expect(service.t("welcome.user", undefined, { name: "Guillaume" })).toBe("Bonjour Guillaume");
    expect(service.t("empty.param", undefined, {})).toBe("Valeur ");
    expect(service.t("unknown.key", "Fallback")).toBe("Fallback");
    expect(service.t("still.unknown")).toBe("still.unknown");
  });

  it("emits locale changes", async () => {
    const service = TestBed.inject(I18nService);
    const http = TestBed.inject(HttpTestingController);

    http.expectOne("/assets/i18n/fr.json").flush({});
    const localePromise = firstValueFrom(service.locale$);

    expect(await localePromise).toBe("fr");
  });
});
