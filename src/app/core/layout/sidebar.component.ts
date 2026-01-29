import { CommonModule } from "@angular/common";
import { Component, computed } from "@angular/core";
import { RouterLink, RouterLinkActive } from "@angular/router";
import { AuthService } from "../auth/auth.service";
import { LayoutService } from "./layout.service";

type NavItem = { label: string; path: string; icon?: string; adminOnly?: boolean };
type NavSection = { title: string; items: NavItem[] };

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

  homeItem: NavItem = { label: "Accueil", path: "/accueil", icon: "home" };

  sections: NavSection[] = [
    {
      title: "Cloud",
      items: [
        { label: "Drive", path: "/drive", icon: "folder" },
        { label: "Photos", path: "/photos", icon: "image" },
        { label: "Albums", path: "/albums", icon: "photo_library" },
        { label: "Partagés (Shares)", path: "/shares", icon: "link" }
      ]
    },
    {
      title: "Productivité",
      items: [
        { label: "Calendrier", path: "/calendar", icon: "calendar_month" },
        { label: "Notes", path: "/notes", icon: "sticky_note_2" },
        { label: "Mail", path: "/mail", icon: "mail" }
      ]
    },
    {
      title: "Profil",
      items: [{ label: "CV / Portfolio", path: "/cv", icon: "person" }]
    },
    {
      title: "Admin",
      items: [{ label: "Admin", path: "/admin", icon: "security", adminOnly: true }]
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
