import { Injectable, signal } from "@angular/core";

@Injectable({ providedIn: "root" })
export class LayoutService {
  private readonly isMobile = typeof window !== "undefined" && window.matchMedia("(max-width: 900px)").matches;
  sidebarOpen = signal(true);

  toggleSidebar() {
    this.sidebarOpen.update((v) => !v);
  }

  openSidebar() {
    this.sidebarOpen.set(true);
  }

  closeSidebar() {
    this.sidebarOpen.set(false);
  }
}
