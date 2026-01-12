import { Component, computed, signal } from "@angular/core";
import { Router, RouterLink, RouterLinkActive } from "@angular/router";
import { AuthService } from "../auth/auth.service";

type NavItem = {
  label: string;
  icon: string;
  path: string;
  adminOnly?: boolean;
};

@Component({
  selector: "sidebar",
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: "./sidebar.component.html",
  styleUrls: ["./sidebar.component.css"]
})
export class SidebarComponent {
  collapsed = signal(false);
  user = computed(() => this.auth.user());

  navItems: NavItem[] = [
    { label: "Dashboard", icon: "📊", path: "/dashboard" },
    { label: "Drive", icon: "📁", path: "/drive" },
    { label: "Photos", icon: "📸", path: "/photos" },
    { label: "Albums", icon: "🎞️", path: "/albums" },
    { label: "Shares", icon: "🔗", path: "/shares" },
    { label: "Calendar", icon: "🗓️", path: "/calendar" },
    { label: "Mail", icon: "✉️", path: "/mail" },
    { label: "CV/Portfolio", icon: "🧾", path: "/cv" },
    { label: "Admin", icon: "🛡️", path: "/admin", adminOnly: true }
  ];

  constructor(private auth: AuthService, private router: Router) {}

  toggle() {
    this.collapsed.update((v) => !v);
  }

  goHome() {
    this.router.navigateByUrl("/dashboard");
  }

  shouldShow(item: NavItem): boolean {
    if (!item.adminOnly) return true;
    return (this.user()?.roles || []).includes("admin");
  }
}
