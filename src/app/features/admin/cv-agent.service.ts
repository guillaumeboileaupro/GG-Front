import { HttpClient } from "@angular/common/http";
import { Injectable } from "@angular/core";
import { Observable } from "rxjs";
import { environment } from "../../../environments/environment";
import { AppConfigService } from "../../core/config/app-config.service";

export type CvApplicationStatus = "draft" | "generated" | "reviewed" | "sent" | "archived";
export type CvAgentChatRole = "user" | "assistant";
export type CvAgentLanguage = "fr" | "en";

export type CvAgentSourceStatus = {
  total: number;
  counts: Record<string, number>;
  repository: string;
  sourceType?: string;
  archiveName?: string;
  branch: string;
  commitSha: string;
  importedAt: string;
  knowledge?: {
    version?: string;
    facts?: number;
    competencies?: number;
    historicalReferences?: number;
  };
};

export type CvAgentSourceImportSummary = {
  ok: true;
  dryRun: boolean;
  archiveName: string;
  checksum: string;
  totalEntries: number;
  imported: number;
  skipped: number;
  counts: Record<string, number>;
  skippedReasons: Record<string, number>;
  facts: number;
  competencies: number;
  status?: CvAgentSourceStatus;
};

export type CvAgentHistoricalReference = {
  path: string;
  tagline: string;
  score: number;
  textSize: number;
};

export type CvAgentChatMessage = {
  role: CvAgentChatRole;
  content: string;
  createdAt: string;
};

export type CvAgentSessionDto = {
  messages: CvAgentChatMessage[];
  pendingPublicProfileSummary: string;
  pendingPublicProfile: Record<string, unknown> | null;
  sourceStatus?: CvAgentSourceStatus;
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

export type CvAgentCompetencyDecision = {
  requirement: string;
  decision: "yes" | "partial" | "no_evidence" | "unknown" | "contradictory" | "rejected";
  confidence: number;
  summary: string;
  evidence: string[];
};

export type CvAgentEvidenceFact = {
  value?: string;
  requirement?: string;
  decision?: string;
  confidence?: number;
};

export type CvAgentAnalysis = {
  keywords: string[];
  requiredSkills: string[];
  strengths: string[];
  transferableSkills?: string[];
  gaps: string[];
  blockers?: string[];
  recommendations: string[];
  verdict?: string;
  matchLevel?: string;
  recommendedPositioning?: string;
  score?: number;
  profileScore?: number;
  criteriaScore?: number;
  geographyScore?: number;
  priority?: "forte" | "moyenne" | "faible";
  competencyDecisions?: CvAgentCompetencyDecision[];
  evidenceFacts?: CvAgentEvidenceFact[];
  warnings?: string[];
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

export type CvApplicationCompileStatus = {
  status?: "pending" | "compiled" | "skipped" | "failed";
  compiledAt?: string;
  bytes?: number;
  engine?: string;
  error?: string;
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
  cvTexReady?: boolean;
  letterTexReady?: boolean;
  cvCompileStatus?: CvApplicationCompileStatus;
  letterCompileStatus?: CvApplicationCompileStatus;
  historicalReferences?: CvAgentHistoricalReference[];
  sourceStatus?: CvAgentSourceStatus;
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

  sourceStatus(): Observable<CvAgentSourceStatus> {
    return this.http.get<CvAgentSourceStatus>(this.url("/cv-agent/sources/status"));
  }

  importSourcesZip(file: File, dryRun = false): Observable<CvAgentSourceImportSummary> {
    const form = new FormData();
    form.append("file", file);
    form.append("dryRun", String(dryRun));
    return this.http.post<CvAgentSourceImportSummary>(this.url("/cv-agent/sources/import-zip"), form);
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

  downloadCvTex(id: string): Observable<Blob> {
    return this.http.get(this.url(`/cv-agent/${id}/download/cv/tex`), { responseType: "blob" });
  }

  downloadLetterTex(id: string): Observable<Blob> {
    return this.http.get(this.url(`/cv-agent/${id}/download/letter/tex`), { responseType: "blob" });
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
