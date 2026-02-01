import { Injectable } from "@angular/core";
import { HttpClient, HttpParams } from "@angular/common/http";
import { Observable, catchError, throwError } from "rxjs";
import { environment } from "../../../environments/environment";
import { AppConfigService } from "../config/app-config.service";
import {
  CreateShareRequestDto,
  PatchShareRequestDto,
  ResolveShareResponseDto,
  ShareLinkDto,
  ShareListResponseDto
} from "personal-cloud-shared";
import { endpoints } from "./endpoints";

@Injectable({ providedIn: "root" })
export class SharesApiService {
  constructor(private http: HttpClient, private cfg: AppConfigService) {}

  private url(path: string) {
    const base = (this.cfg.apiUrl || environment.apiUrl || "").trim();
    if (this.forceProxyInLocal()) return path;
    if (!base) return path;
    return `${base}${path}`;
  }

  private forceProxyInLocal(): boolean {
    try {
      return window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
    } catch {
      return false;
    }
  }

  listShares(params: { state?: string; targetType?: string; q?: string; page?: number; pageSize?: number } = {}) {
    let httpParams = new HttpParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        httpParams = httpParams.set(key, String(value));
      }
    });
    return this.http.get<ShareListResponseDto>(this.url(endpoints.shares.root), { params: httpParams });
  }

  createShare(payload: CreateShareRequestDto) {
    return this.http.post<ShareLinkDto>(this.url(endpoints.shares.root), payload);
  }

  patchShare(id: string, payload: PatchShareRequestDto) {
    return this.http.patch<ShareLinkDto>(this.url(endpoints.shares.share(id)), payload);
  }

  revokeShare(id: string) {
    return this.http.delete<void>(this.url(endpoints.shares.share(id)));
  }

  resolvePublicShare(token: string) {
    return this.http.get<ResolveShareResponseDto>(this.url(endpoints.shares.publicShare(token)));
  }
}
