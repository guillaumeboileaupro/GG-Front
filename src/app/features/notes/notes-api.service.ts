import { Injectable } from "@angular/core";
import { HttpClient, HttpParams } from "@angular/common/http";
import { Observable, catchError, throwError } from "rxjs";
import {
  CreateNotePageRequestDto,
  UpdateNotePageRequestDto,
  NoteDto,
  NotePageDto,
  NotePageListResponseDto,
  NoteBlockDto,
  CreateNoteBlockRequestDto,
  UpdateNoteBlockRequestDto,
  ReorderBlocksRequestDto,
  NoteSearchResponseDto,
  NoteTemplateDto,
  CreateNoteTemplateRequestDto,
  CreatePageFromTemplateRequestDto,
  NotePageRevisionDto,
  ShareLinkDto,
  CreateNoteLinkRequestDto
} from "personal-cloud-shared";
import { AppConfigService } from "../../core/config/app-config.service";
import { environment } from "../../../environments/environment";
import { endpoints } from "../../core/api/endpoints";

@Injectable({ providedIn: "root" })
export class NotesApiService {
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

  listPages(params: {
    state?: "active" | "archived" | "trash";
    parentId?: string | null;
    q?: string;
    page?: number;
    pageSize?: number;
    sort?: "updatedAt" | "title";
  } = {}) {
    let httpParams = new HttpParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        httpParams = httpParams.set(key, String(value));
      }
    });
    return this.http
      .get<NotePageListResponseDto>(
        this.url(endpoints.notes.pages),
        { params: httpParams }
      )
      .pipe(catchError(this.handleError));
  }

  getPage(id: string) {
    return this.http.get<NotePageDto>(this.url(endpoints.notes.page(id))).pipe(catchError(this.handleError));
  }

  createPage(payload: CreateNotePageRequestDto) {
    return this.http.post<NotePageDto>(this.url(endpoints.notes.pages), payload).pipe(catchError(this.handleError));
  }

  updatePage(id: string, patch: UpdateNotePageRequestDto) {
    return this.http
      .patch<NotePageDto>(this.url(endpoints.notes.page(id)), patch)
      .pipe(catchError(this.handleError));
  }

  softDeletePage(id: string) {
    return this.http.delete<NotePageDto>(this.url(endpoints.notes.page(id))).pipe(catchError(this.handleError));
  }

  restorePage(id: string) {
    return this.http.post<NotePageDto>(this.url(endpoints.notes.pageRestore(id)), {}).pipe(catchError(this.handleError));
  }

  hardDeletePage(id: string) {
    return this.http.delete<void>(this.url(endpoints.notes.pageHard(id))).pipe(catchError(this.handleError));
  }

  listBlocks(pageId: string) {
    return this.http.get<NoteBlockDto[]>(this.url(endpoints.notes.pageBlocks(pageId))).pipe(catchError(this.handleError));
  }

  createBlock(pageId: string, payload: CreateNoteBlockRequestDto) {
    return this.http.post<NoteBlockDto>(this.url(endpoints.notes.pageBlocks(pageId)), payload).pipe(catchError(this.handleError));
  }

  updateBlock(blockId: string, payload: UpdateNoteBlockRequestDto) {
    return this.http.patch<NoteBlockDto>(this.url(endpoints.notes.block(blockId)), payload).pipe(catchError(this.handleError));
  }

  reorderBlocks(payload: ReorderBlocksRequestDto) {
    return this.http.post<{ ok: true }>(this.url(endpoints.notes.reorder), payload).pipe(catchError(this.handleError));
  }

  deleteBlock(blockId: string) {
    return this.http.delete<void>(this.url(endpoints.notes.block(blockId))).pipe(catchError(this.handleError));
  }

  listBacklinks(pageId: string) {
    return this.http.get<NotePageDto[]>(this.url(endpoints.notes.backlinks(pageId))).pipe(catchError(this.handleError));
  }

  createLink(payload: CreateNoteLinkRequestDto) {
    return this.http.post<{ ok: true }>(this.url(endpoints.notes.links), payload).pipe(catchError(this.handleError));
  }

  deleteLink(id: string) {
    return this.http.delete<{ ok: true }>(this.url(endpoints.notes.links + "/" + id)).pipe(catchError(this.handleError));
  }

  search(q: string) {
    const params = new HttpParams().set("q", q);
    return this.http.get<NoteSearchResponseDto>(this.url(endpoints.notes.search), { params }).pipe(catchError(this.handleError));
  }

  listTemplates() {
    return this.http.get<NoteTemplateDto[]>(this.url(endpoints.notes.templates)).pipe(catchError(this.handleError));
  }

  createTemplate(payload: CreateNoteTemplateRequestDto) {
    return this.http.post<NoteTemplateDto>(this.url(endpoints.notes.templates), payload).pipe(catchError(this.handleError));
  }

  createPageFromTemplate(templateId: string, payload: CreatePageFromTemplateRequestDto) {
    return this.http.post<NotePageDto>(this.url(endpoints.notes.pageFromTemplate(templateId)), payload).pipe(catchError(this.handleError));
  }

  listRevisions(pageId: string) {
    return this.http
      .get<NotePageRevisionDto[]>(this.url(endpoints.notes.pageRevisions(pageId)))
      .pipe(catchError(this.handleError));
  }

  createRevision(pageId: string) {
    return this.http
      .post<NotePageRevisionDto>(this.url(endpoints.notes.pageRevisions(pageId)), {})
      .pipe(catchError(this.handleError));
  }

  restoreRevision(pageId: string, revId: string) {
    return this.http
      .post<NotePageDto>(this.url(endpoints.notes.pageRevisionRestore(pageId, revId)), {})
      .pipe(catchError(this.handleError));
  }

  createShare(pageId: string, payload: { expiresAt?: string; allowDownload?: boolean }) {
    return this.http
      .post<ShareLinkDto>(this.url(endpoints.notes.pageShare(pageId)), payload)
      .pipe(catchError(this.handleError));
  }

  listShares(pageId: string) {
    return this.http.get<ShareLinkDto[]>(this.url(endpoints.notes.pageShares(pageId))).pipe(catchError(this.handleError));
  }

  getPublicNote(token: string): Observable<NoteDto> {
    return this.http.get<NoteDto>(this.url(`${endpoints.public.notes}/${token}`)).pipe(catchError(this.handleError));
  }

  private handleError(error: unknown) {
    return throwError(() => error);
  }
}
