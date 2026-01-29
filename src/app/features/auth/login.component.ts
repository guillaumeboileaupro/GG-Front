import { CommonModule } from "@angular/common";
import { Component } from "@angular/core";
import { ReactiveFormsModule, FormBuilder, Validators } from "@angular/forms";
import { Router, RouterModule } from "@angular/router";
import { AuthService } from "../../core/auth/auth.service";

@Component({
  selector: "app-login",
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: "./login.component.html",
  styleUrls: ["./login.component.css"]
})
export class LoginComponent {
  loginError: string | null = null;
  registerError: string | null = null;
  loginLoading = false;
  registerLoading = false;
  registerOpen = false;
  showLoginPassword = false;

  form = this.fb.nonNullable.group({
    email: ["", [Validators.required, Validators.email]],
    password: ["", Validators.required]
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
    private router: Router
  ) {}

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
      this.loginError = "Veuillez renseigner un email valide et un mot de passe.";
      return;
    }

    this.loginLoading = true;

    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => {
        this.loginLoading = false;
        this.router.navigateByUrl("/dashboard");
      },
      error: (err) => {
        this.loginLoading = false;
        this.loginError = err?.message || "Identifiants invalides";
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
    this.registerError = "Veuillez remplir correctement le formulaire.";
    return;
  }

  const v = this.registerForm.getRawValue();

  if (v.password !== v.confirmPassword) {
    this.registerError = "Les mots de passe ne correspondent pas.";
    return;
  }

  this.registerLoading = true;

  this.auth.register({
    email: v.email,
    password: v.password,
    displayName: v.displayName,
    //firstName: v.firstName || undefined,
    //lastName: v.lastName || undefined,
    //phone: v.phone || undefined
  }).subscribe({
    next: () => {
      this.registerLoading = false;
      this.router.navigateByUrl("/login");
    },
    error: (err) => {
      this.registerLoading = false;
      this.registerError = err?.error?.message ?? "Inscription impossible";
    }
  });
}

}
