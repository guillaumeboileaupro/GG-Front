/// <reference types="jasmine" />
import { of, throwError } from "rxjs";
import { SharePanelComponent } from "./share-panel.component";
import { ApiService } from "../../core/api/api.service";
import { I18nService } from "../../core/utils/i18n.service";

describe("SharePanelComponent", () => {
  let api: jasmine.SpyObj<ApiService>;
  let i18n: jasmine.SpyObj<I18nService>;

  const createComponent = () => new SharePanelComponent(api, i18n);

  beforeEach(() => {
    jasmine.clock().install();
    jasmine.clock().mockDate(new Date("2026-06-28T10:00:00.000Z"));
    api = jasmine.createSpyObj<ApiService>("ApiService", [
      "ensureShare",
      "updateShare",
      "revokeShare",
      "reactivateShare"
    ]);
    i18n = jasmine.createSpyObj<I18nService>("I18nService", ["t"]);
    i18n.t.and.callFake((key: string) => key);
  });

  afterEach(() => {
    jasmine.clock().uninstall();
  });

  it("loads a share on open and resets state on close", () => {
    api.ensureShare.and.returnValue(
      of({
        id: "s1",
        token: "abc",
        expiresAt: null,
        revokedAt: null
      } as unknown as NonNullable<ReturnType<typeof createComponent>["share"]>)
    );
    const component = createComponent();

    component.open = true;
    component.targetType = "file";
    component.targetId = "f1";
    component.ngOnChanges({ open: { currentValue: true } } as never);

    expect(api.ensureShare).toHaveBeenCalledWith({ targetType: "file", targetId: "f1" });
    expect(component.share?.id).toBe("s1");
    expect(component.loading).toBeFalse();
    expect(component.expirationMode).toBe("never");
    expect(component.customDate).toBe("");

    component.open = false;
    component.ngOnChanges({ open: { currentValue: false } } as never);
    expect(component.share).toBeNull();
    expect(component.error).toBeNull();
    expect(component.loading).toBeFalse();
  });

  it("maps share loading failures", () => {
    api.ensureShare.and.returnValue(throwError(() => new Error("boom")) as never);
    const component = createComponent();

    component.open = true;
    component.targetType = "folder";
    component.targetId = "d1";
    component.ngOnChanges({ open: { currentValue: true } } as never);

    expect(component.loading).toBeFalse();
    expect(component.error).toBe("errors.share.createFailed");
  });

  it("reloads shares when target inputs change while the panel stays open", () => {
    api.ensureShare.and.returnValue(
      of({
        id: "s2",
        token: "def",
        expiresAt: null,
        revokedAt: null
      } as unknown as NonNullable<ReturnType<typeof createComponent>["share"]>)
    );
    const component = createComponent();
    component.open = true;
    component.targetType = "album";
    component.targetId = "a1";

    component.ngOnChanges({ targetId: { currentValue: "a1" } } as never);
    component.ngOnChanges({ targetType: { currentValue: "album" } } as never);

    expect(api.ensureShare).toHaveBeenCalledTimes(2);
    expect(api.ensureShare.calls.argsFor(0)).toEqual([{ targetType: "album", targetId: "a1" }]);
  });

  it("derives expiration state, url and activity flags from the share", () => {
    const component = createComponent();

    component.share = { id: "s1", token: "tok", expiresAt: "2026-06-29T10:00:00.000Z", revokedAt: null } as never;
    (component as unknown as { syncExpirationState: () => void }).syncExpirationState();
    expect(component.expirationMode).toBe("1d");
    expect(component.customDate).toBe("2026-06-29");
    expect(component.shareUrl).toContain("/s/tok");
    expect(component.isExpired).toBeFalse();
    expect(component.isInactive).toBeFalse();

    component.share = { id: "s1", token: "tok", expiresAt: "2026-07-05T10:00:00.000Z", revokedAt: null } as never;
    (component as unknown as { syncExpirationState: () => void }).syncExpirationState();
    expect(component.expirationMode).toBe("7d");

    component.share = { id: "s1", token: "tok", expiresAt: "2026-07-03T10:00:00.000Z", revokedAt: null } as never;
    (component as unknown as { syncExpirationState: () => void }).syncExpirationState();
    expect(component.expirationMode).toBe("custom");

    component.share = { id: "s1", token: "tok", expiresAt: "2026-06-27T10:00:00.000Z", revokedAt: null } as never;
    expect(component.isExpired).toBeTrue();
    expect(component.isInactive).toBeTrue();

    component.share = { id: "s1", token: "tok", expiresAt: null, revokedAt: "2026-06-28T10:00:00.000Z" } as never;
    expect(component.isRevoked).toBeTrue();
    expect(component.isInactive).toBeTrue();
  });

  it("returns translated labels for each share type", () => {
    const component = createComponent();

    expect(component.typeLabel(null)).toBe("common.na");
    expect(component.typeLabel("note")).toBe("share.type.note");
    expect(component.typeLabel("file")).toBe("share.type.file");
    expect(component.typeLabel("folder")).toBe("share.type.folder");
    expect(component.typeLabel("image")).toBe("share.type.image");
    expect(component.typeLabel("calendar")).toBe("share.type.calendar");
    expect(component.typeLabel("album")).toBe("share.type.album");
  });

  it("copies the share link", async () => {
    const component = createComponent();
    component.share = { id: "s1", token: "abc" } as never;
    const writeText = jasmine.createSpy("writeText").and.resolveTo();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText } as unknown as Clipboard
    });

    component.copyLink();
    await Promise.resolve();

    expect(writeText).toHaveBeenCalledWith(component.shareUrl);
  });

  it("ignores no-op actions when target or share data is missing", () => {
    const component = createComponent();
    const writeText = jasmine.createSpy("writeText").and.resolveTo();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText } as unknown as Clipboard
    });

    (component as unknown as { loadShare: () => void }).loadShare();
    component.copyLink();
    component.setExpirationMode("never");
    component.setExpirationMode("custom");
    component.onCustomDateChange("");
    component.onCustomDateChange("2026-07-01");
    (component as unknown as { updateExpiration: (value: string | null) => void }).updateExpiration(null);
    component.revoke();
    component.reactivate();

    expect(component.shareUrl).toBe("");
    expect(component.isExpired).toBeFalse();
    expect(writeText).not.toHaveBeenCalled();
    expect(api.ensureShare).not.toHaveBeenCalled();
    expect(api.updateShare).not.toHaveBeenCalled();
    expect(api.revokeShare).not.toHaveBeenCalled();
    expect(api.reactivateShare).not.toHaveBeenCalled();
  });

  it("updates expiration through presets and custom dates", () => {
    const component = createComponent();
    component.share = { id: "s1", token: "abc", expiresAt: null, revokedAt: null } as never;
    api.updateShare.and.callFake((id: string, payload: { expiresAt?: string | null }) =>
      of({
        ...(component.share as object),
        id,
        expiresAt: payload.expiresAt ?? null,
        revokedAt: null
      } as unknown as NonNullable<ReturnType<typeof createComponent>["share"]>)
    );

    component.setExpirationMode("never");
    expect(api.updateShare.calls.mostRecent().args).toEqual(["s1", { expiresAt: null }]);
    expect(component.expirationMode).toBe("never");

    component.setExpirationMode("1d");
    expect(api.updateShare.calls.mostRecent().args[0]).toBe("s1");
    expect(String(api.updateShare.calls.mostRecent().args[1].expiresAt)).toContain("2026-06-29");
    expect(component.expirationMode).toBe("1d");

    component.setExpirationMode("7d");
    expect(String(api.updateShare.calls.mostRecent().args[1].expiresAt)).toContain("2026-07-05");
    expect(component.expirationMode).toBe("7d");

    component.customDate = "2026-07-10";
    component.setExpirationMode("custom");
    expect(api.updateShare.calls.mostRecent().args).toEqual(["s1", { expiresAt: "2026-07-10" }]);

    component.onCustomDateChange("2026-07-11");
    expect(api.updateShare.calls.mostRecent().args).toEqual(["s1", { expiresAt: "2026-07-11" }]);
  });

  it("maps expiration update failures", () => {
    const component = createComponent();
    component.share = { id: "s1", token: "abc", expiresAt: null, revokedAt: null } as never;
    api.updateShare.and.returnValue(throwError(() => new Error("boom")) as never);

    component.setExpirationMode("never");

    expect(component.updating).toBeFalse();
    expect(component.error).toBe("errors.share.updateFailed");
  });

  it("revokes and reactivates shares with error handling", () => {
    const component = createComponent();
    component.share = { id: "s1", token: "abc", expiresAt: null, revokedAt: null } as never;
    api.revokeShare.and.returnValue(of({}) as never);
    api.reactivateShare.and.returnValue(
      of({
        id: "s1",
        token: "abc",
        expiresAt: "2026-07-01T10:00:00.000Z",
        revokedAt: null
      } as unknown as NonNullable<ReturnType<typeof createComponent>["share"]>)
    );

    component.revoke();
    expect(component.updating).toBeFalse();
    expect((component.share as { revokedAt?: string | null } | null)?.revokedAt).toContain("2026-06-28");

    component.reactivate();
    expect(component.updating).toBeFalse();
    expect((component.share as { revokedAt?: string | null } | null)?.revokedAt).toBeNull();
    expect(component.expirationMode).toBe("custom");

    api.revokeShare.and.returnValue(throwError(() => new Error("boom")) as never);
    component.revoke();
    expect(component.error).toBe("errors.share.revokeFailed");

    api.reactivateShare.and.returnValue(throwError(() => new Error("boom")) as never);
    component.reactivate();
    expect(component.error).toBe("errors.share.reactivateFailed");
  });

  it("emits close events", () => {
    const component = createComponent();
    const emitSpy = spyOn(component.close, "emit");

    component.onClose();

    expect(emitSpy).toHaveBeenCalled();
  });
});
