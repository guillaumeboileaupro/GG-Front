import { CommonModule } from "@angular/common";
import { Component } from "@angular/core";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { ActivatedRoute, Router, RouterModule } from "@angular/router";
import { AuthService } from "../../core/auth/auth.service";
import { I18nService } from "../../core/utils/i18n.service";

@Component({
  selector: "app-reset-password",
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: "./reset-password.component.html",
  styleUrls: ["./reset-password.component.css"]
})
export class ResetPasswordComponent {
  token: string | null = null;
  loading = false;
  error: string | null = null;
  success = false;

  form = this.fb.nonNullable.group({
    newPassword: ["", [Validators.required, Validators.minLength(6)]],
    confirmPassword: ["", [Validators.required, Validators.minLength(6)]]
  });

  constructor(
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private auth: AuthService,
    private router: Router,
    public i18n: I18nService
  ) {
    this.token = this.route.snapshot.queryParamMap.get("token");
  }

  submit() {
    this.error = null;
    this.success = false;
    if (!this.token) {
      this.error = this.i18n.t("auth.reset.invalidLink");
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error = this.i18n.t("auth.reset.invalidPassword");
      return;
    }
    const v = this.form.getRawValue();
    if (v.newPassword !== v.confirmPassword) {
      this.error = this.i18n.t("auth.error.passwordMismatch");
      return;
    }
    this.loading = true;
    this.auth.resetPasswordWithToken(this.token, v.newPassword).subscribe({
      next: () => {
        this.loading = false;
        this.success = true;
        this.router.navigateByUrl("/login");
      },
      error: (err) => {
        this.loading = false;
        this.error = err?.error?.message ?? this.i18n.t("auth.reset.expiredLink");
      }
    });
  }
}
