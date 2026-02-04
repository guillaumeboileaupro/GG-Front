declare module "personal-cloud-shared" {
  export interface LoginRequestDto {
    email: string;
    password: string;
  }

  export interface RegisterRequestDto {
    email: string;
    password: string;
    displayName?: string;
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
    exif?: Record<string, unknown>;
    width?: number;
    height?: number;
    title?: string;
    description?: string;
    locationName?: string;
    locationLat?: number;
    locationLng?: number;
    locationPlaceId?: string;
    isFavorite?: boolean;
    thumbnailUrl?: string;
    fileUrl?: string;
    createdAt?: string;
    takenAt?: string;
  }

  export interface CreatePhotoRequestDto {
    fileId: string;
    takenAt?: string;
    exif?: Record<string, unknown>;
    width?: number;
    height?: number;
    description?: string;
    locationName?: string;
    locationLat?: number;
    locationLng?: number;
    locationPlaceId?: string;
    isFavorite?: boolean;
  }

  export interface UpdatePhotoRequestDto {
    description?: string;
    locationName?: string;
    locationLat?: number | null;
    locationLng?: number | null;
    locationPlaceId?: string;
    isFavorite?: boolean;
  }

  export interface AlbumDto {
    id: string;
    title: string;
    items?: DriveFileDto[];
  }

  export interface CreateAlbumRequestDto {
    title: string;
    itemIds: string[];
  }

  export interface UpdateAlbumRequestDto {
    title?: string;
    itemIds?: string[];
  }

  export interface ShareDto {
    id: string;
    token: string;
    resourceId: string;
    resourceType: string;
    expiresAt?: string;
    createdAt?: string;
  }

  export interface CreateShareRequestDto {
    resourceId: string;
    resourceType: string;
    expiresAt?: string;
  }

  export type ResolveShareResponseDto =
    | { type: "file"; file?: DriveFileDto & { downloadUrl?: string } }
    | { type: "album"; album?: AlbumDto }
    | { type: "cv"; cv?: CvDto }
    | { type: string; [key: string]: unknown };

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

  export interface CvDto {
    id: string;
    title: string;
    content: string;
    isPublic: boolean;
  }

  export interface UpdateCvRequestDto {
    title?: string;
    content?: string;
    isPublic?: boolean;
  }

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
