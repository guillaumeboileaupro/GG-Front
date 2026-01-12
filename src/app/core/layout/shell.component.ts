import { Component } from "@angular/core";
import { RouterOutlet } from "@angular/router";
import { SidebarComponent } from "./sidebar.component";
import { TopbarComponent } from "./topbar.component";

@Component({
  selector: "app-shell",
  standalone: true,
  imports: [RouterOutlet, SidebarComponent, TopbarComponent],
  template: `
    <div class="app-shell">
      <sidebar></sidebar>
      <div class="app-surface">
        <topbar></topbar>
        <main class="app-main">
          <router-outlet></router-outlet>
        </main>
      </div>
    </div>
  `,
  styleUrls: ["./shell.component.css"]
})
export class ShellComponent {}
