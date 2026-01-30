import { Injectable } from "@angular/core";
import { HttpClient, HttpParams } from "@angular/common/http";
import { Observable, catchError, throwError } from "rxjs";
import {
  CreateNoteRequestDto,
  NoteDto,
  NoteFolderDto,
  NoteRevisionDto,
  NoteShareDto,
  NoteTagCountDto,
  UpdateNoteRequestDto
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

  listNotes(params: {
    state?: "active" | "archived" | "trash";
    folderId?: string | null;
    tag?: string | null;
    q?: string;
    page?: number;
    pageSize?: number;
    sort?: "updatedAt" | "createdAt";
  } = {}) {
    let httpParams = new HttpParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        httpParams = httpParams.set(key, String(value));
      }
    });
    return this.http
      .get<{ items: NoteDto[]; page: number; pageSize: number; total: number }>(
        this.url(endpoints.notes.root),
        { params: httpParams }
      )
      .pipe(catchError(this.handleError));
  }

  getNote(id: string) {
    return this.http.get<NoteDto>(this.url(endpoints.notes.note(id))).pipe(catchError(this.handleError));
  }

  createNote(payload: CreateNoteRequestDto) {
    return this.http.post<NoteDto>(this.url(endpoints.notes.root), payload).pipe(catchError(this.handleError));
  }

  updateNote(id: string, patch: UpdateNoteRequestDto) {
    return this.http
      .patch<NoteDto>(this.url(endpoints.notes.note(id)), patch)
      .pipe(catchError(this.handleError));
  }

  softDelete(id: string) {
    return this.http.delete<void>(this.url(endpoints.notes.note(id))).pipe(catchError(this.handleError));
  }

  restore(id: string) {
    return this.http.post<NoteDto>(this.url(endpoints.notes.restore(id)), {}).pipe(catchError(this.handleError));
  }

  hardDelete(id: string) {
    return this.http.delete<void>(this.url(endpoints.notes.hard(id))).pipe(catchError(this.handleError));
  }

  listFolders() {
    return this.http
      .get<NoteFolderDto[]>(this.url(endpoints.notes.folders))
      .pipe(catchError(this.handleError));
  }

  createFolder(payload: { name: string }) {
    return this.http
      .post<NoteFolderDto>(this.url(endpoints.notes.folders), payload)
      .pipe(catchError(this.handleError));
  }

  updateFolder(id: string, payload: { name?: string; order?: number }) {
    return this.http
      .patch<NoteFolderDto>(this.url(endpoints.notes.folder(id)), payload)
      .pipe(catchError(this.handleError));
  }

  deleteFolder(id: string) {
    return this.http.delete<void>(this.url(endpoints.notes.folder(id))).pipe(catchError(this.handleError));
  }

  listTags(state?: "active" | "archived" | "trash") {
    let httpParams = new HttpParams();
    if (state) httpParams = httpParams.set("state", state);
    return this.http
      .get<NoteTagCountDto[]>(this.url(endpoints.notes.tags), { params: httpParams })
      .pipe(catchError(this.handleError));
  }

  listRevisions(noteId: string) {
    return this.http
      .get<NoteRevisionDto[]>(this.url(endpoints.notes.revisions(noteId)))
      .pipe(catchError(this.handleError));
  }

  createRevision(noteId: string, payload: { title?: string; content?: string }) {
    return this.http
      .post<NoteRevisionDto>(this.url(endpoints.notes.revisions(noteId)), payload)
      .pipe(catchError(this.handleError));
  }

  restoreRevision(noteId: string, revId: string) {
    return this.http
      .post<NoteDto>(this.url(endpoints.notes.revisionRestore(noteId, revId)), {})
      .pipe(catchError(this.handleError));
  }

  createShare(noteId: string, payload: { visibility?: "private" | "public" | "link"; expiresAt?: string }) {
    return this.http
      .post<NoteShareDto>(this.url(endpoints.notes.share(noteId)), payload)
      .pipe(catchError(this.handleError));
  }

  deleteShare(shareId: string) {
    return this.http.delete<void>(this.url(endpoints.notes.shareDelete(shareId))).pipe(catchError(this.handleError));
  }

  getPublicNote(token: string) {
    return this.http
      .get<NoteDto>(this.url(endpoints.notes.publicNote(token)))
      .pipe(catchError(this.handleError));
  }

  private handleError(error: unknown) {
    return throwError(() => error);
  }
}
