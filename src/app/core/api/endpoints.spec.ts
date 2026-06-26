/// <reference types="jasmine" />
import { endpoints } from "./endpoints";

describe("endpoints", () => {
  it("builds parameterized drive, share and storage paths", () => {
    expect(endpoints.drive.fileDownload("file-1")).toBe("/drive/files/file-1/download");
    expect(endpoints.drive.fileVolume("file-1")).toBe("/drive/files/file-1/volume");
    expect(endpoints.shares.publicShare("token-1")).toBe("/s/token-1");
    expect(endpoints.storage.ensureTarget).toBe("/storage/ensure-target");
  });

  it("builds nested mail and photo routes", () => {
    expect(endpoints.mail.unifiedAttachment("msg-1", "att-1")).toBe("/mail/unified/attachments/msg-1/att-1");
    expect(endpoints.mail.attachment("msg-1", "att-1")).toBe("/mail/gmail/attachments/msg-1/att-1");
    expect(endpoints.photos.rawApplyPreset("photo-1", "preset-1")).toBe("/photos/photo-1/raw/apply-preset/preset-1");
    expect(endpoints.photos.thumbnail("photo-1")).toBe("/photos/photo-1/thumbnail");
  });

  it("builds admin, notes and monitoring routes", () => {
    expect(endpoints.admin.userReset("user-1")).toBe("/admin/users/user-1/reset-password");
    expect(endpoints.admin.aclRule("rule-1")).toBe("/admin/acl/rule-1");
    expect(endpoints.notes.revisionRestore("note-1", "rev-1")).toBe("/notes/note-1/revisions/rev-1/restore");
    expect(endpoints.monitoring.port("api")).toBe("/monitoring/ports/api");
  });

  it("keeps root paths stable for core modules", () => {
    expect(endpoints.auth.login).toBe("/auth/login");
    expect(endpoints.files.zipInspect).toBe("/files/zip/inspect");
    expect(endpoints.mail.accountsImapSmtpTest).toBe("/mail/accounts/imap-smtp/test");
    expect(endpoints.weather.root).toBe("/weather");
  });
});
