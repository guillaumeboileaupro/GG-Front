declare module "personal-cloud-shared" {
  export interface LoginRequestDto {
    email: string;
    password: string;
  }

  export interface RefreshRequestDto {
    refreshToken: string;
  }

  export interface AuthTokenDto {
    accessToken: string;
    refreshToken: string;
    expiresIn?: number;
  }

  export interface MeDto {
    id: string;
    email: string;
    displayName?: string;
    roles?: string[];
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
    title?: string;
    description?: string;
    thumbnailUrl?: string;
    createdAt?: string;
    takenAt?: string;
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
    | { type: string; [key: string]: any };

  export interface CalendarEventDto {
    id: string;
    title: string;
    startsAt?: string;
    endsAt?: string;
  }

  export interface UpdateCalendarEventRequestDto {
    title?: string;
    startsAt?: string;
    endsAt?: string;
  }

  export interface MailMessageDto {
    id: string;
    subject?: string;
    from?: string;
    to?: string;
    body?: string;
    receivedAt?: string;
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
}
