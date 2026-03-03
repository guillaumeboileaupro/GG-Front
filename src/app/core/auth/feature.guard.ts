import { Injectable } from "@angular/core";
import { ActivatedRouteSnapshot, CanActivate, Router, UrlTree } from "@angular/router";
import { AuthService, UserFeatureKey } from "./auth.service";

@Injectable({ providedIn: "root" })
export class FeatureGuard implements CanActivate {
  constructor(private auth: AuthService, private router: Router) {}

  canActivate(route: ActivatedRouteSnapshot): boolean | UrlTree {
    const feature = route.data?.["feature"] as UserFeatureKey | undefined;
    if (!feature) {
      return true;
    }
    if (this.auth.hasFeature(feature)) {
      return true;
    }
    return this.router.parseUrl("/accueil");
  }
}
