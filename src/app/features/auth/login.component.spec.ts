/// <reference types="jasmine" />
import { TestBed } from "@angular/core/testing";
import { ReactiveFormsModule } from "@angular/forms";
import { of, BehaviorSubject, throwError } from "rxjs";
import { LoginComponent } from "./login.component";
import { AuthService } from "../../core/auth/auth.service";
import { I18nService } from "../../core/utils/i18n.service";
import { SettingsService } from "../settings/services/settings.service";
import { Router, provideRouter } from "@angular/router";
import { AppConfigService } from "../../core/config/app-config.service";

class MockAuthService {
  login = jasmine.createSpy().and.returnValue(of({ token: {}, user: { id: "1", email: "a@b.com" } }));
  register = jasmine.createSpy().and.returnValue(of({ token: {}, user: { id: "1", email: "a@b.com" } }));
}

class MockI18nService {
  t(key: string) {
    return key;
  }
}

class MockSettingsService {
  snapshot: { advanced: { language: string }; theme: "light" | "dark" | "system" } = {
    advanced: { language: "fr" },
    theme: "light"
  };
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

  it("adds an OTP code when OTP login is enabled", () => {
    const config = TestBed.inject(AppConfigService) as unknown as MockAppConfigService;
    config.loginOtpEnabled = true;
    const fixture = TestBed.createComponent(LoginComponent);
    const comp = fixture.componentInstance;
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;

    comp.form.setValue({ email: "user@example.com", password: "secret", otpCode: "123456" });
    comp.submit();

    expect(auth.login).toHaveBeenCalledWith({
      email: "user@example.com",
      password: "secret",
      otpCode: "123456"
    });
  });

  it("maps known login errors to translated messages", () => {
    const cases = [
      ["csrf token invalid", "auth.error.invalidCredentials"],
      ["mfa code required", "auth.error.mfaRequired"],
      ["invalid mfa code", "auth.error.mfaInvalid"],
      ["admin mfa required", "auth.error.adminMfaRequired"],
      ["account pending admin approval", "auth.error.pendingApproval"],
      ["account disabled", "auth.error.accountDisabled"],
      ["backend says no", "backend says no"]
    ] as const;

    for (const [message, expected] of cases) {
      const fixture = TestBed.createComponent(LoginComponent);
      const comp = fixture.componentInstance;
      const auth = TestBed.inject(AuthService) as unknown as MockAuthService;
      auth.login.and.returnValue(throwError(() => ({ error: { message } })));

      comp.form.setValue({ email: "user@example.com", password: "secret", otpCode: "" });
      comp.submit();

      expect(comp.loginLoading).toBeFalse();
      expect(comp.loginError).toBe(expected);
    }
  });

