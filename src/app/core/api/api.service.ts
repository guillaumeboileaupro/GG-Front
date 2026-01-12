import { Injectable } from "@angular/core";
import { HttpClient, HttpErrorResponse, HttpParams } from "@angular/common/http";
import { Observable, catchError, throwError } from "rxjs";
import {
  AlbumDto,
  AuthTokenDto,
  CalendarEventDto,
  CreateAlbumRequestDto,
  CreateFolderRequestDto,
  CreateShareRequestDto,
  CvDto,
  DriveFileDto,
  LoginRequestDto,
  MailMessageDto,
  MeDto,
  PhotoDto,
  RefreshRequestDto,
  ShareDto,
  UpdateAlbumRequestDto,
  UpdateCalendarEventRequestDto,
  UpdateCvRequestDto,
  UpdateFolderRequestDto
} from "personal-cloud-shared";
import { environment } from "../../../environments/environment";
import { endpoints } from "./endpoints";
import { I18nService } from "../utils/i18n.service";

@Injectable({ providedIn: "root" })
export class ApiService {
  private readonly baseUrl = environment.apiUrl;

  constructor(private http: HttpClient, private i18n: I18nService) {}

  // Auth
  login(payload: LoginRequestDto): Observable<AuthTokenDto> {
    return this.http.post<AuthTokenDto>(this.url(endpoints.auth.login), payload).pipe(catchError(this.handleError));
  }

  refresh(payload: RefreshRequestDto): Observable<AuthTokenDto> {
    return this.http.post<AuthTokenDto>(this.url(endpoints.auth.refresh), payload).pipe(catchError(this.handleError));
  }

  me(): Observable<MeDto> {
    return this.http.get<MeDto>(this.url(endpoints.auth.me)).pipe(catchError(this.handleError));
  }

