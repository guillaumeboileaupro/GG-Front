/// <reference types="jasmine" />
import { TestBed } from "@angular/core/testing";
import { ReactiveFormsModule } from "@angular/forms";
import { of, throwError } from "rxjs";
import { Router, provideRouter } from "@angular/router";
import { AuthService } from "../../core/auth/auth.service";
import { I18nService } from "../../core/utils/i18n.service";
import { ForgotPasswordComponent } from "./forgot-password.component";

class MockAuthService {
  requestPasswordReset = jasmine.createSpy().and.returnValue(of({ code: "123456", resetUrl: "/reset" }));
  resetPasswordWithCode = jasmine.createSpy().and.returnValue(of({ ok: true }));
}

class MockI18nService {
  t(key: string) {
    return key;
  }
}

describe("ForgotPasswordComponent", () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReactiveFormsModule, ForgotPasswordComponent],
      providers: [
        { provide: AuthService, useClass: MockAuthService },
        { provide: I18nService, useClass: MockI18nService },
        provideRouter([])
      ]
    }).compileComponents();
  });

  it("shows a validation error when reset request form is invalid", () => {
    const fixture = TestBed.createComponent(ForgotPasswordComponent);
    const comp = fixture.componentInstance;

    comp.requestReset();

    expect(comp.requestError).toBe("auth.error.emailInvalid");
  });

  it("requests a reset code and pre-fills the code form on success", () => {
    const fixture = TestBed.createComponent(ForgotPasswordComponent);
    const comp = fixture.componentInstance;
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;

    comp.form.setValue({ email: "user@example.com" });
    comp.requestReset();

    expect(auth.requestPasswordReset).toHaveBeenCalledWith("user@example.com");
    expect(comp.requestSuccess).toBeTrue();
    expect(comp.devCode).toBe("123456");
    expect(comp.devResetUrl).toBe("/reset");
    expect(comp.codeForm.getRawValue().email).toBe("user@example.com");
  });

  it("keeps development reset helpers null when the backend omits them", () => {
    const fixture = TestBed.createComponent(ForgotPasswordComponent);
    const comp = fixture.componentInstance;
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;

    auth.requestPasswordReset.and.returnValue(of({ ok: true } as never));

    comp.form.setValue({ email: "user@example.com" });
    comp.requestReset();

    expect(comp.devCode).toBeNull();
    expect(comp.devResetUrl).toBeNull();
  });

  it("surfaces backend reset request errors", () => {
    const fixture = TestBed.createComponent(ForgotPasswordComponent);
    const comp = fixture.componentInstance;
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;

    auth.requestPasswordReset.and.returnValue(throwError(() => ({ error: { message: "backend-error" } })));

    comp.form.setValue({ email: "user@example.com" });
    comp.requestReset();

    expect(comp.requestSuccess).toBeFalse();
    expect(comp.requestError).toBe("backend-error");
  });

  it("falls back to translated reset request and code errors", () => {
    const fixture = TestBed.createComponent(ForgotPasswordComponent);
    const comp = fixture.componentInstance;
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;

    auth.requestPasswordReset.and.returnValue(throwError(() => ({})));
    comp.form.setValue({ email: "user@example.com" });
    comp.requestReset();
    expect(comp.requestError).toBe("auth.error.resetRequestFailed");

    auth.resetPasswordWithCode.and.returnValue(throwError(() => ({})));
    comp.codeForm.setValue({
      email: "user@example.com",
      code: "123456",
      newPassword: "secret-1",
      confirmPassword: "secret-1"
    });
    comp.resetWithCode();
    expect(comp.resetError).toBe("auth.error.codeInvalid");
  });

  it("shows a validation error when code reset form is incomplete", () => {
    const fixture = TestBed.createComponent(ForgotPasswordComponent);
    const comp = fixture.componentInstance;

    comp.resetWithCode();

    expect(comp.resetError).toBe("auth.error.formIncomplete");
  });

  it("shows a mismatch error when passwords differ", () => {
    const fixture = TestBed.createComponent(ForgotPasswordComponent);
    const comp = fixture.componentInstance;

    comp.codeForm.setValue({
      email: "user@example.com",
      code: "123456",
      newPassword: "secret-1",
      confirmPassword: "secret-2"
    });
    comp.resetWithCode();

    expect(comp.resetError).toBe("auth.error.passwordMismatch");
  });

  it("resets the password with code and redirects on success", () => {
    const fixture = TestBed.createComponent(ForgotPasswordComponent);
    const comp = fixture.componentInstance;
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;
    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, "navigateByUrl").and.returnValue(Promise.resolve(true));

    comp.codeForm.setValue({
      email: "user@example.com",
      code: "123456",
      newPassword: "secret-1",
      confirmPassword: "secret-1"
    });
    comp.resetWithCode();

    expect(auth.resetPasswordWithCode).toHaveBeenCalledWith("user@example.com", "123456", "secret-1");
    expect(comp.resetSuccess).toBeTrue();
    expect(navigateSpy).toHaveBeenCalledWith("/login");
  });

  it("surfaces backend code reset errors", () => {
    const fixture = TestBed.createComponent(ForgotPasswordComponent);
    const comp = fixture.componentInstance;
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;

    auth.resetPasswordWithCode.and.returnValue(throwError(() => ({ error: { message: "bad-code" } })));

    comp.codeForm.setValue({
      email: "user@example.com",
      code: "123456",
      newPassword: "secret-1",
      confirmPassword: "secret-1"
    });
    comp.resetWithCode();

    expect(comp.resetSuccess).toBeFalse();
    expect(comp.resetError).toBe("bad-code");
  });
});
