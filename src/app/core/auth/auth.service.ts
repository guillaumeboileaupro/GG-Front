import { Injectable, computed, signal } from "@angular/core";
import { tap, throwError } from "rxjs";
import { ApiService } from "../api/api.service";
import { TokenStorageService } from "./token-storage.service";
import { AuthTokenDto, LoginRequestDto, MeDto } from "personal-cloud-shared";

@Injectable({ providedIn: "root" })
export class AuthService {
  private userSignal = signal<MeDto | null>(null);
  user = computed(() => this.userSignal());

  constructor(private api: ApiService, private tokens: TokenStorageService) {}

  initFromStorage() {
    if (this.tokens.getAccessToken() && !this.userSignal()) {
      this.fetchMe().subscribe();
    }
  }

  login(payload: LoginRequestDto) {
    return this.api.login(payload).pipe(
      tap((session) => this.persistSession(session)),
      tap((session) => this.userSignal.set((session as any)?.user ? (session as any) : null)),
      tap((session) => {
        if (!(this.userSignal() as any)?.user && (session as any)?.token) {
          this.fetchMe().subscribe();
        }
      })
    );
  }

  register(payload: { email: string; password: string; displayName: string; firstName?: string; lastName?: string; phone?: string }) {
    return this.api.register(payload).pipe(
      tap((session) => this.persistSession(session)),
      tap((session) => this.userSignal.set((session as any)?.user ? (session as any) : null)),
      tap((session) => {
        if (!(this.userSignal() as any)?.user && (session as any)?.token) {
          this.fetchMe().subscribe();
        }
      })
    );
  }

  logout() {
    this.tokens.clear();
    this.userSignal.set(null);
  }

  refreshToken(refreshToken: string | null) {
    if (!refreshToken) {
      return throwError(() => new Error("Missing refresh token"));
    }
    return this.api.refresh({ refreshToken }).pipe(tap((tokens) => this.persistTokens(tokens)));
  }

  fetchMe() {
    return this.api.me().pipe(tap((user) => this.userSignal.set(user)));
  }

  requestPasswordReset(email: string) {
    return this.api.requestPasswordReset(email);
  }

  resetPasswordWithToken(token: string, newPassword: string) {
    return this.api.confirmPasswordReset({ token, newPassword });
  }

  resetPasswordWithCode(email: string, code: string, newPassword: string) {
    return this.api.confirmPasswordReset({ email, code, newPassword });
  }

  isAuthenticated(): boolean {
    return !!this.tokens.getAccessToken();
  }

  hasAdminRole(): boolean {
    const u: any = this.userSignal();
    return (u?.user?.roles || []).includes("admin") || u?.user?.role === "admin";
  }

  private persistSession(session: any) {
    if (session?.token) {
      this.tokens.setTokens(session.token);
    }
  }

  private persistTokens(tokens: AuthTokenDto) {
    this.tokens.setTokens(tokens);
  }
}
