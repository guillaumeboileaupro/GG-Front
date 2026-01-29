import { CommonModule } from "@angular/common";
import { Component, computed } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Router } from "@angular/router";
import { AuthService } from "../auth/auth.service";
import { LayoutService } from "./layout.service";
import { IconButtonComponent } from "../ui/icon-button.component";
import { MenuComponent, MenuItemComponent } from "../ui/menu.component";

@Component({
  selector: "topbar",
  standalone: true,
  imports: [CommonModule, FormsModule, IconButtonComponent, MenuComponent, MenuItemComponent],
  templateUrl: "./topbar.component.html",
  styleUrls: ["./topbar.component.css"]
})
export class TopbarComponent {
  user = computed(() => {
    const raw: any = this.auth.user();
    return raw?.user ?? raw;
  });
  menuOpen = false;
  searchTerm = "";

  constructor(private auth: AuthService, private router: Router, private layout: LayoutService) {}

  logout() {
    this.auth.logout();
    this.router.navigateByUrl("/login");
  }

  toggleSidebar() {
    this.layout.toggleSidebar();
  }

  goHome() {
    this.router.navigateByUrl("/accueil");
  }

  submitSearch() {
    const term = this.searchTerm.trim();
    this.router.navigate(["/drive"], { queryParams: { search: term || null } });
  }

  toggleMenu() {
    this.menuOpen = !this.menuOpen;
  }

  closeMenu() {
    this.menuOpen = false;
  }

  goUser() {
    this.menuOpen = false;
    this.router.navigateByUrl("/user");
  }

  goSettings() {
    this.menuOpen = false;
    this.router.navigateByUrl("/settings");
  }
}