  it("uses the fallback login error when backend has no message", () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const comp = fixture.componentInstance;
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;
    auth.login.and.returnValue(throwError(() => null));

    comp.form.setValue({ email: "user@example.com", password: "secret", otpCode: "" });
    comp.submit();

    expect(comp.loginError).toBe("auth.error.invalidCredentials");
  });

  it("updates theme and language state from settings", () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const comp = fixture.componentInstance;
    const settings = TestBed.inject(SettingsService) as unknown as MockSettingsService;

    settings.state$.next({ advanced: { language: "en" }, theme: "dark" });

    expect(comp.currentLang).toBe("en");
    expect(comp.currentTheme).toBe("dark");
  });

  it("checks system theme against the document dataset", () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const comp = fixture.componentInstance;
    const settings = TestBed.inject(SettingsService) as unknown as MockSettingsService;
    settings.state$.next({ advanced: { language: "fr" }, theme: "system" });
    document.documentElement.dataset["theme"] = "dark";

    expect(comp.isThemeActive("dark")).toBeTrue();
    expect(comp.isThemeActive("light")).toBeFalse();

    delete document.documentElement.dataset["theme"];
  });

  it("toggles register panel and delegates theme changes", () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const comp = fixture.componentInstance;
    const settings = TestBed.inject(SettingsService) as unknown as MockSettingsService;
    comp.registerError = "old error";

    comp.toggleRegister();
    comp.setTheme("dark");

    expect(comp.registerOpen).toBeTrue();
    expect(comp.registerError).toBeNull();
    expect(settings.setTheme).toHaveBeenCalledWith("dark");
  });

  it("navigates to the standalone register route", () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const comp = fixture.componentInstance;
    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, "navigateByUrl").and.returnValue(Promise.resolve(true));

    comp.goRegister();

    expect(navigateSpy).toHaveBeenCalledWith("/register");
  });

  it("shows register validation and password mismatch errors", () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const comp = fixture.componentInstance;

    comp.submitRegister();
    expect(comp.registerError).toBe("auth.error.registerFields");

    comp.registerForm.setValue({
      firstName: "",
      lastName: "",
      displayName: "Ada",
      email: "ada@example.com",
      phone: "",
      password: "secret1",
      confirmPassword: "secret2"
    });
    comp.submitRegister();
    expect(comp.registerError).toBe("auth.error.passwordMismatch");
  });

  it("registers optional profile fields and navigates to login", () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const comp = fixture.componentInstance;
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;
    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, "navigateByUrl").and.returnValue(Promise.resolve(true));

    comp.registerForm.setValue({
      firstName: "Ada",
      lastName: "Lovelace",
      displayName: "Ada",
      email: "ada@example.com",
      phone: "123",
      password: "secret1",
      confirmPassword: "secret1"
    });
    comp.submitRegister();

    expect(auth.register).toHaveBeenCalledWith({
      email: "ada@example.com",
      password: "secret1",
      displayName: "Ada",
      firstName: "Ada",
      lastName: "Lovelace",
      phone: "123"
    });
    expect(comp.registerLoading).toBeFalse();
    expect(navigateSpy).toHaveBeenCalledWith("/login");
  });

  it("maps pending approval register errors", () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const comp = fixture.componentInstance;
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;
    auth.register.and.returnValue(
      throwError(() => ({ error: { message: "Account pending admin approval" } }))
    );

    comp.registerForm.setValue({
      firstName: "",
      lastName: "",
      displayName: "Ada",
      email: "ada@example.com",
      phone: "",
      password: "secret1",
      confirmPassword: "secret1"
    });
    comp.submitRegister();

    expect(comp.registerLoading).toBeFalse();
    expect(comp.registerError).toBe("auth.error.pendingApproval");
  });

  it("auto logs in when registration conflicts with an existing account", () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const comp = fixture.componentInstance;
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;
    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, "navigateByUrl").and.returnValue(Promise.resolve(true));
    auth.register.and.returnValue(throwError(() => ({ status: 409 })));

    comp.registerForm.setValue({
      firstName: "",
      lastName: "",
      displayName: "Ada",
      email: "ada@example.com",
      phone: "",
      password: "secret1",
      confirmPassword: "secret1"
    });
    comp.submitRegister();

    expect(auth.login).toHaveBeenCalledWith({ email: "ada@example.com", password: "secret1" });
    expect(comp.registerLoading).toBeFalse();
    expect(navigateSpy).toHaveBeenCalledWith("/dashboard");
  });

  it("shows the login failure message after a register conflict", () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const comp = fixture.componentInstance;
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;
    auth.register.and.returnValue(throwError(() => ({ status: 409 })));
    auth.login.and.returnValue(throwError(() => ({ error: { message: "locked" } })));

    comp.registerForm.setValue({
      firstName: "",
      lastName: "",
      displayName: "Ada",
      email: "ada@example.com",
      phone: "",
      password: "secret1",
      confirmPassword: "secret1"
    });
    comp.submitRegister();

    expect(comp.registerLoading).toBeFalse();
    expect(comp.registerError).toBe("locked");
  });

  it("shows generic register failures", () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const comp = fixture.componentInstance;
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;
    auth.register.and.returnValue(throwError(() => ({ error: {} })));

    comp.registerForm.setValue({
      firstName: "",
      lastName: "",
      displayName: "Ada",
      email: "ada@example.com",
      phone: "",
      password: "secret1",
      confirmPassword: "secret1"
    });
    comp.submitRegister();

    expect(comp.registerLoading).toBeFalse();
    expect(comp.registerError).toBe("auth.error.registerFailed");
  });

  it("switches language via settings service", () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const comp = fixture.componentInstance;
    const settings = TestBed.inject(SettingsService) as unknown as MockSettingsService;
    comp.setLang("en");
    expect(settings.setLanguage).toHaveBeenCalledWith("en");
  });
});
