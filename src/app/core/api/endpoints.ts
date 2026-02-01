export const endpoints = {
  auth: {
    login: "/auth/login",
    register: "/auth/register",
    refresh: "/auth/refresh",
    me: "/auth/me",
    googleStart: "/auth/google/start",
    forgotRequest: "/auth/forgot/request",
    forgotConfirm: "/auth/forgot/confirm"
  },
  drive: {
    folders: "/drive/folders",
    files: "/drive/files",
    fileDownload: (id: string) => `/drive/files/${id}/download`,
    fileRestore: (id: string) => `/drive/files/${id}/restore`,
    file: (id: string) => `/drive/files/${id}`
  },
  photos: {
    timeline: "/photos/timeline",
    upload: "/photos/upload",
    photo: (id: string) => `/photos/${id}`,
    download: (id: string) => `/photos/${id}/download`,
    file: (id: string) => `/photos/${id}/file`,
    thumbnail: (id: string) => `/photos/${id}/thumbnail`,
    rawSettings: (id: string) => `/photos/${id}/raw/settings`,
    rawRender: (id: string) => `/photos/${id}/raw/render`,
    rawExport: (id: string) => `/photos/${id}/raw/export`,
    rawApplyPreset: (id: string, presetId: string) => `/photos/${id}/raw/apply-preset/${presetId}`
  },
  albums: {
    root: "/albums",
    album: (id: string) => `/albums/${id}`,
    items: (id: string) => `/albums/${id}/items`
  },
  shares: {
    root: "/shares",
    share: (id: string) => `/shares/${id}`,
    publicShare: (token: string) => `/public/shares/${token}`
  },
  welcome: {
    summary: "/welcome/summary",
    locations: "/welcome/locations",
    location: (id: string) => `/welcome/locations/${id}`,
    geocode: "/welcome/geocode",
    weather: "/welcome/weather"
  },
  calendar: {
    root: "/calendar/events",
    event: (id: string) => `/calendar/events/${id}`,
    notes: "/calendar/notes",
    note: (id: string) => `/calendar/notes/${id}`,
    birthdays: "/calendar/birthdays",
    birthday: (id: string) => `/calendar/birthdays/${id}`,
    search: "/calendar/search"
  },
  mail: {
    googleAuth: "/mail/google",
    csrf: "/mail/csrf",
    labels: "/mail/gmail/labels",
    labelsCreate: "/mail/gmail/labels",
    messages: "/mail/gmail/messages",
    thread: (id: string) => `/mail/gmail/thread/${id}`,
    send: "/mail/gmail/send",
    reply: "/mail/gmail/reply",
    forward: "/mail/gmail/forward",
    modify: "/mail/gmail/modify",
    drafts: "/mail/gmail/drafts",
    draft: (id: string) => `/mail/gmail/drafts/${id}`,
    draftSend: (id: string) => `/mail/gmail/drafts/${id}/send`,
    attachment: (messageId: string, attachmentId: string) =>
      `/mail/gmail/attachments/${messageId}/${attachmentId}`,
    upload: "/mail/upload"
  },
  cv: {
    root: "/cv",
    item: (id: string) => `/cv/${id}`,
    publicItem: (id: string) => `/public/cv/${id}`
  },
  admin: {
    users: "/admin/users",
    groups: "/admin/groups",
    acl: "/admin/acl"
  },
  raw: {
    presets: "/raw/presets",
    preset: (id: string) => `/raw/presets/${id}`
  },
  notes: {
    root: "/notes",
    note: (id: string) => `/notes/${id}`,
    restore: (id: string) => `/notes/${id}/restore`,
    hard: (id: string) => `/notes/${id}/hard`,
    folders: "/notes/folders",
    folder: (id: string) => `/notes/folders/${id}`,
    tags: "/notes/tags",
    revisions: (id: string) => `/notes/${id}/revisions`,
    revisionRestore: (id: string, revId: string) => `/notes/${id}/revisions/${revId}/restore`,
    share: (id: string) => `/notes/${id}/share`,
    shareDelete: (id: string) => `/notes/share/${id}`,
    publicNote: (token: string) => `/public/notes/${token}`
  }
};
