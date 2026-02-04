import { CommonModule } from "@angular/common";
import { Component, computed } from "@angular/core";
import { RouterLink, RouterLinkActive } from "@angular/router";
import { AuthService } from "../auth/auth.service";
import { LayoutService } from "./layout.service";
import { I18nService } from "../utils/i18n.service";

type NavItem = { labelKey: string; path: string; icon?: string; adminOnly?: boolean };
type NavSection = { titleKey: string; items: NavItem[] };

@Component({
  selector: "sidebar",
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  templateUrl: "./sidebar.component.html",
  styleUrls: ["./sidebar.component.css"]
})
export class SidebarComponent {
  sidebarOpen = this.layout.sidebarOpen;
  isAdmin = computed(() => this.auth.hasAdminRole());
  isMobile = typeof window !== "undefined" && window.matchMedia("(max-width: 900px)").matches;

  homeItem: NavItem = { labelKey: "sidebar.home", path: "/accueil", icon: "home" };

  sections: NavSection[] = [
    {
      titleKey: "sidebar.section.cloud",
      items: [
        { labelKey: "sidebar.item.drive", path: "/drive", icon: "folder" },
        { labelKey: "sidebar.item.photos", path: "/photos", icon: "image" },
        { labelKey: "sidebar.item.albums", path: "/albums", icon: "photo_library" },
        { labelKey: "sidebar.item.shares", path: "/shares", icon: "link" }
      ]
    },
    {
      titleKey: "sidebar.section.productivity",
      items: [
        { labelKey: "sidebar.item.calendar", path: "/calendar", icon: "calendar_month" },
        { labelKey: "sidebar.item.notes", path: "/notes", icon: "sticky_note_2" },
        { labelKey: "sidebar.item.mail", path: "/mail", icon: "mail" }
      ]
    },
    {
      titleKey: "sidebar.section.profile",
      items: [{ labelKey: "sidebar.item.cv", path: "/cv", icon: "person" }]
    },
    {
      titleKey: "sidebar.section.admin",
      items: [{ labelKey: "sidebar.item.admin", path: "/admin", icon: "security", adminOnly: true }]
    }
  ];

  constructor(private auth: AuthService, private layout: LayoutService, public i18n: I18nService) {}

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
