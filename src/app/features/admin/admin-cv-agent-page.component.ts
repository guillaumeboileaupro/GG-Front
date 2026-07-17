import { CommonModule } from "@angular/common";
import { Component } from "@angular/core";
import { RouterLink } from "@angular/router";

@Component({
  selector: "app-admin-cv-agent-page",
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: "./admin-cv-agent-page.component.html",
  styleUrls: ["./admin-cv-agent-page.component.css"]
})
export class AdminCvAgentPageComponent {
  get agentUrl(): string {
    if (typeof window === "undefined") return "http://cv-agent.localhost";

    const { hostname, protocol } = window.location;
    if (hostname === "localhost" || hostname === "127.0.0.1" || hostname.endsWith(".localhost")) {
      return "http://cv-agent.localhost";
    }

    const baseHost = hostname.replace(/^www\./, "");
    return `${protocol}//cv-agent.${baseHost}`;
  }
}
