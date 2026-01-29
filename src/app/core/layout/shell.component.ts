import { Component } from "@angular/core";
import { RouterOutlet } from "@angular/router";
import { SidebarComponent } from "./sidebar.component";
import { TopbarComponent } from "./topbar.component";
import { LayoutService } from "./layout.service";
import { SnackbarContainerComponent } from "../ui/snackbar-container.component";
import { DialogContainerComponent } from "../ui/dialog-container.component";

@Component({
  selector: "app-shell",
  standalone: true,
  imports: [RouterOutlet, SidebarComponent, TopbarComponent, SnackbarContainerComponent, DialogContainerComponent],
  template: `
    <div class="app-shell" [class.sidebar-closed]="!sidebarOpen()">
      <sidebar></sidebar>
      <div class="app-surface">
        <topbar></topbar>
        <main class="app-main">
          <div class="page-container">
            <router-outlet></router-outlet>
          </div>
        </main>
      </div>
      <ui-snackbar-container></ui-snackbar-container>
      <ui-dialog-container></ui-dialog-container>
    </div>
  `,
  styleUrls: ["./shell.component.css"]
})
export class ShellComponent {
  sidebarOpen = this.layout.sidebarOpen;
  constructor(private layout: LayoutService) {}
}
