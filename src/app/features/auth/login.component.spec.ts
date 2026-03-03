/// <reference types="jasmine" />
import { TestBed } from "@angular/core/testing";
import { ReactiveFormsModule } from "@angular/forms";
import { of, BehaviorSubject } from "rxjs";
import { LoginComponent } from "./login.component";
import { AuthService } from "../../core/auth/auth.service";
import { I18nService } from "../../core/utils/i18n.service";
import { SettingsService } from "../settings/services/settings.service";
import { Router, provideRouter } from "@angular/router";
import { AppConfigService } from "../../core/config/app-config.service";

class MockAuthService {
  login = jasmine.createSpy().and.returnValue(of({ token: {}, user: { id: "1", email: "a@b.com" } }));
}

class MockI18nService {
  t(key: string) {
    return key;
  }
}

class MockSettingsService {
  snapshot = { advanced: { language: "fr" }, theme: "light" as const };
  state$ = new BehaviorSubject(this.snapshot);
  setLanguage = jasmine.createSpy();
  setTheme = jasmine.createSpy();
}

class MockAppConfigService {
  loginOtpEnabled = false;
}

describe("LoginComponent", () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReactiveFormsModule, LoginComponent],
      providers: [
        { provide: AuthService, useClass: MockAuthService },
        { provide: I18nService, useClass: MockI18nService },
        { provide: SettingsService, useClass: MockSettingsService },
        { provide: AppConfigService, useClass: MockAppConfigService },
        provideRouter([])
      ]
    }).compileComponents();
  });

  it("toggles password visibility", () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const comp = fixture.componentInstance;
    expect(comp.showLoginPassword).toBeFalse();
    comp.toggleLoginPassword();
    expect(comp.showLoginPassword).toBeTrue();
  });

  it("shows validation error when form is invalid", () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const comp = fixture.componentInstance;
    comp.submit();
    expect(comp.loginError).toBe("auth.error.loginFields");
  });

  it("calls login and navigates on success", () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const comp = fixture.componentInstance;
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;
    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, "navigateByUrl").and.returnValue(Promise.resolve(true));

    comp.form.setValue({ email: "user@example.com", password: "secret", otpCode: "" });
    comp.submit();

    expect(auth.login).toHaveBeenCalled();
    expect(navigateSpy).toHaveBeenCalledWith("/dashboard");
  });

  it("switches language via settings service", () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const comp = fixture.componentInstance;
    const settings = TestBed.inject(SettingsService) as unknown as MockSettingsService;
    comp.setLang("en");
    expect(settings.setLanguage).toHaveBeenCalledWith("en");
  });
});
