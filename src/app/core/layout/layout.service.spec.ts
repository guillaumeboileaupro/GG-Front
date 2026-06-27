/// <reference types="jasmine" />
import { TestBed } from "@angular/core/testing";
import { LayoutService } from "./layout.service";

describe("LayoutService", () => {
  it("toggles and controls the sidebar signal", () => {
    TestBed.configureTestingModule({
      providers: [LayoutService]
    });

    const service = TestBed.inject(LayoutService);

    expect(service.sidebarOpen()).toBeTrue();
    service.toggleSidebar();
    expect(service.sidebarOpen()).toBeFalse();
    service.openSidebar();
    expect(service.sidebarOpen()).toBeTrue();
    service.closeSidebar();
    expect(service.sidebarOpen()).toBeFalse();
  });
});
