import { Injectable } from "@angular/core";
import { HttpClient, HttpErrorResponse, HttpEvent, HttpParams } from "@angular/common/http";
import { Observable, catchError, map, throwError } from "rxjs";
import {
  AlbumDetailDto,
  AlbumDto,
  AuthSessionDto,
  AuthTokenDto,
  CalendarEventDto,
  ContactDto,
  ContactsGoogleStatusDto,
  ContactsGoogleSyncDto,
  CreateUserFolderRequestDto,
  CreateAlbumRequestDto,
  CreateContactRequestDto,
  CreateShareRequestDto,
  CvDto,
  DeleteUserFileRequestDto,
  FileItemDto,
  FileListResponse,
  GmailDraftDto,
  GmailLabelDto,
  GmailListResponseDto,
  GmailMessageDto,
  GmailThreadDto,
  LoginRequestDto,
  MailUploadDto,
  MailAccountDto,
  MoveFileRequest,
  CreateImapAccountDto,
  MeDto,
  OrcidPublicProfileResponseDto,
  OrcidPublicWorksResponseDto,
  PaginatedResponseDto,
  PhotoDto,
  PhotoScanResultDto,
  RegisterRequestDto,
  ResolveShareResponseDto,
  ShareDto,
  ShareListItemDto,
  VaultEntryDto,
  VaultEntrySecretDto,
  VaultPasswordChecksDto,
  CreateVaultEntryRequestDto,
  VaultwardenSyncPrepareDto,
  VaultwardenSyncPrepareRequestDto,
  VaultwardenSyncRunRequestDto,
  VaultwardenSyncRunDto,
  VaultwardenSyncStatusDto,
  UpdateVaultEntryRequestDto,
  UpdateAlbumRequestDto,
  UpdateCalendarEventRequestDto,
  UpdateContactRequestDto,
  UpdateCvRequestDto,
  UserDto,
  UploadResponse,
  UpdatePhotoRequestDto
} from "gg-shared";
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

// GG-API defines these as local NestJS DTOs (not exported by gg-shared).
type CreateFolderRequestDto = { name: string; parentId?: string };
type UpdateFolderRequestDto = { name?: string; parentId?: string | null };

type RawPresetDto = { id: string; name: string; settings: RawDevelopSettings };
type ApiJsonValue = Parameters<<T>(value: T) => T>[0];
type ApiJsonObject = { [key: string]: ApiJsonValue };

type WelcomeLocationDto = {
  id: string;
  name: string;
  lat: number;
  lon: number;
  country?: string;
  timezone?: string;
};

type UpdateUserMeRequestDto = {
  avatarUrl?: string;
  displayName?: string;
  firstName?: string;
  lastName?: string;
  username?: string;
  bio?: string;
};

export type GoogleAuthStatusDto = {
  connected: boolean;
  email?: string;
  googleSub?: string;
  scopes?: string[];
  updatedAt?: string;
};

export type GoogleCalendarDto = {
  id: string;
  summary: string;
  description?: string;
  primary: boolean;
  timeZone?: string;
  accessRole?: string;
  backgroundColor?: string;
  foregroundColor?: string;
};

export type GoogleCalendarEventDto = {
  id: string;
  calendarId: string;
  summary: string;
  description?: string;
  location?: string;
  status?: string;
  htmlLink?: string;
  start?: string;
  end?: string;
  allDay: boolean;
};

export type GoogleDriveFileDto = {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  size?: number;
};

export type GooglePeopleContactDto = {
  name: string;
  emails: string[];
  phones: string[];
};

export type StorageVolumeDto = {
  id: string;
  label: string;
  isDefault: boolean;
  storageType?: "nas" | "ftp" | "local";
};

