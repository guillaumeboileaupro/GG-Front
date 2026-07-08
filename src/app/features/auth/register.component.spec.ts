/// <reference types="jasmine" />
import { TestBed } from "@angular/core/testing";
import { ReactiveFormsModule } from "@angular/forms";
import { of, throwError } from "rxjs";
import { Router, provideRouter } from "@angular/router";
import { AuthService } from "../../core/auth/auth.service";
import { I18nService } from "../../core/utils/i18n.service";
import { RegisterComponent } from "./register.component";

class MockAuthService {
  register = jasmine.createSpy().and.returnValue(of({ token: {}, user: { id: "1" } }));
  login = jasmine.createSpy().and.returnValue(of({ token: {}, user: { id: "1" } }));
}

class MockI18nService {
  t(key: string) {
    return key;
  }
}

describe("RegisterComponent", () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReactiveFormsModule, RegisterComponent],
      providers: [
        { provide: AuthService, useClass: MockAuthService },
        { provide: I18nService, useClass: MockI18nService },
        provideRouter([])
      ]
    }).compileComponents();
  });

  function fillValidForm(comp: RegisterComponent) {
    comp.form.setValue({
      firstName: "Jane",
      lastName: "Doe",
      displayName: "Jane Doe",
      email: "jane@example.com",
      phone: "0123456789",
      password: "StrongPass1!",
      confirmPassword: "StrongPass1!"
    });
  }

  it("toggles password visibility flags", () => {
    const fixture = TestBed.createComponent(RegisterComponent);
    const comp = fixture.componentInstance;

    comp.togglePassword("password");
    comp.togglePassword("confirm");

    expect(comp.showPassword).toBeTrue();
    expect(comp.showConfirm).toBeTrue();
  });

  it("shows a validation error when the form is invalid", () => {
    const fixture = TestBed.createComponent(RegisterComponent);
    const comp = fixture.componentInstance;

    comp.submit();

    expect(comp.error).toBe("auth.error.registerFields");
  });

  it("shows a mismatch error when passwords differ", () => {
    const fixture = TestBed.createComponent(RegisterComponent);
    const comp = fixture.componentInstance;

    fillValidForm(comp);
    comp.form.patchValue({ confirmPassword: "Different1!" });
    comp.submit();

    expect(comp.error).toBe("auth.error.passwordMismatch");
  });

  it("registers and navigates on success", () => {
    const fixture = TestBed.createComponent(RegisterComponent);
    const comp = fixture.componentInstance;
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;
    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, "navigateByUrl").and.returnValue(Promise.resolve(true));

    fillValidForm(comp);
    comp.submit();

    expect(auth.register).toHaveBeenCalledWith({
      email: "jane@example.com",
      password: "StrongPass1!",
      displayName: "Jane Doe",
      firstName: "Jane",
      lastName: "Doe",
      phone: "0123456789"
    });
    expect(navigateSpy).toHaveBeenCalledWith("/dashboard");
  });

  it("derives displayName and optional fields from fallback values", () => {
    const fixture = TestBed.createComponent(RegisterComponent);
    const comp = fixture.componentInstance;
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;

    comp.form.setValue({
      firstName: "Jane",
      lastName: "Doe",
      displayName: "   ",
      email: "jane@example.com",
      phone: "",
      password: "StrongPass1!",
      confirmPassword: "StrongPass1!"
    });
    comp.submit();

    expect(auth.register).toHaveBeenCalledWith({
      email: "jane@example.com",
      password: "StrongPass1!",
      displayName: "Jane Doe",
      firstName: "Jane",
      lastName: "Doe",
      phone: undefined
    });

    auth.register.calls.reset();
    comp.form.setValue({
      firstName: "",
      lastName: "",
      displayName: "   ",
      email: "mail-fallback@example.com",
      phone: "",
      password: "StrongPass1!",
      confirmPassword: "StrongPass1!"
    });
    comp.submit();

    expect(auth.register).toHaveBeenCalledWith({
      email: "mail-fallback@example.com",
      password: "StrongPass1!",
      displayName: "mail-fallback@example.com",
      firstName: undefined,
      lastName: undefined,
      phone: undefined
    });
  });

  it("falls back to pending approval message", () => {
    const fixture = TestBed.createComponent(RegisterComponent);
    const comp = fixture.componentInstance;
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;

    auth.register.and.returnValue(throwError(() => ({ error: { message: "pending admin approval" } })));

    fillValidForm(comp);
    comp.submit();

    expect(comp.error).toBe("auth.error.pendingApproval");
  });

  it("tries a direct login when registration returns 409", () => {
    const fixture = TestBed.createComponent(RegisterComponent);
    const comp = fixture.componentInstance;
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;
    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, "navigateByUrl").and.returnValue(Promise.resolve(true));

    auth.register.and.returnValue(throwError(() => ({ status: 409 })));

    fillValidForm(comp);
    comp.submit();

    expect(auth.login).toHaveBeenCalledWith({ email: "jane@example.com", password: "StrongPass1!" });
    expect(navigateSpy).toHaveBeenCalledWith("/dashboard");
  });

  it("surfaces login failure after a 409 fallback", () => {
    const fixture = TestBed.createComponent(RegisterComponent);
    const comp = fixture.componentInstance;
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;

    auth.register.and.returnValue(throwError(() => ({ status: 409 })));
    auth.login.and.returnValue(throwError(() => ({ error: { message: "login-failed" } })));

    fillValidForm(comp);
    comp.submit();

    expect(comp.error).toBe("login-failed");
  });

  it("falls back to translated login conflict and register failure messages", () => {
    const fixture = TestBed.createComponent(RegisterComponent);
    const comp = fixture.componentInstance;
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;

    auth.register.and.returnValue(throwError(() => ({ status: 409 })));
    auth.login.and.returnValue(throwError(() => ({})));

    fillValidForm(comp);
    comp.submit();
    expect(comp.error).toBe("auth.error.emailInUse");

    auth.register.and.returnValue(throwError(() => ({})));
    fillValidForm(comp);
    comp.submit();
    expect(comp.error).toBe("auth.error.registerFailed");
  });

  it("surfaces generic backend registration errors", () => {
    const fixture = TestBed.createComponent(RegisterComponent);
    const comp = fixture.componentInstance;
    const auth = TestBed.inject(AuthService) as unknown as MockAuthService;

    auth.register.and.returnValue(throwError(() => ({ error: { message: "register-failed" } })));

    fillValidForm(comp);
    comp.submit();

    expect(comp.error).toBe("register-failed");
  });
});
