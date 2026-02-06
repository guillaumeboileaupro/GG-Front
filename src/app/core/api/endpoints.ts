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
    volumes: "/drive/volumes",
    volumesUsage: "/drive/volumes/usage",
    fileDownload: (id: string) => `/drive/files/${id}/download`,
    fileRestore: (id: string) => `/drive/files/${id}/restore`,
    file: (id: string) => `/drive/files/${id}`,
    fileVolume: (id: string) => `/drive/files/${id}/volume`
  },
  photos: {
    timeline: "/photos/timeline",
    upload: "/photos/upload",
    scan: "/photos/scan",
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
    images: (id: string) => `/albums/${id}/images`,
    image: (id: string, imageId: string) => `/albums/${id}/images/${imageId}`
  },
  shares: {
    root: "/shares",
    share: (id: string) => `/shares/${id}`,
    reactivate: (id: string) => `/shares/${id}/reactivate`,
    publicShare: (token: string) => `/s/${token}`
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
    accounts: "/mail/accounts",
    accountsImap: "/mail/accounts/imap",
    accountsImapSmtpTest: "/mail/accounts/imap-smtp/test",
    accountsImapSmtp: "/mail/accounts/imap-smtp",
    accountDefault: (id: string) => `/mail/accounts/${id}/default`,
    accountDelete: (id: string) => `/mail/accounts/${id}`,
    unifiedLabels: "/mail/unified/labels",
    unifiedMessages: "/mail/unified/messages",
    unifiedThread: (id: string) => `/mail/unified/thread/${id}`,
    unifiedAttachment: (messageId: string, attachmentId: string) =>
      `/mail/unified/attachments/${messageId}/${attachmentId}`,
    unifiedSend: "/mail/unified/send",
    unifiedReply: "/mail/unified/reply",
    unifiedForward: "/mail/unified/forward",
    unifiedModify: "/mail/unified/modify",
    unifiedDrafts: "/mail/unified/drafts",
    unifiedDraft: (id: string) => `/mail/unified/drafts/${id}`,
    unifiedDraftSend: (id: string) => `/mail/unified/drafts/${id}/send`,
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
    acl: "/admin/acl",
    stats: "/admin/stats",
    user: (id: string) => `/admin/users/${id}`,
    userReset: (id: string) => `/admin/users/${id}/reset-password`,
    userToggle: (id: string) => `/admin/users/${id}/toggle-active`,
    group: (id: string) => `/admin/groups/${id}`,
    groupMembers: (id: string) => `/admin/groups/${id}/members`,
    aclRule: (id: string) => `/admin/acl/${id}`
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
    // Sharing handled via /shares
  },
  storage: {
    volumes: "/storage/volumes",
    tree: "/storage/tree",
    file: "/storage/file",
    ensureTarget: "/storage/ensure-target"
  },
  monitoring: {
    summary: "/monitoring/summary",
    port: (id: string) => `/monitoring/ports/${id}`
  }
};
