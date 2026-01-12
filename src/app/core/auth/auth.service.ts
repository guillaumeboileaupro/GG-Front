import { Injectable, computed, signal } from "@angular/core";
import { tap } from "rxjs";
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
      tap((tokens) => this.persistTokens(tokens)),
      tap(() => this.fetchMe().subscribe())
    );
  }

  logout() {
    this.tokens.clear();
    this.userSignal.set(null);
  }

  refreshToken(refreshToken: string | null) {
    if (!refreshToken) {
      return this.api.refresh({ refreshToken: "" });
    }
    return this.api.refresh({ refreshToken }).pipe(tap((tokens) => this.persistTokens(tokens)));
  }

  fetchMe() {
    return this.api.me().pipe(tap((user) => this.userSignal.set(user)));
  }

  isAuthenticated(): boolean {
    return !!this.tokens.getAccessToken();
  }

  hasAdminRole(): boolean {
    return (this.userSignal()?.roles || []).includes("admin");
  }

  private persistTokens(tokens: AuthTokenDto) {
    this.tokens.setTokens(tokens);
  }
}
