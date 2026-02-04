import { CommonModule } from "@angular/common";
import { Component } from "@angular/core";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { Router, RouterModule } from "@angular/router";
import { AuthService } from "../../core/auth/auth.service";
import { I18nService } from "../../core/utils/i18n.service";

@Component({
  selector: "app-forgot-password",
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: "./forgot-password.component.html",
  styleUrls: ["./forgot-password.component.css"]
})
export class ForgotPasswordComponent {
  requestLoading = false;
  requestError: string | null = null;
  requestSuccess = false;
  devCode: string | null = null;
  devResetUrl: string | null = null;

  resetLoading = false;
  resetError: string | null = null;
  resetSuccess = false;

  form = this.fb.nonNullable.group({
    email: ["", [Validators.required, Validators.email]]
  });

  codeForm = this.fb.nonNullable.group({
    email: ["", [Validators.required, Validators.email]],
    code: ["", [Validators.required, Validators.minLength(4)]],
    newPassword: ["", [Validators.required, Validators.minLength(6)]],
    confirmPassword: ["", [Validators.required, Validators.minLength(6)]]
  });

  constructor(private fb: FormBuilder, private auth: AuthService, private router: Router, public i18n: I18nService) {}

  requestReset() {
    this.requestError = null;
    this.requestSuccess = false;
    this.devCode = null;
    this.devResetUrl = null;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.requestError = this.i18n.t("auth.error.emailInvalid");
      return;
    }
    const { email } = this.form.getRawValue();
    this.requestLoading = true;
    this.auth.requestPasswordReset(email).subscribe({
      next: (resp) => {
        this.requestLoading = false;
        this.requestSuccess = true;
        this.devCode = resp?.code ?? null;
        this.devResetUrl = resp?.resetUrl ?? null;
        this.codeForm.patchValue({ email });
      },
      error: (err) => {
        this.requestLoading = false;
        this.requestError = err?.error?.message ?? this.i18n.t("auth.error.resetRequestFailed");
      }
    });
  }

  resetWithCode() {
    this.resetError = null;
    this.resetSuccess = false;
    if (this.codeForm.invalid) {
      this.codeForm.markAllAsTouched();
      this.resetError = this.i18n.t("auth.error.formIncomplete");
      return;
    }
    const v = this.codeForm.getRawValue();
    if (v.newPassword !== v.confirmPassword) {
      this.resetError = this.i18n.t("auth.error.passwordMismatch");
      return;
    }
    this.resetLoading = true;
    this.auth.resetPasswordWithCode(v.email, v.code, v.newPassword).subscribe({
      next: () => {
        this.resetLoading = false;
        this.resetSuccess = true;
        this.router.navigateByUrl("/login");
      },
      error: (err) => {
        this.resetLoading = false;
        this.resetError = err?.error?.message ?? this.i18n.t("auth.error.codeInvalid");
      }
    });
  }
}
