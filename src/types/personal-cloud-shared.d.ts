declare module "personal-cloud-shared" {
  export interface LoginRequestDto {
    email: string;
    password: string;
  }

  export interface RegisterRequestDto {
    email: string;
    password: string;
    displayName?: string;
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
    expiresInSeconds?: number;
    tokenType?: "Bearer";
  }

  export interface AuthSessionDto {
    token: AuthTokenDto;
    user: UserDto | MeDto;
  }

  export interface MeDto {
    id: string;
    email: string;
    displayName?: string;
    roles?: string[];
    role?: string;
    username?: string;
    bio?: string;
    avatarUrl?: string;
    avatarAssetId?: string;
    createdAt?: string;
    lastLoginAt?: string;
  }

  export interface UserDto {
    id: string;
    email: string;
    displayName?: string;
    role?: string;
    username?: string;
    bio?: string;
    avatarUrl?: string;
    avatarAssetId?: string;
    createdAt?: string;
    updatedAt?: string;
    lastLoginAt?: string;
    firstName?: string;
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
    locationLat?: number;
    locationLng?: number;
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

  export type ShareTargetType = "asset" | "album" | "note" | "note_page" | "cv" | "calendar_event";
  export type ShareVisibility = "link" | "private";

  export interface CreateShareRequestDto {
    targetType: ShareTargetType;
    targetId: string;
    expiresAt?: string;
    visibility?: ShareVisibility;
    allowDownload?: boolean;
    allowPreview?: boolean;
  }

  export interface PatchShareRequestDto {
    expiresAt?: string | null;
    visibility?: ShareVisibility;
    allowDownload?: boolean;
    allowPreview?: boolean;
  }

  export interface ShareLinkDto {
    id: string;
    ownerUserId: string;
    token: string;
    targetType: ShareTargetType;
    targetId: string;
    visibility: ShareVisibility;
    allowDownload: boolean;
    allowPreview: boolean;
    publicUrl?: string;
    targetTitle?: string;
    expiresAt?: string | null;
    revokedAt?: string | null;
    createdAt?: string;
    updatedAt?: string;
  }

  export interface ShareListResponseDto {
    items: ShareLinkDto[];
    page: number;
    pageSize: number;
    total: number;
  }

  export interface ShareAssetPayloadDto {
    assetId: string;
    filename: string;
    mimeType: string;
    size: number;
    previewUrl?: string;
    downloadUrl?: string;
  }

  export interface ShareAlbumPayloadDto {
    title: string;
    items: { assetId: string; previewUrl?: string }[];
    count: number;
  }

  export interface ShareNotePagePayloadDto {
    title: string;
    icon?: string | null;
    blocks: { id: string; type: string; order: number; parentBlockId?: string | null; props: Record<string, unknown> }[];
  }

  export interface ResolveShareResponseDto {
    targetType: ShareTargetType;
    target?: ShareAssetPayloadDto | ShareAlbumPayloadDto | ShareNotePagePayloadDto | NoteDto | CvDto | CalendarEventDto;
    allowDownload: boolean;
    allowPreview: boolean;
    expiresAt?: string;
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

  export interface GmailLabelDto {
    id: string;
    name: string;
    type?: string;
    messageListVisibility?: string;
    labelListVisibility?: string;
    totalMessages?: number;
    totalUnread?: number;
  }

  export interface GmailDraftDto {
    id: string;
    message: GmailMessageDto;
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

  export interface GmailAttachmentDto {
    attachmentId: string;
    filename: string;
    mimeType?: string;
    size?: number;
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

  export interface MailMessageDto {
    id: string;
    subject?: string;
    from?: string;
    to?: string;
    body?: string;
    receivedAt?: string;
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

  export type NotePageState = "active" | "archived" | "trash";
  export type NotePageSort = "updatedAt" | "title";

  export interface NotePageDto {
    id: string;
    parentId?: string | null;
    title: string;
    icon?: string | null;
    coverUrl?: string | null;
    isFavorite?: boolean;
    isArchived?: boolean;
    deletedAt?: string | null;
    lastOpenedAt?: string | null;
    createdAt?: string;
    updatedAt?: string;
  }

  export interface CreateNotePageRequestDto {
    title?: string;
    parentId?: string | null;
    icon?: string;
    templateId?: string;
  }

  export interface UpdateNotePageRequestDto {
    title?: string;
    icon?: string | null;
    coverUrl?: string | null;
    parentId?: string | null;
    isFavorite?: boolean;
    isArchived?: boolean;
  }

  export interface NotePageListResponseDto {
    items: NotePageDto[];
    page: number;
    pageSize: number;
    total: number;
  }

  export type NoteBlockType =
    | "paragraph"
    | "heading1"
    | "heading2"
    | "heading3"
    | "bulleted_list"
    | "numbered_list"
    | "todo"
    | "quote"
    | "code"
    | "divider"
    | "callout"
    | "toggle"
    | "image"
    | "file"
    | "embed";

  export type RichText = {
    text: string;
    bold?: boolean;
    italic?: boolean;
    underline?: boolean;
    code?: boolean;
    link?: string;
  };

  export interface NoteBlockDto {
    id: string;
    pageId: string;
    type: NoteBlockType;
    order: number;
    parentBlockId?: string | null;
    props: Record<string, unknown>;
  }

  export interface CreateNoteBlockRequestDto {
    type: NoteBlockType;
    props: Record<string, unknown>;
    order?: number;
    parentBlockId?: string | null;
  }

  export interface UpdateNoteBlockRequestDto {
    type?: NoteBlockType;
    props?: Record<string, unknown>;
    order?: number;
    parentBlockId?: string | null;
  }

  export interface ReorderBlocksRequestDto {
    pageId: string;
    moves: { blockId: string; newOrder: number; newParentBlockId?: string | null }[];
  }

  export interface NoteSearchResponseDto {
    pages: { pageId: string; title: string; icon?: string | null; updatedAt?: string }[];
    blocks: { pageId: string; blockId: string; snippet: string }[];
  }

  export interface CreateNoteLinkRequestDto {
    fromPageId: string;
    toPageId: string;
  }

  export interface NoteTemplateDto {
    id: string;
    name: string;
    pageSkeleton: Record<string, unknown>;
    createdAt?: string;
    updatedAt?: string;
  }

  export interface CreateNoteTemplateRequestDto {
    name: string;
    pageSkeleton: Record<string, unknown>;
  }

  export interface CreatePageFromTemplateRequestDto {
    parentId?: string | null;
  }

  export interface NotePageRevisionDto {
    id: string;
    pageId: string;
    createdAt?: string;
  }
}
