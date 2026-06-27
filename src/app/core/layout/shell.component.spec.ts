/// <reference types="jasmine" />
import { DOCUMENT } from "@angular/common";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { BehaviorSubject } from "rxjs";
import { ShellComponent } from "./shell.component";
import { LayoutService } from "./layout.service";
import { SettingsService } from "../../features/settings/services/settings.service";
import { I18nService } from "../utils/i18n.service";

class MockSettingsService {
  private readonly subject = new BehaviorSubject({
    theme: "light",
    advanced: { language: "fr" }
  });

  readonly state$ = this.subject.asObservable();
  readonly snapshot = {
    theme: "light",
    advanced: { language: "fr" }
  };

  setLanguage = jasmine.createSpy("setLanguage");
  setTheme = jasmine.createSpy("setTheme");

  emit(state: { theme: "light" | "dark" | "system"; advanced: { language: string } }) {
    this.snapshot.theme = state.theme;
    this.snapshot.advanced.language = state.advanced.language;
    this.subject.next(state);
  }
}

describe("ShellComponent", () => {
  let fixture: ComponentFixture<ShellComponent>;
  let component: ShellComponent;
  let settings: MockSettingsService;
  let documentRef: Document;

  beforeEach(async () => {
    settings = new MockSettingsService();

    TestBed.overrideComponent(ShellComponent, {
      set: {
        template: ""
      }
    });

    await TestBed.configureTestingModule({
      imports: [ShellComponent],
      providers: [
        LayoutService,
        { provide: SettingsService, useValue: settings },
        { provide: I18nService, useValue: { t: (key: string) => key } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ShellComponent);
    component = fixture.componentInstance;
    documentRef = TestBed.inject(DOCUMENT);
    fixture.detectChanges();
  });

  it("tracks settings state and delegates language/theme updates", () => {
    expect(component.currentLang).toBe("fr");
    expect(component.currentTheme).toBe("light");

    settings.emit({ theme: "dark", advanced: { language: "en" } });

    expect(component.currentLang).toBe("en");
    expect(component.currentTheme).toBe("dark");

    component.setLang("fr");
    component.setTheme("light");

    expect(settings.setLanguage).toHaveBeenCalledWith("fr");
    expect(settings.setTheme).toHaveBeenCalledWith("light");
  });

  it("computes active theme for explicit and system modes", () => {
    component.currentTheme = "dark";
    expect(component.isThemeActive("dark")).toBeTrue();
    expect(component.isThemeActive("light")).toBeFalse();

    component.currentTheme = "system";
    documentRef.documentElement.dataset["theme"] = "light";
    expect(component.isThemeActive("light")).toBeTrue();
    expect(component.isThemeActive("dark")).toBeFalse();
  });

  it("unsubscribes from settings on destroy", () => {
    const unsubscribeSpy = spyOn((component as any).sub, "unsubscribe").and.callThrough();

    component.ngOnDestroy();

    expect(unsubscribeSpy).toHaveBeenCalled();
  });
});
