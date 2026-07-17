import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { AdminCvAgentPageComponent } from "./admin-cv-agent-page.component";

describe("AdminCvAgentPageComponent", () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminCvAgentPageComponent],
      providers: [provideRouter([])]
    }).compileComponents();
  });

  it("creates the private CV agent page", () => {
    const fixture = TestBed.createComponent(AdminCvAgentPageComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it("uses the private local agent host during local development", () => {
    const fixture = TestBed.createComponent(AdminCvAgentPageComponent);
    expect(fixture.componentInstance.agentUrl).toContain("cv-agent.");
  });
});
