import { Component, OnInit } from "@angular/core";
import { ActivatedRoute, Router } from "@angular/router";

@Component({
  selector: "app-google-callback",
  standalone: true,
  templateUrl: "./google-callback.component.html"
})
export class GoogleCallbackComponent implements OnInit {
  constructor(private route: ActivatedRoute, private router: Router) {}

  ngOnInit(): void {
    const status = this.route.snapshot.queryParamMap.get("status") || "error";
    if (window.opener) {
      try {
        window.opener.postMessage({ type: "google-oauth", status }, window.location.origin);
      } catch {
        // noop
      }
      try {
        window.close();
        return;
      } catch {
        // noop
      }
    }
    this.router.navigateByUrl("/mail");
  }
}
