import { Injectable, computed, signal } from "@angular/core";
import { catchError, filter, finalize, firstValueFrom, map, of, switchMap, take, tap, timeout, timer } from "rxjs";
import { ApiService } from "../api/api.service";
import { TokenStorageService } from "./token-storage.service";
import { AuthSessionDto, AuthTokenDto, LoginRequestDto, RegisterRequestDto, UserDto } from "personal-cloud-shared";

export const USER_FEATURE_KEYS = [
  "drive",
  "files",
  "photos",
  "media",
  "albums",
  "shares",
  "storage",
  "calendar",
  "weather",
  "passwordManager",
  "notes",
  "mail",
  "contacts",
  "cv",
  "monitoring"
] as const;

export type UserFeatureKey = (typeof USER_FEATURE_KEYS)[number];

type UserFeatureFlags = Partial<Record<UserFeatureKey, boolean>>;

const DEFAULT_USER_FEATURE_FLAGS: Record<UserFeatureKey, boolean> = {
  drive: true,
  files: true,
  photos: true,
  media: true,
  albums: true,
  shares: true,
  storage: true,
  calendar: true,
  weather: true,
  passwordManager: true,
  notes: true,
  mail: true,
  contacts: true,
  cv: true,
  monitoring: true
};

@Injectable({ providedIn: "root" })
export class AuthService {
  private userSignal = signal<UserDto | null>(null);
  private accessTokenSignal = signal<string | null>(null);
  private initPromise: Promise<void> | null = null;
  user = computed(() => this.userSignal());

  constructor(private api: ApiService, private tokens: TokenStorageService) {
    this.accessTokenSignal.set(this.tokens.getAccessToken());
  }

  async initFromStorage(): Promise<void> {
    if (this.userSignal()) {
      return;
    }

    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = this.restoreSession().finally(() => {
      this.initPromise = null;
    });

    return this.initPromise;
  }

  login(payload: LoginRequestDto) {
    return this.ensureCsrfReady().pipe(
      switchMap(() => this.api.login(payload)),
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
    return this.ensureCsrfReady().pipe(
      switchMap(() => this.api.register(payload)),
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
    this.ensureCsrfReady().pipe(
      switchMap(() => this.api.logout()),
      catchError(() => of(null)),
      finalize(() => this.clearLocalSession())
    ).subscribe();
  }

  refreshToken() {
    return this.ensureCsrfReady().pipe(
      switchMap(() => this.api.refresh()),
      tap((tokens) => this.persistTokens(tokens))
    );
  }

  fetchMe() {
    return this.api.me().pipe(
      tap((payload) => {
        this.userSignal.set(payload.user);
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
    const roles =
      u && typeof u === "object" && "roles" in u
        ? (((u as { roles?: string[] }).roles || []).map((r) => r.toLowerCase()))
        : [];
    const role = (u?.role || "").toLowerCase();
    return roles.includes("admin") || role.includes("admin");
  }

  hasFeature(feature: UserFeatureKey): boolean {
    const user = this.userSignal() as (UserDto & { featureFlags?: UserFeatureFlags }) | null;
    if (!user) {
      return false;
    }
    const value = user.featureFlags?.[feature];
    if (typeof value === "boolean") {
      return value;
    }
    return DEFAULT_USER_FEATURE_FLAGS[feature] === true;
  }

  private persistSession(session: AuthSessionDto) {
    this.tokens.setTokens(session.token);
    this.accessTokenSignal.set(session.token?.accessToken || null);
  }

  private persistTokens(tokens: AuthTokenDto) {
    this.tokens.setTokens(tokens);
    this.accessTokenSignal.set(tokens.accessToken || null);
  }

  private clearCsrfCookie() {
    if (typeof document === "undefined") return;
    document.cookie = "pc_csrf=; Path=/; Max-Age=0; SameSite=Lax";
  }

  private ensureCsrfReady() {
    return this.api.initCsrf().pipe(switchMap(() => this.waitForCsrfCookie()));
  }

  private waitForCsrfCookie() {
    return timer(0, 25).pipe(
      map(() => this.readCookie("pc_csrf")),
      filter((token): token is string => !!token),
      take(1),
      timeout({ first: 1000 }),
      catchError(() => of(null))
    );
  }

  private readCookie(name: string): string | null {
    if (typeof document === "undefined" || !document.cookie) {
      return null;
    }
    const entries = document.cookie.split(";");
    for (const rawEntry of entries) {
      const [rawName, ...rawValueParts] = rawEntry.trim().split("=");
      if (rawName !== name) continue;
      const rawValue = rawValueParts.join("=");
      try {
        return decodeURIComponent(rawValue);
      } catch {
        return rawValue || null;
      }
    }
    return null;
  }

  private clearLocalSession() {
    this.tokens.clear();
    this.userSignal.set(null);
    this.accessTokenSignal.set(null);
    this.clearCsrfCookie();
  }

  private async restoreSession(): Promise<void> {
    const accessToken = this.tokens.getAccessToken();
    if (accessToken) {
      this.accessTokenSignal.set(accessToken);
      const restoredFromToken = await this.fetchMeSafe();
      if (restoredFromToken) {
        return;
      }
    }

    const restoredFromRefresh = await this.refreshAndFetchMeSafe();
    if (!restoredFromRefresh) {
      this.clearLocalSession();
    }
  }

  private async fetchMeSafe(): Promise<boolean> {
    return firstValueFrom(
      this.fetchMe().pipe(
        map(() => true),
        catchError(() => of(false))
      )
    );
  }

  private async refreshAndFetchMeSafe(): Promise<boolean> {
    return firstValueFrom(
      this.refreshToken().pipe(
        switchMap(() => this.fetchMe()),
        map(() => true),
        catchError(() => of(false))
      )
    );
  }
}
