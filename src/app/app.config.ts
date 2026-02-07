import { APP_INITIALIZER, ApplicationConfig, isDevMode } from "@angular/core";
import { provideHttpClient, withInterceptors } from "@angular/common/http";
import { provideAnimations } from "@angular/platform-browser/animations";
import { provideServiceWorker } from "@angular/service-worker";
import { provideRouter, withComponentInputBinding } from "@angular/router";
import { routes } from "./app.routes";
import { authInterceptor } from "./core/auth/auth.interceptor";
import { AuthService } from "./core/auth/auth.service";
import { localProxyInterceptor } from "./core/api/local-proxy.interceptor";
import { AppConfigService } from "./core/config/app-config.service";
import { ThemeService } from "./core/theme/theme.service";

function initConfig(cfg: AppConfigService) {
  return () => cfg.load();
}

function initTheme(theme: ThemeService) {
  return () => theme.init();
}

function initAuth(auth: AuthService) {
  return () => auth.initFromStorage();
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withComponentInputBinding()),
    provideAnimations(),
    provideHttpClient(withInterceptors([localProxyInterceptor, authInterceptor])),

    { provide: APP_INITIALIZER, useFactory: initConfig, deps: [AppConfigService], multi: true },
    { provide: APP_INITIALIZER, useFactory: initTheme, deps: [ThemeService], multi: true },
    { provide: APP_INITIALIZER, useFactory: initAuth, deps: [AuthService], multi: true },

    provideServiceWorker("ngsw-worker.js", {
      enabled: !isDevMode(),
      registrationStrategy: "registerWhenStable:30000"
    })
  ]
};
