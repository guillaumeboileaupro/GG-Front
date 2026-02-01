import { Injectable } from "@angular/core";
import { HttpClient, HttpErrorResponse, HttpParams } from "@angular/common/http";
import { Observable, catchError, map, throwError } from "rxjs";
import {
  AlbumDto,
  AuthSessionDto,
  AuthTokenDto,
  CalendarEventDto,
  CreateAlbumRequestDto,
  CreateFolderRequestDto,
  CreateShareRequestDto,
  CvDto,
  DriveFileDto,
  GmailDraftDto,
  GmailLabelDto,
  GmailListResponseDto,
  GmailThreadDto,
  LoginRequestDto,
  MailUploadDto,
  MeDto,
  PhotoDto,
  RegisterRequestDto,
  RefreshRequestDto,
  ShareLinkDto,
  ShareListResponseDto,
  UpdateAlbumRequestDto,
  UpdateCalendarEventRequestDto,
  UpdateCvRequestDto,
  UpdateFolderRequestDto,
  UpdatePhotoRequestDto,
  PatchShareRequestDto,
  ResolveShareResponseDto
} from "personal-cloud-shared";
import { RawDevelopSettings } from "../../features/photos/raw-develop/raw-develop.model";
import { environment } from "../../../environments/environment";
import { endpoints } from "./endpoints";
import { I18nService } from "../utils/i18n.service";
import { AppConfigService } from "../config/app-config.service";

type ResetRequestResponse = {
  ok: true;
  expiresInMinutes: number;
  code?: string;
  resetUrl?: string;
};

type RawPresetDto = { id: string; name: string; settings: RawDevelopSettings };

type WelcomeLocationDto = {
  id: string;
  name: string;
  lat: number;
  lon: number;
  country?: string;
  timezone?: string;
};

@Injectable({ providedIn: "root" })
export class ApiService {
  private mailCsrfToken = "";

  constructor(private http: HttpClient, private i18n: I18nService, private cfg: AppConfigService) {}

