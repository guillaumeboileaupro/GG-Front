import { Router } from "@angular/router";
import { BehaviorSubject, Subject } from "rxjs";
import { AuthService } from "../auth/auth.service";
import { LayoutService } from "./layout.service";
import { GlobalAudioPlayerService } from "../media/global-audio-player.service";
import { I18nService } from "../utils/i18n.service";
import { SettingsService } from "../../features/settings/services/settings.service";
import { UserProfileService } from "../../features/settings/services/user-profile.service";
import { ProfileState, SettingsState } from "../../features/settings/settings.model";
import { TopbarComponent } from "./topbar.component";

type AudioState = {
  src: string;
  title: string;
  playing: boolean;
  currentTime: number;
  duration: number;
  muted: boolean;
  volume: number;
  hasTrack: boolean;
};

describe("TopbarComponent", () => {
  let component: TopbarComponent;
  let auth: jasmine.SpyObj<AuthService> & { user: jasmine.Spy };
  let router: jasmine.SpyObj<Router>;
  let layout: jasmine.SpyObj<LayoutService>;
  let globalAudio: jasmine.SpyObj<GlobalAudioPlayerService>;
  let audioState$: BehaviorSubject<AudioState>;
  let settings$: Subject<SettingsState>;
  let profile$: BehaviorSubject<ProfileState>;
  let i18n: jasmine.SpyObj<I18nService>;
  let setIntervalSpy: jasmine.Spy;
  let clearIntervalSpy: jasmine.Spy;

  const settingsState: SettingsState = {
    theme: "dark",
    reducedMotion: false,
    denseMode: false,
    notifications: { email: true, system: true, calendar: true, shares: true },
    privacy: { isPrivate: true, allowLinkShare: true, allowIndexing: false },
    advanced: { language: "fr", timezone: "local", dateFormat: "dd/mm/yyyy" }
  };

  const createComponent = () => {
    component = new TopbarComponent(
      auth,
      router,
      layout,
      globalAudio,
      { state$: settings$.asObservable() } as SettingsService,
      { profile$: profile$.asObservable() } as UserProfileService,
      i18n
    );
    return component;
  };

  beforeEach(() => {
    localStorage.removeItem("pc_topbar_secondary_timezone");
    settings$ = new Subject<SettingsState>();
    profile$ = new BehaviorSubject<ProfileState>({
      displayName: "",
      firstName: "",
      lastName: "",
      username: "",
      bio: "",
      avatarUrl: ""
    });
    auth = jasmine.createSpyObj<AuthService>("AuthService", ["logout"]) as jasmine.SpyObj<AuthService> & { user: jasmine.Spy };
    (auth as unknown as { user: jasmine.Spy }).user = jasmine.createSpy("user").and.returnValue({
      firstName: "Ada",
      lastName: "Lovelace",
      username: "ada",
      roles: ["user"]
    });
    router = jasmine.createSpyObj<Router>("Router", ["navigate", "navigateByUrl"]);
    layout = jasmine.createSpyObj<LayoutService>("LayoutService", ["toggleSidebar"]);
    globalAudio = jasmine.createSpyObj<GlobalAudioPlayerService>("GlobalAudioPlayerService", [
      "togglePlayback",
      "seek",
      "setVolume",
      "toggleMute",
      "clear"
    ]);
    audioState$ = new BehaviorSubject<AudioState>({
      src: "",
      title: "",
      playing: false,
      currentTime: 0,
      duration: 0,
      muted: false,
      volume: 1,
      hasTrack: false
    });
    Object.defineProperty(globalAudio, "state$", {
      configurable: true,
      value: audioState$.asObservable()
    });
    i18n = jasmine.createSpyObj<I18nService>("I18nService", ["t"]);
    i18n.t.and.callFake((key: string) => key);
    setIntervalSpy = spyOn(window, "setInterval").and.returnValue(123 as never);
    clearIntervalSpy = spyOn(window, "clearInterval").and.stub();
  });

  afterEach(() => {
    component?.ngOnDestroy();
    localStorage.removeItem("pc_topbar_secondary_timezone");
  });

  it("initializes time, audio state and profile avatar subscriptions", () => {
    audioState$.next({
      src: "blob:track",
      title: "Track",
      playing: true,
      currentTime: 12,
      duration: 65,
      muted: true,
      volume: 0.4,
      hasTrack: true
    });
    localStorage.setItem("pc_topbar_secondary_timezone", "UTC");
    createComponent();

    component.ngOnInit();
    profile$.next({ displayName: "", firstName: "", lastName: "", username: "", bio: "", avatarUrl: " https://cdn/avatar.png " });
    settings$.next(settingsState);

    expect(component.secondaryTimeZone).toBe("UTC");
    expect(component.secondaryZoneLabel).toBe("UTC");
    expect(component.timeLabel).toBeTruthy();
    expect(component.audioTitle).toBe("Track");
    expect(component.audioHasTrack).toBeTrue();
    expect(component.audioPlaying).toBeTrue();
    expect(component.audioMuted).toBeTrue();
    expect(component.audioVolume).toBe(0.4);
    expect(component.audioTime).toBe(12);
    expect(component.audioDuration).toBe(65);
    expect(component.profileAvatarUrl).toBe("https://cdn/avatar.png");
    expect(setIntervalSpy).toHaveBeenCalled();
  });

  it("cleans up interval and subscriptions on destroy", () => {
    createComponent();
    component.ngOnInit();

    component.ngOnDestroy();
    settings$.next(settingsState);

    expect(clearIntervalSpy).toHaveBeenCalledWith(123 as never);
  });

  it("delegates audio controls and formats durations", () => {
    createComponent();

    component.toggleAudioPlayback();
    component.seekAudio("42");
    component.seekAudio("bad");
    component.setAudioVolume("0.5");
    component.setAudioVolume("bad");
    component.toggleAudioMute();
    component.clearAudio();

    expect(globalAudio.togglePlayback).toHaveBeenCalled();
    expect(globalAudio.seek).toHaveBeenCalledWith(42);
    expect(globalAudio.seek).toHaveBeenCalledWith(0);
    expect(globalAudio.setVolume).toHaveBeenCalledWith(0.5);
    expect(globalAudio.setVolume).toHaveBeenCalledWith(0);
    expect(globalAudio.toggleMute).toHaveBeenCalled();
    expect(globalAudio.clear).toHaveBeenCalled();
    expect(component.formatDuration(65)).toBe("01:05");
    expect(component.formatDuration(Number.NaN)).toBe("00:00");
    expect(component.formatDuration(0)).toBe("00:00");
  });

  it("handles navigation, menus and search", () => {
    createComponent();
    component.searchTerm = " report ";

    component.toggleSidebar();
    component.goHome();
    component.submitSearch();
    component.toggleMenu();
    component.toggleTimeMenu();
    component.toggleTimeMenu();
    component.goUser();
    component.toggleMenu();
    component.goSettings();
    component.logout();

    expect(layout.toggleSidebar).toHaveBeenCalled();
    expect(router.navigateByUrl).toHaveBeenCalledWith("/accueil");
    expect(router.navigate).toHaveBeenCalledWith(["/drive"], { queryParams: { search: "report" } });
    expect(router.navigateByUrl).toHaveBeenCalledWith("/user");
    expect(router.navigateByUrl).toHaveBeenCalledWith("/settings");
    expect(auth.logout).toHaveBeenCalled();
    expect(router.navigateByUrl).toHaveBeenCalledWith("/login");
    expect(component.menuOpen).toBeFalse();
    expect(component.timeMenuOpen).toBeFalse();
  });

  it("normalizes empty searches and secondary timezone persistence", () => {
    createComponent();
    component.searchTerm = "  ";

    component.submitSearch();
    component.setSecondaryZone("Asia/Tokyo");
    component.setSecondaryZone("");

    expect(router.navigate).toHaveBeenCalledWith(["/drive"], { queryParams: { search: null } });
    expect(localStorage.getItem("pc_topbar_secondary_timezone")).toBeNull();
    expect(component.secondaryTimeZone).toBe("");
    expect(component.secondaryTimeLabel).toBe("");
    expect(component.secondaryZoneLabel).toBe("");
  });

  it("builds user labels, initials, avatar and role labels", () => {
    createComponent();
    component.profileAvatarUrl = "https://cdn/profile.png";

    expect(component.userLabel({ firstName: "Grace", lastName: "Hopper" })).toBe("Grace Hopper");
    expect(component.userLabel(null as never)).toBe("user.missingFirstName");
    expect(component.userInitial({ username: "linus" })).toBe("L");
    expect(component.userAvatarUrl({ avatarUrl: " https://cdn/direct.png " } as never)).toBe("https://cdn/direct.png");
    expect(component.userAvatarUrl({ username: "fallback" })).toBe("https://cdn/profile.png");
    expect(component.userRoleLabel({ roles: ["Admin"] })).toBe("roles.admin");
    expect(component.userRoleLabel({ role: "super-admin" })).toBe("roles.admin");
    expect(component.userRoleLabel({ roles: ["editor", "viewer"] })).toBe("editor, viewer");
    expect(component.userRoleLabel({ role: "user" })).toBe("roles.user");
    expect(component.userRoleLabel({})).toBe("roles.user");
  });

  it("exposes timezone options with localized empty label", () => {
    createComponent();

    expect(component.timezoneOptions[0]).toEqual({ id: "", label: "topbar.timezone.none" });
    expect(component.timezoneOptions.some((option) => option.id === "Europe/Paris")).toBeTrue();
  });
});
