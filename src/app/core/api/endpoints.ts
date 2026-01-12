export const endpoints = {
  auth: {
    login: "/auth/login",
    refresh: "/auth/refresh",
    me: "/auth/me"
  },
  drive: {
    folders: "/drive/folders",
    files: "/drive/files",
    fileDownload: (id: string) => `/drive/files/${id}/download`,
    fileRestore: (id: string) => `/drive/files/${id}/restore`,
    file: (id: string) => `/drive/files/${id}`
  },
  photos: {
    timeline: "/photos/timeline"
  },
  albums: {
    root: "/albums",
    album: (id: string) => `/albums/${id}`
  },
  shares: {
    root: "/shares",
    share: (id: string) => `/shares/${id}`,
    publicShare: (token: string) => `/public/shares/${token}`
  },
  calendar: {
    root: "/calendar/events",
    event: (id: string) => `/calendar/events/${id}`
  },
  mail: {
    root: "/mail/messages",
    message: (id: string) => `/mail/messages/${id}`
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
  }
};
