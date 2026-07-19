import { CommonModule } from "@angular/common";
import { Component, computed } from "@angular/core";
import { RouterLink, RouterLinkActive } from "@angular/router";
import { AuthService } from "../auth/auth.service";
import { LayoutService } from "./layout.service";
import { I18nPipe } from "../utils/i18n.pipe";

type NavItem = { labelKey: string; path: string; icon?: string; adminOnly?: boolean };
type NavSection = { titleKey: string; items: NavItem[] };

@Component({
  selector: "sidebar",
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, I18nPipe],
  templateUrl: "./sidebar.component.html",
  styleUrls: ["./sidebar.component.css"]
})
export class SidebarComponent {
  sidebarOpen = this.layout.sidebarOpen;
  isAdmin = computed(() => this.auth.hasAdminRole());
  isMobile = typeof window !== "undefined" && window.matchMedia("(max-width: 900px)").matches;

  homeItem: NavItem = { labelKey: "nav.dashboard", path: "/accueil", icon: "home" };

  sections: NavSection[] = [
    {
      titleKey: "nav.section.cloud",
      items: [
        { labelKey: "nav.drive", path: "/drive", icon: "folder" },
        { labelKey: "nav.photos", path: "/photos", icon: "image" },
        { labelKey: "nav.albums", path: "/albums", icon: "photo_library" }
      ]
    },
    {
      titleKey: "nav.section.productivity",
      items: [
        { labelKey: "nav.calendar", path: "/calendar", icon: "calendar_month" },
        { labelKey: "nav.notes", path: "/notes", icon: "sticky_note_2" },
        { labelKey: "nav.contact", path: "/contact", icon: "call" },
        { labelKey: "nav.mail", path: "/mail", icon: "mail" }
      ]
    },
    {
      titleKey: "nav.section.profile",
      items: [{ labelKey: "nav.cv", path: "/cv", icon: "person" }]
    },
    {
      titleKey: "nav.section.admin",
      items: [
        { labelKey: "nav.admin", path: "/admin", icon: "security", adminOnly: true },
        { labelKey: "nav.cvAgent", path: "/admin/cv-agent", icon: "description", adminOnly: true }
      ]
    }
  ];

  constructor(private auth: AuthService, private layout: LayoutService) {}

  closeSidebar() {
    if (this.isMobile) {
      this.layout.closeSidebar();
    }
  }

  shouldShow(item: NavItem) {
    if (!item.adminOnly) return true;
    return this.isAdmin();
  }
}
