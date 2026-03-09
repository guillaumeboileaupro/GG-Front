export const endpoints = {
  auth: {
    login: "/auth/login",
    register: "/auth/register",
    refresh: "/auth/refresh",
    logout: "/auth/logout",
    me: "/auth/me",
    googleStart: "/auth/google/start",
    googleStatus: "/auth/google/status",
    googleDisconnect: "/auth/google/disconnect",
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
  files: {
    upload: "/files/upload",
    list: "/files",
    download: "/files/download",
    zipInspect: "/files/zip/inspect",
    zipExtract: "/files/zip/extract",
    folders: "/folders",
    move: "/files/move",
    delete: "/files"
  },
  photos: {
    timeline: "/photos/timeline",
    upload: "/photos/upload",
    scan: "/photos/scan",
    aiSearch: "/photos/ai/search",
    aiAnalyze: (id: string) => `/photos/${id}/ai/analyze`,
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
  contacts: {
    root: "/contacts",
    item: (id: string) => `/contacts/${id}`,
    googleStart: "/contacts/google/start",
    googleCallback: "/contacts/google/callback",
    googleStatus: "/contacts/google/status",
    googleSync: "/contacts/google/sync",
    googleDisconnect: "/contacts/google/disconnect"
  },
  cv: {
    root: "/cv",
    me: "/cv/me",
    item: (id: string) => `/cv/${id}`,
    publicBySlug: (slug: string) => `/cv/${slug}`,
    publicItem: (id: string) => `/cv/${id}`,
    publicLatest: "/cv/latest",
    publicProfileJson: "/cv/profile-json",
    importOrcid: "/cv/import/orcid",
    importLinkedin: "/cv/import/linkedin",
    importResearchGate: "/cv/import/researchgate",
    linkedinStart: "/cv/linkedin/start",
    helperProfile: "/cv/helper/profile",
    helperProfileValidate: "/cv/helper/profile/validate",
    helperParseLinkedinZip: "/cv/helper/parse-linkedin-zip",
    refresh: "/cv/refresh",
    github: "/cv/github",
    hal: "/cv/hal",
    thesis: "/cv/thesis"
  },
  public: {
    contact: "/public/contact",
    orcidWorks: "/public/orcid/works",
    orcidProfile: "/public/orcid/profile"
  },
  admin: {
    users: "/admin/users",
    groups: "/admin/groups",
    acl: "/admin/acl",
    stats: "/admin/stats",
    storageRedundancyStatus: "/admin/storage-redundancy/status",
    storageRedundancyRuns: "/admin/storage-redundancy/runs",
    storageRedundancySync: "/admin/storage-redundancy/sync",
    storageRedundancyVerify: "/admin/storage-redundancy/verify",
    storageRedundancyRepair: "/admin/storage-redundancy/repair",
    makeLogs: "/admin/make-logs",
    makeLogsExport: "/admin/make-logs/export",
    errorLogs: "/admin/error-logs",
    errorLogsExport: "/admin/error-logs/export",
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
    disks: "/storage/disks",
    tree: "/storage/tree",
    file: "/storage/file",
    download: "/storage/download",
    upload: "/storage/upload",
    folders: "/storage/folders",
    item: "/storage/item",
    move: "/storage/move",
    rename: "/storage/rename",
    ensureTarget: "/storage/ensure-target"
  },
  monitoring: {
    summary: "/monitoring/summary",
    disks: "/monitoring/disks",
    network: "/monitoring/network",
    health: "/monitoring/health",
    processes: "/monitoring/processes",
    filesystems: "/monitoring/filesystems",
    port: (id: string) => `/monitoring/ports/${id}`
  },
  weather: {
    root: "/weather"
  },
  vault: {
    entries: "/vault/entries",
    checks: "/vault/entries/checks",
    entry: (id: string) => `/vault/entries/${id}`,
    secret: (id: string) => `/vault/entries/${id}/secret`,
    syncStatus: "/vault/sync/status",
    syncProvision: "/vault/sync/provision",
    syncPrepare: "/vault/sync/prepare",
    syncRun: "/vault/sync/run",
    syncExportCsv: "/vault/sync/export.csv"
  },
  googleCalendar: {
    list: "/google/calendar/list",
    events: "/google/calendar/events",
    upcoming: "/google/calendar/upcoming"
  },
  googleGmail: {
    messages: "/google/gmail/messages",
    message: (id: string) => `/google/gmail/message/${id}`,
    send: "/google/gmail/send"
  },
  googleDrive: {
    files: "/google/drive/files"
  },
  googlePeople: {
    contacts: "/google/people/contacts"
  }
};
