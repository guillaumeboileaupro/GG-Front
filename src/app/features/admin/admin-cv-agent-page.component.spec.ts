import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { of } from "rxjs";
import { I18nService } from "../../core/utils/i18n.service";
import { AdminCvAgentPageComponent } from "./admin-cv-agent-page.component";
import { CvAgentService } from "./cv-agent.service";

describe("AdminCvAgentPageComponent", () => {
  const emptySession = { messages: [], pendingPublicProfileSummary: "", pendingPublicProfile: null };
  const cvAgent = {
    list: jasmine.createSpy("list").and.returnValue(of([])),
    session: jasmine.createSpy("session").and.returnValue(of(emptySession)),
    chat: jasmine.createSpy("chat"),
    clearSession: jasmine.createSpy("clearSession"),
    generate: jasmine.createSpy("generate"),
    proposePublicProfile: jasmine.createSpy("proposePublicProfile"),
    applyPublicProfile: jasmine.createSpy("applyPublicProfile"),
    downloadCv: jasmine.createSpy("downloadCv"),
    downloadLetter: jasmine.createSpy("downloadLetter"),
    update: jasmine.createSpy("update"),
    remove: jasmine.createSpy("remove")
  };
  const i18n = {
    getLocale: jasmine.createSpy("getLocale").and.returnValue("fr"),
    t: jasmine.createSpy("t").and.callFake((key: string) => key)
  };

  beforeEach(async () => {
    cvAgent.list.calls.reset();
    cvAgent.session.calls.reset();
    cvAgent.generate.calls.reset();
    cvAgent.list.and.returnValue(of([]));
    cvAgent.session.and.returnValue(of(emptySession));

    await TestBed.configureTestingModule({
      imports: [AdminCvAgentPageComponent],
      providers: [
        provideRouter([]),
        { provide: CvAgentService, useValue: cvAgent },
        { provide: I18nService, useValue: i18n }
      ]
    }).compileComponents();
  });

  it("creates the integrated CV agent page", () => {
    const fixture = TestBed.createComponent(AdminCvAgentPageComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance).toBeTruthy();
    expect(cvAgent.list).toHaveBeenCalled();
    expect(cvAgent.session).toHaveBeenCalled();
  });

  it("does not submit an incomplete offer", () => {
    const fixture = TestBed.createComponent(AdminCvAgentPageComponent);
    fixture.detectChanges();

    fixture.componentInstance.generate();

    expect(cvAgent.generate).not.toHaveBeenCalled();
  });
});
