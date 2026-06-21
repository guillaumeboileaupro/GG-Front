import { CommonModule } from "@angular/common";
import { Component } from "@angular/core";
import { ReactiveFormsModule, FormBuilder, Validators } from "@angular/forms";
import { Router, RouterModule } from "@angular/router";
import { AuthService } from "../../core/auth/auth.service";
import { I18nService } from "../../core/utils/i18n.service";

@Component({
  selector: "app-register",
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: "./register.component.html",
  styleUrls: ["./register.component.css"]
})
export class RegisterComponent {
  private readonly strongPasswordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).+$/;
  loading = false;
  error: string | null = null;
  showPassword = false;
  showConfirm = false;

  form = this.fb.nonNullable.group({
    firstName: [""],
    lastName: [""],
    displayName: ["", [Validators.required, Validators.minLength(2)]],
    email: ["", [Validators.required, Validators.email]],
    phone: [""],
    password: ["", [Validators.required, Validators.minLength(10), Validators.pattern(this.strongPasswordPattern)]],
    confirmPassword: ["", [Validators.required]]
  });

  constructor(private fb: FormBuilder, private auth: AuthService, private router: Router, public i18n: I18nService) {}

  submit() {
    this.error = null;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error = this.i18n.t("auth.error.registerFields");
      return;
    }

    const v = this.form.getRawValue();
    const displayName = v.displayName.trim() || [v.firstName, v.lastName].filter(Boolean).join(" ").trim() || v.email;
    if (v.password !== v.confirmPassword) {
      this.error = this.i18n.t("auth.error.passwordMismatch");
      return;
    }

    this.loading = true;

    this.auth
      .register({
        email: v.email,
        password: v.password,
        displayName,
        firstName: v.firstName || undefined,
        lastName: v.lastName || undefined,
        phone: v.phone || undefined
      })
      .subscribe({
        next: () => {
          this.loading = false;
          this.router.navigateByUrl("/dashboard");
        },
        error: (err) => {
          const backendMessage = String(err?.error?.message || "").toLowerCase();
          if (backendMessage.includes("pending admin approval")) {
            this.loading = false;
            this.error = this.i18n.t("auth.error.pendingApproval");
            return;
          }
          // Si le compte existe déjà, on tente un login direct avec les mêmes identifiants.
          if (err?.status === 409) {
            this.auth.login({ email: v.email, password: v.password }).subscribe({
              next: () => {
                this.loading = false;
                this.router.navigateByUrl("/dashboard");
              },
              error: (loginErr) => {
                this.loading = false;
                this.error = loginErr?.error?.message ?? this.i18n.t("auth.error.emailInUse");
              }
            });
            return;
          }
          this.loading = false;
          this.error = err?.error?.message ?? this.i18n.t("auth.error.registerFailed");
        }
      });
  }

  togglePassword(field: "password" | "confirm") {
    if (field === "password") {
      this.showPassword = !this.showPassword;
    } else {
      this.showConfirm = !this.showConfirm;
    }
  }
}
