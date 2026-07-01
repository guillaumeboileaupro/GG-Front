/// <reference types="jasmine" />
import { endpoints } from "./endpoints";

describe("endpoints", () => {
  it("builds parameterized drive, share and storage paths", () => {
    expect(endpoints.drive.fileDownload("file-1")).toBe("/drive/files/file-1/download");
    expect(endpoints.drive.fileRestore("file-1")).toBe("/drive/files/file-1/restore");
    expect(endpoints.drive.file("file-1")).toBe("/drive/files/file-1");
    expect(endpoints.drive.fileVolume("file-1")).toBe("/drive/files/file-1/volume");
    expect(endpoints.shares.share("share-1")).toBe("/shares/share-1");
    expect(endpoints.shares.reactivate("share-1")).toBe("/shares/share-1/reactivate");
    expect(endpoints.shares.publicShare("token-1")).toBe("/s/token-1");
    expect(endpoints.storage.ensureTarget).toBe("/storage/ensure-target");
  });

  it("builds nested mail and photo routes", () => {
    expect(endpoints.mail.accountDefault("account-1")).toBe("/mail/accounts/account-1/default");
    expect(endpoints.mail.accountDelete("account-1")).toBe("/mail/accounts/account-1");
    expect(endpoints.mail.unifiedThread("thread-1")).toBe("/mail/unified/thread/thread-1");
    expect(endpoints.mail.unifiedAttachment("msg-1", "att-1")).toBe("/mail/unified/attachments/msg-1/att-1");
    expect(endpoints.mail.unifiedDraft("draft-1")).toBe("/mail/unified/drafts/draft-1");
    expect(endpoints.mail.unifiedDraftSend("draft-1")).toBe("/mail/unified/drafts/draft-1/send");
    expect(endpoints.mail.thread("thread-1")).toBe("/mail/gmail/thread/thread-1");
    expect(endpoints.mail.draft("draft-1")).toBe("/mail/gmail/drafts/draft-1");
    expect(endpoints.mail.draftSend("draft-1")).toBe("/mail/gmail/drafts/draft-1/send");
    expect(endpoints.mail.attachment("msg-1", "att-1")).toBe("/mail/gmail/attachments/msg-1/att-1");
    expect(endpoints.photos.aiAnalyze("photo-1")).toBe("/photos/photo-1/ai/analyze");
    expect(endpoints.photos.photo("photo-1")).toBe("/photos/photo-1");
    expect(endpoints.photos.download("photo-1")).toBe("/photos/photo-1/download");
    expect(endpoints.photos.file("photo-1")).toBe("/photos/photo-1/file");
    expect(endpoints.photos.rawApplyPreset("photo-1", "preset-1")).toBe("/photos/photo-1/raw/apply-preset/preset-1");
    expect(endpoints.photos.thumbnail("photo-1")).toBe("/photos/photo-1/thumbnail");
    expect(endpoints.photos.rawSettings("photo-1")).toBe("/photos/photo-1/raw/settings");
    expect(endpoints.photos.rawRender("photo-1")).toBe("/photos/photo-1/raw/render");
    expect(endpoints.photos.rawExport("photo-1")).toBe("/photos/photo-1/raw/export");
  });

  it("builds admin, notes and monitoring routes", () => {
    expect(endpoints.admin.user("user-1")).toBe("/admin/users/user-1");
    expect(endpoints.admin.userReset("user-1")).toBe("/admin/users/user-1/reset-password");
    expect(endpoints.admin.userToggle("user-1")).toBe("/admin/users/user-1/toggle-active");
    expect(endpoints.admin.group("group-1")).toBe("/admin/groups/group-1");
    expect(endpoints.admin.groupMembers("group-1")).toBe("/admin/groups/group-1/members");
    expect(endpoints.admin.aclRule("rule-1")).toBe("/admin/acl/rule-1");
    expect(endpoints.notes.note("note-1")).toBe("/notes/note-1");
    expect(endpoints.notes.restore("note-1")).toBe("/notes/note-1/restore");
    expect(endpoints.notes.hard("note-1")).toBe("/notes/note-1/hard");
    expect(endpoints.notes.folder("folder-1")).toBe("/notes/folders/folder-1");
    expect(endpoints.notes.revisions("note-1")).toBe("/notes/note-1/revisions");
    expect(endpoints.notes.revisionRestore("note-1", "rev-1")).toBe("/notes/note-1/revisions/rev-1/restore");
    expect(endpoints.monitoring.port("api")).toBe("/monitoring/ports/api");
  });

  it("builds album, calendar, contact, cv, vault and google routes", () => {
    expect(endpoints.albums.album("album-1")).toBe("/albums/album-1");
    expect(endpoints.albums.images("album-1")).toBe("/albums/album-1/images");
    expect(endpoints.albums.image("album-1", "image-1")).toBe("/albums/album-1/images/image-1");
    expect(endpoints.welcome.location("location-1")).toBe("/welcome/locations/location-1");
    expect(endpoints.calendar.event("event-1")).toBe("/calendar/events/event-1");
    expect(endpoints.calendar.note("note-1")).toBe("/calendar/notes/note-1");
    expect(endpoints.calendar.birthday("birthday-1")).toBe("/calendar/birthdays/birthday-1");
    expect(endpoints.contacts.item("contact-1")).toBe("/contacts/contact-1");
    expect(endpoints.cv.item("cv-1")).toBe("/cv/cv-1");
    expect(endpoints.cv.publicBySlug("slug-1")).toBe("/cv/slug-1");
    expect(endpoints.cv.publicItem("cv-1")).toBe("/cv/cv-1");
    expect(endpoints.raw.preset("preset-1")).toBe("/raw/presets/preset-1");
    expect(endpoints.vault.entry("entry-1")).toBe("/vault/entries/entry-1");
    expect(endpoints.vault.secret("entry-1")).toBe("/vault/entries/entry-1/secret");
    expect(endpoints.googleGmail.message("message-1")).toBe("/google/gmail/message/message-1");
  });

  it("keeps root paths stable for core modules", () => {
    expect(endpoints.auth.login).toBe("/auth/login");
    expect(endpoints.files.zipInspect).toBe("/files/zip/inspect");
    expect(endpoints.mail.accountsImapSmtpTest).toBe("/mail/accounts/imap-smtp/test");
    expect(endpoints.weather.root).toBe("/weather");
  });
});
