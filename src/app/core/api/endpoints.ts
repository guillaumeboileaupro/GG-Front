export const endpoints = {
  auth: {
    login: "/auth/login",
    register: "/auth/register",
    refresh: "/auth/refresh",
    me: "/auth/me",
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
  public: {
    notes: "/public/notes"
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
  contact: {
    support: "/contact/support",
    contacts: "/contacts",
    contact: (id: string) => `/contacts/${id}`
  },
  raw: {
    presets: "/raw/presets",
    preset: (id: string) => `/raw/presets/${id}`
  },
  notes: {
    pages: "/notes/pages",
    page: (id: string) => `/notes/pages/${id}`,
    pageRestore: (id: string) => `/notes/pages/${id}/restore`,
    pageHard: (id: string) => `/notes/pages/${id}/hard`,
    pageBlocks: (id: string) => `/notes/pages/${id}/blocks`,
    block: (id: string) => `/notes/blocks/${id}`,
    reorder: "/notes/blocks/reorder",
    backlinks: (id: string) => `/notes/pages/${id}/backlinks`,
    links: "/notes/links",
    search: "/notes/search",
    templates: "/notes/templates",
    pageFromTemplate: (id: string) => `/notes/pages/from-template/${id}`,
    pageRevisions: (id: string) => `/notes/pages/${id}/revisions`,
    pageRevisionRestore: (id: string, revId: string) => `/notes/pages/${id}/revisions/${revId}/restore`,
    pageShare: (id: string) => `/notes/pages/${id}/share`,
    pageShares: (id: string) => `/notes/pages/${id}/shares`
  }
};
