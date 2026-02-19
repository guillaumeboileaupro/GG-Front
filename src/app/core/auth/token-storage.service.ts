import { Injectable } from "@angular/core";
import { AuthTokenDto } from "personal-cloud-shared";

@Injectable({ providedIn: "root" })
export class TokenStorageService {
  private accessToken: string | null = null;

  setTokens(tokens: AuthTokenDto) {
    this.accessToken = tokens.accessToken || null;
  }

  getAccessToken() {
    return this.accessToken;
  }

  clear() {
    this.accessToken = null;
  }
}
