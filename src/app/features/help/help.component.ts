import { CommonModule } from "@angular/common";
import { Component } from "@angular/core";
import { RouterLink } from "@angular/router";
import { I18nService } from "../../core/utils/i18n.service";

@Component({
  selector: "app-help",
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: "./help.component.html",
  styleUrls: ["./help.component.css"]
})
export class HelpComponent {
  constructor(public i18n: I18nService) {}
}