  private url(path: string) {
    const base = (this.cfg.apiUrl || environment.apiUrl || "").trim();
    if (this.forceProxyInLocal()) return path; // DEV local: proxy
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

  // Auth
  login(payload: LoginRequestDto): Observable<AuthSessionDto> {
    return this.http.post<AuthSessionDto>(this.url(endpoints.auth.login), payload).pipe(catchError(this.handleError));
  }

  register(payload: RegisterRequestDto): Observable<AuthSessionDto> {
    return this.http.post<AuthSessionDto>(this.url(endpoints.auth.register), payload).pipe(catchError(this.handleError));
  }

  refresh(payload: RefreshRequestDto): Observable<AuthTokenDto> {
    return this.http
      .post<AuthSessionDto | AuthTokenDto>(this.url(endpoints.auth.refresh), payload)
      .pipe(
        map((resp) => ("token" in resp ? resp.token : resp)),
        catchError(this.handleError)
      );
  }

  me(): Observable<MeDto> {
    return this.http.get<MeDto>(this.url(endpoints.auth.me)).pipe(catchError(this.handleError));
  }

  requestPasswordReset(email: string) {
    return this.http
      .post<ResetRequestResponse>(this.url(endpoints.auth.forgotRequest), { email, mode: "both" })
      .pipe(catchError(this.handleError));
  }

  confirmPasswordReset(payload: { token?: string; email?: string; code?: string; newPassword: string }) {
    return this.http
      .post<{ ok: true }>(this.url(endpoints.auth.forgotConfirm), payload)
      .pipe(catchError(this.handleError));
  }

  // Drive
  listFiles(params: { page?: number; pageSize?: number; folderId?: string; search?: string; trashed?: boolean } = {}) {
    let httpParams = new HttpParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        httpParams = httpParams.set(key, typeof value === "boolean" ? String(value) : String(value));
      }
    });
    return this.http
      .get<{ items: DriveFileDto[] }>(this.url(endpoints.drive.files), { params: httpParams })
      .pipe(catchError(this.handleError));
  }

  listFolders(params: { parentId?: string; search?: string; trashed?: boolean } = {}) {
    let httpParams = new HttpParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        httpParams = httpParams.set(key, typeof value === "boolean" ? String(value) : String(value));
      }
    });
    return this.http
      .get<{ items: DriveFileDto[] }>(this.url(endpoints.drive.folders), { params: httpParams })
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

  moveFile(id: string, folderId: string | null) {
    return this.http
      .patch<DriveFileDto>(this.url(endpoints.drive.file(id)), { folderId })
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

  uploadPhotos(files: File[]) {
    const form = new FormData();
    files.forEach((file) => form.append("files", file));
    return this.http
      .post(this.url(endpoints.photos.upload), form, { reportProgress: true, observe: "events" })
      .pipe(catchError(this.handleError));
  }

  downloadPhoto(id: string) {
    return this.http
      .get(this.url(endpoints.photos.download(id)), { responseType: "blob", observe: "response" })
      .pipe(catchError(this.handleError));
  }

  deletePhoto(id: string) {
    return this.http.delete<void>(this.url(endpoints.photos.photo(id))).pipe(catchError(this.handleError));
  }

  updatePhoto(id: string, payload: UpdatePhotoRequestDto) {
    return this.http
      .patch<PhotoDto>(this.url(endpoints.photos.photo(id)), payload)
      .pipe(catchError(this.handleError));
  }

  getPhotoThumbnail(id: string) {
    return this.http
      .get(this.url(endpoints.photos.thumbnail(id)), { responseType: "blob" })
      .pipe(catchError(this.handleError));
  }

  getPhoto(id: string) {
    return this.http.get<PhotoDto>(this.url(endpoints.photos.photo(id))).pipe(catchError(this.handleError));
  }

  getPhotoFile(id: string) {
    return this.http
      .get(this.url(endpoints.photos.file(id)), { responseType: "blob" })
      .pipe(catchError(this.handleError));
  }

  // RAW Develop
  getRawSettings(id: string) {
    return this.http
      .get<RawDevelopSettings>(this.url(endpoints.photos.rawSettings(id)))
      .pipe(catchError(this.handleError));
  }

  saveRawSettings(id: string, payload: RawDevelopSettings) {
    return this.http
      .put<RawDevelopSettings>(this.url(endpoints.photos.rawSettings(id)), payload)
      .pipe(catchError(this.handleError));
  }

  renderRawPreview(id: string, payload?: { settings?: RawDevelopSettings }) {
    return this.http
      .post(this.url(endpoints.photos.rawRender(id)), payload || {}, { responseType: "blob" })
      .pipe(catchError(this.handleError));
  }

  exportRawJpeg(id: string, payload?: { settings?: RawDevelopSettings; quality?: number }) {
    return this.http
      .post(this.url(endpoints.photos.rawExport(id)), payload || {}, { responseType: "blob" })
      .pipe(catchError(this.handleError));
  }

  listRawPresets() {
    return this.http.get<RawPresetDto[]>(this.url(endpoints.raw.presets)).pipe(catchError(this.handleError));
  }

  createRawPreset(payload: { name: string; settings: RawDevelopSettings }) {
    return this.http.post<RawPresetDto>(this.url(endpoints.raw.presets), payload).pipe(catchError(this.handleError));
  }

  deleteRawPreset(id: string) {
    return this.http.delete<void>(this.url(endpoints.raw.preset(id))).pipe(catchError(this.handleError));
  }

  applyRawPreset(photoId: string, presetId: string) {
    return this.http
      .post<RawDevelopSettings>(this.url(endpoints.photos.rawApplyPreset(photoId, presetId)), {})
      .pipe(catchError(this.handleError));
  }

  // Albums
  listAlbums() {
    return this.http.get<AlbumDto[]>(this.url(endpoints.albums.root)).pipe(catchError(this.handleError));
  }

  createAlbum(payload: CreateAlbumRequestDto) {
    return this.http.post<AlbumDto>(this.url(endpoints.albums.root), payload).pipe(catchError(this.handleError));
  }

  addPhotosToAlbum(id: string, photoIds: string[]) {
    return this.http
      .post<AlbumDto>(this.url(endpoints.albums.items(id)), { photoIds })
      .pipe(catchError(this.handleError));
  }

  updateAlbum(id: string, payload: UpdateAlbumRequestDto) {
    return this.http.patch<AlbumDto>(this.url(endpoints.albums.album(id)), payload).pipe(catchError(this.handleError));
  }

  deleteAlbum(id: string) {
    return this.http.delete<void>(this.url(endpoints.albums.album(id))).pipe(catchError(this.handleError));
  }

  // Shares
  listShares(params: { state?: string; targetType?: string; q?: string; page?: number; pageSize?: number } = {}) {
    let httpParams = new HttpParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        httpParams = httpParams.set(key, String(value));
      }
    });
    return this.http
      .get<ShareListResponseDto>(this.url(endpoints.shares.root), { params: httpParams })
      .pipe(catchError(this.handleError));
  }

  createShare(payload: CreateShareRequestDto) {
    return this.http.post<ShareLinkDto>(this.url(endpoints.shares.root), payload).pipe(catchError(this.handleError));
  }

  patchShare(id: string, payload: PatchShareRequestDto) {
    return this.http.patch<ShareLinkDto>(this.url(endpoints.shares.share(id)), payload).pipe(catchError(this.handleError));
  }

  revokeShare(id: string) {
    return this.http.delete<void>(this.url(endpoints.shares.share(id))).pipe(catchError(this.handleError));
  }

  resolvePublicShare(token: string) {
    return this.http
      .get<ResolveShareResponseDto>(this.url(endpoints.shares.publicShare(token)))
      .pipe(catchError(this.handleError));
  }

  // Welcome
  getWelcomeLocations() {
    return this.http.get<WelcomeLocationDto[]>(this.url(endpoints.welcome.locations)).pipe(catchError(this.handleError));
  }

  addWelcomeLocation(payload: {
    name: string;
    lat: number;
    lon: number;
    country?: string;
    timezone?: string;
  }) {
    return this.http
      .post<WelcomeLocationDto>(this.url(endpoints.welcome.locations), payload)
      .pipe(catchError(this.handleError));
  }

  removeWelcomeLocation(id: string) {
    return this.http.delete<void>(this.url(endpoints.welcome.location(id))).pipe(catchError(this.handleError));
  }

  geocodeWelcome(query: string) {
    const params = new HttpParams().set("query", query);
    return this.http.get<WelcomeLocationDto[]>(this.url(endpoints.welcome.geocode), { params }).pipe(catchError(this.handleError));
  }

  getWelcomeWeather(lat: number, lon: number) {
    const params = new HttpParams().set("lat", String(lat)).set("lon", String(lon));
    return this.http
      .get<unknown>(this.url(endpoints.welcome.weather), { params })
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
  mailGoogleAuthUrl() {
    return this.url(endpoints.mail.googleAuth);
  }

  issueMailCsrfToken() {
    return this.http
      .get<{ token: string }>(this.url(endpoints.mail.csrf))
      .pipe(catchError(this.handleError));
  }

  setMailCsrfToken(token: string) {
    this.mailCsrfToken = token;
  }

  listGmailLabels() {
    return this.http.get<GmailLabelDto[]>(this.url(endpoints.mail.labels)).pipe(catchError(this.handleError));
  }

  createGmailLabel(payload: { name: string }) {
    return this.http
      .post<GmailLabelDto>(this.url(endpoints.mail.labelsCreate), payload, { headers: this.mailHeaders() })
      .pipe(catchError(this.handleError));
  }

  listGmailMessages(params: { label?: string; pageToken?: string; q?: string } = {}) {
    let httpParams = new HttpParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") httpParams = httpParams.set(key, String(value));
    });
    return this.http
      .get<GmailListResponseDto>(this.url(endpoints.mail.messages), { params: httpParams })
      .pipe(catchError(this.handleError));
  }

  getGmailThread(threadId: string) {
    return this.http.get<GmailThreadDto>(this.url(endpoints.mail.thread(threadId))).pipe(catchError(this.handleError));
  }

  sendGmail(payload: Record<string, unknown>) {
    return this.http
      .post(this.url(endpoints.mail.send), payload, {
        headers: this.mailHeaders()
      })
      .pipe(catchError(this.handleError));
  }

  replyGmail(payload: Record<string, unknown>) {
    return this.http
      .post(this.url(endpoints.mail.reply), payload, {
        headers: this.mailHeaders()
      })
      .pipe(catchError(this.handleError));
  }

  forwardGmail(payload: Record<string, unknown>) {
    return this.http
      .post(this.url(endpoints.mail.forward), payload, {
        headers: this.mailHeaders()
      })
      .pipe(catchError(this.handleError));
  }

  modifyGmail(payload: Record<string, unknown>) {
    return this.http
      .post(this.url(endpoints.mail.modify), payload, {
        headers: this.mailHeaders()
      })
      .pipe(catchError(this.handleError));
  }

  listDrafts() {
    return this.http.get<GmailDraftDto[]>(this.url(endpoints.mail.drafts)).pipe(catchError(this.handleError));
  }

  getDraft(id: string) {
    return this.http.get<GmailDraftDto>(this.url(endpoints.mail.draft(id))).pipe(catchError(this.handleError));
  }

  createDraft(payload: Record<string, unknown>) {
    return this.http
      .post(this.url(endpoints.mail.drafts), payload, { headers: this.mailHeaders() })
      .pipe(catchError(this.handleError));
  }

  updateDraft(id: string, payload: Record<string, unknown>) {
    return this.http
      .put(this.url(endpoints.mail.draft(id)), payload, { headers: this.mailHeaders() })
      .pipe(catchError(this.handleError));
  }

  sendDraft(id: string) {
    return this.http
      .post(this.url(endpoints.mail.draftSend(id)), {}, { headers: this.mailHeaders() })
      .pipe(catchError(this.handleError));
  }

  deleteDraft(id: string) {
    return this.http
      .delete(this.url(endpoints.mail.draft(id)), { headers: this.mailHeaders() })
      .pipe(catchError(this.handleError));
  }

  uploadMailAttachment(file: File) {
    const form = new FormData();
    form.append("file", file);
    return this.http
      .post<MailUploadDto>(this.url(endpoints.mail.upload), form, { headers: this.mailHeaders() })
      .pipe(catchError(this.handleError));
  }

  downloadMailAttachment(messageId: string, attachmentId: string) {
    return this.http
      .get(this.url(endpoints.mail.attachment(messageId, attachmentId)), { responseType: "blob" })
      .pipe(catchError(this.handleError));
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

  private mailHeaders() {
    return this.mailCsrfToken ? { "x-csrf-token": this.mailCsrfToken } : undefined;
  }

  // Admin
  listUsers() {
    return this.http.get<MeDto[]>(this.url(endpoints.admin.users)).pipe(catchError(this.handleError));
  }

  listGroups() {
    return this.http
      .get<Array<{ id?: string; name?: string } & Record<string, unknown>>>(this.url(endpoints.admin.groups))
      .pipe(catchError(this.handleError));
  }

  listAcl() {
    return this.http
      .get<Array<Record<string, unknown> | string>>(this.url(endpoints.admin.acl))
      .pipe(catchError(this.handleError));
  }

  //private url(path: string) {
  //return `${this.cfg.apiUrl}${path}`;
 // }


  private handleError = (error: HttpErrorResponse) => {
    if (error.status === 0) {
      return throwError(() => new Error(this.i18n.t("errors.network")));
    }
    if (error.status === 401) {
      return throwError(() => new Error(this.i18n.t("errors.unauthorized")));
    }
    const message = error.error?.message || error.statusText || this.i18n.t("errors.generic");
    return throwError(() => new Error(message));
  };
}
