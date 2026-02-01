import "zone.js";

import { AppComponent } from "./app/app.component";
import { appConfig } from "./app/app.config";
import { bootstrapApplication } from "@angular/platform-browser";

(function initTheme() {
  const saved = localStorage.getItem("theme");
  const theme = saved === "light" || saved === "dark" ? saved : "dark";
  document.documentElement.setAttribute("data-theme", theme);
})();

bootstrapApplication(AppComponent, appConfig).catch((err) => console.error(err));
