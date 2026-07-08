/// <reference types="jasmine" />
import { TestBed } from "@angular/core/testing";
import { ReactiveFormsModule } from "@angular/forms";
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from "@angular/router";
import { of, throwError } from "rxjs";
import { AuthService } from "../../core/auth/auth.service";
import { I18nService } from "../../core/utils/i18n.service";
import { ResetPasswordComponent } from "./reset-password.component";

class MockAuthService {
  resetPasswordWithToken = jasmine.createSpy().and.returnValue(of({ ok: true }));
}

class MockI18nService {
  t(key: string) {
    return key;
  }
}

function buildRoute(token: string | null) {
  return {
    snapshot: {
      queryParamMap: convertToParamMap(token ? { token } : {})
    }
  };
}

describe("ResetPasswordComponent", () => {
  async function setup(token: string | null = "token-1") {
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [ReactiveFormsModule, ResetPasswordComponent],
      providers: [
        { provide: AuthService, useClass: MockAuthService },
        { provide: I18nService, useClass: MockI18nService },
        { provide: ActivatedRoute, useValue: buildRoute(token) },
        provideRouter([])
      ]
    }).compileComponents();
  }

  it("shows an invalid link error when no token is present", async () => {
    await setup(null);
    const fixture = TestBed.createComponent(ResetPasswordComponent);
    const comp = fixture.componentInstance;

    comp.submit();

    expect(comp.error).toBe("auth.reset.invalidLink");
  });

  it("shows a validation error when the form is invalid", async () => {
    await setup();
    const fixture = TestBed.createComponent(ResetPasswordComponent);
    const comp = fixture.componentInstance;
    comp.token = "token-1";

    comp.submit();

    expect(comp.error).toBe("auth.reset.invalidPassword");
  });

  it("shows a mismatch error when passwords differ", async () => {
    await setup();
    const fixture = TestBed.createComponent(ResetPasswordComponent);
    const comp = fixture.componentInstance;
    comp.token = "token-1";

    comp.form.setValue({ newPassword: "secret-1", confirmPassword: "secret-2" });
    comp.submit();

    expect(comp.error).toBe("auth.error.passwordMismatch");
  });

  it("resets the password and redirects on success", async () => {
    await setup();
    const fixture = TestBed.createComponent(ResetPasswordComponent);
    const comp = fixture.componentInstance;
    comp.token = "token-1";
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;
    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, "navigateByUrl").and.returnValue(Promise.resolve(true));

    comp.form.setValue({ newPassword: "secret-1", confirmPassword: "secret-1" });
    comp.submit();

    expect(auth.resetPasswordWithToken).toHaveBeenCalledWith("token-1", "secret-1");
    expect(comp.success).toBeTrue();
    expect(navigateSpy).toHaveBeenCalledWith("/login");
  });

  it("surfaces backend reset token errors", async () => {
    await setup();
    const fixture = TestBed.createComponent(ResetPasswordComponent);
    const comp = fixture.componentInstance;
    comp.token = "token-1";
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;

    auth.resetPasswordWithToken.and.returnValue(throwError(() => ({ error: { message: "expired" } })));

    comp.form.setValue({ newPassword: "secret-1", confirmPassword: "secret-1" });
    comp.submit();

    expect(comp.success).toBeFalse();
    expect(comp.error).toBe("expired");
  });

  it("falls back to the translated expired link message when the backend is silent", async () => {
    await setup();
    const fixture = TestBed.createComponent(ResetPasswordComponent);
    const comp = fixture.componentInstance;
    comp.token = "token-1";
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;

    auth.resetPasswordWithToken.and.returnValue(throwError(() => ({})));

    comp.form.setValue({ newPassword: "secret-1", confirmPassword: "secret-1" });
    comp.submit();

    expect(comp.error).toBe("auth.reset.expiredLink");
  });
});
