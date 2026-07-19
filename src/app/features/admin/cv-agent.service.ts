import { HttpClient } from "@angular/common/http";
import { Injectable } from "@angular/core";
import { Observable } from "rxjs";
import { environment } from "../../../environments/environment";
import { AppConfigService } from "../../core/config/app-config.service";

export type CvApplicationStatus = "draft" | "generated" | "reviewed" | "sent" | "archived";
export type CvAgentChatRole = "user" | "assistant";
export type CvAgentLanguage = "fr" | "en";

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

export type CvAgentKnowledgeDto = {
  ownerOnly: boolean;
  ownerEmail: string;
  sourceRoot: string;
  sourceAvailable: boolean;
  schemaVersion: number;
  sourceDigest: string;
  competencies: number;
  experiences: number;
  education: number;
  projects: number;
  researchOutputs: number;
  memoryFacts: number;
  historicalCvs: number;
  sourceDocuments: number;
  initializedAt: string;
  updatedAt: string;
};

export type CvAgentModelOption = {
  selector: string;
  provider: string;
  model: string;
  label: string;
  key_env: string;
  configured: boolean;
  free: boolean;
  recommended: boolean;
  experimental: boolean;
  note: string;
};

export type CvAgentModelsDto = {
  active_selector: string;
  options: CvAgentModelOption[];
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

export type CvAgentQuestion = {
  source: "deterministic" | "llm";
  questionId?: number;
  question: string;
  rationale: string;
  requirement?: string;
};

export type CvAgentEditorialReference = {
  sourceId: string;
  filename: string;
  sourcePath: string;
  tagline: string;
  score: number;
  metrics?: {
    characters?: number;
    lines?: number;
    bulletLikeLines?: number;
  };
};

export type CvAgentDensity = {
  status?: "ok" | "too_light";
  draftCharacters?: number;
  medianReferenceCharacters?: number;
  ratio?: number;
};

export type CvApplicationDto = {
  id: string;
  agentRunId: string;
  company: string;
  role: string;
  offerUrl: string;
  offerText: string;
  cvLang: CvAgentLanguage;
  letterLang: CvAgentLanguage;
  includeLetter: boolean;
  selector: string;
  variant: string;
  status: CvApplicationStatus;
  engine: "typescript" | "cv-repository";
  model: string;
  analysis: CvAgentAnalysis;
  targetedCv: CvAgentTargetedCv;
  questions: CvAgentQuestion[];
  coverLetter: string;
  templateName: string;
  cvDownloadReady: boolean;
  letterDownloadReady: boolean;
  sourceDownloadReady?: boolean;
  editorialReferences?: CvAgentEditorialReference[];
  density?: CvAgentDensity;
  knowledgeDigest?: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
};

export type AnalyzeCvApplicationRequest = {
  company: string;
  role: string;
  offerUrl?: string;
  offerText: string;
  selector?: string;
  variant?: string;
  cvLang: CvAgentLanguage;
  includeLetter: boolean;
  letterLang: CvAgentLanguage;
};

export type CvAgentAnswerRequest = {
  questionId?: number;
  question: string;
  answer: string;
};

@Injectable({ providedIn: "root" })
export class CvAgentService {
  constructor(private readonly http: HttpClient, private readonly config: AppConfigService) {}

  models(): Observable<CvAgentModelsDto> {
    return this.http.get<CvAgentModelsDto>(this.url("/cv-agent/models"));
  }

  knowledge(): Observable<CvAgentKnowledgeDto> {
    return this.http.get<CvAgentKnowledgeDto>(this.url("/cv-agent/knowledge"));
  }

  reimportKnowledge(): Observable<CvAgentKnowledgeDto> {
    return this.http.post<CvAgentKnowledgeDto>(this.url("/cv-agent/knowledge/reimport"), {});
  }

  list(): Observable<CvApplicationDto[]> {
    return this.http.get<CvApplicationDto[]>(this.url("/cv-agent"));
  }

  session(): Observable<CvAgentSessionDto> {
    return this.http.get<CvAgentSessionDto>(this.url("/cv-agent/session"));
  }

  chat(message: string, selector?: string, runId?: string): Observable<CvAgentSessionDto> {
    return this.http.post<CvAgentSessionDto>(this.url("/cv-agent/chat"), { message, selector, runId });
  }

  clearSession(): Observable<CvAgentSessionDto> {
    return this.http.delete<CvAgentSessionDto>(this.url("/cv-agent/session"));
  }

  analyze(payload: AnalyzeCvApplicationRequest): Observable<CvApplicationDto> {
    return this.http.post<CvApplicationDto>(this.url("/cv-agent/analyze"), payload);
  }

  answer(id: string, answers: CvAgentAnswerRequest[], selector?: string): Observable<CvApplicationDto> {
    return this.http.post<CvApplicationDto>(this.url(`/cv-agent/${id}/answers`), { answers, selector });
  }

  generate(
    id: string,
    payload: {
      selector?: string;
      cvLang: CvAgentLanguage;
      includeLetter: boolean;
      letterLang: CvAgentLanguage;
    }
  ): Observable<CvApplicationDto> {
    return this.http.post<CvApplicationDto>(this.url(`/cv-agent/${id}/generate`), payload);
  }

  revise(
    id: string,
    payload: {
      instruction: string;
      selector?: string;
      cvLang: CvAgentLanguage;
      includeLetter: boolean;
      letterLang: CvAgentLanguage;
    }
  ): Observable<CvApplicationDto> {
    return this.http.post<CvApplicationDto>(this.url(`/cv-agent/${id}/revise`), payload);
  }

  proposePublicProfile(instruction: string, selector?: string): Observable<CvAgentSessionDto> {
    return this.http.post<CvAgentSessionDto>(this.url("/cv-agent/public-profile/propose"), { instruction, selector });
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

  downloadCvSource(id: string): Observable<Blob> {
    return this.http.get(this.url(`/cv-agent/${id}/download/cv-source`), { responseType: "blob" });
  }

  downloadLetterSource(id: string): Observable<Blob> {
    return this.http.get(this.url(`/cv-agent/${id}/download/letter-source`), { responseType: "blob" });
  }

  update(id: string, payload: { status?: CvApplicationStatus; notes?: string }): Observable<CvApplicationDto> {
    return this.http.patch<CvApplicationDto>(this.url(`/cv-agent/${id}`), payload);
  }

  remove(id: string): Observable<{ ok: true }> {
    return this.http.delete<{ ok: true }>(this.url(`/cv-agent/${id}`));
  }

  private url(path: string): string {
    const base = (this.config.apiUrl || environment.apiUrl || "").trim();
    if (this.isLocalHost(window.location.hostname) || !base) return path;
    return `${base}${path}`;
  }

  private isLocalHost(host: string): boolean {
    return host === "localhost" || host === "127.0.0.1" || host.endsWith(".localhost");
  }
}
