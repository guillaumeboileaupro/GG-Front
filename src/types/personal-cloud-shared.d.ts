declare module "personal-cloud-shared" {
  export interface LoginRequestDto {
    email: string;
    password: string;
    otpCode?: string;
  }

  export interface RegisterRequestDto {
    email: string;
    password: string;
    displayName: string;
    firstName?: string;
    lastName?: string;
    phone?: string;
  }

  export interface RefreshRequestDto {
    refreshToken: string;
  }

  export interface AuthTokenDto {
    accessToken: string;
    refreshToken: string;
    expiresIn?: number;
  }

  export interface UserDto {
    id: string;
    email: string;
    displayName?: string;
    firstName?: string;
    lastName?: string;
    roles?: string[];
    role?: string;
    username?: string;
    bio?: string;
    avatarAssetId?: string;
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
    lastLoginAt?: string;
    createdAt?: string;
    updatedAt?: string;
  }

  export interface AuthSessionDto {
    token: AuthTokenDto;
    user: UserDto;
  }

  export interface MeDto {
    user: UserDto;
  }

  export interface VaultEntryDto {
    id: string;
    title: string;
    username: string;
    uri?: string;
    notes?: string;
    hasPassword: boolean;
    createdAt?: string;
    updatedAt?: string;
  }

  export interface VaultEntrySecretDto {
    id: string;
    password: string;
  }

  export interface CreateVaultEntryRequestDto {
    title: string;
    username?: string;
    uri?: string;
    password: string;
    notes?: string;
  }

  export interface UpdateVaultEntryRequestDto {
    title?: string;
    username?: string;
    uri?: string;
    password?: string;
    notes?: string;
  }

  export type VaultPasswordCheckLevel = "weak" | "medium" | "strong" | "very-strong" | "unknown";

  export interface VaultPasswordCheckDto {
    entryId: string;
    available: boolean;
    score: number;
    level: VaultPasswordCheckLevel;
    reused: number;
  }

  export interface VaultPasswordChecksDto {
    items: VaultPasswordCheckDto[];
    generatedAt: string;
  }

  export type VaultwardenProvisionStatus = "never" | "success" | "error" | "disabled";

  export interface VaultwardenSyncStatusDto {
    enabled: boolean;
    autoProvisionEnabled: boolean;
    baseUrl: string;
    userEmail: string;
    provisioned: boolean;
    provisionStatus: VaultwardenProvisionStatus;
    lastProvisionAttemptAt?: string;
    lastProvisionedAt?: string;
    lastProvisionMessage?: string;
    lastSyncPreparedAt?: string;
    pendingInternalEntries: number;
  }

  export interface VaultwardenSyncPrepareDto {
    filename: string;
    csv: string;
    count: number;
    mode: "all" | "pending";
    preparedAt: string;
  }

  export interface VaultwardenSyncPrepareRequestDto {
    mode?: "all" | "pending";
  }

  export interface VaultwardenSyncRunRequestDto extends VaultwardenSyncPrepareRequestDto {
    pullCsv?: string;
    pullFilename?: string;
  }

  export interface VaultwardenSyncPullDto {
    source: "vaultwarden_csv";
    filename?: string;
    rowsTotal: number;
    rowsProcessed: number;
    imported: number;
    updated: number;
    unchanged: number;
    skipped: number;
    skippedMissingPassword: number;
    skippedUnsupportedType: number;
    skippedInvalid: number;
    pulledAt: string;
  }

  export interface VaultwardenSyncRunDto {
    status: VaultwardenSyncStatusDto;
    prepared: VaultwardenSyncPrepareDto;
    pull?: VaultwardenSyncPullDto;
  }

  export interface DriveFileDto {
    id: string;
    name: string;
    isFolder?: boolean;
    parentId?: string | null;
    size?: number;
    createdAt?: string;
    updatedAt?: string;
    downloadUrl?: string;
    type?: string;
    volumeId?: string;
    volumeLabel?: string;
  }

  export interface CreateFolderRequestDto {
    name: string;
    parentId?: string;
  }

  export interface UpdateFolderRequestDto {
    name?: string;
    parentId?: string | null;
  }

  export interface PhotoDto {
    id: string;
    ownerId?: string;
    fileId?: string;
    filename?: string;
    originalName?: string;
    mimeType?: string;
    size?: number;
    path?: string;
    exif?: Record<string, JsonValue>;
    width?: number;
    height?: number;
    title?: string;
    description?: string;
    locationName?: string;
    locationCity?: string;
    locationCountry?: string;
    locationLat?: number;
    locationLng?: number;
    locationPlaceId?: string;
    manualKeywords?: string[];
    isFavorite?: boolean;
    diskId?: string;
    diskLabel?: string;
    storageType?: "nas" | "ftp" | "local";
    thumbnailUrl?: string;
    fileUrl?: string;
    createdAt?: string;
    takenAt?: string;
  }

  export interface CreatePhotoRequestDto {
    fileId: string;
    takenAt?: string;
    exif?: Record<string, JsonValue>;
    width?: number;
    height?: number;
    description?: string;
    locationName?: string;
    locationCity?: string;
    locationCountry?: string;
    locationLat?: number;
    locationLng?: number;
    locationPlaceId?: string;
    manualKeywords?: string[];
    isFavorite?: boolean;
  }

  export interface UpdatePhotoRequestDto {
    description?: string;
    locationName?: string;
    locationCity?: string;
    locationCountry?: string;
    locationLat?: number | null;
    locationLng?: number | null;
    locationPlaceId?: string;
    manualKeywords?: string[];
    isFavorite?: boolean;
  }

  export interface PhotoScanResultDto {
    scanned: number;
    added: number;
    skipped: number;
    volumeCount: number;
    durationMs: number;
  }

  export interface AlbumDto {
    id: string;
    name: string;
    description?: string;
    coverImageId?: string | null;
    photoCount: number;
    createdAt?: string;
  }

  export interface AlbumImageDto {
    id: string;
    imageId: string;
    name?: string;
    mimeType?: string;
    size?: number;
  }

  export interface AlbumDetailDto {
    album: AlbumDto;
    images: AlbumImageDto[];
  }

  export interface CreateAlbumRequestDto {
    name: string;
    description?: string;
  }

  export interface UpdateAlbumRequestDto {
    name?: string;
    description?: string;
    coverImageId?: string | null;
  }

  export interface AddAlbumImagesRequestDto {
    imageIds: string[];
  }

  export type ShareTargetType = "note" | "file" | "folder" | "image" | "calendar" | "album";

  export interface ShareDto {
    id: string;
    token: string;
    targetType: ShareTargetType;
    targetId: string;
    expiresAt?: string | null;
    revokedAt?: string | null;
    createdAt?: string;
  }

  export interface ShareListItemDto {
    id: string;
    token: string;
    targetType: ShareTargetType;
    targetId: string;
    targetName?: string;
    expiresAt?: string | null;
    revokedAt?: string | null;
    createdAt?: string;
  }

  export interface CreateShareRequestDto {
    targetType: ShareTargetType;
    targetId: string;
    expiresAt?: string | null;
  }

  export interface PatchShareRequestDto {
    expiresAt?: string | null;
  }

  export interface ShareFilePayloadDto {
    name: string;
    mimeType: string;
    size: number;
    downloadUrl: string;
  }

  export interface ShareFolderPayloadDto {
    name: string;
    items: { id: string; name: string; isFolder: boolean; size?: number }[];
  }

  export interface ShareImagePayloadDto {
    name: string;
    mimeType: string;
    size: number;
    imageUrl: string;
  }

  export interface ShareNotePayloadDto {
    title: string;
    content: string;
    contentType?: string;
    updatedAt?: string;
  }

  export interface ShareCalendarPayloadDto {
    title: string;
    description?: string;
    startAt: string;
    endAt: string;
    allDay?: boolean;
    location?: string;
  }

  export interface ShareAlbumPayloadDto {
    name: string;
    description?: string;
    images: { id: string; name: string; thumbnailUrl: string; imageUrl: string }[];
  }

  export type ContactSource = "local" | "google";

  export interface ContactValueDto {
    value: string;
    label?: string;
  }

  export interface ContactDto {
    id: string;
    firstName?: string;
    lastName?: string;
    displayName: string;
    emails: ContactValueDto[];
    phones: ContactValueDto[];
    company?: string;
    address?: string;
    notes?: string;
    tags: string[];
    source: ContactSource;
    googleResourceName?: string | null;
    createdAt?: string;
    updatedAt?: string;
  }

  export interface CreateContactRequestDto {
    firstName?: string;
    lastName: string;
    email?: string;
    phone?: string;
    company?: string;
    address?: string;
    notes?: string;
    tags?: string[];
  }

  export interface UpdateContactRequestDto {
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
    company?: string;
    address?: string;
    notes?: string;
    tags?: string[];
  }

  export interface ContactsGoogleStatusDto {
    connected: boolean;
    email?: string;
    lastSyncedAt?: string | null;
  }

  export interface ContactsGoogleSyncDto {
    ok: boolean;
    imported: number;
    updated: number;
    email?: string;
    lastSyncedAt?: string | null;
  }

  export interface ResolveShareResponseDto {
    targetType: ShareTargetType;
    target:
      | ShareFilePayloadDto
      | ShareFolderPayloadDto
      | ShareImagePayloadDto
      | ShareNotePayloadDto
      | ShareCalendarPayloadDto
      | ShareAlbumPayloadDto;
  }

  export type CalendarVisibility = "private" | "shared";
  export type RecurrenceFreq = "none" | "daily" | "weekly" | "monthly" | "yearly";
  export interface CalendarAttendeeDto {
    email?: string;
    name?: string;
  }
  export interface CalendarRecurrenceDto {
    freq: RecurrenceFreq;
    interval?: number;
    byWeekday?: number[];
    until?: string;
    count?: number;
  }
  export interface CalendarEventDto {
    id: string;
    occurrenceId?: string;
    parentEventId?: string;
    title: string;
    description?: string;
    location?: string;
    startAt: string;
    endAt: string;
    allDay?: boolean;
    timezone?: string;
    colorTag?: string;
    visibility?: CalendarVisibility;
    attendees?: CalendarAttendeeDto[];
    reminders?: number[];
    recurrence?: CalendarRecurrenceDto;
    notes?: string;
    createdAt?: string;
    updatedAt?: string;
  }
  export type CreateCalendarEventRequestDto = Omit<
    CalendarEventDto,
    "id" | "occurrenceId" | "parentEventId" | "createdAt" | "updatedAt"
  >;
  export interface CalendarNoteDto {
    id: string;
    title: string;
    content: string;
    pinned?: boolean;
    relatedDate?: string;
    createdAt?: string;
    updatedAt?: string;
  }
  export interface BirthdayDto {
    id: string;
    name: string;
    date: string;
    year?: number;
    relation?: string;
    notes?: string;
    reminderDaysBefore?: number;
    createdAt?: string;
    updatedAt?: string;
  }
  export interface UpdateCalendarEventRequestDto {
    title?: string;
    description?: string;
    location?: string;
    startAt?: string;
    endAt?: string;
    allDay?: boolean;
    timezone?: string;
    colorTag?: string;
    visibility?: CalendarVisibility;
    attendees?: CalendarAttendeeDto[];
    reminders?: number[];
    recurrence?: CalendarRecurrenceDto;
    notes?: string;
  }

  export interface MailMessageDto {
    id: string;
    subject?: string;
    from?: string;
    to?: string;
    body?: string;
    receivedAt?: string;
  }

  export interface GmailLabelDto {
    id: string;
    name: string;
    type?: string;
    messageListVisibility?: string;
    labelListVisibility?: string;
    totalMessages?: number;
    totalUnread?: number;
  }

  export interface GmailAttachmentDto {
    attachmentId: string;
    filename: string;
    mimeType?: string;
    size?: number;
  }

  export interface GmailMessageDto {
    id: string;
    threadId: string;
    snippet?: string;
    from?: string;
    to?: string;
    cc?: string;
    bcc?: string;
    subject?: string;
    date?: string;
    unread?: boolean;
    starred?: boolean;
    labelIds?: string[];
    bodyText?: string;
    bodyHtml?: string;
    attachments?: GmailAttachmentDto[];
  }

  export interface GmailThreadDto {
    id: string;
    messages: GmailMessageDto[];
  }

  export interface GmailMessageListItemDto {
    id: string;
    threadId: string;
    snippet?: string;
    from?: string;
    subject?: string;
    date?: string;
    unread?: boolean;
    starred?: boolean;
    hasAttachment?: boolean;
  }

  export interface GmailListResponseDto {
    items: GmailMessageListItemDto[];
    nextPageToken?: string;
    resultSizeEstimate?: number;
  }

  export interface GmailDraftDto {
    id: string;
    message: GmailMessageDto;
  }

  export interface MailUploadDto {
    id: string;
    filename: string;
    mimeType: string;
    size: number;
  }

  export type MailProvider = "gmail" | "imap";

  export interface MailAccountDto {
    id: string;
    provider: MailProvider;
    label: string;
    email: string;
    isDefault?: boolean;
  }

  export interface CreateImapAccountDto {
    label?: string;
    email: string;
    username: string;
    password: string;
    imapHost: string;
    imapPort?: number;
    imapSecure?: boolean;
    smtpHost: string;
    smtpPort?: number;
    smtpSecure?: boolean;
    smtpUsername?: string;
    smtpPassword?: string;
  }

  export type CvDataSource = "orcid" | "rg" | "linkedin" | "manual";

  export interface CvSectionsVisibilityDto {
    about: boolean;
    experience: boolean;
    publications: boolean;
    education: boolean;
    skills: boolean;
    contact: boolean;
  }

  export interface CvSourceSettingsDto {
    orcid: boolean;
    linkedin: boolean;
    researchgate: boolean;
  }

  export interface CvLinksDto {
    orcidId?: string;
    orcidUrl?: string;
    linkedinUrl?: string;
    researchGateUrl?: string;
    email?: string;
  }

  export interface CvExperienceDto {
    id?: string;
    title: string;
    organization?: string;
    company?: string;
    startDate?: string;
    endDate?: string;
    description?: string;
    source?: CvDataSource;
    hidden?: boolean;
  }

  export interface CvEducationDto {
    id?: string;
    degree: string;
    institution?: string;
    year?: string;
    source?: CvDataSource;
    hidden?: boolean;
  }

  export interface CvPublicationDto {
    id?: string;
    title: string;
    venue?: string;
    year?: string;
    doi?: string;
    url?: string;
    source?: CvDataSource;
    hidden?: boolean;
  }

  export interface CvSkillDto {
    id?: string;
    name: string;
    level?: string;
    source?: CvDataSource;
    hidden?: boolean;
  }

  export interface CvDto {
    id: string;
    ownerId?: string;
    slug?: string;
    fullName?: string;
    profileImageUrl?: string;
    headline?: string;
    affiliation?: string;
    bio?: string;
    language?: string;
    pdfUrl?: string;
    links?: CvLinksDto;
    sectionsVisibility?: CvSectionsVisibilityDto;
    sourceSettings?: CvSourceSettingsDto;
    experiences: CvExperienceDto[];
    education?: CvEducationDto[];
    publications?: CvPublicationDto[];
    skills: CvSkillDto[];
    isPublic: boolean;
    createdAt?: string;
    updatedAt?: string;
    title?: string;
    summary?: string;
    content?: string;
  }

  export interface UpdateCvRequestDto {
    slug?: string;
    isPublic?: boolean;
    fullName?: string;
    headline?: string;
    affiliation?: string;
    bio?: string;
    language?: string;
    links?: Partial<CvLinksDto>;
    sectionsVisibility?: Partial<CvSectionsVisibilityDto>;
    sourceSettings?: Partial<CvSourceSettingsDto>;
    experiences?: CvExperienceDto[];
    education?: CvEducationDto[];
    publications?: CvPublicationDto[];
    skills?: CvSkillDto[];
    title?: string;
    summary?: string;
    content?: string;
  }

  export interface PublicCvContactLinkDto {
    label: string;
    href: string;
    icon?: string;
  }

  export interface PublicCvTimelineEntryDto {
    dateLabel: string;
    title: string;
    institution: string;
    location?: string;
    summary?: string;
    bullets?: string[];
    logoUrl?: string;
  }

  export interface PublicCvSkillGroupDto {
    title: string;
    items: string[];
  }

  export interface PublicCvActivityDto {
    title: string;
    details?: string;
  }

  export interface PublicCvProfileDto {
    fullName: string;
    professionalTitle: string;
    subtitle?: string;
    orcidId?: string;
    profileImageUrl?: string;
    pdfUrl: string;
    contacts: PublicCvContactLinkDto[];
    education: PublicCvTimelineEntryDto[];
    experience: PublicCvTimelineEntryDto[];
    skillGroups: PublicCvSkillGroupDto[];
    activities: PublicCvActivityDto[];
  }

  export interface OrcidPublicWorkDto {
    title: string;
    year?: string;
    journal?: string;
    doi?: string;
    url?: string;
    type?: string;
  }

  export interface OrcidPublicWorksResponseDto {
    orcidId: string;
    fetchedAt: string;
    cache: {
      hit: boolean;
      expiresAt: string;
    };
    works: OrcidPublicWorkDto[];
  }

  export interface OrcidPublicProfileResponseDto {
    orcidId: string;
    fetchedAt: string;
    cache: {
      hit: boolean;
      expiresAt: string;
    };
    profile: {
      fullName?: string;
      biography?: string;
      affiliation?: string;
    };
  }

  export type FileType = "file" | "folder";

  export interface FileItem {
    name: string;
    path: string;
    type: FileType;
    size?: number;
    updatedAt?: string;
  }

  export interface FileListResponse {
    path: string;
    items: FileItem[];
  }

  export interface UploadResponse {
    ok: true;
    path: string;
  }

  export interface MoveFileRequest {
    from: string;
    to: string;
  }

  export type UserFileType = FileType;

  export interface UserFileItemDto extends FileItem {}

  export interface ListUserFilesResponseDto extends FileListResponse {
    path: string;
    items: UserFileItemDto[];
  }

  export interface UploadUserFileRequestDto {
    path?: string;
  }

  export interface CreateUserFolderRequestDto {
    path: string;
  }

  export interface DeleteUserFileRequestDto {
    path: string;
  }

  export interface MoveUserFileRequestDto {
    from?: string;
    to?: string;
    fromPath?: string;
    toPath?: string;
  }

  export interface UserFileMutationResponseDto extends UploadResponse {}

  export type NoteContentType = "plain" | "markdown";
  export type NoteVisibility = "private" | "public" | "link";

  export interface NoteDto {
    id: string;
    title: string;
    content: string;
    contentType?: NoteContentType;
    tags?: string[];
    folderId?: string | null;
    isPinned?: boolean;
    isFavorite?: boolean;
    isArchived?: boolean;
    deletedAt?: string | null;
    createdAt?: string;
    updatedAt?: string;
  }

  export interface CreateNoteRequestDto {
    title?: string;
    content?: string;
    contentType?: NoteContentType;
    tags?: string[];
    folderId?: string | null;
  }

  export interface UpdateNoteRequestDto extends CreateNoteRequestDto {
    isPinned?: boolean;
    isFavorite?: boolean;
    isArchived?: boolean;
  }

  export interface NoteFolderDto {
    id: string;
    name: string;
    order?: number;
    createdAt?: string;
    updatedAt?: string;
  }

  export interface NoteTagCountDto {
    tag: string;
    count: number;
  }

  export interface NoteShareDto {
    id: string;
    noteId: string;
    token: string;
    visibility: NoteVisibility;
    expiresAt?: string | null;
    url?: string;
    createdAt?: string;
  }

  export interface NoteRevisionDto {
    id: string;
    noteId: string;
    title: string;
    content: string;
    createdAt?: string;
  }
}
