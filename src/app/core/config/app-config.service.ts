import { Injectable } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { firstValueFrom } from "rxjs";

export type AppConfig = {
  apiUrl: string;
  googleMapsApiKey?: string;
  ftpEnabled?: boolean;
  loginOtpEnabled?: boolean;
  passwordManagerEnabled?: boolean;
  passwordManagerUrl?: string;
};

@Injectable({ providedIn: "root" })
export class AppConfigService {
    private cfg: AppConfig = {
        apiUrl: "",
        googleMapsApiKey: "",
        ftpEnabled: true,
        loginOtpEnabled: false,
        passwordManagerEnabled: true,
        passwordManagerUrl: ""
    };

    constructor(private http: HttpClient) {}

    async load(): Promise<void> {
        this.cfg = await firstValueFrom(
            this.http.get<AppConfig>("/assets/app-config.json", {
                params: { v: String(Date.now()) }
            })
        );
        // Force proxy in local dev to avoid CORS/401 due to mixed API origins.
        if (this.runtimeLocation()?.hostname === "localhost") {
            this.cfg.apiUrl = "";
        }
        if (typeof this.cfg.ftpEnabled !== "boolean") {
            this.cfg.ftpEnabled = true;
        }
        if (typeof this.cfg.loginOtpEnabled !== "boolean") {
            this.cfg.loginOtpEnabled = false;
        }
        if (typeof this.cfg.passwordManagerEnabled !== "boolean") {
            this.cfg.passwordManagerEnabled = true;
        }
    }

    get apiUrl(): string {
        if (this.runtimeLocation()?.hostname === "localhost") {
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

    get passwordManagerEnabled(): boolean {
        return this.cfg.passwordManagerEnabled === true;
    }

    get passwordManagerUrl(): string {
        const configured = (this.cfg.passwordManagerUrl || "").trim();
        if (configured) {
            return configured;
        }

        const location = this.runtimeLocation();
        if (!location) {
            return "http://localhost:8222";
        }

        const { protocol, hostname } = location;
        const cleanProtocol = protocol === "https:" ? "https:" : "http:";
        const isIpHost = /^(\d{1,3}\.){3}\d{1,3}$/.test(hostname);

        if (hostname === "localhost" || hostname === "127.0.0.1" || isIpHost) {
            return `${cleanProtocol}//${hostname}:8222`;
        }

        const labels = hostname.split(".").filter(Boolean);
        const baseDomain = labels.length > 2 ? labels.slice(-2).join(".") : hostname;
        return `${cleanProtocol}//vault.${baseDomain}`;
    }

    private runtimeLocation(): Location | null {
        return typeof window === "undefined" ? null : window.location;
    }

}
