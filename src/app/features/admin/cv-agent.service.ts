import { Injectable } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Observable } from "rxjs";
import { AppConfigService } from "../../core/config/app-config.service";
import { environment } from "../../../environments/environment";

export type CvApplicationStatus = "draft" | "generated" | "reviewed" | "sent" | "archived";
export type CvAgentChatRole = "user" | "assistant";

export type CvAgentChatMessage = {
  role: CvAgentChatRole;
  content: string;
  createdAt: string;
};

export type CvAgentSessionDto = {
  messages: CvAgentChatMessage[];
  pendingPublicProfileSummary: string;
  pendingPublicProfile: Record<string, unknown> | null;
};

export type CvAgentAnalysis = {
  keywords: string[];
  requiredSkills: string[];
  strengths: string[];
  gaps: string[];
  recommendations: string[];
};

export type CvAgentExperience = {
  company: string;
  role: string;
  startDate?: string;
  endDate?: string | null;
  location?: string;
  bullets: string[];
};

export type CvAgentTargetedCv = {
  title: string;
  summary: string;
  skills: string[];
  experiences: CvAgentExperience[];
};

export type CvApplicationDto = {
  id: string;
  company: string;
  role: string;
  offerUrl: string;
  offerText: string;
  language: string;
  status: CvApplicationStatus;
  engine: "local" | "llm";
  model: string;
  analysis: CvAgentAnalysis;
  targetedCv: CvAgentTargetedCv;
  coverLetter: string;
  templateName: string;
  cvDownloadReady: boolean;
  letterDownloadReady: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
};

export type GenerateCvApplicationRequest = {
  company: string;
  role: string;
  offerUrl?: string;
  offerText: string;
  language?: string;
};

@Injectable({ providedIn: "root" })
export class CvAgentService {
  constructor(private readonly http: HttpClient, private readonly config: AppConfigService) {}

  list(): Observable<CvApplicationDto[]> {
    return this.http.get<CvApplicationDto[]>(this.url("/cv-agent"));
  }

  session(): Observable<CvAgentSessionDto> {
    return this.http.get<CvAgentSessionDto>(this.url("/cv-agent/session"));
  }

  chat(message: string): Observable<CvAgentSessionDto> {
    return this.http.post<CvAgentSessionDto>(this.url("/cv-agent/chat"), { message });
  }

  clearSession(): Observable<CvAgentSessionDto> {
    return this.http.delete<CvAgentSessionDto>(this.url("/cv-agent/session"));
  }

  generate(payload: GenerateCvApplicationRequest): Observable<CvApplicationDto> {
    return this.http.post<CvApplicationDto>(this.url("/cv-agent/generate"), payload);
  }

  proposePublicProfile(instruction: string): Observable<CvAgentSessionDto> {
    return this.http.post<CvAgentSessionDto>(this.url("/cv-agent/public-profile/propose"), { instruction });
  }

  applyPublicProfile(): Observable<{ ok: true; profile: unknown }> {
    return this.http.post<{ ok: true; profile: unknown }>(this.url("/cv-agent/public-profile/apply"), {});
  }

  downloadCv(id: string): Observable<Blob> {
    return this.http.get(this.url(`/cv-agent/${id}/download/cv`), { responseType: "blob" });
  }

  downloadLetter(id: string): Observable<Blob> {
    return this.http.get(this.url(`/cv-agent/${id}/download/letter`), { responseType: "blob" });
  }

  update(id: string, payload: { status?: CvApplicationStatus; notes?: string }): Observable<CvApplicationDto> {
    return this.http.patch<CvApplicationDto>(this.url(`/cv-agent/${id}`), payload);
  }

  remove(id: string): Observable<{ ok: true }> {
    return this.http.delete<{ ok: true }>(this.url(`/cv-agent/${id}`));
  }

  private url(path: string): string {
    const base = (this.config.apiUrl || environment.apiUrl || "").trim();
    if (this.forceProxyInLocal() || !base) return path;
    return `${base}${path}`;
  }

  private forceProxyInLocal(): boolean {
    try {
      const host = window.location.hostname;
      return host === "localhost" || host === "127.0.0.1" || host.endsWith(".localhost");
    } catch {
      return false;
    }
  }
}
