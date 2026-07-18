import { Injectable } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Observable } from "rxjs";
import { AppConfigService } from "../../core/config/app-config.service";
import { environment } from "../../../environments/environment";

export type CvApplicationStatus = "draft" | "generated" | "reviewed" | "sent" | "archived";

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

  generate(payload: GenerateCvApplicationRequest): Observable<CvApplicationDto> {
    return this.http.post<CvApplicationDto>(this.url("/cv-agent/generate"), payload);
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
