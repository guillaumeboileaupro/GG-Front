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
    const provider = (this.route.snapshot.queryParamMap.get("provider") || "google").toLowerCase();
    const googleState = (this.route.snapshot.queryParamMap.get("google") || "").toLowerCase();
    const statusFromGoogle = googleState === "connected" ? "ok" : googleState === "error" ? "error" : "";
    const status = statusFromGoogle || this.route.snapshot.queryParamMap.get("status") || "error";
    const source = this.route.snapshot.queryParamMap.get("source") || "";
    const reason = this.route.snapshot.queryParamMap.get("reason") || "";
    const description = this.route.snapshot.queryParamMap.get("description") || "";
    if (window.opener) {
      try {
        window.opener.postMessage({ type: "google-oauth", provider, status, source, reason, description }, window.location.origin);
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
    if (source === "contacts") {
      this.router.navigateByUrl("/contacts");
      return;
    }
    if (source === "cv") {
      const params = new URLSearchParams();
      if (status === "ok") {
        params.set("linkedin", "connected");
      } else {
        params.set("linkedin", "error");
        if (reason) params.set("reason", reason);
        if (description) params.set("description", description);
      }
      this.router.navigateByUrl(`/app/cv?${params.toString()}`);
      return;
    }
    const query = new URLSearchParams();
    if (status === "ok") {
      query.set("google", "connected");
    } else {
      query.set("google", "error");
      if (reason) query.set("reason", reason);
      if (description) query.set("description", description);
    }
    this.router.navigateByUrl(`/compte?${query.toString()}`);
  }
}
