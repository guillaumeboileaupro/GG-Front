import { Injectable } from "@angular/core";
import { HttpClient, HttpErrorResponse, HttpParams } from "@angular/common/http";
import { Observable, catchError, map, throwError } from "rxjs";
import {
  AlbumDetailDto,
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
  MailAccountDto,
  CreateImapAccountDto,
  MeDto,
  PhotoDto,
  PhotoScanResultDto,
  RegisterRequestDto,
  RefreshRequestDto,
  ResolveShareResponseDto,
  ShareDto,
  ShareListItemDto,
  UpdateAlbumRequestDto,
  UpdateCalendarEventRequestDto,
  UpdateCvRequestDto,
  UpdateFolderRequestDto,
  UpdatePhotoRequestDto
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

export type StorageVolumeDto = {
  id: string;
  label: string;
  isDefault: boolean;
  storageType?: "nas" | "ftp" | "local";
};

export type StorageVolumeUsageDto = StorageVolumeDto & {
  mountPath: string;
  usedGb: number | null;
  totalGb: number | null;
  availableGb: number | null;
  percent: number | null;
};

export type StorageEntryDto = {
  name: string;
  path: string;
  type: "file" | "folder";
  size?: number;
  updatedAt?: string;
  driveFileId?: string;
  photoId?: string;
};

export type StorageTargetResponseDto = {
  targetType: "file" | "folder";
  targetId: string;
  targetName: string;
};

export type AdminUserDto = {
  id: string;
  name: string;
  email: string;
  role: "admin" | "user";
  groupIds: string[];
  isActive: boolean;
  createdAt?: string;
};

export type AdminGroupDto = {
  id: string;
  name: string;
  description?: string;
  memberUserIds: string[];
  createdAt?: string;
};

export type AdminAclRuleDto = {
  id: string;
  targetType: "nas" | "ftp" | "local" | "module";
  targetId?: string | null;
  subjectType: "group" | "user";
  subjectId: string;
  permission: "read" | "write" | "deny";
  createdAt?: string;
};

export type AdminStatsDto = {
  usersCount: number;
  groupsCount: number;
  rulesCount: number;
};

type MonitoringPortScope = "LAN" | "WAN";
type MonitoringPortProtocol = "TCP" | "UDP";

type MonitoringPortDto = {
  id: string;
  name: string;
  description?: string;
  port: number;
  protocol: MonitoringPortProtocol;
  open: boolean;
  scope: MonitoringPortScope;
};

type MonitoringTrend = {
  current: number;
  peak: number;
  data: number[];
};

type MonitoringDiskDto = {
  id: string;
  name: string;
  model: string;
  serial: string;
  mount: string;
  fs: string;
  sizeGb: number;
  usedGb: number;
  temp: number | null;
  health: "ok" | "warning" | "critical";
};

type MonitoringSummaryDto = {
  generatedAt: string;
  connection: {
    status: "online" | "degraded" | "offline";
    pingMs: number | null;
    latencyMs: number | null;
    jitterMs: number | null;
    availability: number | null;
    uptimeHours: number;
    history: number[];
  };
  network: {
    download: MonitoringTrend;
    upload: MonitoringTrend;
    sessions: number;
    loss: number | null;
  };
  cpu: {
    usage: number;
    temp: number | null;
    load: string;
    history: number[];
  };
  ram: {
    usedGb: number;
    totalGb: number;
    cachedGb: number;
  };
  storage: {
    usedGb: number;
    totalGb: number;
    iops: number | null;
    history: number[];
    disks: MonitoringDiskDto[];
  };
  ports: MonitoringPortDto[];
};

@Injectable({ providedIn: "root" })
export class ApiService {
  private mailCsrfToken = "";

  constructor(private http: HttpClient, private i18n: I18nService, private cfg: AppConfigService) {}

  private url(path: string) {
    const base = (this.cfg.apiUrl || environment.apiUrl || "").trim();
    if (this.forceProxyInLocal()) return path; // DEV local: always proxy to avoid CORS/401
    if (!base) return path;                // DEV: proxy Angular
    return `${base}${path}`;               // PROD: apiUrl complet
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

  startGoogleOAuth() {
    return this.http.get<{ url: string }>(this.url(endpoints.auth.googleStart)).pipe(catchError(this.handleError));
  }


  // Drive
  listDriveVolumes() {
    return this.http
      .get<{ items: StorageVolumeDto[] }>(this.url(endpoints.drive.volumes))
      .pipe(catchError(this.handleError));
  }

  listDriveVolumesUsage() {
    return this.http
      .get<{ items: StorageVolumeUsageDto[]; generatedAt: string }>(this.url(endpoints.drive.volumesUsage))
      .pipe(catchError(this.handleError));
  }

  // Storage
  listStorageVolumes() {
    return this.http
      .get<{ items: StorageVolumeDto[] }>(this.url(endpoints.storage.volumes))
      .pipe(catchError(this.handleError));
  }

  listStorageEntries(volumeId: string, path?: string) {
    let httpParams = new HttpParams().set("volumeId", volumeId);
    if (path) {
      httpParams = httpParams.set("path", path);
    }
    return this.http
      .get<{ items: StorageEntryDto[] }>(this.url(endpoints.storage.tree), { params: httpParams })
      .pipe(catchError(this.handleError));
  }

  storageFileUrl(volumeId: string, path: string, download?: boolean) {
    let httpParams = new HttpParams().set("volumeId", volumeId).set("path", path);
    if (download) {
      httpParams = httpParams.set("download", "1");
    }
    return `${this.url(endpoints.storage.file)}?${httpParams.toString()}`;
  }

  ensureStorageTarget(payload: { volumeId: string; path: string; type: "file" | "folder" }) {
    return this.http
      .post<StorageTargetResponseDto>(this.url(endpoints.storage.ensureTarget), payload)
      .pipe(catchError(this.handleError));
  }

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

  updateFile(id: string, payload: { name?: string; folderId?: string | null }) {
    return this.http
      .patch<DriveFileDto>(this.url(endpoints.drive.file(id)), payload)
      .pipe(catchError(this.handleError));
  }

  moveFileToVolume(id: string, volumeId: string) {
    return this.http
      .patch<DriveFileDto>(this.url(endpoints.drive.fileVolume(id)), { volumeId })
      .pipe(catchError(this.handleError));
  }

  moveFile(id: string, folderId: string | null) {
    return this.http
      .patch<DriveFileDto>(this.url(endpoints.drive.file(id)), { folderId })
      .pipe(catchError(this.handleError));
  }

  uploadFile(folderId: string | null, file: File, volumeId?: string | null) {
    const form = new FormData();
    if (volumeId) {
      form.append("volumeId", volumeId);
    }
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

  scanPhotos(volumeId?: string) {
    return this.http
      .post<PhotoScanResultDto>(this.url(endpoints.photos.scan), volumeId ? { volumeId } : {})
      .pipe(catchError(this.handleError));
  }

  uploadPhotos(files: File[], volumeId?: string | null) {
    const form = new FormData();
    if (volumeId) {
      form.append("volumeId", volumeId);
    }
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

  getAlbum(id: string) {
    return this.http.get<AlbumDetailDto>(this.url(endpoints.albums.album(id))).pipe(catchError(this.handleError));
  }

  createAlbum(payload: CreateAlbumRequestDto) {
    return this.http.post<AlbumDto>(this.url(endpoints.albums.root), payload).pipe(catchError(this.handleError));
  }

  updateAlbum(id: string, payload: UpdateAlbumRequestDto) {
    return this.http.patch<AlbumDto>(this.url(endpoints.albums.album(id)), payload).pipe(catchError(this.handleError));
  }

  addImagesToAlbum(id: string, imageIds: string[]) {
    return this.http
      .post<AlbumDetailDto>(this.url(endpoints.albums.images(id)), { imageIds })
      .pipe(catchError(this.handleError));
  }

  removeImageFromAlbum(id: string, imageId: string) {
    return this.http
      .delete<AlbumDetailDto>(this.url(endpoints.albums.image(id, imageId)))
      .pipe(catchError(this.handleError));
  }

  // Shares
  listShares() {
    return this.http.get<ShareListItemDto[]>(this.url(endpoints.shares.root)).pipe(catchError(this.handleError));
  }

  ensureShare(payload: CreateShareRequestDto) {
    return this.http.post<ShareDto>(this.url(endpoints.shares.root), payload).pipe(catchError(this.handleError));
  }

  updateShare(id: string, payload: { expiresAt?: string | null }) {
    return this.http.patch<ShareDto>(this.url(endpoints.shares.share(id)), payload).pipe(catchError(this.handleError));
  }

  revokeShare(id: string) {
    return this.http.delete<void>(this.url(endpoints.shares.share(id))).pipe(catchError(this.handleError));
  }

  reactivateShare(id: string) {
    return this.http.post<ShareDto>(this.url(endpoints.shares.reactivate(id)), {}).pipe(catchError(this.handleError));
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

  // Monitoring
  getMonitoringSummary() {
    return this.http
      .get<MonitoringSummaryDto>(this.url(endpoints.monitoring.summary))
      .pipe(catchError(this.handleError));
  }

  updateMonitoringPort(id: string, payload: Partial<MonitoringPortDto>) {
    return this.http
      .patch<MonitoringPortDto>(this.url(endpoints.monitoring.port(id)), payload)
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

  listMailAccounts() {
    return this.http.get<MailAccountDto[]>(this.url(endpoints.mail.accounts)).pipe(catchError(this.handleError));
  }

  createImapAccount(payload: CreateImapAccountDto) {
    return this.http
      .post<MailAccountDto>(this.url(endpoints.mail.accountsImap), payload)
      .pipe(catchError(this.handleError));
  }

  testImapSmtpAccount(payload: {
    imap: { host: string; port: number; secure: boolean; username: string; password: string };
    smtp: { host: string; port: number; secure: boolean; username: string; password: string };
  }) {
    return this.http
      .post<{ ok: boolean; errorCode?: string }>(this.url(endpoints.mail.accountsImapSmtpTest), payload)
      .pipe(catchError(this.handleError));
  }

  createImapSmtpAccount(payload: {
    label?: string;
    email: string;
    imap: { host: string; port: number; secure: boolean; username: string; password: string };
    smtp: { host: string; port: number; secure: boolean; username: string; password: string };
  }) {
    return this.http
      .post<MailAccountDto>(this.url(endpoints.mail.accountsImapSmtp), payload)
      .pipe(catchError(this.handleError));
  }

  setDefaultMailAccount(id: string) {
    return this.http
      .patch<MailAccountDto>(this.url(endpoints.mail.accountDefault(id)), {})
      .pipe(catchError(this.handleError));
  }

  deleteMailAccount(id: string) {
    return this.http.delete<{ ok: true }>(this.url(endpoints.mail.accountDelete(id))).pipe(catchError(this.handleError));
  }

  listMailLabels(accountId?: string) {
    let params = new HttpParams();
    if (accountId) params = params.set("accountId", accountId);
    return this.http
      .get<GmailLabelDto[]>(this.url(endpoints.mail.unifiedLabels), { params })
      .pipe(catchError(this.handleError));
  }

  createMailLabel(payload: { name: string }, accountId?: string) {
    let params = new HttpParams();
    if (accountId) params = params.set("accountId", accountId);
    return this.http
      .post<GmailLabelDto>(this.url(endpoints.mail.unifiedLabels), payload, { headers: this.mailHeaders(), params })
      .pipe(catchError(this.handleError));
  }

  listMailMessages(params: { accountId?: string; label?: string; pageToken?: string; q?: string } = {}) {
    let httpParams = new HttpParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        httpParams = httpParams.set(key, String(value));
      }
    });
    return this.http
      .get<GmailListResponseDto>(this.url(endpoints.mail.unifiedMessages), { params: httpParams })
      .pipe(catchError(this.handleError));
  }

  getMailThread(threadId: string, accountId?: string) {
    let params = new HttpParams();
    if (accountId) params = params.set("accountId", accountId);
    return this.http
      .get<GmailThreadDto>(this.url(endpoints.mail.unifiedThread(threadId)), { params })
      .pipe(catchError(this.handleError));
  }

  downloadMailAttachmentUnified(messageId: string, attachmentId: string, accountId?: string) {
    let params = new HttpParams();
    if (accountId) params = params.set("accountId", accountId);
    return this.http
      .get(this.url(endpoints.mail.unifiedAttachment(messageId, attachmentId)), { responseType: "blob", params })
      .pipe(catchError(this.handleError));
  }

  sendMail(payload: Record<string, unknown>, accountId?: string) {
    let params = new HttpParams();
    if (accountId) params = params.set("accountId", accountId);
    return this.http
      .post(this.url(endpoints.mail.unifiedSend), payload, { headers: this.mailHeaders(), params })
      .pipe(catchError(this.handleError));
  }

  replyMail(payload: Record<string, unknown>, accountId?: string) {
    let params = new HttpParams();
    if (accountId) params = params.set("accountId", accountId);
    return this.http
      .post(this.url(endpoints.mail.unifiedReply), payload, { headers: this.mailHeaders(), params })
      .pipe(catchError(this.handleError));
  }

  forwardMail(payload: Record<string, unknown>, accountId?: string) {
    let params = new HttpParams();
    if (accountId) params = params.set("accountId", accountId);
    return this.http
      .post(this.url(endpoints.mail.unifiedForward), payload, { headers: this.mailHeaders(), params })
      .pipe(catchError(this.handleError));
  }

  modifyMail(payload: Record<string, unknown>, accountId?: string) {
    let params = new HttpParams();
    if (accountId) params = params.set("accountId", accountId);
    return this.http
      .post(this.url(endpoints.mail.unifiedModify), payload, { headers: this.mailHeaders(), params })
      .pipe(catchError(this.handleError));
  }

  listMailDrafts(accountId?: string) {
    let params = new HttpParams();
    if (accountId) params = params.set("accountId", accountId);
    return this.http
      .get<GmailDraftDto[]>(this.url(endpoints.mail.unifiedDrafts), { params })
      .pipe(catchError(this.handleError));
  }

  getMailDraft(id: string, accountId?: string) {
    let params = new HttpParams();
    if (accountId) params = params.set("accountId", accountId);
    return this.http
      .get<GmailDraftDto>(this.url(endpoints.mail.unifiedDraft(id)), { params })
      .pipe(catchError(this.handleError));
  }

  createMailDraft(payload: Record<string, unknown>, accountId?: string) {
    let params = new HttpParams();
    if (accountId) params = params.set("accountId", accountId);
    return this.http
      .post(this.url(endpoints.mail.unifiedDrafts), payload, { headers: this.mailHeaders(), params })
      .pipe(catchError(this.handleError));
  }

  updateMailDraft(id: string, payload: Record<string, unknown>, accountId?: string) {
    let params = new HttpParams();
    if (accountId) params = params.set("accountId", accountId);
    return this.http
      .put(this.url(endpoints.mail.unifiedDraft(id)), payload, { headers: this.mailHeaders(), params })
      .pipe(catchError(this.handleError));
  }

  sendMailDraft(id: string, accountId?: string) {
    let params = new HttpParams();
    if (accountId) params = params.set("accountId", accountId);
    return this.http
      .post(this.url(endpoints.mail.unifiedDraftSend(id)), {}, { headers: this.mailHeaders(), params })
      .pipe(catchError(this.handleError));
  }

  deleteMailDraft(id: string, accountId?: string) {
    let params = new HttpParams();
    if (accountId) params = params.set("accountId", accountId);
    return this.http
      .delete(this.url(endpoints.mail.unifiedDraft(id)), { headers: this.mailHeaders(), params })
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
  getAdminStats() {
    return this.http.get<AdminStatsDto>(this.url(endpoints.admin.stats)).pipe(catchError(this.handleError));
  }

  listUsers() {
    return this.http.get<AdminUserDto[]>(this.url(endpoints.admin.users)).pipe(catchError(this.handleError));
  }

  createUser(payload: {
    name: string;
    email: string;
    role: "admin" | "user";
    groupIds?: string[];
    password: string;
  }) {
    return this.http.post<AdminUserDto>(this.url(endpoints.admin.users), payload).pipe(catchError(this.handleError));
  }

  updateUser(id: string, payload: { name?: string; email?: string; role?: "admin" | "user"; groupIds?: string[] }) {
    return this.http
      .patch<AdminUserDto>(this.url(endpoints.admin.user(id)), payload)
      .pipe(catchError(this.handleError));
  }

  resetUserPassword(id: string) {
    return this.http
      .post<{ ok: true; tempPassword: string }>(this.url(endpoints.admin.userReset(id)), {})
      .pipe(catchError(this.handleError));
  }

  toggleUserActive(id: string) {
    return this.http
      .post<AdminUserDto>(this.url(endpoints.admin.userToggle(id)), {})
      .pipe(catchError(this.handleError));
  }

  deleteUser(id: string) {
    return this.http.delete<{ ok: true }>(this.url(endpoints.admin.user(id))).pipe(catchError(this.handleError));
  }

  listGroups() {
    return this.http.get<AdminGroupDto[]>(this.url(endpoints.admin.groups)).pipe(catchError(this.handleError));
  }

  createGroup(payload: { name: string; description?: string }) {
    return this.http.post<AdminGroupDto>(this.url(endpoints.admin.groups), payload).pipe(catchError(this.handleError));
  }

  updateGroup(id: string, payload: { name?: string; description?: string }) {
    return this.http
      .patch<AdminGroupDto>(this.url(endpoints.admin.group(id)), payload)
      .pipe(catchError(this.handleError));
  }

  updateGroupMembers(id: string, payload: { add?: string[]; remove?: string[] }) {
    return this.http
      .post<AdminGroupDto>(this.url(endpoints.admin.groupMembers(id)), payload)
      .pipe(catchError(this.handleError));
  }

  deleteGroup(id: string) {
    return this.http.delete<{ ok: true }>(this.url(endpoints.admin.group(id))).pipe(catchError(this.handleError));
  }

  listAcl() {
    return this.http.get<AdminAclRuleDto[]>(this.url(endpoints.admin.acl)).pipe(catchError(this.handleError));
  }

  createAcl(payload: {
    targetType: "nas" | "ftp" | "local" | "module";
    targetId?: string | null;
    subjectType: "group" | "user";
    subjectId: string;
    permission: "read" | "write" | "deny";
  }) {
    return this.http.post<AdminAclRuleDto>(this.url(endpoints.admin.acl), payload).pipe(catchError(this.handleError));
  }

  updateAcl(id: string, payload: {
    targetType?: "nas" | "ftp" | "local" | "module";
    targetId?: string | null;
    subjectType?: "group" | "user";
    subjectId?: string;
    permission?: "read" | "write" | "deny";
  }) {
    return this.http
      .patch<AdminAclRuleDto>(this.url(endpoints.admin.aclRule(id)), payload)
      .pipe(catchError(this.handleError));
  }

  deleteAcl(id: string) {
    return this.http.delete<{ ok: true }>(this.url(endpoints.admin.aclRule(id))).pipe(catchError(this.handleError));
  }

  //private url(path: string) {
  //return `${this.cfg.apiUrl}${path}`;
 // }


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
