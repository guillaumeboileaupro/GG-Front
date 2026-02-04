export type ThemeMode = "light" | "dark" | "system";

export type DateFormat = "dd/mm/yyyy" | "mm/dd/yyyy" | "yyyy-mm-dd";

export interface SettingsState {
  theme: ThemeMode;
  reducedMotion: boolean;
  denseMode: boolean;
  notifications: {
    email: boolean;
    system: boolean;
    calendar: boolean;
    shares: boolean;
  };
  privacy: {
    isPrivate: boolean;
    allowLinkShare: boolean;
    allowIndexing: boolean;
  };
  advanced: {
    language: string;
    timezone: string;
    dateFormat: DateFormat;
  };
}

export interface ProfileState {
  displayName: string;
  firstName: string;
  lastName: string;
  username: string;
  bio: string;
  avatarUrl: string;
}

export interface SessionInfo {
  id: string;
  device: string;
  lastSeen: string;
}
