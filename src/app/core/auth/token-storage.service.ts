import { Injectable } from "@angular/core";
import { AuthTokenDto } from "personal-cloud-shared";

const ACCESS_KEY = "pc_access_token";
const LEGACY_REFRESH_KEY = "pc_refresh_token";

@Injectable({ providedIn: "root" })
export class TokenStorageService {
  constructor() {
    // Legacy cleanup: refresh token must never remain in localStorage.
    try {
      localStorage.removeItem(LEGACY_REFRESH_KEY);
    } catch {
      // ignore storage access errors
    }
  }

  setTokens(tokens: AuthTokenDto) {
    if (tokens.accessToken) localStorage.setItem(ACCESS_KEY, tokens.accessToken);
  }

  getAccessToken() {
    return localStorage.getItem(ACCESS_KEY);
  }

  clear() {
    localStorage.removeItem(ACCESS_KEY);
  }
}
