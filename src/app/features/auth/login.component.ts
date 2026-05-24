import { CommonModule } from "@angular/common";
import { Component, OnDestroy } from "@angular/core";
import { ReactiveFormsModule, FormBuilder, Validators } from "@angular/forms";
import { Router, RouterModule } from "@angular/router";
import { AuthService } from "../../core/auth/auth.service";
import { I18nService } from "../../core/utils/i18n.service";
import { SettingsService } from "../settings/services/settings.service";
import { Subscription } from "rxjs";
import { AppConfigService } from "../../core/config/app-config.service";

@Component({
  selector: "app-login",
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: "./login.component.html",
  styleUrls: ["./login.component.css"]
})
export class LoginComponent implements OnDestroy {
  loginError: string | null = null;
  registerError: string | null = null;
  loginLoading = false;
  registerLoading = false;
  registerOpen = false;
  showLoginPassword = false;
  currentLang = "fr";
  currentTheme = this.settings.snapshot.theme;
  otpLoginEnabled = false;
  private langSub?: Subscription;

  form = this.fb.nonNullable.group({
    email: ["", [Validators.required, Validators.email]],
    password: ["", Validators.required],
    otpCode: ["", Validators.pattern(/^\d{6}$/)]
  });

  registerForm = this.fb.nonNullable.group({
    firstName: [""],
    lastName: [""],
    displayName: ["", [Validators.required, Validators.minLength(2)]],
    email: ["", [Validators.required, Validators.email]],
    phone: [""],
    password: ["", [Validators.required, Validators.minLength(6)]],
    confirmPassword: ["", [Validators.required]]
  });

  constructor(
    private fb: FormBuilder,
    private auth: AuthService,
    private router: Router,
    public i18n: I18nService,
    private settings: SettingsService,
    private appConfig: AppConfigService
  ) {
    this.currentLang = this.settings.snapshot.advanced.language === "en" ? "en" : "fr";
    this.otpLoginEnabled = this.appConfig.loginOtpEnabled;
    this.langSub = this.settings.state$.subscribe((state) => {
      this.currentLang = state.advanced.language === "en" ? "en" : "fr";
      this.currentTheme = state.theme;
    });
  }

  ngOnDestroy(): void {
    this.langSub?.unsubscribe();
  }

  setLang(lang: "fr" | "en") {
    this.settings.setLanguage(lang);
  }

  setTheme(mode: "light" | "dark") {
    this.settings.setTheme(mode);
  }

  isThemeActive(mode: "light" | "dark") {
    if (this.currentTheme === "system") {
      return document.documentElement.dataset["theme"] === mode;
    }
    return this.currentTheme === mode;
  }

  toggleRegister() {
    this.registerError = null;
    this.registerOpen = !this.registerOpen;
  }

  toggleLoginPassword() {
    this.showLoginPassword = !this.showLoginPassword;
  }

  submit() {
    this.loginError = null;

    // IMPORTANT: au lieu de disable le bouton, on affiche les erreurs
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.loginError = this.i18n.t("auth.error.loginFields");
      return;
    }

    this.loginLoading = true;
    const raw = this.form.getRawValue();
    const payload: { email: string; password: string; otpCode?: string } = {
      email: raw.email,
      password: raw.password
    };
    if (this.otpLoginEnabled) {
      const otpCode = raw.otpCode.trim();
      if (otpCode) {
        payload.otpCode = otpCode;
      }
    }

    this.auth.login(payload).subscribe({
      next: () => {
        this.loginLoading = false;
        this.router.navigateByUrl("/dashboard");
      },
      error: (err: JsonValue) => {
        this.loginLoading = false;
        this.loginError = this.resolveLoginError(err);
      }
    });
  }

  goRegister() {
    this.router.navigateByUrl("/register");
  }

  submitRegister() {
    this.registerError = null;

    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      this.registerError = this.i18n.t("auth.error.registerFields");
      return;
    }

    const v = this.registerForm.getRawValue();

    if (v.password !== v.confirmPassword) {
      this.registerError = this.i18n.t("auth.error.passwordMismatch");
      return;
    }

    this.registerLoading = true;

    this.auth.register({
      email: v.email,
      password: v.password,
      displayName: v.displayName,
      firstName: v.firstName || undefined,
      lastName: v.lastName || undefined,
      phone: v.phone || undefined
    }).subscribe({
      next: () => {
        this.registerLoading = false;
        this.router.navigateByUrl("/login");
      },
      error: (err) => {
        const backendMessage = String(err?.error?.message || "").toLowerCase();
        if (backendMessage.includes("pending admin approval")) {
          this.registerLoading = false;
          this.registerError = this.i18n.t("auth.error.pendingApproval");
          return;
        }
        if (err?.status === 409) {
          this.auth.login({ email: v.email, password: v.password }).subscribe({
            next: () => {
              this.registerLoading = false;
              this.router.navigateByUrl("/dashboard");
            },
            error: (loginErr) => {
              this.registerLoading = false;
              this.registerError = loginErr?.error?.message ?? this.i18n.t("auth.error.emailInUse");
            }
          });
          return;
        }
        this.registerLoading = false;
        this.registerError = err?.error?.message ?? this.i18n.t("auth.error.registerFailed");
      }
    });
  }

  private resolveLoginError(err: JsonValue): string {
    const typedError = err as { message?: string; error?: { message?: string } } | null;
    const rawMessage = typedError?.error?.message || typedError?.message || "";
    const message = rawMessage.toLowerCase();

    if (message.includes("csrf token invalid")) {
      return this.i18n.t("auth.error.invalidCredentials");
    }
    if (message.includes("mfa code required")) {
      return this.i18n.t("auth.error.mfaRequired");
    }
    if (message.includes("invalid mfa code")) {
      return this.i18n.t("auth.error.mfaInvalid");
    }
    if (message.includes("admin mfa required")) {
      return this.i18n.t("auth.error.adminMfaRequired");
    }
    if (message.includes("account pending admin approval")) {
      return this.i18n.t("auth.error.pendingApproval");
    }
    if (message.includes("account disabled")) {
      return this.i18n.t("auth.error.accountDisabled");
    }
    return rawMessage || this.i18n.t("auth.error.invalidCredentials");
  }

}
