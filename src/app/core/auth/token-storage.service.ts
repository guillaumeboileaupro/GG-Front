import { Injectable } from "@angular/core";
import { AuthTokenDto } from "personal-cloud-shared";

const ACCESS_KEY = "pc_access_token";
const REFRESH_KEY = "pc_refresh_token";

@Injectable({ providedIn: "root" })
export class TokenStorageService {
  setTokens(tokens: AuthTokenDto) {
    if (tokens.accessToken) localStorage.setItem(ACCESS_KEY, tokens.accessToken);
    if (tokens.refreshToken) localStorage.setItem(REFRESH_KEY, tokens.refreshToken);
  }

  getAccessToken() {
    return localStorage.getItem(ACCESS_KEY);
  }

  getRefreshToken() {
    return localStorage.getItem(REFRESH_KEY);
  }

  clear() {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  }
}
