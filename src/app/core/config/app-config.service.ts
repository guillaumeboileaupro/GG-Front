import { Injectable } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { firstValueFrom } from "rxjs";

export type AppConfig = {
  apiUrl: string;
  googleMapsApiKey?: string;
  ftpEnabled?: boolean;
  loginOtpEnabled?: boolean;
};

@Injectable({ providedIn: "root" })
export class AppConfigService {
    private cfg: AppConfig = {
        apiUrl: "",
        googleMapsApiKey: "",
        ftpEnabled: true,
        loginOtpEnabled: false
    };

    constructor(private http: HttpClient) {}

    async load(): Promise<void> {
        this.cfg = await firstValueFrom(
            this.http.get<AppConfig>("/assets/app-config.json", {
                params: { v: String(Date.now()) }
            })
        );
        // Force proxy in local dev to avoid CORS/401 due to mixed API origins.
        if (typeof window !== "undefined" && window.location.hostname === "localhost") {
            this.cfg.apiUrl = "";
        }
        if (typeof this.cfg.ftpEnabled !== "boolean") {
            this.cfg.ftpEnabled = true;
        }
        if (typeof this.cfg.loginOtpEnabled !== "boolean") {
            this.cfg.loginOtpEnabled = false;
        }
    }

    get apiUrl(): string {
        if (typeof window !== "undefined" && window.location.hostname === "localhost") {
            return "";
        }
        return this.cfg.apiUrl;
    }

    get googleMapsApiKey(): string {
        return this.cfg.googleMapsApiKey ?? "";
    }

    get ftpEnabled(): boolean {
        return this.cfg.ftpEnabled === true;
    }

    get loginOtpEnabled(): boolean {
        return this.cfg.loginOtpEnabled === true;
    }

}
