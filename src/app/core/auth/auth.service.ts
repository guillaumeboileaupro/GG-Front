import { Injectable, computed, signal } from "@angular/core";
import { catchError, finalize, firstValueFrom, of, tap } from "rxjs";
import { ApiService } from "../api/api.service";
import { TokenStorageService } from "./token-storage.service";
import { AuthSessionDto, AuthTokenDto, LoginRequestDto, MeDto, RegisterRequestDto, UserDto } from "personal-cloud-shared";

@Injectable({ providedIn: "root" })
export class AuthService {
  private userSignal = signal<UserDto | null>(null);
  private accessTokenSignal = signal<string | null>(null);
  user = computed(() => this.userSignal());

  constructor(private api: ApiService, private tokens: TokenStorageService) {
    this.accessTokenSignal.set(this.tokens.getAccessToken());
    this.syncAccessTokenCookie(this.accessTokenSignal());
  }

  async initFromStorage(): Promise<void> {
    if (!this.tokens.getAccessToken() || this.userSignal()) {
      return;
    }
    await firstValueFrom(
      this.fetchMe().pipe(
        catchError(() => {
          this.logout(false);
          return of(null);
        })
      )
    );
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

  logout(remote = true) {
    if (!remote) {
      this.clearLocalSession();
      return;
    }
    this.api.logout().pipe(
      catchError(() => of(null)),
      finalize(() => this.clearLocalSession())
    ).subscribe();
  }

  refreshToken() {
    return this.api.refresh().pipe(tap((tokens) => this.persistTokens(tokens)));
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
    return !!this.accessTokenSignal();
  }

  getAccessToken(): string | null {
    return this.accessTokenSignal();
  }

  hasAdminRole(): boolean {
    const u = this.userSignal();
    const roles = ((u as unknown as { roles?: string[] })?.roles || []).map((r) => r.toLowerCase());
    const role = (u?.role || "").toLowerCase();
    return roles.includes("admin") || role.includes("admin");
  }

  private persistSession(session: AuthSessionDto) {
    this.tokens.setTokens(session.token);
    this.accessTokenSignal.set(session.token?.accessToken || null);
    this.syncAccessTokenCookie(session.token?.accessToken || null);
  }

  private persistTokens(tokens: AuthTokenDto) {
    this.tokens.setTokens(tokens);
    if (tokens.accessToken) {
      this.accessTokenSignal.set(tokens.accessToken);
      this.syncAccessTokenCookie(tokens.accessToken);
    }
  }

  private syncAccessTokenCookie(token: string | null) {
    if (typeof document === "undefined") return;
    if (!token) {
      document.cookie = "pc_at=; Path=/; Max-Age=0; SameSite=Lax";
      return;
    }
    const secure = typeof window !== "undefined" && window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `pc_at=${encodeURIComponent(token)}; Path=/; SameSite=Lax${secure}`;
  }

  private clearCsrfCookie() {
    if (typeof document === "undefined") return;
    document.cookie = "pc_csrf=; Path=/; Max-Age=0; SameSite=Lax";
  }

  private clearLocalSession() {
    this.tokens.clear();
    this.userSignal.set(null);
    this.accessTokenSignal.set(null);
    this.syncAccessTokenCookie(null);
    this.clearCsrfCookie();
  }
}
