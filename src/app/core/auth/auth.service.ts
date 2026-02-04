import { Injectable, computed, signal } from "@angular/core";
import { tap, throwError } from "rxjs";
import { ApiService } from "../api/api.service";
import { TokenStorageService } from "./token-storage.service";
import { AuthSessionDto, AuthTokenDto, LoginRequestDto, MeDto, RegisterRequestDto, UserDto } from "personal-cloud-shared";

@Injectable({ providedIn: "root" })
export class AuthService {
  private userSignal = signal<UserDto | null>(null);
  user = computed(() => this.userSignal());

  constructor(private api: ApiService, private tokens: TokenStorageService) {}

  initFromStorage() {
    if (this.tokens.getAccessToken() && !this.userSignal()) {
      this.fetchMe().subscribe();
    }
  }

  login(payload: LoginRequestDto) {
    return this.api.login(payload).pipe(
      tap((session: AuthSessionDto) => this.persistSession(session)),
      tap((session: AuthSessionDto) => this.userSignal.set(session.user)),
      tap((session: AuthSessionDto) => {
        if (session.token) {
          this.fetchMe().subscribe();
        }
      })
    );
  }

  register(payload: RegisterRequestDto) {
    return this.api.register(payload).pipe(
      tap((session: AuthSessionDto) => this.persistSession(session)),
      tap((session: AuthSessionDto) => this.userSignal.set(session.user)),
      tap((session: AuthSessionDto) => {
        if (session.token) {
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
    return this.api.me().pipe(
      tap((payload) => {
        const resolved = (payload as MeDto)?.user ?? (payload as unknown as UserDto);
        this.userSignal.set(resolved);
      })
    );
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
    const u = this.userSignal();
    const roles = ((u as unknown as { roles?: string[] })?.roles || []).map((r) => r.toLowerCase());
    const role = (u?.role || "").toLowerCase();
    return roles.includes("admin") || role.includes("admin");
  }

  private persistSession(session: AuthSessionDto) {
    this.tokens.setTokens(session.token);
  }

  private persistTokens(tokens: AuthTokenDto) {
    this.tokens.setTokens(tokens);
  }
}
