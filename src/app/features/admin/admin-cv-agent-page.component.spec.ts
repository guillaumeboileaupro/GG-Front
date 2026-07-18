import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { of } from "rxjs";
import { AdminCvAgentPageComponent } from "./admin-cv-agent-page.component";
import { CvAgentService } from "./cv-agent.service";

describe("AdminCvAgentPageComponent", () => {
  const cvAgent = {
    list: jasmine.createSpy("list").and.returnValue(of([])),
    generate: jasmine.createSpy("generate"),
    update: jasmine.createSpy("update"),
    remove: jasmine.createSpy("remove")
  };

  beforeEach(async () => {
    cvAgent.list.calls.reset();
    cvAgent.list.and.returnValue(of([]));

    await TestBed.configureTestingModule({
      imports: [AdminCvAgentPageComponent],
      providers: [provideRouter([]), { provide: CvAgentService, useValue: cvAgent }]
    }).compileComponents();
  });

  it("creates the integrated CV agent page", () => {
    const fixture = TestBed.createComponent(AdminCvAgentPageComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance).toBeTruthy();
    expect(cvAgent.list).toHaveBeenCalled();
  });

  it("does not submit an incomplete offer", () => {
    const fixture = TestBed.createComponent(AdminCvAgentPageComponent);
    fixture.detectChanges();

    fixture.componentInstance.generate();

    expect(cvAgent.generate).not.toHaveBeenCalled();
  });
});