  // Drive
  listFiles(params: { page?: number; pageSize?: number; folderId?: string; search?: string } = {}) {
    let httpParams = new HttpParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        httpParams = httpParams.set(key, String(value));
      }
    });
    return this.http
      .get<{ items: DriveFileDto[] }>(this.url(endpoints.drive.files), { params: httpParams })
      .pipe(catchError(this.handleError));
  }

  createFolder(payload: CreateFolderRequestDto) {
    return this.http
      .post<DriveFileDto>(this.url(endpoints.drive.folders), payload)
      .pipe(catchError(this.handleError));
  }

  updateFolder(id: string, payload: UpdateFolderRequestDto) {
    return this.http
      .patch<DriveFileDto>(`${this.url(endpoints.drive.folders)}/${id}`, payload)
      .pipe(catchError(this.handleError));
  }

  uploadFile(folderId: string | null, file: File) {
    const form = new FormData();
    form.append("file", file);
    if (folderId) {
      form.append("folderId", folderId);
    }
    return this.http
      .post<DriveFileDto>(this.url(endpoints.drive.files), form, { reportProgress: true, observe: "events" })
      .pipe(catchError(this.handleError));
  }

  downloadFile(id: string) {
    return this.http
      .get(this.url(endpoints.drive.fileDownload(id)), { responseType: "blob", observe: "response" })
      .pipe(catchError(this.handleError));
  }

  deleteFile(id: string) {
    return this.http.delete<void>(`${this.url(endpoints.drive.file(id))}`).pipe(catchError(this.handleError));
  }

  restoreFile(id: string) {
    return this.http
      .post<void>(this.url(endpoints.drive.fileRestore(id)), {})
      .pipe(catchError(this.handleError));
  }

  // Photos
  getTimeline(params: { page?: number; pageSize?: number } = {}) {
    let httpParams = new HttpParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) httpParams = httpParams.set(key, String(value));
    });
    return this.http
      .get<{ items: PhotoDto[] }>(this.url(endpoints.photos.timeline), { params: httpParams })
      .pipe(catchError(this.handleError));
  }

  // Albums
  listAlbums() {
    return this.http.get<AlbumDto[]>(this.url(endpoints.albums.root)).pipe(catchError(this.handleError));
  }

  createAlbum(payload: CreateAlbumRequestDto) {
    return this.http.post<AlbumDto>(this.url(endpoints.albums.root), payload).pipe(catchError(this.handleError));
  }

  updateAlbum(id: string, payload: UpdateAlbumRequestDto) {
    return this.http.patch<AlbumDto>(this.url(endpoints.albums.album(id)), payload).pipe(catchError(this.handleError));
  }

  deleteAlbum(id: string) {
    return this.http.delete<void>(this.url(endpoints.albums.album(id))).pipe(catchError(this.handleError));
  }

  // Shares
  listShares() {
    return this.http.get<ShareDto[]>(this.url(endpoints.shares.root)).pipe(catchError(this.handleError));
  }

  createShare(payload: CreateShareRequestDto) {
    return this.http.post<ShareDto>(this.url(endpoints.shares.root), payload).pipe(catchError(this.handleError));
  }

  revokeShare(id: string) {
    return this.http.delete<void>(this.url(endpoints.shares.share(id))).pipe(catchError(this.handleError));
  }

  resolvePublicShare(token: string) {
    return this.http
      .get(this.url(endpoints.shares.publicShare(token)))
      .pipe(catchError(this.handleError));
  }

  // Calendar
  listEvents() {
    return this.http.get<CalendarEventDto[]>(this.url(endpoints.calendar.root)).pipe(catchError(this.handleError));
  }

  createEvent(payload: CalendarEventDto) {
    return this.http.post<CalendarEventDto>(this.url(endpoints.calendar.root), payload).pipe(catchError(this.handleError));
  }

  updateEvent(id: string, payload: UpdateCalendarEventRequestDto) {
    return this.http
      .patch<CalendarEventDto>(this.url(endpoints.calendar.event(id)), payload)
      .pipe(catchError(this.handleError));
  }

  deleteEvent(id: string) {
    return this.http.delete<void>(this.url(endpoints.calendar.event(id))).pipe(catchError(this.handleError));
  }

  // Mail
  listMessages(params: { page?: number; pageSize?: number } = {}) {
    let httpParams = new HttpParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) httpParams = httpParams.set(key, String(value));
    });
    return this.http
      .get<{ items: MailMessageDto[] }>(this.url(endpoints.mail.root), { params: httpParams })
      .pipe(catchError(this.handleError));
  }

  getMessage(id: string) {
    return this.http.get<MailMessageDto>(this.url(endpoints.mail.message(id))).pipe(catchError(this.handleError));
  }

  // CV
  listCv() {
    return this.http.get<CvDto[]>(this.url(endpoints.cv.root)).pipe(catchError(this.handleError));
  }

  getCv(id: string) {
    return this.http.get<CvDto>(this.url(endpoints.cv.item(id))).pipe(catchError(this.handleError));
  }

  createCv(payload: CvDto) {
    return this.http.post<CvDto>(this.url(endpoints.cv.root), payload).pipe(catchError(this.handleError));
  }

  updateCv(id: string, payload: UpdateCvRequestDto) {
    return this.http.patch<CvDto>(this.url(endpoints.cv.item(id)), payload).pipe(catchError(this.handleError));
  }

  getPublicCv(id: string) {
    return this.http.get<CvDto>(this.url(endpoints.cv.publicItem(id))).pipe(catchError(this.handleError));
  }

  // Admin
  listUsers() {
    return this.http.get<MeDto[]>(this.url(endpoints.admin.users)).pipe(catchError(this.handleError));
  }

  listGroups() {
    return this.http.get<any[]>(this.url(endpoints.admin.groups)).pipe(catchError(this.handleError));
  }

  listAcl() {
    return this.http.get<any[]>(this.url(endpoints.admin.acl)).pipe(catchError(this.handleError));
  }

  private url(path: string) {
    return `${this.baseUrl}${path}`;
  }

  private handleError = (error: HttpErrorResponse) => {
    if (error.status === 0) {
      return throwError(() => new Error(this.i18n.t("error.network")));
    }
    if (error.status === 401) {
      return throwError(() => new Error(this.i18n.t("error.unauthorized")));
    }
    const message = error.error?.message || error.statusText || this.i18n.t("error.generic");
    return throwError(() => new Error(message));
  };
}