export type StorageDiskDto = {
  diskId: string;
  label: string;
  type: "nas" | "local";
  capacity?: number;
  free?: number;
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

export type ZipEntryDto = {
  path: string;
  size: number;
};

export type InspectZipResponseDto = {
  zipPath: string;
  entries: ZipEntryDto[];
};

export type ExtractZipRequestDto = {
  zipPath: string;
  destinationPath?: string;
  entries?: string[];
};

export type ExtractZipResponseDto = {
  ok: true;
  destinationPath: string;
  extracted: number;
};

export type StorageUploadItemDto = {
  name: string;
  path: string;
  size: number;
};

export type PhotoAiKeywordScoreDto = {
  label: string;
  score: number;
};

export type PhotoAiAnalyzeResponseDto = {
  photo: PhotoDto;
  keywords: PhotoAiKeywordScoreDto[];
  caption: string;
  source: string;
  analyzedAt: string;
};

export type PhotoAiSearchItemDto = {
  photo: PhotoDto;
  score: number;
  matches: string[];
};

export type PhotoAiSearchResponseDto = {
  keywords: string[];
  total: number;
  items: PhotoAiSearchItemDto[];
};

export type AdminUserDto = {
  id: string;
  name: string;
  email: string;
  role: "admin" | "user";
  groupIds: string[];
  isActive: boolean;
  featureFlags?: {
    drive?: boolean;
    files?: boolean;
    photos?: boolean;
    media?: boolean;
    albums?: boolean;
    shares?: boolean;
    storage?: boolean;
    calendar?: boolean;
    weather?: boolean;
    passwordManager?: boolean;
    notes?: boolean;
    mail?: boolean;
    contacts?: boolean;
    cv?: boolean;
    monitoring?: boolean;
  };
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

export type AdminMakeLogStatus = "success" | "failure";

export type AdminMakeLogDto = {
  runId: string;
  startedAt: string;
  endedAt: string;
  target: string;
  requestedGoals: string;
  status: AdminMakeLogStatus;
  exitCode: number;
  durationSec: number;
  cwd: string;
  user: string;
  host: string;
  command: string;
};

export type AdminMakeLogsListDto = {
  logFile: string;
  total: number;
  items: AdminMakeLogDto[];
};

export type AdminMakeLogsListParams = {
  limit?: number;
  status?: AdminMakeLogStatus;
  target?: string;
  q?: string;
};

export type AdminMakeLogsExportParams = {
  from?: string;
  to?: string;
  status?: AdminMakeLogStatus;
  target?: string;
  q?: string;
};

export type AdminErrorLogSource = "http" | "process";

export type AdminErrorLogDto = {
  id: string;
  timestamp: string;
  level: "error";
  source: AdminErrorLogSource;
  message: string;
  name?: string;
  code?: string;
  statusCode?: number;
  method?: string;
  path?: string;
  requestId?: string;
  userId?: string;
  ip?: string;
  userAgent?: string;
  stack?: string;
};

export type AdminErrorLogsListDto = {
  logFile: string;
  total: number;
  items: AdminErrorLogDto[];
};

export type AdminErrorLogsListParams = {
  limit?: number;
  source?: AdminErrorLogSource;
  statusCode?: number;
  q?: string;
  from?: string;
  to?: string;
};

export type AdminErrorLogsExportParams = Omit<AdminErrorLogsListParams, "limit">;

export type AdminStorageRedundancyStateDto = {
  timestamp: string;
  status: string;
  project: string;
  reason: string;
  minDisks: number;
  detectedVolumeCount: number;
  detectedVolumes: string[];
  primaryVolume: string;
  mirrorVolumes: string[];
};

export type AdminStorageRedundancyStatusDto = {
  generatedAt: string;
  scriptAvailable: boolean;
  project: string;
  redundancyConfigEnabled: boolean;
  redundancyActive: boolean;
  redundancyReason: string;
  redundancyMinDisks: number;
  detectedVolumeCount: number;
  detectedVolumes: string[];
  hostDiskCount: number | null;
  hostDisks: string[];
  primaryVolume: string;
  mirrorVolumes: string[];
  lastSync: AdminStorageRedundancyStateDto | null;
  lastVerify: AdminStorageRedundancyStateDto | null;
  lastRepair: AdminStorageRedundancyStateDto | null;
  error?: string;
};

export type AdminStorageRedundancyActionResultDto = {
  ok: boolean;
  exitCode: number;
  durationMs: number;
  output: string;
  command: string;
  ranAt: string;
  status: AdminStorageRedundancyStatusDto;
};

export type AdminStorageRedundancyRunDto = {
  id: string;
  operation: "sync" | "verify" | "repair";
  ok: boolean;
  exitCode: number;
  durationMs: number;
  command: string;
  output: string;
  ranAt: string;
  target?: string;
  source?: string;
  statusError?: string;
  status: {
    project: string;
    redundancyActive: boolean;
    redundancyReason: string;
    primaryVolume: string;
    mirrorVolumes: string[];
    detectedVolumeCount: number;
  };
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

export type MonitoringDiskListItemDto = {
  id: string;
  name: string;
  mount: string;
  fs: string;
  totalGb: number;
  usedGb: number;
  freeGb: number;
  percent: number;
  model: string;
  serial: string;
  temp: number | null;
  health: "ok" | "warning" | "critical";
};

export type MonitoringDisksResponseDto = {
  generatedAt: string;
  items: MonitoringDiskListItemDto[];
  warnings: string[];
};

export type MonitoringNetworkResponseDto = {
  generatedAt: string;
  status: "online" | "degraded" | "offline";
  pingMs: number | null;
  jitterMs: number | null;
  loss: number | null;
  sessions: number;
  downloadMbps: number;
  uploadMbps: number;
};

export type MonitoringHealthResponseDto = {
  status: "ok";
  time: string;
  hostname: string;
  uptimeSec: number;
};

export type MonitoringProcessDto = {
  pid: number;
  user: string;
  cpuPercent: number;
  memPercent: number;
  rssMb: number;
  vszMb: number;
  elapsedSec: number | null;
  command: string;
};

export type MonitoringProcessesResponseDto = {
  generatedAt: string;
  total: number;
  items: MonitoringProcessDto[];
};

export type MonitoringFilesystemDto = {
  device: string;
  mount: string;
  fsType: string;
  totalGb: number;
  usedGb: number;
  freeGb: number;
  usedPercent: number;
};

export type MonitoringFilesystemsResponseDto = {
  generatedAt: string;
  items: MonitoringFilesystemDto[];
  specialMounts: string[];
};

export type PublicContactInfoDto = {
  email: string;
  phone?: string;
  location?: string;
  availability?: string;
  github?: string;
  linkedin?: string;
  researchGate?: string;
  orcidId?: string;
  orcidUrl?: string;
  cv?: {
    email?: string;
    linkedinUrl?: string;
    researchGateUrl?: string;
    orcidId?: string;
    orcidUrl?: string;
    githubUrl?: string;
  };
};

export type PublicContactSubmitDto = {
  name: string;
  email: string;
  subject: string;
  message: string;
};

export type WeatherHourDto = {
  time: string;
  hour: number;
  tempC: number;
  feelslikeC: number;
  condition: string;
  conditionCode: number;
  windKph: number;
  windDir: string;
  gustKph: number;
  humidity: number;
  precipMm: number;
  chanceOfRain: number;
  pressureMb: number;
  cloud: number;
  uv: number;
  visKm: number;
};

export type WeatherForecastDayDto = {
  date: string;
  day: {
    minC: number;
    maxC: number;
    avgC: number;
    condition: string;
    conditionCode: number;
    maxWindKph: number;
    totalPrecipMm: number;
    chanceOfRain: number;
    chanceOfSnow: number;
    avgHumidity: number;
    uv: number;
  };
  astro?: {
    sunrise: string;
    sunset: string;
  };
  hours: WeatherHourDto[];
};

export type WeatherResponseDto = {
  provider: string;
  query: string;
  location: {
    name: string;
    region: string;
    country: string;
    tz: string;
    lat: number;
    lon: number;
    localTime: string;
  };
  current: {
    tempC: number;
    feelslikeC: number;
    humidity: number;
    windKph: number;
    windDir: string;
    gustKph: number;
    precipMm: number;
    pressureMb: number;
    uv: number;
    condition: string;
    conditionCode: number;
  };
  forecast: {
    days: WeatherForecastDayDto[];
  };
  cache: {
    hit: boolean;
    expiresAt: string;
  };
};

export type CvExternalLinksDto = {
  linkedinUrl?: string;
  researchGateUrl?: string;
  orcidUrl?: string;
  githubUrl?: string;
  halUrl?: string;
  thesesUrl?: string;
  wikidataUrl?: string;
  universityProfileUrl?: string;
  lisaThesisUrl?: string;
  nasaAdsUrl?: string;
  inspireHepUrl?: string;
  googleScholarUrl?: string;
  arxivUrl?: string;
};

export type CvGithubProfileDto = {
  login: string;
  name?: string;
  avatarUrl?: string;
  bio?: string;
  htmlUrl: string;
  followers: number;
  following: number;
  publicRepos: number;
};

export type CvGithubRepositoryDto = {
  name: string;
  fullName: string;
  htmlUrl: string;
  description?: string;
  language?: string;
  stars: number;
  forks: number;
  updatedAt?: string;
};

export type CvGithubResponseDto = {
  enabled: boolean;
  username?: string;
  fetchedAt: string;
  cache: {
    hit: boolean;
    expiresAt: string;
  };
  links: CvExternalLinksDto;
  profile?: CvGithubProfileDto;
  repositories: CvGithubRepositoryDto[];
  languages: Array<{ language: string; count: number }>;
  totalStars: number;
};

export type CvHalPublicationDto = {
  title: string;
  year?: string;
  journal?: string;
  doi?: string;
  authors: string[];
  url?: string;
  type?: string;
};

export type CvHalResponseDto = {
  enabled: boolean;
  query?: string;
  queryMode?: "orcid" | "author";
  fetchedAt: string;
  cache: {
    hit: boolean;
    expiresAt: string;
  };
  links: CvExternalLinksDto;
  publications: CvHalPublicationDto[];
};

export type CvThesisItemDto = {
  title: string;
  year?: string;
  institution?: string;
  supervisor?: string;
  abstract?: string;
  url?: string;
};

export type CvThesisResponseDto = {
  enabled: boolean;
  author?: string;
  fetchedAt: string;
  cache: {
    hit: boolean;
    expiresAt: string;
  };
  links: CvExternalLinksDto;
  theses: CvThesisItemDto[];
};

export type CvProfileIdentityLinksDto = {
  github?: string;
  linkedin?: string;
  researchgate?: string;
  orcid?: string;
  hal?: string;
  theses?: string;
};

export type CvProfileIdentityDto = {
  fullName: string;
  title: string;
  location: string;
  summary: string;
  photoUrl?: string;
  email?: string;
  phone?: string;
  links: CvProfileIdentityLinksDto;
};

export type CvProfileEducationDto = {
  school: string;
  degree: string;
  field: string;
  startDate: string;
  endDate: string | null;
  location: string;
  description?: string;
  logoKey?: string;
};

export type CvProfileExperienceDto = {
  company: string;
  role: string;
  startDate: string;
  endDate: string | null;
  location: string;
  bullets: string[];
  description?: string;
  logoKey?: string;
};

export type CvProfileSkillsDto = {
  languages: string[];
  programming: string[];
  tools: string[];
};

export type CvProfileProjectDto = {
  name: string;
  description?: string;
  url?: string;
  technologies?: string[];
  startDate?: string;
  endDate?: string | null;
};

export type CvProfilePublicationDto = {
  title: string;
  authors?: string[];
  venue?: string;
  year?: string;
  url?: string;
  doi?: string;
};

export type CvProfileThesisDto = {
  title: string;
  institution?: string;
  year?: string;
  url?: string;
  thesisId?: string;
  summary?: string;
};

export type CvProfileContactDto = {
  publicEmail?: string;
  contactFormEnabled?: boolean;
};

export type CvProfileDto = {
  identity: CvProfileIdentityDto;
  education: CvProfileEducationDto[];
  experience: CvProfileExperienceDto[];
  skills: CvProfileSkillsDto;
  projects?: CvProfileProjectDto[];
  publications?: CvProfilePublicationDto[];
  theses?: CvProfileThesisDto[];
  interests?: string[];
  contact: CvProfileContactDto;
};

export type CvHelperValidationErrorDto = {
  path: string;
  message: string;
};

export type CvHelperProfileResponseDto = {
  profile: CvProfileDto;
  source: "stored" | "fallback";
  validationErrors: CvHelperValidationErrorDto[];
};

export type CvHelperValidateResponseDto = {
  ok: boolean;
  profile: CvProfileDto;
  errors: CvHelperValidationErrorDto[];
};

export type CvHelperSaveResponseDto = {
  ok: true;
  profile: CvProfileDto;
  legacyCv: CvDto;
};

export type CvLinkedinZipParseResponseDto = {
  profilePatch: {
    experiences: Array<{
      title: string;
      organization?: string;
      startDate?: string;
      endDate?: string;
      description?: string;
    }>;
    education: Array<{
      degree: string;
      institution?: string;
      year?: string;
    }>;
    skills: Array<{
      name: string;
      level?: string;
    }>;
    linkedinUrl?: string;
  };
  warnings: string[];
  files: string[];
};

export type CvPublicProfileJsonResponseDto = {
  configured: boolean;
  profile: CvProfileDto | null;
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
  runtime?: {
    processRssMb: number;
    processHeapUsedMb: number;
    containerUsedMb: number | null;
    containerLimitMb: number | null;
    containerUsedPercent: number | null;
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
      const host = window.location.hostname;
      return host === "localhost" || host === "127.0.0.1" || host.endsWith(".localhost");
    } catch {
      return false;
    }
  }

  private monitoringUrl(path: string) {
    if (this.forceProxyInLocal()) {
      const localBase = (environment.apiBaseUrl || "/api").trim();
      const normalized = localBase.endsWith("/") ? localBase.slice(0, -1) : localBase;
      return `${normalized}${path}`;
    }
    return this.url(path);
  }

  private googleAuthUrl(path: string) {
    const base = (environment.apiBaseUrl || "/api").trim();
    const normalized = base.endsWith("/") ? base.slice(0, -1) : base;
    return `${normalized}${path}`;
  }

  // Auth
  initCsrf() {
    return this.http
      .get<{ status: string; timestamp: string }>(this.url("/health"), { withCredentials: true })
      .pipe(catchError(this.handleError));
  }

  login(payload: LoginRequestDto): Observable<AuthSessionDto> {
    return this.http
      .post<AuthSessionDto>(this.url(endpoints.auth.login), payload, { withCredentials: true })
      .pipe(catchError(this.handleError));
  }

  register(payload: RegisterRequestDto): Observable<AuthSessionDto> {
    return this.http
      .post<AuthSessionDto>(this.url(endpoints.auth.register), payload, { withCredentials: true })
      .pipe(catchError(this.handleError));
  }

  refresh(): Observable<AuthTokenDto> {
    return this.http
      .post<AuthSessionDto | AuthTokenDto>(this.url(endpoints.auth.refresh), {}, { withCredentials: true })
      .pipe(
        map((resp) => ("token" in resp ? resp.token : resp)),
        catchError(this.handleError)
      );
  }

  logout() {
    return this.http
      .post<{ ok: true }>(this.url(endpoints.auth.logout), {}, { withCredentials: true })
      .pipe(catchError(this.handleError));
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
    return this.http
      .get<{ url: string }>(this.googleAuthUrl(endpoints.auth.googleStart))
      .pipe(catchError(this.handleError));
  }

  getGoogleAuthStatus() {
    return this.http
      .get<GoogleAuthStatusDto>(this.googleAuthUrl(endpoints.auth.googleStatus))
      .pipe(catchError(this.handleError));
  }

  disconnectGoogleAuth() {
    return this.http
      .post<{ ok: true }>(this.googleAuthUrl(endpoints.auth.googleDisconnect), {})
      .pipe(catchError(this.handleError));
  }

  googleAuthStartPath() {
    return this.googleAuthUrl(endpoints.auth.googleStart);
  }

  // Contacts
  listContacts() {
    return this.http
      .get<PaginatedResponseDto<ContactDto>>(this.url(endpoints.contacts.root))
      .pipe(
        map((res) => res.items),
        catchError(this.handleError)
      );
  }

  createContact(payload: CreateContactRequestDto) {
    return this.http
      .post<ContactDto>(this.url(endpoints.contacts.root), payload)
      .pipe(catchError(this.handleError));
  }

  updateContact(id: string, payload: UpdateContactRequestDto) {
    return this.http
      .patch<ContactDto>(this.url(endpoints.contacts.item(id)), payload)
      .pipe(catchError(this.handleError));
  }

  deleteContact(id: string) {
    return this.http
      .delete<{ ok: true }>(this.url(endpoints.contacts.item(id)))
      .pipe(catchError(this.handleError));
  }

  startGoogleContactsOAuth() {
    return this.http
      .get<{ url: string }>(this.url(endpoints.contacts.googleStart))
      .pipe(catchError(this.handleError));
  }

  getGoogleContactsStatus() {
    return this.http
      .get<ContactsGoogleStatusDto>(this.url(endpoints.contacts.googleStatus))
      .pipe(catchError(this.handleError));
  }

  syncGoogleContacts() {
    return this.http
      .post<ContactsGoogleSyncDto>(this.url(endpoints.contacts.googleSync), {})
      .pipe(catchError(this.handleError));
  }

  disconnectGoogleContacts() {
    return this.http
      .post<{ ok: true }>(this.url(endpoints.contacts.googleDisconnect), {})
      .pipe(catchError(this.handleError));
  }

  // Files (NAS-like)
  listUserFiles(path = "") {
    let httpParams = new HttpParams();
    if (path) {
      httpParams = httpParams.set("path", path);
    }
    return this.http
      .get<FileListResponse>(this.url(endpoints.files.list), { params: httpParams })
      .pipe(catchError(this.handleError));
  }

  uploadUserFile(file: File, path?: string) {
    const form = new FormData();
    form.append("file", file);
    if (path) {
      form.append("path", path);
    }
    return this.http
      .post<UploadResponse>(this.url(endpoints.files.upload), form, { observe: "events", reportProgress: true })
      .pipe(catchError(this.handleError));
  }

  createUserFolder(payload: CreateUserFolderRequestDto) {
    return this.http
      .post<UploadResponse>(this.url(endpoints.files.folders), payload)
      .pipe(catchError(this.handleError));
  }

  deleteUserFilePath(payload: DeleteUserFileRequestDto) {
    const httpParams = new HttpParams().set("path", payload.path);
    return this.http
      .delete<UploadResponse>(this.url(endpoints.files.delete), { params: httpParams })
      .pipe(catchError(this.handleError));
  }

  moveUserFile(payload: MoveFileRequest) {
    return this.http
      .put<UploadResponse>(this.url(endpoints.files.move), payload)
      .pipe(catchError(this.handleError));
  }

  downloadUserFile(path: string) {
    const httpParams = new HttpParams().set("path", path);
    return this.http
      .get(this.url(endpoints.files.download), { responseType: "blob", observe: "response", params: httpParams })
      .pipe(catchError(this.handleError));
  }

  inspectUserZip(path: string) {
    const httpParams = new HttpParams().set("path", path);
    return this.http
      .get<InspectZipResponseDto>(this.url(endpoints.files.zipInspect), { params: httpParams })
      .pipe(catchError(this.handleError));
  }

  extractUserZip(payload: ExtractZipRequestDto) {
    return this.http
      .post<ExtractZipResponseDto>(this.url(endpoints.files.zipExtract), payload)
      .pipe(catchError(this.handleError));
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

  listStorageDisks() {
    return this.http
      .get<StorageDiskDto[]>(this.url(endpoints.storage.disks))
      .pipe(catchError(this.handleError));
  }

  listStorageEntries(volumeId: string, path?: string) {
    let httpParams = new HttpParams().set("diskId", volumeId);
    if (path) {
      httpParams = httpParams.set("path", path);
    }
    return this.http
      .get<{ diskId: string; path: string; items: StorageEntryDto[] }>(this.url(endpoints.storage.tree), { params: httpParams })
      .pipe(catchError(this.handleError));
  }

  storageFileUrl(volumeId: string, path: string, download?: boolean) {
    let httpParams = new HttpParams().set("diskId", volumeId).set("path", path);
    if (download) {
      httpParams = httpParams.set("download", "1");
    }
    return `${this.url(endpoints.storage.file)}?${httpParams.toString()}`;
  }

  storageDownloadUrl(volumeId: string, path: string) {
    const httpParams = new HttpParams().set("diskId", volumeId).set("path", path);
    return `${this.url(endpoints.storage.download)}?${httpParams.toString()}`;
  }

  uploadStorageFiles(volumeId: string, files: File[], path?: string): Observable<HttpEvent<{ ok: true; uploaded: StorageUploadItemDto[] }>> {
    const formData = new FormData();
    formData.append("diskId", volumeId);
    if (path) {
      formData.append("path", path);
    }
    files.forEach((file) => formData.append("files", file, file.webkitRelativePath || file.name));

    return this.http.post<{ ok: true; uploaded: StorageUploadItemDto[] }>(this.url(endpoints.storage.upload), formData, {
      reportProgress: true,
      observe: "events"
    }).pipe(catchError(this.handleError));
  }

  createStorageFolder(payload: { volumeId: string; parentPath?: string; name?: string; path?: string }) {
    return this.http
      .post<{ ok: true; path: string }>(this.url(endpoints.storage.folders), {
        diskId: payload.volumeId,
        parentPath: payload.parentPath,
        name: payload.name,
        path: payload.path
      })
      .pipe(catchError(this.handleError));
  }

  deleteStorageItem(payload: { volumeId: string; path: string }) {
    return this.http.request<{ ok: true; path: string }>("delete", this.url(endpoints.storage.item), {
      body: {
        diskId: payload.volumeId,
        path: payload.path
      }
    }).pipe(catchError(this.handleError));
  }

  moveStorageItem(payload: { volumeId: string; from: string; to: string }) {
    return this.http
      .put<{ ok: true; path: string }>(this.url(endpoints.storage.move), {
        diskId: payload.volumeId,
        from: payload.from,
        to: payload.to
      })
      .pipe(catchError(this.handleError));
  }

  ensureStorageTarget(payload: { volumeId: string; path: string; type: "file" | "folder" }) {
    return this.http
      .post<StorageTargetResponseDto>(this.url(endpoints.storage.ensureTarget), {
        diskId: payload.volumeId,
        path: payload.path,
        type: payload.type
      })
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
      .get<PaginatedResponseDto<FileItemDto>>(this.url(endpoints.drive.files), { params: httpParams })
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
      .get<PaginatedResponseDto<FileItemDto>>(this.url(endpoints.drive.folders), { params: httpParams })
      .pipe(catchError(this.handleError));
  }

  createFolder(payload: CreateFolderRequestDto) {
    return this.http
      .post<FileItemDto>(this.url(endpoints.drive.folders), payload)
      .pipe(catchError(this.handleError));
  }

  updateFolder(id: string, payload: UpdateFolderRequestDto) {
    return this.http
      .patch<FileItemDto>(`${this.url(endpoints.drive.folders)}/${id}`, payload)
      .pipe(catchError(this.handleError));
  }

  updateFile(id: string, payload: { name?: string; folderId?: string | null }) {
    return this.http
      .patch<FileItemDto>(this.url(endpoints.drive.file(id)), payload)
      .pipe(catchError(this.handleError));
  }

  moveFileToVolume(id: string, volumeId: string) {
    return this.http
      .patch<FileItemDto>(this.url(endpoints.drive.fileVolume(id)), { volumeId })
      .pipe(catchError(this.handleError));
  }

  moveFile(id: string, folderId: string | null) {
    return this.http
      .patch<FileItemDto>(this.url(endpoints.drive.file(id)), { folderId })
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
      .post<FileItemDto>(this.url(endpoints.drive.files), form, { reportProgress: true, observe: "events" })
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

  analyzePhotoAi(id: string, keywords: string[] = []) {
    return this.http
      .post<PhotoAiAnalyzeResponseDto>(this.url(endpoints.photos.aiAnalyze(id)), { keywords })
      .pipe(catchError(this.handleError));
  }

  searchPhotosByKeywords(keywords: string[] | string, limit = 80) {
    const normalized = Array.isArray(keywords) ? keywords.join(", ") : keywords;
    const params = new HttpParams().set("keywords", normalized).set("limit", String(limit));
    return this.http
      .get<PhotoAiSearchResponseDto>(this.url(endpoints.photos.aiSearch), { params })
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

  exportRawJpeg(id: string, payload?: { settings?: RawDevelopSettings; quality?: number; allowCompression?: boolean }) {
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
      .get<ApiJsonObject>(this.url(endpoints.welcome.weather), { params })
      .pipe(catchError(this.handleError));
  }

  // Monitoring
  getMonitoringSummary() {
    return this.http
      .get<MonitoringSummaryDto>(this.monitoringUrl(endpoints.monitoring.summary))
      .pipe(catchError(this.handleError));
  }

  getMonitoringDisks() {
    return this.http
      .get<MonitoringDisksResponseDto>(this.monitoringUrl(endpoints.monitoring.disks))
      .pipe(catchError(this.handleError));
  }

  getMonitoringNetwork() {
    return this.http
      .get<MonitoringNetworkResponseDto>(this.monitoringUrl(endpoints.monitoring.network))
      .pipe(catchError(this.handleError));
  }

  getMonitoringHealth() {
    return this.http
      .get<MonitoringHealthResponseDto>(this.monitoringUrl(endpoints.monitoring.health))
      .pipe(catchError(this.handleError));
  }

  getMonitoringProcesses() {
    return this.http
      .get<MonitoringProcessesResponseDto>(this.monitoringUrl(endpoints.monitoring.processes))
      .pipe(catchError(this.handleError));
  }

  getMonitoringFilesystems() {
    return this.http
      .get<MonitoringFilesystemsResponseDto>(this.monitoringUrl(endpoints.monitoring.filesystems))
      .pipe(catchError(this.handleError));
  }

  getWeather(params: { city?: string; country?: string; q?: string } = {}) {
    let httpParams = new HttpParams();
    if (params.q) httpParams = httpParams.set("q", params.q);
    if (params.city) httpParams = httpParams.set("city", params.city);
    if (params.country) httpParams = httpParams.set("country", params.country);
    return this.http
      .get<WeatherResponseDto>(this.monitoringUrl(endpoints.weather.root), { params: httpParams })
      .pipe(catchError(this.handleError));
  }

  listVaultEntries() {
    return this.http
      .get<VaultEntryDto[]>(this.url(endpoints.vault.entries))
      .pipe(catchError(this.handleError));
  }

  createVaultEntry(payload: CreateVaultEntryRequestDto) {
    return this.http
      .post<VaultEntryDto>(this.url(endpoints.vault.entries), payload)
      .pipe(catchError(this.handleError));
  }

  updateVaultEntry(id: string, payload: UpdateVaultEntryRequestDto) {
    return this.http
      .patch<VaultEntryDto>(this.url(endpoints.vault.entry(id)), payload)
      .pipe(catchError(this.handleError));
  }

  deleteVaultEntry(id: string) {
    return this.http
      .delete<{ ok: true }>(this.url(endpoints.vault.entry(id)))
      .pipe(catchError(this.handleError));
  }

  getVaultEntrySecret(id: string) {
    return this.http
      .get<VaultEntrySecretDto>(this.url(endpoints.vault.secret(id)))
      .pipe(catchError(this.handleError));
  }

  getVaultPasswordChecks() {
    return this.http
      .get<VaultPasswordChecksDto>(this.url(endpoints.vault.checks))
      .pipe(catchError(this.handleError));
  }

  getVaultwardenSyncStatus() {
    return this.http
      .get<VaultwardenSyncStatusDto>(this.url(endpoints.vault.syncStatus))
      .pipe(catchError(this.handleError));
  }

  provisionVaultwardenUser() {
    return this.http
      .post<VaultwardenSyncStatusDto>(this.url(endpoints.vault.syncProvision), {})
      .pipe(catchError(this.handleError));
  }

  prepareVaultwardenSync(payload: VaultwardenSyncPrepareRequestDto = {}) {
    return this.http
      .post<VaultwardenSyncPrepareDto>(this.url(endpoints.vault.syncPrepare), payload)
      .pipe(catchError(this.handleError));
  }

  runVaultwardenSync(payload: VaultwardenSyncRunRequestDto = {}) {
    return this.http
      .post<VaultwardenSyncRunDto>(this.url(endpoints.vault.syncRun), payload)
      .pipe(catchError(this.handleError));
  }

  getPublicContactInfo() {
    return this.http
      .get<PublicContactInfoDto>(this.url(endpoints.public.contact))
      .pipe(catchError(this.handleError));
  }

  submitPublicContact(payload: PublicContactSubmitDto) {
    return this.http
      .post<{ ok: true; stored: boolean; delivered: boolean }>(this.url(endpoints.public.contact), payload)
      .pipe(catchError(this.handleError));
  }

  updateMonitoringPort(id: string, payload: Partial<MonitoringPortDto>) {
    return this.http
      .patch<MonitoringPortDto>(this.monitoringUrl(endpoints.monitoring.port(id)), payload)
      .pipe(catchError(this.handleError));
  }

  // Calendar
  listEvents() {
    return this.http.get<CalendarEventDto[]>(this.url(endpoints.calendar.root)).pipe(catchError(this.handleError));
  }

  listGoogleCalendars() {
    return this.http
      .get<{ connected: true; items: GoogleCalendarDto[] }>(this.url(endpoints.googleCalendar.list))
      .pipe(catchError(this.handleError));
  }

  listGoogleDriveFiles(folderId = "root") {
    const params = new HttpParams().set("folderId", folderId);
    return this.http
      .get<GoogleDriveFileDto[]>(this.url(endpoints.googleDrive.files), { params })
      .pipe(catchError(this.handleError));
  }

  listGooglePeopleContacts(max = 50) {
    const params = new HttpParams().set("max", String(max));
    return this.http
      .get<GooglePeopleContactDto[]>(this.url(endpoints.googlePeople.contacts), { params })
      .pipe(catchError(this.handleError));
  }

  listGoogleCalendarEvents(params: { calendarId?: string; timeMin?: string; timeMax?: string; maxResults?: number } = {}) {
    let httpParams = new HttpParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        httpParams = httpParams.set(key, String(value));
      }
    });
    return this.http
      .get<{ connected: true; items: GoogleCalendarEventDto[] }>(this.url(endpoints.googleCalendar.events), { params: httpParams })
      .pipe(catchError(this.handleError));
  }

  createGoogleCalendarEvent(payload: {
    calendarId?: string;
    summary: string;
    description?: string;
    location?: string;
    start: string;
    end: string;
    timeZone?: string;
    allDay?: boolean;
  }) {
    return this.http
      .post<GoogleCalendarEventDto>(this.url(endpoints.googleCalendar.events), payload)
      .pipe(catchError(this.handleError));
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

  sendMail(payload: ApiJsonObject, accountId?: string) {
    let params = new HttpParams();
    if (accountId) params = params.set("accountId", accountId);
    return this.http
      .post(this.url(endpoints.mail.unifiedSend), payload, { headers: this.mailHeaders(), params })
      .pipe(catchError(this.handleError));
  }

  replyMail(payload: ApiJsonObject, accountId?: string) {
    let params = new HttpParams();
    if (accountId) params = params.set("accountId", accountId);
    return this.http
      .post(this.url(endpoints.mail.unifiedReply), payload, { headers: this.mailHeaders(), params })
      .pipe(catchError(this.handleError));
  }

  forwardMail(payload: ApiJsonObject, accountId?: string) {
    let params = new HttpParams();
    if (accountId) params = params.set("accountId", accountId);
    return this.http
      .post(this.url(endpoints.mail.unifiedForward), payload, { headers: this.mailHeaders(), params })
      .pipe(catchError(this.handleError));
  }

  modifyMail(payload: ApiJsonObject, accountId?: string) {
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

  createMailDraft(payload: ApiJsonObject, accountId?: string) {
    let params = new HttpParams();
    if (accountId) params = params.set("accountId", accountId);
    return this.http
      .post(this.url(endpoints.mail.unifiedDrafts), payload, { headers: this.mailHeaders(), params })
      .pipe(catchError(this.handleError));
  }

  updateMailDraft(id: string, payload: ApiJsonObject, accountId?: string) {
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

  listGoogleGmailMessages(params: { label?: string; pageToken?: string; q?: string; max?: number } = {}) {
    let httpParams = new HttpParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") httpParams = httpParams.set(key, String(value));
    });
    return this.http
      .get<GmailListResponseDto>(this.url(endpoints.googleGmail.messages), { params: httpParams })
      .pipe(catchError(this.handleError));
  }

  getGoogleGmailMessage(id: string) {
    return this.http
      .get<GmailMessageDto>(this.url(endpoints.googleGmail.message(id)))
      .pipe(catchError(this.handleError));
  }

  sendGoogleGmail(payload: ApiJsonObject) {
    return this.http
      .post(this.url(endpoints.googleGmail.send), payload, {
        headers: this.mailHeaders()
      })
      .pipe(catchError(this.handleError));
  }

  getGmailThread(threadId: string) {
    return this.http.get<GmailThreadDto>(this.url(endpoints.mail.thread(threadId))).pipe(catchError(this.handleError));
  }

  sendGmail(payload: ApiJsonObject) {
    return this.http
      .post(this.url(endpoints.mail.send), payload, {
        headers: this.mailHeaders()
      })
      .pipe(catchError(this.handleError));
  }

  replyGmail(payload: ApiJsonObject) {
    return this.http
      .post(this.url(endpoints.mail.reply), payload, {
        headers: this.mailHeaders()
      })
      .pipe(catchError(this.handleError));
  }

  forwardGmail(payload: ApiJsonObject) {
    return this.http
      .post(this.url(endpoints.mail.forward), payload, {
        headers: this.mailHeaders()
      })
      .pipe(catchError(this.handleError));
  }

  modifyGmail(payload: ApiJsonObject) {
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

  createDraft(payload: ApiJsonObject) {
    return this.http
      .post(this.url(endpoints.mail.drafts), payload, { headers: this.mailHeaders() })
      .pipe(catchError(this.handleError));
  }

  updateDraft(id: string, payload: ApiJsonObject) {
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
    return this.http
      .get<CvDto>(this.url(endpoints.cv.me))
      .pipe(
        map((item) => [item]),
        catchError(this.handleError)
      );
  }

  getCv(id: string) {
    return this.http.get<CvDto>(this.url(endpoints.cv.me)).pipe(catchError(this.handleError));
  }

  createCv(payload: UpdateCvRequestDto) {
    return this.http.patch<CvDto>(this.url(endpoints.cv.me), payload).pipe(catchError(this.handleError));
  }

  updateCv(id: string, payload: UpdateCvRequestDto) {
    return this.http.patch<CvDto>(this.url(endpoints.cv.me), payload).pipe(catchError(this.handleError));
  }

  getCvMe() {
    return this.http.get<CvDto>(this.url(endpoints.cv.me)).pipe(catchError(this.handleError));
  }

  updateCvMe(payload: UpdateCvRequestDto) {
    return this.http.patch<CvDto>(this.url(endpoints.cv.me), payload).pipe(catchError(this.handleError));
  }

  importCvOrcid(payload: { orcidId?: string }) {
    return this.http.post<CvDto>(this.url(endpoints.cv.importOrcid), payload).pipe(catchError(this.handleError));
  }

  importCvLinkedin(payload: ApiJsonObject) {
    return this.http.post<CvDto>(this.url(endpoints.cv.importLinkedin), payload).pipe(catchError(this.handleError));
  }

  startCvLinkedinOAuth() {
    return this.http
      .get<{ url: string }>(this.url(endpoints.cv.linkedinStart))
      .pipe(catchError(this.handleError));
  }

  importCvResearchGate(payload: ApiJsonObject) {
    return this.http
      .post<CvDto>(this.url(endpoints.cv.importResearchGate), payload)
      .pipe(catchError(this.handleError));
  }

  refreshCv() {
    return this.http.post<CvDto>(this.url(endpoints.cv.refresh), {}).pipe(catchError(this.handleError));
  }

  getCvHelperProfile() {
    return this.http
      .get<CvHelperProfileResponseDto>(this.url(endpoints.cv.helperProfile))
      .pipe(catchError(this.handleError));
  }

  validateCvHelperProfile(profile: CvProfileDto) {
    return this.http
      .post<CvHelperValidateResponseDto>(this.url(endpoints.cv.helperProfileValidate), { profile })
      .pipe(catchError(this.handleError));
  }

  saveCvHelperProfile(profile: CvProfileDto) {
    return this.http
      .put<CvHelperSaveResponseDto>(this.url(endpoints.cv.helperProfile), { profile })
      .pipe(catchError(this.handleError));
  }

  parseCvHelperLinkedinZip(file: File) {
    const form = new FormData();
    form.append("file", file, file.name);
    return this.http
      .post<CvLinkedinZipParseResponseDto>(this.url(endpoints.cv.helperParseLinkedinZip), form)
      .pipe(catchError(this.handleError));
  }

  getPublicCv(slug: string) {
    return this.http.get<CvDto>(this.url(endpoints.cv.publicBySlug(slug))).pipe(catchError(this.handleError));
  }

  getLatestPublicCv() {
    return this.http.get<CvDto>(this.url(endpoints.cv.publicLatest)).pipe(catchError(this.handleError));
  }

  getLegacyPublicCv(id: string) {
    return this.http.get<CvDto>(this.url(endpoints.cv.publicItem(id))).pipe(catchError(this.handleError));
  }

  updateUserMe(payload: UpdateUserMeRequestDto) {
    return this.http.patch<UserDto>(this.url("/users/me"), payload).pipe(catchError(this.handleError));
  }

  getPublicOrcidWorks(orcidId?: string) {
    const params = orcidId ? new HttpParams().set("orcid", orcidId) : undefined;
    return this.http
      .get<OrcidPublicWorksResponseDto>(this.url(endpoints.public.orcidWorks), { params })
      .pipe(catchError(this.handleError));
  }

  getPublicOrcidProfile(orcidId?: string) {
    const params = orcidId ? new HttpParams().set("orcid", orcidId) : undefined;
    return this.http
      .get<OrcidPublicProfileResponseDto>(this.url(endpoints.public.orcidProfile), { params })
      .pipe(catchError(this.handleError));
  }

  getCvGithubData() {
    return this.http.get<CvGithubResponseDto>(this.url(endpoints.cv.github)).pipe(catchError(this.handleError));
  }

  getCvHalData() {
    return this.http.get<CvHalResponseDto>(this.url(endpoints.cv.hal)).pipe(catchError(this.handleError));
  }

  getCvThesisData() {
    return this.http.get<CvThesisResponseDto>(this.url(endpoints.cv.thesis)).pipe(catchError(this.handleError));
  }

  getPublicCvProfileJson() {
    return this.http
      .get<CvPublicProfileJsonResponseDto>(this.url(endpoints.cv.publicProfileJson))
      .pipe(catchError(this.handleError));
  }

  private mailHeaders() {
    return this.mailCsrfToken ? { "x-csrf-token": this.mailCsrfToken } : undefined;
  }

  // Admin
  getAdminStats() {
    return this.http.get<AdminStatsDto>(this.url(endpoints.admin.stats)).pipe(catchError(this.handleError));
  }

  getAdminStorageRedundancyStatus() {
    return this.http
      .get<AdminStorageRedundancyStatusDto>(this.url(endpoints.admin.storageRedundancyStatus))
      .pipe(catchError(this.handleError));
  }

  listAdminStorageRedundancyRuns(limit = 50) {
    const safeLimit = Number.isFinite(limit) ? Math.max(1, Math.min(Math.floor(limit), 200)) : 50;
    const params = new HttpParams().set("limit", String(safeLimit));
    return this.http
      .get<AdminStorageRedundancyRunDto[]>(this.url(endpoints.admin.storageRedundancyRuns), { params })
      .pipe(catchError(this.handleError));
  }

  runAdminStorageRedundancySync() {
    return this.http
      .post<AdminStorageRedundancyActionResultDto>(this.url(endpoints.admin.storageRedundancySync), {})
      .pipe(catchError(this.handleError));
  }

  runAdminStorageRedundancyVerify() {
    return this.http
      .post<AdminStorageRedundancyActionResultDto>(this.url(endpoints.admin.storageRedundancyVerify), {})
      .pipe(catchError(this.handleError));
  }

  runAdminStorageRedundancyRepair(payload: { target: string; source?: string }) {
    return this.http
      .post<AdminStorageRedundancyActionResultDto>(this.url(endpoints.admin.storageRedundancyRepair), payload)
      .pipe(catchError(this.handleError));
  }

  listAdminMakeLogs(params?: AdminMakeLogsListParams) {
    let httpParams = new HttpParams();
    if (params?.limit && Number.isFinite(params.limit)) {
      httpParams = httpParams.set("limit", String(params.limit));
    }
    if (params?.status) {
      httpParams = httpParams.set("status", params.status);
    }
    if (params?.target?.trim()) {
      httpParams = httpParams.set("target", params.target.trim());
    }
    if (params?.q?.trim()) {
      httpParams = httpParams.set("q", params.q.trim());
    }

    return this.http
      .get<AdminMakeLogsListDto>(this.url(endpoints.admin.makeLogs), { params: httpParams })
      .pipe(catchError(this.handleError));
  }

  downloadAdminMakeLogsExport(params?: AdminMakeLogsExportParams) {
    let httpParams = new HttpParams();
    if (params?.from?.trim()) {
      httpParams = httpParams.set("from", params.from.trim());
    }
    if (params?.to?.trim()) {
      httpParams = httpParams.set("to", params.to.trim());
    }
    if (params?.status) {
      httpParams = httpParams.set("status", params.status);
    }
    if (params?.target?.trim()) {
      httpParams = httpParams.set("target", params.target.trim());
    }
    if (params?.q?.trim()) {
      httpParams = httpParams.set("q", params.q.trim());
    }

    return this.http
      .get(this.url(endpoints.admin.makeLogsExport), { responseType: "blob", observe: "response", params: httpParams })
      .pipe(catchError(this.handleError));
  }

  listAdminErrorLogs(params?: AdminErrorLogsListParams) {
    let httpParams = new HttpParams();
    if (params?.limit && Number.isFinite(params.limit)) {
      httpParams = httpParams.set("limit", String(params.limit));
    }
    if (params?.source) {
      httpParams = httpParams.set("source", params.source);
    }
    if (params?.statusCode !== undefined && Number.isFinite(params.statusCode)) {
      httpParams = httpParams.set("statusCode", String(params.statusCode));
    }
    if (params?.q?.trim()) {
      httpParams = httpParams.set("q", params.q.trim());
    }
    if (params?.from?.trim()) {
      httpParams = httpParams.set("from", params.from.trim());
    }
    if (params?.to?.trim()) {
      httpParams = httpParams.set("to", params.to.trim());
    }

    return this.http
      .get<AdminErrorLogsListDto>(this.url(endpoints.admin.errorLogs), { params: httpParams })
      .pipe(catchError(this.handleError));
  }

  downloadAdminErrorLogsExport(params?: AdminErrorLogsExportParams) {
    let httpParams = new HttpParams();
    if (params?.source) {
      httpParams = httpParams.set("source", params.source);
    }
    if (params?.statusCode !== undefined && Number.isFinite(params.statusCode)) {
      httpParams = httpParams.set("statusCode", String(params.statusCode));
    }
    if (params?.q?.trim()) {
      httpParams = httpParams.set("q", params.q.trim());
    }
    if (params?.from?.trim()) {
      httpParams = httpParams.set("from", params.from.trim());
    }
    if (params?.to?.trim()) {
      httpParams = httpParams.set("to", params.to.trim());
    }

    return this.http
      .get(this.url(endpoints.admin.errorLogsExport), { responseType: "blob", observe: "response", params: httpParams })
      .pipe(catchError(this.handleError));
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
    isActive?: boolean;
    featureFlags?: {
      drive?: boolean;
      files?: boolean;
      photos?: boolean;
      media?: boolean;
      albums?: boolean;
      shares?: boolean;
      storage?: boolean;
      calendar?: boolean;
      weather?: boolean;
      passwordManager?: boolean;
      notes?: boolean;
      mail?: boolean;
      contacts?: boolean;
      cv?: boolean;
      monitoring?: boolean;
    };
  }) {
    return this.http.post<AdminUserDto>(this.url(endpoints.admin.users), payload).pipe(catchError(this.handleError));
  }

  updateUser(id: string, payload: {
    name?: string;
    email?: string;
    role?: "admin" | "user";
    groupIds?: string[];
    isActive?: boolean;
    featureFlags?: {
      drive?: boolean;
      files?: boolean;
      photos?: boolean;
      media?: boolean;
      albums?: boolean;
      shares?: boolean;
      storage?: boolean;
      calendar?: boolean;
      weather?: boolean;
      passwordManager?: boolean;
      notes?: boolean;
      mail?: boolean;
      contacts?: boolean;
      cv?: boolean;
      monitoring?: boolean;
    };
  }) {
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
    const apiCode =
      (typeof error.error?.error === "string" && error.error.error) ||
      (typeof error.error?.code === "string" && error.error.code) ||
      "";
    if (apiCode) {
      return throwError(() => new Error(apiCode));
    }
    const messageFromBody = error.error?.message;
    if (Array.isArray(messageFromBody) && messageFromBody.length) {
      const first = messageFromBody.find((item) => typeof item === "string");
      if (first) {
        return throwError(() => new Error(first));
      }
    }
    if (typeof messageFromBody === "string" && messageFromBody.trim()) {
      return throwError(() => new Error(messageFromBody));
    }
    if (error.status === 0) {
      return throwError(() => new Error(this.i18n.t("error.network")));
    }
    if (error.status === 401) {
      return throwError(() => new Error(this.i18n.t("error.unauthorized")));
    }
    const message = error.statusText || this.i18n.t("error.generic");
    return throwError(() => new Error(message));
  };
}
